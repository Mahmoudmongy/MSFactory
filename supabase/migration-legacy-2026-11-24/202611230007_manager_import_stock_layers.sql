-- Reconstruct FIFO stock layers for Manager-imported movements in their isolated warehouse.
-- This supplies the stock_on_hand valuation view without changing operational stock layers.
create or replace function public.value_manager_import_stock(p_job_id integer)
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

revoke all on function public.value_manager_import_stock(integer) from public,anon;
grant execute on function public.value_manager_import_stock(integer) to authenticated,service_role;
