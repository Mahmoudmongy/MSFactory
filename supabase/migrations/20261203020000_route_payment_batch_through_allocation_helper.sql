-- Route the public payment-batch RPC through the allocation-aware private
-- implementation. The earlier public function still contained the pre-allocation
-- loop, so the new explicit/on-account allocation logic was otherwise unused.
CREATE OR REPLACE FUNCTION public.create_payment_batch(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT private.create_payment_batch_screen_internal(p_company_id,p_payload)
$function$;

REVOKE ALL ON FUNCTION public.create_payment_batch(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_payment_batch(integer,jsonb) TO authenticated;
