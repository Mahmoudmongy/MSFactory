"""Colour and size must stay optional on manual stock movements.

A stocked item that carries no colour or size has no ``item_variants`` rows.
The movement form used to render "لا توجد متغيرات نشطة — راجع بيانات الصنف"
and ``saveManualStockMove`` refused to continue unless a variant id was
present, so such an item could never be received or transferred. The database
RPC rejected it too, with "Select a valid colour/size variant", and compared
``variant_id = v_variant`` — which is never true for NULL, so even a posted
colour-free movement would show no stock.

These checks pin the optional behaviour on both the shipped form and the
migration that backs it.
"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "legacy" / "js" / "app.js"
MIGRATIONS = ROOT / "supabase" / "migrations"


def _app_source() -> str:
    return APP.read_text(encoding="utf-8")


def _function_body(source: str, signature: str) -> str:
    start = source.index(signature)
    params_open = source.index("(", start)
    depth = 0
    for index in range(params_open, len(source)):
        if source[index] == "(":
            depth += 1
        elif source[index] == ")":
            depth -= 1
            if depth == 0:
                brace = source.index("{", index)
                break
    depth = 0
    for index in range(brace, len(source)):
        if source[index] == "{":
            depth += 1
        elif source[index] == "}":
            depth -= 1
            if depth == 0:
                return source[brace : index + 1]
    raise AssertionError(f"unbalanced body for {signature}")


def _movement_rpc() -> str:
    """The newest definition of the manual-movement RPC, not its sibling RPCs."""
    latest = None
    for path in sorted(MIGRATIONS.glob("*.sql")):
        text = path.read_text(encoding="utf-8")
        if "FUNCTION public.record_manual_stock_movement" in text:
            latest = text
    assert latest is not None, "the manual stock movement RPC disappeared"
    start = latest.rfind("CREATE OR REPLACE FUNCTION public.record_manual_stock_movement")
    assert start >= 0, "the manual stock movement function definition is missing"
    body_start = latest.find("AS $", start)
    assert body_start >= 0, "the manual stock movement function body is missing"
    end = latest.find("$;", body_start + len("AS $"))
    assert end >= 0, "the manual stock movement function body is unterminated"
    return latest[start : end + 3]



def _damage_rpc() -> str:
    """The newest definition of the inventory-damage RPC."""
    latest = None
    for path in sorted(MIGRATIONS.glob("*.sql")):
        text = path.read_text(encoding="utf-8")
        if "FUNCTION public.record_inventory_damage" in text:
            latest = text
    assert latest is not None, "the inventory damage RPC disappeared"
    start = latest.rfind("CREATE OR REPLACE FUNCTION public.record_inventory_damage")
    assert start >= 0, "the inventory damage function definition is missing"
    body_start = latest.find("AS $", start)
    assert body_start >= 0, "the inventory damage function body is missing"
    end = latest.find("$;", body_start + len("AS $"))
    assert end >= 0, "the inventory damage function body is unterminated"
    return latest[start : end + 3]

def test_item_without_variants_hides_the_field_instead_of_blocking():
    source = _app_source()
    body = _function_body(source, "function stockMoveFillVariants()")
    assert "لا توجد متغيرات نشطة" not in body
    assert 'wrap.hidden=!variants.length' in body
    assert "اللون / المقاس (اختياري)" in source


def test_saving_does_not_require_a_variant():
    body = _function_body(_app_source(), "async function saveManualStockMove()")
    assert "!variantId" not in body
    assert re.search(r"if\(!item\s*\|\|\s*!warehouseId\)", body)


def test_missing_variant_is_sent_as_null_not_zero():
    body = _function_body(_app_source(), "async function saveManualStockMove()")
    assert re.search(r'Number\(\$\("#sm-variant"\)\?\.value\)\s*\|\|\s*null', body)


def test_rpc_accepts_an_item_with_no_variants():
    rpc = _movement_rpc()
    assert "IF v_variant_count>1 THEN" in rpc
    assert "v_variant_count<>1" not in rpc


def test_rpc_ledger_lookups_match_a_null_variant():
    rpc = _movement_rpc()
    # `variant_id = v_variant` is never true when both sides are NULL, so the
    # stock of a colour-free item would read as zero.
    assert "variant_id=v_variant" not in rpc
    assert rpc.count("variant_id IS NOT DISTINCT FROM v_variant") >= 5



def test_damage_rpc_accepts_items_without_variants():
    rpc = _damage_rpc()
    assert "IF v_variant_count>1 THEN" in rpc
    assert "v_variant_count<>1" not in rpc


def test_damage_rpc_uses_null_safe_variant_matching():
    rpc = _damage_rpc()
    assert "variant_id=v_variant" not in rpc
    assert rpc.count("variant_id IS NOT DISTINCT FROM v_variant") >= 4
