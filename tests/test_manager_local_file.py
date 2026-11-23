from __future__ import annotations

import sqlite3
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace

from openpyxl import Workbook

from app.services.manager_local_file import (
    ManagerFileError,
    inspect_manager_backup,
    match_seeded_accounts,
)


def manager_backup(tmp_path: Path) -> bytes:
    source = sqlite3.connect(":memory:")
    source.executescript("""
        CREATE TABLE Objects (Key TEXT PRIMARY KEY, ContentType TEXT, Content BLOB, Timestamp INTEGER);
        CREATE TABLE Changes (Key TEXT PRIMARY KEY, "Commit" TEXT, Object TEXT, User TEXT, Timestamp INTEGER);
        CREATE TABLE Images (Key TEXT PRIMARY KEY, ContentType TEXT, Content BLOB, Timestamp INTEGER);
        CREATE TABLE Blobs (Key TEXT PRIMARY KEY, Content BLOB, Name TEXT, ContentType TEXT);
        INSERT INTO Objects VALUES ('object-1', 'type-account', X'0A00', 1);
        INSERT INTO Objects VALUES ('object-2', 'type-contact', X'0A00', 2);
        INSERT INTO Changes VALUES ('change-1', 'commit-1', 'object-1', 'owner', 3);
    """)
    path = tmp_path / "source.manager"
    target = sqlite3.connect(path)
    source.backup(target)
    target.close()
    source.close()
    return path.read_bytes()


def workbook_bytes() -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.append(["التاريخ", "العملية", "المرجع", "الحساب", "حساب قائمة مركز مالي", "حساب قائمة دخل"])
    sheet.append(["2026-01-01", "سند قبض", 1, "النقد و ما في حكمه", "النقد و ما في حكمه", None])
    sheet.append(["2026-01-02", "فاتورة مبيعات", 2, "العملاء", "العملاء", "المبيعات"])
    output = BytesIO()
    workbook.save(output)
    return output.getvalue()


def test_inspects_manager_sqlite_and_workbook_without_importing(tmp_path):
    report = inspect_manager_backup(manager_backup(tmp_path), workbook_bytes())
    assert report["source"]["integrity"] == "ok"
    assert report["source"]["objects"] == 2
    assert report["source"]["changes"] == 1
    assert report["workbook"]["row_count"] == 2
    assert report["workbook"]["transaction_count"] == 2
    preview = report["transaction_preview"]
    assert preview["transaction_count"] == 2
    assert preview["line_count"] == 2
    assert preview["transactions"][0]["reference"] in {"1", "2"}
    assert preview["transactions"][0]["line_count"] == 1
    assert report["imported"] is False


def test_rejects_non_sqlite_file():
    try:
        inspect_manager_backup(b"not a database")
    except ManagerFileError as error:
        assert ".manager" in str(error)
    else:
        raise AssertionError("Expected invalid Manager file to be rejected")


def test_account_matching_reuses_seeded_accounts_and_reports_unmatched():
    seeded = [
        SimpleNamespace(id=1, code="1010", name="Cash and cash equivalents", name_ar="النقد و ما في حكمه"),
        SimpleNamespace(id=2, code="1100", name="Customers", name_ar="العملاء"),
    ]
    result = match_seeded_accounts(["النقد وما في حكمه", "العملاء", "مصروف جديد"], seeded)
    assert result["matched_count"] == 2
    assert {row["account_id"] for row in result["matches"]} == {1, 2}
    assert result["unmatched"] == ["مصروف جديد"]
