"""Prevent customer telephone numbers from being committed in public SQL migrations."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION_ROOT = ROOT / "supabase"
EGYPTIAN_MOBILE = re.compile(r"(?<!\d)(?:\+?20|0)?1[0125]\d{8}(?!\d)")


def main() -> None:
    matches: list[str] = []
    for path in MIGRATION_ROOT.rglob("*.sql"):
        relative_parts = path.relative_to(MIGRATION_ROOT).parts
        is_migration_source = path.parent.name == "migrations" or any(
            part.startswith("migration-") for part in relative_parts[:-1]
        )
        if is_migration_source:
            text = path.read_text(encoding="utf-8", errors="replace")
            if EGYPTIAN_MOBILE.search(text):
                matches.append(path.relative_to(ROOT).as_posix())
    if matches:
        raise SystemExit(
            "Possible Egyptian mobile numbers found in public migration sources: "
            + ", ".join(sorted(matches))
        )
    print("Migration privacy check passed: no Egyptian mobile numbers found in SQL migrations.")


if __name__ == "__main__":
    main()
