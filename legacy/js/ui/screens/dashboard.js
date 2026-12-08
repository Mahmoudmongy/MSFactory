/* MS Factory — dashboard.
 * A dedicated, read-only screen. Every figure is derived from live state
 * (S.docs, S.accts, S.L, S.items, S.mv, S.po); nothing is stored or written back.
 */
(function () {
  'use strict';

  const L = (ar, en) => (typeof LANGEN !== 'undefined' && LANGEN ? en : ar);
  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const qf = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
  const mf = (v) =>
    Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const short = (v) => {
    const n = Math.abs(Number(v) || 0);
    if (n >= 1e6) return (Number(v) / 1e6).toFixed(1) + L(' م', 'M');
    if (n >= 1e3) return (Number(v) / 1e3).toFixed(1) + L(' ألف', 'k');
    return nf(v);
  };
  const monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsShortAr = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
  const monthName = (i) => (typeof LANGEN !== 'undefined' && LANGEN ? monthsEn[i] : monthsAr[i]);
  const monthShortName = (i) => (typeof LANGEN !== 'undefined' && LANGEN ? monthsEn[i] : monthsShortAr[i]);
  const DASH_PREF_KEY = 'ms-factory-dashboard-v1';
  const readDashPrefs = () => {
    try {
      const current = localStorage.getItem(DASH_PREF_KEY);
      if (current) return JSON.parse(current) || {};
      // One-time migration from the retired preview UI preference key.
      const old = JSON.parse(localStorage.getItem('ms-factory-preview-ui-v1') || '{}');
      const migrated = {
        hideNumbers: !!old.hideNumbers,
        dashOrder: Array.isArray(old.dashOrder) ? old.dashOrder : [],
        dashLayout: old.dashLayout && typeof old.dashLayout === 'object' ? old.dashLayout : {},
      };
      if (migrated.hideNumbers || migrated.dashOrder.length || Object.keys(migrated.dashLayout).length) {
        localStorage.setItem(DASH_PREF_KEY, JSON.stringify(migrated));
      }
      return migrated;
    } catch (_) { return {}; }
  };
  const writeDashPrefs = (prefs) => {
    try { localStorage.setItem(DASH_PREF_KEY, JSON.stringify(prefs)); } catch (_) {}
  };


  const hideNumbers = () => {
    try {
      return !!readDashPrefs().hideNumbers;
    } catch (_) {
      return false;
    }
  };

  const today = () => {
    if (typeof td === 'function') return td();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const dayFmt = (v) => (typeof dfm === 'function' ? dfm(v) : v);
  // Always start collapsed; a saved "open" used to reopen the panel on load.
  let DASH_PERIOD_OPEN = false;
  let DASH_PERIOD_RANGE = null;
  /* The dashboard defaults to the financial statements' master accounting period.
     Its local range is only a temporary override; clearing it restores that master. */
  const activePeriod = () => DASH_PERIOD_RANGE || (typeof window.factoryReportingPeriod === 'function'
    ? window.factoryReportingPeriod()
    : ((typeof S !== 'undefined' && S && (S.rep || S.per)) || {}));
  window.factoryResetDashboardPeriod = function () {
    DASH_PERIOD_RANGE = null;
    DASH_PERIOD_OPEN = false;
    if (typeof window.factoryResetPeriodCycle === "function") window.factoryResetPeriodCycle("dashboard");
  };
  const periodEnd = () => activePeriod().to || today();
  const periodStart = () => activePeriod().from || '';

  /* Column size follows the length of the selected period. Month-only buckets
     drew a single column for "today", "this week" and "this month", so changing
     the date looked like it had no effect on the chart. */
  const bucketPlan = (days) => (days <= 31 ? 'day' : days <= 90 ? 'week' : 'month');
  const pad2 = (n) => String(n).padStart(2, '0');

  function periodBuckets(count) {
    const endValue=periodEnd(),fromValue=periodStart();
    const end=new Date(endValue+"T12:00:00");
    // With no lower date bound the dashboard totals are all-time, so the chart
    // must not silently show only six months. Start at the oldest dated record
    // already loaded; use the six-month fallback only for an empty data set.
    const knownDates=[
      ...postedDocs().map(row=>row.date),
      ...movements().map(row=>row.d),
      ...ledger().map(row=>row.d),
      ...workOrders().map(row=>row.date)
    ].filter(value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))).sort();
    const fallbackStart=knownDates[0]||isoDay(new Date(end.getFullYear(),end.getMonth()-Math.max(0,(Number(count)||6)-1),1));
    const start=new Date((fromValue||fallbackStart)+"T12:00:00");
    if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||start>end)return [];
    const days=Math.floor((end-start)/86400000)+1;
    const plan=bucketPlan(days);
    const out=[];
    if(plan==='month'){
      const cursor=new Date(start.getFullYear(),start.getMonth(),1);
      while(cursor<=end){
        const first=new Date(cursor.getFullYear(),cursor.getMonth(),1);
        const last=new Date(cursor.getFullYear(),cursor.getMonth()+1,0);
        const key=`${first.getFullYear()}-${pad2(first.getMonth()+1)}`;
        const bucketFrom=fromValue&&fromValue>isoDay(first)?new Date(fromValue+"T12:00:00"):first;
        const lastDay=isoDay(last),bucketTo=endValue<lastDay?end:new Date(lastDay+"T12:00:00");
        const name=monthName(first.getMonth());
        const label=monthShortName(first.getMonth())+'-'+String(first.getFullYear()).slice(-2);
        out.push({key,label,year:first.getFullYear(),tip:name+' '+first.getFullYear(),
          from:isoDay(bucketFrom),to:isoDay(bucketTo)});
        cursor.setMonth(cursor.getMonth()+1);
      }
      return out;
    }
    const step=plan==='week'?7:1;
    const cursor=new Date(start);
    while(cursor<=end){
      const first=new Date(cursor),last=new Date(cursor);
      last.setDate(last.getDate()+step-1);
      if(last>end)last.setTime(end.getTime());
      const name=monthName(first.getMonth());
      out.push({
        key:isoDay(first),
        label:plan==='week'?`${first.getDate()}/${pad2(first.getMonth()+1)}`:String(first.getDate()),
        year:first.getFullYear(),
        tip:plan==='week'?`${first.getDate()}/${pad2(first.getMonth()+1)} ${first.getFullYear()}`:`${first.getDate()} ${name} ${first.getFullYear()}`,
        from:isoDay(first),to:isoDay(last)});
      cursor.setDate(cursor.getDate()+step);
    }
    return out;
  }

  const docs = () => (typeof S !== 'undefined' && S.docs) || [];
  const accts = () => (typeof S !== 'undefined' && S.accts) || [];
  const ledger = () => (typeof S !== 'undefined' && S.L) || [];
  const movements = () => (typeof S !== 'undefined' && S.mv) || [];
  const workOrders = () => (typeof S !== 'undefined' && S.po) || [];
  const warehouses = () => (typeof S !== 'undefined' && S.wh) || [];
  const items = () => (typeof S !== 'undefined' && S.items) || [];
  const partners = () => (typeof S !== 'undefined' && S.partners) || [];

  /** Only issued, non-void invoices represent posted business activity. */
  function isPostedDocument(d) {
    return ['issued', 'partially_paid', 'paid'].includes(String(d?.st || '').toLowerCase());
  }
  const postedDocs = () => docs().filter(isPostedDocument);

  /** Sum of a document type's totals inside a date window. */
  function docTotal(type, from, to) {
    return postedDocs()
      .filter((d) => d.t === type && (!from || d.date >= from) && (!to || d.date <= to))
      .reduce((sum, d) => sum + (Number(d.total) || 0), 0);
  }

  function childrenOf(id) {
    return accts().filter((a) => String(a.parentId || '') === String(id));
  }

  /** Balance of an account plus every descendant, within a date window. */
  function subtree(id, from, to, seen) {
    seen = seen || new Set();
    const key = String(id);
    if (seen.has(key)) return 0;
    seen.add(key);
    const own = ledger()
      .filter((l) => String(l.a) === key && (!from || l.d >= from) && (!to || l.d <= to))
      .reduce((s, l) => s + (Number(l.dr) || 0) - (Number(l.cr) || 0), 0);
    const acct = accts().find((a) => String(a.id) === key);
    const sign = acct && 'AX'.includes(acct.t) ? 1 : -1;
    const kids = childrenOf(id).reduce((s, k) => s + subtree(k.id, from, to, seen), 0);
    return own * sign + kids;
  }

  function hasCashAncestor(a) {
    let parent = a.parentId;
    const seen = new Set();
    while (parent) {
      const node = accts().find((x) => String(x.id) === String(parent));
      if (!node || seen.has(String(node.id))) return false;
      if (node.cash) return true;
      seen.add(String(node.id));
      parent = node.parentId;
    }
    return false;
  }

  function cashAt(to) {
    if (typeof window.factoryCashBalanceAt === 'function') return window.factoryCashBalanceAt(to);
    return accts()
      .filter((a) => a.cash && !hasCashAncestor(a))
      .reduce((s, a) => s + subtree(a.id, '', to), 0);
  }

  /* ---------- warehouse classes ---------- */

  const WH_CLASSES = [
    { key: 'finished', label: () => L('منتجات نهائية', 'Finished goods'), re: /منتج|نهائي|تام|finished|final|product/i },
    { key: 'raw', label: () => L('مواد خام', 'Raw materials'), re: /خام|raw|material/i },
    { key: 'supplies', label: () => L('مستلزمات', 'Supplies'), re: /مستلزم|مهمات|suppl|consum/i },
  ];

  /** Classify a warehouse: the stored kind wins, names are only a fallback. */
  function warehouseClass(id) {
    const byId = new Map(warehouses().map((w) => [String(w.id), w]));
    let node = byId.get(String(id));
    const seen = new Set();
    while (node && !seen.has(String(node.id))) {
      seen.add(String(node.id));
      if (WH_CLASSES.some((c) => c.key === node.kind)) return node.kind;
      const name = String(node.name || '');
      for (const cls of WH_CLASSES) if (cls.re.test(name)) return cls.key;
      node = byId.get(String(node.parentId ?? ''));
    }
    return 'other';
  }

  function warehouseLabel(id) {
    // Prefer the full path (parent / child) so two warehouses with the same
    // leaf name stay distinguishable in the alert details.
    if (typeof whPath === 'function') {
      try {
        const path = whPath(id);
        if (path) return path;
      } catch (_) {
        /* fall through to the raw name */
      }
    }
    const w = warehouses().find((x) => String(x.id) === String(id));
    return w ? w.name : '';
  }

  /* ---------- chart primitives ---------- */

  function legend(series) {
    return (
      '<div class="dash-legend">' +
      series
        .map((s) => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`)
        .join('') +
      '</div>'
    );
  }

  /** Grouped columns, chronological left to right.
      Every bar is a real button so a tap on a phone opens the movements behind
      it; a bare <rect> is invisible to touch users, who have no hover. */
  function columnsChart(buckets, series, ariaLabel) {
    const W = 340, H = 168, padL = 6, padR = 6, padT = 12, padB = 26;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const values = series.flatMap((s) => s.values);
    const max = Math.max(1, ...values.map((v) => Math.abs(v)));
    const gw = innerW / Math.max(1, buckets.length);
    const barW = Math.min(14, Math.max(4, (gw - 8) / series.length));
    const showValues = !hideNumbers();

    let grid = '';
    for (let i = 1; i <= 3; i++) {
      const y = padT + innerH - (innerH * i) / 3;
      grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="dash-grid"/>`;
    }

    const ticksToShow = new Set(tickIndices(buckets.length));
    let bars = '';
    buckets.forEach((b, bi) => {
      const groupX = padL + bi * gw + gw / 2;
      series.forEach((s, si) => {
        const v = Math.abs(Number(s.values[bi]) || 0);
        const h = (v / max) * innerH;
        const x = groupX - (barW * series.length) / 2 + si * barW;
        const y = padT + innerH - h;
        const tip = `${b.tip || `${b.label} ${b.year}`} · ${s.label}: ${mf(s.values[bi])}`;
        // A zero bar still needs a hit area, otherwise the month is unreachable
        // on the exact column the user is asking about.
        const hitH = Math.max(h, 6);
        bars +=
          `<g class="dash-bar" role="button" tabindex="0" data-dash-bucket="${esc(b.from)}" data-dash-to="${esc(b.to)}"` +
          ` data-dash-series="${esc(s.key || s.label)}" data-dash-label="${esc(b.tip || `${b.label} ${b.year}`)}">` +
          `<title>${esc(tip)}</title>` +
          `<rect x="${(x - 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="${(barW + 3).toFixed(1)}" height="${(hitH + 6).toFixed(1)}" fill="transparent"/>` +
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 1.5).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="2" fill="${s.color}"/>` +
          `</g>`;
        if (showValues && v > 0 && si === 0) {
          // Anchor the number on the column it belongs to: middle of the first
          // bar of the group, not the middle of the whole group, so a grouped
          // chart does not leave the value floating over the gap.
          bars += `<text x="${(x + (barW - 1.5) / 2).toFixed(1)}" y="${(y - 3).toFixed(1)}" class="dash-val" text-anchor="middle">${esc(short(v))}</text>`;
        }
      });
      if (ticksToShow.has(bi)) {
        bars += `<text x="${tickX(groupX, W).toFixed(1)}" y="${H - 8}" class="dash-tick" direction="ltr" text-anchor="middle">${esc(b.label)}</text>`;
      }
    });

    return (
      `<svg class="dash-svg dash-svg-bars" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(ariaLabel)}">` +
      grid +
      `<line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" class="dash-axis"/>` +
      bars +
      '</svg>'
    );
  }

  /** Single series area line. */
  function areaChart(buckets, values, ariaLabel, color) {
    const W = 340, H = 150, padL = 8, padR = 8, padT = 14, padB = 26;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const nums = values.map((v) => Number(v) || 0);
    const max = Math.max(1, ...nums);
    const min = Math.min(0, ...nums);
    const span = max - min || 1;
    const stepX = buckets.length > 1 ? innerW / (buckets.length - 1) : 0;
    const point = (v, i) => [
      padL + i * stepX,
      padT + innerH - ((Number(v) || 0) - min) / span * innerH,
    ];

    const pts = nums.map((v, i) => point(v, i));
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${(padT + innerH).toFixed(1)} L${pts[0][0].toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

    let grid = '';
    for (let i = 0; i <= 2; i++) {
      const y = padT + (innerH * i) / 2;
      grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="dash-grid"/>`;
    }

    const dots = pts
      .map(
        ([x, y], i) =>
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === pts.length - 1 ? 3.6 : 2.2}" fill="${color}"><title>${esc(buckets[i].label)} ${buckets[i].year}: ${esc(mf(nums[i]))}</title></circle>`,
      )
      .join('');
    const ticks = tickIndices(buckets.length)
      .map((i) => {
        const [x] = point(nums[i], i);
        return `<text x="${tickX(x, W).toFixed(1)}" y="${H - 8}" class="dash-tick" direction="ltr" text-anchor="middle">${esc(buckets[i].label)}</text>`;
      })
      .join('');

    return (
      `<svg class="dash-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">` +
      grid +
      `<path d="${area}" fill="${color}" opacity=".14"/>` +
      `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>` +
      dots +
      ticks +
      '</svg>'
    );
  }

  /* Tick labels are always centred, then clamped inward. text-anchor="start"
     and "end" are direction-aware in SVG, so on this RTL page "start" put the
     first month's label past the left edge and "end" put the last one past the
     right edge. Clamping the x coordinate instead works in both directions. */
  const TICK_INSET = 22;
  const tickX = (x, width) => Math.min(Math.max(x, TICK_INSET), width - TICK_INSET);

  function tickIndices(count) {
    const MAX = 6;
    if (count <= MAX) return Array.from({ length: count }, (_, i) => i);
    const step = Math.ceil(count / MAX);
    const out = [];
    for (let i = 0; i < count; i += step) out.push(i);
    const last = count - 1;
    if (out[out.length - 1] !== last) {
      // Dropping the second-to-last keeps the final two labels from colliding.
      if (out.length > 1 && last - out[out.length - 1] < step) out.pop();
      out.push(last);
    }
    return out;
  }

  /** Multi-series trend lines. A trend over time reads better as lines than
      grouped columns, which collide once three series share six months. */
  function linesChart(buckets, series, ariaLabel) {
    const W = 340, H = 168, padL = 8, padR = 8, padT = 16, padB = 26;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const all = series.flatMap((s) => s.values.map((v) => Number(v) || 0));
    const max = Math.max(1, ...all);
    const stepX = buckets.length > 1 ? innerW / (buckets.length - 1) : 0;
    const xAt = (i) => padL + i * stepX;
    const yAt = (v) => padT + innerH - ((Number(v) || 0) / max) * innerH;

    let grid = '';
    for (let i = 0; i <= 3; i++) {
      const y = padT + (innerH * i) / 3;
      grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="dash-grid"/>`;
    }

    let paths = '';
    series.forEach((s) => {
      const pts = s.values.map((v, i) => [xAt(i), yAt(v)]);
      const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      const last = pts[pts.length - 1];
      paths +=
        `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>` +
        pts
          .map(
            ([x, y], i) =>
              `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === pts.length - 1 ? 3.4 : 2.1}" fill="${s.color}"><title>${esc(buckets[i].label)} ${buckets[i].year} · ${esc(s.label)}: ${esc(mf(s.values[i]))}</title></circle>`,
          )
          .join('');
      if (last) paths += '';
    });

    const ticks = tickIndices(buckets.length)
      .map((i) => `<text x="${tickX(xAt(i), W).toFixed(1)}" y="${H - 8}" class="dash-tick" direction="ltr" text-anchor="middle">${esc(buckets[i].label)}</text>`)
      .join('');

    return (
      `<svg class="dash-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">` +
      grid +
      paths +
      ticks +
      '</svg>'
    );
  }

  /** Donut for parts of one whole. Percentages are printed inside the ring so
      the split is readable without hovering. */
  function donutChart(rows, total, ariaLabel, centerLabel, format) {
    const fmt = format || mf;
    const list = rows.filter((r) => Math.abs(Number(r.value) || 0) > 0.005);
    if (!list.length) return `<p class="dash-empty">${esc(L('لا توجد بيانات في الفترة المحددة', 'No data for the selected period'))}</p>`;
    const sum = list.reduce((a, r) => a + Math.abs(Number(r.value) || 0), 0) || 1;
    // The ring band must be wide enough to hold a horizontal label: a 10px
    // percentage needs ~32 units between r0 and R once its corners are counted.
    // The old 24-unit band could not, so the number spilled past the outer edge.
    const SIZE = 168, cx = SIZE / 2, cy = SIZE / 2, R = 74, r0 = 42;
    // Kept in sync with .dash-donut-pct in css/screens/dashboard.css.
    const PCT_FONT = 10;
    const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
    const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    let acc = -Math.PI / 2;
    let arcs = '';
    list.forEach((row, i) => {
      const frac = Math.abs(Number(row.value) || 0) / sum;
      const a0 = acc, a1 = acc + frac * Math.PI * 2;
      acc = a1;
      const large = frac > 0.5 ? 1 : 0;
      const [x0, y0] = pt(R, a0), [x1, y1] = pt(R, a1);
      const [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
      const color = palette[i % palette.length];
      const pct = Math.round(frac * 100);
      arcs +=
        `<path d="M${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} ` +
        `L${x2.toFixed(2)},${y2.toFixed(2)} A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)} Z" ` +
        `fill="${color}"><title>${esc(row.label)}: ${esc(fmt(row.value))} (${pct}%)</title></path>`;
      if (pct >= 8) {
        const mid = (a0 + a1) / 2;
        const label = `${pct}%`;
        // Text is drawn horizontally on a curved band, so its bounding-box
        // corners — not its centre — decide whether it escapes the donut.
        // Seat it as far out as the corners allow while keeping the centre
        // inside the band, and skip it when the arc is too short to hold it.
        const halfW = (label.length * PCT_FONT * 0.85) / 2;
        const halfDiag = Math.hypot(halfW, PCT_FONT * 0.6);
        const midR = Math.min((R + r0) / 2 + 4, R - 1.5 - halfDiag);
        const arcLen = midR * (a1 - a0);
        if (midR >= r0 && arcLen >= halfW * 2 + 4) {
          const [tx, ty] = pt(midR, mid);
          arcs += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="dash-donut-pct" text-anchor="middle" dominant-baseline="central">${label}</text>`;
        }
      }
    });
    const legendRows =
      '<ul class="dash-donut-legend">' +
      list
        .map((row, i) => {
          const pct = Math.round((Math.abs(Number(row.value) || 0) / sum) * 100);
          const color = palette[i % palette.length];
          return (
            `<li><i style="background:${color}"></i>` +
            `<span class="dash-donut-name">${esc(row.label)}</span>` +
            `<b dir="ltr">${esc(hideNumbers() ? '—' : fmt(row.value))} <small>${pct}%</small></b></li>`
          );
        })
        .join('') +
      '</ul>';
    return (
      '<div class="dash-donut">' +
      `<svg class="dash-donut-svg" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${esc(ariaLabel)}">` +
      arcs +
      // The total and its caption were close enough to overlap once the value
      // was wide (e.g. "2.3 ألف"); they are spaced a full line apart now.
      `<text x="${cx}" y="${cy - 9}" class="dash-donut-center" text-anchor="middle" dominant-baseline="central">${esc(hideNumbers() ? '—' : short(total || sum))}</text>` +
      `<text x="${cx}" y="${cy + 13}" class="dash-donut-sub" text-anchor="middle" dominant-baseline="central">${esc(centerLabel || '')}</text>` +
      '</svg>' +
      legendRows +
      '</div>'
    );
  }

  /** Single-series columns for ordered age bands. Each bar carries its own
      colour so overdue severity is visible before reading any number. */
  function agingChart(rows, total, ariaLabel) {
    const W = 340, H = 158, padL = 6, padR = 6, padT = 20, padB = 28;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const max = Math.max(1, ...rows.map((r) => Math.abs(Number(r.value) || 0)));
    const gw = innerW / Math.max(1, rows.length);
    // Same slim bar profile as the sales chart so the two read alike.
    const barW = Math.min(14, Math.max(6, gw * 0.3));
    const tones = ['var(--sev-1)', 'var(--sev-2)', 'var(--sev-3)', 'var(--sev-4)', 'var(--sev-5)'];

    let grid = '';
    for (let i = 1; i <= 3; i++) {
      const y = padT + innerH - (innerH * i) / 3;
      grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="dash-grid"/>`;
    }

    let bars = '';
    rows.forEach((row, i) => {
      const v = Math.abs(Number(row.value) || 0);
      const h = (v / max) * innerH;
      const groupX = padL + i * gw + gw / 2;
      const x = groupX - barW / 2;
      const y = padT + innerH - h;
      const color = tones[i % tones.length];
      bars +=
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="3" fill="${color}">` +
        `<title>${esc(row.label)}: ${esc(mf(row.value))}${total ? ` (${Math.round((v / total) * 100)}%)` : ''}</title></rect>`;
      if (v > 0.005) {
        bars += `<text x="${groupX.toFixed(1)}" y="${(y - 4).toFixed(1)}" class="dash-val" text-anchor="middle">${esc(hideNumbers() ? '—' : short(v))}</text>`;
      }
      bars += `<text x="${groupX.toFixed(1)}" y="${H - 9}" class="dash-tick" direction="ltr" text-anchor="middle">${esc(row.short || row.label)}</text>`;
    });

    return (
      `<svg class="dash-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">` +
      grid +
      `<line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" class="dash-axis"/>` +
      bars +
      '</svg>'
    );
  }

  /** Horizontal bars as HTML so Arabic labels wrap and read right to left. */
  function hbars(rows, total, format) {
    if (!rows.length) return `<p class="dash-empty">${esc(L('لا توجد بيانات في الفترة المحددة', 'No data for the selected period'))}</p>`;
    const fmt = format || mf;
    const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
    return (
      '<ul class="dash-hbars">' +
      rows
        .map((r) => {
          const pct = (Math.abs(r.value) / max) * 100;
          const share = total ? Math.round((Math.abs(r.value) / total) * 100) : 0;
          return (
            `<li><div class="dash-hbar-head"><span>${esc(r.label)}</span>` +
            `<b dir="ltr">${esc(hideNumbers() ? '—' : fmt(r.value))}${total ? ` <small>${share}%</small>` : ''}</b></div>` +
            `<span class="dash-track"><i style="width:${pct.toFixed(1)}%"></i></span></li>`
          );
        })
        .join('') +
      '</ul>'
    );
  }

  /* ---------- chart drill-down ---------- */

  /** Documents behind one column, so a bar is a question the user can answer. */
  function bucketDocuments(kind, from, to) {
    const wanted =
      kind === 'purchases' ? ['pur', 'pret'] : kind === 'sales' ? ['sale', 'sret'] : [];
    if (!wanted.length) return [];
    // The column is drawn net of returns, so each row carries its sign and the
    // rows add up to the bar the user tapped.
    const negative = kind === 'purchases' ? 'pret' : 'sret';
    return postedDocs()
      .filter((d) => wanted.includes(d.t) && (!from || d.date >= from) && (!to || d.date <= to))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .map((d) => ({ ...d, signed: d.t === negative ? -(Number(d.total) || 0) : Number(d.total) || 0 }));
  }

  function bucketMovements(from, to) {
    return movements()
      .filter((m) => m.kind === 'production_receipt' && (!from || m.d >= from) && (!to || m.d <= to))
      .sort((a, b) => String(a.d).localeCompare(String(b.d)));
  }

  function seriesKeyOf(series) {
    if (series === 'sales' || series === 'purchases' || series === 'manufacturing') return series;
    if (series === L('المبيعات', 'Sales')) return 'sales';
    if (series === L('المشتريات', 'Purchases')) return 'purchases';
    return 'manufacturing';
  }

  function seriesLabelOf(series) {
    if (series === 'sales') return L('المبيعات', 'Sales');
    if (series === 'purchases') return L('المشتريات', 'Purchases');
    if (series === 'manufacturing') return L('التصنيع', 'Manufacturing');
    return series;
  }

  /**
   * The screen a chart column opens: every movement the column was built from,
   * with the figures that produced the height, so the number is auditable
   * instead of decorative.
   */
  function bucketDrillHtml({ from, to, label, series }) {
    const kind = seriesKeyOf(series);
    const docRows = bucketDocuments(kind, from, to);
    const mvRows = kind === 'manufacturing' ? bucketMovements(from, to) : [];
    const docTotalValue = docRows.reduce((sum, d) => sum + d.signed, 0);
    const mvTotalValue = mvRows.reduce((sum, m) => sum + Math.abs(Number(m.val) || 0), 0);
    const total = kind === 'manufacturing' ? mvTotalValue : docTotalValue;
    const count = kind === 'manufacturing' ? mvRows.length : docRows.length;

    const body = kind === 'manufacturing'
      ? mvRows.length
        ? '<table class="l"><tr><th>التاريخ</th><th>المرجع</th><th>الصنف</th><th>الكمية</th><th>القيمة</th><th></th></tr>' +
          mvRows.map((m) => {
            const item = typeof it_ === 'function' ? safeCall(() => it_(m.iid), null) : null;
            const movementId = m.id ?? m.cloudId ?? '';
            const action = movementId
              ? `<button class="g" type="button" data-dash-open="mv" data-dash-open-id="${esc(movementId)}">${esc(L('عرض', 'Open'))}</button>`
              : '—';
            return `<tr><td>${esc(m.d || '')}</td><td>${esc(m.ref || '')}</td>` +
              `<td>${esc((item && item.name) || '')}</td>` +
              `<td>${esc(nf(m.q))}</td><td>${esc(mf(Math.abs(Number(m.val) || 0)))}</td><td>${action}</td></tr>`;
          }).join('') +
          '</table>'
        : `<p class="dash-empty">${esc(L('لا توجد حركات تصنيع في هذا الشهر.', 'No manufacturing movements in this month.'))}</p>`
      : docRows.length
        ? '<table class="l"><tr><th>التاريخ</th><th>المرجع</th><th>النوع</th><th>الطرف</th><th>الإجمالي</th><th></th></tr>' +
          docRows.map((d) => {
            const type = (typeof TN !== 'undefined' && TN[d.t]) || d.t;
            const party = typeof pn === 'function' ? safeCall(() => pn(d.pid), '') : '';
            return `<tr><td>${esc(d.date || '')}</td><td>${esc(d.no || '')}</td>` +
              `<td>${esc(type)}</td><td>${esc(party || '')}</td>` +
              `<td${d.signed < 0 ? ' class="dash-negative"' : ''}>${esc(mf(d.signed))}</td>` +
              `<td><button class="g" type="button" data-dash-open="doc" data-dash-open-id="${esc(d.id)}">` +
              `${esc(L('عرض', 'Open'))}</button></td></tr>`;
          }).join('') +
          '</table>'
        : `<p class="dash-empty">${esc(L('لا توجد مستندات في هذا الشهر.', 'No documents in this month.'))}</p>`;

    return (
      '<div class="ph"><h3>' + esc(L('تفاصيل العمود', 'Column details')) + '</h3>' +
      `<button class="g" type="button" data-dash-back="1">${esc(L('رجوع', 'Back'))}</button></div>` +
      '<div class="card">' +
      `<p><b>${esc(seriesLabelOf(series))}</b> · ${esc(label)}</p>` +
      `<p class="mu">${esc(L('من', 'From'))} ${esc(from)} — ${esc(L('إلى', 'To'))} ${esc(to)}</p>` +
      `<p><b>${esc(L('الإجمالي', 'Total'))}:</b> ${esc(mf(total))} ${esc(L('ج.م', 'EGP'))} · ` +
      `${esc(L('عدد الحركات', 'Movements'))}: ${esc(nf(count))}</p>` +
      '</div>' +
      body
    );
  }

  function openBucketDrill(from, to, label, series) {
    if (typeof sh !== 'function') return;
    sh(bucketDrillHtml({ from, to, label, series }), L('تفاصيل العمود', 'Column details'));
  }
  window.factoryOpenBucketDrill = openBucketDrill;

  /* ---------- data assembly ---------- */

  function salesPurchasesSeries() {
    const buckets = periodBuckets(6);
    const manufacturing = buckets.map((b) =>
      movements()
        .filter((m) => m.kind === 'production_receipt' && m.d >= b.from && m.d <= b.to)
        .reduce((s, m) => s + Math.abs(Number(m.val) || 0), 0),
    );
    return {
      buckets,
      series: [
        {
          key: 'sales',
          label: L('المبيعات', 'Sales'),
          color: 'var(--chart-1)',
          values: buckets.map((b) => docTotal('sale', b.from, b.to) - docTotal('sret', b.from, b.to)),
        },
        {
          key: 'purchases',
          label: L('المشتريات', 'Purchases'),
          color: 'var(--chart-4)',
          values: buckets.map((b) => docTotal('pur', b.from, b.to) - docTotal('pret', b.from, b.to)),
        },
        { key: 'manufacturing', label: L('التصنيع', 'Manufacturing'), color: 'var(--chart-2)', values: manufacturing },
      ],
    };
  }

  /** Purchases in the period, split by the warehouse class of each line. */
  function purchasesByWarehouseClass() {
    const from = periodStart(), to = periodEnd();
    const totals = new Map(WH_CLASSES.map((c) => [c.key, 0]));
    totals.set('other', 0);
    const perWarehouse = new Map();

    postedDocs()
      .filter((d) => d.t === 'pur' && (!from || d.date >= from) && (!to || d.date <= to))
      .forEach((d) =>
        (d.lines || []).forEach((l) => {
          const gross = (Number(l.qty) || 0) * (Number(l.price) || 0);
          if (!gross) return;
          const wh = l.wh || d.warehouseId || 0;
          const cls = warehouseClass(wh);
          totals.set(cls, (totals.get(cls) || 0) + gross);
          perWarehouse.set(String(wh), (perWarehouse.get(String(wh)) || 0) + gross);
        }),
      );

    const groups = [...totals.entries()]
      .filter(([, value]) => Math.abs(value) > 0.005)
      .map(([key, value]) => ({
        label: key === 'other' ? L('مخازن أخرى', 'Other warehouses') : WH_CLASSES.find((c) => c.key === key).label(),
        value,
      }))
      .sort((a, b) => b.value - a.value);
    const total = groups.reduce((s, g) => s + g.value, 0);

    const detail = [...perWarehouse.entries()]
      .map(([id, value]) => ({ label: warehouseLabel(id) || L('بدون مخزن', 'No warehouse'), value }))
      .filter((r) => r.value > 0.005)
      .sort((a, b) => b.value - a.value);

    return { groups, total, detail };
  }

  function cashSeries() {
    const buckets = periodBuckets(6);
    return { buckets, values: buckets.map((b) => cashAt(b.to)) };
  }

  function expenseRows() {
    const from = periodStart(), to = periodEnd();
    const expenseIds = new Set(accts().filter((a) => a.t === 'X').map((a) => String(a.id)));
    // Roots only: a child's total is already inside its parent's subtree sum.
    let nodes = accts().filter((a) => a.t === 'X' && !expenseIds.has(String(a.parentId || '')));
    // A lone root would render one 100% bar, so open it up to its children.
    const rootsWithValue = nodes.filter((a) => Math.abs(subtree(a.id, from, to)) > 0.005);
    if (rootsWithValue.length === 1 && childrenOf(rootsWithValue[0].id).length) {
      nodes = childrenOf(rootsWithValue[0].id);
    }
    const rows = nodes
      .map((a) => ({ label: a.name, value: subtree(a.id, from, to) }))
      .filter((r) => r.value > 0.005)
      .sort((a, b) => b.value - a.value);
    const total = rows.reduce((s, r) => s + r.value, 0);
    const top = rows.slice(0, 5);
    const rest = rows.slice(5).reduce((s, r) => s + r.value, 0);
    if (rest > 0.005) top.push({ label: L('مصروفات أخرى', 'Other expenses'), value: rest });
    return { rows: top, total };
  }

  function topItemRows() {
    const from = periodStart(), to = periodEnd();
    const byItem = new Map();
    postedDocs()
      .filter((d) => d.t === 'sale' && (!from || d.date >= from) && (!to || d.date <= to))
      .forEach((d) =>
        (d.lines || []).forEach((l) => {
          const name = l.name || L('صنف غير محدد', 'Unnamed item');
          const qty = Number(l.qty) || 0;
          if (!qty) return;
          const row = byItem.get(name) || { label: name, value: 0 };
          row.value += qty;
          byItem.set(name, row);
        }),
      );
    return [...byItem.values()].sort((a, b) => b.value - a.value).slice(0, 5);
  }

  /* ---------- KPIs and alerts ---------- */

  function receivables() {
    return partners()
      .filter((p) => p.c)
      .reduce((n, p) => n + Math.max(0, typeof pbal === 'function' ? pbal(p.id) : 0), 0);
  }

  function payables() {
    return partners()
      .filter((p) => p.s)
      .reduce((n, p) => n + Math.max(0, typeof pbal === 'function' ? -pbal(p.id) : 0), 0);
  }

  function remainingOf(d) {
    return typeof remOf === 'function' ? Math.max(0, remOf(d)) : 0;
  }

  function overdueDocs(kind) {
    const now = today();
    return postedDocs().filter((d) => d.t === kind && remainingOf(d) > 0.005 && d.due && d.due < now);
  }

  function lowStockItems() {
    return items().filter((i) => {
      const qty = Object.values(i.st || {}).reduce((s, v) => s + (Number(v) || 0), 0);
      const min = Number(i.min) || 0;
      return min > 0 && qty <= min;
    });
  }

  function kpi(title, value, note, opts) {
    const o = opts || {};
    const tone = o.tone ? ` dash-kpi-${o.tone}` : '';
    const hidden = hideNumbers() ? '—' : value;
    const inner =
      `<span class="dash-kpi-title">${esc(title)}</span>` +
      `<strong class="dash-kpi-value${String(hidden).length > 7 ? ' fit-sm' : ''}" dir="ltr">${esc(hidden)}${o.suffix ? ` <small>${esc(o.suffix)}</small>` : ''}</strong>` +
      (note ? `<small class="dash-kpi-note">${esc(note)}</small>` : '');
    if (o.screen) {
      return `<button type="button" class="dash-kpi${tone}" data-dash-go="${esc(o.screen)}">${inner}</button>`;
    }
    return `<div class="dash-kpi${tone}">${inner}</div>`;
  }

  /** Preset ranges offered above the dashboard, keyed to a day count. */
  const PRESETS = [
    { id: 'today', ar: 'اليوم', en: 'Today' },
    { id: 'week', ar: 'الأسبوع', en: 'This week' },
    { id: 'month', ar: 'الشهر', en: 'Month' },
    { id: 'year', ar: 'السنة', en: 'Year' },
  ];

  const isoDay = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function presetRange(id,offset=0) {
    const now = new Date(today() + 'T12:00:00');
    const key = id === 'today' ? 'd' : id === 'week' ? 'w' : id === 'month' ? 'm' : id === 'year' ? 'y' : null;
    if (key && typeof window.factoryPeriodRange === 'function') {
      const range = window.factoryPeriodRange(key, offset);
      return { from: range[0], to: range[1] };
    }
    if (id === 'today') return { from: isoDay(now), to: isoDay(now) };
    if (id === 'week') {
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      return { from: isoDay(start), to: isoDay(end) };
    }
    if (id === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const last = offset === 0 ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(first.getFullYear(), first.getMonth() + 1, 0);
      return { from: isoDay(first), to: isoDay(last) };
    }
    if (id === 'year') return { from: isoDay(new Date(now.getFullYear() - offset, 0, 1)), to: offset ? isoDay(new Date(now.getFullYear() - offset, 11, 31)) : isoDay(now) };
    return { from: '', to: isoDay(now) };
  }

    /* The dashboard renders the summary's period bar — same markup, same classes,
     same six actions, same shared period — so the two screens behave
     identically. wirePeriodBar() delegates on the data-* hooks below. */
  function periodBar() {
    const from=periodStart(),to=periodEnd(),open=DASH_PERIOD_OPEN;
    const activePreset=PRESETS.find(p=>{
      const key=p.id==="today"?"d":p.id==="week"?"w":p.id==="month"?"m":p.id==="year"?"y":null;
      const offset=key&&typeof window.factoryPeriodOffset==="function"?window.factoryPeriodOffset("dashboard",key):0;
      const r=presetRange(p.id,offset);return r.from===from&&r.to===to;
    });
    const chip=p=>{
      const on=activePreset&&activePreset.id===p.id;
      return `<button type="button" class="g filter-quick-period dash-period-chip${on?" is-on":""}" data-period-preset="${p.id}" aria-pressed="${on?"true":"false"}">${esc(L(p.ar,p.en))}</button>`;
    };
    return (
      '<div class="card home-period-card filter-card dash-period-bar'+(open?" is-open":"")+'">'+
      '<div class="home-period-heading">'+
      '<span class="mu">'+esc(L("الفترة الحالية","Current period"))+': '+esc(dayFmt(from||L("البداية","Start")))+' '+esc(L("إلى","to"))+' '+esc(dayFmt(to))+'</span>'+
      '<div class="home-period-actions">'+
      '<button type="button" class="g home-period-export" data-period-export>'+esc(L("تصدير (Excel)","Export (Excel)"))+'</button>'+
      '<button type="button" class="g filter-clear" data-period-reset>'+esc(L("مسح الفلاتر","Clear filters"))+'</button>'+
      '<button type="button" class="g home-period-toggle filter-date-toggle" data-period-toggle aria-expanded="'+String(open)+'">'+esc(L(open?"إخفاء الفترة":"تحديد الفترة",open?"Hide period":"Set period"))+'</button>'+
      '<div class="dash-period-presets">'+["year","month","week","today"].map(id=>PRESETS.find(p=>p.id===id)).filter(Boolean).map(chip).join("")+'</div>'+
      '</div></div>'+
      '<div class="home-period-fields dash-period-fields" data-period-fields'+(open?"":" hidden")+'>'+
      '<div class="dash-period-field"><label>'+esc(L("من تاريخ","From"))+'</label><input type="date" data-period-from value="'+esc(from)+'"></div>'+
      '<div class="dash-period-field"><label>'+esc(L("إلى تاريخ","To"))+'</label><input type="date" data-period-to value="'+esc(to)+'"></div>'+
      '<div class="home-period-actions"><button type="button" class="g home-period-apply" data-period-apply>'+esc(L("تطبيق الفترة","Apply period"))+'</button></div>'+
      '</div></div>'
    );
  }

  function wirePeriodBar() {
    const root = document.getElementById('dash-period-root') || document;
    if (root.__dashPeriodWired) return;
    root.__dashPeriodWired = true;
    root.addEventListener('click', (e) => {
      const toggle = e.target.closest('[data-period-toggle]');
      if (toggle) {
        const bar = toggle.closest('.dash-period-bar');
        const fields = bar?.querySelector('[data-period-fields]');
        if (fields) {
          fields.hidden = !fields.hidden;
          DASH_PERIOD_OPEN = !fields.hidden;
          toggle.setAttribute('aria-expanded', String(!fields.hidden));
          toggle.textContent = fields.hidden ? L('تحديد الفترة', 'Set period') : L('إخفاء الفترة', 'Hide period');
        }
        return;
      }
      if (e.target.closest('[data-period-apply]')) {
        const bar = e.target.closest('.dash-period-bar');
        if (!bar) return;
        const fields = bar.querySelector('[data-period-fields]');
        const toggle = bar.querySelector('[data-period-toggle]');
        const next = {
          from: bar.querySelector('[data-period-from]').value,
          to: bar.querySelector('[data-period-to]').value,
        };
        /* Applying is the end of the edit, so the panel folds away and gives the
           figures their space back — the same way the toggle closes it.
           setPeriod rejects an inverted range itself, so it is always called. */
        if (fields) {
          fields.hidden = true;
          DASH_PERIOD_OPEN = false;
          if (toggle) {
            toggle.setAttribute('aria-expanded', 'false');
            toggle.textContent = L('تحديد الفترة', 'Set period');
          }
        }
        if(typeof window.factoryResetPeriodCycle==="function")window.factoryResetPeriodCycle("dashboard");
        setPeriod({
          from: next.from,
          to: next.to,
        });
        return;
      }
      const preset = e.target.closest('[data-period-preset]');
      if (preset) {
        const id=preset.dataset.periodPreset,key=id==="today"?"d":id==="week"?"w":id==="month"?"m":id==="year"?"y":null;
        if(key&&typeof window.factoryCyclePeriod==="function"){
          const range=window.factoryCyclePeriod("dashboard",key);
          setPeriod({from:range[0],to:range[1]});
        }else{
          if(typeof window.factoryResetPeriodCycle==="function")window.factoryResetPeriodCycle("dashboard");
          setPeriod(presetRange(id));
        }
        return;
      }
      /* Clearing must reset the shared period, not just fold the panel: the
         button used to close the section and leave every figure filtered.
         The unfiltered state is the master reporting period, never a blank box. */
      if (e.target.closest('[data-period-reset]')) {
        if(typeof window.factoryResetPeriodCycle==="function")window.factoryResetPeriodCycle("dashboard");
        DASH_PERIOD_OPEN=false;
        DASH_PERIOD_RANGE = null;
        if (typeof render === 'function') render();
        return;
      }
      if (e.target.closest('[data-period-export]')) {
        if(typeof window.factoryExportCurrentScreenExcel==="function")window.factoryExportCurrentScreenExcel();
        return;
      }
    });
  }


  /* Dashboard filters are local to this screen. They must never change the
     summary period or the financial statements' master reporting period. */
  function setPeriod(next) {
    if (typeof S === 'undefined' || !S) return;
    const from = next.from || '';
    const to = next.to || today();
    if (from && to && from > to) {
      if (typeof toast === 'function') toast(L("تاريخ البداية يجب ألا يتجاوز تاريخ النهاية","Start date must not be after end date"));
      return;
    }
    DASH_PERIOD_RANGE = { from, to };
    if (typeof render === 'function') render();
  }

  /* The ten tiles the dashboard has always shown. The wider catalogue is
     available from the display-order screen but starts hidden, so the screen
     looks exactly as it did until the user opts in. */
  const DASH_KPI_DEFAULT = ['kSales','kPurchases','kManufactured','kCash','kReceivable',
    'kPayable','kAvgSale','kSalesCount','kNetProfit','kStockValue'];

  /* Single answer to "is this tile showing?". The grid and the display-order
     checkbox must both use it: when they disagreed, a tile outside the default
     set rendered hidden while its checkbox said "checked", so ticking it saved
     nothing and the dashboard never changed. */
  function dashKpiShown(key, prefs) {
    const map = prefs || dashKpiLayout();
    if (key in map) return map[key] !== 'hidden';
    return DASH_KPI_DEFAULT.includes(key);
  }

  function kpiGrid() {
    const from = periodStart(), to = periodEnd();
    const sales = docTotal('sale', from, to) - docTotal('sret', from, to);
    const purchases = docTotal('pur', from, to) - docTotal('pret', from, to);
    const manufactured = movements()
      .filter((m) => m.kind === 'production_receipt' && (!from || m.d >= from) && (!to || m.d <= to))
      .reduce((s, m) => s + Math.abs(Number(m.val) || 0), 0);
    const cash = cashAt(to);
    const rec = receivables();
    const pay = payables();
    const salesInv = postedDocs().filter((d) => d.t === 'sale' && (!from || d.date >= from) && (!to || d.date <= to));
    const avgSale = salesInv.length ? sales / salesInv.length : 0;
    const income = (typeof S !== 'undefined' ? S.accts || [] : []).filter((a) => a.t === 'I').reduce((n, a) => n + bal(a.id, from, to), 0);
    const expense = (typeof S !== 'undefined' ? S.accts || [] : []).filter((a) => a.t === 'X').reduce((n, a) => n + bal(a.id, from, to), 0);
    const netProfit = income - expense;
    const stockValue = items().reduce((n, it) => n + (Number(it.val) || 0), 0);

    /* Everything below is derived from data the screen already loads, so the
       display-order screen can offer a wide catalogue of indicators without
       inventing figures. Each one is a real query, not a placeholder. */
    const purInv = postedDocs().filter((d) => d.t === 'pur' && (!from || d.date >= from) && (!to || d.date <= to));
    const saleRet = docTotal('sret', from, to);
    const purRet = docTotal('pret', from, to);
    const avgPur = purInv.length ? purchases / purInv.length : 0;
    const periodDocs = postedDocs().filter((d) => (!from || d.date >= from) && (!to || d.date <= to));
    const vatOut = periodDocs
      .filter((d) => d.t === 'sale' || d.t === 'sret')
      .reduce((n, d) => n + (d.t === 'sret' ? -1 : 1) * (Number(d.tax) || 0), 0);
    const vatIn = periodDocs
      .filter((d) => d.t === 'pur' || d.t === 'pret')
      .reduce((n, d) => n + (d.t === 'pret' ? -1 : 1) * (Number(d.tax) || 0), 0);
    // Include only cash/bank accounts and their descendants. Summing all
    // journal debits/credits mislabeled non-cash movements as cash flow.
    const cashAccountIds = new Set(accts()
      .filter((account) => account.cash || hasCashAncestor(account))
      .map((account) => String(account.id)));
    const cashPeriodLines = ledger().filter((line) =>
      cashAccountIds.has(String(line.a)) &&
      (!from || line.d >= from) &&
      (!to || line.d <= to));
    const cashIn = cashPeriodLines.reduce((n, line) => n + (Number(line.dr) || 0), 0);
    const cashOut = cashPeriodLines.reduce((n, line) => n + (Number(line.cr) || 0), 0);
    const netCash = cashIn - cashOut;
    const working = rec - pay;
    const margin = sales ? (netProfit / sales) * 100 : 0;
    const stockMovementCount = movements()
      .filter((m) => (!from || m.d >= from) && (!to || m.d <= to))
      .length;
    const produced = movements()
      .filter((m) => m.kind === 'production_receipt' && (!from || m.d >= from) && (!to || m.d <= to))
      .length;
    const customersCount = partners().filter((partner) => partner.c).length;
    const suppliersCount = partners().filter((partner) => partner.s).length;
    const lowStock = lowStockItems().length;

    // Each tile carries a stable key so the display-order screen can toggle and
    // reorder them one by one instead of only the whole grid.
    const tiles = {
      kSales: kpi(L('المبيعات', 'Sales'), fshort(sales), L('صافي بعد المرتجعات', 'Net of returns'), { suffix: 'ج.م', screen: 'sale' }),
      kPurchases: kpi(L('المشتريات', 'Purchases'), fshort(purchases), L('صافي بعد المرتجعات', 'Net of returns'), { suffix: 'ج.م', screen: 'pur' }),
      kManufactured: kpi(L('قيمة التصنيع', 'Manufacturing value'), fshort(manufactured), L('تكلفة المستلم من الإنتاج', 'Cost received from production'), { suffix: 'ج.م', screen: 'prod' }),
      kCash: kpi(L('النقدية والبنوك', 'Cash and banks'), fshort(cash), L('الرصيد الحالي', 'Current balance'), { suffix: 'ج.م', screen: 'bank' }),
      kReceivable: kpi(L('مستحق لنا', 'Receivable'), fshort(rec), L('أرصدة العملاء', 'Customer balances'), { suffix: 'ج.م', screen: 'cust', tone: rec > 0 ? 'warn' : '' }),
      kPayable: kpi(L('مستحق علينا', 'Payable'), fshort(pay), L('أرصدة الموردين', 'Supplier balances'), { suffix: 'ج.م', screen: 'supp', tone: pay > 0 ? 'warn' : '' }),
      kAvgSale: kpi(L('متوسط الفاتورة', 'Average invoice'), fshort(avgSale), L('لكل فاتورة بيع', 'Per sales invoice'), { suffix: 'ج.م' }),
      kSalesCount: kpi(L('عدد فواتير البيع', 'Sales invoices'), nf(salesInv.length), L('في الفترة المحددة', 'In the selected period'), { screen: 'sale' }),
      kNetProfit: kpi(L('صافي الربح', 'Net profit'), fshort(netProfit), L('إيراد ناقص مصروف', 'Income less expense'), { suffix: 'ج.م', screen: 'rep' }),
      kStockValue: kpi(L('قيمة المخزون', 'Inventory value'), fshort(stockValue), L('بسعر التكلفة', 'At cost'), { suffix: 'ج.م', screen: 'stock' }),
      kMargin: kpi(L('هامش الربح', 'Profit margin'), margin.toFixed(1) + '%', L('نسبة صافي الربح للمبيعات', 'Net profit over sales')),
      kSaleReturns: kpi(L('مرتجعات البيع', 'Sales returns'), fshort(saleRet), L('قيمة المرتجع للعملاء', 'Returned to customers'), { suffix: 'ج.م', screen: 'sret' }),
      kPurReturns: kpi(L('مرتجعات الشراء', 'Purchase returns'), fshort(purRet), L('قيمة المرتجع للموردين', 'Returned to suppliers'), { suffix: 'ج.م', screen: 'pret' }),
      kAvgPur: kpi(L('متوسط المشتريات', 'Average purchase'), fshort(avgPur), L('لكل فاتورة شراء', 'Per purchase invoice'), { suffix: 'ج.م' }),
      kPurCount: kpi(L('عدد فواتير الشراء', 'Purchase invoices'), nf(purInv.length), L('في الفترة المحددة', 'In the selected period'), { screen: 'pur' }),
      kVatOut: kpi(L('ضريبة المبيعات بعد المرتجعات', 'Output VAT net of returns'), fshort(vatOut), L('صافي ضريبة فواتير البيع والمرتجعات', 'Sales invoice tax less sales return tax'), { suffix: 'ج.م' }),
      kVatIn: kpi(L('ضريبة المشتريات بعد المرتجعات', 'Input VAT net of returns'), fshort(vatIn), L('صافي ضريبة فواتير الشراء والمرتجعات', 'Purchase invoice tax less purchase return tax'), { suffix: 'ج.م' }),
      kCashIn: kpi(L('داخل الخزائن والبنوك', 'Cash inflow'), fshort(cashIn), L('مدين حسابات النقدية في الفترة', 'Cash-account debits in the period'), { suffix: 'ج.م' }),
      kCashOut: kpi(L('خارج الخزائن والبنوك', 'Cash outflow'), fshort(cashOut), L('دائن حسابات النقدية في الفترة', 'Cash-account credits in the period'), { suffix: 'ج.م' }),
      kNetCash: kpi(L('صافي حركة النقدية', 'Net cash movement'), fshort(netCash), L('داخل ناقص خارج حسابات النقدية', 'Cash-account inflows less outflows'), { suffix: 'ج.م', tone: netCash >= 0 ? 'good' : 'bad' }),
      kWorking: kpi(L('صافي أرصدة العملاء والموردين', 'Net customer/supplier balances'), fshort(working), L('مستحق لنا ناقص مستحق علينا', 'Receivables less payables'), { suffix: 'ج.م', tone: working >= 0 ? 'good' : 'bad' }),
      kProduced: kpi(L('إيصالات الإنتاج', 'Production receipts'), nf(produced), L('في الفترة المحددة', 'In the selected period')),
      kStockUnits: kpi(L('حركات المخزون', 'Stock movements'), nf(stockMovementCount), L('عدد الحركات في الفترة المحددة', 'Movement count in the selected period')),
      kLowStock: kpi(L('أصناف تحت الحد', 'Items below minimum'), nf(lowStock), L('تحتاج إعادة طلب', 'Need reordering'), { tone: lowStock > 0 ? 'warn' : 'good' }),
      kCustomersCount: kpi(L('عدد العملاء', 'Customers'), nf(customersCount), L('مسجلون في النظام', 'Registered'), { screen: 'cust' }),
      kSuppliersCount: kpi(L('عدد الموردين', 'Suppliers'), nf(suppliersCount), L('مسجلون في النظام', 'Registered'), { screen: 'supp' })
    };
    const order = dashKpiOrder(Object.keys(tiles));
    const prefs = dashKpiLayout();
    const shown = order.filter((k) => dashKpiShown(k, prefs)).map((k) => tiles[k]).join('');
    return '<section class="dash-kpis" id="factory-dash-kpis">' + shown + '</section>';
  }

  const DASH_KPI_TITLES = {
    kSales: ['المبيعات', 'Sales'],
    kPurchases: ['المشتريات', 'Purchases'],
    kManufactured: ['قيمة التصنيع', 'Manufacturing value'],
    kCash: ['النقدية والبنوك', 'Cash and banks'],
    kReceivable: ['مستحق لنا', 'Receivable'],
    kPayable: ['مستحق علينا', 'Payable'],
    kAvgSale: ['متوسط الفاتورة', 'Average invoice'],
    kSalesCount: ['عدد فواتير البيع', 'Sales invoices'],
    kNetProfit: ['صافي الربح', 'Net profit'],
    kStockValue: ['قيمة المخزون', 'Inventory value'],
        kMargin: ['هامش الربح', 'Profit margin'],
    kSaleReturns: ['مرتجعات البيع', 'Sales returns'],
    kPurReturns: ['مرتجعات الشراء', 'Purchase returns'],
    kAvgPur: ['متوسط المشتريات', 'Average purchase'],
    kPurCount: ['عدد فواتير الشراء', 'Purchase invoices'],
    kVatOut: ['ضريبة المبيعات بعد المرتجعات', 'Output VAT net of returns'],
    kVatIn: ['ضريبة المشتريات بعد المرتجعات', 'Input VAT net of returns'],
    kCashIn: ['داخل الخزائن والبنوك', 'Cash inflow'],
    kCashOut: ['خارج الخزائن والبنوك', 'Cash outflow'],
    kNetCash: ['صافي حركة النقدية', 'Net cash movement'],
    kWorking: ['صافي أرصدة العملاء والموردين', 'Net customer/supplier balances'],
    kProduced: ['إيصالات الإنتاج', 'Production receipts'],
    kStockUnits: ['حركات المخزون', 'Stock movements'],
    kLowStock: ['أصناف تحت الحد', 'Items below minimum'],
    kCustomersCount: ['عدد العملاء', 'Customers'],
    kSuppliersCount: ['عدد الموردين', 'Suppliers']
  };


  function dashKpiLayout() {
    try { return readDashPrefs().dashKpiLayout || {}; } catch (_) { return {}; }
  }

  function dashKpiOrder(keys) {
    let saved = [];
    try { saved = readDashPrefs().dashKpiOrder || []; } catch (_) {}
    const kept = Array.isArray(saved) ? saved.filter((k) => keys.includes(k)) : [];
    return [...kept, ...keys.filter((k) => !kept.includes(k))];
  }

  function alertCard(title, count, body, tone, alertKey) {
    return (
      `<button type="button" class="dash-alert${tone ? ` dash-alert-${tone}` : ''}" data-alert="${esc(alertKey)}" aria-haspopup="dialog">` +
      `<div class="dash-alert-head"><b>${esc(title)}</b><span>${esc(nf(count))}</span></div>` +
      `<p>${body}</p>` +
      `<span class="dash-alert-more">${esc(L('عرض التفاصيل', 'View details'))} ${L('‹', '›')}</span>` +
      `</button>`
    );
  }

  function alertsPanel() {
    const overdueSales = overdueDocs('sale');
    const overduePurchases = overdueDocs('pur');
    const low = lowStockItems();
    const openOrders = workOrders().filter((o) => Number(o.st) !== 2);
    const cards = [];

    if (overdueSales.length) {
      const sum = overdueSales.reduce((s, d) => s + remainingOf(d), 0);
      cards.push(
        alertCard(
          L('فواتير بيع متأخرة', 'Overdue sales invoices'),
          overdueSales.length,
          esc(L(`إجمالي المتبقي ${mf(sum)} ج.م`, `Outstanding ${mf(sum)} EGP`)),
          'warn',
          'overdue-sales',
        ),
      );
    }
    if (overduePurchases.length) {
      const sum = overduePurchases.reduce((s, d) => s + remainingOf(d), 0);
      cards.push(
        alertCard(
          L('فواتير شراء متأخرة', 'Overdue purchase invoices'),
          overduePurchases.length,
          esc(L(`إجمالي المتبقي ${mf(sum)} ج.م`, `Outstanding ${mf(sum)} EGP`)),
          'warn',
          'overdue-purchases',
        ),
      );
    }
    if (low.length) {
      cards.push(
        alertCard(
          L('أصناف عند حد الطلب', 'Items at reorder point'),
          low.length,
          esc(low.slice(0, 3).map((i) => i.name).join(' · ')),
          'warn',
          'low-stock',
        ),
      );
    }
    if (openOrders.length) {
      cards.push(
        alertCard(
          L('أوامر إنتاج مفتوحة', 'Open work orders'),
          openOrders.length,
          esc(openOrders.slice(0, 3).map((o) => o.no).join(' · ')),
          '',
          'open-orders',
        ),
      );
    }

    if (!cards.length) {
      return panel(
        L('تنبيهات', 'Alerts'),
        L('لا شيء يحتاج انتباهك الآن', 'Nothing needs attention'),
        `<p class="dash-empty">${esc(L('لا توجد فواتير متأخرة ولا أصناف تحت حد الطلب.', 'No overdue invoices and no items below their reorder point.'))}</p>`,
      );
    }
    return panel(
      L('تنبيهات تحتاج إجراء', 'Action needed'),
      L('مبنية على تاريخ اليوم', 'Based on today'),
      `<div class="dash-alerts">${cards.join('')}</div>`,
    );
  }

  /* Alert details: every card opens the underlying records, because a count
     alone never tells the user which invoice or item to act on. Each row also
     carries a `fields` list so the sheet can show the whole movement, and an
     `open` callback so tapping the row lands on that exact record. */
  function alertRows(key) {
    const name = (d) => (typeof pn === 'function' ? safeCall(() => pn(d.pid), '') : '');
    const money = (v) => (hideNumbers() ? '—' : mf(v) + ' ج.م');
    const daysBetween = (from, to) => {
      if (!from) return null;
      const a = new Date(from + 'T12:00:00');
      const b = new Date((to || today()) + 'T12:00:00');
      return Math.round((b - a) / 86400000);
    };

    if (key === 'overdue-sales' || key === 'overdue-purchases') {
      const kind = key === 'overdue-sales' ? 'sale' : 'pur';
      const isSale = kind === 'sale';
      return overdueDocs(kind)
        .sort((a, b) => String(a.due).localeCompare(String(b.due)))
        .map((d) => {
          const total = Number(d.total) || 0;
          const paid = typeof paidOf === 'function' ? Number(safeCall(() => paidOf(d), 0)) || 0 : 0;
          const remaining = safeCall(() => remainingOf(d), 0);
          const late = daysBetween(d.due || d.date, today());
          return {
            title: d.no || '',
            meta: [name(d), L('استحقاق', 'Due') + ' ' + dayFmt(d.due || d.date)].filter(Boolean).join(' · '),
            value: remaining,
            valueLabel: L('المتبقي', 'Remaining'),
            fields: [
              { label: L('نوع المستند', 'Document type'), value: isSale ? L('فاتورة بيع', 'Sales invoice') : L('فاتورة شراء', 'Purchase invoice') },
              { label: L('التاريخ', 'Date'), value: dayFmt(d.date) },
              { label: L('تاريخ الاستحقاق', 'Due date'), value: dayFmt(d.due || d.date) },
              { label: L('الطرف', 'Party'), value: name(d) || L('غير مسجل', 'Not registered') },
              { label: L('الإجمالي', 'Total'), value: money(total) },
              { label: L('المدفوع', 'Paid'), value: money(paid) },
              { label: L('المتبقي', 'Remaining'), value: money(remaining), strong: true },
              {
                label: L('التأخير', 'Overdue'),
                value: late === null ? '—' : L(`${nf(late)} يوم`, `${nf(late)} days`),
                tone: 'warn',
              },
              ...(d.note ? [{ label: L('البيان', 'Description'), value: d.note }] : []),
            ],
            open: () => openRef('doc', d.id),
          };
        });
    }

    if (key === 'low-stock') {
      return lowStockItems().map((i) => {
        const qty = Object.values(i.st || {}).reduce((a, b) => a + (Number(b) || 0), 0);
        const min = Number(i.min) || 0;
        return {
          title: i.name || '',
          meta: L('الحد الأدنى', 'Reorder point') + ' ' + nf(min),
          value: qty,
          valueLabel: L('المتاح', 'On hand'),
          qty: true,
          fields: [
            { label: L('الصنف', 'Item'), value: i.name || '' },
            ...(i.code ? [{ label: L('الكود', 'Code'), value: i.code }] : []),
            { label: L('المتاح', 'On hand'), value: nf(qty) + (i.unit ? ' ' + i.unit : ''), strong: true },
            { label: L('حد الطلب', 'Reorder point'), value: nf(min) },
            {
              label: L('النقص', 'Shortfall'),
              value: nf(Math.max(0, min - qty)) + (i.unit ? ' ' + i.unit : ''),
              tone: 'warn',
            },
            ...(i.wh ? [{ label: L('المخزن', 'Warehouse'), value: warehouseLabel(i.wh) }] : []),
          ],
          open: () => {
            if (typeof go === 'function') go('items');
          },
        };
      });
    }

    if (key === 'open-orders') {
      return workOrders()
        .filter((o) => Number(o.st) !== 2)
        .map((o) => {
          const status = Number(o.st) === 1 ? L('قيد التنفيذ', 'In progress') : L('جديدة', 'New');
          // Imported Manager.io orders can lack `subs`; a missing array must not
          // take down the whole alert list.
          let planned = 0;
          if (typeof poQty === 'function') {
            try {
              planned = Number(poQty(o)) || 0;
            } catch (_) {
              planned = Array.isArray(o.subs) ? o.subs.reduce((n, s) => n + (Number(s.qty) || 0), 0) : 0;
            }
          }
          const received =
            o.st == 2 && Array.isArray(o.rec) ? o.rec.reduce((n, r) => n + (Number(r.qty) || 0), 0) : 0;
          return {
            title: o.no || '',
            meta: status,
            value: Number(o.total) || 0,
            fields: [
              { label: L('رقم الأمر', 'Order no.'), value: o.no || '' },
              { label: L('الحالة', 'Status'), value: status, tone: 'warn' },
              { label: L('التاريخ', 'Date'), value: dayFmt(o.date) },
              { label: L('الصنف النهائي', 'Finished item'), value: (typeof pnm === 'function' ? safeCall(() => pnm(o), '') : '') || '—' },
              { label: L('الكمية المخططة', 'Planned qty'), value: nf(planned) },
              { label: L('الكمية المستلمة', 'Received qty'), value: nf(received) },
              {
                label: L('التكلفة', 'Cost'),
                value: money(Number(o.total) || 0),
                strong: true,
              },
              ...(o.desc ? [{ label: L('البيان', 'Description'), value: o.desc }] : []),
            ],
            open: () => {
              if (typeof openRef === 'function') openRef('po', o.id);
            },
          };
        });
    }
    return [];
  }


  /** Wrappers that never throw: one malformed imported row must not blank the sheet. */
  function safeCall(fn, fallback) {
    try {
      return fn();
    } catch (_) {
      return fallback;
    }
  }

  const ALERT_TITLES = {
    'overdue-sales': L('فواتير بيع متأخرة', 'Overdue sales invoices'),
    'overdue-purchases': L('فواتير شراء متأخرة', 'Overdue purchase invoices'),
    'low-stock': L('أصناف عند حد الطلب', 'Items at reorder point'),
    'open-orders': L('أوامر إنتاج مفتوحة', 'Open work orders'),
  };

  function closeAlertSheet() {
    const sheet = document.getElementById('factory-alert-sheet');
    if (sheet) sheet.remove();
    document.body.classList.remove('factory-sheet-open');
  }

  function openAlertSheet(key) {
    closeAlertSheet();
    const rows = alertRows(key);
    const wrap = document.createElement('div');
    wrap.id = 'factory-alert-sheet';
    wrap.className = 'factory-sheet';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', ALERT_TITLES[key] || '');
    wrap.innerHTML =
      '<div class="factory-sheet-panel">' +
      '<header class="factory-sheet-head">' +
      `<div><b>${esc(ALERT_TITLES[key] || '')}</b><span>${esc(
        rows.length ? L(`${nf(rows.length)} سجل`, `${nf(rows.length)} records`) : L('لا توجد سجلات', 'No records'),
      )}</span></div>` +
      `<button type="button" class="factory-sheet-close" aria-label="${esc(L('إغلاق', 'Close'))}">✕</button>` +
      '</header>' +
      '<div class="factory-sheet-body">' +
      (rows.length
        ? '<ul class="factory-sheet-list">' +
          rows
            .map(
              (r, i) =>
                '<li><button type="button" class="factory-sheet-row" data-row="' + i + '">' +
                '<span class="factory-sheet-title">' + esc(r.title) + '</span>' +
                '<span class="factory-sheet-meta">' + esc(r.meta) + '</span>' +
                '<b dir="ltr">' + esc(
                  hideNumbers() ? '—' : r.qty ? nf(r.value) : mf(r.value) + ' ج.م',
                ) + '</b>' +
                // Full movement details, always visible: the count alone never
                // told the user which document to act on.
                (r.fields && r.fields.length
                  ? '<dl class="factory-sheet-fields">' +
                    r.fields
                      .map(
                        (f) =>
                          '<div' + (f.strong ? ' class="is-strong"' : '') + '>' +
                          '<dt>' + esc(f.label) + '</dt>' +
                          '<dd' + (f.tone ? ' class="is-' + esc(f.tone) + '"' : '') + '>' + esc(f.value) + '</dd>' +
                          '</div>',
                      )
                      .join('') +
                    '</dl>'
                  : '') +
                '<span class="factory-sheet-open">' + esc(L('فتح الحركة', 'Open transaction')) + ' ‹</span>' +
                '</button></li>',
            )
            .join('') +
          '</ul>'
        : `<p class="dash-empty">${esc(L('لا توجد سجلات مطابقة الآن.', 'No matching records right now.'))}</p>`) +
      '</div></div>';
    document.body.appendChild(wrap);
    document.body.classList.add('factory-sheet-open');
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('.factory-sheet-close')) {
        closeAlertSheet();
        return;
      }
      const row = e.target.closest('[data-row]');
      if (row) {
        const target = rows[Number(row.dataset.row)];
        closeAlertSheet();
        if (target) target.open();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAlertSheet();
    // Bars are focusable so the drill-down is reachable without a pointer.
    if (e.key === 'Enter' || e.key === ' ') {
      const bar = e.target.closest?.('[data-dash-bucket]');
      if (bar) {
        e.preventDefault();
        openBucketDrill(
          bar.dataset.dashBucket,
          bar.dataset.dashTo,
          bar.dataset.dashLabel || '',
          bar.dataset.dashSeries || '',
        );
      }
    }
  });

  function agingPanel() {
    // Receivables split into age bands, measured from each invoice's due date.
    const bands = [
      { key: 'current', label: L('غير مستحقة بعد', 'Not yet due'), short: L('لم تستحق', 'Current'), test: (d) => d <= 0 },
      { key: '1-30', label: L('1 إلى 30 يوم', '1 to 30 days'), short: '1-30', test: (d) => d > 0 && d <= 30 },
      { key: '31-60', label: L('31 إلى 60 يوم', '31 to 60 days'), short: '31-60', test: (d) => d > 30 && d <= 60 },
      { key: '61-90', label: L('61 إلى 90 يوم', '61 to 90 days'), short: '61-90', test: (d) => d > 60 && d <= 90 },
      { key: '90+', label: L('أكثر من 90 يوم', 'Over 90 days'), short: L('+90', '+90'), test: (d) => d > 90 },
    ];
    const from = periodStart(), to = periodEnd();
    const asOf = new Date(to + 'T12:00:00');
    const totals = new Map(bands.map((b) => [b.key, 0]));
    postedDocs()
      .filter((d) => d.t === 'sale' && (!from || d.date >= from) && (!to || d.date <= to))
      .forEach((d) => {
        const remaining = remainingOf(d);
        if (remaining <= 0.005) return;
        const due = d.due || d.date;
        const days = Math.floor((asOf - new Date(due + 'T12:00:00')) / 86400000);
        const band = bands.find((b) => b.test(days)) || bands[bands.length - 1];
        totals.set(band.key, (totals.get(band.key) || 0) + remaining);
      });
    const rows = bands.map((b) => ({ label: b.label, short: b.short, value: totals.get(b.key) || 0 }));
    const total = rows.reduce((s, r) => s + r.value, 0);
    return panel(
      L('أعمار الذمم المدينة', 'Receivables aging'),
      L('من تاريخ الاستحقاق', 'From the due date'),
      total > 0.005
        ? agingChart(rows, total, L('أعمدة أعمار الذمم المدينة', 'Receivables aging columns'))
        : `<p class="dash-empty">${esc(L('لا توجد أرصدة عملاء مفتوحة.', 'No open customer balances.'))}</p>`,
    );
  }

  function fact(label, value, tone) {
    return `<li><span>${esc(label)}</span><b dir="ltr"${tone ? ` class="dash-${tone}"` : ''}>${esc(value)}</b></li>`;
  }

  function productionPanel() {
    const from = periodStart(), to = periodEnd();
    const orders = workOrders();
    const count = (st) => orders.filter((o) => Number(o.st) === st).length;
    const inWindow = (m) => (!from || m.d >= from) && (!to || m.d <= to);
    const sum = (kind) =>
      movements()
        .filter((m) => m.kind === kind && inWindow(m))
        .reduce((s, m) => s + Math.abs(Number(m.val) || 0), 0);
    const consumed = sum('production_issue');
    const produced = sum('production_receipt');
    const margin = produced - consumed;
    const money = (v) => (hideNumbers() ? '—' : mf(v) + ' ج.م');

    return panel(
      L('الإنتاج', 'Production'),
      L('أوامر وخامات الفترة', 'Orders and materials for the period'),
      '<ul class="dash-facts">' +
        fact(L('أوامر مكتملة', 'Completed orders'), nf(count(2))) +
        fact(L('قيد التنفيذ', 'In progress'), nf(count(1))) +
        fact(L('جديدة', 'New'), nf(count(0))) +
        fact(L('خامات مستهلكة', 'Materials consumed'), money(consumed)) +
        fact(L('منتجات مستلمة', 'Goods received'), money(produced)) +
        fact(L('فرق التكلفة', 'Cost difference'), money(margin), margin >= 0 ? 'ok' : 'warn') +
        '</ul>',
    );
  }

  function recentPanel() {
    const rows = [
      ...docs().map((d) => ({
        ts: d.ts || 0, date: d.date,
        type: (typeof TN !== 'undefined' && TN[d.t]) || L('فاتورة', 'Invoice'),
        ref: d.no, party: typeof pn === 'function' ? pn(d.pid) : '',
        amount: Number(d.total) || 0, source: 'doc', id: d.id,
      })),
      ...((typeof S !== 'undefined' && S.vch) || []).map((v) => ({
        ts: v.ts || 0, date: v.date,
        type: v.title || (v.dir === 'in' ? L('سند قبض', 'Receipt') : L('سند دفع', 'Payment')),
        ref: v.no, party: v.who || '', amount: Number(v.total) || 0,
        source: 'vch', id: v.id,
      })),
    ].sort((a, b) => b.ts - a.ts).slice(0, 8);

    const body = rows.map((r) =>
      '<tr role="button" tabindex="0" data-open-source="' + esc(r.source) +
      '" data-open-id="' + esc(r.id) + '" aria-label="' + esc(r.type + " " + (r.ref || "")) + '">' +
      '<td data-label="' + esc(L('التاريخ','Date')) + '">' + esc(dayFmt(r.date)) + '</td>' +
      '<td data-label="' + esc(L('النوع','Type')) + '">' + esc(r.type) + '</td>' +
      '<td data-label="' + esc(L('المرجع','Reference')) + '" dir="ltr">' + esc(r.ref || '') + '</td>' +
      '<td data-label="' + esc(L('الطرف','Party')) + '">' + esc(r.party || '—') + '</td>' +
      '<td data-label="' + esc(L('المبلغ','Amount')) + '" dir="ltr" class="dash-amount">' +
      (hideNumbers() ? '—' : mf(r.amount) + ' ج.م') + '</td>' +
      '<td class="mf-home-recent-open" aria-hidden="true"></td></tr>'
    ).join('');

    const labels = {
      date: L('التاريخ','Date'), type: L('النوع','Type'), ref: L('المرجع','Reference'),
      party: L('الطرف','Party'), amount: L('المبلغ','Amount'), details: L('التفاصيل','Details'),
    };
    const table = window.factoryRecentActivityTable
      ? window.factoryRecentActivityTable(body, L('لا توجد حركات مسجلة بعد.','No activity recorded yet.'), labels)
      : '<div class="factory-table-scroll"><table class="l dash-table"><tbody>' + body + '</tbody></table></div>';
    return '<section class="card dash-card mf-home-recent"><div class="factory-panel-head">' +
      '<b>' + esc(L('أحدث الحركات','Latest activity')) + '</b><span>' +
      esc(L('الأحدث أولاً','Newest first')) + '</span></div>' + table + '</section>';
  }

  function panel(title, subtitle, body) {
    return (
      '<section class="card dash-card">' +
      `<div class="factory-panel-head"><b>${esc(title)}</b><span>${esc(subtitle)}</span></div>` +
      body +
      '</section>'
    );
  }

  /* ---------- screen ---------- */

  function dashboardHtml() {
    if (!accts().length && !docs().length) {
      const header =
        typeof ph === 'function'
          ? ph(L('لوحة المعلومات', 'Dashboard'))
          : '<div class="ph"><h2>لوحة المعلومات</h2></div>';
      return (
        header +
        `<section class="card dash-card"><p class="dash-empty">${esc(
          L('لا توجد بيانات بعد. أضف حساباتك وفواتيرك لتظهر المؤشرات هنا.', 'No data yet. Add your accounts and invoices to populate the dashboard.'),
        )}</p></section>`
      );
    }

    const sp = salesPurchasesSeries();
    const cash = cashSeries();
    const exp = expenseRows();
    const tops = topItemRows();
    const byClass = purchasesByWarehouseClass();

    const salesTotal = sp.series[0].values.reduce((a, b) => a + b, 0);
    const purchaseTotal = sp.series[1].values.reduce((a, b) => a + b, 0);
    const mfgTotal = sp.series[2].values.reduce((a, b) => a + b, 0);
    const bestIndex = sp.series[0].values.indexOf(Math.max(...sp.series[0].values));
    const bestBucket = sp.buckets[bestIndex];
    const bestName = bestBucket ? bestBucket.tip || `${bestBucket.label} ${bestBucket.year}` : '';
    // The columns are days, weeks or months depending on the period length, so
    // the caption cannot keep calling the best column a month.
    const bestUnit = sp.buckets.length && sp.buckets[0].tip && /^\d/.test(sp.buckets[0].tip)
      ? L('أعلى فترة مبيعات', 'Best sales period')
      : L('أعلى شهر مبيعات', 'Best sales month');

    const spCaption =
      salesTotal || purchaseTotal || mfgTotal
        ? L(
            `الفترة المحددة: مبيعات ${mf(salesTotal)} ج.م، مشتريات ${mf(purchaseTotal)} ج.م، تصنيع ${mf(mfgTotal)} ج.م. ${bestUnit}: ${bestName}.`,
            `Selected period: sales ${mf(salesTotal)} EGP, purchases ${mf(purchaseTotal)} EGP, manufacturing ${mf(mfgTotal)} EGP. ${bestUnit}: ${bestName}.`,
          )
        : L('لا توجد فواتير أو أوامر إنتاج في الفترة المحددة.', 'No invoices or work orders in the selected period.');

    const cashNow = cash.values[cash.values.length - 1] || 0;
    const cashBeforeDate = cash.buckets.length ? new Date(cash.buckets[0].from + 'T12:00:00') : null;
    if (cashBeforeDate) cashBeforeDate.setDate(cashBeforeDate.getDate() - 1);
    const cashBefore = cashBeforeDate ? cashAt(isoDay(cashBeforeDate)) : 0;
    const cashDelta = cashNow - cashBefore;
    const cashCaption = L(
      `النقدية والبنوك الآن ${mf(cashNow)} ج.م، ${cashDelta >= 0 ? 'بزيادة' : 'بانخفاض'} ${mf(Math.abs(cashDelta))} ج.م عن بداية الفترة المعروضة.`,
      `Cash and banks now ${mf(cashNow)} EGP, ${cashDelta >= 0 ? 'up' : 'down'} ${mf(Math.abs(cashDelta))} EGP from the start of the shown period.`,
    );

    const header =
      typeof ph === 'function'
        ? ph(
            L('لوحة المعلومات', 'Dashboard'),
            /* Arabic reads right to left, so the arrow must point left to
               travel from the start date to the end date on screen. */
            `<span class="mu" dir="rtl">${esc(L('الفترة', 'Period'))}: ${esc(dayFmt(periodStart() || L('البداية', 'start')))} ← ${esc(dayFmt(periodEnd()))}</span>`,
          )
        : '';

    // Each block is a movable unit so the layout can be reordered from Settings.
    const blocks = dashBlocks(sp, cash, exp, tops, byClass, spCaption, cashCaption);
    const order = dashOrder(blocks);
    const visible = order.filter((key) => blocks[key] && dashLayout()[key] !== 'hidden');

    return (
      header +
      periodBar() +
      kpiGrid() +
      '<div class="dash-grid">' +
      visible.map((key) => blocks[key]).join('') +
      '</div>'
    );
  }

  /* ---------- layout preferences ---------- */

  const DASH_BLOCK_TITLES = {
    sales: ['المبيعات والمشتريات والتصنيع', 'Sales, purchases and manufacturing'],
    warehouses: ['المشتريات حسب نوع المخزن', 'Purchases by warehouse type'],
    cash: ['حركة النقدية والبنوك', 'Cash and bank movement'],
    expenses: ['أين تذهب المصروفات', 'Where expenses go'],
    items: ['الأصناف الأكثر بيعًا', 'Best-selling items'],
    aging: ['أعمار الأرصدة', 'Balance aging'],
    production: ['الإنتاج', 'Production'],
    alerts: ['تنبيهات', 'Alerts'],
    recent: ['أحدث الحركات', 'Latest transactions'],
  };

  function dashLayout() {
    try {
      return readDashPrefs().dashLayout || {};
    } catch (_) {
      return {};
    }
  }

  function dashOrder(blocks) {
    const keys = Object.keys(blocks || DASH_BLOCK_TITLES);
    let saved = [];
    try {
      saved = readDashPrefs().dashOrder || [];
    } catch (_) {}
    const kept = Array.isArray(saved) ? saved.filter((key) => keys.includes(key)) : [];
    return [...kept, ...keys.filter((key) => !kept.includes(key))];
  }

  function dashBlocks(sp, cash, exp, tops, byClass, spCaption, cashCaption) {
    return {
      sales: panel(
        L('المبيعات والمشتريات والتصنيع', 'Sales, purchases and manufacturing'),
        L('الفترة المحددة · الأقدم على اليسار', 'Selected period · oldest on the left'),
        legend(sp.series) +
          columnsChart(sp.buckets, sp.series, L('أعمدة المبيعات والمشتريات والتصنيع', 'Sales, purchases and manufacturing columns')) +
          `<p class="dash-insight">${esc(spCaption)}</p>`,
      ),
      warehouses: panel(
        L('المشتريات حسب نوع المخزن', 'Purchases by warehouse type'),
        L('منتجات نهائية · مواد خام · مستلزمات', 'Finished goods · raw materials · supplies'),
        byClass.total > 0.005
          ? donutChart(byClass.groups, byClass.total, L('توزيع المشتريات حسب نوع المخزن', 'Purchases split by warehouse type'), L('مشتريات')) +
            `<details class="dash-details"><summary>${esc(L('تفصيل كل مخزن', 'Breakdown per warehouse'))}</summary>${hbars(byClass.detail, byClass.total)}</details>`
          : `<p class="dash-empty">${esc(L('لا توجد فواتير شراء في الفترة المحددة.', 'No purchase invoices in the selected period.'))}</p>`,
      ),
      cash: panel(
        L('حركة النقدية والبنوك', 'Cash and bank movement'),
        L('رصيد آخر كل شهر', 'Balance at each month end'),
        areaChart(cash.buckets, cash.values, L('خط رصيد النقدية', 'Cash balance line'), 'var(--pr)') +
          `<p class="dash-insight">${esc(cashCaption)}</p>`,
      ),
      expenses: panel(
        L('أين تذهب المصروفات', 'Where expenses go'),
        L('أكبر 5 حسابات مصروفات للفترة', 'Top 5 expense accounts for the period'),
        donutChart(exp.rows, exp.total, L('توزيع المصروفات', 'Expense split'), L('مصروفات')),
      ),
      items: panel(
        L('الأصناف الأكثر بيعًا', 'Best-selling items'),
        L('بالكمية للفترة المحددة', 'By quantity for the selected period'),
        donutChart(tops, 0, L('توزيع الكميات المبيعة على الأصناف', 'Sold quantity split by item'), L('كمية'), qf),
      ),
      aging: agingPanel(),
      production: productionPanel(),
      alerts: alertsPanel(),
      recent: recentPanel(),
    };
  }

  /** Layout controls for the Settings screen. */
  window.factoryDashLayout = {
    titles: DASH_BLOCK_TITLES,
    order: () => dashOrder(DASH_BLOCK_TITLES),
    layout: dashLayout,
    setOrder(keys) {
      const prefs = readDashPrefs();
      prefs.dashOrder = keys.filter((key) => key in DASH_BLOCK_TITLES);
      writeDashPrefs(prefs);
    },
    setVisible(key, visible) {
      const prefs = readDashPrefs();
      prefs.dashLayout = prefs.dashLayout || {};
      prefs.dashLayout[key] = visible ? 'shown' : 'hidden';
      writeDashPrefs(prefs);
    },
    reset() {
      const prefs = readDashPrefs();
      delete prefs.dashOrder;
      delete prefs.dashLayout;
      writeDashPrefs(prefs);
    },
    /* The ten KPI tiles are configured individually on the display-order screen,
       so they get their own order/hidden maps next to the block-level ones. */
    kpiTitles: DASH_KPI_TITLES,
    kpis: () => dashKpiOrder(Object.keys(DASH_KPI_TITLES)),
    kpiVisible: (key) => dashKpiShown(key),
    moveKpi(key, dir) {
      const order = dashKpiOrder(Object.keys(DASH_KPI_TITLES));
      const i = order.indexOf(key), j = i + Number(dir);
      if (i < 0 || j < 0 || j >= order.length) return;
      order.splice(j, 0, order.splice(i, 1)[0]);
      const prefs = readDashPrefs();
      prefs.dashKpiOrder = order;
      writeDashPrefs(prefs);
    },
    /* A drop writes the entire order in one go, unlike moveKpi's one step. */
    setKpiOrder(keys) {
      const prefs = readDashPrefs();
      prefs.dashKpiOrder = (keys || []).filter((key) => key in DASH_KPI_TITLES);
      writeDashPrefs(prefs);
    },
    setKpiVisible(key, visible) {
      const prefs = readDashPrefs();
      prefs.dashKpiLayout = prefs.dashKpiLayout || {};
      prefs.dashKpiLayout[key] = visible ? 'shown' : 'hidden';
      writeDashPrefs(prefs);
    },
    resetKpis() {
      const prefs = readDashPrefs();
      delete prefs.dashKpiOrder;
      delete prefs.dashKpiLayout;
      writeDashPrefs(prefs);
    },
  };

  function install() {
    if (typeof SCR === 'undefined' || typeof T === 'undefined') return false;
    if (typeof SCR.dash === 'function') return true;

    // data-* attributes always read back as strings, but the records they point
    // at are keyed by number, so normalise at the boundary: a string id silently
    // matched nothing (or the wrong row) inside the numeric lookups.
    function coerceRowId(value) {
      const text = String(value ?? '').trim();
      if (!text) return value;
      const num = Number(text);
      return Number.isFinite(num) && String(num) === text ? num : value;
    }

    SCR.dash = dashboardHtml;
    wirePeriodBar();

    // The dashboard sits first in the sidebar, right above the summary.
    const label = L('لوحة المعلومات', 'Dashboard');
    if (!T.some((t) => t[0] === 'dash')) T.unshift(['dash', typeof ico === 'function' ? ico('dashboard') : '', label]);
    if (typeof N !== 'undefined') N.dash = label;
    if (typeof CLOUD_SCREEN_PERMISSIONS !== 'undefined') CLOUD_SCREEN_PERMISSIONS.dash = null;

    // the sidebar module may have rendered before this DOM-ready install
    // runs. Rebuild it now that the dashboard screen has been registered.
    if (typeof nav === 'function') nav();

    document.addEventListener('click', (e) => {
      const bar = e.target.closest?.('[data-dash-bucket]');
      if (bar) {
        e.preventDefault();
        openBucketDrill(
          bar.dataset.dashBucket,
          bar.dataset.dashTo,
          bar.dataset.dashLabel || '',
          bar.dataset.dashSeries || '',
        );
        return;
      }
      const opener = e.target.closest?.('[data-dash-open]');
      if (opener) {
        e.preventDefault();
        const source = opener.dataset.dashOpen;
        const id = coerceRowId(opener.dataset.dashOpenId);
        if (source === 'mv' && typeof viewStockMovement === 'function') viewStockMovement(id);
        else if (typeof openRef === 'function') openRef(source, id);
        return;
      }
      if (e.target.closest?.('[data-dash-back]')) {
        e.preventDefault();
        if (typeof cl === 'function') cl();
        return;
      }
      const alertBtn = e.target.closest('[data-alert]');
      if (alertBtn) {
        e.preventDefault();
        openAlertSheet(alertBtn.dataset.alert);
        return;
      }
      const target = e.target.closest('[data-dash-go]');
      if (target) {
        e.preventDefault();
        if (typeof go === 'function') go(target.dataset.dashGo);
        return;
      }
      const row = e.target.closest?.('.dash-table tr[data-open-source]');
      if (row && typeof openRef === 'function') openRef(row.dataset.openSource, coerceRowId(row.dataset.openId));
    });

    document.addEventListener('keydown', (e) => {
      const row = e.target.closest?.('.dash-table tr[data-open-source]');
      if (row && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (typeof openRef === 'function') openRef(row.dataset.openSource, coerceRowId(row.dataset.openId));
      }
    });

    return true;
  }

  /* The summary screen shows the same alerts as a compact strip, so it reuses
     these helpers instead of duplicating the overdue/low-stock rules. */
  window.factoryAlertCards = function () {
    const list = [];
    const sales = overdueDocs('sale');
    const purchases = overdueDocs('pur');
    const low = lowStockItems();
    const orders = workOrders().filter((o) => Number(o.st) !== 2);
    if (sales.length) {
      const sum = sales.reduce((a, d) => a + remainingOf(d), 0);
      list.push(alertCard(L('فواتير بيع متأخرة', 'Overdue sales invoices'), sales.length,
        esc(L(`إجمالي المتبقي ${mf(sum)} ج.م`, `Outstanding ${mf(sum)} EGP`)), 'warn', 'overdue-sales'));
    }
    if (purchases.length) {
      const sum = purchases.reduce((a, d) => a + remainingOf(d), 0);
      list.push(alertCard(L('فواتير شراء متأخرة', 'Overdue purchase invoices'), purchases.length,
        esc(L(`إجمالي المتبقي ${mf(sum)} ج.م`, `Outstanding ${mf(sum)} EGP`)), 'warn', 'overdue-purchases'));
    }
    if (low.length) {
      list.push(alertCard(L('أصناف عند حد الطلب', 'Items at reorder point'), low.length,
        esc(low.slice(0, 3).map((i) => i.name).join(' · ')), 'warn', 'low-stock'));
    }
    if (orders.length) {
      list.push(alertCard(L('أوامر إنتاج مفتوحة', 'Open work orders'), orders.length,
        esc(orders.slice(0, 3).map((o) => o.no).join(' · ')), '', 'open-orders'));
    }
    return list;
  };
  window.factoryOpenAlert = openAlertSheet;

  // app.js and the screen modules run before this file, so the screen registry is ready.
  function boot() {
    if (!install()) {
      window.addEventListener('factory-database-ready', install, { once: true });
      return;
    }
    // the dashboard screen module loads after app.js, so the summary is repainted here
    // to pick up the alert strip on first load.
    if (typeof CUR !== 'undefined' && CUR && CUR.kind === 'screen' && typeof render === 'function') {
      if (CUR.sid === 'dash' || CUR.sid === 'home') render();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
