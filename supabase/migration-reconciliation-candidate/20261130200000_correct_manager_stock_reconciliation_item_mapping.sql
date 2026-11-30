-- Correct Manager stock reconciliation's item-level matching.
-- Excel transaction lines may contain "CODE - item name", while the local
-- item master stores the decoded name and source_code separately. Comparing
-- those strings literally over-counts zero-quantity/non-zero-value items.
-- This is a report-only correction: it does not change stock, layers or journals.

DO $migration$
DECLARE
  v_function regprocedure := to_regprocedure('public.reconcile_manager_import_stock(integer)');
  v_definition text;
  v_old_logic text := $old$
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
$old$;
  v_new_logic text := $new$
  with source_item_value as (
    select resolved.item_id,sum(resolved.value) value
    from (
      select coalesce(exact_item.item_id,master_item.item_id) item_id,
        sum(public.manager_import_amount(l->>'مدين')-public.manager_import_amount(l->>'دائن')) value
      from public.manager_import_staging s
      cross join lateral jsonb_array_elements(s.payload->'lines') l
      left join lateral (
        select min(i.id) item_id
        from public.items i
        where i.company_id=v_company_id
          and (i.name_ar=btrim(l->>'البند') or i.name=btrim(l->>'البند'))
        having count(distinct i.id)=1
      ) exact_item on true
      left join lateral (
        select min(m.item_id) item_id
        from public.manager_import_item_master m
        where m.company_id=v_company_id and m.job_id=p_job_id
          and m.item_id is not null
          and (
            m.source_name=btrim(l->>'البند')
            or (
              m.source_code=(regexp_match(btrim(l->>'البند'),'^([[:alnum:]]+)[[:space:]]*-[[:space:]]*(.+)$'))[1]
              and m.source_name=(regexp_match(btrim(l->>'البند'),'^([[:alnum:]]+)[[:space:]]*-[[:space:]]*(.+)$'))[2]
            )
          )
        having count(distinct m.item_id)=1
      ) master_item on exact_item.item_id is null
      where s.job_id=p_job_id and s.company_id=v_company_id and s.entity='transaction'
        and l->>'الحساب'='المخزون الحالي' and nullif(btrim(l->>'البند'),'') is not null
      group by coalesce(exact_item.item_id,master_item.item_id)
    ) resolved
    group by resolved.item_id
  ), item_qty as (
    select sm.item_id,sum(sm.quantity) quantity
    from public.manager_import_postings p
    join public.stock_movements sm on sm.id=p.record_id
    where p.job_id=p_job_id and p.record_type='stock_movement'
    group by sm.item_id
  )
  select count(*) into v_zero_qty_value_items
  from source_item_value s
  left join item_qty q on q.item_id=s.item_id
  where abs(coalesce(q.quantity,0))<0.0001 and abs(s.value)>0.01;
$new$;
BEGIN
  IF v_function IS NULL THEN
    RAISE EXCEPTION 'Expected public.reconcile_manager_import_stock(integer) is missing';
  END IF;

  v_definition := pg_get_functiondef(v_function);
  IF position('manager_import_item_master' IN v_definition)>0
     AND position('source_code' IN v_definition)>0
     AND position('p.record_type=''stock_movement''' IN v_definition)>0 THEN
    RETURN;
  END IF;
  IF position(v_old_logic IN v_definition)=0 THEN
    RAISE EXCEPTION 'Stock reconciliation baseline differs; refusing an unsafe text patch';
  END IF;

  v_definition := replace(v_definition,v_old_logic,v_new_logic);
  IF position('manager_import_item_master' IN v_definition)=0
     OR position('source_code' IN v_definition)=0
     OR position('p.record_type=''stock_movement''' IN v_definition)=0 THEN
    RAISE EXCEPTION 'Code-aware stock reconciliation patch did not install';
  END IF;
  EXECUTE v_definition;
END
$migration$;
