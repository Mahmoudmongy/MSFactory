-- The stock_on_hand view is security_invoker=true and relies on base-table RLS.
-- Keep only the SELECT privilege required by authenticated application users.
REVOKE ALL ON TABLE public.stock_on_hand FROM PUBLIC, anon;
REVOKE REFERENCES, TRIGGER, TRUNCATE
  ON TABLE public.stock_on_hand FROM authenticated, service_role;
GRANT SELECT ON TABLE public.stock_on_hand TO authenticated;