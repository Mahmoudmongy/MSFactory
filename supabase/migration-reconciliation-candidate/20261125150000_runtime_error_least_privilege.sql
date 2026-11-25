-- Runtime errors are written only through the membership-checked SECURITY
-- DEFINER logger. The admin panel may only mark a row resolved; it cannot
-- rewrite the captured message, stack, tenant, or author.
REVOKE INSERT, UPDATE ON TABLE public.runtime_errors FROM authenticated;
GRANT UPDATE (resolved_at, resolved_note)
  ON TABLE public.runtime_errors TO authenticated;

NOTIFY pgrst, 'reload schema';
