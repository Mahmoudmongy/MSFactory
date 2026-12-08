-- Tighten editability for Manager.io imported sales invoices.
-- Support the dependent-record lookups performed for each imported invoice.
CREATE INDEX IF NOT EXISTS ix_invoice_lines_company_source_line_id
  ON public.invoice_lines (company_id,source_line_id)
  WHERE source_line_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_manager_import_postings_company_record
  ON public.manager_import_postings (company_id,record_type,record_id);
CREATE INDEX IF NOT EXISTS ix_manager_import_postings_company_job_staging_type
  ON public.manager_import_postings (company_id,job_id,staging_id,record_type);

-- Do not advertise a source invoice as editable while a return or dependent
-- invoice line still references it. This is a new migration because the
-- bootstrap_manager_sales_editability migration is already applied remotely.
CREATE OR REPLACE FUNCTION private.manager_import_sales_invoice_editable(
  p_company_id integer,
  p_invoice_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND private.is_company_member(p_company_id)
    AND private.has_screen_access(p_company_id,'sale','write')
    AND EXISTS(
      SELECT 1 FROM public.invoices i
      WHERE i.id=p_invoice_id
        AND i.company_id=p_company_id
        AND i.kind='sales'
        AND i.status IN ('issued','partially_paid','paid')
        AND i.journal_entry_id IS NOT NULL
        AND i.reversal_journal_id IS NULL
    )
    AND (
      SELECT count(*)=1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id
       AND job.company_id=invoice_map.company_id
      WHERE invoice_map.company_id=p_company_id
        AND invoice_map.record_type='invoice'
        AND invoice_map.record_id=p_invoice_id
        AND job.source='manager_local_file'
        AND job.status='completed'
    )
    AND (
      SELECT count(*)=1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id
       AND job.company_id=invoice_map.company_id
      JOIN public.manager_import_postings journal_map
        ON journal_map.job_id=invoice_map.job_id
       AND journal_map.company_id=invoice_map.company_id
       AND journal_map.staging_id=invoice_map.staging_id
       AND journal_map.record_type='journal'
      JOIN public.journal_entries source_journal
        ON source_journal.id=journal_map.record_id
       AND source_journal.company_id=journal_map.company_id
      WHERE invoice_map.company_id=p_company_id
        AND invoice_map.record_type='invoice'
        AND invoice_map.record_id=p_invoice_id
        AND job.source='manager_local_file'
        AND job.status='completed'
        AND source_journal.source_type='manager_import'
    )
    -- Match the write RPC's journal eligibility checks. A source journal may
    -- already have a valid invoice-reversal pair after a prior edit; otherwise
    -- the current invoice journal must still be the original imported journal.
    AND EXISTS (
      SELECT 1
      FROM public.invoices i
      JOIN public.journal_entries current_journal
        ON current_journal.id=i.journal_entry_id
       AND current_journal.company_id=i.company_id
      JOIN public.manager_import_postings invoice_map
        ON invoice_map.company_id=i.company_id
       AND invoice_map.record_type='invoice'
       AND invoice_map.record_id=i.id
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id
       AND job.company_id=invoice_map.company_id
      JOIN public.manager_import_postings journal_map
        ON journal_map.job_id=invoice_map.job_id
       AND journal_map.company_id=invoice_map.company_id
       AND journal_map.staging_id=invoice_map.staging_id
       AND journal_map.record_type='journal'
      JOIN public.journal_entries source_journal
        ON source_journal.id=journal_map.record_id
       AND source_journal.company_id=journal_map.company_id
      WHERE i.id=p_invoice_id
        AND i.company_id=p_company_id
        AND job.source='manager_local_file'
        AND job.status='completed'
        AND source_journal.source_type='manager_import'
        AND current_journal.reversed_by_entry_id IS NULL
        AND current_journal.reverses_entry_id IS NULL
        AND current_journal.entry_date=i.issue_date
        AND (
          (
            current_journal.source_type='manager_import'
            AND current_journal.id=source_journal.id
            AND current_journal.source_id IS NOT DISTINCT FROM invoice_map.staging_id::integer
            AND source_journal.reversed_by_entry_id IS NULL
          )
          OR (
            current_journal.source_type='invoice'
            AND current_journal.source_id IS NOT DISTINCT FROM i.id
            AND source_journal.reversed_by_entry_id IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.journal_entries reversal
              WHERE reversal.id=source_journal.reversed_by_entry_id
                AND reversal.company_id=p_company_id
                AND reversal.source_type='invoice_reversal'
                AND reversal.source_id=p_invoice_id
                AND reversal.reverses_entry_id=source_journal.id
            )
          )
        )
        AND (
          SELECT round(COALESCE(sum(jl.debit),0),2)
                 = round(COALESCE(sum(jl.credit),0),2)
          FROM public.journal_lines jl
          WHERE jl.company_id=p_company_id
            AND jl.entry_id=current_journal.id
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.journal_lines jl
          JOIN public.accounts a
            ON a.id=jl.account_id
           AND a.company_id=jl.company_id
          WHERE jl.company_id=p_company_id
            AND jl.entry_id=current_journal.id
            AND (
              a.code IS NULL
              OR a.code NOT IN ('1100','4100','5100','1200','MGR5-E96D642908','2200')
            )
        )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.invoices child
      WHERE child.company_id=p_company_id
        AND child.return_of_id=p_invoice_id
        AND child.status<>'void'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.invoice_lines child_line
      WHERE child_line.company_id=p_company_id
        AND child_line.source_line_id IN (
          SELECT source_line.id FROM public.invoice_lines source_line
          WHERE source_line.company_id=p_company_id
            AND source_line.invoice_id=p_invoice_id
        )
    )
$function$;

REVOKE ALL ON FUNCTION private.manager_import_sales_invoice_editable(integer,integer)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.manager_import_sales_invoice_editable(integer,integer)
  TO authenticated;


-- Keep returns compatible with inventory items that do not use variants.
-- The public screen wrapper still performs permission checks before calling this internal function.
CREATE OR REPLACE FUNCTION private.create_invoice_return_screen_internal(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_key text;
  v_status integer;
  v_body text;
  v_original public.invoices%ROWTYPE;
  v_source public.invoice_lines%ROWTYPE;
  v_line jsonb;
  v_return_id integer;
  v_number text;
  v_source_line_id integer;
  v_qty numeric(18,4);
  v_returned numeric(18,4);
  v_remaining numeric(18,4);
  v_gross numeric(18,4);
  v_discount numeric(18,4);
  v_net numeric(18,4);
  v_tax numeric(18,4);
  v_subtotal numeric(18,4):=0;
  v_discount_total numeric(18,4):=0;
  v_tax_total numeric(18,4):=0;
  v_total numeric(18,4):=0;
  v_item public.items%ROWTYPE;
  v_warehouse_id integer;
  v_variant_id integer;
  v_movement_id integer;
  v_layer record;
  v_available numeric(18,4);
  v_take numeric(18,4);
  v_left numeric(18,4);
  v_unit_cost numeric(18,6);
  v_average numeric(18,6);
  v_cost_method text;
  v_cost numeric(18,4);
  v_man_qty numeric(18,4);
  v_pur_qty numeric(18,4);
  v_man_cost numeric(18,4);
  v_pur_cost numeric(18,4);
  v_ratio numeric(18,8);
  v_control_id integer;
  v_vat_id integer;
  v_default_id integer;
  v_inventory_id integer;
  v_cogs_id integer;
  v_account_id integer;
  v_journal_lines jsonb:='[]'::jsonb;
  v_journal jsonb;
  v_response jsonb;
  v_line_count integer:=0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>128 THEN
    RAISE EXCEPTION 'A stable return idempotency key is required' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'invoice.return',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'invoice.return') THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;

  SELECT * INTO v_original FROM public.invoices
  WHERE id=NULLIF(p_payload->>'original_invoice_id','')::integer
    AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND OR v_original.kind NOT IN ('sales','purchase')
     OR v_original.status NOT IN ('issued','partially_paid','paid') THEN
    RAISE EXCEPTION 'Return source must be an issued sales or purchase invoice in this company' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_payload->'lines') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_payload->'lines')=0 THEN
    RAISE EXCEPTION 'A return must contain at least one line' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fiscal_periods(year,month,status,company_id,created_at,updated_at)
  VALUES(extract(year FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer,
         extract(month FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer,
         'open',p_company_id,now(),now())
  ON CONFLICT(company_id,year,month) DO NOTHING;
  IF EXISTS(SELECT 1 FROM public.fiscal_periods
    WHERE company_id=p_company_id
      AND year=extract(year FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer
      AND month=extract(month FROM COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE))::integer
      AND status<>'open') THEN
    RAISE EXCEPTION 'The accounting period is closed' USING ERRCODE='55000';
  END IF;

  v_number:=private.next_number(p_company_id,
    CASE WHEN v_original.kind='sales' THEN 'return_sales' ELSE 'return_purchase' END,
    CASE WHEN v_original.kind='sales' THEN 'SRET' ELSE 'PRET' END,5);
  INSERT INTO public.invoices(
    kind,number,contact_id,issue_date,due_date,status,notes,currency,
    subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,
    created_by_id,issued_at,company_id,return_of_id
  ) VALUES (
    CASE WHEN v_original.kind='sales' THEN 'sales_return' ELSE 'purchase_return' END,
    v_number,v_original.contact_id,
    COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
    NULL,'issued',COALESCE(p_payload->>'notes',''),v_original.currency,
    0,0,0,0,0,NULL,v_profile_id,now(),p_company_id,v_original.id
  ) RETURNING id INTO v_return_id;

  SELECT id INTO v_control_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_original.kind='sales' THEN '1100' ELSE '2100' END
    AND is_active AND NOT is_group;
  SELECT id INTO v_vat_id FROM public.accounts
  WHERE company_id=p_company_id AND code='2200' AND is_active AND NOT is_group;
  SELECT id INTO v_default_id FROM public.accounts
  WHERE company_id=p_company_id AND code=CASE WHEN v_original.kind='sales' THEN '4100' ELSE '5100' END
    AND is_active AND NOT is_group;
  SELECT id INTO v_inventory_id FROM public.accounts
  WHERE company_id=p_company_id AND code='1200' AND is_active AND NOT is_group;
  SELECT id INTO v_cogs_id FROM public.accounts
  WHERE company_id=p_company_id AND code='5100' AND is_active AND NOT is_group;
  IF v_control_id IS NULL OR v_default_id IS NULL THEN
    RAISE EXCEPTION 'Required return control account is missing' USING ERRCODE='23503';
  END IF;

  SELECT value INTO v_cost_method FROM public.company_settings
  WHERE company_id=p_company_id AND key='costing_method';
  v_cost_method:=COALESCE(v_cost_method,'fifo');
  IF v_cost_method NOT IN ('fifo','weighted_average') THEN v_cost_method:='fifo'; END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_payload->'lines')
  LOOP
    v_source_line_id:=NULLIF(v_line->>'source_line_id','')::integer;
    v_qty:=COALESCE(NULLIF(v_line->>'quantity','')::numeric,0);
    IF v_source_line_id IS NULL OR v_qty<=0 THEN
      RAISE EXCEPTION 'Each return line requires a source invoice line and positive quantity' USING ERRCODE='22023';
    END IF;
    SELECT * INTO v_source FROM public.invoice_lines
    WHERE id=v_source_line_id AND invoice_id=v_original.id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Return line does not belong to the source invoice' USING ERRCODE='23503'; END IF;

    SELECT COALESCE(sum(rl.quantity),0) INTO v_returned
    FROM public.invoices ri JOIN public.invoice_lines rl
      ON rl.invoice_id=ri.id AND rl.company_id=ri.company_id
    WHERE ri.company_id=p_company_id AND ri.return_of_id=v_original.id
      AND ri.status<>'void' AND rl.source_line_id=v_source_line_id;
    v_remaining:=v_source.quantity-v_returned;
    IF v_qty>v_remaining THEN
      RAISE EXCEPTION 'Return quantity % exceeds remaining quantity % for source line %',
        v_qty,v_remaining,v_source_line_id USING ERRCODE='23514';
    END IF;

    v_gross:=round(v_qty*v_source.unit_price,4);
    v_discount:=round(v_gross*v_source.discount_rate/100,4);
    v_net:=v_gross-v_discount;
    v_tax:=round(v_net*v_source.tax_rate/100,4);
    v_subtotal:=v_subtotal+v_gross;
    v_discount_total:=v_discount_total+v_discount;
    v_tax_total:=v_tax_total+v_tax;
    v_line_count:=v_line_count+1;

    INSERT INTO public.invoice_lines(
      invoice_id,description,quantity,unit_price,discount_rate,tax_rate,account_id,
      company_id,item_id,variant_id,warehouse_id,cost_amount,cost_manufactured,
      cost_purchased,quantity_manufactured,quantity_purchased,source_line_id
    ) VALUES(
      v_return_id,v_source.description,v_qty,v_source.unit_price,v_source.discount_rate,
      v_source.tax_rate,v_source.account_id,p_company_id,v_source.item_id,
      v_source.variant_id,v_source.warehouse_id,0,0,0,0,0,v_source.id
    );

    v_account_id:=COALESCE(v_source.account_id,v_default_id);
    IF v_original.kind='sales' THEN
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',v_net,'credit',0,'description',v_source.description)
      );
    ELSE
      IF v_source.item_id IS NOT NULL AND EXISTS(
        SELECT 1 FROM public.items WHERE id=v_source.item_id AND company_id=p_company_id AND track_inventory
      ) THEN
        v_account_id:=COALESCE(v_source.account_id,v_inventory_id);
      END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_account_id,'debit',0,'credit',v_net,'description',v_source.description)
      );
    END IF;

    IF v_source.item_id IS NOT NULL THEN
      SELECT * INTO v_item FROM public.items
      WHERE id=v_source.item_id AND company_id=p_company_id AND is_active FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Return item is unavailable' USING ERRCODE='23503'; END IF;
      IF v_item.track_inventory THEN
        v_variant_id:=v_source.variant_id;
        IF v_variant_id IS NULL THEN
          IF COALESCE(v_item.has_variants,FALSE) THEN
            RAISE EXCEPTION 'Return source has an invalid item variant' USING ERRCODE='23503';
          END IF;
        ELSIF NOT EXISTS(SELECT 1 FROM public.item_variants
          WHERE id=v_variant_id AND item_id=v_item.id AND company_id=p_company_id AND is_active) THEN
          RAISE EXCEPTION 'Return source has an invalid item variant' USING ERRCODE='23503';
        END IF;
        v_warehouse_id:=COALESCE(v_source.warehouse_id,v_item.default_warehouse_id);
        IF v_warehouse_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.warehouses
          WHERE id=v_warehouse_id AND company_id=p_company_id AND is_active AND NOT is_group) THEN
          RAISE EXCEPTION 'Return source has no valid leaf warehouse' USING ERRCODE='22023';
        END IF;

        IF v_original.kind='sales' THEN
          v_ratio:=v_qty/v_source.quantity;
          v_cost:=round(v_source.cost_amount*v_ratio,4);
          v_man_qty:=round(v_source.quantity_manufactured*v_ratio,4);
          v_pur_qty:=v_qty-v_man_qty;
          v_man_cost:=round(v_source.cost_manufactured*v_ratio,4);
          v_pur_cost:=v_cost-v_man_cost;
          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
            'adjustment_in',v_item.id,v_variant_id,v_warehouse_id,v_qty,
            CASE WHEN v_qty>0 THEN v_cost/v_qty ELSE 0 END,v_cost,
            'invoice_return',v_return_id,v_number,'مرتجع '||v_original.number,
            v_profile_id,now(),p_company_id) RETURNING id INTO v_movement_id;
          IF v_man_qty>0 THEN
            INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,
              quantity_remaining,unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES(v_item.id,v_variant_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
              v_man_qty,v_man_qty,CASE WHEN v_man_qty>0 THEN v_man_cost/v_man_qty ELSE 0 END,
              v_warehouse_id,v_movement_id,'production_receipt',v_original.id,now(),p_company_id);
          END IF;
          IF v_pur_qty>0 THEN
            INSERT INTO public.stock_layers(item_id,variant_id,received_at,quantity_received,
              quantity_remaining,unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES(v_item.id,v_variant_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
              v_pur_qty,v_pur_qty,CASE WHEN v_pur_qty>0 THEN v_pur_cost/v_pur_qty ELSE 0 END,
              v_warehouse_id,v_movement_id,'purchase',v_original.id,now(),p_company_id);
          END IF;
          UPDATE public.invoice_lines SET cost_amount=v_cost,cost_manufactured=v_man_cost,
            cost_purchased=v_pur_cost,quantity_manufactured=v_man_qty,quantity_purchased=v_pur_qty
          WHERE invoice_id=v_return_id AND source_line_id=v_source.id AND company_id=p_company_id;
          IF v_cost>0 AND v_cogs_id IS NOT NULL AND v_inventory_id IS NOT NULL THEN
            v_journal_lines:=v_journal_lines||jsonb_build_array(
              jsonb_build_object('account_id',v_cogs_id,'debit',0,'credit',v_cost,'description','تكلفة مرتجع '||v_number),
              jsonb_build_object('account_id',v_inventory_id,'debit',v_cost,'credit',0,'description','إعادة مخزون '||v_number)
            );
          END IF;
        ELSE
          SELECT COALESCE(sum(quantity),0) INTO v_available
          FROM public.stock_movements
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant_id
            AND warehouse_id=v_warehouse_id;
          IF v_available<v_qty THEN
            RAISE EXCEPTION 'Insufficient stock in warehouse for purchase return' USING ERRCODE='23514';
          END IF;
          SELECT COALESCE(sum(quantity_remaining),0) INTO v_available
          FROM public.stock_layers
          WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant_id
            AND warehouse_id=v_warehouse_id;
          IF v_available<v_qty THEN
            RAISE EXCEPTION 'Insufficient FIFO layers for purchase return' USING ERRCODE='23514';
          END IF;
          INSERT INTO public.stock_movements(
            movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
            source_type,source_id,reference,notes,created_by_id,created_at,company_id
          ) VALUES(COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
            'adjustment_out',v_item.id,v_variant_id,v_warehouse_id,-v_qty,0,0,
            'invoice_return',v_return_id,v_number,'مرتجع '||v_original.number,
            v_profile_id,now(),p_company_id) RETURNING id INTO v_movement_id;
          v_left:=v_qty;
          IF v_cost_method='weighted_average' THEN
            SELECT (sum(quantity_remaining*unit_cost)/NULLIF(sum(quantity_remaining),0))::numeric(18,6)
            INTO v_average FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant_id
              AND warehouse_id=v_warehouse_id AND quantity_remaining>0;
          END IF;
          FOR v_layer IN
            SELECT id,quantity_remaining,unit_cost FROM public.stock_layers
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant_id
              AND warehouse_id=v_warehouse_id AND quantity_remaining>0
            ORDER BY received_at,id FOR UPDATE
          LOOP
            EXIT WHEN v_left<=0;
            v_take:=LEAST(v_left,v_layer.quantity_remaining);
            v_unit_cost:=CASE WHEN v_cost_method='weighted_average' THEN v_average ELSE v_layer.unit_cost END;
            UPDATE public.stock_layers SET quantity_remaining=quantity_remaining-v_take,
              unit_cost=CASE WHEN v_cost_method='weighted_average' AND quantity_remaining-v_take>0
                THEN v_average ELSE unit_cost END
            WHERE id=v_layer.id AND company_id=p_company_id;
            INSERT INTO public.stock_consumptions(movement_id,layer_id,quantity,unit_cost,total_cost,company_id)
            VALUES(v_movement_id,v_layer.id,v_take,v_unit_cost,round(v_take*v_unit_cost,4),p_company_id);
            v_left:=v_left-v_take;
          END LOOP;
          IF v_left>0 THEN RAISE EXCEPTION 'Stock changed while processing purchase return' USING ERRCODE='40001'; END IF;
          IF v_cost_method='weighted_average' THEN
            UPDATE public.stock_layers SET unit_cost=v_average
            WHERE company_id=p_company_id AND item_id=v_item.id AND variant_id IS NOT DISTINCT FROM v_variant_id
              AND warehouse_id=v_warehouse_id AND quantity_remaining>0;
          END IF;
          UPDATE public.stock_movements SET total_cost=COALESCE((
            SELECT sum(total_cost) FROM public.stock_consumptions WHERE movement_id=v_movement_id
          ),0) WHERE id=v_movement_id AND company_id=p_company_id;
          UPDATE public.invoice_lines SET cost_amount=round(v_qty*v_source.unit_price,4)
          WHERE invoice_id=v_return_id AND source_line_id=v_source.id AND company_id=p_company_id;
        END IF;
      END IF;
    END IF;
  END LOOP;

  v_total:=v_subtotal-v_discount_total+v_tax_total;
  UPDATE public.invoices SET subtotal=v_subtotal,discount_total=v_discount_total,
    tax_total=v_tax_total,total=v_total,updated_at=now()
  WHERE id=v_return_id AND company_id=p_company_id;

  IF v_original.kind='sales' THEN
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',0,'credit',v_total,
        'contact_id',v_original.contact_id,'description','مرتجع '||v_number)
    );
    IF v_tax_total>0 THEN
      IF v_vat_id IS NULL THEN RAISE EXCEPTION 'VAT control account is missing' USING ERRCODE='23503'; END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_vat_id,'debit',v_tax_total,'credit',0,'description','ضريبة مرتجع بيع')
      );
    END IF;
  ELSE
    v_journal_lines:=v_journal_lines||jsonb_build_array(
      jsonb_build_object('account_id',v_control_id,'debit',v_total,'credit',0,
        'contact_id',v_original.contact_id,'description','مرتجع '||v_number)
    );
    IF v_tax_total>0 THEN
      IF v_vat_id IS NULL THEN RAISE EXCEPTION 'VAT control account is missing' USING ERRCODE='23503'; END IF;
      v_journal_lines:=v_journal_lines||jsonb_build_array(
        jsonb_build_object('account_id',v_vat_id,'debit',0,'credit',v_tax_total,'description','ضريبة مرتجع شراء')
      );
    END IF;
  END IF;

  v_journal:=private.post_journal_entry_core(
    p_company_id,COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE),
    'مرتجع '||v_original.number,v_journal_lines,'invoice-return-journal:'||v_return_id,
    'invoice',v_return_id,NULL,v_number
  );
  UPDATE public.invoices SET journal_entry_id=(v_journal->>'id')::integer
  WHERE id=v_return_id AND company_id=p_company_id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('invoice.return','invoice',v_return_id,'إنشاء مرتجع '||v_number,
    jsonb_build_object('source_invoice_id',v_original.id,'kind',v_original.kind,
      'total',v_total,'journal_entry_id',(v_journal->>'id')::integer,'line_count',v_line_count)::text,
    v_profile_id,p_company_id,now());

  v_response:=jsonb_build_object('id',v_return_id,'number',v_number,
    'kind',CASE WHEN v_original.kind='sales' THEN 'sales_return' ELSE 'purchase_return' END,
    'status','issued','return_of_id',v_original.id,'total',v_total,
    'journal_entry_id',(v_journal->>'id')::integer,'line_count',v_line_count);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;
REVOKE ALL ON FUNCTION private.create_invoice_return_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
