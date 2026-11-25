import { getCurrentContext } from './supabase.js?v=2';

let supabaseClient = null;
let companyId = null;
let rows = [];
let panel = null;
let launcher = null;
let previousOverflow = '';

async function getSupabase() {
  if (!supabaseClient) {
    const module = await import('./supabase.js?v=2');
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
  'item.update':['تعديل صنف','Update item']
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
  panel.style.cssText = 'display:none;position:fixed;inset:0;z-index:100510;overflow:auto;padding:clamp(8px,2vw,24px);background:var(--bg,#f7f8fa);color:var(--tx,#17212b)';
  panel.innerHTML =
    '<div style="max-width:1500px;margin:auto">' +
      '<div class="card row" style="justify-content:space-between;align-items:center">' +
        '<div><h2 id="factory-audit-title" style="margin:0">سجل التدقيق</h2>' +
        '<small id="factory-audit-subtitle"></small></div>' +
        '<button type="button" class="rd" id="factory-audit-close">إغلاق ✕</button>' +
      '</div>' +
      '<div class="card"><input id="factory-audit-search" type="search" placeholder="بحث بالمرجع أو نوع السجل أو العملية" style="max-width:460px;width:100%">' +
      '<span id="factory-audit-status" style="margin-inline-start:10px"></span></div>' +
      '<div id="factory-audit-content"></div>' +
    '</div>';
  document.body.appendChild(panel);
  panel.querySelector('#factory-audit-close').addEventListener('click', closePanel);
  panel.addEventListener('click', event => { if (event.target === panel) closePanel(); });
  panel.querySelector('#factory-audit-search').addEventListener('input', renderRows);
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
  if (!['owner','admin'].includes(String(context.membership.role || '').toLowerCase())) {
    throw new Error(text('سجل التدقيق متاح لصاحب الشركة والمدير المخول فقط.','The audit log is available to the owner and authorized administrators only.'));
  }
  companyId = Number(context.company.id);
  if (!Number.isSafeInteger(companyId) || companyId <= 0) {
    throw new Error(text('تعذر تحديد الشركة المرتبطة بالحساب.','Could not determine the company linked to this account.'));
  }
}

function payloadText(payload) {
  if (payload === null || payload === undefined || payload === '') return '—';
  try { return JSON.stringify(typeof payload === 'string' ? JSON.parse(payload) : payload, null, 2); }
  catch { return String(payload); }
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

function renderRows() {
  const root = panel?.querySelector('#factory-audit-content');
  if (!root) return;
  const query = (panel.querySelector('#factory-audit-search')?.value || '').trim().toLocaleLowerCase();
  const visible = rows.filter(row => !query || [
    row.action, row.entity_type, row.entity_id, row.summary, actionLabel(row.action), entityLabel(row.entity_type)
  ].join(' ').toLocaleLowerCase().includes(query));

  if (!visible.length) {
    root.innerHTML = '<div class="card">' + text('لا توجد حركات مطابقة.','No matching records.') + '</div>';
    return;
  }

  const warning = '<div class="card mu" role="note">' +
    text(
      'السجل يعرض الحركات المسجلة في قاعدة البيانات. التراجع العام غير متاح حاليًا لأن المخطط الحالي لا يحتوي على لقطات قبل/بعد أو إجراء تراجع آمن؛ اعكس الفواتير والسندات وحركات المخزون من شاشة الحركة نفسها.',
      'This log shows recorded database events. Generic undo is not currently available because the current schema has no before/after snapshots or safe undo procedure; reverse invoices, vouchers and stock movements from their own screens.'
    ) +
    '</div>';

  const tableRows = visible.map(row => {
    const date = row.created_at ? new Date(row.created_at).toLocaleString(english() ? 'en-GB' : 'ar-EG') : '—';
    const details = payloadText(row.payload);
    const reversal = ['invoice','journal_entry','payment','stock_movement','stock_damage','production_order','work_order'].includes(row.entity_type)
      ? text('العكس من شاشة الحركة','Reverse from movement screen')
      : text('لا توجد آلية تراجع عامة آمنة','No safe generic undo is available');
    return '<tr>' +
      '<td>' + esc(date) + '</td>' +
      '<td>' + esc(actionLabel(row.action)) + '</td>' +
      '<td>' + esc(entityLabel(row.entity_type)) + '</td>' +
      '<td>' + esc(row.entity_id ?? '—') + '</td>' +
      '<td>' + esc(row.user_id ?? '—') + '</td>' +
      '<td>' + esc(row.summary || '—') + '</td>' +
      '<td><details class="factory-audit-human-details"><summary>' + text('عرض التفاصيل','View details') + '</summary>' +
        '<pre style="white-space:pre-wrap;word-break:break-word;direction:ltr;text-align:left">' + esc(details) + '</pre></details></td>' +
      '<td><span class="mu">' + esc(reversal) + '</span></td>' +
    '</tr>';
  }).join('');

  root.innerHTML = warning +
    '<div class="card" style="overflow:auto"><table class="l" style="min-width:920px;width:100%">' +
      '<thead><tr><th>' + text('التاريخ','Date') + '</th><th>' + text('العملية','Action') + '</th>' +
      '<th>' + text('القسم','Section') + '</th><th>' + text('رقم السجل','Record ID') + '</th>' +
      '<th>' + text('المستخدم','User') + '</th><th>' + text('البيان','Summary') + '</th>' +
      '<th>' + text('التفاصيل','Details') + '</th><th>' + text('التراجع','Reversal') + '</th></tr></thead>' +
      '<tbody>' + tableRows + '</tbody></table></div>';
}

async function openPanel() {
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
    'يعرض الحركات المؤكدة المسجلة في قاعدة البيانات. التراجع العام غير متاح في هذا المخطط لعدم وجود لقطات قبل/بعد أو إجراء تراجع آمن.',
    'Shows confirmed database events. Generic undo is unavailable in this schema because it has no before/after snapshots or safe undo procedure.'
  );
  const close = panel.querySelector('#factory-audit-close');
  if (close) close.textContent = text('إغلاق ✕','Close ✕');
  const search = panel.querySelector('#factory-audit-search');
  if (search) search.placeholder = text('بحث بالمرجع أو نوع السجل أو العملية','Search by reference, record type or operation');
  renderRows();
}

ensureUi();
let lastEnglish = english();
window.addEventListener('factory-language-changed', applyLanguage);
new MutationObserver(() => {
  const next = english();
  if (next !== lastEnglish) {
    lastEnglish = next;
    applyLanguage();
  }
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
