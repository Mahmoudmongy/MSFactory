"""Read-only inspection of a local Manager.io .manager SQLite backup.

This module intentionally does not mutate the uploaded database or import records.
Manager stores domain objects as protobuf payloads; until a type schema is known,
we inventory those payloads and use the companion transaction workbook to build
an auditable account-matching preview rather than guessing at field meanings.
"""
from __future__ import annotations

from collections import Counter
from io import BytesIO
import os
import re
import sqlite3
import tempfile
from typing import Any

from openpyxl import load_workbook

MAX_MANAGER_BYTES = 100 * 1024 * 1024
MAX_WORKBOOK_BYTES = 25 * 1024 * 1024
REQUIRED_MANAGER_TABLES = {"Objects", "Changes"}


class ManagerFileError(ValueError):
    pass


def _normalise_label(value: Any) -> str:
    text = str(value or "").strip().casefold()
    text = (text.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")
            .replace("ى", "ي").replace("ة", "ه"))
    return re.sub(r"[\W_]+", "", text, flags=re.UNICODE)


def _read_workbook(data: bytes) -> dict[str, Any]:
    if not data:
        return {"provided": False, "transaction_counts": {}, "account_names": []}
    if len(data) > MAX_WORKBOOK_BYTES:
        raise ManagerFileError("ملف Excel أكبر من الحد المسموح (25 ميجابايت).")
    try:
        workbook = load_workbook(BytesIO(data), read_only=True, data_only=True)
    except Exception as exc:
        raise ManagerFileError("تعذر قراءة ملف Excel المرفق.") from exc
    try:
        if not workbook.worksheets:
            raise ManagerFileError("ملف Excel لا يحتوي على أوراق عمل.")
        sheet = workbook.worksheets[0]
        rows = sheet.iter_rows(values_only=True)
        headers = next(rows, None)
        if not headers:
            raise ManagerFileError("ورقة Excel الأولى فارغة.")
        positions = {str(value).strip(): index for index, value in enumerate(headers) if value is not None}
        operation_col = positions.get("العملية")
        account_columns = [positions[name] for name in ("الحساب", "حساب قائمة مركز مالي", "حساب قائمة دخل") if name in positions]
        if operation_col is None:
            raise ManagerFileError("لم أجد عمود «العملية» في ملف Excel.")
        operations: Counter[str] = Counter()
        accounts: set[str] = set()
        transaction_refs: set[tuple[str, str]] = set()
        for row in rows:
            if not row:
                continue
            operation = str(row[operation_col] or "").strip()
            if operation:
                operations[operation] += 1
                ref_col = positions.get("المرجع")
                if ref_col is not None and row[ref_col] is not None:
                    transaction_refs.add((operation, str(row[ref_col]).strip()))
            for index in account_columns:
                label = str(row[index] or "").strip()
                if label:
                    accounts.add(label)
        return {
            "provided": True,
            "sheet": sheet.title,
            "row_count": sum(operations.values()),
            "operation_line_counts": dict(sorted(operations.items())),
            "transaction_count": len(transaction_refs),
            "account_names": sorted(accounts),
        }
    finally:
        workbook.close()



def _read_varint(data: bytes, offset: int) -> tuple[int, int]:
    value = 0
    shift = 0
    while offset < len(data) and shift <= 70:
        byte = data[offset]
        offset += 1
        value |= (byte & 0x7F) << shift
        if byte < 0x80:
            return value, offset
        shift += 7
    raise ValueError("invalid protobuf varint")


def _wire_fields(data: bytes) -> list[tuple[int, int, Any]]:
    """Decode protobuf wire framing without pretending unknown fields are typed."""
    result = []
    offset = 0
    while offset < len(data):
        tag, offset = _read_varint(data, offset)
        number, wire = tag >> 3, tag & 7
        if number <= 0:
            raise ValueError("invalid protobuf field number")
        if wire == 0:
            value, offset = _read_varint(data, offset)
        elif wire == 1:
            value = data[offset:offset + 8]
            if len(value) != 8:
                raise ValueError("truncated fixed64")
            offset += 8
        elif wire == 2:
            length, offset = _read_varint(data, offset)
            if length > len(data) - offset:
                raise ValueError("truncated length-delimited field")
            value = data[offset:offset + length]
            offset += length
        elif wire == 5:
            value = data[offset:offset + 4]
            if len(value) != 4:
                raise ValueError("truncated fixed32")
            offset += 4
        else:
            raise ValueError("unsupported protobuf wire type")
        result.append((number, wire, value))
    return result


def _schema_hints(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Summarise field numbers and safe text clues across the most common types."""
    summaries = []
    type_rows = connection.execute(
        'SELECT ContentType, COUNT(*) AS n FROM "Objects" GROUP BY ContentType ORDER BY n DESC LIMIT 35'
    ).fetchall()
    for type_row in type_rows:
        content_type = str(type_row["ContentType"] or "غير محدد")
        fields: dict[str, dict[str, Any]] = {}
        samples = connection.execute(
            'SELECT Content FROM "Objects" WHERE ContentType=? LIMIT 12', (content_type,)
        ).fetchall()
        for sample in samples:
            try:
                decoded = _wire_fields(bytes(sample["Content"] or b""))
            except ValueError:
                continue
            for number, wire, value in decoded:
                key = str(number)
                field = fields.setdefault(key, {"wire_types": set(), "count": 0, "text_samples": []})
                field["wire_types"].add(wire)
                field["count"] += 1
                if wire == 2 and value:
                    try:
                        text = value.decode("utf-8").strip()
                    except UnicodeDecodeError:
                        continue
                    if (
                        text and len(text) <= 160 and all(ch.isprintable() for ch in text)
                        and not re.search(r"\$2[aby]\$|\$argon2|password|secret|bearer|access.?token", text, re.I)
                    ):
                        if text not in field["text_samples"] and len(field["text_samples"]) < 2:
                            field["text_samples"].append(text)
        summaries.append({
            "content_type": content_type,
            "record_count": int(type_row["n"]),
            "fields": [
                {"number": int(number), "wire_types": sorted(values["wire_types"]),
                 "observed_in_samples": values["count"], "text_samples": values["text_samples"]}
                for number, values in sorted(fields.items(), key=lambda item: int(item[0]))
            ],
        })
    return summaries

def inspect_manager_backup(manager_data: bytes, workbook_data: bytes = b"") -> dict[str, Any]:
    """Validate and inventory a Manager backup without writing to its contents."""
    if not manager_data or len(manager_data) > MAX_MANAGER_BYTES:
        raise ManagerFileError("ملف Manager فارغ أو أكبر من الحد المسموح (100 ميجابايت).")
    if not manager_data.startswith(b"SQLite format 3\x00"):
        raise ManagerFileError("الملف ليس قاعدة SQLite بصيغة Manager .manager معروفة.")
    path = ""
    try:
        with tempfile.NamedTemporaryFile(prefix="msfactory-manager-", suffix=".manager", delete=False) as temp:
            temp.write(manager_data)
            path = temp.name
        connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        connection.row_factory = sqlite3.Row
        try:
            integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
            if integrity != "ok":
                raise ManagerFileError("فشل فحص سلامة قاعدة Manager: " + str(integrity)[:200])
            tables = {
                row["name"] for row in connection.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
                )
            }
            if not REQUIRED_MANAGER_TABLES.issubset(tables):
                raise ManagerFileError("قاعدة البيانات لا تحتوي على جداول Manager الأساسية Objects وChanges.")
            object_columns = {row["name"] for row in connection.execute('PRAGMA table_info("Objects")')}
            if not {"Key", "ContentType", "Content"}.issubset(object_columns):
                raise ManagerFileError("تركيب جدول Objects غير متوافق مع نسخة Manager المدعومة.")
            type_counts = {
                str(row["ContentType"] or "غير محدد"): int(row["n"])
                for row in connection.execute(
                    'SELECT ContentType, COUNT(*) AS n FROM "Objects" GROUP BY ContentType ORDER BY n DESC'
                )
            }
            object_count = int(connection.execute('SELECT COUNT(*) FROM "Objects"').fetchone()[0])
            change_count = int(connection.execute('SELECT COUNT(*) FROM "Changes"').fetchone()[0])
            image_count = int(connection.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='Images'"
            ).fetchone()[0])
            if image_count:
                image_count = int(connection.execute('SELECT COUNT(*) FROM "Images"').fetchone()[0])
            blob_count = 0
            if "Blobs" in tables:
                blob_count += int(connection.execute('SELECT COUNT(*) FROM "Blobs"').fetchone()[0])
            if "Blobs2" in tables:
                blob_count += int(connection.execute('SELECT COUNT(*) FROM "Blobs2"').fetchone()[0])
            source_info = {
                "integrity": integrity,
                "tables": sorted(tables),
                "objects": object_count,
                "changes": change_count,
                "images": image_count,
                "blobs": blob_count,
                "content_type_counts": type_counts,
                "protobuf_schema_hints": _schema_hints(connection),
            }
        finally:
            connection.close()
    except ManagerFileError:
        raise
    except sqlite3.DatabaseError as exc:
        raise ManagerFileError("تعذر فتح قاعدة Manager أو قراءة جداولها.") from exc
    finally:
        if path and os.path.exists(path):
            os.unlink(path)

    workbook_info = _read_workbook(workbook_data)
    return {
        "source": source_info,
        "workbook": workbook_info,
        "imported": False,
        "message": "تم فحص الملفات للقراءة فقط. لم يتم إنشاء أو تعديل أي سجل في MSFactory.",
    }


def match_seeded_accounts(source_names: list[str], seeded_accounts: list[Any]) -> dict[str, Any]:
    """Suggest reuse of existing accounts by exact normalized Arabic/Latin name."""
    index: dict[str, list[Any]] = {}
    for account in seeded_accounts:
        for candidate in (getattr(account, "name", ""), getattr(account, "name_ar", "")):
            key = _normalise_label(candidate)
            if key:
                index.setdefault(key, []).append(account)
    matches = []
    unmatched = []
    for name in source_names:
        candidates = index.get(_normalise_label(name), [])
        unique = {int(row.id): row for row in candidates if getattr(row, "id", None) is not None}
        if len(unique) == 1:
            account = next(iter(unique.values()))
            matches.append({"source_name": name, "account_id": account.id, "account_code": account.code,
                            "account_name": account.name_ar or account.name, "match": "exact"})
        elif len(unique) > 1:
            matches.append({"source_name": name, "match": "ambiguous", "candidates": [
                {"id": row.id, "code": row.code, "name": row.name_ar or row.name} for row in unique.values()
            ]})
        else:
            unmatched.append(name)
    return {"matches": matches, "unmatched": unmatched,
            "matched_count": sum(row["match"] == "exact" for row in matches),
            "ambiguous_count": sum(row["match"] == "ambiguous" for row in matches)}
