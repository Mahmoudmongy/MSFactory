#!/usr/bin/env python3
"""Export a deterministic PostgreSQL schema manifest for MSFactory reconciliation."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from psycopg.rows import dict_row


QUERIES = {
    "columns": """
        SELECT table_schema, table_name, ordinal_position, column_name,
               data_type, udt_name, is_nullable, column_default,
               character_maximum_length, numeric_precision, numeric_scale
        FROM information_schema.columns
        WHERE table_schema IN ('public', 'private')
        ORDER BY table_schema, table_name, ordinal_position
    """,
    "constraints": """
        SELECT n.nspname AS schema_name, c.relname AS table_name,
               con.conname AS constraint_name, con.contype AS constraint_type,
               pg_get_constraintdef(con.oid, true) AS definition
        FROM pg_constraint con
        JOIN pg_class c ON c.oid = con.conrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname IN ('public', 'private')
        ORDER BY n.nspname, c.relname, con.conname
    """,
    "indexes": """
        SELECT schemaname AS schema_name, tablename AS table_name,
               indexname, indexdef
        FROM pg_indexes
        WHERE schemaname IN ('public', 'private')
        ORDER BY schemaname, tablename, indexname
    """,
    "views": """
        SELECT schemaname AS schema_name, viewname,
               definition
        FROM pg_views
        WHERE schemaname IN ('public', 'private')
        ORDER BY schemaname, viewname
    """,
    "functions": """
        SELECT n.nspname AS schema_name, p.proname AS function_name,
               pg_get_function_identity_arguments(p.oid) AS identity_arguments,
               pg_get_function_result(p.oid) AS return_type,
               l.lanname AS language, p.prosecdef AS security_definer,
               p.provolatile AS volatility, p.proconfig AS configuration,
               pg_get_functiondef(p.oid) AS definition
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        JOIN pg_language l ON l.oid = p.prolang
        WHERE n.nspname IN ('public', 'private')
          AND p.prokind IN ('f', 'p')
        ORDER BY n.nspname, p.proname,
                 pg_get_function_identity_arguments(p.oid)
    """,
    "policies": """
        SELECT schemaname AS schema_name, tablename, policyname,
               permissive, roles, cmd, qual, with_check
        FROM pg_policies
        WHERE schemaname IN ('public', 'private') OR (schemaname = 'storage' AND tablename = 'objects')
        ORDER BY schemaname, tablename, policyname
    """,
    "triggers": """
        SELECT n.nspname AS schema_name, c.relname AS table_name,
               t.tgname AS trigger_name,
               pg_get_triggerdef(t.oid, true) AS definition
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE NOT t.tgisinternal
          AND n.nspname IN ('public', 'private')
        ORDER BY n.nspname, c.relname, t.tgname
    """,
    "table_privileges": """
        SELECT tp.table_schema, tp.table_name,
               CASE WHEN tp.grantee = pg_get_userbyid(c.relowner)
                    THEN '<owner>' ELSE tp.grantee END AS grantee,
               tp.privilege_type, tp.is_grantable
        FROM information_schema.table_privileges tp
        JOIN pg_namespace n ON n.nspname = tp.table_schema
        JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = tp.table_name
        WHERE tp.table_schema IN ('public', 'private')
        ORDER BY tp.table_schema, tp.table_name, grantee, tp.privilege_type
    """,
    "column_privileges": """
        SELECT cp.table_schema, cp.table_name, cp.column_name,
               CASE WHEN cp.grantee = pg_get_userbyid(c.relowner)
                    THEN '<owner>' ELSE cp.grantee END AS grantee,
               cp.privilege_type, cp.is_grantable
        FROM information_schema.column_privileges cp
        JOIN pg_namespace n ON n.nspname = cp.table_schema
        JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = cp.table_name
        WHERE cp.table_schema IN ('public', 'private')
        ORDER BY cp.table_schema, cp.table_name, cp.column_name, grantee, cp.privilege_type
    """,
    "routine_privileges": """
        SELECT rp.routine_schema, rp.routine_name,
               CASE WHEN rp.grantee = owners.owner_role
                    THEN '<owner>' ELSE rp.grantee END AS grantee,
               rp.privilege_type, rp.is_grantable
        FROM information_schema.routine_privileges rp
        LEFT JOIN LATERAL (
            SELECT min(pg_get_userbyid(p.proowner)) AS owner_role
            FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = rp.routine_schema
              AND p.proname = rp.routine_name
              AND p.prokind IN ('f', 'p')
        ) owners ON TRUE
        WHERE rp.routine_schema IN ('public', 'private')
        ORDER BY rp.routine_schema, rp.routine_name, grantee, rp.privilege_type
    """,
    "sequences": """
        SELECT schemaname AS schema_name, sequencename AS sequence_name,
               data_type, start_value, min_value, max_value,
               increment_by, cycle, cache_size
        FROM pg_sequences
        WHERE schemaname IN ('public', 'private')
        ORDER BY schemaname, sequencename
    """,
}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="schema-manifest.json")
    args = parser.parse_args()

    database_url = os.environ.get("MSFACTORY_DATABASE_URL")
    if not database_url:
        raise SystemExit("MSFACTORY_DATABASE_URL is required")
    database_url = database_url.replace("postgresql+psycopg://", "postgresql://", 1)
    connection_params = conninfo_to_dict(database_url)
    # test_supabase_migration.py creates this isolated database for the
    # recovered-history replay. The default CI database contains the Alembic
    # application schema and is not the Supabase replay target.
    connection_params["dbname"] = "msfactory_supabase_test"
    replay_database_url = make_conninfo(**connection_params)

    with psycopg.connect(replay_database_url, row_factory=dict_row) as conn:
        manifest = {
            "format": 1,
            "schemas": ["public", "private"],
            "objects": {
                name: conn.execute(sql).fetchall()
                for name, sql in QUERIES.items()
            },
        }

    output = Path(args.output)
    output.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, default=str) + "\n",
        encoding="utf-8",
    )
    counts = {name: len(rows) for name, rows in manifest["objects"].items()}
    print(f"Exported schema manifest to {output}: {counts}")


if __name__ == "__main__":
    main()
