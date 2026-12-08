from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DASHBOARD = ROOT / "legacy/js/ui/screens/dashboard.js"


def read(relative_path: str) -> str:
    return (ROOT / relative_path).read_text(encoding="utf-8")


def test_dashboard_kpis_use_accounting_scoped_sources():
    source = DASHBOARD.read_text(encoding="utf-8")

    # Cash flow must be derived from cash/bank accounts, not every ledger line.
    assert "const cashAccountIds = new Set(accts()" in source
    assert "cashAccountIds.has(String(line.a))" in source
    assert "account.cash || hasCashAncestor(account)" in source

    # Tax indicators are net of the corresponding returns.
    assert "d.t === 'sret' ? -1 : 1" in source
    assert "d.t === 'pret' ? -1 : 1" in source

    # Counts and stock alerts use the actual legacy state shape and stock map.
    assert "partners().filter((partner) => partner.c).length" in source
    assert "partners().filter((partner) => partner.s).length" in source
    assert "const lowStock = lowStockItems().length;" in source
    assert "return min > 0 && qty <= min;" in source


def test_dashboard_does_not_label_proxy_values_as_financial_totals():
    source = DASHBOARD.read_text(encoding="utf-8")

    # Sales less purchases is not gross profit/COGS.
    assert "kGrossProfit" not in source
    assert "grossProfit" not in source

    # These tiles are explicitly named for the measures they actually compute.
    assert "صافي أرصدة العملاء والموردين" in source
    assert "حركات المخزون" in source
    assert "إيصالات الإنتاج" in source
    assert "عدد الحركات في الفترة المحددة" in source


def test_summary_document_metrics_ignore_unposted_invoices_and_respect_both_date_bounds():
    source = (Path(__file__).resolve().parents[1] / "legacy/js/ui/screens/home.js").read_text(encoding="utf-8")

    assert 'const isPostedInvoice=d=>["issued","partially_paid","paid"]' in source
    assert 'const docsInRange=(S.docs||[]).filter(d=>isPostedInvoice(d)&&inRange(d.date||d.d))' in source
    assert 'const docsCount=docsInRange.length' in source
    assert 'const purchases=docsInRange.filter(d=>d.t==="pur")' in source
    assert 'const sumDocs=type=>docsInRange.filter(d=>d.t===type)' in source
    assert 'const saleDocs=docsInRange.filter(d=>d.t==="sale")' in source


def test_home_summary_and_dashboard_share_the_same_hierarchical_cash_balance():
    app = read("legacy/js/app.js")
    home = read("legacy/js/ui/screens/home.js")
    dashboard = read("legacy/js/ui/screens/dashboard.js")
    assert "window.factoryCashBalanceAt = function(to)" in app
    assert 'accounts.filter(a=>String(a.parentId||"")===key)' in app
    assert "accounts.filter(a=>a.cash&&!hasCashAncestor(a))" in app
    assert "window.factoryCashBalanceAt(to)" in home
    assert "window.factoryCashBalanceAt(to)" in dashboard
    assert 'const inventory=(S.items||[]).reduce((n,item)=>n+(Number(item.val)||0),0)' in home
    assert 'const stockValue = items().reduce((n, it) => n + (Number(it.val) || 0), 0)' in dashboard
    assert "pbal(p.id)" in home
    assert "pbal(p.id)" in dashboard
    assert "const profit=income-expenses" in home
    assert "const netProfit = income - expense" in dashboard


def test_dashboard_chart_drilldown_totals_match_posted_documents_and_return_signs():
    source = DASHBOARD.read_text(encoding="utf-8")

    # Both the bars and their drill-down rows must use the same posted-document
    # population, selected date bounds, and negative return convention.
    assert "function docTotal(type, from, to)" in source
    doc_total = source[source.index("function docTotal(type, from, to)"):source.index("function childrenOf", source.index("function docTotal(type, from, to)"))]
    bucket_docs = source[source.index("function bucketDocuments(kind, from, to)"):source.index("function bucketMovements", source.index("function bucketDocuments(kind, from, to)"))]
    series_start = source.index("salesPurchasesSeries() {")
    series = source[series_start:source.index("function purchasesByWarehouseClass", series_start)]
    drilldown = source[source.index("function bucketDrillHtml"):source.index("function openBucketDrill", source.index("function bucketDrillHtml"))]
    assert "return postedDocs()" in doc_total
    assert "d.date >= from" in doc_total and "d.date <= to" in doc_total
    assert "return postedDocs()" in bucket_docs
    assert "kind === 'purchases' ? 'pret' : 'sret'" in bucket_docs
    assert "signed: d.t === negative ? -(Number(d.total) || 0)" in bucket_docs
    assert "docTotal('sale', b.from, b.to) - docTotal('sret', b.from, b.to)" in series
    assert "docTotal('pur', b.from, b.to) - docTotal('pret', b.from, b.to)" in series
    assert "docRows.reduce((sum, d) => sum + d.signed, 0)" in drilldown


def test_dashboard_donut_percent_labels_stay_inside_the_ring_and_skip_short_arcs():
    source = DASHBOARD.read_text(encoding="utf-8")
    css = (DASHBOARD.parents[3] / "css/screens/dashboard.css").read_text(encoding="utf-8")
    donut = source[source.index("function donutChart"):source.index("function agingChart", source.index("function donutChart"))]

    assert "const SIZE = 168, cx = SIZE / 2, cy = SIZE / 2, R = 74, r0 = 42;" in donut
    assert "const PCT_FONT = 10;" in donut
    assert "if (pct >= 8)" in donut
    assert "const halfW = (label.length * PCT_FONT * 0.85) / 2;" in donut
    assert "const midR = Math.min((R + r0) / 2 + 4, R - 1.5 - halfDiag);" in donut
    assert "if (midR >= r0 && arcLen >= halfW * 2 + 4)" in donut
    assert ".dash-donut-legend li{display:grid;grid-template-columns:10px minmax(0,1fr) auto" in css
    assert "@media(max-width:420px)" in css
    assert ".dash-donut-name{display:block}" in css
