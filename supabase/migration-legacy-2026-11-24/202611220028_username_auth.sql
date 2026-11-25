-- Username-only sign-in while retaining Supabase Auth as the session authority.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username varchar(60) NOT NULL DEFAULT '';

UPDATE public.profiles p
SET username = COALESCE(
  (SELECT NULLIF(lower(btrim(ep.username)), '')
   FROM public.employee_profiles ep
   WHERE ep.profile_id = p.id AND ep.username <> ''
   ORDER BY ep.id
   LIMIT 1),
  lower(split_part(p.email, '@', 1))
)
WHERE p.username = '';

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS ck_profiles_username_format;
ALTER TABLE public.profiles
  ADD CONSTRAINT ck_profiles_username_format
  CHECK (username = '' OR username ~ '^[a-z0-9._-]{3,40}$');

CREATE UNIQUE INDEX IF NOT EXISTS uq_profiles_username
  ON public.profiles (lower(username))
  WHERE username <> '';

CREATE OR REPLACE FUNCTION private.sync_employee_username()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.profile_id IS NOT NULL AND NEW.username <> '' THEN
    UPDATE public.profiles
    SET username = lower(btrim(NEW.username)), updated_at = now()
    WHERE id = NEW.profile_id;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.sync_employee_username() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS employee_username_sync ON public.employee_profiles;
CREATE TRIGGER employee_username_sync
AFTER INSERT OR UPDATE OF username, profile_id ON public.employee_profiles
FOR EACH ROW EXECUTE FUNCTION private.sync_employee_username();

UPDATE public.profiles p
SET username = lower(btrim(ep.username)), updated_at = now()
FROM public.employee_profiles ep
WHERE ep.profile_id = p.id AND ep.username <> '';
