"""Local Postgres integration checks for the Supabase migration and tenant RLS.

CI creates a disposable database with a minimal auth.users/auth.uid shim. This
validates the SQL on PostgreSQL 17 without touching the remote Supabase project.
"""
from __future__ import annotations

import os
import uuid
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict, make_conninfo

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "supabase" / "migrations" / "202611220001_supabase_auth_schema_rls.sql"


def main() -> None:
    base_url = os.environ["MSFACTORY_DATABASE_URL"].replace("postgresql+psycopg://", "postgresql://", 1)
    params = conninfo_to_dict(base_url)
    params["dbname"] = "postgres"
    admin_url = make_conninfo(**params)
    with psycopg.connect(admin_url, autocommit=True) as admin:
        admin.execute("DROP DATABASE IF EXISTS msfactory_supabase_test WITH (FORCE)")
        admin.execute("CREATE DATABASE msfactory_supabase_test")

    params["dbname"] = "msfactory_supabase_test"
    test_url = make_conninfo(**params)
    migration_sql = MIGRATION.read_text(encoding="utf-8")

    with psycopg.connect(test_url) as conn:
        conn.execute("CREATE ROLE anon NOLOGIN")
        conn.execute("CREATE ROLE authenticated NOLOGIN")
        conn.execute("CREATE SCHEMA auth")
        conn.execute(
            """
            CREATE TABLE auth.users (
              id uuid PRIMARY KEY,
              email text,
              raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
            )
            """
        )
        conn.execute(
            """
            CREATE FUNCTION auth.uid() RETURNS uuid
            LANGUAGE sql STABLE
            AS $$
              SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
            $$
            """
        )
        conn.execute(migration_sql, prepare=False)
        conn.commit()

        user_a, user_b = uuid.uuid4(), uuid.uuid4()
        conn.execute(
            "INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES (%s,%s,%s::jsonb),(%s,%s,%s::jsonb)",
            (
                user_a, "owner-a@example.test", '{"full_name":"Owner A"}',
                user_b, "owner-b@example.test", '{"full_name":"Owner B"}',
            ),
        )
        profile_a = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_a,)).fetchone()[0]
        profile_b = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_b,)).fetchone()[0]
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            company_a = conn.execute("SELECT (public.create_company('مصنع ألف')).id").fetchone()[0]
            conn.execute(
                """
                INSERT INTO public.contacts
                  (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
                VALUES ('عميل ألف','customer','','','', '',NULL,0,30,TRUE,%s)
                """,
                (company_a,),
            )

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            company_b = conn.execute("SELECT (public.create_company('مصنع باء')).id").fetchone()[0]
            visible = conn.execute(
                "SELECT count(*) FROM public.contacts WHERE company_id=%s", (company_a,)
            ).fetchone()[0]
            assert visible == 0, "A member of company B read company A contacts"
            own_memberships = conn.execute("SELECT count(*) FROM public.memberships WHERE user_id=%s", (profile_b,)).fetchone()[0]
            assert own_memberships == 1
            hidden_memberships = conn.execute("SELECT count(*) FROM public.memberships WHERE user_id=%s", (profile_a,)).fetchone()[0]
            assert hidden_memberships == 0, "A member can enumerate another company's membership"

            try:
                with conn.transaction():
                    conn.execute(
                        """
                        INSERT INTO public.contacts
                          (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
                        VALUES ('تزوير','customer','','','', '',NULL,0,30,TRUE,%s)
                        """,
                        (company_a,),
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Cross-company INSERT was not rejected")

            try:
                with conn.transaction():
                    conn.execute(
                        """
                        INSERT INTO public.invoices
                          (kind,number,contact_id,issue_date,status,notes,currency,subtotal,discount_total,tax_total,total,amount_paid,company_id)
                        VALUES ('sales','FORGED',1,CURRENT_DATE,'issued','','EGP',0,0,0,0,0,%s)
                        """,
                        (company_b,),
                    )
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Direct invoice writes must be blocked; only atomic RPCs may write invoices")

        with conn.transaction():
            conn.execute("SET LOCAL ROLE anon")
            try:
                conn.execute("SELECT * FROM public.profiles").fetchall()
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Unauthenticated role read profiles")

        # Verify every public table has RLS enabled and the custom credential tables are gone.
        rls_rows = conn.execute(
            """
            SELECT c.relname, c.relrowsecurity
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname='public' AND c.relkind='r'
            """
        ).fetchall()
        assert rls_rows and all(enabled for _, enabled in rls_rows), f"RLS missing: {rls_rows}"
        names = {name for name, _ in rls_rows}
        assert "profiles" in names and "users" not in names and "refresh_tokens" not in names
        columns = {
            row[0] for row in conn.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles'"
            )
        }
        assert "password_hash" not in columns
        assert "auth_user_id" in columns
        assert not conn.execute(
            "SELECT has_table_privilege('authenticated','public.invoices','INSERT')"
        ).fetchone()[0]
        assert company_a != company_b
        print(f"Supabase migration/RLS integration checks passed: {len(rls_rows)} RLS-protected tables")


if __name__ == "__main__":
    main()
