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

  IF v_kind NOT IN ('receive','spend')
     OR NOT private.has_permission(p_company_id,'payment:manage')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Payment screen write and separate delete permissions are required'
      USING ERRCODE='42501';
  END IF;

  -- Lock every leg after authorization and protect the voucher as one unit.
  IF v_batch_key IS NOT NULL THEN
    PERFORM 1
    FROM public.payments
    WHERE company_id=p_company_id AND batch_key=v_batch_key
    ORDER BY id
    FOR UPDATE;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.import_mappings im
    JOIN public.payments p
      ON p.id=im.local_id AND p.company_id=im.company_id
    WHERE im.company_id=p_company_id
      AND im.source='manager'
      AND im.entity='payment'
      AND (
        (v_batch_key IS NULL AND p.id=p_payment_id)
        OR (v_batch_key IS NOT NULL AND p.batch_key=v_batch_key)
      )
  ) THEN
    RAISE EXCEPTION 'Manager.io-imported payments are protected from reversal'
      USING ERRCODE='55000';
  END IF;

  RETURN private.reverse_payment_screen_internal(p_company_id,p_payment_id,p_payload);
END
$$;

REVOKE ALL ON FUNCTION public.reverse_payment(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment(integer,integer,jsonb) TO authenticated;
