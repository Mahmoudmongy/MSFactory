import { supabase, getCurrentContext } from "./supabase.js?v=266";

const $ = (selector, root=document) => root.querySelector(selector);
let context=null, jobs=[], activeJob=null, stagedRows=[], stagedRowsById=new Map(), searchText="", mounted=false, payloadSearchLoadPromise=null;
let sourceTypes=[],sourceObjects=[],sourceImages=[],sourceTypeFilter="",sourceSearch="",sourceOffset=0,sourceArchiveVisible=false,sourceEditor=null;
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
function closePanel(){closeSourceEditor();const p=$("#manager-history-panel");if(p)p.style.display="none";document.body.style.overflow="";}
function jobReport(job){
 const counts=job.report?.counts||{};
 const financial=job.report?.financial_import||{};
 const archive=job.report?.manager_source_archive||{};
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
 const links=archive.linked_master_records||{};
 const decodeWarnings=Number(archive.objects_decode_errors||0)+Number(archive.objects_unknown_type||0)+Number(archive.changes_partial_or_failed||0);
 const sourceArchive=archive.status==="complete"
  ? '<div class="mu" style="margin-top:8px">قاعدة Manager محفوظة داخل Postgres: '+esc(archive.objects??0)+' كائن، وسجل تاريخي '+esc(archive.changes??0)+' تغيير، وصور أصلية '+esc(archive.images??0)+' صورة ('+esc(money((archive.images_bytes_total??0)/1024/1024))+' MB). الروابط: '+esc(links.items_linked??0)+' صنف، '+esc(links.contacts_linked??0)+' جهة اتصال، '+esc(links.accounts_linked??0)+' حساب. حالات فك تحتاج مراجعة: '+esc(decodeWarnings)+'.</div>'
  : '<div class="mu" style="margin-top:8px">ملف قاعدة Manager الأصلي محفوظ؛ لم يكتمل فك جميع أنواع الكائنات بعد.</div>';
 return sourceCounts+native+sourceArchive;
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
 const archive=activeJob.report?.manager_source_archive||{};
 const archiveBlock=archive.status==="complete"
  ? '<section class="card"><h3>بيانات قاعدة Manager الأصلية</h3><p class="mu">تم حفظ الكائنات وسجل التعديلات والصور الأصلية داخل PostgreSQL. يمكنك تعديل نسخة الكائنات المحفوظة مع سجل إصدارات؛ التعديل هنا لا يغيّر القيود أو الأرصدة التشغيلية تلقائياً.</p><button type="button" class="g" id="manager-source-archive-toggle">'+(sourceArchiveVisible?"إخفاء بيانات Manager":"استعراض وتعديل بيانات Manager")+'</button><span class="mu" style="margin-inline-start:10px">'+esc(archive.objects??0)+' كائن — '+esc(archive.changes??0)+' تغيير تاريخي</span></section><div id="manager-source-archive"></div>'
  : '<section class="card"><h3>بيانات قاعدة Manager الأصلية</h3><p class="mu">ملف قاعدة Manager محفوظ، وسيظهر محتواه التفصيلي هنا بعد اكتمال فك جميع أنواع الكائنات.</p></section>';
 root.innerHTML='<section class="card"><h3>العملية #'+activeJob.id+' — '+esc(activeJob.business_name||activeJob.business_key)+'</h3><div class="manager-history-summary">'+jobReport(activeJob)+'</div><p>إجمالي السجلات المحفوظة: <b>'+stagedRows.length.toLocaleString("en-US")+'</b> — المعروض بعد البحث: <b>'+rows.length.toLocaleString("en-US")+'</b></p><input id="manager-history-search" type="search" placeholder="بحث في البيانات التاريخية..." value="'+esc(searchText)+'"></section>'+archiveBlock+
 [...grouped.entries()].map(([entity,entityRows])=>'<section class="card manager-history-group"><h3>'+esc(entity)+' ('+entityRows.length+')</h3><div style="overflow:auto"><table class="l"><thead><tr><th>المعرف الخارجي</th><th>الاسم / المرجع</th><th>التفاصيل</th></tr></thead><tbody>'+entityRows.slice(0,500).map(row=>'<tr><td dir="ltr">'+esc(row.external_key)+'</td><td>'+esc(row.label)+'</td><td><details class="manager-history-details" data-row-id="'+esc(row.id)+'"><summary>عرض التفاصيل</summary><div class="manager-history-payload-placeholder"></div></details></td></tr>').join("")+'</tbody></table></div></section>').join("");
 $("#manager-source-archive-toggle")?.addEventListener("click",async()=>{
  sourceArchiveVisible=!sourceArchiveVisible;
  if(sourceArchiveVisible){
   try{await loadSourceTypes();await loadSourceObjects();await loadSourceImages();}
   catch(error){sourceArchiveVisible=false;const root=$("#manager-history-content");if(root)root.insertAdjacentHTML("beforeend",'<div class="card">'+esc(window.arError(error,"تعذر تحميل بيانات قاعدة Manager"))+'</div>');return;}
  }
  renderRows();
 });
 if(sourceArchiveVisible)renderSourceArchive();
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
const SOURCE_FIELD_LABELS={
 ItemCode:"كود الصنف",ItemName:"اسم الصنف",UnitName:"وحدة القياس",
 HasDefaultPurchaseUnitPrice:"تفعيل سعر الشراء الافتراضي",DefaultPurchaseUnitPrice:"سعر الشراء الافتراضي",
 HasDefaultSalesUnitPrice:"تفعيل سعر البيع الافتراضي",DefaultSalesUnitPrice:"سعر البيع الافتراضي",
 Inactive:"غير نشط",ReorderPoint:"تفعيل حد إعادة الطلب",QtyDesired:"حد إعادة الطلب",
 Name:"الاسم",Code:"الكود",Email:"البريد الإلكتروني",Phone:"الهاتف",Address:"العنوان",
 Reference:"المرجع",Number:"الرقم",Date:"التاريخ",Customer:"العميل",Supplier:"المورد",
 Lines:"البنود",Quantity:"الكمية",UnitPrice:"سعر الوحدة",Description:"البيان",
 TaxNumber:"الرقم الضريبي",CreditLimit:"حد الائتمان",PaymentTerms:"شروط السداد"
};
const SOURCE_GUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function loadSourceTypes(){
 const {data,error}=await supabase.rpc("get_manager_import_source_object_types",{
  p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id)
 });
 if(error)throw error;
 sourceTypes=data||[];
}
async function loadSourceImages(){
 const {data,error}=await supabase.rpc("get_manager_import_source_images",{
  p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),p_limit:100,p_offset:0
 });
 if(error)throw error;
 sourceImages=data||[];
}
async function viewSourceImage(key){
 const {data,error}=await supabase.rpc("get_manager_import_source_image",{
  p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),p_source_image_key:key
 });
 if(error)throw error;
 const image=Array.isArray(data)?data[0]:data;
 if(!image?.content_base64)throw new Error("لم يتم العثور على بيانات الصورة داخل قاعدة البيانات.");
 let viewer=$("#manager-source-image-viewer");
 if(!viewer){
  viewer=document.createElement("div");
  viewer.id="manager-source-image-viewer";
  viewer.style.cssText="position:fixed;inset:0;z-index:100700;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:16px";
  viewer.innerHTML='<div class="card" style="max-width:min(900px,96vw);max-height:94vh;overflow:auto;text-align:center"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><b>صورة من أرشيف Manager.io داخل PostgreSQL</b><button type="button" class="g" id="manager-source-image-close">إغلاق</button></div><p class="mu" id="manager-source-image-meta"></p><img id="manager-source-image-preview" alt="Manager source image" style="display:block;max-width:100%;max-height:75vh;object-fit:contain;margin:12px auto"></div>';
  document.body.appendChild(viewer);
  $("#manager-source-image-close",viewer).addEventListener("click",()=>viewer.remove());
  viewer.addEventListener("click",event=>{if(event.target===viewer)viewer.remove();});
 }
 $("#manager-source-image-meta",viewer).textContent=(image.content_type||"image")+
  " — "+money(Number(image.byte_size||0)/1024)+" KB — الإصدار "+image.version;
 $("#manager-source-image-preview",viewer).src="data:"+(image.content_type||"application/octet-stream")+";base64,"+
  String(image.content_base64).replace(/\s/g,"");
 viewer.style.display="flex";
}

async function loadSourceObjects(){
 const {data,error}=await supabase.rpc("get_manager_import_source_objects",{
  p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),
  p_source_type:sourceTypeFilter||null,p_search:sourceSearch||"",
  p_limit:50,p_offset:sourceOffset
 });
 if(error)throw error;
 sourceObjects=data||[];
}
function sourceFieldMarkup(key,value){
 const label=esc(SOURCE_FIELD_LABELS[key]||key),safeKey=esc(key);
 if(typeof value==="boolean")return '<label class="manager-source-edit-field" style="display:grid;gap:5px;min-width:0"><span>'+label+'</span><input data-source-field="'+safeKey+'" data-kind="boolean" type="checkbox" '+(value?'checked':'')+'></label>';
 if(typeof value==="number")return '<label class="manager-source-edit-field"><span>'+label+'</span><input data-source-field="'+safeKey+'" data-kind="number" type="number" step="any" value="'+esc(value)+'"></label>';
 if(typeof value==="string"&&SOURCE_GUID.test(value))return '<label class="manager-source-edit-field"><span>'+label+' — مرجع داخلي</span><input type="text" value="'+esc(value)+'" disabled dir="ltr"></label>';
 if(value===null)return '<label class="manager-source-edit-field"><span>'+label+'</span><input data-source-field="'+safeKey+'" data-kind="nullable" type="text" placeholder="اتركه فارغاً للإبقاء على القيمة الفارغة"></label>';
 if(typeof value==="object")return '<label class="manager-source-edit-field manager-source-edit-wide" style="display:grid;gap:5px;grid-column:1/-1;min-width:0"><span>'+label+' — بيانات تفصيلية</span><textarea data-source-field="'+safeKey+'" data-kind="json" rows="5" spellcheck="false">'+esc(JSON.stringify(value,null,2))+'</textarea></label>';
 if(typeof value==="string"&&(value.length>160||value.includes("\n")))return '<label class="manager-source-edit-field manager-source-edit-wide"><span>'+label+'</span><textarea data-source-field="'+safeKey+'" data-kind="string" rows="3">'+esc(value)+'</textarea></label>';
 return '<label class="manager-source-edit-field"><span>'+label+'</span><input data-source-field="'+safeKey+'" data-kind="string" type="text" value="'+esc(value)+'"></label>';
}
function closeSourceEditor(){
 sourceEditor?.remove();sourceEditor=null;
}
function openSourceObjectEditor(key){
 const row=sourceObjects.find(item=>item.source_object_key===key);
 if(!row)return;
 closeSourceEditor();
 const payload=row.payload&&typeof row.payload==="object"?row.payload:{};
 const modal=document.createElement("div");
 modal.id="manager-source-object-editor";
 modal.style.cssText="position:fixed;inset:0;z-index:100700;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px";
 modal.innerHTML='<section class="card" role="dialog" aria-modal="true" aria-labelledby="manager-source-editor-title" style="width:min(100%,980px);max-height:92vh;overflow:auto;background:var(--card,#fff);color:var(--tx,#17212b)"><header style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h3 id="manager-source-editor-title" style="margin:0">تعديل بيانات Manager</h3><p class="mu" style="margin:4px 0 0">'+esc(row.source_type)+' — '+esc(row.source_label||row.source_code||row.source_object_key)+'</p></div><button type="button" class="g" data-source-close>إغلاق</button></header><p class="mu">الإصدار الحالي: '+esc(row.version)+' — سيتم حفظ نسخة جديدة في سجل التعديلات. المراجع الداخلية (GUID) معروضة للقراءة فقط لتجنب كسر الروابط.</p><div class="manager-source-editor-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px">'+Object.entries(payload).map(([field,value])=>sourceFieldMarkup(field,value)).join("")+'</div><label class="manager-source-edit-field manager-source-edit-wide"><span>سبب التعديل (اختياري)</span><input type="text" data-source-reason maxlength="500" placeholder="مثال: تصحيح سعر البيع أو اسم الصنف"></label><footer style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px"><span class="mu" data-source-save-status></span><button type="button" class="b" data-source-save>حفظ التعديلات</button></footer></section>';
 document.body.appendChild(modal);sourceEditor=modal;
 modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-source-close]"))closeSourceEditor();});
 modal.querySelector("[data-source-save]")?.addEventListener("click",()=>saveSourceObject(row,modal));
}
async function saveSourceObject(row,modal){
 const button=modal.querySelector("[data-source-save]"),status=modal.querySelector("[data-source-save-status]");
 const payload={...(row.payload||{})};
 try{
  for(const field of modal.querySelectorAll("[data-source-field]")){
   const key=field.dataset.sourceField,kind=field.dataset.kind;
   if(kind==="boolean")payload[key]=field.checked;
   else if(kind==="number"){
    const value=field.value.trim();
    if(value==="")payload[key]=null;
    else {const number=Number(value);if(!Number.isFinite(number))throw new Error("قيمة رقمية غير صحيحة في الحقل: "+key);payload[key]=number;}
   }else if(kind==="json"){
    try{payload[key]=JSON.parse(field.value);}
    catch{throw new Error("صيغة JSON غير صحيحة في الحقل: "+key);}
   }else if(kind==="nullable")payload[key]=field.value.trim()===""?null:field.value;
   else payload[key]=field.value;
  }
  button.disabled=true;status.textContent="جارٍ حفظ التعديل...";
  const {data,error}=await supabase.rpc("update_manager_import_source_object",{
   p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),
   p_source_object_key:row.source_object_key,p_payload:payload,
   p_expected_version:Number(row.version),
   p_change_reason:modal.querySelector("[data-source-reason]")?.value||""
  });
  if(error)throw error;
  if(!data?.success)throw new Error(window.arError(data,"لم يتم حفظ التعديل."));
  closeSourceEditor();
  await loadSourceObjects();
  renderSourceArchive();
 }catch(error){
  status.textContent=window.arError(error,"تعذر حفظ التعديل.");
  button.disabled=false;
 }
}
async function openSourceObjectHistory(key){
 const row=sourceObjects.find(item=>item.source_object_key===key);
 if(!row)return;
 closeSourceEditor();
 const modal=document.createElement("div");
 modal.id="manager-source-object-history";
 modal.style.cssText="position:fixed;inset:0;z-index:100700;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px";
 modal.innerHTML='<section class="card" role="dialog" aria-modal="true" style="width:min(100%,980px);max-height:92vh;overflow:auto;background:var(--card,#fff);color:var(--tx,#17212b)"><header style="display:flex;justify-content:space-between;gap:10px;align-items:center"><div><h3 style="margin:0">سجل تعديلات بيانات Manager</h3><p class="mu" style="margin:4px 0 0">'+esc(row.source_type)+' — '+esc(row.source_label||row.source_code||row.source_object_key)+'</p></div><button type="button" class="g" data-source-close>إغلاق</button></header><div class="mu" data-source-history-content style="padding-top:12px">جارٍ تحميل سجل التعديلات...</div></section>';
 document.body.appendChild(modal);sourceEditor=modal;
 modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-source-close]"))closeSourceEditor();});
 try{
  const {data,error}=await supabase.rpc("get_manager_import_source_object_versions",{
   p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),p_source_object_key:key
  });
  if(error)throw error;
  const content=modal.querySelector("[data-source-history-content]");
  content.innerHTML=(data||[]).map(version=>'<details class="card" style="margin:8px 0"><summary><b>الإصدار '+esc(version.version)+'</b> — '+esc(version.created_at||"")+' — '+esc(version.change_reason||"بدون وصف")+'</summary><pre style="white-space:pre-wrap;direction:ltr;text-align:left;overflow:auto;max-height:420px">'+esc(JSON.stringify(version.payload,null,2))+'</pre></details>').join("")||'<p class="mu">لا يوجد سجل تعديلات لهذا السجل.</p>';
 }catch(error){
  const content=modal.querySelector("[data-source-history-content]");
  if(content)content.textContent=window.arError(error,"تعذر تحميل سجل التعديلات");
 }
}
async function applySourceObject(key){
 const row=sourceObjects.find(item=>item.source_object_key===key);
 if(!row||!row.mapped_entity||row.decode_status!=="decoded")return;
 const target=row.mapped_entity==="items"?"الصنف":row.mapped_entity==="contacts"?"جهة الاتصال":"الحساب";
 const confirmed=window.confirm("سيتم تطبيق الإصدار "+row.version+" من بيانات Manager على "+target+" المرتبط داخل MSFactory. لن يتم تعديل القيود أو الأرصدة أو حركات المخزون. هل تريد المتابعة؟");
 if(!confirmed)return;
 try{
  const {data,error}=await supabase.rpc("apply_manager_import_source_object",{
   p_company_id:Number(context.company.id),p_job_id:Number(activeJob.id),
   p_source_object_key:row.source_object_key,p_expected_version:Number(row.version)
  });
  if(error)throw error;
  if(!data?.success)throw new Error(window.arError(data,"لم يتم تطبيق بيانات المصدر."));
  await loadSourceTypes();await loadSourceObjects();renderSourceArchive();
 }catch(error){
  window.alert(window.arError(error,"تعذر تطبيق بيانات Manager على سجل MSFactory."));
 }
}
function renderSourceArchive(){
 const root=$("#manager-source-archive");if(!root||!sourceArchiveVisible)return;
 const types='<option value="">كل الأنواع</option>'+sourceTypes.map(type=>'<option value="'+esc(type.source_type)+'" '+(sourceTypeFilter===type.source_type?'selected':'')+'>'+esc(type.source_type)+' ('+Number(type.records||0).toLocaleString("en-US")+') — مرتبط '+Number(type.linked||0).toLocaleString("en-US")+' — غير مطبق '+Number(type.pending_apply||0).toLocaleString("en-US")+'</option>').join("");
 root.innerHTML='<section class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">الكائنات المستخرجة من قاعدة Manager</h3><button type="button" class="g" id="manager-source-archive-close">إخفاء</button></div><p class="mu">البيانات محفوظة كنسخة عمل داخل Postgres مع سجل لكل تعديل. يمكنك تطبيق تعديلات الأصناف وجهات الاتصال والحسابات المرتبطة على سجلات MSFactory بعد مراجعتها؛ المستندات المالية والقيود لا تتغير من هنا.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><select id="manager-source-type" class="g" style="min-width:210px">'+types+'</select><input id="manager-source-search" type="search" class="g" style="min-width:220px;flex:1" placeholder="بحث بالاسم أو الكود أو البيانات..." value="'+esc(sourceSearch)+'"><button type="button" class="b" id="manager-source-search-run">بحث</button></div><div style="overflow:auto"><table class="l"><thead><tr><th>نوع البيانات</th><th>الاسم / المرجع</th><th>الكود</th><th>الربط بالنظام</th><th>الإصدار</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>'+(sourceObjects.length?sourceObjects.map(row=>{const linked=row.mapped_entity==="items"?"صنف #"+row.mapped_local_id:row.mapped_entity==="contacts"?"جهة اتصال #"+row.mapped_local_id:row.mapped_entity==="accounts"?"حساب #"+row.mapped_local_id:"غير مرتبط";const pending=row.mapped_entity&&row.decode_status==="decoded"&&Number(row.version)>Number(row.applied_version||0);const applyAction=pending?'<button type="button" class="b" data-source-apply="'+esc(row.source_object_key)+'">تطبيق على النظام</button>':(row.mapped_entity?'تم التطبيق':'—');return '<tr><td>'+esc(row.source_type)+'</td><td>'+esc(row.source_label||"—")+'</td><td dir="ltr">'+esc(row.source_code||"—")+'</td><td>'+esc(linked)+'</td><td>'+esc(row.version)+(row.is_modified?' <span class="tag">معدل</span>':'')+'</td><td>'+esc(row.decode_status)+'</td><td style="white-space:nowrap"><button type="button" class="g" data-source-edit="'+esc(row.source_object_key)+'">تعديل</button> <button type="button" class="g" data-source-history="'+esc(row.source_object_key)+'">السجل</button> '+applyAction+'</td></tr>';}).join(""):'<tr><td colspan="7" class="mu" style="text-align:center;padding:18px">لا توجد سجلات مطابقة للبحث الحالي.</td></tr>')+'</tbody></table></div><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px"><button type="button" class="g" id="manager-source-prev" '+(sourceOffset<=0?'disabled':'')+'>السابق</button><span class="mu">عرض '+(sourceObjects.length?sourceOffset+1:0)+' إلى '+(sourceOffset+sourceObjects.length)+'</span><button type="button" class="g" id="manager-source-next" '+(sourceObjects.length<50?'disabled':'')+'>التالي</button></div></section>';
 const imagesPanel=document.createElement("section");
 imagesPanel.className="card";
 imagesPanel.innerHTML='<h3>الصور الأصلية المحفوظة داخل PostgreSQL ('+sourceImages.length+')</h3><p class="mu">تُحمّل بيانات الصورة عند طلب عرضها فقط لتقليل استهلاك الإنترنت.</p>';
 const imagesList=document.createElement("div");
 imagesList.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
 for(const image of sourceImages){
  const item=document.createElement("div");
  item.className="tag";
  const label=document.createElement("span");
  label.textContent=(image.content_type||"image")+" — "+money(Number(image.byte_size||0)/1024)+" KB — v"+image.version;
  const button=document.createElement("button");
  button.type="button";button.className="g";button.textContent="عرض الصورة";
  button.addEventListener("click",()=>viewSourceImage(image.source_image_key).catch(error=>alert(window.arError(error,"تعذر عرض صورة Manager"))));
  item.append(label,button);imagesList.appendChild(item);
 }
 imagesPanel.appendChild(imagesList);
 root.prepend(imagesPanel);
 $("#manager-source-archive-close")?.addEventListener("click",()=>{sourceArchiveVisible=false;renderRows();});
 $("#manager-source-type")?.addEventListener("change",async event=>{sourceTypeFilter=event.target.value;sourceOffset=0;await loadSourceObjects();renderSourceArchive();});
 $("#manager-source-search-run")?.addEventListener("click",async()=>{sourceSearch=$("#manager-source-search")?.value||"";sourceOffset=0;await loadSourceObjects();renderSourceArchive();});
 $("#manager-source-search")?.addEventListener("keydown",event=>{if(event.key==="Enter")$("#manager-source-search-run")?.click();});
 $("#manager-source-prev")?.addEventListener("click",async()=>{sourceOffset=Math.max(0,sourceOffset-50);await loadSourceObjects();renderSourceArchive();});
 $("#manager-source-next")?.addEventListener("click",async()=>{if(sourceObjects.length<50)return;sourceOffset+=50;await loadSourceObjects();renderSourceArchive();});
 root.querySelectorAll("[data-source-edit]").forEach(button=>button.addEventListener("click",()=>openSourceObjectEditor(button.dataset.sourceEdit)));
 root.querySelectorAll("[data-source-history]").forEach(button=>button.addEventListener("click",()=>openSourceObjectHistory(button.dataset.sourceHistory)));
 root.querySelectorAll("[data-source-apply]").forEach(button=>button.addEventListener("click",()=>applySourceObject(button.dataset.sourceApply)));
}

async function selectJob(id){
 activeJob=jobs.find(job=>Number(job.id)===id)||null;searchText="";sourceTypes=[];sourceObjects=[];sourceImages=[];sourceTypeFilter="";sourceSearch="";sourceOffset=0;sourceArchiveVisible=false;closeSourceEditor();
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
