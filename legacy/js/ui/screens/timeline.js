/* MSFactory UI — audit and activity timeline screen renderer. */
function factoryRenderTimelineScreen(){
 const key="timeline",query=fv(key,"q"),from=fv(key,"from"),to=fv(key,"to"),kind=fv(key,"kind"),entries=[];
 (S.docs||[]).forEach(d=>entries.push({ts:d.ts,source:"doc",id:d.id,type:TN[d.t]||"مستند",ref:d.no,party:pn(d.pid),user:d.userName||d.created_by||d.createdBy||"—",amount:d.total,desc:[d.note,...(d.lines||[]).map(x=>x.name+" × "+x.qty)].filter(Boolean).join(" — ")}));
 (S.vch||[]).forEach(v=>entries.push({ts:v.ts,source:"vch",id:v.id,type:v.title||(v.dir==="in"?"سند قبض":"سند دفع"),ref:v.no,party:v.who||pn(v.pid),user:v.userName||v.created_by||v.createdBy||"—",amount:v.total,desc:[v.title,v.who,v.desc].filter(Boolean).join(" — ")}));
 (S.po||[]).forEach(o=>entries.push({ts:o.ts,source:"po",id:o.id,type:"أمر إنتاج",ref:o.no,party:pnm(o),user:o.userName||o.created_by||o.createdBy||"—",amount:poCost(o),desc:o.desc||""}));
 (S.je||[]).filter(j=>j.id).forEach(j=>entries.push({ts:j.ts,source:"je",id:j.id,type:"قيد يومية",ref:j.no,party:"",user:j.userName||j.created_by||j.createdBy||"—",amount:(S.L||[]).filter(x=>String(x.rid)===String(j.id)&&x.src===(j.src||"je")).reduce((n,x)=>n+(Number(x.dr)||0),0),desc:j.desc||""}));
 (S.wo||[]).forEach(w=>entries.push({ts:w.ts,source:"wo",id:w.id,type:"هالك مخزون",ref:w.ref,party:"",user:w.userName||w.created_by||w.createdBy||"—",amount:w.c,desc:w.desc||""}));
 const undoGroups=new Map();
 (S.L||[]).filter(x=>x.src==="undo"&&x.undoOf).forEach(x=>{const id=String(x.rid);let entry=undoGroups.get(id);if(!entry){entry={ts:x.ts,source:"undo",id:x.rid,type:"تراجع آمن",ref:x.ref,party:"",user:x.userName||x.created_by||"—",amount:0,desc:x.desc||"",originalSource:x.undoOf.src,originalId:x.undoOf.id};undoGroups.set(id,entry);}entry.amount+=Number(x.dr)||0;});
 entries.push(...undoGroups.values());
 const rows=entries.filter(x=>{const date=x.ts?lday(new Date(x.ts)):"";return !!x.ts&&(!from||date>=from)&&(!to||date<=to)&&(!kind||x.source===kind)&&(!query||[x.type,x.ref,x.party,x.user,x.desc].join(" ").toLocaleLowerCase("ar").includes(query.toLocaleLowerCase("ar")));}).sort((a,b)=>b.ts-a.ts);
 const html=U(rows,x=>{
  // Resolve the actual source type: imported journal entries keep manager_import
  // on their ledger rows even though the timeline action is "je".
  const sourceRow=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[x.source]?.find?.(r=>String(r.id)===String(x.id));
  const ledgerSource=x.source==="je"?(sourceRow?.src||"je"):x.source==="undo"?"undo":x.source==="doc"?"doc":x.source==="vch"?"vch":x.source==="po"?"po":x.source==="wo"?"wo":"";
  const posted=x.source==="undo"||(S.L||[]).some(l=>String(l.rid)===String(x.id)&&l.src===ledgerSource);
  // An imported Manager.io record is a kept historical record, not pending
  // work; showing "غير مرحّلة" misreported it as unposted.
  const historical=!!sourceRow?.manager_read_only;
  const chipClass=x.source==="undo"||historical?"is-paid":posted?"is-paid":"is-unpaid";
  const chipLabel=x.source==="undo"?"تم إنشاء عكس آمن":historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة";
  let actions="";
  if(x.source==="undo"){
   actions='<div class="factory-row-actions"><button type="button" class="g" title="عرض تفاصيل حركة التراجع" aria-label="عرض تفاصيل حركة التراجع" onclick="undoView('+Number(x.id)+')">◉</button></div>';
  }else if(["doc","vch","je"].includes(x.source)&&typeof partnerStatementActions==="function"){
   actions=partnerStatementActions({actionId:x.id,actionSrc:x.source,record:sourceRow});
  }else{
   const details='<button type="button" class="g" title="عرض تفاصيل الحركة" aria-label="عرض تفاصيل الحركة" onclick="openRef('+jsArg(x.source)+','+Number(x.id)+')">◉</button>';
   const canEditOrder=x.source==="po"&&Number(sourceRow?.st)===0&&!historical&&!!sourceRow?.cloudId&&can("edit","prod");
   const canCancelOrder=x.source==="po"&&Number(sourceRow?.st)===0&&!historical&&!!sourceRow?.cloudId&&can("del","prod");
   const canReverseOrder=x.source==="po"&&Number(sourceRow?.st)===1&&!historical&&!!sourceRow?.cloudId&&can("del","prod");
   const canReverseDamage=x.source==="wo"&&!historical&&!!sourceRow?.cloudId&&!sourceRow?.reversed_at&&!sourceRow?.reversedAt&&can("del","stock");
   const edit=canEditOrder?'<button type="button" class="g" title="تعديل أمر الإنتاج" aria-label="تعديل أمر الإنتاج" onclick="editRef(\'po\','+Number(x.id)+',\'prod\')">✎</button>':'';
   const cancel=canCancelOrder?'<button type="button" class="d" title="إلغاء مسودة أمر الإنتاج" aria-label="إلغاء مسودة أمر الإنتاج" onclick="delRef(\'po\','+Number(x.id)+',\'prod\')">إلغاء</button>':'';
   const reverse=canReverseOrder?'<button type="button" class="d" title="تراجع آمن عن أمر الإنتاج" aria-label="تراجع آمن عن أمر الإنتاج" onclick="delRef(\'po\','+Number(x.id)+',\'prod\')">↶</button>':canReverseDamage?'<button type="button" class="d" title="تراجع آمن عن حركة الهالك" aria-label="تراجع آمن عن حركة الهالك" onclick="delRef(\'wo\','+Number(x.id)+',\'stock\')">↶</button>':'';
   actions='<div class="factory-row-actions">'+details+edit+cancel+reverse+'</div>';
  }
  return '<tr><td>'+factoryEsc(fts(x.ts))+'</td><td>'+factoryEsc(x.user||"—")+'</td><td>'+factoryEsc(x.type)+'</td><td>'+factoryEsc([x.ref,x.party,x.desc].filter(Boolean).join(" — "))+'</td><td><span class="factory-status-chip '+chipClass+'">'+chipLabel+'</span></td><td class="factory-action-column">'+actions+'</td><td>'+factoryEsc(x.party||"—")+'</td><td>'+factoryEsc(x.amount==null?"—":f(x.amount))+'</td><td>'+factoryEsc(x.source||"—")+'</td></tr>';
 });
 return ph(N.tl)+
  fbar(key,[["q","text","المستخدم أو الإجراء أو المرجع أو البيان"],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["kind","sel","نوع الحركة",[["","الكل"],["doc","الفواتير والمرتجعات"],["vch","السندات"],["po","أوامر الإنتاج"],["je","القيود"],["wo","الهالك"],["undo","التراجع الآمن"]]]])+
  '<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ والوقت</th><th>المستخدم</th><th>الإجراء</th><th>البيان</th><th>النتيجة</th><th>التفاصيل</th><th data-column-default-hidden="true">الطرف</th><th data-column-default-hidden="true">المبلغ</th><th data-column-default-hidden="true">مصدر الحركة</th></tr></thead><tbody>'+(html||'<tr><td colspan="9" class="mu">لا توجد حركات مطابقة</td></tr>')+'</tbody></table></div>';
}
