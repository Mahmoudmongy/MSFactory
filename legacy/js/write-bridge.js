/**
 * Write bridge: the legacy screens -> this project's API.
 *
 * The read half fills the legacy state from our REST API. This half is the
 * reverse: each mutating screen function is wrapped so the change is written to
 * the relational database immediately, as a plain API call. A short in-memory
 * queue serializes concurrent writes; it is not durable and never stores work
 * for offline replay. The database is the only source of truth, and the local
 * arrays are a cache refreshed from the server when a write fails.
 *
 * Id handling: the legacy screens generate large local ids (`uid()`), while the
 * database issues small serial ones. Rows created here keep their local id for
 * the current session and record the server id in `cloudId` — a field the legacy
 * code already reserved for exactly this. Everything sent to the API is
 * translated through `serverRef()` first, so a document can reference a partner
 * created a moment ago.
 */
import { apiJson } from './supabase.js?v=29';
import { hydrateLegacyState } from './read-bridge.js?v=17';
import { createWriteQueue } from './write-bridge-queue.mjs';

/** The database id behind a legacy row (local ids live in ``cloudId``). */
export function serverRef(entity) {
  if (!entity) return 0;
  return Number(entity.cloudId || entity.id || 0);
}

/** Re-read everything from the API so the cache matches the database again. */
async function refreshFromServer() {
  try {
    await hydrateLegacyState({ fresh: true });
    return true;
  } catch (error) {
    console.error('Refresh after write failed:', error);
    return false;
  }
}

const writeQueue = createWriteQueue({
  refresh: refreshFromServer,
  notify,
  onError: (name, error) => console.error(`Write bridge (${name}):`, error),
});

// Serialize the complete optimistic mutation + server commit, not only the HTTP
// request. This also keeps the temporary toast/close deferral context isolated
// when users save from multiple workspace tabs at once.
let uiMutationPending = Promise.resolve();
function serializeUiMutation(task) {
  // Keep the already-hydrated state available for browsing, but never start an
  // optimistic mutation while the browser is offline. The queue is in-memory
  // only and must not retain a write for a later replay.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    notify('انقطع الاتصال بالإنترنت. يمكنك تصفح البيانات، لكن الحفظ والتعديل والحذف متوقفة حتى عودة الاتصال.');
    return Promise.resolve(false);
  }
  const operation = uiMutationPending.then(task, task);
  uiMutationPending = operation.catch(() => {});
  return operation;
}

function captureUiContext() {
  return window.__factoryCaptureUiContext?.() || null;
}

function invokeWithUiContext(context, callback) {
  if (typeof window.__factoryRunWithUiContext === 'function') {
    return window.__factoryRunWithUiContext(context, callback);
  }
  return callback();
}

/**
 * Wrap one legacy save function so its effect reaches the database.
 *
 * ``watch`` names the state arrays the function may add to. The wrapper
 * snapshots them before the original runs and diffs them after, so it never
 * depends on the form's DOM. ``plan`` turns the added rows (and the edited row,
 * when ``args[0]`` is an id) into API calls.
 */
function wrapSave(name, { watch, plan, detectUpdates = false, rollbackKeys = [] }) {
  const original = window[name];
  if (typeof original !== 'function' || original.__factoryWrapped) return;

  const wrapped = function (...args) {
    const context = captureUiContext();
    return serializeUiMutation(async () => {
      const state = window.__factoryGetState?.() || {};
      const snapshotKeys = [...new Set([...rollbackKeys, ...(detectUpdates ? watch : [])])];
      const snapshot = captureMutationSnapshot(state, watch, snapshotKeys);
      const before = snapshot.arrays;
      const beforeValues = detectUpdates
        ? Object.fromEntries(watch.map((key) => [
            key,
            new Map((snapshot.rows[key] || []).map(({ row, snapshot: saved }) => [String(row.id), JSON.stringify(saved)])),
          ]))
        : null;
      const ui = beginWriteUiDeferral(context);
      let result;
      let queueStarted = false;

      try {
        result = await invokeWithUiContext(context, () => original.apply(this, args));

        const created = [];
        const updated = [];
        let changed = false;
        for (const key of watch) {
          const seen = new Set(before[key]);
          const previousValues = beforeValues?.[key];
          for (const row of state[key] || []) {
            const id = String(row.id);
            if (!seen.has(row)) {
              created.push({ key, row });
              changed = true;
            } else if (detectUpdates && previousValues.get(id) !== JSON.stringify(row)) {
              updated.push({ key, row });
              changed = true;
            }
          }
          if ((before[key] || []).some((row) => !(state[key] || []).includes(row))) changed = true;
        }
        changed = changed || mutationSnapshotChanged(state, snapshot);

        const work = plan({ state, created, updated, args, before });
        if (work && work.length) {
          queueStarted = true;
          await writeQueue.enqueue(name, work, runWork);
        } else if (changed) {
          restoreMutationSnapshot(state, snapshot);
          if (!ui.notified) notify('تعذر تحديد عملية الحفظ في قاعدة البيانات؛ تم إلغاء التغيير المحلي.');
          ui.discard();
          return result;
        }

        let labelDocumentId = null;
        if (name === 'saveDoc') {
          const savedDocument = created.find((entry) => entry.key === 'docs')?.row;
          const isNewDocument = savedDocument && !(before.docs || []).some((row) => String(row.id) === String(savedDocument.id));
          if (isNewDocument && savedDocument.t === 'pur') labelDocumentId = savedDocument.id;
        }
        const shouldOpenLabels = labelDocumentId != null
          && window.__factoryGetCurrentTab?.() === ui.tab;
        ui.commit();
        if (shouldOpenLabels && typeof window.docLb === 'function') window.docLb(labelDocumentId);
        return result;
      } catch (error) {
        if ((!queueStarted || writeQueue.needsReconciliation) && mutationSnapshotChanged(state, snapshot)) {
          restoreMutationSnapshot(state, snapshot);
        }
        ui.discard();
        if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر إتمام الحفظ في قاعدة البيانات.');
        return result;
      }
    });
  };
  wrapped.__factoryWrapped = true;
  window[name] = wrapped;
}
async function runWork(name, work) {
  for (const { entity, request, onSuccess } of work) {
    const { data, error } = await request();
    if (error) {
      throw error instanceof Error ? error : new Error(error.message || 'تعذر حفظ التغييرات في قاعدة البيانات');
    }
    if (data && entity && data.id != null) entity.cloudId = String(data.id);
    const firstPayment = data?.payments?.[0];
    if (entity && firstPayment?.id != null) entity.cloudId = String(firstPayment.id);
    if (entity && data?.batch_key) entity.batchKey = String(data.batch_key);
    if (typeof onSuccess === 'function') await onSuccess(data);
  }
  // The legacy handler has already updated the in-memory state, and the
  // server response above supplies the canonical id. Re-hydrating the entire
  // company (including thousands of historical ledger lines) after every
  // successful write caused noticeable UI stalls and could close an open form.
  // The database remains authoritative on startup and on explicit sync; failed
  // writes still trigger a full reconciliation in write-bridge-queue.mjs.
  return true;
}

/**
 * ``toast`` is a top-level ``const`` in the legacy classic script, so it is not
 * a property of ``window`` — it lives in the global lexical scope and is still
 * reachable by name from a module.
 */
function notify(message) {
  if (window.__factoryActiveWriteUi) window.__factoryActiveWriteUi.notified = true;
  try {
    if (typeof window.__factoryShowToastNow === 'function') return window.__factoryShowToastNow(message);
    if (typeof toast === 'function') return toast(message);
  } catch (_) {}
  console.warn(message);
}

function beginWriteUiDeferral(context = null) {
  const previousToasts = window.__factoryDeferredToasts;
  const previousCloses = window.__factoryDeferredCloses;
  const previousActive = window.__factoryActiveWriteUi;
  const batch = {
    messages: [],
    closes: [],
    notified: false,
    tab: context?.cur || window.__factoryGetCurrentTab?.() || null,
  };
  window.__factoryDeferredToasts = batch.messages;
  window.__factoryDeferredCloses = batch.closes;
  window.__factoryActiveWriteUi = batch;
  let finished = false;
  const restore = () => {
    window.__factoryDeferredToasts = previousToasts;
    window.__factoryDeferredCloses = previousCloses;
    window.__factoryActiveWriteUi = previousActive;
    finished = true;
  };
  return {
    get notified() { return batch.notified; },
    get tab() { return batch.tab; },
    commit() {
      if (finished) return;
      restore();
      if (Array.isArray(previousToasts)) previousToasts.push(...batch.messages);
      else batch.messages.forEach((message) => {
        if (typeof window.__factoryShowToastNow === 'function') window.__factoryShowToastNow(message);
        else console.info(message);
      });
      if (Array.isArray(previousCloses)) previousCloses.push(...batch.closes);
      else batch.closes.forEach((close) => {
        try { close(); } catch (error) { console.error('Deferred close failed:', error); }
      });
    },
    discard() {
      if (finished) return;
      restore();
    },
  };
}

function cloneWriteSnapshot(value) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch (_) {}
  return JSON.parse(JSON.stringify(value));
}

function captureMutationSnapshot(state, watch, rollbackKeys = []) {
  const arrays = Object.fromEntries(watch.map((key) => [key, [...(state[key] || [])]]));
  const keys = [...new Set(rollbackKeys)];
  const rows = Object.fromEntries(keys.map((key) => [
    key,
    (state[key] || []).map((row) => ({ row, snapshot: cloneWriteSnapshot(row) })),
  ]));
  return { arrays, rows };
}

function mutationSnapshotChanged(state, snapshot) {
  for (const [key, before] of Object.entries(snapshot.arrays)) {
    const current = state[key] || [];
    if (current.length !== before.length || current.some((row, index) => row !== before[index])) return true;
  }
  for (const [key, entries] of Object.entries(snapshot.rows)) {
    const current = state[key] || [];
    if (current.length !== entries.length) return true;
    for (let index = 0; index < entries.length; index += 1) {
      if (current[index] !== entries[index].row) return true;
      try {
        if (JSON.stringify(current[index]) !== JSON.stringify(entries[index].snapshot)) return true;
      } catch (_) {
        return true;
      }
    }
  }
  return false;
}

function restoreMutationSnapshot(state, snapshot) {
  for (const [key, rows] of Object.entries(snapshot.arrays)) state[key] = [...rows];
  for (const [key, entries] of Object.entries(snapshot.rows)) {
    state[key] = entries.map(({ row, snapshot: saved }) => {
      if (row && typeof row === 'object' && saved && typeof saved === 'object') {
        for (const property of Object.keys(row)) {
          if (!Object.prototype.hasOwnProperty.call(saved, property)) delete row[property];
        }
        Object.assign(row, cloneWriteSnapshot(saved));
      }
      return row;
    });
  }
  if (typeof window.render === 'function') window.render();
}

const json = (path, method, body) => apiJson(path, { method, body: JSON.stringify(body) });

/** An ISO ``YYYY-MM-DD`` string from whatever date shape the screens hold. */
const day = (v) => String(v ?? '').slice(0, 10);
async function persistReportingPeriod(from,to){
  const start=day(from),end=day(to);
  if(!end||(start&&start>end))throw new Error('فترة التقارير غير صحيحة');
  const work=[{entity:null,request:()=>json('/settings','PATCH',{settings:{report_period_from:start,report_period_to:end}})}];
  return writeQueue.enqueue('updateStatementsPeriod',work,runWork);
}


/** Contact kind from the legacy customer/supplier checkboxes. */
const contactKind = (row) => (row.c && row.s ? 'both' : row.c ? 'customer' : 'supplier');

/** The database id of a row the screens refer to by their own id. */
function serverIdOf(array, legacyId) {
  const row = (array || []).find((x) => String(x.id) === String(legacyId));
  return row ? serverRef(row) : 0;
}

/** Build a posted journal payload without dropping customer/supplier links. */
function journalPayload(state, entry, keyPrefix = 'journal') {
  const lines = (state.L || [])
    .filter((line) => line.src === 'je' && String(line.rid) === String(entry.id))
    .map((line) => ({
      account_id: serverIdOf(state.accts || [], line.a),
      debit: Number(line.dr) || 0,
      credit: Number(line.cr) || 0,
      contact_id: line.pid ? serverIdOf(state.partners || [], line.pid) || null : null,
      description: line.desc || '',
    }));
  if (lines.length < 2) return null;
  return {
    entry_date: day(entry.date),
    memo: entry.desc || '',
    reference: entry.reference || entry.no || '',
    lines,
    idempotency_key: keyPrefix + ':' + String(entry.id),
  };
}

/** Legacy document type -> API invoice kind. Returns ``null`` for returns. */
const INVOICE_KIND = { sale: 'sales', pur: 'purchase' };

/** Legacy account type letter -> API account type. */
const ACCOUNT_TYPE = { A: 'asset', L: 'liability', Q: 'equity', I: 'income', X: 'expense' };

/** The database unit id behind a legacy unit name (e.g. "قطعة"). */
async function unitIdFor(name) {
  const wanted = String(name || '').trim();
  if (!wanted) return null;
  const { data } = await apiJson('/inventory/units');
  const unit = (data || []).find((u) => u.name_ar === wanted || u.name === wanted);
  return unit ? unit.id : null;
}

/**
 * Turn a legacy document's lines into API invoice lines.
 *
 * The legacy form applies one discount to the whole document, while the API
 * discounts each line by a rate. Distributing the document discount across the
 * lines in proportion to their value gives the same invoice total.
 */
function invoiceLines(doc, items, codes, accounts) {
  const gross = doc.lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const docDiscount = Number(doc.disc) || 0;
  const docRate = gross > 0 ? (docDiscount / gross) * 100 : 0;

  return doc.lines
    .filter((l) => (Number(l.qty) || 0) > 0)
    .map((line) => {
      const itemId = serverIdOf(items, line.iid);
      const item = items.find((i) => String(i.id) === String(line.iid));
      // The API prices stock out of a warehouse, so an invoice line without one
      // has to fall back to the item's own default before it can be issued.
      const warehouseId =
        Number(line.warehouseId || doc.warehouseId || item?.wh) || null;
      return {
        description: line.name || '',
        quantity: Number(line.qty) || 0,
        unit_price: Number(line.price) || 0,
        discount_rate: (Number(line.disc) || 0) + docRate,
        tax_rate: Number(line.tax) || 0,
        item_id: itemId || null,
        account_id: line.a ? serverIdOf(accounts || [], line.a) || null : null,
        variant_id: itemId
          ? (Number(line.variantId) || Number((codes || []).find((code) =>
              String(code.iid) === String(itemId) && String(code.v) === String(line.v || '-'))?.vid) || null)
          : null,
        warehouse_id: itemId ? warehouseId : null,
        source_line_id: Number(line.sourceLineId || line.cloudLineId) || null,
      };
    });
}

/**
 * Persist the company profile edited in الإعدادات -> بيانات الشركة.
 *
 * ``saveBiz`` writes scalars onto ``S`` rather than pushing a row, so it cannot
 * use ``wrapSave``. The screen is the only writer of these fields, so wrapping
 * it directly keeps name and logo in the database with everything else.
 */
function wrapStatementsPeriod() {
  const original = window.updateStatements;
  if (typeof original !== 'function' || original.__factoryWrapped) return;
  const wrapped = function (...args) {
    const context = captureUiContext();
    return serializeUiMutation(async () => {
      const state = window.__factoryGetState?.() || {};
      const previous = { ...(state.rep || {}) };
      const result = await invokeWithUiContext(context, () => original.apply(this, args));
      const period = state.rep || {};
      if (!period.to || (String(period.from || '') === String(previous.from || '') && String(period.to) === String(previous.to || ''))) return result;
      try {
        await persistReportingPeriod(period.from, period.to);
        return result;
      } catch (_) {
        if (writeQueue.needsReconciliation) {
          state.rep = previous;
          if (typeof window.factoryResetAllPeriodOverrides === 'function') {
            window.factoryResetAllPeriodOverrides();
          }
          if (typeof window.render === 'function') window.render();
        }
        // A successful reconciliation already restored the authoritative server period.
        // writeQueue already reports the failed request; avoid a duplicate toast.
        return null;
      }
    });
  };
  wrapped.__factoryWrapped = true;
  window.updateStatements = wrapped;
}

function wrapBizSave() {
  const original = window.saveBiz;
  if (typeof original !== 'function' || original.__factoryWrapped) return;

  const wrapped = function (...args) {
    const context = captureUiContext();
    return serializeUiMutation(async () => {
      const state = window.__factoryGetState?.() || {};
      const before = {
        name: state.name,
        logo: state.logo,
        biz: cloneWriteSnapshot(state.biz || {}),
      };
      const changed = () => state.name !== before.name
        || state.logo !== before.logo
        || JSON.stringify(state.biz || {}) !== JSON.stringify(before.biz);
      const restore = () => {
        state.name = before.name;
        state.logo = before.logo;
        state.biz = cloneWriteSnapshot(before.biz);
        if (typeof window.render === 'function') window.render();
      };
      const ui = beginWriteUiDeferral(context);
      let result, queueStarted = false, queueSucceeded = false;
      try {
        result = await invokeWithUiContext(context, () => original.apply(this, args));
        const biz = state.biz || {};
        const settings = {
          company_name: String(state.name || '').trim(),
          logo: typeof state.logo === 'string' ? state.logo : '',
          tax_number: String(biz.tax_no || '').trim(),
          phone: String(biz.phone || '').trim(),
          address: String(biz.address || '').trim(),
        };
        if (!settings.company_name) delete settings.company_name;
        if (Object.keys(settings).length) {
          queueStarted = true;
          await writeQueue.enqueue('saveBiz', [{
            entity: null,
            request: () => json('/settings', 'PATCH', { settings }),
          }], runWork);
          queueSucceeded = true;
        }
        ui.commit();
        return result;
      } catch (error) {
        if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : changed())) restore();
        ui.discard();
        if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر حفظ بيانات الشركة.');
        return result;
      }
    });
  };
  wrapped.__factoryWrapped = true;
  window.saveBiz = wrapped;
}

/**
 * Save company profile and logo settings only after the database confirms the
 * update; optimistic UI feedback is held until the write queue completes.
 */
function wrapProfitMarginSave() {
  const original = window.savePct;
  if (typeof original !== 'function' || original.__factoryWrapped) return;

  const wrapped = function (...args) {
    const context = captureUiContext();
    return serializeUiMutation(async () => {
      const state = window.__factoryGetState?.() || {};
      const before = cloneWriteSnapshot(state.pct || {});
      const changed = () => JSON.stringify(state.pct || {}) !== JSON.stringify(before);
      const restore = () => {
        state.pct = cloneWriteSnapshot(before);
        if (typeof window.render === 'function') window.render();
      };
      const ui = beginWriteUiDeferral(context);
      let result, queueStarted = false, queueSucceeded = false;
      try {
        result = await invokeWithUiContext(context, () => original.apply(this, args));
        const pct = state.pct || {};
        const settings = {
          profit_margin_wholesale: Number(pct.w) || 0,
          profit_margin_retail: Number(pct.r) || 0,
        };
        queueStarted = true;
        await writeQueue.enqueue('saveProfitMargins', [{
          entity: null,
          request: () => json('/settings', 'PATCH', { settings }),
        }], runWork);
        queueSucceeded = true;
        ui.commit();
        return result;
      } catch (error) {
        if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : changed())) restore();
        ui.discard();
        if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر حفظ نسب الربح.');
        return result;
      }
    });
  };
  wrapped.__factoryWrapped = true;
  window.savePct = wrapped;
}

function wrapDocumentDelete() {
  const original = window.delGo;
  if (typeof original !== 'function' || original.__factoryWrapped) return;

  const wrapped = function (source, id) {
    return serializeUiMutation(async () => {
    const state = window.__factoryGetState?.() || {};
    const permissionScreen = window.factoryPermissionScreenForSource?.(source, id) || null;
    if (typeof window.factoryCan === 'function' && !window.factoryCan('del', permissionScreen)) {
      notify('لا تملك صلاحية تنفيذ التراجع أو الحذف في القسم المرتبط بالحركة.');
      return;
    }
    const cp = window.__factoryAuthProfile || null;
    const isBankTransfer = source === 'je' && permissionScreen === 'bank';
    const effectPermission = source === 'je'
      ? (isBankTransfer ? 'bank' : 'journal:manage')
      : ({ doc: 'invoices', po: 'production', vch: 'invoices', wo: 'inventory' })[source];
    if (cp && !cp.is_admin && cp.permissions?.[effectPermission] !== true) {
      notify('تنفيذ التراجع أو الحذف يتطلب صلاحية القسم المرتبط بالحركة.');
      return;
    }

    let operation = '';
    let work = null;
    let successMessage = '';

    if (source === 'je') {
      const entry = (state.je || []).find(row => String(row.id) === String(id));
      if (!entry) return notify('قيد اليومية غير موجود في البيانات المحملة؛ حدّث الشاشة وحاول مرة أخرى.');
      if (entry.manager_read_only || entry.source_type !== 'manual' || Number(entry.sourceId || entry.source_id || 0) !== 0 || entry.reverses_entry_id || entry.reversed_by_entry_id) {
        return notify('هذا القيد تاريخي أو مرتبط بمصدر آخر أو سبق عكسه؛ لا يمكن عكسه من هذا المسار.');
      }
      if (!entry.cloudId) return notify('لا يمكن عكس قيد غير مرتبط بقاعدة البيانات؛ حدّث البيانات أولًا.');
      const now = new Date();
      const entryDate = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
      operation = 'reverseJournalEntry';
      work = [{
        entity: null,
        request: () => json(`/journal/${serverRef(entry)}/reverse`, 'POST', {
          entry_date: entryDate,
          idempotency_key: 'journal-reverse:' + String(serverRef(entry)),
        }),
      }];
      successMessage = 'تم عكس قيد اليومية مع الاحتفاظ بالقيد الأصلي وسجل التدقيق.';
    } else if (source === 'wo') {
      const damage = (state.wo || []).find(row => String(row.id) === String(id));
      if (!damage) return notify('حركة الهالك غير موجودة في البيانات المحملة؛ حدّث الشاشة وحاول مرة أخرى.');
      if (damage.manager_read_only) return notify('حركة الهالك المستوردة محفوظة ولا يمكن عكسها من البرنامج.');
      if (damage.reversed_at || damage.reversedAt) return notify('تم عكس حركة الهالك بالفعل.');
      if (!damage.cloudId) return notify('لا يمكن عكس حركة هالك محلية غير مرتبطة بقاعدة البيانات.');
      operation = 'reverseInventoryDamage';
      work = [{
        entity: null,
        request: () => json(`/inventory/damage-events/${serverRef(damage)}/reverse`, 'POST', {}),
      }];
      successMessage = 'تم عكس حركة الهالك وتحديث المخزون وسجل التدقيق.';
    } else if (source === 'po') {
      const order = (state.po || []).find(row => String(row.id) === String(id));
      if (!order) return notify('أمر الإنتاج غير موجود في البيانات المحملة؛ حدّث الشاشة وحاول مرة أخرى.');
      if (order.manager_read_only) return notify('أمر الإنتاج المستورد محفوظ ولا يمكن إلغاؤه من البرنامج.');
      if (Number(order.st) >= 2) return notify('لا يمكن إلغاء أمر إنتاج مكتمل؛ يلزم مستند عكسي مستقل.');
      if (!order.cloudId) return notify('لا يمكن إلغاء أمر إنتاج غير مرتبط بقاعدة البيانات.');
      operation = 'cancelWorkOrder';
      work = [{
        entity: null,
        request: () => json(`/production/work-orders/${serverRef(order)}/cancel`, 'POST', { reason: 'إلغاء من شاشة أوامر الإنتاج' }),
      }];
      successMessage = 'تم إلغاء أمر الإنتاج وتحديث المخزون وسجل التدقيق.';
    } else if (source === 'vch') {
      const voucher = (state.vch || []).find(row => String(row.id) === String(id));
      if (!voucher) return notify('السند غير موجود في البيانات المحملة؛ حدّث الشاشة وحاول مرة أخرى.');
      if (voucher.manager_read_only) return notify('السجلات المستوردة من Manager.io محفوظة ولا يمكن عكسها من البرنامج.');
      if (voucher.reversed_at || voucher.reversedAt) return notify('تم عكس السند بالفعل.');
      if (!voucher.cloudId) return notify('لا يمكن عكس سند محلي غير مرتبط بقاعدة البيانات.');
      operation = 'reversePayment';
      work = [{
        entity: null,
        request: () => json(`/payments/${serverRef(voucher)}/reverse`, 'POST', {
          reason: 'عكس السند من شاشة السجل الزمني',
        }),
      }];
      successMessage = 'تم عكس السند وتحديث الأرصدة وسجل التدقيق.';
    } else if (source === 'doc') {
      const invoice = (state.docs || []).find(row => String(row.id) === String(id));
      if (!invoice) return notify('الفاتورة غير موجودة في البيانات المحملة؛ حدّث الشاشة وحاول مرة أخرى.');
      if (invoice.manager_read_only) return notify('الفاتورة المستوردة من Manager.io محفوظة ولا يمكن حذفها أو عكسها هنا.');
      const status = String(invoice.status ?? invoice.st ?? '').toLowerCase();
      if (['void', 'reversed', 'cancelled'].includes(status)) return notify('الفاتورة ملغاة أو معكوسة بالفعل.');
      if (status === 'draft' || status === '0') {
        if (!invoice.cloudId) return notify('لا يمكن حذف مسودة محلية غير مرتبطة بقاعدة البيانات.');
        operation = 'deleteInvoiceDraft';
        work = [{
          entity: null,
          request: () => apiJson(`/invoices/${serverRef(invoice)}`, { method: 'DELETE' }),
        }];
        successMessage = 'تم حذف مسودة الفاتورة من قاعدة البيانات.';
      } else {
        if (['sales_return', 'purchase_return', 'sret', 'pret'].includes(String(invoice.kind || invoice.t || ''))) {
          return notify('لا يمكن إلغاء مرتجع مُصدَر؛ يجب إنشاء مستند تصحيح عكسي.');
        }
        const hasActivePayment = Number(invoice.amount_paid || invoice.paid_amount || invoice.paid || 0) > 0
          || (state.vch || []).some(voucher => Number((voucher.alloc || {})[String(invoice.id)] || 0) > 0);
        if (hasActivePayment) {
          return notify('اعكس سندات القبض أو الدفع المخصصة لهذه الفاتورة أولاً، ثم أعد الإلغاء.');
        }
        const hasActiveReturn = typeof window.factoryHasActiveInvoiceReturn === 'function'
          ? window.factoryHasActiveInvoiceReturn(invoice, state)
          : (state.docs || []).some(row =>
              String(row.originalId || row.returnOfId || row.return_of_id || 0) === String(invoice.id)
              && !['void', 'reversed', 'cancelled'].includes(String(row.st ?? row.status ?? '').toLowerCase())
            );
        if (hasActiveReturn) {
          return notify('لا يمكن إلغاء الفاتورة قبل عكس أو تصحيح المرتجع النشط.');
        }
        if (!invoice.cloudId) return notify('لا يمكن إلغاء فاتورة محلية غير مرتبطة بقاعدة البيانات؛ حدّث البيانات أولًا.');
        operation = 'voidInvoice';
        work = [{
          entity: null,
          request: () => apiJson(`/invoices/${serverRef(invoice)}/void`, {
            method: 'POST', body: { reason: 'إلغاء من شاشة الفواتير' },
          }),
        }];
        successMessage = 'تم إلغاء الفاتورة وعكس أثرها المحاسبي والمخزني.';
      }
    } else {
      return notify('نوع الحركة لا يدعم التراجع من هذا المسار.');
    }

    try {
      await writeQueue.enqueue(operation, work, runWork);
      const refreshed = await refreshFromServer();
      if (refreshed) {
        if (typeof cl === 'function') cl();
        if (typeof render === 'function') render();
        notify(successMessage);
      } else {
        notify('تم تنفيذ العملية في قاعدة البيانات، لكن تعذر تحديث الشاشة. أعد تحميل البيانات قبل متابعة العمل.');
      }
    } catch (_) {
      // The write queue reports the server error and reconciles the local state.
      // Never show a success message or mutate the screen after a failed write.
      return;
    }
    });
  };
  wrapped.__factoryWrapped = true;
  window.delGo = wrapped;
}

/** Install the wrappers. Safe to call more than once. */
export function installWriteBridge() {
  // --- customers and suppliers ---------------------------------------------
  wrapSave('saveP', {
    watch: ['partners'],
    rollbackKeys: ['partners'],
    plan: ({ state, created, args }) => {
      const id = args[0];
      if (id) {
        const row = (state.partners || []).find((p) => String(p.id) === String(id));
        if (!row) return [];
        return [
          {
            entity: row,
            request: () =>
              json(`/contacts/${serverRef(row)}`, 'PATCH', {
                name: row.name,
                kind: contactKind(row),
                phone: row.phone || '',
                address: row.adr || '',
                governorate: row.gov || '',
                city: row.city || '',
                trade_type: row.type === 'w' ? 'w' : 'r',
              }),
          },
        ];
      }
      return created
        .filter((c) => c.key === 'partners')
        .map(({ row }) => ({
          entity: row,
          request: () =>
            json('/contacts', 'POST', {
              name: row.name,
              kind: contactKind(row),
              phone: row.phone || '',
              address: row.adr || '',
              governorate: row.gov || '',
              city: row.city || '',
              trade_type: row.type === 'w' ? 'w' : 'r',
            }),
        }));
    },
  });

  // --- warehouses -----------------------------------------------------------
  wrapSave('addWh', {
    watch: ['wh'],
    plan: ({ state, created }) =>
      created
        .filter((c) => c.key === 'wh')
        .map(({ row }) => ({
          entity: row,
          request: () => json('/inventory/warehouses', 'POST', {
            name: row.name,
            name_ar: row.name,
            parent_id: row.parentId ? serverIdOf(state.wh || [], row.parentId) : null,
            is_group: false,
          }),
        })),
  });


  // --- sales and purchase invoices -----------------------------------------
  // The form removes the edited row and pushes a new one with the same id, so
  // an id that exists in the before-snapshot means this is an update.
  wrapSave('saveDoc', {
    watch: ['docs', 'items', 'mv', 'je', 'accts', 'L'],
    rollbackKeys: ['items', 'accts', 'L'],
    plan: ({ state, created, before }) => {
      const items = state.items || [];
      const partners = state.partners || [];
      const codes = state.codes || [];
      const existingIds = new Set((before.docs || []).map((d) => String(d.id)));
      const hasNewItems = created.some((entry) => entry.key === 'items');

      const write = (doc) => {
        if (hasNewItems) {
          const message = 'لا يمكن إنشاء صنف جديد من داخل فاتورة المشتريات حالياً؛ احفظ الصنف أولاً من شاشة الأصناف ثم أعد الفاتورة. لم يتم حفظ الفاتورة.';
          return { entity: doc, request: async () => ({ data: null, error: new Error(message) }) };
        }
        if (doc.t === 'pur' && Number(doc.dest) > 0) {
          const message = 'توجيه فاتورة مشتريات مباشرة إلى أمر إنتاج غير مدعوم في مسار قاعدة البيانات الحالي؛ لم يتم حفظ الفاتورة. اختر المخزن ثم سجّل تكلفة أمر الإنتاج من شاشة تكاليف الأمر.';
          return { entity: doc, request: async () => ({ data: null, error: new Error(message) }) };
        }
        if (doc.img) {
          const message = 'إرفاق صورة بالفاتورة غير مدعوم في قاعدة البيانات الحالية؛ لم يتم حفظ الفاتورة. احذف المرفق ثم أعد الحفظ.';
          return { entity: doc, request: async () => ({ data: null, error: new Error(message) }) };
        }
        const contactId = serverIdOf(partners, doc.pid);
        const previousDoc = (before.docs || []).find((row) => String(row.id) === String(doc.id));
        const managerImportedEdit = previousDoc?.manager_read_only === true && previousDoc?.manager_editable === true;
        if (doc.t === 'sret' || doc.t === 'pret') {
          if (existingIds.has(String(doc.id))) {
            return {
              entity: doc,
              request: async () => ({
                data: null,
                error: new Error('المرتجع المُصدَر لا يُعدّل؛ أنشئ مرتجعًا معاكسًا لتصحيح العملية'),
              }),
            };
          }
          const source = (state.docs || []).find((row) => String(row.id) === String(doc.originalId));
          const sourceInvoiceId = source ? serverRef(source) : 0;
          const returnLines = (doc.lines || [])
            .filter((line) => Number(line.qty) > 0)
            .map((line) => ({
              source_line_id: Number(line.sourceLineId || line.cloudLineId) || null,
              quantity: Number(line.qty) || 0,
            }));
          if (!contactId || !sourceInvoiceId || !returnLines.length || returnLines.some((line) => !line.source_line_id)) {
            notify('تعذر ربط المرتجع ببنود الفاتورة الأصلية المحفوظة في قاعدة البيانات');
            return null;
          }
          return {
            entity: doc,
            request: () => json('/invoice-returns', 'POST', {
              original_invoice_id: sourceInvoiceId,
              issue_date: day(doc.date),
              notes: doc.note || '',
              lines: returnLines,
              idempotency_key: 'invoice-return:' + String(doc.id),
            }),
          };
        }
        const kind = INVOICE_KIND[doc.t];
        if (!kind) return null;
        if (!contactId) {
          notify('اختر عميلًا أو موردًا محفوظًا في قاعدة البيانات');
          return null;
        }
        const payload = {
          kind,
          contact_id: contactId,
          issue_date: day(doc.date),
          due_date: doc.due ? day(doc.due) : null,
          notes: doc.note || '',
          discount_total: Number(doc.disc) || 0,
          lines: invoiceLines(doc, items, codes, state.accts || []),
          idempotency_key: existingIds.has(String(doc.id))
            ? (managerImportedEdit ? 'manager-invoice-edit:' : 'invoice-edit:') +
              String(doc.id) + ':' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
            : 'invoice:' + String(doc.id),
        };
        return {
          entity: doc,
          request: async () => {
            const isUpdate = existingIds.has(String(doc.id));
            const saved = isUpdate
              ? await json(`/invoices/${serverRef(doc)}`, 'PATCH', payload)
              : await json('/invoices', 'POST', payload);
            if (saved.error) return saved;
            const invoiceId = Number(saved.data?.id || serverRef(doc));
            if (!invoiceId) return { data: null, error: new Error('تعذر تحديد رقم الفاتورة المحفوظة') };
            // InvoiceService.update re-posts an already-issued invoice inside
            // the same database transaction. Calling /issue again here would
            // fail after the PATCH had already committed, making the client
            // roll back its cache while the server retained the edited invoice.
            return isUpdate ? saved : json(`/invoices/${invoiceId}/issue`, 'POST', {});
          },
        };
      };

      return created
        .filter((c) => c.key === 'docs')
        .map(({ row }) => write(row))
        .filter(Boolean);
    },
  });

  // --- production orders ----------------------------------------------------
  wrapSave('savePO', {
    watch: ['po', 'items'],
    rollbackKeys: ['po', 'items'],
    plan: ({ state, created, before }) => {
      const oldIds = new Set((before.po || []).map((order) => String(order.id)));
      const createdItems = new Set(created.filter((row) => row.key === 'items').map((row) => row.row));
      const warehouses = state.wh || [];
      const items = state.items || [];
      const codes = state.codes || [];
      const accounts = state.accts || [];
      const variantFor = (item, label) => {
        const wanted = String(label || '-');
        const variant = (item.variants || []).find((row) => String(row.v || '-') === wanted);
        if (variant) return Number(variant.id) || null;
        const code = codes.find((row) => String(row.iid) === String(serverRef(item)) && String(row.v || '-') === wanted);
        if (code) return Number(code.vid) || null;
        if ((item.variants || []).length === 1) return Number(item.variants[0].id) || null;
        return null;
      };
      return created.filter((row) => row.key === 'po').map(({ row: order }) => {
        const idempotencyKey = (oldIds.has(String(order.id)) ? 'work-order-edit:' : 'work-order:') +
          String(order.id) + ':' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        return {
        entity: order,
        request: async () => {
          const previousOrder = (before.po || []).find((row) => String(row.id) === String(order.id));
          const isUpdate = oldIds.has(String(order.id));
          if (isUpdate) {
            if (!previousOrder || Number(previousOrder.st) !== 0 || previousOrder.manager_read_only) {
              return { data: null, error: new Error('لا يمكن تعديل أمر إنتاج بدأ تنفيذه أو أمر تاريخي؛ عدّل المسودة فقط أو ألغِ الأمر وفق مسار الإلغاء') };
            }
            order.cloudId = String(previousOrder.cloudId || previousOrder.id);
          }
          let item = items.find((candidate) => String(candidate.id) === String(order.iid) ||
            (candidate.name === order.iname && String(candidate.wh) === String(order.wh)));
          if (!item) item = items.find((candidate) => candidate.name === order.iname);
          if (!item) return { data: null, error: new Error('الصنف النهائي غير موجود') };

          const outputLabels = order.subs || [];
          const itemCode = String(item.sku || item.code ||
            ('WOI-' + String(item.id || order.id).slice(-24)));
          if (createdItems.has(item)) {
            const variants = outputLabels.map((output, index) => {
              const [colour, size] = String(output.v || '-').split(' / ');
              return {
                code: itemCode + '-' + String(index + 1),
                barcode: itemCode + '-' + String(index + 1),
                colour: output.v === '-' ? '' : (colour || ''),
                size: output.v === '-' ? '' : (size || ''),
              };
            });
            const createdItem = await json('/inventory/items', 'POST', {
              code: itemCode,
              name: item.name,
              name_ar: item.name,
              item_type: 'manufactured',
              track_inventory: true,
              purchase_price: Number(item.buy) || 0,
              sale_price: Number(item.retail) || 0,
              wholesale_price: Number(item.wholesale) || 0,
              description: item.model || '',
              image_url: item.img || '',
              base_unit_id: await unitIdFor(item.unit),
              default_warehouse_id: serverIdOf(warehouses, order.wh) || null,
              variants,
              idempotency_key: 'work-order-output-item:' + String(order.id),
            });
            if (createdItem.error) return createdItem;
            item.cloudId = String(createdItem.data.id);
            item.variants = (createdItem.data.variants || []).map((variant) => ({
              ...variant,
              v: [variant.colour, variant.size].filter(Boolean).join(' / ') || '-',
            }));
          }

          const outputRows = [];
          for (const output of outputLabels) {
            let variantId = variantFor(item, output.v);
            if (!variantId) {
              const [colour, size] = String(output.v || '-').split(' / ');
              const createdVariant = await json(`/inventory/items/${serverRef(item)}/variants`, 'POST', {
                code: itemCode + '-' + String((item.variants || []).length + 1),
                barcode: itemCode + '-' + String((item.variants || []).length + 1),
                colour: output.v === '-' ? '' : (colour || ''),
                size: output.v === '-' ? '' : (size || ''),
              });
              if (createdVariant.error) return createdVariant;
              item.variants = item.variants || [];
              item.variants.push({
                ...createdVariant.data,
                v: [createdVariant.data.colour, createdVariant.data.size].filter(Boolean).join(' / ') || '-',
              });
              variantId = Number(createdVariant.data.id);
            }
            outputRows.push({ variant_id: variantId, quantity: Number(output.qty) || 0 });
          }

          const materialRows = [];
          for (const material of order.mats || []) {
            const materialItem = items.find((candidate) => String(candidate.id) === String(material.iid));
            if (!materialItem) return { data: null, error: new Error('إحدى الخامات غير موجودة') };
            const stockLabel = Object.entries(materialItem.st || {})
              .sort((a, b) => Number(b[1]) - Number(a[1]))[0]?.[0] || '-';
            const materialVariants = materialItem.variants || [];
            const variantId = Number(material.variantId) ||
              (materialVariants.length ? variantFor(materialItem, stockLabel) : null);
            if (materialVariants.length && !variantId) {
              return { data: null, error: new Error('تعذر تحديد لون/مقاس الخامة؛ حدّث بيانات الصنف قبل بدء الإنتاج') };
            }
            materialRows.push({
              item_id: serverRef(materialItem),
              variant_id: variantId,
              warehouse_id: serverIdOf(warehouses, material.wh) || null,
              quantity: Number(material.qty) || 0,
              notes: '',
            });
          }

          const payload = {
            item_id: serverRef(item),
            warehouse_id: serverIdOf(warehouses, order.wh) || null,
            start_date: day(order.date),
            due_date: day(order.due) || null,
            notes: order.desc || '',
            outputs: outputRows,
            materials: materialRows,
            costs: (order.x || []).map((cost) => {
              const account = accounts.find((candidate) => String(candidate.id) === String(cost.a));
              return account ? {
                account_id: serverRef(account),
                amount: Number(cost.amt) || 0,
                notes: cost.note || '',
              } : null;
            }),
            idempotency_key: idempotencyKey,
          };
          if ((order.x || []).length && payload.costs.some((cost) => !cost || !(cost.amount > 0))) {
            return { data: null, error: new Error('راجع حسابات ومبالغ التكاليف الإضافية قبل حفظ أمر الإنتاج') };
          }
          return isUpdate
            ? json('/production/work-orders/' + serverRef(order), 'PATCH', payload)
            : json('/production/work-orders', 'POST', payload);
        },
      };
      });
    },
  });

  function wrapProductionAction(name, makeRequest) {
    const original = window[name];
    if (typeof original !== 'function' || original.__factoryWrapped) return;
    const wrapped = function (...args) {
      const context = captureUiContext();
      return serializeUiMutation(async () => {
        const state = window.__factoryGetState?.() || {};
        const snapshot = captureMutationSnapshot(state, ['po', 'items', 'mv', 'accts', 'wo', 'je', 'L'], ['po', 'items', 'accts', 'L']);
        const ui = beginWriteUiDeferral(context);
        let result, queueStarted = false, queueSucceeded = false;
        try {
          result = await invokeWithUiContext(context, () => original.apply(this, args));
          const order = (state.po || []).find((row) => String(row.id) === String(args[0]));
          const previousOrder = (snapshot.rows.po || [])
            .find((entry) => String(entry.row.id) === String(args[0]))?.snapshot || null;
          const work = order ? makeRequest(order, state, previousOrder) : null;
          if (work) {
            queueStarted = true;
            await writeQueue.enqueue(name, [{
              entity: order,
              request: () => work(serverRef(order), order, state),
            }], runWork);
            queueSucceeded = true;
          } else if (mutationSnapshotChanged(state, snapshot)) {
            restoreMutationSnapshot(state, snapshot);
            if (!ui.notified) notify('تعذر تجهيز عملية أمر الإنتاج للحفظ؛ تم إلغاء التغيير المحلي.');
            ui.discard();
            return result;
          }
          ui.commit();
          return result;
        } catch (error) {
          if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : mutationSnapshotChanged(state, snapshot))) {
            restoreMutationSnapshot(state, snapshot);
          }
          ui.discard();
          if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر حفظ أمر الإنتاج.');
          return result;
        }
      });
    };
    wrapped.__factoryWrapped = true;
    window[name] = wrapped;
  }

  function wrapProductionCost() {
    const original = window.saveX;
    if (typeof original !== 'function' || original.__factoryWrapped) return;
    const wrapped = function (id, ...args) {
      const context = captureUiContext();
      return serializeUiMutation(async () => {
        const state = window.__factoryGetState?.() || {};
        const snapshot = captureMutationSnapshot(state, ['po', 'L'], ['po', 'L']);
        const beforeOrder = (state.po || []).find((row) => String(row.id) === String(id));
        const beforeCount = beforeOrder?.x?.length || 0;
        const ui = beginWriteUiDeferral(context);
        let result, queueStarted = false, queueSucceeded = false;
        try {
          result = await invokeWithUiContext(context, () => original.apply(this, [id, ...args]));
          const order = (state.po || []).find((row) => String(row.id) === String(id));
          const extra = order?.x?.[beforeCount];
          if (order && extra) {
            const accountId = serverIdOf(state.accts || [], extra.a);
            const work = [{
              entity: order,
              request: () => json(`/production/work-orders/${serverRef(order)}/costs`, 'POST', {
                account_id: accountId,
                amount: Number(extra.amt) || 0,
                notes: extra.note || '',
                idempotency_key: 'work-order-cost:' + String(order.id) + ':' + String(beforeCount),
              }),
            }];
            queueStarted = true;
            await writeQueue.enqueue('saveWorkOrderCost', work, runWork);
            queueSucceeded = true;
          } else if (mutationSnapshotChanged(state, snapshot)) {
            restoreMutationSnapshot(state, snapshot);
            if (!ui.notified) notify('تعذر تجهيز التكلفة الإضافية للحفظ؛ تم إلغاء التغيير المحلي.');
            ui.discard();
            return result;
          }
          ui.commit();
          return result;
        } catch (error) {
          if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : mutationSnapshotChanged(state, snapshot))) {
            restoreMutationSnapshot(state, snapshot);
          }
          ui.discard();
          if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر حفظ التكلفة الإضافية.');
          return result;
        }
      });
    };
    wrapped.__factoryWrapped = true;
    window.saveX = wrapped;
  }

  wrapProductionCost();

  // The legacy handlers optimistically change order.st before this bridge
  // builds the request. Validate the persisted pre-action state from snapshot.
  // Database mapping: draft=0, in_progress=1, completed=2.
  wrapProductionAction('adv', (order, state, previousOrder) =>
    Number(previousOrder?.st) === 0
      ? (id) => json(`/production/work-orders/${id}/start`, 'POST', {})
      : null
  );
  wrapProductionAction('confRcv', (order, state, previousOrder) => {
    if (Number(previousOrder?.st) !== 1) return null;
    const item = (state.items || []).find((candidate) => String(candidate.id) === String(order.iid) || candidate.name === order.iname);
    const codes = state.codes || [];
    const variantId = (label) => {
      if (!item) return null;
      const variant = (item.variants || []).find((row) => String(row.v || '-') === String(label || '-'));
      if (variant) return Number(variant.id) || null;
      return Number(codes.find((row) => String(row.iid) === String(serverRef(item)) &&
        String(row.v || '-') === String(label || '-'))?.vid) || null;
    };
    return (id) => json(`/production/work-orders/${id}/complete`, 'POST', {
      outputs: (order.rec || []).filter((row) => Number(row.qty) > 0).map((row) => ({
        variant_id: variantId(row.v),
        quantity: Number(row.qty) || 0,
      })),
    });
  });

  // --- manual journal entries ----------------------------------------------
  wrapSave('saveJ', {
    watch: ['je', 'L', 'accts'],
    rollbackKeys: ['L', 'accts'],
    plan: ({ state, created, before }) => {
      const previousEntries = new Map((before.je || []).map((entry) => [String(entry.id), entry]));
      return created
        .filter((row) => row.key === 'je')
        .map(({ row }) => {
          const previous = previousEntries.get(String(row.id));
          const payload = journalPayload(state, row, previous ? 'journal-edit' : 'journal');
          if (!payload) return null;
          if (previous) {
            if (previous.manager_read_only || previous.source_type !== 'manual' || Number(previous.sourceId || previous.source_id || 0) !== 0 || previous.is_cash_only || previous.reverses_entry_id || previous.reversed_by_entry_id) {
              return {
                entity: row,
                request: () => ({ data: null, error: new Error('القيد مرتبط بمصدر تاريخي أو مستند آخر؛ صحّح المستند الأصلي أو أنشئ قيدًا عكسيًا') }),
              };
            }
            row.cloudId = String(previous.cloudId || previous.id);
            payload.idempotency_key = 'journal-edit:' + String(row.id) + ':' + Date.now().toString(36);
          }
          return {
            entity: row,
            request: () => previous
              ? json('/journal/' + serverRef(row), 'PATCH', payload)
              : json('/journal', 'POST', payload),
          };
        })
        .filter(Boolean);
    },
  });

  // Cash transfers create a balanced journal directly instead of using saveJ.
  // Persist them through the same atomic journal RPC; state-level sv() is not a
  // whole-state database write in this database-first application.
  wrapSave('saveCashTransfer', {
    watch: ['je', 'L', 'accts'],
    rollbackKeys: ['L', 'accts'],
    plan: ({ state, created }) => created
      .filter((row) => row.key === 'je')
      .map(({ row }) => {
        const payload = journalPayload(state, row, 'cash-transfer');
        return payload ? {
          entity: row,
          request: () => json('/journal', 'POST', payload),
        } : null;
      })
      .filter(Boolean),
  });

  // --- items ----------------------------------------------------------------
  wrapSave('saveItem', {
    watch: ['items', 'mv', 'L'],
    rollbackKeys: ['items', 'mv', 'L'],
    plan: ({ state, created, args }) => {
      const wh = state.wh || [];
      const existing = args[0]
        ? (state.items || []).find((i) => String(i.id) === String(args[0]))
        : null;
      const rows = existing
        ? [{ row: existing }]
        : created.filter((c) => c.key === 'items');

      return rows.map(({ row }) => {
        const openingMovement = existing ? null : created.find((entry) =>
          entry.key === 'mv' &&
          String(entry.row.iid) === String(row.id) &&
          entry.row.ref === 'رصيد افتتاحي'
        )?.row || null;
        const openingQuantity = existing ? 0 : Object.values(row.st || {}).reduce(
          (sum, quantity) => sum + (Number(quantity) || 0), 0
        );
        const openingUnitCost = openingQuantity > 0
          ? (Number(row.val) || 0) / openingQuantity
          : (Number(row.buy) || 0);
        return {
          entity: row,
          request: async () => {
            const payload = {
              code: row.sku || '',
              name: row.name,
              name_ar: row.name,
              purchase_price: Number(row.buy) || 0,
              sale_price: Number(row.retail) || 0,
              wholesale_price: Number(row.wholesale) || 0,
              description: row.model || '',
              image_url: row.img || '',
              default_warehouse_id: serverIdOf(wh, row.wh) || null,
              base_unit_id: await unitIdFor(row.unit),
              item_group_id: Number(row.groupId) || null,
            };
            return existing
              ? json(`/inventory/items/${serverRef(row)}`, 'PATCH', payload)
              : json('/inventory/items', 'POST', {
                  ...payload,
                  idempotency_key: `item-create:${row.id}`,
                  opening_quantity: openingQuantity,
                  opening_unit_cost: openingUnitCost,
                  opening_date: openingMovement?.d || td(),
                  opening_reference: `OP-${row.id}`,
                  opening_notes: openingMovement?.ref || 'رصيد افتتاحي صنف',
                });
          },
          onSuccess: (data) => {
            if (openingMovement && data?.opening_balance?.id != null) {
              openingMovement.cloudId = String(data.opening_balance.id);
              if (data.opening_balance.journal_entry_id != null) {
                openingMovement.journalEntryCloudId = String(data.opening_balance.journal_entry_id);
              }
            }
          },
        };
      });
    },
  });

  // --- chart of accounts ----------------------------------------------------
  wrapSave('saveAcc', {
    watch: ['accts'],
    plan: ({ state, created }) => {
      const accts = state.accts || [];
      return created
        .filter((c) => c.key === 'accts')
        .map(({ row }) => {
          const parent = row.parentId
            ? accts.find((a) => String(a.id) === String(row.parentId))
            : null;
          return {
            entity: row,
            request: () =>
              json('/accounts', 'POST', {
                code: row.code || `9${accts.length}`,
                name: row.name,
                name_ar: row.name,
                type: ACCOUNT_TYPE[row.t] || 'expense',
                parent_id: parent ? serverRef(parent) : null,
                is_group: !!row.isGroup,
                currency: row.cur || 'EGP',
              }),
          };
        });
    },
  });

  wrapSave('saveAccName', {
    watch: ['accts'],
    rollbackKeys: ['accts'],
    plan: ({ state, args }) => {
      const accts = state.accts || [];
      const row = accts.find((account) => String(account.id) === String(args[0]));
      if (!row) return [];
      const parent = row.parentId
        ? accts.find((account) => String(account.id) === String(row.parentId))
        : null;
      return [{
        entity: row,
        request: () => json(`/accounts/${serverRef(row)}`, 'PATCH', {
          name: row.name,
          name_ar: row.name,
          parent_id: parent ? serverRef(parent) : null,
          is_group: !!row.isGroup,
          is_group: !!row.isGroup,
          is_active: row.active !== false,
          currency: row.cur || 'EGP',
        }),
      }];
    },
  });

  // --- stock write-offs (هالك مخزون) ----------------------------------------
  // The record the screen keeps has no item or quantity, so the wrapper reads
  // them from the still-open form.
  wrapSave('saveWo', {
    watch: ['wo', 'items', 'mv', 'po', 'L'],
    rollbackKeys: ['items', 'po', 'L'],
    plan: ({ state, created }) => {
      const items = state.items || [];
      const warehouses = state.wh || [];

      return created
        .filter((c) => c.key === 'wo')
        .map(() => {
          const item = items.find((row) => String(row.id) === String($('#wi')?.value));
          const itemId = item ? serverRef(item) : 0;
          const warehouseId = serverIdOf(warehouses, $('#ww')?.value);
          const quantity = Number($('#wq')?.value) || 0;
          const date = $('#wdt')?.value || day(new Date());
          const reason = $('#wd')?.value || '';
          const row = created.find((c) => c.key === 'wo')?.row;
          if (Number(row?.po) > 0) {
            const message = 'تحميل الهالك على أمر إنتاج غير مدعوم بعد في مسار قاعدة البيانات؛ لم يتم حفظ الحركة. سجّل الهالك دون ربطه بأمر إنتاج.';
            notify(message);
            return {
              entity: row,
              request: async () => ({ data: null, error: new Error(message) }),
            };
          }
          const variants = item?.variants || [];
          const selectedVariant = $('#wv')?.value || '';
          const matchedVariant = variants.find((variant) =>
            String(variant.v || '-') === String(selectedVariant || '-')
          );
          const variantId = Number(matchedVariant?.id) ||
            (variants.length === 1 ? Number(variants[0].id) : null);

          if (!itemId || !warehouseId || quantity <= 0 || (variants.length > 0 && !variantId)) {
            const message = variants.length > 0 && !variantId
              ? 'تعذر مطابقة اللون/المقاس المحدد مع متغير محفوظ للصنف؛ حدّث بيانات المتغيرات أولًا.'
              : 'الهالك يحتاج صنفًا ومخزنًا وكمية محفوظين في قاعدة البيانات';
            notify(message);
            return {
              entity: row,
              request: async () => ({ data: null, error: new Error(message) }),
            };
          }
          return {
            entity: row,
            request: () =>
              json('/inventory/movements/damage', 'POST', {
                item_id: itemId,
                variant_id: variantId,
                warehouse_id: warehouseId,
                quantity,
                movement_date: day(date),
                reason,
                idempotency_key: 'stock-damage:' + String(row.id),
              }),
          };
        })
        .filter(Boolean);
    },
  });

  // --- receipts and payments (سند قبض / سند دفع) -----------------------------
  // The database stores one payment per bank account; a batch RPC keeps a
  // split voucher atomic across all of those payment rows.
  wrapSave('saveV', {
    watch: ['vch', 'L'],
    detectUpdates: true,
    rollbackKeys: ['vch', 'L', 'accts', 'partners'],
    plan: ({ state, created, updated }) => {
      const accts = state.accts || [];
      const partners = state.partners || [];
      const makePayload = (row, idempotencyKey) => {
        const kind = row.dir === 'in' ? 'receive' : 'spend';
        const contactId = serverIdOf(partners, row.pid);
        const cashAccounts = (row.ac || [])
          .map((a) => ({ id: serverIdOf(accts, a.a), amount: Number(a.m) || 0 }))
          .filter((a) => a.id && a.amount > 0);
        const workOrderId = Number(row.link) || 0;
        if (workOrderId > 0) {
          notify('ربط السند بأمر إنتاج غير مدعوم في مسار قاعدة البيانات الحالي؛ لم يتم حفظ السند. احفظه كسند عادي ثم أضف تكلفة أمر الإنتاج من شاشة تكاليف الأمر.');
          return null;
        }
        if (row.img) {
          notify('إرفاق صورة بالسند غير مدعوم في قاعدة البيانات الحالية؛ لم يتم حفظ السند. احذف المرفق ثم أعد الحفظ.');
          return null;
        }
        const allocations = Object.entries(row.alloc || {})
          .map(([invoiceId, amount]) => ({
            invoice_id: serverIdOf(state.docs || [], invoiceId),
            amount: Number(amount) || 0,
          }))
          .filter((allocation) => allocation.amount > 0);
        if (allocations.some((allocation) => !allocation.invoice_id)) {
          notify('تعذر ربط أحد الفواتير المحددة بسجل محفوظ؛ لم يتم إرسال السند');
          return null;
        }
        if (!contactId || !cashAccounts.length) {
          notify('السند يحتاج طرفًا وحسابًا نقديًا محفوظين في قاعدة البيانات');
          return null;
        }
        return {
          kind,
          contact_id: contactId,
          date: day(row.date),
          accounts: cashAccounts.map((account) => ({
            bank_account_id: account.id,
            amount: account.amount,
          })),
          allocations,
          reference: [row.title, row.desc].filter(Boolean).join(' — '),
          idempotency_key: idempotencyKey,
        };
      };

      const work = created
        .filter((c) => c.key === 'vch')
        .map(({ row }) => {
          const key = 'payment-batch:' + String(row.id);
          const payload = makePayload(row, key);
          if (!payload) return null;
          row.batchKey = key;
          return {
            entity: row,
            request: () => json('/payments/batch', 'POST', payload),
          };
        });

      for (const { key, row } of updated.filter((c) => c.key === 'vch')) {
        if (row.manager_read_only) {
          notify('السندات المستوردة من Manager.io محفوظة ولا يمكن تعديلها');
          continue;
        }
        const paymentId = Number(row.cloudId) || 0;
        if (!paymentId) {
          notify('لا يمكن تعديل سند غير مرتبط بسجل محفوظ في قاعدة البيانات');
          continue;
        }
        const idempotencyKey = 'payment-edit:' + String(row.id) + ':' + crypto.randomUUID();
        const payload = makePayload(row, idempotencyKey);
        if (!payload) continue;
        work.push({
          entity: row,
          request: () => json('/payments/batch/' + paymentId, 'PATCH', payload),
        });
      }
      return work.filter(Boolean);
    },
  });

/**
 * Screen visibility is a company preference, unlike sidebar ordering which is
 * intentionally stored per user/device in preview-ui.js. Persist the hidden
 * screen ids through the existing company_settings API so they survive reloads
 * and are consistent between Main and Preview.
 */
function wrapScreenVisibilitySave() {
  for (const name of ['screensApply', 'screensShowAll', 'saveCust', 'saveSidebarAndScreens']) {
    const original = window[name];
    if (typeof original !== 'function' || original.__factoryWrapped) continue;
    const wrapped = function (...args) {
      const context = captureUiContext();
      return serializeUiMutation(async () => {
        const state = window.__factoryGetState?.() || {};
        const beforeHidden = Array.isArray(state.hide) ? [...state.hide] : [];
        const ui = beginWriteUiDeferral(context);
        let result, queueStarted = false, queueSucceeded = false;
        const restore = () => {
          state.hide = [...beforeHidden];
          if (typeof window.nav === 'function') window.nav();
          else if (typeof window.render === 'function') window.render();
        };
        const changed = () => JSON.stringify(beforeHidden) !== JSON.stringify(Array.isArray(state.hide) ? state.hide : []);
        try {
          result = await invokeWithUiContext(context, () => original.apply(this, args));
          if (changed()) {
            const hidden = [...new Set((state.hide || []).filter((id) => typeof id === 'string' && id.length <= 32))];
            queueStarted = true;
            await writeQueue.enqueue('saveScreenVisibility', [{
              entity: null,
              request: () => json('/settings', 'PATCH', { settings: { sidebar_hidden_screens: JSON.stringify(hidden) } }),
            }], runWork);
            queueSucceeded = true;
          }
          ui.commit();
          return result;
        } catch (error) {
          if (!queueSucceeded && (queueStarted ? writeQueue.needsReconciliation : changed())) restore();
          ui.discard();
          if (!queueStarted && !ui.notified) notify(error?.message || 'تعذر حفظ الشاشات الظاهرة.');
          return result;
        }
      });
    };
    wrapped.__factoryWrapped = true;
    window[name] = wrapped;
  }
}
  window.__factoryInventoryMutation = (path, method, payload = {}) => serializeUiMutation(async () => {
    const { data, error } = await json(path, method, payload);
    if (error) throw error;
    return data;
  });

  window.__factoryCreateItemGroup = async (payload) => {
    const data = await window.__factoryInventoryMutation('/inventory/groups', 'POST', payload);
    if (data === false) return false;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.id) throw new Error('لم يتم استلام المجموعة الجديدة من قاعدة البيانات');
    const state = window.__factoryGetState?.() || {};
    state.itemGroups = Array.isArray(state.itemGroups) ? state.itemGroups : [];
    if (!state.itemGroups.some((group) => Number(group.id) === Number(row.id))) state.itemGroups.push(row);
    return row;
  };

  window.__factoryUpdateItemGroup = async (payload) => {
    const id = Number(payload?.id);
    if (!id) throw new Error('معرّف المجموعة غير صحيح');
    const data = await window.__factoryInventoryMutation('/inventory/groups/' + id, 'PATCH', {
      name: String(payload?.name || '').trim(),
      parent_id: payload?.parent_id ? Number(payload.parent_id) : null,
    });
    if (data === false) return false;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.id) throw new Error('لم يتم تأكيد تعديل المجموعة من قاعدة البيانات');
    const state = window.__factoryGetState?.() || {};
    state.itemGroups = Array.isArray(state.itemGroups) ? state.itemGroups : [];
    const index = state.itemGroups.findIndex((group) => Number(group.id) === id);
    if (index >= 0) state.itemGroups[index] = row;
    else state.itemGroups.push(row);
    return row;
  };

  window.__factoryDeleteItemGroup = async (groupId) => {
    const id = Number(groupId);
    if (!id) throw new Error('معرّف المجموعة غير صحيح');
    const data = await window.__factoryInventoryMutation('/inventory/groups/' + id, 'DELETE', {});
    if (data === false) return false;
    const state = window.__factoryGetState?.() || {};
    state.itemGroups = (Array.isArray(state.itemGroups) ? state.itemGroups : [])
      .filter((group) => Number(group.id) !== id);
    return { id, deleted: true };
  };

  wrapBizSave();
  wrapProfitMarginSave();
  wrapScreenVisibilitySave();
  wrapDocumentDelete();
  wrapStatementsPeriod();
  window.__factoryPersistReportingPeriod=persistReportingPeriod;
  window.__factoryWriteBridgeReady = true;
}
