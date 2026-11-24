"""Render the Supabase baseline from the authoritative Alembic schema plus reviewed RLS template.

This is a one-way schema conversion helper. It intentionally removes the
application-owned password/session tables and maps the remaining integer user
foreign keys to the Supabase Auth profile surrogate key.
"""
from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / "supabase" / "templates" / "auth_rls.sql"
OUTPUT = ROOT / "supabase" / "migration-preview" / "202611220001_supabase_auth_schema_rls.sql"


def render_alembic_sql() -> str:
    env = os.environ.copy()
    env.setdefault(
        "MSFACTORY_DATABASE_URL",
        "postgresql+psycopg://schema_export:schema_export@127.0.0.1:5432/schema_export",
    )
    completed = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head", "--sql"],
        cwd=ROOT,
        env=env,
        check=True,
        capture_output=True,
        text=True,
    )
    return completed.stdout


def convert(source: str) -> str:
    sql = source.replace("BEGIN;\n", "").replace("\nCOMMIT;\n", "\n")
    sql = re.sub(r"CREATE TABLE alembic_version \(.*?\);\n\n", "", sql, flags=re.S)
    sql = re.sub(r"INSERT INTO alembic_version .*?;\n", "", sql)
    sql = re.sub(r"UPDATE alembic_version SET .*?;\n", "", sql)

    users = re.search(
        r"CREATE TABLE users \(.*?\);\n\nCREATE UNIQUE INDEX ix_users_email ON users \(email\);\n",
        sql,
        flags=re.S,
    )
    if not users:
        raise RuntimeError("Could not locate the authoritative Alembic users table")

    profile_table = """CREATE TABLE profiles (
    id SERIAL NOT NULL,
    auth_user_id UUID NOT NULL,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    CONSTRAINT pk_profiles PRIMARY KEY (id),
    CONSTRAINT uq_profiles_auth_user_id UNIQUE (auth_user_id),
    CONSTRAINT fk_profiles_auth_user_id_auth_users FOREIGN KEY(auth_user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX ix_profiles_email ON profiles (email);
"""
    sql = sql[: users.start()] + profile_table + sql[users.end() :]

    refresh_tokens = re.search(
        r"CREATE TABLE refresh_tokens \(.*?\);\n\nCREATE UNIQUE INDEX ix_refresh_tokens_jti ON refresh_tokens \(jti\);\n\nCREATE INDEX ix_refresh_tokens_user_id ON refresh_tokens \(user_id\);\n\n",
        sql,
        flags=re.S,
    )
    if not refresh_tokens:
        raise RuntimeError("Could not locate the obsolete custom refresh-token table")
    sql = sql[: refresh_tokens.start()] + sql[refresh_tokens.end() :]

    # Preserve integer surrogate references in all existing domain tables, but
    # point them to profiles, which are linked to auth.users by auth_user_id.
    sql = re.sub(r"REFERENCES users \(", "REFERENCES profiles (", sql)
    template = TEMPLATE.read_text(encoding="utf-8")
    return (
        "/* Generated from Alembic head; Supabase Auth owns identity and sessions. */\n"
        + sql.rstrip()
        + "\n\n"
        + template.strip()
        + "\n"
    )


def main() -> None:
    if OUTPUT.exists() and "PLACEHOLDER" not in OUTPUT.read_text(encoding="utf-8"):
        print("Supabase baseline already exists; Alembic conversion is a one-time bootstrap and will not overwrite it.")
        return
    rendered = convert(render_alembic_sql())
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(rendered, encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({len(rendered)} bytes)")


if __name__ == "__main__":
    main()
