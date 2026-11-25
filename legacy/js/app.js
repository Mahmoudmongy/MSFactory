
const $g=s=>document.querySelector(s),$=s=>(ACT||document).querySelector(s),p2=n=>String(n).padStart(2,"0"),f=n=>{const v=Number(n||0);
 // Screens trim trailing zeros; report screens keep two decimals only when the
 // value actually has a fraction, so whole amounts never show a decimal point.
 if(isReportView())return v.toLocaleString('en-US',Number.isInteger(v)?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2});
 return v.toLocaleString('en-US',{maximumFractionDigits:2});},
qf=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:3}),uid=()=>Date.now()+Math.floor(Math.random()*1e5),pad=n=>String(n).padStart(4,"0"),U=(a,fn)=>a.map(fn).join("");
const isReportView=()=>typeof CUR!=='undefined'&&!!CUR&&(CUR.sid==='rep'||CUR.sid==='fin'||CUR.sid==='st');
const lday=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,td=()=>lday(new Date());
const fts=t=>{const d=new Date(t);let h=d.getHours();const ap=h>=12?"PM":"AM";h=h%12||12;return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()} ${p2(h)}:${p2(d.getMinutes())} ${ap}`},dfm=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"")?s.split("-").reverse().join("/"):(s||""),sd=x=>dfm(x.date||x.d||(x.ts?lday(new Date(x.ts)):""));
const rng=k=>{const t=td(),d=new Date();d.setDate(d.getDate()-((d.getDay()+1)%7));return k=="d"?[t,t]:k=="w"?[lday(d),t]:[t.slice(0,8)+"01",t]},prs=fn=>U([["d","اليوم"],["w","هذا الأسبوع"],["m","هذا الشهر"]],x=>`<button class="g" onclick="${fn}('${x[0]}')">${x[1]}</button>`);
const partnerFormRoot=()=>document.getElementById("partner-form-dialog")||ACT||document;
const GEO0={"القاهرة":["القاهرة الجديدة","مدينة نصر","المعادي","شبرا","مصر الجديدة"],"الجيزة":["الدقي","6 أكتوبر","الشيخ زايد","الهرم","إمبابة"],"الإسكندرية":["المنتزه","سموحة","العجمي","برج العرب"],"الدقهلية":["المنصورة","ميت غمر","السنبلاوين","طلخا"],"الشرقية":["الزقازيق","العاشر من رمضان","بلبيس","فاقوس"],"القليوبية":["بنها","شبرا الخيمة","قليوب","العبور"],"الغربية":["طنطا","المحلة الكبرى","كفر الزيات"],"المنوفية":["شبين الكوم","السادات","منوف"],"البحيرة":["دمنهور","كفر الدوار","رشيد"],"كفر الشيخ":["كفر الشيخ","دسوق"],"دمياط":["دمياط","دمياط الجديدة","رأس البر"],"بورسعيد":["بورسعيد","بورفؤاد"],"الإسماعيلية":["الإسماعيلية","التل الكبير"],"السويس":["السويس"],"الفيوم":["الفيوم","سنورس"],"بني سويف":["بني سويف","الواسطي"],"المنيا":["المنيا","ملوي","مغاغة"],"أسيوط":["أسيوط","ديروط"],"سوهاج":["سوهاج","جرجا"],"قنا":["قنا","نجع حمادي"],"الأقصر":["الأقصر","إسنا"],"أسوان":["أسوان","كوم أمبو"],"البحر الأحمر":["الغردقة","سفاجا"],"الوادي الجديد":["الخارجة","الداخلة"],"مطروح":["مرسى مطروح","العلمين"],"شمال سيناء":["العريش"],"جنوب سيناء":["شرم الشيخ","الطور"]};
const mk=(id,code,name,t,k,cash)=>({id,code,name,t,k:k||"",cash:cash||0,cur:"EGP"});
function seed(){const d0=td(),n0=Date.now(),op=(a,dr,cr)=>({d:d0,ts:n0,ref:"JE-0001",desc:"رصيد افتتاحي",a,dr,cr,pid:0,src:"je"});
const s={name:"MS Factory",logo:"",pct:{w:20,r:40},geo:JSON.parse(JSON.stringify(GEO0)),per:{from:d0.slice(0,4)+"-01-01",to:d0},hide:[],
accts:[mk(1,"1001","الخزنة","A","",1),mk(2,"1002","بنك","A","",1),mk(3,"1003","فودافون كاش","A","",1),mk(4,"1100","العملاء","A","ar"),mk(5,"1200","المخزون","A","inv"),mk(6,"1250","تحت التصنيع","A","wip"),mk(7,"2100","الموردون","L","ap"),mk(8,"3001","رأس المال","Q","cap"),mk(9,"4100","المبيعات","I","sales"),mk(10,"5100","تكلفة المبيعات","X","cogs"),mk(11,"5200","مصروفات التصنيع لدى الغير","X"),mk(12,"5210","نثريات إنتاج","X"),mk(13,"5300","هالك مخزن","X","waste"),mk(14,"5400","مصروفات تحويل بنك","X"),mk(15,"5410","مصروفات فودافون كاش","X"),mk(16,"5500","مصروفات شحن","X"),mk(17,"5600","دعاية وإعلان","X"),mk(18,"5150","خصومات المبيعات","X","sdisc"),mk(19,"4200","خصومات المشتريات","I","pdisc")],
wh:[{id:1,name:"قماش"},{id:2,name:"مستلزمات"},{id:3,name:"منتج نهائي"}],
items:[{id:1,name:"قماش جيرسي",sku:"FB001",wh:1,unit:"متر",buy:90,retail:0,wholesale:0,img:"",st:{"أبيض":120},val:10800},{id:2,name:"زراير",sku:"AC001",wh:2,unit:"قطعة",buy:2,retail:0,wholesale:0,img:"",st:{"-":500},val:1000},{id:3,name:"تيشيرت",sku:"TS001",wh:3,unit:"قطعة",buy:120,retail:250,wholesale:190,img:"",st:{"أبيض / M":20},val:2400}],
partners:[{id:1,name:"عميل قطاعي (نقدي)",phone:"",c:1,s:0,type:"r",gov:"",city:"",adr:""},{id:2,name:"محلات الأمل",phone:"01000000000",c:1,s:1,type:"w",gov:"القاهرة",city:"شبرا",adr:"شارع الترعة"},{id:3,name:"شركة النسيج الحديثة",phone:"",c:0,s:1,type:"w",gov:"الغربية",city:"المحلة الكبرى",adr:""}],
docs:[],po:[],vch:[],wo:[],codes:[],je:[{no:"JE-0001",date:d0,ts:n0,desc:"رصيد افتتاحي"}],emp:[],mv:[],L:[op(1,50000,0),op(2,150000,0),op(5,14200,0),op(8,0,214200)]};
s.items.forEach(i=>Object.entries(i.st).forEach(([v,q])=>s.mv.push({d:d0,ts:n0,iid:i.id,v,q,val:q*i.buy,ref:"رصيد افتتاحي",pid:0})));return s}
let S=seed(); // Legacy local snapshots are intentionally ignored; Supabase hydrates the state.
const SYS_ACCOUNTS=(S.accts||[]).map(x=>({...x}));
window.__factoryDatabaseFirst=true;
window.__factoryGetState=()=>S;
window.__factoryReplaceArrays=(data)=>{if(!data||typeof data!=="object")return;for(const [k,v] of Object.entries(data)){if(Array.isArray(v))S[k]=v;else if(k==="__meta"&&v&&typeof v==="object"){Object.assign(S,v);S.__hydrated=true;}}cachePublicFactoryBranding();try{render()}catch(e){}};
const sv=()=>{try{S.pend=(S.pend||0)+1;if(window.__factoryDatabaseFirstFailed&&navigator.onLine){alert("تعذر الاتصال بقاعدة البيانات. لم يتم تأكيد حفظ العملية؛ حاول مرة أخرى بعد عودة الاتصال.");return Promise.resolve(false);}if(window.__factoryDatabaseFirstReady&&typeof window.__factoryPersistState==="function"){return Promise.resolve(window.__factoryPersistState(S)).then(result=>result!==false).catch(e=>{console.error("Database save failed:",e);alert(arError(e, "تعذر حفظ التغييرات في قاعدة البيانات"));return false;});}else if(!navigator.onLine){localStorage.setItem("mgr6",JSON.stringify(S));localStorage.setItem("mgr6-sync-pending",JSON.stringify({at:Date.now(),pend:S.pend}));return Promise.resolve(true);}else{alert("البرنامج لسه بيجهز الاتصال بقاعدة البيانات. انتظر لحظات ثم أعد المحاولة.");return Promise.resolve(false);}}catch(e){console.error("State save failed:",e);return Promise.resolve(false)}};
const FACTORY_SAVE_LOCKS=new Set();
function lockFactorySave(key){if(FACTORY_SAVE_LOCKS.has(key))return false;FACTORY_SAVE_LOCKS.add(key);return true}
function unlockFactorySave(key){FACTORY_SAVE_LOCKS.delete(key)}
function captureFactoryFormInputs(root=CUR?.el||document){return [...root.querySelectorAll("input,select,textarea")].map(el=>({el,value:el.value,checked:el.checked,afterValue:el.value,afterChecked:el.checked}))}
function markFactoryFormInputs(snapshot){snapshot.forEach(x=>{x.afterValue=x.el.value;x.afterChecked=x.el.checked})}
function restoreFactoryFormInputs(snapshot){snapshot.forEach(x=>{if(!x.el.isConnected)return;if(x.el.value===x.afterValue)x.el.value=x.value;if(x.el.type==="checkbox"&&x.el.checked===x.afterChecked)x.el.checked=x.checked})}
async function persistFactoryMutation(rollback){try{if(await sv()===true)return true;rollback?.();return false}catch(error){console.error("Factory operation rollback:",error);rollback?.();return false}}
function rollbackFactoryRows(ledgerRows=[],moveRows=[]){ledgerRows.forEach(row=>{const index=S.L.indexOf(row);if(index>=0)S.L.splice(index,1)});moveRows.forEach(move=>{const index=S.mv.indexOf(move);if(index<0)return;S.mv.splice(index,1);const item=it_(move.iid);if(item){item.st=item.st||{};item.st[move.v]=(Number(item.st[move.v])||0)-Number(move.q||0);item.val=(Number(item.val)||0)-Number(move.val||0)}})}
const TN={sale:"فاتورة بيع",pur:"فاتورة شراء",sret:"إشعار دائن (مرتجع بيع)",pret:"إشعار مدين (مرتجع شراء)"},PF={sale:"SA",pur:"PU",sret:"SR",pret:"RP"},CT={mfg:"تصنيع",sup:"مشتريات"},TT={A:"الأصول",L:"الالتزامات",Q:"حقوق الملكية",I:"الإيرادات",X:"المصروفات"};
/* ===== ledger + stock core ===== */
const ACCOUNT_AR={"Accounts receivable":"العملاء","Accounts payable":"الموردون","Cash & cash equivalents":"النقدية وما في حكمها","Cash and cash equivalents":"النقدية وما في حكمها","Inventory":"المخزون","Inventory - cost":"تكلفة المخزون","Sales":"المبيعات","Cost of sales":"تكلفة المبيعات","Retained earnings":"الأرباح المحتجزة","Owners equity":"حقوق الملكية"},accountLabel=a=>!LANGEN?(ACCOUNT_AR[a?.name]||a?.name||""):(a?.name||"");
const ak=k=>{let a=S.accts.find(x=>x.k==k);if(!a){const t=SYS_ACCOUNTS.find(x=>x.k==k);if(!t)throw new Error("الحساب الافتراضي غير معروف: "+k);a={...t,id:uid()};S.accts.push(a)}return a.id},ac_=id=>S.accts.find(a=>a.id==id)||{},an=id=>accountLabel(ac_(id)),nat=a=>"AX".includes(a.t)?1:-1;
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
function factoryHasAccountMovement(id,from,to){
 return (ledgerByAccount().get(String(id))||[]).some(l=>
  (!from||l.d>=from)&&(!to||l.d<=to)&&
  (Math.abs(Number(l.dr)||0)>1e-9||Math.abs(Number(l.cr)||0)>1e-9)
 );
}
function factoryStatementAccountVisible(account,balance,from,to){
 return Math.abs(Number(balance)||0)>1e-9||factoryHasAccountMovement(account.id,from,to);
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
function ensureItem(name,wh,unit,buy){name=canonicalItemName(name);let i=S.items.find(x=>x.name==name&&x.wh==wh)||S.items.find(x=>x.name==name);if(!i){const itemId=uid();i={id:itemId,cloudId:String(itemId),name,sku:"IT"+itemId.toString(36).toUpperCase(),wh,unit:unit||"قطعة",buy:buy||0,retail:0,wholesale:0,img:"",st:{},val:0};S.items.push(i)}return i}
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
const CLOUD_SCREEN_PERMISSIONS={statements:"reports",sale:"invoices",sret:"invoices",pur:"invoices",pret:"invoices",rc:"invoices",py:"invoices",bank:"settings",cust:"customers",supp:"suppliers",stock:"inventory",prod:"production",coa:"settings",je:"settings",tl:"reports",emp:null,rep:"reports",ai:"reports",set:"settings"};
const cloudProfile=()=>window.__factoryAuthProfile||null;
const cloudCan=(key)=>{const p=cloudProfile();if(!p)return null;if(p.is_admin===true)return true;return p.permissions?.[key]===true;};
const can=p=>{
 const cp=cloudProfile(),employee=cp?null:S.emp.find(e=>e.id==who);
 const screenAccess=cp?.permissions?.screen_access||employee?.screenAccess||null;
 const mode=screenAccess&&typeof screenAccess==="object"?screenAccess[tab]:null;
 const readable=mode==="read"||mode==="write",writable=mode==="write";
 if(cp&&!cp.is_admin){
  const key=CLOUD_SCREEN_PERMISSIONS[tab];
  if(!key||cloudCan(key)!==true)return false;
  if(screenAccess&&!readable)return false;
  if(p==="edit")return screenAccess?writable:cloudCan("edit")===true;
  if(p==="del")return cloudCan("delete")===true&&(screenAccess?writable:cloudCan("edit")===true);
  return key!=="reports";
 }
 const localPerm=employee?.perm||[];
 if(screenAccess&&typeof screenAccess==="object"){
  if(p==="del")return localPerm.includes("del")&&writable;
  if(p==="edit")return writable;
  return readable;
 }
 if(p==="del")return who=="0"||(localPerm.includes("del")&&localPerm.includes("edit"));
 return who=="0"||localPerm.includes(p);
};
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
 back:'<path d="M20 12H4"/><path d="m11 19-7-7 7-7"/>',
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
 report:"var(--chart-2)",ai:"var(--chart-4)",settings:"var(--chart-5)",company:"var(--chart-1)",print:"var(--chart-2)",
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
function normalizeTable(t){
 if(t.querySelector("thead"))return;
 const rows=[...t.rows];
 if(!rows.length||!rows[0].querySelector("th")||rows[0].querySelector("td"))return;
 const thead=document.createElement("thead"),tbody=document.createElement("tbody");
 thead.appendChild(rows[0]);
 rows.slice(1).forEach(r=>tbody.appendChild(r));
 t.appendChild(thead);t.appendChild(tbody);
}
function tableLabels(t){
 normalizeTable(t);
 const head=t.querySelector("thead tr");
 if(!head)return;
 const names=[];
 [...head.children].forEach(th=>{for(let i=0;i<Math.max(1,th.colSpan||1);i++)names.push(th.textContent.trim())});
 t.querySelectorAll("tbody tr").forEach(tr=>{
  [...tr.children].forEach((td,i)=>{
   if(td.tagName!=="TD")return;
   const name=names[i]||"";
   // Re-render reuses cells, so refresh instead of trusting a stale label.
   if(name)td.setAttribute("data-label",name);else td.removeAttribute("data-label");
  });
 });
}
function tableSync(root){
 const scope=root||ACT||document;
 scope.querySelectorAll("table.l").forEach(t=>{normalizeTable(t);tableLabels(t)});
 // Called once for the whole scope: it queries every table itself, so calling it
 // per table rescanned the document N times.
 markGridTables(scope);
}
// Screens re-render their markup long after enh() ran, so keep the labels in
// sync with whatever table content is on screen right now.
let tableSyncQueued=0;
function queueTableSync(){
 if(tableSyncQueued)return;
 tableSyncQueued=1;
 requestAnimationFrame(()=>{tableSyncQueued=0;tableSync(ACT||document)});
}
const tableSyncObserver=new MutationObserver(muts=>{
 for(const m of muts){
  if(m.type==="childList"&&m.addedNodes.length){
   for(const n of m.addedNodes){
    if(n.nodeType!==1)continue;
    if(n.tagName==="TABLE"||n.querySelector?.("table.l")||n.tagName==="TBODY"){queueTableSync();return}
   }
  }
 }
});
function markGridTables(scope){
 (scope||ACT||document).querySelectorAll("table.l").forEach(t=>{
  if(t.dataset.tableMode)return;
  const inputs=t.querySelectorAll("input,select,textarea").length;
  const rows=t.querySelectorAll("tbody tr,tr").length;
  if(inputs>0&&rows>0)t.dataset.tableMode="grid";
 });
}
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
const DATE_BOX_DISPLAY='data-factory-date-display';
function factoryDateBoxValue(el){
 return /^\d{4}-\d{2}-\d{2}$/.test(el?.value||"")?el.value:"";
}
function factoryPaintDateBox(el){
 if(!el||el.type!=="date"||el.dataset.factoryDateBox!=="1")return;
 const wrap=el.closest(".factory-date-box");
 const layer=wrap&&wrap.querySelector("["+DATE_BOX_DISPLAY+"]");
 if(!layer)return;
 const v=factoryDateBoxValue(el);
 layer.textContent=v?dfm(v):"";
 layer.classList.toggle("is-empty",!v);
 wrap.classList.toggle("factory-date-filled",!!v);
}
function factorySyncDateBoxes(root){
 (root||document).querySelectorAll('input[type="date"]').forEach(el=>{
  if(el.dataset.factoryDateBox==="1"){factoryPaintDateBox(el);return;}
  const host=el.parentElement;
  if(!host)return;
  el.dataset.factoryDateBox="1";
  // The layer must wrap the input alone: the surrounding label also holds the
  // caption, and stretching over it printed the date on top of that caption.
  const box=document.createElement("span");
  box.className="factory-date-box";
  const layer=document.createElement("span");
  layer.className="factory-date-display";
  layer.setAttribute(DATE_BOX_DISPLAY,"1");
  layer.setAttribute("aria-hidden","true");
  host.insertBefore(box,el);
  box.appendChild(layer);
  box.appendChild(el);
  el.classList.add("factory-date-native");
  ["input","change"].forEach(ev=>el.addEventListener(ev,()=>{
   // A deliberate pick stops the end-date rollover from moving this box.
   delete el.dataset[FACTORY_TODAY_MARK];
   factoryPaintDateBox(el);
  }));
  factoryPaintDateBox(el);
 });
}
/* End dates follow the calendar. A phone left open overnight would otherwise
   keep reporting yesterday as "today". Only a box that is still following today
   advances: once the value is anything else, the user (or a saved period) owns
   it and the rollover leaves it alone. */
const FACTORY_TODAY_MARK='factoryFollowsToday';
function factoryIsEndDateBox(el){
 return el.dataset.homePeriodField==="to"||el.dataset.periodTo!==undefined
  ||el.id==="partner-statement-to"||el.id==="stmt-to"||/(^|-)to$/.test(el.id||"");
}
function factoryRefreshEndDates(){
 const t=td();
 (ACT||document).querySelectorAll('input[type="date"]').forEach(el=>{
  if(!factoryIsEndDateBox(el))return;
  const marker=el.dataset[FACTORY_TODAY_MARK];
  if(!el.value){el.value=t;el.dataset[FACTORY_TODAY_MARK]=t;factoryPaintDateBox(el);return;}
  // First sighting of a box already showing today: let it keep following.
  if(marker===undefined){
   if(el.value===t)el.dataset[FACTORY_TODAY_MARK]=t;
   return;
  }
  if(el.value!==marker)return;
  if(el.value===t)return;
  el.value=t;el.dataset[FACTORY_TODAY_MARK]=t;factoryPaintDateBox(el);
 });
}
function factoryStartDayRollover(){
 if(window.__factoryDayRollover)return;
 // Checks the clock periodically so a long-lived tab notices midnight.
 window.__factoryDayRollover=setInterval(()=>{
  const t=td();
  if(t===window.__factoryDay)return;
  window.__factoryDay=t;
  factoryRefreshEndDates();
  if(typeof render==="function"&&CUR&&CUR.kind==="screen")render();
 },60000);
}

function enh(){tableSync(ACT||document);
 factorySyncDateBoxes(ACT||document);
 factoryRefreshEndDates();
 (ACT||document).querySelectorAll("td").forEach(c=>{if(/^\d{4}-\d{2}-\d{2}$/.test(c.textContent.trim())){c.dataset.v=c.textContent.trim();c.textContent=dfm(c.dataset.v)}});
 (ACT||document).querySelectorAll("table.l").forEach((t,ti)=>{if(t.dataset.e)return;t.dataset.e=1;const all=[...t.querySelectorAll("tr")],rows=all.filter(r=>r.querySelector("td")),hd=all[0];if(rows.length&&!t.closest(".factory-table-scroll")&&!t.closest("#pr")){const wrap=document.createElement("div");wrap.className="factory-table-scroll factory-universal-table-scroll";t.parentNode.insertBefore(wrap,t);wrap.appendChild(t);}if(!rows.length)return;
 const sig=(N[tab]||tab)+"|"+[...hd.children].map(x=>x.textContent.trim()).join("|")+"|"+ti,storeKey="factory-table:"+sig;let saved={};try{saved=JSON.parse(localStorage.getItem(storeKey)||"{}")}catch{}
 if(!t.dataset.factorySearchId)t.dataset.factorySearchId="factory-table-"+(ti+1)+"-"+Math.random().toString(36).slice(2,8);
 const bar=document.createElement("div");bar.className="row factory-table-tools";bar.style.margin="4px 0";bar.innerHTML='<input data-factory-global-search="1" data-search-scope="table-'+t.dataset.factorySearchId+'" data-search-table-id="'+t.dataset.factorySearchId+'" oninput="factorySearchApply(this)" onsearch="factorySearchApply(this)" placeholder="🔎 بحث (يحتوي على...)" style="max-width:260px;margin:0"><button class="g">⬇️ تصدير Excel</button>';t.before(bar);
 const inp=bar.querySelector("input");inp.value=saved.q||"";const filter=()=>{factorySearchApply(inp);saved.q=inp.value.trim();try{localStorage.setItem(storeKey,JSON.stringify(saved))}catch{}};["input","search","change","keyup","compositionend"].forEach(type=>inp.addEventListener(type,filter));filter();bar.querySelector("button").onclick=()=>xl(t,rows);
 const applySort=(ci,dir,save=true)=>{const body=rows[0].parentNode,foot=all.filter(r=>r!==hd&&!r.querySelector("td"));[...rows].sort((a,b)=>factorySortValues(key(a.children[ci]||a),key(b.children[ci]||b),dir)).forEach(r=>body.appendChild(r));foot.forEach(r=>body.appendChild(r));[...hd.children].forEach((th,i)=>{th.dataset.d=i===ci?(dir===-1?"-1":"1"):""});if(save){saved.sort={ci,dir};try{localStorage.setItem(storeKey,JSON.stringify(saved))}catch{}}};
 [...hd.children].forEach((th,ci)=>{if(th.colSpan>1||!th.textContent.trim())return;th.style.cursor="pointer";th.title="اضغط للترتيب";th.onclick=()=>applySort(ci,th.dataset.d==="1"?-1:1)});
 let sort=saved.sort;if(!sort){const di=[...hd.children].findIndex(x=>/التاريخ|الوقت|date/i.test(x.textContent));if(di>=0)sort={ci:di,dir:-1}}if(sort&&sort.ci<hd.children.length)applySort(sort.ci,sort.dir,false);
 })}
async function saveFile(name,data){const dl=window.claude&&claude.use?await claude.use("downloads"):null;if(dl){await dl.save({filename:name,data});return}const blob=data instanceof Blob?data:new Blob([data],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),el=document.createElement("a");el.href=url;el.download=name;document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function exportCurrencyCell(value){
 const text=String(value||"").replace(/\s+/g," ").trim(),m=text.match(/\s+(ج\.?\s*م|EGP|USD|EUR|دولار|ريال)\s*$/i);

 if(m){const amount=text.slice(0,m.index).replace(/,/g,"").replace(/[−–]/g,"-").trim();if(/^-?\d+(?:\.\d+)?$/.test(amount))return {value:amount,currency:m[1]};}
 const numeric=text.replace(/,/g,"");if(/^-?\d+(?:\.\d+)?$/.test(numeric))return {value:numeric,currency:""};
 return {value:text,currency:""};
}
async function xl(t,rows){
 const headers=[...t.querySelector("tr").children].map(c=>c.textContent.trim()),visible=rows.filter(r=>!r.hidden&&r.style.display!=="none");
 const split=headers.map((_,i)=>visible.some(r=>exportCurrencyCell(r.children[i]?.textContent).currency));
 const outHead=headers.flatMap((h,i)=>split[i]?[h+" (قيمة)","العملة"]:[h]);
 const data=visible.map(r=>headers.flatMap((_,i)=>{const x=exportCurrencyCell(r.children[i]?.textContent);return split[i]?[x.value,x.currency]:[x.value]}));
 const ce=v=>'"'+String(v??"").replace(/"/g,'""')+'"',csv=[outHead,...data].map(row=>row.map(ce).join(",")).join("\n");
 try{await saveFile((N[tab]||"export")+".csv","\uFEFF"+csv);toast("تم التصدير — المبلغ والعملة في خليتين منفصلتين")}catch(e){toast("تم إلغاء التصدير")}
}
/* ===== barcode ===== */
const PT="212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112".split(",");
function bc(t){t=String(t??"");if(!t||Array.from(t).some(ch=>ch.length!==1||ch.charCodeAt(0)<32||ch.charCodeAt(0)>126))return '<span class="mu">كود غير صالح للباركود</span>';const c=[104];for(let i=0;i<t.length;i++)c.push(t.charCodeAt(i)-32);let s=104;for(let i=1;i<c.length;i++)s+=c[i]*i;c.push(s%103,106);let x=10,r="";c.forEach(v=>{const p=PT[v];for(let i=0;i<p.length;i++){const w=+p[i];if(i%2==0)r+=`<rect x="${x}" y="0" width="${w}" height="50"/>`;x+=w}});x+=10;return `<svg viewBox="0 0 ${x} 50" preserveAspectRatio="none">${r}</svg>`}
let LB=[];function labels(l){LB=l;sh(`<h3>طباعة باركود</h3><div class="row"><div><label>عدد النسخ لكل ملصق</label><input id="cp" type="number" min="1" placeholder="عدد النسخ" oninput="drawLb()"></div><div><label>مقاس الملصق (إعداد الطابعة)</label><select id="lsz" required onchange="lsz()"><option value="">— اختر مقاس الملصق —</option><option value="50x30">50×30 مم</option><option value="40x25">40×25 مم</option><option value="60x40">60×40 مم</option><option value="80x50">80×50 مم</option></select></div></div><div id="pr"></div><div class="row fpage-actions"><button onclick="print()">🖨️ طباعة</button>${bk}</div>`);lsz();drawLb()}
function lsz(){const[w,h]=$("#lsz").value.split("x");$g("#pgst").textContent=`@media print{@page{size:${w}mm ${h}mm;margin:1mm}.lbls{display:block}.lb{width:${w-2}mm;height:${h-2}mm;page-break-after:always;border:0}}`}
function drawLb(){const n=Number($("#cp")?.value);if(!Number.isInteger(n)||n<1){$("#pr").innerHTML='<p class="mu">اكتب عدد النسخ قبل المعاينة.</p>';return}let h="";LB.forEach(l=>{for(let i=0;i<n;i++)h+=`<div class="lb"><b>${l.t}</b><div>${l.s||""}</div>${bc(l.c)}<code>${l.c}</code></div>`});$("#pr").innerHTML=`<div class="lbls">${h}</div>`}

/* ===== Summary ===== */
const card=(t,tot,rows)=>`<div class="sc"><div class="row sp sh"><b>${t}</b><b>${f(tot)} ج.م</b></div>${rows?`<details class="summary-details"><summary>عرض التفاصيل</summary><div style="padding:6px 0">${rows}</div></details>`:""}</div>`,lr=(n,v,fn)=>`<div class="row sp lr"><span>${n}</span>${fn?lk(f(v),fn):`<span>${f(v)}</span>`}</div>`;
function isHtml(fr,to){const B=a=>bal(a.id,fr,to),I_=S.accts.filter(a=>a.t=="I"&&factoryStatementAccountVisible(a,B(a),fr,to)),X_=S.accts.filter(a=>a.t=="X"&&factoryStatementAccountVisible(a,B(a),fr,to)),row=a=>lr(accountLabel(a),B(a),`drillAcct(${a.id},'${fr}','${to}')`),iT=I_.reduce((s,a)=>s+B(a),0),xT=X_.reduce((s,a)=>s+B(a),0);
 return `<h4 class="mu">قائمة الدخل — للفترة من ${fr?dfm(fr):"البداية"} إلى ${dfm(to)}</h4>`+card("الدخل",iT,U(I_,row))+card("يخصم المصروفات",xT,U(X_,row))+card("صافي الربح (الخسارة)",iT-xT,"")}
let HOME_PERIOD_OVERRIDE=null;
function hpr(k){const [from,to]=rng(k);if(window.factorySetFinancialPeriod)window.factorySetFinancialPeriod(from,to);else{S.per={...(S.per||{}),from,to};}HOME_PERIOD_OVERRIDE=null;render()}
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
 btn.textContent=HOME_PERIOD_OPEN?"⌃ إخفاء الفترة":"⌄ تحديد الفترة";
}
function closeHomePeriod(card){
 HOME_PERIOD_OPEN=false;
 card.classList.remove("is-open");
 const panel=card.querySelector(".home-period-fields"),btn=card.querySelector(".home-period-toggle");
 if(panel)panel.hidden=true;
 if(btn){btn.setAttribute("aria-expanded","false");btn.textContent="⌄ تحديد الفترة";}
}
function stageHomePeriod(el){if(!HOME_PERIOD_PENDING)HOME_PERIOD_PENDING={};HOME_PERIOD_PENDING[el.dataset.homePeriodField]=el.value;}
function commitHomePeriod(card){
 if(!HOME_PERIOD_PENDING)return;
 const base=HOME_PERIOD_OVERRIDE||S.per;
 const from=card?.querySelector('[data-home-period-field="from"]')?.value??HOME_PERIOD_PENDING.from??base.from;
 const to=card?.querySelector('[data-home-period-field="to"]')?.value??HOME_PERIOD_PENDING.to??base.to;
 if(from&&to&&from>to){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية");return;}
 if(window.factorySetFinancialPeriod){if(!window.factorySetFinancialPeriod(from,to))return;}else{S.per={...(S.per||{}),from,to};}
 HOME_PERIOD_OVERRIDE=null;HOME_PERIOD_PENDING=null;
 // Keep the panel in the exact state selected by the user while figures refresh.
 if(!window.factorySummaryRefresh||!window.factorySummaryRefresh())render();
}
document.addEventListener("input",event=>{const el=event.target;if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field"))stageHomePeriod(el);});
document.addEventListener("change",event=>{const el=event.target;if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field"))stageHomePeriod(el);});
document.addEventListener("keydown",event=>{
 if(event.key!=="Enter")return;const el=event.target;
 if(el instanceof HTMLInputElement&&el.hasAttribute("data-home-period-field")){event.preventDefault();commitHomePeriod(el.closest(".home-period-card"));}
});
function vHome(){
 const p=HOME_PERIOD_OVERRIDE||S.per,open=HOME_PERIOD_OPEN;
 const from=dfm(p.from),to=dfm(p.to),panelId="home-period-fields-"+(CUR?.id||"main"),fromId=panelId+"-from",toId=panelId+"-to";
 return ph("الملخص")+
  '<section class="card home-period-card filter-card'+(open?' is-open':'')+'">'+
   '<div class="home-period-heading"><span class="mu">الفترة الحالية: '+from+' إلى '+to+'</span>'+
    '<button type="button" class="g home-period-toggle" aria-expanded="'+open+'" aria-controls="'+panelId+'" onclick="toggleHomePeriod(this)">'+(open?"إخفاء الفترة":"تحديد الفترة")+'</button>'+
   '</div>'+
   '<div id="'+panelId+'" class="home-period-fields" '+(open?'':'hidden')+'>'+
    '<div><label for="'+fromId+'">من تاريخ</label><input id="'+fromId+'" type="date" value="'+p.from+'" data-home-period-field="from"></div>'+
    '<div><label for="'+toId+'">إلى تاريخ</label><input id="'+toId+'" type="date" value="'+p.to+'" data-home-period-field="to"></div>'+
   '</div>'+
   '<div class="home-period-actions"'+(open?'':' hidden')+'><button type="button" class="g home-period-apply" onclick="commitHomePeriod(this.closest(\'.home-period-card\'))">تطبيق الفترة</button></div>'+
  '</section>'+
  '<div class="g2"><div>'+bsHtml(p.to)+'</div><div>'+isHtml(p.from,p.to)+'</div></div>';
}
/* ledger drill-down with view / edit per row */
const rb=l=>l.rid?`<button class="g" onclick="openRef('${l.src}',${l.rid})">عرض</button> ${can("edit")&&l.src!="wo"?`<button class="g" onclick="editRef('${l.src}',${l.rid})">تعديل</button>`:""}`:"";
const srtDate=x=>String(x.d||(x.ts?lday(new Date(x.ts)):"")),srtTs=x=>Number(x.ts||0);
/* Oldest first: only for a running balance, which is meaningless reversed. */
const srtAsc=a=>[...a].sort((x,y)=>{const p=srtDate(x),q=srtDate(y);return p<q?-1:p>q?1:srtTs(x)-srtTs(y)});
/* Newest first: the order every list shows. */
const srt=a=>srtAsc(a).reverse();
/* ===== view / edit / delete of any record ===== */
function openRef(src,id){if(src=="doc")inv(id);else if(src=="po")poView(id);else refView(id,src)}
function editRef(src,id){if(!can("edit"))return;if(src=="doc")editDoc(id);else if(src=="vch")editV(id);else if(src=="po")editPO(id);else if(src=="je"||src=="manager_import")editJ(id)}
// Ledger rows carry (src, rid), and the same numeric id exists in several
// namespaces, so filtering on rid alone mixed a document with an unrelated
// voucher that happened to share the id. Match both when the caller knows the
// source, and fall back to the id only for legacy callers that do not.
/* All native app dialogs share outside-click dismissal and a draggable title area. */
let activeMsDialogDrag=null;
document.addEventListener("pointerdown",event=>{
 const dialog=event.target.closest?.("dialog.ms-dialog");
 if(!dialog||!dialog.open)return;
 const handle=event.target.closest?.(".ms-dialog-head,.dialog-head,.modal-head,header")||event.target.closest?.("h2,h3")?.parentElement;
 if(!handle||handle.closest("button,input,select,textarea,a"))return;
 const rect=dialog.getBoundingClientRect();
 dialog.style.position="fixed";dialog.style.margin="0";dialog.style.left=rect.left+"px";dialog.style.top=rect.top+"px";dialog.style.transform="none";
 activeMsDialogDrag={dialog,handle,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
 try{handle.setPointerCapture(event.pointerId)}catch(_){}
});
document.addEventListener("pointermove",event=>{
 if(!activeMsDialogDrag)return;
 const {dialog,dx,dy}=activeMsDialogDrag;
 const x=Math.max(8,Math.min(innerWidth-dialog.offsetWidth-8,event.clientX-dx));
 const y=Math.max(8,Math.min(innerHeight-dialog.offsetHeight-8,event.clientY-dy));
 dialog.style.left=x+"px";dialog.style.top=y+"px";
});
["pointerup","pointercancel"].forEach(type=>document.addEventListener(type,()=>{activeMsDialogDrag=null;}));
document.addEventListener("click",event=>{
 const dialog=event.target;
 if(dialog instanceof HTMLDialogElement&&dialog.classList.contains("ms-dialog")&&dialog.open)dialog.close();
},true);
function refView(id,src){
 const rows=src==="vch"?voucherLedgerRows(id):(S.L||[]).filter(l=>l.rid==id&&(!src||l.src==src));
 const old=document.getElementById("ms-floating-backdrop");if(old)old.remove();
 const backdrop=document.createElement("div");backdrop.id="ms-floating-backdrop";backdrop.className="ms-floating-backdrop";backdrop.setAttribute("role","presentation");
 const win=document.createElement("section");win.className="ms-floating-window";win.setAttribute("role","dialog");win.setAttribute("aria-modal","true");win.setAttribute("aria-label","تفاصيل الحركة");
 win.innerHTML='<header class="ms-floating-head"><strong>تفاصيل الحركة</strong><button type="button" class="g" data-ms-floating-close aria-label="إغلاق">×</button></header><div class="ms-floating-content">'+lgTbl(srt(rows),1)+'</div>';
 backdrop.appendChild(win);document.body.appendChild(backdrop);
 const close=()=>{backdrop.remove();document.removeEventListener("keydown",onKey);};
 const onKey=e=>{if(e.key==="Escape")close();};
 backdrop.addEventListener("pointerdown",e=>{if(e.target===backdrop)close();});
 win.querySelector("[data-ms-floating-close]").addEventListener("click",close);
 document.addEventListener("keydown",onKey);
 const head=win.querySelector(".ms-floating-head");let drag=null;
 head.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const r=win.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};win.style.position="fixed";win.style.margin="0";win.style.left=r.left+"px";win.style.top=r.top+"px";win.style.transform="none";head.setPointerCapture?.(e.pointerId);});
 head.addEventListener("pointermove",e=>{if(!drag)return;const x=Math.max(8,Math.min(innerWidth-win.offsetWidth-8,e.clientX-drag.x)),y=Math.max(8,Math.min(innerHeight-win.offsetHeight-8,e.clientY-drag.y));win.style.left=x+"px";win.style.top=y+"px";});
 ["pointerup","pointercancel","lostpointercapture"].forEach(type=>head.addEventListener(type,()=>{drag=null;}));
 win.querySelector("[data-ms-floating-close]").focus({preventScroll:true});
}
// A voucher posts a journal entry, and the ledger rows carry that entry's id and
// src="payment". Matching on the voucher id alone finds nothing, which left the
// detail screen showing a bare table header.
function voucherLedgerRows(id){
 const v=S.vch.find(x=>String(x.id)===String(id));
 const rows=(S.L||[]).filter(l=>l&&String(l.rid)===String(id));
 if(!v)return rows;
 const byEntry=(S.L||[]).filter(l=>l&&l.src==="payment"&&v.jeId!=null&&String(l.rid)===String(v.jeId));
 if(byEntry.length)return byEntry;
 // Imported vouchers predate the journal link; fall back to the reference.
 return (S.L||[]).filter(l=>l&&l.src==="payment"&&l.ref&&v.no&&l.ref===v.no);
}
function delRef(src,id){if(!can("del"))return;const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>x.id==id);if(row?.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن حذفها من البرنامج");return}sh(`<h3>تأكيد الحذف</h3><p>سيتم حذف الحركة وعكس أثرها على الحسابات والمخزون. لا يمكن التراجع.</p><div class="row fpage-actions"><button class="rd" onclick="delGo('${src}',${id})">نعم، احذف</button>${bk}</div>`)}
function queueCloudEffectTombstone(src,id){
 if(!["doc","po","vch","je","wo"].includes(src)||id==null)return;
 try{
  const key="mgr6-cloud-effect-tombstones",items=JSON.parse(localStorage.getItem(key)||"[]");
  if(!items.some(x=>x&&x.sourceType===src&&String(x.sourceId)===String(id)))items.push({sourceType:src,sourceId:String(id),queuedAt:Date.now()});
  localStorage.setItem(key,JSON.stringify(items));
 }catch(e){console.error("Could not queue cloud effect tombstone",e)}
}
function delGo(src,id){if(!can("del"))return;const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>x.id==id);if(row?.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن حذفها من البرنامج");return}const cp=cloudProfile(),effectPermission=({doc:"invoices",po:"production",vch:"invoices",je:"settings",wo:"inventory"})[src];if(cp&&!cp.is_admin&&((src!=="vch"&&cp.permissions?.inventory!==true)||cp.permissions?.[effectPermission]!==true)){toast("حذف الحركة يتطلب صلاحية القسم المرتبط بها"+(src==="vch"?"":" وصلاحية المخزون"));return}queueCloudEffectTombstone(src,id);rev(id,src);if(src=="doc")S.docs=S.docs.filter(x=>x.id!=id);else if(src=="vch")S.vch=S.vch.filter(x=>x.id!=id);else if(src=="po")S.po=S.po.filter(x=>x.id!=id);else if(src=="je")S.je=S.je.filter(x=>x.id!=id);else if(src=="wo"){const w=S.wo.find(x=>x.id==id);if(w&&w.po){const o=S.po.find(x=>x.id==w.po);if(o)o.wc-=w.c}S.wo=S.wo.filter(x=>x.id!=id)}sv();toast("تم الحذف");cl()}
function tpr(k){[TL.from,TL.to]=rng(k);render()}
function setTimelinePeriod(period){[TL.from,TL.to]=rng(period);render();}
function vTl(){const l=[],journalTotals=new Map();for(const line of S.L||[]){if(line.rid){const key=String(line.rid);journalTotals.set(key,(journalTotals.get(key)||0)+(Number(line.dr)||0));}}S.docs.forEach(d=>l.push({ts:d.ts,s:"doc",id:d.id,t:TN[d.t],ref:d.no,w:pn(d.pid),amt:d.total,desc:d.note}));S.vch.forEach(v=>l.push({ts:v.ts,s:"vch",id:v.id,t:v.title,ref:v.no,w:v.who,amt:v.total,desc:v.desc}));S.po.forEach(o=>l.push({ts:o.ts,s:"po",id:o.id,t:"أمر إنتاج",ref:o.no,w:"",amt:poCost(o),desc:o.desc}));S.je.filter(j=>j.id).forEach(j=>l.push({ts:j.ts,s:"je",id:j.id,t:"قيد يومية",ref:j.no,w:"",amt:journalTotals.get(String(j.id))||0,desc:j.desc}));S.wo.forEach(w=>l.push({ts:w.ts,s:"wo",id:w.id,t:"هالك مخزون",ref:w.ref,w:"",amt:w.c,desc:w.desc}));
 S.L.filter(x=>x.src==="undo"&&x.undoOf&&!l.some(y=>y.s==="undo"&&String(y.id)===String(x.rid))).forEach(x=>l.push({ts:x.ts,s:"undo",id:x.rid,t:"تراجع آمن",ref:x.ref,w:"",amt:Number(x.dr)||Number(x.cr)||0,desc:x.desc}));
 const q=String(TL.q||"").toLocaleLowerCase("ar"),rows=l.filter(x=>x.ts&&(!TL.from||lday(new Date(x.ts))>=TL.from)&&(!TL.to||lday(new Date(x.ts))<=TL.to)&&(!TL.k||x.s==TL.k)&&(!q||[x.t,x.ref,x.w,x.desc,x.amt].join(" ").toLocaleLowerCase("ar").includes(q))).sort((a,b)=>b.ts-a.ts),dateOpen=!!FL.timeline?._dateOpen;
 return ph(N.tl,prs("tpr"))+`<div class="card filter-card ${dateOpen?"date-range-open":""}" data-filter-group="timeline"><div class="filter-controls"><div class="filter-value-field factory-global-search"><label>بحث في السجل</label><input type="search" aria-label="Search (contains)" placeholder="بحث (يحتوي على المرجع أو الطرف أو البيان)" value="${String(TL.q||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;")}" onchange="TL.q=this.value;render()"></div><div class="filter-value-field"><label>النوع</label><select onchange="TL.k=this.value;render()">${sel(TL.k,[["","الكل"],["doc","الفواتير والمرتجعات"],["vch","السندات"],["po","أوامر الإنتاج"],["je","القيود"],["wo","الهالك"]])}</select></div><div class="filter-actions"><button type="button" class="g filter-date-toggle" aria-expanded="${dateOpen}" onclick="toggleFilterDates(this)">${dateOpen?"إخفاء الفترة":"تحديد الفترة"}</button><button type="button" class="g filter-quick-period" onclick="setTimelinePeriod('d')">اليوم</button><button type="button" class="g filter-quick-period" onclick="setTimelinePeriod('w')">هذا الأسبوع</button><button type="button" class="g filter-quick-period" onclick="setTimelinePeriod('m')">هذا الشهر</button></div></div><div class="filter-date-panel" ${dateOpen?'':'hidden'} aria-hidden="${!dateOpen}"><div class="filter-date-field"><label>من تاريخ</label><input type="date" value="${TL.from}" onchange="TL.from=this.value;render()"></div><div class="filter-date-field"><label>إلى تاريخ</label><input type="date" value="${TL.to}" onchange="TL.to=this.value;render()"></div></div></div><table class="l"><tr><th>التاريخ</th><th>النوع</th><th>المرجع</th><th>الطرف</th><th>البيان</th><th>المبلغ</th><th></th></tr>${U(rows,x=>`<tr><td>${fts(x.ts)}</td><td>${x.t}</td><td>${x.ref}</td><td>${x.w||""}</td><td>${x.desc||""}</td><td>${f(x.amt)}</td><td><button class="g" onclick="openRef('${x.s}',${x.id})">عرض</button> ${can("edit")&&x.s!="wo"?`<button class="g" onclick="editRef('${x.s}',${x.id})">تعديل</button> `:""}${can("del")?`<button class="d" onclick="delRef('${x.s}',${x.id})">🗑 حذف</button>`:""}</td></tr>`)}</table>`}
/* ===== cash accounts / chart of accounts / journal ===== */
function vJe(){return ph(N.je,`<button class="new" onclick="jForm()">+ قيد جديد</button>`)+`<table class="l"><tr><th>وقت التسجيل</th><th>الرقم</th><th>البيان</th><th>المبلغ</th><th></th></tr>${U([...S.je].reverse(),j=>`<tr><td>${sd(j)}</td><td>${j.no}</td><td>${j.desc}</td><td>${f(S.L.filter(l=>l.ref==j.no&&l.src=="je").reduce((a,l)=>a+l.dr,0))}</td><td>${j.id?`<button class="g" onclick="refView(${j.id})">عرض</button> ${can("edit")?`<button class="g" onclick="editJ(${j.id})">تعديل</button> `:""}${can("del")?`<button class="d" onclick="delRef('je',${j.id})">حذف</button>`:""}`:""}</td></tr>`)}</table>`}
function jForm(pre){pre=pre||{};J={lines:pre.lines||[],edit:pre.id||0};sh(`<h3>قيد يومية ${pre.id?"— تعديل":""}</h3><div class="row"><input id="jd" type="date" value="${pre.date||''}"><input id="j0" placeholder="بيان القيد: تسوية مخزون" value="${pre.desc||""}"></div><div class="row"><select id="j1" required><option value="">— اختر الحساب —</option>${U(S.accts,a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="j4" placeholder="بيان السطر"><input id="j2" type="number" placeholder="مدين: 1000"><input id="j3" type="number" placeholder="دائن: 1000"><button onclick="jAdd()">+</button></div><div id="jl"></div><div class="row fpage-actions"><button onclick="saveJ()">حفظ</button>${bk}</div>`);jDraw()}
const jt=k=>J.lines.reduce((a,l)=>a+l[k],0);
function jAdd(){const dr=+$("#j2").value||0,cr=+$("#j3").value||0;if(!dr&&!cr)return;const accountId=Number($("#j1").value);if(!accountId){toast("اختر الحساب أولًا");$("#j1")?.focus();return}J.lines.push({a:accountId,dr,cr,desc:$("#j4").value.trim()});$("#j2").value=$("#j3").value=$("#j4").value="";jDraw()}
function jDraw(){$("#jl").innerHTML=`<table>${U(J.lines,(l,i)=>`<tr><td>${an(l.a)}</td><td>${l.desc||""}</td><td>${f(l.dr)}</td><td>${f(l.cr)}</td><td><button class="d" onclick="J.lines.splice(${i},1);jDraw()">✕</button></td></tr>`)}</table><b>مدين ${f(jt("dr"))} | دائن ${f(jt("cr"))} ${jt("dr")==jt("cr")&&jt("dr")?"✅":"⚠️"}</b>`}
function saveJ(){if(!$("#j2").value&&!$("#j3").value||true){if(+$("#j2").value||+$("#j3").value)jAdd()}if(!J.lines.length||jt("dr")!=jt("cr"))return;const old=J.edit?S.je.find(x=>x.id==J.edit):null,d=$("#jd").value||td();if(old){rev(old.id,"je");S.je=S.je.filter(x=>x!==old)}const id=old?old.id:uid(),no=old?old.no:"JE-"+pad(S.je.length+1),ts=old?old.ts:Date.now();post(d,no,$("#j0").value,J.lines,"je",id,ts);S.je.push({id,no,date:d,ts,desc:$("#j0").value});sv();cl()}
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
 const opts=sel=>`<option value="">— اختر الحساب —</option>`+U(accounts,a=>`<option value="${a.id}"${sel&&String(sel)===String(a.id)?" selected":""}>${factoryEsc(a.code+" — "+a.name)}</option>`);
 const feeOptions=U(feeAccounts,a=>`<option value="${a.id}">${factoryEsc(a.code+" — "+a.name)}</option>`);
 const dlg=document.createElement("dialog");
 dlg.className="ms-dialog";
 dlg.setAttribute("aria-label",LANGEN?"Cash transfer between accounts":"تحويل نقدي بين الحسابات");
 dlg.innerHTML=`<h3>${LANGEN?"Cash transfer between accounts":"تحويل نقدي بين الحسابات"}</h3>
 <p class="mu">${LANGEN?"Moves a balance from one account to another without a customer or supplier. It is recorded as a balanced journal entry.":"ينقل رصيدًا من حساب إلى آخر بدون عميل أو مورد، ويُسجّل كقيد يومية متوازن."}</p>
 <label>${LANGEN?"From account":"من حساب"}</label><select id="ct-from" required>${opts()}</select>
 <label>${LANGEN?"To account":"إلى حساب"}</label><select id="ct-to" required>${opts()}</select>
 <label>${LANGEN?"Amount":"المبلغ"}</label><input id="ct-amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="${LANGEN?"e.g. 5000":"مثال: 5000"}">
 <label>${LANGEN?"Transfer fee (optional)":"عمولة التحويل (اختياري)"}</label><input id="ct-fee" type="number" inputmode="decimal" min="0" step="0.01" placeholder="${LANGEN?"e.g. 10":"مثال: 10"}">
 <label>${LANGEN?"Fee expense account":"حساب مصروف العمولة"}</label><select id="ct-fee-acct"><option value="">${LANGEN?"No fee":"بدون عمولة"}</option>${feeOptions}</select>
 <label>${LANGEN?"Date":"التاريخ"}</label><input id="ct-date" type="date" aria-label="تاريخ التحويل">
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
 S.je.push({id,no,date,ts,desc,reference});
 sv();toast(`تم تحويل ${f(amount)} من ${fromName} إلى ${toName}`);closeCashTransfer();render();
}

function editJ(id){
 const j=S.je.find(x=>String(x.id)===String(id));if(!j)return;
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
const addrF=(p)=>{p=p||{};return `<div class="row partner-address-row"><div class="partner-gov-field"><select id="gv" aria-label="المحافظة" onchange="gvChg()"><option value="">المحافظة</option>${U(Object.keys(S.geo),g=>`<option ${p.gov==g?"selected":""}>${factoryEsc(g)}</option>`)}</select></div><div class="partner-city-field"><select id="ct2" aria-label="المدينة"><option value="">المدينة</option></select></div><div class="partner-address-field"><input id="adr" placeholder="العنوان بالتفصيل: شارع / عمارة / دور" value="${factoryEsc(p.adr||"")}"></div></div><div class="row partner-geo-add-row"><input id="ngv" placeholder="إضافة محافظة جديدة"><input id="nct" placeholder="إضافة مدينة للمحافظة المختارة"><button class="g" type="button" onclick="geoAdd()">+ إضافة</button></div>`},gvChg=(c,root)=>{root=root||partnerFormRoot();const city=root.querySelector("#ct2"),gov=root.querySelector("#gv");if(!city||!gov)return;city.innerHTML='<option value="">المدينة</option>'+U(S.geo[gov.value]||[],x=>'<option '+(c==x?'selected':'')+'>'+factoryEsc(x)+'</option>');factoryEnhanceCombos(root)}
function geoAdd(){
 const root=partnerFormRoot(),q=selector=>root.querySelector(selector),gov=q("#gv"),city=q("#ct2"),newGov=q("#ngv"),newCity=q("#nct");
 if(!gov||!city||!newGov||!newCity)return;
 const g=newGov.value.trim(),c=newCity.value.trim();
 if(g&&!S.geo[g])S.geo[g]=[];
 const target=g||gov.value;
 if(c&&target&&!S.geo[target].includes(c))S.geo[target].push(c);
 sv();
 const current=gov.value;
 gov.innerHTML='<option value="">المحافظة</option>'+U(Object.keys(S.geo),x=>'<option '+((g||current)==x?'selected':'')+'>'+factoryEsc(x)+'</option>');
 gvChg(c,root);
 newGov.value=newCity.value="";
}
const rdA=(root)=>{root=root||partnerFormRoot();return {gov:root.querySelector("#gv")?.value||"",city:root.querySelector("#ct2")?.value||"",adr:root.querySelector("#adr")?.value.trim()||""}};
/* ===== customers / suppliers (merged balances) ===== */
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
function returnInvoiceChanged(id){const source=returnSourceFor(D.t,id);D.originalId=source?.id||0;D.ref=source?.no||"";if($("#dr"))$("#dr").value=D.ref;D.dest=source?.dest||"";D.warehouseId=Number(source?.warehouseId)||0;D.lines=source?returnLinesFor(source):[];if(source){$("#pt").value=String(source.pid);$("#ct").value=source.cat||"mfg"}if($("#return-source-summary"))$("#return-source-summary").innerHTML=returnSourceSummary(source);drawL()}
function retFrom(id){const d=S.docs.find(x=>String(x.id)===String(id));if(!d||!['sale','pur'].includes(d.t))return;docForm(d.t==="sale"?"sret":"pret",{pid:d.pid,cat:d.cat,ref:d.no,originalId:d.id,who:pn(d.pid),idate:d.date,warehouseId:d.warehouseId,dest:d.dest,lines:returnLinesFor(d)})}
function editDoc(id){if(!can("edit"))return;const d=S.docs.find(x=>x.id==id);if(!d)return;if(d.manager_read_only&&(d.t==="sret"||d.t==="pret")){toast("مرتجعات Manager تُصحح بمستند عكسي مستقل حتى لا تتكرر حركة المخزون أو القيد");return}const source=returnSourceFor(d.t,d.originalId);docForm(d.t,{edit:id,pid:d.pid,cat:d.cat,date:d.date,warehouseId:d.warehouseId,ref:d.ref||"",originalId:d.originalId||0,lines:d.t==="sret"||d.t==="pret"?returnLinesFor(source,id,d.lines):d.lines.map(l=>({...l})),disc:d.disc,note:d.note,img:d.img,dest:d.dest})}
function docForm(t,p){p=p||{};D={t,lines:p.lines||[],img:p.img||"",edit:p.edit||0,disc:p.disc||0,warehouseId:+(p.warehouseId||p.wh||0),dest:p.dest||"",ref:p.ref||"",originalId:p.originalId||0};const s=t=="sale"||t=="sret",rt=t=="sret"||t=="pret",pur=t=="pur";
 sh(`<h3>${TN[t]}${p.edit?" — تعديل":""}</h3>${rt?returnSourcePanel(t,D.originalId):""}
 <div class="row doc-row doc-row-head doc-row-invoice-head"><div class="doc-partner-field"><label>${s?"العميل":"المورد"}</label><select id="pt"><option value="">${LANGEN?"— Select customer/supplier —":"— اختر عميلًا أو موردًا —"}</option>${U(S.partners.filter(x=>(s?x.c:x.s)&&x.active!==false),x=>`<option value="${x.id}">${x.name}${x.type=="w"?" — جملة":""}</option>`)}</select></div><div><label>التاريخ</label><input id="dd" type="date" value="${p.date||""}" aria-label="تاريخ الفاتورة"></div><div><label>المرجع</label><input id="dr" placeholder="مرجع الفاتورة" value="${factoryEsc(D.ref||"")}" ${rt?"readonly":""} oninput="D.ref=this.value"></div></div>
 <div class="row doc-row doc-row-triad"><div><label>التبويب</label><select id="ct" required><option value="">— اختر التبويب —</option><option value="mfg" ${p.cat=="mfg"?"selected":""}>تصنيع</option><option value="sup" ${p.cat=="sup"?"selected":""}>مشتريات</option></select></div><div><label>${t=="pur"?"مخزن الإضافة":"مخزن الصرف"}</label><select id="ty" required onchange="fillIt()"><option value="">— اختر المخزن —</option><option value="0">المخزن الافتراضي للصنف</option>${U(S.wh.filter(w=>w.active!==false||D.warehouseId==w.id),w=>`<option value="${w.id}" ${D.warehouseId==w.id?"selected":""}>${whPath(w.id)}</option>`)}</select></div><div class="doc-item-field"><label>الصنف ${pur?"(اكتب اسم جديد لإضافته للمخزن تلقائيًا)":""}</label>${pur?`<input id="in" list="itl" placeholder="اسم الصنف: قماش جيرسي" onchange="unitSet()"><datalist id="itl"></datalist>`:`<select id="it" onchange="unitSet()"></select>`}</div></div>${pur?`<div class="row doc-row"><div><label>تُضاف إلى</label><select id="ds" required><option value="">— اختر جهة الإضافة —</option><option value="wh" ${D.dest=="wh"?"selected":""}>مخزن الصنف</option>${U(S.po,o=>`<option value="${o.id}" ${String(D.dest)===String(o.id)?"selected":""}>أمر إنتاج ${o.no}</option>`)}</select></div></div>`:""}

 <div class="row doc-row doc-row-barcode"><input id="un" list="units" placeholder="الوحدة: متر / كيلو / قطعة"><input id="bcd" placeholder="الباركود أو كود الصنف: TS001" onkeydown="if(event.key=='Enter')addBc()"><button class="g" onclick="addBc()">إضافة بالكود</button><button class="g" onclick="scanCam()">📷 مسح</button></div><div id="bcam"></div><p id="bmsg" class="mu"></p><div id="info"></div>
 <div class="row doc-row doc-row-line"><input id="cl" list="cols" placeholder="اللون: أحمر" onchange="unitSet()"><input id="sz" placeholder="المقاس: M" onchange="unitSet()"><input id="q" type="number" placeholder="الكمية: 10"><input id="pc" type="number" placeholder="السعر (تلقائي)"><input id="ln" placeholder="بيان البند"><button onclick="addL()">+</button></div>
 ${rt?"":`<label>بند حر (خدمة / مصروف) — بدون باركود</label><div class="row"><input id="nm" placeholder="اسم البند: شحن"><select id="fa"><option value="">— اختر حساب البند —</option>${U(S.accts.filter(a=>a.t==(s?"I":"X")),a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="fq" type="number" placeholder="الكمية: 1"><input id="fp" type="number" placeholder="السعر: 100"><input id="fn" placeholder="بيان"><button onclick="addF()">+</button></div>`}
 <datalist id="cols">${U(colors(),c=>`<option>${c}</option>`)}</datalist><datalist id="units">${U((S.units||[]).filter(u=>u.is_active!==false),u=>`<option value="${factoryEsc(u.name_ar||u.name)}"></option>`)}<option>متر</option><option>كيلو</option><option>توب</option><option>قطعة</option></datalist>
 <div class="row doc-row doc-row-media ${rt?"doc-row-media-return":""}"><div class="doc-media-field"><label>صورة الموديل</label><input type="file" accept="image/*" onchange="pick(this,v=>D.img=v)">${D.img?`<img src="${D.img}" width="60">`:""}</div>${rt?"":`<div><label>${s?"خصم مبيعات":"خصم مشتريات"} (في نهاية الفاتورة)</label><input id="dsc" type="number" placeholder="المبلغ: 100" value="${D.disc||""}" oninput="D.disc=+this.value||0;drawL()"></div>`}<div class="doc-note-field"><label>بيان الفاتورة</label><input id="dn" placeholder="ملاحظات على الفاتورة" value="${p.note||""}"></div></div><div id="ls"></div><div class="row fpage-actions doc-actions"><button class="doc-save" onclick="saveDoc()">${ico("save")}<span>حفظ</span></button>${bk}</div>`,undefined,{modal:true,wide:true});
 if(p.pid)$("#pt").value=p.pid;if(p.cat)$("#ct").value=p.cat;if(p.dest&&$("#ds"))$("#ds").value=p.dest;fillIt();drawL()}
function fillIt(){const l=S.items;if($("#it"))$("#it").innerHTML=`<option value="">${LANGEN?"— Select item —":"— اختر صنفًا —"}</option>`+U(l,i=>`<option value="${i.id}">${i.name}</option>`);if($("#itl"))$("#itl").innerHTML=U(l,i=>`<option value="${i.name}">`);unitSet()}
function curIt(){if($("#it")){const v=$("#it").value;return{i:v?it_(+v):null,n:""}};const n=$("#in").value.trim(),ty=+$("#ty").value;return{i:S.items.find(x=>x.name==n&&(!ty||x.wh==ty)),n}}
function dp(i){const t=D.t,pid=+$("#pt").value,p=S.partners.find(x=>x.id==pid)||{},last=tt=>{const d=[...S.docs].reverse().find(d=>d.t==tt&&d.pid==pid&&d.lines.some(l=>l.iid==i.id));return d&&d.lines.find(l=>l.iid==i.id).price},k=p.type=="w"?"w":"r",tier=(k=="w"?i.wholesale:i.retail)||sug(i,k);return t=="sale"?tier:t=="sret"?(last("sale")??tier):t=="pret"?(last("pur")??i.buy):i.buy}
const clr=ks=>ks.forEach(k=>{if($("#"+k))$("#"+k).value=""});
function addL(){const{i,n}=curIt(),pur=D.t=="pur";if(!i&&!(pur&&n)){$("#bmsg").textContent="اختر الصنف أولًا";return}let v=vk($("#cl").value.trim(),$("#sz").value.trim());if(i&&v=="-"&&!pur)v=bestV(i);const l={iid:i?i.id:null,name:i?i.name:n,v,qty:+$("#q").value||1,price:+$("#pc").value||(i?dp(i):0),cost:0,note:$("#ln").value.trim(),unit:i?i.unit:($("#un").value||"قطعة")};if(!i)l.ni={wh:(+$("#ty").value||S.wh[0]?.id||0)||(S.wh[0]?.id||0),unit:l.unit};D.lines.push(l);clr(["cl","sz","pc","ln","q","bcd","in"]);$("#bmsg").textContent="";unitSet();drawL()}
function addF(){const n=$("#nm").value.trim();if(!n)return;const a=+$("#fa").value;if(!a){toast("اختر حساب البند أولًا");return}D.lines.push({iid:null,name:n,v:"-",qty:+$("#fq").value||1,price:+$("#fp").value||0,cost:0,a,note:$("#fn").value.trim(),unit:""});clr(["nm","fp","fq","fn"]);drawL()}
async function scanCam(){const m=$("#bmsg");if(!window.BarcodeDetector||!navigator.mediaDevices){m.textContent="المتصفح لا يدعم مسح الباركود بالكاميرا — اكتب الكود";return}try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}),v=document.createElement("video");v.srcObject=st;v.setAttribute("playsinline","");v.style.width="100%";$("#bcam").appendChild(v);await v.play();const bd=new BarcodeDetector();const loop=async()=>{try{const r=await bd.detect(v);if(r.length){st.getTracks().forEach(t=>t.stop());v.remove();$("#bcd").value=r[0].rawValue;addBc();return}}catch(e){}if(v.isConnected)setTimeout(loop,300)};loop()}catch(e){m.textContent="تعذر فتح الكاميرا (الصلاحية غير متاحة)"}}
const gross=()=>D.lines.reduce((a,l)=>a+l.qty*l.price,0);
function drawL(){const rt=D.t=="sret"||D.t=="pret",source=rt?returnSourceFor(D.t,D.originalId):null,g=gross(),dsc=rt?returnDiscountFor(source,D.lines,D.edit):(D.disc||0);$("#ls").innerHTML=D.lines.length?`<table><tr><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th>البيان</th><th></th></tr>${U(D.lines,(l,i)=>`<tr><td>${l.name}${l.v!="-"?" ("+l.v+")":""}</td><td>${l.unit||""}</td><td><input type="number" value="${l.qty||""}" placeholder="0" ${l.max?`max="${l.max}"`:""} style="width:80px;margin:0" onchange="D.lines[${i}].qty=+this.value||0;drawL()"></td><td>${f(l.price)}</td><td>${f(l.qty*l.price)}</td><td>${l.note||""}</td><td><button class="d" onclick="D.lines.splice(${i},1);drawL()">✕</button></td></tr>`)}<tr><th colspan="4">الإجمالي (الأسعار مثبّتة)</th><th colspan="3">${f(g)}</th></tr>${dsc?`<tr><th colspan="4">${D.t=="sale"||D.t=="sret"?"خصم مبيعات":"خصم مشتريات"} موزع من الفاتورة الأصلية</th><th colspan="3">-${f(dsc)}</th></tr><tr><th colspan="4">الصافي المستحق</th><th colspan="3">${f(g-dsc)}</th></tr>`:""}</table>`:'<p class="mu">أضف أصنافًا أو بنودًا</p>'}
function pend(){if($("#bcd")&&$("#bcd").value.trim())addBc();else if(["cl","sz","pc","ln","q"].some(k=>$("#"+k)&&$("#"+k).value.trim())||($("#in")&&$("#in").value.trim()))addL();if($("#nm")&&$("#nm").value.trim())addF()}
function saveDoc(){if(!CUR||CUR.kind!="page")return;pend();D.ref=$("#dr")?.value.trim()||"";const t=D.t,rt=t=="sret"||t=="pret",original=rt?returnSourceFor(t,D.originalId):null;if(rt&&!original){toast("اختر الفاتورة الأصلية للمرتجع");return}const lines=D.lines.filter(l=>l.qty>0&&(!rt||l.iid||l.ni));if(!lines.length){toast("أضف أصنافًا أو بنودًا للفاتورة");return}const pid=+$("#pt").value;if(!pid){toast(LANGEN?"Select a customer or supplier first":"اختر العميل أو المورد أولًا");return}if(rt){if(String(original.pid)!==String(pid)){toast("يجب أن يطابق العميل أو المورد الفاتورة الأصلية");return}const sourceLines=new Map();(original.lines||[]).forEach(line=>{const key=returnLineKey(line);sourceLines.set(key,(sourceLines.get(key)||0)+(Number(line.qty)||0))});const requested=new Map();lines.forEach(line=>{const key=returnLineKey(line);requested.set(key,(requested.get(key)||0)+(Number(line.qty)||0))});for(const [key,qty] of requested){const remaining=(sourceLines.get(key)||0)-returnedQtyFor(original,key,D.edit);if(qty>remaining+.000001){toast("الكمية المرتجعة تتجاوز المتاح في الفاتورة الأصلية");return}}}if(!guard())return;const dd=$("#dd").value||td(),cat=$("#ct").value,dest=t=="pur"?$("#ds").value:t=="pret"?(original?.dest||D.dest||""):"",warehouseId=+$("#ty").value||D.warehouseId||0,wip=dest&&dest!="wh",old=D.edit?S.docs.find(x=>x.id==D.edit):null,oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[],oldMoves=old?S.mv.filter(x=>String(x.rid)===String(old.id)&&x.src==="doc").map(x=>({...x})):[];if(old&&["sale","pur"].includes(t)&&sourceEditWouldBreakReturns(old,lines.filter(line=>!line.ni),Math.min(+D.disc||0,lines.reduce((sum,line)=>sum+(Number(line.qty)||0)*(Number(line.price)||0),0)))){toast("لا يمكن تعديل الفاتورة بهذه الصورة لأن مرتجعات مرتبطة بها ستتجاوز الكميات أو الخصم الأصلي");return}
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
  toast("تم حفظ "+TN[t]+" "+no);cl();if(t==="pur"&&!old)docLb(id);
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
function vStock(){
 const x=SF,wids=x.wh?[+x.wh,...whDescendants(+x.wh).map(w=>+w.id)]:null,qty=i=>wids?wids.reduce((n,w)=>n+stockAt(i,w),0):tq(i),value=i=>wids?wids.reduce((n,w)=>n+stockValueAt(i,w),0):i.val;
 const l=S.items.filter(i=>(!wids||qty(i)!==0||wids.includes(+i.wh))&&(!x.nm||i.name.toLowerCase().includes(x.nm.toLowerCase())||String(i.sku||"").toLowerCase().includes(x.nm.toLowerCase())||S.codes.some(c=>String(c.iid)===String(i.id)&&String(c.code||"").toLowerCase().includes(x.nm.toLowerCase())))&&(x.b1===""||i.buy>=+x.b1)&&(x.b2===""||i.buy<=+x.b2)&&(x.q1===""||qty(i)>=+x.q1)&&(x.q2===""||qty(i)<=+x.q2));
 const filters='<div class="card row"><select onchange="SF.wh=this.value;render()"><option value="">كل المخازن</option>'+U(S.wh,w=>'<option value="'+w.id+'" '+(SF.wh==w.id?'selected':'')+'>'+whPath(w.id)+'</option>')+'</select><input placeholder="اسم الصنف أو الكود" value="'+(x.nm||'')+'" onchange="SF.nm=this.value;render()"><input type="number" placeholder="سعر الشراء من" value="'+x.b1+'" onchange="SF.b1=this.value;render()"><input type="number" placeholder="سعر الشراء إلى" value="'+x.b2+'" onchange="SF.b2=this.value;render()"><input type="number" placeholder="الكمية من" value="'+x.q1+'" onchange="SF.q1=this.value;render()"><input type="number" placeholder="الكمية إلى" value="'+x.q2+'" onchange="SF.q2=this.value;render()"><button class="g" onclick="resetStockFilters()">مسح الفلاتر</button></div>';
 const rows=U(l,i=>'<tr><td>'+img(i.img)+'</td><td>'+whn(i.wh)+'</td><td>'+(i.sku||'')+'</td><td>'+i.name+'</td><td>'+(i.model||'')+'</td><td>'+i.unit+'</td><td>'+lk(f(i.buy),'drillItem('+i.id+')')+'</td><td>'+lk(qf(qty(i)),'drillItem('+i.id+')')+'</td><td><button class="g" onclick="showWarehouseBalances('+i.id+')">عرض الأرصدة</button></td><td>'+lk(f(i.retail),'drillItem('+i.id+')')+'</td><td>'+lk(f(i.wholesale),'drillItem('+i.id+')')+'</td><td>'+lk(f(sug(i,"r")),'drillItem('+i.id+')')+'</td><td>'+lk(f(sug(i,"w")),'drillItem('+i.id+')')+'</td><td>'+lk(f(x.wh?(qty(i)>0?value(i)/qty(i):i.buy):av(i)),'drillItem('+i.id+')')+'</td><td><b>'+lk(f(value(i)),'drillItem('+i.id+')')+'</b></td><td><button class="g" onclick="itemForm('+i.id+')">تحرير</button> <button class="g" onclick="drillItem('+i.id+')">عرض الحركات</button></td></tr>');
 return ph(N.stock,'<button class="g" onclick="recalc()">إعادة احتساب</button><button class="g" onclick="manualStockMoveForm()">حركة مخزون يدوية</button><button class="g" onclick="inventoryMastersForm()">مجموعات الأصناف والوحدات</button><button class="g" onclick="woForm()">هالك مخزون</button><button class="g" onclick="wForm()">إدارة المخازن</button><button class="new" onclick="itemForm(0)">+ صنف مخزون جديد</button><button type="button" class="g" onclick="printAllStockLabels()">طباعة ملصقات الباركود</button><button type="button" class="g" onclick="stockScanOpen()">مسح باركود</button><button type="button" class="g" onclick="stockMovementChooser()">عرض حركة الصنف</button>')+filters+'<table class="l factory-custom-filtered factory-stock-table"><tr><th>صورة</th><th>المخزن الافتراضي</th><th>الرمز</th><th>اسم الصنف</th><th>الموديل</th><th>الوحدة</th><th>سعر الشراء</th><th>الكمية في المخزن المحدد</th><th>توزيع المخزون</th><th>سعر القطاعي</th><th>سعر الجملة</th><th>مقترح قطاعي</th><th>مقترح جملة</th><th>متوسط التكلفة</th><th>إجمالي التكلفة</th><th></th></tr>'+rows+'<tr><th colspan="14">الإجمالي</th><th colspan="2">'+f(l.reduce((a,i)=>a+value(i),0))+'</th></tr></table>';
}
function manualStockMoveForm(){
 if(!can("edit"))return;
 const itemOptions='<option value="">— اختر الصنف —</option>'+U(S.items.filter(i=>i.active!==false),i=>'<option value="'+i.id+'">'+factoryEsc(i.name+' — '+(i.sku||''))+'</option>');
 const warehouseOptions='<option value="">— اختر المخزن —</option>'+U(S.wh.filter(w=>w.active!==false&&!w.isGroup),w=>'<option value="'+w.id+'">'+factoryEsc(whPath(w.id))+'</option>');
 const accountOptions=U(S.accts.filter(a=>a.active!==false&&!a.isGroup),a=>'<option value="'+a.id+'">'+factoryEsc(a.code+' — '+a.name)+'</option>');
 sh('<h3>حركة مخزون يدوية</h3><p class="mu">تُرحّل الحركة إلى قاعدة البيانات وتُحدّث تكلفة المخزون والقيود المحاسبية في معاملة واحدة.</p>'+
 '<label>نوع الحركة</label><select id="sm-kind" required onchange="stockMoveKindChanged()"><option value="">— اختر نوع الحركة —</option><option value="receipt">إضافة رصيد / وارد</option><option value="issue">صرف مخزون</option><option value="transfer">تحويل بين مخزنين</option><option value="count">تسوية جرد فعلي</option></select>'+
 '<label>الصنف</label><select id="sm-item" required onchange="stockMoveFillVariants()">'+itemOptions+'</select>'+
 '<div id="sm-variant-wrap"><label>اللون / المقاس (اختياري)</label><select id="sm-variant"></select></div>'+
 '<label>المخزن المصدر</label><select id="sm-warehouse" required>'+warehouseOptions+'</select>'+
 '<div id="sm-destination-wrap" hidden><label>المخزن المحول إليه</label><select id="sm-destination" required>'+warehouseOptions+'</select></div>'+
 '<div id="sm-quantity-wrap"><label>الكمية</label><input id="sm-quantity" type="number" min="0.0001" step="0.0001" placeholder="الكمية"></div>'+
 '<div id="sm-count-wrap" hidden><label>الكمية الفعلية بعد الجرد</label><input id="sm-counted" type="number" min="0" step="0.0001" placeholder="الكمية الموجودة فعليًا"></div>'+
 '<div id="sm-cost-wrap"><label>تكلفة الوحدة</label><input id="sm-unit-cost" type="number" min="0" step="0.000001" placeholder="تكلفة الوحدة"></div>'+
 '<div id="sm-contra-wrap"><label>الحساب المقابل (اختياري)</label><select id="sm-contra"><option value="">الحساب الافتراضي حسب نوع الحركة</option>'+accountOptions+'</select></div>'+
 '<label>تاريخ الحركة</label><input id="sm-date" type="date" aria-label="تاريخ حركة المخزون">'+
 '<label>رقم مرجعي (اختياري)</label><input id="sm-reference" maxlength="60" placeholder="رقم إذن الإضافة أو الصرف">'+
 '<label>ملاحظات</label><textarea id="sm-notes" rows="2"></textarea>'+
 '<p id="sm-error" class="mu" role="status"></p><div class="row"><button onclick="saveManualStockMove()">حفظ الحركة</button>'+bk+'</div>');
 stockMoveFillVariants();stockMoveKindChanged();
}
function stockMoveFillVariants(){
 const item=it_(Number($("#sm-item")?.value)),select=$("#sm-variant");if(!select)return;
 const variants=(item?.variants||[]).filter(v=>v.is_active!==false);
 select.innerHTML='<option value="">— اختر اللون والمقاس —</option>'+U(variants,v=>'<option value="'+v.id+'">'+factoryEsc([v.colour,v.size].filter(Boolean).join(' / ')||v.v||v.code||'افتراضي')+'</option>');
 // Colour and size are optional: an item that has no variants posts the
 // movement without one, so the field is hidden rather than left empty.
 const wrap=$("#sm-variant-wrap");if(wrap)wrap.hidden=!variants.length;
}
function stockMoveKindChanged(){
 const kind=$("#sm-kind")?.value||"";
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
 if(!["receipt","issue","transfer","count"].includes(kind)){if(errorNode)errorNode.textContent="اختر نوع الحركة أولًا.";return}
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
  const {apiJson}=await import("./supabase.js?v=2");
  const {hydrateLegacyState}=await import("./read-bridge.js?v=9");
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
async function inventoryMastersForm(){
 if(!can("edit"))return;
 const groups=U(S.itemGroups||[],g=>'<div class="row sp"><span>'+factoryEsc(g.name)+'</span><span><button class="g" onclick="editInventoryGroup('+g.id+')">تعديل</button> <button class="g" onclick="deleteInventoryGroup('+g.id+')">حذف</button></span></div>');
 const units=U(S.units||[],u=>'<div class="row sp"><span>'+factoryEsc((u.name_ar||u.name)+' — '+u.code)+(u.is_active===false?' (موقوفة)':'')+'</span><span><button class="g" onclick="editInventoryUnit('+u.id+')">تعديل</button> <button class="g" onclick="toggleInventoryUnit('+u.id+','+(u.is_active===false?'true':'false')+')">'+(u.is_active===false?'تفعيل':'إيقاف')+'</button></span></div>');
 sh('<h3>مجموعات الأصناف ووحدات القياس</h3><div class="card"><b>إضافة مجموعة أصناف</b><input id="ig-name" placeholder="اسم المجموعة"><select id="ig-parent"><option value="">مجموعة رئيسية</option>'+U(S.itemGroups||[],g=>'<option value="'+g.id+'">'+factoryEsc(g.name)+'</option>')+'</select><button onclick="saveInventoryGroup()">إضافة المجموعة</button>'+groups+'</div><div class="card"><b>إضافة وحدة قياس</b><div class="row"><input id="iu-code" dir="ltr" placeholder="الكود مثل PCS"><input id="iu-name" placeholder="الاسم بالعربية"></div><input id="iu-en" placeholder="الاسم بالإنجليزية (اختياري)"><button onclick="saveInventoryUnit()">إضافة الوحدة</button>'+units+'</div>'+bk);
}
async function refreshInventoryMasters(){
 const {hydrateLegacyState}=await import("./read-bridge.js?v=9");await hydrateLegacyState({fresh:true});
}
async function saveInventoryGroup(){
 const name=$("#ig-name")?.value.trim();if(!name)return toast("اكتب اسم المجموعة");
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/groups",{method:"POST",body:JSON.stringify({name,parent_id:Number($("#ig-parent")?.value)||null})});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast("تمت إضافة المجموعة");}
 catch(e){toast(arError(e, "تعذر حفظ المجموعة"));}
}
async function editInventoryGroup(id){
 const row=(S.itemGroups||[]).find(g=>Number(g.id)===Number(id));if(!row)return;
 const name=prompt("اسم مجموعة الأصناف",row.name);if(name===null)return;
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/groups/"+id,{method:"PATCH",body:JSON.stringify({name})});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast("تم تعديل المجموعة");}
 catch(e){toast(arError(e, "تعذر تعديل المجموعة"));}
}
async function deleteInventoryGroup(id){
 if(!confirm("حذف مجموعة الأصناف؟ لا يمكن حذف مجموعة مرتبطة بأصناف أو مجموعات فرعية."))return;
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/groups/"+id,{method:"DELETE"});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast("تم حذف المجموعة");}
 catch(e){toast(arError(e, "تعذر حذف المجموعة"));}
}
async function saveInventoryUnit(){
 const code=$("#iu-code")?.value.trim().toUpperCase(),name=$("#iu-name")?.value.trim(),nameEn=$("#iu-en")?.value.trim()||name;
 if(!code||!name)return toast("أدخل كود الوحدة واسمها");
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/units",{method:"POST",body:JSON.stringify({code,name:nameEn,name_ar:name})});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast("تمت إضافة وحدة القياس");}
 catch(e){toast(arError(e, "تعذر حفظ الوحدة"));}
}
async function editInventoryUnit(id){
 const row=(S.units||[]).find(u=>Number(u.id)===Number(id));if(!row)return;
 const name=prompt("اسم الوحدة بالعربية",row.name_ar||row.name);if(name===null)return;
 const code=prompt("كود الوحدة",row.code);if(code===null)return;
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/units/"+id,{method:"PATCH",body:JSON.stringify({name,name_ar:name,code})});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast("تم تعديل الوحدة");}
 catch(e){toast(arError(e, "تعذر تعديل الوحدة"));}
}
async function toggleInventoryUnit(id,active){
 try{const row=(S.units||[]).find(u=>Number(u.id)===Number(id));if(!row)return;const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/units/"+id,{method:"PATCH",body:JSON.stringify({is_active:!!active})});if(error)throw error;await refreshInventoryMasters();inventoryMastersForm();toast(active?"تم تفعيل الوحدة":"تم إيقاف الوحدة");}
 catch(e){toast(arError(e, "تعذر تغيير حالة الوحدة"));}
}
async function editItemVariant(itemId,variantId){
 if(!can("edit"))return;
 const item=it_(itemId),variant=(item?.variants||[]).find(v=>Number(v.id)===Number(variantId));if(!variant)return;
 const colour=prompt("اللون",variant.colour||"");if(colour===null)return;
 const size=prompt("المقاس",variant.size||"");if(size===null)return;
 const barcode=prompt("الباركود",variant.barcode||"");if(barcode===null)return;
 const active=confirm("اضغط موافق لإبقاء المتغير نشطًا، أو إلغاء لإيقافه. إيقاف متغير له رصيد متاح مرفوض.");
 try{const {apiJson}=await import("./supabase.js?v=2");const {error}=await apiJson("/inventory/items/"+itemId+"/variants/"+variantId,{method:"PATCH",body:JSON.stringify({colour,size,barcode,is_active:active})});if(error)throw error;await refreshInventoryMasters();itemForm(itemId);toast("تم تحديث المتغير");}
 catch(e){toast(arError(e, "تعذر تحديث المتغير"));}
}
function recalc(){S.items.forEach(i=>{i.st={};i.val=0});S.mv.forEach(m=>{const i=it_(m.iid);if(i){i.st[m.v]=(i.st[m.v]||0)+m.q;i.val+=m.val}});sv();toast("تمت إعادة احتساب الأصناف (لا تتأثر الفواتير المنتهية)");render()}
function itemForm(id){
 if(id&&!can("edit"))return;
 const i=id?it_(id):null;
 IM=i?i.img:"";
 const variants=i?`<div class="card item-variants-card"><b>متغيرات اللون والمقاس</b>${U(i.variants||[],v=>`<div class="row sp"><span>${factoryEsc([v.colour,v.size].filter(Boolean).join(" / ")||v.code||"متغير")} — ${factoryEsc(v.barcode||"بدون باركود")}</span><button type="button" class="g" onclick="editItemVariant(${i.id},${v.id})">تعديل / إيقاف</button></div>`)}</div>`:"";
 const opening=i?"":'<div class="item-opening-field"><input id="a6" type="number" placeholder="رصيد أول المدة: 100"></div>';
 sh(`<h3>${i?"تحرير صنف":"صنف مخزون جديد"}</h3>
 <div class="row item-identity-row">
  <input id="a2" dir="ltr" placeholder="الرمز — يترك فارغًا للتوليد التلقائي" value="${i?factoryEsc(i.sku||""):""}">
  <input id="a1" placeholder="اسم الصنف: قماش جيرسي" value="${i?factoryEsc(i.name):""}">
  <input id="a8" placeholder="الموديل: Tommy 2026" value="${i?factoryEsc(i.model||""):""}">
 </div>
 <div class="row item-classification-row">
  <input id="a9" list="units" placeholder="الوحدة: متر" value="${i?factoryEsc(i.unit||""):""}">
  <div><label>مجموعة الصنف</label><select id="a10"><option value="">— اختر المجموعة (اختياري) —</option>${U(S.itemGroups||[],g=>`<option value="${g.id}" ${i&&String(i.groupId||"")===String(g.id)?"selected":""}>${factoryEsc(g.name)}</option>`)}</select></div>
  <div><label>النوع (المخزن الفرعي)</label><select id="a0" required><option value="">— اختر المخزن الفرعي —</option>${U(S.wh,w=>`<option value="${w.id}" ${i&&i.wh==w.id?"selected":""}>${factoryEsc(whPath(w.id))}</option>`)}</select></div>
 </div>
 <div class="row item-price-row">
  <input id="a3" type="number" placeholder="سعر الشراء: 90" value="${i?i.buy:""}">
  <input id="a4" type="number" placeholder="سعر القطاعي: 250" value="${i?i.retail:""}">
  <input id="a5" type="number" placeholder="سعر الجملة: 190" value="${i?i.wholesale:""}">
  <button type="button" class="g item-price-suggest" onclick="$('#a4').value=Math.round(+$('#a3').value*(1+S.pct.r/100)*100)/100;$('#a5').value=Math.round(+$('#a3').value*(1+S.pct.w/100)*100)/100">اقتراح السعر</button>
 </div>
 ${variants}
 <div class="row item-opening-image-row ${i?"item-image-only":""}">
  ${opening}
  <div class="item-image-field"><label>صورة الموديل</label><input type="file" accept="image/*" onchange="pick(this,v=>IM=v)">${IM?`<img src="${IM}" alt="صورة الموديل" width="60">`:""}</div>
 </div>
 <datalist id="units">${U((S.units||[]).filter(u=>u.is_active!==false),u=>`<option value="${factoryEsc(u.name_ar||u.name)}"></option>`)}<option>متر</option><option>كيلو</option><option>توب</option><option>قطعة</option></datalist>
 <div class="row fpage-actions item-form-actions"><button type="button" onclick="saveItem(${id||0})">حفظ</button>${bk}</div>`);
}
function saveItem(id){if(id&&!can("edit"))return;const n=$("#a1").value.trim();if(!n)return;if(!id&&!Number($("#a0")?.value)){toast("اختر المخزن الفرعي للصنف");$("#a0")?.focus();return}const o={name:n,sku:$("#a2").value.trim().replace(/[^\\x20-\\x7e]/g,""),unit:$("#a9").value||"قطعة",model:$("#a8")?$("#a8").value.trim():"",wh:+$("#a0").value,groupId:+$("#a10")?.value||0,buy:+$("#a3").value||0,retail:+$("#a4").value||0,wholesale:+$("#a5").value||0,img:IM};
 const duplicateSku=o.sku&&S.items.find(item=>String(item.id)!==String(id||"")&&String(item.sku||"").trim().toLowerCase()===o.sku.trim().toLowerCase());if(duplicateSku){toast("كود الصنف مستخدم بالفعل في صنف آخر");$("#a2")?.focus();return}
 if(id){const current=it_(id);if(!o.sku)o.sku=current.sku||"IT"+Number(id).toString(36).toUpperCase();Object.assign(current,o)}else{const itemId=uid();if(!o.sku)o.sku="IT"+itemId.toString(36).toUpperCase();const i={id:itemId,cloudId:String(itemId),...o,st:{},val:0};S.items.push(i);const q=+$("#a6").value||0;if(q){const c=q*o.buy;stk(td(),i,"-",q,c,"رصيد افتتاحي",0,i.id,"je",o.wh);post(td(),"OP-"+i.id,"رصيد افتتاحي صنف",[{a:ak("inv"),dr:c},{a:ak("cap"),cr:c}],"je",i.id)}}sv();cl()}
function wForm(){sh(`<h3>المخازن ومواقع التخزين</h3><p class="mu">كل مخزن له رصيد مستقل. تغيير الاسم لا يغيّر أرصدة المخزون أو الحركات التاريخية.</p>${U(S.wh,w=>`<div class="row sp">📁 ${whPath(w.id)} <button class="g" onclick="editWh(${w.id})">تعديل الاسم</button></div>`)}<input id="wn" placeholder="مخزن فرعي جديد: إكسسوارات"><div class="row fpage-actions"><button onclick="addWh()">إضافة</button>${bk}</div>`)}
function editWh(id){if(!can("edit"))return;const w=S.wh.find(x=>x.id==id);if(!w)return;sh(`<h3>تعديل اسم المخزن الفرعي</h3><input id="wn2" value="${whPath(w.id)}" placeholder="اسم المخزن"><div class="row fpage-actions"><button onclick="saveWh(${id})">حفظ</button>${bk}</div>`)}
function saveWh(id){if(!can("edit"))return;const w=S.wh.find(x=>x.id==id),n=$("#wn2").value.trim();if(!w||!n)return;if(S.wh.some(x=>x.id!=id&&x.name==n)){toast("اسم المخزن موجود بالفعل");return}if(!guard())return;w.name=n;sv();toast("تم تعديل اسم المخزن");cl()}
function addWh(){const n=$("#wn").value.trim();if(!n)return;if(S.wh.some(w=>w.name==n)){toast("المخزن موجود بالفعل");return}if(!guard())return;S.wh.push({id:uid(),name:n});sv();cl()}
function woForm(){sh(`<h3>هالك مخزون</h3><label>الصنف</label><select id="wi" required onchange="wvr()"><option value="">— اختر الصنف —</option>${U(S.items,i=>`<option value="${i.id}">${i.name}</option>`)}</select><select id="wv"></select><label>المخزن</label><select id="ww" required><option value="">— اختر المخزن —</option>${U(S.wh,w=>`<option value="${w.id}">${whPath(w.id)}</option>`)}</select><input id="wq" type="number" placeholder="الكمية الهالكة: 5"><input id="wd" placeholder="السبب: قص خاطئ"><input id="wdt" type="date" aria-label="تاريخ الهالك"><label>تحميل الهالك على</label><select id="wp" required><option value="">— اختر جهة تحميل الهالك —</option><option value="0">حساب هالك مخزن (مصروف)</option>${U(S.po.filter(o=>o.st<2),o=>`<option value="${o.id}">أمر إنتاج ${o.no} (يُضاف لتكلفته)</option>`)}</select><div class="row fpage-actions"><button onclick="saveWo()">حفظ</button>${bk}</div>`);wvr()}
const wvr=()=>{const item=it_(+$("#wi")?.value);$("#wv").innerHTML=item?`<option value="">— اختر اللون والمقاس —</option>`+U(Object.keys(item.st||{}),k=>`<option value="${factoryEsc(k)}">${factoryEsc(k)}</option>`):`<option value="">— اختر الصنف أولًا —</option>`};
async function saveWo(){
 const lockKey="saveWo:"+String(CUR?.id||"form");if(!lockFactorySave(lockKey))return;
 try{
  const i=it_(+$("#wi").value),q=+$("#wq").value,d=$("#wdt").value||td(),po=Number($("#wp").value),warehouseId=Number($("#ww").value);
  if(!i||!(q>0)||!warehouseId||$("#wp").value===""){toast("اختر الصنف والمخزن وجهة تحميل الهالك واكتب كمية صحيحة");return}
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
function editPO(id){if(!can("edit"))return;const o=S.po.find(x=>x.id==id);if(!o)return;if(o.manager_read_only){toast("أوامر الإنتاج المستوردة محفوظة كسجل تاريخي ولا يمكن تعديلها");return}poForm(o)}
function toggleProductionCodeMode(mode){const root=ACT||document,input=root.querySelector("#cd"),controls=root.querySelector(".production-code-controls");if(input)input.style.display=mode==="m"?"block":"none";if(controls)controls.classList.toggle("manual",mode==="m")}
function poForm(pre){pre=pre||{};const fw=FW();PS={mats:(pre.mats||[]).map(m=>({iid:m.iid,qty:m.qty,wh:m.wh||it_(m.iid)?.wh||0})),x:(pre.x||[]).map(x=>({...x})),grid:{},cs:[],zs:[],edit:pre.id||0};(pre.subs||[]).forEach(s=>{PS.grid[s.v]=s.qty;const[c,z]=s.v=="-"?["",""]:s.v.split(" / ");if(c&&!PS.cs.includes(c))PS.cs.push(c);if(z&&!PS.zs.includes(z))PS.zs.push(z)});
 sh(`<h3>أمر إنتاج ${pre.id?"— تعديل "+pre.no:"جديد"}</h3>${pre.id&&pre.st>0?`<div class="card">⚠️ الأمر مبدوء/مسلّم: الحفظ هيعكس صرف الخامات والتسليم ويرجّع الأمر لحالة «جديد».</div>`:""}<div class="row production-order-meta-row"><div class="production-code-field"><label for="cm">كود أمر الإنتاج</label><div class="production-code-controls"><select id="cm" required onchange="toggleProductionCodeMode(this.value)"><option value="">— اختر طريقة الكود —</option><option value="a" ${pre.id&&String(pre.no||"").startsWith("PO-")?"selected":""}>كود تلقائي</option><option value="m" ${pre.id&&!String(pre.no||"").startsWith("PO-")?"selected":""}>كود يدوي</option></select><input id="cd" placeholder="الكود: PO-0010" style="display:none"></div></div><div class="production-description-field"><label for="pdsc">البيان</label><input id="pdsc" placeholder="مثال: جاكيت Tommy" value="${pre.desc||""}"></div></div>
 <label>الصنف منتهي الصنع + المخزن الفرعي للاستلام</label><div class="row"><input id="pin" list="pil" placeholder="اسم الصنف (جديد أو موجود): جاكيت وتربروف" value="${pre.iname||""}"><select id="pwh" required><option value="">— اختر مخزن استلام الإنتاج —</option>${U(S.wh,w=>`<option value="${w.id}" ${pre.wh==w.id?"selected":""}>${whPath(w.id)}</option>`)}</select></div><datalist id="pil">${U(S.items.filter(i=>i.wh==fw),i=>`<option value="${i.name}">`)}</datalist>
 <label>الألوان والمقاسات وعدد القطع (اضغط «تطبيق» ليتوزع العدد على كل لون ومقاس)</label><div class="row"><input id="pcs" placeholder="الألوان: أحمر، أسود، أبيض"><input id="pzs" placeholder="المقاسات: S, M, L, XL"><input id="pcn" type="number" placeholder="عدد القطع لكل خلية: 10"><button type="button" onclick="applyG()">تطبيق</button><button type="button" class="g" onclick="clearProductionGrid()" title="تفريغ الألوان والمقاسات والكميات غير المحفوظة">تفريغ التوزيع</button></div><div id="pg"></div>
 <label>المواد الخام والمستلزمات — اختر المخزن ثم الصنف والكمية</label><div class="row production-material-entry"><select id="materialWarehouse" required onchange="fillProductionMaterialItems()"><option value="">— اختر مخزن الخامات —</option>${U(S.wh.filter(w=>w.id!=fw),w=>`<option value="${w.id}">${whPath(w.id)}</option>`)}</select><select id="materialItem"></select><input id="materialQty" type="number" min="0.001" step="0.001" placeholder="الكمية"><button type="button" onclick="addProductionMaterial()">+</button></div>
 <label>إضافة تكلفة غير مخزونة (تطريز / شحن / مصروفات تصنيع ...)</label><div class="row"><select id="xa"><option value="">— اختر حساب التكلفة —</option>${U(S.accts.filter(a=>a.t=="X"),a=>`<option value="${a.id}">${a.name}</option>`)}</select><input id="xn" placeholder="البيان: تطريز شعار"><input id="xm" type="number" placeholder="المبلغ: 5400"><button onclick="addX()">+</button></div><div id="pl"></div><div class="row fpage-actions"><button onclick="savePO()">حفظ</button>${bk}</div>`);drawP();fillProductionMaterialItems()}
const sp_=s=>s.split(/[,،\s]+/).map(x=>x.trim()).filter(Boolean);
function applyG(){const c=sp_($("#pcs").value),z=sp_($("#pzs").value),n=+$("#pcn").value||0;c.forEach(x=>{if(!PS.cs.includes(x))PS.cs.push(x)});z.forEach(x=>{if(!PS.zs.includes(x))PS.zs.push(x)});const cs=PS.cs.length?PS.cs:[""],zs=PS.zs.length?PS.zs:[""];cs.forEach(a=>zs.forEach(b=>{PS.grid[vk(a,b)]=n}));clr(["pcs","pzs","pcn"]);drawP()}
function clearProductionGrid(){
 const hasValues=Object.values(PS.grid||{}).some(value=>Number(value)>0)||(PS.cs||[]).length>0||(PS.zs||[]).length>0||["pcs","pzs","pcn"].some(id=>$("#"+id)?.value.trim());
 if(hasValues&&!confirm("سيتم تفريغ الألوان والمقاسات والكميات غير المحفوظة. هل تريد المتابعة؟"))return;
 PS.cs=[];PS.zs=[];PS.grid={};clr(["pcs","pzs","pcn"]);drawP();
}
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
  const d=td(),materialEffects=[],Ls=[],ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),oldMatCost=Number(o.matCost)||0,oldStatus=o.st;let matCost=0;
  (o.mats||[]).forEach(m=>{const i=it_(m.iid),w=m.wh||i.wh,v=bestV(i),c=avAt(i,w)*Number(m.qty||0);matCost+=c;materialEffects.push({i,w,v,qty:Number(m.qty||0),cost:c});Ls.push({a:ak("inv"),cr:c})});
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
function vEmp(){return ph(N.emp,`<button class="new" onclick="eForm()">+ موظف جديد</button>`)+`<table class="l"><tr><th>البطاقة</th><th>الاسم</th><th>التليفون</th><th>المحافظة / المدينة</th><th>العنوان</th><th>الصلاحيات</th><th>إجراءات</th></tr>${U(S.emp,e=>`<tr><td>${img(e.img)}</td><td>${e.name}</td><td>${e.p1}<br>${e.p2}</td><td>${e.gov||""} ${e.city||""}</td><td>${e.adr||""}</td><td>${(e.perm||[]).map(p=>N[p]||(p=="edit"?"تعديل بعد الحفظ":"حذف الحركات")).join("، ")}</td><td>${can("edit")?`<button class="g" onclick="eForm(${e.id})">تعديل</button>`:""}</td></tr>`)||'<tr><td colspan="7" class="mu">لا يوجد موظفون</td></tr>'}`}
const EMP_PERMISSION_TEMPLATES={
 sales:["cust","sale","sret","rc","edit"],
 purchasing:["supp","pur","pret","stock","edit"],
 warehouse:["stock","edit"],
 production:["prod","stock","edit"],
 accountant:["bank","rc","py","coa","je","rep","tl","edit"],
 viewer:["rep","tl"],
 operations:["cust","supp","sale","sret","pur","pret","stock","prod","bank","rc","py","rep","tl","edit"]
};
function employeeScreenAccess(e){
 const saved=e?.screenAccess;
 if(saved&&typeof saved==="object")return Object.fromEntries(T.map(([screen])=>[screen,["read","write"].includes(saved[screen])?saved[screen]:"none"]));
 const permissions=e?.perm||[];
 return Object.fromEntries(T.map(([screen])=>{
  const legacyScreen=screen==="statements"?"rep":screen;
  return [screen,permissions.includes(legacyScreen)?(permissions.includes("edit")?"write":"read"):"none"];
 }));
}
function setEmployeeScreenAccess(screen,mode,checked){
 const boxes=[...document.querySelectorAll('.employee-screen-choice[data-screen="'+screen+'"]')];
 boxes.forEach(box=>{box.checked=!!checked&&box.dataset.mode===mode;});
}
function readEmployeeScreenAccessForm(){
 return Object.fromEntries(T.map(([screen])=>{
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
 const access=Object.fromEntries(T.map(([screen])=>[screen,screens.includes(screen)||(screen==="statements"&&screens.includes("rep"))?mode:"none"]));
 renderEmployeeScreenAccess(access);
 const remove=$("#e-delete");if(remove)remove.checked=permissions.includes("del");
 const message=$("#er");if(message)message.textContent="تم تطبيق القالب. راجع صلاحية كل شاشة وصلاحية الحذف المنفصلة ثم اضغط حفظ.";
}
function employeeCloudPermissions(selected,screenAccess){
 const writable=Object.values(screenAccess||{}).includes("write");
 return {
  invoices:selected.some(x=>["sale","sret","pur","pret","rc","py"].includes(x)),
  inventory:selected.includes("stock"),customers:selected.includes("cust"),suppliers:selected.includes("supp"),
  production:selected.includes("prod"),reports:selected.some(x=>["rep","tl","ai","statements"].includes(x)),
  settings:selected.some(x=>["set","coa","je","bank"].includes(x)),
  edit:writable,delete:selected.includes("del")&&writable,selected:[...selected],
  screen_access:{...(screenAccess||{})}
 };
}
function eForm(id){
 if(id&&!can("edit"))return;
 const e=id?S.emp.find(x=>x.id==id):null;
 if(id&&!e)return;
 const screenAccess=employeeScreenAccess(e);
 idImg=e?e.img||"":"";
 const escE=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
 const accountCard=!e?`<div class="card employee-account-card"><label><input type="checkbox" id="e-account" onchange="toggleEmployeeAccount()"> إنشاء حساب دخول للموظف</label><div id="e-account-fields" hidden><label>اسم المستخدم</label><input id="e-username" dir="ltr" autocomplete="off" placeholder="3 إلى 40 حرفًا"><label>كلمة المرور الأولية</label><input id="e-password" type="password" dir="ltr" autocomplete="new-password" minlength="10" maxlength="128" placeholder="10 أحرف على الأقل"><label>تأكيد كلمة المرور</label><input id="e-password-confirm" type="password" dir="ltr" autocomplete="new-password" minlength="10" maxlength="128"><p class="mu">سيتم إنشاء الحساب فورًا. الموظف يدخل باسم المستخدم وكلمة المرور، ويمكنه تغيير كلمة المرور بعد الدخول.</p></div></div>`:"";
 let h="<h3>"+(e?"تعديل بيانات موظف":"تعيين موظف")+"</h3>";
 h+='<div class="row employee-contact-row"><input id="e1" placeholder="اسم الموظف" value="'+escE(e?.name)+'"><input id="e2" type="tel" dir="ltr" placeholder="رقم التليفون 1 (اختياري)" value="'+escE(e?.p1)+'"><input id="e3" type="tel" dir="ltr" placeholder="رقم التليفون 2 (اختياري)" value="'+escE(e?.p2)+'"></div>';
 h+=addrF(e||{});
 h+='<div class="row employee-account-image-row '+(e?'employee-image-only':'')+'">'+accountCard+'<div class="employee-id-image"><label>صورة البطاقة (اختياري)</label><input type="file" accept="image/*" onchange="pick(this,v=>idImg=v)">'+(idImg?'<img src="'+escE(idImg)+'" alt="صورة بطاقة الموظف">':'')+'</div></div>';
 h+='<div class="employee-access-level"><label>قالب جاهز للصلاحيات</label><select id="e-template" onchange="applyEmployeePermissionTemplate(this.value)"><option value="">اختر قالبًا أو خصص يدويًا</option><option value="sales">مبيعات</option><option value="purchasing">مشتريات</option><option value="warehouse">مخازن</option><option value="production">إنتاج</option><option value="accountant">محاسب</option><option value="viewer">مشاهدة فقط</option><option value="operations">إدارة تشغيل</option></select></div>';
 h+='<p class="mu employee-permission-model-note">حدد لكل شاشة مستوى واحدًا فقط: قراءة فقط أو قراءة / كتابة. صلاحية حذف الحركات منفصلة ولا تُمنح تلقائيًا مع الكتابة.</p>';
 h+='<div class="row employee-screen-heading"><b>صلاحيات الشاشات</b><button type="button" class="g" onclick="toggleAllEmployeePermissions(this)">تحديد الكل</button></div>';
 h+='<div class="employee-screen-permissions">'+U(T,t=>'<div class="employee-screen-permission"><span>'+t[2]+'</span><label><input type="checkbox" class="employee-screen-choice" data-screen="'+t[0]+'" data-mode="read" onchange="setEmployeeScreenAccess(\''+t[0]+'\',\'read\',this.checked)" '+(screenAccess[t[0]]==="read"?"checked":"")+'> قراءة فقط</label><label><input type="checkbox" class="employee-screen-choice" data-screen="'+t[0]+'" data-mode="write" onchange="setEmployeeScreenAccess(\''+t[0]+'\',\'write\',this.checked)" '+(screenAccess[t[0]]==="write"?"checked":"")+'> قراءة / كتابة</label></div>')+'</div>';
 h+='<div class="row employee-global-permissions"><label><input type="checkbox" id="e-delete" '+(e&&(e.perm||[]).includes("del")?"checked":"")+'> حذف الحركات — صلاحية منفصلة</label></div>';
 h+='<p id="er" class="mu"></p><div class="row fpage-actions employee-form-actions"><button type="button" onclick="saveE('+(id||0)+')">حفظ</button>'+bk+'</div>';
 sh(h);
 if(e)gvChg(e.city||"");
}
function toggleEmployeeAccount(){const f=$g("#e-account-fields"),enabled=!!$g("#e-account")?.checked;if(f)f.hidden=!enabled;for(const el of [$g("#e-username"),$g("#e-password"),$g("#e-password-confirm")])if(el){el.required=enabled;el.setAttribute("aria-required",String(enabled));if(!enabled)el.value="";}}
function toggleAllEmployeePermissions(btn){
 const screens=T.map(([screen])=>screen);
 const all=screens.length>0&&screens.every(screen=>!!document.querySelector('.employee-screen-choice[data-screen="'+screen+'"]:checked'));
 screens.forEach(screen=>setEmployeeScreenAccess(screen,"read",!all));
 if(btn)btn.textContent=all?"تحديد الكل":"إلغاء تحديد الكل";
}
async function saveE(id){
 if(id&&!can("edit"))return;
 const n=$("#e1").value.trim(),a=$("#e2").value.trim(),b=$("#e3").value.trim();
 const old=id?S.emp.find(x=>x.id==id):null;
 if(!n){$("#er").textContent="اكتب اسم الموظف على الأقل";return;}
 if(!guard())return;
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
  const {supabase,getCurrentContext}=await import("./supabase.js?v=2");
  const ctx=await getCurrentContext();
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
   const {data:created,error}=await supabase.functions.invoke("create-employee-account",{
    body:{company_id:companyId,username,password,full_name:n,permissions,
     profile:{phone1:a,phone2:b,governorate:data.gov||"",city:data.city||"",address:data.adr||""}}
   });   if(error||created?.success!==true)throw new Error(created?.error||arError(error, "تعذر إنشاء الحساب"));
   authUserId=created.user_id;
   employeeProfileId=Number(created.employee_profile_id);
  }else if(old){
   const {error:profileError}=await supabase.rpc("update_employee_profile",{
    p_company_id:companyId,p_employee_id:old.id,p_payload:employeePayload
   });
   if(profileError)throw profileError;
   if(old.authUserId){
    const {error:permissionError}=await supabase.rpc("update_employee_permissions",{
     p_company_id:companyId,p_employee_id:old.authUserId,p_permissions:permissions
    });
    if(permissionError)throw permissionError;
   }
  }else{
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
    const {error:uploadError}=await supabase.storage.from("employee-documents").upload(imagePath,blob,{upsert:true,contentType:blob.type});
    if(uploadError)throw uploadError;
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
function vAi(){return ph(N.ai)+`<section class="card ai-partner-lookup"><h3>كشف حساب عميل أو مورد</h3><p class="mu">اختر نوع الحساب ثم اختر الاسم لفتح كشف الحساب وحركاته ورصيده.</p><div class="row"><div class="ai-partner-field"><label for="assistant-partner-kind">نوع الحساب</label><select id="assistant-partner-kind" onchange="fillAssistantPartners()"><option value="customer">عميل</option><option value="supplier">مورد</option></select></div><div class="ai-partner-field"><label for="assistant-partner-id">اسم العميل أو المورد</label><select id="assistant-partner-id"></select></div><button type="button" onclick="openAssistantPartnerStatement()">فتح كشف الحساب</button></div></section><div class="card"><p class="mu">مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.</p><div class="row ai-prompts"><button class="g" onclick="askPreset('إجمالي المبيعات')">إجمالي المبيعات</button><button class="g" onclick="askPreset('إجمالي المشتريات')">إجمالي المشتريات</button><button class="g" onclick="askPreset('أكثر صنف مبيعًا')">أكثر صنف مبيعًا</button><button class="g" onclick="askPreset('عدد العملاء')">عدد العملاء</button><button class="g" onclick="askPreset('قيمة المخزون')">قيمة المخزون</button></div><textarea id="aq" rows="3" placeholder="اكتب سؤالك هنا..."></textarea><button onclick="ask()">اسأل</button><div id="aa" style="white-space:pre-wrap;margin-top:10px"></div></div>`}
function fillAssistantPartners(){const kind=$("#assistant-partner-kind")?.value||"customer",select=$("#assistant-partner-id");if(!select)return;const list=S.partners.filter(p=>kind==="supplier"?p.s:p.c).sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"));select.innerHTML=list.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");if(!list.length)select.innerHTML='<option value="">لا توجد أسماء مسجلة في هذا القسم</option>';}
function openAssistantPartnerStatement(){const kind=$("#assistant-partner-kind")?.value||"customer",id=Number($("#assistant-partner-id")?.value);if(!id){toast("اختر اسم العميل أو المورد أولاً");return}drillPartner(id,kind)}
function askPreset(q){const e=$("#aq");if(e)e.value=q;ask()}
function normalizeAssistantText(v){return String(v||"").toLowerCase().replace(/[ً-ْـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").trim()}
function localAssistantAnswer(question){const q=normalizeAssistantText(question),money=n=>Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+" ج.م";const partner=S.partners.find(p=>normalizeAssistantText(p.name)&&q.includes(normalizeAssistantText(p.name)));if(partner&&/(رصيد|حساب|مديون|مستحق)/.test(q)){const b=pbal(partner.id);return "كشف "+partner.name+": الرصيد "+money(Math.abs(b))+(b>0?" — مستحق للشركة":b<0?" — مستحق للطرف":" — الرصيد متزن")+". يعتمد ذلك على الحركات المسجلة حاليًا."}const item=S.items.find(x=>normalizeAssistantText(x.name)&&q.includes(normalizeAssistantText(x.name)));if(item){const qty=tq(item),cost=av(item);if(/بيع|مبيعات|اتباع/.test(q)){const sold=S.docs.filter(d=>d.t==="sale").flatMap(d=>d.lines||[]).filter(l=>l.iid==item.id||normalizeAssistantText(l.name)===normalizeAssistantText(item.name)).reduce((n,l)=>n+(+l.qty||0),0);return "الصنف "+item.name+": الكمية المباعة المسجلة "+qf(sold)+"، والمتاح بالمخزون "+qf(qty)+" "+(item.unit||"وحدة")+". تقدر تطلب تقرير حركة الصنف لمراجعة التفاصيل."}return "بيانات الصنف "+item.name+": المتاح "+qf(qty)+" "+(item.unit||"وحدة")+", متوسط التكلفة "+money(cost)+", وقيمة المخزون التقديرية "+money(qty*cost)+"."}const inPeriod=d=>(!S.per?.from||d.date>=S.per.from)&&(!S.per?.to||d.date<=S.per.to),sales=S.docs.filter(d=>d.t==="sale"&&inPeriod(d)).reduce((n,d)=>n+(+d.total||0),0),purchases=S.docs.filter(d=>d.t==="pur"&&inPeriod(d)).reduce((n,d)=>n+(+d.total||0),0),soldLines=S.docs.filter(d=>d.t==="sale"&&inPeriod(d)).flatMap(d=>d.lines||[]),best=Object.entries(soldLines.reduce((a,l)=>{const k=l.name||"غير محدد";a[k]=(a[k]||0)+(+l.qty||0);return a},{})).sort((a,b)=>b[1]-a[1])[0];if(/اجمالي|إجمالي|مجموع/.test(question)&&/مبيع|بيع|مبيعات/.test(q))return "إجمالي فواتير البيع المسجلة: "+money(sales)+". عدد فواتير البيع: "+S.docs.filter(d=>d.t==="sale").length+".";if(/اجمالي|مجموع/.test(q)&&/شراء|مشتريات/.test(q))return "إجمالي فواتير الشراء المسجلة: "+money(purchases)+". عدد فواتير الشراء: "+S.docs.filter(d=>d.t==="pur").length+".";if(/اكتر|اكثر|اعلى|افضل/.test(q)&&/صنف|منتج/.test(q))return best?"أكثر صنف مبيعًا حسب الكميات المسجلة: "+best[0]+" بعدد "+qf(best[1])+" قطعة.":"لا توجد فواتير بيع مسجلة لحساب أكثر الأصناف مبيعًا.";if(/عدد|كام/.test(q)&&/عميل/.test(q))return "عدد العملاء المسجلين: "+S.partners.filter(p=>p.c).length+".";if(/عدد|كام/.test(q)&&/مورد/.test(q))return "عدد الموردين المسجلين: "+S.partners.filter(p=>p.s).length+".";if(/عدد|كام/.test(q)&&/صنف|منتج/.test(q))return "عدد الأصناف المسجلة: "+S.items.length+".";if(/مخزون|مخازن|رصيد مخزون/.test(q))return "عدد الأصناف: "+S.items.length+". إجمالي قيمة المخزون التقديرية: "+money(S.items.reduce((n,i)=>n+(+i.val||tq(i)*av(i)),0))+".";if(/انتاج|إنتاج|امر|أمر/.test(q))return "أوامر الإنتاج المسجلة: "+S.po.length+". الأوامر الجاري تنفيذها: "+S.po.filter(o=>+o.st===1).length+". المكتملة: "+S.po.filter(o=>+o.st===2).length+".";return "أقدر أجاوب من بيانات الشركة عن أرصدة العملاء والموردين، حركة الأصناف، المبيعات والمشتريات، المخزون، وأوامر الإنتاج. اكتب اسم العميل أو الصنف أو اسأل عن إجمالي المبيعات أو عدد العملاء. إذا كانت القائمة فارغة فستظهر الإجابة صفرًا حتى تسجل بيانات فعلية."}
function ask(){const q=$("#aq").value.trim(),out=$("#aa");if(!q)return;out.textContent="جارٍ تحليل بيانات الشركة...";try{out.textContent=localAssistantAnswer(q)}catch(e){out.textContent="تعذر تحليل السؤال: "+(arError(e, ""))}}

/* ===== reports ===== */
const RL=[["is","قائمة الدخل"],["bs","المركز المالي"],["tb","ميزان المراجعة"],["gl","دفتر الأستاذ (حساب)"],["jl","كل الحركات المحاسبية"],["sale","فواتير البيع"],["sret","مرتجعات البيع"],["pur","فواتير الشراء"],["pret","مرتجعات الشراء"],["rc","المقبوضات"],["py","المدفوعات"],["mv","سجل حركات المخزون (تفصيلي)"],["im","حركة الأصناف"],["wo","الهالك"],["po","تكلفة أوامر الإنتاج"],["st","كشف حساب عميل / مورد (مدمج)"],["bl","أرصدة العملاء والموردين"],["cash","أرصدة الخزائن والبنوك"],["ar","أعمار مديونية العملاء"],["ap","أعمار مديونية الموردين"],["sv","تقييم المخزون"],["sc","مبيعات حسب العميل"],["si","مبيعات حسب الصنف"],["ps","مشتريات حسب المورد"],["ex","المصروفات حسب الحساب"],["pf","الأرباح: تصنيع / مشتريات"],["pv","تقرير مخصص (Pivot)"]];
const inR=d=>(!R.from||d>=R.from)&&(!R.to||d<=R.to),fdoc=t=>S.docs.filter(d=>d.t==t&&inR(d.date)&&(R.cat=="all"||d.cat==R.cat)),tb2=(h,rows,foot)=>`<table class="l"><tr>${U(h,x=>`<th>${x}</th>`)}</tr>${U(rows,r=>`<tr>${U(r,c=>`<td>${c}</td>`)}</tr>`)||`<tr><td colspan="${h.length}" class="mu">لا توجد حركات</td></tr>`}${foot?`<tr>${U(foot,c=>`<th>${c}</th>`)}</tr>`:""}</table>`;
function rpr(k){R.quickPeriod=k;[R.from,R.to]=rng(k);render()}
function toggleReportDates(btn){
 const panel=(ACT||document).querySelector("#report-date-panel");if(!panel)return;
 const open=panel.hidden;panel.hidden=!open;btn.setAttribute("aria-expanded",String(open));
 btn.textContent=open?"إخفاء الفترة":"تحديد الفترة";
}
function vRep(){
 if(!R.rep){
  const groups=[
   {title:"التقارير المالية",ids:["is","bs","tb","gl","jl"]},
   {title:"المبيعات والمشتريات",ids:["sale","sret","pur","pret","rc","py","sc","si","ps","ex"]},
   {title:"العملاء والموردون",ids:["st","bl","ar","ap"]},
   {title:"النقدية والمخزون والإنتاج",ids:["cash","mv","im","wo","po","sv","pf","pv"]}
  ];
  const nRep=groups.reduce((n,g)=>n+g.ids.length,0);
  return ph(N.rep,'<span class="preview-chip">'+nRep+(LANGEN?' reports available':' تقريرًا متاحًا')+'</span>')+
   '<div class="preview-report-intro"><b>القوائم المالية الكاملة</b><span>قائمة الدخل والمركز المالي وميزان المراجعة في شاشات مترابطة، مع احتساب القيم من السجلات الفعلية.</span><button type="button" onclick="go(\'statements\')">عرض القوائم المالية</button></div>'+
   '<div class="preview-report-grid">'+groups.map(group=>'<article class="preview-report-group"><h3>'+group.title+'<span>'+group.ids.length+(LANGEN?' reports':' تقارير')+'</span></h3><ul>'+group.ids.map(id=>{const item=RL.find(row=>row[0]===id);return item?'<li><button type="button" data-report-open="'+id+'" onclick="R.rep=\''+id+'\';render()">'+item[1]+'</button></li>':''}).join('')+'</ul></article>').join('')+'</div>';
 }
 const sqlButton=["tb","is","bs","sv"].includes(R.rep)?'<button type="button" class="g" data-sql-report="'+R.rep+'" onclick="loadSqlReport(this.dataset.sqlReport)">عرض التقرير من قاعدة البيانات</button>':"";
 const periodButtons=[["d","اليوم"],["w","هذا الأسبوع"],["m","هذا الشهر"]].map(([key,label])=>'<button type="button" class="g filter-quick-period '+(R.quickPeriod===key?'on':'')+'" aria-pressed="'+String(R.quickPeriod===key)+'" onclick="rpr(\''+key+'\')">'+label+'</button>').join("");
 return ph((RL.find(r=>r[0]==R.rep)||[])[1],sqlButton+`<button class="g" onclick="repPrint()">🖨️ طباعة</button><button class="g" onclick="R.rep='';render()">كل التقارير</button>`)+`<div class="card filter-card report-filter-card"><div class="filter-controls"><div class="filter-actions">${periodButtons}<button type="button" class="g filter-date-toggle" aria-expanded="false" onclick="toggleReportDates(this)">تحديد الفترة</button></div><div class="filter-value-field"><label>نوع المنتجات</label><select onchange="R.cat=this.value;render()">${sel(R.cat,[["all","الكل"],["mfg","تصنيع"],["sup","مشتريات (بضاعة من بره)"]])}</select></div></div><div id="report-date-panel" class="filter-date-panel" hidden><div class="filter-date-field"><label>من تاريخ</label><input type="date" value="${R.from}" onchange="R.from=this.value;R.quickPeriod='';render()"></div><div class="filter-date-field"><label>إلى تاريخ</label><input type="date" value="${R.to}" onchange="R.to=this.value;R.quickPeriod='';render()"></div></div></div>`+REP[R.rep]();
}
async function loadSqlReport(key){
 const routes={tb:"trial-balance",is:"profit-loss",bs:"balance-sheet",sv:"stock-valuation"};
 const route=routes[key];if(!route)return;
 const query=new URLSearchParams();
 if(key==="tb"||key==="is"){if(R.from)query.set("start",R.from);if(R.to)query.set("end",R.to||td());}
 if(key==="bs")query.set("as_of",R.to||td());
 if(key==="sv"&&R.wh)query.set("warehouse_id",String(R.wh));
 try{
  const {apiJson}=await import("./supabase.js?v=2");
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
const dlines=t=>fdoc(t).flatMap(d=>d.lines.map(l=>[sd(d),d.no,pn(d.pid),CT[d.cat],l.name,l.v,l.unit||"",qf(l.qty),f(l.price),f(l.qty*l.price),l.note||""])),to_=()=>R.to||td(),DH=["وقت التسجيل","الرقم","الطرف","التبويب","الصنف","لون / مقاس","الوحدة","الكمية","السعر","الإجمالي","البيان"];
let PVR={rows:[],cols:[]};
const PD={"الطرف":(d,l)=>pn(d.pid),"الصنف":(d,l)=>l.name,"التصنيف":d=>CT[d.cat],"النوع (المخزن)":(d,l)=>whn((it_(l.iid)||{}).wh)||"بند حر","الوحدة":(d,l)=>l.unit||"-","اللون":(d,l)=>l.v.split(" / ")[0],"المقاس":(d,l)=>l.v.split(" / ")[1]||"-","اليوم":d=>dfm(d.date),"الشهر":d=>d.date.slice(0,7),"التاريخ":d=>dfm(d.date),"رقم الفاتورة":d=>d.no,"الكمية":(d,l)=>qf(l.qty),"سعر الوحدة":(d,l)=>f(l.price),"الإجمالي":(d,l)=>f(l.qty*l.price),"التكلفة":(d,l)=>f(l.qty*(l.cost||0)),"الربح":(d,l)=>f(l.qty*(l.price-(l.cost||0)))};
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
let ACT=null,CUR=null,TB=[],SAVING=0,LANGEN=false,TRON=false,PRF={theme:"",lang:"ar"},FL={},WZ={};
try{PRF=Object.assign(PRF,JSON.parse(localStorage.getItem("mgr6pref")||"{}"));if(PRF.theme==="auto")PRF.theme=""}catch(e){}
// Remember each screen's date-range panel state across navigation and sessions.
// Period panels open only when the user asks. The old saved-state restore is
// gone on purpose: it reopened panels that the user had not opened this session.
function persistFilterDateUi(){/* deliberately not persisted; see above */}
const guard=()=>{if(SAVING)return false;SAVING=1;setTimeout(()=>SAVING=0,700);return true};
const toast=m=>{const e=$g("#toast");e.textContent=m;e.style.display="block";if(LANGEN)e.textContent=trs(m);clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",2800)};
const bk=`<button class="g doc-back" onclick="tryClose()">${ico("back")}<span>رجوع</span></button>`;
const SCR={home:()=>vHome(),bank:()=>vBank(),rc:()=>vVch("in"),py:()=>vVch("out"),cust:()=>vParty(1),supp:()=>vParty(0),sale:()=>vDocs("sale"),sret:()=>vDocs("sret"),pur:()=>vDocs("pur"),pret:()=>vDocs("pret"),stock:()=>vStock(),prod:()=>vProd(),coa:()=>vCoa(),je:()=>vJe(),tl:()=>vTl(),emp:()=>vEmp(),rep:()=>vRep(),statements:()=>vStatements(),ai:()=>vAi(),set:()=>vSet(),screens:()=>vScreens()};
/* ---- preferences: theme + language ---- */
function savePref(){try{localStorage.setItem("mgr6pref",JSON.stringify(PRF))}catch(e){}}
function applyPref(){const r=document.documentElement;if(PRF.theme)r.setAttribute("data-theme",PRF.theme);else r.removeAttribute("data-theme");LANGEN=PRF.lang=="en";r.lang=LANGEN?"en":"ar";r.dir=LANGEN?"ltr":"rtl";window.dispatchEvent(new Event("factory-language-changed"));const dark=PRF.theme?PRF.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches,thb=$g("#thb");if(thb){thb.textContent=dark?"☀️":"🌙";thb.title=dark?"التبديل إلى الوضع الفاتح":"التبديل إلى الوضع الداكن";thb.setAttribute("aria-label",thb.title)}trTree(document.body)}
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
function netUp(){const e=$g("#net");if(!e)return;const connected=navigator.onLine&&window.__factoryDatabaseFirstReady===true&&!window.__factoryDatabaseFirstFailed;e.classList.toggle("online",connected);e.classList.toggle("offline",!connected);e.setAttribute("aria-label",connected?(LANGEN?"Connected":"متصل"):(LANGEN?"Disconnected":"غير متصل"));e.title=connected?(LANGEN?"Connected":"متصل"):(LANGEN?"Disconnected":"غير متصل")}
addEventListener("online",netUp);addEventListener("offline",netUp);addEventListener("factory-database-ready",netUp);addEventListener("factory-db-startup-error",netUp);addEventListener("factory-db-connection-state",netUp);
function syncPage(){
  let queued=0;
  try{const q=JSON.parse(localStorage.getItem("ms-factory-db-queue-v1")||"[]");queued=Array.isArray(q)?q.length:0}catch(e){}
  const offline=!navigator.onLine||window.__factoryOfflineMode===true;
  const ready=window.__factoryDatabaseFirstReady===true;
  const status=window.__factoryDatabaseFirstFailed?"🔴 فشل الاتصال بقاعدة البيانات":offline?(queued?"🔴 غير متصل - تغييرات محفوظة محليًا":"🔴 غير متصل - العمل دون اتصال"):queued?"🟡 توجد تغييرات في انتظار الإرسال":ready?"🟢 متصل - الحفظ المباشر على قاعدة البيانات":"🟡 جارٍ الاتصال بقاعدة البيانات";
  const role=cloudProfile()?.is_admin===true?"مدير النظام":"حساب موظف";
  const c=[
    ["فواتير ومرتجعات",S.docs.length],
    ["سندات قبض ودفع",S.vch.length],
    ["أوامر إنتاج",S.po.length],
    ["قيود يومية",S.je.filter(j=>j&&j.id).length],
    ["حركات المخزون",S.mv.length],
    ["أصناف",S.items.length],
    ["عملاء وموردون",S.partners.length],
    ["هالك مخزون",S.wo.length]
  ];
  sh(`<div class="ph"><h3>حالة الاتصال وقاعدة البيانات</h3>${bk}</div>
  <div class="card">
    <p>الاتصال: <b>${navigator.onLine?"🟢 متصل بالإنترنت":"🔴 غير متصل"}</b></p>
    <p>نوع الحساب: <b>${role}</b></p>
    <p>حالة الحفظ: <b>${status}</b></p>
    <p>التغييرات المعلقة: <b>${queued}</b></p>
  </div>
  <table class="l"><tr><th>البيانات</th><th>العدد على هذا الجهاز</th></tr>${U(c,x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`)}</table>
  <p class="mu">عند الاتصال بالإنترنت، تتم قراءة البيانات وحفظ كل سجل متغير مباشرة في قاعدة البيانات. لا يتم رفع نسخة الشركة كاملة مع كل عملية حفظ.</p>
  <p class="mu">عند انقطاع الإنترنت فقط، تُحفظ التغييرات محليًا في قائمة انتظار، ثم تُرسل عند عودة الاتصال مع التحقق من عدم الكتابة فوق تعديل أحدث من جهاز آخر.</p>
  ${queued&& !offline?'<button class="g" onclick="window.__factoryDatabaseSyncNow && window.__factoryDatabaseSyncNow()">إرسال التغييرات المعلقة الآن</button>':""}`);
}
/* ---- tabbed workspace ---- */
function newTab(kind,sid,title){const el=document.createElement("div");el.style.display="none";$g("#m").appendChild(el);const t={id:uid(),kind,sid,title,el,dirty:0,form:0,st:null};const mark=()=>{if(t.form&&!t.dirty){t.dirty=1;drawTabs()}};el.addEventListener("input",mark);el.addEventListener("change",mark);TB.push(t);return t}
const gst=()=>({D,PS,V,J,IM,idImg,LB,WZ}),sst=o=>{({D,PS,V,J,IM,idImg,LB,WZ}=o)};
function actTab(t,np){if(CUR&&CUR!==t)CUR.st=gst();if(t.kind==="screen")resetPeriodFiltersForScreen(t.sid);CUR=t;ACT=t.el;TB.forEach(x=>{x.el.style.display=x===t?"":"none";if(x.dialog&&x!==t&&x.dialog.open)x.dialog.close()});if(t.st)sst(t.st);if(t.kind=="screen")tab=t.sid;if(!np){hs=hs.slice(0,hi+1);if(hs[hs.length-1]!==t.id)hs.push(t.id);hi=hs.length-1}$g("#ttl").textContent=t.kind=="screen"?N[t.sid]:t.title;nav();drawTabs();if(t.dialog&&!t.dialog.open)t.dialog.showModal();if(t.kind=="screen")render()}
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
function render(){if(!CUR||CUR.kind!="screen")return;RENDER_GEN++;ACT.innerHTML=SCR[CUR.sid]();enh()}
function sh(h,ti,opts){const m=h.match(/<h3[^>]*>([\s\S]*?)<\/h3>/),t=newTab("page",0,ti||(m?m[1].replace(/<[^>]+>/g,"").trim():"صفحة"));t.form=/onclick="(save|conf|apply|addWh|importGo|tplSave|curAdd)/.test(h);t.el.innerHTML=`<div class="fpage">${h}</div>`;if(opts?.modal){const dlg=document.createElement("dialog");dlg.className="ms-dialog"+(opts.wide?" ms-dialog-wide":"")+(opts.partner?" ms-dialog-partner":"");if(opts.partner)t.el.classList.add("ms-dialog-body");dlg.setAttribute("aria-label",t.title);dlg.appendChild(t.el);document.body.appendChild(dlg);t.dialog=dlg;dlg.addEventListener("cancel",event=>{event.preventDefault();closeTab(t)});dlg.addEventListener("click",event=>{if(event.target===dlg)closeTab(t)})}actTab(t);enh();scrollTo(0,0)}
function closeTab(t,force){if(!t)return;if(!force&&t.dirty){askClose(t);return}const wasCur=CUR===t;if(t.dialog){if(t.dialog.open)t.dialog.close();t.dialog.remove()}t.el.remove();TB.splice(TB.indexOf(t),1);hs=hs.filter(x=>x!==t.id);hi=Math.min(hi,hs.length-1);if(wasCur){CUR=null;ACT=null;const id=[...hs].reverse().find(x=>TB.some(y=>y.id===x)),n=TB.find(y=>y.id===id)||TB.find(y=>y.kind==="screen");if(n)actTab(n,1);else go("home")}else drawTabs()}
function tryClose(){closeTab(CUR)}
const cl=()=>{if(CUR&&CUR.kind=="page")closeTab(CUR,1);else render()};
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
function drawTabs(){
 $g("#tabs").innerHTML=TB.map(t=>{
  const title=String(t.title||"").replace(/^\s*\d{2,}\s*[-–—ـ:|]+\s*/,""),active=t===CUR,safeTitle=title.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  return `<div class="tb-group">
   <button type="button" class="tb ${active?"on":""}" aria-pressed="${active}" title="${safeTitle}" onclick="actTab(TB.find(x=>x.id==${t.id}))"><span class="tb-label">${t.dirty?"● ":""}${safeTitle}</span></button>
   <button type="button" class="tb-close" aria-label="إغلاق تبويب ${safeTitle}" title="إغلاق التبويب" onclick="closeTab(TB.find(x=>x.id==${t.id}))">✕</button>
  </div>`;
 }).join("");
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
 // Before the database answers, S is still the seed. Writing that over a
 // stored brand would replace the company logo with the placeholder on the
 // boot and sign-in screens, which is exactly where it is most visible.
 let previous=null;
 try{previous=JSON.parse(localStorage.getItem("factory-branding")||"null");}catch(_){}
 const unhydrated=!S?.__hydrated;
 if(unhydrated&&previous&&previous.name&&!logo&&previous.logo)return;
 const value=JSON.stringify({name,logo});
 try{if(localStorage.getItem("factory-branding")!==value)localStorage.setItem("factory-branding",value);}
 catch(error){try{localStorage.setItem("factory-branding",JSON.stringify({name,logo:""}));}catch(_){}}
}
function nav(){
 document.title=S.name;
 cachePublicFactoryBranding();
 syncBrandIcons();
 const cp=cloudProfile();
 if(cp&&!cp.is_admin){$g("#who").innerHTML='<option value="0">حساب الموظف</option>';$g("#who").disabled=true;}
 else{$g("#who").disabled=false;$g("#who").innerHTML=`<option value="0">الأدمن / Admin</option>`+U(S.emp,e=>`<option value="${e.id}" ${who==e.id?"selected":""}>${e.name}</option>`);}
 const items=allowed();
 // The highlight follows the open screen. SB_LAST only exists to keep the menu
 // pinned while a drill-down tab (which has no sidebar entry) is open, so it must
 // never win over a screen that is actually open: doing that marked one entry in
 // the sidebar and a different screen in the tab strip.
 const openSid=CUR&&CUR.kind=="screen"?CUR.sid:null;
 if(openSid&&items.some(t=>t[0]===openSid)){SB_LAST=openSid;try{localStorage.setItem("factory-sidebar-last",SB_LAST)}catch(e){}}
 const cs=openSid&&items.some(t=>t[0]===openSid)?openSid:(items.some(t=>t[0]===SB_LAST)?SB_LAST:tab);
 const renderLink=t=>`<a href="#" class="${t[0]==cs?"on":""}" ${t[0]==cs?'aria-current="page"':""}
  onclick="handleNavClick(event, '${t[0]}')"
  ondblclick="event.preventDefault(); go('${t[0]}',0,true);"
  onauxclick="if(event.button==1){event.preventDefault(); go('${t[0]}',0,true);}"
  onmousedown="if(event.button==1) event.preventDefault()"
>${t[1]} ${t[2]}</a>`;
 // Rebuilding the menu throws away the scroll position, which snapped the list
 // back to the top every time an icon was chosen. Keep the offset and only
 // bring the active link into view when it is actually out of sight.
 const prevScroll=$g("#sb .sb-nav-scroll")?.scrollTop||0;
 $g("#sb").innerHTML=`<span class="br"><img src="${brandLogo()}" alt="">${S.name}</span><div class="sb-nav-scroll">`+U(items,renderLink)+`</div><div class="sb-footer"><button type="button" class="sb-logout" onclick="signOutNow()" aria-label="${LANGEN?"Sign out":"خروج"}" title="${LANGEN?"Sign out":"خروج"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg><span>${LANGEN?"Sign out":"خروج"}</span></button></div>`;
 const scroller=$g("#sb .sb-nav-scroll");
 if(scroller){
  scroller.scrollTop=prevScroll;
  const active=scroller.querySelector("a.on");
  if(active){
   // offsetTop is measured against the offset parent, which is not the
   // scroller, so measure the real gap with rects instead.
   const gap=active.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
   if(gap<0) scroller.scrollTop+=gap;
   else if(gap+active.offsetHeight>scroller.clientHeight) scroller.scrollTop+=gap+active.offsetHeight-scroller.clientHeight;
  }
 }
}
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
function migrate(){S.curs=S.curs||["EGP","USD","EUR"];S.codes=S.codes||[];S.accts.forEach(a=>{if(!a.cur)a.cur="EGP"});S.items.forEach(i=>{if(i.model===undefined)i.model="";Object.keys(i.st).forEach(v=>codeFor(i.id,v))});if(!S.tpl)S.tpl=TPL0();else Object.values(S.tpl).forEach(t=>{if(t.fs===14)t.fs=12});S.pend=S.pend||0}
/* ---- unified balance display: positive = due to company, negative = due to partner ---- */
function pvh(v){const s=`${f(Math.abs(v))} ج.م`;return Math.abs(v)<.005?`${f(0)} ج.م`:v<0?`<span class="neg">-${s}</span>`:s}
function lgTbl(ls,sg,pm){let b=0;const rows=srtAsc(ls||[]).map(l=>{b+=(l.dr-l.cr)*sg;const detail=l.rid?`refView(${JSON.stringify(String(l.rid))},${JSON.stringify(l.src||"")})`:"";return `<tr><td>${dfm(l.d||(l.ts?lday(new Date(l.ts)):""))}</td><td>${l.ref}</td><td>${l.desc||""}</td><td>${l.pid?pn(l.pid):""}</td><td>${l.dr?(l.rid?lk(f(l.dr),detail):f(l.dr)):""}</td><td>${l.cr?(l.rid?lk(f(l.cr),detail):f(l.cr)):""}</td><td>${pm?pvh(b):f(b)}</td><td>${rb(l)}</td></tr>`});return `<table class="l"><tr><th>التاريخ</th><th>المرجع</th><th>البيان</th><th>الطرف</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th></th></tr>${rows.reverse().join("")}</table>`}
function drillPartner(id,kind){
 const rows=partnerStatementRows(id),sign=partnerStatementSign(id,kind);let balance=0;
 const partyLabel=kind==="supplier"?"المورد":kind==="customer"?"العميل":"العميل / المورد";
 // The running balance only makes sense oldest-first, so it is accumulated in
 // that order and the finished rows are shown newest-first.
 const bodyRows=srtAsc(rows).map(row=>{
  const delta=row.delta*sign;balance+=delta;
  const movement=delta<-.005?"مستحق للطرف "+f(-delta):delta>.005?"مستحق من الطرف "+f(delta):"—";
  return `<tr><td>${dfm(row.d||(row.ts?lday(new Date(row.ts)):""))}</td><td>${row.type}</td><td>${row.ref}</td><td>${row.detail}</td><td>${movement}</td><td style="${balance<-.005?"color:#c0392b;":""}">${f(balance)}</td><td>${rb(row)}</td></tr>`;
 }).reverse().join("");
 sh(`<div class="ph"><h3>كشف حساب ${partyLabel}: ${pn(id)}</h3><div class="row fpage-actions"><button class="g" onclick="stPrint(${id})">🖨️ طباعة</button>${bk}</div></div>
 <table class="l"><tr><th>التاريخ</th><th>نوع الحركة</th><th>رقم المستند</th><th>البيان</th><th>قيمة الحركة</th><th>الرصيد</th><th></th></tr>${bodyRows}</table><b>الرصيد النهائي: ${btxt(sign===1?-pbal(id):pbal(id))}</b><p class="mu">${sign===1?"الرصيد الموجب = مستحق للمورد، والسالب بالأحمر = رصيد مدين للمورد.":"الرصيد الموجب = مستحق للشركة، والسالب بالأحمر = مستحق للعميل."}</p>`);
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
function vBank(){const k="bank",l=S.accts.filter(a=>a.cash&&ci(a.name,fv(k,"q"))&&(!fv(k,"cur")||cur_(a)==fv(k,"cur"))).sort((a,b)=>(a.parentId?1:0)-(b.parentId?1:0)||String(a.parentId||a.id).localeCompare(String(b.parentId||b.id))||a.name.localeCompare(b.name,"ar")),tot={};l.forEach(a=>{tot[cur_(a)]=(tot[cur_(a)]||0)+balc(a.id,"",S.per.to)});
 return ph(N.bank,`<button class="new" onclick="bForm()">+ حساب نقدي / بنك جديد</button>`)+fbar(k,[["q","text","اسم الحساب"],["cur","sel","العملة",["",...S.curs]]])+`<table class="l"><tr><th>الحساب</th><th>العملة</th><th>الرصيد بعملة الحساب</th><th>المعادل بالجنيه (بسعر الصرف المسجّل)</th><th>إجراءات</th></tr>${U(l,a=>`<tr><td>${a.parentId?"　↳ ":""}${accountLabel(a)}</td><td>${cur_(a)}</td><td>${lk(cf(a,balc(a.id,"",S.per.to)),`drillAcct(${a.id},'','${S.per.to}')`)}</td><td>${cur_(a)=="EGP"?"—":f(bal(a.id,"",S.per.to))+" ج.م"}</td><td>${can("edit")?`<button class="g" onclick="editAcc(${a.id})">تعديل الاسم</button>`:""}</td></tr>`)}</table><div class="card"><b>إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)</b>${U(Object.keys(tot),c=>`<div class="row sp"><span>${c}</span><b>${f(tot[c])} ${c=="EGP"?"ج.م":c}</b></div>`)}</div>`}
function vCoa(){const k="coa";return ph(N.coa,`<button class="new" onclick="accForm()">+ حساب جديد</button>`)+fbar(k,[["q","text","اسم أو كود الحساب"],["t","sel","النوع",[["","الكل"],...Object.keys(TT).map(x=>[x,TT[x]])]],["cur","sel","العملة",["",...S.curs]]])+U(Object.keys(TT).filter(t=>!fv(k,"t")||fv(k,"t")==t),t=>`<table class="l"><tr><th>اسم الحساب</th><th>العملة</th><th>الرصيد</th><th>إجراءات</th></tr>${U(S.accts.filter(a=>a.t==t&&(ci(a.name,fv(k,"q"))||ci(a.code,fv(k,"q")))&&(!fv(k,"cur")||cur_(a)==fv(k,"cur"))),a=>`<tr><td>${a.code}</td><td>${accountLabel(a)}${a.cash?" 💵":""}</td><td>${cur_(a)}</td><td>${lk(cf(a,balc(a.id,"IX".includes(t)?S.per.from:"",S.per.to)),`drillAcct(${a.id})`)}</td><td>${can("edit")?`<button class="g" onclick="editAcc(${a.id})">تعديل الاسم</button>`:""}</td></tr>` )}</table>`)}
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
function drillAcct(id,fr,to){const a=ac_(id),pl="IX".includes(a.t);fr=fr??(pl?S.per.from:"");to=to||S.per.to;const ls=srt(S.L.filter(l=>l.a==id&&(!fr||l.d>=fr)&&l.d<=to));
 if(cur_(a)=="EGP"){sh(`<div class="ph"><h3>${a.name}</h3>${bk}</div>${lgTbl(ls,nat(a))}<b>الرصيد: ${f(bal(id,fr,to))} ج.م</b>`);return}
 let b=0;sh(`<div class="ph"><h3>${accountLabel(a)} (${cur_(a)})</h3>${bk}</div><table class="l"><tr><th>التاريخ / الوقت</th><th>المرجع</th><th>البيان</th><th>الطرف</th><th>المبلغ (${cur_(a)})</th><th>سعر الصرف</th><th>المعادل (ج.م)</th><th>الرصيد (${cur_(a)})</th><th></th></tr>${U(ls,l=>{const s=l.fc||0;b+=s*nat(a);return `<tr><td>${l.ts?fts(l.ts):dfm(l.d)}</td><td>${l.ref}</td><td>${l.desc||""}</td><td>${l.pid?pn(l.pid):""}</td><td>${f(s)}</td><td>${s?f(Math.abs((l.dr-l.cr)/s)):""}</td><td>${f(l.dr-l.cr)}</td><td>${f(b)} ${cur_(a)}</td><td>${rb(l)}</td></tr>`})}</table><b>الرصيد: ${cf(a,balc(id,fr,to))}</b>`)}
function bsHtml(to){const B=a=>bal(a.id,"",to),A_=S.accts.filter(a=>a.t=="A"&&factoryStatementAccountVisible(a,B(a),"",to)),Ls=S.accts.filter(a=>a.t=="L"&&factoryStatementAccountVisible(a,B(a),"",to)),Qs=S.accts.filter(a=>a.t=="Q"&&factoryStatementAccountVisible(a,B(a),"",to)),sm=t=>S.accts.filter(x=>x.t==t).reduce((s,x)=>s+B(x),0),re=sm("I")-sm("X"),cashT=A_.filter(a=>a.cash).reduce((s,a)=>s+B(a),0),cashActivity=A_.some(a=>a.cash&&factoryHasAccountMovement(a.id,"",to)),incomeExpenseActivity=S.accts.some(a=>(a.t=="I"||a.t=="X")&&factoryHasAccountMovement(a.id,"",to)),fo=A_.filter(a=>a.cash&&cur_(a)!="EGP");
 return `<h4 class="mu">قائمة المركز المالي — كما في ${dfm(to)}</h4>`+card("الأصول",sm("A"),U(A_.filter(a=>!a.cash),a=>lr(a.name,B(a),`drillAcct(${a.id})`))+((Math.abs(cashT)>1e-9||cashActivity)?lr("النقد وما في حكمه",cashT,"go('bank')"):"")+U(fo,a=>`<div class="mu" style="padding:2px 24px">${a.name}: ${cf(a,balc(a.id,"",to))} ≈ ${f(B(a))} ج.م (بسعر الصرف المسجّل)</div>`))+card("الالتزامات",sm("L"),U(Ls,a=>lr(a.name,B(a),`drillAcct(${a.id})`)))+card("حقوق الملكية",Qs.reduce((s,a)=>s+B(a),0)+re,U(Qs,a=>lr(a.name,B(a),`drillAcct(${a.id})`))+((Math.abs(re)>1e-9||incomeExpenseActivity)?lr("الأرباح المحتجزة",re,`R.rep='is';R.from='';R.to='${to}';go('rep')`):""))}
function vStatements(){
 const from=S.per?.from||"",to=S.per?.to||td(),dateOpen=!!FL.statements?._dateOpen;
 return ph(N.statements,'<button type="button" class="g" onclick="printStatements()" title="طباعة القوائم أو حفظها PDF" aria-label="طباعة القوائم المالية">🖨️ طباعة / PDF</button>')+
 '<div class="card filter-card factory-statement-period '+(dateOpen?"date-range-open":"")+'" data-filter-group="statements"><div class="filter-controls"><div class="filter-actions"><button type="button" class="g filter-date-toggle" aria-expanded="'+dateOpen+'" onclick="toggleFilterDates(this)">'+(dateOpen?"إخفاء الفترة":"تحديد الفترة")+'</button></div></div><div class="filter-date-panel" '+(dateOpen?'':'hidden')+' aria-hidden="'+(!dateOpen)+'"><div class="filter-date-field"><label for="stmt-from">من تاريخ</label><input id="stmt-from" type="date" value="'+from+'"></div><div class="filter-date-field"><label for="stmt-to">إلى تاريخ</label><input id="stmt-to" type="date" value="'+to+'"></div><div class="filter-date-actions"><button type="button" class="g filter-date-apply" onclick="updateStatements()">تحديث العرض</button></div></div></div>'+
 '<div class="statement-note">تعرض القوائم الأرصدة المحسوبة من الحركات والقيود المسجلة في النظام للفترة المختارة، ولا تستخدم أرقامًا ثابتة من ملف المعاينة.</div>'+
 '<div class="factory-statements-grid"><section class="card"><h3>قائمة الدخل</h3>'+isHtml(from,to)+'</section><section class="card"><h3>قائمة المركز المالي</h3>'+bsHtml(to)+'</section></div>';
}
function updateStatements(){
 const from=$("#stmt-from")?.value||"",to=$("#stmt-to")?.value||"";
 if(!to){toast("حدد تاريخ نهاية الفترة");return;}
 if(from&&from>to){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية");return;}
 S.per={...S.per,from,to};sv();render();
}
function printStatements(){
 const from=S.per?.from||"",to=S.per?.to||td();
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
function unitSet(){const{i}=curIt(),u=$("#un");if(i){u.value=i.unit;u.disabled=true;showInfo(i,vk($("#cl").value.trim(),$("#sz").value.trim()),dp(i))}else{if(u.disabled)u.value="";u.disabled=D.t!="pur";$("#info").innerHTML=""}}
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

  $("#bmsg").innerHTML=`<span style="color:#1877f2">✅ تمت إضافة: ${it.name} — ${v} — ${bcCode}</span>`;
  drawL();
}
function docLb(id){const d=S.docs.find(x=>x.id==id);labels(d.lines.filter(l=>l.iid).map(l=>{const it=it_(l.iid)||{};return {c:codeFor(l.iid,l.v),t:l.name,s:`${it.model?it.model+" · ":""}${l.v!="-"?l.v+" · ":""}${qf(l.qty)} ${l.unit||""}`}}))}

/* ================= V2 PATCH 2: filters, vouchers, production, item movement ================= */
function resetPeriodFiltersForScreen(sid){
 // Screen-level date filters are temporary overrides of S.per. Keep them while
 // navigating; signOutNow clears them so the next session starts from S.per.
}
const fv=(k,i)=>{const state=FL[k]||{};if(Object.prototype.hasOwnProperty.call(state,i))return state[i]||"";return i==="from"?(S.per?.from||""):i==="to"?(S.per?.to||td()):"";},ci=(s,q)=>!q||String(s||"").toLowerCase().includes(String(q).toLowerCase()),fin=(k,d)=>(!fv(k,"from")||d>=fv(k,"from"))&&(!fv(k,"to")||d<=fv(k,"to"));
function fpr(k,x){FL[k]=FL[k]||{};[FL[k].from,FL[k].to]=rng(x);FL[k]._quickPeriod=x;render()}
function fbar(k,cfg){
 FL[k]=FL[k]||{};const hasD=cfg.some(c=>c[0]==="from"),dateOpen=!!FL[k]._dateOpen;
 const renderField=c=>{const id=c[0],ty=c[1],lb=c[2],op=c[3],hideLabel=!!c[4]||ty==="text",v=fv(k,id);
  if(ty==="sel")return '<div class="filter-value-field">'+(hideLabel?'':'<label>'+lb+'</label>')+'<select data-filter-key="'+k+'" data-filter-id="'+id+'" data-filter-select="1">'+op.map(o=>{const z=Array.isArray(o)?o:[o,o||"الكل"];return '<option value="'+z[0]+'" '+(String(v)==String(z[0])?"selected":"")+'>'+z[1]+'</option>'}).join("")+'</select></div>';
  const typ=ty==="date"?"date":"search",dataAttrs=ty==="date"?'data-filter-date-field="1"':'data-filter-search="1"',inputMode=ty==="text"?' inputmode="search"':'';
  return '<div class="'+(ty==="date"?"filter-date-field":"filter-value-field")+'">'+(hideLabel?'':'<label>'+lb+'</label>')+'<input data-filter-key="'+k+'" data-filter-id="'+id+'" '+dataAttrs+' type="'+typ+'"'+inputMode+' autocomplete="off" autocapitalize="off" spellcheck="false" value="'+String(v).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" placeholder="'+(ty==="text"?lb:"")+'"></div>';
 };
 // A sixth element on a filter definition marks it as secondary: it stays
 // behind the collapsed "additional filters" panel so the common case keeps a
 // short bar. Screens with no such fields render no panel at all.
 const isAdv=c=>!!c[5],mainCfg=cfg.filter(c=>!isAdv(c)),advCfg=cfg.filter(c=>isAdv(c));
 const fields=mainCfg.filter(c=>c[1]!=="date").map(renderField).join("");
 const dateFields=mainCfg.filter(c=>c[1]==="date").map(renderField).join("");
 const advOpen=!!FL[k]._advOpen;
 const periods=hasD?[["d","اليوم"],["w","هذا الأسبوع"],["m","هذا الشهر"]].map(x=>'<button type="button" class="g filter-quick-period '+(FL[k]._quickPeriod===x[0]?"on":"")+'" '+(FL[k]._quickPeriod===x[0]?'aria-pressed="true"':'aria-pressed="false"')+' onclick="fpr(\''+k+'\',\''+x[0]+'\')">'+x[1]+'</button>').join(""):"";
 const actions=periods+(hasD?'<button type="button" class="g filter-date-toggle" aria-expanded="'+dateOpen+'" onclick="toggleFilterDates(this)">'+(dateOpen?"إخفاء الفترة":"تحديد الفترة")+'</button>':"")+'<button type="button" class="g filter-clear" onclick="clearFactoryFilters(\''+k+'\')">مسح الفلاتر</button>'+(hasD?'<button type="button" class="g filter-export" onclick="factoryExportCurrentTable()">تصدير Excel</button>':"");
 const advPanel=advCfg.length?'<details class="filter-advanced" '+(advOpen?'open':'')+' ontoggle="filterAdvancedToggle(this)"><summary>'+(LANGEN?"Additional filters":"فلاتر إضافية")+'</summary><div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]!=="date").map(renderField).join("")+'</div>'+(advCfg.some(c=>c[1]==="date")?'<div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]==="date").map(renderField).join("")+'</div>':"")+'</details>':"";
 return '<div class="card filter-card '+(dateOpen?"date-range-open":"")+'" data-filter-group="'+k+'"><div class="row filter-controls">'+fields+'<div class="filter-actions">'+actions+'</div></div><div class="filter-date-panel" '+(dateOpen?'':'hidden')+' aria-hidden="'+(!dateOpen)+'">'+dateFields+(hasD?'<div class="filter-date-actions"><button type="button" class="g filter-date-apply" onclick="commitFilterDateGroup(\''+k+'\')">تطبيق الفترة</button></div>':'')+'</div>'+advPanel+'</div>';
}
async function factoryExportCurrentTable(){
 const root=ACT||document,table=root.querySelector("table.l");
 if(!table){toast("لا يوجد جدول لتصديره");return;}
 const rows=[...table.querySelectorAll("tbody tr")];
 if(!rows.length){toast("لا توجد بيانات لتصديرها");return;}
 await xl(table,rows);
}
function toggleFilterDates(btn){const card=btn?.closest(".filter-card");if(!card)return;const open=card.classList.toggle("date-range-open"),key=card.dataset.filterGroup,panel=card.querySelector(".filter-date-panel");if(key){FL[key]=FL[key]||{};FL[key]._dateOpen=open;persistFilterDateUi(key,open);}if(panel){panel.hidden=!open;panel.setAttribute("aria-hidden",String(!open));}btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"إخفاء الفترة":"تحديد الفترة";}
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
 if(FL[key])delete FL[key]._quickPeriod;
}
function commitFilterDateGroup(key){
 const card=[...document.querySelectorAll(".filter-card[data-filter-group]")].find(x=>x.dataset.filterGroup===key);
 if(!card)return;
 FL[key]=FL[key]||{};
 Object.assign(FL[key],FILTER_DATE_PENDING[key]||{});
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
function vDocs(t){
 const k="d"+t,s=t==="sale"||t==="sret",pay=t==="sale"||t==="pur",ret=t==="sret"||t==="pret",label=(ar,en)=>LANGEN?en:ar;
 const l=S.docs.filter(d=>d.t===t&&(dc==="all"||d.cat===dc)&&ci(d.no,fv(k,"no"))&&ci(pn(d.pid),fv(k,"pt"))&&(!fv(k,"it")||d.lines.some(x=>ci(x.name,fv(k,"it"))||ci(codeOf(x),fv(k,"it"))))&&fin(k,d.date)&&(!fv(k,"st")||stOf(d)===fv(k,"st"))&&(!fv(k,"wh")||(d.lines||[]).some(x=>String(x.wh||"")===fv(k,"wh")))&&(!fv(k,"amt1")||Number(d.total)>=Number(fv(k,"amt1")))&&(!fv(k,"amt2")||Number(d.total)<=Number(fv(k,"amt2")))&&(!fv(k,"cur")||cur_(d)===fv(k,"cur"))).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
 const head=ret?'<th>'+label("التاريخ","Date")+'</th><th>'+label("المرجع","Reference")+'</th><th>'+label("الفاتورة الأصلية","Original invoice")+'</th><th>'+label("العميل / المورد","Customer / supplier")+'</th><th>'+label("عدد الأصناف","Items")+'</th><th>'+label("الصافي","Net total")+'</th><th>'+label("الحالة","Status")+'</th><th class="factory-action-column">'+label("الإجراءات","Actions")+'</th>':'<th>'+label("التاريخ","Date")+'</th><th>'+label("رقم الفاتورة","Invoice no.")+'</th><th>'+(s?label("العميل","Customer"):label("المورد","Supplier"))+'</th><th>'+label("عدد الأصناف","Items")+'</th><th>'+label("الإجمالي","Total")+'</th>'+(pay?'<th>'+label("المدفوع","Paid")+'</th><th>'+label("المتبقي","Remaining")+'</th><th>'+label("الحالة","Status")+'</th>':'')+'<th>'+label("الإجراءات","Actions")+'</th>';
 return ph(N[t],'<button class="new" onclick="docForm(\''+t+'\')">+ '+TN[t]+' جديد</button>')+'<div class="tabs">'+U([["all","الكل"],["mfg","تصنيع"],["sup","مشتريات"]],x=>'<button class="'+(dc===x[0]?"on":"")+'" onclick="dc=\''+x[0]+'\';render()">'+x[1]+'</button>')+'</div>'+fbar(k,[["no","text","رقم المستند"],["pt","text",s?"اسم العميل":"اسم المورد"],["it","text","الصنف / الكود / الباركود"],["from","date",label("من تاريخ","From date")],["to","date",label("إلى تاريخ","To date")],...(pay?[["st","sel","حالة المستند",["","مسددة","مسددة جزئيًا","غير مسددة"]]]:[]),["amt1","text","من مبلغ",null,true,1],["amt2","text","إلى مبلغ",null,true,1],["cur","sel","العملة",["",...S.curs],false,1],["wh","sel","المخزن",[["","كل المخازن"],...(S.wh||[]).map(w=>[String(w.id),whPath(w.id)])],false,1]])+'<div class="table-wrap factory-table-scroll"><table class="l factory-summary-documents" data-summary-kind="documents" data-document-kind="'+t+'"><thead><tr>'+head+'</tr></thead><tbody>'+(U(l,d=>{
 const count=(d.lines||[]).length,original=d.ref||(S.docs.find(x=>String(x.id)===String(d.originalId))||{}).no||"—",status=pay?stOf(d):(d.posted===false?label("غير مرحّل","Unposted"):label("مرحّل","Posted"));
 return '<tr><td>'+dfm(d.date)+'</td><td>'+factoryEsc(d.no)+'</td>'+(ret?'<td>'+factoryEsc(original)+'</td>':'')+'<td>'+factoryEsc(pn(d.pid)||d.who||"—")+'</td><td>'+count+'</td><td>'+lk(f(d.total)+" ج.م",'inv('+d.id+')')+'</td>'+(pay?'<td>'+lk(f(paidOf(d)),'inv('+d.id+')')+'</td><td>'+lk(f(remOf(d)),'inv('+d.id+')')+'</td><td><span class="factory-status-chip '+(remOf(d)<=.005?"is-paid":paidOf(d)>.005?"is-partial":"is-unpaid")+'">'+status+'</span></td>':'<td><span class="factory-status-chip">'+status+'</span></td>')+'<td class="factory-row-actions">'+(t==="sale"||t==="pur"?'<button class="g" title="إنشاء مرتجع" aria-label="إنشاء مرتجع" onclick="retFrom('+d.id+')">↩</button> ':'')+'<button class="g" title="عرض وطباعة PDF" aria-label="عرض وطباعة PDF" onclick="inv('+d.id+')">▣</button> <button class="g" title="طباعة ملصق الصنف" aria-label="طباعة ملصق الصنف" onclick="docLb('+d.id+')">▤</button>'+(can("edit")?'<button class="g" title="تعديل" aria-label="تعديل" onclick="editDoc('+d.id+')">✎</button>':'')+(can("del")?'<button class="d" title="حذف" aria-label="حذف" onclick="delRef(\'doc\','+d.id+')">⌫</button>':'')+'</td></tr>';
})||'<tr><td colspan="8" class="mu">'+label("لا توجد مستندات مطابقة","No matching documents")+'</td></tr>')+'</tbody></table></div>';
}
function partyPhone(p){if(p.phone)return p.phone;const vals=Object.values(p.raw?.form?.CustomFields2?.Strings||p.raw?.CustomFields2?.Strings||{});return vals.find(v=>typeof v==="string"&&/[0-9]{7,}/.test(v))||""}
function partnerReferenceExists(id){const key=String(id??"");return id!=null&&S.partners.some(p=>String(p.id)===key||String(p._cloudRecordId||"")===key)}
const reviewDateSortKey=value=>{const s=String(value||"");if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);return m?m[3]+"-"+String(m[1]).padStart(2,"0")+"-"+String(m[2]).padStart(2,"0"):s};
function unlinkedPartyRows(){const docs=S.docs.filter(d=>["sale","pur","sret","pret"].includes(d.t)&&d.pid&&!partnerReferenceExists(d.pid)).map(d=>({kind:"doc",id:d.id,date:d.date||d.d,ts:d.ts,ref:d.no,title:TN[d.t]||"مستند",party:d.who||"غير مسجل",amount:Number(d.total)||0})),vouchers=S.vch.filter(v=>v.pid&&!partnerReferenceExists(v.pid)).map(v=>({kind:"vch",id:v.id,date:v.date||v.d,ts:v.ts,ref:v.no,title:v.title||(v.dir==="in"?"سند قبض":"سند دفع"),party:v.who||"غير مسجل",amount:Number(v.total)||0}));return [...docs,...vouchers].sort((a,b)=>reviewDateSortKey(b.date||"").localeCompare(reviewDateSortKey(a.date||""))||(Number(b.ts)||0)-(Number(a.ts)||0))}
const reviewHtmlEscape=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const reviewInlineArg=value=>JSON.stringify(String(value)).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
// Inline handlers live inside double-quoted attributes, so a bare JSON.stringify
// would emit "..." and close the attribute early, breaking the whole row.
const jsArg=reviewInlineArg;
function unlinkedPartyReview(){const rows=unlinkedPartyRows();if(!rows.length)return"";const total=rows.reduce((sum,row)=>sum+row.amount,0);return `<details class="card unlinked-party-review"><summary>مراجعة الحركات التاريخية غير المرتبطة بطرف (${rows.length}) — ${f(total)} ج.م</summary><p class="mu">هذه الحركات لا تدخل في أرصدة العملاء أو الموردين حتى ربطها بالطرف الصحيح. راجع بياناتها قبل التعديل؛ لم يتم ربطها تلقائياً.</p><div class="table-wrap"><table class="l"><thead><tr><th>التاريخ</th><th>النوع</th><th>المرجع</th><th>الطرف المسجل</th><th>المبلغ</th><th>الإجراء</th></tr></thead><tbody>${U(rows,row=>`<tr><td>${reviewHtmlEscape(dfm(row.date||""))}</td><td>${reviewHtmlEscape(row.title)}</td><td>${reviewHtmlEscape(row.ref||"—")}</td><td>${reviewHtmlEscape(row.party)}</td><td>${f(row.amount)}</td><td>${can("edit")?`<button class="g" onclick="${row.kind==="doc"?`editDoc(${reviewInlineArg(row.id)})`:`editV(${reviewInlineArg(row.id)})`}">فتح لربط الطرف</button>`:"—"}</td></tr>`)}</tbody><tfoot><tr><th colspan="4">إجمالي الحركات غير المرتبطة</th><th>${f(total)}</th><th></th></tr></tfoot></table></div></details>`}
function vParty(c){const k=c?"cust":"supp",bf=fv(k,"b"),displayBalance=p=>c?pbal(p.id):-pbal(p.id);return ph(c?"العملاء":"الموردون",`<button class="new" onclick="pForm(${c})">+ ${c?"عميل":"مورد"} جديد</button>`)+fbar(k,[["q","text","الاسم / الموبايل / المحافظة / المدينة"],["b","sel","الرصيد",[["","الكل"],["lo","عليه لنا (مستحق للشركة)"],["er","له عندنا (مستحق للطرف)"],["z","متزن"]]]])+unlinkedPartyReview()+`<div class="factory-table-scroll"><table class="l factory-party-table"><thead><tr><th>الاسم</th><th>الموبايل</th><th>المحافظة</th><th>المدينة</th><th>العنوان</th><th>الصفة</th><th>التعامل</th><th>الرصيد (مدمج)</th></tr></thead><tbody>${U(S.partners.filter(p=>(c?p.c:p.s)&&(ci(p.name,fv(k,"q"))||ci(partyPhone(p),fv(k,"q"))||ci(p.gov,fv(k,"q"))||ci(p.city,fv(k,"q")))&&(!bf||(bf=="lo"?displayBalance(p)>.005:bf=="er"?displayBalance(p)<-.005:Math.abs(pbal(p.id))<=.005))).sort((a,b)=>a.name.localeCompare(b.name,"ar")),p=>`<tr><td>${lk(p.name,`partyView(${p.id})`)}</td><td>${partyPhone(p)}</td><td>${p.gov||""}</td><td>${p.city||""}</td><td>${p.adr||""}</td><td>${p.c&&p.s?"عميل ومورد":c?"عميل":"مورد"}</td><td>${p.type=="w"?"جملة":"قطاعي"}</td><td>${lk(btxt(displayBalance(p)),`drillPartner(${p.id})`)}</td></tr>`)||'<tr><td colspan="8" class="mu">لا توجد بيانات</td></tr>'}</tbody></table></div>`}
function partyView(id){const p=S.partners.find(x=>x.id==id);if(!p)return;const docs=S.docs.filter(d=>d.pid==id).sort((a,b)=>(b.ts||0)-(a.ts||0));let t=TB.find(x=>x.kind=="page"&&x.sid==id&&x.title==p.name);if(!t)t=newTab("page",id,p.name);t.title=p.name;t.el.innerHTML=`<div class="ph"><h3>${p.name}</h3>${bk}</div><div class="card"><div class="party-summary"><span><b>الموبايل:</b> ${partyPhone(p)||"—"}</span><span><b>الصفة:</b> ${p.c&&p.s?"عميل ومورد":p.c?"عميل":"مورد"}</span><span><b>المحافظة / المدينة:</b> ${[p.gov,p.city].filter(Boolean).join(" / ")||"—"}</span><span><b>العنوان:</b> ${p.adr||"—"}</span><span><b>التعامل:</b> ${p.type=="w"?"جملة":"قطاعي"}</span><span><b>الرصيد:</b> ${lk(btxt(tab==="supp"?-pbal(id):pbal(id)),`drillPartner(${id})`)}</span></div></div><div class="row"><button onclick="drillPartner(${id})">كشف الحساب</button>${can("edit")?`<button class="g" onclick="pForm(${p.c?1:0},${id})">تعديل البيانات</button>`:""}${bk}</div><h4>آخر المستندات</h4><table class="l"><tr><th>التاريخ</th><th>رقم المستند</th><th>النوع</th><th>الإجمالي</th></tr>${U(docs.slice(0,30),d=>`<tr><td>${sd(d)}</td><td>${lk(d.no,`inv(${d.id})`)}</td><td>${TN[d.t]||d.t}</td><td>${lk(f(d.total)+" ج.م",`inv(${d.id})`)}</td></tr>`)||'<tr><td colspan="4" class="mu">لا توجد مستندات مسجلة</td></tr>'}</table>`;actTab(t);enh()}
function pForm(c,id){
 if(id&&!can("edit"))return;
 const p=id?S.partners.find(x=>x.id==id):null;
 if(id&&!p)return;
 const title=p?"تعديل بيانات":c?"عميل جديد":"مورد جديد";
 const actions=`<div class="partner-form-actions"><button type="button" onclick="saveP(${id||0})">حفظ</button>${id?bk:'<button type="button" class="g" onclick="closePartnerDialog()">رجوع</button>'}</div>`;
 const fields=`<h3>${title}</h3>
 <div class="row partner-contact-row">
  <div class="partner-name-field"><input id="b1" placeholder="الاسم: محلات الأمل" value="${p?factoryEsc(p.name):""}"></div>
  <div class="partner-phone-field"><input id="b2" type="tel" dir="ltr" placeholder="الموبايل: 01012345678" value="${p?factoryEsc(p.phone||""):""}"></div>
 </div>
 ${addrF(p||{})}
 <div class="row partner-classification-row">
  <div class="partner-type-field"><label>تصنيف الطرف</label><select id="b5" required><option value="">— اختر تصنيف الطرف —</option><option value="r" ${p&&p.type=="r"?"selected":""}>قطاعي</option><option value="w" ${p&&p.type=="w"?"selected":""}>جملة</option></select></div>
  <label><input type="checkbox" id="b3" ${p?(p.c?"checked":""):c?"checked":""}> عميل</label>
  <label><input type="checkbox" id="b4" ${p?(p.s?"checked":""):c?"":"checked"}> مورد</label>
  ${p?`<label class="factory-partner-status-field"><span>حالة الطرف</span><select id="b6"><option value="active"${partyIsActive(p)?" selected":""}>نشط</option><option value="inactive"${partyIsActive(p)?"":" selected"}>موقوف</option></select></label>`:""}
  ${actions}
 </div>`;
 if(!id){
  const dlg=document.createElement("dialog");
  dlg.id="partner-form-dialog";
  dlg.className="ms-dialog ms-dialog-partner";
  dlg.setAttribute("aria-label",title);
  dlg.innerHTML=fields;
  dlg.addEventListener("close",()=>dlg.remove(),{once:true});
  dlg.addEventListener("input",()=>{dlg.dataset.dirty="1"});
  dlg.addEventListener("change",()=>{dlg.dataset.dirty="1"});
  dlg.addEventListener("cancel",event=>{event.preventDefault();closePartnerDialog()});
  dlg.addEventListener("click",event=>{if(event.target===dlg)closePartnerDialog()});
  document.body.appendChild(dlg);
  dlg.showModal();
  enh();
  compactFormFields(dlg);
  factoryEnhanceCombos(dlg);
  const first=dlg.querySelector("#b1");
  if(first)first.focus();
  return;
 }
 sh(fields,title,{modal:true,partner:true});
 gvChg(p.city||"");
}
function closePartnerDialog(force=false){
 const dlg=document.getElementById("partner-form-dialog");
 if(!dlg||!dlg.open)return true;
 if(!force&&dlg.dataset.dirty==="1"&&!confirm("لديك بيانات غير محفوظة. هل تريد إغلاق النموذج دون حفظ؟"))return false;
 dlg.close();
 return true;
}
/* Suspending a partner is a deliberate, rare action, so it lives in the edit
   form instead of one stray click away on every row of the list. */
function partyIsActive(p){return !(p.active===false||p.is_active===false||p.status==="inactive");}
function saveP(id){
 if(id&&!can("edit"))return;
 const dialog=document.getElementById("partner-form-dialog"),root=dialog||ACT||document,q=selector=>root.querySelector(selector);
 const n=q("#b1")?.value.trim()||"",ph_=q("#b2")?.value.trim()||"",old=id?S.partners.find(p=>p.id==id):null;
 if(!n){toast("اكتب الاسم");q("#b1")?.focus();return}
 if(S.partners.some(p=>p.id!=id&&(p.name==n||(ph_&&p.phone==ph_)))){toast("يوجد عميل / مورد بنفس الاسم أو الموبايل");return}
 if(!q("#b3")?.checked&&!q("#b4")?.checked){toast("حدد صفة العميل أو المورد");return}
 if(!guard())return;
 const data={name:n,phone:ph_,c:q("#b3").checked?1:0,s:q("#b4").checked?1:0,type:q("#b5")?.value||"r",...rdA(root)};
 if(old)Object.assign(old,data);else{const partnerId=uid();S.partners.push({id:partnerId,cloudId:String(partnerId),...data})}
 sv();
 if(old&&q("#b6")){const wantActive=q("#b6").value!=="inactive";if(wantActive!==partyIsActive(old))partyToggleActive(old.id,wantActive);}
 toast(old?"تم تعديل البيانات":"تم حفظ البيانات");
 if(dialog)closePartnerDialog(true);
 cl();
}
/* ---- vouchers: image-4 layout + link to specific invoices + foreign-currency cash accounts ---- */
function vVch(dir){
 const k="v"+dir,query=fv(k,"q"),label=(ar,en)=>LANGEN?en:ar,accountText=v=>voucherAccounts(v).map(x=>an(x.a)+" "+cur_(x.a)).join(" ");
 const l=[...S.vch].filter(v=>v.dir===dir&&ci(v.no,fv(k,"no"))&&ci(v.who,fv(k,"pt"))&&(!query||[v.no,v.title,v.who,v.desc,accountText(v),Object.keys(v.alloc||{}).map(id=>(S.docs.find(d=>d.id==id)||{}).no).join(" ")].join(" ").toLocaleLowerCase("ar").includes(String(query).toLocaleLowerCase("ar")))&&(!fv(k,"ac")||voucherAccounts(v).some(x=>x.a==fv(k,"ac")))&&fin(k,v.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
 return ph(N[dir==="in"?"rc":"py"],'<button class="new" onclick="vForm(\''+dir+'\')">+ '+(dir==="in"?"سند قبض":"سند دفع")+' جديد</button>')+fbar(k,[["q","text",label("بحث في المرجع أو الحساب أو الطرف أو البيان","Search reference, account, party or description")],["no","text",label("رقم السند","Voucher no.")],["pt","text",dir==="in"?label("اسم الدافع","Payer"):label("اسم المستفيد","Payee")],["ac","sel","الحساب",[["",label("كل الحسابات","All accounts")],...S.accts.filter(a=>a.cash).map(a=>[a.id,a.name])]],["from","date","من تاريخ"],["to","date","إلى تاريخ"]])+'<div class="table-wrap factory-table-scroll"><table class="l factory-summary-vouchers" data-summary-kind="vouchers"><thead><tr><th>'+label("التاريخ","Date")+'</th><th>'+label("المرجع","Reference")+'</th><th>'+label("العنوان","Title")+'</th><th>'+(dir==="in"?label("الدافع","Payer"):label("المستفيد","Payee"))+'</th><th>'+label("البيان","Description")+'</th><th>'+(dir==="in"?label("حساب القبض","Receipt account"):label("حساب الدفع","Payment account"))+'</th><th>'+label("المبلغ","Amount")+'</th><th>'+label("الفواتير المسددة","Invoices settled")+'</th><th>'+label("تابع لـ","Linked to")+'</th><th class="factory-action-column">'+label("الإجراءات","Actions")+'</th></tr></thead><tbody>'+(U(l,v=>'<tr><td>'+dfm(v.date)+'</td><td>'+factoryEsc(v.no)+'</td><td>'+factoryEsc(v.title||"—")+'</td><td>'+factoryEsc(v.who||"—")+'</td><td><span class="factory-voucher-description" title="'+factoryEsc(v.desc||"—")+'">'+factoryEsc(v.desc||"—")+'</span></td><td>'+factoryEsc(voucherAccounts(v).map(x=>an(x.a)+" ("+cur_(x.a)+")").join("، ")||"—")+'</td><td>'+lk(f(v.total)+" ج.م",'refView('+v.id+')')+'</td><td>'+factoryEsc(Object.keys(v.alloc||{}).map(id=>(S.docs.find(d=>d.id==id)||{}).no).filter(Boolean).join("، ")||"—")+'</td><td>'+factoryEsc(v.link==="sales"?"مبيعات / عام":(S.po.find(o=>o.id==v.link)||{}).no||"—")+'</td><td><span class="factory-row-actions"><button class="g" title="عرض التفاصيل" aria-label="عرض التفاصيل" onclick="refView('+v.id+')">◉</button> <button class="g" title="طباعة السند" aria-label="طباعة السند" onclick="vPrint('+v.id+')">▣</button>'+(can("edit")?'<button class="g" title="تعديل" aria-label="تعديل" onclick="editV('+v.id+')">✎</button>':'')+(can("del")?'<button class="d" title="حذف" aria-label="حذف" onclick="delRef(\'vch\','+v.id+')">⌫</button>':'')+'</span></td></tr>')||'<tr><td colspan="10" class="mu">'+label("لا توجد سندات مطابقة","No matching vouchers")+'</td></tr>')+'</tbody></table></div>';
}
function vForm(dir,p){
 p=p||{};
 const al=p.alloc||{};
 // One voucher carries one amount; the account rows only say how it is split
 // (500 cash + 500 bank), so the total is never typed twice.
 V={dir,ln:(p.ln||[]).map(l=>({...l})),ac:(p.ac||[]).map(a=>({...a})),img:p.img||"",edit:p.id||0,alloc:{...al},lk:p.id&&Object.keys(al).length?1:0};
 const ui=(ar,en)=>LANGEN?en:ar;
 const cashAccts=S.accts.filter(a=>a.cash);
 const opts=sel=>`<option value="">— اختر الحساب —</option>`+U(cashAccts,a=>`<option value="${a.id}"${sel&&String(sel)===String(a.id)?" selected":""}>${a.name} (${cur_(a)})</option>`);
 sh(`<h3>${dir=="in"?ui("سند قبض","Receipt voucher"):ui("سند دفع","Payment voucher")} ${p.id?ui("— تعديل","— edit"):""}</h3>
 <div class="row doc-row doc-row-head"><div><label>${ui("التاريخ","Date")}</label><input id="vd" type="date" value="${p.date||''}"></div>
 <div><label>${ui("المرجع","Reference")}</label><input id="vr" placeholder="${ui("المرجع اليدوي","Manual reference")}" value="${p.id?p.no:""}">
 <label class="doc-inline-check"><input type="checkbox" id="v0" onchange="$('#vr').disabled=this.checked"> ${ui("تلقائي","Automatic")}</label></div></div>

 <div class="row doc-row doc-row-amount">
 <div><label>${ui("المبلغ الإجمالي","Total amount")}</label><input id="vtotal" type="number" inputmode="decimal" placeholder="${ui("مثال: 1000","e.g. 1000")}" value="${p.total||""}" oninput="vTot()"></div>
 <div><label>${dir=="in"?ui("مقبوض في","Received in"):ui("مدفوع من","Paid from")}</label><select id="va" required onchange="vcur()">${opts(p.ac?.[0]?.a)}</select></div>
 <div><label>${ui("الجزء من هذا الحساب","Share of this account")}</label><input id="vm" type="number" inputmode="decimal" placeholder="${ui("المبلغ","Amount")}"></div>
 <div><label>${ui("سعر الصرف","Exchange rate")}</label><input id="vfx" type="number" inputmode="decimal" placeholder="${ui("سعر الصرف","Rate")}" style="display:none"></div>
 </div>
 <p class="mu">${ui("اكتب المبلغ مرة واحدة، ووزّعه بعدها على الحسابات (نقدي وبنك مثلًا).","Enter the amount once, then split it across the accounts below (cash and bank, for example).")}</p>
 <div class="row doc-row doc-row-amount-actions"><button type="button" class="g" onclick="vAc()">${ui("أضف حسابًا","Add account")}</button><button type="button" class="g" onclick="vSplit()">${ui("تقسيم بالتساوي","Split evenly")}</button><button type="button" class="g" onclick="vFill()">${ui("ضع الباقي هنا","Put the rest here")}</button></div>
 <div id="vs"></div>

 <div class="row doc-row doc-row-party"><div><label>${dir=="in"?ui("الدافع","Payer"):ui("المستفيد","Payee")}</label><select id="vt" required onchange="vpt()"><option value="">${ui("— اختر نوع الطرف —","— Select party type —")}</option><option value="c">${ui("عميل","Customer")}</option><option value="s">${ui("مورد","Supplier")}</option><option value="o">${ui("آخر","Other")}</option></select></div><div><label>${ui("الحساب","Account")}</label><select id="vp" onchange="vlab();lkDraw()"></select><input id="vo" placeholder="${ui("اسم الجهة","Party name")}" style="display:none"></div></div>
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
 <p id="ve" class="mu"></p><div class="row fpage-actions doc-actions"><button class="doc-save" onclick="saveV()">${ico("save")}<span>${ui("حفظ","Save")}</span></button>${bk}</div>`,undefined,{modal:true,wide:true});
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
function vpt(){const t=$("#vt").value;$("#vp").style.display=t=="o"?"none":"";$("#vo").style.display=t=="o"?"":"none";$("#vp").innerHTML=t?`<option value="">— اختر الطرف —</option>`+U(S.partners.filter(p=>(t=="c"?p.c:p.s)&&p.active!==false),p=>`<option value="${p.id}">${p.name}</option>`):`<option value="">— اختر العميل أو المورد —</option>`;vlab();lkDraw()}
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
  const manualReference=$("#vr")?.value?.trim()||"";
  if(!$("#vt")?.value){toast("اختر نوع الطرف");$("#vt")?.focus();return}
  if(!V.edit&&!$("#v0")?.checked&&!manualReference){toast("اكتب رقم المرجع أو فعّل خيار تلقائي");$("#vr")?.focus();return}
  if(!V.edit&&!$("#v0")?.checked&&S.vch.some(v=>v.dir===V.dir&&String(v.no||"").trim()===manualReference)){toast("رقم المرجع مستخدم في سند آخر");$("#vr")?.focus();return}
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
  const id=old?old.id:uid(),no=old?old.no:$("#v0").checked?(dir==="in"?"RC-":"PY-")+pad(S.vch.filter(x=>x.dir==dir).length+1):manualReference,ts=old?old.ts:Date.now(),Ls=[];
  V.ac.forEach(x=>Ls.push(dir==="in"?{a:x.a,dr:x.m,fc:x.fc||0}:{a:x.a,cr:x.m,fc:x.fc?-x.fc:0}));
  V.ln.forEach(l=>{const n=l.m-l.x,p=l.a==="p",a2=p?(t==="s"?ak("ap"):ak("ar")):+l.a;Ls.push(dir==="in"?{a:a2,cr:n,pid:p?pid:0,desc:l.d}:{a:a2,dr:n,pid:p?pid:0,desc:l.d})});
  if(!post(d,no,$("#vx").value||$("#vtl").value,Ls,"vch",id,ts)){
   if(old){oldLedger.forEach(x=>S.L.push(x));if(!S.vch.includes(old))S.vch.push(old)}
   rollbackDraft();toast("تعذر حفظ السند لأن القيد المحاسبي غير متوازن. لم يتم اعتماد التعديل.");return
  }
  const l=$("#vl").value,voucher={id,no,date:d,ts,dir,title:$("#vtl").value,pid,who:t==="o"?$("#vo").value:pn(pid),desc:$("#vx").value,ac:V.ac,ln:V.ln,link:l==="sales"?l:+l,img:V.img,total:total,alloc:V.lk?{...V.alloc}:{}};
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
function poRows(o){const it=S.items.find(x=>x.name==pnm(o)),rec={};(o.rec||[]).forEach(r=>rec[r.v]=r.qty);return o.subs.map(s=>{const[c,z]=s.v=="-"?["-","-"]:s.v.split(" / "),r=o.st==2?(rec[s.v]||0):0;return {name:pnm(o),type:whn(o.wh),model:it?it.model||"":"",c:c||"-",z:z||"-",v:s.v,p:s.qty,r,diff:r-s.qty,pct:s.qty?Math.round(r/s.qty*100):0}})}
const poHead=["الصنف","النوع / الموديل","اللون","المقاس","الكمية المخططة","الكمية المستلمة","الفرق","نسبة التنفيذ"];
function poTbl(o){const rs=poRows(o),tp=rs.reduce((a,r)=>a+r.p,0),tr=rs.reduce((a,r)=>a+r.r,0);return `<table class="l"><tr>${U(poHead,h=>`<th>${h}</th>`)}</tr>${U(rs,r=>`<tr><td>${r.name}</td><td>${r.type}${r.model?" / "+r.model:""}</td><td>${r.c}</td><td>${r.z}</td><td>${qf(r.p)}</td><td>${qf(r.r)}</td><td>${qf(r.diff)}</td><td>${r.pct}%</td></tr>`)}<tr><th colspan="4">الإجمالي</th><th>${qf(tp)}</th><th>${qf(tr)}</th><th>${qf(tr-tp)}</th><th>${tp?Math.round(tr/tp*100):0}%</th></tr></table>`}
function vProd(){const k="prod";return ph(N.prod,`<button class="new" onclick="poForm()">+ أمر إنتاج جديد</button>`)+fbar(k,[["no","text","كود الأمر"],["it","text","الصنف"],["st","sel","الحالة",[["","الكل"],["0","جديد"],["1","جاري"],["2","تم التسليم"]]],["from","date","من تاريخ"],["to","date","إلى تاريخ"]])+`<table class="l"><tr><th>وقت التسجيل</th><th>الصنف</th><th>البيان</th><th>الكمية</th><th>التكلفة</th><th>تكلفة القطعة</th><th>الحالة</th><th></th></tr>${U([...S.po].filter(o=>ci(o.no,fv(k,"no"))&&ci(pnm(o),fv(k,"it"))&&(!fv(k,"st")||o.st==fv(k,"st"))&&fin(k,o.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0)),o=>{const c=poCost(o),q=o.st==2?o.rec.reduce((a,r)=>a+r.qty,0):poQty(o);return `<tr><td>${sd(o)}</td><td>${o.no}</td><td>${pnm(o)}</td><td>${o.desc||""}</td><td>${qf(q)}</td><td>${lk(f(c),`poView(${o.id})`)}</td><td>${f(q?c/q:0)}</td><td>${["جديد","جاري","تم التسليم"][o.st]}</td><td><button class="g" onclick="poLb(${o.id})" title="طباعة الباركود">🏷️ باركود</button> <button class="g" onclick="poPrint(${o.id})">🖨️</button> ${o.st==0?`<button onclick="adv(${o.id})">بدء التنفيذ</button> `:o.st==1?`<button onclick="rcvForm(${o.id})">تسليم للمخزن</button> `:""}<button class="g" onclick="xForm(${o.id})">+ تكلفة</button>${can("edit")?` <button class="g" onclick="editPO(${o.id})">تعديل</button>`:""}${can("del")?` <button class="d" onclick="delRef('po',${o.id})">حذف</button>`:""}</td></tr>`})||'<tr><td colspan="9" class="mu">لا توجد أوامر</td></tr>'}</table>`}
function poLb(id){const o=S.po.find(x=>x.id==id),it=ensureItem(pnm(o),o.wh||FW(),"قطعة");labels(o.subs.map(s=>{const q=o.st==2?((o.rec.find(r=>r.v==s.v)||{}).qty||0):s.qty;return {c:codeFor(it.id,s.v),t:it.name,s:`${it.model?it.model+" · ":""}${s.v!="-"?s.v+" · ":""}${qf(q)} قطعة ${o.st==2?"مستلمة":"مخططة"}`}}))}
function savePO(){if(!CUR||CUR.kind!="page")return;if(+$("#xm").value)addX();const mode=$("#cm").value;if(!mode||!$("#pwh").value){toast("اختر طريقة الكود ومخزن استلام الإنتاج");return}const m=mode=="m",c=$("#cd").value.trim(),nm=$("#pin").value.trim(),subs=subsOf();if(!nm||!subs.length||(m&&!c)){toast("اكتب الصنف وحدد كميات الألوان والمقاسات"+(m?" والكود":""));return}if(!guard())return;const old=PS.edit?S.po.find(x=>x.id==PS.edit):null;if(old)rev(old.id,"po");ensureItem(nm,+$("#pwh").value,"قطعة");
 const o={id:old?old.id:uid(),no:old?old.no:m?c:"PO-"+pad(S.po.length+1),date:old?old.date:td(),ts:old?old.ts:Date.now(),desc:$("#pdsc").value,iname:nm,wh:+$("#pwh").value,subs,mats:PS.mats,x:PS.x,st:0,matCost:0,rec:[],wc:old?old.wc||0:0};if(old)S.po[S.po.indexOf(old)]=o;else S.po.push(o);sv();toast("تم حفظ أمر الإنتاج "+o.no);cl()}
function rcvForm(id){const o=S.po.find(x=>x.id==id),rows=poRows(o);sh(`<h3>تأكيد تسليم أمر ${o.no} للمخزن ومطابقة الكميات</h3><div class="row"><input id="rn" value="${pnm(o)}" placeholder="اسم الصنف"><select id="rw">${U(S.wh,w=>`<option value="${w.id}" ${o.wh==w.id?"selected":""}>${whPath(w.id)}</option>`)}</select></div><p class="mu">لو الصنف غير موجود في المخزن الفرعي المختار هيتضاف تلقائيًا بالكميات المستلمة.</p><table><tr>${U(poHead,h=>`<th>${h.replace("المستلمة","المستلمة فعليًا")}</th>`)}</tr>${U(rows,(r,i)=>`<tr><td>${r.name}</td><td>${r.type}${r.model?" / "+r.model:""}</td><td>${r.c}</td><td>${r.z}</td><td>${qf(r.p)}</td><td><input type="number" id="rc${i}" value="${r.p}" style="margin:0;width:90px" oninput="rcvUp(${i},${r.p})"></td><td id="df${i}">0</td><td id="pc${i}">100%</td></tr>`)}</table><p>التكلفة الحالية للأمر: <b>${f(poCost(o))} ج.م</b> (تتوزع على الكمية المستلمة)</p><div class="row fpage-actions"><button onclick="confRcv(${id})">تأكيد الاستلام وطباعة الباركود</button>${bk}</div>`)}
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
function poView(id){
 const o=S.po.find(x=>String(x.id)===String(id));
 if(!o){toast("أمر الإنتاج غير موجود");return}
 const ps=(S.docs||[]).filter(d=>d.t==="pur"&&String(d.dest)===String(o.id));
 const q=Number(o.st)===2?(o.rec||[]).reduce((a,r)=>a+(Number(r.qty)||0),0):poQty(o);
 const received=(o.rec||[]).reduce((a,r)=>a+(Number(r.qty)||0),0);
 const status=["جديد","قيد التنفيذ","مكتمل"][Number(o.st)]||"غير محدد";
 const materials=U(o.mats||[],m=>{const item=it_(m.iid)||{},warehouse=m.wh||item.wh||0,cost=Number(m.cost)||((item.id?avAt(item,warehouse):0)*(Number(m.qty)||0));return '<tr><td>'+factoryEsc(warehouse?whPath(warehouse):"—")+'</td><td>'+factoryEsc(item.name||"صنف غير موجود")+'</td><td>'+qf(m.qty)+' '+factoryEsc(item.unit||"")+'</td><td>'+f(cost)+'</td></tr>'});
 const extras=U(o.x||[],x=>'<tr><td>—</td><td>'+factoryEsc(an(x.a))+' — '+factoryEsc(x.note||"تكلفة إضافية")+'</td><td>—</td><td>'+f(x.amt)+'</td></tr>');
 const purchases=U(ps,d=>'<tr><td>مشتريات</td><td>فاتورة شراء '+factoryEsc(d.no)+' — '+factoryEsc(d.note||"")+'</td><td>—</td><td>'+f(d.total)+'</td></tr>');
 const waste=o.wc?'<tr><td>—</td><td>هالك محمّل على الأمر</td><td>—</td><td>'+f(o.wc)+'</td></tr>':'';
 const header='<div class="ph"><h3>'+factoryEsc(o.no)+' — '+factoryEsc(pnm(o))+'</h3><div class="row fpage-actions"><button type="button" class="g factory-barcode-button" onclick="poLb('+jsArg(String(o.id))+')">'+factoryBarcodeIcon+'<span>طباعة الباركود</span></button>'+bk+'<button type="button" class="g" onclick="poPrint('+jsArg(String(o.id))+')">🖨️ طباعة الأمر</button></div></div>';
 const summary='<div class="factory-production-summary"><div><small>تاريخ الأمر</small><b>'+factoryEsc(sd(o))+'</b></div><div><small>الحالة</small><b>'+factoryEsc(status)+'</b></div><div><small>المخزن النهائي</small><b>'+factoryEsc(whPath(o.wh))+'</b></div><div><small>الكمية المخططة</small><b>'+qf(poQty(o))+'</b></div><div><small>الكمية المستلمة</small><b>'+qf(received)+'</b></div><div><small>إجمالي التكلفة</small><b>'+f(poCost(o))+' ج.م</b></div></div>';
 const costTable='<div class="factory-table-scroll"><table class="l"><thead><tr><th>المخزن</th><th>المادة / بند التكلفة</th><th>الكمية</th><th>التكلفة (ج.م)</th></tr></thead><tbody>'+materials+extras+purchases+waste+'<tr><th colspan="3">الإجمالي — تكلفة القطعة '+f(q?poCost(o)/q:0)+'</th><th>'+f(poCost(o))+' ج.م</th></tr></tbody></table></div>';
 sh(header+summary+'<div class="card"><b>البيان</b><p>'+factoryEsc(o.desc||"—")+'</p></div><h4>توزيع الألوان والمقاسات والمستلم</h4>'+poTbl(o)+'<h4>تفاصيل المواد والمخازن والتكاليف</h4>'+costTable,undefined,{modal:true,wide:true});
}
/* ---- item movement report: grouped by item, details per color/size/barcode ---- */
function repIm(){const k="im",q=fv(k,"q"),w=fv(k,"wh");const wids=w?[w,...whDescendants(w).map(x=>x.id)]:null;const rows=S.items.filter(i=>(!wids||wids.includes(i.wh))&&(!q||ci(i.name,q)||ci(i.sku,q)||S.codes.some(c=>c.iid==i.id&&ci(c.code,q)))).map(i=>{const m=S.mv.filter(x=>x.iid==i.id),op=m.filter(x=>R.from&&x.d<R.from).reduce((a,x)=>a+x.q,0),r=m.filter(x=>inR(x.d)),ins=r.filter(x=>x.q>0).reduce((a,x)=>a+x.q,0),outs=r.filter(x=>x.q<0).reduce((a,x)=>a-x.q,0);return [lk(i.name,`itemDet(${i.id})`),whn(i.wh),i.model||"",i.unit,qf(op),qf(ins),qf(outs),qf(op+ins-outs)]});


 return fbar(k,[["q","text","الصنف / الكود / الباركود"],["wh","sel","النوع",[["","الكل"],...S.wh.map(w=>[w.id,whPath(w.id)])]]])+`<p class="mu">اضغط على اسم الصنف لعرض ألوانه ومقاساته وباركوداته وحركة كل منها.</p>`+tb2(["الصنف","النوع","الموديل","الوحدة","أول الفترة","وارد","صادر","آخر الفترة"],rows)}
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
 $g("#pgst").textContent="@media print{@page{size:A4 "+(wide?"landscape":"portrait")+";margin:0}}";
 return '<div id="pr" class="factory-print-document'+(wide?' factory-print-wide':'')+'" data-print-kind="'+k+'" dir="rtl" style="box-sizing:border-box;background:#fff;color:#000;width:100%;max-width:'+paperWidth+';min-width:0;margin:0 auto;overflow:visible;padding:'+t.mg+'mm;font-size:'+t.fs+'px">'+
  '<div style="text-align:'+(t.al=="c"?"center":"start")+';'+(t.bar?"border-bottom:2px solid #000;":"")+'padding-bottom:6px;margin-bottom:8px">'+
  (t.logo&&S.logo?'<img class="factory-print-logo" src="'+S.logo+'" alt="شعار الشركة"><br>':"")+
  '<b style="font-size:1.4em">'+(t.org||S.name)+'</b><div style="font-size:1.1em">'+(t.title||title)+' '+(no||"")+'</div>'+
  (t.head?'<div>'+t.head+'</div>':"")+'</div>'+body+(t.foot?'<hr><div>'+t.foot+'</div>':"")+'</div>';
}
function docPrintHtml(d){const k=d.t=="sale"||d.t=="sret"?"sale":"pur",p=S.partners.find(x=>x.id==d.pid)||{},sw=x=>tsh(k,x);return pw(k,TN[d.t],d.no,`<div>${sw("ts")&&d.ts?fts(d.ts):dfm(d.date)}</div><div><b>${p.name||""}</b>${sw("party")?` ${p.phone||""} — ${[p.gov,p.city,p.adr].filter(Boolean).join(" - ")}`:""}</div>${sw("img")&&d.img?`<img src="${d.img}" width="120">`:""}<table><tr><th>الصنف</th><th>لون / مقاس</th>${sw("unit")?"<th>الوحدة</th>":""}<th>الكمية</th><th>السعر</th><th>الإجمالي</th>${sw("note")?"<th>بيان</th>":""}</tr>${U(d.lines,l=>`<tr><td>${l.name}</td><td>${l.v!="-"?l.v:""}</td>${sw("unit")?`<td>${l.unit||""}</td>`:""}<td>${qf(l.qty)}</td><td>${f(l.price)}</td><td>${f(l.qty*l.price)}</td>${sw("note")?`<td>${l.note||""}</td>`:""}</tr>`)}</table>${d.disc?`<div>الخصم: ${f(d.disc)} ج.م</div>`:""}<h3>الإجمالي: ${f(d.total)} ج.م</h3><div>${d.note||""}</div>`)}
function vchPrintHtml(v){const k=v.dir=="in"?"receipt":"payment",sw=x=>tsh(k,x);return pw(k,v.title,v.no,`<div>${sw("ts")&&v.ts?fts(v.ts):dfm(v.date)}</div><div>${v.dir=="in"?"استلمنا من":"صُرف إلى"}: <b>${v.who||""}</b></div>${sw("acct")?`<div>الحسابات: ${voucherAccounts(v).map(x=>an(x.a)+" "+(x.fc?f(x.fc)+" "+x.cur:f(x.m)+" ج.م")).join("، ")||"تفاصيل الحسابات الأصلية غير متاحة؛ تم الاحتفاظ بالحركات المحاسبية"}</div>`:""}<table><tr><th>البند</th>${sw("desc")?"<th>البيان</th>":""}<th>المبلغ</th>${sw("disc")?"<th>الخصم</th>":""}<th>الصافي</th></tr>${U(voucherLines(v),l=>`<tr><td>${l.a=="p"?"حساب "+(l.lbl||""):an(+l.a)}</td>${sw("desc")?`<td>${l.d||""}</td>`:""}<td>${f(l.m)}</td>${sw("disc")?`<td>${f(l.x)}</td>`:""}<td>${f(l.m-l.x)}</td></tr>`)||'<tr><td colspan="5">تفاصيل البنود الأصلية غير متاحة في بيانات السند المستورد</td></tr>'}</table><h3>الإجمالي: ${f(v.total)} ج.م</h3><div>${v.desc||""}</div>`)}
function poPrintHtml(o){const sw=x=>tsh("po",x);return pw("po","أمر إنتاج",o.no,`<div>${sw("ts")&&o.ts?fts(o.ts):dfm(o.date)} — ${pnm(o)} — ${o.desc||""}</div>${poTbl(o).replace('class="l"',"")}${sw("mats")?`<h4>الخامات</h4><table>${U(o.mats,m=>`<tr><td>${it_(m.iid).name}</td><td>${qf(m.qty)} ${it_(m.iid).unit}</td>${sw("cost")?`<td>${f(m.cost||0)}</td>`:""}</tr>`)}</table>`:""}${sw("cost")?`<h3>إجمالي التكلفة: ${f(poCost(o))} ج.م</h3>`:""}`)}
function partnerStatementRows(pid){
 const groups=new Map();
 partnerLedger(pid).forEach(l=>{
  const key=[l.src||"",String(l.rid??""),String(l.ref||""),String(l.d||"")].join("\u0001");
  let row=groups.get(key);
  if(!row){row={src:l.src||"",rid:l.rid,ref:l.ref||"",d:l.d||"",ts:Number(l.ts)||0,desc:l.desc||"",dr:0,cr:0};groups.set(key,row)}
  row.dr+=Number(l.dr)||0;row.cr+=Number(l.cr)||0;
  if(!row.desc&&l.desc)row.desc=l.desc;
  if(Number(l.ts)&&(!row.ts||Number(l.ts)<row.ts))row.ts=Number(l.ts);
 });
 return [...groups.values()].map(row=>{
  const doc=row.src==="doc"?(S.docs.find(x=>String(x.id)===String(row.rid))||S.docs.find(x=>x.no==row.ref&&x.pid==pid)):null;
  const voucher=row.src==="vch"?(S.vch.find(x=>String(x.id)===String(row.rid))||S.vch.find(x=>x.no==row.ref&&x.pid==pid)):null;
  const type=doc?(TN[doc.t]||"فاتورة"):voucher?(voucher.dir==="in"?"سند قبض":"سند دفع"):row.src==="je"?"قيد يومية":row.src==="manager"?"حركة مستوردة":"حركة حساب";
  const detail=row.desc||(doc&&Array.isArray(doc.lines)?doc.lines.map(x=>(x.name||"بند")+(x.qty?" × "+qf(x.qty):"")).join("، "):"")||(voucher&&voucher.desc)||"";
  return {...row,type,detail,delta:row.cr-row.dr};
 }).sort((a,b)=>String(b.d).localeCompare(String(a.d))||b.ts-a.ts||String(b.ref).localeCompare(String(a.ref),"ar"));
}
function partnerStatementSign(pid,kind){const p=S.partners.find(x=>String(x.id)===String(pid));if(kind==="supplier")return 1;if(kind==="customer")return -1;return p&&p.s&&(tab==="supp"||!p.c)?1:-1;}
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
 const movementTotal=movements.reduce((sum,row)=>sum+row.statementDelta,0),dueFromParty=movements.reduce((sum,row)=>sum+Math.max(0,row.statementDelta),0),dueToParty=movements.reduce((sum,row)=>sum+Math.max(0,-row.statementDelta),0);return {opening,rows:movements,movementTotal,dueFromParty,dueToParty,closing:running};
}
function stmtHtml(pid,from="",to=""){
 const statement=partnerStatementPeriod(partnerStatementRows(pid),from,to,partnerStatementSign(pid));
 const periodLabel=from||to?"من "+(from?dfm(from):"البداية")+" إلى "+(to?dfm(to):"آخر حركة"):"كامل الفترة";
 const body=[...statement.rows].reverse().map(row=>{const delta=row.statementDelta,movement=delta<-.005?"مستحق للطرف "+f(-delta):delta>.005?"مستحق من الطرف "+f(delta):"—";return "<tr><td>"+dfm(row.d||(row.ts?lday(new Date(row.ts)):""))+"</td><td>"+factoryEsc(row.type)+"</td><td>"+factoryEsc(row.ref)+"</td><td>"+factoryEsc(row.detail)+"</td><td>"+movement+"</td><td style=\""+(row.runningBalance<-.005?"color:#c0392b;":"")+"\">"+f(row.runningBalance)+"</td></tr>";}).join("");
 const openingLabel=statement.opening<-.005?"(مستحق للطرف)":statement.opening>.005?"(مستحق من الطرف)":"";const closingLabel=statement.closing<-.005?"(مستحق للطرف)":statement.closing>.005?"(مستحق من الطرف)":"";
 return pw("stmt","كشف حساب",pn(pid),"<div>الفترة: "+periodLabel+"</div><table><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>رقم المستند</th><th>البيان</th><th>قيمة الحركة</th><th>الرصيد</th></tr></thead><tbody>"+(body||"<tr><td colspan=\"6\">لا توجد حركات في الفترة المحددة</td></tr>")+"</tbody><tfoot><tr><td colspan=\"5\"><b>رصيد بداية الفترة "+openingLabel+"</b></td><td><b style=\""+(statement.opening<-.005?"color:#c0392b;":"")+"\">"+f(statement.opening)+"</b></td></tr></tfoot></table><div>إجمالي المستحق من الطرف: "+f(statement.dueFromParty)+" ج.م — إجمالي المستحق للطرف: "+f(statement.dueToParty)+" ج.م — صافي حركة الفترة: "+f(statement.movementTotal)+" ج.م</div><h3>الرصيد الختامي: <span style=\""+(statement.closing<-.005?"color:#c0392b;":"")+"\">"+f(statement.closing)+"</span> ج.م "+closingLabel+"</h3>");
}
function sampleHtml(k){if(k=="sale"||k=="pur"){const d=[...S.docs].reverse().find(x=>k=="sale"?(x.t=="sale"||x.t=="sret"):(x.t=="pur"||x.t=="pret"))||{t:k,no:(k=="sale"?"SA":"PU")+"-0001",date:td(),ts:Date.now(),pid:(S.partners[1]||S.partners[0]||{id:0}).id,lines:[{name:"تيشيرت قطن",v:"أبيض / M",unit:"قطعة",qty:2,price:250,note:"مثال"}],disc:0,total:500,note:"ملاحظات",img:""};return docPrintHtml(d)}
 if(k=="receipt"||k=="payment"){const v=[...S.vch].reverse().find(x=>x.dir==(k=="receipt"?"in":"out"))||{no:"RC-0001",date:td(),ts:Date.now(),dir:k=="receipt"?"in":"out",title:TK[k],who:"محلات الأمل",desc:"دفعة تحت الحساب",ac:[{a:1,m:1000}],ln:[{a:"p",d:"سداد",m:1000,x:0,lbl:"حساب الطرف"}],total:1000};return vchPrintHtml(v)}
 if(k=="po"){const o=S.po[S.po.length-1]||{no:"PO-0001",date:td(),ts:Date.now(),desc:"جاكيت",iname:"جاكيت",wh:FW(),subs:[{v:"أحمر / M",qty:10}],mats:[],x:[],st:0,rec:[],matCost:0,wc:0};return poPrintHtml(o)}
 if(k=="stmt")return stmtHtml((S.partners[1]||S.partners[0]).id);return pw("rep","تقرير تجريبي","",`<table><tr><th>البند</th><th>القيمة</th></tr><tr><td>مثال</td><td>${f(1000)}</td></tr></table>`)}
function tplForm(){sh(`<h3>قوالب الطباعة</h3><label>المستند</label><select id="tk" onchange="tplFill()">${U(Object.keys(TK),k=>`<option value="${k}">${TK[k]}</option>`)}</select><div id="tf"></div><h4>معاينة قبل الطباعة</h4><div id="tpv"></div>`);tplFill()}
function tplFill(){const k=$("#tk").value,t=S.tpl[k];$("#tf").innerHTML=`<div class="row"><div><label>اسم المنشأة</label><input id="t_org" placeholder="${S.name}" value="${t.org}" oninput="tplPrev()"></div><div><label>عنوان المستند</label><input id="t_title" placeholder="${TK[k]}" value="${t.title}" oninput="tplPrev()"></div></div><div class="row"><div><label>الترويسة (سطر إضافي)</label><input id="t_head" placeholder="العنوان - التليفون - الرقم الضريبي" value="${t.head}" oninput="tplPrev()"></div><div><label>التذييل</label><input id="t_foot" placeholder="شكرًا لتعاملكم معنا" value="${t.foot}" oninput="tplPrev()"></div></div><div class="row"><div><label>حجم الخط (px)</label><input id="t_fs" type="number" value="${t.fs||12}" oninput="tplPrev()"></div><div><label>الهوامش (مم)</label><input id="t_mg" type="number" value="${t.mg}" oninput="tplPrev()"></div><div><label>محاذاة الترويسة</label><select id="t_al" onchange="tplPrev()"><option value="c" ${t.al=="c"?"selected":""}>وسط</option><option value="s" ${t.al=="s"?"selected":""}>بداية السطر</option></select></div></div><label><input type="checkbox" id="t_logo" ${t.logo?"checked":""} onchange="tplPrev()"> إظهار الشعار</label> <label><input type="checkbox" id="t_bar" ${t.bar?"checked":""} onchange="tplPrev()"> خط أسفل الترويسة</label><div><b>الحقول المعروضة</b></div>${U(TCOL[k],c=>`<label style="display:block"><input type="checkbox" class="t_c" value="${c[0]}" ${t.hide.includes(c[0])?"":"checked"} onchange="tplPrev()"> ${c[1]}</label>`)||'<p class="mu">لا توجد حقول اختيارية لهذا المستند</p>'}<div class="row"><button onclick="tplSave()">حفظ القالب</button><button class="g" onclick="tplReset()">استعادة الافتراضي</button>${bk}</div>`;tplPrev()}
const tplRead=()=>({org:$("#t_org").value.trim(),title:$("#t_title").value.trim(),head:$("#t_head").value.trim(),foot:$("#t_foot").value.trim(),fs:+$("#t_fs").value||12,mg:+$("#t_mg").value||0,al:$("#t_al").value,logo:$("#t_logo").checked?1:0,bar:$("#t_bar").checked?1:0,hide:[...ACT.querySelectorAll(".t_c:not(:checked)")].map(x=>x.value)});
function tplPrev(){const k=$("#tk").value;TPO=tplRead();try{$("#tpv").innerHTML=sampleHtml(k)}finally{TPO=null}}
function tplSave(){const k=$("#tk").value;S.tpl[k]=tplRead();sv();CUR.dirty=0;drawTabs();toast("تم حفظ قالب "+TK[k])}
function tplReset(){const k=$("#tk").value;S.tpl[k]=TPL0()[k];sv();tplFill();toast("تمت استعادة القالب الافتراضي")}
/* ---- print preview pages + real PDF ---- */
const WAI=`<div class="card"><b>إرسال الفاتورة إلى واتساب العميل</b><p>1) <b>مشاركة الملف</b> (يعمل فعليًا على الموبايل): يُنشئ ملف PDF حقيقي ويفتح قائمة مشاركة الجهاز لتختار واتساب والعميل، فيُرسل الملف نفسه.</p><p>2) <b>الإرسال المباشر من البرنامج إلى رقم العميل دون خطوات يدوية</b> غير متاح في الـ Demo ويحتاج: حساب WhatsApp Business Platform (Cloud API) موثّق، ورقم هاتف مفعّل، ورمز وصول، وقوالب رسائل معتمدة من Meta، ودالة خادم (Supabase Edge Function) ترفع ملف الـ PDF وترسله كرسالة مستند. سيُنفَّذ في مرحلة Supabase.</p></div>`;
function ppage(title,html,extra,partyName){window.__pdfPartyName=partyName||"";sh(`<div class="ph"><h3>${title}</h3><div class="row"><button type="button" onclick="print()" aria-label="طباعة المستند">🖨️ طباعة</button><button type="button" class="g factory-save-pdf-action" data-factory-iconized="1" onclick="savePdf()" aria-label="حفظ المستند PDF" title="حفظ المستند PDF"><svg class="factory-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/></svg><span>حفظ PDF</span></button><button type="button" class="g factory-share-pdf-action" data-factory-iconized="1" onclick="sharePdf()" aria-label="مشاركة ملف PDF" title="مشاركة ملف PDF"><svg class="factory-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m0 0L7 8m5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>مشاركة ملف PDF</span></button>${extra||""}${bk}</div></div>${html}${WAI}`)}
function inv(id){const d=S.docs.find(x=>x.id==id);ppage(`${TN[d.t]} ${d.no}`,docPrintHtml(d),cloneActionFor(d),pn(d.pid))}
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
function stPrint(id,from="",to=""){if(!partnerStatementValidPeriod(from,to)){toast("تعذر إنشاء الكشف: راجع فترة التاريخ المحددة");return;}ppage("كشف حساب "+pn(id),stmtHtml(id,from,to),"",partnerStatementPdfPartyLabel(id,from,to));}
async function stShare(id,from="",to=""){if(!partnerStatementValidPeriod(from,to)){toast("تعذر إنشاء الكشف: راجع فترة التاريخ المحددة");return;}ppage("كشف حساب "+pn(id),stmtHtml(id,from,to),"",partnerStatementPdfPartyLabel(id,from,to));await sharePdf();}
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
 try{
  const captureWidth=Math.ceil(Math.max(el.scrollWidth||0,el.clientWidth||0));
  rootBounds=el.getBoundingClientRect();
  if(!captureWidth||!rootBounds.height)throw new Error("تعذر تحديد أبعاد المستند للطباعة");
  /* The page is ~718px wide but printed across 210mm, so the raster is enlarged
   on the PDF page. Scale 2 left Arabic glyph edges soft; 3 keeps them crisp. */
  capture=await html2canvas(el,{scale:3,backgroundColor:"#ffffff",width:captureWidth,windowWidth:captureWidth,scrollX:0,scrollY:0,useCORS:true,logging:false,allowTaint:false});
  const scale=capture.width/Math.max(1,rootBounds.width);
  rowBreaks=[...el.querySelectorAll("tr")].map(row=>Math.round((row.getBoundingClientRect().top-rootBounds.top)*scale)).filter(y=>Number.isFinite(y)&&y>0&&y<capture.height).sort((a,b)=>a-b);
  const firstTableHeader=[...el.querySelectorAll("table")].map(table=>[...table.querySelectorAll("tr")].find(row=>row.querySelector("th"))).find(Boolean);
  const firstHeaderBottom=firstTableHeader?.getBoundingClientRect().bottom;
  var repeatHeaderHeight=firstHeaderBottom?Math.ceil((firstHeaderBottom-rootBounds.top)*scale):0;
 }finally{el.style.width=oldStyle.width;el.style.maxWidth=oldStyle.maxWidth;el.style.boxSizing=oldStyle.boxSizing;el.style.overflow=oldStyle.overflow;}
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
function importFullConfirm(){if(!WZ.fullImport){toast("لم يتم تجهيز ملف الاستيراد");return;}if(!guard())return;for(const [k,v] of Object.entries(WZ.fullImport.arrays))S[k]=v;Object.assign(S,WZ.fullImport.meta||{});sv();nav();toast("تم استيراد بيانات الشركة بالكامل؛ راجع الاتصال حتى يكتمل الحفظ السحابي");WZ.fullImport=null;}
function impCheck(){const F=IMPF[WZ.t];F.forEach(f_=>{WZ.map[f_[0]]=+$("#mp_"+f_[0]).value});const seen=new Set(),out=[];WZ.rows.forEach((r,n)=>{const o={},er=[];F.forEach(f_=>{const ix=WZ.map[f_[0]];let v=ix>=0?String(r[ix]??"").trim():"";if(f_[4]){if(v==="")v=0;else{const x=parseFloat(v.replace(/,/g,""));if(isNaN(x)){er.push(f_[1]+" ليست رقمًا");v=0}else v=x}}o[f_[0]]=v;if(f_[2]&&v==="")er.push(f_[1]+" مطلوب")});let dup="";const kn=String(o.name).toLowerCase(),ks=WZ.t=="items"?(o.sku?nd(String(o.sku)).toLowerCase():""):(o.phone?String(o.phone):"");if(WZ.t=="items"){if(S.items.some(i=>(ks&&nd(i.sku).toLowerCase()==ks)||i.name.toLowerCase()==kn))dup="موجود بالفعل"}else{if(S.partners.some(p=>(ks&&p.phone==ks)||p.name.toLowerCase()==kn))dup="موجود بالفعل"}if(!dup&&(seen.has("n:"+kn)||(ks&&seen.has("k:"+ks))))dup="مكرر داخل الملف";seen.add("n:"+kn);if(ks)seen.add("k:"+ks);out.push({n:n+2,o,er,dup,st:er.length?"خطأ":dup?"مكرر (سيُتخطى)":"جديد"})});WZ.out=out;const ok=out.filter(x=>x.st=="جديد").length,du=out.filter(x=>x.dup&&!x.er.length).length,er=out.filter(x=>x.er.length).length;
 $("#impv").innerHTML=`<div class="card"><b>3) نتيجة التحقق:</b> جديد <b>${ok}</b> | مكرر <b>${du}</b> | أخطاء <b>${er}</b></div><table class="l"><tr><th>الصف</th><th>الاسم</th><th>الحالة</th><th>الأخطاء</th></tr>${U(out.slice(0,200),x=>`<tr><td>${x.n}</td><td>${x.o.name}</td><td>${x.st}</td><td>${x.er.join("، ")}${x.dup?x.dup:""}</td></tr>`)}</table><div class="row"><button onclick="importGo()">4) تأكيد الاستيراد (${ok} صف)</button></div>`;enh()}
function importGo(){if(WZ.t==="all"){prepareFullImport();return;}const ok=WZ.out.filter(x=>x.st=="جديد");if(!ok.length){toast("لا توجد صفوف صالحة للاستيراد");return}if(!guard())return;let n=0;
 if(WZ.t==="items")ok.forEach(x=>{const o=x.o;let wh=S.wh.find(w=>w.name==o.type);if(!wh){if(o.type){wh={id:uid(),name:String(o.type)};S.wh.push(wh)}else wh=S.wh[0]}const i=ensureItem(String(o.name),wh.id,o.unit||"قطعة",o.buy);if(o.sku)i.sku=String(o.sku).replace(/[^\x20-\x7e]/g,"")||i.sku;Object.assign(i,{model:String(o.model||""),buy:o.buy,retail:o.retail,wholesale:o.wholesale});if(o.qty>0){const c=o.qty*o.buy;stk(td(),i,vk(String(o.color||""),String(o.size||"")),o.qty,c,"رصيد افتتاحي (استيراد)",0,i.id,"je",i.wh);post(td(),"IM-"+i.id,"رصيد افتتاحي - استيراد",[{a:ak("inv"),dr:c},{a:ak("cap"),cr:c}],"je",i.id)}n++});
 else ok.forEach(x=>{const o=x.o,r=String(o.role||""),both=r.includes("كلاهما"),c=WZ.t==="customers"||both||r.includes("عميل")||(WZ.t!=="suppliers"&&!r),s=WZ.t==="suppliers"||both||r.includes("مورد");S.partners.push({id:uid(),name:String(o.name),phone:String(o.phone||""),c:c?1:0,s:s?1:0,type:String(o.kind).includes("جملة")?"w":"r",gov:String(o.gov||""),city:String(o.city||""),adr:String(o.adr||"")});n++});
 sv();toast("تم استيراد "+n+" صف من شيت "+WZ.sheet);WZ.out=[];impMap()}
/* ---- settings ---- */
function vSet(){
 const groups=[
  {title:"بيانات الشركة",items:[["company","بيانات الشركة","bizForm()"]]},
  {title:"الألوان والمظهر",items:[["customize","الألوان والمظهر","window.factoryAppearance()"],["language","اللغة: عربي / English","togLang()"]]},
  {title:"إدارة الحسابات والمواد",items:[["coa","شجرة الحسابات","go('coa')"],["warehouse","مخازن فرعية","wForm()"],["employee","الموظفون والصلاحيات","go('emp')"],["margin","هامش الربح المقترح","pctForm()"]]},
  {title:"الأدوات والمظهر",items:[["layout","الأدوات والمظهر","toolsAppearanceForm()"],["print","قوالب الطباعة","tplForm()"],["import","استيراد من Excel","impForm()"]]}
 ];
 if(can("settings"))groups[2].items.push(["period","الفترات المحاسبية","periodForm()"]);
 if(can("settings"))groups[3].items.push(["manager","استيراد Manager.io","managerImportForm()"]);
 if(canInstall()&&!isStandalone())groups[3].items.push(["install","تثبيت التطبيق","promptInstall()"]);
 const tile=t=>'<button type="button" class="tile" onclick="'+t[2]+'"><span class="tile-ico" style="--icon-color:'+icoColor(t[0])+'">'+ico(t[0])+'</span><span>'+t[1]+'</span></button>';
 return ph(N.set)+'<div class="factory-settings-groups">'+groups.map(group=>'<section class="factory-settings-group"><h3>'+group.title+'</h3><div class="tiles">'+U(group.items,tile)+'</div></section>').join('')+'</div>';
}
let managerImportState={businesses:[],selected:null,lastResult:null};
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
  const {supabase}=await import("./supabase.js?v=2");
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
 const status=$("#manager-import-status"),apiKey=$("#manager-api-key")?.value.trim(),business=$("#manager-business")?.value;
 if(!apiKey||!business){if(status)status.textContent="أدخل المفتاح واختر الشركة المصدر.";return}
 const selected=managerImportState.businesses.find(b=>b.key===business);
 if(status)status.textContent=action==="stage"?"جارٍ جلب البيانات وحفظ نسخة المراجعة...":"جارٍ قراءة أعداد السجلات وعينات منها...";
 try{
  const {supabase,getCurrentContext}=await import("./supabase.js?v=2");
  const ctx=await getCurrentContext({fresh:true});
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
 sh(`<h3>الفترات المحاسبية</h3><p class="mu">إغلاق الفترة يمنع ترحيل أي قيد بتاريخ داخلها. إعادة الفتح تسمح بالترحيل مرة أخرى. كل تغيير يُسجل في سجل التدقيق.</p><div class="row"><input id="period-year" type="number" min="2000" max="2200" placeholder="السنة" aria-label="السنة"><select id="period-month" required><option value="">— اختر الشهر —</option>${months.map((m,i)=>`<option value="${i+1}">${m}</option>`).join("")}</select><button class="g" onclick="setFiscalPeriodFromForm('open')">إنشاء / فتح فترة</button></div><table class="l"><tr><th>الفترة</th><th>الحالة</th><th>تاريخ الإغلاق</th><th>الإجراء</th></tr>${body}</table><div class="row"><button type="button" onclick="cl()">رجوع</button></div>`);
}
async function setFiscalPeriodFromForm(status){
 const year=Number($("#period-year")?.value),month=Number($("#period-month")?.value);
 if(!Number.isInteger(year)||year<2000||year>2200||!Number.isInteger(month)||month<1||month>12){toast("اختر سنة وشهرًا صحيحين");return}
 await setFiscalPeriodStatus(year,month,status);
}
async function setFiscalPeriodStatus(year,month,status){
 if(!["open","closed"].includes(status))return;
 try{
  const {apiJson}=await import("./supabase.js?v=2");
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
function resetAsk(){sh(`<h3>تأكيد إعادة الضبط</h3><p>سيتم حذف كل البيانات المسجلة في هذا الـ Demo والعودة للبيانات الافتراضية.</p><div class="row fpage-actions"><button class="rd" onclick="resetAll()">نعم، أعد الضبط</button>${bk}</div>`)}
function resetAll(){try{localStorage.removeItem("mgr6")}catch(e){}S=seed();for(const k of ["accts","wh","items","partners","docs","po","vch","wo","codes","je","emp","mv","L"])S[k]=[];migrate();TB.filter(t=>t.kind=="page").forEach(t=>closeTab(t,1));go("home")}
function bizForm(){const b=S.biz||{},safe=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");sh(`<h3>بيانات الشركة</h3><p class="mu">بيانات الشركة القانونية والاتصالية، مع الاسم التجاري والشعار، تظهر في المستندات والتقارير الرسمية.</p><div class="g2"><div><label>اسم الشركة</label><input id="biz_name" value="${safe(S.name)}" placeholder="اسم الشركة"></div><div><label>شعار الشركة</label><input type="file" accept="image/*" onchange="pick(this,v=>{S.logo=v;sv();nav()})"><small class="mu">اتركه دون اختيار للاحتفاظ بالشعار الحالي.</small>${S.logo?`<img src="${S.logo}" alt="شعار الشركة" style="max-width:100px;max-height:65px;object-fit:contain">`:""}</div><div><label>رقم السجل التجاري</label><input id="biz_cr" value="${b.commercial_no||""}" placeholder="رقم السجل التجاري"></div><div><label>رقم البطاقة الضريبية</label><input id="biz_tax" value="${b.tax_no||""}" placeholder="رقم البطاقة الضريبية"></div><div><label>رقم التسجيل الضريبي / القيمة المضافة</label><input id="biz_vat" value="${b.vat_no||""}" placeholder="رقم التسجيل الضريبي"></div><div><label>الشكل القانوني</label><input id="biz_legal" value="${b.legal_form||""}" placeholder="منشأة فردية / شركة ..."></div><div><label>النشاط التجاري</label><input id="biz_activity" value="${b.activity||""}" placeholder="تصنيع وتجارة الملابس"></div><div><label>رقم الهاتف</label><input id="biz_phone" value="${b.phone||""}" placeholder="رقم التواصل"></div><div><label>البريد الإلكتروني</label><input id="biz_email" type="email" value="${b.email||""}" placeholder="البريد الإلكتروني"></div><div><label>الموقع الإلكتروني</label><input id="biz_web" value="${b.website||""}" placeholder="www.example.com"></div><div><label>المحافظة</label><input id="biz_gov" value="${b.governorate||""}" placeholder="المحافظة"></div><div><label>المدينة</label><input id="biz_city" value="${b.city||""}" placeholder="المدينة"></div></div><label>العنوان التفصيلي</label><textarea id="biz_address" rows="2" placeholder="العنوان المسجل">${b.address||""}</textarea><label>ملاحظات وبيانات إضافية</label><textarea id="biz_notes" rows="2" placeholder="بيانات إضافية">${b.notes||""}</textarea><div class="row fpage-actions"><button onclick="saveBiz()">حفظ البيانات</button>${bk}</div>`)}
function saveBiz(){const companyName=$("#biz_name")?.value.trim();if(companyName)S.name=companyName;S.biz={commercial_no:$("#biz_cr").value.trim(),tax_no:$("#biz_tax").value.trim(),vat_no:$("#biz_vat").value.trim(),legal_form:$("#biz_legal").value.trim(),activity:$("#biz_activity").value.trim(),phone:$("#biz_phone").value.trim(),email:$("#biz_email").value.trim(),website:$("#biz_web").value.trim(),governorate:$("#biz_gov").value.trim(),city:$("#biz_city").value.trim(),address:$("#biz_address").value.trim(),notes:$("#biz_notes").value.trim()};sv();nav();toast("تم حفظ بيانات الشركة");cl()}
function pctForm(){sh(`<h3>هامش الربح المقترح</h3><p class="mu">على أساس متوسط التكلفة، ويُستخدم لاقتراح سعر البيع.</p><label>نسبة الجملة %</label><input id="pw" type="number" value="${S.pct.w}" placeholder="20"><label>نسبة القطاعي %</label><input id="pr_" type="number" value="${S.pct.r}" placeholder="40"><div class="row fpage-actions"><button onclick="savePct()">حفظ</button>${bk}</div>`)}
function savePct(){S.pct={w:+$("#pw").value||0,r:+$("#pr_").value||0};sv();toast("تم حفظ نسب الربح");cl()}
function layoutFormHtml(){
 const summary=window.factorySummaryLayout,dash=window.factoryDashLayout;
 const row=(scope,key,title,index,total,place,toggleOnly)=>`<div class="factory-layout-row" data-layout-scope="${scope}" data-layout-key="${key}">
  <span class="factory-layout-name">${title}</span>
  <span class="factory-layout-actions">
   <button type="button" class="g" data-layout-move="${scope}" data-layout-key="${key}" data-layout-dir="-1" aria-label="تحريك ${title} لأعلى" ${index===0?"disabled":""}>▲</button>
   <button type="button" class="g" data-layout-move="${scope}" data-layout-key="${key}" data-layout-dir="1" aria-label="تحريك ${title} لأسفل" ${index===total-1?"disabled":""}>▼</button>
   ${place&&!toggleOnly?`<select data-layout-place="${scope}" data-layout-key="${key}" aria-label="مكان ${title}">
     <option value="top" ${place==="top"?"selected":""}>أعلى الملخص</option>
     <option value="bottom" ${place==="bottom"?"selected":""}>أسفل الملخص</option>
     <option value="hidden" ${place==="hidden"?"selected":""}>إخفاء</option>
   </select>`:`<label class="factory-layout-toggle"><input type="checkbox" data-layout-visible="${scope}" data-layout-key="${key}" ${place==="hidden"?"":"checked"}> إظهار</label>`}
  </span>
 </div>`;
 const sectionRows=summary&&summary.sections?summary.sections().map((key,index,order)=>row("section",key,(summary.sectionTitles()||{})[key]||key,index,order.length,summary.sectionVisible(key)?"shown":"hidden",true)).join(""):"";
 const summaryRows=summary?summary.order().map((key,index,order)=>row("summary",key,summary.titles()[key]||key,index,order.length,summary.place(key))).join(""):"";
 const dashRows=dash?dash.order().map((key,index,order)=>{const t=dash.titles[key]||[key,key];return row("dashboard",key,t[0],index,order.length,dash.layout()[key]||"shown");}).join(""):"";
 return '<section class="factory-layout-group"><h4>أقسام شاشة الملخص</h4>'+(sectionRows||'<p class="mu">غير متاح.</p>')+'</section>'+
  '<section class="factory-layout-group"><h4>مؤشرات الملخص</h4>'+(summaryRows||'<p class="mu">غير متاح.</p>')+'</section>'+
  '<section class="factory-layout-group"><h4>لوحة المعلومات</h4>'+(dashRows||'<p class="mu">غير متاح.</p>')+'</section>';
}
function layoutForm(){
 sh('<h3>ترتيب العرض</h3><p class="mu">رتّب أقسام شاشة الملخص ولوحة المعلومات، وحدد ما يظهر في الأعلى أو الأسفل. تُحفظ التفضيلات لهذا المستخدم على هذا الجهاز.</p>'+layoutFormHtml()+'<div class="row"><button type="button" onclick="cl()">تم</button></div>');
}
let SIDEBAR_ORDER_DRAFT=[];
const SIDEBAR_GROUP_TITLES={dash:"لوحة المعلومات",home:"الملخص",invoices:"الفواتير والمرتجعات",vouchers:"المقبوضات والمدفوعات",partners:"العملاء والموردون",bank:"الحسابات النقدية والبنوك",inventory:"الأصناف والمخازن",production:"أوامر الإنتاج",reports:"التقارير",statements:"القوائم المالية",journal:"قيود اليومية",employees:"الموظفون والصلاحيات",timeline:"السجل الزمني",assistant:"مساعد العمل",settings:"الإعدادات"};
function sidebarOrderRows(){
 return SIDEBAR_ORDER_DRAFT.map((key,index)=>'<div class="factory-layout-row"><span class="factory-layout-name">'+factoryEsc(SIDEBAR_GROUP_TITLES[key]||key)+'</span><span class="factory-layout-actions"><button type="button" class="g" onclick="moveSidebarOrder('+factoryAttr(key)+',-1)" '+(index===0?'disabled':'')+'>▲</button><button type="button" class="g" onclick="moveSidebarOrder('+factoryAttr(key)+',1)" '+(index===SIDEBAR_ORDER_DRAFT.length-1?'disabled':'')+'>▼</button></span></div>').join('');
}
function toolsAppearanceForm(){
 SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||Object.keys(SIDEBAR_GROUP_TITLES);
 sh('<div class="factory-tools-appearance"><h3>الأدوات والمظهر</h3><p class="mu">إدارة ظهور الشاشات وترتيب القائمة ومحتوى الملخص ولوحة المعلومات من شاشة واحدة.</p>'+
  '<section class="factory-tools-section"><h4>إظهار الشاشات</h4>'+vScreens()+'</section>'+
  '<section class="factory-tools-section"><h4>ترتيب القائمة الجانبية</h4><p class="mu">حرّك الأقسام لأعلى أو لأسفل. هذا ترتيب عرض فقط ولا يغيّر الصلاحيات.</p><div class="factory-layout-group" id="sidebar-order-rows">'+sidebarOrderRows()+'</div><div class="row"><button type="button" onclick="saveSidebarOrder(false)">حفظ ترتيب القائمة</button></div></section>'+
  '<section class="factory-tools-section"><h4>ترتيب العرض</h4><p class="mu">رتّب أقسام الملخص ومؤشراته ولوحة المعلومات. التغييرات تُحفظ كتفضيلات عرض.</p>'+layoutFormHtml()+'</section>'+
  '<div class="row fpage-actions"><button type="button" onclick="cl()">رجوع</button></div></div>');
}
function sidebarOrderForm(){
 SIDEBAR_ORDER_DRAFT=window.factorySidebarOrder?.()||Object.keys(SIDEBAR_GROUP_TITLES);
 sh('<h3>ترتيب القائمة الجانبية</h3><p class="mu">حرّك أقسام القائمة لأعلى أو لأسفل. الترتيب محفوظ كتفضيل عرض لهذا المستخدم ولا يغيّر صلاحيات الشاشات أو بياناتها.</p><section class="factory-layout-group" id="sidebar-order-rows">'+sidebarOrderRows()+'</section><div class="row"><button type="button" onclick="saveSidebarOrder()">حفظ الترتيب</button><button type="button" class="g" onclick="cl()">إلغاء</button></div>');
}
function moveSidebarOrder(key,direction){
 const index=SIDEBAR_ORDER_DRAFT.indexOf(key),next=index+Number(direction);
 if(index<0||next<0||next>=SIDEBAR_ORDER_DRAFT.length)return;
 [SIDEBAR_ORDER_DRAFT[index],SIDEBAR_ORDER_DRAFT[next]]=[SIDEBAR_ORDER_DRAFT[next],SIDEBAR_ORDER_DRAFT[index]];
 // Redraw the list in place: opening the form again would add a second tab.
 const rows=document.getElementById("sidebar-order-rows");
 if(rows)rows.innerHTML=sidebarOrderRows();
}
function saveSidebarOrder(closeAfter=true){
 if(!window.factorySetSidebarOrder?.(SIDEBAR_ORDER_DRAFT)){toast("تعذر حفظ ترتيب القائمة");return false;}
 toast("تم حفظ ترتيب القائمة الجانبية");
 if(closeAfter)cl();
 return true;
}
function cust(){sh(`<h3>تخصيص التبويبات</h3><p class="mu">اختر الشاشات التي تظهر في قائمة البرنامج، ويمكنك أيضًا ترتيب مؤشرات الملخص.</p><button type="button" id="factory-summary-customize-open" class="g">تخصيص مؤشرات الملخص</button><div class="factory-tab-customize-list">${U(T.filter(t=>t[0]!="home"&&t[0]!="set"),t=>`<label><input type="checkbox" class="cz" value="${t[0]}" ${S.hide.includes(t[0])?"":"checked"}> <span>${t[1]}</span> <small>${t[2]}</small></label>`)}</div><div class="row fpage-actions"><button onclick="saveCust()">حفظ</button>${bk}</div>`)}
function saveCust(){S.hide=[...ACT.querySelectorAll(".cz:not(:checked)")].map(x=>x.value);sv();nav();cl()}
/* Sidebar visibility is a saved per-company preference: S.hide lists the screen
   ids the user chose to hide. Dashboard, summary and settings always stay, so a
   user can never lock themselves out of the screen that turns the others back on. */
const SCREEN_ALWAYS_ON=["dash","home","set"];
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
vScreens=function(){
 const editable=screensEditable(),hidden=screensHiddenCount(),shown=editable.length-hidden;
 const groups=[...new Set(editable.map(t=>screensGroupOf(t[0])))];
 const row=t=>{
  const on=!screenHidden(t[0]);
  // t[1] is the nav icon markup, not a caption: render it as an icon and show
  // the screen name alone instead of printing the raw SVG source underneath.
  return '<label class="factory-screen-toggle" data-screen-row="'+t[0]+'"><input type="checkbox" class="factory-screen-check" value="'+t[0]+'" '+(on?"checked":"")+'><span class="factory-screen-toggle-icon" aria-hidden="true">'+(t[1]||'')+'</span><span class="factory-screen-toggle-text"><b>'+factoryEsc(t[2])+'</b></span></label>';
 };
 return ph("شاشات القائمة الجانبية",
  '<button type="button" class="g" onclick="screensShowAll()">إظهار كل الشاشات</button>')+
  '<section class="card factory-screens-summary"><div class="factory-panel-head"><b>الشاشات الظاهرة في القائمة الجانبية</b><span><b id="factory-screens-shown">'+shown+'</b> ظاهرة من '+editable.length+'</span></div>'+
  '<p class="mu">اختر الشاشات التي تريد رؤيتها في القائمة الجانبية. لوحة المعلومات والملخص والإعدادات تظل ظاهرة دائمًا حتى تستطيع الرجوع لهذه الشاشة.</p>'+
  '</section>'+
  groups.map(title=>{
   const items=editable.filter(t=>screensGroupOf(t[0])===title);
   return '<section class="card factory-screens-group"><div class="factory-panel-head"><b>'+title+'</b><span>'+items.filter(t=>!screenHidden(t[0])).length+' / '+items.length+'</span></div><div class="factory-screen-list">'+items.map(row).join('')+'</div></section>';
  }).join("");
};
function screensShowAll(){S.hide=[];sv();nav();render();toast("تم إظهار كل الشاشات");}
document.addEventListener("change",e=>{if(e.target.matches?.(".factory-screen-check"))screensApply();});
function screensApply(){
 const boxes=[...ACT.querySelectorAll(".factory-screen-check")];
 S.hide=boxes.filter(b=>!b.checked).map(b=>b.value);
 sv();nav();
 const shownEl=document.getElementById("factory-screens-shown");
 if(shownEl)shownEl.textContent=String(screensEditable().length-screensHiddenCount());
 toast("تم حفظ الشاشات الظاهرة");
}




const EN={"القوائم المالية":"Financial statements","التفاصيل":"Details","الفترة الحالية:":"Current period:"," إلى ":" to ","إخفاء الفترة":"Hide period","اسم الشركة":"Company name","من شيت":"from sheet","شيت":"sheet","نوع":"Type","وحدة":"Unit","كمية":"Quantity","الأدمن / Admin":"Admin","تحميل قالب نقل البيانات":"Download data migration template","ملف Excel متعدد الشيتات أو CSV — الصف الأول عناوين الأعمدة":"Excel workbook with multiple sheets or CSV — first row contains column headers","الشيت الحالي":"Current sheet","الشيت المحدد لا يحتوي على صفوف بيانات":"The selected sheet has no data rows","الشيت":"Sheet","صفوف":"Rows","صف":"Row","نوع البيانات":"Data type","عملاء وموردون معًا":"Customers and suppliers","أصناف المخزون":"Inventory items","اسم العميل":"Customer name","اسم المورد":"Supplier name","الصفة (عميل / مورد / كلاهما)":"Role (customer / supplier / both)","التعامل (جملة / قطاعي)":"Type (wholesale / retail)","إجراءات":"Actions","فاتح":"Light","داكن":"Dark","بالدولار":"in USD","لوحة المعلومات": "Dashboard", "الداش بورد": "Dashboard",
"مدير الشركة": "Company Manager", "تثبيت التطبيق": "Install app", "الملخص": "Summary", "الحسابات النقدية والبنوك": "Cash & Bank Accounts", "المقبوضات": "Receipts", "المدفوعات": "Payments", "العملاء": "Customers", "الموردون": "Suppliers", "الموردين": "Suppliers", "فواتير البيع": "Sales Invoices", "فواتير الشراء": "Purchase Invoices", "فاتورة البيع": "Sales Invoice", "فاتورة الشراء": "Purchase Invoice", "فاتورة بيع": "Sales Invoice", "فاتورة شراء": "Purchase Invoice", "فاتورة": "Invoice", "الفواتير": "Invoices", "إشعارات دائنة (مرتجع بيع)": "Credit Notes (Sales Returns)", "إشعار دائن (مرتجع بيع)": "Credit Note (Sales Return)", "إشعارات مدينة (مرتجع شراء)": "Debit Notes (Purchase Returns)", "إشعار مدين (مرتجع شراء)": "Debit Note (Purchase Return)", "أصناف المخزون": "Inventory Items","إدارة المخازن":"Warehouse management","كل المخازن":"All warehouses","المخزن الافتراضي للصنف":"Default item warehouse","المخزن الافتراضي":"Default warehouse","المخزن المحدد":"Selected warehouse","الكمية في المخزن المحدد":"Quantity in selected warehouse","توزيع المخزون":"Stock distribution","عرض الأرصدة":"View balances","أرصدة المواقع":"Location balances", "أوامر الإنتاج": "Production Orders", "أمر الإنتاج": "Production Order", "أوامر إنتاج": "Production Orders", "أمر إنتاج": "Production Order", "الأمر": "Order", "شجرة الحسابات": "Chart of Accounts", "قيود اليومية": "Journal Entries", "قيد يومية": "Journal Entry", "قيود يومية": "Journal Entries", "القيود": "Entries", "قيد": "Entry", "السجل الزمني": "Timeline", "الموظفون": "Employees", "الموظفين": "Employees", "موظف": "Employee", "التقارير": "Reports", "المساعد الذكي": "Smart Assistant", "الإعدادات": "Settings", "المالك / الأدمن (كل الصلاحيات)": "Owner / Admin (all permissions)", "رجوع / إلغاء": "Back / Cancel", "رجوع": "Back", "تقدم": "Forward", "حفظ القالب": "Save template", "حفظ PDF": "Save PDF", "حفظ": "Save", "تعديل المستندات والحركات بعد الحفظ": "Edit documents and entries after saving", "بعد الحفظ": "after saving", "تعديل": "Edit", "تحرير الفترة": "Edit period", "تحرير صنف": "Edit item", "تحرير": "Edit", "حذف الحركات من السجل الزمني": "Delete entries from the timeline", "حذف الحركات": "Delete entries", "نعم، احذف": "Yes, delete", "حذف": "Delete", "عرض": "View", "طباعة الباركود": "Print barcode", "طباعة": "Print", "باركود": "Barcode", "الباركود": "Barcode", "إضافة بالكود": "Add by code", "إضافة محافظة جديدة": "Add new governorate", "إضافة مدينة للمحافظة المختارة": "Add city to selected governorate", "إضافة عملة": "Add currency", "إضافة تكلفة غير مخزونة": "Add non-inventory cost", "إضافة": "Add", "جديد": "New", "جاري": "In progress", "متزن": "Balanced", "بحث (يحتوي على...)": "Search (contains...)", "اضغط للترتيب": "Click to sort", "تصدير Excel": "Export Excel", "مسح الفلاتر": "Clear filters", "اسأل": "Ask", "تطبيق": "Apply", "مسح": "Scan", "تلقائي": "Auto", "— تجاهل —": "— Ignore —", "— اختر حسابًا —": "— Choose an account —", "الكل": "All", "كل الأصناف": "All items", "كل المخازن الفرعية": "All sub-warehouses", "كل الحركات المحاسبية": "All accounting entries", "كل الحركات": "All movements", "كل التقارير": "All reports", "اليوم": "Today", "هذا الأسبوع": "This week", "هذا الشهر": "This month", "من تاريخ": "From date", "إلى تاريخ": "To date", "التاريخ / الوقت": "Date / Time", "وقت التسجيل": "Recorded at", "التاريخ": "Date", "الرقم": "No.", "رقم المستند": "Document no.", "رقم السند": "Voucher no.", "رقم الفاتورة": "Invoice no.", "كود الأمر": "Order code", "المرجع": "Reference", "البيان": "Description", "بيان البند": "Line description", "بيان السطر": "Line description", "بيان القيد": "Entry description", "بيان السند": "Voucher description", "بيان الفاتورة": "Invoice description", "بيان": "Description", "الطرف": "Party", "الجهة": "Entity", "المبلغ": "Amount", "الإجمالي": "Total", "الرصيد": "Balance", "مدين": "Debit", "دائن": "Credit", "الكمية": "Quantity", "السعر": "Price", "الوحدة": "Unit", "الصنف": "Item", "الأصناف": "Items", "أصناف": "Items", "اللون": "Color", "المقاس": "Size", "الحالة": "Status", "الحساب": "Account", "الحسابات": "Accounts", "حساب": "Account", "العميل": "Customer", "عميل": "Customer", "المورد": "Supplier", "مورد": "Supplier", "الدافع": "Payer", "المستفيد": "Beneficiary", "الصفة": "Role", "النوع": "Type", "التبويب": "Category", "التصنيف": "Classification", "التعامل": "Dealing", "جملة": "Wholesale", "قطاعي": "Retail", "تصنيع": "Manufacturing", "مشتريات": "Purchases", "المبيعات": "Sales", "مبيعات / عام": "Sales / General", "تابع لـ": "Linked to", "تُضاف إلى": "Added to", "مخزن الصنف": "Item warehouse", "الفرق": "Difference", "الربح": "Profit", "التكلفة": "Cost", "الإيراد": "Revenue", "الإيرادات": "Revenue", "المصروفات": "Expenses", "الخصم": "Discount", "الصافي": "Net", "البنود": "Lines", "البند": "Line", "المواد": "Materials", "الخامات": "Raw materials", "الهالك": "Waste", "القيمة": "Value", "للقطعة": "Per piece", "تكلفة القطعة": "Cost per piece", "صورة": "Image", "صورة الموديل": "Model image", "الموديل": "Model", "الرمز": "Code", "الكود": "Code", "كود": "Code", "اسم": "Name", "الاسم": "Name", "الموبايل": "Mobile", "المحافظة": "Governorate", "المدينة": "City", "العنوان": "Address", "التليفون": "Phone", "البطاقة": "ID card", "الصلاحيات": "Permissions", "السندات": "Vouchers", "العملية": "Operation", "العملة": "Currency", "وارد": "Inbound", "صادر": "Outbound", "أول الفترة": "Period start", "آخر الفترة": "Period end", "عدد البنود": "Line count", "الصف": "Row", "الأخطاء": "Errors", "آخر": "Other", "مثال": "Example", "سداد": "Settlement", "وسط": "Center", "بداية السطر": "Start of line", "نعم": "Yes", "مسددة جزئيًا": "Partially paid", "غير مسددة": "Unpaid", "مسددة": "Paid", "المسدد": "Paid", "المتبقي": "Remaining", "حالة المستند": "Document status", "المستند": "Document", "تم التسليم": "Delivered", "بدء التنفيذ": "Start execution", "تسليم للمخزن": "Deliver to warehouse", "له علينا": "We owe him", "عليه لنا": "He owes us", "له عندنا": "We owe the partner", "مستحق للشركة": "Due to the company", "مستحق للطرف": "Due to the partner", "عليه لنا (مستحق للشركة)": "Due to the company", "له عندنا (مستحق للطرف)": "Due to the partner", "عميل ومورد": "Customer & supplier", "الرصيد (مدمج)": "Balance (merged)", "الرصيد المدمج": "Merged balance", "الرصيد الحالي": "Current balance", "الرصيد بعملة الحساب": "Balance in account currency", "الرصيد افتتاحي": "Opening balance", "رصيد افتتاحي بالوحدة": "Opening balance (units)", "رصيد افتتاحي": "Opening balance", "الأصول": "Assets", "الالتزامات": "Liabilities", "حقوق الملكية": "Equity", "الدخل": "Income", "يخصم المصروفات": "Less: Expenses", "صافي الربح (الخسارة)": "Net profit (loss)", "الأرباح المحتجزة": "Retained earnings", "النقد وما في حكمه": "Cash and cash equivalents", "قائمة المركز المالي — كما في": "Statement of Financial Position — as of", "قائمة الدخل — للفترة من": "Income Statement — for the period from", "إلى": "to", "البداية": "the beginning", "قائمة الدخل": "Income Statement", "المركز المالي": "Financial Position", "ميزان المراجعة": "Trial Balance", "دفتر الأستاذ (حساب)": "General Ledger (account)", "تكلفة أوامر الإنتاج": "Production Orders Cost", "كشف حساب عميل / مورد (مدمج)": "Customer / Supplier Statement (merged)", "كشف حساب": "Account Statement", "كشوف الحسابات": "Account Statements", "أرصدة العملاء والموردين": "Customer & Supplier Balances", "الأرباح: تصنيع / مشتريات": "Profit: Manufacturing / Purchases", "تقرير مخصص (Pivot)": "Custom Report (Pivot)", "تقرير تجريبي": "Sample Report", "تقرير": "Report", "مرتجعات البيع": "Sales Returns", "مرتجعات الشراء": "Purchase Returns", "مرتجع": "Return", "سجل حركات المخزون (تفصيلي)": "Stock Movements Log (detailed)", "حركة الأصناف": "Item Movement", "حركات": "Movements", "حركة": "Movement", "تفاصيل الحركة": "Movement details", "الحركات": "Movements", "الحركة": "Movement", "الخزنة": "Cash Box", "بنك": "Bank", "فودافون كاش": "Vodafone Cash", "المخزون": "Inventory", "تحت التصنيع": "Work in Progress", "رأس المال": "Capital", "تكلفة المبيعات": "Cost of Sales", "مصروفات التصنيع لدى الغير": "Outsourced Manufacturing Expenses", "نثريات إنتاج": "Production Sundries", "هالك مخزن": "Inventory Waste", "مصروفات تحويل بنك": "Bank Transfer Fees", "مصروفات فودافون كاش": "Vodafone Cash Fees", "مصروفات شحن": "Shipping Expenses", "دعاية وإعلان": "Advertising", "خصومات المبيعات": "Sales Discounts", "خصومات المشتريات": "Purchase Discounts", "خصم مبيعات (في نهاية الفاتورة)": "Sales discount (at end of invoice)", "خصم مشتريات (في نهاية الفاتورة)": "Purchase discount (at end of invoice)", "خصم مبيعات": "Sales discount", "خصم مشتريات": "Purchase discount", "إيصال صرف نقدية": "Cash payment receipt", "إيصال استلام نقدية": "Cash receipt", "سند قبض": "Receipt Voucher", "سند دفع": "Payment Voucher", "سند القبض": "Receipt Voucher", "سند الدفع": "Payment Voucher", "سندات قبض ودفع": "Receipt & Payment Vouchers", "عنوان مخصص": "Custom title", "دفعة تحت الحساب": "Payment on account", "حساب الطرف": "Party account", "استلمنا من": "Received from", "صُرف إلى": "Paid to", "مقبوض في": "Received in", "مدفوع من": "Paid from", "يمكن أكثر من حساب": "more than one account allowed", "ربط السند بفاتورة محددة": "Link voucher to specific invoices", "سعر الصرف": "Exchange rate", "المعادل بالجنيه (بسعر الصرف المسجّل)": "EGP equivalent (at recorded rate)", "المعادل (ج.م)": "Equivalent (EGP)", "بسعر الصرف المسجّل": "at recorded rate", "عمود — البيان": "Column — Description", "عمود — الخصم": "Column — Discount", "اسم الجهة": "Entity name", "منتج نهائي": "Finished goods", "قماش": "Fabric", "مستلزمات": "Supplies", "متر": "Meter", "كيلو": "Kg", "توب": "Roll", "قطعة": "Piece", "أحمر": "Red", "أبيض": "White", "أسود": "Black", "أزرق": "Blue", "كحلي": "Navy", "جاكيت": "Jacket", "تيشيرت": "T-shirt", "زراير": "Buttons", "تطريز": "Embroidery", "شحن": "Shipping", "قماش جيرسي": "Jersey fabric", "عميل قطاعي (نقدي)": "Retail Customer (Cash)", "محلات الأمل": "Al-Amal Stores", "شركة النسيج الحديثة": "Modern Textile Co.", "قماش اختبار": "Test fabric", "شارع الترعة": "Al-Tora Street", "معروضة": "displayed", "الحقول المعروضة": "Displayed fields", "المخزن الفرعي": "Sub-warehouse", "مخزن فرعي": "Sub-warehouse", "مخازن فرعية": "Sub-warehouses", "المخازن الفرعية داخل المخزن الرئيسي": "Sub-warehouses inside the main warehouse", "النوع (المخزن الفرعي)": "Type (sub-warehouse)", "النوع (المخزن)": "Type (warehouse)", "النوع / الموديل": "Type / Model", "لون / مقاس": "Color / Size", "الكمية المتوفرة": "Available quantity", "الكمية المملوكة": "Owned quantity", "الكمية المخططة": "Planned quantity", "الكمية المستلمة فعليًا": "Actual received quantity", "الكمية المستلمة": "Received quantity", "الكمية الهالكة": "Wasted quantity", "الكمية الافتتاحية": "Opening quantity", "الكمية بوحدة الصنف": "Quantity in item unit", "الكمية من": "Quantity from", "الكمية إلى": "Quantity to", "نسبة التنفيذ": "Execution %", "سعر الشراء من": "Purchase price from", "سعر الشراء إلى": "Purchase price to", "سعر الشراء": "Purchase price", "سعر الجملة": "Wholesale price", "سعر القطاعي": "Retail price", "مقترح جملة": "Suggested wholesale", "مقترح قطاعي": "Suggested retail", "متوسط التكلفة": "Average cost", "إجمالي التكلفة": "Total cost", "إجمالي القطع": "Total pieces", "الإجمالي التقديري": "Estimated total", "الإجمالي (الأسعار مثبّتة)": "Total (prices locked)", "اسم الصنف أو الكود (يحتوي على)": "Item name or code (contains)", "اسم الصنف *": "Item name *", "اسم الصنف": "Item name", "اسم المنشأة": "Establishment name", "اسم الشركة": "Company name", "اسم المستفيد": "Beneficiary name", "اسم الدافع": "Payer name", "اسم العميل": "Customer name", "اسم المورد": "Supplier name", "اسم الحساب": "Account name", "اسم أو كود الحساب": "Account name or code", "اسم البند": "Line name", "اسم البرنامج / النشاط": "Program / business name", "السبب": "Reason", "الصنف / الكود / الباركود": "Item / Code / Barcode", "الاسم / الموبايل / المحافظة / المدينة": "Name / Mobile / Governorate / City", "الباركود أو كود الصنف": "Barcode or item code", "السعر (تلقائي)": "Price (auto)", "قص خاطئ": "Wrong cut", "المبلغ بـ": "Amount in", "إعادة احتساب": "Recalculate", "هالك مخزون": "Inventory waste", "صنف مخزون جديد": "New inventory item", "تفاصيل:": "Details:", "تفاصيل": "Details", "+ مخزن فرعي": "+ Sub-warehouse", "+ إضافة": "+ Add", "+ حساب جديد": "+ New account", "+ عميل جديد": "+ New customer", "+ مورد جديد": "+ New supplier", "+ موظف جديد": "+ New employee", "+ قيد جديد": "+ New entry", "+ سند قبض جديد": "+ New receipt voucher", "+ سند دفع جديد": "+ New payment voucher", "+ أمر إنتاج جديد": "+ New production order", "+ صنف مخزون جديد": "+ New inventory item", "+ حساب نقدي / بنك جديد": "+ New cash / bank account", "+ تكلفة": "+ Cost", "+ فاتورة بيع جديد": "+ New sales invoice", "+ فاتورة شراء جديد": "+ New purchase invoice", "+ إشعار دائن (مرتجع بيع) جديد": "+ New credit note (sales return)", "+ إشعار مدين (مرتجع شراء) جديد": "+ New debit note (purchase return)", "+ إضافة عملة": "+ Add currency", "أمر إنتاج جديد": "New production order", "عميل جديد": "New customer", "مورد جديد": "New supplier", "حساب جديد في شجرة الحسابات": "New account in the chart of accounts", "حساب نقدي / بنك جديد": "New cash / bank account", "مخزن فرعي جديد": "New sub-warehouse", "تعيين موظف": "Hire employee", "رقم التليفون": "Phone number", "العنوان بالتفصيل": "Detailed address", "صورة البطاقة (إجباري)": "ID card photo (required)", "لازم الاسم + رقمين تليفون + صورة البطاقة": "Name + two phone numbers + ID card photo are required", "الكود (إنجليزي/أرقام)": "Code", "الاتصال:": "Connection:", "متصل": "Online", "غير متصل": "Offline", "حالة الاتصال والمزامنة": "Connection and sync status", "وضع التخزين:": "Storage mode:", "محلي على هذا الجهاز فقط (Demo)": "Local on this device only (Demo)", "المزامنة مع الخادم:": "Server sync:", "غير مفعّلة — تحتاج Backend فعلي (Supabase)": "Not enabled — needs a real backend (Supabase)", "تغييرات محلية محفوظة منذ بداية الاستخدام:": "Local changes saved since first use:", "العدد المحلي": "Local count", "تحتاج مزامنة": "Needs sync", "عند ربط Supabase": "When Supabase is connected", "فواتير ومرتجعات": "Invoices & returns", "عملاء وموردون": "Customers & suppliers", "عند الربط: العمل بدون إنترنت يحفظ العمليات في طابور محلي ثم يرفعها تلقائيًا عند عودة الاتصال مع حل التعارضات. هذه الصفحة تعرض المؤشرات وتجربة الاستخدام فقط ولا تنفذ مزامنة فعلية.": "When connected: offline work saves operations in a local queue and uploads them automatically when the connection returns, resolving conflicts. This page shows indicators and the user experience only and does not perform real sync.", "هذه الصفحة بها تغييرات غير محفوظة. هل تريد إغلاقها؟": "This page has unsaved changes. Do you want to close it?", "إغلاق بدون حفظ": "Close without saving", "متابعة التعديل": "Continue editing", "تأكيد الحذف": "Confirm deletion", "سيتم حذف الحركة وعكس أثرها على الحسابات والمخزون. لا يمكن التراجع.": "The entry will be deleted and its effect on accounts and inventory reversed. This cannot be undone.", "تأكيد إعادة الضبط": "Confirm reset", "سيتم حذف كل البيانات المسجلة في هذا الـ Demo والعودة للبيانات الافتراضية.": "All data recorded in this demo will be deleted and default data restored.", "نعم، أعد الضبط": "Yes, reset", "إعادة ضبط الديمو": "Reset demo", "التذييل": "Footer", "الترويسة (سطر إضافي)": "Header (extra line)", "العنوان - التليفون - الرقم الضريبي": "Address - Phone - Tax number", "شكرًا لتعاملكم معنا": "Thank you for dealing with us", "حجم الخط (px)": "Font size (px)", "الهوامش (مم)": "Margins (mm)", "محاذاة الترويسة": "Header alignment", "إظهار الشعار": "Show logo", "خط أسفل الترويسة": "Line under header", "لا توجد حقول اختيارية لهذا المستند": "No optional fields for this document", "استعادة الافتراضي": "Restore default", "معاينة قبل الطباعة": "Print preview", "عنوان المستند": "Document title", "قوالب الطباعة": "Print Templates", "بيانات العميل (هاتف وعنوان)": "Customer details (phone & address)", "بيانات المورد (هاتف وعنوان)": "Supplier details (phone & address)", "بيانات العمل التجاري (الاسم + اللوجو)": "Business details (name + logo)", "بيانات الشركة": "Company details", "بيانات العمل التجاري": "Business details", "اللوجو (يظهر على كل المستندات الرسمية)": "Logo (appears on all official documents)", "هامش الربح المقترح": "Suggested profit margin", "على أساس متوسط التكلفة، ويُستخدم لاقتراح سعر البيع.": "Based on average cost; used to suggest the selling price.", "نسبة الجملة %": "Wholesale %", "نسبة القطاعي %": "Retail %", "اقتراح السعر": "Suggest price", "تخصيص التبويبات": "Customize tabs", "الموظفون والصلاحيات": "Employees & permissions", "استيراد من Excel": "Import from Excel", "الوضع الليلي / النهاري": "Dark / Light mode", "اللغة: عربي / English": "Language: Arabic / English", "الوضع الليلي": "Dark Mode", "الوضع النهاري": "Light Mode", "طباعة باركود": "Print Barcode", "عدد النسخ لكل ملصق": "Copies per label", "مقاس الملصق (إعداد الطابعة)": "Label size (printer setup)", "مم": "mm", "مشاركة ملف PDF": "Share PDF file", "مشاركة الملف": "Share file", "إرسال الفاتورة إلى واتساب العميل": "Send the invoice to the customer's WhatsApp", "(يعمل فعليًا على الموبايل): يُنشئ ملف PDF حقيقي ويفتح قائمة مشاركة الجهاز لتختار واتساب والعميل، فيُرسل الملف نفسه.": "(works on mobile): creates a real PDF file and opens the device share sheet so you choose WhatsApp and the customer; the file itself is sent.", "الإرسال المباشر من البرنامج إلى رقم العميل دون خطوات يدوية": "Direct sending from the program to the customer's number without manual steps", "غير متاح في الـ Demo ويحتاج: حساب WhatsApp Business Platform (Cloud API) موثّق، ورقم هاتف مفعّل، ورمز وصول، وقوالب رسائل معتمدة من Meta، ودالة خادم (Supabase Edge Function) ترفع ملف الـ PDF وترسله كرسالة مستند. سيُنفَّذ في مرحلة Supabase.": "is not available in the Demo and needs: a verified WhatsApp Business Platform (Cloud API) account, an active phone number, an access token, Meta-approved message templates, and a server function (Supabase Edge Function) that uploads the PDF and sends it as a document message. It will be implemented in the Supabase phase.", "استيراد بيانات من Excel / CSV": "Import data from Excel / CSV", "نوع البيانات": "Data type", "الملف (xlsx / xls / csv) — الصف الأول عناوين الأعمدة": "File (xlsx / xls / csv) — first row is column headers", "1) تحديد الأعمدة": "1) Map columns", "— الملف:": "— File:", "2) معاينة والتحقق": "2) Preview and validate", "3) نتيجة التحقق:": "3) Validation result:", "4) تأكيد الاستيراد": "4) Confirm import", "مكرر (سيُتخطى)": "Duplicate (will be skipped)", "موجود بالفعل": "Already exists", "مكرر داخل الملف": "Duplicate in file", "خطأ": "Error", "مكرر": "Duplicate", "أخطاء": "Errors", "صف": "rows", "الكود / الباركود": "Code / Barcode", "الصفة (عميل / مورد / كلاهما)": "Role (customer / supplier / both)", "التعامل (جملة / قطاعي)": "Dealing (wholesale / retail)", "طريقة الاستخدام:": "How to use:", "1) اختر المصدر (بيع/شراء/مرتجع) 2) اختر القياس 3) اختر ما يظهر في الصفوف (وفي الأعمدة اختياريًا) 4) اضغط أي رقم لعرض الفواتير والبنود المكوّنة له. الفلاتر أعلاه (التاريخ / النوع) تنطبق على الجدول.": "1) Choose the source (sale/purchase/return) 2) Choose the measure 3) Choose what appears in rows (and optionally columns) 4) Click any number to see the invoices and lines behind it. The filters above (date / type) apply to the table.", "صفوف:": "Rows:", "أعمدة:": "Columns:", "بدون": "None", "نوع المنتجات": "Product type", "مشتريات (بضاعة من بره)": "Purchases (bought-in goods)", "اضغط على اسم الصنف لعرض ألوانه ومقاساته وباركوداته وحركة كل منها.": "Click an item name to see its colors, sizes, barcodes and the movement of each.", "اضغط على اللون أو المقاس لعرض حركاته منفصلة.": "Click a color or size to see its movements separately.", "الإجمالي (متر)": "Total (Meter)", "بدون لون/مقاس": "No color/size", "(يُنشأ عند أول حركة)": "(created on first movement)", "لا توجد حركات": "No movements", "لا توجد سندات": "No vouchers", "لا توجد مستندات": "No documents", "لا توجد أوامر": "No orders", "لا يوجد موظفون": "No employees", "لا توجد فواتير مستحقة لهذا الطرف": "No outstanding invoices for this party", "أضف أصنافًا أو بنودًا": "Add items or lines", "المخطط والمستلم": "Planned & received", "التكلفة الحالية للأمر:": "Current order cost:", "(تتوزع على الكمية المستلمة)": "(distributed over the received quantity)", "تأكيد الاستلام وطباعة الباركود": "Confirm receipt and print barcode", "تأكيد تسليم أمر": "Confirm delivery of order", "للمخزن ومطابقة الكميات": "to the warehouse and reconcile quantities", "لو الصنف غير موجود في المخزن الفرعي المختار هيتضاف تلقائيًا بالكميات المستلمة.": "If the item does not exist in the selected sub-warehouse it will be added automatically with the received quantities.", "الإجمالي — تكلفة القطعة": "Total — cost per piece", "تكاليف غير مخزونة": "Non-inventory costs", "هالك محمّل على الأمر": "Waste charged to the order", "تحميل الهالك على": "Charge waste to", "حساب هالك مخزن (مصروف)": "Inventory waste account (expense)", "(يُضاف لتكلفته)": "(added to its cost)", "مخططة": "planned", "مستلمة": "received", "اللون \\ المقاس": "Color \\ Size", "فاتورة مواد التصنيع": "Manufacturing materials bill", "الصنف منتهي الصنع + المخزن الفرعي للاستلام": "Finished item + receiving sub-warehouse", "الألوان والمقاسات وعدد القطع": "Colors, sizes and piece counts", "اضغط «تطبيق» ليتوزع العدد على كل لون ومقاس": "press «Apply» to distribute the count over every color and size", "كود تلقائي": "Auto code", "كود يدوي": "Manual code", "⚠️ الأمر مبدوء/مسلّم: الحفظ هيعكس صرف الخامات والتسليم ويرجّع الأمر لحالة «جديد».": "⚠️ The order is started/delivered: saving will reverse the material issue and delivery and return the order to «New».", "إضافة تكلفة غير مخزونة (تطريز / شحن / مصروفات تصنيع ...)": "Add non-inventory cost (embroidery / shipping / manufacturing expenses ...)", "عدد القطع لكل خلية": "Pieces per cell", "الصنف (اكتب اسم جديد لإضافته للمخزن تلقائيًا)": "Item (type a new name to add it to the warehouse automatically)", "بند حر (خدمة / مصروف) — بدون باركود": "Free line (service / expense) — no barcode", "(اكتب اسم جديد لإضافته للمخزن تلقائيًا)": "(type a new name to add it to the warehouse automatically)", "مرتجع من الفاتورة": "Return from invoice", "اكتب الكميات المرتجعة فقط، وسيب الباقي فاضي": "Enter returned quantities only and leave the rest blank", "اسم الصنف (جديد أو موجود)": "Item name (new or existing)", "— تعديل": "— Edit", "المستلمة فعليًا": "actually received", "اقتراح السعر (قطاعي": "Suggest price (retail", "/ جملة": "/ wholesale", "حفظ التسجيل": "Save", "الوحدة: متر / كيلو / قطعة": "Unit: Meter / Kg / Piece", "الألوان: أحمر، أسود، أبيض": "Colors: Red, Black, White", "المقاسات: S, M, L, XL": "Sizes: S, M, L, XL", "مثال: بنك مصر / إنستاباي": "Example: Banque Misr / InstaPay", "عملة أخرى": "Other currency", "مثال: جاكيت Tommy": "Example: Tommy jacket", "اكتب سؤالك هنا...": "Type your question here...", "اسأل عن أي رقم أو حركة: «كام رصيد محلات الأمل؟» — «إيه أكتر صنف مبيعًا؟» — «تكلفة القطعة في أمر PO-0001؟»": "Ask about any number or movement: «What is Al-Amal Stores' balance?» — «What is the best-selling item?» — «What is the cost per piece in order PO-0001?»", "القاعدة الموحدة: الرصيد الموجب = له علينا (يظهر عاديًا)، والسالب بالأحمر = عليه لنا.": "Unified rule: a positive balance = we owe him (shown normally); a negative balance in red = he owes us.", "(عميل / مورد مدمج)": "(merged customer / supplier)", "(عميل / مورد)": "(customer / supplier)", "الرصيد:": "Balance:", "الحسابات:": "Accounts:", "الحسابات ": "Accounts ", "⚠️ لازم يتساووا": "⚠️ must be equal", "إجمالي ما سيُسدَّد من الفواتير:": "Total to be settled from invoices:", "إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)": "Total per currency (different currencies are never added together)", "مبلغ يُوزَّع تلقائيًا على الأقدم": "Amount to auto-distribute over the oldest", "توزيع تلقائي": "Auto distribute", "المبلغ المحصّل": "Amount collected", "المبلغ المدفوع": "Amount paid", "المسدد سابقًا": "Previously paid", "الفواتير المسددة": "Settled invoices", "الفاتورة": "Invoice", "اختر عميلًا أو موردًا لربط السند بفواتيره": "Choose a customer or supplier to link the voucher to their invoices", "تفاصيل ": "Details ", "النوع:": "Type:", "الموديل:": "Model:", "اللون:": "Color:", "المقاس:": "Size:", "الوحدة:": "Unit:", "الباركود:": "Barcode:", "السعر:": "Price:", "سعر الشراء:": "Purchase price:", "متوسط التكلفة:": "Average cost:", "الرصيد الحالي:": "Current balance:", "الخصم:": "Discount:", "الإجمالي:": "Total:", "الحقول": "Fields", "الصنف:": "Item:", "الاسم:": "Name:", "البيان:": "Description:", "الكمية:": "Quantity:", "المبلغ:": "Amount:", "الكود:": "Code:", "الرمز:": "Code:", "اللون: أحمر": "Color: Red", "المقاس: M": "Size: M", "سعر الشراء: 90": "Purchase price: 90", "سعر القطاعي: 250": "Retail price: 250", "سعر الجملة: 190": "Wholesale price: 190", "رصيد افتتاحي بالوحدة: 100": "Opening balance (units): 100", "مخزن فرعي جديد: إكسسوارات": "New sub-warehouse: Accessories", "اسم الحساب: مصروفات صيانة": "Account name: Maintenance expenses", "الموبايل: 01012345678": "Mobile: 01012345678", "رقم التليفون 1: 01012345678": "Phone 1: 01012345678", "رقم التليفون 2": "Phone 2", "الاسم: أحمد محمد": "Name: Ahmed Mohamed", "الاسم: محلات الأمل": "Name: Al-Amal Stores", "الباركود أو كود الصنف: TS001": "Barcode or item code: TS001", "اسم الصنف (جديد أو موجود): جاكيت وتربروف": "Item name (new or existing): Waterproof jacket", "اسم الصنف: قماش جيرسي": "Item name: Jersey fabric", "اسم البند: شحن": "Line name: Shipping", "البيان: تطريز شعار": "Description: Logo embroidery", "البيان: شحن للمصبغة": "Description: Shipping to dye house", "السبب: قص خاطئ": "Reason: Wrong cut", "الكمية الهالكة: 5": "Wasted quantity: 5", "الكمية: 10": "Quantity: 10", "الكمية: 1": "Quantity: 1", "الكمية بوحدة الصنف: 463": "Quantity in item unit: 463", "عدد القطع لكل خلية: 10": "Pieces per cell: 10", "الموديل: Tommy 2026": "Model: Tommy 2026", "الرمز: FB001": "Code: FB001", "الكود: PO-0010": "Code: PO-0010", "الكود: 5700": "Code: 5700", "بيان القيد: تسوية مخزون": "Entry description: Inventory adjustment", "بيان السند: دفعة تحت الحساب": "Voucher description: Payment on account", "ملاحظات على الفاتورة": "Invoice notes", "إكسسوارات": "Accessories", "تسوية مخزون": "Inventory adjustment", "الألوان": "Colors", "القاهرة": "Cairo", "الجيزة": "Giza", "الإسكندرية": "Alexandria", "الدقهلية": "Dakahlia", "الشرقية": "Sharqia", "القليوبية": "Qalyubia", "الغربية": "Gharbia", "المنوفية": "Monufia", "البحيرة": "Beheira", "كفر الشيخ": "Kafr El Sheikh", "دمياط": "Damietta", "بورسعيد": "Port Said", "الإسماعيلية": "Ismailia", "السويس": "Suez", "الفيوم": "Faiyum", "بني سويف": "Beni Suef", "المنيا": "Minya", "أسيوط": "Asyut", "سوهاج": "Sohag", "قنا": "Qena", "الأقصر": "Luxor", "أسوان": "Aswan", "البحر الأحمر": "Red Sea", "الوادي الجديد": "New Valley", "مطروح": "Matrouh", "شمال سيناء": "North Sinai", "جنوب سيناء": "South Sinai", "شبرا": "Shubra", "المحلة الكبرى": "El Mahalla El Kubra", "صفوف: الطرف": "Rows: Party", "الشهر": "Month", "ج.م": "EGP", "،": ",", "المبيعات / عام": "Sales / General", "الفواتير والمرتجعات": "Invoices & returns", "شارع / عمارة / دور": "Street / Building / Floor", "حساب نقدية / بنك (يظهر في السندات)": "Cash / bank account (appears in vouchers)", "التصدير غير متاح في هذا العرض": "Export is not available in this view", "تم التصدير (يفتح في Excel)": "Exported (opens in Excel)", "تم إلغاء التصدير": "Export cancelled", "تم الحذف": "Deleted", "أضف أصنافًا أو بنودًا للفاتورة": "Add items or lines to the invoice", "تم حفظ": "Saved", "تمت إعادة احتساب الأصناف (لا تتأثر الفواتير المنتهية)": "Items recalculated (closed invoices are not affected)", "اكتب اسم الحساب": "Enter the account name", "يوجد حساب بنفس الاسم": "An account with the same name exists", "تم حفظ الحساب": "Account saved", "اكتب الاسم": "Enter the name", "يوجد عميل / مورد بنفس الاسم أو الموبايل": "A customer / supplier with the same name or mobile exists", "تم حفظ البيانات": "Data saved", "المبلغ لا يزيد عن المتبقي": "Amount cannot exceed the remaining balance", "اكتب سعر الصرف للعملة": "Enter the exchange rate for currency", "حدد المبالغ على الفواتير المراد سدادها": "Enter the amounts for the invoices to be settled", "مبلغ السداد أكبر من المتبقي في إحدى الفواتير": "Settlement amount exceeds the remaining balance of an invoice", "تم حفظ السند": "Voucher saved", "اكتب الصنف وحدد كميات الألوان والمقاسات": "Enter the item and set the color and size quantities", "والكود": "and the code", "تم حفظ أمر الإنتاج": "Production order saved", "اكتب الكميات المستلمة": "Enter the received quantities", "تم تسليم الأمر": "Order delivered", "للمخزن": "to the warehouse", "تم حفظ قالب": "Template saved", "تمت استعادة القالب الافتراضي": "Default template restored", "جارٍ إنشاء": "Creating", "حفظ الملفات غير متاح في هذا العرض": "Saving files is not available in this view", "تم حفظ ملف": "File saved", "تم إلغاء الحفظ": "Save cancelled", "تعذر إنشاء": "Could not create", "يحتاج اتصالًا بالإنترنت لتحميل مكتبة الرسم)": "requires an internet connection to load the rendering library)", "تمت المشاركة": "Shared", "هذا المتصفح لا يدعم مشاركة الملفات — احفظ": "This browser does not support file sharing — save", "ثم أرسله من واتساب": "then send it from WhatsApp", "تم إلغاء المشاركة": "Sharing cancelled", "تعذرت المشاركة في هذا المتصفح": "Sharing failed in this browser", "الملف فارغ أو بدون صفوف بيانات": "The file is empty or has no data rows", "تعذر قراءة الملف (ملفات": "Could not read the file (", "تحتاج اتصالًا بالإنترنت لتحميل مكتبة القراءة)": "files need an internet connection to load the reader library)", "لا توجد صفوف صالحة للاستيراد": "No valid rows to import", "تم استيراد": "Imported", "تم حفظ بيانات العمل التجاري": "Business details saved", "تم حفظ نسب الربح": "Profit margins saved", "اختر الصنف أولًا": "Choose the item first", "الكود غير موجود": "Code not found", "تمت إضافة": "Added", "المتصفح لا يدعم مسح الباركود بالكاميرا — اكتب الكود": "This browser does not support camera barcode scanning — type the code", "تعذر فتح الكاميرا (الصلاحية غير متاحة)": "Could not open the camera (permission unavailable)", "مجموع الحسابات لازم يساوي مجموع البنود": "The accounts total must equal the lines total", "جارٍ التفكير...": "Thinking...", "المساعد غير متاح في هذا العرض.": "The assistant is not available in this view.", "تعذر الحصول على إجابة": "Could not get an answer", "تم حفظ التسليم": "Delivery saved", "جارٍ إنشاء PDF...": "Creating PDF...", "حفظ الملفات": "Saving files", "تم التصدير": "Exported", "غير متاح": "Not available", "هذا العرض": "this view", "اكتب سؤالك": "Type your question", "من البداية إلى": "From the beginning to", "فاتورة مواد التصنيع — قماش": "Manufacturing materials bill — Fabric", "فاتورة مواد التصنيع — مستلزمات": "Manufacturing materials bill — Supplies", "مدين (ج.م)": "Debit (EGP)", "دائن (ج.م)": "Credit (EGP)", "صفوف: اليوم": "Rows: Day", "أعمدة: اليوم": "Columns: Day","أيقونات فقط":"Icons only","عرض القائمة":"Show full menu","تذكرني على هذا المتصفح":"Remember me on this browser","اسم المستخدم أو البريد الإلكتروني":"Username or email","تصدير نسخة Excel كاملة":"Export full Excel backup","نسخة كاملة لكل بيانات الشركة والشاشات":"Full backup of all company data and screens","تأكيد استعادة نسخة الشركة":"Confirm company restore","تم تصدير نسخة الشركة الكاملة بكل القوائم والشاشات":"Full company backup exported with all lists and screens","بيانات قانونية واتصالية تظهر في المستندات والتقارير الرسمية. لا يلزم إدخال اسم أو شعار هنا.":"Legal and contact details shown on official documents and reports. No company name or logo is required here.","رقم السجل التجاري":"Commercial registration number","رقم البطاقة الضريبية":"Tax card number","رقم التسجيل الضريبي / القيمة المضافة":"VAT registration number","الشكل القانوني":"Legal form","منشأة فردية / شركة ...":"Sole proprietorship / Company ...","النشاط التجاري":"Business activity","تصنيع وتجارة الملابس":"Garment manufacturing and trading","رقم الهاتف":"Phone number","رقم التواصل":"Contact number","البريد الإلكتروني":"Email address","الموقع الإلكتروني":"Website","العنوان التفصيلي":"Full address","العنوان المسجل":"Registered address","ملاحظات وبيانات إضافية":"Additional notes and details","بيانات إضافية":"Additional details","حفظ البيانات":"Save details","المحافظة / المدينة":"Governorate / City","نوع التعامل":"Customer type","كشف الحساب":"Account statement","تعديل البيانات":"Edit details","آخر المستندات":"Recent documents","لا توجد مستندات مسجلة":"No documents recorded","حالة الاتصال":"Connection status","المزامنة":"Sync","القوائم المالية — تحديد الفترة":"Financial statements — select period","أرصدة الخزائن والبنوك":"Cash and bank balances","أعمار مديونية العملاء":"Customer receivables aging","أعمار مديونية الموردين":"Supplier payables aging","تقييم المخزون":"Inventory valuation","مبيعات حسب العميل":"Sales by customer","مبيعات حسب الصنف":"Sales by item","مشتريات حسب المورد":"Purchases by supplier","المصروفات حسب الحساب":"Expenses by account","مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.":"Company data assistant: ask about balances, sales, purchases, inventory and production. Calculations use current company data without sending it to an external service.","إجمالي المبيعات":"Total sales","إجمالي المشتريات":"Total purchases","أكثر صنف مبيعًا":"Best-selling item","عدد العملاء":"Number of customers","قيمة المخزون":"Inventory value","الخزينة / البنك":"Cash / Bank","عدد الحركات":"Transaction count","آخر حركة":"Last transaction","أيام التأخير":"Days overdue","أيام الاستحقاق":"Days outstanding","الشريحة":"Aging bucket","المخزن":"Warehouse","عدد الفواتير":"Invoice count","متوسط الفاتورة":"Average invoice","آخر بيع":"Last sale","الكمية المباعة":"Quantity sold","حساب المصروف":"Expense account","إجمالي المصروف":"Total expenses","تحديد الفترة":"Select period"};
Object.assign(EN,{"مراجعة الحركات التاريخية غير المرتبطة بطرف":"Review historical transactions without a linked party","هذه الحركات لا تدخل في أرصدة العملاء أو الموردين حتى ربطها بالطرف الصحيح. راجع بياناتها قبل التعديل؛ لم يتم ربطها تلقائياً.":"These transactions are excluded from customer or supplier balances until linked to the correct party. Review their details before editing; no automatic linking was performed.","الطرف المسجل":"Recorded party","إجمالي الحركات غير المرتبطة":"Total unlinked transactions","فتح لربط الطرف":"Open to link party","الإجراء":"Action"});

// Layout ordering in Settings: move a block up/down, or show/hide it.
document.addEventListener('click',function(e){
 const move=e.target.closest('[data-layout-move]');
 if(!move)return;
 e.preventDefault();
 const scope=move.dataset.layoutScope||move.dataset.layoutMove,key=move.dataset.layoutKey,dir=Number(move.dataset.layoutDir);
 if(scope==='section'&&window.factorySummaryLayout)window.factorySummaryLayout.moveSection(key,dir);
 else if(scope==='summary'&&window.factorySummaryLayout)window.factorySummaryLayout.move(key,dir);
 else if(scope==='dashboard'&&window.factoryDashLayout){
  const order=window.factoryDashLayout.order(),index=order.indexOf(key),next=index+dir;
  if(index>=0&&next>=0&&next<order.length){order.splice(next,0,order.splice(index,1)[0]);window.factoryDashLayout.setOrder(order);}
 }
 layoutForm();
 if((scope==='summary'||scope==='section')&&typeof render==='function')render();
});
document.addEventListener('change',function(e){
 const place=e.target.closest('[data-layout-place]');
 if(place){if(window.factorySummaryLayout)window.factorySummaryLayout.setPlace(place.dataset.layoutKey,place.value);if(typeof render==='function')render();return;}
 const visible=e.target.closest('[data-layout-visible]');
 if(visible){
  if(visible.dataset.layoutVisible==='section'&&window.factorySummaryLayout)window.factorySummaryLayout.setSectionVisible(visible.dataset.layoutKey,visible.checked);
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
window.addEventListener("resize",function(){const sb=$g("#sb");if(!sb)return;if(!isMobile()){sb.inert=false;sb.setAttribute("aria-hidden","false");}else if(!sb.classList.contains("open")){sb.inert=true;sb.setAttribute("aria-hidden","true");}});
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
  // Override menu button
  const bgBtn = $g('#bg');
  if(bgBtn){
    bgBtn.onclick = function(e){
      e.stopPropagation();
      const sb=$g('#sb');
      if(sb.classList.contains('open')) closeSB(); else openSB();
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
  // Fix selects and dropdowns for mobile - ensure they are clickable
  document.addEventListener('touchstart', function(e){
    if(e.target.tagName === 'SELECT' || e.target.closest('select')){
      e.stopPropagation();
    }
  }, {passive:false});
});

const renderNavBase=nav;
nav=function(){renderNavBase();const sb=$g("#sb");if(sb&&!sb.querySelector(".sb-controls"))sb.insertAdjacentHTML("afterbegin",'<div class="sb-controls"><button type="button" class="sb-mode" onclick="toggleSidebarMode()" aria-label="تبديل عرض القائمة" title="تبديل عرض القائمة">☰</button></div>');applySidebarMode();};
function applySidebarMode(){const mode=localStorage.getItem("factory-sidebar-mode")||"list";const sb=$g("#sb");if(sb)sb.classList.toggle("icons-only",mode==="icons");const b=sb?.querySelector(".sb-mode");if(b){b.textContent="☰";b.title=LANGEN?"Toggle sidebar display":"تبديل عرض القائمة";b.setAttribute("aria-label",b.title);b.setAttribute("aria-expanded",String(mode==="list"));}sb?.querySelectorAll(".sb-nav-scroll a").forEach(a=>{const label=a.textContent.trim();a.title=label;a.setAttribute("aria-label",label);});const sideLogout=sb?.querySelector(".sb-logout");if(sideLogout){sideLogout.title=LANGEN?"Sign out":"خروج";sideLogout.setAttribute("aria-label",sideLogout.title);const label=sideLogout.querySelector("span");if(label)label.textContent=LANGEN?"Sign out":"خروج";}const logout=$g("#logout-btn");if(logout){logout.title=LANGEN?"Exit":"خروج";logout.setAttribute("aria-label",logout.title);}}
function toggleSidebarMode(){const next=(localStorage.getItem("factory-sidebar-mode")||"list")==="list"?"icons":"list";localStorage.setItem("factory-sidebar-mode",next);applySidebarMode();}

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
 if(typeof R!=="undefined"){R.from=S.per?.from||"2025-01-01";R.to=S.per?.to||td();}
 try{const {supabase}=await import("./supabase.js?v=2");if(supabase)await supabase.auth.signOut();}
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
function factoryAttr(v){return "'"+String(v??"").replace(/[\\'"&<>]/g,c=>({"\\":"\\\\","'":"\\'",'"':"&quot;","&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+"'";}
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
 const dateOpen=FL[k]?._dateOpen,advOpen=FL[k]?._advOpen;FL[k]={};if(typeof dateOpen==="boolean")FL[k]._dateOpen=dateOpen;if(typeof advOpen==="boolean")FL[k]._advOpen=advOpen;if(typeof FILTER_DATE_PENDING!=="undefined")delete FILTER_DATE_PENDING[k];
 const sid=String((CUR&&CUR.sid)||tab||"");
 try{for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key&&(key.startsWith("factory-search:"+sid+":")||key.startsWith("factory-table-search:"+sid+"|")))sessionStorage.removeItem(key);}}catch(_){}
 try{(ACT||document).querySelectorAll("[data-search-scope],[data-filter-key],.factory-table-tools input[type=search]").forEach(el=>{if(el.tagName==="INPUT"||el.tagName==="SELECT")el.value="";});}catch(_){}
 render();
}
function factoryFbar(k,cfg){
 // A sixth element marks a secondary filter: it lives behind the collapsed
 // "additional filters" panel so the everyday bar stays short on a phone.
 // Screens that define none render no panel at all.
 FL[k]=FL[k]||{};
 const isAdv=c=>!!c[5],advCfg=cfg.filter(isAdv),mainCfg=cfg.filter(c=>!isAdv(c));
 const hasD=mainCfg.some(c=>c[0]==="from"),dateOpen=!!FL[k]._dateOpen,advOpen=!!FL[k]._advOpen;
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
 const fields=mainCfg.filter(c=>c[1]==="sel").map(field).join("");
 const dateFields=mainCfg.filter(c=>c[1]==="date").map(field).join("");
 const periods=hasD?[["d","اليوم"],["w","هذا الأسبوع"],["m","هذا الشهر"]].map(x=>'<button type="button" class="g filter-quick-period" onclick="fpr(\''+k+'\',\''+x[0]+'\')">'+x[1]+'</button>').join(""):"";
 const actions=periods+(hasD?'<button type="button" class="g filter-date-toggle" aria-expanded="'+dateOpen+'" onclick="toggleFilterDates(this)">'+(dateOpen?"إخفاء الفترة":"تحديد الفترة")+'</button>':"")+'<button type="button" class="g filter-clear" onclick="clearFactoryFilters(\''+k+'\')">مسح الفلاتر</button>';
 const advPanel=advCfg.length?'<details class="filter-advanced" '+(advOpen?"open":"")+' ontoggle="filterAdvancedToggle(this)"><summary>'+(LANGEN?"Additional filters":"فلاتر إضافية")+'</summary><div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]!=="date").map(field).join("")+'</div>'+(advCfg.some(c=>c[1]==="date")?'<div class="row filter-controls filter-advanced-fields">'+advCfg.filter(c=>c[1]==="date").map(field).join("")+'</div>':"")+'</details>':"";
 return '<div class="card filter-card '+(dateOpen?"date-range-open":"")+'" data-filter-group="'+k+'"><div class="row filter-controls">'+search+fields+'<div class="filter-actions">'+actions+'</div></div><div class="filter-date-panel" '+(dateOpen?'':'hidden')+' aria-hidden="'+(!dateOpen)+'">'+dateFields+'</div>'+advPanel+'</div>';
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

fbar=factoryFbar;

/**
 * Turn a native select into a type-to-filter combobox.
 *
 * The select stays in the DOM, visually clipped, so every existing caller keeps
 * working unchanged: reading `select.value`, assigning `select.value`, replacing
 * `select.innerHTML` and dispatching `change` all behave exactly as before. Only
 * the presentation changes - the visible field is a text input that filters the
 * option list as the user types.
 */
function factoryEnhanceCombos(root){
 if(!root?.querySelectorAll)return;
 root.querySelectorAll("select:not(#who):not([multiple])").forEach(select=>{
  if(select.dataset.factoryCombo==="1")return;
  // The name-search enhancer already draws its own input for these selects.
  // Wrapping them here as well stacked two boxes on the same field.
  if(select.dataset.factorySearchReady==="1")return;
  if(select.disabled||select.closest("table")||select.closest("#top"))return;
  if(select.options.length<2)return;
  select.dataset.factoryCombo="1";

  const wrap=document.createElement("div");wrap.className="fc";
  const input=document.createElement("input");
  input.type="text";input.className="fc-input";input.autocomplete="off";input.spellcheck=false;
  input.setAttribute("role","combobox");input.setAttribute("aria-expanded","false");
  // The proxy field stands in for the select, so it needs the select's prompt
  // as its own hint; otherwise an untouched picker reads as an empty box.
  const promptOption=select.options[0];
  if(promptOption&&promptOption.value==="")input.placeholder=(promptOption.textContent||"").trim();
  const list=document.createElement("ul");
  list.className="fc-list";list.setAttribute("role","listbox");list.hidden=true;

  const parent=select.parentNode;
  parent.insertBefore(wrap,select);
  wrap.append(input,list,select);
  select.classList.add("fc-native");

  let open=false,active=-1,picked=false;
  // The empty-valued first option is a prompt, not a choice. Copying its text
  // into the proxy turned every untouched picker into a filled-looking box.
  const label=()=>{const opt=select.options[select.selectedIndex];return opt&&opt.value!==""?(opt.textContent||"").trim():""};
  const syncInput=()=>{input.value=label()};

  const options=()=>[...select.options];
  const positionList=()=>{
   const rect=wrap.getBoundingClientRect(),below=Math.max(0,window.innerHeight-rect.bottom-8),above=Math.max(0,rect.top-8),openAbove=below<180&&above>below;
   const width=Math.min(rect.width,Math.max(120,window.innerWidth-8)),left=Math.max(4,Math.min(rect.left,window.innerWidth-width-4)),space=openAbove?above:below;
   list.style.position="fixed";list.style.zIndex="1200";list.style.left=left+"px";list.style.right="auto";list.style.width=width+"px";
   list.style.top=openAbove?"auto":Math.max(4,rect.bottom+2)+"px";list.style.bottom=openAbove?Math.max(4,window.innerHeight-rect.top+2)+"px":"auto";
   list.style.maxHeight=Math.max(72,Math.min(320,space))+"px";list.style.overflowY="auto";list.style.boxSizing="border-box";
  };
  const reposition=()=>{if(open)positionList()};

  const matches=query=>{
   const q=factorySearchNormalize(query.trim());
   return options().map((opt,index)=>({opt,index,text:(opt.textContent||"").trim()}))
    .filter(entry=>!q||factorySearchNormalize(entry.text).includes(q));
  };
  const highlight=next=>{
   const items=[...list.querySelectorAll(".fc-option")];
   if(!items.length){active=-1;return}
   active=Math.max(0,Math.min(items.length-1,next));
   items.forEach((el,i)=>el.classList.toggle("is-active",i===active));
   items[active]?.scrollIntoView({block:"nearest"});
  };
  const render=query=>{
   const rows=matches(query);
   list.innerHTML="";
   if(!rows.length){
    const empty=document.createElement("li");
    empty.className="fc-empty";empty.textContent="لا توجد نتائج";
    list.appendChild(empty);active=-1;if(open)positionList();return;
   }
   rows.forEach(({index,text})=>{
    const li=document.createElement("li");
    li.className="fc-option"+(index===select.selectedIndex?" is-selected":"");
    li.setAttribute("role","option");
    li.dataset.index=String(index);
    li.textContent=text;
    li.addEventListener("pointerdown",e=>{e.preventDefault();choose(index)});
    li.addEventListener("click",e=>{e.preventDefault();choose(index)});
    list.appendChild(li);
   });
   highlight(rows.findIndex(row=>row.index===select.selectedIndex));if(open)positionList();
  };
  const choose=index=>{
   if(picked)return;
   picked=true;
   select.selectedIndex=index;
   syncInput();
   close();
   select.dispatchEvent(new Event("change",{bubbles:true}));
   setTimeout(()=>{picked=false},0);
  };
  const openList=()=>{
   if(open)return;
   open=true;list.hidden=false;input.setAttribute("aria-expanded","true");
   window.addEventListener("scroll",reposition,true);window.addEventListener("resize",reposition);
   render(input.value===label()?"":input.value);positionList();
  };
  const close=()=>{
   if(!open)return;
   open=false;list.hidden=true;input.setAttribute("aria-expanded","false");
   window.removeEventListener("scroll",reposition,true);window.removeEventListener("resize",reposition);
   active=-1;syncInput();
  };

  input.addEventListener("focus",()=>{openList();input.select()});
  input.addEventListener("click",openList);
  input.addEventListener("input",()=>{if(!open)openList();render(input.value)});
  input.addEventListener("keydown",event=>{
   if(event.key==="ArrowDown"){event.preventDefault();if(!open)openList();highlight(active+1)}
   else if(event.key==="ArrowUp"){event.preventDefault();if(!open)openList();highlight(active-1)}
   else if(event.key==="Enter"){
    const items=[...list.querySelectorAll(".fc-option")];
    if(open&&items.length){event.preventDefault();choose(Number(items[Math.max(0,active)].dataset.index))}
   }
   else if(event.key==="Escape"){if(open){event.preventDefault();close();input.blur()}}
  });
  input.addEventListener("blur",()=>{setTimeout(()=>{if(!picked)close()},120)});

  // Callers rebuild `select.innerHTML` in place; keep the visible field in step.
  new MutationObserver(()=>{if(!open)syncInput();else render(input.value)})
   .observe(select,{childList:true,subtree:true});
  select.addEventListener("change",()=>{if(!open)syncInput()});

  syncInput();
 });
}

function factoryEnh(){const root=ACT||document;root.querySelectorAll("td:not([data-factory-date-checked])").forEach(c=>{c.dataset.factoryDateChecked="1";if(/^\d{4}-\d{2}-\d{2}$/.test(c.textContent.trim())){c.dataset.v=c.textContent.trim();c.textContent=dfm(c.dataset.v)}});root.querySelectorAll("table.l").forEach((t,ti)=>{if(t.dataset.factoryEnhanced==="1")return;const all=[...t.querySelectorAll("tr")],hd=all.find(r=>r.querySelector("th"))||all[0],rows=all.filter(r=>r.querySelector("td"));if(!hd)return;t.dataset.factoryEnhanced="1";const userKey=String(window.__factoryAuthUserId||"local"),headers=[...hd.children],sig=userKey+"|"+((CUR&&CUR.sid)||tab)+"|"+headers.map(x=>x.textContent.trim()).join("|")+"|"+ti,storageKey="factory-table-prefs:"+sig,searchKey="factory-table-search:"+sig;let pref={};try{pref=JSON.parse(localStorage.getItem(storageKey)||"{}")}catch(_){}let q="";try{q=sessionStorage.getItem(searchKey)||""}catch(_){}if(!t.dataset.factorySearchId)t.dataset.factorySearchId="factory-table-"+(ti+1)+"-"+Math.random().toString(36).slice(2,8);const filterControls=root.querySelector(".filter-card .filter-controls"),screenSearch=!!filterControls?.querySelector('[data-factory-global-search]:not([data-search-table-id])'),screenExport=!!root.querySelector('.factory-reference-export,button[onclick*="exportActiveTable"]')||!!filterControls?.querySelector(".filter-export"),needSearch=!screenSearch,needExport=!screenExport;
 if((needSearch||needExport)&&!root.querySelector('[data-table-toolbar-for="'+t.dataset.factorySearchId+'"]')){
  const bar=document.createElement("div");bar.className="factory-table-tools";bar.dataset.tableToolbarFor=t.dataset.factorySearchId;
  bar.innerHTML=(needSearch?'<input type="search" data-factory-global-search="1" data-search-scope="table-'+t.dataset.factorySearchId+'" data-search-table-id="'+t.dataset.factorySearchId+'" placeholder="بحث داخل الجدول" aria-label="بحث داخل الجدول">':"")+(needExport?'<button type="button" class="g" aria-label="تصدير Excel">Excel</button>':"");
  if(filterControls)filterControls.append(bar);else t.parentNode.insertBefore(bar,t);
  const inp=bar.querySelector("input");if(inp){try{inp.value=sessionStorage.getItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+inp.dataset.searchScope)||q}catch(_){inp.value=q}inp.addEventListener("input",()=>{try{sessionStorage.setItem(searchKey,inp.value)}catch(_){}factorySearchApply(inp)})}
  const exportButton=bar.querySelector("button");if(exportButton)exportButton.onclick=()=>xl(t,rows)
 }const sort=(ci,dir,save=true)=>{const body=rows[0]?.parentNode;if(!body)return;const foot=all.filter(r=>r!==hd&&!r.querySelector("td"));[...rows].sort((a,b)=>factorySortValues(key(a.children[ci]||a),key(b.children[ci]||b),dir)).forEach(r=>body.appendChild(r));foot.forEach(r=>body.appendChild(r));headers.forEach((h,i)=>h.dataset.d=i===ci?(dir===-1?"-1":"1"):"");if(save){pref.sort={ci,dir};try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}}};headers.forEach((h,i)=>{if(h.colSpan>1||!h.textContent.trim())return;h.style.cursor="pointer";h.title="اضغط للترتيب";h.onclick=()=>sort(i,h.dataset.d==="1"?-1:1)});const dateCol=headers.findIndex(h=>/التاريخ|الوقت|date/i.test(h.textContent));
 if(pref.sort&&pref.sort.ci<headers.length)sort(pref.sort.ci,pref.sort.dir,false);
 else if(dateCol>=0)sort(dateCol,-1,false);let visible=Array.isArray(pref.columns)?pref.columns:headers.map((_,i)=>i),apply=()=>[...t.querySelectorAll("tr")].forEach(r=>[...r.children].forEach((c,i)=>{if(c.colSpan<=1)c.hidden=!visible.includes(i)}));apply();const chooser=document.createElement("details");chooser.className="factory-column-chooser";chooser.innerHTML='<summary>'+(LANGEN?'Choose visible columns and save':'اختيار الأعمدة الظاهرة وحفظها')+'</summary><div class="factory-column-options">'+headers.map((h,i)=>'<label><input type="checkbox" data-col="'+i+'" '+(visible.includes(i)?"checked":"")+'> '+factoryEsc(h.textContent.trim()||(LANGEN?("Column "+(i+1)):("عمود "+(i+1))))+'</label>').join("")+'</div><button type="button" class="g factory-column-reset" data-columns-reset>'+(LANGEN?'Restore default columns':'استعادة الأعمدة الافتراضية')+'</button>';chooser.querySelector("[data-columns-reset]").onclick=()=>{visible=headers.map((_,i)=>i);delete pref.columns;try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}chooser.querySelectorAll("input[data-col]").forEach(box=>box.checked=true);apply()};chooser.onchange=e=>{const b=e.target;if(!(b instanceof HTMLInputElement)||!b.dataset.col)return;const i=+b.dataset.col;if(b.checked&&!visible.includes(i))visible.push(i);else if(!b.checked){const x=visible.indexOf(i);if(x>=0)visible.splice(x,1)}if(!visible.length){b.checked=true;visible.push(i)}pref.columns=[...visible];try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch(_){}apply()};t.parentNode.insertBefore(chooser,t.nextSibling);if(!t.closest(".factory-table-scroll")){const w=document.createElement("div");w.className="factory-table-scroll";t.parentNode.insertBefore(w,t);w.appendChild(t)}});factoryEnhanceCombos(root);if(root.querySelector("#assistant-partner-kind")&&typeof fillAssistantPartners==="function")fillAssistantPartners();root.querySelectorAll(".summary-details").forEach((d,i)=>{
  // Key on the card's own heading, not its position. Position shifts whenever a
  // zero-balance card is hidden, which reopened the wrong card after a reload.
  const cardEl=d.closest(".sc"),heading=(cardEl?.querySelector(".sh b")?.textContent||"").trim(),
   title=heading||(d.querySelector("summary")?.textContent||"details").trim(),
   k="factory-summary-open:"+((CUR&&CUR.sid)||tab)+":"+title;
  d.dataset.factoryDetailKey=k;
  try{d.open=localStorage.getItem(k)==="1"}catch(_){}
 });root.querySelectorAll("[data-factory-global-search]").forEach(factorySearchApply);}
enh=factoryEnh;

document.addEventListener("toggle",e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.classList.contains("summary-details")&&d.dataset.factoryDetailKey){try{localStorage.setItem(d.dataset.factoryDetailKey,d.open?"1":"0")}catch(_){}}},true);
function factorySyncPage(){const btn=document.getElementById("net"),old=document.getElementById("factory-sync-popover");if(old)old.remove();let queued=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k==="ms-factory-db-queue-v1"||k?.startsWith("ms-factory-db-queue-v1:")){const q=JSON.parse(localStorage.getItem(k)||"[]");if(Array.isArray(q))queued+=q.length}}}catch(_){}const offline=!navigator.onLine||window.__factoryOfflineMode===true,ready=window.__factoryDatabaseFirstReady===true,message=window.__factoryDatabaseFirstFailed?"تعذر الاتصال بقاعدة البيانات":offline?"غير متصل بالإنترنت":queued?"توجد عمليات في انتظار المزامنة":ready?"متصل — الحفظ المباشر يعمل":"جارٍ التحقق من الاتصال",pop=document.createElement("div");pop.id="factory-sync-popover";pop.setAttribute("role","status");pop.innerHTML='<b>'+((offline||window.__factoryDatabaseFirstFailed)?"🔴 ":queued?"🟡 ":"🟢 ")+message+'</b>'+(queued?'<div>عمليات معلقة: '+queued+'</div>':"");pop.style.cssText="position:fixed;z-index:100400;top:58px;right:12px;max-width:min(340px,calc(100vw - 24px));padding:12px 16px;border:1px solid #94a3b8;border-radius:10px;background:var(--card,#fff);color:var(--tx,#17212b);box-shadow:0 8px 26px #0003;line-height:1.7";document.body.appendChild(pop);let timer;const hide=()=>{pop.remove();document.removeEventListener("pointerdown",outside,true);clearTimeout(timer)},outside=e=>{if(!pop.contains(e.target)&&e.target!==btn)hide()};document.addEventListener("pointerdown",outside,true);timer=setTimeout(hide,10000);}
syncPage=factorySyncPage;

function supplierShownBalance(p,supplierView){return supplierView?-pbal(p.id):pbal(p.id)}
/** Rows carry database ids here, so the lifecycle module can use them directly. */
async function partyToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.setActive("contact",Number(id),!!active);
}
async function partyRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("contact",Number(id));
}
/* The warehouse tree lives in a page tab, and render() only repaints screen
   tabs, so the tree is redrawn in place after the state refresh. */
function repaintWarehouseTree(){
 const box=((CUR&&CUR.el)||document).querySelector(".warehouse-tree");
 if(!box)return;
 box.innerHTML=warehouseTreeHtml(null,0);
}
async function warehouseToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 if(await api.setActive("warehouse",Number(id),!!active)!==false)repaintWarehouseTree();
}
async function warehouseRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("warehouse",Number(id));
}
async function accountToggleActive(id,active){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.setActive("account",Number(id),!!active);
}
async function accountRemove(id){
 const api=window.__factoryLifecycle;if(!api){toast("خدمة التحديث غير جاهزة");return;}
 await api.remove("account",Number(id));
}
function factoryVParty(c){
 const k=c?"cust":"supp";
 return ph(c?"العملاء":"الموردون",'<button class="new" onclick="pForm('+Number(c)+')">+ '+(c?"عميل":"مورد")+' جديد</button>')+
 fbar(k,[["q","text","الاسم / الموبايل / المحافظة / المدينة"]])+unlinkedPartyReview()+
 '<table class="l"><tr><th>الاسم</th><th>الموبايل</th><th>المحافظة</th><th>المدينة</th><th>العنوان</th><th>الصفة</th><th>التعامل</th><th>الرصيد</th></tr>'+
 U(S.partners.filter(p=>(c?p.c:p.s)).sort((a,b)=>supplierShownBalance(b,!c)-supplierShownBalance(a,!c)||a.name.localeCompare(b.name,"ar")),p=>'<tr><td>'+lk(factoryEsc(p.name),'partyView('+p.id+')')+'</td><td>'+factoryEsc(partyPhone(p))+'</td><td>'+factoryEsc(p.gov||"")+'</td><td>'+factoryEsc(p.city||"")+'</td><td>'+factoryEsc(p.adr||"")+'</td><td>'+(p.c&&p.s?"عميل ومورد":c?"عميل":"مورد")+'</td><td>'+(p.type==="w"?"جملة":"قطاعي")+'</td><td>'+lk(btxt(supplierShownBalance(p,!c)),'drillPartner('+p.id+')')+'</td></tr>')+
 '</table>';
}
vParty=factoryVParty;

/* Period filter panels start closed: on a phone the dates are the bulk of the
   screen, and most visits only read the statement. Opening is the user's
   action, so the state is remembered for this screen only, not across reloads. */
const FACTORY_STATEMENT_FILTERS={};
function factoryStatementFiltersOpen(key){return !!FACTORY_STATEMENT_FILTERS[key];}
function factorySetStatementFiltersOpen(key,open){
 FACTORY_STATEMENT_FILTERS[key]=!!open;
}
function togglePartnerStatementFilters(btn){
 const panel=document.querySelector("[data-partner-period-fields]");
 if(!panel)return;
 const open=panel.hidden;
 panel.hidden=!open;
 factorySetStatementFiltersOpen("partner",open);
 btn?.setAttribute("aria-expanded",String(open));
 if(btn)btn.textContent=open?"⌃ إخفاء الفترة":"⌄ تحديد الفترة";
 btn?.closest(".factory-partner-statement-filters")?.classList.toggle("is-open",open);
}
function factoryPartnerStatementKey(id){return "factory-partner-statement-period:"+String(id);}
function factoryPartnerStatementSaved(id){try{return JSON.parse(sessionStorage.getItem(factoryPartnerStatementKey(id))||"{}")||{};}catch(_){return {};}}
function rememberPartnerStatementPeriod(id){const from=$("#partner-statement-from")?.value||"",to=$("#partner-statement-to")?.value||"";if(!partnerStatementValidPeriod(from,to)){toast("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية، وتأكد من صحة التاريخين");return false;}try{sessionStorage.setItem(factoryPartnerStatementKey(id),JSON.stringify({from,to}));}catch(_){}return true;}
function applyPartnerStatementPeriod(id){if(!rememberPartnerStatementPeriod(id))return;const saved=factoryPartnerStatementSaved(id);factorySetStatementFiltersOpen("partner",true);factoryDrillPartner(id,saved.from||"",saved.to||"");}
function clearPartnerStatementPeriod(id){try{sessionStorage.removeItem(factoryPartnerStatementKey(id));}catch(_){}factoryDrillPartner(id,"","");}
function factoryDrillPartner(id,from,to){
 const p=S.partners.find(x=>String(x.id)===String(id));if(!p)return;
 const saved=factoryPartnerStatementSaved(id);from=from===undefined?(saved.from||""):String(from||"");to=to===undefined?(saved.to||""):String(to||"");
 const statement=partnerStatementPeriod(partnerStatementRows(id),from,to,partnerStatementSign(id));
 const signLabel=value=>value<-.005?"مستحق للطرف":value>.005?"مستحق من الطرف":"";
 const body=statement.rows.map(row=>{
  const delta=row.statementDelta,movement=delta<-.005?'<span class="neg">-'+f(-delta)+'</span>':delta>.005?f(delta):"—";
  return '<tr><td>'+dfm(row.d||(row.ts?lday(new Date(row.ts)):""))+'</td><td>'+factoryEsc(row.type)+'</td><td>'+factoryEsc(row.ref)+'</td><td>'+factoryEsc(row.detail)+'</td><td>'+movement+'</td><td style="'+(row.runningBalance<-.005?"color:#c0392b;":"")+'">'+f(row.runningBalance)+'</td><td>'+rb(row)+'</td></tr>';
 }).join("");
 const periodText=from||to?"الفترة المحددة: "+(from?dfm(from):"البداية")+" إلى "+(to?dfm(to):"آخر حركة"):"كامل الفترة";
 const header='<div class="ph"><h3>كشف حساب '+factoryEsc(pn(id))+'</h3><div class="row"><button type="button" class="g" onclick="stPrint('+Number(id)+','+jsArg(from)+','+jsArg(to)+')">🖨️ طباعة / PDF</button><button type="button" class="g" onclick="stShare('+Number(id)+','+jsArg(from)+','+jsArg(to)+')">مشاركة PDF</button>'+bk+'</div></div>';
 // Collapsed by default: the period is already stated, and the date fields
 // only take screen space on a phone until the user asks for them.
 const filtersOpen=factoryStatementFiltersOpen('partner');
 const filters='<section class="card factory-partner-statement-filters'+(filtersOpen?' is-open':'')+'">'+
  '<div class="factory-fin-period-heading"><span class="mu">'+factoryEsc(periodText)+'</span>'+
   '<button type="button" class="g" data-partner-period-toggle aria-expanded="'+filtersOpen+'" aria-controls="partner-statement-period-fields" onclick="togglePartnerStatementFilters(this)">'+(filtersOpen?"⌃ إخفاء الفترة":"⌄ تحديد الفترة")+'</button></div>'+
  '<div id="partner-statement-period-fields" class="factory-fin-filters" data-partner-period-fields '+(filtersOpen?'':'hidden')+'><label>من تاريخ<input id="partner-statement-from" type="date" value="'+factoryEsc(from)+'" max="'+factoryEsc(to)+'"></label><label>إلى تاريخ<input id="partner-statement-to" type="date" value="'+factoryEsc(to)+'" min="'+factoryEsc(from)+'"></label><button type="button" onclick="applyPartnerStatementPeriod('+Number(id)+')">تطبيق الفترة</button><button type="button" class="g" onclick="clearPartnerStatementPeriod('+Number(id)+')">مسح الفترة</button></div></section>';
 const summary='<section class="card factory-partner-statement-summary"><div><span>عدد الحركات</span><b>'+statement.rows.length+'</b></div><div><span>رصيد بداية الفترة</span><b class="'+(statement.opening<-.005?"neg":"")+'">'+f(statement.opening)+' ج.م</b><small>'+signLabel(statement.opening)+'</small></div><div><span>إجمالي المستحق من الطرف</span><b>'+f(statement.dueFromParty)+' ج.م</b></div><div><span>إجمالي المستحق للطرف</span><b>'+f(statement.dueToParty)+' ج.م</b></div><div><span>صافي حركة الفترة</span><b>'+f(statement.movementTotal)+' ج.م</b></div><div><span>الرصيد الختامي</span><b class="'+(statement.closing<-.005?"neg":"")+'">'+f(statement.closing)+' ج.م</b><small>'+signLabel(statement.closing)+'</small></div></section>';
 // The opening balance is the starting point of the balance column, so it is
 // shown under the movements. It stays inside tbody: the table tools move
 // footer rows back into tbody when sorting, which would empty a tfoot.
 const openingRow='<tr class="factory-statement-opening"><th colspan="5">رصيد بداية الفترة</th><th colspan="2">'+f(statement.opening)+'</th></tr>';
 const closingRow='<tr><th colspan="5">الرصيد الختامي</th><th colspan="2">'+f(statement.closing)+'</th></tr>';
 const table='<div class="factory-table-scroll"><table class="l"><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>رقم المستند</th><th>البيان</th><th>قيمة الحركة</th><th>الرصيد الجاري</th><th>الإجراءات</th></tr></thead><tbody>'+(body||'<tr><td colspan="7" class="mu">لا توجد حركات في الفترة المحددة</td></tr>')+openingRow+closingRow+'</tbody></table></div>';
 sh(header+filters+summary+table);
}
drillPartner=factoryDrillPartner;

/* Account hierarchy */
function accountChildren(id){return S.accts.filter(a=>String(a.parentId||"")===String(id));}
function accountDescendants(id){const out=[];const walk=pid=>accountChildren(pid).forEach(a=>{if(out.some(x=>x.id==a.id))return;out.push(a);walk(a.id)});walk(id);return out;}
function accountTreeBalance(a,seen){seen=seen||new Set();if(seen.has(String(a.id)))return 0;seen.add(String(a.id));return bal(a.id,"",S.per.to)+accountChildren(a.id).reduce((s,ch)=>s+accountTreeBalance(ch,seen),0);}
function accountRow(a,level){const kids=accountChildren(a.id),stored=localStorage.getItem("factory-account-collapsed:"+a.id),closed=stored===null||stored==="1";return '<tr><td class="factory-account-name-cell" style="padding-inline-start:'+(12+level*22)+'px">'+(kids.length?'<button class="g account-tree-toggle" onclick="toggleAccountTree('+jsArg(String(a.id))+')">'+(closed?"▸":"▾")+'</button> ':"")+'<span class="factory-account-code">'+factoryEsc(a.code)+'</span><span>'+factoryEsc(accountLabel(a))+'</span></td><td>'+factoryEsc(cur_(a))+'</td><td>'+lk(cf(a,accountTreeBalance(a)),'drillAcct('+a.id+')')+'</td><td>'+(can("edit")?'<button class="g" onclick="editAcc('+jsArg(String(a.id))+')">تعديل</button>':"")+'</td></tr>'+(closed?"":kids.map(x=>accountRow(x,level+1)).join("")); }
function toggleAccountTree(id){const k="factory-account-collapsed:"+id,current=localStorage.getItem(k);localStorage.setItem(k,current===null||current==="1"?"0":"1");render()}
function factoryVCoa(){const k="coa",types=Object.keys(TT).filter(t=>!fv(k,"t")||fv(k,"t")===t),currency=fv(k,"cur");return ph(N.coa,'<button class="new" onclick="accForm()">+ حساب جديد</button>')+fbar(k,[["q","text","اسم أو كود الحساب"],["t","sel","النوع",[["","الكل"],...Object.keys(TT).map(x=>[x,TT[x]])]],["cur","sel","العملة",["",...S.curs]]])+types.map(t=>{const roots=S.accts.filter(a=>a.t===t&&!a.parentId&&(!currency||cur_(a)===currency));return roots.length?'<h4>'+TT[t]+'</h4><table class="l"><tr><th>اسم الحساب</th><th>العملة</th><th>الرصيد الإجمالي</th><th>إجراءات</th></tr>'+roots.map(a=>accountRow(a,0)).join("")+'</table>':""}).join("");}
vCoa=factoryVCoa;

function accountParentOptions(current){return S.accts.filter(a=>String(a.id)!==String(current)&&!accountDescendants(current).some(x=>String(x.id)===String(a.id))).map(a=>'<option value="'+factoryEsc(a.id)+'">'+factoryEsc(a.name)+'</option>').join("");}
function factoryAccForm(){sh('<h3>حساب جديد في شجرة الحسابات</h3><input id="bn" placeholder="اسم الحساب"><input id="bc" dir="ltr" placeholder="الكود"><select id="bt">'+Object.keys(TT).map(t=>'<option value="'+t+'">'+TT[t]+'</option>').join("")+'</select><label>الحساب الرئيسي (اختياري)</label><select id="bp"><option value="">حساب رئيسي</option>'+accountParentOptions(0)+'</select><label>العملة</label>'+curSel("bcu")+'<label><input type="checkbox" id="bk"> حساب نقدية / بنك</label><div class="row"><button onclick="saveAcc(0)">حفظ</button>'+bk+'</div>');}
accForm=factoryAccForm;

function factorySaveAcc(c){const n=$("#bn").value.trim(),type=c?"A":$("#bt").value,parent=$("#bp")?.value||null,cur=$("#bcu").value||"EGP";if(!n){toast("اكتب اسم الحساب");return}if(S.accts.some(a=>a.name===n)){toast("يوجد حساب بنفس الاسم");return}const p=parent?ac_(parent):null;if(parent&&(!p?.id||p.t!==type||cur_(p)!==cur)){toast("الحساب الفرعي لازم يكون من نفس نوع وعملة الحساب الرئيسي");return}if(!guard())return;const a=mk(uid(),c?"1"+String(S.accts.length+100):($("#bc").value||"9"+S.accts.length),n,type,"",c||$("#bk").checked?1:0);a.cur=cur;a.parentId=parent;S.accts.push(a);sv();toast("تم حفظ الحساب");cl();}
saveAcc=factorySaveAcc;

function factoryEditAcc(id){if(!can("edit"))return;const a=ac_(id);if(!a.id)return;sh('<h3>تعديل الحساب</h3><input id="an2" value="'+factoryEsc(a.name)+'" placeholder="اسم الحساب"><label>الحساب الرئيسي</label><select id="ap2"><option value="">حساب رئيسي</option>'+accountParentOptions(id)+'</select><div class="row"><button onclick="saveAccName('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#ap2").value=a.parentId||"";}
editAcc=factoryEditAcc;

async function factorySaveAccName(id){if(!can("edit"))return;const a=ac_(id),n=$("#an2").value.trim(),parent=$("#ap2").value||null;if(!a.id||!n)return;if(S.accts.some(x=>String(x.id)!==String(id)&&x.name===n)){toast("يوجد حساب بنفس الاسم");return}if(parent){const p=ac_(parent);if(!p.id||p.t!==a.t||cur_(p)!==cur_(a)||accountDescendants(id).some(x=>String(x.id)===String(parent))){toast("الحساب الرئيسي غير صالح أو يسبب دورة");return}}if(!guard())return;const previous={name:a.name,parentId:a.parentId};a.name=n;a.parentId=parent;const saved=await sv();if(!saved){a.name=previous.name;a.parentId=previous.parentId;toast("لم يتم حفظ تعديل الحساب؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة");return}toast("تم تعديل الحساب");cl();}
saveAccName=factorySaveAccName;

function whChildren(id){return S.wh.filter(w=>String(w.parentId||"")===String(id||""));}
function whDescendants(id){const out=[];const walk=pid=>whChildren(pid).forEach(w=>{if(out.some(x=>x.id==w.id))return;out.push(w);walk(w.id)});walk(id);return out;}
function whPath(id,seen){const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return"";seen=seen||new Set();if(seen.has(String(id)))return w.name||"";seen.add(String(id));return w.parentId?whPath(w.parentId,seen)+" / "+(w.name||""):(w.name||"");}
function warehouseTreeHtml(parent,level){return S.wh.filter(w=>String(w.parentId||"")===String(parent||"")).map(w=>{const off=w.active===false,label=factoryEsc(w.name||"")+(off?' <span class="factory-partner-status inactive">موقوف</span>':""),act=can("edit")?(off?'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',true)">تفعيل</button>':'<button class="g" onclick="warehouseToggleActive('+jsArg(String(w.id))+',false)">إيقاف</button>'):"";return '<div class="warehouse-tree-row" style="padding-right:'+(level*22)+'px" data-warehouse-id="'+factoryEsc(w.id)+'" data-warehouse-level="'+level+'">📁 '+label+' <button class="g" onclick="editWh('+jsArg(String(w.id))+')">تعديل</button>'+act+'</div>'+warehouseTreeHtml(w.id,level+1);}).join("");}
function warehouseParentOptions(current){return S.wh.filter(w=>String(w.id)!==String(current)&&!whDescendants(current).some(x=>String(x.id)===String(w.id))).map(w=>'<option value="'+factoryEsc(w.id)+'">'+factoryEsc(whPath(w.id))+'</option>').join("");}
function factoryWForm(){sh('<h3>المخازن ومواقع التخزين</h3><p class="mu">يمكن إنشاء مخازن فرعية داخل مخازن فرعية بمستويات متعددة.</p><div class="warehouse-tree">'+warehouseTreeHtml(null,0)+'</div><hr><label>اسم المخزن / الموقع الجديد</label><input id="wn" placeholder="مثال: منتجات منتهية الصلاحية"><label>يتبع المخزن</label><select id="wnparent"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(0)+'</select><div class="row"><button onclick="addWh()">إضافة</button>'+bk+'</div>');}
wForm=factoryWForm;

function factoryEditWh(id){if(!can("edit"))return;const w=S.wh.find(x=>String(x.id)===String(id));if(!w)return;sh('<h3>تعديل موقع التخزين</h3><input id="wn2" value="'+factoryEsc(w.name)+'"><label>يتبع المخزن</label><select id="wnparent2"><option value="">مخزن رئيسي</option>'+warehouseParentOptions(id)+'</select><div class="row"><button onclick="saveWh('+jsArg(String(id))+')">حفظ</button>'+bk+'</div>');$("#wnparent2").value=w.parentId||"";}
editWh=factoryEditWh;

async function factorySaveWh(id){if(!can("edit"))return;const w=S.wh.find(x=>String(x.id)===String(id)),n=$("#wn2").value.trim(),parent=$("#wnparent2").value||null;if(!w||!n)return;if(S.wh.some(x=>String(x.id)!==String(id)&&x.name===n&&String(x.parentId||"")===String(parent||""))){toast("يوجد موقع بنفس الاسم تحت نفس المخزن");return}if(parent&&(String(parent)===String(id)||whDescendants(id).some(x=>String(x.id)===String(parent)))){toast("لا يمكن نقل المخزن إلى نفسه أو إلى أحد فروعه");return}if(!guard())return;const previous={name:w.name,parentId:w.parentId};w.name=n;w.parentId=parent;const saved=await sv();if(!saved){w.name=previous.name;w.parentId=previous.parentId;toast("لم يتم حفظ تعديل المخزن؛ تم الاحتفاظ بالبيانات الأصلية ويمكنك إعادة المحاولة");return}toast("تم تعديل موقع التخزين");cl();}
saveWh=factorySaveWh;

function factoryAddWh(){const n=$("#wn").value.trim(),parent=$("#wnparent")?.value||null;if(!n)return;if(S.wh.some(w=>w.name===n&&String(w.parentId||"")===String(parent||""))){toast("المخزن موجود بالفعل تحت نفس المستوى");return}if(!guard())return;S.wh.push({id:uid(),name:n,parentId:parent});sv();cl();}
addWh=factoryAddWh;

function fillProductionMaterialItems(){const w=Number($("#materialWarehouse")?.value),select=$("#materialItem");if(!select)return;const allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);const items=S.items.filter(i=>allowed.has(String(i.wh)));select.innerHTML='<option value="">— اختر المادة —</option>'+items.map(i=>'<option value="'+i.id+'">'+factoryEsc(i.name)+' — '+factoryEsc(whPath(i.wh))+' ('+factoryEsc(i.unit)+')</option>').join("");if(!items.length)select.innerHTML='<option value="">لا توجد أصناف في هذا المخزن أو فروعه</option>';}
function addProductionMaterial(){const w=Number($("#materialWarehouse")?.value),iid=Number($("#materialItem")?.value),qty=Number($("#materialQty")?.value);if(!w||!iid||!Number.isFinite(qty)||qty<=0){toast("اختر المخزن والصنف واكتب كمية صحيحة");return}const item=it_(iid),allowed=new Set([String(w),...whDescendants(w).map(x=>String(x.id))]);if(!item||!allowed.has(String(item.wh))){toast("الصنف لا يتبع المخزن المحدد أو أحد فروعه");return}PS.mats.push({iid,qty,wh:Number(item.wh)||w});$("#materialQty").value="";drawP();}
function factoryDrawP(){const cs=PS.cs.length?PS.cs:[""],zs=PS.zs.length?PS.zs:[""];$("#pg").innerHTML='<table><tr><th>اللون \\ المقاس</th>'+U(zs,z=>'<th>'+factoryEsc(z||"الكمية")+'</th>')+'</tr>'+U(cs,c=>'<tr><th>'+factoryEsc(c||"—")+'</th>'+U(zs,z=>'<td><input type="number" data-k="'+factoryEsc(vk(c,z))+'" value="'+(PS.grid[vk(c,z)]||"")+'" placeholder="0" style="margin:0;width:70px" onchange="setG(this)"></td>')+'</tr>')+'</table><b>إجمالي القطع: <span id="gt">'+subsOf().reduce((a,s)=>a+s.qty,0)+'</span></b>';$("#pl").innerHTML='<div class="card"><b>المواد الخام والمستلزمات</b>'+U(PS.mats,(m,i)=>'<div class="row sp"><span>'+factoryEsc(whPath(m.wh||it_(m.iid).wh))+' · '+factoryEsc(it_(m.iid).name)+': '+qf(m.qty)+' '+factoryEsc(it_(m.iid).unit)+' ≈ '+f(avAt(it_(m.iid),m.wh||it_(m.iid).wh)*m.qty)+'</span><button class="d" onclick="PS.mats.splice('+i+',1);drawP()">✕</button></div>')+'<br><b>تكاليف غير مخزونة</b>'+U(PS.x,(x,i)=>'<div class="row sp"><span>'+factoryEsc(an(x.a))+' — '+factoryEsc(x.note||"")+': '+f(x.amt)+'</span><button class="d" onclick="PS.x.splice('+i+',1);drawP()">✕</button></div>')+'<br><b>الإجمالي التقديري: '+f(PS.mats.reduce((a,m)=>a+avAt(it_(m.iid),m.wh||it_(m.iid).wh)*m.qty,0)+PS.x.reduce((a,x)=>a+x.amt,0))+'</b></div>';}



drawP=factoryDrawP;

/* Reversal is append-only: original ledger and stock movements remain, and compensating rows are posted. */
function factoryDelRef(src,id){
 if(!can("del"))return;
 if(!["doc","vch","po","je","wo"].includes(src)){toast("لا يمكن حذف هذا النوع من السجلات من هنا");return}
 const row=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[src]?.find(x=>String(x.id)===String(id));
 if(!row)return;
 if(row.manager_read_only){toast("السجلات المستوردة من Manager.io محفوظة ولا يمكن تعديلها أو عكسها");return}
 const cp=cloudProfile(),perm=({doc:"invoices",po:"production",vch:"invoices",je:"settings",wo:"inventory"})[src];
 if(cp&&!cp.is_admin&&(cp.permissions?.inventory!==true||cp.permissions?.[perm]!==true)){toast("التراجع يتطلب صلاحية المخزون وصلاحية القسم المرتبط بالحركة");return}
 const html='<h3>تراجع آمن عن الحركة</h3><div class="card"><b>'+factoryEsc(row.no||row.ref||"الحركة")+'</b><p>سيتم إنشاء قيود عكسية للمحاسبة والمخزون مع الاحتفاظ بالحركة الأصلية وسجلها التدقيقي. لن يتم مسح القيود التاريخية.</p></div><div class="row"><button class="rd" onclick="undoRef('+jsArg(src)+','+jsArg(String(id))+')">تأكيد التراجع الآمن</button>'+bk+'</div>';
 sh(html);
}
delRef=factoryDelRef;

async function undoRef(src,id){
 const lockKey="undo:"+String(src)+":"+String(id);if(!lockFactorySave(lockKey))return;
 try{
  if(!can("del"))return;
  const collections={doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo},list=collections[src],row=list?.find(x=>String(x.id)===String(id));
  if(!row||row.manager_read_only){toast("الحركة غير موجودة أو محمية كسجل تاريخي");return}
  const cp=cloudProfile(),perm=({doc:"invoices",po:"production",vch:"invoices",je:"settings",wo:"inventory"})[src];
  if(cp&&!cp.is_admin&&(cp.permissions?.inventory!==true||cp.permissions?.[perm]!==true)){toast("لا تملك صلاحية التراجع عن هذه الحركة");return}
  if(S.L.some(x=>x.src==="undo"&&x.undoOf&&x.undoOf.src===src&&String(x.undoOf.id)===String(id))){toast("تم التراجع عن هذه الحركة بالفعل");return}
  if(src==="doc"&&S.vch.some(v=>!v.manager_read_only&&Number(v.alloc?.[row.id]||0)>.005)){toast("لا يمكن عكس الفاتورة قبل عكس سندات القبض أو الدفع المرتبطة بها");return}
  if(src==="po"&&(S.docs.some(d=>d.t==="pur"&&String(d.dest)===String(id))||S.wo.some(w=>String(w.po)===String(id)))){toast("لا يمكن عكس أمر الإنتاج قبل عكس فواتير الشراء والهالك المرتبط به");return}
  const oldLedger=S.L.filter(x=>String(x.rid)===String(id)&&x.src===src),oldMoves=S.mv.filter(x=>String(x.rid)===String(id)&&x.src===src),now=Date.now(),undoId=uid(),ref="UNDO-"+pad(undoId%10000),ledgerBefore=new Set(S.L),movesBefore=new Set(S.mv),rowIndex=list.indexOf(row);
  if(oldMoves.some(m=>!it_(m.iid))){toast("تعذر عكس المخزون لأن أحد الأصناف المرتبطة غير موجود");return}
  oldLedger.forEach(l=>S.L.push({...l,ts:now,ref,desc:"عكس آمن للحركة "+(l.ref||row.no||""),dr:l.cr||0,cr:l.dr||0,src:"undo",rid:undoId,undoOf:{src,id:String(id)}}));
  oldMoves.forEach(m=>{const i=it_(m.iid);i.st=i.st||{};i.st[m.v]=(Number(i.st[m.v])||0)-Number(m.q||0);i.val=(Number(i.val)||0)-Number(m.val||0);S.mv.push({...m,ts:now,ref,q:-Number(m.q||0),val:-Number(m.val||0),src:"undo",rid:undoId,undoOf:{src,id:String(id)}})});
  const po=src==="wo"&&row.po?S.po.find(x=>String(x.id)===String(row.po)):null;if(po)po.wc=Math.max(0,(Number(po.wc)||0)-(Number(row.c)||0));
  const idx=list.indexOf(row);if(idx>=0)list.splice(idx,1);
  const addedLedger=S.L.filter(x=>!ledgerBefore.has(x)),addedMoves=S.mv.filter(x=>!movesBefore.has(x));
  const saved=await persistFactoryMutation(()=>{
   rollbackFactoryRows(addedLedger,addedMoves);
   if(!list.includes(row))list.splice(Math.min(rowIndex,list.length),0,row);
   if(po)po.wc=(Number(po.wc)||0)+(Number(row.c)||0);
  });
  if(!saved){toast("تعذر حفظ التراجع؛ تمت إعادة الحركة وأثرها دون فقد التعديلات الأخرى");return}
  toast("تم إنشاء حركة عكسية "+ref+" والاحتفاظ بالحركة الأصلية في سجل التدقيق");cl();
 }finally{unlockFactorySave(lockKey)}
}



/* Searchable name-only dropdowns for partner, item and warehouse selectors. */
function factoryEnhanceNameSelects(root){
 const ids=["pt","vp","wi","it","materialItem","materialWarehouse","a0","pwh","ty","ww","rw"];
 root.querySelectorAll("select").forEach(sel=>{
  if(!ids.includes(sel.id)||sel.multiple||sel.dataset.factorySearchReady==="1")return;
  // This enhancer owns the field once it runs, so the generic combo wrapper must
  // not add a second box for the same select.
  if(sel.dataset.factoryCombo==="1")return;
  sel.dataset.factorySearchReady="1";
  const wrapper=document.createElement("div");wrapper.className="factory-search-select";
  const input=document.createElement("input");input.type="search";input.autocomplete="off";input.spellcheck=false;
  input.placeholder=({pt:"ابحث باسم العميل أو المورد",vp:"ابحث باسم الطرف",wi:"ابحث باسم الصنف",it:"ابحث باسم الصنف",materialItem:"ابحث باسم المادة",materialWarehouse:"ابحث باسم المخزن",a0:"ابحث باسم المخزن",pwh:"ابحث باسم المخزن",ty:"ابحث باسم المخزن",ww:"ابحث باسم المخزن",rw:"ابحث باسم المخزن"})[sel.id]||"اكتب الاسم للاختيار";
  const list=document.createElement("div");list.className="factory-search-options";list.hidden=true;list.setAttribute("role","listbox");
  const selected=()=>sel.options[sel.selectedIndex]?.textContent?.trim()||"";
  const draw=filter=>{const q=String(filter||"").trim().toLocaleLowerCase("ar");list.replaceChildren();[...sel.options].filter(o=>!q||o.textContent.toLocaleLowerCase("ar").includes(q)).slice(0,80).forEach(o=>{const b=document.createElement("button");b.type="button";b.textContent=o.textContent.trim();b.setAttribute("role","option");b.addEventListener("pointerdown",e=>e.preventDefault());b.addEventListener("click",()=>{sel.value=o.value;input.value=o.textContent.trim();list.hidden=true;sel.dispatchEvent(new Event("change",{bubbles:true}))});list.appendChild(b)});if(!list.childElementCount){const empty=document.createElement("div");empty.className="factory-search-empty";empty.textContent="لا توجد أسماء مطابقة";list.appendChild(empty)}};
  input.value=selected();input.dataset.lastValue=sel.value;input.addEventListener("focus",()=>{if(input.dataset.lastValue!==sel.value){input.value=selected();input.dataset.lastValue=sel.value}draw(input.value);list.hidden=false});input.addEventListener("input",()=>{draw(input.value);list.hidden=false});input.addEventListener("keydown",e=>{if(e.key==="Escape"){list.hidden=true;input.blur()}if(e.key==="Enter"){const first=list.querySelector("button");if(first){e.preventDefault();first.click()}}});
  sel.addEventListener("change",()=>{input.value=selected();input.dataset.lastValue=sel.value});sel.insertAdjacentElement("beforebegin",wrapper);wrapper.append(input,list);wrapper.append(sel);sel.style.display="none";
 });
}
document.addEventListener("pointerdown",e=>{if(!e.target.closest(".factory-search-select"))document.querySelectorAll(".factory-search-options:not([hidden])").forEach(x=>x.hidden=true)});

/* Native <input type=date> always renders in the BROWSER's locale, and neither
   CSS nor the lang attribute can change that: an en-US browser shows mm/dd/yyyy
   no matter what the page asks for. So the input keeps its ISO value (and the
   native picker) but its own digits are hidden, and a formatted label is drawn
   on top. Everything that reads .value still sees YYYY-MM-DD. */
// Native date inputs are kept untouched so the browser renders one unambiguous date value.
const factorySelectObserver=new MutationObserver(records=>{if(records.some(r=>r.addedNodes.length))factoryEnhanceNameSelects(document)});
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
      ? '<div class="factory-table-scroll factory-doc-lines"><table class="l"><thead><tr><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th>البيان</th><th class="factory-col-actions"><span class="sr-only">حذف</span></th></tr></thead><tbody>'+
        U(D.lines,(l,i)=>'<tr><td>'+factoryEsc(l.name)+(l.v!=="-"?" ("+factoryEsc(l.v)+")":"")+'</td><td>'+factoryEsc(l.unit||"")+'</td><td><input type="number" value="'+(l.qty||"")+'" placeholder="0" '+(l.max?'max="'+l.max+'"':"")+' style="width:80px;margin:0" onchange="D.lines['+i+'].qty=+this.value||0;drawL()"></td><td><input type="number" min="0" step="0.01" value="'+(Number(l.price)||0)+'" aria-label="سعر '+factoryEsc(l.name)+'" style="width:105px;margin:0" onchange="D.lines['+i+'].price=Math.max(0,+this.value||0);drawL()"></td><td>'+f(l.qty*l.price)+'</td><td>'+factoryEsc(l.note||"")+'</td><td><button class="d" title="حذف البند" aria-label="حذف البند" onclick="D.lines.splice('+i+',1);drawL()">✕</button></td></tr>')+
        '</tbody><tfoot><tr><th colspan="4">الإجمالي</th><th colspan="3">'+f(g)+'</th></tr>'+
        (dsc?'<tr><th colspan="4">'+(D.t==="sale"?"خصم مبيعات":"خصم مشتريات")+'</th><th colspan="3">-'+f(dsc)+'</th></tr><tr><th colspan="4">الصافي</th><th colspan="3">'+f(g-dsc)+'</th></tr>':"")+
        '</tfoot></table></div>'
      : '<p class="mu">أضف أصنافًا أو بنودًا</p>';
  };

  vBank = function(){
    const k="bank",q=fv(k,"q")||"",currency=fv(k,"cur")||"";
    const cash=S.accts.filter(a=>a.cash);const children=id=>{const out=[],seen=new Set([String(id)]);const walk=parent=>S.accts.filter(a=>String(a.parentId||"")===String(parent||"")).forEach(a=>{if(seen.has(String(a.id)))return;seen.add(String(a.id));if(a.cash)out.push(a);else walk(a.id)});walk(id);return out};
    const hasCashAncestor=a=>{let parent=a.parentId;const seen=new Set();while(parent!==null&&parent!==undefined&&parent!==""){const p=S.accts.find(x=>String(x.id)===String(parent));if(!p||seen.has(String(p.id)))break;if(p.cash)return true;seen.add(String(p.id));parent=p.parentId}return false};
    const matches=a=>ci(a.name,q)||ci(a.code,q)||children(a.id).some(matches);
    const total=(a,seen)=>{seen=seen||new Set();if(seen.has(String(a.id)))return 0;seen.add(String(a.id));return balc(a.id,"",S.per.to)+children(a.id).reduce((n,x)=>n+total(x,seen),0)};
    const totals={};cash.forEach(a=>{if(!children(a.id).length)totals[cur_(a)]=(totals[cur_(a)]||0)+balc(a.id,"",S.per.to)});
    const row=(a,level)=>{const kids=children(a.id),stored=localStorage.getItem("factory-account-collapsed:"+a.id),closed=stored===null||stored==="1";
      return '<tr><td style="padding-inline-start:'+(10+level*20)+'px">'+(kids.length?'<button class="g account-tree-toggle" title="إظهار أو إخفاء الحسابات الفرعية" aria-label="إظهار أو إخفاء الحسابات الفرعية" onclick="toggleAccountTree('+jsArg(String(a.id))+')">'+(closed?"▸":"▾")+'</button> ':"")+factoryEsc(accountLabel(a))+'</td><td>'+factoryEsc(cur_(a))+'</td><td>'+lk(cf(a,total(a)),'drillAcct('+a.id+',\'\',\''+S.per.to+'\')')+'</td><td>'+ (cur_(a)==="EGP"?"—":f(bal(a.id,"",S.per.to))+" ج.م")+'</td><td>'+(can("edit")?'<button class="g" title="تعديل الحساب" aria-label="تعديل الحساب" onclick="editAcc('+jsArg(String(a.id))+')">✎</button>':"")+'</td></tr>'+(closed?"":kids.filter(matches).map(x=>row(x,level+1)).join(""));
    };
    const roots=cash.filter(a=>!hasCashAncestor(a)&&(!currency||cur_(a)===currency)&&matches(a));
    return ph(N.bank,'<button class="new" onclick="bForm()">+ حساب نقدي / بنك جديد</button>')+
      fbar(k,[["q","text","اسم أو كود الحساب"],["cur","sel","العملة",["",...S.curs]]])+
      '<table class="l"><thead><tr><th>الحساب</th><th>العملة</th><th>الرصيد بعملة الحساب</th><th>'+(LANGEN?"EGP equivalent":"المعادل بالجنيه")+'</th><th>إجراءات</th></tr></thead><tbody>'+
      (roots.map(a=>row(a,0)).join("")||'<tr><td colspan="5" class="mu">لا توجد حسابات نقدية مطابقة</td></tr>')+
      '</tbody></table><div class="card"><b>إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)</b>'+
      U(Object.keys(totals),c=>'<div class="row sp"><span>'+factoryEsc(c)+'</span><b>'+f(totals[c])+' '+(c==="EGP"?"ج.م":factoryEsc(c))+'</b></div>')+'</div>';
  };

  vTl = function(){
    const key="timeline",query=fv(key,"q"),from=fv(key,"from"),to=fv(key,"to"),kind=fv(key,"kind"),entries=[];
    (S.docs||[]).forEach(d=>entries.push({ts:d.ts,source:"doc",id:d.id,type:TN[d.t]||"مستند",ref:d.no,party:pn(d.pid),user:d.userName||d.created_by||d.createdBy||"—",desc:[d.note,...(d.lines||[]).map(x=>x.name+" × "+x.qty)].filter(Boolean).join(" — ")}));
    (S.vch||[]).forEach(v=>entries.push({ts:v.ts,source:"vch",id:v.id,type:v.title||(v.dir==="in"?"سند قبض":"سند دفع"),ref:v.no,party:v.who||pn(v.pid),user:v.userName||v.created_by||v.createdBy||"—",desc:[v.title,v.who,v.desc].filter(Boolean).join(" — ")}));
    (S.po||[]).forEach(o=>entries.push({ts:o.ts,source:"po",id:o.id,type:"أمر إنتاج",ref:o.no,party:pnm(o),user:o.userName||o.created_by||o.createdBy||"—",desc:o.desc||""}));
    (S.je||[]).filter(j=>j.id).forEach(j=>entries.push({ts:j.ts,source:"je",id:j.id,type:"قيد يومية",ref:j.no,party:"",user:j.userName||j.created_by||j.createdBy||"—",desc:j.desc||""}));
    (S.wo||[]).forEach(w=>entries.push({ts:w.ts,source:"wo",id:w.id,type:"هالك مخزون",ref:w.ref,party:"",user:w.userName||w.created_by||w.createdBy||"—",desc:w.desc||""}));
    const undoGroups=new Map();
    (S.L||[]).filter(x=>x.src==="undo"&&x.undoOf).forEach(x=>{
      const id=String(x.rid);let entry=undoGroups.get(id);
      if(!entry){entry={ts:x.ts,source:"undo",id:x.rid,type:"تراجع آمن",ref:x.ref,party:"",user:x.userName||x.created_by||"—",desc:x.desc||"",originalSource:x.undoOf.src,originalId:x.undoOf.id};undoGroups.set(id,entry);}
    });
    entries.push(...undoGroups.values());
    const rows=entries.filter(x=>{const date=x.ts?lday(new Date(x.ts)):"";return !!x.ts&&(!from||date>=from)&&(!to||date<=to)&&(!kind||x.source===kind)&&(!query||[x.type,x.ref,x.party,x.user,x.desc].join(" ").toLocaleLowerCase("ar").includes(query.toLocaleLowerCase("ar")));}).sort((a,b)=>b.ts-a.ts);
    const html=U(rows,x=>{
      const posted=x.source==="undo"||x.source==="wo"?(S.mv||[]).some(m=>String(m.rid)===String(x.id)&&m.src===x.source):(S.L||[]).some(l=>String(l.rid)===String(x.id)&&l.src===(x.source==="doc"?"doc":x.source==="vch"?"vch":x.source==="je"?"je":"po"));
      // An imported Manager.io record is not "unposted work" — it is a
      // historical record kept on purpose. Labelling it "غير مرحّل" told the
      // accountant a finished transaction still needed posting.
      const sourceRow=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[x.source]?.find?.(r=>String(r.id)===String(x.id));
      const historical=!!sourceRow?.manager_read_only;
      const chipClass=x.source==="undo"||historical?"is-paid":posted?"is-paid":"is-unpaid";
      const chipLabel=x.source==="undo"?"تم إنشاء عكس آمن":historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّل";
      const view=x.source==="undo"?'<button type="button" class="g" title="عرض تفاصيل حركة التراجع" aria-label="عرض تفاصيل حركة التراجع" onclick="undoView('+jsArg(String(x.id))+')">◉</button>':'<button type="button" class="g" title="عرض تفاصيل الحركة" aria-label="عرض تفاصيل الحركة" onclick="openRef('+jsArg(x.source)+','+jsArg(String(x.id))+')">◉</button>';
      const edit=x.source!=="wo"&&x.source!=="undo"&&can("edit")?'<button type="button" class="g" title="تعديل الحركة" aria-label="تعديل الحركة" onclick="editRef('+jsArg(x.source)+','+jsArg(String(x.id))+')">✎</button>':'';
      const reverse=x.source!=="undo"&&can("del")?'<button type="button" class="d" title="تراجع آمن عن الحركة" aria-label="تراجع آمن عن الحركة" onclick="delRef('+jsArg(x.source)+','+jsArg(String(x.id))+')">↶</button>':'';
      return '<tr><td>'+factoryEsc(fts(x.ts))+'</td><td>'+factoryEsc(x.user||"—")+'</td><td>'+factoryEsc(x.type)+'</td><td>'+factoryEsc([x.ref,x.party,x.desc].filter(Boolean).join(" — "))+'</td><td><span class="factory-status-chip '+chipClass+'">'+chipLabel+'</span></td><td class="factory-row-actions">'+view+edit+reverse+'</td></tr>';
    });
    return ph(N.tl,'<button type="button" class="g" onclick="exportActiveTable()">تصدير السجل</button><button type="button" class="g" onclick="FL.timeline={};render()">× مسح الفلاتر</button>')+
      fbar(key,[["q","text","المستخدم أو الإجراء أو المرجع أو البيان"],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["kind","sel","نوع الحركة",[["","الكل"],["doc","الفواتير والمرتجعات"],["vch","السندات"],["po","أوامر الإنتاج"],["je","القيود"],["wo","الهالك"],["undo","التراجع الآمن"]]]])+
      '<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ والوقت</th><th>المستخدم</th><th>الإجراء</th><th>البيان</th><th>النتيجة</th><th>التفاصيل</th></tr></thead><tbody>'+(html||'<tr><td colspan="6" class="mu">لا توجد حركات مطابقة</td></tr>')+'</tbody></table></div>';
  };
})();

/* Uniform record counts and amount totals for every rendered data table. */
const factoryUpdateTableSummary = function(table){
  const meta=table&&table.__factorySummaryMeta;if(!meta)return;
  const visible=meta.rows.filter(row=>row.style.display!=="none"&&!row.hidden&&!row.classList?.contains("factory-statement-opening")&&row.querySelector("td")&&!row.querySelector("[colspan]")&&!/لا توجد حركات|لا توجد بيانات|لا توجد أصناف|لا توجد قيود|لا توجد مستندات|لا توجد سندات/.test(row.textContent||""));
  meta.count.textContent=(LANGEN?"Records: ":"عدد البيانات: ")+visible.length.toLocaleString("en-US");
  const kind=table.dataset.summaryKind||"",sums=[];
  const currencySuffix=/(ج\.?\s*م|EGP|USD|EUR|SAR|AED|GBP|دولار|ريال|جنيه(?:\s*مصري)?)/i;
  const amountPattern=/-?\d[\d,٬]*(?:\.\d+)?/;
  const currencyIndex=meta.headers.findIndex(header=>/(العملة|currency)/i.test(header.textContent||""));
  // Ledger amounts are booked in the base currency. A table with no currency
  // column therefore still has a known currency; leaving it empty printed
  // "عملة غير محددة" under invoices, the trial balance and journal entries.
  const baseCurrency=LANGEN?"EGP":"ج.م";
  const addTotal=(label,index,sourceRows=visible,defaultCurrency=baseCurrency)=>{
    const totals=new Map();
    sourceRows.forEach(row=>{
      const cell=row.children[index];if(!cell)return;
      const raw=String(cell.textContent||"").trim().replace(/[٬،]/g,"").replace(/,/g,"").replace(/[−–]/g,"-");
      const match=raw.match(amountPattern);if(!match)return;
      const currencyCell=currencyIndex>=0?row.children[currencyIndex]:null;
      const suffix=raw.match(new RegExp(currencySuffix.source+"\\s*$","i"));
      const currency=String(row.dataset.summaryCurrency||currencyCell?.textContent||suffix?.[0]?.trim()||defaultCurrency||"").trim();
      totals.set(currency,(totals.get(currency)||0)+Number(match[0].replace(/,/g,"")));
    });
    if(totals.size){
      const parts=[...totals.entries()].sort((a,b)=>a[0].localeCompare(b[0],"en")).map(([currency,value])=>f(value)+(currency?" "+currency:" "+(LANGEN?"unspecified currency":"عملة غير محددة")));
      sums.push((LANGEN?"Total ":"إجمالي ")+label+": "+parts.join(" | "));
    }
  };
  if(kind==="cash-movements"||table.classList.contains("factory-cash-movements")){
    const seen=new Set(),balances=[];
    visible.forEach(row=>{const id=String(row.dataset.summaryAccountId||"");if(!id||seen.has(id))return;seen.add(id);balances.push(row);});
    const totals=new Map();
    balances.forEach(row=>{const currency=String(row.dataset.summaryCurrency||"EGP"),value=Number(row.dataset.summaryBalance);if(Number.isFinite(value))totals.set(currency,(totals.get(currency)||0)+value);});
    if(totals.size)sums.push((LANGEN?"Total balance: ":"إجمالي الرصيد: ")+[...totals.entries()].sort((a,b)=>a[0].localeCompare(b[0],"en")).map(([currency,value])=>f(value)+" "+(currency==="EGP"?(LANGEN?"EGP":"ج.م"):currency)).join(" | "));
  }else if(kind==="documents"){
    const type=table.dataset.documentKind||"",wanted=type==="sale"||type==="pur"?[/(الإجمالي|الصافي|total|net)/i,/(المدفوع|paid)/i,/(المتبقي|remaining)/i]:[/(الصافي|الإجمالي|net|total)/i];
    wanted.forEach(pattern=>{const index=meta.headers.findIndex(header=>pattern.test((header.textContent||"").trim()));if(index>=0)addTotal((meta.headers[index].textContent||"").trim(),index,visible,"ج.م");});
  }else if(kind==="vouchers"){
    const index=meta.headers.findIndex(header=>/(المبلغ|amount)/i.test(header.textContent||""));if(index>=0)addTotal((meta.headers[index].textContent||"").trim(),index,visible,"ج.م");
  }else if(kind==="partners"){
    const index=meta.headers.findIndex(header=>/(الرصيد|balance)/i.test(header.textContent||""));if(index>=0)addTotal(LANGEN?"Net visible balance (positive due to company; negative due to party)":"صافي الرصيد الظاهر (الموجب مستحق للشركة والسالب مستحق للطرف)",index,visible,"ج.م");
  }else if(kind==="stock"){
    const index=meta.headers.findIndex(header=>/(قيمة المخزون|inventory value)/i.test(header.textContent||""));if(index>=0)addTotal("قيمة المخزون",index,visible,"ج.م");
  }else{
    meta.headers.forEach((header,index)=>{
      const heading=(header.textContent||"").trim();
      if(!/(المبلغ|الإجمالي|الصافي|التكلفة|مدين|دائن|amount|total|net|cost|debit|credit)/i.test(heading))return;
      if(/تكلفة الوحدة|unit cost|الرصيد الجاري|running balance/i.test(heading))return;
      addTotal(heading,index,visible);
    });
  }
  meta.total.textContent=sums.join("  |  ");
};
const factoryEnhBeforeSummary=enh;
enh=function(){
  factoryEnhBeforeSummary();
  const root=ACT||document;
  root.querySelectorAll("table.l").forEach(table=>{
    if(table.dataset.factorySummaryReady==="1")return;
    const header=table.querySelector("thead tr")||[...table.querySelectorAll("tr")].find(r=>r.querySelector("th"));
    if(!header)return;
    const headers=[...header.children],rows=[...table.querySelectorAll("tr")].filter(r=>r!==header&&r.querySelector("td"));
    const summary=document.createElement("div");summary.className="factory-table-summary";
    const count=document.createElement("div");count.className="factory-table-count";
    const total=document.createElement("div");total.className="factory-table-total";
    summary.append(count,total);
    const wrapper=table.closest(".factory-table-scroll")||table.parentElement;
    const toolbar=root.querySelector('[data-table-toolbar-for="'+table.dataset.factorySearchId+'"]');
    const filterControls=root.querySelector(".filter-card .filter-controls");
    const hasScreenSearch=!!filterControls?.querySelector('[data-factory-global-search]:not([data-search-table-id])');
    const hasScreenExport=!!root.querySelector('.factory-reference-export,button[onclick*="exportActiveTable"]');
    if(toolbar)toolbar.append(summary);
    else if(filterControls&&hasScreenSearch&&hasScreenExport&&!filterControls.querySelector(".factory-table-summary"))filterControls.append(summary);
    else wrapper.insertBefore(summary,table);
    table.__factorySummaryMeta={headers,rows,count,total,summary};
    table.dataset.factorySummaryReady="1";
    factoryUpdateTableSummary(table);
  });
};
const factoryUpdateChooserBefore=updateColumnChooserLanguage;
updateColumnChooserLanguage=function(){
  factoryUpdateChooserBefore();
  document.querySelectorAll(".factory-column-chooser").forEach(chooser=>{
    const summary=chooser.querySelector("summary");
    if(summary)summary.textContent=LANGEN?"Choose visible columns and save":"اختيار الأعمدة الظاهرة وحفظها";
    const reset=chooser.querySelector("[data-columns-reset]");
    if(reset)reset.textContent=LANGEN?"Restore default columns":"استعادة الأعمدة الافتراضية";
    chooser.dir=LANGEN?"ltr":"rtl";
    chooser.style.marginInlineStart="auto";
  });
};
document.addEventListener("input",e=>{
  if(e.target.matches(".factory-table-tools input"))document.querySelectorAll("table.l").forEach(factoryUpdateTableSummary);
});

document.addEventListener("factory-language-changed",()=>{
  document.querySelectorAll("table.l").forEach(table=>{if(table.__factorySummaryMeta)factoryUpdateTableSummary(table)});
});

const factoryApplyPrefSummaryRefresh=applyPref;
applyPref=function(){
  factoryApplyPrefSummaryRefresh();
  document.querySelectorAll("table.l").forEach(table=>{if(table.__factorySummaryMeta)factoryUpdateTableSummary(table)});
};

/* Compact icon-only actions and fixed-width, wrapping tables. */
const factoryActionSvg={undo:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 1 1-6.2 10"/></svg>',view:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>',edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.8-.9 4.1 4.1-.9L20 7.2 16.8 4z"/><path d="m14.9 5.9 3.2 3.2"/></svg>',print:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8V3h12v5M6 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/></svg>',save:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/></svg>',delete:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m3 4v6m6-6v6"/></svg>',share:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5"/><path d="M5 13v7h14v-7"/></svg>'};
function factoryIconizeActions(root){
 root.querySelectorAll('button').forEach(button=>{
  if(button.closest('.factory-table-tools,.preview-report-intro')||button.classList.contains('new'))return;
  const textLabel=(button.textContent||'').replace(/\s+/g,' ').trim().replace(/^[^\p{L}\p{N}]+/u,'').trim();
  const label=textLabel||button.getAttribute('aria-label')||button.title||'';if(!label)return;
  let kind='';
  if(/^(?:حفظ|Save)(?:\s|$)/i.test(label))kind='save';
  else   if(/^(?:حذف|Delete)(?:\s|$)/i.test(label))kind='delete';
  else if(/تراجع|undo|إلغاء الترحيل/i.test(label))kind='undo';
  else if(/^(?:تعديل|تحرير|Edit)(?:\s|$)/i.test(label))kind='edit';
  else if(/^(?:طباعة|Print)(?:\s|$)/i.test(label))kind='print';
  else if(/^(?:عرض|فتح|تفاصيل|View|Details)(?:\s|$)/i.test(label))kind='view';
  else if(/^(?:مشاركة|Share)(?:\s|$)/i.test(label))kind='share';
  else if(/مرتجع|return/i.test(label))kind='return';
  if(!kind)return;button.dataset.factoryActionKind=kind;
  // Buttons that already render their own labelled icon (the document action
  // row) must not get a second one inserted next to it.
  if(button.querySelector(".nav-ico")){button.dataset.factoryIconized='1';return}
  if(kind==='save'){
   button.classList.add('g','factory-save-action');
   button.title=button.title||label;button.setAttribute('aria-label',button.getAttribute('aria-label')||button.title);
   if(!button.querySelector('svg')&&factoryActionSvg.save){const icon=document.createElement('span');icon.className='factory-action-icon';icon.innerHTML=factoryActionSvg.save;button.insertBefore(icon,button.firstChild);}
   button.dataset.factoryIconized='1';return;
  }
  if(button.querySelector('svg')||!factoryActionSvg[kind])return;
  button.dataset.factoryIconized='1';button.title=button.title||label;button.setAttribute('aria-label',button.getAttribute('aria-label')||button.title);button.classList.add('factory-icon-action');button.innerHTML=factoryActionSvg[kind];
 });
 factoryOrderRowActions(root);
}
function factoryOrderRowActions(root){
 const rank={delete:0,undo:0,edit:1,print:2,view:3,share:4,return:5};
 // Action buttons do not always live in a .factory-row-actions wrapper and the
 // cell itself is not always classed as an action column, so key off the
 // buttons: group them by their direct parent and sort each group in place.
 const groups=new Set();
 root.querySelectorAll('button[data-factory-action-kind],a[data-factory-action-kind]').forEach(node=>{
  const parent=node.parentElement;
  if(parent&&parent.closest('td,th'))groups.add(parent);
 });
 groups.forEach(group=>{
  const actions=[...group.children].filter(node=>node.matches('button,a'));
  const ordered=[...actions].sort((a,b)=>(rank[a.dataset.factoryActionKind||'']??6)-(rank[b.dataset.factoryActionKind||'']??6));
  if(actions.some((node,index)=>node!==ordered[index]))ordered.forEach(node=>group.appendChild(node));
 });
}
// Keep in sync with the stacked-card breakpoint in tables.css.
const FACTORY_CARD_QUERY='(max-width:480px) and (orientation:portrait)';
function factoryStackedCardMode(){
  return window.matchMedia?window.matchMedia(FACTORY_CARD_QUERY).matches:false;
}
// Card mode needs the browser's own table layout back; the fitter's inline
// widths and colgroup would otherwise override the responsive CSS.
function factoryClearFixedTableLayout(table){
  if(!table)return;
  table.querySelector('colgroup[data-factory-fit]')?.remove();
  ['display','tableLayout','width','minWidth','maxWidth'].forEach(prop=>table.style.removeProperty(prop.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())));
  const wrapper=table.closest('.factory-table-scroll,.factory-universal-table-scroll');
  if(wrapper){['overflowX','overflowY','maxHeight','minWidth','maxWidth','overscrollBehavior'].forEach(prop=>wrapper.style.removeProperty(prop.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())))}
  table.querySelectorAll('td,th').forEach(cell=>{
    if(cell.style.width)cell.style.removeProperty('width');
    if(cell.style.minWidth)cell.style.removeProperty('min-width');
    if(cell.style.maxWidth)cell.style.removeProperty('max-width');
  });
}
function factoryApplyFixedTableLayout(table){
  // The dashboard summary table owns its six-column layout entirely in CSS.
  // Skip it before the generic fitter can add column groups or inline widths.
  if(table?.classList?.contains('factory-summary-mini-table'))return;
  // Phones use the stacked-card layout from tables.css. Inline display/width
  // values here would win over it and squash the cards, so stay out of the way.
  if(factoryStackedCardMode()){factoryClearFixedTableLayout(table);return;}
  const header=table.querySelector('thead tr')||[...table.querySelectorAll('tr')].find(row=>row.querySelector('th'));
  if(!header)return;
  const headers=[];[...header.children].forEach(cell=>{for(let i=0;i<Math.max(1,cell.colSpan||1);i++)headers.push(cell)});
  const rows=[...table.querySelectorAll('tr')].filter(row=>row!==header&&row.querySelector('td')&&!row.querySelector('[colspan]'));
  if(!headers.length)return;
  const wrapper=table.closest('.factory-table-scroll,.factory-universal-table-scroll')||table.parentElement;
  table.querySelectorAll('th,td').forEach(cell=>{['date','time','number','code','phone','quantity','unit','status','name','meta','text','actions','sticky','subwarehouse'].forEach(kind=>cell.classList.remove('factory-col-'+kind));cell.classList.remove('factory-action-column')});
  const stickyIndex=table.classList.contains('factory-stock-table')?Math.max(0,headers.findIndex(cell=>/اسم\s*الصنف|^الصنف$|^الاسم$/.test((cell.textContent||'').replace(/\s+/g,' ').trim()))):0;
  const actionIndexes=new Set(),flexIndexes=new Set();
  const widths=headers.map((cell,index)=>{
    const name=(cell.textContent||'').trim(),normalized=name.replace(/\s+/g,' ').toLowerCase();
    const samples=rows.slice(0,24).map(row=>(row.children[index]?.textContent||'').trim().length);
    const sample=Math.min(32,Math.max(0,...samples));
    const mark=kind=>{cell.classList.add('factory-col-'+kind);rows.forEach(row=>row.children[index]?.classList.add('factory-col-'+kind));};
    // A column whose every cell holds nothing but icon buttons is an actions
    // column whatever its header says: bank labels it "التفاصيل", which the
    // description regex below would otherwise claim as a text column.
    // Classification runs before the iconizer strips button labels, so test the
    // cell's own text nodes rather than its whole text: a cell that only holds
    // controls is an actions cell even while its buttons still read "عرض".
    const controlOnly=c=>{
      if(!c)return true;
      if(!c.querySelector('button,a'))return false;
      return [...c.childNodes].every(n=>n.nodeType!==3||!n.textContent.trim());
    };
    const iconOnly=rows.length>0&&rows.every(row=>controlOnly(row.children[index]));
    if(iconOnly||/\u0625\u062c\u0631\u0627\u0621|\u0627\u0644\u0625\u062c\u0631\u0627\u0621|\u0639\u0645\u0644\u064a\u0627\u062a|action/i.test(normalized)||(!name&&rows.some(row=>row.children[index]?.querySelector('button,a')))){
      actionIndexes.add(index);mark('actions');cell.classList.add('factory-action-column');rows.forEach(row=>row.children[index]?.classList.add('factory-action-column'));
      // Measure the real content: a flat guess per button misses wide icon
      // buttons and the flex gap, which clipped cells with six actions.
      const measured=rows.reduce((max,row)=>{
        const c=row.children[index];if(!c)return max;
        const inner=c.querySelector('.factory-row-actions')||c;
        const cs=getComputedStyle(c);
        const pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);
        return Math.max(max,(inner.scrollWidth||0)+pad);
      },0);
      const maxActions=rows.reduce((max,row)=>Math.max(max,row.children[index]?.querySelectorAll('button,a').length||0),0);
      // Icon buttons are the normal case and their pre-icon text label ("تعديل
      // الحساب") is far wider than the 30px icon that replaces it, so trust the
      // button count once every button in the cell is iconized.
      const iconized=rows.every(row=>{
        const btns=[...(row.children[index]?.querySelectorAll('button,a')||[])];
        return !btns.length||btns.every(b=>b.dataset.factoryIconized==='1');
      });
      if(iconized&&maxActions>0)return Math.min(360,Math.max(96,maxActions*34+14));
      return Math.min(360,Math.max(120,measured,maxActions*34+14));
    }
    if(/\u0647\u0627\u062a\u0641|\u0645\u0648\u0628\u0627\u064a\u0644|\u062a\u0644\u064a\u0641\u0648\u0646|\u062c\u0648\u0627\u0644|phone|mobile/i.test(normalized)){mark('phone');return 116;}
    // A date column that also carries a time needs room for both.
    if(/\u062a\u0627\u0631\u064a\u062e|date/i.test(normalized)){
      mark('date');
      const hasTime=rows.slice(0,24).some(row=>/\d{1,2}:\d{2}/.test((row.children[index]?.textContent||'')));
      return hasTime?172:106;
    }
    if(/\u0648\u0642\u062a|\u0633\u0627\u0639\u0629|time/i.test(normalized)){mark('time');return 84;}
    if(/\u0645\u0628\u0644\u063a|\u0625\u062c\u0645\u0627\u0644\u064a|\u0627\u0644\u0627\u062c\u0645\u0627\u0644\u064a|\u0633\u0639\u0631|\u062a\u0643\u0644\u0641\u0629|\u0631\u0635\u064a\u062f|\u0645\u062f\u064a\u0646|\u062f\u0627\u0626\u0646|\u0645\u062a\u0628\u0642\u064a|\u0645\u062f\u0641\u0648\u0639|amount|total|price|cost|balance|debit|credit|paid|remaining/i.test(normalized)){mark('number');return 118;}
    if(/\u0643\u0645\u064a\u0629|\u0639\u062f\u062f|quantity|qty|count/i.test(normalized)){mark('quantity');return 84;}
    // A currency code ("EGP", "ج.م") is a short token, not free text, so it must
    // never absorb leftover width.
    if(/\u0639\u0645\u0644\u0629|currency/i.test(normalized)){mark('unit');return 84;}
    if(/\u0648\u062d\u062f\u0629|unit/i.test(normalized)){mark('unit');return 70;}
    if(/\u062d\u0627\u0644\u0629|status/i.test(normalized)){mark('status');return 122;}
    if(/\u0643\u0648\u062f|\u0628\u0627\u0631\u0643\u0648\u062f|\u0645\u0631\u062c\u0639|\u0631\u0642\u0645|\u0645\u0633\u0644\u0633\u0644|\u0641\u0627\u062a\u0648\u0631\u0629|code|barcode|reference|serial|invoice\s*(no|number|#)/i.test(normalized)){mark('code');return 116;}
    if(/المخزن الفرعي|sub[ -]?warehouse/i.test(normalized)){cell.classList.add('factory-col-subwarehouse');rows.forEach(row=>row.children[index]?.classList.add('factory-col-subwarehouse'));return 112;}
    if(/\u0627\u0633\u0645|\u062d\u0633\u0627\u0628|\u0635\u0646\u0641|\u0637\u0631\u0641|\u0639\u0645\u064a\u0644|\u0645\u0648\u0631\u062f|\u0645\u062e\u0632\u0646|\u0645\u0648\u0638\u0641|\u0639\u0627\u0645\u0644|name|account|item|party|customer|supplier|warehouse|employee/i.test(normalized)){mark('name');flexIndexes.add(index);return Math.min(170,Math.max(120,58+Math.max(name.length,sample)*2));}
    if(/\u0628\u064a\u0627\u0646|\u0648\u0635\u0641|\u062a\u0641\u0627\u0635\u064a\u0644|\u0645\u0644\u0627\u062d\u0638\u0627\u062a|\u0639\u0646\u0648\u0627\u0646|description|details|note|address/i.test(normalized)){mark('meta');flexIndexes.add(index);return Math.min(190,Math.max(132,66+sample*1.9));}
    mark('text');flexIndexes.add(index);return Math.min(132,Math.max(88,56+Math.max(name.length,sample)*1.8));
  });
  // How wide each column actually needs to be. Without this the leftover
  // space was shared equally, so a 48px currency column grew to 348px while
  // the name column that needed the room stayed put.
  const measureCtx=(()=>{try{return document.createElement('canvas').getContext('2d')}catch(e){return null}})();
  const contentWidth=cell=>{
    if(!cell||!measureCtx)return 0;
    const cs=getComputedStyle(cell);
    measureCtx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text=(cell.textContent||'').replace(/\s+/g,' ').trim();
    const pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);
    if(!text)return pad+44;
    return Math.ceil(measureCtx.measureText(text).width)+pad;
  };
  const needs=headers.map((cell,index)=>{
    let need=contentWidth(cell);
    rows.slice(0,30).forEach(row=>{need=Math.max(need,contentWidth(row.children[index]))});
    return need;
  });
  if(stickyIndex>=0&&headers[stickyIndex]){headers[stickyIndex].classList.add('factory-col-sticky');rows.forEach(row=>row.children[stickyIndex]?.classList.add('factory-col-sticky'));}
  const cs=wrapper?getComputedStyle(wrapper):null;
  const padX=cs?(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0):0;
  const available=Math.max(0,(wrapper?.clientWidth||wrapper?.parentElement?.clientWidth||0)-padX);
  let total=widths.reduce((sum,width)=>sum+width,0);
  const flexible=[...flexIndexes].filter(index=>!actionIndexes.has(index));
  if(available>total&&flexible.length){
    // Columns grow only as far as their own content needs, with a small fixed
    // cushion on the widest text column so it does not look cramped. The table
    // is then sized to that total rather than stretched to 100%, because with
    // table-layout:fixed a 100% width hands the leftover space to every column
    // and that is what made a 48px currency column 308px wide.
    flexible.forEach(index=>{
      const want=Math.max(0,(needs[index]||0)-widths[index]);
      const room=Math.max(0,available-total);
      if(want>0&&room>0){const grow=Math.min(want,room);widths[index]+=grow;total+=grow;}
    });
    // A table narrower than its card looks unfinished, so the leftover is
    // shared out again, but only to text-bearing columns and only up to a
    // sensible multiple of what each one holds. Currency, status and action
    // columns never grow, which is what keeps them at their true size.
    let slack=available-total;
    const growable=flexible.filter(index=>{
      const kind=headers[index]?.className||'';
      return !/factory-col-(number|status|actions|quantity|unit|date|time|code|phone)/.test(kind);
    });
    if(slack>1&&growable.length){
      // Every growable column may reach roughly its content width plus half as
      // much again, and never more than 40% of the card. Anything still left
      // over is spread evenly instead of being dumped on one column, which is
      // what had left a single name column at 858px.
      const hardCap=Math.max(180,available*0.4);
      const caps=growable.map(index=>Math.max(0,Math.min(Math.max(180,(needs[index]||0)*1.5),hardCap)-widths[index]));
      for(let round=0;round<3&&slack>1;round++){
        const capSum=caps.reduce((sum,cap)=>sum+cap,0);
        if(capSum<=0.5)break;
        const take=Math.min(slack,capSum);
        growable.forEach((index,i)=>{widths[index]+=caps[i]/capSum*take;caps[i]-=caps[i]/capSum*take});
        slack-=take;
      }
      if(slack>1){
        // Text columns take the remainder in proportion to their content, each
        // up to twice what it needs. Number, status, currency and action
        // columns are already excluded from growable, so they keep their size.
        const open=growable.filter(index=>widths[index]<hardCap);
        const weight=open.reduce((sum,index)=>sum+(needs[index]||1),0)||1;
        open.forEach(index=>{
          const give=Math.min(slack*(needs[index]||1)/weight,Math.max(220,(needs[index]||0)*2)-widths[index]);
          if(give>0)widths[index]+=give;
        });
      }
      total=widths.reduce((sum,width)=>sum+width,0);
    }
  }
  else if(available>0&&total>available){
    // Overflowing a wide screen just to scroll a few pixels is worse than
    // trimming text columns, so reclaim the difference from flexible columns
    // and only then scale the rest down toward their readable minimums.
    const minOf=index=>index!=null?Math.max(96,Math.round(widths[index]*0.62)):96;
    let excess=total-available;
    flexible.forEach(index=>{
      const floor=minOf(index),shrink=Math.min(excess,widths[index]-floor);
      if(shrink>0){widths[index]-=shrink;excess-=shrink}
    });
    if(excess>0){
      const scale=available/total;
      widths.forEach((width,index)=>{if(!actionIndexes.has(index))widths[index]=Math.max(88,Math.round(width*scale))});
      excess=widths.reduce((sum,width)=>sum+width,0)-available;
      // Last resort: shave the remaining pixels off the widest columns.
      while(excess>0){let widest=-1,widestW=0;widths.forEach((width,index)=>{if(!actionIndexes.has(index)&&width>widestW){widest=index;widestW=width}});if(widest<0||widestW<=88)break;const cut=Math.min(excess,widestW-88);widths[widest]-=cut;excess-=cut}
    }
    total=widths.reduce((sum,width)=>sum+width,0);
  }
  table.querySelector('colgroup')?.remove();const group=document.createElement('colgroup');group.dataset.factoryFit='1';widths.forEach(width=>{const col=document.createElement('col');col.style.width=Math.round(width)+'px';group.appendChild(col)});table.insertBefore(group,table.firstChild);
  const syncColumnVisibility=()=>{const cols=[...table.querySelectorAll('colgroup col')];headers.forEach((cell,index)=>{if(cols[index]&&cols[index].hidden!==!!cell.hidden)cols[index].hidden=!!cell.hidden})};syncColumnVisibility();if(!table.__factoryColumnVisibilityObserver){table.__factoryColumnVisibilityObserver=new MutationObserver(syncColumnVisibility);table.__factoryColumnVisibilityObserver.observe(table,{attributes:true,subtree:true,attributeFilter:['hidden']})}
  table.style.display='table';table.style.tableLayout='fixed';table.style.maxWidth='none';
  // When the columns fit, let the table fill the wrapper exactly instead of
  // using a pixel total that rounds wider than the box and adds a scrollbar.
  table.style.width=Math.ceil(total)+'px';table.style.minWidth=Math.ceil(total)+'px';
  if(wrapper){wrapper.style.overflowX='auto';wrapper.style.overflowY='auto';wrapper.style.maxWidth='100%';wrapper.style.minWidth='0';wrapper.style.overscrollBehavior='contain';wrapper.style.maxHeight=rows.length>=3?'min(64vh, 680px)':'';const summary=wrapper.querySelector(':scope > .factory-table-summary');const syncSummaryOffset=()=>wrapper.style.setProperty('--factory-table-summary-height',(summary?Math.ceil(summary.getBoundingClientRect().height):0)+'px');syncSummaryOffset();if(summary&&!summary.__factoryStickyResizeObserver&&typeof ResizeObserver!=='undefined'){summary.__factoryStickyResizeObserver=new ResizeObserver(syncSummaryOffset);summary.__factoryStickyResizeObserver.observe(summary);}}
  rows.forEach(row=>row.querySelectorAll('td').forEach(cell=>{const length=(cell.textContent||'').trim().length;cell.classList.toggle('factory-long-cell',length>42);cell.classList.toggle('factory-very-long-cell',length>90)}));
}
const factoryEnhBeforeFixedLayout=enh;
enh=function(){
  factoryEnhBeforeFixedLayout();
  factorySyncDateBoxes(ACT||document);
  factoryRefreshEndDates();
  compactFormFields(ACT||document);
  // Iconize before measuring: the actions column is sized from its cells, and a
  // button that still reads "تعديل الحساب" measures 314px where its 30px icon
  // needs a fraction of that.
  factoryIconizeActions(document);
  factoryIconizeActionLinks(document);
  const root=ACT||document;
  root.querySelectorAll('table.l').forEach(factoryApplyFixedTableLayout);
  factoryIconizeActions(document);
  factoryIconizeActionLinks(document);
  factoryOrderRowActions(document);
};
window.addEventListener('resize',()=>{
  clearTimeout(window.__factoryTableResizeTimer);
  window.__factoryTableResizeTimer=setTimeout(()=>{const root=ACT||document;root.querySelectorAll('table.l').forEach(factoryApplyFixedTableLayout)},120);
});

function factoryIconizeActionLinks(root){
  root.querySelectorAll('a:not([data-factory-iconized])').forEach(link=>{
    const label=(link.textContent||'').replace(/\s+/g,' ').trim();
    let kind='';
    if(/^(?:عرض|تفاصيل|View|Details)(?:\s|$)/i.test(label))kind='view';
    else if(/^(?:تعديل|تحرير|Edit)(?:\s|$)/i.test(label))kind='edit';
    else if(/^مشاركة(?:\s|$)/.test(label))kind='share';
    if(!kind)return;
    link.dataset.factoryIconized='1';link.dataset.factoryActionKind=kind;link.title=link.title||label;link.setAttribute('aria-label',link.title);
    link.classList.add('factory-icon-action-link');link.innerHTML=factoryActionSvg[kind];
  });
}

if(document.body&&!window.__factoryActionObserver){
  window.__factoryActionObserver=new MutationObserver(()=>{
    factoryIconizeActions(document);
    factoryIconizeActionLinks(document);
  });
  window.__factoryActionObserver.observe(document.body,{childList:true,subtree:true});
}


/* === Preview audit completion: cash, accounts, stock, production and timeline === */
function exportActiveTable(selector){const table=(ACT||document).querySelector(selector||"table.l");if(!table){toast("لا يوجد جدول لتصديره");return;}xl(table,[...table.querySelectorAll("tr")].filter(row=>row.querySelector("td")));}
function exportCashMovements(){const table=(ACT||document).querySelector(".factory-cash-movements table");if(!table){toast("لا يوجد جدول حركة لتصديره");return;}xl(table,[...table.querySelectorAll("tr")].filter(row=>row.querySelector("td")));}
vBank=function(){
 const key="bank",query=String(fv(key,"q")||"").trim(),movementQuery=String(fv(key,"mv")||"").trim();
 const currency=String(fv(key,"cur")||""),accountFilter=String(fv(key,"acct")||"");
 const balMin=fv(key,"bal1"),balMax=fv(key,"bal2"),moveDir=fv(key,"dir");
 const cash=(S.accts||[]).filter(a=>a.cash),cashIds=new Set(cash.map(a=>String(a.id)));
 const cashChildren=id=>{const out=[],seen=new Set([String(id)]);const walk=parent=>(S.accts||[]).filter(a=>String(a.parentId||"")===String(parent||"")).forEach(a=>{const aid=String(a.id);if(seen.has(aid))return;seen.add(aid);if(a.cash)out.push(a);else walk(a.id);});walk(id);return out;};
 const ownMatch=a=>!query||ci(a.name,query)||ci(a.code,query)||ci(accountLabel(a),query);
 const hasMatch=(a,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return false;seen.add(id);return ownMatch(a)||cashChildren(id).some(ch=>hasMatch(ch,seen));};
 const hasCurrency=(a,c,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return false;seen.add(id);return cur_(a)===c||cashChildren(id).some(ch=>hasCurrency(ch,c,seen));};
 const hasCashAncestor=a=>{let parent=a.parentId;const seen=new Set();while(parent!==null&&parent!==undefined&&parent!==""){const p=S.accts.find(x=>String(x.id)===String(parent));if(!p||seen.has(String(p.id)))break;if(p.cash)return true;seen.add(String(p.id));parent=p.parentId;}return false;};
 const currencyBalances=(a,seen)=>{seen=seen||new Set();const id=String(a.id),out=new Map();if(seen.has(id))return out;seen.add(id);const c=cur_(a);out.set(c,(out.get(c)||0)+balc(a.id,"",S.per.to));cashChildren(id).forEach(ch=>currencyBalances(ch,seen).forEach((value,cc)=>out.set(cc,(out.get(cc)||0)+value)));return out;};
 const totalEgp=(a,seen)=>{seen=seen||new Set();const id=String(a.id);if(seen.has(id))return 0;seen.add(id);return bal(a.id,"",S.per.to)+cashChildren(id).reduce((sum,ch)=>sum+totalEgp(ch,seen),0);};
 const withinBalance=a=>{if(!balMin&&!balMax)return true;const v=totalEgp(a);return (!balMin||v>=Number(balMin))&&(!balMax||v<=Number(balMax));};
 const roots=cash.filter(a=>!hasCashAncestor(a)&&(!currency||hasCurrency(a,currency))&&(!query||hasMatch(a))&&withinBalance(a))
  .sort((a,b)=>String(a.code||a.name||"").localeCompare(String(b.code||b.name||""),"ar"));
 const visibleTotalByCurrency=new Map();
 roots.forEach(root=>currencyBalances(root).forEach((value,c)=>{if(!currency||currency===c)visibleTotalByCurrency.set(c,(visibleTotalByCurrency.get(c)||0)+value);}));
 const visibleTotalEgp=roots.reduce((sum,a)=>sum+totalEgp(a),0);
 const row=(a,level)=>{
  const kids=cashChildren(a.id).filter(ch=>(!currency||hasCurrency(ch,currency))&&(!query||ownMatch(a)||hasMatch(ch)));
  const collapseKey="factory-account-collapsed:"+String(a.id),storedCollapse=localStorage.getItem(collapseKey),closed=kids.length>0&&(storedCollapse===null||storedCollapse==="1");
  const accountBalances=currencyBalances(a),shownBalances=[...accountBalances.entries()].filter(([c])=>!currency||currency===c);
  const accountCode=JSON.stringify(String(a.id)).replace(/"/g,"&quot;");
  const label=factoryEsc(accountLabel(a));
  const arrow=kids.length?'<button type="button" class="g account-tree-toggle factory-bank-tree-toggle" title="'+(closed?"إظهار الحسابات الفرعية":"إخفاء الحسابات الفرعية")+'" aria-label="'+(closed?"إظهار":"إخفاء")+' الحسابات الفرعية لـ '+label+'" aria-expanded="'+String(!closed)+'" onclick="toggleAccountTree('+Number(a.id)+')">'+(closed?"▸":"▾")+'</button> ':'';
  const meta=kids.length?(cashChildren(a.id).length+(LANGEN?" subaccounts":" حساب فرعي")):(level===0?(LANGEN?"Main account":"حساب رئيسي مستقل"):(LANGEN?"Subaccount":"حساب فرعي"));
  const amountLinks=shownBalances.map(([c,value])=>'<b>'+lk(f(value)+" "+(c==="EGP"?(LANGEN?"EGP":"ج.م"):factoryEsc(c)),"drillAcct("+Number(a.id)+")")+'</b>').join('<span class="factory-bank-currency-separator"> · </span>');
  const edit=can("edit")?'<button type="button" class="g factory-bank-edit" title="تعديل اسم الحساب" aria-label="تعديل اسم الحساب" onclick="editAcc('+accountCode+')">✎</button>':"";
  const line='<div class="factory-bank-account-row" style="--bank-depth:'+level+'"><div class="factory-bank-account-name">'+arrow+'<span class="factory-bank-account-title">'+label+'<small>'+meta+'</small></span></div><div class="factory-bank-account-end"><span class="factory-bank-balances">'+(amountLinks||"—")+'</span>'+edit+'</div></div>';
  return '<div class="factory-bank-node">'+line+(kids.length&&!closed?'<div class="factory-bank-children">'+kids.map(ch=>row(ch,level+1)).join("")+'</div>':"")+'</div>';
 };
 const from=fv(key,"from")||"",to=fv(key,"to")||S.per.to||td();
 const selectedIds=new Set();
 if(accountFilter){const root=cash.find(a=>String(a.id)===accountFilter);if(root){const add=a=>{if(selectedIds.has(String(a.id)))return;selectedIds.add(String(a.id));cashChildren(a.id).forEach(add);};add(root);}}
 const beforeDate=from?(()=>{const d=new Date(from+"T12:00:00");d.setDate(d.getDate()-1);return lday(d);})():"";
 const allPeriodRows=(S.L||[]).filter(l=>cashIds.has(String(l.a))&&(!accountFilter||selectedIds.has(String(l.a)))&&(!currency||cur_(ac_(l.a))===currency)&&(!from||String(l.d||"")>=from)&&(!to||String(l.d||"")<=to));
 const matchesMovement=(l)=>{const net=(Number(l.dr)||0)-(Number(l.cr)||0);
  if(moveDir&&(moveDir==="in"?net<=0:net>=0))return false;
  if(!movementQuery)return true;const text=[l.ref,l.desc,an(l.a),pn(l.pid),l.src].filter(Boolean).join(" ");return typeof factorySearchMatch==="function"?factorySearchMatch(text,movementQuery):text.toLocaleLowerCase("ar").includes(movementQuery.toLocaleLowerCase("ar"));};
 const visibleRows=allPeriodRows.filter(matchesMovement);
 const running=new Map(cash.map(a=>[String(a.id),from?balc(a.id,"",beforeDate):0]));
 const ordered=allPeriodRows.slice().sort((a,b)=>String(a.d||"").localeCompare(String(b.d||""))||(Number(a.ts)||0)-(Number(b.ts)||0)),balances=new Map(),endingBalances=new Map();
 ordered.forEach(l=>{const a=ac_(l.a),id=String(l.a),foreign=cur_(a)!=="EGP",delta=foreign?(Number(l.fc)||0)*nat(a):(Number(l.dr||0)-Number(l.cr||0))*nat(a),balance=(running.get(id)||0)+delta;running.set(id,balance);balances.set(l,balance);endingBalances.set(id,balance);});
 const movementRows=visibleRows.slice().sort((a,b)=>String(b.d||"").localeCompare(String(a.d||""))||(Number(b.ts)||0)-(Number(a.ts)||0)).map(l=>{
  const a=ac_(l.a),foreign=cur_(a)!=="EGP",fc=Number(l.fc)||0,debit=foreign?(fc>.005?fc:0):(Number(l.dr)||0),credit=foreign?(fc<-.005?Math.abs(fc):0):(Number(l.cr)||0);
  return '<tr data-summary-account-id="'+factoryEsc(String(l.a))+'" data-summary-balance="'+String(endingBalances.get(String(l.a))||0)+'" data-summary-currency="'+factoryEsc(cur_(a))+'"><td>'+factoryEsc(dfm(l.d||(l.ts?lday(new Date(l.ts)):"")))+'</td><td dir="ltr">'+factoryEsc(l.ref||"—")+'</td><td>'+factoryEsc(an(l.a))+'</td><td>'+factoryEsc(l.desc||"—")+'</td><td class="factory-ledger-number">'+(debit>.005?f(debit)+" "+factoryEsc(cur_(a)):"—")+'</td><td class="factory-ledger-number">'+(credit>.005?f(credit)+" "+factoryEsc(cur_(a)):"—")+'</td><td class="factory-ledger-number">'+f(balances.get(l)||0)+" "+factoryEsc(cur_(a))+'</td><td class="factory-action-column factory-col-actions">'+(typeof rb==="function"?rb(l):"")+'</td></tr>';
 }).join("");
 const totalsHtml=visibleTotalByCurrency.size?[...visibleTotalByCurrency.entries()].map(([c,value])=>'<div class="row sp"><span>'+factoryEsc(c)+'</span><b>'+f(value)+" "+(c==="EGP"?(LANGEN?"EGP":"ج.م"):factoryEsc(c))+'</b></div>').join(""):'<div class="mu">لا توجد حسابات نقدية مطابقة</div>';
 const accountsInFilter=cash.filter(a=>!hasCashAncestor(a));
 return ph(N.bank,(can("edit")?'<button type="button" class="new" onclick="bForm()">+ حساب نقدي / بنك جديد</button><button type="button" class="g" onclick="cashTransferForm()">تحويل بين الحسابات</button>':'')+'<button type="button" class="g" onclick="exportCashMovements()">تصدير حركة الحساب</button>')+
  fbar(key,[["q","text","اسم الحساب أو كوده"],["mv","text","المرجع أو البيان أو الطرف"],["cur","sel","العملة",["",...S.curs]],["acct","sel","الحساب",[["","كل الحسابات"],...accountsInFilter.map(a=>[String(a.id),accountLabel(a)+" ("+cur_(a)+")"])]],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["dir","sel","نوع الحركة",[["","الكل"],["in","وارد (مدين)"],["out","صادر (دائن)"]],false,1],["bal1","num","الرصيد من",null,false,1],["bal2","num","الرصيد إلى",null,false,1]])+
  '<section class="card factory-cash-tree"><div class="factory-panel-head"><b>الأرصدة حسب الحساب الرئيسي</b><span>'+roots.length+' حسابات رئيسية</span></div><div class="factory-bank-tree">'+(roots.map(a=>row(a,0)).join("")||'<div class="mu">لا توجد حسابات نقدية مطابقة</div>')+'</div><div class="factory-cash-totals"><b>'+(LANGEN?"Totals by currency (kept separate)":"إجمالي كل عملة (لا تُجمع العملات المختلفة معًا)")+'</b>'+totalsHtml+(visibleTotalByCurrency.has("EGP")||!currency?'<div class="row sp"><span>'+(LANGEN?"Total EGP equivalent":"إجمالي المعادل بالجنيه المصري")+'</span><b>'+f(visibleTotalEgp)+' '+(LANGEN?"EGP":"ج.م")+'</b></div>':"")+'</div></section>'+
  '<section class="card factory-cash-movements"><div class="factory-panel-head"><b>حركة الحساب</b><span>حسب الفترة والحساب المحددين</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered factory-summary-cash-movements" data-summary-kind="cash-movements"><thead><tr><th>التاريخ</th><th>المرجع</th><th>الحساب</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th class="factory-action-column">التفاصيل</th></tr></thead><tbody>'+(movementRows||'<tr><td colspan="8" class="mu">لا توجد حركات نقدية مطابقة للفترة المحددة</td></tr>')+'</tbody></table></div></section>';
};
function factoryCoaChildren(id){return (S.accts||[]).filter(a=>String(a.parentId||"")===String(id));}
function factoryCoaTreeBalance(a,seen){seen=seen||new Set();if(seen.has(String(a.id)))return 0;seen.add(String(a.id));return bal(a.id,"",S.per.to)+factoryCoaChildren(a.id).reduce((sum,ch)=>sum+factoryCoaTreeBalance(ch,seen),0);}
vCoa=function(){
 const key="coa",query=fv(key,"q")||"",selectedType=fv(key,"t")||"",currency=fv(key,"cur")||"";
 const zeroMode=fv(key,"zero");
 const keepByBalance=a=>{if(!zeroMode)return true;const v=factoryCoaTreeBalance(a);return zeroMode==="hide"?Math.abs(v)>.005:Math.abs(v)<=.005;};
 const hasMatch=a=>ci(a.name,query)||ci(a.code,query)||factoryCoaChildren(a.id).some(hasMatch);
 const rootsFor=type=>(S.accts||[]).filter(a=>a.t===type&&(!a.parentId||!ac_(a.parentId).id)&&(!currency||cur_(a)===currency)&&(!query||hasMatch(a))&&keepByBalance(a)).sort((a,b)=>String(a.code||"").localeCompare(String(b.code||""),"en"));
 const renderNode=(a,depth)=>{const kids=factoryCoaChildren(a.id).filter(ch=>(!currency||cur_(ch)===currency)&&(!query||hasMatch(ch))),closed=(localStorage.getItem("factory-account-collapsed:"+a.id)||"1")==="1",label=factoryEsc(accountLabel(a));return '<tr><td style="padding-inline-start:'+(10+depth*22)+'px">'+(kids.length?'<button type="button" class="g account-tree-toggle" title="إظهار أو إخفاء الحسابات الفرعية" aria-label="إظهار أو إخفاء الحسابات الفرعية لـ '+label+'" aria-expanded="'+String(!closed)+'" onclick="toggleAccountTree('+jsArg(String(a.id))+')">'+(closed?"▸":"▾")+'</button> ':'')+label+'</td><td>'+factoryEsc(cur_(a))+'</td><td>'+lk(cf(a,factoryCoaTreeBalance(a)),'drillAcct('+Number(a.id)+')')+'</td><td>'+(can("edit")?'<button type="button" class="g" title="تعديل الحساب" aria-label="تعديل الحساب" onclick="editAcc('+jsArg(String(a.id))+')">✎</button>'+(a.active===false?'<button type="button" class="g" title="إعادة تفعيل الحساب" aria-label="إعادة تفعيل الحساب" onclick="accountToggleActive('+jsArg(String(a.id))+',true)">تفعيل</button>':'<button type="button" class="g" title="إيقاف الحساب" aria-label="إيقاف الحساب" onclick="accountToggleActive('+jsArg(String(a.id))+',false)">إيقاف</button>'):'—')+'</td></tr>'+(closed?"":kids.map(ch=>renderNode(ch,depth+1)).join(""));};
 const sections=Object.keys(TT).filter(type=>!selectedType||selectedType===type).map(type=>{const roots=rootsFor(type);return roots.length?'<section class="factory-coa-section"><h3>'+TT[type]+'</h3><div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>اسم الحساب</th><th>العملة</th><th>الرصيد الإجمالي</th><th>الإجراءات</th></tr></thead><tbody>'+roots.map(a=>renderNode(a,0)).join("")+'</tbody></table></div></section>':"";}).join("");
 const balances=(S.accts||[]).filter(a=>(!query||hasMatch(a))&&(!selectedType||a.t===selectedType)&&(!currency||cur_(a)===currency)).map(a=>{const value=bal(a.id,"",S.per.to),assetDebit="AX".includes(a.t),debit=assetDebit?Math.max(0,value):Math.max(0,-value),credit=assetDebit?Math.max(0,-value):Math.max(0,value);return {a,debit,credit,value};}).filter(x=>x.debit>.005||x.credit>.005).sort((a,b)=>String(a.a.code||"").localeCompare(String(b.a.code||""),"en"));
 const debitTotal=balances.reduce((n,x)=>n+x.debit,0),creditTotal=balances.reduce((n,x)=>n+x.credit,0),balanced=Math.abs(debitTotal-creditTotal)<=.02;
 const trialRows=U(balances,x=>'<tr><td>'+factoryEsc(accountLabel(x.a))+'</td><td class="factory-ledger-number">'+(x.debit>.005?f(x.debit):"—")+'</td><td class="factory-ledger-number">'+(x.credit>.005?f(x.credit):"—")+'</td><td class="factory-ledger-number">'+f(Math.abs(x.value))+' '+(x.debit>.005?"مدين":x.credit>.005?"دائن":"")+'</td></tr>');
 return ph(N.coa,(can("edit")?'<button type="button" class="new" onclick="accForm()">+ حساب جديد</button>':'')+'<button type="button" class="g" onclick="go(\'statements\')">القوائم المالية</button><button type="button" class="g" onclick="exportTrialBalance()">تصدير ميزان المراجعة</button>')+fbar(key,[["q","text","اسم أو كود الحساب"],["t","sel","النوع",[["","الكل"],...Object.keys(TT).map(x=>[x,TT[x]])]],["cur","sel","العملة",["",...S.curs]],["zero","sel","الأرصدة الصفرية",[["","الكل"],["hide","إخفاء"],["only","إظهار الصفرية فقط"]],false,1]])+(sections||'<div class="card mu">لا توجد حسابات مطابقة لخيارات البحث.</div>')+
  '<section class="card factory-trial-balance"><div class="factory-panel-head"><b>ميزان المراجعة</b><span>كما في '+dfm(S.per.to)+'</span></div><div class="factory-table-scroll"><table id="factory-trial-balance-table" class="l factory-custom-filtered"><thead><tr><th>اسم الحساب</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead><tbody>'+(trialRows||'<tr><td colspan="4" class="mu">لا توجد أرصدة في الفترة الحالية</td></tr>')+'</tbody><tfoot><tr><th>الإجمالي</th><th>'+f(debitTotal)+'</th><th>'+f(creditTotal)+'</th><th>'+(balanced?"متوازن":"فرق "+f(debitTotal-creditTotal))+'</th></tr></tfoot></table></div><div class="row factory-trial-totals"><b>إجمالي المدين: '+f(debitTotal)+' ج.م</b><b>إجمالي الدائن: '+f(creditTotal)+' ج.م</b><span class="factory-status-chip '+(balanced?"is-paid":"is-unpaid")+'">'+(balanced?"متوازن":"غير متوازن")+'</span></div></section>';
};
let factoryProductionSelection="";
function showProductionDetails(id){poView(id);}
function renderProductionDetails(o){
 const materials=(o.mats||[]).map(m=>{const item=it_(m.iid)||{},warehouseId=m.wh||item.wh||0,cost=Number(m.cost)||((item.id?avAt(item,warehouseId):0)*(Number(m.qty)||0));return '<tr><td class="factory-warehouse-column">'+factoryEsc(warehouseId?whPath(warehouseId):"—")+'</td><td>'+factoryEsc(item.name||"صنف غير موجود")+'</td><td>'+qf(m.qty||0)+' '+factoryEsc(item.unit||"")+'</td><td>'+f(cost)+'</td></tr>';}).join("");
 const extras=(o.x||[]).map(x=>'<tr><td>—</td><td>'+factoryEsc(an(x.a))+' — '+factoryEsc(x.note||"تكلفة إضافية")+'</td><td>—</td><td>'+f(x.amt||0)+'</td></tr>').join("");
 const purchases=(S.docs||[]).filter(d=>d.t==="pur"&&String(d.dest)===String(o.id)).map(d=>'<tr><td>مشتريات</td><td>فاتورة شراء '+factoryEsc(d.no)+'</td><td>—</td><td>'+f(d.total)+'</td></tr>').join("");
 const quantity=Number(o.st)===2?(o.rec||[]).reduce((n,r)=>n+(Number(r.qty)||0),0):poQty(o);
 return '<section class="card factory-production-detail"><div class="factory-panel-head"><b>تفاصيل المواد والتكاليف — '+factoryEsc(o.no)+'</b><span>'+factoryEsc(pnm(o))+' · '+qf(quantity)+' قطعة</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th class="factory-warehouse-column">المخزن الفرعي</th><th>الصنف / بند التكلفة</th><th>الكمية المصروفة</th><th>التكلفة (ج.م)</th></tr></thead><tbody>'+(materials+extras+purchases||'<tr><td colspan="4" class="mu">لا توجد مواد أو تكاليف مسجلة لهذا الأمر</td></tr>')+'</tbody></table></div><div class="row factory-production-actions">'+(can("edit")?(o.st==0?'<button type="button" onclick="adv('+jsArg(String(o.id))+')">بدء التنفيذ</button>':o.st==1?'<button type="button" onclick="rcvForm('+jsArg(String(o.id))+')">تسليم للمخزن</button>':'')+'<button type="button" class="g" onclick="xForm('+jsArg(String(o.id))+')">إضافة تكلفة غير مخزونة</button>':'')+'<button type="button" class="g" onclick="poLb('+jsArg(String(o.id))+')">طباعة باركود</button><button type="button" class="g" onclick="poPrint('+jsArg(String(o.id))+')">طباعة الأمر</button><button type="button" class="g" onclick="poView('+jsArg(String(o.id))+')">تفاصيل الأمر كاملة</button></div></section>';
}
const factoryBarcodeIcon='<svg class="factory-barcode-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 4v16M6 4v16M9 4v10M12 4v16M15 4v16M18 4v10M21 4v16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/></svg>';
vProd=function(){
 const key="prod",query=fv(key,"q");
 const orders=[...(S.po||[])].filter(o=>(!query||ci(o.no,query)||ci(pnm(o),query)||ci(o.desc,query))&&(!fv(key,"st")||String(o.st)===String(fv(key,"st")))&&fin(key,o.date)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(Number(b.ts)||0)-(Number(a.ts)||0));
 const rows=U(orders,o=>{
  const quantity=o.st==2?(o.rec||[]).reduce((n,r)=>n+(Number(r.qty)||0),0):poQty(o),status=["جديد","قيد التنفيذ","مكتمل"][Number(o.st)]||"غير محدد";
  const actions='<button type="button" class="g" title="عرض تفاصيل المواد والتكاليف" aria-label="عرض تفاصيل المواد والتكاليف" onclick="showProductionDetails('+jsArg(String(o.id))+')">◉</button><button type="button" class="g" title="طباعة باركود الأمر" aria-label="طباعة باركود الأمر" onclick="poLb('+jsArg(String(o.id))+')">' + factoryBarcodeIcon + '</button><button type="button" class="g" title="طباعة أمر الإنتاج" aria-label="طباعة أمر الإنتاج" onclick="poPrint('+jsArg(String(o.id))+')">▣</button>'+
   (can("edit")?(o.st==0?'<button type="button" title="بدء التنفيذ" aria-label="بدء التنفيذ" onclick="adv('+jsArg(String(o.id))+')">▶</button>':o.st==1?'<button type="button" title="تسليم للمخزن" aria-label="تسليم للمخزن" onclick="rcvForm('+jsArg(String(o.id))+')">⇩</button>':'')+'<button type="button" class="g" title="إضافة تكلفة غير مخزونة" aria-label="إضافة تكلفة غير مخزونة" onclick="xForm('+jsArg(String(o.id))+')">＋</button><button type="button" class="g" title="تعديل أمر الإنتاج" aria-label="تعديل أمر الإنتاج" onclick="editPO('+jsArg(String(o.id))+')">✎</button>':'')+
   (can("del")?'<button type="button" class="d" title="تراجع آمن عن أمر الإنتاج" aria-label="تراجع آمن عن أمر الإنتاج" onclick="delRef('+jsArg("po")+','+jsArg(String(o.id))+')">↶</button>':'');
  return '<tr><td>'+factoryEsc(sd(o))+'</td><td dir="ltr">'+factoryEsc(o.no)+'</td><td>'+factoryEsc(pnm(o))+'</td><td>'+qf(quantity)+'</td><td>'+factoryEsc(whPath(o.wh))+'</td><td>'+factoryEsc((o.mats||[]).map(m=>(it_(m.iid)||{}).name).filter(Boolean).join(" · ")||"—")+'</td><td><span class="factory-status-chip '+(o.st==2?"is-paid":o.st==1?"is-partial":"is-unpaid")+'">'+status+'</span></td><td class="factory-row-actions">'+actions+'</td></tr>';
 });
 const selected=orders.find(o=>String(o.id)===String(factoryProductionSelection))||(orders.length?orders[0]:null);
 if(selected)factoryProductionSelection=String(selected.id);
 return ph(N.prod,(can("edit")?'<button type="button" class="new" onclick="poForm()">+ أمر إنتاج جديد</button>':'')+'<button type="button" class="g" onclick="exportActiveTable()">تصدير Excel</button>')+
  fbar(key,[["q","text","رقم الأمر أو الصنف أو البيان"],["st","sel","الحالة",[["","الكل"],["0","جديد"],["1","قيد التنفيذ"],["2","مكتمل"]]],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["wh","sel","المخزن",[["","كل المخازن"],...(S.wh||[]).map(w=>[String(w.id),whPath(w.id)])],false,1]])+
  '<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ</th><th>رقم الأمر</th><th>الصنف النهائي</th><th>الكمية المطلوبة / المستلمة</th><th>المخزن</th><th>المواد</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="8" class="mu">لا توجد أوامر إنتاج مطابقة</td></tr>')+'</tbody></table></div>'+
  '';
};
vStock=function(){
 const x=SF,wids=x.wh?[+x.wh,...whDescendants(+x.wh).map(w=>+w.id)]:null;
 const quantity=item=>wids?wids.reduce((n,id)=>n+stockAt(item,id),0):tq(item);
 const value=item=>wids?wids.reduce((n,id)=>n+stockValueAt(item,id),0):Number(item.val)||0;
 const matches=item=>!x.nm||ci(item.name,x.nm)||ci(item.sku,x.nm)||ci(item.model,x.nm)||(S.codes||[]).some(code=>String(code.iid)===String(item.id)&&ci(code.code,x.nm))||ci(item.barcode,x.nm);
 const inGroup=item=>!x.grp||String(item.groupId||"")===String(x.grp);
 const items=(S.items||[]).filter(item=>(!wids||quantity(item)!==0||wids.includes(Number(item.wh)))&&matches(item)&&inGroup(item)&&(x.b1===""||Number(item.buy)>=Number(x.b1))&&(x.b2===""||Number(item.buy)<=Number(x.b2))&&(x.q1===""||quantity(item)>=Number(x.q1))&&(x.q2===""||quantity(item)<=Number(x.q2))).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"ar"));
 const locations=item=>{
  let found=(S.wh||[]).filter(warehouse=>(!wids||wids.includes(Number(warehouse.id)))&&stockAt(item,warehouse.id)>.0001);
  if(!found.length&&item.wh){const fallback=S.wh.find(warehouse=>Number(warehouse.id)===Number(item.wh));if(fallback)found=[fallback];}
  const roots=[...new Map(found.map(warehouse=>{let node=warehouse,seen=new Set();while(node?.parentId&&!seen.has(String(node.id))){seen.add(String(node.id));const parent=S.wh.find(candidate=>String(candidate.id)===String(node.parentId));if(!parent)break;node=parent;}return [String(node?.id||warehouse.id),node||warehouse];})).values()];
  return {main:roots.map(warehouse=>warehouse.name).join("، ")||"—",sub:found.filter(warehouse=>roots.some(root=>String(root.id)!==String(warehouse.id))).map(warehouse=>whPath(warehouse.id)).join("، ")||"—"};
 };
 const rows=items.map(item=>{
  const qty=quantity(item),amount=value(item),location=locations(item),unitCost=qty>.0001?amount/qty:av(item);
  const search=[item.name,item.sku,item.model,item.barcode,...(S.codes||[]).filter(code=>String(code.iid)===String(item.id)).map(code=>code.code),location.main,location.sub].filter(Boolean).join(" ");
  return '<tr data-factory-search-text="'+factoryEsc(search)+'"><td>'+factoryEsc(item.name||"—")+'</td><td>'+factoryEsc(location.main)+'</td><td>'+factoryEsc(location.sub)+'</td><td>'+factoryEsc(item.unit||"—")+'</td><td class="factory-ledger-number">'+qf(qty)+'</td><td class="factory-ledger-number">'+f(unitCost)+'</td><td class="factory-ledger-number">'+f(amount)+'</td><td class="factory-row-actions"><button type="button" class="g" title="عرض توزيع المخزون" aria-label="عرض توزيع المخزون" onclick="showWarehouseBalances('+Number(item.id)+')">◉</button><button type="button" class="g" title="عرض حركة الصنف" aria-label="عرض حركة الصنف" onclick="drillItem('+Number(item.id)+')">↗</button>'+(can("edit")?'<button type="button" class="g" title="تعديل الصنف" aria-label="تعديل الصنف" onclick="itemForm('+Number(item.id)+')">✎</button>':'')+'</td></tr>';
 }).join("");
 const filter='<div class="card factory-stock-filter"><div class="factory-stock-filter-main"><label>بحث في الصنف أو الكود<input type="search" value="'+factoryEsc(x.nm||"")+'" placeholder="اسم الصنف أو الكود أو الباركود" onchange="SF.nm=this.value;render()"></label><label>المخزن<select onchange="SF.wh=this.value;render()"><option value="">كل المخازن</option>'+U(S.wh||[],warehouse=>'<option value="'+Number(warehouse.id)+'" '+(String(x.wh)===String(warehouse.id)?"selected":"")+'>'+factoryEsc(whPath(warehouse.id))+'</option>')+'</select></label><label>مجموعة الأصناف<select onchange="SF.grp=this.value;render()"><option value="">كل المجموعات</option>'+U(S.itemGroups||[],group=>'<option value="'+Number(group.id)+'" '+(String(x.grp)===String(group.id)?"selected":"")+'>'+factoryEsc(group.name)+'</option>')+'</select></label><button type="button" class="g" onclick="resetStockFilters()">× مسح</button></div><details class="factory-stock-advanced"><summary>فلاتر إضافية (سعر الشراء والكمية)</summary><div class="factory-stock-filter-extra"><label>سعر الشراء من<input type="number" value="'+factoryEsc(x.b1)+'" onchange="SF.b1=this.value;render()"></label><label>سعر الشراء إلى<input type="number" value="'+factoryEsc(x.b2)+'" onchange="SF.b2=this.value;render()"></label><label>الكمية من<input type="number" value="'+factoryEsc(x.q1)+'" onchange="SF.q1=this.value;render()"></label><label>الكمية إلى<input type="number" value="'+factoryEsc(x.q2)+'" onchange="SF.q2=this.value;render()"></label></div></details></div>';
 return ph(N.stock,(can("edit")?'<button type="button" class="g" onclick="recalc()">إعادة احتساب المخزون</button><button type="button" class="g" onclick="manualStockMoveForm()">حركة مخزون يدوية / تحويل بين مخزنين</button><button type="button" class="g" onclick="woForm()">تسجيل هالك</button><button type="button" class="g" onclick="wForm()">+ مخزن فرعي</button><button type="button" class="new" onclick="itemForm(0)">+ صنف جديد</button>':'')+'<button type="button" class="g" onclick="printAllStockLabels()">طباعة ملصقات الباركود</button><button type="button" class="g" onclick="stockScanOpen()">مسح باركود</button><button type="button" class="g" onclick="stockMovementChooser()">عرض حركة الصنف</button>')+filter+
 '<section class="card factory-stock-table-card"><div class="factory-panel-head"><b>رصيد المخزون</b><span>يظهر المخزن الرئيسي والفرعي الفعليان</span></div><div class="factory-table-scroll"><table class="l factory-custom-filtered factory-stock-table factory-summary-stock" data-summary-kind="stock"><thead><tr><th>الصنف</th><th>المخزن الرئيسي</th><th>المخزن الفرعي</th><th>الوحدة</th><th>الكمية</th><th>تكلفة الوحدة</th><th>قيمة المخزون</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="8" class="mu">لا توجد أصناف مطابقة لخيارات البحث</td></tr>')+'</tbody></table></div></section>';
};
Object.assign(EN,{
 "تسجيل هالك":"Record inventory write-off","+ صنف جديد":"+ New item","بحث في الصنف أو الكود":"Search item or code",
 "اسم الصنف أو الكود أو الباركود":"Item name, code or barcode","فلاتر إضافية (سعر الشراء والكمية)":"Additional filters (purchase price and quantity)",
 "سعر الشراء من":"Purchase price from","سعر الشراء إلى":"Purchase price to","الكمية من":"Quantity from","الكمية إلى":"Quantity to",
 "رصيد المخزون":"Inventory balance","يظهر المخزن الرئيسي والفرعي الفعليان":"Shows actual main and sub-warehouses",
 "المخزن الرئيسي":"Main warehouse","المخزن الفرعي":"Sub-warehouse","تكلفة الوحدة":"Unit cost","قيمة المخزون":"Inventory value",
 "إجمالي قيمة المخزون":"Total inventory value","عرض توزيع المخزون":"View stock distribution","عرض حركة الصنف":"View item movements",
 "تعديل الصنف":"Edit item","إعادة احتساب المخزون":"Recalculate inventory","طباعة ملصقات الباركود":"Print barcode labels","مسح باركود":"Scan barcode"
});
function printAllStockLabels(){
 const labelsToPrint=[];
 (S.items||[]).forEach(item=>{const variants=Object.keys(item.st||{});if(!variants.length)variants.push("-");variants.forEach(variant=>{const qty=Number((item.st||{})[variant])||0;labelsToPrint.push({c:codeFor(item.id,variant),t:item.name,s:[item.model,variant!=="-"?variant:"",qf(qty)+" "+(item.unit||"وحدة")].filter(Boolean).join(" · ")});});});
 if(!labelsToPrint.length){toast("لا توجد أصناف لطباعة ملصقاتها");return;}
 Promise.resolve(sv()).then(()=>labels(labelsToPrint));
}
let FACTORY_STOCK_SCAN_STREAM=null,FACTORY_STOCK_SCAN_ACTIVE=false;
function stockScanStop(){FACTORY_STOCK_SCAN_ACTIVE=false;if(FACTORY_STOCK_SCAN_STREAM){FACTORY_STOCK_SCAN_STREAM.getTracks().forEach(track=>track.stop());FACTORY_STOCK_SCAN_STREAM=null;}const video=$("#stock-scan-video");if(video)video.srcObject=null;}
function stockScanOpen(){stockScanStop();sh('<div class="ph"><h3>مسح باركود صنف المخزون</h3><button type="button" class="g" onclick="stockScanStop();cl()">إغلاق</button></div><div class="card"><p class="mu">وجّه الكاميرا إلى الباركود أو اكتب الكود يدويًا للبحث في الأصناف.</p><div class="row"><input id="stock-scan-code" dir="ltr" placeholder="كود الصنف أو الباركود"><button type="button" onclick="stockScanFind()">بحث</button><button type="button" class="g" onclick="stockScanCamera()">تشغيل الكاميرا</button></div><video id="stock-scan-video" playsinline muted style="display:none;width:100%;max-height:320px;border-radius:10px;background:#000"></video><p id="stock-scan-status" class="mu" role="status">الكاميرا اختيارية؛ يمكنك إدخال الكود يدويًا.</p></div>');}
function stockScanFind(){const code=String($("#stock-scan-code")?.value||"").trim();if(!code){toast("اكتب أو امسح كود الصنف أولًا");return;}const match=(S.codes||[]).find(x=>String(x.code||"").toLowerCase()===code.toLowerCase()),item=(S.items||[]).find(x=>String(x.sku||"").toLowerCase()===code.toLowerCase()||String(x.barcode||"").toLowerCase()===code.toLowerCase())||(match?it_(match.iid):null);if(!item){toast("لم يتم العثور على صنف بهذا الباركود");return;}stockScanStop();drillItem(item.id);}
async function stockScanCamera(){
 if(!window.BarcodeDetector||!navigator.mediaDevices?.getUserMedia){const status=$("#stock-scan-status");if(status)status.textContent="هذا المتصفح لا يدعم المسح بالكاميرا؛ اكتب الباركود يدويًا.";return;}
 try{stockScanStop();const video=$("#stock-scan-video"),status=$("#stock-scan-status");FACTORY_STOCK_SCAN_STREAM=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});FACTORY_STOCK_SCAN_ACTIVE=true;video.srcObject=FACTORY_STOCK_SCAN_STREAM;video.style.display="block";await video.play();if(status)status.textContent="جارٍ البحث عن الباركود...";const detector=new BarcodeDetector();const detect=async()=>{if(!FACTORY_STOCK_SCAN_ACTIVE||!video.isConnected){stockScanStop();return;}try{const found=await detector.detect(video);if(found.length){const input=$("#stock-scan-code");if(input)input.value=found[0].rawValue;stockScanStop();stockScanFind();return;}}catch(error){}if(FACTORY_STOCK_SCAN_ACTIVE)setTimeout(detect,250);};detect();}
 catch(error){stockScanStop();const status=$("#stock-scan-status");if(status)status.textContent="تعذر فتح الكاميرا. راجع إذن الكاميرا أو أدخل الكود يدويًا.";}
}
function stockMovementChooser(){sh('<h3>عرض حركة صنف</h3><label>اختر الصنف</label><select id="stock-movement-item">'+U(S.items||[],item=>'<option value="'+factoryEsc(item.id)+'">'+factoryEsc(item.name+' — '+(item.sku||''))+'</option>')+'</select><div class="row"><button type="button" onclick="openStockMovement()">عرض الحركة</button>'+bk+'</div>');}
function openStockMovement(){const id=Number($("#stock-movement-item")?.value);if(!id){toast("اختر صنفًا أولًا");return;}drillItem(id);}
vSet=function(){
 const groups=[
  {title:"إعدادات الشركة",items:[["company","بيانات الشركة","bizForm()"]]},
  {title:"إدارة الحسابات والموارد",items:[["coa","شجرة الحسابات","go('coa')"],["warehouse","مخازن فرعية","wForm()"],["employee","الموظفون والصلاحيات","go('emp')"],["customize","شاشات القائمة الجانبية","go('screens')"],["sidebar","ترتيب القائمة الجانبية","sidebarOrderForm()"],["layout","ترتيب العرض","layoutForm()"]]},
  {title:"الأدوات والمظهر",items:[["appearance","الألوان والمظهر","factoryAppearance()"]]},
  {title:"الأدوات والملفات",items:[["print","قوالب الطباعة","tplForm()"],["import","استيراد من Excel","impForm()"]]},
  {title:"التسعير",items:[["margin","هامش الربح المقترح","pctForm()"]]}
 ];
 if(canManageManagerImport())groups[3].items.push(["manager","استيراد Manager.io","managerImportForm()"]);
 if(canInstall()&&!isStandalone())groups[3].items.push(["install","تثبيت التطبيق","promptInstall()"]);
 const tile=t=>'<button type="button" class="tile" onclick="'+t[2]+'"><span class="tile-ico" style="--icon-color:'+icoColor(t[0])+'">'+ico(t[0])+'</span><span>'+t[1]+'</span></button>';
 return ph(N.set)+'<div class="factory-settings-groups">'+groups.map(group=>'<section class="factory-settings-group"><h3>'+group.title+'</h3><div class="tiles">'+U(group.items,tile)+'</div></section>').join('')+'</div>';
};
vParty=function(isCustomer){
 const key=isCustomer?"cust":"supp",query=fv(key,"q"),balanceFilter=fv(key,"b");
 const govFilter=fv(key,"gov"),typeFilter=fv(key,"tp"),stateFilter=fv(key,"act");
 const govList=[...new Set((S.partners||[]).map(p=>String(p.gov||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ar"));
 const people=(S.partners||[]).filter(p=>(isCustomer?p.c:p.s)&&(!query||ci(p.name,query)||ci(partyPhone(p),query)||ci(p.gov,query)||ci(p.city,query))&&(!balanceFilter||(balanceFilter==="lo"?supplierShownBalance(p,!isCustomer)>.005:balanceFilter==="er"?supplierShownBalance(p,!isCustomer)<-.005:Math.abs(supplierShownBalance(p,!isCustomer))<=.005))&&(!govFilter||String(p.gov||"")===govFilter)&&(!typeFilter||(p.type||"r")===typeFilter)&&(!stateFilter||(stateFilter==="on"?(p.active!==false&&p.is_active!==false&&p.status!=="inactive"):(p.active===false||p.is_active===false||p.status==="inactive"))));
 people.sort((a,b)=>supplierShownBalance(b,!isCustomer)-supplierShownBalance(a,!isCustomer)||String(a.name||"").localeCompare(String(b.name||""),"ar"));
 const rows=U(people,p=>{
  const status=p.active===false||p.is_active===false||p.status==="inactive"?"موقوف":p.active===true||p.is_active===true||p.status==="active"?"نشط":"—";
  return '<tr><td>'+factoryEsc(p.name||"—")+'</td><td dir="ltr">'+factoryEsc(partyPhone(p)||"—")+'</td><td>'+(p.type==="w"?"جملة":"قطاعي")+'</td><td>'+lk(btxt(supplierShownBalance(p,!isCustomer)),'drillPartner('+Number(p.id)+')')+'</td><td><span class="factory-partner-status '+(status==="نشط"?"active":status==="موقوف"?"inactive":"")+'">'+status+'</span></td><td class="factory-row-actions"><button type="button" class="g" title="عرض البيانات وكشف الحساب" aria-label="عرض البيانات وكشف الحساب" onclick="partyView('+Number(p.id)+')">عرض</button>'+(can("edit")?'<button type="button" class="g" title="تعديل البيانات" aria-label="تعديل البيانات" onclick="pForm('+(isCustomer?1:0)+','+Number(p.id)+')">✎</button>':'')+'</td></tr>';
 });
 return ph(isCustomer?"العملاء":"الموردون",(can("edit")?'<button type="button" class="new" onclick="pForm('+(isCustomer?1:0)+')">+ '+(isCustomer?"عميل جديد":"مورد جديد")+'</button>':'')+'<button type="button" class="g" onclick="exportPartnerTable()">تصدير Excel</button>')+fbar(key,[["q","text","الاسم / الموبايل / المحافظة / المدينة"],["b","sel","الرصيد",[["","الكل"],["lo","مستحق للشركة"],["er","مستحق للطرف"],["z","متزن"]]],["gov","sel","المحافظة",[["","كل المحافظات"],...govList.map(g=>[g,g])],false,1],["tp","sel","نوع التعامل",[["","الكل"],["r","قطاعي"],["w","جملة"]],false,1],["act","sel","الحالة",[["","الكل"],["on","نشط"],["off","موقوف"]],false,1]])+unlinkedPartyReview()+'<div class="factory-table-scroll"><table id="factory-partner-table" class="l factory-custom-filtered factory-summary-partners" data-summary-kind="partners"><thead><tr><th>الاسم</th><th>الموبايل</th><th>نوع التعامل</th><th>الرصيد</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6" class="mu">لا توجد بيانات مطابقة</td></tr>')+'</tbody></table></div>';
};
vJe=function(){
 const key="je",query=fv(key,"q"),from=fv(key,"from"),to=fv(key,"to");
 const entries=[...(S.je||[])].filter(j=>{const ledger=(S.L||[]).filter(l=>l.src==="je"&&(j.id?String(l.rid)===String(j.id):l.ref===j.no)),date=j.date||j.d||(j.ts?lday(new Date(j.ts)):""),search=[j.no,j.desc,...ledger.map(l=>an(l.a)),...ledger.map(l=>l.desc)].join(" ");const dr=ledger.reduce((n,l)=>n+(Number(l.dr)||0),0),cr=ledger.reduce((n,l)=>n+(Number(l.cr)||0),0),bal=Math.abs(dr-cr)<=.005;
  const balFilter=fv(key,"bal"),minAmt=fv(key,"amt1");
  return (!query||ci(search,query))&&(!from||date>=from)&&(!to||date<=to)&&(!balFilter||(balFilter==="ok"?bal:!bal))&&(!minAmt||dr>=Number(minAmt));}).sort((a,b)=>String(b.date||b.d||"").localeCompare(String(a.date||a.d||""))||(Number(b.ts)||0)-(Number(a.ts)||0));
 const rows=U(entries,j=>{const ledger=(S.L||[]).filter(l=>l.src==="je"&&(j.id?String(l.rid)===String(j.id):l.ref===j.no)),debit=ledger.reduce((n,l)=>n+(Number(l.dr)||0),0),credit=ledger.reduce((n,l)=>n+(Number(l.cr)||0),0),balanced=Math.abs(debit-credit)<=.005,status=j.manager_read_only?"سجل تاريخي":balanced?"متوازن":"غير متوازن";return '<tr><td>'+factoryEsc(sd(j))+'</td><td dir="ltr">'+factoryEsc(j.no||"—")+'</td><td>'+factoryEsc(j.desc||"—")+'</td><td class="factory-ledger-number">'+f(debit)+'</td><td class="factory-ledger-number">'+f(credit)+'</td><td><span class="factory-status-chip '+(balanced?"is-paid":"is-unpaid")+'">'+status+'</span></td><td class="factory-row-actions">'+(j.id?'<button type="button" class="g" title="عرض تفاصيل القيد" aria-label="عرض تفاصيل القيد" onclick="openRef('+jsArg("je")+','+Number(j.id)+')">◉</button>':'')+(can("edit")&&j.id&&!j.manager_read_only?'<button type="button" class="g" title="تعديل القيد" aria-label="تعديل القيد" onclick="editJ('+Number(j.id)+')">✎</button>':'')+(can("del")&&j.id&&!j.manager_read_only?'<button type="button" class="d" title="تراجع عن القيد" aria-label="تراجع عن القيد" onclick="delRef('+jsArg("je")+','+Number(j.id)+')">↶</button>':'')+'</td></tr>';});
 return ph(N.je,(can("edit")?'<button type="button" class="new" onclick="jForm()">+ قيد يومية</button>':'')+'<button type="button" class="g" onclick="exportActiveTable()">تصدير Excel</button>')+fbar(key,[["q","text","رقم القيد أو البيان أو الحساب"],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["bal","sel","التوازن",[["","الكل"],["ok","متوازن"],["bad","غير متوازن"]],false,1],["amt1","num","الحد الأدنى للمبلغ",null,false,1]])+'<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ</th><th>رقم القيد</th><th>البيان</th><th>إجمالي المدين</th><th>إجمالي الدائن</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="7" class="mu">لا توجد قيود مطابقة</td></tr>')+'</tbody></table></div>';
};
saveJ=function(){
 if(+$("#j2").value||+$("#j3").value)jAdd();
 if(!J.lines.length){toast("أضف سطرًا واحدًا على الأقل للقيد");return;}
 if(Math.abs(jt("dr")-jt("cr"))>.005){toast("القيد غير متوازن: إجمالي المدين يجب أن يساوي إجمالي الدائن");return;}
 if(!guard())return;
 const old=J.edit?S.je.find(x=>x.id==J.edit):null,d=$("#jd").value||td(),id=old?old.id:uid(),no=old?old.no:"JE-"+pad(S.je.length+1),ts=old?old.ts:Date.now(),oldLedger=old?S.L.filter(x=>String(x.rid)===String(old.id)&&x.src==="je").map(x=>({...x})):[];
 if(old){rev(old.id,"je");S.je=S.je.filter(x=>x!==old);}
 if(!post(d,no,$("#j0").value,J.lines,"je",id,ts)){if(old){S.L.push(...oldLedger);S.je.push(old);}toast("تعذر ترحيل القيد؛ لم يتم حفظ أي تعديل");return;}
 S.je.push({id,no,date:d,ts,desc:$("#j0").value});sv();toast(old?"تم تعديل القيد":"تم حفظ القيد");cl();
};
vEmp=function(){
 const key="emp",query=fv(key,"q"),employees=(S.emp||[]).filter(e=>!query||ci(e.name,query)||ci(e.username,query)||ci(e.p1,query)||ci(e.p2,query));
 const rows=U(employees,e=>'<tr><td>'+factoryEsc(e.name||"—")+'</td><td dir="ltr">'+factoryEsc(e.username||"بدون حساب دخول")+'</td><td>'+factoryEsc((e.perm||[]).map(p=>N[p]||(p==="edit"?"تعديل المستندات":p==="del"?"حذف الحركات":p)).join(" · ")||"—")+'</td><td>'+(can("edit")?'<button type="button" class="g" title="عرض الموظف وتعديل بياناته" aria-label="عرض الموظف وتعديل بياناته" onclick="employeeView('+Number(e.id)+')">عرض</button><button type="button" class="g" title="تعديل الموظف والصلاحيات" aria-label="تعديل الموظف والصلاحيات" onclick="eForm('+Number(e.id)+')">✎</button>':'—')+'</td></tr>');
 return ph(N.emp,(can("edit")?'<button type="button" class="new" onclick="eForm()">+ موظف جديد</button>':'')+'<button type="button" class="g" onclick="exportEmployeeTable()">تصدير Excel</button>')+'<p class="mu">قوالب الصلاحيات وتحديد كل الشاشات متاحة داخل نموذج الموظف.</p>'+fbar(key,[["q","text","اسم الموظف أو اسم الدخول أو الهاتف"]])+'<div class="factory-table-scroll"><table id="factory-employee-table" class="l factory-custom-filtered"><thead><tr><th>الموظف</th><th>اسم الدخول</th><th>الشاشات المسموحة</th><th>الإجراءات</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" class="mu">لا يوجد موظفون مطابقون</td></tr>')+'</tbody></table></div>';
};
function employeeView(id){const e=(S.emp||[]).find(x=>String(x.id)===String(id));if(!e)return;sh('<div class="ph"><h3>'+factoryEsc(e.name)+'</h3><div class="row">'+(can("edit")?'<button type="button" onclick="eForm('+Number(e.id)+')">تعديل</button>':'')+bk+'</div></div><div class="card"><p><b>اسم الدخول:</b> '+factoryEsc(e.username||"غير مربوط بحساب دخول")+'</p><p><b>الهاتف:</b> '+factoryEsc([e.p1,e.p2].filter(Boolean).join(" / ")||"—")+'</p><p><b>الصلاحيات:</b> '+factoryEsc((e.perm||[]).map(p=>N[p]||p).join("، ")||"—")+'</p></div>');}
function assistantQuickPartnerBalance(){const name=prompt("اكتب اسم العميل أو المورد");if(name&&name.trim())askPreset("رصيد "+name.trim());}
function assistantQuickProductionCost(){const order=prompt("اكتب رقم أمر الإنتاج أو اسم الصنف");if(order&&order.trim())askPreset("تكلفة أمر إنتاج "+order.trim());}
vAi=function(){return ph(N.ai)+'<div class="card ai-card"><p class="mu">مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.</p>'+
'<h4 class="ai-prompts-title">أسئلة سريعة</h4>'+
'<div class="ai-prompts" role="group" aria-label="أسئلة سريعة">'+
'<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("إجمالي المبيعات")+')"><span>إجمالي المبيعات</span></button>'+
'<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("أكثر صنف مبيعًا")+')"><span>أكثر صنف مبيعًا</span></button>'+
'<button type="button" class="g ai-prompt" onclick="assistantQuickPartnerBalance()"><span>رصيد عميل / مورد</span></button>'+
'<button type="button" class="g ai-prompt" onclick="assistantQuickProductionCost()"><span>تكلفة أمر إنتاج</span></button>'+
'</div>'+
'<div class="ai-ask">'+
'<label class="ai-ask-label" for="aq">سؤالك</label>'+
'<textarea id="aq" rows="3" placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك هنا"></textarea>'+
'<button type="button" class="ai-submit" onclick="ask()">اسأل</button>'+
'</div>'+
'<div id="aa" class="ai-answer" role="status" aria-live="polite"></div></div>';};
const factoryAssistantAnswerBeforeOrderCost=localAssistantAnswer;
localAssistantAnswer=function(question){const q=normalizeAssistantText(question);if(/تكلف/.test(q)&&/(انتاج|امر)/.test(q)){const order=(S.po||[]).find(o=>[o.no,pnm(o),o.iname].filter(Boolean).some(value=>{const normalized=normalizeAssistantText(value);return normalized&&q.includes(normalized);}));if(!order)return "اكتب رقم أمر الإنتاج أو اسم الصنف المرتبط به لأحسب التكلفة بدقة.";const quantity=Number(order.st)===2?(order.rec||[]).reduce((n,row)=>n+(Number(row.qty)||0),0):poQty(order),total=poCost(order),unit=quantity>0?total/quantity:0;return "تكلفة أمر الإنتاج "+order.no+" — "+pnm(order)+": إجمالي التكلفة "+f(total)+" ج.م، والكمية "+qf(quantity)+"، ومتوسط تكلفة القطعة "+f(unit)+" ج.م. تشمل التكلفة المسجلة مواد الأمر والتكاليف الإضافية والفواتير المرتبطة.";}return factoryAssistantAnswerBeforeOrderCost(question);};
Object.assign(EN,{"الفترات والقوائم المالية":"Financial periods and statements","تصدير حركة الحساب":"Export account movements","الأرصدة حسب الحساب الرئيسي":"Balances by parent account","حسابات رئيسية":"Main accounts","المعادل بالجنيه":"EGP equivalent","حسب الفترة والحساب المحددين":"For the selected period and account","حركة الحساب":"Account movements","الرصيد بعملة الحساب":"Balance in account currency","تصدير السجل":"Export timeline","مسح الفلاتر":"Clear filters","اسم الدخول":"Login username","الشاشات المسموحة":"Allowed screens","إجمالي المدين":"Total debit","إجمالي الدائن":"Total credit","غير متوازن":"Unbalanced","متوازن":"Balanced","قيد يومية":"Journal entry","لا توجد حركات نقدية مطابقة للفترة المحددة":"No cash movements match the selected period","تفاصيل المواد والتكاليف":"Materials and cost details","تكلفة غير مخزونة":"Non-stocked cost","طباعة ملصقات الباركود":"Print barcode labels","مسح باركود":"Scan barcode","عرض حركة صنف":"View item movement"});


vTl=function(){
 const key="timeline",query=fv(key,"q"),from=fv(key,"from"),to=fv(key,"to"),kind=fv(key,"kind"),entries=[];
 (S.docs||[]).forEach(d=>entries.push({ts:d.ts,source:"doc",id:d.id,type:TN[d.t]||"مستند",ref:d.no,party:pn(d.pid),user:d.userName||d.created_by||d.createdBy||"—",amount:d.total,desc:[d.note,...(d.lines||[]).map(x=>x.name+" × "+x.qty)].filter(Boolean).join(" — ")}));
 (S.vch||[]).forEach(v=>entries.push({ts:v.ts,source:"vch",id:v.id,type:v.title||(v.dir==="in"?"سند قبض":"سند دفع"),ref:v.no,party:v.who||pn(v.pid),user:v.userName||v.created_by||v.createdBy||"—",amount:v.total,desc:[v.title,v.who,v.desc].filter(Boolean).join(" — ")}));
 (S.po||[]).forEach(o=>entries.push({ts:o.ts,source:"po",id:o.id,type:"أمر إنتاج",ref:o.no,party:pnm(o),user:o.userName||o.created_by||o.createdBy||"—",amount:poCost(o),desc:o.desc||""}));
 (S.je||[]).filter(j=>j.id).forEach(j=>entries.push({ts:j.ts,source:"je",id:j.id,type:"قيد يومية",ref:j.no,party:"",user:j.userName||j.created_by||j.createdBy||"—",amount:(S.L||[]).filter(x=>String(x.rid)===String(j.id)&&x.src==="je").reduce((n,x)=>n+(Number(x.dr)||0),0),desc:j.desc||""}));
 (S.wo||[]).forEach(w=>entries.push({ts:w.ts,source:"wo",id:w.id,type:"هالك مخزون",ref:w.ref,party:"",user:w.userName||w.created_by||w.createdBy||"—",amount:w.c,desc:w.desc||""}));
 const undoGroups=new Map();
 (S.L||[]).filter(x=>x.src==="undo"&&x.undoOf).forEach(x=>{const id=String(x.rid);let entry=undoGroups.get(id);if(!entry){entry={ts:x.ts,source:"undo",id:x.rid,type:"تراجع آمن",ref:x.ref,party:"",user:x.userName||x.created_by||"—",amount:0,desc:x.desc||"",originalSource:x.undoOf.src,originalId:x.undoOf.id};undoGroups.set(id,entry);}entry.amount+=Number(x.dr)||0;});
 entries.push(...undoGroups.values());
 const rows=entries.filter(x=>{const date=x.ts?lday(new Date(x.ts)):"";return !!x.ts&&(!from||date>=from)&&(!to||date<=to)&&(!kind||x.source===kind)&&(!query||[x.type,x.ref,x.party,x.user,x.desc].join(" ").toLocaleLowerCase("ar").includes(query.toLocaleLowerCase("ar")));}).sort((a,b)=>b.ts-a.ts);
 const html=U(rows,x=>{
  const posted=x.source==="undo"||(S.L||[]).some(l=>String(l.rid)===String(x.id)&&l.src===(x.source==="doc"?"doc":x.source==="vch"?"vch":x.source==="je"?"je":"po"));
  // An imported Manager.io record is a kept historical record, not pending
  // work; showing "غير مرحّلة" misreported it as unposted.
  const sourceRow=({doc:S.docs,vch:S.vch,po:S.po,je:S.je,wo:S.wo})[x.source]?.find?.(r=>String(r.id)===String(x.id));
  const historical=!!sourceRow?.manager_read_only;
  const chipClass=x.source==="undo"||historical?"is-paid":posted?"is-paid":"is-unpaid";
  const chipLabel=x.source==="undo"?"تم إنشاء عكس آمن":historical?"سجل تاريخي":posted?"مسجلة":"غير مرحّلة";
  const details=x.source==="undo"?'<button type="button" class="g" title="عرض تفاصيل حركة التراجع" aria-label="عرض تفاصيل حركة التراجع" onclick="undoView('+Number(x.id)+')">◉</button>':'<button type="button" class="g" title="عرض تفاصيل الحركة" aria-label="عرض تفاصيل الحركة" onclick="openRef('+jsArg(x.source)+','+Number(x.id)+')">◉</button>';
  const edit=x.source!=="wo"&&x.source!=="undo"&&can("edit")?'<button type="button" class="g" title="تعديل الحركة" aria-label="تعديل الحركة" onclick="editRef('+jsArg(x.source)+','+Number(x.id)+')">✎</button>':'';
  const reverse=x.source!=="undo"&&can("del")?'<button type="button" class="d" title="تراجع آمن عن الحركة" aria-label="تراجع آمن عن الحركة" onclick="delRef('+jsArg(x.source)+','+Number(x.id)+')">↶</button>':'';
  return '<tr><td>'+factoryEsc(fts(x.ts))+'</td><td>'+factoryEsc(x.user||"—")+'</td><td>'+factoryEsc(x.type)+'</td><td>'+factoryEsc([x.ref,x.party,x.desc].filter(Boolean).join(" — "))+'</td><td><span class="factory-status-chip '+chipClass+'">'+chipLabel+'</span></td><td class="factory-row-actions">'+details+edit+reverse+'</td></tr>';
 });
 return ph(N.tl,'<button type="button" class="g" onclick="exportActiveTable()">تصدير السجل</button><button type="button" class="g" onclick="FL.timeline={};render()">× مسح الفلاتر</button>')+
  fbar(key,[["q","text","المستخدم أو الإجراء أو المرجع أو البيان"],["from","date","من تاريخ"],["to","date","إلى تاريخ"],["kind","sel","نوع الحركة",[["","الكل"],["doc","الفواتير والمرتجعات"],["vch","السندات"],["po","أوامر الإنتاج"],["je","القيود"],["wo","الهالك"],["undo","التراجع الآمن"]]]])+
  '<div class="factory-table-scroll"><table class="l factory-custom-filtered"><thead><tr><th>التاريخ والوقت</th><th>المستخدم</th><th>الإجراء</th><th>البيان</th><th>النتيجة</th><th>التفاصيل</th></tr></thead><tbody>'+(html||'<tr><td colspan="6" class="mu">لا توجد حركات مطابقة</td></tr>')+'</tbody></table></div>';
};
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
