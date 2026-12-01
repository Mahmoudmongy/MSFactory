-- Consolidate authenticated SELECT access into one permissive policy per table.
-- The previous FOR ALL manage policies also applied to SELECT, overlapping with
-- read policies. Split their write commands first so read access is not widened
-- into INSERT/UPDATE/DELETE, then combine the original SELECT predicates with OR.
-- Existing restrictive DELETE policies and all table grants remain unchanged.

-- company_settings
DROP POLICY company_settings_manage ON public.company_settings;
CREATE POLICY company_settings_insert_manage ON public.company_settings
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'settings:manage'));
CREATE POLICY company_settings_update_manage ON public.company_settings
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'settings:manage'))
  WITH CHECK (private.has_permission(company_id,'settings:manage'));
CREATE POLICY company_settings_delete_manage ON public.company_settings
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'settings:manage'));
DROP POLICY company_settings_read ON public.company_settings;
CREATE POLICY company_settings_read ON public.company_settings
  FOR SELECT TO authenticated
  USING (
    private.is_company_member(company_id)
    OR private.has_permission(company_id,'settings:manage')
  );

-- employee_profiles: the existing read policy already includes user:manage.
DROP POLICY employee_profiles_manage ON public.employee_profiles;
CREATE POLICY employee_profiles_insert_manage ON public.employee_profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'user:manage'));
CREATE POLICY employee_profiles_update_manage ON public.employee_profiles
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'user:manage'))
  WITH CHECK (private.has_permission(company_id,'user:manage'));
CREATE POLICY employee_profiles_delete_manage ON public.employee_profiles
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'user:manage'));

-- fiscal_periods
DROP POLICY fiscal_periods_manage ON public.fiscal_periods;
CREATE POLICY fiscal_periods_insert_manage ON public.fiscal_periods
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'period:manage'));
CREATE POLICY fiscal_periods_update_manage ON public.fiscal_periods
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'period:manage'))
  WITH CHECK (private.has_permission(company_id,'period:manage'));
CREATE POLICY fiscal_periods_delete_manage ON public.fiscal_periods
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'period:manage'));
DROP POLICY fiscal_periods_read ON public.fiscal_periods;
CREATE POLICY fiscal_periods_read ON public.fiscal_periods
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['je','rep','statements','tl','ai','set']::text[],'read')
    OR private.has_permission(company_id,'period:manage')
  );

-- import_jobs had two SELECT-only policies.
DROP POLICY import_jobs_read ON public.import_jobs;
DROP POLICY manager_import_jobs_read ON public.import_jobs;
CREATE POLICY import_jobs_read ON public.import_jobs
  FOR SELECT TO authenticated
  USING (
    private.has_permission(company_id,'account:manage')
    OR private.has_permission(company_id,'settings:manage')
  );

-- item_groups
DROP POLICY item_groups_manage ON public.item_groups;
CREATE POLICY item_groups_insert_manage ON public.item_groups
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY item_groups_update_manage ON public.item_groups
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'item:manage'))
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY item_groups_delete_manage ON public.item_groups
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'item:manage'));
DROP POLICY item_groups_read ON public.item_groups;
CREATE POLICY item_groups_read ON public.item_groups
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl']::text[],'read')
    OR private.has_permission(company_id,'item:manage')
  );

-- item_variants
DROP POLICY item_variants_manage ON public.item_variants;
CREATE POLICY item_variants_insert_manage ON public.item_variants
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY item_variants_update_manage ON public.item_variants
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'item:manage'))
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY item_variants_delete_manage ON public.item_variants
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'item:manage'));
DROP POLICY item_variants_read ON public.item_variants;
CREATE POLICY item_variants_read ON public.item_variants
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl']::text[],'read')
    OR private.has_permission(company_id,'item:manage')
  );

-- items
DROP POLICY items_manage ON public.items;
CREATE POLICY items_insert_manage ON public.items
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY items_update_manage ON public.items
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'item:manage'))
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY items_delete_manage ON public.items
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'item:manage'));
DROP POLICY items_read ON public.items;
CREATE POLICY items_read ON public.items
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl']::text[],'read')
    OR private.has_permission(company_id,'item:manage')
  );

-- profiles: merge the two independent SELECT predicates without changing either.
DROP POLICY profiles_read ON public.profiles;
DROP POLICY profiles_read_employee_screen ON public.profiles;
CREATE POLICY profiles_read ON public.profiles
  FOR SELECT TO authenticated
  USING (
    private.can_view_profile(id)
    OR EXISTS (
      SELECT 1
      FROM public.memberships AS target
      WHERE target.user_id=profiles.id
        AND target.is_active
        AND private.has_screen_access(target.company_id,'emp','read')
    )
  );

-- tax_codes
DROP POLICY tax_codes_manage ON public.tax_codes;
CREATE POLICY tax_codes_insert_manage ON public.tax_codes
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'account:manage'));
CREATE POLICY tax_codes_update_manage ON public.tax_codes
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'account:manage'))
  WITH CHECK (private.has_permission(company_id,'account:manage'));
CREATE POLICY tax_codes_delete_manage ON public.tax_codes
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'account:manage'));
DROP POLICY tax_codes_read ON public.tax_codes;
CREATE POLICY tax_codes_read ON public.tax_codes
  FOR SELECT TO authenticated
  USING (
    private.has_permission(company_id,'invoice:view')
    OR private.has_permission(company_id,'account:manage')
  );

-- units_of_measure
DROP POLICY units_of_measure_manage ON public.units_of_measure;
CREATE POLICY units_of_measure_insert_manage ON public.units_of_measure
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY units_of_measure_update_manage ON public.units_of_measure
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'item:manage'))
  WITH CHECK (private.has_permission(company_id,'item:manage'));
CREATE POLICY units_of_measure_delete_manage ON public.units_of_measure
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'item:manage'));
DROP POLICY units_of_measure_read ON public.units_of_measure;
CREATE POLICY units_of_measure_read ON public.units_of_measure
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl']::text[],'read')
    OR private.has_permission(company_id,'item:manage')
  );

-- warehouses
DROP POLICY warehouses_manage ON public.warehouses;
CREATE POLICY warehouses_insert_manage ON public.warehouses
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission(company_id,'warehouse:manage'));
CREATE POLICY warehouses_update_manage ON public.warehouses
  FOR UPDATE TO authenticated
  USING (private.has_permission(company_id,'warehouse:manage'))
  WITH CHECK (private.has_permission(company_id,'warehouse:manage'));
CREATE POLICY warehouses_delete_manage ON public.warehouses
  FOR DELETE TO authenticated
  USING (private.has_permission(company_id,'warehouse:manage'));
DROP POLICY warehouses_read ON public.warehouses;
CREATE POLICY warehouses_read ON public.warehouses
  FOR SELECT TO authenticated
  USING (
    private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl']::text[],'read')
    OR private.has_permission(company_id,'warehouse:manage')
  );
