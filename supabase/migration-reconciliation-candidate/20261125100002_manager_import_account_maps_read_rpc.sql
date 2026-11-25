-- Read Manager account mappings through a narrowly scoped RPC.
-- Direct table SELECT remains revoked from authenticated users; only an active
-- company owner/admin can retrieve mappings for a completed Manager import.
CREATE OR REPLACE FUNCTION public.get_manager_import_account_maps(p_job_id integer)
RETURNS TABLE(source_name text, account_id integer, account_class text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_profile_id integer;
  v_company_id integer;
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Active user profile required' USING ERRCODE = '42501';
  END IF;

  SELECT company_id INTO v_company_id
  FROM public.import_jobs
  WHERE id = p_job_id
    AND source = 'manager_local_file'
    AND status = 'completed';

  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Completed Manager import not found' USING ERRCODE = '42501';
  END IF;

  SELECT role INTO v_role
  FROM public.memberships
  WHERE company_id = v_company_id
    AND user_id = v_profile_id
    AND is_active = TRUE
  LIMIT 1;

  IF COALESCE(v_role, '') NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Manager account mappings are restricted to company owners and admins'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT m.source_name, m.account_id, m.account_class
  FROM public.manager_import_account_maps AS m
  WHERE m.company_id = v_company_id
    AND m.job_id = p_job_id
  ORDER BY m.source_name;
END;
$function$;

-- The browser now uses the guarded RPC; direct table reads are no longer needed.
REVOKE ALL ON public.manager_import_account_maps FROM anon, authenticated;
GRANT SELECT ON public.manager_import_account_maps TO service_role;

REVOKE ALL ON FUNCTION public.get_manager_import_account_maps(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_manager_import_account_maps(integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_account_maps(integer) TO authenticated, service_role;
