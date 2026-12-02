/* MSFactory UI — in-app assistant screen renderer. */
function factoryRenderAssistantScreen(){
 const customers=(S.partners||[]).filter(p=>p.c).sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"));
 const orders=(S.po||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
 return ph(N.ai)+'<div class="card ai-card"><p class="mu">مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.</p>'+
 '<h4 class="ai-prompts-title">أسئلة سريعة</h4>'+
 '<div class="ai-prompts" role="group" aria-label="أسئلة سريعة">'+
 '<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("إجمالي المبيعات")+')"><span>إجمالي المبيعات</span></button>'+
 '<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("أكثر صنف مبيعًا")+')"><span>أكثر صنف مبيعًا</span></button>'+
 '<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("رصيد العملاء")+')"><span>رصيد العملاء</span></button>'+
 '<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("المشتريات خلال الفترة")+')"><span>المشتريات خلال الفترة</span></button>'+
 '</div>'+
 '<div class="ai-assistant-tools">'+
 '<section class="ai-partner-lookup" aria-label="كشف حساب عميل أو مورد">'+
 '<h4>كشف حساب عميل أو مورد</h4>'+
 '<div class="ai-lookup-field"><label for="assistant-partner-kind">نوع الحساب</label><select id="assistant-partner-kind" onchange="fillAssistantPartners()"><option value="customer">عميل</option><option value="supplier">مورد</option></select></div>'+
 '<div class="ai-lookup-field"><label for="assistant-partner-id">اسم العميل أو المورد</label><select id="assistant-partner-id"><option value="">— اختر عميلًا —</option>'+customers.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("")+'</select></div>'+
 '<button type="button" class="g" onclick="openAssistantPartnerStatement()">فتح كشف الحساب</button>'+
 '</section>'+
 '<section class="ai-production-lookup" aria-label="تكلفة أمر الإنتاج">'+
 '<h4>تحليل تكلفة أمر إنتاج</h4>'+
 '<div class="ai-lookup-field"><label for="assistant-production-order">أمر الإنتاج</label><select id="assistant-production-order"><option value="">— اختر أمر إنتاج —</option>'+orders.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.no+" — "+pnm(o))+'</option>').join("")+'</select></div>'+
 '<button type="button" class="g" onclick="assistantQuickProductionCost()">تحليل التكلفة</button>'+
 '</section>'+
 '</div>'+
 '<div class="ai-ask">'+
 '<label class="ai-ask-label" for="aq">سؤالك</label>'+
 '<textarea id="aq" rows="3" placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك هنا"></textarea>'+
 '<button type="button" class="ai-submit" onclick="ask()">اسأل</button>'+
 '</div>'+
 '<div id="aa" class="ai-answer" role="status" aria-live="polite"></div></div>';
}