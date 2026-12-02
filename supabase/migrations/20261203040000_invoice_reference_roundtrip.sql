-- Persist the invoice reference that the legacy editor already sends and reads.
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS reference varchar(60) NOT NULL DEFAULT '';
UPDATE public.invoices SET reference='' WHERE reference IS NULL;
ALTER TABLE public.invoices ALTER COLUMN reference SET DEFAULT '';
ALTER TABLE public.invoices ALTER COLUMN reference SET NOT NULL;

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
  v_reference text := '';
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
  v_reference := left(COALESCE(p_payload->>'reference',''),60);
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
      kind,number,contact_id,issue_date,due_date,status,notes,reference,currency,
      subtotal,discount_total,tax_total,total,amount_paid,journal_entry_id,
      created_by_id,issued_at,company_id
    ) VALUES (
      v_kind,v_number,v_contact_id,v_issue_date,v_due_date,'draft',v_notes,v_reference,v_currency,
      0,0,0,0,0,NULL,v_profile_id,NULL,p_company_id
    ) RETURNING id INTO v_invoice_id;
  ELSE
    SELECT id,number,reference INTO v_invoice_id,v_number,v_reference
    FROM public.invoices
    WHERE id=p_invoice_id AND company_id=p_company_id
    FOR UPDATE;
    IF p_payload ? 'reference' THEN
      v_reference:=left(COALESCE(p_payload->>'reference',''),60);
    END IF;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invoice not found in this company' USING ERRCODE='P0002';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.invoices WHERE id=v_invoice_id AND status='draft') THEN
      RAISE EXCEPTION 'Only draft invoices can be edited' USING ERRCODE='55000';
    END IF;
    UPDATE public.invoices
    SET kind=v_kind,contact_id=v_contact_id,issue_date=v_issue_date,due_date=v_due_date,
        notes=v_notes,reference=v_reference,currency=v_currency,updated_at=now()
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
    'tax_total',v_tax_total,'total',v_total,'amount_paid',0,'reference',v_reference
  );
END
$$;

REVOKE ALL ON FUNCTION private.save_invoice_draft(integer,integer,jsonb)
  FROM PUBLIC,anon,authenticated;
