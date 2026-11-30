import { supabase, getCurrentContext } from "./supabase.js?v=2";

const $ = (selector, root=document) => root.querySelector(selector);
let context=null, jobs=[], activeJob=null, stagedRows=[], stagedRowsById=new Map(), searchText="", mounted=false, payloadSearchLoadPromise=null;
const rowSearchCache = new WeakMap();

function esc(value){
 return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function money(value){return Number(value||0).toLocaleString("en-US",{maximumFractionDigits:2});}
function statusLabel(status){return ({staged:"نسخة محفوظة للمراجعة",completed:"مكتمل",running:"قيد التنفيذ",failed:"فشل",pending:"معلق"})[status]||status||"—";}
async function readJobs(){
 // Reuse the authenticated context created by auth-bootstrap. Forcing a fresh
 // context here repeated profile, membership and permission reads after startup.
 context=await getCurrentContext();
 if(!context.legacyProfile?.is_admin){jobs=[];return jobs;}
 const {data,error}=await supabase.from("import_jobs").select("id,business_name,business_key,status,created_at,started_at,report")
  .eq("company_id",context.company.id).order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 jobs=(data||[]).filter(job=>!job.report?.archived);
 return jobs;
}
async function readStaged(jobId){
 const all=[];const pageSize=1000;
 for(let from=0;;from+=pageSize){
  const {data,error}=await supabase.from("manager_import_staging").select("id,entity,external_key,label")
   .eq("company_id",context.company.id).eq("job_id",jobId).order("id",{ascending:true}).range(from,from+pageSize-1);
  if(error)throw error;
  all.push(...(data||[]));
  if(!data||data.length<pageSize)break;
 }
 stagedRows=all.map(row=>({...row,jobId}));
 stagedRowsById=new Map(stagedRows.map(row=>[String(row.id),row]));
 payloadSearchLoadPromise=null;
}
async function loadPayload(row,jobId=row.jobId){
 if(Object.prototype.hasOwnProperty.call(row,"payload"))return row.payload;
 const {data,error}=await supabase.from("manager_import_staging").select("payload")
  .eq("company_id",context.company.id).eq("job_id",jobId).eq("id",row.id).maybeSingle();
 if(error)throw error;
 row.payload=data?.payload??{};
 rowSearchCache.delete(row);
 return row.payload;
}
async function loadPayloadsForSearch(jobId){
 if(stagedRows.every(row=>Object.prototype.hasOwnProperty.call(row,"payload")))return;
 if(payloadSearchLoadPromise)return payloadSearchLoadPromise;
 const task=(async()=>{
  const payloads=new Map();const pageSize=1000;
  for(let from=0;;from+=pageSize){
   const {data,error}=await supabase.from("manager_import_staging").select("id,payload")
    .eq("company_id",context.company.id).eq("job_id",jobId).order("id",{ascending:true}).range(from,from+pageSize-1);
   if(error)throw error;
   for(const item of data||[])payloads.set(String(item.id),item.payload);
   if(!data||data.length<pageSize)break;
  }
  if(Number(activeJob?.id)!==Number(jobId))return;
  for(const row of stagedRows){
   row.payload=payloads.get(String(row.id))??{};
   rowSearchCache.delete(row);
  }
 })();
 payloadSearchLoadPromise=task;
 try{await task;}finally{if(payloadSearchLoadPromise===task)payloadSearchLoadPromise=null;}
}
function ensurePanel(){
 if($("#manager-history-panel"))return;
 const panel=document.createElement("section");
 panel.id="manager-history-panel";
 panel.style.cssText="position:fixed;inset:0;z-index:100500;background:var(--bg,#f7f8fa);color:var(--tx,#17212b);display:none;overflow:auto;padding:clamp(10px,2vw,24px)";
 panel.innerHTML='<div style="max-width:1500px;margin:auto"><header class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0">السجل التاريخي — Manager.io</h2><p class="mu">ملفات المصدر الأصلية محفوظة للمراجعة، والحركات التي اكتمل ترحيلها تظهر كذلك في شاشات الفواتير والسندات والقيود والمخزون والإنتاج.</p></div><button id="manager-history-close" class="g">إغلاق</button></header><div id="manager-history-jobs" class="card"></div><div id="manager-history-content"></div></div>';
 document.body.appendChild(panel);
 panel.addEventListener("click",event=>{
  const summary=event.target.closest("details.manager-history-details > summary");
  if(!summary)return;
  const details=summary.parentElement;
  setTimeout(async()=>{
   if(!details.open||details.dataset.rendered==="1"||details.dataset.loading==="1")return;
   const row=stagedRowsById.get(details.dataset.rowId);
   const target=details.querySelector(".manager-history-payload-placeholder");
   if(!row||!target)return;
   details.dataset.loading="1";
   target.textContent="جارٍ تحميل التفاصيل...";
   try{
    const payload=await loadPayload(row,row.jobId);
    if(!details.open)return;
    target.innerHTML=renderPayload(payload,row.entity);
    details.dataset.rendered="1";
   }catch(error){
    target.textContent=window.arError(error,"تعذر تحميل التفاصيل");
   }finally{
    delete details.dataset.loading;
   }
  },0);
 });
 $("#manager-history-close",panel).addEventListener("click",closePanel);
}
function mountButton(){
 if(mounted||!jobs.length)return;
 const misplaced=$("#top #manager-history-open");if(misplaced)misplaced.remove();
 const button=document.createElement("button");
 button.id="manager-history-open";button.type="button";button.className="g factory-history-icon";
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>';
 button.title="السجل التاريخي Manager.io";
 button.setAttribute("aria-label",button.title);
 button.style.cssText="white-space:normal;min-height:28px;width:30px;min-width:30px;height:28px;padding:3px";
 button.addEventListener("click",openPanel);
 const auditButton=$("#factory-audit-open");
 const launcher=$("#factory-audit-launcher");
 if(auditButton?.parentNode) auditButton.insertAdjacentElement("afterend",button);
 else if(launcher) launcher.appendChild(button);
 else {
  const tabs=$("#tabs");
  if(!tabs?.parentNode)return;
  const row=document.createElement("div");
  row.id="factory-history-toolbar";row.className="factory-history-toolbar";
  row.style.cssText="display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:3px 10px;min-height:34px";
  row.appendChild(button);tabs.parentNode.insertBefore(row,tabs);
 }
 mounted=true;
}
function closePanel(){const p=$("#manager-history-panel");if(p)p.style.display="none";document.body.style.overflow="";}
function jobReport(job){
 const counts=job.report?.counts||{};
 const financial=job.report?.financial_import||{};
 const imported=financial.status==="completed";
 const labels={transaction:"المعاملات",transaction_line:"سطور الحركات",customer:"العملاء",supplier:"الموردون",item:"الأصناف",account:"الحسابات"};
 const sourceCounts=Object.entries(counts).map(([entity,count])=>'<span class="tag">'+esc(labels[entity]||entity)+': '+esc(count)+'</span>').join(" ");
 const native=imported
  ? '<div class="manager-native-import" style="margin-top:8px;padding:10px;border:1px solid var(--bd);border-radius:8px"><b>ترحيل شاشات التشغيل: مكتمل</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+[
    ["فواتير ومرتجعات",financial.invoices],
    ["سندات قبض وصرف",financial.payments],
    ["قيود يومية",financial.journal_entries],
    ["سطور القيود",financial.journal_lines],
    ["حركات مخزون",financial.stock_movements],
    ["أوامر إنتاج",financial.work_orders],
    ["حسابات جديدة",financial.accounts_created],
    ["أصناف غير مربوطة",financial.unmatched_items]
   ].map(([label,value])=>'<span class="tag">'+label+': '+esc(value??0)+'</span>').join("")+'</div><p class="mu" style="margin:8px 0 0">تظهر الفواتير والمرتجعات في شاشة الفواتير، والسندات في شاشة السندات، والقيود في اليومية، وحركات المخزون في حركة المخزون، وأوامر التشغيل في الإنتاج.</p>'+
   (financial.stock_valuation?.reconciliation==="variance_requires_review"
    ? '<p style="color:var(--danger,#b42318);margin:6px 0 0">مراجعة المخزون مطلوبة: فرق التقييم '+esc(money(financial.stock_valuation.ledger_to_stock_variance))+' ج.م — مخزون سالب لصنف '+esc(financial.stock_valuation.negative_stock_items??0)+'، وصنف بكمية صفر وقيمة غير صفرية '+esc(financial.stock_valuation.zero_quantity_nonzero_value_items??0)+'.</p>'
    : '<p style="margin:6px 0 0">مطابقة تقييم المخزون: '+esc(financial.stock_valuation?.reconciliation||financial.reconciliation||"قيد المراجعة")+'</p>')+
   '</div>'
  : '<div class="mu" style="margin-top:6px">لم يكتمل ترحيل الحركات إلى شاشات التشغيل بعد.</div>';
 return sourceCounts+native;
}
function renderJobs(){
 const root=$("#manager-history-jobs");if(!root)return;
 root.innerHTML='<h3>عمليات الاستيراد المتاحة</h3><p class="mu">النسخ المحذوفة لا تظهر هنا؛ يتم الاحتفاظ بعداداتها في سجل النظام.</p>'+jobs.map(job=>
  '<div class="manager-history-job" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-bottom:1px solid var(--bd);padding:10px 0"><div><b>#'+job.id+' — '+esc(job.business_name||job.business_key)+'</b><br><small>'+esc(statusLabel(job.status))+' — '+esc(job.created_at||job.started_at||"")+'</small><div>'+jobReport(job)+'</div></div><button type="button" class="g" data-job-view="'+job.id+'">عرض التفاصيل</button></div>'
 ).join("");
 root.querySelectorAll("[data-job-view]").forEach(button=>button.addEventListener("click",()=>selectJob(Number(button.dataset.jobView))));
}
const FIELD_LABELS={date:"التاريخ",operation:"العملية",reference:"المرجع",customer:"العميل",supplier:"المورد",description:"البيان",item:"الصنف",account:"الحساب",quantity:"الكمية",unit_price:"سعر الوحدة",debit:"مدين",credit:"دائن",amount:"المبلغ",line_count:"عدد البنود",debit_total:"إجمالي المدين",credit_total:"إجمالي الدائن",balanced:"متزن",source_name:"الاسم"};
const ENTITY_FIELDS={transaction:["date","operation","reference","line_count","debit_total","credit_total","balanced"],transaction_line:["التاريخ","العملية","المرجع","العميل","المورد","البيان","البند","الحساب","الكمية","سعر الوحدة","مدين","دائن","المبلغ"],customer:["source_name"],supplier:["source_name"],item:["source_name"],account:["source_name"],cash_account:["source_name"],balance_sheet_account:["source_name"],profit_loss_account:["source_name"]};
function renderPayload(payload,entity){const fields=ENTITY_FIELDS[entity]||[];const entries=fields.map(key=>[key,payload?.[key]]).filter(([,value])=>value!==undefined&&value!==null&&value!=="");if(!entries.length)return '<span class="manager-history-empty">لا توجد بيانات إضافية لهذا العنصر.</span>';return '<div class="manager-history-payload"><dl class="manager-history-fields">'+entries.map(([key,value])=>'<div class="manager-history-field"><dt>'+esc(FIELD_LABELS[key]||key)+'</dt><dd>'+esc(typeof value==="number"?money(value):typeof value==="boolean"?(value?"نعم":"لا"):String(value))+'</dd></div>').join("")+'</dl></div>';}
function renderRows(){
 const root=$("#manager-history-content");if(!root)return;
 if(!activeJob){root.innerHTML='<div class="card mu">اختر عملية جلب لعرض سجلات المصدر.</div>';return;}
 const q=searchText.toLowerCase();
 const rows=stagedRows.filter(row=>{
  if(!q)return true;
  let indexed=rowSearchCache.get(row);
  if(indexed===undefined){
   indexed=[row.entity,row.external_key,row.label,JSON.stringify(row.payload)].join(" ").toLowerCase();
   rowSearchCache.set(row,indexed);
  }
  return indexed.includes(q);
 });
 const grouped=new Map();
 for(const row of rows){
  const bucket=grouped.get(row.entity)||[];
  bucket.push(row);
  grouped.set(row.entity,bucket);
 }
 root.innerHTML='<section class="card"><h3>العملية #'+activeJob.id+' — '+esc(activeJob.business_name||activeJob.business_key)+'</h3><div class="manager-history-summary">'+jobReport(activeJob)+'</div><p>إجمالي السجلات المحفوظة: <b>'+stagedRows.length.toLocaleString("en-US")+'</b> — المعروض بعد البحث: <b>'+rows.length.toLocaleString("en-US")+'</b></p><input id="manager-history-search" type="search" placeholder="بحث في البيانات التاريخية..." value="'+esc(searchText)+'"></section>'+
 [...grouped.entries()].map(([entity,entityRows])=>'<section class="card manager-history-group"><h3>'+esc(entity)+' ('+entityRows.length+')</h3><div style="overflow:auto"><table class="l"><thead><tr><th>المعرف الخارجي</th><th>الاسم / المرجع</th><th>التفاصيل</th></tr></thead><tbody>'+entityRows.slice(0,500).map(row=>'<tr><td dir="ltr">'+esc(row.external_key)+'</td><td>'+esc(row.label)+'</td><td><details class="manager-history-details" data-row-id="'+esc(row.id)+'"><summary>عرض التفاصيل</summary><div class="manager-history-payload-placeholder"></div></details></td></tr>').join("")+'</tbody></table></div></section>').join("");
 $("#manager-history-search")?.addEventListener("input",async event=>{
  searchText=event.target.value;
  if(searchText.trim()){
   try{await loadPayloadsForSearch(activeJob.id);}
   catch(error){const input=$("#manager-history-search");if(input)input.title=window.arError(error,"تعذر تحميل بيانات البحث");return;}
  }
  renderRows();
  const input=$("#manager-history-search");
  if(input){input.focus();input.setSelectionRange(searchText.length,searchText.length);}
 });
}
async function selectJob(id){
 activeJob=jobs.find(job=>Number(job.id)===id)||null;searchText="";
 const root=$("#manager-history-content");
 
 if(root)root.innerHTML='<div class="card mu">جارٍ تحميل السجلات...</div>';
 try{await readStaged(id);renderRows();}
 catch(error){if(root)root.innerHTML='<div class="card">'+esc(window.arError(error, "تعذر تحميل السجلات"))+'</div>';}
}
async function openPanel(){
 ensurePanel();const panel=$("#manager-history-panel");if(!panel)return;
 panel.style.display="block";document.body.style.overflow="hidden";
 const root=$("#manager-history-jobs");if(root)root.textContent="جارٍ تحديث قائمة عمليات الاستيراد...";
 try{await readJobs();renderJobs();renderRows();}
 catch(error){if(root)root.textContent=window.arError(error, "تعذر قراءة سجل الاستيراد");}
}
async function refresh(){
 try{await readJobs();mountButton();if($("#manager-history-panel")?.style.display==="block"){renderJobs();if(activeJob)await selectJob(activeJob.id);}}
 catch(error){console.warn("Manager history is unavailable:",error);}
}
/* The import-history read is only needed to decide whether to mount one icon
   and to fill a panel nobody has opened yet. Running it on database-ready put a
   second round trip in front of the first screen, so it waits for idle time. */
const idle=window.requestIdleCallback||(fn=>setTimeout(fn,1200));
window.addEventListener("factory-database-ready",()=>{if(window.__factoryAuthReady===true&&window.__factoryOfflineMode!==true)idle(()=>refresh());});
window.addEventListener("factory-manager-history-refresh",refresh);
if(window.__factoryDatabaseFirstReady&&window.__factoryAuthReady===true&&window.__factoryOfflineMode!==true)idle(()=>refresh());
