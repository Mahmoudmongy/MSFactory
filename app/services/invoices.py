"""Invoice service: create, issue and void sales/purchase invoices.

An invoice becomes an accounting fact when issued: at that moment a balanced
journal entry is posted and linked back to the document. Voiding preserves
history through a reversal; a safe edit atomically replaces only the invoice's
own effects and retains an audit snapshot.

When a line names a stocked item the invoice also moves stock:

* a sales line issues the goods and books cost of sale, so the margin on that
  line is real rather than assumed;
* a purchase line receives the goods and opens a FIFO layer at the price paid.

The cost is frozen onto the line at that moment. That is what makes a past
profit stable: repricing a purchase later can never rewrite an earlier sale.
"""
from __future__ import annotations

import json
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..core.errors import ConflictError, ImmutableRecordError, ValidationError
from ..db.base import utcnow
from ..db.models import (
    AP_CONTROL_CODE,
    AR_CONTROL_CODE,
    COGS_CODE,
    INVENTORY_CODE,
    RETURN_KINDS,
    SALES_CODE,
    VAT_PAYABLE_CODE,
    ImportMapping,
    Invoice,
    InvoiceLine,
    JournalEntry,
    PaymentAllocation,
    StockConsumption,
    StockLayer,
    StockMovement,
)
from ..domain.money import EntryLine, compute_line, summarize, to_money
from ..repositories.core import AccountRepository, AuditRepository, ContactRepository, SequenceRepository
from ..repositories.documents import InvoiceRepository
from .accounting import AccountingService
from .inventory import MANUFACTURED_RESTOCK_SOURCE, InventoryService

ZERO = Decimal("0.00")

# Invoice kinds and payment directions are stored in English; the audit trail
# is read by Arabic speakers, so it shows the Arabic word.
KIND_AR = {
    "sales": "فاتورة بيع",
    "purchase": "فاتورة شراء",
    "sales_return": "مرتجع بيع",
    "purchase_return": "مرتجع شراء",
}


class InvoiceService:
    def __init__(self, db: Session, company_id: int, user_id: int | None = None):
        self.db = db
        self.company_id = company_id
        self.user_id = user_id
        self.invoices = InvoiceRepository(db, company_id)
        self.accounts = AccountRepository(db, company_id)
        self.contacts = ContactRepository(db, company_id)
        self.sequences = SequenceRepository(db, company_id)
        self.audit = AuditRepository(db, company_id)
        self.accounting = AccountingService(db, company_id, user_id)
        self.inventory = InventoryService(db, company_id, user_id)

    def list(
        self,
        kind: str | None = None,
        contact_id: int | None = None,
        start: date | None = None,
        end: date | None = None,
    ) -> list[Invoice]:
        return self.invoices.list(kind=kind, contact_id=contact_id, start=start, end=end)

    def returns_of(self, invoice_id: int) -> list[Invoice]:
        return self.invoices.returns_of(invoice_id)

    def returnable(self, invoice_id: int) -> list[dict]:
        """Per line of an invoice, how much has been returned and how much remains.

        A return reduces what can be returned again, so a second return of the
        same line cannot exceed what is left.
        """
        invoice = self.invoices.get(invoice_id)
        already: dict[int, Decimal] = {}
        for ret in self.invoices.returns_of(invoice_id):
            if ret.status == "void":
                continue
            for line in ret.lines:
                if line.source_line_id:
                    already[line.source_line_id] = already.get(line.source_line_id, ZERO) + Decimal(
                        str(line.quantity or 0)
                    )
        rows = []
        for line in invoice.lines:
            returned = already.get(line.id, ZERO)
            remaining = Decimal(str(line.quantity or 0)) - returned
            rows.append(
                {
                    "line_id": line.id,
                    "description": line.description,
                    "item_id": line.item_id,
                    "quantity": line.quantity,
                    "unit_price": line.unit_price,
                    "discount_rate": line.discount_rate,
                    "tax_rate": line.tax_rate,
                    "returned": returned,
                    "remaining": remaining,
                }
            )
        return rows

    def create_return(
        self,
        *,
        invoice_id: int,
        issue_date: date,
        lines: list[dict],
        notes: str = "",
        status: str = "issued",
    ) -> Invoice:
        """Create a return (credit note) against an issued invoice.

        A return is the mirror of the invoice: it credits what was sold, or
        debits what was bought, and it puts the goods back (or takes them out
        again) at the cost frozen on the original line. Nothing about the
        original invoice is changed, so the history stays intact.
        """
        # Lock the source invoice for the whole return transaction. Without
        # this lock two concurrent requests can both observe the same remaining
        # quantity and return more than was originally sold or purchased.
        original = self.db.scalar(
            select(Invoice)
            .options(selectinload(Invoice.lines), selectinload(Invoice.contact))
            .where(Invoice.company_id == self.company_id, Invoice.id == invoice_id)
            .with_for_update()
        )
        if original is None:
            raise ImmutableRecordError("الفاتورة الأصلية غير موجودة أو لا تخص الشركة")
        if original.kind not in ("sales", "purchase"):
            raise ValidationError("لا يمكن عمل مرتجع لمرتجع")
        if original.status not in ("issued", "partially_paid", "paid"):
            raise ValidationError("يمكن عمل مرتجع لفاتورة مُصدَرة فقط")
        if issue_date < original.issue_date:
            raise ValidationError("تاريخ المرتجع لا يمكن أن يسبق تاريخ الفاتورة الأصلية")

        if not lines:
            raise ValidationError("المرتجع يحتاج بنداً واحداً على الأقل")

        # Re-read returnable quantities only after acquiring the source lock.
        remaining = {row["line_id"]: row for row in self.returnable(invoice_id)}
        computed: list = []
        prepared: list[dict] = []
        for raw in lines:
            line_id = raw.get("line_id")
            row = remaining.get(line_id)
            if row is None:
                raise ValidationError("بند المرتجع لا يخص هذه الفاتورة")
            quantity = Decimal(str(raw.get("quantity", 0) or 0))
            if quantity <= 0:
                continue
            if quantity > row["remaining"]:
                raise ValidationError(
                    f"الكمية المرتجعة {quantity} أكبر من المتاح {row['remaining']} للبند «{row['description']}»"
                )
            # A request may contain the same source line more than once. Consume
            # its in-request balance immediately so duplicates cannot bypass
            # the returnable-quantity limit.
            row["remaining"] -= quantity
            amounts = compute_line(
                quantity, row["unit_price"], row["discount_rate"], row["tax_rate"]
            )
            computed.append(amounts)
            prepared.append({"row": row, "quantity": quantity})

        if not prepared:
            raise ValidationError("أدخل كمية مرتجعة لبند واحد على الأقل")

        totals = summarize(computed)
        prefix = "SRET" if original.kind == "sales" else "PRET"
        number = self.sequences.next_number(f"return_{original.kind}", prefix=prefix)

        ret = Invoice(
            company_id=self.company_id,
            kind="sales_return" if original.kind == "sales" else "purchase_return",
            number=number,
            contact_id=original.contact_id,
            issue_date=issue_date,
            due_date=None,
            status=status,
            notes=notes,
            currency=original.currency,
            subtotal=totals["subtotal"],
            discount_total=totals["discount_total"],
            tax_total=totals["tax_total"],
            total=totals["total"],
            created_by_id=self.user_id,
            issued_at=utcnow() if status == "issued" else None,
            return_of_id=original.id,
        )
        for entry in prepared:
            row = entry["row"]
            source_line = self.db.get(InvoiceLine, row["line_id"])
            ret.lines.append(
                InvoiceLine(
                    company_id=self.company_id,
                    description=row["description"],
                    quantity=entry["quantity"],
                    account_id=source_line.account_id if source_line else None,
                    unit_price=row["unit_price"],
                    discount_rate=row["discount_rate"],
                    tax_rate=row["tax_rate"],
                    item_id=row["item_id"],
                    variant_id=source_line.variant_id if source_line else None,
                    warehouse_id=source_line.warehouse_id if source_line else None,
                    source_line_id=row["line_id"],
                )
            )
        self.invoices.add(ret)

        if status == "issued":
            self._move_return_stock(ret, original)
            self._post(ret)
        self.audit.record(
            action="invoice.return",
            entity_type="invoice",
            entity_id=ret.id,
            user_id=self.user_id,
            summary=f"مرتجع {ret.number} مقابل الفاتورة {original.number}",
        )
        self.db.flush()
        return ret

    def _move_return_stock(self, ret: Invoice, original: Invoice) -> None:
        """Undo the original stock move, at the cost frozen on the source line.

        A sales return puts the goods back at the exact cost they left with, so
        the margin reverses to the same figure it was booked at. A purchase
        return sends the goods back out, again at the original cost.
        """
        for line in ret.lines:
            if not line.item_id:
                continue
            source_line = self.db.get(InvoiceLine, line.source_line_id) if line.source_line_id else None
            item = self.inventory.items.get(line.item_id)
            if not item.track_inventory:
                continue
            warehouse_id = self.inventory.resolve_warehouse(item, line.warehouse_id)
            quantity = Decimal(str(line.quantity or 0))
            if quantity <= 0:
                continue
            unit_cost = ZERO
            if source_line and Decimal(str(source_line.quantity or 0)) > 0:
                if original.kind == "sales":
                    # Sales returns go back at the cost the goods left with.
                    unit_cost = Decimal(str(source_line.cost_amount)) / Decimal(str(source_line.quantity))
                else:
                    # A purchase return leaves at the price it was bought for.
                    unit_cost = Decimal(str(source_line.unit_price))

            if original.kind == "sales":
                if source_line is not None and Decimal(str(source_line.quantity or 0)) > 0:
                    ratio = quantity / Decimal(str(source_line.quantity))
                    manufactured_quantity = min(
                        quantity,
                        max(
                            ZERO,
                            Decimal(str(source_line.quantity_manufactured or 0)) * ratio,
                        ),
                    )
                    purchased_quantity = quantity - manufactured_quantity
                    total_cost = to_money(Decimal(str(source_line.cost_amount or 0)) * ratio)
                    manufactured_cost = to_money(
                        Decimal(str(source_line.cost_manufactured or 0)) * ratio
                    )
                    purchased_cost = to_money(total_cost - manufactured_cost)
                else:
                    manufactured_quantity = ZERO
                    purchased_quantity = quantity
                    total_cost = to_money(quantity * unit_cost)
                    manufactured_cost = ZERO
                    purchased_cost = total_cost

                if manufactured_quantity > 0:
                    manufactured_unit_cost = (
                        manufactured_cost / manufactured_quantity
                    ).quantize(Decimal("0.000001"))
                    self.inventory.receive(
                        item_id=item.id,
                        warehouse_id=warehouse_id,
                        quantity=manufactured_quantity,
                        unit_cost=manufactured_unit_cost,
                        movement_date=ret.issue_date,
                        variant_id=line.variant_id,
                        kind="adjustment_in",
                        source_type="invoice_return",
                        source_id=ret.id,
                        reference=ret.number,
                        notes=f"مرتجع {original.number}",
                        post_journal=False,
                        layer_source_type=MANUFACTURED_RESTOCK_SOURCE,
                    )
                if purchased_quantity > 0:
                    purchased_unit_cost = (
                        purchased_cost / purchased_quantity
                    ).quantize(Decimal("0.000001"))
                    self.inventory.receive(
                        item_id=item.id,
                        warehouse_id=warehouse_id,
                        quantity=purchased_quantity,
                        unit_cost=purchased_unit_cost,
                        movement_date=ret.issue_date,
                        variant_id=line.variant_id,
                        kind="adjustment_in",
                        source_type="invoice_return",
                        source_id=ret.id,
                        reference=ret.number,
                        notes=f"مرتجع {original.number}",
                        post_journal=False,
                    )
                line.cost_amount = total_cost
                line.cost_manufactured = manufactured_cost
                line.cost_purchased = purchased_cost
                line.quantity_manufactured = manufactured_quantity
                line.quantity_purchased = purchased_quantity
            else:
                if original.kind != "purchase":
                    raise ConflictError("نوع المرتجع غير مدعوم لحركة المخزون")
                if self.inventory.costing_method() != "fifo":
                    raise ConflictError(
                        "مرتجع المشتريات المخزني يتطلب FIFO حتى يطابق طبقة فاتورة الشراء الأصلية"
                    )
                if source_line is None or Decimal(str(source_line.quantity or 0)) <= 0:
                    raise ConflictError("بند فاتورة الشراء الأصلي غير متاح لتحديد طبقة التكلفة")
                source_amounts = compute_line(
                    source_line.quantity,
                    source_line.unit_price,
                    source_line.discount_rate,
                    source_line.tax_rate,
                )
                source_unit_cost = (
                    Decimal(str(source_amounts.net)) / Decimal(str(source_line.quantity))
                ).quantize(Decimal("0.000001"))
                variant = self.inventory.resolve_variant(item.id, line.variant_id)
                source_layers = list(
                    self.db.scalars(
                        select(StockLayer)
                        .where(
                            StockLayer.company_id == self.company_id,
                            StockLayer.source_type == "invoice",
                            StockLayer.source_id == original.id,
                            StockLayer.item_id == item.id,
                            StockLayer.variant_id == variant.id,
                            StockLayer.warehouse_id == warehouse_id,
                            StockLayer.unit_cost == source_unit_cost,
                            StockLayer.quantity_remaining > 0,
                        )
                        .order_by(StockLayer.received_at, StockLayer.id)
                        .with_for_update()
                    )
                )
                source_layer_ids = [layer.id for layer in source_layers]
                source_available = sum(
                    (Decimal(str(layer.quantity_remaining)) for layer in source_layers), ZERO
                )
                if source_available < quantity:
                    raise ConflictError(
                        "لا يمكن إرجاع الكمية كاملة؛ جزء من دفعة فاتورة الشراء الأصلية "
                        "استهلك بالفعل أو لم تعد طبقة تكلفتها متاحة"
                    )
                movement, cost = self.inventory.issue(
                    item_id=item.id,
                    warehouse_id=warehouse_id,
                    quantity=quantity,
                    movement_date=ret.issue_date,
                    variant_id=line.variant_id,
                    kind="adjustment_out",
                    source_type="invoice_return",
                    source_id=ret.id,
                    reference=ret.number,
                    notes=f"مرتجع {original.number}",
                    post_journal=False,
                    source_layer_ids=source_layer_ids,
                )
                split = self.inventory.origin_split(movement.id)
                line.cost_amount = to_money(cost)
                line.cost_manufactured = split["manufactured"]["cost"]
                line.cost_purchased = split["purchased"]["cost"]
                line.quantity_manufactured = split["manufactured"]["quantity"]
                line.quantity_purchased = split["purchased"]["quantity"]
        self.db.flush()

    def get(self, invoice_id: int) -> Invoice:
        return self.invoices.get(invoice_id)

    def create(
        self,
        *,
        kind: str,
        contact_id: int,
        issue_date: date,
        due_date: date | None,
        lines: list[dict],
        notes: str = "",
        status: str = "issued",
    ) -> Invoice:
        if kind not in ("sales", "purchase"):
            raise ValidationError("Invoice kind must be sales or purchase")
        if not lines:
            raise ValidationError("Invoice needs at least one line")

        contact = self.contacts.get(contact_id)
        if not contact.is_active:
            raise ValidationError("هذا الطرف موقوف؛ لا يمكن إصدار مستند جديد له")
        computed = [
            compute_line(
                line.get("quantity", 1),
                line.get("unit_price", 0),
                line.get("discount_rate", 0),
                line.get("tax_rate", 0),
            )
            for line in lines
        ]
        totals = summarize(computed)

        prefix = "INV" if kind == "sales" else "BILL"
        number = self.sequences.next_number(f"invoice_{kind}", prefix=prefix)

        invoice = Invoice(
            company_id=self.company_id,
            kind=kind,
            number=number,
            contact_id=contact.id,
            issue_date=issue_date,
            due_date=due_date,
            status=status,
            notes=notes,
            currency=contact_company_currency(contact, self.company_id),
            subtotal=totals["subtotal"],
            discount_total=totals["discount_total"],
            tax_total=totals["tax_total"],
            total=totals["total"],
            created_by_id=self.user_id,
            issued_at=utcnow() if status == "issued" else None,
        )
        for raw, _amounts in zip(lines, computed, strict=True):
            invoice.lines.append(
                InvoiceLine(
                    company_id=self.company_id,
                    description=raw.get("description", ""),
                    quantity=raw.get("quantity", 1),
                    unit_price=raw.get("unit_price", 0),
                    discount_rate=raw.get("discount_rate", 0),
                    tax_rate=raw.get("tax_rate", 0),
                    account_id=raw.get("account_id"),
                    item_id=raw.get("item_id"),
                    variant_id=raw.get("variant_id"),
                    warehouse_id=raw.get("warehouse_id"),
                )
            )
        self.invoices.add(invoice)

        if status == "issued":
            self._move_stock(invoice)
            self._post(invoice)
        self.audit.record(
            action="invoice.create",
            entity_type="invoice",
            entity_id=invoice.id,
            user_id=self.user_id,
            summary=f"{KIND_AR.get(kind, kind)} رقم {number} للجهة {contact.name}",
        )
        return invoice

    def _ensure_not_manager_imported(self, entity: str, record_id: int) -> None:
        mapped = self.db.scalar(
            select(ImportMapping.id).where(
                ImportMapping.company_id == self.company_id,
                ImportMapping.source == "manager",
                ImportMapping.entity == entity,
                ImportMapping.local_id == record_id,
            ).limit(1)
        )
        if mapped is not None:
            raise ImmutableRecordError(
                "هذا المستند مستورد من Manager.io ومحمي من التعديل أو الإلغاء المباشر"
            )

    def update(
        self,
        invoice_id: int,
        *,
        kind: str | None = None,
        contact_id: int | None = None,
        issue_date: date | None = None,
        due_date: date | None = None,
        lines: list[dict] | None = None,
        notes: str | None = None,
    ) -> Invoice:
        """Edit an invoice, whether it is a draft or already issued.

        A draft has no accounting footprint, so it is rewritten in place. An
        issued invoice can be replaced only when its own ledger and stock effects
        can be removed without changing dependent historical costs. The old
        effects are deleted and the new ones are posted in the same request
        transaction; no standalone reversal journal entry is created. Edits
        with payments, allocations, returns, closed periods, weighted-average
        inventory, or downstream FIFO dependencies are refused.
        """
        # Serialize edits to the same invoice. The API commits only after this
        # service returns, so all document, journal and stock changes below are
        # one database transaction.
        invoice = self.db.scalar(
            select(Invoice)
            .options(selectinload(Invoice.lines), selectinload(Invoice.contact))
            .where(Invoice.company_id == self.company_id, Invoice.id == invoice_id)
            .with_for_update()
        )
        if invoice is None:
            raise ImmutableRecordError("الفاتورة غير موجودة أو لا تخص الشركة")
        self._ensure_not_manager_imported("invoice", invoice.id)
        if invoice.kind in RETURN_KINDS:
            raise ImmutableRecordError("لا يمكن تعديل مرتجع؛ ألغِه وأنشئ واحداً آخر")
        if invoice.status == "void":
            raise ImmutableRecordError("لا يمكن تعديل فاتورة ملغاة")
        if invoice.status != "draft" and to_money(invoice.amount_paid) > ZERO:
            raise ImmutableRecordError(
                "لا يمكن تعديل فاتورة عليها مدفوعات؛ اعمل مرتجعاً أو اعكس الدفعة أولاً"
            )
        if invoice.status != "draft":
            linked_return = self.db.scalar(
                select(Invoice.id).where(
                    Invoice.company_id == self.company_id,
                    Invoice.return_of_id == invoice.id,
                    Invoice.status != "void",
                ).limit(1)
            )
            allocation = self.db.scalar(
                select(PaymentAllocation.id).where(
                    PaymentAllocation.company_id == self.company_id,
                    PaymentAllocation.invoice_id == invoice.id,
                ).limit(1)
            )
            if linked_return is not None or allocation is not None:
                raise ConflictError(
                    "لا يمكن تعديل فاتورة مرتبطة بمرتجع أو تسوية؛ عالج المستندات المرتبطة أولًا"
                )

        if kind is not None and kind not in ("sales", "purchase"):
            raise ValidationError("Invoice kind must be sales or purchase")
        if lines is not None and not lines:
            raise ValidationError("Invoice needs at least one line")

        was_issued = invoice.status != "draft"
        if was_issued:
            self._remove_issued_effects_for_edit(invoice)
            invoice.status = "draft"

        if contact_id is not None:
            contact = self.contacts.get(contact_id)
            invoice.contact_id = contact.id
            invoice.currency = contact_company_currency(contact, self.company_id)
        if kind is not None:
            invoice.kind = kind
        if issue_date is not None:
            invoice.issue_date = issue_date
        if due_date is not None:
            invoice.due_date = due_date
        if notes is not None:
            invoice.notes = notes

        if lines is not None:
            computed = [
                compute_line(
                    line.get("quantity", 1),
                    line.get("unit_price", 0),
                    line.get("discount_rate", 0),
                    line.get("tax_rate", 0),
                )
                for line in lines
            ]
            totals = summarize(computed)
            invoice.subtotal = totals["subtotal"]
            invoice.discount_total = totals["discount_total"]
            invoice.tax_total = totals["tax_total"]
            invoice.total = totals["total"]
            invoice.lines.clear()
            self.db.flush()
            for raw in lines:
                invoice.lines.append(
                    InvoiceLine(
                        company_id=self.company_id,
                        description=raw.get("description", ""),
                        quantity=raw.get("quantity", 1),
                        unit_price=raw.get("unit_price", 0),
                        discount_rate=raw.get("discount_rate", 0),
                        tax_rate=raw.get("tax_rate", 0),
                        account_id=raw.get("account_id"),
                        item_id=raw.get("item_id"),
                        variant_id=raw.get("variant_id"),
                        warehouse_id=raw.get("warehouse_id"),
                    )
                )
        self.db.flush()

        if was_issued:
            self._reissue(invoice)

        self.audit.record(
            action="invoice.update",
            entity_type="invoice",
            entity_id=invoice.id,
            user_id=self.user_id,
            summary=f"تعديل {KIND_AR.get(invoice.kind, invoice.kind)} رقم {invoice.number}",
        )
        self.db.flush()
        return invoice


    def _remove_issued_effects_for_edit(
        self, invoice: Invoice, *, operation: str = "edit"
    ) -> None:
        """Reverse an issued invoice's effects without deleting ledger history.

        Only FIFO histories with no downstream consumption can be replaced or
        voided safely. Original journal entries, stock movements, layers and
        consumptions remain available; reversal records preserve the audit
        trail while the caller atomically edits or voids the document.
        """
        period = self.accounting.periods.for_date(invoice.issue_date)
        if period.status == "closed":
            raise ConflictError("لا يمكن تعديل فاتورة في فترة محاسبية مغلقة")

        if not invoice.journal_entry_id:
            raise ConflictError("الفاتورة الصادرة لا تحتوي على قيد محاسبي مرتبط")
        entry = self.db.scalar(
            select(JournalEntry)
            .where(
                JournalEntry.company_id == self.company_id,
                JournalEntry.id == invoice.journal_entry_id,
            )
            .with_for_update()
        )
        if (
            entry is None
            or entry.source_type != "invoice"
            or entry.source_id != invoice.id
            or entry.reversed_by_entry_id is not None
            or entry.reverses_entry_id is not None
        ):
            raise ConflictError("القيد المرتبط ليس قيد فاتورة قابلًا للعكس بأمان")
        linked_reversal = self.db.scalar(
            select(JournalEntry.id)
            .where(
                JournalEntry.company_id == self.company_id,
                JournalEntry.reverses_entry_id == entry.id,
            )
            .limit(1)
        )
        if linked_reversal is not None:
            raise ConflictError("القيد المرتبط سبق عكسه ولا يمكن استبداله مرة أخرى")

        movements = list(
            self.db.scalars(
                select(StockMovement)
                .where(
                    StockMovement.company_id == self.company_id,
                    StockMovement.source_type == "invoice",
                    StockMovement.source_id == invoice.id,
                    StockMovement.reversed_by_movement_id.is_(None),
                    StockMovement.reverses_movement_id.is_(None),
                )
                .order_by(StockMovement.id)
                .with_for_update()
            )
        )
        if movements and self.inventory.costing_method() != "fifo":
            raise ConflictError(
                "تعديل فاتورة لها حركات مخزون بطريقة المتوسط المرجح غير متاح قبل إعادة بناء سجل التكلفة"
            )

        # Validate the complete stock history before posting any reversal.
        movement_rows = []
        for movement in movements:
            consumptions = list(
                self.db.scalars(
                    select(StockConsumption)
                    .where(
                        StockConsumption.company_id == self.company_id,
                        StockConsumption.movement_id == movement.id,
                    )
                    .with_for_update()
                )
            )
            if movement.quantity > ZERO:
                layer = self.db.scalar(
                    select(StockLayer)
                    .where(
                        StockLayer.company_id == self.company_id,
                        StockLayer.movement_id == movement.id,
                    )
                    .with_for_update()
                )
                if layer is None:
                    raise ConflictError("طبقة تكلفة فاتورة الشراء غير موجودة")
                used = self.db.scalar(
                    select(StockConsumption.id)
                    .where(
                        StockConsumption.company_id == self.company_id,
                        StockConsumption.layer_id == layer.id,
                    )
                    .limit(1)
                )
                if used is not None or Decimal(str(layer.quantity_remaining)) != Decimal(
                    str(movement.quantity)
                ):
                    raise ConflictError(
                        "لا يمكن تعديل فاتورة الشراء لأن طبقتها الأصلية استُهلكت أو تغير رصيدها"
                    )
                movement_rows.append((movement, consumptions, layer))
            else:
                if not consumptions:
                    raise ConflictError("حركة صرف الفاتورة لا تحتوي على تفاصيل استهلاك طبقات التكلفة")
                consumed_quantity = sum(
                    (Decimal(str(row.quantity)) for row in consumptions), ZERO
                )
                consumed_cost = sum(
                    (
                        Decimal(str(row.quantity)) * Decimal(str(row.unit_cost))
                        for row in consumptions
                    ),
                    ZERO,
                )
                if (
                    consumed_quantity != abs(Decimal(str(movement.quantity)))
                    or to_money(consumed_cost) != to_money(movement.total_cost)
                ):
                    raise ConflictError("تفاصيل استهلاك حركة البيع لا تطابق كميتها أو تكلفتها الأصلية")
                layer_ids = [row.layer_id for row in consumptions]
                later_use = self.db.scalar(
                    select(StockConsumption.id)
                    .join(
                        StockMovement,
                        StockMovement.id == StockConsumption.movement_id,
                    )
                    .where(
                        StockConsumption.company_id == self.company_id,
                        StockConsumption.layer_id.in_(layer_ids),
                        StockMovement.id != movement.id,
                        StockMovement.id > movement.id,
                        ~(
                            (StockMovement.source_type == "invoice")
                            & (StockMovement.source_id == invoice.id)
                        ),
                    )
                    .limit(1)
                )
                if later_use is not None:
                    raise ConflictError(
                        "لا يمكن تعديل فاتورة البيع لأن حركات صرف لاحقة استهلكت "
                        "نفس طبقات التكلفة؛ يلزم إعادة بناء تكلفة الحركات التابعة أولًا"
                    )
                movement_rows.append((movement, consumptions, None))

        journal_for_snapshot = self.accounting.journal.get(entry.id)
        invoice_snapshot = {
            "id": invoice.id,
            "number": invoice.number,
            "kind": invoice.kind,
            "contact_id": invoice.contact_id,
            "issue_date": invoice.issue_date,
            "due_date": invoice.due_date,
            "status": invoice.status,
            "currency": invoice.currency,
            "notes": invoice.notes,
            "subtotal": invoice.subtotal,
            "discount_total": invoice.discount_total,
            "tax_total": invoice.tax_total,
            "total": invoice.total,
            "lines": [
                {
                    "id": line.id,
                    "description": line.description,
                    "quantity": line.quantity,
                    "unit_price": line.unit_price,
                    "discount_rate": line.discount_rate,
                    "tax_rate": line.tax_rate,
                    "account_id": line.account_id,
                    "item_id": line.item_id,
                    "variant_id": line.variant_id,
                    "warehouse_id": line.warehouse_id,
                    "cost_amount": line.cost_amount,
                    "cost_manufactured": line.cost_manufactured,
                    "cost_purchased": line.cost_purchased,
                    "quantity_manufactured": line.quantity_manufactured,
                    "quantity_purchased": line.quantity_purchased,
                }
                for line in invoice.lines
            ],
        }
        journal_snapshot = {
            "id": journal_for_snapshot.id,
            "entry_date": journal_for_snapshot.entry_date,
            "memo": journal_for_snapshot.memo,
            "reference": journal_for_snapshot.reference,
            "source_type": journal_for_snapshot.source_type,
            "source_id": journal_for_snapshot.source_id,
            "lines": [
                {
                    "account_id": line.account_id,
                    "contact_id": line.contact_id,
                    "debit": line.debit,
                    "credit": line.credit,
                    "description": line.description,
                }
                for line in journal_for_snapshot.lines
            ],
        }
        stock_snapshot = [
            {
                "movement": {
                    "id": movement.id,
                    "movement_date": movement.movement_date,
                    "kind": movement.kind,
                    "item_id": movement.item_id,
                    "variant_id": movement.variant_id,
                    "warehouse_id": movement.warehouse_id,
                    "quantity": movement.quantity,
                    "unit_cost": movement.unit_cost,
                    "total_cost": movement.total_cost,
                    "source_type": movement.source_type,
                    "source_id": movement.source_id,
                    "reference": movement.reference,
                    "notes": movement.notes,
                },
                "layer": (
                    {
                        "id": layer.id,
                        "quantity_received": layer.quantity_received,
                        "quantity_remaining": layer.quantity_remaining,
                        "unit_cost": layer.unit_cost,
                        "source_type": layer.source_type,
                        "source_id": layer.source_id,
                    }
                    if layer is not None
                    else None
                ),
                "consumptions": [
                    {
                        "id": row.id,
                        "layer_id": row.layer_id,
                        "quantity": row.quantity,
                        "unit_cost": row.unit_cost,
                        "total_cost": row.total_cost,
                    }
                    for row in consumptions
                ],
            }
            for movement, consumptions, layer in movement_rows
        ]

        reversal_movement_ids = []
        for movement, consumptions, layer in movement_rows:
            if movement.quantity > ZERO:
                reversal, reversal_cost = self.inventory.issue(
                    item_id=movement.item_id,
                    warehouse_id=movement.warehouse_id,
                    quantity=movement.quantity,
                    movement_date=invoice.issue_date,
                    variant_id=movement.variant_id,
                    kind="adjustment_out",
                    source_type="invoice_edit_reversal",
                    source_id=invoice.id,
                    reference=invoice.number,
                    notes=f"عكس حركة الفاتورة {invoice.number} لأغراض التعديل",
                    post_journal=False,
                    source_layer_ids=[layer.id],
                )
                if to_money(reversal_cost) != to_money(movement.total_cost):
                    raise ConflictError("تكلفة عكس طبقة الشراء لا تطابق تكلفة الحركة الأصلية")
            else:
                for consumption in consumptions:
                    consumed_layer = self.db.scalar(
                        select(StockLayer)
                        .where(
                            StockLayer.company_id == self.company_id,
                            StockLayer.id == consumption.layer_id,
                        )
                        .with_for_update()
                    )
                    if consumed_layer is None:
                        raise ConflictError("طبقة مخزون مرتبطة بالفاتورة غير موجودة")
                    consumed_layer.quantity_remaining = (
                        Decimal(str(consumed_layer.quantity_remaining))
                        + Decimal(str(consumption.quantity))
                    ).quantize(Decimal("0.0001"))
                reversal = StockMovement(
                    company_id=self.company_id,
                    movement_date=invoice.issue_date,
                    kind="adjustment_in",
                    item_id=movement.item_id,
                    variant_id=movement.variant_id,
                    warehouse_id=movement.warehouse_id,
                    quantity=abs(Decimal(str(movement.quantity))),
                    unit_cost=movement.unit_cost,
                    total_cost=movement.total_cost,
                    source_type="invoice_edit_reversal",
                    source_id=invoice.id,
                    reference=invoice.number,
                    notes=f"عكس حركة الفاتورة {invoice.number} لأغراض التعديل",
                    reverses_movement_id=movement.id,
                    created_by_id=self.user_id,
                    created_at=utcnow(),
                )
                self.db.add(reversal)
                self.db.flush()
            reversal.reverses_movement_id = movement.id
            movement.reversed_by_movement_id = reversal.id
            reversal_movement_ids.append(reversal.id)

        reversal_entry = self.accounting.reverse(
            entry.id,
            reason=f"تعديل الفاتورة {invoice.number}",
        )
        self.audit.record(
            action="invoice.effects.replace" if operation == "edit" else "invoice.effects.reverse",
            entity_type="invoice",
            entity_id=invoice.id,
            user_id=self.user_id,
            summary=(
                f"عكس آثار الإصدار السابق لإعادة ترحيل الفاتورة {invoice.number}"
                if operation == "edit"
                else f"عكس آثار الفاتورة {invoice.number} قبل الإلغاء"
            ),
            payload=json.dumps(
                {
                    "old_invoice": invoice_snapshot,
                    "old_journal": journal_snapshot,
                    "old_stock_movements": stock_snapshot,
                    "reversal_journal_entry_id": reversal_entry.id,
                    "reversal_stock_movement_ids": reversal_movement_ids,
                    "operation": operation,
                    "replacement_mode": (
                        "append_only_reverse_and_repost"
                        if operation == "edit"
                        else "append_only_reverse_for_void"
                    ),
                },
                ensure_ascii=False,
                default=str,
            ),
        )
        invoice.journal_entry_id = None
        self.db.flush()

    def issue(self, invoice_id: int) -> Invoice:
        """Turn a draft into an accounting fact (post journal + move stock)."""
        invoice = self.invoices.get(invoice_id)
        if invoice.status != "draft":
            raise ValidationError("الفاتورة مُصدَرة بالفعل")
        self._reissue(invoice)
        self.audit.record(
            action="invoice.issue",
            entity_type="invoice",
            entity_id=invoice.id,
            user_id=self.user_id,
            summary=f"إصدار الفاتورة {invoice.number}",
        )
        self.db.flush()
        return invoice

    def _reissue(self, invoice: Invoice) -> None:
        invoice.status = "issued"
        invoice.issued_at = utcnow()
        self._move_stock(invoice)
        self._post(invoice)
        self.db.flush()

    def void(self, invoice_id: int, reason: str = "") -> Invoice:
        invoice = self.invoices.get(invoice_id)
        self._ensure_not_manager_imported("invoice", invoice.id)
        if invoice.status == "void":
            raise ImmutableRecordError("Invoice is already void")
        if to_money(invoice.amount_paid) > ZERO:
            raise ImmutableRecordError("Cannot void an invoice that has payments; reverse the payments first")
        # Voiding a return would leave the goods it moved unaccounted for, so it
        # is refused: a mistaken return is corrected by another return instead.
        if invoice.kind in RETURN_KINDS and invoice.status != "draft":
            raise ImmutableRecordError("لا يمكن إلغاء مرتجع مُصدَر؛ أنشئ مرتجعاً معاكساً")
        if invoice.journal_entry_id:
            self.accounting.reverse(invoice.journal_entry_id, reason=reason or f"void {invoice.number}")
        self._reverse_stock(invoice, reason)
        invoice.status = "void"
        self.audit.record(
            action="invoice.void",
            entity_type="invoice",
            entity_id=invoice.id,
            user_id=self.user_id,
            summary=f"إلغاء الفاتورة {invoice.number}: {reason}",
        )
        self.db.flush()
        return invoice

    def _reverse_stock(self, invoice: Invoice, reason: str) -> None:
        """Undo the stock a voided document moved, preserving its origin.

        Draft documents have no stock effects to reverse. Issued sales restore
        each origin bucket separately so a later sale still distinguishes
        manufactured goods from purchased goods.
        """
        if invoice.status == "draft":
            return

        is_return = invoice.kind in RETURN_KINDS
        issue_on_void = invoice.kind in ("purchase", "sales_return")
        for line in invoice.lines:
            if not line.item_id:
                continue
            item = self.inventory.items.get(line.item_id)
            if not item.track_inventory:
                continue
            warehouse_id = self.inventory.resolve_warehouse(item, line.warehouse_id)
            quantity = Decimal(str(line.quantity or 0))
            if quantity <= 0:
                continue

            if issue_on_void:
                self.inventory.issue(
                    item_id=item.id,
                    warehouse_id=warehouse_id,
                    quantity=quantity,
                    movement_date=invoice.issue_date,
                    variant_id=line.variant_id,
                    kind="adjustment_out",
                    source_type="invoice_void",
                    source_id=invoice.id,
                    reference=invoice.number,
                    notes=reason,
                    post_journal=False,
                )
            elif invoice.kind == "sales":
                manufactured_quantity = min(
                    quantity,
                    max(ZERO, Decimal(str(line.quantity_manufactured or 0))),
                )
                purchased_quantity = quantity - manufactured_quantity
                total_cost = to_money(line.cost_amount)
                manufactured_cost = to_money(line.cost_manufactured)
                purchased_cost = to_money(total_cost - manufactured_cost)

                if manufactured_quantity > 0:
                    manufactured_unit_cost = (
                        manufactured_cost / manufactured_quantity
                    ).quantize(Decimal("0.000001"))
                    self.inventory.receive(
                        item_id=item.id,
                        warehouse_id=warehouse_id,
                        quantity=manufactured_quantity,
                        unit_cost=manufactured_unit_cost,
                        movement_date=invoice.issue_date,
                        variant_id=line.variant_id,
                        kind="adjustment_in",
                        source_type="invoice_void",
                        source_id=invoice.id,
                        reference=invoice.number,
                        notes=reason,
                        post_journal=False,
                        layer_source_type=MANUFACTURED_RESTOCK_SOURCE,
                    )
                if purchased_quantity > 0:
                    purchased_unit_cost = (
                        purchased_cost / purchased_quantity
                    ).quantize(Decimal("0.000001"))
                    self.inventory.receive(
                        item_id=item.id,
                        warehouse_id=warehouse_id,
                        quantity=purchased_quantity,
                        unit_cost=purchased_unit_cost,
                        movement_date=invoice.issue_date,
                        variant_id=line.variant_id,
                        kind="adjustment_in",
                        source_type="invoice_void",
                        source_id=invoice.id,
                        reference=invoice.number,
                        notes=reason,
                        post_journal=False,
                    )
            else:
                source_line = (
                    self.db.get(InvoiceLine, line.source_line_id) if line.source_line_id else None
                )
                if is_return and source_line and Decimal(str(source_line.quantity or 0)) > 0:
                    unit_cost = (
                        Decimal(str(source_line.cost_amount)) / Decimal(str(source_line.quantity))
                        if invoice.kind == "sales_return"
                        else Decimal(str(source_line.unit_price))
                    )
                else:
                    unit_cost = Decimal(str(line.cost_amount)) / quantity if quantity else ZERO
                self.inventory.receive(
                    item_id=item.id,
                    warehouse_id=warehouse_id,
                    quantity=quantity,
                    unit_cost=unit_cost,
                    movement_date=invoice.issue_date,
                    variant_id=line.variant_id,
                    kind="adjustment_in",
                    source_type="invoice_void",
                    source_id=invoice.id,
                    reference=invoice.number,
                    notes=reason,
                    post_journal=False,
                )
        self.db.flush()

    def _move_stock(self, invoice: Invoice) -> None:
        """Move stock for every line that names an item, and freeze its cost.

        A sale issues goods and records what they cost. The split between
        manufactured and purchased comes from the layers the issue consumed,
        so a sale of mixed goods — some made, some bought — reports each part
        against its true cost without anyone labelling the invoice.
        """
        for line in invoice.lines:
            if not line.item_id:
                continue
            item = self.inventory.items.get(line.item_id)
            if not item.track_inventory:
                continue
            # A sale must name a warehouse that actually holds the goods; guessing
            # one would post the issue out of an empty store and drive it negative.
            warehouse_id = self.inventory.resolve_warehouse(
                item, line.warehouse_id, require_stock=invoice.kind == "sales"
            )
            quantity = Decimal(str(line.quantity or 0))
            if quantity <= 0:
                continue

            if invoice.kind == "sales":
                movement, cost = self.inventory.issue(
                    item_id=item.id,
                    warehouse_id=warehouse_id,
                    quantity=quantity,
                    movement_date=invoice.issue_date,
                    variant_id=line.variant_id,
                    kind="issue",
                    source_type="invoice",
                    source_id=invoice.id,
                    reference=invoice.number,
                    post_journal=False,
                )
                split = self.inventory.origin_split(movement.id)
                line.cost_amount = to_money(cost)
                line.cost_manufactured = split["manufactured"]["cost"]
                line.cost_purchased = split["purchased"]["cost"]
                line.quantity_manufactured = split["manufactured"]["quantity"]
                line.quantity_purchased = split["purchased"]["quantity"]
            else:
                purchase_amounts = compute_line(
                    quantity,
                    line.unit_price,
                    line.discount_rate,
                    line.tax_rate,
                )
                unit_cost = (
                    Decimal(str(purchase_amounts.net)) / quantity
                ).quantize(Decimal("0.000001"))
                line.cost_amount = to_money(purchase_amounts.net)
                self.inventory.receive(
                    item_id=item.id,
                    warehouse_id=warehouse_id,
                    quantity=quantity,
                    unit_cost=unit_cost,
                    movement_date=invoice.issue_date,
                    variant_id=line.variant_id,
                    kind="receipt",
                    source_type="invoice",
                    source_id=invoice.id,
                    reference=invoice.number,
                    post_journal=False,
                )
        self.db.flush()

    def _post(self, invoice: Invoice) -> None:
        # A return mirrors the document it reverses: same accounts, opposite
        # sides. Sales posts are reused with the sign flipped, which is what
        # keeps a return's figures cancelling the invoice's in every report.
        is_sales = invoice.kind in ("sales", "sales_return")
        is_return = invoice.kind in RETURN_KINDS

        control = self.accounts.get_by_code(AR_CONTROL_CODE if is_sales else AP_CONTROL_CODE)
        # Input and output VAT are netted on one account on purpose: the balance
        # is then what is actually due to the tax authority.
        vat = self.accounts.by_code(VAT_PAYABLE_CODE)
        default_account = self.accounts.by_code(SALES_CODE if is_sales else COGS_CODE)
        inventory = self.accounts.by_code(INVENTORY_CODE)
        cogs = self.accounts.by_code(COGS_CODE)

        lines: list[EntryLine] = []
        stock_cost = ZERO
        for line in invoice.lines:
            amounts = compute_line(line.quantity, line.unit_price, line.discount_rate, line.tax_rate)
            if amounts.net == ZERO:
                continue
            if is_sales:
                # A stocked line credits sales; its cost is posted separately
                # below so revenue and cost of sale stay on their own accounts.
                account_id = line.account_id or (default_account.id if default_account else control.id)
                if is_return:
                    lines.append(EntryLine(account_id=account_id, debit=amounts.net, description=line.description))
                else:
                    lines.append(EntryLine(account_id=account_id, credit=amounts.net, description=line.description))
                stock_cost += to_money(line.cost_amount)
            else:
                # A stocked purchase line debits inventory rather than an
                # expense: the cost belongs to the goods until they are sold.
                if line.item_id and inventory:
                    account_id = line.account_id or inventory.id
                else:
                    account_id = line.account_id or (default_account.id if default_account else control.id)
                if is_return:
                    item = self.inventory.items.get(line.item_id) if line.item_id else None
                    if item is not None and item.track_inventory and inventory:
                        actual_cost = to_money(line.cost_amount)
                        lines.append(
                            EntryLine(
                                account_id=account_id,
                                credit=actual_cost,
                                description=line.description,
                            )
                        )
                        variance = to_money(amounts.net - actual_cost)
                        if variance != ZERO:
                            if cogs is None:
                                raise ValidationError(
                                    "حساب تكلفة المبيعات مطلوب لتسوية فرق تكلفة مرتجع المشتريات"
                                )
                            lines.append(
                                EntryLine(
                                    account_id=cogs.id,
                                    description=f"فرق تكلفة مرتجع المشتريات {line.description}",
                                    credit=variance if variance > ZERO else ZERO,
                                    debit=-variance if variance < ZERO else ZERO,
                                )
                            )
                    else:
                        lines.append(
                            EntryLine(
                                account_id=account_id,
                                credit=amounts.net,
                                description=line.description,
                            )
                        )
                else:
                    lines.append(EntryLine(account_id=account_id, debit=amounts.net, description=line.description))

        label = "مرتجع" if is_return else "فاتورة"
        if is_sales:
            if is_return:
                lines.append(
                    EntryLine(
                        account_id=control.id,
                        contact_id=invoice.contact_id,
                        credit=invoice.total,
                        description=f"{label} {invoice.number}",
                    )
                )
            else:
                lines.append(
                    EntryLine(
                        account_id=control.id,
                        contact_id=invoice.contact_id,
                        debit=invoice.total,
                        description=f"{label} {invoice.number}",
                    )
                )
            if to_money(invoice.tax_total) and vat:
                lines.append(_tax_line(vat.id, invoice.tax_total, is_sales=True, is_return=is_return))
            if stock_cost > ZERO and cogs and inventory:
                lines.extend(_cogs_lines(cogs.id, inventory.id, stock_cost, invoice.number, is_return=is_return))
        else:
            if is_return:
                lines.append(
                    EntryLine(
                        account_id=control.id,
                        contact_id=invoice.contact_id,
                        debit=invoice.total,
                        description=f"{label} {invoice.number}",
                    )
                )
            else:
                lines.append(
                    EntryLine(
                        account_id=control.id,
                        contact_id=invoice.contact_id,
                        credit=invoice.total,
                        description=f"{label} {invoice.number}",
                    )
                )
            if to_money(invoice.tax_total) and vat:
                lines.append(_tax_line(vat.id, invoice.tax_total, is_sales=False, is_return=is_return))

        memo_kind = _MEMO_KIND[invoice.kind]
        entry = self.accounting.post(
            entry_date=invoice.issue_date,
            lines=lines,
            memo=f"{memo_kind} {invoice.number}",
            reference=invoice.number,
            source_type="invoice",
            source_id=invoice.id,
        )
        invoice.journal_entry_id = entry.id
        self.db.flush()


_MEMO_KIND = {
    "sales": "Sales invoice",
    "purchase": "Purchase invoice",
    "sales_return": "Sales return",
    "purchase_return": "Purchase return",
}


def _tax_line(account_id: int, amount, *, is_sales: bool, is_return: bool) -> EntryLine:
    """VAT follows the goods: output tax on a sale, input tax on a purchase.

    A sale credits VAT and a sales return debits it; a purchase is the mirror
    image, so the sign flips with the kind as well as with the return flag.
    """
    if is_sales != is_return:
        return EntryLine(account_id=account_id, credit=amount, description="ضريبة القيمة المضافة")
    return EntryLine(account_id=account_id, debit=amount, description="ضريبة القيمة المضافة")


def _cogs_lines(cogs_id: int, inventory_id: int, cost, number: str, *, is_return: bool) -> list[EntryLine]:
    """A sale moves cost out of stock; a return puts it back."""
    if is_return:
        return [
            EntryLine(account_id=cogs_id, credit=cost, description=f"تكلفة مرتجع {number}"),
            EntryLine(account_id=inventory_id, debit=cost, description=f"إعادة مخزون {number}"),
        ]
    return [
        EntryLine(account_id=cogs_id, debit=cost, description=f"تكلفة مبيعات {number}"),
        EntryLine(account_id=inventory_id, credit=cost, description=f"صرف مخزون {number}"),
    ]


def contact_company_currency(contact, company_id: int) -> str:
    """Invoices inherit the company's base currency for now.

    Kept as a function so multi-currency can change the rule in one place.
    """
    return "EGP"
