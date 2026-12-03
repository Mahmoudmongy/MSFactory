-- Preserve the bank-only classification of a cash-transfer reversal in bootstrap.
-- The reversing journal is a reversal row, but its original manual journal is
-- still a cash-only transfer. Both entries must retain the bank-screen action
-- path while imported and non-cash journals remain outside this classification.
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
    AND count(*)>0
    AND COALESCE(
      bool_and(private.is_cash_account(p_company_id,jl.account_id)),
      FALSE
    )
    AND (
      EXISTS(
        SELECT 1
        FROM public.journal_entries je
        WHERE je.id=p_entry_id
          AND je.company_id=p_company_id
          AND je.source_type='manual'
          AND je.source_id IS NULL
          AND je.reverses_entry_id IS NULL
      )
      OR EXISTS(
        SELECT 1
        FROM public.journal_entries reversal
        JOIN public.journal_entries original
          ON original.id=reversal.reverses_entry_id
         AND original.company_id=reversal.company_id
        WHERE reversal.id=p_entry_id
          AND reversal.company_id=p_company_id
          AND reversal.source_type='reversal'
          AND reversal.reverses_entry_id IS NOT NULL
          AND original.source_type='manual'
          AND original.source_id IS NULL
          AND original.reverses_entry_id IS NULL
          AND EXISTS(
            SELECT 1
            FROM public.journal_lines original_line
            WHERE original_line.company_id=p_company_id
              AND original_line.entry_id=original.id
          )
          AND NOT EXISTS(
            SELECT 1
            FROM public.journal_lines original_line
            WHERE original_line.company_id=p_company_id
              AND original_line.entry_id=original.id
              AND NOT private.is_cash_account(p_company_id,original_line.account_id)
          )
      )
    )
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id
    AND jl.entry_id=p_entry_id
$function$;

REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.journal_entry_is_cash_only(integer,integer)
  TO authenticated;
