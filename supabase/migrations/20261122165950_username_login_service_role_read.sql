-- Allow the username-login Edge Function's service-role client to look up
-- the active profile and membership before exchanging credentials for a session.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT (id, auth_user_id, email, is_active, username) ON TABLE public.profiles TO service_role;
GRANT SELECT (id, user_id, is_active) ON TABLE public.memberships TO service_role;