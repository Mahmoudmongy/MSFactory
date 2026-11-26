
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
const CLOUD_SCREEN_PERMISSIONS={statements:"reports",sale:"invoices",sret:"invoices",pur:"invoices",pret:"invoices",rc:"invoices",py:"invoices",bank:"settings",cust:"customers",supp:"suppliers",stock:"inventory",prod:"production",coa:"settings",je:"settings",tl:"reports",emp:"team",rep:"reports",ai:"reports",set:"settings"};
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
// Forms used to stack one field per line, so a short date or amount wasted a
// whole row and the document grew far taller and wider than its content. This
// groups each loose label/field run into label+field pairs laid out in a grid,
// and records how much room each field needs so short fields share a row.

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
