/* MSFactory UI — home summary screen. All figures are derived from the live company state. */
function factoryRenderHomeScreen(){
 const p=HOME_PERIOD_OVERRIDE||S.per||{},from=p.from||"",to=p.to||td(),open=!!HOME_PERIOD_OPEN;
 const sumType=(type)=> (S.accts||[]).filter(a=>a.t===type).reduce((n,a)=>n+bal(a.id,from,to),0);
 const sales=(S.accts||[]).filter(a=>a.k==="sales").reduce((n,a)=>n+bal(a.id,from,to),0);
 const income=sumType("I"),expenses=sumType("X"),profit=income-expenses;
 const cash=(S.accts||[]).filter(a=>a.cash).reduce((n,a)=>n+bal(a.id,"",to),0);
 const receivables=(S.partners||[]).filter(p=>p.c).reduce((n,p)=>n+Math.max(0,pbal(p.id)),0);
 const payables=(S.partners||[]).filter(p=>p.s).reduce((n,p)=>n+Math.max(0,-pbal(p.id)),0);
 const inventory=(S.items||[]).reduce((n,item)=>n+(Number(item.val)||0),0);
 const cards=[
  ["صافي المبيعات",sales,"sale"],
  ["صافي الربح",profit,"rep"],
  ["النقدية والبنوك",cash,"bank"],
  ["مستحقات العملاء",receivables,"cust"],
  ["مستحقات الموردين",payables,"supp"],
  ["قيمة المخزون",inventory,"stock"]
 ];
 const metrics=cards.map(([label,value,screen])=>'<button type="button" class="mf-home-card" onclick="go('+jsArg(screen)+')"><span class="mf-home-label">'+factoryEsc(label)+'</span><strong>'+f(value)+' <small>ج.م</small></strong><span class="mf-home-open">عرض التفاصيل ←</span></button>').join("");
 const recent=[
  ...(S.docs||[]).map(x=>({source:"doc",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:TN[x.t]||"مستند",ref:x.no,party:pn(x.pid)||x.who||"—",amount:x.total})),
  ...(S.vch||[]).map(x=>({source:"vch",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:x.title||(x.dir==="in"?"سند قبض":"سند دفع"),ref:x.no,party:x.who||pn(x.pid)||"—",amount:x.total})),
  ...(S.po||[]).map(x=>({source:"po",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:"أمر إنتاج",ref:x.no,party:pnm(x)||"—",amount:poCost(x)})),
  ...(S.je||[]).filter(x=>x.id).map(x=>({source:"je",id:x.id,date:x.date||x.d||"",ts:x.ts,kind:"قيد يومية",ref:x.no,party:"—",amount:(S.L||[]).filter(l=>String(l.rid)===String(x.id)&&l.src==="je").reduce((n,l)=>n+(Number(l.dr)||0),0)}))
 ].sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))||(Number(b.ts)||0)-(Number(a.ts)||0)).slice(0,7);
 const recentRows=recent.map(x=>'<tr><td>'+factoryEsc(dfm(x.date||""))+'</td><td>'+factoryEsc(x.kind)+'</td><td>'+factoryEsc(x.ref||"—")+'</td><td>'+factoryEsc(x.party)+'</td><td>'+f(x.amount)+'</td><td><button type="button" class="g" onclick="openRef('+jsArg(x.source)+','+jsArg(String(x.id))+')">عرض</button></td></tr>').join("");
 const alerts=typeof window.factoryAlertCards==="function"?window.factoryAlertCards().join(""):"";
 const panelId="home-period-fields-"+(CUR?.id||"main"),fromId=panelId+"-from",toId=panelId+"-to";
 return ph("الملخص")+
  '<section class="card home-period-card filter-card'+(open?' is-open':'')+'"><div class="home-period-heading"><span class="mu">الفترة الحالية: '+dfm(from)+' إلى '+dfm(to)+'</span><button type="button" class="g home-period-toggle" aria-expanded="'+open+'" aria-controls="'+panelId+'" onclick="toggleHomePeriod(this)">'+(open?"إخفاء الفترة":"تحديد الفترة")+'</button></div><div id="'+panelId+'" class="home-period-fields" '+(open?'':'hidden')+'><div><label for="'+fromId+'">من تاريخ</label><input id="'+fromId+'" type="date" value="'+from+'" data-home-period-field="from"></div><div><label for="'+toId+'">إلى تاريخ</label><input id="'+toId+'" type="date" value="'+to+'" data-home-period-field="to"></div></div><div class="home-period-actions"'+(open?'':' hidden')+'><button type="button" class="g home-period-apply" onclick="commitHomePeriod(this.closest(\'.home-period-card\'))">تطبيق الفترة</button></div></section>'+
  (alerts?'<section class="mf-home-alerts" aria-label="تنبيهات تحتاج إجراء">'+alerts+'</section>':"")+
  '<section class="mf-home-grid" aria-label="مؤشرات الأداء">'+metrics+'</section>'+
  '<section class="card mf-home-recent"><div class="mf-home-section-head"><h3>أحدث الحركات</h3><button type="button" class="g" onclick="go(\'tl\')">السجل الكامل</button></div><div class="factory-table-scroll"><table class="l"><thead><tr><th>التاريخ</th><th>النوع</th><th>المرجع</th><th>الطرف</th><th>المبلغ</th><th>التفاصيل</th></tr></thead><tbody>'+(recentRows||'<tr><td colspan="6" class="mu">لا توجد حركات مسجلة حتى الآن</td></tr>')+'</tbody></table></div></section>';
}
