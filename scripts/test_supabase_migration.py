"""Local PostgreSQL integration checks for Supabase migrations, Auth mapping and RLS."""
from __future__ import annotations

import json
import os
import uuid
from datetime import date
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict, make_conninfo

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))


def unpack_json(value):
    return json.loads(value) if isinstance(value, str) else value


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
    migration_sqls = [path.read_text(encoding="utf-8") for path in MIGRATIONS]
    assert migration_sqls, "No Supabase migrations were generated"

    with psycopg.connect(test_url) as conn:
        conn.execute("CREATE ROLE anon NOLOGIN")
        conn.execute("CREATE ROLE authenticated NOLOGIN")
        conn.execute("CREATE SCHEMA auth")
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
        for migration_sql in migration_sqls:
            conn.execute(migration_sql, prepare=False)
        conn.commit()

        user_a, user_b = uuid.uuid4(), uuid.uuid4()
        conn.execute(
            "INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES (%s,%s,%s::jsonb),(%s,%s,%s::jsonb)",
            (user_a, "owner-a@example.test", '{"full_name":"Owner A"}',
             user_b, "owner-b@example.test", '{"full_name":"Owner B"}'),
        )
        profile_a = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_a,)).fetchone()[0]
        profile_b = conn.execute("SELECT id FROM public.profiles WHERE auth_user_id=%s", (user_b,)).fetchone()[0]
        conn.commit()

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_a),))
            company_a = conn.execute("SELECT (public.create_company('مصنع ألف')).id").fetchone()[0]
            conn.execute("""
                INSERT INTO public.contacts
                  (name,kind,email,phone,address,tax_number,portal_user_id,credit_limit,payment_terms_days,is_active,company_id)
                VALUES ('عميل ألف','customer','','','', '',NULL,0,30,TRUE,%s)
            """, (company_a,))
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

            reversal = unpack_json(conn.execute(
                "SELECT public.reverse_journal_entry(%s,%s,%s,%s)",
                (company_a, first_entry["id"], date.today(), "journal-reversal-0001"),
            ).fetchone()[0])
            assert reversal["id"] != first_entry["id"]
            assert conn.execute(
                "SELECT reversed_by_entry_id FROM public.journal_entries WHERE id=%s",
                (first_entry["id"],),
            ).fetchone()[0] == reversal["id"]

        with conn.transaction():
            conn.execute("SET LOCAL ROLE authenticated")
            conn.execute("SELECT set_config('request.jwt.claim.sub', %s, true)", (str(user_b),))
            company_b = conn.execute("SELECT (public.create_company('مصنع باء')).id").fetchone()[0]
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

        with conn.transaction():
            conn.execute("SET LOCAL ROLE anon")
            try:
                conn.execute("SELECT * FROM public.profiles").fetchall()
            except psycopg.Error:
                pass
            else:
                raise AssertionError("Unauthenticated role read profiles")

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
        assert company_a != company_b
        print(f"Supabase migration/RLS/journal checks passed: {len(rls_rows)} RLS-protected tables")


if __name__ == "__main__":
    main()
