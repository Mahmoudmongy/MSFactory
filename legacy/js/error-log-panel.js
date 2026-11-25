/**
 * Runtime error log panel.
 *
 * Reads the failures collected by error-tracker.js so the owner can see what
 * actually broke, on which screen, and on which device — then mark each one
 * resolved once fixed. Without this the collected errors would never be read.
 */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let client = null, panel = null, rows = [], showResolved = false;

const english = () => {
  try { return document.documentElement.lang === 'en' || JSON.parse(localStorage.getItem('mgr6pref') || '{}').lang === 'en'; }
  catch { return document.documentElement.lang === 'en'; }
};
const text = (ar, en) => english() ? en : ar;

async function getClient() {
  if (!client) {
    const module = await import('./supabase.js?v=2');
    client = module.supabase;
  }
  return client;
}

function when(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(english() ? 'en-GB' : 'ar-EG', { dateStyle: 'short', timeStyle: 'short' });
  } catch { return String(iso || ''); }
}

function closePanel() {
  if (!panel) return;
  panel.style.display = 'none';
}

function render() {
  const body = panel?.querySelector('#factory-errors-list');
  if (!body) return;
  if (!rows.length) {
    body.innerHTML = `<p class="mu">${text('لا توجد أخطاء مسجلة.','No recorded errors.')}</p>`;
    return;
  }
  body.innerHTML = rows.map(row => `
    <article class="card" style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
        <strong style="font-size:14px;line-height:1.6">${esc(row.message_ar || row.message)}</strong>
        <span class="mu" style="white-space:nowrap;font-size:12px">×${Number(row.occurrences) || 1}</span>
      </div>
      <p class="mu" style="margin:6px 0;font-size:12px;line-height:1.7">
        ${text('الشاشة','Screen')}: ${esc(row.screen || '—')} ·
        ${text('آخر ظهور','Last seen')}: ${esc(when(row.last_seen))}
      </p>
      <details style="margin-top:6px">
        <summary class="mu" style="cursor:pointer;font-size:12px">${text('التفاصيل التقنية','Technical details')}</summary>
        <pre style="white-space:pre-wrap;word-break:break-word;font-size:11px;direction:ltr;text-align:left;background:var(--pr2,#f7f8fa);padding:8px;border-radius:8px;margin:6px 0">${esc(row.message)}
${esc(row.stack || '')}
${esc(row.user_agent || '')}
${esc(row.url || '')}</pre>
      </details>
      ${row.resolved_at
        ? `<p class="mu" style="font-size:12px">${text('تم الإصلاح','Resolved')}: ${esc(when(row.resolved_at))}</p>`
        : `<button class="g" style="min-height:34px;font-size:13px" data-resolve="${esc(row.id)}">${text('تمّ الإصلاح','Mark resolved')}</button>`}
    </article>`).join('');
}

async function load() {
  const status = panel?.querySelector('#factory-errors-status');
  if (!canViewRuntimeErrors()) {
    rows = [];
    closePanel();
    return;
  }
  if (status) status.textContent = text('جارٍ التحميل...','Loading...');
  try {
    const supabase = await getClient();
    let query = supabase.from('runtime_errors').select('*');
    if (!showResolved) query = query.is('resolved_at', null);
    const { data, error } = await query
      .order('last_seen', { ascending: false })
      .limit(200);
    if (error) throw error;
    rows = data || [];
    if (status) status.textContent = rows.length ? '' : text('لا توجد أخطاء.','No errors.');
    render();
  } catch (error) {
    if (status) status.textContent = window.arError?.(error, text('تعذر تحميل سجل الأخطاء.','Could not load the error log.')) || error.message;
  }
}

async function resolveOne(id) {
  if (!canViewRuntimeErrors()) return;
  try {
    const supabase = await getClient();
    const { error } = await supabase.from('runtime_errors')
      .update({ resolved_at: new Date().toISOString() }).eq('id', Number(id));
    if (error) throw error;
    rows = rows.filter(row => String(row.id) !== String(id));
    render();
  } catch (error) {
    const status = panel?.querySelector('#factory-errors-status');
    if (status) status.textContent = window.arError?.(error, text('تعذر تحديث الخطأ.','Could not update the error.')) || error.message;
  }
}

function canViewRuntimeErrors() {
  const profile = window.__factoryAuthProfile;
  const role = String(profile?.role || '').toLowerCase();
  return !!profile && (profile.is_admin === true || role === 'owner' || role === 'admin');
}

function ensureUi() {
  if (!canViewRuntimeErrors()) {
    document.getElementById('factory-errors-open')?.remove();
    closePanel();
    return;
  }
  if (document.getElementById('factory-errors-open')) return;
  const anchor = document.getElementById('factory-audit-open') || document.getElementById('manager-history-open');
  const host = anchor?.parentNode || document.getElementById('tabs')?.parentNode;
  if (!host) return;
  const button = document.createElement('button');
  button.id = 'factory-errors-open';
  button.type = 'button';
  button.className = 'g factory-history-icon';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8v8l9 5 9-5V8z"/><path d="M12 8v5M12 16h.01"/></svg>';
  button.title = text('سجل أخطاء التشغيل','Runtime error log');
  button.setAttribute('aria-label', button.title);
  button.style.cssText = 'white-space:normal;min-height:28px;width:30px;min-width:30px;height:28px;padding:3px';
  button.addEventListener('click', openPanel);
  if (anchor) anchor.insertAdjacentElement('afterend', button);
  else host.insertBefore(button, document.getElementById('tabs'));
}

async function openPanel() {
  if (!canViewRuntimeErrors()) {
    closePanel();
    return;
  }
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'factory-errors-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.style.cssText = 'position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:14px;background:rgba(12,20,32,.55);backdrop-filter:blur(4px)';
    panel.innerHTML = `
      <section class="card" style="width:min(100%,620px);max-height:88vh;overflow:auto;padding:16px;border-radius:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
          <h3 style="margin:0;font-size:17px">${text('سجل أخطاء التشغيل','Runtime error log')}</h3>
          <button id="factory-errors-close" class="g" style="min-height:34px;min-width:34px;padding:4px" aria-label="${text('إغلاق','Close')}">✕</button>
        </div>
        <p id="factory-errors-status" class="mu" style="font-size:13px;margin:0 0 10px"></p>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:10px">
          <input type="checkbox" id="factory-errors-show-resolved">
          <span>${text('إظهار ما تم إصلاحه','Show resolved')}</span>
        </label>
        <div id="factory-errors-list"></div>
      </section>`;
    document.body.appendChild(panel);
    panel.querySelector('#factory-errors-close').addEventListener('click', closePanel);
    panel.addEventListener('click', e => { if (e.target === panel) closePanel(); });
    panel.querySelector('#factory-errors-list').addEventListener('click', e => {
      const id = e.target.closest('[data-resolve]')?.dataset.resolve;
      if (id) resolveOne(id);
    });
    panel.querySelector('#factory-errors-show-resolved').addEventListener('change', e => {
      showResolved = e.target.checked;
      load();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.style.display !== 'none') closePanel();
    });
  }
  panel.style.display = 'grid';
  await load();
}

function boot() {
  ensureUi();
  window.addEventListener('factory-database-ready', ensureUi);
  window.addEventListener('factory-auth-profile-ready', ensureUi);
  // The audit launcher mounts later than this module, so retry briefly.
  let tries = 0;
  const timer = setInterval(() => {
    ensureUi();
    if (document.getElementById('factory-errors-open') || ++tries > 20) clearInterval(timer);
  }, 500);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
