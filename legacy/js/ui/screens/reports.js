function factoryFilterReports(value){
 const query=String(value||"").trim().toLocaleLowerCase();
 const groups=document.querySelectorAll(".factory-report-group");
 let count=0;
 groups.forEach(group=>{
  let visible=0;
  group.querySelectorAll("li").forEach(item=>{
   const match=!query||String(item.dataset.reportTitle||item.textContent||"").toLocaleLowerCase().includes(query);
   item.hidden=!match;if(match)visible++;
  });
  group.hidden=visible===0;count+=visible;
 });
 const output=document.querySelector("#factory-report-count");
 if(output)output.textContent=count+(LANGEN?" reports":" تقريرًا");
 const empty=document.querySelector("#factory-report-empty");
 if(empty)empty.hidden=count>0;
}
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
  const search='<div class="factory-report-search"><label for="factory-report-search">بحث في التقارير</label><input id="factory-report-search" type="search" placeholder="اكتب اسم التقرير أو جزءًا منه" aria-label="بحث في التقارير" oninput="factoryFilterReports(this.value)"><span id="factory-report-count">'+nRep+' تقريرًا</span></div>';
  return ph(N.rep,'<span class="factory-report-chip">'+nRep+(LANGEN?' reports available':' تقريرًا متاحًا')+'</span>')+search+
   '<div class="preview-report-intro"><b>القوائم المالية الكاملة</b><span>قائمة الدخل والمركز المالي وميزان المراجعة في شاشات مترابطة، مع احتساب القيم من السجلات الفعلية.</span><button type="button" onclick="go(\'statements\')">عرض القوائم المالية</button></div>'+
   '<div class="factory-report-grid">'+groups.map(group=>'<article class="factory-report-group"><h3>'+group.title+'<span>'+group.ids.length+(LANGEN?' reports':' تقارير')+'</span></h3><ul>'+group.ids.map(id=>{const item=RL.find(row=>row[0]===id);return item?'<li data-report-title="'+item[1]+'"><button type="button" data-report-open="'+id+'" onclick="R.rep=\''+id+'\';render()">'+item[1]+'</button></li>':''}).join('')+'</ul></article>').join('')+'</div><p id="factory-report-empty" class="mu" hidden>لا توجد تقارير مطابقة لبحثك.</p>';
 }
 const sqlButton=["tb","is","bs","sv"].includes(R.rep)?'<button type="button" class="g" data-sql-report="'+R.rep+'" onclick="loadSqlReport(this.dataset.sqlReport)">عرض التقرير من قاعدة البيانات</button>':"";
 const masterPeriod=factoryReportingPeriod();
 FL.reports=FL.reports||{from:masterPeriod.from,to:masterPeriod.to,cat:R.cat||"all"};
 R.from=fv("reports","from");R.to=fv("reports","to")||td();R.cat=fv("reports","cat")||"all";
 const filters=fbar("reports",[["from","date","من تاريخ"],["to","date","إلى تاريخ"],["cat","sel","نوع المنتجات",[["all","الكل"],["mfg","تصنيع"],["sup","مشتريات (بضاعة من بره)"]]]]);
 return ph((RL.find(r=>r[0]==R.rep)||[])[1],sqlButton+`<button class="g" onclick="repPrint()">🖨️ طباعة</button><button class="g" onclick="R.rep='';render()">كل التقارير</button>`)+filters+REP[R.rep]();
}
