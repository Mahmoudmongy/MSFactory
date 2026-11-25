"""SSRF-resistant, read-only HTTP client for Manager.io's /api4 API.

Manager's documented API authenticates with a query parameter. The client keeps
that credential out of exceptions and application logs, disables redirects,
accepts HTTPS only in production, resolves and pins a globally routable address,
and bounds response size and request time.
"""
from __future__ import annotations

import http.client
import ipaddress
import json
import socket
import ssl
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any

from ..core.config import settings
from ..core.errors import ValidationError

DEFAULT_BASE_URL = "https://cloud.manager.io"
PAGE_SIZE = 200
REQUEST_TIMEOUT = 30
MAX_RESPONSE_BYTES = 10 * 1024 * 1024


class ManagerError(ValidationError):
    """The Manager side answered with an error, or could not be reached."""


class ManagerAuthError(ManagerError):
    """The key was rejected. Retrying will fail the same way for every entity."""


@dataclass(frozen=True)
class ManagerCredentials:
    base_url: str
    api_key: str
    business: str


def _resolve_endpoint(
    base_url: str, *, allow_private_urls: bool, allowed_hosts: set[str]
) -> tuple[str, str, int, str, str]:
    parsed = urllib.parse.urlsplit(base_url.strip())
    host = parsed.hostname
    if parsed.scheme != "https" and not (
        allow_private_urls and parsed.scheme == "http"
    ):
        raise ManagerError("رابط Manager يجب أن يستخدم HTTPS.")
    if not host or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ManagerError("رابط Manager غير صالح.")
    if "%" in host:
        raise ManagerError("اسم مضيف Manager غير صالح.")
    normalized_host = host.rstrip(".").lower()
    if not allow_private_urls and normalized_host not in allowed_hosts:
        raise ManagerError("اسم خادم Manager غير موجود في قائمة الخوادم المسموح بها.")

    try:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError:
        raise ManagerError("منفذ رابط Manager غير صالح.") from None
    if not 1 <= port <= 65535:
        raise ManagerError("منفذ رابط Manager غير صالح.")
    if parsed.scheme == "https" and port != 443:
        raise ManagerError("اتصال Manager الآمن يجب أن يستخدم المنفذ 443.")
    if parsed.scheme == "http" and not allow_private_urls:
        raise ManagerError("روابط HTTP غير مسموح بها.")

    path_parts = parsed.path.split("/")
    if any(part in (".", "..") for part in path_parts):
        raise ManagerError("مسار رابط Manager غير صالح.")

    try:
        resolved = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        addresses = list(dict.fromkeys(entry[4][0].split("%", 1)[0] for entry in resolved))
        parsed_addresses = [ipaddress.ip_address(address) for address in addresses]
    except (OSError, ValueError):
        raise ManagerError("تعذّر التحقق من عنوان خادم Manager.") from None
    if not parsed_addresses:
        raise ManagerError("تعذّر التحقق من عنوان خادم Manager.")

    # The test-only escape hatch accepts loopback addresses only. Production
    # rejects private, loopback, link-local, reserved and mixed DNS answers.
    if allow_private_urls and parsed.scheme == "http":
        safe = all(address.is_loopback for address in parsed_addresses)
    else:
        safe = all(address.is_global for address in parsed_addresses)
    if not safe:
        raise ManagerError("عنوان Manager يجب أن يشير إلى خادم عام مسموح به.")

    # Return the validated address itself; resolving a second time would reopen
    # a DNS-rebinding window between validation and the actual TCP connection.
    return parsed.scheme, host, port, parsed.path.rstrip("/"), parsed_addresses[0].compressed


class _PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host: str, pinned_ip: str, **kwargs):
        self._pinned_ip = pinned_ip
        super().__init__(host, **kwargs)

    def connect(self):
        self.sock = socket.create_connection(
            (self._pinned_ip, self.port), self.timeout, self.source_address
        )


class _PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host: str, pinned_ip: str, **kwargs):
        self._pinned_ip = pinned_ip
        super().__init__(host, **kwargs)

    def connect(self):
        sock = socket.create_connection(
            (self._pinned_ip, self.port), self.timeout, self.source_address
        )
        self.sock = self._context.wrap_socket(sock, server_hostname=self.host)


class _PinnedHTTPHandler(urllib.request.HTTPHandler):
    def __init__(self, pinned_ip: str):
        super().__init__()
        self._pinned_ip = pinned_ip

    def http_open(self, request):
        return self.do_open(
            lambda host, **kwargs: _PinnedHTTPConnection(host, self._pinned_ip, **kwargs),
            request,
        )


class _PinnedHTTPSHandler(urllib.request.HTTPSHandler):
    def __init__(self, pinned_ip: str):
        super().__init__(context=ssl.create_default_context())
        self._pinned_ip = pinned_ip

    def https_open(self, request):
        return self.do_open(
            lambda host, **kwargs: _PinnedHTTPSConnection(host, self._pinned_ip, **kwargs),
            request,
            context=self._context,
            check_hostname=self._check_hostname,
        )


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        return None


class ManagerClient:
    def __init__(
        self,
        credentials: ManagerCredentials,
        *,
        allow_private_urls: bool | None = None,
    ):
        self.credentials = credentials
        allow_private = (
            settings.manager_allow_private_urls
            if allow_private_urls is None
            else allow_private_urls
        )
        scheme, host, port, path, self._pinned_ip = _resolve_endpoint(
            credentials.base_url,
            allow_private_urls=allow_private,
            allowed_hosts=settings.manager_allowed_host_list,
        )
        host_part = f"[{host}]" if ":" in host else host
        port_part = "" if (scheme == "https" and port == 443) or (scheme == "http" and port == 80) else f":{port}"
        self._base_url = f"{scheme}://{host_part}{port_part}{path}"
        handlers: list[urllib.request.BaseHandler] = [
            urllib.request.ProxyHandler({}),
            _PinnedHTTPHandler(self._pinned_ip),
            _PinnedHTTPSHandler(self._pinned_ip),
            _NoRedirectHandler(),
        ]
        self._opener = urllib.request.build_opener(*handlers)

    def _get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        query = {"Key": self.credentials.api_key, "Business": self.credentials.business}
        query.update({key: value for key, value in (params or {}).items() if value is not None})
        url = f"{self._base_url}{path}?{urllib.parse.urlencode(query)}"
        request = urllib.request.Request(url, headers={"Accept": "application/json"})
        try:
            with self._opener.open(request, timeout=REQUEST_TIMEOUT) as response:
                raw = response.read(MAX_RESPONSE_BYTES + 1)
                if len(raw) > MAX_RESPONSE_BYTES:
                    raise ManagerError("استجابة Manager أكبر من الحد المسموح.")
                try:
                    return json.loads(raw.decode("utf-8"))
                except (UnicodeDecodeError, json.JSONDecodeError):
                    raise ManagerError("استجابة Manager ليست JSON صالحاً.") from None
        except urllib.error.HTTPError as error:
            if error.code in (401, 403):
                raise ManagerAuthError("رفض Manager الطلب: تحقق من مفتاح الـ API وصلاحياته.") from None
            if error.code == 404:
                raise ManagerError("لم يجد Manager هذا العنصر. تأكد من معرّف الشركة (Business).") from None
            # Do not return the response body or request URL: the API key is a
            # query parameter in Manager's protocol and must never enter logs.
            raise ManagerError(f"خطأ من Manager (HTTP {error.code}).") from None
        except (urllib.error.URLError, TimeoutError, OSError):
            raise ManagerError("تعذّر الاتصال بخادم Manager أو انتهت مهلة الاتصال.") from None

    def businesses(self) -> list[dict[str, Any]]:
        payload = self._get("/api4/business-batch", {"PageSize": PAGE_SIZE})
        return _items(payload)

    def customers(self) -> list[dict[str, Any]]:
        return self._batch("/api4/customer-batch")

    def suppliers(self) -> list[dict[str, Any]]:
        return self._batch("/api4/supplier-batch")

    def accounts(self) -> list[dict[str, Any]]:
        return self._batch("/api4/balance-sheet-account-batch")

    def profit_and_loss_accounts(self) -> list[dict[str, Any]]:
        return self._batch("/api4/profit-and-loss-statement-account-batch")

    def bank_and_cash_accounts(self) -> list[dict[str, Any]]:
        return self._batch("/api4/bank-or-cash-account-batch")

    def tax_codes(self) -> list[dict[str, Any]]:
        return self._batch("/api4/tax-code-batch")

    def inventory_items(self) -> list[dict[str, Any]]:
        return self._batch("/api4/inventory-item-batch")

    def non_inventory_items(self) -> list[dict[str, Any]]:
        return self._batch("/api4/non-inventory-item-batch")

    def sales_invoices(self) -> list[dict[str, Any]]:
        return self._batch("/api4/sales-invoice-batch")

    def purchase_invoices(self) -> list[dict[str, Any]]:
        return self._batch("/api4/purchase-invoice-batch")

    def receipts(self) -> list[dict[str, Any]]:
        return self._batch("/api4/receipt-batch")

    def payments(self) -> list[dict[str, Any]]:
        return self._batch("/api4/payment-batch")

    def _batch(self, path: str) -> list[dict[str, Any]]:
        collected: list[dict[str, Any]] = []
        skip = 0
        seen = 0
        while True:
            payload = self._get(path, {"Skip": skip, "PageSize": PAGE_SIZE})
            page = _items(payload)
            if not page:
                break
            collected.extend(page)
            skip += len(page)
            if len(page) < PAGE_SIZE:
                break
            if skip <= seen:
                break
            seen = skip
        return collected


def _items(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [_entry(row) for row in payload]
    if isinstance(payload, dict):
        rows = payload.get("items")
        if isinstance(rows, list):
            return [_entry(row) for row in rows]
        if "key" in payload or "item" in payload:
            return [_entry(payload)]
    return []


def _entry(row: Any) -> dict[str, Any]:
    if not isinstance(row, dict):
        return {"key": "", "item": {}}
    item = row.get("item") if isinstance(row.get("item"), dict) else row
    key = row.get("key") or item.get("key") or item.get("id") or ""
    return {"key": str(key), "item": item}
