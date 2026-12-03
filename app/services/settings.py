"""Company settings and tax codes.

Tax rules live in rows, not code, so a company can follow Egypt's 14% VAT or
any other country's rules without a deployment. Settings are plain key/value
pairs the UI edits directly.
"""
from __future__ import annotations

from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.errors import NotFoundError, ValidationError
from ..db.models import TaxCode
from ..repositories.core import AuditRepository, SettingRepository

TAX_KINDS = ("vat", "withholding", "other")

# A data URL for a downscaled logo. The UI keeps images small, but a client
# could still post something huge, and every settings read would carry it.
LOGO_MAX_CHARS = 400_000
LOGO_PREFIXES = ("data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,")


def _check_logo(value: str) -> None:
    text = str(value or "")
    if not text:
        return
    if not text.startswith(LOGO_PREFIXES):
        raise ValidationError("شعار الشركة يجب أن يكون صورة PNG أو JPEG أو WebP")
    if len(text) > LOGO_MAX_CHARS:
        raise ValidationError("حجم شعار الشركة أكبر من الحد المسموح")

# Settings the UI may write. Anything else is rejected so a typo cannot silently
# create a dead key that nothing reads.
EDITABLE_SETTINGS = {
    "company_name",
    "currency",
    "vat_rate",
    "fiscal_year_start",
    "invoice_terms_days",
    "invoice_footer",
    "tax_number",
    "address",
    "phone",
    "costing_method",  # fifo | weighted_average
    "app_name",
    "vat_enabled",
    "report_period_from",  # company-wide accounting/reporting period; blank means open start
    "report_period_to",
    "logo",  # base64 data URL; the UI downscales before sending
}


class SettingsService:
    def __init__(self, db: Session, company_id: int, user_id: int | None = None):
        self.db = db
        self.company_id = company_id
        self.user_id = user_id
        self.settings = SettingRepository(db, company_id)
        self.audit = AuditRepository(db, company_id)

    def tax_codes(self) -> list[TaxCode]:
        return list(
            self.db.scalars(
                select(TaxCode).where(TaxCode.company_id == self.company_id).order_by(TaxCode.id)
            )
        )

    def overview(self) -> dict:
        return {"settings": self.settings.all(), "tax_codes": self.tax_codes()}

    def update_settings(self, values: dict[str, str]) -> dict[str, str]:
        unknown = set(values) - EDITABLE_SETTINGS
        if unknown:
            raise ValidationError(f"Unknown setting(s): {', '.join(sorted(unknown))}")
        if "costing_method" in values:
            from ..services.inventory import COSTING_METHODS

            if values["costing_method"] not in COSTING_METHODS:
                raise ValidationError(
                    f"طريقة التكلفة يجب أن تكون إحدى: {', '.join(COSTING_METHODS)}"
                )
        if {"report_period_from", "report_period_to"} & set(values):
            current = self.settings.all()
            start = str(values.get("report_period_from", current.get("report_period_from", "")) or "").strip()
            end = str(values.get("report_period_to", current.get("report_period_to", "")) or "").strip()
            if not end:
                raise ValidationError("تاريخ نهاية الفترة المالية مطلوب")
            for label, raw, optional in (("بداية", start, True), ("نهاية", end, False)):
                if not raw and optional:
                    continue
                try:
                    parsed = date.fromisoformat(raw)
                except ValueError as exc:
                    raise ValidationError(f"تاريخ {label} الفترة يجب أن يكون بصيغة YYYY-MM-DD") from exc
                if parsed.isoformat() != raw:
                    raise ValidationError(f"تاريخ {label} الفترة يجب أن يكون بصيغة YYYY-MM-DD")
            if start and start > end:
                raise ValidationError("تاريخ بداية الفترة لا يجوز أن يتجاوز تاريخ نهايتها")
        for key, value in values.items():
            if key == "logo":
                _check_logo(value)
            self.settings.set(key, str(value))
        self.audit.record(
            action="settings.update",
            entity_type="company",
            entity_id=self.company_id,
            user_id=self.user_id,
            summary=f"تعديل الإعدادات: {', '.join(sorted(values))}",
        )
        return self.settings.all()

    def create_tax_code(
        self,
        *,
        name: str,
        name_ar: str = "",
        rate: Decimal = Decimal("0"),
        kind: str = "vat",
        account_id: int | None = None,
        is_active: bool = True,
    ) -> TaxCode:
        if kind not in TAX_KINDS:
            raise ValidationError(f"Tax kind must be one of: {', '.join(TAX_KINDS)}")
        if rate < 0:
            raise ValidationError("Tax rate cannot be negative")
        code = TaxCode(
            company_id=self.company_id,
            name=name,
            name_ar=name_ar,
            rate=rate,
            kind=kind,
            account_id=account_id,
            is_active=is_active,
        )
        self.db.add(code)
        self.db.flush()
        self.audit.record(
            action="tax_code.create",
            entity_type="tax_code",
            entity_id=code.id,
            user_id=self.user_id,
            summary=f"إضافة كود ضريبة {name} بنسبة {rate}%",
        )
        return code

    def update_tax_code(self, code_id: int, values: dict) -> TaxCode:
        code = self.db.scalar(
            select(TaxCode).where(TaxCode.id == code_id, TaxCode.company_id == self.company_id)
        )
        if code is None:
            raise NotFoundError("Tax code not found")
        if "kind" in values and values["kind"] not in TAX_KINDS:
            raise ValidationError(f"Tax kind must be one of: {', '.join(TAX_KINDS)}")
        if values.get("rate") is not None and values["rate"] < 0:
            raise ValidationError("Tax rate cannot be negative")
        for key, value in values.items():
            setattr(code, key, value)
        self.db.flush()
        return code

    def delete_tax_code(self, code_id: int) -> None:
        code = self.db.scalar(
            select(TaxCode).where(TaxCode.id == code_id, TaxCode.company_id == self.company_id)
        )
        if code is None:
            raise NotFoundError("Tax code not found")
        # Retire rather than delete: issued invoices keep their historical rate.
        code.is_active = False
        self.db.flush()
