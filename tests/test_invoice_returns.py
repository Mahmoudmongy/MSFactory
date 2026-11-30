"""Returns (credit notes): the mirror of an invoice, in the books and in stock.

A return is what corrects an issued invoice whose goods came back — the client
asked for it because editing a paid invoice is not an option and voiding it
would erase the sale. These tests pin down the four things a return must get
right: it reverses the money, it reverses the stock at the original cost, it
cannot exceed what was sold, and the reports show the net figure.
"""
from __future__ import annotations

from decimal import Decimal

import pytest

from tests.test_api import auth, register


@pytest.fixture
def setup(client):
    """A company with one stocked item and a customer, ready to sell."""
    token = register(client, email="returns@acme.eg", company="شركة المرتجعات")
    units = client.get("/api/v1/inventory/units", headers=auth(token)).json()
    piece = next(u for u in units if u["code"] == "PCS")
    warehouses = client.get("/api/v1/inventory/warehouses", headers=auth(token)).json()
    warehouse = next(w for w in warehouses if w["code"] == "RAW")

    item = client.post(
        "/api/v1/inventory/items",
        headers=auth(token),
        json={
            "name": "قميص",
            "item_type": "purchased",
            "base_unit_id": piece["id"],
            "sale_price": "150",
            "purchase_price": "80",
        },
    ).json()
    customer = client.post(
        "/api/v1/contacts", headers=auth(token), json={"name": "عميل", "kind": "customer"}
    ).json()
    supplier = client.post(
        "/api/v1/contacts", headers=auth(token), json={"name": "مورد", "kind": "supplier"}
    ).json()
    # 20 units on hand at 80 each, so a sale has a known cost.
    client.post(
        "/api/v1/inventory/movements/receive",
        headers=auth(token),
        json={
            "item_id": item["id"],
            "warehouse_id": warehouse["id"],
            "quantity": "20",
            "unit_cost": "80",
            "movement_date": "2026-11-01",
            "kind": "opening",
        },
    )
    return {
        "token": token,
        "item": item,
        "customer": customer,
        "supplier": supplier,
        "warehouse": warehouse,
    }


def make_invoice(client, ctx, *, kind, contact, lines, issue_date="2026-11-10"):
    response = client.post(
        "/api/v1/invoices",
        headers=auth(ctx["token"]),
        json={"kind": kind, "contact_id": contact["id"], "issue_date": issue_date, "lines": lines},
    )
    assert response.status_code == 201, response.text
    return response.json()


def returnable(client, ctx, invoice_id):
    response = client.get(f"/api/v1/invoices/{invoice_id}/returnable", headers=auth(ctx["token"]))
    assert response.status_code == 200, response.text
    return response.json()


def make_return(client, ctx, invoice_id, lines, issue_date="2026-11-20"):
    return client.post(
        f"/api/v1/invoices/{invoice_id}/returns",
        headers=auth(ctx["token"]),
        json={"issue_date": issue_date, "lines": lines},
    )


def trial_balance(client, ctx):
    response = client.get("/api/v1/reports/trial-balance", headers=auth(ctx["token"]))
    assert response.status_code == 200, response.text
    return response.json()


def create_custom_account(client, ctx, account_type):
    headers = auth(ctx["token"])
    accounts = client.get("/api/v1/accounts", headers=headers).json()
    parents = [account for account in accounts if account["type"] == account_type]
    parent = next((account for account in parents if account["is_group"]), parents[0])
    existing_codes = {account["code"] for account in accounts}
    code = next(
        f"{parent['code'][:-1]}{suffix}"
        for suffix in range(1, 10)
        if f"{parent['code'][:-1]}{suffix}" not in existing_codes
    )
    response = client.post(
        "/api/v1/accounts",
        headers=headers,
        json={
            "code": code,
            "name": f"حساب اختبار {account_type}",
            "type": account_type,
            "parent_id": parent["id"],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def account_balance(client, ctx, account_id):
    response = client.get(
        f"/api/v1/accounts/{account_id}/balance",
        headers=auth(ctx["token"]),
    )
    assert response.status_code == 200, response.text
    return Decimal(str(response.json()["balance"]))


class TestReturnBasics:
    def test_returnable_reports_what_is_left(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        rows = returnable(client, setup, invoice["id"])
        assert len(rows) == 1
        assert Decimal(rows[0]["remaining"]) == Decimal("10.0000")

    def test_partial_return_creates_a_mirror_document(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        response = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])
        assert response.status_code == 201, response.text
        ret = response.json()
        assert ret["kind"] == "sales_return"
        assert ret["return_of_id"] == invoice["id"]
        assert Decimal(ret["total"]) == Decimal("600")

    def test_a_return_reduces_what_remains_returnable(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])
        rows = returnable(client, setup, invoice["id"])
        assert Decimal(rows[0]["returned"]) == Decimal("4.0000")
        assert Decimal(rows[0]["remaining"]) == Decimal("6.0000")

    def test_returning_more_than_sold_is_refused(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])
        response = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "7"}])
        assert response.status_code == 422

    def test_duplicate_source_lines_cannot_exceed_quantity_in_one_return(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        response = make_return(
            client,
            setup,
            invoice["id"],
            [
                {"line_id": line_id, "quantity": "6"},
                {"line_id": line_id, "quantity": "6"},
            ],
        )
        assert response.status_code == 422
        assert Decimal(returnable(client, setup, invoice["id"])[0]["remaining"]) == Decimal("10.0000")

    def test_return_date_cannot_precede_source_invoice(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        response = make_return(
            client,
            setup,
            invoice["id"],
            [{"line_id": line_id, "quantity": "1"}],
            issue_date="2026-11-09",
        )
        assert response.status_code == 422
        assert Decimal(returnable(client, setup, invoice["id"])[0]["remaining"]) == Decimal("10.0000")

    def test_a_return_cannot_itself_be_returned(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        ret = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}]).json()
        response = make_return(client, setup, ret["id"], [{"line_id": 1, "quantity": "1"}])
        assert response.status_code == 422


class TestReturnAccountMapping:
    def test_sales_return_credits_the_original_income_account(self, client, setup):
        income = create_custom_account(client, setup, "income")
        before = account_balance(client, setup, income["id"])
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{
                "description": "خدمة مخصصة",
                "quantity": "1",
                "unit_price": "250",
                "account_id": income["id"],
            }],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]

        response = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "1"}])

        assert response.status_code == 201, response.text
        assert account_balance(client, setup, income["id"]) == before

    def test_purchase_return_credits_the_original_expense_account(self, client, setup):
        expense = create_custom_account(client, setup, "expense")
        before = account_balance(client, setup, expense["id"])
        invoice = make_invoice(
            client,
            setup,
            kind="purchase",
            contact=setup["supplier"],
            lines=[{
                "description": "خدمة مشتراة",
                "quantity": "1",
                "unit_price": "175",
                "account_id": expense["id"],
            }],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]

        response = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "1"}])

        assert response.status_code == 201, response.text
        assert account_balance(client, setup, expense["id"]) == before


class TestReturnStock:
    def test_reselling_returned_mixed_goods_preserves_their_original_origin(self, client, setup):
        from tests.test_invoice_stock import seed_layer

        seed_layer(
            setup["item"]["id"],
            setup["warehouse"]["id"],
            quantity=2,
            unit_cost=100,
            source_type="production_receipt",
            received_at="2026-10-01",
        )
        sale = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{
                "description": "بيع مختلط",
                "quantity": "22",
                "unit_price": "150",
                "item_id": setup["item"]["id"],
                "warehouse_id": setup["warehouse"]["id"],
            }],
        )
        assert Decimal(sale["lines"][0]["cost_manufactured"]) == Decimal("200.00")
        assert Decimal(sale["lines"][0]["cost_purchased"]) == Decimal("1600.00")

        line_id = returnable(client, setup, sale["id"])[0]["line_id"]
        response = make_return(client, setup, sale["id"], [{"line_id": line_id, "quantity": "2"}])
        assert response.status_code == 201, response.text

        resale = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            issue_date="2026-11-21",
            lines=[{
                "description": "إعادة بيع المرتجع",
                "quantity": "2",
                "unit_price": "150",
                "item_id": setup["item"]["id"],
                "warehouse_id": setup["warehouse"]["id"],
            }],
        )
        assert Decimal(resale["lines"][0]["cost_manufactured"]) == Decimal("18.18")
        assert Decimal(resale["lines"][0]["cost_purchased"]) == Decimal("145.46")

    def test_a_sales_return_puts_goods_back_at_their_original_cost(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "5", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        after_sale = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        assert Decimal(after_sale["total_value"]) == Decimal("1200.00")  # 15 left at 80

        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "2"}])

        after_return = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        assert Decimal(after_return["total_value"]) == Decimal("1360.00")  # 17 left at 80
        assert trial_balance(client, setup)["balanced"] is True

    def test_a_purchase_return_takes_goods_back_out(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="purchase",
            contact=setup["supplier"],
            lines=[{"description": "شراء", "quantity": "5", "unit_price": "90", "item_id": setup["item"]["id"]}],
        )
        # 20 opening + 5 bought = 25 on hand, 20 at 80 then 5 at 90
        before = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        assert Decimal(before["total_value"]) == Decimal("2050.00")

        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "5"}])

        after = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        # The five units come off the 90-cost layer belonging to this purchase.
        assert Decimal(after["total_value"]) == Decimal("1600.00")
        accounts = client.get("/api/v1/accounts", headers=auth(setup["token"])).json()
        inventory = next(account for account in accounts if account["code"] == "1200")
        inventory_balance = client.get(
            f"/api/v1/accounts/{inventory['id']}/balance",
            headers=auth(setup["token"]),
        ).json()["balance"]
        assert Decimal(str(inventory_balance)) == Decimal("1600.00")
        assert trial_balance(client, setup)["balanced"] is True



    def test_purchase_return_refuses_when_the_original_purchase_layer_was_consumed(self, client, setup):
        purchase = make_invoice(
            client,
            setup,
            kind="purchase",
            contact=setup["supplier"],
            lines=[{"description": "شراء", "quantity": "5", "unit_price": "90", "item_id": setup["item"]["id"]}],
        )
        make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            issue_date="2026-11-21",
            lines=[{"description": "بيع", "quantity": "21", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, purchase["id"])[0]["line_id"]
        response = make_return(client, setup, purchase["id"], [{"line_id": line_id, "quantity": "5"}])
        assert response.status_code == 409
        assert "استهلك" in response.text or "طبقة" in response.text

    def test_discounted_purchase_return_keeps_inventory_value_and_gl_aligned(self, client, setup):
        purchase = make_invoice(
            client,
            setup,
            kind="purchase",
            contact=setup["supplier"],
            lines=[{
                "description": "شراء بخصم",
                "quantity": "5",
                "unit_price": "90",
                "discount_rate": "10",
                "item_id": setup["item"]["id"],
            }],
        )
        before = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        assert Decimal(before["total_value"]) == Decimal("2005.00")
        line_id = returnable(client, setup, purchase["id"])[0]["line_id"]
        response = make_return(client, setup, purchase["id"], [{"line_id": line_id, "quantity": "5"}])
        assert response.status_code == 201, response.text
        after = client.get("/api/v1/inventory/summary", headers=auth(setup["token"])).json()
        assert Decimal(after["total_value"]) == Decimal("1600.00")
        accounts = client.get("/api/v1/accounts", headers=auth(setup["token"])).json()
        inventory = next(account for account in accounts if account["code"] == "1200")
        balance = client.get(
            f"/api/v1/accounts/{inventory['id']}/balance",
            headers=auth(setup["token"]),
        ).json()["balance"]
        assert Decimal(str(balance)) == Decimal("1600.00")

class TestReturnReports:
    def test_sales_summary_nets_returns(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])

        summary = client.get("/api/v1/reports/sales-summary", headers=auth(setup["token"])).json()
        assert Decimal(summary["gross"]) == Decimal("900")  # 1500 sold less 600 returned
        assert summary["return_count"] == 1

    def test_ar_aging_is_reduced_by_a_return(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])

        aging = client.get("/api/v1/reports/ar-aging", headers=auth(setup["token"])).json()
        assert Decimal(aging["total"]) == Decimal("900")

    def test_profit_by_source_nets_the_return(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])

        report = client.get("/api/v1/reports/profit-by-source", headers=auth(setup["token"])).json()
        assert Decimal(report["total"]["revenue"]) == Decimal("900")
        assert Decimal(report["total"]["cost"]) == Decimal("480")  # 6 units at 80
        assert Decimal(report["total"]["profit"]) == Decimal("420")


class TestReturnImmutability:
    def test_an_issued_return_cannot_be_edited(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        ret = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}]).json()
        response = client.patch(
            f"/api/v1/invoices/{ret['id']}",
            headers=auth(setup["token"]),
            json={"notes": "تغيير"},
        )
        assert response.status_code == 409

    def test_an_issued_return_cannot_be_voided(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        ret = make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}]).json()
        response = client.post(
            f"/api/v1/invoices/{ret['id']}/void",
            headers=auth(setup["token"]),
            json={"reason": "خطأ"},
        )
        assert response.status_code == 409

    def test_returns_of_lists_the_documents_against_an_invoice(self, client, setup):
        invoice = make_invoice(
            client,
            setup,
            kind="sales",
            contact=setup["customer"],
            lines=[{"description": "بيع", "quantity": "10", "unit_price": "150", "item_id": setup["item"]["id"]}],
        )
        line_id = returnable(client, setup, invoice["id"])[0]["line_id"]
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "4"}])
        make_return(client, setup, invoice["id"], [{"line_id": line_id, "quantity": "2"}])
        response = client.get(f"/api/v1/invoices/{invoice['id']}/returns", headers=auth(setup["token"]))
        assert response.status_code == 200
        assert len(response.json()) == 2
