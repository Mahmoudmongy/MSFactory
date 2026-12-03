function factoryAppearance(){
 const dark=document.documentElement.getAttribute("data-theme")==="dark",active=document.documentElement.getAttribute("data-accent")||"blue";
 const customColor=/^#[0-9a-f]{6}$/i.test(String(PRF.customAccent||""))?PRF.customAccent:"#1565c0";
 const palettes=[["blue","أزرق","#1877f2"],["green","أخضر","#15803d"],["purple","بنفسجي","#7c3aed"],["teal","تركواز","#0e7490"],["orange","برتقالي","#c2410c"],["rose","وردي","#be123c"],["white","أبيض","#ffffff"],["custom","لون مخصص",customColor]];
 const choices=palettes.map(([id,label,color])=>'<button type="button" class="factory-accent-choice" data-factory-accent="'+id+'" aria-pressed="'+(active===id)+'" onclick="setFactoryAccent(\''+id+'\')"><span class="factory-accent-swatch" style="--palette-color:'+color+'" aria-hidden="true"></span><span>'+label+'</span></button>').join("");
 const picker='<label class="factory-custom-accent-control"><span>اختيار درجة اللون المخصص</span><input type="color" aria-label="اختيار درجة اللون المخصص" value="'+customColor+'" onchange="setFactoryCustomAccent(this.value)"></label>';
 sh('<h3>الألوان والمظهر</h3><p class="mu">اختر لون الهوية المناسب للبرنامج. يتم حفظ اختيارك على هذا الجهاز ويمكن تغييره في أي وقت.</p><div class="factory-accent-choices" aria-label="ألوان البرنامج">'+choices+'</div>'+picker+'<div class="row"><button type="button" class="g" onclick="togTheme();cl()">التبديل إلى الوضع '+(dark?'الفاتح':'الداكن')+'</button></div>');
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
 if(canManageManagerImport()){groups[3].items.push(["manager","استيراد Manager.io","managerImportForm()"]);groups[3].items.push(["history","السجل التاريخي","openManagerHistory()"]);}
 if(canInstall()&&!isStandalone())groups[3].items.push(["install","تثبيت التطبيق","promptInstall()"]);
 const tile=t=>'<button type="button" class="tile" onclick="'+t[2]+'"><span class="tile-ico" style="--icon-color:'+icoColor(t[0])+'">'+ico(t[0])+'</span><span>'+t[1]+'</span></button>';
 return ph(N.set)+'<div class="factory-settings-groups">'+groups.map(group=>'<section class="factory-settings-group"><h3>'+group.title+'</h3><div class="tiles">'+U(group.items,tile)+'</div></section>').join('')+'</div>';
}
