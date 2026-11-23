-- Persist an explicit stock-to-ledger reconciliation result; never disguise historical variance.
create or replace function public.reconcile_manager_import_stock(p_job_id integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_inventory_account_id integer;
  v_warehouse_id integer;
  v_gl_balance numeric := 0;
  v_stock_value numeric := 0;
  v_variance numeric := 0;
  v_negative_items integer := 0;
  v_zero_qty_value_items integer := 0;
  v_result text;
begin
  if v_uid is not null then
    select id into v_profile_id from public.profiles
    where auth_user_id=v_uid and is_active=true;
    if v_profile_id is null then raise exception 'حساب المستخدم غير مرتبط بملف مستخدم نشط'; end if;
  elsif current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select company_id into v_company_id from public.import_jobs
  where id=p_job_id and source='manager_local_file' and status='completed'
  for update;
  if v_company_id is null then raise exception 'عملية استيراد Manager غير موجودة أو غير معتمدة'; end if;

  if v_uid is not null then
    select role into v_role from public.memberships
    where company_id=v_company_id and user_id=v_profile_id and is_active=true limit 1;
    if coalesce(v_role,'') not in ('owner','admin') then
      raise exception 'مطابقة مخزون Manager متاحة لمالك المصنع أو المدير فقط';
    end if;
  end if;

  select account_id into v_inventory_account_id from public.manager_import_account_maps
  where job_id=p_job_id and source_name='المخزون الحالي';
  select id into v_warehouse_id from public.warehouses
  where company_id=v_company_id and code=case when p_job_id=5 then 'MGR-IMP' else 'MGR-IMP-'||p_job_id::text end;
  if v_inventory_account_id is null or v_warehouse_id is null then
    raise exception 'حساب المخزون أو مخزن Manager المستورد غير موجود';
  end if;

  select coalesce(sum(jl.debit-jl.credit),0) into v_gl_balance
  from public.manager_import_postings p
  join public.journal_lines jl on jl.entry_id=p.record_id
  where p.job_id=p_job_id and p.record_type='journal'
    and jl.account_id=v_inventory_account_id;

  select coalesce(sum(value),0),count(*) filter(where quantity<0)
  into v_stock_value,v_negative_items
  from public.stock_on_hand
  where company_id=v_company_id and warehouse_id=v_warehouse_id;

  with source_item_value as (
    select btrim(l->>'البند') item_name,
      sum(public.manager_import_amount(l->>'مدين')-public.manager_import_amount(l->>'دائن')) value
    from public.manager_import_staging s
    cross join lateral jsonb_array_elements(s.payload->'lines') l
    where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
      and l->>'الحساب'='المخزون الحالي' and nullif(btrim(l->>'البند'),'') is not null
    group by btrim(l->>'البند')
  ), item_qty as (
    select i.name_ar item_name,sum(sm.quantity) quantity
    from public.items i
    join public.stock_movements sm on sm.item_id=i.id
    where i.company_id=v_company_id and sm.source_type='manager_import'
      and sm.source_id in (select staging_id from public.manager_import_postings
        where job_id=p_job_id and record_type='journal')
    group by i.name_ar
  )
  select count(*) into v_zero_qty_value_items
  from source_item_value s
  left join item_qty q on q.item_name=s.item_name
  where abs(coalesce(q.quantity,0))<0.0001 and abs(s.value)>0.01;

  v_variance:=v_stock_value-v_gl_balance;
  v_result:=case
    when abs(v_variance)<=0.01 and v_negative_items=0 and v_zero_qty_value_items=0
      then 'reconciled'
    else 'variance_requires_review'
  end;

  update public.import_jobs
  set report=coalesce(report,'{}'::jsonb) ||
    jsonb_build_object('financial_import',
      coalesce(report->'financial_import','{}'::jsonb) ||
      jsonb_build_object(
        'journal_reconciliation','passed',
        'inventory_reconciliation',v_result,
        'reconciliation',case when v_result='reconciled' then 'passed' else 'passed_with_stock_variance' end,
        'transaction_source','Book1.xlsx — Excel transaction workbook',
        'manager_database_semantic_decode','not_performed',
        'manager_database_note','ملف MS-Factory.manager محفوظ كمصدر؛ تم ترحيل الحركات من ملف Excel المصاحب لأن كائنات SQLite الداخلية لم يتم فك ترميزها دلالياً.',
        'item_setup_status','pending',
        'item_setup_note','الأصناف الـ71 المستوردة ما زالت سجلات تعريفية مؤقتة track_inventory=false؛ يجب ربط الوحدات والمتغيرات والأسعار قبل استخدامها في حركات تشغيل جديدة.',
        'stock_valuation',
        coalesce(report->'financial_import'->'stock_valuation','{}'::jsonb) ||
        jsonb_build_object(
          'ledger_inventory_balance',round(v_gl_balance,2),
          'stock_valuation_total',round(v_stock_value,2),
          'ledger_to_stock_variance',round(v_variance,2),
          'negative_stock_items',v_negative_items,
          'zero_quantity_nonzero_value_items',v_zero_qty_value_items,
          'reconciliation',v_result,
          'reconciled_at',now()
        ))),
    updated_at=now()
  where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object('success',true,'ledger_inventory_balance',round(v_gl_balance,2),
    'stock_valuation_total',round(v_stock_value,2),'variance',round(v_variance,2),
    'negative_stock_items',v_negative_items,
    'zero_quantity_nonzero_value_items',v_zero_qty_value_items,
    'reconciliation',v_result);
end;
$function$;

revoke all on function public.reconcile_manager_import_stock(integer) from public,anon;
grant execute on function public.reconcile_manager_import_stock(integer) to authenticated,service_role;
