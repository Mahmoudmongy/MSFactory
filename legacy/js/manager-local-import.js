import { supabase, getCurrentContext } from "./supabase.js?v=29";

const $ = (s,root=document)=>root.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>Number(v||0).toLocaleString("en-US",{maximumFractionDigits:2});
let ctx=null,lastJob=null,rows=[],entity="transaction",query="",offset=0;
const pageSize=100;
const MANAGER_IMPORT_OFFLINE_MESSAGE="انقطع الاتصال بالإنترنت. عمليات استيراد Manager.io وحفظها وأرشفتها متوقفة حتى عودة الاتصال.";
function ensureManagerLocalImportOnline(status){
 if(typeof navigator!=="undefined"&&navigator.onLine===false){if(status)status.textContent=MANAGER_IMPORT_OFFLINE_MESSAGE;return false;}
 return true;
}
const entityLabels={transaction:"المعاملات المجمعة",transaction_line:"سطور الحركات",customer:"العملاء",supplier:"الموردون",item:"الأصناف",account:"الحسابات",cash_account:"الحسابات النقدية والبنكية",balance_sheet_account:"حسابات الميزانية",profit_loss_account:"حسابات الأرباح والخسائر"};

const ENTITY_DETAIL_FIELDS={transaction:["date","operation","reference","line_count","debit_total","credit_total","balanced"],transaction_line:["التاريخ","العملية","المرجع","العميل","المورد","البيان","البند","الحساب","الكمية","سعر الوحدة","مدين","دائن","المبلغ"],customer:["source_name"],supplier:["source_name"],item:["source_name"],account:["source_name"],cash_account:["source_name"],balance_sheet_account:["source_name"],profit_loss_account:["source_name"]};
const DETAIL_LABELS={date:"التاريخ",operation:"العملية",reference:"المرجع",customer:"العميل",supplier:"المورد",description:"البيان",item:"الصنف",account:"الحساب",quantity:"الكمية",unit_price:"سعر الوحدة",debit:"مدين",credit:"دائن",amount:"المبلغ",line_count:"عدد البنود",debit_total:"إجمالي المدين",credit_total:"إجمالي الدائن",balanced:"متزن",source_name:"الاسم"};
function detailLabel(key){return DETAIL_LABELS[String(key).toLowerCase()]||String(key).replace(/_/g," ");}
function detailValue(value,key=""){if(value===null||value===undefined||value==="")return '<span class="mu">—</span>';if(typeof value==="boolean")return value?"نعم":"لا";if(typeof value==="number"){const formatted=money(value);return /amount|total|debit|credit|price|cost|balance/i.test(key)?'<b>'+esc(formatted)+' ج.م</b>':esc(formatted);}if(typeof value==="string"){if(/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)){const d=new Date(value);if(!Number.isNaN(d.getTime()))return esc(d.toLocaleString("ar-EG"));}return esc(value);}return esc(value);}
function renderSourceDetails(payload,entityName){const allowed=ENTITY_DETAIL_FIELDS[entityName]||[];const entries=allowed.map(key=>[key,payload?.[key]]).filter(([,value])=>value!==undefined&&value!==null&&value!=="");if(!entries.length)return '<div class="manager-local-details"><span class="mu">لا توجد بيانات إضافية لهذا العنصر.</span></div>';return '<div class="manager-local-details"><dl class="manager-local-fields">'+entries.map(([key,value])=>'<div><dt>'+esc(detailLabel(key))+'</dt><dd>'+detailValue(value,key)+'</dd></div>').join("")+'</dl></div>';}
async function archiveImportCopy(jobId,button){
 if(!ensureManagerLocalImportOnline($("#manager-local-status")))return;
 try{
  const {data:job,error:jobError}=await supabase.from("import_jobs").select("report").eq("id",Number(jobId)).maybeSingle();
  if(jobError)throw jobError;
  const report=job?.report||{};
  const transactionCount=Number(report.counts?.transaction||0);
  if(transactionCount>0){
   const message=report.financial_import?.status==="completed"
    ?"تم ترحيل الحركات وربطها بسجلات المصدر؛ لا تحذف نسخة Manager أو ملفاتها حتى تكتمل مراجعة المخزون والأرشفة الآمنة."
    :"لا يمكن حذف نسخة Manager قبل ترحيل الحركات المالية والمخزون والإنتاج. احتفظ بملفات المصدر.";
   const status=$("#manager-local-status");if(status)status.textContent=message;
   if(button){button.disabled=true;button.title=message;}
   return;
  }
 }catch(error){
  const status=$("#manager-local-status");if(status)status.textContent=window.arError(error, "تعذر التحقق من حالة الترحيل قبل الحذف.");
  return;
 }
 if(!confirm("سيتم حذف نسخة البيانات المحفوظة وملفات المصدر من مساحة المراجعة بعد اكتمال الترحيل والمطابقة، مع الإبقاء على أعداد السجلات فقط. هل تريد المتابعة؟"))return;
 if(button)button.disabled=true;
 try{
  const {data:sourceFiles,error:sourceError}=await supabase.from("manager_import_source_files").select("storage_path").eq("job_id",Number(jobId));
  if(sourceError)throw sourceError;
  const paths=(sourceFiles||[]).map(file=>file.storage_path).filter(Boolean);
  if(paths.length){if(!ensureManagerLocalImportOnline($("#manager-local-status"))){if(button)button.disabled=false;return;}const {error:storageError}=await supabase.storage.from("manager-import-source").remove(paths);if(storageError)throw new Error("لم تكتمل إزالة ملفات المصدر من التخزين، ولم تُحذف بيانات المراجعة. "+storageError.message);}
  if(!ensureManagerLocalImportOnline($("#manager-local-status"))){if(button)button.disabled=false;return;}
  const {data,error}=await supabase.rpc("archive_manager_import_copy",{p_job_id:Number(jobId)});
  if(error)throw error;
  if(!data?.success)throw new Error(window.arError(data, "تعذر حذف نسخة الاستيراد."));
  const result=$("#manager-local-result");
  if(result)result.innerHTML='<div class="card"><h3>تم حذف نسخة البيانات — العدادات محفوظة</h3><p>تم الاحتفاظ بأعداد السجلات فقط. لم يتم حذف أي بيانات تشغيلية.</p><div>'+Object.entries(data.counts||{}).map(([k,v])=>'<span class="tag">'+esc(entityLabels[k]||k)+': '+money(v)+'</span>').join(" ")+'</div><p class="mu">'+esc(warning)+'</p></div>';
  $("#manager-local-status").textContent="تم حذف النسخة وملفاتها بالكامل، والعدادات محفوظة فقط.";
  const browser=$("#manager-local-browser");if(browser)browser.style.display="none";
  rows=[];query="";offset=0;
  window.dispatchEvent(new Event("factory-manager-history-refresh"));
 }catch(error){if(button)button.disabled=false;$("#manager-local-status").textContent=window.arError(error, "تعذر حذف نسخة الاستيراد.");}
}
function ensurePanel(){
 if($("#manager-local-import-panel"))return;
 const panel=document.createElement("section");
 panel.id="manager-local-import-panel";
 panel.style.cssText="position:fixed;inset:0;z-index:100700;background:var(--bg,#f7f8fa);color:var(--tx,#17212b);display:none;overflow:auto;padding:clamp(10px,2vw,24px)";
 panel.innerHTML='<div style="max-width:1500px;margin:auto;display:grid;gap:14px"><header class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0">استيراد نسخة Manager.io</h2><p class="mu" style="margin:6px 0 0">رفع نسخة المصدر إلى منطقة مراجعة منفصلة دون التأثير على أرصدة المصنع أو فواتيره التشغيلية. لا يمكن حذف نسخة المصدر إلا بعد اكتمال الترحيل والمطابقة.</p></div><button id="manager-local-close" class="g">إغلاق</button></header><section class="card"><h3>1 ـ ملفات المصدر</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px"><label>قاعدة بيانات Manager (.manager)<input id="manager-local-db" type="file" accept=".manager,.db,application/octet-stream" style="display:block;width:100%;margin-top:8px"></label><label>ملف الحركات Excel (.xlsx)<input id="manager-local-xlsx" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:block;width:100%;margin-top:8px"></label></div><p class="mu">الملفان يُحفظان في تخزين خاص. يتم تحليل ورقة Excel الأولى وحفظ سطورها مع أرقام الصفوف الأصلية. ملف Manager الأصلي يُحفظ كما هو مع التحقق من ترويسة SQLite.</p><button id="manager-local-upload" class="b" type="button">رفع الملفات وتجهيز البيانات للمراجعة</button><span id="manager-local-status" class="mu" style="margin-inline-start:10px"></span></section><section id="manager-local-result"></section><section id="manager-local-account-maps" class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3 style="margin:0">مطابقة حسابات Manager بحسابات المصنع</h3><p class="mu" style="margin:6px 0">غيّر الحساب المقابل لكل اسم مصدر. الحفظ يعيد ربط القيود والسندات المرحلة مع الحفاظ على قيم المدين والدائن.</p></div><button id="manager-local-map-refresh" type="button" class="g">تحديث المطابقة</button></div><div id="manager-local-map-grid" style="overflow:auto;margin-top:12px">جارٍ تحميل المطابقة...</div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px"><button id="manager-local-map-save" type="button" class="b" disabled>حفظ المطابقة وإعادة ربط الحركات</button><span id="manager-local-map-status" class="mu"></span></div></section><section id="manager-local-browser" class="card" style="display:none"><h3>2 ـ استعراض البيانات المحفوظة</h3><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="manager-local-entity" class="g"></select><input id="manager-local-search" type="search" placeholder="بحث في السجلات..." style="min-width:220px;flex:1"><button id="manager-local-search-btn" class="g">بحث</button></div><div id="manager-local-grid" style="overflow:auto;margin-top:12px"></div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px"><button id="manager-local-prev" class="g">السابق</button><span id="manager-local-page" class="mu"></span><button id="manager-local-next" class="g">التالي</button></div></section></div>';
 document.body.appendChild(panel);
 $("#manager-local-close",panel).onclick=closePanel;
 $("#manager-local-map-refresh",panel).onclick=loadAccountMappings;
 $("#manager-local-map-save",panel).onclick=saveAccountMappings;
 $("#manager-local-upload",panel).onclick=uploadFiles;
 $("#manager-local-search-btn",panel).onclick=()=>{query=$("#manager-local-search").value.trim();offset=0;loadRows();};
 $("#manager-local-search",panel).addEventListener("keydown",e=>{if(e.key==="Enter"){$("#manager-local-search-btn").click();}});
 $("#manager-local-entity",panel).onchange=()=>{entity=$("#manager-local-entity").value;offset=0;loadRows();};
 $("#manager-local-prev",panel).onclick=()=>{offset=Math.max(0,offset-pageSize);loadRows();};
 $("#manager-local-next",panel).onclick=()=>{if(rows.length===pageSize){offset+=pageSize;loadRows();}};
}
function closePanel(){const p=$("#manager-local-import-panel");if(p)p.style.display="none";document.body.style.overflow="";}
function openPanel(){ensurePanel();$("#manager-local-import-panel").style.display="block";document.body.style.overflow="hidden";refreshLastJob();}
async function uploadFiles(){
 const db=$("#manager-local-db").files?.[0],xlsx=$("#manager-local-xlsx").files?.[0],status=$("#manager-local-status"),result=$("#manager-local-result");
 if(!db||!xlsx){status.textContent="اختر الملفين أولاً.";return;}
 if(!xlsx.name.toLowerCase().endsWith(".xlsx")){status.textContent="ملف الحركات يجب أن يكون XLSX.";return;}
 const button=$("#manager-local-upload");if(!ensureManagerLocalImportOnline(status))return;button.disabled=true;status.textContent="جارٍ رفع الملفات وتحليل Excel...";result.innerHTML="";
 try{
  ctx=ctx||await getCurrentContext();
  const {data:{session},error:sessionError}=await supabase.auth.getSession();if(sessionError)throw sessionError;if(!session?.access_token)throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
  const form=new FormData();form.append("manager_file",db);form.append("workbook_file",xlsx);form.append("company_id",String(ctx.company.id));
  const config=window.MSFACTORY_CONFIG||{};
  if(!ensureManagerLocalImportOnline(status)){button.disabled=false;return;}
  const response=await fetch(config.supabaseUrl+"/functions/v1/manager-local-file-import",{method:"POST",headers:{apikey:config.supabasePublishableKey,Authorization:"Bearer "+session.access_token},body:form});
  const payload=await response.json().catch(()=>({error:"استجابة غير مفهومة من خادم الاستيراد."}));
  if(!response.ok||!payload.success)throw new Error(payload.error||"فشل رفع الملفات.");
  lastJob=payload.job_id;
  status.textContent="تم حفظ الملفات والبيانات للمراجعة.";
  const counts=payload.counts||{};
  result.innerHTML='<div class="card"><div class="manager-local-heading"><h3>تم تجهيز نسخة المصدر — عملية رقم '+esc(lastJob)+'</h3></div><p>'+esc(payload.message)+'</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">'+Object.entries(counts).map(([k,v])=>'<div class="card"><b>'+esc(entityLabels[k]||k)+'</b><div style="font-size:22px;font-weight:700">'+money(v)+'</div></div>').join("")+'</div><p>إجمالي المدين: <b>'+money(payload.totals?.debit)+' ج.م</b> — إجمالي الدائن: <b>'+money(payload.totals?.credit)+' ج.م</b></p><p class="mu">تم حفظ الملف الأصلي في التخزين الخاص. لم يتم ترحيل الحركات بعد؛ استخدم الخطوتين الثالثة والرابعة لإظهارها في شاشات البرنامج.</p><button id="manager-local-show-data" class="b">عرض البيانات على الشاشة</button></div>';
  renderApprovalButton(result, lastJob, false);
  const deleteCopy=document.createElement("button");deleteCopy.type="button";deleteCopy.className="g manager-local-delete-icon";deleteCopy.disabled=Number(counts.transaction||0)>0;deleteCopy.title=deleteCopy.disabled?"ملفات المصدر ستظل محفوظة حتى اكتمال الترحيل والمراجعة.":"حذف نسخة الاستيراد";deleteCopy.setAttribute("aria-label",deleteCopy.title);deleteCopy.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg>';deleteCopy.onclick=()=>archiveImportCopy(lastJob,deleteCopy);result.querySelector(".manager-local-heading")?.appendChild(deleteCopy);
  $("#manager-local-show-data").onclick=()=>{const browser=$("#manager-local-browser");browser.style.display="block";populateEntities(counts);entity="transaction";$("#manager-local-entity").value=entity;offset=0;query="";$("#manager-local-search").value="";loadRows();browser.scrollIntoView({behavior:"smooth"});};
  $("#manager-local-db").value="";$("#manager-local-xlsx").value="";
  window.dispatchEvent(new Event("factory-manager-history-refresh"));
 }catch(error){status.textContent=window.arError(error, "حدث خطأ أثناء الاستيراد.");result.innerHTML='<div class="card" style="border-color:#dc2626;color:#b91c1c">'+esc(status.textContent)+'</div>';}
 finally{button.disabled=false;}
}
function populateEntities(counts){
 const select=$("#manager-local-entity");select.innerHTML=Object.entries(counts).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(entityLabels[k]||k)+' ('+money(v)+')</option>').join("");
 if(!counts.transaction)select.selectedIndex=0;
 entity=select.value;
}

function renderFinancialImportSummary(report){
 const fi=report?.financial_import||{};
 if(fi.status!=="completed")return "";
 const cards=[
  ["القيود اليومية",fi.journal_entries],["سطور القيود",fi.journal_lines],
  ["الفواتير",fi.invoices],["السندات",fi.payments],
  ["أوامر الإنتاج",fi.work_orders],["حركات المخزون",fi.stock_movements],
  ["تخصيصات السندات",fi.payment_allocation?.allocations]
 ];
 const valuation=fi.stock_valuation||{},allocation=fi.payment_allocation||{};
 const variance=Number(valuation.ledger_to_stock_variance||0);
 const warning=valuation.reconciliation&&valuation.reconciliation!=="reconciled"
  ?'<p style="color:#b45309;font-weight:700">مراجعة المخزون مطلوبة: فرق '+money(Math.abs(variance))+' ج.م بين قيمة المخزون ودفتر الأستاذ، وعدد الأصناف ذات الرصيد السالب: '+money(valuation.negative_stock_items||0)+'، وأصناف بكمية صفر وقيمة غير صفرية: '+money(valuation.zero_quantity_nonzero_value_items||0)+'.</p>'
  :'<p style="color:#15803d;font-weight:700">مطابقة المخزون مع دفتر الأستاذ مكتملة.</p>';
 return '<div class="card" style="margin-top:10px"><h4>نتيجة الترحيل إلى شاشات البرنامج</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:7px">'+cards.map(([label,value])=>'<div class="card"><span class="mu">'+label+'</span><div style="font-size:20px;font-weight:800">'+money(value||0)+'</div></div>').join("")+'</div><p>المدين والدائن: '+money(fi.source_debit_total)+' ج.م — '+money(fi.source_credit_total)+' ج.م.</p>'+warning+(allocation.unallocated_total>0?'<p class="mu">سندات لم تُخصص على فواتير مفتوحة: '+money(allocation.unallocated_total)+' ج.م؛ تم إبقاؤها كسندات مستقلة دون تحميلها على فاتورة غير مطابقة.</p>':'')+'<p class="mu">'+esc(fi.manager_database_note||'ملفات المصدر محفوظة لأغراض التدقيق.')+'</p><p class="mu">'+esc(fi.item_setup_note||'')+'</p></div>';
}
function renderOperationalLinks(container){
 const box=document.createElement("div");
 box.className="row";
 box.style.cssText="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px";
 const links=[["فواتير المبيعات","sale"],["فواتير المشتريات","pur"],["مرتجعات المبيعات","sret"],["مرتجعات المشتريات","pret"],["السندات","py"],["القيود اليومية","je"],["حركة المخزون","stock"],["أوامر الإنتاج","prod"],["البنوك","bank"]];
 for(const [label,page] of links){
  const button=document.createElement("button");button.type="button";button.className="g";button.textContent=label;
  button.addEventListener("click",()=>{closePanel();if(typeof window.go==="function")window.go(page);});
  box.appendChild(button);
 }
 container.appendChild(box);
}
async function runManagerFinancialImport(jobId,button,container){
 const status=container.querySelector("[data-import-status]");
 if(!ensureManagerLocalImportOnline(status))return;
 if(!confirm("سيتم إنشاء الفواتير والسندات والقيود وأوامر الإنتاج وحركات المخزون داخل شاشات MSFactory، مع ربط كل حركة بسجل Manager الأصلي. هل تريد المتابعة؟"))return;
 button.disabled=true;
 status.textContent="بدء ترحيل الحركات...";
 const steps=[
  ["ترحيل الفواتير والقيود والسندات وأوامر الإنتاج والمخزون","import_manager_transactions"],
  ["إعادة بناء تقييم المخزون FIFO","value_manager_import_stock"],
  ["تخصيص سندات القبض والصرف على الفواتير المطابقة","allocate_manager_import_payments"],
  ["مطابقة قيمة المخزون مع دفتر الأستاذ","reconcile_manager_import_stock"]
 ];
 try{
  for(const [label,rpc] of steps){
   status.textContent=label+"...";
   if(!ensureManagerLocalImportOnline(status))throw new Error(MANAGER_IMPORT_OFFLINE_MESSAGE);
   const {data,error}=await supabase.rpc(rpc,{p_job_id:Number(jobId)});
   if(error)throw error;
   if(!data?.success)throw new Error(window.arError(data, "لم تكتمل خطوة: ")+label);
   status.textContent="تمت: "+label;
  }
  const {data:job,error:jobError}=await supabase.from("import_jobs").select("report").eq("id",Number(jobId)).maybeSingle();
  if(jobError)throw jobError;
  const report=job?.report||{};
  await window.__factoryDatabaseSyncNow?.();
  window.dispatchEvent(new Event("factory-database-ready"));
  window.dispatchEvent(new Event("factory-manager-history-refresh"));
  renderFinancialImportButton(container,jobId,report);
  await loadAccountMappings();
  status.textContent="تم الترحيل وتحديث بيانات الشاشات.";
 }catch(error){
  status.textContent=window.arError(error, "تعذر إكمال ترحيل الحركات. يمكنك إعادة المحاولة؛ الخطوات مكتوبة بطريقة تمنع التكرار.");
  button.disabled=false;
 }
}
function renderFinancialImportButton(container,jobId,report={}){
 if(!container||!jobId)return;
 const transactionCount=Number(report.counts?.transaction||0);
 if(transactionCount<=0)return;
 container.querySelector("[data-manager-financial-import]")?.remove();
 const fi=report.financial_import||{};
 const done=fi.status==="completed"
  &&fi.stock_valuation?.status==="completed"
  &&fi.payment_allocation?.status==="completed";
 const box=document.createElement("div");
 box.className="card";
 box.dataset.managerFinancialImport="1";
 box.style.cssText="margin-top:12px;border:1px solid var(--line,#d1d5db)";
 const stockNeedsReview=fi.stock_valuation?.reconciliation==="variance_requires_review";
 box.innerHTML='<h3 style="margin-top:0">4 ـ ترحيل الحركات إلى البرنامج</h3><p>هذه الخطوة تنشئ المستندات التشغيلية وتربطها بالقيود الأصلية، ثم تعيد بناء تقييم المخزون وتخصص السندات المطابقة. يمكن إعادة المحاولة دون تكرار الحركات.</p><button type="button" class="b" data-import-run '+(done?'disabled':'')+'>'+(done?(stockNeedsReview?'تم الترحيل — مراجعة المخزون مطلوبة':'اكتمل ترحيل الحركات'):'ابدأ / استكمل ترحيل الحركات')+'</button><span class="mu" data-import-status style="margin-inline-start:10px"></span><div data-import-report style="margin-top:10px"></div>';
 container.appendChild(box);
 const button=box.querySelector("[data-import-run]");
 const status=box.querySelector("[data-import-status]");
 const output=box.querySelector("[data-import-report]");
 if(done){
  status.textContent=stockNeedsReview?"تم الترحيل إلى جداول التشغيل؛ لا تزال مطابقة المخزون بحاجة إلى مراجعة.":"تم الترحيل إلى جداول التشغيل.";
  output.innerHTML=renderFinancialImportSummary(report);
  renderOperationalLinks(box);
 }else{
  status.textContent=fi.status==="completed"?"تم إنشاء المستندات؛ تبقت خطوات التقييم والتخصيص.":"لم يتم ترحيل الحركات بعد.";
  button.addEventListener("click",()=>runManagerFinancialImport(jobId,button,container));
 }
}

async function refreshLastJob(){
 try{
  ctx=ctx||await getCurrentContext();
  const {data,error}=await supabase.from("import_jobs").select("id,report,status,created_at").eq("company_id",ctx.company.id).eq("source","manager_local_file").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(error)throw error;
  if(data){
   lastJob=data.id;
   const counts=data.report?.counts||{};
   const archived=!!data.report?.archived;
   const result=$("#manager-local-result");
   if(result){
    result.innerHTML='<div class="card"><div class="manager-local-heading"><h3>آخر عملية استيراد — #'+esc(data.id)+'</h3></div><p>'+esc(data.report?.message||data.status)+'</p><div>'+Object.entries(counts).map(([k,v])=>'<span class="tag">'+esc(entityLabels[k]||k)+': '+money(v)+'</span>').join(" ")+'</div>'+(archived?'<p class="mu">نسخة البيانات محذوفة؛ العدادات محفوظة فقط.</p>':'<button id="manager-local-reopen-data" class="g">استعراض سجلات المصدر</button><button id="manager-local-delete-copy" class="g manager-local-delete-icon" title="الاحتفاظ بالمصدر لأغراض التدقيق" aria-label="الاحتفاظ بالمصدر لأغراض التدقيق" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg></button>')+'</div>';
    $("#manager-local-reopen-data")?.addEventListener("click",()=>{const b=$("#manager-local-browser");b.style.display="block";populateEntities(counts);loadRows();});
    const deleteButton=$("#manager-local-delete-copy");
    if(deleteButton){deleteButton.title="ملفات المصدر مرتبطة بحركات التشغيل ولا يمكن حذفها حالياً.";}
    if(!archived){
     renderApprovalButton(result,lastJob,data.status==="completed");
     if(data.status==="completed")renderFinancialImportButton(result,lastJob,data.report||{});
    }
   }
   void loadAccountMappings();
  }
 }catch(e){console.warn("تعذر تحميل آخر عملية استيراد محلية",e);}
}
window.__factorySaveManagerJournalContact=async function(entryId,lineId,contactId){
 if(!ensureManagerLocalImportOnline())throw new Error(MANAGER_IMPORT_OFFLINE_MESSAGE);
 ctx=ctx||await getCurrentContext();
 if(!ensureManagerLocalImportOnline())throw new Error(MANAGER_IMPORT_OFFLINE_MESSAGE);
 const {data,error}=await supabase.rpc("update_manager_import_journal_line_contact",{
  p_entry_id:Number(entryId),p_line_id:Number(lineId),p_contact_id:contactId==null?null:Number(contactId)
 });
 if(error)throw error;
 if(!data?.success)throw new Error(window.arError(data, "لم يتم حفظ تعديل الطرف"));
 const synced=await window.__factoryDatabaseSyncNow?.();
 if(synced===false)throw new Error("تم حفظ التعديل في قاعدة البيانات لكن تعذر تحديث الشاشة؛ أعد تحميل البرنامج.");
 return data;
};
async function loadAccountMappings(){
 const grid=$("#manager-local-map-grid"),status=$("#manager-local-map-status"),save=$("#manager-local-map-save");
 if(!grid||!lastJob)return;
 grid.textContent="جارٍ تحميل حسابات المصدر والحسابات المقابلة...";
 try{
  ctx=ctx||await getCurrentContext();
  const [mapsResult,accountsResult]=await Promise.all([
   supabase.rpc("get_manager_import_account_maps",{p_job_id:Number(lastJob)}),
   supabase.from("accounts").select("id,code,name_ar,name,type,is_group,is_active").eq("company_id",ctx.company.id).eq("is_active",true).eq("is_group",false).order("code")
  ]);
  if(mapsResult.error)throw mapsResult.error;
  if(accountsResult.error)throw accountsResult.error;
  const maps=mapsResult.data||[],accounts=accountsResult.data||[];
  if(!maps.length){grid.innerHTML='<p class="mu">لم يتم إنشاء خريطة الحسابات بعد. اعتمد مراجعة Manager ثم نفّذ ترحيل الحركات أولاً.</p>';save.disabled=true;return;}
  grid.innerHTML='<table class="l"><thead><tr><th>اسم الحساب في Manager</th><th>نوع الحساب</th><th>الحساب المقابل في MSFactory</th></tr></thead><tbody>'+
   maps.map(m=>{
    const options=accounts.filter(a=>a.type===m.account_class);
    const select='<select class="g" data-manager-map-source="'+esc(m.source_name)+'" style="min-width:240px;max-width:100%">'+
     options.map(a=>'<option value="'+a.id+'" '+(Number(a.id)===Number(m.account_id)?'selected':'')+'>'+esc(a.code)+' — '+esc(a.name_ar||a.name)+'</option>').join('')+
     '</select>';
    return '<tr><td>'+esc(m.source_name)+'</td><td>'+esc(m.account_class)+'</td><td>'+select+'</td></tr>';
   }).join('')+'</tbody></table>';
  save.disabled=false;
  status.textContent='تم تحميل '+maps.length+' حساب مصدر. راجع الاختيارات ثم احفظ.';
 }catch(error){grid.textContent=window.arError(error, "تعذر تحميل مطابقة الحسابات.");save.disabled=true;}
}
async function saveAccountMappings(){
 const save=$("#manager-local-map-save"),status=$("#manager-local-map-status");
 if(!ensureManagerLocalImportOnline(status))return;
 const selects=[...document.querySelectorAll("#manager-local-account-maps [data-manager-map-source]")];
 if(!lastJob||!selects.length){status.textContent="لا توجد مطابقة لحفظها.";return;}
 const mappings=selects.map(el=>({source_name:el.dataset.managerMapSource,account_id:Number(el.value)}));
 save.disabled=true;status.textContent="جارٍ حفظ المطابقة وإعادة ربط القيود والسندات...";
 try{
  if(!ensureManagerLocalImportOnline(status)){save.disabled=false;return;}
  const {data,error}=await supabase.rpc("save_manager_import_account_maps",{p_job_id:Number(lastJob),p_mappings:mappings});
  if(error)throw error;
  if(!data?.success)throw new Error(window.arError(data, "لم تكتمل إعادة المطابقة."));
  const synced=await window.__factoryDatabaseSyncNow?.();
  if(synced===false)throw new Error("تم حفظ المطابقة لكن تعذر تحديث الشاشات؛ أعد تحميل البرنامج قبل المتابعة.");
  status.textContent="تم الحفظ وإعادة الربط. الحسابات: "+money(data.maps_updated)+" — سطور القيود: "+money(data.journal_lines_updated)+" — السندات: "+money(data.payments_updated)+".";
  window.dispatchEvent(new Event("factory-manager-history-refresh"));
 }catch(error){status.textContent=window.arError(error, "تعذر حفظ المطابقة.");}
 finally{save.disabled=false;}
}
async function loadRows(){
 if(!lastJob)return;
 const grid=$("#manager-local-grid");grid.innerHTML="جارٍ تحميل البيانات...";
 try{
  let request=supabase.from("manager_import_staging").select("id,entity,external_key,label,payload,source_row_number,mapping_status").eq("company_id",ctx.company.id).eq("job_id",lastJob).eq("entity",entity).order("id",{ascending:true}).range(offset,offset+pageSize-1);
  if(query)request=request.or("label.ilike.%"+query.replace(/[,%()]/g," ")+"%,external_key.ilike.%"+query.replace(/[,%()]/g," ")+"%");
  const {data,error}=await request;if(error)throw error;rows=data||[];
  grid.innerHTML=rows.length?'<table class="l"><thead><tr><th>صف المصدر</th><th>الاسم / المرجع</th><th>حالة المطابقة</th><th>تفاصيل المصدر</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.source_row_number||"—")+'</td><td>'+esc(r.label||r.external_key)+'</td><td>'+esc(r.mapping_status)+'</td><td><details class="manager-local-detail-row"><summary>عرض التفاصيل</summary>'+renderSourceDetails(r.payload,entity)+'</details></td></tr>').join("")+'</tbody></table>':'لا توجد سجلات في هذا التصنيف.';
  $("#manager-local-page").textContent="من "+(offset+1)+" إلى "+(offset+rows.length);
 }catch(error){grid.textContent=window.arError(error, "تعذر تحميل السجلات.");}
}
window.addEventListener("factory-manager-local-import-open",openPanel);

function renderApprovalButton(container,jobId,approved=false){
 if(!container||!jobId)return;
 const box=document.createElement("div");
 box.className="card";
 box.style.cssText="margin-top:12px;border:1px solid var(--line,#d1d5db)";
 box.innerHTML='<h3 style="margin-top:0">3 ـ اعتماد البيانات في البرنامج</h3><p>سيتم إنشاء أو مطابقة العملاء والموردين والأصناف في شاشات البرنامج. لن يتم ترحيل القيود أو الحركات المالية أو تغيير أرصدة المخزون أو الحسابات في هذه المرحلة.</p><button type="button" class="b" id="manager-local-approve" '+(approved?'disabled':'')+'>'+(approved?'تم اعتماد المراجعة':'اعتماد المراجعة')+'</button><span id="manager-local-approve-status" class="mu" style="margin-inline-start:10px"></span><div id="manager-local-approve-report" style="margin-top:10px"></div>';
 container.appendChild(box);
 const button=$("#manager-local-approve",box);
 if(approved){$("#manager-local-approve-status",box).textContent="هذه العملية معتمدة بالفعل.";}
 button?.addEventListener("click",async()=>{
  const status=$("#manager-local-approve-status",box);
  if(!ensureManagerLocalImportOnline(status))return;
  if(!confirm("تأكيد اعتماد العملاء والموردين والأصناف التعريفية؟ لن يتم ترحيل الحركات المالية أو تغيير الأرصدة."))return;
  button.disabled=true;
  status.textContent="جارٍ الاعتماد...";
  try{
   if(!ensureManagerLocalImportOnline(status)){button.disabled=false;return;}
   const {data,error}=await supabase.rpc("approve_manager_import",{p_job_id:Number(jobId)});
   if(error)throw error;
   if(!data?.success)throw new Error(window.arError(data, "لم يكتمل الاعتماد."));
   status.textContent=window.arError(data, "تم الاعتماد بنجاح.");
   button.textContent="تم اعتماد المراجعة";
   const report=$("#manager-local-approve-report",box);
   report.innerHTML='<div class="card"><b>ملخص اعتماد البيانات التعريفية</b><p>عملاء جدد: '+money(data.customers_created)+' — موردون جدد: '+money(data.suppliers_created)+' — أصناف جديدة: '+money(data.items_created)+'</p><p>سجلات تمت مطابقتها مع بيانات موجودة: '+money(data.existing_matched)+' — سجلات مستبعدة: '+money(data.skipped_or_rejected)+'</p><p>تم اعتماد البيانات التعريفية. انتقل الآن للخطوة الرابعة لترحيل الفواتير والسندات والقيود والمخزون والإنتاج.</p></div>';
   const {data:job,error:jobError}=await supabase.from("import_jobs").select("report").eq("id",Number(jobId)).maybeSingle();
   if(jobError)throw jobError;
   renderFinancialImportButton(container,jobId,job?.report||{});
   await window.__factoryDatabaseSyncNow?.();
   window.dispatchEvent(new Event("factory-manager-history-refresh"));
   window.dispatchEvent(new Event("factory-database-ready"));
  }catch(error){
   status.textContent=window.arError(error, "تعذر اعتماد البيانات.");
   button.disabled=false;
  }
 });
}
