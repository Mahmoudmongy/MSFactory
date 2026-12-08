
const $g=s=>document.querySelector(s),$=s=>(ACT||document).querySelector(s),p2=n=>String(n).padStart(2,"0"),f=n=>{const v=Number(n||0);
 // Screens trim trailing zeros; report screens keep two decimals only when the
 // value actually has a fraction, so whole amounts never show a decimal point.
 if(isReportView())return v.toLocaleString('en-US',Number.isInteger(v)?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2});
 return v.toLocaleString('en-US',{maximumFractionDigits:2});},
// Tiles are ~68px wide on a phone, so a full "1,234,567.89" cannot fit and gets
// clipped. Above 100,000 the exact digits stop being readable at that size, so
// the value is shortened to thousands/millions. Below that the exact figure is
// kept, because a shopkeeper reading "12,500" needs the digits, not "12 ألف".
fshort=n=>{const v=Number(n||0),a=Math.abs(v),sg=v<0?"-":"";
 const cut=(x,d)=>Number(x.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d});
 if(a>=1e9)return sg+cut(a/1e9,2)+" مليار";
 if(a>=1e6)return sg+cut(a/1e6,2)+" مليون";
 if(a>=1e5)return sg+cut(a/1e3,1)+" ألف";
 return f(v);},
qf=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:3}),uid=()=>Date.now()+Math.floor(Math.random()*1e5),pad=n=>String(n).padStart(4,"0"),U=(a,fn)=>a.map(fn).join("");
const isReportView=()=>typeof CUR!=='undefined'&&!!CUR&&(CUR.sid==='rep'||CUR.sid==='fin'||CUR.sid==='st');
const lday=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,td=()=>lday(new Date());
const fts=t=>{const d=new Date(t);let h=d.getHours();const ap=h>=12?"PM":"AM";h=h%12||12;return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()} ${p2(h)}:${p2(d.getMinutes())} ${ap}`},dfm=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"")?s.split("-").reverse().join("/"):(s||""),sd=x=>dfm(x.date||x.d||(x.ts?lday(new Date(x.ts)):""));
/* "This week" is the last seven days ending today, not a Saturday-start week.
   With a Saturday-start week the range collapsed to a single day every
   Saturday, so the week button highlighted "today" and appeared to do nothing. */
function calculateFactoryPeriodRange(k,offset=0,base=new Date()){
 const day=lday(base),steps=Math.max(0,Math.trunc(Number(offset)||0));
 if(k==="d"){const selected=lday(new Date(base.getFullYear(),base.getMonth(),base.getDate()-steps));return [selected,selected];}
 if(k==="w"){
  const end=new Date(base.getFullYear(),base.getMonth(),base.getDate()-steps*7),start=new Date(end);
  start.setDate(start.getDate()-6);
  return [lday(start),lday(end)];
 }
 if(k==="y"){
  const year=base.getFullYear()-steps,start=new Date(year,0,1);
  const end=steps===0?new Date(base.getFullYear(),base.getMonth(),base.getDate()):new Date(year,11,31);
  return [lday(start),lday(end)];
 }
 const first=new Date(base.getFullYear(),base.getMonth()-steps,1),last=steps===0?new Date(base.getFullYear(),base.getMonth(),base.getDate()):new Date(first.getFullYear(),first.getMonth()+1,0);
 return [lday(first),lday(last)];
}
const rng=(k,offset=0)=>calculateFactoryPeriodRange(k,offset);
const FACTORY_PERIOD_CYCLES=new Map();
function factoryCyclePeriod(scope,k){
 const key=String(scope||"shared"),current=FACTORY_PERIOD_CYCLES.get(key);
 const offset=(k==="d"||k==="w"||k==="m"||k==="y")&&current?.kind===k?current.offset+1:0;
 FACTORY_PERIOD_CYCLES.set(key,{kind:k,offset});
 return rng(k,offset);
}
function factoryPeriodOffset(scope,k){
 const current=FACTORY_PERIOD_CYCLES.get(String(scope||"shared"));
 return current?.kind===k?current.offset:0;
}
function factoryResetPeriodCycle(scope){FACTORY_PERIOD_CYCLES.delete(String(scope||"shared"));}
window.factoryPeriodRange=(k,offset=0)=>rng(k,offset);
window.factoryCyclePeriod=factoryCyclePeriod;
window.factoryPeriodOffset=factoryPeriodOffset;
window.factoryResetPeriodCycle=factoryResetPeriodCycle;
const prs=fn=>U([["d","اليوم"],["w","الأسبوع"],["m","الشهر"],["y","السنة"]],x=>'<button class="g" onclick="'+fn+"(\'"+x[0]+"\')"+'">'+x[1]+'</button>');
const GEO0={"القاهرة":["القاهرة الجديدة","مدينة نصر","المعادي","شبرا","مصر الجديدة"],"الجيزة":["الدقي","6 أكتوبر","الشيخ زايد","الهرم","إمبابة"],"الإسكندرية":["المنتزه","سموحة","العجمي","برج العرب"],"الدقهلية":["المنصورة","ميت غمر","السنبلاوين","طلخا"],"الشرقية":["الزقازيق","العاشر من رمضان","بلبيس","فاقوس"],"القليوبية":["بنها","شبرا الخيمة","قليوب","العبور"],"الغربية":["طنطا","المحلة الكبرى","كفر الزيات"],"المنوفية":["شبين الكوم","السادات","منوف"],"البحيرة":["دمنهور","كفر الدوار","رشيد"],"كفر الشيخ":["كفر الشيخ","دسوق"],"دمياط":["دمياط","دمياط الجديدة","رأس البر"],"بورسعيد":["بورسعيد","بورفؤاد"],"الإسماعيلية":["الإسماعيلية","التل الكبير"],"السويس":["السويس"],"الفيوم":["الفيوم","سنورس"],"بني سويف":["بني سويف","الواسطي"],"المنيا":["المنيا","ملوي","مغاغة"],"أسيوط":["أسيوط","ديروط"],"سوهاج":["سوهاج","جرجا"],"قنا":["قنا","نجع حمادي"],"الأقصر":["الأقصر","إسنا"],"أسوان":["أسوان","كوم أمبو"],"البحر الأحمر":["الغردقة","سفاجا"],"الوادي الجديد":["الخارجة","الداخلة"],"مطروح":["مرسى مطروح","العلمين"],"شمال سيناء":["العريش"],"جنوب سيناء":["شرم الشيخ","الطور"]};
const mk=(id,code,name,t,k,cash)=>({id,code,name,t,k:k||"",cash:cash||0,cur:"EGP"});
// Empty state shell only. Operational data is hydrated from Supabase; no demo
// accounts, opening balances, sample items, partners or offline queue are seeded.
let S = {
 name:"MS Factory",logo:"",pct:{w:20,r:40},geo:JSON.parse(JSON.stringify(GEO0)),
 per:{from:td().slice(0,4)+"-01-01",to:td()},hide:[],
 accts:[],wh:[],items:[],partners:[],docs:[],po:[],vch:[],wo:[],
 codes:[],je:[],emp:[],mv:[],L:[],groups:[],units:[]
};
window.__factoryDatabaseFirst=true;
window.__factoryGetState=()=>S;
window.__factoryReplaceArrays=(data)=>{if(!data||typeof data!=="object")return;for(const [k,v] of Object.entries(data)){if(Array.isArray(v))S[k]=v;else if(k==="__meta"&&v&&typeof v==="object"){Object.assign(S,v);S.__hydrated=true;}}
 // A session that predates the master reporting period keeps the date it was
 // already showing, so splitting ``per`` and ``rep`` is not a visible change.
 if(!S.rep&&S.per&&(S.per.from||S.per.to))S.rep={from:S.per.from||"",to:S.per.to||""};
 cachePublicFactoryBranding();
 try{
  const logo=brandLogo();
  const topLogo=document.getElementById("top-brand-logo");
  if(topLogo&&topLogo.getAttribute("src")!==logo)topLogo.src=logo;
  document.querySelectorAll("#sb .br img").forEach(img=>{if(img.getAttribute("src")!==logo)img.src=logo;});
  const topName=document.getElementById("top-brand-name");
  if(topName)topName.textContent=S.name||"MS Factory";
  const topSubtitle=document.getElementById("top-brand-subtitle");
  if(topSubtitle)topSubtitle.textContent=LANGEN?"Factory management":"نظام إدارة المصنع";
  document.title=S.name||"MS Factory";
  syncBrandIcons();
 }catch(brandError){console.warn("Company branding UI sync skipped:",brandError);}
 try{render()}catch(e){}};
const sv=()=>{try{
 if(window.__factoryDatabaseFirstFailed){alert("تعذر الاتصال بقاعدة البيانات. لم يتم تأكيد حفظ العملية؛ أعد الاتصال ثم حاول مرة أخرى.");return Promise.resolve(false);}
 if(window.__factoryDatabaseFirstReady&&typeof window.__factoryPersistState==="function"){
  return Promise.resolve(window.__factoryPersistState(S)).then(result=>result!==false).catch(e=>{console.error("Database save failed:",e);alert(arError(e,"تعذر حفظ التغييرات في قاعدة البيانات"));return false;});
 }
 if(!navigator.onLine){alert("لا يوجد اتصال بالإنترنت. لا يحفظ MSFactory عمليات دون اتصال؛ أعد الاتصال ثم حاول مرة أخرى.");return Promise.resolve(false);}
 alert("البرنامج لسه بيجهز الاتصال بقاعدة البيانات. انتظر لحظات ثم أعد المحاولة.");
 return Promise.resolve(false);
}catch(e){console.error("State save failed:",e);return Promise.resolve(false)}};
const FACTORY_SAVE_LOCKS=new Set();
function lockFactorySave(key){if(FACTORY_SAVE_LOCKS.has(key))return false;FACTORY_SAVE_LOCKS.add(key);return true}
function unlockFactorySave(key){FACTORY_SAVE_LOCKS.delete(key)}
function captureFactoryFormInputs(root=CUR?.el||document){return [...root.querySelectorAll("input,select,textarea")].map(el=>({el,value:el.value,checked:el.checked,afterValue:el.value,afterChecked:el.checked}))}
function markFactoryFormInputs(snapshot){snapshot.forEach(x=>{x.afterValue=x.el.value;x.afterChecked=x.el.checked})}
function restoreFactoryFormInputs(snapshot){snapshot.forEach(x=>{if(!x.el.isConnected)return;if(x.el.value===x.afterValue)x.el.value=x.value;if(x.el.type==="checkbox"&&x.el.checked===x.afterChecked)x.el.checked=x.checked})}
async function persistFactoryMutation(rollback){try{if(await sv()===true)return true;rollback?.();return false}catch(error){console.error("Factory operation rollback:",error);rollback?.();return false}}
function rollbackFactoryRows(ledgerRows=[],moveRows=[]){ledgerRows.forEach(row=>{const index=S.L.indexOf(row);if(index>=0)S.L.splice(index,1)});moveRows.forEach(move=>{const index=S.mv.indexOf(move);if(index<0)return;S.mv.splice(index,1);const item=it_(move.iid);if(item){item.st=item.st||{};item.st[move.v]=(Number(item.st[move.v])||0)-Number(move.q||0);item.val=(Number(item.val)||0)-Number(move.val||0)}})}
const TN={sale:"فاتورة بيع",pur:"فاتورة شراء",sret:"إشعار دائن (مرتجع بيع)",pret:"إشعار مدين (مرتجع شراء)"},PF={sale:"SA",pur:"PU",sret:"SR",pret:"RP"},CT={mfg:"تصنيع",sup:"مشتريات"},TT={A:"الأصول",L:"الالتزامات",Q:"حقوق الملكية",I:"الإيرادات",X:"المصروفات"};
/* Shared HTML escaper for the classic screen scripts. Each of them used to
   carry its own copy, so the assistant screen referenced an `esc` that only
   existed inside this file's scope and threw on render. */
window.esc=window.esc||function(v){return String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))};

/* ===== ledger + stock core ===== */
const ACCOUNT_AR={"Accounts receivable":"العملاء","Accounts payable":"الموردون","Cash & cash equivalents":"النقدية وما في حكمها","Cash and cash equivalents":"النقدية وما في حكمها","Inventory":"المخزون","Inventory - cost":"تكلفة المخزون","Sales":"المبيعات","Cost of sales":"تكلفة المبيعات","Retained earnings":"الأرباح المحتجزة","Owners equity":"حقوق الملكية"},accountLabel=a=>!LANGEN?(ACCOUNT_AR[a?.name]||a?.name||""):(a?.name||"");
const ak=k=>{const a=S.accts.find(x=>x.k==k);if(!a)throw new Error("الحساب المرتبط بالعملية غير موجود في قاعدة البيانات: "+k);return a.id},ac_=id=>S.accts.find(a=>a.id==id)||{},an=id=>accountLabel(ac_(id)),nat=a=>"AX".includes(a.t)?1:-1;
/* Account balances are summed per tree node, so the ledger is grouped by
   account once per render instead of being scanned for every node. A range
   query still walks the (much shorter) per-account bucket. */
let bLedgerSrc=null,bLedgerLen=-1,bLedgerGen=-1,bLedgerIdx=new Map();
function ledgerByAccount(){
 const ledger=S.L||[];
 if(bLedgerSrc===ledger&&bLedgerLen===ledger.length&&bLedgerGen===RENDER_GEN)return bLedgerIdx;
 const idx=new Map();
 for(const l of ledger){
  const key=String(l.a);
  let bucket=idx.get(key);
  if(!bucket){bucket=[];idx.set(key,bucket)}
  bucket.push(l);
 }
 bLedgerSrc=ledger;bLedgerLen=ledger.length;bLedgerGen=RENDER_GEN;bLedgerIdx=idx;
 return idx;
}
const bal=(id,fr,to)=>(ledgerByAccount().get(String(id))||[]).filter(l=>(!fr||l.d>=fr)&&(!to||l.d<=to)).reduce((s,l)=>s+l.dr-l.cr,0)*nat(ac_(id));
window.factoryCashBalanceAt = function(to){
 const accounts=S.accts||[];
 const subtree=(id,seen)=>{
  seen=seen||new Set();
  const key=String(id);
  if(seen.has(key))return 0;
  seen.add(key);
  const own=bal(id,"",to);
  const children=accounts.filter(a=>String(a.parentId||"")===key);
  return own+children.reduce((sum,a)=>sum+subtree(a.id,seen),0);
 };
 const hasCashAncestor=(account)=>{
  let parent=account.parentId;
  const seen=new Set();
  while(parent){
   const node=accounts.find(a=>String(a.id)===String(parent));
   if(!node||seen.has(String(node.id)))return false;
   if(node.cash)return true;
   seen.add(String(node.id));
   parent=node.parentId;
  }
  return false;
 };
 return accounts.filter(a=>a.cash&&!hasCashAncestor(a)).reduce((sum,a)=>sum+subtree(a.id),0);
};
function factoryHasAccountMovement(id,from,to){
 return (ledgerByAccount().get(String(id))||[]).some(l=>
  (!from||l.d>=from)&&(!to||l.d<=to)&&
  (Math.abs(Number(l.dr)||0)>1e-9||Math.abs(Number(l.cr)||0)>1e-9)
 );
}
function factoryStatementAccountVisible(account,balance,from,to){
 return factoryShowZeroAccounts()||Math.abs(Number(balance)||0)>1e-9;
}
const it_=id=>S.items.find(i=>i.id==id);
let stockMoveSrc=null,stockMoveLen=-1,stockMoveGen=-1,stockMoveIdx=new Map();
function stockMovementIndex(){
 if(stockMoveSrc===S.mv&&stockMoveLen===S.mv.length&&stockMoveGen===RENDER_GEN)return stockMoveIdx;
 const index=new Map();
 const itemWarehouse=new Map((S.items||[]).map(item=>[String(item.id),item.wh]));
 for(const m of S.mv||[]){const warehouse=m.wh||itemWarehouse.get(String(m.iid)),key=String(m.iid)+"|"+String(warehouse);let row=index.get(key);if(!row){row={qty:0,value:0};index.set(key,row);}row.qty+=Number(m.q)||0;row.value+=Number(m.val)||0;}
 stockMoveSrc=S.mv;stockMoveLen=S.mv.length;stockMoveGen=RENDER_GEN;stockMoveIdx=index;return index;
}
const tq=i=>Object.values(i.st||{}).reduce((a,b)=>a+(+b||0),0),av=i=>tq(i)>0?i.val/tq(i):i.buy,stockAt=(i,wh)=>stockMovementIndex().get(String(i.id)+"|"+String(wh))?.qty||0,stockValueAt=(i,wh)=>stockMovementIndex().get(String(i.id)+"|"+String(wh))?.value||0,avAt=(i,wh)=>stockAt(i,wh)>0?stockValueAt(i,wh)/stockAt(i,wh):av(i),pn=id=>(S.partners.find(p=>p.id==id)||{}).name||"",whn=id=>whPath(id);
function rev(rid,src){const match=x=>x.rid==rid&&(!src||x.src==src);S.L=S.L.filter(l=>!match(l));S.mv=S.mv.filter(m=>{if(match(m)){const i=it_(m.iid);if(i){i.st[m.v]-=m.q;i.val-=m.val}return false}return true})}
function canonicalItemName(name){const raw=String(name||"").trim(),norm=raw.replace(/[\sـ]/g,"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).toLowerCase();return /^سوستة(?:15)?(?:سم|cm)?$/.test(norm)?"سوستة":raw}
function ensureItem(name,wh,unit,buy){name=canonicalItemName(name);let i=S.items.find(x=>x.name==name&&x.wh==wh)||S.items.find(x=>x.name==name);if(!i){const itemId=uid();i={id:itemId,name,sku:"IT"+itemId.toString(36).toUpperCase(),wh,unit:unit||"قطعة",buy:buy||0,retail:0,wholesale:0,img:"",st:{},val:0};S.items.push(i)}return i}
/* Partner balances are read once per row per render, so the ledger is indexed
   by partner id instead of rescanned: with a few thousand entries the filter
   cost dominated every list screen. The index is rebuilt whenever S.L is
   replaced or grows, which is the only way the ledger changes. */
let RENDER_GEN=0;
let pLedgerSrc=null,pLedgerLen=-1,pLedgerGen=-1,pLedgerIdx=new Map();
function partnerLedgerIndex(){
 const ledger=S.L||[];
 // A render is the only place the index is read in bulk, so rebuilding at the
 // start of each one keeps it correct no matter how the ledger was mutated
 // (push, splice, whole-array replacement).
 if(pLedgerSrc===ledger&&pLedgerLen===ledger.length&&pLedgerGen===RENDER_GEN)return pLedgerIdx;
 const ids=new Set((S.accts||[]).filter(a=>a.k==="ar"||a.k==="ap"||(a.t==="A"&&/accounts receivable|العملاء/i.test(a.name))||(a.t==="L"&&/accounts payable|الموردين/i.test(a.name))).map(a=>a.id));
 const idx=new Map();
 for(const l of ledger){
  if(!ids.has(l.a)||l.pid==null)continue;
  const key=String(l.pid);
  let bucket=idx.get(key);
  if(!bucket){bucket=[];idx.set(key,bucket)}
  bucket.push(l);
 }
 pLedgerSrc=ledger;pLedgerLen=ledger.length;pLedgerGen=RENDER_GEN;pLedgerIdx=idx;
 return idx;
}
const partnerLedger=id=>partnerLedgerIndex().get(String(id))||[];
const pbal=id=>partnerLedger(id).reduce((s,l)=>s+l.dr-l.cr,0);
const btxt=b=>pvh(b);
const vk=(c,z)=>[c,z].filter(Boolean).join(" / ")||"-",lk=(t,fn)=>`<span class="lk" onclick="${fn}">${t}</span>`,img=s=>s?`<img src="${s}" width="38" style="border-radius:4px">`:"";
const colors=()=>[...new Set(S.items.flatMap(i=>Object.keys(i.st).map(k=>k.split(" / ")[0])))].filter(x=>x!="-"),bestV=i=>Object.keys(i.st).sort((a,b)=>i.st[b]-i.st[a])[0]||"-",nd=s=>(s||"").replace(/-/g,"");
const sug=(i,k)=>Math.round((av(i)||i.buy)*(1+(S.pct[k]||0)/100)*100)/100;
const FW=()=>(S.wh.find(w=>/منتج|finished|final/i.test((w.raw?.name||"")+" "+w.name))||S.wh[0]).id,pnm=o=>o.iname||(it_(o.iid)||{}).name||"";
const poCost=o=>{const purchases=S.docs.filter(d=>d.t=="pur"&&String(d.dest)===String(o.id)),purchaseIds=new Set(purchases.map(d=>String(d.id))),purchaseNos=new Set(purchases.map(d=>String(d.no))),returned=S.docs.filter(d=>d.t=="pret"&&(purchaseIds.has(String(d.originalId||""))||(!d.originalId&&purchaseNos.has(String(d.ref||""))))).reduce((sum,d)=>sum+(Number(d.total)||0),0);return (o.matCost||0)+(o.wc||0)+o.x.reduce((a,x)=>a+x.amt,0)+purchases.reduce((sum,d)=>sum+(Number(d.total)||0),0)-returned},poQty=o=>o.subs.reduce((a,s)=>a+s.qty,0);
const CLOUD_SCREEN_PERMISSIONS={statements:"reports",sale:"invoices",sret:"invoices",pur:"invoices",pret:"invoices",rc:"invoices",py:"invoices",bank:"settings",cust:"customers",supp:"suppliers",stock:"inventory",prod:"production",coa:"settings",je:"settings",tl:"reports",emp:"team",rep:"reports",ai:"reports",set:"settings"};
const cloudProfile=()=>window.__factoryAuthProfile||null;
const cloudCan=(key)=>{const p=cloudProfile();if(!p)return null;if(p.is_admin===true)return true;return p.permissions?.[key]===true;};
const can=(p,screenOverride)=>{
 const cp=cloudProfile(),employee=cp?null:S.emp.find(e=>e.id==who);
 const screen=screenOverride||window.__factoryPermissionScreenOverride||tab;
 const screenAccess=cp?.permissions?.screen_access||employee?.screenAccess||null;
 const mode=screenAccess&&typeof screenAccess==="object"?screenAccess[screen]:null;
 const readable=mode==="read"||mode==="write",writable=mode==="write";
 if(cp&&!cp.is_admin){
  if((screen==="je"||screen==="bank")&&(p==="edit"||p==="del")){
   if(screenAccess&&!writable)return false;
   const allowed=cloudCan(screen==="je"?"journal:manage":"bank")===true;
   return allowed&&(p!=="del"||cloudCan("delete")===true);
  }
  const key=CLOUD_SCREEN_PERMISSIONS[screen];
  if(!key||cloudCan(key)!==true)return false;
  if(screenAccess&&!readable)return false;
  if(p==="edit")return screenAccess?writable:cloudCan("edit")===true;
  if(p==="del")return cloudCan("delete")===true&&(screenAccess?writable:cloudCan("edit")===true);
  return key!=="reports";
 }
 if(cp?.is_admin)return true;
 const localPerm=employee?.perm||[];
 if(screenAccess&&typeof screenAccess==="object"){
  if(p==="del")return localPerm.includes("del")&&writable;
  if(p==="edit")return writable;
  return readable;
 }
 if(p==="del")return who=="0"||(localPerm.includes("del")&&localPerm.includes("edit"));
 return who=="0"||localPerm.includes(p);
};
window.factoryCan=can;
window.factoryCanManageItemGroups=()=>cloudProfile()?cloudCan("item:manage")===true:can("edit");
/* ===== user-facing error text =====
   Backend and browser failures arrive in English ("JWT expired",
   "Failed to fetch", "duplicate key value violates unique constraint").
   Showing them raw is useless to an Arabic-speaking shop owner, so every
   such message is mapped to Arabic here. The original text is appended in
   brackets only when nothing matches, so a genuinely new failure is still
   diagnosable instead of being hidden behind a generic apology. */
const AR_ERRORS=[
 [/jwt|token.*expired|session.*(expired|missing|not found)|refresh.?token/i,"انتهت صلاحية الجلسة. سجّل الدخول من جديد."],
 [/invalid.*(login|credentials)|wrong.*password|password.*incorrect/i,"بيانات الدخول غير صحيحة."],
 [/email.*not.*confirmed/i,"لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم أعد المحاولة."],
 [/user.*already.*registered|already.*exists|duplicate key/i,"هذا السجل موجود بالفعل. حدّث الصفحة ثم أعد المحاولة."],
 [/failed to fetch|networkerror|network request failed|err_internet|err_network|load failed/i,"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة."],
 [/timeout|timed out|etimedout/i,"انتهت مدة الاتصال بالخادم. أعد المحاولة."],
 [/permission denied|row-level security|rls|not authorized|insufficient privilege/i,"لا تملك صلاحية تنفيذ هذه العملية."],
 [/violates foreign key|foreign key constraint/i,"لا يمكن تنفيذ العملية لوجود سجلات مرتبطة بهذا العنصر."],
 [/violates not-null|null value in column/i,"هناك حقل مطلوب لم يُدخل. أكمله ثم أعد المحاولة."],
 [/value too long|string_data_right_truncation/i,"النص أطول من المسموح. اختصره ثم أعد المحاولة."],
 [/invalid input syntax|invalid_text_representation|could not parse|invalid date/i,"القيمة المدخلة غير صحيحة. راجع الحقل ثم أعد المحاولة."],
 [/division by zero/i,"لا يمكن القسمة على صفر."],
 [/quota|storage.*full|disk/i,"المساحة المتاحة ممتلئة. احذف بيانات غير لازمة ثم أعد المحاولة."],
 [/too many requests|rate limit/i,"عدد المحاولات كبير. انتظر قليلًا ثم أعد المحاولة."],
 [/aborted|aborterror/i,"تم إلغاء العملية."],
 [/offline/i,"لا يوجد اتصال بالإنترنت."],
];
const arError=(error,fallback)=>{
 let raw="";
 if(typeof error==="string")raw=error;
 else if(error&&typeof error.message==="string")raw=error.message;
 if(!raw&&error&&error.error_description)raw=String(error.error_description);
 raw=raw.trim();
 if(!raw)return fallback||"حدث خطأ غير متوقع. أعد المحاولة.";
 for(const [re,ar] of AR_ERRORS){if(re.test(raw))return ar}
 /* Anything already written in Arabic passes through untouched. */
 if(/[\u0600-\u06FF]/.test(raw))return raw;
 return (fallback?fallback+" ":"")+"("+raw+")";
};
/* ES modules (manager-history, manager-local-import) cannot see a classic
   script's top-level const, so publish it explicitly. */
window.arError=arError;
const canManageManagerImport=()=>{const cp=cloudProfile();if(cp)return cp.is_admin===true||["owner","admin"].includes(String(cp.role||"").toLowerCase());return String(who)==="0";};
/* ===== state + shell ===== */
let SB_LAST="";try{SB_LAST=localStorage.getItem("factory-sidebar-last")||""}catch(e){}
let tab="home",who="0",D,PS,V,J,IM="",idImg="",pe=0,dc="all",hs=[],hi=-1,TL={from:"",to:"",k:"",q:""},SF={wh:"",nm:"",b1:"",b2:"",q1:"",q2:"",grp:""},R={rep:"",from:"",to:"",cat:"all",item:0,acct:0,pt:0,ds:"sale",gb:"الصنف",gc:"",ms:"amt",pa:-1,pc:-1,fields:["التاريخ","رقم الفاتورة","الطرف","الصنف","الكمية","الإجمالي"]};
const APP_ICONS={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 dashboard:'<path d="M4 3v17h17"/><path d="M7.5 17v-4M11.5 17v-7M15.5 17v-3"/><path d="M14 7.5 17.5 4 21 7.5"/><path d="M17.5 4v6"/>',
 bank:'<path d="m3 9 9-6 9 6M4 10h16M5 10v9m4-9v9m6-9v9m4-9v9M3 21h18"/>',
 receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h4"/>',
 payment:'<path d="M4 6h16v13H4zM4 10h16M8 15h4M12 3l-3 3 3 3"/>',
 customer:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
 supplier:'<path d="M3 20V8l9-5 9 5v12zM7 20v-7h10v7M8 9h2m4 0h2"/>',
 sale:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h4"/>',
 return:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',
 purchase:'<path d="M3 4h2l2 12h11l3-8H6M9 20h.01M17 20h.01"/>',
 returnPurchase:'<path d="M15 14 20 9l-5-5M20 9H10a6 6 0 0 0 0 12h2"/>',
 inventory:'<path d="m3 7 9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/>',
 production:'<path d="M12 2v4m0 12v4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8M2 12h4m12 0h4M4.9 19.1l2.8-2.8m8.6-8.6 2.8-2.8"/><circle cx="12" cy="12" r="4"/>',
 coa:'<path d="M12 3v5M12 8H6v5m6-5h6v5M6 13v3m12-3v3M3 16h6v5H3zm12 0h6v5h-6zM9 8h6v5H9z"/>',
 journal:'<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',
 timeline:'<path d="M4 5h16M4 12h16M4 19h16"/><circle cx="8" cy="5" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="19" r="2"/>',
 employee:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 report:'<path d="M4 20V4m0 16h17M8 16v-4m5 4V7m5 9v-7"/>',
 ai:'<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="4"/>',
 company:'<path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h2m2 0h2M9 14h2m2 0h2M10 21v-4h4v4"/>',
 print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/>',
 save:'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
 back:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
 import:'<path d="M12 3v12m-5-5 5 5 5-5M5 20h14"/>',
 margin:'<path d="M4 19V5m0 14h16M7 15l4-4 3 2 5-6"/><circle cx="7" cy="15" r="1"/><circle cx="19" cy="7" r="1"/>',
 warehouse:'<path d="m3 9 9-6 9 6v12H3zM7 21v-8h10v8M8 9h.01M12 9h.01M16 9h.01"/>',
 customize:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
 language:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
 install:'<path d="M12 3v12m-5-5 5 5 5-5M5 20h14"/>',
 settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="m19 13 2 1-2 3-2-1-2 1v2h-4v-2l-2-1-2 1-2-3 2-1v-2l-2-1 2-3 2 1 2-1V5h4v2l2 1 2-1 2 3-2 1z"/>'
};
const APP_ICON_COLORS={
 home:"var(--chart-1)",bank:"var(--chart-2)",receipt:"var(--chart-3)",payment:"var(--chart-3)",
 customer:"var(--chart-2)",supplier:"var(--chart-2)",sale:"var(--chart-1)",return:"var(--chart-4)",
 purchase:"var(--chart-2)",returnPurchase:"var(--chart-4)",inventory:"var(--chart-3)",production:"var(--chart-4)",
 coa:"var(--chart-4)",journal:"var(--chart-4)",timeline:"var(--chart-5)",employee:"var(--chart-3)",
 report:"var(--chart-2)",ai:"var(--chart-4)",settings:"var(--chart-1)",company:"var(--chart-1)",print:"var(--chart-2)",
 import:"var(--chart-3)",margin:"var(--chart-4)",warehouse:"var(--chart-4)",customize:"var(--chart-4)",
 language:"var(--chart-2)",install:"var(--chart-1)",dashboard:"var(--chart-1)",
 save:"var(--chart-2)",back:"var(--chart-5)"
};
const icoColor=k=>APP_ICON_COLORS[k]||"var(--chart-5)";
const ico=k=>'<svg class="nav-ico" data-ico="'+k+'" style="--icon-color:'+icoColor(k)+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(APP_ICONS[k]||APP_ICONS.settings)+'</svg>';
const T=[["home",ico("home"),"الملخص"],["bank",ico("bank"),"الحسابات النقدية والبنوك"],["rc",ico("receipt"),"المقبوضات"],["py",ico("payment"),"المدفوعات"],["cust",ico("customer"),"العملاء"],["supp",ico("supplier"),"الموردون"],["sale",ico("sale"),"فواتير البيع"],["sret",ico("return"),"إشعارات دائنة (مرتجع بيع)"],["pur",ico("purchase"),"فواتير الشراء"],["pret",ico("returnPurchase"),"إشعارات مدينة (مرتجع شراء)"],["stock",ico("inventory"),"أصناف المخزون"],["prod",ico("production"),"أوامر الإنتاج"],["coa",ico("coa"),"شجرة الحسابات"],["je",ico("journal"),"قيود اليومية"],["tl",ico("timeline"),"السجل الزمني"],["emp",ico("employee"),"الموظفون"],["rep",ico("report"),"التقارير"],["statements",ico("report"),"القوائم المالية"],["ai",ico("ai"),"المساعد الذكي"],["set",ico("settings"),"الإعدادات"]];
const N=Object.fromEntries(T.map(t=>[t[0],t[2]])),ph=(t,b)=>`<div class="ph"><h2>${t}</h2><div class="row">${b||""}</div></div>`;
function allowed(){
 const cp=cloudProfile();
 if(cp&&!cp.is_admin){
  const access=cp.permissions?.screen_access;
  return T.filter(t=>{
   if(t[0]==="home"||t[0]==="dash")return true;
   const key=CLOUD_SCREEN_PERMISSIONS[t[0]];
   if(!key||cloudCan(key)!==true)return false;
   if(access&&typeof access==="object")return access[t[0]]==="read"||access[t[0]]==="write";
   return true;
  });
 }
 const e=S.emp.find(x=>x.id==who);
 return T.filter(t=>(t[0]=="home"||t[0]=="dash"||t[0]=="set"||!S.hide.includes(t[0]))&&(!e||t[0]=="home"||t[0]=="dash"||(e.screenAccess&&typeof e.screenAccess==="object"?(e.screenAccess[t[0]]==="read"||e.screenAccess[t[0]]==="write"):(t[0]=="statements"?e.perm.includes("rep"):e.perm.includes(t[0])))));
}
function swho(v){if(cloudProfile()&&!cloudProfile().is_admin)return;who=v;go(allowed()[0][0])}
function pick(inp,cb){const fl=inp.files[0];if(!fl)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),k=Math.min(1,420/im.width);c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);const v=c.toDataURL("image/jpeg",.6);cb(v);const n=inp.nextElementSibling;if(n&&n.tagName=="IMG")n.remove();inp.insertAdjacentHTML("afterend",`<img src="${v}" width="60">`)};im.src=r.result};r.readAsDataURL(fl)}
/* ===== global table tools: search (contains) + sort every header + Excel export + date format ===== */
/* One ordering rule for every sortable table. Dates and amounts are both
   numeric once key() has run, so both read largest-first: the newest date and
   the biggest amount come first, negatives follow the positives, and zero is
   always last so empty rows never break up the figures. Text keeps its
   ascending/descending toggle. */
function factorySortValues(x,y,dir){
 if(typeof x==="number"&&typeof y==="number"){
  const zx=x===0,zy=y===0;
  if(zx!==zy)return zx?1:-1;
  return y-x;
 }
 return String(x).localeCompare(String(y),"ar")*dir;
}
/* Cells carry either a day-first formatted date or the ISO value in data-v.
   Both must become one sortable number, otherwise every row collapses to the
   year and sorting by date silently does nothing. */
const key=c=>{
 const x=(c.dataset.v||c.textContent).trim();
 const dmy=x.match(/^(\d\d)[/-](\d\d)[/-](\d{4})(?: (\d\d):(\d\d) (AM|PM))?$/);
 if(dmy)return +`${dmy[3]}${dmy[2]}${dmy[1]}${p2((+(dmy[4]||0))%12+(dmy[6]=="PM"?12:0))}${dmy[5]||"00"}`;
 const iso=x.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?$/);
 if(iso)return +`${iso[1]}${iso[2]}${iso[3]}${iso[4]||"00"}${iso[5]||"00"}`;
 const n=parseFloat(x.replace(/,/g,""));
 return isNaN(n)?x:n;
};
/* Phone layout turns a table row into a card, so each cell needs its column
   name. Labels come from the real <thead>; a table without one keeps scrolling. */
/* Many screens emit a bare <tr><th>…</th></tr> header. Give it real thead/tbody
   elements so the header can stay pinned and the phone card layout can find the
   column names it prints next to each value. */
// Forms used to stack one field per line, so a short date or amount wasted a
// whole row and the document grew far taller and wider than its content. This
// groups each loose label/field run into label+field pairs laid out in a grid,
// and records how much room each field needs so short fields share a row.
function compactFormFields(root){
 if(!root)return;
 const LONG_HINT=/(اسم|بيان|ملاحظ|عنوان|بحث|وصف|شرح|طرف|name|notes?|desc|address|search|title|ref)/i;
 const spanFor=(field,label)=>{
  const type=(field.getAttribute("type")||"").toLowerCase();
  if(field.tagName==="TEXTAREA")return "full";
  if(type==="date"||type==="number"||type==="time")return "1";
  if(LONG_HINT.test(label||"")||LONG_HINT.test(field.getAttribute("placeholder")||""))return "full";
  const options=field.tagName==="SELECT"?[...field.options].map(o=>o.textContent.trim().length):[];
  const longest=Math.max((field.getAttribute("placeholder")||"").length,(field.value||"").length,...options,0);
  if(longest>34)return "full";
  if(longest>18)return "2";
  return "1";
 };
 const pages=[...root.querySelectorAll(".fpage, dialog.ms-dialog")];
 if(root.matches&&root.matches(".fpage, dialog.ms-dialog"))pages.unshift(root);
 pages.forEach(page=>{
  if(page.dataset.compact==="1")return;
  page.dataset.compact="1";
  const isField=el=>el.matches("input,select,textarea")&&!["checkbox","radio","hidden","file","submit","button","image","range"].includes((el.getAttribute("type")||"").toLowerCase());
  const consumed=new Set();
  let run=[],grid=null;
  const flush=()=>{run=[];grid=null};
  const ensureGrid=(anchorNode)=>{
   if(grid)return grid;
   grid=document.createElement("div");
   grid.className="field-grid";
   // The grid takes the place of the first field it absorbs. That field is still
   // attached at this point, so it is a valid anchor; using the already-moved
   // pair instead made insertBefore() append, which pushed whole field groups
   // (the item picker, the invoice note) below the save buttons.
   if(anchorNode&&anchorNode.parentElement===page)page.insertBefore(grid,anchorNode);
   else page.appendChild(grid);
   return grid;
  };
  const pushPair=(label,field)=>{
   const g=ensureGrid(label||field);
   const pair=document.createElement("div");
   pair.className="field-pair";
   if(label)pair.appendChild(label);
   pair.appendChild(field);
   consumed.add(field);
   if(label)consumed.add(label);
   const span=spanFor(field,label?label.textContent:"");
   if(span!=="1")pair.dataset.span=span;
   g.appendChild(pair);
   run.push(pair);
  };
  [...page.children].forEach(node=>{
   if(consumed.has(node))return;
   if(node.classList.contains("field-grid")){flush();return}
   if(node.classList.contains("row")){flush();return}
   if(node.tagName==="LABEL"){
    const next=node.nextElementSibling;
    if(next&&isField(next)){pushPair(node,next);return}
    flush();return;
   }
   if(isField(node)){pushPair(null,node);return}
   flush();
  });
 });
}

/* A native date box is drawn by the browser, which uses the phone's locale:
   an American phone shows 03/07/2026 for 7 March. The app must read dd/mm/yyyy
   everywhere, so each box keeps its native picker but its text is replaced by a
   formatted layer while the real input stays transparent on top. */
function enh(){return factoryEnh();}

async function saveFile(name,data){const dl=window.claude&&claude.use?await claude.use("downloads"):null;if(dl){await dl.save({filename:name,data});return}const blob=data instanceof Blob?data:new Blob([data],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),el=document.createElement("a");el.href=url;el.download=name;document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function exportCurrencyCell(value){
 const text=String(value||"").replace(/\s+/g," ").trim(),m=text.match(/\s+(ج\.?\s*م|EGP|USD|EUR|دولار|ريال)\s*$/i);

 if(m){const amount=text.slice(0,m.index).replace(/,/g,"").replace(/[−–]/g,"-").trim();if(/^-?\d+(?:\.\d+)?$/.test(amount))return {value:amount,currency:m[1]};}
 const numeric=text.replace(/,/g,"");if(/^-?\d+(?:\.\d+)?$/.test(numeric))return {value:numeric,currency:""};
 return {value:text,currency:""};
}
function csvRowsForTable(table,rows){
 const headers=[...table.querySelector("tr").children].map(cell=>cell.textContent.trim()),visible=rows.filter(row=>!row.hidden&&row.style.display!=="none");
 const split=headers.map((_,i)=>visible.some(row=>exportCurrencyCell(row.children[i]?.textContent).currency));
 const outHead=headers.flatMap((header,i)=>split[i]?[header+" (قيمة)","العملة"]:[header]);
 const data=visible.map(row=>headers.flatMap((_,i)=>{const cell=exportCurrencyCell(row.children[i]?.textContent);return split[i]?[cell.value,cell.currency]:[cell.value]}));
 return [outHead,...data];
}
function csvEscapeCell(value){return '"'+String(value??"").replace(/"/g,'""')+'"';}
async function xl(table,rows,fixedRows=[]){
 const data=csvRowsForTable(table,rows);
 if(fixedRows.length){
  const headers=[...table.querySelector("tr").children];
  const visibleRows=rows.filter(row=>!row.hidden&&getComputedStyle(row).display!=="none");
  const split=headers.map((_,i)=>visibleRows.some(row=>exportCurrencyCell(row.children[i]?.textContent).currency));
  const summaryRow=row=>headers.flatMap((_,i)=>{
   if(i===0)return [row.cells[0]?.textContent||""];
   if(i===6){const cell=exportCurrencyCell(row.cells[1]?.textContent||"");return split[i]?[cell.value,cell.currency]:[cell.value];}
   return split[i]?["",""]:[ "" ];
  });
  const opening=fixedRows.find(row=>row.classList.contains("factory-statement-opening"));
  const closing=fixedRows.find(row=>row.classList.contains("factory-statement-closing"));
  if(opening)data.push(summaryRow(opening));
  if(closing)data.push(summaryRow(closing));
 }
 const csv=data.map(row=>row.map(csvEscapeCell).join(",")).join("\n");
 try{await saveFile((N[tab]||"export")+".csv","\uFEFF"+csv);toast("تم التصدير — المبلغ والعملة في خليتين منفصلتين")}catch(e){toast("تم إلغاء التصدير")}
}
async function xlMany(entries,filename){
 const output=[];
 for(const entry of entries){
  const table=entry.table,body=[...table.querySelectorAll("tbody tr")],rows=body.length?body:[...table.querySelectorAll("tr")].slice(1);
  const visible=rows.filter(row=>!row.hidden&&row.style.display!=="none");
  if(!visible.length)continue;
  output.push([entry.title||"قائمة"],...csvRowsForTable(table,visible),[]);
 }
 if(!output.length){toast("لا توجد بيانات لتصديرها");return;}
 const csv=output.map(row=>row.map(csvEscapeCell).join(",")).join("\n");
 try{await saveFile(filename||"financial_statements.csv","\uFEFF"+csv);toast("تم تصدير القائمتين الماليتين في ملف واحد")}catch(e){toast("تم إلغاء التصدير")}
}
async function factoryExportCurrentScreenExcel(){
 const root=ACT||document,table=[...root.querySelectorAll("table.l")].find(node=>!node.closest("#pr"));
 if(!table){toast("لا يوجد جدول لتصديره");return;}
 const bodyRows=[...table.querySelectorAll("tbody tr")],rows=bodyRows.length?bodyRows:[...table.querySelectorAll("tr")].slice(1);
 if(!rows.length){toast("لا توجد صفوف لتصديرها");return;}await xl(table,rows);
}
/* ===== barcode ===== */
const PT="212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112".split(",");
function bc(t){t=String(t??"");if(!t||Array.from(t).some(ch=>ch.length!==1||ch.charCodeAt(0)<32||ch.charCodeAt(0)>126))return '<span class="mu">كود غير صالح للباركود</span>';const c=[104];for(let i=0;i<t.length;i++)c.push(t.charCodeAt(i)-32);let s=104;for(let i=1;i<c.length;i++)s+=c[i]*i;c.push(s%103,106);let x=10,r="";c.forEach(v=>{const p=PT[v];for(let i=0;i<p.length;i++){const w=+p[i];if(i%2==0)r+=`<rect x="${x}" y="0" width="${w}" height="50"/>`;x+=w}});x+=10;return `<svg viewBox="0 0 ${x} 50" preserveAspectRatio="none">${r}</svg>`}
let LB=[];function labels(l){LB=l;sh(`<h3>طباعة باركود</h3><div class="row"><div><label>عدد النسخ لكل ملصق</label><input id="cp" type="number" min="1" value="1" oninput="drawLb()"></div><div><label>مقاس الملصق (إعداد الطابعة)</label><select id="lsz" onchange="lsz()"><option value="50x30">50×30 مم</option><option value="40x25">40×25 مم</option><option value="60x40">60×40 مم</option><option value="80x50">80×50 مم</option></select></div></div><div id="pr"></div><div class="row fpage-actions"><button onclick="print()">🖨️ طباعة</button>${bk}</div>`);lsz();drawLb()}
function lsz(){const[w,h]=$("#lsz").value.split("x");$g("#pgst").textContent=`@media print{@page{size:${w}mm ${h}mm;margin:1mm}.lbls{display:block}.lb{width:${w-2}mm;height:${h-2}mm;page-break-after:always;border:0}}`}
function drawLb(){const n=Math.max(1,+$("#cp").value||1);let h="";LB.forEach(l=>{for(let i=0;i<n;i++)h+=`<div class="lb"><b>${l.t}</b><div>${l.s||""}</div>${bc(l.c)}<code>${l.c}</code></div>`});$("#pr").innerHTML=`<div class="lbls">${h}</div>`}

/* ===== Summary ===== */
function factoryStatementPreferenceKey(){
 let scope=window.__factoryPreferenceScope||{};
 if(!scope.userId||!scope.companyId){try{scope=JSON.parse(sessionStorage.getItem('msfactory.preference-scope')||'{}')}catch(_){}}
 const company=scope.companyId||localStorage.getItem('msfactory.active-company')||'unknown-company';
 const profile=scope.profileId||scope.userId||'unknown-user';
 return 'msfactory:statement-ui:'+String(company)+':'+String(profile);
}
function factoryReadStatementPreferences(){
 try{return Object.assign({showZero:false,details:{}},JSON.parse(localStorage.getItem(factoryStatementPreferenceKey())||'{}'))}
 catch(_){return {showZero:false,details:{}}}
}
function factoryWriteStatementPreferences(value){
 try{localStorage.setItem(factoryStatementPreferenceKey(),JSON.stringify(value))}catch(_){}
}
function factoryShowZeroAccounts(){return factoryReadStatementPreferences().showZero===true}
function factorySetShowZeroAccounts(value){
 const preferences=factoryReadStatementPreferences();preferences.showZero=!!value;
 factoryWriteStatementPreferences(preferences);render();
}
function factorySummaryDetailOpen(title){
 const preferences=factoryReadStatementPreferences(),key=encodeURIComponent(String(title||''));
 return preferences.details[key]===true;
}
function factoryPersistSummaryDetail(element){
 const key=element?.dataset?.summaryKey;if(!key)return;
 const preferences=factoryReadStatementPreferences();preferences.details=preferences.details||{};
 preferences.details[key]=!!element.open;factoryWriteStatementPreferences(preferences);
}
const card=(t,tot,rows)=>`<div class="sc"><div class="row sp sh"><b>${t}</b><b>${f(tot)} ج.م</b></div>${rows?`<details class="summary-details" data-summary-key="${encodeURIComponent(String(t||''))}" ${factorySummaryDetailOpen(t)?'open':''} ontoggle="factoryPersistSummaryDetail(this)"><summary>عرض التفاصيل</summary><div style="padding:6px 0">${rows}</div></details>`:""}</div>`,lr=(n,v,fn)=>`<div class="row sp lr"><span>${n}</span>${fn?lk(f(v),fn):`<span>${f(v)}</span>`}</div>`;
function isHtml(fr,to){const B=a=>bal(a.id,fr,to),I_=S.accts.filter(a=>a.t=="I"&&factoryStatementAccountVisible(a,B(a),fr,to)),X_=S.accts.filter(a=>a.t=="X"&&factoryStatementAccountVisible(a,B(a),fr,to)),row=a=>lr(accountLabel(a),B(a),`drillAcct(${a.id},'${fr}','${to}')`),iT=I_.reduce((s,a)=>s+B(a),0),xT=X_.reduce((s,a)=>s+B(a),0);
 return `<h4 class="mu">قائمة الدخل — للفترة من ${fr?dfm(fr):"البداية"} إلى ${dfm(to)}</h4>`+card("الدخل",iT,U(I_,row))+card("يخصم المصروفات",xT,U(X_,row))+card("صافي الربح (الخسارة)",iT-xT,"")}
let HOME_PERIOD_OVERRIDE=null;
function hpr(k){const [from,to]=factoryCyclePeriod("home",k);HOME_PERIOD_OVERRIDE={from,to};render()}
// The period panel always starts collapsed. Persisting "open" meant a reload
// could show a panel the user never opened in that session.
let HOME_PERIOD_OPEN=false,HOME_PERIOD_PENDING=null;
function toggleHomePeriod(btn){
 const card=btn?.closest(".home-period-card"),panel=card?.querySelector(".home-period-fields");
 if(!card||!panel)return;
 HOME_PERIOD_OPEN=!HOME_PERIOD_OPEN;
 card.classList.toggle("is-open",HOME_PERIOD_OPEN);
 panel.hidden=!HOME_PERIOD_OPEN;
 btn.setAttribute("aria-expanded",String(HOME_PERIOD_OPEN));
 btn.textContent=HOME_PERIOD_OPEN?"إخفاء الفترة":"تحديد الفترة";
}
function closeHomePeriod(card){
 HOME_PERIOD_OPEN=false;
 card.classList.remove("is-open");
 const panel=card.querySelector(".home-period-fields"),btn=card.querySelector(".home-period-toggle");
 if(panel)panel.hidden=true;
 if(btn){btn.setAttribute("aria-expanded","false");btn.textContent="تحديد الفترة";}
}
// Same contract as every other filter bar: one tap returns the screen to its
// unfiltered state. "Unfiltered" means the master reporting period the
// statements screen owns, never a blank box: clearing drops every temporary
// filter and leaves the app on that date.
function factoryBooksStart(){return factoryReportingPeriod().from||td().slice(0,4)+"-01-01";}
/* The master reporting period. It belongs to the statements screen and to the
   user: no filter, preset or clear action anywhere else may move it. Only
   updateStatements() and the settings bootstrap write it. */
function factoryReportingPeriod(){
 const rep=(typeof S!=="undefined"&&S&&S.rep)||{};
 const from=Object.prototype.hasOwnProperty.call(rep,"from")?String(rep.from??""):td().slice(0,4)+"-01-01";
 const to=Object.prototype.hasOwnProperty.call(rep,"to")?String(rep.to??""):td();
 return {from,to};
}
function factoryResetAllPeriodOverrides(){
 for(const key of Object.keys(FL||{})){
  FL[key]=FL[key]||{};
  delete FL[key].from;delete FL[key].to;delete FL[key]._quickPeriod;
  factoryResetPeriodCycle("filter:"+key);
 }
 if(typeof FILTER_DATE_PENDING!=="undefined")FILTER_DATE_PENDING=Object.create(null);
 const period=factoryReportingPeriod();
 TL={...TL,from:period.from,to:period.to};R={...R,from:period.from,to:period.to};
 factoryResetPeriodCycle("timeline");factoryResetPeriodCycle("reports");
 HOME_PERIOD_OVERRIDE=null;HOME_PERIOD_PENDING=null;factoryResetPeriodCycle("home");
 if(typeof window.factoryResetDashboardPeriod==="function")window.factoryResetDashboardPeriod();
 if(typeof window.factoryResetAuditPeriod==="function")window.factoryResetAuditPeriod();
}
function clearHomeFilters(){
 factoryResetPeriodCycle("home");HOME_PERIOD_OVERRIDE=null;HOME_PERIOD_PENDING=null;HOME_PERIOD_OPEN=false;
 render();
}
function stageHomePeriod(el){if(!HOME_PERIOD_PENDING)HOME_PERIOD_PENDING={};HOME_PERIOD_PENDING[el.dataset.homePeriodField]=el.value;}
function commitHomePeriod(card){
 // The button must always respond: a user who opens the panel and taps apply
 // without touching the dates still expects the panel to close and the figures
 // to stay. Bailing out silently here made the button look broken.
 const base=HOME_PERIOD_OVERRIDE||factoryReportingPeriod();
 const from=card?.querySelector('[data-home-period-field="from"]')?.value??HOME_PERIOD_PENDING?.from??base.from;
 const to=card?.querySelector('[data-home-period-field="to"]')?.value??HOME_PERIOD_PENDING?.to??base.to;
 if(from&&to&&from>to){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية");return;}
 factoryResetPeriodCycle("home");
 HOME_PERIOD_OVERRIDE={from,to};HOME_PERIOD_PENDING=null;
 // Applying ends the edit, so the panel folds away and the figures get their
 // space back — the same behaviour as the dashboard's apply button.
 closeHomePeriod(card);
 render();
}
document.addEventListener("input",event=>{const el=event.target;if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field"))stageHomePeriod(el);});
document.addEventListener("change",event=>{const el=event.target;if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field"))stageHomePeriod(el);});
document.addEventListener("keydown",event=>{
 if(event.key!=="Enter")return;const el=event.target;
 if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field")){event.preventDefault();commitHomePeriod(el.closest(".home-period-card"));}
});
function vHome(){return factoryRenderHomeScreen();}
/* ledger drill-down with view / edit per row */
const rb=l=>l.rid?`<button class="g" onclick="openRef('${l.src}',${l.rid})">عرض</button> ${can("edit")&&l.src!="wo"?`<button class="g" onclick="editRef('${l.src}',${l.rid})">تعديل</button>`:""}`:"";
const srtDate=x=>String(x.d||(x.ts?lday(new Date(x.ts)):"")),srtTs=x=>Number(x.ts||0);
/* Oldest first: only for a running balance, which is meaningless reversed. */
const srtAsc=a=>[...a].sort((x,y)=>{const p=srtDate(x),q=srtDate(y);return p<q?-1:p>q?1:srtTs(x)-srtTs(y)});
/* Newest first: the order every list shows. */
const srt=a=>srtAsc(a).reverse();
/* ===== view / edit / delete of any record ===== */
function openRef(src,id){if(src=="doc")inv(id);else if(src=="po")poView(id);else refView(id,src)}
function viewStockMovement(id){
 const movement=(S.mv||[]).find(row=>String(row.id)===String(id)||String(row.cloudId)===String(id));
 if(!movement){toast("حركة المخزون غير موجودة أو لم تعد محملة");return}
 const item=it_(movement.iid),escapeHtml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const field=(label,value)=>'<div class="factory-stock-movement-detail-row"><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(value==null||value===""?"—":value)+'</dd></div>';
 const kindLabels={receipt:"وارد",issue:"صرف",transfer_out:"تحويل صادر",transfer_in:"تحويل وارد",adjustment_in:"تسوية زيادة",adjustment_out:"تسوية نقص"};
 const sourceLabels={invoice:"فاتورة",work_order:"أمر إنتاج",production_receipt:"استلام إنتاج",damage:"هالك مخزون",manual:"حركة يدوية",manager_import:"استيراد Manager.io"};
 const variant=movement.v&&movement.v!=="-"?movement.v:"—";
 const date=movement.ts?fts(movement.ts):dfm(movement.d);
 const status=movement.reversedByMovementId?"تم عكس الحركة":movement.reversesMovementId?"حركة عكسية":"—";
 sh('<div class="ph"><h3>تفاصيل حركة المخزون</h3><div class="row">'+bk+'</div></div><div class="card"><dl class="factory-stock-movement-detail">'+
  field("التاريخ",date)+field("الصنف",item?.name||"—")+field("اللون / المقاس",variant)+
  field("المخزن",movement.wh?whn(movement.wh):"—")+field("نوع الحركة",kindLabels[movement.kind]||movement.kind||"—")+
  field("الكمية",qf(movement.q))+field("تكلفة الوحدة",f(movement.unitCost))+field("إجمالي القيمة",f(movement.val))+
  field("المرجع",movement.ref)+field("المصدر",sourceLabels[movement.sourceType]||movement.sourceType)+
  field("رقم المصدر",movement.sourceId)+field("ملاحظات",movement.notes)+field("حالة العكس",status)+
  '</dl><p class="mu">الحركة محفوظة كسجل مخزون غير قابل للحذف المباشر. عند الحاجة إلى تصحيحها، أنشئ حركة تصحيحية مستقلة من شاشة المخزون.</p></div>');
}
window.viewStockMovement=viewStockMovement;
function factoryPermissionScreenForSource(src,id){
 const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>String(x.id)===String(id));
 if(src==="doc")return row?.t||"sale";
 if(src==="vch")return row?.dir==="in"?"rc":"py";
 if(src==="po")return "prod";
 if(src==="je")return row?.is_cash_only===true||row?.source_type==="cash_transfer"?"bank":"je";
 if(src==="wo"||src==="mv")return "stock";
 if(src==="manager_import")return "je";
 return tab;
}
window.factoryPermissionScreenForSource=factoryPermissionScreenForSource;
function editRef(src,id,screenOverride){
 const record=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>String(x.id)===String(id));
 if(src==="je"&&record&&!record.manager_read_only&&(record.source_type!=="manual"||Number(record.sourceId||record.source_id||0)!==0||record.is_cash_only||record.reversed_by_entry_id||record.reverses_entry_id)){toast(record.is_cash_only?"التحويل البنكي لا يُعدّل كقيد يدوي؛ استخدم التراجع ثم سجّل التحويل الصحيح.":"القيد مرتبط بحركة مصدرية أو تم عكسه؛ صحّح المستند الأصلي بدل تعديل القيد مباشرة.");return;}
 const targetScreen=screenOverride||factoryPermissionScreenForSource(src,id);
 if(!can("edit",targetScreen))return;
 window.__factoryPermissionScreenOverride=targetScreen;
 if(src=="doc")editDoc(id);else if(src=="vch")editV(id);else if(src=="po")editPO(id);else if(src=="je"||src=="manager_import")editJ(id)
}
// Ledger rows carry (src, rid), and the same numeric id exists in several
// namespaces, so filtering on rid alone mixed a document with an unrelated
// voucher that happened to share the id. Match both when the caller knows the
// source, and fall back to the id only for legacy callers that do not.
function refView(id,src){
 const key=String(id);
 let rows=[];
 if(src==="vch")rows=voucherLedgerRows(id);
 else if(src==="payment"){
  const voucher=S.vch.find(v=>String(v.jeId)===key||String(v.id)===key);
  rows=voucher?voucherLedgerRows(voucher.id):(S.L||[]).filter(l=>String(l.rid)===key&&l.src==="payment");
 }else{
  rows=(S.L||[]).filter(l=>String(l.rid)===key&&(!src||l.src===src));
  if(!rows.length&&(src==="je"||src==="manager_import")){
   const entry=(S.je||[]).find(j=>String(j.id)===key);
   const entrySource=entry?.src||(entry?.manager_read_only?"manager_import":"");
   if(entrySource)rows=(S.L||[]).filter(l=>String(l.rid)===key&&l.src===entrySource);
  }
 }
 const detail=rows.length?lgTbl(srt(rows),1):'<div class="card mu">لا توجد سطور دفتر أستاذ مرتبطة بهذه الحركة. قد تكون الحركة تاريخية أو غير مرحّلة إلى دفتر الأستاذ.</div>';
 const record=(src==="vch"?(S.vch||[]):(src==="je"||src==="manager_import"?(S.je||[]):[])).find(item=>String(item.id)===key);
 const recordScreen=src==="je"&&record?.is_cash_only?"bank":src==="je"?"je":src==="vch"?(record?.dir==="in"?"rc":"py"):null;
 const editableRecord=record&&!record.manager_read_only&&((src==="vch")||(src==="je"&&record.source_type==="manual"&&!Number(record.sourceId||record.source_id||0)&&!record.is_cash_only&&!record.reversed_by_entry_id&&!record.reverses_entry_id));
 const showEdit=record&&can("edit",recordScreen)&&(src==="vch"||src==="je");
 const editReason=record?.is_cash_only?"التحويل البنكي يُصحّح بالتراجع وتسجيل تحويل بديل":record?.manager_read_only?"الحركة مستوردة ومحفوظة":record?.source_type==="reversal"?"القيد العكسي غير قابل للتعديل":record?.reversed_by_entry_id?"تم عكس القيد ولا يمكن تعديله":(record?.sourceId||record?.source_id)?"القيد مرتبط بحركة مصدرية ولا يعدل مباشرة":"هذا النوع من القيود لا يعدل مباشرة";
 const editButton=showEdit?(editableRecord?`<button type="button" class="g factory-icon-action" onclick="editRef('${src}',${JSON.stringify(key)})" title="تعديل الحركة">${ico("edit")}<span>تعديل</span></button>`:`<button type="button" class="g factory-icon-action" disabled title="${esc(editReason)}" aria-label="التعديل غير متاح">${ico("edit")}<span>غير متاح</span></button>`):"";
 sh(`<div class="ph"><h3>تفاصيل الحركة</h3><div class="row">${editButton}${bk}</div></div>${detail}`);
}
// A voucher posts a journal entry, and the ledger rows carry that entry's id and
// src="payment". Matching on the voucher id alone finds nothing, which left the
// detail screen showing a bare table header.
function voucherLedgerRows(id){
 const v=S.vch.find(x=>String(x.id)===String(id));
 const rows=(S.L||[]).filter(l=>l&&String(l.rid)===String(id));
 if(!v)return rows;
 const byEntry=(S.L||[]).filter(l=>l&&v.jeId!=null&&String(l.rid)===String(v.jeId)&&(l.src==="payment"||(v.manager_read_only&&l.src==="manager_import")));
 if(byEntry.length)return byEntry;
 // Imported vouchers predate the journal link; fall back to the reference.
 return (S.L||[]).filter(l=>l&&(l.src==="payment"||(v.manager_read_only&&l.src==="manager_import"))&&l.ref&&v.no&&l.ref===v.no);
}
function delRef(src,id,screenOverride){const previousScreen=window.__factoryPermissionScreenOverride||null;const targetScreen=screenOverride||factoryPermissionScreenForSource(src,id);if(!can("del",targetScreen))return;window.__factoryPermissionScreenOverride=targetScreen;const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>x.id==id);if(src==="je"&&row&&!row.manager_read_only&&(row.source_type!=="manual"||Number(row.sourceId||row.source_id||0)!==0||row.reverses_entry_id||row.reversed_by_entry_id)){window.__factoryPermissionScreenOverride=previousScreen;toast("القيد مرتبط بحركة مصدرية أو تم عكسه؛ لا يمكن عكسه من شاشة اليومية.");return}if(row?.manager_read_only){window.__factoryPermissionScreenOverride=previousScreen;toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن حذفها من البرنامج");return}
 if(src==="doc"&&row&&["sale","pur","sret","pret"].includes(String(row.kind||row.t||""))&&String(row.status??row.st).toLowerCase().match(/^(draft|0)$/)){sh(`<h3>تأكيد حذف المسودة</h3><p>سيتم حذف مسودة الفاتورة غير المرحلة فقط. لن يتم حذف أي فاتورة مرحّلة أو أثر محاسبي محفوظ.</p><div class="row fpage-actions"><button class="rd" onclick="delGo('${src}',${id})">نعم، احذف المسودة</button>${bk}</div>`);return}
 if(src==="doc"&&row&&["sales_return","purchase_return","sret","pret"].includes(String(row.kind||row.t||""))){window.__factoryPermissionScreenOverride=previousScreen;toast("لا يمكن عكس مرتجع مُصدَر؛ يجب إنشاء مستند تصحيح عكسي.");return}
 if(src==="po"&&row&&Number(row.st)===0){sh(`<h3>تأكيد إلغاء أمر الإنتاج</h3><p>سيتم إلغاء أمر الإنتاج غير المنفذ مع الاحتفاظ بسجل التدقيق.</p><div class="row fpage-actions"><button class="rd" onclick="delGo('${src}',${id})">إلغاء المسودة</button>${bk}</div>`);return}
 sh(`<h3>تأكيد التراجع</h3><p>سيتم إنشاء حركة عكسية لإلغاء الأثر المحاسبي والمخزني للحركة الأصلية. سيظل المستند الأصلي وسجل التدقيق محفوظين.</p><div class="row fpage-actions"><button class="rd" onclick="delGo('${src}',${id})">تأكيد التراجع</button>${bk}</div>`)}
function delGo(src,id){if(!can("del"))return;const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>x.id==id);if(row?.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن حذفها من البرنامج");return}rev(id,src);if(src=="doc")S.docs=S.docs.filter(x=>x.id!=id);else if(src=="vch")S.vch=S.vch.filter(x=>x.id!=id);else if(src=="po")S.po=S.po.filter(x=>x.id!=id);else if(src=="je")S.je=S.je.filter(x=>x.id!=id);else if(src=="wo"){const w=S.wo.find(x=>x.id==id);if(w&&w.po){const o=S.po.find(x=>x.id==w.po);if(o)o.wc-=w.c}S.wo=S.wo.filter(x=>x.id!=id)}sv();toast("تم الحذف");cl()}
function tpr(k){[TL.from,TL.to]=factoryCyclePeriod("timeline",k);render()}
function setTimelinePeriod(period){[TL.from,TL.to]=factoryCyclePeriod("timeline",period);render();}
function vTl(){return factoryRenderTimelineScreen();}

function vJe(){return factoryRenderJournalScreen();}

function jForm(pre){pre=pre||{};J={lines:pre.lines||[],edit:pre.id||0};sh(`<h3>قيد يومية ${pre.id?"— تعديل":""}</h3><div class="row"><input id="jd" type="date" value="${pre.date||''}"><input id="j0" placeholder="بيان القيد: تسوية مخزون" value="${pre.desc||""}"></div><div class="row"><select id="j1">${U(S.accts,a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="j4" placeholder="بيان السطر"><input id="j2" type="number" placeholder="مدين: 1000"><input id="j3" type="number" placeholder="دائن: 1000"><button onclick="jAdd()">+</button></div><div id="jl"></div><div class="row fpage-actions"><button onclick="saveJ()">حفظ</button>${bk}</div>`);jDraw()}
const jt=k=>J.lines.reduce((a,l)=>a+l[k],0);
function jAdd(){const dr=+$("#j2").value||0,cr=+$("#j3").value||0;if(!dr&&!cr)return;J.lines.push({a:+$("#j1").value,dr,cr,desc:$("#j4").value.trim()});$("#j2").value=$("#j3").value=$("#j4").value="";jDraw()}
function jDraw(){$("#jl").innerHTML=`<table>${U(J.lines,(l,i)=>`<tr><td>${an(l.a)}</td><td>${l.desc||""}</td><td>${f(l.dr)}</td><td>${f(l.cr)}</td><td><button class="d" onclick="J.lines.splice(${i},1);jDraw()">✕</button></td></tr>`)}</table><b>مدين ${f(jt("dr"))} | دائن ${f(jt("cr"))} ${jt("dr")==jt("cr")&&jt("dr")?"✅":"⚠️"}</b>`}
function saveJ(){
 if(+$("#j2").value||+$("#j3").value)jAdd();
 if(!J.lines.length){toast("أضف سطرًا واحدًا على الأقل للقيد");return;}
 if(Math.abs(jt("dr")-jt("cr"))>.005){toast("القيد غير متوازن: إجمالي المدين يجب أن يساوي إجمالي الدائن");return;}
 if(!guard())return;
 const old=J.edit?S.je.find(x=>x.id==J.edit):null,d=$("#jd").value||td(),id=old?old.id:uid(),no=old?old.no:"JE-"+pad(S.je.length+1),ts=old?old.ts:Date.now(),oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="je").map(x=>({...x})):[];
 if(old){rev(old.id,"je");S.je=S.je.filter(x=>x!==old);}
 if(!post(d,no,$("#j0").value,J.lines,"je",id,ts)){if(old){S.L.push(...oldLedger);S.je.push(old);}toast("تعذر ترحيل القيد؛ لم يتم حفظ أي تعديل");return;}
 S.je.push({id,no,date:d,ts,desc:$("#j0").value,src:"je",source_type:"manual",sourceId:0,is_cash_only:false});sv();toast(old?"تم تعديل القيد":"تم حفظ القيد");cl();
}
// Moving money between two of the company's own accounts (cash box -> bank, or
// one bank -> another) is not a payment to anyone, so it cannot be a receipt or
// payment voucher: those need a payer or payee. It is posted as a two-line
// journal entry, which keeps it inside the existing ledger, reports and audit
// trail instead of creating a second, parallel record type.
function cashTransferForm(){
 if(!can("edit"))return;
 // The movements table on this screen only lists cash and bank accounts, so
 // Transfers use cash/bank accounts; fees are posted to a real expense account
 // so the source cash credit and expense debit balance correctly.
 const accounts=(S.accts||[]).filter(a=>a.active!==false&&!a.isGroup&&a.cash);
 const feeAccounts=(S.accts||[]).filter(a=>a.active!==false&&!a.isGroup&&a.t==="X");
 if(accounts.length<2){toast(LANGEN?"Add at least two accounts first":"أضف حسابين على الأقل أولًا");return}
 const opts=sel=>U(accounts,a=>`<option value="${a.id}"${String(sel||"")===String(a.id)?" selected":""}>${factoryEsc(a.code+" — "+a.name)}</option>`);
 const feeOptions=U(feeAccounts,a=>`<option value="${a.id}">${factoryEsc(a.code+" — "+a.name)}</option>`);
 const dlg=document.createElement("dialog");
 dlg.className="ms-dialog";
 dlg.setAttribute("aria-label",LANGEN?"Cash transfer between accounts":"تحويل نقدي بين الحسابات");
 dlg.innerHTML=`<h3>${LANGEN?"Cash transfer between accounts":"تحويل نقدي بين الحسابات"}</h3>
 <p class="mu">${LANGEN?"Moves a balance from one account to another without a customer or supplier. It is recorded as a balanced journal entry.":"ينقل رصيدًا من حساب إلى آخر بدون عميل أو مورد، ويُسجّل كقيد يومية متوازن."}</p>
 <label>${LANGEN?"From account":"من حساب"}</label><select id="ct-from">${opts()}</select>
 <label>${LANGEN?"To account":"إلى حساب"}</label><select id="ct-to">${opts(accounts[1]&&accounts[1].id)}</select>
 <label>${LANGEN?"Amount":"المبلغ"}</label><input id="ct-amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="${LANGEN?"e.g. 5000":"مثال: 5000"}">
 <label>${LANGEN?"Transfer fee (optional)":"عمولة التحويل (اختياري)"}</label><input id="ct-fee" type="number" inputmode="decimal" min="0" step="0.01" placeholder="${LANGEN?"e.g. 10":"مثال: 10"}">
 <label>${LANGEN?"Fee expense account":"حساب مصروف العمولة"}</label><select id="ct-fee-acct"><option value="">${LANGEN?"No fee":"بدون عمولة"}</option>${feeOptions}</select>
 <label>${LANGEN?"Date":"التاريخ"}</label><input id="ct-date" type="date" value="${td()}">
 <label>${LANGEN?"Reference":"رقم مرجعي"}</label><input id="ct-ref" maxlength="60" placeholder="${LANGEN?"Bank transfer number":"رقم التحويل البنكي"}">
 <label>${LANGEN?"Notes":"ملاحظات"}</label><textarea id="ct-notes" rows="2"></textarea>
 <p id="ct-error" class="mu" role="status"></p>
 <div class="row"><button onclick="saveCashTransfer()">${LANGEN?"Save transfer":"حفظ التحويل"}</button><button class="g" onclick="closeCashTransfer()">${LANGEN?"Cancel":"إلغاء"}</button></div>`;
 document.body.appendChild(dlg);
 dlg.addEventListener("close",()=>dlg.remove());
 dlg.addEventListener("click",event=>{if(event.target===dlg)closeCashTransfer()});
 dlg.showModal();
 compactFormFields(dlg);
}
function closeCashTransfer(){
 const dlg=document.querySelector("dialog.ms-dialog");
 if(dlg&&dlg.open)dlg.close();
}
function cashTransferAccountError(fromAccount,toAccount,fee,feeAccount){
 const currency=account=>String(account?.cur||"EGP").trim().toUpperCase();
 if(!fromAccount||!toAccount||!fromAccount.id||!toAccount.id)return "اختر الحسابين.";
 if(currency(fromAccount)!==currency(toAccount))return "لا يمكن التحويل بين عملتين مختلفتين دون تحديد سعر صرف.";
 if(fee>0&&(!feeAccount||feeAccount.t!=="X"||feeAccount.isGroup))return "اختر حساب مصروفات للعمولة.";
 if(fee>0&&currency(feeAccount)!==currency(fromAccount))return "عملة حساب العمولة يجب أن تطابق عملة حساب التحويل.";
 return "";
}
function saveCashTransfer(){
 if(!can("edit"))return;
 const err=node=>{const n=$g("#ct-error");if(n)n.textContent=node};
 const from=Number($g("#ct-from")?.value),to=Number($g("#ct-to")?.value);
 const amount=Number($g("#ct-amount")?.value),fee=Number($g("#ct-fee")?.value)||0;
 const feeAcct=Number($g("#ct-fee-acct")?.value)||0;
 if(!from||!to){err("اختر الحسابين.");return}
 if(from===to){err("لا يمكن التحويل إلى نفس الحساب.");return}
 if(!Number.isFinite(amount)||amount<=0){err("أدخل مبلغًا أكبر من صفر.");return}
 if(fee<0){err("العمولة لا تكون سالبة.");return}
 if(fee>0&&!feeAcct){err("اختر حساب العمولة.");return}
 if(fee>0&&feeAcct===to){err("حساب العمولة يجب أن يختلف عن الحساب المستلم.");return}
 const accountError=cashTransferAccountError(ac_(from),ac_(to),fee,fee>0?ac_(feeAcct):null);
 if(accountError){err(accountError);return}
 const date=$g("#ct-date")?.value||td();
 const reference=$g("#ct-ref")?.value.trim()||"";
 const notes=$g("#ct-notes")?.value.trim()||"";
 const fromName=an(from),toName=an(to);
 const desc=notes||`تحويل من ${fromName} إلى ${toName}`;
 const lines=[{a:to,dr:amount,cr:0,desc:`استلام تحويل من ${fromName}`},
              {a:from,dr:0,cr:amount,desc:`تحويل إلى ${toName}`}];
 if(fee>0)lines.push({a:feeAcct,dr:fee,cr:0,desc:"عمولة تحويل"},
                     {a:from,dr:0,cr:fee,desc:"عمولة تحويل"});
 const id=uid(),no="JE-"+pad((S.je||[]).length+1),ts=Date.now();
 if(!post(date,reference||no,desc,lines,"je",id,ts)){err("تعذر ترحيل التحويل؛ القيد غير متوازن.");return}
 S.je.push({id,no,date,ts,desc,reference,src:"je",source_type:"manual",sourceId:0,is_cash_only:true});
 sv();toast(`تم تحويل ${f(amount)} من ${fromName} إلى ${toName}`);closeCashTransfer();render();
}

function editJ(id){
 const j=S.je.find(x=>String(x.id)===String(id));if(!j)return;
 if(!j.manager_read_only&&(j.source_type!=="manual"||Number(j.sourceId||j.source_id||0)!==0||j.is_cash_only||j.reversed_by_entry_id||j.reverses_entry_id)){toast(j.is_cash_only?"التحويل البنكي يُصحّح بالتراجع وتسجيل تحويل بديل.":"القيد مرتبط بحركة مصدرية أو تم عكسه؛ لا يمكن تعديله مباشرة.");return;}
 if(j.manager_read_only){
  const lines=S.L.filter(l=>String(l.rid)===String(id));
  const escHtml=v=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  sh(`<h3>تعديل أطراف سطور الحركة المستوردة — ${escHtml(j.no)}</h3><p class="mu">يمكنك تصحيح ربط كل سطر بالعميل أو المورد دون تغيير المبالغ أو الحسابات أو حذف القيد. كل تعديل يسجل في سجل المراجعة.</p><table class="l"><tr><th>الحساب</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الطرف المرتبط</th><th></th></tr>${U(lines,line=>`<tr><td>${escHtml(an(line.a))}</td><td>${escHtml(line.desc)}</td><td>${f(line.dr)}</td><td>${f(line.cr)}</td><td><select id="manager-line-contact-${line.lineId}"><option value="">بدون طرف</option>${U(S.partners.filter(p=>p.c||p.s),p=>`<option value="${p.id}" ${String(p.id)===String(line.pid)?"selected":""}>${escHtml(p.name)} — ${p.s?"مورد":""}${p.c&&p.s?"/":""}${p.c?"عميل":""}</option>`)}</select></td><td><button class="g" onclick="saveManagerJournalContact(${id},${line.lineId},document.getElementById('manager-line-contact-${line.lineId}').value)">حفظ الطرف</button></td></tr>`)}</table><div class="row">${bk}</div>`);
  return;
 }
 jForm({id,date:j.date,desc:j.desc,lines:S.L.filter(l=>l.rid==id).map(l=>({a:l.a,dr:l.dr,cr:l.cr,desc:l.desc==j.desc?"":l.desc}))});
}
async function saveManagerJournalContact(entryId,lineId,contactId){
 if(!can("edit"))return;
 if(typeof window.__factorySaveManagerJournalContact!=="function"){toast("أداة تعديل الحركات لم تجهز بعد؛ حدّث الصفحة");return}
 try{await window.__factorySaveManagerJournalContact(entryId,lineId,contactId?Number(contactId):null);toast("تم حفظ الطرف المرتبط بالحركة");}
 catch(error){toast(arError(error, "تعذر حفظ التعديل"));}
}
/* ===== address (governorate -> city) ===== */
function updateGeoAddButton(){
 const gov=$("#gv")?.value.trim()||"",city=$("#ct2")?.value.trim()||"",button=$("#geoAddBtn");
 if(!button)return;
 const hasGov=Object.prototype.hasOwnProperty.call(S.geo||{},gov);
 const hasCity=hasGov&&(S.geo[gov]||[]).some(value=>String(value).trim().toLocaleLowerCase("ar")===city.toLocaleLowerCase("ar"));
 const canAdd=!!gov&&(!hasGov||(!!city&&!hasCity));
 button.disabled=!canAdd;
 button.textContent=hasGov?"+ إضافة مدينة":"+ إضافة محافظة أو مدينة";
}
function gvChg(cityValue){
 const gov=$("#gv")?.value.trim()||"",city=$("#ct2");
 const cities=S.geo?.[gov]||[];
 const list=$("#factory-cities");
 if(list)list.innerHTML=U(cities,value=>'<option value="'+factoryEsc(value)+'"></option>').join("");
 if(city&&cityValue!==undefined)city.value=cityValue;
 else if(city&&city.value&&!cities.some(value=>String(value).toLocaleLowerCase("ar")===city.value.trim().toLocaleLowerCase("ar")))city.value="";
 updateGeoAddButton();
}
async function geoAdd(){
 const gov=$("#gv")?.value.trim()||"",city=$("#ct2")?.value.trim()||"";
 if(!gov){toast("اكتب المحافظة أولاً");return;}
 S.geo=S.geo&&typeof S.geo==="object"?S.geo:{};
 const before=JSON.parse(JSON.stringify(S.geo));
 const existed=Object.prototype.hasOwnProperty.call(S.geo,gov);
 if(!existed)S.geo[gov]=[];
 const cityExists=(S.geo[gov]||[]).some(value=>String(value).trim().toLocaleLowerCase("ar")===city.toLocaleLowerCase("ar"));
 if(existed&&(!city||cityExists)){updateGeoAddButton();return;}
 if(city&&!cityExists)S.geo[gov].push(city);
 const saved=await persistFactoryMutation(()=>{S.geo=before;});
 if(!saved){
  gvChg(city);
  toast("تعذر حفظ المحافظة أو المدينة. لم يتم اعتماد التغيير؛ تحقق من الاتصال ثم أعد المحاولة.");
  return;
 }
 gvChg(city);
 toast(existed?"تمت إضافة المدينة":"تمت إضافة المحافظة"+(city?" والمدينة":""));
 updateGeoAddButton();
}
const rdA=()=>({gov:$("#gv").value.trim(),city:$("#ct2").value.trim(),adr:$("#adr").value.trim()});
/* ===== customers / suppliers (merged balances) ===== */
function partyIsActive(p){return !(p.active===false||p.is_active===false||p.status==="inactive");}
function saveP(id){if(id&&!can("edit"))return;const n=$("#b1").value.trim(),ph_=$("#b2").value.trim(),old=id?S.partners.find(p=>p.id==id):null;if(!n){toast("اكتب الاسم");return}if(S.partners.some(p=>p.id!=id&&(p.name==n||(ph_&&p.phone==ph_)))){toast("يوجد عميل / مورد بنفس الاسم أو الموبايل");return}if(!$("#b3").checked&&!$("#b4").checked){toast("حدد صفة العميل أو المورد");return}if($("#geoAddBtn")&&!$("#geoAddBtn").disabled){toast("أضف المحافظة أو المدينة أولاً");return}if(!guard())return;const data={name:n,phone:ph_,c:$("#b3").checked?1:0,s:$("#b4").checked?1:0,type:$("#b5").value,...rdA()};if(old)Object.assign(old,data);else{const partnerId=uid();S.partners.push({id:partnerId,cloudId:String(partnerId),...data})}sv();
 if(old&&$("#b6")){const wantActive=$("#b6").value!=="inactive";if(wantActive!==partyIsActive(old))partyToggleActive(old.id,wantActive);}
 toast(old?"تم تعديل البيانات":"تم حفظ البيانات");cl()}

/* ===== invoices / returns ===== */
const sel=(v,a)=>U(a,x=>`<option value="${x[0]}" ${v==x[0]?"selected":""}>${x[1]}</option>`);
function returnLineKey(line){return [String(line?.iid??""),String(line?.v||"-"),Number(line?.price)||0].join("\u001f")}
function returnSourceFor(type,id){const sourceType=type==="sret"?"sale":"pur";return S.docs.find(doc=>String(doc.id)===String(id)&&doc.t===sourceType)}
function returnedQtyFor(source,key,excludeId){const returnType=source.t==="sale"?"sret":"pret";return S.docs.filter(doc=>doc.t===returnType&&String(doc.id)!==String(excludeId||"")&&(String(doc.originalId||"")===String(source.id)||(!doc.originalId&&String(doc.ref||"")===String(source.no)))).flatMap(doc=>doc.lines||[]).filter(line=>returnLineKey(line)===key).reduce((sum,line)=>sum+(Number(line.qty)||0),0)}
function availableReturnQty(source,line,excludeId){const key=returnLineKey(line),sourceQty=(source.lines||[]).filter(x=>returnLineKey(x)===key).reduce((sum,x)=>sum+(Number(x.qty)||0),0);return Math.max(0,sourceQty-returnedQtyFor(source,key,excludeId))}
function returnLinesFor(source,excludeId,existing){const qtyByKey=new Map();(existing||[]).forEach(line=>{const key=returnLineKey(line),queue=qtyByKey.get(key)||[];queue.push(Number(line.qty)||0);qtyByKey.set(key,queue)});return (source.lines||[]).filter(line=>line.iid).map(line=>{const queue=qtyByKey.get(returnLineKey(line))||[];return {...line,max:availableReturnQty(source,line,excludeId),qty:queue.length?queue.shift():0}})}
function returnDiscountFor(source,lines,excludeId){if(!source)return 0;const gross=(lines||[]).reduce((sum,line)=>sum+(Number(line.qty)||0)*(Number(line.price)||0),0),sourceGross=Number(source.gross)||((source.lines||[]).reduce((sum,line)=>sum+(Number(line.qty)||0)*(Number(line.price)||0),0)),sourceDiscount=Number(source.disc)||0,related=S.docs.filter(doc=>doc.t===(source.t==="sale"?"sret":"pret")&&String(doc.id)!==String(excludeId||"")&&(String(doc.originalId||"")===String(source.id)||(!doc.originalId&&String(doc.ref||"")===String(source.no)))),used=related.reduce((sum,doc)=>sum+(Number(doc.disc)||0),0),previousGross=related.reduce((sum,doc)=>sum+(doc.lines||[]).reduce((part,line)=>part+(Number(line.qty)||0)*(Number(line.price)||0),0),0),remaining=Math.max(0,sourceDiscount-used);if(sourceGross<=0)return 0;const desired=previousGross+gross>=sourceGross-.005?remaining:Math.round((sourceDiscount*gross/sourceGross)*100)/100;return Math.min(remaining,desired)}
function sourceEditWouldBreakReturns(source,newLines,newDiscount){const type=source.t==="sale"?"sret":"pret",returns=S.docs.filter(doc=>doc.t===type&&(String(doc.originalId||"")===String(source.id)||(!doc.originalId&&String(doc.ref||"")===String(source.no))));if(!returns.length)return false;const quantities=new Map();(newLines||[]).forEach(line=>{const key=returnLineKey(line);quantities.set(key,(quantities.get(key)||0)+(Number(line.qty)||0))});const returned=new Map();returns.flatMap(doc=>doc.lines||[]).forEach(line=>{const key=returnLineKey(line);returned.set(key,(returned.get(key)||0)+(Number(line.qty)||0))});if([...returned].some(([key,qty])=>qty>(quantities.get(key)||0)+.000001))return true;return returns.reduce((sum,doc)=>sum+(Number(doc.disc)||0),0)>(Number(newDiscount)||0)+.005}
function returnSourceSummary(source){return source?(LANGEN?`Original invoice: <b>${factoryEsc(source.no||"—")}</b> · ${factoryEsc(pn(source.pid)||source.who||"—")} · ${dfm(source.date)}<br><span class="mu">This return is linked to the source invoice. Remaining quantities are enforced and the original discount is allocated proportionally.</span>`:`الفاتورة الأصلية: <b>${factoryEsc(source.no||"—")}</b> · ${factoryEsc(pn(source.pid)||source.who||"—")} · ${dfm(source.date)}<br><span class="mu">المرتجع مرتبط بالمصدر، ولا يمكن تجاوز الكمية المتبقية. يوزع خصم الفاتورة الأصلية على الكمية المرتجعة.</span>`):(LANGEN?"Select the original invoice first to load its items and available return quantities.":"اختر الفاتورة الأصلية أولًا؛ ستظهر أصنافها وكمياتها المتاحة للرد.")}
function returnSourcePanel(type,selectedId){const sourceType=type==="sret"?"sale":"pur",label=LANGEN?(sourceType==="sale"?"Original sales invoice":"Original purchase invoice"):(sourceType==="sale"?"فاتورة البيع الأصلية":"فاتورة الشراء الأصلية"),choose=LANGEN?"Choose":"اختر",sources=S.docs.filter(doc=>doc.t===sourceType).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))||Number(b.ts||0)-Number(a.ts||0));return `<div class="card factory-return-source"><label for="return-invoice">${label} *</label><select id="return-invoice" required onchange="returnInvoiceChanged(this.value)"><option value="">${choose} ${label}</option>${U(sources,doc=>`<option value="${factoryEsc(doc.id)}" ${String(doc.id)===String(selectedId||"")?"selected":""}>${factoryEsc(doc.no||"—")} · ${factoryEsc(pn(doc.pid)||doc.who||"—")} · ${dfm(doc.date)}</option>`)}</select><div id="return-source-summary" class="mu">${returnSourceSummary(returnSourceFor(type,selectedId))}</div></div>`}
function returnInvoiceChanged(id){const source=returnSourceFor(D.t,id);D.originalId=source?.id||0;D.ref=source?.no||"";D.dest=source?.dest||"";D.warehouseId=Number(source?.warehouseId)||0;D.lines=source?returnLinesFor(source):[];if(source){$("#pt").value=String(source.pid);$("#ct").value=source.cat||"mfg"}if($("#return-source-summary"))$("#return-source-summary").innerHTML=returnSourceSummary(source);drawL()}
function retFrom(id){const d=S.docs.find(x=>String(x.id)===String(id));if(!d||!['sale','pur'].includes(d.t))return;docForm(d.t==="sale"?"sret":"pret",{pid:d.pid,cat:d.cat,ref:d.no,originalId:d.id,who:pn(d.pid),idate:d.date,warehouseId:d.warehouseId,dest:d.dest,lines:returnLinesFor(d)})}
function editDoc(id){
 if(!can("edit"))return;
 const d=S.docs.find(x=>x.id==id);if(!d)return;
 if(d.manager_read_only&&!d.manager_editable){
  toast(d.t==="sret"||d.t==="pret"
   ?"مرتجعات Manager تُصحح بمستند عكسي مستقل حتى لا تتكرر حركة المخزون أو القيد"
   :"هذه الفاتورة المستوردة لا تستوفي شروط التعديل الآمن: يلزم استيراد مكتمل وربط القيد الأصلي.");
  return;
 }
 const source=returnSourceFor(d.t,d.originalId);
 docForm(d.t,{edit:id,pid:d.pid,cat:d.cat,date:d.date,warehouseId:d.warehouseId,ref:d.ref||"",originalId:d.originalId||0,lines:d.t==="sret"||d.t==="pret"?returnLinesFor(source,id,d.lines):d.lines.map(l=>({...l})),disc:d.disc,note:d.note,img:d.img,dest:d.dest,managerImportedEdit:!!d.manager_editable,lockContact:!!d.manager_editable&&Number(d.paid||0)>0})
}
function docForm(t,p){p=p||{};D={t,lines:p.lines||[],img:p.img||"",edit:p.edit||0,disc:p.disc||0,warehouseId:+(p.warehouseId||p.wh||0),dest:p.dest||"",ref:p.ref||"",originalId:p.originalId||0,managerImportedEdit:!!p.managerImportedEdit,lockContact:!!p.lockContact};const s=t=="sale"||t=="sret",rt=t=="sret"||t=="pret",pur=t=="pur";
 sh(`<h3>${TN[t]}${p.edit?" — تعديل":""}</h3>${D.managerImportedEdit?'<p class="mu">فاتورة مستوردة: يمكن تعديل الكميات والأسعار والخصومات مع الاحتفاظ بنفس الأصناف. أي خصم محاسبي مستورد غير ظاهر في البنود سيُحافظ عليه تلقائيًا. تاريخ الترحيل والمخزن ثابتان، والعميل لا يتغير ما دامت هناك تحصيلات مرتبطة.</p>':""}${rt?returnSourcePanel(t,D.originalId):""}
 <div class="row doc-row doc-row-head"><div><label>التاريخ</label><input id="dd" type="date" dir="ltr" style="text-align:left" value="${p.date||td()}" ${D.managerImportedEdit?"disabled":""}></div><div><label>${s?"العميل":"المورد"}</label><select id="pt" ${D.lockContact?"disabled":""}><option value="">${LANGEN?"— Select customer/supplier —":"— اختر عميلًا أو موردًا —"}</option>${U(S.partners.filter(x=>(s?x.c:x.s)&&x.active!==false),x=>`<option value="${x.id}">${x.name}</option>`)}</select></div></div>
 <div class="row doc-row doc-row-triad"><div><label>التبويب</label><select id="ct" ${D.managerImportedEdit?"disabled":""}><option value="mfg">تصنيع</option><option value="sup">مشتريات</option></select></div><div><label>${t=="pur"?"مخزن الإضافة":"مخزن الصرف"}</label><select id="ty" ${D.managerImportedEdit?"disabled":""} onchange="fillIt()"><option value="0">المخزن الافتراضي للصنف</option>${U(S.wh.filter(w=>w.active!==false||D.warehouseId==w.id),w=>`<option value="${w.id}" ${D.warehouseId==w.id?"selected":""}>${whName(w.id)}</option>`)}</select></div><div class="doc-item-field"><label>الصنف ${pur?"(اكتب اسم جديد لإضافته للمخزن تلقائيًا)":""}</label>${pur?`<input id="in" list="itl" placeholder="اسم الصنف: قماش جيرسي" onchange="unitSet()"><datalist id="itl"></datalist>`:`<select id="it" ${D.managerImportedEdit?"disabled":""} onchange="unitSet()"></select>`}</div></div>${pur?`<div class="row doc-row"><div><label>تُضاف إلى</label><select id="ds"><option value="wh">مخزن الصنف</option>${U(S.po,o=>`<option value="${o.id}">أمر إنتاج ${o.no}</option>`)}</select></div></div>`:""}

 <div class="row doc-row doc-row-barcode"><input id="un" list="units" placeholder="الوحدة: متر / كيلو / قطعة"><input id="bcd" placeholder="الباركود أو كود الصنف: TS001" onkeydown="if(event.key=='Enter')addBc()"><button class="g" onclick="addBc()">إضافة بالكود</button><button class="g" onclick="scanCam()">📷 مسح</button></div><div id="bcam"></div><p id="bmsg" class="mu"></p><div id="info"></div>
 <div class="row doc-row doc-row-line"><input id="cl" list="cols" placeholder="اللون: أحمر" onchange="unitSet()"><input id="sz" placeholder="المقاس: M" onchange="unitSet()"><input id="q" type="number" placeholder="الكمية: 10"><input id="pc" type="number" placeholder="السعر (تلقائي)"><input id="ln" placeholder="بيان البند"><button onclick="addL()">+</button></div>
 ${rt?"":`<label>بند حر (خدمة / مصروف) — بدون باركود</label><div class="row doc-row doc-row-line"><input id="nm" placeholder="اسم البند: شحن"><select id="fa"><option value="">— اختر حساب البند —</option>${U(S.accts.filter(a=>a.t==(s?"I":"X")),a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="fq" type="number" placeholder="الكمية: 1"><input id="fp" type="number" placeholder="السعر: 100"><input id="fn" placeholder="بيان"><button onclick="addF()">+</button></div>`}
 <datalist id="cols">${U(colors(),c=>`<option>${c}</option>`)}</datalist><datalist id="units">${U((S.units||[]).filter(u=>u.is_active!==false),u=>`<option value="${factoryEsc(u.name_ar||u.name)}"></option>`)}<option>متر</option><option>كيلو</option><option>توب</option><option>قطعة</option></datalist>
 <div class="row doc-row doc-row-media ${rt?"doc-row-media-return":""}">${rt?`<div class="doc-media-field"><label>صورة الموديل</label><input type="file" accept="image/*" onchange="pick(this,v=>D.img=v)">${D.img?`<img src="${D.img}" width="60">`:""}</div>`:`<div><label>${s?"خصم مبيعات":"خصم مشتريات"} (في نهاية الفاتورة)</label><input id="dsc" type="number" placeholder="المبلغ: 100" value="${D.disc||""}" oninput="D.disc=+this.value||0;drawL()"></div><div class="doc-media-field"><label>صورة الموديل</label><input type="file" accept="image/*" onchange="pick(this,v=>D.img=v)">${D.img?`<img src="${D.img}" width="60">`:""}</div>`}</div><div id="ls" class="factory-document-lines-host"></div>
 <div class="row doc-row"><div class="doc-note-field"><label>بيان الفاتورة</label><input id="dn" placeholder="ملاحظات على الفاتورة" value="${p.note||""}" ${D.managerImportedEdit?"disabled":""}></div></div><div class="row fpage-actions doc-actions"><button class="doc-save" onclick="saveDoc()">${ico("save")}<span>حفظ</span></button>${bk}</div>`);
 if(p.pid)$("#pt").value=p.pid;if(p.cat)$("#ct").value=p.cat;if(p.dest&&$("#ds"))$("#ds").value=p.dest;fillIt();drawL()}
/* The item picker opens with nothing chosen. The prompt is the search field's
   placeholder, so this leading option must carry no text: a visible "— اختر
   صنفًا —" label read as a real value, yet dropping the option entirely made the
   browser auto-select the first item, which then went into the invoice on the
   next "+" press without the user picking anything. */
function fillIt(){const l=S.items;if($("#it"))$("#it").innerHTML=`<option value=""></option>`+U(l,i=>`<option value="${i.id}">${i.name}</option>`);if($("#itl"))$("#itl").innerHTML=U(l,i=>`<option value="${i.name}">`);unitSet()}
function curIt(){if($("#it")){const v=$("#it").value;return{i:v?it_(+v):null,n:""}};const n=$("#in").value.trim(),ty=+$("#ty").value;return{i:S.items.find(x=>x.name==n&&(!ty||x.wh==ty)),n}}
function dp(i){const t=D.t,pid=+$("#pt").value,p=S.partners.find(x=>x.id==pid)||{},last=tt=>{const d=[...S.docs].reverse().find(d=>d.t==tt&&d.pid==pid&&d.lines.some(l=>l.iid==i.id));return d&&d.lines.find(l=>l.iid==i.id).price},k=p.type=="w"?"w":"r",tier=(k=="w"?i.wholesale:i.retail)||sug(i,k);return t=="sale"?tier:t=="sret"?(last("sale")??tier):t=="pret"?(last("pur")??i.buy):i.buy}
const clr=ks=>ks.forEach(k=>{if($("#"+k))$("#"+k).value=""});
function addL(){const{i,n}=curIt(),pur=D.t=="pur";if(!i&&!(pur&&n)){$("#bmsg").textContent="اختر الصنف أولًا";return}let v=vk($("#cl").value.trim(),$("#sz").value.trim());if(i&&v=="-"&&!pur)v=bestV(i);const l={iid:i?i.id:null,name:i?i.name:n,v,qty:+$("#q").value||1,price:+$("#pc").value||(i?dp(i):0),cost:0,note:$("#ln").value.trim(),unit:i?i.unit:($("#un").value||"قطعة")};if(!i)l.ni={wh:(+$("#ty").value||S.wh[0]?.id||0)||(S.wh[0]?.id||0),unit:l.unit};D.lines.push(l);clr(["cl","sz","pc","ln","q","bcd","in"]);$("#bmsg").textContent="";unitSet();drawL()}
function addF(){const n=$("#nm").value.trim();if(!n)return;const a=+$("#fa").value;if(!a){toast("اختر حساب البند أولًا");return}D.lines.push({iid:null,name:n,v:"-",qty:+$("#fq").value||1,price:+$("#fp").value||0,cost:0,a,note:$("#fn").value.trim(),unit:""});clr(["nm","fp","fq","fn"]);drawL()}
async function scanCam(){const m=$("#bmsg");if(!window.BarcodeDetector||!navigator.mediaDevices){m.textContent="المتصفح لا يدعم مسح الباركود بالكاميرا — اكتب الكود";return}try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}),v=document.createElement("video");v.srcObject=st;v.setAttribute("playsinline","");v.style.width="100%";$("#bcam").appendChild(v);await v.play();const bd=new BarcodeDetector();const loop=async()=>{try{const r=await bd.detect(v);if(r.length){st.getTracks().forEach(t=>t.stop());v.remove();$("#bcd").value=r[0].rawValue;addBc();return}}catch(e){}if(v.isConnected)setTimeout(loop,300)};loop()}catch(e){m.textContent="تعذر فتح الكاميرا (الصلاحية غير متاحة)"}}
const gross=()=>D.lines.reduce((a,l)=>a+l.qty*l.price,0);
function drawL(){const rt=D.t=="sret"||D.t=="pret",source=rt?returnSourceFor(D.t,D.originalId):null,g=gross(),dsc=rt?returnDiscountFor(source,D.lines,D.edit):(D.disc||0);$("#ls").innerHTML=D.lines.length?`<table><tr><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th>البيان</th><th></th></tr>${U(D.lines,(l,i)=>`<tr><td>${l.name}${l.v!="-"?" ("+l.v+")":""}</td><td>${l.unit||""}</td><td><input type="number" value="${l.qty||""}" placeholder="0" ${l.max?`max="${l.max}"`:""} style="width:80px;margin:0" onchange="D.lines[${i}].qty=+this.value||0;drawL()"></td><td>${f(l.price)}</td><td>${f(l.qty*l.price)}</td><td>${l.note||""}</td><td><button class="d" onclick="D.lines.splice(${i},1);drawL()">✕</button></td></tr>`)}<tr><th colspan="4">الإجمالي (الأسعار مثبّتة)</th><th colspan="3">${f(g)}</th></tr>${dsc?`<tr><th colspan="4">${D.t=="sale"||D.t=="sret"?"خصم مبيعات":"خصم مشتريات"} موزع من الفاتورة الأصلية</th><th colspan="3">-${f(dsc)}</th></tr><tr><th colspan="4">الصافي المستحق</th><th colspan="3">${f(g-dsc)}</th></tr>`:""}</table>`:'<p class="mu">أضف أصنافًا أو بنودًا</p>'}
function pend(){if($("#bcd")&&$("#bcd").value.trim())addBc();else if(["cl","sz","pc","ln","q"].some(k=>$("#"+k)&&$("#"+k).value.trim())||($("#in")&&$("#in").value.trim()))addL();if($("#nm")&&$("#nm").value.trim())addF()}
function saveDoc(){if(!CUR||CUR.kind!="page")return;pend();const t=D.t,rt=t=="sret"||t=="pret",original=rt?returnSourceFor(t,D.originalId):null;if(rt&&!original){toast("اختر الفاتورة الأصلية للمرتجع");return}const lines=D.lines.filter(l=>l.qty>0&&(!rt||l.iid||l.ni));if(!lines.length){toast("أضف أصنافًا أو بنودًا للفاتورة");return}const pid=+$("#pt").value;if(!pid){toast(LANGEN?"Select a customer or supplier first":"اختر العميل أو المورد أولًا");return}if(rt){if(String(original.pid)!==String(pid)){toast("يجب أن يطابق العميل أو المورد الفاتورة الأصلية");return}const sourceLines=new Map();(original.lines||[]).forEach(line=>{const key=returnLineKey(line);sourceLines.set(key,(sourceLines.get(key)||0)+(Number(line.qty)||0))});const requested=new Map();lines.forEach(line=>{const key=returnLineKey(line);requested.set(key,(requested.get(key)||0)+(Number(line.qty)||0))});for(const [key,qty] of requested){const remaining=(sourceLines.get(key)||0)-returnedQtyFor(original,key,D.edit);if(qty>remaining+.000001){toast("الكمية المرتجعة تتجاوز المتاح في الفاتورة الأصلية");return}}}if(!guard())return;const dd=$("#dd").value||td(),cat=$("#ct").value,dest=t=="pur"?$("#ds").value:t=="pret"?(original?.dest||D.dest||""):"",warehouseId=+$("#ty").value||D.warehouseId||0,wip=dest&&dest!="wh",old=D.edit?S.docs.find(x=>x.id==D.edit):null,oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[],oldMoves=old?S.mv.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[];if(old&&["sale","pur"].includes(t)&&sourceEditWouldBreakReturns(old,lines.filter(line=>!line.ni),Math.min(+D.disc||0,lines.reduce((sum,line)=>sum+(Number(line.qty)||0)*(Number(line.price)||0),0)))){toast("لا يمكن تعديل الفاتورة بهذه الصورة لأن مرتجعات مرتبطة بها ستتجاوز الكميات أو الخصم الأصلي");return}
 if(old){rev(old.id,"doc");S.docs=S.docs.filter(x=>x!==old)}
 const id=old?old.id:uid(),no=old?old.no:PF[t]+"-"+pad(S.docs.filter(x=>x.t==t).length+1),ts=old?old.ts:Date.now(),gr=lines.reduce((a,l)=>a+l.qty*l.price,0),disc=rt?returnDiscountFor(original,lines,D.edit):Math.min(+D.disc||0,gr),net=gr-disc,Ls=[];
 lines.forEach((l,idx)=>{if(l.ni){const i=ensureItem(l.name,l.ni.wh,l.ni.unit,l.price);l.iid=i.id;l.unit=i.unit;delete l.ni}const amt=l.qty*l.price,i=l.iid?it_(l.iid):null;
  if(t=="sale"){Ls.push({a:l.a||ak("sales"),cr:amt,desc:l.note});if(i){l.cost=avAt(i,warehouseId||i.wh);const c=l.cost*l.qty;stk(dd,i,l.v,-l.qty,-c,no,pid,id,"doc",warehouseId||i.wh);Ls.push({a:ak("cogs"),dr:c},{a:ak("inv"),cr:c})}}
  else if(t=="sret"){Ls.push({a:ak("sales"),dr:amt,desc:l.note});if(i){l.cost=l.cost||avAt(i,warehouseId||i.wh);const c=l.cost*l.qty;stk(dd,i,l.v,l.qty,c,no,pid,id,"doc",warehouseId||i.wh);Ls.push({a:ak("inv"),dr:c},{a:ak("cogs"),cr:c})}}
  else if(t=="pur"){if(i&&!wip)stk(dd,i,l.v,l.qty,amt,no,pid,id,"doc",warehouseId||i.wh);Ls.push({a:wip?ak("wip"):i?ak("inv"):l.a,dr:amt,desc:l.note})}
  else{if(i&&!wip)stk(dd,i,l.v,-l.qty,-amt,no,pid,id,"doc",warehouseId||i.wh);Ls.push({a:wip?ak("wip"):ak("inv"),cr:amt,desc:l.note})}delete l.max});
 if(disc)Ls.push(t==="sale"?{a:ak("sdisc"),dr:disc}:t==="sret"?{a:ak("sdisc"),cr:disc}:t==="pur"?{a:ak("pdisc"),cr:disc}:{a:ak("pdisc"),dr:disc});
 Ls.push(t=="sale"?{a:ak("ar"),dr:net,pid}:t=="sret"?{a:ak("ar"),cr:net,pid}:t=="pur"?{a:ak("ap"),cr:net,pid}:{a:ak("ap"),dr:net,pid});
 if(!post(dd,no,TN[t],Ls,"doc",id,ts)){rev(id,"doc");if(old){oldLedger.forEach(x=>S.L.push(x));oldMoves.forEach(m=>{const item=it_(m.iid);if(item){item.st=item.st||{};item.st[m.v]=(Number(item.st[m.v])||0)+Number(m.q||0);item.val=(Number(item.val)||0)+Number(m.val||0)}S.mv.push(m)});S.docs.push(old)}toast("تعذر حفظ الفاتورة لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.");return}S.docs.push({id,t,no,date:dd,ts,pid,cat,dest:dest=="wh"||!dest?dest:+dest,warehouseId:warehouseId||0,ref:D.ref||"",originalId:D.originalId||0,lines,gross:gr,disc,total:net,note:$("#dn").value.trim(),img:D.img});sv();toast("تم حفظ "+TN[t]+" "+no);cl();if(t=="pur"&&!old)docLb(id)}
async function factorySaveDoc(){
 if(!CUR||CUR.kind!=="page")return;const lockKey="saveDoc:"+String(CUR.id||"form");if(!lockFactorySave(lockKey))return;
 const formState=captureFactoryFormInputs(),beforeLines=D.lines.slice(),codesBefore=new Set(S.codes),itemsBefore=new Set(S.items),accountsBefore=new Set(S.accts);
 let pendingLines=[],pendingCodes=[],rollbackOperation=()=>{},rolledBack=false;
 const restoreDraft=()=>{D.lines=D.lines.filter(line=>!pendingLines.includes(line));pendingCodes.forEach(code=>{const at=S.codes.indexOf(code);if(at>=0)S.codes.splice(at,1)});restoreFactoryFormInputs(formState)};
 const restoreOld= (old,oldLedger,oldMoves)=>{
  if(!old)return;
  oldLedger.forEach(line=>S.L.push(line));
  oldMoves.forEach(move=>{const item=it_(move.iid);if(item){item.st=item.st||{};item.st[move.v]=(Number(item.st[move.v])||0)+Number(move.q||0);item.val=(Number(item.val)||0)+Number(move.val||0)}S.mv.push(move)});
  if(!S.docs.includes(old))S.docs.push(old);
 };
 const cleanupCreated=(createdItems,createdAccounts)=>{
  createdItems.forEach(item=>{if(!S.mv.some(move=>String(move.iid)===String(item.id))&&!S.docs.some(doc=>(doc.lines||[]).some(line=>String(line.iid)===String(item.id)))){const at=S.items.indexOf(item);if(at>=0)S.items.splice(at,1)}});
  createdAccounts.forEach(account=>{if(!S.L.some(line=>String(line.a)===String(account.id))){const at=S.accts.indexOf(account);if(at>=0)S.accts.splice(at,1)}});
 };
 try{
  pend();markFactoryFormInputs(formState);pendingLines=D.lines.filter(line=>!beforeLines.includes(line));pendingCodes=S.codes.filter(code=>!codesBefore.has(code));
  const t=D.t,rt=t==="sret"||t==="pret",original=rt?returnSourceFor(t,D.originalId):null;
  if(rt&&!original){restoreDraft();toast("اختر الفاتورة الأصلية للمرتجع");return}
  const lines=D.lines.filter(l=>l.qty>0&&(!rt||l.iid||l.ni)).map(l=>({...l,ni:l.ni?{...l.ni}:l.ni}));
  if(!lines.length){restoreDraft();toast("أضف أصنافًا أو بنودًا للفاتورة");return}
  const pid=+$("#pt").value;
  if(rt){
   if(String(original.pid)!==String(pid)){restoreDraft();toast("يجب أن يطابق العميل أو المورد الفاتورة الأصلية");return}
   const sourceLines=new Map();(original.lines||[]).forEach(line=>{const key=returnLineKey(line);sourceLines.set(key,(sourceLines.get(key)||0)+(Number(line.qty)||0))});
   const requested=new Map();lines.forEach(line=>{const key=returnLineKey(line);requested.set(key,(requested.get(key)||0)+(Number(line.qty)||0))});
   for(const[key,qty]of requested){const remaining=(sourceLines.get(key)||0)-returnedQtyFor(original,key,D.edit);if(qty>remaining+.000001){restoreDraft();toast("الكمية المرتجعة تتجاوز المتاح في الفاتورة الأصلية");return}}
  }
  if(!guard()){restoreDraft();return}
  const dd=$("#dd").value||td(),cat=$("#ct").value,dest=t==="pur"?$("#ds").value:t==="pret"?(original?.dest||D.dest||""):"",warehouseId=+$("#ty").value||D.warehouseId||0,wip=dest&&dest!=="wh",old=D.edit?S.docs.find(x=>x.id==D.edit):null,oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[],oldMoves=old?S.mv.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[];
  if(old&&["sale","pur"].includes(t)&&sourceEditWouldBreakReturns(old,lines.filter(line=>!line.ni),Math.min(+D.disc||0,lines.reduce((sum,line)=>sum+(Number(line.qty)||0)*(Number(line.price)||0),0)))){restoreDraft();toast("لا يمكن تعديل الفاتورة بهذه الصورة لأن مرتجعات مرتبطة بها ستتجاوز الكميات أو الخصم الأصلي");return}
  const ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv);
  if(old){rev(old.id,"doc");S.docs=S.docs.filter(x=>x!==old)}
  const id=old?old.id:uid(),no=old?old.no:PF[t]+"-"+pad(S.docs.filter(x=>x.t==t).length+1),ts=old?old.ts:Date.now(),gr=lines.reduce((a,l)=>a+l.qty*l.price,0),disc=rt?returnDiscountFor(original,lines,D.edit):Math.min(+D.disc||0,gr),net=gr-disc,Ls=[];
  const rollbackPosted=()=>{if(rolledBack)return;rolledBack=true;const addedLedger=S.L.filter(line=>!ledgerBefore.has(line)),addedMoves=S.mv.filter(move=>!movesBefore.has(move));rollbackFactoryRows(addedLedger,addedMoves);restoreOld(old,oldLedger,oldMoves);cleanupCreated(S.items.filter(item=>!itemsBefore.has(item)),S.accts.filter(account=>!accountsBefore.has(account)));restoreDraft()};rollbackOperation=rollbackPosted;
  lines.forEach(l=>{
   if(l.ni){const item=ensureItem(l.name,l.ni.wh,l.ni.unit,l.price);l.iid=item.id;l.unit=item.unit;delete l.ni}
   const amt=l.qty*l.price,item=l.iid?it_(l.iid):null;
   if(t==="sale"){Ls.push({a:l.a||ak("sales"),cr:amt,desc:l.note});if(item){l.cost=avAt(item,warehouseId||item.wh);const c=l.cost*l.qty;stk(dd,item,l.v,-l.qty,-c,no,pid,id,"doc",warehouseId||item.wh);Ls.push({a:ak("cogs"),dr:c},{a:ak("inv"),cr:c})}}
   else if(t==="sret"){Ls.push({a:ak("sales"),dr:amt,desc:l.note});if(item){l.cost=l.cost||avAt(item,warehouseId||item.wh);const c=l.cost*l.qty;stk(dd,item,l.v,l.qty,c,no,pid,id,"doc",warehouseId||item.wh);Ls.push({a:ak("inv"),dr:c},{a:ak("cogs"),cr:c})}}
   else if(t==="pur"){if(item&&!wip)stk(dd,item,l.v,l.qty,amt,no,pid,id,"doc",warehouseId||item.wh);Ls.push({a:wip?ak("wip"):item?ak("inv"):l.a,dr:amt,desc:l.note})}
   else{if(item&&!wip)stk(dd,item,l.v,-l.qty,-amt,no,pid,id,"doc",warehouseId||item.wh);Ls.push({a:wip?ak("wip"):ak("inv"),cr:amt,desc:l.note})}
   delete l.max;
  });
  if(disc)Ls.push(t==="sale"?{a:ak("sdisc"),dr:disc}:t==="sret"?{a:ak("sdisc"),cr:disc}:t==="pur"?{a:ak("pdisc"),cr:disc}:{a:ak("pdisc"),dr:disc});
  Ls.push(t==="sale"?{a:ak("ar"),dr:net,pid}:t==="sret"?{a:ak("ar"),cr:net,pid}:t==="pur"?{a:ak("ap"),cr:net,pid}:{a:ak("ap"),dr:net,pid});
  if(!post(dd,no,TN[t],Ls,"doc",id,ts)){rollbackPosted();toast("تعذر حفظ الفاتورة لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.");return}
  const doc={id,t,no,date:dd,ts,pid,cat,dest:dest==="wh"||!dest?dest:+dest,warehouseId:warehouseId||0,ref:D.ref||"",originalId:D.originalId||0,lines,gross:gr,disc,total:net,note:$("#dn").value.trim(),img:D.img};
  S.docs.push(doc);
  const createdItems=S.items.filter(item=>!itemsBefore.has(item)),createdAccounts=S.accts.filter(account=>!accountsBefore.has(account));
  const addedLedger=S.L.filter(line=>!ledgerBefore.has(line)),addedMoves=S.mv.filter(move=>!movesBefore.has(move));
  const saved=await persistFactoryMutation(()=>{
   if(rolledBack)return;rolledBack=true;
   const at=S.docs.indexOf(doc);if(at>=0)S.docs.splice(at,1);
   rollbackFactoryRows(addedLedger,addedMoves);
   restoreOld(old,oldLedger,oldMoves);
   cleanupCreated(createdItems,createdAccounts);
   restoreDraft();
  });
  if(!saved){toast("تعذر حفظ الفاتورة في قاعدة البيانات؛ تم إلغاء القيد والمخزون وإعادة بيانات النموذج");return}
  toast("تم حفظ "+TN[t]+" "+no);cl();
 }catch(error){
  if(!rolledBack)rollbackOperation();
  restoreDraft();console.error("saveDoc failed:",error);toast("تعذر إتمام حفظ الفاتورة؛ لم يتم اعتماد العملية");
 }finally{unlockFactorySave(lockKey)}
}
saveDoc=factorySaveDoc;

/* ===== vouchers ===== */
function voucherAccounts(v){
 const saved=Array.isArray(v?.ac)?v.ac.filter(a=>a&&typeof a==="object"&&a.a!=null):[];
 if(saved.length)return saved;
 if(v?.id==null)return [];
 // Imported historical vouchers can omit account details while their balanced ledger rows remain available.
 return voucherLedgerRows(v.id).filter(l=>l&&ac_(l.a).cash)
  .map(l=>({a:l.a,m:Math.abs(Number(l.dr)||0)+Math.abs(Number(l.cr)||0),fc:Math.abs(Number(l.fc)||0),cur:cur_(l.a),derived:true}));
}
function voucherSavedLines(v){return Array.isArray(v?.ln)?v.ln.filter(l=>l&&typeof l==="object"):[];}
function voucherLines(v){
 const saved=voucherSavedLines(v);
 if(saved.length)return saved;
 if(v?.id==null)return [];
 // A voucher keeps its detail in the journal entry it posted: one line per
 // account, which is exactly what the printed voucher and the detail screen
 // need. Without this the PDF claimed the lines were unavailable.
 return voucherLedgerRows(v.id).map(l=>({
  a:l.a,
  d:l.desc||"",
  m:Math.abs(Number(l.dr)||0)+Math.abs(Number(l.cr)||0),
  x:0,
  derived:true,
 }));
}

function editV(id){if(!can("edit"))return;const v=S.vch.find(x=>x.id==id);if(!v)return;if(v.manager_read_only){toast("السندات المستوردة محفوظة كسجل تاريخي ولا يمكن تعديلها");return}vForm(v.dir,{...v,ln:voucherSavedLines(v).map(l=>({...l})),ac:voucherAccounts(v).map(a=>({...a}))})}
/* ===== inventory ===== */
function resetStockFilters(){SF={wh:"",nm:"",b1:"",b2:"",q1:"",q2:"",grp:""};render()}
function vStock(){return factoryRenderStockScreen();}

function manualStockMoveForm(){
 if(!can("edit"))return;
 const itemOptions=U(S.items.filter(i=>i.active!==false),i=>'<option value="'+i.id+'">'+factoryEsc(i.name)+'</option>');
 const warehouseOptions=U(S.wh.filter(w=>w.active!==false&&!w.isGroup),w=>'<option value="'+w.id+'">'+factoryEsc(whName(w.id))+'</option>');
 const accountOptions=U(S.accts.filter(a=>a.active!==false&&!a.isGroup),a=>'<option value="'+a.id+'">'+factoryEsc(a.name)+'</option>');
 sh('<h3>حركة مخزون يدوية</h3><p class="mu">تُرحّل الحركة إلى قاعدة البيانات وتُحدّث تكلفة المخزون والقيود المحاسبية في معاملة واحدة.</p>'+
 '<label>نوع الحركة</label><select id="sm-kind" onchange="stockMoveKindChanged()"><option value="receipt">إضافة رصيد / وارد</option><option value="issue">صرف مخزون</option><option value="transfer">تحويل بين مخزنين</option><option value="count">تسوية جرد فعلي</option></select>'+
 '<label>الصنف</label><select id="sm-item" onchange="stockMoveFillVariants()">'+itemOptions+'</select>'+
 '<div id="sm-variant-wrap"><label>اللون / المقاس (اختياري)</label><select id="sm-variant"></select></div>'+
 '<label>المخزن المصدر</label><select id="sm-warehouse">'+warehouseOptions+'</select>'+
 '<div id="sm-destination-wrap" hidden><label>المخزن المحول إليه</label><select id="sm-destination">'+warehouseOptions+'</select></div>'+
 '<div id="sm-quantity-wrap"><label>الكمية</label><input id="sm-quantity" type="number" min="0.0001" step="0.0001" placeholder="الكمية"></div>'+
 '<div id="sm-count-wrap" hidden><label>الكمية الفعلية بعد الجرد</label><input id="sm-counted" type="number" min="0" step="0.0001" placeholder="الكمية الموجودة فعليًا"></div>'+
 '<div id="sm-cost-wrap"><label>تكلفة الوحدة</label><input id="sm-unit-cost" type="number" min="0" step="0.000001" placeholder="تكلفة الوحدة"></div>'+
 '<div id="sm-contra-wrap"><label>الحساب المقابل (اختياري)</label><select id="sm-contra"><option value="">الحساب الافتراضي حسب نوع الحركة</option>'+accountOptions+'</select></div>'+
 '<label>تاريخ الحركة</label><input id="sm-date" type="date" value="'+td()+'">'+
 '<label>رقم مرجعي (اختياري)</label><input id="sm-reference" maxlength="60" placeholder="رقم إذن الإضافة أو الصرف">'+
 '<label>ملاحظات</label><textarea id="sm-notes" rows="2"></textarea>'+
 '<p id="sm-error" class="mu" role="status"></p><div class="row"><button onclick="saveManualStockMove()">حفظ الحركة</button>'+bk+'</div>');
 stockMoveFillVariants();stockMoveKindChanged();
}
function stockMoveFillVariants(){
 const item=it_(Number($("#sm-item")?.value)),select=$("#sm-variant");if(!select)return;
 const variants=(item?.variants||[]).filter(v=>v.is_active!==false);
 select.innerHTML=U(variants,v=>'<option value="'+v.id+'">'+factoryEsc([v.colour,v.size].filter(Boolean).join(' / ')||v.v||v.code||'افتراضي')+'</option>');
 // Colour and size are optional: an item that has no variants posts the
 // movement without one, so the field is hidden rather than left empty.
 const wrap=$("#sm-variant-wrap");if(wrap)wrap.hidden=!variants.length;
}
function stockMoveKindChanged(){
 const kind=$("#sm-kind")?.value||"receipt";
 const setHidden=(id,hidden)=>{const node=$("#"+id);if(node)node.hidden=hidden};
 setHidden("sm-destination-wrap",kind!=="transfer");
 setHidden("sm-count-wrap",kind!=="count");
 setHidden("sm-quantity-wrap",kind==="count");
 setHidden("sm-cost-wrap",kind!=="receipt");
 setHidden("sm-contra-wrap",kind==="transfer");
}
async function saveManualStockMove(){
 if(!can("edit"))return;
 const errorNode=$("#sm-error"),kind=$("#sm-kind")?.value,item=it_(Number($("#sm-item")?.value));
 const variantId=Number($("#sm-variant")?.value)||null,warehouseId=Number($("#sm-warehouse")?.value);
 const quantity=Number($("#sm-quantity")?.value),counted=Number($("#sm-counted")?.value);
 const unitCost=Number($("#sm-unit-cost")?.value);
 const date=$("#sm-date")?.value||td();
 if(!item||!warehouseId){if(errorNode)errorNode.textContent="اختر صنفًا ومخزنًا صحيحًا.";return}
 if(kind==="count"&&(!Number.isFinite(counted)||counted<0)){if(errorNode)errorNode.textContent="أدخل الكمية الفعلية بعد الجرد.";return}
 if(kind!=="count"&&(!Number.isFinite(quantity)||quantity<=0)){if(errorNode)errorNode.textContent="أدخل كمية أكبر من صفر.";return}
 if(kind==="receipt"&&(!Number.isFinite(unitCost)||unitCost<0)){if(errorNode)errorNode.textContent="أدخل تكلفة وحدة صحيحة.";return}
 const toWarehouseId=Number($("#sm-destination")?.value)||0;
 if(kind==="transfer"&&(!toWarehouseId||toWarehouseId===warehouseId)){if(errorNode)errorNode.textContent="اختر مخزنًا مختلفًا للتحويل إليه.";return}
 const button=(ACT||document).querySelector("#sm-error")?.parentElement?.querySelector("button");
 if(button)button.disabled=true;
 if(errorNode)errorNode.textContent="جارٍ ترحيل الحركة والتحقق من الرصيد...";
 try{
  const {apiJson}=await import("./supabase.js?v=30");
  const {hydrateLegacyState}=await import("./read-bridge.js?v=17");
  const payload={kind,item_id:Number(item.cloudId||item.id),variant_id:variantId,warehouse_id:warehouseId,
   to_warehouse_id:kind==="transfer"?toWarehouseId:null,quantity:kind==="count"?null:quantity,
   counted_quantity:kind==="count"?counted:null,unit_cost:kind==="receipt"?unitCost:null,
   movement_date:date,reference:$("#sm-reference")?.value.trim()||"",notes:$("#sm-notes")?.value.trim()||"",
   contra_account_id:Number($("#sm-contra")?.value)||null,idempotency_key:"stock-manual:"+crypto.randomUUID()};
  const {data,error}=await apiJson("/inventory/movements/manual",{method:"POST",body:JSON.stringify(payload)});
  if(error)throw error;
  await hydrateLegacyState({fresh:true});
  toast("تم حفظ حركة المخزون وتحديث الأرصدة. تكلفة الحركة: "+f(data?.total_cost||0)+" ج.م");
  cl();render();
 }catch(error){
  console.error("Manual stock movement failed:",error);
  if(errorNode)errorNode.textContent=arError(error, "تعذر حفظ الحركة. لم يتم اعتمادها.");
  if(button)button.disabled=false;
 }
}
async function refreshInventoryMasters(){
 const {hydrateLegacyState}=await import("./read-bridge.js?v=17");await hydrateLegacyState({fresh:true});
}
async function editItemVariant(itemId,variantId){
 if(!window.factoryCanManageItemGroups?.())return toast("لا تملك صلاحية إدارة بيانات الأصناف");
 const item=it_(itemId),variant=(item?.variants||[]).find(v=>Number(v.id)===Number(variantId));if(!variant)return;
 const colour=prompt("اللون",variant.colour||"");if(colour===null)return;
 const size=prompt("المقاس",variant.size||"");if(size===null)return;
 const barcode=prompt("الباركود",variant.barcode||"");if(barcode===null)return;
 const active=confirm("اضغط موافق لإبقاء المتغير نشطًا، أو إلغاء لإيقافه. إيقاف متغير له رصيد متاح مرفوض.");
 try{if(typeof window.__factoryInventoryMutation!=="function")throw new Error("خدمة تعديل بيانات المخزون غير جاهزة");const updated=await window.__factoryInventoryMutation("/inventory/items/"+itemId+"/variants/"+variantId,"PATCH",{colour,size,barcode,is_active:active});if(updated===false)return;await refreshInventoryMasters();itemForm(itemId);toast("تم تحديث المتغير");}
 catch(e){toast(arError(e, "تعذر تحديث المتغير"));}
}
function recalc(){if(window.__factoryDatabaseFirstReady){toast("إعادة احتساب المخزون محليًا غير مسموحة؛ أرصدة المخزون تُقرأ من قاعدة البيانات وحركاتها المعتمدة.");return}S.items.forEach(i=>{i.st={};i.val=0});S.mv.forEach(m=>{const i=it_(m.iid);if(i){i.st[m.v]=(i.st[m.v]||0)+m.q;i.val+=m.val}});sv();toast("تمت إعادة احتساب الأصناف (لا تتأثر الفواتير المنتهية)");render()}
function itemForm(id){if(id&&!can("edit"))return;const i=id?it_(id):null;IM=i?i.img:"";sh(`<h3>${i?"تحرير صنف":"صنف مخزون جديد"}</h3><input id="a1" placeholder="اسم الصنف: قماش جيرسي" value="${i?i.name:""}"><input id="a8" placeholder="الموديل: Tommy 2026" value="${i?i.model||"":""}"><div class="row"><input id="a2" dir="ltr" placeholder="الرمز: FB001" value="${i?i.sku:""}"><input id="a9" list="units" placeholder="الوحدة: متر" value="${i?i.unit:''}"></div><label>مجموعة الصنف</label><select id="a10"><option value="">بدون مجموعة</option>${U(S.itemGroups||[],g=>`<option value="${g.id}" ${i&&String(i.groupId||"")===String(g.id)?"selected":""}>${factoryEsc(g.name_ar||g.name||"")}</option>`)}</select><label>المخزن الافتراضي</label><select id="a0"><option value="" ${!i||!i.wh?"selected":""}>اختر المخزن الافتراضي</option>${U(S.wh.filter(w=>!w.isGroup&&(w.active||(i&&i.wh==w.id))),w=>`<option value="${w.id}" ${i&&i.wh==w.id?"selected":""}>${whName(w.id)}${w.active?"":" (غير نشط)"}</option>`)}</select><div class="row"><input id="a3" type="number" placeholder="سعر الشراء: 90" value="${i?i.buy:""}"><input id="a4" type="number" placeholder="سعر القطاعي: 250" value="${i?i.retail:""}"><input id="a5" type="number" placeholder="سعر الجملة: 190" value="${i?i.wholesale:""}"></div><div class="row"><button class="g" onclick="$('#a4').value=Math.round(+$('#a3').value*(1+S.pct.r/100)*100)/100;$('#a5').value=Math.round(+$('#a3').value*(1+S.pct.w/100)*100)/100">اقتراح السعر (قطاعي ${S.pct.r}% / جملة ${S.pct.w}%)</button></div>${i?"":`<input id="a6" type="number" placeholder="رصيد افتتاحي بالوحدة: 100">`}${i?`<div class="card"><b>متغيرات اللون والمقاس</b>${U(i.variants||[],v=>`<div class="row sp"><span>${factoryEsc([v.colour,v.size].filter(Boolean).join(" / ")||v.code||"متغير")} — ${factoryEsc(v.barcode||"بدون باركود")}</span><button type="button" class="g" onclick="editItemVariant(${i.id},${v.id})">تعديل / إيقاف</button></div>`)}</div>`:""}<label>صورة الموديل</label><input type="file" accept="image/*" onchange="pick(this,v=>IM=v)">${IM?`<img src="${IM}" width="60">`:""}<datalist id="units">${U((S.units||[]).filter(u=>u.is_active!==false),u=>`<option value="${factoryEsc(u.name_ar||u.name)}"></option>`)}<option>متر</option><option>كيلو</option><option>توب</option><option>قطعة</option></datalist><div class="row fpage-actions"><button onclick="saveItem(${id||0})">حفظ</button>${bk}</div>`)}
function saveItem(id){if(id&&!can("edit"))return;const n=$("#a1").value.trim();if(!n)return;const o={name:n,sku:$("#a2").value.trim().replace(/[^\x20-\x7e]/g,""),unit:$("#a9").value||"قطعة",model:$("#a8")?$("#a8").value.trim():"",wh:+$("#a0").value,groupId:+$("#a10")?.value||0,buy:+$("#a3").value||0,retail:+$("#a4").value||0,wholesale:+$("#a5").value||0,img:IM};
 if(!o.wh){toast("اختر المخزن الافتراضي");return}
 if(id){const current=it_(id);if(!o.sku)o.sku=current.sku||"IT"+Number(id).toString(36).toUpperCase();Object.assign(current,o)}else{const itemId=uid();if(!o.sku)o.sku="IT"+itemId.toString(36).toUpperCase();const i={id:itemId,...o,st:{},val:0};S.items.push(i);const q=+$("#a6").value||0;if(q){const c=q*o.buy;stk(td(),i,"-",q,c,"رصيد افتتاحي",0,i.id,"je",o.wh);post(td(),"OP-"+i.id,"رصيد افتتاحي صنف",[{a:ak("inv"),dr:c},{a:ak("cap"),cr:c}],"je",i.id)}}sv();cl()}
function wForm(){sh(`<h3>المخازن ومواقع التخزين</h3><p class="muted">كل مخزن له رصيد مستقل. تغيير الاسم لا يغيّر أرصدة المخزون أو الحركات التاريخية.</p>${U(S.wh,w=>`<div class="row sp">📁 ${whPath(w.id)} <button class="g" onclick="editWh(${w.id})">تعديل الاسم</button></div>`)}<input id="wn" placeholder="مخزن فرعي جديد: إكسسوارات"><div class="row fpage-actions"><button onclick="addWh()">إضافة</button>${bk}</div>`)}
function editWh(id){if(!can("edit"))return;const w=S.wh.find(x=>x.id==id);if(!w)return;sh(`<h3>تعديل اسم المخزن الفرعي</h3><input id="wn2" value="${whPath(w.id)}" placeholder="اسم المخزن"><div class="row fpage-actions"><button onclick="saveWh(${id})">حفظ</button>${bk}</div>`)}
async function saveWh(id){
 if(!can("edit"))return;
 const w=S.wh.find(x=>String(x.id)===String(id)),field=$("#wn2");
 if(!w){toast("المخزن غير موجود أو لم تعد بياناته محملة");return}
 if(!field){toast("تعذر العثور على حقل اسم المخزن. افتح شاشة التعديل مرة أخرى ثم حاول");return}
 const n=String(field.value||"").trim();
 if(!n){toast("اكتب اسم المخزن");field.focus();return}
 if(S.wh.some(x=>String(x.id)!==String(id)&&String(x.name||"").trim()===n)){toast("اسم المخزن موجود بالفعل");return}
 if(!guard())return;
 try{
  const {apiJson}=await import("./supabase.js?v=30");
  const {data,error}=await apiJson("/inventory/warehouses/"+Number(w.cloudId||w.id),{
   method:"PATCH",body:JSON.stringify({name:n,name_ar:n})
  });
  if(error)throw error;
  w.name=data?.name||n;w.name_ar=data?.name_ar||n;
  if(data?.id!=null)w.cloudId=String(data.id);
  toast("تم تعديل اسم المخزن");cl();
 }catch(error){
  toast(arError(error,"تعذر تعديل اسم المخزن. لم يتم اعتماد أي تغيير"));
 }
}
function addWh(){const n=$("#wn").value.trim();if(!n)return;if(S.wh.some(w=>w.name==n)){toast("المخزن موجود بالفعل");return}if(!guard())return;S.wh.push({id:uid(),name:n});sv();cl()}
function woForm(){sh(`<h3>هالك مخزون</h3><label>الصنف</label><select id="wi" onchange="wvr();if($('#ww'))$('#ww').value=it_(+this.value)?.wh||S.wh[0]?.id">${U(S.items,i=>`<option value="${i.id}">${i.name}</option>`)}</select><select id="wv"></select><label>المخزن</label><select id="ww">${U(S.wh,w=>`<option value="${w.id}">${whName(w.id)}</option>`)}</select><input id="wq" type="number" placeholder="الكمية الهالكة: 5"><input id="wd" placeholder="السبب: قص خاطئ"><input id="wdt" type="date" value="${td()}"><label>تحميل الهالك على</label><select id="wp"><option value="0">حساب هالك مخزن (مصروف)</option>${U(S.po.filter(o=>o.st<2),o=>`<option value="${o.id}">أمر إنتاج ${o.no} (يُضاف لتكلفته)</option>`)}</select><div class="row fpage-actions"><button onclick="saveWo()">حفظ</button>${bk}</div>`);wvr()}
const wvr=()=>$("#wv").innerHTML=U(Object.keys(it_(+$("#wi").value).st),k=>`<option>${k}</option>`);
async function saveWo(){
 const lockKey="saveWo:"+String(CUR?.id||"form");if(!lockFactorySave(lockKey))return;
 try{
  const i=it_(+$("#wi").value),q=+$("#wq").value,d=$("#wdt").value||td(),po=+$("#wp").value,warehouseId=+$("#ww").value||i?.wh;
  if(!i||!(q>0)){toast("حدد الصنف واكتب كمية هالك صحيحة");return}
  const c=avAt(i,warehouseId)*q,id=uid(),ref="WO-"+pad(S.wo.length+1),o=po?S.po.find(x=>String(x.id)===String(po)):null;
  if(po&&!o){toast("أمر الإنتاج المحدد غير موجود");return}
  const ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),oldWc=o?Number(o.wc)||0:0;
  if(!post(d,ref,"هالك مخزن "+$("#wd").value,[{a:o?ak("wip"):ak("waste"),dr:c},{a:ak("inv"),cr:c}],"wo",id)){toast("تعذر ترحيل قيد الهالك؛ لم يتم تغيير المخزون");return}
  stk(d,i,$("#wv").value,-q,-c,"هالك "+ref+(o?" على "+o.no:"")+": "+$("#wd").value,0,id,"wo",warehouseId);
  if(o)o.wc=oldWc+c;
  const record={id,ts:Date.now(),ref,c,desc:$("#wd").value,po:po||0};S.wo.push(record);
  const addedLedger=S.L.filter(x=>!ledgerBefore.has(x)),addedMoves=S.mv.filter(x=>!movesBefore.has(x));
  const saved=await persistFactoryMutation(()=>{const at=S.wo.indexOf(record);if(at>=0)S.wo.splice(at,1);rollbackFactoryRows(addedLedger,addedMoves);if(o)o.wc=Math.max(0,(Number(o.wc)||0)-c)});
  if(!saved){toast("تعذر حفظ الهالك في قاعدة البيانات؛ تم إلغاء أثر العملية وإبقاء النموذج مفتوحًا");return}
  cl();
 }finally{unlockFactorySave(lockKey)}
}

/* ===== production orders ===== */
const subsOf=()=>Object.entries(PS.grid).filter(([k,q])=>q>0).map(([v,qty])=>({v,qty}));
function editPO(id){if(!can("edit"))return;const o=S.po.find(x=>String(x.id)===String(id));if(!o)return;if(o.manager_read_only){toast("أوامر الإنتاج المستوردة محفوظة كسجل تاريخي ولا يمكن تعديلها");return}if(Number(o.st)!==0){toast("يمكن تعديل أمر الإنتاج قبل بدء التنفيذ فقط. بعد بدء الصرف أو الاستلام استخدم الإلغاء الآمن ثم أنشئ أمرًا بديلاً.");return}poForm(o)}
function poForm(pre){pre=pre||{};const fw=FW();PS={mats:(pre.mats||[]).map(m=>({iid:m.iid,qty:m.qty,wh:m.wh||it_(m.iid)?.wh||0,variantId:m.variantId||null})),x:(pre.x||[]).map(x=>({...x})),grid:{},cs:[],zs:[],edit:pre.id||0};(pre.subs||[]).forEach(s=>{PS.grid[s.v]=s.qty;const[c,z]=s.v=="-"?["",""]:s.v.split(" / ");if(c&&!PS.cs.includes(c))PS.cs.push(c);if(z&&!PS.zs.includes(z))PS.zs.push(z)});
 sh(`<h3>أمر إنتاج ${pre.id?"— تعديل "+pre.no:"جديد"}</h3><div class="row"><select id="cm" onchange="$('#cd').style.display=this.value=='m'?'block':'none'"><option value="a">كود تلقائي</option><option value="m">كود يدوي</option></select><input id="cd" placeholder="الكود: PO-0010" style="display:none"></div><label>البيان</label><input id="pdsc" placeholder="مثال: جاكيت Tommy" value="${pre.desc||""}"><div class="row doc-row"><div><label>تاريخ الأمر</label><input id="pdate" type="date" value="${pre.date||td()}"></div><div><label>تاريخ الاستحقاق</label><input id="pdue" type="date" value="${pre.due||""}"></div></div>
 <label>الصنف منتهي الصنع + المخزن الفرعي للاستلام</label><div class="row"><input id="pin" list="pil" placeholder="اسم الصنف (جديد أو موجود): جاكيت وتربروف" value="${pre.iname||""}"><select id="pwh">${U(S.wh,w=>`<option value="${w.id}" ${(pre.wh||fw)==w.id?"selected":""}>${whName(w.id)}</option>`)}</select></div><datalist id="pil">${U(S.items.filter(i=>i.wh==fw),i=>`<option value="${i.name}">`)}</datalist>
 <label>الألوان والمقاسات وعدد القطع (اضغط «تطبيق» ليتوزع العدد على كل لون ومقاس)</label><div class="row"><input id="pcs" placeholder="الألوان: أحمر، أسود، أبيض"><input id="pzs" placeholder="المقاسات: S, M, L, XL"><input id="pcn" type="number" placeholder="عدد القطع لكل خلية: 10"><button onclick="applyG()">تطبيق</button></div><div id="pg"></div>
 <label>المواد الخام والمستلزمات — اختر المخزن ثم الصنف والكمية</label><div class="row production-material-entry"><select id="materialWarehouse" onchange="fillProductionMaterialItems()">${U(S.wh.filter(w=>w.id!=fw),w=>`<option value="${w.id}">${whName(w.id)}</option>`)}</select><select id="materialItem"></select><input id="materialQty" type="number" min="0.001" step="0.001" placeholder="الكمية"><button type="button" onclick="addProductionMaterial()">+</button></div>
 <label>إضافة تكلفة غير مخزونة (تطريز / شحن / مصروفات تصنيع ...)</label><div class="row"><select id="xa"><option value="">— اختر حساب التكلفة —</option>${U(S.accts.filter(a=>a.t=="X"),a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="xn" placeholder="البيان: تطريز شعار"><input id="xm" type="number" placeholder="المبلغ: 5400"><button onclick="addX()">+</button></div><div id="pl"></div><div class="row fpage-actions"><button onclick="savePO()">حفظ</button>${bk}</div>`);drawP();fillProductionMaterialItems()}
const sp_=s=>s.split(/[,،\s]+/).map(x=>x.trim()).filter(Boolean);
function applyG(){const c=sp_($("#pcs").value),z=sp_($("#pzs").value),n=+$("#pcn").value||0;c.forEach(x=>{if(!PS.cs.includes(x))PS.cs.push(x)});z.forEach(x=>{if(!PS.zs.includes(x))PS.zs.push(x)});const cs=PS.cs.length?PS.cs:[""],zs=PS.zs.length?PS.zs:[""];cs.forEach(a=>zs.forEach(b=>{PS.grid[vk(a,b)]=n}));clr(["pcs","pzs","pcn"]);drawP()}
function setG(e){PS.grid[e.dataset.k]=+e.value||0;$("#gt").textContent=subsOf().reduce((a,s)=>a+s.qty,0)}
function addM(w){const q=+$("#mq"+w).value;if(!q)return;PS.mats.push({iid:+$("#ms"+w).value,qty:q});$("#mq"+w).value="";drawP()}
function addX(){const m=+$("#xm").value;if(!m)return;const a=+$("#xa").value;if(!a){toast("اختر حساب التكلفة أولًا");return}PS.x.push({a,amt:m,note:$("#xn").value.trim()});clr(["xm","xn"]);drawP()}
function drawP(){const cs=PS.cs.length?PS.cs:[""],zs=PS.zs.length?PS.zs:[""];$("#pg").innerHTML=`<table><tr><th>اللون \\ المقاس</th>${U(zs,z=>`<th>${z||"الكمية"}</th>`)}</tr>${U(cs,c=>`<tr><th>${c||"—"}</th>${U(zs,z=>`<td><input type="number" data-k="${vk(c,z)}" value="${PS.grid[vk(c,z)]||""}" placeholder="0" style="margin:0;width:70px" onchange="setG(this)"></td>`)}</tr>`)}</table><b>إجمالي القطع: <span id="gt">${subsOf().reduce((a,s)=>a+s.qty,0)}</span></b>`;
 $("#pl").innerHTML=`<div class="card"><b>المواد</b>${U(PS.mats,(m,i)=>`<div class="row sp"><span>${it_(m.iid).name}: ${qf(m.qty)} ${it_(m.iid).unit} ≈ ${f(av(it_(m.iid))*m.qty)}</span><button class="d" onclick="PS.mats.splice(${i},1);drawP()">✕</button></div>`)}<br><b>تكاليف غير مخزونة</b>${U(PS.x,(x,i)=>`<div class="row sp"><span>${an(x.a)} — ${x.note||""}: ${f(x.amt)}</span><button class="d" onclick="PS.x.splice(${i},1);drawP()">✕</button></div>`)}<br><b>الإجمالي التقديري: ${f(PS.mats.reduce((a,m)=>a+av(it_(m.iid))*m.qty,0)+PS.x.reduce((a,x)=>a+x.amt,0))}</b></div>`}
async function adv(id){
 const lockKey="adv:"+String(id);if(!lockFactorySave(lockKey))return;
 try{
  const o=S.po.find(x=>String(x.id)===String(id));if(!o||Number(o.st)!==0){toast("أمر الإنتاج غير موجود أو تم بدء تنفيذه بالفعل");return}
  if((o.mats||[]).some(m=>!it_(m.iid)||!Number.isFinite(Number(m.qty))||Number(m.qty)<=0)){toast("توجد مادة خام أو كمية غير صالحة في أمر الإنتاج؛ لم يتم الترحيل");return}
  const requestedByWarehouse=new Map();
  (o.mats||[]).forEach(m=>{const item=it_(m.iid),warehouseId=Number(m.wh||item?.wh||0),key=String(item?.id)+"|"+String(warehouseId),entry=requestedByWarehouse.get(key)||{item,warehouseId,qty:0};entry.qty+=Number(m.qty)||0;requestedByWarehouse.set(key,entry)});
  for(const entry of requestedByWarehouse.values()){
   const available=stockAt(entry.item,entry.warehouseId);
   if(entry.qty>available+.000001){toast("الكمية المطلوبة من "+entry.item.name+" في "+whName(entry.warehouseId)+" ("+qf(entry.qty)+") أكبر من المتاح ("+qf(available)+")؛ لم يبدأ التنفيذ");return}
  }
  const d=td(),materialEffects=[],Ls=[],ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),oldMatCost=Number(o.matCost)||0,oldStatus=o.st;let matCost=0;
  for(const entry of requestedByWarehouse.values()){
   const variants=new Map();
   (S.mv||[]).forEach(move=>{
    if(String(move.iid)!==String(entry.item.id)||Number(move.wh||entry.item.wh||0)!==Number(entry.warehouseId))return;
    const variant=String(move.v||"-");variants.set(variant,(variants.get(variant)||0)+(Number(move.q)||0));
   });
   let remaining=entry.qty;
   const candidates=[...variants.entries()].filter(([,qty])=>qty>.000001).sort((a,b)=>b[1]-a[1]);
   for(const [variant,available] of candidates){
    if(remaining<=.000001)break;
    const qty=Math.min(remaining,available),cost=avAt(entry.item,entry.warehouseId)*qty;
    materialEffects.push({i:entry.item,w:entry.warehouseId,v:variant,qty,cost});
    matCost+=cost;Ls.push({a:ak("inv"),cr:cost});remaining-=qty;
   }
   if(remaining>.000001){toast("تعذر تحديد أرصدة الألوان والمقاسات المتاحة للصنف "+entry.item.name+"؛ لم يبدأ التنفيذ");return}
  }
  (o.x||[]).forEach(x=>Ls.push({a:x.a,cr:x.amt,desc:x.note}));Ls.push({a:ak("wip"),dr:matCost+(o.x||[]).reduce((a,x)=>a+(Number(x.amt)||0),0)});
  if(!post(d,o.no,"بدء أمر إنتاج",Ls,"po",o.id,o.ts)){toast("تعذر ترحيل صرف خامات أمر الإنتاج؛ لم تتغير كميات المخزون");return}
  materialEffects.forEach(m=>stk(d,m.i,m.v,-m.qty,-m.cost,"صرف خامات "+o.no,0,o.id,"po",m.w));o.matCost=matCost;o.st=1;
  const addedLedger=S.L.filter(x=>!ledgerBefore.has(x)),addedMoves=S.mv.filter(x=>!movesBefore.has(x));
  const saved=await persistFactoryMutation(()=>{rollbackFactoryRows(addedLedger,addedMoves);if(o.st===1)o.st=oldStatus;if(Number(o.matCost)===matCost)o.matCost=oldMatCost});
  if(!saved){toast("تعذر حفظ بدء التنفيذ؛ تم إرجاع صرف الخامات وحالة الأمر");return}
  render();
 }finally{unlockFactorySave(lockKey)}
}
function xForm(id){sh(`<h3>إضافة تكلفة غير مخزونة</h3><select id="xa"><option value="">— اختر حساب التكلفة —</option>${U(S.accts.filter(a=>a.t=="X"),a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="xn" placeholder="البيان: شحن للمصبغة"><input id="xm" type="number" placeholder="المبلغ: 700"><div class="row fpage-actions"><button onclick="saveX(${id})">حفظ</button>${bk}</div>`)}
async function saveX(id){
 const lockKey="saveX:"+String(id);if(!lockFactorySave(lockKey))return;
 try{
  const o=S.po.find(x=>x.id==id),a=+$("#xa").value,m=+$("#xm").value,note=$("#xn").value.trim();if(!o||!(m>0))return;if(!a){toast("اختر حساب التكلفة أولًا");return}
  const extra={a,amt:m,note},ledgerBefore=new Set(S.L);
  if(o.st>=1&&!post(td(),o.no,"تكلفة إضافية",[{a:ak("wip"),dr:m},{a,cr:m,desc:note}],"po",o.id)){toast("تعذر ترحيل التكلفة الإضافية؛ لم يتم حفظها");return}
  o.x=o.x||[];o.x.push(extra);const addedLedger=S.L.filter(x=>!ledgerBefore.has(x));
  const saved=await persistFactoryMutation(()=>{const at=o.x.indexOf(extra);if(at>=0)o.x.splice(at,1);rollbackFactoryRows(addedLedger,[])});
  if(!saved){toast("تعذر حفظ التكلفة الإضافية؛ تم إلغاء القيد وإبقاء النموذج مفتوحًا");return}
  cl();
 }finally{unlockFactorySave(lockKey)}
}
/* ===== employees ===== */
function vEmp(){return factoryRenderEmployeeScreen();}

const EMPLOYEE_PERMISSION_SCREEN_IDS=["home","bank","rc","py","cust","supp","sale","sret","pur","pret","stock","prod","coa","je","tl","emp","rep","statements","ai","set"];
function employeePermissionScreens(){
 const allowed=new Set(EMPLOYEE_PERMISSION_SCREEN_IDS);
 return T.filter(([screen])=>allowed.has(screen));
}
function employeeScreenAccess(e){
 const saved=e?.screenAccess;
 if(saved&&typeof saved==="object")return Object.fromEntries(employeePermissionScreens().map(([screen])=>[screen,["read","write"].includes(saved[screen])?saved[screen]:"none"]));
 const permissions=e?.perm||[];
 return Object.fromEntries(employeePermissionScreens().map(([screen])=>{
  const legacyScreen=screen==="statements"?"rep":screen;
  return [screen,permissions.includes(legacyScreen)?(permissions.includes("edit")?"write":"read"):"none"];
 }));
}
function setEmployeeScreenAccess(screen,mode,checked){
 const boxes=[...document.querySelectorAll('.employee-screen-choice[data-screen="'+screen+'"]')];
 boxes.forEach(box=>{box.checked=!!checked&&box.dataset.mode===mode;});
}
function readEmployeeScreenAccessForm(){
 return Object.fromEntries(employeePermissionScreens().map(([screen])=>{
  const selected=document.querySelector('.employee-screen-choice[data-screen="'+screen+'"]:checked');
  return [screen,selected?.dataset.mode||"none"];
 }));
}
function renderEmployeeScreenAccess(access){
 document.querySelectorAll(".employee-screen-choice").forEach(box=>{box.checked=access[box.dataset.screen]===box.dataset.mode;});
}
function applyEmployeePermissionTemplate(key){
 const permissions=EMP_PERMISSION_TEMPLATES[key];if(!permissions)return;
 const screens=permissions.filter(value=>value!=="edit"&&value!=="del");
 const mode=permissions.includes("edit")?"write":"read";
 const access=Object.fromEntries(employeePermissionScreens().map(([screen])=>[screen,screens.includes(screen)||(screen==="statements"&&screens.includes("rep"))?mode:"none"]));
 renderEmployeeScreenAccess(access);
 const remove=$("#e-delete");if(remove)remove.checked=permissions.includes("del");
 const message=$("#er");if(message)message.textContent="تم تطبيق القالب. راجع صلاحية كل شاشة وصلاحية الحذف المنفصلة ثم اضغط حفظ.";
}
function employeeCloudPermissions(selected,screenAccess){
 const allowed=new Set(EMPLOYEE_PERMISSION_SCREEN_IDS);
 const normalizedScreenAccess=Object.fromEntries(Object.entries(screenAccess||{}).filter(([screen])=>allowed.has(screen)));
 const writable=Object.values(normalizedScreenAccess).includes("write");
 return {
  invoices:selected.some(x=>["sale","sret","pur","pret","rc","py"].includes(x)),
  inventory:selected.includes("stock"),customers:selected.includes("cust"),suppliers:selected.includes("supp"),
  production:selected.includes("prod"),reports:selected.some(x=>["rep","tl","ai","statements"].includes(x)),
  settings:selected.some(x=>["set","coa","je","bank"].includes(x)),
  team:selected.includes("emp"),
  edit:writable,delete:selected.includes("del")&&writable,selected:[...selected],
  screen_access:normalizedScreenAccess
 };
}
function eForm(id){
 if(id&&!can("edit"))return;const e=id?S.emp.find(x=>x.id==id):null;if(id&&!e)return;const screenAccess=employeeScreenAccess(e);idImg=e?e.img||"":"";
 const escE=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
 let h="<h3>"+(e?"تعديل بيانات موظف":"تعيين موظف")+"</h3><input id=\"e1\" placeholder=\"اسم الموظف\" value=\""+escE(e?.name)+"\"><input id=\"e2\" type=\"tel\" dir=\"ltr\" placeholder=\"رقم التليفون 1 (اختياري)\" value=\""+escE(e?.p1)+"\"><input id=\"e3\" type=\"tel\" dir=\"ltr\" placeholder=\"رقم التليفون 2 (اختياري)\" value=\""+escE(e?.p2)+"\">"+addrF(e||{})+"<label>صورة البطاقة (اختياري)</label><input type=\"file\" accept=\"image/*\" onchange=\"pick(this,v=>idImg=v)\">";
 if(!e)h+="<div class=\"card\"><label><input type=\"checkbox\" id=\"e-account\" onchange=\"toggleEmployeeAccount()\"> إنشاء حساب دخول للموظف</label><div id=\"e-account-fields\" hidden><label>اسم المستخدم</label><input id=\"e-username\" dir=\"ltr\" autocomplete=\"off\" placeholder=\"3 إلى 40 حرفًا\"><label>كلمة المرور الأولية</label><input id=\"e-password\" type=\"password\" dir=\"ltr\" autocomplete=\"new-password\" minlength=\"10\" maxlength=\"128\" placeholder=\"10 أحرف على الأقل\"><label>تأكيد كلمة المرور</label><input id=\"e-password-confirm\" type=\"password\" dir=\"ltr\" autocomplete=\"new-password\" minlength=\"10\" maxlength=\"128\"><p class=\"mu\">سيتم إنشاء الحساب فورًا. الموظف يدخل باسم المستخدم وكلمة المرور، ويمكنه تغيير كلمة المرور بعد الدخول.</p></div></div>";
 h+='<div class="employee-access-level"><label>قالب جاهز للصلاحيات</label><select id="e-template" onchange="applyEmployeePermissionTemplate(this.value)"><option value="">اختر قالبًا أو خصص يدويًا</option><option value="sales">مبيعات</option><option value="purchasing">مشتريات</option><option value="warehouse">مخازن</option><option value="production">إنتاج</option><option value="accountant">محاسب</option><option value="viewer">مشاهدة فقط</option><option value="operations">إدارة تشغيل</option></select></div>';
 h+='<p class="mu employee-permission-model-note">حدد لكل شاشة مستوى واحدًا فقط: قراءة فقط أو قراءة / كتابة. صلاحية حذف الحركات منفصلة ولا تُمنح تلقائيًا مع الكتابة.</p>';
 h+='<div class="row employee-screen-heading"><b>صلاحيات الشاشات</b><button type="button" class="g" onclick="toggleAllEmployeePermissions(this)">تحديد الكل</button></div>';
 h+='<div class="employee-screen-permissions">'+U(employeePermissionScreens(),t=>'<div class="employee-screen-permission"><span>'+t[2]+'</span><label><input type="checkbox" class="employee-screen-choice" data-screen="'+t[0]+'" data-mode="read" onchange="setEmployeeScreenAccess(\''+t[0]+'\',\'read\',this.checked)" '+(screenAccess[t[0]]==="read"?"checked":"")+'> قراءة فقط</label><label><input type="checkbox" class="employee-screen-choice" data-screen="'+t[0]+'" data-mode="write" onchange="setEmployeeScreenAccess(\''+t[0]+'\',\'write\',this.checked)" '+(screenAccess[t[0]]==="write"?"checked":"")+'> قراءة / كتابة</label></div>')+'</div>';
 h+='<div class="row employee-global-permissions"><label><input type="checkbox" id="e-delete" '+(e&&(e.perm||[]).includes("del")?"checked":"")+'> حذف الحركات — صلاحية منفصلة</label></div>';
 h+='<p id="er" class="mu"></p><div class="row fpage-actions employee-form-actions"><button type="button" onclick="saveE('+(id||0)+')">حفظ</button>'+bk+'</div>';;sh(h);if(e)gvChg(e.city||"");
}
/* Read-write versus read-only is the only distinction most owners reason
   about, so it gets a single explicit control. It drives the two existing
   flags (edit / del) that the rest of the app already checks, which keeps the
   stored permission shape and the backend contract unchanged. */
function employeeAccessHtml(e){
 const perm=(e&&e.perm)||[];
 const writable=perm.includes("edit");
 return '<label>مستوى الصلاحية</label><select id="e-access" onchange="applyEmployeeAccess(this.value)">'
  +'<option value="rw"'+(writable?" selected":"")+'>قراءة وكتابة — إنشاء وتعديل المستندات</option>'
  +'<option value="ro"'+(!writable?" selected":"")+'>قراءة فقط — عرض التقارير دون أي تعديل</option>'
  +'</select>';
}
function applyEmployeeAccess(level){
 const ro=level==="ro";
 document.querySelectorAll('.pm').forEach(box=>{
  if(box.value!=="edit"&&box.value!=="del")return;
  box.checked=!ro;
  box.disabled=ro;
 });
 const note=$("#e-access-note");
 if(note)note.hidden=!ro;
}
function syncEmployeeAccess(){
 const boxes=[...document.querySelectorAll('.pm')].filter(b=>b.value==="edit"||b.value==="del");
 const writable=boxes.some(b=>b.checked);
 const select=$("#e-access");
 if(select)select.value=writable?"rw":"ro";
 const note=$("#e-access-note");
 if(note)note.hidden=writable;
}
function toggleEmployeeAccount(){const f=$g("#e-account-fields"),enabled=!!$g("#e-account")?.checked;if(f)f.hidden=!enabled;for(const el of [$g("#e-username"),$g("#e-password"),$g("#e-password-confirm")])if(el){el.required=enabled;el.setAttribute("aria-required",String(enabled));if(!enabled)el.value="";}}
function toggleAllEmployeePermissions(btn){
 const screens=employeePermissionScreens().map(([screen])=>screen);
 const all=screens.length>0&&screens.every(screen=>!!document.querySelector('.employee-screen-choice[data-screen="'+screen+'"]:checked'));
 screens.forEach(screen=>setEmployeeScreenAccess(screen,"read",!all));
 if(btn)btn.textContent=all?"تحديد الكل":"إلغاء تحديد الكل";
}
function assertEmployeeWriteOnline(){
 if(typeof navigator!=="undefined"&&navigator.onLine===false)throw new Error("انقطع الاتصال بالإنترنت. يمكنك تصفح البيانات، لكن حفظ الموظفين متوقف حتى عودة الاتصال.");
}
async function saveE(id){
 if(id&&!can("edit"))return;
 const n=$("#e1").value.trim(),a=$("#e2").value.trim(),b=$("#e3").value.trim();
 const old=id?S.emp.find(x=>x.id==id):null;
 if(!n){$("#er").textContent="اكتب اسم الموظف على الأقل";return;}
 if(!guard())return;
 if(typeof navigator!=="undefined"&&navigator.onLine===false){$("#er").textContent="انقطع الاتصال بالإنترنت. يمكنك تصفح البيانات، لكن حفظ الموظفين متوقف حتى عودة الاتصال.";return;}
 const screenAccess=readEmployeeScreenAccessForm();
 const selectedScreens=Object.entries(screenAccess).filter(([,mode])=>mode==="read"||mode==="write").map(([screen])=>screen);
 const hasWrite=Object.values(screenAccess).includes("write");
 const data={name:n,p1:a,p2:b,img:idImg,...rdA(),perm:[...selectedScreens,...(hasWrite?["edit"]:[]),...($("#e-delete")?.checked?["del"]:[])],screenAccess};
 const permissions=employeeCloudPermissions(data.perm,data.screenAccess);
 let authUserId=old?.authUserId||null;
 let username=old?.username||"";
 let employeeProfileId=old?.id||null;
 let imagePath=old?.idImagePath||"";
 try{
  const {supabase,getCurrentContext}=await import("./supabase.js?v=30");
  const ctx=await getCurrentContext();
  assertEmployeeWriteOnline();
  const companyId=ctx.company.id;
  const employeePayload={
   full_name:n,username,phone1:a,phone2:b,governorate:data.gov||"",
   city:data.city||"",address:data.adr||"",permissions,id_image_path:imagePath
  };
  if(!id&&$("#e-account")?.checked){
   username=$("#e-username").value.trim().toLowerCase();
   const password=$("#e-password").value;
   const passwordConfirm=$("#e-password-confirm").value;
   if(!username){$("#er").textContent="اسم المستخدم إجباري عند إنشاء حساب الدخول";return;}
   if(S.emp.some(x=>String(x.username||"").toLowerCase()===username)){$("#er").textContent="اسم المستخدم مستخدم بالفعل؛ اختر اسمًا آخر";return;}
   if(!/^[a-z0-9._-]{3,40}$/.test(username)){$("#er").textContent="اسم المستخدم من 3 إلى 40 حرفًا إنجليزيًا أو رقمًا أو . _ -";return;}
   if(password.length<10||password.length>128){$("#er").textContent="كلمة المرور يجب أن تكون من 10 إلى 128 حرفًا";return;}
   if(password!==passwordConfirm){$("#er").textContent="كلمتا المرور غير متطابقتين";return;}
   assertEmployeeWriteOnline();
   const {data:created,error}=await supabase.functions.invoke("create-employee-account",{
    body:{company_id:companyId,username,password,full_name:n,permissions,
     profile:{phone1:a,phone2:b,governorate:data.gov||"",city:data.city||"",address:data.adr||""}}
   });   if(error||created?.success!==true)throw new Error(created?.error||arError(error, "تعذر إنشاء الحساب"));
   authUserId=created.user_id;
   employeeProfileId=Number(created.employee_profile_id);
  }else if(old){
   assertEmployeeWriteOnline();
   const {error:profileError}=await supabase.rpc("update_employee_profile",{
    p_company_id:companyId,p_employee_id:old.id,p_payload:employeePayload
   });
   if(profileError)throw profileError;
   if(old.authUserId){
    assertEmployeeWriteOnline();
    const {error:permissionError}=await supabase.rpc("update_employee_permissions",{
     p_company_id:companyId,p_employee_id:old.authUserId,p_permissions:permissions
    });
    if(permissionError)throw permissionError;
   }
  }else{
   assertEmployeeWriteOnline();
   const {data:created,error}=await supabase.rpc("create_employee_profile",{
    p_company_id:companyId,p_payload:employeePayload
   });
   if(error)throw error;
   employeeProfileId=Number(created.id);
  }

  let imageUploadFailed=false;
  if(idImg&&String(idImg).startsWith("data:image/")&&employeeProfileId){
   try{
    const blob=await (await fetch(idImg)).blob();
    const ext=blob.type==="image/png"?"png":blob.type==="image/webp"?"webp":"jpg";
    imagePath=companyId+"/"+employeeProfileId+"/id-card."+ext;
    assertEmployeeWriteOnline();
    const {error:uploadError}=await supabase.storage.from("employee-documents").upload(imagePath,blob,{upsert:true,contentType:blob.type});
    if(uploadError)throw uploadError;
    assertEmployeeWriteOnline();
    const {error:pathError}=await supabase.rpc("update_employee_profile",{
     p_company_id:companyId,p_employee_id:employeeProfileId,p_payload:{id_image_path:imagePath}
    });
    if(pathError)throw pathError;
   }catch(imageError){
    imageUploadFailed=true;
    console.warn("Employee ID image upload failed",imageError);
   }
  }
  const saved={id:employeeProfileId,...data,idImagePath:imagePath,authUserId,username};
  if(old)Object.assign(old,saved);else S.emp.push(saved);
  sv();nav();
  toast((old?"تم تعديل بيانات الموظف":authUserId?"تم حفظ الموظف وإنشاء حساب الدخول: "+username:"تم حفظ الموظف")+(imageUploadFailed?" — تعذر رفع صورة البطاقة":""));
  cl();
 }catch(error){
  $("#er").textContent=arError(error, "تعذر حفظ بيانات الموظف");
 }
}

/* ===== settings ===== */
/* ===== smart assistant ===== */
function vAi(){return factoryRenderAssistantScreen();}

function fillAssistantPartners(){const kind=$("#assistant-partner-kind")?.value||"customer",select=$("#assistant-partner-id");if(!select)return;const list=S.partners.filter(p=>kind==="supplier"?p.s:p.c).sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"));select.innerHTML='<option value="">'+(kind==="supplier"?"— اختر موردًا —":"— اختر عميلًا —")+'</option>'+list.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");if(!list.length)select.innerHTML='<option value="">لا توجد أسماء مسجلة في هذا القسم</option>';}
function openAssistantPartnerStatement(){const kind=$("#assistant-partner-kind")?.value||"customer",id=Number($("#assistant-partner-id")?.value);if(!id){toast("اختر اسم العميل أو المورد أولاً");return}drillPartner(id,kind)}
function askPreset(q){const e=$("#aq");if(e)e.value=q;ask()}
function normalizeAssistantText(v){return String(v||"").toLowerCase().replace(/[ً-ْـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").trim()}
function localAssistantAnswer(question){
 const q=normalizeAssistantText(question);
 const money=n=>Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+" ج.م";
 const period=factoryReportingPeriod();
 const inPeriod=d=>(!period.from||d.date>=period.from)&&(!period.to||d.date<=period.to);
 const isPosted=d=>["issued","partially_paid","paid"].includes(String(d?.st||"").toLowerCase());
 const periodDocs=(S.docs||[]).filter(d=>isPosted(d)&&inPeriod(d));
 const salesDocs=periodDocs.filter(d=>d.t==="sale");
 const salesReturnDocs=periodDocs.filter(d=>d.t==="sret");
 const purchaseDocs=periodDocs.filter(d=>d.t==="pur");
 const purchaseReturnDocs=periodDocs.filter(d=>d.t==="pret");
 const totalOf=rows=>rows.reduce((n,d)=>n+(Number(d.total)||0),0);
 const sales=totalOf(salesDocs)-totalOf(salesReturnDocs);
 const purchases=totalOf(purchaseDocs)-totalOf(purchaseReturnDocs);
 const partner=S.partners.find(p=>normalizeAssistantText(p.name)&&q.includes(normalizeAssistantText(p.name)));
 if(partner&&/(رصيد|حساب|مديون|مستحق)/.test(q)){
  const balance=pbal(partner.id);
  return "كشف "+partner.name+": الرصيد "+money(Math.abs(balance))+(balance>0?" — مستحق للشركة":balance<0?" — مستحق للطرف":" — الرصيد متزن")+". يعتمد ذلك على الحركات المسجلة حاليًا.";
 }
 if(/رصيد.*عملاء|ارصده.*عملاء/.test(q)){
  const total=S.partners.filter(p=>p.c).reduce((n,p)=>n+Math.max(0,Number(pbal(p.id))||0),0);
  return "إجمالي أرصدة العملاء المستحقة للشركة: "+money(total)+".";
 }
 if(/رصيد.*مورد|ارصده.*مورد/.test(q)){
  const total=S.partners.filter(p=>p.s).reduce((n,p)=>n+Math.max(0,-(Number(pbal(p.id))||0)),0);
  return "إجمالي أرصدة الموردين المستحقة على الشركة: "+money(total)+".";
 }
 const item=S.items.find(x=>normalizeAssistantText(x.name)&&q.includes(normalizeAssistantText(x.name)));
 if(item){
  const quantity=tq(item),cost=av(item);
  if(/بيع|مبيعات|اتباع/.test(q)){
   const sold=periodDocs.filter(d=>d.t==="sale"||d.t==="sret")
    .flatMap(d=>(d.lines||[]).map(line=>({...line,qty:(d.t==="sret"?-1:1)*(Number(line.qty)||0)})))
    .filter(line=>line.iid==item.id||normalizeAssistantText(line.name)===normalizeAssistantText(item.name))
    .reduce((n,line)=>n+(Number(line.qty)||0),0);
   return "الصنف "+item.name+": صافي الكمية المباعة بعد المرتجعات "+qf(sold)+"، والمتاح بالمخزون "+qf(quantity)+" "+(item.unit||"وحدة")+". تقدر تطلب تقرير حركة الصنف لمراجعة التفاصيل.";
  }
  return "بيانات الصنف "+item.name+": المتاح "+qf(quantity)+" "+(item.unit||"وحدة")+", متوسط التكلفة "+money(cost)+", وقيمة المخزون التقديرية "+money(quantity*cost)+".";
 }
 const soldLines=periodDocs.filter(d=>d.t==="sale"||d.t==="sret")
  .flatMap(d=>(d.lines||[]).map(line=>({name:line.name||"غير محدد",qty:(d.t==="sret"?-1:1)*(Number(line.qty)||0)})));
 const best=Object.entries(soldLines.reduce((totals,line)=>{
  totals[line.name]=(totals[line.name]||0)+line.qty;
  return totals;
 },{})).filter(([,quantity])=>quantity>0).sort((a,b)=>b[1]-a[1])[0];
 if(/اجمالي|مجموع/.test(q)&&/مبيع|بيع|مبيعات/.test(q)){
  return "صافي المبيعات بعد المرتجعات: "+money(sales)+". عدد فواتير البيع الصادرة: "+salesDocs.length+".";
 }
 if((/اجمالي|مجموع/.test(q)||/مشتريات.*الفتره|الشراء.*الفتره/.test(q))&&/شراء|مشتريات/.test(q)){
  return "صافي المشتريات بعد المرتجعات: "+money(purchases)+". عدد فواتير الشراء الصادرة: "+purchaseDocs.length+".";
 }
 if(/اكتر|اكثر|اعلى|افضل/.test(q)&&/صنف|منتج/.test(q)){
  return best?"أكثر صنف مبيعًا حسب صافي الكميات بعد المرتجعات: "+best[0]+" بعدد "+qf(best[1])+" قطعة.":"لا توجد فواتير بيع صادرة لحساب أكثر الأصناف مبيعًا.";
 }
 if(/عدد|كام/.test(q)&&/عميل/.test(q))return "عدد العملاء المسجلين: "+S.partners.filter(p=>p.c).length+".";
 if(/عدد|كام/.test(q)&&/مورد/.test(q))return "عدد الموردين المسجلين: "+S.partners.filter(p=>p.s).length+".";
 if(/عدد|كام/.test(q)&&/صنف|منتج/.test(q))return "عدد الأصناف المسجلة: "+S.items.length+".";
 if(/مخزون|مخازن|رصيد مخزون/.test(q))return "عدد الأصناف: "+S.items.length+". إجمالي قيمة المخزون التقديرية: "+money(S.items.reduce((n,i)=>n+(Number(i.val)||tq(i)*av(i)),0))+".";
 if(/انتاج|امر/.test(q))return "أوامر الإنتاج المسجلة: "+S.po.length+". الأوامر الجاري تنفيذها: "+S.po.filter(o=>Number(o.st)===1).length+". المكتملة: "+S.po.filter(o=>Number(o.st)===2).length+".";
 return "أقدر أجاوب من بيانات الشركة عن أرصدة العملاء والموردين، حركة الأصناف، المبيعات والمشتريات، المخزون، وأوامر الإنتاج. اكتب اسم العميل أو الصنف أو اسأل عن إجمالي المبيعات أو عدد العملاء. إذا كانت القائمة فارغة فستظهر الإجابة صفرًا حتى تسجل بيانات فعلية.";
}
const factoryAssistantAnswerBeforeOrderCost=localAssistantAnswer;
localAssistantAnswer=function(question){const q=normalizeAssistantText(question);if(/تكلف/.test(q)&&/(انتاج|امر)/.test(q)){const order=(S.po||[]).find(o=>[o.no,pnm(o),o.iname].filter(Boolean).some(value=>{const normalized=normalizeAssistantText(value);return normalized&&q.includes(normalized);}));if(!order)return "اكتب رقم أمر الإنتاج أو اسم الصنف المرتبط به لأحسب التكلفة بدقة.";const quantity=Number(order.st)===2?(order.rec||[]).reduce((n,row)=>n+(Number(row.qty)||0),0):poQty(order),total=poCost(order),unit=quantity>0?total/quantity:0;return "تكلفة أمر الإنتاج "+order.no+" — "+pnm(order)+": إجمالي التكلفة "+f(total)+" ج.م، والكمية "+qf(quantity)+"، ومتوسط تكلفة القطعة "+f(unit)+" ج.م. تشمل التكلفة المسجلة مواد الأمر والتكاليف الإضافية والفواتير المرتبطة.";}return factoryAssistantAnswerBeforeOrderCost(question);}

function assistantQuickProductionCost(){const field=$("#assistant-production-order"),order=(S.po||[]).find(o=>String(o.id)===String(field?.value||""));if(!order){toast("اختر أمر إنتاج أولاً");return}askPreset("تكلفة أمر إنتاج "+order.no+" "+pnm(order));}
function ask(){const q=$("#aq").value.trim(),out=$("#aa");if(!q)return;out.textContent="جارٍ تحليل بيانات الشركة...";try{out.textContent=localAssistantAnswer(q)}catch(e){out.textContent="تعذر تحليل السؤال: "+(arError(e, ""))}}

/* ===== reports ===== */
const RL=[["is","قائمة الدخل"],["bs","المركز المالي"],["tb","ميزان المراجعة"],["gl","دفتر الأستاذ (حساب)"],["jl","كل الحركات المحاسبية"],["sale","فواتير البيع"],["sret","مرتجعات البيع"],["pur","فواتير الشراء"],["pret","مرتجعات الشراء"],["rc","المقبوضات"],["py","المدفوعات"],["mv","سجل حركات المخزون (تفصيلي)"],["im","حركة الأصناف"],["wo","الهالك"],["po","تكلفة أوامر الإنتاج"],["st","كشف حساب عميل / مورد (مدمج)"],["bl","أرصدة العملاء والموردين"],["cash","أرصدة الخزائن والبنوك"],["ar","أعمار مديونية العملاء"],["ap","أعمار مديونية الموردين"],["sv","تقييم المخزون"],["sc","مبيعات حسب العميل"],["si","مبيعات حسب الصنف"],["ps","مشتريات حسب المورد"],["ex","المصروفات حسب الحساب"],["pf","الأرباح: تصنيع / مشتريات"],["pv","تقرير مخصص (Pivot)"]];
const inR=d=>(!R.from||d>=R.from)&&(!R.to||d<=R.to),fdoc=t=>S.docs.filter(d=>d.t==t&&inR(d.date)&&(R.cat=="all"||d.cat==R.cat)),tb2=(h,rows,foot)=>`<table class="l"><tr>${U(h,x=>`<th>${x}</th>`)}</tr>${U(rows,r=>`<tr>${U(r,c=>`<td>${c}</td>`)}</tr>`)||`<tr><td colspan="${h.length}" class="mu">لا توجد حركات</td></tr>`}${foot?`<tr>${U(foot,c=>`<th>${c}</th>`)}</tr>`:""}</table>`;
function rpr(k){[R.from,R.to]=factoryCyclePeriod("reports",k);render()}
function vRep(){return factoryRenderReportsScreen();}

async function loadSqlReport(key){
 const routes={tb:"trial-balance",is:"profit-loss",bs:"balance-sheet",sv:"stock-valuation"};
 const route=routes[key];if(!route)return;
 const query=new URLSearchParams();
 if(key==="tb"||key==="is"){if(R.from)query.set("start",R.from);if(R.to)query.set("end",R.to||td());}
 if(key==="bs")query.set("as_of",R.to||td());
 if(key==="sv"&&R.wh)query.set("warehouse_id",String(R.wh));
 try{
  const {apiJson}=await import("./supabase.js?v=30");
  const {data,error}=await apiJson("/reports/"+route+"?"+query.toString());
  if(error)throw error;
  const labels={tb:"ميزان المراجعة — قاعدة البيانات",is:"قائمة الدخل — قاعدة البيانات",bs:"المركز المالي — قاعدة البيانات",sv:"تقييم المخزون — قاعدة البيانات"};
  const rows=Array.isArray(data?.rows)?data.rows:[];
  const keys=rows.length?Object.keys(rows[0]):[];
  const table=keys.length?tb2(keys,rows.map(row=>keys.map(k=>typeof row[k]==="object"?factoryEsc(JSON.stringify(row[k])):factoryEsc(row[k]??"")))):'<div class="card mu">لا توجد بيانات في الفترة المحددة.</div>';
  let totals="";
  if(key==="tb")totals='<div class="row"><b>إجمالي المدين: '+f(data.total_debit)+'</b><b>إجمالي الدائن: '+f(data.total_credit)+'</b><b>الفرق: '+f(data.difference)+'</b></div>';
  if(key==="is")totals='<div class="row"><b>الإيرادات: '+f(data.income)+'</b><b>المصروفات: '+f(data.expenses)+'</b><b>صافي الربح: '+f(data.net_profit)+'</b></div>';
  if(key==="bs")totals='<div class="row"><b>الأصول: '+f(data.assets)+'</b><b>الالتزامات: '+f(data.liabilities)+'</b><b>حقوق الملكية: '+f(data.equity_accounts)+'</b><b>الأرباح الحالية: '+f(data.current_earnings)+'</b><b>فرق التوازن: '+f(data.difference)+'</b></div>';
  if(key==="sv")totals='<div class="row"><b>إجمالي الكمية: '+qf(data.total_quantity)+'</b><b>قيمة المخزون: '+f(data.total_value)+' ج.م</b></div>';
  sh('<h3>'+labels[key]+'</h3><p class="mu">نتائج محسوبة داخل PostgreSQL مع تطبيق صلاحيات Supabase وRLS.</p>'+totals+table+bk);
 }catch(error){toast(arError(error, "تعذر تحميل التقرير من قاعدة البيانات"));}
}

function toggleCustomField(name,checked){R.fields=Array.isArray(R.fields)?R.fields:[];if(checked&&!R.fields.includes(name))R.fields.push(name);if(!checked)R.fields=R.fields.filter(x=>x!==name);render();const d=document.querySelector("#m details");if(d)d.open=true;}

const REP={
is:()=>isHtml(R.from,to_()),bs:()=>bsHtml(to_()),
tb:()=>{let a=0,b=0;const rows=S.accts.map(x=>{const n=S.L.filter(l=>l.a==x.id&&(!R.to||l.d<=R.to)).reduce((s,l)=>s+l.dr-l.cr,0);n>0?a+=n:b-=n;return [x.code,lk(x.name,`drillAcct(${x.id},'','${to_()}')`),cur_(x),n>0?f(n):"",n<0?f(-n):""]});return tb2(["الكود","الحساب","العملة","مدين (ج.م)","دائن (ج.م)"],rows,["","الإجمالي","",f(a),f(b)])},
gl:()=>{const id=R.acct||S.accts[0]?.id;if(!id)return `<div class="card mu">لا توجد حسابات لعرض دفتر الأستاذ. أضف الحسابات أولًا من شجرة الحسابات.</div>`;return `<div class="card"><select onchange="R.acct=+this.value;render()">${sel(id,S.accts.map(a=>[a.id,a.name]))}</select></div>`+lgTbl(srt(S.L.filter(l=>l.a==id&&inR(l.d))),nat(ac_(id)))},
jl:()=>tb2(["وقت التسجيل","المرجع","الحساب","البيان","الطرف","مدين","دائن"],srt(S.L.filter(l=>inR(l.d))).map(l=>[l.ts?fts(l.ts):dfm(l.d),l.ref,an(l.a),l.desc,l.pid?pn(l.pid):"",l.dr?f(l.dr):"",l.cr?f(l.cr):""])),
rc:()=>vchRep("in"),py:()=>vchRep("out"),
mv:()=>{const id=+R.item;return `<div class="card"><select onchange="R.item=+this.value;render()"><option value="0">كل الأصناف</option>${sel(id,S.items.map(i=>[i.id,i.name]))}</select></div>`+tb2(["وقت التسجيل","الصنف","لون / مقاس","العملية","الطرف","الكمية","القيمة"],srt(S.mv.filter(m=>inR(m.d)&&(!id||m.iid==id))).map(m=>[m.ts?fts(m.ts):dfm(m.d),it_(m.iid).name,m.v,m.ref,m.pid?pn(m.pid):"",qf(m.q),f(m.val)]))},
im:()=>repIm(),
wo:()=>tb2(["وقت التسجيل","الصنف","لون / مقاس","البيان","الكمية","القيمة"],srt(S.mv.filter(m=>m.ref.startsWith("هالك")&&inR(m.d))).map(m=>[m.ts?fts(m.ts):dfm(m.d),it_(m.iid).name,m.v,m.ref,qf(-m.q),f(-m.val)])),
po:()=>tb2(["الأمر","وقت التسجيل","الصنف","الكمية","التكلفة","للقطعة","الحالة"],S.po.filter(o=>inR(o.date)).map(o=>{const q=o.st==2?o.rec.reduce((a,r)=>a+r.qty,0):poQty(o);return [o.no,sd(o),pnm(o),qf(q),lk(f(poCost(o)),`poView(${o.id})`),f(q?poCost(o)/q:0),["جديد","جاري","تم"][o.st]]})),
st:()=>{const id=R.pt||S.partners[0]?.id;if(!id)return `<div class="card mu">لا توجد حسابات عملاء أو موردين لعرض كشف الحساب.</div>`;return `<div class="card"><select onchange="R.pt=+this.value;render()">${sel(id,S.partners.map(x=>[x.id,x.name]))}</select></div>`+lgTbl(srt(partnerLedger(id).filter(l=>inR(l.d))),-1,1)+`<b>${btxt(pbal(+id))}</b>`},
bl:()=>tb2(["الطرف","الصفة","الرصيد المدمج"],S.partners.map(p=>[p.name,p.c&&p.s?"عميل ومورد":p.c?"عميل":"مورد",lk(btxt(pbal(p.id)),`drillPartner(${p.id})`)])),
cash:()=>tb2(["الخزينة / البنك","العملة","الرصيد","عدد الحركات","آخر حركة"],S.accts.filter(a=>a.cash).map(a=>{const ls=S.L.filter(l=>l.a==a.id&&inR(l.d));return [a.name,cur_(a),f(bal(a.id,R.from,R.to)),ls.length,ls.length?dfm(ls.sort((x,y)=>y.d.localeCompare(x.d))[0].d):"—"]})),
ar:()=>{const rows=S.docs.filter(d=>d.t==="sale"&&inR(d.date)&&remOf(d)>.005).map(d=>{const days=Math.max(0,Math.floor((new Date(td())-new Date(d.date))/86400000)),band=days<=30?"0–30":days<=60?"31–60":days<=90?"61–90":"أكثر من 90";return [pn(d.pid),d.no,dfm(d.date),days,band,f(remOf(d))]});return tb2(["العميل","الفاتورة","التاريخ","أيام التأخير","الشريحة","المتبقي"],rows)},
ap:()=>{const rows=S.docs.filter(d=>d.t==="pur"&&inR(d.date)&&remOf(d)>.005).map(d=>{const days=Math.max(0,Math.floor((new Date(td())-new Date(d.date))/86400000)),band=days<=30?"0–30":days<=60?"31–60":days<=90?"61–90":"أكثر من 90";return [pn(d.pid),d.no,dfm(d.date),days,band,f(remOf(d))]});return tb2(["المورد","الفاتورة","التاريخ","أيام الاستحقاق","الشريحة","المتبقي"],rows)},
sv:()=>tb2(["الصنف","المخزن","الوحدة","الكمية","متوسط التكلفة","قيمة المخزون"],S.items.map(i=>[i.name,whn(i.wh),i.unit||"",qf(tq(i)),f(av(i)),f(tq(i)*av(i))])),
sc:()=>{const g={};S.docs.filter(d=>d.t==="sale"&&inR(d.date)).forEach(d=>{const k=pn(d.pid)||"بدون طرف";g[k]=g[k]||{n:0,total:0,last:""};g[k].n++;g[k].total+=d.total||0;if(d.date>g[k].last)g[k].last=d.date});return tb2(["العميل","عدد الفواتير","إجمالي المبيعات","متوسط الفاتورة","آخر بيع"],Object.entries(g).sort((a,b)=>b[1].total-a[1].total).map(([k,v])=>[k,v.n,f(v.total),f(v.total/v.n),dfm(v.last)]))},
si:()=>{const g={};S.docs.filter(d=>d.t==="sale"&&inR(d.date)).forEach(d=>d.lines.forEach(l=>{const k=l.name||"بدون اسم";g[k]=g[k]||{q:0,total:0,cost:0};g[k].q+=l.qty||0;g[k].total+=(l.qty||0)*(l.price||0);g[k].cost+=(l.qty||0)*(l.cost||0)}));return tb2(["الصنف","الكمية المباعة","المبيعات","التكلفة","الربح"],Object.entries(g).sort((a,b)=>b[1].total-a[1].total).map(([k,v])=>[k,qf(v.q),f(v.total),f(v.cost),f(v.total-v.cost)]))},
ps:()=>{const g={};S.docs.filter(d=>d.t==="pur"&&inR(d.date)).forEach(d=>{const k=pn(d.pid)||"بدون طرف";g[k]=g[k]||{n:0,total:0};g[k].n++;g[k].total+=d.total||0});return tb2(["المورد","عدد الفواتير","إجمالي المشتريات"],Object.entries(g).sort((a,b)=>b[1].total-a[1].total).map(([k,v])=>[k,v.n,f(v.total)]))},
ex:()=>tb2(["حساب المصروف","العملة","إجمالي المصروف"],S.accts.filter(a=>a.t==="X").map(a=>[a.name,cur_(a),f(bal(a.id,R.from,R.to))])),
pf:()=>tb2(["التصنيف","الإيراد","التكلفة","الربح"],["mfg","sup"].filter(c=>R.cat=="all"||R.cat==c).map(c=>{let rv=0,cg=0;[["sale",1],["sret",-1]].forEach(([t,k])=>S.docs.filter(d=>d.t==t&&d.cat==c&&inR(d.date)).forEach(d=>d.lines.forEach(l=>{rv+=k*l.qty*l.price;cg+=k*l.qty*l.cost})));return [CT[c],f(rv),f(cg),f(rv-cg)]})),
pv:()=>{const dims=Object.keys(PD),rows=[];fdoc(R.ds).forEach(d=>d.lines.forEach(l=>{const r={d,l,qty:l.qty,amt:l.qty*l.price,cost:l.qty*(l.cost||0),profit:l.qty*(l.price-(l.cost||0)),n:1};dims.forEach(k=>r[k]=PD[k](d,l));rows.push(r)}));const A={},C=new Set();rows.forEach(r=>{const a=r[R.gb],c=R.gc?r[R.gc]:"الإجمالي";C.add(c);A[a]=A[a]||{};A[a][c]=(A[a][c]||0)+r[R.ms]});const cs=[...C],ra=Object.keys(A);PVR={rows:ra,cols:cs};const hit=R.pa>=0&&ra[R.pa]!==undefined?rows.filter(r=>r[R.gb]==ra[R.pa]&&(!R.gc||r[R.gc]==cs[R.pc])):null;const selected=(R.fields||[]).filter(k=>PD[k]);const fieldPicker='<details class="card"><summary><b>اختيار أعمدة التقرير</b> — '+selected.length+' عمود محدد</summary><div class="row">'+dims.map(k=>'<label class="check"><input type="checkbox" '+(selected.includes(k)?'checked':'')+' onchange="toggleCustomField(\''+k+'\',this.checked)"> '+k+'</label>').join('')+'</div></details>';const details=selected.length?tb2(selected,rows.map(r=>selected.map(k=>r[k]))):'<div class="card mu">اختر عمودًا واحدًا على الأقل لعرض التفاصيل.</div>';return `<div class="card"><p class="mu"><b>التقرير المخصص:</b> اختر مصدر البيانات والقياس، ثم حدد أكثر من عمود. الجدول التجميعي يوضح العلاقة بين صفوف وأعمدة التقرير، والجدول التفصيلي يعرض كل بند مع الحقول التي اخترتها.</p><div class="row"><select onchange="R.ds=this.value;R.pa=-1;render()">${sel(R.ds,Object.entries(TN))}</select><select onchange="R.ms=this.value;render()">${sel(R.ms,[["qty","الكمية"],["amt","الإجمالي"],["cost","التكلفة"],["profit","الربح"],["n","عدد البنود"]])}</select></div><div class="row"><select onchange="R.gb=this.value;R.pa=-1;render()">${sel(R.gb,dims.map(x=>[x,"صفوف: "+x]))}</select><select onchange="R.gc=this.value;R.pa=-1;render()"><option value="">أعمدة: بدون</option>${sel(R.gc,dims.map(x=>[x,"أعمدة: "+x]))}</select></div></div>`+fieldPicker+tb2(["",...cs,...(cs.length>1?["الكل"]:[])],ra.map((a,ai)=>[a,...cs.map((c,ci)=>lk(f(A[a][c]),`R.pa=${ai};R.pc=${ci};render()`)),...(cs.length>1?[f(cs.reduce((x,c)=>x+(A[a][c]||0),0))]:[])]))+`<h4>العلاقة بين الأعمدة المختارة — تفاصيل البنود</h4>`+details+(hit?`<h4>تفاصيل المجموعة: ${ra[R.pa]}${R.gc?" — "+cs[R.pc]:""}</h4>`+tb2(DH,hit.map(r=>[sd(r.d),r.d.no,pn(r.d.pid),CT[r.d.cat],r.l.name,r.l.v,r.l.unit||"",qf(r.qty),f(r.l.price),f(r.amt),r.l.note||""])):"")},sale:()=>tb2(DH,dlines("sale")),sret:()=>tb2(DH,dlines("sret")),pur:()=>tb2(DH,dlines("pur")),pret:()=>tb2(DH,dlines("pret"))};
function vchRep(dir){return tb2(["وقت التسجيل","المرجع","العنوان","الجهة","البيان","الحسابات","المبلغ"],S.vch.filter(v=>v.dir==dir&&inR(v.date)).map(v=>[sd(v),v.no,v.title,v.who||"—",v.desc||"",voucherAccounts(v).map(x=>an(x.a)).join("، ")||"تفاصيل الحساب غير متاحة",f(v.total)]))}
/* ================= V2 PATCH 1: infrastructure ================= */
let ACT=null,CUR=null,TB=[],SAVING=0,LANGEN=false,TRON=false,PRF={theme:"",accent:"blue",lang:"ar"},FL={},WZ={};window.__factoryCaptureUiContext=()=>({act:ACT,cur:CUR});window.__factoryRunWithUiContext=(context,callback)=>{const previous={act:ACT,cur:CUR};if(context){ACT=context.act??ACT;CUR=context.cur??CUR}try{return callback()}finally{ACT=previous.act;CUR=previous.cur}};window.__factoryGetCurrentTab=()=>CUR;
try{PRF=Object.assign(PRF,JSON.parse(localStorage.getItem("mgr6pref")||"{}"));if(PRF.theme==="auto")PRF.theme=""}catch(e){}
const guard=()=>{if(SAVING)return false;SAVING=1;setTimeout(()=>SAVING=0,700);return true};
const showToastNow=m=>{const e=$g("#toast");e.textContent=m;e.style.display="block";if(LANGEN)e.textContent=trs(m);clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",2800)};window.__factoryShowToastNow=showToastNow;const toast=m=>{const deferred=window.__factoryDeferredToasts;if(Array.isArray(deferred)){deferred.push(m);return}showToastNow(m)};
const bk=`<button type="button" class="g doc-back factory-modal-back" onclick="tryClose()">${ico("back")}<span>رجوع</span></button>`;
const SCR={home:()=>vHome(),bank:()=>vBank(),rc:()=>vVch("in"),py:()=>vVch("out"),cust:()=>vParty(1),supp:()=>vParty(0),sale:()=>vDocs("sale"),sret:()=>vDocs("sret"),pur:()=>vDocs("pur"),pret:()=>vDocs("pret"),stock:()=>vStock(),prod:()=>vProd(),coa:()=>vCoa(),je:()=>vJe(),tl:()=>vTl(),emp:()=>vEmp(),rep:()=>vRep(),statements:()=>vStatements(),ai:()=>vAi(),set:()=>vSet(),screens:()=>vScreens()};
/* ---- preferences: theme + language ---- */
function savePref(){try{localStorage.setItem("mgr6pref",JSON.stringify(PRF))}catch(e){}}
function applyPref(){
 const r=document.documentElement;
 if(PRF.theme)r.setAttribute("data-theme",PRF.theme);else r.removeAttribute("data-theme");
 const accents={blue:"#1877f2",green:"#15803d",purple:"#7c3aed",teal:"#0e7490",orange:"#c2410c",rose:"#be123c",white:"#1565c0"};
 const choices=[...Object.keys(accents),"custom"],accent=choices.includes(PRF.accent)?PRF.accent:"blue";PRF.accent=accent;
 const customHex=/^#[0-9a-f]{6}$/i.test(String(PRF.customAccent||""))?PRF.customAccent.toLowerCase():"#1565c0",activeColor=accent==="custom"?customHex:accents[accent];
 const customTokens=["--brand","--brand-ink","--brand-dark","--brand-soft","--accent","--pr","--pr2","--info","--info-bg","--info-bd","--pr-fill","--on-pr"];
 if(accent==="custom"){
  const rgb=customHex.slice(1).match(/.{2}/g).map(value=>parseInt(value,16)),luminance=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])/255,foreground=luminance>.62?"#14202b":"#fff";
  const brandInk=luminance>.62?`color-mix(in srgb,${customHex} 55%,#000)`:customHex;r.style.setProperty("--brand",customHex);r.style.setProperty("--brand-ink",brandInk);
  r.style.setProperty("--brand-dark",`color-mix(in srgb,${customHex} 78%,#000)`);
  r.style.setProperty("--brand-soft",`color-mix(in srgb,${customHex} 11%,var(--card))`);
  r.style.setProperty("--accent",customHex);r.style.setProperty("--pr",customHex);
  r.style.setProperty("--pr2",`color-mix(in srgb,${customHex} 12%,var(--card))`);
  r.style.setProperty("--info",customHex);r.style.setProperty("--info-bg",`color-mix(in srgb,${customHex} 12%,var(--card))`);
  r.style.setProperty("--info-bd",`color-mix(in srgb,${customHex} 32%,var(--bd))`);
  r.style.setProperty("--pr-fill",customHex);r.style.setProperty("--on-pr",foreground);
 }else customTokens.forEach(name=>r.style.removeProperty(name));
 r.setAttribute("data-accent",accent);
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",activeColor);
 document.querySelectorAll("[data-factory-accent]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.factoryAccent===accent)));
 LANGEN=PRF.lang=="en";r.lang=LANGEN?"en":"ar";r.dir=LANGEN?"ltr":"rtl";window.dispatchEvent(new Event("factory-language-changed"));
 const dark=PRF.theme?PRF.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches,thb=$g("#thb");
 if(thb){thb.textContent=dark?"☀️":"🌙";thb.title=dark?"التبديل إلى الوضع الفاتح":"التبديل إلى الوضع الداكن";thb.setAttribute("aria-label",thb.title)}
 trTree(document.body);
}
function setFactoryAccent(accent){
 const allowed=["blue","green","purple","teal","orange","rose","white","custom"];if(!allowed.includes(accent))return;
 PRF.accent=accent;if(accent==="custom"&&!/^#[0-9a-f]{6}$/i.test(String(PRF.customAccent||"")))PRF.customAccent="#1565c0";
 savePref();applyPref();const labels={blue:"الأزرق",green:"الأخضر",purple:"البنفسجي",teal:"التركواز",orange:"البرتقالي",rose:"الوردي",white:"الأبيض",custom:"اللون المخصص"};
 toast("تم تغيير لون البرنامج إلى "+labels[accent]);
}
function setFactoryCustomAccent(color){
 const value=String(color||"").trim().toLowerCase();if(!/^#[0-9a-f]{6}$/.test(value)){toast("اختر لونًا صالحًا");return false}
 PRF.customAccent=value;PRF.accent="custom";savePref();applyPref();document.querySelectorAll('[data-factory-accent="custom"] .factory-accent-swatch').forEach(swatch=>swatch.style.setProperty("--palette-color",value));toast("تم تطبيق اللون المخصص");return true;
}
function togTheme(){PRF.theme=PRF.theme===""?"light":PRF.theme==="light"?"dark":"";savePref();applyPref();toast(PRF.theme==="dark"?"الوضع الليلي":PRF.theme==="light"?"الوضع النهاري":"المظهر الافتراضي حسب الجهاز")}
function togLang(){PRF.lang=LANGEN?"ar":"en";savePref();applyPref();nav();drawTabs()}
/* ---- language engine (display translation only; stored data never changes) ---- */
const AR=/[\u0600-\u06FF]/;

/* Word-boundary terms: matched only as whole words so they never break longer Arabic words. */
/* Longest-match scanner over one combined dictionary.
   Single-pass scanning means a short word can never break a longer phrase that
   contains it (e.g. بيع inside فاتورة بيع), and a translated fragment is never
   re-scanned, which avoids cascading replacements. */
/* Longest-match scanner over one combined dictionary, built lazily on first
   use so it sees every EN/ENX entry added further down the file. Scanning in a
   single pass means a short word never breaks a longer phrase that contains it
   (بيع inside فاتورة بيع), and translated text is never scanned twice. */
const TRA={},TRK=[],TRW={};let TRR=null;
function trBuild(){
 for(const k in EN){if(!(k in TRA)){TRA[k]=EN[k];if(!/[\s(]/.test(k))TRW[k]=1}}
 for(const k in ENX){TRA[k]=ENX[k];TRW[k]=1}
 TRK.length=0;for(const k in TRA)TRK.push(k);
 TRK.sort((a,b)=>b.length-a.length);
 TRR=new RegExp(TRK.map(k=>{
  const e=k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return TRW[k]?"(?<![\\u0621-\\u064A])"+e+"(?![\\u0621-\\u064A])":e;
 }).join("|"),"g");
}
function trs(s){
 if(!TRR)trBuild();
 let o=s.replace(TRR,m=>TRA[m]!==undefined?TRA[m]:m);
 return o.replace(/\bFactory\b/gi,"Company").replace(/factory/gi,"company").replace(/(^|\s)من(?=\s|$)/g,"$1From");
}
function trNode(n){if(n.nodeType==3){const v=n.nodeValue;if(LANGEN){if(AR.test(v)){n.__ar=v;n.nodeValue=trs(v);n.__en=n.nodeValue;TRON=true}}else if(n.__ar!==undefined){if(n.nodeValue===n.__en)n.nodeValue=n.__ar;delete n.__ar}}
 else if(n.nodeType==1){["placeholder","title","aria-label"].forEach(a=>{const v=n.getAttribute(a),k="data-ar-"+a,o=n.getAttribute(k);if(LANGEN){if(v&&(AR.test(v)||o!==null)){const src=AR.test(v)?v:o;n.setAttribute(k,src);n.setAttribute(a,trs(src));TRON=true}}else if(o!==null){n.setAttribute(a,o);n.removeAttribute(k)}})}}
function trTree(r){if(!r||(!LANGEN&&!TRON))return;const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n=w.currentNode;do{trNode(n)}while((n=w.nextNode()))}
new MutationObserver(ms=>{if(!LANGEN)return;ms.forEach(m=>m.addedNodes.forEach(n=>trTree(n)))}).observe(document.body,{childList:true,subtree:true});
/* ---- connection / sync indicator ---- */
/* Connection badge only: the app saves straight to the database, so there is
   no sync screen to open. Colour carries the state — green reachable, amber
   still connecting, red unreachable — and the element is not interactive. */
function netUp(){
 const e=$g("#net");if(!e)return;
 const info=(typeof factorySyncState==="function")?factorySyncState():null;
 const state=info?info.state:(navigator.onLine&&window.__factoryDatabaseFirstReady===true&&!window.__factoryDatabaseFirstFailed?"online":"offline");
 e.classList.toggle("online",state==="online");
 e.classList.toggle("pending",state==="pending");
 e.classList.toggle("offline",state==="offline"||state==="error");
 const label=info?info.label:(state==="online"?(LANGEN?"Connected":"متصل"):(LANGEN?"Disconnected":"غير متصل"));
 e.setAttribute("aria-label",label);
 e.title=label;
 e.dataset.state=state;
}
addEventListener("online",netUp);addEventListener("offline",netUp);addEventListener("factory-database-ready",netUp);addEventListener("factory-db-startup-error",netUp);addEventListener("factory-db-connection-state",netUp);
/* ---- tabbed workspace ---- */
function newTab(kind,sid,title){const el=document.createElement("div");el.style.display="none";$g("#m").appendChild(el);const t={id:uid(),kind,sid,title,el,dirty:0,form:0,st:null,permissionScreen:window.__factoryPermissionScreenOverride||null};const mark=()=>{if(t.form&&!t.dirty){t.dirty=1;drawTabs()}};el.addEventListener("input",mark);el.addEventListener("change",mark);TB.push(t);return t}
const gst=()=>({D,PS,V,J,IM,idImg,LB,WZ}),sst=o=>{({D,PS,V,J,IM,idImg,LB,WZ}=o)};
function actTab(t,np,options={}){if(CUR&&CUR!==t)CUR.st=gst();if(t.kind==="screen"&&!options.skipReset)resetPeriodFiltersForScreen(t.sid);CUR=t;ACT=t.el;window.__factoryPermissionScreenOverride=t.permissionScreen||null;document.body.classList.toggle("factory-modal-active",t.kind==="page");TB.forEach(x=>x.el.style.display=x===t?"":"none");if(t.st)sst(t.st);if(t.kind=="screen")tab=t.sid;if(!np){hs=hs.slice(0,hi+1);if(hs[hs.length-1]!==t.id)hs.push(t.id);hi=hs.length-1}$g("#ttl").textContent=t.kind=="screen"?N[t.sid]:t.title;nav();drawTabs();if(t.kind=="screen"&&!options.skipRender)render()}
function go(t,np,forceNew){
  // forceNew = true when middle-click
  if(!forceNew){
    // left click -> reuse same tab, don't create new tab
    if(CUR && CUR.kind=="screen"){
      if(CUR.sid===t){closeSB(); return;}
      resetPeriodFiltersForScreen(t);
      CUR.sid=t;
      CUR.title=N[t];
      CUR.st=null;
      tab=t;
      if(!np){hs=hs.slice(0,hi+1); if(hs[hs.length-1]!==CUR.id) hs.push(CUR.id); hi=hs.length-1}
      $g("#ttl").textContent=N[t];
      nav();
      drawTabs();
      render();
      closeSB();
      return;
    }
  }
  // middle-click or no current tab -> create/find tab (new tab mode)
  // Reuse an existing screen tab instead of creating a duplicate.
  let x=TB.find(y=>y.kind=="screen"&&y.sid==t);

  if(!x) x=newTab("screen",t,N[t]);
  actTab(x,np);
  closeSB();
}
function goNew(t){ go(t,0,true); }
function render(){if(!CUR)return;if(CUR.kind!=="screen"){window.__factoryNeedsRenderOnModalClose=true;return;}RENDER_GEN++;ACT.innerHTML=SCR[CUR.sid]();enh()}
function closeTab(t,force){if(!t)return;if(!force&&t.dirty){askClose(t);return}t.modalCleanup?.();const wasCur=CUR===t;t.el.remove();TB.splice(TB.indexOf(t),1);hs=hs.filter(x=>x!==t.id);hi=Math.min(hi,hs.length-1);if(wasCur){CUR=null;ACT=null;const id=[...hs].reverse().find(x=>TB.some(y=>y.id===x)),n=TB.find(y=>y.id===id)||TB.find(y=>y.kind=="screen");if(n){if(t.kind==="page"&&n.kind==="screen"){const needsRender=window.__factoryNeedsRenderOnModalClose===true;window.__factoryNeedsRenderOnModalClose=false;actTab(n,1,{skipReset:true,skipRender:!needsRender});}else actTab(n,1,{skipReset:t.kind==="page",skipRender:t.kind==="page"});}else{window.__factoryNeedsRenderOnModalClose=false;go("home");}t.restoreScroll?.()}else{t.restoreScroll?.();drawTabs()}}
function tryClose(){closeTab(CUR)}
const closePageNow=(target=CUR)=>{if(target&&target.kind=="page")closeTab(target,1);else if(CUR===target){window.__factoryPermissionScreenOverride=null;render()}};window.__factoryClosePageNow=closePageNow;const cl=()=>{const target=window.__factoryActiveWriteUi?.tab||CUR,close=()=>closePageNow(target),deferred=window.__factoryDeferredCloses;if(Array.isArray(deferred)){deferred.push(close);return}close()};
function askClose(t){
 const d=document.createElement("div"),previous=document.activeElement,previousOverflow=document.body.style.overflow;
 d.id="cfm";d.innerHTML=`<section class="cb" role="dialog" aria-modal="true" aria-labelledby="cfm-title" aria-describedby="cfm-desc" tabindex="-1">
 <h3 id="cfm-title">تغييرات غير محفوظة</h3><p id="cfm-desc">هذه الصفحة بها تغييرات غير محفوظة. هل تريد إغلاقها بدون حفظ؟</p>
 <div class="row"><button type="button" class="rd" id="cf1">إغلاق بدون حفظ</button><button type="button" class="g" id="cf2">متابعة التعديل</button></div></section>`;
 let closed=false;
 const finish=discard=>{if(closed)return;closed=true;document.removeEventListener("keydown",key,true);d.remove();document.body.style.overflow=previousOverflow;if(discard)closeTab(t,1);else actTab(t,1);const next=$g('#tabs .tb[aria-pressed="true"]');if(next)next.focus({preventScroll:true});else if(previous?.isConnected)previous.focus({preventScroll:true});};
 const key=e=>{if(e.key==="Escape"){e.preventDefault();finish(false);return;}if(e.key==="Tab"){const buttons=[...d.querySelectorAll("button:not([disabled])")],first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
 d.addEventListener("click",e=>{if(e.target===d)finish(false);});
 document.body.style.overflow="hidden";document.addEventListener("keydown",key,true);document.body.appendChild(d);
 d.querySelector("#cf1").onclick=()=>finish(true);d.querySelector("#cf2").onclick=()=>finish(false);
 d.querySelector("#cf2").focus({preventScroll:true});
}
function bkw(d){let n=hi+d;while(n>=0&&n<hs.length&&!TB.some(x=>x.id===hs[n]))n+=d;if(n<0||n>=hs.length)return;hi=n;actTab(TB.find(x=>x.id===hs[n]),1)}
// Mirror only the public company identity so the logged-out login screen can show it.
// The company logo is the single brand mark: sidebar, boot screen, login page
// and the browser tab all show it, falling back to the bundled app icon.
function brandLogo(){
 const logo=typeof S?.logo==="string"?S.logo:"";
 return /^data:image\//i.test(logo)?logo:"./assets/icon.svg";
}
function syncBrandIcons(){
 const logo=brandLogo();
 document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(link=>{
  const type=link.getAttribute("rel")==="icon"?"image/svg+xml":"image/png";
  if(logo.startsWith("data:image/")){link.type=logo.slice(5,logo.indexOf(";"));link.href=logo;}
  else{link.type=type;link.href="./assets/icon.svg";}
 });
 const boot=document.getElementById("factory-boot-logo");
 if(boot&&logo.startsWith("data:image/"))boot.src=logo;
}
function cachePublicFactoryBranding(){
 const name=String(S?.name||"").trim().slice(0,120);
 if(!name)return;
 const logo=typeof S.logo==="string"&&/^data:image\//i.test(S.logo)?S.logo:"";
 // S starts as an empty shell. Keep the last database-confirmed brand until
 // the current session has hydrated, then replace it with the current DB data.
 let previous=null;
 try{previous=JSON.parse(localStorage.getItem("factory-branding")||"null");}catch(_){}
 const unhydrated=!S?.__hydrated;
 if(unhydrated&&previous&&previous.name&&!logo&&previous.logo)return;
 const value=JSON.stringify({name,logo});
 try{if(localStorage.getItem("factory-branding")!==value)localStorage.setItem("factory-branding",value);}
 catch(error){try{localStorage.setItem("factory-branding",JSON.stringify({name,logo:""}));}catch(_){}}
}
function nav(){return factoryRenderSidebar();}
window.setFactoryAuthProfile=function(profile){window.__factoryAuthProfile=profile||null;if(profile&&!profile.is_admin){who="0";const tabs=allowed();if(!tabs.some(t=>t[0]===tab))tab=tabs[0]?.[0]||"home";}nav();render();};
function repairImportedWarehouseMap(){if(S.warehouseModelVersion===1)return;const raw=S.wh.find(w=>/مواد خام/.test(w.raw?.name||w.name||"")||w._cloudRecordId==="4143faac-cf13-4f8d-b5c2-5da6b11140ab"),finished=S.wh.find(w=>/منتجات نهائية/.test(w.raw?.name||w.name||"")||w._cloudRecordId==="4cffecfb-39d3-47ae-9c7a-97431887f26c"),sup=S.wh.find(w=>/مستلزمات/.test(w.raw?.name||w.name||""));if(!raw||!finished||!sup)return;raw.id=1;raw.name="المخزن الرئيسي مواد خام";finished.id=2;finished.name="المخزن الرئيسي للمنتجات النهائية";const strings=x=>{const out=[];const walk=v=>{if(typeof v==="string")out.push(v);else if(v&&typeof v==="object")Object.values(v).forEach(walk)};walk(x.raw||{});return out.join(" ").toLowerCase()};S.items.forEach(i=>{const text=strings(i);if(/قماش|fabric|textile/.test(text))i.wh=raw.id;else if(/مستلزمات|suppl(y|ies)|accessor/.test(text))i.wh=sup.id;else if(i.wh==1||i.wh==2)i.wh=finished.id});S.warehouseModelVersion=1;sv();render()}
addEventListener("factory-database-ready",repairImportedWarehouseMap,{once:true});
/* ---- print template defaults: restore missing runtime definitions ---- */
const TK={sale:"فاتورة بيع",pur:"فاتورة شراء",receipt:"سند قبض",payment:"سند صرف",po:"أمر إنتاج",stmt:"كشف حساب",rep:"تقرير"};
const TCOL={
 sale:[["ts","وقت الإصدار"],["party","بيانات العميل"],["img","صورة المستند"],["unit","الوحدة"],["note","بيان الصنف"]],
 pur:[["ts","وقت الإصدار"],["party","بيانات المورد"],["img","صورة المستند"],["unit","الوحدة"],["note","بيان الصنف"]],
 receipt:[["ts","وقت الإصدار"],["acct","الحسابات"],["desc","البيان"],["disc","الخصم"]],
 payment:[["ts","وقت الإصدار"],["acct","الحسابات"],["desc","البيان"],["disc","الخصم"]],
 po:[["ts","وقت الإصدار"],["mats","الخامات"],["cost","التكلفة"]],stmt:[],rep:[]
};
function TPL0(){
 const make=title=>({org:S.name||"MS Factory",title,head:"",foot:"شكرًا لتعاملكم معنا",fs:12,mg:10,al:"c",logo:1,bar:1,hide:[]});
 return {sale:make(TK.sale),pur:make(TK.pur),receipt:make(TK.receipt),payment:make(TK.payment),po:make(TK.po),stmt:make(TK.stmt),rep:make(TK.rep)};
}
let TPO=null;
const tsh=(k,field)=>{const t=(TPO&&Array.isArray(TPO.hide)?TPO:(TPO&&TPO[k])||S.tpl?.[k]||TPL0()[k]);return !((t?.hide||[]).includes(field));};
/* ------------------------------------------------------------------ */
function migrate(){S.curs=S.curs||["EGP","USD","EUR"];S.codes=S.codes||[];S.accts.forEach(a=>{if(!a.cur)a.cur="EGP"});S.items.forEach(i=>{if(i.model===undefined)i.model="";Object.keys(i.st).forEach(v=>codeFor(i.id,v))});if(!S.tpl)S.tpl=TPL0();else Object.values(S.tpl).forEach(t=>{if(t.fs===14)t.fs=12});try{const saved=JSON.parse(localStorage.getItem("factory-print-templates")||"null");if(saved&&typeof saved==="object")Object.keys(TK).forEach(k=>{const value=saved[k];if(value&&typeof value==="object")S.tpl[k]={...S.tpl[k],...value,hide:Array.isArray(value.hide)?value.hide:(S.tpl[k].hide||[])}})}catch(error){console.warn("Print template preferences could not be loaded",error)}}
/* ---- unified balance display: positive = due to company, negative = due to partner ---- */
function pvh(v){const s=`${f(Math.abs(v))} ج.م`;return Math.abs(v)<.005?`${f(0)} ج.م`:v<0?`<span class="neg">-${s}</span>`:s}
function lgTbl(ls,sg,pm){let b=0;const rows=srtAsc(ls||[]).map(l=>{b+=(l.dr-l.cr)*sg;const detail=l.rid?`refView(${JSON.stringify(String(l.rid))},${JSON.stringify(l.src||"")})`:"";return `<tr><td>${dfm(l.d||(l.ts?lday(new Date(l.ts)):""))}</td><td>${l.ref}</td><td>${l.desc||""}</td><td>${l.pid?pn(l.pid):""}</td><td>${l.dr?(l.rid?lk(f(l.dr),detail):f(l.dr)):""}</td><td>${l.cr?(l.rid?lk(f(l.cr),detail):f(l.cr)):""}</td><td>${pm?pvh(b):f(b)}</td><td>${rb(l)}</td></tr>`});return `<table class="l"><tr><th>التاريخ</th><th>المرجع</th><th>البيان</th><th>الطرف</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th></th></tr>${rows.reverse().join("")}</table>`}
function drillPartner(id,kind){
 const rows=partnerStatementRows(id),sign=partnerStatementSign(id,kind);let balance=0,totalDebit=0,totalCredit=0;
 const partyLabel=kind==="supplier"?"المورد":kind==="customer"?"العميل":"العميل / المورد";
 const bodyRows=srtAsc(rows).map(row=>{
  const delta=(Number(row.delta)||0)*sign;balance+=delta;
  const debit=sign===-1?Math.max(0,delta):Math.max(0,-delta);
  const credit=sign===-1?Math.max(0,-delta):Math.max(0,delta);
  totalDebit+=debit;totalCredit+=credit;
  return `<tr><td>${dfm(row.d||(row.ts?lday(new Date(row.ts)):""))}</td><td>${factoryEsc(row.ref||"—")}</td><td>${factoryEsc(row.type)}</td><td>${factoryEsc(row.detail||"")}</td><td class="num">${debit>.005?f(debit):"—"}</td><td class="num">${credit>.005?f(credit):"—"}</td><td class="num" style="${balance<-.005?"color:var(--err);":""}">${f(balance)}</td><td>${partnerStatementActions(row)}</td></tr>`;
 }).reverse().join("");
 const closing=sign===1?-pbal(id):pbal(id);
 sh(`<div class="ph"><h3>كشف حساب ${partyLabel}: ${factoryEsc(pn(id))}</h3><div class="row fpage-actions"><button class="g" onclick="stPrint(${id})">🖨️ طباعة</button>${bk}</div></div>
 <div class="factory-party-statement-summary"><div><span>إجمالي المدين</span><b>${f(totalDebit)} ج.م</b></div><div><span>إجمالي الدائن</span><b>${f(totalCredit)} ج.م</b></div><div><span>الرصيد النهائي</span><b>${btxt(closing)} ج.م</b></div></div>
 <div class="factory-table-scroll"><table class="l factory-party-statement"><thead><tr><th>التاريخ</th><th>رقم المستند</th><th>النوع</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th>الإجراءات</th></tr></thead><tbody>${bodyRows||'<tr><td colspan="8" class="mu">لا توجد حركات لهذا الطرف.</td></tr>'}</tbody><tfoot><tr><td colspan="4">الإجمالي</td><td>${f(totalDebit)}</td><td>${f(totalCredit)}</td><td>${btxt(closing)}</td><td></td></tr></tfoot></table></div>
 <p class="mu">${sign===1?"المورد: المدين يقلل الرصيد المستحق للمورد، والدائن يزيده.":"العميل: المدين يزيد المبلغ المستحق من العميل، والدائن يقلله."}</p>`);
}
/* ---- currencies per account (no mixing of different currencies in one total) ---- */
const cur_=a=>(typeof a=="object"?a:ac_(a)).cur||"EGP",cf=(a,v)=>`${f(v)} ${cur_(a)=="EGP"?"ج.م":cur_(a)}`;
function balc(id,fr,to){const a=ac_(id);if(cur_(a)=="EGP")return bal(id,fr,to);return S.L.filter(l=>l.a==id&&(!fr||l.d>=fr)&&(!to||l.d<=to)).reduce((s,l)=>s+(l.fc||0),0)*nat(a)}
function post(d,ref,desc,ls,src,rid,ts){const dr=ls.reduce((a,l)=>a+(l.dr||0),0),cr=ls.reduce((a,l)=>a+(l.cr||0),0);if(Math.abs(dr-cr)>.005)return false;ls.forEach(l=>{if(l.dr||l.cr)S.L.push({d,ts:ts||Date.now(),ref,desc:l.desc||desc||"",a:l.a,dr:l.dr||0,cr:l.cr||0,pid:l.pid||0,src,rid,fc:l.fc||0})});return true}
const curSel=id=>`<div class="row"><select id="${id}">${U(S.curs,c=>`<option>${c}</option>`)}</select><input id="${id}n" placeholder="عملة أخرى: SAR"><button class="g" onclick="curAdd('${id}')">+ إضافة عملة</button></div>`;
function curAdd(id){const c=$("#"+id+"n").value.trim().toUpperCase();if(!c)return;if(!S.curs.includes(c))S.curs.push(c);sv();$("#"+id).innerHTML=U(S.curs,x=>`<option ${x==c?"selected":""}>${x}</option>`);$("#"+id+"n").value=""}
function bForm(){sh(`<h3>حساب نقدي / بنك جديد</h3><input id="bn" placeholder="مثال: بنك مصر / إنستاباي"><label>الحساب الرئيسي (اختياري)</label><select id="bp"><option value="">حساب رئيسي</option>${U(S.accts.filter(a=>a.cash),a=>`<option value="${a.id}">${a.name}</option>`)}</select><label>العملة</label>${curSel("bcu")}<div class="row fpage-actions"><button onclick="saveAcc(1)">حفظ</button>${bk}</div>`)}
function accForm(){sh(`<h3>حساب جديد في شجرة الحسابات</h3><input id="bn" placeholder="اسم الحساب: مصروفات صيانة"><input id="bc" dir="ltr" placeholder="الكود: 5700"><select id="bt">${U(Object.keys(TT),t=>`<option value="${t}">${TT[t]}</option>`)}</select><label>العملة</label>${curSel("bcu")}<label><input type="checkbox" id="bk"> حساب نقدية / بنك (يظهر في السندات)</label><div class="row fpage-actions"><button onclick="saveAcc(0)">حفظ</button>${bk}</div>`)}
function saveAcc(c){const n=$("#bn").value.trim();if(!n){toast("اكتب اسم الحساب");return}if(S.accts.some(a=>a.name==n)){toast("يوجد حساب بنفس الاسم");return}if(!guard())return;const a=mk(uid(),c?"1"+String(S.accts.length+100):($("#bc").value||"9"+S.accts.length),n,c?"A":$("#bt").value,"",c||$("#bk").checked?1:0);a.cur=$("#bcu").value||"EGP";a.parentId=c?($("#bp")?.value||null):null;S.accts.push(a);sv();toast("تم حفظ الحساب");cl()}
function vBank(){return factoryRenderBankScreen();}
function vCoa(){return factoryRenderChartOfAccountsScreen();}

function editAcc(id){
 if(!can("edit"))return;
 const a=ac_(id);if(!a.id)return;
 const parents=S.accts.filter(x=>x.t==="A"&&x.isGroup&&String(x.id)!==String(id));
 const options='<option value="">بدون حساب أب (رئيسي)</option>'+U(parents,x=>'<option value="'+x.id+'" '+(String(a.parentId||"")===String(x.id)?"selected":"")+'>'+factoryEsc(x.code||"")+' — '+factoryEsc(x.name)+'</option>');
 sh(`<h3>تعديل بيانات الحساب</h3>
 <div class="card">يمكن تعديل اسم الحساب ومكانه في شجرة الحسابات. لن تتغير الحركات السابقة أو أرصدتها.</div>
 <label>اسم الحساب</label><input id="an2" value="${factoryEsc(a.name)}" placeholder="اسم الحساب">
 <label>الحساب الرئيسي (الأب)</label><select id="an-parent">${options}</select>
 <label><input id="an-group" type="checkbox" ${a.isGroup?"checked":""}> حساب رئيسي يسمح بإنشاء حسابات فرعية تحته</label><label><input id="an-cash" type="checkbox" ${a.cash?"checked":""}> حساب نقدية / بنك (يظهر في السندات)</label>
 <div class="row fpage-actions"><button onclick="saveAccName(${id})">حفظ التعديلات</button>${bk}</div>`);
}
function saveAccName(id){
 if(!can("edit"))return;
 const a=ac_(id),n=$("#an2")?.value.trim();
 if(!a.id||!n)return;
 if(S.accts.some(x=>String(x.id)!==String(id)&&x.name===n)){toast("يوجد حساب بنفس الاسم");return}
 const parentId=$("#an-parent")?.value||null;
 if(parentId&&String(parentId)===String(id)){toast("لا يمكن جعل الحساب أبًا لنفسه");return}
 if(!guard())return;
 a.name=n;a.parentId=parentId;a.isGroup=!!$("#an-group")?.checked;a.cash=$("#an-cash")?.checked?1:0;
 sv();toast("تم تعديل بيانات الحساب");cl();
}
function drillAcct(id,fr,to){const a=ac_(id),pl="IX".includes(a.t),rep=factoryReportingPeriod();fr=fr??(pl?rep.from:"");to=to||rep.to;const ls=srt(S.L.filter(l=>l.a==id&&(!fr||l.d>=fr)&&l.d<=to));
 if(cur_(a)=="EGP"){sh(`<div class="ph"><h3>${a.name}</h3>${bk}</div>${lgTbl(ls,nat(a))}<b>الرصيد: ${f(bal(id,fr,to))} ج.م</b>`);return}
 let b=0;sh(`<div class="ph"><h3>${accountLabel(a)} (${cur_(a)})</h3>${bk}</div><table class="l"><tr><th>التاريخ / الوقت</th><th>المرجع</th><th>البيان</th><th>الطرف</th><th>المبلغ (${cur_(a)})</th><th>سعر الصرف</th><th>المعادل (ج.م)</th><th>الرصيد (${cur_(a)})</th><th></th></tr>${U(ls,l=>{const s=l.fc||0;b+=s*nat(a);return `<tr><td>${l.ts?fts(l.ts):dfm(l.d)}</td><td>${l.ref}</td><td>${l.desc||""}</td><td>${l.pid?pn(l.pid):""}</td><td>${f(s)}</td><td>${s?f(Math.abs((l.dr-l.cr)/s)):""}</td><td>${f(l.dr-l.cr)}</td><td>${f(b)} ${cur_(a)}</td><td>${rb(l)}</td></tr>`})}</table><b>الرصيد: ${cf(a,balc(id,fr,to))}</b>`)}
function bsHtml(to){const B=a=>bal(a.id,"",to),A_=S.accts.filter(a=>a.t=="A"&&factoryStatementAccountVisible(a,B(a),"",to)),Ls=S.accts.filter(a=>a.t=="L"&&factoryStatementAccountVisible(a,B(a),"",to)),Qs=S.accts.filter(a=>a.t=="Q"&&factoryStatementAccountVisible(a,B(a),"",to)),sm=t=>S.accts.filter(x=>x.t==t).reduce((s,x)=>s+B(x),0),re=sm("I")-sm("X"),cashT=A_.filter(a=>a.cash).reduce((s,a)=>s+B(a),0),cashActivity=A_.some(a=>a.cash&&factoryHasAccountMovement(a.id,"",to)),incomeExpenseActivity=S.accts.some(a=>(a.t=="I"||a.t=="X")&&factoryHasAccountMovement(a.id,"",to)),fo=A_.filter(a=>a.cash&&cur_(a)!="EGP");
 return `<h4 class="mu">قائمة المركز المالي — كما في ${dfm(to)}</h4>`+card("الأصول",sm("A"),U(A_.filter(a=>!a.cash),a=>lr(a.name,B(a),`drillAcct(${a.id})`))+((Math.abs(cashT)>1e-9||cashActivity)?lr("النقد وما في حكمه",cashT,"go('bank')"):"")+U(fo,a=>`<div class="mu" style="padding:2px 24px">${a.name}: ${cf(a,balc(a.id,"",to))} ≈ ${f(B(a))} ج.م (بسعر الصرف المسجّل)</div>`))+card("الالتزامات",sm("L"),U(Ls,a=>lr(a.name,B(a),`drillAcct(${a.id})`)))+card("حقوق الملكية",Qs.reduce((s,a)=>s+B(a),0)+re,U(Qs,a=>lr(a.name,B(a),`drillAcct(${a.id})`))+((Math.abs(re)>1e-9||incomeExpenseActivity)?lr("الأرباح المحتجزة",re,`R.rep='is';R.from='';R.to='${to}';go('rep')`):""))}
function vStatements(){return factoryRenderStatementsScreen();}

function updateStatements(options={}){
 const from=$("#stmt-from")?.value||"",to=$("#stmt-to")?.value||"";
 if(!to){toast("حدد تاريخ نهاية الفترة");return;}
 if(from&&from>to){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية");return;}
 S.rep={...(S.rep||{}),from,to};
 if(!options.preserveCycle)factoryResetPeriodCycle("statements");
 factoryResetAllPeriodOverrides();
 sv();render();
}
function factorySetReportingPeriodPreset(kind){
 const range=factoryCyclePeriod("statements",kind);
 const from=$("#stmt-from"),to=$("#stmt-to");
 if(!from||!to)return;
 from.value=range[0];to.value=range[1];
 updateStatements({preserveCycle:true});
}
function printStatements(){
 const rep=factoryReportingPeriod(),from=rep.from,to=rep.to;
 ppage("القوائم المالية",'<div class="factory-statements-print">'+isHtml(from,to)+bsHtml(to)+'</div>');
}
/* ---- stable barcode per item + color/size (never regenerated on sale/purchase) ---- */
function codeFor(iid,v){let c=S.codes.find(x=>x.iid==iid&&x.v==v);if(c)return c.code;const i=it_(iid),base=nd(i.sku||"IT"+iid);let n=S.codes.filter(x=>x.iid==iid).length+1,code;do{code=base+p2(n++)}while(S.codes.some(x=>x.code==code));S.codes.push({code,iid,v});return code}
const codeLook=(iid,v)=>{const c=S.codes.find(x=>x.iid==iid&&x.v==v);return c?c.code:"(يُنشأ عند أول حركة)"},codeOf=l=>{const c=S.codes.find(x=>x.iid==l.iid&&x.v==l.v);return c?c.code:""};
function showWarehouseBalances(id){
 const i=it_(id);if(!i)return;
 const rows=U(S.wh,w=>{const q=stockAt(i,w.id),v=stockValueAt(i,w.id);return '<tr><td>'+w.name+'</td><td>'+qf(q)+'</td><td>'+f(v)+'</td><td>'+f(q>0?v/q:i.buy)+'</td></tr>'});
 sh('<h3>توزيع مخزون — '+i.name+'</h3><table class="l"><tr><th>المخزن</th><th>الكمية</th><th>القيمة التقديرية</th><th>متوسط التكلفة</th></tr>'+rows+'<tr><th>الإجمالي</th><th>'+qf(tq(i))+'</th><th>'+f(i.val)+'</th><th>'+f(av(i))+'</th></tr></table>'+bk);
}
function stk(d,i,v,q,val,ref,pid,rid,src,wh){codeFor(i.id,v);i.st=i.st||{};i.st[v]=(i.st[v]||0)+q;i.val=(+i.val||0)+val;const warehouseId=Number(wh||i.wh||S.wh[0]?.id||0);S.mv.push({d,ts:Date.now(),iid:i.id,v,q,val,ref,pid:pid||0,rid,src,wh:warehouseId,warehouseName:whn(warehouseId)})}
function showInfo(i,v,price){const[c,z]=!v||v=="-"?["-","-"]:v.split(" / ");$("#info").innerHTML=`<div class="card"><b>${i.name}</b> — النوع: ${whn(i.wh)} | الموديل: ${i.model||"-"} | اللون: ${c} | المقاس: ${z||"-"} | الوحدة: ${i.unit} | الباركود: <code>${v&&v!="-"?codeLook(i.id,v):nd(i.sku)}</code> | السعر: ${f(price)} ج.م</div>`}
function unitSet(){
 const{i}=curIt(),u=$("#un");
 if(i){
  const variant=vk($("#cl").value.trim(),$("#sz").value.trim());
  const itemType=String(i.itemType||"product").toLowerCase();
  const tab=["product","manufactured"].includes(itemType)?"mfg":["purchased","material","supply","consumable"].includes(itemType)?"sup":null;
  if(tab&&$("#ct"))$("#ct").value=tab;
  if(i.wh&&$("#ty")&&[...$("#ty").options].some(o=>String(o.value)===String(i.wh)))$("#ty").value=String(i.wh);
  const variantRow=(i.variants||[]).find(row=>row.v===variant);
  const stockCode=(S.codes||[]).find(row=>row.iid==i.id&&row.v===variant)?.code;
  const barcode=variantRow?.barcode||stockCode||i.sku||"";
  if($("#bcd"))$("#bcd").value=barcode;
  u.value=i.unit;u.disabled=true;
  showInfo(i,variant,dp(i));
 }else{
  if(u.disabled)u.value="";
  u.disabled=D.t!="pur";
  $("#info").innerHTML="";
 }
}
function addBc(){
  const c=nd($("#bcd").value.trim()).toLowerCase();
  if(!c){$("#bmsg").textContent="اكتب كود الصنف أو الباركود أولاً"; return;}
  const h=S.codes.find(x=>x.code.toLowerCase()==c);
  let it=null, v=null;
  if(h){ it=it_(h.iid); v=h.v; }
  else{
    it=S.items.find(x=>nd(x.sku).toLowerCase()==c) || S.items.find(x=>S.codes.some(cd=>cd.iid==x.id && cd.code.toLowerCase()==c));
    if(it){
      const cd=S.codes.find(x=>x.iid==it.id && x.code.toLowerCase()==c);
      if(cd) v=cd.v;
    }
  }
  if(!it){
    const safeC=String(c).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
    $("#bmsg").innerHTML=`<span style="color:#c0392b;font-weight:700">⚠️ الباركود غير موجود: ${safeC}</span>`;
    toast("الباركود غير موجود: "+c);
    return;
  }
  if(!v) v=vk($("#cl").value.trim(),$("#sz").value.trim());
  if(v=="-" && D.t!="pur" && !h) v=bestV(it);
  fillIt();
  if($("#it")) $("#it").value=it.id; else $("#in").value=it.name;
  if(v && v!="-"){ const parts=v.split(" / "); if(parts[0] && parts[0]!="-") $("#cl").value=parts[0]; if(parts[1]) $("#sz").value=parts[1]; }
  const isSale=D.t=="sale"||D.t=="sret";
  const pr=+$ ("#pc").value || (isSale ? (it.retail||sug(it,"r")||it.buy) : it.buy) || dp(it);
  const bcCode=codeLook(it.id, v);
  $("#info").innerHTML=`<div class="card" style="border-right:4px solid #1877f2"><b>${it.name}</b> — ${whn(it.wh)} | الموديل: ${it.model||"-"} | الوحدة: ${it.unit} | المخزن: ${whn(it.wh)}<br>اللون: ${v.split(" / ")[0]||"-"} | المقاس: ${v.split(" / ")[1]||"-"} | الباركود: <code>${bcCode}</code><br>سعر البيع: ${f(it.retail)} | جملة: ${f(it.wholesale)} | شراء: ${f(it.buy)} | تكلفة: ${f(av(it))}</div>`;
  D.lines.push({iid:it.id,name:it.name,v,qty:+$("#q").value||1,price:pr,cost:avAt(it,+$("#ty").value||it.wh)||it.buy||0,note:$("#ln").value.trim(),unit:it.unit,sku:it.sku,model:it.model||"",barcode:bcCode});
  clr(["cl","sz","pc","ln","q","bcd"]);

  $("#bmsg").innerHTML=`<span style="color:#1565c0">✅ تمت إضافة: ${it.name} — ${v} — ${bcCode}</span>`;
  drawL();
}
function docLb(id){const d=S.docs.find(x=>x.id==id);labels(d.lines.filter(l=>l.iid).map(l=>{const it=it_(l.iid)||{};return {c:codeFor(l.iid,l.v),t:l.name,s:`${it.model?it.model+" · ":""}${l.v!="-"?l.v+" · ":""}${qf(l.qty)} ${l.unit||""}`}}))}

/* ================= V2 PATCH 2: filters, vouchers, production, item movement ================= */
function resetPeriodFiltersForScreen(sid){
 // Screen-level date filters are temporary overrides of the statements period.
 // Keep them while navigating; signOutNow clears them for the next session.
}
const fv=(k,i)=>{const state=FL[k]||{};if(Object.prototype.hasOwnProperty.call(state,i))return state[i]??"";const period=factoryReportingPeriod();return i==="from"?period.from:i==="to"?period.to:"";},ci=(s,q)=>!q||String(s||"").toLowerCase().includes(String(q).toLowerCase()),fin=(k,d)=>(!fv(k,"from")||d>=fv(k,"from"))&&(!fv(k,"to")||d<=fv(k,"to"));
function fpr(k,x){FL[k]=FL[k]||{};[FL[k].from,FL[k].to]=factoryCyclePeriod("filter:"+k,x);FL[k]._quickPeriod=x;render()}
function persistFilterDateUi(key,open){FL[key]=FL[key]||{};FL[key]._dateOpen=!!open;}
function toggleFilterDates(btn){const card=btn?.closest(".filter-card");if(!card)return;const open=card.classList.toggle("date-range-open"),key=card.dataset.filterGroup,panel=card.querySelector(".filter-date-panel");if(key)persistFilterDateUi(key,open);if(panel){panel.hidden=!open;panel.setAttribute("aria-hidden",String(!open));}btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"إخفاء الفترة":"تحديد الفترة";}
function fbarType(k,id,el){
 FL[k]=FL[k]||{};FL[k][id]=el.value;
 const key=k+":"+id;
 window.__fbarTimers=window.__fbarTimers||{};
 if(window.__fbarTimers[key])clearTimeout(window.__fbarTimers[key]);
 // Re-render the filtered rows while keeping the search input focused. This
 // avoids relying on mobile WebView focusout/Enter behavior to apply filters.
 window.__fbarTimers[key]=setTimeout(()=>{
  const active=el,selectionStart=active.selectionStart,selectionEnd=active.selectionEnd;
  render();
  const replacement=[...(ACT||document).querySelectorAll('[data-filter-search]')].find(node=>node.dataset.filterKey===k&&node.dataset.filterId===id);
  if(replacement){replacement.focus({preventScroll:true});try{replacement.setSelectionRange(selectionStart,selectionEnd)}catch(_){}}
  delete window.__fbarTimers[key];
 },220);
}
function fbarCommit(k,id,el){
 FL[k]=FL[k]||{};FL[k][id]=el.value;const key=k+":"+id;
 if(window.__fbarTimers&&window.__fbarTimers[key]){clearTimeout(window.__fbarTimers[key]);delete window.__fbarTimers[key];}
 render();
}
let FILTER_DATE_PENDING=Object.create(null);
function stageFilterDateField(el){
 const key=el.dataset.filterKey,id=el.dataset.filterId;
 if(!key||!id)return;
 if(!FILTER_DATE_PENDING[key])FILTER_DATE_PENDING[key]={};
 FILTER_DATE_PENDING[key][id]=el.value;
 factoryResetPeriodCycle("filter:"+key);
 if(FL[key])delete FL[key]._quickPeriod;
}
function commitFilterDateGroup(key){
 const card=[...document.querySelectorAll(".filter-card[data-filter-group]")].find(x=>x.dataset.filterGroup===key);
 if(!card)return;
 FL[key]=FL[key]||{};
 const pending=FILTER_DATE_PENDING[key]||{},current=FL[key],period=factoryReportingPeriod();
 const from=Object.prototype.hasOwnProperty.call(pending,"from")?pending.from:(current.from??period.from);
 const to=Object.prototype.hasOwnProperty.call(pending,"to")?pending.to:(current.to??period.to);
 if(from&&to&&from>to){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية");return;}
 Object.assign(current,pending);
 delete FILTER_DATE_PENDING[key];
 render();
}
document.addEventListener("input",event=>{
 const el=event.target;
 if(!(el instanceof HTMLInputElement))return;
 const key=el.dataset.filterKey,id=el.dataset.filterId;
 if(key&&id&&el.hasAttribute("data-filter-search"))fbarType(key,id,el);
 if(key&&id&&el.hasAttribute("data-filter-date-field"))stageFilterDateField(el);
});
document.addEventListener("change",event=>{
 const el=event.target;
 if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement))return;
 const key=el.dataset.filterKey,id=el.dataset.filterId;
 if(key&&id&&el.hasAttribute("data-filter-select")){FL[key]=FL[key]||{};FL[key][id]=el.value;render();return;}
 if(key&&id&&el.hasAttribute("data-filter-date-field"))stageFilterDateField(el);
});
document.addEventListener("focusout",event=>{
 const el=event.target;
 if(!(el instanceof HTMLInputElement))return;
 if(el.hasAttribute("data-filter-search"))fbarCommit(el.dataset.filterKey,el.dataset.filterId,el);

},true);
document.addEventListener("keydown",event=>{
 if(event.key!=="Enter")return;
 const el=event.target;
 if(!(el instanceof HTMLInputElement))return;
 if(el.hasAttribute("data-filter-search")){event.preventDefault();fbarCommit(el.dataset.filterKey,el.dataset.filterId,el);}
 else if(el.hasAttribute("data-filter-date-field")){event.preventDefault();commitFilterDateGroup(el.dataset.filterKey);}
});
/* ---- invoices: payment status from linked vouchers ---- */
const allocationDirection=d=>d?.t==="sale"||d?.t==="pret"?"in":d?.t==="pur"||d?.t==="sret"?"out":"",paidOf=(d,ex)=>S.vch.filter(v=>v.id!=ex&&(!allocationDirection(d)||v.dir===allocationDirection(d))).reduce((a,v)=>a+((v.alloc||{})[d.id]||0),0),remOf=(d,ex)=>d.total-paidOf(d,ex),stOf=d=>{if(d.t!="sale"&&d.t!="pur")return "—";return remOf(d)<=.005?"مسددة":paidOf(d)>.005?"مسددة جزئيًا":"غير مسددة"};
function vDocs(t){return factoryRenderDocumentsScreen(t);}

function vParty(c){return factoryRenderPartyScreen(c);}

function vVch(dir){return factoryRenderVouchersScreen(dir);}

function vForm(dir,p){
 p=p||{};
 const al=p.alloc||{};
 // One voucher carries one amount; the account rows only say how it is split
 // (500 cash + 500 bank), so the total is never typed twice.
 V={dir,ln:(p.ln||[]).map(l=>({...l})),ac:(p.ac||[]).map(a=>({...a})),img:p.img||"",edit:p.id||0,alloc:{...al},lk:p.id&&Object.keys(al).length?1:0};
 const ui=(ar,en)=>LANGEN?en:ar;
 const cashAccts=S.accts.filter(a=>a.cash);
 const opts=sel=>U(cashAccts,a=>`<option value="${a.id}"${String(sel||"")===String(a.id)?" selected":""}>${a.name} (${cur_(a)})</option>`);
 sh(`<div class="factory-voucher-form"><h3>${dir=="in"?ui("سند قبض","Receipt voucher"):ui("سند دفع","Payment voucher")} ${p.id?ui("— تعديل","— edit"):""}</h3>
 <div class="row doc-row doc-row-head"><div><label>${ui("التاريخ","Date")}</label><input id="vd" type="date" value="${p.date||''}"></div>
 <div><label>${ui("المرجع","Reference")}</label><input id="vr" disabled placeholder="${ui("تلقائي","Automatic")}" value="${p.id?p.no:""}">
 <label class="doc-inline-check"><input type="checkbox" id="v0" checked onchange="$('#vr').disabled=this.checked"> ${ui("تلقائي","Automatic")}</label></div></div>

 <div class="row doc-row doc-row-amount">
 <div><label>${ui("المبلغ الإجمالي","Total amount")}</label><input id="vtotal" type="number" inputmode="decimal" placeholder="${ui("مثال: 1000","e.g. 1000")}" value="${p.total||""}" oninput="vTot()"></div>
 <div><label>${dir=="in"?ui("مقبوض في","Received in"):ui("مدفوع من","Paid from")}</label><select id="va" onchange="vcur()">${opts(cashAccts[0]&&cashAccts[0].id)}</select></div>
 <div><label>${ui("الجزء من هذا الحساب","Share of this account")}</label><input id="vm" type="number" inputmode="decimal" placeholder="${ui("المبلغ","Amount")}"></div>
 <div><label>${ui("سعر الصرف","Exchange rate")}</label><input id="vfx" type="number" inputmode="decimal" placeholder="${ui("سعر الصرف","Rate")}" style="display:none"></div>
 </div>
 <p class="mu">${ui("اكتب المبلغ مرة واحدة، ووزّعه بعدها على الحسابات (نقدي وبنك مثلًا).","Enter the amount once, then split it across the accounts below (cash and bank, for example).")}</p>
 <div class="row doc-row doc-row-amount-actions"><button type="button" class="g" onclick="vAc()">${ui("أضف حسابًا","Add account")}</button><button type="button" class="g" onclick="vSplit()">${ui("تقسيم بالتساوي","Split evenly")}</button><button type="button" class="g" onclick="vFill()">${ui("ضع الباقي هنا","Put the rest here")}</button></div>
 <div id="vs"></div>

 <div class="row doc-row doc-row-party"><div><label>${dir=="in"?ui("الدافع","Payer"):ui("المستفيد","Payee")}</label><select id="vt" onchange="vpt()"><option value="c">${ui("عميل","Customer")}</option><option value="s">${ui("مورد","Supplier")}</option><option value="o">${ui("آخر","Other")}</option></select></div><div><label>${ui("الحساب","Account")}</label><select id="vp" onchange="vlab();lkDraw()"></select><input id="vo" placeholder="${ui("اسم الجهة","Party name")}" style="display:none"></div></div>
 <p class="mu" id="vlab"></p>

 <label class="doc-inline-check"><input type="checkbox" id="lkc" ${V.lk?"checked":""} onchange="lkTog()"> ${ui("ربط السند بفواتير محددة","Link this voucher to specific invoices")}</label>
 <p class="mu">${ui("اتركه بدون تعليم لو الدفعة على الحساب، وعلّمه فقط عند تسديد فواتير معينة.","Leave it unticked for an on-account payment; tick it only to settle specific invoices.")}</p>
 <div id="lkw"></div>

 <div class="row doc-row doc-row-meta">
 <div><label>${ui("البيان","Description")}</label><input id="vx" placeholder="${ui("بيان السند: دفعة تحت الحساب","Voucher description: payment on account")}" value="${p.desc||""}"></div>
 <div><label>${ui("عنوان مخصص","Custom title")}</label><input id="vtl" placeholder="${ui("إيصال صرف نقدية","Cash payment receipt")}" value="${p.title||''}"></div>
 <div><label>${ui("تابع لـ","Linked to")}</label><select id="vl"><option value="sales">${ui("المبيعات / عام","Sales / general")}</option>${U(S.po,o=>`<option value="${o.id}">${ui("أمر إنتاج","Production order")} ${o.no}</option>`)}</select></div>
 </div>
 <div class="row doc-row"><div><label>${ui("صورة","Image")}</label><input type="file" accept="image/*" onchange="pick(this,v=>V.img=v)"></div></div>
 <p id="ve" class="mu"></p><div class="row fpage-actions doc-actions"><button class="doc-save" onclick="saveV()">${ico("save")}<span>${ui("حفظ","Save")}</span></button>${bk}</div></div>`);
 if(p.id){const pp=S.partners.find(x=>x.id==p.pid)||{};$("#vt").value=p.pid?(pp.s&&!pp.c?"s":"c"):"o";vpt();if(p.pid)$("#vp").value=p.pid;else $("#vo").value=p.who||"";if(p.link)$("#vl").value=p.link;vlab()}
 else vpt();
 vcur();lkDraw();drawV();
}
/* ---------- voucher draft: one total, split across cash accounts ---------- */
// Accounts side vs party side must balance before the voucher can post.
const vsum=()=>[V.ac.reduce((a,x)=>a+(Number(x.m)||0),0),V.ln.reduce((a,l)=>a+(Number(l.m)||0)-(Number(l.x)||0),0)];
const vAcTotal=()=>V.ac.reduce((n,x)=>n+(Number(x.m)||0),0);
const vTotal=()=>{const t=Number($("#vtotal")?.value)||0;return t>0?t:vAcTotal()};
function vTot(){drawV()}
function vSyncTotal(){const t=$("#vtotal");if(!t)return;const s=vAcTotal();if(s>0&&!Number(t.value))t.value=s}
function vAc(){
 const raw=Number($("#vm")?.value)||0;
 if(!(raw>0))return;
 const a=ac_(+$("#va").value);
 if(!a||a.id==null){toast("اختر حسابًا صحيحًا");return}
 const fo=cur_(a)!=="EGP";
 let row={a:a.id,m:raw,cur:cur_(a)};
 if(fo){
  const rate=Number($("#vfx")?.value)||0;
  if(!(rate>0)){toast("اكتب سعر الصرف للعملة "+cur_(a));return}
  row={a:a.id,m:Math.round(raw*rate*100)/100,fc:raw,rate,cur:cur_(a)};
 }
 const same=V.ac.findIndex(x=>String(x.a)===String(a.id)&&!x.fc&&!row.fc);
 if(same>=0)V.ac[same].m=Math.round((Number(V.ac[same].m)+row.m)*100)/100;else V.ac.push(row);
 clr(["vm","vfx"]);drawV();
}
function vSplit(){const t=vTotal();if(!(t>0)){toast("اكتب المبلغ الإجمالي أولًا");return}if(!V.ac.length){toast("أضف حسابًا واحدًا على الأقل");return}
 const each=Math.round(t/V.ac.length*100)/100,last=Math.round((t-each*(V.ac.length-1))*100)/100;
 V.ac.forEach((x,i)=>{x.m=i===V.ac.length-1?last:each;x.fc=0;delete x.rate});drawV();
}
function vFill(){const t=vTotal();if(!(t>0)){toast("اكتب المبلغ الإجمالي أولًا");return}const id=+$("#va").value;if(!id){toast("اختر حسابًا");return}
 const rest=Math.round((t-V.ac.filter(x=>String(x.a)!==String(id)).reduce((n,x)=>n+(Number(x.m)||0),0))*100)/100;
 if(!(rest>0)){toast("لا يوجد مبلغ متبقٍ لتوزيعه");return}
 const row=V.ac.find(x=>String(x.a)===String(id));if(row){row.m=rest;row.fc=0;delete row.rate}else V.ac.push({a:id,m:rest,cur:cur_(ac_(id))});
 drawV();
}
function drawV(){
 const total=vTotal(),split=vAcTotal(),diff=Math.round((total-split)*100)/100;
 const ok=total>0&&Math.abs(diff)<.005;
 const money=x=>f(Number(x)||0)+" ج.م";
 $("#vs").innerHTML=`<table class="factory-voucher-split"><thead><tr><th>الحساب</th><th>المبلغ</th><th></th></tr></thead><tbody>${
  V.ac.length?U(V.ac,(x,i)=>`<tr><td>${an(x.a)}</td><td>${x.fc?`${f(x.fc)} ${x.cur} × ${x.rate} = ${money(x.m)}`:money(x.m)}</td><td><button type="button" class="d" aria-label="حذف الحساب" onclick="V.ac.splice(${i},1);drawV()">✕</button></td></tr>`)
  :'<tr><td colspan="3" class="mu">لم تُوزَّع أي مبالغ بعد</td></tr>'
 }</tbody><tfoot><tr><th>الإجمالي الموزَّع</th><th>${money(split)}</th><th></th></tr></tfoot></table>
 <p class="factory-voucher-balance ${ok?'ok':'warn'}">${
  ok?`✅ ${money(total)} موزَّعة بالكامل`
  :total<=0?'اكتب المبلغ الإجمالي ثم وزّعه على الحسابات'
  :diff>0?`⚠️ متبقٍ للتوزيع: ${money(diff)}`
  :`⚠️ الموزَّع أكثر من الإجمالي بـ ${money(-diff)}`
 }</p>`;
}
function vcur(){
 const a=ac_(+$("#va").value),fo=cur_(a)!="EGP";
 if($("#vfx"))$("#vfx").style.display=fo?"":"none";
 if($("#vm"))$("#vm").placeholder=fo?"الجزء بـ "+cur_(a):"الجزء من هذا الحساب";
}
function vpt(){const t=$("#vt").value;$("#vp").style.display=t=="o"?"none":"";$("#vo").style.display=t=="o"?"":"none";$("#vp").innerHTML=U(S.partners.filter(p=>(t=="c"?p.c:p.s)&&p.active!==false),p=>`<option value="${p.id}">${p.name}</option>`);vlab();lkDraw()}
// The party label is shown next to the payer/payee select; no separate account
// picker exists any more, so this only keeps the label in sync.
function vlab(){const t=$("#vt").value,el=$("#vlab");if(!el)return;el.textContent=t==="o"?"":(t==="c"?"حساب العميل: ":"حساب المورد: ")+pn(+$("#vp").value)}
function lkTog(){V.lk=$("#lkc").checked?1:0;lkDraw()}
function lkDraw(){const ui=(ar,en)=>LANGEN?en:ar,w=$("#lkw");if(!w)return;if(!V.lk){w.innerHTML="";return}const t=$("#vt").value;if(t==="o"){w.innerHTML='<p class="mu">'+ui("اختر عميلًا أو موردًا لربط السند بحركات الطرف","Choose a customer or supplier to link this voucher")+'</p>';return}const pid=+$("#vp").value,dt=t==="c"?(V.dir==="in"?"sale":"sret"):(V.dir==="in"?"pret":"pur"),refund=dt==="sret"||dt==="pret",l=S.docs.filter(d=>d.t==dt&&d.pid==pid&&remOf(d,V.edit)>.005),documentLabel=refund?ui("المرتجع","Return"):ui("الفاتورة","Invoice"),settlementLabel=refund?(V.dir==="in"?ui("المبلغ المسترد من المورد","Refund received from supplier"):ui("المبلغ المدفوع للعميل","Refund paid to customer")):(V.dir==="in"?ui("المبلغ المقبوض من العميل","Amount received from customer"):ui("المبلغ المدفوع للمورد","Amount paid to supplier"));
 w.innerHTML=l.length?'<table><tr><th>'+documentLabel+'</th><th>'+ui("التاريخ","Date")+'</th><th>'+ui("الإجمالي","Total")+'</th><th>'+ui("تمت تسويته سابقًا","Previously settled")+'</th><th>'+ui("المتبقي","Remaining")+'</th><th>'+settlementLabel+'</th></tr>'+U(l,d=>'<tr><td>'+factoryEsc(d.no)+'</td><td>'+dfm(d.date)+'</td><td>'+f(d.total)+'</td><td>'+f(paidOf(d,V.edit))+'</td><td>'+f(remOf(d,V.edit))+'</td><td><input type="number" data-d="'+d.id+'" data-r="'+remOf(d,V.edit)+'" value="'+(V.alloc[d.id]||"")+'" placeholder="0" style="margin:0;width:110px" onchange="lkSet(this)"></td></tr>')+'</table><div class="row"><input id="lkamt" type="number" placeholder="'+ui("مبلغ يُوزَّع تلقائيًا على الأقدم","Amount to allocate automatically, oldest first")+'"><button class="g" onclick="lkAuto()">'+ui("توزيع تلقائي","Allocate automatically")+'</button></div><b id="lkt"></b>':'<p class="mu">'+ui("لا توجد حركات مستحقة لهذا الطرف","No outstanding transactions for this party")+'</p>';lkTot()}
function lkSet(e){let v=+e.value||0;const r=+e.dataset.r;if(v>r+.005){v=r;e.value=r;toast("المبلغ لا يزيد عن المتبقي")}if(v>0)V.alloc[e.dataset.d]=v;else delete V.alloc[e.dataset.d];lkTot()}
function lkAuto(){let m=+$("#lkamt").value||0;V.alloc={};$("#lkw").querySelectorAll("input[data-d]").forEach(e=>{const r=+e.dataset.r,v=Math.min(m,r);e.value=v||"";if(v>0)V.alloc[e.dataset.d]=v;m-=v});lkTot()}
function lkTot(){
 const s=Object.values(V.alloc).reduce((a,b)=>a+(Number(b)||0),0),t=$("#vt")?.value;
 const refund=(t==="c"&&V.dir==="out")||(t==="s"&&V.dir==="in");
 const prefix=refund?(LANGEN?"Total returns settled: ":"إجمالي تسوية المرتجعات: "):(LANGEN?"Total invoices to settle: ":"إجمالي ما سيُسدَّد من الفواتير: ");
 const total=vTotal(),diff=Math.round((total-s)*100)/100;
 if($("#lkt"))$("#lkt").textContent=prefix+f(s)+" ج.م"+(total>0?(Math.abs(diff)<.005?" ✅":" ⚠️ "+f(diff)+" ج.م"):"");
}
async function saveV(){
 if(!CUR||CUR.kind!=="page")return;
 const lockKey="saveV:"+String(CUR.id||"form");if(!lockFactorySave(lockKey))return;
 const formState=captureFactoryFormInputs(),beforeAc=V.ac.slice(),beforeLn=V.ln.slice();
 let addedAc=[],addedLn=[],removedLn=[];
 const rollbackDraft=()=>{
  V.ac=V.ac.filter(x=>!addedAc.includes(x));
  V.ln=V.ln.filter(x=>!addedLn.includes(x));
  beforeLn.forEach((line,index)=>{if(removedLn.includes(line)&&!V.ln.includes(line))V.ln.splice(Math.min(index,V.ln.length),0,line)});
  restoreFactoryFormInputs(formState);
 };
 try{
  // A pending split row typed in the input still counts when saving.
  if(Number($("#vm")?.value)>0){vAc();if(!V.ac.length)return}
  const total=Number($("#vtotal")?.value)||vAcTotal();
  if(!(total>0)){toast("اكتب المبلغ الإجمالي للسند");return}
  const split=vAcTotal();
  if(Math.abs(total-split)>.005){$("#ve").textContent=`مجموع الحسابات (${f(split)} ج.م) لازم يساوي المبلغ الإجمالي (${f(total)} ج.م)`;return}
  markFactoryFormInputs(formState);addedAc=V.ac.filter(x=>!beforeAc.includes(x));
  const t=$("#vt").value,pid=t==="o"?0:+$("#vp").value;
  if(V.lk){
   const rows=Object.entries(V.alloc).filter(([,m])=>Number(m)>0);
   if(!rows.length){rollbackDraft();toast("حدد المبالغ على الفواتير أو المرتجعات المراد تسويتها");return}
   for(const[id,m]of rows){const d=S.docs.find(x=>String(x.id)===String(id));if(!d||allocationDirection(d)!==V.dir||String(d.pid)!==String($("#vp").value)||Number(m)>remOf(d,V.edit)+.005){rollbackDraft();toast("التسوية لا تطابق نوع السند أو الطرف أو المتبقي من الحركة");return}}
   const allocTotal=rows.reduce((a,[,m])=>a+Number(m),0);
   if(Math.abs(allocTotal-total)>.005){$("#ve").textContent=`إجمالي تسوية الفواتير (${f(allocTotal)} ج.م) لازم يساوي المبلغ الإجمالي (${f(total)} ج.م)`;return}
   const docs=rows.map(([id])=>S.docs.find(x=>String(x.id)===String(id))),nos=docs.map(d=>d.no).join("، "),refund=docs.some(d=>d.t==="sret"||d.t==="pret");
   V.ln=V.ln.filter(l=>l.a!=="p");
   V.ln.push({a:"p",d:(refund?"تسوية مرتجعات: ":"سداد فواتير: ")+nos,m:allocTotal,x:0,lbl:"حساب الطرف"});
  }else if(!V.ln.length){
   // On-account voucher: the whole amount sits on the party account.
   V.ln.push({a:"p",d:$("#vx").value||"دفعة تحت الحساب",m:total,x:0,lbl:"حساب الطرف"});
  }
  addedAc=V.ac.filter(x=>!beforeAc.includes(x));addedLn=V.ln.filter(x=>!beforeLn.includes(x));removedLn=beforeLn.filter(x=>!V.ln.includes(x));
  const[a,b]=vsum();
  if(!a||Math.abs(a-b)>.005){rollbackDraft();$("#ve").textContent="مجموع الحسابات لازم يساوي مجموع البنود";return}
  if(!guard()){rollbackDraft();return}
  const dir=V.dir,d=$("#vd").value||td(),old=V.edit?S.vch.find(x=>x.id==V.edit):null,oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="vch").map(x=>({...x})):[],ledgerBefore=new Set(S.L);
  if(old){rev(old.id,"vch");S.vch=S.vch.filter(x=>x!==old)}
  const id=old?old.id:uid(),no=old?old.no:$("#v0").checked?(dir==="in"?"RC-":"PY-")+pad(S.vch.filter(x=>x.dir==dir).length+1):$("#vr").value.trim()||"—",ts=old?old.ts:Date.now(),Ls=[];
  V.ac.forEach(x=>Ls.push(dir==="in"?{a:x.a,dr:x.m,fc:x.fc||0}:{a:x.a,cr:x.m,fc:x.fc?-x.fc:0}));
  V.ln.forEach(l=>{const n=l.m-l.x,p=l.a==="p",a2=p?(t==="s"?ak("ap"):ak("ar")):+l.a;Ls.push(dir==="in"?{a:a2,cr:n,pid:p?pid:0,desc:l.d}:{a:a2,dr:n,pid:p?pid:0,desc:l.d})});
  if(!post(d,no,$("#vx").value||$("#vtl").value,Ls,"vch",id,ts)){
   if(old){oldLedger.forEach(x=>S.L.push(x));if(!S.vch.includes(old))S.vch.push(old)}
   rollbackDraft();toast("تعذر حفظ السند لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.");return
  }
  const l=$("#vl").value,voucher={id,no,date:d,ts,dir,title:$("#vtl").value,pid,who:t==="o"?$("#vo").value:pn(pid),desc:$("#vx").value,ac:V.ac,ln:V.ln,link:l==="sales"?l:+l,img:V.img,total:total,alloc:V.lk?{...V.alloc}:{},cloudId:old?.cloudId||"",batchKey:old?.batchKey||""};
  S.vch.push(voucher);const addedLedger=S.L.filter(x=>!ledgerBefore.has(x));
  const saved=await persistFactoryMutation(()=>{
   const at=S.vch.indexOf(voucher);if(at>=0)S.vch.splice(at,1);
   rollbackFactoryRows(addedLedger,[]);
   if(old){oldLedger.forEach(x=>S.L.push(x));if(!S.vch.includes(old))S.vch.push(old)}
   rollbackDraft();
  });
  if(!saved){toast("تعذر حفظ السند في قاعدة البيانات؛ تم إلغاء القيد وإعادة بيانات النموذج");return}
  toast("تم حفظ السند "+no);cl();
 }finally{unlockFactorySave(lockKey)}
}

/* ---- production orders: planned vs received table, barcode preview anytime ---- */
function poRows(o){const it=S.items.find(x=>x.name==pnm(o)),rec={};(o.rec||[]).forEach(r=>rec[r.v]=r.qty);return o.subs.map(s=>{const[c,z]=s.v=="-"?["-","-"]:s.v.split(" / "),r=o.st==2?(rec[s.v]||0):0;return {name:pnm(o),type:whName(o.wh),model:it?it.model||"":"",c:c||"-",z:z||"-",v:s.v,p:s.qty,r,diff:r-s.qty,pct:s.qty?Math.round(r/s.qty*100):0}})}
const poHead=["الصنف","النوع / الموديل","اللون","المقاس","الكمية المخططة","الكمية المستلمة","الفرق","نسبة التنفيذ"];
function poTbl(o){const rs=poRows(o),tp=rs.reduce((a,r)=>a+r.p,0),tr=rs.reduce((a,r)=>a+r.r,0);return `<table class="l"><tr>${U(poHead,h=>`<th>${h}</th>`)}</tr>${U(rs,r=>`<tr><td>${r.name}</td><td>${r.type}${r.model?" / "+r.model:""}</td><td>${r.c}</td><td>${r.z}</td><td>${qf(r.p)}</td><td>${qf(r.r)}</td><td>${qf(r.diff)}</td><td>${r.pct}%</td></tr>`)}<tr><th colspan="4">الإجمالي</th><th>${qf(tp)}</th><th>${qf(tr)}</th><th>${qf(tr-tp)}</th><th>${tp?Math.round(tr/tp*100):0}%</th></tr></table>`}
function vProd(){return factoryRenderProductionScreen();}

function poLb(id){const o=S.po.find(x=>x.id==id),it=ensureItem(pnm(o),o.wh||FW(),"قطعة");labels(o.subs.map(s=>{const q=o.st==2?((o.rec.find(r=>r.v==s.v)||{}).qty||0):s.qty;return {c:codeFor(it.id,s.v),t:it.name,s:`${it.model?it.model+" · ":""}${s.v!="-"?s.v+" · ":""}${qf(q)} قطعة ${o.st==2?"مستلمة":"مخططة"}`}}))}
function savePO(){if(!CUR||CUR.kind!="page")return;if(+$("#xm").value)addX();const m=$("#cm").value=="m",c=$("#cd").value.trim(),nm=$("#pin").value.trim(),subs=subsOf();if(!nm||!subs.length||(m&&!c)){toast("اكتب الصنف وحدد كميات الألوان والمقاسات"+(m?" والكود":""));return}if(!guard())return;const old=PS.edit?S.po.find(x=>x.id==PS.edit):null;if(old)rev(old.id,"po");ensureItem(nm,+$("#pwh").value,"قطعة");
 const o={id:old?old.id:uid(),no:old?old.no:m?c:"PO-"+pad(S.po.length+1),date:$("#pdate").value||td(),due:$("#pdue").value||"",ts:old?old.ts:Date.now(),desc:$("#pdsc").value,iname:nm,wh:+$("#pwh").value,subs,mats:PS.mats,x:PS.x,st:0,matCost:0,rec:[],wc:old?old.wc||0:0};if(old)S.po[S.po.indexOf(old)]=o;else S.po.push(o);sv();toast("تم حفظ أمر الإنتاج "+o.no);cl()}
function rcvForm(id){const o=S.po.find(x=>x.id==id),rows=poRows(o);sh(`<h3>تأكيد تسليم أمر ${o.no} للمخزن ومطابقة الكميات</h3><div class="row"><input id="rn" value="${pnm(o)}" placeholder="اسم الصنف"><select id="rw">${U(S.wh,w=>`<option value="${w.id}" ${o.wh==w.id?"selected":""}>${whName(w.id)}</option>`)}</select></div><p class="mu">لو الصنف غير موجود في المخزن الفرعي المختار هيتضاف تلقائيًا بالكميات المستلمة.</p><table><tr>${U(poHead,h=>`<th>${h.replace("المستلمة","المستلمة فعليًا")}</th>`)}</tr>${U(rows,(r,i)=>`<tr><td>${r.name}</td><td>${r.type}${r.model?" / "+r.model:""}</td><td>${r.c}</td><td>${r.z}</td><td>${qf(r.p)}</td><td><input type="number" id="rc${i}" value="${r.p}" style="margin:0;width:90px" oninput="rcvUp(${i},${r.p})"></td><td id="df${i}">0</td><td id="pc${i}">100%</td></tr>`)}</table><p>التكلفة الحالية للأمر: <b>${f(poCost(o))} ج.م</b> (تتوزع على الكمية المستلمة)</p><div class="row fpage-actions"><button onclick="confRcv(${id})">تأكيد الاستلام وطباعة الباركود</button>${bk}</div>`)}
function rcvUp(i,p){const v=+$("#rc"+i).value||0;$("#df"+i).textContent=qf(v-p);$("#pc"+i).textContent=(p?Math.round(v/p*100):0)+"%"}
async function confRcv(id){
 if(!CUR||CUR.kind!=="page")return;const lockKey="confRcv:"+String(id);if(!lockFactorySave(lockKey))return;
 try{
  const o=S.po.find(x=>String(x.id)===String(id));if(!o||Number(o.st)!==1){toast("أمر الإنتاج غير موجود أو تم تسليمه بالفعل");return}
  const rec=o.subs.map((s,i)=>({v:s.v,qty:+$("#rc"+i).value||0})),rq=rec.reduce((a,r)=>a+r.qty,0);
  if(rec.some(r=>!Number.isFinite(r.qty)||r.qty<0)||!(rq>0)){toast("اكتب كميات مستلمة صحيحة ولا تستخدم كمية سالبة");return}
  if(!guard())return;
  const c=poCost(o),d=td(),ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),itemsBefore=new Set(S.items),previous={st:o.st,done:o.done,rec:o.rec,iname:o.iname,wh:o.wh};
  if(!post(d,o.no,"تسليم أمر إنتاج للمخزن",[{a:ak("inv"),dr:c},{a:ak("wip"),cr:c}],"po",o.id,o.ts)){toast("تعذر ترحيل استلام الإنتاج؛ لم يتم تحديث المخزون");return}
  const it=ensureItem($("#rn").value.trim()||pnm(o),+$("#rw").value,"قطعة");
  rec.forEach(r=>{if(r.qty)stk(d,it,r.v,r.qty,c/rq*r.qty,"تسليم "+o.no,0,o.id,"po",+$("#rw").value||it.wh)});
  o.st=2;o.done=d;o.rec=rec;o.iname=it.name;o.wh=+$("#rw").value||it.wh;
  const addedLedger=S.L.filter(x=>!ledgerBefore.has(x)),addedMoves=S.mv.filter(x=>!movesBefore.has(x)),createdItems=S.items.filter(x=>!itemsBefore.has(x));
  const saved=await persistFactoryMutation(()=>{
   rollbackFactoryRows(addedLedger,addedMoves);
   if(o.st===2&&o.done===d)Object.assign(o,previous);
   createdItems.forEach(item=>{if(!S.mv.some(m=>String(m.iid)===String(item.id))&&!S.docs.some(doc=>(doc.lines||[]).some(line=>String(line.iid)===String(item.id)))){const at=S.items.indexOf(item);if(at>=0)S.items.splice(at,1)}});
  });
  if(!saved){toast("تعذر حفظ استلام الإنتاج؛ تم إلغاء المخزون والقيد وإبقاء بيانات الاستلام");return}
  toast("تم تسليم الأمر "+o.no+" للمخزن");cl();
  labels(rec.filter(r=>r.qty).map(r=>({c:codeFor(it.id,r.v),t:it.name,s:(it.model?it.model+" · ":"")+(r.v!=="-"?r.v+" · ":"")+qf(r.qty)+" قطعة مستلمة"})));
 }finally{unlockFactorySave(lockKey)}
}
function poView(id){const o=S.po.find(x=>x.id==id),ps=S.docs.filter(d=>d.t=="pur"&&d.dest==o.id),q=o.st==2?o.rec.reduce((a,r)=>a+r.qty,0):poQty(o),poEditable=Number(o.st)===0&&!o.manager_read_only&&can("edit"),poReason=o.manager_read_only?"أمر إنتاج تاريخي مستورد ومحفوظ": "لا يمكن تعديل أمر إنتاج بدأ التنفيذ أو اكتمل؛ استخدم الإلغاء الآمن ثم أنشئ أمرًا بديلاً",editButton=can("edit")?(poEditable?`<button type="button" class="g factory-icon-action" onclick="editRef('po',${JSON.stringify(String(id))})" title="تعديل أمر الإنتاج">${ico("edit")}<span>تعديل</span></button>`:`<button type="button" class="g factory-icon-action" disabled title="${esc(poReason)}" aria-label="التعديل غير متاح">${ico("edit")}<span>غير متاح</span></button>`):"";sh(`<div class="ph"><h3>${o.no} — ${pnm(o)}</h3><div class="row">${editButton}<button class="g" onclick="poLb(${id})">🏷️ باركود</button><button class="g" onclick="poPrint(${id})">🖨️ طباعة</button>${bk}</div></div><p>${o.desc||""}</p><h4>المخطط والمستلم</h4>${poTbl(o)}<h4>التكلفة</h4><table class="l"><tr><th>البند</th><th>البيان</th><th>الكمية</th><th>التكلفة</th></tr>${U(o.mats,m=>`<tr><td>${whName(m.wh||it_(m.iid).wh)} · ${it_(m.iid).name}</td><td></td><td>${qf(m.qty)} ${it_(m.iid).unit}</td><td>${f(m.cost||avAt(it_(m.iid),m.wh||it_(m.iid).wh)*m.qty)}</td></tr>`)}${U(o.x,x=>`<tr><td>${an(x.a)}</td><td>${x.note||""}</td><td></td><td>${f(x.amt)}</td></tr>`)}${U(ps,d=>`<tr><td>فاتورة شراء ${d.no}</td><td>${d.note||""}</td><td></td><td>${f(d.total)}</td></tr>`)}${o.wc?`<tr><td>هالك محمّل على الأمر</td><td></td><td></td><td>${f(o.wc)}</td></tr>`:""}<tr><th colspan="3">الإجمالي — تكلفة القطعة ${f(q?poCost(o)/q:0)}</th><th>${f(poCost(o))} ج.م</th></tr></table>`)}
/* ---- item movement report: grouped by item, details per color/size/barcode ---- */
function repIm(){const k="im",q=fv(k,"q"),w=fv(k,"wh");const wids=w?[w,...whDescendants(w).map(x=>x.id)]:null;const rows=S.items.filter(i=>(!wids||wids.includes(i.wh))&&(!q||ci(i.name,q)||ci(i.sku,q)||S.codes.some(c=>c.iid==i.id&&ci(c.code,q)))).map(i=>{const m=S.mv.filter(x=>x.iid==i.id),op=m.filter(x=>R.from&&x.d<R.from).reduce((a,x)=>a+x.q,0),r=m.filter(x=>inR(x.d)),ins=r.filter(x=>x.q>0).reduce((a,x)=>a+x.q,0),outs=r.filter(x=>x.q<0).reduce((a,x)=>a-x.q,0);return [lk(i.name,`itemDet(${i.id})`),whn(i.wh),i.model||"",i.unit,qf(op),qf(ins),qf(outs),qf(op+ins-outs)]});


 return fbar(k,[["q","text","الصنف / الكود / الباركود"],["wh","sel","النوع",[["","الكل"],...S.wh.map(w=>[w.id,whName(w.id)])]]])+`<p class="mu">اضغط على اسم الصنف لعرض ألوانه ومقاساته وباركوداته وحركة كل منها.</p>`+tb2(["الصنف","النوع","الموديل","الوحدة","أول الفترة","وارد","صادر","آخر الفترة"],rows)}
let ITV=[];
function itemDet(id){const i=it_(id),m=S.mv.filter(x=>x.iid==id);ITV=[...new Set([...Object.keys(i.st),...m.map(x=>x.v)])];sh(`<div class="ph"><h3>${i.name} — تفاصيل الحركة</h3><div class="row fpage-actions"><button class="g" onclick="drillItem(${id})">كل الحركات</button>${bk}</div></div><div class="card">النوع: ${whn(i.wh)} | الموديل: ${i.model||"-"} | الوحدة: ${i.unit} | سعر الشراء: ${f(i.buy)} | متوسط التكلفة: ${f(av(i))} | الرصيد الحالي: ${qf(tq(i))}</div><table class="l"><tr><th>اللون</th><th>المقاس</th><th>الباركود</th><th>أول الفترة</th><th>وارد</th><th>صادر</th><th>آخر الفترة</th><th>الرصيد الحالي</th></tr>${U(ITV,(v,k)=>{const x=m.filter(y=>y.v==v),op=x.filter(y=>R.from&&y.d<R.from).reduce((a,y)=>a+y.q,0),r=x.filter(y=>inR(y.d)),ins=r.filter(y=>y.q>0).reduce((a,y)=>a+y.q,0),outs=r.filter(y=>y.q<0).reduce((a,y)=>a-y.q,0),[c,z]=v=="-"?["-","-"]:v.split(" / ");return `<tr><td>${lk(c,`drillItem(${id},ITV[${k}])`)}</td><td>${lk(z||"-",`drillItem(${id},ITV[${k}])`)}</td><td><code>${codeLook(id,v)}</code></td><td>${qf(op)}</td><td>${qf(ins)}</td><td>${qf(outs)}</td><td>${qf(op+ins-outs)}</td><td>${qf(i.st[v]||0)}</td></tr>`})}<tr><th colspan="7">الإجمالي</th><th>${qf(tq(i))}</th></tr></table><p class="mu">اضغط على اللون أو المقاس لعرض حركاته منفصلة.</p>`)}
function drillItem(id,v){
 const i=it_(id),balances={};
 // Accumulate oldest-first, then show newest-first, so each row's balance is
 // the stock level right after that movement.
 const rows=srtAsc(S.mv.filter(m=>m.iid==id&&(!v||m.v==v))).map(m=>{const w=m.wh||i.wh;balances[w]=(balances[w]||0)+(+m.q||0);return '<tr><td>'+(m.ts?fts(m.ts):dfm(m.d))+'</td><td>'+whn(w)+'</td><td>'+(m.ref||'')+'</td><td>'+(m.pid?pn(m.pid):'')+'</td><td>'+m.v+'</td><td><b>'+qf(m.q)+'</b></td><td>'+qf(balances[w])+'</td><td>'+(m.rid?'<button class="g" onclick="openRef(\''+m.src+'\','+m.rid+')">عرض</button>':'')+'</td></tr>'}).reverse().join('');
 sh('<div class="ph"><h3>'+i.name+(v?' — '+(v=='-'?'بدون لون/مقاس':v)+' ('+codeLook(id,v)+')':'')+' — حركات وأرصدة المخازن</h3>'+bk+'</div><table class="l"><tr><th>التاريخ / الوقت</th><th>المخزن</th><th>العملية</th><th>الطرف</th><th>لون / مقاس</th><th>الكمية</th><th>رصيد المخزن بعد الحركة</th><th></th></tr>'+rows+'<tr><th colspan="5">إجمالي كل المخازن ('+i.unit+')</th><th colspan="3">'+qf(tq(i))+'</th></tr></table>');
}
function pw(k,title,no,body){
 const t=TPO||S.tpl[k]||TPL0()[k],wide=k==="sale"||k==="pur",paperWidth=wide?"277mm":"190mm";
 /* Build with the paper the user picked; printDocument() re-applies it right
    before printing, so changing the size never needs a re-render. */
 const paper=applyPaper(currentPaper());
 return '<div id="pr" class="factory-print-document'+(wide?' factory-print-wide':'')+'" data-print-kind="'+k+'" dir="rtl" style="box-sizing:border-box;background:#fff;color:#000;width:100%;max-width:'+paperWidth+';min-width:0;margin:0 auto;overflow:visible;--paper-mg:'+t.mg+'mm;padding:var(--doc-mg,var(--paper-mg));--paper-fs:'+t.fs+'px;font-size:var(--doc-fs,var(--paper-fs))">'+
  '<div style="text-align:'+(t.al=="c"?"center":"start")+';'+(t.bar?"border-bottom:2px solid #000;":"")+'padding-bottom:6px;margin-bottom:8px">'+
  (t.logo&&S.logo?'<img class="factory-print-logo" src="'+S.logo+'" alt="شعار الشركة"><br>':"")+
  '<b style="font-size:1.4em">'+(t.org||S.name)+'</b><div style="font-size:1.1em">'+(t.title||title)+' '+(no||"")+'</div>'+
  (t.head?'<div>'+t.head+'</div>':"")+'</div>'+body+
  /* The footer had no alignment of its own, so in RTL it always hugged the
     right edge even when the template asked for centred output. */
  (t.foot?'<hr><div style="text-align:'+(t.al=="c"?"center":"start")+'">'+t.foot+'</div>':"")+'</div>';
}
/* A printed invoice is a demand for what is still owed. Listing only the
   total made a partly-paid invoice look unpaid, so the payments applied to it
   are printed with their dates and the balance due closes the document. */
function docSettlementHtml(d){
 const paid=paidOf(d),due=d.total-paid;
 const rows=S.vch.filter(v=>(v.alloc||{})[d.id]>0).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const money=n=>f(Math.abs(n))+" ج.م";
 if(!rows.length&&due<=.005)return `<h3>الإجمالي: ${money(d.total)}</h3>`;
 const lines=rows.map(v=>`<tr><td>${dfm(v.date)}</td><td>${v.no||""}</td><td>${money(v.alloc[d.id])}</td></tr>`).join("");
 return `<h3>الإجمالي: ${money(d.total)}</h3>`
  +(lines?`<div class="doc-settle"><b>المسدَّد:</b><table><tr><th>التاريخ</th><th>السند</th><th>المبلغ</th></tr>${lines}</table></div>`:"")
  +`<h3>${due<=.005?"الإجمالي النهائي (مسددة)":`المتبقي بعد السداد: ${money(due)}`}</h3>`;
}
function docPrintHtml(d){const k=d.t=="sale"||d.t=="sret"?"sale":"pur",p=S.partners.find(x=>x.id==d.pid)||{},sw=x=>tsh(k,x);return pw(k,TN[d.t],d.no,`<div>${sw("ts")&&d.ts?fts(d.ts):dfm(d.date)}</div><div><b>${p.name||""}</b>${sw("party")?` ${p.phone||""} — ${[p.gov,p.city,p.adr].filter(Boolean).join(" - ")}`:""}</div>${sw("img")&&d.img?`<img src="${d.img}" width="120">`:""}<table><tr><th>الصنف</th><th>لون / مقاس</th>${sw("unit")?"<th>الوحدة</th>":""}<th>الكمية</th><th>السعر</th><th>الإجمالي</th>${sw("note")?"<th>بيان</th>":""}</tr>${U(d.lines,l=>`<tr><td>${l.name}</td><td>${l.v!="-"?l.v:""}</td>${sw("unit")?`<td>${l.unit||""}</td>`:""}<td>${qf(l.qty)}</td><td>${f(l.price)}</td><td>${f(l.qty*l.price)}</td>${sw("note")?`<td>${l.note||""}</td>`:""}</tr>`)}</table>${d.disc?`<div>الخصم: ${f(d.disc)} ج.م</div>`:""}${docSettlementHtml(d)}<div>${d.note||""}</div>`)}
function vchPrintHtml(v){const k=v.dir=="in"?"receipt":"payment",sw=x=>tsh(k,x);return pw(k,v.title,v.no,`<div>${sw("ts")&&v.ts?fts(v.ts):dfm(v.date)}</div><div>${v.dir=="in"?"استلمنا من":"صُرف إلى"}: <b>${v.who||""}</b></div>${sw("acct")?`<div>الحسابات: ${voucherAccounts(v).map(x=>an(x.a)+" "+(x.fc?f(x.fc)+" "+x.cur:f(x.m)+" ج.م")).join("، ")||"تفاصيل الحسابات الأصلية غير متاحة؛ تم الاحتفاظ بالحركات المحاسبية"}</div>`:""}<table><tr><th>البند</th>${sw("desc")?"<th>البيان</th>":""}<th>المبلغ</th>${sw("disc")?"<th>الخصم</th>":""}<th>الصافي</th></tr>${U(voucherLines(v),l=>`<tr><td>${l.a=="p"?"حساب "+(l.lbl||""):an(+l.a)}</td>${sw("desc")?`<td>${l.d||""}</td>`:""}<td>${f(l.m)}</td>${sw("disc")?`<td>${f(l.x)}</td>`:""}<td>${f(l.m-l.x)}</td></tr>`)||'<tr><td colspan="5">تفاصيل البنود الأصلية غير متاحة في بيانات السند المستورد</td></tr>'}</table><h3>الإجمالي: ${f(v.total)} ج.م</h3><div>${v.desc||""}</div>`)}
function poPrintHtml(o){const sw=x=>tsh("po",x);return pw("po","أمر إنتاج",o.no,`<div>${sw("ts")&&o.ts?fts(o.ts):dfm(o.date)} — ${pnm(o)} — ${o.desc||""}</div>${poTbl(o).replace('class="l"',"")}${sw("mats")?`<h4>الخامات</h4><table>${U(o.mats,m=>`<tr><td>${it_(m.iid).name}</td><td>${qf(m.qty)} ${it_(m.iid).unit}</td>${sw("cost")?`<td>${f(m.cost||0)}</td>`:""}</tr>`)}</table>`:""}${sw("cost")?`<h3>إجمالي التكلفة: ${f(poCost(o))} ج.م</h3>`:""}`)}
function partnerStatementRows(pid){
 const groups=new Map();
 partnerLedger(pid).forEach(l=>{
  const key=[l.src||"",String(l.rid??""),String(l.ref||""),String(l.d||"")].join("\\u0001");
  let row=groups.get(key);
  if(!row){row={src:l.src||"",rid:l.rid,ref:l.ref||"",d:l.d||"",ts:Number(l.ts)||0,desc:l.desc||"",dr:0,cr:0};groups.set(key,row)}
  row.dr+=Number(l.dr)||0;row.cr+=Number(l.cr)||0;
  if(!row.desc&&l.desc)row.desc=l.desc;
  if(Number(l.ts)&&(!row.ts||Number(l.ts)<row.ts))row.ts=Number(l.ts);
 });
 return [...groups.values()].map(row=>{
  const journal=(S.je||[]).find(x=>String(x.id)===String(row.rid));
  const sourceType=journal?.source_type||row.src;
  const sourceId=journal?.sourceId??row.rid;
  const doc=(sourceType==="invoice"||sourceType==="return"||sourceType==="manager_import"||row.src==="doc")
   ?(S.docs.find(x=>String(x.jeId)===String(journal?.id||""))||S.docs.find(x=>String(x.id)===String(sourceId))||S.docs.find(x=>x.no==row.ref&&String(x.pid)===String(pid))):null;
  const voucher=(sourceType==="payment"||sourceType==="manager_import"||row.src==="vch")
   ?(S.vch.find(x=>String(x.jeId)===String(journal?.id||""))||S.vch.find(x=>String(x.id)===String(sourceId))||S.vch.find(x=>x.no==row.ref&&String(x.pid)===String(pid))):null;
  const type=doc?(TN[doc.t]||"فاتورة"):voucher?(voucher.dir==="in"?"سند قبض":"سند دفع"):sourceType==="manual"||row.src==="je"?"قيد يومية":sourceType==="reversal"?"قيد عكسي":sourceType==="opening"?"رصيد افتتاحي":sourceType==="manager_import"?"حركة مستوردة":"حركة حساب";
  const allocationDetail=voucher?Object.entries(voucher.alloc||{}).filter(([,amount])=>Number(amount)>0).map(([invoiceId,amount])=>{const linked=(S.docs||[]).find(item=>String(item.id)===String(invoiceId));return (linked?.no||invoiceId)+": "+f(Number(amount));}).join("، "):"";
  const detail=[row.desc,doc&&Array.isArray(doc.lines)?doc.lines.map(x=>(x.name||"بند")+(x.qty?" × "+qf(x.qty):"")).join("، "):"",voucher&&voucher.desc,allocationDetail?"تخصيصات: "+allocationDetail:"",journal&&journal.desc].filter(Boolean).join(" — ");
  const record=doc||voucher||journal||null;
  const actionSrc=doc?"doc":voucher?"vch":journal?(sourceType==="manager_import"?"manager_import":"je"):row.src;
  const actionId=doc?.id??voucher?.id??journal?.id??row.rid;
  return {...row,type,detail,delta:row.cr-row.dr,record,journal,actionSrc,actionId};
 }).sort((a,b)=>String(b.d).localeCompare(String(a.d))||b.ts-a.ts||String(b.ref).localeCompare(String(a.ref),"ar"));
}
function partnerStatementActions(row){
 if(row.actionId==null)return "";
 const id=JSON.stringify(String(row.actionId)),src=row.actionSrc||row.src,record=row.record;
 const permissionScreen=factoryPermissionScreenForSource(src,record?.id);
 const actions=[`<button type="button" class="g factory-icon-action" aria-label="عرض" title="عرض" onclick="openRef('${src}',${id})">عرض</button>`];
 if(src==="doc"&&record){
  const edit=invoiceEditAction(record);if(edit)actions.push(edit);
  const status=String(record.st??record.status??"").toLowerCase();
  const state=window.__factoryGetState?.()||{};
  const hasActivePayment=Number(record.paid||record.amount_paid||record.paid_amount||0)>0||(state.vch||[]).some(v=>Number((v.alloc||{})[String(record.id)]||0)>0);
  const hasActiveReturn=factoryHasActiveInvoiceReturn(record,state);
  const reversible=status==="issued"&&!hasActivePayment&&!hasActiveReturn;
  if(can("del",permissionScreen)&&!record.manager_read_only&&["sale","pur"].includes(record.t)&&(status==="draft"||reversible))
   actions.push(`<button type="button" class="g factory-icon-action" aria-label="${status==="draft"?"حذف المسودة":"التراجع عن الفاتورة"}" title="${status==="draft"?"حذف المسودة":"التراجع عن الفاتورة"}" onclick="delRef('doc',${id},${JSON.stringify(permissionScreen)})">${status==="draft"?"حذف":"تراجع"}</button>`);
 }else if(src==="vch"&&record&&!record.manager_read_only){
  const reversed=!!(record.reversed_at||record.reversedAt||record.reversed_by_payment_id||record.reversedByPaymentId);
  if(!reversed&&can("edit",permissionScreen))actions.push(`<button type="button" class="g factory-icon-action" aria-label="تعديل" title="تعديل" onclick="editRef('vch',${id},${JSON.stringify(permissionScreen)})">تعديل</button>`);
  if(!reversed&&can("del",permissionScreen))actions.push(`<button type="button" class="g factory-icon-action" aria-label="التراجع عن السند" title="التراجع عن السند" onclick="delRef('vch',${id},${JSON.stringify(permissionScreen)})">تراجع</button>`);
 }else if(src==="je"&&record&&record.source_type==="manual"&&!record.manager_read_only&&!Number(record.sourceId||record.source_id||0)&&!record.reverses_entry_id&&!record.reversed_by_entry_id){
  if(!record.is_cash_only&&can("edit",permissionScreen))actions.push(`<button type="button" class="g factory-icon-action" aria-label="تعديل" title="تعديل" onclick="editRef('je',${id},${JSON.stringify(permissionScreen)})">تعديل</button>`);
  if((typeof window.factoryCan==="function"?window.factoryCan("del",permissionScreen):can("del",permissionScreen)))actions.push(`<button type="button" class="g factory-icon-action" aria-label="التراجع عن القيد" title="التراجع عن القيد" onclick="delRef('je',${id},${JSON.stringify(permissionScreen)})">تراجع</button>`);
 }
 return '<div class="factory-row-actions">'+actions.join("")+'</div>';
}
function partnerStatementSign(pid,kind){const p=S.partners.find(x=>String(x.id)===String(pid));if(kind==="supplier")return 1;if(kind==="customer")return -1;return p&&p.s&&(tab==="supp"||!p.c)?1:-1;}
function partnerStatementDueLabel(value,sign=1){if(value>.005)return sign===1?"مستحق للطرف":"مستحق من الطرف";if(value<-.005)return sign===1?"مستحق من الطرف":"مستحق للطرف";return "";}
function partnerStatementPdfPartyLabel(id,from="",to=""){const range=[from||"البداية",to||"آخر_حركة"];return "كشف_حساب_"+pn(id)+"_"+range.join("_");}
function partnerStatementValidPeriod(from,to){
 const validDate=value=>{if(!value)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [year,month,day]=value.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day));return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;};
 return validDate(from)&&validDate(to)&&(!from||!to||from<=to);
}
function partnerStatementPeriod(rows,from,to,sign=1){
 if(!partnerStatementValidPeriod(from,to))throw new RangeError("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية، وتأكد من صحة التاريخين");
 const dateOf=row=>String(row.d||(row.ts?lday(new Date(row.ts)):"")).slice(0,10);
 const ordered=(rows||[]).map(row=>({...row,_statementDate:dateOf(row)})).sort((a,b)=>a._statementDate.localeCompare(b._statementDate)||Number(a.ts||0)-Number(b.ts||0)||String(a.ref||"").localeCompare(String(b.ref||""),"ar"));
 const before=from?ordered.filter(row=>row._statementDate&&row._statementDate<from):[];
 const selected=ordered.filter(row=>{if(!from&&!to)return true;if(!row._statementDate)return false;return (!from||row._statementDate>=from)&&(!to||row._statementDate<=to);});
 const opening=before.reduce((sum,row)=>sum+(Number(row.delta)||0)*sign,0);let running=opening;
 const movements=selected.map(row=>{const delta=(Number(row.delta)||0)*sign;running+=delta;return {...row,statementDelta:delta,runningBalance:running};});
 const movementTotal=movements.reduce((sum,row)=>sum+row.statementDelta,0),dueDirection=sign===1?-1:1,dueFromParty=Math.max(0,running*dueDirection),dueToParty=Math.max(0,-running*dueDirection);return {opening,rows:movements,movementTotal,dueFromParty,dueToParty,closing:running};
}
function stmtHtml(pid,from="",to="",kind){
 const sign=partnerStatementSign(pid,kind);
 const statement=partnerStatementPeriod(partnerStatementRows(pid),from,to,sign);
 const periodLabel=from||to?"من "+(from?dfm(from):"البداية")+" إلى "+(to?dfm(to):"آخر حركة"):"كامل الفترة";
 const body=[...statement.rows].reverse().map(row=>{
  const delta=row.statementDelta,debit=sign===-1?Math.max(0,delta):Math.max(0,-delta),credit=sign===-1?Math.max(0,-delta):Math.max(0,delta);
  return "<tr><td>"+dfm(row.d||(row.ts?lday(new Date(row.ts)):""))+"</td><td>"+factoryEsc(row.ref)+"</td><td>"+factoryEsc(row.type)+"</td><td>"+factoryEsc(row.detail)+"</td><td>"+(debit>.005?f(debit):"—")+"</td><td>"+(credit>.005?f(credit):"—")+"</td><td>"+f(row.runningBalance)+"</td></tr>";
 }).join("");
 const debitTotal=statement.rows.reduce((sum,row)=>sum+(sign===-1?Math.max(0,row.statementDelta):Math.max(0,-row.statementDelta)),0);
 const creditTotal=statement.rows.reduce((sum,row)=>sum+(sign===-1?Math.max(0,-row.statementDelta):Math.max(0,row.statementDelta)),0);
 const openingText=partnerStatementDueLabel(statement.opening,sign),closingText=partnerStatementDueLabel(statement.closing,sign);
 const openingLabel=openingText?"("+openingText+")":"",closingLabel=closingText?"("+closingText+")":"";
 return pw("stmt","كشف حساب",pn(pid),"<div>الفترة: "+periodLabel+"</div><table><thead><tr><th>التاريخ</th><th>رقم المستند</th><th>النوع</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead><tbody>"+(body||"<tr><td colspan=\"7\">لا توجد حركات في الفترة المحددة</td></tr>")+"</tbody><tfoot><tr><td colspan=\"4\"><b>رصيد بداية الفترة "+openingLabel+"</b></td><td colspan=\"3\"><b>"+f(statement.opening)+"</b></td></tr><tr><td colspan=\"4\"><b>الإجمالي</b></td><td><b>"+f(debitTotal)+"</b></td><td><b>"+f(creditTotal)+"</b></td><td><b>"+f(statement.closing)+"</b></td></tr></tfoot></table><div>إجمالي المدين: "+f(debitTotal)+" ج.م — إجمالي الدائن: "+f(creditTotal)+" ج.م — صافي حركة الفترة: "+f(statement.movementTotal)+" ج.م</div><h3>الرصيد الختامي: "+f(statement.closing)+" ج.م "+closingLabel+"</h3>");
}
function sampleHtml(k){if(k=="sale"||k=="pur"){const d=[...S.docs].reverse().find(x=>k=="sale"?(x.t=="sale"||x.t=="sret"):(x.t=="pur"||x.t=="pret"))||{t:k,no:(k=="sale"?"SA":"PU")+"-0001",date:td(),ts:Date.now(),pid:(S.partners[1]||S.partners[0]||{id:0}).id,lines:[{name:"تيشيرت قطن",v:"أبيض / M",unit:"قطعة",qty:2,price:250,note:"مثال"}],disc:0,total:500,note:"ملاحظات",img:""};return docPrintHtml(d)}
 if(k=="receipt"||k=="payment"){const v=[...S.vch].reverse().find(x=>x.dir==(k=="receipt"?"in":"out"))||{no:"RC-0001",date:td(),ts:Date.now(),dir:k=="receipt"?"in":"out",title:TK[k],who:"محلات الأمل",desc:"دفعة تحت الحساب",ac:[{a:1,m:1000}],ln:[{a:"p",d:"سداد",m:1000,x:0,lbl:"حساب الطرف"}],total:1000};return vchPrintHtml(v)}
 if(k=="po"){const o=S.po[S.po.length-1]||{no:"PO-0001",date:td(),ts:Date.now(),desc:"جاكيت",iname:"جاكيت",wh:FW(),subs:[{v:"أحمر / M",qty:10}],mats:[],x:[],st:0,rec:[],matCost:0,wc:0};return poPrintHtml(o)}
 if(k=="stmt")return stmtHtml((S.partners[1]||S.partners[0]).id);return pw("rep","تقرير تجريبي","",`<table><tr><th>البند</th><th>القيمة</th></tr><tr><td>مثال</td><td>${f(1000)}</td></tr></table>`)}
function tplForm(){sh(`<h3>قوالب الطباعة</h3><label>المستند</label><select id="tk" onchange="tplFill()">${U(Object.keys(TK),k=>`<option value="${k}">${TK[k]}</option>`)}</select><div id="tf"></div><h4>معاينة قبل الطباعة</h4><div id="tpv"></div>`);tplFill()}
function tplFill(){const k=$("#tk").value,t=S.tpl[k];$("#tf").innerHTML=`<div class="row"><div><label>اسم المنشأة</label><input id="t_org" placeholder="${S.name}" value="${t.org}" oninput="tplPrev()"></div><div><label>عنوان المستند</label><input id="t_title" placeholder="${TK[k]}" value="${t.title}" oninput="tplPrev()"></div></div><div class="row"><div><label>الترويسة (سطر إضافي)</label><input id="t_head" placeholder="العنوان - التليفون - الرقم الضريبي" value="${t.head}" oninput="tplPrev()"></div><div><label>التذييل</label><input id="t_foot" placeholder="شكرًا لتعاملكم معنا" value="${t.foot}" oninput="tplPrev()"></div></div><div class="row"><div><label>حجم الخط (px)</label><input id="t_fs" type="number" value="${t.fs||12}" oninput="tplPrev()"></div><div><label>الهوامش (مم)</label><input id="t_mg" type="number" value="${t.mg}" oninput="tplPrev()"></div><div><label>محاذاة الترويسة</label><select id="t_al" onchange="tplPrev()"><option value="c" ${t.al=="c"?"selected":""}>وسط</option><option value="s" ${t.al=="s"?"selected":""}>بداية السطر</option></select></div></div><label><input type="checkbox" id="t_logo" ${t.logo?"checked":""} onchange="tplPrev()"> إظهار الشعار</label> <label><input type="checkbox" id="t_bar" ${t.bar?"checked":""} onchange="tplPrev()"> خط أسفل الترويسة</label><div><b>الحقول المعروضة</b></div>${U(TCOL[k],c=>`<label style="display:block"><input type="checkbox" class="t_c" value="${c[0]}" ${t.hide.includes(c[0])?"":"checked"} onchange="tplPrev()"> ${c[1]}</label>`)||'<p class="mu">لا توجد حقول اختيارية لهذا المستند</p>'}<div class="row"><button onclick="tplSave()">حفظ القالب</button><button class="g" onclick="tplReset()">استعادة الافتراضي</button>${bk}</div>`;tplPrev()}
const tplRead=()=>({org:$("#t_org").value.trim(),title:$("#t_title").value.trim(),head:$("#t_head").value.trim(),foot:$("#t_foot").value.trim(),fs:+$("#t_fs").value||12,mg:+$("#t_mg").value||0,al:$("#t_al").value,logo:$("#t_logo").checked?1:0,bar:$("#t_bar").checked?1:0,hide:[...ACT.querySelectorAll(".t_c:not(:checked)")].map(x=>x.value)});
function tplPrev(){const k=$("#tk").value;TPO=tplRead();try{$("#tpv").innerHTML=sampleHtml(k)}finally{TPO=null}}
function tplSave(){const k=$("#tk").value,previous=S.tpl[k];S.tpl[k]=tplRead();try{localStorage.setItem("factory-print-templates",JSON.stringify(S.tpl))}catch(error){S.tpl[k]=previous;toast("تعذر حفظ قالب الطباعة على هذا الجهاز");return}CUR.dirty=0;drawTabs();toast("تم حفظ قالب "+TK[k]+" على هذا الجهاز")}
function tplReset(){const k=$("#tk").value,previous=S.tpl[k];S.tpl[k]=TPL0()[k];try{localStorage.setItem("factory-print-templates",JSON.stringify(S.tpl))}catch(error){S.tpl[k]=previous;toast("تعذر حفظ استعادة القالب على هذا الجهاز");return}tplFill();toast("تمت استعادة القالب الافتراضي على هذا الجهاز")}
/* ---- print preview pages + real PDF ---- */
/* Paper choices the user asked for: full A4, a compact A5, and the 80mm
   thermal roll a shop counter actually has. The choice only rewrites the
   @page rule, so the same document markup prints at any of them. */
/* "auto" is not a valid @page size and silently falls back to Letter, so the
   roll length is given as a concrete tall page; the printer trims the roll.
   width is the usable sheet width the document is laid out at, which is the
   page width minus the margins below. */
const PAPER_SIZES=[
 {id:"a4",label:"A4 رأسي",note:"٢١٠ × ٢٩٧ مم",css:"A4 portrait",width:"190mm",margin:"4mm",thermal:false},
 {id:"a4l",label:"A4 أفقي",note:"٢٩٧ × ٢١٠ مم",css:"A4 landscape",width:"277mm",margin:"4mm",thermal:false},
 {id:"a5",label:"A5 رأسي",note:"١٤٨ × ٢١٠ مم",css:"A5 portrait",width:"130mm",margin:"4mm",thermal:false},
 {id:"a5l",label:"A5 أفقي",note:"٢١٠ × ١٤٨ مم",css:"A5 landscape",width:"194mm",margin:"4mm",thermal:false},
 {id:"a3",label:"A3 رأسي",note:"٢٩٧ × ٤٢٠ مم",css:"A3 portrait",width:"277mm",margin:"4mm",thermal:false},
 {id:"a3l",label:"A3 أفقي",note:"٤٢٠ × ٢٩٧ مم",css:"A3 landscape",width:"404mm",margin:"4mm",thermal:false},
 {id:"letter",label:"Letter رأسي",note:"٢١٦ × ٢٧٩ مم",css:"Letter portrait",width:"196mm",margin:"4mm",thermal:false},
 {id:"letterl",label:"Letter أفقي",note:"٢٧٩ × ٢١٦ مم",css:"Letter landscape",width:"259mm",margin:"4mm",thermal:false},
 {id:"thermal80",label:"حراري ٨٠مم",note:"٨٠ مم — لفافة",css:"80mm 297mm",width:"72mm",margin:"0",thermal:true},
 {id:"thermal58",label:"حراري ٥٨مم",note:"٥٨ مم — لفافة",css:"58mm 297mm",width:"52mm",margin:"0",thermal:true}
];
function currentPaper(){
 try{return localStorage.getItem("factory-print-paper")||"a4"}catch(_){return "a4"}
}
function paperSpec(id){
 return PAPER_SIZES.find(p=>p.id===id)||PAPER_SIZES[0];
}
/* The @page rule is the only thing the browser's print dialog honours, and the
   document width has to shrink with it or the sheet is cropped on a narrow
   roll. Both are set here so they can never drift apart. */
function applyPaper(id){
 const spec=paperSpec(id);
 const el=$g("#pr");
 const st=$g("#pgst");
 if(st)st.textContent="@media print{@page{size:"+spec.css+";margin:"+spec.margin+"}}";
 if(el){
  el.classList.toggle("factory-print-thermal",spec.thermal);
  el.style.maxWidth=spec.width;
  el.style.width=spec.thermal?"100%":spec.width;
 }
 return spec;
}
function setPrintPaper(id){
 try{localStorage.setItem("factory-print-paper",id)}catch(_){}
 applyPaper(id);
 toast("مقاس الطباعة: "+paperSpec(id).label);
}
function printDocument(){
 applyPaper(currentPaper());
 setTimeout(()=>window.print(),60);
}

function ppage(title,html,extra,partyName){
 window.__pdfPartyName=partyName||"";
 /* The actions sit in their own bar under the sheet. Reading order runs from
    the physical left edge: save, back, print, share, clone. The container is
    LTR so flex order maps straight onto screen order, and each button keeps
    its own RTL text direction. */
 const saveBtn=`<button type="button" class="g factory-save-pdf-action" data-factory-iconized="1" onclick="savePdf()" aria-label="حفظ المستند PDF" title="حفظ المستند PDF"><svg class="factory-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/></svg><span>حفظ PDF</span></button>`;
 const printBtn=`<button type="button" class="g factory-print-action" onclick="printDocument()" aria-label="طباعة المستند" title="طباعة المستند">🖨️ طباعة</button>`;
 const shareBtn=`<button type="button" class="g factory-share-pdf-action" data-factory-iconized="1" onclick="sharePdf()" aria-label="مشاركة ملف PDF" title="مشاركة ملف PDF"><svg class="factory-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m0 0L7 8m5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>مشاركة ملف PDF</span></button>`;
 /* The paper picker gets its own line above the buttons, so choosing a size
    is not read as one more action in the row of actions. */
 const paperBar=`<div class="factory-print-paper-bar"><label class="factory-print-paper"><span>مقاس الورق</span><select id="print-paper" aria-label="مقاس ورق الطباعة" onchange="setPrintPaper(this.value)">`+
  PAPER_SIZES.map(p=>`<option value="${p.id}"${p.id===currentPaper()?" selected":""}>${p.label}</option>`).join("")+
  `</select></label><span class="factory-print-paper-note">${paperSpec(currentPaper()).note}</span></div>`;
 const row=`<div class="row factory-preview-actions">${saveBtn}${bk}${printBtn}${shareBtn}${extra||""}</div>`;
 sh(`<div class="ph"><h3>${title}</h3></div>${html}${paperBar}${row}`);
}

function factoryHasActiveInvoiceReturn(invoice,state=S){
 if(!invoice)return false;
 const sourceLineIds=new Set((invoice.lines||[]).map(line=>String(line.id||line.cloudLineId||line.cloud_line_id||"")).filter(Boolean));
 return (state.docs||[]).some(item=>{
  const status=String(item.st??item.status??"").toLowerCase();
  // Match the server guard: only void returns stop blocking source-invoice edits.
  if(status==="void")return false;
  const originalId=item.originalId??item.returnOfId??item.return_of_id??0;
  const direct=String(originalId)===String(invoice.id);
  const linked=(item.lines||[]).some(line=>sourceLineIds.has(String(line.sourceLineId??line.source_line_id??"")));
  return direct||linked;
 });
}
window.factoryHasActiveInvoiceReturn=factoryHasActiveInvoiceReturn;
function invoiceEditAction(d,screenOverride){
 const screen=screenOverride||factoryPermissionScreenForSource("doc",d?.id);
 if(!d||!can("edit",screen)||!["sale","pur"].includes(d.t))return"";
 const status=String(d.status??d.st??"").toLowerCase();
 const hasActiveReturn=factoryHasActiveInvoiceReturn(d,S);
 const hasActivePayment=(S.vch||[]).some(v=>Number((v.alloc||{})[String(d.id)]||0)>0);
 const managerSalesEditable=d.t==="sale"&&d.manager_read_only===true&&d.manager_editable===true&&["issued","partially_paid","paid"].includes(status)&&!hasActiveReturn;
 const eligible=status==="draft"||status==="0"||managerSalesEditable||
  (d.t==="pur"&&status==="issued"&&!d.manager_read_only&&Number(d.paid||0)===0&&!hasActivePayment&&!hasActiveReturn);
 const arg=JSON.stringify(String(d.id));
 if(!eligible){
  const reason=d.manager_read_only?"لا يمكن تعديل فاتورة Manager.io بأمان دون استيراد مكتمل وربط القيد الأصلي.":
   hasActiveReturn?"لا يمكن تعديل الفاتورة قبل عكس أو تصحيح المرتجع النشط.":
   d.t==="pur"&&status==="issued"&&(Number(d.paid||0)>0||hasActivePayment)?"فاتورة الشراء مرتبطة بسداد؛ سوِّ السداد أولاً قبل التعديل":
   "لا يمكن تعديل الفاتورة في حالتها الحالية";
  return `<button type="button" class="g factory-icon-action" disabled aria-label="التعديل غير متاح" title="${esc(reason)}">${ico("edit")}<span>غير متاح</span></button>`;
 }
 return `<button type="button" class="g factory-icon-action" onclick="editRef('doc',${arg},${JSON.stringify(screen)})" aria-label="تعديل الفاتورة" title="تعديل الفاتورة">${ico("edit")}<span>تعديل</span></button>`;
}
function inv(id){const d=S.docs.find(x=>x.id==id);ppage(`${TN[d.t]} ${d.no}`,docPrintHtml(d),invoiceEditAction(d)+cloneActionFor(d),pn(d.pid))}
// Cloning opens the normal invoice form pre-filled with the same party, items,
// prices and discount, but with today's date, no id and no links back to the
// source document, so saving creates a brand new invoice.
function cloneActionFor(d){
 if(!d||!can("edit"))return"";
 if(!["sale","pur"].includes(d.t))return"";
 const label="استنساخ",arg=JSON.stringify(String(d.id)).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
 return `<button type="button" class="g factory-clone-doc-action" data-factory-iconized="1" onclick="cloneDoc(${arg})" aria-label="${label} الفاتورة كفاتورة جديدة" title="${label} الفاتورة كفاتورة جديدة"><svg class="factory-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg><span>${label}</span></button>`;
}
function cloneDoc(id){
 if(!can("edit")){toast("لا تملك صلاحية إنشاء فاتورة");return;}
 const d=S.docs.find(x=>String(x.id)===String(id));
 if(!d){toast("لم يتم العثور على الفاتورة");return;}
 docForm(d.t,{
  pid:d.pid,cat:d.cat,date:td(),warehouseId:d.warehouseId||0,dest:d.dest||"",ref:"",
  lines:(d.lines||[]).map(l=>({...l,max:undefined})),disc:d.disc||0,note:d.note||"",img:d.img||""
 });
 toast("تم تجهيز نسخة جديدة — راجع البيانات ثم احفظ");
}
function vPrint(id){const v=S.vch.find(x=>x.id==id);ppage(`${v.title} ${v.no}`,vchPrintHtml(v),"",v.who||pn(v.pid))}
function poPrint(id){const o=S.po.find(x=>x.id==id);ppage(`أمر إنتاج ${o.no}`,poPrintHtml(o))}
function stPrint(id,from="",to="",kind){if(!partnerStatementValidPeriod(from,to)){toast("تعذر إنشاء الكشف: راجع فترة التاريخ المحددة");return;}ppage("كشف حساب "+pn(id),stmtHtml(id,from,to,kind),"",partnerStatementPdfPartyLabel(id,from,to));}
async function stShare(id,from="",to="",kind){if(!partnerStatementValidPeriod(from,to)){toast("تعذر إنشاء الكشف: راجع فترة التاريخ المحددة");return;}ppage("كشف حساب "+pn(id),stmtHtml(id,from,to,kind),"",partnerStatementPdfPartyLabel(id,from,to));await sharePdf();}
function repPrint(){const t=(RL.find(r=>r[0]==R.rep)||[])[1]||"تقرير",tb=[...ACT.querySelectorAll("table.l")].map(x=>x.outerHTML.replace('class="l"',"")).join("<br>");ppage(t,pw("rep",t,"",`<div>من ${R.from?dfm(R.from):"البداية"} إلى ${R.to?dfm(R.to):dfm(td())}</div>${tb}`))}
const ld=src=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("load"));document.head.appendChild(s)});
// Keep text readable while numeric cells remain on a single line in exported PDFs.
/* Print tables use table-layout:fixed, which gives every column the same
   width. An Arabic item name then gets the same space as the quantity, so it
   wraps every few characters and the row looks crushed. Weight the columns by
   what they hold instead: names get room, numbers get only what they need. */
function factoryApplyPdfColumnWidths(root){
 const tables=root.matches?.("table")?[root]:[...root.querySelectorAll("table")];
 const weightFor=heading=>{
  const h=(heading||"").trim();
  if(/(الصنف|البيان|الوصف|اسم|item|name|description|product)/i.test(h))return 34;
  if(/(لون|مقاس|الوحدة|color|size|unit)/i.test(h))return 11;
  if(/(ملاحظ|بيان\s*إضافي|note|remark|comment)/i.test(h))return 18;
  if(/(الكمية|السعر|الإجمالي|المبلغ|الرصيد|الخصم|الضريبة|quantity|qty|price|total|amount|balance|discount|tax)/i.test(h))return 13;
  return 13;
 };
 tables.forEach(table=>{
  const header=[...table.querySelectorAll("tr")].find(row=>row.querySelector("th"));
  if(!header)return;
  const headings=[...header.children].map(cell=>(cell.textContent||"").trim());
  if(!headings.length)return;
  const weights=headings.map(weightFor);
  const total=weights.reduce((sum,w)=>sum+w,0)||headings.length;
  let colgroup=table.querySelector("colgroup[data-pdf]");
  if(!colgroup){colgroup=document.createElement("colgroup");colgroup.dataset.pdf="1";table.insertBefore(colgroup,table.firstChild)}
  colgroup.innerHTML=weights.map(w=>`<col style="width:${(w/total*100).toFixed(2)}%">`).join("");
 });
}
function factoryPreparePdfTableCells(root){
 const tables=root.matches?.("table")?[root]:[...root.querySelectorAll("table")];
 tables.forEach(table=>{
  const header=[...table.querySelectorAll("tr")].find(row=>row.querySelector("th"));
  const headers=header?[...header.children].map(cell=>(cell.textContent||"").trim()):[];
  table.querySelectorAll("tr").forEach(row=>{
   [...row.children].forEach((cell,index)=>{
    const heading=headers[index]||"";
    const numericColumn=/(المبلغ|الإجمالي|الصافي|الكمية|السعر|التكلفة|الرصيد|مدين|دائن|amount|total|net|quantity|price|cost|balance|debit|credit)/i.test(heading);
    const raw=(cell.textContent||"").trim();
    const numericValue=raw.replace(/[\s,٬،]/g,"").replace(/ج.?م|EGP|USD|EUR|SAR|%/gi,"").replace(/[()]/g,"");
    if(numericColumn||(numericValue!==""&&Number.isFinite(Number(numericValue))))cell.classList.add("factory-pdf-number");
    else if(cell.tagName==="TD")cell.classList.add("factory-pdf-text");
   });
  });
 });
}
/* html2canvas paints the clone of the element and honours every ancestor's
   overflow. The preview sheet lives inside the modal panel, which scrolls with a
   max-height, and body carries overflow:hidden while a modal is open — so the
   raster stopped at the panel edge and every page after the table header came
   out blank. Open the clipping for the duration of the capture and restore it
   afterwards, so the on-screen sheet is untouched. */
function unlockForCapture(el){
 const saved=[];
 const apply=(node,css)=>{
  if(!node)return;
  const prev={};
  for(const name in css){prev[name]=node.style.getPropertyValue(name);node.style.setProperty(name,css[name],"important");}
  saved.push([node,prev]);
 };
 const open={overflow:"visible","overflow-y":"visible","overflow-x":"visible","max-height":"none",height:"auto"};
 apply(document.documentElement,open);
 apply(document.body,open);
 for(let node=el.parentElement;node&&node!==document.body;node=node.parentElement){
  const c=getComputedStyle(node);
  if(c.overflow!=="visible"||c.overflowY!=="visible"||c.maxHeight!=="none")apply(node,open);
 }
 return ()=>{
  for(let i=saved.length-1;i>=0;i--){
   const[node,prev]=saved[i];
   for(const name in prev){if(prev[name])node.style.setProperty(name,prev[name]);else node.style.removeProperty(name);}
  }
 };
}
async function mkPdf(){
 const el=$("#pr");if(!el)throw new Error("no doc");
 factoryApplyPdfColumnWidths(el);
 factoryPreparePdfTableCells(el);
 await ld("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
 await ld("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
 const wide=el.dataset.printKind==="sale"||el.dataset.printKind==="pur"||[...el.querySelectorAll("table")].some(table=>(table.querySelector("tr")?.children.length||0)>4);
 const oldStyle={width:el.style.width,maxWidth:el.style.maxWidth,boxSizing:el.style.boxSizing,overflow:el.style.overflow};
 el.style.width=wide?"277mm":"190mm";el.style.maxWidth=wide?"277mm":"190mm";el.style.boxSizing="border-box";el.style.overflow="visible";
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 let capture,rootBounds,rowBreaks=[];
 const restore=unlockForCapture(el);
 try{
  rootBounds=el.getBoundingClientRect();
  const captureWidth=Math.ceil(Math.max(el.scrollWidth||0,el.clientWidth||0));
  const captureHeight=Math.ceil(Math.max(el.scrollHeight||0,el.clientHeight||0));
  if(!captureWidth||!captureHeight)throw new Error("تعذر تحديد أبعاد المستند للطباعة");
  /* The page is ~718px wide but printed across 210mm, so the raster is enlarged
   on the PDF page. Scale 2 left Arabic glyph edges soft; 3 keeps them crisp. */
  capture=await html2canvas(el,{scale:3,backgroundColor:"#ffffff",
   width:captureWidth,height:captureHeight,
   windowWidth:Math.ceil(Math.max(captureWidth,rootBounds.right+window.scrollX+16)),
   windowHeight:Math.ceil(Math.max(captureHeight,rootBounds.bottom+window.scrollY+16)),
   useCORS:true,logging:false,allowTaint:false});
  const scale=capture.width/Math.max(1,rootBounds.width);
  rowBreaks=[...el.querySelectorAll("tr")].map(row=>Math.round((row.getBoundingClientRect().top-rootBounds.top)*scale)).filter(y=>Number.isFinite(y)&&y>0&&y<capture.height).sort((a,b)=>a-b);
  const firstTableHeader=[...el.querySelectorAll("table")].map(table=>[...table.querySelectorAll("tr")].find(row=>row.querySelector("th"))).find(Boolean);
  const firstHeaderBottom=firstTableHeader?.getBoundingClientRect().bottom;
  var repeatHeaderHeight=firstHeaderBottom?Math.ceil((firstHeaderBottom-rootBounds.top)*scale):0;
 }finally{restore();el.style.width=oldStyle.width;el.style.maxWidth=oldStyle.maxWidth;el.style.boxSizing=oldStyle.boxSizing;el.style.overflow=oldStyle.overflow;}
 const {jsPDF}=window.jspdf,landscape=wide||capture.width/capture.height>1.1,W=landscape?297:210,H=landscape?210:297;
 const pdf=new jsPDF(landscape?"l":"p","mm","a4"),pageH=Math.floor(capture.width*H/W);
 let y=0,first=true;repeatHeaderHeight=Math.max(0,Math.min(repeatHeaderHeight,pageH-200));
 while(y<capture.height){
  const bodyPageH=first?pageH:pageH-repeatHeaderHeight;
  let end=Math.min(y+bodyPageH,capture.height);
  if(end<capture.height){
   const safeBoundary=rowBreaks.filter(point=>point>y+160&&point<=end).pop();
   if(safeBoundary)end=safeBoundary;
  }
  if(end<=y)end=Math.min(y+pageH,capture.height);
  const bodyHeight=end-y,sliceHeight=bodyHeight+(first?0:repeatHeaderHeight),page=document.createElement("canvas");
  page.width=capture.width;page.height=sliceHeight;
  const context=page.getContext("2d");
  if(first)context.drawImage(capture,0,y,capture.width,bodyHeight,0,0,capture.width,bodyHeight);
  else{context.drawImage(capture,0,0,capture.width,repeatHeaderHeight,0,0,capture.width,repeatHeaderHeight);context.drawImage(capture,0,y,capture.width,bodyHeight,0,repeatHeaderHeight,capture.width,bodyHeight);}
  if(!first)pdf.addPage();
  pdf.addImage(page.toDataURL("image/jpeg",.94),"JPEG",0,0,W,sliceHeight*W/capture.width);
  first=false;y=end;
 }
 return pdf;
}
const pdfName=()=>((window.__pdfPartyName||CUR.title||"document").replace(/[^\w\u0600-\u06FF-]+/g,"_")+".pdf");
async function savePdf(){try{toast("جارٍ إنشاء PDF...");const pdf=await mkPdf();await saveFile(pdfName(),pdf.output("blob"));toast("تم حفظ ملف PDF")}catch(e){toast(e&&e.code=="declined"?"تم إلغاء الحفظ":"تعذر إنشاء PDF (يحتاج اتصالًا بالإنترنت لتحميل مكتبة الرسم)")}}
async function sharePdf(){try{toast("جارٍ إنشاء PDF...");const pdf=await mkPdf(),blob=pdf.output("blob"),file=new File([blob],pdfName(),{type:"application/pdf"});if(typeof navigator.share==="function"&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({files:[file],title:pdfName()});toast("تمت المشاركة")}else{await saveFile(pdfName(),blob);toast("تم تنزيل ملف PDF؛ يمكنك طباعته أو مشاركته من جهازك")}}catch(e){toast(e&&e.name=="AbortError"?"تم إلغاء المشاركة":"تعذرت المشاركة أو تنزيل ملف PDF")}}
/* ---- Excel / CSV import wizard ---- */
const IMPF={
 items:[["name","اسم الصنف",1,["اسم","صنف","name","item","description","بيان"]],["sku","الكود / الباركود",0,["كود","رمز","باركود","code","sku","barcode"]],["type","النوع (المخزن الفرعي)",0,["نوع","مخزن","type","category"]],["unit","الوحدة",0,["وحدة","unit","uom"]],["model","الموديل",0,["موديل","model"]],["buy","سعر الشراء",0,["شراء","تكلفة","cost","buy","purchase"],1],["retail","سعر القطاعي",0,["قطاعي","بيع","retail","price","sell"],1],["wholesale","سعر الجملة",0,["جملة","wholesale"],1],["qty","الكمية الافتتاحية",0,["كمية","رصيد","qty","quantity","stock"],1],["color","اللون",0,["لون","color"]],["size","المقاس",0,["مقاس","size"]]],
 partners:[["name","الاسم",1,["اسم","name","عميل","مورد"]],["phone","الموبايل",0,["موبايل","تليفون","هاتف","phone","mobile"]],["role","الصفة (عميل / مورد / كلاهما)",0,["صفة","نوع","role"]],["kind","التعامل (جملة / قطاعي)",0,["تعامل","جملة","kind"]],["gov","المحافظة",0,["محافظة","gov"]],["city","المدينة",0,["مدينة","city"]],["adr","العنوان",0,["عنوان","address","adr"]]],
 customers:[["name","اسم العميل",1,["اسم","عميل","customer","client"]],["phone","الموبايل",0,["موبايل","تليفون","هاتف","phone","mobile"]],["kind","التعامل (جملة / قطاعي)",0,["تعامل","جملة","kind"]],["gov","المحافظة",0,["محافظة","gov"]],["city","المدينة",0,["مدينة","city"]],["adr","العنوان",0,["عنوان","address","adr"]]],
 suppliers:[["name","اسم المورد",1,["اسم","مورد","supplier"]],["phone","الموبايل",0,["موبايل","تليفون","هاتف","phone","mobile"]],["gov","المحافظة",0,["محافظة","gov"]],["city","المدينة",0,["مدينة","city"]],["adr","العنوان",0,["عنوان","address","adr"]]]
};
function impForm(){WZ={t:"items",hd:[],rows:[],map:{},out:[],sheets:{},sheetNames:[],sheet:"",fullImport:null};sh('<h3>استيراد بيانات من Excel / CSV</h3><div class="row"><button class="g" onclick="templateExcel()">⬇️ تحميل قالب نقل البيانات</button><button class="g" onclick="exportFactoryWorkbook()">⬇️ تصدير نسخة Excel كاملة</button></div><label>نوع البيانات</label><select id="imt" onchange="WZ.t=this.value;if(WZ.hd.length&&this.value!==\'all\')impMap()"><option value="items">أصناف المخزون</option><option value="customers">العملاء</option><option value="suppliers">الموردون</option><option value="partners">عملاء وموردون معًا</option><option value="all">نسخة كاملة لكل بيانات الشركة والشاشات</option></select><label>ملف Excel متعدد الشيتات أو CSV — الصف الأول عناوين الأعمدة</label><input type="file" id="impf" accept=".xlsx,.xls,.csv" onchange="impFile(this)"><div id="impw"></div>')}
const EXCEL_SHEET_LABELS={"accts":"الحسابات","wh":"المخازن","items":"أصناف المخزون","partners":"العملاء والموردون","docs":"الفواتير والمرتجعات","po":"أوامر الإنتاج","vch":"سندات القبض والدفع","wo":"أوامر التشغيل","codes":"أكواد الأصناف","je":"قيود اليومية","emp":"الموظفون","mv":"حركات المخزون","L":"دفتر الأستاذ","curs":"العملات","hide":"الشاشات المخفية"},EXCEL_FIELD_LABELS={"id":"المعرّف","code":"الكود","name":"الاسم","t":"النوع","k":"التصنيف","cash":"حساب نقدي","cur":"العملة","sku":"كود الصنف","wh":"المخازن","unit":"وحدة القياس","buy":"سعر الشراء","retail":"سعر القطاعي","wholesale":"سعر الجملة","model":"الموديل","st":"الأرصدة حسب اللون والمقاس","val":"قيمة المخزون","img":"صورة الصنف","phone":"رقم الهاتف","c":"عميل","s":"مورد","type":"نوع التعامل","gov":"المحافظة","city":"المدينة","adr":"العنوان","no":"رقم المستند","date":"التاريخ","ts":"وقت التسجيل","pid":"الطرف","cat":"التصنيف","dest":"أمر الإنتاج المرتبط","disc":"الخصم","note":"ملاحظات","gross":"الإجمالي قبل الخصم","total":"الإجمالي النهائي","lines":"تفاصيل الأصناف","iid":"الصنف","qty":"الكمية","rec":"تفاصيل الاستلام","items":"أصناف المخزون","cost":"التكلفة","dir":"نوع السند","title":"عنوان السند","who":"المستفيد أو الدافع","desc":"البيان","ac":"تفاصيل الحسابات","worker":"العامل","salary":"الأجر","basis":"أساس الأجر","perm":"الصلاحيات","username":"اسم المستخدم","authUserId":"معرّف حساب الدخول","v":"اللون والمقاس","d":"التاريخ","q":"الكمية","ref":"المرجع","rid":"مرجع الحركة","src":"مصدر الحركة","a":"الحساب","dr":"مدين","cr":"دائن","fc":"العملة الأجنبية","value":"القيمة"},EXCEL_SCHEMAS={"accts":["id","code","name","t","k","cash","cur"],"wh":["id","name"],"items":["id","name","sku","wh","unit","buy","retail","wholesale","model","st","val","img"],"partners":["id","name","phone","c","s","type","gov","city","adr"],"docs":["id","no","t","date","ts","pid","cat","dest","disc","note","gross","total","lines"],"po":["id","no","date","ts","pid","iid","qty","st","rec","items","note","cost"],"vch":["id","no","date","ts","dir","title","who","desc","total","ac"],"wo":["id","no","date","ts","pid","iid","qty","worker","st","rec","note"],"codes":["code","iid","v"],"je":["no","date","ts","desc"],"emp":["id","name","username","phone","salary","basis","perm","authUserId"],"mv":["d","ts","iid","v","q","val","ref","pid","rid","src"],"L":["d","ts","ref","desc","a","dr","cr","pid","src","rid","fc"],"curs":["value"],"hide":["value"]};
const excelSheetName=k=>EXCEL_SHEET_LABELS[k]||k;
const excelFieldName=(sheet,key)=>{const root=String(key).split(".")[0],suffix=String(key).slice(root.length);return (EXCEL_FIELD_LABELS[root]||root)+suffix};
const excelColumnMap=(sheet,keys)=>Object.fromEntries(keys.map(k=>[excelFieldName(sheet,k),k]));
const excelWorkbookMap=()=>({fields:Object.fromEntries(Object.entries(EXCEL_SCHEMAS).map(([k,cols])=>[excelSheetName(k),excelColumnMap(k,cols)]))});
function hideExcelSystemSheets(wb){wb.Workbook=wb.Workbook||{};wb.Workbook.Sheets=wb.SheetNames.map(name=>({Hidden:name.startsWith("__")?1:0}));}
async function templateExcel(){try{await ld("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");const wb=XLSX.utils.book_new(),map=excelWorkbookMap(),help=[["القسم","التعليمات"],["طريقة الاستخدام","كل ورقة تمثل قائمة داخل البرنامج، بأسماء الأوراق والأعمدة الظاهرة للمستخدم."],["الاستيراد الكامل","اختر نسخة كاملة لكل بيانات الشركة والشاشات ثم ارفع الملف بعد تعبئته."],["الحقول المركبة","الحقول متعددة التفاصيل تُكتب بصيغة JSON صحيحة داخل الخلية."],["التوافق","توجد خريطة ربط مخفية للمسميات؛ لا تعدّل أوراق الربط المخفية."]];XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(help),"تعليمات");Object.keys(S).filter(k=>Array.isArray(S[k])).forEach(k=>{const cols=EXCEL_SCHEMAS[k]||[],headers=[...cols.map(x=>excelFieldName(k,x)),"__record_json"],ws=XLSX.utils.aoa_to_sheet([headers]);ws["!cols"]=[...cols.map(x=>({wch:22})),{wch:2,hidden:true}];XLSX.utils.book_append_sheet(wb,ws,excelSheetName(k).slice(0,31));});XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["backup_type","version","created_at"],["MS_FACTORY_FULL_BACKUP",3,new Date().toISOString()]]),"__factory_backup");XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["meta_json"],["{}"]]),"__meta");const mw=XLSX.utils.aoa_to_sheet([["mapping_json"],[JSON.stringify(map)]]);mw["!hidden"]=true;XLSX.utils.book_append_sheet(wb,mw,"__factory_map");hideExcelSystemSheets(wb);XLSX.writeFile(wb,"قالب_نقل_بيانات_الشركة.xlsx");toast("تم إنشاء قالب نقل البيانات بمسميات واضحة");}catch(e){console.error(e);toast("تعذر إنشاء القالب؛ تحقق من الاتصال لتحميل مكتبة Excel");}}
async function impFile(inp){const fl=inp.files[0];if(!fl)return;try{WZ.sheets={};if(/\.csv$/i.test(fl.name)){WZ.sheets["CSV"]=parseCsv(await fl.text())}else{await ld("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");const wb=XLSX.read(await fl.arrayBuffer(),{type:"array"});wb.SheetNames.forEach(name=>WZ.sheets[name]=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,blankrows:false,defval:""}))}WZ.sheetNames=Object.keys(WZ.sheets);if(!WZ.sheetNames.length){toast("الملف فارغ أو بدون شيتات");return}if(WZ.t==="all"){prepareFullImport();return}const first=WZ.sheetNames.find(n=>/عميل|customer|client|مورد|supplier|صنف|مخزون|item/i.test(n))||WZ.sheetNames[0];impSheet(first)}catch(e){toast("تعذر قراءة الملف (ملفات Excel تحتاج اتصالًا لتحميل مكتبة القراءة)")}}
function impSheet(name){const rows=WZ.sheets[name]||[];WZ.sheet=name;if(rows.length<2){toast("الشيت المحدد لا يحتوي على صفوف بيانات");return}WZ.hd=rows[0].map(x=>String(x).trim());WZ.rows=rows.slice(1);const n=String(name).toLowerCase();if(/عملاء.?وموردون|partners/.test(n))WZ.t="partners";else if(/عميل|customer|client/.test(n))WZ.t="customers";else if(/مورد|supplier/.test(n))WZ.t="suppliers";else if(/صنف|مخزون|item|stock/.test(n))WZ.t="items";const sel=$("#imt");if(sel)sel.value=WZ.t;impMap()}
function impMap(){const F=IMPF[WZ.t],sheetPicker=WZ.sheetNames.length>1?'<label>الشيت الحالي</label><select id="imps" onchange="impSheet(this.value)">'+WZ.sheetNames.map(n=>'<option value="'+n.replace(/"/g,'&quot;')+'" '+(n===WZ.sheet?'selected':'')+'>'+n+'</option>').join("")+'</select>':'';
 $("#impw").innerHTML=sheetPicker+'<div class="card"><b>1) تحديد الأعمدة</b> — الشيت: '+WZ.sheet+' — '+WZ.rows.length+' صف<br>'+U(F,f_=>{const g=WZ.hd.findIndex(h=>f_[3].some(a=>h.toLowerCase().includes(a)));return '<div class="row"><label style="min-width:170px">'+f_[1]+(f_[2]?' *':'')+'</label><select id="mp_'+f_[0]+'"><option value="-1">— تجاهل —</option>'+U(WZ.hd,(h,i)=>'<option value="'+i+'" '+(i===g?'selected':'')+'>'+h+'</option>')+'</select></div>'})+'<button onclick="impCheck()">2) معاينة والتحقق</button></div><div id="impv"></div>'}
function parseCsv(t){t=t.replace(/^\uFEFF/,"");const first=t.split(/\r?\n/)[0]||"",d=first.split("\t").length>first.split(",").length?"\t":first.split(";").length>first.split(",").length?";":",",rows=[];let r=[],c="",q=0;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else q=0}else c+=ch}else if(ch=='"')q=1;else if(ch==d){r.push(c);c=""}else if(ch=="\n"||ch=="\r"){if(ch=="\r"&&t[i+1]=="\n")i++;r.push(c);c="";rows.push(r);r=[]}else c+=ch}if(c!==""||r.length){r.push(c);rows.push(r)}return rows.filter(x=>x.some(y=>String(y).trim()!==""))}
function flattenExcelRecord(value,prefix="",out={}){if(value&&typeof value==="object"&&!Array.isArray(value)){Object.entries(value).forEach(([k,v])=>flattenExcelRecord(v,prefix?prefix+"."+k:k,out));}else if(Array.isArray(value)){out[prefix]=JSON.stringify(value);}else if(prefix){out[prefix]=value??"";}else if(value!==undefined){out.value=value??"";}return out;}
async function exportFactoryWorkbook(){try{await ld("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");const wb=XLSX.utils.book_new(),meta={},map=excelWorkbookMap();Object.entries(S).forEach(([k,v])=>{if(Array.isArray(v)){const flat=v.map(x=>flattenExcelRecord(x)),keys=[...new Set(flat.flatMap(x=>Object.keys(x)))],display=keys.map(x=>excelFieldName(k,x)),headers=[...display,"__record_json"],rows=[headers,...v.map((x,i)=>[...keys.map(key=>flat[i][key]??""),JSON.stringify(x)])],ws=XLSX.utils.aoa_to_sheet(rows);if(ws["!ref"])ws["!autofilter"]={ref:ws["!ref"]};ws["!cols"]=[...display.map(key=>({wch:Math.min(34,Math.max(14,key.length+3))})),{wch:2,hidden:true}];XLSX.utils.book_append_sheet(wb,ws,excelSheetName(k).slice(0,31));map.fields[excelSheetName(k)]=excelColumnMap(k,keys);}else if(k!=="pend")meta[k]=v;});XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["backup_type","version","created_at"],["MS_FACTORY_FULL_BACKUP",3,new Date().toISOString()]]),"__factory_backup");XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["meta_json"],[JSON.stringify(meta)]]),"__meta");const mw=XLSX.utils.aoa_to_sheet([["mapping_json"],[JSON.stringify(map)]]);mw["!hidden"]=true;XLSX.utils.book_append_sheet(wb,mw,"__factory_map");hideExcelSystemSheets(wb);XLSX.writeFile(wb,"MS_Company_Full_Backup.xlsx");toast("تم تصدير نسخة الشركة الكاملة بمسميات واضحة");}catch(e){console.error(e);toast("تعذر تصدير النسخة الكاملة؛ تحقق من الاتصال");}}
function prepareFullImport(){const marker=WZ.sheets["__factory_backup"]||[];if(!marker[1]||marker[1][0]!=="MS_FACTORY_FULL_BACKUP"){toast("الملف ليس نسخة كاملة أو قالب نقل صادرًا من النظام");return;}let map={fields:{}};try{const raw=WZ.sheets["__factory_map"]?.[1]?.[0];if(raw)map=JSON.parse(raw)}catch(_){toast("خريطة ربط أعمدة الملف غير سليمة");return;}const current=Object.keys(S).filter(k=>Array.isArray(S[k])),imported={};for(const k of current){const dn=excelSheetName(k),rows=WZ.sheets[dn]||WZ.sheets[k];if(!rows){toast("النسخة ناقصة: لا توجد ورقة "+dn);return;}const headers=(rows[0]||[]).map(x=>String(x??"").trim()),jc=headers.findIndex(h=>h==="__record_json"),legacy=headers.some(h=>/^json_part_\d+$/.test(h)),cm=map.fields?.[dn]||{},values=[];for(let i=1;i<rows.length;i++){const row=rows[i]||[];let value=null;const raw=jc>=0?String(row[jc]??"").trim():legacy?row.map(x=>String(x??"")).join("").trim():"";if(raw){try{value=JSON.parse(raw)}catch(_){toast("بيانات غير سليمة في ورقة "+dn+"، الصف "+(i+1));return;}}else if(k==="curs"||k==="hide"){const cell=row.find(x=>String(x??"").trim()!=="");if(cell!==undefined)value=cell;}else{value={};headers.forEach((h,j)=>{if(!h||h==="__record_json")return;const key=cm[h]||h,cell=row[j];if(cell===undefined||cell===null||String(cell).trim()==="")return;let v=cell;if(typeof v==="string"){const z=v.trim();if((z.startsWith("{")&&z.endsWith("}"))||(z.startsWith("[")&&z.endsWith("]"))){try{v=JSON.parse(z)}catch(_){}}else if(/^-?\d+(?:\.\d+)?$/.test(z))v=Number(z);}value[key]=v;});if(!Object.keys(value).length)value=null;}if(value!==null&&value!==undefined)values.push(value);}imported[k]=values;}let meta={};try{meta=JSON.parse((WZ.sheets["__meta"]||[])[1]?.[0]||"{}")}catch(_){toast("بيانات إعدادات النسخة غير سليمة");return;}WZ.fullImport={arrays:imported,meta};const summary=Object.entries(imported).map(([k,v])=>"<tr><td>"+excelSheetName(k)+"</td><td>"+v.length+"</td></tr>").join("");document.querySelector("#impw").innerHTML="<div class='card'><b>تمت قراءة النسخة أو القالب الكامل</b><p>عدد القوائم: "+current.length+". سيتم استبدال بيانات القوائم الموجودة في الحساب بالبيانات الموجودة في الملف.</p><table class='l'><tr><th>القائمة</th><th>عدد السجلات</th></tr>"+summary+"</table><button onclick='importFullConfirm()'>تأكيد استيراد البيانات بالكامل</button></div>";}
function importFullConfirm(){if(window.__factoryDatabaseFirstReady){toast("الاستيراد الكامل من Excel غير مدعوم في وضع قاعدة البيانات المباشرة؛ لم يتم تغيير بيانات الشركة.");return;}if(!WZ.fullImport){toast("لم يتم تجهيز ملف الاستيراد");return;}if(!guard())return;for(const [k,v] of Object.entries(WZ.fullImport.arrays))S[k]=v;Object.assign(S,WZ.fullImport.meta||{});sv();nav();toast("تم استيراد بيانات الشركة بالكامل؛ راجع الاتصال حتى يكتمل الحفظ السحابي");WZ.fullImport=null;}
function impCheck(){const F=IMPF[WZ.t];F.forEach(f_=>{WZ.map[f_[0]]=+$("#mp_"+f_[0]).value});const seen=new Set(),out=[];WZ.rows.forEach((r,n)=>{const o={},er=[];F.forEach(f_=>{const ix=WZ.map[f_[0]];let v=ix>=0?String(r[ix]??"").trim():"";if(f_[4]){if(v==="")v=0;else{const x=parseFloat(v.replace(/,/g,""));if(isNaN(x)){er.push(f_[1]+" ليست رقمًا");v=0}else v=x}}o[f_[0]]=v;if(f_[2]&&v==="")er.push(f_[1]+" مطلوب")});let dup="";const kn=String(o.name).toLowerCase(),ks=WZ.t=="items"?(o.sku?nd(String(o.sku)).toLowerCase():""):(o.phone?String(o.phone):"");if(WZ.t=="items"){if(S.items.some(i=>(ks&&nd(i.sku).toLowerCase()==ks)||i.name.toLowerCase()==kn))dup="موجود بالفعل"}else{if(S.partners.some(p=>(ks&&p.phone==ks)||p.name.toLowerCase()==kn))dup="موجود بالفعل"}if(!dup&&(seen.has("n:"+kn)||(ks&&seen.has("k:"+ks))))dup="مكرر داخل الملف";seen.add("n:"+kn);if(ks)seen.add("k:"+ks);out.push({n:n+2,o,er,dup,st:er.length?"خطأ":dup?"مكرر (سيُتخطى)":"جديد"})});WZ.out=out;const ok=out.filter(x=>x.st=="جديد").length,du=out.filter(x=>x.dup&&!x.er.length).length,er=out.filter(x=>x.er.length).length;
 $("#impv").innerHTML=`<div class="card"><b>3) نتيجة التحقق:</b> جديد <b>${ok}</b> | مكرر <b>${du}</b> | أخطاء <b>${er}</b></div><table class="l"><tr><th>الصف</th><th>الاسم</th><th>الحالة</th><th>الأخطاء</th></tr>${U(out.slice(0,200),x=>`<tr><td>${x.n}</td><td>${x.o.name}</td><td>${x.st}</td><td>${x.er.join("، ")}${x.dup?x.dup:""}</td></tr>`)}</table><div class="row"><button onclick="importGo()">4) تأكيد الاستيراد (${ok} صف)</button></div>`;enh()}
function importGo(){if(WZ.t==="all"){prepareFullImport();return;}if(window.__factoryDatabaseFirstReady){toast("استيراد Excel المباشر غير متاح في وضع قاعدة البيانات المباشرة؛ لم يتم تعديل أي سجل. استخدم مسار الاستيراد المعتمد.");return;}const ok=WZ.out.filter(x=>x.st=="جديد");if(!ok.length){toast("لا توجد صفوف صالحة للاستيراد");return}if(!guard())return;let n=0;
 if(WZ.t==="items")ok.forEach(x=>{const o=x.o;let wh=S.wh.find(w=>w.name==o.type);if(!wh){if(o.type){wh={id:uid(),name:String(o.type)};S.wh.push(wh)}else wh=S.wh[0]}const i=ensureItem(String(o.name),wh.id,o.unit||"قطعة",o.buy);if(o.sku)i.sku=String(o.sku).replace(/[^\x20-\x7e]/g,"")||i.sku;Object.assign(i,{model:String(o.model||""),buy:o.buy,retail:o.retail,wholesale:o.wholesale});if(o.qty>0){const c=o.qty*o.buy;stk(td(),i,vk(String(o.color||""),String(o.size||"")),o.qty,c,"رصيد افتتاحي (استيراد)",0,i.id,"je",i.wh);post(td(),"IM-"+i.id,"رصيد افتتاحي - استيراد",[{a:ak("inv"),dr:c},{a:ak("cap"),cr:c}],"je",i.id)}n++});
 else ok.forEach(x=>{const o=x.o,r=String(o.role||""),both=r.includes("كلاهما"),c=WZ.t==="customers"||both||r.includes("عميل")||(WZ.t!=="suppliers"&&!r),s=WZ.t==="suppliers"||both||r.includes("مورد");S.partners.push({id:uid(),name:String(o.name),phone:String(o.phone||""),c:c?1:0,s:s?1:0,type:String(o.kind).includes("جملة")?"w":"r",gov:String(o.gov||""),city:String(o.city||""),adr:String(o.adr||"")});n++});
 sv();toast("تم استيراد "+n+" صف من شيت "+WZ.sheet);WZ.out=[];impMap()}
/* ---- settings ---- */
function vSet(){return factoryRenderSettingsScreen();}

function managerImportForm(){
 if(!canManageManagerImport())return;
 sh(`<h3>استيراد بيانات Manager.io</h3><p class="mu">يمكنك مراجعة النسخة المحلية وملف الحركات، واعتماد البيانات التعريفية، ثم متابعة ترحيل المستندات والحركات إلى شاشات البرنامج. إذا سبق رفع الملفات فافتح لوحة الاستيراد لمراجعة آخر عملية وروابط الحركات المرحّلة.</p>
 <section class="card" style="padding:12px;margin:12px 0">
  <h4>استيراد نسخة من جهازك</h4>
  <p class="mu">افتح لوحة استيراد ملفات Manager لمراجعة الملفات المحفوظة ونتيجة الترحيل، أو ارفع نسخة جديدة عند الحاجة. بعد اكتمال الترحيل ستجد روابط مباشرة للفواتير والسندات والقيود والمخزون والإنتاج.</p>
  <div class="row"><button class="b" type="button" onclick="window.dispatchEvent(new Event('factory-manager-local-import-open'))">فتح استيراد ملفات Manager.io</button></div>
 </section>
 <hr><h4>استيراد Manager Cloud</h4><p class="mu">مفتاح API يُستخدم أثناء الطلب ولا يُحفظ في قاعدة البيانات أو التخزين المحلي. المرحلة الحالية تجلب نسخة مصدر للمعاينة والسجل التاريخي، ولا ترحّل الأرصدة إلى دفاتر MSFactory التشغيلية.</p><label>مفتاح Manager API</label><input id="manager-api-key" type="password" dir="ltr" autocomplete="off" placeholder="Manager API Key"><div class="row"><button onclick="loadManagerBusinesses()">جلب الشركات المتاحة</button></div><label>الشركة المصدر</label><select id="manager-business"><option value="">جلب الشركات أولًا</option></select><div id="manager-import-status" class="mu" role="status"></div><div class="row"><button class="g" onclick="runManagerImport('preview')">معاينة الأعداد والعينات</button><button onclick="runManagerImport('stage')">تحميل نسخة للمراجعة</button></div><p class="mu">التحميل يحفظ بيانات المصدر الخام بصورة خاصة لكل شركة. لا ينشئ فواتير أو قيودًا أو أرصدة مخزون تشغيلية قبل استكمال قواعد التحويل والمطابقة.</p>`+bk);
}

function managerPreviewNumber(value){
 if(value==null||value==="")return 0;
 if(typeof value==="number")return value;
 const match=String(value).replace(/,/g,"").replace(/[\u200e\u200f]/g,"").match(/[-+]?(?:\d+\.?\d*|\.\d+)/);
 return match?Number(match[0]):0;
}
function managerPreviewLabel(value){return value==null?"":String(value).trim()}
function managerPreviewNormal(value){
 return managerPreviewLabel(value).toLocaleLowerCase().replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N}]+/gu,"");
}
async function previewLocalManagerFiles(){
 const box=$("#manager-local-preview"),dbFile=$("#manager-local-db")?.files?.[0],excelFile=$("#manager-local-xlsx")?.files?.[0];
 if(!dbFile||!excelFile){if(box)box.innerHTML='<div class="notice">اختر ملف Manager وملف Excel معًا لعرض المعاينة.</div>';return}
 if(!dbFile.name.toLowerCase().endsWith(".manager")||!excelFile.name.toLowerCase().endsWith(".xlsx")){if(box)box.innerHTML='<div class="notice">تأكد أن ملف قاعدة البيانات امتداده .manager وملف الحركات .xlsx.</div>';return}
 if(box)box.innerHTML='<p class="mu">جارٍ قراءة الملفين محليًا على جهازك...</p>';
 try{
  const signature=new TextDecoder().decode(await dbFile.slice(0,16).arrayBuffer());
  if(signature!=="SQLite format 3\u0000")throw new Error("ملف .manager لا يحمل ترويسة SQLite صحيحة.");
  await ld("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
  const workbook=XLSX.read(await excelFile.arrayBuffer(),{type:"array",cellDates:true});
  const sheetName=workbook.SheetNames[0],sheet=workbook.Sheets[sheetName];
  if(!sheet)throw new Error("ملف Excel لا يحتوي على ورقة بيانات.");
  const rows=XLSX.utils.sheet_to_json(sheet,{header:1,blankrows:false,defval:"",raw:false});
  if(rows.length<2)throw new Error("ورقة Excel فارغة ولا تحتوي على حركات.");
  const headers=rows[0].map(x=>String(x||"").trim()),pos={};headers.forEach((h,i)=>{if(h)pos[h]=i});
  for(const required of ["التاريخ","العملية","المرجع"])if(pos[required]==null)throw new Error("عمود مطلوب غير موجود في Excel: "+required);
  const get=(row,name)=>pos[name]==null?"":managerPreviewLabel(row[pos[name]]);
  const groups=new Map();let lineCount=0;
  rows.slice(1).forEach(row=>{
   if(!row||!row.some(v=>v!==""&&v!=null))return;
   const operation=get(row,"العملية");if(!operation)return;
   const reference=get(row,"المرجع")||"بدون مرجع",date=get(row,"التاريخ"),timestamp=get(row,"الطابع الزمني");
   const key=[operation,reference,date,timestamp].join("|");
   let tx=groups.get(key);
   if(!tx){tx={operation,reference,date,timestamp,customer:get(row,"العميل"),supplier:get(row,"المورد"),employee:get(row,"موظف"),cashAccount:get(row,"حساب بنكي أو نقدي"),description:get(row,"البيان"),items:[],lines:[],debit:0,credit:0};groups.set(key,tx)}
   const item=get(row,"البند"),debit=managerPreviewNumber(row[pos["مدين"]]),credit=managerPreviewNumber(row[pos["دائن"]]);
   tx.lines.push({item,account:get(row,"الحساب"),balanceAccount:get(row,"حساب قائمة مركز مالي"),incomeAccount:get(row,"حساب قائمة دخل"),lineDescription:get(row,"بيان السطر"),quantity:row[pos["الكمية"]]==null?"":get(row,"الكمية"),unitPrice:row[pos["سعر الوحدة"]]==null?"":managerPreviewNumber(row[pos["سعر الوحدة"]]),debit,credit});
   tx.debit+=debit;tx.credit+=credit;if(item&&!tx.items.includes(item))tx.items.push(item);lineCount++;
  });
  const transactions=[...groups.values()].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.reference).localeCompare(String(a.reference)));
  transactions.forEach(tx=>{tx.lineCount=tx.lines.length;tx.balanced=Math.abs(tx.debit-tx.credit)<.011;tx.hasAmounts=tx.debit!==0||tx.credit!==0});
  const summary={};transactions.forEach(tx=>{const v=summary[tx.operation]||(summary[tx.operation]={operation:tx.operation,count:0,lines:0,debit:0,credit:0});v.count++;v.lines+=tx.lineCount;v.debit+=tx.debit;v.credit+=tx.credit});
  const accountNames=[...new Set(rows.slice(1).flatMap(row=>["الحساب","حساب قائمة مركز مالي","حساب قائمة دخل"].map(name=>get(row,name)).filter(Boolean)))];
  const existing=(S.accts||[]).filter(a=>a&&!a.group);
  const accountMatches=accountNames.map(name=>{const key=managerPreviewNormal(name),found=existing.filter(a=>[a.name,a.n,a.name_ar,a.code].some(v=>managerPreviewNormal(v)===key));return {name,found}});
  const matched=accountMatches.filter(x=>x.found.length===1).length,ambiguous=accountMatches.filter(x=>x.found.length>1).length,unmatched=accountMatches.filter(x=>x.found.length===0).length;
  const report={transactions,lineCount,summary:Object.values(summary).sort((a,b)=>a.operation.localeCompare(b.operation)),accountMatches,matched,ambiguous,unmatched,dbFileName:dbFile.name,dbSize:dbFile.size,excelFileName:excelFile.name};
  managerLocalPreviewReport(report);
 }catch(error){if(box)box.innerHTML='<div class="notice">'+factoryEsc(arError(error, "تعذر قراءة الملفات"))+'</div>'}
}
function managerLocalPreviewReport(report){
 const box=$("#manager-local-preview");if(!box)return;
 const money=n=>Number(n||0).toLocaleString("en-US",{maximumFractionDigits:2});
 box.innerHTML='<div class="mu">قاعدة Manager: '+factoryEsc(report.dbFileName)+' · '+(report.dbSize/1024/1024).toFixed(2)+' MB · ترويسة SQLite سليمة. بيانات المعاملات أدناه مستخرجة من Excel؛ لم يتم فك ترميز سجلات Manager الداخلية بعد.</div>'+
 '<div class="g2"><div class="card"><b>'+report.transactions.length.toLocaleString("en-US")+'</b><small>معاملة مجمعة</small></div><div class="card"><b>'+report.lineCount.toLocaleString("en-US")+'</b><small>سطر حركة</small></div><div class="card"><b>'+report.matched+'</b><small>حساب مطابق</small></div><div class="card"><b>'+report.ambiguous+' / '+report.unmatched+'</b><small>ملتبس / غير موجود</small></div></div>'+
 '<h4>ملخص أنواع العمليات</h4><div class="table-wrap"><table class="l"><tr><th>العملية</th><th>المعاملات</th><th>السطور</th><th>مدين</th><th>دائن</th></tr>'+report.summary.map(x=>'<tr><td>'+factoryEsc(x.operation)+'</td><td>'+x.count+'</td><td>'+x.lines+'</td><td>'+money(x.debit)+'</td><td>'+money(x.credit)+'</td></tr>').join("")+'</table></div>'+
 '<h4>مطابقة الحسابات مع الدليل الحالي</h4><div class="table-wrap"><table class="l"><tr><th>حساب Manager</th><th>النتيجة</th><th>حساب MSFactory</th></tr>'+report.accountMatches.map(x=>'<tr><td>'+factoryEsc(x.name)+'</td><td>'+(x.found.length===1?'مطابقة دقيقة':x.found.length>1?'أكثر من احتمال':'غير موجود')+'</td><td>'+factoryEsc(x.found.length===1?(x.found[0].name||x.found[0].n||x.found[0].code):x.found.map(a=>a.name||a.n||a.code).join("، "))+'</td></tr>').join("")+'</table></div>'+
 '<h4>تفاصيل المعاملات</h4><input id="manager-preview-search" placeholder="ابحث برقم المرجع أو العميل أو المورد أو نوع العملية"><div class="row"><button class="g" id="manager-preview-prev" type="button">السابق</button><span id="manager-preview-page" class="mu"></span><button class="g" id="manager-preview-next" type="button">التالي</button></div><div id="manager-preview-list"></div>'+
 '<p class="mu">هذه معاينة فقط. لا يوجد زر ترحيل من هذه الشاشة، ولم يتم تعديل قاعدة البيانات.</p>';
 let page=0;const size=20,search=$("#manager-preview-search");
 const render=()=>{
  const q=search.value.trim().toLocaleLowerCase(),filtered=report.transactions.filter(tx=>[tx.operation,tx.reference,tx.customer,tx.supplier,tx.employee,tx.description,tx.cashAccount,...tx.items].filter(Boolean).join(" ").toLocaleLowerCase().includes(q));
  const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,pages-1);
  $("#manager-preview-page").textContent="صفحة "+(page+1)+" من "+pages+" — "+filtered.length+" معاملة";
  $("#manager-preview-prev").disabled=page===0;$("#manager-preview-next").disabled=page>=pages-1;
  $("#manager-preview-list").innerHTML=filtered.slice(page*size,(page+1)*size).map(tx=>{
   const lines=tx.lines.map(line=>'<tr><td>'+factoryEsc(line.item||"—")+'</td><td>'+factoryEsc(line.account||"—")+'</td><td>'+factoryEsc(line.quantity)+'</td><td>'+money(line.unitPrice)+'</td><td>'+money(line.debit)+'</td><td>'+money(line.credit)+'</td></tr>').join("");
   const party=tx.customer||tx.supplier||tx.employee||tx.cashAccount||tx.description||"—";
   const status=!tx.hasAmounts?"بدون مبالغ محاسبية":tx.balanced?"متوازنة":"فرق مدين/دائن";
   return '<details class="card" style="padding:10px;margin:8px 0"><summary><b>'+factoryEsc(tx.operation)+' #'+factoryEsc(tx.reference)+'</b><small class="mu">'+factoryEsc(tx.date)+' · '+factoryEsc(party)+' · '+tx.lineCount+' سطر · '+status+'</small><small class="mu">مدين '+money(tx.debit)+' — دائن '+money(tx.credit)+'</small></summary><p>'+factoryEsc(tx.description)+'</p><div class="table-wrap"><table class="l"><tr><th>البند</th><th>الحساب</th><th>الكمية</th><th>سعر الوحدة</th><th>مدين</th><th>دائن</th></tr>'+lines+'</table></div></details>';
  }).join("")||'<p class="mu">لا توجد نتائج.</p>';
 };
 search.addEventListener("input",()=>{page=0;render()});$("#manager-preview-prev").onclick=()=>{page--;render()};$("#manager-preview-next").onclick=()=>{page++;render()};render();
}

async function loadManagerBusinesses(){
 if(!canManageManagerImport())return;
 const status=$("#manager-import-status"),apiKey=$("#manager-api-key")?.value.trim();
 if(!apiKey){if(status)status.textContent="أدخل مفتاح Manager API أولًا.";return}
 if(status)status.textContent="جارٍ الاتصال بـ Manager Cloud...";
 try{
  const {supabase}=await import("./supabase.js?v=30");
  const {data,error}=await supabase.functions.invoke("manager-import",{body:{action:"businesses",api_key:apiKey}});
  if(error)throw error;
  if(!data?.success)throw new Error(data?.error||"تعذر جلب الشركات");
  managerImportState.businesses=data.businesses||[];
  const select=$("#manager-business");
  if(select)select.innerHTML='<option value="">اختر الشركة المصدر</option>'+U(managerImportState.businesses,b=>'<option value="'+factoryEsc(b.key)+'">'+factoryEsc(b.name)+'</option>');
  if(status)status.textContent="تم العثور على "+managerImportState.businesses.length+" شركة. اختر الشركة ثم نفّذ المعاينة.";
 }catch(error){if(status)status.textContent=arError(error, "تعذر الاتصال بـ Manager Cloud");}
}
async function runManagerImport(action){
 if(!canManageManagerImport())return;
 const status=$("#manager-import-status");
 if(typeof navigator!=="undefined"&&navigator.onLine===false){if(status)status.textContent="انقطع الاتصال بالإنترنت. لا يمكن تنفيذ استيراد Manager.io أو حفظ نسخة المراجعة حتى عودة الاتصال.";return;}
 const apiKey=$("#manager-api-key")?.value.trim(),business=$("#manager-business")?.value;
 if(!apiKey||!business){if(status)status.textContent="أدخل المفتاح واختر الشركة المصدر.";return}
 const selected=managerImportState.businesses.find(b=>b.key===business);
 if(status)status.textContent=action==="stage"?"جارٍ جلب البيانات وحفظ نسخة المراجعة...":"جارٍ قراءة أعداد السجلات وعينات منها...";
 try{
  const {supabase,getCurrentContext}=await import("./supabase.js?v=30");
  const ctx=await getCurrentContext({fresh:true});
  if(typeof navigator!=="undefined"&&navigator.onLine===false){if(status)status.textContent="انقطع الاتصال بالإنترنت. لا يمكن تنفيذ استيراد Manager.io أو حفظ نسخة المراجعة حتى عودة الاتصال.";return;}
  const {data,error}=await supabase.functions.invoke("manager-import",{body:{
   action,api_key:apiKey,business,business_name:selected?.name||"",
   company_id:ctx.company.id,
   entities:["customers","suppliers","accounts","profit_and_loss_accounts","bank_accounts","tax_codes","inventory_items","non_inventory_items","sales_invoices","purchase_invoices","receipts","payments"]
  }});
  if(error)throw error;
  if(!data?.success)throw new Error(data?.error||"تعذر تنفيذ الاستيراد");
  managerImportState.lastResult=data;
  const summary=Object.entries(data.counts||{}).map(([k,v])=>k+": "+v).join(" — ");
  if(status)status.textContent=(arError(data, "تمت المعالجة"))+(summary?" | "+summary:"")+(data.job_id?" | رقم العملية: "+data.job_id:"");
  if(action==="stage"){toast("تم تحميل نسخة Manager.io للمراجعة. لم تُرحّل الأرصدة التشغيلية.");window.dispatchEvent(new CustomEvent("factory-manager-history-refresh"));}
 }catch(error){if(status)status.textContent=arError(error, "تعذر تنفيذ عملية Manager.io");}
}
function periodForm(){
 const rows=[...(S.periods||[])].sort((a,b)=>(Number(b.year)-Number(a.year))||(Number(b.month)-Number(a.month)));
 const fmt=(y,m)=>new Date(Number(y),Number(m)-1,1).toLocaleDateString("ar-EG",{month:"long",year:"numeric"});
 const body=rows.length?rows.map(p=>`<tr><td>${fmt(p.year,p.month)}</td><td><b>${p.status==="closed"?"مغلقة":"مفتوحة"}</b></td><td>${p.closed_at?dfm(String(p.closed_at).slice(0,10)):"—"}</td><td><button class="g" onclick="setFiscalPeriodStatus(${p.year},${p.month},'${p.status==="closed"?"open":"closed"}')">${p.status==="closed"?"إعادة فتح":"إغلاق الفترة"}</button></td></tr>`).join(""):"<tr><td colspan='4'>لا توجد فترات مسجلة بعد.</td></tr>";
 const months=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
 sh(`<h3>الفترات المحاسبية</h3><p class="mu">إغلاق الفترة يمنع ترحيل أي قيد بتاريخ داخلها. إعادة الفتح تسمح بالترحيل مرة أخرى. كل تغيير يُسجل في سجل التدقيق.</p><div class="row"><input id="period-year" type="number" min="2000" max="2200" value="${new Date().getFullYear()}" aria-label="السنة"><select id="period-month">${months.map((m,i)=>`<option value="${i+1}" ${i+1===new Date().getMonth()+1?"selected":""}>${m}</option>`).join("")}</select><button class="g" onclick="setFiscalPeriodFromForm('open')">إنشاء / فتح فترة</button></div><table class="l"><tr><th>الفترة</th><th>الحالة</th><th>تاريخ الإغلاق</th><th>الإجراء</th></tr>${body}</table><div class="row"><button type="button" onclick="cl()">رجوع</button></div>`);
}
async function setFiscalPeriodFromForm(status){
 const year=Number($("#period-year")?.value),month=Number($("#period-month")?.value);
 if(!Number.isInteger(year)||year<2000||year>2200||!Number.isInteger(month)||month<1||month>12){toast("اختر سنة وشهرًا صحيحين");return}
 await setFiscalPeriodStatus(year,month,status);
}
async function setFiscalPeriodStatus(year,month,status){
 if(!["open","closed"].includes(status))return;
 try{
  const {apiJson}=await import("./supabase.js?v=30");
  const {data,error}=await apiJson(`/fiscal-periods/${year}/${month}`,{method:"POST",body:{status}});
  if(error)throw error;
  const row=data||{};
  S.periods=S.periods||[];
  const index=S.periods.findIndex(p=>Number(p.year)===Number(year)&&Number(p.month)===Number(month));
  if(index>=0)S.periods[index]={...S.periods[index],...row};
  else S.periods.push(row);
  toast(status==="closed"?"تم إغلاق الفترة المحاسبية":"تم فتح الفترة المحاسبية");
  periodForm();
 }catch(error){console.error("Fiscal period update failed:",error);toast(arError(error, "تعذر تحديث الفترة المحاسبية"))}
}
function bizForm(){const b=S.biz||{},safe=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");sh(`<h3>بيانات الشركة</h3><p class="mu">بيانات الشركة القانونية والاتصالية، مع الاسم التجاري والشعار، تظهر في المستندات والتقارير الرسمية.</p><div class="g2"><div><label>اسم الشركة</label><input id="biz_name" value="${safe(S.name)}" placeholder="اسم الشركة"></div><div><label>شعار الشركة</label><input type="file" accept="image/*" onchange="pick(this,v=>{S.logo=v;sv();nav()})"><small class="mu">اتركه دون اختيار للاحتفاظ بالشعار الحالي.</small>${S.logo?`<img src="${S.logo}" alt="شعار الشركة" style="max-width:100px;max-height:65px;object-fit:contain">`:""}</div><div><label>رقم السجل التجاري</label><input id="biz_cr" value="${b.commercial_no||""}" placeholder="رقم السجل التجاري"></div><div><label>رقم البطاقة الضريبية</label><input id="biz_tax" value="${b.tax_no||""}" placeholder="رقم البطاقة الضريبية"></div><div><label>رقم التسجيل الضريبي / القيمة المضافة</label><input id="biz_vat" value="${b.vat_no||""}" placeholder="رقم التسجيل الضريبي"></div><div><label>الشكل القانوني</label><input id="biz_legal" value="${b.legal_form||""}" placeholder="منشأة فردية / شركة ..."></div><div><label>النشاط التجاري</label><input id="biz_activity" value="${b.activity||""}" placeholder="تصنيع وتجارة الملابس"></div><div><label>رقم الهاتف</label><input id="biz_phone" value="${b.phone||""}" placeholder="رقم التواصل"></div><div><label>البريد الإلكتروني</label><input id="biz_email" type="email" value="${b.email||""}" placeholder="البريد الإلكتروني"></div><div><label>الموقع الإلكتروني</label><input id="biz_web" value="${b.website||""}" placeholder="www.example.com"></div><div><label>المحافظة</label><input id="biz_gov" value="${b.governorate||""}" placeholder="المحافظة"></div><div><label>المدينة</label><input id="biz_city" value="${b.city||""}" placeholder="المدينة"></div></div><label>العنوان التفصيلي</label><textarea id="biz_address" rows="2" placeholder="العنوان المسجل">${b.address||""}</textarea><label>ملاحظات وبيانات إضافية</label><textarea id="biz_notes" rows="2" placeholder="بيانات إضافية">${b.notes||""}</textarea><div class="row fpage-actions"><button onclick="saveBiz()">حفظ البيانات</button>${bk}</div>`)}
function saveBiz(){const companyName=$("#biz_name")?.value.trim();if(companyName)S.name=companyName;S.biz={commercial_no:$("#biz_cr").value.trim(),tax_no:$("#biz_tax").value.trim(),vat_no:$("#biz_vat").value.trim(),legal_form:$("#biz_legal").value.trim(),activity:$("#biz_activity").value.trim(),phone:$("#biz_phone").value.trim(),email:$("#biz_email").value.trim(),website:$("#biz_web").value.trim(),governorate:$("#biz_gov").value.trim(),city:$("#biz_city").value.trim(),address:$("#biz_address").value.trim(),notes:$("#biz_notes").value.trim()};sv();nav();toast("تم حفظ بيانات الشركة");cl()}
function pctForm(){sh(`<h3>هامش الربح المقترح</h3><p class="mu">على أساس متوسط التكلفة، ويُستخدم لاقتراح سعر البيع.</p><label>نسبة الجملة %</label><input id="pw" type="number" value="${S.pct.w}" placeholder="20"><label>نسبة القطاعي %</label><input id="pr_" type="number" value="${S.pct.r}" placeholder="40"><div class="row fpage-actions"><button onclick="savePct()">حفظ</button>${bk}</div>`)}
function savePct(){S.pct={w:+$("#pw").value||0,r:+$("#pr_").value||0};sv();toast("تم حفظ نسب الربح");cl()}
/* Every row is one line: name, show/hide switch, and the two move arrows.
   The arrows sit beside the switch instead of behind a disclosure, so
   reordering is one tap and the list still costs a single line per row. */
function layoutForm(){
 const summary=window.factorySummaryLayout,dash=window.factoryDashLayout;
 /* draggable="true" gives a mouse drag for free, but touch needs the pointer
    handlers further down: no mobile browser starts a native HTML5 drag from a
    finger, so the same gesture is rebuilt on pointerdown/move/up. */
 const row=(scope,key,title,index,total,visible)=>
  `<div class="factory-layout-row" draggable="true" data-layout-scope="${scope}" data-layout-key="${key}" data-layout-index="${index}">
   <span class="factory-layout-grip" aria-hidden="true" title="اسحب للترتيب">⠿</span>
   <span class="factory-layout-name">${title}</span>
   <span class="factory-layout-controls">
    <label class="factory-layout-toggle"><input type="checkbox" data-layout-visible="${scope}" data-layout-key="${key}" ${visible?"checked":""}><span>إظهار</span></label>
    <button type="button" class="g factory-layout-arrow" data-layout-move="${scope}" data-layout-key="${key}" data-layout-dir="-1" aria-label="تحريك ${title} لأعلى" ${index===0?"disabled":""}>▲</button>
    <button type="button" class="g factory-layout-arrow" data-layout-move="${scope}" data-layout-key="${key}" data-layout-dir="1" aria-label="تحريك ${title} لأسفل" ${index===total-1?"disabled":""}>▼</button>
   </span>
  </div>`;
 /* Groups collapse, so the reader jumps straight to the list they want
    instead of scrolling past the other four. */
 const group=(title,hint,rows,open)=>`<details class="factory-layout-group"${open?" open":""}>
   <summary class="factory-layout-group-head"><h4>${title}</h4>${hint?`<p class="factory-layout-hint">${hint}</p>`:""}</summary>
   <div class="factory-layout-list">${rows||'<p class="mu">غير متاح.</p>'}</div>
  </details>`;
 const rowsFor=(scope,keys,titles,visible)=>(keys||[]).map((key,index,order)=>row(scope,key,(titles||{})[key]||key,index,order.length,visible(key))).join("");
 const sectionRows=rowsFor("section",summary&&summary.sections?summary.sections():[],summary&&summary.sectionTitles?summary.sectionTitles():{},k=>summary.sectionVisible(k));
 const metricRows=rowsFor("metric",summary&&summary.metrics?summary.metrics():[],summary&&summary.metricTitles?summary.metricTitles():{},k=>summary.metricVisible(k));
 const dashKpiRows=rowsFor("dashkpi",dash&&dash.kpis?dash.kpis():[],dash&&dash.kpiTitles?Object.fromEntries(Object.entries(dash.kpiTitles).map(([k,v])=>[k,v[0]])):{},k=>dash.kpiVisible(k));
 const dashRows=rowsFor("dashboard",dash?dash.order():[],dash?Object.fromEntries(Object.entries(dash.titles||{}).map(([k,v])=>[k,v[0]])):{},k=>(dash.layout()[k]||"shown")!=="hidden");
 const markup=`<h3>ترتيب العرض</h3><p class="mu">اختر ما يظهر في كل شاشة، واضغط السهم لضبط الترتيب. تُحفظ التفضيلات على هذا الجهاز.</p>
 ${group("مؤشرات شاشة الملخص",`${(summary&&summary.metrics?summary.metrics().length:0)} مؤشرًا — اضغط ▾ لضبط الترتيب`,metricRows,true)}
 ${group("أقسام شاشة الملخص",`${(summary&&summary.sections?summary.sections().length:0)} أقسام`,sectionRows,false)}
 ${group("مؤشرات لوحة المعلومات",`${(dash&&dash.kpis?dash.kpis().length:0)} بطاقة`,dashKpiRows,false)}
 ${group("أقسام لوحة المعلومات",`${(dash?dash.order().length:0)} أقسام`,dashRows,false)}
 <div class="row fpage-actions"><button type="button" onclick="resetLayoutPrefs()">إرجاع الافتراضي</button><button type="button" onclick="cl()">تم</button></div>`;
 /* Redraw into the open tab when there is one. sh() always creates a new tab,
    so reordering used to stack a second copy of this screen under the first —
    and on the settings screen the user saw the list double with every press. */
 const openLayoutTab=()=>TB.find(t=>t.kind==="page"&&t.el&&t.el.querySelector(".factory-layout-group"));
 const live=openLayoutTab();
 if(live){
  const body=live.el.querySelector(".factory-modal-panel .fpage");
  if(body){
   const openGroups=[...live.el.querySelectorAll(".factory-layout-group")].map(g=>g.open);
   body.innerHTML=markup;
   /* Re-opening the collapsed groups would lose the reader's place in a long
      list, so carry the open/closed state across the redraw. */
   [...body.querySelectorAll(".factory-layout-group")].forEach((g,k)=>{g.open=!!openGroups[k];});
   return;
  }
 }
 sh(markup);
}
/* One reset for every layout list, so a user who hides too much has a way back
   without clearing site data. */
function resetLayoutPrefs(){
 try{
  const raw=JSON.parse(localStorage.getItem("factory-summary-layout")||"{}")||{};
  delete raw.order;delete raw.hidden;delete raw.metricOrder;delete raw.metricHidden;
  delete raw.actionOrder;delete raw.actionHidden;
  localStorage.setItem("factory-summary-layout",JSON.stringify(raw));
 }catch(_){}
 window.factoryDashLayout?.reset?.();
 window.factoryDashLayout?.resetKpis?.();
 layoutForm();
 if(typeof render==="function")render();
 toast("تم إرجاع ترتيب العرض الافتراضي");
}
let SIDEBAR_ORDER_DRAFT=[];
const SIDEBAR_GROUP_TITLES={dash:"لوحة المعلومات",home:"الملخص",invoices:"الفواتير والمرتجعات",vouchers:"المقبوضات والمدفوعات",partners:"العملاء والموردون",bank:"الحسابات النقدية والبنوك",inventory:"الأصناف والمخازن",production:"أوامر الإنتاج",reports:"التقارير",statements:"القوائم المالية",journal:"قيود اليومية",employees:"الموظفون والصلاحيات",timeline:"السجل الزمني",assistant:"مساعد العمل",settings:"الإعدادات"};
function sidebarOrderRows(){
 return SIDEBAR_ORDER_DRAFT.map((key,index)=>'<div class="factory-layout-row"><span class="factory-layout-name">'+factoryEsc(N[key]||SIDEBAR_GROUP_TITLES[key]||key)+'</span><span class="factory-layout-actions"><label class="factory-layout-position">الترتيب <select aria-label="ترتيب '+factoryEsc(N[key]||SIDEBAR_GROUP_TITLES[key]||key)+'" onchange="moveSidebarOrderTo('+factoryAttr(key)+',this.value)">'+SIDEBAR_ORDER_DRAFT.map((_,position)=>'<option value="'+position+'" '+(position===index?'selected':'')+'>'+(position+1)+'</option>').join('')+'</select></label><button type="button" class="g" onclick="moveSidebarOrder('+factoryAttr(key)+',-1)" '+(index===0?'disabled':'')+'>▲</button><button type="button" class="g" onclick="moveSidebarOrder('+factoryAttr(key)+',1)" '+(index===SIDEBAR_ORDER_DRAFT.length-1?'disabled':'')+'>▼</button></span></div>').join('');
}

function sidebarOrderForm(){sidebarAndScreensForm();}
function moveSidebarOrder(key,direction){
 const index=SIDEBAR_ORDER_DRAFT.indexOf(key),next=index+Number(direction);
 if(index<0||next<0||next>=SIDEBAR_ORDER_DRAFT.length)return;
 [SIDEBAR_ORDER_DRAFT[index],SIDEBAR_ORDER_DRAFT[next]]=[SIDEBAR_ORDER_DRAFT[next],SIDEBAR_ORDER_DRAFT[index]];
 if(CUR?.kind==="page"){CUR.dirty=1;drawTabs();}
 // Redraw the list in place: opening the form again would add a second tab.
 const rows=document.getElementById("sidebar-order-rows");
 if(rows)rows.innerHTML=sidebarOrderRows();
}
function moveSidebarOrderTo(key,position){
 const index=SIDEBAR_ORDER_DRAFT.indexOf(key),next=Number(position);if(index<0||!Number.isInteger(next)||next<0||next>=SIDEBAR_ORDER_DRAFT.length)return;
 const [picked]=SIDEBAR_ORDER_DRAFT.splice(index,1);SIDEBAR_ORDER_DRAFT.splice(next,0,picked);
 if(CUR?.kind==="page"){CUR.dirty=1;drawTabs();}
 const rows=document.getElementById("sidebar-order-rows");if(rows)rows.innerHTML=sidebarOrderRows();
}
function sidebarAndScreensForm(){SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||T.map(t=>t[0]);sh(vScreens(true),"القائمة الجانبية");}
async function saveSidebarAndScreens(){
 const boxes=[...ACT.querySelectorAll(".factory-screen-check")];
 S.hide=boxes.filter(box=>!box.checked).map(box=>box.value);
 if(!window.factorySetSidebarOrder?.(SIDEBAR_ORDER_DRAFT)){toast("تعذر حفظ ترتيب القائمة");return false;}
 if(await sv()!==true){toast("تعذر حفظ إعدادات القائمة");return false;}
 nav();toast("تم حفظ إعدادات القائمة الجانبية");cl();return true;
}
function saveSidebarOrder(){
 if(!window.factorySetSidebarOrder?.(SIDEBAR_ORDER_DRAFT)){toast("تعذر حفظ ترتيب القائمة");return;}
 toast("تم حفظ ترتيب القائمة الجانبية");cl();
}
function cust(){sh(`<h3>تخصيص التبويبات</h3><p class="mu">اختر الشاشات التي تظهر في قائمة البرنامج، ويمكنك أيضًا ترتيب مؤشرات الملخص.</p><button type="button" id="factory-summary-customize-open" class="g">تخصيص مؤشرات الملخص</button><div class="factory-tab-customize-list">${U(T.filter(t=>t[0]!="home"&&t[0]!="set"),t=>`<label><input type="checkbox" class="cz" value="${t[0]}" ${S.hide.includes(t[0])?"":"checked"}> <span>${t[1]}</span> <small>${t[2]}</small></label>`)}</div><div class="row fpage-actions"><button onclick="saveCust()">حفظ</button>${bk}</div>`)}
function saveCust(){if(!canManageScreenVisibility()){toast("لا تملك صلاحية تعديل ظهور الشاشات");return false;}S.hide=[...ACT.querySelectorAll(".cz:not(:checked)")].map(x=>x.value);sv();nav();cl();return true;}
/* Sidebar visibility is a saved per-company preference: S.hide lists the screen
   ids the user chose to hide. Dashboard, summary and settings always stay, so a
   user can never lock themselves out of the screen that turns the others back on. */
const SCREEN_ALWAYS_ON=["dash","home","set"];
function canManageScreenVisibility(){
 const cp=cloudProfile();
 if(cp){
  if(cp.is_admin===true)return true;
  const access=cp.permissions?.screen_access;
  if(access&&typeof access==="object")return access.set==="write";
  return cloudCan("settings")===true&&cloudCan("edit")===true;
 }
 const employee=S.emp.find(e=>String(e.id)===String(who));
 if(!employee)return String(who)==="0";
 const access=employee.screenAccess;
 if(access&&typeof access==="object")return access.set==="write";
 const permissions=employee.perm||[];
 return permissions.includes("edit")&&(permissions.includes("settings")||permissions.includes("set"));
}
function screensEditable(){return T.filter(t=>!SCREEN_ALWAYS_ON.includes(t[0]));}
function screenHidden(id){return (S.hide||[]).includes(id);}
function screensGroupOf(id){
 const g=[
  {title:"المتابعة اليومية",ids:["dash","home","bank","cust","supp"]},
  {title:"المستندات",ids:["sale","sret","pur","pret","rc","py"]},
  {title:"المخزون والإنتاج",ids:["stock","prod"]},
  {title:"الحسابات والتقارير",ids:["coa","je","statements","rep","tl"]},
  {title:"الإدارة",ids:["emp","ai","set"]}
 ];
 return (g.find(x=>x.ids.includes(id))||g[0]).title;
}
function screensHiddenCount(){return screensEditable().filter(t=>screenHidden(t[0])).length;}
function vScreens(withBack=false){return factoryRenderScreenManagementScreen(withBack);}

function screensShowAll(){if(!canManageScreenVisibility()){toast("لا تملك صلاحية تعديل ظهور الشاشات");return false;}if(CUR?.kind==="page"){ACT?.querySelectorAll(".factory-screen-check").forEach(box=>box.checked=true);const shownEl=document.getElementById("factory-screens-shown");if(shownEl)shownEl.textContent=String(screensEditable().length);CUR.dirty=1;drawTabs();}else{S.hide=[];sv();nav();render();}toast("تم إظهار كل الشاشات");return true;}
document.addEventListener("change",e=>{if(e.target.matches?.(".factory-screen-check"))screensApply();});
function screensApply(){
 if(!canManageScreenVisibility()){toast("لا تملك صلاحية تعديل ظهور الشاشات");return false;}
 const boxes=[...ACT.querySelectorAll(".factory-screen-check")],hidden=boxes.filter(b=>!b.checked).map(b=>b.value);
 const shownEl=document.getElementById("factory-screens-shown");
 if(shownEl)shownEl.textContent=String(boxes.length-hidden.length);
 if(CUR?.kind==="page"){CUR.dirty=1;drawTabs();toast("تم تحديث الاختيار — اضغط حفظ لتطبيقه");return true;}
 S.hide=hidden;sv();nav();toast("تم حفظ الشاشات الظاهرة");return true;
}




const EN={"القوائم المالية":"Financial statements","التفاصيل":"Details","الفترة الحالية:":"Current period:"," إلى ":" to ","إخفاء الفترة":"Hide period","اسم الشركة":"Company name","من شيت":"from sheet","شيت":"sheet","نوع":"Type","وحدة":"Unit","كمية":"Quantity","الأدمن / Admin":"Admin","تحميل قالب نقل البيانات":"Download data migration template","ملف Excel متعدد الشيتات أو CSV — الصف الأول عناوين الأعمدة":"Excel workbook with multiple sheets or CSV — first row contains column headers","الشيت الحالي":"Current sheet","الشيت المحدد لا يحتوي على صفوف بيانات":"The selected sheet has no data rows","الشيت":"Sheet","صفوف":"Rows","صف":"Row","نوع البيانات":"Data type","عملاء وموردون معًا":"Customers and suppliers","أصناف المخزون":"Inventory items","اسم العميل":"Customer name","اسم المورد":"Supplier name","الصفة (عميل / مورد / كلاهما)":"Role (customer / supplier / both)","التعامل (جملة / قطاعي)":"Type (wholesale / retail)","إجراءات":"Actions","فاتح":"Light","داكن":"Dark","بالدولار":"in USD","لوحة المعلومات": "Dashboard", "الداش بورد": "Dashboard",
"مدير الشركة": "Company Manager", "تثبيت التطبيق": "Install app", "الملخص": "Summary", "الحسابات النقدية والبنوك": "Cash & Bank Accounts", "المقبوضات": "Receipts", "المدفوعات": "Payments", "العملاء": "Customers", "الموردون": "Suppliers", "الموردين": "Suppliers", "فواتير البيع": "Sales Invoices", "فواتير الشراء": "Purchase Invoices", "فاتورة البيع": "Sales Invoice", "فاتورة الشراء": "Purchase Invoice", "فاتورة بيع": "Sales Invoice", "فاتورة شراء": "Purchase Invoice", "فاتورة": "Invoice", "الفواتير": "Invoices", "إشعارات دائنة (مرتجع بيع)": "Credit Notes (Sales Returns)", "إشعار دائن (مرتجع بيع)": "Credit Note (Sales Return)", "إشعارات مدينة (مرتجع شراء)": "Debit Notes (Purchase Returns)", "إشعار مدين (مرتجع شراء)": "Debit Note (Purchase Return)", "أصناف المخزون": "Inventory Items","إدارة المخازن":"Warehouse management","كل المخازن":"All warehouses","المخزن الافتراضي للصنف":"Default item warehouse","المخزن الافتراضي":"Default warehouse","المخزن المحدد":"Selected warehouse","الكمية في المخزن المحدد":"Quantity in selected warehouse","توزيع المخزون":"Stock distribution","عرض الأرصدة":"View balances","أرصدة المواقع":"Location balances", "أوامر الإنتاج": "Production Orders", "أمر الإنتاج": "Production Order", "أوامر إنتاج": "Production Orders", "أمر إنتاج": "Production Order", "الأمر": "Order", "شجرة الحسابات": "Chart of Accounts", "قيود اليومية": "Journal Entries", "قيد يومية": "Journal Entry", "قيود يومية": "Journal Entries", "القيود": "Entries", "قيد": "Entry", "السجل الزمني": "Timeline", "الموظفون": "Employees", "الموظفين": "Employees", "موظف": "Employee", "التقارير": "Reports", "المساعد الذكي": "Smart Assistant", "الإعدادات": "Settings", "المالك / الأدمن (كل الصلاحيات)": "Owner / Admin (all permissions)", "رجوع / إلغاء": "Back / Cancel", "رجوع": "Back", "تقدم": "Forward", "حفظ القالب": "Save template", "حفظ PDF": "Save PDF", "حفظ": "Save", "تعديل المستندات والحركات بعد الحفظ": "Edit documents and entries after saving", "بعد الحفظ": "after saving", "تعديل": "Edit", "تحرير الفترة": "Edit period", "تحرير صنف": "Edit item", "تحرير": "Edit", "حذف الحركات من السجل الزمني": "Delete entries from the timeline", "حذف الحركات": "Delete entries", "نعم، احذف": "Yes, delete", "حذف": "Delete", "عرض": "View", "طباعة الباركود": "Print barcode", "طباعة": "Print", "باركود": "Barcode", "الباركود": "Barcode", "إضافة بالكود": "Add by code", "إضافة محافظة جديدة": "Add new governorate", "إضافة مدينة للمحافظة المختارة": "Add city to selected governorate", "إضافة عملة": "Add currency", "إضافة تكلفة غير مخزونة": "Add non-inventory cost", "إضافة": "Add", "جديد": "New", "جاري": "In progress", "متزن": "Balanced", "بحث (يحتوي على...)": "Search (contains...)", "اضغط للترتيب": "Click to sort", "تصدير Excel": "Export Excel", "مسح الفلاتر": "Clear filters", "اسأل": "Ask", "تطبيق": "Apply", "مسح": "Scan", "تلقائي": "Auto", "— تجاهل —": "— Ignore —", "— اختر حسابًا —": "— Choose an account —", "الكل": "All", "كل الأصناف": "All items", "كل المخازن الفرعية": "All sub-warehouses", "كل الحركات المحاسبية": "All accounting entries", "كل الحركات": "All movements", "كل التقارير": "All reports", "اليوم": "Today", "الأسبوع": "This week", "هذا الشهر": "This month", "الشهر": "Month", "من تاريخ": "From date", "إلى تاريخ": "To date", "التاريخ / الوقت": "Date / Time", "وقت التسجيل": "Recorded at", "التاريخ": "Date", "الرقم": "No.", "رقم المستند": "Document no.", "رقم السند": "Voucher no.", "رقم الفاتورة": "Invoice no.", "كود الأمر": "Order code", "المرجع": "Reference", "البيان": "Description", "بيان البند": "Line description", "بيان السطر": "Line description", "بيان القيد": "Entry description", "بيان السند": "Voucher description", "بيان الفاتورة": "Invoice description", "بيان": "Description", "الطرف": "Party", "الجهة": "Entity", "المبلغ": "Amount", "الإجمالي": "Total", "الرصيد": "Balance", "مدين": "Debit", "دائن": "Credit", "الكمية": "Quantity", "السعر": "Price", "الوحدة": "Unit", "الصنف": "Item", "الأصناف": "Items", "أصناف": "Items", "اللون": "Color", "المقاس": "Size", "الحالة": "Status", "الحساب": "Account", "الحسابات": "Accounts", "حساب": "Account", "العميل": "Customer", "عميل": "Customer", "المورد": "Supplier", "مورد": "Supplier", "الدافع": "Payer", "المستفيد": "Beneficiary", "الصفة": "Role", "النوع": "Type", "التبويب": "Category", "التصنيف": "Classification", "التعامل": "Dealing", "جملة": "Wholesale", "قطاعي": "Retail", "تصنيع": "Manufacturing", "مشتريات": "Purchases", "المبيعات": "Sales", "مبيعات / عام": "Sales / General", "تابع لـ": "Linked to", "تُضاف إلى": "Added to", "مخزن الصنف": "Item warehouse", "الفرق": "Difference", "الربح": "Profit", "التكلفة": "Cost", "الإيراد": "Revenue", "الإيرادات": "Revenue", "المصروفات": "Expenses", "الخصم": "Discount", "الصافي": "Net", "البنود": "Lines", "البند": "Line", "المواد": "Materials", "الخامات": "Raw materials", "الهالك": "Waste", "القيمة": "Value", "للقطعة": "Per piece", "تكلفة القطعة": "Cost per piece", "صورة": "Image", "صورة الموديل": "Model image", "الموديل": "Model", "الرمز": "Code", "الكود": "Code", "كود": "Code", "اسم": "Name", "الاسم": "Name", "الموبايل": "Mobile", "المحافظة": "Governorate", "المدينة": "City", "العنوان": "Address", "التليفون": "Phone", "البطاقة": "ID card", "الصلاحيات": "Permissions", "السندات": "Vouchers", "العملية": "Operation", "العملة": "Currency", "وارد": "Inbound", "صادر": "Outbound", "أول الفترة": "Period start", "آخر الفترة": "Period end", "عدد البنود": "Line count", "الصف": "Row", "الأخطاء": "Errors", "آخر": "Other", "مثال": "Example", "سداد": "Settlement", "وسط": "Center", "بداية السطر": "Start of line", "نعم": "Yes", "مسددة جزئيًا": "Partially paid", "غير مسددة": "Unpaid", "مسددة": "Paid", "المسدد": "Paid", "المتبقي": "Remaining", "حالة المستند": "Document status", "المستند": "Document", "تم التسليم": "Delivered", "بدء التنفيذ": "Start execution", "تسليم للمخزن": "Deliver to warehouse", "له علينا": "We owe him", "عليه لنا": "He owes us", "له عندنا": "We owe the partner", "مستحق للشركة": "Due to the company", "مستحق للطرف": "Due to the partner", "عليه لنا (مستحق للشركة)": "Due to the company", "له عندنا (مستحق للطرف)": "Due to the partner", "عميل ومورد": "Customer & supplier", "الرصيد (مدمج)": "Balance (merged)", "الرصيد المدمج": "Merged balance", "الرصيد الحالي": "Current balance", "الرصيد بعملة الحساب": "Balance in account currency", "الرصيد افتتاحي": "Opening balance", "رصيد افتتاحي بالوحدة": "Opening balance (units)", "رصيد افتتاحي": "Opening balance", "الأصول": "Assets", "الالتزامات": "Liabilities", "حقوق الملكية": "Equity", "الدخل": "Income", "يخصم المصروفات": "Less: Expenses", "صافي الربح (الخسارة)": "Net profit (loss)", "الأرباح المحتجزة": "Retained earnings", "النقد وما في حكمه": "Cash and cash equivalents", "قائمة المركز المالي — كما في": "Statement of Financial Position — as of", "قائمة الدخل — للفترة من": "Income Statement — for the period from", "إلى": "to", "البداية": "the beginning", "قائمة الدخل": "Income Statement", "المركز المالي": "Financial Position", "ميزان المراجعة": "Trial Balance", "دفتر الأستاذ (حساب)": "General Ledger (account)", "تكلفة أوامر الإنتاج": "Production Orders Cost", "كشف حساب عميل / مورد (مدمج)": "Customer / Supplier Statement (merged)", "كشف حساب": "Account Statement", "كشوف الحسابات": "Account Statements", "أرصدة العملاء والموردين": "Customer & Supplier Balances", "الأرباح: تصنيع / مشتريات": "Profit: Manufacturing / Purchases", "تقرير مخصص (Pivot)": "Custom Report (Pivot)", "تقرير تجريبي": "Sample Report", "تقرير": "Report", "مرتجعات البيع": "Sales Returns", "مرتجعات الشراء": "Purchase Returns", "مرتجع": "Return", "سجل حركات المخزون (تفصيلي)": "Stock Movements Log (detailed)", "حركة الأصناف": "Item Movement", "حركات": "Movements", "حركة": "Movement", "تفاصيل الحركة": "Movement details", "الحركات": "Movements", "الحركة": "Movement", "الخزنة": "Cash Box", "بنك": "Bank", "فودافون كاش": "Vodafone Cash", "المخزون": "Inventory", "تحت التصنيع": "Work in Progress", "رأس المال": "Capital", "تكلفة المبيعات": "Cost of Sales", "مصروفات التصنيع لدى الغير": "Outsourced Manufacturing Expenses", "نثريات إنتاج": "Production Sundries", "هالك مخزن": "Inventory Waste", "مصروفات تحويل بنك": "Bank Transfer Fees", "مصروفات فودافون كاش": "Vodafone Cash Fees", "مصروفات شحن": "Shipping Expenses", "دعاية وإعلان": "Advertising", "خصومات المبيعات": "Sales Discounts", "خصومات المشتريات": "Purchase Discounts", "خصم مبيعات (في نهاية الفاتورة)": "Sales discount (at end of invoice)", "خصم مشتريات (في نهاية الفاتورة)": "Purchase discount (at end of invoice)", "خصم مبيعات": "Sales discount", "خصم مشتريات": "Purchase discount", "إيصال صرف نقدية": "Cash payment receipt", "إيصال استلام نقدية": "Cash receipt", "سند قبض": "Receipt Voucher", "سند دفع": "Payment Voucher", "سند القبض": "Receipt Voucher", "سند الدفع": "Payment Voucher", "سندات قبض ودفع": "Receipt & Payment Vouchers", "عنوان مخصص": "Custom title", "دفعة تحت الحساب": "Payment on account", "حساب الطرف": "Party account", "استلمنا من": "Received from", "صُرف إلى": "Paid to", "مقبوض في": "Received in", "مدفوع من": "Paid from", "يمكن أكثر من حساب": "more than one account allowed", "ربط السند بفاتورة محددة": "Link voucher to specific invoices", "سعر الصرف": "Exchange rate", "المعادل بالجنيه (بسعر الصرف المسجّل)": "EGP equivalent (at recorded rate)", "المعادل (ج.م)": "Equivalent (EGP)", "بسعر الصرف المسجّل": "at recorded rate", "عمود — البيان": "Column — Description", "عمود — الخصم": "Column — Discount", "اسم الجهة": "Entity name", "منتج نهائي": "Finished goods", "قماش": "Fabric", "مستلزمات": "Supplies", "متر": "Meter", "كيلو": "Kg", "توب": "Roll", "قطعة": "Piece", "أحمر": "Red", "أبيض": "White", "أسود": "Black", "أزرق": "Blue", "كحلي": "Navy", "جاكيت": "Jacket", "تيشيرت": "T-shirt", "زراير": "Buttons", "تطريز": "Embroidery", "شحن": "Shipping", "قماش جيرسي": "Jersey fabric", "عميل قطاعي (نقدي)": "Retail Customer (Cash)", "محلات الأمل": "Al-Amal Stores", "شركة النسيج الحديثة": "Modern Textile Co.", "قماش اختبار": "Test fabric", "شارع الترعة": "Al-Tora Street", "معروضة": "displayed", "الحقول المعروضة": "Displayed fields", "المخزن الفرعي": "Sub-warehouse", "مخزن فرعي": "Sub-warehouse", "مخازن فرعية": "Sub-warehouses", "المخازن الفرعية داخل المخزن الرئيسي": "Sub-warehouses inside the main warehouse", "النوع (المخزن الفرعي)": "Type (sub-warehouse)", "النوع (المخزن)": "Type (warehouse)", "النوع / الموديل": "Type / Model", "لون / مقاس": "Color / Size", "الكمية المتوفرة": "Available quantity", "الكمية المملوكة": "Owned quantity", "الكمية المخططة": "Planned quantity", "الكمية المستلمة فعليًا": "Actual received quantity", "الكمية المستلمة": "Received quantity", "الكمية الهالكة": "Wasted quantity", "الكمية الافتتاحية": "Opening quantity", "الكمية بوحدة الصنف": "Quantity in item unit", "الكمية من": "Quantity from", "الكمية إلى": "Quantity to", "نسبة التنفيذ": "Execution %", "سعر الشراء من": "Purchase price from", "سعر الشراء إلى": "Purchase price to", "سعر الشراء": "Purchase price", "سعر الجملة": "Wholesale price", "سعر القطاعي": "Retail price", "مقترح جملة": "Suggested wholesale", "مقترح قطاعي": "Suggested retail", "متوسط التكلفة": "Average cost", "إجمالي التكلفة": "Total cost", "إجمالي القطع": "Total pieces", "الإجمالي التقديري": "Estimated total", "الإجمالي (الأسعار مثبّتة)": "Total (prices locked)", "اسم الصنف أو الكود (يحتوي على)": "Item name or code (contains)", "اسم الصنف *": "Item name *", "اسم الصنف": "Item name", "اسم المنشأة": "Establishment name", "اسم الشركة": "Company name", "اسم المستفيد": "Beneficiary name", "اسم الدافع": "Payer name", "اسم العميل": "Customer name", "اسم المورد": "Supplier name", "اسم الحساب": "Account name", "اسم أو كود الحساب": "Account name or code", "اسم البند": "Line name", "اسم البرنامج / النشاط": "Program / business name", "السبب": "Reason", "الصنف / الكود / الباركود": "Item / Code / Barcode", "الاسم / الموبايل / المحافظة / المدينة": "Name / Mobile / Governorate / City", "الباركود أو كود الصنف": "Barcode or item code", "السعر (تلقائي)": "Price (auto)", "قص خاطئ": "Wrong cut", "المبلغ بـ": "Amount in", "إعادة احتساب": "Recalculate", "هالك مخزون": "Inventory waste", "صنف مخزون جديد": "New inventory item", "تفاصيل:": "Details:", "تفاصيل": "Details", "+ مخزن فرعي": "+ Sub-warehouse", "+ إضافة": "+ Add", "+ حساب جديد": "+ New account", "+ عميل جديد": "+ New customer", "+ مورد جديد": "+ New supplier", "+ موظف جديد": "+ New employee", "+ قيد جديد": "+ New entry", "+ سند قبض جديد": "+ New receipt voucher", "+ سند دفع جديد": "+ New payment voucher", "+ أمر إنتاج جديد": "+ New production order", "+ صنف مخزون جديد": "+ New inventory item", "+ حساب نقدي / بنك جديد": "+ New cash / bank account", "+ تكلفة": "+ Cost", "+ فاتورة بيع جديد": "+ New sales invoice", "+ فاتورة شراء جديد": "+ New purchase invoice", "+ إشعار دائن (مرتجع بيع) جديد": "+ New credit note (sales return)", "+ إشعار مدين (مرتجع شراء) جديد": "+ New debit note (purchase return)", "+ إضافة عملة": "+ Add currency", "أمر إنتاج جديد": "New production order", "عميل جديد": "New customer", "مورد جديد": "New supplier", "حساب جديد في شجرة الحسابات": "New account in the chart of accounts", "حساب نقدي / بنك جديد": "New cash / bank account", "مخزن فرعي جديد": "New sub-warehouse", "تعيين موظف": "Hire employee", "رقم التليفون": "Phone number", "العنوان بالتفصيل": "Detailed address", "صورة البطاقة (إجباري)": "ID card photo (required)", "لازم الاسم + رقمين تليفون + صورة البطاقة": "Name + two phone numbers + ID card photo are required", "الكود (إنجليزي/أرقام)": "Code", "الاتصال:": "Connection:", "متصل": "Online", "غير متصل": "Offline", "حالة الاتصال والمزامنة": "Connection and sync status", "وضع التخزين:": "Storage mode:", "محلي على هذا الجهاز فقط (Demo)": "Local on this device only (Demo)", "المزامنة مع الخادم:": "Server sync:", "غير مفعّلة — تحتاج Backend فعلي (Supabase)": "Not enabled — needs a real backend (Supabase)", "تغييرات محلية محفوظة منذ بداية الاستخدام:": "Local changes saved since first use:", "العدد المحلي": "Local count", "تحتاج مزامنة": "Needs sync", "عند ربط Supabase": "When Supabase is connected", "فواتير ومرتجعات": "Invoices & returns", "عملاء وموردون": "Customers & suppliers", "عند الربط: العمل بدون إنترنت يحفظ العمليات في طابور محلي ثم يرفعها تلقائيًا عند عودة الاتصال مع حل التعارضات. هذه الصفحة تعرض المؤشرات وتجربة الاستخدام فقط ولا تنفذ مزامنة فعلية.": "When connected: offline work saves operations in a local queue and uploads them automatically when the connection returns, resolving conflicts. This page shows indicators and the user experience only and does not perform real sync.", "هذه الصفحة بها تغييرات غير محفوظة. هل تريد إغلاقها؟": "This page has unsaved changes. Do you want to close it?", "إغلاق بدون حفظ": "Close without saving", "متابعة التعديل": "Continue editing", "تأكيد الحذف": "Confirm deletion", "التذييل": "Footer", "الترويسة (سطر إضافي)": "Header (extra line)", "العنوان - التليفون - الرقم الضريبي": "Address - Phone - Tax number", "شكرًا لتعاملكم معنا": "Thank you for dealing with us", "حجم الخط (px)": "Font size (px)", "الهوامش (مم)": "Margins (mm)", "محاذاة الترويسة": "Header alignment", "إظهار الشعار": "Show logo", "خط أسفل الترويسة": "Line under header", "لا توجد حقول اختيارية لهذا المستند": "No optional fields for this document", "استعادة الافتراضي": "Restore default", "معاينة قبل الطباعة": "Print preview", "عنوان المستند": "Document title", "قوالب الطباعة": "Print Templates", "بيانات العميل (هاتف وعنوان)": "Customer details (phone & address)", "بيانات المورد (هاتف وعنوان)": "Supplier details (phone & address)", "بيانات العمل التجاري (الاسم + اللوجو)": "Business details (name + logo)", "بيانات الشركة": "Company details", "بيانات العمل التجاري": "Business details", "اللوجو (يظهر على كل المستندات الرسمية)": "Logo (appears on all official documents)", "هامش الربح المقترح": "Suggested profit margin", "على أساس متوسط التكلفة، ويُستخدم لاقتراح سعر البيع.": "Based on average cost; used to suggest the selling price.", "نسبة الجملة %": "Wholesale %", "نسبة القطاعي %": "Retail %", "اقتراح السعر": "Suggest price", "تخصيص التبويبات": "Customize tabs", "الموظفون والصلاحيات": "Employees & permissions", "استيراد من Excel": "Import from Excel", "الوضع الليلي / النهاري": "Dark / Light mode", "اللغة: عربي / English": "Language: Arabic / English", "الوضع الليلي": "Dark Mode", "الوضع النهاري": "Light Mode", "طباعة باركود": "Print Barcode", "عدد النسخ لكل ملصق": "Copies per label", "مقاس الملصق (إعداد الطابعة)": "Label size (printer setup)", "مم": "mm", "مشاركة ملف PDF": "Share PDF file", "مشاركة الملف": "Share file", "إرسال الفاتورة إلى واتساب العميل": "Send the invoice to the customer's WhatsApp", "(يعمل فعليًا على الموبايل): يُنشئ ملف PDF حقيقي ويفتح قائمة مشاركة الجهاز لتختار واتساب والعميل، فيُرسل الملف نفسه.": "(works on mobile): creates a real PDF file and opens the device share sheet so you choose WhatsApp and the customer; the file itself is sent.", "الإرسال المباشر من البرنامج إلى رقم العميل دون خطوات يدوية": "Direct sending from the program to the customer's number without manual steps", "غير متاح في الـ Demo ويحتاج: حساب WhatsApp Business Platform (Cloud API) موثّق، ورقم هاتف مفعّل، ورمز وصول، وقوالب رسائل معتمدة من Meta، ودالة خادم (Supabase Edge Function) ترفع ملف الـ PDF وترسله كرسالة مستند. سيُنفَّذ في مرحلة Supabase.": "is not available in the Demo and needs: a verified WhatsApp Business Platform (Cloud API) account, an active phone number, an access token, Meta-approved message templates, and a server function (Supabase Edge Function) that uploads the PDF and sends it as a document message. It will be implemented in the Supabase phase.", "استيراد بيانات من Excel / CSV": "Import data from Excel / CSV", "نوع البيانات": "Data type", "الملف (xlsx / xls / csv) — الصف الأول عناوين الأعمدة": "File (xlsx / xls / csv) — first row is column headers", "1) تحديد الأعمدة": "1) Map columns", "— الملف:": "— File:", "2) معاينة والتحقق": "2) Preview and validate", "3) نتيجة التحقق:": "3) Validation result:", "4) تأكيد الاستيراد": "4) Confirm import", "مكرر (سيُتخطى)": "Duplicate (will be skipped)", "موجود بالفعل": "Already exists", "مكرر داخل الملف": "Duplicate in file", "خطأ": "Error", "مكرر": "Duplicate", "أخطاء": "Errors", "صف": "rows", "الكود / الباركود": "Code / Barcode", "الصفة (عميل / مورد / كلاهما)": "Role (customer / supplier / both)", "التعامل (جملة / قطاعي)": "Dealing (wholesale / retail)", "طريقة الاستخدام:": "How to use:", "1) اختر المصدر (بيع/شراء/مرتجع) 2) اختر القياس 3) اختر ما يظهر في الصفوف (وفي الأعمدة اختياريًا) 4) اضغط أي رقم لعرض الفواتير والبنود المكوّنة له. الفلاتر أعلاه (التاريخ / النوع) تنطبق على الجدول.": "1) Choose the source (sale/purchase/return) 2) Choose the measure 3) Choose what appears in rows (and optionally columns) 4) Click any number to see the invoices and lines behind it. The filters above (date / type) apply to the table.", "صفوف:": "Rows:", "أعمدة:": "Columns:", "بدون": "None", "نوع المنتجات": "Product type", "مشتريات (بضاعة من بره)": "Purchases (bought-in goods)", "اضغط على اسم الصنف لعرض ألوانه ومقاساته وباركوداته وحركة كل منها.": "Click an item name to see its colors, sizes, barcodes and the movement of each.", "اضغط على اللون أو المقاس لعرض حركاته منفصلة.": "Click a color or size to see its movements separately.", "الإجمالي (متر)": "Total (Meter)", "بدون لون/مقاس": "No color/size", "(يُنشأ عند أول حركة)": "(created on first movement)", "لا توجد حركات": "No movements", "لا توجد سندات": "No vouchers", "لا توجد مستندات": "No documents", "لا توجد أوامر": "No orders", "لا يوجد موظفون": "No employees", "لا توجد فواتير مستحقة لهذا الطرف": "No outstanding invoices for this party", "أضف أصنافًا أو بنودًا": "Add items or lines", "المخطط والمستلم": "Planned & received", "التكلفة الحالية للأمر:": "Current order cost:", "(تتوزع على الكمية المستلمة)": "(distributed over the received quantity)", "تأكيد الاستلام وطباعة الباركود": "Confirm receipt and print barcode", "تأكيد تسليم أمر": "Confirm delivery of order", "للمخزن ومطابقة الكميات": "to the warehouse and reconcile quantities", "لو الصنف غير موجود في المخزن الفرعي المختار هيتضاف تلقائيًا بالكميات المستلمة.": "If the item does not exist in the selected sub-warehouse it will be added automatically with the received quantities.", "الإجمالي — تكلفة القطعة": "Total — cost per piece", "تكاليف غير مخزونة": "Non-inventory costs", "هالك محمّل على الأمر": "Waste charged to the order", "تحميل الهالك على": "Charge waste to", "حساب هالك مخزن (مصروف)": "Inventory waste account (expense)", "(يُضاف لتكلفته)": "(added to its cost)", "مخططة": "planned", "مستلمة": "received", "اللون \\ المقاس": "Color \\ Size", "فاتورة مواد التصنيع": "Manufacturing materials bill", "الصنف منتهي الصنع + المخزن الفرعي للاستلام": "Finished item + receiving sub-warehouse", "الألوان والمقاسات وعدد القطع": "Colors, sizes and piece counts", "اضغط «تطبيق» ليتوزع العدد على كل لون ومقاس": "press «Apply» to distribute the count over every color and size", "كود تلقائي": "Auto code", "كود يدوي": "Manual code", "⚠️ الأمر مبدوء/مسلّم: الحفظ هيعكس صرف الخامات والتسليم ويرجّع الأمر لحالة «جديد».": "⚠️ The order is started/delivered: saving will reverse the material issue and delivery and return the order to «New».", "إضافة تكلفة غير مخزونة (تطريز / شحن / مصروفات تصنيع ...)": "Add non-inventory cost (embroidery / shipping / manufacturing expenses ...)", "عدد القطع لكل خلية": "Pieces per cell", "الصنف (اكتب اسم جديد لإضافته للمخزن تلقائيًا)": "Item (type a new name to add it to the warehouse automatically)", "بند حر (خدمة / مصروف) — بدون باركود": "Free line (service / expense) — no barcode", "(اكتب اسم جديد لإضافته للمخزن تلقائيًا)": "(type a new name to add it to the warehouse automatically)", "مرتجع من الفاتورة": "Return from invoice", "اكتب الكميات المرتجعة فقط، وسيب الباقي فاضي": "Enter returned quantities only and leave the rest blank", "اسم الصنف (جديد أو موجود)": "Item name (new or existing)", "— تعديل": "— Edit", "المستلمة فعليًا": "actually received", "اقتراح السعر (قطاعي": "Suggest price (retail", "/ جملة": "/ wholesale", "حفظ التسجيل": "Save", "الوحدة: متر / كيلو / قطعة": "Unit: Meter / Kg / Piece", "الألوان: أحمر، أسود، أبيض": "Colors: Red, Black, White", "المقاسات: S, M, L, XL": "Sizes: S, M, L, XL", "مثال: بنك مصر / إنستاباي": "Example: Banque Misr / InstaPay", "عملة أخرى": "Other currency", "مثال: جاكيت Tommy": "Example: Tommy jacket", "اكتب سؤالك هنا...": "Type your question here...", "اسأل عن أي رقم أو حركة: «كام رصيد محلات الأمل؟» — «إيه أكتر صنف مبيعًا؟» — «تكلفة القطعة في أمر PO-0001؟»": "Ask about any number or movement: «What is Al-Amal Stores' balance?» — «What is the best-selling item?» — «What is the cost per piece in order PO-0001?»", "القاعدة الموحدة: الرصيد الموجب = له علينا (يظهر عاديًا)، والسالب بالأحمر = عليه لنا.": "Unified rule: a positive balance = we owe him (shown normally); a negative balance in red = he owes us.", "(عميل / مورد مدمج)": "(merged customer / supplier)", "(عميل / مورد)": "(customer / supplier)", "الرصيد:": "Balance:", "الحسابات:": "Accounts:", "الحسابات ": "Accounts ", "⚠️ لازم يتساووا": "⚠️ must be equal", "إجمالي ما سيُسدَّد من الفواتير:": "Total to be settled from invoices:", "إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)": "Total per currency (different currencies are never added together)", "مبلغ يُوزَّع تلقائيًا على الأقدم": "Amount to auto-distribute over the oldest", "توزيع تلقائي": "Auto distribute", "المبلغ المحصّل": "Amount collected", "المبلغ المدفوع": "Amount paid", "المسدد سابقًا": "Previously paid", "الفواتير المسددة": "Settled invoices", "الفاتورة": "Invoice", "اختر عميلًا أو موردًا لربط السند بفواتيره": "Choose a customer or supplier to link the voucher to their invoices", "تفاصيل ": "Details ", "النوع:": "Type:", "الموديل:": "Model:", "اللون:": "Color:", "المقاس:": "Size:", "الوحدة:": "Unit:", "الباركود:": "Barcode:", "السعر:": "Price:", "سعر الشراء:": "Purchase price:", "متوسط التكلفة:": "Average cost:", "الرصيد الحالي:": "Current balance:", "الخصم:": "Discount:", "الإجمالي:": "Total:", "الحقول": "Fields", "الصنف:": "Item:", "الاسم:": "Name:", "البيان:": "Description:", "الكمية:": "Quantity:", "المبلغ:": "Amount:", "الكود:": "Code:", "الرمز:": "Code:", "اللون: أحمر": "Color: Red", "المقاس: M": "Size: M", "سعر الشراء: 90": "Purchase price: 90", "سعر القطاعي: 250": "Retail price: 250", "سعر الجملة: 190": "Wholesale price: 190", "رصيد افتتاحي بالوحدة: 100": "Opening balance (units): 100", "مخزن فرعي جديد: إكسسوارات": "New sub-warehouse: Accessories", "اسم الحساب: مصروفات صيانة": "Account name: Maintenance expenses", "الموبايل: 01012345678": "Mobile: 01012345678", "رقم التليفون 1: 01012345678": "Phone 1: 01012345678", "رقم التليفون 2": "Phone 2", "الاسم: أحمد محمد": "Name: Ahmed Mohamed", "الاسم: محلات الأمل": "Name: Al-Amal Stores", "الباركود أو كود الصنف: TS001": "Barcode or item code: TS001", "اسم الصنف (جديد أو موجود): جاكيت وتربروف": "Item name (new or existing): Waterproof jacket", "اسم الصنف: قماش جيرسي": "Item name: Jersey fabric", "اسم البند: شحن": "Line name: Shipping", "البيان: تطريز شعار": "Description: Logo embroidery", "البيان: شحن للمصبغة": "Description: Shipping to dye house", "السبب: قص خاطئ": "Reason: Wrong cut", "الكمية الهالكة: 5": "Wasted quantity: 5", "الكمية: 10": "Quantity: 10", "الكمية: 1": "Quantity: 1", "الكمية بوحدة الصنف: 463": "Quantity in item unit: 463", "عدد القطع لكل خلية: 10": "Pieces per cell: 10", "الموديل: Tommy 2026": "Model: Tommy 2026", "الرمز: FB001": "Code: FB001", "الكود: PO-0010": "Code: PO-0010", "الكود: 5700": "Code: 5700", "بيان القيد: تسوية مخزون": "Entry description: Inventory adjustment", "بيان السند: دفعة تحت الحساب": "Voucher description: Payment on account", "ملاحظات على الفاتورة": "Invoice notes", "إكسسوارات": "Accessories", "تسوية مخزون": "Inventory adjustment", "الألوان": "Colors", "القاهرة": "Cairo", "الجيزة": "Giza", "الإسكندرية": "Alexandria", "الدقهلية": "Dakahlia", "الشرقية": "Sharqia", "القليوبية": "Qalyubia", "الغربية": "Gharbia", "المنوفية": "Monufia", "البحيرة": "Beheira", "كفر الشيخ": "Kafr El Sheikh", "دمياط": "Damietta", "بورسعيد": "Port Said", "الإسماعيلية": "Ismailia", "السويس": "Suez", "الفيوم": "Faiyum", "بني سويف": "Beni Suef", "المنيا": "Minya", "أسيوط": "Asyut", "سوهاج": "Sohag", "قنا": "Qena", "الأقصر": "Luxor", "أسوان": "Aswan", "البحر الأحمر": "Red Sea", "الوادي الجديد": "New Valley", "مطروح": "Matrouh", "شمال سيناء": "North Sinai", "جنوب سيناء": "South Sinai", "شبرا": "Shubra", "المحلة الكبرى": "El Mahalla El Kubra", "صفوف: الطرف": "Rows: Party", "الشهر": "Month", "ج.م": "EGP", "،": ",", "المبيعات / عام": "Sales / General", "الفواتير والمرتجعات": "Invoices & returns", "شارع / عمارة / دور": "Street / Building / Floor", "حساب نقدية / بنك (يظهر في السندات)": "Cash / bank account (appears in vouchers)", "التصدير غير متاح في هذا العرض": "Export is not available in this view", "تم التصدير (يفتح في Excel)": "Exported (opens in Excel)", "تم إلغاء التصدير": "Export cancelled", "تم الحذف": "Deleted", "أضف أصنافًا أو بنودًا للفاتورة": "Add items or lines to the invoice", "تم حفظ": "Saved", "تمت إعادة احتساب الأصناف (لا تتأثر الفواتير المنتهية)": "Items recalculated (closed invoices are not affected)", "اكتب اسم الحساب": "Enter the account name", "يوجد حساب بنفس الاسم": "An account with the same name exists", "تم حفظ الحساب": "Account saved", "اكتب الاسم": "Enter the name", "يوجد عميل / مورد بنفس الاسم أو الموبايل": "A customer / supplier with the same name or mobile exists", "تم حفظ البيانات": "Data saved", "المبلغ لا يزيد عن المتبقي": "Amount cannot exceed the remaining balance", "اكتب سعر الصرف للعملة": "Enter the exchange rate for currency", "حدد المبالغ على الفواتير المراد سدادها": "Enter the amounts for the invoices to be settled", "مبلغ السداد أكبر من المتبقي في إحدى الفواتير": "Settlement amount exceeds the remaining balance of an invoice", "تم حفظ السند": "Voucher saved", "اكتب الصنف وحدد كميات الألوان والمقاسات": "Enter the item and set the color and size quantities", "والكود": "and the code", "تم حفظ أمر الإنتاج": "Production order saved", "اكتب الكميات المستلمة": "Enter the received quantities", "تم تسليم الأمر": "Order delivered", "للمخزن": "to the warehouse", "تم حفظ قالب": "Template saved", "تمت استعادة القالب الافتراضي": "Default template restored", "جارٍ إنشاء": "Creating", "حفظ الملفات غير متاح في هذا العرض": "Saving files is not available in this view", "تم حفظ ملف": "File saved", "تم إلغاء الحفظ": "Save cancelled", "تعذر إنشاء": "Could not create", "يحتاج اتصالًا بالإنترنت لتحميل مكتبة الرسم)": "requires an internet connection to load the rendering library)", "تمت المشاركة": "Shared", "هذا المتصفح لا يدعم مشاركة الملفات — احفظ": "This browser does not support file sharing — save", "ثم أرسله من واتساب": "then send it from WhatsApp", "تم إلغاء المشاركة": "Sharing cancelled", "تعذرت المشاركة في هذا المتصفح": "Sharing failed in this browser", "الملف فارغ أو بدون صفوف بيانات": "The file is empty or has no data rows", "تعذر قراءة الملف (ملفات": "Could not read the file (", "تحتاج اتصالًا بالإنترنت لتحميل مكتبة القراءة)": "files need an internet connection to load the reader library)", "لا توجد صفوف صالحة للاستيراد": "No valid rows to import", "تم استيراد": "Imported", "تم حفظ بيانات العمل التجاري": "Business details saved", "تم حفظ نسب الربح": "Profit margins saved", "اختر الصنف أولًا": "Choose the item first", "الكود غير موجود": "Code not found", "تمت إضافة": "Added", "المتصفح لا يدعم مسح الباركود بالكاميرا — اكتب الكود": "This browser does not support camera barcode scanning — type the code", "تعذر فتح الكاميرا (الصلاحية غير متاحة)": "Could not open the camera (permission unavailable)", "مجموع الحسابات لازم يساوي مجموع البنود": "The accounts total must equal the lines total", "جارٍ التفكير...": "Thinking...", "المساعد غير متاح في هذا العرض.": "The assistant is not available in this view.", "تعذر الحصول على إجابة": "Could not get an answer", "تم حفظ التسليم": "Delivery saved", "جارٍ إنشاء PDF...": "Creating PDF...", "حفظ الملفات": "Saving files", "تم التصدير": "Exported", "غير متاح": "Not available", "هذا العرض": "this view", "اكتب سؤالك": "Type your question", "من البداية إلى": "From the beginning to", "فاتورة مواد التصنيع — قماش": "Manufacturing materials bill — Fabric", "فاتورة مواد التصنيع — مستلزمات": "Manufacturing materials bill — Supplies", "مدين (ج.م)": "Debit (EGP)", "دائن (ج.م)": "Credit (EGP)", "صفوف: اليوم": "Rows: Day", "أعمدة: اليوم": "Columns: Day","أيقونات فقط":"Icons only","عرض القائمة":"Show full menu","تذكرني على هذا المتصفح":"Remember me on this browser","اسم المستخدم أو البريد الإلكتروني":"Username or email","تصدير نسخة Excel كاملة":"Export full Excel backup","نسخة كاملة لكل بيانات الشركة والشاشات":"Full backup of all company data and screens","تأكيد استعادة نسخة الشركة":"Confirm company restore","تم تصدير نسخة الشركة الكاملة بكل القوائم والشاشات":"Full company backup exported with all lists and screens","بيانات قانونية واتصالية تظهر في المستندات والتقارير الرسمية. لا يلزم إدخال اسم أو شعار هنا.":"Legal and contact details shown on official documents and reports. No company name or logo is required here.","رقم السجل التجاري":"Commercial registration number","رقم البطاقة الضريبية":"Tax card number","رقم التسجيل الضريبي / القيمة المضافة":"VAT registration number","الشكل القانوني":"Legal form","منشأة فردية / شركة ...":"Sole proprietorship / Company ...","النشاط التجاري":"Business activity","تصنيع وتجارة الملابس":"Garment manufacturing and trading","رقم الهاتف":"Phone number","رقم التواصل":"Contact number","البريد الإلكتروني":"Email address","الموقع الإلكتروني":"Website","العنوان التفصيلي":"Full address","العنوان المسجل":"Registered address","ملاحظات وبيانات إضافية":"Additional notes and details","بيانات إضافية":"Additional details","حفظ البيانات":"Save details","المحافظة / المدينة":"Governorate / City","نوع التعامل":"Customer type","كشف الحساب":"Account statement","تعديل البيانات":"Edit details","آخر المستندات":"Recent documents","لا توجد مستندات مسجلة":"No documents recorded","حالة الاتصال":"Connection status","المزامنة":"Sync","القوائم المالية — تحديد الفترة":"Financial statements — select period","أرصدة الخزائن والبنوك":"Cash and bank balances","أعمار مديونية العملاء":"Customer receivables aging","أعمار مديونية الموردين":"Supplier payables aging","تقييم المخزون":"Inventory valuation","مبيعات حسب العميل":"Sales by customer","مبيعات حسب الصنف":"Sales by item","مشتريات حسب المورد":"Purchases by supplier","المصروفات حسب الحساب":"Expenses by account","مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.":"Company data assistant: ask about balances, sales, purchases, inventory and production. Calculations use current company data without sending it to an external service.","إجمالي المبيعات":"Total sales","إجمالي المشتريات":"Total purchases","أكثر صنف مبيعًا":"Best-selling item","عدد العملاء":"Number of customers","قيمة المخزون":"Inventory value","الخزينة / البنك":"Cash / Bank","عدد الحركات":"Transaction count","آخر حركة":"Last transaction","أيام التأخير":"Days overdue","أيام الاستحقاق":"Days outstanding","الشريحة":"Aging bucket","المخزن":"Warehouse","عدد الفواتير":"Invoice count","متوسط الفاتورة":"Average invoice","آخر بيع":"Last sale","الكمية المباعة":"Quantity sold","حساب المصروف":"Expense account","إجمالي المصروف":"Total expenses","تحديد الفترة":"Select period"};
Object.assign(EN,{"مراجعة الحركات التاريخية غير المرتبطة بطرف":"Review historical transactions without a linked party","هذه الحركات لا تدخل في أرصدة العملاء أو الموردين حتى ربطها بالطرف الصحيح. راجع بياناتها قبل التعديل؛ لم يتم ربطها تلقائياً.":"These transactions are excluded from customer or supplier balances until linked to the correct party. Review their details before editing; no automatic linking was performed.","الطرف المسجل":"Recorded party","إجمالي الحركات غير المرتبطة":"Total unlinked transactions","فتح لربط الطرف":"Open to link party","الإجراء":"Action"});

// Layout ordering in Settings: move a block up/down, or show/hide it.
document.addEventListener('click',function(e){
 const move=e.target.closest('[data-layout-move]');
 if(!move)return;
 e.preventDefault();
 const scope=move.dataset.layoutScope||move.dataset.layoutMove,key=move.dataset.layoutKey,dir=Number(move.dataset.layoutDir);
 if(scope==='section'&&window.factorySummaryLayout)window.factorySummaryLayout.moveSection(key,dir);
 else if(scope==='metric'&&window.factorySummaryLayout)window.factorySummaryLayout.moveMetric(key,dir);
 else if(scope==='summary'&&window.factorySummaryLayout)window.factorySummaryLayout.move(key,dir);
 else if(scope==='dashkpi'&&window.factoryDashLayout)window.factoryDashLayout.moveKpi(key,dir);
 else if(scope==='dashboard'&&window.factoryDashLayout){
  const order=window.factoryDashLayout.order(),index=order.indexOf(key),next=index+dir;
  if(index>=0&&next>=0&&next<order.length){order.splice(next,0,order.splice(index,1)[0]);window.factoryDashLayout.setOrder(order);}
 }
 layoutForm();
 if(typeof render==='function')render();
});

/* Drag-and-drop reordering, alongside the arrows.
   HTML5 drag events only fire for a mouse, so touch is handled with Pointer
   Events and a small hit test: the row under the finger decides the target,
   the list is re-read on every move so the arrows and the drag always agree
   about the current order, and the drop is committed once on release rather
   than saving on every pixel of movement. */
(function(){
 /* One place that knows how to read and write the order for each scope, so a
    drop, an arrow press and a reset can never drift apart. */
 const SCOPE_ORDER={
  section:{get:()=>window.factorySummaryLayout.sections(),set:k=>window.factorySummaryLayout.setSections(k)},
  metric:{get:()=>window.factorySummaryLayout.metrics(),set:k=>window.factorySummaryLayout.setMetricOrder(k)},
  summary:{get:()=>window.factorySummaryLayout.order(),set:k=>window.factorySummaryLayout.setOrder(k)},
  dashboard:{get:()=>window.factoryDashLayout.order(),set:k=>window.factoryDashLayout.setOrder(k)},
  dashkpi:{get:()=>window.factoryDashLayout.kpis(),set:k=>window.factoryDashLayout.setKpiOrder(k)},
 };
 const listOf=row=>row&&row.parentElement&&row.parentElement.classList.contains('factory-layout-list')?row.parentElement:null;
 const rowsOf=list=>[...list.querySelectorAll(':scope > .factory-layout-row')];
 const clearMarks=()=>{
  document.querySelectorAll('.factory-layout-row.is-dragging,.factory-layout-row.is-drop-target')
   .forEach(el=>el.classList.remove('is-dragging','is-drop-target'));
 };
 function commit(scope,draggedKey,targetKey,after){
  const api=SCOPE_ORDER[scope];
  if(!api)return false;
  const order=api.get().slice();
  const from=order.indexOf(draggedKey);
  if(from<0||targetKey===draggedKey)return false;
  order.splice(from,1);
  let to=order.indexOf(targetKey);
  if(to<0)return false;
  if(after)to+=1;
  order.splice(to,0,draggedKey);
  api.set(order);
  layoutForm();
  if(typeof render==='function')render();
  return true;
 }
 function dropOn(draggedRow,list,clientY){
  const scope=draggedRow.dataset.layoutScope,key=draggedRow.dataset.layoutKey;
  const siblings=rowsOf(list).filter(r=>r!==draggedRow);
  if(!siblings.length)return false;
  /* Pick the nearest row centre. Comparing distances rather than "is the
     pointer past the midpoint" keeps the choice stable in a short, scrolled
     list where a row may be entirely above or below the finger. */
  let best=siblings[0],bestDist=Infinity;
  for(const r of siblings){
   const b=r.getBoundingClientRect();
   const d=Math.abs(clientY-(b.top+b.height/2));
   if(d<bestDist){bestDist=d;best=r;}
  }
  const b=best.getBoundingClientRect();
  return commit(scope,key,best.dataset.layoutKey,clientY>(b.top+b.height/2));
 }

 /* ---- mouse: native HTML5 drag ---- */
 let dragRow=null;
 document.addEventListener('dragstart',e=>{
  const row=e.target.closest('.factory-layout-row');
  if(!row||!listOf(row))return;
  dragRow=row;
  row.classList.add('is-dragging');
  try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.layoutKey||'');}catch(_){}
 });
 document.addEventListener('dragover',e=>{
  if(!dragRow)return;
  const list=listOf(dragRow);
  if(!list)return;
  const over=e.target.closest('.factory-layout-row');
  if(over&&over!==dragRow&&over.parentElement===list){e.preventDefault();e.dataTransfer.dropEffect='move';}
 });
 document.addEventListener('drop',e=>{
  if(!dragRow)return;
  const list=listOf(dragRow);
  if(!list)return;
  e.preventDefault();
  dropOn(dragRow,list,e.clientY);
  dragRow=null;
  clearMarks();
 });
 document.addEventListener('dragend',()=>{dragRow=null;clearMarks();});

 /* ---- touch and pen: pointer events ---- */
 let pRow=null,pList=null,pMoved=false,pStartY=0,pId=null;
 document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse')return;
  const row=e.target.closest('.factory-layout-row');
  if(!row)return;
  const list=listOf(row);
  if(!list)return;
  /* The grip is the handle; the rest of the row stays tappable so the
     show/hide switch and the arrows keep working with one thumb. */
  if(!e.target.closest('.factory-layout-grip'))return;
  pRow=row;pList=list;pMoved=false;pStartY=e.clientY;pId=e.pointerId;
  row.classList.add('is-dragging');
 });
 document.addEventListener('pointermove',e=>{
  if(!pRow||e.pointerId!==pId)return;
  if(!pMoved&&Math.abs(e.clientY-pStartY)<6)return;
  pMoved=true;
  e.preventDefault();
  const target=document.elementFromPoint(e.clientX,e.clientY);
  const over=target&&target.closest('.factory-layout-row');
  document.querySelectorAll('.factory-layout-row.is-drop-target').forEach(el=>{
   if(el!==over)el.classList.remove('is-drop-target');
  });
  if(over&&over!==pRow&&over.parentElement===pList)over.classList.add('is-drop-target');
 },{passive:false});
 function endPointer(e){
  if(!pRow||(e&&e.pointerId!==pId))return;
  const moved=pMoved,row=pRow,list=pList;
  pRow=null;pList=null;pMoved=false;pId=null;
  clearMarks();
  if(!moved)return;
  dropOn(row,list,e.clientY);
 }
 document.addEventListener('pointerup',endPointer);
 document.addEventListener('pointercancel',endPointer);
})();

document.addEventListener('change',function(e){
 const place=e.target.closest('[data-layout-place]');
 if(place){if(window.factorySummaryLayout)window.factorySummaryLayout.setPlace(place.dataset.layoutKey,place.value);if(typeof render==='function')render();return;}
 const visible=e.target.closest('[data-layout-visible]');
 if(visible){
  const scope=visible.dataset.layoutVisible;
  if(scope==='section'&&window.factorySummaryLayout)window.factorySummaryLayout.setSectionVisible(visible.dataset.layoutKey,visible.checked);
  else if(scope==='metric'&&window.factorySummaryLayout)window.factorySummaryLayout.setMetricVisible(visible.dataset.layoutKey,visible.checked);
  else if(scope==='dashkpi'&&window.factoryDashLayout)window.factoryDashLayout.setKpiVisible(visible.dataset.layoutKey,visible.checked);
  else if(window.factoryDashLayout)window.factoryDashLayout.setVisible(visible.dataset.layoutKey,visible.checked);
  if(typeof render==='function')render();
 }
});
document.addEventListener('click', function(e){ if(e.target.closest('#sb a')) closeSB(); });


// ===== Mobile UX - Final Version =====
let lastNavClick = {time:0, target:''};
function handleNavClick(e,sid){if(e&&e.button===1){e.preventDefault();go(sid,0,true);return;}if(e)e.preventDefault();go(sid);}
function isMobile(){ return window.innerWidth <= 860 || !!document.body?.classList.contains('factory-preview-viewport'); }
let deferredPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;if(CUR&&CUR.sid=='set')render()});
window.addEventListener('appinstalled',()=>{deferredPrompt=null;toast('تم تثبيت التطبيق على الجهاز');if(CUR&&CUR.sid=='set')render()});
/* iOS Safari never fires beforeinstallprompt, so installation there is a manual
   Share > Add to Home Screen. Detect it to offer the steps instead of hiding
   the option entirely. */
function isIosSafari(){return /iphone|ipad|ipod/i.test(navigator.userAgent||'')&&!/crios|fxios|edgios/i.test(navigator.userAgent||'')}
function canInstall(){return !!deferredPrompt||(isIosSafari()&&!isStandalone())}
async function promptInstall(){
 if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;if(CUR&&CUR.sid=='set')render();return}
 if(isIosSafari()&&!isStandalone()){
  sh('<h3>تثبيت التطبيق على الآيفون</h3><div class="card"><ol><li>اضغط زر المشاركة في سفاري (المربع اللي فيه سهم لفوق).</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>اضغط «إضافة».</li></ol><p class="mu">بعد كده هيفتح زي أي تطبيق من الشاشة الرئيسية بدون شريط العنوان.</p></div><div class="row">'+bk+'</div>');
 }
}
function isStandalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone}
function closeSB(){ try{ const sb=$g('#sb'); if(sb){ sb.classList.remove('open');sb.inert=isMobile();sb.setAttribute('aria-hidden',String(isMobile())); } const ov=$g('#sb-overlay'); if(ov) ov.style.display='none'; const edge=$g('#sb-swipe-edge');if(edge)edge.style.pointerEvents=isMobile()?'auto':'none';document.body.style.overflow=''; const button=$g('#bg');button?.setAttribute('aria-expanded','false');if(isMobile())button?.focus({preventScroll:true}); }catch(e){} }
function openSB(){ try{ const sb=$g('#sb'); sb.classList.add('open');sb.inert=false;sb.setAttribute('aria-hidden','false'); const ov=$g('#sb-overlay'); if(ov) ov.style.display='block'; const edge=$g('#sb-swipe-edge');if(edge)edge.style.pointerEvents='none';const button=$g('#bg');button?.setAttribute('aria-expanded','true');if(isMobile()){document.body.style.overflow='hidden';requestAnimationFrame(()=>sb.querySelector('a[href]')?.focus({preventScroll:true}));} }catch(e){} }

/* Edge swipe opens the sidebar on phones. The drawer is anchored to the inline
   start edge, so the gesture starts there: right edge in RTL, left in LTR. */
(function installSidebarSwipe(){
 const TRIGGER=40,MAX_OFF_AXIS=70;let startX=0,startY=0,tracking=false,fromEdge=false,pointerId=null;
 const dir=()=>document.documentElement.getAttribute('dir')==='ltr'?'ltr':'rtl';
 const edge=document.createElement('div');edge.id='sb-swipe-edge';edge.setAttribute('aria-hidden','true');document.body.appendChild(edge);
 const resetPointer=()=>{tracking=false;try{if(pointerId!==null&&edge.hasPointerCapture?.(pointerId))edge.releasePointerCapture(pointerId)}catch(_){}pointerId=null;};
 edge.addEventListener('pointerdown',e=>{if(!isMobile()||e.pointerType!=='touch')return;const sb=$g('#sb');if(sb?.classList.contains('open'))return;startX=e.clientX;startY=e.clientY;tracking=true;pointerId=e.pointerId;try{edge.setPointerCapture(e.pointerId)}catch(_){}});
 edge.addEventListener('pointermove',e=>{if(!tracking||!isMobile())return;const dx=e.clientX-startX,dy=Math.abs(e.clientY-startY);if(dy>MAX_OFF_AXIS){resetPointer();return;}const inward=dir()==='rtl'?dx<=-TRIGGER:dx>=TRIGGER;if(inward){resetPointer();openSB();}});
 edge.addEventListener('pointerup',resetPointer);edge.addEventListener('pointercancel',resetPointer);
 // Fallback for older embedded WebViews.
 document.addEventListener('touchstart',e=>{if(!isMobile()||e.touches.length!==1)return;const sb=$g('#sb');if(sb?.classList.contains('open'))return;const t=e.touches[0];startX=t.clientX;startY=t.clientY;const rect=document.body.classList.contains('factory-preview-viewport')?document.body.getBoundingClientRect():{left:0,right:window.innerWidth};fromEdge=dir()==='rtl'?t.clientX>=rect.right-36&&t.clientX<=rect.right:t.clientX<=rect.left+36&&t.clientX>=rect.left;tracking=true;},{passive:true});
 document.addEventListener('touchmove',e=>{if(!tracking||!fromEdge||e.touches.length!==1)return;const t=e.touches[0],dx=t.clientX-startX,dy=Math.abs(t.clientY-startY);if(dy>MAX_OFF_AXIS){tracking=false;return;}const inward=dir()==='rtl'?dx<=-TRIGGER:dx>=TRIGGER;if(inward){tracking=false;openSB();}},{passive:true});
 document.addEventListener('touchend',()=>{tracking=false;fromEdge=false;},{passive:true});
})();;

document.addEventListener("keydown",function(e){if(e.key==="Escape"&&isMobile()&&$g("#sb")?.classList.contains("open"))closeSB();});
window.addEventListener("resize",function(){const sb=$g("#sb");if(!sb)return;if(!isMobile()){sb.inert=false;sb.setAttribute("aria-hidden","false");}else if(!sb.classList.contains("open")){sb.inert=true;sb.setAttribute("aria-hidden","true");}applySidebarVisibility();});
document.addEventListener('DOMContentLoaded', function(){
  // Keep the closed mobile drawer out of the keyboard and screen-reader order.
  const initialSidebar=$g('#sb');
  if(initialSidebar&&isMobile()){initialSidebar.inert=true;initialSidebar.setAttribute('aria-hidden','true');}
  const menuButton=$g('#bg');
  if(menuButton){menuButton.setAttribute('aria-label','فتح القائمة');menuButton.setAttribute('aria-expanded','false');}
  // Create overlay
  let overlay = document.getElementById('sb-overlay');
  if(!overlay){
    overlay = document.createElement('div');
    overlay.id='sb-overlay';
    overlay.style.cssText='display:none;position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:29;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);';
    overlay.onclick=closeSB;
    document.body.appendChild(overlay);
  }
  /* The edge-swipe strip is 30px wide and sits on the inline start edge, which
     on a phone is exactly where the menu button lives. It swallowed the first
     tap, so opening the drawer took two presses. Keep the strip below the
     button and let the button win any overlap. */
  const swipeEdge = $g('#sb-swipe-edge');
  if (swipeEdge) swipeEdge.style.zIndex = '1';
  const bgBtn = $g('#bg');
  if (bgBtn) {
    bgBtn.style.position = 'relative';
    bgBtn.style.zIndex = '2';
    bgBtn.style.pointerEvents = 'auto';
    /* One press opens the drawer. A second press on an already-open drawer
       collapses it to icons only, which is what the toggle is for. */
    bgBtn.onclick = function (e) {
      e.stopPropagation();
      if(!isMobile()){toggleSidebarVisibility();return;}
      const sb = $g('#sb');
      if (!sb) return;
      if (!sb.classList.contains('open')) { openSB(); return; }
      if (!sb.classList.contains('icons-only')) { toggleSidebarMode(); return; }
      closeSB();
    };
  }
  // Close sidebar when clicking main content
  const cn = $g('#cn');
  const main = $g('#m');
  const topBar = $g('#top');
  function closeIfOpen(e){
    if(!isMobile()) return;
    const sb=$g('#sb');
    if(!sb || !sb.classList.contains('open')) return;
    // Don't close if clicking inside sidebar or menu button
    if(e.target.closest('#sb') || e.target.closest('#bg')) return;
    closeSB();
  }
  if(cn) cn.addEventListener('click', closeIfOpen, true);
  if(main) main.addEventListener('click', closeIfOpen, true);
  if(topBar) topBar.addEventListener('click', function(e){
    if(e.target.closest('#bg') || e.target.closest('#who') || e.target.closest('#thb') || e.target.closest('#lgb')) return;
    closeIfOpen(e);
  }, true);
  applySidebarVisibility();
  // Fix selects and dropdowns for mobile - ensure they are clickable
  document.addEventListener('touchstart', function(e){
    if(e.target.tagName === 'SELECT' || e.target.closest('select')){
      e.stopPropagation();
    }
  }, {passive:false});
});

const renderNavBase=nav;
nav=function(){renderNavBase();const sb=$g("#sb");if(sb&&!sb.querySelector(".sb-controls"))sb.insertAdjacentHTML("afterbegin",'<div class="sb-controls"><button type="button" class="sb-mode" onclick="toggleSidebarMode()" aria-label="تبديل عرض القائمة" title="تبديل عرض القائمة" aria-hidden="true"></button></div>');applySidebarMode();applySidebarVisibility();};
/* The stored mode is honoured on phones too: the menu button's second press
   collapses the drawer to icons, and forcing "list" here silently undid it. */
function applySidebarMode(){const stored=localStorage.getItem("factory-sidebar-mode")||"list";const mode=stored==="icons"?"icons":"list";const sb=$g("#sb");if(sb)sb.classList.toggle("icons-only",mode==="icons");const b=sb?.querySelector(".sb-mode");if(b){b.title=LANGEN?"Toggle sidebar display":"تبديل عرض القائمة";b.setAttribute("aria-label",b.title);b.setAttribute("aria-expanded",String(mode==="list"));}sb?.querySelectorAll(".sb-nav-scroll a").forEach(a=>{const label=a.textContent.trim();a.title=label;a.setAttribute("aria-label",label);});const sideLogout=sb?.querySelector(".sb-logout");if(sideLogout){sideLogout.title=LANGEN?"Sign out":"خروج";sideLogout.setAttribute("aria-label",sideLogout.title);const label=sideLogout.querySelector("span");if(label)label.textContent=LANGEN?"Sign out":"خروج";}const logout=$g("#logout-btn");if(logout){logout.title=LANGEN?"Exit":"خروج";logout.setAttribute("aria-label",logout.title);}}
function toggleSidebarMode(){const next=(localStorage.getItem("factory-sidebar-mode")||"list")==="list"?"icons":"list";localStorage.setItem("factory-sidebar-mode",next);applySidebarMode();}
function applySidebarVisibility(){
 const mobile=isMobile(),hidden=!mobile&&localStorage.getItem("factory-sidebar-hidden")==="1";
 $g("#app")?.classList.toggle("sidebar-hidden",hidden);
 const button=$g("#bg");
 if(button){
  const expanded=mobile?Boolean($g("#sb")?.classList.contains("open")):!hidden;
  const label=mobile?(expanded?"إغلاق القائمة":"فتح القائمة"):(hidden?"إظهار القائمة":"إخفاء القائمة");
  button.title=label;button.setAttribute("aria-label",label);
  button.setAttribute("aria-expanded",String(expanded));
 }
}
function toggleSidebarVisibility(){
 const app=$g("#app"),hidden=app?.classList.contains("sidebar-hidden");
 try{localStorage.setItem("factory-sidebar-hidden",hidden?"0":"1")}catch(_){}
 applySidebarVisibility();
}
window.toggleSidebarVisibility=toggleSidebarVisibility;

function factoryConfirmSignOut(){
 return new Promise(resolve=>{
  const previousFocus=document.activeElement;
  const overlay=document.createElement("div");
  overlay.className="factory-confirm-overlay";
  overlay.innerHTML=`<section class="factory-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="factory-confirm-title" aria-describedby="factory-confirm-message" dir="rtl">
   <div class="factory-confirm-top"><span class="factory-confirm-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg></span><button type="button" class="factory-confirm-close" aria-label="${LANGEN?"Close":"إغلاق"}">×</button></div>
   <h2 id="factory-confirm-title">${LANGEN?"Confirm sign out":"تأكيد تسجيل الخروج"}</h2>
   <p id="factory-confirm-message">${LANGEN?"Are you sure you want to sign out of MS Factory?":"هل تريد تسجيل الخروج من برنامج MS Factory؟ ستحتاج إلى تسجيل الدخول مرة أخرى للعودة إلى حسابك."}</p>
   <div class="factory-confirm-actions"><button type="button" class="factory-confirm-cancel">${LANGEN?"Stay signed in":"إلغاء"}</button><button type="button" class="factory-confirm-accept">${LANGEN?"Sign out":"تسجيل الخروج"}</button></div>
  </section>`;
  let settled=false;
  const finish=value=>{
   if(settled)return;
   settled=true;
   document.removeEventListener("keydown",onKeyDown,true);
   overlay.remove();
   if(previousFocus&&typeof previousFocus.focus==="function")previousFocus.focus();
   resolve(value);
  };
  const cancel=overlay.querySelector(".factory-confirm-cancel");
  const accept=overlay.querySelector(".factory-confirm-accept");
  const close=overlay.querySelector(".factory-confirm-close");
  const onKeyDown=event=>{
   if(event.key==="Escape"){event.preventDefault();finish(false);return;}
   if(event.key==="Tab"){
    const focusable=[cancel,accept,close].filter(node=>node&&!node.disabled);
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
   }
  };
  cancel.addEventListener("click",()=>finish(false));
  close.addEventListener("click",()=>finish(false));
  accept.addEventListener("click",()=>finish(true));
  overlay.addEventListener("click",event=>{if(event.target===overlay)finish(false);});
  document.addEventListener("keydown",onKeyDown,true);
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>cancel.focus());
 });
}

async function signOutNow(skipConfirm=false){
 if(!skipConfirm&&!await factoryConfirmSignOut())return;
 if(typeof FL!=="undefined")Object.values(FL).forEach(state=>{if(state){delete state.from;delete state.to;delete state._quickPeriod;}});
 if(typeof FILTER_DATE_PENDING!=="undefined")FILTER_DATE_PENDING=Object.create(null);
 if(typeof HOME_PERIOD_OVERRIDE!=="undefined")HOME_PERIOD_OVERRIDE=null;
 if(typeof HOME_PERIOD_PENDING!=="undefined")HOME_PERIOD_PENDING=null;
 if(typeof R!=="undefined"){R.from=td().slice(0,4)+"-01-01";R.to=td();}
 try{const {supabase}=await import("./supabase.js?v=30");if(supabase)await supabase.auth.signOut();}
 catch(e){console.error("Sign out failed",e)}
 location.replace("auth.html")
}
window.signOutNow=signOutNow;window.toggleSidebarMode=toggleSidebarMode;

// Bootstrap defensively: if the first render throws, the listeners registered
// further down this file (summary/period persistence) must still be installed.
try{migrate();applyPref();netUp();go("home");}catch(err){console.error("Startup render failed",err);}

// Mobile browser Back walks the user's own trail before it offers to leave the
// app: an open overlay closes, then a form or detail page closes, then the
// previous screen is restored. Only at the very start of the trail does Back
// ask to exit, so Back never traps the user and never exits by surprise.
(function(){
 let lastBackAt=0;
 function arm(){try{history.pushState({factoryGuard:true},"",location.href);}catch(e){}}
 function closeTopOverlay(){
   const confirmBox=document.querySelector("#cfm");
   if(confirmBox){const cancel=confirmBox.querySelector("#cf2");if(cancel){cancel.click();return true}confirmBox.remove();return true}
   const dialog=document.querySelector("dialog[open]");
   if(dialog){dialog.close();return true}
   const sheet=document.querySelector("#sb.open");
   if(sheet){closeSB();return true}
   return false;
 }
 // Returns true when Back was consumed by the app itself.
 function stepBack(){
   if(closeTopOverlay())return true;
   if(CUR&&CUR.kind==="page"){closeTab(CUR,1);return true}
   // The screen trail records visited screens; walking it backwards is what the
   // user expects from Back, so prefer it over the browser history entry.
   if(typeof hs!=="undefined"&&Array.isArray(hs)&&hi>0){
     const previous=hs.slice(0,hi).reverse().find(id=>TB.some(x=>x.id===id));
     if(previous!=null){hi=hs.indexOf(previous);actTab(TB.find(x=>x.id===previous),1);return true}
   }
   return false;
 }
 window.addEventListener("load",arm,{once:true});
 window.addEventListener("popstate",()=>{
   if(stepBack()){arm();return}
   const now=Date.now();
   if(now-lastBackAt<1800){
     lastBackAt=0;
     factoryConfirmSignOut().then(confirmed=>{if(confirmed)signOutNow(true);else arm();});
   }else{
     lastBackAt=now;
     toast(LANGEN?"Press Back again to exit":"اضغط رجوع مرة أخرى لعرض تأكيد الخروج");
     arm();
   }
 });
})();


/* ===== MS Factory UX, hierarchy and persistent view preferences ===== */
function factoryAttr(v){return "'"+String(v??"").replace(/[\\'"&<>]/g,c=>({"\\":"\\","'":"\\'",'"':"&quot;","&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+"'";}
function factoryEsc(v){return String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function factorySearchNormalize(value){
 return String(value??"").normalize("NFKD")
  .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
  .replace(/[\u0623\u0625\u0622\u0671]/g,"\u0627")
  .replace(/\u0649/g,"\u064a")
  .toLocaleLowerCase("ar");
}
function factorySearchMatch(text,query){
 const raw=String(query||"").trim();
 if(!raw)return true;
 const original=String(text||"");
 const row=factorySearchNormalize(original);
 return raw.split(/\s+(?:OR|أو)\s+/i).some(group=>
  group.split(/\s+(?:AND|و)\s+/i).map(x=>x.trim()).filter(Boolean).every(term=>{
   const clean=term.replace(/^["']|["']$/g,"");
   const numeric=clean.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
   if(numeric){
    const target=Number(numeric[2]);
    const values=(original.match(/-?\d[\d,]*(?:\.\d+)?/g)||[]).map(value=>Number(value.replace(/,/g,"")));
    return values.some(value=>numeric[1]==">="?value>=target:numeric[1]=="<="?value<=target:numeric[1]==">"?value>target:numeric[1]=="<"?value<target:Math.abs(value-target)<.000001);
   }
   return row.includes(factorySearchNormalize(clean));
  })
 );
}
function factorySearchApply(input){
 const query=input.value||"",scope=input.dataset.searchScope||"all";
 try{sessionStorage.setItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+scope,query)}catch(_){}
 const root=(ACT&&(!("isConnected" in ACT)||ACT.isConnected))?ACT:document,tableId=input.dataset.searchTableId;
 const applyRows=rows=>rows.forEach(row=>{
  if(!row.querySelector("td"))return;
  const cachedText=row.dataset&&row.dataset.factorySearchText,searchableText=cachedText||row.textContent||"";if(row.dataset&&!cachedText)row.dataset.factorySearchText=searchableText;const visible=factorySearchMatch(searchableText,query);
  row.hidden=!visible;
  if(visible)row.style.removeProperty("display");
  else row.style.setProperty("display","none","important");
 });
 if(tableId){
  let tables=[...root.querySelectorAll('table.l[data-factory-search-id="'+tableId+'"]')];
  if(!tables.length)tables=[...document.querySelectorAll('table.l[data-factory-search-id="'+tableId+'"]')];
  tables.forEach(table=>{applyRows(table.querySelectorAll("tbody tr,tr"));if(typeof factoryUpdateTableSummary==="function")factoryUpdateTableSummary(table);});
 }else{
  applyRows(root.querySelectorAll("table.l tr"));
  if(typeof factoryUpdateTableSummary==="function")root.querySelectorAll("table.l").forEach(factoryUpdateTableSummary);
 }
}
function factoryHandleGlobalSearchEvent(event){
 const input=event.target;
 // Avoid instanceof checks: embedded mobile WebViews can expose input
 // elements from a different JS realm while still dispatching valid events.
 if(!input||input.tagName!=="INPUT"||!input.matches("[data-factory-global-search]"))return;
 // The table input handles the normal input event locally; keep this capture
 // path for mobile WebViews that emit only keyboard/search fallback events.
 if(input.dataset.searchTableId&&event.type==="input")return;
 factorySearchApply(input);
}
function clearFactoryFilters(k){
 factoryResetPeriodCycle("filter:"+k);
 const period=factoryReportingPeriod(),dateOpen=FL[k]?._dateOpen,advOpen=FL[k]?._advOpen;
 FL[k]={from:period.from,to:period.to,...(k==="reports"?{cat:"all"}:{})};
 if(typeof dateOpen==="boolean")FL[k]._dateOpen=dateOpen;if(typeof advOpen==="boolean")FL[k]._advOpen=advOpen;
 if(typeof FILTER_DATE_PENDING!=="undefined")delete FILTER_DATE_PENDING[k];
 const sid=String((CUR&&CUR.sid)||tab||"");
 try{for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key&&(key.startsWith("factory-search:"+sid+":")||key.startsWith("factory-table-search:"+sid+"|")))sessionStorage.removeItem(key);}}catch(_){}
 try{(ACT||document).querySelectorAll("[data-search-scope],[data-filter-key],.factory-table-tools input[type=search]").forEach(el=>{if(el.tagName==="INPUT"||el.tagName==="SELECT")el.value="";});}catch(_){}
 render();
}
function factoryFbar(k,cfg){
 FL[k]=FL[k]||{};
 if(typeof FL[k]._dateOpen!=="boolean")FL[k]._dateOpen=false;
 const isAdv=c=>!!c[5],advCfg=cfg.filter(isAdv),mainCfg=cfg.filter(c=>!isAdv(c));
 const hasD=mainCfg.some(c=>c[1]==="date"),dateOpen=!!FL[k]._dateOpen,advOpen=!!FL[k]._advOpen;
 const esc=t=>String(t??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
 const field=c=>{const [id,ty,lb,op,hideLabel]=c,v=fv(k,id);
  if(ty==="sel")return '<div class="filter-value-field"><label>'+esc(lb)+'</label><select data-filter-key="'+k+'" data-filter-id="'+id+'" data-filter-select="1">'+(op||[]).map(o=>{const z=Array.isArray(o)?o:[o,o||"الكل"];return '<option value="'+esc(z[0])+'" '+(String(v)===String(z[0])?"selected":"")+'>'+esc(z[1])+'</option>'}).join("")+'</select></div>';
  const isDate=ty==="date",isNum=ty==="num";
  const attrs=isDate?'data-filter-date-field="1" type="date"':isNum?'data-filter-search="1" type="number" inputmode="decimal" step="any" autocomplete="off"':'data-filter-search="1" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false"';
  return '<div class="'+(isDate?"filter-date-field":"filter-value-field")+'">'+(hideLabel?"":'<label>'+esc(lb)+'</label>')+'<input data-filter-key="'+k+'" data-filter-id="'+id+'" '+attrs+' value="'+esc(v)+'" placeholder="'+(isDate?"":esc(lb))+'"></div>';
 };
 const textFields=mainCfg.filter(c=>c[1]==="text");
 let q="";try{q=sessionStorage.getItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+k)||""}catch(_){}
 const search=textFields.length?'<div class="filter-value-field factory-global-search"><input type="search" data-factory-global-search="1" data-search-scope="'+k+'" data-filter-key="'+k+'" data-filter-id="'+textFields[0][0]+'" oninput="factorySearchApply(this)" onsearch="factorySearchApply(this)" onkeyup="factorySearchApply(this)" onfocusout="factorySearchApply(this)" placeholder="بحث (يحتوي على...) — AND / OR / > / <" value="'+esc(q)+'"></div>':"";
 const fields=mainCfg.filter(c=>c[1]!=="date"&&!(c[1]==="text"&&textFields[0]&&c[0]===textFields[0][0])).map(field).join("");
 const dateFields=mainCfg.filter(c=>c[1]==="date").map(field).join("");
 const periods=hasD?[["y","السنة"],["m","الشهر"],["w","الأسبوع"],["d","اليوم"]].map(x=>'<button type="button" class="g filter-quick-period '+(FL[k]._quickPeriod===x[0]?"on":"")+'" aria-pressed="'+(FL[k]._quickPeriod===x[0]?"true":"false")+'" onclick="fpr(\''+k+'\',\''+x[0]+'\')">'+x[1]+'</button>').join(""):"";
 const dateToggle=hasD?'<button type="button" class="g filter-date-toggle" aria-expanded="'+dateOpen+'" onclick="toggleFilterDates(this)">'+(dateOpen?"إخفاء الفترة":"تحديد الفترة")+'</button>':"";
 const clearButton='<button type="button" class="g filter-clear" onclick="clearFactoryFilters(\''+k+'\')">مسح الفلاتر</button>';
 const exportButton='<button type="button" class="g filter-export" onclick="factoryExportFilterTable(\''+k+'\')">تصدير (Excel)</button>';
 const actions=exportButton+clearButton+dateToggle+periods;
 const dateApply=hasD?'<div class="filter-date-actions"><button type="button" class="g filter-date-apply" onclick="commitFilterDateGroup(\''+k+'\')">تطبيق الفترة</button></div>':"";
 const advPanel=advCfg.length?'<details class="filter-advanced" '+(advOpen?"open":"")+' ontoggle="filterAdvancedToggle(this)"><summary>'+(LANGEN?"Additional filters":"فلاتر إضافية")+'</summary><div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]!=="date").map(field).join("")+'</div>'+(advCfg.some(c=>c[1]==="date")?'<div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]==="date").map(field).join("")+'</div>':"")+'</details>':"";
 return '<div class="card filter-card '+(dateOpen?"date-range-open":"")+'" data-filter-group="'+k+'"><div class="row filter-controls">'+search+fields+'<div class="filter-actions">'+actions+'</div></div><div class="filter-date-panel" '+(dateOpen?"":"hidden")+' aria-hidden="'+(!dateOpen)+'">'+dateFields+dateApply+'</div>'+advPanel+'</div>';
}

function filterAdvancedToggle(d){const card=d?.closest?.(".filter-card[data-filter-group]")||d?.parentElement?.closest?.(".filter-card[data-filter-group]");const key=card?.dataset?.filterGroup;if(!key)return;FL[key]=FL[key]||{};FL[key]._advOpen=!!d.open;}
// Capture events so mobile WebViews and native search-field clear buttons use
// the same filtering path as desktop browsers.
document.addEventListener("input",factoryHandleGlobalSearchEvent,true);
document.addEventListener("search",factoryHandleGlobalSearchEvent,true);
document.addEventListener("change",factoryHandleGlobalSearchEvent,true);
// Fallback for mobile keyboards/WebViews that omit the native input event.
document.addEventListener("keyup",factoryHandleGlobalSearchEvent,true);
document.addEventListener("compositionend",factoryHandleGlobalSearchEvent,true);
document.addEventListener("focusout",factoryHandleGlobalSearchEvent,true);

var fbar=factoryFbar;

/**
 * Turn a native select into a type-to-filter combobox.
 *
 * The select stays in the DOM, visually clipped, so every existing caller keeps
 * working unchanged: reading `select.value`, assigning `select.value`, replacing
 * `select.innerHTML` and dispatching `change` all behave exactly as before. Only
 * the presentation changes - the visible field is a text input that filters the
 * option list as the user types.
 */


document.addEventListener("pointerdown",e=>{if(!e.target.closest(".factory-search-select"))document.querySelectorAll(".factory-search-options:not([hidden])").forEach(x=>x.hidden=true)});

/* Native <input type=date> always renders in the BROWSER's locale, and neither
   CSS nor the lang attribute can change that: an en-US browser shows mm/dd/yyyy
   no matter what the page asks for. So the input keeps its ISO value (and the
   native picker) but its own digits are hidden, and a formatted label is drawn
   on top. Everything that reads .value still sees YYYY-MM-DD. */
// Native date inputs are kept untouched so the browser renders one unambiguous date value.
const factorySelectObserver=new MutationObserver(records=>{
 const hasSelect=records.some(record=>[...record.addedNodes].some(node=>
  (node.nodeType===1||node.nodeType===11)&&(node.matches?.("select")||node.querySelector?.("select"))
 ));
 if(hasSelect)factoryEnhanceNameSelects(document);
});
factorySelectObserver.observe(document.body,{childList:true,subtree:true});
setTimeout(()=>factoryEnhanceNameSelects(document),0);
factoryStartDayRollover();


// Apply the replacement renderer and saved table preferences on the current screen.
enh();
// Catch tables injected by later renderers (summary panel, reference screens).
tableSyncObserver.observe(document.getElementById("m")||document.body,{childList:true,subtree:true});
window.addEventListener("factory-language-changed",()=>queueTableSync());


function updateColumnChooserLanguage(){
 document.querySelectorAll(".factory-column-chooser").forEach(chooser=>{
  const summary=chooser.querySelector("summary");if(summary)summary.textContent=LANGEN?"Choose visible columns and save":"اختيار الأعمدة الظاهرة وحفظها";
  const table=chooser.parentElement?.querySelector("table"),headers=table?[...table.querySelectorAll("thead th")]:[];
  chooser.querySelectorAll("label").forEach((label,i)=>{const h=headers[i],txt=h?.textContent?.trim()||(LANGEN?"Column "+(i+1):"عمود "+(i+1));const last=label.lastChild;if(last&&last.nodeType===3)last.nodeValue=" "+txt});
 });
}
const factoryBaseApplyPref=applyPref;
applyPref=function(){factoryBaseApplyPref();updateColumnChooserLanguage()};

updateColumnChooserLanguage();

/* MS Factory UX patch — safe, presentation-focused overrides */
(function(){
  const oldAddL = addL;
  addL = function(){
    const before = D.lines.length;
    oldAddL();
    if(D.lines.length>before){
      if($("#it")) $("#it").selectedIndex=0;
      if($("#un")) $("#un").value="";
      if($("#info")) $("#info").innerHTML="";
      if($("#bcd")) $("#bcd").value="";
      if($("#in")) $("#in").value="";
      if($("#cl")) $("#cl").value="";
      if($("#sz")) $("#sz").value="";
      if($("#pc")) $("#pc").value="";
      if($("#ln")) $("#ln").value="";
      if($("#q")) $("#q").value="";
    }
  };
  const oldAddF = addF;
  addF = function(){
    const before = D.lines.length;
    oldAddF();
    if(D.lines.length>before && $("#fa")) $("#fa").selectedIndex=0;
  };

  drawL = function(){
    const rt=D.t==="sret"||D.t==="pret",g=gross(),dsc=rt?0:(D.disc||0);
    $("#ls").innerHTML=D.lines.length
      ? '<div class="factory-table-scroll factory-doc-lines factory-document-lines"><table class="l factory-document-lines-table"><thead><tr><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th>البيان</th><th class="factory-col-actions"><span class="sr-only">حذف</span></th></tr></thead><tbody>'+
        U(D.lines,(l,i)=>'<tr><td>'+factoryEsc(l.name)+(l.v!=="-"?" ("+factoryEsc(l.v)+")":"")+'</td><td>'+factoryEsc(l.unit||"")+'</td><td><input type="number" value="'+(l.qty||"")+'" placeholder="0" '+(l.max?'max="'+l.max+'"':"")+' style="width:80px;margin:0" onchange="D.lines['+i+'].qty=+this.value||0;drawL()"></td><td><input type="number" min="0" step="0.01" value="'+(Number(l.price)||0)+'" aria-label="سعر '+factoryEsc(l.name)+'" style="width:105px;margin:0" onchange="D.lines['+i+'].price=Math.max(0,+this.value||0);drawL()"></td><td>'+f(l.qty*l.price)+'</td><td>'+factoryEsc(l.note||"")+'</td><td><button class="d" title="حذف البند" aria-label="حذف البند" onclick="D.lines.splice('+i+',1);drawL()">✕</button></td></tr>')+
        '</tbody><tfoot><tr><th colspan="4">الإجمالي</th><th colspan="3">'+f(g)+'</th></tr>'+
        (dsc?'<tr><th colspan="4">'+(D.t==="sale"?"خصم مبيعات":"خصم مشتريات")+'</th><th colspan="3">-'+f(dsc)+'</th></tr><tr><th colspan="4">الصافي</th><th colspan="3">'+f(g-dsc)+'</th></tr>':"")+
        '</tfoot></table></div>'
      : '<p class="mu">أضف أصنافًا أو بنودًا</p>';
  };

  
})();

function undoView(id){const lines=(S.L||[]).filter(x=>x.src==="undo"&&String(x.rid)===String(id));if(!lines.length){toast("لم يتم العثور على تفاصيل حركة التراجع");return;}const origin=lines[0].undoOf||{},body=U(lines,l=>'<tr><td>'+factoryEsc(an(l.a))+'</td><td>'+f(l.dr)+'</td><td>'+f(l.cr)+'</td><td>'+factoryEsc(l.desc||"—")+'</td></tr>');sh('<div class="ph"><h3>تفاصيل حركة التراجع '+factoryEsc(lines[0].ref||"")+'</h3>'+bk+'</div><div class="card"><p>الحركة الأصلية: '+factoryEsc(origin.src||"—")+' · '+factoryEsc(origin.id||"—")+'</p><p>تاريخ التراجع: '+factoryEsc(dfm(lines[0].d||lday(new Date(lines[0].ts))))+'</p><table class="l"><thead><tr><th>الحساب</th><th>مدين</th><th>دائن</th><th>البيان</th></tr></thead><tbody>'+body+'</tbody></table></div>');}


Object.assign(EN,{"رقم الأمر":"Order no.","الصنف النهائي":"Finished item","الكمية المطلوبة / المستلمة":"Required / received quantity","الصنف / بند التكلفة":"Item / cost item","الكمية المصروفة":"Issued quantity","تفاصيل الأمر كاملة":"Full order details","رقم الحساب":"Account number","تصدير ميزان المراجعة":"Export trial balance","رقم القيد":"Journal no.","رقم أمر الإنتاج":"Production order no.","اسم الموظف":"Employee name","تعديل الموظف والصلاحيات":"Edit employee and permissions","عرض الموظف وتعديل بياناته":"View employee and edit details","رصيد عميل / مورد":"Customer / supplier balance","تكلفة أمر إنتاج":"Production order cost","لا يوجد موظفون مطابقون":"No matching employees","لا توجد بيانات مطابقة":"No matching records","لا توجد قيود مطابقة":"No matching journal entries"});

function exportPartnerTable(){exportActiveTable("#factory-partner-table");}
function exportEmployeeTable(){exportActiveTable("#factory-employee-table");}
function exportTrialBalance(){exportActiveTable("#factory-trial-balance-table");}



Object.assign(EN,{
 "الوقت":"Time","المستخدم":"User","الإجراء":"Action","النتيجة":"Result",
 "التراجع الآمن":"Safe reversal","تم إنشاء عكس آمن":"Safe reversal created",
 "مسجلة":"Recorded","غير مرحّل":"Not posted","الهالك":"Waste","التفاصيل":"Details"
});

Object.assign(EN,{
 "التاريخ والوقت":"Date and time",
 "والوقت":"and time",
 "الموظف":"Employee",
 "الـموظف":"Employee",
 "قوالب الصلاحيات وتحديد كل الشاشات متاحة داخل نموذج الموظف.":"Permission templates and select-all permissions are available in the employee form.",
 "أسئلة سريعة":"Quick questions",
 "غير مرحّلة":"Not posted",
 "غير مرحّلة.":"Not posted."
});
Object.assign(EN,{"تعذر الاتصال بقاعدة البيانات. لم يتم تأكيد حفظ العملية؛ حاول مرة أخرى بعد عودة الاتصال.":"Could not reach the database. The save was not confirmed; try again once the connection is back.","تعذر حفظ التغييرات في قاعدة البيانات":"Could not save changes to the database","البرنامج لسه بيجهز الاتصال بقاعدة البيانات. انتظر لحظات ثم أعد المحاولة.":"The app is still connecting to the database. Wait a moment and try again.","النقدية وما في حكمها":"Cash and cash equivalents","تكلفة المخزون":"Inventory cost","الحساب الافتراضي غير معروف:":"Unknown default account:"," (قيمة)":" (value)","تم التصدير — المبلغ والعملة في خليتين منفصلتين":"Exported — amount and currency in separate cells","تاريخ البداية يجب ألا يتجاوز تاريخ النهاية":"The start date must not be after the end date","السجلات المستوردة من Manager.io محفوظة ولا يمكن حذفها من البرنامج":"Records imported from Manager.io are preserved and cannot be deleted from this app","حذف الحركة يتطلب صلاحية المخزون وصلاحية القسم المرتبط بها":"Deleting a transaction requires the inventory permission and the permission of its related section","تراجع آمن":"Safe undo","بحث (يحتوي على المرجع أو الطرف أو البيان)":"Search (contains reference, party or description)","القيد المستورد محفوظ كسجل تاريخي ولا يمكن تعديله":"The imported entry is kept as a historical record and cannot be edited","اختر الفاتورة الأصلية أولًا؛ ستظهر أصنافها وكمياتها المتاحة للرد.":"Choose the original invoice first; its items and returnable quantities will appear.","فاتورة البيع الأصلية":"Original sales invoice","فاتورة الشراء الأصلية":"Original purchase invoice","المستندات المستوردة من Manager.io محفوظة كسجل تاريخي ولا يمكن تعديلها":"Documents imported from Manager.io are kept as historical records and cannot be edited","مخزن الإضافة":"Receiving warehouse","مخزن الصرف":"Issuing warehouse","اختر الفاتورة الأصلية للمرتجع":"Choose the original invoice for the return","يجب أن يطابق العميل أو المورد الفاتورة الأصلية":"The customer or supplier must match the original invoice","الكمية المرتجعة تتجاوز المتاح في الفاتورة الأصلية":"The returned quantity exceeds what is available on the original invoice","لا يمكن تعديل الفاتورة بهذه الصورة لأن مرتجعات مرتبطة بها ستتجاوز الكميات أو الخصم الأصلي":"The invoice cannot be edited this way because linked returns would exceed the original quantities or discount","تعذر حفظ الفاتورة لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.":"The invoice was not saved because the journal entry is unbalanced. The edit was not applied.","تعذر حفظ الفاتورة في قاعدة البيانات؛ تم إلغاء القيد والمخزون وإعادة بيانات النموذج":"The invoice could not be saved to the database; the entry and stock effect were rolled back and the form restored","تعذر إتمام حفظ الفاتورة؛ لم يتم اعتماد العملية":"The invoice save did not complete; the operation was not applied","السندات المستوردة محفوظة كسجل تاريخي ولا يمكن تعديلها":"Imported vouchers are kept as historical records and cannot be edited","اسم الصنف أو الكود":"Item name or code","رصيد افتتاحي صنف":"Item opening balance","تم تعديل اسم المخزن":"Warehouse name updated","حدد الصنف واكتب كمية هالك صحيحة":"Select the item and enter a valid scrap quantity","أمر الإنتاج المحدد غير موجود":"The selected production order does not exist","تعذر ترحيل قيد الهالك؛ لم يتم تغيير المخزون":"The scrap entry could not be posted; inventory was not changed","تعذر حفظ الهالك في قاعدة البيانات؛ تم إلغاء أثر العملية وإبقاء النموذج مفتوحًا":"The scrap could not be saved to the database; its effect was rolled back and the form left open","أوامر الإنتاج المستوردة محفوظة كسجل تاريخي ولا يمكن تعديلها":"Imported production orders are kept as historical records and cannot be edited","أمر الإنتاج غير موجود أو تم بدء تنفيذه بالفعل":"The production order does not exist or has already started","توجد مادة خام أو كمية غير صالحة في أمر الإنتاج؛ لم يتم الترحيل":"The production order contains an invalid material or quantity; nothing was posted","بدء أمر إنتاج":"Start production order","تعذر ترحيل صرف خامات أمر الإنتاج؛ لم تتغير كميات المخزون":"Issuing the order's raw materials failed; stock quantities were not changed","صرف خامات":"Issue raw materials","تعذر حفظ بدء التنفيذ؛ تم إرجاع صرف الخامات وحالة الأمر":"Saving the start failed; the material issue and order status were reverted","تكلفة إضافية":"Additional cost","تعذر ترحيل التكلفة الإضافية؛ لم يتم حفظها":"The additional cost could not be posted; it was not saved","تعذر حفظ التكلفة الإضافية؛ تم إلغاء القيد وإبقاء النموذج مفتوحًا":"The additional cost could not be saved; the entry was rolled back and the form left open","تم تطبيق القالب. راجع الصلاحيات ثم اضغط حفظ.":"Template applied. Review the permissions then press Save.","تعديل بيانات موظف":"Edit employee details","تحديد الكل":"Select all","إلغاء تحديد الكل":"Clear all","اكتب اسم الموظف على الأقل":"Enter the employee name at least","اسم المستخدم إجباري عند إنشاء حساب الدخول":"A username is required when creating a login account","فشل إنشاء الحساب":"Account creation failed","تعذر تحديث صلاحيات حساب الموظف":"Could not update the employee's account permissions","تم تعديل بيانات الموظف":"Employee details updated","تم حفظ الموظف وإنشاء حساب الدخول:":"Employee saved and login account created:",". يعتمد ذلك على الحركات المسجلة حاليًا.":". This is based on the transactions currently recorded.",": الكمية المباعة المسجلة":": recorded quantity sold","، والمتاح بالمخزون":", and the quantity available in stock",". تقدر تطلب تقرير حركة الصنف لمراجعة التفاصيل.":". You can request the item movement report to review the details.","بيانات الصنف":"Item details",": المتاح":": available",", وقيمة المخزون التقديرية":", and the estimated inventory value","غير محدد":"Not set","إجمالي فواتير البيع المسجلة:":"Total recorded sales invoices:",". عدد فواتير البيع:":". Number of sales invoices:","إجمالي فواتير الشراء المسجلة:":"Total recorded purchase invoices:",". عدد فواتير الشراء:":". Number of purchase invoices:","أكثر صنف مبيعًا حسب الكميات المسجلة:":"Best-selling item by recorded quantities:"," بعدد":" with a count of","لا توجد فواتير بيع مسجلة لحساب أكثر الأصناف مبيعًا.":"No sales invoices are recorded, so the best-selling item cannot be calculated.","عدد العملاء المسجلين:":"Registered customers:","عدد الموردين المسجلين:":"Registered suppliers:","عدد الأصناف المسجلة:":"Registered items:",". إجمالي قيمة المخزون التقديرية:":". Total estimated inventory value:","أوامر الإنتاج المسجلة:":"Recorded production orders:",". الأوامر الجاري تنفيذها:":". Orders in progress:",". المكتملة:":". Completed:","جارٍ تحليل بيانات الشركة...":"Analyzing company data...","تعذر تحليل السؤال:":"Could not parse the question:","التقارير المالية":"Financial reports","المبيعات والمشتريات":"Sales and purchases","العملاء والموردون":"Customers and suppliers","النقدية والمخزون والإنتاج":"Cash, inventory and production","بند حر":"Free line","سعر الوحدة":"Unit price","أكثر من 90":"Over 90","بدون طرف":"No party","التبديل إلى الوضع الفاتح":"Switch to light mode","التبديل إلى الوضع الداكن":"Switch to dark mode","🔴 فشل الاتصال بقاعدة البيانات":"🔴 Database connection failed","🔴 غير متصل - تغييرات محفوظة محليًا":"🔴 Offline - changes saved locally","🔴 غير متصل - العمل دون اتصال":"🔴 Offline - working without connection","🟡 توجد تغييرات في انتظار الإرسال":"🟡 Changes waiting to be sent","🟢 متصل - الحفظ المباشر على قاعدة البيانات":"🟢 Connected - saving directly to the database","🟡 جارٍ الاتصال بقاعدة البيانات":"🟡 Connecting to the database","مدير النظام":"System administrator","🟢 متصل بالإنترنت":"🟢 Online","سند صرف":"Payment voucher","وقت الإصدار":"Issued at","بيانات العميل":"Customer details","بيانات المورد":"Supplier details","تم تعديل اسم الحساب":"Account name updated","حدد تاريخ نهاية الفترة":"Select the period end date","اكتب كود الصنف أو الباركود أولاً":"Enter the item code or barcode first","الباركود غير موجود:":"Barcode not found:","إنشاء مرتجع":"Create return","عرض وطباعة PDF":"View and print PDF","طباعة ملصق الصنف":"Print item label","لا توجد مستندات مطابقة":"No matching documents","غير مسجل":"Not registered","تعديل بيانات":"Edit details","حدد صفة العميل أو المورد":"Select whether this is a customer or a supplier","تم تعديل البيانات":"Details updated","بحث في المرجع أو الحساب أو الطرف أو البيان":"Search by reference, account, party or description","تمت تسويته سابقًا":"Already settled","إجمالي تسوية المرتجعات:":"Total returns settlement:","حدد المبالغ على الفواتير أو المرتجعات المراد تسويتها":"Enter the amounts on the invoices or returns to settle","التسوية لا تطابق نوع السند أو الطرف أو المتبقي من الحركة":"The settlement does not match the voucher type, the party or the transaction's remaining balance","تسوية مرتجعات:":"Returns settlement:","سداد فواتير:":"Invoice payment:","تعذر حفظ السند لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.":"The voucher was not saved because the journal entry is unbalanced. The edit was not applied.","تعذر حفظ السند في قاعدة البيانات؛ تم إلغاء القيد وإعادة بيانات النموذج":"The voucher could not be saved to the database; the entry was rolled back and the form restored","أمر الإنتاج غير موجود أو تم تسليمه بالفعل":"The production order does not exist or has already been delivered","اكتب كميات مستلمة صحيحة ولا تستخدم كمية سالبة":"Enter valid received quantities; negative quantities are not allowed","تسليم أمر إنتاج للمخزن":"Deliver production order to warehouse","تعذر ترحيل استلام الإنتاج؛ لم يتم تحديث المخزون":"Posting the production receipt failed; inventory was not updated","تعذر حفظ استلام الإنتاج؛ تم إلغاء المخزون والقيد وإبقاء بيانات الاستلام":"The production receipt could not be saved; the stock and entry were rolled back and the receipt data kept","حركة مستوردة":"Imported transaction","تاريخ البداية يجب ألا يتجاوز تاريخ النهاية، وتأكد من صحة التاريخين":"The start date must not be after the end date, and both dates must be valid","كامل الفترة":"Full period","مستحق من الطرف":"Due from the party","(مستحق من الطرف)":"(due from the party)"," ج.م — إجمالي المستحق للطرف:":" EGP — total due from the party:"," ج.م — صافي حركة الفترة:":" EGP — net movement for the period:","تعذر تحديد أبعاد المستند للطباعة":"Could not determine the document size for printing","تم تنزيل ملف PDF؛ يمكنك طباعته أو مشاركته من جهازك":"The PDF was downloaded; you can print or share it from your device","تعذرت المشاركة أو تنزيل ملف PDF":"Could not share or download the PDF","سندات القبض والدفع":"Receipt and payment vouchers","أوامر التشغيل":"Work orders","أكواد الأصناف":"Item codes","دفتر الأستاذ":"General ledger","الشاشات المخفية":"Hidden screens","حساب نقدي":"Cash account","وحدة القياس":"Unit of measure","الأرصدة حسب اللون والمقاس":"Balances by colour and size","أمر الإنتاج المرتبط":"Linked production order","الإجمالي قبل الخصم":"Total before discount","الإجمالي النهائي":"Final total","تفاصيل الاستلام":"Receipt details","نوع السند":"Voucher type","عنوان السند":"Voucher title","المستفيد أو الدافع":"Beneficiary or payer","أساس الأجر":"Wage basis","معرّف حساب الدخول":"Login account ID","اللون والمقاس":"Colour and size","مرجع الحركة":"Transaction reference","مصدر الحركة":"Transaction source","العملة الأجنبية":"Foreign currency","المستخدم أو الإجراء أو المرجع أو البيان":"User, action, reference or description","عدد البيانات:":"Row count:","عملة غير محددة":"Unspecified currency","إجمالي الرصيد:":"Total balance:","قوالب افتراضية":"Default templates","لا يوجد جدول لتصديره":"There is no table to export","لا يوجد جدول حركة لتصديره":"There is no movement table to export","إظهار الحسابات الفرعية":"Show sub-accounts","إخفاء الحسابات الفرعية":"Hide sub-accounts"," الحسابات الفرعية لـ":" sub-accounts of "," حساب فرعي":" sub-account","حساب رئيسي مستقل":"Standalone main account","حساب فرعي":"Sub-account","اسم الحساب أو كوده":"Account name or code","المرجع أو البيان أو الطرف":"Reference, description or party","صنف غير موجود":"Item not found","رقم الأمر أو الصنف أو البيان":"Order number, item or description","لا توجد أصناف لطباعة ملصقاتها":"No items to print labels for","كود الصنف أو الباركود":"Item code or barcode","هذا المتصفح لا يدعم المسح بالكاميرا؛ اكتب الباركود يدويًا.":"This browser does not support camera scanning; type the barcode manually.","جارٍ البحث عن الباركود...":"Searching for the barcode...","تعذر فتح الكاميرا. راجع إذن الكاميرا أو أدخل الكود يدويًا.":"Could not open the camera. Check the camera permission or enter the code manually.","اختر صنفًا أولًا":"Select an item first","عرض البيانات وكشف الحساب":"View details and statement","سجل تاريخي":"Historical record","تعديل القيد":"Edit entry","تراجع عن القيد":"Undo entry","أضف سطرًا واحدًا على الأقل للقيد":"Add at least one line to the entry","القيد غير متوازن: إجمالي المدين يجب أن يساوي إجمالي الدائن":"The entry is unbalanced: total debit must equal total credit","تعذر ترحيل القيد؛ لم يتم حفظ أي تعديل":"The entry could not be posted; no changes were saved","تم تعديل القيد":"Entry updated","تم حفظ القيد":"Entry saved","بدون حساب دخول":"No login account","تعديل المستندات":"Edit documents","اكتب اسم العميل أو المورد":"Enter the customer or supplier name","اكتب رقم أمر الإنتاج أو اسم الصنف":"Enter the production order number or item name","اكتب سؤالك هنا":"Type your question here","اكتب رقم أمر الإنتاج أو اسم الصنف المرتبط به لأحسب التكلفة بدقة.":"Enter the production order number or its linked item name so the cost can be calculated accurately.","تكلفة أمر الإنتاج":"Production order cost"," ج.م، والكمية":" EGP, and the quantity","، ومتوسط تكلفة القطعة":", and the average cost per unit"," ج.م. تشمل التكلفة المسجلة مواد الأمر والتكاليف الإضافية والفواتير المرتبطة.":" EGP. The recorded cost includes the order's materials, additional costs and linked invoices.","لم يتم العثور على تفاصيل حركة التراجع":"The undo transaction details were not found","القيود اليومية":"Journal entries","بيانات الشركة":"Factory details","سجل التدقيق والتراجع الآمن":"Audit log and safe undo","سجل التدقيق":"Audit log","بحث بالمرجع أو نوع السجل أو العملية":"Search by reference, record type or action","جلسة الدخول غير صالحة. سجّل الدخول مرة أخرى.":"The session is no longer valid. Please sign in again.","تعذر التحقق من صلاحية الحساب.":"Could not verify the account permissions.","سجل التدقيق والتراجع متاح لصاحب الشركة فقط.":"The audit log and undo are available to the factory owner only.","جارٍ تحميل السجل...":"Loading the log...","تعذر قراءة سجل التدقيق:":"Could not read the audit log:","تم تحميل":"Loaded","لا توجد حركات مطابقة.":"No matching transactions.","رقم السجل":"Record number","عرض قبل / بعد":"View before / after","تاريخ الإنشاء":"Created at","الحساب الرئيسي":"Main account","قبل التعديل":"Before edit","بعد التعديل":"After edit","سيتم إنشاء حركة عكسية لآخر تعديل على هذا السجل. لن يُحذف سجل التدقيق. هل تريد المتابعة؟":"A reversing transaction will be created for the latest change to this record. The audit log will not be deleted. Continue?","جارٍ تنفيذ التراجع والتحقق من عدم وجود تعديل أحدث...":"Running the undo and checking that no newer change exists...","تعذر الاتصال بقاعدة البيانات:":"Could not reach the database:","لم يتم التراجع: توجد حركة أحدث أو تعارض. حدّث السجل وراجع آخر تغيير.":"Nothing was undone: a newer change or a conflict exists. Refresh the log and review the latest change.","تعذر التراجع:":"Undo failed:","تم التراجع بحركة عكسية موثقة. جارٍ تحديث السجل.":"Undone with a documented reversing transaction. Refreshing the log.","لا يمكن عرض سجل التدقيق لهذا الحساب.":"The audit log cannot be shown for this account.","إغلاق ✕":"Close ✕","تفاصيل السجل متاحة في البيانات قبل / بعد":"Record details are available in the before / after data","تفاصيل البيانات قبل / بعد":"Before / after data details","عكس من شاشة الحركة":"Reverse from the transaction screen","مدير الشركة - تسجيل الدخول":"Factory manager - sign in"," - تسجيل الدخول":" - sign in","إعداد تسجيل الدخول غير متاح":"Sign-in setup is unavailable","تعذر تهيئة خدمة تسجيل الدخول. أعد تحميل الصفحة أو تواصل مع المسؤول.":"Could not initialise the sign-in service. Reload the page or contact the administrator.","جاهز لتسجيل الدخول":"Ready to sign in","اضغط على زر تسجيل الدخول لإكمال الدخول.":"Press the sign-in button to complete signing in.","أدخل اسم المستخدم أو البريد الإلكتروني وكلمة المرور":"Enter your username or email and password","جارٍ تسجيل الدخول...":"Signing in...","انتهت مهلة الاتصال. تحقق من الإنترنت وحاول مرة أخرى.":"The connection timed out. Check your internet and try again.","اسم المستخدم أو كلمة المرور غير صحيحة.":"The username or password is incorrect.","الحساب غير مؤكد. تواصل مع المسؤول.":"The account is not confirmed. Contact the administrator.","تعذر تسجيل الدخول. تحقق من بياناتك واتصال الإنترنت ثم حاول مرة أخرى.":"Sign-in failed. Check your details and internet connection then try again.","تم الدخول بنجاح ✅":"Signed in successfully ✅","انتهت مهلة الاتصال":"The connection timed out","تعذر الاتصال بخدمة تسجيل الدخول. تحقق من الإنترنت وحاول مرة أخرى.":"Could not reach the sign-in service. Check your internet and try again.","تغيير كلمة المرور يحتاج اتصال بالإنترنت. اتصل بالإنترنت ثم أعد فتح الصفحة.":"Changing the password needs an internet connection. Connect then reopen the page.","تعذر الاتصال بخدمة تسجيل الدخول. راجع إعدادات الاتصال وحاول مرة أخرى.":"Could not reach the sign-in service. Check the connection settings and try again.","تعذر التحقق من ملف الحساب. تأكد من اتصال الإنترنت ثم حاول مرة أخرى.":"Could not verify the account profile. Make sure you are online then try again.","كلمة المرور الجديدة يجب ألا تقل عن 10 أحرف.":"The new password must be at least 10 characters.","كلمة المرور طويلة أكثر من اللازم.":"The password is too long.","كلمتا المرور غير متطابقتين.":"The two passwords do not match.","جارٍ حفظ كلمة المرور...":"Saving the password...","تعذر تغيير كلمة المرور. حاول مرة أخرى.":"Could not change the password. Try again.","تم تغيير كلمة المرور. سجّل الدخول مرة أخرى باستخدام كلمة المرور الجديدة.":"Password changed. Sign in again with the new password.","تم تغيير كلمة المرور بنجاح. جاري فتح البرنامج...":"Password changed successfully. Opening the app...","حدث خطأ غير متوقع. أعد المحاولة بعد التأكد من الاتصال.":"An unexpected error occurred. Try again after checking the connection.","نسخة العمليات المحفوظة غير صالحة؛ لم يتم مسح الطابور.":"The saved operations copy is invalid; the queue was not cleared.","تعذر حفظ قفل إعادة الإرسال؛ لم يتم لمس طابور العمليات.":"Could not save the resend lock; the operations queue was left untouched.","لم يتم التحقق من حفظ نسخة العمليات؛ لم يتم مسح الطابور.":"Saving the operations copy could not be verified; the queue was not cleared."," يناير":" January"," فبراير":" February"," مارس":" March"," أبريل":" April"," مايو":" May"," يونيو":" June"," يوليو":" July"," أغسطس":" August"," سبتمبر":" September"," أكتوبر":" October"," نوفمبر":" November"," ديسمبر":" December"," ألف":"k","منتجات نهائية":"Finished goods","مواد خام":"Raw materials","المشتريات":"Purchases","مخازن أخرى":"Other warehouses","بدون مخزن":"No warehouse","مصروفات أخرى":"Other expenses","صنف غير محدد":"Unspecified item","صافي بعد المرتجعات":"Net of returns","قيمة التصنيع":"Manufacturing value","تكلفة المستلم من الإنتاج":"Cost received from production","مستحق لنا":"Receivable","أرصدة العملاء":"Customer balances","مستحق علينا":"Payable","أرصدة الموردين":"Supplier balances","لكل فاتورة بيع":"Per sales invoice","عدد فواتير البيع":"Sales invoices","في الفترة المحددة":"In the selected period","فواتير بيع متأخرة":"Overdue sales invoices","فواتير شراء متأخرة":"Overdue purchase invoices","أصناف عند حد الطلب":"Items at reorder level","أوامر إنتاج مفتوحة":"Open production orders","لا شيء يحتاج انتباهك الآن":"Nothing needs your attention right now","تنبيهات تحتاج إجراء":"Alerts needing action","مبنية على تاريخ اليوم":"Based on today's date","غير مستحقة بعد":"Not yet due","1 إلى 30 يوم":"1 to 30 days","31 إلى 60 يوم":"31 to 60 days","61 إلى 90 يوم":"61 to 90 days","أكثر من 90 يوم":"Over 90 days","أعمار الذمم المدينة":"Receivables aging","من تاريخ الاستحقاق":"From the due date","أوامر وخامات الفترة":"Orders and materials for the period","أوامر مكتملة":"Completed orders","خامات مستهلكة":"Materials consumed","منتجات مستلمة":"Products received","فرق التكلفة":"Cost variance","الأحدث أولاً":"Newest first","لا توجد بيانات بعد. أضف حساباتك وفواتيرك لتظهر المؤشرات هنا.":"No data yet. Add your accounts and invoices so the indicators appear here.","لا توجد فواتير أو أوامر إنتاج في آخر 6 أشهر.":"No invoices or production orders in the last 6 months.","المبيعات والمشتريات والتصنيع":"Sales, purchases and manufacturing","المشتريات حسب نوع المخزن":"Purchases by warehouse type","أين تذهب المصروفات":"Where expenses go","الأصناف الأكثر بيعًا":"Best-selling items","أعمار الأرصدة":"Balance aging","آخر 6 أشهر · الأقدم على اليسار":"Last 6 months · oldest on the left","أعمدة المبيعات والمشتريات والتصنيع":"Sales, purchases and manufacturing columns","منتجات نهائية · مواد خام · مستلزمات":"Finished goods · raw materials · supplies","رصيد آخر كل شهر":"Balance at each month end","خط رصيد النقدية":"Cash balance line","أكبر 5 حسابات مصروفات للفترة":"Top 5 expense accounts for the period","بالكمية للفترة المحددة":"By quantity for the selected period","جارٍ تحميل بيانات الشركة...":"Loading company data...","تعذر تحميل بيانات الشركة":"Could not load company data","تحقق من الاتصال ثم أعد المحاولة.":"Check the connection then try again.","نظرة عامة":"Overview","المخزون والمخازن":"Inventory and warehouses","القبض والصرف":"Receipts and payments","الحسابات والقيود":"Accounts and entries","تاريخ التكلفة":"Cost date","تسويات المخزون":"Inventory adjustments","بنود الفواتير":"Invoice lines","المرتجعات":"Returns","بنود المرتجعات":"Return lines","تفاصيل مصدر الفواتير":"Invoice source details","بنود الشراء الإضافية":"Additional purchase lines","دليل الحسابات":"Chart of accounts","التحويلات بين الحسابات":"Account transfers","تعذر قراءة":"Could not read","تعذر تحديد حساب الشركة صاحب البيانات.":"Could not determine the factory account that owns the data.","عرض البيانات التاريخية المنقولة من Manager.io":"View historical data migrated from Manager.io","سجل البيانات التاريخية من Manager.io":"Historical data log from Manager.io","جارٍ التحقق من جلسة الحساب...":"Verifying the account session...","لا توجد صلاحية لعرض هذا القسم.":"You do not have permission to view this section.","معرّف المصدر":"Source ID","رصيد المصدر":"Source balance","عملة الرصيد":"Balance currency","حالة الرصيد":"Balance status","تاريخ الفاتورة":"Invoice date","تاريخ السند":"Voucher date","رقم المرتجع":"Return number","تاريخ المرتجع":"Return date","آخر تحديث":"Last updated","موقع التخزين":"Storage location","بنود إضافية":"Additional lines","سطور المصدر":"Source lines","البيانات الأصلية":"Original data","جارٍ تحميل البيانات المطلوبة من Supabase...":"Loading the requested data from Supabase...","تم تحميل البيانات. جميع السجلات المعروضة للقراءة فقط.":"Data loaded. All displayed records are read-only.","تم الاتصال بقاعدة بيانات الإنتاج وقراءة":"Connected to the production database and read"," سجل في هذا القسم. لا يتم تعديل أي بيانات من هذه الشاشة.":" records in this section. No data is modified from this screen.","جارٍ جلب أعداد السجلات من قاعدة البيانات...":"Fetching record counts from the database...","تعذر عد":"Could not count","حركات دفتر الأستاذ":"Ledger transactions","نجح الاتصال. أعداد السجلات محدثة مباشرة من قاعدة البيانات.":"Connection succeeded. Record counts are up to date from the database.","عدد أرصدة الأصناف":"Item balance count","صافي الكمية":"Net quantity","عدد الأرصدة السالبة":"Negative balance count","إجمالي الكميات السالبة":"Total negative quantities","المخزون حسب المخزن":"Inventory by warehouse","إجمالي الكمية":"Total quantity","تفصيل كل مخزن":"Breakdown per warehouse","آخر تكلفة وحدة":"Last unit cost","قيمة تقديرية":"Estimated value","ملخص أرصدة كل مخزن":"Summary of each warehouse's balances","تفاصيل مواقع التخزين":"Storage location details","مرجع المصدر":"Source reference","مرتجع بيع":"Sales return","مرتجع شراء":"Purchase return","سندات القبض والصرف (":"Receipt and payment vouchers (","دليل الحسابات (":"Chart of accounts (","صافي الحركة":"Net movement","الرصيد المعلن":"Reported balance","دفتر الأستاذ (":"General ledger (","العودة لعرض الكمبيوتر":"Back to desktop view","معاينة عرض الهاتف":"Preview mobile view","أرصدة الالتزامات حتى":"Liability balances as of","بما فيها نتيجة الأعمال حتى التاريخ المحدد":"Including the operating result up to the selected date","المقبوضات والمدفوعات":"Receipts and payments","الأصناف والمخازن":"Items and warehouses","شجرة الحسابات والميزان":"Chart of accounts and trial balance","مساعد بيانات الشركة":"Company data assistant","عرض تفاصيل السند":"View voucher details","طباعة السند / معاينة PDF":"Print voucher / PDF preview","تعديل السند":"Edit voucher","تراجع آمن عن السند":"Safe undo of the voucher","المبيعات عام":"Sales - general","المرجع أو الحساب أو الطرف":"Reference, account or party","إنشاء مرتجع بيع":"Create sales return","إنشاء مرتجع شراء":"Create purchase return","تراجع آمن عن الفاتورة":"Safe undo of the invoice","رقم الفاتورة أو العميل أو الصنف":"Invoice number, customer or item","تبديل عرض الهاتف":"Toggle mobile view","اختيار ألوان البرنامج":"Choose app colours","غير متاح في هذا الإصدار":"Not available in this version","اختر عميلًا أو موردًا محفوظًا في قاعدة البيانات":"Choose a customer or supplier saved in the database","الهالك يحتاج صنفًا ومخزنًا وكمية محفوظين في قاعدة البيانات":"Scrap needs an item, a warehouse and a quantity saved in the database","السند يحتاج طرفًا وحسابًا نقديًا محفوظين في قاعدة البيانات":"The voucher needs a party and a cash account saved in the database","تبديل عرض القائمة":"Toggle list view","هل تريد تسجيل الخروج؟":"Do you want to sign out?","هل تريد الخروج من البرنامج؟":"Do you want to exit the app?","اضغط رجوع مرة أخرى لعرض تأكيد الخروج":"Press back again to confirm exiting","اختيار الأعمدة الظاهرة وحفظها":"Choose the visible columns and save them","تعذر الاتصال بقاعدة البيانات":"Could not reach the database","غير متصل بالإنترنت":"No internet connection","توجد عمليات في انتظار المزامنة":"Operations are waiting to sync","متصل — الحفظ المباشر يعمل":"Online — direct saving is working","جارٍ التحقق من الاتصال":"Checking the connection","الفترة المحددة:":"Selected period:","الحساب الفرعي لازم يكون من نفس نوع وعملة الحساب الرئيسي":"The sub-account must have the same type and currency as its main account","الحساب الرئيسي غير صالح أو يسبب دورة":"The main account is invalid or would create a loop","لم يتم حفظ تعديل الحساب؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة":"The account edit was not saved; the original data was kept and you can retry","تم تعديل الحساب":"Account updated","مثال: منتجات منتهية الصلاحية":"Example: expired products","لم يتم حفظ تعديل المخزن؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة":"The warehouse edit was not saved; the original data was kept and you can retry","تم تعديل موقع التخزين":"Storage location updated","اختر المخزن والصنف واكتب كمية صحيحة":"Choose the warehouse and item and enter a valid quantity","الصنف لا يتبع المخزن المحدد أو أحد فروعه":"The item does not belong to the selected warehouse or one of its branches","لا يمكن حذف هذا النوع من السجلات من هنا":"This type of record cannot be deleted from here","السجلات المستوردة من Manager.io محفوظة ولا يمكن تعديلها أو عكسها":"Records imported from Manager.io are preserved and cannot be edited or reversed","التراجع يتطلب صلاحية المخزون وصلاحية القسم المرتبط بالحركة":"Undo requires the inventory permission and the permission of the section linked to the transaction","الحركة غير موجودة أو محمية كسجل تاريخي":"The transaction does not exist or is protected as a historical record","لا تملك صلاحية التراجع عن هذه الحركة":"You do not have permission to undo this transaction","تم التراجع عن هذه الحركة بالفعل":"This transaction has already been undone","لا يمكن عكس الفاتورة قبل عكس سندات القبض أو الدفع المرتبطة بها":"The invoice cannot be reversed before reversing its linked receipt or payment vouchers","لا يمكن عكس أمر الإنتاج قبل عكس فواتير الشراء والهالك المرتبط به":"The production order cannot be reversed before reversing its linked purchase invoices and scrap","تعذر عكس المخزون لأن أحد الأصناف المرتبطة غير موجود":"Could not reverse the inventory because one of the linked items does not exist","عكس آمن للحركة":"Safe reversal of the transaction","تعذر حفظ التراجع؛ تمت إعادة الحركة وأثرها دون فقد التعديلات الأخرى":"The undo could not be saved; the transaction and its effect were restored without losing other edits","تم إنشاء حركة عكسية":"A reversing transaction was created"," والاحتفاظ بالحركة الأصلية في سجل التدقيق":" while keeping the original transaction in the audit log","ابحث باسم العميل أو المورد":"Search by customer or supplier name","ابحث باسم الطرف":"Search by party name","ابحث باسم الصنف":"Search by item name","ابحث باسم المادة":"Search by material name","ابحث باسم المخزن":"Search by warehouse name","اكتب الاسم للاختيار":"Type the name to select","التعليمات":"Instructions","طريقة الاستخدام":"How to use","كل ورقة تمثل قائمة داخل البرنامج، بأسماء الأوراق والأعمدة الظاهرة للمستخدم.":"Each sheet represents a list inside the app, with the sheet and column names the user sees.","الاستيراد الكامل":"Full import","اختر نسخة كاملة لكل بيانات الشركة والشاشات ثم ارفع الملف بعد تعبئته.":"Choose a full copy of all company data and screens, then upload the file after filling it in.","الحقول المركبة":"Composite fields","الحقول متعددة التفاصيل تُكتب بصيغة JSON صحيحة داخل الخلية.":"Multi-detail fields are written as valid JSON inside the cell.","توجد خريطة ربط مخفية للمسميات؛ لا تعدّل أوراق الربط المخفية.":"A hidden label mapping exists; do not edit the hidden mapping sheets.","قالب_نقل_بيانات_الشركة.xlsx":"company_data_transfer_template.xlsx","تم إنشاء قالب نقل البيانات بمسميات واضحة":"The data transfer template was created with clear labels","تعذر إنشاء القالب؛ تحقق من الاتصال لتحميل مكتبة Excel":"Could not create the template; check the connection to load the Excel library","تعذر قراءة الملف (ملفات Excel تحتاج اتصالًا لتحميل مكتبة القراءة)":"Could not read the file (Excel files need a connection to load the reader library)","تم تصدير نسخة الشركة الكاملة بمسميات واضحة":"The full company copy was exported with clear labels","تعذر تصدير النسخة الكاملة؛ تحقق من الاتصال":"Could not export the full copy; check the connection","الملف ليس نسخة كاملة أو قالب نقل صادرًا من النظام":"The file is not a full copy or a transfer template produced by the system","خريطة ربط أعمدة الملف غير سليمة":"The file's column mapping is not valid","النسخة ناقصة: لا توجد ورقة":"The copy is incomplete: missing sheet","بيانات إعدادات النسخة غير سليمة":"The copy's settings data is not valid","لم يتم تجهيز ملف الاستيراد":"The import file was not prepared","تم استيراد بيانات الشركة بالكامل؛ راجع الاتصال حتى يكتمل الحفظ السحابي":"All company data was imported; check the connection so the cloud save completes","ترتيب العرض":"Display order","الأدوات والتشغيل":"Tools and operations","رقم التسجيل الضريبي":"Tax registration number"});
Object.assign(EN,{"الحساب البنكي":"Bank account","الحساب البنكي (EGP)":"Bank account (EGP)","الحساب رئيسي":"Main account","الحساب الرئيسي (اختياري)":"Main account (optional)","تكلفة البضاعة المباعة":"Cost of goods sold","العملاء (مدينون)":"Customers (debitors)","الموردون (دائنون)":"Suppliers (creditors)","القوائم المالية الكاملة":"Full financial statements","رصيد افتتاحي — النقدية ورأس المال":"Opening balance — cash and capital","معرض البيع":"Sales showroom","قبض نقدية":"Cash receipt","دفع نقدية":"Cash payment","تحصيل نقدي":"Cash collection","إظهار أو إخفاء الحسابات الفرعية":"Show or hide sub-accounts","إظهار أو إخفاء الحسابات الفرعية لـ الأصول":"Show or hide sub-accounts of assets","إظهار أو إخفاء الحسابات الفرعية لـ الإيرادات":"Show or hide sub-accounts of revenue","إظهار أو إخفاء الحسابات الفرعية لـ الالتزامات":"Show or hide sub-accounts of liabilities","إظهار أو إخفاء الحسابات الفرعية لـ المصروفات":"Show or hide sub-accounts of expenses","إظهار أو إخفاء الحسابات الفرعية لـ حقوق الملكية":"Show or hide sub-accounts of equity","تراجع آمن عن الحركة":"Safe undo of the transaction","تراجع آمن عن أمر الإنتاج":"Safe undo of the production order","تراجع آمن عن السند":"Safe undo of the voucher","تراجع آمن عن الفاتورة":"Safe undo of the invoice","تراجع عن القيد":"Undo the entry","صرف خامات للإنتاج":"Issue raw materials for production","إضافة تكلفة غير مخزونة":"Add non-stocked cost","إنشاء مرتجع بيع":"Create sales return","اكتب سؤالك هنا":"Type your question here","العملاء والموردون":"Customers and suppliers","الفواتير والمرتجعات":"Invoices and returns","المقبوضات والمدفوعات":"Receipts and payments","تسليم للمخزن":"Deliver to warehouse","تعديل":"Edit","تعديل أمر الإنتاج":"Edit production order","تعديل اسم الحساب":"Edit account name","تعديل البيانات":"Edit details","تعديل الحركة":"Edit transaction","تعديل الحساب":"Edit account","تعديل السند":"Edit voucher","تعديل الصنف":"Edit item","تعديل الفاتورة":"Edit invoice","تعديل القيد":"Edit entry","تعديل الموظف والصلاحيات":"Edit employee and permissions","تفاصيل الأمر كاملة":"Full order details","حفظ":"Save","طباعة أمر الإنتاج":"Print production order","طباعة الأمر":"Print order","طباعة السند / معاينة PDF":"Print voucher / PDF preview","طباعة باركود":"Print barcode","طباعة باركود الأمر":"Print order barcode","طباعة ملصقات الباركود":"Print barcode labels","عرض":"View","عرض البيانات وكشف الحساب":"View details and statement","عرض الفاتورة / طباعة / PDF":"View invoice / print / PDF","عرض الموظف وتعديل بياناته":"View employee and edit details","عرض تفاصيل الحركة":"View transaction details","عرض تفاصيل السند":"View voucher details","عرض تفاصيل القيد":"View entry details","عرض تفاصيل المواد والتكاليف":"View materials and cost details","عرض توزيع المخزون":"View inventory distribution","عرض حركة الصنف":"View item movement","فتح تفاصيل العملاء":"Open customer details","فتح تفاصيل الموردون":"Open supplier details","فتح تفاصيل النقدية والبنوك":"Open cash and bank details","فتح تفاصيل صافي الربح":"Open net profit details","فتح حركات الإيرادات":"Open revenue transactions","فتح حركات المصروفات":"Open expense transactions","فتح حركة إيرادات أخرى":"Open other revenue transactions","فتح حركة الإيجارات":"Open rent transactions","فتح حركة الحساب الإيرادات":"Open revenue account transactions","فتح حركة الحساب المصروفات":"Open expense account transactions","فتح حركة الرواتب والأجور":"Open payroll transactions","فتح حركة المبيعات":"Open sales transactions","فتح حركة المرافق والخدمات":"Open utilities and services transactions","فتح حركة تكاليف صناعية غير مباشرة":"Open manufacturing overhead transactions","فتح حركة تكلفة البضاعة المباعة":"Open cost of goods sold transactions","فتح حركة فقد/هالك المخزون":"Open inventory loss / scrap transactions","فتح حركة مصاريف بنكية وعمولات":"Open bank charges and commissions transactions","فتح حركة مصروف الإهلاك":"Open depreciation expense transactions","فتح حركة مصروفات عمومية":"Open general expenses transactions","إنتاج تحت التشغيل":"Work in progress","إيرادات أخرى":"Other revenue","الإيجارات":"Rent","الرواتب والأجور":"Salaries and wages","المرافق والخدمات":"Utilities and services","النقدية بالصندوق":"Cash on hand","النقدية بالصندوق (EGP)":"Cash on hand (EGP)","تكاليف صناعية غير مباشرة":"Manufacturing overhead","ضريبة القيمة المضافة (مخرجات)":"VAT (output)","ضريبة القيمة المضافة (مدخلات)":"VAT (input)","فقد/هالك المخزون":"Inventory loss / scrap","مصاريف بنكية وعمولات":"Bank charges and commissions","مصروف الإهلاك":"Depreciation expense","مصروفات عمومية":"General expenses","مدير الشركة":"Company manager","مدير الشركة":"Factory manager","قائمة الدخل والمركز المالي وميزان المراجعة في شاشات مترابطة، مع احتساب القيم من السجلات الفعلية.":"Income statement, financial position and trial balance in linked screens, with values calculated from actual records.","عرض القوائم المالية":"View financial statements"});
Object.assign(EN,{"حساب رئيسي":"Main account","حساب رئيسي (اختياري)":"Main account (optional)","رئيسي":"Main"});
const ENX={"هالك":"Scrap","كشف":"Statement","خروج":"Sign out","مستند":"Document","تسليم":"Deliver","بند":"Line","ملاحظات":"Notes","صنف":"Item","رمز":"Code","مخزن":"Warehouse","موديل":"Model","شراء":"Purchase","تكلفة":"Cost","بيع":"Sale","رصيد":"Balance","لون":"Colour","مقاس":"Size","موبايل":"Mobile","تليفون":"Telephone","هاتف":"Phone","صفة":"Type","تعامل":"Dealing","محافظة":"Governorate","مدينة":"City","عنوان":"Address","المخازن":"Warehouses","العملات":"Currencies","المعرّف":"Identifier","العامل":"Worker","الأجر":"Wage","القسم":"Section","عمود":"Column","إجمالي":"Total","إظهار":"Show","موقوف":"Inactive","نشط":"Active","الأجور":"Wages","المنفذ":"Performed by","الهاتف":"Phone","الوصف":"Description","الشركة":"Company","السند":"Voucher","التصنيع":"Manufacturing","تنبيهات":"Alerts","الإنتاج":"Production","جديدة":"New","الاتجاه":"Direction","المرتجع":"Return","البيانات":"Data","المصدر":"Source","قبض":"Receipt","صرف":"Payment","إغلاق":"Close","القبض":"Receipt","الدفع":"Payment","التوافق":"Compatibility","تعليمات":"Instructions","البيع":"Sale","بالرصيد":"By balance","الرصيد":"Balance","المخزون":"Inventory","بالبيع":"By sale","للبيع":"For sale","الشراء":"Purchase","بالشراء":"By purchase","التكلفة":"Cost","بالتكلفة":"At cost","الأصناف":"Items","المصروفات":"Expenses","الإيرادات":"Revenue","الخصم":"Discount","الكمية":"Quantity","السعر":"Price","الإجمالي":"Total","الملاحظات":"Notes","المخزن الرئيسي":"Main warehouse","فرعي":"Branch","الفرع":"Branch","الحساب":"Account","الحسابات":"Accounts","القيد":"Entry","القيود":"Entries","السندات":"Vouchers","الفاتورة":"Invoice","الفواتير":"Invoices","العميل":"Customer","المورد":"Supplier","الموظف":"Employee","الموظفون":"Employees","التقارير":"Reports","الأرباح":"Profit","الخسائر":"Losses","الميزانية":"Balance sheet","الأصول":"Assets","الالتزامات":"Liabilities","حقوق الملكية":"Equity","المدفوعات":"Payments","المقبوضات":"Receipts"};


/* Runtime dependencies restored for the extracted screen modules. */
const EMP_PERMISSION_TEMPLATES={
 sales:["cust","sale","sret","rc","edit"],
 purchasing:["supp","pur","pret","stock","edit"],
 warehouse:["stock","edit"],
 production:["prod","stock","edit"],
 accountant:["bank","rc","py","coa","je","rep","tl","edit"],
 viewer:["rep","tl"],
 operations:["cust","supp","sale","sret","pur","pret","stock","prod","bank","rc","py","rep","tl","edit"]
};
let managerImportState={businesses:[],selected:null,lastResult:null};
let factoryProductionSelection="";
let FACTORY_STOCK_SCAN_STREAM=null,FACTORY_STOCK_SCAN_ACTIVE=false;
const dlines=t=>fdoc(t).flatMap(d=>d.lines.map(l=>[sd(d),d.no,pn(d.pid),CT[d.cat],l.name,l.v,l.unit||"",qf(l.qty),f(l.price),f(l.qty*l.price),l.note||""])),to_=()=>R.to||td(),DH=["وقت التسجيل","الرقم","الطرف","التبويب","الصنف","لون / مقاس","الوحدة","الكمية","السعر","الإجمالي","البيان"];
let PVR={rows:[],cols:[]};
const PD={"الطرف":(d,l)=>pn(d.pid),"الصنف":(d,l)=>l.name,"التصنيف":d=>CT[d.cat],"النوع (المخزن)":(d,l)=>whn((it_(l.iid)||{}).wh)||"بند حر","الوحدة":(d,l)=>l.unit||"-","اللون":(d,l)=>l.v.split(" / ")[0],"المقاس":(d,l)=>l.v.split(" / ")[1]||"-","اليوم":d=>dfm(d.date),"الشهر":d=>d.date.slice(0,7),"التاريخ":d=>dfm(d.date),"رقم الفاتورة":d=>d.no,"الكمية":(d,l)=>qf(l.qty),"سعر الوحدة":(d,l)=>f(l.price),"الإجمالي":(d,l)=>f(l.qty*l.price),"التكلفة":(d,l)=>f(l.qty*(l.cost||0)),"الربح":(d,l)=>f(l.qty*(l.price-(l.cost||0)))};

function factoryCoaChildren(id){return (S.accts||[]).filter(a=>String(a.parentId||"")===String(id));}

function factoryCoaTreeBalance(a,seen){seen=seen||new Set();if(seen.has(String(a.id)))return 0;seen.add(String(a.id));return bal(a.id,"",td())+factoryCoaChildren(a.id).reduce((sum,ch)=>sum+factoryCoaTreeBalance(ch,seen),0);}

function showProductionDetails(id){factoryProductionSelection=String(id);render();}

function renderProductionDetails(o){
 const materials=(o.mats||[]).map(m=>{const item=it_(m.iid)||{},warehouseId=m.wh||item.wh||0,cost=Number(m.cost)||((item.id?avAt(item,warehouseId):0)*(Number(m.qty)||0));return '<tr><td class="factory-warehouse-column">'+factoryEsc(warehouseId?whName(warehouseId):"—")+'</td><td>'+factoryEsc(item.name||"صنف غير موجود")+'</td><td>'+qf(m.qty||0)+' '+factoryEsc(item.unit||"")+'</td><td>'+f(cost)+'</td></tr>';}).join("");
 const extras=(o.x||[]).map(x=>'<tr><td>—</td><td>'+factoryEsc(an(x.a))+' — '+factoryEsc(x.note||"تكلفة إضافية")+'</td><td>—</td><td>'+f(x.amt||0)+'</td></tr>').join("");
 const purchases=(S.docs||[]).filter(d=>d.t==="pur"&&String(d.dest)===String(o.id)).map(d=>'<tr><td>مشتريات</td><td>فاتورة شراء '+factoryEsc(d.no)+'</td><td>—</td><td>'+f(d.total)+'</td></tr>').join("");
 const quantity=Number(o.st)===2?(o.rec||[]).reduce((n,r)=>n+(Number(r.qty)||0),0):poQty(o);
 return '<section class="card factory-production-detail"><div class="factory-panel-head"><b>تفاصيل المواد والتكاليف — '+factoryEsc(o.no)+'</b><span>'+factoryEsc(pnm(o))+' · '+qf(quantity)+' قطعة</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th class="factory-warehouse-column">المخزن الفرعي</th><th>الصنف / بند التكلفة</th><th>الكمية المصروفة</th><th>التكلفة (ج.م)</th></tr></thead><tbody>'+(materials+extras+purchases||'<tr><td colspan="4" class="mu">لا توجد مواد أو تكاليف مسجلة لهذا الأمر</td></tr>')+'</tbody></table></div><div class="row factory-production-actions">'+(can("edit")?(o.st==0?'<button type="button" onclick="adv('+jsArg(String(o.id))+')">بدء التنفيذ</button>':o.st==1?'<button type="button" onclick="rcvForm('+jsArg(String(o.id))+')">تسليم للمخزن</button>':'')+'<button type="button" class="g" onclick="xForm('+jsArg(String(o.id))+')">إضافة تكلفة غير مخزونة</button>':'')+'<button type="button" class="g" onclick="poLb('+jsArg(String(o.id))+')">طباعة باركود</button><button type="button" class="g" onclick="poPrint('+jsArg(String(o.id))+')">طباعة الأمر</button><button type="button" class="g" onclick="poView('+jsArg(String(o.id))+')">تفاصيل الأمر كاملة</button></div></section>';
}

function exportCashMovements(){const table=(ACT||document).querySelector(".factory-cash-movements table");if(!table){toast("لا يوجد جدول حركة لتصديره");return;}xl(table,[...table.querySelectorAll("tr")].filter(row=>row.querySelector("td")));}

function printAllStockLabels(){
 const labelsToPrint=[];
 (S.items||[]).forEach(item=>{const variants=Object.keys(item.st||{});if(!variants.length)variants.push("-");variants.forEach(variant=>{const qty=Number((item.st||{})[variant])||0;labelsToPrint.push({c:codeFor(item.id,variant),t:item.name,s:[item.model,variant!=="-"?variant:"",qf(qty)+" "+(item.unit||"وحدة")].filter(Boolean).join(" · ")});});});
 if(!labelsToPrint.length){toast("لا توجد أصناف لطباعة ملصقاتها");return;}
 Promise.resolve(sv()).then(()=>labels(labelsToPrint));
}

function stockScanStop(){FACTORY_STOCK_SCAN_ACTIVE=false;if(FACTORY_STOCK_SCAN_STREAM){FACTORY_STOCK_SCAN_STREAM.getTracks().forEach(track=>track.stop());FACTORY_STOCK_SCAN_STREAM=null;}const video=$("#stock-scan-video");if(video)video.srcObject=null;}

function stockScanOpen(){stockScanStop();sh('<div class="ph"><h3>مسح باركود صنف المخزون</h3><button type="button" class="g" onclick="stockScanStop();cl()">إغلاق</button></div><div class="card"><p class="mu">وجّه الكاميرا إلى الباركود أو اكتب الكود يدويًا للبحث في الأصناف.</p><div class="row"><input id="stock-scan-code" dir="ltr" placeholder="كود الصنف أو الباركود"><button type="button" onclick="stockScanFind()">بحث</button><button type="button" class="g" onclick="stockScanCamera()">تشغيل الكاميرا</button></div><video id="stock-scan-video" playsinline muted style="display:none;width:100%;max-height:320px;border-radius:10px;background:#000"></video><p id="stock-scan-status" class="mu" role="status">الكاميرا اختيارية؛ يمكنك إدخال الكود يدويًا.</p></div>');}

function stockScanFind(){const code=String($("#stock-scan-code")?.value||"").trim();if(!code){toast("اكتب أو امسح كود الصنف أولًا");return;}const match=(S.codes||[]).find(x=>String(x.code||"").toLowerCase()===code.toLowerCase()),item=(S.items||[]).find(x=>String(x.sku||"").toLowerCase()===code.toLowerCase()||String(x.barcode||"").toLowerCase()===code.toLowerCase())||(match?it_(match.iid):null);if(!item){toast("لم يتم العثور على صنف بهذا الباركود");return;}stockScanStop();drillItem(item.id);}

async function stockScanCamera(){
 if(!window.BarcodeDetector||!navigator.mediaDevices?.getUserMedia){const status=$("#stock-scan-status");if(status)status.textContent="هذا المتصفح لا يدعم المسح بالكاميرا؛ اكتب الباركود يدويًا.";return;}
 try{stockScanStop();const video=$("#stock-scan-video"),status=$("#stock-scan-status");FACTORY_STOCK_SCAN_STREAM=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});FACTORY_STOCK_SCAN_ACTIVE=true;video.srcObject=FACTORY_STOCK_SCAN_STREAM;video.style.display="block";await video.play();if(status)status.textContent="جارٍ البحث عن الباركود...";const detector=new BarcodeDetector();const detect=async()=>{if(!FACTORY_STOCK_SCAN_ACTIVE||!video.isConnected){stockScanStop();return;}try{const found=await detector.detect(video);if(found.length){const input=$("#stock-scan-code");if(input)input.value=found[0].rawValue;stockScanStop();stockScanFind();return;}}catch(error){}if(FACTORY_STOCK_SCAN_ACTIVE)setTimeout(detect,250);};detect();}
 catch(error){stockScanStop();const status=$("#stock-scan-status");if(status)status.textContent="تعذر فتح الكاميرا. راجع إذن الكاميرا أو أدخل الكود يدويًا.";}
}

function stockMovementChooser(){sh('<h3>عرض حركة صنف</h3><label>اختر الصنف</label><select id="stock-movement-item">'+U(S.items||[],item=>'<option value="'+factoryEsc(item.id)+'">'+factoryEsc(item.name)+'</option>')+'</select><div class="row"><button type="button" onclick="openStockMovement()">عرض الحركة</button>'+bk+'</div>');}

function openStockMovement(){const id=Number($("#stock-movement-item")?.value);if(!id){toast("اختر صنفًا أولًا");return;}drillItem(id);}


/* Shared table export action used by extracted screen modules. */
function exportActiveTable(selector){const table=(ACT||document).querySelector(selector||"table.l");if(!table){toast("لا يوجد جدول لتصديره");return;}xl(table,[...table.querySelectorAll("tr")].filter(row=>row.querySelector("td")));}
function factoryExportFilterTable(key){
 const screen=String(key||"");
 if(screen==="statements"){
  const root=ACT||document,tables=[...root.querySelectorAll(".factory-statements-grid section table.l")];
  if(!tables.length){toast("لا توجد قوائم لتصديرها");return;}
  return xlMany(tables.map((table,index)=>({table,title:table.closest("section")?.querySelector("h3")?.textContent||("قائمة "+(index+1))})),"financial_statements.csv");
 }
 if(screen==="cust"||screen==="supp"){
  if(typeof exportPartnerTable==="function")return exportPartnerTable();
 }
 if(screen==="coa"){
  if(typeof exportTrialBalance==="function")return exportTrialBalance();
 }
 if(screen.startsWith("d")||screen.startsWith("v")){
  if(typeof factoryExportCurrentScreenExcel==="function")return factoryExportCurrentScreenExcel();
 }
 return exportActiveTable("table.l");
}



/* Business mutations remain in the application layer; UI forms call these stable actions. */
function factorySaveAcc(c){const n=$("#bn").value.trim(),type=c?"A":$("#bt").value,parent=$("#bp")?.value||null,cur=$("#bcu").value||"EGP";if(!n){toast("اكتب اسم الحساب");return}if(S.accts.some(a=>a.name===n)){toast("يوجد حساب بنفس الاسم");return}const p=parent?ac_(parent):null;if(parent&&(!p?.id||p.t!==type||cur_(p)!==cur)){toast("الحساب الفرعي لازم يكون من نفس نوع وعملة الحساب الرئيسي");return}if(!guard())return;const a=mk(uid(),c?"1"+String(S.accts.length+100):($("#bc").value||"9"+S.accts.length),n,type,"",c||$("#bk").checked?1:0);a.cur=cur;a.parentId=parent;S.accts.push(a);sv();toast("تم حفظ الحساب");cl();}
saveAcc=factorySaveAcc;

async function factorySaveAccName(id){if(!can("edit"))return;const a=ac_(id),n=$("#an2").value.trim(),parent=$("#ap2").value||null;if(!a.id||!n)return;if(S.accts.some(x=>String(x.id)!==String(id)&&x.name===n)){toast("يوجد حساب بنفس الاسم");return}if(parent){const p=ac_(parent);if(!p.id||p.t!==a.t||cur_(p)!==cur_(a)||accountDescendants(id).some(x=>String(x.id)===String(parent))){toast("الحساب الرئيسي غير صالح أو يسبب دورة");return}}if(!guard())return;const previous={name:a.name,parentId:a.parentId};a.name=n;a.parentId=parent;const saved=await sv();if(!saved){a.name=previous.name;a.parentId=previous.parentId;toast("لم يتم حفظ تعديل الحساب؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة");return}toast("تم تعديل الحساب");cl();}
saveAccName=factorySaveAccName;

function factoryAddWh(){
 const n=$("#wn").value.trim(),parent=$("#wnparent")?.value||null;
 if(!n)return;
 if(S.wh.some(w=>w.name===n&&String(w.parentId||"")===String(parent||""))){
  toast("المخزن موجود بالفعل تحت نفس المستوى");return;
 }
 if(!guard())return;
 S.wh.push({id:uid(),name:n,parentId:parent});

 toast("تمت إضافة المخزن");
 cl();
}
addWh=factoryAddWh;

/* Reversal is append-only: original ledger and stock movements remain, and compensating rows are posted. */
delRef=factoryDelRef;

