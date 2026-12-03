/* MSFactory UI — income statement and balance sheet screen renderer. */
function factoryRenderStatementsScreen(){
 // The statements screen owns the master reporting period (S.rep). Filters on
 // other screens move S.per and must never rewrite this date.
 const rep=factoryReportingPeriod(),from=rep.from,to=rep.to,dateOpen=!!FL.statements?._dateOpen;
 return ph(N.statements,'<button type="button" class="g" onclick="printStatements()" title="طباعة القوائم أو حفظها PDF" aria-label="طباعة القوائم المالية">🖨️ طباعة / PDF</button>')+
 '<div class="card filter-card factory-statement-period '+(dateOpen?"date-range-open":"")+'" data-filter-group="statements"><div class="filter-controls">'<div class="filter-actions">'+
 '<button type="button" class="g filter-export" onclick="factoryExportFilterTable(\'statements\')">تصدير (Excel)</button>'+
 '<button type="button" class="g filter-clear" onclick="clearFactoryFilters(\'statements\')">مسح الفلاتر</button>'+
 '<button type="button" class="g filter-date-toggle" aria-expanded="'+dateOpen+'" onclick="toggleFilterDates(this)">'+(dateOpen?"إخفاء الفترة":"تحديد الفترة")+'</button>'+
 '<button type="button" class="g filter-quick-period" onclick="factorySetReportingPeriodPreset(\'y\')">السنة</button>'+
 '<button type="button" class="g filter-quick-period" onclick="factorySetReportingPeriodPreset(\'m\')">الشهر</button>'+
 '<button type="button" class="g filter-quick-period" onclick="factorySetReportingPeriodPreset(\'w\')">الأسبوع</button>'+
 '<button type="button" class="g filter-quick-period" onclick="factorySetReportingPeriodPreset(\'d\')">اليوم</button>'+
 '</div></div>'</div></div><div class="filter-date-panel" '+(dateOpen?'':'hidden')+' aria-hidden="'+(!dateOpen)+'"><div class="filter-date-field"><label for="stmt-from">من تاريخ</label><input id="stmt-from" type="date" value="'+from+'"></div><div class="filter-date-field"><label for="stmt-to">إلى تاريخ</label><input id="stmt-to" type="date" value="'+to+'"></div><div class="filter-date-actions"><button type="button" class="g filter-date-apply" onclick="updateStatements()">تحديث العرض</button></div></div>'+
 '<label class="factory-zero-account-toggle"><input type="checkbox" '+(factoryShowZeroAccounts()?'checked':'')+' onchange="factorySetShowZeroAccounts(this.checked)"> إظهار الحسابات ذات الرصيد صفر</label></div>'+
 '<div class="statement-note">تعرض القوائم الأرصدة المحسوبة من الحركات والقيود المسجلة في النظام للفترة المختارة، ولا تستخدم أرقامًا ثابتة من ملف المعاينة.</div>'+
 '<div class="factory-statements-grid"><section class="card"><h3>قائمة المركز المالي</h3>'+bsHtml(to)+'</section><section class="card"><h3>قائمة الدخل</h3>'+isHtml(from,to)+'</section></div>';
}
