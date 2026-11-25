from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = (ROOT / "legacy" / "js" / "app.js").read_text(encoding="utf-8")


def _function(name: str, next_marker: str) -> str:
    start = APP.index(f"function {name}(")
    end = APP.index(next_marker, start)
    return APP[start:end]


def test_new_partner_dialog_reads_fields_from_its_own_root():
    save = _function("saveP", "/* ---- vouchers:")
    assert 'document.getElementById("partner-form-dialog")' in save
    assert "root=dialog||ACT||document" in save
    assert "q=selector=>root.querySelector(selector)" in save
    assert "rdA(root)" in save
    assert "factoryEnhanceCombos(dlg)" in _function("pForm", "function closePartnerDialog")
    assert '$("#b1")' not in save
    assert '$("#b2")' not in save


def test_partner_address_and_city_controls_work_inside_the_dialog():
    assert 'const partnerFormRoot=()=>document.getElementById("partner-form-dialog")||ACT||document' in APP
    assert "gvChg=(c,root)=>{root=root||partnerFormRoot()" in APP
    geo = _function("geoAdd", "/* ===== customers / suppliers")
    assert "const root=partnerFormRoot()" in geo
    assert 'root.querySelector("#gv")' in geo
    assert "gvChg(c,root)" in geo
    city_start = APP.index("gvChg=(c,root)=>")
    city_end = APP.index("\\nfunction geoAdd", city_start)
    assert "factoryEnhanceCombos(root)" in APP[city_start:city_end]
    assert "const rdA=(root)=>{root=root||partnerFormRoot()" in APP


def test_partner_dialog_confirms_before_discarding_unsaved_fields():
    assert 'dlg.addEventListener("input",()=>{dlg.dataset.dirty="1"})' in APP
    assert 'dlg.addEventListener("change",()=>{dlg.dataset.dirty="1"})' in APP
    assert 'dlg.addEventListener("cancel",event=>{event.preventDefault();closePartnerDialog()})' in APP
    assert 'if(event.target===dlg)closePartnerDialog()' in APP
    close = _function("closePartnerDialog", "/* Suspending a partner")
    assert 'dlg.dataset.dirty==="1"' in close
    assert 'confirm("لديك بيانات غير محفوظة. هل تريد إغلاق النموذج دون حفظ؟")' in close
    save = _function("saveP", "/* ---- vouchers:")
    assert "if(dialog)closePartnerDialog(true)" in save


def test_partner_edit_form_keeps_the_existing_tab_flow():
    form = _function("pForm", "function closePartnerDialog")
    assert 'sh(fields,title,{modal:true,partner:true})' in form
    assert 'dlg.showModal()' in form
    save = _function("saveP", "/* ---- vouchers:")
    assert "cl();" in save
