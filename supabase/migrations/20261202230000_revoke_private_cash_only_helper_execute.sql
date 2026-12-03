-- The bootstrap reader uses this predicate to label cash-only journal entries.
-- Keep it callable by signed-in company members, but make the tenant boundary
-- explicit because the helper is SECURITY DEFINER.
CREATE OR REPLACE FUNCTION private.journal_entry_is_cash_only(
  p_company_id integer,
  p_entry_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT private.is_company_member(p_company_id)
    AND EXISTS(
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
$function$;

REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  TO authenticated;
