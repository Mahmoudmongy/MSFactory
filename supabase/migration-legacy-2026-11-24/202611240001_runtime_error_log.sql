-- Runtime error log.
--
-- The app surfaces failures as a toast, and the toast disappears. Nothing kept
-- a record, so a bug that only showed up on one phone at one moment could not
-- be reproduced or even seen afterwards. This table keeps every client-side
-- failure so the owner can review them and fix them in batches.
--
-- Only the owner and admins read the log; any signed-in member may append to
-- it, because the error happens on their device.
CREATE TABLE public.runtime_errors (
  id bigserial PRIMARY KEY,
  company_id integer REFERENCES public.companies(id) ON DELETE CASCADE,
  profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  severity varchar(16) NOT NULL DEFAULT 'error',
  message text NOT NULL,
  message_ar text NOT NULL DEFAULT '',
  stack text NOT NULL DEFAULT '',
  screen varchar(120) NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  app_version varchar(40) NOT NULL DEFAULT '',
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurrences integer NOT NULL DEFAULT 1,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_note text NOT NULL DEFAULT '',
  CONSTRAINT runtime_errors_severity_allowed
    CHECK (severity IN ('error','warning','info'))
);

-- A repeated failure must not create a new row every time: the same message on
-- the same screen is one problem, counted.
CREATE UNIQUE INDEX uq_runtime_errors_fingerprint
  ON public.runtime_errors(company_id, md5(message), screen)
  WHERE resolved_at IS NULL;
CREATE INDEX ix_runtime_errors_open
  ON public.runtime_errors(company_id, last_seen DESC)
  WHERE resolved_at IS NULL;

ALTER TABLE public.runtime_errors ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.runtime_errors TO authenticated;

CREATE POLICY runtime_errors_insert_member ON public.runtime_errors
  FOR INSERT TO authenticated
  WITH CHECK (
    company_id IS NULL OR EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.company_id = runtime_errors.company_id
        AND m.user_id = private.current_profile_id()
        AND m.is_active
    )
  );

CREATE POLICY runtime_errors_select_admin ON public.runtime_errors
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.company_id = runtime_errors.company_id
        AND m.user_id = private.current_profile_id()
        AND m.is_active
        AND m.role IN ('owner','admin')
    )
  );

CREATE POLICY runtime_errors_update_admin ON public.runtime_errors
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.company_id = runtime_errors.company_id
        AND m.user_id = private.current_profile_id()
        AND m.is_active
        AND m.role IN ('owner','admin')
    )
  );

-- Record a failure, or bump the counter when it is already open. SECURITY
-- DEFINER so a member without read rights can still report.
CREATE OR REPLACE FUNCTION public.log_runtime_error(
  p_company_id integer,
  p_severity varchar,
  p_message text,
  p_message_ar text DEFAULT '',
  p_stack text DEFAULT '',
  p_screen varchar DEFAULT '',
  p_url text DEFAULT '',
  p_user_agent text DEFAULT '',
  p_app_version varchar DEFAULT '',
  p_context jsonb DEFAULT '{}'::jsonb
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $runtime_error$
DECLARE
  v_id bigint;
  v_profile_id integer;
  v_severity text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Active user profile required' USING ERRCODE = '42501';
  END IF;

  IF p_company_id IS NOT NULL AND NOT private.is_company_member(p_company_id) THEN
    RAISE EXCEPTION 'Active company membership required' USING ERRCODE = '42501';
  END IF;

  IF NULLIF(btrim(p_message), '') IS NULL THEN
    RAISE EXCEPTION 'Error message is required' USING ERRCODE = '22023';
  END IF;

  v_severity := COALESCE(NULLIF(p_severity, ''), 'error');
  IF v_severity NOT IN ('error', 'warning', 'info') THEN
    RAISE EXCEPTION 'Invalid runtime error severity' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.runtime_errors(
    company_id, profile_id, severity, message, message_ar, stack,
    screen, url, user_agent, app_version, context)
  VALUES (
    p_company_id, v_profile_id, v_severity,
    LEFT(p_message, 4000), LEFT(p_message_ar, 4000), LEFT(p_stack, 8000),
    LEFT(p_screen, 120), LEFT(p_url, 1000), LEFT(p_user_agent, 500),
    LEFT(p_app_version, 40), COALESCE(p_context, '{}'::jsonb))
  ON CONFLICT (company_id, md5(message), screen) WHERE resolved_at IS NULL
  DO UPDATE SET
    occurrences = public.runtime_errors.occurrences + 1,
    last_seen = now(),
    stack = EXCLUDED.stack,
    user_agent = EXCLUDED.user_agent,
    app_version = EXCLUDED.app_version
  RETURNING id INTO v_id;
  RETURN v_id;
END $runtime_error$;

REVOKE ALL ON FUNCTION public.log_runtime_error(
  integer, varchar, text, text, text, varchar, text, text, varchar, jsonb
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_runtime_error(
  integer, varchar, text, text, text, varchar, text, text, varchar, jsonb
) FROM anon;
GRANT EXECUTE ON FUNCTION public.log_runtime_error(
  integer, varchar, text, text, text, varchar, text, text, varchar, jsonb
) TO authenticated, service_role;
