/* MSFactory UI — reports screen renderer. */
function factoryRenderReportsScreen(){
 if(!R.rep){
  const groups=[
   {title:"التقارير المالية",ids:["is","bs","tb","gl","jl"]},
   {title:"المبيعات والمشتريات",ids:["sale","sret","pur","pret","rc","py","sc","si","ps","ex"]},
   {title:"العملاء والموردون",ids:["st","bl","ar","ap"]},
   {title:"النقدية والمخزون والإنتاج",ids:["cash","mv","im","wo","po","sv","pf","pv"]}
  ];
  const nRep=groups.reduce((n,g)=>n+g.ids.length,0);
  return ph(N.rep,'<span class="factory-report-chip">'+nRep+(LANGEN?' reports available':' تقريرًا متاحًا')+'</span>')+
   '<div class="preview-report-intro"><b>القوائم المالية الكاملة</b><span>قائمة الدخل والمركز المالي وميزان المراجعة في شاشات مترابطة، مع احتساب القيم من السجلات الفعلية.</span><button type="button" onclick="go(\'statements\')">عرض القوائم المالية</button></div>'+
   '<div class="factory-report-grid">'+groups.map(group=>'<article class="factory-report-group"><h3>'+group.title+'<span>'+group.ids.length+(LANGEN?' reports':' تقارير')+'</span></h3><ul>'+group.ids.map(id=>{const item=RL.find(row=>row[0]===id);return item?'<li><button type="button" data-report-open="'+id+'" onclick="R.rep=\''+id+'\';render()">'+item[1]+'</button></li>':''}).join('')+'</ul></article>').join('')+'</div>';
 }
 const sqlButton=["tb","is","bs","sv"].includes(R.rep)?'<button type="button" class="g" data-sql-report="'+R.rep+'" onclick="loadSqlReport(this.dataset.sqlReport)">عرض التقرير من قاعدة البيانات</button>':"";
 return ph((RL.find(r=>r[0]==R.rep)||[])[1],sqlButton+`<button class="g" onclick="repPrint()">🖨️ طباعة</button><button class="g" onclick="R.rep='';render()">كل التقارير</button>`)+`<div class="card"><div class="row">${prs("rpr")}</div><div class="row"><div><label>من تاريخ</label><input type="date" value="${R.from}" onchange="factoryResetPeriodCycle('reports');R.from=this.value;render()"></div><div><label>إلى تاريخ</label><input type="date" value="${R.to}" onchange="factoryResetPeriodCycle('reports');R.to=this.value;render()"></div><div><label>نوع المنتجات</label><select onchange="R.cat=this.value;render()">${sel(R.cat,[["all","الكل"],["mfg","تصنيع"],["sup","مشتريات (بضاعة من بره)"]])}</select></div></div></div>`+REP[R.rep]();
}
