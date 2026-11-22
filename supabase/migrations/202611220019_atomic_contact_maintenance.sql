CREATE OR REPLACE FUNCTION private.can_manage_contact(p_company_id integer,p_kind text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE p_kind
    WHEN 'customer' THEN private.has_permission(p_company_id,'contact:manage')
      OR private.has_permission(p_company_id,'customer:manage')
    WHEN 'supplier' THEN private.has_permission(p_company_id,'contact:manage')
      OR private.has_permission(p_company_id,'supplier:manage')
    WHEN 'both' THEN private.has_permission(p_company_id,'contact:manage')
      OR (private.has_permission(p_company_id,'customer:manage')
        AND private.has_permission(p_company_id,'supplier:manage'))
    ELSE FALSE
  END
$$;
REVOKE ALL ON FUNCTION private.can_manage_contact(integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.can_manage_contact(integer,text) TO authenticated;

-- Contact CRUD through audited, tenant-scoped RPCs. This preserves the
-- legacy customer/supplier form while preventing invalid contact identities.
CREATE OR REPLACE FUNCTION public.create_contact(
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
  v_row public.contacts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Contact management permission required' USING ERRCODE='42501';
  END IF;
  v_name:=btrim(COALESCE(p_payload->>'name',''));
  v_kind:=COALESCE(p_payload->>'kind','customer');
  v_email:=lower(btrim(COALESCE(p_payload->>'email','')));
  v_phone:=btrim(COALESCE(p_payload->>'phone',''));
  v_address:=COALESCE(p_payload->>'address','');
  v_tax:=btrim(COALESCE(p_payload->>'tax_number',''));
  v_governorate:=btrim(COALESCE(p_payload->>'governorate',''));
  v_city:=btrim(COALESCE(p_payload->>'city',''));
  v_trade:=COALESCE(p_payload->>'trade_type','r');
  v_portal:=NULLIF(p_payload->>'portal_user_id','')::integer;
  v_credit:=COALESCE((p_payload->>'credit_limit')::numeric,0);
  v_terms:=COALESCE((p_payload->>'payment_terms_days')::integer,30);
  v_active:=COALESCE((p_payload->>'is_active')::boolean,TRUE);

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
  IF NOT private.can_manage_contact(p_company_id,v_kind) THEN
    RAISE EXCEPTION 'Permission to manage this contact type is required' USING ERRCODE='42501';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.contacts
    WHERE company_id=p_company_id AND (lower(name)=lower(v_name) OR (v_phone<>'' AND phone=v_phone))
  ) THEN RAISE EXCEPTION 'A contact with this name or phone already exists' USING ERRCODE='23505'; END IF;

  INSERT INTO public.contacts(
    name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,
    payment_terms_days,is_active,governorate,city,trade_type,company_id
  ) VALUES(
    v_name,v_kind,v_email,v_phone,v_address,v_tax,v_portal,v_credit,
    v_terms,v_active,v_governorate,v_city,v_trade,p_company_id
  ) RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('contact.create','contact',v_row.id,'إنشاء جهة اتصال '||v_row.name,
    jsonb_build_object('after',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

CREATE OR REPLACE FUNCTION public.update_contact(
  p_company_id integer,
  p_contact_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'contact:manage') THEN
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
$$;

REVOKE ALL ON FUNCTION public.create_contact(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_contact(integer,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.update_contact(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_contact(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_contact(
  p_company_id integer,
  p_contact_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_row public.contacts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'contact:manage') THEN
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
$$;

REVOKE ALL ON FUNCTION public.delete_contact(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_contact(integer,integer) TO authenticated;
