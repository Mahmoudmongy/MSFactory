/* MSFactory UI — in-app assistant screen renderer. */
function factoryRenderAssistantScreen(){return ph(N.ai)+'<div class="card ai-card"><p class="mu">مساعد العمل: اسأله عن الأرصدة والمبيعات والمشتريات والمخزون والإنتاج. الإجابات الحسابية تُستخرج من بيانات الشركة الحالية دون إرسالها إلى خدمة خارجية.</p>'+
'<h4 class="ai-prompts-title">أسئلة سريعة</h4>'+
'<div class="ai-prompts" role="group" aria-label="أسئلة سريعة">'+
'<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("إجمالي المبيعات")+')"><span>إجمالي المبيعات</span></button>'+
'<button type="button" class="g ai-prompt" onclick="askPreset('+jsArg("أكثر صنف مبيعًا")+')"><span>أكثر صنف مبيعًا</span></button>'+
'<button type="button" class="g ai-prompt" onclick="assistantQuickPartnerBalance()"><span>رصيد عميل / مورد</span></button>'+
'<section class="ai-partner-lookup" aria-label="كشف حساب عميل أو مورد">'+
'<label for="assistant-partner-kind">نوع الحساب</label>'+
'<select id="assistant-partner-kind" onchange="fillAssistantPartners()"><option value="customer">عميل</option><option value="supplier">مورد</option></select>'+
'<label for="assistant-partner-id">اسم العميل أو المورد</label>'+
'<select id="assistant-partner-id">'+(S.partners||[]).filter(p=>p.c).sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar")).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("")+'</select>'+
'<button type="button" class="g" onclick="openAssistantPartnerStatement()">فتح كشف الحساب</button>'+
'</section>'+
'<button type="button" class="g ai-prompt" onclick="assistantQuickProductionCost()"><span>تكلفة أمر إنتاج</span></button>'+
'</div>'+
'<div class="ai-ask">'+
'<label class="ai-ask-label" for="aq">سؤالك</label>'+
'<textarea id="aq" rows="3" placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك هنا"></textarea>'+
'<button type="button" class="ai-submit" onclick="ask()">اسأل</button>'+
'</div>'+
'<div id="aa" class="ai-answer" role="status" aria-live="polite"></div></div>';}
function assistantQuickPartnerBalance(){const name=prompt("اكتب اسم العميل أو المورد");if(name&&name.trim())askPreset("رصيد "+name.trim());}
function assistantQuickProductionCost(){const order=prompt("اكتب رقم أمر الإنتاج أو اسم الصنف");if(order&&order.trim())askPreset("تكلفة أمر إنتاج "+order.trim());}
