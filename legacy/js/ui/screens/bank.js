/* MSFactory UI — cash and bank accounts screen renderer. */
function factoryRenderBankScreen(){
 const key="bank",query=String(fv(key,"q")||"").trim(),movementQuery=String(fv(key,"mv")||"").trim();
 const currency=String(fv(key,"cur")||""),accountFilter=String(fv(key,"acct")||"");
 const balMin=fv(key,"bal1"),balMax=fv(key,"bal2"),moveDir=fv(key,"dir");
 const accounts=S.accts||[],accountById=new Map(accounts.map(a=>[String(a.id),a])),childrenByParent=new Map();
 accounts.forEach(a=>{const parent=String(a.parentId??"");if(!childrenByParent.has(parent))childrenByParent.set(parent,[]);childrenByParent.get(parent).push(a);});
 const cash=accounts.filter(a=>a.cash);
 const cashChildren=id=>childrenByParent.get(String(id))||[];
 const cashDescendants=id=>{const out=[],seen=new Set([String(id)]);const walk=parent=>cashChildren(parent).forEach(a=>{const aid=String(a.id);if(seen.has(aid))return;seen.add(aid);out.push(a);walk(a.id);});walk(id);return out;};
 const cashIds=new Set();cash.forEach(a=>{cashIds.add(String(a.id));cashDescendants(a.id).forEach(child=>cashIds.add(String(child.id)));});
 const ledgerDate=l=>String(l.d||(l.ts?lday(new Date(l.ts)):""));
 const ownMatch=a=>!query||ci(a.name,query)||ci(a.code,query)||ci(accountLabel(a),query);
 const hasMatch=(a,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return false;seen.add(id);return ownMatch(a)||cashChildren(id).some(ch=>hasMatch(ch,seen));};
 const hasCurrency=(a,c,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return false;seen.add(id);return cur_(a)===c||cashChildren(id).some(ch=>hasCurrency(ch,c,seen));};
 const hasCashAncestor=a=>{let parent=a.parentId;const seen=new Set();while(parent!==null&&parent!==undefined&&parent!==""){const p=accountById.get(String(parent));if(!p||seen.has(String(p.id)))break;if(p.cash)return true;seen.add(String(p.id));parent=p.parentId;}return false;};
 const currencyBalances=(a,seen)=>{seen=seen||new Set();const id=String(a.id),out=new Map();if(seen.has(id))return out;seen.add(id);const c=cur_(a);out.set(c,(out.get(c)||0)+balc(a.id,"",S.per.to));cashChildren(id).forEach(ch=>currencyBalances(ch,seen).forEach((value,cc)=>out.set(cc,(out.get(cc)||0)+value)));return out;};
 const totalEgp=(a,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return 0;seen.add(id);return bal(a.id,"",S.per.to)+cashChildren(id).reduce((sum,ch)=>sum+totalEgp(ch,seen),0);};
 const withinBalance=a=>{if(!balMin&&!balMax)return true;const v=totalEgp(a);return (!balMin||v>=Number(balMin))&&(!balMax||v<=Number(balMax));};
 const roots=cash.filter(a=>!hasCashAncestor(a)&&(!currency||hasCurrency(a,currency))&&(!query||hasMatch(a))&&withinBalance(a))
  .sort((a,b)=>String(a.code||a.name||"").localeCompare(String(b.code||b.name||""),"ar"));
 const visibleTotalByCurrency=new Map();
 roots.forEach(root=>currencyBalances(root).forEach((value,c)=>{if(!currency||currency===c)visibleTotalByCurrency.set(c,(visibleTotalByCurrency.get(c)||0)+value);}));
 const visibleTotalEgp=roots.reduce((sum,a)=>sum+totalEgp(a),0);
 const row=(a,level)=>{
  const kids=cashChildren(a.id).filter(ch=>(!currency||hasCurrency(ch,currency))&&(!query||ownMatch(a)||hasMatch(ch)));
  const collapseKey="factory-account-collapsed:"+String(a.id),storedCollapse=localStorage.getItem(collapseKey),closed=kids.length>0&&(storedCollapse===null||storedCollapse==="1");
  const accountBalances=currencyBalances(a),shownBalances=[...accountBalances.entries()].filter(([c])=>!currency||currency===c);
  const accountCode=JSON.stringify(String(a.id)).replace(/"/g,"&quot;");
  const label=factoryEsc(accountLabel(a));
  const arrow=kids.length?'<button type="button" class="g account-tree-toggle factory-bank-tree-toggle factory-icon-action" title="'+(closed?"إظهار الحسابات الفرعية":"إخفاء الحسابات الفرعية")+'" aria-label="'+(closed?"إظهار":"إخفاء")+' الحسابات الفرعية لـ '+label+'" aria-expanded="'+String(!closed)+'" onclick="toggleAccountTree('+Number(a.id)+')">'+(closed?"▸":"▾")+'</button> ':'';
  const meta=kids.length?(cashChildren(a.id).length+(LANGEN?" subaccounts":" حساب فرعي")):(level===0?(LANGEN?"Main account":"حساب رئيسي مستقل"):(LANGEN?"Subaccount":"حساب فرعي"));
  const amountLinks=shownBalances.map(([c,value])=>'<b>'+lk(f(value)+" "+(c==="EGP"?(LANGEN?"EGP":"ج.م"):factoryEsc(c)),"drillAcct("+Number(a.id)+")")+'</b>').join('<span class="factory-bank-currency-separator"> · </span>');
  const edit=can("edit")?'<button type="button" class="g factory-bank-edit factory-icon-action" title="تعديل اسم الحساب" aria-label="تعديل اسم الحساب" onclick="editAcc('+accountCode+')">✎</button>':"";
  const line='<div class="factory-bank-account-row" style="--bank-depth:'+level+'"><div class="factory-bank-account-name">'+arrow+'<span class="factory-bank-account-title">'+label+'<small>'+meta+'</small></span></div><div class="factory-bank-account-end"><span class="factory-bank-balances">'+(amountLinks||"—")+'</span>'+edit+'</div></div>';
  return '<div class="factory-bank-node">'+line+(kids.length&&!closed?'<div class="factory-bank-children">'+kids.map(ch=>row(ch,level+1)).join("")+'</div>':"")+'</div>';
 };
 const from=fv(key,"from")||"",to=fv(key,"to")||S.per.to||td();
 const selectedIds=new Set();
 if(accountFilter){const root=cash.find(a=>String(a.id)===accountFilter);if(root){selectedIds.add(String(root.id));cashDescendants(root.id).forEach(child=>selectedIds.add(String(child.id)));}}
 const beforeDate=from?(()=>{const d=new Date(from+"T12:00:00");d.setDate(d.getDate()-1);return lday(d);})():"";
 const allPeriodRows=(S.L||[]).filter(l=>cashIds.has(String(l.a))&&(!accountFilter||selectedIds.has(String(l.a)))&&(!currency||cur_(ac_(l.a))===currency)&&(!from||ledgerDate(l)>=from)&&(!to||ledgerDate(l)<=to));
 const matchesMovement=(l)=>{const net=(Number(l.dr)||0)-(Number(l.cr)||0);
  if(moveDir&&(moveDir==="in"?net<=0:net>=0))return false;
  if(!movementQuery)return true;const text=[l.ref,l.desc,an(l.a),pn(l.pid),l.src].filter(Boolean).join(" ");return typeof factorySearchMatch==="function"?factorySearchMatch(text,movementQuery):text.toLocaleLowerCase("ar").includes(movementQuery.toLocaleLowerCase("ar"));};
 const visibleRows=allPeriodRows.filter(matchesMovement);
 const running=new Map([...cashIds].map(id=>[id,from?balc(id,"",beforeDate):0]));
 const ordered=allPeriodRows.slice().sort((a,b)=>ledgerDate(a).localeCompare(ledgerDate(b))||(Number(a.ts)||0)-(Number(b.ts)||0)),balances=new Map(),endingBalances=new Map();
 ordered.forEach(l=>{const a=ac_(l.a),id=String(l.a),foreign=cur_(a)!=="EGP",delta=foreign?(Number(l.fc)||0)*nat(a):(Number(l.dr||0)-Number(l.cr||0))*nat(a),balance=(running.get(id)||0)+delta;running.set(id,balance);balances.set(l,balance);endingBalances.set(id,balance);});
 const movementRows=visibleRows.slice().sort((a,b)=>ledgerDate(b).localeCompare(ledgerDate(a))||(Number(b.ts)||0)-(Number(a.ts)||0)).map(l=>{
  const a=ac_(l.a),foreign=cur_(a)!=="EGP",fc=Number(l.fc)||0,debit=foreign?(fc>.005?fc:0):(Number(l.dr)||0),credit=foreign?(fc<-.005?Math.abs(fc):0):(Number(l.cr)||0);
  return '<tr data-summary-account-id="'+factoryEsc(String(l.a))+'" data-summary-balance="'+String(endingBalances.get(String(l.a))||0)+'" data-summary-currency="'+factoryEsc(cur_(a))+'"><td data-label="التاريخ">'+factoryEsc(dfm(ledgerDate(l)))+'</td><td data-label="المرجع" dir="ltr">'+factoryEsc(l.ref||"—")+'</td><td data-label="الحساب">'+factoryEsc(an(l.a))+'</td><td data-label="البيان">'+factoryEsc(l.desc||"—")+'</td><td data-label="مدين" class="factory-ledger-number">'+(debit>.005?f(debit)+" "+factoryEsc(cur_(a)):"—")+'</td><td data-label="دائن" class="factory-ledger-number">'+(credit>.005?f(credit)+" "+factoryEsc(cur_(a)):"—")+'</td><td data-label="الرصيد" class="factory-ledger-number">'+f(balances.get(l)||0)+" "+factoryEsc(cur_(a))+'</td><td data-label="التفاصيل" class="factory-action-column factory-col-actions">'+(typeof rb==="function"?rb(l):"")+'</td><td data-label="الطرف">'+factoryEsc(pn(l.pid)||"—")+'</td><td data-label="مصدر الحركة">'+factoryEsc(l.src||"—")+'</td><td data-label="العملة">'+factoryEsc(cur_(a)||"EGP")+'</td></tr>';
 }).join("");
 const totalsHtml=visibleTotalByCurrency.size?[...visibleTotalByCurrency.entries()].map(([c,value])=>'<div class="row sp"><span>'+factoryEsc(c)+'</span><b>'+f(value)+" "+(c==="EGP"?(LANGEN?"EGP":"ج.م"):factoryEsc(c))+'</b></div>').join(""):'<div class="mu">لا توجد حسابات نقدية مطابقة</div>';
 const accountsInFilter=cash.filter(a=>!hasCashAncestor(a));
 return ph(N.bank,(can("edit")?'<button type="button" class="new" onclick="bForm()">+ حساب نقدي / بنك جديد</button><button type="button" class="g" onclick="cashTransferForm()">تحويل بين الحسابات</button>':'')+'<button type="button" class="g" onclick="exportCashMovements()">تصدير حركة الحساب</button>')+
  fbar(key,[["q","text","اسم الحساب أو كوده"],["mv","text","المرجع أو البيان أو الطرف"],["cur","sel","العملة",["",...S.curs]],["acct","sel","الحساب",[["","كل الحسابات"],...accountsInFilter.map(a=>[String(a.id),accountLabel(a)+" ("+cur_(a)+")"])]],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["dir","sel","نوع الحركة",[["","الكل"],["in","وارد (مدين)"],["out","صادر (دائن)"]],false,1],["bal1","num","الرصيد من",null,false,1],["bal2","num","الرصيد إلى",null,false,1]])+
  '<section class="card factory-cash-tree factory-data-panel"><div class="factory-panel-head"><b>الأرصدة حسب الحساب الرئيسي</b><span>'+roots.length+' حسابات رئيسية</span></div><div class="factory-bank-tree">'+(roots.map(a=>row(a,0)).join("")||'<div class="mu">لا توجد حسابات نقدية مطابقة</div>')+'</div><div class="factory-cash-totals"><b>'+(LANGEN?"Totals by currency (kept separate)":"إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)")+'</b>'+totalsHtml+(visibleTotalByCurrency.has("EGP")||!currency?'<div class="row sp"><span>'+(LANGEN?"Total EGP equivalent":"إجمالي المعادل بالجنيه المصري")+'</span><b>'+f(visibleTotalEgp)+' '+(LANGEN?"EGP":"ج.م")+'</b></div>':"")+'</div></section>'+
  '<section class="card factory-cash-movements factory-data-panel"><div class="factory-panel-head"><b>حركة الحساب</b><span>حسب الفترة والحساب المحددين</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered factory-summary-cash-movements" data-summary-kind="cash-movements"><thead><tr><th>التاريخ</th><th>المرجع</th><th>الحساب</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th class="factory-action-column">التفاصيل</th><th data-column-default-hidden="true">الطرف</th><th data-column-default-hidden="true">مصدر الحركة</th><th data-column-default-hidden="true">العملة</th></tr></thead><tbody>'+(movementRows||'<tr><td colspan="11" class="mu">لا توجد حركات نقدية مطابقة للفترة المحددة</td></tr>')+'</tbody></table></div></section>';
}
