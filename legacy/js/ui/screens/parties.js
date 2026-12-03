/* MSFactory UI — customers and suppliers screen renderer. */
function factoryRenderPartyScreen(isCustomer){
 const key=isCustomer?"cust":"supp",query=fv(key,"q"),balanceFilter=fv(key,"b");
 const govFilter=fv(key,"gov"),typeFilter=fv(key,"tp"),stateFilter=fv(key,"act");
 const govList=[...new Set((S.partners||[]).map(p=>String(p.gov||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ar"));
 const people=(S.partners||[]).filter(p=>(isCustomer?p.c:p.s)&&(!query||ci(p.name,query)||ci(partyPhone(p),query)||ci(p.gov,query)||ci(p.city,query))&&(!balanceFilter||(balanceFilter==="lo"?supplierShownBalance(p,!isCustomer)>.005:balanceFilter==="er"?supplierShownBalance(p,!isCustomer)<-.005:Math.abs(supplierShownBalance(p,!isCustomer))<=.005))&&(!govFilter||String(p.gov||"")===govFilter)&&(!typeFilter||(p.type||"r")===typeFilter)&&(!stateFilter||(stateFilter==="on"?(p.active!==false&&p.is_active!==false&&p.status!=="inactive"):(p.active===false||p.is_active===false||p.status==="inactive"))));
 people.sort((a,b)=>supplierShownBalance(b,!isCustomer)-supplierShownBalance(a,!isCustomer)||String(a.name||"").localeCompare(String(b.name||""),"ar"));
 const rows=U(people,p=>{
  const status=p.active===false||p.is_active===false||p.status==="inactive"?"موقوف":p.active===true||p.is_active===true||p.status==="active"?"نشط":"—";
  return '<tr><td data-label="الاسم">'+factoryEsc(p.name||"—")+'</td><td data-label="الموبايل" dir="ltr">'+factoryEsc(partyPhone(p)||"—")+'</td><td data-label="نوع التعامل">'+(p.type==="w"?"جملة":"قطاعي")+'</td><td data-label="الرصيد">'+lk(btxt(supplierShownBalance(p,!isCustomer)),'drillPartner('+Number(p.id)+')')+'</td><td data-label="الحالة"><span class="factory-partner-status '+(status==="نشط"?"active":status==="موقوف"?"inactive":"")+'">'+status+'</span></td><td data-label="الإجراءات" class="factory-row-actions"><button type="button" class="g factory-icon-action" title="عرض البيانات وكشف الحساب" aria-label="عرض البيانات وكشف الحساب" onclick="partyView('+Number(p.id)+','+(isCustomer?1:0)+')">◉</button>'+(can("edit")?'<button type="button" class="g factory-icon-action" title="تعديل البيانات" aria-label="تعديل البيانات" onclick="pForm('+(isCustomer?1:0)+','+Number(p.id)+')">✎</button>':'')+'</td><td data-label="المحافظة">'+factoryEsc(p.gov||"—")+'</td><td data-label="المدينة">'+factoryEsc(p.city||"—")+'</td><td data-label="العنوان">'+factoryEsc(p.adr||"—")+'</td></tr>';
 });
 return ph(isCustomer?"العملاء":"الموردون",(can("edit")?'<button type="button" class="new" onclick="pForm('+(isCustomer?1:0)+')">+ '+(isCustomer?"عميل جديد":"مورد جديد")+'</button>':''))+fbar(key,[["q","text","الاسم / الموبايل / المحافظة / المدينة"],["b","sel","الرصيد",[["","الكل"],["lo","مستحق للشركة"],["er","مستحق للطرف"],["z","متزن"]]],["gov","sel","المحافظة",[["","كل المحافظات"],...govList.map(g=>[g,g])],false,1],["tp","sel","نوع التعامل",[["","الكل"],["r","قطاعي"],["w","جملة"]],false,1],["act","sel","الحالة",[["","الكل"],["on","نشط"],["off","موقوف"]],false,1]])+unlinkedPartyReview()+'<section class="card factory-data-panel factory-party-panel"><div class="factory-panel-head"><b>'+(isCustomer?"قائمة العملاء":"قائمة الموردين")+'</b><span>'+people.length+' '+(isCustomer?"عميل":"مورد")+'</span></div><div class="factory-table-scroll"><table id="factory-partner-table" class="l factory-custom-filtered factory-summary-partners" data-summary-kind="partners"><thead><tr><th>الاسم</th><th>الموبايل</th><th>نوع التعامل</th><th>الرصيد</th><th>الحالة</th><th>الإجراءات</th><th data-column-default-hidden="true">المحافظة</th><th data-column-default-hidden="true">المدينة</th><th data-column-default-hidden="true">العنوان</th></tr></thead><tbody>'+(rows||'<tr><td colspan="9" class="mu">لا توجد بيانات مطابقة</td></tr>')+'</tbody></table></div></section>';
}

/* Party detail and editor views; mutations remain in app.js. */
function pForm(c,id){
 if(id&&!can("edit"))return;
 const p=id?S.partners.find(x=>x.id==id):null;
 if(id&&!p)return;
 const govOptions=U(Object.keys(S.geo||{}),g=>'<option value="'+factoryEsc(g)+'"></option>').join("");
 const cityOptions=U(S.geo?.[p?.gov||""]||[],city=>'<option value="'+factoryEsc(city)+'"></option>').join("");
 sh('<h3>'+(p?"تعديل بيانات":c?"عميل جديد":"مورد جديد")+'</h3>'+
  '<div class="factory-party-form">'+
   '<div class="factory-party-row factory-party-primary">'+
    '<label class="factory-party-field factory-party-name"><span>الاسم</span><input id="b1" placeholder="محلات الأمل" value="'+factoryEsc(p?.name||"")+'"></label>'+
    '<label class="factory-party-field factory-party-phone"><span>رقم التليفون</span><input id="b2" type="tel" dir="ltr" placeholder="01012345678" value="'+factoryEsc(p?.phone||"")+'"></label>'+
    '<label class="factory-party-field factory-party-governorate"><span>المحافظة</span><input id="gv" list="factory-governorates" autocomplete="off" placeholder="اختر أو اكتب المحافظة" value="'+factoryEsc(p?.gov||"")+'" oninput="updateGeoAddButton()" onchange="gvChg()"></label>'+
   '</div>'+
   '<datalist id="factory-governorates">'+govOptions+'</datalist>'+
   '<div class="factory-party-row factory-party-address">'+
    '<label class="factory-party-field factory-party-city"><span>المدينة</span><input id="ct2" list="factory-cities" autocomplete="off" placeholder="اختر أو اكتب المدينة" value="'+factoryEsc(p?.city||"")+'" oninput="updateGeoAddButton()"></label>'+
    '<datalist id="factory-cities">'+cityOptions+'</datalist>'+
    '<label class="factory-party-field factory-party-address-detail"><span>العنوان بالتفصيل</span><input id="adr" placeholder="الشارع / العمارة / الدور" value="'+factoryEsc(p?.adr||"")+'"></label>'+
    '<button type="button" class="g factory-geo-add" id="geoAddBtn" disabled onclick="geoAdd()">+ إضافة مدينة أو محافظة</button>'+
   '</div>'+
   '<div class="factory-party-row factory-party-flags">'+
    '<label class="factory-party-field factory-party-type"><span>نوع التعامل</span><select id="b5"><option value="r" '+(p&&p.type==="r"?"selected":"")+'>قطاعي</option><option value="w" '+(p&&p.type==="w"?"selected":"")+'>جملة</option></select></label>'+
    '<label class="factory-party-field factory-party-status-field"><span>الحالة</span>'+(p?'<select id="b6"><option value="active"'+(partyIsActive(p)?" selected":"")+'>نشط</option><option value="inactive"'+(partyIsActive(p)?"":" selected")+'>موقوف</option></select>':'<span class="factory-partner-status active">نشط</span>')+'</label>'+
    '<label class="factory-party-check"><input type="checkbox" id="b3" '+(p?(p.c?"checked":""):c?"checked":"")+'> عميل</label>'+
    '<label class="factory-party-check"><input type="checkbox" id="b4" '+(p?(p.s?"checked":""):c?"":"checked")+'> مورد</label>'+
   '</div>'+
   '<div class="row fpage-actions"><button type="button" onclick="saveP('+(id||0)+')">حفظ</button>'+bk+'</div>'+
  '</div>');
 gvChg(p?.city||"");
 updateGeoAddButton();
}

function partyView(id,isCustomer){
 const p=S.partners.find(x=>String(x.id)===String(id));if(!p)return;
 const customerView=isCustomer===undefined?!!p.c:!!Number(isCustomer);
 const kind=customerView?"customer":"supplier";
 const docs=S.docs.filter(d=>String(d.pid)===String(id)).sort((a,b)=>(b.ts||0)-(a.ts||0));
 const balance=supplierShownBalance(p,!customerView);
 const status=partyIsActive(p)?"نشط":"موقوف";
 const summary='<div class="card"><div class="party-summary">'+
  '<span><b>الموبايل:</b> '+factoryEsc(partyPhone(p)||"—")+'</span>'+
  '<span><b>الصفة:</b> '+(p.c&&p.s?"عميل ومورد":p.c?"عميل":"مورد")+'</span>'+
  '<span><b>المحافظة / المدينة:</b> '+factoryEsc([p.gov,p.city].filter(Boolean).join(" / ")||"—")+'</span>'+
  '<span><b>العنوان:</b> '+factoryEsc(p.adr||"—")+'</span>'+
  '<span><b>التعامل:</b> '+(p.type==="w"?"جملة":"قطاعي")+'</span>'+
  '<span><b>الحالة:</b> '+status+'</span>'+
  '<span><b>الرصيد:</b> '+lk(btxt(balance),'drillPartner('+Number(id)+',\''+kind+'\')')+'</span>'+
  '</div></div>';
 const rows=U(docs.slice(0,30),d=>'<tr><td data-label="التاريخ">'+factoryEsc(sd(d))+'</td><td data-label="رقم المستند">'+lk(factoryEsc(d.no||"—"),'inv('+Number(d.id)+')')+'</td><td data-label="النوع">'+factoryEsc(TN[d.t]||d.t||"—")+'</td><td data-label="الإجمالي">'+f(d.total)+' ج.م</td></tr>');
 sh('<div class="ph"><h3>بيانات الطرف: '+factoryEsc(p.name||"")+'</h3></div>'+summary+
  '<div class="row fpage-actions"><button onclick="drillPartner('+Number(id)+',\''+kind+'\')">كشف الحساب</button>'+(can("edit")?'<button class="g" onclick="pForm('+(customerView?1:0)+','+Number(id)+')">تعديل البيانات</button>':'')+'</div>'+
  '<h4>آخر المستندات</h4><div class="factory-table-scroll"><table class="l"><thead><tr><th>التاريخ</th><th>رقم المستند</th><th>النوع</th><th>الإجمالي</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" class="mu">لا توجد مستندات مسجلة</td></tr>')+'</tbody></table></div>',
  p.name||"بيانات الطرف");
}
