-- Chart-of-accounts create/update RPCs: validate hierarchy and protect
-- accounts that already carry posted journal history.
CREATE OR REPLACE FUNCTION public.create_account(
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
  v_code text;
  v_name text;
  v_name_ar text;
  v_type text;
  v_parent integer;
  v_group boolean;
  v_active boolean;
  v_currency text;
  v_description text;
  v_row public.accounts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'account:manage') THEN
    RAISE EXCEPTION 'Account management permission required' USING ERRCODE='42501';
  END IF;
  v_code:=btrim(COALESCE(p_payload->>'code',''));
  v_name:=btrim(COALESCE(p_payload->>'name',''));
  v_name_ar:=btrim(COALESCE(p_payload->>'name_ar',v_name));
  v_type:=COALESCE(p_payload->>'type','');
  v_parent:=NULLIF(p_payload->>'parent_id','')::integer;
  v_group:=COALESCE((p_payload->>'is_group')::boolean,FALSE);
  v_active:=COALESCE((p_payload->>'is_active')::boolean,TRUE);
  v_currency:=upper(COALESCE(NULLIF(p_payload->>'currency',''),
    (SELECT base_currency FROM public.companies WHERE id=p_company_id)));
  v_description:=COALESCE(p_payload->>'description','');

  IF v_code='' OR length(v_code)>20 OR v_name='' OR length(v_name)>160 OR length(v_name_ar)>160 THEN
    RAISE EXCEPTION 'Valid account code and name are required' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('asset','liability','equity','income','expense') THEN
    RAISE EXCEPTION 'Invalid account type' USING ERRCODE='22023';
  END IF;
  IF length(v_currency)<>3 OR length(v_description)>255 THEN
    RAISE EXCEPTION 'Currency must be a 3-letter code and description at most 255 characters' USING ERRCODE='22023';
  END IF;
  IF v_parent IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.accounts WHERE id=v_parent AND company_id=p_company_id AND is_group AND is_active
  ) THEN RAISE EXCEPTION 'Parent account must be an active group in this company' USING ERRCODE='23503'; END IF;

  INSERT INTO public.accounts(code,name,name_ar,type,parent_id,is_group,is_active,currency,description,company_id)
  VALUES(v_code,v_name,v_name_ar,v_type,v_parent,v_group,v_active,v_currency,v_description,p_company_id)
  RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('account.create','account',v_row.id,'إنشاء الحساب '||v_row.code,
    jsonb_build_object('after',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

CREATE OR REPLACE FUNCTION public.update_account(
  p_company_id integer,
  p_account_id integer,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_row public.accounts%ROWTYPE;
  v_before public.accounts%ROWTYPE;
  v_code text;
  v_name text;
  v_name_ar text;
  v_type text;
  v_parent integer;
  v_group boolean;
  v_active boolean;
  v_currency text;
  v_description text;
  v_cycle boolean := FALSE;
  v_has_lines boolean := FALSE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'account:manage') THEN
    RAISE EXCEPTION 'Account management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.accounts
  WHERE id=p_account_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002'; END IF;
  v_before:=v_row;

  v_code:=CASE WHEN p_payload ? 'code' THEN btrim(COALESCE(p_payload->>'code','')) ELSE v_row.code END;
  v_name:=CASE WHEN p_payload ? 'name' THEN btrim(COALESCE(p_payload->>'name','')) ELSE v_row.name END;
  v_name_ar:=CASE WHEN p_payload ? 'name_ar' THEN btrim(COALESCE(p_payload->>'name_ar','')) ELSE v_row.name_ar END;
  v_type:=CASE WHEN p_payload ? 'type' THEN COALESCE(p_payload->>'type','') ELSE v_row.type END;
  v_parent:=CASE WHEN p_payload ? 'parent_id' THEN NULLIF(p_payload->>'parent_id','')::integer ELSE v_row.parent_id END;
  v_group:=CASE WHEN p_payload ? 'is_group' THEN COALESCE((p_payload->>'is_group')::boolean,v_row.is_group) ELSE v_row.is_group END;
  v_active:=CASE WHEN p_payload ? 'is_active' THEN COALESCE((p_payload->>'is_active')::boolean,v_row.is_active) ELSE v_row.is_active END;
  v_currency:=CASE WHEN p_payload ? 'currency' THEN upper(COALESCE(NULLIF(p_payload->>'currency',''),v_row.currency)) ELSE v_row.currency END;
  v_description:=CASE WHEN p_payload ? 'description' THEN COALESCE(p_payload->>'description','') ELSE v_row.description END;

  IF v_code='' OR length(v_code)>20 OR v_name='' OR length(v_name)>160 OR length(v_name_ar)>160 THEN
    RAISE EXCEPTION 'Valid account code and name are required' USING ERRCODE='22023';
  END IF;
  IF v_type NOT IN ('asset','liability','equity','income','expense') THEN
    RAISE EXCEPTION 'Invalid account type' USING ERRCODE='22023';
  END IF;
  IF length(v_currency)<>3 OR length(v_description)>255 THEN
    RAISE EXCEPTION 'Currency must be a 3-letter code and description at most 255 characters' USING ERRCODE='22023';
  END IF;
  IF v_parent=p_account_id THEN RAISE EXCEPTION 'An account cannot be its own parent' USING ERRCODE='22023'; END IF;
  IF v_parent IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.accounts WHERE id=v_parent AND company_id=p_company_id AND is_group AND is_active
  ) THEN RAISE EXCEPTION 'Parent account must be an active group in this company' USING ERRCODE='23503'; END IF;
  IF v_parent IS NOT NULL THEN
    WITH RECURSIVE descendants(id) AS (
      SELECT id FROM public.accounts WHERE company_id=p_company_id AND parent_id=p_account_id
      UNION
      SELECT a.id FROM public.accounts a JOIN descendants d ON a.parent_id=d.id WHERE a.company_id=p_company_id
    )
    SELECT EXISTS(SELECT 1 FROM descendants WHERE id=v_parent) INTO v_cycle;
    IF v_cycle THEN RAISE EXCEPTION 'Moving this account would create a parent cycle' USING ERRCODE='22023'; END IF;
  END IF;
  IF NOT v_group AND EXISTS(
    SELECT 1 FROM public.accounts WHERE company_id=p_company_id AND parent_id=p_account_id
  ) THEN RAISE EXCEPTION 'An account with child accounts must remain a group' USING ERRCODE='23514'; END IF;
  IF NOT v_active AND v_group AND EXISTS(
    SELECT 1 FROM public.accounts WHERE company_id=p_company_id AND parent_id=p_account_id AND is_active
  ) THEN RAISE EXCEPTION 'Deactivate active child accounts before deactivating this group' USING ERRCODE='23514'; END IF;

  SELECT EXISTS(SELECT 1 FROM public.journal_lines WHERE company_id=p_company_id AND account_id=p_account_id)
  INTO v_has_lines;
  IF v_has_lines AND (v_type<>v_row.type OR v_currency<>v_row.currency OR (v_group AND NOT v_row.is_group)) THEN
    RAISE EXCEPTION 'Account type, currency and posting/group status cannot change after journal activity' USING ERRCODE='23514';
  END IF;

  UPDATE public.accounts SET
    code=v_code,name=v_name,name_ar=v_name_ar,type=v_type,parent_id=v_parent,
    is_group=v_group,is_active=v_active,currency=v_currency,description=v_description,updated_at=now()
  WHERE id=p_account_id AND company_id=p_company_id
  RETURNING * INTO v_row;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('account.update','account',p_account_id,'تعديل الحساب '||v_row.code,
    jsonb_build_object('before',to_jsonb(v_before),'after',to_jsonb(v_row))::text,
    v_profile_id,p_company_id,now());
  RETURN to_jsonb(v_row);
END
$$;

REVOKE ALL ON FUNCTION public.create_account(integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_account(integer,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.update_account(integer,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_account(integer,integer,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_account(
  p_company_id integer,
  p_account_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id integer;
  v_row public.accounts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  v_profile_id:=private.current_profile_id();
  IF v_profile_id IS NULL OR NOT private.has_permission(p_company_id,'account:manage') OR NOT private.has_permission(p_company_id,'document:delete') THEN
    RAISE EXCEPTION 'Account management permission required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_row FROM public.accounts
  WHERE id=p_account_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,summary,payload,user_id,company_id,created_at)
  VALUES('account.delete','account',p_account_id,'حذف الحساب '||v_row.code,
    jsonb_build_object('before',to_jsonb(v_row))::text,v_profile_id,p_company_id,now());
  DELETE FROM public.accounts WHERE id=p_account_id AND company_id=p_company_id;
  RETURN jsonb_build_object('id',p_account_id,'deleted',TRUE);
END
$$;
REVOKE ALL ON FUNCTION public.delete_account(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_account(integer,integer) TO authenticated;
