-- Safe, idempotent Manager.io posting into the native MSFactory ledgers.
-- Source staging is retained; every generated row is traceable to its source transaction.
create table if not exists public.manager_import_account_maps (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  source_name text not null,
  account_id integer not null references public.accounts(id),
  account_class text not null,
  created_at timestamptz not null default now(),
  unique (job_id, source_name)
);

create table if not exists public.manager_import_postings (
  id bigserial primary key,
  company_id integer not null references public.companies(id) on delete cascade,
  job_id integer not null references public.import_jobs(id) on delete cascade,
  staging_id bigint not null references public.manager_import_staging(id) on delete restrict,
  source_line_no integer not null default 0,
  record_type text not null,
  record_id integer not null,
  created_at timestamptz not null default now(),
  unique (job_id, staging_id, source_line_no, record_type)
);

alter table public.manager_import_account_maps enable row level security;
alter table public.manager_import_postings enable row level security;
revoke all on public.manager_import_account_maps from anon, authenticated;
revoke all on public.manager_import_postings from anon, authenticated;
grant select on public.manager_import_account_maps, public.manager_import_postings to service_role;
-- Keep the existing browser path working during rollout; the dedicated post-release
-- migration revokes this direct grant after the UI has switched to the guarded RPC.
grant select on public.manager_import_account_maps to authenticated;

create or replace function public.manager_import_amount(p_value text)
returns numeric
language sql immutable parallel safe
set search_path = ''
as $$
  select coalesce(
    nullif(replace(substring(coalesce(p_value,'') from '(-?[0-9][0-9,]*(\.[0-9]+)?)'), ',', ''), '')::numeric,
    0::numeric
  )
$$;

create or replace function public.import_manager_transactions(p_job_id integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_job record;
  v_tx record;
  v_line jsonb;
  v_item_line record;
  v_account record;
  v_contact_name text;
  v_contact_id integer;
  v_account_id integer;
  v_item_id integer;
  v_variant_id integer;
  v_warehouse_id integer;
  v_journal_id integer;
  v_invoice_id integer;
  v_payment_id integer;
  v_work_order_id integer;
  v_date date;
  v_operation text;
  v_reference text;
  v_cash_name text;
  v_amount numeric;
  v_debit numeric;
  v_credit numeric;
  v_qty numeric;
  v_unit_price numeric;
  v_total numeric;
  v_material_cost numeric;
  v_kind text;
  v_account_name text;
  v_account_class text;
  v_has_income boolean;
  v_parent_id integer;
  v_code text;
  v_line_no integer;
  v_lines_count integer;
  v_groups_count integer;
  v_expected_lines integer;
  v_source_debit_total numeric := 0;
  v_source_credit_total numeric := 0;
  v_posted_debit_total numeric := 0;
  v_posted_credit_total numeric := 0;
  v_warehouse_code text;
  v_warehouse_parent_id integer;
  v_journals integer := 0;
  v_journal_lines integer := 0;
  v_invoices integer := 0;
  v_payments integer := 0;
  v_work_orders integer := 0;
  v_movements integer := 0;
  v_accounts_created integer := 0;
  v_items_unmatched integer := 0;
  v_zero_value_invoices integer := 0;
  v_zero_value_payments integer := 0;
  v_contact_generic_customer integer;
  v_contact_generic_supplier integer;
  v_memo text;
  v_existing_id integer;
begin
  if v_uid is not null then
    select id into v_profile_id from public.profiles
    where auth_user_id = v_uid and is_active = true;
    if v_profile_id is null then
      raise exception 'حساب المستخدم غير مرتبط بملف مستخدم نشط';
    end if;
  elsif current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select j.* into v_job
  from public.import_jobs j
  where j.id = p_job_id
    and j.source = 'manager_local_file'
    and j.status = 'completed'
  for update;

  if not found then
    raise exception 'عملية استيراد Manager غير موجودة أو لم تعتمد بعد';
  end if;
  v_company_id := v_job.company_id;

  if v_uid is not null then
    select m.role into v_role
    from public.memberships m
    where m.company_id = v_company_id
      and m.user_id = v_profile_id
      and m.is_active = true
    limit 1;
    if coalesce(v_role,'') not in ('owner','admin') then
      raise exception 'ترحيل بيانات Manager متاح لمالك المصنع أو المدير فقط';
    end if;
  end if;

  if coalesce(v_job.report->'financial_import'->>'status','') = 'completed' then
    return jsonb_build_object(
      'success', true, 'already_completed', true,
      'financial_import', v_job.report->'financial_import'
    );
  end if;

  select count(*),
    coalesce(sum(jsonb_array_length(coalesce(payload->'lines','[]'::jsonb))),0),
    coalesce(sum(coalesce((payload->>'debit_total')::numeric,0)),0),
    coalesce(sum(coalesce((payload->>'credit_total')::numeric,0)),0)
  into v_groups_count,v_expected_lines,v_source_debit_total,v_source_credit_total
  from public.manager_import_staging
  where job_id=p_job_id and company_id=v_company_id and entity='transaction';

  if v_groups_count=0 or v_expected_lines=0 then
    raise exception 'لا توجد مجموعات معاملات أو سطور صالحة للترحيل';
  end if;

  if exists (
    select 1 from public.manager_import_staging s
    where s.job_id = p_job_id and s.company_id = v_company_id
      and s.entity = 'transaction'
      and (
        coalesce((s.payload->>'balanced')::boolean,false) is not true
        or abs(coalesce((s.payload->>'debit_total')::numeric,0)-coalesce((s.payload->>'credit_total')::numeric,0)) > 0.01
        or jsonb_array_length(coalesce(s.payload->'lines','[]'::jsonb)) = 0
      )
  ) then
    raise exception 'توجد مجموعة غير متزنة أو بلا سطور؛ تم إيقاف الترحيل بالكامل';
  end if;

  -- Explicit placeholders are used only for the 35 cash/bank vouchers that have no
  -- counterparty in the source file. Their name makes the missing source data visible.
  select id into v_contact_generic_customer from public.contacts
  where company_id=v_company_id and kind='customer'
    and name='عميل غير محدد (Manager)' limit 1;
  if v_contact_generic_customer is null then
    insert into public.contacts(name,kind,email,phone,address,tax_number,credit_limit,
      payment_terms_days,is_active,company_id,governorate,city,trade_type)
    values('عميل غير محدد (Manager)','customer','','','','',0,0,true,v_company_id,'','','r')
    returning id into v_contact_generic_customer;
  end if;

  select id into v_contact_generic_supplier from public.contacts
  where company_id=v_company_id and kind='supplier'
    and name='مورد غير محدد (Manager)' limit 1;
  if v_contact_generic_supplier is null then
    insert into public.contacts(name,kind,email,phone,address,tax_number,credit_limit,
      payment_terms_days,is_active,company_id,governorate,city,trade_type)
    values('مورد غير محدد (Manager)','supplier','','','','',0,0,true,v_company_id,'','','r')
    returning id into v_contact_generic_supplier;
  end if;

  -- Isolated warehouse keeps historical movements separate from live physical stock.
  v_warehouse_code:=case when p_job_id=5 then 'MGR-IMP' else 'MGR-IMP-'||p_job_id::text end;
  select id into v_warehouse_id from public.warehouses
  where company_id=v_company_id and code=v_warehouse_code limit 1;
  if v_warehouse_id is null then
    select id into v_warehouse_parent_id
    from public.warehouses
    where company_id=v_company_id and code='MAIN' and is_group=true and is_active=true
    limit 1;
    if v_warehouse_parent_id is null then
      raise exception 'المخزن الرئيسي النشط غير موجود للشركة المستوردة';
    end if;
    insert into public.warehouses(code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
    values(v_warehouse_code,'Manager Import Warehouse','مخزن حركات Manager المستوردة # '||p_job_id,
      v_warehouse_parent_id,false,'',
      'مخزن منفصل لحركات Manager التاريخية؛ يلزم مراجعته قبل دمجه مع المخزون التشغيلي.',
      true,v_company_id,'manager_import')
    returning id into v_warehouse_id;
  end if;

  -- Map source accounts to existing control accounts where the meaning is exact;
  -- create separate, typed leaf accounts for the remaining source names.
  for v_account in
    select distinct btrim(coalesce(nullif(l->>'الحساب',''), 'حساب غير محدد')) as source_name
    from public.manager_import_staging s
    cross join lateral jsonb_array_elements(s.payload->'lines') l
    where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
    union
    select distinct btrim(l->>'حساب بنكي أو نقدي')
    from public.manager_import_staging s
    cross join lateral jsonb_array_elements(s.payload->'lines') l
    where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
      and nullif(btrim(l->>'حساب بنكي أو نقدي'),'') is not null
  loop
    if exists(select 1 from public.manager_import_account_maps
      where job_id=p_job_id and source_name=v_account.source_name) then
      continue;
    end if;

    v_existing_id := null;
    v_account_class := null;
    v_code := case
      when v_account.source_name='العملاء' then '1100'
      when v_account.source_name='الموردون' then '2100'
      when v_account.source_name='المخزون الحالي' then '1200'
      when v_account.source_name='المخزون - تكلفة' then '5100'
      when v_account.source_name='المخزون - مبيعات' then '4100'
      when v_account.source_name='الأرباح المحتجزة' then '3200'
      when v_account.source_name='النقد و ما في حكمه' then '1010'
      when v_account.source_name='حسابات رأس المال' or v_account.source_name like '%رأس مال%' then '3100'
      else null
    end;
    if v_code is not null then
      select id into v_existing_id from public.accounts
      where company_id=v_company_id and code=v_code and is_active=true and is_group=false
      limit 1;
    end if;

    if v_existing_id is not null then
      select type into v_account_class from public.accounts
      where id=v_existing_id and company_id=v_company_id;
      if v_account_class is null then v_existing_id:=null; end if;
    end if;

    if v_existing_id is null then
      select id into v_existing_id from public.accounts
      where company_id=v_company_id and is_group=false
        and (name_ar=v_account.source_name or name=v_account.source_name)
        and type=v_account_class
      order by id limit 1;
    end if;

    if v_existing_id is null then
      if v_account.source_name in ('فودافون كاش','نقدي','CIB Bank') then
        v_account_class := 'asset';
      else
        select
          coalesce(sum(public.manager_import_amount(l->>'مدين')),0),
          coalesce(sum(public.manager_import_amount(l->>'دائن')),0),
          bool_or(coalesce(l->>'حساب قائمة دخل','')=v_account.source_name)
        into v_debit,v_credit,v_has_income
        from public.manager_import_staging s
        cross join lateral jsonb_array_elements(s.payload->'lines') l
        where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
          and btrim(coalesce(l->>'الحساب',''))=v_account.source_name;

        if v_account.source_name in ('الموردون','معلق') then
          v_account_class := case when v_debit>v_credit and v_account.source_name<>'الموردون' then 'asset' else 'liability' end;
        elsif v_account.source_name like '%قرض%' then
          v_account_class := case when v_debit>=v_credit then 'asset' else 'liability' end;
        elsif v_account.source_name like '%رأس مال%' or v_account.source_name like '%الأرباح المحتجزة%' then
          v_account_class := 'equity';
        elsif v_account.source_name like '%مصروف%' or v_account.source_name like '%رسوم%'
          or v_account.source_name like '%نثريات%' or v_account.source_name like '%هالك%'
          or v_account.source_name like '%شحن%' or v_account.source_name like '%انتقالات%'
          or v_account.source_name like '%مركبات%' or v_account.source_name like '%تبرعات%'
          or v_account.source_name like '%دعايه%' or v_account.source_name like '%خصومات المبيعات%'
          or v_account.source_name='المخزون - تكلفة' then
          v_account_class := 'expense';
        elsif coalesce(v_has_income,false) then
          v_account_class := case when v_credit>=v_debit then 'income' else 'expense' end;
        else
          v_account_class := case when v_debit>=v_credit then 'asset' else 'liability' end;
        end if;
      end if;

      select id into v_parent_id from public.accounts
      where company_id=v_company_id and type=v_account_class
        and is_group=true and is_active=true
      order by code limit 1;
      if v_parent_id is null then
        raise exception 'مجموعة الحسابات الرئيسية غير موجودة لنوع الحساب %',v_account_class;
      end if;
      v_code := case when v_account.source_name in ('فودافون كاش','نقدي','CIB Bank')
        then 'MGR5-CASH-'||upper(substr(md5(v_account.source_name),1,8))
        else 'MGR5-'||upper(substr(md5(v_account.source_name),1,10)) end;
      insert into public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,
        currency,description,company_id)
      values(v_code,left(v_account.source_name,200),left(v_account.source_name,200),
        v_account_class,v_parent_id,false,true,'EGP',
        'حساب مستورد من Manager.io. تم الاحتفاظ باسمه الأصلي وربطه بحركات المصدر.',v_company_id)
      returning id into v_existing_id;
      v_accounts_created:=v_accounts_created+1;
    end if;

    insert into public.manager_import_account_maps(company_id,job_id,source_name,account_id,account_class)
    select v_company_id,p_job_id,v_account.source_name,v_existing_id,a.type
    from public.accounts a where a.id=v_existing_id
    on conflict(job_id,source_name) do nothing;
  end loop;

  -- All 962 source groups are posted once. The journal is the canonical audit
  -- record; native documents point to the same journal entry, never post twice.
  for v_tx in
    select s.* from public.manager_import_staging s
    where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
    order by s.id
  loop
    if exists(select 1 from public.manager_import_postings p
      where p.job_id=p_job_id and p.staging_id=v_tx.id and p.record_type='journal') then
      continue;
    end if;

    v_operation := coalesce(v_tx.payload->>'operation','معاملة Manager');
    v_reference := coalesce(nullif(v_tx.payload->>'reference',''),v_tx.external_key);
    v_date := case
      when coalesce(v_tx.payload->>'date','') ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2,4}$'
        then to_date(v_tx.payload->>'date','MM/DD/YY')
      else coalesce(nullif(v_tx.payload->>'date','')::date, current_date)
    end;
    v_memo := left(v_operation||' — مرجع Manager: '||v_reference||' — '||coalesce(v_tx.label,''),1000);

    insert into public.journal_entries(entry_date,period_id,reference,memo,source_type,source_id,
      created_by_id,created_at,company_id)
    values(v_date,null,'MGR-'||p_job_id||'-'||v_tx.external_key,v_memo,
      'manager_import',v_tx.id,v_profile_id,now(),v_company_id)
    returning id into v_journal_id;
    v_journals:=v_journals+1;

    v_line_no:=0;
    for v_line in select value from jsonb_array_elements(v_tx.payload->'lines')
    loop
      v_line_no:=v_line_no+1;
      v_account_name:=btrim(coalesce(nullif(v_line->>'الحساب',''),'حساب غير محدد'));
      v_cash_name:=nullif(btrim(v_line->>'حساب بنكي أو نقدي'),'');
      if v_account_name='النقد و ما في حكمه' and v_cash_name is not null then
        v_account_name:=v_cash_name;
      end if;

      select account_id into v_account_id from public.manager_import_account_maps
      where job_id=p_job_id and source_name=v_account_name;
      if v_account_id is null then
        raise exception 'لم يتم ربط الحساب المصدر «%» في المعاملة %',v_account_name,v_tx.external_key;
      end if;

      v_debit:=public.manager_import_amount(v_line->>'مدين');
      v_credit:=public.manager_import_amount(v_line->>'دائن');
      v_contact_name:=nullif(btrim(coalesce(v_line->>'العميل',v_line->>'المورد')),'');
      v_contact_id:=null;
      if v_contact_name is not null then
        select c.id into v_contact_id from public.contacts c
        where c.company_id=v_company_id and c.name=v_contact_name
          and c.kind in ('customer','supplier','both')
        order by case
          when v_operation in ('فاتورة مبيعات','إشعار دائن','سند قبض') and c.kind='customer' then 0
          when v_operation in ('فاتورة مشتريات','إشعار مدين','سند صرف') and c.kind='supplier' then 0
          else 1 end, c.id
        limit 1;
      end if;

      insert into public.journal_lines(entry_id,account_id,contact_id,description,debit,credit,company_id)
      values(v_journal_id,v_account_id,v_contact_id,
        left(coalesce(nullif(v_line->>'بيان السطر',''),nullif(v_line->>'البيان',''),
          nullif(v_line->>'البند',''),v_operation),500),
        v_debit,v_credit,v_company_id);
      v_journal_lines:=v_journal_lines+1;
    end loop;

    insert into public.manager_import_postings(company_id,job_id,staging_id,record_type,record_id)
    values(v_company_id,p_job_id,v_tx.id,'journal',v_journal_id);

    -- Sales, purchases and their credit/debit notes appear in the native invoices screen.
    if v_operation in ('فاتورة مبيعات','فاتورة مشتريات','إشعار دائن','إشعار مدين') then
      -- Keep zero-value source documents in the imported journal/history, but
      -- do not fabricate an operational invoice with a zero total.
      if v_operation in ('فاتورة مبيعات','إشعار دائن') then
        select coalesce(sum(public.manager_import_amount(l->>'مدين')),0)
          + coalesce(sum(public.manager_import_amount(l->>'دائن')),0)
        into v_total
        from jsonb_array_elements(v_tx.payload->'lines') l
        where l->>'الحساب'='العملاء';
      else
        select coalesce(sum(public.manager_import_amount(l->>'مدين')),0)
          + coalesce(sum(public.manager_import_amount(l->>'دائن')),0)
        into v_total
        from jsonb_array_elements(v_tx.payload->'lines') l
        where l->>'الحساب'='الموردون';
      end if;
      v_total:=abs(coalesce(v_total,0));
      if v_total<=0 then
        v_zero_value_invoices:=v_zero_value_invoices+1;
      else
      v_contact_name:=null;
      select coalesce(l->>'العميل',l->>'المورد') into v_contact_name
      from jsonb_array_elements(v_tx.payload->'lines') l
      where nullif(coalesce(l->>'العميل',l->>'المورد'),'') is not null limit 1;
      if v_operation in ('فاتورة مبيعات','إشعار دائن') then
        select id into v_contact_id from public.contacts
        where company_id=v_company_id and name=v_contact_name and kind in ('customer','both')
        order by case when kind='customer' then 0 else 1 end,id limit 1;
      else
        select id into v_contact_id from public.contacts
        where company_id=v_company_id and name=v_contact_name and kind in ('supplier','both')
        order by case when kind='supplier' then 0 else 1 end,id limit 1;
      end if;
      if v_contact_id is null then
        raise exception 'تعذر ربط طرف الفاتورة % للمعاملة %',coalesce(v_contact_name,'(فارغ)'),v_tx.external_key;
      end if;

      if v_operation='فاتورة مبيعات' then v_kind:='sales';
      elsif v_operation='فاتورة مشتريات' then v_kind:='purchase';
      elsif v_operation='إشعار دائن' then v_kind:='sales_return';
      else v_kind:='purchase_return'; end if;

      insert into public.invoices(kind,number,contact_id,issue_date,due_date,status,notes,currency,
        subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,issued_at,
        company_id,created_at,updated_at)
      values(v_kind,'MGR-'||case when v_kind in ('sales','sales_return') then 'S-' else 'P-' end||
        coalesce(nullif(v_reference,''),'NOREF')||'-'||v_tx.id,
        v_contact_id,v_date,null,'issued',
        left('مستورد من Manager.io — المصدر محفوظ — العملية: '||v_operation||' — المرجع: '||v_reference,2000),
        'EGP',v_total,0,0,v_total,0,v_journal_id,v_profile_id,now(),v_company_id,now(),now())
      returning id into v_invoice_id;
      v_invoices:=v_invoices+1;

      -- Duplicate accounting rows for the same item/qty/price are collapsed into
      -- one commercial invoice line; zero-value detail rows remain when unique.
      for v_item_line in
        select item_name,qty,unit_price,max(line_amount) as line_amount,
          (array_agg(account_name order by line_amount desc))[1] as account_name
        from (
          select nullif(btrim(l->>'البند'),'') as item_name,
            abs(public.manager_import_amount(l->>'الكمية')) as qty,
            public.manager_import_amount(l->>'سعر الوحدة') as unit_price,
            greatest(public.manager_import_amount(l->>'مدين'),
              public.manager_import_amount(l->>'دائن')) as line_amount,
            btrim(coalesce(l->>'الحساب','')) as account_name
          from jsonb_array_elements(v_tx.payload->'lines') l
          where nullif(btrim(l->>'البند'),'') is not null
            and nullif(btrim(l->>'الكمية'),'') is not null
        ) src
        group by item_name,qty,unit_price
        order by item_name,qty,unit_price
      loop
        if v_item_line.qty<=0 then continue; end if;
        select id into v_item_id from public.items
        where company_id=v_company_id
          and (name_ar=v_item_line.item_name or name=v_item_line.item_name)
        order by id limit 1;
        v_account_id:=null;
        select account_id into v_account_id from public.manager_import_account_maps
        where job_id=p_job_id and source_name=v_item_line.account_name;
        insert into public.invoice_lines(invoice_id,description,quantity,unit_price,discount_rate,tax_rate,
          account_id,company_id,item_id,variant_id,warehouse_id,cost_amount,cost_manufactured,
          cost_purchased,quantity_manufactured,quantity_purchased,source_line_id)
        values(v_invoice_id,left(v_item_line.item_name,500),v_item_line.qty,v_item_line.unit_price,
          0,0,v_account_id,v_company_id,v_item_id,null,null,0,0,0,0,0,null);
      end loop;

      insert into public.manager_import_postings(company_id,job_id,staging_id,record_type,record_id)
      values(v_company_id,p_job_id,v_tx.id,'invoice',v_invoice_id);
      end if;
    end if;

    -- Cash receipts and payments are native vouchers. Missing source counterparties
    -- use explicitly named generic contacts rather than being assigned to a real person.
    if v_operation in ('سند قبض','سند صرف') then
      -- Zero-value vouchers remain represented by their immutable imported
      -- journal entry and source payload; no zero-amount payment is created.
      if v_operation='سند قبض' then
        select coalesce(sum(public.manager_import_amount(l->>'مدين')),0) into v_amount
        from jsonb_array_elements(v_tx.payload->'lines') l
        where nullif(btrim(l->>'حساب بنكي أو نقدي'),'') is not null;
      else
        select coalesce(sum(public.manager_import_amount(l->>'دائن')),0) into v_amount
        from jsonb_array_elements(v_tx.payload->'lines') l
        where nullif(btrim(l->>'حساب بنكي أو نقدي'),'') is not null;
      end if;
      v_amount:=abs(coalesce(v_amount,0));
      if v_amount<=0 then
        v_zero_value_payments:=v_zero_value_payments+1;
      else
      v_contact_name:=null;
      select coalesce(l->>'العميل',l->>'المورد') into v_contact_name
      from jsonb_array_elements(v_tx.payload->'lines') l
      where nullif(coalesce(l->>'العميل',l->>'المورد'),'') is not null limit 1;
      if v_operation='سند قبض' then
        if v_contact_name is null then v_contact_id:=v_contact_generic_customer;
        else
          select c.id into v_contact_id from public.contacts c
          where c.company_id=v_company_id and c.name=v_contact_name
            and c.kind in ('customer','supplier','both')
          order by case
            when exists(select 1 from jsonb_array_elements(v_tx.payload->'lines') x
              where nullif(x->>'المورد','')=v_contact_name) and c.kind='supplier' then 0
            when exists(select 1 from jsonb_array_elements(v_tx.payload->'lines') x
              where nullif(x->>'العميل','')=v_contact_name) and c.kind='customer' then 0
            else 1 end,c.id limit 1;
        end if;
        v_kind:='receive';
      else
        if v_contact_name is null then v_contact_id:=v_contact_generic_supplier;
        else
          select c.id into v_contact_id from public.contacts c
          where c.company_id=v_company_id and c.name=v_contact_name
            and c.kind in ('customer','supplier','both')
          order by case
            when exists(select 1 from jsonb_array_elements(v_tx.payload->'lines') x
              where nullif(x->>'المورد','')=v_contact_name) and c.kind='supplier' then 0
            when exists(select 1 from jsonb_array_elements(v_tx.payload->'lines') x
              where nullif(x->>'العميل','')=v_contact_name) and c.kind='customer' then 0
            else 1 end,c.id limit 1;
        end if;
        v_kind:='pay';
      end if;
      if v_contact_id is null then raise exception 'تعذر ربط طرف السند %',v_tx.external_key; end if;

      v_cash_name:=null;
      select nullif(btrim(l->>'حساب بنكي أو نقدي'),'') into v_cash_name
      from jsonb_array_elements(v_tx.payload->'lines') l
      where nullif(btrim(l->>'حساب بنكي أو نقدي'),'') is not null limit 1;
      v_account_id:=null;
      if v_cash_name is not null then
        select account_id into v_account_id from public.manager_import_account_maps
        where job_id=p_job_id and source_name=v_cash_name;
      end if;
      if v_account_id is null then
        select account_id into v_account_id from public.manager_import_account_maps
        where job_id=p_job_id and source_name='النقد و ما في حكمه';
      end if;
      if v_account_id is null then raise exception 'تعذر ربط الحساب النقدي للسند %',v_tx.external_key; end if;

      insert into public.payments(kind,number,contact_id,date,amount,bank_account_id,reference,
        journal_entry_id,created_by_id,company_id,created_at,updated_at,batch_key)
      values(v_kind,'MGR-'||case when v_kind='receive' then 'R-' else 'P-' end||v_tx.id,
        v_contact_id,v_date,v_amount,v_account_id,
        coalesce(nullif(v_reference,''),v_tx.external_key),v_journal_id,v_profile_id,
        v_company_id,now(),now(),'manager-import:'||p_job_id||':'||v_tx.id)
      returning id into v_payment_id;
      v_payments:=v_payments+1;
      insert into public.manager_import_postings(company_id,job_id,staging_id,record_type,record_id)
      values(v_company_id,p_job_id,v_tx.id,'payment',v_payment_id);
      end if;
    end if;

    -- Production orders are imported as completed historical orders. They link to
    -- existing placeholder products, materials and the same already-posted journal.
    if v_operation='أمر إنتاج' then
      v_item_id:=null; v_qty:=0; v_variant_id:=null; v_material_cost:=0;
      for v_line in select value from jsonb_array_elements(v_tx.payload->'lines')
      loop
        if btrim(coalesce(v_line->>'الحساب',''))='المخزون الحالي'
          and public.manager_import_amount(v_line->>'مدين')>0
          and public.manager_import_amount(v_line->>'الكمية')<0
          and nullif(btrim(v_line->>'البند'),'') is not null then
          select id into v_item_id from public.items
          where company_id=v_company_id and name_ar=btrim(v_line->>'البند')
          order by id limit 1;
          v_qty:=abs(public.manager_import_amount(v_line->>'الكمية'));
          exit;
        end if;
      end loop;
      if v_item_id is null or v_qty<=0 then
        raise exception 'لم يتم تحديد الصنف والكمية الناتجة لأمر الإنتاج %',v_tx.external_key;
      end if;

      select coalesce(sum(public.manager_import_amount(l->>'دائن')),0) into v_material_cost
      from jsonb_array_elements(v_tx.payload->'lines') l
      where btrim(coalesce(l->>'الحساب',''))='المخزون الحالي'
        and public.manager_import_amount(l->>'دائن')>0
        and public.manager_import_amount(l->>'الكمية')>0;

      select id into v_variant_id from public.item_variants
      where company_id=v_company_id and item_id=v_item_id order by id limit 1;
      if v_variant_id is null then
        insert into public.item_variants(item_id,code,colour,size,attributes,barcode,is_active,company_id)
        values(v_item_id,'MGR-BASE-'||v_item_id,'','عام','{}','',true,v_company_id)
        returning id into v_variant_id;
      end if;

      insert into public.work_orders(number,status,item_id,variant_id,warehouse_id,quantity,
        produced_quantity,start_date,due_date,completed_at,notes,material_cost,unit_cost,
        created_by_id,company_id,created_at,updated_at)
      values('MGR-WO-'||coalesce(nullif(v_reference,''),'N')||'-'||v_tx.id,'completed',
        v_item_id,v_variant_id,v_warehouse_id,v_qty,v_qty,v_date,v_date,now(),
        left('أمر إنتاج مستورد من Manager.io — '||coalesce(v_tx.label,''),2000),
        v_material_cost,case when v_qty>0 then v_material_cost/v_qty else 0 end,
        v_profile_id,v_company_id,now(),now())
      returning id into v_work_order_id;
      v_work_orders:=v_work_orders+1;

      insert into public.work_order_outputs(work_order_id,item_id,variant_id,warehouse_id,
        planned_quantity,produced_quantity,company_id)
      values(v_work_order_id,v_item_id,v_variant_id,v_warehouse_id,v_qty,v_qty,v_company_id);

      for v_line in select value from jsonb_array_elements(v_tx.payload->'lines')
      loop
        if btrim(coalesce(v_line->>'الحساب',''))='المخزون الحالي'
          and public.manager_import_amount(v_line->>'دائن')>0
          and public.manager_import_amount(v_line->>'الكمية')>0
          and nullif(btrim(v_line->>'البند'),'') is not null then
          select id into v_item_id from public.items
          where company_id=v_company_id and name_ar=btrim(v_line->>'البند')
          order by id limit 1;
          if v_item_id is not null then
            insert into public.work_order_materials(work_order_id,item_id,variant_id,quantity,
              cost_amount,notes,company_id,warehouse_id)
            values(v_work_order_id,v_item_id,null,
              abs(public.manager_import_amount(v_line->>'الكمية')),
              public.manager_import_amount(v_line->>'دائن'),
              left(coalesce(v_line->>'البيان',''),500),v_company_id,v_warehouse_id);
          end if;
        end if;
      end loop;

      insert into public.manager_import_postings(company_id,job_id,staging_id,record_type,record_id)
      values(v_company_id,p_job_id,v_tx.id,'work_order',v_work_order_id);
    end if;

    -- Stock movements are created only from the source inventory account lines.
    -- Debit means stock in; credit means stock out. Zero-value item details are kept.
    v_line_no:=0;
    for v_line in select value from jsonb_array_elements(v_tx.payload->'lines')
    loop
      v_line_no:=v_line_no+1;
      if btrim(coalesce(v_line->>'الحساب',''))<>'المخزون الحالي'
        or nullif(btrim(v_line->>'البند'),'') is null
        or public.manager_import_amount(v_line->>'الكمية')=0 then
        continue;
      end if;
      select id into v_item_id from public.items
      where company_id=v_company_id and name_ar=btrim(v_line->>'البند')
      order by id limit 1;
      if v_item_id is null then
        v_items_unmatched:=v_items_unmatched+1;
        continue;
      end if;

      v_debit:=public.manager_import_amount(v_line->>'مدين');
      v_credit:=public.manager_import_amount(v_line->>'دائن');
      v_qty:=abs(public.manager_import_amount(v_line->>'الكمية'));
      if v_debit>0 then v_qty:=v_qty;
      elsif v_credit>0 then v_qty:=-v_qty;
      elsif v_operation in ('فاتورة مبيعات','شطب مخزون') then v_qty:=-v_qty;
      elsif v_operation in ('فاتورة مشتريات','إشعار دائن') then v_qty:=v_qty;
      elsif v_operation='إشعار مدين' then v_qty:=-v_qty;
      elsif v_operation='أمر إنتاج' then
        if public.manager_import_amount(v_line->>'الكمية')<0 then v_qty:=v_qty;
        else v_qty:=-v_qty; end if;
      else
        continue;
      end if;
      v_amount:=greatest(v_debit,v_credit);
      v_unit_price:=public.manager_import_amount(v_line->>'سعر الوحدة');
      if v_amount>0 and abs(v_qty)>0 then v_unit_price:=v_amount/abs(v_qty); end if;

      insert into public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,
        quantity,unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,
        created_at,company_id)
      values(v_date,'manager_import',v_item_id,null,v_warehouse_id,v_qty,v_unit_price,
        v_amount,'manager_import',v_tx.id,'MGR-'||v_tx.external_key,
        left('حركة مخزون مستوردة من Manager.io — '||v_operation||' — '||
          coalesce(v_line->>'البيان',''),1000),v_profile_id,now(),v_company_id)
      returning id into v_existing_id;
      insert into public.manager_import_postings(company_id,job_id,staging_id,source_line_no,
        record_type,record_id)
      values(v_company_id,p_job_id,v_tx.id,v_line_no,'stock_movement',v_existing_id);
      v_movements:=v_movements+1;
    end loop;
  end loop;

  -- Reconcile the posted journal back to every source transaction and every cent.
  select count(*) into v_existing_id
  from public.manager_import_postings
  where job_id=p_job_id and record_type='journal';
  if v_existing_id<>v_groups_count then
    raise exception 'لم يتم ترحيل كل المجموعات: % من %',v_existing_id,v_groups_count;
  end if;

  select count(*) into v_lines_count
  from public.manager_import_postings p
  join public.journal_entries je on je.id=p.record_id
  join public.journal_lines jl on jl.entry_id=je.id
  where p.job_id=p_job_id and p.record_type='journal';
  if v_lines_count<>v_expected_lines then
    raise exception 'عدد سطور القيود بعد الترحيل غير مطابق للمصدر: % بدلاً من %',v_lines_count,v_expected_lines;
  end if;

  select coalesce(sum(jl.debit),0),coalesce(sum(jl.credit),0)
  into v_posted_debit_total,v_posted_credit_total
  from public.manager_import_postings p
  join public.journal_lines jl on jl.entry_id=p.record_id
  where p.job_id=p_job_id and p.record_type='journal';

  if abs(v_posted_debit_total-v_source_debit_total)>0.01
     or abs(v_posted_credit_total-v_source_credit_total)>0.01 then
    raise exception 'فشل تطابق إجمالي المدين والدائن مع ملف Excel؛ تم التراجع عن العملية';
  end if;

  update public.manager_import_staging
  set mapping_status='validated',mapped_entity='journal_entries',
      validation_errors='[]'::jsonb
  where job_id=p_job_id and company_id=v_company_id and entity='transaction';

  update public.import_jobs
  set report=coalesce(report,'{}'::jsonb) ||
    jsonb_build_object('financial_import',jsonb_build_object(
      'status','completed','completed_at',now(),'company_id',v_company_id,
      'source_groups',v_groups_count,'journal_entries',v_journals,
      'journal_lines',v_lines_count,'invoices',v_invoices,'payments',v_payments,
      'zero_value_invoices_kept_as_history',v_zero_value_invoices,
      'zero_value_payments_kept_as_history',v_zero_value_payments,
      'work_orders',v_work_orders,'stock_movements',v_movements,
      'accounts_created',v_accounts_created,'unmatched_items',v_items_unmatched,
      'source_debit_total',round(v_source_debit_total,2),'source_credit_total',round(v_source_credit_total,2),
      'posted_debit_total',round(v_posted_debit_total,2),'posted_credit_total',round(v_posted_credit_total,2),
      'reconciliation','passed',
      'note','تم ترحيل القيود والمستندات والسندات وأوامر الإنتاج وحركات المخزون. تم حفظ السطور الصفرية في دفتر اليومية، كما تم الاحتفاظ بالمستندات والسندات ذات القيمة الصفرية في سجل المصدر دون إنشاء مستندات تشغيلية أو سندات مالية بقيمة صفر. الحركات المخزنية في مخزن Manager منفصل للمراجعة.'
    )),
    updated_at=now()
  where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object(
    'success',true,'source_groups',v_groups_count,'journal_entries',v_journals,
    'journal_lines',v_lines_count,'invoices',v_invoices,'payments',v_payments,
    'zero_value_invoices_kept_as_history',v_zero_value_invoices,
    'zero_value_payments_kept_as_history',v_zero_value_payments,
    'work_orders',v_work_orders,'stock_movements',v_movements,
    'accounts_created',v_accounts_created,'unmatched_items',v_items_unmatched,
    'debit_total',round(v_posted_debit_total,2),'credit_total',round(v_posted_credit_total,2),
    'reconciliation','passed'
  );
end;
$function$;

revoke all on function public.import_manager_transactions(integer) from public, anon;
grant execute on function public.import_manager_transactions(integer) to authenticated, service_role;
