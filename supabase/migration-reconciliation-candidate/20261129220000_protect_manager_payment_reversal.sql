-- Protect Manager.io-imported payments at the actual Supabase RPC boundary.
-- The legacy app uses this RPC directly; Python service guards alone are not
-- sufficient. A split voucher is protected as one document if any leg is
-- mapped to Manager.io.
-- The screen-permission migration may not be present in a recovered/live schema.
-- Preserve the original atomic reversal implementation as a private helper before
-- replacing the public RPC with the Manager.io-protecting wrapper below.
DO $migration$
BEGIN
  IF to_regprocedure('private.reverse_payment_screen_internal(integer,integer,jsonb)') IS NULL THEN
    IF to_regprocedure('private.reverse_payment(integer,integer,jsonb)') IS NOT NULL THEN
      ALTER FUNCTION private.reverse_payment(integer,integer,jsonb)
        RENAME TO reverse_payment_screen_internal;
    ELSIF to_regprocedure('public.reverse_payment(integer,integer,jsonb)') IS NOT NULL THEN
      ALTER FUNCTION public.reverse_payment(integer,integer,jsonb) SET SCHEMA private;
      ALTER FUNCTION private.reverse_payment(integer,integer,jsonb)
        RENAME TO reverse_payment_screen_internal;
    ELSE
      RAISE EXCEPTION 'Original atomic payment reversal RPC is unavailable';
    END IF;
  END IF;
END
$migration$;

-- One provenance check shared by payment, invoice and journal guards.
-- Current local-file imports are tracked in manager_import_postings; retain
-- import_mappings for the legacy Manager API importer.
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

CREATE OR REPLACE FUNCTION public.reverse_payment(
  p_company_id integer,
  p_payment_id integer,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_screen text;
  v_batch_key text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;

  SELECT kind,batch_key INTO v_kind,v_batch_key
  FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002';
  END IF;

  v_screen := CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Payment screen write and separate delete permissions are required'
      USING ERRCODE='42501';
  END IF;

  -- A split voucher is one document: serialize and protect every leg together.
  IF v_batch_key IS NOT NULL THEN
    PERFORM 1
    FROM public.payments
    WHERE company_id=p_company_id AND batch_key=v_batch_key
    ORDER BY id
    FOR UPDATE;
  END IF;

  -- Current local-file imports are linked through manager_import_postings and
  -- carry manager-import batch keys. Keep legacy API mappings protected too.
  IF (v_batch_key IS NOT NULL AND v_batch_key LIKE 'manager-import:%')
     OR EXISTS (
       SELECT 1
       FROM public.payments p
       WHERE p.company_id=p_company_id
         AND (
           p.id=p_payment_id
           OR (v_batch_key IS NOT NULL AND p.batch_key=v_batch_key)
         )
         AND private.is_manager_imported_record(p_company_id,'payment',p.id)
     ) THEN
    RAISE EXCEPTION 'Manager.io-imported payments are protected from reversal'
      USING ERRCODE='55000';
  END IF;

  RETURN private.reverse_payment_screen_internal(p_company_id,p_payment_id,p_payload);
END
$$;

REVOKE ALL ON FUNCTION public.reverse_payment(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment(integer,integer,jsonb) TO authenticated;
