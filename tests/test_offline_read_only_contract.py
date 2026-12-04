"""Offline mode is read-only; no mutation may be queued for later replay."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_all_write_bridge_mutations_stop_before_optimistic_state_changes_when_offline():
    source = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    guard = source.index("if (typeof navigator !== 'undefined' && navigator.onLine === false)")
    mutation = source.index("const operation = uiMutationPending.then(task, task);", guard)
    assert guard < mutation
    assert "return Promise.resolve(false);" in source[guard:mutation]
    assert "الحفظ والتعديل والحذف متوقفة" in source[guard:mutation]
    assert "createWriteQueue" in source
    assert "localStorage" not in source
    assert "navigator.serviceWorker" not in source


def test_offline_read_path_keeps_last_hydrated_state_in_memory():
    read_bridge = (ROOT / "legacy/js/read-bridge.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    assert "window.__factoryReplaceArrays?.({" in read_bridge
    assert "function render()" in app
    assert "const data = await fetchAll({ fresh });" in read_bridge



def test_all_api_json_writes_are_rejected_before_context_or_network_when_offline():
    source = (ROOT / "legacy/js/supabase.js").read_text(encoding="utf-8")
    start = source.index("export async function apiJson")
    body = source[start:source.index("\n}", start) + 2]
    offline = body.index("navigator.onLine === false")
    context = body.index("await getCurrentContext()")
    assert offline < context
    assert "!['GET','HEAD','OPTIONS'].includes(method)" in body
    assert "الحفظ والتعديل والحذف متوقفة حتى عودة الاتصال" in body


def test_inventory_master_writes_use_one_offline_guarded_bridge_without_duplicate_ui():
    bridge = (ROOT / "legacy/js/write-bridge.js").read_text(encoding="utf-8")
    stock = (ROOT / "legacy/js/ui/screens/stock.js").read_text(encoding="utf-8")
    app = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    assert "window.__factoryInventoryMutation" in bridge
    assert "window.__factoryCreateItemGroup" in bridge
    assert "window.__factoryUpdateItemGroup" in bridge
    assert "window.__factoryDeleteItemGroup" in bridge
    assert "window.__factoryCreateItemGroup" in stock
    assert "window.__factoryInventoryMutation" in stock
    assert "saveStockInventoryUnit" in stock
    assert "async function inventoryMastersForm" not in app
    assert "async function saveInventoryGroup" not in app



def test_geo_add_waits_for_database_confirmation_and_rolls_back_when_offline():
    source = (ROOT / "legacy/js/app.js").read_text(encoding="utf-8")
    start = source.index("async function geoAdd")
    end = source.index("const rdA", start)
    body = source[start:end]
    assert "await persistFactoryMutation" in body
    assert "S.geo=before" in body
    assert "sv();" not in body
    assert "تعذر حفظ المحافظة أو المدينة" in body
