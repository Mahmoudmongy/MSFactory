/* MSFactory UI — home summary screen. All figures are derived from the live company state. */
/* The whole row opens the document, matching the dashboard. One delegated
   listener on the document serves every render, so re-rendering the screen
   never stacks handlers. */
(function installHomeRecentRowHandler(){
 if(window.__mfHomeRecentRowsInstalled)return;
 window.__mfHomeRecentRowsInstalled=true;
 function openRow(row){
  if(!row||typeof openRef!=="function")return;
  const id=row.dataset.openId, src=row.dataset.openSource;
  if(!src||!id)return;
  openRef(src,/^-?\d+$/.test(id)?Number(id):id);
 }
 document.addEventListener("click",e=>{
  const row=e.target.closest?.(".mf-home-recent-row");
  if(!row)return;
  e.preventDefault();
  openRow(row);
 });
 document.addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ")return;
  const row=e.target.closest?.(".mf-home-recent-row");
  if(!row)return;
  e.preventDefault();
  openRow(row);
 });
})();

/* One renderer owns the recent-activity table used by both the summary and dashboard.
   Keeping the same six-column structure makes desktop and phone layouts identical. */
function factoryRecentActivityTable(rows,emptyText,labels){
 const names=Object.assign({date:"التاريخ",type:"النوع",ref:"المرجع",party:"الطرف",amount:"المبلغ",details:"التفاصيل"},labels||{});
 const empty=emptyText||"لا توجد حركات مسجلة حتى الآن";
 return '<div class="factory-table-scroll"><table class="l dash-table"><thead><tr>'+
  '<th>'+factoryEsc(names.date)+'</th><th>'+factoryEsc(names.type)+'</th><th>'+factoryEsc(names.ref)+'</th><th>'+factoryEsc(names.party)+'</th><th>'+factoryEsc(names.amount)+'</th><th class="mf-home-recent-open-col">'+factoryEsc(names.details)+'</th>'+
  '</tr></thead><tbody>'+(rows||'<tr><td colspan="6" class="mu">'+factoryEsc(empty)+'</td></tr>')+'</tbody></table></div>';
}
window.factoryRecentActivityTable=factoryRecentActivityTable;

function factoryRenderHomeScreen(){
 const p=HOME_PERIOD_OVERRIDE||factoryReportingPeriod(),from=p.from||"",to=p.to||td(),open=!!HOME_PERIOD_OPEN;
 const sumType=(type)=> (S.accts||[]).filter(a=>a.t===type).reduce((n,a)=>n+bal(a.id,from,to),0);
 const sales=(S.accts||[]).filter(a=>a.k==="sales").reduce((n,a)=>n+bal(a.id,from,to),0);
 const income=sumType("I"),expenses=sumType("X"),profit=income-expenses;
 const cash=(S.accts||[]).filter(a=>a.cash).reduce((n,a)=>n+bal(a.id,"",to),0);
 const receivables=(S.partners||[]).filter(p=>p.c).reduce((n,p)=>n+Math.max(0,pbal(p.id)),0);
 const payables=(S.partners||[]).filter(p=>p.s).reduce((n,p)=>n+Math.max(0,-pbal(p.id)),0);
 /* Purchases post to inventory, not to a "purchases" expense account, so the
    figure comes from the purchase documents themselves. */
 const inRange=dt=>{const value=String(dt||"");return (!from||!value||value>=from)&&(!to||!value||value<=to)};
 const isPostedInvoice=d=>["issued","partially_paid","paid"].includes(String(d.st||"").toLowerCase());
 const docsInRange=(S.docs||[]).filter(d=>isPostedInvoice(d)&&inRange(d.date||d.d));
 const purchases=docsInRange.filter(d=>d.t==="pur")
   .reduce((n,d)=>n+(Number(d.total)||0),0);
 const inventory=(S.items||[]).reduce((n,item)=>n+(Number(item.val)||0),0);
 const customers=(S.partners||[]).filter(p=>p.c).length;
 const itemsCount=(S.items||[]).length;
 const docsCount=docsInRange.length;
 /* Extra figures for the optional tiles. Each is derived from state the app
    already keeps, so a tile costs no new query. */
 const sumDocs=type=>docsInRange.filter(d=>d.t===type).reduce((n,d)=>n+(Number(d.total)||0),0);
 const returnsIn=sumDocs("sret"),returnsOut=sumDocs("pret");
 const suppliers=(S.partners||[]).filter(p=>p.s).length;
 const cashBoxes=(S.accts||[]).filter(a=>a.cash).length;
 /* Gross margin needs cost of sales, which the ledger keeps on the "cost of
    sales" account rather than on each invoice line. */
 const costOfSales=(S.accts||[]).filter(a=>a.k==="cos"||a.k==="cogs").reduce((n,a)=>n+bal(a.id,from,to),0);
 const grossMargin=sales>0.005?Math.round(((sales-costOfSales)/sales)*100):0;
 const saleDocs=docsInRange.filter(d=>d.t==="sale");
 const avgInvoice=saleDocs.length?saleDocs.reduce((n,d)=>n+(Number(d.total)||0),0)/saleDocs.length:0;
 const itemQty=i=>Object.values(i.st||{}).reduce((n,q)=>n+(Number(q)||0),0);
 const stockUnits=(S.items||[]).reduce((n,i)=>n+itemQty(i),0);
 const productionOpen=(S.po||[]).filter(p=>!p.delivered&&Number(p.st)!==2).length;
 const cards=[
  ["sales","صافي المبيعات",sales,"sale"],
  ["profit","صافي الربح",profit,"rep"],
  ["cash","النقدية",cash,"bank"],
  ["receivables","مستحق العملاء",receivables,"cust"],
  ["payables","مستحق الموردين",payables,"supp"],
  /* Purchases belong next to sales: the pair is what a reader compares to see
     whether the period traded at a margin. Without it the grid also left one
     empty slot (5 columns x 2 rows needs ten tiles). */
  ["purchases","المشتريات",purchases,"pur"],
  ["inventory","قيمة المخزون",inventory,"stock"],
  ["customers","عدد العملاء",customers,"cust",true],
  ["items","الأصناف",itemsCount,"stock",true],
  ["moves","حركات الفترة",docsCount,"sale",true],
  /* The rest of what the ledger already knows, so the reader can build the
     summary they actually use instead of only the ten defaults. */
  ["returnsIn","مرتجع المبيعات",returnsIn,"sret"],
  ["returnsOut","مرتجع المشتريات",returnsOut,"pret"],
  ["suppliers","عدد الموردين",suppliers,"supp",true],
  ["expenses","المصروفات",expenses,"rep"],
  ["income","الإيرادات",income,"rep"],
  ["grossMargin","هامش الربح %",grossMargin,"rep",true],
  ["cashBoxes","عدد الخزائن والبنوك",cashBoxes,"bank",true],
  ["production","أوامر إنتاج جارية",productionOpen,"prod",true],
  ["avgInvoice","متوسط الفاتورة",avgInvoice,"sale"],
  ["stockUnits","وحدات المخزون",stockUnits,"stock",true]
 ];
 const byKey=Object.fromEntries(cards.map(c=>[c[0],c]));
 // A ~60px tile fits about seven characters at full size. Longer figures get
 // one smaller step instead of being clipped, which keeps the full precision.
 const tileFit=value=>fshort(value).length>7?' class="fit-sm"':'';
 // `plain` metrics are counts, not money: printing "ج.م" after "12 عميل"
 // reads as a bug, so the unit is dropped for them.
 const metrics=homeMetricPrefs().order.map(key=>byKey[key]).filter(Boolean).map(([key,label,value,screen,plain])=>
   '<button type="button" class="mf-home-card" onclick="go('+jsArg(screen)+')"><span class="mf-home-label">'+factoryEsc(label)+'</span><strong'+tileFit(value)+'>'+fshort(value)+(plain?'':' <small>ج.م</small>')+'</strong></button>').join("");
 const recent=[
  ...(S.docs||[]).map(x=>({source:"doc",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:TN[x.t]||"مستند",ref:x.no,party:pn(x.pid)||x.who||"—",amount:x.total})),
  ...(S.vch||[]).map(x=>({source:"vch",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:x.title||(x.dir==="in"?"سند قبض":"سند دفع"),ref:x.no,party:x.who||pn(x.pid)||"—",amount:x.total})),
  ...(S.po||[]).map(x=>({source:"po",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:"أمر إنتاج",ref:x.no,party:pnm(x)||"—",amount:poCost(x)})),
  ...(S.je||[]).filter(x=>x.id).map(x=>({source:"je",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:"قيد يومية",ref:x.no,party:"—",amount:(S.L||[]).filter(l=>String(l.rid)===String(x.id)&&l.src===(x.src||"je")).reduce((n,l)=>n+(Number(l.dr)||0),0)}))
 ].sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))||(Number(b.ts)||0)-(Number(a.ts)||0)).slice(0,7);
 // Rows behave like the dashboard's: the whole row is the target, so a thumb
 // does not have to hit a small "عرض" button at the end of a scrolling table.
 const recentRows=recent.map(x=>'<tr role="button" tabindex="0" class="mf-home-recent-row" data-open-source="'+factoryEsc(x.source)+'" data-open-id="'+factoryEsc(String(x.id))+'" aria-label="'+factoryEsc(x.kind+' '+x.ref)+'"><td data-label="التاريخ">'+factoryEsc(dfm(x.date||""))+'</td><td data-label="النوع">'+factoryEsc(x.kind)+'</td><td data-label="المرجع">'+factoryEsc(x.ref||"—")+'</td><td data-label="الطرف">'+factoryEsc(x.party)+'</td><td data-label="المبلغ">'+f(x.amount)+' ج.م</td><td class="mf-home-recent-open" aria-hidden="true"></td></tr>').join("");
 const alerts=typeof window.factoryAlertCards==="function"?window.factoryAlertCards().join(""):"";
 const panelId="home-period-fields-"+(CUR?.id||"main"),fromId=panelId+"-from",toId=panelId+"-to";
 return ph("الملخص")+
  '<section class="card home-period-card filter-card'+(open?' is-open':'')+'"><div class="home-period-heading"><span class="mu">الفترة الحالية: '+dfm(from)+' إلى '+dfm(to)+'</span>'+
  '<div class="home-period-actions">'+
  homeActionButtons(from,to,open)+  '</div></div><div id="'+panelId+'" class="home-period-fields" '+(open?'':'hidden')+'><div><label for="'+fromId+'">من تاريخ</label><input id="'+fromId+'" type="date" value="'+from+'" data-home-period-field="from"></div><div><label for="'+toId+'">إلى تاريخ</label><input id="'+toId+'" type="date" value="'+to+'" data-home-period-field="to"></div><div class="home-period-actions"><button type="button" class="g home-period-apply" onclick="commitHomePeriod(this.closest(\'.home-period-card\'))">تطبيق الفترة</button></div></div></section>'+
  homeSectionBlocks(alerts,metrics,recentRows)
}

/* Built from the saved order so the display-order screen drives the bar.
   The default order is the reading order the user asked for: export, period,
   clear, then year/month/week/today. */
function homeActionButtons(from,to,open){
 const pressed=k=>{const range=rng(k,factoryPeriodOffset("home",k));return range[0]===from&&range[1]===to?"true":"false"};
 const html={
  today:'<button type="button" class="g filter-quick-period" data-home-period="d" aria-pressed="'+pressed("d")+'" onclick="hpr(\'d\')">اليوم</button>',
  week:'<button type="button" class="g filter-quick-period" data-home-period="w" aria-pressed="'+pressed("w")+'" onclick="hpr(\'w\')">الأسبوع</button>',
  month:'<button type="button" class="g filter-quick-period" data-home-period="m" aria-pressed="'+pressed("m")+'" onclick="hpr(\'m\')">الشهر</button>',
  year:'<button type="button" class="g filter-quick-period" data-home-period="y" aria-pressed="'+pressed("y")+'" onclick="hpr(\'y\')">السنة</button>',
  period:'<button type="button" class="g home-period-toggle filter-date-toggle" aria-expanded="'+(open?'true':'false')+'" onclick="toggleHomePeriod(this)">'+(open?'إخفاء الفترة':'تحديد الفترة')+'</button>',
  clear:'<button type="button" class="g filter-clear" onclick="clearHomeFilters()">مسح الفلاتر</button>',
  export:'<button type="button" class="g home-period-export" onclick="exportHomePeriod()">تصدير (Excel)</button>'
 };
 const prefs=readHomePrefs(),saved=(prefs.actionOrder||[]).filter(k=>html[k]);
 const legacyDefault=["today","week","month","period","clear","export"];
 const legacyDefaultWithYear=["today","week","month","year","period","clear","export"];
 const legacyRequested=["export","period","clear","month","week","today"];
 let order=saved.length?saved.slice():[];
 if(saved.join("|")===legacyDefault.join("|")||saved.join("|")===legacyDefaultWithYear.join("|"))order=[];
 else if(saved.join("|")===legacyRequested.join("|"))order=["export","period","clear","year","month","week","today"];
 for(const k of HOME_ACTION_ORDER)if(!order.includes(k))order.push(k);
 const hidden=prefs.actionHidden||{};
 return order.filter(k=>!hidden[k]).map(k=>html[k]).join("");
}

function homeSectionBlocks(alerts,metrics,recentRows){
 const blocks={
  alerts:alerts?'<section class="mf-home-alerts" aria-label="تنبيهات تحتاج إجراء">'+alerts+'</section>':"",
  grid:'<section class="mf-home-grid" aria-label="مؤشرات الأداء">'+metrics+'</section>',
  recent:'<section class="card mf-home-recent"><div class="factory-panel-head"><b>أحدث الحركات</b>'+
    '<button type="button" class="g mf-home-recent-all" onclick="go(&#39;tl&#39;)">السجل الكامل</button></div>'+
    factoryRecentActivityTable(recentRows,"لا توجد حركات مسجلة حتى الآن")+'</section>'
 };
 const prefs=homeLayoutPrefs();
 return prefs.order.filter(k=>!prefs.hidden[k]).map(k=>blocks[k]||"").join("");
}

/* The period row exports what is on screen, using the app's existing
   spreadsheet writer so the file matches every other export. */
function exportHomePeriod(){
  const card=document.querySelector('.mf-home-recent');
  const table=card&&card.querySelector('table.l');
  if(!table){toast('لا توجد حركات لتصديرها');return;}
  exportActiveTable('.mf-home-recent table.l');
}
window.exportHomePeriod=exportHomePeriod;

/* Summary layout: which sections the summary shows and in what order. The
   display-order screen reads window.factorySummaryLayout, and without it both
   the "sections" and "indicators" groups rendered "غير متاح". */
const HOME_SECTION_TITLES={alerts:"التنبيهات",grid:"مؤشرات الأداء",recent:"أحدث الحركات"};
const HOME_SECTION_ORDER=["alerts","grid","recent"];
/* The ten tiles are individually selectable, so each one needs a stable key and
   its own label; the grid is otherwise a single opaque block. */
const HOME_METRIC_TITLES={
 sales:"صافي المبيعات",profit:"صافي الربح",cash:"النقدية",receivables:"مستحق العملاء",
 payables:"مستحق الموردين",purchases:"المشتريات",inventory:"قيمة المخزون",
 customers:"عدد العملاء",items:"الأصناف",moves:"حركات الفترة",
 returnsIn:"مرتجع المبيعات",returnsOut:"مرتجع المشتريات",suppliers:"عدد الموردين",
 expenses:"المصروفات",income:"الإيرادات",grossMargin:"هامش الربح %",
 cashBoxes:"عدد الخزائن والبنوك",production:"أوامر إنتاج جارية",
 avgInvoice:"متوسط الفاتورة",stockUnits:"وحدات المخزون"
};
const HOME_METRIC_ORDER=Object.keys(HOME_METRIC_TITLES);
/* The seven period/action buttons are configurable too, so the layout screen
   lists them beside the tiles. Keys match the DOM order the reader sees. */
const HOME_ACTION_TITLES={
 export:"تصدير (Excel)",period:"تحديد الفترة",clear:"مسح الفلاتر",
 year:"السنة",month:"الشهر",week:"الأسبوع",today:"اليوم"
};
const HOME_ACTION_ORDER=Object.keys(HOME_ACTION_TITLES);
const HOME_PREFS_KEY="factory-summary-layout";
function readHomePrefs(){
 try{return JSON.parse(localStorage.getItem(HOME_PREFS_KEY)||"{}")||{};}
 catch(_){return{};}
}
function writeHomePrefs(p){
 try{localStorage.setItem(HOME_PREFS_KEY,JSON.stringify(p));}catch(_){}
}
function homeLayoutPrefs(){
 const p=readHomePrefs();
 return{order:Array.isArray(p.order)&&p.order.length?p.order.filter(k=>k in HOME_SECTION_TITLES):HOME_SECTION_ORDER.slice(),
        hidden:p.hidden&&typeof p.hidden==="object"?p.hidden:{}};
}
/* Kept separate from the section prefs: hiding a tile must not reorder or hide
   the sections, and the two lists have different key spaces. */
function homeMetricPrefs(){
 const p=readHomePrefs();
 const saved=Array.isArray(p.metricOrder)?p.metricOrder.filter(k=>k in HOME_METRIC_TITLES):[];
 const order=saved.length?saved.concat(HOME_METRIC_ORDER.filter(k=>!saved.includes(k))):HOME_METRIC_ORDER.slice();
 return{order:order.filter(k=>!(p.metricHidden||{})[k]),all:order,hidden:p.metricHidden||{}};
}
window.factorySummaryLayout={
 sectionTitles:()=>HOME_SECTION_TITLES,
 sections:()=>homeLayoutPrefs().order,
 sectionVisible:key=>!homeLayoutPrefs().hidden[key],
 setSections(keys){
  const p=readHomePrefs();
  p.order=keys.filter(k=>k in HOME_SECTION_TITLES);
  writeHomePrefs(p);
 },
 setSectionVisible(key,visible){
  const p=readHomePrefs();
  p.hidden=p.hidden||{};
  p.hidden[key]=!visible;
  writeHomePrefs(p);
 },
 titles:()=>HOME_SECTION_TITLES,
 order:()=>homeLayoutPrefs().order,
 place:key=>homeLayoutPrefs().hidden[key]?"hidden":"shown",
 setOrder(keys){window.factorySummaryLayout.setSections(keys);},
 setVisible(key,visible){window.factorySummaryLayout.setSectionVisible(key,visible);},
 /* The layout screen's click handler calls moveSection/move/setPlace by name;
   without them the arrow buttons and the place picker did nothing at all. */
 moveSection(key,dir){
  const order=homeLayoutPrefs().order.slice();
  const i=order.indexOf(key),j=i+Number(dir);
  if(i<0||j<0||j>=order.length)return;
  order.splice(j,0,order.splice(i,1)[0]);
  window.factorySummaryLayout.setSections(order);
 },
 move(key,dir){window.factorySummaryLayout.moveSection(key,dir);},
 setPlace(key,place){
  const p=readHomePrefs();
  p.hidden=p.hidden||{};
  p.hidden[key]=(place==="hidden");
  writeHomePrefs(p);
 },
 /* Indicators: the ten tiles, selectable and orderable one by one. */
 metricTitles:()=>HOME_METRIC_TITLES,
 metrics:()=>homeMetricPrefs().all,
 metricVisible:key=>!homeMetricPrefs().hidden[key],
 setMetricOrder(keys){
  const p=readHomePrefs();
  p.metricOrder=keys.filter(k=>k in HOME_METRIC_TITLES);
  writeHomePrefs(p);
 },
 setMetricVisible(key,visible){
  const p=readHomePrefs();
  p.metricHidden=p.metricHidden||{};
  p.metricHidden[key]=!visible;
  writeHomePrefs(p);
 },
 moveMetric(key,dir){
  const order=homeMetricPrefs().all.slice();
  const i=order.indexOf(key),j=i+Number(dir);
  if(i<0||j<0||j>=order.length)return;
  order.splice(j,0,order.splice(i,1)[0]);
  window.factorySummaryLayout.setMetricOrder(order);
 },
 resetMetrics(){
  const p=readHomePrefs();
  delete p.metricOrder;delete p.metricHidden;
  writeHomePrefs(p);
 },
 /* The period/action buttons are configurable on the same screen, so they need
   the same four operations as the tiles. */
 actions(){
  const p=readHomePrefs(),order=(p.actionOrder||[]).filter(k=>k in HOME_ACTION_TITLES);
  for(const k of HOME_ACTION_ORDER)if(!order.includes(k))order.push(k);
  return order;
 },
 actionTitles:()=>HOME_ACTION_TITLES,
 actionVisible:key=>!(readHomePrefs().actionHidden||{})[key],
 moveAction(key,dir){
  const order=window.factorySummaryLayout.actions();
  const i=order.indexOf(key),j=i+Number(dir);
  if(i<0||j<0||j>=order.length)return;
  order.splice(j,0,order.splice(i,1)[0]);
  const p=readHomePrefs();p.actionOrder=order;writeHomePrefs(p);
 },
 /* Drag-and-drop needs to write a whole new order at once; the arrow buttons
    only ever move one step, which is why they could get by with moveAction. */
 setActionOrder(keys){
  const p=readHomePrefs();
  p.actionOrder=(keys||[]).filter(k=>k in HOME_ACTION_TITLES);
  writeHomePrefs(p);
 },
 setActionVisible(key,visible){
  const p=readHomePrefs();p.actionHidden=p.actionHidden||{};
  p.actionHidden[key]=!visible;writeHomePrefs(p);
 },
 resetActions(){
  const p=readHomePrefs();delete p.actionOrder;delete p.actionHidden;writeHomePrefs(p);
 }
};
