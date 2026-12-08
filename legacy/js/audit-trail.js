import { getCurrentContext } from './supabase.js?v=30';

let supabaseClient = null;
let companyId = null;
let rows = [];
let panel = null;
let launcher = null;
let previousOverflow = '';

async function getSupabase() {
  if (!supabaseClient) {
    const module = await import('./supabase.js?v=30');
    supabaseClient = module.supabase;
  }
  return supabaseClient;
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[ch]));

const english = () => {
  try {
    return document.documentElement.lang === 'en' ||
      JSON.parse(localStorage.getItem('mgr6pref') || '{}').lang === 'en';
  } catch {
    return document.documentElement.lang === 'en';
  }
};
const text = (ar, en) => english() ? en : ar;

const actionLabels = {
  'invoice.issue':['إصدار فاتورة','Issue invoice'],
  'journal.post':['ترحيل قيد','Post journal entry'],
  'inventory.damage.reverse':['عكس حركة هالك','Reverse stock damage'],
  'inventory.manual_movement':['حركة مخزون يدوية','Manual stock movement'],
  'payment.post':['ترحيل سند','Post voucher'],
  'contact.create':['إضافة عميل / مورد','Create contact'],
  'contact.update':['تعديل عميل / مورد','Update contact'],
  'item.create':['إضافة صنف','Create item'],
  'item.update':['تعديل صنف','Update item'],
  'invoice.update':['تعديل فاتورة','Update invoice'],
  'invoice.void':['إلغاء فاتورة','Void invoice'],
  'invoice.edit.reversal':['عكس الفاتورة لإعادة تحريرها','Reverse invoice for editing'],
  'invoice.manager_import.edit':['تعديل فاتورة مبيعات مستوردة','Edit imported Manager sales invoice'],
  'journal_entry.update':['تعديل قيد يومية','Update journal entry'],
  'payment.reverse':['عكس سند','Reverse payment'],
  'payment.batch':['ترحيل دفعة سندات','Post payment batch'],
  'work_order.create':['إنشاء أمر إنتاج','Create production order'],
  'work_order.update':['تعديل أمر إنتاج','Update production order'],
  'work_order.start':['بدء أمر إنتاج','Start production order'],
  'work_order.complete':['إكمال أمر إنتاج','Complete production order'],
  'work_order.cancel':['إلغاء أمر إنتاج','Cancel production order'],
  'work_order.cost':['إضافة تكلفة لأمر إنتاج','Add production cost'],
  'production.create':['إنشاء أمر إنتاج','Create production order'],
  'production.cost':['إضافة تكلفة لأمر إنتاج','Add production cost'],
  'account.create':['إضافة حساب','Create account'],
  'account.update':['تعديل حساب','Update account'],
  'account.delete':['حذف حساب','Delete account'],
  'warehouse.create':['إضافة مخزن','Create warehouse'],
  'warehouse.update':['تعديل مخزن','Update warehouse'],
  'warehouse.delete':['حذف مخزن','Delete warehouse'],
  'settings.update':['تعديل الإعدادات','Update settings'],
  'item.variant.add':['إضافة متغير صنف','Add item variant']
};
const entityLabels = {
  invoice:['الفواتير','Invoices'],
  journal_entry:['القيود اليومية','Journal entries'],
  stock_damage:['الهالك','Stock damage'],
  stock_movement:['حركات المخزون','Stock movements'],
  payment:['السندات','Vouchers'],
  contact:['العملاء والموردون','Contacts'],
  item:['الأصناف','Items'],
  production_order:['أوامر الإنتاج','Production orders'],
  work_order:['أوامر التشغيل','Work orders']
};
const actionLabel = value => actionLabels[value] ? text(actionLabels[value][0],actionLabels[value][1]) : String(value || '—');
const entityLabel = value => entityLabels[value] ? text(entityLabels[value][0],entityLabels[value][1]) : String(value || '—');

function resetAuditPeriod() {
  const period=typeof window.factoryReportingPeriod==='function'?window.factoryReportingPeriod():{};
  const from=panel?.querySelector('#factory-audit-from');
  const to=panel?.querySelector('#factory-audit-to');
  if(from)from.value=period.from||'';
  if(to)to.value=period.to||'';
  renderRows();
}
function setAuditPreset(kind){
  const range=typeof window.factoryCyclePeriod==='function'?window.factoryCyclePeriod('audit',kind):null;
  if(!Array.isArray(range)||range.length<2)return;
  const from=panel?.querySelector('#factory-audit-from');
  const to=panel?.querySelector('#factory-audit-to');
  if(from)from.value=range[0]||'';
  if(to)to.value=range[1]||'';
  renderRows();
}
window.factoryResetAuditPeriod=resetAuditPeriod;

function status(message, error = false) {
  const node = panel?.querySelector('#factory-audit-status');
  if (node) {
    node.textContent = message;
    node.style.color = error ? '#b91c1c' : '';
  }
}

function ensureUi() {
  if (document.getElementById('factory-audit-open')) return;
  const tabs = document.getElementById('tabs');
  if (!tabs?.parentNode) return;

  launcher = document.createElement('div');
  launcher.id = 'factory-audit-launcher';
  launcher.className = 'factory-history-toolbar';
  launcher.style.cssText = 'display:flex;justify-content:flex-start;align-items:center;gap:5px;flex-wrap:wrap;padding:3px 10px;background:var(--bg,#f7f8fa);min-height:34px';

  const button = document.createElement('button');
  button.id = 'factory-audit-open';
  button.type = 'button';
  button.className = 'g factory-history-icon';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>';
  button.title = text('سجل التدقيق','Audit log');
  button.setAttribute('aria-label', button.title);
  button.style.cssText = 'white-space:normal;min-height:28px;width:30px;min-width:30px;height:28px;padding:3px';
  button.addEventListener('click', openPanel);

  const managerButton = document.getElementById('manager-history-open');
  if (managerButton?.parentNode) {
    launcher = managerButton.parentNode;
    managerButton.insertAdjacentElement('beforebegin', button);
  } else {
    launcher.appendChild(button);
    tabs.parentNode.insertBefore(launcher, tabs);
  }

  panel = document.createElement('section');
  panel.id = 'factory-audit-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', text('سجل التدقيق','Audit log'));
  panel.dir = english() ? 'ltr' : 'rtl';
  panel.style.cssText = 'display:none;position:fixed;inset:0;z-index:99990;overflow:auto;padding:clamp(8px,2vw,24px);background:var(--bg,#f7f8fa);color:var(--tx,#17212b)';
  panel.innerHTML =
    '<div style="max-width:1500px;margin:auto">' +
      '<div class="card row" style="justify-content:space-between;align-items:center">' +
        '<div><h2 id="factory-audit-title" style="margin:0">سجل التدقيق</h2>' +
        '<small id="factory-audit-subtitle"></small></div>' +
        '<button type="button" class="rd" id="factory-audit-close">إغلاق ✕</button>' +
      '</div>' +
      '<div class="card factory-audit-filters">' +
        '<div class="factory-audit-filter-fields">' +
          '<input id="factory-audit-search" type="search" placeholder="بحث بالمرجع أو البيان أو العملية">' +
          '<select id="factory-audit-entity"><option value="">كل الأقسام</option><option value="invoice">الفواتير</option><option value="journal_entry">القيود اليومية</option><option value="payment">السندات</option><option value="stock_movement">حركات المخزون</option><option value="production_order">أوامر الإنتاج</option><option value="stock_damage">الهالك</option><option value="contact">العملاء والموردون</option><option value="item">الأصناف</option></select>' +
          '<select id="factory-audit-action"><option value="">كل الإجراءات</option><option value="create">إضافة</option><option value="update">تعديل</option><option value="issue">ترحيل</option><option value="reverse">عكس / تراجع</option><option value="delete">حذف</option></select>' +
          '<input id="factory-audit-user" type="search" placeholder="اسم المستخدم أو معرّفه">' +
        '</div>' +
        '<div class="factory-audit-filter-actions">' +
          '<button type="button" class="g" id="factory-audit-export">تصدير (Excel)</button>' +
          '<button type="button" class="g filter-clear" id="factory-audit-clear">مسح الفلاتر</button>' +
          '<button type="button" class="g" id="factory-audit-period-toggle" aria-expanded="false">تحديد الفترة</button>' +
          '<button type="button" class="g" data-audit-period="y">السنة</button><button type="button" class="g" data-audit-period="m">الشهر</button><button type="button" class="g" data-audit-period="w">الأسبوع</button><button type="button" class="g" data-audit-period="d">اليوم</button>' +
        '</div>' +
        '<div class="factory-audit-date-panel" id="factory-audit-date-panel" hidden>' +
          '<label>من <input id="factory-audit-from" type="date"></label><label>إلى <input id="factory-audit-to" type="date"></label>' +
          '<button type="button" class="g" id="factory-audit-period-apply">تطبيق</button>' +
        '</div>' +
        '<span id="factory-audit-status"></span></div>' +
      '<div id="factory-audit-content"></div>' +
    '</div>';
  document.body.appendChild(panel);
  panel.querySelector('#factory-audit-close').addEventListener('click', closePanel);
  panel.addEventListener('click', event => { if (event.target === panel) closePanel(); });
  ['factory-audit-search','factory-audit-entity','factory-audit-action','factory-audit-user','factory-audit-from','factory-audit-to']
    .forEach(id => panel.querySelector('#'+id).addEventListener('input',renderRows));
  panel.querySelector('#factory-audit-clear').addEventListener('click',()=>{
    ['search','entity','action','user'].forEach(key=>{const field=panel.querySelector('#factory-audit-'+key);if(field)field.value='';});
    const datePanel=panel.querySelector('#factory-audit-date-panel');
    if(datePanel)datePanel.hidden=true;
    const toggle=panel.querySelector('#factory-audit-period-toggle');
    if(toggle)toggle.setAttribute('aria-expanded','false');
    resetAuditPeriod();
  });
  panel.querySelector('#factory-audit-period-toggle').addEventListener('click',()=>{
    const datePanel=panel.querySelector('#factory-audit-date-panel');
    if(!datePanel)return;
    datePanel.hidden=!datePanel.hidden;
    panel.querySelector('#factory-audit-period-toggle').setAttribute('aria-expanded',String(!datePanel.hidden));
  });
  panel.querySelector('#factory-audit-period-apply').addEventListener('click',()=>{
    renderRows();
    panel.querySelector('#factory-audit-date-panel').hidden=true;
    panel.querySelector('#factory-audit-period-toggle').setAttribute('aria-expanded','false');
  });
  panel.querySelectorAll('[data-audit-period]').forEach(button=>button.addEventListener('click',()=>setAuditPreset(button.dataset.auditPeriod)));
  panel.querySelector('#factory-audit-export').addEventListener('click',async()=>{
    const table=panel.querySelector('#factory-audit-content table');
    if(!table){status(text('لا يوجد جدول لتصديره','No table to export'));return;}
    const rows=[...table.querySelectorAll('tr')].filter(row=>row.querySelector('td'));
    if(!rows.length){status(text('لا توجد بيانات لتصديرها','No data to export'));return;}
    if(typeof window.xl==='function')await window.xl(table,rows);
    else status(text('وظيفة التصدير غير متاحة','Export is unavailable'),true);
  });
  resetAuditPeriod();
  panel.querySelector('#factory-audit-content').addEventListener('click',event=>{
    const button=event.target.closest('[data-audit-action]');if(!button)return;
    const source=button.dataset.source,id=button.dataset.recordId,action=button.dataset.auditAction;
    if(action==='view'){if(source==='mv')window.viewStockMovement?.(Number(id));else if(typeof window.openRef==='function')window.openRef(source,Number(id));}
    else if(action==='edit'&&typeof window.editRef==='function')window.editRef(source,Number(id),button.dataset.screen);
    else if(action==='reverse'&&typeof window.delRef==='function')window.delRef(source,Number(id),button.dataset.screen);
    else if(action==='delete-draft'&&typeof window.delRef==='function')window.delRef(source,Number(id));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.style.display !== 'none') closePanel();
  });
  applyLanguage();
}

async function verifyAdmin() {
  const context = await getCurrentContext({ fresh: true });
  if (!context?.user || !context?.profile || !context?.membership || !context?.company) {
    throw new Error(text('جلسة الدخول أو عضوية الشركة غير مكتملة. سجّل الدخول مرة أخرى.','The session or company membership is incomplete. Please sign in again.'));
  }
  if (context.membership.is_active === false || context.company.is_active === false) {
    throw new Error(text('عضوية الشركة غير نشطة.','The company membership is inactive.'));
  }
  if (context.legacyProfile?.permissions?.audit_view !== true) {
    throw new Error(text('لا تملك صلاحية عرض سجل التدقيق لهذه الشركة.','You do not have permission to view this company audit log.'));
  }
  companyId = Number(context.company.id);
  if (!Number.isSafeInteger(companyId) || companyId <= 0) {
    throw new Error(text('تعذر تحديد الشركة المرتبطة بالحساب.','Could not determine the company linked to this account.'));
  }
}

const payloadLabels = {
  request:'البيانات المطلوبة',result:'نتيجة العملية',id:'المعرّف',invoice_id:'رقم الفاتورة',
  journal_entry_id:'رقم القيد',payment_id:'رقم السند',item_id:'رقم الصنف',variant_id:'المتغير',
  warehouse_id:'المخزن',source_warehouse_id:'المخزن المصدر',damaged_warehouse_id:'مخزن الهالك',
  contact_id:'العميل / المورد',quantity:'الكمية',unit_cost:'تكلفة الوحدة',cost:'التكلفة',
  total:'الإجمالي',amount:'المبلغ',number:'رقم المستند',kind:'النوع',status:'الحالة',
  reason:'السبب',notes:'ملاحظات',description:'البيان',date:'التاريخ',entry_date:'تاريخ القيد',
  lines:'البنود',outputs:'الإنتاج',materials:'الخامات',allocations:'التخصيصات',
  before:'قبل التعديل',after:'بعد التعديل',old_contact_id:'الطرف السابق',new_contact_id:'الطرف الجديد'
};
function payloadLabel(key) {
  if (payloadLabels[key]) return text(payloadLabels[key], key.replace(/_/g,' '));
  return String(key || '').replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase());
}
function payloadValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? text('نعم','Yes') : text('لا','No');
  if (typeof value === 'number') return Number.isFinite(value) ? value.toLocaleString('en-US',{maximumFractionDigits:4}) : '—';
  if (typeof value === 'string') {
    const trimmed=value.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try { return renderPayload(JSON.parse(trimmed),1); } catch (_) {}
    }
    return esc(value.length>2000 ? value.slice(0,2000)+'…' : value);
  }
  if (Array.isArray(value)) return renderPayload(value,1);
  if (typeof value === 'object') return renderPayload(value,1);
  return esc(String(value));
}
function renderPayload(payload, depth=0) {
  if (payload === null || payload === undefined || payload === '') return '<span class="mu">—</span>';
  if (depth > 4) return '<span class="mu">…</span>';
  if (Array.isArray(payload)) {
    if (!payload.length) return '<span class="mu">لا توجد تفاصيل</span>';
    return '<div class="factory-audit-payload-list">'+payload.slice(0,40).map((item,index)=>
      '<section class="factory-audit-payload-item"><b>'+text('بند ','Item ')+(index+1)+'</b>'+renderPayload(item,depth+1)+'</section>'
    ).join('')+(payload.length>40?'<span class="mu">…</span>':'')+'</div>';
  }
  if (typeof payload !== 'object') return '<span>'+payloadValue(payload)+'</span>';
  const entries=Object.entries(payload);
  if (!entries.length) return '<span class="mu">لا توجد تفاصيل إضافية</span>';
  return '<dl class="factory-audit-payload">'+entries.slice(0,80).map(([key,value])=>
    '<div class="factory-audit-payload-row"><dt>'+esc(payloadLabel(key))+'</dt><dd>'+payloadValue(value)+'</dd></div>'
  ).join('')+'</dl>';
}
const auditSources = {
  invoice:{source:'doc',collection:'docs'},journal_entry:{source:'je',collection:'je'},
  payment:{source:'vch',collection:'vch'},stock_movement:{source:'mv',collection:'mv'},production_order:{source:'po',collection:'po'},
  work_order:{source:'po',collection:'po'},stock_damage:{source:'wo',collection:'wo'}
};
function auditRecordFor(row) {
  const mapping=auditSources[row.entity_type];
  if(!mapping)return null;
  const state=window.__factoryGetState?.()||{};
  const list=state[mapping.collection]||[];
  const record=list.find(item=>String(item.cloudId||item.id)===String(row.entity_id))||
    list.find(item=>String(item.id)===String(row.entity_id));
  return record?{...mapping,record}:null;
}


function auditActions(row) {
  const match=auditRecordFor(row);
  if(!match)return '<span class="mu">—</span>';
  const {source,record}=match,id=esc(record.id);
  const state=window.__factoryGetState?.()||{};
  const statusValue=String(record.status??record.st??'').toLowerCase();
  const draft=statusValue==='draft'||statusValue==='0';
  const returnInvoice=source==='doc'&&['sales_return','purchase_return','sret','pret'].includes(String(record.kind||record.t||''));
  const hasActivePayment=source==='doc'&&(
    Number(record.paid||0)>0||
    (state.vch||[]).some(v=>Number((v.alloc||{})[String(record.id)]||0)>0)
  );
  const hasActiveReturn=source==='doc'&&(
    typeof window.factoryHasActiveInvoiceReturn==='function'
      ? window.factoryHasActiveInvoiceReturn(record,state)
      : (state.docs||[]).some(item=>
          String(item.originalId||item.returnOfId||item.return_of_id||0)===String(record.id)
          &&String(item.st??item.status??'').toLowerCase()!=='void'
        )
  );
  const posted=source==='doc'?!draft&&!returnInvoice&&!hasActivePayment&&!hasActiveReturn
    :source==='po'?Number(record.st)===1
    :source==='je'?(record.source_type==='manual'&&!Number(record.sourceId||record.source_id||0)&&!record.reverses_entry_id&&(state.L||[]).some(line=>String(line.rid)===String(record.id)&&line.src==='je'))
    :source==='wo'?true
    :true;
  const reversed=['void','reversed','cancelled'].includes(statusValue)||
    !!(record.reversed_at||record.reversedAt||record.reversed_by_entry_id||record.reversedByEntryId||record.reversed_by_payment_id||record.reversedByPaymentId)||
    (state.je||[]).some(entry=>String(entry.reverses_entry_id||entry.reversesEntryId||'')===String(record.cloudId||record.id))||
    (state.L||[]).some(line=>line.src==='undo'&&line.undoOf&&line.undoOf.src===source&&String(line.undoOf.id)===String(record.id));
  const permissionScreen=window.factoryPermissionScreenForSource?.(source,record.id)||null;
  const canEdit=typeof window.factoryCan==='function'&&window.factoryCan('edit',permissionScreen);
  const canDelete=typeof window.factoryCan==='function'&&window.factoryCan('del',permissionScreen);
  let html='<span class="factory-row-actions">';
  html+='<button type="button" class="g factory-icon-action" data-audit-action="view" data-source="'+source+'" data-record-id="'+id+'" title="'+text('عرض الحركة','View movement')+'">'+text('عرض','View')+'</button>';
  if(canEdit){
    if(source==='doc'&&typeof window.invoiceEditAction==='function'){
      html+=window.invoiceEditAction(record,permissionScreen);
    }else if(source==='po'){
      if(Number(record.st)===0&&!record.manager_read_only)
        html+='<button type="button" class="g factory-icon-action" data-audit-action="edit" data-source="po" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('تعديل أمر الإنتاج','Edit production order')+'">'+text('تعديل','Edit')+'</button>';
      else
        html+='<button type="button" class="g factory-icon-action" disabled title="'+text('لا يمكن تعديل أمر إنتاج بدأ التنفيذ أو اكتمل','A started or completed production order cannot be edited')+'">'+text('غير متاح','Unavailable')+'</button>';
    }else if(source==='je'){
      if(record.source_type==='manual'&&!Number(record.sourceId||record.source_id||0)&&!record.is_cash_only&&!record.manager_read_only&&!record.reversed_by_entry_id&&!record.reverses_entry_id)
        html+='<button type="button" class="g factory-icon-action" data-audit-action="edit" data-source="je" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('تعديل قيد اليومية','Edit journal entry')+'">'+text('تعديل','Edit')+'</button>';
      else
        html+='<button type="button" class="g factory-icon-action" disabled title="'+text(record.is_cash_only?'التحويل البنكي يُصحّح بالتراجع وتسجيل تحويل بديل':'القيد مرتبط بمصدر أو تم عكسه ولا يمكن تعديله مباشرة','Source-generated or reversed journal entries cannot be edited')+'">'+text('غير متاح','Unavailable')+'</button>';
    }else if(source==='vch'&&!record.manager_read_only){
      if(!reversed)
        html+='<button type="button" class="g factory-icon-action" data-audit-action="edit" data-source="vch" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('تعديل السند','Edit voucher')+'">'+text('تعديل','Edit')+'</button>';
      else
        html+='<button type="button" class="g factory-icon-action" disabled title="'+text('تم عكس السند ولا يمكن تعديله','A reversed voucher cannot be edited')+'">'+text('غير متاح','Unavailable')+'</button>';
    }
  }
  if(posted&&canDelete&&!record.manager_read_only&&!reversed&&['doc','vch','po','je','wo'].includes(source))
    html+='<button type="button" class="g factory-icon-action" data-audit-action="reverse" data-source="'+source+'" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('تراجع آمن','Safe reversal')+'">'+text('تراجع','Reverse')+'</button>';
  if(canDelete&&source==='doc'&&draft&&!record.manager_read_only)
    html+='<button type="button" class="d factory-icon-action" data-audit-action="delete-draft" data-source="doc" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('حذف المسودة','Delete draft')+'">'+text('حذف','Delete')+'</button>';
  if(canDelete&&source==='po'&&Number(record.st)===0&&!record.manager_read_only)
    html+='<button type="button" class="d factory-icon-action" data-audit-action="delete-draft" data-source="po" data-screen="'+esc(permissionScreen)+'" data-record-id="'+id+'" title="'+text('إلغاء مسودة أمر الإنتاج','Cancel production draft')+'">'+text('إلغاء','Cancel')+'</button>';
  html+='</span>';
  return html;
}

async function loadRows() {
  status(text('جارٍ تحميل السجل...','Loading audit log...'));
  const supabase = await getSupabase();
  const result = await supabase.from('audit_logs')
    .select('id,user_id,action,entity_type,entity_id,summary,payload,created_at,company_id')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(250);
  if (result.error) throw new Error(text('تعذر قراءة سجل التدقيق: ','Could not read audit log: ') + result.error.message);
  rows = result.data || [];
  status(text('تم تحميل ','Loaded ') + rows.length.toLocaleString('en-US') + text(' حركة.',' entries.'));
  renderRows();
}

function auditUserLabel(userId) {
  const state=window.__factoryGetState?.()||{};
  const employee=(state.emp||[]).find(item=>
    String(item.authUserId||item.auth_user_id||'')===String(userId)||
    String(item.id||'')===String(userId)
  );
  return employee?.name||employee?.username||String(userId??'—');
}

function renderRows() {
  const root = panel?.querySelector('#factory-audit-content');
  if (!root) return;
  const query = (panel.querySelector('#factory-audit-search')?.value || '').trim().toLocaleLowerCase();
  const entity=panel.querySelector('#factory-audit-entity')?.value||'';
  const action=panel.querySelector('#factory-audit-action')?.value||'';
  const user=(panel.querySelector('#factory-audit-user')?.value||'').trim().toLocaleLowerCase();
  const from=panel.querySelector('#factory-audit-from')?.value||'',to=panel.querySelector('#factory-audit-to')?.value||'';
  const actionTerms={create:['create','add'],update:['update','edit'],issue:['issue','post'],reverse:['reverse','reversal','void','cancel'],delete:['delete','remove']};
  const visible = rows.filter(row => {
    const day=String(row.created_at||'').slice(0,10),actionName=String(row.action||'').toLowerCase();
    const actionMatch=!action||(action==='reverse'
      ? (actionTerms.reverse.some(term=>actionName.includes(term))||/عكس|reversal/i.test(String(row.summary||'')))
      : (actionTerms[action]||[action]).some(term=>actionName.includes(term)));
    return (!query || [row.action,row.entity_type,row.entity_id,row.summary,actionLabel(row.action),entityLabel(row.entity_type)].join(' ').toLocaleLowerCase().includes(query)) &&
      (!entity || (entity==='production_order'?['production_order','work_order'].includes(row.entity_type):row.entity_type===entity)) &&
      actionMatch &&
      (!user || [String(row.user_id||''),auditUserLabel(row.user_id)].join(' ').toLocaleLowerCase().includes(user)) &&
      (!from || day>=from) && (!to || day<=to);
  });

  if (!visible.length) {
    root.innerHTML = '<div class="card">' + text('لا توجد حركات مطابقة.','No matching records.') + '</div>';
    return;
  }

  const warning = '<div class="card mu" role="note">' +
    text(
      'التراجع ينشئ حركة عكسية ويحافظ على المستند الأصلي وسجل التدقيق. الحذف الفعلي متاح للمسودات غير المرحلة فقط. تظهر الإجراءات وفق نوع الحركة وحالتها وصلاحيات المستخدم.',
      'Reversal creates a compensating movement and preserves the original document and audit trail. Permanent deletion is limited to unposted drafts. Available actions depend on record type, status and permissions.'
    ) +
    '</div>';

  const tableRows = visible.map(row => {
    const date = row.created_at ? new Date(row.created_at).toLocaleString(english() ? 'en-GB' : 'ar-EG') : '—';
    let payload=row.payload;
    if(typeof payload==='string'){try{payload=JSON.parse(payload)}catch(_){}}
    const details=renderPayload(payload);
    return '<tr>' +
      '<td>' + esc(date) + '</td>' +
      '<td>' + esc(actionLabel(row.action)) + '</td>' +
      '<td>' + esc(entityLabel(row.entity_type)) + '</td>' +
      '<td>' + esc(row.entity_id ?? '—') + '</td>' +
      '<td>' + esc(auditUserLabel(row.user_id)) + '</td>' +
      '<td>' + esc(row.summary || '—') + '</td>' +
      '<td><details class="factory-audit-human-details"><summary>' + text('عرض التفاصيل','View details') + '</summary>' + details + '<div class="factory-audit-detail-actions">' + auditActions(row) + '</div></details></td>' +
    '</tr>';
  }).join('');

  root.innerHTML = warning +
    '<div class="card" style="overflow:auto"><table class="l" style="min-width:920px;width:100%">' +
      '<thead><tr><th>' + text('التاريخ','Date') + '</th><th>' + text('العملية','Action') + '</th>' +
      '<th>' + text('القسم','Section') + '</th><th>' + text('رقم السجل','Record ID') + '</th>' +
      '<th>' + text('المستخدم','User') + '</th><th>' + text('البيان','Summary') + '</th>' +
      '<th>' + text('التفاصيل والإجراءات','Details & actions') + '</th></tr></thead>' +
      '<tbody>' + tableRows + '</tbody></table></div>';
}

async function openPanel() {
  window.factoryEnsureOverlayStyles?.();
  ensureUi();
  if (!panel) return;
  panel.style.display = 'block';
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  try {
    await verifyAdmin();
    await loadRows();
  } catch (error) {
    status(error?.message || String(error), true);
    panel.querySelector('#factory-audit-content').innerHTML =
      '<div class="card">' + text('تعذر فتح سجل التدقيق لهذا الحساب. راجع صلاحية audit:view وعضوية الشركة.','Could not open the audit log. Check the audit:view permission and company membership.') + '</div>';
  }
}

function closePanel() {
  if (panel) panel.style.display = 'none';
  document.body.style.overflow = previousOverflow;
}

function applyLanguage() {
  const button = document.getElementById('factory-audit-open');
  if (button) {
    button.title = text('سجل التدقيق','Audit log');
    button.setAttribute('aria-label', button.title);
  }
  if (!panel) return;
  panel.dir = english() ? 'ltr' : 'rtl';
  panel.setAttribute('aria-label', text('سجل التدقيق','Audit log'));
  const title = panel.querySelector('#factory-audit-title');
  if (title) title.textContent = text('سجل التدقيق','Audit log');
  const subtitle = panel.querySelector('#factory-audit-subtitle');
  if (subtitle) subtitle.textContent = text(
    'يعرض الحركات المؤكدة المسجلة في قاعدة البيانات. التراجع ليس عامًا؛ يتاح كعملية عكس متخصصة للأنواع التي تدعمها قاعدة البيانات، والحذف يقتصر على المسودات غير المرحلة.',
    'Shows confirmed database events. Reversal is type-specific and available only where the database supports a safe compensating operation; deletion is limited to unposted drafts.'
  );
  const close = panel.querySelector('#factory-audit-close');
  if (close) close.textContent = text('إغلاق ✕','Close ✕');
  const search = panel.querySelector('#factory-audit-search');
  if (search) search.placeholder = text('بحث بالمرجع أو البيان أو العملية','Search by reference, description or operation');
  const user = panel.querySelector('#factory-audit-user');
  if (user) user.placeholder = text('اسم المستخدم أو معرّفه','User name or ID');
  const exportButton=panel.querySelector('#factory-audit-export');
  if(exportButton)exportButton.textContent=text('تصدير (Excel)','Export (Excel)');
  const clearButton=panel.querySelector('#factory-audit-clear');
  if(clearButton)clearButton.textContent=text('مسح الفلاتر','Clear filters');
  const periodToggle=panel.querySelector('#factory-audit-period-toggle');
  if(periodToggle)periodToggle.textContent=text('تحديد الفترة','Custom period');
  const applyButton=panel.querySelector('#factory-audit-period-apply');
  if(applyButton)applyButton.textContent=text('تطبيق','Apply');
  const periodLabels={y:['السنة','Year'],m:['الشهر','Month'],w:['الأسبوع','Week'],d:['اليوم','Today']};
  panel.querySelectorAll('[data-audit-period]').forEach(button=>{
    const labels=periodLabels[button.dataset.auditPeriod];
    if(labels)button.textContent=text(labels[0],labels[1]);
  });
  renderRows();
}

ensureUi();
// The module is evaluated before the asynchronous Supabase bootstrap finishes.
// Reapply the shared accounting period after hydration so the first audit view
// never inherits the empty shell's temporary date range.
function syncAuditPeriodAfterHydration() {
  if (panel && panel.style.display !== 'block') resetAuditPeriod();
}
if (window.__factoryDatabaseFirstReady === true) {
  syncAuditPeriodAfterHydration();
} else {
  window.addEventListener('factory-database-ready', syncAuditPeriodAfterHydration, { once: true });
}
let lastEnglish = english();
window.addEventListener('factory-language-changed', applyLanguage);
new MutationObserver(() => {
  const next = english();
  if (next !== lastEnglish) {
    lastEnglish = next;
    applyLanguage();
  }
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
