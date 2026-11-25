-- Backend enforcement for the per-screen read/write map saved by the employee editor.
-- Existing legacy roles without screen_access keep their prior permission behavior.
-- Custom employees with a screen_access object are authorized from that exact map.

CREATE OR REPLACE FUNCTION private.has_screen_access(
  p_company_id integer,
  p_screen text,
  p_mode text DEFAULT 'read'
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE((
    SELECT CASE
      WHEN m.role IN ('owner','admin') THEN TRUE
      WHEN jsonb_typeof(ep.permissions->'screen_access')='object' THEN
        CASE p_mode
          WHEN 'read' THEN COALESCE(ep.permissions->'screen_access'->>p_screen,'none') IN ('read','write')
          WHEN 'write' THEN COALESCE(ep.permissions->'screen_access'->>p_screen,'none')='write'
          ELSE FALSE
        END
      ELSE
        CASE p_screen
          WHEN 'home' THEN p_mode='read' AND private.has_permission(p_company_id,'report:view')
          WHEN 'bank' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'report:view') ELSE private.has_permission(p_company_id,'account:manage') END
          WHEN 'rc' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'payment:view') ELSE private.has_permission(p_company_id,'payment:manage') END
          WHEN 'py' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'payment:view') ELSE private.has_permission(p_company_id,'payment:manage') END
          WHEN 'cust' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'customer:view') OR private.has_permission(p_company_id,'contact:view') ELSE private.has_permission(p_company_id,'customer:manage') OR private.has_permission(p_company_id,'contact:manage') END
          WHEN 'supp' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'supplier:view') OR private.has_permission(p_company_id,'contact:view') ELSE private.has_permission(p_company_id,'supplier:manage') OR private.has_permission(p_company_id,'contact:manage') END
          WHEN 'sale' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'invoice:view') ELSE private.has_permission(p_company_id,'invoice:manage') END
          WHEN 'sret' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'invoice:view') ELSE private.has_permission(p_company_id,'invoice:manage') END
          WHEN 'pur' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'invoice:view') ELSE private.has_permission(p_company_id,'invoice:manage') END
          WHEN 'pret' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'invoice:view') ELSE private.has_permission(p_company_id,'invoice:manage') END
          WHEN 'stock' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'item:view') OR private.has_permission(p_company_id,'stock:view') ELSE private.has_permission(p_company_id,'item:manage') OR private.has_permission(p_company_id,'stock:manage') END
          WHEN 'prod' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'production:view') ELSE private.has_permission(p_company_id,'production:manage') END
          WHEN 'coa' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'report:view') ELSE private.has_permission(p_company_id,'account:manage') END
          WHEN 'je' THEN CASE p_mode WHEN 'read' THEN private.has_permission(p_company_id,'report:view') ELSE private.has_permission(p_company_id,'journal:manage') END
          WHEN 'tl' THEN p_mode='read' AND private.has_permission(p_company_id,'report:view')
          WHEN 'rep' THEN p_mode='read' AND private.has_permission(p_company_id,'report:view')
          WHEN 'statements' THEN p_mode='read' AND private.has_permission(p_company_id,'report:view')
          WHEN 'ai' THEN p_mode='read' AND private.has_permission(p_company_id,'report:view')
          WHEN 'set' THEN CASE p_mode WHEN 'read' THEN private.is_company_member(p_company_id) ELSE private.has_permission(p_company_id,'settings:manage') END
          WHEN 'emp' THEN private.has_permission(p_company_id,'user:manage')
          ELSE FALSE
        END
    END
    FROM public.memberships m
    JOIN public.companies c ON c.id=m.company_id AND c.is_active
    LEFT JOIN public.employee_profiles ep
      ON ep.company_id=m.company_id AND ep.profile_id=m.user_id
    WHERE m.company_id=p_company_id
      AND m.user_id=private.current_profile_id()
      AND m.is_active
      AND COALESCE(ep.is_active,TRUE)
    LIMIT 1
  ),FALSE)
$$;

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
AS $$
  SELECT COALESCE(bool_or(private.has_screen_access(p_company_id,s.screen,p_mode)),FALSE)
  FROM unnest(COALESCE(p_screens,ARRAY[]::text[])) AS s(screen)
$$;

REVOKE ALL ON FUNCTION private.has_screen_access(integer,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.has_any_screen_access(integer,text[],text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.has_screen_access(integer,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_any_screen_access(integer,text[],text) TO authenticated;

-- Keep membership_permissions in sync with each individual screen. This also
-- protects profile edits that update permissions before the follow-up RPC runs.
CREATE OR REPLACE FUNCTION private.sync_employee_screen_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$ 
DECLARE
  v_access jsonb;
  v_screen text;
  v_membership_id integer;
  v_role text;
  v_grants text[] := ARRAY[]::text[];
  v_edit boolean;
  v_invoices boolean;
  v_inventory boolean;
  v_customers boolean;
  v_suppliers boolean;
  v_production boolean;
  v_reports boolean;
  v_settings boolean;
  v_has_legacy_groups boolean;
  v_legacy_delete boolean;
  v_invoice_read boolean;
  v_invoice_write boolean;
  v_payment_read boolean;
  v_payment_write boolean;
  v_customer_read boolean;
  v_customer_write boolean;
  v_supplier_read boolean;
  v_supplier_write boolean;
  v_stock_read boolean;
  v_stock_write boolean;
  v_production_read boolean;
  v_production_write boolean;
  v_report_read boolean;
  v_account_write boolean;
  v_journal_write boolean;
  v_settings_write boolean;
  v_user_write boolean;
  v_any_write boolean;
  v_delete boolean;
BEGIN
  IF NEW.profile_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT m.id,m.role INTO v_membership_id,v_role
  FROM public.memberships m
  WHERE m.company_id=NEW.company_id AND m.user_id=NEW.profile_id AND m.is_active
  FOR UPDATE;

  v_access:=NEW.permissions->'screen_access';
  IF jsonb_typeof(v_access) IS DISTINCT FROM 'object' THEN
    v_has_legacy_groups :=
      NEW.permissions ? 'invoices' OR NEW.permissions ? 'inventory'
      OR NEW.permissions ? 'customers' OR NEW.permissions ? 'suppliers'
      OR NEW.permissions ? 'production' OR NEW.permissions ? 'reports'
      OR NEW.permissions ? 'settings';

    IF jsonb_typeof(NEW.permissions->'selected')='array' THEN
      -- Preserve the selected screen list from the prior employee editor.
      v_edit:=COALESCE((NEW.permissions->>'edit')::boolean,FALSE);
      v_legacy_delete:=COALESCE((NEW.permissions->>'delete')::boolean,FALSE)
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(NEW.permissions->'selected') x(screen)
          WHERE x.screen='del'
        );
      v_access:='{}'::jsonb;
      FOR v_screen IN
        SELECT x.screen FROM jsonb_array_elements_text(NEW.permissions->'selected') x(screen)
        WHERE x.screen=ANY(ARRAY[
          'home','bank','rc','py','cust','supp','sale','sret','pur','pret',
          'stock','prod','coa','je','tl','emp','rep','statements','ai','set'
        ])
      LOOP
        v_access:=v_access||jsonb_build_object(v_screen,CASE WHEN v_edit THEN 'write' ELSE 'read' END);
      END LOOP;
      NEW.permissions:=COALESCE(NEW.permissions,'{}'::jsonb)||jsonb_build_object('delete',v_legacy_delete);
    ELSIF v_has_legacy_groups THEN
      v_edit:=COALESCE((NEW.permissions->>'edit')::boolean,FALSE);
      v_invoices:=COALESCE((NEW.permissions->>'invoices')::boolean,FALSE);
      v_inventory:=COALESCE((NEW.permissions->>'inventory')::boolean,FALSE);
      v_customers:=COALESCE((NEW.permissions->>'customers')::boolean,FALSE);
      v_suppliers:=COALESCE((NEW.permissions->>'suppliers')::boolean,FALSE);
      v_production:=COALESCE((NEW.permissions->>'production')::boolean,FALSE);
      v_reports:=COALESCE((NEW.permissions->>'reports')::boolean,FALSE);
      v_settings:=COALESCE((NEW.permissions->>'settings')::boolean,FALSE);
      v_legacy_delete:=COALESCE((NEW.permissions->>'delete')::boolean,FALSE);
      v_access:=jsonb_build_object(
        'home',CASE WHEN v_reports THEN 'read' ELSE 'none' END,
        'bank',CASE WHEN v_settings THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'rc',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'py',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'cust',CASE WHEN v_customers THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'supp',CASE WHEN v_suppliers THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'sale',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'sret',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'pur',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'pret',CASE WHEN v_invoices THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'stock',CASE WHEN v_inventory THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'prod',CASE WHEN v_production THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'coa',CASE WHEN v_settings THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'je',CASE WHEN v_settings THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END,
        'tl',CASE WHEN v_reports THEN 'read' ELSE 'none' END,
        'emp','none',
        'rep',CASE WHEN v_reports THEN 'read' ELSE 'none' END,
        'statements',CASE WHEN v_reports THEN 'read' ELSE 'none' END,
        'ai',CASE WHEN v_reports THEN 'read' ELSE 'none' END,
        'set',CASE WHEN v_settings THEN CASE WHEN v_edit THEN 'write' ELSE 'read' END ELSE 'none' END
      );
    ELSE
      -- If a profile predates the JSON permission document, reconstruct its
      -- screen map from the already-authorized membership permission rows.
      SELECT
        COALESCE(bool_or(mp.permission='invoice:view' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='invoice:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='payment:view' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='payment:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('customer:view','contact:view') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('customer:manage','contact:manage') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('supplier:view','contact:view') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('supplier:manage','contact:manage') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('item:view','stock:view') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('item:manage','stock:manage') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='production:view' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='production:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='report:view' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='account:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='journal:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission IN ('settings:manage','period:manage') AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='user:manage' AND mp.is_allowed),FALSE),
        COALESCE(bool_or(mp.permission='document:delete' AND mp.is_allowed),FALSE)
      INTO
        v_invoice_read,v_invoice_write,v_payment_read,v_payment_write,
        v_customer_read,v_customer_write,v_supplier_read,v_supplier_write,
        v_stock_read,v_stock_write,v_production_read,v_production_write,
        v_report_read,v_account_write,v_journal_write,v_settings_write,
        v_user_write,v_legacy_delete
      FROM public.membership_permissions mp
      WHERE mp.membership_id=v_membership_id AND mp.company_id=NEW.company_id;

      v_access:=jsonb_build_object(
        'home',CASE WHEN v_report_read THEN 'read' ELSE 'none' END,
        'bank',CASE WHEN v_account_write THEN 'write' ELSE 'none' END,
        'rc',CASE WHEN v_payment_write THEN 'write' WHEN v_payment_read THEN 'read' ELSE 'none' END,
        'py',CASE WHEN v_payment_write THEN 'write' WHEN v_payment_read THEN 'read' ELSE 'none' END,
        'cust',CASE WHEN v_customer_write THEN 'write' WHEN v_customer_read THEN 'read' ELSE 'none' END,
        'supp',CASE WHEN v_supplier_write THEN 'write' WHEN v_supplier_read THEN 'read' ELSE 'none' END,
        'sale',CASE WHEN v_invoice_write THEN 'write' WHEN v_invoice_read THEN 'read' ELSE 'none' END,
        'sret',CASE WHEN v_invoice_write THEN 'write' WHEN v_invoice_read THEN 'read' ELSE 'none' END,
        'pur',CASE WHEN v_invoice_write THEN 'write' WHEN v_invoice_read THEN 'read' ELSE 'none' END,
        'pret',CASE WHEN v_invoice_write THEN 'write' WHEN v_invoice_read THEN 'read' ELSE 'none' END,
        'stock',CASE WHEN v_stock_write THEN 'write' WHEN v_stock_read THEN 'read' ELSE 'none' END,
        'prod',CASE WHEN v_production_write THEN 'write' WHEN v_production_read THEN 'read' ELSE 'none' END,
        'coa',CASE WHEN v_account_write THEN 'write' ELSE 'none' END,
        'je',CASE WHEN v_journal_write THEN 'write' ELSE 'none' END,
        'tl',CASE WHEN v_report_read THEN 'read' ELSE 'none' END,
        'emp',CASE WHEN v_user_write THEN 'write' ELSE 'none' END,
        'rep',CASE WHEN v_report_read THEN 'read' ELSE 'none' END,
        'statements',CASE WHEN v_report_read THEN 'read' ELSE 'none' END,
        'ai',CASE WHEN v_report_read THEN 'read' ELSE 'none' END,
        'set',CASE WHEN v_settings_write THEN 'write' ELSE 'none' END
      );
      NEW.permissions:=COALESCE(NEW.permissions,'{}'::jsonb)||jsonb_build_object('delete',v_legacy_delete);
    END IF;
    NEW.permissions:=COALESCE(NEW.permissions,'{}'::jsonb)||jsonb_build_object('screen_access',v_access);
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen NOT IN (
      'home','bank','rc','py','cust','supp','sale','sret','pur','pret',
      'stock','prod','coa','je','tl','emp','rep','statements','ai','set'
    ) OR a.mode NOT IN ('none','read','write')
  ) THEN
    RAISE EXCEPTION 'Invalid per-screen permission map' USING ERRCODE='22023';
  END IF;

  IF v_membership_id IS NULL OR v_role IN ('owner','admin') THEN
    RETURN NEW;
  END IF;

  v_invoice_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['sale','sret','pur','pret','rep','ai','tl'])
      AND a.mode IN ('read','write')
  );
  v_invoice_write:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['sale','sret','pur','pret']) AND a.mode='write'
  );
  v_payment_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['rc','py','bank','rep','ai','tl']) AND a.mode IN ('read','write')
  );
  v_payment_write:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['rc','py']) AND a.mode='write'
  );
  v_customer_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['cust','rep','ai','tl']) AND a.mode IN ('read','write')
  );
  v_customer_write:=COALESCE(v_access->>'cust','none')='write';
  v_supplier_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['supp','rep','ai','tl']) AND a.mode IN ('read','write')
  );
  v_supplier_write:=COALESCE(v_access->>'supp','none')='write';
  v_stock_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['stock','prod','rep','ai','tl']) AND a.mode IN ('read','write')
  );
  v_stock_write:=COALESCE(v_access->>'stock','none')='write';
  v_production_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['prod','rep','ai','tl']) AND a.mode IN ('read','write')
  );
  v_production_write:=COALESCE(v_access->>'prod','none')='write';
  v_report_read:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['rep','statements','stock','bank','coa','je','tl','ai'])
      AND a.mode IN ('read','write')
  );
  v_account_write:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['bank','coa']) AND a.mode='write'
  );
  v_journal_write:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY['bank','je']) AND a.mode='write'
  );
  v_settings_write:=COALESCE(v_access->>'set','none')='write';
  v_user_write:=COALESCE(v_access->>'emp','none')='write';
  v_any_write:=EXISTS(
    SELECT 1 FROM jsonb_each_text(v_access) a(screen,mode)
    WHERE a.screen=ANY(ARRAY[
      'bank','rc','py','cust','supp','sale','sret','pur','pret',
      'stock','prod','coa','je','emp','set'
    ]) AND a.mode='write'
  );
  v_delete:=COALESCE((NEW.permissions->>'delete')::boolean,FALSE) AND v_any_write;

  IF v_invoice_read THEN v_grants:=array_append(v_grants,'invoice:view'); END IF;
  IF v_invoice_write THEN v_grants:=array_append(v_grants,'invoice:manage'); END IF;
  IF v_payment_read THEN v_grants:=array_append(v_grants,'payment:view'); END IF;
  IF v_payment_write THEN v_grants:=array_append(v_grants,'payment:manage'); END IF;
  IF v_customer_read THEN v_grants:=array_append(v_grants,'customer:view'); END IF;
  IF v_customer_write THEN v_grants:=array_append(v_grants,'customer:manage'); END IF;
  IF v_supplier_read THEN v_grants:=array_append(v_grants,'supplier:view'); END IF;
  IF v_supplier_write THEN v_grants:=array_append(v_grants,'supplier:manage'); END IF;
  IF v_stock_read THEN v_grants:=array_cat(v_grants,ARRAY['item:view','stock:view']); END IF;
  IF v_stock_write THEN v_grants:=array_cat(v_grants,ARRAY['item:manage','stock:manage','warehouse:manage']); END IF;
  IF v_production_read THEN v_grants:=array_append(v_grants,'production:view'); END IF;
  IF v_production_write THEN v_grants:=array_append(v_grants,'production:manage'); END IF;
  IF v_report_read THEN v_grants:=array_append(v_grants,'report:view'); END IF;
  IF v_account_write THEN v_grants:=array_append(v_grants,'account:manage'); END IF;
  IF v_journal_write THEN v_grants:=array_append(v_grants,'journal:manage'); END IF;
  IF v_settings_write THEN v_grants:=array_cat(v_grants,ARRAY['settings:manage','period:manage']); END IF;
  IF v_user_write THEN v_grants:=array_append(v_grants,'user:manage'); END IF;
  IF v_delete THEN v_grants:=array_append(v_grants,'document:delete'); END IF;

  DELETE FROM public.membership_permissions
  WHERE membership_id=v_membership_id AND company_id=NEW.company_id;
  INSERT INTO public.membership_permissions(membership_id,company_id,permission,is_allowed)
  SELECT v_membership_id,NEW.company_id,g.permission,TRUE
  FROM unnest(v_grants) AS g(permission)
  ON CONFLICT(membership_id,permission) DO UPDATE SET is_allowed=TRUE;

  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION private.sync_employee_screen_permissions() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS employee_profiles_sync_screen_permissions ON public.employee_profiles;
CREATE TRIGGER employee_profiles_sync_screen_permissions
BEFORE INSERT OR UPDATE OF permissions ON public.employee_profiles
FOR EACH ROW EXECUTE FUNCTION private.sync_employee_screen_permissions();

-- Upgrade already-linked employees while preserving their previous effective grants.
UPDATE public.employee_profiles
SET permissions=COALESCE(permissions,'{}'::jsonb),updated_at=now()
WHERE profile_id IS NOT NULL
  AND jsonb_typeof(permissions->'screen_access') IS DISTINCT FROM 'object';

DROP TRIGGER IF EXISTS employee_profiles_sync_screen_permissions ON public.employee_profiles;
CREATE TRIGGER employee_profiles_sync_screen_permissions
BEFORE INSERT OR UPDATE OF permissions ON public.employee_profiles
FOR EACH ROW EXECUTE FUNCTION private.sync_employee_screen_permissions();

-- Upgrade already-linked employees while preserving their previous grouped grants.
UPDATE public.employee_profiles
SET permissions=COALESCE(permissions,'{}'::jsonb),updated_at=now()
WHERE profile_id IS NOT NULL
  AND jsonb_typeof(permissions->'screen_access') IS DISTINCT FROM 'object';

DROP TRIGGER IF EXISTS employee_profiles_sync_screen_permissions ON public.employee_profiles;
CREATE TRIGGER employee_profiles_sync_screen_permissions
AFTER INSERT OR UPDATE OF permissions ON public.employee_profiles
FOR EACH ROW EXECUTE FUNCTION private.sync_employee_screen_permissions();

-- Replace the employee permission RPC's audit/return list with the exact rows
-- rebuilt by the trigger above. Legacy payloads without screen_access retain
-- the original coarse permission behavior.
CREATE OR REPLACE FUNCTION public.update_employee_permissions(
  p_company_id integer,
  p_employee_id uuid,
  p_permissions jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_target_profile integer;
  v_membership_id integer;
  v_target_role text;
  v_permissions text[] := ARRAY[]::text[];
  v_invoices boolean;
  v_payments boolean;
  v_inventory boolean;
  v_customers boolean;
  v_suppliers boolean;
  v_production boolean;
  v_reports boolean;
  v_settings boolean;
  v_edit boolean;
  v_delete boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_actor:=private.current_profile_id();
  IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'user:manage') THEN
    RAISE EXCEPTION 'Employee permission management required' USING ERRCODE='42501';
  END IF;
  IF jsonb_typeof(p_permissions) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Employee permissions must be an object' USING ERRCODE='22023';
  END IF;
  SELECT id INTO v_target_profile FROM public.profiles WHERE auth_user_id=p_employee_id;
  IF v_target_profile IS NULL THEN RAISE EXCEPTION 'Employee auth user was not found' USING ERRCODE='P0002'; END IF;
  IF NOT EXISTS(
    SELECT 1 FROM public.employee_profiles
    WHERE company_id=p_company_id AND profile_id=v_target_profile AND is_active
  ) THEN
    RAISE EXCEPTION 'Employee profile is not registered in this company' USING ERRCODE='P0002';
  END IF;
  SELECT id,role INTO v_membership_id,v_target_role FROM public.memberships
  WHERE company_id=p_company_id AND user_id=v_target_profile AND is_active
  FOR UPDATE;
  IF v_membership_id IS NULL THEN RAISE EXCEPTION 'Employee has no active membership in this company' USING ERRCODE='P0002'; END IF;
  IF v_target_profile=v_actor OR v_target_role IN ('owner','admin') THEN
    RAISE EXCEPTION 'An owner or administrator cannot be modified through employee permissions' USING ERRCODE='42501';
  END IF;

  v_invoices:=COALESCE((p_permissions->>'invoices')::boolean,FALSE);
  v_inventory:=COALESCE((p_permissions->>'inventory')::boolean,FALSE);
  v_customers:=COALESCE((p_permissions->>'customers')::boolean,FALSE);
  v_suppliers:=COALESCE((p_permissions->>'suppliers')::boolean,FALSE);
  v_production:=COALESCE((p_permissions->>'production')::boolean,FALSE);
  v_reports:=COALESCE((p_permissions->>'reports')::boolean,FALSE);
  v_settings:=COALESCE((p_permissions->>'settings')::boolean,FALSE);
  v_edit:=COALESCE((p_permissions->>'edit')::boolean,FALSE);
  v_delete:=COALESCE((p_permissions->>'delete')::boolean,FALSE);

  IF v_invoices THEN v_permissions:=array_cat(v_permissions,ARRAY['invoice:view','payment:view']); END IF;
  IF v_invoices AND v_edit THEN v_permissions:=array_cat(v_permissions,ARRAY['invoice:manage','payment:manage']); END IF;
  IF v_inventory THEN v_permissions:=array_cat(v_permissions,ARRAY['item:view','stock:view']); END IF;
  IF v_inventory AND v_edit THEN v_permissions:=array_cat(v_permissions,ARRAY['item:manage','stock:manage','warehouse:manage']); END IF;
  IF v_customers THEN v_permissions:=array_append(v_permissions,'customer:view'); END IF;
  IF v_suppliers THEN v_permissions:=array_append(v_permissions,'supplier:view'); END IF;
  IF v_customers AND v_edit THEN v_permissions:=array_append(v_permissions,'customer:manage'); END IF;
  IF v_suppliers AND v_edit THEN v_permissions:=array_append(v_permissions,'supplier:manage'); END IF;
  IF v_production THEN v_permissions:=array_append(v_permissions,'production:view'); END IF;
  IF v_production AND v_edit THEN v_permissions:=array_append(v_permissions,'production:manage'); END IF;
  IF v_reports THEN v_permissions:=array_cat(v_permissions,ARRAY['report:view','audit:view']); END IF;
  IF v_settings AND v_edit THEN v_permissions:=array_cat(v_permissions,ARRAY['account:manage','settings:manage','journal:manage','period:manage']); END IF;
  IF v_delete AND v_edit THEN v_permissions:=array_append(v_permissions,'document:delete'); END IF;

  DELETE FROM public.membership_permissions WHERE membership_id=v_membership_id;
  UPDATE public.memberships SET role='custom' WHERE id=v_membership_id;
  INSERT INTO public.membership_permissions(membership_id,company_id,permission,is_allowed)
  SELECT v_membership_id,p_company_id,p.permission,TRUE FROM unnest(v_permissions) AS p(permission)
  ON CONFLICT(membership_id,permission) DO UPDATE SET is_allowed=TRUE;
  UPDATE public.employee_profiles SET permissions=p_permissions,updated_at=now()
  WHERE company_id=p_company_id AND profile_id=v_target_profile;
  -- The screen map is authoritative. The employee-profile trigger has already
  -- rebuilt the exact permission rows; use those rows for the audit payload/return.
  SELECT COALESCE(array_agg(mp.permission ORDER BY mp.permission),ARRAY[]::text[])
  INTO v_permissions
  FROM public.membership_permissions mp
  WHERE mp.membership_id=v_membership_id AND mp.company_id=p_company_id AND mp.is_allowed;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('employee.permissions.update','employee',v_target_profile,'تحديث صلاحيات الموظف',
    jsonb_build_object('permissions',p_permissions,'granted',v_permissions)::text,
    v_actor,p_company_id,now());
  RETURN jsonb_build_object('user_id',p_employee_id,'permissions',to_jsonb(v_permissions));
END
$$;

REVOKE ALL ON FUNCTION public.create_employee_profile(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_employee_profile(integer,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.update_employee_profile(integer,bigint,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_employee_profile(integer,bigint,jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.update_employee_permissions(integer,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_employee_permissions(integer,uuid,jsonb) TO authenticated;


-- Contact write access is type-specific when a per-screen map exists.
CREATE OR REPLACE FUNCTION private.can_manage_contact(p_company_id integer,p_kind text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$  SELECT CASE p_kind
    WHEN 'customer' THEN private.has_screen_access(p_company_id,'cust','write')
    WHEN 'supplier' THEN private.has_screen_access(p_company_id,'supp','write')
    WHEN 'both' THEN
      private.has_screen_access(p_company_id,'cust','write')
      AND private.has_screen_access(p_company_id,'supp','write')
    ELSE FALSE
  END
$$;
REVOKE ALL ON FUNCTION private.can_manage_contact(integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.can_manage_contact(integer,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_contact(
  p_company_id integer,
  p_contact_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $
DECLARE
  v_profile_id integer;
  v_row public.contacts%ROWTYPE;
  v_before public.contacts%ROWTYPE;
  v_name text;
  v_kind text;
  v_email text;
  v_phone text;
  v_address text;
  v_tax text;
  v_governorate text;
  v_city text;
  v_trade text;
  v_portal integer;
  v_credit numeric(18,4);
  v_terms integer;
  v_active boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Contact management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.contacts
  WHERE id=p_contact_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Contact not found' USING ERRCODE='P0002'; END IF;
  v_before:=v_row;

  v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_row.name END;
  v_kind:=CASE WHEN p_payload ? 'kind' THEN COALESCE(p_payload->>'kind','') ELSE v_row.kind END;
  v_email:=CASE WHEN p_payload ? 'email' THEN lower(btrim(COALESCE(p_payload->>'email',''))) ELSE v_row.email END;
  v_phone:=CASE WHEN p_payload ? 'phone' THEN btrim(COALESCE(p_payload->>'phone','')) ELSE v_row.phone END;
  v_address:=CASE WHEN p_payload ? 'address' THEN COALESCE(p_payload->>'address','') ELSE v_row.address END;
  v_tax:=CASE WHEN p_payload ? 'tax_number' THEN btrim(COALESCE(p_payload->>'tax_number','')) ELSE v_row.tax_number END;
  v_governorate:=CASE WHEN p_payload ? 'governorate' THEN btrim(COALESCE(p_payload->>'governorate','')) ELSE v_row.governorate END;
  v_city:=CASE WHEN p_payload ? 'city' THEN btrim(COALESCE(p_payload->>'city','')) ELSE v_row.city END;
  v_trade:=CASE WHEN p_payload ? 'trade_type' THEN COALESCE(p_payload->>'trade_type','') ELSE v_row.trade_type END;
  v_portal:=CASE WHEN p_payload ? 'portal_user_id' THEN NULLIF(p_payload->>'portal_user_id','')::integer ELSE v_row.portal_user_id END;
  v_credit:=CASE WHEN p_payload ? 'credit_limit' THEN COALESCE((p_payload->>'credit_limit')::numeric,v_row.credit_limit) ELSE v_row.credit_limit END;
  v_terms:=CASE WHEN p_payload ? 'payment_terms_days' THEN COALESCE((p_payload->>'payment_terms_days')::integer,v_row.payment_terms_days) ELSE v_row.payment_terms_days END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;

  IF v_name='' OR length(v_name)>200 OR v_kind NOT IN ('customer','supplier','both') THEN
    RAISE EXCEPTION 'Valid contact name and kind are required' USING ERRCODE='22023';
  END IF;
  IF length(v_email)>200 OR length(v_phone)>60 OR length(v_tax)>60
     OR length(v_governorate)>100 OR length(v_city)>100 THEN
    RAISE EXCEPTION 'Contact field exceeds its maximum length' USING ERRCODE='22023';
  END IF;
  IF v_trade NOT IN ('r','w') OR v_credit<0 OR v_terms<0 OR v_terms>3650 THEN
    RAISE EXCEPTION 'Invalid trade type, credit limit or payment terms' USING ERRCODE='22023';
  END IF;
  IF NOT private.can_manage_contact(p_company_id,v_before.kind)
     OR NOT private.can_manage_contact(p_company_id,v_kind) THEN
    RAISE EXCEPTION 'Permission to edit this contact type is required' USING ERRCODE='42501';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.contacts
    WHERE company_id=p_company_id AND id<>p_contact_id
      AND (lower(name)=lower(v_name) OR (v_phone<>'' AND phone=v_phone))
  ) THEN RAISE EXCEPTION 'A contact with this name or phone already exists' USING ERRCODE='23505'; END IF;

  UPDATE public.contacts SET
    name=v_name,kind=v_kind,email=v_email,phone=v_phone,address=v_address,tax_number=v_tax,
    portal_user_id=v_portal,credit_limit=v_credit,payment_terms_days=v_terms,
    is_active=v_active,governorate=v_governorate,city=v_city,trade_type=v_trade,updated_at=now()
  WHERE id=p_contact_id AND company_id=p_company_id
  RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('contact.update','contact',p_contact_id,'تعديل جهة الاتصال '||v_row.name,
    jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,
    v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$;

CREATE OR REPLACE FUNCTION public.delete_contact(
  p_company_id integer,
  p_contact_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $
DECLARE
  v_profile_id integer;
  v_row public.contacts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Contact management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.contacts
  WHERE id=p_contact_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Contact not found' USING ERRCODE='P0002'; END IF;
  IF NOT private.can_manage_contact(p_company_id,v_row.kind) THEN
    RAISE EXCEPTION 'Permission to delete this contact type is required' USING ERRCODE='42501';
  END IF;
  IF NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Document deletion permission required' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('contact.delete','contact',p_contact_id,'حذف جهة الاتصال '||v_row.name,
    jsonb_build_object('before',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  DELETE FROM public.contacts WHERE id=p_contact_id AND company_id=p_company_id;
  RETURN jsonb_build_object('id',p_contact_id,'deleted',TRUE);
END
$;

-- Cash/bank accounts are a strict subset of the chart of accounts. These
-- helpers let the bank screen see only its own account lines and cash transfers.
CREATE OR REPLACE FUNCTION private.is_cash_account(p_company_id integer,p_account_id integer)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.accounts a
    WHERE a.company_id=p_company_id AND a.id=p_account_id
      AND (a.code IN ('1010','1020') OR a.code LIKE 'MGR5-CASH-%')
  )
$$;

CREATE OR REPLACE FUNCTION private.journal_entry_has_cash_account(p_company_id integer,p_entry_id integer)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.journal_lines jl
    WHERE jl.company_id=p_company_id AND jl.entry_id=p_entry_id
      AND private.is_cash_account(p_company_id,jl.account_id)
  )
$$;

CREATE OR REPLACE FUNCTION private.journal_entry_is_cash_only(p_company_id integer,p_entry_id integer)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT count(*)>0
     AND COALESCE(bool_and(private.is_cash_account(p_company_id,jl.account_id)),FALSE)
  FROM public.journal_lines jl
  WHERE jl.company_id=p_company_id AND jl.entry_id=p_entry_id
$$;

REVOKE ALL ON FUNCTION private.is_cash_account(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.journal_entry_has_cash_account(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.journal_entry_is_cash_only(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_cash_account(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.journal_entry_has_cash_account(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.journal_entry_is_cash_only(integer,integer) TO authenticated;

-- Restrict invoice and payment reads by document kind, even when a custom
-- employee can write a different invoice/payment screen in the same family.
DROP POLICY IF EXISTS invoices_screen_scope_read ON public.invoices;
CREATE POLICY invoices_screen_scope_read ON public.invoices
AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  private.has_any_screen_access(company_id,ARRAY['rep','ai','tl'],'read')
  OR (kind='sales' AND private.has_any_screen_access(company_id,ARRAY['sale','sret'],'read'))
  OR (kind='sales_return' AND private.has_screen_access(company_id,'sret','read'))
  OR (kind='purchase' AND private.has_any_screen_access(company_id,ARRAY['pur','pret'],'read'))
  OR (kind='purchase_return' AND private.has_screen_access(company_id,'pret','read'))
);

DROP POLICY IF EXISTS invoice_lines_screen_scope_read ON public.invoice_lines;
CREATE POLICY invoice_lines_screen_scope_read ON public.invoice_lines
AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.invoices i
    WHERE i.id=invoice_id AND i.company_id=public.invoice_lines.company_id
      AND (
        private.has_any_screen_access(i.company_id,ARRAY['rep','ai','tl'],'read')
        OR (i.kind='sales' AND private.has_any_screen_access(i.company_id,ARRAY['sale','sret'],'read'))
        OR (i.kind='sales_return' AND private.has_screen_access(i.company_id,'sret','read'))
        OR (i.kind='purchase' AND private.has_any_screen_access(i.company_id,ARRAY['pur','pret'],'read'))
        OR (i.kind='purchase_return' AND private.has_screen_access(i.company_id,'pret','read'))
      )
  )
);

DROP POLICY IF EXISTS payments_screen_scope_read ON public.payments;
CREATE POLICY payments_screen_scope_read ON public.payments
AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  private.has_any_screen_access(company_id,ARRAY['rep','ai','tl'],'read')
  OR private.has_screen_access(
    company_id,
    CASE kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE 'unknown' END,
    'read'
  )
  OR (
    private.has_screen_access(company_id,'bank','read')
    AND private.is_cash_account(company_id,bank_account_id)
  )
);

-- Customer/supplier screens are independent. Reports and the timeline receive
-- read-only source data; no report screen gains contact write access.
DROP POLICY IF EXISTS contacts_read ON public.contacts;
CREATE POLICY contacts_read ON public.contacts FOR SELECT TO authenticated USING (
  (kind='customer' AND private.has_any_screen_access(company_id,ARRAY['cust','rep','ai','tl'],'read'))
  OR (kind='supplier' AND private.has_any_screen_access(company_id,ARRAY['supp','rep','ai','tl'],'read'))
  OR (kind='both' AND (
    private.has_any_screen_access(company_id,ARRAY['cust','rep','ai','tl'],'read')
    OR private.has_any_screen_access(company_id,ARRAY['supp','rep','ai','tl'],'read')
  ))
);
DROP POLICY IF EXISTS contacts_manage ON public.contacts;
CREATE POLICY contacts_insert ON public.contacts FOR INSERT TO authenticated
WITH CHECK (private.can_manage_contact(company_id,kind));
CREATE POLICY contacts_update ON public.contacts FOR UPDATE TO authenticated
USING (private.can_manage_contact(company_id,kind))
WITH CHECK (private.can_manage_contact(company_id,kind));
CREATE POLICY contacts_delete ON public.contacts FOR DELETE TO authenticated
USING (
  private.can_manage_contact(company_id,kind)
  AND private.has_permission(company_id,'document:delete')
);

DROP POLICY IF EXISTS items_read ON public.items;
CREATE POLICY items_read ON public.items FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS item_variants_read ON public.item_variants;
CREATE POLICY item_variants_read ON public.item_variants FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS warehouses_read ON public.warehouses;
CREATE POLICY warehouses_read ON public.warehouses FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS stock_movements_read ON public.stock_movements;
CREATE POLICY stock_movements_read ON public.stock_movements FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);

DROP POLICY IF EXISTS work_orders_read ON public.work_orders;
CREATE POLICY work_orders_read ON public.work_orders FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS work_order_materials_read ON public.work_order_materials;
CREATE POLICY work_order_materials_read ON public.work_order_materials FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS work_order_outputs_read ON public.work_order_outputs;
CREATE POLICY work_order_outputs_read ON public.work_order_outputs FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS work_order_costs_read ON public.work_order_costs;
CREATE POLICY work_order_costs_read ON public.work_order_costs FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['prod','rep','ai','tl'],'read')
);


-- Item groups and units follow the stock screen. Delete remains separately gated.
DROP POLICY IF EXISTS item_groups_read ON public.item_groups;
CREATE POLICY item_groups_read ON public.item_groups FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS units_of_measure_read ON public.units_of_measure;
CREATE POLICY units_of_measure_read ON public.units_of_measure FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['stock','prod','rep','ai','tl'],'read')
);
DROP POLICY IF EXISTS item_groups_delete_requires_document_delete ON public.item_groups;
CREATE POLICY item_groups_delete_requires_document_delete ON public.item_groups
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS units_of_measure_delete_requires_document_delete ON public.units_of_measure;
CREATE POLICY units_of_measure_delete_requires_document_delete ON public.units_of_measure
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));

-- Allocation rows can only be read when their parent payment is visible under
-- the payment-kind/cash-account screen policy.
DROP POLICY IF EXISTS payment_allocations_screen_scope_read ON public.payment_allocations;
CREATE POLICY payment_allocations_screen_scope_read ON public.payment_allocations
AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.payments p
    WHERE p.id=payment_id AND p.company_id=public.payment_allocations.company_id
  )
);

-- Accounts are split between the cash/bank screen and the chart of accounts.
-- Cash accounts use the same code convention as legacy/js/read-bridge.js.
DROP POLICY IF EXISTS accounts_manage ON public.accounts;
DROP POLICY IF EXISTS accounts_read ON public.accounts;
CREATE POLICY accounts_read ON public.accounts FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['coa','je','rep','statements','tl','ai'],'read')
  OR (private.has_screen_access(company_id,'bank','read') AND private.is_cash_account(company_id,id))
);
CREATE POLICY accounts_insert ON public.accounts FOR INSERT TO authenticated
WITH CHECK (
  private.has_screen_access(company_id,'coa','write')
  OR (
    private.has_screen_access(company_id,'bank','write')
    AND (code IN ('1010','1020') OR code LIKE 'MGR5-CASH-%')
  )
);
CREATE POLICY accounts_update ON public.accounts FOR UPDATE TO authenticated
USING (
  private.has_screen_access(company_id,'coa','write')
  OR (
    private.has_screen_access(company_id,'bank','write')
    AND (code IN ('1010','1020') OR code LIKE 'MGR5-CASH-%')
  )
)
WITH CHECK (
  private.has_screen_access(company_id,'coa','write')
  OR (
    private.has_screen_access(company_id,'bank','write')
    AND (code IN ('1010','1020') OR code LIKE 'MGR5-CASH-%')
  )
);
CREATE POLICY accounts_delete ON public.accounts FOR DELETE TO authenticated
USING (
  private.has_permission(company_id,'document:delete')
  AND (
    private.has_screen_access(company_id,'coa','write')
    OR (
      private.has_screen_access(company_id,'bank','write')
      AND (code IN ('1010','1020') OR code LIKE 'MGR5-CASH-%')
    )
  )
);

DROP POLICY IF EXISTS journal_entries_read ON public.journal_entries;
CREATE POLICY journal_entries_read ON public.journal_entries FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['je','rep','statements','tl','ai','set'],'read')
  OR (
    private.has_screen_access(company_id,'bank','read')
    AND private.journal_entry_has_cash_account(company_id,id)
  )
);
DROP POLICY IF EXISTS journal_lines_read ON public.journal_lines;
CREATE POLICY journal_lines_read ON public.journal_lines FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['je','rep','statements','tl','ai'],'read')
  OR (
    private.has_screen_access(company_id,'bank','read')
    AND private.is_cash_account(company_id,account_id)
  )
);
DROP POLICY IF EXISTS fiscal_periods_read ON public.fiscal_periods;
CREATE POLICY fiscal_periods_read ON public.fiscal_periods FOR SELECT TO authenticated USING (
  private.has_any_screen_access(company_id,ARRAY['je','rep','statements','tl','ai'],'read')
);

-- Per-screen employee read access; write remains the user:manage capability.
DROP POLICY IF EXISTS employee_profiles_read ON public.employee_profiles;
CREATE POLICY employee_profiles_read ON public.employee_profiles FOR SELECT TO authenticated USING (
  profile_id=private.current_profile_id()
  OR private.has_permission(company_id,'user:manage')
  OR private.has_screen_access(company_id,'emp','read')
);
DROP POLICY IF EXISTS membership_permissions_read ON public.membership_permissions;
CREATE POLICY membership_permissions_read ON public.membership_permissions FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.id=membership_permissions.membership_id
      AND m.company_id=membership_permissions.company_id
      AND (
        m.user_id=private.current_profile_id()
        OR private.has_permission(membership_permissions.company_id,'user:manage')
        OR private.has_screen_access(membership_permissions.company_id,'emp','read')
      )
  )
);
DROP POLICY IF EXISTS memberships_read_self_or_manager ON public.memberships;
CREATE POLICY memberships_read_self_or_manager ON public.memberships FOR SELECT TO authenticated USING (
  user_id=private.current_profile_id()
  OR private.has_permission(company_id,'user:manage')
  OR private.has_screen_access(company_id,'emp','read')
);
DROP POLICY IF EXISTS employee_profiles_delete_requires_document_delete ON public.employee_profiles;
CREATE POLICY employee_profiles_delete_requires_document_delete ON public.employee_profiles
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));

-- Audit logs remain restricted to owner/admin even if an old permission
-- row or a legacy client attempts to grant audit:view.
DELETE FROM public.membership_permissions mp
USING public.memberships m
WHERE mp.membership_id=m.id AND mp.company_id=m.company_id
  AND m.role NOT IN ('owner','admin') AND mp.permission='audit:view';
DROP POLICY IF EXISTS audit_logs_owner_admin_only ON public.audit_logs;
CREATE POLICY audit_logs_owner_admin_only ON public.audit_logs
AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.company_id=audit_logs.company_id
      AND m.user_id=private.current_profile_id()
      AND m.is_active AND m.role IN ('owner','admin')
  )
);

DROP POLICY IF EXISTS profiles_read_employee_screen ON public.profiles;
CREATE POLICY profiles_read_employee_screen ON public.profiles FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.memberships target
    WHERE target.user_id=profiles.id AND target.is_active
      AND private.has_screen_access(target.company_id,'emp','read')
  )
);

-- Deletion remains a separate capability from screen write access.
DROP POLICY IF EXISTS contacts_delete_requires_document_delete ON public.contacts;
CREATE POLICY contacts_delete_requires_document_delete ON public.contacts
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS items_delete_requires_document_delete ON public.items;
CREATE POLICY items_delete_requires_document_delete ON public.items
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS item_variants_delete_requires_document_delete ON public.item_variants;
CREATE POLICY item_variants_delete_requires_document_delete ON public.item_variants
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS warehouses_delete_requires_document_delete ON public.warehouses;
CREATE POLICY warehouses_delete_requires_document_delete ON public.warehouses
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS company_settings_delete_requires_document_delete ON public.company_settings;
CREATE POLICY company_settings_delete_requires_document_delete ON public.company_settings
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));
DROP POLICY IF EXISTS fiscal_periods_delete_requires_document_delete ON public.fiscal_periods;
CREATE POLICY fiscal_periods_delete_requires_document_delete ON public.fiscal_periods
AS RESTRICTIVE FOR DELETE TO authenticated
USING (private.has_permission(company_id,'document:delete'));

-- Move write RPC implementations into the non-exposed private schema. The
-- public RPC names below become the only callable guarded entry points.
ALTER FUNCTION public.create_invoice_draft(integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.create_invoice_draft(integer,jsonb) RENAME TO create_invoice_draft_screen_internal;
ALTER FUNCTION public.update_invoice_draft(integer,integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.update_invoice_draft(integer,integer,jsonb) RENAME TO update_invoice_draft_screen_internal;
ALTER FUNCTION public.delete_invoice_draft(integer,integer) SET SCHEMA private;
ALTER FUNCTION private.delete_invoice_draft(integer,integer) RENAME TO delete_invoice_draft_screen_internal;
ALTER FUNCTION public.issue_invoice(integer,integer) SET SCHEMA private;
ALTER FUNCTION private.issue_invoice(integer,integer) RENAME TO issue_invoice_screen_internal;
ALTER FUNCTION public.create_invoice_return(integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.create_invoice_return(integer,jsonb) RENAME TO create_invoice_return_screen_internal;
ALTER FUNCTION public.create_payment(integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.create_payment(integer,jsonb) RENAME TO create_payment_screen_internal;
ALTER FUNCTION public.create_payment_batch(integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.create_payment_batch(integer,jsonb) RENAME TO create_payment_batch_screen_internal;
ALTER FUNCTION public.reverse_payment(integer,integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.reverse_payment(integer,integer,jsonb) RENAME TO reverse_payment_screen_internal;
ALTER FUNCTION public.void_invoice(integer,integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.void_invoice(integer,integer,jsonb) RENAME TO void_invoice_screen_internal;
ALTER FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text) SET SCHEMA private;
ALTER FUNCTION private.post_journal_entry(integer,date,text,jsonb,text,text) RENAME TO post_journal_entry_screen_internal;
ALTER FUNCTION public.reverse_journal_entry(integer,integer,date,text) SET SCHEMA private;
ALTER FUNCTION private.reverse_journal_entry(integer,integer,date,text) RENAME TO reverse_journal_entry_screen_internal;

-- These implementations are no longer Data API endpoints. Only the guarded
-- public wrappers below can invoke them through the authenticated API.
REVOKE ALL ON FUNCTION private.create_invoice_draft_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.update_invoice_draft_screen_internal(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.delete_invoice_draft_screen_internal(integer,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.issue_invoice_screen_internal(integer,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.create_invoice_return_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.create_payment_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.create_payment_batch_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.reverse_payment_screen_internal(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.void_invoice_screen_internal(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.post_journal_entry_screen_internal(integer,date,text,jsonb,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.reverse_journal_entry_screen_internal(integer,integer,date,text) FROM PUBLIC,anon,authenticated;

-- Guard the remaining account and inventory maintenance RPCs at the same
-- per-screen boundary. The private implementations are no longer exposed.
ALTER FUNCTION public.create_account(integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.create_account(integer,jsonb) RENAME TO create_account_screen_internal;
ALTER FUNCTION public.update_account(integer,integer,jsonb) SET SCHEMA private;
ALTER FUNCTION private.update_account(integer,integer,jsonb) RENAME TO update_account_screen_internal;
ALTER FUNCTION public.delete_account(integer,integer) SET SCHEMA private;
ALTER FUNCTION private.delete_account(integer,integer) RENAME TO delete_account_screen_internal;
ALTER FUNCTION public.delete_item_group(integer,integer) SET SCHEMA private;
ALTER FUNCTION private.delete_item_group(integer,integer) RENAME TO delete_item_group_screen_internal;
ALTER FUNCTION public.reverse_inventory_damage(integer,integer) SET SCHEMA private;
ALTER FUNCTION private.reverse_inventory_damage(integer,integer) RENAME TO reverse_inventory_damage_screen_internal;

REVOKE ALL ON FUNCTION private.create_account_screen_internal(integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.update_account_screen_internal(integer,integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.delete_account_screen_internal(integer,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.delete_item_group_screen_internal(integer,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.reverse_inventory_damage_screen_internal(integer,integer) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.create_payment_batch_screen_internal(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_key text;
  v_status integer;
  v_body text;
  v_entry jsonb;
  v_child jsonb;
  v_child_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_index integer := 0;
  v_response jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  v_profile_id := private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'payment:manage') THEN
    RAISE EXCEPTION 'Payment management permission required' USING ERRCODE='42501';
  END IF;

  v_key := COALESCE(p_payload->>'idempotency_key','');
  IF length(v_key)<8 OR length(v_key)>80 THEN
    RAISE EXCEPTION 'A stable batch idempotency key of 8 to 80 characters is required' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p_payload->'accounts') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_payload->'accounts')=0
     OR jsonb_array_length(p_payload->'accounts')>20 THEN
    RAISE EXCEPTION 'A voucher must contain between 1 and 20 cash-account allocations' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.idempotency_keys(key,endpoint,response_status,response_body,created_at,company_id)
  VALUES(v_key,'payment.batch',0,'',now(),p_company_id)
  ON CONFLICT(company_id,key) DO NOTHING;
  SELECT response_status,response_body INTO v_status,v_body
  FROM public.idempotency_keys
  WHERE company_id=p_company_id AND key=v_key
  FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.idempotency_keys
    WHERE company_id=p_company_id AND key=v_key AND endpoint<>'payment.batch'
  ) THEN
    RAISE EXCEPTION 'Idempotency key is already reserved by another operation' USING ERRCODE='23505';
  END IF;
  IF v_status>0 THEN
    RETURN v_body::jsonb;
  END IF;

  FOR v_entry IN
    SELECT value FROM jsonb_array_elements(p_payload->'accounts')
  LOOP
    IF jsonb_typeof(v_entry) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Each cash-account allocation must be an object' USING ERRCODE='22023';
    END IF;
    v_child := (p_payload-'accounts'-'idempotency_key') || jsonb_build_object(
      'bank_account_id',v_entry->'bank_account_id',
      'amount',v_entry->'amount',
      'idempotency_key','payment-batch:'||md5(v_key||':'||v_index::text)
    );
    v_child_result := public.create_payment(p_company_id,v_child);
    UPDATE public.payments SET batch_key=v_key
    WHERE id=(v_child_result->>'id')::integer AND company_id=p_company_id;
    v_results := v_results || jsonb_build_array(v_child_result);
    v_index := v_index+1;
  END LOOP;

  v_response := jsonb_build_object('count',v_index,'payments',v_results);
  UPDATE public.idempotency_keys
  SET response_status=201,response_body=v_response::text
  WHERE company_id=p_company_id AND key=v_key;
  RETURN v_response;
END
$$;

CREATE OR REPLACE FUNCTION public.create_account(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_code text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_code:=btrim(COALESCE(p_payload->>'code',''));
  IF NOT (
    private.has_screen_access(p_company_id,'coa','write')
    OR (
      (v_code IN ('1010','1020') OR v_code LIKE 'MGR5-CASH-%')
      AND private.has_screen_access(p_company_id,'bank','write')
    )
  ) THEN
    RAISE EXCEPTION 'Chart-of-accounts or cash/bank screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.create_account_screen_internal(p_company_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.update_account(p_company_id integer,p_account_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_old_code text; v_new_code text; v_old_allowed boolean; v_new_allowed boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT code INTO v_old_code FROM public.accounts WHERE id=p_account_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002'; END IF;
  v_new_code:=CASE WHEN p_payload ? 'code' THEN btrim(COALESCE(p_payload->>'code','')) ELSE v_old_code END;
  v_old_allowed:=private.has_screen_access(p_company_id,'coa','write')
    OR ((v_old_code IN ('1010','1020') OR v_old_code LIKE 'MGR5-CASH-%')
        AND private.has_screen_access(p_company_id,'bank','write'));
  v_new_allowed:=private.has_screen_access(p_company_id,'coa','write')
    OR ((v_new_code IN ('1010','1020') OR v_new_code LIKE 'MGR5-CASH-%')
        AND private.has_screen_access(p_company_id,'bank','write'));
  IF NOT v_old_allowed OR NOT v_new_allowed THEN
    RAISE EXCEPTION 'Write permission for both the current and destination account screens is required' USING ERRCODE='42501';
  END IF;
  RETURN private.update_account_screen_internal(p_company_id,p_account_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.delete_account(p_company_id integer,p_account_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_code text;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Authentication and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  SELECT code INTO v_code FROM public.accounts WHERE id=p_account_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002'; END IF;
  IF NOT (
    private.has_screen_access(p_company_id,'coa','write')
    OR (
      (v_code IN ('1010','1020') OR v_code LIKE 'MGR5-CASH-%')
      AND private.has_screen_access(p_company_id,'bank','write')
    )
  ) THEN
    RAISE EXCEPTION 'Account screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.delete_account_screen_internal(p_company_id,p_account_id);
END
$$;

CREATE OR REPLACE FUNCTION public.delete_item_group(p_company_id integer,p_group_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_screen_access(p_company_id,'stock','write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Stock screen write and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  RETURN private.delete_item_group_screen_internal(p_company_id,p_group_id);
END
$$;

CREATE OR REPLACE FUNCTION public.reverse_inventory_damage(p_company_id integer,p_event_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_screen_access(p_company_id,'stock','write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Stock screen write and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  RETURN private.reverse_inventory_damage_screen_internal(p_company_id,p_event_id);
END
$$;

REVOKE ALL ON FUNCTION public.create_account(integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_account(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.delete_account(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.delete_item_group(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.reverse_inventory_damage(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_account(integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_account(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_account(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_item_group(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_inventory_damage(integer,integer) TO authenticated;



CREATE OR REPLACE FUNCTION public.create_invoice_draft(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_screen:=CASE p_payload->>'kind' WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this invoice screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.create_invoice_draft_screen_internal(p_company_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.update_invoice_draft(p_company_id integer,p_invoice_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_old_kind text; v_new_kind text; v_old_screen text; v_new_screen text; v_payload jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT kind INTO v_old_kind FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  v_new_kind:=COALESCE(NULLIF(p_payload->>'kind',''),v_old_kind);
  v_old_screen:=CASE v_old_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  v_new_screen:=CASE v_new_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_old_screen IS NULL OR v_new_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_old_screen,'write')
     OR NOT private.has_screen_access(p_company_id,v_new_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for the source and destination invoice screens is required' USING ERRCODE='42501';
  END IF;
  v_payload:=COALESCE(p_payload,'{}'::jsonb)||jsonb_build_object('kind',v_new_kind);
  RETURN private.update_invoice_draft_screen_internal(p_company_id,p_invoice_id,v_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.delete_invoice_draft(p_company_id integer,p_invoice_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT kind INTO v_kind FROM public.invoices WHERE id=p_invoice_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  v_screen:=CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice screen write and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  RETURN private.delete_invoice_draft_screen_internal(p_company_id,p_invoice_id);
END
$$;

CREATE OR REPLACE FUNCTION public.issue_invoice(p_company_id integer,p_invoice_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT kind INTO v_kind FROM public.invoices WHERE id=p_invoice_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  v_screen:=CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this invoice screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.issue_invoice_screen_internal(p_company_id,p_invoice_id);
END
$$;

CREATE OR REPLACE FUNCTION public.create_invoice_return(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_original_kind text; v_original_id integer; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_original_id:=NULLIF(p_payload->>'original_invoice_id','')::integer;
  SELECT kind INTO v_original_kind FROM public.invoices
  WHERE id=v_original_id AND company_id=p_company_id;
  IF NOT FOUND OR v_original_kind NOT IN ('sales','purchase') THEN
    RAISE EXCEPTION 'Return source invoice is not available' USING ERRCODE='P0002';
  END IF;
  v_screen:=CASE v_original_kind WHEN 'sales' THEN 'sret' WHEN 'purchase' THEN 'pret' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this return screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.create_invoice_return_screen_internal(p_company_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.create_payment(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_kind:=p_payload->>'kind';
  v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this receipt/payment screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.create_payment_screen_internal(p_company_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.create_payment_batch(p_company_id integer,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_kind:=p_payload->>'kind';
  v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL OR NOT private.has_screen_access(p_company_id,v_screen,'write') THEN
    RAISE EXCEPTION 'Write permission for this receipt/payment screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.create_payment_batch_screen_internal(p_company_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.reverse_payment(p_company_id integer,p_payment_id integer,p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT kind INTO v_kind FROM public.payments WHERE id=p_payment_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found' USING ERRCODE='P0002'; END IF;
  v_screen:=CASE v_kind WHEN 'receive' THEN 'rc' WHEN 'spend' THEN 'py' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Payment screen write and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  RETURN private.reverse_payment_screen_internal(p_company_id,p_payment_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.void_invoice(p_company_id integer,p_invoice_id integer,p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_kind text; v_screen text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT kind INTO v_kind FROM public.invoices WHERE id=p_invoice_id AND company_id=p_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found' USING ERRCODE='P0002'; END IF;
  v_screen:=CASE v_kind WHEN 'sales' THEN 'sale' WHEN 'purchase' THEN 'pur' ELSE NULL END;
  IF v_screen IS NULL
     OR NOT private.has_screen_access(p_company_id,v_screen,'write')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice screen write and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  RETURN private.void_invoice_screen_internal(p_company_id,p_invoice_id,p_payload);
END
$$;

CREATE OR REPLACE FUNCTION public.post_journal_entry(
  p_company_id integer,p_entry_date date,p_memo text,p_lines jsonb,
  p_idempotency_key text,p_reference text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
  END IF;
  IF COALESCE(p_idempotency_key,'') LIKE 'cash-transfer:%' THEN
    IF NOT private.has_screen_access(p_company_id,'bank','write')
       OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_lines)<2
       OR EXISTS (
         SELECT 1
         FROM jsonb_array_elements(p_lines) line(value)
         WHERE NOT private.is_cash_account(
           p_company_id,NULLIF(line.value->>'account_id','')::integer
         )
       ) THEN
      RAISE EXCEPTION 'A cash transfer requires bank write access and cash accounts only' USING ERRCODE='42501';
    END IF;
  ELSIF NOT private.has_screen_access(p_company_id,'je','write') THEN
    RAISE EXCEPTION 'Journal screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.post_journal_entry_screen_internal(
    p_company_id,p_entry_date,p_memo,p_lines,p_idempotency_key,p_reference
  );
END
$$;

CREATE OR REPLACE FUNCTION public.reverse_journal_entry(
  p_company_id integer,p_entry_id integer,p_entry_date date,p_idempotency_key text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_cash_only boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Authentication and separate delete permissions are required' USING ERRCODE='42501';
  END IF;
  v_cash_only:=private.journal_entry_is_cash_only(p_company_id,p_entry_id);
  IF NOT (
    private.has_screen_access(p_company_id,'je','write')
    OR (v_cash_only AND private.has_screen_access(p_company_id,'bank','write'))
  ) THEN
    RAISE EXCEPTION 'Journal or cash-transfer screen write permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.reverse_journal_entry_screen_internal(
    p_company_id,p_entry_id,p_entry_date,p_idempotency_key
  );
END
$$;

-- Read-only report RPCs stay SECURITY INVOKER so their underlying RLS policies
-- remain active. Their original implementations move to the private schema.
ALTER FUNCTION public.get_trial_balance(integer,date,date) SET SCHEMA private;
ALTER FUNCTION private.get_trial_balance(integer,date,date) RENAME TO get_trial_balance_screen_internal;
ALTER FUNCTION public.get_profit_loss(integer,date,date) SET SCHEMA private;
ALTER FUNCTION private.get_profit_loss(integer,date,date) RENAME TO get_profit_loss_screen_internal;
ALTER FUNCTION public.get_balance_sheet(integer,date) SET SCHEMA private;
ALTER FUNCTION private.get_balance_sheet(integer,date) RENAME TO get_balance_sheet_screen_internal;
ALTER FUNCTION public.get_stock_valuation(integer,integer,integer) SET SCHEMA private;
ALTER FUNCTION private.get_stock_valuation(integer,integer,integer) RENAME TO get_stock_valuation_screen_internal;
ALTER FUNCTION public.get_account_activity(integer,integer,date,date) SET SCHEMA private;
ALTER FUNCTION private.get_account_activity(integer,integer,date,date) RENAME TO get_account_activity_screen_internal;

REVOKE ALL ON FUNCTION private.get_trial_balance_screen_internal(integer,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.get_profit_loss_screen_internal(integer,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.get_balance_sheet_screen_internal(integer,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.get_stock_valuation_screen_internal(integer,integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.get_account_activity_screen_internal(integer,integer,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.get_trial_balance_screen_internal(integer,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_profit_loss_screen_internal(integer,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_balance_sheet_screen_internal(integer,date) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_stock_valuation_screen_internal(integer,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_account_activity_screen_internal(integer,integer,date,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_trial_balance(
  p_company_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_any_screen_access(p_company_id,ARRAY['rep','statements','ai'],'read') THEN
    RAISE EXCEPTION 'Financial statements/report read permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.get_trial_balance_screen_internal(p_company_id,p_start_date,p_end_date);
END
$$;

CREATE OR REPLACE FUNCTION public.get_profit_loss(
  p_company_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_any_screen_access(p_company_id,ARRAY['rep','statements'],'read') THEN
    RAISE EXCEPTION 'Financial statements/report read permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.get_profit_loss_screen_internal(p_company_id,p_start_date,p_end_date);
END
$$;

CREATE OR REPLACE FUNCTION public.get_balance_sheet(
  p_company_id integer,p_as_of date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_any_screen_access(p_company_id,ARRAY['rep','statements'],'read') THEN
    RAISE EXCEPTION 'Financial statements/report read permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.get_balance_sheet_screen_internal(p_company_id,p_as_of);
END
$$;

CREATE OR REPLACE FUNCTION public.get_stock_valuation(
  p_company_id integer,p_warehouse_id integer DEFAULT NULL,p_item_id integer DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_any_screen_access(p_company_id,ARRAY['rep','stock','ai'],'read') THEN
    RAISE EXCEPTION 'Stock screen/report read permission is required' USING ERRCODE='42501';
  END IF;
  RETURN private.get_stock_valuation_screen_internal(p_company_id,p_warehouse_id,p_item_id);
END
$$;

CREATE OR REPLACE FUNCTION public.get_account_activity(
  p_company_id integer,p_account_id integer,p_start_date date DEFAULT NULL,p_end_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF NOT (
    private.has_any_screen_access(p_company_id,ARRAY['coa','je','rep','statements','tl','ai'],'read')
    OR (
      private.has_screen_access(p_company_id,'bank','read')
      AND private.is_cash_account(p_company_id,p_account_id)
    )
  ) THEN
    RAISE EXCEPTION 'Read permission for this account screen is required' USING ERRCODE='42501';
  END IF;
  RETURN private.get_account_activity_screen_internal(p_company_id,p_account_id,p_start_date,p_end_date);
END
$$;

REVOKE ALL ON FUNCTION public.create_invoice_draft(integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.delete_invoice_draft(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.issue_invoice(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.create_invoice_return(integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.create_payment(integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.create_payment_batch(integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.reverse_payment(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.void_invoice(integer,integer,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_trial_balance(integer,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_profit_loss(integer,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_balance_sheet(integer,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_stock_valuation(integer,integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_account_activity(integer,integer,date,date) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.create_invoice_draft(integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_invoice_draft(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_invoice_draft(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_invoice(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_invoice_return(integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment(integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_batch(integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_payment(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_invoice(integer,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_journal_entry(integer,date,text,jsonb,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_journal_entry(integer,integer,date,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_trial_balance(integer,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profit_loss(integer,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_balance_sheet(integer,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_stock_valuation(integer,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_activity(integer,integer,date,date) TO authenticated;

-- Do not let the new permission model turn a report grant into audit-log access.
-- audit_logs_read continues to require audit:view, which is not granted here.
