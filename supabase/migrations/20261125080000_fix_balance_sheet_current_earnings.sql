-- Fix the balance-sheet retained earnings calculation.
-- Income increases profit; expenses reduce it. Both therefore contribute
-- credit minus debit to current-period earnings.
CREATE OR REPLACE FUNCTION public.get_balance_sheet(
  p_company_id integer,
  p_as_of date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path=''
AS $$
DECLARE
  v_rows jsonb;
  v_assets numeric(18,2);
  v_liabilities numeric(18,2);
  v_equity numeric(18,2);
  v_earnings numeric(18,2);
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'report:view') THEN
    RAISE EXCEPTION 'Report permission required' USING ERRCODE='42501';
  END IF;

  WITH totals AS (
    SELECT
      a.id,
      a.code,
      a.name,
      a.name_ar,
      a.type,
      a.parent_id,
      COALESCE(x.balance,0)::numeric(18,2) AS balance
    FROM public.accounts a
    LEFT JOIN (
      SELECT
        jl.account_id,
        sum(
          CASE
            WHEN a2.type='asset' THEN jl.debit-jl.credit
            ELSE jl.credit-jl.debit
          END
        ) AS balance
      FROM public.journal_lines jl
      JOIN public.journal_entries je
        ON je.id=jl.entry_id AND je.company_id=p_company_id
      JOIN public.accounts a2
        ON a2.id=jl.account_id AND a2.company_id=p_company_id
      WHERE jl.company_id=p_company_id
        AND je.entry_date<=p_as_of
      GROUP BY jl.account_id
    ) x ON x.account_id=a.id
    WHERE a.company_id=p_company_id
      AND a.type IN ('asset','liability','equity')
      AND NOT a.is_group
  )
  SELECT
    COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.type,t.code),'[]'::jsonb),
    COALESCE(sum(t.balance) FILTER(WHERE t.type='asset'),0),
    COALESCE(sum(t.balance) FILTER(WHERE t.type='liability'),0),
    COALESCE(sum(t.balance) FILTER(WHERE t.type='equity'),0)
  INTO v_rows,v_assets,v_liabilities,v_equity
  FROM totals t;

  SELECT COALESCE(sum(jl.credit-jl.debit),0)
  INTO v_earnings
  FROM public.accounts a
  JOIN public.journal_lines jl
    ON jl.account_id=a.id AND jl.company_id=p_company_id
  JOIN public.journal_entries je
    ON je.id=jl.entry_id AND je.company_id=p_company_id
  WHERE a.company_id=p_company_id
    AND a.type IN ('income','expense')
    AND NOT a.is_group
    AND je.entry_date<=p_as_of;

  RETURN jsonb_build_object(
    'rows',v_rows,
    'assets',v_assets,
    'liabilities',v_liabilities,
    'equity_accounts',v_equity,
    'current_earnings',round(v_earnings,2),
    'total_liabilities_and_equity',round(v_liabilities+v_equity+v_earnings,2),
    'difference',round(v_assets-v_liabilities-v_equity-v_earnings,2),
    'as_of',p_as_of
  );
END
$$;

REVOKE ALL ON FUNCTION public.get_balance_sheet(integer,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_balance_sheet(integer,date) TO authenticated;
