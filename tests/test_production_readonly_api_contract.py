from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREVIEW_CONFIG = (ROOT / "legacy" / "api-config.js").read_text(encoding="utf-8")
PRODUCTION_CONFIG = (ROOT / "legacy" / "api-config.production.js").read_text(encoding="utf-8")
SUPABASE = (ROOT / "legacy" / "js" / "supabase.js").read_text(encoding="utf-8")
SETTINGS = (ROOT / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text(encoding="utf-8")
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")
WORKFLOW = (ROOT / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")


def test_preview_and_production_use_the_same_production_supabase_project():
    project_url = "https://wgdldjvmjrvpzqivauii.supabase.co"
    publishable_key = "sb_publishable_oZVoq2ST0dE46uMseGPY6g_wsXDb-zG"
    assert project_url in PREVIEW_CONFIG
    assert project_url in PRODUCTION_CONFIG
    assert publishable_key in PREVIEW_CONFIG
    assert publishable_key in PRODUCTION_CONFIG
    assert "lwdoxnetioqtgmkloygp.supabase.co" not in PREVIEW_CONFIG
    assert "service_role" not in PREVIEW_CONFIG
    assert "sb_secret_" not in PREVIEW_CONFIG


def test_preview_uses_the_normal_authenticated_supabase_client_for_reads_and_writes():
    assert "export const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey" in SUPABASE
    assert "supabase.rpc('factory_load_bootstrap'" in SUPABASE
    assert "productionReadOnlyRequest" not in SUPABASE
    assert "MSFACTORY_PRODUCTION_READ_ONLY" not in SUPABASE
    assert "factoryConnectProductionReadOnly" not in SUPABASE
    assert "تم منع أي عملية تعديل" not in SUPABASE
    assert "MSFACTORY_PRODUCTION_READ_ONLY" not in APP
    assert "factoryProductionReadOnlyForm" not in SETTINGS
    assert "بيانات Production (قراءة فقط)" not in SETTINGS


def test_preview_deployment_fails_closed_unless_it_targets_production_with_a_public_key():
    assert "wgdldjvmjrvpzqivauii.supabase.co" in WORKFLOW
    assert "MSFACTORY_SUPABASE_PUBLISHABLE_KEY" in WORKFLOW
    assert "service_role" in WORKFLOW
    assert "sb_secret_" in WORKFLOW
    assert "lwdoxnetioqtgmkloygp.supabase.co" not in WORKFLOW
    assert "MSFACTORY_ENV: preview" in WORKFLOW
    assert "Verify the built Preview bundle targets Production" in WORKFLOW
    assert "dist/api-config.js" in WORKFLOW
