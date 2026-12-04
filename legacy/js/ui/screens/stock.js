/* MSFactory UI — inventory and warehouse screen renderer. */
function itemGroupForm(){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const groups=Array.isArray(S.itemGroups)?S.itemGroups:[];
 const options='<option value="">بدون مجموعة رئيسية</option>'+U(groups,g=>'<option value="'+g.id+'">'+factoryEsc(g.name_ar||g.name||"")+'</option>').join("");
 const list=groups.map(g=>{const id=Number(g.id);return '<div class="factory-item-group-row"><div class="factory-item-group-copy"><span>'+factoryEsc(g.name_ar||g.name||"")+'</span><small>'+(g.parent_id?'مجموعة فرعية':'مجموعة رئيسية')+'</small></div><div class="factory-item-group-actions"><button type="button" class="g" onclick="editStockItemGroup('+id+')">تعديل</button><button type="button" class="g danger" onclick="deleteStockItemGroup('+id+')">حذف</button></div></div>';}).join("")||'<p class="muted">لا توجد مجموعات أصناف حتى الآن.</p>';
 const units=(Array.isArray(S.units)?S.units:[]).map(unit=>'<div class="factory-item-group-row"><div class="factory-item-group-copy"><span>'+factoryEsc(unit.name_ar||unit.name||"")+'</span><small dir="ltr">'+factoryEsc(unit.code||"")+(unit.is_active===false?' · موقوفة':'')+'</small></div><div class="factory-item-group-actions"><button type="button" class="g" onclick="editStockInventoryUnit('+Number(unit.id)+')">تعديل</button><button type="button" class="g" onclick="toggleStockInventoryUnit('+Number(unit.id)+','+(unit.is_active===false?'true':'false')+')">'+(unit.is_active===false?'تفعيل':'إيقاف')+'</button></div></div>').join("")||'<p class="muted">لا توجد وحدات قياس حتى الآن.</p>';
 sh('<h3>إدارة مجموعات الأصناف ووحدات القياس</h3><div class="factory-item-groups-list">'+list+'</div><div class="factory-item-group-form"><label>اسم المجموعة<input id="factory-item-group-name" maxlength="120" placeholder="مثال: أقمشة"></label><label>المجموعة الرئيسية<select id="factory-item-group-parent">'+options+'</select></label><div class="row fpage-actions"><button type="button" onclick="saveItemGroup()">إضافة المجموعة</button></div></div><section class="factory-item-units"><h4>وحدات القياس</h4><div class="factory-item-groups-list">'+units+'</div><div class="factory-item-group-form"><label>كود الوحدة<input id="factory-unit-code" dir="ltr" maxlength="24" placeholder="PCS"></label><label>اسم الوحدة بالعربية<input id="factory-unit-name" maxlength="80" placeholder="قطعة"></label><label>الاسم بالإنجليزية (اختياري)<input id="factory-unit-name-en" maxlength="80" placeholder="Piece"></label><div class="row fpage-actions"><button type="button" onclick="saveStockInventoryUnit()">إضافة الوحدة</button>'+bk+'</div></div></section>');
 $("#factory-item-group-name")?.focus();
}
async function editStockItemGroup(id){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const group=(S.itemGroups||[]).find(g=>Number(g.id)===Number(id));if(!group)return;
 const name=prompt("اسم مجموعة الأصناف",group.name_ar||group.name||"");
 if(name===null)return;
 const cleanName=String(name).trim();
 if(!cleanName){toast("اكتب اسم المجموعة");return;}
 const duplicate=(S.itemGroups||[]).some(g=>Number(g.id)!==Number(id)&&String(g.name_ar||g.name||"").trim().toLocaleLowerCase("ar")===cleanName.toLocaleLowerCase("ar")&&Number(g.parent_id||0)===Number(group.parent_id||0));
 if(duplicate){toast("اسم المجموعة موجود بالفعل داخل نفس المستوى");return;}
 try{
  if(typeof window.__factoryUpdateItemGroup!=="function")throw new Error("خدمة تعديل المجموعات غير جاهزة");
  const updated=await window.__factoryUpdateItemGroup({id:Number(id),name:cleanName,parent_id:group.parent_id||null});
  if(!updated?.id)return;
  toast("تم تعديل المجموعة");
  cl();itemGroupForm();
 }catch(error){toast(error?.message||"تعذر تعديل المجموعة");}
}
async function deleteStockItemGroup(id){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const group=(S.itemGroups||[]).find(g=>Number(g.id)===Number(id));if(!group)return;
 const hasItems=(S.items||[]).some(item=>Number(item.groupId||item.group_id)===Number(id));
 const hasChildren=(S.itemGroups||[]).some(child=>Number(child.parent_id)===Number(id));
 if(hasItems||hasChildren){toast("لا يمكن حذف مجموعة مرتبطة بأصناف أو مجموعات فرعية");return;}
 if(!confirm("حذف مجموعة الأصناف «"+(group.name_ar||group.name||"")+"»؟"))return;
 try{
  if(typeof window.__factoryDeleteItemGroup!=="function")throw new Error("خدمة حذف المجموعات غير جاهزة");
  const result=await window.__factoryDeleteItemGroup(id);
  if(result===false)return;
  toast("تم حذف المجموعة");
  cl();itemGroupForm();
 }catch(error){
  const message=String(error?.message||"");
  toast(/Cannot delete a group|23503/i.test(message)?"لا يمكن حذف مجموعة مرتبطة بأصناف أو مجموعات فرعية":message||"تعذر حذف المجموعة");
 }
}
window.editStockItemGroup=editStockItemGroup;
window.deleteStockItemGroup=deleteStockItemGroup;

async function saveItemGroup(){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const name=$("#factory-item-group-name")?.value.trim()||"";
 const parentValue=$("#factory-item-group-parent")?.value||"";
 const parent_id=parentValue?Number(parentValue):null;
 if(!name){toast("اكتب اسم المجموعة");return;}
 const duplicate=(S.itemGroups||[]).some(g=>String(g.name_ar||g.name||"").trim().toLocaleLowerCase("ar")===name.toLocaleLowerCase("ar")&&Number(g.parent_id||0)===Number(parent_id||0));
 if(duplicate){toast("اسم المجموعة موجود بالفعل داخل نفس المستوى");return;}
 const button=document.querySelector(".factory-item-group-form .fpage-actions button");
 if(button)button.disabled=true;
 try{
  if(typeof window.__factoryCreateItemGroup!=="function")throw new Error("خدمة إضافة المجموعات غير جاهزة");
  const created=await window.__factoryCreateItemGroup({name,parent_id});
  if(!created?.id)throw new Error("لم يتم حفظ المجموعة");
  toast("تمت إضافة المجموعة");
  cl();render();
 }catch(error){
  toast(error?.message||"تعذر إضافة المجموعة");
 }finally{
  if(button)button.disabled=false;
 }
}

async function saveStockInventoryUnit(){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const code=$("#factory-unit-code")?.value.trim().toUpperCase()||"",name=$("#factory-unit-name")?.value.trim()||"",nameEn=$("#factory-unit-name-en")?.value.trim()||name;
 if(!code||!name){toast("أدخل كود الوحدة واسمها");return;}
 if((S.units||[]).some(unit=>String(unit.code||"").toUpperCase()===code)){toast("كود الوحدة موجود بالفعل");return;}
 try{
  if(typeof window.__factoryInventoryMutation!=="function")throw new Error("خدمة إدارة وحدات القياس غير جاهزة");
  const result=await window.__factoryInventoryMutation("/inventory/units","POST",{code,name:nameEn,name_ar:name});
  if(result===false)return;
  await refreshInventoryMasters();
  itemGroupForm();
  toast("تمت إضافة وحدة القياس");
 }catch(error){toast(error?.message||"تعذر حفظ وحدة القياس");}
}
async function editStockInventoryUnit(id){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 const row=(S.units||[]).find(unit=>Number(unit.id)===Number(id));if(!row)return;
 const name=prompt("اسم الوحدة بالعربية",row.name_ar||row.name||"");if(name===null)return;
 const code=prompt("كود الوحدة",row.code||"");if(code===null)return;
 const cleanName=String(name).trim(),cleanCode=String(code).trim().toUpperCase();
 if(!cleanName||!cleanCode){toast("اسم الوحدة وكودها مطلوبان");return;}
 if((S.units||[]).some(unit=>Number(unit.id)!==Number(id)&&String(unit.code||"").toUpperCase()===cleanCode)){toast("كود الوحدة مستخدم بالفعل");return;}
 try{
  if(typeof window.__factoryInventoryMutation!=="function")throw new Error("خدمة إدارة وحدات القياس غير جاهزة");
  const result=await window.__factoryInventoryMutation("/inventory/units/"+Number(id),"PATCH",{name:row.name||cleanName,name_ar:cleanName,code:cleanCode});
  if(result===false)return;
  await refreshInventoryMasters();
  itemGroupForm();
  toast("تم تعديل وحدة القياس");
 }catch(error){toast(error?.message||"تعذر تعديل وحدة القياس");}
}
async function toggleStockInventoryUnit(id,active){
 if(!(window.factoryCanManageItemGroups?.()??can("edit")))return;
 try{
  if(typeof window.__factoryInventoryMutation!=="function")throw new Error("خدمة إدارة وحدات القياس غير جاهزة");
  const result=await window.__factoryInventoryMutation("/inventory/units/"+Number(id),"PATCH",{is_active:!!active});
  if(result===false)return;
  await refreshInventoryMasters();
  itemGroupForm();
  toast(active?"تم تفعيل وحدة القياس":"تم إيقاف وحدة القياس");
 }catch(error){toast(error?.message||"تعذر تغيير حالة وحدة القياس");}
}
window.editStockInventoryUnit=editStockInventoryUnit;
window.toggleStockInventoryUnit=toggleStockInventoryUnit;
window.saveStockInventoryUnit=saveStockInventoryUnit;

window.itemGroupForm=itemGroupForm;
window.saveItemGroup=saveItemGroup;

function factoryRenderStockScreen(){
 const x=SF,wids=x.wh?[+x.wh,...whDescendants(+x.wh).map(w=>+w.id)]:null;
 const quantity=item=>wids?wids.reduce((n,id)=>n+stockAt(item,id),0):tq(item);
 const value=item=>wids?wids.reduce((n,id)=>n+stockValueAt(item,id),0):Number(item.val)||0;
 const matches=item=>!x.nm||ci(item.name,x.nm)||ci(item.sku,x.nm)||ci(item.model,x.nm)||(S.codes||[]).some(code=>String(code.iid)===String(item.id)&&ci(code.code,x.nm))||ci(item.barcode,x.nm);
 const inGroup=item=>!x.grp||String(item.groupId||"")===String(x.grp);
 const items=(S.items||[]).filter(item=>(!wids||quantity(item)!==0||wids.includes(Number(item.wh)))&&matches(item)&&inGroup(item)&&(x.b1===""||Number(item.buy)>=Number(x.b1))&&(x.b2===""||Number(item.buy)<=Number(x.b2))&&(x.q1===""||quantity(item)>=Number(x.q1))&&(x.q2===""||quantity(item)<=Number(x.q2))).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"ar"));
 const locations=item=>{
  let found=(S.wh||[]).filter(warehouse=>(!wids||wids.includes(Number(warehouse.id)))&&stockAt(item,warehouse.id)>.0001);
  if(!found.length&&item.wh){const fallback=S.wh.find(warehouse=>Number(warehouse.id)===Number(item.wh));if(fallback)found=[fallback];}
  const roots=[...new Map(found.map(warehouse=>{let node=warehouse,seen=new Set();while(node?.parentId&&!seen.has(String(node.id))){seen.add(String(node.id));const parent=S.wh.find(candidate=>String(candidate.id)===String(node.parentId));if(!parent)break;node=parent;}return [String(node?.id||warehouse.id),node||warehouse];})).values()];
  return {main:roots.map(warehouse=>warehouse.name).join("، ")||"—",sub:found.filter(warehouse=>roots.some(root=>String(root.id)!==String(warehouse.id))).map(warehouse=>whPath(warehouse.id)).join("، ")||"—"};
 };
 const rows=items.map(item=>{
  const qty=quantity(item),amount=value(item),location=locations(item),unitCost=qty>.0001?amount/qty:av(item);
  const search=[item.name,item.sku,item.model,item.barcode,...(S.codes||[]).filter(code=>String(code.iid)===String(item.id)).map(code=>code.code),location.main,location.sub].filter(Boolean).join(" ");
  return '<tr data-factory-search-text="'+factoryEsc(search)+'"><td>'+factoryEsc(item.name||"—")+'</td><td>'+factoryEsc(location.main)+'</td><td>'+factoryEsc(location.sub)+'</td><td>'+factoryEsc(item.unit||"—")+'</td><td class="factory-ledger-number">'+qf(qty)+'</td><td class="factory-ledger-number">'+f(unitCost)+'</td><td class="factory-ledger-number">'+f(amount)+'</td><td class="factory-action-column"><span class="factory-row-actions"><button type="button" class="g factory-icon-action" title="عرض توزيع المخزون" aria-label="عرض توزيع المخزون" onclick="showWarehouseBalances('+Number(item.id)+')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V5l9-3 9 3v15M3 9h18M3 14h18M8 9v11m8-11v11"/></svg></button><button type="button" class="g factory-icon-action" title="عرض حركة الصنف" aria-label="عرض حركة الصنف" onclick="drillItem('+Number(item.id)+')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h12m-4-4 4 4-4 4M20 17H8m4-4-4 4 4 4"/></svg></button>'+(can("edit")?'<button type="button" class="g factory-icon-action" title="تعديل الصنف" aria-label="تعديل الصنف" onclick="itemForm('+Number(item.id)+')">✎</button>':'')+'</span></td><td>'+factoryEsc(item.sku||"—")+'</td><td>'+factoryEsc(item.model||"—")+'</td><td>'+factoryEsc(item.barcode||(S.codes||[]).filter(code=>String(code.iid)===String(item.id)).map(code=>code.code).join("، ")||"—")+'</td></tr>';
 }).join("");
 const filter='<div class="card factory-stock-filter"><div class="factory-stock-filter-main"><label>بحث في الصنف أو الكود<input type="search" value="'+factoryEsc(x.nm||"")+'" placeholder="اسم الصنف أو الكود أو الباركود" onchange="SF.nm=this.value;render()"></label><label>المخزن<select onchange="SF.wh=this.value;render()"><option value="">كل المخازن</option>'+U(S.wh||[],warehouse=>'<option value="'+Number(warehouse.id)+'" '+(String(x.wh)===String(warehouse.id)?"selected":"")+'>'+factoryEsc(whName(warehouse.id))+'</option>')+'</select></label><label>مجموعة الأصناف<select onchange="SF.grp=this.value;render()"><option value="">كل المجموعات</option>'+U(S.itemGroups||[],group=>'<option value="'+Number(group.id)+'" '+(String(x.grp)===String(group.id)?"selected":"")+'>'+factoryEsc(group.name_ar||group.name||"")+'</option>')+'</select></label><button type="button" class="g" onclick="resetStockFilters()">× مسح</button></div><details class="factory-stock-advanced"><summary>فلاتر إضافية (سعر الشراء والكمية)</summary><div class="factory-stock-filter-extra"><label>سعر الشراء من<input type="number" value="'+factoryEsc(x.b1)+'" onchange="SF.b1=this.value;render()"></label><label>سعر الشراء إلى<input type="number" value="'+factoryEsc(x.b2)+'" onchange="SF.b2=this.value;render()"></label><label>الكمية من<input type="number" value="'+factoryEsc(x.q1)+'" onchange="SF.q1=this.value;render()"></label><label>الكمية إلى<input type="number" value="'+factoryEsc(x.q2)+'" onchange="SF.q2=this.value;render()"></label></div></details></div>';
 const groupManagerButton=(window.factoryCanManageItemGroups?.()??can("edit"))?'<button type="button" class="g" onclick="itemGroupForm()">إدارة المجموعات</button>':'';
 const editActions=can("edit")?'<button type="button" class="g" onclick="recalc()">إعادة احتساب المخزون</button><button type="button" class="g" onclick="manualStockMoveForm()">حركة مخزون يدوية / تحويل بين مخزنين</button><button type="button" class="g" onclick="woForm()">تسجيل هالك</button><button type="button" class="g" onclick="wForm()">+ مخزن فرعي</button><button type="button" class="new" onclick="itemForm(0)">+ صنف جديد</button>':'';
 return ph(N.stock,groupManagerButton+editActions+'<button type="button" class="g" onclick="printAllStockLabels()">طباعة ملصقات الباركود</button><button type="button" class="g" onclick="stockScanOpen()">مسح باركود</button><button type="button" class="g" onclick="stockMovementChooser()">عرض حركة الصنف</button>')+filter+
 '<section class="card factory-stock-table-card"><div class="factory-panel-head"><b>رصيد المخزون</b><span>يظهر المخزن الرئيسي والفرعي الفعليان</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered factory-stock-table factory-summary-stock" data-summary-kind="stock"><thead><tr><th>الصنف</th><th>المخزن الرئيسي</th><th>المخزن الفرعي</th><th>الوحدة</th><th>الكمية</th><th>تكلفة الوحدة</th><th>قيمة المخزون</th><th class="factory-action-column">الإجراءات</th><th data-column-default-hidden="true">كود الصنف</th><th data-column-default-hidden="true">الموديل</th><th data-column-default-hidden="true">الباركود</th></tr></thead><tbody>'+(rows||'<tr><td colspan="11" class="mu">لا توجد أصناف مطابقة لخيارات البحث</td></tr>')+'</tbody></table></div></section>';
}
