-- Persist every decoded Manager.io object and its native change history in Postgres.
-- The original .manager file remains immutable in the private Storage bucket.
-- Operational ledgers are not changed by this migration or by the decoder workflow.

CREATE TABLE IF NOT EXISTS public.manager_import_source_objects (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  source_file_id bigint NOT NULL REFERENCES public.manager_import_source_files(id) ON DELETE RESTRICT,
  source_object_key uuid NOT NULL,
  source_type_guid uuid NOT NULL,
  source_type varchar(120) NOT NULL,
  source_label text NOT NULL DEFAULT '',
  source_code text NOT NULL DEFAULT '',
  source_timestamp bigint NOT NULL DEFAULT 0,
  source_hash char(64) NOT NULL,
  source_file_sha256 char(64) NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  raw_payload_base64 text NOT NULL DEFAULT '',
  decode_status varchar(24) NOT NULL DEFAULT 'decoded'
    CHECK (decode_status IN ('decoded','unknown_type','decode_error')),
  decode_error text,
  mapping_status varchar(24) NOT NULL DEFAULT 'unreviewed'
    CHECK (mapping_status IN ('unreviewed','reviewed','matched','unmatched','rejected')),
  mapped_entity varchar(60),
  mapped_local_id bigint,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_modified boolean NOT NULL DEFAULT false,
  applied_version integer NOT NULL DEFAULT 0 CHECK (applied_version >= 0),
  applied_at timestamptz,
  applied_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT uq_manager_import_source_object UNIQUE(company_id,job_id,source_object_key)
);

CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_type
  ON public.manager_import_source_objects(company_id,job_id,source_type,source_label);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_code
  ON public.manager_import_source_objects(company_id,job_id,source_code);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_objects_key
  ON public.manager_import_source_objects(company_id,job_id,source_object_key);

CREATE TABLE IF NOT EXISTS public.manager_import_source_object_versions (
  id bigserial PRIMARY KEY,
  source_object_id bigint NOT NULL REFERENCES public.manager_import_source_objects(id) ON DELETE CASCADE,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  payload jsonb NOT NULL,
  changed_by_profile_id integer REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_object_version UNIQUE(source_object_id,version)
);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_object_versions_history
  ON public.manager_import_source_object_versions(company_id,job_id,source_object_id,version DESC);

CREATE TABLE IF NOT EXISTS public.manager_import_source_changes (
  id bigserial PRIMARY KEY,
  company_id integer NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id integer NOT NULL REFERENCES public.import_jobs(id) ON DELETE CASCADE,
  source_file_id bigint NOT NULL REFERENCES public.manager_import_source_files(id) ON DELETE RESTRICT,
  source_change_key uuid NOT NULL,
  source_object_key uuid NOT NULL,
  source_commit_key uuid NOT NULL,
  source_user text NOT NULL DEFAULT '',
  source_timestamp bigint NOT NULL DEFAULT 0,
  content_type_before uuid,
  content_type_after uuid,
  before_payload jsonb,
  after_payload jsonb,
  before_raw_payload_base64 text NOT NULL DEFAULT '',
  after_raw_payload_base64 text NOT NULL DEFAULT '',
  source_hash char(64) NOT NULL,
  source_file_sha256 char(64) NOT NULL,
  decode_status varchar(24) NOT NULL DEFAULT 'decoded'
    CHECK (decode_status IN ('decoded','partial')),
  decode_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_manager_import_source_change UNIQUE(company_id,job_id,source_change_key)
);
CREATE INDEX IF NOT EXISTS ix_manager_import_source_changes_object
  ON public.manager_import_source_changes(company_id,job_id,source_object_key,source_timestamp);

ALTER TABLE public.manager_import_source_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_import_source_object_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manager_import_source_changes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.manager_import_source_objects FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.manager_import_source_object_versions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.manager_import_source_changes FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_objects TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_object_versions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manager_import_source_changes TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_objects_id_seq TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_object_versions_id_seq TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.manager_import_source_changes_id_seq TO service_role;

CREATE OR REPLACE FUNCTION private.capture_manager_import_source_object_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.manager_import_source_object_versions(
    source_object_id,company_id,job_id,version,payload,change_reason
  ) VALUES (
    NEW.id,NEW.company_id,NEW.job_id,NEW.version,NEW.payload,'نسخة المصدر الأصلية'
  )
  ON CONFLICT(source_object_id,version) DO NOTHING;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.capture_manager_import_source_object_version() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS manager_import_source_object_initial_version
  ON public.manager_import_source_objects;
CREATE TRIGGER manager_import_source_object_initial_version
AFTER INSERT ON public.manager_import_source_objects
FOR EACH ROW EXECUTE FUNCTION private.capture_manager_import_source_object_version();

CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_types(
  p_company_id integer,
  p_job_id integer
)
RETURNS TABLE(
  source_type text,
  source_type_guid uuid,
  records bigint,
  decoded bigint,
  modified bigint,
  linked bigint,
  pending_apply bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  RETURN QUERY
  SELECT o.source_type,o.source_type_guid,count(*)::bigint,
         count(*) FILTER (WHERE o.decode_status='decoded')::bigint,
         count(*) FILTER (WHERE o.is_modified)::bigint,
         count(*) FILTER (WHERE o.mapped_entity IS NOT NULL)::bigint,
         count(*) FILTER (WHERE o.mapped_entity IN ('items','contacts','accounts') AND o.version>o.applied_version)::bigint
  FROM public.manager_import_source_objects o
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
  GROUP BY o.source_type,o.source_type_guid
  ORDER BY o.source_type;
END
$$;

CREATE OR REPLACE FUNCTION public.get_manager_import_source_objects(
  p_company_id integer,
  p_job_id integer,
  p_source_type text DEFAULT NULL,
  p_search text DEFAULT '',
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id bigint,
  source_object_key uuid,
  source_type text,
  source_label text,
  source_code text,
  source_timestamp bigint,
  payload jsonb,
  decode_status text,
  decode_error text,
  mapping_status text,
  version integer,
  is_modified boolean,
  updated_at timestamptz,
  mapped_entity text,
  mapped_local_id bigint,
  applied_version integer,
  applied_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_search text := lower(btrim(coalesce(p_search,'')));
  v_limit integer := greatest(1,least(coalesce(p_limit,50),200));
  v_offset integer := greatest(coalesce(p_offset,0),0);
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  RETURN QUERY
  SELECT o.id,o.source_object_key,o.source_type,o.source_label,o.source_code,
         o.source_timestamp,o.payload,o.decode_status,o.decode_error,
         o.mapping_status,o.version,o.is_modified,o.updated_at,
         o.mapped_entity,o.mapped_local_id,o.applied_version,o.applied_at
  FROM public.manager_import_source_objects o
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
    AND (p_source_type IS NULL OR o.source_type=p_source_type)
    AND (
      v_search=''
      OR o.source_label ILIKE '%'||v_search||'%'
      OR o.source_code ILIKE '%'||v_search||'%'
      OR o.source_object_key::text ILIKE '%'||v_search||'%'
      OR o.payload::text ILIKE '%'||v_search||'%'
    )
  ORDER BY o.source_type,o.source_label,o.source_code,o.id
  LIMIT v_limit OFFSET v_offset;
END
$$;

CREATE OR REPLACE FUNCTION public.update_manager_import_source_object(
  p_company_id integer,
  p_job_id integer,
  p_source_object_key uuid,
  p_payload jsonb,
  p_expected_version integer,
  p_change_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_object public.manager_import_source_objects%ROWTYPE;
  v_profile_id integer;
  v_next_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  IF coalesce(jsonb_typeof(p_payload),'') <> 'object' THEN
    RAISE EXCEPTION 'Source object payload must be a JSON object' USING ERRCODE='22023';
  END IF;
  IF pg_column_size(p_payload) > 1048576 THEN
    RAISE EXCEPTION 'Source object payload exceeds the 1 MB editing limit' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_object
  FROM public.manager_import_source_objects
  WHERE company_id=p_company_id AND job_id=p_job_id
    AND source_object_key=p_source_object_key
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Manager source object not found' USING ERRCODE='P0002';
  END IF;
  IF v_object.version <> p_expected_version THEN
    RAISE EXCEPTION 'Source object changed since it was opened; reload before saving'
      USING ERRCODE='40001';
  END IF;

  v_profile_id:=private.current_profile_id();
  v_next_version:=v_object.version+1;

  INSERT INTO public.manager_import_source_object_versions(
    source_object_id,company_id,job_id,version,payload,
    changed_by_profile_id,change_reason
  ) VALUES (
    v_object.id,p_company_id,p_job_id,v_next_version,p_payload,
    v_profile_id,left(coalesce(p_change_reason,''),500)
  );

  UPDATE public.manager_import_source_objects
  SET payload=p_payload,
      source_label=COALESCE(
        NULLIF(concat_ws(' - ',NULLIF(p_payload->>'ItemCode',''),NULLIF(p_payload->>'ItemName','')),''),
        NULLIF(p_payload->>'Name',''),
        NULLIF(p_payload->>'CustomerName',''),
        NULLIF(p_payload->>'SupplierName',''),
        NULLIF(p_payload->>'ContactName',''),
        NULLIF(p_payload->>'AccountName',''),
        NULLIF(p_payload->>'Title',''),
        NULLIF(p_payload->>'Reference',''),
        NULLIF(p_payload->>'Number',''),
        source_label
      ),
      source_code=COALESCE(
        NULLIF(p_payload->>'ItemCode',''),
        NULLIF(p_payload->>'Code',''),
        NULLIF(p_payload->>'Reference',''),
        NULLIF(p_payload->>'Number',''),
        source_code
      ),
      version=v_next_version,is_modified=true,
      updated_by_profile_id=v_profile_id,updated_at=now()
  WHERE id=v_object.id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'success',true,'id',v_object.id,'source_object_key',p_source_object_key,
    'version',v_next_version,'updated_at',now(),'is_modified',true
  );
END
$$;

CREATE OR REPLACE FUNCTION public.get_manager_import_source_object_versions(
  p_company_id integer,
  p_job_id integer,
  p_source_object_key uuid
)
RETURNS TABLE(
  version integer,
  payload jsonb,
  changed_by_profile_id integer,
  change_reason text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT v.version,v.payload,v.changed_by_profile_id,v.change_reason,v.created_at
  FROM public.manager_import_source_object_versions v
  JOIN public.manager_import_source_objects o ON o.id=v.source_object_id
  WHERE v.company_id=p_company_id AND v.job_id=p_job_id
    AND o.source_object_key=p_source_object_key
  ORDER BY v.version DESC;
END
$$;

CREATE OR REPLACE FUNCTION public.link_manager_import_source_objects_to_masters(
  p_company_id integer,
  p_job_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $link$
DECLARE
  v_items integer:=0;
  v_contacts integer:=0;
  v_accounts integer:=0;
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required for source-object linking' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.import_jobs
    WHERE id=p_job_id AND company_id=p_company_id AND source='manager_local_file'
  ) THEN
    RAISE EXCEPTION 'Manager import job not found' USING ERRCODE='P0002';
  END IF;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='items',mapped_local_id=m.item_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'items' OR o.mapped_local_id IS DISTINCT FROM m.item_id THEN NULL ELSE o.applied_by_profile_id END
  FROM public.manager_import_item_master m
  WHERE m.company_id=p_company_id AND m.job_id=p_job_id
    AND m.item_id IS NOT NULL
    AND o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type='InventoryItem' AND o.decode_status='decoded'
    AND lower(o.source_object_key::text)=lower(m.source_object_key);
  GET DIAGNOSTICS v_items=ROW_COUNT;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='contacts',mapped_local_id=m.contact_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'contacts' OR o.mapped_local_id IS DISTINCT FROM m.contact_id THEN NULL ELSE o.applied_by_profile_id END
  FROM public.manager_import_contact_master m
  WHERE m.company_id=p_company_id AND m.job_id=p_job_id
    AND m.contact_id IS NOT NULL
    AND o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type IN ('Customer','Supplier') AND o.decode_status='decoded'
    AND lower(o.source_object_key::text)=lower(m.source_object_key);
  GET DIAGNOSTICS v_contacts=ROW_COUNT;

  UPDATE public.manager_import_source_objects o
  SET mapped_entity='accounts',mapped_local_id=m.account_id,mapping_status='matched',
      applied_version=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN 0 ELSE o.applied_version END,
      applied_at=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN NULL ELSE o.applied_at END,
      applied_by_profile_id=CASE WHEN o.mapped_entity IS DISTINCT FROM 'accounts' OR o.mapped_local_id IS DISTINCT FROM m.account_id THEN NULL ELSE o.applied_by_profile_id END
  FROM (
    SELECT lower(a.source_name) AS source_key,min(a.account_id) AS account_id,min(a.account_class) AS account_class
    FROM public.manager_import_account_maps a
    WHERE a.company_id=p_company_id AND a.job_id=p_job_id
    GROUP BY lower(btrim(a.source_name))
    HAVING count(DISTINCT a.account_id)=1
       AND count(DISTINCT lower(btrim(a.source_name)))=1
       AND count(DISTINCT a.account_class)=1
  ) m
  WHERE o.company_id=p_company_id AND o.job_id=p_job_id
    AND o.source_type IN ('BalanceSheetAccount','ProfitAndLossStatementAccount','BankOrCashAccount')
    AND o.decode_status='decoded'
    AND (
      lower(btrim(o.source_label))=m.source_key
      OR lower(btrim(o.source_code))=m.source_key
      OR lower(btrim(o.payload->>'Name'))=m.source_key
      OR lower(btrim(concat_ws(' - ',NULLIF(o.source_code,''),NULLIF(o.payload->>'Name',''))))=m.source_key
    )
    AND (
      (o.source_type='BankOrCashAccount' AND m.account_class='asset')
      OR (o.source_type='BalanceSheetAccount' AND m.account_class IN ('asset','liability','equity'))
      OR (o.source_type='ProfitAndLossStatementAccount' AND m.account_class IN ('income','expense'))
    )
    AND (
      SELECT count(DISTINCT lower(a2.source_name))
      FROM public.manager_import_account_maps a2
      WHERE a2.company_id=p_company_id AND a2.job_id=p_job_id
        AND a2.account_id=m.account_id
    )=1
    AND (
      SELECT count(*)
      FROM public.manager_import_source_objects o2
      WHERE o2.company_id=p_company_id AND o2.job_id=p_job_id
        AND o2.source_type IN ('BalanceSheetAccount','ProfitAndLossStatementAccount','BankOrCashAccount')
        AND o2.decode_status='decoded'
        AND (
          lower(btrim(o2.source_label))=m.source_key
          OR lower(btrim(o2.source_code))=m.source_key
          OR lower(btrim(o2.payload->>'Name'))=m.source_key
          OR lower(btrim(concat_ws(' - ',NULLIF(o2.source_code,''),NULLIF(o2.payload->>'Name',''))))=m.source_key
        )
        AND (
          (o2.source_type='BankOrCashAccount' AND m.account_class='asset')
          OR (o2.source_type='BalanceSheetAccount' AND m.account_class IN ('asset','liability','equity'))
          OR (o2.source_type='ProfitAndLossStatementAccount' AND m.account_class IN ('income','expense'))
        )
    )=1;
  GET DIAGNOSTICS v_accounts=ROW_COUNT;

  RETURN jsonb_build_object(
    'success',true,'items_linked',v_items,'contacts_linked',v_contacts,'accounts_linked',v_accounts
  );
END
$link$;

CREATE OR REPLACE FUNCTION public.apply_manager_import_source_object(
  p_company_id integer,
  p_job_id integer,
  p_source_object_key uuid,
  p_expected_version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $apply$
DECLARE
  v_object public.manager_import_source_objects%ROWTYPE;
  v_item public.items%ROWTYPE;
  v_contact public.contacts%ROWTYPE;
  v_account public.accounts%ROWTYPE;
  v_profile_id integer;
  v_item_payload jsonb;
  v_contact_payload jsonb;
  v_account_payload jsonb;
  v_unit_id integer;
  v_unit_matches integer;
  v_result jsonb;
  v_name text;
  v_phone text;
  v_address text;
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_permission(p_company_id,'settings:manage') THEN
    RAISE EXCEPTION 'Manager import settings permission required' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_object
  FROM public.manager_import_source_objects
  WHERE company_id=p_company_id AND job_id=p_job_id
    AND source_object_key=p_source_object_key
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Manager source object not found' USING ERRCODE='P0002'; END IF;
  IF v_object.version <> p_expected_version THEN
    RAISE EXCEPTION 'Source object changed since it was opened; reload before applying'
      USING ERRCODE='40001';
  END IF;
  IF v_object.decode_status <> 'decoded' THEN
    RAISE EXCEPTION 'Partially decoded Manager source objects cannot be applied to operational records'
      USING ERRCODE='22023';
  END IF;
  IF v_object.mapped_entity IS NULL OR v_object.mapped_local_id IS NULL THEN
    RAISE EXCEPTION 'This Manager source object is not linked to an MSFactory master record' USING ERRCODE='22023';
  END IF;
  IF v_object.applied_version=v_object.version THEN
    RETURN jsonb_build_object('success',true,'already_applied',true,
      'applied_version',v_object.applied_version,'mapped_entity',v_object.mapped_entity,
      'mapped_local_id',v_object.mapped_local_id);
  END IF;

  v_profile_id:=private.current_profile_id();

  IF v_object.mapped_entity='items' AND v_object.source_type='InventoryItem' THEN
    IF NOT private.has_permission(p_company_id,'item:manage') THEN
      RAISE EXCEPTION 'Item management permission required to apply this source record' USING ERRCODE='42501';
    END IF;
    SELECT * INTO v_item FROM public.items
    WHERE id=v_object.mapped_local_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Linked MSFactory item no longer exists' USING ERRCODE='P0002'; END IF;

    v_item_payload:=jsonb_strip_nulls(jsonb_build_object(
      'code',COALESCE(NULLIF(btrim(v_object.payload->>'ItemCode'),''),v_item.code),
      'name',COALESCE(NULLIF(btrim(v_object.payload->>'ItemName'),''),v_item.name),
      'name_ar',CASE WHEN COALESCE(v_object.payload->>'ItemName','') ~ '[ء-ي]'
        THEN NULLIF(btrim(v_object.payload->>'ItemName'),'') ELSE NULL END,
      'is_active',CASE WHEN v_object.payload ? 'Inactive'
        THEN NOT COALESCE((v_object.payload->>'Inactive')::boolean,false) ELSE NULL END,
      'purchase_price',CASE WHEN COALESCE((v_object.payload->>'HasDefaultPurchaseUnitPrice')::boolean,false)
        THEN NULLIF(v_object.payload->>'DefaultPurchaseUnitPrice','')::numeric ELSE NULL END,
      'sale_price',CASE WHEN COALESCE((v_object.payload->>'HasDefaultSalesUnitPrice')::boolean,false)
        THEN NULLIF(v_object.payload->>'DefaultSalesUnitPrice','')::numeric ELSE NULL END,
      'reorder_level',CASE WHEN COALESCE((v_object.payload->>'ReorderPoint')::boolean,false)
        THEN NULLIF(v_object.payload->>'QtyDesired','')::numeric ELSE NULL END,
      'description',NULLIF(v_object.payload->>'Description','')
    ));

    IF NULLIF(btrim(v_object.payload->>'UnitName'),'') IS NOT NULL THEN
      SELECT count(DISTINCT u.id)::integer,min(u.id)
      INTO v_unit_matches,v_unit_id
      FROM public.units_of_measure u
      WHERE u.company_id=p_company_id AND u.is_active
        AND (
          lower(u.code)=lower(btrim(v_object.payload->>'UnitName'))
          OR lower(u.name)=lower(btrim(v_object.payload->>'UnitName'))
          OR lower(u.name_ar)=lower(btrim(v_object.payload->>'UnitName'))
        );
      IF v_unit_matches=1 THEN
        v_item_payload:=v_item_payload||jsonb_build_object('base_unit_id',v_unit_id);
      END IF;
    END IF;

    v_result:=public.update_item(p_company_id,v_object.mapped_local_id::integer,v_item_payload);

  ELSIF v_object.mapped_entity='accounts' AND v_object.source_type IN ('BalanceSheetAccount','ProfitAndLossStatementAccount','BankOrCashAccount') THEN
    IF NOT private.has_permission(p_company_id,'account:manage') THEN
      RAISE EXCEPTION 'Account management permission required to apply this source record' USING ERRCODE='42501';
    END IF;
    SELECT * INTO v_account FROM public.accounts
    WHERE id=v_object.mapped_local_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Linked MSFactory account no longer exists' USING ERRCODE='P0002'; END IF;

    v_account_payload:=jsonb_strip_nulls(jsonb_build_object(
      'code',COALESCE(NULLIF(btrim(v_object.payload->>'Code'),''),v_account.code),
      'name',COALESCE(NULLIF(btrim(v_object.payload->>'Name'),''),v_account.name),
      'name_ar',CASE WHEN COALESCE(v_object.payload->>'Name','') ~ '[ء-ي]'
        THEN NULLIF(btrim(v_object.payload->>'Name'),'') ELSE NULL END,
      'is_active',CASE WHEN v_object.payload ? 'Inactive'
        THEN NOT COALESCE((v_object.payload->>'Inactive')::boolean,false) ELSE NULL END,
      'description',COALESCE(
        NULLIF(btrim(v_object.payload->>'Description'),''),
        NULLIF(btrim(v_object.payload->>'Obsolete_Notes'),'')
      )
    ));
    v_result:=public.update_account(p_company_id,v_object.mapped_local_id::integer,v_account_payload);

  ELSIF v_object.mapped_entity='contacts' AND v_object.source_type IN ('Customer','Supplier') THEN
    IF NOT private.has_permission(p_company_id,'contact:manage') THEN
      RAISE EXCEPTION 'Contact management permission required to apply this source record' USING ERRCODE='42501';
    END IF;
    SELECT * INTO v_contact FROM public.contacts
    WHERE id=v_object.mapped_local_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Linked MSFactory contact no longer exists' USING ERRCODE='P0002'; END IF;

    v_name:=COALESCE(NULLIF(btrim(v_object.payload->>'Name'),''),v_contact.name);
    v_phone:=COALESCE(
      NULLIF(btrim(v_object.payload->>'Obsolete_Telephone'),''),
      NULLIF(btrim(v_object.payload->>'Obsolete_Mobile'),''),
      v_contact.phone
    );
    v_address:=CASE WHEN v_object.source_type='Customer' THEN
      COALESCE(NULLIF(btrim(v_object.payload->>'BillingAddress'),''),NULLIF(btrim(v_object.payload->>'DeliveryAddress'),''),v_contact.address)
      ELSE COALESCE(NULLIF(btrim(v_object.payload->>'Address'),''),v_contact.address)
    END;

    v_contact_payload:=jsonb_strip_nulls(jsonb_build_object(
      'name',v_name,
      'email',COALESCE(NULLIF(lower(btrim(v_object.payload->>'Email')),''),v_contact.email),
      'phone',v_phone,
      'address',v_address,
      'tax_number',COALESCE(NULLIF(btrim(v_object.payload->>'Obsolete_BusinessIdentifier'),''),v_contact.tax_number),
      'credit_limit',CASE WHEN v_object.payload ? 'CreditLimit'
        THEN NULLIF(v_object.payload->>'CreditLimit','')::numeric ELSE NULL END,
      'payment_terms_days',CASE WHEN v_object.source_type='Customer'
        AND COALESCE((v_object.payload->>'HasDefaultDueDateDays')::boolean,false)
        THEN NULLIF(v_object.payload->>'DefaultDueDateDays','')::integer ELSE NULL END,
      'is_active',CASE WHEN v_object.payload ? 'Inactive'
        THEN NOT COALESCE((v_object.payload->>'Inactive')::boolean,false) ELSE NULL END
    ));
    v_result:=public.update_contact(p_company_id,v_object.mapped_local_id::integer,v_contact_payload);
  ELSE
    RAISE EXCEPTION 'Applying this Manager source type is not supported yet' USING ERRCODE='22023';
  END IF;

  UPDATE public.manager_import_source_objects
  SET applied_version=version,applied_at=now(),applied_by_profile_id=v_profile_id
  WHERE id=v_object.id AND company_id=p_company_id;

  RETURN jsonb_build_object(
    'success',true,'mapped_entity',v_object.mapped_entity,
    'mapped_local_id',v_object.mapped_local_id,'applied_version',v_object.version,
    'record',v_result
  );
END
$apply$;

REVOKE ALL ON FUNCTION public.get_manager_import_source_object_types(integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_manager_import_source_object(integer,integer,uuid,jsonb,integer,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_manager_import_source_object_versions(integer,integer,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.apply_manager_import_source_object(integer,integer,uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_object_types(integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_objects(integer,integer,text,text,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_manager_import_source_object(integer,integer,uuid,jsonb,integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_manager_import_source_object_versions(integer,integer,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.link_manager_import_source_objects_to_masters(integer,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_manager_import_source_object(integer,integer,uuid,integer) TO authenticated;

COMMENT ON TABLE public.manager_import_source_objects IS
  'Decoded, editable JSON working copy of every object in a Manager.io .manager database; raw source bytes and original file remain immutable.';
COMMENT ON TABLE public.manager_import_source_object_versions IS
  'Append-only versions of Manager source object payloads edited in the MSFactory review archive.';
COMMENT ON TABLE public.manager_import_source_changes IS
  'Decoded native Changes history from the Manager.io SQLite source database; never writes to operational ledgers.';
