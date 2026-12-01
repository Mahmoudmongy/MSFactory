#!/usr/bin/env python3
"""Download a private Manager.io source backup, decode it, and persist an editable archive.

This importer writes only manager_import_source_objects, manager_import_source_changes,
manager_import_source_object_versions (through its insert trigger), manager_import_source_files
metadata, and the import_jobs report. It never writes operational invoices, payments,
journal entries, stock, production, contacts, items, or account balances.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import simplejson as json
import os
import pathlib
import subprocess
import tempfile
import urllib.error
import urllib.parse
import urllib.request


class Supabase:
    def __init__(self, url: str, service_key: str):
        self.url = url.rstrip("/")
        self.key = service_key

    def request(self, method: str, path: str, body=None, headers=None, timeout=180):
        request_headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Accept": "application/json",
        }
        if body is not None:
            request_headers["Content-Type"] = "application/json"
        if headers:
            request_headers.update(headers)
        data = None if body is None else json.dumps(body, ensure_ascii=False, separators=(",", ":"), use_decimal=True).encode("utf-8")
        request = urllib.request.Request(self.url + path, data=data, headers=request_headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                content = response.read()
                return response.status, response.headers, content
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:1200]
            raise RuntimeError(f"Supabase request failed ({error.code}): {detail}") from None

    def get_json(self, path, headers=None):
        _, _, content = self.request("GET", path, headers=headers)
        return json.loads(content or b"[]", use_decimal=True)

    def post_rows(self, table: str, rows: list[dict], conflict: str, batch_size: int = 25):
        path = f"/rest/v1/{table}?on_conflict={urllib.parse.quote(conflict, safe=',')}"
        for start in range(0, len(rows), batch_size):
            batch = rows[start:start + batch_size]
            self.request(
                "POST",
                path,
                batch,
                headers={"Prefer": "resolution=ignore-duplicates,return=minimal"},
                timeout=180,
            )

    def patch(self, path, body):
        self.request("PATCH", path, body, headers={"Prefer": "return=minimal"})


def sha256_file(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def get_all(client: Supabase, path: str, page_size: int = 1000) -> list[dict]:
    result = []
    start = 0
    while True:
        separator = "&" if "?" in path else "?"
        _, _, content = client.request(
            "GET",
            f"{path}{separator}limit={page_size}&offset={start}",
            headers={"Prefer": "count=exact"},
        )
        batch = json.loads(content or b"[]", use_decimal=True)
        result.extend(batch)
        if len(batch) < page_size:
            return result
        start += page_size


def read_jsonl(path: pathlib.Path):
    with path.open("r", encoding="utf-8") as stream:
        for line in stream:
            if line.strip():
                yield json.loads(line, use_decimal=True)


def load_source_file(client: Supabase, company_id: int, job_id: int) -> dict:
    source_query = (
        "/rest/v1/manager_import_source_files?select=id,storage_path,sha256,byte_size,metadata"
        f"&company_id=eq.{company_id}&job_id=eq.{job_id}&file_role=eq.manager_database"
    )
    files = client.get_json(source_query)
    if len(files) != 1:
        raise RuntimeError(f"Expected exactly one Manager database source file for job {job_id}; found {len(files)}.")
    return files[0]


def archive_state(client: Supabase, company_id: int, job_id: int):
    source_file = load_source_file(client, company_id, job_id)
    expected_hash = str(source_file["sha256"]).strip()
    object_path = (
        "/rest/v1/manager_import_source_objects?select=source_object_key,source_file_sha256"
        f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
    )
    change_path = (
        "/rest/v1/manager_import_source_changes?select=source_change_key,source_file_sha256"
        f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
    )
    image_path = (
        "/rest/v1/manager_import_source_images?select=source_image_key,source_hash,source_file_sha256"
        f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
    )
    existing_objects = get_all(client, object_path)
    existing_changes = get_all(client, change_path)
    existing_images = get_all(client, image_path)
    for existing in existing_objects + existing_changes + existing_images:
        if str(existing.get("source_file_sha256", "")).strip() != expected_hash:
            raise RuntimeError(
                "This job already contains Manager source rows from a different file hash. "
                "Create a new import job rather than replacing its source archive."
            )
    metadata = source_file.get("metadata") or {}
    expected_objects = int(metadata.get("decoded_objects") or 0)
    expected_changes = int(metadata.get("decoded_changes") or 0)
    expected_images = metadata.get("images_total")
    images_complete = expected_images is not None and int(expected_images) == len(existing_images)
    complete = (
        metadata.get("semantic_decode") == "complete"
        and expected_objects == len(existing_objects)
        and expected_changes == len(existing_changes)
        and images_complete
        and (expected_objects > 0 or expected_changes > 0 or int(expected_images or 0) > 0)
    )
    return complete, source_file, existing_objects, existing_changes, existing_images


def set_github_output(name: str, value: str) -> None:
    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        with open(output_path, "a", encoding="utf-8") as output:
            output.write(f"{name}={value}\n")


def upload_archive(client: Supabase, company_id: int, job_id: int, decoder_dll: pathlib.Path):
    already_complete, source_file, existing_objects, existing_changes, existing_images = archive_state(client, company_id, job_id)
    if already_complete:
        print(json.dumps({
            "company_id": company_id,
            "job_id": job_id,
            "status": "already_complete",
            "objects": len(existing_objects),
            "changes": len(existing_changes),
        }, ensure_ascii=False, indent=2))
        return
    source_file_id = int(source_file["id"])
    expected_hash = str(source_file["sha256"]).strip()
    storage_path = str(source_file["storage_path"])

    with tempfile.TemporaryDirectory(prefix="msfactory-manager-source-") as temporary:
        work = pathlib.Path(temporary)
        manager_path = work / "source.manager"
        output_dir = work / "decoded"
        encoded_path = urllib.parse.quote(storage_path, safe="/")
        _, _, content = client.request(
            "GET",
            f"/storage/v1/object/manager-import-source/{encoded_path}",
            timeout=240,
        )
        manager_path.write_bytes(content)
        actual_hash = sha256_file(manager_path)
        if actual_hash != expected_hash:
            raise RuntimeError("Downloaded Manager database hash does not match the private source-file manifest.")
        if manager_path.stat().st_size != int(source_file["byte_size"]):
            raise RuntimeError("Downloaded Manager database size does not match the source-file manifest.")

        subprocess.run(
            ["dotnet", str(decoder_dll), "--input", str(manager_path), "--output-dir", str(output_dir)],
            check=True,
            timeout=600,
        )
        manifest = json.loads((output_dir / "manifest.json").read_text(encoding="utf-8"), use_decimal=True)
        if manifest["source_file_sha256"] != expected_hash:
            raise RuntimeError("Decoder output hash does not match the uploaded Manager database.")

        object_rows = []
        for row in read_jsonl(output_dir / "objects.jsonl"):
            object_rows.append({
                "company_id": company_id,
                "job_id": job_id,
                "source_file_id": source_file_id,
                "source_object_key": row["source_object_key"],
                "source_type_guid": row["source_type_guid"],
                "source_type": row["source_type"],
                "source_label": row.get("source_label") or "",
                "source_code": row.get("source_code") or "",
                "source_timestamp": int(row.get("source_timestamp") or 0),
                "source_hash": row["source_hash"],
                "source_file_sha256": expected_hash,
                "payload": row.get("payload") or {},
                "raw_payload_base64": row.get("raw_payload_base64") or "",
                "decode_status": row.get("decode_status") or "decode_error",
                "decode_error": row.get("decode_error"),
                "mapping_status": "unreviewed",
            })

        image_rows = list(read_jsonl(output_dir / "images.jsonl"))
        existing_image_hashes = {row["source_image_key"]: str(row["source_hash"]).strip() for row in existing_images}
        for row in image_rows:
            image_key = row["source_image_key"]
            existing_hash = existing_image_hashes.get(image_key)
            if existing_hash is not None:
                if existing_hash != str(row["content_sha256"]).strip():
                    raise RuntimeError("An existing Manager source image differs from the source file hash.")
                continue
            client.request(
                "POST",
                "/rest/v1/rpc/upsert_manager_import_source_image",
                {
                    "p_company_id": company_id,
                    "p_job_id": job_id,
                    "p_source_file_id": source_file_id,
                    "p_source_image_key": image_key,
                    "p_content_type": row.get("content_type") or "application/octet-stream",
                    "p_source_timestamp": int(row.get("source_timestamp") or 0),
                    "p_source_hash": row["content_sha256"],
                    "p_source_file_sha256": expected_hash,
                    "p_content_base64": row.get("content_base64") or "",
                },
                timeout=180,
            )

        change_rows = []
        for row in read_jsonl(output_dir / "changes.jsonl"):
            change_rows.append({
                "company_id": company_id,
                "job_id": job_id,
                "source_file_id": source_file_id,
                "source_change_key": row["source_change_key"],
                "source_object_key": row["source_object_key"],
                "source_commit_key": row["source_commit_key"],
                "source_user": row.get("source_user") or "",
                "source_timestamp": int(row.get("source_timestamp") or 0),
                "content_type_before": row.get("content_type_before"),
                "content_type_after": row.get("content_type_after"),
                "before_payload": row.get("before_payload"),
                "after_payload": row.get("after_payload"),
                "before_raw_payload_base64": row.get("before_raw_payload_base64") or "",
                "after_raw_payload_base64": row.get("after_raw_payload_base64") or "",
                "source_hash": row["source_hash"],
                "source_file_sha256": expected_hash,
                "decode_status": row.get("decode_status") or "partial",
                "decode_error": row.get("decode_error"),
            })

        object_path = (
            "/rest/v1/manager_import_source_objects?select=source_object_key,source_file_sha256"
            f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
        )
        change_path = (
            "/rest/v1/manager_import_source_changes?select=source_change_key,source_file_sha256"
            f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
        )
        existing_object_keys = {row["source_object_key"] for row in existing_objects}
        existing_change_keys = {row["source_change_key"] for row in existing_changes}
        missing_objects = [row for row in object_rows if row["source_object_key"] not in existing_object_keys]
        missing_changes = [row for row in change_rows if row["source_change_key"] not in existing_change_keys]
        if missing_objects:
            client.post_rows(
                "manager_import_source_objects",
                missing_objects,
                "company_id,job_id,source_object_key",
                batch_size=25,
            )
        if missing_changes:
            client.post_rows(
                "manager_import_source_changes",
                missing_changes,
                "company_id,job_id,source_change_key",
                batch_size=50,
            )

        final_objects = get_all(client, object_path)
        final_changes = get_all(client, change_path)
        final_image_path = (
            "/rest/v1/manager_import_source_images?select=source_image_key,source_hash,source_file_sha256"
            f"&company_id=eq.{company_id}&job_id=eq.{job_id}&order=id.asc"
        )
        final_images = get_all(client, final_image_path)
        final_object_keys = {row["source_object_key"] for row in final_objects}
        final_change_keys = {row["source_change_key"] for row in final_changes}
        final_image_hashes = {row["source_image_key"]: str(row["source_hash"]).strip() for row in final_images}
        expected_image_hashes = {row["source_image_key"]: row["content_sha256"] for row in image_rows}
        expected_object_keys = {row["source_object_key"] for row in object_rows}
        expected_change_keys = {row["source_change_key"] for row in change_rows}
        if final_object_keys != expected_object_keys:
            raise RuntimeError(
                f"Object archive key mismatch: expected {len(expected_object_keys)}, got {len(final_object_keys)}."
            )
        if final_change_keys != expected_change_keys:
            raise RuntimeError(
                f"Change history key mismatch: expected {len(expected_change_keys)}, got {len(final_change_keys)}."
            )
        if final_image_hashes != expected_image_hashes:
            raise RuntimeError(
                f"Image archive hash mismatch: expected {len(expected_image_hashes)}, got {len(final_image_hashes)}."
            )

        _, _, link_content = client.request(
            "POST",
            "/rest/v1/rpc/link_manager_import_source_objects_to_masters",
            {"p_company_id": company_id, "p_job_id": job_id},
            timeout=180,
        )
        master_links = json.loads(link_content or b"{}", use_decimal=True)

        metadata = dict(source_file.get("metadata") or {})
        metadata.update({
            "semantic_decode": "complete",
            "decoder": manifest.get("decoder"),
            "manager_server_source_commit": manifest.get("manager_server_source_commit"),
            "decoded_objects": len(object_rows),
            "decoded_changes": len(change_rows),
            "images_total": len(image_rows),
            "images_imported": len(final_images),
            "images_bytes_total": int(manifest.get("images_bytes_total") or 0),
            "images_storage": "postgres_bytea",
            "linked_master_records": master_links,
            "object_type_counts": manifest.get("object_type_counts", {}),
            "decode_errors": {
                "objects": manifest.get("objects_decode_errors", 0),
                "unknown_types": manifest.get("objects_unknown_type", 0),
                "changes_partial": manifest.get("changes_partial_or_failed", 0),
            },
            "source_file_sha256": expected_hash,
            "decoded_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        })
        client.patch(
            f"/rest/v1/manager_import_source_files?id=eq.{source_file_id}",
            {"parse_status": "staged", "metadata": metadata},
        )

        jobs_path = (
            "/rest/v1/import_jobs?select=report"
            f"&id=eq.{job_id}&company_id=eq.{company_id}"
        )
        jobs = client.get_json(jobs_path)
        if len(jobs) != 1:
            raise RuntimeError("Import job report could not be found after source archive upload.")
        report = dict(jobs[0].get("report") or {})
        report["manager_database_semantic_decode"] = "complete"
        source_report = dict(report.get("source") or {})
        source_report["manager_semantic_decode"] = "complete"
        report["source"] = source_report
        financial_report = dict(report.get("financial_import") or {})
        financial_report["manager_database_semantic_decode"] = "complete"
        report["financial_import"] = financial_report
        report["manager_source_archive"] = {
            "status": "complete",
            "source_file_id": source_file_id,
            "source_file_sha256": expected_hash,
            "objects": len(object_rows),
            "changes": len(change_rows),
            "object_type_counts": manifest.get("object_type_counts", {}),
            "objects_decoded": manifest.get("objects_decoded", 0),
            "objects_unknown_type": manifest.get("objects_unknown_type", 0),
            "objects_decode_errors": manifest.get("objects_decode_errors", 0),
            "changes_decoded": manifest.get("changes_decoded", 0),
            "changes_partial_or_failed": manifest.get("changes_partial_or_failed", 0),
            "images": len(final_images),
            "images_bytes_total": int(manifest.get("images_bytes_total") or 0),
            "images_storage": "postgres_bytea",
            "images_preserved_in_private_source_file": len(image_rows),
            "imported_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        }
        client.patch(
            f"/rest/v1/import_jobs?id=eq.{job_id}&company_id=eq.{company_id}",
            {"report": report, "updated_at": dt.datetime.now(dt.timezone.utc).isoformat()},
        )

        print(json.dumps({
            "company_id": company_id,
            "job_id": job_id,
            "source_file_sha256": expected_hash,
            "objects": len(final_objects),
            "changes": len(final_changes),
            "images": len(final_images),
            "images_bytes_total": int(manifest.get("images_bytes_total") or 0),
            "master_links": master_links,
            "object_types": manifest.get("object_type_counts", {}),
            "decode_errors": manifest.get("objects_decode_errors", 0),
            "unknown_types": manifest.get("objects_unknown_type", 0),
            "change_decode_warnings": manifest.get("changes_partial_or_failed", 0),
        }, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--company-id", type=int, required=True)
    parser.add_argument("--job-id", type=int, required=True)
    parser.add_argument("--decoder-dll", type=pathlib.Path)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()

    supabase_url = os.environ.get("SUPABASE_URL", "").strip()
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not supabase_url or not service_key:
        raise SystemExit("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured as workflow secrets.")
    if not supabase_url.startswith(("https://", "http://")):
        supabase_url = (
            "https://" + supabase_url
            if ".supabase.co" in supabase_url
            else f"https://{supabase_url}.supabase.co"
        )

    client = Supabase(supabase_url, service_key)
    complete, source_file, objects, changes, images = archive_state(client, args.company_id, args.job_id)
    if args.check_only:
        set_github_output("already_complete", "true" if complete else "false")
        print(json.dumps({
            "company_id": args.company_id,
            "job_id": args.job_id,
            "already_complete": complete,
            "objects": len(objects),
            "changes": len(changes),
            "images": len(images),
        }, ensure_ascii=False, indent=2))
        return
    if args.decoder_dll is None:
        raise SystemExit("--decoder-dll is required unless --check-only is used.")
    upload_archive(client, args.company_id, args.job_id, args.decoder_dll.resolve())


if __name__ == "__main__":
    main()
