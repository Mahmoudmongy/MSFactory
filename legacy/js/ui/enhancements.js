/* MSFactory UI — shared DOM enhancements for tables, filters and forms. */
const factoryComboCleanupRegistry = new Set();
let factoryComboCleanupObserver = null;
function factoryRegisterComboCleanup(cleanup){
 factoryComboCleanupRegistry.add(cleanup);
 if(!factoryComboCleanupObserver&&document.body){
  factoryComboCleanupObserver=new MutationObserver(()=>{
   for(const check of [...factoryComboCleanupRegistry])check();
  });
  factoryComboCleanupObserver.observe(document.body,{childList:true,subtree:true});
 }
}
function factoryUnregisterComboCleanup(cleanup){
 factoryComboCleanupRegistry.delete(cleanup);
 if(!factoryComboCleanupRegistry.size&&factoryComboCleanupObserver){
  factoryComboCleanupObserver.disconnect();
  factoryComboCleanupObserver=null;
 }
}
function factoryEnhanceCombos(root){
 if(!root?.querySelectorAll)return;
 root.querySelectorAll("select:not(#who):not([multiple])").forEach(select=>{
  if(select.dataset.factoryCombo==="1")return;
  // The name-search enhancer already draws its own input for these selects.
  // Wrapping them here as well stacked two boxes on the same field.
  if(select.dataset.factorySearchReady==="1")return;
  if(select.disabled||select.closest("table")||select.closest("#top"))return;
  // A short, fixed list (paper size, orientation) gains nothing from a search
  // box: the wrapper added a second field and doubled the bar's height.
  if(select.id==="print-paper")return;
  if(select.options.length<2)return;
  select.dataset.factoryCombo="1";

  const wrap=document.createElement("div");wrap.className="fc";
  const input=document.createElement("input");
  input.type="text";input.className="fc-input";input.autocomplete="off";input.spellcheck=false;
  input.setAttribute("role","combobox");input.setAttribute("aria-expanded","false");
  // The proxy field stands in for the select, so it needs the select's prompt
  // as its own hint; otherwise an untouched picker reads as an empty box.
  const promptOption=select.options[0];
  if(promptOption&&promptOption.value==="")input.placeholder=(promptOption.textContent||"").trim();
  const list=document.createElement("ul");
  list.className="fc-list";list.setAttribute("role","listbox");list.hidden=true;

  const parent=select.parentNode;
  parent.insertBefore(wrap,select);
  wrap.append(input,select);
  list.dataset.factoryDropdownPortal='1';
  document.body.appendChild(list);
  select.classList.add("fc-native");

  let open=false,active=-1,picked=false;
  // The empty-valued first option is a prompt, not a choice. Copying its text
  // into the proxy turned every untouched picker into a filled-looking box.
  const label=()=>{const opt=select.options[select.selectedIndex];return opt&&opt.value!==""?(opt.textContent||"").trim():""};
  const syncInput=()=>{input.value=label()};

  const options=()=>[...select.options];
  const positionList=()=>{
   if(!open||list.hidden||!input.isConnected)return;
   const rect=input.getBoundingClientRect(),viewport=window.visualViewport,vw=viewport?.width||window.innerWidth,vh=viewport?.height||window.innerHeight;
   const width=Math.min(rect.width,Math.max(160,vw-16));
   const left=Math.max(8,Math.min(rect.left,vw-width-8));
   const below=Math.max(0,vh-rect.bottom-8),above=Math.max(0,rect.top-8);
   const estimated=Math.min(list.scrollHeight||280,280);
   const useAbove=below<Math.min(estimated,160)&&above>below;
   const available=Math.max(72,useAbove?above:below);
   const height=Math.min(280,available);
   list.style.position='fixed';list.style.zIndex='100150';
   list.style.left=left+'px';list.style.right='auto';
   list.style.width=width+'px';list.style.maxHeight=height+'px';
   list.style.top=(useAbove?Math.max(8,rect.top-height-4):Math.min(vh-height-8,rect.bottom+4))+'px';
  };
  const matches=query=>{
   const q=factorySearchNormalize(query.trim());
   return options().map((opt,index)=>({opt,index,text:(opt.textContent||"").trim()}))
    .filter(entry=>entry.opt.value!==""&&!entry.opt.disabled&&(!q||factorySearchNormalize(entry.text).includes(q)));
  };
  const highlight=next=>{
   const items=[...list.querySelectorAll(".fc-option")];
   if(!items.length){active=-1;return}
   active=Math.max(0,Math.min(items.length-1,next));
   items.forEach((el,i)=>el.classList.toggle("is-active",i===active));
   items[active]?.scrollIntoView({block:"nearest"});
  };
  const render=query=>{
   const rows=matches(query);
   list.innerHTML="";
   if(!rows.length){
    const empty=document.createElement("li");
    empty.className="fc-empty";empty.textContent="لا توجد نتائج";
    list.appendChild(empty);active=-1;
    if(open)requestAnimationFrame(positionList);
    return;
   }
   rows.forEach(({index,text})=>{
    const li=document.createElement("li");
    li.className="fc-option"+(index===select.selectedIndex?" is-selected":"");
    li.setAttribute("role","option");
    li.dataset.index=String(index);
    li.textContent=text;
    li.addEventListener("pointerdown",e=>{e.preventDefault();choose(index)});
    li.addEventListener("click",e=>{e.preventDefault();choose(index)});
    list.appendChild(li);
   });
   highlight(rows.findIndex(row=>row.index===select.selectedIndex));
   // The list is portalled to body so modal overflow cannot clip it. Reposition
   // after the options have been laid out, including when the search changes.
   if(open)requestAnimationFrame(positionList);
  };
  const choose=index=>{
   if(picked)return;
   picked=true;
   select.selectedIndex=index;
   syncInput();
   close();
   select.dispatchEvent(new Event("change",{bubbles:true}));
   setTimeout(()=>{picked=false},0);
  };
  const openList=()=>{
   if(open)return;
   open=true;list.hidden=false;input.setAttribute("aria-expanded","true");
   render(input.value===label()?"":input.value);
  };
  const close=()=>{
   if(!open)return;
   open=false;list.hidden=true;input.setAttribute("aria-expanded","false");
   active=-1;syncInput();
  };

  input.addEventListener("focus",()=>{openList();input.select()});
  input.addEventListener("click",openList);
  input.addEventListener("input",()=>{if(!open)openList();render(input.value)});
  input.addEventListener("keydown",event=>{
   if(event.key==="ArrowDown"){event.preventDefault();if(!open)openList();highlight(active+1)}
   else if(event.key==="ArrowUp"){event.preventDefault();if(!open)openList();highlight(active-1)}
   else if(event.key==="Enter"){
    const items=[...list.querySelectorAll(".fc-option")];
    if(open&&items.length){event.preventDefault();choose(Number(items[Math.max(0,active)].dataset.index))}
   }
   else if(event.key==="Escape"){if(open){event.preventDefault();close();input.blur()}}
  });
  input.addEventListener("blur",()=>{setTimeout(()=>{if(!picked)close()},120)});

  // Callers rebuild `select.innerHTML` in place; keep the visible field in step.
  const selectObserver=new MutationObserver(()=>{if(!open)syncInput();else render(input.value)});
  selectObserver.observe(select,{childList:true,subtree:true});
  select.addEventListener("change",()=>{if(!open)syncInput()});
  const onViewportChange=()=>requestAnimationFrame(positionList);
  document.addEventListener('scroll',onViewportChange,true);
  window.addEventListener('resize',onViewportChange);
  window.visualViewport?.addEventListener('resize',onViewportChange);
  window.visualViewport?.addEventListener('scroll',onViewportChange);
  const cleanupIfDetached=()=>{
   if(input.isConnected&&select.isConnected)return;
   list.remove();
   selectObserver.disconnect();
   document.removeEventListener('scroll',onViewportChange,true);
   window.removeEventListener('resize',onViewportChange);
   window.visualViewport?.removeEventListener('resize',onViewportChange);
   window.visualViewport?.removeEventListener('scroll',onViewportChange);
   factoryUnregisterComboCleanup(cleanupIfDetached);
  };
  factoryRegisterComboCleanup(cleanupIfDetached);

  syncInput();
 });
}



document.addEventListener("toggle",e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.classList.contains("summary-details")&&d.dataset.factoryDetailKey){try{localStorage.setItem(d.dataset.factoryDetailKey,d.open?"1":"0")}catch(_){}}},true);
/* The app writes straight to the database, so there is no sync queue to
   report and no sync screen to open. The header icon is a pure connection
   indicator: colour alone tells the user whether the app can reach the
   server, and it is not interactive. */
function factorySyncState(){
 const offline=!navigator.onLine||window.__factoryOfflineMode===true;
 if(window.__factoryDatabaseFirstFailed)return {state:"error",label:"تعذر الاتصال بقاعدة البيانات"};
 if(offline)return {state:"offline",label:"غير متصل بالإنترنت"};
 if(window.__factoryDatabaseFirstReady===true)return {state:"online",label:"متصل بالإنترنت"};
 return {state:"pending",label:"جارٍ التحقق من الاتصال"};
}
syncPage=function(){};
if(typeof netUp==="function")netUp();

function supplierShownBalance(p,supplierView){return supplierView?-pbal(p.id):pbal(p.id)}
/** Rows carry database ids here, so the lifecycle module can use them directly. */
async function partyToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.setActive("contact",Number(id),!!active);
}
async function partyRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("contact",Number(id));
}
/* The warehouse tree lives in a page tab, and render() only repaints screen
   tabs, so the tree is redrawn in place after the state refresh. */
function repaintWarehouseTree(){
 const box=((CUR&&CUR.el)||document).querySelector(".warehouse-tree");
 if(!box)return;
 box.innerHTML=warehouseTreeHtml(null,0);
}
async function warehouseToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 if(await api.setActive("warehouse",Number(id),!!active)!==false)repaintWarehouseTree();
}
async function warehouseRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("warehouse",Number(id));
}
async function accountToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.setActive("account",Number(id),!!active);
}
async function accountRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("account",Number(id));
}
/* Period filter panels start closed: on a phone the dates are the bulk of the
   screen, and most visits only read the statement. Opening is the user's
   action, so the state is remembered for this screen only, not across reloads. */
const FACTORY_STATEMENT_FILTERS={};
function factoryStatementFiltersOpen(key){return !!FACTORY_STATEMENT_FILTERS[key];}
function factorySetStatementFiltersOpen(key,open){
 FACTORY_STATEMENT_FILTERS[key]=!!open;
}
function togglePartnerStatementFilters(btn){
 const panel=document.querySelector("[data-partner-period-fields]");
 if(!panel)return;
 const open=panel.hidden;
 panel.hidden=!open;
 factorySetStatementFiltersOpen("partner",open);
 btn?.setAttribute("aria-expanded",String(open));
 if(btn)btn.textContent=open?"⌃ إخفاء الفترة":"⌄ تحديد الفترة";
 btn?.closest(".factory-partner-statement-filters")?.classList.toggle("is-open",open);
}
function factoryPartnerStatementKey(id){return "factory-partner-statement-period:"+String(id);}
function factoryPartnerStatementSaved(id){try{return JSON.parse(sessionStorage.getItem(factoryPartnerStatementKey(id))||"{}")||{};}catch(_){return {};}}
function rememberPartnerStatementPeriod(id){const from=$("#partner-statement-from")?.value||"",to=$("#partner-statement-to")?.value||"",saved=factoryPartnerStatementSaved(id);if(!partnerStatementValidPeriod(from,to)){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية، وتأكد من صحة التاريخين");return false;}try{sessionStorage.setItem(factoryPartnerStatementKey(id),JSON.stringify({from,to,kind:saved.kind||""}));}catch(_){}return true;}
function applyPartnerStatementPeriod(id){if(!rememberPartnerStatementPeriod(id))return;const saved=factoryPartnerStatementSaved(id);factorySetStatementFiltersOpen("partner",true);factoryDrillPartner(id,saved.from||"",saved.to||"",saved.kind||"");}
function clearPartnerStatementPeriod(id){const saved=factoryPartnerStatementSaved(id);try{sessionStorage.removeItem(factoryPartnerStatementKey(id));}catch(_){}factoryDrillPartner(id,"","",saved.kind||"");}
function factoryDrillPartner(id,from,to,kind){
 if(from==="customer"||from==="supplier"){kind=from;from=undefined;to=undefined;}
 const p=S.partners.find(x=>String(x.id)===String(id));if(!p)return;
 const saved=factoryPartnerStatementSaved(id);kind=kind||saved.kind||"";from=from===undefined?(saved.from||""):String(from||"");to=to===undefined?(saved.to||""):String(to||"");
 try{sessionStorage.setItem(factoryPartnerStatementKey(id),JSON.stringify({from,to,kind}));}catch(_){}
 const sign=partnerStatementSign(id,kind);
 const statement=partnerStatementPeriod(partnerStatementRows(id),from,to,sign);
 const signLabel=value=>partnerStatementDueLabel(value,sign);
 const body=[...statement.rows].reverse().map(row=>{
  const delta=row.statementDelta,debit=sign===-1?Math.max(0,delta):Math.max(0,-delta),credit=sign===-1?Math.max(0,-delta):Math.max(0,delta);
  return '<tr><td>'+dfm(row.d||(row.ts?lday(new Date(row.ts)):""))+'</td><td>'+factoryEsc(row.ref)+'</td><td>'+factoryEsc(row.type)+'</td><td><div class="factory-partner-statement-description" title="'+factoryEsc(row.detail)+'">'+factoryEsc(row.detail)+'</div></td><td>'+(debit>.005?f(debit):"—")+'</td><td>'+(credit>.005?f(credit):"—")+'</td><td style="'+(row.runningBalance<-.005?"color:#c0392b;":"")+'">'+f(row.runningBalance)+'</td><td>'+rb(row)+'</td></tr>';
 }).join("");
 const periodText=from||to?"الفترة المحددة: "+(from?dfm(from):"البداية")+" إلى "+(to?dfm(to):"آخر حركة"):"كامل الفترة";
 const header='<div class="ph"><h3>كشف حساب '+factoryEsc(pn(id))+'</h3><div class="row"><button type="button" class="g" onclick="stPrint('+Number(id)+','+jsArg(from)+','+jsArg(to)+','+jsArg(kind)+')">🖨️ طباعة / PDF</button><button type="button" class="g" onclick="stShare('+Number(id)+','+jsArg(from)+','+jsArg(to)+','+jsArg(kind)+')">مشاركة PDF</button>'+bk+'</div></div>';
 // Collapsed by default: the period is already stated, and the date fields
 // only take screen space on a phone until the user asks for them.
 const filtersOpen=factoryStatementFiltersOpen('partner');
 const filters='<section class="card factory-partner-statement-filters'+(filtersOpen?' is-open':'')+'">'+
  '<div class="factory-fin-period-heading"><span class="mu">'+factoryEsc(periodText)+'</span>'+
   '<button type="button" class="g" data-partner-period-toggle aria-expanded="'+filtersOpen+'" aria-controls="partner-statement-period-fields" onclick="togglePartnerStatementFilters(this)">'+(filtersOpen?"⌃ إخفاء الفترة":"⌄ تحديد الفترة")+'</button></div>'+
  '<div id="partner-statement-period-fields" class="factory-fin-filters" data-partner-period-fields '+(filtersOpen?'':'hidden')+'><label>من تاريخ<input id="partner-statement-from" type="date" value="'+factoryEsc(from)+'" max="'+factoryEsc(to)+'"></label><label>إلى تاريخ<input id="partner-statement-to" type="date" value="'+factoryEsc(to)+'" min="'+factoryEsc(from)+'"></label><button type="button" onclick="applyPartnerStatementPeriod('+Number(id)+')">تطبيق الفترة</button><button type="button" class="g" onclick="clearPartnerStatementPeriod('+Number(id)+')">مسح الفترة</button></div></section>';
 const summary='<section class="card factory-partner-statement-summary"><div><span>عدد الحركات</span><b>'+statement.rows.length+'</b></div><div><span>رصيد بداية الفترة</span><b class="'+(statement.opening<-.005?"neg":"")+'">'+f(statement.opening)+' ج.م</b><small>'+signLabel(statement.opening)+'</small></div><div><span>إجمالي المستحق من الطرف</span><b>'+f(statement.dueFromParty)+' ج.م</b></div><div><span>إجمالي المستحق للطرف</span><b>'+f(statement.dueToParty)+' ج.م</b></div><div><span>صافي حركة الفترة</span><b>'+f(statement.movementTotal)+' ج.م</b></div><div><span>الرصيد الختامي</span><b class="'+(statement.closing<-.005?"neg":"")+'">'+f(statement.closing)+' ج.م</b><small>'+signLabel(statement.closing)+'</small></div></section>';
 // The opening balance is the starting point of the balance column, so it is
 // shown under the movements. It stays inside tbody: the table tools move
 // footer rows back into tbody when sorting, which would empty a tfoot.
 const openingRow='<tr class="factory-statement-opening"><th colspan="6">رصيد بداية الفترة</th><th>'+f(statement.opening)+'</th><td></td></tr>';
 const closingRow='<tr class="factory-statement-closing"><th colspan="6">الرصيد الختامي</th><th>'+f(statement.closing)+'</th><td></td></tr>';
 const table='<div class="factory-table-scroll factory-partner-statement-table-scroll"><table class="l factory-partner-statement-table"><thead><tr><th>التاريخ</th><th>رقم المستند</th><th>نوع الحركة</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد الجاري</th><th>الإجراءات</th></tr></thead><tbody>'+(body||'<tr><td colspan="8" class="mu">لا توجد حركات في الفترة المحددة</td></tr>')+openingRow+closingRow+'</tbody></table></div>';
 sh(header+filters+summary+table);
}
drillPartner=factoryDrillPartner;

/* Account hierarchy */
function accountChildren(id){return S.accts.filter(a=>String(a.parentId||"")===String(id));}
function accountDescendants(id){const out=[];const walk=pid=>accountChildren(pid).forEach(a=>{if(out.some(x=>x.id==a.id))return;out.push(a);walk(a.id)});walk(id);return out;}


function toggleAccountTree(id){const k="factory-account-collapsed:"+id,current=localStorage.getItem(k);localStorage.setItem(k,current===null||current==="1"?"0":"1");render()}
function accountParentOptions(current){return S.accts.filter(a=>String(a.id)!==String(current)&&!accountDescendants(current).some(x=>String(x.id)===String(a.id))).map(a=>'<option value="'+factoryEsc(a.id)+'">'+factoryEsc(a.name)+'</option>').join("");}
function factoryAccForm(){sh('<h3>حساب جديد في شجرة الحسابات</h3><input id="bn" placeholder="اسم الحساب"><input id="bc" dir="ltr" placeholder="الكود"><select id="bt">'+Object.keys(TT).map(t=>'<option value="'+t+'">'+TT[t]+'</option>').join("")+'</select><label>الحساب الرئيسي (اختياري)</label><select id="bp"><option value="">حساب رئيسي</option>'+accountParentOptions(0)+'</select><label>العملة</label>'+curSel("bcu")+'<label><input type="checkbox" id="bk"> حساب نقدية / بنك</label><div class="row"><button onclick="saveAcc(0)">حفظ</button>'+bk+'</div>');}
accForm=factoryAccForm;

function factoryEditAcc(id){if(!can("edit"))return;const a=ac_(id);if(!a.id)return;sh('<h3>تعديل الحساب</h3><input id="an2" value="'+factoryEsc(a.name)+'" placeholder="اسم الحساب"><label>الحساب الرئيسي</label><select id="ap2"><option value="">حساب رئيسي</option>'+accountParentOptions(id)+'</select><div class="row"><button onclick="saveAccName('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#ap2").value=a.parentId||"";}
editAcc=factoryEditAcc;

function whChildren(id){return S.wh.filter(w=>String(w.parentId||"")===String(id||""));}
function whDescendants(id){const out=[];const walk=pid=>whChildren(pid).forEach(w=>{if(out.some(x=>x.id==w.id))return;out.push(w);walk(w.id)});walk(id);return out;}
function whName(id){const w=S.wh.find(x=>String(x.id)===String(id));return w?.name||"";}
function whPath(id,seen){const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return"";seen=seen||new Set();if(seen.has(String(id)))return w.name||"";seen.add(String(id));return w.parentId?whPath(w.parentId,seen)+" / "+(w.name||""):(w.name||"");}
function warehouseTreeHtml(parent,level){return S.wh.filter(w=>String(w.parentId||"")===String(parent||"")).map(w=>{const off=w.active===false,label=factoryEsc(w.name||"")+(off?' <span class="factory-partner-status inactive">موقوف</span>':""),act=can("edit")?(off?'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',true)">تفعيل</button>':'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',false)">إيقاف</button>'):"";return '<div class="warehouse-tree-row" style="padding-right:'+(level*22)+'px" data-warehouse-id="'+factoryEsc(w.id)+'" data-warehouse-level="'+level+'">📁 '+label+' <button class="g" onclick="editWh('+jsArg(String(w.id))+')">تعديل</button>'+act+'</div>'+warehouseTreeHtml(w.id,level+1);}).join("");}
function warehouseParentOptions(current){return S.wh.filter(w=>String(w.id)!==String(current)&&!whDescendants(current).some(x=>String(x.id)===String(w.id))).map(w=>'<option value="'+factoryEsc(w.id)+'">'+factoryEsc(whPath(w.id))+'</option>').join("");}
function factoryWForm(){sh('<h3>المخازن ومواقع التخزين</h3><p class="mu">يمكن إنشاء مخازن فرعية داخل مخازن فرعية بمستويات متعددة.</p><div class="warehouse-tree">'+warehouseTreeHtml(null,0)+'</div><hr><label>اسم المخزن / الموقع الجديد</label><input id="wn" placeholder="مثال: منتجات منتهية الصلاحية"><label>يتبع المخزن</label><select id="wnparent"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(0)+'</select><div class="row"><button onclick="addWh()">إضافة</button>'+bk+'</div>');}
wForm=factoryWForm;

function factoryEditWh(id){if(!can("edit"))return;const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return;sh('<h3>تعديل موقع التخزين</h3><input id="wn2" value="'+factoryEsc(w.name)+'"><label>يتبع المخزن</label><select id="wnparent2"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(id)+'</select><div class="row"><button onclick="saveWh('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#wnparent2").value=w.parentId||"";}
editWh=factoryEditWh;

function fillProductionMaterialItems(){const w=Number($("#materialWarehouse")?.value),select=$("#materialItem");if(!select)return;const allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);const items=S.items.filter(i=>allowed.has(String(i.wh)));select.innerHTML='<option value="">— اختر المادة —</option>'+items.map(i=>'<option value="'+i.id+'">'+factoryEsc(i.name)+' — '+factoryEsc(whPath(i.wh))+' ('+factoryEsc(i.unit)+')</option>').join("");if(!items.length)select.innerHTML='<option value="">لا توجد أصناف في هذا المخزن أو فروعه</option>';}
function addProductionMaterial(){const w=Number($("#materialWarehouse")?.value),iid=Number($("#materialItem")?.value),qty=Number($("#materialQty")?.value);if(!w||!iid||!Number.isFinite(qty)||qty<=0){toast("اختر المخزن والصنف واكتب كمية صحيحة");return}const item=it_(iid),allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);if(!item||!allowed.has(String(item.wh))){toast("الصنف لا يتبع المخزن المحدد أو أحد فروعه");return}PS.mats.push({iid,qty,wh:Number(item.wh)||w});$("#materialQty").value="";drawP();}
/* Normalize the actual action row generated by legacy forms. The older forms
   do not all carry a dedicated class, so identify it from the Save control. */
function factoryNormalizeFormActions(root){
 root.querySelectorAll(".fpage .row").forEach(row=>{
  if(row.dataset.factoryActionsNormalized==="1")return;
  const buttons=[...row.querySelectorAll(":scope > button")];
  const save=buttons.find(button=>/^(?:حفظ|Save)(?:\s|$)/i.test(button.textContent.trim()));
  if(!save)return;
  row.classList.add("fpage-actions");
  const back=buttons.find(button=>button!==save&&(button.classList.contains("doc-back")||/^(?:رجوع|عودة|Back)$/i.test(button.textContent.trim())));
  if(back)row.prepend(save,back);
  row.dataset.factoryActionsNormalized="1";
 });
}
/* Searchable name-only dropdowns for partner, item and warehouse selectors. */
/* Convert legacy font glyphs in table actions to consistent, accessible SVG icons. */
function factoryEnhanceRowActionIcons(root){
 if(!root?.querySelectorAll)return;
 const paths={view:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',delete:'<path d="M3 6h18M8 6V4h8v2m-10 0 1 15h10l1-15M10 10v7m4-7v7"/>',print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/>',undo:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',expand:'<path d="m7 10 5 5 5-5"/>',collapse:'<path d="m7 14 5-5 5 5"/>',start:'<path d="M7 4.5v15l12-7.5Z"/>',deliver:'<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',cost:'<path d="M12 2v20"/><path d="M17 6.5c0-2-2.2-3.5-5-3.5S7 4.5 7 6.5s2.2 3 5 3.5 5 1.5 5 3.5-2.2 3.5-5 3.5-5-1.5-5-3.5"/>',restore:'<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',toggle:'<path d="M12 2v10"/><path d="M5.6 5.6a8 8 0 1 0 12.8 0"/>',open:'<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>'};
 const svg=name=>'<svg class="factory-action-icon" data-factory-action-icon="'+name+'" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
 root.querySelectorAll(".factory-icon-action,.factory-row-action,.factory-row-actions button").forEach(button=>{
  if(button.dataset.factoryActionIcon)return;
  const label=(button.getAttribute("aria-label")||button.title||button.textContent||"").trim(),handler=button.getAttribute("onclick")||"";let name="";
  if(/حذف|delete|remove/i.test(label+" "+handler))name="delete";
  else if(/تعديل|edit/i.test(label+" "+handler))name="edit";
  else if(/طباعة|pdf|print|باركود|barcode/i.test(label+" "+handler))name="print";
  else if(/مرتجع|عكس|reverse|تراجع|delRef/i.test(label+" "+handler))name="undo";
  else if(/بدء|تنفيذ|start|adv\(/i.test(label+" "+handler))name="start";
  else if(/تسليم|استلام|deliver|rcvForm/i.test(label+" "+handler))name="deliver";
  else if(/تكلفة|cost|xForm/i.test(label+" "+handler))name="cost";
  else if(/تفعيل|إيقاف|تعطيل|activate|deactivate|enable|disable/i.test(label+" "+handler))name="toggle";
  else if(/استعادة|restore/i.test(label+" "+handler))name="restore";
  else if(/فرعي|إظهار|إخفاء|expand|collapse/i.test(label+" "+handler))name=/إخفاء|collapse/i.test(label+" "+handler)?"collapse":"expand";
  else if(/فتح|انتقال|حركة|توزيع|عرض|تفاصيل|كشف|view|open|detail/i.test(label+" "+handler))name="view";
  else if(/↗|open/i.test(label+" "+handler))name="open";
  if(!name)name="open";if(!button.hasAttribute("aria-label")&&label)button.setAttribute("aria-label",label);if(!button.title&&label)button.title=label;
  button.classList.add("factory-icon-action");button.dataset.factoryActionIcon=name;
  if(!button.querySelector("svg"))button.innerHTML=svg(name);
 });
}
function factoryEnh(){const root=ACT||document;factoryNormalizeFormActions(root);factoryEnhanceRowActionIcons(root);if(window.MSFACTORY_PRODUCTION_READ_ONLY===true)root.querySelectorAll(".fpage button[onclick]").forEach(button=>{const action=button.getAttribute("onclick")||"";if(/save|add|create|delete|del|post|issue|commit|submit/i.test(action)){button.disabled=true;button.setAttribute("aria-disabled","true");button.title="المعاينة للقراءة فقط";}});root.querySelectorAll(".fpage button[onclick]").forEach(button=>{if(button.dataset.factorySaveIcon==="1")return;const label=button.textContent.trim();if(!/^(?:حفظ|Save)(?:\s|$)/i.test(label)||button.querySelector("svg,.nav-ico,.factory-save-icon"))return;const icon=document.createElement("span");icon.className="factory-save-icon";icon.setAttribute("aria-hidden","true");icon.innerHTML=ico("save");button.prepend(icon);button.dataset.factorySaveIcon="1";button.classList.add("factory-save-button")});root.querySelectorAll("td:not([data-factory-date-checked])").forEach(c=>{c.dataset.factoryDateChecked="1";if(/^\d{4}-\d{2}-\d{2}$/.test(c.textContent.trim())){c.dataset.v=c.textContent.trim();c.textContent=dfm(c.dataset.v)}});root.querySelectorAll("table.l").forEach((t,ti)=>{if(t.dataset.factoryEnhanced==="1")return;if(!t.tHead){const legacyRows=[...t.querySelectorAll("tr")],legacyHead=legacyRows.find(r=>r.querySelector("th"));if(legacyHead){const head=t.createTHead();head.appendChild(legacyHead);const body=t.tBodies[0]||t.createTBody();legacyRows.filter(r=>r!==legacyHead&&!r.closest("tfoot")).forEach(r=>body.appendChild(r));}}const all=[...t.rows],hd=all.find(r=>[...r.cells].some(c=>c.tagName==="TH"))||all[0],fixed=all.filter(r=>r!==hd&&r.matches?.(".factory-statement-opening,.factory-statement-closing")),rows=all.filter(r=>r!==hd&&!fixed.includes(r)&&[...r.cells].some(c=>c.tagName==="TD"));if(!hd)return;t.dataset.factoryEnhanced="1";const headers=[...hd.cells].filter(x=>x.tagName==="TH"),sig=((CUR&&CUR.sid)||tab)+"|"+headers.filter(x=>x.dataset.columnDefaultHidden!=="true").map(x=>x.textContent.trim()).join("|")+"|"+ti,storageKey="factory-table-prefs:"+sig,searchKey="factory-table-search:"+sig;let pref={};try{pref=JSON.parse(localStorage.getItem(storageKey)||"{}")}catch(_){}let q="";try{q=sessionStorage.getItem(searchKey)||""}catch(_){}if(!t.dataset.factorySearchId)t.dataset.factorySearchId="factory-table-"+(ti+1)+"-"+Math.random().toString(36).slice(2,8);let scroll=t.closest(".factory-table-scroll,.factory-universal-table-scroll");if(!scroll){scroll=document.createElement("div");scroll.className="factory-table-scroll";t.parentNode.insertBefore(scroll,t);scroll.appendChild(t);}const host=t.parentNode;if(!host.querySelector(':scope > .factory-table-tools[data-factory-table-tools-for="'+t.dataset.factorySearchId+'"]')){const bar=document.createElement("div");bar.className="row factory-table-tools";bar.dataset.factoryTableToolsFor=t.dataset.factorySearchId;bar.innerHTML='<input type="search" data-factory-global-search="1" data-search-scope="table-'+t.dataset.factorySearchId+'" data-search-table-id="'+t.dataset.factorySearchId+'" placeholder="بحث (يحتوي على...)" aria-label="بحث داخل الجدول"><button type="button" class="g" aria-label="تصدير Excel">Excel</button>';host.insertBefore(bar,t);const inp=bar.querySelector("input");try{inp.value=sessionStorage.getItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+inp.dataset.searchScope)||q}catch(_){inp.value=q}inp.addEventListener("input",()=>{try{sessionStorage.setItem(searchKey,inp.value)}catch(_){}factorySearchApply(inp)});bar.querySelector("button").onclick=()=>xl(t,rows,fixed)}const sort=(ci,dir,save=true)=>{const body=rows[0]?.parentNode;if(!body)return;const foot=all.filter(r=>r!==hd&&(![...r.cells].some(c=>c.tagName==="TD")||fixed.includes(r)));[...rows].sort((a,b)=>factorySortValues(key(a.children[ci]||a),key(b.children[ci]||b),dir)).forEach(r=>body.appendChild(r));foot.forEach(r=>body.appendChild(r));headers.forEach((h,i)=>h.dataset.d=i===ci?(dir===-1?"-1":"1"):"");if(save){pref.sort={ci,dir};try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}}};headers.forEach((h,i)=>{if(h.colSpan>1||!h.textContent.trim())return;h.style.cursor="pointer";h.title="اضغط للترتيب";h.onclick=()=>sort(i,h.dataset.d==="1"?-1:1)});const dateCol=headers.findIndex(h=>/التاريخ|الوقت|date/i.test(h.textContent));
 if(pref.sort&&pref.sort.ci<headers.length)sort(pref.sort.ci,pref.sort.dir,false);
 else if(dateCol>=0)sort(dateCol,-1,false);const defaultVisible=headers.map((h,i)=>i).filter(i=>!headers[i].hidden&&headers[i].dataset.columnDefaultHidden!=="true"),visible=Array.isArray(pref.columns)?pref.columns.filter(i=>Number.isInteger(i)&&i>=0&&i<headers.length):defaultVisible,apply=()=>all.forEach(r=>[...r.cells].forEach((c,i)=>{if(c.colSpan<=1){const hidden=!visible.includes(i);c.hidden=hidden;if(hidden)c.setAttribute("aria-hidden","true");else c.removeAttribute("aria-hidden");}}));apply();const chooser=document.createElement("details");chooser.className="factory-column-chooser";chooser.innerHTML='<summary>'+(LANGEN?'Choose visible columns and save':'اختيار الأعمدة الظاهرة وحفظها')+'</summary><div class="factory-column-options">'+headers.map((h,i)=>'<label><input type="checkbox" data-col="'+i+'" '+(visible.includes(i)?"checked":"")+'> '+factoryEsc(h.textContent.trim()||(LANGEN?("Column "+(i+1)):("عمود "+(i+1))))+'</label>').join("")+'</div>';chooser.onchange=e=>{const b=e.target;if(!(b instanceof HTMLInputElement)||!b.dataset.col)return;const i=+b.dataset.col;if(b.checked&&!visible.includes(i))visible.push(i);else if(!b.checked){const x=visible.indexOf(i);if(x>=0)visible.splice(x,1)}if(!visible.length){b.checked=true;visible.push(i)}pref.columns=[...visible];try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}apply()};scroll.parentNode.insertBefore(chooser,scroll.nextSibling)});factoryEnhanceCombos(root);if(root.querySelector("#assistant-partner-kind")&&typeof fillAssistantPartners==="function")fillAssistantPartners();root.querySelectorAll(".summary-details").forEach((d,i)=>{
  // Key on the card's own heading, not its position. Position shifts whenever a
  // zero-balance card is hidden, which reopened the wrong card after a reload.
  const cardEl=d.closest(".sc"),heading=(cardEl?.querySelector(".sh b")?.textContent||"").trim(),
   title=heading||(d.querySelector("summary")?.textContent||"details").trim(),
   k="factory-summary-open:"+((CUR&&CUR.sid)||tab)+":"+title;
  d.dataset.factoryDetailKey=k;
  try{d.open=localStorage.getItem(k)==="1"}catch(_){}
 });root.querySelectorAll("[data-factory-global-search]").forEach(factorySearchApply);if(typeof compactFormFields==="function")compactFormFields(root);factorySyncDateBoxes(root);factoryRefreshEndDates();factoryStartDayRollover();}

function factoryEnsureOverlayStyles(){
 if(document.getElementById("factory-overlays-css"))return;
 const link=document.createElement("link");link.id="factory-overlays-css";link.rel="stylesheet";link.href="./css/overlays.css?v=1";
 document.head.appendChild(link);
}
window.factoryEnsureOverlayStyles = factoryEnsureOverlayStyles;
function factoryEnhanceNameSelects(root){
 const ids=["pt","vp","wi","it","materialItem","materialWarehouse","a0","pwh","ty","ww","rw"];
 root.querySelectorAll("select").forEach(sel=>{
  if(!ids.includes(sel.id)||sel.multiple||sel.dataset.factorySearchReady==="1")return;
  if(sel.dataset.factoryCombo==="1")return;
  factoryEnsureOverlayStyles();
  sel.dataset.factorySearchReady="1";
  const wrapper=document.createElement("div");wrapper.className="factory-search-select";wrapper.style.position="relative";wrapper.style.display="block";wrapper.style.minWidth="0";wrapper.style.flex="1 1 180px";
  const input=document.createElement("input");input.type="search";input.autocomplete="off";input.spellcheck=false;input.style.width="100%";input.style.minWidth="0";
  input.placeholder=({pt:"ابحث باسم العميل أو المورد",vp:"ابحث باسم الطرف",wi:"ابحث باسم الصنف",it:"— اختر صنفًا —",materialItem:"ابحث باسم المادة",materialWarehouse:"ابحث باسم المخزن",a0:"ابحث باسم المخزن",pwh:"ابحث باسم المخزن",ty:"ابحث باسم المخزن",ww:"ابحث باسم المخزن",rw:"ابحث باسم المخزن"})[sel.id]||"اكتب الاسم للاختيار";
  input.setAttribute("aria-haspopup","listbox");input.setAttribute("aria-expanded","false");
  const list=document.createElement("div");list.className="factory-search-options";list.hidden=true;list.setAttribute("role","listbox");
  list.dataset.factoryDropdownPortal="1";list.style.position="fixed";list.style.zIndex="100150";list.style.maxWidth="calc(100vw - 16px)";
  const selected=()=>sel.options[sel.selectedIndex]?.textContent?.trim()||"";
  const closeList=()=>{list.hidden=true;input.setAttribute("aria-expanded","false");};
  const positionList=()=>{
   if(list.hidden||!wrapper.isConnected||!input.isConnected){closeList();return;}
   const rect=input.getBoundingClientRect(),viewport=window.visualViewport;
   const vw=viewport?.width||window.innerWidth,vh=viewport?.height||window.innerHeight;
   if(!rect.width||rect.bottom<0||rect.top>vh){closeList();return;}
   const below=Math.max(0,vh-rect.bottom-8),above=Math.max(0,rect.top-8);
   const showAbove=below<150&&above>below;
   list.style.left=Math.max(8,Math.min(rect.left,vw-rect.width-8))+"px";
   list.style.width=Math.min(rect.width,vw-16)+"px";
   list.style.right="auto";
   list.style.top=showAbove?"auto":(rect.bottom+3)+"px";
   list.style.bottom=showAbove?(vh-rect.top+3)+"px":"auto";
   list.style.maxHeight=Math.max(80,Math.min(260,showAbove?above:below))+"px";
   list.dir=input.closest("[dir]")?.getAttribute("dir")||document.documentElement.dir||"rtl";
  };
  const draw=filter=>{
   const q=String(filter||"").trim().toLocaleLowerCase("ar");list.replaceChildren();
   [...sel.options].filter(o=>!q||o.textContent.toLocaleLowerCase("ar").includes(q)).slice(0,80).forEach(o=>{
    const b=document.createElement("button");b.type="button";b.textContent=o.textContent.trim();b.setAttribute("role","option");
    b.addEventListener("pointerdown",e=>e.preventDefault());
    b.addEventListener("click",()=>{sel.value=o.value;input.value=o.textContent.trim();input.dataset.lastValue=sel.value;closeList();sel.dispatchEvent(new Event("change",{bubbles:true}))});
    list.appendChild(b);
   });
   if(!list.childElementCount){const empty=document.createElement("div");empty.className="factory-search-empty";empty.textContent="لا توجد أسماء مطابقة";list.appendChild(empty);}
  };
  const openList=()=>{
   if(input.dataset.lastValue!==sel.value){input.value=selected();input.dataset.lastValue=sel.value;}
   // Opening the picker should expose the full choice set; typing then filters it.
   draw("");list.hidden=false;input.setAttribute("aria-expanded","true");positionList();
  };
  input.value=selected();input.dataset.lastValue=sel.value;
  input.addEventListener("focus",openList);
  input.addEventListener("input",()=>{draw(input.value);list.hidden=false;input.setAttribute("aria-expanded","true");positionList();});
  input.addEventListener("keydown",e=>{
   if(e.key==="Escape"){closeList();input.blur();}
   if(e.key==="Enter"){const first=list.querySelector("button");if(first){e.preventDefault();first.click();}}
  });
  input.addEventListener("blur",()=>{if(!list.contains(document.activeElement))closeList();});
  sel.addEventListener("change",()=>{input.value=selected();input.dataset.lastValue=sel.value;closeList();});
  sel.insertAdjacentElement("beforebegin",wrapper);wrapper.append(input,sel);sel.style.display="none";
  document.body.appendChild(list);
  const onOutsidePointerDown=event=>{if(!wrapper.contains(event.target)&&!list.contains(event.target))closeList();};
  const onViewportChange=()=>positionList();
  document.addEventListener("pointerdown",onOutsidePointerDown,true);
  document.addEventListener("scroll",onViewportChange,true);
  window.addEventListener("resize",onViewportChange);
  window.visualViewport?.addEventListener("resize",onViewportChange);
  window.visualViewport?.addEventListener("scroll",onViewportChange);
  const cleanupIfDetached=()=>{
   if(wrapper.isConnected)return;
   closeList();list.remove();
   document.removeEventListener("pointerdown",onOutsidePointerDown,true);
   document.removeEventListener("scroll",onViewportChange,true);
   window.removeEventListener("resize",onViewportChange);
   window.visualViewport?.removeEventListener("resize",onViewportChange);
   window.visualViewport?.removeEventListener("scroll",onViewportChange);
   factoryUnregisterComboCleanup(cleanupIfDetached);
  };
  factoryRegisterComboCleanup(cleanupIfDetached);
 });
}

const DATE_BOX_DISPLAY='data-factory-date-display';
function factoryDateBoxValue(el){
 return /^\d{4}-\d{2}-\d{2}$/.test(el?.value||"")?el.value:"";
}
function factoryPaintDateBox(el){
 if(!el||el.type!=="date"||el.dataset.factoryDateBox!=="1")return;
 const wrap=el.closest(".factory-date-box");
 const layer=wrap&&wrap.querySelector("["+DATE_BOX_DISPLAY+"]");
 if(!layer)return;
 const v=factoryDateBoxValue(el);
 layer.textContent=v?dfm(v):"";
 layer.classList.toggle("is-empty",!v);
 wrap.classList.toggle("factory-date-filled",!!v);
}
function factorySyncDateBoxes(root){
 (root||document).querySelectorAll('input[type="date"]').forEach(el=>{
  if(el.dataset.factoryDateBox==="1"){factoryPaintDateBox(el);return;}
  const host=el.parentElement;
  if(!host)return;
  el.dataset.factoryDateBox="1";
  // The layer must wrap the input alone: the surrounding label also holds the
  // caption, and stretching over it printed the date on top of that caption.
  const box=document.createElement("span");
  box.className="factory-date-box";
  const layer=document.createElement("span");
  layer.className="factory-date-display";
  layer.setAttribute(DATE_BOX_DISPLAY,"1");
  layer.setAttribute("aria-hidden","true");
  host.insertBefore(box,el);
  box.appendChild(layer);
  box.appendChild(el);
  el.classList.add("factory-date-native");
  ["input","change"].forEach(ev=>el.addEventListener(ev,()=>{
   // A deliberate pick stops the end-date rollover from moving this box.
   delete el.dataset[FACTORY_TODAY_MARK];
   factoryPaintDateBox(el);
  }));
  factoryPaintDateBox(el);
 });
}
/* End dates follow the calendar. A phone left open overnight would otherwise
   keep reporting yesterday as "today". Only a box that is still following today
   advances: once the value is anything else, the user (or a saved period) owns
   it and the rollover leaves it alone. */
const FACTORY_TODAY_MARK='factoryFollowsToday';
function factoryIsEndDateBox(el){
 return el.dataset.homePeriodField==="to"||el.dataset.periodTo!==undefined
  ||el.id==="partner-statement-to"||el.id==="stmt-to"||/(^|-)to$/.test(el.id||"");
}
function factoryRefreshEndDates(){
 const t=td();
 (ACT||document).querySelectorAll('input[type="date"]').forEach(el=>{
  if(!factoryIsEndDateBox(el))return;
  const marker=el.dataset[FACTORY_TODAY_MARK];
  if(!el.value){el.value=t;el.dataset[FACTORY_TODAY_MARK]=t;factoryPaintDateBox(el);return;}
  // First sighting of a box already showing today: let it keep following.
  if(marker===undefined){
   if(el.value===t)el.dataset[FACTORY_TODAY_MARK]=t;
   return;
  }
  if(el.value!==marker)return;
  if(el.value===t)return;
  el.value=t;el.dataset[FACTORY_TODAY_MARK]=t;factoryPaintDateBox(el);
 });
}
function factoryStartDayRollover(){
 if(window.__factoryDayRollover)return;
 // Checks the clock periodically so a long-lived tab notices midnight.
 window.__factoryDayRollover=setInterval(()=>{
  const t=td();
  if(t===window.__factoryDay)return;
  window.__factoryDay=t;
  factoryRefreshEndDates();
  if(typeof render==="function"&&CUR&&CUR.kind==="screen")render();
 },60000);
}

function normalizeTable(t){
 if(t.querySelector("thead"))return;
 const rows=[...t.rows];
 if(!rows.length||!rows[0].querySelector("th")||rows[0].querySelector("td"))return;
 const thead=document.createElement("thead"),tbody=document.createElement("tbody");
 thead.appendChild(rows[0]);
 rows.slice(1).forEach(r=>tbody.appendChild(r));
 t.appendChild(thead);t.appendChild(tbody);
}
function tableLabels(t){
 normalizeTable(t);
 const head=t.querySelector("thead tr");
 if(!head)return;
 const names=[];
 [...head.children].forEach(th=>{for(let i=0;i<Math.max(1,th.colSpan||1);i++)names.push(th.textContent.trim())});
 t.querySelectorAll("tbody tr").forEach(tr=>{
  [...tr.children].forEach((td,i)=>{
   if(td.tagName!=="TD")return;
   const name=names[i]||"";
   // Re-render reuses cells, so refresh instead of trusting a stale label.
   if(name)td.setAttribute("data-label",name);else td.removeAttribute("data-label");
  });
 });
}
function tableSync(root){
 const scope=root||ACT||document;
 scope.querySelectorAll("table.l").forEach(t=>{normalizeTable(t);tableLabels(t)});
 // Called once for the whole scope: it queries every table itself, so calling it
 // per table rescanned the document N times.
 markGridTables(scope);
}
// Screens re-render their markup long after enh() ran, so keep the labels in
// sync with whatever table content is on screen right now.
let tableSyncQueued=0;
function queueTableSync(){
 if(tableSyncQueued)return;
 tableSyncQueued=1;
 requestAnimationFrame(()=>{tableSyncQueued=0;tableSync(ACT||document)});
}
const tableSyncObserver=new MutationObserver(muts=>{
 for(const m of muts){
  if(m.type==="childList"&&m.addedNodes.length){
   for(const n of m.addedNodes){
    if(n.nodeType!==1)continue;
    if(n.tagName==="TABLE"||n.querySelector?.("table.l")||n.tagName==="TBODY"){queueTableSync();return}
   }
  }
 }
});
function markGridTables(scope){
 (scope||ACT||document).querySelectorAll("table.l").forEach(t=>{
  if(t.dataset.tableMode)return;
  const inputs=t.querySelectorAll("input,select,textarea").length;
  const rows=t.querySelectorAll("tbody tr,tr").length;
  if(inputs>0&&rows>0)t.dataset.tableMode="grid";
 });
}


/* Confirmation UI only. The write bridge performs the server-side delete/reversal. */
function factoryDelRef(src,id,screenOverride){
 const targetScreen=screenOverride||window.factoryPermissionScreenForSource?.(src,id)||null;
 if(!can("del",targetScreen))return;
 if(!["doc","vch","po","je","wo"].includes(src)){toast("لا يمكن حذف هذا النوع من السجلات من هنا");return}
 const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>String(x.id)===String(id));
 if(!row)return;
 if(row.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن تعديلها أو عكسها");return}
 const status=String(row.status??row.st??"").toLowerCase();
 const draft=(src==="doc"&&(status==="draft"||status==="0"))||(src==="po"&&Number(row.st)===0);
 const heading=draft?(src==="doc"?"حذف مسودة الفاتورة":"إلغاء مسودة أمر الإنتاج"):"تراجع آمن عن الحركة";
 const message=draft
  ?"سيتم تنفيذ حذف المسودة أو إلغاؤها مباشرة في قاعدة البيانات. لن يتم حذف أي مستند مُرحّل."
  :"سيتم تنفيذ التراجع من قاعدة البيانات وتحديث الأرصدة والمخزون وسجل التدقيق، مع الاحتفاظ بالحركة الأصلية.";
 const confirmLabel=draft?(src==="doc"?"تأكيد حذف المسودة":"تأكيد إلغاء المسودة"):"تأكيد التراجع الآمن";
 window.__factoryPermissionScreenOverride=targetScreen;
 const html='<h3>'+heading+'</h3><div class="card"><b>'+factoryEsc(row.no||row.ref||"الحركة")+'</b><p>'+message+'</p></div><div class="row"><button class="rd" onclick="delGo('+jsArg(src)+','+jsArg(String(id))+')">'+confirmLabel+'</button>'+bk+'</div>';
 sh(html);
}
