import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PAGE_SIZE = 200;
const MAX_PAGES = 50;
const SOURCE_ORIGIN = "https://cloud.manager.io";
const ENTITY_ENDPOINTS: Record<string,string> = {
  customers: "customer-batch",
  suppliers: "supplier-batch",
  accounts: "balance-sheet-account-batch",
  profit_and_loss_accounts: "profit-and-loss-statement-account-batch",
  bank_accounts: "bank-or-cash-account-batch",
  tax_codes: "tax-code-batch",
  inventory_items: "inventory-item-batch",
  non_inventory_items: "non-inventory-item-batch",
  sales_invoices: "sales-invoice-batch",
  purchase_invoices: "purchase-invoice-batch",
  receipts: "receipt-batch",
  payments: "payment-batch",
};

function reply(status:number,body:Record<string,unknown>){
  return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
}
function sanitizeSource(value:unknown):unknown{
  if(Array.isArray(value))return value.map(sanitizeSource);
  if(value&&typeof value==="object"){
    const result:Record<string,unknown>={};
    for(const [key,item] of Object.entries(value as Record<string,unknown>)){
      if(/password|secret|api.?key|access.?token|refresh.?token/i.test(key))continue;
      result[key]=sanitizeSource(item);
    }
    return result;
  }
  return value;
}
function unwrap(payload:unknown):Array<{key:string,item:Record<string,unknown>}>{
  const rows=Array.isArray(payload)?payload:
    payload&&typeof payload==="object"&&Array.isArray((payload as Record<string,unknown>).items)
      ?(payload as {items:unknown[]}).items:[];
  return rows.map((row)=>{
    const value=row&&typeof row==="object"?row as Record<string,unknown>:{};
    const item=value.item&&typeof value.item==="object"?value.item as Record<string,unknown>:value;
    const key=String(value.key||item.key||item.id||"");
    return {key,item:sanitizeSource(item) as Record<string,unknown>};
  }).filter(row=>row.key.length>0);
}
async function managerGet(endpoint:string,apiKey:string,business?:string,skip=0){
  const url=new URL("/api4/"+endpoint,SOURCE_ORIGIN);
  url.searchParams.set("Key",apiKey);
  if(business)url.searchParams.set("Business",business);
  url.searchParams.set("PageSize",String(PAGE_SIZE));
  if(endpoint.endsWith("-batch")&&endpoint!=="business-batch")url.searchParams.set("Skip",String(skip));
  const response=await fetch(url,{headers:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(25000)});
  const raw=await response.text();
  let payload:unknown;
  try{payload=JSON.parse(raw)}catch{throw new Error("Manager returned a non-JSON response");}
  if(!response.ok){
    const detail=payload&&typeof payload==="object"?String((payload as Record<string,unknown>).message||(payload as Record<string,unknown>).error||""):"";
    if(response.status===401||response.status===403)throw new Error("Manager رفض مفتاح API أو صلاحياته.");
    throw new Error("Manager API error "+response.status+": "+detail.slice(0,300));
  }
  return payload;
}
async function readBatch(entity:string,endpoint:string,key:string,business:string){
  const all:Array<{key:string,item:Record<string,unknown>}>=[];let skip=0;
  for(let page=0;page<MAX_PAGES;page++){
    const rows=unwrap(await managerGet(endpoint,key,business,skip));
    if(!rows.length)break;
    all.push(...rows);skip+=rows.length;
    if(rows.length<PAGE_SIZE)break;
    if(page===MAX_PAGES-1)throw new Error("عدد سجلات "+entity+" تجاوز حد الأمان (10,000 سجل). قسّم الاستيراد على فترات زمنية.");
  }
  return all;
}
Deno.serve(async(request:Request)=>{
  if(request.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(request.method!=="POST")return reply(405,{success:false,error:"Method not allowed"});
  const supabaseUrl=Deno.env.get("SUPABASE_URL")||"";
  const anonKey=Deno.env.get("SUPABASE_ANON_KEY")||"";
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  const auth=request.headers.get("Authorization")||"";
  if(!supabaseUrl||!anonKey||!serviceKey||!auth.startsWith("Bearer "))return reply(401,{success:false,error:"Authentication required"});
  const caller=createClient(supabaseUrl,anonKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:auth}}});
  const admin=createClient(supabaseUrl,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:userData,error:userError}=await caller.auth.getUser();
  if(userError||!userData.user)return reply(401,{success:false,error:"A valid session is required"});
  let body:Record<string,unknown>;
  try{body=await request.json()}catch{return reply(400,{success:false,error:"Invalid JSON request"});}
  const action=String(body.action||"");
  const apiKey=String(body.api_key||"").trim();
  const companyId=Number(body.company_id);
  const business=String(body.business||"").trim();
  if(!["businesses","preview","stage"].includes(action))return reply(400,{success:false,error:"Unsupported import action"});
  if(apiKey.length<8||apiKey.length>200)return reply(400,{success:false,error:"Manager API key is required"});
  if(action!=="businesses"&&(!Number.isInteger(companyId)||companyId<=0||!/^[0-9a-f-]{36}$/i.test(business)))return reply(400,{success:false,error:"Company and Manager business are required"});
  const {data:profile,error:profileError}=await admin.from("profiles").select("id").eq("auth_user_id",userData.user.id).maybeSingle();
  if(profileError||!profile)return reply(403,{success:false,error:"Manager profile not found"});
  if(action==="businesses"){
    // Listing source companies still reveals data tied to the supplied Manager
    // API key, so require an active owner/admin membership before making the
    // outbound request, even though no MSFactory rows are written.
    const {data:memberships,error:membershipError}=await admin.from("memberships").select("role")
      .eq("user_id",profile.id).eq("is_active",true);
    if(membershipError||!memberships?.some((membership)=>["owner","admin"].includes(membership.role))) {
      return reply(403,{success:false,error:"Only a company owner or administrator can access Manager import"});
    }
  } else {
    const {data:membership,error:membershipError}=await admin.from("memberships").select("role")
      .eq("company_id",companyId).eq("user_id",profile.id).eq("is_active",true).maybeSingle();
    if(membershipError||!membership||!["owner","admin"].includes(membership.role))return reply(403,{success:false,error:"Only a company owner or administrator can import Manager data"});
  }
  let jobId:number|null=null;
  try{
    if(action==="businesses"){
      const rows=unwrap(await managerGet("business-batch",apiKey));
      return reply(200,{success:true,businesses:rows.map(row=>({key:row.key,name:String(row.item.name||row.item.businessName||row.key)}))});
    }
    const requested=Array.isArray(body.entities)?body.entities.map(String):Object.keys(ENTITY_ENDPOINTS);
    const entities=[...new Set(requested)].filter(name=>name in ENTITY_ENDPOINTS);
    if(!entities.length)return reply(400,{success:false,error:"Select at least one supported data group"});
    if(action==="stage"){
      const {data:job,error:jobError}=await admin.from("import_jobs").insert({
        company_id:companyId,source:"manager",business_key:business,business_name:String(body.business_name||""),
        status:"running",dry_run:false,started_at:new Date().toISOString(),created_by_id:profile.id,report:{phase:"staging",counts:{}},error:"",
      }).select("id").single();
      if(jobError||!job)throw jobError||new Error("Could not create import job");
      jobId=Number(job.id);
    }
    const counts:Record<string,number>={};const samples:Record<string,unknown[]>={};
    for(const entity of entities){
      const rows=await readBatch(entity,ENTITY_ENDPOINTS[entity],apiKey,business);
      counts[entity]=rows.length;samples[entity]=rows.slice(0,3).map(row=>({key:row.key,item:row.item}));
      if(action==="stage"&&jobId!==null){
        const staged=rows.map(row=>({
          company_id:companyId,job_id:jobId,entity,external_key:row.key,
          label:String(row.item.name||row.item.Name||row.item.reference||row.item.number||row.key).slice(0,240),
          payload:row.item,
        }));
        for(let offset=0;offset<staged.length;offset+=100){
          const {error}=await admin.from("manager_import_staging").upsert(staged.slice(offset,offset+100),{onConflict:"job_id,entity,external_key"});
          if(error)throw error;
        }
      }
    }
    if(action==="stage"&&jobId!==null){
      const report={phase:"staged",message:"تم جلب نسخة المصدر وحفظها للمعاينة فقط. لم يتم ترحيلها إلى أرصدة أو فواتير النظام التشغيلية.",counts,samples};
      const {error}=await admin.from("import_jobs").update({status:"staged",finished_at:new Date().toISOString(),report}).eq("id",jobId).eq("company_id",companyId);
      if(error)throw error;
      return reply(200,{success:true,staged:true,job_id:jobId,counts,message:report.message});
    }
    return reply(200,{success:true,preview:true,counts,samples,message:"هذه معاينة للأعداد والعينات فقط؛ لم يتم حفظ أو ترحيل أي بيانات."});
  }catch(error){
    const rawMessage=error instanceof Error?error.message:"Manager import failed";
    const message=rawMessage.split(apiKey).join("[REDACTED]");
    if(jobId!==null){
      await admin.from("import_jobs").update({status:"failed",finished_at:new Date().toISOString(),error:message,report:{phase:"failed",error:message}}).eq("id",jobId).eq("company_id",companyId);
    }
    return reply(400,{success:false,error:message});
  }
});
