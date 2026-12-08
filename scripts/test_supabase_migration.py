"""Local PostgreSQL integration checks for Supabase migrations, Auth mapping and RLS."""
from __future__ import annotations

import hashlib
import json
import os
import urllib.parse
import uuid
from datetime import date, timedelta
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict, make_conninfo

ROOT = Path(__file__).resolve().parents[1]
# Default: validate the checked-in active migration chain. Reconciliation CI can
# supply multiple ordered directories (recovered remote history + forward deltas)
# without changing the active Supabase migration path.
MIGRATION_DIRS = [
    ROOT / part
    for part in os.environ.get("MSFACTORY_MIGRATION_DIRS", "supabase/migrations").split(os.pathsep)
    if part
]
MIGRATIONS = sorted(
    (path for directory in MIGRATION_DIRS for path in directory.glob("*.sql")),
    key=lambda path: path.name,
)


def unpack_json(value):
    return json.loads(value) if isinstance(value, str) else value


def validate_migration_test_connection(base_url: str) -> dict[str, str]:
    """Return explicit local disposable connection params or refuse destructive setup."""
    parts = urllib.parse.urlsplit(base_url)
    if parts.scheme not in {"postgres", "postgresql"}:
        raise RuntimeError(
            "Refusing to rebuild the migration test database without an explicit PostgreSQL URI."
        )
    query = urllib.parse.parse_qs(parts.query, keep_blank_values=True)
    allowed_hosts = {"localhost", "127.0.0.1", "::1"}
    uri_hosts = []
    if parts.hostname:
        uri_hosts.append(parts.hostname.lower())
    for key in ("host", "hostaddr"):
        for value in query.get(key, []):
            uri_hosts.extend(
                host.strip().lower()
                for host in value.split(",")
                if host.strip()
            )
    if not uri_hosts or any(host not in allowed_hosts for host in uri_hosts):
        raise RuntimeError(
            "Refusing to drop/create the migration test database on a non-local PostgreSQL host."
        )
    if query.get("service") or query.get("servicefile"):
        raise RuntimeError(
            "Refusing to drop/create the migration test database through a PostgreSQL service definition."
        )
    if "dbname" in query and (
        any(not value for value in query["dbname"])
        or len(query["dbname"]) != 1
    ):
        raise RuntimeError(
            "Refusing to drop/create the migration test database with ambiguous or empty database overrides."
        )
    databases = [
        urllib.parse.unquote(value)
        for value in [parts.path.lstrip("/"), *query.get("dbname", [])]
        if value
    ]
    if (
        not databases
        or any(not database.endswith("_test") for database in databases)
        or len(set(databases)) != 1
    ):
        raise RuntimeError(
            "Refusing to drop/create the migration test database unless every explicit database name "
            "is identical and ends in '_test'."
        )
    params = conninfo_to_dict(base_url)
    test_hosts = [
        host.strip().lower()
        for key in ("host", "hostaddr")
        for host in (params.get(key) or "").split(",")
        if host.strip()
    ]
    if not test_hosts or any(host not in allowed_hosts for host in test_hosts):
        raise RuntimeError(
            "Refusing to drop/create the migration test database on a non-local PostgreSQL host."
        )
    if params.get("service") or params.get("servicefile") or params.get("dbname") != "msfactory_test":
        raise RuntimeError(
            "Refusing to drop/create the migration test database unless it resolves to the explicit "
            "local 'msfactory_test' database without a service definition."
        )
    return params

def main() -> None:
    base_url = os.environ["MSFACTORY_DATABASE_URL"].replace("postgresql+psycopg://", "postgresql://", 1)
    params = validate_migration_test_connection(base_url)
    params["dbname"] = "postgres"
    admin_url = make_conninfo(**params)
    with psycopg.connect(admin_url, autocommit=True) as admin:
        admin.execute("DROP DATABASE IF EXISTS msfactory_supabase_test WITH (FORCE)")
        admin.execute("CREATE DATABASE msfactory_supabase_test")

    params["dbname"] = "msfactory_supabase_test"
    test_url = make_conninfo(**params)
    migration_sqls = [path.read_text(encoding="utf-8") for path in MIGRATIONS]
    assert migration_sqls, "No Supabase migrations were generated"
    legacy_item_id = None
    print(f"Supabase migration directories: {[str(path) for path in MIGRATION_DIRS]}")
    print(f"Supabase migration count: {len(MIGRATIONS)}; first={MIGRATIONS[0].name}; last={MIGRATIONS[-1].name}")

    with psycopg.connect(test_url) as conn:
        current_database = conn.execute("SELECT current_database()").fetchone()[0]
        existing_accounts = conn.execute("SELECT to_regclass('public.accounts')").fetchone()[0]
        print(f"Disposable migration target: {current_database}; accounts_before={existing_accounts}")
        if current_database != "msfactory_supabase_test" or existing_accounts is not None:
            raise RuntimeError("Disposable Supabase migration database was not empty before replay")
        # Roles are cluster-wide, so a second run on the same cluster would
        # otherwise abort here before the database-specific checks start.
        for role, options in (
            ("postgres", "NOLOGIN"),
            ("anon", "NOLOGIN"),
            ("authenticated", "NOLOGIN"),
            ("service_role", "NOLOGIN BYPASSRLS"),
        ):
            exists = conn.execute(
                "SELECT 1 FROM pg_roles WHERE rolname=%s", (role,)
            ).fetchone()
            if not exists:
                conn.execute(f"CREATE ROLE {role} {options}")
        conn.execute("CREATE SCHEMA auth")
        conn.execute("GRANT USAGE ON SCHEMA auth TO authenticated")
        conn.execute("CREATE SCHEMA storage")
        # Supabase Storage provides this helper in production; mirror its
        # folder-segment behavior in the disposable PostgreSQL test database.
        conn.execute("""
            CREATE FUNCTION storage.foldername(object_name text)
            RETURNS text[]
            LANGUAGE sql
            IMMUTABLE
            STRICT
            AS 'SELECT (string_to_array(object_name, ''/''))[1:array_length(string_to_array(object_name, ''/''), 1) - 1]'
        """)
        conn.execute("""
            CREATE TABLE storage.buckets (
              id text PRIMARY KEY,
              name text NOT NULL,
              public boolean NOT NULL DEFAULT FALSE,
              file_size_limit bigint,
              allowed_mime_types text[]
            )
        """)
        conn.execute("""
            CREATE TABLE storage.objects (
              id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
              bucket_id text NOT NULL REFERENCES storage.buckets(id),
              name text NOT NULL,
              owner_id uuid
            )
        """)
        conn.execute("ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY")
        conn.execute("""
            CREATE TABLE auth.users (
              id uuid PRIMARY KEY,
              email text,
              raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
            )
        """)
        conn.execute("""
            CREATE FUNCTION auth.uid() RETURNS uuid
            LANGUAGE sql STABLE
            AS $$
              SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
            $$
        """)
        for migration_path, migration_sql in zip(MIGRATIONS, migration_sqls, strict=True):
            # Seed a legacy Manager product before the item-type guard is
            # installed. The recovered baseline has already seeded company 1.
            if migration_path.name.endswith("_items_item_type_integrity.sql"):
                legacy_item_id = conn.execute(
                    """INSERT INTO public.items(
                         code,name,name_ar,description,item_type,track_inventory,has_variants,
                         purchase_price,sale_price,reorder_level,image_url,notes,is_active,company_id
                       ) VALUES(
                         'CI-LEGACY-PRODUCT','Legacy product','صنف قديم','',
                         'product',FALSE,FALSE,0,0,0,'','',TRUE,1
                       ) RETURNING id"""
                ).fetchone()[0]
            try:
                conn.execute(migration_sql, prepare=False)
            except psycopg.Error as exc:
                raise RuntimeError(f"Failed while applying migration {migration_path.name}: {exc}") from exc
            if migration_path.name.endswith("_202611220001_supabase_auth_schema_rls.sql") or migration_path.name == "202611220001_supabase_auth_schema_rls.sql":
                # Later Manager.io data migrations are intentionally scoped to
                # the already-existing company 1 in the target project. Seed
                # that tenant in this disposable database before replaying
                # those migrations; production data is never touched here.
                conn.execute("""
                    INSERT INTO public.companies(
                      id,name,legal_name,tax_number,commercial_register,
                      country,base_currency,timezone,is_active
                    ) VALUES (
                      1,'MS Factory Test','MS Factory Test','','',
                      'EG','EGP','Africa/Cairo',TRUE
                    ) ON CONFLICT(id) DO NOTHING
                """)
                conn.execute(
                    "SELECT setval(pg_get_serial_sequence('public.companies','id'),"
                    "GREATEST((SELECT COALESCE(MAX(id),1) FROM public.companies),1),TRUE)"
                )
        conn.commit()

        required_editability_indexes = {
            "ix_invoice_lines_company_source_line_id",
            "ix_manager_import_postings_company_record",
            "ix_manager_import_postings_company_job_staging_type",
        }
        actual_editability_indexes = {
            row[0] for row in conn.execute(
                """SELECT indexname FROM pg_indexes
                   WHERE schemaname='public'
                     AND indexname = ANY(%s)""",
                (list(required_editability_indexes),),
            ).fetchall()
        }
        if actual_editability_indexes != required_editability_indexes:
            raise RuntimeError(
                "Manager invoice editability indexes are missing: "
                f"{required_editability_indexes - actual_editability_indexes}"
            )

        if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
            # Consolidated SELECT policies must preserve the original read OR
            # semantics while preventing read grants from leaking into writes.
            read_policy_tables = (
                "company_settings", "employee_profiles", "fiscal_periods", "import_jobs",
                "item_groups", "item_variants", "items", "profiles", "tax_codes",
                "units_of_measure", "warehouses",
            )
            for table_name in read_policy_tables:
                select_policies = conn.execute(
                    """SELECT policyname,cmd,permissive,qual
                       FROM pg_policies
                       WHERE schemaname='public' AND tablename=%s
                         AND 'authenticated'=ANY(roles)
                         AND cmd IN ('SELECT','ALL')
                         AND permissive='PERMISSIVE'""",
                    (table_name,),
                ).fetchall()
                if len(select_policies) != 1 or select_policies[0][1] != "SELECT":
                    raise RuntimeError(
                        f"{table_name} must have exactly one authenticated permissive SELECT policy; "
                        f"found {select_policies}"
                    )
            expected_read_fragments = {
                "company_settings": ("is_company_member", "settings:manage"),
                "employee_profiles": ("current_profile_id", "user:manage", "has_screen_access"),
                "fiscal_periods": ("has_any_screen_access", "period:manage"),
                "import_jobs": ("account:manage", "settings:manage"),
                "item_groups": ("has_any_screen_access", "item:manage"),
                "item_variants": ("has_any_screen_access", "item:manage"),
                "items": ("has_any_screen_access", "item:manage"),
                "profiles": ("can_view_profile", "has_screen_access"),
                "tax_codes": ("invoice:view", "account:manage"),
                "units_of_measure": ("has_any_screen_access", "item:manage"),
                "warehouses": ("has_any_screen_access", "warehouse:manage"),
            }
            for table_name, fragments in expected_read_fragments.items():
                read_qual = conn.execute(
                    """SELECT qual FROM pg_policies
                       WHERE schemaname='public' AND tablename=%s
                         AND 'authenticated'=ANY(roles) AND cmd='SELECT'
                         AND permissive='PERMISSIVE'""",
                    (table_name,),
                ).fetchone()[0]
                for fragment in fragments:
                    if fragment not in read_qual:
                        raise RuntimeError(
                            f"{table_name} SELECT policy lost original access predicate: {fragment}"
                        )

            manage_predicates = {
                "company_settings": "settings:manage",
                "employee_profiles": "user:manage",
                "fiscal_periods": "period:manage",
                "item_groups": "item:manage",
                "item_variants": "item:manage",
                "items": "item:manage",
                "tax_codes": "account:manage",
                "units_of_measure": "item:manage",
                "warehouses": "warehouse:manage",
            }
            for table_name, permission in manage_predicates.items():
                for command, suffix in (("INSERT", "insert"), ("UPDATE", "update"), ("DELETE", "delete")):
                    policy = conn.execute(
                        """SELECT qual,with_check FROM pg_policies
                           WHERE schemaname='public' AND tablename=%s
                             AND 'authenticated'=ANY(roles) AND cmd=%s
                             AND permissive='PERMISSIVE'""",
                        (table_name, command),
                    ).fetchall()
                    if len(policy) != 1:
                        raise RuntimeError(
                            f"{table_name} must retain exactly one authenticated {command} manage policy; found {policy}"
                        )
                    qual, with_check = policy[0]
                    if command == "INSERT":
                        valid = qual is None and with_check and permission in with_check
                    elif command == "UPDATE":
                        valid = qual and with_check and permission in qual and permission in with_check
                    else:
                        valid = qual and permission in qual and with_check is None
                    if not valid:
                        raise RuntimeError(
                            f"{table_name} {command} policy no longer enforces {permission}: {policy}"
                        )

            # The independent restrictive delete capability must remain in place.
            for table_name in (
                "company_settings", "employee_profiles", "fiscal_periods", "item_groups",
                "item_variants", "items", "units_of_measure", "warehouses",
            ):
                restrictive_delete = conn.execute(
                    """SELECT count(*) FROM pg_policies
                       WHERE schemaname='public' AND tablename=%s
                         AND 'authenticated'=ANY(roles) AND cmd='DELETE'
                         AND permissive='RESTRICTIVE'""",
                    (table_name,),
                ).fetchone()[0]
                if restrictive_delete != 1:
                    raise RuntimeError(
                        f"{table_name} lost its separate restrictive document-delete policy"
                    )

        service_role_admin_grants = conn.execute(
            """SELECT count(*) FROM information_schema.table_privileges
               WHERE table_schema='public' AND grantee='service_role'
                 AND privilege_type IN ('REFERENCES','TRIGGER','TRUNCATE','MAINTAIN')"""
        ).fetchone()[0]
        if service_role_admin_grants:
            raise RuntimeError(
                f"service_role retains {service_role_admin_grants} unnecessary public-table admin grants"
            )
        service_role_default_admin_grants = conn.execute(
            """SELECT count(*) FROM pg_default_acl d
               CROSS JOIN LATERAL aclexplode(d.defaclacl) a
               WHERE d.defaclrole='postgres'::regrole AND d.defaclobjtype='r'
                 AND a.grantee='service_role'::regrole
                 AND a.privilege_type IN ('REFERENCES','TRIGGER','TRUNCATE','MAINTAIN')"""
        ).fetchone()[0]
        if service_role_default_admin_grants:
            raise RuntimeError(
                f"postgres default ACL still grants {service_role_default_admin_grants} administrative privileges to service_role"
            )
        manager_map_grants = conn.execute(
            """SELECT has_table_privilege('authenticated','public.manager_import_account_maps','SELECT'),
                      has_table_privilege('service_role','public.manager_import_account_maps','SELECT')"""
        ).fetchone()
        manager_map_column_grants = conn.execute(
            """SELECT count(*) FROM information_schema.column_privileges
               WHERE table_schema='public' AND table_name='manager_import_account_maps'
                 AND grantee IN ('anon','authenticated') AND privilege_type='SELECT'"""
        ).fetchone()[0]
        if manager_map_column_grants:
            raise RuntimeError(
                f"Manager account mappings retain {manager_map_column_grants} direct column SELECT grants"
            )
        if manager_map_grants[0] or not manager_map_grants[1]:
            raise RuntimeError(
                "Manager account mappings must deny direct authenticated reads and retain service-role reads"
            )
        reconciled_rpc_specs = {
            "update_item": False,
            "factory_load_bootstrap": False,
            "archive_manager_import_copy": False,
            "allocate_manager_import_payments": True,
            "import_manager_transactions": True,
            "reconcile_manager_import_stock": True,
            "value_manager_import_stock": True,
            "record_manual_stock_movement": False,
            "record_inventory_damage": False,
        }
        reconciled_rpcs = conn.execute(
            """SELECT p.proname, p.prosecdef,
                      COALESCE(array_to_string(p.proconfig, ','), '') AS config,
                      has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
                      has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
                      has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
               FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
               WHERE n.nspname='public' AND p.proname = ANY(%s)""",
            (list(reconciled_rpc_specs),),
        ).fetchall()
        reconciled_by_name = {row[0]: row[1:] for row in reconciled_rpcs}
        if set(reconciled_by_name) != set(reconciled_rpc_specs):
            raise RuntimeError("Live RPC reconciliation migration did not install all nine canonical functions")
        expected_rpc_hashes = {
            "update_item": "cb767b822057f31c93f40f0be4e442a6",
            "factory_load_bootstrap": "c07ebcb40e158c3c29c94a416182ce57",
            "archive_manager_import_copy": "d803923786a78dc75c76ed582eb52038",
            "import_manager_transactions": "1fe5501c71a40c82bdd01373d02e88dd",
            "value_manager_import_stock": "ccef9b93bd3bd4ba7655c1b8934f1831",
            "record_manual_stock_movement": "5e995f7db8acc6cc0391f97de0f30bb1",
            "record_inventory_damage": "98f2f48f4c72644dbd5d2357aa313825",
        }
        # The recovered production history intentionally replays the
        # pre-compaction bootstrap RPC from its reconciliation candidate.
        # The active migration chain below replaces it with the compact payload.
        if os.environ.get("MSFACTORY_RECOVERY_ONLY"):
            # The recovered production replay intentionally uses the historic
            # item RPC definition; the active migration chain below upgrades it.
            expected_rpc_hashes["update_item"] = "a27bf2742e2655456bdb44473210245e"
            expected_rpc_hashes["factory_load_bootstrap"] = "118607c3f060b8bf6954f378f44ae3a2"
        actual_rpc_hashes = conn.execute(
            """SELECT p.proname, md5(pg_get_functiondef(p.oid))
               FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
               WHERE n.nspname='public' AND p.proname = ANY(%s)""",
            (list(expected_rpc_hashes),),
        ).fetchall()
        actual_rpc_hashes = dict(actual_rpc_hashes)
        if actual_rpc_hashes != expected_rpc_hashes:
            raise RuntimeError(
                f"Canonical RPC definition hashes differ from the verified replay: {actual_rpc_hashes}"
            )
        if not os.environ.get("MSFACTORY_RECOVERY_ONLY") and any(
            path.name == "20261201030000_optimize_rls_screen_access_checks.sql" for path in MIGRATIONS
        ):
            optimized_screen_access = conn.execute(
                "SELECT pg_get_functiondef('private.has_any_screen_access(integer,text[],text)'::regprocedure)"
            ).fetchone()[0]
            for required_fragment in (
                "WHEN m.role IN ('owner','admin') THEN TRUE",
                "FROM public.memberships AS m",
                "LEFT JOIN public.employee_profiles AS ep",
                "WHERE private.has_screen_access(p_company_id,s.screen,p_mode)",
            ):
                if required_fragment not in optimized_screen_access:
                    raise RuntimeError(
                        f"Optimized screen-access helper is missing required behavior: {required_fragment}"
                    )
            if "bool_or(private.has_screen_access" in optimized_screen_access:
                raise RuntimeError("Screen-access helper still performs one nested permission lookup per screen")
            screen_access_privileges = conn.execute(
                """SELECT p.prosecdef,
                          has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE')
                   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='private' AND p.proname='has_any_screen_access'
                     AND pg_get_function_identity_arguments(p.oid)='p_company_id integer, p_screens text[], p_mode text'"""
            ).fetchone()
            if screen_access_privileges != (True, True, False):
                raise RuntimeError(
                    f"Optimized screen-access helper has unexpected security/execute grants: {screen_access_privileges}"
                )
        if not os.environ.get("MSFACTORY_RECOVERY_ONLY") and any(
            path.name == "20261201050000_fix_manager_source_object_list_rpc.sql" for path in MIGRATIONS
        ):
            source_list_definition = conn.execute(
                "SELECT pg_get_functiondef('public.get_manager_import_source_objects(integer,integer,text,text,integer,integer)'::regprocedure)"
            ).fetchone()[0]
            for required_fragment in (
                "FROM public.import_jobs AS j",
                "WHERE j.id=p_job_id",
                "j.company_id=p_company_id",
                "j.source='manager_local_file'",
                "ORDER BY o.source_type,o.source_label,o.source_code,o.id",
            ):
                if required_fragment not in source_list_definition:
                    raise RuntimeError(
                        f"Manager source list RPC is missing qualified job lookup: {required_fragment}"
                    )
            if "WHERE id=p_job_id" in source_list_definition:
                raise RuntimeError("Manager source list RPC still has an ambiguous OUT parameter reference")
            for column_cast in (
                "o.source_type::text",
                "o.decode_status::text",
                "o.mapping_status::text",
                "o.mapped_entity::text",
            ):
                if column_cast not in source_list_definition:
                    raise RuntimeError(
                        f"Manager source list RPC is missing explicit return-type cast: {column_cast}"
                    )
            source_types_definition = conn.execute(
                "SELECT pg_get_functiondef('public.get_manager_import_source_object_types(integer,integer)'::regprocedure)"
            ).fetchone()[0]
            if "o.source_type::text" not in source_types_definition:
                raise RuntimeError("Manager source type RPC is missing explicit varchar-to-text cast")
            source_list_privileges = conn.execute(
                """SELECT has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE')
                   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='public' AND p.proname='get_manager_import_source_objects'
                     AND pg_get_function_identity_arguments(p.oid)='p_company_id integer, p_job_id integer, p_source_type text, p_search text, p_limit integer, p_offset integer'"""
            ).fetchone()
            if source_list_privileges != (True, False):
                raise RuntimeError(
                    f"Manager source list RPC has unexpected execute grants: {source_list_privileges}"
                )
            source_types_privileges = conn.execute(
                """SELECT has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE')
                   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='public' AND p.proname='get_manager_import_source_object_types'
                     AND pg_get_function_identity_arguments(p.oid)='p_company_id integer, p_job_id integer'"""
            ).fetchone()
            if source_types_privileges != (True, False):
                raise RuntimeError(
                    f"Manager source type RPC has unexpected execute grants: {source_types_privileges}"
                )
        if not os.environ.get("MSFACTORY_RECOVERY_ONLY") and any(
            path.name == "20261201040000_fix_manager_source_account_link_normalization.sql" for path in MIGRATIONS
        ):
            source_link_definition = conn.execute(
                "SELECT pg_get_functiondef('public.link_manager_import_source_objects_to_masters(integer,integer)'::regprocedure)"
            ).fetchone()[0]
            for required_fragment in (
                "SECURITY DEFINER",
                "auth.role()",
                "SELECT lower(btrim(a.source_name)) AS source_key",
                "GROUP BY lower(btrim(a.source_name))",
                "count(DISTINCT lower(btrim(a2.source_name)))",
            ):
                if required_fragment not in source_link_definition:
                    raise RuntimeError(
                        f"Manager source linker is missing normalized account matching: {required_fragment}"
                    )
            if "SELECT lower(a.source_name) AS source_key" in source_link_definition:
                raise RuntimeError("Manager source linker still selects a non-grouped account-name expression")
            source_link_grants = conn.execute(
                """SELECT p.prosecdef,
                          has_function_privilege('service_role',p.oid,'EXECUTE'),
                          has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE')
                   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='public' AND p.proname='link_manager_import_source_objects_to_masters'
                     AND pg_get_function_identity_arguments(p.oid)='p_company_id integer, p_job_id integer'"""
            ).fetchone()
            if source_link_grants != (True, True, False, False):
                raise RuntimeError(
                    f"Manager source linker has unexpected security/execute grants: {source_link_grants}"
                )
        stock_reconcile_definition = conn.execute(
            "SELECT pg_get_functiondef('public.reconcile_manager_import_stock(integer)'::regprocedure)"
        ).fetchone()[0]
        for required_fragment in ("manager_import_item_master", "source_code", "regexp_match", "p.record_type='stock_movement'"):
            if required_fragment not in stock_reconcile_definition:
                raise RuntimeError(
                    f"Stock reconciliation is missing code-aware item matching: {required_fragment}"
                )
        payment_batch_internal = conn.execute(
            "SELECT pg_get_functiondef('private.update_payment_batch_screen_internal(integer,integer,jsonb)'::regprocedure)"
        ).fetchone()[0]
        manager_allocation_definition = conn.execute(
            "SELECT lower(pg_get_functiondef('public.allocate_manager_import_payments(integer)'::regprocedure))"
        ).fetchone()[0]
        for required_fragment in ("pa.reversed_at is null", "sum(pa.amount)", "status=case", "record_type='invoice'", "i.status in ('issued','partially_paid','paid')"):
            if required_fragment not in manager_allocation_definition:
                raise RuntimeError(
                    f"Manager invoice allocation is missing status reconciliation: {required_fragment}"
                )
        for required_fragment in (
            "private.has_screen_access(p_company_id,v_screen",
            "p_payload->>'kind'",
            "v_screen := CASE p_payload->>",
            "private.is_manager_imported_record(p_company_id,'payment',p.id)",
            "manager-import:%",
        ):
            if required_fragment not in payment_batch_internal:
                raise RuntimeError(
                    f"Payment batch internal guard is missing required check: {required_fragment}"
                )
        payment_batch_wrapper = conn.execute(
            "SELECT pg_get_functiondef('public.update_payment_batch(integer,integer,jsonb)'::regprocedure)"
        ).fetchone()[0]
        for required_fragment in (
            "v_cached->>'original_kind'",
            "v_cached ? 'original_payment_id'",
            "v_original_screen",
            "private.has_screen_access(p_company_id,v_original_screen,'write')",
            "original_kind',v_first.kind",
            "Original payment is unavailable for retry authorization",
        ):
            if required_fragment not in payment_batch_wrapper and required_fragment != "original_kind',v_first.kind":
                raise RuntimeError(
                    f"Payment batch retry wrapper is missing source-screen authorization: {required_fragment}"
                )
        for required_fragment in ("original_kind',v_first.kind", "original_payment_id',p_payment_id"):
            if required_fragment not in payment_batch_internal:
                raise RuntimeError(
                    f"Payment batch response does not preserve original source identity: {required_fragment}"
                )
        for rpc_name, service_exec_expected in reconciled_rpc_specs.items():
            security_definer, config, auth_exec, anon_exec, service_exec = reconciled_by_name[rpc_name]
            if "search_path=" not in config or not auth_exec or anon_exec:
                raise RuntimeError(f"Reconciled RPC {rpc_name} has unsafe search_path or execute grants")
            if service_exec != service_exec_expected:
                raise RuntimeError(f"Reconciled RPC {rpc_name} has unexpected service_role execute grant")
            if security_definer != (rpc_name != "factory_load_bootstrap"):
                raise RuntimeError(f"Reconciled RPC {rpc_name} has unexpected SECURITY DEFINER mode")
        if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
            bootstrap_base_grants = conn.execute(
                """SELECT p.prosecdef,
                          has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE'),
                          has_function_privilege('service_role',p.oid,'EXECUTE')
                   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='private' AND p.proname='factory_load_bootstrap_base'
                     AND pg_get_function_identity_arguments(p.oid)='p_company_id integer'"""
            ).fetchone()
            if bootstrap_base_grants != (False, True, False, False):
                raise RuntimeError("Private bootstrap base must remain invoker-only and authenticated-only")
        damage_variant_nullable = conn.execute(
            """SELECT is_nullable FROM information_schema.columns
               WHERE table_schema='public' AND table_name='stock_damage_events'
                 AND column_name='variant_id'"""
        ).fetchone()[0]
        if damage_variant_nullable != "YES":
            raise RuntimeError("stock_damage_events.variant_id must be nullable for items without variants")

        # The stock_on_hand reporting view must preserve caller RLS and expose
        # only SELECT to authenticated users; TRUNCATE/TRIGGER/REFERENCES on a
        # view are unnecessary and must not be granted to API roles.
        stock_view = conn.execute(
            """SELECT c.reloptions,
                      has_table_privilege('authenticated',c.oid,'SELECT'),
                      has_table_privilege('anon',c.oid,'SELECT'),
                      has_table_privilege('anon',c.oid,'TRUNCATE'),
                      has_table_privilege('anon',c.oid,'TRIGGER'),
                      has_table_privilege('anon',c.oid,'REFERENCES'),
                      has_table_privilege('authenticated',c.oid,'TRUNCATE'),
                      has_table_privilege('authenticated',c.oid,'TRIGGER'),
                      has_table_privilege('authenticated',c.oid,'REFERENCES'),
                      has_table_privilege('service_role',c.oid,'TRUNCATE'),
                      has_table_privilege('service_role',c.oid,'TRIGGER'),
                      has_table_privilege('service_role',c.oid,'REFERENCES')
               FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
               WHERE n.nspname='public' AND c.relname='stock_on_hand' AND c.relkind='v'"""
        ).fetchone()
        assert stock_view is not None, "The stock_on_hand reporting view is missing"
        assert "security_invoker=true" in (stock_view[0] or []), (
            "stock_on_hand must execute with caller privileges so base-table RLS applies"
        )
        assert stock_view[1] is True and stock_view[2] is False
        assert not any(stock_view[3:]), "API roles have unnecessary mutation privileges on stock_on_hand"

        # Preview username login uses the service-role client for these
        # read-only lookups. BYPASSRLS does not replace SQL table grants.
        auth_lookup_tables = (
            "profiles", "companies", "memberships",
            "membership_permissions", "employee_profiles",
        )
        missing_service_reads = [
            table for table in auth_lookup_tables
            if not conn.execute(
                "SELECT has_table_privilege('service_role', %s, 'SELECT')",
                (f"public.{table}",),
            ).fetchone()[0]
        ]
        assert not missing_service_reads, (
            "service_role is missing SELECT grants for auth lookups: "
            + ", ".join(missing_service_reads)
        )

        # All mutating RPCs must expose only the guarded SECURITY DEFINER
        # wrappers; internal implementations and provenance helpers stay private.
        protected_rpc_signatures = [
            "public.update_invoice_draft(integer,integer,jsonb)",
            "public.delete_invoice_draft(integer,integer)",
            "public.issue_invoice(integer,integer)",
            "public.void_invoice(integer,integer,jsonb)",
            "public.reverse_journal_entry(integer,integer,date,text)",
            "public.reverse_payment(integer,integer,jsonb)",
            "public.update_payment_batch(integer,integer,jsonb)",
            "public.start_work_order(integer,integer)",
            "public.complete_work_order(integer,integer,jsonb)",
            "public.add_work_order_cost(integer,integer,jsonb)",
            "public.cancel_work_order(integer,integer,text)",
        ]
        for signature in protected_rpc_signatures:
            rpc = conn.execute(
                """SELECT p.prosecdef,COALESCE(array_to_string(p.proconfig,','),''),
                          has_function_privilege('authenticated',p.oid,'EXECUTE'),
                          has_function_privilege('anon',p.oid,'EXECUTE')
                   FROM pg_proc p WHERE p.oid=to_regprocedure(%s)""",
                (signature,),
            ).fetchone()
            assert rpc is not None, f"Guarded RPC is missing: {signature}"
            assert rpc[0] is True and 'search_path=""' in rpc[1], (
                f"Guarded RPC must be SECURITY DEFINER with an empty search_path: {signature}"
            )
            assert rpc[2] is True and rpc[3] is False, (
                f"Guarded RPC execute grants are incorrect: {signature} -> {rpc}"
            )

        private_guard_signatures = [
            "private.post_journal_entry_screen_internal(integer,date,text,jsonb,text,text)",
            "private.reverse_journal_entry_screen_internal(integer,integer,date,text)",
            "private.is_manager_imported_record(integer,text,integer)",
            "private.update_payment_batch_screen_internal(integer,integer,jsonb)",
            "private.assert_manager_work_order_mutable(integer,integer)",
            "private.start_work_order_manager_atomic_internal(integer,integer)",
            "private.complete_work_order_manager_atomic_internal(integer,integer,jsonb)",
            "private.add_work_order_cost_manager_atomic_internal(integer,integer,jsonb)",
            "private.cancel_work_order_manager_atomic_internal(integer,integer,text)",
        ]
        for signature in private_guard_signatures:
            assert conn.execute(
                "SELECT to_regprocedure(%s) IS NOT NULL AND NOT has_function_privilege('authenticated',to_regprocedure(%s),'EXECUTE')",
                (signature,signature),
            ).fetchone()[0], f"Private Manager guard/internal RPC is exposed or missing: {signature}"

        user_a, user_b, user_c = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
        conn.execute(
            "INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES (%s,%s,%s::jsonb),(%s,%s,%s::jsonb),(%s,%s,%s::jsonb)",
            (user_a, "owner-a@example.test", '{"full_name":"Owner A"}',
             user_b, "owner-b@example.test", '{"full_name":"Owner B"}',
             user_c, "viewer-c@example.test", '{"full_name":"Viewer C"}'),
        )
        profile_a = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_a,)).fetchone()[0]
        profile_b = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_b,)).fetchone()[0]
        profile_c = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_c,)).fetchone()[0]
        conn.execute("UPDATE auth.users SET email='owner-a-updated@example.test' WHERE id=%s", (user_a,))
        assert conn.execute("SELECT email FROM public.profiles WHERE id=%s", (profile_a,)).fetchone()[0] == "owner-a-updated@example.test"
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            company_a = conn.execute("SELECT (public.create_company('مصنع ألف')).id").fetchone()[0]
            owner_membership_id = conn.execute(
                "SELECT id FROM public.memberships WHERE company_id=%s AND user_id=%s AND role='owner' AND is_active",
                (company_a,profile_a),
            ).fetchone()[0]
            # Direct membership DML is intentionally denied to authenticated
            # users; exercise the trigger as the migration-test database owner.
            conn.execute("RESET ROLE")
            # Company 1 was seeded before the item-type guard. Attach user A
            # only after create_company succeeds, so the one-company signup
            # invariant remains exercised by this test.
            conn.execute(
                "INSERT INTO public.memberships(user_id,company_id,role,is_active) VALUES(%s,1,'owner',TRUE)",
                (profile_a,),
            )
            for statement in (
                "UPDATE public.memberships SET is_active=FALSE WHERE id=%s",
                "DELETE FROM public.memberships WHERE id=%s",
            ):
                try:
                    with conn.transaction():
                        conn.execute(statement,(owner_membership_id,))
                except psycopg.Error as exc:
                    assert exc.sqlstate=="23514"
                else:
                    raise AssertionError("The last active company owner could be removed")
            assert conn.execute(
                "SELECT count(*) FROM public.memberships WHERE company_id=%s AND role='owner' AND is_active",
                (company_a,),
            ).fetchone()[0] == 1
            conn.execute("SET LOCAL ROLE authenticated")

            contact = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "name":"عميل ألف","kind":"customer","phone":"01010000001",
                    "address":"شارع الاختبار","governorate":"البحيرة","city":"دمنهور",
                    "trade_type":"r","payment_terms_days":30
                }))
            ).fetchone()[0])
            contact_id = contact["id"]
            updated_contact = unpack_json(conn.execute(
                "SELECT public.update_contact(%s,%s,%s::jsonb)",
                (company_a,contact_id,json.dumps({
                    "governorate":"البحيرة","city":"دمنهور","trade_type":"w",
                    "address":"شارع المصنع","phone":"01010000001"
                }))
            ).fetchone()[0])
            assert updated_contact["governorate"]=="البحيرة"
            assert updated_contact["city"]=="دمنهور"
            assert updated_contact["trade_type"]=="w"
            assert updated_contact["address"]=="شارع المصنع"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_contact(%s,%s::jsonb)",
                        (company_a,json.dumps({
                            "name":"عميل مكرر","kind":"customer","phone":"01010000001"
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Duplicate contact phone was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='contact' AND entity_id=%s AND action IN ('contact.create','contact.update')",
                (company_a,contact_id)
            ).fetchone()[0] >= 2
            temporary_contact = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a,json.dumps({"name":"جهة اتصال مؤقتة","kind":"supplier","phone":"01010000003"}))
            ).fetchone()[0])
            deleted_contact = unpack_json(conn.execute(
                "SELECT public.delete_contact(%s,%s)",
                (company_a,temporary_contact["id"])
            ).fetchone()[0])
            assert deleted_contact["deleted"] is True
            assert conn.execute(
                "SELECT count(*) FROM public.contacts WHERE id=%s",(temporary_contact["id"],)
            ).fetchone()[0]==0
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='contact' AND entity_id=%s AND action='contact.delete'",
                (company_a,temporary_contact["id"])
            ).fetchone()[0]==1

            draft_payload = {
                "kind": "sales", "contact_id": contact_id, "issue_date": date.today().isoformat(),
                "notes": "اختبار فاتورة مسودة", "currency": "EGP", "idempotency_key": "invoice-draft-test-0001",
                "lines": [{
                    "description": "بند اختبار", "quantity": 2, "unit_price": 10,
                    "discount_rate": 10, "tax_rate": 14
                }]
            }
            draft_args = (company_a, json.dumps(draft_payload))
            draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)", draft_args
            ).fetchone()[0])
            repeated_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)", draft_args
            ).fetchone()[0])
            assert draft["id"] == repeated_draft["id"], "Invoice draft idempotency created a duplicate"
            try:
                with conn.transaction():
                    conn.execute("SELECT public.delete_contact(%s,%s)",(company_a,contact_id))
            except psycopg.Error as exc:
                assert exc.sqlstate=="23503"
            else:
                raise AssertionError("Contact referenced by an invoice was deleted")
            assert conn.execute(
                "SELECT count(*) FROM public.contacts WHERE id=%s AND company_id=%s",
                (contact_id,company_a)
            ).fetchone()[0]==1

            # An idempotency key is scoped to one operation, not merely one
            # company. Reusing an invoice key for a journal must never return
            # an invoice JSON body as if it were a journal entry.
            cross_endpoint_cash = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1010'", (company_a,)
            ).fetchone()[0]
            cross_endpoint_capital = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='3100'", (company_a,)
            ).fetchone()[0]
            cross_endpoint_lines = [
                {"account_id": cross_endpoint_cash, "debit": 1, "credit": 0},
                {"account_id": cross_endpoint_capital, "debit": 0, "credit": 1},
            ]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)",
                        (company_a, date.today(), "تصادم مفتاح", json.dumps(cross_endpoint_lines),
                         "invoice-draft-test-0001"),
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("An invoice idempotency key was reused for a journal operation")

            assert float(draft["subtotal"]) == 20 and float(draft["discount_total"]) == 2
            assert float(draft["tax_total"]) == 2.52 and float(draft["total"]) == 20.52
            assert conn.execute(
                "SELECT count(*) FROM public.invoice_lines WHERE invoice_id=%s", (draft["id"],)
            ).fetchone()[0] == 1

            changed_payload = dict(draft_payload)
            changed_payload["idempotency_key"] = "invoice-draft-update-0001"
            changed_payload["lines"] = [{
                "description": "بند معدل", "quantity": 3, "unit_price": 10,
                "discount_rate": 0, "tax_rate": 0
            }]
            updated_draft = unpack_json(conn.execute(
                "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                (company_a, draft["id"], json.dumps(changed_payload))
            ).fetchone()[0])
            assert float(updated_draft["total"]) == 30
            assert conn.execute(
                "SELECT count(*) FROM public.invoice_lines WHERE invoice_id=%s", (draft["id"],)
            ).fetchone()[0] == 1

            invalid_payload = dict(changed_payload)
            invalid_payload["lines"] = [{
                "description": "كمية غير صالحة", "quantity": -1, "unit_price": 10,
                "discount_rate": 0, "tax_rate": 0
            }]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                        (company_a, draft["id"], json.dumps(invalid_payload))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Invalid invoice draft update was accepted")
            assert float(conn.execute(
                "SELECT total FROM public.invoices WHERE id=%s", (draft["id"],)
            ).fetchone()[0]) == 30, "Failed draft update did not roll back invoice totals"
            assert conn.execute(
                "SELECT count(*) FROM public.invoice_lines WHERE invoice_id=%s", (draft["id"],)
            ).fetchone()[0] == 1, "Failed draft update did not roll back invoice lines"

            cash_account = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1010'", (company_a,)
            ).fetchone()[0]
            capital_account = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='3100'", (company_a,)
            ).fetchone()[0]
            journal_lines = [
                {"account_id": cash_account, "debit": 100, "credit": 0, "description": "اختبار مدين"},
                {"account_id": capital_account, "debit": 0, "credit": 100, "description": "اختبار دائن"},
            ]
            journal_args = (company_a, date.today(), "قيد اختبار", json.dumps(journal_lines), "journal-test-0001")
            first_entry = unpack_json(conn.execute(
                "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)", journal_args
            ).fetchone()[0])
            repeated_entry = unpack_json(conn.execute(
                "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)", journal_args
            ).fetchone()[0])
            assert first_entry["id"] == repeated_entry["id"], "Idempotency key created a duplicate journal entry"
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                journal_edit_payload = {
                    "entry_date":date.today().isoformat(),"memo":"قيد اختبار بعد التعديل",
                    "reference":first_entry.get("reference") or "",
                    "idempotency_key":"journal-edit-test-0001",
                    "lines":[
                        {"account_id":cash_account,"debit":150,"credit":0,"description":"مدين بعد التعديل"},
                        {"account_id":capital_account,"debit":0,"credit":150,"description":"دائن بعد التعديل"}
                    ]
                }
                edited_entry = unpack_json(conn.execute(
                    "SELECT public.update_journal_entry(%s,%s,%s::jsonb)",
                    (company_a,first_entry["id"],json.dumps(journal_edit_payload))
                ).fetchone()[0])
                assert edited_entry["updated"] is True and float(edited_entry["debit"])==150
                assert conn.execute(
                    "SELECT memo FROM public.journal_entries WHERE id=%s",(first_entry["id"],)
                ).fetchone()[0]=="قيد اختبار بعد التعديل"
                assert conn.execute(
                    "SELECT sum(debit) FROM public.journal_lines WHERE entry_id=%s",(first_entry["id"],)
                ).fetchone()[0]==150
                assert conn.execute(
                    "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='journal_entry' AND entity_id=%s AND action='journal_entry.update'",
                    (company_a,first_entry["id"])
                ).fetchone()[0]==1
                assert conn.execute(
                    "SELECT count(*) FROM public.journal_entries WHERE company_id=%s", (company_a,)
                ).fetchone()[0] == 1

            unbalanced = [
                {"account_id": cash_account, "debit": 100, "credit": 0},
                {"account_id": capital_account, "debit": 0, "credit": 90},
            ]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)",
                        (company_a, date.today(), "قيد غير متوازن", json.dumps(unbalanced), "journal-test-bad"),
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Unbalanced journal entry was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s", (company_a,)
            ).fetchone()[0] == 1


            closed_period_entry = None
            closed_period_edit_payload = None
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                closed_period_entry = unpack_json(conn.execute(
                    "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)",
                    (company_a,date.today(),"قيد اختبار حماية الفترة المغلقة",json.dumps(journal_lines),"journal-closed-edit-source"),
                ).fetchone()[0])
                closed_period_edit_payload = {
                    "entry_date":date.today().isoformat(),"memo":"تعديل قبل إغلاق الفترة",
                    "reference":"CLOSED-PERIOD-REPLAY",
                    "idempotency_key":"journal-closed-period-replay-0001",
                    "lines":[
                        {"account_id":cash_account,"debit":125,"credit":0},
                        {"account_id":capital_account,"debit":0,"credit":125}
                    ]
                }
                pre_close_edit = unpack_json(conn.execute(
                    "SELECT public.update_journal_entry(%s,%s,%s::jsonb)",
                    (company_a,closed_period_entry["id"],json.dumps(closed_period_edit_payload)),
                ).fetchone()[0])
                assert pre_close_edit["updated"] is True and float(pre_close_edit["debit"])==125
            reversal = unpack_json(conn.execute(
                "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                (company_a, first_entry["id"], date.today(), "journal-reversal-0001"),
            ).fetchone()[0])
            assert reversal["id"] != first_entry["id"]
            reversal_replay = unpack_json(conn.execute(
                "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                (company_a, first_entry["id"], date.today(), "journal-reversal-0001"),
            ).fetchone()[0])
            assert reversal_replay["id"] == reversal["id"], "Manual journal reversal replay created a second entry"
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (first_entry["id"],),
            ).fetchone()[0] == reversal["id"]

            next_month = 1 if date.today().month == 12 else date.today().month + 1
            next_year = date.today().year + (1 if date.today().month == 12 else 0)
            created_period = unpack_json(conn.execute(
                "SELECT public.set_fiscal_period_status(%s,%s,%s,'open')",
                (company_a,next_year,next_month),
            ).fetchone()[0])
            assert created_period["status"]=="open"
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='fiscal_period' AND entity_id=%s AND action='fiscal_period.create'",
                (company_a,created_period["id"]),
            ).fetchone()[0] == 1, "Creating an open fiscal period did not write its audit event"
            repeated_open = unpack_json(conn.execute(
                "SELECT public.set_fiscal_period_status(%s,%s,%s,'open')",
                (company_a,next_year,next_month),
            ).fetchone()[0])
            assert repeated_open["unchanged"] is True

            period_result = unpack_json(conn.execute(
                "SELECT public.set_fiscal_period_status(%s,%s,%s,'closed')",
                (company_a,date.today().year,date.today().month),
            ).fetchone()[0])
            assert period_result["status"]=="closed" and period_result["closed_at"]
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.update_journal_entry(%s,%s,%s::jsonb)",
                            (company_a,closed_period_entry["id"],json.dumps(closed_period_edit_payload)),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate=="55000"
                else:
                    raise AssertionError("An idempotent journal edit replay succeeded after its source period closed")
                try:
                    with conn.transaction():
                        moved_period_payload = {
                            "entry_date":date(next_year,next_month,1).isoformat(),
                            "memo":"محاولة نقل قيد من فترة مغلقة",
                            "reference":"CLOSED-PERIOD-EDIT",
                            "idempotency_key":"journal-closed-period-edit-0001",
                            "lines":[
                                {"account_id":cash_account,"debit":100,"credit":0},
                                {"account_id":capital_account,"debit":0,"credit":100}
                            ]
                        }
                        conn.execute(
                            "SELECT public.update_journal_entry(%s,%s,%s::jsonb)",
                            (company_a,closed_period_entry["id"],json.dumps(moved_period_payload)),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate=="55000"
                else:
                    raise AssertionError("A journal entry was moved out of a closed fiscal period")
            period_audit_count = conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND action='fiscal_period.close'",
                (company_a,),
            ).fetchone()[0]
            repeated_close = unpack_json(conn.execute(
                "SELECT public.set_fiscal_period_status(%s,%s,%s,'closed')",
                (company_a,date.today().year,date.today().month),
            ).fetchone()[0])
            assert repeated_close["unchanged"] is True
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND action='fiscal_period.close'",
                (company_a,),
            ).fetchone()[0] == period_audit_count, "Repeated close wrote a duplicate audit event"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)",
                        (company_a,date.today(),"محاولة قيد في فترة مغلقة",json.dumps(journal_lines),"journal-closed-period"),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000"
            else:
                raise AssertionError("Journal entry was posted into a closed fiscal period")
            reopened = unpack_json(conn.execute(
                "SELECT public.set_fiscal_period_status(%s,%s,%s,'open')",
                (company_a,date.today().year,date.today().month),
            ).fetchone()[0])
            assert reopened["status"]=="open" and reopened["closed_at"] is None

        # Atomic receipt/payment RPC: FIFO allocation, overpayment, journal,
        # idempotency, permission denial and full rollback on invalid input.
        payment_invoice_old = conn.execute("""
            INSERT INTO public.invoices
              (kind,number,contact_id,issue_date,status,notes,currency,subtotal,
               discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,
               issued_at,company_id,created_at,updated_at)
            VALUES ('sales','PAYMENT-TEST-OLD',%s,CURRENT_DATE-2,'issued','',
                    'EGP',40,0,0,40,0,NULL,%s,now(),%s,now(),now())
            RETURNING id
        """, (contact_id, profile_a, company_a)).fetchone()[0]
        payment_invoice_new = conn.execute("""
            INSERT INTO public.invoices
              (kind,number,contact_id,issue_date,status,notes,currency,subtotal,
               discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,
               issued_at,company_id,created_at,updated_at)
            VALUES ('sales','PAYMENT-TEST-NEW',%s,CURRENT_DATE-1,'issued','',
                    'EGP',60,0,0,60,0,NULL,%s,now(),%s,now(),now())
            RETURNING id
        """, (contact_id, profile_a, company_a)).fetchone()[0]
        conn.commit()

        payment_payload = {
            "kind": "receive", "contact_id": contact_id, "date": date.today().isoformat(),
            "amount": 120, "bank_account_id": cash_account,
            "reference": "TEST-RECEIPT", "idempotency_key": "payment-fifo-test-0001"
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            payment_args = (company_a, json.dumps(payment_payload))
            payment = unpack_json(conn.execute(
                "SELECT public.create_payment(%s,%s::jsonb)", payment_args
            ).fetchone()[0])
            replay = unpack_json(conn.execute(
                "SELECT public.create_payment(%s,%s::jsonb)", payment_args
            ).fetchone()[0])
            assert payment["id"] == replay["id"], "Payment idempotency created a duplicate"
            assert float(payment["allocated"]) == 100 and float(payment["unallocated"]) == 20
            allocations = conn.execute("""
                SELECT invoice_id,amount FROM public.payment_allocations
                WHERE payment_id=%s ORDER BY id
            """, (payment["id"],)).fetchall()
            assert allocations == [(payment_invoice_old, 40), (payment_invoice_new, 60)], allocations
            invoice_states = conn.execute("""
                SELECT id,status,amount_paid FROM public.invoices
                WHERE id IN (%s,%s) ORDER BY issue_date,id
            """, (payment_invoice_old, payment_invoice_new)).fetchall()
            assert all(row[1] == "paid" and float(row[2]) in (40,60) for row in invoice_states), invoice_states
            journal_totals = conn.execute("""
                SELECT sum(debit),sum(credit) FROM public.journal_lines
                WHERE entry_id=%s AND company_id=%s
            """, (payment["journal_entry_id"], company_a)).fetchone()
            assert float(journal_totals[0]) == 120 and float(journal_totals[1]) == 120
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0] == 1

            # Create the dedicated settlement fixture only after the FIFO
            # receipt assertions above, so it cannot change their expected result.
            conn.execute("RESET ROLE")
            payment_invoice_edit = conn.execute("""
                INSERT INTO public.invoices
                  (kind,number,contact_id,issue_date,status,notes,currency,subtotal,
                   discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,
                   issued_at,company_id,created_at,updated_at)
                VALUES ('sales','PAYMENT-EDIT-TEST',%s,CURRENT_DATE+1,'issued','',
                        'EGP',40,0,0,40,0,NULL,%s,now(),%s,now(),now())
                RETURNING id
            """, (contact_id, profile_a, company_a)).fetchone()[0]
            conn.execute("SET LOCAL ROLE authenticated")

            # A split voucher is all-or-nothing: a bad second account must
            # roll back the first payment, its allocation and its journal.
            batch_bad = {
                "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                "reference":"SPLIT-ROLLBACK","idempotency_key":"payment-batch-rollback-0001",
                "accounts":[
                    {"bank_account_id":cash_account,"amount":2},
                    {"bank_account_id":capital_account,"amount":3}
                ]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_payment_batch(%s,%s::jsonb)",
                        (company_a,json.dumps(batch_bad))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Split voucher with an invalid second account was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0] == 1, "Failed split voucher left its first payment committed"

            bank_1020 = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1020'", (company_a,)
            ).fetchone()
            assert bank_1020 is not None, "Default chart is missing the second cash/bank account"
            batch_payload = {
                "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                "reference":"SPLIT-OK","idempotency_key":"payment-batch-success-0001",
                "accounts":[
                    {"bank_account_id":cash_account,"amount":2},
                    {"bank_account_id":bank_1020[0],"amount":3}
                ]
            }
            batch = unpack_json(conn.execute(
                "SELECT public.create_payment_batch(%s,%s::jsonb)",
                (company_a,json.dumps(batch_payload))
            ).fetchone()[0])
            batch_replay = unpack_json(conn.execute(
                "SELECT public.create_payment_batch(%s,%s::jsonb)",
                (company_a,json.dumps(batch_payload))
            ).fetchone()[0])
            assert batch["count"] == 2 and len(batch["payments"]) == 2
            assert [x["id"] for x in batch["payments"]] == [x["id"] for x in batch_replay["payments"]]
            batch_ids = [x["id"] for x in batch["payments"]]
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s) AND batch_key=%s",
                (company_a,batch_ids,batch_payload["idempotency_key"])
            ).fetchone()[0] == 2, "Split voucher rows were not linked to one logical batch"

            # Explicit allocation behavior is introduced by the active 20261203010000
            # migration; the recovered-production replay intentionally stops before it.
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                # Explicit allocations on a newly created split voucher must replace
                # the child's default FIFO allocation atomically.
                conn.execute("RESET ROLE")
                payment_invoice_batch_explicit = conn.execute("""
                    INSERT INTO public.invoices
                      (kind,number,contact_id,issue_date,status,notes,currency,subtotal,
                       discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,
                       issued_at,company_id,created_at,updated_at)
                    VALUES ('sales','PAYMENT-BATCH-EXPLICIT',%s,CURRENT_DATE-1,'issued','',
                            'EGP',10,0,0,10,0,NULL,%s,now(),%s,now(),now())
                    RETURNING id
                """, (contact_id, profile_a, company_a)).fetchone()[0]
                payment_invoice_batch_on_account = conn.execute("""
                    INSERT INTO public.invoices
                      (kind,number,contact_id,issue_date,status,notes,currency,subtotal,
                       discount_total,tax_total,total,amount_paid,journal_entry_id,created_by_id,
                       issued_at,company_id,created_at,updated_at)
                    VALUES ('sales','PAYMENT-BATCH-ON-ACCOUNT',%s,CURRENT_DATE-1,'issued','',
                            'EGP',20,0,0,20,0,NULL,%s,now(),%s,now(),now())
                    RETURNING id
                """, (contact_id, profile_a, company_a)).fetchone()[0]
                conn.execute("SET LOCAL ROLE authenticated")
    
                explicit_batch_payload = {
                    "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                    "reference":"SPLIT-EXPLICIT","idempotency_key":"payment-batch-explicit-0001",
                    "accounts":[
                        {"bank_account_id":cash_account,"amount":4},
                        {"bank_account_id":bank_1020[0],"amount":6}
                    ],
                    "allocations":[{"invoice_id":payment_invoice_batch_explicit,"amount":10}]
                }
                explicit_batch = unpack_json(conn.execute(
                    "SELECT public.create_payment_batch(%s,%s::jsonb)",
                    (company_a,json.dumps(explicit_batch_payload))
                ).fetchone()[0])
                explicit_ids = [row["id"] for row in explicit_batch["payments"]]
                assert explicit_batch["batch_key"] == explicit_batch_payload["idempotency_key"]
                explicit_allocations = conn.execute("""
                    SELECT invoice_id,sum(amount) FROM public.payment_allocations
                    WHERE company_id=%s AND payment_id=ANY(%s) AND reversed_at IS NULL
                    GROUP BY invoice_id
                """, (company_a,explicit_ids)).fetchall()
                assert explicit_allocations == [(payment_invoice_batch_explicit,10)], explicit_allocations
                explicit_invoice_state = conn.execute(
                    "SELECT status,amount_paid FROM public.invoices WHERE id=%s AND company_id=%s",
                    (payment_invoice_batch_explicit,company_a)
                ).fetchone()
                assert explicit_invoice_state[0] == "paid" and float(explicit_invoice_state[1]) == 10
    
                on_account_payload = {
                    "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                    "reference":"SPLIT-ON-ACCOUNT","idempotency_key":"payment-batch-on-account-0001",
                    "accounts":[
                        {"bank_account_id":cash_account,"amount":2},
                        {"bank_account_id":bank_1020[0],"amount":3}
                    ],
                    "allocations":[]
                }
                on_account_batch = unpack_json(conn.execute(
                    "SELECT public.create_payment_batch(%s,%s::jsonb)",
                    (company_a,json.dumps(on_account_payload))
                ).fetchone()[0])
                on_account_ids = [row["id"] for row in on_account_batch["payments"]]
                assert all(float(row["allocated"]) == 0 and float(row["unallocated"]) == float(row["amount"])
                           for row in on_account_batch["payments"]), on_account_batch
                assert conn.execute(
                    "SELECT count(*) FROM public.payment_allocations WHERE company_id=%s AND payment_id=ANY(%s) AND reversed_at IS NULL",
                    (company_a,on_account_ids)
                ).fetchone()[0] == 0, "On-account split voucher retained default FIFO allocations"
                on_account_invoice_state = conn.execute(
                    "SELECT status,amount_paid FROM public.invoices WHERE id=%s AND company_id=%s",
                    (payment_invoice_batch_on_account,company_a)
                ).fetchone()
                assert on_account_invoice_state[0] == "issued" and float(on_account_invoice_state[1]) == 0
                # A single Manager.io mapping protects the entire split voucher,
            # not just the mapped cash-account leg.
            conn.execute("RESET ROLE")
            conn.execute(
                """INSERT INTO public.import_mappings(
                     company_id,source,entity,external_key,local_id,label
                   ) VALUES (%s,'manager','payment',%s,%s,'Manager protected split voucher')""",
                (company_a,"manager-payment-batch-protection-test",batch_ids[0]),
            )
            conn.execute("SET LOCAL ROLE authenticated")
            manager_edit_payload = {
                "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                "reference":"MANAGER-EDIT-BLOCK",
                "idempotency_key":"payment-manager-edit-block-0001",
                "accounts":[{"bank_account_id":cash_account,"amount":9}],
                "allocations":[]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                        (company_a,batch_ids[0],json.dumps(manager_edit_payload))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000", exc.sqlstate
            else:
                raise AssertionError("Manager-imported split voucher was edited")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s)",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Rejected Manager edit changed payment rows"

            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                        (company_a,batch_ids[0],json.dumps({"reason":"محاولة عكس سند مستورد"}))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000", exc.sqlstate
            else:
                raise AssertionError("Manager-imported split voucher was reversed")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s) AND reversed_at IS NULL",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Rejected Manager reversal changed payment rows"
            assert conn.execute(
                """SELECT count(*) FROM public.journal_entries
                   WHERE company_id=%s
                     AND id IN (SELECT journal_entry_id FROM public.payments WHERE id=ANY(%s))
                     AND reversed_by_entry_id IS NULL""",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Rejected Manager reversal changed original journals"

            conn.execute("RESET ROLE")
            conn.execute(
                """DELETE FROM public.import_mappings
                   WHERE company_id=%s AND source='manager' AND entity='payment'
                     AND external_key=%s""",
                (company_a,"manager-payment-batch-protection-test"),
            )
            conn.execute(
                """INSERT INTO public.import_jobs
                   (id,company_id,source,business_key,business_name,status,dry_run,
                    started_at,finished_at,created_by_id,report,error)
                   VALUES (999997,%s,'manager_local_file','payment-provenance-test',
                    'Payment Provenance Test','completed',false,now(),now(),%s,'{}'::jsonb,'')""",
                (company_a,profile_a),
            )
            # The source-object list RPC returns an OUT column named id.
            # Its job-existence guard must qualify import_jobs.id to avoid
            # PL/pgSQL variable/column ambiguity under an authenticated owner.
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            # These Manager archive RPCs belong to the active Supabase migration
            # chain. The recovered-history replay intentionally stops at its
            # historical reconciliation candidate, which predates this archive.
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                assert conn.execute(
                    "SELECT count(*) FROM public.get_manager_import_source_objects(%s::integer,%s::integer,NULL,'',50,0)",
                    (company_a,999997),
                ).fetchone()[0] == 0, "An empty Manager source archive should return an empty page"
                assert conn.execute(
                    "SELECT count(*) FROM public.get_manager_import_source_object_types(%s::integer,%s::integer)",
                    (company_a,999997),
                ).fetchone()[0] == 0, "An empty Manager source archive should return no object types"
            conn.execute("RESET ROLE")
            payment_staging_id=conn.execute(
                """INSERT INTO public.manager_import_staging
                   (company_id,job_id,entity,external_key,label,payload)
                   VALUES (%s,999997,'transaction','payment-provenance-1','Imported payment',%s::jsonb)
                   RETURNING id""",
                (company_a,json.dumps({"reference":"MGR-PAYMENT-PROVENANCE"})),
            ).fetchone()[0]
            conn.execute(
                """INSERT INTO public.manager_import_postings
                   (company_id,job_id,staging_id,source_line_no,record_type,record_id)
                   VALUES (%s,999997,%s,1,'payment',%s)""",
                (company_a,payment_staging_id,batch_ids[0]),
            )
            conn.execute("SET LOCAL ROLE authenticated")

            # Current local-file provenance must protect the entire split
            # voucher even when the legacy import_mappings table is empty.
            for statement,label in [
                ("SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)","edit"),
                ("SELECT public.reverse_payment(%s,%s,%s::jsonb)","reverse"),
            ]:
                try:
                    with conn.transaction():
                        if label=="edit":
                            conn.execute(statement,(company_a,batch_ids[0],json.dumps(manager_edit_payload)))
                        else:
                            conn.execute(statement,(company_a,batch_ids[0],json.dumps({"reason":"local Manager posting guard"})))
                except psycopg.Error as exc:
                    assert exc.sqlstate=="55000", (label,exc.sqlstate)
                else:
                    raise AssertionError(f"Manager posting provenance did not block payment {label}")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s) AND reversed_at IS NULL",
                (company_a,batch_ids)
            ).fetchone()[0]==2, "Rejected Manager posting operation changed split payments"

            conn.execute("RESET ROLE")
            conn.execute("DELETE FROM public.manager_import_postings WHERE job_id=999997")
            conn.execute("DELETE FROM public.import_jobs WHERE id=999997")
            conn.execute(
                "UPDATE public.payments SET batch_key='manager-import:payment-batch-protection-test' "
                "WHERE company_id=%s AND id=ANY(%s)",
                (company_a,batch_ids),
            )
            conn.execute("SET LOCAL ROLE authenticated")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                        (company_a,batch_ids[0],json.dumps(manager_edit_payload))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000", exc.sqlstate
            else:
                raise AssertionError("Manager-import batch_key did not block payment editing")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                        (company_a,batch_ids[0],json.dumps({"reason":"Manager batch-key guard"}))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000", exc.sqlstate
            else:
                raise AssertionError("Manager-import batch_key did not block payment reversal")
            conn.execute("RESET ROLE")
            conn.execute(
                "UPDATE public.payments SET batch_key=%s WHERE company_id=%s AND id=ANY(%s)",
                (batch_payload["idempotency_key"],company_a,batch_ids),
            )
            conn.execute("SET LOCAL ROLE authenticated")
            payments_before_batch_reversal = conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0]

            batch_reversed = unpack_json(conn.execute(
                "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                (company_a,batch_ids[0],json.dumps({"reason":"اختبار عكس سند مجزأ"}))
            ).fetchone()[0])
            batch_reversal_replay = unpack_json(conn.execute(
                "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                (company_a,batch_ids[0],json.dumps({"reason":"إعادة إرسال"}))
            ).fetchone()[0])
            assert batch_reversed["status"]=="reversed" and batch_reversed["count"]==2
            assert batch_reversal_replay["status"]=="reversed" and batch_reversal_replay["count"]==2
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s) AND reversed_at IS NOT NULL AND reversal_journal_id IS NOT NULL",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Split voucher reversal did not reverse every cash-account row"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND source_type='payment_reversal' AND source_id=ANY(%s)",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Split voucher reversal did not create one reversing journal per payment row"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND id IN (SELECT journal_entry_id FROM public.payments WHERE id=ANY(%s)) AND reversed_by_entry_id IS NOT NULL",
                (company_a,batch_ids)
            ).fetchone()[0] == 2, "Original split-voucher journals were not linked to their reversals"
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0] == payments_before_batch_reversal, "Split voucher reversal replay created duplicate payment rows"

            # Editing a posted split voucher replaces all legs and their own
            # journal/allocation effects atomically, then replays by the same key.
            editable_payload = {
                "kind":"receive","contact_id":contact_id,"date":(date.today()+timedelta(days=1)).isoformat(),
                "reference":"EDITABLE-SPLIT","idempotency_key":"payment-edit-seed-0001",
                "accounts":[
                    {"bank_account_id":cash_account,"amount":4},
                    {"bank_account_id":bank_1020[0],"amount":6}
                ],
                "allocations":[{"invoice_id":payment_invoice_edit,"amount":10}]
            }
            editable = unpack_json(conn.execute(
                "SELECT public.create_payment_batch(%s,%s::jsonb)",
                (company_a,json.dumps(editable_payload))
            ).fetchone()[0])
            editable_ids = [x["id"] for x in editable["payments"]]
            editable_entry_ids = conn.execute(
                "SELECT array_agg(journal_entry_id ORDER BY id) FROM public.payments WHERE id=ANY(%s)",
                (editable_ids,)
            ).fetchone()[0]
            assert conn.execute(
                "SELECT amount_paid FROM public.invoices WHERE id=%s",
                (payment_invoice_edit,)
            ).fetchone()[0] == 10

            bad_edit_payload = {
                "kind":"receive","contact_id":contact_id,"date":(date.today()+timedelta(days=1)).isoformat(),
                "reference":"EDIT-ROLLBACK","idempotency_key":"payment-edit-rollback-0001",
                "accounts":[{"bank_account_id":cash_account,"amount":10}],
                "allocations":[{"invoice_id":payment_invoice_edit,"amount":50}]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                        (company_a,editable_ids[0],json.dumps(bad_edit_payload))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="23514", exc.sqlstate
            else:
                raise AssertionError("Over-allocated payment edit was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s)",
                (company_a,editable_ids)
            ).fetchone()[0] == 2, "Failed payment edit did not restore the original payment rows"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND id=ANY(%s)",
                (company_a,editable_entry_ids)
            ).fetchone()[0] == 2, "Failed payment edit did not restore original journals"
            assert conn.execute(
                "SELECT amount_paid FROM public.invoices WHERE id=%s",
                (payment_invoice_edit,)
            ).fetchone()[0] == 10, "Failed payment edit changed invoice settlement"

            edit_payload = {
                "kind":"receive","contact_id":contact_id,"date":(date.today()+timedelta(days=1)).isoformat(),
                "reference":"EDITED-SPLIT","idempotency_key":"payment-edit-success-0001",
                "accounts":[{"bank_account_id":cash_account,"amount":30}],
                "allocations":[{"invoice_id":payment_invoice_edit,"amount":30}]
            }
            edited = unpack_json(conn.execute(
                "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                (company_a,editable_ids[0],json.dumps(edit_payload))
            ).fetchone()[0])
            assert edited["updated"] is True and edited["count"]==1
            edited_ids = [x["id"] for x in edited["payments"]]
            assert len(edited_ids)==1 and edited_ids[0] not in editable_ids
            assert edited["batch_key"] == "payment-edit:" + hashlib.md5(
                edit_payload["idempotency_key"].encode()
            ).hexdigest()
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND id=ANY(%s)",
                (company_a,editable_ids)
            ).fetchone()[0] == 2, "Successful edit deleted original payment history"
            assert conn.execute(
                """SELECT count(*) FROM public.payments
                   WHERE company_id=%s AND id=ANY(%s)
                     AND reversed_at IS NOT NULL AND reversal_journal_id IS NOT NULL""",
                (company_a,editable_ids)
            ).fetchone()[0] == 2, "Original payment legs were not marked reversed"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND id=ANY(%s)",
                (company_a,editable_entry_ids)
            ).fetchone()[0] == 2, "Successful edit deleted original payment journals"
            assert conn.execute(
                """SELECT count(*) FROM public.journal_entries
                   WHERE company_id=%s AND id=ANY(%s) AND reversed_by_entry_id IS NOT NULL""",
                (company_a,editable_entry_ids)
            ).fetchone()[0] == 2, "Original payment journals were not linked to reversals"
            assert conn.execute(
                """SELECT count(*) FROM public.journal_entries
                   WHERE company_id=%s AND source_type='reversal'
                     AND source_id=ANY(%s)""",
                (company_a,editable_entry_ids)
            ).fetchone()[0] == 2, "Payment edit did not preserve linked reversal entries"
            assert conn.execute(
                """SELECT count(*) FROM public.payment_allocations
                   WHERE company_id=%s AND payment_id=ANY(%s) AND reversed_at IS NULL""",
                (company_a,editable_ids)
            ).fetchone()[0] == 0, "Original payment allocations remain active"
            edited_payment = edited["payments"][0]
            assert float(edited_payment["amount"])==30
            edited_totals = conn.execute(
                "SELECT sum(debit),sum(credit) FROM public.journal_lines WHERE company_id=%s AND entry_id=%s",
                (company_a,edited_payment["journal_entry_id"])
            ).fetchone()
            assert float(edited_totals[0])==30 and float(edited_totals[1])==30
            assert conn.execute(
                "SELECT invoice_id,amount FROM public.payment_allocations WHERE payment_id=%s",
                (edited_ids[0],)
            ).fetchall() == [(payment_invoice_edit,30)]
            assert conn.execute(
                "SELECT status,amount_paid FROM public.invoices WHERE id=%s",
                (payment_invoice_edit,)
            ).fetchone() == ("partially_paid",30)
            edited_replay = unpack_json(conn.execute(
                "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                (company_a,editable_ids[0],json.dumps(edit_payload))
            ).fetchone()[0])
            assert edited_replay["payments"][0]["id"]==edited_ids[0]
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s AND batch_key=%s",
                (company_a,edited["batch_key"])
            ).fetchone()[0] == 1, "Payment edit retry created duplicate replacement rows"
            assert conn.execute(
                """SELECT count(*) FROM public.journal_entries
                   WHERE company_id=%s AND source_type='reversal' AND source_id=ANY(%s)""",
                (company_a,editable_entry_ids)
            ).fetchone()[0] == 2, "Payment edit did not create one linked reversal per old journal"
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND action='payment.update' AND entity_id=%s",
                (company_a,editable_ids[0])
            ).fetchone()[0] == 1, "Payment edit did not write one audit snapshot"

            payments_before_invalid = conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0]
            bad_payment = dict(payment_payload)
            bad_payment["idempotency_key"] = "payment-invalid-bank-0001"
            bad_payment["bank_account_id"] = capital_account
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_payment(%s,%s::jsonb)",
                        (company_a, json.dumps(bad_payment))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Payment with a non-cash equity account was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.payments WHERE company_id=%s", (company_a,)
            ).fetchone()[0] == payments_before_invalid, "Rejected payment left a partial voucher"

        conn.execute(
            "INSERT INTO public.memberships(user_id,company_id,role,is_active) VALUES (%s,%s,'viewer',TRUE)",
            (profile_c,company_a),
        )
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                        (company_a,payment["id"],json.dumps({"reason":"رفض صلاحية المشاهدة"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without payment:manage reversed a payment")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_payment(%s,%s::jsonb)",
                        (company_a, json.dumps({
                            "kind":"receive","contact_id":contact_id,"date":date.today().isoformat(),
                            "amount":1,"bank_account_id":cash_account,
                            "idempotency_key":"viewer-payment-test-0001"
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without payment:manage created a payment")

        # Create the second tenant before the warehouse cross-company checks
        # below; the same tenant is reused by the final RLS isolation assertions.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            company_b = conn.execute("SELECT (public.create_company('مصنع باء')).id").fetchone()[0]
            other_warehouse = conn.execute("""
                INSERT INTO public.warehouses
                  (code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
                VALUES ('B-LOC','مخزن باء','مخزن باء',NULL,FALSE,'','',TRUE,%s,'')
                RETURNING id
            """, (company_b,)).fetchone()[0]
            other_main_wh = conn.execute(
                "SELECT id FROM public.warehouses WHERE company_id=%s AND code='MAIN'", (company_b,)
            ).fetchone()[0]

        # Regression: warehouse quantities and FIFO valuation must both remain
        # scoped to the warehouse that owns each stock layer.
        unit_id = conn.execute(
            "SELECT id FROM public.units_of_measure WHERE company_id=%s AND code='PCS'", (company_a,)
        ).fetchone()[0]
        raw_wh = conn.execute(
            "SELECT id FROM public.warehouses WHERE company_id=%s AND code='RAW'", (company_a,)
        ).fetchone()[0]
        fg_wh = conn.execute(
            "SELECT id FROM public.warehouses WHERE company_id=%s AND code='FG'", (company_a,)
        ).fetchone()[0]

        # Warehouse valuation must use each warehouse's own FIFO layers rather
        # than spreading all item value evenly by quantity across warehouses.
        valuation_item_id = conn.execute("""
            INSERT INTO public.items
              (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
               has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
               image_url,notes,is_active,company_id)
            VALUES ('WH-VALUATION-TEST','Warehouse valuation test','اختبار تقييم المخازن','',
                    'purchased',NULL,%s,TRUE,FALSE,10,15,NULL,0,%s,'','',TRUE,%s)
            RETURNING id
        """, (unit_id, raw_wh, company_a)).fetchone()[0]
        for warehouse_id, unit_cost, reference in (
            (raw_wh, 10, "WH-VALUATION-A"),
            (fg_wh, 40, "WH-VALUATION-B"),
        ):
            movement_id = conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                   created_by_id,created_at,company_id)
                VALUES (CURRENT_DATE,'receipt',%s,NULL,%s,10,%s,%s*10,'test',NULL,%s,'',
                        NULL,NULL,%s,now(),%s)
                RETURNING id
            """, (valuation_item_id, warehouse_id, unit_cost, unit_cost, reference, profile_a, company_a)).fetchone()[0]
            conn.execute("""
                INSERT INTO public.stock_layers
                  (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                   warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                VALUES (%s,NULL,CURRENT_DATE,10,10,%s,%s,%s,'test',NULL,now(),%s)
            """, (valuation_item_id, unit_cost, warehouse_id, movement_id, company_a))
        valuation_rows = conn.execute("""
            SELECT warehouse_id,quantity,value,unit_cost
            FROM public.stock_on_hand
            WHERE company_id=%s AND item_id=%s
        """, (company_a, valuation_item_id)).fetchall()
        valuation_by_warehouse = {row[0]: row[1:] for row in valuation_rows}
        assert float(valuation_by_warehouse[raw_wh][0]) == 10
        assert float(valuation_by_warehouse[raw_wh][1]) == 100
        assert float(valuation_by_warehouse[raw_wh][2]) == 10
        assert float(valuation_by_warehouse[fg_wh][0]) == 10
        assert float(valuation_by_warehouse[fg_wh][1]) == 400
        assert float(valuation_by_warehouse[fg_wh][2]) == 40

        item_id = conn.execute("""
            INSERT INTO public.items
              (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
               has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
               image_url,notes,is_active,company_id)
            VALUES ('STOCK-TEST','Stock test','اختبار مخزون','', 'purchased',NULL,%s,TRUE,
                    FALSE,10,15,NULL,0,%s,'','',TRUE,%s)
            RETURNING id
        """, (unit_id, fg_wh, company_a)).fetchone()[0]
        variant_id = conn.execute("""
            INSERT INTO public.item_variants
              (item_id,code,colour,size,attributes,barcode,is_active,company_id)
            VALUES (%s,'STOCK-TEST-V1','','','{}'::jsonb,'STOCK-TEST-V1',TRUE,%s)
            RETURNING id
        """, (item_id, company_a)).fetchone()[0]
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            try:
                with conn.transaction():
                    conn.execute("SELECT public.delete_warehouse(%s,%s)",(company_a,fg_wh))
            except psycopg.Error as exc:
                assert exc.sqlstate=="23503"
            else:
                raise AssertionError("Warehouse referenced by an item default was deleted")
        main_wh = conn.execute(
            "SELECT id FROM public.warehouses WHERE company_id=%s AND code='MAIN'", (company_a,)
        ).fetchone()[0]

        # Warehouse creation validates and audits the selected parent.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            created_wh = unpack_json(conn.execute(
                "SELECT public.create_warehouse(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"WH-TEST-NEW","name":"Test sub warehouse","name_ar":"مخزن فرعي للاختبار",
                    "parent_id":main_wh,"is_group":False
                }))
            ).fetchone()[0])
            assert created_wh["parent_id"]==main_wh
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_warehouse(%s,%s::jsonb)",
                        (company_a,json.dumps({
                            "code":"WH-TEST-DUP","name":"Test sub warehouse","parent_id":main_wh
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Duplicate warehouse name under one parent was accepted")
            deleted_wh = unpack_json(conn.execute(
                "SELECT public.delete_warehouse(%s,%s)",(company_a,created_wh["id"])
            ).fetchone()[0])
            assert deleted_wh["deleted"] is True
            assert conn.execute(
                "SELECT count(*) FROM public.warehouses WHERE id=%s",(created_wh["id"],)
            ).fetchone()[0]==0
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='warehouse' AND entity_id=%s AND action='warehouse.delete'",
                (company_a,created_wh["id"])
            ).fetchone()[0]==1
            for bad_parent in [fg_wh,other_main_wh]:
                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.create_warehouse(%s,%s::jsonb)",
                            (company_a,json.dumps({
                                "code":"WH-TEST-BAD-"+str(bad_parent),"name":"Bad parent "+str(bad_parent),
                                "parent_id":bad_parent
                            }))
                        )
                except psycopg.Error:
                    pass
                else:
                    raise AssertionError("Warehouse creation accepted a leaf or foreign-company parent")

        # Warehouse lifecycle edits enforce the tree in PostgreSQL, not only
        # in the browser. Deactivation remains reversible; cycles and foreign
        # company parents are rejected.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            renamed_wh = unpack_json(conn.execute(
                "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                (company_a,raw_wh,json.dumps({"name":"Raw materials renamed","parent_id":main_wh}))
            ).fetchone()[0])
            assert renamed_wh["name"]=="Raw materials renamed"
            for bad_parent in [raw_wh,fg_wh,other_main_wh]:
                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                            (company_a,raw_wh,json.dumps({"parent_id":bad_parent}))
                        )
                except psycopg.Error:
                    pass
                else:
                    raise AssertionError("Warehouse accepted a self, leaf or foreign-company parent")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                        (company_a,main_wh,json.dumps({"is_active":False}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Warehouse group with active children was deactivated")
            inactive_wh = unpack_json(conn.execute(
                "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                (company_a,raw_wh,json.dumps({"is_active":False}))
            ).fetchone()[0])
            assert inactive_wh["is_active"] is False
            active_wh = unpack_json(conn.execute(
                "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                (company_a,raw_wh,json.dumps({"is_active":True}))
            ).fetchone()[0])
            assert active_wh["is_active"] is True
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='warehouse' AND entity_id=%s AND action='warehouse.update'",
                (company_a,raw_wh)
            ).fetchone()[0] >= 3

        # Chart-of-accounts maintenance validates hierarchy, prevents
        # cycles and protects accounts with posted journal history.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            account_group = unpack_json(conn.execute(
                "SELECT public.create_account(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"9000-TEST","name":"Test account group","name_ar":"مجموعة اختبار",
                    "type":"expense","is_group":True,"currency":"EGP"
                }))
            ).fetchone()[0])
            account_subgroup = unpack_json(conn.execute(
                "SELECT public.create_account(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"9001-TEST","name":"Test sub-group","name_ar":"مجموعة فرعية",
                    "type":"expense","is_group":True,"parent_id":account_group["id"],"currency":"EGP"
                }))
            ).fetchone()[0])
            account_leaf = unpack_json(conn.execute(
                "SELECT public.create_account(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"9010-TEST","name":"Test expense","name_ar":"مصروف اختبار",
                    "type":"expense","is_group":False,"parent_id":account_subgroup["id"],"currency":"EGP"
                }))
            ).fetchone()[0])
            updated_account = unpack_json(conn.execute(
                "SELECT public.update_account(%s,%s,%s::jsonb)",
                (company_a,account_leaf["id"],json.dumps({"name":"Updated test expense","name_ar":"مصروف معدل"}))
            ).fetchone()[0])
            assert updated_account["name"]=="Updated test expense"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_account(%s,%s,%s::jsonb)",
                        (company_a,account_group["id"],json.dumps({"parent_id":account_subgroup["id"]}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Account hierarchy accepted a descendant parent cycle")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_account(%s,%s,%s::jsonb)",
                        (company_a,account_group["id"],json.dumps({"is_group":False}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Account with children was converted to a posting account")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_account(%s,%s,%s::jsonb)",
                        (company_a,cash_account,json.dumps({"type":"income"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Account type changed after posted journal activity")
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='account' AND entity_id=%s AND action IN ('account.create','account.update')",
                (company_a,account_leaf["id"])
            ).fetchone()[0] >= 2
            disposable_account = unpack_json(conn.execute(
                "SELECT public.create_account(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"9020-TEST","name":"Disposable account","type":"expense","is_group":False
                }))
            ).fetchone()[0])
            deleted_account = unpack_json(conn.execute(
                "SELECT public.delete_account(%s,%s)",(company_a,disposable_account["id"])
            ).fetchone()[0])
            assert deleted_account["deleted"] is True
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='account' AND entity_id=%s AND action='account.delete'",
                (company_a,disposable_account["id"])
            ).fetchone()[0]==1
            try:
                with conn.transaction():
                    conn.execute("SELECT public.delete_account(%s,%s)",(company_a,cash_account))
            except psycopg.Error as exc:
                assert exc.sqlstate=="23503"
            else:
                raise AssertionError("Account referenced by journal lines was deleted")

        # Item edits and variant additions are permissioned, tenant-scoped
        # database transactions; a duplicate barcode or invalid reference
        # cannot leave a partial catalogue update.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            updated_item = unpack_json(conn.execute(
                "SELECT public.update_item(%s,%s,%s::jsonb)",
                (company_a,item_id,json.dumps({
                    "name":"Stock test updated","name_ar":"اختبار مخزون معدل",
                    "purchase_price":11,"sale_price":16,"default_warehouse_id":fg_wh
                }))
            ).fetchone()[0])
            assert updated_item["name"]=="Stock test updated"
            assert float(updated_item["purchase_price"])==11
            added_variant = unpack_json(conn.execute(
                "SELECT public.add_item_variant(%s,%s,%s::jsonb)",
                (company_a,item_id,json.dumps({
                    "code":"STOCK-TEST-V2","colour":"كحلي","size":"L",
                    "barcode":"STOCK-TEST-V2","attributes":"{}"
                }))
            ).fetchone()[0])
            assert added_variant["code"]=="STOCK-TEST-V2"
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='item' AND entity_id=%s AND action IN ('item.update','item.variant.add')",
                (company_a,item_id)
            ).fetchone()[0] >= 2, "Item maintenance did not append audit events"
            assert conn.execute(
                "SELECT has_variants FROM public.items WHERE id=%s",(item_id,)
            ).fetchone()[0] is True
            invariant_item = unpack_json(conn.execute(
                "SELECT public.update_item(%s,%s,%s::jsonb)",
                (company_a,item_id,json.dumps({"has_variants":False}))
            ).fetchone()[0])
            assert invariant_item["has_variants"] is True, "Item edit hid existing variants"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.add_item_variant(%s,%s,%s::jsonb)",
                        (company_a,item_id,json.dumps({
                            "code":"STOCK-TEST-DUP","barcode":"STOCK-TEST-V2"
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Duplicate company barcode was accepted")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_item(%s,%s,%s::jsonb)",
                        (company_a,item_id,json.dumps({"purchase_price":-1}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Negative item purchase price was accepted")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_item(%s,%s,%s::jsonb)",
                        (company_a,item_id,json.dumps({"default_warehouse_id":other_warehouse}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Item accepted a default warehouse from another company")

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_item(%s,%s,%s::jsonb)",
                        (company_a,item_id,json.dumps({"name":"Viewer update denied"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without item:manage updated an item")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.add_item_variant(%s,%s,%s::jsonb)",
                        (company_a,item_id,json.dumps({"code":"VIEWER-VARIANT","barcode":"VIEWER-VARIANT"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without item:manage added an item variant")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_warehouse(%s,%s::jsonb)",
                        (company_a,json.dumps({"code":"WH-VIEWER","name":"Viewer warehouse denied"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without warehouse:manage created a warehouse")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_warehouse(%s,%s,%s::jsonb)",
                        (company_a,raw_wh,json.dumps({"name":"Viewer warehouse edit denied"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without warehouse:manage updated a warehouse")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_account(%s,%s::jsonb)",
                        (company_a,json.dumps({
                            "code":"VIEWER-ACCOUNT","name":"Viewer account denied",
                            "name_ar":"مرفوض","type":"expense","is_group":False
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without account:manage created an account")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_contact(%s,%s::jsonb)",
                        (company_a,json.dumps({"name":"Viewer contact denied","kind":"customer"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without contact:manage created a contact")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_contact(%s,%s,%s::jsonb)",
                        (company_a,contact_id,json.dumps({"name":"Viewer contact edit denied"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without contact:manage updated a contact")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.delete_contact(%s,%s)",
                        (company_a,contact_id)
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without contact:manage deleted a contact")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.delete_warehouse(%s,%s)",
                        (company_a,raw_wh)
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without warehouse:manage deleted a warehouse")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.delete_account(%s,%s)",
                        (company_a,cash_account)
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without account:manage deleted an account")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_account(%s,%s,%s::jsonb)",
                        (company_a,account_leaf["id"],json.dumps({"name":"Viewer account edit denied"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without account:manage updated an account")

        # Seed historical stock fixtures as the database owner; the prior
        # viewer/tenant checks intentionally used SET LOCAL ROLE authenticated.
        conn.execute("RESET ROLE")
        receipt_id = conn.execute("""
            INSERT INTO public.stock_movements
              (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
               source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
               created_by_id,created_at,company_id)
            VALUES (CURRENT_DATE,'receipt',%s,%s,%s,10,10,100,'purchase',NULL,'TEST-RECEIPT','',
                    NULL,NULL,%s,now(),%s) RETURNING id
        """, (item_id, variant_id, raw_wh, profile_a, company_a)).fetchone()[0]
        conn.execute("""
            INSERT INTO public.stock_layers
              (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
               warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES (%s,%s,CURRENT_DATE,10,10,10,%s,%s,'purchase',NULL,now(),%s)
        """, (item_id, variant_id, raw_wh, receipt_id, company_a))
        conn.execute("""
            INSERT INTO public.stock_movements
              (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
               source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
               created_by_id,created_at,company_id)
            VALUES (CURRENT_DATE,'transfer_out',%s,%s,%s,-4,0,0,'transfer',NULL,'TEST-TRANSFER','',
                    NULL,NULL,%s,now(),%s),
                   (CURRENT_DATE,'transfer_in',%s,%s,%s,4,0,0,'transfer',NULL,'TEST-TRANSFER','',
                    NULL,NULL,%s,now(),%s)
        """, (item_id, variant_id, raw_wh, profile_a, company_a,
              item_id, variant_id, fg_wh, profile_a, company_a))
        # Keep the FIFO layer ledger consistent with the transfer movements:
        # four units leave RAW and arrive in FG at the same carrying cost.
        conn.execute(
            "UPDATE public.stock_layers SET quantity_remaining=6 WHERE company_id=%s AND movement_id=%s",
            (company_a, receipt_id),
        )
        conn.execute("""
            INSERT INTO public.stock_layers
              (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
               warehouse_id,movement_id,source_type,source_id,created_at,company_id)
            VALUES (%s,%s,CURRENT_DATE,4,4,10,%s,
              (SELECT id FROM public.stock_movements
               WHERE company_id=%s AND item_id=%s AND variant_id=%s
                 AND kind='transfer_in' AND reference='TEST-TRANSFER' AND warehouse_id=%s
               ORDER BY id DESC LIMIT 1),
              'transfer',NULL,now(),%s)
        """, (item_id, variant_id, fg_wh, company_a, item_id, variant_id, fg_wh, company_a))
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            rows = conn.execute(
                "SELECT warehouse_id,quantity,value,unit_cost FROM public.stock_on_hand WHERE item_id=%s",
                (item_id,),
            ).fetchall()
            by_wh = {row[0]: row for row in rows}
            assert len(by_wh) == 2, f"Expected two warehouse stock rows, got {rows}"
            assert float(by_wh[raw_wh][1]) == 6 and float(by_wh[raw_wh][2]) == 60
            assert float(by_wh[fg_wh][1]) == 4 and float(by_wh[fg_wh][2]) == 40
            assert float(by_wh[raw_wh][3]) == 10 and float(by_wh[fg_wh][3]) == 10

        # Damaged stock is moved atomically to the dedicated warehouse,
        # valued from the same company-wide costing pool, and journaled once.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            damage_payload = {
                "item_id":item_id,"variant_id":variant_id,"warehouse_id":raw_wh,
                "quantity":1,"movement_date":date.today().isoformat(),
                "reason":"عيب تصنيع","idempotency_key":"stock-damage-test-0001"
            }
            damaged = unpack_json(conn.execute(
                "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                (company_a,json.dumps(damage_payload))
            ).fetchone()[0])
            damaged_replay = unpack_json(conn.execute(
                "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                (company_a,json.dumps(damage_payload))
            ).fetchone()[0])
            assert damaged["id"] == damaged_replay["id"]
            assert float(damaged["quantity"]) == 1
            assert float(damaged["total_cost"]) == 10
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE company_id=%s AND source_type='damage' AND source_id=%s",
                (company_a,damaged["id"])
            ).fetchone()[0] == 2, "Damage retry duplicated stock movements"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND source_type='stock_damage' AND source_id=%s",
                (company_a,damaged["id"])
            ).fetchone()[0] == 1, "Damage retry duplicated the loss journal"
            damage_rows = conn.execute(
                "SELECT warehouse_id,quantity FROM public.stock_on_hand WHERE item_id=%s",
                (item_id,)
            ).fetchall()
            damage_qty = {row[0]:float(row[1]) for row in damage_rows}
            dmg_wh = damaged["damaged_warehouse_id"]
            assert damage_qty[raw_wh] == 5 and damage_qty[fg_wh] == 4 and damage_qty[dmg_wh] == 1

        # Weighted-average costing is tested on an isolated item so the
        # invoice/production FIFO fixtures below retain their original layers.
        with conn.transaction():
            wa_item_id = conn.execute("""
                INSERT INTO public.items
                  (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
                   has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
                   image_url,notes,is_active,company_id)
                VALUES ('STOCK-WA-TEST','Weighted average test','اختبار متوسط التكلفة','',
                    'purchased',NULL,%s,TRUE,FALSE,10,15,NULL,0,%s,'','',TRUE,%s)
                RETURNING id
            """,(unit_id,raw_wh,company_a)).fetchone()[0]
            wa_variant_id = conn.execute("""
                INSERT INTO public.item_variants
                  (item_id,code,colour,size,attributes,barcode,is_active,company_id)
                VALUES (%s,'STOCK-WA-TEST-V1','','','{}','STOCK-WA-TEST-V1',TRUE,%s)
                RETURNING id
            """,(wa_item_id,company_a)).fetchone()[0]
            wa_receipt_one = conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,created_by_id,created_at,company_id)
                VALUES (CURRENT_DATE,'receipt',%s,%s,%s,10,10,100,'purchase',NULL,
                        'WA-RECEIPT-1','',%s,now(),%s) RETURNING id
            """,(wa_item_id,wa_variant_id,raw_wh,profile_a,company_a)).fetchone()[0]
            conn.execute("""
                INSERT INTO public.stock_layers
                  (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                   warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                VALUES (%s,%s,CURRENT_DATE,10,10,10,%s,%s,'purchase',NULL,now(),%s)
            """,(wa_item_id,wa_variant_id,raw_wh,wa_receipt_one,company_a))
            wa_receipt_two = conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,created_by_id,created_at,company_id)
                VALUES (CURRENT_DATE,'receipt',%s,%s,%s,10,20,200,'purchase',NULL,
                        'WA-RECEIPT-2','',%s,now(),%s) RETURNING id
            """,(wa_item_id,wa_variant_id,raw_wh,profile_a,company_a)).fetchone()[0]
            conn.execute("""
                INSERT INTO public.stock_layers
                  (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                   warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                VALUES (%s,%s,CURRENT_DATE,10,10,20,%s,%s,'purchase',NULL,now(),%s)
            """,(wa_item_id,wa_variant_id,raw_wh,wa_receipt_two,company_a))
            conn.execute("""
                INSERT INTO public.company_settings(company_id,key,value)
                VALUES (%s,'costing_method','weighted_average')
                ON CONFLICT(company_id,key) DO UPDATE SET value=EXCLUDED.value
            """,(company_a,))

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            weighted_payload = {
                "item_id":wa_item_id,"variant_id":wa_variant_id,"warehouse_id":raw_wh,
                "quantity":1,"movement_date":date.today().isoformat(),
                "reason":"اختبار متوسط التكلفة",
                "idempotency_key":"stock-damage-weighted-average-0001"
            }
            weighted_damage = unpack_json(conn.execute(
                "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                (company_a,json.dumps(weighted_payload))
            ).fetchone()[0])
            assert abs(float(weighted_damage["total_cost"])-15.0)<0.0001
            remaining_layer_costs = conn.execute(
                "SELECT DISTINCT unit_cost FROM public.stock_layers WHERE company_id=%s AND item_id=%s AND variant_id=%s AND quantity_remaining>0",
                (company_a,wa_item_id,wa_variant_id)
            ).fetchall()
            assert len(remaining_layer_costs)==1 and abs(float(remaining_layer_costs[0][0])-15.0)<0.000001

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                        (company_a,json.dumps({
                            **damage_payload,"idempotency_key":"viewer-damage-test-0001"
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without stock:manage created a damage movement")

        # Item plus variants must be one transaction: a duplicate existing
        # variant code cannot leave a parent item without its variants.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            invalid_item_payload = {
                "code":"ATOMIC-ITEM-ROLLBACK","name":"Atomic rollback item",
                "name_ar":"صنف اختبار التراجع","item_type":"purchased",
                "track_inventory":True,"base_unit_id":unit_id,
                "default_warehouse_id":fg_wh,
                "variants":[{"code":"STOCK-TEST-V1","colour":"أحمر","size":"M","barcode":"ATOMIC-BAD-BARCODE"}]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                        (company_a,json.dumps(invalid_item_payload))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Item with an existing variant code was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.items WHERE company_id=%s AND code='ATOMIC-ITEM-ROLLBACK'",
                (company_a,)
            ).fetchone()[0] == 0, "Failed variant insert left a partial item"

            valid_item_payload = {
                "code":"ATOMIC-ITEM-OK","name":"Atomic item",
                "name_ar":"صنف ذري","item_type":"manufactured",
                "track_inventory":True,"base_unit_id":unit_id,
                "default_warehouse_id":fg_wh,
                "variants":[
                    {"code":"ATOMIC-ITEM-OK-RED-S","colour":"أحمر","size":"S","barcode":"ATOMIC-BARCODE-RED"},
                    {"code":"ATOMIC-ITEM-OK-BLUE-M","colour":"أزرق","size":"M","barcode":"ATOMIC-BARCODE-BLUE"}
                ]
            }
            atomic_item = unpack_json(conn.execute(
                "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                (company_a,json.dumps(valid_item_payload))
            ).fetchone()[0])
            assert atomic_item["code"]=="ATOMIC-ITEM-OK"
            assert len(atomic_item["variants"])==2
            assert {v["barcode"] for v in atomic_item["variants"]}=={
                "ATOMIC-BARCODE-RED","ATOMIC-BARCODE-BLUE"
            }
            assert conn.execute(
                "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname='uq_item_variants_company_barcode'"
            ).fetchone()[0] == 1

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                        (company_a,json.dumps({
                            **valid_item_payload,"code":"VIEWER-ITEM-DENIED",
                            "variants":[],"idempotency_key":"viewer-item-create-0001"
                        }))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without item:manage created an item")

        # Purchase returns must consume and revalue layers in the source warehouse only.
        # A cheaper/older layer in another warehouse must never satisfy this return.
        with conn.transaction():
            conn.execute("""
                INSERT INTO public.company_settings(company_id,key,value)
                VALUES (%s,'costing_method','weighted_average')
                ON CONFLICT(company_id,key) DO UPDATE SET value=EXCLUDED.value
            """,(company_a,))
            return_wh_item_id = conn.execute("""
                INSERT INTO public.items
                  (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
                   has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
                   image_url,notes,is_active,company_id)
                VALUES ('PUR-RETURN-WH-TEST','Purchase return warehouse test','اختبار مخزن المرتجع','',
                        'purchased',NULL,%s,TRUE,TRUE,12,15,NULL,0,%s,'','',TRUE,%s)
                RETURNING id
            """,(unit_id,raw_wh,company_a)).fetchone()[0]
            return_wh_variant_id = conn.execute("""
                INSERT INTO public.item_variants
                  (item_id,code,colour,size,attributes,barcode,is_active,company_id)
                VALUES (%s,'PUR-RETURN-WH-TEST-V1','أزرق','M','{}'::jsonb,
                        'PUR-RETURN-WH-TEST-V1',TRUE,%s)
                RETURNING id
            """,(return_wh_item_id,company_a)).fetchone()[0]
            other_wh_receipt_id = conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                   created_by_id,created_at,company_id)
                VALUES (%s,'receipt',%s,%s,%s,5,100,500,'test',NULL,
                        'PUR-RETURN-OTHER-WH','',NULL,NULL,%s,now(),%s)
                RETURNING id
            """,(date.today()-timedelta(days=10),return_wh_item_id,return_wh_variant_id,fg_wh,profile_a,company_a)).fetchone()[0]
            conn.execute("""
                INSERT INTO public.stock_layers
                  (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                   warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                VALUES (%s,%s,%s,5,5,100,%s,%s,'test',NULL,now(),%s)
            """,(return_wh_item_id,return_wh_variant_id,date.today()-timedelta(days=10),fg_wh,other_wh_receipt_id,company_a))

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            return_supplier = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "name":"مورد مرتجع المخازن","kind":"supplier","phone":"01010000003",
                    "address":"اختبار","governorate":"البحيرة","city":"دمنهور"
                }))
            ).fetchone()[0])
            return_purchase_payload = {
                "kind":"purchase","contact_id":return_supplier["id"],
                "issue_date":date.today().isoformat(),
                "idempotency_key":"purchase-return-warehouse-create-0001",
                "lines":[
                    {"description":"طبقة مخزن خامات أولى","quantity":1,"unit_price":10,
                     "discount_rate":0,"tax_rate":0,"item_id":return_wh_item_id,
                     "variant_id":return_wh_variant_id,"warehouse_id":raw_wh},
                    {"description":"طبقة مخزن خامات ثانية","quantity":1,"unit_price":14,
                     "discount_rate":0,"tax_rate":0,"item_id":return_wh_item_id,
                     "variant_id":return_wh_variant_id,"warehouse_id":raw_wh}
                ]
            }
            return_purchase_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                (company_a,json.dumps(return_purchase_payload))
            ).fetchone()[0])
            conn.execute(
                "SELECT public.issue_invoice(%s,%s)",
                (company_a,return_purchase_draft["id"])
            )
            return_source_line_id = conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s ORDER BY id LIMIT 1",
                (return_purchase_draft["id"],)
            ).fetchone()[0]
            warehouse_return = unpack_json(conn.execute(
                "SELECT public.create_invoice_return(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "original_invoice_id":return_purchase_draft["id"],
                    "issue_date":date.today().isoformat(),
                    "notes":"اختبار عزل تكلفة المرتجع حسب المخزن",
                    "idempotency_key":"purchase-return-warehouse-return-0001",
                    "lines":[{"source_line_id":return_source_line_id,"quantity":1}]
                }))
            ).fetchone()[0])
            return_movement = conn.execute("""
                SELECT id,warehouse_id,quantity,total_cost
                FROM public.stock_movements
                WHERE company_id=%s AND source_type='invoice_return' AND source_id=%s
            """,(company_a,warehouse_return["id"])).fetchone()
            assert return_movement[1]==raw_wh
            assert float(return_movement[2])==-1
            assert abs(float(return_movement[3])-12.0)<0.0001, return_movement
            return_consumption = conn.execute("""
                SELECT layer.warehouse_id,consumption.quantity,
                       consumption.unit_cost,consumption.total_cost
                FROM public.stock_consumptions consumption
                JOIN public.stock_layers layer ON layer.id=consumption.layer_id
                WHERE consumption.movement_id=%s
            """,(return_movement[0],)).fetchone()
            assert return_consumption[0]==raw_wh, return_consumption
            assert float(return_consumption[1])==1
            assert abs(float(return_consumption[2])-12.0)<0.0001
            assert abs(float(return_consumption[3])-12.0)<0.0001
            remaining_by_warehouse = {
                row[0]:(float(row[1]),float(row[2]))
                for row in conn.execute("""
                    SELECT warehouse_id,sum(quantity_remaining),
                           sum(quantity_remaining*unit_cost)
                    FROM public.stock_layers
                    WHERE company_id=%s AND item_id=%s AND quantity_remaining>0
                    GROUP BY warehouse_id
                """,(company_a,return_wh_item_id)).fetchall()
            }
            assert remaining_by_warehouse[raw_wh]==(1.0,12.0), remaining_by_warehouse
            assert remaining_by_warehouse[fg_wh]==(5.0,500.0), remaining_by_warehouse

        # Restore FIFO for the independent invoice-issue regression below.
        with conn.transaction():
            conn.execute("""
                INSERT INTO public.company_settings(company_id,key,value)
                VALUES (%s,'costing_method','fifo')
                ON CONFLICT(company_id,key) DO UPDATE SET value=EXCLUDED.value
            """,(company_a,))

        # Invoice issue must be atomic across FIFO layers, stock movements,
        # line cost snapshots and the balanced general-ledger entry.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            issue_payload = {
                "kind":"sales","contact_id":contact_id,"issue_date":date.today().isoformat(),
                "idempotency_key":"invoice-issue-test-create-01",
                "lines":[{
                    "description":"منتج مخزني","quantity":2,"unit_price":20,
                    "discount_rate":0,"tax_rate":0,"item_id":item_id,
                    "variant_id":variant_id,"warehouse_id":fg_wh
                }]
            }
            issue_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                (company_a,json.dumps(issue_payload))
            ).fetchone()[0])
            issued = unpack_json(conn.execute(
                "SELECT public.issue_invoice(%s,%s)",
                (company_a,issue_draft["id"])
            ).fetchone()[0])
            issued_replay = unpack_json(conn.execute(
                "SELECT public.issue_invoice(%s,%s)",
                (company_a,issue_draft["id"])
            ).fetchone()[0])
            assert issued["status"]=="issued" and issued["journal_entry_id"]
            assert issued_replay["already_issued"] is True
            line_cost = conn.execute(
                "SELECT cost_amount,quantity_purchased,quantity_manufactured FROM public.invoice_lines WHERE invoice_id=%s",
                (issue_draft["id"],)
            ).fetchone()
            assert float(line_cost[0])==20 and float(line_cost[1])==2 and float(line_cost[2])==0, line_cost
            movement = conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE source_type='invoice' AND source_id=%s",
                (issue_draft["id"],)
            ).fetchone()
            assert float(movement[0])==-2 and float(movement[1])==20, movement
            consumption = conn.execute(
                "SELECT sum(quantity),sum(total_cost) FROM public.stock_consumptions WHERE movement_id=("
                "SELECT id FROM public.stock_movements WHERE source_type='invoice' AND source_id=%s)",
                (issue_draft["id"],)
            ).fetchone()
            assert float(consumption[0])==2 and float(consumption[1])==20, consumption
            journal_total = conn.execute(
                "SELECT sum(debit),sum(credit) FROM public.journal_lines WHERE entry_id=%s",
                (issued["journal_entry_id"],)
            ).fetchone()
            assert float(journal_total[0])==60 and float(journal_total[1])==60, journal_total

            # Source-generated invoice journals must be reversed only through
            # the invoice void/edit RPC, never through the generic journal RPC.
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                        (company_a, issued["journal_entry_id"], date.today(), "journal-reverse-issued-invoice-0001"),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate == "55000", exc
            else:
                raise AssertionError("A source-generated invoice journal was reversed through the generic journal RPC")
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (issued["journal_entry_id"],),
            ).fetchone()[0] is None
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND reverses_entry_id=%s",
                (company_a, issued["journal_entry_id"]),
            ).fetchone()[0] == 0

            # Payment reversal restores invoice allocation and paid status,
            # while retaining the original and reversing journal entries.
            allocation_payment_payload = {
                "kind":"receive","contact_id":contact_id,
                "date":date.today().isoformat(),"amount":20,
                "invoice_id":issue_draft["id"],
                "bank_account_id":cash_account,"reference":"PAY-ALLOC-REV",
                "idempotency_key":"payment-allocation-reversal-0001"
            }
            allocation_payment = unpack_json(conn.execute(
                "SELECT public.create_payment(%s,%s::jsonb)",
                (company_a,json.dumps(allocation_payment_payload))
            ).fetchone()[0])
            paid_state = conn.execute(
                "SELECT amount_paid,status FROM public.invoices WHERE id=%s",
                (issue_draft["id"],)
            ).fetchone()
            assert float(paid_state[0])==20 and paid_state[1]=="partially_paid"
            assert conn.execute(
                "SELECT count(*) FROM public.payment_allocations WHERE payment_id=%s",
                (allocation_payment["id"],)
            ).fetchone()[0] == 1
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                        (company_a,issue_draft["id"],json.dumps({"reason":"رفض الإلغاء مع رصيد مدفوع"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Invoice with an allocated payment was voided")
            allocation_reversal = unpack_json(conn.execute(
                "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                (company_a,allocation_payment["id"],json.dumps({"reason":"اختبار عكس تخصيص فاتورة"}))
            ).fetchone()[0])
            allocation_reversal_replay = unpack_json(conn.execute(
                "SELECT public.reverse_payment(%s,%s,%s::jsonb)",
                (company_a,allocation_payment["id"],json.dumps({"reason":"إعادة إرسال"}))
            ).fetchone()[0])
            assert allocation_reversal["status"]=="reversed"
            assert allocation_reversal_replay["status"]=="reversed"
            unpaid_state = conn.execute(
                "SELECT amount_paid,status FROM public.invoices WHERE id=%s",
                (issue_draft["id"],)
            ).fetchone()
            assert float(unpaid_state[0])==0 and unpaid_state[1]=="issued"
            assert conn.execute(
                "SELECT count(*) FROM public.payment_allocations WHERE payment_id=%s AND reversed_at IS NULL",
                (allocation_payment["id"],)
            ).fetchone()[0] == 0
            assert conn.execute(
                "SELECT count(*) FROM public.payment_allocations WHERE payment_id=%s AND reversed_at IS NOT NULL AND reversal_journal_id IS NOT NULL",
                (allocation_payment["id"],)
            ).fetchone()[0] == 1, "Reversal deleted the original invoice allocation instead of preserving its audit record"
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND source_type='payment_reversal' AND source_id=%s",
                (company_a,allocation_payment["id"])
            ).fetchone()[0] == 1

            # A stock shortage must leave the invoice draft and all stock/journal
            # tables untouched (the stock movement inserted earlier in the RPC
            # is part of the same transaction and therefore rolls back).
            shortage_payload = dict(issue_payload)
            shortage_payload["idempotency_key"]="invoice-issue-shortage-01"
            shortage_payload["lines"]=[dict(issue_payload["lines"][0],quantity=99)]
            shortage_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                (company_a,json.dumps(shortage_payload))
            ).fetchone()[0])
            before_movements = conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE source_type='invoice' AND source_id=%s",
                (shortage_draft["id"],)
            ).fetchone()[0]
            try:
                with conn.transaction():
                    conn.execute("SELECT public.issue_invoice(%s,%s)",(company_a,shortage_draft["id"]))
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Invoice issue accepted a quantity greater than warehouse stock")
            assert conn.execute(
                "SELECT status FROM public.invoices WHERE id=%s",(shortage_draft["id"],)
            ).fetchone()[0]=="draft"
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE source_type='invoice' AND source_id=%s",
                (shortage_draft["id"],)
            ).fetchone()[0]==before_movements

            source_line_id = conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                (issue_draft["id"],)
            ).fetchone()[0]
            return_payload = {
                "original_invoice_id":issue_draft["id"],
                "issue_date":date.today().isoformat(),
                "notes":"مرتجع اختبار",
                "idempotency_key":"invoice-return-test-0001",
                "lines":[{"source_line_id":source_line_id,"quantity":1}]
            }
            returned = unpack_json(conn.execute(
                "SELECT public.create_invoice_return(%s,%s::jsonb)",
                (company_a,json.dumps(return_payload))
            ).fetchone()[0])
            returned_replay = unpack_json(conn.execute(
                "SELECT public.create_invoice_return(%s,%s::jsonb)",
                (company_a,json.dumps(return_payload))
            ).fetchone()[0])
            assert returned["status"]=="issued" and returned["return_of_id"]==issue_draft["id"]
            assert returned["id"]==returned_replay["id"], "Return idempotency created a duplicate"
            return_line = conn.execute(
                "SELECT quantity,cost_amount,cost_purchased,cost_manufactured,source_line_id "
                "FROM public.invoice_lines WHERE invoice_id=%s",
                (returned["id"],)
            ).fetchone()
            assert float(return_line[0])==1 and float(return_line[1])==10
            assert float(return_line[2])==10 and float(return_line[3])==0
            assert return_line[4]==source_line_id
            return_move = conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements "
                "WHERE source_type='invoice_return' AND source_id=%s",
                (returned["id"],)
            ).fetchone()
            assert float(return_move[0])==1 and float(return_move[1])==10
            return_journal = conn.execute(
                "SELECT sum(debit),sum(credit) FROM public.journal_lines WHERE entry_id=%s",
                (returned["journal_entry_id"],)
            ).fetchone()
            assert float(return_journal[0])==30 and float(return_journal[1])==30

            excessive_return = dict(return_payload)
            excessive_return["idempotency_key"]="invoice-return-excessive-0001"
            excessive_return["lines"]=[{"source_line_id":source_line_id,"quantity":2}]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_invoice_return(%s,%s::jsonb)",
                        (company_a,json.dumps(excessive_return))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Return accepted more than the remaining source-line quantity")
            assert conn.execute(
                "SELECT count(*) FROM public.invoices WHERE return_of_id=%s",
                (issue_draft["id"],)
            ).fetchone()[0]==1, "Rejected return left a partial credit note"

            # Issued returns and source invoices with active returns cannot be voided.
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                        (company_a,returned["id"],json.dumps({"reason":"رفض إلغاء المرتجع"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Issued return invoice was voided")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                        (company_a,issue_draft["id"],json.dumps({"reason":"رفض إلغاء مصدر له مرتجع"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Source invoice with an active return was voided")

            # A separate unreturned sales invoice can be voided: its stock layer
            # is restored at the original issue cost and its journal is reversed.
            void_payload = dict(issue_payload)
            void_payload["idempotency_key"]="invoice-void-success-0001"
            void_payload["lines"]=[dict(issue_payload["lines"][0],quantity=1)]
            void_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                (company_a,json.dumps(void_payload))
            ).fetchone()[0])
            void_issued = unpack_json(conn.execute(
                "SELECT public.issue_invoice(%s,%s)",
                (company_a,void_draft["id"])
            ).fetchone()[0])
            stock_before_void = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,fg_wh)
            ).fetchone()[0]
            voided = unpack_json(conn.execute(
                "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                (company_a,void_draft["id"],json.dumps({"reason":"اختبار عكس الفاتورة"}))
            ).fetchone()[0])
            voided_replay = unpack_json(conn.execute(
                "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                (company_a,void_draft["id"],json.dumps({"reason":"إعادة إرسال"}))
            ).fetchone()[0])
            assert voided["status"]=="void" and voided_replay["status"]=="void"
            assert conn.execute(
                "SELECT status,reversal_journal_id,voided_at FROM public.invoices WHERE id=%s",
                (void_draft["id"],)
            ).fetchone()[0]=="void"
            void_stock = conn.execute(
                "SELECT sum(quantity),sum(total_cost),count(*) FROM public.stock_movements WHERE company_id=%s AND source_type='invoice_void' AND source_id=%s AND warehouse_id=%s",
                (company_a,void_draft["id"],fg_wh)
            ).fetchone()
            assert float(void_stock[0])==1 and float(void_stock[1])==10 and void_stock[2]==1
            stock_after_void = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,fg_wh)
            ).fetchone()[0]
            assert float(stock_after_void)==float(stock_before_void)+1
            original_void_journal = conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (void_issued["journal_entry_id"],)
            ).fetchone()[0]
            assert original_void_journal is not None
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND source_type='invoice_reversal' AND source_id=%s",
                (company_a,void_issued["journal_entry_id"])
            ).fetchone()[0] == 1
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE company_id=%s AND source_type='invoice_void' AND source_id=%s",
                (company_a,void_draft["id"])
            ).fetchone()[0] == 1, "Invoice void replay created duplicate stock movements"

            # Purchase invoice void must remove the original receipt from its
            # source warehouse, consume valuation layers, reverse the journal,
            # and retain the original invoice date in stock history.
            supplier = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "name":"مورد اختبار","kind":"supplier","phone":"01010000002",
                    "address":"مخزن المورد","governorate":"البحيرة","city":"دمنهور"
                }))
            ).fetchone()[0])
            supplier_id = supplier["id"]
            purchase_item_id = conn.execute("""
                INSERT INTO public.items
                  (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
                   has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
                   image_url,notes,is_active,company_id)
                VALUES ('PUR-VOID-TEST','Purchase void test','اختبار إلغاء شراء','', 'purchased',NULL,%s,TRUE,
                        FALSE,12,15,NULL,0,%s,'','',TRUE,%s)
                RETURNING id
            """,(unit_id,raw_wh,company_a)).fetchone()[0]
            purchase_variant_id = conn.execute("""
                INSERT INTO public.item_variants
                  (item_id,code,colour,size,attributes,barcode,is_active,company_id)
                VALUES (%s,'PUR-VOID-TEST-V1','','','{}'::jsonb,'PUR-VOID-TEST-V1',TRUE,%s)
                RETURNING id
            """,(purchase_item_id,company_a)).fetchone()[0]
            purchase_date = date.today() - timedelta(days=3)
            purchase_payload = {
                "kind":"purchase","contact_id":supplier_id,"issue_date":purchase_date.isoformat(),
                "idempotency_key":"purchase-void-create-0001",
                "lines":[{
                    "description":"شراء مخزون للاختبار","quantity":2,"unit_price":12,
                    "discount_rate":0,"tax_rate":0,"item_id":purchase_item_id,
                    "variant_id":purchase_variant_id,"warehouse_id":raw_wh
                }]
            }
            purchase_draft = unpack_json(conn.execute(
                "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                (company_a,json.dumps(purchase_payload))
            ).fetchone()[0])
            purchase_issued = unpack_json(conn.execute(
                "SELECT public.issue_invoice(%s,%s)",
                (company_a,purchase_draft["id"])
            ).fetchone()[0])
            purchase_first_journal_id=purchase_issued["journal_entry_id"]
            purchase_edit_payload={
                "kind":"purchase","contact_id":supplier_id,"issue_date":purchase_date.isoformat(),
                "notes":"فاتورة شراء بعد التعديل","discount_total":0,
                "idempotency_key":"purchase-edit-test-0001",
                "lines":[{
                    "description":"شراء مخزون بعد التعديل","quantity":2,"unit_price":13,
                    "discount_rate":0,"tax_rate":0,"item_id":purchase_item_id,
                    "variant_id":purchase_variant_id,"warehouse_id":raw_wh
                }]
            }
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                purchase_edited=unpack_json(conn.execute(
                    "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                    (company_a,purchase_draft["id"],json.dumps(purchase_edit_payload))
                ).fetchone()[0])
                assert purchase_edited["updated"] is True and purchase_edited["status"]=="issued"
                assert float(purchase_edited["total"])==26
                assert purchase_edited["journal_entry_id"]!=purchase_first_journal_id
                assert conn.execute(
                    "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                    (purchase_first_journal_id,)
                ).fetchone()[0] is not None
                assert conn.execute(
                    "SELECT description,unit_price FROM public.invoice_lines WHERE invoice_id=%s",
                    (purchase_draft["id"],)
                ).fetchone()==("شراء مخزون بعد التعديل",13)
                assert conn.execute(
                    "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='invoice' AND entity_id=%s AND action='invoice.edit.reversal'",
                    (company_a,purchase_draft["id"])
                ).fetchone()[0]==1
                purchase_issued=purchase_edited

            # Move the full receipt away from its source warehouse while
            # keeping the company-wide quantity unchanged. A void must reject
            # this: stock in another warehouse cannot satisfy the source
            # invoice's warehouse reversal.
            conn.execute("RESET ROLE")
            conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                   created_by_id,created_at,company_id)
                VALUES
                  (CURRENT_DATE,'transfer_out',%s,%s,%s,-2,13,-26,'transfer',NULL,'PUR-VOID-OUT','',
                   NULL,NULL,%s,now(),%s),
                  (CURRENT_DATE,'transfer_in',%s,%s,%s,2,13,26,'transfer',NULL,'PUR-VOID-IN','',
                   NULL,NULL,%s,now(),%s)
            """,(purchase_item_id,purchase_variant_id,raw_wh,profile_a,company_a,
                  purchase_item_id,purchase_variant_id,fg_wh,profile_a,company_a))
            conn.execute("SET LOCAL ROLE authenticated")
            moved_stock_edit_payload=dict(purchase_edit_payload)
            moved_stock_edit_payload["idempotency_key"]="purchase-edit-after-transfer-0001"
            moved_stock_edit_payload["lines"]=[{
                "description":"محاولة تعديل بعد التحويل","quantity":2,"unit_price":14,
                "discount_rate":0,"tax_rate":0,"item_id":purchase_item_id,
                "variant_id":purchase_variant_id,"warehouse_id":raw_wh
            }]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                        (company_a,purchase_draft["id"],json.dumps(moved_stock_edit_payload))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Issued purchase invoice edit ignored stock transferred from its source warehouse")
            assert float(conn.execute(
                "SELECT total FROM public.invoices WHERE id=%s",(purchase_draft["id"],)
            ).fetchone()[0])==(24 if os.environ.get("MSFACTORY_RECOVERY_ONLY") else 26)
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (purchase_issued["journal_entry_id"],)
            ).fetchone()[0] is None
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                        (company_a,purchase_draft["id"],json.dumps({"reason":"رفض الإلغاء بعد التحويل"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Purchase invoice void used stock from a different warehouse")
            assert conn.execute(
                "SELECT status FROM public.invoices WHERE id=%s",(purchase_draft["id"],)
            ).fetchone()[0]=="issued"
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (purchase_issued["journal_entry_id"],)
            ).fetchone()[0] is None

            # Return the quantity to its source warehouse; the same invoice
            # can now be voided safely, and the reversal remains one atomic fact.
            conn.execute("RESET ROLE")
            conn.execute("""
                INSERT INTO public.stock_movements
                  (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                   source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                   created_by_id,created_at,company_id)
                VALUES
                  (CURRENT_DATE,'transfer_out',%s,%s,%s,-2,13,-26,'transfer',NULL,'PUR-VOID-RETURN-OUT','',
                   NULL,NULL,%s,now(),%s),
                  (CURRENT_DATE,'transfer_in',%s,%s,%s,2,13,26,'transfer',NULL,'PUR-VOID-RETURN-IN','',
                   NULL,NULL,%s,now(),%s)
            """,(purchase_item_id,purchase_variant_id,fg_wh,profile_a,company_a,
                  purchase_item_id,purchase_variant_id,raw_wh,profile_a,company_a))
            conn.execute("SET LOCAL ROLE authenticated")
            purchase_voided = unpack_json(conn.execute(
                "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                (company_a,purchase_draft["id"],json.dumps({"reason":"اختبار عكس فاتورة شراء"}))
            ).fetchone()[0])
            assert purchase_voided["status"]=="void"
            purchase_void_stock = conn.execute(
                "SELECT quantity,total_cost,movement_date FROM public.stock_movements "
                "WHERE company_id=%s AND source_type='invoice_void' AND source_id=%s "
                "ORDER BY id DESC LIMIT 1",
                (company_a,purchase_draft["id"])
            ).fetchone()
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements "
                "WHERE company_id=%s AND source_type='invoice_void' AND source_id=%s",
                (company_a,purchase_draft["id"])
            ).fetchone()[0]==(1 if os.environ.get("MSFACTORY_RECOVERY_ONLY") else 2), "Purchase edit reversal and final void must both remain in stock history"
            assert float(purchase_void_stock[0])==-2 and float(purchase_void_stock[1])==(24 if os.environ.get("MSFACTORY_RECOVERY_ONLY") else 26)
            assert str(purchase_void_stock[2])==purchase_date.isoformat()
            purchase_original_journal = conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (purchase_issued["journal_entry_id"],)
            ).fetchone()[0]
            assert purchase_original_journal is not None
            assert conn.execute(
                "SELECT count(*) FROM public.journal_entries WHERE company_id=%s "
                "AND source_type='invoice_reversal' AND source_id=%s",
                (company_a,purchase_issued["journal_entry_id"])
            ).fetchone()[0]==1

            # Multi-variant production order: reserve/consume material, debit
            # WIP, receive finished goods, and reverse an in-progress order.
            alt_variant_id = conn.execute(
                "INSERT INTO public.item_variants(item_id,code,colour,size,attributes,barcode,is_active,company_id) "
                "VALUES (%s,'TEST-ALT','أزرق','L','{}','TEST-ALT',TRUE,%s) RETURNING id",
                (item_id,company_a)
            ).fetchone()[0]
            production_payload = {
                "item_id":item_id,"warehouse_id":fg_wh,
                "start_date":date.today().isoformat(),"notes":"أمر إنتاج تجريبي",
                "idempotency_key":"production-create-test-0001",
                "outputs":[{"variant_id":variant_id,"quantity":2},{"variant_id":alt_variant_id,"quantity":1}],
                "materials":[{
                    "item_id":item_id,"variant_id":variant_id,
                    "warehouse_id":fg_wh,"quantity":1,"notes":"خامة اختبار"
                }]
            }
            production_order = unpack_json(conn.execute(
                "SELECT public.create_work_order(%s,%s::jsonb)",
                (company_a,json.dumps(production_payload))
            ).fetchone()[0])
            production_replay = unpack_json(conn.execute(
                "SELECT public.create_work_order(%s,%s::jsonb)",
                (company_a,json.dumps(production_payload))
            ).fetchone()[0])
            assert production_order["id"]==production_replay["id"]
            expense_account = conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='5100'",
                (company_a,)
            ).fetchone()[0]
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                work_order_edit_payload = {
                    "item_id":item_id,"warehouse_id":fg_wh,
                    "start_date":date.today().isoformat(),"due_date":date.today().isoformat(),
                    "notes":"أمر إنتاج بعد التعديل",
                    "idempotency_key":"work-order-edit-test-0001",
                    "outputs":[
                        {"variant_id":variant_id,"quantity":3},
                        {"variant_id":alt_variant_id,"quantity":1}
                    ],
                    "materials":[{
                        "item_id":item_id,"variant_id":variant_id,
                        "warehouse_id":fg_wh,"quantity":1,"notes":"خامة بعد التعديل"
                    }],
                    "costs":[{"account_id":expense_account,"amount":7,"notes":"تطريز قبل بدء التشغيل"}]
                }
                work_order_updated = unpack_json(conn.execute(
                    "SELECT public.update_work_order(%s,%s,%s::jsonb)",
                    (company_a,production_order["id"],json.dumps(work_order_edit_payload))
                ).fetchone()[0])
                work_order_replay = unpack_json(conn.execute(
                    "SELECT public.update_work_order(%s,%s,%s::jsonb)",
                    (company_a,production_order["id"],json.dumps(work_order_edit_payload))
                ).fetchone()[0])
                assert work_order_updated == work_order_replay, "A retried work-order edit must return its cached response"
                assert work_order_updated["updated"] is True
                assert work_order_updated["status"] == "draft" and work_order_updated["quantity"] == 4
                assert conn.execute(
                    "SELECT count(*) FROM public.work_order_outputs WHERE company_id=%s AND work_order_id=%s",
                    (company_a,production_order["id"])
                ).fetchone()[0] == 2
                assert conn.execute(
                    "SELECT quantity FROM public.work_order_materials WHERE company_id=%s AND work_order_id=%s",
                    (company_a,production_order["id"])
                ).fetchone()[0] == 1
                assert conn.execute(
                    "SELECT sum(amount) FROM public.work_order_costs WHERE company_id=%s AND work_order_id=%s",
                    (company_a,production_order["id"])
                ).fetchone()[0] == 7
                assert conn.execute(
                    "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='work_order' AND entity_id=%s AND action='work_order.update'",
                    (company_a,production_order["id"])
                ).fetchone()[0] == 1
            extra_cost_payload = {
                "account_id":expense_account,"amount":5,"notes":"تطريز",
                "idempotency_key":"production-cost-test-0001"
            }
            extra_cost = unpack_json(conn.execute(
                "SELECT public.add_work_order_cost(%s,%s,%s::jsonb)",
                (company_a,production_order["id"],json.dumps(extra_cost_payload))
            ).fetchone()[0])
            extra_cost_replay = unpack_json(conn.execute(
                "SELECT public.add_work_order_cost(%s,%s,%s::jsonb)",
                (company_a,production_order["id"],json.dumps(extra_cost_payload))
            ).fetchone()[0])
            assert extra_cost["id"]==extra_cost_replay["id"]
            started = unpack_json(conn.execute(
                "SELECT public.start_work_order(%s,%s)",
                (company_a,production_order["id"])
            ).fetchone()[0])
            started_replay = unpack_json(conn.execute(
                "SELECT public.start_work_order(%s,%s)",
                (company_a,production_order["id"])
            ).fetchone()[0])
            assert started["status"]=="in_progress" and started["material_cost"]==10 and started["extra_cost"]==(5 if os.environ.get("MSFACTORY_RECOVERY_ONLY") else 12)
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                conn.execute("SAVEPOINT reject_started_work_order_edit")
                rejected_started_edit=False
                started_edit_payload={**work_order_edit_payload,"idempotency_key":"work-order-edit-started-reject-0001"}
                try:
                    conn.execute(
                        "SELECT public.update_work_order(%s,%s,%s::jsonb)",
                        (company_a,production_order["id"],json.dumps(started_edit_payload))
                    )
                except Exception:
                    rejected_started_edit=True
                conn.execute("ROLLBACK TO SAVEPOINT reject_started_work_order_edit")
                conn.execute("RELEASE SAVEPOINT reject_started_work_order_edit")
                assert rejected_started_edit, "started work orders must not be edited in place"
            assert started_replay["already_started"] is True
            work_material = conn.execute(
                "SELECT cost_amount,variant_id,warehouse_id FROM public.work_order_materials WHERE work_order_id=%s",
                (production_order["id"],)
            ).fetchone()
            assert float(work_material[0])==10 and work_material[1]==variant_id and work_material[2]==fg_wh
            completed = unpack_json(conn.execute(
                "SELECT public.complete_work_order(%s,%s,%s::jsonb)",
                (company_a,production_order["id"],json.dumps({"outputs":[{"variant_id":variant_id,"quantity":2},{"variant_id":alt_variant_id,"quantity":1}]}))
            ).fetchone()[0])
            completed_replay = unpack_json(conn.execute(
                "SELECT public.complete_work_order(%s,%s,'{}'::jsonb)",
                (company_a,production_order["id"])
            ).fetchone()[0])
            expected_production_cost = 15 if os.environ.get("MSFACTORY_RECOVERY_ONLY") else 22
            assert completed["status"]=="completed" and round(float(completed["unit_cost"]),6)==round(expected_production_cost/3,6) and float(completed["total_cost"])==expected_production_cost
            assert completed_replay["already_completed"] is True
            output_move = conn.execute(
                "SELECT sum(quantity),sum(total_cost) FROM public.stock_movements WHERE source_type='production_receipt' AND source_id=%s",
                (production_order["id"],)
            ).fetchone()
            assert float(output_move[0])==3 and float(output_move[1])==expected_production_cost
            work_journals = conn.execute(
                "SELECT sum(jl.debit),sum(jl.credit) FROM public.journal_lines jl "
                "JOIN public.journal_entries je ON je.id=jl.entry_id "
                "WHERE je.source_type='production' AND je.source_id=%s",
                (production_order["id"],)
            ).fetchone()
            assert float(work_journals[0])==expected_production_cost*2 and float(work_journals[1])==expected_production_cost*2

            cancel_payload = dict(production_payload)
            cancel_payload["idempotency_key"]="production-cancel-create-0001"
            cancel_payload["outputs"]=[{"variant_id":variant_id,"quantity":1}]
            cancel_payload["materials"]=[dict(production_payload["materials"][0],quantity=1)]
            cancel_order = unpack_json(conn.execute(
                "SELECT public.create_work_order(%s,%s::jsonb)",
                (company_a,json.dumps(cancel_payload))
            ).fetchone()[0])
            conn.execute("SELECT public.start_work_order(%s,%s)",(company_a,cancel_order["id"]))
            in_progress_cost = unpack_json(conn.execute(
                "SELECT public.add_work_order_cost(%s,%s,%s::jsonb)",
                (company_a,cancel_order["id"],json.dumps({
                    "account_id":expense_account,"amount":3,"notes":"تكلفة بعد البدء",
                    "idempotency_key":"production-cost-after-start-01"
                }))
            ).fetchone()[0])
            assert float(in_progress_cost["amount"])==3
            cancelled = unpack_json(conn.execute(
                "SELECT public.cancel_work_order(%s,%s,'اختبار الإلغاء')",
                (company_a,cancel_order["id"])
            ).fetchone()[0])
            cancelled_replay = unpack_json(conn.execute(
                "SELECT public.cancel_work_order(%s,%s,'')",
                (company_a,cancel_order["id"])
            ).fetchone()[0])
            assert cancelled["status"]=="cancelled" and cancelled_replay["already_cancelled"] is True
            assert float(cancelled["reversed_extra_cost"])==3
            cancel_move = conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE source_type='work_order_cancel' AND source_id=%s",
                (cancel_order["id"],)
            ).fetchone()
            assert float(cancel_move[0])==1 and float(cancel_move[1])==10

            damage_payload = {
                "item_id":item_id,"variant_id":variant_id,"warehouse_id":fg_wh,
                "quantity":1,"movement_date":date.today().isoformat(),"reason":"בדיקת נזק",
                "idempotency_key":"stock-damage-reversal-test-0001"
            }
            damage = unpack_json(conn.execute(
                "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                (company_a,json.dumps(damage_payload))
            ).fetchone()[0])
            damage_replay = unpack_json(conn.execute(
                "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                (company_a,json.dumps(damage_payload))
            ).fetchone()[0])
            assert damage["id"]==damage_replay["id"]
            assert float(damage["total_cost"])==10
            damage_moves = conn.execute(
                "SELECT kind,quantity,total_cost,warehouse_id FROM public.stock_movements "
                "WHERE source_type='damage' AND source_id=%s ORDER BY id",
                (damage["id"],)
            ).fetchall()
            assert len(damage_moves)==2
            assert damage_moves[0][0]=='damage' and float(damage_moves[0][1])==-1
            assert damage_moves[1][0]=='adjustment_in' and float(damage_moves[1][1])==1
            assert float(damage_moves[0][2])==10 and float(damage_moves[1][2])==10
            damaged_wh = conn.execute(
                "SELECT id FROM public.warehouses WHERE company_id=%s AND code='DMG'",
                (company_a,)
            ).fetchone()[0]
            assert damage_moves[1][3]==damaged_wh
            damage_journal = conn.execute(
                "SELECT sum(jl.debit),sum(jl.credit) FROM public.journal_lines jl "
                "JOIN public.journal_entries je ON je.id=jl.entry_id "
                "WHERE je.source_type='stock_damage' AND je.source_id=%s",
                (damage["id"],)
            ).fetchone()
            assert float(damage_journal[0])==10 and float(damage_journal[1])==10
            source_balance_before_reverse = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,fg_wh)
            ).fetchone()[0]
            damaged_balance_before_reverse = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,damaged_wh)
            ).fetchone()[0]
            reversed_damage = unpack_json(conn.execute(
                "SELECT public.reverse_inventory_damage(%s,%s)",
                (company_a,damage["id"])
            ).fetchone()[0])
            reversed_damage_replay = unpack_json(conn.execute(
                "SELECT public.reverse_inventory_damage(%s,%s)",
                (company_a,damage["id"])
            ).fetchone()[0])
            assert reversed_damage["status"]=="reversed" and reversed_damage_replay["already_reversed"] is True
            source_balance_after_reverse = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,fg_wh)
            ).fetchone()[0]
            damaged_balance_after_reverse = conn.execute(
                "SELECT sum(quantity) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND variant_id=%s AND warehouse_id=%s",
                (company_a,item_id,variant_id,damaged_wh)
            ).fetchone()[0]
            assert float(source_balance_after_reverse)==float(source_balance_before_reverse)+1
            assert float(damaged_balance_after_reverse)==float(damaged_balance_before_reverse)-1
            reversal_journal = conn.execute(
                "SELECT sum(jl.debit),sum(jl.credit) FROM public.journal_lines jl "
                "JOIN public.journal_entries je ON je.id=jl.entry_id "
                "WHERE je.source_type='reversal' AND je.source_id=%s",
                (damage["id"],)
            ).fetchone()
            assert float(reversal_journal[0])==10 and float(reversal_journal[1])==10
            original_damage_journal = conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries "
                "WHERE source_type='stock_damage' AND source_id=%s",
                (damage["id"],)
            ).fetchone()
            assert original_damage_journal[0] is not None

        # Manager source snapshots are private to the owning company.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE service_role")
            conn.execute(
                """INSERT INTO public.import_jobs
                   (id,company_id,source,business_key,business_name,status,dry_run,started_at,finished_at,created_by_id,report,error)
                   VALUES (999999,%s,'manager','test-business','Test Business','staged',false,now(),now(),%s,%s::jsonb,'')""",
                (company_a,profile_a,json.dumps({"phase":"staged","counts":{"customers":1}}))
            )
            conn.execute(
                """INSERT INTO public.manager_import_staging
                   (company_id,job_id,entity,external_key,label,payload)
                   VALUES (%s,999999,'customers','external-customer-1','Test Customer',%s::jsonb)""",
                (company_a,json.dumps({"name":"Test Customer"}))
            )
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            assert conn.execute(
                "SELECT count(*) FROM public.manager_import_staging WHERE company_id=%s AND job_id=999999",
                (company_a,)
            ).fetchone()[0]==1
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            assert conn.execute(
                "SELECT count(*) FROM public.manager_import_staging WHERE company_id=%s AND job_id=999999",
                (company_a,)
            ).fetchone()[0]==0, "Cross-company Manager staging data was visible"
        with conn.transaction():
            conn.execute("SET LOCAL ROLE service_role")
            conn.execute("DELETE FROM public.import_jobs WHERE id=999999")

        if conn.execute(
            "SELECT to_regprocedure('private.cancel_work_order_manager_atomic_internal(integer,integer,text)') IS NOT NULL"
        ).fetchone()[0]:
            # Keep a cancellable draft work order for the imported-provenance guard:
            # the ordinary production cancellation tests above already cancelled
            # their own in-progress work order and must remain independent.
            manager_cancel_payload=dict(cancel_payload)
            manager_cancel_payload["idempotency_key"]="manager-provenance-cancel-create-0001"
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                manager_cancel_order=unpack_json(conn.execute(
                    "SELECT public.create_work_order(%s,%s::jsonb)",
                    (company_a,json.dumps(manager_cancel_payload)),
                ).fetchone()[0])
            assert manager_cancel_order["status"]=="draft"

            # Current local-file provenance must protect imported invoices,
            # journals and work orders at their RPC boundaries, not only in the UI.
            manager_doc_job_id=999996
            issue_journal_id,issue_status_before=conn.execute(
                "SELECT journal_entry_id,status FROM public.invoices WHERE id=%s",
                (issue_draft["id"],),
            ).fetchone()
            assert issue_journal_id is not None
            with conn.transaction():
                conn.execute("RESET ROLE")
                conn.execute(
                    """INSERT INTO public.import_jobs
                       (id,company_id,source,business_key,business_name,status,dry_run,
                        started_at,finished_at,created_by_id,report,error)
                       VALUES (%s,%s,'manager_local_file','document-provenance-test',
                        'Document Provenance Test','completed',false,now(),now(),%s,'{}'::jsonb,'')""",
                    (manager_doc_job_id,company_a,profile_a),
                )
                for record_type,record_id,external_key in (
                    ("invoice",issue_draft["id"],"manager-invoice-provenance-1"),
                    ("journal",issue_journal_id,"manager-journal-provenance-1"),
                    ("work_order",manager_cancel_order["id"],"manager-work-order-provenance-1"),
                ):
                    staging_id=conn.execute(
                        """INSERT INTO public.manager_import_staging
                           (company_id,job_id,entity,external_key,label,payload)
                           VALUES (%s,%s,'transaction',%s,%s,%s::jsonb)
                           RETURNING id""",
                        (company_a,manager_doc_job_id,external_key,record_type,json.dumps({"source":"Manager.io"})),
                    ).fetchone()[0]
                    conn.execute(
                        """INSERT INTO public.manager_import_postings
                           (company_id,job_id,staging_id,source_line_no,record_type,record_id)
                           VALUES (%s,%s,%s,1,%s,%s)""",
                        (company_a,manager_doc_job_id,staging_id,record_type,record_id),
                    )

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                attempts = [
                    (
                        "invoice draft edit",
                        "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                        (company_a,issue_draft["id"],json.dumps({})),
                    ),
                    (
                        "invoice draft delete",
                        "SELECT public.delete_invoice_draft(%s,%s)",
                        (company_a,issue_draft["id"]),
                    ),
                    (
                        "invoice re-issue",
                        "SELECT public.issue_invoice(%s,%s)",
                        (company_a,issue_draft["id"]),
                    ),
                    (
                        "invoice void",
                        "SELECT public.void_invoice(%s,%s,%s::jsonb)",
                        (company_a,issue_draft["id"],json.dumps({"reason":"Manager provenance test"})),
                    ),
                    (
                        "journal reversal",
                        "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                        (company_a,issue_journal_id,date.today(),"manager-journal-protection-0001"),
                    ),
                    (
                        "work-order start",
                        "SELECT public.start_work_order(%s,%s)",
                        (company_a,manager_cancel_order["id"]),
                    ),
                    (
                        "work-order completion",
                        "SELECT public.complete_work_order(%s,%s,%s::jsonb)",
                        (company_a,manager_cancel_order["id"],json.dumps({})),
                    ),
                    (
                        "work-order extra cost",
                        "SELECT public.add_work_order_cost(%s,%s,%s::jsonb)",
                        (company_a,manager_cancel_order["id"],json.dumps({"idempotency_key":"manager-cost-protection-0001"})),
                    ),
                    (
                        "work-order cancellation",
                        "SELECT public.cancel_work_order(%s,%s,%s)",
                        (company_a,manager_cancel_order["id"],"Manager provenance test"),
                    ),
                ]
                if os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                    # The recovered-history replay predates the restored
                    # Manager provenance guard in migration 20261203030000.
                    attempts = [attempt for attempt in attempts if attempt[0] != "journal reversal"]
                for label,statement,params in attempts:
                    try:
                        with conn.transaction():
                            conn.execute(statement,params)
                    except psycopg.Error as exc:
                        assert exc.sqlstate=="55000", (label,exc.sqlstate)
                        expected_message = {
                            "invoice draft edit": "Manager.io-imported invoices",
                            "invoice draft delete": "Manager.io-imported invoices",
                            "invoice re-issue": "Manager.io-imported invoices",
                            "invoice void": "Manager.io-imported invoices",
                            "journal reversal": "Only manual journal entries",
                            "work-order start": "Manager.io-imported work orders",
                            "work-order completion": "Manager.io-imported work orders",
                            "work-order extra cost": "Manager.io-imported work orders",
                            "work-order cancellation": "Manager.io-imported work orders",
                        }[label]
                        assert expected_message in (exc.diag.message_primary or ""), (
                            label, exc.diag.message_primary
                        )
                    else:
                        raise AssertionError(f"Manager-imported {label} was not protected")
                assert conn.execute(
                    "SELECT status FROM public.invoices WHERE id=%s",(issue_draft["id"],)
                ).fetchone()[0]==issue_status_before, "Rejected imported invoice void changed invoice status"
                assert conn.execute(
                    "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                    (issue_journal_id,),
                ).fetchone()[0] is None, "Rejected imported journal reversal changed its original entry"
                assert conn.execute(
                    "SELECT status FROM public.work_orders WHERE id=%s",(manager_cancel_order["id"],)
                ).fetchone()[0]=="draft", "Rejected imported work-order cancellation changed its status"

            with conn.transaction():
                conn.execute("RESET ROLE")
                conn.execute("DELETE FROM public.manager_import_postings WHERE job_id=%s",(manager_doc_job_id,))
                conn.execute("DELETE FROM public.import_jobs WHERE id=%s",(manager_doc_job_id,))

        manager_invoice_edit_rpc_available=conn.execute(
            "SELECT to_regprocedure('private.update_manager_import_sales_invoice_internal(integer,integer,jsonb)') IS NOT NULL"
        ).fetchone()[0]
        if manager_invoice_edit_rpc_available:
            # Imported sales invoices can be edited in place only through the
            # atomic accounting + stock path. Preserve receipts and the original
            # source journal, reverse/repost the ledger, and rebuild the import FIFO.
            manager_edit_job_id=999990
            sales_account_id=conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='4100'",
                (company_a,),
            ).fetchone()[0]
            ar_account_id=conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1100'",
                (company_a,),
            ).fetchone()[0]
            cogs_account_id=conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='5100'",
                (company_a,),
            ).fetchone()[0]
            inventory_account_id=conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1200'",
                (company_a,),
            ).fetchone()[0]
            discount_account_existing=conn.execute(
                "SELECT EXISTS(SELECT 1 FROM public.accounts WHERE company_id=%s AND code='MGR5-E96D642908')",
                (company_a,),
            ).fetchone()[0]
            with conn.transaction():
                conn.execute("RESET ROLE")
                conn.execute("""
                    INSERT INTO public.accounts
                      (company_id,code,name,name_ar,type,parent_id,is_group,is_active,currency,description)
                    SELECT %s,'MGR5-E96D642908','Sales discounts','خصم مبيعات','expense',
                           NULL,FALSE,TRUE,'EGP','Test Manager.io sales discount account'
                    WHERE NOT EXISTS (
                      SELECT 1 FROM public.accounts
                      WHERE company_id=%s AND code='MGR5-E96D642908'
                    )
                """,(company_a,company_a))
            discount_account_id=conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='MGR5-E96D642908'",
                (company_a,),
            ).fetchone()[0]
            with conn.transaction():
                conn.execute("RESET ROLE")
                import_wh=conn.execute("""
                    INSERT INTO public.warehouses
                      (code,name,name_ar,parent_id,is_group,address,notes,is_active,company_id,kind)
                    VALUES ('MGR-EDIT-TEST','Manager edit test','مخزن اختبار تعديل Manager',
                            NULL,FALSE,'','',TRUE,%s,'manager_import')
                    RETURNING id
                """,(company_a,)).fetchone()[0]
                imported_item_id=conn.execute("""
                    INSERT INTO public.items
                      (code,name,name_ar,description,item_type,item_group_id,base_unit_id,track_inventory,
                       has_variants,purchase_price,sale_price,tax_code_id,reorder_level,default_warehouse_id,
                       image_url,notes,is_active,company_id)
                    VALUES ('MGR-EDIT-TEST-ITEM','Manager edit test item','صنف اختبار تعديل Manager','',
                            'purchased',NULL,%s,FALSE,FALSE,10,50,NULL,0,%s,'','',TRUE,%s)
                    RETURNING id
                """,(unit_id,import_wh,company_a)).fetchone()[0]
                conn.execute("""
                    INSERT INTO public.import_jobs
                      (id,company_id,source,business_key,business_name,status,dry_run,
                       started_at,finished_at,created_by_id,report,error)
                    VALUES (%s,%s,'manager_local_file','manager-invoice-edit-test',
                            'Manager invoice edit test','completed',false,now(),now(),%s,
                            '{"financial_import":{"stock_valuation":{"status":"completed","stock_layers":2,"remaining_stock_value":140}}}'::jsonb,'')
                """,(manager_edit_job_id,company_a,profile_a))

            manager_edit_invoice_payload={
                "kind":"sales","contact_id":contact_id,"issue_date":date.today().isoformat(),"discount_total":0,
                "idempotency_key":"manager-invoice-edit-create-0001",
                "lines":[{
                    "description":"Imported invoice edit test","quantity":2,"unit_price":50,
                    "discount_rate":0,"tax_rate":0,"account_id":sales_account_id,
                    "item_id":imported_item_id,"variant_id":None,"warehouse_id":import_wh
                }]
            }
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                manager_edit_draft=unpack_json(conn.execute(
                    "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                    (company_a,json.dumps(manager_edit_invoice_payload)),
                ).fetchone()[0])
                manager_edit_issued=unpack_json(conn.execute(
                    "SELECT public.issue_invoice(%s,%s)",
                    (company_a,manager_edit_draft["id"]),
                ).fetchone()[0])
            manager_edit_invoice_id=manager_edit_draft["id"]
            manager_edit_original_journal_id=manager_edit_issued["journal_entry_id"]

            with conn.transaction():
                conn.execute("RESET ROLE")
                invoice_staging_id=conn.execute("""
                    INSERT INTO public.manager_import_staging
                      (company_id,job_id,entity,external_key,label,payload)
                    VALUES (%s,%s,'transaction','MGR-EDIT-INVOICE-1','Manager sales invoice',
                            '{"operation":"Sales Invoice","reference":"MGR-EDIT-TEST"}'::jsonb)
                    RETURNING id
                """,(company_a,manager_edit_job_id)).fetchone()[0]
                receipt_staging_id=conn.execute("""
                    INSERT INTO public.manager_import_staging
                      (company_id,job_id,entity,external_key,label,payload)
                    VALUES (%s,%s,'transaction','MGR-EDIT-RECEIPT-1','Manager stock receipt',
                            '{"operation":"Purchase","reference":"MGR-EDIT-RECEIPT"}'::jsonb)
                    RETURNING id
                """,(company_a,manager_edit_job_id)).fetchone()[0]
                receipt2_staging_id=conn.execute("""
                    INSERT INTO public.manager_import_staging
                      (company_id,job_id,entity,external_key,label,payload)
                    VALUES (%s,%s,'transaction','MGR-EDIT-RECEIPT-2','Manager second stock receipt',
                            '{"operation":"Purchase","reference":"MGR-EDIT-RECEIPT-2"}'::jsonb)
                    RETURNING id
                """,(company_a,manager_edit_job_id)).fetchone()[0]
                downstream_staging_id=conn.execute("""
                    INSERT INTO public.manager_import_staging
                      (company_id,job_id,entity,external_key,label,payload)
                    VALUES (%s,%s,'transaction','MGR-EDIT-DOWNSTREAM-1','Manager downstream sale',
                            '{"operation":"Sales Invoice","reference":"MGR-EDIT-DOWNSTREAM"}'::jsonb)
                    RETURNING id
                """,(company_a,manager_edit_job_id)).fetchone()[0]
                manager_edit_line_id=conn.execute(
                    "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                    (manager_edit_invoice_id,),
                ).fetchone()[0]
                conn.execute("""
                    UPDATE public.items SET track_inventory=TRUE
                    WHERE id=%s AND company_id=%s
                """,(imported_item_id,company_a))
                conn.execute("""
                    UPDATE public.invoice_lines
                    SET variant_id=NULL,warehouse_id=%s,account_id=%s,
                        cost_amount=20,cost_purchased=20,quantity_purchased=2
                    WHERE id=%s AND invoice_id=%s
                """,(import_wh,sales_account_id,manager_edit_line_id,manager_edit_invoice_id))
                conn.execute("""
                    UPDATE public.invoices
                    SET notes='مستورد من Manager.io',subtotal=100,discount_total=0,
                        tax_total=0,total=95,amount_paid=0,status='issued'
                    WHERE id=%s AND company_id=%s
                """,(manager_edit_invoice_id,company_a))
                conn.execute("""
                    UPDATE public.journal_lines SET debit=95
                    WHERE entry_id=%s AND account_id=%s AND debit=100
                """,(manager_edit_original_journal_id,ar_account_id))
                conn.execute("""
                    INSERT INTO public.journal_lines
                      (entry_id,account_id,contact_id,description,debit,credit,company_id)
                    VALUES (%s,%s,NULL,'خصم مبيعات تاريخي غير ظاهر في الفاتورة',5,0,%s)
                """,(manager_edit_original_journal_id,discount_account_id,company_a))
                conn.execute("""
                    UPDATE public.journal_entries
                    SET source_type='manager_import',source_id=%s
                    WHERE id=%s AND company_id=%s
                """,(invoice_staging_id,manager_edit_original_journal_id,company_a))
                conn.execute("""
                    INSERT INTO public.journal_lines
                      (entry_id,account_id,contact_id,description,debit,credit,company_id)
                    VALUES
                      (%s,%s,NULL,'تكلفة بضاعة اختبارية',20,0,%s),
                      (%s,%s,NULL,'تخفيض مخزون اختباري',0,20,%s)
                """,(manager_edit_original_journal_id,cogs_account_id,company_a,
                     manager_edit_original_journal_id,inventory_account_id,company_a))
                receipt_movement_id=conn.execute("""
                    INSERT INTO public.stock_movements
                      (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                       source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                       created_by_id,created_at,company_id)
                    VALUES (%s,'manager_import',%s,NULL,%s,2,10,20,
                            'manager_import',%s,'MGR-EDIT-RECEIPT','',NULL,NULL,%s,now(),%s)
                    RETURNING id
                """,(date.today(),imported_item_id,import_wh,receipt_staging_id,profile_a,company_a)).fetchone()[0]
                receipt2_movement_id=conn.execute("""
                    INSERT INTO public.stock_movements
                      (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                       source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                       created_by_id,created_at,company_id)
                    VALUES (%s,'manager_import',%s,NULL,%s,8,20,160,
                            'manager_import',%s,'MGR-EDIT-RECEIPT-2','',NULL,NULL,%s,now(),%s)
                    RETURNING id
                """,(date.today(),imported_item_id,import_wh,receipt2_staging_id,profile_a,company_a)).fetchone()[0]
                sale_movement_id=conn.execute("""
                    INSERT INTO public.stock_movements
                      (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                       source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                       created_by_id,created_at,company_id)
                    VALUES (%s,'manager_import',%s,NULL,%s,-2,10,20,
                            'manager_import',%s,'MGR-EDIT-TEST','',NULL,NULL,%s,now(),%s)
                    RETURNING id
                """,(date.today(),imported_item_id,import_wh,invoice_staging_id,profile_a,company_a)).fetchone()[0]
                downstream_movement_id=conn.execute("""
                    INSERT INTO public.stock_movements
                      (movement_date,kind,item_id,variant_id,warehouse_id,quantity,unit_cost,total_cost,
                       source_type,source_id,reference,notes,reverses_movement_id,reversed_by_movement_id,
                       created_by_id,created_at,company_id)
                    VALUES (%s,'manager_import',%s,NULL,%s,-1,20,20,
                            'manager_import',%s,'MGR-EDIT-DOWNSTREAM','',NULL,NULL,%s,now(),%s)
                    RETURNING id
                """,(date.today(),imported_item_id,import_wh,downstream_staging_id,profile_a,company_a)).fetchone()[0]
                initial_layer_id=conn.execute("""
                    INSERT INTO public.stock_layers
                      (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                       warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                    VALUES (%s,NULL,%s,2,0,10,%s,%s,'manager_import',%s,now(),%s)
                    RETURNING id
                """,(imported_item_id,date.today(),import_wh,receipt_movement_id,receipt_staging_id,company_a)).fetchone()[0]
                initial_layer2_id=conn.execute("""
                    INSERT INTO public.stock_layers
                      (item_id,variant_id,received_at,quantity_received,quantity_remaining,unit_cost,
                       warehouse_id,movement_id,source_type,source_id,created_at,company_id)
                    VALUES (%s,NULL,%s,8,7,20,%s,%s,'manager_import',%s,now(),%s)
                    RETURNING id
                """,(imported_item_id,date.today(),import_wh,receipt2_movement_id,receipt2_staging_id,company_a)).fetchone()[0]
                conn.execute("""
                    INSERT INTO public.manager_import_postings
                      (company_id,job_id,staging_id,source_line_no,record_type,record_id)
                    VALUES
                      (%s,%s,%s,0,'invoice',%s),
                      (%s,%s,%s,0,'journal',%s),
                      (%s,%s,%s,2,'stock_movement',%s),
                      (%s,%s,%s,1,'stock_movement',%s),
                      (%s,%s,%s,1,'stock_movement',%s),
                      (%s,%s,%s,1,'stock_movement',%s),
                      (%s,%s,%s,1,'stock_layer',%s),
                      (%s,%s,%s,1,'stock_layer',%s)
                """,(
                    company_a,manager_edit_job_id,invoice_staging_id,manager_edit_invoice_id,
                    company_a,manager_edit_job_id,invoice_staging_id,manager_edit_original_journal_id,
                    company_a,manager_edit_job_id,invoice_staging_id,sale_movement_id,
                    company_a,manager_edit_job_id,receipt_staging_id,receipt_movement_id,
                    company_a,manager_edit_job_id,receipt2_staging_id,receipt2_movement_id,
                    company_a,manager_edit_job_id,downstream_staging_id,downstream_movement_id,
                    company_a,manager_edit_job_id,receipt_staging_id,initial_layer_id,
                    company_a,manager_edit_job_id,receipt2_staging_id,initial_layer2_id,
                ))

                payment_journal_id=conn.execute("""
                    INSERT INTO public.journal_entries
                      (entry_date,reference,memo,source_type,source_id,period_id,created_by_id,
                       reverses_entry_id,company_id,created_at)
                    VALUES (%s,'MGR-EDIT-TEST-PAY','Manager invoice edit test payment',
                            'payment',NULL,NULL,%s,NULL,%s,now())
                    RETURNING id
                """,(date.today(),profile_a,company_a)).fetchone()[0]
                manager_edit_payment_id=conn.execute("""
                    INSERT INTO public.payments
                      (kind,number,contact_id,date,amount,bank_account_id,reference,journal_entry_id,
                       created_by_id,company_id,created_at,updated_at)
                    VALUES ('receive','MGR-EDIT-TEST-PAY',%s,%s,20,%s,'MGR-EDIT-TEST-PAY',
                            %s,%s,%s,now(),now())
                    RETURNING id
                """,(contact_id,date.today(),cash_account,payment_journal_id,profile_a,company_a)).fetchone()[0]
                conn.execute(
                    "UPDATE public.journal_entries SET source_id=%s WHERE id=%s",
                    (manager_edit_payment_id,payment_journal_id),
                )
                conn.execute("""
                    INSERT INTO public.journal_lines
                      (entry_id,account_id,contact_id,description,debit,credit,company_id)
                    VALUES
                      (%s,%s,%s,'نقدية سند اختبار',20,0,%s),
                      (%s,%s,%s,'تسوية حساب العميل',0,20,%s)
                """,(payment_journal_id,cash_account,contact_id,company_a,
                     payment_journal_id,ar_account_id,contact_id,company_a))
                conn.execute("""
                    INSERT INTO public.payment_allocations(payment_id,invoice_id,amount,company_id)
                    VALUES (%s,%s,20,%s)
                """,(manager_edit_payment_id,manager_edit_invoice_id,company_a))
                conn.execute("""
                    UPDATE public.invoices
                    SET amount_paid=20,status='partially_paid'
                    WHERE id=%s AND company_id=%s
                """,(manager_edit_invoice_id,company_a))

            manager_edit_line_id=conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            assert conn.execute(
                "SELECT item_id FROM public.invoice_lines WHERE id=%s",
                (manager_edit_line_id,),
            ).fetchone()[0] == imported_item_id, "The issued test invoice must retain its original imported stock item"
            manager_edit_payload={
                "kind":"sales","contact_id":contact_id,"issue_date":date.today().isoformat(),"discount_total":0,
                "notes":"مستورد من Manager.io — تعديل اختبار",
                "idempotency_key":"manager-invoice-edit-apply-0001",
                "lines":[{
                    "source_line_id":manager_edit_line_id,"description":"Imported invoice edit test",
                    "quantity":3,"unit_price":60,"discount_rate":0,"tax_rate":0,
                    "item_id":imported_item_id,"variant_id":None,"warehouse_id":import_wh
                }]
            }
            old_tracked_ids=conn.execute("""
                SELECT COALESCE(array_agg(DISTINCT il.item_id ORDER BY il.item_id),'{}'::integer[])
                FROM public.invoice_lines il JOIN public.items it
                  ON it.id=il.item_id AND it.company_id=il.company_id
                WHERE il.invoice_id=%s AND il.company_id=%s AND it.track_inventory
            """,(manager_edit_invoice_id,company_a)).fetchone()[0]
            new_tracked_ids=conn.execute("""
                SELECT COALESCE(array_agg(DISTINCT x.item_id ORDER BY x.item_id),'{}'::integer[])
                FROM jsonb_to_recordset(%s::jsonb) AS x(item_id integer)
                JOIN public.items it ON it.id=x.item_id AND it.company_id=%s
                WHERE it.track_inventory
            """,(json.dumps(manager_edit_payload["lines"]),company_a)).fetchone()[0]
            assert old_tracked_ids==new_tracked_ids,(old_tracked_ids,new_tracked_ids)
            manager_edit_eligibility=conn.execute("""
                SELECT
                  (SELECT kind FROM public.invoices WHERE id=%s AND company_id=%s),
                  (SELECT COALESCE(source,'') FROM public.import_jobs WHERE id=%s AND company_id=%s),
                  (SELECT COALESCE(status,'') FROM public.import_jobs WHERE id=%s AND company_id=%s),
                  (SELECT COALESCE(source_type,'') FROM public.journal_entries WHERE id=%s AND company_id=%s),
                  (SELECT count(*) FROM public.manager_import_postings
                   WHERE company_id=%s AND job_id=%s AND staging_id=%s
                     AND record_type='invoice' AND record_id=%s),
                  (SELECT count(*) FROM public.manager_import_postings p
                   JOIN public.journal_entries je ON je.id=p.record_id AND je.company_id=p.company_id
                   WHERE p.company_id=%s AND p.job_id=%s AND p.staging_id=%s
                     AND p.record_type='journal' AND je.source_type='manager_import'),
                  private.is_manager_imported_record(%s,'invoice',%s)
            """,(
                manager_edit_invoice_id,company_a,manager_edit_job_id,company_a,
                manager_edit_job_id,company_a,manager_edit_original_journal_id,company_a,
                company_a,manager_edit_job_id,invoice_staging_id,manager_edit_invoice_id,
                company_a,manager_edit_job_id,invoice_staging_id,
                company_a,manager_edit_invoice_id,
            )).fetchone()
            assert manager_edit_eligibility==("sales","manager_local_file","completed","manager_import",1,1,True), manager_edit_eligibility
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                manager_bootstrap=unpack_json(conn.execute(
                    "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                ).fetchone()[0])
                manager_bootstrap_invoice=next(
                    invoice for invoice in manager_bootstrap["invoices"]
                    if int(invoice["id"])==int(manager_edit_invoice_id)
                )
                assert manager_bootstrap_invoice["manager_editable"] is True
            conn.execute("RESET ROLE")
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                manager_edit_result=unpack_json(conn.execute(
                    "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                    (company_a,manager_edit_invoice_id,json.dumps(manager_edit_payload)),
                ).fetchone()[0])
                manager_edit_replay=unpack_json(conn.execute(
                    "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                    (company_a,manager_edit_invoice_id,json.dumps(manager_edit_payload)),
                ).fetchone()[0])
            conn.execute("RESET ROLE")
            assert manager_edit_result["updated"] is True
            assert float(manager_edit_result["total"])==171
            assert manager_edit_result["journal_entry_id"]==manager_edit_replay["journal_entry_id"]
            manager_edit_new_journal_id=manager_edit_result["journal_entry_id"]
            manager_edit_reversal_id=manager_edit_result["reversal_journal_id"]
            assert manager_edit_reversal_id is not None
            edited_invoice_state=conn.execute("""
                SELECT total,amount_paid,status,journal_entry_id
                FROM public.invoices WHERE id=%s
            """,(manager_edit_invoice_id,)).fetchone()
            assert float(edited_invoice_state[0])==171
            edited_discount=conn.execute(
                "SELECT discount_total FROM public.invoices WHERE id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            assert float(edited_discount)==9
            assert float(conn.execute(
                "SELECT discount_rate FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0])==0
            assert float(edited_invoice_state[1])==20 and edited_invoice_state[2]=="partially_paid"
            assert edited_invoice_state[3]==manager_edit_new_journal_id
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (manager_edit_original_journal_id,),
            ).fetchone()[0]==manager_edit_reversal_id
            new_journal_balance=conn.execute(
                "SELECT sum(debit),sum(credit) FROM public.journal_lines WHERE entry_id=%s",
                (manager_edit_new_journal_id,),
            ).fetchone()
            assert float(new_journal_balance[0])==220 and float(new_journal_balance[1])==220
            customer_balance_delta=conn.execute("""
                SELECT COALESCE(sum(jl.debit-jl.credit),0)
                FROM public.journal_lines jl
                WHERE jl.account_id=%s AND jl.contact_id=%s
                  AND jl.entry_id=ANY(%s)
            """,(ar_account_id,contact_id,[manager_edit_new_journal_id,payment_journal_id])).fetchone()[0]
            assert float(customer_balance_delta)==151
            edited_movement=conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE id=%s",
                (sale_movement_id,),
            ).fetchone()
            assert float(edited_movement[0])==-3 and float(edited_movement[1])==40
            rebuilt_layer=conn.execute("""
                SELECT sum(sl.quantity_remaining),sum(sl.quantity_remaining*sl.unit_cost)
                FROM public.manager_import_postings p
                JOIN public.stock_layers sl ON sl.id=p.record_id AND sl.company_id=p.company_id
                WHERE p.job_id=%s AND p.record_type='stock_layer'
            """,(manager_edit_job_id,)).fetchone()
            assert float(rebuilt_layer[0])==6 and float(rebuilt_layer[1])==120
            assert conn.execute(
                "SELECT sum(amount) FROM public.payment_allocations WHERE invoice_id=%s AND reversed_at IS NULL",
                (manager_edit_invoice_id,),
            ).fetchone()[0]==20
            assert float(conn.execute(
                "SELECT (report->'financial_import'->'stock_valuation'->>'remaining_stock_value')::numeric FROM public.import_jobs WHERE id=%s",
                (manager_edit_job_id,),
            ).fetchone()[0])==120
            edited_line_cost=conn.execute(
                "SELECT cost_amount FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            assert float(edited_line_cost)==40, f"Expected invoice line cost 40 after FIFO revaluation, got {edited_line_cost}"
            assert conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE id=%s",
                (downstream_movement_id,),
            ).fetchone()==(-1,20)
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE action='invoice.manager_import.edit' AND entity_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]==1

            # Editing only the memo must not reverse/repost the journal or change
            # quantities and stock costs a second time.
            manager_edit_line_id=conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            note_only_payload=dict(manager_edit_payload)
            note_only_payload["idempotency_key"]="manager-invoice-edit-note-0001"
            note_only_payload["discount_total"]=9
            note_only_payload["notes"]="مستورد من Manager.io — تعديل ملاحظة فقط"
            note_only_payload["lines"]=[dict(manager_edit_payload["lines"][0],source_line_id=manager_edit_line_id,discount_rate=5)]
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                note_only_result=unpack_json(conn.execute(
                    "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                    (company_a,manager_edit_invoice_id,json.dumps(note_only_payload)),
                ).fetchone()[0])
            conn.execute("RESET ROLE")
            assert note_only_result["journal_entry_id"]==manager_edit_new_journal_id
            assert note_only_result["reversal_journal_id"] is None

            # A new total below the already allocated receipt must fail atomically.
            manager_edit_line_id=conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            below_paid_payload=dict(manager_edit_payload)
            below_paid_payload["idempotency_key"]="manager-invoice-edit-below-paid-0001"
            below_paid_payload["lines"]=[dict(manager_edit_payload["lines"][0],
                                              source_line_id=manager_edit_line_id,
                                              quantity=1,unit_price=10)]
            try:
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                            (company_a,manager_edit_invoice_id,json.dumps(below_paid_payload)),
                        )
            except psycopg.Error as exc:
                assert exc.sqlstate=="23514", (exc.sqlstate,exc.diag.message_primary)
                assert "below the amount already collected" in (exc.diag.message_primary or "")
            else:
                raise AssertionError("Imported invoice total below allocated receipts was accepted")
            conn.execute("RESET ROLE")
            assert conn.execute(
                "SELECT total,journal_entry_id FROM public.invoices WHERE id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()==(171,manager_edit_new_journal_id)
            assert conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE id=%s",
                (sale_movement_id,),
            ).fetchone()==(-3,40)

            # A quantity edit that would shift a later sale onto a cheaper FIFO
            # layer must be rejected before any invoice, journal, or stock change.
            manager_edit_line_id=conn.execute(
                "SELECT id FROM public.invoice_lines WHERE invoice_id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()[0]
            fifo_block_payload=dict(manager_edit_payload)
            fifo_block_payload["idempotency_key"]="manager-invoice-edit-fifo-block-0001"
            fifo_block_payload["discount_total"]=9
            fifo_block_payload["lines"]=[dict(manager_edit_payload["lines"][0],
                                              source_line_id=manager_edit_line_id,
                                              quantity=1,unit_price=60,discount_rate=15)]
            try:
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                            (company_a,manager_edit_invoice_id,json.dumps(fifo_block_payload)),
                        )
            except psycopg.Error as exc:
                assert exc.sqlstate=="55000", (exc.sqlstate,exc.diag.message_primary)
                assert "FIFO cost of a later imported sale" in (exc.diag.message_primary or "")
            else:
                raise AssertionError("Edit that changes downstream FIFO cost was accepted")
            conn.execute("RESET ROLE")
            assert conn.execute(
                "SELECT total,journal_entry_id FROM public.invoices WHERE id=%s",
                (manager_edit_invoice_id,),
            ).fetchone()==(171,manager_edit_new_journal_id)
            assert conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE id=%s",
                (sale_movement_id,),
            ).fetchone()==(-3,40)
            assert conn.execute(
                "SELECT quantity,total_cost FROM public.stock_movements WHERE id=%s",
                (downstream_movement_id,),
            ).fetchone()==(-1,20)

            # The bootstrap must not advertise an imported sales invoice as
            # editable while an active return references it. Roll back the
            # complete probe so the surrounding FIFO regression fixture stays
            # unchanged.
            class _ManagerEditabilityProbeRollback(Exception):
                pass

            try:
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    return_probe_payload={
                        "original_invoice_id":manager_edit_invoice_id,
                        "issue_date":date.today().isoformat(),
                        "notes":"Manager editability probe",
                        "idempotency_key":"manager-editability-active-return-probe",
                        "lines":[{"source_line_id":manager_edit_line_id,"quantity":1}],
                    }
                    conn.execute(
                        "SELECT public.create_invoice_return(%s,%s::jsonb)",
                        (company_a,json.dumps(return_probe_payload)),
                    )
                    return_probe_bootstrap=unpack_json(conn.execute(
                        "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                    ).fetchone()[0])
                    return_probe_invoice=next(
                        invoice for invoice in return_probe_bootstrap["invoices"]
                        if int(invoice["id"])==int(manager_edit_invoice_id)
                    )
                    assert return_probe_invoice["manager_editable"] is False, (
                        "An imported sales invoice with an active return was advertised as editable"
                    )
                    blocked_return_edit_payload=dict(manager_edit_payload)
                    blocked_return_edit_payload["idempotency_key"]="manager-editability-active-return-rpc-block"
                    try:
                        with conn.transaction():
                            conn.execute(
                                "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                                (company_a,manager_edit_invoice_id,json.dumps(blocked_return_edit_payload)),
                            )
                    except psycopg.Error as exc:
                        assert exc.sqlstate=="55000", (exc.sqlstate,exc.diag.message_primary)
                        assert "linked returns" in (exc.diag.message_primary or "")
                    else:
                        raise AssertionError(
                            "The server accepted editing an imported invoice with an active return"
                        )
                    raise _ManagerEditabilityProbeRollback()
            except _ManagerEditabilityProbeRollback:
                pass

            # A separate dependent invoice line must also block editing even
            # when it does not set invoices.return_of_id.
            try:
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    dependent_probe_payload=dict(manager_edit_payload)
                    dependent_probe_payload["idempotency_key"]="manager-editability-dependent-line-probe"
                    dependent_probe_line=dict(manager_edit_payload["lines"][0])
                    dependent_probe_line.pop("source_line_id",None)
                    dependent_probe_line.update(
                        description="Dependent line probe",quantity=1,unit_price=1,
                        discount_rate=0,tax_rate=0,
                    )
                    dependent_probe_payload["lines"]=[dependent_probe_line]
                    dependent_probe=unpack_json(conn.execute(
                        "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                        (company_a,json.dumps(dependent_probe_payload)),
                    ).fetchone()[0])
                    # This direct linkage is test-fixture setup, not an application
                    # write; perform it as the migration owner, then restore the
                    # authenticated role before exercising the public RPC.
                    conn.execute("RESET ROLE")
                    conn.execute(
                        """UPDATE public.invoice_lines SET source_line_id=%s
                           WHERE company_id=%s AND invoice_id=%s""",
                        (manager_edit_line_id,company_a,dependent_probe["id"]),
                    )
                    conn.execute("SET LOCAL ROLE authenticated")
                    dependent_probe_bootstrap=unpack_json(conn.execute(
                        "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                    ).fetchone()[0])
                    dependent_probe_invoice=next(
                        invoice for invoice in dependent_probe_bootstrap["invoices"]
                        if int(invoice["id"])==int(manager_edit_invoice_id)
                    )
                    assert dependent_probe_invoice["manager_editable"] is False, (
                        "An imported sales invoice with a dependent source line was advertised as editable"
                    )
                    blocked_edit_payload=dict(manager_edit_payload)
                    blocked_edit_payload["idempotency_key"]="manager-editability-dependent-line-rpc-block"
                    try:
                        with conn.transaction():
                            conn.execute(
                                "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                                (company_a,manager_edit_invoice_id,json.dumps(blocked_edit_payload)),
                            )
                    except psycopg.Error as exc:
                        assert exc.sqlstate=="55000", (exc.sqlstate,exc.diag.message_primary)
                        assert "linked returns" in (exc.diag.message_primary or "")
                    else:
                        raise AssertionError(
                            "The server accepted editing an imported invoice with a dependent source line"
                        )
                    raise _ManagerEditabilityProbeRollback()
            except _ManagerEditabilityProbeRollback:
                pass

            # A self-referencing source_line_id is malformed but must still
            # be rejected by the bootstrap helper exactly as the write RPC does.
            try:
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    # Set up the malformed self-link as the migration owner;
                    # restore authenticated before the bootstrap and RPC checks.
                    conn.execute("RESET ROLE")
                    conn.execute(
                        """UPDATE public.invoice_lines SET source_line_id=id
                           WHERE company_id=%s AND id=%s""",
                        (company_a,manager_edit_line_id),
                    )
                    conn.execute("SET LOCAL ROLE authenticated")
                    self_link_bootstrap=unpack_json(conn.execute(
                        "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                    ).fetchone()[0])
                    self_link_invoice=next(
                        invoice for invoice in self_link_bootstrap["invoices"]
                        if int(invoice["id"])==int(manager_edit_invoice_id)
                    )
                    assert self_link_invoice["manager_editable"] is False, (
                        "An imported sales invoice with a self-referencing source line was advertised as editable"
                    )
                    self_link_payload=dict(manager_edit_payload)
                    self_link_payload["idempotency_key"]="manager-editability-self-link-rpc-block"
                    try:
                        with conn.transaction():
                            conn.execute(
                                "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                                (company_a,manager_edit_invoice_id,json.dumps(self_link_payload)),
                            )
                    except psycopg.Error as exc:
                        assert exc.sqlstate=="55000", (exc.sqlstate,exc.diag.message_primary)
                        assert "linked returns" in (exc.diag.message_primary or "")
                    else:
                        raise AssertionError(
                            "The server accepted editing an imported invoice with a self-referencing source line"
                        )
                    raise _ManagerEditabilityProbeRollback()
            except _ManagerEditabilityProbeRollback:
                pass

            # A valid prior edit leaves a linked source-reversal/current-invoice pair;
            # the read-only editability flag must continue to allow that safe state.
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                valid_edit_bootstrap=unpack_json(conn.execute(
                    "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                ).fetchone()[0])
                valid_edit_invoice=next(
                    invoice for invoice in valid_edit_bootstrap["invoices"]
                    if int(invoice["id"])==int(manager_edit_invoice_id)
                )
                assert valid_edit_invoice["manager_editable"] is True, (
                    "A validly edited Manager.io invoice was incorrectly hidden from the edit action"
                )

            # A balanced imported invoice that was edited through a valid reversal
            # remains editable, but an unbalanced current journal must be hidden and
            # rejected by the write RPC before it can be changed again.
            try:
                with conn.transaction():
                    conn.execute("RESET ROLE")
                    current_manager_journal_id=conn.execute(
                        "SELECT journal_entry_id FROM public.invoices WHERE id=%s AND company_id=%s",
                        (manager_edit_invoice_id,company_a),
                    ).fetchone()[0]
                    changed_journal_line=conn.execute("""
                        UPDATE public.journal_lines
                        SET debit=debit+1
                        WHERE id=(
                          SELECT id FROM public.journal_lines
                          WHERE company_id=%s AND entry_id=%s AND debit>0
                          ORDER BY id LIMIT 1
                        )
                        RETURNING id
                    """,(company_a,current_manager_journal_id)).fetchone()
                    assert changed_journal_line is not None, "The imported invoice journal must have a debit line"
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)",(str(user_a),))
                    unbalanced_bootstrap=unpack_json(conn.execute(
                        "SELECT public.factory_load_bootstrap(%s)",(company_a,)
                    ).fetchone()[0])
                    unbalanced_invoice=next(
                        invoice for invoice in unbalanced_bootstrap["invoices"]
                        if int(invoice["id"])==int(manager_edit_invoice_id)
                    )
                    assert unbalanced_invoice["manager_editable"] is False, (
                        "An imported invoice with an unbalanced current journal was advertised as editable"
                    )
                    unbalanced_payload=dict(manager_edit_payload)
                    unbalanced_payload["idempotency_key"]="manager-editability-unbalanced-journal-rpc-block"
                    try:
                        conn.execute(
                            "SELECT public.update_invoice_draft(%s,%s,%s::jsonb)",
                            (company_a,manager_edit_invoice_id,json.dumps(unbalanced_payload)),
                        )
                    except psycopg.Error as exc:
                        assert exc.sqlstate=="55000", (exc.sqlstate,exc.diag.message_primary)
                        assert "not balanced" in (exc.diag.message_primary or "")
                    else:
                        raise AssertionError(
                            "The server accepted editing an imported invoice with an unbalanced current journal"
                        )
                    raise _ManagerEditabilityProbeRollback()
            except _ManagerEditabilityProbeRollback:
                pass

            # Clean up only the isolated regression fixture.
            with conn.transaction():
                conn.execute("RESET ROLE")
                conn.execute("DELETE FROM public.audit_logs WHERE entity_type='invoice' AND entity_id=%s",
                             (manager_edit_invoice_id,))
                conn.execute("DELETE FROM public.payment_allocations WHERE payment_id=%s OR invoice_id=%s",
                             (manager_edit_payment_id,manager_edit_invoice_id))
                conn.execute("DELETE FROM public.payments WHERE id=%s",(manager_edit_payment_id,))
                conn.execute("DELETE FROM public.invoice_lines WHERE invoice_id=%s",(manager_edit_invoice_id,))
                conn.execute("DELETE FROM public.invoices WHERE id=%s",(manager_edit_invoice_id,))
                conn.execute("UPDATE public.journal_entries SET reversed_by_entry_id=NULL WHERE id=%s",
                             (manager_edit_original_journal_id,))
                conn.execute("DELETE FROM public.journal_lines WHERE entry_id=ANY(%s)",
                             ([manager_edit_original_journal_id,manager_edit_reversal_id,
                               manager_edit_new_journal_id,payment_journal_id],))
                conn.execute("DELETE FROM public.journal_entries WHERE id=ANY(%s)",
                             ([manager_edit_reversal_id,manager_edit_new_journal_id,payment_journal_id],))
                conn.execute("DELETE FROM public.journal_entries WHERE id=%s",
                             (manager_edit_original_journal_id,))
                conn.execute("DELETE FROM public.stock_layers WHERE warehouse_id=%s",(import_wh,))
                conn.execute("DELETE FROM public.stock_movements WHERE warehouse_id=%s",(import_wh,))
                conn.execute("DELETE FROM public.manager_import_postings WHERE job_id=%s",(manager_edit_job_id,))
                conn.execute("DELETE FROM public.manager_import_staging WHERE job_id=%s",(manager_edit_job_id,))
                conn.execute("DELETE FROM public.import_jobs WHERE id=%s",(manager_edit_job_id,))
                conn.execute("DELETE FROM public.idempotency_keys WHERE company_id=%s AND (key LIKE 'manager-invoice-edit-%%' OR key LIKE 'mgr-inv-%%')",
                             (company_a,))
                conn.execute("DELETE FROM public.items WHERE id=%s",(imported_item_id,))
                conn.execute("DELETE FROM public.warehouses WHERE id=%s",(import_wh,))
                if not discount_account_existing:
                    conn.execute("DELETE FROM public.accounts WHERE id=%s",(discount_account_id,))

        # Manager.io zero-value invoices and vouchers are valid historical
        # source records. Keep their zero journal lines, but do not create
        # zero-total operational invoices/payments or abort the whole import.
        zero_job_id = 999998
        manager_company_id = company_b
        zero_invoice_payload = {
            "operation": "فاتورة مبيعات",
            "reference": "ZERO-INV-TEST",
            "date": date.today().isoformat(),
            "balanced": True,
            "debit_total": 0,
            "credit_total": 0,
            "lines": [
                {"الحساب": "العملاء", "مدين": 0, "دائن": 0, "العميل": "عميل السجلات الصفرية"},
                {"الحساب": "المخزون - مبيعات", "مدين": 0, "دائن": 0, "العميل": "عميل السجلات الصفرية"},
            ],
        }
        zero_payment_payload = {
            "operation": "سند قبض",
            "reference": "ZERO-REC-TEST",
            "date": date.today().isoformat(),
            "balanced": True,
            "debit_total": 0,
            "credit_total": 0,
            "lines": [
                {
                    "الحساب": "النقد و ما في حكمه",
                    "حساب بنكي أو نقدي": "النقد و ما في حكمه",
                    "مدين": 0,
                    "دائن": 0,
                    "العميل": "عميل السجلات الصفرية",
                },
                {"الحساب": "العملاء", "مدين": 0, "دائن": 0, "العميل": "عميل السجلات الصفرية"},
            ],
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE service_role")
            conn.execute(
                """INSERT INTO public.import_jobs
                   (id,company_id,source,business_key,business_name,status,dry_run,
                    started_at,finished_at,created_by_id,report,error)
                   VALUES (%s,%s,'manager_local_file','zero-value-history-test',
                    'Zero Value History Test','completed',false,now(),now(),%s,'{}'::jsonb,'')""",
                (zero_job_id, manager_company_id, profile_b),
            )
            conn.execute(
                """INSERT INTO public.manager_import_staging
                   (company_id,job_id,entity,external_key,label,payload)
                   VALUES (%s,%s,'transaction','zero-invoice-1','فاتورة مبيعات صفرية',%s::jsonb),
                          (%s,%s,'transaction','zero-payment-1','سند قبض صفري',%s::jsonb)""",
                (
                    manager_company_id, zero_job_id, json.dumps(zero_invoice_payload),
                    manager_company_id, zero_job_id, json.dumps(zero_payment_payload),
                ),
            )
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            assert conn.execute(
                "SELECT id FROM public.accounts WHERE company_id=%s AND code='1000'",
                (manager_company_id,),
            ).fetchone()[0] != 1, "The test tenant must not reuse the first company's account IDs"
            assert conn.execute(
                "SELECT id FROM public.warehouses WHERE company_id=%s AND code='MAIN'",
                (manager_company_id,),
            ).fetchone()[0] != 1, "The test tenant must not reuse the first company's warehouse IDs"
            zero_import = unpack_json(conn.execute(
                "SELECT public.import_manager_transactions(%s)", (zero_job_id,)
            ).fetchone()[0])
            conn.execute("RESET ROLE")
            assert zero_import["success"] is True
            assert zero_import["source_groups"] == 2
            assert zero_import["journal_entries"] == 2
            assert zero_import["journal_lines"] == 4
            assert zero_import["invoices"] == 0
            assert zero_import["payments"] == 0
            assert zero_import["zero_value_invoices_kept_as_history"] == 1
            assert zero_import["zero_value_payments_kept_as_history"] == 1
            zero_lines = conn.execute(
                """SELECT count(*),coalesce(sum(jl.debit),0),coalesce(sum(jl.credit),0)
                   FROM public.manager_import_postings p
                   JOIN public.journal_lines jl ON jl.entry_id=p.record_id
                   WHERE p.job_id=%s AND p.record_type='journal'""",
                (zero_job_id,),
            ).fetchone()
            assert zero_lines == (4, 0, 0), "Zero-value source journal lines were not preserved"
            assert conn.execute(
                "SELECT count(*) FROM public.invoices i JOIN public.manager_import_postings p "
                "ON p.record_id=i.journal_entry_id WHERE p.job_id=%s AND p.record_type='journal'",
                (zero_job_id,),
            ).fetchone()[0] == 0, "A zero-total operational invoice was created"
            assert conn.execute(
                "SELECT count(*) FROM public.payments pay JOIN public.manager_import_postings p "
                "ON p.record_id=pay.journal_entry_id WHERE p.job_id=%s AND p.record_type='journal'",
                (zero_job_id,),
            ).fetchone()[0] == 0, "A zero-amount operational payment was created"
            financial_report = unpack_json(conn.execute(
                "SELECT report->'financial_import' FROM public.import_jobs WHERE id=%s",
                (zero_job_id,),
            ).fetchone()[0])
            assert financial_report["zero_value_invoices_kept_as_history"] == 1
            assert financial_report["zero_value_payments_kept_as_history"] == 1
            assert financial_report["reconciliation"] == "passed"
            assert conn.execute(
                """SELECT count(*) FROM public.manager_import_account_maps m
                   JOIN public.accounts a ON a.id=m.account_id
                   WHERE m.job_id=%s AND a.company_id<>%s""",
                (zero_job_id, manager_company_id),
            ).fetchone()[0] == 0, "Manager import mapped an account outside the current company"
            assert conn.execute(
                """SELECT count(*) FROM public.warehouses w
                   JOIN public.warehouses parent ON parent.id=w.parent_id
                   WHERE w.company_id=%s AND w.code=%s
                     AND parent.company_id=%s AND parent.code='MAIN' AND parent.is_group=true""",
                (manager_company_id, f"MGR-IMP-{zero_job_id}", manager_company_id),
            ).fetchone()[0] == 1, "Manager import warehouse was not parented inside the current company"
            assert conn.execute(
                "SELECT count(*) FROM public.manager_import_staging "
                "WHERE job_id=%s AND entity='transaction' AND mapping_status='validated'",
                (zero_job_id,),
            ).fetchone()[0] == 2, "The original zero-value Manager source records were not retained"
        with conn.transaction():
            conn.execute("RESET ROLE")
            conn.execute(
                """DELETE FROM public.journal_entries
                   WHERE id IN (
                     SELECT record_id FROM public.manager_import_postings
                     WHERE job_id=%s AND record_type='journal'
                   )""",
                (zero_job_id,),
            )
            conn.execute("DELETE FROM public.import_jobs WHERE id=%s", (zero_job_id,))
            conn.execute(
                "DELETE FROM public.warehouses WHERE company_id=%s AND code=%s",
                (manager_company_id, f"MGR-IMP-{zero_job_id}"),
            )
            conn.execute(
                "DELETE FROM public.contacts WHERE company_id=%s "
                "AND name IN ('عميل غير محدد (Manager)','مورد غير محدد (Manager)')",
                (manager_company_id,),
            )

        # Manual stock movements and item-master maintenance use the
        # same authenticated RPC path as the browser. Verify atomicity,
        # idempotency, FIFO valuation, accounting and the SQL report surface.
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            group = unpack_json(conn.execute(
                "SELECT public.create_item_group(%s,%s::jsonb)",
                (company_a,json.dumps({"name":"مجموعة اختبار الحركات"}))
            ).fetchone()[0])
            group = unpack_json(conn.execute(
                "SELECT public.update_item_group(%s,%s,%s::jsonb)",
                (company_a,group["id"],json.dumps({"name":"مجموعة اختبار الحركات المعدلة"}))
            ).fetchone()[0])
            unit = unpack_json(conn.execute(
                "SELECT public.create_unit(%s,%s::jsonb)",
                (company_a,json.dumps({"code":"MANUAL-TEST","name":"Test unit","name_ar":"وحدة اختبار"}))
            ).fetchone()[0])
            unit = unpack_json(conn.execute(
                "SELECT public.update_unit(%s,%s,%s::jsonb)",
                (company_a,unit["id"],json.dumps({"name":"Test unit updated","name_ar":"وحدة اختبار معدلة"}))
            ).fetchone()[0])

            # Opening stock, wholesale price and their idempotency contract are
            # introduced by 20261202210000; they are tested on the active chain only.
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                # Creating an item with opening stock is one database transaction:
                # item, receipt layer, movement and journal are committed together.
                opening_payload = {
                    "code": "ITEM-OPENING-ATOMIC",
                    "name": "Opening balance item",
                    "name_ar": "صنف رصيد افتتاحي",
                    "item_type": "purchased",
                    "track_inventory": True,
                    "base_unit_id": unit["id"],
                    "default_warehouse_id": raw_wh,
                    "purchase_price": 7,
                    "sale_price": 12,
                    "wholesale_price": 9,
                    "opening_quantity": 5,
                    "opening_unit_cost": 7,
                    "opening_date": date.today().isoformat(),
                    "opening_reference": "OP-ITEM-OPENING-ATOMIC",
                    "opening_notes": "رصيد افتتاحي صنف",
                    "idempotency_key": "item-opening-create-0001",
                    "variants": [],
                }
                opening_item = unpack_json(conn.execute(
                    "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                    (company_a,json.dumps(opening_payload))
                ).fetchone()[0])
                opening_replay = unpack_json(conn.execute(
                    "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                    (company_a,json.dumps(opening_payload))
                ).fetchone()[0])
                opening_movement = opening_item["opening_balance"]
                assert opening_item["id"] == opening_replay["id"]
                assert opening_movement["id"] == opening_replay["opening_balance"]["id"]
                assert opening_movement["journal_entry_id"] is not None
                assert float(opening_item["wholesale_price"]) == 9
                assert conn.execute(
                    "SELECT count(*) FROM public.items WHERE company_id=%s AND code='ITEM-OPENING-ATOMIC'",
                    (company_a,)
                ).fetchone()[0] == 1, "Item-create replay duplicated the item"
                assert conn.execute(
                    "SELECT count(*) FROM public.stock_movements WHERE company_id=%s AND item_id=%s",
                    (company_a,opening_item["id"])
                ).fetchone()[0] == 1, "Opening-stock replay duplicated its receipt"
                opening_stock = conn.execute(
                    "SELECT quantity,value FROM public.stock_on_hand WHERE company_id=%s AND item_id=%s AND warehouse_id=%s",
                    (company_a,opening_item["id"],raw_wh)
                ).fetchone()
                assert opening_stock and float(opening_stock[0]) == 5 and float(opening_stock[1]) == 35
                assert conn.execute(
                    "SELECT count(*) FROM public.journal_entries WHERE company_id=%s AND id=%s",
                    (company_a,opening_movement["journal_entry_id"])
                ).fetchone()[0] == 1
    
                updated_opening_item = unpack_json(conn.execute(
                    "SELECT public.update_item(%s,%s,%s::jsonb)",
                    (company_a,opening_item["id"],json.dumps({
                        "wholesale_price": 11,
                        "description": "موديل اختبار",
                        "image_url": "data:image/png;base64,AA==",
                    }))
                ).fetchone()[0])
                assert float(updated_opening_item["wholesale_price"]) == 11
                assert updated_opening_item["description"] == "موديل اختبار"
                assert updated_opening_item["image_url"] == "data:image/png;base64,AA=="

                bootstrap_payload = unpack_json(conn.execute(
                    "SELECT public.factory_load_bootstrap(%s)",
                    (company_a,)
                ).fetchone()[0])
                bootstrap_item = next(
                    item for item in bootstrap_payload["items"]
                    if int(item["id"]) == int(opening_item["id"])
                )
                assert float(bootstrap_item["wholesale_price"]) == 11
                assert bootstrap_item["description"] == "موديل اختبار"
                assert int(bootstrap_item["default_warehouse_id"]) == int(raw_wh)
                assert bootstrap_item["image_url"] == "data:image/png;base64,AA=="
    
            manual_item = unpack_json(conn.execute(
                "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "code":"MANUAL-STOCK-TEST","name":"Manual stock test","name_ar":"اختبار حركة مخزون",
                    "item_type":"purchased","track_inventory":True,"base_unit_id":unit["id"],
                    "item_group_id":group["id"],"default_warehouse_id":raw_wh,
                    "purchase_price":7,"variants":[{"code":"MANUAL-STOCK-V1","colour":"أبيض","size":"M","barcode":"MANUAL-STOCK-BARCODE"}]
                }))
            ).fetchone()[0])
            manual_item_id=manual_item["id"]
            manual_variant_id=manual_item["variants"][0]["id"]
            receipt_payload={
                "kind":"receipt","item_id":manual_item_id,"variant_id":manual_variant_id,
                "warehouse_id":raw_wh,"quantity":12,"unit_cost":7,
                "movement_date":date.today().isoformat(),"reference":"MANUAL-RECEIPT",
                "idempotency_key":"manual-stock-receipt-0001"
            }
            receipt=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(receipt_payload))
            ).fetchone()[0])
            receipt_replay=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(receipt_payload))
            ).fetchone()[0])
            assert receipt["id"]==receipt_replay["id"] and float(receipt["total_cost"])==84
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE company_id=%s AND item_id=%s",
                (company_a,manual_item_id)
            ).fetchone()[0]==1, "Manual receipt replay duplicated a stock movement"
            transfer_payload={
                "kind":"transfer","item_id":manual_item_id,"variant_id":manual_variant_id,
                "warehouse_id":raw_wh,"to_warehouse_id":fg_wh,"quantity":3,
                "movement_date":date.today().isoformat(),"reference":"MANUAL-TRANSFER",
                "idempotency_key":"manual-stock-transfer-0001"
            }
            transfer=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(transfer_payload))
            ).fetchone()[0])
            transfer_replay=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(transfer_payload))
            ).fetchone()[0])
            assert transfer["out_movement_id"]==transfer_replay["out_movement_id"]
            assert float(transfer["total_cost"])==21
            assert conn.execute(
                "SELECT count(*) FROM public.stock_movements WHERE company_id=%s AND item_id=%s AND source_type='transfer'",
                (company_a,manual_item_id)
            ).fetchone()[0]==2
            issue_payload={
                "kind":"issue","item_id":manual_item_id,"variant_id":manual_variant_id,
                "warehouse_id":fg_wh,"quantity":2,"movement_date":date.today().isoformat(),
                "reference":"MANUAL-ISSUE","idempotency_key":"manual-stock-issue-0001"
            }
            issue=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(issue_payload))
            ).fetchone()[0])
            issue_replay=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(issue_payload))
            ).fetchone()[0])
            assert issue["id"]==issue_replay["id"] and float(issue["total_cost"])==14
            count_payload={
                "kind":"count","item_id":manual_item_id,"variant_id":manual_variant_id,
                "warehouse_id":raw_wh,"counted_quantity":8,"movement_date":date.today().isoformat(),
                "reference":"MANUAL-COUNT","idempotency_key":"manual-stock-count-0001"
            }
            counted=unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a,json.dumps(count_payload))
            ).fetchone()[0])
            assert float(counted["quantity"])==1 and float(counted["total_cost"])==7

            # Colour/size is optional. An item with a single placeholder variant
            # (the shape created for goods that have no colour or size) must be
            # receivable and transferable without the caller naming a variant.
            plain_item = unpack_json(conn.execute(
                "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "code": "MANUAL-PLAIN-TEST", "name": "Plain stock test",
                    "name_ar": "اختبار صنف بلا لون", "item_type": "purchased",
                    "track_inventory": True, "base_unit_id": unit["id"],
                    "default_warehouse_id": raw_wh, "purchase_price": 5,
                    "variants": [{"code": "MANUAL-PLAIN-V1", "colour": "", "size": ""}],
                }))
            ).fetchone()[0])
            plain_item_id = plain_item["id"]
            plain_variant_id = plain_item["variants"][0]["id"]
            plain_receipt = unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "kind": "receipt", "item_id": plain_item_id, "warehouse_id": raw_wh,
                    "quantity": 10, "unit_cost": 5,
                    "movement_date": date.today().isoformat(),
                    "reference": "PLAIN-RECEIPT",
                    "idempotency_key": "manual-stock-plain-receipt-0001",
                }))
            ).fetchone()[0])
            assert plain_receipt["variant_id"] == plain_variant_id
            assert float(plain_receipt["total_cost"]) == 50
            plain_transfer = unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "kind": "transfer", "item_id": plain_item_id, "warehouse_id": raw_wh,
                    "to_warehouse_id": fg_wh, "quantity": 4,
                    "movement_date": date.today().isoformat(),
                    "reference": "PLAIN-TRANSFER",
                    "idempotency_key": "manual-stock-plain-transfer-0001",
                }))
            ).fetchone()[0])
            assert float(plain_transfer["total_cost"]) == 20
            plain_stock = {
                row[0]: float(row[1]) for row in conn.execute(
                    "SELECT warehouse_id,quantity FROM public.stock_on_hand WHERE company_id=%s AND item_id=%s",
                    (company_a, plain_item_id)
                ).fetchall()
            }
            assert plain_stock[raw_wh] == 6.0 and plain_stock[fg_wh] == 4.0, plain_stock

            # And when the item genuinely has no variant rows, a movement must
            # still post: colour is optional, so the variant is simply absent.
            bare_item = unpack_json(conn.execute(
                "SELECT public.create_item_with_variants(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "code": "MANUAL-BARE-TEST", "name": "Bare stock test",
                    "name_ar": "اختبار صنف بلا متغيرات", "item_type": "purchased",
                    "track_inventory": True, "base_unit_id": unit["id"],
                    "default_warehouse_id": raw_wh, "purchase_price": 3,
                    "variants": [],
                }))
            ).fetchone()[0])
            bare_item_id = bare_item["id"]
            assert bare_item["variants"] == []
            bare_receipt = unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "kind": "receipt", "item_id": bare_item_id, "warehouse_id": raw_wh,
                    "quantity": 8, "unit_cost": 3,
                    "movement_date": date.today().isoformat(),
                    "reference": "BARE-RECEIPT",
                    "idempotency_key": "manual-stock-bare-receipt-0001",
                }))
            ).fetchone()[0])
            assert bare_receipt["variant_id"] is None
            assert float(bare_receipt["total_cost"]) == 24
            bare_transfer = unpack_json(conn.execute(
                "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "kind": "transfer", "item_id": bare_item_id, "warehouse_id": raw_wh,
                    "to_warehouse_id": fg_wh, "quantity": 3,
                    "movement_date": date.today().isoformat(),
                    "reference": "BARE-TRANSFER",
                    "idempotency_key": "manual-stock-bare-transfer-0001",
                }))
            ).fetchone()[0])
            assert bare_transfer["variant_id"] is None
            assert float(bare_transfer["total_cost"]) == 9
            bare_stock = {
                row[0]: float(row[1]) for row in conn.execute(
                    "SELECT warehouse_id,quantity FROM public.stock_on_hand WHERE company_id=%s AND item_id=%s",
                    (company_a, bare_item_id)
                ).fetchall()
            }
            assert bare_stock[raw_wh] == 5.0 and bare_stock[fg_wh] == 3.0, bare_stock

            stock_rows=conn.execute(
                "SELECT warehouse_id,quantity,value FROM public.stock_on_hand WHERE company_id=%s AND item_id=%s",
                (company_a,manual_item_id)
            ).fetchall()
            stock_by_wh={row[0]:(float(row[1]),float(row[2])) for row in stock_rows}
            assert stock_by_wh[raw_wh]==(8.0,56.0) and stock_by_wh[fg_wh]==(1.0,7.0),stock_by_wh
            updated_variant=unpack_json(conn.execute(
                "SELECT public.update_item_variant(%s,%s,%s,%s::jsonb)",
                (company_a,manual_item_id,manual_variant_id,json.dumps({
                    "colour":"أوف وايت","barcode":"MANUAL-STOCK-BARCODE-UPDATED"
                }))
            ).fetchone()[0])
            assert updated_variant["colour"]=="أوف وايت"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_item_variant(%s,%s,%s,%s::jsonb)",
                        (company_a,manual_item_id,manual_variant_id,json.dumps({"is_active":False}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("A variant with positive stock was deactivated")
            valuation=unpack_json(conn.execute(
                "SELECT public.get_stock_valuation(%s,NULL,%s)",
                (company_a,manual_item_id)
            ).fetchone()[0])
            assert abs(float(valuation["total_value"])-63)<0.0001
            trial=unpack_json(conn.execute(
                "SELECT public.get_trial_balance(%s,%s,%s)",
                (company_a,date.today(),date.today())
            ).fetchone()[0])
            # Balance-sheet current earnings accumulate all unclosed P&L activity
            # through the as-of date, so compare against the same all-time window.
            profit=unpack_json(conn.execute(
                "SELECT public.get_profit_loss(%s,NULL,%s)",
                (company_a,date.today())
            ).fetchone()[0])
            balance=unpack_json(conn.execute(
                "SELECT public.get_balance_sheet(%s,%s)",
                (company_a,date.today())
            ).fetchone()[0])
            activity=unpack_json(conn.execute(
                "SELECT public.get_account_activity(%s,%s,%s,%s)",
                (company_a,cash_account,date.today(),date.today())
            ).fetchone()[0])
            assert isinstance(trial["rows"],list) and isinstance(profit["rows"],list)
            assert isinstance(balance["rows"],list) and isinstance(activity["rows"],list)
            assert abs(float(balance["difference"])) < 0.0001, (
                f"Balance sheet must satisfy assets = liabilities + equity + current earnings: {balance}"
            )
            assert abs(float(balance["current_earnings"]) - float(profit["net_profit"])) < 0.0001, (
                "Balance-sheet current earnings must match the profit-and-loss report for the same period"
            )
            try:
                with conn.transaction():
                    conn.execute("SELECT public.delete_item_group(%s,%s)",(company_a,group["id"]))
            except psycopg.Error:
                pass
            else:
                raise AssertionError("A group assigned to an item was deleted")
            for warehouse_id,qty,idem in [
                (raw_wh,8,"manual-stock-drain-raw-0001"),
                (fg_wh,1,"manual-stock-drain-fg-0001"),
            ]:
                drained=unpack_json(conn.execute(
                    "SELECT public.record_manual_stock_movement(%s,%s::jsonb)",
                    (company_a,json.dumps({
                        "kind":"issue","item_id":manual_item_id,"variant_id":manual_variant_id,
                        "warehouse_id":warehouse_id,"quantity":qty,"movement_date":date.today().isoformat(),
                        "reference":"MANUAL-DRAIN","idempotency_key":idem
                    }))
                ).fetchone()[0])
                assert float(drained["quantity"])==qty
            inactive_variant=unpack_json(conn.execute(
                "SELECT public.update_item_variant(%s,%s,%s,%s::jsonb)",
                (company_a,manual_item_id,manual_variant_id,json.dumps({"is_active":False}))
            ).fetchone()[0])
            assert inactive_variant["is_active"] is False
            unit_inactive=unpack_json(conn.execute(
                "SELECT public.update_unit(%s,%s,%s::jsonb)",
                (company_a,unit["id"],json.dumps({"is_active":False}))
            ).fetchone()[0])
            assert unit_inactive["is_active"] is False

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            viewer_contacts = conn.execute(
                "SELECT count(*) FROM public.contacts WHERE company_id=%s", (company_a,)
            ).fetchone()[0]
            assert viewer_contacts == 3, "Viewer should retain read-only access to the customer and both suppliers, including the warehouse-return fixture"
            viewer_invoice_payload = {
                "kind": "sales", "contact_id": contact_id, "issue_date": date.today().isoformat(),
                "idempotency_key": "viewer-invoice-create-0001",
                "lines": [{"description": "ممنوع", "quantity": 1, "unit_price": 1}]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                        (company_a, json.dumps(viewer_invoice_payload))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without invoice:manage created an invoice draft")
            viewer_return = {
                "original_invoice_id":issue_draft["id"],
                "issue_date":date.today().isoformat(),
                "idempotency_key":"viewer-return-test-0001",
                "lines":[{"source_line_id":source_line_id,"quantity":1}]
            }
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_invoice_return(%s,%s::jsonb)",
                        (company_a,json.dumps(viewer_return))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without invoice:manage created a return")
            viewer_production = dict(production_payload)
            viewer_production["idempotency_key"]="viewer-production-test-0001"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_work_order(%s,%s::jsonb)",
                        (company_a,json.dumps(viewer_production))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without production:manage created a work order")
            viewer_damage = dict(damage_payload)
            viewer_damage["idempotency_key"]="viewer-damage-test-0001"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.record_inventory_damage(%s,%s::jsonb)",
                        (company_a,json.dumps(viewer_damage))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without inventory:manage recorded stock damage")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.reverse_inventory_damage(%s,%s)",
                        (company_a,damage["id"])
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without inventory:manage reversed a damage event")

            try:
                with conn.transaction():
                    conn.execute("""
                        INSERT INTO public.contacts
                          (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
                        VALUES ('محاولة مشاهدة','customer','','','', '',NULL,0,30,TRUE,%s)
                    """, (company_a,))
            except psycopg.Error:
                pass
            else:
                raise AssertionError("A viewer without contact:manage inserted a contact")

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            assert conn.execute(
                "SELECT count(*) FROM public.memberships WHERE user_id=%s AND company_id=%s",
                (profile_b,company_b)
            ).fetchone()[0] == 1
            visible = conn.execute(
                "SELECT count(*) FROM public.contacts WHERE company_id=%s", (company_a,)
            ).fetchone()[0]
            assert visible == 0, "A member of company B read company A contacts"
            own_memberships = conn.execute(
                "SELECT count(*) FROM public.memberships WHERE user_id=%s", (profile_b,)
            ).fetchone()[0]
            assert own_memberships == 1
            hidden_memberships = conn.execute(
                "SELECT count(*) FROM public.memberships WHERE user_id=%s", (profile_a,)
            ).fetchone()[0]
            assert hidden_memberships == 0, "A member can enumerate another company's membership"

            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s)",
                        (company_a, date.today(), "محاولة غير مصرح بها", "[]", "journal-cross-tenant"),
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("A user from another company posted a journal entry")

            try:
                with conn.transaction():
                    conn.execute("""
                        INSERT INTO public.contacts
                          (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
                        VALUES ('تزوير','customer','','','', '',NULL,0,30,TRUE,%s)
                    """, (company_a,))
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Cross-company INSERT was not rejected")

            try:
                with conn.transaction():
                    conn.execute("""
                        INSERT INTO public.invoices
                          (kind,number,contact_id,issue_date,status,notes,currency,subtotal,discount_total,tax_total,total,amount_paid,company_id)
                        VALUES ('sales','FORGED',1,CURRENT_DATE,'issued','','EGP',0,0,0,0,0,%s)
                    """, (company_b,))
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Direct invoice writes must be blocked; only atomic RPCs may write invoices")

        # SET LOCAL ROLE inside nested savepoints remains active until the
        # outer test transaction ends. Restore the migration-test owner before
        # the following cross-tenant integrity assertions.
        conn.execute("RESET ROLE")

        # Tenant integrity: a row cannot be moved to another company, a
        # cross-company item-group parent is rejected, and inactive companies
        # become inaccessible even while their membership row remains active.
        contact_a_id = conn.execute(
            "SELECT id FROM public.contacts WHERE company_id=%s", (company_a,)
        ).fetchone()[0]
        conn.execute("""
            INSERT INTO public.contacts
              (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
            VALUES ('عميل باء','customer','','','', '',NULL,0,30,TRUE,%s)
        """, (company_b,))
        group_b = conn.execute(
            "INSERT INTO public.item_groups(name,parent_id,company_id) VALUES ('مجموعة باء',NULL,%s) RETURNING id",
            (company_b,),
        ).fetchone()[0]
        try:
            with conn.transaction():
                conn.execute(
                    "INSERT INTO public.item_groups(name,parent_id,company_id) VALUES ('مجموعة ألف',%s,%s)",
                    (group_b, company_a),
                )
        except psycopg.Error:
            pass
        else:
            raise AssertionError("Cross-company item-group parent reference was accepted")
        try:
            with conn.transaction():
                conn.execute(
                    "UPDATE public.contacts SET company_id=%s WHERE id=%s",
                    (company_b, contact_a_id),
                )
        except psycopg.Error:
            pass
        else:
            raise AssertionError("Tenant company_id was mutable")
        conn.execute("UPDATE public.companies SET is_active=FALSE WHERE id=%s", (company_b,))
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            inactive_rows = conn.execute(
                "SELECT count(*) FROM public.contacts WHERE company_id=%s", (company_b,)
            ).fetchone()[0]
            assert inactive_rows == 0, "Inactive company data remained visible"
            assert not conn.execute(
                "SELECT private.is_company_member(%s)", (company_b,)
            ).fetchone()[0]
            assert not conn.execute(
                "SELECT private.has_permission(%s,'contact:view')", (company_b,)
            ).fetchone()[0]

        with conn.transaction():
            conn.execute("SET LOCAL ROLE anon")
            try:
                conn.execute("SELECT * FROM public.profiles").fetchall()
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Unauthenticated role read profiles")

        # Employee profiles persist independently of Auth accounts, while
        # linked accounts receive explicit permission overrides enforced by
        # private.has_permission().
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            employee = unpack_json(conn.execute(
                "SELECT public.create_employee_profile(%s,%s::jsonb)",
                (company_a,json.dumps({
                    "full_name":"عامل اختبار","username":"worker001",
                    "phone1":"01012345678","phone2":"01087654321",
                    "governorate":"البحيرة","city":"دمنهور","address":"عنوان الاختبار",
                    "permissions":{"selected":["stock","edit"],"inventory":True,"edit":True}
                }))
            ).fetchone()[0])
            employee_updated = unpack_json(conn.execute(
                "SELECT public.update_employee_profile(%s,%s,%s::jsonb)",
                (company_a,employee["id"],json.dumps({"city":"كفر الدوار","phone2":"01099999999"}))
            ).fetchone()[0])
            assert employee_updated["city"]=="كفر الدوار"
            assert employee_updated["phone2"]=="01099999999"
            employee_image_path=f"{company_a}/{employee['id']}/id-card.jpg"
            conn.execute(
                "INSERT INTO storage.objects(bucket_id,name) VALUES('employee-documents',%s)",
                (employee_image_path,)
            )
            employee_image=unpack_json(conn.execute(
                "SELECT public.update_employee_profile(%s,%s,%s::jsonb)",
                (company_a,employee["id"],json.dumps({"id_image_path":employee_image_path}))
            ).fetchone()[0])
            assert employee_image["id_image_path"]==employee_image_path
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_employee_profile(%s,%s::jsonb)",
                        (company_a,json.dumps({"full_name":"موظف مكرر","username":"worker001"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Duplicate employee username was accepted")
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='employee' AND entity_id=%s AND action IN ('employee.create','employee.update')",
                (company_a,employee["id"])
            ).fetchone()[0]>=2

        # Simulate the Auth user created by the Edge Function, then provision
        # its membership/profile/grants in one database transaction.
        user_d=uuid.uuid4()
        conn.execute(
            "INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES (%s,%s,%s::jsonb)",
            (user_d,"employee-d@example.test",'{"full_name":"Employee D"}')
        )
        profile_d=conn.execute(
            "SELECT id FROM public.profiles WHERE auth_user_id=%s",(user_d,)
        ).fetchone()[0]
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            provisioned=unpack_json(conn.execute(
                "SELECT public.create_employee_membership(%s,%s,%s::jsonb,%s::jsonb)",
                (company_a,user_d,json.dumps({
                    "username":"employee-d","full_name":"Employee D",
                    "phone1":"01011112222","governorate":"البحيرة","city":"دمنهور"
                }),json.dumps({
                    "invoices":True,"inventory":False,"customers":True,"suppliers":False,
                    "production":False,"reports":True,"settings":False,"edit":True,"delete":False
                }))
            ).fetchone()[0])
            assert provisioned["profile_id"]==profile_d
            assert provisioned["username"]=="employee-d"
            assert conn.execute(
                "SELECT role FROM public.memberships WHERE company_id=%s AND user_id=%s",
                (company_a,profile_d)
            ).fetchone()[0]=="custom"
            assert conn.execute(
                "SELECT count(*) FROM public.membership_permissions mp JOIN public.memberships m ON m.id=mp.membership_id WHERE m.company_id=%s AND m.user_id=%s",
                (company_a,profile_d)
            ).fetchone()[0]>=6
            assert conn.execute(
                "SELECT count(*) FROM public.audit_logs WHERE company_id=%s AND entity_type='employee' AND entity_id=%s AND action='employee.create'",
                (company_a,provisioned["id"])
            ).fetchone()[0]==1
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_d),))
            assert conn.execute("SELECT private.has_permission(%s,'customer:view')",(company_a,)).fetchone()[0]
            assert conn.execute("SELECT private.has_permission(%s,'invoice:manage')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'document:delete')",(company_a,)).fetchone()[0]
            assert conn.execute(
                "SELECT count(*) FROM public.employee_profiles WHERE company_id=%s AND profile_id=%s",
                (company_a,profile_d)
            ).fetchone()[0]==1

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute(
                "INSERT INTO public.employee_profiles(company_id,profile_id,username,full_name) SELECT %s,id,'custom-user','Custom employee' FROM public.profiles WHERE auth_user_id=%s",
                (company_a,user_c)
            )
            permission_result=unpack_json(conn.execute(
                "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                (company_a,user_c,json.dumps({
                    "invoices":True,"inventory":False,"customers":True,"suppliers":False,
                    "production":False,"reports":False,"settings":False,"edit":True,"delete":False
                }))
            ).fetchone()[0])
            assert "customer:view" in permission_result["permissions"]
            assert "customer:manage" in permission_result["permissions"]
            assert "supplier:view" not in permission_result["permissions"]
            assert "supplier:manage" not in permission_result["permissions"]
            assert conn.execute(
                "SELECT count(*) FROM public.membership_permissions mp JOIN public.memberships m ON m.id=mp.membership_id WHERE m.company_id=%s AND m.user_id=(SELECT id FROM public.profiles WHERE auth_user_id=%s)",
                (company_a,user_c)
            ).fetchone()[0]==6
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_employee_profile(%s,%s::jsonb)",
                        (company_a,json.dumps({"full_name":"مرفوض","username":"viewer-employee"}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Viewer without user:manage created an employee")

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            assert conn.execute("SELECT private.has_permission(%s,'customer:view')",(company_a,)).fetchone()[0]
            assert conn.execute("SELECT private.has_permission(%s,'customer:manage')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'supplier:view')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'supplier:manage')",(company_a,)).fetchone()[0]
            assert conn.execute("SELECT private.has_permission(%s,'invoice:view')",(company_a,)).fetchone()[0]
            assert conn.execute("SELECT private.has_permission(%s,'invoice:manage')",(company_a,)).fetchone()[0]
            assert conn.execute("SELECT private.has_permission(%s,'payment:manage')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'document:delete')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'period:manage')",(company_a,)).fetchone()[0]
            assert not conn.execute("SELECT private.has_permission(%s,'user:manage')",(company_a,)).fetchone()[0]
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.set_fiscal_period_status(%s,%s,%s,'closed')",
                        (company_a,date.today().year,date.today().month),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="42501"
            else:
                raise AssertionError("Employee without period:manage closed a fiscal period")
            assert conn.execute("SELECT count(*) FROM storage.objects WHERE bucket_id='employee-documents'").fetchone()[0]==0
            try:
                with conn.transaction():
                    conn.execute(
                        "INSERT INTO storage.objects(bucket_id,name) VALUES('employee-documents',%s)",
                        (f"{company_a}/999/id-card.jpg",)
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Custom employee without user:manage uploaded an ID document")
            assert conn.execute("SELECT count(*) FROM public.contacts WHERE company_id=%s",(company_a,)).fetchone()[0]==1
            assert conn.execute("SELECT count(*) FROM public.contacts WHERE company_id=%s AND kind='supplier'",(company_a,)).fetchone()[0]==0
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_contact(%s,%s,%s::jsonb)",
                        (company_a,supplier_id,json.dumps({"name":"محاولة تعديل مورد"}))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="42501"
            else:
                raise AssertionError("Customer-only employee updated a supplier")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.create_contact(%s,%s::jsonb)",
                        (company_a,json.dumps({"name":"مورد غير مسموح","kind":"supplier"}))
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="42501"
            else:
                raise AssertionError("Customer-only employee created a supplier")
            new_customer = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a,json.dumps({"name":"عميل بصلاحية مخصصة","kind":"customer","phone":"01012223334"}))
            ).fetchone()[0])
            assert new_customer["kind"]=="customer"
            try:
                with conn.transaction():
                    conn.execute("SELECT public.delete_contact(%s,%s)",(company_a,new_customer["id"]))
            except psycopg.Error as exc:
                assert exc.sqlstate=="42501"
            else:
                raise AssertionError("Customer editor without delete permission deleted a contact")
            for statement,label in [
                ("SELECT public.delete_invoice_draft(%s,%s)","draft invoice"),
                ("SELECT public.reverse_payment(%s,%s)","payment reversal"),
                ("SELECT public.void_invoice(%s,%s,%s::jsonb)","invoice void"),
            ]:
                try:
                    with conn.transaction():
                        if label=="invoice void":
                            conn.execute(statement,(company_a,void_draft["id"],json.dumps({"reason":"permission test"})))
                        else:
                            target_id=draft["id"] if label=="draft invoice" else payment["id"]
                            conn.execute(statement,(company_a,target_id))
                except psycopg.Error as exc:
                    assert exc.sqlstate=="42501"
                else:
                    raise AssertionError(f"Employee without document:delete performed {label}")
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                        (company_a,user_c,json.dumps({"invoices":False}))
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Custom employee without user:manage changed permissions")

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute("SELECT public.delete_contact(%s,%s)",(company_a,new_customer["id"]))

        # A successful payment edit retry must re-check the original screen,
        # not only the replacement screen, and the idempotency key is bound
        # to the original payment ID.
        payment_write_permissions = {
            "invoices": True, "inventory": False, "customers": True,
            "suppliers": True, "production": False, "reports": False,
            "settings": False, "edit": True, "delete": False,
            "selected": ["sale", "cust", "supp", "rc", "py", "edit"],
            "screen_access": {
                "sale": "read", "cust": "read", "supp": "read",
                "rc": "write", "py": "write"
            },
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute(
                "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                (company_a, user_c, json.dumps(payment_write_permissions)),
            )

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            retry_supplier = unpack_json(conn.execute(
                "SELECT public.create_contact(%s,%s::jsonb)",
                (company_a, json.dumps({
                    "name": "مورد اختبار صلاحية إعادة السند",
                    "kind": "supplier",
                    "phone": "01010000009",
                })),
            ).fetchone()[0])

        retry_source_id = None
        retry_payload = {
            "kind": "receive", "contact_id": contact_id,
            "date": date.today().isoformat(), "reference": "RETRY-SOURCE-AUTH",
            "idempotency_key": "payment-retry-source-create-0001",
            "accounts": [{"bank_account_id": cash_account, "amount": 7}],
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            retry_source = unpack_json(conn.execute(
                "SELECT public.create_payment_batch(%s,%s::jsonb)",
                (company_a, json.dumps(retry_payload)),
            ).fetchone()[0])
            retry_source_id = retry_source["payments"][0]["id"]
            retry_edit_payload = {
                "kind": "spend", "contact_id": retry_supplier["id"],
                "date": (date.today()+timedelta(days=1)).isoformat(),
                "reference": "RETRY-SCREEN-AUTH",
                "idempotency_key": "payment-retry-screen-guard-0001",
                "accounts": [{"bank_account_id": cash_account, "amount": 7}],
                "allocations": [],
            }
            retry_edit = unpack_json(conn.execute(
                "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                (company_a, retry_source_id, json.dumps(retry_edit_payload)),
            ).fetchone()[0])
            assert retry_edit["original_kind"] == "receive"
            assert retry_edit["original_payment_id"] == retry_source_id
            retry_edit_replay = unpack_json(conn.execute(
                "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                (company_a, retry_source_id, json.dumps(retry_edit_payload)),
            ).fetchone()[0])
            assert retry_edit_replay["payments"][0]["id"] == retry_edit["payments"][0]["id"]

        payment_py_only_permissions = {
            **payment_write_permissions,
            "selected": ["sale", "cust", "supp", "rc", "py", "edit"],
            "screen_access": {
                "sale": "read", "cust": "read", "supp": "read",
                "rc": "read", "py": "write"
            },
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute(
                "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                (company_a, user_c, json.dumps(payment_py_only_permissions)),
            )

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                        (company_a, retry_source_id, json.dumps(retry_edit_payload)),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate == "42501", (
                    f"Retry without original-screen write access should be denied, got {exc.sqlstate}"
                )
            else:
                raise AssertionError("Cached payment edit bypassed original-screen write permission")

            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.update_payment_batch(%s::integer,%s::integer,%s::jsonb)",
                        (company_a, payment["id"], json.dumps(retry_edit_payload)),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate == "23505", (
                    f"Reusing a payment edit key for another source must fail, got {exc.sqlstate}"
                )
            else:
                raise AssertionError("Payment edit idempotency key was reused for another source payment")

        # Restore the test viewer to no write permissions for later isolation checks.
        no_write_permissions = {
            "invoices": False, "inventory": False, "customers": False,
            "suppliers": False, "production": False, "reports": False,
            "settings": False, "edit": False, "delete": False,
            "selected": [], "screen_access": {},
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute(
                "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                (company_a, user_c, json.dumps(no_write_permissions)),
            )


        rls_rows = conn.execute("""
            SELECT c.relname,c.relrowsecurity
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname='public' AND c.relkind='r'
        """).fetchall()
        assert rls_rows and all(enabled for _, enabled in rls_rows), f"RLS missing: {rls_rows}"
        names = {name for name, _ in rls_rows}
        assert "profiles" in names and "users" not in names and "refresh_tokens" not in names
        columns = {
            row[0] for row in conn.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles'"
            )
        }
        assert "password_hash" not in columns and "auth_user_id" in columns
        assert not conn.execute(
            "SELECT has_table_privilege('authenticated','public.invoices','INSERT')"
        ).fetchone()[0]

        # Manager account mappings are readable only through the guarded RPC;
        # neither table-level nor residual column-level grants may bypass it.
        for role in ("anon", "authenticated"):
            assert not conn.execute(
                "SELECT has_table_privilege(%s,'public.manager_import_account_maps','SELECT')",
                (role,),
            ).fetchone()[0], f"{role} must not have direct Manager account-map table SELECT"
            for column in ("source_name", "account_id", "account_class"):
                assert not conn.execute(
                    "SELECT has_column_privilege(%s,'public.manager_import_account_maps',%s,'SELECT')",
                    (role, column),
                ).fetchone()[0], f"{role} must not have direct SELECT on Manager account-map column {column}"
        assert conn.execute(
            "SELECT has_table_privilege('service_role','public.manager_import_account_maps','SELECT')"
        ).fetchone()[0], "service_role must retain server-side Manager account-map reads"
        assert company_a != company_b

        # Legacy Manager.io item_type='product' values must remain editable,
        # while new assignments and reclassification back to product are denied.
        assert legacy_item_id is not None, "Legacy item was not seeded before the guard migration"
        item_type_constraint = conn.execute(
            """SELECT pg_get_constraintdef(oid) FROM pg_constraint
               WHERE conrelid='public.items'::regclass AND conname='items_item_type_allowed'"""
        ).fetchone()[0]
        assert "product" in item_type_constraint
        assert conn.execute(
            """SELECT EXISTS(
                 SELECT 1 FROM pg_trigger
                 WHERE tgrelid='public.items'::regclass
                   AND tgname='guard_legacy_item_type' AND NOT tgisinternal
               )"""
        ).fetchone()[0]
        update_item_definition = conn.execute(
            "SELECT pg_get_functiondef('public.update_item(integer,integer,jsonb)'::regprocedure)"
        ).fetchone()[0]
        assert "ELSE v_item.item_type" in update_item_definition
        assert "v_item.item_type='product'" in update_item_definition

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            legacy_result = conn.execute(
                "SELECT public.update_item(1,%s,jsonb_build_object('name','Updated legacy product'))",
                (legacy_item_id,),
            ).fetchone()[0]
            assert legacy_result["item_type"] == "product"

        with conn.transaction():
            purchased_item_id = conn.execute(
                """INSERT INTO public.items(
                     code,name,name_ar,description,item_type,item_group_id,base_unit_id,
                     track_inventory,has_variants,purchase_price,sale_price,tax_code_id,
                     reorder_level,default_warehouse_id,image_url,notes,is_active,company_id
                   ) VALUES(
                     'CI-PURCHASED-ITEM','Purchased item','صنف مشتَرى','','purchased',
                     NULL,NULL,FALSE,FALSE,0,0,NULL,0,NULL,'','',TRUE,%s
                   ) RETURNING id""",
                (company_a,),
            ).fetchone()[0]

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute("SAVEPOINT legacy_item_reclassification_check")
            try:
                conn.execute(
                    "SELECT public.update_item(%s,%s,jsonb_build_object('item_type','product'))",
                    (company_a, purchased_item_id),
                )
            except psycopg.Error as exc:
                assert exc.sqlstate == "22023", f"Expected legacy-type assignment denial, got {exc.sqlstate}"
                conn.execute("ROLLBACK TO SAVEPOINT legacy_item_reclassification_check")
            else:
                conn.execute("RELEASE SAVEPOINT legacy_item_reclassification_check")
                raise AssertionError("A non-legacy item was allowed to change back to item_type=product")

        with conn.transaction():
            conn.execute("SAVEPOINT legacy_item_insert_check")
            try:
                conn.execute(
                    """INSERT INTO public.items(
                         code,name,name_ar,description,item_type,item_group_id,base_unit_id,
                         track_inventory,has_variants,purchase_price,sale_price,tax_code_id,
                         reorder_level,default_warehouse_id,image_url,notes,is_active,company_id
                       ) VALUES(
                         'CI-NEW-LEGACY-PRODUCT','New legacy product','صنف جديد','','product',
                         NULL,NULL,FALSE,FALSE,0,0,NULL,0,NULL,'','',TRUE,%s
                       )""",
                    (company_a,),
                )
            except psycopg.Error as exc:
                assert exc.sqlstate == "22023", f"Expected new legacy-type insert denial, got {exc.sqlstate}"
                conn.execute("ROLLBACK TO SAVEPOINT legacy_item_insert_check")
            else:
                conn.execute("RELEASE SAVEPOINT legacy_item_insert_check")
                raise AssertionError("New items must not be created with legacy item_type=product")

        # Manager approval must never create new operational items with the
        # legacy generic type. Unmatched catalog rows remain staged for explicit
        # classification; existing items may still be matched by name.
        approval_definition = conn.execute(
            "SELECT pg_get_functiondef('public.approve_manager_import(integer)'::regprocedure)"
        ).fetchone()[0]
        approval_definition_compact = "".join(approval_definition.split()).lower()
        assert "mapping_status='unmapped'" in approval_definition_compact
        assert "validation_errors=jsonb_build_array" in approval_definition_compact
        assert "insertintopublic.items" not in approval_definition_compact, (
            "Manager approval must not create an item before its type is classified"
        )
        assert "setsearch_pathto''" in approval_definition_compact

        hardened_rpc_names = [
            "update_item",
            "approve_manager_import",
            "archive_manager_import_copy",
            "import_manager_transactions",
            "reconcile_manager_import_stock",
            "value_manager_import_stock",
            "allocate_manager_import_payments",
            "record_manual_stock_movement",
            "record_inventory_damage",
        ]
        hardened_rpc_settings = conn.execute(
            """SELECT p.proname,p.proconfig
               FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
               WHERE n.nspname='public' AND p.prosecdef
                 AND p.proname = ANY(%s)
               ORDER BY p.proname""",
            (hardened_rpc_names,),
        ).fetchall()
        assert {name for name, _ in hardened_rpc_settings} == set(hardened_rpc_names), (
            "A hardened Manager/inventory RPC is missing or is not SECURITY DEFINER"
        )
        assert all(
            any(setting in ('search_path=""', "search_path=''") for setting in (settings or []))
            for _, settings in hardened_rpc_settings
        ), f"SECURITY DEFINER RPCs must pin an empty search_path: {hardened_rpc_settings}"

        runtime_logger = (
            "public.log_runtime_error(integer,character varying,text,text,text,"
            "character varying,text,text,character varying,jsonb)"
        )
        if conn.execute("SELECT to_regprocedure(%s) IS NOT NULL", (runtime_logger,)).fetchone()[0]:
            assert not conn.execute(
                "SELECT has_function_privilege('anon', %s, 'EXECUTE')",
                (runtime_logger,),
            ).fetchone()[0], "Anonymous users must not execute the runtime error RPC"

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                logged_id = conn.execute(
                    "SELECT public.log_runtime_error(%s,'error','CI runtime logger test')",
                    (company_a,),
                ).fetchone()[0]
                assert logged_id is not None

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
                conn.execute("SAVEPOINT runtime_logger_membership_check")
                try:
                    conn.execute(
                        "SELECT public.log_runtime_error(%s,'error','cross-company CI test')",
                        (company_a,),
                    )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected membership denial, got {exc.sqlstate}"
                    conn.execute("ROLLBACK TO SAVEPOINT runtime_logger_membership_check")
                else:
                    conn.execute("RELEASE SAVEPOINT runtime_logger_membership_check")
                    raise AssertionError("A member of another company logged an error against this company")

            # The authenticated role may read through RLS, but direct inserts
            # are revoked and updates are limited to resolution metadata.
            grants = conn.execute(
                """SELECT
                     has_table_privilege('authenticated','public.runtime_errors','SELECT'),
                     has_table_privilege('authenticated','public.runtime_errors','INSERT'),
                     has_column_privilege('authenticated','public.runtime_errors','resolved_at','UPDATE'),
                     has_column_privilege('authenticated','public.runtime_errors','resolved_note','UPDATE'),
                     has_column_privilege('authenticated','public.runtime_errors','message','UPDATE'),
                     has_column_privilege('authenticated','public.runtime_errors','company_id','UPDATE')"""
            ).fetchone()
            assert grants == (True, False, True, True, False, False), (
                f"Unexpected runtime_errors grants: {grants}"
            )

            # A regular company viewer can submit an error through the guarded
            # SECURITY DEFINER RPC, but cannot read or resolve the resulting row.
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                viewer_logged_id = conn.execute(
                    "SELECT public.log_runtime_error(%s,'error','CI viewer runtime logger test')",
                    (company_a,),
                ).fetchone()[0]
                assert viewer_logged_id is not None
                assert conn.execute(
                    "SELECT count(*) FROM public.runtime_errors WHERE id=%s",
                    (viewer_logged_id,),
                ).fetchone()[0] == 0, "A non-admin viewer read a runtime error"
                assert conn.execute(
                    "UPDATE public.runtime_errors SET resolved_at=now() WHERE id=%s RETURNING id",
                    (viewer_logged_id,),
                ).fetchone() is None, "A non-admin viewer resolved a runtime error"
                try:
                    with conn.transaction():
                        conn.execute(
                            "INSERT INTO public.runtime_errors(company_id,message) VALUES(%s,'CI direct insert denial')",
                            (company_a,),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected direct insert denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("Authenticated users inserted runtime errors without the guarded RPC")

            # The owner can read and resolve the viewer's report, but cannot
            # rewrite the captured message because only resolution columns are granted.
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                assert conn.execute(
                    "SELECT count(*) FROM public.runtime_errors WHERE id=%s",
                    (viewer_logged_id,),
                ).fetchone()[0] == 1, "The company owner could not read its runtime error"
                resolved = conn.execute(
                    "UPDATE public.runtime_errors SET resolved_at=now(), resolved_note='CI verified' "
                    "WHERE id=%s RETURNING id",
                    (viewer_logged_id,),
                ).fetchone()
                assert resolved and resolved[0] == viewer_logged_id, "The owner could not resolve its runtime error"
                try:
                    with conn.transaction():
                        conn.execute(
                            "UPDATE public.runtime_errors SET message='tampered' WHERE id=%s",
                            (viewer_logged_id,),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected message-column update denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("The owner rewrote captured runtime error content")

        if conn.execute("SELECT to_regprocedure('private.has_screen_access(integer,text,text)') IS NOT NULL").fetchone()[0]:
            # Explicit per-screen access: read-only sales/customer screens must
            # expose only their own read scope, block writes, and keep deletion
            # independent from ordinary screen write access.
            read_only_permissions = {
                "invoices": True, "inventory": False, "customers": True,
                "suppliers": False, "production": False, "reports": False,
                "settings": False, "edit": False, "delete": False,
                "selected": ["sale", "cust"],
                "screen_access": {"sale": "read", "cust": "read"},
            }
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                conn.execute(
                    "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                    (company_a, user_c, json.dumps(read_only_permissions)),
                )

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                assert conn.execute("SELECT private.has_screen_access(%s,'sale','read')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_screen_access(%s,'sale','write')",(company_a,)).fetchone()[0]
                assert conn.execute("SELECT private.has_screen_access(%s,'cust','read')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_screen_access(%s,'cust','write')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_screen_access(%s,'pur','read')",(company_a,)).fetchone()[0]
                assert conn.execute("SELECT private.has_permission(%s,'invoice:view')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_permission(%s,'invoice:manage')",(company_a,)).fetchone()[0]
                assert conn.execute("SELECT private.has_permission(%s,'customer:view')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_permission(%s,'customer:manage')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_permission(%s,'supplier:view')",(company_a,)).fetchone()[0]
                assert not conn.execute("SELECT private.has_permission(%s,'document:delete')",(company_a,)).fetchone()[0]
                assert conn.execute(
                    "SELECT count(*) FROM public.contacts WHERE company_id=%s AND kind='customer'",(company_a,)
                ).fetchone()[0] > 0
                assert conn.execute(
                    "SELECT count(*) FROM public.contacts WHERE company_id=%s AND kind='supplier'",(company_a,)
                ).fetchone()[0] == 0, "Customer-only reader saw supplier contacts"

            # A user with production write access but without the separate
            # delete permission must not cancel a started work order by calling
            # the RPC directly.
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                cancel_permission_payload = dict(cancel_payload)
                cancel_permission_payload["idempotency_key"] = "work-order-cancel-delete-permission-0001"
                production_write_without_delete = {
                    **read_only_permissions,
                    "production": True,
                    "selected": ["prod"],
                    "screen_access": {"prod": "write"},
                    "edit": False,
                    "delete": False,
                }
                with conn.transaction():
                    conn.execute("SET LOCAL ROLE authenticated")
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                    cancel_permission_order = unpack_json(conn.execute(
                        "SELECT public.create_work_order(%s,%s::jsonb)",
                        (company_a,json.dumps(cancel_permission_payload)),
                    ).fetchone()[0])
                    conn.execute(
                        "SELECT public.start_work_order(%s,%s)",
                        (company_a,cancel_permission_order["id"]),
                    )
                    conn.execute(
                        "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                        (company_a,user_c,json.dumps(production_write_without_delete)),
                    )
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                    assert conn.execute(
                        "SELECT private.has_permission(%s,'production:manage')", (company_a,)
                    ).fetchone()[0]
                    assert conn.execute(
                        "SELECT private.has_screen_access(%s,'prod','write')", (company_a,)
                    ).fetchone()[0]
                    assert not conn.execute(
                        "SELECT private.has_permission(%s,'document:delete')", (company_a,)
                    ).fetchone()[0]
                    try:
                        with conn.transaction():
                            conn.execute(
                                "SELECT public.cancel_work_order(%s,%s,'رفض بسبب غياب صلاحية الحذف')",
                                (company_a,cancel_permission_order["id"]),
                            )
                    except psycopg.Error as exc:
                        assert exc.sqlstate == "42501"
                    else:
                        raise AssertionError(
                            "Production writer without document:delete cancelled a work order"
                        )
                    conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                    conn.execute(
                        "SELECT public.cancel_work_order(%s,%s,'تنظيف اختبار الصلاحيات')",
                        (company_a,cancel_permission_order["id"]),
                    )
                    conn.execute(
                        "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                        (company_a,user_c,json.dumps(read_only_permissions)),
                    )

            # A report reader must never receive audit-log access. The audit
            # table is restricted to owner/admin even if a legacy permission row
            # explicitly contains audit:view.
            report_permissions = {
                **read_only_permissions,
                "reports": True,
                "selected": ["sale", "cust", "rep"],
                "screen_access": {"sale": "read", "cust": "read", "rep": "read"},
            }
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                conn.execute(
                    "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                    (company_a, user_c, json.dumps(report_permissions)),
                )

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                assert conn.execute(
                    "SELECT private.has_screen_access(%s,'rep','read')", (company_a,)
                ).fetchone()[0]
                assert conn.execute(
                    "SELECT private.has_permission(%s,'report:view')", (company_a,)
                ).fetchone()[0]
                assert not conn.execute(
                    "SELECT private.has_permission(%s,'audit:view')", (company_a,)
                ).fetchone()[0], "Report access must not grant audit-log access"

            with conn.transaction():
                conn.execute("RESET ROLE")
                membership_id = conn.execute(
                    """SELECT m.id FROM public.memberships m
                       JOIN public.profiles p ON p.id=m.user_id
                       WHERE m.company_id=%s AND p.auth_user_id=%s""",
                    (company_a, user_c),
                ).fetchone()[0]
                conn.execute(
                    """INSERT INTO public.audit_logs(
                         action,entity_type,entity_id,summary,payload,user_id,company_id,created_at
                       ) VALUES(
                         'ci.audit.policy.probe','test',1,'Audit policy probe','{}',%s,%s,now()
                       )""",
                    (profile_a, company_a),
                )
                conn.execute(
                    """INSERT INTO public.membership_permissions(
                         membership_id,company_id,permission,is_allowed
                       ) VALUES(%s,%s,'audit:view',TRUE)
                       ON CONFLICT(membership_id,permission)
                       DO UPDATE SET is_allowed=TRUE""",
                    (membership_id, company_a),
                )

            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                assert conn.execute(
                    "SELECT private.has_permission(%s,'audit:view')", (company_a,)
                ).fetchone()[0], "The policy probe requires a legacy audit:view grant"
                visible_audit_rows = conn.execute(
                    """SELECT count(*) FROM public.audit_logs
                       WHERE company_id=%s AND action='ci.audit.policy.probe'""",
                    (company_a,),
                ).fetchone()[0]
                assert visible_audit_rows == 0, (
                    "A non-admin report reader saw an audit row despite the restrictive policy"
                )

                read_only_invoice = dict(viewer_invoice_payload)
                read_only_invoice["idempotency_key"] = "screen-read-only-invoice-0001"
                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                            (company_a,json.dumps(read_only_invoice)),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected read-only invoice denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("A read-only sales screen created an invoice")

                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.create_contact(%s,%s::jsonb)",
                            (company_a,json.dumps({"kind":"customer","name":"Blocked by read-only permission"})),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected read-only contact denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("A read-only customer screen created a contact")

                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.create_account(%s,%s::jsonb)",
                            (company_a,json.dumps({"code":"1999","name":"Blocked account"})),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected account screen denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("A user without account write access created an account")

            # A sale writer with customer read access can create an invoice, but
            # cannot delete it until the separate delete capability is granted.
            write_permissions = {
                **read_only_permissions,
                "edit": True, "delete": False,
                "selected": ["sale", "cust", "edit"],
                "screen_access": {"sale": "write", "cust": "read"},
            }
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                conn.execute(
                    "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                    (company_a, user_c, json.dumps(write_permissions)),
                )
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                writable_invoice_payload = dict(viewer_invoice_payload)
                writable_invoice_payload["idempotency_key"] = "screen-write-sale-invoice-0001"
                created_screen_invoice = unpack_json(conn.execute(
                    "SELECT public.create_invoice_draft(%s,%s::jsonb)",
                    (company_a,json.dumps(writable_invoice_payload)),
                ).fetchone()[0])
                try:
                    with conn.transaction():
                        conn.execute(
                            "SELECT public.delete_invoice_draft(%s,%s)",
                            (company_a,created_screen_invoice["id"]),
                        )
                except psycopg.Error as exc:
                    assert exc.sqlstate == "42501", f"Expected separate delete denial, got {exc.sqlstate}"
                else:
                    raise AssertionError("Screen write permission implicitly granted document deletion")

            delete_permissions = {
                **write_permissions,
                "delete": True,
                "selected": ["sale", "cust", "edit", "del"],
            }
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
                conn.execute(
                    "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                    (company_a, user_c, json.dumps(delete_permissions)),
                )
            with conn.transaction():
                conn.execute("SET LOCAL ROLE authenticated")
                conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
                deleted_screen_invoice = unpack_json(conn.execute(
                    "SELECT public.delete_invoice_draft(%s,%s)",
                    (company_a,created_screen_invoice["id"]),
                ).fetchone()[0])
                assert deleted_screen_invoice["id"] == created_screen_invoice["id"]

        # A bank-only custom screen writer can create and reverse a cash
        # transfer without receiving manual journal-management permission.
        bank_permissions = {
            **read_only_permissions,
            "edit": False,
            "delete": True,
            "selected": ["bank", "del"],
            "screen_access": {"bank": "write"},
        }
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            conn.execute(
                "SELECT public.update_employee_permissions(%s,%s,%s::jsonb)",
                (company_a, user_c, json.dumps(bank_permissions)),
            )
        # The viewer role has no journal/account management fallback. Remove
        # any explicit grants left by earlier permission scenarios so this
        # fixture proves the bank-only path, not a hidden journal grant.
        with conn.transaction():
            conn.execute("RESET ROLE")
            conn.execute(
                """DELETE FROM public.membership_permissions mp
                   USING public.memberships m
                   WHERE mp.membership_id=m.id AND mp.company_id=m.company_id
                     AND m.company_id=%s AND m.user_id=%s
                     AND mp.permission IN ('account:manage','journal:manage')""",
                (company_a, profile_c),
            )
        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_c),))
            assert not conn.execute(
                "SELECT private.has_permission(%s,'journal:manage')", (company_a,)
            ).fetchone()[0], "The bank-only test user must not receive journal management"
            assert conn.execute(
                "SELECT private.has_screen_access(%s,'bank','write')", (company_a,)
            ).fetchone()[0], "The test user must have bank-screen write access"
            assert conn.execute(
                "SELECT private.has_permission(%s,'document:delete')", (company_a,)
            ).fetchone()[0], "Cash-transfer reversal must retain the separate delete permission"
            cash_accounts = [
                row[0] for row in conn.execute(
                    """SELECT id FROM public.accounts
                       WHERE company_id=%s AND is_active AND NOT is_group
                         AND private.is_cash_account(%s,id)
                       ORDER BY id LIMIT 2""",
                    (company_a, company_a),
                ).fetchall()
            ]
            assert len(cash_accounts) >= 2, "The test chart must contain two cash/bank accounts"
            try:
                with conn.transaction():
                    conn.execute(
                        "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s,%s)",
                        (
                            company_a,date.today(),"محاولة تحويل بنكي إلى حساب غير نقدي",
                            json.dumps([
                                {"account_id":cash_accounts[0],"debit":25,"credit":0},
                                {"account_id":capital_account,"debit":0,"credit":25},
                            ]),
                            "cash-transfer:reject-noncash-" + uuid.uuid4().hex,"BT-BANK-INVALID",
                        ),
                    )
            except psycopg.Error as exc:
                assert exc.sqlstate=="42501"
            else:
                raise AssertionError("Bank-only cash transfer accepted a non-cash account")
            cash_transfer_key = "cash-transfer:bank-only-" + uuid.uuid4().hex
            cash_transfer = unpack_json(conn.execute(
                "SELECT public.post_journal_entry(%s,%s,%s,%s::jsonb,%s,%s)",
                (
                    company_a, date.today(), "تحويل بنكي بصلاحية شاشة البنك",
                    json.dumps([
                        {"account_id": cash_accounts[0], "debit": 25, "credit": 0, "description": "تحويل"},
                        {"account_id": cash_accounts[1], "debit": 0, "credit": 25, "description": "تحويل"},
                    ]),
                    cash_transfer_key, "BT-BANK-ONLY",
                ),
            ).fetchone()[0])
            assert cash_transfer["id"] > 0
            assert conn.execute(
                "SELECT private.journal_entry_is_cash_only(%s,%s)",
                (company_a, cash_transfer["id"]),
            ).fetchone()[0]
            reversed_transfer = unpack_json(conn.execute(
                "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                (
                    company_a, cash_transfer["id"], date.today(),
                    "cash-transfer-reverse:bank-only-" + uuid.uuid4().hex,
                ),
            ).fetchone()[0])
            assert reversed_transfer["id"] > 0
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                assert conn.execute(
                    "SELECT private.journal_entry_is_cash_only(%s,%s)",
                    (company_a, reversed_transfer["id"]),
                ).fetchone()[0], "Cash-transfer reversal lost its cash-only classification"
            assert conn.execute(
                "SELECT reversed_by_entry_id IS NOT NULL FROM public.journal_entries WHERE id=%s AND company_id=%s",
                (cash_transfer["id"], company_a),
            ).fetchone()[0], "Bank-only reversal did not mark the original journal entry"
            bootstrap_payload = unpack_json(conn.execute(
                "SELECT public.factory_load_bootstrap(%s)", (company_a,)
            ).fetchone()[0])
            bootstrap_journal = {
                int(entry["id"]): entry for entry in bootstrap_payload.get("journal", [])
            }
            if not os.environ.get("MSFACTORY_RECOVERY_ONLY"):
                # These compact-bootstrap fields are added by the active
                # migration chain, not by the historical replay candidate.
                assert bootstrap_journal[cash_transfer["id"]]["is_cash_only"] is True
                assert bootstrap_journal[cash_transfer["id"]]["reversed_by_entry_id"] == reversed_transfer["id"]
                assert bootstrap_journal[reversed_transfer["id"]]["is_cash_only"] is True
                assert bootstrap_journal[reversed_transfer["id"]]["reverses_entry_id"] == cash_transfer["id"]

        print(f"Supabase migration/RLS/journal checks passed: {len(rls_rows)} RLS-protected tables")


if __name__ == "__main__":
    main()
