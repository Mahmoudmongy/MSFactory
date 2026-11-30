-- Reinstall the shared provenance helper in this forward migration as well.
-- The live migration ledger already contains 20261129220000, but the live catalog
-- was verified to be missing this function. A new migration must repair that drift.
CREATE OR REPLACE FUNCTION private.is_manager_imported_record(
  p_company_id integer,
  p_record_type text,
  p_record_id integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.manager_import_postings mip
      WHERE mip.company_id=p_company_id
        AND mip.record_type=p_record_type
        AND mip.record_id=p_record_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.import_mappings im
      WHERE im.company_id=p_company_id
        AND im.source='manager'
        AND im.entity=p_record_type
        AND im.local_id=p_record_id
    )
$function$;

REVOKE ALL ON FUNCTION private.is_manager_imported_record(integer,text,integer)
  FROM PUBLIC,anon,authenticated;

-- Enforce immutable Manager.io provenance on invoice, journal and work-order
-- reversal paths. UI read-only flags are not a security boundary: guards run
-- after authorization but before any internal accounting or stock mutation.
--
-- private.is_manager_imported_record is installed by
-- 20261129220000_protect_manager_payment_reversal.sql and covers both
-- manager_import_postings (current local-file importer) and import_mappings
-- (legacy Manager API importer).

-- Imported invoices are immutable historical documents. Guard draft RPCs
-- as well, so malformed/staged imported rows cannot be edited, deleted or
-- re-issued by bypassing the browser's read-only editor check.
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

  IF private.is_manager_imported_record(p_company_id,'invoice',p_invoice_id) THEN
    RAISE EXCEPTION 'Manager.io-imported invoices are protected from editing'
      USING ERRCODE='55000';
  END IF;

  v_payload:=COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind',v_new_kind);
  RETURN private.update_invoice_draft_screen_internal(p_company_id,p_invoice_id,v_payload);
END
$function$;

CREATE OR REPLACE FUNCTION public.delete_invoice_draft(
  p_company_id integer,
  p_invoice_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_kind text;
  v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind INTO v_kind
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;

  v_screen:=CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice screen write and separate delete permissions are required'
      USING ERRCODE='42501';
  END IF;

  IF private.is_manager_imported_record(p_company_id,'invoice',p_invoice_id) THEN
    RAISE EXCEPTION 'Manager.io-imported invoices are protected from deletion'
      USING ERRCODE='55000';
  END IF;

  RETURN private.delete_invoice_draft_screen_internal(p_company_id,p_invoice_id);
END
$function$;

CREATE OR REPLACE FUNCTION public.issue_invoice(
  p_company_id integer,
  p_invoice_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_kind text;
  v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind INTO v_kind
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;

  v_screen:=CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this invoice screen is required'
      USING ERRCODE='42501';
  END IF;

  IF private.is_manager_imported_record(p_company_id,'invoice',p_invoice_id) THEN
    RAISE EXCEPTION 'Manager.io-imported invoices cannot be issued again'
      USING ERRCODE='55000';
  END IF;

  RETURN private.issue_invoice_screen_internal(p_company_id,p_invoice_id);
END
$function$;

CREATE OR REPLACE FUNCTION public.void_invoice(
  p_company_id integer,
  p_invoice_id integer,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_journal_entry_id integer;
  v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind,journal_entry_id
    INTO v_kind,v_journal_entry_id
  FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002';
  END IF;

  v_screen := CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice screen write and separate delete permissions are required'
      USING ERRCODE='42501';
  END IF;

  IF private.is_manager_imported_record(p_company_id,'invoice',p_invoice_id)
     OR (
       v_journal_entry_id IS NOT NULL
       AND private.is_manager_imported_record(p_company_id,'journal',v_journal_entry_id)
     )
     OR EXISTS (
       SELECT 1
       FROM public.journal_entries je
       WHERE je.id=v_journal_entry_id
         AND je.company_id=p_company_id
         AND je.source_type='manager_import'
     ) THEN
    RAISE EXCEPTION 'Manager.io-imported invoices are protected from voiding'
      USING ERRCODE='55000';
  END IF;

  RETURN private.void_invoice_screen_internal(p_company_id,p_invoice_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.reverse_journal_entry(
  p_company_id integer,
  p_entry_id integer,
  p_entry_date date,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_source_type text;
  v_source_id integer;
  v_cash_only boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT source_type,source_id
    INTO v_source_type,v_source_id
  FROM public.journal_entries
  WHERE id=p_entry_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Journal entry not found' USING ERRCODE='P0002';
  END IF;

  v_cash_only:=private.journal_entry_is_cash_only(p_company_id,p_entry_id);
  IF NOT private.has_permission(p_company_id,'document:delete')
     OR NOT (
       private.has_screen_access(p_company_id,'je','write')
       OR (v_cash_only AND private.has_screen_access(p_company_id,'bank','write'))
     ) THEN
    RAISE EXCEPTION 'Journal or cash-transfer screen write permission and separate delete permission are required'
      USING ERRCODE='42501';
  END IF;

  IF v_source_type='manager_import'
     OR private.is_manager_imported_record(p_company_id,'journal',p_entry_id)
     OR (
       v_source_type IN ('invoice','invoice_reversal')
       AND private.is_manager_imported_record(p_company_id,'invoice',v_source_id)
     )
     OR (
       v_source_type='reversal'
       AND private.is_manager_imported_record(p_company_id,'journal',v_source_id)
     )
     OR EXISTS (
       SELECT 1
       FROM public.invoices i
       WHERE i.company_id=p_company_id
         AND i.journal_entry_id=p_entry_id
         AND private.is_manager_imported_record(p_company_id,'invoice',i.id)
     ) THEN
    RAISE EXCEPTION 'Manager.io-imported journal entries are protected from reversal'
      USING ERRCODE='55000';
  END IF;

  RETURN private.reverse_journal_entry_screen_internal(
    p_company_id,p_entry_id,p_entry_date,p_idempotency_key
  );
END
$$;

-- Imported work orders are historical records. Keep every mutating workflow
-- private and expose authorized wrappers with one provenance guard.
DO $migration$
BEGIN
  IF to_regprocedure('private.start_work_order_manager_atomic_internal(integer,integer)') IS NULL THEN
    IF to_regprocedure('public.start_work_order(integer,integer)') IS NULL THEN
      RAISE EXCEPTION 'Original start_work_order RPC is unavailable';
    END IF;
    ALTER FUNCTION public.start_work_order(integer,integer) SET SCHEMA private;
    ALTER FUNCTION private.start_work_order(integer,integer)
      RENAME TO start_work_order_manager_atomic_internal;
  END IF;

  IF to_regprocedure('private.complete_work_order_manager_atomic_internal(integer,integer,jsonb)') IS NULL THEN
    IF to_regprocedure('public.complete_work_order(integer,integer,jsonb)') IS NULL THEN
      RAISE EXCEPTION 'Original complete_work_order RPC is unavailable';
    END IF;
    ALTER FUNCTION public.complete_work_order(integer,integer,jsonb) SET SCHEMA private;
    ALTER FUNCTION private.complete_work_order(integer,integer,jsonb)
      RENAME TO complete_work_order_manager_atomic_internal;
  END IF;

  IF to_regprocedure('private.add_work_order_cost_manager_atomic_internal(integer,integer,jsonb)') IS NULL THEN
    IF to_regprocedure('public.add_work_order_cost(integer,integer,jsonb)') IS NULL THEN
      RAISE EXCEPTION 'Original add_work_order_cost RPC is unavailable';
    END IF;
    ALTER FUNCTION public.add_work_order_cost(integer,integer,jsonb) SET SCHEMA private;
    ALTER FUNCTION private.add_work_order_cost(integer,integer,jsonb)
      RENAME TO add_work_order_cost_manager_atomic_internal;
  END IF;

  IF to_regprocedure('private.cancel_work_order_manager_atomic_internal(integer,integer,text)') IS NULL THEN
    IF to_regprocedure('public.cancel_work_order(integer,integer,text)') IS NULL THEN
      RAISE EXCEPTION 'Original cancel_work_order RPC is unavailable';
    END IF;
    ALTER FUNCTION public.cancel_work_order(integer,integer,text) SET SCHEMA private;
    ALTER FUNCTION private.cancel_work_order(integer,integer,text)
      RENAME TO cancel_work_order_manager_atomic_internal;
  END IF;
END
$migration$;

REVOKE ALL ON FUNCTION private.start_work_order_manager_atomic_internal(integer,integer)
  FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.complete_work_order_manager_atomic_internal(integer,integer,jsonb)
  FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.add_work_order_cost_manager_atomic_internal(integer,integer,jsonb)
  FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.cancel_work_order_manager_atomic_internal(integer,integer,text)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.assert_manager_work_order_mutable(
  p_company_id integer,
  p_work_order_id integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_number text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT number INTO v_number
  FROM public.work_orders
  WHERE id=p_work_order_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Work order not found' USING ERRCODE='P0002';
  END IF;

  IF NOT private.has_permission(p_company_id,'production:manage')
     OR NOT private.has_screen_access(p_company_id,'prod','write') THEN
    RAISE EXCEPTION 'Production screen write permission is required'
      USING ERRCODE='42501';
  END IF;

  IF COALESCE(v_number,'') LIKE 'MGR-WO-%'
     OR private.is_manager_imported_record(p_company_id,'work_order',p_work_order_id) THEN
    RAISE EXCEPTION 'Manager.io-imported work orders are protected from modification'
      USING ERRCODE='55000';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION private.assert_manager_work_order_mutable(integer,integer)
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.start_work_order(
  p_company_id integer,
  p_work_order_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.start_work_order_manager_atomic_internal(p_company_id,p_work_order_id);
END
$$;

CREATE OR REPLACE FUNCTION public.complete_work_order(
  p_company_id integer,
  p_work_order_id integer,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.complete_work_order_manager_atomic_internal(p_company_id,p_work_order_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.add_work_order_cost(
  p_company_id integer,
  p_work_order_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.add_work_order_cost_manager_atomic_internal(p_company_id,p_work_order_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.cancel_work_order(
  p_company_id integer,
  p_work_order_id integer,
  p_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.assert_manager_work_order_mutable(p_company_id,p_work_order_id);
  RETURN private.cancel_work_order_manager_atomic_internal(p_company_id,p_work_order_id,p_reason);
END
$$;

REVOKE ALL ON FUNCTION public.start_work_order(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.complete_work_order(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.add_work_order_cost(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.cancel_work_order(integer,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_work_order(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_work_order(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_work_order_cost(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_work_order(integer,integer,text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.delete_invoice_draft(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.issue_invoice(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.void_invoice(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_invoice_draft(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_invoice(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_invoice(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) TO authenticated;
