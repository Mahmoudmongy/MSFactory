/* MSFactory UI — production orders screen renderer. */
function factoryRenderProductionScreen(){
 const key="prod",query=fv(key,"q");
 const orders=[...(S.po||[])].filter(o=>(!query||ci(o.no,query)||ci(pnm(o),query)||ci(o.desc,query))&&(!fv(key,"st")||String(o.st)===String(fv(key,"st")))&&fin(key,o.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(Number(b.ts)||0)-(Number(a.ts)||0));
 const rows=U(orders,o=>{
  const quantity=o.st==2?(o.rec||[]).reduce((n,r)=>n+(Number(r.qty)||0),0):poQty(o),status=["جديد","قيد التنفيذ","مكتمل"][Number(o.st)]||"غير محدد";
  const actions='<button type="button" class="g" title="عرض تفاصيل المواد والتكاليف" aria-label="عرض تفاصيل المواد والتكاليف" onclick="showProductionDetails('+jsArg(String(o.id))+')">◉</button><button type="button" class="g" title="طباعة باركود الأمر" aria-label="طباعة باركود الأمر" onclick="poLb('+jsArg(String(o.id))+')">▤</button><button type="button" class="g" title="طباعة أمر الإنتاج" aria-label="طباعة أمر الإنتاج" onclick="poPrint('+jsArg(String(o.id))+')">▣</button>'+
   (can("edit")?(o.st==0?'<button type="button" title="بدء التنفيذ" aria-label="بدء التنفيذ" onclick="adv('+jsArg(String(o.id))+')">▶</button>':o.st==1?'<button type="button" title="تسليم للمخزن" aria-label="تسليم للمخزن" onclick="rcvForm('+jsArg(String(o.id))+')">⇩</button>':'')+'<button type="button" class="g" title="إضافة تكلفة غير مخزونة" aria-label="إضافة تكلفة غير مخزونة" onclick="xForm('+jsArg(String(o.id))+')">＋</button><button type="button" class="g" title="تعديل أمر الإنتاج" aria-label="تعديل أمر الإنتاج" onclick="editPO('+jsArg(String(o.id))+')">✎</button>':'')+
   (can("del")?'<button type="button" class="d" title="تراجع آمن عن أمر الإنتاج" aria-label="تراجع آمن عن أمر الإنتاج" onclick="delRef('+jsArg("po")+','+jsArg(String(o.id))+')">↶</button>':'');
  return '<tr><td>'+factoryEsc(sd(o))+'</td><td dir="ltr">'+factoryEsc(o.no)+'</td><td>'+factoryEsc(pnm(o))+'</td><td>'+qf(quantity)+'</td><td>'+factoryEsc(whPath(o.wh))+'</td><td>'+factoryEsc((o.mats||[]).map(m=>(it_(m.iid)||{}).name).filter(Boolean).join(" · ")||"—")+'</td><td><span class="factory-status-chip '+(o.st==2?"is-paid":o.st==1?"is-partial":"is-unpaid")+'">'+status+'</span></td><td class="factory-row-actions">'+actions+'</td></tr>';
 });
 const selected=orders.find(o=>String(o.id)===String(factoryProductionSelection))||(orders.length?orders[0]:null);
 if(selected)factoryProductionSelection=String(selected.id);
 return ph(N.prod,(can("edit")?'<button type="button" class="new" onclick="poForm()">+ أمر إنتاج جديد</button>':'')+'<button type="button" class="g" onclick="exportActiveTable()">تصدير Excel</button>')+
  fbar(key,[["q","text","رقم الأمر أو الصنف أو البيان"],["st","sel","الحالة",[["","الكل"],["0","جديد"],["1","قيد التنفيذ"],["2","مكتمل"]]],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["wh","sel","المخزن",[["","كل المخازن"],...(S.wh||[]).map(w=>[String(w.id),whPath(w.id)])],false,1]])+
  '<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ</th><th>رقم الأمر</th><th>الصنف النهائي</th><th>الكمية المطلوبة / المستلمة</th><th>المخزن</th><th>المواد</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="8" class="mu">لا توجد أوامر إنتاج مطابقة</td></tr>')+'</tbody></table></div>'+
  (selected?renderProductionDetails(selected):'<div class="card mu">اختر أمر إنتاج لعرض تفاصيل المواد والتكاليف.</div>');
}
