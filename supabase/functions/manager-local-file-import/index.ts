import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import * as XLSX from "https://esm.sh/xlsx@0.18.5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "manager-import-source";
const MAX_MANAGER = 110 * 1024 * 1024;
const MAX_XLSX = 20 * 1024 * 1024;
const reply = (status:number, body:Record<string,unknown>) =>
  new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json"}});

function sha256(bytes:Uint8Array) {
  return crypto.subtle.digest("SHA-256", bytes).then(hash =>
    [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,"0")).join(""));
}
function safeUnicode(value:string) {
  let out = "";
  for (let i=0;i<value.length;i++) {
    const code=value.charCodeAt(i);
    if (code===0) continue; // PostgreSQL jsonb/text cannot store U+0000.
    if (code>=0xD800 && code<=0xDBFF) {
      const next=value.charCodeAt(i+1);
      if (next>=0xDC00 && next<=0xDFFF) { out+=value[i]+value[++i]; }
      else out+="�"; // Replace an unpaired high surrogate from malformed XLSX cells.
      continue;
    }
    if (code>=0xDC00 && code<=0xDFFF) { out+="�"; continue; }
    out+=value[i];
  }
  // JSONB interprets a literal backslash-u0000 escape as U+0000 too.
  return out.replace(/\\\\u0000/gi, "");
}
function parseMoney(value:unknown):number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined || value === "") return 0;
  let raw = String(value).trim();
  const negative = /^\\s*\\(.*\\)\\s*$/.test(raw) || /^\\s*-/.test(raw);
  raw = raw
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069\\u00a0\\u202f]/g, "")
    .replace(/[٬]/g, ",")
    .replace(/[٫]/g, ".")
    .replace(/\\b(?:ج\\.?م|EGP|LE|دائن|مدين)\\b/gi, "")
    .replace(/ج\\.?م/gi, "")
    .replace(/دائن|مدين/g, "")
    .replace(/[^0-9,.-]/g, "");
  if (!raw || !/[0-9]/.test(raw)) return 0;
  const comma = raw.lastIndexOf(",");
  const dot = raw.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    raw = comma > dot ? raw.replace(/\\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  } else if (comma >= 0) {
    const tail = raw.length - comma - 1;
    raw = tail > 0 && tail <= 2 ? raw.replace(",", ".") : raw.replace(/,/g, "");
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -Math.abs(parsed) : parsed;
}
function text(v:unknown) { return v == null ? "" : safeUnicode(String(v)).trim(); }
function clean(v:unknown):unknown {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") return safeUnicode(v);
  if (typeof v === "number" && !Number.isFinite(v)) return null;
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string,unknown>).map(([k,x])=>[safeUnicode(k),clean(x)]));
  return v;
}
function uniqueRecords(rows:Record<string,unknown>[], field:string, entity:string, sourceFileId:number) {
  const seen = new Map<string,Record<string,unknown>>();
  for (let i=0;i<rows.length;i++) {
    const label=text(rows[i][field]);
    if (!label) continue;
    const key=label.normalize("NFKC").toLocaleLowerCase("ar");
    if (!seen.has(key)) seen.set(key,{entity,external_key:key,label:label.slice(0,240),payload:{source_name:label,first_source_row:i+2},source_file_id:sourceFileId,source_row_number:i+2});
  }
  return [...seen.values()];
}

Deno.serve(async (request:Request) => {
  if(request.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(request.method!=="POST") return reply(405,{success:false,error:"Method not allowed"});
  const supabaseUrl=Deno.env.get("SUPABASE_URL")||"";
  const anonKey=Deno.env.get("SUPABASE_ANON_KEY")||"";
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  const authorization=request.headers.get("Authorization")||"";
  if(!supabaseUrl||!anonKey||!serviceKey||!authorization.startsWith("Bearer ")) return reply(401,{success:false,error:"سجّل الدخول أولاً."});
  const caller=createClient(supabaseUrl,anonKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:authorization}}});
  const admin=createClient(supabaseUrl,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:userData,error:userError}=await caller.auth.getUser();
  if(userError||!userData.user) return reply(401,{success:false,error:"جلسة الدخول غير صالحة."});

  let form:FormData;
  try { form=await request.formData(); } catch { return reply(400,{success:false,error:"تعذر قراءة ملفات الرفع."}); }
  const manager=form.get("manager_file");
  const workbook=form.get("workbook_file");
  const companyId=Number(form.get("company_id"));
  if(!(manager instanceof File)||!(workbook instanceof File)) return reply(400,{success:false,error:"ارفع ملف قاعدة Manager وملف Excel معاً."});
  if(!Number.isInteger(companyId)||companyId<=0) return reply(400,{success:false,error:"لم يتم تحديد الشركة الحالية."});
  if(manager.size<16||manager.size>MAX_MANAGER||workbook.size<20||workbook.size>MAX_XLSX) return reply(413,{success:false,error:"حجم أحد الملفين غير مسموح به."});
  if(!workbook.name.toLowerCase().endsWith(".xlsx")) return reply(400,{success:false,error:"ملف الحركات يجب أن يكون بصيغة XLSX."});

  const {data:profile,error:profileError}=await admin.from("profiles").select("id").eq("auth_user_id",userData.user.id).maybeSingle();
  if(profileError||!profile) return reply(403,{success:false,error:"ملف المستخدم غير موجود."});
  const {data:membership,error:membershipError}=await admin.from("memberships").select("id,role").eq("company_id",companyId).eq("user_id",profile.id).eq("is_active",true).maybeSingle();
  if(membershipError||!membership||!["owner","admin"].includes(membership.role)) return reply(403,{success:false,error:"يلزم حساب مالك المصنع أو المدير لرفع ملفات الاستيراد."});

  let jobId:number|null=null;
  let phase="prepare_files";
  const uploadedPaths:string[]=[];
  try {
    phase="read_files";
    const managerBytes=new Uint8Array(await manager.arrayBuffer());
    const workbookBytes=new Uint8Array(await workbook.arrayBuffer());
    const sqliteHeader=new TextDecoder().decode(managerBytes.slice(0,16));
    if(!sqliteHeader.startsWith("SQLite format 3")) throw new Error("ملف Manager لا يبدو قاعدة SQLite سليمة.");
    const managerHash=await sha256(managerBytes);
    const workbookHash=await sha256(workbookBytes);
    phase="parse_workbook";
    const book=XLSX.read(workbookBytes,{type:"array",cellDates:true});
    const sheetName=safeUnicode(String(book.SheetNames[0]??""));
    if(!sheetName) throw new Error("ملف Excel لا يحتوي على ورقة بيانات.");
    const sheet=book.Sheets[sheetName];
    const rawRows=XLSX.utils.sheet_to_json<Record<string,unknown>>(sheet,{defval:null,raw:false});
    if(!rawRows.length) throw new Error("ورقة Excel فارغة.");
    const headers=Object.keys(rawRows[0]||{}).map(safeUnicode);
    const managerName=safeUnicode(manager.name);
    const workbookName=safeUnicode(workbook.name);
    const required=["التاريخ","العملية","المرجع","العميل","المورد","البند","الحساب","مدين","دائن"];
    const missing=required.filter(h=>!headers.includes(h));
    if(missing.length) throw new Error("أعمدة Excel المطلوبة غير موجودة: "+missing.join("، "));

    phase="create_import_job";
    const {data:job,error:jobError}=await admin.from("import_jobs").insert({
      company_id:companyId,source:"manager_local_file",business_key:"local-manager-backup",
      business_name:"استيراد نسخة Manager.io المحلية",status:"running",dry_run:true,
      started_at:new Date().toISOString(),created_by_id:profile.id,
      report:{phase:"uploading",source:"local_files"},error:""
    }).select("id").single();
    if(jobError||!job) throw jobError||new Error("تعذر إنشاء سجل الاستيراد.");
    jobId=Number(job.id);

    phase="upload_source_files";
    const managerPath=companyId+"/"+jobId+"/manager-database-"+managerHash+".manager";
    const workbookPath=companyId+"/"+jobId+"/transactions-"+workbookHash+".xlsx";
    for(const [file,path,bytes,mime] of [
      [manager,managerPath,managerBytes,"application/octet-stream"],
      [workbook,workbookPath,workbookBytes,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]
    ] as Array<[File,string,Uint8Array,string]>) {
      const {error}=await admin.storage.from(BUCKET).upload(path,bytes,{contentType:mime,upsert:false});
      if(error) throw error;
      uploadedPaths.push(path);
    }
    phase="register_source_files";
    const {data:fileRows,error:fileError}=await admin.from("manager_import_source_files").insert([
      clean({company_id:companyId,job_id:jobId,file_role:"manager_database",original_filename:managerName,content_type:"application/octet-stream",byte_size:manager.size,sha256:managerHash,storage_path:managerPath,parse_status:"inspected",metadata:{sqlite_header:sqliteHeader,semantic_decode:"not_performed"}}) as Record<string,unknown>,
      clean({company_id:companyId,job_id:jobId,file_role:"transactions_workbook",original_filename:workbookName,content_type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",byte_size:workbook.size,sha256:workbookHash,storage_path:workbookPath,parse_status:"staged",metadata:{sheet_name:sheetName,source_rows:rawRows.length,columns:headers}}) as Record<string,unknown>
    ]).select("id,file_role");
    if(fileError||!fileRows) throw fileError||new Error("تعذر تسجيل ملفات المصدر.");
    const workbookFileId=Number(fileRows.find(x=>x.file_role==="transactions_workbook")?.id);
    const managerFileId=Number(fileRows.find(x=>x.file_role==="manager_database")?.id);
    if(!workbookFileId||!managerFileId) throw new Error("لم يتم ربط ملفات المصدر بعملية الاستيراد.");

    phase="build_staging_rows";
    const staged:Array<Record<string,unknown>>=[];
    for(let i=0;i<rawRows.length;i++) {
      const row=clean(rawRows[i]) as Record<string,unknown>;
      staged.push({
        company_id:companyId,job_id:jobId,entity:"transaction_line",external_key:"excel-row-"+(i+2),
        label:[text(row["التاريخ"]),text(row["العملية"]),text(row["المرجع"]),text(row["البيان"]),text(row["البند"])].filter(Boolean).join(" | ").slice(0,240),
        payload:row,source_file_id:workbookFileId,source_row_number:i+2,mapping_status:"pending",validation_errors:[]
      });
    }
    const transactionGroups=new Map<string,{date:string,operation:string,reference:string,timestamp:string,rows:Record<string,unknown>[],debit:number,credit:number,firstRow:number}>();
    const amount=parseMoney;
    for(let i=0;i<rawRows.length;i++) {
      const row=rawRows[i];
      const date=text(row["التاريخ"]),operation=text(row["العملية"]),reference=text(row["المرجع"]),timestamp=text(row["الطابع الزمني"]);
      const groupKey=[date,operation,reference,timestamp].join("\\u001f");
      let group=transactionGroups.get(groupKey);
      if(!group) {
        group={date,operation,reference,timestamp,rows:[],debit:0,credit:0,firstRow:i+2};
        transactionGroups.set(groupKey,group);
      }
      const cleanRow=clean(row) as Record<string,unknown>;
      group.rows.push({...cleanRow,source_row_number:i+2});
      group.debit+=amount(row["مدين"]);
      group.credit+=amount(row["دائن"]);
    }
    let transactionNumber=0;
    for(const group of transactionGroups.values()) {
      transactionNumber++;
      staged.push({
        company_id:companyId,job_id:jobId,entity:"transaction",external_key:"tx-"+transactionNumber,
        label:[group.date,group.operation,group.reference].filter(Boolean).join(" | ").slice(0,240),
        payload:{date:group.date,operation:group.operation,reference:group.reference,timestamp:group.timestamp,line_count:group.rows.length,debit_total:group.debit,credit_total:group.credit,balanced:Math.abs(group.debit-group.credit)<0.005,lines:group.rows},
        source_file_id:workbookFileId,source_row_number:group.firstRow,mapping_status:"pending",validation_errors:[]
      });
    }
    const fieldDefs=[
      ["العميل","customer"],["المورد","supplier"],["البند","item"],["الحساب","account"],["حساب بنكي أو نقدي","cash_account"],
      ["حساب قائمة مركز مالي","balance_sheet_account"],["حساب قائمة دخل","profit_loss_account"]
    ] as const;
    for(const [field,entity] of fieldDefs) {
      for(const item of uniqueRecords(rawRows,field,entity,workbookFileId)) {
        staged.push({...item,company_id:companyId,job_id:jobId,mapping_status:"pending",validation_errors:[]});
      }
    }
    phase="save_staging_rows";
    const chunks=50;
    for(let i=0;i<staged.length;i+=chunks) {
      const {error}=await admin.from("manager_import_staging").upsert(staged.slice(i,i+chunks),{onConflict:"job_id,entity,external_key"});
      if(error) throw error;
    }
    phase="finalize_import_job";
    const entityCounts:Record<string,number>={};
    for(const row of staged) entityCounts[String(row.entity)]=(entityCounts[String(row.entity)]||0)+1;
    const report={
      phase:"staged",message:"تم حفظ نسخة المصدر وسطور Excel في منطقة مراجعة معزولة. لم يتم تعديل الأرصدة أو الفواتير أو المخزون التشغيلي.",
      counts:entityCounts,source:{manager_file:managerName,manager_bytes:manager.size,manager_sha256:managerHash,manager_sqlite_header_valid:true,workbook_file:workbookName,workbook_rows:rawRows.length,workbook_sheet:sheetName,workbook_sha256:workbookHash,manager_semantic_decode:"not_performed"},
      debit_total:rawRows.reduce((sum,r)=>sum+parseMoney(r["مدين"]),0),
      credit_total:rawRows.reduce((sum,r)=>sum+parseMoney(r["دائن"]),0)
    };
    const {error:updateError}=await admin.from("import_jobs").update({status:"staged",finished_at:new Date().toISOString(),report}).eq("id",jobId).eq("company_id",companyId);
    if(updateError) throw updateError;
    return reply(200,{success:true,job_id:jobId,counts:entityCounts,source:report.source,totals:{debit:report.debit_total,credit:report.credit_total},message:report.message});
  } catch(error) {
    const err=error as {message?:string;details?:string;hint?:string;code?:string};
    const detail=[err?.message,err?.details,err?.hint,err?.code].filter(Boolean).join(" | ");
    const message=(phase+": "+(detail||String(error)||"فشل استيراد الملفات.")).slice(0,1800);
    console.error("[manager-local-file-import]",{phase,jobId,error:message});
    if(jobId!==null) {
      await admin.from("manager_import_staging").delete().eq("job_id",jobId).eq("company_id",companyId);
      await admin.from("manager_import_source_files").delete().eq("job_id",jobId).eq("company_id",companyId);
      await admin.from("import_jobs").update({status:"failed",finished_at:new Date().toISOString(),error:message,report:{phase:"failed",error:message}}).eq("id",jobId).eq("company_id",companyId);
    }
    for(const path of uploadedPaths) await admin.storage.from(BUCKET).remove([path]);
    return reply(400,{success:false,error:message});
  }
});