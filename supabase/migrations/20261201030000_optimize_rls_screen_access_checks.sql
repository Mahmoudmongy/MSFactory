-- Avoid invoking has_screen_access once per candidate screen on every row.
-- The previous implementation expanded p_screens and called the full membership,
-- profile and permission lookup separately for each screen. During a measured
-- authenticated Production bootstrap this caused 321k shared-buffer hits and
-- 15.4s execution time for a 2.25MB payload. Resolve membership once, preserve
-- custom screen_access and legacy-role behavior, and short-circuit owner/admin.
CREATE OR REPLACE FUNCTION private.has_any_screen_access(
  p_company_id integer,
  p_screens text[],
  p_mode text DEFAULT 'read'
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE((
    SELECT CASE
      WHEN m.role IN ('owner','admin') THEN TRUE
      WHEN jsonb_typeof(ep.permissions->'screen_access')='object' THEN EXISTS (
        SELECT 1
        FROM unnest(COALESCE(p_screens,ARRAY[]::text[])) AS s(screen)
        WHERE CASE p_mode
          WHEN 'read' THEN COALESCE(ep.permissions->'screen_access'->>s.screen,'none') IN ('read','write')
          WHEN 'write' THEN COALESCE(ep.permissions->'screen_access'->>s.screen,'none')='write'
          ELSE FALSE
        END
      )
      ELSE EXISTS (
        SELECT 1
        FROM unnest(COALESCE(p_screens,ARRAY[]::text[])) AS s(screen)
        WHERE private.has_screen_access(p_company_id,s.screen,p_mode)
      )
    END
    FROM public.memberships AS m
    JOIN public.companies AS c ON c.id=m.company_id AND c.is_active
    LEFT JOIN public.employee_profiles AS ep
      ON ep.company_id=m.company_id AND ep.profile_id=m.user_id
    WHERE m.company_id=p_company_id
      AND m.user_id=private.current_profile_id()
      AND m.is_active
      AND COALESCE(ep.is_active,TRUE)
    LIMIT 1
  ),FALSE)
$function$;

REVOKE ALL ON FUNCTION private.has_any_screen_access(integer,text[],text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.has_any_screen_access(integer,text[],text) TO authenticated;
