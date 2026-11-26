/* MSFactory UI — home dashboard screen renderer. */
function factoryRenderHomeScreen(){
 const activeRenderer=window.factoryPreviewRenderers?.home;
 if(typeof activeRenderer==="function")return activeRenderer();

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
