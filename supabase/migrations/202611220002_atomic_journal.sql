-- Atomic journal posting and reversal. Direct PostgREST writes remain revoked.
CREATE OR REPLACE FUNCTION private.next_number(
  p_company_id integer, p_name text, p_prefix text, p_padding integer DEFAULT 5
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_prefix text; v_value bigint; v_padding integer;
BEGIN
  INSERT INTO public.sequences AS s(name,prefix,next_value,padding,company_id)
  VALUES(p_name,p_prefix,2,p_padding,p_company_id)
  ON CONFLICT(company_id,name) DO UPDATE
    SET next_value=s.next_value+1
  RETURNING prefix,next_value-1,padding INTO v_prefix,v_value,v_padding;
  RETURN v_prefix || '-' || lpad(v_value::text,v_padding,'0');
END
$$;
REVOKE ALL ON FUNCTION private.next_number(integer,text,text,integer) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.post_journal_entry_core(
  p_company_id integer,
  p_entry_date date,
  p_memo text,
  p_lines jsonb,
  p_idempotency_key text,
  p_source_type text DEFAULT 'manual',
  p_source_id integer DEFAULT NULL,
  p_reverses_entry_id integer DEFAULT NULL,
  p_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_period_id integer;
  v_period_status text;
  v_reference text;
  v_entry_id integer;
  v_line record;
  v_debit numeric := 0;
  v_credit numeric := 0;
  v_response jsonb;
  v_response_status integer;
  v_body text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.is_company_member(p_company_id) THEN
    RAISE EXCEPTION 'Active company membership required' USING ERRCODE='42501';
  END IF;
  IF p_entry_date IS NULL THEN RAISE EXCEPTION 'Entry date is required' USING ERRCODE='22023'; END IF;
  IF length(COALESCE(p_idempotency_key,'')) < 8 OR length(p_idempotency_key) > 128 THEN
    RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023';
  END IF;
  IF p_source_type NOT IN ('manual','invoice','payment','payment_reversal','production','opening','return','reversal') THEN
    RAISE EXCEPTION 'Unsupported journal source type' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) < 2 THEN
    RAISE EXCEPTION 'A journal entry requires at least two lines' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(p_idempotency_key,'journal.post',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_response_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=p_idempotency_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=p_idempotency_key AND endpoint <> 'journal.post'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_response_status > 0 THEN RETURN v_body::jsonb; END IF;

  FOR v_line IN
    SELECT * FROM jsonb_to_recordset(p_lines)
      AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text)
  LOOP
    IF v_line.account_id IS NULL OR COALESCE(v_line.debit,0) < 0 OR COALESCE(v_line.credit,0) < 0
       OR (COALESCE(v_line.debit,0) > 0 AND COALESCE(v_line.credit,0) > 0)
       OR (COALESCE(v_line.debit,0) = 0 AND COALESCE(v_line.credit,0) = 0) THEN
      RAISE EXCEPTION 'Each journal line must have one positive debit or credit' USING ERRCODE='22023';
    END IF;
    IF NOT EXISTS(
      SELECT 1 FROM public.accounts a
      WHERE a.id=v_line.account_id AND a.company_id=p_company_id AND a.is_active AND NOT a.is_group
    ) THEN RAISE EXCEPTION 'Account is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
    IF v_line.contact_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.contacts c WHERE c.id=v_line.contact_id AND c.company_id=p_company_id
    ) THEN RAISE EXCEPTION 'Contact is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
    v_debit := v_debit + COALESCE(v_line.debit,0);
    v_credit := v_credit + COALESCE(v_line.credit,0);
  END LOOP;
  IF round(v_debit,2) <= 0 OR round(v_debit,2) <> round(v_credit,2) THEN
    RAISE EXCEPTION 'Journal entry is not balanced' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM p_entry_date)::integer,extract(month FROM p_entry_date)::integer,'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  SELECT id,status INTO v_period_id,v_period_status
  FROM public.fiscal_periods
  WHERE company_id=p_company_id
    AND year=extract(year FROM p_entry_date)::integer
    AND month=extract(month FROM p_entry_date)::integer
  FOR UPDATE;
  IF v_period_status <> 'open' THEN
    RAISE EXCEPTION 'The accounting period is closed' USING ERRCODE='55000';
  END IF;

  v_reference := COALESCE(NULLIF(p_reference,''),private.next_number(p_company_id,'journal_manual','JE',5));
  INSERT INTO public.journal_entries(
    entry_date,reference,memo,source_type,source_id,period_id,created_by_id,
    reverses_entry_id,company_id,created_at
  )
  VALUES(p_entry_date,v_reference,COALESCE(p_memo,''),p_source_type,p_source_id,
    v_period_id,v_profile_id,p_reverses_entry_id,p_company_id,now())
  RETURNING id INTO v_entry_id;

  FOR v_line IN
    SELECT * FROM jsonb_to_recordset(p_lines)
      AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text)
  LOOP
    INSERT INTO public.journal_lines(
      entry_id,account_id,debit,credit,description,contact_id,company_id
    )
    VALUES(v_entry_id,v_line.account_id,round(COALESCE(v_line.debit,0),2),
      round(COALESCE(v_line.credit,0),2),COALESCE(v_line.description,p_memo,''),v_line.contact_id,p_company_id);
  END LOOP;

  IF p_reverses_entry_id IS NOT NULL THEN
    UPDATE public.journal_entries
    SET reversed_by_entry_id=v_entry_id
    WHERE id=p_reverses_entry_id AND company_id=p_company_id AND reversed_by_entry_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Original journal entry is already reversed or unavailable' USING ERRCODE='55000'; END IF;
  END IF;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('journal.post','journal_entry',v_entry_id,COALESCE(p_memo,''),
    jsonb_build_object('reference',v_reference,'debit',round(v_debit,2),'credit',round(v_credit,2))::text,
    v_profile_id,p_company_id,now());

  v_response := jsonb_build_object('id',v_entry_id,'reference',v_reference,
    'entry_date',p_entry_date,'debit',round(v_debit,2),'credit',round(v_credit,2));
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=p_idempotency_key;
  RETURN v_response;
END
$$;
REVOKE ALL ON FUNCTION private.post_journal_entry_core(integer,date,text,jsonb,text,text,integer,integer,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.post_journal_entry(
  p_company_id integer,
  p_entry_date date,
  p_memo text,
  p_lines jsonb,
  p_idempotency_key text,
  p_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.has_permission(p_company_id,'journal:manage') THEN
    RAISE EXCEPTION 'You do not have permission to post journal entries' USING ERRCODE='42501';
  END IF;
  RETURN private.post_journal_entry_core(
    p_company_id,p_entry_date,p_memo,p_lines,p_idempotency_key,'manual',NULL,NULL,p_reference
  );
END
$$;
REVOKE ALL ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.reverse_journal_entry(
  p_company_id integer,
  p_entry_id integer,
  p_entry_date date,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_original public.journal_entries;
  v_lines jsonb;
BEGIN
  IF NOT private.has_permission(p_company_id,'journal:manage') THEN
    RAISE EXCEPTION 'You do not have permission to reverse journal entries' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_original
  FROM public.journal_entries
  WHERE id=p_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND OR v_original.reversed_by_entry_id IS NOT NULL THEN
    RAISE EXCEPTION 'Journal entry is unavailable or already reversed' USING ERRCODE='55000';
  END IF;
  SELECT jsonb_agg(jsonb_build_object(
    'account_id',l.account_id,'debit',l.credit,'credit',l.debit,
    'contact_id',l.contact_id,'description','عكس: ' || l.description
  ) ORDER BY l.id)
  INTO v_lines
  FROM public.journal_lines l
  WHERE l.entry_id=v_original.id AND l.company_id=p_company_id;
  RETURN private.post_journal_entry_core(
    p_company_id,COALESCE(p_entry_date,CURRENT_DATE),
    'عكس القيد ' || v_original.reference,v_lines,p_idempotency_key,
    'reversal',v_original.id,v_original.id,NULL
  );
END
$$;
REVOKE ALL ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) TO authenticated;
