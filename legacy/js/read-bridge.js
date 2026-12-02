/**
 * Read bridge: this project's API -> the legacy screen state.
 *
 * The legacy screens read everything from one in-memory object (`S`) that
 * ``app.js`` owns, and ``app.js`` exposes three hooks for filling it:
 *
 *   window.__factoryGetState()          -> S
 *   window.__factoryReplaceArrays(patch) -> merge arrays into S and re-render
 *   window.__factoryPersistState(S)      -> persist (wired in persist.js)
 *
 * This module performs the read half: it calls our REST API, translates the
 * responses into the arrays the screens expect, and hands them to
 * ``__factoryReplaceArrays``. No diffing, no queue, no document store — the
 * relational database stays the single source of truth.
 *
 * Translation rules worth knowing:
 *   * Account ``k`` codes drive the legacy shortcuts (ak('inv'), ak('sales')...).
 *     We map them from the control account codes our backend already defines.
 *   * Balances come from our journal, grouped by account, so the trial balance
 *     the screens compute matches the backend exactly.
 *   * Ledger rows carry ``src``/``rid`` so the screens can link a row back to
 *     its document for drill-down.
 */
import { apiJson, loadBootstrap } from './supabase.js?v=28';

/** Account code -> legacy ``k`` tag, so ``ak('inv')`` finds the right account. */
const KIND_BY_CODE = {
  1010: 'cash',
  1020: 'cash',
  1100: 'ar',
  1200: 'inv',
  1210: 'waste',
  1220: 'wip',
  2100: 'ap',
  3100: 'cap',
  4100: 'sales',
  5100: 'cogs',
  'MGR5-E96D642908': 'sdisc',
  'MGR5-A895DB6D14': 'pdisc',
};

const DOC_TYPE_BY_KIND = { sales: 'sale', purchase: 'pur' };
const RETURN_TYPE_BY_KIND = { sales_return: 'sret', purchase_return: 'pret' };

const num = (v) => Number(v ?? 0);
const day = (v) => String(v ?? '').slice(0, 10);

/**
 * Legacy rows carry Arabic-Indic digits inside free-text names ("دولاب ٣ ضلفة").
 * The rest of the interface prints Latin digits, so normalise text at this
 * boundary rather than in every screen.
 */
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const txt = (v) =>
  String(v ?? '').replace(/[٠-٩۰-۹]/g, (ch) => {
    const ar = AR_DIGITS.indexOf(ch);
    return String(ar >= 0 ? ar : FA_DIGITS.indexOf(ch));
  });


/** Build ``S.accts`` from ``/accounts``. */
function mapAccounts(rows) {
  return rows.map((a) => ({
    id: a.id,
    code: a.code,
    name: txt(a.name_ar || a.name),
    name_en: a.name,
    t: { asset: 'A', liability: 'L', equity: 'Q', income: 'I', expense: 'X' }[a.type] || 'A',
    k: KIND_BY_CODE[String(a.code || '').trim()] || '',
    cash: Number(a.code) === 1010 || Number(a.code) === 1020 || String(a.code || '').startsWith('MGR5-CASH-') ? 1 : 0,
    cur: a.currency || 'EGP',
    parentId: a.parent_id ?? null,
    isGroup: !!a.is_group,
    active: a.is_active !== false,
  }));
}

/** Build ``S.wh`` from ``/inventory/warehouses``. */
function mapWarehouses(rows) {
  return rows.filter((w) => w.code !== 'DMG').map((w) => ({
    id: w.id,
    name: txt(w.name_ar || w.name),
    code: w.code,
    parentId: w.parent_id ?? null,
    isGroup: !!w.is_group,
    kind: w.kind || '',
    active: w.is_active !== false,
  }));
}

/** Build ``S.items`` from the item catalogue, with stock layered on top.

The catalogue is the source of truth for which items exist: an item with no
stock on hand still has to appear in the pickers, so it cannot be derived from
``/inventory/stock`` alone. */
function mapItems(rows, stock, units) {
  const unitName = new Map((units || []).map((u) => [u.id, u.name_ar || u.name]));
  const byItem = new Map();

  for (const row of rows || []) {
    byItem.set(row.id, {
      id: row.id,
      name: txt(row.name_ar || row.name),
      sku: row.code,
      groupId: row.item_group_id ?? null,
      unit: unitName.get(row.base_unit_id) || 'قطعة',
      wh: 0,
      buy: num(row.purchase_price),
      retail: num(row.sale_price),
      wholesale: Number(row.wholesale_price) || 0,
      img: txt(row.image_url),
      model: txt(row.description),
      st: {},
      val: 0,
      warehouses: {},
      variants: (row.variants || []).map((variant) => ({
        id: variant.id, code: variant.code, colour: variant.colour || '',
        size: variant.size || '', barcode: variant.barcode || '', is_active: variant.is_active !== false,
        v: [variant.colour, variant.size].filter(Boolean).join(' / ') || '-',
      })),
    });
  }

  for (const row of stock || []) {
    let item = byItem.get(row.item_id);
    if (!item) {
      item = {
        id: row.item_id,
        name: txt(row.item_name_ar || row.item_name),
        sku: row.item_code,
        unit: row.unit,
        wh: 0,
        buy: num(row.unit_cost),
        retail: 0,
        wholesale: 0,
        img: '',
        model: '',
        st: {},
        val: 0,
        warehouses: {},
      };
      byItem.set(row.item_id, item);
    }
    if (!item.wh) item.wh = row.warehouse_id;
    // The screens key stock by variant label ("colour / size"); a single
    // unvaried row uses "-", which is what the legacy seed used too.
    const label = [row.colour, row.size].filter(Boolean).join(' / ') || '-';
    item.st[label] = (item.st[label] || 0) + num(row.quantity);
    item.val += num(row.value);
    item.warehouses[row.warehouse_id] =
      (item.warehouses[row.warehouse_id] || 0) + num(row.quantity);
  }
  return [...byItem.values()];
}

/** Build ``S.codes`` from stock rows, one entry per item variant barcode. */
function mapCodes(stock) {
  const seen = new Set();
  const codes = [];
  for (const row of stock) {
    if (!row.variant_id || !row.variant_code) continue;
    const key = `${row.item_id}:${row.variant_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    codes.push({
      iid: row.item_id,
      vid: row.variant_id,
      code: row.variant_code,
      v: [row.colour, row.size].filter(Boolean).join(' / ') || '-',
    });
  }
  return codes;
}

/** Build ``S.partners`` from ``/contacts``. */
function mapPartners(rows) {
  return rows.map((c) => ({
    id: c.id,
    name: txt(c.name),
    phone: c.phone || '',
    c: c.kind === 'customer' || c.kind === 'both' ? 1 : 0,
    s: c.kind === 'supplier' || c.kind === 'both' ? 1 : 0,
    type: c.trade_type === 'w' ? 'w' : 'r',
    gov: c.governorate || '',
    city: c.city || '',
    adr: c.address || '',
    active: c.is_active !== false,
  }));
}

/** Build ``S.docs`` from ``/invoices``, flattening lines into the legacy shape. */
function mapInvoices(rows, items, codes, defaultCurrency = 'EGP') {
  const itemById = new Map(items.map((i) => [String(i.id), i]));
  const variantLabelByKey = new Map((codes || []).map((code) => [
    `${code.iid}:${code.vid}`,
    code.v,
  ]));
  return rows.map((inv) => {
    const isReturn = !!inv.return_of_id || ['sales_return', 'purchase_return'].includes(inv.kind);
    const legacyType = isReturn
      ? RETURN_TYPE_BY_KIND[inv.kind] || 'sret'
      : DOC_TYPE_BY_KIND[inv.kind] || 'sale';
    const importedLineDiscount = (inv.lines || []).reduce((sum, line) => sum + (num(line.quantity) * num(line.unit_price) * num(line.discount_rate) / 100), 0);
    return {
      id: inv.id,
      jeId: inv.journal_entry_id ?? null,
      no: inv.number,
      t: legacyType,
      cur: inv.currency || defaultCurrency,
      pid: inv.contact_id,
      warehouseId: inv.warehouse_id ?? (inv.lines || []).find((line) => line.warehouse_id)?.warehouse_id ?? 0,
      date: day(inv.issue_date),
      ts: inv.issue_date ? new Date(inv.issue_date).getTime() : Date.now(),
      due: day(inv.due_date),
      total: num(inv.total),
      sub: num(inv.subtotal),
      disc: inv.source_type === 'manager_import'
        ? Math.max(0, num(inv.discount_total) - importedLineDiscount)
        : num(inv.discount_total),
      tax: num(inv.tax_total),
      paid: num(inv.amount_paid),
      note: inv.notes || '',
      st: inv.status,
      manager_read_only: inv.source_type === 'manager_import' || String(inv.notes || '').startsWith('مستورد من Manager.io'),
      manager_editable: (inv.source_type === 'manager_import' || String(inv.notes || '').startsWith('مستورد من Manager.io')) && inv.kind === 'sales' && ['issued','partially_paid','paid'].includes(inv.status),
      originalId: inv.return_of_id ?? 0,
      lines: (inv.lines || []).map((l) => {
        const item = l.item_id ? itemById.get(String(l.item_id)) : null;
        const variantLabel = variantLabelByKey.get(`${l.item_id}:${l.variant_id}`);
        return {
          cloudLineId: l.id,
          iid: l.item_id ?? 0,
          name: txt(item?.name || l.description || ''),
          v: variantLabel || '-',
          variantId: l.variant_id ?? null,
          sourceLineId: l.source_line_id ?? null,
          wh: l.warehouse_id ?? inv.warehouse_id ?? 0,
          warehouseId: l.warehouse_id ?? inv.warehouse_id ?? 0,
          qty: num(l.quantity),
          price: num(l.unit_price),
          disc: num(l.discount_rate),
          tax: num(l.tax_rate),
        };
      }),
    };
  });
}

/** Keep every currency used by the company available to invoice/account filters. */
function collectCurrencies(base, accounts, invoices) {
  const values = [
    ...(Array.isArray(base) ? base : []),
    ...(accounts || []).map((row) => row.cur),
    ...(invoices || []).map((row) => row.cur),
  ];
  return [...new Set(values.map((value) => String(value || '').trim().toUpperCase()).filter(Boolean))];
}

/** Build ``S.vch`` from ``/payments``. */
function mapPayments(rows) {
  const groups = new Map();
  for (const p of (rows || []).filter((row) => !row.reversed_at)) {
    const key = p.batch_key ? 'batch:' + p.batch_key : 'payment:' + p.id;
    let voucher = groups.get(key);
    if (!voucher) {
      voucher = {
        id: p.id,
        cloudId: String(p.id),
        batchKey: p.batch_key || '',
        manager_read_only: String(p.batch_key || '').startsWith('manager-import:'),
        no: p.reference || p.number,
        dir: p.kind === 'receive' ? 'in' : 'out',
        title: p.kind === 'receive' ? 'سند قبض' : 'سند دفع',
        pid: p.contact_id,
        date: day(p.date),
        ts: p.date ? new Date(p.date).getTime() : Date.now(),
        total: 0,
        who: '',
        desc: p.reference || '',
        // The voucher's real line details live in the journal entry it posted.
        // Without this link the detail screen and the printed voucher have no
        // rows to show, because ledger rows are tagged with the entry, not the
        // payment.
        jeId: p.journal_entry_id ?? null,
        ac: [],
        ln: [],
        alloc: {},
      };
      groups.set(key, voucher);
    }
    voucher.total += num(p.amount);
    if (p.bank_account_id) voucher.ac.push({ a: p.bank_account_id, m: num(p.amount) });
    for (const allocation of (p.allocations || []).filter((row) => !row.reversed_at)) {
      const invoiceKey = String(allocation.invoice_id);
      voucher.alloc[invoiceKey] = num(voucher.alloc[invoiceKey]) + num(allocation.amount);
    }
  }
  return Array.from(groups.values());
}

/** Build ``S.je`` and ``S.L`` from ``/journal``. */
function mapJournal(rows) {
  const je = [];
  const L = [];
  for (const entry of rows) {
    const ref = entry.reference || entry.id;
    // The legacy editor identifies user-entered journal lines as "je".
    // Preserve the original DB source separately so source-generated journals
    // remain protected and reversal state can be detected after hydration.
    const legacySource = ['manual','reversal'].includes(entry.source_type) ? 'je' : (entry.source_type || 'je');
    je.push({
      id: entry.id,
      cloudId: String(entry.id),
      no: ref,
      date: day(entry.entry_date),
      ts: entry.entry_date ? new Date(entry.entry_date).getTime() : Date.now(),
      desc: entry.memo || '',
      src: legacySource,
      source_type: entry.source_type || '',
      is_cash_only: entry.is_cash_only === true,
      sourceId: entry.source_id ?? 0,
      reversed_by_entry_id: entry.reversed_by_entry_id ?? null,
      reverses_entry_id: entry.reverses_entry_id ?? null,
      manager_read_only: entry.source_type === 'manager_import',
    });
    for (const line of entry.lines || []) {
      L.push({
        d: day(entry.entry_date),
        ts: entry.entry_date ? new Date(entry.entry_date).getTime() : Date.now(),
        ref,
        desc: line.description || entry.memo || '',
        a: line.account_id,
        dr: num(line.debit),
        cr: num(line.credit),
        pid: line.contact_id ?? 0,
        lineId: line.id,
        src: legacySource,
        rid: entry.id,
      });
    }
  }
  return { je, L };
}

/** Build ``S.mv`` from ``/inventory/movements``. */
function mapDamageEvents(rows) {
  return (rows || []).filter((event) => !event.reversed_at).map((event) => ({
    id: event.id,
    cloudId: String(event.id),
    ts: event.movement_date ? new Date(event.movement_date).getTime() : Date.now(),
    ref: 'DMG-' + event.id,
    c: num(event.total_cost),
    desc: event.reason || '',
    po: 0,
  }));
}

function mapMovements(rows) {
  return rows.map((m) => {
    const variant = m.variant && typeof m.variant === 'object' ? m.variant : {};
    const variantLabel = [variant.colour, variant.size].filter(Boolean).join(' / ') || '-';
    return {
      id: m.id,
      cloudId: String(m.id),
      sourceType: m.source_type || '',
      sourceId: m.source_id ?? null,
      d: day(m.movement_date),
      ts: m.movement_date ? new Date(m.movement_date).getTime() : Date.now(),
      iid: m.item_id,
      wh: m.warehouse_id,
      v: variantLabel,
      variantId: m.variant_id ?? null,
      q: num(m.quantity),
      val: num(m.total_cost),
      unitCost: num(m.unit_cost),
      ref: m.reference || '',
      notes: m.notes || '',
      reversesMovementId: m.reverses_movement_id ?? null,
      reversedByMovementId: m.reversed_by_movement_id ?? null,
      pid: 0,
      kind: m.kind,
      manager_read_only: m.source_type === 'manager_import',
    };
  });
}

/** Build ``S.po`` from ``/production/work-orders``. */
function mapWorkOrders(rows) {
  const STATUS = { draft: 0, in_progress: 1, completed: 2, cancelled: 0 };
  return rows.filter((o) => o.status !== 'cancelled').map((o) => ({
    id: o.id,
    cloudId: String(o.id),
    no: o.number,
    manager_read_only: String(o.number || '').startsWith('MGR-WO-') || String(o.notes || '').startsWith('مستورد من Manager.io'),
    date: day(o.start_date),
    ts: o.start_date ? new Date(o.start_date).getTime() : Date.now(),
    due: day(o.due_date),
    st: STATUS[o.status] ?? 0,
    iid: o.item_id,
    iname: '',
    wh: o.warehouse_id,
    desc: o.notes || '',
    matCost: num(o.material_cost),
    wc: 0,
    x: (o.costs || []).map((cost) => ({
      a: cost.account_id,
      amt: num(cost.amount),
      note: cost.notes || '',
    })),
    mats: (o.materials || []).map((m) => ({
      iid: m.item_id,
      qty: num(m.quantity),
      wh: m.warehouse_id || o.warehouse_id,
      variantId: m.variant_id ?? null,
      cost: num(m.cost_amount),
    })),
    subs: (o.outputs || []).map((output) => ({
      v: [output.variant?.colour, output.variant?.size].filter(Boolean).join(' / ') || '-',
      variantId: output.variant_id,
      qty: num(output.planned_quantity),
    })),
    rec: (o.outputs || []).map((output) => ({
      v: [output.variant?.colour, output.variant?.size].filter(Boolean).join(' / ') || '-',
      variantId: output.variant_id,
      qty: num(output.produced_quantity),
    })),
  }));
}

/** Build ``S.emp`` from ``/team``. */
function mapTeam(rows) {
  return rows.map((employee) => ({
    id: employee.id,
    name: txt(employee.full_name || employee.email),
    p1: employee.phone1 || '',
    p2: employee.phone2 || '',
    gov: employee.governorate || '',
    city: employee.city || '',
    adr: employee.address || '',
    img: employee.id_image_url || '',
    idImagePath: employee.id_image_path || '',
    perm: Array.isArray(employee.permissions?.selected) ? employee.permissions.selected : [],
    screenAccess: employee.permissions?.screen_access && typeof employee.permissions.screen_access === 'object'
      ? employee.permissions.screen_access : null,
    authUserId: employee.auth_user_id || null,
    username: employee.username || '',
    role: employee.role,
  }));
}

/** Settings -> the meta block the screens read (period, pricing, branding). */
function mapSettings(settings) {
  const logo = typeof settings.logo === 'string' ? settings.logo : '';
  return {
    name: txt(settings.company_name || 'MS-Factory'),
    logo: /^data:image\/(?:png|jpeg|webp);base64,/i.test(logo) ? logo : '',
    curs: [settings.currency || 'EGP'],
    pct: {
      w: settings.profit_margin_wholesale == null ? 20 : num(settings.profit_margin_wholesale),
      r: settings.profit_margin_retail == null ? 40 : num(settings.profit_margin_retail),
    },
    hide: (() => {
      const value = settings.sidebar_hidden_screens;
      if (Array.isArray(value)) return [...new Set(value.filter((id) => typeof id === 'string' && id.length <= 32))];
      if (typeof value !== 'string' || !value.trim()) return [];
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed)
          ? [...new Set(parsed.filter((id) => typeof id === 'string' && id.length <= 32))]
          : [];
      } catch (_) {
        return [];
      }
    })(),
    biz: {
      tax_no: txt(settings.tax_number || ''),
      phone: txt(settings.phone || ''),
      address: txt(settings.address || ''),
    },
    // The financial-statements screen owns the company's default reporting
    // period, the master date for the whole app. Other screens may use
    // temporary filters without mutating it, so it is kept in ``rep`` while
    // ``per`` is the working window those filters move.
    // First-run default is 2025-01-01 through the user's local current date.
    rep: {
      from: Object.prototype.hasOwnProperty.call(settings, 'report_period_from')
        ? String(settings.report_period_from ?? '').slice(0, 10)
        : '2025-01-01',
      to: Object.prototype.hasOwnProperty.call(settings, 'report_period_to')
        ? String(settings.report_period_to ?? '').slice(0, 10)
        : (() => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); })(),
    },
    per: {
      from: Object.prototype.hasOwnProperty.call(settings, 'report_period_from')
        ? String(settings.report_period_from ?? '').slice(0, 10)
        : '2025-01-01',
      to: Object.prototype.hasOwnProperty.call(settings, 'report_period_to')
        ? String(settings.report_period_to ?? '').slice(0, 10)
        : (() => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); })(),
    },
  };
}

/**
 * Fetch every collection the screens need.
 *
 * ``/bootstrap`` returns them all in one authenticated call, which matters
 * because the database is remote: each separate request paid for its own auth
 * round trip, and thirteen of them dominated startup. The per-collection
 * fallback stays for older deployments whose API predates the endpoint.
 */
async function fetchAll({ fresh = false } = {}) {
  const { data, error } = await loadBootstrap({ fresh });
  // This deployment is Supabase-only. Never hide a failed relational bootstrap
  // by falling back to retired FastAPI-style GET routes such as /accounts.
  if (error) throw error;
  if (!data || !Array.isArray(data.accounts)) {
    throw new Error('استجابة تحميل بيانات الشركة من Supabase غير مكتملة.');
  }
  return {
    accounts: data.accounts,
    contacts: data.contacts || [],
    invoices: data.invoices || [],
    payments: data.payments || [],
    journal: data.journal || [],
    items: data.items || [],
    units: data.units || [],
    groups: data.item_groups || [],
    stock: data.stock || [],
    movements: data.movements || [],
    damageEvents: data.damage_events || [],
    warehouses: data.warehouses || [],
    workOrders: data.work_orders || [],
    team: data.team || [],
    settings: data.settings ? { settings: data.settings } : { settings: {} },
  };
}

/**
 * Load everything and push it into the legacy state.
 *
 * ``fresh`` forces a new ``/bootstrap`` read; every caller that runs *after* a
 * write must pass it, or the cached startup payload would overwrite the change
 * the write just made.
 */
export async function hydrateLegacyState({ fresh = false } = {}) {
  const mappingStartedAt = performance.now();
  const data = await fetchAll({ fresh });
  const dataReceivedAt = performance.now();

  const accts = mapAccounts(data.accounts || []);
  const wh = mapWarehouses(data.warehouses || []);
  const items = mapItems(data.items || [], data.stock || [], data.units || []);
  const codes = mapCodes(data.stock || []);
  const partners = mapPartners(data.contacts || []);
  const docs = mapInvoices(data.invoices || [], items, codes, data.settings?.settings?.currency || 'EGP');
  const vch = mapPayments(data.payments || []);
  const { je, L } = mapJournal(data.journal || []);
  const mv = mapMovements(data.movements || []);
  const po = mapWorkOrders(data.workOrders || []);
  const emp = mapTeam(data.team || []);
  const meta = mapSettings(data.settings?.settings || {});
  meta.curs = collectCurrencies(meta.curs, accts, docs);

  window.__factoryReplaceArrays?.({
    accts, wh, items, partners, docs, vch, je, L, mv, po, emp, codes,
    wo: mapDamageEvents(data.damageEvents || []),
    units: data.units || [], itemGroups: data.groups || [],
    __meta: meta,
  });

  window.__factoryMappingElapsedMs = Math.round(performance.now() - dataReceivedAt);
  console.info('[MSFactory startup] legacy data mapping complete', {
    mappingMs: window.__factoryMappingElapsedMs,
    receivedAfterMs: Math.round(dataReceivedAt - mappingStartedAt),
  });
  return { accts, wh, items, partners, docs, vch, je, L, mv, po, emp, codes, units:data.units||[], itemGroups:data.groups||[] };
}
