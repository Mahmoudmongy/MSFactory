from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WRITE_BRIDGE = ROOT / "legacy/js/write-bridge.js"
PRODUCTION_SCREEN = ROOT / "legacy/js/ui/screens/production.js"
READ_BRIDGE = ROOT / "legacy/js/read-bridge.js"


def test_work_order_actions_match_database_status_mapping():
    bridge = WRITE_BRIDGE.read_text(encoding="utf-8")
    reader = READ_BRIDGE.read_text(encoding="utf-8")
    screen = PRODUCTION_SCREEN.read_text(encoding="utf-8")

    assert "const STATUS = { draft: 0, in_progress: 1, completed: 2, cancelled: 0 }" in reader
    assert "o.st==0?" in screen and "adv(" in screen
    assert "o.st==1?" in screen and "rcvForm(" in screen
    assert "wrapProductionAction('adv', (order, state, previousOrder) =>\n    Number(previousOrder?.st) === 0" in bridge
    assert "if (Number(previousOrder?.st) !== 1) return null;" in bridge


def test_non_variant_inventory_items_can_be_used_in_production_and_damage():
    bridge = WRITE_BRIDGE.read_text(encoding="utf-8")

    assert "const previousOrder = (snapshot.rows.po || [])" in bridge
    assert "const materialVariants = materialItem.variants || [];" in bridge
    assert "(materialVariants.length ? variantFor(materialItem, stockLabel) : null)" in bridge
    assert "if (materialVariants.length && !variantId)" in bridge
    assert "(variants.length > 0 && !variantId)" in bridge
    assert "variant_id: variantId" in bridge
