-- Recheck both source and replacement payment-screen permissions on cached edits.
-- Bind successful idempotency responses to the original payment ID. Older
-- responses without original_kind resolve it from the retained original row.
CREATE OR REPLACE FUNCTION public.update_payment_batch(
  p_company_id integer,
  p_payment_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_original_kind text;
  v_screen text;
  v_original_screen text;
  v_endpoint text;
  v_key text;
  v_status integer;
  v_body text;
  v_cached jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  IF NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;
  v_key:=COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable payment-edit idempotency key is required' USING ERRCODE='22023';
  END IF;

  -- Serialize retries before looking up the original payment row: a successful
  -- edit replaces that row set, so a retry must replay even after old IDs vanish.
  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.batch.update',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT endpoint,response_status,response_body
    INTO v_endpoint,v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF v_endpoint<>'payment.batch.update' THEN
    RAISE EXCEPTION 'Payment edit idempotency key is already used by another operation'
      USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    v_cached:=v_body::jsonb;
    v_kind:=v_cached->>'kind';
    v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;

    IF v_cached ? 'original_payment_id'
       AND (v_cached->>'original_payment_id')::integer<>p_payment_id THEN
      RAISE EXCEPTION 'Payment edit idempotency key is already bound to another source payment'
        USING ERRCODE='23505';
    END IF;

    -- Replays must retain the source-screen authorization as well as the
    -- replacement-screen authorization. Older cached responses predate
    -- original_kind, so resolve it from the immutable original payment row.
    v_original_kind:=v_cached->>'original_kind';
    IF v_original_kind IS NULL THEN
      SELECT kind INTO v_original_kind
      FROM public.payments
      WHERE id=p_payment_id AND company_id=p_company_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Original payment is unavailable for retry authorization'
          USING ERRCODE='42501';
      END IF;
    END IF;
    v_original_screen:=CASE v_original_kind
      WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;

    IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write')
       OR v_original_screen IS NULL
       OR NOT private.has_screen_access(p_company_id,v_original_screen,'write') THEN
      RAISE EXCEPTION 'Write permission for both original and replacement payment screens is required'
        USING ERRCODE='42501';
    END IF;
    RETURN v_cached;
  END IF;

  SELECT kind INTO v_kind
  FROM public.payments
  WHERE id=p_payment_id AND company_id=p_company_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002';
  END IF;
  v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Payment screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.update_payment_batch_screen_internal(p_company_id,p_payment_id,p_payload);
END
$$;

REVOKE ALL ON FUNCTION public.update_payment_batch(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_payment_batch(integer,integer,jsonb) TO authenticated;
