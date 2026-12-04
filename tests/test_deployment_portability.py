"""The frontends must be able to reach a backend on a different origin.

These cover the three things that break when the screens are hosted apart from
the API: where the client sends its calls, whether the browser accepts the
cross-origin response, and whether a threadless runtime can still serve startup.
"""
from __future__ import annotations

import os
import re
from pathlib import Path

import pytest

from app.api.v1 import bootstrap as bootstrap_module


def test_api_config_is_served_at_the_root(client):
    response = client.get("/api-config.js")

    assert response.status_code == 200
    assert "javascript" in response.headers["content-type"]
    # The frontends load this before their own modules, so it must define the
    # global they read rather than export anything.
    assert "MSFACTORY_SUPABASE_URL" in response.text
    assert "MSFACTORY_SUPABASE_PUBLISHABLE_KEY" in response.text
    assert "service_role" not in response.text


def test_api_config_points_to_a_valid_supabase_project(client):
    body = client.get("/api-config.js").text
    # This compatibility endpoint exposes only a project-specific public
    # Supabase URL/key; static Worker config parity is asserted separately below.
    match = re.search(
        r"MSFACTORY_SUPABASE_URL\s*=\s*['\"]https://([a-z0-9-]+)\.supabase\.co['\"]",
        body,
    )
    assert match, "Supabase URL must be a project-specific HTTPS endpoint"
    assert "sb_publishable_" in body
    assert "MSFACTORY_API_BASE" not in body
    assert "service_role" not in body


@pytest.mark.parametrize(
    "page", ["/app/index.html", "/app/auth.html", "/app/change-password.html"]
)
def test_every_legacy_page_loads_the_config_before_its_app(client, page):
    html = client.get(page).text

    assert "./api-config.js" in html
    assert "./js/config.js" in html
    # Config has to be in place before the module that reads it runs.
    assert html.index("api-config.js") < html.index("js/config.js")


def test_root_sends_visitors_to_the_app(client):
    """One application ships now, so the root must not serve a second one."""
    response = client.get("/", follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "/app/"


def test_showcase_tour_sends_visitors_to_the_app(client):
    """The old demo tour drove the retired SPA, so it now forwards to the app."""
    response = client.get("/showcase", follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "/app/"


def test_wildcard_origins_drop_credentials(client):
    """``*`` with credentials is rejected by browsers, so the two are exclusive."""
    response = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://msfactory.pages.dev",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "*"
    assert "access-control-allow-credentials" not in response.headers


def test_cors_kwargs_never_combine_wildcard_and_credentials():
    """The browser rejects that pair, so building the middleware must not."""
    from app.main import cors_kwargs

    wildcard = cors_kwargs(["*"])
    assert wildcard["allow_credentials"] is False

    explicit = cors_kwargs(["https://msfactory.pages.dev"])
    assert explicit["allow_credentials"] is True
    assert explicit["allow_origins"] == ["https://msfactory.pages.dev"]


def test_explicit_origin_is_echoed_and_foreign_origins_are_refused():
    # Build a second app view with an explicit allowlist: the real app's CORS
    # settings are frozen at import time.
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.testclient import TestClient

    from app.main import cors_kwargs

    probe = FastAPI()
    probe.add_middleware(CORSMiddleware, **cors_kwargs(["https://msfactory.pages.dev"]))

    @probe.post("/x")
    def _x():
        return {}

    with TestClient(probe) as client:
        allowed = client.options(
            "/x",
            headers={"Origin": "https://msfactory.pages.dev", "Access-Control-Request-Method": "POST"},
        )
        refused = client.options(
            "/x", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"}
        )

    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "https://msfactory.pages.dev"
    assert allowed.headers["access-control-allow-credentials"] == "true"
    assert refused.status_code == 400
    assert "access-control-allow-origin" not in refused.headers


def test_bootstrap_reads_sequentially_without_threads(monkeypatch):
    """Runtimes without threads must still produce the same payload shape."""
    seen: list[str] = []

    def fake_read(name, company_id, user_id):
        seen.append(name)
        if name == "snapshot":
            return {"items": [], "units": [], "warehouses": []}
        return [name]

    monkeypatch.setattr(bootstrap_module, "ThreadPoolExecutor", None)
    monkeypatch.setattr(bootstrap_module, "_read", fake_read)

    merged = bootstrap_module._read_all(["accounts", "snapshot", "team"], 1, 1)

    assert seen == ["accounts", "snapshot", "team"]
    assert sorted(merged) == ["accounts", "items", "team", "units", "warehouses"]


def test_bootstrap_fans_out_when_threads_exist(monkeypatch):
    seen: list[str] = []

    def fake_read(name, company_id, user_id):
        seen.append(name)
        if name == "snapshot":
            return {"items": [], "units": [], "warehouses": []}
        return [name]

    monkeypatch.setattr(bootstrap_module, "_read", fake_read)

    merged = bootstrap_module._read_all(["accounts", "snapshot", "team"], 1, 1)

    assert sorted(seen) == ["accounts", "snapshot", "team"]
    assert sorted(merged) == ["accounts", "items", "team", "units", "warehouses"]


def _request_with_headers(headers: dict[str, str]):
    from starlette.requests import Request

    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "headers": raw, "client": ("10.0.0.9", 1234)})


def test_forwarded_headers_are_ignored_by_default():
    """Without a trusted proxy in front, a client must not pick its own limit key."""
    from app.core.middleware import _client_ip

    request = _request_with_headers({"CF-Connecting-IP": "1.2.3.4"})

    assert _client_ip(request) == "10.0.0.9"


def test_forwarded_headers_are_used_when_trusted(monkeypatch):
    from app.core import middleware

    monkeypatch.setattr(middleware.settings, "trust_proxy_headers", True)

    assert middleware._client_ip(_request_with_headers({"CF-Connecting-IP": "1.2.3.4"})) == "1.2.3.4"
    assert middleware._client_ip(
        _request_with_headers({"X-Forwarded-For": "5.6.7.8, 10.0.0.1"})
    ) == "5.6.7.8"


def test_static_bundle_uses_paths_a_file_host_can_serve(tmp_path):
    """A file host has no /static prefix and no server-side substitution."""
    import subprocess

    root = Path(__file__).resolve().parents[1]
    dist = tmp_path / "dist"
    result = subprocess.run(
        ["bash", str(root / "scripts" / "build_static.sh")],
        capture_output=True,
        text=True,
        env={**os.environ, "DIST": str(dist)},
    )

    assert result.returncode == 0, result.stderr
    entry = (dist / "index.html").read_text()

    assert 'href="/static/' not in entry
    assert 'src="/static/' not in entry
    assert "__ASSET_VERSION__" not in entry
    assert (dist / "api-config.js").is_file()
    # One config file for both interfaces: the legacy pages climb to the root.
    assert 'src="../api-config.js"' in (dist / "app" / "index.html").read_text()
    assert not (dist / "app" / "api-config.js").exists()
    # The retired SPA must not be published: users would enter a second app.
    assert not (dist / "static").exists()


def test_supabase_transaction_pooler_disables_prepared_statements():
    """The pooler swaps backends per transaction, so psycopg must not prepare.

    Without this, the second query on a pooled connection fails with
    "prepared statement ... does not exist" — a failure that only appears in
    production, never on a local single-backend Postgres.
    """
    from app.core.config import Settings

    # _env_file=None keeps a developer's real .env from leaking into the case.
    pooled = Settings(
        _env_file=None,
        database_url="postgresql+psycopg://u:p@aws-0-eu-central-1.pooler.supabase.com:6543/postgres",
    )
    direct = Settings(
        _env_file=None, database_url="postgresql+psycopg://u:p@db.example.com:5432/postgres"
    )

    assert pooled.uses_transaction_pooler is True
    assert direct.uses_transaction_pooler is False


def _wrangler_config() -> dict:
    """The Wrangler file is JSONC; strip line comments before parsing."""
    import json
    import re

    root = Path(__file__).resolve().parents[1]
    raw = (root / "cloudflare" / "wrangler.jsonc").read_text()
    return json.loads(re.sub(r"^\s*//.*$", "", raw, flags=re.M))


def test_wrangler_is_static_assets_only():
    """The free deployment must not declare Containers, DOs, or paid bindings."""
    config = _wrangler_config()
    assert config["assets"]["directory"] == "../dist"
    assert "main" not in config
    assert "containers" not in config
    assert "durable_objects" not in config
    assert "hyperdrive" not in config


def test_wrangler_keeps_directory_index_serving():
    """`html_handling: "none"` makes / and /app/ return 404.

    The build publishes dist/index.html (a redirect to ./app/index.html) and
    dist/app/index.html. With html_handling set to "none", Workers Static Assets
    stops resolving a directory to its index.html, so both entry points returned
    a blank 404 and the app could not be opened at all. The default
    auto-trailing-slash handling serves them; leave it in place.
    """
    config = _wrangler_config()
    assert config["assets"].get("html_handling", "auto-trailing-slash") != "none"


def test_public_entry_point_resolves_to_a_real_document():
    """The redirect page and the app shell must both exist in the build output."""
    root = Path(__file__).resolve().parents[1]
    build = (root / "scripts" / "build_static.sh").read_text()

    assert "dist/index.html" in build
    assert "./app/index.html" in build


def test_supabase_stock_view_uses_its_natural_key_not_a_missing_id():
    """stock_on_hand is a view; ordering it by id breaks the whole bootstrap."""
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "supabase.js").read_text()
    stock_branch = source.split("if (table === 'stock_on_hand') {", 1)[1].split(
        "} else if (orderBy !== 'id')", 1
    )[0]

    assert "order('variant_id'" in stock_branch
    assert "order('warehouse_id'" in stock_branch
    assert "order('id'" not in stock_branch


def test_supabase_read_bridge_does_not_fallback_to_retired_api_routes():
    """A PostgREST failure must be shown directly, not disguised as GET /accounts."""
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "read-bridge.js").read_text()

    assert "if (error) throw error;" in source
    assert "return fetchEach()" not in source
    assert "async function fetchEach()" not in source


def test_auth_page_resumes_existing_session_and_disables_public_signup():
    """Login only serves existing company members; public signup is absent."""
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "auth.js").read_text()
    page = (root / "legacy" / "auth.html").read_text()

    assert "async function resumeExistingSession()" in source
    assert "supabase.auth.getSession()" in source
    assert "getCurrentContext" not in source
    assert "ensureCompanyMembership" not in source
    assert "location.replace('index.html')" in source
    assert "void resumeExistingSession()" in source
    assert "auth-signup" not in page
    assert "auth-signup" not in source
    assert "supabase.auth.signUp(" not in source
    assert "create_company" not in source
    assert "جاهز لتسجيل الدخول" not in source
    assert 'input[type="email"]' in page
    # The Supabase SDK is bundled and served from the app origin. Loading it
    # from jsDelivr cost a phone nine extra round trips on every cold start,
    # so the login page must not reference a third-party CDN at all.
    assert "cdn.jsdelivr.net" not in page
    assert "cdn.jsdelivr.net" not in Path(root, "legacy/js/supabase.js").read_text(encoding="utf-8")
    assert Path(root, "legacy/vendor/supabase-js.mjs").is_file()
    assert "#auth-login" in page
    assert "#auth-forgot" in page
    assert '""    ' not in source


def test_stock_damage_bootstrap_returns_only_required_scalar_fields():
    """The consolidated RPC keeps damage rows lean and avoids ambiguous warehouse joins."""
    root = Path(__file__).resolve().parents[1]
    migration = (root / "supabase" / "migrations" / "20261125002004_factory_load_bootstrap.sql").read_text()

    assert "'damage_events'" in migration
    assert "'movement_date', d.movement_date" in migration
    assert "'total_cost', d.total_cost" in migration
    assert "'reason', d.reason" in migration
    assert "'reversed_at', d.reversed_at" in migration
    assert "source_warehouse:warehouses(" not in migration
    assert "damaged_warehouse:warehouses(" not in migration



def test_browser_context_uses_restored_session_without_extra_auth_network_lookup():
    """RLS validates the JWT on data requests; startup must not call auth.getUser()."""
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "supabase.js").read_text()
    context = source.split("export async function getCurrentContext", 1)[1].split(
        "const BOOTSTRAP_PAGE_SIZE", 1
    )[0]

    assert "supabase.auth.getSession()" in context
    assert "supabase.auth.getUser()" not in context
    assert ".eq('auth_user_id', user.id)" in context


def test_invoice_bootstrap_maps_variant_labels_in_linear_time():
    """Invoice lines should not scan every stock barcode for each line."""
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "read-bridge.js").read_text()
    mapper = source.split("function mapInvoices", 1)[1].split("/** Build", 1)[0]

    assert "variantLabelByKey" in mapper
    assert "variantLabelByKey.get(" in mapper
    assert "(codes || []).find(" not in mapper


def test_sign_out_uses_accessible_branded_confirmation_instead_of_native_confirm():
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "app.js").read_text()
    styles = (root / "legacy" / "css" / "style.css").read_text()

    assert "function factoryConfirmSignOut()" in source
    assert 'role="dialog"' in source
    assert 'aria-modal="true"' in source
    assert "async function signOutNow(skipConfirm=false)" in source
    assert "await factoryConfirmSignOut()" in source
    assert "factory-confirm-overlay" in styles
    assert "factory-confirm-actions" in styles
    assert 'confirm(LANGEN?"Sign out?"' not in source


def test_factory_bootstrap_uses_single_rls_invoker_rpc():
    root = Path(__file__).resolve().parents[1]
    client = (root / "legacy" / "js" / "supabase.js").read_text()
    migration = (root / "supabase" / "migrations" / "20261125002004_factory_load_bootstrap.sql").read_text()
    start = client.index("export function loadBootstrap")
    end = client.index("function parseBody", start)
    loader = client[start:end]

    assert "supabase.rpc('factory_load_bootstrap'" in loader
    assert "rows('accounts'" not in loader
    assert "rows('employee_profiles'" not in loader
    assert ".createSignedUrls(paths, 3600)" in client
    assert ".createSignedUrl(" not in client
    assert "SECURITY INVOKER" in migration
    assert "auth.uid()" in migration
    assert "GRANT EXECUTE ON FUNCTION public.factory_load_bootstrap(integer) TO authenticated" in migration
    assert "REVOKE ALL ON FUNCTION public.factory_load_bootstrap(integer) FROM PUBLIC" in migration


def test_manual_stock_movement_draws_layers_from_the_source_warehouse_only() -> None:
    """A transfer must cost from the source warehouse, not the whole company.

    The Python inventory repository scopes FIFO draws by warehouse, but the
    deployed app posts through this SQL RPC. It drew company-wide, so moving
    stock out of a cheap warehouse consumed a dearer warehouse's layers and
    both the cost of the movement and the remaining value were wrong.
    """
    root = Path(__file__).resolve().parent.parent
    sql = (root / "supabase" / "migrations" / "20261125002003_202611220023_manual_stock_movements.sql").read_text()

    draw = sql[sql.index("FOR v_layer IN") : sql.index("ORDER BY received_at,id FOR UPDATE")]
    assert "warehouse_id=v_source_wh" in draw, "the FIFO draw is not scoped to the source warehouse"
    assert "warehouse_id IS NULL" in draw, "layers written before warehouse scoping must stay usable"

    average = sql[sql.index("INTO v_total_qty,v_total_value") : sql.index("IF v_total_qty<v_qty")]
    assert "warehouse_id=v_source_wh" in average, "the weighted average must come from the source warehouse"
    weighted_average_update = sql[sql.index("IF v_method='weighted_average' THEN", sql.index("v_left:=v_qty")):]
    weighted_average_update = weighted_average_update[:weighted_average_update.index("END IF;")]
    assert "warehouse_id=v_source_wh" in weighted_average_update, "weighted-average revaluation must stay in the source warehouse"


def test_damage_write_off_draws_layers_from_the_source_warehouse_only() -> None:
    """A write-off costs the warehouse the goods actually left."""
    root = Path(__file__).resolve().parent.parent
    sql = (root / "supabase" / "migrations" / "20261125002019_stock_damage_source_warehouse_costing.sql").read_text()

    draw = sql[sql.index("FOR v_layer IN") : sql.index("ORDER BY received_at,id FOR UPDATE")]
    assert "warehouse_id=v_source_wh" in draw, "the FIFO draw is not scoped to the source warehouse"
    assert "warehouse_id IS NULL" in draw, "layers written before warehouse scoping must stay usable"


def test_live_screen_definitions_keep_their_entry_points():
    """The live definition of a redefined screen must keep its entry points.

    app.js defines several screen builders twice (vStock at ~583 and ~3344,
    vBank at ~1238 and ~3248, and others) and only the last one runs. Adding a
    button to the first definition therefore does nothing, which is how the
    stock-movement form and the cash-transfer entry point both went missing.
    These assertions pin the entry points to the definition that actually runs.
    """
    root = Path(__file__).resolve().parents[1]
    source = (root / "legacy" / "js" / "app.js").read_text()

    def live_definition(name: str) -> str:
        """Text of the last definition of `name`, up to the next top-level definition."""
        starts = [
            match.end()
            for match in re.finditer(
                rf"^(?:function\s+{name}\s*\(|{name}\s*=\s*function)", source, re.M
            )
        ]
        assert starts, f"{name} is not defined"
        following = re.search(r"^(?:function\s+v[A-Z]|v[A-Z]\w*\s*=\s*function)", source[starts[-1]:], re.M)
        end = starts[-1] + following.start() if following else len(source)
        return source[starts[-1]:end]

    stock = live_definition("vStock")
    assert "factoryRenderStockScreen" in stock
    stock_screen = (root / "legacy" / "js" / "ui" / "screens" / "stock.js").read_text()
    assert "manualStockMoveForm()" in stock_screen
    assert "itemForm(" in stock_screen or "itemForm(" in source

    bank = live_definition("vBank")
    assert "factoryRenderBankScreen" in bank
    bank_screen = (root / "legacy" / "js" / "ui" / "screens" / "bank.js").read_text()
    assert "cashTransferForm()" in bank_screen
    assert "bForm()" in bank_screen

    # Settings entry points belong to the extracted settings screen component.
    settings = live_definition("vSet")
    assert "factoryRenderSettingsScreen" in settings
    settings_screen = (root / "legacy" / "js" / "ui" / "screens" / "settings.js").read_text()
    assert "sidebarOrderForm()" in settings_screen
    assert "go('screens')" in settings_screen

    # the transfer forms themselves must exist and post through the shared ledger
    assert "function cashTransferForm()" in source
    assert "function saveCashTransfer()" in source
    assert 'post(date,reference||no,desc,lines,"je",id,ts)' in source

def test_preview_deploy_rejects_refs_that_do_not_contain_main():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")

    assert "git fetch origin --no-tags +refs/heads/main:refs/remotes/origin/main +refs/heads/preview:refs/remotes/origin/preview" in source
    assert "git merge-base --is-ancestor origin/main \"$TESTED_SHA\"" in source
    assert "current_preview=\"$(git rev-parse origin/preview)\"" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source

def test_production_deploy_requires_current_main_and_live_supabase_target():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-production.yml").read_text(encoding="utf-8")

    assert "workflow_dispatch" not in source
    assert "github.event.workflow_run.event == 'push'" in source
    assert "github.event.workflow_run.head_branch == 'main'" in source
    assert "git merge-base --is-ancestor origin/main HEAD" in source
    assert "Reconfirm Main head immediately before Worker deployment" in source
    assert "Main advanced while Production migrations were being applied" in source
    assert "lwdoxnetioqtgmkloygp" in source
    assert "wgdldjvmjrvpzqivauii.supabase.co" in source
    assert "MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert 'grep -Fq "$MSFACTORY_CLOUDFLARE_ACCOUNT_ID" /tmp/cloudflare-whoami.txt' in source
    assert "Set the repository variable MSFACTORY_CLOUDFLARE_ACCOUNT_ID" in source
    assert "d6d9e923e57e3b039156162fc231617e" not in source
    assert "b104119c82a95a362525a2c1467cf7e0" not in source


def test_production_deploys_automatically_from_main_after_green_ci():
    """Main is the production source, promoted only once CI passed.

    A red CI run must never reach the deploy job, and a deploy must never be
    dispatched from any branch other than main.
    """
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-production.yml").read_text(encoding="utf-8")

    # Automatic promotion rides on the CI workflow finishing on main.
    assert "workflow_run:" in source
    assert 'workflows: ["CI"]' in source
    assert "branches: [main]" in source
    # Green-only: the conclusion is part of the job guard.
    assert "github.event.workflow_run.conclusion == 'success'" in source
    # The dead preview branch must no longer gate production.
    assert "preview/msfactory-mainline-2026-11-23" not in source
    assert 'ref="${{ github.event.workflow_run.head_branch }}"' in source
    assert 'if [ "$ref" != "main" ]' in source


def test_a_production_build_ships_the_production_supabase_target():
    """The checked-in config is the testing target, so the build must swap it.

    Shipping the testing project to production would write real books into a
    scratch database, so the swap is asserted in both the script and the gate.
    """
    root = Path(__file__).resolve().parents[1]
    script = (root / "scripts" / "build_static.sh").read_text(encoding="utf-8")
    prod_config = (root / "legacy" / "api-config.production.js").read_text(encoding="utf-8")
    workflow = (root / ".github" / "workflows" / "deploy-production.yml").read_text(encoding="utf-8")

    assert "MSFACTORY_ENV" in script
    assert "legacy/api-config.production.js" in script
    assert "wgdldjvmjrvpzqivauii.supabase.co" in prod_config
    assert "lwdoxnetioqtgmkloygp" not in prod_config
    # The workflow builds with the production env and re-checks the bundle.
    assert "MSFACTORY_ENV: production" in workflow
    assert 'grep -Fq "lwdoxnetioqtgmkloygp.supabase.co" dist/api-config.js' in workflow


def test_vendored_supabase_client_matches_locked_dependency_version():
    import json

    root = Path(__file__).resolve().parents[1]
    lock = json.loads((root / "cloudflare" / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/@supabase/supabase-js"]["version"]
    vendor = (root / "legacy" / "vendor" / "supabase-js.mjs").read_text(encoding="utf-8")

    assert f'var Li="{version}"' in vendor



def test_preview_requires_direct_production_database_access():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")
    config = (root / "legacy" / "api-config.js").read_text(encoding="utf-8")

    assert "wgdldjvmjrvpzqivauii.supabase.co" in source
    assert "MSFACTORY_SUPABASE_URL" in source
    assert "MSFACTORY_SUPABASE_PUBLISHABLE_KEY" in source
    assert "Preview must read and write through the verified Production Supabase project." in source
    assert "lwdoxnetioqtgmkloygp.supabase.co" not in config
    assert "service_role" not in config
    assert "sb_secret_" not in config


def test_preview_deploy_fails_when_cloudflare_token_is_missing():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")

    marker = 'if [ -z "$CLOUDFLARE_API_TOKEN" ]; then'
    start = source.index(marker)
    end = source.index("          fi", start)
    token_check = source[start:end]
    assert 'echo "::error::CLOUDFLARE_API_TOKEN is not configured' in token_check
    assert "exit 1" in token_check


def test_preview_deploy_only_triggers_after_green_ci_on_the_dedicated_preview_branch():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")
    ci = (root / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")

    assert "workflow_run:" in source
    assert 'workflows: ["CI"]' in source
    assert "branches: [preview]" in source
    assert "github.event.workflow_run.conclusion == 'success'" in source
    assert "github.event.workflow_run.event == 'push'" in source
    assert "github.event.workflow_run.head_branch == 'preview'" in source
    assert "ref: ${{ github.event.workflow_run.head_sha }}" in source
    assert 'if [ "$current_preview" != "$TESTED_SHA" ]' in source
    assert "This stale deployment is blocked" in source
    assert "Reconfirm Preview head immediately before applying Production migrations" in source
    assert "Reconfirm Preview head immediately before Worker deployment" in source
    assert "Preview advanced while Production migrations were being applied" in source
    assert "Preview changed during the build" in source
    assert "'preview'," in ci
    assert "on:\n  push:" not in source
    assert "preview/msfactory-mainline-2026-11-23" not in source
    assert "feature/msfactory-ui-rebuild-20261126" not in source
    assert "MSFACTORY_ENV: preview" in source


def test_ci_checks_out_the_exact_event_commit_sha():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    expected = "ref: ${{ github.event_name == 'pull_request' && github.event.pull_request.base.ref == 'preview' && github.sha || github.event.pull_request.head.sha || github.sha }}"
    assert source.count(expected) == 2
    assert "github.head_ref || github.ref" not in source

def test_preview_only_pr57_promotion_never_deploys_production():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-production.yml").read_text(encoding="utf-8")
    assert "!contains(github.event.workflow_run.head_commit.message, '[preview-only:PR-57]')" in source



def test_preview_deploy_only_triggers_on_the_dedicated_preview_branch():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "deploy-preview.yml").read_text(encoding="utf-8")

    assert "workflow_dispatch" not in source
    assert "workflow_run:" in source
    assert 'workflows: ["CI"]' in source
    assert "branches: [preview]" in source
    assert "github.event.workflow_run.conclusion == 'success'" in source
    assert "github.event.workflow_run.event == 'push'" in source
    assert "github.event.workflow_run.head_branch == 'preview'" in source
    assert "ref: ${{ github.event.workflow_run.head_sha }}" in source
    assert "preview/msfactory-mainline-2026-11-23" not in source
    assert "feature/msfactory-ui-rebuild-20261126" not in source
    assert "MSFACTORY_ENV: preview" in source


def test_ci_push_trigger_includes_feat_branch_pattern():
    root = Path(__file__).resolve().parents[1]
    source = (root / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "'feat/**'" in source



def test_preview_and_production_static_configs_both_target_verified_production_supabase():
    root = Path(__file__).resolve().parents[1]
    preview = (root / "legacy" / "api-config.js").read_text(encoding="utf-8")
    production = (root / "legacy" / "api-config.production.js").read_text(encoding="utf-8")
    build = (root / "scripts" / "build_static.sh").read_text(encoding="utf-8")

    expected_url = "https://wgdldjvmjrvpzqivauii.supabase.co"
    expected_key = "sb_publishable_oZVoq2ST0dE46uMseGPY6g_wsXDb-zG"
    for config in (preview, production):
        assert expected_url in config
        assert expected_key in config
        assert "service_role" not in config
        assert "sb_secret_" not in config
    assert 'preview) config_src="$root/legacy/api-config.js"' in build
    assert 'production) config_src="$root/legacy/api-config.production.js"' in build
