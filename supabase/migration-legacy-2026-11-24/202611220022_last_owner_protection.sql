-- Keep at least one active owner per company, including under concurrent
-- owner demotions/deactivations. The company row is the serialization lock.
CREATE OR REPLACE FUNCTION private.guard_last_active_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company_id integer;
  v_remaining integer;
BEGIN
  IF TG_OP='DELETE' THEN
    v_company_id := OLD.company_id;
  ELSE
    v_company_id := OLD.company_id;
  END IF;

  IF OLD.role='owner' AND OLD.is_active AND (
       TG_OP='DELETE'
       OR NEW.role IS DISTINCT FROM 'owner'
       OR NEW.is_active IS DISTINCT FROM TRUE
     ) THEN
    PERFORM 1 FROM public.companies WHERE id=v_company_id FOR UPDATE;
    SELECT count(*) INTO v_remaining
    FROM public.memberships
    WHERE company_id=v_company_id AND role='owner' AND is_active
      AND id<>OLD.id;
    IF v_remaining=0 THEN
      RAISE EXCEPTION 'A company must retain at least one active owner'
        USING ERRCODE='23514';
    END IF;
  END IF;

  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_guard_last_active_owner ON public.memberships;
CREATE TRIGGER trg_guard_last_active_owner
BEFORE UPDATE OF role,is_active OR DELETE ON public.memberships
FOR EACH ROW EXECUTE FUNCTION private.guard_last_active_owner();
