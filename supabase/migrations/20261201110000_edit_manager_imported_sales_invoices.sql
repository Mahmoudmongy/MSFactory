-- Allow controlled in-place editing of locally imported Manager.io sales invoices.
-- The source archive and original journal remain intact. Ledger effects are reversed
-- and reposted atomically; imported FIFO layers are rebuilt from the job's movements.

CREATE OR REPLACE FUNCTION private.rebuild_manager_import_stock_layers(
  p_company_id integer,
  p_job_id integer,
  p_edited_staging_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company_id integer;
  v_group record;
  v_move record;
  v_layer record;
  v_deficit numeric := 0;
  v_to_consume numeric := 0;
  v_consumed numeric := 0;
  v_cover numeric := 0;
  v_remaining numeric := 0;
  v_move_cost numeric := 0;
  v_is_downstream boolean := false;
  v_layer_id integer;
  v_layers integer := 0;
  v_value numeric := 0;
BEGIN
  SELECT company_id INTO v_company_id
  FROM public.import_jobs
  WHERE id=p_job_id AND company_id=p_company_id
    AND source='manager_local_file' AND status='completed'
  FOR UPDATE;
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Manager import job is unavailable for stock rebuild'
      USING ERRCODE='55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm
      ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=p_job_id AND p.company_id=p_company_id
      AND p.record_type='stock_movement'
      AND (sm.source_type<>'manager_import'
        OR sm.source_id IS DISTINCT FROM p.staging_id::integer)
  ) THEN
    RAISE EXCEPTION 'The import job contains stock movements whose source linkage is inconsistent'
      USING ERRCODE='55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_consumptions sc
    JOIN public.manager_import_postings p
      ON p.job_id=p_job_id AND p.company_id=p_company_id
     AND p.record_type='stock_layer' AND p.record_id=sc.layer_id
  ) THEN
    RAISE EXCEPTION 'Imported stock layers are already consumed by operational movements; stock rebuild is blocked until those movements are reconciled'
      USING ERRCODE='55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_layers sl
    JOIN public.stock_movements source_move
      ON source_move.id=sl.movement_id AND source_move.company_id=sl.company_id
    WHERE sl.company_id=p_company_id
      AND source_move.warehouse_id IN (
        SELECT DISTINCT source_move2.warehouse_id
        FROM public.manager_import_postings p2
        JOIN public.stock_movements source_move2
          ON source_move2.id=p2.record_id AND source_move2.company_id=p2.company_id
        WHERE p2.job_id=p_job_id AND p2.company_id=p_company_id
          AND p2.record_type='stock_movement'
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.manager_import_postings layer_map
        WHERE layer_map.job_id=p_job_id AND layer_map.company_id=p_company_id
          AND layer_map.record_type='stock_layer' AND layer_map.record_id=sl.id
      )
  ) THEN
    RAISE EXCEPTION 'The Manager import warehouse contains untracked stock layers; stock rebuild is blocked'
      USING ERRCODE='55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_movements sm
    WHERE sm.company_id=p_company_id
      AND sm.warehouse_id IN (
        SELECT DISTINCT source_move.warehouse_id
        FROM public.manager_import_postings p
        JOIN public.stock_movements source_move
          ON source_move.id=p.record_id AND source_move.company_id=p.company_id
        WHERE p.job_id=p_job_id AND p.company_id=p_company_id
          AND p.record_type='stock_movement'
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.manager_import_postings mapped
        WHERE mapped.job_id=p_job_id AND mapped.company_id=p_company_id
          AND mapped.record_type='stock_movement' AND mapped.record_id=sm.id
      )
  ) THEN
    RAISE EXCEPTION 'The Manager import warehouse contains movements outside this import job; stock rebuild is blocked'
      USING ERRCODE='55000';
  END IF;

  PERFORM 1
  FROM public.stock_movements sm
  JOIN public.manager_import_postings p
    ON p.record_id=sm.id AND p.company_id=sm.company_id
  WHERE p.job_id=p_job_id AND p.company_id=p_company_id
    AND p.record_type='stock_movement'
  ORDER BY sm.id
  FOR UPDATE OF sm;

  DELETE FROM public.stock_layers sl
  USING public.manager_import_postings p
  WHERE p.job_id=p_job_id AND p.company_id=p_company_id
    AND p.record_type='stock_layer' AND p.record_id=sl.id
    AND sl.company_id=p_company_id;

  DELETE FROM public.manager_import_postings
  WHERE job_id=p_job_id AND company_id=p_company_id
    AND record_type='stock_layer';

  FOR v_group IN
    SELECT DISTINCT sm.item_id,sm.variant_id,sm.warehouse_id
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm
      ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=p_job_id AND p.company_id=p_company_id
      AND p.record_type='stock_movement'
    ORDER BY sm.item_id,sm.variant_id,sm.warehouse_id
  LOOP
    v_deficit:=0;
    FOR v_move IN
      SELECT sm.*,p.staging_id,p.source_line_no
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm
        ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=p_job_id AND p.company_id=p_company_id
        AND p.record_type='stock_movement'
        AND sm.item_id=v_group.item_id
        AND sm.variant_id IS NOT DISTINCT FROM v_group.variant_id
        AND sm.warehouse_id=v_group.warehouse_id
      ORDER BY sm.movement_date,sm.id
    LOOP
      IF v_move.quantity<0 THEN
        v_move_cost:=0;
        v_to_consume:=abs(v_move.quantity);
        FOR v_layer IN
          SELECT sl.id,sl.quantity_remaining,sl.unit_cost
          FROM public.stock_layers sl
          JOIN public.stock_movements source_move ON source_move.id=sl.movement_id
          WHERE sl.company_id=p_company_id
            AND sl.item_id=v_group.item_id
            AND sl.variant_id IS NOT DISTINCT FROM v_group.variant_id
            AND sl.warehouse_id=v_group.warehouse_id
            AND sl.quantity_remaining>0
            AND source_move.source_type='manager_import'
            AND source_move.id IN (
              SELECT record_id FROM public.manager_import_postings
              WHERE job_id=p_job_id AND company_id=p_company_id
                AND record_type='stock_movement'
            )
          ORDER BY sl.received_at,sl.id
          FOR UPDATE OF sl
        LOOP
          EXIT WHEN v_to_consume<=0;
          v_consumed:=LEAST(v_to_consume,v_layer.quantity_remaining);
          v_move_cost:=v_move_cost+(v_consumed*v_layer.unit_cost);
          UPDATE public.stock_layers
          SET quantity_remaining=quantity_remaining-v_consumed
          WHERE id=v_layer.id AND company_id=p_company_id;
          v_to_consume:=v_to_consume-v_consumed;
        END LOOP;
        IF v_to_consume>0 THEN
          IF COALESCE(v_move.unit_cost,0)<=0
             AND COALESCE(v_move.total_cost,0)<=0 THEN
            RAISE EXCEPTION 'An imported sale has uncovered stock with no usable source cost'
              USING ERRCODE='55000';
          END IF;
          v_move_cost:=v_move_cost+(v_to_consume*
            COALESCE(NULLIF(v_move.total_cost,0)/NULLIF(abs(v_move.quantity),0),v_move.unit_cost,0));
          v_deficit:=v_deficit+v_to_consume;
        END IF;
        v_move_cost:=round(v_move_cost,2);

        IF v_move.staging_id=p_edited_staging_id THEN
          UPDATE public.stock_movements
          SET total_cost=v_move_cost,
              unit_cost=CASE WHEN abs(v_move.quantity)>0
                THEN round(v_move_cost/abs(v_move.quantity),4) ELSE 0 END
          WHERE id=v_move.id AND company_id=p_company_id;
        ELSE
          SELECT EXISTS (
            SELECT 1
            FROM (
              SELECT em.movement_date,em.id
              FROM public.manager_import_postings ep
              JOIN public.stock_movements em
                ON em.id=ep.record_id AND em.company_id=ep.company_id
              WHERE ep.job_id=p_job_id AND ep.company_id=p_company_id
                AND ep.staging_id=p_edited_staging_id
                AND ep.record_type='stock_movement'
                AND em.item_id=v_move.item_id
                AND em.variant_id IS NOT DISTINCT FROM v_move.variant_id
                AND em.warehouse_id=v_move.warehouse_id
                AND em.quantity<0
              ORDER BY em.movement_date,em.id
              LIMIT 1
            ) last_edit
            WHERE (v_move.movement_date,v_move.id)>(last_edit.movement_date,last_edit.id)
          ) INTO v_is_downstream;
          IF v_is_downstream
             AND abs(round(COALESCE(v_move.total_cost,0),2)-v_move_cost)>0.01 THEN
            RAISE EXCEPTION 'Editing this invoice would change the FIFO cost of a later imported sale; reconcile downstream sales first'
              USING ERRCODE='55000';
          END IF;
        END IF;
      ELSIF v_move.quantity>0 THEN
        v_cover:=LEAST(v_deficit,v_move.quantity);
        v_deficit:=v_deficit-v_cover;
        v_remaining:=v_move.quantity-v_cover;
        INSERT INTO public.stock_layers(
          item_id,variant_id,received_at,quantity_received,quantity_remaining,
          unit_cost,warehouse_id,movement_id,source_type,source_id,created_at,company_id
        )
        VALUES(
          v_move.item_id,v_move.variant_id,v_move.movement_date,
          v_move.quantity,v_remaining,v_move.unit_cost,v_move.warehouse_id,
          v_move.id,'manager_import',v_move.source_id,now(),p_company_id
        )
        RETURNING id INTO v_layer_id;

        INSERT INTO public.manager_import_postings(
          company_id,job_id,staging_id,source_line_no,record_type,record_id
        )
        VALUES(
          p_company_id,p_job_id,v_move.staging_id,v_move.source_line_no,
          'stock_layer',v_layer_id
        );
        v_layers:=v_layers+1;
      END IF;
    END LOOP;
  END LOOP;

  SELECT COALESCE(sum(sl.quantity_remaining*sl.unit_cost),0)
  INTO v_value
  FROM public.manager_import_postings p
  JOIN public.stock_layers sl ON sl.id=p.record_id AND sl.company_id=p.company_id
  WHERE p.job_id=p_job_id AND p.company_id=p_company_id
    AND p.record_type='stock_layer';

  UPDATE public.import_jobs
  SET report=COALESCE(report,'{}'::jsonb) ||
    jsonb_build_object(
      'financial_import',
      COALESCE(report->'financial_import','{}'::jsonb) ||
      jsonb_build_object(
        'stock_valuation',
        COALESCE(report->'financial_import'->'stock_valuation','{}'::jsonb) ||
        jsonb_build_object(
          'status','completed',
          'revalued_at',now(),
          'stock_layers',v_layers,
          'remaining_stock_value',round(v_value,2),
          'method','FIFO rebuilt atomically after an imported sales invoice edit'
        )
      )
    ),
    updated_at=now()
  WHERE id=p_job_id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'success',true,'stock_layers',v_layers,
    'remaining_stock_value',round(v_value,2),'status','completed'
  );
END
$$;

REVOKE ALL ON FUNCTION private.rebuild_manager_import_stock_layers(integer,integer,bigint)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.update_manager_import_sales_invoice_internal(
  p_company_id integer,
  p_invoice_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_invoice public.invoices%ROWTYPE;
  v_current_journal public.journal_entries%ROWTYPE;
  v_source_journal_id integer;
  v_source_journal_reversed_by integer;
  v_source_journal_count integer := 0;
  v_job_id integer;
  v_staging_id bigint;
  v_invoice_map_count integer;
  v_paid numeric(18,4) := 0;
  v_contact_id integer;
  v_issue_date date;
  v_notes text;
  v_lines jsonb;
  v_line jsonb;
  v_old_lines jsonb;
  v_old_movements jsonb;
  v_old_allocations jsonb;
  v_old_journal_lines jsonb;
  v_key text;
  v_endpoint text;
  v_response_status integer;
  v_response_body text;
  v_response jsonb;
  v_lines_changed boolean := false;
  v_financial_changed boolean := false;
  v_contact_changed boolean := false;
  v_subtotal numeric(18,4);
  v_discount numeric(18,4);
  v_tax numeric(18,4);
  v_payload_discount_total numeric(18,4) := 0;
  v_payload_gross numeric(18,4) := 0;
  v_payload_doc_rate numeric(18,8) := 0;
  v_existing_line_discount numeric(18,4) := 0;
  v_existing_doc_discount numeric(18,4) := 0;
  v_old_discount numeric(18,4) := 0;
  v_old_revenue numeric(18,4) := 0;
  v_total numeric(18,4);
  v_cost_total numeric(18,4) := 0;
  v_old_debit numeric(18,4) := 0;
  v_old_credit numeric(18,4) := 0;
  v_old_cogs numeric(18,4) := 0;
  v_old_inventory numeric(18,4) := 0;
  v_old_movement_cost numeric(18,4) := 0;
  v_new_status text;
  v_old_item_ids integer[];
  v_new_item_ids integer[];
  v_old_qty numeric(18,4);
  v_new_qty numeric(18,4);
  v_remaining_qty numeric(18,4);
  v_alloc_qty numeric(18,4);
  v_move_count integer;
  v_move_index integer;
  v_move record;
  v_group record;
  v_stock_warehouse_id integer;
  v_stock_movement_count integer := 0;
  v_ar_account_id integer;
  v_sales_account_id integer;
  v_cogs_account_id integer;
  v_inventory_account_id integer;
  v_discount_account_id integer;
  v_tax_account_id integer;
  v_reversal_lines jsonb;
  v_new_journal_lines jsonb;
  v_reversal jsonb;
  v_posted jsonb;
  v_reversal_id integer;
  v_new_journal_id integer;
  v_line_source_id integer;
  v_line_item_id integer;
  v_line_account_id integer;
  v_line_variant_id integer;
  v_line_warehouse_id integer;
  v_line_qty numeric(18,4);
  v_line_price numeric(18,4);
  v_line_discount_rate numeric(18,4);
  v_line_tax_rate numeric(18,4);
  v_line_cost numeric(18,4);
  v_unit_cost numeric(18,4);
  v_item_type text;
  v_item_tracks_inventory boolean;
  v_audit_payload jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.is_company_member(p_company_id)
     OR NOT private.has_screen_access(p_company_id,'sale','write') THEN
    RAISE EXCEPTION 'Sales invoice write permission is required' USING ERRCODE='42501';
  END IF;

  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>100 THEN
    RAISE EXCEPTION 'A unique Manager invoice edit idempotency key is required'
      USING ERRCODE='22023';
  END IF;
  INSERT INTO public.idempotency_keys(
    key,endpoint,response_status,response_body,created_at,company_id
  )
  VALUES(v_key,'invoice.manager_import.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT endpoint,response_status,response_body
  INTO v_endpoint,v_response_status,v_response_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF v_endpoint<>'invoice.manager_import.update' THEN
    RAISE EXCEPTION 'Invoice edit idempotency key is already used by another operation'
      USING ERRCODE='23505';
  END IF;
  IF v_response_status>0 THEN
    RETURN v_response_body::jsonb;
  END IF;

  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;
  IF v_invoice.kind<>'sales'
     OR v_invoice.status NOT IN ('issued','partially_paid','paid')
     OR v_invoice.journal_entry_id IS NULL
     OR v_invoice.reversal_journal_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only an issued Manager.io sales invoice can be edited directly'
      USING ERRCODE='55000';
  END IF;

  SELECT count(*)
  INTO v_invoice_map_count
  FROM public.manager_import_postings p
  JOIN public.import_jobs j
    ON j.id=p.job_id AND j.company_id=p.company_id
  WHERE p.company_id=p_company_id AND p.record_type='invoice'
    AND p.record_id=p_invoice_id
    AND j.source='manager_local_file' AND j.status='completed';
  IF v_invoice_map_count<>1 THEN
    RAISE EXCEPTION 'Manager.io-imported sales invoice is not eligible for direct editing; source mapping is incomplete'
      USING ERRCODE='55000';
  END IF;
  SELECT p.job_id,p.staging_id
  INTO v_job_id,v_staging_id
  FROM public.manager_import_postings p
  JOIN public.import_jobs j
    ON j.id=p.job_id AND j.company_id=p.company_id
  WHERE p.company_id=p_company_id AND p.record_type='invoice'
    AND p.record_id=p_invoice_id
    AND j.source='manager_local_file' AND j.status='completed'
  ORDER BY p.id LIMIT 1;
  PERFORM 1 FROM public.import_jobs
  WHERE id=v_job_id AND company_id=p_company_id
  FOR UPDATE;

  SELECT count(*)
  INTO v_source_journal_count
  FROM public.manager_import_postings p
  JOIN public.journal_entries je
    ON je.id=p.record_id AND je.company_id=p.company_id
  WHERE p.job_id=v_job_id AND p.company_id=p_company_id
    AND p.staging_id=v_staging_id AND p.record_type='journal'
    AND je.source_type='manager_import';
  IF v_source_journal_count<>1 THEN
    RAISE EXCEPTION 'Manager.io source journal mapping is missing or ambiguous'
      USING ERRCODE='55000';
  END IF;
  SELECT je.id,je.reversed_by_entry_id
  INTO v_source_journal_id,v_source_journal_reversed_by
  FROM public.manager_import_postings p
  JOIN public.journal_entries je
    ON je.id=p.record_id AND je.company_id=p.company_id
  WHERE p.job_id=v_job_id AND p.company_id=p_company_id
    AND p.staging_id=v_staging_id AND p.record_type='journal'
    AND je.source_type='manager_import'
  ORDER BY p.id
  LIMIT 1;
  IF v_source_journal_id IS NULL THEN
    RAISE EXCEPTION 'Manager.io source journal is missing; invoice edit is blocked'
      USING ERRCODE='55000';
  END IF;

  SELECT * INTO v_current_journal
  FROM public.journal_entries
  WHERE id=v_invoice.journal_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND OR v_current_journal.reversed_by_entry_id IS NOT NULL
     OR v_current_journal.reverses_entry_id IS NOT NULL
     OR v_current_journal.entry_date<>v_invoice.issue_date THEN
    RAISE EXCEPTION 'The current invoice journal is unavailable or has already been reversed'
      USING ERRCODE='55000';
  END IF;
  IF v_current_journal.source_type='manager_import' THEN
    IF v_current_journal.id<>v_source_journal_id
       OR v_current_journal.source_id IS DISTINCT FROM v_staging_id::integer
       OR v_source_journal_reversed_by IS NOT NULL THEN
      RAISE EXCEPTION 'Manager.io source journal linkage is inconsistent'
        USING ERRCODE='55000';
    END IF;
  ELSIF v_current_journal.source_type='invoice' THEN
    IF v_current_journal.source_id IS DISTINCT FROM p_invoice_id
       OR v_current_journal.reverses_entry_id IS NOT NULL
       OR v_source_journal_reversed_by IS NULL OR v_current_journal.reversed_by_entry_id IS NOT NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.journal_entries reversal
         WHERE reversal.id=v_source_journal_reversed_by
           AND reversal.company_id=p_company_id
           AND reversal.source_type='invoice_reversal'
           AND reversal.source_id=p_invoice_id
           AND reversal.reverses_entry_id=v_source_journal_id
       ) THEN
      RAISE EXCEPTION 'The original Manager.io journal has no valid linked reversal, or the current journal was already reversed'
        USING ERRCODE='55000';
    END IF;
  ELSE
    RAISE EXCEPTION 'The current invoice journal is not an editable Manager.io journal'
      USING ERRCODE='55000';
  END IF;

  SELECT COALESCE(sum(jl.debit),0),COALESCE(sum(jl.credit),0)
  INTO v_old_debit,v_old_credit
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;
  IF round(v_old_debit,2)<>round(v_old_credit,2) THEN
    RAISE EXCEPTION 'The current invoice journal is not balanced; reconcile it before editing'
      USING ERRCODE='55000';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.journal_lines jl
    JOIN public.accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
    WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id
      AND (a.code IS NULL OR a.code NOT IN ('1100','4100','5100','1200','MGR5-E96D642908','2200'))
  ) THEN
    RAISE EXCEPTION 'The source invoice journal contains unsupported accounts; reconcile it before editing'
      USING ERRCODE='55000';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.invoices child
    WHERE child.company_id=p_company_id
      AND child.return_of_id=p_invoice_id AND child.status<>'void'
  ) OR EXISTS (
    SELECT 1
    FROM public.invoice_lines child_line
    WHERE child_line.company_id=p_company_id
      AND child_line.source_line_id IN (
        SELECT source_line.id FROM public.invoice_lines source_line
        WHERE source_line.company_id=p_company_id
          AND source_line.invoice_id=p_invoice_id
      )
  ) THEN
    RAISE EXCEPTION 'This invoice has linked returns; reconcile the returns before editing the source invoice'
      USING ERRCODE='55000';
  END IF;

  SELECT COALESCE(sum(pa.amount),0)
  INTO v_paid
  FROM public.payment_allocations pa
  WHERE pa.company_id=p_company_id AND pa.invoice_id=p_invoice_id
    AND pa.reversed_at IS NULL;
  v_contact_id:=COALESCE(NULLIF(p_payload->>'contact_id','')::integer,v_invoice.contact_id);
  v_issue_date:=COALESCE(NULLIF(p_payload->>'issue_date','')::date,v_invoice.issue_date);
  IF v_issue_date<>v_invoice.issue_date THEN
    RAISE EXCEPTION 'The date of a historical Manager.io invoice is fixed; edit its lines and values without changing the posting date'
      USING ERRCODE='55000';
  END IF;
  IF v_paid>0 AND v_contact_id<>v_invoice.contact_id THEN
    RAISE EXCEPTION 'The customer cannot be changed while receipts are allocated to this invoice'
      USING ERRCODE='55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.contacts c
    WHERE c.id=v_contact_id AND c.company_id=p_company_id
      AND c.kind IN ('customer','both')
      AND (v_contact_id=v_invoice.contact_id OR c.is_active)
  ) THEN
    RAISE EXCEPTION 'Select an active customer in this company'
      USING ERRCODE='23503';
  END IF;
  v_contact_changed:=v_contact_id<>v_invoice.contact_id;

  v_lines:=p_payload->'lines';
  IF jsonb_typeof(v_lines)<>'array' OR jsonb_array_length(v_lines)=0 THEN
    RAISE EXCEPTION 'An invoice must contain at least one line'
      USING ERRCODE='22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(v_lines) AS x(
      quantity numeric,unit_price numeric,discount_rate numeric,tax_rate numeric
    )
    WHERE COALESCE(x.quantity,0)<=0
       OR COALESCE(x.unit_price,-1)<0
       OR COALESCE(x.discount_rate,0)<0 OR COALESCE(x.discount_rate,0)>100
       OR COALESCE(x.tax_rate,0)<0 OR COALESCE(x.tax_rate,0)>100
  ) THEN
    RAISE EXCEPTION 'Invoice quantities, prices, discounts or taxes are invalid'
      USING ERRCODE='22023';
  END IF;

  SELECT round(COALESCE(sum(x.quantity*x.unit_price),0),2)
  INTO v_payload_gross
  FROM jsonb_to_recordset(v_lines) AS x(quantity numeric,unit_price numeric);
  v_payload_discount_total:=COALESCE(NULLIF(p_payload->>'discount_total','')::numeric,0);
  v_payload_doc_rate:=CASE WHEN v_payload_gross>0
    THEN v_payload_discount_total/v_payload_gross*100 ELSE 0 END;
  IF v_payload_discount_total<0 OR v_payload_discount_total>v_payload_gross THEN
    RAISE EXCEPTION 'The document discount cannot be negative or exceed the invoice gross amount'
      USING ERRCODE='22023';
  END IF;
  SELECT round(COALESCE(sum(il.quantity*il.unit_price*COALESCE(il.discount_rate,0)/100),0),2)
  INTO v_existing_line_discount
  FROM public.invoice_lines il
  WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id;
  v_existing_doc_discount:=GREATEST(0,round(v_invoice.discount_total-v_existing_line_discount,2));

  SELECT
    round(v_payload_discount_total,2) IS DISTINCT FROM round(v_existing_doc_discount,2)
    OR EXISTS (
      SELECT 1
      FROM jsonb_to_recordset(v_lines) AS x(
        source_line_id integer,quantity numeric,unit_price numeric,
        discount_rate numeric,tax_rate numeric,item_id integer
      )
      LEFT JOIN public.invoice_lines old_line
        ON old_line.id=x.source_line_id AND old_line.invoice_id=p_invoice_id
       AND old_line.company_id=p_company_id
      WHERE old_line.id IS NULL
         OR round(old_line.quantity,4) IS DISTINCT FROM round(x.quantity,4)
         OR round(old_line.unit_price,4) IS DISTINCT FROM round(x.unit_price,4)
         OR COALESCE(round(old_line.discount_rate,4),0) IS DISTINCT FROM COALESCE(round(COALESCE(x.discount_rate,0)-v_payload_doc_rate,4),0)
         OR COALESCE(round(old_line.tax_rate,4),0) IS DISTINCT FROM COALESCE(round(x.tax_rate,4),0)
         OR old_line.item_id IS DISTINCT FROM x.item_id
    ) OR EXISTS (
      SELECT 1 FROM public.invoice_lines old_line
      WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
        AND NOT EXISTS (
          SELECT 1 FROM jsonb_to_recordset(v_lines) AS x(source_line_id integer)
          WHERE x.source_line_id=old_line.id
        )
    )
  INTO v_financial_changed;

  SELECT
    EXISTS (
      SELECT 1
      FROM jsonb_to_recordset(v_lines) AS x(
        source_line_id integer,description text,quantity numeric,unit_price numeric,
        discount_rate numeric,tax_rate numeric,item_id integer
      )
      LEFT JOIN public.invoice_lines old_line
        ON old_line.id=x.source_line_id AND old_line.invoice_id=p_invoice_id
       AND old_line.company_id=p_company_id
      WHERE old_line.id IS NULL
         OR old_line.description IS DISTINCT FROM COALESCE(x.description,'')
         OR round(old_line.quantity,4) IS DISTINCT FROM round(x.quantity,4)
         OR round(old_line.unit_price,4) IS DISTINCT FROM round(x.unit_price,4)
         OR COALESCE(old_line.discount_rate,0) IS DISTINCT FROM COALESCE(x.discount_rate,0)
         OR COALESCE(old_line.tax_rate,0) IS DISTINCT FROM COALESCE(x.tax_rate,0)
         OR old_line.item_id IS DISTINCT FROM x.item_id
    ) OR EXISTS (
      SELECT 1 FROM public.invoice_lines old_line
      WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
        AND NOT EXISTS (
          SELECT 1 FROM jsonb_to_recordset(v_lines) AS x(source_line_id integer)
          WHERE x.source_line_id=old_line.id
        )
    )
  INTO v_lines_changed;

  SELECT
    COALESCE(jsonb_agg(to_jsonb(il) ORDER BY il.id),'[]'::jsonb)
  INTO v_old_lines
  FROM public.invoice_lines il
  WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id;

  SELECT
    COALESCE(jsonb_agg(to_jsonb(sm) ORDER BY sm.id),'[]'::jsonb),
    count(*),
    min(sm.warehouse_id)
  INTO v_old_movements,v_stock_movement_count,v_stock_warehouse_id
  FROM public.manager_import_postings p
  JOIN public.stock_movements sm
    ON sm.id=p.record_id AND sm.company_id=p.company_id
  WHERE p.job_id=v_job_id AND p.company_id=p_company_id
    AND p.staging_id=v_staging_id AND p.record_type='stock_movement';

  SELECT COALESCE(jsonb_agg(to_jsonb(jl) ORDER BY jl.id),'[]'::jsonb)
  INTO v_old_journal_lines
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;

  SELECT max(a.id) FILTER (WHERE a.code='1100'),
         max(a.id) FILTER (WHERE a.code='4100'),
         max(a.id) FILTER (WHERE a.code='5100'),
         max(a.id) FILTER (WHERE a.code='1200'),
         max(a.id) FILTER (WHERE a.code='MGR5-E96D642908')
  INTO v_ar_account_id,v_sales_account_id,v_cogs_account_id,
       v_inventory_account_id,v_discount_account_id
  FROM public.journal_lines jl
  JOIN public.accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
  WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;
  IF v_sales_account_id IS NULL THEN
    RAISE EXCEPTION 'The source invoice journal has no sales account; invoice edit is blocked'
      USING ERRCODE='55000';
  END IF;

  IF v_stock_movement_count>0 AND EXISTS (
    SELECT 1
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=v_job_id AND p.company_id=p_company_id
      AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
      AND (sm.source_type<>'manager_import' OR sm.source_id IS DISTINCT FROM v_staging_id::integer OR sm.quantity>=0)
  ) THEN
    RAISE EXCEPTION 'The source stock movement is not a valid Manager.io sales movement'
      USING ERRCODE='55000';
  END IF;

  IF v_stock_movement_count>0 THEN
    SELECT COALESCE(sum(jl.debit) FILTER (WHERE a.code='5100'),0),
           COALESCE(sum(jl.credit) FILTER (WHERE a.code='1200'),0)
    INTO v_old_cogs,v_old_inventory
    FROM public.journal_lines jl
    JOIN public.accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
    WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;
    SELECT COALESCE(sum(sm.total_cost),0)
    INTO v_old_movement_cost
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm
      ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=v_job_id AND p.company_id=p_company_id
      AND p.staging_id=v_staging_id AND p.record_type='stock_movement';
    IF abs(round(v_old_cogs,2)-round(v_old_movement_cost,2))>0.01
       OR abs(round(v_old_inventory,2)-round(v_old_movement_cost,2))>0.01 THEN
      RAISE EXCEPTION 'The imported invoice cost and inventory journal do not match their stock movements; reconcile before editing'
        USING ERRCODE='55000';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1
      FROM public.journal_lines jl
      JOIN public.accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
      WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id
        AND a.code IN ('5100','1200') AND (jl.debit>0 OR jl.credit>0)
    ) THEN
      RAISE EXCEPTION 'The source invoice has cost or inventory journal lines without mapped stock movements'
        USING ERRCODE='55000';
    END IF;
  END IF;

  IF v_stock_movement_count>0 AND (
    SELECT count(DISTINCT sm.warehouse_id)
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm
      ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=v_job_id AND p.company_id=p_company_id
      AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
  )<>1 THEN
    RAISE EXCEPTION 'The invoice movements span multiple warehouses; reconcile them before editing'
      USING ERRCODE='55000';
  END IF;

  IF v_financial_changed THEN
    SELECT COALESCE(array_agg(DISTINCT old_line.item_id ORDER BY old_line.item_id),'{}'::integer[])
    INTO v_old_item_ids
    FROM public.invoice_lines old_line
    JOIN public.items it ON it.id=old_line.item_id AND it.company_id=old_line.company_id
    WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
      AND it.track_inventory;
    SELECT COALESCE(array_agg(DISTINCT x.item_id ORDER BY x.item_id),'{}'::integer[])
    INTO v_new_item_ids
    FROM jsonb_to_recordset(v_lines) AS x(item_id integer)
    JOIN public.items it ON it.id=x.item_id AND it.company_id=p_company_id
    WHERE it.track_inventory;
    IF v_old_item_ids IS DISTINCT FROM v_new_item_ids THEN
      RAISE EXCEPTION 'Changing or removing an imported stock item is not supported; edit its quantity or price while keeping the original item. Existing IDs: %, requested IDs: %',
        v_old_item_ids,v_new_item_ids USING ERRCODE='55000';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.invoice_lines old_line
      JOIN public.items it ON it.id=old_line.item_id AND it.company_id=old_line.company_id
      WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
        AND it.track_inventory
        AND NOT EXISTS (
          SELECT 1
          FROM public.manager_import_postings p
          JOIN public.stock_movements sm
            ON sm.id=p.record_id AND sm.company_id=p.company_id
          WHERE p.job_id=v_job_id AND p.company_id=p_company_id
            AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
            AND sm.item_id=old_line.item_id AND sm.quantity<0
        )
    ) OR EXISTS (
      SELECT 1
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm
        ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=v_job_id AND p.company_id=p_company_id
        AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
        AND (sm.quantity>=0 OR NOT EXISTS (
          SELECT 1 FROM public.invoice_lines old_line
          JOIN public.items it ON it.id=old_line.item_id AND it.company_id=old_line.company_id
          WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
            AND it.track_inventory AND old_line.item_id=sm.item_id
        ))
    ) THEN
      RAISE EXCEPTION 'Imported stock movements do not match the invoice items; reconcile the source movement before editing'
        USING ERRCODE='55000';
    END IF;

    IF EXISTS (
      SELECT sm.item_id
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=v_job_id AND p.company_id=p_company_id
        AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
      GROUP BY sm.item_id
      HAVING count(DISTINCT COALESCE(sm.variant_id,-1))>1
    ) OR EXISTS (
      SELECT il.item_id
      FROM public.invoice_lines il
      JOIN public.items it ON it.id=il.item_id AND it.company_id=il.company_id
      WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id
        AND it.track_inventory
      GROUP BY il.item_id
      HAVING count(DISTINCT COALESCE(il.variant_id,-1))>1
    ) OR EXISTS (
      SELECT 1
      FROM public.invoice_lines il
      JOIN public.items it ON it.id=il.item_id AND it.company_id=il.company_id
      WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id
        AND it.track_inventory
        AND il.variant_id IS DISTINCT FROM (
          SELECT sm.variant_id
          FROM public.manager_import_postings p
          JOIN public.stock_movements sm ON sm.id=p.record_id AND sm.company_id=p.company_id
          WHERE p.job_id=v_job_id AND p.company_id=p_company_id
            AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
            AND sm.item_id=il.item_id
          ORDER BY sm.id LIMIT 1
        )
    ) THEN
      RAISE EXCEPTION 'Imported invoice variants do not match their stock movements; reconcile the variant mapping before editing'
        USING ERRCODE='55000';
    END IF;

    IF EXISTS (
      SELECT old_line.item_id
      FROM public.invoice_lines old_line
      JOIN public.items it ON it.id=old_line.item_id AND it.company_id=old_line.company_id
      WHERE old_line.invoice_id=p_invoice_id AND old_line.company_id=p_company_id
        AND it.track_inventory
      GROUP BY old_line.item_id
      HAVING round(sum(old_line.quantity),4)<>(
        SELECT round(sum(abs(sm.quantity)),4)
        FROM public.manager_import_postings p
        JOIN public.stock_movements sm
          ON sm.id=p.record_id AND sm.company_id=p.company_id
        WHERE p.job_id=v_job_id AND p.company_id=p_company_id
          AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
          AND sm.item_id=old_line.item_id
      )
    ) THEN
      RAISE EXCEPTION 'The existing invoice quantity does not match its imported stock movements; reconcile before editing'
        USING ERRCODE='55000';
    END IF;

    SELECT
      round(COALESCE(sum(x.quantity*x.unit_price),0),2),
      round(COALESCE(sum(x.quantity*x.unit_price*COALESCE(x.discount_rate,0)/100),0),2),
      round(COALESCE(sum(
        (x.quantity*x.unit_price
          - x.quantity*x.unit_price*COALESCE(x.discount_rate,0)/100)
        * COALESCE(x.tax_rate,0)/100
      ),0),2)
    INTO v_subtotal,v_discount,v_tax
    FROM jsonb_to_recordset(v_lines) AS x(
      quantity numeric,unit_price numeric,discount_rate numeric,tax_rate numeric
    );

    -- Some Manager.io exports carry a sales-discount journal line but leave
    -- both invoice.discount_total and invoice-line discount rates at zero.
    -- Preserve that historical discount proportionally on the first edit.
    IF v_invoice.discount_total=0 AND v_existing_line_discount=0 THEN
      SELECT COALESCE(sum(jl.debit) FILTER (WHERE a.code='MGR5-E96D642908'),0),
             COALESCE(sum(jl.credit) FILTER (WHERE a.code='4100'),0)
      INTO v_old_discount,v_old_revenue
      FROM public.journal_lines jl
      JOIN public.accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
      WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;
      IF v_old_discount>0 AND v_old_revenue>0 THEN
        IF v_old_discount>v_old_revenue THEN
          RAISE EXCEPTION 'The source journal discount exceeds its sales revenue; reconcile before editing'
            USING ERRCODE='55000';
        END IF;
        v_discount:=round(v_discount+(v_subtotal*v_old_discount/v_old_revenue),2);
      END IF;
    END IF;

    IF v_discount<0 OR v_discount>v_subtotal THEN
      RAISE EXCEPTION 'The total invoice discount cannot exceed the line gross amount'
        USING ERRCODE='22023';
    END IF;
    v_total:=round(v_subtotal-v_discount+v_tax,2);
    IF v_total<=0 THEN
      RAISE EXCEPTION 'The edited invoice total must be greater than zero'
        USING ERRCODE='22023';
    END IF;
    IF v_paid>v_total THEN
      RAISE EXCEPTION 'The new invoice total is below the amount already collected; reduce or reallocate the receipts first'
        USING ERRCODE='23514';
    END IF;

    IF v_stock_movement_count>0 THEN
      FOR v_group IN
        SELECT x.item_id,sum(x.quantity)::numeric(18,4) AS quantity
        FROM jsonb_to_recordset(v_lines) AS x(item_id integer,quantity numeric)
        JOIN public.items it ON it.id=x.item_id AND it.company_id=p_company_id
        WHERE it.track_inventory
        GROUP BY x.item_id
        ORDER BY x.item_id
      LOOP
        SELECT COALESCE(sum(abs(sm.quantity)),0),count(*)
        INTO v_old_qty,v_move_count
        FROM public.manager_import_postings p
        JOIN public.stock_movements sm
          ON sm.id=p.record_id AND sm.company_id=p.company_id
        WHERE p.job_id=v_job_id AND p.company_id=p_company_id
          AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
          AND sm.item_id=v_group.item_id AND sm.quantity<0;
        IF v_old_qty<=0 OR v_move_count=0 THEN
          RAISE EXCEPTION 'No source stock movement exists for item %',v_group.item_id
            USING ERRCODE='55000';
        END IF;

        v_remaining_qty:=v_group.quantity;
        v_move_index:=0;
        FOR v_move IN
          SELECT sm.id,sm.quantity,sm.unit_cost
          FROM public.manager_import_postings p
          JOIN public.stock_movements sm
            ON sm.id=p.record_id AND sm.company_id=p.company_id
          WHERE p.job_id=v_job_id AND p.company_id=p_company_id
            AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
            AND sm.item_id=v_group.item_id AND sm.quantity<0
          ORDER BY sm.id
          FOR UPDATE OF sm
        LOOP
          v_move_index:=v_move_index+1;
          IF v_move_index=v_move_count THEN
            v_alloc_qty:=v_remaining_qty;
          ELSE
            v_alloc_qty:=LEAST(v_remaining_qty,round(v_group.quantity*abs(v_move.quantity)/v_old_qty,4));
          END IF;
          IF v_alloc_qty<0 THEN
            RAISE EXCEPTION 'Invalid stock quantity allocation during invoice edit'
              USING ERRCODE='22023';
          END IF;
          UPDATE public.stock_movements
          SET quantity=-v_alloc_qty,
              total_cost=round(v_alloc_qty*unit_cost,4),
              notes=left(COALESCE(notes,'')||' — تمت إعادة الموازنة بعد تعديل فاتورة Manager.io',1000)
          WHERE id=v_move.id AND company_id=p_company_id;
          v_remaining_qty:=v_remaining_qty-v_alloc_qty;
        END LOOP;
      END LOOP;

      SELECT round(COALESCE(sum(sm.total_cost),0),2)
      INTO v_cost_total
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm
        ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=v_job_id AND p.company_id=p_company_id
        AND p.staging_id=v_staging_id AND p.record_type='stock_movement';

      PERFORM private.rebuild_manager_import_stock_layers(p_company_id,v_job_id,v_staging_id);
    SELECT COALESCE(sum(sm.total_cost),0)
    INTO v_cost_total
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=v_job_id AND p.company_id=p_company_id
      AND p.staging_id=v_staging_id AND p.record_type='stock_movement';
    ELSE
      SELECT round(COALESCE(sum(sm.total_cost),0),2)
      INTO v_cost_total
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm
        ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=v_job_id AND p.company_id=p_company_id
        AND p.staging_id=v_staging_id AND p.record_type='stock_movement';
    END IF;
  ELSE
    v_subtotal:=v_invoice.subtotal;
    v_discount:=v_invoice.discount_total;
    v_tax:=v_invoice.tax_total;
    v_total:=v_invoice.total;
    SELECT round(COALESCE(sum(sm.total_cost),0),2)
    INTO v_cost_total
    FROM public.manager_import_postings p
    JOIN public.stock_movements sm
      ON sm.id=p.record_id AND sm.company_id=p.company_id
    WHERE p.job_id=v_job_id AND p.company_id=p_company_id
      AND p.staging_id=v_staging_id AND p.record_type='stock_movement';
  END IF;

  IF v_lines_changed AND NOT v_financial_changed THEN
    UPDATE public.invoice_lines il
    SET description=COALESCE(NULLIF(x.description,''),il.description)
    FROM jsonb_to_recordset(v_lines) AS x(source_line_id integer,description text)
    WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id
      AND il.id=x.source_line_id;
  ELSIF v_financial_changed THEN
    DELETE FROM public.invoice_lines
    WHERE invoice_id=p_invoice_id AND company_id=p_company_id;

    FOR v_line IN SELECT value FROM jsonb_array_elements(v_lines)
    LOOP
      v_line_source_id:=NULLIF(v_line->>'source_line_id','')::integer;
      v_line_item_id:=NULLIF(v_line->>'item_id','')::integer;
      v_line_qty:=COALESCE(NULLIF(v_line->>'quantity','')::numeric,0);
      v_line_price:=COALESCE(NULLIF(v_line->>'unit_price','')::numeric,0);
      v_line_discount_rate:=GREATEST(0,round(COALESCE(NULLIF(v_line->>'discount_rate','')::numeric,0)-v_payload_doc_rate,4));
      v_line_tax_rate:=COALESCE(NULLIF(v_line->>'tax_rate','')::numeric,0);
      v_line_account_id:=NULL;
      v_line_variant_id:=NULL;
      v_line_warehouse_id:=NULL;
      v_unit_cost:=0;
      v_item_type:='purchased';

      SELECT
        NULLIF(old_line->>'account_id','')::integer,
        NULLIF(old_line->>'variant_id','')::integer
      INTO v_line_account_id,v_line_variant_id
      FROM jsonb_array_elements(v_old_lines) old_line
      WHERE NULLIF(old_line->>'id','')::integer=v_line_source_id
      LIMIT 1;

      IF v_line_account_id IS NULL AND v_line_item_id IS NOT NULL THEN
        SELECT
          NULLIF(old_line->>'account_id','')::integer,
          NULLIF(old_line->>'variant_id','')::integer
        INTO v_line_account_id,v_line_variant_id
        FROM jsonb_array_elements(v_old_lines) old_line
        WHERE NULLIF(old_line->>'item_id','')::integer=v_line_item_id
        LIMIT 1;
      END IF;

      IF v_line_item_id IS NOT NULL THEN
        SELECT item_type,track_inventory
        INTO v_item_type,v_item_tracks_inventory
        FROM public.items
        WHERE id=v_line_item_id AND company_id=p_company_id;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'An invoice item is invalid or belongs to another company'
            USING ERRCODE='23503';
        END IF;
        IF v_item_tracks_inventory THEN
          SELECT min(sm.warehouse_id),
                 COALESCE(sum(sm.total_cost)/NULLIF(sum(abs(sm.quantity)),0),0)
          INTO v_line_warehouse_id,v_unit_cost
          FROM public.manager_import_postings p
          JOIN public.stock_movements sm
            ON sm.id=p.record_id AND sm.company_id=p.company_id
          WHERE p.job_id=v_job_id AND p.company_id=p_company_id
            AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
            AND sm.item_id=v_line_item_id;
        END IF;
      END IF;

      v_line_cost:=CASE WHEN v_line_warehouse_id IS NOT NULL
        THEN round(v_line_qty*v_unit_cost,4) ELSE 0 END;

      INSERT INTO public.invoice_lines(
        invoice_id,description,quantity,unit_price,discount_rate,tax_rate,
        account_id,company_id,item_id,variant_id,warehouse_id,cost_amount,
        cost_manufactured,cost_purchased,quantity_manufactured,quantity_purchased,
        source_line_id
      )
      VALUES(
        p_invoice_id,left(COALESCE(NULLIF(v_line->>'description',''),''),500),
        v_line_qty,v_line_price,v_line_discount_rate,v_line_tax_rate,
        COALESCE(v_line_account_id,v_sales_account_id),p_company_id,
        v_line_item_id,v_line_variant_id,v_line_warehouse_id,v_line_cost,
        CASE WHEN v_item_type='manufactured' THEN v_line_cost ELSE 0 END,
        CASE WHEN v_item_type='manufactured' THEN 0 ELSE v_line_cost END,
        CASE WHEN v_item_type='manufactured' AND v_line_warehouse_id IS NOT NULL THEN v_line_qty ELSE 0 END,
        CASE WHEN v_item_type<>'manufactured' AND v_line_warehouse_id IS NOT NULL THEN v_line_qty ELSE 0 END,
        NULL
      );
    END LOOP;

    -- Reconcile line-level costs to the exact source movement cost. Allocate
    -- rounded proportional costs to all but the final line for each item;
    -- the final line absorbs the rounding remainder so invoice-line COGS
    -- equals the inventory journal and imported stock movement total exactly.
    WITH item_costs AS (
      SELECT sm.item_id,
             round(COALESCE(sum(sm.total_cost),0),4) AS total_cost,
             COALESCE(sum(abs(sm.quantity)),0) AS total_quantity
      FROM public.manager_import_postings p
      JOIN public.stock_movements sm
        ON sm.id=p.record_id AND sm.company_id=p.company_id
      WHERE p.job_id=v_job_id AND p.company_id=p_company_id
        AND p.staging_id=v_staging_id AND p.record_type='stock_movement'
        AND sm.quantity<0
      GROUP BY sm.item_id
    ),
    line_costs AS (
      SELECT il.id,il.item_id,it.item_type,il.quantity,
             costs.total_cost,costs.total_quantity,
             row_number() OVER (PARTITION BY il.item_id ORDER BY il.id) AS line_no,
             count(*) OVER (PARTITION BY il.item_id) AS line_count,
             COALESCE(sum(round(il.quantity*costs.total_cost/NULLIF(costs.total_quantity,0),4))
               OVER (PARTITION BY il.item_id ORDER BY il.id
                 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS prior_allocated
      FROM public.invoice_lines il
      JOIN public.items it ON it.id=il.item_id AND it.company_id=il.company_id
      JOIN item_costs costs ON costs.item_id=il.item_id
      WHERE il.invoice_id=p_invoice_id AND il.company_id=p_company_id
        AND it.track_inventory
    ),
    allocated AS (
      SELECT id,item_type,
             CASE WHEN line_no=line_count
               THEN round(total_cost-prior_allocated,4)
               ELSE round(quantity*total_cost/NULLIF(total_quantity,0),4)
             END AS line_cost
      FROM line_costs
    )
    UPDATE public.invoice_lines il
    SET cost_amount=allocated.line_cost,
        cost_manufactured=CASE WHEN allocated.item_type='manufactured' THEN allocated.line_cost ELSE 0 END,
        cost_purchased=CASE WHEN allocated.item_type='manufactured' THEN 0 ELSE allocated.line_cost END
    FROM allocated
    WHERE il.id=allocated.id AND il.company_id=p_company_id;
  END IF;

  IF v_financial_changed OR v_contact_changed THEN
    SELECT
      max(a.id) FILTER (WHERE a.code='1100'),
      max(a.id) FILTER (WHERE a.code='4100'),
      max(a.id) FILTER (WHERE a.code='5100'),
      max(a.id) FILTER (WHERE a.code='1200'),
      max(a.id) FILTER (WHERE a.code='MGR5-E96D642908')
    INTO v_ar_account_id,v_sales_account_id,v_cogs_account_id,
         v_inventory_account_id,v_discount_account_id
    FROM public.journal_lines jl
    JOIN public.accounts a
      ON a.id=jl.account_id AND a.company_id=jl.company_id
    WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id;

    IF v_ar_account_id IS NULL OR v_sales_account_id IS NULL THEN
      RAISE EXCEPTION 'The source invoice journal does not contain the expected customer and sales control accounts'
        USING ERRCODE='55000';
    END IF;
    IF v_discount>0 AND v_discount_account_id IS NULL THEN
      SELECT id INTO v_discount_account_id
      FROM public.accounts
      WHERE company_id=p_company_id AND code='MGR5-E96D642908'
        AND is_active AND NOT is_group
      LIMIT 1;
      IF v_discount_account_id IS NULL THEN
        RAISE EXCEPTION 'The sales discount account is missing; invoice edit is blocked'
          USING ERRCODE='55000';
      END IF;
    END IF;
    IF v_tax>0 THEN
      SELECT id INTO v_tax_account_id
      FROM public.accounts
      WHERE company_id=p_company_id AND code='2200'
        AND is_active AND NOT is_group
      LIMIT 1;
      IF v_tax_account_id IS NULL THEN
        RAISE EXCEPTION 'The sales tax liability account is missing; invoice edit is blocked'
          USING ERRCODE='55000';
      END IF;
    END IF;
    IF v_cost_total>0 AND (v_cogs_account_id IS NULL OR v_inventory_account_id IS NULL) THEN
      RAISE EXCEPTION 'The inventory and cost-of-sales accounts are missing; invoice edit is blocked'
        USING ERRCODE='55000';
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'account_id',jl.account_id,
      'debit',jl.credit,
      'credit',jl.debit,
      'contact_id',jl.contact_id,
      'description','عكس: '||COALESCE(jl.description,'')
    ) ORDER BY jl.id),'[]'::jsonb)
    INTO v_reversal_lines
    FROM public.journal_lines jl
    WHERE jl.company_id=p_company_id AND jl.entry_id=v_current_journal.id
      AND (jl.debit>0 OR jl.credit>0);
    IF jsonb_array_length(v_reversal_lines)<2 THEN
      RAISE EXCEPTION 'The original invoice journal cannot be reversed safely'
        USING ERRCODE='55000';
    END IF;

    v_reversal:=private.post_journal_entry_core(
      p_company_id,
      v_current_journal.entry_date,
      'عكس قيد فاتورة Manager.io '||v_invoice.number||' قبل التعديل',
      v_reversal_lines,
      'mgr-inv-rev:'||md5(v_key),
      'invoice_reversal',
      p_invoice_id,
      v_current_journal.id,
      'REV-'||left(v_invoice.number,40)||'-'||md5(v_key)
    );
    v_reversal_id:=(v_reversal->>'id')::integer;

    v_new_journal_lines:=jsonb_build_array(
      jsonb_build_object(
        'account_id',v_ar_account_id,'debit',v_total,'credit',0,
        'contact_id',v_contact_id,'description','مدينون — فاتورة بيع '||v_invoice.number
      ),
      jsonb_build_object(
        'account_id',v_sales_account_id,'debit',0,'credit',v_subtotal,
        'contact_id',v_contact_id,'description','مبيعات — فاتورة بيع '||v_invoice.number
      )
    );
    IF v_discount>0 THEN
      v_new_journal_lines:=v_new_journal_lines||jsonb_build_array(jsonb_build_object(
        'account_id',v_discount_account_id,'debit',v_discount,'credit',0,
        'contact_id',v_contact_id,'description','خصم مبيعات — فاتورة '||v_invoice.number
      ));
    END IF;
    IF v_tax>0 THEN
      v_new_journal_lines:=v_new_journal_lines||jsonb_build_array(jsonb_build_object(
        'account_id',v_tax_account_id,'debit',0,'credit',v_tax,
        'contact_id',v_contact_id,'description','ضريبة مبيعات — فاتورة '||v_invoice.number
      ));
    END IF;
    IF v_cost_total>0 THEN
      v_new_journal_lines:=v_new_journal_lines||jsonb_build_array(
        jsonb_build_object(
          'account_id',v_cogs_account_id,'debit',v_cost_total,'credit',0,
          'description','تكلفة البضاعة المباعة — فاتورة '||v_invoice.number
        ),
        jsonb_build_object(
          'account_id',v_inventory_account_id,'debit',0,'credit',v_cost_total,
          'description','تخفيض المخزون — فاتورة '||v_invoice.number
        )
      );
    END IF;

    v_posted:=private.post_journal_entry_core(
      p_company_id,
      v_invoice.issue_date,
      'إعادة ترحيل فاتورة Manager.io بعد التعديل '||v_invoice.number,
      v_new_journal_lines,
      'mgr-inv-post:'||md5(v_key),
      'invoice',
      p_invoice_id,
      NULL,
      left(v_invoice.number,35)||'-EDIT-'||md5(v_key)
    );
    v_new_journal_id:=(v_posted->>'id')::integer;
  ELSE
    v_new_journal_id:=v_invoice.journal_entry_id;
  END IF;

  v_new_status:=CASE
    WHEN v_paid>=v_total AND v_total>0 THEN 'paid'
    WHEN v_paid>0 THEN 'partially_paid'
    ELSE 'issued'
  END;
  v_notes:=COALESCE(p_payload->>'notes',v_invoice.notes,'');
  IF v_notes NOT LIKE 'مستورد من Manager.io%' THEN
    v_notes:='مستورد من Manager.io — '||v_notes;
  END IF;

  UPDATE public.invoices
  SET contact_id=v_contact_id,
      reference=CASE WHEN p_payload ? 'reference' THEN left(COALESCE(p_payload->>'reference',''),60) ELSE reference END,
      notes=v_notes,
      subtotal=v_subtotal,
      discount_total=v_discount,
      tax_total=v_tax,
      total=v_total,
      amount_paid=v_paid,
      status=v_new_status,
      journal_entry_id=v_new_journal_id,
      updated_at=now()
  WHERE id=p_invoice_id AND company_id=p_company_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(pa) ORDER BY pa.id),'[]'::jsonb)
  INTO v_old_allocations
  FROM public.payment_allocations pa
  WHERE pa.company_id=p_company_id AND pa.invoice_id=p_invoice_id;

  v_audit_payload:=jsonb_build_object(
    'job_id',v_job_id,
    'staging_id',v_staging_id,
    'before_invoice',to_jsonb(v_invoice),
    'before_lines',v_old_lines,
    'before_movements',v_old_movements,
    'before_journal',to_jsonb(v_current_journal),
    'before_journal_lines',v_old_journal_lines,
    'payment_allocations',v_old_allocations,
    'after_invoice',jsonb_build_object(
      'contact_id',v_contact_id,'subtotal',v_subtotal,
      'discount_total',v_discount,'tax_total',v_tax,'total',v_total,
      'amount_paid',v_paid,'status',v_new_status,
      'journal_entry_id',v_new_journal_id
    ),
    'reversal_journal_id',v_reversal_id,
    'new_journal_id',v_new_journal_id,
    'stock_rebuilt',v_financial_changed AND v_stock_movement_count>0
  );
  INSERT INTO public.audit_logs(
    action,entity_type,entity_id,summary,payload,user_id,company_id,created_at
  )
  VALUES(
    'invoice.manager_import.edit','invoice',p_invoice_id,
    'تعديل فاتورة بيع مستوردة من Manager.io '||v_invoice.number,
    v_audit_payload::text,v_profile_id,p_company_id,now()
  );

  v_response:=jsonb_build_object(
    'id',p_invoice_id,'status',v_new_status,'total',v_total,
    'amount_paid',v_paid,'journal_entry_id',v_new_journal_id,
    'reversal_journal_id',v_reversal_id,'updated',true,
    'stock_rebuilt',v_financial_changed AND v_stock_movement_count>0
  );
  UPDATE public.idempotency_keys
  SET response_status=200,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

REVOKE ALL ON FUNCTION private.update_manager_import_sales_invoice_internal(integer,integer,jsonb)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.update_invoice_draft(
  p_company_id integer,
  p_invoice_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_old_kind text;
  v_new_kind text;
  v_old_screen text;
  v_new_screen text;
  v_payload jsonb;
  v_can_edit_imported boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind INTO v_old_kind
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;

  v_new_kind:=COALESCE(NULLIF(p_payload->>'kind',''),v_old_kind);
  v_old_screen:=CASE v_old_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  v_new_screen:=CASE v_new_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_old_screen IS NULL OR v_new_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_old_screen,'write')
     OR NOT private.has_screen_access(p_company_id,v_new_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for the source and destination invoice screens is required'
      USING ERRCODE='42501';
  END IF;

  IF EXISTS (
       SELECT 1 FROM public.manager_import_postings invoice_map
       WHERE invoice_map.company_id=p_company_id
         AND invoice_map.record_type='invoice'
         AND invoice_map.record_id=p_invoice_id
     )
     OR EXISTS (
       SELECT 1 FROM public.invoices imported_invoice
       WHERE imported_invoice.id=p_invoice_id
         AND imported_invoice.company_id=p_company_id
         AND COALESCE(imported_invoice.notes,'') LIKE 'مستورد من Manager.io%'
     )
     OR EXISTS (
       SELECT 1
       FROM public.invoices imported_invoice
       JOIN public.journal_entries imported_journal
         ON imported_journal.id=imported_invoice.journal_entry_id
        AND imported_journal.company_id=imported_invoice.company_id
       WHERE imported_invoice.id=p_invoice_id
         AND imported_invoice.company_id=p_company_id
         AND imported_journal.source_type='manager_import'
     ) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.manager_import_postings invoice_map
      JOIN public.import_jobs job
        ON job.id=invoice_map.job_id AND job.company_id=invoice_map.company_id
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
        AND v_old_kind='sales' AND v_new_kind='sales'
    ) INTO v_can_edit_imported;

    IF v_can_edit_imported THEN
      RETURN private.update_manager_import_sales_invoice_internal(
        p_company_id,p_invoice_id,
        COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind','sales')
      );
    END IF;

    RAISE EXCEPTION 'Manager.io-imported invoices are protected from editing unless they are eligible imported sales documents'
      USING ERRCODE='55000';
  END IF;

  v_payload:=COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind',v_new_kind);
  RETURN private.update_invoice_draft_screen_internal(p_company_id,p_invoice_id,v_payload);
END
$function$;

REVOKE ALL ON FUNCTION public.update_invoice_draft(integer,integer,jsonb)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_invoice_draft(integer,integer,jsonb)
  TO authenticated;
