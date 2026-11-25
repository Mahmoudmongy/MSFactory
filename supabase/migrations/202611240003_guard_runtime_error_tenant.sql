-- Close a tenant-isolation gap in the SECURITY DEFINER runtime-error logger.
-- The browser may report errors only for the caller's active company. A NULL
-- company remains allowed for pre-company/auth bootstrap failures.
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
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_id bigint;
  v_profile_id integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Active profile required' USING ERRCODE = '42501';
  END IF;

  IF p_company_id IS NOT NULL
     AND NOT private.is_company_member(p_company_id) THEN
    RAISE EXCEPTION 'Active company membership required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.runtime_errors(
    company_id, profile_id, severity, message, message_ar, stack,
    screen, url, user_agent, app_version, context
  )
  VALUES (
    p_company_id,
    v_profile_id,
    COALESCE(NULLIF(p_severity, ''), 'error'),
    LEFT(COALESCE(p_message, ''), 4000),
    LEFT(COALESCE(p_message_ar, ''), 4000),
    LEFT(COALESCE(p_stack, ''), 8000),
    LEFT(COALESCE(p_screen, ''), 120),
    LEFT(COALESCE(p_url, ''), 1000),
    LEFT(COALESCE(p_user_agent, ''), 500),
    COALESCE(p_context, '{}'::jsonb)
  )
  ON CONFLICT (company_id, md5(message), screen) WHERE resolved_at IS NULL
  DO UPDATE SET
    occurrences = public.runtime_errors.occurrences + 1,
    last_seen = now(),
    stack = EXCLUDED.stack,
    user_agent = EXCLUDED.user_agent,
    app_version = EXCLUDED.app_version
  RETURNING id INTO v_id;

  RETURN v_id;
END
$function$;

REVOKE ALL ON FUNCTION public.log_runtime_error(
  integer, varchar, text, text, text, varchar, text, text, varchar, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_runtime_error(
  integer, varchar, text, text, text, varchar, text, text, varchar, jsonb
) TO authenticated;
