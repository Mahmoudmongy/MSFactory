-- Ensure the runtime-error log is present and visible to PostgREST after
-- the original table/function migration. This is intentionally check-only:
-- it never creates a duplicate table or relaxes RLS.
DO $$
BEGIN
  IF to_regclass('public.runtime_errors') IS NULL THEN
    RAISE EXCEPTION
      'public.runtime_errors is missing; apply 20261124235415_20261124120019_runtime_error_log.sql first';
  END IF;

  IF to_regprocedure(
    'public.log_runtime_error(integer,character varying,text,text,text,character varying,text,text,character varying,jsonb)'
  ) IS NULL THEN
    RAISE EXCEPTION
      'public.log_runtime_error is missing; apply the runtime-error log migration first';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE oid = 'public.runtime_errors'::regclass
      AND relrowsecurity
  ) THEN
    RAISE EXCEPTION 'RLS must remain enabled on public.runtime_errors';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'runtime_errors'
      AND policyname = 'runtime_errors_select_admin'
  ) THEN
    RAISE EXCEPTION 'The admin-only runtime error read policy is missing';
  END IF;
END
$$;

-- The error panel reads runtime_errors through PostgREST. Refresh the schema
-- cache explicitly after verifying the table, RPC, and admin-only RLS policy.
NOTIFY pgrst, 'reload schema';
