-- Allocate imported customer receipts and supplier payments to the matching open invoices.
-- Vouchers that are refunds, transfers or non-invoice cash movements remain unallocated.
create or replace function public.allocate_manager_import_payments(p_job_id integer)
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
  v_pay record;
  v_inv record;
  v_customer_account_id integer;
  v_supplier_account_id integer;
  v_allocation_id integer;
  v_target_kind text;
  v_remaining numeric;
  v_allocation numeric;
  v_line_no integer;
  v_allocations integer := 0;
  v_allocated_total numeric := 0;
  v_unallocated_total numeric := 0;
  v_existing integer := 0;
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
      raise exception 'توزيع سندات Manager متاح لمالك المصنع أو المدير فقط';
    end if;
  end if;

  select count(*) into v_existing from public.manager_import_postings
  where job_id=p_job_id and record_type='payment_allocation';
  if v_existing>0 then
    return jsonb_build_object('success',true,'already_completed',true,
      'allocations',v_existing);
  end if;

  select account_id into v_customer_account_id from public.manager_import_account_maps
  where job_id=p_job_id and source_name='العملاء';
  select account_id into v_supplier_account_id from public.manager_import_account_maps
  where job_id=p_job_id and source_name='الموردون';
  if v_customer_account_id is null or v_supplier_account_id is null then
    raise exception 'حساب العملاء أو الموردين غير مربوط في الاستيراد';
  end if;

  for v_pay in
    select p.*,mp.staging_id
    from public.manager_import_postings mp
    join public.payments p on p.id=mp.record_id
    where mp.job_id=p_job_id and mp.record_type='payment'
    order by p.date,p.id
  loop
    v_target_kind:=null;
    if v_pay.kind='receive' then
      if exists(select 1 from public.journal_lines
        where entry_id=v_pay.journal_entry_id and account_id=v_customer_account_id and credit>0) then
        v_target_kind:='sales';
      end if;
    elsif v_pay.kind='pay' then
      if exists(select 1 from public.journal_lines
        where entry_id=v_pay.journal_entry_id and account_id=v_supplier_account_id and debit>0) then
        v_target_kind:='purchase';
      end if;
    end if;

    if v_target_kind is null then
      v_unallocated_total:=v_unallocated_total+v_pay.amount;
      continue;
    end if;

    v_remaining:=v_pay.amount;
    v_line_no:=0;
    for v_inv in
      select i.id,i.total,i.amount_paid
      from public.invoices i
      where i.company_id=v_company_id
        and i.contact_id=v_pay.contact_id
        and i.kind=v_target_kind
        and i.id in (select record_id from public.manager_import_postings
          where job_id=p_job_id and record_type='invoice')
        and i.issue_date<=v_pay.date
        and i.status not in ('void','draft')
        and i.total>i.amount_paid
      order by i.issue_date,i.id
      for update
    loop
      exit when v_remaining<=0;
      v_allocation:=least(v_remaining,v_inv.total-v_inv.amount_paid);
      if v_allocation<=0 then continue; end if;
      insert into public.payment_allocations(payment_id,invoice_id,amount,company_id)
      values(v_pay.id,v_inv.id,v_allocation,v_company_id)
      returning id into v_allocation_id;
      update public.invoices set amount_paid=amount_paid+v_allocation,updated_at=now()
      where id=v_inv.id and company_id=v_company_id;
      v_remaining:=v_remaining-v_allocation;
      v_line_no:=v_line_no+1;
      v_allocations:=v_allocations+1;
      v_allocated_total:=v_allocated_total+v_allocation;
      insert into public.manager_import_postings(company_id,job_id,staging_id,
        source_line_no,record_type,record_id)
      values(v_company_id,p_job_id,v_pay.staging_id,v_line_no,
        'payment_allocation',v_allocation_id);
    end loop;
    v_unallocated_total:=v_unallocated_total+greatest(v_remaining,0);
  end loop;

  update public.import_jobs
  set report=coalesce(report,'{}'::jsonb) ||
    jsonb_build_object('financial_import',
      coalesce(report->'financial_import','{}'::jsonb) ||
      jsonb_build_object('payment_allocation',jsonb_build_object(
        'status','completed','completed_at',now(),'allocations',v_allocations,
        'allocated_total',round(v_allocated_total,2),
        'unallocated_total',round(v_unallocated_total,2),
        'method','FIFO by invoice date and contact; only customer receipts against sales and supplier payments against purchases.'
      ))),
    updated_at=now()
  where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object('success',true,'allocations',v_allocations,
    'allocated_total',round(v_allocated_total,2),
    'unallocated_total',round(v_unallocated_total,2),'status','completed');
end;
$function$;

revoke all on function public.allocate_manager_import_payments(integer) from public,anon;
grant execute on function public.allocate_manager_import_payments(integer) to authenticated,service_role;
