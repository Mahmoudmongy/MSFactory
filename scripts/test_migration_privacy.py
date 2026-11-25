"""Prevent customer contact PII and tenant-specific test data in SQL migrations."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION_ROOT = ROOT / "supabase"
EGYPTIAN_MOBILE = re.compile(r"(?<!\d)(?:\+?20|0)?1[0125]\d{8}(?!\d)")
TEST_ITEM_MASTER_SEED = re.compile(
    r"INSERT\s+INTO\s+public\.manager_import_item_master|\bjob_id\s*=\s*5\b|\bcompany_id\s*=\s*1\b",
    re.IGNORECASE,
)


def main() -> None:
    matches: list[str] = []
    for path in MIGRATION_ROOT.rglob("*.sql"):
        relative_parts = path.relative_to(MIGRATION_ROOT).parts
        is_migration_source = path.parent.name == "migrations" or any(
            part.startswith("migration-") for part in relative_parts[:-1]
        )
        if is_migration_source:
            text = path.read_text(encoding="utf-8", errors="replace")
            if EGYPTIAN_MOBILE.search(text) or (
                "manager_import_item_master" in text
                and TEST_ITEM_MASTER_SEED.search(text)
            ):
                matches.append(path.relative_to(ROOT).as_posix())
    if matches:
        raise SystemExit(
            "Possible Egyptian mobile numbers or tenant-specific Manager item seed data found in migration sources: "
            + ", ".join(sorted(matches))
        )
    print("Migration privacy check passed: no customer mobile numbers or tenant-specific item-master seed data found in SQL migrations.")


if __name__ == "__main__":
    main()
