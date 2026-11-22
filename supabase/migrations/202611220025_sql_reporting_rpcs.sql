-- Database-side accounting and inventory reports. SECURITY INVOKER preserves
-- the caller's RLS context; explicit permission checks provide a clear denial.
CREATE OR REPLACE FUNCTION public.get_trial_balance(
 p_company_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_rows jsonb; v_debit numeric(18,2); v_credit numeric(18,2);
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'report:view') THEN
  RAISE EXCEPTION 'Report permission required' USING ERRCODE='42501';
 END IF;
 IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND p_start_date>p_end_date THEN
  RAISE EXCEPTION 'Start date must not be after end date' USING ERRCODE='22023';
 END IF;
 WITH balances AS (
  SELECT a.id,a.code,a.name,a.name_ar,a.type,a.parent_id,a.is_group,
   COALESCE(sum(CASE WHEN je.entry_date<p_start_date THEN jl.debit-jl.credit ELSE 0 END),0)::numeric(18,2) opening_balance,
   COALESCE(sum(CASE WHEN (p_start_date IS NULL OR je.entry_date>=p_start_date) AND je.entry_date<=p_end_date THEN jl.debit ELSE 0 END),0)::numeric(18,2) period_debit,
   COALESCE(sum(CASE WHEN (p_start_date IS NULL OR je.entry_date>=p_start_date) AND je.entry_date<=p_end_date THEN jl.credit ELSE 0 END),0)::numeric(18,2) period_credit,
   COALESCE(sum(CASE WHEN je.entry_date<=p_end_date THEN jl.debit-jl.credit ELSE 0 END),0)::numeric(18,2) closing_balance
  FROM public.accounts a
  LEFT JOIN public.journal_lines jl ON jl.account_id=a.id AND jl.company_id=p_company_id
  LEFT JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
  WHERE a.company_id=p_company_id
  GROUP BY a.id,a.code,a.name,a.name_ar,a.type,a.parent_id,a.is_group
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(b) ORDER BY b.code),'[]'::jsonb),
  COALESCE(sum(b.period_debit),0),COALESCE(sum(b.period_credit),0)
 INTO v_rows,v_debit,v_credit FROM balances b;
 RETURN jsonb_build_object('rows',v_rows,'total_debit',v_debit,'total_credit',v_credit,
  'difference',round(v_debit-v_credit,2),'start_date',p_start_date,'end_date',p_end_date);
END $$;
REVOKE ALL ON FUNCTION public.get_trial_balance(integer,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_trial_balance(integer,date,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_profit_loss(
 p_company_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_rows jsonb; v_income numeric(18,2); v_expense numeric(18,2);
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'report:view') THEN
  RAISE EXCEPTION 'Report permission required' USING ERRCODE='42501';
 END IF;
 IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL AND p_start_date>p_end_date THEN
  RAISE EXCEPTION 'Start date must not be after end date' USING ERRCODE='22023';
 END IF;
 WITH totals AS (
  SELECT a.id,a.code,a.name,a.name_ar,a.type,a.parent_id,
   COALESCE(x.amount,0)::numeric(18,2) amount
  FROM public.accounts a
  LEFT JOIN (
   SELECT jl.account_id,
    sum(CASE WHEN a2.type='income' THEN jl.credit-jl.debit ELSE jl.debit-jl.credit END) amount
   FROM public.journal_lines jl
   JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
   JOIN public.accounts a2 ON a2.id=jl.account_id AND a2.company_id=p_company_id
   WHERE jl.company_id=p_company_id AND (p_start_date IS NULL OR je.entry_date>=p_start_date)
    AND je.entry_date<=p_end_date
   GROUP BY jl.account_id
  ) x ON x.account_id=a.id
  WHERE a.company_id=p_company_id AND a.type IN ('income','expense') AND NOT a.is_group
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.type,t.code),'[]'::jsonb),
  COALESCE(sum(t.amount) FILTER(WHERE t.type='income'),0),
  COALESCE(sum(t.amount) FILTER(WHERE t.type='expense'),0)
 INTO v_rows,v_income,v_expense FROM totals t;
 RETURN jsonb_build_object('rows',v_rows,'income',v_income,'expenses',v_expense,
  'net_profit',round(v_income-v_expense,2),'start_date',p_start_date,'end_date',p_end_date);
END $$;
REVOKE ALL ON FUNCTION public.get_profit_loss(integer,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profit_loss(integer,date,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_balance_sheet(p_company_id integer,p_as_of date DEFAULT CURRENT_DATE)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_rows jsonb; v_assets numeric(18,2); v_liabilities numeric(18,2); v_equity numeric(18,2); v_earnings numeric(18,2);
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'report:view') THEN
  RAISE EXCEPTION 'Report permission required' USING ERRCODE='42501';
 END IF;
 WITH totals AS (
  SELECT a.id,a.code,a.name,a.name_ar,a.type,a.parent_id,
   COALESCE(x.balance,0)::numeric(18,2) balance
  FROM public.accounts a
  LEFT JOIN (
   SELECT jl.account_id,
    sum(CASE WHEN a2.type='asset' THEN jl.debit-jl.credit ELSE jl.credit-jl.debit END) balance
   FROM public.journal_lines jl
   JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
   JOIN public.accounts a2 ON a2.id=jl.account_id AND a2.company_id=p_company_id
   WHERE jl.company_id=p_company_id AND je.entry_date<=p_as_of
   GROUP BY jl.account_id
  ) x ON x.account_id=a.id
  WHERE a.company_id=p_company_id AND a.type IN ('asset','liability','equity') AND NOT a.is_group
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.type,t.code),'[]'::jsonb),
  COALESCE(sum(t.balance) FILTER(WHERE t.type='asset'),0),
  COALESCE(sum(t.balance) FILTER(WHERE t.type='liability'),0),
  COALESCE(sum(t.balance) FILTER(WHERE t.type='equity'),0)
 INTO v_rows,v_assets,v_liabilities,v_equity FROM totals t;
 SELECT COALESCE(sum(CASE WHEN a.type='income' THEN jl.credit-jl.debit ELSE jl.debit-jl.credit END),0)
 INTO v_earnings
 FROM public.accounts a JOIN public.journal_lines jl ON jl.account_id=a.id AND jl.company_id=p_company_id
 JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
 WHERE a.company_id=p_company_id AND a.type IN ('income','expense') AND NOT a.is_group AND je.entry_date<=p_as_of;
 RETURN jsonb_build_object('rows',v_rows,'assets',v_assets,'liabilities',v_liabilities,
  'equity_accounts',v_equity,'current_earnings',round(v_earnings,2),
  'total_liabilities_and_equity',round(v_liabilities+v_equity+v_earnings,2),
  'difference',round(v_assets-v_liabilities-v_equity-v_earnings,2),'as_of',p_as_of);
END $$;
REVOKE ALL ON FUNCTION public.get_balance_sheet(integer,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_balance_sheet(integer,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_stock_valuation(
 p_company_id integer,p_warehouse_id integer DEFAULT NULL,p_item_id integer DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_rows jsonb; v_quantity numeric(18,4); v_value numeric(18,4);
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'stock:view') THEN
  RAISE EXCEPTION 'Stock report permission required' USING ERRCODE='42501';
 END IF;
 SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.item_code,s.variant_code,s.warehouse_name),'[]'::jsonb),
  COALESCE(sum(s.quantity),0),COALESCE(sum(s.value),0)
 INTO v_rows,v_quantity,v_value
 FROM public.stock_on_hand s
 WHERE s.company_id=p_company_id
  AND (p_warehouse_id IS NULL OR s.warehouse_id=p_warehouse_id)
  AND (p_item_id IS NULL OR s.item_id=p_item_id);
 RETURN jsonb_build_object('rows',v_rows,'total_quantity',v_quantity,'total_value',v_value,
  'warehouse_id',p_warehouse_id,'item_id',p_item_id);
END $$;
REVOKE ALL ON FUNCTION public.get_stock_valuation(integer,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_stock_valuation(integer,integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_account_activity(
 p_company_id integer,p_account_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_rows jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'report:view') THEN
  RAISE EXCEPTION 'Report permission required' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.accounts WHERE id=p_account_id AND company_id=p_company_id) THEN
  RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002';
 END IF;
 WITH opening AS (
  SELECT COALESCE(sum(jl.debit-jl.credit),0) balance
  FROM public.journal_lines jl JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
  WHERE jl.company_id=p_company_id AND jl.account_id=p_account_id
   AND p_start_date IS NOT NULL AND je.entry_date<p_start_date
 ), activity AS (
  SELECT je.id AS journal_entry_id,je.entry_date,je.reference,je.memo,jl.id AS line_id,
   jl.description,jl.contact_id,jl.debit,jl.credit,
   (SELECT balance FROM opening)+sum(jl.debit-jl.credit) OVER(ORDER BY je.entry_date,je.id,jl.id) AS running_balance
  FROM public.journal_lines jl JOIN public.journal_entries je ON je.id=jl.entry_id AND je.company_id=p_company_id
  WHERE jl.company_id=p_company_id AND jl.account_id=p_account_id
   AND (p_start_date IS NULL OR je.entry_date>=p_start_date) AND je.entry_date<=p_end_date
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.entry_date,a.journal_entry_id,a.line_id),'[]'::jsonb)
 INTO v_rows FROM activity a;
 RETURN jsonb_build_object('account_id',p_account_id,'rows',v_rows,'start_date',p_start_date,'end_date',p_end_date);
END $$;
REVOKE ALL ON FUNCTION public.get_account_activity(integer,integer,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_account_activity(integer,integer,date,date) TO authenticated;
