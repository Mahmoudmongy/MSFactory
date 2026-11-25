-- Preserve unmatched Manager catalog rows for explicit classification.
-- The item-type guard introduced in forward migration 18 intentionally blocks
-- creating new legacy item_type='product' rows. This RPC must respect that rule.

create or replace function public.approve_manager_import(p_job_id integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_row record;
  v_contact_id integer;
  v_item_id integer;
  v_customers integer := 0;
  v_suppliers integer := 0;
  v_items integer := 0;
  v_existing integer := 0;
  v_unprocessed integer := 0;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select id into v_profile_id from public.profiles where auth_user_id=v_uid and is_active=true;
  if v_profile_id is null then raise exception 'حساب المستخدم غير مرتبط بملف مستخدم نشط'; end if;

  select j.company_id into v_company_id from public.import_jobs j
  where j.id=p_job_id and j.source='manager_local_file' and j.status in ('staged','completed')
  for update;
  if v_company_id is null then raise exception 'عملية الاستيراد غير موجودة أو غير جاهزة للاعتماد'; end if;

  select m.role into v_role from public.memberships m
  where m.company_id=v_company_id and m.user_id=v_profile_id and m.is_active=true limit 1;
  if coalesce(v_role,'') not in ('owner','admin') then
    raise exception 'صلاحية اعتماد الاستيراد متاحة لمالك المصنع أو المدير فقط';
  end if;

  if exists(select 1 from public.import_jobs where id=p_job_id and company_id=v_company_id and status='completed') then
    select count(*) filter(where entity='customer' and mapping_status='validated'),
           count(*) filter(where entity='supplier' and mapping_status='validated'),
           count(*) filter(where entity='item' and mapping_status='validated'),
           count(*) filter(where entity='item' and mapping_status in ('unmapped','rejected'))
    into v_customers,v_suppliers,v_items,v_unprocessed
    from public.manager_import_staging where job_id=p_job_id and company_id=v_company_id;
    return jsonb_build_object('success',true,'already_approved',true,
      'customers_created',v_customers,'suppliers_created',v_suppliers,'items_created',v_items,
      'existing_matched',0,'skipped_or_rejected',v_unprocessed,
      'message','تم اعتماد هذه العملية من قبل؛ الأصناف غير المطابقة ما زالت في المراجعة ولم يتم تصنيفها تلقائياً.');
  end if;

  for v_row in select * from public.manager_import_staging
    where job_id=p_job_id and company_id=v_company_id
      and entity in ('customer','supplier','item')
      and mapping_status in ('pending','suggested','unmapped')
    order by entity,id for update
  loop
    if nullif(btrim(v_row.label),'') is null then
      update public.manager_import_staging set mapping_status='rejected',
        validation_errors=jsonb_build_array('الاسم فارغ ولا يمكن اعتماده') where id=v_row.id;
      v_unprocessed:=v_unprocessed+1; continue;
    end if;

    if v_row.entity in ('customer','supplier') then
      select c.id into v_contact_id from public.contacts c
      where c.company_id=v_company_id
        and c.kind=case when v_row.entity='customer' then 'customer' else 'supplier' end
        and lower(btrim(c.name))=lower(btrim(v_row.label))
      order by c.id limit 1;

      if v_contact_id is null then
        insert into public.contacts(name,kind,email,phone,address,tax_number,credit_limit,
          payment_terms_days,is_active,company_id,governorate,city,trade_type)
        values(left(btrim(v_row.label),200),
          case when v_row.entity='customer' then 'customer' else 'supplier' end,
          '','','','',0,0,true,v_company_id,'','','r')
        returning id into v_contact_id;
        if v_row.entity='customer' then v_customers:=v_customers+1;
        else v_suppliers:=v_suppliers+1; end if;
      else v_existing:=v_existing+1; end if;

      update public.manager_import_staging set mapping_status='validated',
        mapped_entity='contacts',mapped_local_id=v_contact_id,validation_errors='[]'::jsonb
      where id=v_row.id;
    else
      select i.id into v_item_id from public.items i
      where i.company_id=v_company_id and lower(btrim(i.name_ar))=lower(btrim(v_row.label))
      order by i.id limit 1;

      IF v_item_id IS NULL THEN
        -- Never create a new operational item with the legacy generic type
        -- "product". The source catalog mixes garments, fabrics and supplies;
        -- retain unmatched rows for explicit classification instead.
        UPDATE public.manager_import_staging
        SET mapping_status='unmapped',
            mapped_entity='items',
            mapped_local_id=NULL,
            validation_errors=jsonb_build_array(
              'الصنف غير مطابق لصنف موجود؛ يلزم تصنيفه صراحةً (مشتَرى أو مُصنَّع أو كلاهما أو خدمة) قبل إنشائه.'
            )
        WHERE id=v_row.id AND company_id=v_company_id;
        v_unprocessed:=v_unprocessed+1;
      ELSE
        v_existing:=v_existing+1;
        UPDATE public.manager_import_staging
        SET mapping_status='validated',mapped_entity='items',
            mapped_local_id=v_item_id,validation_errors='[]'::jsonb
        WHERE id=v_row.id AND company_id=v_company_id;
      END IF;
    end if;
  end loop;

  update public.import_jobs set status='completed',dry_run=false,finished_at=now(),
    report=coalesce(report,'{}'::jsonb)||jsonb_build_object('approval',jsonb_build_object(
      'approved_at',now(),'approved_by_profile_id',v_profile_id,
      'customers_created',v_customers,'suppliers_created',v_suppliers,'items_created',v_items,
      'existing_matched',v_existing,'skipped_or_rejected',v_unprocessed,
      'transactions_imported',0,'accounts_imported',0,
      'note','اعتماد البيانات التعريفية فقط. الحركات والحسابات المالية لم ترحل ولم تتغير الأرصدة.')),
    updated_at=now()
  where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object('success',true,'customers_created',v_customers,
    'suppliers_created',v_suppliers,'items_created',v_items,'existing_matched',v_existing,
    'skipped_or_rejected',v_unprocessed,'transactions_imported',0,'accounts_imported',0,
    'message','تم اعتماد العملاء والموردين ومطابقة الأصناف الموجودة فقط. الأصناف الجديدة غير المصنفة بقيت في المراجعة؛ لم يتم إنشاء أصناف تشغيلية أو ترحيل الحركات المالية أو تغيير الأرصدة.');
end;
$$;
revoke all on function public.approve_manager_import(integer) from public;
grant execute on function public.approve_manager_import(integer) to authenticated;

-- Keep the approval RPC unavailable to anonymous callers.
REVOKE ALL ON FUNCTION public.approve_manager_import(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_manager_import(integer) TO authenticated;
