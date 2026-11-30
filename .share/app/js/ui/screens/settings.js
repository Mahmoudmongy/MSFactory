function factoryAppearance(){
 const dark=document.documentElement.getAttribute("data-theme")==="dark";
 sh('<h3>الألوان والمظهر</h3><p class="mu">يستخدم التطبيق اللون الأخضر المعتمد، ويمكنك التبديل بين الوضع الفاتح والداكن.</p><div class="row"><button type="button" onclick="togTheme();cl()">التبديل إلى الوضع '+(dark?'الفاتح':'الداكن')+'</button></div>');
}
/* MSFactory UI — settings and configuration screen renderer. */
function factoryRenderSettingsScreen(){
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
}
