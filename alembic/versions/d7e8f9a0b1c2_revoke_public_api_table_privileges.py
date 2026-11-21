"""Revoke non-DML table privileges from public API roles.

Revision ID: d7e8f9a0b1c2
Revises: c4d5e6f7a8b9
"""
from typing import Sequence, Union

from alembic import op

revision: str = "d7e8f9a0b1c2"
down_revision: Union[str, Sequence[str], None] = "c4d5e6f7a8b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Existing public tables were granted TRUNCATE, REFERENCES, TRIGGER and
    # (on PostgreSQL 17) MAINTAIN to anon/authenticated. These roles have no
    # application DML grants and the browser never talks to the Data API.
    # Remove the unnecessary privileges and prevent the postgres migration
    # owner from granting them to future tables by default.
    op.execute("""
    DO $$
    DECLARE role_name text;
    migration_owner text := current_user;
    BEGIN
      FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
          EXECUTE format(
            'REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM %I',
            migration_owner, role_name
          );
          EXECUTE format(
            'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public '
            'REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM %I',
            migration_owner, role_name
          );
          IF current_setting('server_version_num')::integer >= 170000 THEN
            EXECUTE format(
              'REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM %I',
              role_name
            );
            EXECUTE format(
              'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public '
              'REVOKE MAINTAIN ON TABLES FROM %I',
              role_name
            );
          END IF;
        END IF;
      END LOOP;
    END $$;
    """)


def downgrade() -> None:
    # This restores the pre-migration ACL exactly. It is only for an intentional
    # rollback of this ACL migration; the application does not require these
    # privileges and a normal application rollback should not run it.
    op.execute("""
    DO $$
    DECLARE role_name text;
    BEGIN
      FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
          EXECUTE format(
            'GRANT TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public TO %I',
            migration_owner, role_name
          );
          EXECUTE format(
            'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public '
            'GRANT TRUNCATE, REFERENCES, TRIGGER ON TABLES TO %I',
            migration_owner, role_name
          );
          IF current_setting('server_version_num')::integer >= 170000 THEN
            EXECUTE format(
              'GRANT MAINTAIN ON ALL TABLES IN SCHEMA public TO %I',
              role_name
            );
            EXECUTE format(
              'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public '
              'GRANT MAINTAIN ON TABLES TO %I',
              role_name
            );
          END IF;
        END IF;
      END LOOP;
    END $$;
    """)
