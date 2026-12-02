-- Imported Manager.io journals are historical source records. Reversal must
-- be blocked at the RPC boundary even when the caller has general journal
-- and delete permissions; corrections belong to the originating document.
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

  IF v_original.source_type='manager_import'
     OR private.is_manager_imported_record(p_company_id,'journal',p_entry_id) THEN
    RAISE EXCEPTION 'Manager.io-imported journal entries are protected from reversal'
      USING ERRCODE='55000';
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

  RETURN private.post_journal_entry_core(
    p_company_id,COALESCE(p_entry_date,CURRENT_DATE),
    'عكس القيد '||COALESCE(v_original.reference,''),
    v_lines,p_idempotency_key,'reversal',v_original.id,v_original.id,NULL
  );
END
$$;

REVOKE ALL ON FUNCTION public.reverse_journal_entry(integer,integer,date,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry(integer,integer,date,text)
  TO authenticated;
