/* MS Factory — preview.html visual system, connected to live application state.
 * This file changes presentation and user-interface preferences only.
 * Financial figures are derived from S.accts, S.L, S.partners, S.docs and S.items.
 * No demo transactions, fixed balances, local operational records or Supabase writes are created here.
 */
(function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=v=>Number(v||0).toLocaleString('en-US',{maximumFractionDigits:2});
  const prefKey='ms-factory-preview-ui-v1';
  const colors={
    teal:{label:'أزرق فيسبوك',color:'#1877f2',side:'#132a45'},
    blue:{label:'أزرق هادئ',color:'#315b8a',side:'#1d2b3f'},
    green:{label:'أخضر',color:'#19764b',side:'#20362c'},
    purple:{label:'بنفسجي',color:'#7650a1',side:'#30253b'},
    clay:{label:'طوبي',color:'#b65a3a',side:'#392923'}
  };
  let uiPrefs={summary:{},hideNumbers:false,accent:'teal',customColor:'',sidebarOrder:[]};
  try{uiPrefs={...uiPrefs,...JSON.parse(localStorage.getItem(prefKey)||'{}')};}catch(_){}
  Object.assign(EN,{"الفترة المعتمدة من الإعدادات":"Period set in Settings","تغيير الفترة متاح من شاشة الإعدادات فقط":"Change the period from Settings only","فترة القوائم المالية":"Financial statement period","لا تتغير القوائم إلا بعد حفظ الفترة من هنا":"Statements change only after saving the period here","حفظ الفترة":"Save period","تخصيص الملخص":"Customize summary","اختيار البطاقات وترتيبها ومكان ظهورها":"Choose summary cards, order and placement","تفضيلات العرض لهذا المستخدم على هذا الجهاز":"Display preferences for this user on this device","اختر البطاقات وترتيبها ومكان ظهورها. تُحفظ التفضيلات لهذا المستخدم على هذا الجهاز.":"Choose the cards, their order and placement. Preferences are saved for this user on this device.","القوائم المالية":"Financial statements","ترتيب مؤشرات الملخص":"Summary indicator order","صافي المبيعات للفترة المحددة":"Net sales for the selected period","كما في ":"As of ","أزرق هادئ":"Soft blue","تركواز":"Teal","أخضر":"Green","بنفسجي":"Purple","طوبي":"Clay","يمكنك اختيار البطاقات العلوية والأرصدة المهمة أو إخفاء أي مؤشر. هذه الاختيارات لا تغيّر البيانات المحاسبية.":"Choose which indicators appear in the top summary or key balances, or hide them. These preferences do not change accounting data.","تخصيص الملخص":"Customize summary","تفضيلات العرض لهذا المستخدم على هذا الجهاز":"Display preferences for this user on this device","أعلى الملخص":"Top summary","الأرصدة المهمة":"Key balances","إخفاء":"Hide","العملاء":"Customers","الموردون":"Suppliers","النقدية والبنوك":"Cash and banks","صافي الربح":"Net profit","إجمالي الأصول":"Total assets","المبيعات":"Sales","المخزون الحالي":"Current inventory","الالتزامات":"Liabilities","حقوق الملكية":"Equity","الأرصدة المستحقة للشركة":"Amounts due from customers","الأرصدة المستحقة للموردين":"Amounts due to suppliers","إجمالي الحسابات النقدية الرئيسية والفرعية":"Total main and sub cash accounts","للفترة المحددة":"For the selected period","حتى":"As of","قيمة حسابات المخزون وتحت التصنيع":"Inventory and work-in-progress account value","آخر المستندات والحركات":"Recent documents and transactions","أرقام من الحسابات والقيود الفعلية":"Figures from actual accounts and ledger entries","من سجلات الشركة الحالية":"From current company records","لا توجد مستندات مسجلة":"No documents recorded","لم تختر مؤشرات للعرض في الأعلى":"No indicators selected for the top section","لم تختر أرصدة للعرض هنا":"No balances selected for this section","اختر مكان كل مؤشر. تُحفظ هذه التفضيلات على هذا الجهاز ولا تغيّر بيانات الشركة.":"Choose where each indicator appears. These preferences are saved on this device and do not change company data.","من تاريخ (قائمة الدخل)":"From date (income statement)","إلى تاريخ":"To date","تطبيق الفترة":"Apply period","يتم تحديث العرض تلقائيًا بعد اختيار التاريخ":"The report updates automatically after a date is selected","قائمة الدخل":"Income statement","قائمة المركز المالي":"Balance sheet","الإيرادات":"Revenue","المصروفات":"Expenses","صافي الربح / الخسارة":"Net profit / loss","الأصول":"Assets","نتيجة الأعمال المتراكمة حتى التاريخ المحدد":"Accumulated result through the selected date","إجمالي الالتزامات وحقوق الملكية شامل نتيجة الأعمال":"Total liabilities and equity including current results","فرق التوازن (الأصول − الالتزامات وحقوق الملكية)":"Balance difference (assets − liabilities and equity)","حركة الحساب الرئيسي مباشرة":"Direct activity in the parent account","لا توجد حسابات مسجلة في هذا القسم.":"No accounts are recorded in this section.","ميزان المراجعة":"Trial balance","سندات القبض":"Receipts","سندات الدفع":"Payments","ألوان البرنامج":"Application colors","لون مخصص":"Custom color","استعادة اللون الافتراضي":"Restore default color","تغيير الألوان":"Change colors","تفضيلات العرض":"Display preferences","الفترة الحالية:":"Current period:","تحديد الفترة":"Select period","إظهار الأرقام":"Show amounts","إخفاء الأرقام":"Hide amounts","اختر مكان كل مؤشر ورتّب ظهوره. تُحفظ هذه التفضيلات على هذا الجهاز ولا تغيّر البيانات المحاسبية.":"Choose where each indicator appears and reorder it. These preferences are saved on this device and do not change accounting data.","أحدث الحركات":"Latest activity","الأحدث أولاً · من سجلات الشركة الحالية":"Newest first · From current company records","مرحّل":"Posted","غير مرحّل":"Not posted","قيد التنفيذ":"In progress","مكتمل":"Completed","جديد":"New","متوازن":"Balanced","غير متوازن":"Unbalanced","مسددة":"Paid","مسددة جزئياً":"Partially paid","غير مسددة":"Unpaid","مستند جديد":"New document","كل الأنواع":"All types","حالة السداد":"Payment status","كل الحالات":"All statuses","فواتير المبيعات":"Sales invoices","فواتير المشتريات":"Purchase invoices","مرتجعات المبيعات":"Sales returns","مرتجعات المشتريات":"Purchase returns","آخر فاتورة أولاً":"Latest invoice first","عدد الأصناف":"Items count","المدفوع":"Paid","المتبقي":"Remaining","الإجراءات":"Actions","لا توجد مستندات في الفترة المحددة":"No documents in the selected period","لا توجد سندات مسجلة في الفترة المحددة":"No vouchers in the selected period","حساب القبض":"Receipt account","حساب الدفع":"Payment account","العميل / الدافع":"Customer / payer","المورد / المستفيد":"Supplier / payee","البيان":"Description","المبلغ":"Amount","مرتبة من الأحدث إلى الأقدم":"Sorted newest first","الصافي بعد الخصم":"Net after discount","عدد الأصناف":"Items count","الفاتورة الأصلية":"Original invoice","تصدير Excel":"Export Excel","كل الحسابات":"All accounts","مرتبطة بالفاتورة الأصلية":"Linked to original invoice"});
  Object.assign(EN,{"إعدادات الشركة":"Company settings","إدارة الحسابات والموارد":"Accounts and resources","الأدوات والمظهر":"Tools and appearance","الألوان والمظهر":"Colors and appearance","الأدوات والملفات":"Tools and files","التسعير":"Pricing","تفضيلات العرض والمظهر":"Display preferences and appearance","تتحدث القوائم تلقائيًا بعد اكتمال اختيار التاريخين":"The statements update automatically once both dates are selected."});
  Object.assign(EN,{"افتراضي":"Default","نهاري":"Day","ليلي":"Night","تخصيص مؤشرات الملخص":"Customize summary indicators","اختر الشاشات التي تظهر في قائمة البرنامج، ويمكنك أيضًا ترتيب مؤشرات الملخص.":"Choose which screens appear in the menu and arrange summary indicators."});

  Object.assign(EN,{"لا توجد سندات مطابقة في الفترة المحددة":"No matching vouchers in the selected period","لا توجد مستندات مطابقة في الفترة المحددة":"No matching documents in the selected period","جزئي":"Partial"});
  Object.assign(EN,{"المرجع بالفاتورة الأصلية":"Original invoice reference","مرتبطة بفاتورة الشراء الأصلية":"Linked to original purchase invoice"});
  /* New dictionary entries were just added: force the translator to rebuild. */
  TRR=null;
  function saveUiPrefs(){try{localStorage.setItem(prefKey,JSON.stringify(uiPrefs));}catch(_){}}
  function applyAccent(name,color,save=true){
    const preset=colors[name],value=/^#[0-9a-f]{6}$/i.test(color||'')?color:(preset?.color||colors.teal.color);
    const root=document.documentElement;
    // Only the accent is stored inline; --pr, --pr2 and --side derive from it
    // in CSS so light and dark themes each get their own tuned variant.
    root.style.setProperty('--accent',value);
    root.style.removeProperty('--pr');
    root.style.removeProperty('--pr2');
    root.style.removeProperty('--factory-sidebar');
    document.querySelectorAll('[data-factory-accent]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.factoryAccent===name)));
    const input=document.getElementById('factory-custom-accent');if(input)input.value=value;
    if(save){uiPrefs.accent=name;uiPrefs.customColor=name==='custom'?value:'';saveUiPrefs();}
  }
  function appearanceScreen(){
    const accent=uiPrefs.accent||'teal';
    const palette=Object.entries(colors).map(([key,c])=>'<button type="button" data-factory-accent="'+key+'" aria-pressed="'+String(accent===key)+'"><i style="--swatch:'+c.color+'"></i>'+c.label+'</button>').join('');
    sh('<div class="factory-appearance-screen"><div class="ph"><h3>الألوان والمظهر</h3>'+bk+'</div><section class="factory-settings-group"><h4>ألوان البرنامج</h4><div class="factory-theme-options">'+palette+'</div><label class="factory-custom-color">لون مخصص <input type="color" data-factory-custom-color value="'+(uiPrefs.customColor||colors[accent]?.color||colors.teal.color)+'"></label></section><section class="factory-settings-group"><h4>اللغة</h4><p class="mu">لغة القوائم والتقارير</p><button type="button" class="g" onclick="togLang()">'+(LANGEN?'Switch to Arabic':'العربية / English')+'</button></section></div>','الألوان والمظهر');
  }
  window.factoryAppearance=appearanceScreen;
  function setThemeMode(mode){PRF.theme=mode;savePref();applyPref();document.querySelectorAll('[data-factory-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.factoryTheme===mode)));}
  function installThemePopover(){
    if(document.getElementById('factory-theme-popover'))return;
    const pop=document.createElement('section');pop.id='factory-theme-popover';pop.className='factory-theme-popover';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','ألوان البرنامج');
    pop.innerHTML='<div class="factory-theme-head"><strong>ألوان البرنامج</strong><button type="button" class="g factory-theme-close" aria-label="إغلاق">×</button></div><div class="factory-theme-options">'+Object.entries(colors).map(([key,c])=>'<button type="button" data-factory-accent="'+key+'" aria-pressed="false"><i style="--swatch:'+c.color+'"></i>'+c.label+'</button>').join('')+'</div><label class="factory-custom-color">لون مخصص <input id="factory-custom-accent" type="color" value="#0f766e"></label><button type="button" class="g factory-theme-reset">استعادة اللون الافتراضي</button>';
    document.body.appendChild(pop);
    pop.addEventListener('click',e=>{const b=e.target.closest('[data-factory-accent]');if(b){applyAccent(b.dataset.factoryAccent,colors[b.dataset.factoryAccent].color);pop.hidden=true;return;}if(e.target.closest('.factory-theme-close')){pop.hidden=true;return;}if(e.target.closest('.factory-theme-reset')){applyAccent('teal',colors.teal.color);pop.hidden=true;}});
    pop.querySelector('#factory-custom-accent').addEventListener('input',e=>applyAccent('custom',e.target.value));
    document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!e.target.closest('#factory-theme-open'))pop.hidden=true;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')pop.hidden=true;});
    const opener=document.getElementById('factory-theme-open');if(opener)opener.addEventListener('click',()=>{pop.hidden=!pop.hidden;});
  }
  function togglePreviewViewport(){
    const enabled=document.body.classList.toggle('factory-preview-viewport');
    const b=document.getElementById('mobile-preview-btn');
    if(b){b.setAttribute('aria-pressed',String(enabled));b.title=enabled?'العودة لعرض الكمبيوتر':'معاينة عرض الهاتف';b.textContent=enabled?'▣':'▯';}
    if(enabled)window.scrollTo({top:0,behavior:'instant'});
  }
  window.toggleFactoryPreviewViewport=togglePreviewViewport;

  function childrenOf(id){return (S.accts||[]).filter(a=>String(a.parentId||'')===String(id));}
  function accountTotal(a,from,to,seen){
    seen=seen||new Set();const key=String(a.id);if(seen.has(key))return 0;seen.add(key);
    return bal(a.id,from||'',to||'')+childrenOf(a.id).reduce((n,ch)=>n+accountTotal(ch,from,to,seen),0);
  }
  function rootsOf(type){const all=S.accts||[],ids=new Set(all.map(a=>String(a.id)));return all.filter(a=>a.t===type&&(!a.parentId||!ids.has(String(a.parentId))));}
  function totalType(type,from,to){return rootsOf(type).reduce((n,a)=>n+accountTotal(a,from,to),0);}
  function cashTotal(to){
    const cash=(S.accts||[]).filter(a=>a.cash),hasCashAncestor=a=>{let p=a.parentId,seen=new Set();while(p){const x=(S.accts||[]).find(y=>String(y.id)===String(p));if(!x||seen.has(String(x.id)))break;if(x.cash)return true;seen.add(String(x.id));p=x.parentId;}return false;};
    return cash.filter(a=>!hasCashAncestor(a)).reduce((n,a)=>n+accountTotal(a,'',to),0);
  }
  function metricData(){
    const from=S.per?.from||'',to=S.per?.to||td();
    const income=totalType('I',from,to),expenses=totalType('X',from,to),profit=income-expenses;
    const customers=(S.partners||[]).filter(p=>p.c).reduce((n,p)=>n+Math.max(0,pbal(p.id)),0);
    const suppliers=(S.partners||[]).filter(p=>p.s).reduce((n,p)=>n+Math.max(0,-pbal(p.id)),0);
    const sales=(S.accts||[]).filter(a=>a.k==='sales').reduce((n,a)=>n+bal(a.id,from,to),0);
    const inventory=(S.accts||[]).filter(a=>a.k==='inv'||a.k==='wip').reduce((n,a)=>n+bal(a.id,'',to),0);
    const liabilities=totalType('L','',to),equity=totalType('Q','',to)+totalType('I','',to)-totalType('X','',to);
    return {
      customers:{key:'customers',title:'العملاء',value:customers,note:'الأرصدة المستحقة للشركة',screen:'cust',place:'top'},
      suppliers:{key:'suppliers',title:'الموردون',value:suppliers,note:'الأرصدة المستحقة للموردين',screen:'supp',place:'top'},
      cash:{key:'cash',title:'النقدية والبنوك',value:cashTotal(to),note:'إجمالي الحسابات النقدية الرئيسية والفرعية',screen:'bank',place:'top'},
      profit:{key:'profit',title:'صافي الربح',value:profit,note:'للفترة المحددة',screen:'statements',place:'top'},
      assets:{key:'assets',title:'إجمالي الأصول',value:totalType('A','',to),note:'حتى '+dfm(to),screen:'statements',place:'bottom'},
      sales:{key:'sales',title:'المبيعات',value:sales,note:'صافي المبيعات للفترة المحددة',screen:'rep',place:'bottom'},
      inventory:{key:'inventory',title:'المخزون الحالي',value:inventory,note:'قيمة حسابات المخزون وتحت التصنيع',screen:'stock',place:'bottom'},
      liabilities:{key:'liabilities',title:'الالتزامات',value:liabilities,note:'أرصدة الالتزامات حتى '+dfm(to),screen:'statements',place:'hidden'},
      equity:{key:'equity',title:'حقوق الملكية',value:equity,note:'بما فيها نتيجة الأعمال حتى التاريخ المحدد',screen:'statements',place:'hidden'}
    };
  }
  function summaryLayout(data){
    const out={};Object.values(data).forEach(x=>out[x.key]=x.place);
    Object.assign(out,uiPrefs.summary||{});
    return out;
  }
  function summaryOrder(data){
    const keys=Object.keys(data||{}),saved=Array.isArray(uiPrefs.summaryOrder)?uiPrefs.summaryOrder.filter(key=>keys.includes(key)):[];
    return [...saved,...keys.filter(key=>!saved.includes(key))];
  }
  /* Whole blocks of the summary screen, as opposed to the individual metric
     cards above. Order and visibility are saved per user on this device. */
  const SUMMARY_SECTIONS={kpis:'المؤشرات',recent:'أحدث الحركات',balances:'الأرصدة المهمة',alerts:'تنبيهات تحتاج إجراء'};
  function summarySectionOrder(){
    const keys=Object.keys(SUMMARY_SECTIONS),saved=Array.isArray(uiPrefs.summarySections)?uiPrefs.summarySections.filter(key=>keys.includes(key)):[];
    return [...saved,...keys.filter(key=>!saved.includes(key))];
  }
  function summarySectionHidden(key){return (uiPrefs.summarySectionsHidden||[]).includes(key);}
  function summarySettingsHtml(data,layout){
    return '<div class="factory-summary-settings" id="factory-summary-settings">'+summaryOrder(data).map((key,index,order)=>{const x=data[key];return '<div class="factory-summary-setting-row" data-summary-setting-key="'+key+'"><span class="factory-summary-setting-name">'+x.title+'</span><select aria-label="مكان '+x.title+'" data-summary-place="'+x.key+'"><option value="top">أعلى الملخص</option><option value="bottom">الأرصدة المهمة</option><option value="hidden">إخفاء</option></select><span class="factory-summary-order"><button type="button" class="g" data-summary-move="'+key+'" data-summary-direction="-1" aria-label="تقديم '+x.title+'" '+(index===0?'disabled':'')+'>▲</button><button type="button" class="g" data-summary-move="'+key+'" data-summary-direction="1" aria-label="تأخير '+x.title+'" '+(index===order.length-1?'disabled':'')+'>▼</button></span></div>';}).join('')+'</div>';
  }
  /** Layout controls for the Settings screen. */
  window.factorySummaryLayout={
    titles:()=>{const d=metricData(),out={};Object.keys(d).forEach(k=>out[k]=d[k].title);return out;},
    order:()=>summaryOrder(metricData()),
    place:key=>summaryLayout(metricData())[key]||'hidden',
    move(key,direction){
      const order=summaryOrder(metricData()),index=order.indexOf(key),next=index+Number(direction);
      if(index<0||next<0||next>=order.length)return;
      order.splice(next,0,order.splice(index,1)[0]);
      uiPrefs.summaryOrder=order;saveUiPrefs();
    },
    setPlace(key,value){uiPrefs.summary=uiPrefs.summary||{};uiPrefs.summary[key]=value;saveUiPrefs();},
    sectionTitles:()=>SUMMARY_SECTIONS,
    sections:()=>summarySectionOrder(),
    sectionVisible:key=>!summarySectionHidden(key),
    moveSection(key,direction){
      const order=summarySectionOrder(),index=order.indexOf(key),next=index+Number(direction);
      if(index<0||next<0||next>=order.length)return;
      order.splice(next,0,order.splice(index,1)[0]);
      uiPrefs.summarySections=order;saveUiPrefs();
    },
    setSectionVisible(key,visible){
      const hidden=new Set(uiPrefs.summarySectionsHidden||[]);
      visible?hidden.delete(key):hidden.add(key);
      uiPrefs.summarySectionsHidden=[...hidden];saveUiPrefs();
    }
  };
  /** Replace only the blocks under the period card, keeping its inputs alive. */
  window.factorySummaryRefresh=function(){
    if(typeof CUR==='undefined'||!CUR||CUR.kind!=='screen'||CUR.sid!=='home')return false;
    const wrap=document.getElementById('m')?.firstElementChild;
    if(!wrap)return false;
    const data=metricData(),layout=summaryLayout(data),ordered=summaryOrder(data).map(key=>data[key]).filter(Boolean);
    const top=ordered.filter(x=>layout[x.key]==='top'),bottom=ordered.filter(x=>layout[x.key]==='bottom');
    const from=dfm(S.per?.from||''),to=dfm(S.per?.to||td());
    const period=wrap.querySelector('.factory-summary-period');
    if(period)period.querySelector('.home-period-heading>span').textContent='الفترة الحالية: '+from+' إلى '+to;
    const blocks=summaryBlocks(data,top,bottom,from,to);
    // Rebuild everything after the period card in one pass.
    const keep=period?[...wrap.children].indexOf(period)+1:0;
    [...wrap.children].slice(keep).forEach(node=>node.remove());
    const frag=document.createElement('div');
    frag.innerHTML=summaryBodyHtml(blocks);
    [...frag.children].forEach(node=>wrap.appendChild(node));
    return true;
  };
  function summaryCard(x){
    return '<button type="button" class="factory-kpi" data-summary-screen="'+x.screen+'" data-summary-key="'+x.key+'" aria-label="فتح تفاصيل '+x.title+'"><span>'+x.title+'</span><strong class="factory-summary-amount">'+money(x.value)+' <small>ج.م</small></strong><small class="factory-kpi-note">'+x.note+'</small></button>';
  }
  /* Action-needed strip on the summary screen. Cards are built by dashboard.js
     so the rules and the details sheet stay identical on both screens. */
  function summaryAlerts(){
    const cards=typeof window.factoryAlertCards==='function'?window.factoryAlertCards():[];
    if(!cards.length)return '';
    return '<section class="card factory-summary-alerts" id="factory-summary-alerts">'+
      '<div class="factory-panel-head"><b>تنبيهات تحتاج إجراء</b><span>مبنية على تاريخ اليوم · اضغط لعرض التفاصيل</span></div>'+
      '<div class="dash-alerts">'+cards.join('')+'</div></section>';
  }

  function renderHome(){
    const data=metricData(),layout=summaryLayout(data),ordered=summaryOrder(data).map(key=>data[key]).filter(Boolean);
    const top=ordered.filter(x=>layout[x.key]==='top'),bottom=ordered.filter(x=>layout[x.key]==='bottom');
    const from=dfm(S.per?.from||''),to=dfm(S.per?.to||td());
    return ph('الملخص','<button class="g" type="button" id="factory-summary-hide" aria-pressed="'+uiPrefs.hideNumbers+'">'+(uiPrefs.hideNumbers?'إظهار الأرقام':'إخفاء الأرقام')+'</button>')+
      summaryPeriodCard(from,to)+
      summaryBodyHtml(summaryBlocks(data,top,bottom,from,to));
  }
  /** The period card owns the date inputs, so it is never rebuilt in place. */
  function summaryPeriodCard(from,to){
    return '<section class="card home-period-card factory-summary-period"><div class="home-period-heading"><span>الفترة الحالية: '+from+' إلى '+to+'</span><button type="button" class="g home-period-toggle" aria-expanded="false" onclick="toggleHomePeriod(this)">تحديد الفترة</button></div><div class="home-period-fields" hidden><div><label>من تاريخ</label><input type="date" value="'+esc(S.per?.from||'')+'" data-home-period-field="from"></div><div><label>إلى تاريخ</label><input type="date" value="'+esc(S.per?.to||td())+'" data-home-period-field="to"></div></div></section>';
  }
  function summaryRecentTable(){
  const recent=[
    ...(S.docs||[]).map(d=>{const total=Number(d.total)||0,remaining=typeof remOf==='function'?Math.max(0,Number(remOf(d))||0):total,status=(d.t==='sret'||d.t==='pret')?'مرحّل':remaining<=.005?'مسددة':remaining<total-.005?'مسددة جزئياً':'غير مسددة';return {ts:d.ts||new Date((d.date||td())+'T12:00:00').getTime(),date:d.date||td(),type:TN[d.t]||'فاتورة',ref:d.no,party:pn(d.pid),amount:total,status,statusClass:status==='مسددة'?'':'gray',source:'doc',id:d.id};}),
    ...(S.vch||[]).map(v=>{const posted=(S.je||[]).some(j=>j.src==='payment'&&String(j.sourceId)===String(v.id));return {ts:v.ts||new Date((v.date||td())+'T12:00:00').getTime(),date:v.date||td(),type:v.title||(v.dir==='in'?'سند قبض':'سند دفع'),ref:v.no,party:v.who||pn(v.pid),amount:Number(v.total)||0,status:posted?'مرحّل':'غير مرحّل',statusClass:posted?'':'gray',source:'vch',id:v.id};}),
    ...(S.po||[]).map(o=>({ts:o.ts||new Date((o.date||td())+'T12:00:00').getTime(),date:o.date||td(),type:'أمر إنتاج',ref:o.no,party:pnm(o),amount:null,status:Number(o.st)===2?'مكتمل':Number(o.st)===1?'قيد التنفيذ':'جديد',statusClass:Number(o.st)===2?'':'gray',source:'po',id:o.id})),
    // An auto-generated entry (invoice, voucher, work order) is already listed
    // as the document that created it; showing both looked like duplicates.
    ...(S.je||[]).filter(j=>j.id&&!['invoice','invoice_return','payment','work_order','invoice_void'].includes(j.src)).map(j=>{const rows=(S.L||[]).filter(l=>String(l.rid)===String(j.id)),debit=rows.reduce((n,l)=>n+(Number(l.dr)||0),0),credit=rows.reduce((n,l)=>n+(Number(l.cr)||0),0);return {ts:j.ts||new Date((j.date||td())+'T12:00:00').getTime(),date:j.date||td(),type:'قيد يومية',ref:j.no,party:'',amount:debit,status:Math.abs(debit-credit)<.005?'متوازن':'غير متوازن',statusClass:Math.abs(debit-credit)<.005?'':'gray',source:'je',id:j.id};})
  ].sort((a,b)=>b.ts-a.ts).slice(0,6);
  const from=dfm(S.per?.from||''),to=dfm(S.per?.to||td());
    return '<div class="factory-table-scroll factory-summary-table-scroll"><table class="l factory-summary-mini-table"><thead><tr><th>التاريخ</th><th>النوع</th><th>المرجع</th><th>الطرف</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>'+(recent.length?recent.map(d=>'<tr class="factory-summary-recent-row" role="button" data-open-source="'+d.source+'" data-open-id="'+esc(d.id)+'" tabindex="0"><td>'+esc(dfm(d.date))+'</td><td>'+esc(d.type)+'</td><td dir="ltr">'+esc(d.ref||'')+'</td><td>'+esc(d.party||'—')+'</td><td class="factory-summary-amount" dir="ltr">'+(d.amount===null?'—':money(d.amount)+' ج.م')+'</td><td><span class="factory-chip '+(d.statusClass||'')+'">'+esc(d.status)+'</span></td></tr>').join(''):'<tr><td colspan="6" class="factory-summary-empty">لا توجد حركات مسجلة</td></tr>')+'</tbody></table></div>';
  }
  /** The summary blocks keyed by section id, ready for ordering. */
  function summaryBlocks(data,top,bottom,from,to){
    const recentTable=summaryRecentTable();
    const kpisHtml='<section class="factory-kpis '+(uiPrefs.hideNumbers?'factory-hide-numbers':'')+'" id="factory-summary-kpis">'+(top.length?top.map(summaryCard).join(''):'<div class="factory-summary-empty">لم تختر مؤشرات للعرض في الأعلى</div>')+'</section>';
    const recentHtml='<div class="card factory-summary-recent '+(uiPrefs.hideNumbers?'factory-hide-numbers':'')+'"><div class="factory-panel-head"><b>أحدث الحركات</b><span>الأحدث أولاً · من سجلات الشركة الحالية</span></div>'+recentTable+'</div>';
    const balancesHtml='<div class="card factory-summary-balances"><div class="factory-panel-head"><b>الأرصدة المهمة</b><span>ج.م</span></div><div id="factory-summary-balances">'+(bottom.length?bottom.map(x=>'<button type="button" class="factory-balance-row" data-summary-screen="'+x.screen+'" data-summary-key="'+x.key+'"><span>'+x.title+'<small>'+x.note+'</small></span><strong class="factory-summary-amount">'+money(x.value)+' ج.م</strong></button>').join(''):'<div class="factory-summary-empty">لم تختر أرصدة للعرض هنا</div>')+'</div></div>';
    return {kpis:kpisHtml,recent:recentHtml,balances:balancesHtml,alerts:summaryAlerts()};
  }
  /* Blocks below the period card. Kept separate so a period change can refresh
     the figures in place: re-rendering the whole screen would throw away the
     date inputs the user is still typing into. */
  function summaryBodyHtml(blocks){
    const sectionKeys=summarySectionOrder().filter(key=>!summarySectionHidden(key)&&blocks[key]);
    // Alerts belong under the balances they describe, so while they sit right
    // after that card they share its column instead of starting a new row.
    const alertsUnderBalances=blocks.alerts&&sectionKeys.indexOf('alerts')===sectionKeys.indexOf('balances')+1;
    let body='',pending=[];
    const flush=()=>{if(!pending.length)return;body+='<section class="factory-summary-panels">'+pending.join('')+'</section>';pending=[];};
    sectionKeys.forEach(key=>{
      if(key==='alerts'&&alertsUnderBalances)return;
      if(key==='recent'||key==='balances'){
        pending.push(key==='balances'&&alertsUnderBalances
          ?'<div class="factory-summary-balance-col">'+blocks.balances+blocks.alerts+'</div>'
          :blocks[key]);
        return;
      }
      flush();body+=blocks[key];
    });
    flush();
    return body;
  }
  function accountTreeIds(id,seen){seen=seen||new Set();const key=String(id);if(seen.has(key))return[];seen.add(key);return [id,...childrenOf(id).flatMap(a=>accountTreeIds(a.id,seen))];}
  function openFinancialLedger(ids,title,from,to){
    const keys=new Set((ids||[]).map(String)),rows=srt((S.L||[]).filter(l=>keys.has(String(l.a))&&(!from||l.d>=from)&&(!to||l.d<=to)));
    let running=0;const total=rows.reduce((n,l)=>n+(Number(l.dr||0)-Number(l.cr||0))*nat(ac_(l.a)),0);
    const body=rows.map(l=>{running+=(Number(l.dr||0)-Number(l.cr||0))*nat(ac_(l.a));return '<tr><td>'+esc(dfm(l.d||(l.ts?lday(new Date(l.ts)):'')))+'</td><td>'+esc(l.ref||'')+'</td><td>'+esc(l.desc||'')+'</td><td>'+esc(an(l.a))+'</td><td>'+esc(l.pid?pn(l.pid):'')+'</td><td>'+money(l.dr||0)+'</td><td>'+money(l.cr||0)+'</td><td>'+money(running)+'</td><td>'+(typeof rb==='function'?rb(l):'')+'</td></tr>';}).join('');
    sh('<div class="ph"><h3>حركة '+esc(title)+'</h3><div class="row"><span>'+esc(from?dfm(from)+' إلى ':'حتى ')+esc(to?dfm(to):'')+'</span>'+bk+'</div></div><div class="factory-table-scroll"><table class="l"><thead><tr><th>التاريخ</th><th>المرجع</th><th>البيان</th><th>الحساب</th><th>الطرف</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th></th></tr></thead><tbody>'+(body||'<tr><td colspan="9" class="mu">لا توجد حركات في الفترة المحددة</td></tr>')+'</tbody></table></div><b>إجمالي الحركة: '+money(total)+' ج.م</b>');
  }
  function openAccountTreeLedger(id,from,to){const a=(S.accts||[]).find(x=>String(x.id)===String(id));if(!a)return;openFinancialLedger(accountTreeIds(id),'الحساب '+accountLabel(a),from,to);}
  function financialDetailsOpen(kind,id,defaultOpen){
    try{
      const value=localStorage.getItem('ms-factory-fin-'+kind+'-open:'+String(id));
      return value===null?defaultOpen:value==='1';
    }catch(_){return defaultOpen;}
  }
  document.addEventListener('toggle',event=>{
    const node=event.target;
    if(!node?.matches?.('details.factory-fin-node[data-fin-node-id],details.factory-fin-group[data-fin-group-id]'))return;
    const kind=node.matches('details.factory-fin-group')?'group':'node';
    const id=kind==='group'?node.dataset.finGroupId:node.dataset.finNodeId;
    try{localStorage.setItem('ms-factory-fin-'+kind+'-open:'+String(id),node.open?'1':'0');}catch(_){}
  },true);
  let statementActivityScope='',statementActivityAccounts=new Set();
  function statementLineDate(line){return line.d||(line.ts?lday(new Date(line.ts)):'');}
  function refreshStatementActivity(from,to){
    statementActivityScope=String(from||'')+'|'+String(to||'');
    statementActivityAccounts=new Set();
    (S.L||[]).forEach(line=>{
      const date=statementLineDate(line);
      if(from&&date&&date<from)return;
      if(to&&date&&date>to)return;
      if(Math.abs(Number(line.dr)||0)>1e-8||Math.abs(Number(line.cr)||0)>1e-8)statementActivityAccounts.add(String(line.a));
    });
  }
  function ensureStatementActivity(from,to){
    const scope=String(from||'')+'|'+String(to||'');
    if(scope!==statementActivityScope)refreshStatementActivity(from,to);
  }
  function statementDirectActivity(id,from,to){
    ensureStatementActivity(from,to);
    return statementActivityAccounts.has(String(id));
  }
  function statementHasActivity(id,from,to){
    ensureStatementActivity(from,to);
    return accountTreeIds(id).some(accountId=>statementActivityAccounts.has(String(accountId)));
  }
  function statementVisible(account,from,to){
    return Math.abs(accountTotal(account,from,to))>1e-8||statementHasActivity(account.id,from,to);
  }
  function statementNode(a,from,to,depth=0){
    const kids=childrenOf(a.id).filter(child=>statementVisible(child,from,to));
    const total=accountTotal(a,from,to),label=esc(accountLabel(a));
    const own=bal(a.id,from||'',to||''),ownActivity=statementDirectActivity(a.id,from,to);
    const amount='<button type="button" class="factory-fin-amount" data-fin-account="'+esc(a.id)+'" data-fin-from="'+esc(from||'')+'" data-fin-to="'+esc(to||'')+'" aria-label="فتح حركة '+label+'">'+money(total)+' ج.م</button>';
    if(!kids.length)return '<div class="factory-fin-leaf" style="--depth:'+depth+'"><span>'+label+'</span>'+amount+'</div>';
    const direct=Math.abs(own)>1e-8||ownActivity
      ?'<div class="factory-fin-leaf"><span>حركة الحساب الرئيسي مباشرة</span><button type="button" class="factory-fin-amount" data-fin-account="'+esc(a.id)+'" data-fin-from="'+esc(from||'')+'" data-fin-to="'+esc(to||'')+'">'+money(own)+' ج.م</button></div>'
      :'';
    return '<details class="factory-fin-node" data-fin-node-id="'+esc(a.id)+'" '+(financialDetailsOpen('node',a.id,false)?'open':'')+' style="--depth:'+depth+'"><summary><span>'+label+'</span>'+amount+'</summary><div class="factory-fin-children">'+direct+kids.map(k=>statementNode(k,from,to,depth+1)).join('')+'</div></details>';
  }
  function statementGroup(type,title,from,to){
    const roots=rootsOf(type).filter(account=>statementVisible(account,from,to));
    const sum=roots.reduce((n,a)=>n+accountTotal(a,from,to),0);
    const amount='<button type="button" class="factory-fin-amount" data-fin-type="'+type+'" data-fin-from="'+esc(from||'')+'" data-fin-to="'+esc(to||'')+'" aria-label="فتح حركات '+title+'">'+money(sum)+' ج.م</button>';
    return '<details class="factory-fin-group" data-fin-group-id="'+type+'" '+(financialDetailsOpen('group',type,true)?'open':'')+'><summary><b>'+title+'</b>'+amount+'</summary>'+(roots.length?roots.map(a=>statementNode(a,from,to)).join(''):'<p class="mu">لا توجد حسابات ذات رصيد أو حركة في هذا القسم.</p>')+'</details>';
  }
  let savedFinPeriod={};try{savedFinPeriod=JSON.parse(localStorage.getItem('ms-factory-financial-period-v1')||'{}')||{};}catch(_){}
  let fsState={from:savedFinPeriod.from||S.per?.from||'2025-01-01',to:savedFinPeriod.to||S.per?.to||td(),kind:savedFinPeriod.kind||'income'};
  S.per={...(S.per||{}),from:fsState.from,to:fsState.to};
  window.factorySetFinancialPeriod=(from,to)=>applyFinancialPeriod(from,to,{partial:true});
  /** Statement body only. Kept separate so the period inputs never remount. */
  function financialBodyHtml(){
    const from=fsState.from||'',to=fsState.to||td();
    refreshStatementActivity(fsState.kind==='income'?from:'',to);
    const income=totalType('I',from,to),expenses=totalType('X',from,to),profit=income-expenses;
    const assets=totalType('A','',to),liabilities=totalType('L','',to),equityAccounts=totalType('Q','',to),retained=totalType('I','',to)-totalType('X','',to),equity=equityAccounts+retained,delta=assets-liabilities-equity;
    const tabs='<div class="factory-fin-tabs"><button type="button" data-fs-kind="income" class="'+(fsState.kind==='income'?'active':'')+'">قائمة الدخل</button><button type="button" data-fs-kind="balance" class="'+(fsState.kind==='balance'?'active':'')+'">قائمة المركز المالي</button></div>';
    if(fsState.kind!=='income'){
      return tabs+'<div class="factory-fin-heading"><h3>قائمة المركز المالي</h3><span>كما في '+dfm(to)+'</span></div><div class="factory-fin-grid">'+statementGroup('A','الأصول','',to)+statementGroup('L','الالتزامات','',to)+statementGroup('Q','حقوق الملكية','',to)+'</div><div class="factory-fin-equity-note"><span>نتيجة الأعمال المتراكمة حتى التاريخ المحدد</span><b>'+money(retained)+' ج.م</b></div><div class="factory-fin-result"><span>إجمالي الالتزامات وحقوق الملكية شامل نتيجة الأعمال</span><strong>'+money(liabilities+equity)+' ج.م</strong></div><div class="factory-fin-check '+(Math.abs(delta)<.02?'balanced':'unbalanced')+'"><span>فرق التوازن (الأصول − الالتزامات وحقوق الملكية)</span><b>'+money(delta)+' ج.م</b></div>';
    }
    return tabs+'<div class="factory-fin-heading"><h3>قائمة الدخل</h3><span>من '+dfm(from)+' إلى '+dfm(to)+'</span></div><div class="factory-fin-grid">'+statementGroup('I','الإيرادات',from,to)+statementGroup('X','المصروفات',from,to)+'</div><div class="factory-fin-result"><span>صافي الربح / الخسارة</span><button type="button" class="factory-fin-amount" data-fin-profit="1" data-fin-from="'+esc(from)+'" data-fin-to="'+esc(to)+'">'+money(profit)+' ج.م</button></div>';
  }
  function renderFinancialStatements(){
    const from=fsState.from||'',to=fsState.to||td();
    return ph('القوائم المالية','<button class="g" type="button" onclick="go(\'rep\');R.rep=\'tb\';render()">ميزان المراجعة</button>')+
      '<section class="factory-fin-period-card"><div class="factory-fin-period-heading"><span>الفترة المعتمدة لجميع تقارير البرنامج: '+dfm(from)+' إلى '+dfm(to)+'</span><button type="button" class="g" data-fs-period-toggle aria-expanded="false">▾ إظهار الفترة</button></div><div class="factory-fin-filters" data-fs-period-fields hidden><label>من تاريخ<input id="factory-fs-from" type="date" value="'+esc(from)+'" max="'+esc(to)+'"></label><label>إلى تاريخ<input id="factory-fs-to" type="date" value="'+esc(to)+'" min="'+esc(from)+'"></label><button type="button" data-fs-apply>تطبيق الفترة</button><span class="factory-auto-period-note">هذه الفترة هي الأساس المحاسبي لباقي الشاشات والتقارير</span></div></section>'+
      '<div id="factory-fin-body">'+financialBodyHtml()+'</div>';
  }
  function setFinancialKind(kind){fsState.kind=kind;render();}
  function applyFinancialPeriod(from,to,options){
    from=String(from||'');to=String(to||'');
    if(from&&to&&from>to){toast('تاريخ البداية يجب ألا يتجاوز تاريخ النهاية');return false;}
    const changed=String(S.per?.from||'')!==from||String(S.per?.to||'')!==to;
    fsState.from=from;fsState.to=to;S.per={...(S.per||{}),from,to};
    try{localStorage.setItem('ms-factory-financial-period-v1',JSON.stringify({from,to,kind:fsState.kind||'income'}));}catch(_){}
    if(changed&&typeof window.__factoryPersistReportingPeriod==='function'){
      void window.__factoryPersistReportingPeriod(from,to).catch(error=>toast(error?.message||'تعذر حفظ الفترة المعتمدة في قاعدة البيانات'));
    }
    window.dispatchEvent(new CustomEvent('factory-period-changed',{detail:{from,to}}));
    const periodLabel=document.querySelector('.factory-fin-period-heading span');if(periodLabel)periodLabel.textContent='الفترة المعتمدة لجميع تقارير البرنامج: '+dfm(from)+' إلى '+dfm(to);
    if(options&&options.partial)refreshFinancialBody();
    return true;
  }
  /** Replace the statement body only, leaving the date inputs mounted. */
  function refreshFinancialBody(){
    const body=document.getElementById('factory-fin-body');
    if(!body){render();return;}
    body.innerHTML=financialBodyHtml();
    if(LANGEN)trTree(body);
  }
  function refreshSummarySettings(){
    const data=metricData(),layout=summaryLayout(data);
    document.querySelectorAll('#m [data-summary-place]').forEach(s=>s.value=layout[s.dataset.summaryPlace]||'hidden');
  }
  // Ordered by how often each screen is opened during a normal working day:
  // selling first, then collecting/paying, then stock, then the books.
  const referenceGroups=[
    {key:'dash',title:'لوحة المعلومات',ids:['dash'],icon:'dashboard'},
    {key:'home',title:'الملخص',ids:['home'],icon:'home'},
    {key:'invoices',title:'الفواتير والمرتجعات',ids:['sale','sret','pur','pret'],icon:'sale'},
    {key:'vouchers',title:'المقبوضات والمدفوعات',ids:['rc','py'],icon:'receipt'},
    {key:'partners',title:'العملاء والموردون',ids:['cust','supp'],icon:'customer'},
    {key:'bank',title:'الحسابات النقدية والبنوك',ids:['bank'],icon:'bank'},
    {key:'inventory',title:'الأصناف والمخازن',ids:['stock'],icon:'inventory'},
    {key:'production',title:'أوامر الإنتاج',ids:['prod'],icon:'production'},
    {key:'reports',title:'التقارير',ids:['rep'],icon:'report'},
    {key:'statements',title:'القوائم المالية',ids:['statements'],icon:'report'},
    {key:'journal',title:'قيود اليومية',ids:['je'],icon:'journal'},
    {key:'employees',title:'الموظفون والصلاحيات',ids:['emp'],icon:'employee'},
    {key:'timeline',title:'السجل الزمني',ids:['tl'],icon:'timeline'},
    {key:'assistant',title:'مساعد العمل',ids:['ai'],icon:'ai'},
    {key:'settings',title:'الإعدادات',ids:['set'],icon:'settings'}
  ];
  let originalScreens={},referenceTabsInstalled=false;
  window.factorySidebarOrder=()=>{const saved=Array.isArray(uiPrefs.sidebarOrder)?uiPrefs.sidebarOrder:[];return [...referenceGroups].sort((a,b)=>{const ai=saved.indexOf(a.key),bi=saved.indexOf(b.key);return (ai<0?999:ai)-(bi<0?999:bi);}).map(group=>group.key);};
  window.factorySetSidebarOrder=order=>{if(!Array.isArray(order))return false;const allowedKeys=new Set(referenceGroups.map(group=>group.key));const clean=[...new Set(order.filter(key=>allowedKeys.has(key)))];if(clean.length!==referenceGroups.length)return false;uiPrefs.sidebarOrder=clean;saveUiPrefs();renderReferenceSidebar();return true;};
  const referenceTabLabels={cust:'العملاء',supp:'الموردون',rc:'سندات القبض',py:'سندات الدفع',sale:'فواتير البيع',sret:'مرتجعات البيع',pur:'فواتير الشراء',pret:'مرتجعات الشراء'};

  const refActionSvg={
    view:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>',
    print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/>',
    edit:'<path d="m4 16-.8 4.8L8 20l11.7-11.7a2.1 2.1 0 0 0-3-3L5 17"/><path d="m14.5 6.5 3 3"/>',
    delete:'<path d="M3 6h18M8 6V4h8v2m-10 0 1 14h10l1-14M10 10v6m4-6v6"/>',
    return:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',
    label:'<path d="M20 13 13 20 3 10V4h6z"/><circle cx="7.5" cy="7.5" r="1"/>'
  };
  function refAction(label,handler,icon,danger){
    return '<button type="button" class="'+(danger?'d':'g')+' factory-row-action" title="'+esc(label)+'" aria-label="'+esc(label)+'" onclick="'+esc(handler)+'"><svg class="factory-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(refActionSvg[icon]||refActionSvg.view)+'</svg></button>';
  }
  function refActionsWrap(actions){return '<span class="factory-row-actions">'+actions+'</span>';}
  function refVoucherActions(v){
    const id=JSON.stringify(String(v.id));
    let actions=refAction('عرض تفاصيل السند','refView('+id+',\'vch\')','view',false);
    actions+=refAction('طباعة السند / معاينة PDF','vPrint('+id+')','print',false);
    if(can('edit'))actions+=refAction('تعديل السند','editV('+id+')','edit',false);
    if(can('del'))actions+=refAction('تراجع آمن عن السند',"delRef('vch',"+id+")",'delete',true);
    return refActionsWrap(actions);
  }
  function refDateValue(row){return row?.date||row?.d||(row?.ts?lday(new Date(row.ts)):'')||'';}
  function refDateKey(value){
    const raw=String(value||'');
    if(/^\d{4}-\d{2}-\d{2}/.test(raw))return raw.slice(0,10);
    const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
    return m?m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0'):raw;
  }
  function refExportButton(){return '<button type="button" class="g factory-reference-export" data-reference-export="1">تصدير Excel</button>';}
  function refFilterRow(key,fields){const bar=fbar(key,fields).replace('</div></div><div class="filter-date-panel"',''+refExportButton()+'</div></div><div class="filter-date-panel"');return '<div class="factory-reference-filter-row">'+bar+'</div>';}
  function referenceSavedSearch(key){
    try{return sessionStorage.getItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+key)||"";}catch(_){return "";}
  }
  /* Reference screens used to hide rows with a plain inline display:none. On a
     phone each row is styled `display:grid !important` so it renders as a card,
     and an inline declaration without !important loses to that rule: the filter
     ran but nothing disappeared. Delegate to the shared implementation, which
     sets display with !important and honours the row's data-factory-search-text. */
  const referenceBaseSearchApply=factorySearchApply;
  factorySearchApply=function(input){
    const query=input?.value||"",scope=input?.dataset?.searchScope||"all";
    try{sessionStorage.setItem("factory-search:"+((CUR&&CUR.sid)||tab)+":"+scope,query);}catch(_){}
    referenceBaseSearchApply(input);
  };
  function referenceVoucherSearchText(v){
    const accountText=voucherAccounts(v).map(x=>an(x.a)+" "+cur_(x.a)).join(" ");
    const invoiceText=Object.keys(v.alloc||{}).map(id=>(S.docs||[]).find(d=>String(d.id)===String(id))?.no||"").join(" ");
    const order=(S.po||[]).find(o=>String(o.id)===String(v.link));
    const related=v.link==="sales"?"المبيعات عام":(order&&order.no)||"";
    return [v.no,v.title,v.who,pn(v.pid),v.desc,accountText,invoiceText,related].filter(Boolean).join(" ");
  }
  function renderVoucherTable(dir){
    const incoming=dir==="in",key="v"+dir;
    FL[key]=FL[key]||{};
    const date=row=>refDateKey(refDateValue(row));
    const query=referenceSavedSearch(key);
    const rows=(S.vch||[]).filter(v=>
      v.dir===dir&&(!query||factorySearchMatch(referenceVoucherSearchText(v),query))&&
      (!fv(key,"ac")||voucherAccounts(v).some(x=>String(x.a)===String(fv(key,"ac"))))&&
      (!fv(key,"from")||date(v)>=fv(key,"from"))&&(!fv(key,"to")||date(v)<=fv(key,"to"))&&
      (!fv(key,"amt1")||(Number(v.total)||0)>=Number(fv(key,"amt1")))&&
      (!fv(key,"amt2")||(Number(v.total)||0)<=Number(fv(key,"amt2")))&&
      (!fv(key,"linked")||(fv(key,"linked")==="yes"?Object.keys(v.alloc||{}).length>0:Object.keys(v.alloc||{}).length===0))
    ).sort((a,b)=>date(b).localeCompare(date(a))||(Number(b.ts)||0)-(Number(a.ts)||0));
    const accounts=(S.accts||[]).filter(a=>a.cash);
    const filters=[["q","text","المرجع أو الحساب أو الطرف"],["ac","sel",incoming?"حساب القبض":"حساب الدفع",[["","كل الحسابات"],...accounts.map(a=>[String(a.id),an(a.id)+" ("+cur_(a)+")"])]],["from","date","من تاريخ"],["to","date","إلى تاريخ"]];
    filters.push(["amt1","num","من مبلغ",null,false,1],["amt2","num","إلى مبلغ",null,false,1]);
    filters.push(["linked","sel","ربط الفواتير",[["","الكل"],["yes","مرتبط بفاتورة"],["no","غير مرتبط"]],false,1]);
    const data=rows.length?rows.map(v=>{
      const accountNames=voucherAccounts(v).map(x=>an(x.a)+(x.fc?" ("+f(x.fc)+" "+(x.cur||cur_(x.a))+")":"")).filter(Boolean).join("، ")||"—";
      const party=v.who||pn(v.pid)||"—",searchText=referenceVoucherSearchText(v);
      return "<tr data-factory-search-text=\""+esc(searchText)+"\"><td>"+esc(dfm(refDateValue(v)))+"</td><td dir=\"ltr\">"+esc(v.no||"—")+"</td><td>"+esc(accountNames)+"</td><td>"+esc(party)+"</td><td>"+esc(v.desc||"—")+"</td><td><strong class=\"factory-reference-amount\" dir=\"ltr\">"+f(v.total)+"</strong> <small>ج.م</small></td><td class=\"factory-reference-actions-cell\">"+refVoucherActions(v)+"</td></tr>";
    }).join(""):"<tr><td colspan=\"7\" class=\"mu factory-reference-empty-cell\">لا توجد سندات مطابقة في الفترة المحددة</td></tr>";
    const actions=can("edit")?"<button type=\"button\" class=\"new\" onclick=\"vForm(&#39;in&#39;)\">＋ سند قبض</button><button type=\"button\" class=\"g\" onclick=\"vForm(&#39;out&#39;)\">＋ سند دفع</button>":"";
    const title=incoming?"سندات القبض":"سندات الدفع";
    return ph("المقبوضات والمدفوعات",actions)+refFilterRow(key,filters)+
      "<section class=\"card factory-reference-table-card\"><div class=\"factory-reference-table-head\"><b>"+title+"</b><span>مرتبة من الأحدث إلى الأقدم</span></div>"+
      "<div class=\"factory-table-scroll\"><table class=\"l factory-reference-data-table\"><thead><tr><th>التاريخ</th><th>المرجع</th><th>حساب "+(incoming?"القبض":"الدفع")+"</th><th>"+(incoming?"العميل":"المورد")+"</th><th>البيان</th><th>المبلغ</th><th>الإجراءات</th></tr></thead><tbody>"+data+"</tbody></table></div></section>";
  }
  function refOriginalInvoiceCell(row){
    const id=row.originalId||row.originalDocId||row.baseDocId||'';
    const original=(S.docs||[]).find(d=>String(d.id)===String(id));
    if(original)return '<button type="button" class="g factory-original-invoice" onclick="inv(&quot;'+String(original.id).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'&quot;)">'+esc(original.no||'عرض الفاتورة')+'</button>';
    return esc(row.ref||row.originalNo||row.originalInvoiceNo||'—');
  }
  function refInvoiceActions(row,type){
    const id=JSON.stringify(String(row.id));
    let actions=refAction('عرض الفاتورة / طباعة / PDF','inv('+id+')','view',false);
    if(type==='sale'||type==='pur'){
      actions+=refAction(type==='sale'?'إنشاء مرتجع بيع':'إنشاء مرتجع شراء','retFrom('+id+')','return',false);
      if((row.lines||[]).some(line=>line.iid))actions+=refAction('طباعة ملصقات الباركود','docLb('+id+')','label',false);
    }
    if(can('edit'))actions+=refAction('تعديل الفاتورة','editDoc('+id+')','edit',false);
    if(can('del'))actions+=refAction('تراجع آمن عن الفاتورة',"delRef('doc',"+id+")",'delete',true);
    return refActionsWrap(actions);
  }
  function referenceInvoiceSearchText(d){
    const items=(d.lines||[]).flatMap(line=>[line.name,line.sku,line.barcode,line.v,line.note,codeOf(line)]);
    return [d.no,pn(d.pid),d.who,d.note,...items].filter(Boolean).join(" ");
  }
  function renderInvoiceTable(type){
    const key="d"+type,isSale=type==="sale"||type==="sret",isReturn=type==="sret"||type==="pret",isSaleInvoice=type==="sale",isPay=type==="sale"||type==="pur";
    FL[key]=FL[key]||{};
    const date=row=>refDateKey(refDateValue(row)),query=referenceSavedSearch(key);
    const filters=[["q","text","رقم الفاتورة أو العميل أو الصنف"],["cat","sel","التبويب",[["all","كل الأنواع"],["mfg","تصنيع"],["sup","مشتريات"]]]];
    if(isPay)filters.push(["st","sel","حالة السداد",[["","كل الحالات"],["مسددة","مسددة"],["مسددة جزئيًا","مسددة جزئيًا"],["غير مسددة","غير مسددة"]]]);
    filters.push(["from","date","من تاريخ"],["to","date","إلى تاريخ"]);
    // Secondary filters an accountant reaches for less often. They stay folded
    // away so the default bar stays short on a phone.
    filters.push(["amt1","num","من مبلغ",null,false,1],["amt2","num","إلى مبلغ",null,false,1]);
    filters.push(["cur","sel","العملة",[["","كل العملات"],...(S.curs||[]).map(c=>[c,c])],false,1]);
    filters.push(["pay","sel","حالة المرتجع",[["","الكل"],["posted","مرحّل"],["unposted","غير مرحّل"]],false,1]);
    const currencyOf=row=>{const account=(S.accts||[]).find(a=>String(a.id)===String(row.ac));return account?cur_(account):"EGP";};
    const postedOf=row=>(S.L||[]).some(l=>l.src==="doc"&&String(l.rid)===String(row.id))||!!row.manager_read_only;
    const rows=(S.docs||[]).filter(d=>
      d.t===type&&(!query||factorySearchMatch(referenceInvoiceSearchText(d),query))&&
      (!fv(key,"cat")||fv(key,"cat")==="all"||d.cat===fv(key,"cat"))&&
      (!fv(key,"st")||stOf(d)===fv(key,"st"))&&
      (!fv(key,"from")||date(d)>=fv(key,"from"))&&(!fv(key,"to")||date(d)<=fv(key,"to"))&&
      (!fv(key,"amt1")||(Number(d.total)||0)>=Number(fv(key,"amt1")))&&
      (!fv(key,"amt2")||(Number(d.total)||0)<=Number(fv(key,"amt2")))&&
      (!fv(key,"cur")||currencyOf(d)===fv(key,"cur"))&&
      (!fv(key,"pay")||(fv(key,"pay")==="posted"?postedOf(d):!postedOf(d)))
    ).sort((a,b)=>date(b).localeCompare(date(a))||(Number(b.ts)||0)-(Number(a.ts)||0));
    const title=type==="sale"?"فواتير البيع":type==="sret"?"مرتجعات البيع":type==="pur"?"فواتير الشراء":"مرتجعات الشراء";
    const data=rows.length?rows.map(row=>{
      const party=pn(row.pid)||row.who||"—",total=Number(row.total)||0,searchText=referenceInvoiceSearchText(row);
      const posted=(S.L||[]).some(l=>l.src==="doc"&&String(l.rid)===String(row.id));
      const status=isReturn?(posted||row.manager_read_only?"مرحّل":"غير مرحّل"):stOf(row);
      const statusLabel=status==="مسددة جزئيًا"?"جزئي":status;
      const statusClass=status==="مسددة"?"paid":status==="مسددة جزئيًا"?"partial":status==="غير مسددة"?"unpaid":posted||row.manager_read_only?"posted":"unposted";
      const actions=refInvoiceActions(row,type);
      if(isReturn){
        return "<tr data-factory-search-text=\""+esc(searchText)+"\"><td>"+esc(dfm(refDateValue(row)))+"</td><td dir=\"ltr\">"+esc(row.no||"—")+"</td><td dir=\"ltr\">"+refOriginalInvoiceCell(row)+"</td><td>"+esc(party)+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+f(total)+" <small>ج.م</small></td><td class=\"factory-reference-status-cell\"><span class=\"factory-reference-status "+statusClass+"\">"+esc(statusLabel)+"</span></td><td class=\"factory-reference-actions-cell\">"+actions+"</td></tr>";
      }
      const paid=paidOf(row),remaining=remOf(row);
      if(isSaleInvoice){
        return "<tr data-factory-search-text=\""+esc(searchText)+"\"><td>"+esc(dfm(refDateValue(row)))+"</td><td dir=\"ltr\">"+esc(row.no||"—")+"</td><td>"+esc(party)+"</td><td class=\"factory-reference-count\">"+(row.lines||[]).length+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+f(total)+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+(paid>.005?f(paid):"—")+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+f(remaining)+"</td><td class=\"factory-reference-status-cell\"><span class=\"factory-reference-status "+statusClass+"\">"+esc(statusLabel)+"</span></td><td class=\"factory-reference-actions-cell\">"+actions+"</td></tr>";
      }
      return "<tr data-factory-search-text=\""+esc(searchText)+"\"><td>"+esc(dfm(refDateValue(row)))+"</td><td dir=\"ltr\">"+esc(row.no||"—")+"</td><td>"+esc(party)+"</td><td class=\"factory-reference-count\">"+(row.lines||[]).length+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+f(total)+"</td><td class=\"factory-reference-amount\" dir=\"ltr\">"+(paid>.005?f(paid):"—")+"</td><td class=\"factory-reference-amount\" dir=\"ltr\"><strong>"+f(remaining)+"</strong> <small>ج.م</small></td><td class=\"factory-reference-actions-cell\">"+actions+"</td></tr>";
    }).join(""):"<tr><td colspan=\""+(isReturn?7:isSaleInvoice?9:8)+"\" class=\"mu factory-reference-empty-cell\">لا توجد مستندات مطابقة في الفترة المحددة</td></tr>";
    const headingAction=can("edit")?"<button type=\"button\" class=\"new\" onclick=\"docForm(&#39;"+type+"&#39;)\">＋ مستند جديد</button>":"";
    const headers=isReturn?
      "<th>التاريخ</th><th>المرجع</th><th>الفاتورة الأصلية</th><th>"+(isSale?"العميل":"المورد")+"</th><th>الصافي بعد الخصم</th><th>الحالة</th><th>الإجراءات</th>":
      "<th>التاريخ</th><th>المرجع</th><th>"+(isSale?"العميل":"المورد")+"</th><th>عدد الأصناف</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th>"+(isSaleInvoice?"<th>الحالة</th>":"")+"<th>الإجراءات</th>";
    return ph("الفواتير والمرتجعات",headingAction)+refFilterRow(key,filters)+
      "<section class=\"card factory-reference-table-card\"><div class=\"factory-reference-table-head\"><b>"+title+"</b><span>"+(isReturn?(type==="sret"?"المرجع بالفاتورة الأصلية":"مرتبطة بفاتورة الشراء الأصلية"):"آخر فاتورة أولاً")+"</span></div>"+
      "<div class=\"factory-table-scroll\"><table class=\"l factory-reference-data-table\"><thead><tr>"+headers+"</tr></thead><tbody>"+data+"</tbody></table></div></section>";
  }
  function installLiveReferenceScreens(){
    originalScreens.rc=()=>renderVoucherTable('in');
    originalScreens.py=()=>renderVoucherTable('out');
    originalScreens.sale=()=>renderInvoiceTable('sale');
    originalScreens.sret=()=>renderInvoiceTable('sret');
    originalScreens.pur=()=>renderInvoiceTable('pur');
    originalScreens.pret=()=>renderInvoiceTable('pret');
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-reference-export]');
    if(!button)return;
    const surface=button.closest('.factory-reference-screen-body');
    const table=surface?.querySelector('.factory-reference-data-table');
    if(!table){toast('لا يوجد جدول لتصديره');return;}
    xl(table,[...table.querySelectorAll('tbody tr')]);
  });

  function renderReferenceGroup(group){
    const permitted=new Set(allowed().map(x=>x[0]));
    const visibleIds=group.ids.filter(id=>permitted.has(id)&&typeof originalScreens[id]==='function');
    if(!visibleIds.length)return '<div class="factory-reference-empty">لا توجد شاشات متاحة لهذا الحساب</div>';
    const active=visibleIds.includes(CUR?.sid)?CUR.sid:visibleIds[0];
    const template=document.createElement('template');
    template.innerHTML=originalScreens[active]();
    const heading=template.content.querySelector('.ph');
    const actions=heading?.querySelector('.row')?.innerHTML||'';
    heading?.remove();
    const tabs=visibleIds.length>1
      ? '<div class="preview-module-tabs" role="tablist" aria-label="'+esc(group.title)+'">'+visibleIds.map(id=>'<button type="button" role="tab" data-preview-screen-tab="'+id+'" aria-selected="'+String(id===active)+'" class="'+(id===active?'active':'')+'">'+esc(referenceTabLabels[id]||N[id]||id)+'</button>').join('')+'</div>'
      : '';
    return ph(group.title,actions)+tabs+'<div class="factory-reference-screen-body">'+template.innerHTML+'</div>';
  }
  function installReferenceScreens(){
    if(referenceTabsInstalled)return;
    referenceTabsInstalled=true;
    ['cust','supp','rc','py','sale','sret','pur','pret'].forEach(id=>{originalScreens[id]=SCR[id];});
    ['cust','supp'].forEach(id=>SCR[id]=()=>renderReferenceGroup(referenceGroups.find(x=>x.key==='partners')));
    ['rc','py'].forEach(id=>SCR[id]=()=>renderReferenceGroup(referenceGroups.find(x=>x.key==='vouchers')));
    ['sale','sret','pur','pret'].forEach(id=>SCR[id]=()=>renderReferenceGroup(referenceGroups.find(x=>x.key==='invoices')));
    const labels={
      home:'الملخص',bank:'الحسابات النقدية والبنوك',cust:'العملاء والموردون',supp:'العملاء والموردون',
      rc:'المقبوضات والمدفوعات',py:'المقبوضات والمدفوعات',
      sale:'الفواتير والمرتجعات',sret:'الفواتير والمرتجعات',pur:'الفواتير والمرتجعات',pret:'الفواتير والمرتجعات',
      stock:'الأصناف والمخازن',prod:'أوامر الإنتاج',coa:'شجرة الحسابات',rep:'التقارير',
      statements:'القوائم المالية',je:'قيود اليومية',emp:'الموظفون والصلاحيات',ai:'مساعد العمل',tl:'السجل الزمني',set:'الإعدادات'
    };
    Object.assign(N,labels);
    Object.assign(EN,{'العملاء والموردون':'Customers and suppliers','المقبوضات والمدفوعات':'Receipts and payments','الفواتير والمرتجعات':'Invoices and returns','الأصناف والمخازن':'Items and warehouses','شجرة الحسابات':'Chart of accounts','الموظفون والصلاحيات':'Employees and permissions','مساعد بيانات الشركة':'Company data assistant'});
  }
  function renderReferenceSidebar(){
    const sb=document.getElementById('sb'),scroll=sb?.querySelector('.sb-nav-scroll');
    if(!scroll)return;
    const sourceLinks=new Map([...scroll.querySelectorAll('a')].map(a=>[a.getAttribute('onclick')?.match(/'([^']+)'/)?.[1],a]));
    const permitted=new Set(allowed().map(x=>x[0]));
    const current=CUR?.kind==='screen'?CUR.sid:tab;
    const fragment=document.createDocumentFragment();
    const sidebarOrder=window.factorySidebarOrder();
    [...referenceGroups].sort((a,b)=>sidebarOrder.indexOf(a.key)-sidebarOrder.indexOf(b.key)).forEach(group=>{
      // Hidden screens must disappear from the sidebar too, otherwise the
      // screen picker would look broken for every grouped screen.
      const hidden=new Set((typeof S!=='undefined'&&S&&S.hide)||[]);
      const ids=group.ids.filter(id=>permitted.has(id)&&!hidden.has(id));
      if(!ids.length)return;
      const target=ids.includes(current)?current:ids[0];
      const source=sourceLinks.get(target)||sourceLinks.get(ids[0]);
      const link=document.createElement('a');
      link.href='#';
      link.className='factory-nav-link'+(group.ids.includes(current)?' on':'');
      link.setAttribute('data-reference-nav',group.key);
      link.setAttribute('aria-current',group.ids.includes(current)?'page':'false');
      const icon=source?.querySelector('svg.nav-ico');
      if(icon)link.appendChild(icon.cloneNode(true));
      else{
        const fallback=document.createElement('span');fallback.className='factory-nav-fallback';fallback.textContent='•';link.appendChild(fallback);
      }
      const label=document.createElement('span');label.className='factory-nav-label';label.textContent=group.title;link.appendChild(label);
      link.addEventListener('click',e=>{e.preventDefault();handleNavClick(e,target);});
      link.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();go(target,0,true);}});
      link.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();});
      fragment.appendChild(link);
    });
    scroll.replaceChildren(fragment);
    applySidebarMode();
  }
  function onUiClick(e){
    const screenTab=e.target.closest('[data-preview-screen-tab]');if(screenTab){const target=screenTab.dataset.previewScreenTab;if(target&&target!==CUR?.sid)go(target,1);return;}
    const summaryMove=e.target.closest('[data-summary-move]');if(summaryMove){const order=summaryOrder(metricData()),index=order.indexOf(summaryMove.dataset.summaryMove),next=index+Number(summaryMove.dataset.summaryDirection||0);if(index>=0&&next>=0&&next<order.length){[order[index],order[next]]=[order[next],order[index]];uiPrefs.summaryOrder=order;saveUiPrefs();render();const panel=document.getElementById('factory-summary-customize-panel');if(panel&&!panel.hidden){panel.querySelector('.factory-summary-settings').outerHTML=summarySettingsHtml(metricData(),summaryLayout(metricData()));panel.querySelectorAll('[data-summary-place]').forEach(select=>select.value=summaryLayout(metricData())[select.dataset.summaryPlace]||'hidden');}}return;}
    const finTarget=e.target.closest('[data-fin-account],[data-fin-type],[data-fin-profit]');if(finTarget){e.preventDefault();e.stopPropagation();const from=finTarget.dataset.finFrom||'',to=finTarget.dataset.finTo||'';if(finTarget.dataset.finAccount)openAccountTreeLedger(finTarget.dataset.finAccount,from,to);else{const types=finTarget.dataset.finProfit?['I','X']:[finTarget.dataset.finType],ids=(S.accts||[]).filter(a=>types.includes(a.t)).map(a=>a.id);openFinancialLedger(ids,finTarget.dataset.finProfit?'صافي الربح / الخسارة':({I:'الإيرادات',X:'المصروفات',A:'الأصول',L:'الالتزامات',Q:'حقوق الملكية'}[types[0]]||'الحسابات'),from,to);}return;}
    const summaryTarget=e.target.closest('[data-summary-screen]');if(summaryTarget){const key=summaryTarget.dataset.summaryKey;if(key==='assets')fsState.kind='balance';else if(key==='profit')fsState.kind='income';if(summaryTarget.dataset.summaryScreen==='rep')R.rep='sale';go(summaryTarget.dataset.summaryScreen);return;}
    const recent=e.target.closest('[data-open-source]');if(recent){openRef(recent.dataset.openSource,recent.dataset.openId);return;}
    if(e.target.closest('#factory-summary-hide')){uiPrefs.hideNumbers=!uiPrefs.hideNumbers;saveUiPrefs();document.getElementById('factory-summary-kpis')?.classList.toggle('factory-hide-numbers',uiPrefs.hideNumbers);document.querySelector('.factory-summary-balances')?.classList.toggle('factory-hide-numbers',uiPrefs.hideNumbers);document.querySelector('.factory-summary-recent')?.classList.toggle('factory-hide-numbers',uiPrefs.hideNumbers);const b=document.getElementById('factory-summary-hide');if(b){b.textContent=uiPrefs.hideNumbers?'إظهار الأرقام':'إخفاء الأرقام';b.setAttribute('aria-pressed',String(uiPrefs.hideNumbers));}return;}
    const periodToggle=e.target.closest('[data-fs-period-toggle]');if(periodToggle){const fields=document.querySelector('[data-fs-period-fields]');if(fields){fields.hidden=!fields.hidden;periodToggle.setAttribute('aria-expanded',String(!fields.hidden));periodToggle.textContent=fields.hidden?'▾ إظهار الفترة':'▴ إخفاء الفترة';}return;}
    const fs=e.target.closest('[data-fs-kind]');if(fs){setFinancialKind(fs.dataset.fsKind);return;}
    if(e.target.closest('[data-fs-apply]')){const from=document.getElementById('factory-fs-from')?.value||'',to=document.getElementById('factory-fs-to')?.value||'';if(!from||!to){toast('حدد تاريخ بداية ونهاية الفترة');return;}if(applyFinancialPeriod(from,to))render();return;}
  }
  document.addEventListener('click',onUiClick);
  document.addEventListener('keydown',event=>{const row=event.target.closest?.('.factory-summary-recent-row[role="button"]');if(row&&(event.key==='Enter'||event.key===' ')){event.preventDefault();openRef(row.dataset.openSource,row.dataset.openId);}});
  document.addEventListener('input',e=>{
    if(e.target?.id==='factory-fs-from'){const end=document.getElementById('factory-fs-to');if(end)end.min=e.target.value||'';}
    if(e.target?.id==='factory-fs-to'){const start=document.getElementById('factory-fs-from');if(start)start.max=e.target.value||'';}
  });
  document.addEventListener('click',e=>{
    const open=e.target.closest('#factory-summary-customize-open');
    if(open){let panel=document.getElementById('factory-summary-customize-panel');if(!panel){panel=document.createElement('div');panel.id='factory-summary-customize-panel';panel.className='factory-summary-customize-overlay';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','تخصيص الملخص');panel.innerHTML='<section class="factory-summary-customize-window"><header><h3>تخصيص الملخص</h3><button type="button" class="g" data-summary-customize-close aria-label="إغلاق">×</button></header>'+summarySettingsHtml(metricData(),summaryLayout(metricData()))+'<p class="mu">اختر البطاقات وترتيبها ومكان ظهورها. تُحفظ التفضيلات لهذا المستخدم على هذا الجهاز.</p></section>';panel.querySelectorAll('[data-summary-place]').forEach(select=>select.value=summaryLayout(metricData())[select.dataset.summaryPlace]||'hidden');document.body.appendChild(panel);}panel.hidden=false;return;}
    if(e.target.closest('[data-summary-customize-close]')||e.target.id==='factory-summary-customize-panel'){const panel=document.getElementById('factory-summary-customize-panel');if(panel)panel.hidden=true;return;}
    
  });
  document.addEventListener('change',e=>{
    if(e.target.matches('#factory-fs-from,#factory-fs-to')){
      // Only the statement body is replaced here. Re-rendering the whole screen
      // would destroy the date inputs mid-edit, which closed the native picker
      // before the second date could be chosen.
      const from=document.getElementById('factory-fs-from')?.value||'',to=document.getElementById('factory-fs-to')?.value||'';
      const start=document.getElementById('factory-fs-from'),end=document.getElementById('factory-fs-to');
      if(start)start.max=to||'';
      if(end)end.min=from||'';
      if(from&&to)applyFinancialPeriod(from,to,{partial:true});
      return;
    }
    const s=e.target.closest('[data-summary-place]');if(s){uiPrefs.summary=uiPrefs.summary||{};uiPrefs.summary[s.dataset.summaryPlace]=s.value;saveUiPrefs();render();return;}
  });

  function extendSettings(){
    /* Summary customization lives with tab customization; theme choices have one home. */
  }
  function addStatementNavigation(){
    if(!T.some(x=>x[0]==='statements'))T.push(['statements',ico('report'),'القوائم المالية']);
    N.statements='القوائم المالية';
    CLOUD_SCREEN_PERMISSIONS.statements='reports';
    SCR.statements=renderFinancialStatements;
    const originalNav=nav;
    nav=function(){originalNav();renderReferenceSidebar();if(LANGEN)trTree(document.getElementById('sb'));const brand=document.querySelector('#sb .br');if(brand){brand.title=S.name||'MS Factory';brand.setAttribute('aria-label',S.name||'MS Factory');}const company=String(S.name||'MS Factory');document.title=company;document.querySelectorAll('meta[name="application-name"],meta[name="apple-mobile-web-app-title"]').forEach(m=>m.setAttribute('content',company)); };
  }
  function installHeaderControls(){
    const top=document.getElementById('top');if(!top)return;
    if(!document.getElementById('mobile-preview-btn')){const b=document.createElement('button');b.id='mobile-preview-btn';b.type='button';b.textContent='▯';b.title='معاينة عرض الهاتف';b.setAttribute('aria-label','تبديل عرض الهاتف');b.addEventListener('click',togglePreviewViewport);document.getElementById('net')?.insertAdjacentElement('afterend',b);}
    if(!document.getElementById('factory-theme-open')){const b=document.createElement('button');b.id='factory-theme-open';b.type='button';b.textContent='🎨';b.title='ألوان البرنامج';b.setAttribute('aria-label','اختيار ألوان البرنامج');document.getElementById('thb')?.insertAdjacentElement('beforebegin',b);}
  }
  function boot(){
    SCR.home=renderHome;addStatementNavigation();installReferenceScreens();installLiveReferenceScreens();extendSettings();installHeaderControls();installThemePopover();
    applyAccent(uiPrefs.accent||'teal',uiPrefs.customColor||colors[uiPrefs.accent||'teal']?.color,false);
    const oldApplyPref=applyPref;applyPref=function(){oldApplyPref();applyAccent(uiPrefs.accent||'teal',uiPrefs.customColor||colors[uiPrefs.accent||'teal']?.color,false);};
    const oldTogTheme=togTheme;togTheme=function(){oldTogTheme();};
    if(CUR&&CUR.kind==='screen'&&CUR.sid==='home')render();
    const oldRender=render;render=function(){oldRender();if(LANGEN)trTree(document.getElementById('m'));if(CUR?.kind==='screen'&&['home','set'].includes(CUR.sid)){refreshSummarySettings();document.querySelectorAll('#m [data-factory-accent]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.factoryAccent===(uiPrefs.accent||'teal'))));}};
    window.addEventListener('factory-database-ready',()=>{
      fsState.from=S.per?.from||fsState.from;
      fsState.to=S.per?.to||fsState.to;
      try{localStorage.setItem('ms-factory-financial-period-v1',JSON.stringify({from:fsState.from,to:fsState.to,kind:fsState.kind||'income'}));}catch(_){}
      cachePublicFactoryBranding();nav();render();
    },{once:true});
    window.addEventListener('factory-language-changed',()=>{applyAccent(uiPrefs.accent||'teal',uiPrefs.customColor||colors[uiPrefs.accent||'teal']?.color,false);});
    document.addEventListener('click',e=>{const mode=e.target.closest('[data-factory-theme]');if(mode&&!mode.closest('#factory-theme-popover'))setThemeMode(mode.dataset.factoryTheme);const accent=e.target.closest('[data-factory-accent]');if(accent&&!accent.closest('#factory-theme-popover'))applyAccent(accent.dataset.factoryAccent,colors[accent.dataset.factoryAccent]?.color);if(e.target.closest('#factory-open-theme-inline')){const p=document.getElementById('factory-theme-popover');if(p)p.hidden=false;}});
    document.addEventListener('input',e=>{if(e.target.matches('[data-factory-custom-color]'))applyAccent('custom',e.target.value);});
  }
  boot();
})();
