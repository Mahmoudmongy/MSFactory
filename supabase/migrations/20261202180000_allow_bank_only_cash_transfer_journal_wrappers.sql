-- Align the guarded journal RPCs with per-screen authorization.
-- Bank-only users may post/reverse cash-to-cash transfers without receiving
-- general journal-management permission. All other manual journal operations
-- still require both journal:manage and journal-screen write access.

CREATE OR REPLACE FUNCTION private.journal_entry_is_cash_only(
  p_company_id integer,
  p_entry_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT EXISTS(
      SELECT 1
      FROM public.journal_entries je
      WHERE je.id=p_entry_id
        AND je.company_id=p_company_id
        AND je.source_type='manual'
        AND je.source_id IS NULL
        AND je.reverses_entry_id IS NULL
    )
    AND count(*)>0
    AND COALESCE(bool_and(private.is_cash_account(p_company_id,jl.account_id)),FALSE)
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id
    AND jl.entry_id=p_entry_id
$$;

REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  TO authenticated;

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
SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  IF COALESCE(p_idempotency_key,'') LIKE 'cash-transfer:%' THEN
    IF NOT private.has_screen_access(p_company_id,'bank','write') THEN
      RAISE EXCEPTION 'Bank screen write permission is required for cash transfers'
        USING ERRCODE='42501';
    END IF;
    IF jsonb_typeof(p_lines) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'A cash transfer requires a journal-lines array'
        USING ERRCODE='22023';
    END IF;
    IF jsonb_array_length(p_lines)<2 THEN
      RAISE EXCEPTION 'A cash transfer requires at least two journal lines'
        USING ERRCODE='22023';
    END IF;
    IF EXISTS(
      SELECT 1
      FROM jsonb_array_elements(p_lines) line(value)
      WHERE NOT private.is_cash_account(
        p_company_id,NULLIF(line.value->>'account_id','')::integer
      )
    ) THEN
      RAISE EXCEPTION 'A cash transfer can contain cash/bank accounts only'
        USING ERRCODE='42501';
    END IF;
  ELSE
    IF NOT private.has_permission(p_company_id,'journal:manage')
       OR NOT private.has_screen_access(p_company_id,'je','write') THEN
      RAISE EXCEPTION 'Journal management and journal-screen write permissions are required'
        USING ERRCODE='42501';
    END IF;
  END IF;

  RETURN private.post_journal_entry_core(
    p_company_id,p_entry_date,p_memo,p_lines,p_idempotency_key,
    'manual',NULL,NULL,p_reference
  );
END
$$;

CREATE OR REPLACE FUNCTION public.reverse_journal_entry(
  p_company_id integer,
  p_entry_id integer,
  p_entry_date date,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE
  v_original public.journal_entries%ROWTYPE;
  v_cash_only boolean;
  v_lines jsonb;
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Authentication and separate delete permissions are required'
      USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_original
  FROM public.journal_entries
  WHERE id=p_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry is unavailable' USING ERRCODE='55000';
  END IF;

  v_cash_only:=private.journal_entry_is_cash_only(p_company_id,p_entry_id);
  IF v_cash_only THEN
    IF NOT (
      private.has_screen_access(p_company_id,'bank','write')
      OR (
        private.has_permission(p_company_id,'journal:manage')
        AND private.has_screen_access(p_company_id,'je','write')
      )
    ) THEN
      RAISE EXCEPTION 'Bank or journal-screen write permission is required'
        USING ERRCODE='42501';
    END IF;
  ELSIF NOT private.has_permission(p_company_id,'journal:manage')
        OR NOT private.has_screen_access(p_company_id,'je','write') THEN
    RAISE EXCEPTION 'Journal management and journal-screen write permissions are required'
      USING ERRCODE='42501';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'account_id',l.account_id,
    'debit',l.credit,
    'credit',l.debit,
    'contact_id',l.contact_id,
    'description','عكس: '||COALESCE(l.description,'')
  ) ORDER BY l.id)
  INTO v_lines
  FROM public.journal_lines l
  WHERE l.entry_id=v_original.id
    AND l.company_id=p_company_id;

  IF v_lines IS NULL OR jsonb_array_length(v_lines)<2 THEN
    RAISE EXCEPTION 'Journal entry has no reversible balanced lines'
      USING ERRCODE='55000';
  END IF;

  -- The core owns idempotency and atomically marks the original as reversed.
  -- Replays with the same key return the original result; a new key cannot
  -- reverse the same entry twice.
  RETURN private.post_journal_entry_core(
    p_company_id,COALESCE(p_entry_date,CURRENT_DATE),
    'عكس القيد '||COALESCE(v_original.reference,''),
    v_lines,p_idempotency_key,'reversal',v_original.id,v_original.id,NULL
  );
END
$$;

REVOKE ALL ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.reverse_journal_entry(integer,integer,date,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry(integer,integer,date,text)
  TO authenticated;
