-- Full, audited edits for manually entered journal entries.
-- Imported/source-generated journals remain immutable; their source-specific
-- correction path is required to keep the originating document consistent.
CREATE OR REPLACE FUNCTION public.update_journal_entry(
  p_company_id integer,
  p_entry_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile integer;
  v_entry public.journal_entries%ROWTYPE;
  v_line record;
  v_period_id integer;
  v_period_status text;
  v_debit numeric(18,4):=0;
  v_credit numeric(18,4):=0;
  v_key text;
  v_status integer;
  v_body text;
  v_before jsonb;
  v_after jsonb;
  v_response jsonb;
  v_date date;
  v_reference text;
  v_memo text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL
     OR NOT private.has_permission(p_company_id,'journal:manage')
     OR NOT private.has_screen_access(p_company_id,'je','write') THEN
    RAISE EXCEPTION 'Journal management permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_entry
  FROM public.journal_entries
  WHERE id=p_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry not found' USING ERRCODE='P0002';
  END IF;
  IF v_entry.source_type IS DISTINCT FROM 'manual'
     OR v_entry.source_id IS NOT NULL
     OR v_entry.reverses_entry_id IS NOT NULL
     OR v_entry.reversed_by_entry_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only unreversed manual journal entries can be edited; source-generated entries must be corrected at their source'
      USING ERRCODE='55000';
  END IF;

  v_date:=COALESCE(NULLIF(p_payload->>'entry_date','')::date,v_entry.entry_date);
  v_memo:=COALESCE(p_payload->>'memo',v_entry.memo);
  v_reference:=COALESCE(NULLIF(p_payload->>'reference',''),v_entry.reference);
  IF v_date IS NULL OR jsonb_typeof(p_payload->'lines') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'A journal entry requires a date and a lines array' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_payload->'lines')<2 THEN
    RAISE EXCEPTION 'A journal entry requires at least two lines' USING ERRCODE='22023';
  END IF;

  v_key:=COALESCE(NULLIF(p_payload->>'idempotency_key',''),
    'journal-edit:'||p_entry_id::text||':'||md5(p_payload::text));
  IF length(v_key)<8 OR length(v_key)>128 THEN
    RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'journal.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS(
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'journal.update'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  -- A manual entry cannot be moved out of a closed period to bypass
  -- period protection. Both its original period and its destination must be open.
  SELECT status INTO v_period_status
  FROM public.fiscal_periods
  WHERE company_id=p_company_id
    AND year=extract(year FROM v_entry.entry_date)::integer
    AND month=extract(month FROM v_entry.entry_date)::integer
  FOR UPDATE;
  IF FOUND AND v_period_status IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'Cannot edit a journal entry originating in a closed fiscal period'
      USING ERRCODE='55000';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM v_date)::integer,extract(month FROM v_date)::integer,'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  SELECT id,status INTO v_period_id,v_period_status
  FROM public.fiscal_periods
  WHERE company_id=p_company_id
    AND year=extract(year FROM v_date)::integer
    AND month=extract(month FROM v_date)::integer
  FOR UPDATE;
  IF v_period_status IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'Cannot edit a journal entry in a closed fiscal period' USING ERRCODE='55000';
  END IF;

  IF EXISTS(SELECT 1 FROM public.journal_lines WHERE entry_id=p_entry_id AND company_id=p_company_id) THEN
    SELECT to_jsonb(e)||jsonb_build_object(
      'lines',COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id)
        FROM public.journal_lines l WHERE l.entry_id=e.id AND l.company_id=p_company_id),'[]'::jsonb)
    ) INTO v_before
    FROM public.journal_entries e WHERE e.id=p_entry_id AND e.company_id=p_company_id;
  ELSE
    v_before:=to_jsonb(v_entry)||jsonb_build_object('lines','[]'::jsonb);
  END IF;

  FOR v_line IN
    SELECT * FROM jsonb_to_recordset(p_payload->'lines')
      AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text)
  LOOP
    IF v_line.account_id IS NULL
       OR COALESCE(v_line.debit,0)<0 OR COALESCE(v_line.credit,0)<0
       OR (COALESCE(v_line.debit,0)>0 AND COALESCE(v_line.credit,0)>0)
       OR (COALESCE(v_line.debit,0)=0 AND COALESCE(v_line.credit,0)=0) THEN
      RAISE EXCEPTION 'Each journal line must contain one positive debit or credit' USING ERRCODE='22023';
    END IF;
    IF NOT EXISTS(
      SELECT 1 FROM public.accounts a
      WHERE a.id=v_line.account_id AND a.company_id=p_company_id
        AND a.is_active AND NOT a.is_group
    ) THEN
      RAISE EXCEPTION 'Account is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_line.contact_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.contacts c
      WHERE c.id=v_line.contact_id AND c.company_id=p_company_id
    ) THEN
      RAISE EXCEPTION 'Contact is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    v_debit:=v_debit+COALESCE(v_line.debit,0);
    v_credit:=v_credit+COALESCE(v_line.credit,0);
  END LOOP;
  IF v_debit<=0 OR abs(v_debit-v_credit)>0.005 THEN
    RAISE EXCEPTION 'Journal entry must balance: debit %, credit %',v_debit,v_credit USING ERRCODE='23514';
  END IF;

  UPDATE public.journal_entries
  SET entry_date=v_date,period_id=v_period_id,memo=v_memo,reference=v_reference
  WHERE id=p_entry_id AND company_id=p_company_id;

  DELETE FROM public.journal_lines
  WHERE entry_id=p_entry_id AND company_id=p_company_id;
  INSERT INTO public.journal_lines(entry_id,account_id,contact_id,description,debit,credit,company_id)
  SELECT p_entry_id,x.account_id,x.contact_id,COALESCE(x.description,''),COALESCE(x.debit,0),
    COALESCE(x.credit,0),p_company_id
  FROM jsonb_to_recordset(p_payload->'lines')
    AS x(account_id integer,debit numeric,credit numeric,contact_id integer,description text);

  SELECT to_jsonb(e)||jsonb_build_object(
    'lines',COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id)
      FROM public.journal_lines l WHERE l.entry_id=e.id AND l.company_id=p_company_id),'[]'::jsonb)
  ) INTO v_after
  FROM public.journal_entries e WHERE e.id=p_entry_id AND e.company_id=p_company_id;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('journal_entry.update','journal_entry',p_entry_id,
    'تعديل قيد اليومية '||v_reference,
    jsonb_build_object('before',v_before,'after',v_after)::text,
    v_profile,p_company_id,now());

  v_response:=jsonb_build_object('id',p_entry_id,'reference',v_reference,
    'entry_date',v_date,'debit',v_debit,'credit',v_credit,'updated',true);
  UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION public.update_journal_entry(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_journal_entry(integer,integer,jsonb) TO authenticated;

-- Cash transfers use the bank screen and a dedicated idempotency-key prefix.
-- Keep the private journal helpers aligned with the public screen guards so a
-- bank-only writer does not need unrelated journal-management permission.
CREATE OR REPLACE FUNCTION private.post_journal_entry_screen_internal(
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
  IF NOT private.has_permission(p_company_id,'journal:manage')
     AND NOT (
       COALESCE(p_idempotency_key,'') LIKE 'cash-transfer:%'
       AND private.has_screen_access(p_company_id,'bank','write')
     ) THEN
    RAISE EXCEPTION 'Journal or bank screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.post_journal_entry_core(
    p_company_id,p_entry_date,p_memo,p_lines,p_idempotency_key,'manual',NULL,NULL,p_reference
  );
END
$$;

CREATE OR REPLACE FUNCTION private.reverse_journal_entry_screen_internal(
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
  v_cash_only boolean;
BEGIN
  v_cash_only:=private.journal_entry_is_cash_only(p_company_id,p_entry_id);
  IF NOT private.has_permission(p_company_id,'journal:manage')
     AND NOT (
       v_cash_only
       AND private.has_screen_access(p_company_id,'bank','write')
     ) THEN
    RAISE EXCEPTION 'Journal or bank screen write permission is required' USING ERRCODE='42501';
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

REVOKE ALL ON FUNCTION private.post_journal_entry_screen_internal(integer,date,text,jsonb,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.reverse_journal_entry_screen_internal(integer,integer,date,text) FROM PUBLIC,anon,authenticated;
