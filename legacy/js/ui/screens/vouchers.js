/* MSFactory UI — unified receipts and payments screen renderer. */
let FACTORY_VOUCHER_TAB=null;
function factorySetVoucherTab(dir){
 if(!["in","out"].includes(dir)||!allowed().some(item=>item[0]===(dir==="in"?"rc":"py")))return;
 FACTORY_VOUCHER_TAB=dir;
 tab=dir==="in"?"rc":"py";
 render();
}
function factoryRenderVouchersScreen(dir){
 const screenId=CUR&&CUR.kind==="screen"?CUR.sid:(dir==="out"?"py":"rc");
 if(window.__factoryVoucherLastScreen!==screenId){
  window.__factoryVoucherLastScreen=screenId;
  FACTORY_VOUCHER_TAB=dir==="out"?"out":"in";
 }
 const active=FACTORY_VOUCHER_TAB||"in";
 if(!allowed().some(item=>item[0]===(active==="in"?"rc":"py")))return '<div class="card mu">لا تملك صلاحية عرض هذه الشاشة.</div>';
 const k="v"+active,query=fv(k,"q"),label=(ar,en)=>LANGEN?en:ar,accountText=v=>voucherAccounts(v).map(x=>an(x.a)+" "+cur_(x.a)).join(" ");
 const l=[...S.vch].filter(v=>v.dir===active&&ci(v.no,fv(k,"no"))&&ci(v.who,fv(k,"pt"))&&(!query||[v.no,v.title,v.who,v.desc,accountText(v),Object.keys(v.alloc||{}).map(id=>(S.docs.find(d=>d.id==id)||{}).no).join(" ")].join(" ").toLocaleLowerCase("ar").includes(String(query).toLocaleLowerCase("ar")))&&(!fv(k,"ac")||voucherAccounts(v).some(x=>x.a==fv(k,"ac")))&&fin(k,v.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
 const total=l.reduce((sum,voucher)=>sum+(Number(voucher.total)||0),0);
 const title=label("المقبوضات والمدفوعات","Receipts & payments"),permittedIds=new Set(allowed().map(item=>item[0]));
 const switcher='<div class="factory-screen-tabs" role="tablist" aria-label="'+title+'">'+
  (permittedIds.has("rc")?'<button type="button" role="tab" aria-selected="'+(active==="in")+'" class="'+(active==="in"?"is-active":"")+'" onclick="factorySetVoucherTab(\'in\')">'+label("المقبوضات","Receipts")+'</button>':"")+
  (permittedIds.has("py")?'<button type="button" role="tab" aria-selected="'+(active==="out")+'" class="'+(active==="out"?"is-active":"")+'" onclick="factorySetVoucherTab(\'out\')">'+label("المدفوعات","Payments")+'</button>':"")+'</div>';
 return ph(title,'<button type="button" class="new" onclick="vForm(\''+active+'\')">+ '+(active==="in"?label("سند قبض جديد","New receipt"):label("سند دفع جديد","New payment"))+'</button>')+switcher+fbar(k,[["q","text",label("بحث في المرجع أو الحساب أو الطرف أو البيان","Search reference, account, party or description")],["no","text",label("رقم السند","Voucher no.")],["pt","text",active==="in"?label("اسم الدافع","Payer"):label("اسم المستفيد","Payee")],["ac","sel","الحساب",[["",label("كل الحسابات","All accounts")],...S.accts.filter(a=>a.cash).map(a=>[a.id,a.name])]],[ "from","date","من تاريخ"],["to","date","إلى تاريخ"]])+'<div class="table-wrap factory-table-scroll"><table class="l factory-summary-vouchers" data-summary-kind="vouchers" data-voucher-direction="'+active+'"><thead><tr><th>'+label("التاريخ","Date")+'</th><th>'+label("المرجع","Reference")+'</th><th>'+label("العنوان","Title")+'</th><th>'+(active==="in"?label("الدافع","Payer"):label("المستفيد","Payee"))+'</th><th>'+label("البيان","Description")+'</th><th>'+(active==="in"?label("حساب القبض","Receipt account"):label("حساب الدفع","Payment account"))+'</th><th>'+label("المبلغ","Amount")+'</th><th>'+label("الفواتير المسددة","Invoices settled")+'</th><th>'+label("تابع لـ","Linked to")+'</th><th class="factory-action-column">'+label("الإجراءات","Actions")+'</th></tr></thead><tbody>'+(U(l,v=>'<tr><td>'+dfm(v.date)+'</td><td>'+factoryEsc(v.no)+'</td><td>'+factoryEsc(v.title||"—")+'</td><td>'+factoryEsc(v.who||"—")+'</td><td><span class="factory-voucher-description" title="'+factoryEsc(v.desc||"—")+'">'+factoryEsc(v.desc||"—")+'</span></td><td>'+factoryEsc(voucherAccounts(v).map(x=>an(x.a)+" ("+cur_(x.a)+")").join("، ")||"—")+'</td><td>'+lk(f(v.total)+" ج.م",'refView('+v.id+','+jsArg("vch")+')')+'</td><td>'+factoryEsc(Object.keys(v.alloc||{}).map(id=>(S.docs.find(d=>d.id==id)||{}).no).filter(Boolean).join("، ")||"—")+'</td><td>'+factoryEsc(v.link==="sales"?"مبيعات / عام":(S.po.find(o=>o.id==v.link)||{}).no||"—")+'</td><td><span class="factory-row-actions"><button type="button" class="g factory-icon-action" title="عرض التفاصيل" aria-label="عرض التفاصيل" onclick="refView('+v.id+','+jsArg("vch")+')">◉</button> <button type="button" class="g factory-icon-action" title="طباعة السند" aria-label="طباعة السند" onclick="vPrint('+v.id+')">▣</button>'+(can("edit")?'<button type="button" class="g factory-icon-action" title="تعديل" aria-label="تعديل" onclick="editV('+v.id+')">✎</button>':'')+(can("del")?'<button type="button" class="d factory-icon-action" title="حذف" aria-label="حذف" onclick="delRef(\'vch\','+v.id+')">⌫</button>':'')+'</span></td></tr>')||'<tr><td colspan="10" class="mu">'+label("لا توجد سندات مطابقة","No matching vouchers")+'</td></tr>')+'</tbody><tfoot><tr><th colspan="6">إجمالي السندات</th><th>'+f(total)+' '+(LANGEN?"EGP":"ج.م")+'</th><th colspan="3"></th></tr></tfoot></table></div>';
}
