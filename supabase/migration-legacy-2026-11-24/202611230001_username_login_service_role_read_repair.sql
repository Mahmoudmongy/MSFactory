-- The username-login-preview Edge Function reads identity and membership
-- metadata with the server-only service_role key. RLS bypass does not grant
-- SQL privileges, so grant only the SELECT access required by those lookups.
-- No access is granted to anon/authenticated and no RLS policy is changed.
GRANT SELECT ON TABLE
  public.profiles,
  public.companies,
  public.memberships,
  public.membership_permissions,
  public.employee_profiles
TO service_role;
