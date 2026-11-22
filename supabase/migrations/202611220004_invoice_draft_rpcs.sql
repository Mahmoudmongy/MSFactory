-- Draft invoice CRUD is atomic and tenant-scoped. Issuing/posting remains a separate
-- workflow and is intentionally not exposed until stock + journal posting is ported.
CREATE OR REPLACE FUNCTION private.save_invoice_draft(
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
  v_kind text;
  v_contact_id integer;
  v_issue_date date;
  v_due_date date;
  v_notes text;
  v_currency text;
  v_invoice_id integer;
  v_number text;
  v_line jsonb;
  v_qty numeric(18,4);
  v_price numeric(18,4);
  v_discount numeric(7,4);
  v_tax numeric(7,4);
  v_gross numeric(18,4);
  v_discount_amount numeric(18,4);
  v_tax_amount numeric(18,4);
  v_subtotal numeric(18,4) := 0;
  v_discount_total numeric(18,4) := 0;
  v_tax_total numeric(18,4) := 0;
  v_total numeric(18,4) := 0;
  v_item_id integer;
  v_variant_id integer;
  v_warehouse_id integer;
  v_account_id integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;

  v_kind := p_payload->>'kind';
  IF v_kind NOT IN ('sales','purchase') THEN
    RAISE EXCEPTION 'Only sales and purchase drafts are supported' USING ERRCODE='22023';
  END IF;
  v_contact_id := NULLIF(p_payload->>'contact_id','')::integer;
  v_issue_date := COALESCE(NULLIF(p_payload->>'issue_date','')::date,CURRENT_DATE);
  v_due_date := NULLIF(p_payload->>'due_date','')::date;
  v_notes := COALESCE(p_payload->>'notes','');
  v_currency := upper(COALESCE(NULLIF(p_payload->>'currency',''), 'EGP'));

  IF (v_kind='sales' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'customer:view')))
     OR (v_kind='purchase' AND NOT (
        private.has_permission(p_company_id,'contact:view')
        OR private.has_permission(p_company_id,'supplier:view'))) THEN
    RAISE EXCEPTION 'Permission to view this customer/supplier type is required' USING ERRCODE='42501';
  END IF;
  IF v_contact_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.contacts c
    WHERE c.id=v_contact_id AND c.company_id=p_company_id AND c.is_active
      AND (c.kind='both' OR (v_kind='sales' AND c.kind='customer')
        OR (v_kind='purchase' AND c.kind='supplier'))
  ) THEN
    RAISE EXCEPTION 'Contact is invalid for this invoice or belongs to another company' USING ERRCODE='23503';
  END IF;
  IF length(v_currency) <> 3 THEN
    RAISE EXCEPTION 'Currency must be a three-letter code' USING ERRCODE='22023';
  END IF;
  IF COALESCE(jsonb_typeof(p_payload->'lines'),'') <> 'array' THEN
    RAISE EXCEPTION 'Invoice lines must be an array' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_payload->'lines') = 0 THEN
    RAISE EXCEPTION 'At least one invoice line is required' USING ERRCODE='22023';
  END IF;

  IF p_invoice_id IS NULL THEN
    v_number := private.next_number(p_company_id,
      CASE WHEN v_kind='sales' THEN 'invoice_sales' ELSE 'invoice_purchase' END,
      CASE WHEN v_kind='sales' THEN 'INV' ELSE 'PUR' END,5);
    INSERT INTO public.invoices(
      kind,number,contact_id,issue_date,due_date,status,notes,currency,
      subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,
      created_by_id,issued_at,company_id
    ) VALUES (
      v_kind,v_number,v_contact_id,v_issue_date,v_due_date,'draft',v_notes,v_currency,
      0,0,0,0,0,NULL,v_profile_id,NULL,p_company_id
    ) RETURNING id INTO v_invoice_id;
  ELSE
    SELECT id,number INTO v_invoice_id,v_number
    FROM public.invoices
    WHERE id=p_invoice_id AND company_id=p_company_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invoice not found in this company' USING ERRCODE='P0002';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.invoices WHERE id=v_invoice_id AND status='draft') THEN
      RAISE EXCEPTION 'Only draft invoices can be edited' USING ERRCODE='55000';
    END IF;
    UPDATE public.invoices
    SET kind=v_kind,contact_id=v_contact_id,issue_date=v_issue_date,due_date=v_due_date,
        notes=v_notes,currency=v_currency,updated_at=now()
    WHERE id=v_invoice_id AND company_id=p_company_id;
    DELETE FROM public.invoice_lines
    WHERE invoice_id=v_invoice_id AND company_id=p_company_id;
  END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(p_payload->'lines')
  LOOP
    v_qty := COALESCE(NULLIF(v_line->>'quantity','')::numeric,0);
    v_price := COALESCE(NULLIF(v_line->>'unit_price','')::numeric,0);
    v_discount := COALESCE(NULLIF(v_line->>'discount_rate','')::numeric,0);
    v_tax := COALESCE(NULLIF(v_line->>'tax_rate','')::numeric,0);
    IF v_qty <= 0 OR v_price < 0 OR v_discount < 0 OR v_discount > 100 OR v_tax < 0 OR v_tax > 100 THEN
      RAISE EXCEPTION 'Invalid invoice line quantity, price, discount or tax rate' USING ERRCODE='22023';
    END IF;
    v_item_id := NULLIF(v_line->>'item_id','')::integer;
    v_variant_id := NULLIF(v_line->>'variant_id','')::integer;
    v_warehouse_id := NULLIF(v_line->>'warehouse_id','')::integer;
    v_account_id := NULLIF(v_line->>'account_id','')::integer;

    IF v_item_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id=v_item_id AND i.company_id=p_company_id AND i.is_active
    ) THEN
      RAISE EXCEPTION 'Item is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_variant_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.item_variants v
      WHERE v.id=v_variant_id AND v.item_id=v_item_id AND v.company_id=p_company_id AND v.is_active
    ) THEN
      RAISE EXCEPTION 'Variant is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_warehouse_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.warehouses w
      WHERE w.id=v_warehouse_id AND w.company_id=p_company_id AND w.is_active AND NOT w.is_group
    ) THEN
      RAISE EXCEPTION 'Warehouse is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_account_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id=v_account_id AND a.company_id=p_company_id AND a.is_active AND NOT a.is_group
    ) THEN
      RAISE EXCEPTION 'Account is invalid or belongs to another company' USING ERRCODE='23503';
    END IF;
    IF v_item_id IS NOT NULL AND v_warehouse_id IS NULL AND EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id=v_item_id AND i.company_id=p_company_id AND i.track_inventory
    ) THEN
      RAISE EXCEPTION 'Stocked invoice lines require a warehouse' USING ERRCODE='22023';
    END IF;

    v_gross := round(v_qty*v_price,4);
    v_discount_amount := round(v_gross*v_discount/100,4);
    v_tax_amount := round((v_gross-v_discount_amount)*v_tax/100,4);
    v_subtotal := v_subtotal+v_gross;
    v_discount_total := v_discount_total+v_discount_amount;
    v_tax_total := v_tax_total+v_tax_amount;

    INSERT INTO public.invoice_lines(
      invoice_id,description,quantity,unit_price,discount_rate,tax_rate,account_id,
      company_id,item_id,variant_id,warehouse_id,cost_amount,cost_manufactured,
      cost_purchased,quantity_manufactured,quantity_purchased,source_line_id
    ) VALUES (
      v_invoice_id,COALESCE(v_line->>'description',''),v_qty,v_price,v_discount,v_tax,
      v_account_id,p_company_id,v_item_id,v_variant_id,v_warehouse_id,0,0,0,0,0,NULL
    );
  END LOOP;

  v_total := v_subtotal-v_discount_total+v_tax_total;
  UPDATE public.invoices
  SET subtotal=v_subtotal,discount_total=v_discount_total,tax_total=v_tax_total,
      total=v_total,updated_at=now()
  WHERE id=v_invoice_id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'id',v_invoice_id,'number',v_number,'kind',v_kind,'status','draft',
    'subtotal',v_subtotal,'discount_total',v_discount_total,
    'tax_total',v_tax_total,'total',v_total,'amount_paid',0
  );
END
$$;
REVOKE ALL ON FUNCTION private.save_invoice_draft(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.create_invoice_draft(p_company_id integer,p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_key text;
  v_status integer;
  v_body text;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;
  v_key := COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>128 THEN
    RAISE EXCEPTION 'A stable idempotency key is required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'invoice.create_draft',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys WHERE company_id=p_company_id AND key=v_key FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint <> 'invoice.create_draft'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN RETURN v_body::jsonb; END IF;
  v_result := private.save_invoice_draft(p_company_id,NULL,p_payload);
  UPDATE public.idempotency_keys SET response_status=201,response_body=v_result::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_result;
END
$$;
REVOKE ALL ON FUNCTION public.create_invoice_draft(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_invoice_draft(integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_invoice_draft(p_company_id integer,p_invoice_id integer,p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;
  RETURN private.save_invoice_draft(p_company_id,p_invoice_id,p_payload);
END
$$;
REVOKE ALL ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_invoice_draft(p_company_id integer,p_invoice_id integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'invoice:manage') THEN
    RAISE EXCEPTION 'Invoice management permission required' USING ERRCODE='42501';
  END IF;
  DELETE FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id AND status='draft'
    AND journal_entry_id IS NULL AND amount_paid=0;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  IF v_count=0 THEN
    RAISE EXCEPTION 'Invoice is not a deletable draft or is unavailable' USING ERRCODE='55000';
  END IF;
  RETURN jsonb_build_object('success',true,'id',p_invoice_id);
END
$$;
REVOKE ALL ON FUNCTION public.delete_invoice_draft(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_invoice_draft(integer,integer) TO authenticated;
