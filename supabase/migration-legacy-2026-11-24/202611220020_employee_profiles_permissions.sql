-- Employee profiles and explicit per-membership permission overrides.
CREATE TABLE public.membership_permissions (
  id bigserial PRIMARY KEY,
  membership_id integer NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  permission varchar(80) NOT NULL,
  is_allowed boolean NOT NULL DEFAULT TRUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_membership_permissions UNIQUE(membership_id,permission)
);
CREATE INDEX ix_membership_permissions_company ON public.membership_permissions(company_id,membership_id);

CREATE TABLE public.employee_profiles (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  username varchar(60) NOT NULL DEFAULT '',
  full_name varchar(160) NOT NULL,
  phone1 varchar(60) NOT NULL DEFAULT '',
  phone2 varchar(60) NOT NULL DEFAULT '',
  governorate varchar(100) NOT NULL DEFAULT '',
  city varchar(100) NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  id_image_path text NOT NULL DEFAULT '',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT TRUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_employee_profiles_username
  ON public.employee_profiles(company_id,lower(username)) WHERE username<>'';
CREATE UNIQUE INDEX uq_employee_profiles_profile
  ON public.employee_profiles(company_id,profile_id) WHERE profile_id IS NOT NULL;
CREATE INDEX ix_employee_profiles_company_active
  ON public.employee_profiles(company_id,is_active);

ALTER TABLE public.membership_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.membership_permissions TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.employee_profiles TO authenticated;
GRANT USAGE,SELECT ON SEQUENCE public.employee_profiles_id_seq TO authenticated;

CREATE POLICY membership_permissions_read ON public.membership_permissions
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.id=membership_id AND m.company_id=public.membership_permissions.company_id
      AND (m.user_id=private.current_profile_id()
        OR private.has_permission(public.membership_permissions.company_id,'user:manage'))
  )
);
CREATE POLICY employee_profiles_read ON public.employee_profiles
FOR SELECT TO authenticated USING (
  profile_id=private.current_profile_id()
  OR private.has_permission(company_id,'user:manage')
);
CREATE POLICY employee_profiles_manage ON public.employee_profiles
FOR ALL TO authenticated
USING (private.has_permission(company_id,'user:manage'))
WITH CHECK (private.has_permission(company_id,'user:manage'));

-- Replace the broad contacts policy with kind-specific permissions for custom
-- employee accounts; legacy fixed roles retain their previous access.
DROP POLICY IF EXISTS contacts_read ON public.contacts;
DROP POLICY IF EXISTS contacts_manage ON public.contacts;
CREATE POLICY contacts_read ON public.contacts FOR SELECT TO authenticated USING (
  private.has_permission(company_id,'contact:view')
  OR (kind='customer' AND private.has_permission(company_id,'customer:view'))
  OR (kind='supplier' AND private.has_permission(company_id,'supplier:view'))
  OR (kind='both' AND private.has_permission(company_id,'customer:view')
                  AND private.has_permission(company_id,'supplier:view'))
);
CREATE POLICY contacts_manage ON public.contacts FOR ALL TO authenticated
USING (
  private.has_permission(company_id,'contact:manage')
  OR (kind='customer' AND private.has_permission(company_id,'customer:manage'))
  OR (kind='supplier' AND private.has_permission(company_id,'supplier:manage'))
  OR (kind='both' AND private.has_permission(company_id,'customer:manage')
                  AND private.has_permission(company_id,'supplier:manage'))
)
WITH CHECK (
  private.has_permission(company_id,'contact:manage')
  OR (kind='customer' AND private.has_permission(company_id,'customer:manage'))
  OR (kind='supplier' AND private.has_permission(company_id,'supplier:manage'))
  OR (kind='both' AND private.has_permission(company_id,'customer:manage')
                  AND private.has_permission(company_id,'supplier:manage'))
);

CREATE OR REPLACE FUNCTION private.has_permission(p_company_id integer,p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (
      SELECT mp.is_allowed
      FROM public.membership_permissions mp
      JOIN public.memberships m ON m.id=mp.membership_id
      JOIN public.companies active_company ON active_company.id=m.company_id AND active_company.is_active
      WHERE m.company_id=p_company_id
        AND m.user_id=private.current_profile_id()
        AND m.is_active
        AND mp.company_id=p_company_id
        AND mp.permission=p_permission
      LIMIT 1
    ),
    (
      SELECT bool_or(
        CASE m.role
          WHEN 'owner' THEN TRUE
          WHEN 'admin' THEN TRUE
          WHEN 'accountant' THEN p_permission = ANY(ARRAY[
            'document:delete','account:manage','settings:manage','contact:view','contact:manage',
            'customer:view','supplier:view','customer:manage','supplier:manage',
            'item:view','item:manage','warehouse:manage','stock:view','stock:manage',
            'production:view','production:manage','invoice:view','invoice:manage',
            'payment:view','payment:manage','journal:manage','report:view','period:manage','audit:view'])
          WHEN 'sales' THEN p_permission = ANY(ARRAY[
            'contact:view','contact:manage','customer:view','supplier:view','customer:manage','supplier:manage',
            'item:view','stock:view','invoice:view','invoice:manage','payment:view','payment:manage','report:view'])
          WHEN 'storekeeper' THEN p_permission = ANY(ARRAY[
            'item:view','item:manage','warehouse:manage','stock:view','stock:manage',
            'production:view','production:manage','contact:view','customer:view','supplier:view','report:view'])
          WHEN 'viewer' THEN p_permission = ANY(ARRAY[
            'contact:view','customer:view','supplier:view','item:view','stock:view',
            'production:view','invoice:view','payment:view','report:view'])
          ELSE FALSE
        END
      )
      FROM public.memberships m
      JOIN public.companies active_company ON active_company.id=m.company_id AND active_company.is_active
      WHERE m.company_id=p_company_id
        AND m.user_id=private.current_profile_id()
        AND m.is_active
    ),
    FALSE
  )
$$;
REVOKE ALL ON FUNCTION private.has_permission(integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.has_permission(integer,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_employee_profile(
  p_company_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_name text;
  v_username text;
  v_row public.employee_profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_actor:=private.current_profile_id();
  IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'user:manage') THEN
    RAISE EXCEPTION 'Employee management permission required' USING ERRCODE='42501';
  END IF;
  v_name:=btrim(COALESCE(p_payload->>'full_name',''));
  v_username:=lower(btrim(COALESCE(p_payload->>'username','')));
  IF v_name='' OR length(v_name)>160 OR (v_username<>'' AND v_username !~ '^[a-z0-9._-]{3,40}$') THEN
    RAISE EXCEPTION 'Valid employee name and username are required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.employee_profiles(
    company_id,username,full_name,phone1,phone2,governorate,city,address,
    id_image_path,permissions,is_active
  ) VALUES(
    p_company_id,v_username,v_name,COALESCE(p_payload->>'phone1',''),
    COALESCE(p_payload->>'phone2',''),COALESCE(p_payload->>'governorate',''),
    COALESCE(p_payload->>'city',''),COALESCE(p_payload->>'address',''),
    COALESCE(p_payload->>'id_image_path',''),COALESCE(p_payload->'permissions','{}'::jsonb),TRUE
  ) RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('employee.create','employee',v_row.id,'إضافة الموظف '||v_row.full_name,
    jsonb_build_object('after',to_jsonb(v_row))::text,v_actor,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

CREATE OR REPLACE FUNCTION public.update_employee_profile(
  p_company_id integer,
  p_employee_id bigint,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_row public.employee_profiles%ROWTYPE;
  v_before public.employee_profiles%ROWTYPE;
  v_name text;
  v_username text;
  v_active boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_actor:=private.current_profile_id();
  IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'user:manage') THEN
    RAISE EXCEPTION 'Employee management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.employee_profiles
  WHERE id=p_employee_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Employee not found' USING ERRCODE='P0002'; END IF;
  IF v_row.profile_id IS NOT NULL AND EXISTS(
    SELECT 1 FROM public.memberships
    WHERE user_id=v_row.profile_id AND company_id=p_company_id AND role IN ('owner','admin')
  ) THEN
    RAISE EXCEPTION 'Owner and administrator accounts cannot be edited as employees' USING ERRCODE='42501';
  END IF;
  v_before:=v_row;
  v_name:=CASE WHEN p_payload ? 'full_name' THEN btrim(COALESCE(p_payload->>'full_name','')) ELSE v_row.full_name END;
  v_username:=CASE WHEN p_payload ? 'username' THEN lower(btrim(COALESCE(p_payload->>'username',''))) ELSE v_row.username END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;
  IF v_name='' OR length(v_name)>160 OR (v_username<>'' AND v_username !~ '^[a-z0-9._-]{3,40}$') THEN
    RAISE EXCEPTION 'Valid employee name and username are required' USING ERRCODE='22023';
  END IF;
  UPDATE public.employee_profiles SET
    username=v_username,full_name=v_name,
    phone1=CASE WHEN p_payload ? 'phone1' THEN COALESCE(p_payload->>'phone1','') ELSE phone1 END,
    phone2=CASE WHEN p_payload ? 'phone2' THEN COALESCE(p_payload->>'phone2','') ELSE phone2 END,
    governorate=CASE WHEN p_payload ? 'governorate' THEN COALESCE(p_payload->>'governorate','') ELSE governorate END,
    city=CASE WHEN p_payload ? 'city' THEN COALESCE(p_payload->>'city','') ELSE city END,
    address=CASE WHEN p_payload ? 'address' THEN COALESCE(p_payload->>'address','') ELSE address END,
    id_image_path=CASE WHEN p_payload ? 'id_image_path' THEN COALESCE(p_payload->>'id_image_path','') ELSE id_image_path END,
    permissions=CASE WHEN p_payload ? 'permissions' THEN COALESCE(p_payload->'permissions','{}'::jsonb) ELSE permissions END,
    is_active=v_active,updated_at=now()
  WHERE id=p_employee_id AND company_id=p_company_id
  RETURNING * INTO v_row;
  IF v_row.profile_id IS NOT NULL THEN
    UPDATE public.memberships SET is_active=v_active
    WHERE user_id=v_row.profile_id AND company_id=p_company_id;
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('employee.update','employee',p_employee_id,'تعديل بيانات الموظف '||v_row.full_name,
    jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,
    v_actor,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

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

-- Private ID-document storage. Object names are company_id/employee_id/file.
GRANT USAGE ON SCHEMA storage TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES(
  'employee-documents','employee-documents',FALSE,5242880,
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT(id) DO UPDATE SET
  public=FALSE,file_size_limit=5242880,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS employee_documents_read ON storage.objects;
CREATE POLICY employee_documents_read ON storage.objects
FOR SELECT TO authenticated USING (
  bucket_id='employee-documents'
  AND name ~ '^[0-9]{1,9}/[0-9]+/'
  AND private.has_permission(CASE WHEN name ~ '^[0-9]{1,9}/' THEN split_part(name,'/',1)::integer ELSE -1 END,'user:manage')
);
DROP POLICY IF EXISTS employee_documents_insert ON storage.objects;
CREATE POLICY employee_documents_insert ON storage.objects
FOR INSERT TO authenticated WITH CHECK (
  bucket_id='employee-documents'
  AND name ~ '^[0-9]{1,9}/[0-9]+/'
  AND private.has_permission(CASE WHEN name ~ '^[0-9]{1,9}/' THEN split_part(name,'/',1)::integer ELSE -1 END,'user:manage')
);
DROP POLICY IF EXISTS employee_documents_update ON storage.objects;
CREATE POLICY employee_documents_update ON storage.objects
FOR UPDATE TO authenticated USING (
  bucket_id='employee-documents'
  AND name ~ '^[0-9]{1,9}/[0-9]+/'
  AND private.has_permission(CASE WHEN name ~ '^[0-9]{1,9}/' THEN split_part(name,'/',1)::integer ELSE -1 END,'user:manage')
) WITH CHECK (
  bucket_id='employee-documents'
  AND name ~ '^[0-9]{1,9}/[0-9]+/'
  AND private.has_permission(CASE WHEN name ~ '^[0-9]{1,9}/' THEN split_part(name,'/',1)::integer ELSE -1 END,'user:manage')
);
DROP POLICY IF EXISTS employee_documents_delete ON storage.objects;
CREATE POLICY employee_documents_delete ON storage.objects
FOR DELETE TO authenticated USING (
  bucket_id='employee-documents'
  AND name ~ '^[0-9]{1,9}/[0-9]+/'
  AND private.has_permission(CASE WHEN name ~ '^[0-9]{1,9}/' THEN split_part(name,'/',1)::integer ELSE -1 END,'user:manage')
);

-- Deleting a draft is a distinct permission from editing/issuing documents.
CREATE OR REPLACE FUNCTION public.delete_invoice_draft(p_company_id integer,p_invoice_id integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_row public.invoices%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL
     OR NOT private.has_permission(p_company_id,'invoice:manage')
     OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Invoice deletion permission required' USING ERRCODE='42501';
  END IF;
  v_actor:=private.current_profile_id();
  SELECT * INTO v_row FROM public.invoices
  WHERE id=p_invoice_id AND company_id=p_company_id
    AND status='draft' AND journal_entry_id IS NULL AND amount_paid=0
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice is not a deletable draft or is unavailable' USING ERRCODE='55000';
  END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('invoice.draft.delete','invoice',p_invoice_id,'حذف مسودة الفاتورة '||v_row.number,
    jsonb_build_object('before',to_jsonb(v_row))::text,v_actor,p_company_id,now());
  DELETE FROM public.invoices WHERE id=p_invoice_id AND company_id=p_company_id;
  RETURN jsonb_build_object('success',true,'id',p_invoice_id);
END
$$;
REVOKE ALL ON FUNCTION public.delete_invoice_draft(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_invoice_draft(integer,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_employee_membership(
  p_company_id integer,
  p_employee_id uuid,
  p_payload jsonb,
  p_permissions jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor integer;
  v_profile_id integer;
  v_employee public.employee_profiles%ROWTYPE;
  v_username text;
  v_name text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_actor:=private.current_profile_id();
  IF v_actor IS NULL OR NOT private.has_permission(p_company_id,'user:manage') THEN
    RAISE EXCEPTION 'Employee account provisioning permission required' USING ERRCODE='42501';
  END IF;
  IF jsonb_typeof(p_permissions) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Employee permissions must be an object' USING ERRCODE='22023';
  END IF;
  v_username:=lower(btrim(COALESCE(p_payload->>'username','')));
  v_name:=btrim(COALESCE(p_payload->>'full_name',''));
  IF v_name='' OR length(v_name)>160 OR v_username !~ '^[a-z0-9._-]{3,40}$' THEN
    RAISE EXCEPTION 'Valid employee name and username are required' USING ERRCODE='22023';
  END IF;
  SELECT id INTO v_profile_id FROM public.profiles WHERE auth_user_id=p_employee_id;
  IF v_profile_id IS NULL THEN RAISE EXCEPTION 'New Auth user profile was not found' USING ERRCODE='P0002'; END IF;
  IF EXISTS(SELECT 1 FROM public.memberships WHERE company_id=p_company_id AND user_id=v_profile_id)
     OR EXISTS(SELECT 1 FROM public.employee_profiles WHERE company_id=p_company_id AND profile_id=v_profile_id) THEN
    RAISE EXCEPTION 'Employee already belongs to this company' USING ERRCODE='23505';
  END IF;

  INSERT INTO public.memberships(user_id,company_id,role,is_active)
  VALUES(v_profile_id,p_company_id,'custom',TRUE);

  INSERT INTO public.employee_profiles(
    company_id,profile_id,username,full_name,phone1,phone2,governorate,city,
    address,id_image_path,permissions,is_active
  ) VALUES(
    p_company_id,v_profile_id,v_username,v_name,
    COALESCE(p_payload->>'phone1',''),COALESCE(p_payload->>'phone2',''),
    COALESCE(p_payload->>'governorate',''),COALESCE(p_payload->>'city',''),
    COALESCE(p_payload->>'address',''),'',p_permissions,TRUE
  ) RETURNING * INTO v_employee;

  PERFORM public.update_employee_permissions(p_company_id,p_employee_id,p_permissions);

  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('employee.create','employee',v_employee.id,'إضافة الموظف '||v_employee.full_name,
    jsonb_build_object('after',to_jsonb(v_employee))::text,v_actor,p_company_id,now());

  RETURN jsonb_build_object(
    'id',v_employee.id,'profile_id',v_profile_id,'user_id',p_employee_id,
    'username',v_username
  );
END
$$;
REVOKE ALL ON FUNCTION public.create_employee_membership(integer,uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_employee_membership(integer,uuid,jsonb,jsonb) TO authenticated;
