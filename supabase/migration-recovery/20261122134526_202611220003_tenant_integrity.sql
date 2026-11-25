-- Tenant integrity hardening: inactive companies are inaccessible and tenant ownership is immutable.

CREATE OR REPLACE FUNCTION private.has_permission(p_company_id integer, p_permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(bool_or(
    CASE m.role
      WHEN 'owner' THEN TRUE WHEN 'admin' THEN TRUE
      WHEN 'accountant' THEN p_permission = ANY(ARRAY[
        'account:manage','contact:view','contact:manage','item:view','item:manage',
        'warehouse:manage','stock:view','stock:manage','production:view','production:manage',
        'invoice:view','invoice:manage','payment:view','payment:manage','journal:manage',
        'report:view','period:manage','audit:view'])
      WHEN 'sales' THEN p_permission = ANY(ARRAY[
        'contact:view','contact:manage','item:view','stock:view','invoice:view',
        'invoice:manage','payment:view','payment:manage','report:view'])
      WHEN 'storekeeper' THEN p_permission = ANY(ARRAY[
        'item:view','item:manage','warehouse:manage','stock:view','stock:manage',
        'production:view','production:manage','contact:view','report:view'])
      WHEN 'viewer' THEN p_permission = ANY(ARRAY[
        'contact:view','item:view','stock:view','production:view','invoice:view',
        'payment:view','report:view'])
      ELSE FALSE
    END
  ), FALSE)
  FROM public.memberships m
  JOIN public.companies c ON c.id=m.company_id AND c.is_active
  WHERE m.company_id=p_company_id
    AND m.user_id=private.current_profile_id()
    AND m.is_active
$$;

CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id integer)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.companies c ON c.id=m.company_id AND c.is_active
    WHERE m.company_id=p_company_id
      AND m.user_id=private.current_profile_id()
      AND m.is_active
  )
$$;

CREATE OR REPLACE FUNCTION private.validate_tenant_references()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME='accounts' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.accounts p WHERE p.id=NEW.parent_id AND p.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Account parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='contacts' THEN
    IF NEW.portal_user_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.portal_user_id AND m.company_id=NEW.company_id AND m.is_active
    ) THEN RAISE EXCEPTION 'Portal user must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='tax_codes' THEN
    IF NEW.account_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.accounts a WHERE a.id=NEW.account_id AND a.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Tax account must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='fiscal_periods' THEN
    IF NEW.closed_by_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.memberships m WHERE m.user_id=NEW.closed_by_id AND m.company_id=NEW.company_id AND m.is_active
    ) THEN RAISE EXCEPTION 'Period closer must be an active member of the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='item_groups' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.item_groups p WHERE p.id=NEW.parent_id AND p.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Item group parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='warehouses' THEN
    IF NEW.parent_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.warehouses w WHERE w.id=NEW.parent_id AND w.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Warehouse parent must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='items' THEN
    IF NEW.item_group_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.item_groups x WHERE x.id=NEW.item_group_id AND x.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Item group must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.base_unit_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.units_of_measure x WHERE x.id=NEW.base_unit_id AND x.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Unit must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.tax_code_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.tax_codes x WHERE x.id=NEW.tax_code_id AND x.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Tax code must belong to the same company' USING ERRCODE='23503'; END IF;
    IF NEW.default_warehouse_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.warehouses x WHERE x.id=NEW.default_warehouse_id AND x.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Default warehouse must belong to the same company' USING ERRCODE='23503'; END IF;
  ELSIF TG_TABLE_NAME='item_variants' THEN
    IF NOT EXISTS(
      SELECT 1 FROM public.items i WHERE i.id=NEW.item_id AND i.company_id=NEW.company_id
    ) THEN RAISE EXCEPTION 'Variant item must belong to the same company' USING ERRCODE='23503'; END IF;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.validate_tenant_references() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS trg_item_groups_tenant_refs ON public.item_groups;
CREATE TRIGGER trg_item_groups_tenant_refs
BEFORE INSERT OR UPDATE ON public.item_groups
FOR EACH ROW EXECUTE FUNCTION private.validate_tenant_references();

CREATE OR REPLACE FUNCTION private.prevent_company_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'A record cannot be moved between companies' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.prevent_company_id_change() FROM PUBLIC,anon,authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'accounts','company_settings','contacts','fiscal_periods','tax_codes',
    'item_groups','units_of_measure','warehouses','items','item_variants'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I','trg_'||t||'_company_immutable',t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE OF company_id ON public.%I FOR EACH ROW EXECUTE FUNCTION private.prevent_company_id_change()',
      'trg_'||t||'_company_immutable',t
    );
  END LOOP;
END
$$;
