
-- Explicit fiscal-period close/reopen lifecycle. Journal posting already locks
-- the period row and rejects non-open periods in post_journal_entry_core().
CREATE OR REPLACE FUNCTION public.set_fiscal_period_status(
  p_company_id integer,
  p_year integer,
  p_month integer,
  p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_period public.fiscal_periods%ROWTYPE;
  v_before jsonb;
  v_new_id integer;
  v_created boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_actor := private.current_profile_id();
  IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'period:manage') THEN
    RAISE EXCEPTION 'Fiscal period management permission required' USING ERRCODE='42501';
  END IF;
  IF p_year IS NULL OR p_year < 2000 OR p_year > 2200
     OR p_month IS NULL OR p_month < 1 OR p_month > 12
     OR p_status IS NULL OR p_status NOT IN ('open','closed') THEN
    RAISE EXCEPTION 'A valid year, month and open/closed status are required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(p_year,p_month,'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING
  RETURNING id INTO v_new_id;
  v_created := v_new_id IS NOT NULL;

  SELECT * INTO v_period
  FROM public.fiscal_periods
  WHERE company_id=p_company_id AND year=p_year AND month=p_month
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Fiscal period not found' USING ERRCODE='P0002'; END IF;
  v_before := CASE WHEN v_created THEN NULL ELSE to_jsonb(v_period) END;
  IF NOT v_created AND v_period.status=p_status THEN
    RETURN jsonb_build_object('id',v_period.id,'year',v_period.year,'month',v_period.month,
      'status',v_period.status,'closed_at',v_period.closed_at,'closed_by_id',v_period.closed_by_id,
      'unchanged',true);
  END IF;

  UPDATE public.fiscal_periods
  SET status=p_status,
      closed_at=CASE WHEN p_status='closed' THEN COALESCE(closed_at,now()) ELSE NULL END,
      closed_by_id=CASE WHEN p_status='closed' THEN v_actor ELSE NULL END,
      updated_at=now()
  WHERE id=v_period.id AND company_id=p_company_id
  RETURNING * INTO v_period;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES(
    CASE WHEN v_created AND p_status='open' THEN 'fiscal_period.create'
         WHEN p_status='closed' THEN 'fiscal_period.close' ELSE 'fiscal_period.reopen' END,
    'fiscal_period',v_period.id,
    CASE WHEN v_created AND p_status='open' THEN 'إنشاء فترة محاسبية'
         WHEN p_status='closed' THEN 'إغلاق الفترة المحاسبية' ELSE 'إعادة فتح الفترة المحاسبية' END,
    jsonb_build_object('before',v_before,'after',to_jsonb(v_period))::text,
    v_actor,p_company_id,now()
  );

  RETURN jsonb_build_object('id',v_period.id,'year',v_period.year,'month',v_period.month,
    'status',v_period.status,'closed_at',v_period.closed_at,'closed_by_id',v_period.closed_by_id);
END
$$;

REVOKE ALL ON FUNCTION public.set_fiscal_period_status(integer,integer,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_fiscal_period_status(integer,integer,integer,text) TO authenticated;
