-- Keep imported invoice payment status synchronized with active allocations.
-- The prior routine updated amount_paid but left fully-paid invoices marked
-- issued. Its idempotent early return also skipped status repair on retries.
-- This migration changes only the RPC definition; it does not move money,
-- create allocations, or rewrite live invoice rows.

DO $migration$
DECLARE
  v_function regprocedure := to_regprocedure('public.allocate_manager_import_payments(integer)');
  v_definition text;
  v_old_idempotency text := $old$
  if v_existing>0 then
    return jsonb_build_object('success',true,'already_completed',true,
      'allocations',v_existing);
  end if;
$old$;
  v_new_idempotency text := $new$
  if v_existing>0 then
    -- A previous run already created allocations. Recompute only the derived
    -- amount/status fields from active allocations; never allocate a second time.
    update public.invoices i
    set amount_paid=coalesce((
          select sum(pa.amount)
          from public.payment_allocations pa
          where pa.company_id=i.company_id
            and pa.invoice_id=i.id
            and pa.reversed_at is null
        ),0),
        status=case
          when coalesce((
            select sum(pa.amount)
            from public.payment_allocations pa
            where pa.company_id=i.company_id
              and pa.invoice_id=i.id
              and pa.reversed_at is null
          ),0)>=i.total and i.total>0 then 'paid'
          when coalesce((
            select sum(pa.amount)
            from public.payment_allocations pa
            where pa.company_id=i.company_id
              and pa.invoice_id=i.id
              and pa.reversed_at is null
          ),0)>0 then 'partially_paid'
          else 'issued'
        end,
        updated_at=now()
    where i.company_id=v_company_id
      and i.id in (
        select record_id from public.manager_import_postings
        where job_id=p_job_id and record_type='invoice'
      )
      and i.status in ('issued','partially_paid','paid');

    return jsonb_build_object('success',true,'already_completed',true,
      'allocations',v_existing);
  end if;
$new$;
  v_old_invoice_update text := $old$
      update public.invoices set amount_paid=amount_paid+v_allocation,updated_at=now()
      where id=v_inv.id and company_id=v_company_id;
$old$;
  v_new_invoice_update text := $new$
      update public.invoices
      set amount_paid=amount_paid+v_allocation,
          status=case
            when status not in ('issued','partially_paid','paid') then status
            when amount_paid+v_allocation>=total and total>0 then 'paid'
            when amount_paid+v_allocation>0 then 'partially_paid'
            else 'issued'
          end,
          updated_at=now()
      where id=v_inv.id and company_id=v_company_id;
$new$;
BEGIN
  IF v_function IS NULL THEN
    RAISE EXCEPTION 'Expected public.allocate_manager_import_payments(integer) is missing';
  END IF;

  v_definition := pg_get_functiondef(v_function);
  IF position('pa.reversed_at is null' IN lower(v_definition))>0
     AND position('status=case' IN lower(v_definition))>0 THEN
    RETURN;
  END IF;
  IF position(v_old_idempotency IN v_definition)=0
     OR position(v_old_invoice_update IN v_definition)=0 THEN
    RAISE EXCEPTION 'Manager payment allocation baseline differs; refusing an unsafe text patch';
  END IF;

  v_definition := replace(v_definition,v_old_idempotency,v_new_idempotency);
  v_definition := replace(v_definition,v_old_invoice_update,v_new_invoice_update);

  IF position('pa.reversed_at is null' IN lower(v_definition))=0
     OR position('status=case' IN lower(v_definition))=0 THEN
    RAISE EXCEPTION 'Invoice payment status synchronization patch did not install';
  END IF;
  EXECUTE v_definition;
END
$migration$;
