/* MSFactory UI — sidebar screen visibility and order editor. */
function factoryRenderScreenManagementScreen(withBack=false){
 SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||Object.keys(SIDEBAR_GROUP_TITLES);
 const editable=screensEditable(),hidden=screensHiddenCount(),shown=editable.length-hidden,canManage=canManageScreenVisibility();
 const groups=[...new Set(editable.map(t=>screensGroupOf(t[0])))];
 const row=t=>{
  const on=!screenHidden(t[0]);
  return '<label class="factory-screen-toggle" data-screen-row="'+t[0]+'"><input type="checkbox" class="factory-screen-check" value="'+t[0]+'" '+(on?"checked":"")+(canManage?"":" disabled aria-disabled=\"true\"")+'><span class="factory-screen-toggle-icon" aria-hidden="true">'+(t[1]||'')+'</span><span class="factory-screen-toggle-text"><b>'+factoryEsc(t[2])+'</b></span></label>';
 };
 const order='<section class="factory-layout-group"><h4>ترتيب مجموعات القائمة</h4><p class="mu">اختر رقم الترتيب أو استخدم أسهم التحريك.</p><div id="sidebar-order-rows">'+sidebarOrderRows()+'</div></section>';
 const summary='<section class="card factory-screens-summary"><div class="factory-panel-head"><b>الشاشات الظاهرة في القائمة الجانبية</b><span><b id="factory-screens-shown">'+shown+'</b> ظاهرة من '+editable.length+'</span></div><p class="mu">اختر الشاشات التي تريد رؤيتها في القائمة الجانبية. لوحة المعلومات والملخص والإعدادات تظل ظاهرة دائمًا حتى تستطيع الرجوع لهذه الشاشة.</p></section>';
 const visibility=groups.map(title=>{const items=editable.filter(t=>screensGroupOf(t[0])===title);return '<section class="card factory-screens-group"><div class="factory-panel-head"><b>'+title+'</b><span>'+items.filter(t=>!screenHidden(t[0])).length+' / '+items.length+'</span></div><div class="factory-screen-list">'+items.map(row).join('')+'</div></section>';}).join("");
 return ph("القائمة الجانبية",'<button type="button" class="g" onclick="screensShowAll()" '+(canManage?"":" disabled aria-disabled=\"true\"")+' >إظهار كل الشاشات</button>')+order+summary+visibility+'<div class="row fpage-actions"><button type="button" onclick="saveSidebarAndScreens()">حفظ</button>'+(withBack?bk:"")+'</div>';
}
