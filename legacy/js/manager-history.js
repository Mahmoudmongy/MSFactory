import { supabase, getCurrentContext } from "./supabase.js";

const $ = (selector, root=document) => root.querySelector(selector);
let context=null, jobs=[], activeJob=null, stagedRows=[], searchText="", mounted=false;

function esc(value){
 return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function money(value){return Number(value||0).toLocaleString("en-US",{maximumFractionDigits:2});}
function statusLabel(status){return ({staged:"نسخة محفوظة للمراجعة",completed:"مكتمل",running:"قيد التنفيذ",failed:"فشل",pending:"معلق"})[status]||status||"—";}
async function readJobs(){
 // Reuse the authenticated context created by auth-bootstrap. Forcing a fresh
 // context here repeated profile, membership and permission reads after startup.
 context=await getCurrentContext();
 const {data,error}=await supabase.from("import_jobs").select("*")
  .eq("company_id",context.company.id).order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 jobs=data||[];
 return jobs;
}
async function readStaged(jobId){
 const all=[];const pageSize=1000;
 for(let from=0;;from+=pageSize){
  const {data,error}=await supabase.from("manager_import_staging").select("id,entity,external_key,label,payload,created_at")
   .eq("company_id",context.company.id).eq("job_id",jobId).order("id",{ascending:true}).range(from,from+pageSize-1);
  if(error)throw error;
  all.push(...(data||[]));
  if(!data||data.length<pageSize)break;
 }
 stagedRows=all;
}
function ensurePanel(){
 if($("#manager-history-panel"))return;
 const panel=document.createElement("section");
 panel.id="manager-history-panel";
 panel.style.cssText="position:fixed;inset:0;z-index:100500;background:var(--bg,#f7f8fa);color:var(--tx,#17212b);display:none;overflow:auto;padding:clamp(10px,2vw,24px)";
 panel.innerHTML='<div style="max-width:1500px;margin:auto"><header class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0">السجل التاريخي — Manager.io</h2><p class="mu">نسخ المصدر المحفوظة للقراءة والمراجعة فقط؛ لا تمثل قيودًا أو أرصدة مرحّلة في النظام التشغيلي.</p></div><button id="manager-history-close" class="g">إغلاق</button></header><div id="manager-history-jobs" class="card"></div><div id="manager-history-content"></div></div>';
 document.body.appendChild(panel);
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
 return Object.entries(counts).map(([entity,count])=>'<span class="tag">'+esc(entity)+': '+esc(count)+'</span>').join(" ")||"لا توجد أعداد محفوظة";
}
function renderJobs(){
 const root=$("#manager-history-jobs");if(!root)return;
 root.innerHTML='<h3>عدادات ونسخ الاستيراد</h3><p class="mu">يمكن حذف نسخة البيانات والاحتفاظ بأعداد السجلات فقط. الحذف لا يمس أي بيانات تشغيلية سبق اعتمادها.</p>'+jobs.map(job=>{
  const archived=!!job.report?.archived;
  return '<div class="manager-history-job" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-bottom:1px solid var(--bd);padding:10px 0"><div><b>#'+job.id+' — '+esc(job.business_name||job.business_key)+'</b><br><small>'+esc(statusLabel(job.status))+' — '+esc(job.created_at||job.started_at||"")+'</small><div>'+jobReport(job)+'</div>'+(archived?'<small class="mu">النسخة محذوفة — العدادات فقط</small>':'')+'</div><div style="display:flex;gap:6px;flex-wrap:wrap">'+(archived?'':'<button type="button" class="g" data-job-delete="'+job.id+'">حذف النسخة والاحتفاظ بالعدادات</button>')+'<button type="button" class="g" data-job-view="'+job.id+'" '+(archived?'disabled':'')+'>عرض التفاصيل</button></div></div>';
 }).join("");
 root.querySelectorAll("[data-job-view]").forEach(button=>button.addEventListener("click",()=>selectJob(Number(button.dataset.jobView))));
 root.querySelectorAll("[data-job-delete]").forEach(button=>button.addEventListener("click",()=>archiveJob(Number(button.dataset.jobDelete),button)));
}
async function archiveJob(id,button){
 if(!confirm("حذف نسخة البيانات المحفوظة وملفات المصدر مع الإبقاء على العدادات فقط؟ لن يتم حذف العملاء أو الموردين أو الأصناف أو الأرصدة التشغيلية التي سبق اعتمادها."))return;
 button.disabled=true;
 try{
  const {data,error}=await supabase.rpc("archive_manager_import_copy",{p_job_id:id});
  if(error)throw error;
  if(!data?.success)throw new Error(data?.message||"تعذر حذف النسخة.");
  const paths=data.storage_paths||[];
  let warning="";
  if(paths.length){const {error:storageError}=await supabase.storage.from("manager-import-source").remove(paths);if(storageError)warning=storageError.message;}
  await readJobs();activeJob=null;stagedRows=[];renderJobs();
  const content=$("#manager-history-content");
  if(content)content.innerHTML='<div class="card"><h3>تم حذف نسخة البيانات</h3><p>العدادات محفوظة فقط، ولم يتم حذف أي بيانات تشغيلية.</p>'+(warning?'<p class="mu">تنبيه التخزين: '+esc(warning)+'</p>':'')+'</div>';
 }catch(error){button.disabled=false;alert(error.message||"تعذر حذف النسخة.");}
}
const FIELD_LABELS={id:"المعرّف",name:"الاسم",code:"الكود",number:"الرقم",date:"التاريخ",created_at:"تاريخ الإنشاء",updated_at:"آخر تعديل",amount:"المبلغ",total:"الإجمالي",subtotal:"الإجمالي قبل الخصم",discount:"الخصم",tax:"الضريبة",quantity:"الكمية",qty:"الكمية",price:"سعر الوحدة",unit_price:"سعر الوحدة",cost:"التكلفة",balance:"الرصيد",debit:"مدين",credit:"دائن",description:"البيان",notes:"ملاحظات",status:"الحالة",type:"النوع",phone:"الهاتف",email:"البريد الإلكتروني",address:"العنوان",customer:"العميل",supplier:"المورد",item:"الصنف",account:"الحساب",reference:"المرجع",ref:"المرجع",currency:"العملة",unit:"الوحدة",warehouse:"المخزن",category:"التصنيف",is_active:"نشط",active:"نشط",opening_balance:"الرصيد الافتتاحي",payment_method:"طريقة الدفع",due_date:"تاريخ الاستحقاق",invoice_number:"رقم الفاتورة",document_number:"رقم المستند",lines:"بنود المستند",items:"الأصناف",entries:"السطور",address_line:"العنوان"};
function fieldLabel(key){const k=String(key);return FIELD_LABELS[k.toLowerCase()]||k.replace(/_/g," ").replace(/([a-z])([A-Z])/g,"$1 $2");}
function humanValue(value,key=""){
 if(value===null||value===undefined||value==="")return '<span class="manager-history-empty">—</span>';
 if(typeof value==="boolean")return value?"نعم":"لا";
 if(typeof value==="number"){if(/amount|total|price|cost|balance|debit|credit|discount/i.test(key))return '<b>'+esc(money(value))+' ج.م</b>';return esc(value.toLocaleString("en-US"));}
 if(typeof value==="string"){if(/^\d{4}-\d{2}-\d{2}T/.test(value)){const d=new Date(value);if(!Number.isNaN(d.getTime()))return esc(d.toLocaleString("ar-EG"));}return esc(value);}
 if(Array.isArray(value)){if(!value.length)return '<span class="manager-history-empty">لا توجد بيانات</span>';return '<div class="manager-history-array">'+value.map((item,index)=>'<section class="manager-history-nested"><b>البند '+(index+1)+'</b>'+humanObject(item)+'</section>').join("")+'</div>';}
 if(typeof value==="object")return humanObject(value);
 return esc(value);
}
function humanObject(value){if(!value||typeof value!=="object")return humanValue(value);const entries=Object.entries(value).filter(([key])=>!["raw_json","__proto__"].includes(key));if(!entries.length)return '<span class="manager-history-empty">لا توجد تفاصيل إضافية</span>';return '<dl class="manager-history-fields">'+entries.map(([key,val])=>'<div class="manager-history-field"><dt>'+esc(fieldLabel(key))+'</dt><dd>'+humanValue(val,key)+'</dd></div>').join("")+'</dl>';}
function renderPayload(payload){return '<div class="manager-history-payload">'+humanObject(payload||{})+'</div>';}
function renderRows(){
 const root=$("#manager-history-content");if(!root)return;
 if(!activeJob){root.innerHTML='<div class="card mu">اختر عملية جلب لعرض سجلات المصدر.</div>';return;}
 const q=searchText.toLowerCase();
 const rows=stagedRows.filter(row=>!q||[row.entity,row.external_key,row.label,JSON.stringify(row.payload)].join(" ").toLowerCase().includes(q));
 const grouped=[...new Set(rows.map(row=>row.entity))];
 root.innerHTML='<section class="card"><h3>العملية #'+activeJob.id+' — '+esc(activeJob.business_name||activeJob.business_key)+'</h3><p class="mu">'+esc(activeJob.report?.message||"نسخة مصدر محفوظة للمعاينة.")+'</p><p>إجمالي السجلات المحفوظة: <b>'+stagedRows.length.toLocaleString("en-US")+'</b> — المعروض بعد البحث: <b>'+rows.length.toLocaleString("en-US")+'</b></p><input id="manager-history-search" type="search" placeholder="بحث في البيانات التاريخية..." value="'+esc(searchText)+'"></section>'+
 grouped.map(entity=>'<section class="card manager-history-group"><h3>'+esc(entity)+' ('+rows.filter(row=>row.entity===entity).length+')</h3><div style="overflow:auto"><table class="l"><thead><tr><th>المعرف الخارجي</th><th>الاسم / المرجع</th><th>التفاصيل</th></tr></thead><tbody>'+rows.filter(row=>row.entity===entity).slice(0,500).map(row=>'<tr><td dir="ltr">'+esc(row.external_key)+'</td><td>'+esc(row.label)+'</td><td><details class="manager-history-details"><summary>عرض التفاصيل</summary>'+renderPayload(row.payload)+'</details></td></tr>').join("")+'</tbody></table></div></section>').join("");
 $("#manager-history-search")?.addEventListener("input",event=>{searchText=event.target.value;renderRows();const input=$("#manager-history-search");if(input){input.focus();input.setSelectionRange(searchText.length,searchText.length);}});
}
async function selectJob(id){
 activeJob=jobs.find(job=>Number(job.id)===id)||null;searchText="";
 const root=$("#manager-history-content");
 if(activeJob?.report?.archived){if(root)root.innerHTML='<div class="card"><h3>نسخة الاستيراد #'+id+'</h3><p>تم حذف بيانات المصدر والاحتفاظ بالعدادات فقط.</p>'+jobReport(activeJob)+'</div>';return;}
 if(root)root.innerHTML='<div class="card mu">جارٍ تحميل السجلات...</div>';
 try{await readStaged(id);renderRows();}
 catch(error){if(root)root.innerHTML='<div class="card">'+esc(error.message||"تعذر تحميل السجلات")+'</div>';}
}
async function openPanel(){
 ensurePanel();const panel=$("#manager-history-panel");if(!panel)return;
 panel.style.display="block";document.body.style.overflow="hidden";
 const root=$("#manager-history-jobs");if(root)root.textContent="جارٍ تحديث قائمة عمليات الاستيراد...";
 try{await readJobs();renderJobs();renderRows();}
 catch(error){if(root)root.textContent=error.message||"تعذر قراءة سجل الاستيراد";}
}
async function refresh(){
 try{await readJobs();mountButton();if($("#manager-history-panel")?.style.display==="block"){renderJobs();if(activeJob)await selectJob(activeJob.id);}}
 catch(error){console.warn("Manager history is unavailable:",error);}
}
window.addEventListener("factory-database-ready",()=>{if(window.__factoryAuthReady===true&&window.__factoryOfflineMode!==true)refresh();});
window.addEventListener("factory-manager-history-refresh",refresh);
if(window.__factoryDatabaseFirstReady&&window.__factoryAuthReady===true&&window.__factoryOfflineMode!==true)refresh();
