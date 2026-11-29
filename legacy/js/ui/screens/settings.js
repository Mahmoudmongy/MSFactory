function factoryProductionReadOnlyForm(){
 const connected=window.MSFACTORY_PRODUCTION_READ_ONLY===true;
 if(connected){
  sh('<h3>بيانات Production — قراءة فقط</h3><p class="mu">المعاينة متصلة الآن ببيانات Production من خلال واجهة API مستقلة. كل عمليات الإضافة والتعديل والحذف معطلة.</p><div class="factory-readonly-status"><b>متصل بحساب Production</b><span>لا يتم إرسال أي عمليات كتابة إلى قاعدة Production.</span></div><div class="row fpage-actions"><button type="button" class="g" onclick="factoryDisconnectProductionReadOnlyFromForm()">قطع الاتصال والعودة لبيانات الاختبار</button></div>');
  return;
 }
 sh('<h3>اتصال مباشر ببيانات Production</h3><p class="mu">أدخل بيانات حساب Production. سيتم حفظ جلسة الدخول الآمنة فقط، ولن يتم حفظ كلمة المرور. الاتصال مخصص للقراءة فقط.</p><label for="factory-production-username">اسم المستخدم</label><input id="factory-production-username" type="text" autocomplete="username" placeholder="اسم مستخدم Production"><label for="factory-production-password">كلمة المرور</label><input id="factory-production-password" type="password" autocomplete="current-password" placeholder="كلمة مرور Production"><div class="row fpage-actions"><button type="button" onclick="factoryConnectProductionReadOnlyFromForm()">اتصال ببيانات Production</button><button type="button" class="g" onclick="cl()">رجوع</button></div><p id="factory-production-error" class="factory-production-error" role="alert" hidden></p>');
}
async function factoryConnectProductionReadOnlyFromForm(){
 const username=document.getElementById("factory-production-username")?.value||"";
 const passwordInput=document.getElementById("factory-production-password");
 const password=passwordInput?.value||"";
 const button=document.querySelector('button[onclick="factoryConnectProductionReadOnlyFromForm()"]');
 const errorNode=document.getElementById("factory-production-error");
 if(button)button.disabled=true;
 if(errorNode){errorNode.hidden=true;errorNode.textContent="";}
 try{
  await window.factoryConnectProductionReadOnly(username,password);
  if(passwordInput)passwordInput.value="";
  await window.__factoryDatabaseSyncNow?.();
  toast("تم الاتصال ببيانات Production بوضع القراءة فقط");
  cl();
 }catch(error){
  if(errorNode){errorNode.textContent=error?.message||"تعذر الاتصال ببيانات Production";errorNode.hidden=false;}
  else toast(error?.message||"تعذر الاتصال ببيانات Production");
 }finally{if(button)button.disabled=false;}
}
async function factoryDisconnectProductionReadOnlyFromForm(){
 try{
  await window.factoryDisconnectProductionReadOnly?.();
  await window.__factoryDatabaseSyncNow?.();
  toast("تم قطع اتصال Production والعودة إلى بيانات الاختبار");
  cl();
 }catch(error){toast(error?.message||"تعذر قطع الاتصال");}
}
function factoryAppearance(){
 const dark=document.documentElement.getAttribute("data-theme")==="dark",active=document.documentElement.getAttribute("data-accent")||"blue";
 const customColor=/^#[0-9a-f]{6}$/i.test(String(PRF.customAccent||""))?PRF.customAccent:"#1565c0";
 const palettes=[["blue","أزرق","#1877f2"],["green","أخضر","#15803d"],["purple","بنفسجي","#7c3aed"],["teal","تركواز","#0e7490"],["orange","برتقالي","#c2410c"],["rose","وردي","#be123c"],["white","أبيض","#ffffff"],["custom","لون مخصص",customColor]];
 const choices=palettes.map(([id,label,color])=>'<button type="button" class="factory-accent-choice" data-factory-accent="'+id+'" aria-pressed="'+(active===id)+'" onclick="setFactoryAccent(\\''+id+'\\')"><span class="factory-accent-swatch" style="--palette-color:'+color+'" aria-hidden="true"></span><span>'+label+'</span></button>').join("");
 const picker='<label class="factory-custom-accent-control"><span>اختيار درجة اللون المخصص</span><input type="color" aria-label="اختيار درجة اللون المخصص" value="'+customColor+'" onchange="setFactoryCustomAccent(this.value)"></label>';
 sh('<h3>الألوان والمظهر</h3><p class="mu">اختر لون الهوية المناسب للبرنامج. يتم حفظ اختيارك على هذا الجهاز ويمكن تغييره في أي وقت.</p><div class="factory-accent-choices" aria-label="ألوان البرنامج">'+choices+'</div>'+picker+'<div class="row"><button type="button" class="g" onclick="togTheme();cl()">التبديل إلى الوضع '+(dark?'الفاتح':'الداكن')+'</button></div>');
}
/* MSFactory UI — settings and configuration screen renderer. */
function factoryRenderSettingsScreen(){
 const groups=[
  {title:"إعدادات الشركة",items:[["company","بيانات الشركة","bizForm()"]]},
  {title:"إدارة الحسابات والموارد",items:[["coa","شجرة الحسابات","go('coa')"],["warehouse","مخازن فرعية","wForm()"],["employee","الموظفون والصلاحيات","go('emp')"],["customize","شاشات القائمة الجانبية","go('screens')"],["sidebar","ترتيب القائمة الجانبية","sidebarOrderForm()"],["layout","ترتيب العرض","layoutForm()"]]},
  {title:"الأدوات والمظهر",items:[["appearance","الألوان والمظهر","factoryAppearance()"]]},
  {title:"مصدر البيانات",items:[["database","بيانات Production (قراءة فقط)","factoryProductionReadOnlyForm()"]]},
  {title:"الأدوات والملفات",items:[["print","قوالب الطباعة","tplForm()"],["import","استيراد من Excel","impForm()"]]},
  {title:"التسعير",items:[["margin","هامش الربح المقترح","pctForm()"]]}
 ];
 if(canManageManagerImport())groups[3].items.push(["manager","استيراد Manager.io","managerImportForm()"]);
 if(canInstall()&&!isStandalone())groups[3].items.push(["install","تثبيت التطبيق","promptInstall()"]);
 const tile=t=>'<button type="button" class="tile" onclick="'+t[2]+'"><span class="tile-ico" style="--icon-color:'+icoColor(t[0])+'">'+ico(t[0])+'</span><span>'+t[1]+'</span></button>';
 return ph(N.set)+'<div class="factory-settings-groups">'+groups.map(group=>'<section class="factory-settings-group"><h3>'+group.title+'</h3><div class="tiles">'+U(group.items,tile)+'</div></section>').join('')+'</div>';
}
