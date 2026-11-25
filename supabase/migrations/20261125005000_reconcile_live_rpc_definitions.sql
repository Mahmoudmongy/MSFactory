-- Reconcile nine live RPC definitions with the canonical, CI-replayed migration chain.

-- Function/ACL-only; no business rows or migration history are mutated.

-- Canonical tested definition from 20261125002002_202611220015_atomic_item_maintenance.sql
CREATE OR REPLACE FUNCTION public.update_item(
  p_company_id integer,
  p_item_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_item public.items%ROWTYPE;
  v_code text;
  v_name text;
  v_name_ar text;
  v_type text;
  v_group_id integer;
  v_unit_id integer;
  v_tax_id integer;
  v_warehouse_id integer;
  v_purchase numeric(18,6);
  v_sale numeric(18,6);
  v_reorder numeric(18,4);
  v_track boolean;
  v_active boolean;
  v_has_variants boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'item:manage') THEN
    RAISE EXCEPTION 'Item management permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=p_item_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found' USING ERRCODE='P0002'; END IF;

  v_code:=CASE WHEN p_payload ? 'code' THEN btrim(COALESCE(p_payload->>'code','')) ELSE v_item.code END;
  v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_item.name END;
  v_name_ar:=CASE WHEN p_payload ? 'name_ar' THEN btrim(COALESCE(p_payload->>'name_ar','')) ELSE v_item.name_ar END;
  -- Preserve legacy Manager classifications until an authorized user explicitly
  -- reclassifies the item; never silently turn finished garments into purchases.
  v_type:=CASE WHEN p_payload ? 'item_type' THEN COALESCE(p_payload->>'item_type','')
   ELSE v_item.item_type END;
  v_group_id:=CASE WHEN p_payload ? 'item_group_id' THEN NULLIF(p_payload->>'item_group_id','')::integer ELSE v_item.item_group_id END;
  v_unit_id:=CASE WHEN p_payload ? 'base_unit_id' THEN NULLIF(p_payload->>'base_unit_id','')::integer ELSE v_item.base_unit_id END;
  v_tax_id:=CASE WHEN p_payload ? 'tax_code_id' THEN NULLIF(p_payload->>'tax_code_id','')::integer ELSE v_item.tax_code_id END;
  v_warehouse_id:=CASE WHEN p_payload ? 'default_warehouse_id' THEN NULLIF(p_payload->>'default_warehouse_id','')::integer ELSE v_item.default_warehouse_id END;
  v_purchase:=CASE WHEN p_payload ? 'purchase_price' THEN COALESCE((p_payload->>'purchase_price')::numeric,v_item.purchase_price) ELSE v_item.purchase_price END;
  v_sale:=CASE WHEN p_payload ? 'sale_price' THEN COALESCE((p_payload->>'sale_price')::numeric,v_item.sale_price) ELSE v_item.sale_price END;
  v_reorder:=CASE WHEN p_payload ? 'reorder_level' THEN COALESCE((p_payload->>'reorder_level')::numeric,v_item.reorder_level) ELSE v_item.reorder_level END;
  v_track:=CASE WHEN p_payload ? 'track_inventory' THEN COALESCE((p_payload->>'track_inventory')::boolean,v_item.track_inventory) ELSE v_item.track_inventory END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_item.is_active) ELSE v_item.is_active END;
  v_has_variants:=CASE WHEN p_payload ? 'has_variants' THEN COALESCE((p_payload->>'has_variants')::boolean,v_item.has_variants) ELSE v_item.has_variants END;

  IF v_code='' OR length(v_code)>40 OR v_name='' OR length(v_name)>200 OR length(v_name_ar)>200 THEN
    RAISE EXCEPTION 'Valid item code and name are required' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('purchased','manufactured','both','service') AND NOT (v_type='product' AND v_item.item_type='product') THEN
    RAISE EXCEPTION 'Invalid item type' USING ERRCODE='22023';
  END IF;
  IF v_purchase<0 OR v_sale<0 OR v_reorder<0 THEN
    RAISE EXCEPTION 'Prices and reorder level cannot be negative' USING ERRCODE='22023';
  END IF;
  IF v_unit_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.units_of_measure WHERE id=v_unit_id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Base unit is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_group_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.item_groups WHERE id=v_group_id AND company_id=p_company_id
  ) THEN RAISE EXCEPTION 'Item group is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_tax_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.tax_codes WHERE id=v_tax_id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Tax code is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  IF v_warehouse_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.warehouses WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group
  ) THEN RAISE EXCEPTION 'Default warehouse is invalid or belongs to another company' USING ERRCODE='23503'; END IF;
  -- The flag may never hide existing variants from the catalogue or scanner.
  v_has_variants:=v_has_variants OR EXISTS(
    SELECT 1 FROM public.item_variants WHERE item_id=p_item_id AND company_id=p_company_id
  );

  UPDATE public.items SET
    code=v_code,name=v_name,name_ar=v_name_ar,
    description=CASE WHEN p_payload ? 'description' THEN COALESCE(p_payload->>'description','') ELSE description END,
    item_type=v_type,item_group_id=v_group_id,base_unit_id=v_unit_id,
    track_inventory=v_track,has_variants=v_has_variants,
    purchase_price=v_purchase,sale_price=v_sale,tax_code_id=v_tax_id,
    reorder_level=v_reorder,default_warehouse_id=v_warehouse_id,
    image_url=CASE WHEN p_payload ? 'image_url' THEN COALESCE(p_payload->>'image_url','') ELSE image_url END,
    notes=CASE WHEN p_payload ? 'notes' THEN COALESCE(p_payload->>'notes','') ELSE notes END,
    is_active=v_active,updated_at=now()
  WHERE id=p_item_id AND company_id=p_company_id
  RETURNING * INTO v_item;

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('item.update','item',p_item_id,'تعديل الصنف '||v_item.code,
    jsonb_build_object('changed_fields',p_payload)::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_item);
END
$$;

-- Canonical tested definition from 20261125002004_factory_load_bootstrap.sql
CREATE OR REPLACE FUNCTION public.factory_load_bootstrap(p_company_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.memberships AS m ON m.user_id = p.id
    JOIN public.companies AS c ON c.id = m.company_id
    WHERE p.auth_user_id = auth.uid()
      AND p.is_active IS TRUE
      AND m.company_id = p_company_id
      AND m.is_active IS TRUE
      AND c.is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Active company membership required'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'accounts', COALESCE((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.code, a.id)
      FROM public.accounts AS a WHERE a.company_id = p_company_id
    ), '[]'::jsonb),
    'contacts', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.name, c.id)
      FROM public.contacts AS c WHERE c.company_id = p_company_id
    ), '[]'::jsonb),
    'invoices', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(i) || jsonb_build_object('lines', COALESCE((
          SELECT jsonb_agg(to_jsonb(il) ORDER BY il.id)
          FROM public.invoice_lines AS il
          WHERE il.invoice_id = i.id AND il.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY i.issue_date, i.id
      )
      FROM public.invoices AS i WHERE i.company_id = p_company_id
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(p) || jsonb_build_object('allocations', COALESCE((
          SELECT jsonb_agg(to_jsonb(pa) ORDER BY pa.id)
          FROM public.payment_allocations AS pa
          WHERE pa.payment_id = p.id AND pa.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY p.date, p.id
      )
      FROM public.payments AS p WHERE p.company_id = p_company_id
    ), '[]'::jsonb),
    'journal', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(je) || jsonb_build_object('lines', COALESCE((
          SELECT jsonb_agg(to_jsonb(jl) ORDER BY jl.id)
          FROM public.journal_lines AS jl
          WHERE jl.entry_id = je.id AND jl.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY je.entry_date, je.id
      )
      FROM public.journal_entries AS je WHERE je.company_id = p_company_id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(i) || jsonb_build_object('variants', COALESCE((
          SELECT jsonb_agg(to_jsonb(v) ORDER BY v.id)
          FROM public.item_variants AS v
          WHERE v.item_id = i.id AND v.company_id = p_company_id
        ), '[]'::jsonb))
        ORDER BY i.code, i.id
      )
      FROM public.items AS i WHERE i.company_id = p_company_id
    ), '[]'::jsonb),
    'units', COALESCE((
      SELECT jsonb_agg(to_jsonb(u) ORDER BY u.code, u.id)
      FROM public.units_of_measure AS u WHERE u.company_id = p_company_id
    ), '[]'::jsonb),
    'item_groups', COALESCE((
      SELECT jsonb_agg(to_jsonb(g) ORDER BY g.name, g.id)
      FROM public.item_groups AS g WHERE g.company_id = p_company_id
    ), '[]'::jsonb),
    'stock', COALESCE((
      SELECT jsonb_agg(to_jsonb(s) ORDER BY s.item_id, s.variant_id, s.warehouse_id)
      FROM public.stock_on_hand AS s WHERE s.company_id = p_company_id
    ), '[]'::jsonb),
    'movements', COALESCE((
      SELECT jsonb_agg(to_jsonb(sm) ORDER BY sm.movement_date, sm.id)
      FROM public.stock_movements AS sm WHERE sm.company_id = p_company_id
    ), '[]'::jsonb),
    'warehouses', COALESCE((
      SELECT jsonb_agg(to_jsonb(w) ORDER BY w.code, w.id)
      FROM public.warehouses AS w WHERE w.company_id = p_company_id
    ), '[]'::jsonb),
    'work_orders', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(wo) ||
        jsonb_build_object(
          'materials', COALESCE((
            SELECT jsonb_agg(to_jsonb(wm) ORDER BY wm.id)
            FROM public.work_order_materials AS wm
            WHERE wm.work_order_id = wo.id AND wm.company_id = p_company_id
          ), '[]'::jsonb),
          'outputs', COALESCE((
            SELECT jsonb_agg(
              to_jsonb(oo) || jsonb_build_object('variant', (
                SELECT to_jsonb(v)
                FROM public.item_variants AS v
                WHERE v.id = oo.variant_id AND v.company_id = p_company_id
              ))
              ORDER BY oo.id
            )
            FROM public.work_order_outputs AS oo
            WHERE oo.work_order_id = wo.id AND oo.company_id = p_company_id
          ), '[]'::jsonb),
          'costs', COALESCE((
            SELECT jsonb_agg(to_jsonb(wc) ORDER BY wc.id)
            FROM public.work_order_costs AS wc
            WHERE wc.work_order_id = wo.id AND wc.company_id = p_company_id
          ), '[]'::jsonb)
        )
        ORDER BY wo.start_date, wo.id
      )
      FROM public.work_orders AS wo WHERE wo.company_id = p_company_id
    ), '[]'::jsonb),
    'damage_events', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', d.id,
          'movement_date', d.movement_date,
          'total_cost', d.total_cost,
          'reason', d.reason,
          'reversed_at', d.reversed_at
        )
        ORDER BY d.movement_date, d.id
      )
      FROM public.stock_damage_events AS d WHERE d.company_id = p_company_id
    ), '[]'::jsonb),
    'team', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(ep) || jsonb_build_object(
          'profile', (
            SELECT jsonb_build_object(
              'id', p.id,
              'auth_user_id', p.auth_user_id,
              'email', p.email
            )
            FROM public.profiles AS p
            WHERE p.id = ep.profile_id
          ),
          'membership', (
            SELECT jsonb_build_object(
              'user_id', m.user_id,
              'role', m.role,
              'is_active', m.is_active
            )
            FROM public.memberships AS m
            WHERE m.user_id = ep.profile_id
              AND m.company_id = p_company_id
            ORDER BY m.id
            LIMIT 1
          )
        )
        ORDER BY ep.id
      )
      FROM public.employee_profiles AS ep
      WHERE ep.company_id = p_company_id
    ), '[]'::jsonb),
    'settings', COALESCE((
      SELECT jsonb_object_agg(cs.key, cs.value)
      FROM public.company_settings AS cs
      WHERE cs.company_id = p_company_id
    ), '{}'::jsonb),
    'periods', COALESCE((
      SELECT jsonb_agg(to_jsonb(fp) ORDER BY fp.year, fp.month, fp.id)
      FROM public.fiscal_periods AS fp WHERE fp.company_id = p_company_id
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

-- Canonical tested definition from 20261125002010_guard_manager_import_archive_reconciliation.sql
CREATE OR REPLACE FUNCTION public.archive_manager_import_copy(p_job_id integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_profile_id integer;
  v_company_id integer;
  v_role text;
  v_status text;
  v_report jsonb;
  v_paths text[];
  v_transaction_count integer := 0;
  v_financial jsonb;
  v_valuation jsonb;
  v_allocation jsonb;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select id into v_profile_id from public.profiles where auth_user_id = v_uid and is_active = true;
  if v_profile_id is null then raise exception 'ملف المستخدم غير موجود أو غير نشط'; end if;

  select j.company_id, j.status, coalesce(j.report,'{}'::jsonb)
    into v_company_id, v_status, v_report
  from public.import_jobs j
  where j.id = p_job_id and j.source = 'manager_local_file'
  for update;
  if v_company_id is null then raise exception 'نسخة الاستيراد غير موجودة'; end if;

  select m.role into v_role from public.memberships m
  where m.company_id = v_company_id and m.user_id = v_profile_id and m.is_active = true
  limit 1;
  if coalesce(v_role,'') not in ('owner','admin') then
    raise exception 'حذف نسخة الاستيراد متاح لمالك المصنع أو المدير فقط';
  end if;
  if v_status = 'running' then
    raise exception 'لا يمكن حذف نسخة استيراد ما زالت قيد التنفيذ';
  end if;
  if coalesce((v_report->>'archived')::boolean,false) then
    return jsonb_build_object(
      'success',true,'already_archived',true,'storage_paths','[]'::jsonb,
      'message','النسخة محذوفة بالفعل والعدادات محفوظة.'
    );
  end if;

  v_transaction_count := coalesce((v_report->'counts'->>'transaction')::integer,0);
  v_financial := coalesce(v_report->'financial_import','{}'::jsonb);
  v_valuation := coalesce(v_financial->'stock_valuation','{}'::jsonb);
  v_allocation := coalesce(v_financial->'payment_allocation','{}'::jsonb);

  if v_transaction_count > 0 and (
    coalesce(v_financial->>'status','') <> 'completed'
    or coalesce(v_financial->>'journal_reconciliation','') <> 'passed'
    or coalesce(v_allocation->>'status','') <> 'completed'
    or coalesce(v_valuation->>'status','') <> 'completed'
    or coalesce(v_valuation->>'reconciliation','') <> 'reconciled'
    or coalesce(v_financial->>'inventory_reconciliation','') <> 'reconciled'
    or coalesce(v_financial->>'item_setup_status','') <> 'completed'
    or coalesce((v_financial->>'item_master_unmatched_items')::integer,1) <> 0
    or coalesce((v_valuation->>'negative_stock_items')::integer,1) <> 0
    or coalesce((v_valuation->>'zero_quantity_nonzero_value_items')::integer,1) <> 0
    or abs(coalesce((v_valuation->>'ledger_to_stock_variance')::numeric,999999999)) > 0.01
  ) then
    raise exception 'لا يمكن حذف نسخة Manager: ما زالت هناك مراجعة مطلوبة في مطابقة المخزون أو ربط الأصناف أو تخصيص الحركات. احتفظ بملفات المصدر حتى اكتمال جميع المطابقات.';
  end if;

  select coalesce(array_agg(storage_path), array[]::text[]) into v_paths
  from public.manager_import_source_files
  where company_id = v_company_id and job_id = p_job_id;

  delete from public.manager_import_staging
  where company_id = v_company_id and job_id = p_job_id;
  delete from public.manager_import_source_files
  where company_id = v_company_id and job_id = p_job_id;

  update public.import_jobs
  set report = v_report || jsonb_build_object(
      'archived',true,'archived_at',now(),
      'archived_counts',coalesce(v_report->'counts','{}'::jsonb),
      'source_payload_removed',true,
      'storage_cleanup_pending',cardinality(v_paths)>0
    ),
    updated_at = now()
  where id = p_job_id and company_id = v_company_id;

  return jsonb_build_object(
    'success',true,'already_archived',false,'storage_paths',to_jsonb(v_paths),
    'counts',coalesce(v_report->'counts','{}'::jsonb),
    'message','تم حذف نسخة البيانات وحفظ العدادات فقط. لم يتم حذف أي بيانات تشغيلية.'
  );
end;
$function$;

-- Canonical tested definition from 20261125002014_manager_import_payment_allocations.sql
create or replace function public.allocate_manager_import_payments(p_job_id integer)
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

-- Canonical tested definition from 20261125002018_manager_import_zero_value_history.sql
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

-- Canonical tested definition from 20261125002015_manager_import_stock_reconciliation.sql
create or replace function public.reconcile_manager_import_stock(p_job_id integer)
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

-- Canonical tested definition from 20261125002013_manager_import_stock_layers.sql
create or replace function public.value_manager_import_stock(p_job_id integer)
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
  v_group record;
  v_move record;
  v_layer record;
  v_deficit numeric := 0;
  v_to_consume numeric := 0;
  v_consumed numeric := 0;
  v_cover numeric := 0;
  v_remaining numeric := 0;
  v_layer_id integer;
  v_layers integer := 0;
  v_value numeric := 0;
  v_existing integer := 0;
begin
  if v_uid is not null then
    select id into v_profile_id from public.profiles
    where auth_user_id=v_uid and is_active=true;
    if v_profile_id is null then raise exception 'حساب المستخدم غير مرتبط بملف مستخدم نشط'; end if;
  elsif current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select company_id into v_company_id
  from public.import_jobs
  where id=p_job_id and source='manager_local_file' and status='completed'
  for update;
  if v_company_id is null then raise exception 'عملية استيراد Manager غير موجودة أو غير معتمدة'; end if;

  if v_uid is not null then
    select role into v_role from public.memberships
    where company_id=v_company_id and user_id=v_profile_id and is_active=true limit 1;
    if coalesce(v_role,'') not in ('owner','admin') then
      raise exception 'إعادة تقييم مخزون Manager متاحة لمالك المصنع أو المدير فقط';
    end if;
  end if;

  if coalesce((select report->'financial_import'->'stock_valuation'->>'status'
    from public.import_jobs where id=p_job_id),'')='completed' then
    return jsonb_build_object('success',true,'already_completed',true,
      'stock_layers',(select count(*) from public.manager_import_postings
        where job_id=p_job_id and record_type='stock_layer'));
  end if;

  select count(*) into v_existing from public.manager_import_postings
  where job_id=p_job_id and record_type='stock_layer';
  if v_existing>0 then
    raise exception 'توجد طبقات مخزون جزئية؛ تم إيقاف إعادة البناء لحماية التقييم. راجع سجل الاستيراد.';
  end if;

  for v_group in
    select distinct sm.item_id,sm.variant_id,sm.warehouse_id
    from public.manager_import_postings p
    join public.stock_movements sm on sm.id=p.record_id
    where p.job_id=p_job_id and p.record_type='stock_movement'
    order by sm.item_id,sm.variant_id,sm.warehouse_id
  loop
    v_deficit:=0;
    for v_move in
      select sm.*,p.staging_id,p.source_line_no
      from public.manager_import_postings p
      join public.stock_movements sm on sm.id=p.record_id
      where p.job_id=p_job_id and p.record_type='stock_movement'
        and sm.item_id=v_group.item_id
        and sm.variant_id is not distinct from v_group.variant_id
        and sm.warehouse_id=v_group.warehouse_id
      order by sm.movement_date,sm.id
    loop
      if v_move.quantity<0 then
        v_to_consume:=abs(v_move.quantity);
        for v_layer in
          select sl.id,sl.quantity_remaining
          from public.stock_layers sl
          join public.stock_movements source_move on source_move.id=sl.movement_id
          where sl.company_id=v_company_id
            and sl.item_id=v_group.item_id
            and sl.variant_id is not distinct from v_group.variant_id
            and sl.warehouse_id=v_group.warehouse_id
            and sl.quantity_remaining>0
            and source_move.source_type='manager_import'
            and source_move.id in (
              select record_id from public.manager_import_postings
              where job_id=p_job_id and record_type='stock_movement'
            )
          order by sl.received_at,sl.id
          for update of sl
        loop
          exit when v_to_consume<=0;
          v_consumed:=least(v_to_consume,v_layer.quantity_remaining);
          update public.stock_layers
          set quantity_remaining=quantity_remaining-v_consumed
          where id=v_layer.id;
          v_to_consume:=v_to_consume-v_consumed;
        end loop;
        -- Negative stock is retained as a deficit; later receipts first cover it.
        v_deficit:=v_deficit+v_to_consume;
      elsif v_move.quantity>0 then
        v_cover:=least(v_deficit,v_move.quantity);
        v_deficit:=v_deficit-v_cover;
        v_remaining:=v_move.quantity-v_cover;
        insert into public.stock_layers(item_id,variant_id,received_at,quantity_received,
          quantity_remaining,unit_cost,warehouse_id,movement_id,source_type,source_id,
          created_at,company_id)
        values(v_move.item_id,v_move.variant_id,v_move.movement_date,
          v_move.quantity,v_remaining,v_move.unit_cost,v_move.warehouse_id,v_move.id,
          'manager_import',v_move.source_id,now(),v_company_id)
        returning id into v_layer_id;
        insert into public.manager_import_postings(company_id,job_id,staging_id,source_line_no,
          record_type,record_id)
        values(v_company_id,p_job_id,v_move.staging_id,v_move.source_line_no,
          'stock_layer',v_layer_id);
        v_layers:=v_layers+1;
      end if;
    end loop;
  end loop;

  select coalesce(sum(sl.quantity_remaining*sl.unit_cost),0)
  into v_value
  from public.manager_import_postings p
  join public.stock_layers sl on sl.id=p.record_id
  where p.job_id=p_job_id and p.record_type='stock_layer';

  update public.import_jobs
  set report=coalesce(report,'{}'::jsonb) ||
    jsonb_build_object('financial_import',
      coalesce(report->'financial_import','{}'::jsonb) ||
      jsonb_build_object('stock_valuation',jsonb_build_object(
        'status','completed','completed_at',now(),'stock_layers',v_layers,
        'remaining_stock_value',round(v_value,2),
        'warehouse_code',case when p_job_id=5 then 'MGR-IMP' else 'MGR-IMP-'||p_job_id::text end,
        'method','FIFO reconstructed chronologically from Manager source movements',
        'negative_stock_policy','Historical negative balances consume subsequent receipts before creating remaining FIFO value.'
      ))),
    updated_at=now()
  where id=p_job_id and company_id=v_company_id;

  return jsonb_build_object('success',true,'stock_layers',v_layers,
    'remaining_stock_value',round(v_value,2),'status','completed');
end;
$function$;

-- Canonical tested definition from 20261125002017_optional_variant_manual_movements.sql
CREATE OR REPLACE FUNCTION public.record_manual_stock_movement(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile integer;
  v_item public.items%ROWTYPE;
  v_kind text := COALESCE(p_payload->>'kind','');
  v_source_wh integer := NULLIF(p_payload->>'warehouse_id','')::integer;
  v_target_wh integer := NULLIF(p_payload->>'to_warehouse_id','')::integer;
  v_variant integer := NULLIF(p_payload->>'variant_id','')::integer;
  v_variant_count integer;
  v_qty numeric(18,4);
  v_delta numeric(18,4);
  v_unit numeric(18,6);
  v_cost numeric(18,4) := 0;
  v_date date := COALESCE(NULLIF(p_payload->>'movement_date','')::date,CURRENT_DATE);
  v_key text := COALESCE(p_payload->>'idempotency_key','');
  v_reference text := COALESCE(p_payload->>'reference','');
  v_notes text := COALESCE(p_payload->>'notes','');
  v_method text := 'fifo';
  v_total_qty numeric(18,4) := 0;
  v_total_value numeric(18,4) := 0;
  v_average numeric(18,6);
  v_available numeric(18,4) := 0;
  v_left numeric(18,4);
  v_take numeric(18,4);
  v_layer record;
  v_movement_id integer;
  v_in_movement_id integer;
  v_out_movement_id integer;
  v_inventory integer;
  v_contra integer;
  v_contra_code text;
  v_journal jsonb;
  v_lines jsonb;
  v_response jsonb;
  v_status integer;
  v_body text;
  v_counted numeric(18,4);
  v_in_kind text;
  v_out_kind text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile := private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Inventory management permission required' USING ERRCODE='42501';
  END IF;
  IF v_kind NOT IN ('receipt','issue','transfer','count') THEN
    RAISE EXCEPTION 'Unsupported manual stock movement type' USING ERRCODE='22023';
  END IF;
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable stock movement idempotency key is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.manual',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.manual'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=NULLIF(p_payload->>'item_id','')::integer
    AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock item is invalid or inactive' USING ERRCODE='23503'; END IF;

  IF v_variant IS NULL THEN
    SELECT min(id),count(*) INTO v_variant,v_variant_count
    FROM public.item_variants
    WHERE item_id=v_item.id AND company_id=p_company_id AND is_active;
    -- Zero variants means the item has no colour or size at all, so the
    -- movement is posted without one. Only a genuine choice is an error.
    IF v_variant_count>1 THEN
      RAISE EXCEPTION 'Select a colour/size variant' USING ERRCODE='22023';
    END IF;
  END IF;
  IF v_variant IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.item_variants
    WHERE id=v_variant AND item_id=v_item.id AND company_id=p_company_id AND is_active
  ) THEN RAISE EXCEPTION 'Variant does not belong to the selected item' USING ERRCODE='23503'; END IF;

  IF v_source_wh IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.warehouses
    WHERE id=v_source_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG'
  ) THEN RAISE EXCEPTION 'Select an active leaf source warehouse' USING ERRCODE='22023'; END IF;
  IF v_kind='transfer' THEN
    IF v_target_wh IS NULL OR v_target_wh=v_source_wh OR NOT EXISTS(
      SELECT 1 FROM public.warehouses
      WHERE id=v_target_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG'
    ) THEN RAISE EXCEPTION 'Select a different active destination warehouse' USING ERRCODE='22023'; END IF;
  END IF;

  SELECT COALESCE(sum(quantity),0) INTO v_available
  FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=v_item.id
    AND variant_id IS NOT DISTINCT FROM v_variant AND warehouse_id=v_source_wh;

  SELECT COALESCE(sum(quantity_remaining),0),
         COALESCE(sum(quantity_remaining*unit_cost),0)
  INTO v_total_qty,v_total_value
  FROM public.stock_layers
  WHERE company_id=p_company_id AND item_id=v_item.id
    AND variant_id IS NOT DISTINCT FROM v_variant AND quantity_remaining>0
    AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
  IF v_total_qty<0 OR v_available<0 THEN
    RAISE EXCEPTION 'Stock ledger is inconsistent; reconcile before posting' USING ERRCODE='23514';
  END IF;

  SELECT value INTO v_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_method:=COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method:='fifo'; END IF;
  IF v_total_qty>0 THEN v_average:=v_total_value/v_total_qty; END IF;

  IF v_kind='count' THEN
    v_counted:=COALESCE(NULLIF(p_payload->>'counted_quantity','')::numeric, -1);
    IF v_counted<0 THEN RAISE EXCEPTION 'Counted quantity cannot be negative' USING ERRCODE='22023'; END IF;
    v_delta:=v_counted-v_available;
    IF v_delta=0 THEN
      v_response:=jsonb_build_object('id',NULL,'kind','count','quantity_delta',0,'total_cost',0,'message','No difference');
      UPDATE public.idempotency_keys SET response_status=200,response_body=v_response::text
      WHERE company_id=p_company_id AND key=v_key;
      RETURN v_response;
    END IF;
    v_qty:=abs(v_delta);
    IF v_delta>0 THEN v_kind:='receipt'; ELSE v_kind:='issue'; END IF;
    v_notes:=concat_ws(' — ','تسوية جرد',NULLIF(v_notes,''));
  ELSE
    v_qty:=COALESCE(NULLIF(p_payload->>'quantity','')::numeric,0);
  END IF;
  IF v_qty<=0 THEN RAISE EXCEPTION 'Quantity must be greater than zero' USING ERRCODE='22023'; END IF;

  IF v_kind IN ('receipt') THEN
    v_unit:=COALESCE(
      NULLIF(p_payload->>'unit_cost','')::numeric,
      (SELECT sl.unit_cost FROM public.stock_layers sl
       WHERE sl.company_id=p_company_id AND sl.item_id=v_item.id AND sl.variant_id IS NOT DISTINCT FROM v_variant
       ORDER BY sl.received_at DESC,sl.id DESC LIMIT 1),
      v_item.purchase_price
    );
    IF v_unit<0 THEN RAISE EXCEPTION 'Unit cost cannot be negative' USING ERRCODE='22023'; END IF;
    v_cost:=round(v_qty*v_unit,4);
    v_in_kind:=CASE WHEN p_payload->>'kind'='count' THEN 'adjustment_in' ELSE 'receipt' END;
    INSERT INTO public.stock_movements(
      movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
      source_type,source_id,reference,notes,created_by_id,created_at,company_id
    ) VALUES(v_date,v_in_kind,v_item.id,v_variant,v_source_wh,v_qty,v_unit,v_cost,
      CASE WHEN v_in_kind='adjustment_in' THEN 'stock_count' ELSE 'manual' END,
      NULL,v_reference,v_notes,v_profile,now(),p_company_id)
    RETURNING id INTO v_movement_id;
    INSERT INTO public.stock_layers(
      item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
      warehouse_id,movement_id,source_type,source_id,created_at,company_id
    ) VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_source_wh,v_movement_id,
      CASE WHEN v_in_kind='adjustment_in' THEN 'stock_count' ELSE 'manual' END,
      NULL,now(),p_company_id);
    IF v_cost>0 THEN
      SELECT id INTO v_inventory FROM public.accounts
      WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
      v_contra:=NULLIF(p_payload->>'contra_account_id','')::integer;
      IF v_contra IS NULL THEN
        v_contra_code:=CASE WHEN p_payload->>'kind'='count' THEN '5600' ELSE '3100' END;
        SELECT id INTO v_contra FROM public.accounts
        WHERE company_id=p_company_id AND code=v_contra_code AND is_active AND NOT is_group;
      END IF;
      IF v_inventory IS NULL OR v_contra IS NULL OR v_contra=v_inventory THEN
        RAISE EXCEPTION 'Inventory and valid counterpart accounts are required to value this receipt' USING ERRCODE='23503';
      END IF;
      v_lines:=jsonb_build_array(
        jsonb_build_object('account_id',v_inventory,'debit',v_cost,'credit',0,'description',v_notes),
        jsonb_build_object('account_id',v_contra,'debit',0,'credit',v_cost,'description',v_notes)
      );
      v_journal:=private.post_journal_entry_core(
        p_company_id,v_date,'إضافة مخزون: '||v_item.name_ar,v_lines,
        'stock-journal:'||md5(v_key),'manual',v_movement_id,NULL,v_reference
      );
    END IF;
  ELSE
    IF v_available<v_qty THEN
      RAISE EXCEPTION 'Insufficient quantity in source warehouse: available %, requested %',v_available,v_qty USING ERRCODE='23514';
    END IF;
    IF v_total_qty<v_qty THEN
      RAISE EXCEPTION 'Insufficient FIFO layers in the source warehouse' USING ERRCODE='23514';
    END IF;
    v_left:=v_qty;
    v_cost:=0;
    INSERT INTO public.stock_movements(
      movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
      source_type,source_id,reference,notes,created_by_id,created_at,company_id
    ) VALUES(v_date,
      CASE WHEN p_payload->>'kind'='transfer' THEN 'transfer_out'
           WHEN p_payload->>'kind'='count' THEN 'adjustment_out' ELSE 'issue' END,
      v_item.id,v_variant,v_source_wh,-v_qty,0,0,
      CASE WHEN p_payload->>'kind'='transfer' THEN 'transfer'
           WHEN p_payload->>'kind'='count' THEN 'stock_count' ELSE 'manual' END,
      NULL,v_reference,v_notes,v_profile,now(),p_company_id)
    RETURNING id INTO v_out_movement_id;

    FOR v_layer IN
      SELECT id,quantity_remaining,unit_cost
      FROM public.stock_layers
      WHERE company_id=p_company_id AND item_id=v_item.id
        AND variant_id IS NOT DISTINCT FROM v_variant AND quantity_remaining>0
        AND (warehouse_id=v_source_wh OR warehouse_id IS NULL)
      ORDER BY received_at,id FOR UPDATE
    LOOP
      EXIT WHEN v_left<=0;
      v_take:=LEAST(v_left,v_layer.quantity_remaining);
      v_unit:=CASE WHEN v_method='weighted_average' THEN COALESCE(v_average,v_layer.unit_cost) ELSE v_layer.unit_cost END;
      UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
        unit_cost=CASE WHEN v_method='weighted_average' THEN COALESCE(v_average,unit_cost) ELSE unit_cost END
      WHERE id=v_layer.id AND company_id=p_company_id;
      INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
      VALUES(v_out_movement_id,v_layer.id,v_take,v_unit,round(v_take*v_unit,4),p_company_id);
      v_cost:=v_cost+v_take*v_unit;
      v_left:=v_left-v_take;
    END LOOP;
    IF v_left>0 THEN RAISE EXCEPTION 'Stock changed while the movement was being posted' USING ERRCODE='40001'; END IF;
    IF v_method='weighted_average' THEN
      UPDATE public.stock_layers SET unit_cost=v_average
      WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant
        AND quantity_remaining>0 AND (warehouse_id=v_source_wh OR warehouse_id IS NULL);
    END IF;
    v_cost:=round(v_cost,4);
    v_unit:=CASE WHEN v_qty>0 THEN v_cost/v_qty ELSE 0 END;
    UPDATE public.stock_movements SET unit_cost=v_unit,total_cost=v_cost
    WHERE id=v_out_movement_id AND company_id=p_company_id;
    v_movement_id:=v_out_movement_id;

    IF p_payload->>'kind'='transfer' THEN
      INSERT INTO public.stock_movements(
        movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
        source_type,source_id,reference,notes,created_by_id,created_at,company_id
      ) VALUES(v_date,'transfer_in',v_item.id,v_variant,v_target_wh,v_qty,v_unit,v_cost,
        'transfer',v_out_movement_id,v_reference,v_notes,v_profile,now(),p_company_id)
      RETURNING id INTO v_in_movement_id;
      INSERT INTO public.stock_layers(
        item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
        warehouse_id,movement_id,source_type,source_id,created_at,company_id
      ) VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_target_wh,v_in_movement_id,
        'transfer',v_out_movement_id,now(),p_company_id);
    ELSE
      SELECT id INTO v_inventory FROM public.accounts
      WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
      v_contra:=NULLIF(p_payload->>'contra_account_id','')::integer;
      IF v_contra IS NULL THEN
        v_contra_code:='5600';
        SELECT id INTO v_contra FROM public.accounts
        WHERE company_id=p_company_id AND code=v_contra_code AND is_active AND NOT is_group;
      END IF;
      IF v_cost>0 AND (v_inventory IS NULL OR v_contra IS NULL OR v_contra=v_inventory) THEN
        RAISE EXCEPTION 'Inventory and shrinkage/counterpart accounts are required to value this issue' USING ERRCODE='23503';
      END IF;
      IF v_cost>0 THEN
        v_lines:=jsonb_build_array(
          jsonb_build_object('account_id',v_contra,'debit',v_cost,'credit',0,'description',v_notes),
          jsonb_build_object('account_id',v_inventory,'debit',0,'credit',v_cost,'description',v_notes)
        );
        v_journal:=private.post_journal_entry_core(
          p_company_id,v_date,'صرف مخزون: '||v_item.name_ar,v_lines,
          'stock-journal:'||md5(v_key),'manual',v_movement_id,NULL,v_reference
        );
      END IF;
    END IF;
  END IF;

  v_response:=jsonb_build_object(
    'id',v_movement_id,'out_movement_id',v_out_movement_id,
    'in_movement_id',v_in_movement_id,'item_id',v_item.id,'variant_id',v_variant,
    'warehouse_id',v_source_wh,'to_warehouse_id',v_target_wh,
    'kind',p_payload->>'kind','quantity',v_qty,'total_cost',v_cost,
    'unit_cost',CASE WHEN v_qty>0 THEN round(v_cost/v_qty,6) ELSE 0 END,
    'journal_entry_id',NULLIF(v_journal->>'id','')::integer
  );
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.manual_movement','stock_movement',v_movement_id,
    'حركة مخزون يدوية: '||v_kind,
    jsonb_build_object('request',p_payload,'result',v_response)::text,v_profile,p_company_id,now());
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

-- Canonical tested definition from 20261125002019_stock_damage_source_warehouse_costing.sql
CREATE OR REPLACE FUNCTION public.record_inventory_damage(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_profile integer;
  v_item public.items%ROWTYPE;
  v_variant integer;
  v_variant_count integer;
  v_source_wh integer;
  v_damaged_wh integer;
  v_qty numeric(18,4);
  v_date date;
  v_reason text;
  v_key text;
  v_status integer;
  v_body text;
  v_event integer;
  v_out_movement integer;
  v_in_movement integer;
  v_available numeric(18,4);
  v_left numeric(18,4);
  v_take numeric(18,4);
  v_cost numeric(18,4):=0;
  v_unit numeric(18,6);
  v_method text := 'fifo';
  v_total_qty numeric(18,4) := 0;
  v_total_value numeric(18,4) := 0;
  v_average numeric(18,6);
  v_layer record;
  v_inventory integer;
  v_damaged integer;
  v_journal jsonb;
  v_lines jsonb;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile:=private.current_profile_id();
  IF v_profile IS NULL OR NOT private.has_permission(p_company_id,'stock:manage') THEN
    RAISE EXCEPTION 'Inventory management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN RAISE EXCEPTION 'A stable damage idempotency key of 8 to 80 characters is required' USING ERRCODE='22023'; END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'inventory.damage',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key AND endpoint<>'inventory.damage') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_item FROM public.items
  WHERE id=NULLIF(p_payload->>'item_id','')::integer AND company_id=p_company_id AND is_active AND track_inventory
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stock item is invalid' USING ERRCODE='23503'; END IF;
  v_variant:=NULLIF(p_payload->>'variant_id','')::integer;
  IF v_variant IS NULL THEN
    SELECT min(id),count(*) INTO v_variant,v_variant_count FROM public.item_variants
    WHERE item_id=v_item.id AND company_id=p_company_id AND is_active;
    IF v_variant_count>1 THEN RAISE EXCEPTION 'Select a colour/size variant before recording damage' USING ERRCODE='22023'; END IF;
  END IF;
  IF v_variant IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.item_variants
    WHERE id=v_variant AND item_id=v_item.id AND company_id=p_company_id AND is_active) THEN
    RAISE EXCEPTION 'Damage variant does not belong to the item' USING ERRCODE='23503';
  END IF;
  v_source_wh:=NULLIF(p_payload->>'warehouse_id','')::integer;
  IF v_source_wh IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses
    WHERE id=v_source_wh AND company_id=p_company_id AND is_active AND NOT is_group AND code<>'DMG') THEN
    RAISE EXCEPTION 'A valid source warehouse is required' USING ERRCODE='22023';
  END IF;
  v_qty:=COALESCE(NULLIF(p_payload->>'quantity','')::numeric,0);
  IF v_qty<=0 THEN RAISE EXCEPTION 'Damage quantity must be positive' USING ERRCODE='22023'; END IF;
  v_date:=COALESCE(NULLIF(p_payload->>'movement_date','')::date,CURRENT_DATE);
  v_reason:=COALESCE(p_payload->>'reason','');

  SELECT id INTO v_damaged_wh FROM public.warehouses
  WHERE company_id=p_company_id AND code='DMG' FOR UPDATE;
  IF v_damaged_wh IS NULL THEN
    INSERT INTO public.warehouses(code,name,name_ar,parent_id,is_group,kind,address,notes,is_active,company_id,created_at,updated_at)
    VALUES('DMG','Damaged stock','هالك المخزن',NULL,FALSE,'damaged','','مخزن مخصص للأصناف التالفة',TRUE,p_company_id,now(),now())
    RETURNING id INTO v_damaged_wh;
  ELSIF NOT EXISTS(SELECT 1 FROM public.warehouses WHERE id=v_damaged_wh AND is_active AND NOT is_group) THEN
    RAISE EXCEPTION 'The damaged warehouse is inactive or invalid' USING ERRCODE='55000';
  END IF;

  SELECT COALESCE(sum(quantity),0) INTO v_available FROM public.stock_movements
  WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant AND warehouse_id=v_source_wh;
  IF v_available<v_qty THEN
    RAISE EXCEPTION 'Insufficient stock for damage write-off: available %, requested %',v_available,v_qty USING ERRCODE='23514';
  END IF;
  SELECT COALESCE(sum(quantity_remaining),0),
         COALESCE(sum(quantity_remaining*unit_cost),0)
  INTO v_total_qty,v_total_value FROM public.stock_layers
  WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant AND (warehouse_id=v_source_wh OR warehouse_id IS NULL) AND quantity_remaining>0;
  IF v_total_qty<v_qty THEN RAISE EXCEPTION 'Insufficient FIFO layers for damage write-off' USING ERRCODE='23514'; END IF;
  SELECT value INTO v_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_method:=COALESCE(v_method,'fifo');
  IF v_method NOT IN ('fifo','weighted_average') THEN v_method:='fifo'; END IF;
  IF v_method='weighted_average' AND v_total_qty>0 THEN
    v_average:=v_total_value/v_total_qty;
  END IF;

  INSERT INTO public.stock_damage_events(item_id,variant_id,source_warehouse_id,damaged_warehouse_id,
    quantity,total_cost,movement_date,reason,created_by_id,company_id)
  VALUES(v_item.id,v_variant,v_source_wh,v_damaged_wh,v_qty,0,v_date,v_reason,v_profile,p_company_id)
  RETURNING id INTO v_event;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(v_date,'damage',v_item.id,v_variant,v_source_wh,-v_qty,0,0,'damage',v_event,
    'DMG-'||v_event,v_reason,v_profile,now(),p_company_id)
  RETURNING id INTO v_out_movement;

  v_left:=v_qty;
  FOR v_layer IN SELECT id,quantity_remaining,unit_cost FROM public.stock_layers
    WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant AND (warehouse_id=v_source_wh OR warehouse_id IS NULL) AND quantity_remaining>0
    ORDER BY received_at,id FOR UPDATE
  LOOP
    EXIT WHEN v_left<=0;
    v_take:=LEAST(v_left,v_layer.quantity_remaining);
    v_unit:=COALESCE(v_average,v_layer.unit_cost);
    UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
      unit_cost=CASE WHEN v_method='weighted_average' THEN v_average ELSE unit_cost END
    WHERE id=v_layer.id AND company_id=p_company_id;
    INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
    VALUES(v_out_movement,v_layer.id,v_take,v_unit,round(v_take*v_unit,4),p_company_id);
    v_cost:=v_cost+v_take*v_unit;
    v_left:=v_left-v_take;
  END LOOP;
  IF v_left>0 THEN RAISE EXCEPTION 'Stock changed during damage write-off' USING ERRCODE='40001'; END IF;
  IF v_method='weighted_average' THEN
    UPDATE public.stock_layers SET unit_cost=v_average
    WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant AND (warehouse_id=v_source_wh OR warehouse_id IS NULL) AND quantity_remaining>0;
  END IF;
  v_cost:=round(v_cost,4);
  v_unit:=v_cost/v_qty;
  UPDATE public.stock_movements SET unit_cost=v_unit,total_cost=v_cost
  WHERE id=v_out_movement AND company_id=p_company_id;

  INSERT INTO public.stock_movements(movement_date,kind,item_id,variant_id,warehouse_id,quantity,
    unit_cost,total_cost,source_type,source_id,reference,notes,created_by_id,created_at,company_id)
  VALUES(v_date,'adjustment_in',v_item.id,v_variant,v_damaged_wh,v_qty,v_unit,v_cost,
    'damage',v_event,'DMG-'||v_event,v_reason,v_profile,now(),p_company_id)
  RETURNING id INTO v_in_movement;
  INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,quantity_remaining,
    unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
  VALUES(v_item.id,v_variant,v_date,v_qty,v_qty,v_unit,v_damaged_wh,v_in_movement,
    'damage',v_event,now(),p_company_id);

  UPDATE public.stock_damage_events SET total_cost=v_cost WHERE id=v_event AND company_id=p_company_id;
  SELECT id INTO v_damaged FROM public.accounts
  WHERE company_id=p_company_id AND code='1210' AND is_active AND NOT is_group;
  SELECT id INTO v_inventory FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  IF v_cost>0 THEN
    IF v_damaged IS NULL OR v_inventory IS NULL THEN RAISE EXCEPTION 'Damaged/inventory accounts are missing' USING ERRCODE='23503'; END IF;
    v_lines:=jsonb_build_array(
      jsonb_build_object('account_id',v_damaged,'debit',v_cost,'credit',0,'description','هالك مخزن: '||v_reason),
      jsonb_build_object('account_id',v_inventory,'debit',0,'credit',v_cost,'description','تحويل مخزون إلى هالك')
    );
    v_journal:=private.post_journal_entry_core(p_company_id,v_date,
      'تحويل مخزون إلى هالك '||v_item.code,v_lines,'stock-damage:'||v_event,
      'stock_damage',v_event,NULL,'DMG-'||v_event);
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('inventory.damage','stock_damage',v_event,'تحويل صنف إلى مخزن الهالك',
    jsonb_build_object('item_id',v_item.id,'variant_id',v_variant,'quantity',v_qty,
      'cost',v_cost,'source_warehouse_id',v_source_wh,'damaged_warehouse_id',v_damaged_wh,
      'journal_entry_id',(v_journal->>'id')::integer)::text,v_profile,p_company_id,now());
  v_response:=jsonb_build_object('id',v_event,'source_movement_id',v_out_movement,
    'damaged_movement_id',v_in_movement,'item_id',v_item.id,'variant_id',v_variant,
    'quantity',v_qty,'total_cost',v_cost,'damaged_warehouse_id',v_damaged_wh);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END $$;

-- Restore least-privilege execute grants.

REVOKE ALL ON FUNCTION public.update_item(integer,integer,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_item(integer,integer,jsonb) FROM service_role;
GRANT EXECUTE ON FUNCTION public.update_item(integer,integer,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM service_role;
GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated;

REVOKE ALL ON FUNCTION public.archive_manager_import_copy(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.archive_manager_import_copy(integer) FROM service_role;
GRANT EXECUTE ON FUNCTION public.archive_manager_import_copy(integer) TO authenticated;

REVOKE ALL ON FUNCTION public.allocate_manager_import_payments(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.allocate_manager_import_payments(integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.import_manager_transactions(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_manager_transactions(integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.reconcile_manager_import_stock(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reconcile_manager_import_stock(integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.value_manager_import_stock(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.value_manager_import_stock(integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_manual_stock_movement(integer,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_manual_stock_movement(integer,jsonb) FROM service_role;
GRANT EXECUTE ON FUNCTION public.record_manual_stock_movement(integer,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.record_inventory_damage(integer,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_inventory_damage(integer,jsonb) FROM service_role;
GRANT EXECUTE ON FUNCTION public.record_inventory_damage(integer,jsonb) TO authenticated;

