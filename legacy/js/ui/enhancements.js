/* MSFactory UI — shared DOM enhancements for tables, filters and forms. */
function factoryEnhanceCombos(root){
 if(!root?.querySelectorAll)return;
 root.querySelectorAll("select:not(#who):not([multiple])").forEach(select=>{
  if(select.dataset.factoryCombo==="1")return;
  // The name-search enhancer already draws its own input for these selects.
  // Wrapping them here as well stacked two boxes on the same field.
  if(select.dataset.factorySearchReady==="1")return;
  if(select.disabled||select.closest("table")||select.closest("#top"))return;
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
  wrap.append(input,list,select);
  select.classList.add("fc-native");

  let open=false,active=-1,picked=false;
  // The empty-valued first option is a prompt, not a choice. Copying its text
  // into the proxy turned every untouched picker into a filled-looking box.
  const label=()=>{const opt=select.options[select.selectedIndex];return opt&&opt.value!==""?(opt.textContent||"").trim():""};
  const syncInput=()=>{input.value=label()};

  const options=()=>[...select.options];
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
    list.appendChild(empty);active=-1;return;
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
  new MutationObserver(()=>{if(!open)syncInput();else render(input.value)})
   .observe(select,{childList:true,subtree:true});
  select.addEventListener("change",()=>{if(!open)syncInput()});

  syncInput();
 });
}



document.addEventListener("toggle",e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.classList.contains("summary-details")&&d.dataset.factoryDetailKey){try{localStorage.setItem(d.dataset.factoryDetailKey,d.open?"1":"0")}catch(_){}}},true);
function factorySyncPage(){const btn=document.getElementById("net"),old=document.getElementById("factory-sync-popover");if(old)old.remove();let queued=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k==="ms-factory-db-queue-v1"||k?.startsWith("ms-factory-db-queue-v1:")){const q=JSON.parse(localStorage.getItem(k)||"[]");if(Array.isArray(q))queued+=q.length}}}catch(_){}const offline=!navigator.onLine||window.__factoryOfflineMode===true,ready=window.__factoryDatabaseFirstReady===true,message=window.__factoryDatabaseFirstFailed?"تعذر الاتصال بقاعدة البيانات":offline?"غير متصل بالإنترنت":queued?"توجد عمليات في انتظار المزامنة":ready?"متصل — الحفظ المباشر يعمل":"جارٍ التحقق من الاتصال",pop=document.createElement("div");pop.id="factory-sync-popover";pop.setAttribute("role","status");pop.innerHTML='<b>'+((offline||window.__factoryDatabaseFirstFailed)?"🔴 ":queued?"🟡 ":"🟢 ")+message+'</b>'+(queued?'<div>عمليات معلقة: '+queued+'</div>':"");pop.style.cssText="position:fixed;z-index:100400;top:58px;right:12px;max-width:min(340px,calc(100vw - 24px));padding:12px 16px;border:1px solid #94a3b8;border-radius:10px;background:var(--card,#fff);color:var(--tx,#17212b);box-shadow:0 8px 26px #0003;line-height:1.7";document.body.appendChild(pop);let timer;const hide=()=>{pop.remove();document.removeEventListener("pointerdown",outside,true);clearTimeout(timer)},outside=e=>{if(!pop.contains(e.target)&&e.target!==btn)hide()};document.addEventListener("pointerdown",outside,true);timer=setTimeout(hide,10000);}
syncPage=factorySyncPage;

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
function factoryVParty(c){
 const k=c?"cust":"supp";
 return ph(c?"العملاء":"الموردون",'<button class="new" onclick="pForm('+Number(c)+')">+ '+(c?"عميل":"مورد")+' جديد</button>')+
 fbar(k,[["q","text","الاسم / الموبايل / المحافظة / المدينة"]])+unlinkedPartyReview()+
 '<table class="l"><tr><th>الاسم</th><th>الموبايل</th><th>المحافظة</th><th>المدينة</th><th>العنوان</th><th>الصفة</th><th>التعامل</th><th>الرصيد</th></tr>'+
 U(S.partners.filter(p=>(c?p.c:p.s)).sort((a,b)=>supplierShownBalance(b,!c)-supplierShownBalance(a,!c)||a.name.localeCompare(b.name,"ar")),p=>'<tr><td>'+lk(factoryEsc(p.name),'partyView('+p.id+')')+'</td><td>'+factoryEsc(partyPhone(p))+'</td><td>'+factoryEsc(p.gov||"")+'</td><td>'+factoryEsc(p.city||"")+'</td><td>'+factoryEsc(p.adr||"")+'</td><td>'+(p.c&&p.s?"عميل ومورد":c?"عميل":"مورد")+'</td><td>'+(p.type==="w"?"جملة":"قطاعي")+'</td><td>'+lk(btxt(supplierShownBalance(p,!c)),'drillPartner('+p.id+')')+'</td></tr>')+
 '</table>';
}
vParty=factoryVParty;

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
function rememberPartnerStatementPeriod(id){const from=$("#partner-statement-from")?.value||"",to=$("#partner-statement-to")?.value||"";if(!partnerStatementValidPeriod(from,to)){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية، وتأكد من صحة التاريخين");return false;}try{sessionStorage.setItem(factoryPartnerStatementKey(id),JSON.stringify({from,to}));}catch(_){}return true;}
function applyPartnerStatementPeriod(id){if(!rememberPartnerStatementPeriod(id))return;const saved=factoryPartnerStatementSaved(id);factorySetStatementFiltersOpen("partner",true);factoryDrillPartner(id,saved.from||"",saved.to||"");}
function clearPartnerStatementPeriod(id){try{sessionStorage.removeItem(factoryPartnerStatementKey(id));}catch(_){}factoryDrillPartner(id,"","");}
function factoryDrillPartner(id,from,to){
 const p=S.partners.find(x=>String(x.id)===String(id));if(!p)return;
 const saved=factoryPartnerStatementSaved(id);from=from===undefined?(saved.from||""):String(from||"");to=to===undefined?(saved.to||""):String(to||"");
 const statement=partnerStatementPeriod(partnerStatementRows(id),from,to,partnerStatementSign(id));
 const signLabel=value=>value<-.005?"مستحق للطرف":value>.005?"مستحق من الطرف":"";
 const body=statement.rows.map(row=>{
  const delta=row.statementDelta,movement=delta<-.005?'<span class="neg">-'+f(-delta)+'</span>':delta>.005?f(delta):"—";
  return '<tr><td>'+dfm(row.d||(row.ts?lday(new Date(row.ts)):""))+'</td><td>'+factoryEsc(row.type)+'</td><td>'+factoryEsc(row.ref)+'</td><td>'+factoryEsc(row.detail)+'</td><td>'+movement+'</td><td style="'+(row.runningBalance<-.005?"color:#c0392b;":"")+'">'+f(row.runningBalance)+'</td><td>'+rb(row)+'</td></tr>';
 }).join("");
 const periodText=from||to?"الفترة المحددة: "+(from?dfm(from):"البداية")+" إلى "+(to?dfm(to):"آخر حركة"):"كامل الفترة";
 const header='<div class="ph"><h3>كشف حساب '+factoryEsc(pn(id))+'</h3><div class="row"><button type="button" class="g" onclick="stPrint('+Number(id)+','+jsArg(from)+','+jsArg(to)+')">🖨️ طباعة / PDF</button><button type="button" class="g" onclick="stShare('+Number(id)+','+jsArg(from)+','+jsArg(to)+')">مشاركة PDF</button>'+bk+'</div></div>';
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
 const openingRow='<tr class="factory-statement-opening"><th colspan="5">رصيد بداية الفترة</th><th colspan="2">'+f(statement.opening)+'</th></tr>';
 const closingRow='<tr><th colspan="5">الرصيد الختامي</th><th colspan="2">'+f(statement.closing)+'</th></tr>';
 const table='<div class="factory-table-scroll"><table class="l"><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>رقم المستند</th><th>البيان</th><th>قيمة الحركة</th><th>الرصيد الجاري</th><th>الإجراءات</th></tr></thead><tbody>'+(body||'<tr><td colspan="7" class="mu">لا توجد حركات في الفترة المحددة</td></tr>')+openingRow+closingRow+'</tbody></table></div>';
 sh(header+filters+summary+table);
}
drillPartner=factoryDrillPartner;

/* Account hierarchy */
function accountChildren(id){return S.accts.filter(a=>String(a.parentId||"")===String(id));}
function accountDescendants(id){const out=[];const walk=pid=>accountChildren(pid).forEach(a=>{if(out.some(x=>x.id==a.id))return;out.push(a);walk(a.id)});walk(id);return out;}
function accountTreeBalance(a,seen){seen=seen||new Set();if(seen.has(String(a.id)))return 0;seen.add(String(a.id));return bal(a.id,"",S.per.to)+accountChildren(a.id).reduce((s,ch)=>s+accountTreeBalance(ch,seen),0);}
function accountRow(a,level){const kids=accountChildren(a.id),stored=localStorage.getItem("factory-account-collapsed:"+a.id),closed=stored===null||stored==="1";return '<tr><td class="factory-account-name-cell" style="padding-inline-start:'+(12+level*22)+'px">'+(kids.length?'<button class="g account-tree-toggle" onclick="toggleAccountTree('+jsArg(String(a.id))+')">'+(closed?"▸":"▾")+'</button> ':"")+'<span class="factory-account-code">'+factoryEsc(a.code)+'</span><span>'+factoryEsc(accountLabel(a))+'</span></td><td>'+factoryEsc(cur_(a))+'</td><td>'+lk(cf(a,accountTreeBalance(a)),'drillAcct('+a.id+')')+'</td><td>'+(can("edit")?'<button class="g" onclick="editAcc('+jsArg(String(a.id))+')">تعديل</button>':"")+'</td></tr>'+(closed?"":kids.map(x=>accountRow(x,level+1)).join("")); }
function toggleAccountTree(id){const k="factory-account-collapsed:"+id,current=localStorage.getItem(k);localStorage.setItem(k,current===null||current==="1"?"0":"1");render()}
function factoryVCoa(){const k="coa",types=Object.keys(TT).filter(t=>!fv(k,"t")||fv(k,"t")===t),currency=fv(k,"cur");return ph(N.coa,'<button class="new" onclick="accForm()">+ حساب جديد</button>')+fbar(k,[["q","text","اسم أو كود الحساب"],["t","sel","النوع",[["","الكل"],...Object.keys(TT).map(x=>[x,TT[x]])]],["cur","sel","العملة",["",...S.curs]]])+types.map(t=>{const roots=S.accts.filter(a=>a.t===t&&!a.parentId&&(!currency||cur_(a)===currency));return roots.length?'<h4>'+TT[t]+'</h4><table class="l"><tr><th>اسم الحساب</th><th>العملة</th><th>الرصيد الإجمالي</th><th>إجراءات</th></tr>'+roots.map(a=>accountRow(a,0)).join("")+'</table>':""}).join("");}
vCoa=factoryVCoa;

function accountParentOptions(current){return S.accts.filter(a=>String(a.id)!==String(current)&&!accountDescendants(current).some(x=>String(x.id)===String(a.id))).map(a=>'<option value="'+factoryEsc(a.id)+'">'+factoryEsc(a.name)+'</option>').join("");}
function factoryAccForm(){sh('<h3>حساب جديد في شجرة الحسابات</h3><input id="bn" placeholder="اسم الحساب"><input id="bc" dir="ltr" placeholder="الكود"><select id="bt">'+Object.keys(TT).map(t=>'<option value="'+t+'">'+TT[t]+'</option>').join("")+'</select><label>الحساب الرئيسي (اختياري)</label><select id="bp"><option value="">حساب رئيسي</option>'+accountParentOptions(0)+'</select><label>العملة</label>'+curSel("bcu")+'<label><input type="checkbox" id="bk"> حساب نقدية / بنك</label><div class="row"><button onclick="saveAcc(0)">حفظ</button>'+bk+'</div>');}
accForm=factoryAccForm;

function factorySaveAcc(c){const n=$("#bn").value.trim(),type=c?"A":$("#bt").value,parent=$("#bp")?.value||null,cur=$("#bcu").value||"EGP";if(!n){toast("اكتب اسم الحساب");return}if(S.accts.some(a=>a.name===n)){toast("يوجد حساب بنفس الاسم");return}const p=parent?ac_(parent):null;if(parent&&(!p?.id||p.t!==type||cur_(p)!==cur)){toast("الحساب الفرعي لازم يكون من نفس نوع وعملة الحساب الرئيسي");return}if(!guard())return;const a=mk(uid(),c?"1"+String(S.accts.length+100):($("#bc").value||"9"+S.accts.length),n,type,"",c||$("#bk").checked?1:0);a.cur=cur;a.parentId=parent;S.accts.push(a);sv();toast("تم حفظ الحساب");cl();}
saveAcc=factorySaveAcc;

function factoryEditAcc(id){if(!can("edit"))return;const a=ac_(id);if(!a.id)return;sh('<h3>تعديل الحساب</h3><input id="an2" value="'+factoryEsc(a.name)+'" placeholder="اسم الحساب"><label>الحساب الرئيسي</label><select id="ap2"><option value="">حساب رئيسي</option>'+accountParentOptions(id)+'</select><div class="row"><button onclick="saveAccName('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#ap2").value=a.parentId||"";}
editAcc=factoryEditAcc;

async function factorySaveAccName(id){if(!can("edit"))return;const a=ac_(id),n=$("#an2").value.trim(),parent=$("#ap2").value||null;if(!a.id||!n)return;if(S.accts.some(x=>String(x.id)!==String(id)&&x.name===n)){toast("يوجد حساب بنفس الاسم");return}if(parent){const p=ac_(parent);if(!p.id||p.t!==a.t||cur_(p)!==cur_(a)||accountDescendants(id).some(x=>String(x.id)===String(parent))){toast("الحساب الرئيسي غير صالح أو يسبب دورة");return}}if(!guard())return;const previous={name:a.name,parentId:a.parentId};a.name=n;a.parentId=parent;const saved=await sv();if(!saved){a.name=previous.name;a.parentId=previous.parentId;toast("لم يتم حفظ تعديل الحساب؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة");return}toast("تم تعديل الحساب");cl();}
saveAccName=factorySaveAccName;

function whChildren(id){return S.wh.filter(w=>String(w.parentId||"")===String(id||""));}
function whDescendants(id){const out=[];const walk=pid=>whChildren(pid).forEach(w=>{if(out.some(x=>x.id==w.id))return;out.push(w);walk(w.id)});walk(id);return out;}
function whPath(id,seen){const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return"";seen=seen||new Set();if(seen.has(String(id)))return w.name||"";seen.add(String(id));return w.parentId?whPath(w.parentId,seen)+" / "+(w.name||""):(w.name||"");}
function warehouseTreeHtml(parent,level){return S.wh.filter(w=>String(w.parentId||"")===String(parent||"")).map(w=>{const off=w.active===false,label=factoryEsc(w.name||"")+(off?' <span class="factory-partner-status inactive">موقوف</span>':""),act=can("edit")?(off?'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',true)">تفعيل</button>':'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',false)">إيقاف</button>'):"";return '<div class="warehouse-tree-row" style="padding-right:'+(level*22)+'px" data-warehouse-id="'+factoryEsc(w.id)+'" data-warehouse-level="'+level+'">📁 '+label+' <button class="g" onclick="editWh('+jsArg(String(w.id))+')">تعديل</button>'+act+'</div>'+warehouseTreeHtml(w.id,level+1);}).join("");}
function warehouseParentOptions(current){return S.wh.filter(w=>String(w.id)!==String(current)&&!whDescendants(current).some(x=>String(x.id)===String(w.id))).map(w=>'<option value="'+factoryEsc(w.id)+'">'+factoryEsc(whPath(w.id))+'</option>').join("");}
function factoryWForm(){sh('<h3>المخازن ومواقع التخزين</h3><p class="mu">يمكن إنشاء مخازن فرعية داخل مخازن فرعية بمستويات متعددة.</p><div class="warehouse-tree">'+warehouseTreeHtml(null,0)+'</div><hr><label>اسم المخزن / الموقع الجديد</label><input id="wn" placeholder="مثال: منتجات منتهية الصلاحية"><label>يتبع المخزن</label><select id="wnparent"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(0)+'</select><div class="row"><button onclick="addWh()">إضافة</button>'+bk+'</div>');}
wForm=factoryWForm;

function factoryEditWh(id){if(!can("edit"))return;const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return;sh('<h3>تعديل موقع التخزين</h3><input id="wn2" value="'+factoryEsc(w.name)+'"><label>يتبع المخزن</label><select id="wnparent2"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(id)+'</select><div class="row"><button onclick="saveWh('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#wnparent2").value=w.parentId||"";}
editWh=factoryEditWh;

async function factorySaveWh(id){if(!can("edit"))return;const w=S.wh.find(x=>String(x.id)===String(id)),n=$("#wn2").value.trim(),parent=$("#wnparent2").value||null;if(!w||!n)return;if(S.wh.some(x=>String(x.id)!==String(id)&&x.name===n&&String(x.parentId||"")===String(parent||""))){toast("يوجد موقع بنفس الاسم تحت نفس المخزن");return}if(parent&&(String(parent)===String(id)||whDescendants(id).some(x=>String(x.id)===String(parent)))){toast("لا يمكن نقل المخزن إلى نفسه أو إلى أحد فروعه");return}if(!guard())return;const previous={name:w.name,parentId:w.parentId};w.name=n;w.parentId=parent;const saved=await sv();if(!saved){w.name=previous.name;w.parentId=previous.parentId;toast("لم يتم حفظ تعديل المخزن؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة");return}toast("تم تعديل موقع التخزين");cl();}
saveWh=factorySaveWh;

function factoryAddWh(){const n=$("#wn").value.trim(),parent=$("#wnparent")?.value||null;if(!n)return;if(S.wh.some(w=>w.name===n&&String(w.parentId||"")===String(parent||""))){toast("المخزن موجود بالفعل تحت نفس المستوى");return}if(!guard())return;S.wh.push({id:uid(),name:n,parentId:parent});sv();cl();}
addWh=factoryAddWh;

function fillProductionMaterialItems(){const w=Number($("#materialWarehouse")?.value),select=$("#materialItem");if(!select)return;const allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);const items=S.items.filter(i=>allowed.has(String(i.wh)));select.innerHTML='<option value="">— اختر المادة —</option>'+items.map(i=>'<option value="'+i.id+'">'+factoryEsc(i.name)+' — '+factoryEsc(whPath(i.wh))+' ('+factoryEsc(i.unit)+')</option>').join("");if(!items.length)select.innerHTML='<option value="">لا توجد أصناف في هذا المخزن أو فروعه</option>';}
function addProductionMaterial(){const w=Number($("#materialWarehouse")?.value),iid=Number($("#materialItem")?.value),qty=Number($("#materialQty")?.value);if(!w||!iid||!Number.isFinite(qty)||qty<=0){toast("اختر المخزن والصنف واكتب كمية صحيحة");return}const item=it_(iid),allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);if(!item||!allowed.has(String(item.wh))){toast("الصنف لا يتبع المخزن المحدد أو أحد فروعه");return}PS.mats.push({iid,qty,wh:Number(item.wh)||w});$("#materialQty").value="";drawP();}
function factoryDrawP(){const cs=PS.cs.length?PS.cs:[""],zs=PS.zs.length?PS.zs:[""];$("#pg").innerHTML='<table><tr><th>اللون \\ المقاس</th>'+U(zs,z=>'<th>'+factoryEsc(z||"الكمية")+'</th>')+'</tr>'+U(cs,c=>'<tr><th>'+factoryEsc(c||"—")+'</th>'+U(zs,z=>'<td><input type="number" data-k="'+factoryEsc(vk(c,z))+'" value="'+(PS.grid[vk(c,z)]||"")+'" placeholder="0" style="margin:0;width:70px" onchange="setG(this)"></td>')+'</tr>')+'</table><b>إجمالي القطع: <span id="gt">'+subsOf().reduce((a,s)=>a+s.qty,0)+'</span></b>';$("#pl").innerHTML='<div class="card"><b>المواد الخام والمستلزمات</b>'+U(PS.mats,(m,i)=>'<div class="row sp"><span>'+factoryEsc(whPath(m.wh||it_(m.iid).wh))+' · '+factoryEsc(it_(m.iid).name)+': '+qf(m.qty)+' '+factoryEsc(it_(m.iid).unit)+' ≈ '+f(avAt(it_(m.iid),m.wh||it_(m.iid).wh)*m.qty)+'</span><button class="d" onclick="PS.mats.splice('+i+',1);drawP()">✕</button></div>')+'<br><b>تكاليف غير مخزونة</b>'+U(PS.x,(x,i)=>'<div class="row sp"><span>'+factoryEsc(an(x.a))+' — '+factoryEsc(x.note||"")+': '+f(x.amt)+'</span><button class="d" onclick="PS.x.splice('+i+',1);drawP()">✕</button></div>')+'<br><b>الإجمالي التقديري: '+f(PS.mats.reduce((a,m)=>a+avAt(it_(m.iid),m.wh||it_(m.iid).wh)*m.qty,0)+PS.x.reduce((a,x)=>a+x.amt,0))+'</b></div>';}



drawP=factoryDrawP;

/* Reversal is append-only: original ledger and stock movements remain, and compensating rows are posted. */
function factoryDelRef(src,id){
 if(!can("del"))return;
 if(!["doc","vch","po","je","wo"].includes(src)){toast("لا يمكن حذف هذا النوع من السجلات من هنا");return}
 const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>String(x.id)===String(id));
 if(!row)return;
 if(row.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن تعديلها أو عكسها");return}
 const cp=cloudProfile(),perm=({doc:"invoices",po:"production",vch:"invoices",je:"settings",wo:"inventory"})[src];
 if(cp&&!cp.is_admin&&(cp.permissions?.inventory!==true||cp.permissions?.[perm]!==true)){toast("التراجع يتطلب صلاحية المخزون وصلاحية القسم المرتبط بالحركة");return}
 const html='<h3>تراجع آمن عن الحركة</h3><div class="card"><b>'+factoryEsc(row.no||row.ref||"الحركة")+'</b><p>سيتم إنشاء قيود عكسية للمحاسبة والمخزون مع الاحتفاظ بالحركة الأصلية وسجلها التدقيقي. لن يتم مسح القيود التاريخية.</p></div><div class="row"><button class="rd" onclick="undoRef('+jsArg(src)+','+jsArg(String(id))+')">تأكيد التراجع الآمن</button>'+bk+'</div>';
 sh(html);
}
delRef=factoryDelRef;

async function undoRef(src,id){
 const lockKey="undo:"+String(src)+":"+String(id);if(!lockFactorySave(lockKey))return;
 try{
  if(!can("del"))return;
  const collections={doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo},list=collections[src],row=list?.find(x=>String(x.id)===String(id));
  if(!row||row.manager_read_only){toast("الحركة غير موجودة أو محمية كسجل تاريخي");return}
  const cp=cloudProfile(),perm=({doc:"invoices",po:"production",vch:"invoices",je:"settings",wo:"inventory"})[src];
  if(cp&&!cp.is_admin&&(cp.permissions?.inventory!==true||cp.permissions?.[perm]!==true)){toast("لا تملك صلاحية التراجع عن هذه الحركة");return}
  if(S.L.some(x=>x.src==="undo"&&x.undoOf&&x.undoOf.src===src&&String(x.undoOf.id)===String(id))){toast("تم التراجع عن هذه الحركة بالفعل");return}
  if(src==="doc"&&S.vch.some(v=>!v.manager_read_only&&Number(v.alloc?.[row.id]||0)>.005)){toast("لا يمكن عكس الفاتورة قبل عكس سندات القبض أو الدفع المرتبطة بها");return}
  if(src==="po"&&(S.docs.some(d=>d.t==="pur"&&String(d.dest)===String(id))||S.wo.some(w=>String(w.po)===String(id)))){toast("لا يمكن عكس أمر الإنتاج قبل عكس فواتير الشراء والهالك المرتبط به");return}
  const oldLedger=S.L.filter(x=>String(x.rid)===String(id)&&x.src===src),oldMoves=S.mv.filter(x=>String(x.rid)===String(id)&&x.src===src),now=Date.now(),undoId=uid(),ref="UNDO-"+pad(undoId%10000),ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),rowIndex=list.indexOf(row);
  if(oldMoves.some(m=>!it_(m.iid))){toast("تعذر عكس المخزون لأن أحد الأصناف المرتبطة غير موجود");return}
  oldLedger.forEach(l=>S.L.push({...l,ts:now,ref,desc:"عكس آمن للحركة "+(l.ref||row.no||""),dr:l.cr||0,cr:l.dr||0,src:"undo",rid:undoId,undoOf:{src,id:String(id)}}));
  oldMoves.forEach(m=>{const i=it_(m.iid);i.st=i.st||{};i.st[m.v]=(Number(i.st[m.v])||0)-Number(m.q||0);i.val=(Number(i.val)||0)-Number(m.val||0);S.mv.push({...m,ts:now,ref,q:-Number(m.q||0),val:-Number(m.val||0),src:"undo",rid:undoId,undoOf:{src,id:String(id)}})});
  const po=src==="wo"&&row.po?S.po.find(x=>String(x.id)===String(row.po)):null;if(po)po.wc=Math.max(0,(Number(po.wc)||0)-(Number(row.c)||0));
  const idx=list.indexOf(row);if(idx>=0)list.splice(idx,1);
  const addedLedger=S.L.filter(x=>!ledgerBefore.has(x)),addedMoves=S.mv.filter(x=>!movesBefore.has(x));
  const saved=await persistFactoryMutation(()=>{
   rollbackFactoryRows(addedLedger,addedMoves);
   if(!list.includes(row))list.splice(Math.min(rowIndex,list.length),0,row);
   if(po)po.wc=(Number(po.wc)||0)+(Number(row.c)||0);
  });
  if(!saved){toast("تعذر حفظ التراجع؛ تمت إعادة الحركة وأثرها دون فقد التعديلات الأخرى");return}
  toast("تم إنشاء حركة عكسية "+ref+" والاحتفاظ بالحركة الأصلية في سجل التدقيق");cl();
 }finally{unlockFactorySave(lockKey)}
}



/* Searchable name-only dropdowns for partner, item and warehouse selectors. */
function factoryEnh(){const root=ACT||document;root.querySelectorAll("td:not([data-factory-date-checked])").forEach(c=>{c.dataset.factoryDateChecked="1";if(/^\d{4}-\d{2}-\d{2}$/.test(c.textContent.trim())){c.dataset.v=c.textContent.trim();c.textContent=dfm(c.dataset.v)}});root.querySelectorAll("table.l").forEach((t,ti)=>{if(t.dataset.factoryEnhanced==="1")return;const all=[...t.querySelectorAll("tr")],hd=all.find(r=>r.querySelector("th"))||all[0],rows=all.filter(r=>r.querySelector("td"));if(!hd)return;t.dataset.factoryEnhanced="1";const headers=[...hd.children],sig=((CUR&&CUR.sid)||tab)+"|"+headers.map(x=>x.textContent.trim()).join("|")+"|"+ti,storageKey="factory-table-prefs:"+sig,searchKey="factory-table-search:"+sig;let pref={};try{pref=JSON.parse(localStorage.getItem(storageKey)||"{}")}catch(_){}let q="";try{q=sessionStorage.getItem(searchKey)||""}catch(_){}if(!t.dataset.factorySearchId)t.dataset.factorySearchId="factory-table-"+(ti+1)+"-"+Math.random().toString(36).slice(2,8);if(!t.previousElementSibling?.querySelector('[data-search-table-id="'+t.dataset.factorySearchId+'"]')){const bar=document.createElement("div");bar.className="row factory-table-tools";bar.innerHTML='<input type="search" data-factory-global-search="1" data-search-scope="table-'+t.dataset.factorySearchId+'" data-search-table-id="'+t.dataset.factorySearchId+'" placeholder="بحث (يحتوي على...)"><button type="button" class="g" aria-label="تصدير Excel">Excel</button>';t.parentNode.insertBefore(bar,t);const inp=bar.querySelector("input");try{inp.value=sessionStorage.getItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+inp.dataset.searchScope)||q}catch(_){inp.value=q}inp.addEventListener("input",()=>{try{sessionStorage.setItem(searchKey,inp.value)}catch(_){}factorySearchApply(inp)});bar.querySelector("button").onclick=()=>xl(t,rows)}const sort=(ci,dir,save=true)=>{const body=rows[0]?.parentNode;if(!body)return;const foot=all.filter(r=>r!==hd&&!r.querySelector("td"));[...rows].sort((a,b)=>factorySortValues(key(a.children[ci]||a),key(b.children[ci]||b),dir)).forEach(r=>body.appendChild(r));foot.forEach(r=>body.appendChild(r));headers.forEach((h,i)=>h.dataset.d=i===ci?(dir===-1?"-1":"1"):"");if(save){pref.sort={ci,dir};try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}}};headers.forEach((h,i)=>{if(h.colSpan>1||!h.textContent.trim())return;h.style.cursor="pointer";h.title="اضغط للترتيب";h.onclick=()=>sort(i,h.dataset.d==="1"?-1:1)});const dateCol=headers.findIndex(h=>/التاريخ|الوقت|date/i.test(h.textContent));
 if(pref.sort&&pref.sort.ci<headers.length)sort(pref.sort.ci,pref.sort.dir,false);
 else if(dateCol>=0)sort(dateCol,-1,false);const visible=Array.isArray(pref.columns)?pref.columns:headers.map((_,i)=>i),apply=()=>[...t.querySelectorAll("tr")].forEach(r=>[...r.children].forEach((c,i)=>{if(c.colSpan<=1)c.hidden=!visible.includes(i)}));apply();const chooser=document.createElement("details");chooser.className="factory-column-chooser";chooser.innerHTML='<summary>'+(LANGEN?'Choose visible columns and save':'اختيار الأعمدة الظاهرة وحفظها')+'</summary><div class="factory-column-options">'+headers.map((h,i)=>'<label><input type="checkbox" data-col="'+i+'" '+(visible.includes(i)?"checked":"")+'> '+factoryEsc(h.textContent.trim()||(LANGEN?("Column "+(i+1)):("عمود "+(i+1))))+'</label>').join("")+'</div>';chooser.onchange=e=>{const b=e.target;if(!(b instanceof HTMLInputElement)||!b.dataset.col)return;const i=+b.dataset.col;if(b.checked&&!visible.includes(i))visible.push(i);else if(!b.checked){const x=visible.indexOf(i);if(x>=0)visible.splice(x,1)}if(!visible.length){b.checked=true;visible.push(i)}pref.columns=[...visible];try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}apply()};t.parentNode.insertBefore(chooser,t.nextSibling);if(!t.closest(".factory-table-scroll")){const w=document.createElement("div");w.className="factory-table-scroll";t.parentNode.insertBefore(w,t);w.appendChild(t)}});factoryEnhanceCombos(root);if(root.querySelector("#assistant-partner-kind")&&typeof fillAssistantPartners==="function")fillAssistantPartners();root.querySelectorAll(".summary-details").forEach((d,i)=>{
  // Key on the card's own heading, not its position. Position shifts whenever a
  // zero-balance card is hidden, which reopened the wrong card after a reload.
  const cardEl=d.closest(".sc"),heading=(cardEl?.querySelector(".sh b")?.textContent||"").trim(),
   title=heading||(d.querySelector("summary")?.textContent||"details").trim(),
   k="factory-summary-open:"+((CUR&&CUR.sid)||tab)+":"+title;
  d.dataset.factoryDetailKey=k;
  try{d.open=localStorage.getItem(k)==="1"}catch(_){}
 });root.querySelectorAll("[data-factory-global-search]").forEach(factorySearchApply);if(typeof compactFormFields==="function")compactFormFields(root);factorySyncDateBoxes(root);factoryRefreshEndDates();factoryStartDayRollover();}

function factoryEnhanceNameSelects(root){
 const ids=["pt","vp","wi","it","materialItem","materialWarehouse","a0","pwh","ty","ww","rw"];
 root.querySelectorAll("select").forEach(sel=>{
  if(!ids.includes(sel.id)||sel.multiple||sel.dataset.factorySearchReady==="1")return;
  // This enhancer owns the field once it runs, so the generic combo wrapper must
  // not add a second box for the same select.
  if(sel.dataset.factoryCombo==="1")return;
  sel.dataset.factorySearchReady="1";
  const wrapper=document.createElement("div");wrapper.className="factory-search-select";
  const input=document.createElement("input");input.type="search";input.autocomplete="off";input.spellcheck=false;
  input.placeholder=({pt:"ابحث باسم العميل أو المورد",vp:"ابحث باسم الطرف",wi:"ابحث باسم الصنف",it:"ابحث باسم الصنف",materialItem:"ابحث باسم المادة",materialWarehouse:"ابحث باسم المخزن",a0:"ابحث باسم المخزن",pwh:"ابحث باسم المخزن",ty:"ابحث باسم المخزن",ww:"ابحث باسم المخزن",rw:"ابحث باسم المخزن"})[sel.id]||"اكتب الاسم للاختيار";
  const list=document.createElement("div");list.className="factory-search-options";list.hidden=true;list.setAttribute("role","listbox");
  const selected=()=>sel.options[sel.selectedIndex]?.textContent?.trim()||"";
  const draw=filter=>{const q=String(filter||"").trim().toLocaleLowerCase("ar");list.replaceChildren();[...sel.options].filter(o=>!q||o.textContent.toLocaleLowerCase("ar").includes(q)).slice(0,80).forEach(o=>{const b=document.createElement("button");b.type="button";b.textContent=o.textContent.trim();b.setAttribute("role","option");b.addEventListener("pointerdown",e=>e.preventDefault());b.addEventListener("click",()=>{sel.value=o.value;input.value=o.textContent.trim();list.hidden=true;sel.dispatchEvent(new Event("change",{bubbles:true}))});list.appendChild(b)});if(!list.childElementCount){const empty=document.createElement("div");empty.className="factory-search-empty";empty.textContent="لا توجد أسماء مطابقة";list.appendChild(empty)}};
  input.value=selected();input.dataset.lastValue=sel.value;input.addEventListener("focus",()=>{if(input.dataset.lastValue!==sel.value){input.value=selected();input.dataset.lastValue=sel.value}draw(input.value);list.hidden=false});input.addEventListener("input",()=>{draw(input.value);list.hidden=false});input.addEventListener("keydown",e=>{if(e.key==="Escape"){list.hidden=true;input.blur()}if(e.key==="Enter"){const first=list.querySelector("button");if(first){e.preventDefault();first.click()}}});
  sel.addEventListener("change",()=>{input.value=selected();input.dataset.lastValue=sel.value});sel.insertAdjacentElement("beforebegin",wrapper);wrapper.append(input,list);wrapper.append(sel);sel.style.display="none";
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
