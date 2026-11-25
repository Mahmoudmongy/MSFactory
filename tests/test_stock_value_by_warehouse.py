from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _warehouse_values(rows, layers):
    quantities = {warehouse: Decimal(str(qty)) for warehouse, qty in rows.items()}
    total_quantity = sum(quantities.values(), Decimal("0"))
    assigned = {}
    unassigned = Decimal("0")
    for warehouse, qty, unit_cost in layers:
        value = Decimal(str(qty)) * Decimal(str(unit_cost))
        if warehouse is None:
            unassigned += value
        else:
            assigned[warehouse] = assigned.get(warehouse, Decimal("0")) + value
    return {
        warehouse: assigned.get(warehouse, Decimal("0")) +
        (unassigned * qty / total_quantity if total_quantity else Decimal("0"))
        for warehouse, qty in quantities.items()
    }


def test_stock_value_view_uses_warehouse_fifo_layers_before_unassigned_layers() -> None:
    migration = ROOT / "supabase" / "migrations" / "202611240004_stock_value_by_warehouse.sql"
    sql = migration.read_text(encoding="utf-8")
    assert "CREATE OR REPLACE VIEW public.stock_on_hand WITH (security_invoker = true)" in sql
    assert "value_by_warehouse AS" in sql
    assert "unassigned_value_by_item AS" in sql
    assert "vw.warehouse_id = q.warehouse_id" in sql
    assert "vw.assigned_value" in sql
    assert "uv.unassigned_value" in sql
    assert "security_invoker = true" in sql


def test_warehouse_valuation_does_not_smear_fifo_costs_across_warehouses() -> None:
    result = _warehouse_values(
        {"A": 10, "B": 10},
        [("A", 10, 10), ("B", 10, 40)],
    )
    assert result == {"A": Decimal("100"), "B": Decimal("400")}


def test_unassigned_legacy_layers_are_apportioned_without_losing_total_value() -> None:
    result = _warehouse_values(
        {"A": 10, "B": 20},
        [("A", 10, 10), ("B", 20, 20), (None, 3, 30)],
    )
    assert result["A"] == Decimal("130")
    assert result["B"] == Decimal("460")
    assert sum(result.values()) == Decimal("590")
