/* MS-Factory frontend.
 *
 * Single-page, hash-routed, no build step: the whole app is one ES module so it
 * can be served straight from /static and installed as a PWA. Structure:
 *   store    — tokens, session, cached lookups
 *   api      — fetch wrapper with auth, refresh-on-401 and error normalisation
 *   ui       — tiny DOM helpers (el, fmt, toast, sheet)
 *   screens  — one render function per route
 */

// ---------------------------------------------------------------- store

const STORAGE_KEY = "msfactory.session";

/* Client mirror of the server's ROLE_PERMISSIONS (app/core/permissions.py), in
   the dot form the client uses. "*" means every permission. */
const CLIENT_PERMISSIONS = {
  owner: "*",
  admin: "*",
  accountant: new Set([
    "account.manage", "contact.view", "contact.manage", "item.view", "item.manage",
    "warehouse.manage", "stock.view", "stock.manage", "production.view", "production.manage",
    "invoice.view", "invoice.manage", "payment.view", "payment.manage", "journal.manage",
    "report.view", "period.manage", "audit.view",
  ]),
  sales: new Set([
    "contact.view", "contact.manage", "item.view", "stock.view", "invoice.view",
    "invoice.manage", "payment.view", "report.view",
  ]),
  storekeeper: new Set([
    "item.view", "item.manage", "warehouse.manage", "stock.view", "stock.manage",
    "production.view", "production.manage", "contact.view", "report.view",
  ]),
  viewer: new Set([
    "contact.view", "item.view", "stock.view", "production.view", "invoice.view",
    "payment.view", "report.view",
  ]),
  customer: new Set(),
};

const store = {
  session: null,
  user: null,
  memberships: [],
  companyId: null,
  cache: { accounts: null, contacts: null, settings: null, inventory: null },

  load() {
    try {
      this.session = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      this.session = null;
    }
    return this.session;
  },

  save(session) {
    this.session = session;
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  },

  get accessToken() {
    return this.session?.access_token || null;
  },

  get company() {
    return this.memberships.find((m) => m.company.id === this.companyId)?.company || null;
  },

  get role() {
    return this.memberships.find((m) => m.company.id === this.companyId)?.role || "";
  },

  can(action) {
    const role = this.role;
    // Mirrors ROLE_PERMISSIONS on the server, in the dot form the client uses
    // ("invoice.manage", not "invoice:manage"). The server is still the
    // authority; this only hides controls a role can never use, so a rejected
    // click is not the first sign of a missing permission.
    const perms = CLIENT_PERMISSIONS[role];
    if (!perms) return false;
    return perms === "*" || perms.has(action);
  },

  reset() {
    this.user = null;
    this.memberships = [];
    this.companyId = null;
    this.cache = { accounts: null, contacts: null, settings: null, inventory: null };
    this.save(null);
  },
};

// ---------------------------------------------------------------- api

class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshing = null;

/* Where the API lives. Served by FastAPI this is the relative path; on a static
   host the backend is elsewhere, so the deploy supplies an absolute base. */
const API_BASE =
  (typeof window !== "undefined" && window.MSFACTORY_CONFIG && window.MSFACTORY_CONFIG.apiBase) ||
  "/api/v1";

async function api(path, { method = "GET", body, headers = {}, raw = false } = {}) {
  const requestHeaders = { ...headers };
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
  if (store.accessToken) requestHeaders.Authorization = `Bearer ${store.accessToken}`;
  if (store.companyId) requestHeaders["X-Company-Id"] = String(store.companyId);

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // A single in-flight refresh is shared by all concurrent 401s.
  if (response.status === 401 && store.session?.refresh_token && !path.startsWith("/auth/")) {
    refreshing =
      refreshing ||
      fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: store.session.refresh_token }),
      })
        .then(async (res) => {
          if (!res.ok) throw new ApiError("انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى", 401, "session_expired");
          store.save(await res.json());
          return true;
        })
        .finally(() => {
          refreshing = null;
        });

    await refreshing;
    return api(path, { method, body, headers, raw });
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail;
    const message =
      (typeof detail === "string" && detail) ||
      detail?.message ||
      (Array.isArray(detail) && detail[0]?.msg) ||
      "حدث خطأ غير متوقع";
    const code = detail?.code || (Array.isArray(detail) ? "validation_error" : "error");
    throw new ApiError(message, response.status, code);
  }
  return raw ? response : payload;
}

/** Deterministic idempotency key so a retried submit cannot double-post. */
function idempotencyKey(prefix, payload) {
  const seed = `${prefix}:${store.companyId}:${JSON.stringify(payload)}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return `${prefix}-${Math.abs(hash).toString(36)}`;
}

// ---------------------------------------------------------------- ui helpers

export const el = (html) => {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
};

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const CURRENCY = { EGP: "ج.م", SAR: "ر.س", AED: "د.إ", USD: "$", EUR: "€" };

/** Privacy mode masks every amount on screen, for showing the app to someone. */
let privacyMode = false;

export function setPrivacyMode(on) {
  privacyMode = Boolean(on);
  document.documentElement.dataset.privacy = privacyMode ? "on" : "off";
  try {
    localStorage.setItem("msfactory.privacy", privacyMode ? "1" : "0");
  } catch {
    /* storage may be blocked; the mask still applies this session */
  }
}

export function isPrivacyMode() {
  return privacyMode;
}

export function money(value, currency) {
  if (privacyMode) return "•••••";
  const amount = Number(value ?? 0);
  // Latin digits (1234, not ١٢٣٤) while the currency symbol stays Arabic.
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  const symbol = CURRENCY[currency || store.company?.base_currency || "EGP"] || "";
  return `${amount < 0 ? "-" : ""}${formatted} ${symbol}`.trim();
}

export function date(value) {
  if (!value) return "—";
  const parsed = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(value);
  // Arabic month name, Latin digits: 18 نوفمبر 2026.
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Date and clock time, e.g. "18 نوفمبر 2026، 10:42 ص". */
export function dateTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function toast(message, kind = "") {
  const node = document.getElementById("toast");
  node.textContent = message;
  node.className = `toast toast--show ${kind ? `toast--${kind}` : ""}`;
  clearTimeout(node._timer);
  node._timer = setTimeout(() => {
    node.className = "toast";
  }, kind === "error" ? 4200 : 2600);
}

const STATUS_LABELS = {
  draft: "مسودة",
  issued: "صادرة",
  sent: "مرسلة",
  paid: "مدفوعة",
  partially_paid: "مدفوعة جزئياً",
  void: "ملغاة",
  overdue: "متأخرة",
};

export const statusLabel = (status) => STATUS_LABELS[status] || status;
export const statusBadge = (status) =>
  `<span class="badge badge--${escapeHtml(status)}">${escapeHtml(statusLabel(status))}</span>`;

// Document kinds that are returns (credit notes) rather than invoices. A return
// mirrors the invoice it reverses, so the UI treats it read-only: it is fixed
// by another return, not by editing or voiding it.
export const RETURN_KINDS = ["sales_return", "purchase_return"];

export function spinner() {
  return '<div class="spinner" role="status" aria-label="جارٍ التحميل"></div>';
}

export function emptyState(icon, title, text) {
  return `<div class="empty"><span class="empty__icon">${icon}</span>
    <div class="empty__title">${escapeHtml(title)}</div>
    <div class="empty__text">${escapeHtml(text)}</div></div>`;
}

/** Bind a consistent, forgiving search box to the visible rows of a list screen. */
function bindListSearch(root) {
  const input = root?.querySelector("[data-list-search]");
  if (!input) return;
  const rows = [...root.querySelectorAll("[data-search-row]")];
  const empty = root.querySelector("[data-search-empty]");
  const normalize = (value) => String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase("ar")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي");
  input.addEventListener("input", () => {
    const term = normalize(input.value.trim());
    let visible = 0;
    rows.forEach((row) => {
      const match = !term || normalize(row.textContent).includes(term);
      row.hidden = !match;
      if (match) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
  });
}

/**
 * Shared accessible dialog behavior for sheets and confirmations:
 * keyboard dismissal, a contained tab sequence, scroll locking and focus return.
 */
function activateDialog(backdrop, panel, initialFocus, onEscape) {
  const previousFocus = document.activeElement;
  const previousOverflow = document.body.style.overflow;
  let closed = false;

  const focusable = () => [...panel.querySelectorAll(
    'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
  )].filter((node) => !node.hidden && node.getClientRects().length > 0);

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKeydown, true);
    backdrop.remove();
    document.body.style.overflow = previousOverflow;
    if (previousFocus?.isConnected && typeof previousFocus.focus === "function") {
      previousFocus.focus({ preventScroll: true });
    }
  };

  function onKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (onEscape) onEscape();
      else close();
      return;
    }
    if (event.key !== "Tab") return;
    const nodes = focusable();
    if (!nodes.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  panel.setAttribute("tabindex", "-1");
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onKeydown, true);
  document.body.appendChild(backdrop);
  (initialFocus || focusable()[0] || panel).focus({ preventScroll: true });
  return close;
}

/** Bottom sheet used for create/edit forms on mobile and desktop. */
export function openSheet(title, contentNode) {
  const titleId = `sheet-title-${Math.random().toString(36).slice(2)}`;
  const backdrop = el(`<div class="sheet-backdrop">
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <div class="sheet__handle" aria-hidden="true"></div>
      <div class="sheet__header">
        <h2 class="sheet__title" id="${titleId}">${escapeHtml(title)}</h2>
        <button class="icon-btn sheet__close" type="button" data-sheet-close aria-label="إغلاق النافذة" title="إغلاق">✕</button>
      </div>
    </section>
  </div>`);
  const sheet = backdrop.querySelector(".sheet");
  sheet.appendChild(contentNode);
  const firstField = sheet.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
  let close;
  close = activateDialog(backdrop, sheet, firstField || sheet.querySelector("[data-sheet-close]"));
  sheet.querySelector("[data-sheet-close]").addEventListener("click", close);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close();
  });
  return close;
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    const titleId = `confirm-title-${Math.random().toString(36).slice(2)}`;
    const messageId = `confirm-message-${Math.random().toString(36).slice(2)}`;
    const backdrop = el(`<div class="sheet-backdrop">
      <section class="sheet sheet--confirm" role="dialog" aria-modal="true"
        aria-labelledby="${titleId}" aria-describedby="${messageId}">
        <div class="sheet__handle" aria-hidden="true"></div>
        <h2 class="sheet__title" id="${titleId}">تأكيد الإجراء</h2>
        <p class="sheet__message" id="${messageId}">${escapeHtml(message)}</p>
        <div class="sheet__actions">
          <button class="btn btn--ghost" type="button" data-no>إلغاء</button>
          <button class="btn btn--danger" type="button" data-yes>تأكيد</button>
        </div>
      </section>
    </div>`);
    const panel = backdrop.querySelector(".sheet");
    let settled = false;
    let close;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      close?.();
      resolve(value);
    };
    close = activateDialog(backdrop, panel, panel.querySelector("[data-no]"), () => finish(false));
    backdrop.querySelector("[data-no]").addEventListener("click", () => finish(false));
    backdrop.querySelector("[data-yes]").addEventListener("click", () => finish(true));
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) finish(false);
    });
  });
}

// ---------------------------------------------------------------- app shell

const app = document.getElementById("app");

/* Sections shown in the sidebar, in the order the old app lists them.
   ``perm`` is the permission a role must hold for the link to appear; links
   without one are visible to everyone. The server enforces the same rules, so
   this only keeps the menu honest for the role in use. */
const NAV_SECTIONS = [
  { href: "#/dashboard", icon: "⌂", label: "الملخص" },
  { href: "#/accounts", icon: "▤", label: "الحسابات النقدية والبنوك" },
  { href: "#/contacts", icon: "♙", label: "العملاء والموردون" },
  { href: "#/payments", icon: "↙", label: "المقبوضات والمدفوعات" },
  { href: "#/invoices", icon: "▧", label: "الفواتير" },
  { href: "#/inventory", icon: "◇", label: "الأصناف والمخازن" },
  { href: "#/production", icon: "⚙", label: "أوامر الإنتاج" },
  { href: "#/ledger", icon: "☷", label: "شجرة الحسابات" },
  { href: "#/reports", icon: "▥", label: "التقارير" },
  { href: "#/statements", icon: "▧", label: "القوائم المالية" },
  { href: "#/journal", icon: "≡", label: "قيود اليومية" },
  { href: "#/team", icon: "♙", label: "الموظفون والصلاحيات", perm: "user.manage" },
  { href: "#/assistant", icon: "✦", label: "المساعد الذكي" },
  { href: "#/timeline", icon: "◷", label: "السجل الزمني", perm: "audit.view" },
  { href: "#/settings", icon: "⚙", label: "الإعدادات", perm: "settings.manage" },
];

function currentSegment() {
  return (location.hash || "#/dashboard").replace(/^#\//, "").split(/[/?]/)[0];
}

function sidebar() {
  const segment = currentSegment();
  const links = NAV_SECTIONS.filter((item) => !item.perm || store.can(item.perm)).map((item) => {
    const target = item.href.replace(/^#\//, "");
    const active = segment === target || (segment === "" && target === "dashboard");
    return `<a class="sidebar__link" href="${item.href}" ${active ? 'aria-current="page"' : ""}>
      <span class="sidebar__icon">${item.icon}</span><span>${escapeHtml(item.label)}</span></a>`;
  }).join("");
  return el(`<aside class="sidebar" aria-label="أقسام البرنامج">
    <div class="sidebar__brand"><span class="sidebar__mark">MS</span><span>MS-Factory</span></div>
    <nav class="sidebar__nav">${links}</nav>
    <div class="sidebar__footer">
      <div class="sidebar__user">${escapeHtml(store.user?.full_name || store.user?.email || "")}</div>
      <button class="sidebar__logout" type="button" data-logout>خروج</button>
    </div>
  </aside>`);
}

function toggleSidebar(open) {
  const node = app.querySelector(".sidebar");
  const overlay = app.querySelector(".sidebar-overlay");
  const trigger = app.querySelector("[data-toggle-sidebar]");
  if (!node) return;
  const next = open ?? !node.classList.contains("is-open");
  node.classList.toggle("is-open", next);
  overlay?.classList.toggle("is-open", next);
  trigger?.setAttribute("aria-expanded", String(next));
  if (next) node.querySelector(".sidebar__link")?.focus({ preventScroll: true });
  else trigger?.focus({ preventScroll: true });
}

function setScreen(content, { appbar: topbar, tabbar: bottomNav, plain } = {}) {
  app.innerHTML = "";
  const skipLink = el('<a class="skip-link" href="#main-content">تخطي إلى المحتوى</a>');
  skipLink.addEventListener("click", (event) => {
    event.preventDefault();
    const target = app.querySelector("#main-content");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  app.appendChild(skipLink);
  // Auth screens are a single centred column: no sidebar, no drawer, no nav.
  if (!plain) app.appendChild(sidebar());
  const column = el(`<div class="content"></div>`);
  if (topbar) column.appendChild(topbar);
  const screen = el(`<main class="screen${plain ? " screen--plain" : ""}" id="main-content" tabindex="-1"></main>`);
  if (typeof content === "string") screen.innerHTML = content;
  else screen.appendChild(content);
  column.appendChild(screen);
  app.appendChild(column);
  if (!plain) {
    app.appendChild(el(`<div class="sidebar-overlay" data-close-sidebar></div>`));
    if (bottomNav) app.appendChild(bottomNav);
  }
}

function appbar({ title, subtitle, back, actions = "" }) {
  const dark = document.documentElement.dataset.theme === "dark";
  return el(`<header class="appbar">
    <button class="icon-btn appbar__menu" data-toggle-sidebar aria-label="القائمة" title="فتح القائمة" aria-expanded="false">☰</button>
    ${back ? `<button class="icon-btn" data-nav="${escapeHtml(back)}" aria-label="رجوع">→</button>` : ""}
    <h1 class="appbar__title">${escapeHtml(title)}
      ${subtitle ? `<span class="appbar__sub">${escapeHtml(subtitle)}</span>` : ""}</h1>
    ${actions}
    <button class="icon-btn" data-toggle-privacy aria-label="إخفاء الأرقام"
      title="${isPrivacyMode() ? "إظهار الأرقام" : "إخفاء الأرقام"}" aria-pressed="${isPrivacyMode()}">${isPrivacyMode() ? "🙈" : "👁"}</button>
    <button class="icon-btn" data-open-theme aria-label="ألوان البرنامج" title="ألوان البرنامج">🎨</button>
    <button class="icon-btn" data-toggle-dark aria-label="تبديل الوضع الليلي" title="تبديل الوضع الليلي">${dark ? "☀" : "☾"}</button>
  </header>`);
}

/** Small popover for picking the accent colour, mirroring the old app's picker. */
function openThemePicker() {
  const current = JSON.parse(localStorage.getItem("msfactory.theme") || "null")?.name || "teal";
  const swatches = Object.entries(THEME_PRESETS)
    .map(
      ([name, preset]) => `<button type="button" class="theme-choice" data-theme-choice="${name}"
        aria-pressed="${name === current}"><i class="theme-swatch" style="--swatch:${preset.color}"></i>${THEME_LABELS[name]}</button>`
    )
    .join("");
  const popover = el(`<div class="theme-popover" role="dialog" aria-label="ألوان البرنامج">
    <div class="theme-popover__head"><strong>ألوان البرنامج</strong>
      <button class="icon-btn" type="button" data-close-theme aria-label="إغلاق">✕</button></div>
    <div class="theme-options">${swatches}</div>
    <label class="theme-custom">لون مخصص
      <input type="color" id="custom-theme" value="${THEME_PRESETS[current].color}" /></label>
  </div>`);
  const close = () => popover.remove();
  popover.querySelector("[data-close-theme]").onclick = close;
  popover.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.onclick = () => {
      applyTheme(button.dataset.themeChoice);
      popover.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    };
  });
  popover.querySelector("#custom-theme").oninput = (event) => applyTheme("custom", event.target.value);
  document.body.appendChild(popover);
  setTimeout(() => {
    const away = (event) => {
      if (!popover.contains(event.target)) {
        close();
        document.removeEventListener("click", away, true);
      }
    };
    document.addEventListener("click", away, true);
  }, 0);
}

const THEME_LABELS = { teal: "تركواز", blue: "أزرق هادئ", green: "أخضر", purple: "بنفسجي", clay: "طوبي" };

/* Theme: an accent colour plus a light/dark mode, both remembered per browser.
   The accent only rewrites the brand tokens, so every component follows. */
const THEME_PRESETS = {
  teal: { color: "#0f766e", sidebar: "#1f2d3a" },
  blue: { color: "#315b8a", sidebar: "#1d2b3f" },
  green: { color: "#19764b", sidebar: "#20362c" },
  purple: { color: "#7650a1", sidebar: "#30253b" },
  clay: { color: "#b65a3a", sidebar: "#392923" },
};

function shadeBrand(hex) {
  // Derive the lighter/darker brand steps from one accent so the palette stays coherent.
  const c = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(c)) return;
  const mix = (i, factor) => {
    const v = parseInt(c.slice(i, i + 2), 16);
    return Math.round(factor > 1 ? v + (255 - v) * (factor - 1) : v * factor)
      .toString(16)
      .padStart(2, "0");
  };
  const root = document.documentElement.style;
  root.setProperty("--brand-700", hex);
  root.setProperty("--brand-600", `#${mix(0, 1.12)}${mix(2, 1.12)}${mix(4, 1.12)}`);
  root.setProperty("--brand-500", `#${mix(0, 1.3)}${mix(2, 1.3)}${mix(4, 1.3)}`);
  root.setProperty("--brand-200", `#${mix(0, 1.75)}${mix(2, 1.75)}${mix(4, 1.75)}`);
  root.setProperty("--brand-100", `#${mix(0, 1.9)}${mix(2, 1.9)}${mix(4, 1.9)}`);
  root.setProperty("--brand-50", `#${mix(0, 1.96)}${mix(2, 1.96)}${mix(4, 1.96)}`);
}

function applyTheme(name, color) {
  const preset = THEME_PRESETS[name];
  const accent = color || preset?.color || THEME_PRESETS.teal.color;
  shadeBrand(accent);
  document.documentElement.style.setProperty("--sidebar-bg", preset?.sidebar || "#1f2d3a");
  try {
    localStorage.setItem("msfactory.theme", JSON.stringify({ name, color: accent }));
  } catch {
    /* storage may be blocked in private mode; the theme still applies this session */
  }
}

function applyDarkMode(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  try {
    localStorage.setItem("msfactory.dark", dark ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function loadTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem("msfactory.theme") || "null");
    if (saved) applyTheme(saved.name, saved.color);
    applyDarkMode(localStorage.getItem("msfactory.dark") === "1");
    setPrivacyMode(localStorage.getItem("msfactory.privacy") === "1");
  } catch {
    /* ignore */
  }
}

const TABS = [
  { href: "#/dashboard", icon: "🏠", label: "الملخص" },
  { href: "#/invoices", icon: "🧾", label: "الفواتير" },
  { href: "#/payments", icon: "💵", label: "المقبوضات والمدفوعات" },
  { href: "#/production", icon: "🏭", label: "أوامر الإنتاج" },
  { href: "#/contacts", icon: "👥", label: "العملاء والموردون" },
  { href: "#/reports", icon: "📊", label: "التقارير" },
];

function tabbar() {
  const current = location.hash || "#/dashboard";
  return el(`<nav class="tabbar" aria-label="التنقل السريع">${TABS.map(
    (tab) => `<a class="tabbar__item" href="${tab.href}" ${current.startsWith(tab.href) ? 'aria-current="page"' : ""}>
        <span class="tabbar__icon">${tab.icon}</span><span>${tab.label}</span></a>`
  ).join("")}</nav>`);
}

/* Sub-tabs inside a section (sales vs purchases, customers vs suppliers…). The
   active tab is read from the hash query so a tab is linkable and survives a
   reload; clicking one rewrites the query and re-routes. */
function subTabs(group, tabs, active) {
  return `<div class="subtabs">${tabs
    .map(
      (tab) => `<button class="subtabs__btn" type="button" data-subtab="${group}:${tab.key}"
        aria-pressed="${tab.key === active}" ${tab.disabled ? "disabled" : ""}>${escapeHtml(tab.label)}</button>`
    )
    .join("")}</div>`;
}

/** The current value of a hash query parameter, e.g. #/invoices?view=purchases. */
function hashParam(name, fallback = "") {
  const query = (location.hash.split("?")[1] || "");
  return new URLSearchParams(query).get(name) || fallback;
}

/**
 * A from/to period filter for a list screen.
 *
 * The values live in the hash like the sub-tabs do, so a filtered list is
 * linkable and survives a reload. Blank fields send nothing: the server then
 * returns everything, which is the behaviour the screen had before the filter
 * existed.
 */
function periodFilter(group, start, end) {
  const active = Boolean(start || end);
  return `<div class="period-filter">
    <div class="period-filter__fields">
      <div class="field"><label class="field__label">من تاريخ</label>
        <input class="input" type="date" data-period="${group}:start" value="${escapeHtml(start)}" /></div>
      <div class="field"><label class="field__label">إلى تاريخ</label>
        <input class="input" type="date" data-period="${group}:end" value="${escapeHtml(end)}" /></div>
    </div>
    <button class="btn btn--ghost btn--sm" type="button" data-clear-period="${group}"
      ${active ? "" : "disabled"}>✕ مسح الفلتر</button>
  </div>`;
}

/**
 * Rewrite the hash query in place, keeping keys the caller did not name.
 *
 * A null value removes the key. Everything happens in one hash write, so the
 * screen re-renders once instead of once per field.
 */
function setHashQuery(changes) {
  const [path, query] = location.hash.split("?");
  const params = new URLSearchParams(query || "");
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const qs = params.toString();
  location.hash = `${path}${qs ? `?${qs}` : ""}`;
}

// ---------------------------------------------------------------- auth screens

/** The sign-in screen, with a way through to first-run registration. */
function renderAuth() {
  const view = el(`<div class="auth screen--plain">
    <div class="auth__logo">
      <div class="auth__mark">MS</div>
      <h1 class="auth__title">MS-Factory</h1>
      <p class="auth__sub">نظام إدارة المحاسبة والمخازن</p>
    </div>
    <form novalidate>
      <div class="field">
        <label class="field__label" for="email">البريد الإلكتروني</label>
        <input class="input" id="email" name="email" type="email" inputmode="email" dir="ltr"
          autocomplete="username" required placeholder="you@company.com" />
      </div>
      <div class="field">
        <label class="field__label" for="password">كلمة المرور</label>
        <input class="input" id="password" name="password" type="password" dir="ltr"
          autocomplete="current-password" required placeholder="••••••••" />
      </div>
      <button class="btn btn--block" type="submit">تسجيل الدخول</button>
    </form>
    <p class="auth__switch">ما عندكش حساب؟
      <button type="button" data-go-signup>أنشئ شركة جديدة</button></p>
  </div>`);

  view.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("button[type=submit]");
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    button.textContent = "جارٍ...";
    try {
      store.save(await api("/auth/login", { method: "POST", body: { email: data.email, password: data.password } }));
      await bootstrap();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
      button.textContent = "تسجيل الدخول";
    }
  };
  view.querySelector("[data-go-signup]").onclick = () => renderSignup();
  setScreen(view, { plain: true });
}

/** Self-service sign-up: one form creates the user, the company and its chart
 * of accounts, then lands the owner on the dashboard.
 *
 * A freshly deployed instance has no users at all, so a login-only screen is a
 * locked door — there is nobody to ask for credentials. Registration is the
 * first-run path, not an afterthought. */
function renderSignup() {
  const view = el(`<div class="auth screen--plain">
    <div class="auth__logo">
      <div class="auth__mark">MS</div>
      <h1 class="auth__title">شركة جديدة</h1>
      <p class="auth__sub">دقيقة واحدة وتكون جاهز للعمل</p>
    </div>
    <form novalidate>
      <div class="field">
        <label class="field__label" for="company_name">اسم الشركة</label>
        <input class="input" id="company_name" name="company_name" type="text"
          autocomplete="organization" required maxlength="200" placeholder="مثال: شركة النور للتجارة" />
      </div>
      <div class="field">
        <label class="field__label" for="full_name">اسمك</label>
        <input class="input" id="full_name" name="full_name" type="text"
          autocomplete="name" placeholder="اسم المسؤول" />
      </div>
      <div class="field">
        <label class="field__label" for="email">البريد الإلكتروني</label>
        <input class="input" id="email" name="email" type="email" inputmode="email" dir="ltr"
          autocomplete="username" required placeholder="you@company.com" />
      </div>
      <div class="field">
        <label class="field__label" for="password">كلمة المرور</label>
        <input class="input" id="password" name="password" type="password" dir="ltr"
          autocomplete="new-password" required minlength="8" placeholder="٨ أحرف على الأقل" />
        <div class="field__hint">٨ أحرف على الأقل. خزّنها في مكان آمن — مفيش استرجاع تلقائي.</div>
      </div>
      <button class="btn btn--block" type="submit">إنشاء الشركة والدخول</button>
    </form>
    <p class="auth__switch">عندك حساب بالفعل؟
      <button type="button" data-go-login>تسجيل الدخول</button></p>
  </div>`);

  view.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("button[type=submit]");
    const data = Object.fromEntries(new FormData(form));
    if ((data.password || "").length < 8) {
      toast("كلمة المرور لازم ٨ أحرف على الأقل", "error");
      return;
    }
    button.disabled = true;
    button.textContent = "جارٍ الإنشاء...";
    try {
      store.save(
        await api("/auth/register", {
          method: "POST",
          body: {
            email: data.email,
            password: data.password,
            full_name: data.full_name || "",
            company_name: data.company_name,
          },
        })
      );
      await bootstrap();
      toast("تم إنشاء الشركة. أهلاً بيك 👋");
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
      button.textContent = "إنشاء الشركة والدخول";
    }
  };
  view.querySelector("[data-go-login]").onclick = () => renderAuth();
  setScreen(view, { plain: true });
}

// ---------------------------------------------------------------- data loading

async function loadAccounts(force = false) {
  if (!store.cache.accounts || force) store.cache.accounts = await api("/accounts");
  return store.cache.accounts;
}

async function loadContacts(force = false) {
  if (!store.cache.contacts || force) store.cache.contacts = await api("/contacts");
  return store.cache.contacts;
}

const contactName = (id) => store.cache.contacts?.find((c) => c.id === id)?.name || `#${id}`;

// ---------------------------------------------------------------- dashboard

async function renderDashboard() {
  setScreen(spinner(), {
    appbar: appbar({ title: companyName(), subtitle: store.company?.base_currency }),
    tabbar: tabbar(),
  });
  try {
    const [data, invoices] = await Promise.all([api("/reports/dashboard"), api("/invoices")]);
    await loadContacts(); // the recent-invoice list shows contact names
    const recent = invoices.slice(0, 4);
    // A partially-paid invoice that is past due is still overdue money, and what
    // is owed is the outstanding balance — not the invoice total.
    const overdue = invoices
      .filter((i) => ["issued", "partially_paid"].includes(i.status) && i.due_date && i.due_date < today())
      .map((i) => ({ ...i, outstanding: Number(i.total) - Number(i.amount_paid) }))
      .filter((i) => i.outstanding > 0);
    const overdueTotal = overdue.reduce((sum, i) => sum + i.outstanding, 0);

    const view = el(`<div>
      <div class="kpi-grid">
        <div class="kpi kpi--income"><div class="kpi__label">الإيرادات</div>
          <div class="kpi__value num">${money(data.income)}</div></div>
        <div class="kpi kpi--expense"><div class="kpi__label">المصروفات</div>
          <div class="kpi__value num">${money(data.expense)}</div></div>
        <div class="kpi"><div class="kpi__label">صافي الربح</div>
          <div class="kpi__value num">${money(data.net_profit)}</div></div>
        <div class="kpi kpi--assets"><div class="kpi__label">النقدية</div>
          <div class="kpi__value num">${money(data.cash)}</div></div>
      </div>

      ${overdue.length ? `<div class="card" style="border-inline-start:4px solid var(--danger-fg)">
        <div class="card__head"><h2 class="card__title">⚠️ فواتير متأخرة</h2>
          <a class="btn btn--ghost btn--sm" href="#/invoices">عرض</a></div>
        <div class="list__meta">${overdue.length} فاتورة متأخرة بإجمالي
          <strong class="num">${money(overdueTotal)}</strong></div>
      </div>` : ""}

      <div class="section-title">أحدث الفواتير</div>
      <div class="card card--flush">
        ${recent.length
          ? `<ul class="list">${recent
              .map(
                (invoice) => `<li data-search-row><a class="list__item" href="#/invoices/${invoice.id}">
                <div class="list__main">
                  <div class="list__title">${escapeHtml(contactName(invoice.contact_id))}</div>
                  <div class="list__meta"><span class="num">${escapeHtml(invoice.number)}</span> · ${date(invoice.issue_date)}</div>
                </div>
                <div style="text-align:end">
                  <div class="list__value num">${money(invoice.total, invoice.currency)}</div>
                  <div style="margin-top:4px">${statusBadge(invoice.status)}</div>
                </div></a></li>`
              )
              .join("")}</ul>`
          : emptyState("🧾", "لا توجد فواتير بعد", "ابدأ بإنشاء أول فاتورة بيع")}
      </div>

      <div class="action-bar">
        <a class="btn" href="#/invoices/new">＋ فاتورة جديدة</a>
        <a class="btn btn--ghost" href="#/payments?new=receive">💵 تسجيل دفعة</a>
      </div>
    </div>`);

    setScreen(view, {
      appbar: appbar({
        title: companyName(),
        subtitle: `${store.role === "owner" ? "مالك" : store.role} · ${store.memberships.length > 1 ? "اضغط لتبديل الشركة" : ""}`,
        actions: `<button class="icon-btn" data-action="menu" aria-label="القائمة">☰</button>`,
      }),
      tabbar: tabbar(),
    });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل البيانات", error.message), { tabbar: tabbar() });
  }
}

// ---------------------------------------------------------------- invoices

async function renderInvoices() {
  setScreen(spinner(), { appbar: appbar({ title: "الفواتير والمرتجعات" }), tabbar: tabbar() });
  try {
    const start = hashParam("inv_start");
    const end = hashParam("inv_end");
    // Filtering on the server keeps a long history out of the phone's memory;
    // the period is part of the hash, so the list reloads when it changes.
    const query = new URLSearchParams();
    if (start) query.set("start", start);
    if (end) query.set("end", end);
    const invoices = await api(`/invoices${query.toString() ? `?${query}` : ""}`);
    await loadContacts();

    const view = hashParam("invoices", "sales");
    const KIND_LABELS = {
      sales: "فواتير البيع",
      purchase: "فواتير الشراء",
      sales_return: "مرتجعات البيع",
      purchase_return: "مرتجعات الشراء",
    };
    const shown = invoices.filter((i) => i.kind === view);
    const rows = shown
      .map(
        (invoice) => `<li data-search-row><a class="list__item" href="#/invoices/${invoice.id}">
        <div class="list__main">
          <div class="list__title">${escapeHtml(contactName(invoice.contact_id))}</div>
          <div class="list__meta">${escapeHtml(invoice.number)} · ${date(invoice.issue_date)}</div>
        </div>
        <div style="text-align:end">
          <div class="list__value num">${money(invoice.total, invoice.currency)}</div>
          <div style="margin-top:4px">${statusBadge(invoice.status)}</div>
        </div></a></li>`
      )
      .join("");

    setScreen(
      el(`<div>
        ${subTabs(
          "invoices",
          [
            { key: "sales", label: "فواتير البيع" },
            { key: "sales_return", label: "مرتجعات البيع" },
            { key: "purchase", label: "فواتير الشراء" },
            { key: "purchase_return", label: "مرتجعات الشراء" },
          ],
          view
        )}
        ${periodFilter("inv", start, end)}
        ${shown.length ? `<div class="card list-search"><label class="field"><span class="field__label">بحث في الفواتير</span>
          <input class="input" type="search" data-list-search placeholder="اسم العميل أو رقم الفاتورة أو الحالة" autocomplete="off" /></label></div>` : ""}
        <div class="card card--flush">
          ${shown.length
            ? `<ul class="list">${rows}</ul><div class="list__empty" data-search-empty hidden>لا توجد نتائج مطابقة للبحث</div>`
            : emptyState(
                "🧾",
                "لا توجد مستندات",
                start || end ? "لا شيء في هذه الفترة — جرّب توسيع الفلتر" : `${KIND_LABELS[view]} ستظهر هنا`
              )}
        </div>
        <div class="action-bar">
          <a class="btn" href="#/invoices/new">＋ فاتورة جديدة</a>
          <button class="btn btn--ghost" type="button" data-export-invoices>⬇ Excel</button>
        </div>
      </div>`),
      { appbar: appbar({ title: "الفواتير والمرتجعات" }), tabbar: tabbar() }
    );

    bindListSearch(document.querySelector(".screen"));
    document.querySelector("[data-export-invoices]").onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const params = {};
        if (start) params.start = start;
        if (end) params.end = end;
        await downloadWorkbook("/invoices/export.xlsx", params, "الفواتير");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        button.disabled = false;
      }
    };
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/** Bottom sheet to pick returnable lines off an invoice and return them. */
async function openReturnSheet(invoiceId, onDone) {
  let close = () => {};
  let lines = [];
  try {
    lines = await api(`/invoices/${invoiceId}/returnable`);
  } catch (error) {
    toast(error.message, "error");
    return;
  }
  const open = lines.filter((l) => Number(l.remaining) > 0);
  if (!open.length) {
    toast("لا يوجد بند متبقٍ للإرجاع", "error");
    return;
  }

  const form = el(`<form novalidate>
    <div class="field"><label class="field__label" for="rdate">تاريخ المرتجع</label>
      <input class="input" type="date" id="rdate" value="${today()}" required /></div>
    <div class="section-title">البنود المتاحة للإرجاع</div>
    <div class="card card--flush">
      <ul class="list">${open
        .map(
          (l) => `<li class="list__item" style="cursor:default">
          <div class="list__main">
            <div class="list__title">${escapeHtml(l.description || "—")}</div>
            <div class="list__meta">متاح ${Number(l.remaining)} من ${Number(l.quantity)} · ${money(l.unit_price)}</div>
          </div>
          <input class="input num" style="max-width:96px" type="number" inputmode="decimal"
            min="0" max="${Number(l.remaining)}" step="0.01" placeholder="0"
            data-return-qty="${l.line_id}" aria-label="الكمية المرتجعة" /></li>`
        )
        .join("")}</ul>
    </div>
    <div class="field"><label class="field__label" for="rnotes">ملاحظات</label>
      <textarea class="textarea" id="rnotes" placeholder="اختياري"></textarea></div>
    <div class="action-bar">
      <button class="btn" type="submit">حفظ المرتجع</button>
      <button class="btn btn--ghost" type="button" data-cancel>إلغاء</button>
    </div>
  </form>`);

  form.querySelector("[data-cancel]").onclick = () => close();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const payload = {
      issue_date: form.querySelector("#rdate").value,
      notes: form.querySelector("#rnotes").value,
      lines: [...form.querySelectorAll("[data-return-qty]")]
        .map((input) => ({ line_id: Number(input.dataset.returnQty), quantity: Number(input.value) }))
        .filter((l) => l.quantity > 0),
    };
    if (!payload.lines.length) {
      toast("أدخل كمية مرتجعة لبند واحد على الأقل", "error");
      return;
    }
    try {
      await api(`/invoices/${invoiceId}/returns`, { method: "POST", body: payload });
      toast("تم إنشاء المرتجع", "success");
      close();
      onDone?.();
    } catch (error) {
      toast(error.message, "error");
    }
  };

  close = openSheet("مرتجع جديد", form);
}

async function renderInvoiceForm({ invoiceId } = {}) {
  const editing = Boolean(invoiceId);
  let existing = null;
  if (editing) {
    existing = await api(`/invoices/${invoiceId}`);
  }
  const [accounts, contacts] = await Promise.all([loadAccounts(), loadContacts()]);
  const customers = contacts.filter((c) => c.kind === "customer");
  let items = [];
  let warehouses = [];
  try {
    const options = await loadInventoryOptions();
    items = options.items;
    warehouses = options.warehouses;
  } catch {
    items = [];
    warehouses = [];
  }

  // Tax rates come from the company's own tax codes, so changing VAT is a
  // settings edit — not a code change.
  let taxCodes = [];
  try {
    taxCodes = (await loadSettings()).tax_codes.filter((c) => c.is_active);
  } catch {
    taxCodes = [];
  }
  if (!taxCodes.length) taxCodes = [{ id: 0, name_ar: "بدون ضريبة", rate: 0 }];
  const defaultRate = taxCodes[0] ? Number(taxCodes[0].rate) : 0;

  const view = el(`<form novalidate>
    <div class="segment">
      <button type="button" class="segment__btn" data-kind="sales" aria-pressed="true">فاتورة بيع</button>
      <button type="button" class="segment__btn" data-kind="purchase" aria-pressed="false">فاتورة شراء</button>
    </div>

    <div class="card">
      <div class="field"><label class="field__label" for="contact">العميل / المورد</label>
        <select class="select" id="contact" required>
          <option value="">— اختر —</option>
          ${(customers.length ? customers : contacts)
            .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
            .join("")}
        </select>
        ${contacts.length ? "" : '<div class="field__hint">لا يوجد عملاء — أضف عميلاً أولاً من تبويب العملاء</div>'}
      </div>
      <div class="line-editor__row">
        <div class="field"><label class="field__label" for="issue_date">تاريخ الفاتورة</label>
          <input class="input" type="date" id="issue_date" value="${today()}" required /></div>
        <div class="field"><label class="field__label" for="due_date">تاريخ الاستحقاق</label>
          <input class="input" type="date" id="due_date" /></div>
      </div>
    </div>

    <div class="section-title">بنود الفاتورة</div>
    <div id="lines"></div>
    <div class="line-actions">
      <button type="button" class="btn btn--ghost" data-add-line>＋ إضافة بند</button>
      <button type="button" class="btn btn--ghost" data-scan-line>📷 مسح باركود</button>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="totals">
        <div class="totals__row"><span>المجموع</span><span class="num" data-subtotal>0.00</span></div>
        <div class="totals__row"><span>الضريبة</span><span class="num" data-tax>0.00</span></div>
        <div class="totals__row totals__row--grand"><span>الإجمالي</span><span class="num" data-total>0.00</span></div>
      </div>
    </div>

    <div class="field"><label class="field__label" for="notes">ملاحظات</label>
      <textarea class="textarea" id="notes" placeholder="اختياري"></textarea></div>

    <div class="action-bar">
      <button class="btn" type="submit">حفظ الفاتورة</button>
      <button class="btn btn--ghost" type="button" data-nav="#/invoices">إلغاء</button>
    </div>
  </form>`);

  let kind = "sales";
  const linesHost = view.querySelector("#lines");

  function addLine(prefill = null) {
    const node = el(`<div class="line-editor">
      <div class="line-editor__head"><span>بند</span>
        <button type="button" class="btn btn--ghost btn--sm" data-remove>حذف</button></div>
      <div class="field"><label class="field__label">الوصف</label>
        <input class="input" data-description placeholder="وصف البند" value="${escapeHtml(prefill?.description || "")}" /></div>
      ${items.length
        ? `<div class="line-editor__row">
        <div class="field"><label class="field__label">الصنف (يحرّك المخزون)</label>
          <select class="select" data-item>
            <option value="">— بدون صنف (خدمة) —</option>
            ${items
              .map(
                (i) =>
                  `<option value="${i.id}" ${prefill?.item_id === i.id ? "selected" : ""}>${escapeHtml(i.name)}</option>`
              )
              .join("")}
          </select></div>
        <div class="field"><label class="field__label">المخزن</label>
          <select class="select" data-warehouse>
            <option value="">— تلقائي —</option>
            ${warehouses
              .map(
                (w) =>
                  `<option value="${w.id}" ${
                    prefill?.warehouse_id && prefill.warehouse_id === w.id ? "selected" : ""
                  }>${escapeHtml(w.name_ar || w.name)}</option>`
              )
              .join("")}
          </select></div>
      </div>`
        : ""}
      <div class="line-editor__row">
        <div class="field"><label class="field__label">الكمية</label>
          <input class="input num" data-quantity type="number" step="0.01" min="0" placeholder="1" value="${prefill ? Number(prefill.quantity) : ""}" inputmode="decimal" /></div>
        <div class="field"><label class="field__label">سعر الوحدة</label>
          <input class="input num" data-unit-price type="number" step="0.01" min="0" placeholder="0.00" value="${prefill ? Number(prefill.unit_price) : ""}" inputmode="decimal" /></div>
      </div>
      <div class="line-editor__row">
        <div class="field"><label class="field__label">خصم %</label>
          <input class="input num" data-discount type="number" step="0.01" min="0" max="100" placeholder="0" value="${prefill ? Number(prefill.discount_rate) : ""}" inputmode="decimal" /></div>
        <div class="field"><label class="field__label">ضريبة %</label>
          <select class="select" data-tax-rate>
            <option value="">${defaultRate ? `— تلقائي ${defaultRate}% —` : "— بدون —"}</option>
            ${taxCodes
              .map(
                (code) =>
                  `<option value="${Number(code.rate)}" ${
                    prefill && Number(prefill.tax_rate) === Number(code.rate) ? "selected" : ""
                  }>${escapeHtml(code.name_ar || code.name)}</option>`
              )
              .join("")}
          </select></div>
      </div>
    </div>`);
    node.querySelector("[data-remove]").onclick = () => {
      node.remove();
      recalc();
    };
    node.addEventListener("input", recalc);
    const itemSelect = node.querySelector("[data-item]");
    if (itemSelect) {
      itemSelect.addEventListener("change", () => {
        const chosen = items.find((i) => i.id === Number(itemSelect.value));
        const priceField = node.querySelector("[data-unit-price]");
        const price = kind === "purchase" ? chosen?.purchase_price : chosen?.sale_price;
        if (chosen && price && Number(price) > 0 && Number(priceField.value) === 0) {
          priceField.value = Number(price);
        }
        recalc();
      });
    }
    linesHost.appendChild(node);
    if (!prefill) node.querySelector("[data-description]").focus();
  }

  function collect() {
    return [...linesHost.querySelectorAll(".line-editor")].map((node) => {
      const itemId = node.querySelector("[data-item]")?.value || "";
      const warehouseId = node.querySelector("[data-warehouse]")?.value || "";
      return {
        description: node.querySelector("[data-description]").value.trim(),
        // Empty means one unit — the common case — rather than a zero that
        // would be rejected on submit for a reason the user cannot see.
        quantity: Number(node.querySelector("[data-quantity]").value) || 1,
        unit_price: Number(node.querySelector("[data-unit-price]").value) || 0,
        discount_rate: Number(node.querySelector("[data-discount]").value) || 0,
        // An untouched field means "the company default", not "no tax": silently
        // dropping VAT on an Egyptian invoice would understate the total.
        tax_rate:
          node.querySelector("[data-tax-rate]").value === ""
            ? defaultRate
            : Number(node.querySelector("[data-tax-rate]").value) || 0,
        // Naming an item is what moves stock; leaving it blank keeps the line
        // as free text that touches no inventory.
        ...(itemId ? { item_id: Number(itemId) } : {}),
        ...(itemId && warehouseId ? { warehouse_id: Number(warehouseId) } : {}),
      };
    });
  }

  function recalc() {
    let subtotal = 0;
    let tax = 0;
    for (const line of collect()) {
      const gross = line.quantity * line.unit_price;
      const net = gross - gross * (line.discount_rate / 100);
      subtotal += net;
      tax += net * (line.tax_rate / 100);
    }
    view.querySelector("[data-subtotal]").textContent = money(subtotal);
    view.querySelector("[data-tax]").textContent = money(tax);
    view.querySelector("[data-total]").textContent = money(subtotal + tax);
  }

  view.querySelector("[data-add-line]").onclick = () => addLine();

  /* Scanning into an invoice: the code resolves to an item and a line is filled
     in, so the user only adjusts quantity. An unknown code says so out loud —
     a scanner that silently adds nothing looks broken, and the code may simply
     not be in the books yet. */
  async function addLineFromBarcode(code) {
    const trimmed = String(code || "").trim();
    if (!trimmed) return;
    let item = null;
    try {
      item = await api(`/inventory/items/by-barcode/${encodeURIComponent(trimmed)}`);
    } catch {
      item = null;
    }
    if (!item) {
      toast(`لا يوجد صنف بالباركود ${trimmed}`, "error");
      return;
    }
    const line = {
      description: itemLabel(item),
      item_id: item.id,
      quantity: 1,
      unit_price: Number(kind === "purchase" ? item.purchase_price : item.sale_price) || 0,
      discount_rate: 0,
      tax_rate: defaultRate,
    };
    addLine(line);
    recalc();
    toast(`تمت إضافة ${itemLabel(item)}`, "success");
  }

  view.querySelector("[data-scan-line]").onclick = () => {
    const form = el(`<form novalidate>
      <div class="field"><label class="field__label">الباركود</label>
        <div class="field--inline">
          <input class="input num" name="code" inputmode="numeric" autofocus
            placeholder="امسح الباركود أو اكتبه" />
          <button class="btn btn--ghost" type="button" data-scan-now>📷</button>
        </div>
        <div class="field__hint">أو استخدم ماسح USB — يكتب في الحقل مباشرة</div>
      </div>
      <button class="btn btn--block" type="submit">إضافة البند</button>
    </form>`);
    const close = openSheet("مسح باركود", form);
    const submit = async () => {
      const code = form.elements.code.value;
      close();
      await addLineFromBarcode(code);
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      submit();
    };
    form.querySelector("[data-scan-now]").onclick = () =>
      scanBarcode((value) => {
        form.elements.code.value = value;
        submit();
      });
    form.elements.code.focus();
  };
  view.querySelectorAll("[data-kind]").forEach((button) => {
    button.onclick = () => {
      kind = button.dataset.kind;
      view.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    };
  });

  view.onsubmit = async (event) => {
    event.preventDefault();
    const submit = view.querySelector("button[type=submit]");
    const contactId = Number(view.querySelector("#contact").value);
    const lines = collect();

    if (!contactId) return toast("اختر العميل أولاً", "error");
    if (!lines.length) return toast("أضف بنداً واحداً على الأقل", "error");
    if (lines.some((line) => line.quantity <= 0)) return toast("الكمية يجب أن تكون أكبر من صفر", "error");

    const payload = {
      kind,
      contact_id: contactId,
      issue_date: view.querySelector("#issue_date").value,
      due_date: view.querySelector("#due_date").value || null,
      notes: view.querySelector("#notes").value.trim(),
      lines,
    };

    submit.disabled = true;
    submit.textContent = "جارٍ الحفظ...";
    try {
      const invoice = editing
        ? await api(`/invoices/${invoiceId}`, { method: "PATCH", body: payload })
        : await api("/invoices", {
            method: "POST",
            body: payload,
            headers: { "Idempotency-Key": idempotencyKey("inv", payload) },
          });
      toast(editing ? "تم تحديث الفاتورة" : `تم حفظ الفاتورة ${invoice.number}`, "success");
      location.hash = `#/invoices/${invoice.id}`;
    } catch (error) {
      toast(error.message, "error");
      submit.disabled = false;
      submit.textContent = editing ? "حفظ التعديلات" : "حفظ الفاتورة";
    }
  };

  if (existing) {
    kind = existing.kind;
    view.querySelectorAll("[data-kind]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.kind === kind))
    );
    view.querySelector("#contact").value = String(existing.contact_id);
    view.querySelector("#issue_date").value = String(existing.issue_date).slice(0, 10);
    view.querySelector("#due_date").value = existing.due_date ? String(existing.due_date).slice(0, 10) : "";
    view.querySelector("#notes").value = existing.notes || "";
    existing.lines.forEach((line) => addLine(line));
  } else {
    addLine();
  }
  recalc();
  setScreen(view, {
    appbar: appbar({ title: editing ? "تعديل الفاتورة" : "فاتورة جديدة", back: "#/invoices" }),
  });
}

async function renderInvoiceDetail(invoiceId) {
  setScreen(spinner(), { appbar: appbar({ title: "الفاتورة", back: "#/invoices" }) });
  try {
    const [invoice, accounts] = await Promise.all([api(`/invoices/${invoiceId}`), loadAccounts()]);
    await loadContacts();
    const outstanding = Number(invoice.total) - Number(invoice.amount_paid);
    const cashAccounts = accounts.filter((a) => ["1010", "1020"].includes(a.code));

    const view = el(`<div>
      <div class="card">
        <div class="card__head">
          <div><h2 class="card__title">${escapeHtml(invoice.number)}</h2>
            <div class="list__meta">${escapeHtml(contactName(invoice.contact_id))}</div>
            ${RETURN_KINDS.includes(invoice.kind)
              ? `<div class="list__meta">${invoice.kind === "sales_return" ? "مرتجع بيع" : "مرتجع شراء"}</div>`
              : ""}</div>
          ${statusBadge(invoice.status)}
        </div>
        <div class="totals__row"><span>تاريخ الإصدار</span><span class="num">${date(invoice.issue_date)}</span></div>
        <div class="totals__row"><span>تاريخ الاستحقاق</span><span class="num">${date(invoice.due_date)}</span></div>
      </div>

      <div class="section-title">البنود</div>
      <div class="card card--flush table-wrap">
        <table>
          <thead><tr><th>الوصف</th><th class="num">الكمية</th><th class="num">السعر</th><th class="num">الإجمالي</th></tr></thead>
          <tbody>${invoice.lines
            .map((line) => {
              const gross = Number(line.quantity) * Number(line.unit_price);
              const net = gross - gross * (Number(line.discount_rate) / 100);
              const total = net + net * (Number(line.tax_rate) / 100);
              return `<tr><td>${escapeHtml(line.description || "—")}</td>
                <td class="num">${Number(line.quantity)}</td>
                <td class="num">${money(line.unit_price)}</td>
                <td class="num">${money(total)}</td></tr>`;
            })
            .join("")}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="totals__row"><span>المجموع</span><span class="num">${money(invoice.subtotal)}</span></div>
        <div class="totals__row"><span>الضريبة</span><span class="num">${money(invoice.tax_total)}</span></div>
        <div class="totals__row totals__row--grand"><span>الإجمالي</span><span class="num">${money(invoice.total)}</span></div>
        <div class="totals__row"><span>المدفوع</span><span class="num">${money(invoice.amount_paid)}</span></div>
        <div class="totals__row" style="font-weight:700"><span>المتبقي</span><span class="num">${money(outstanding)}</span></div>
      </div>

      ${invoice.notes ? `<div class="card"><div class="card__title">ملاحظات</div>
        <p style="margin:8px 0 0;color:var(--ink-700)">${escapeHtml(invoice.notes)}</p></div>` : ""}

      <div id="returns-block"></div>

      <div class="row-actions">
        ${store.can("invoice.view")
          ? '<button class="btn btn--ghost" data-print>🖨️ طباعة / PDF</button>' : ""}
        ${invoice.status !== "void" && outstanding > 0 && store.can("payment.manage")
          ? '<button class="btn" data-pay>💵 تسجيل دفعة</button>' : ""}
        ${!RETURN_KINDS.includes(invoice.kind) && ["issued", "partially_paid", "paid"].includes(invoice.status) && store.can("invoice.manage")
          ? '<button class="btn btn--ghost" data-return>↩ مرتجع</button>' : ""}
        ${invoice.status !== "void" && Number(invoice.amount_paid) === 0 && !RETURN_KINDS.includes(invoice.kind) && store.can("invoice.manage")
          ? '<button class="btn btn--ghost" data-edit>✎ تعديل الفاتورة</button>' : ""}
        ${invoice.status !== "void" && !RETURN_KINDS.includes(invoice.kind) && store.can("invoice.manage")
          ? '<button class="btn btn--danger" data-void>إلغاء الفاتورة</button>' : ""}
      </div>
    </div>`);

    view.querySelector("[data-edit]")?.addEventListener("click", () => {
      location.hash = `#/invoices/${invoiceId}/edit`;
    });

    const printButton = view.querySelector("[data-print]");
    if (printButton) {
      printButton.onclick = () => printDocument(`/invoices/${invoiceId}/print-token`, printButton);
    }

    const payButton = view.querySelector("[data-pay]");
    if (payButton) {
      payButton.onclick = () => {
        let close = () => {};
        close = openSheet(
          "تسجيل دفعة",
          buildPaymentForm({
            kind: invoice.kind === "sales" ? "receive" : "spend",
            contactId: invoice.contact_id,
            amount: outstanding,
            cashAccounts,
            invoiceId: invoice.id,
            onDone: () => renderInvoiceDetail(invoiceId),
            onClose: () => close(),
          })
        );
      };
    }

    const voidButton = view.querySelector("[data-void]");
    if (voidButton) {
      voidButton.onclick = async () => {
        if (!(await confirmDialog("سيتم إنشاء قيد عكسي وإلغاء الفاتورة. متابعة؟"))) return;
        try {
          await api(`/invoices/${invoiceId}/void`, { method: "POST", body: { reason: "إلغاء من التطبيق" } });
          toast("تم إلغاء الفاتورة", "success");
          renderInvoiceDetail(invoiceId);
        } catch (error) {
          toast(error.message, "error");
        }
      };
    }

    const returnButton = view.querySelector("[data-return]");
    if (returnButton) {
      returnButton.onclick = () => openReturnSheet(invoiceId, () => renderInvoiceDetail(invoiceId));
    }

    // A return is a separate document pointing back here; showing them under
    // the invoice is what makes "how much of this was given back" answerable.
    const returnsBlock = view.querySelector("#returns-block");
    if (returnsBlock && !RETURN_KINDS.includes(invoice.kind)) {
      api(`/invoices/${invoiceId}/returns`)
        .then((returns) => {
          if (!returns.length) return;
          const total = returns.reduce((sum, r) => sum + Number(r.total), 0);
          returnsBlock.innerHTML = `<div class="section-title">المرتجعات</div>
            <div class="card card--flush">
              <ul class="list">${returns
                .map(
                  (r) => `<li><a class="list__item" href="#/invoices/${r.id}">
                <div class="list__main">
                  <div class="list__title">${escapeHtml(r.number)}</div>
                  <div class="list__meta">${date(r.issue_date)}</div>
                </div>
                <div class="list__value num">${money(r.total)}</div></a></li>`
                )
                .join("")}</ul>
              <div class="totals"><div class="totals__row totals__row--grand">
                <span>إجمالي المرتجعات</span><span class="num">${money(total)}</span></div></div>
            </div>`;
        })
        .catch(() => {});
    }

    setScreen(view, { appbar: appbar({ title: invoice.number, back: "#/invoices" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل الفاتورة", error.message), { tabbar: tabbar() });
  }
}

// ---------------------------------------------------------------- production

const WORK_ORDER_LABELS = {
  draft: "مسودة",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغى",
};
const workOrderLabel = (status) => WORK_ORDER_LABELS[status] || status;

async function loadInventoryOptions() {
  const [items, warehouses] = await Promise.all([
    api("/inventory/items"),
    api("/inventory/warehouses"),
  ]);
  return {
    items: items.filter((i) => i.track_inventory),
    warehouses: warehouses.filter((w) => !w.is_group),
  };
}

async function renderProduction() {
  setScreen(spinner(), { appbar: appbar({ title: "أوامر الإنتاج" }), tabbar: tabbar() });
  try {
    const orders = await api("/production/work-orders");
    const rows = orders
      .map(
        (order) => `<li data-search-row><a class="list__item" href="#/production/${order.id}">
        <div class="list__main">
          <div class="list__title">${escapeHtml(order.number)}</div>
          <div class="list__meta">الكمية ${Number(order.quantity)} · ${date(order.start_date)}</div>
        </div>
        <div style="text-align:end">
          <div class="list__value num">${money(order.material_cost)}</div>
          <div style="margin-top:4px"><span class="badge">${escapeHtml(workOrderLabel(order.status))}</span></div>
        </div></a></li>`
      )
      .join("");

    setScreen(
      el(`<div>
        ${orders.length ? `<div class="card list-search"><label class="field"><span class="field__label">بحث في أوامر الإنتاج</span>
          <input class="input" type="search" data-list-search placeholder="رقم الأمر أو الحالة" autocomplete="off" /></label></div>` : ""}
        <div class="card card--flush">
          ${orders.length ? `<ul class="list">${rows}</ul><div class="list__empty" data-search-empty hidden>لا توجد نتائج مطابقة للبحث</div>` : emptyState("🏭", "لا توجد أوامر إنتاج", "أنشئ أمر إنتاج لتحويل الخامات إلى منتج تام")}
        </div>
        <div class="action-bar"><a class="btn" href="#/production/new">＋ أمر إنتاج</a></div>
      </div>`),
      { appbar: appbar({ title: "أوامر الإنتاج" }), tabbar: tabbar() }
    );
    bindListSearch(document.querySelector(".screen"));
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderWorkOrderForm() {
  setScreen(spinner(), { appbar: appbar({ title: "أمر إنتاج", back: "#/production" }) });
  try {
    const { items, warehouses } = await loadInventoryOptions();
    const manufactured = items.filter((i) => ["manufactured", "both"].includes(i.item_type));

    const view = el(`<form novalidate>
      <div class="card">
        <div class="field"><label class="field__label" for="item">المنتج التام</label>
          <select class="select" id="item" required>
            <option value="">— اختر —</option>
            ${manufactured
              .map((i) => `<option value="${i.id}">${escapeHtml(i.name)}</option>`)
              .join("")}
          </select>
          ${manufactured.length ? "" : '<div class="field__hint">لا يوجد منتج نوعه "مصنّع" — أضفه من المخزون أولاً</div>'}
        </div>
        <div class="line-editor__row">
          <div class="field"><label class="field__label" for="quantity">الكمية المطلوبة</label>
            <input class="input num" id="quantity" type="number" step="0.01" min="0.01" placeholder="1" inputmode="decimal" required /></div>
          <div class="field"><label class="field__label" for="warehouse">مخزن الاستلام</label>
            <select class="select" id="warehouse">
              <option value="">— تلقائي (المخزن الرئيسي) —</option>
              ${warehouses
                .map((w) => `<option value="${w.id}">${escapeHtml(w.name_ar || w.name)}</option>`)
                .join("")}
            </select></div>
        </div>
        <div class="line-editor__row">
          <div class="field"><label class="field__label" for="start_date">تاريخ البدء</label>
            <input class="input" type="date" id="start_date" value="${today()}" required /></div>
          <div class="field"><label class="field__label" for="due_date">تاريخ الاستحقاق</label>
            <input class="input" type="date" id="due_date" /></div>
        </div>
      </div>

      <div class="section-title">الخامات المستخدمة</div>
      <div id="materials"></div>
      <button type="button" class="btn btn--ghost btn--block" data-add-material>＋ إضافة خامة</button>

      <div class="field" style="margin-top:12px"><label class="field__label" for="notes">ملاحظات</label>
        <textarea class="textarea" id="notes" placeholder="اختياري"></textarea></div>

      <div class="action-bar">
        <button class="btn" type="submit">حفظ أمر الإنتاج</button>
        <button class="btn btn--ghost" type="button" data-nav="#/production">إلغاء</button>
      </div>
    </form>`);

    const host = view.querySelector("#materials");
    function addMaterial() {
      const node = el(`<div class="line-editor">
        <div class="line-editor__head"><span>خامة</span>
          <button type="button" class="btn btn--ghost btn--sm" data-remove>حذف</button></div>
        <div class="line-editor__row">
          <div class="field"><label class="field__label">الصنف</label>
            <select class="select" data-material-item>
              ${items.map((i) => `<option value="${i.id}">${escapeHtml(i.name)}</option>`).join("")}
            </select></div>
          <div class="field"><label class="field__label">الكمية</label>
            <input class="input num" data-material-qty type="number" step="0.01" min="0" placeholder="1" inputmode="decimal" /></div>
        </div>
      </div>`);
      node.querySelector("[data-remove]").onclick = () => node.remove();
      host.appendChild(node);
    }
    view.querySelector("[data-add-material]").onclick = addMaterial;

    view.onsubmit = async (event) => {
      event.preventDefault();
      const submit = view.querySelector("button[type=submit]");
      const itemId = Number(view.querySelector("#item").value);
      const materials = [...host.querySelectorAll(".line-editor")].map((node) => ({
        item_id: Number(node.querySelector("[data-material-item]").value),
        quantity: Number(node.querySelector("[data-material-qty]").value) || 1,
      }));
      if (!itemId) return toast("اختر المنتج التام", "error");
      if (!materials.length) return toast("أضف خامة واحدة على الأقل", "error");

      const payload = {
        item_id: itemId,
        quantity: Number(view.querySelector("#quantity").value) || 1,
        start_date: view.querySelector("#start_date").value,
        due_date: view.querySelector("#due_date").value || null,
        warehouse_id: Number(view.querySelector("#warehouse").value) || null,
        notes: view.querySelector("#notes").value.trim(),
        materials,
      };
      submit.disabled = true;
      submit.textContent = "جارٍ الحفظ...";
      try {
        const order = await api("/production/work-orders", {
          method: "POST",
          body: payload,
          headers: { "Idempotency-Key": idempotencyKey("wo", payload) },
        });
        toast(`تم إنشاء الأمر ${order.number}`, "success");
        location.hash = `#/production/${order.id}`;
      } catch (error) {
        toast(error.message, "error");
        submit.disabled = false;
        submit.textContent = "حفظ أمر الإنتاج";
      }
    };

    addMaterial();
    setScreen(view, { appbar: appbar({ title: "أمر إنتاج جديد", back: "#/production" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderWorkOrderDetail(orderId) {
  setScreen(spinner(), { appbar: appbar({ title: "أمر إنتاج", back: "#/production" }) });
  try {
    const order = await api(`/production/work-orders/${orderId}`);
    const { items } = await loadInventoryOptions();
    const name = (id) => items.find((i) => i.id === id)?.name || `#${id}`;

    const view = el(`<div>
      <div class="card">
        <div class="card__head">
          <div><h2 class="card__title">${escapeHtml(order.number)}</h2>
            <div class="list__meta">${escapeHtml(name(order.item_id))}</div></div>
          <span class="badge">${escapeHtml(workOrderLabel(order.status))}</span>
        </div>
        <div class="totals__row"><span>الكمية المطلوبة</span><span class="num">${Number(order.quantity)}</span></div>
        <div class="totals__row"><span>الكمية المنتجة</span><span class="num">${Number(order.produced_quantity)}</span></div>
        <div class="totals__row"><span>تكلفة الخامات</span><span class="num">${money(order.material_cost)}</span></div>
        <div class="totals__row totals__row--grand"><span>تكلفة الوحدة</span><span class="num">${money(order.unit_cost)}</span></div>
      </div>

      <div class="section-title">الخامات</div>
      <div class="card card--flush table-wrap">
        <table>
          <thead><tr><th>الصنف</th><th class="num">الكمية</th><th class="num">التكلفة</th></tr></thead>
          <tbody>${order.materials
            .map(
              (m) => `<tr><td>${escapeHtml(name(m.item_id))}</td>
                <td class="num">${Number(m.quantity)}</td>
                <td class="num">${money(m.cost_amount)}</td></tr>`
            )
            .join("")}</tbody>
        </table>
      </div>

      ${order.notes ? `<div class="card"><div class="card__title">ملاحظات</div>
        <p style="margin:8px 0 0;color:var(--ink-700)">${escapeHtml(order.notes)}</p></div>` : ""}

      <div class="row-actions">
        <button class="btn btn--ghost" data-print-order>🖨️ طباعة الأمر</button>
        ${order.status === "draft" && store.can("production.manage")
          ? '<button class="btn" data-start>▶ بدء التنفيذ</button>' : ""}
        ${["draft", "in_progress"].includes(order.status) && store.can("production.manage")
          ? '<button class="btn" data-complete>✔ إتمام الإنتاج</button>' : ""}
        ${["draft", "in_progress"].includes(order.status) && store.can("production.manage")
          ? '<button class="btn btn--danger" data-cancel>إلغاء الأمر</button>' : ""}
      </div>
    </div>`);

    const act = async (path, body, message) => {
      try {
        await api(`/production/work-orders/${orderId}/${path}`, { method: "POST", body });
        toast(message, "success");
        renderWorkOrderDetail(orderId);
      } catch (error) {
        toast(error.message, "error");
      }
    };
    view.querySelector("[data-print-order]")?.addEventListener("click", (event) =>
      printDocument(`/production/work-orders/${orderId}/print-token`, event.currentTarget)
    );
    view.querySelector("[data-start]")?.addEventListener("click", () => act("start", {}, "بدأ التنفيذ"));
    view.querySelector("[data-complete]")?.addEventListener("click", () =>
      act("complete", { produced_quantity: Number(order.quantity) }, "تم إتمام الإنتاج")
    );
    view.querySelector("[data-cancel]")?.addEventListener("click", async () => {
      if (await confirmDialog("سيتم إرجاع الخامات إلى المخزن وإلغاء الأمر. متابعة؟")) {
        act("cancel", { reason: "إلغاء من التطبيق" }, "تم إلغاء الأمر");
      }
    });

    setScreen(view, { appbar: appbar({ title: order.number, back: "#/production" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل الأمر", error.message), { tabbar: tabbar() });
  }
}

// ---------------------------------------------------------------- payments

function buildPaymentForm({ kind, contactId, amount, cashAccounts, invoiceId, onDone, onClose }) {
  const form = el(`<form novalidate>
    <div class="field"><label class="field__label" for="amount">المبلغ</label>
      <input class="input num" id="amount" type="number" step="0.01" min="0.01" inputmode="decimal"
        value="${amount ? Number(amount).toFixed(2) : ""}" required /></div>
    <div class="field"><label class="field__label" for="date">التاريخ</label>
      <input class="input" id="date" type="date" value="${today()}" required /></div>
    <div class="field"><label class="field__label" for="account">الحساب</label>
      <select class="select" id="account" required>
        <option value="">— اختر الحساب —</option>
        ${cashAccounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name_ar || a.name)}</option>`).join("")}
      </select></div>
    <div class="field"><label class="field__label" for="reference">المرجع</label>
      <input class="input" id="reference" placeholder="رقم التحويل أو الشيك (اختياري)" /></div>
    <button class="btn btn--block" type="submit">حفظ الدفعة</button>
  </form>`);

  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    const payload = {
      kind,
      contact_id: contactId,
      date: form.querySelector("#date").value,
      amount: Number(form.querySelector("#amount").value),
      bank_account_id: Number(form.querySelector("#account").value),
      reference: form.querySelector("#reference").value.trim(),
      ...(invoiceId ? { invoice_id: Number(invoiceId) } : {}),
    };
    if (!(payload.amount > 0)) return toast("أدخل مبلغاً صحيحاً", "error");
    if (!payload.bank_account_id) return toast("اختر الحساب الذي دُفعت منه", "error");

    button.disabled = true;
    button.textContent = "جارٍ الحفظ...";
    try {
      await api("/payments", {
        method: "POST",
        body: payload,
        headers: { "Idempotency-Key": idempotencyKey("pay", payload) },
      });
      toast("تم تسجيل الدفعة", "success");
      onClose?.();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
      button.textContent = "حفظ الدفعة";
    }
  };
  return form;
}

async function renderPayments({ autoNew } = {}) {
  setScreen(spinner(), { appbar: appbar({ title: "المقبوضات والمدفوعات" }), tabbar: tabbar() });
  try {
    const start = hashParam("pay_start");
    const end = hashParam("pay_end");
    const query = new URLSearchParams();
    if (start) query.set("start", start);
    if (end) query.set("end", end);
    const [payments, accounts] = await Promise.all([
      api(`/payments${query.toString() ? `?${query}` : ""}`),
      loadAccounts(),
    ]);
    await loadContacts();
    const cashAccounts = accounts.filter((a) => ["1010", "1020"].includes(a.code));

    const kind = hashParam("payments", "receipts");
    const isPaymentsTab = kind === "payments";
    const shown = payments.filter((p) => (isPaymentsTab ? p.kind === "spend" : p.kind === "receive"));

    const rows = shown
      .map(
        (payment) => `<li data-search-row><div class="list__item">
        <div class="list__main">
          <div class="list__title">${escapeHtml(contactName(payment.contact_id))}</div>
          <div class="list__meta">${escapeHtml(payment.number)} · ${date(payment.date)}
            · ${payment.kind === "receive" ? "تحصيل" : "صرف"}</div>
        </div>
        <div class="list__value num" style="color:${payment.kind === "receive" ? "var(--ok-fg)" : "var(--danger-fg)"}">
          ${money(payment.amount)}</div>
        <button class="btn btn--ghost btn--sm" data-print-payment="${payment.id}"
          aria-label="طباعة السند">🖨️</button></div></li>`
      )
      .join("");

    setScreen(
      el(`<div>
        ${subTabs(
          "payments",
          [
            { key: "receipts", label: "سندات القبض" },
            { key: "payments", label: "سندات الدفع" },
          ],
          kind
        )}
        ${periodFilter("pay", start, end)}
        ${shown.length ? `<div class="card list-search"><label class="field"><span class="field__label">بحث في السندات</span>
          <input class="input" type="search" data-list-search placeholder="اسم العميل أو المورد أو رقم السند" autocomplete="off" /></label></div>` : ""}
        <div class="card card--flush">
          ${shown.length
            ? `<ul class="list">${rows}</ul><div class="list__empty" data-search-empty hidden>لا توجد نتائج مطابقة للبحث</div>`
            : emptyState(
                "💵",
                isPaymentsTab ? "لا توجد سندات دفع" : "لا توجد سندات قبض",
                start || end ? "لا شيء في هذه الفترة — جرّب توسيع الفلتر" : "سجّل تحصيلاً من عميل أو دفعة لمورد"
              )}
        </div>
        <div class="action-bar">
          <button class="btn" data-new="receive">＋ سند قبض</button>
          <button class="btn btn--ghost" data-new="spend">＋ سند دفع</button>
          <button class="btn btn--ghost" type="button" data-export-payments>⬇ Excel</button>
        </div>
      </div>`),
      { appbar: appbar({ title: "المقبوضات والمدفوعات" }), tabbar: tabbar() }
    );

    bindListSearch(document.querySelector(".screen"));
    document.querySelectorAll("[data-new]").forEach((button) => {
      button.onclick = () => startNewPayment(button.dataset.new, cashAccounts);
    });

    document.querySelectorAll("[data-print-payment]").forEach((button) => {
      button.onclick = () => printDocument(`/payments/${button.dataset.printPayment}/print-token`);
    });

    document.querySelector("[data-export-payments]").onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const params = {};
        if (start) params.start = start;
        if (end) params.end = end;
        await downloadWorkbook("/payments/export.xlsx", params, "السندات");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        button.disabled = false;
      }
    };

    if (autoNew === "receive" || autoNew === "spend") startNewPayment(autoNew, cashAccounts);
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/**
 * Open a printable document in a new tab.
 *
 * The token is minted first, which means the click is no longer "active" by the
 * time window.open runs — browsers then block the popup and the button appears
 * to do nothing, so the user is told instead.
 */
/**
 * Open a printable document in a new tab.
 *
 * The token is minted first and travels in the URL instead of the access token,
 * so the tab can be reloaded, bookmarked briefly or sent to a printer queue
 * without leaking the session. ``extra`` appends query parameters the document
 * itself needs — the item ids for a label sheet, for example.
 */
async function printDocument(tokenPath, button, extra) {
  if (button) button.disabled = true;
  try {
    const { path } = await api(tokenPath, { method: "POST" });
    const query = new URLSearchParams(extra || {}).toString();
    const win = window.open(`${API_BASE}${path}${query ? `&${query}` : ""}`, "_blank");
    if (!win) toast("المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة", "error");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    if (button) button.disabled = false;
  }
}

/** Two-step flow: pick the contact and amount, then confirm the payment details. */
function startNewPayment(kind, cashAccounts) {
  const wanted = kind === "receive" ? "customer" : "supplier";
  const options = (store.cache.contacts || []).filter((c) => c.kind === wanted);
  if (!options.length) {
    toast(`أضف ${kind === "receive" ? "عميلاً" : "مورداً"} أولاً`, "error");
    return;
  }

  const picker = el(`<form novalidate>
    <div class="field"><label class="field__label">${kind === "receive" ? "العميل" : "المورد"}</label>
      <select class="select" id="contact" required>
        <option value="">— اختر —</option>
        ${options.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}
      </select></div>
    <div class="field"><label class="field__label">المبلغ</label>
      <input class="input num" id="amount" type="number" step="0.01" min="0.01" inputmode="decimal" required /></div>
    <button class="btn btn--block" type="submit">متابعة</button>
  </form>`);

  const closePicker = openSheet(kind === "receive" ? "تحصيل من عميل" : "صرف لمورد", picker);
  picker.onsubmit = (event) => {
    event.preventDefault();
    const amount = Number(picker.querySelector("#amount").value);
    if (!(amount > 0)) return toast("أدخل مبلغاً صحيحاً", "error");
    const contactId = Number(picker.querySelector("#contact").value);
    if (!contactId) return toast("اختر العميل أو المورد", "error");
    closePicker();
    let closePayment = () => {};
    closePayment = openSheet(
      "تفاصيل الدفعة",
      buildPaymentForm({
        kind,
        contactId,
        amount,
        cashAccounts,
        onDone: () => renderPayments(),
        onClose: () => closePayment(),
      })
    );
  };
}

// ---------------------------------------------------------------- contacts

async function renderContacts() {
  setScreen(spinner(), { appbar: appbar({ title: "العملاء والموردون" }), tabbar: tabbar() });
  try {
    const contacts = await loadContacts(true);
    // One record can be both a customer and a supplier; the old app shows it in
    // both tabs, so filter by "is a customer" / "is a supplier" rather than by a
    // single exclusive kind.
    const kind = hashParam("contacts", "customers");
    const isSupplierTab = kind === "suppliers";
    const shown = contacts.filter((c) =>
      isSupplierTab ? c.kind === "supplier" || c.kind === "both" : c.kind === "customer" || c.kind === "both"
    );
    const rows = shown
      .map(
        (contact) => `<li data-search-row><a class="list__item" href="#/contacts/${contact.id}">
        <div class="list__main">
          <div class="list__title">${escapeHtml(contact.name)}</div>
          <div class="list__meta">${contact.kind === "supplier" ? "مورد" : contact.kind === "both" ? "عميل ومورد" : "عميل"}
            ${contact.phone ? `· <span class="num">${escapeHtml(contact.phone)}</span>` : ""}</div>
        </div><span style="color:var(--ink-400)">‹</span></a></li>`
      )
      .join("");

    setScreen(
      el(`<div>
        ${subTabs(
          "contacts",
          [
            { key: "customers", label: "العملاء" },
            { key: "suppliers", label: "الموردون" },
          ],
          kind
        )}
        ${shown.length ? `<div class="card list-search"><label class="field"><span class="field__label">بحث في الجهات</span>
          <input class="input" type="search" data-list-search placeholder="اسم العميل أو المورد أو رقم الهاتف" autocomplete="off" /></label></div>` : ""}
        <div class="card card--flush">
          ${shown.length
            ? `<ul class="list">${rows}</ul><div class="list__empty" data-search-empty hidden>لا توجد نتائج مطابقة للبحث</div>`
            : emptyState("👥", isSupplierTab ? "لا يوجد موردون" : "لا يوجد عملاء", "أضف عميلاً أو مورداً للبدء")}
        </div>
        <div class="action-bar"><button class="btn" data-add>＋ جهة جديدة</button></div>
      </div>`),
      { appbar: appbar({ title: "العملاء والموردون" }), tabbar: tabbar() }
    );

    bindListSearch(document.querySelector(".screen"));
    document.querySelector("[data-add]").onclick = () => {
      const form = el(`<form novalidate>
        <div class="segment">
          <button type="button" class="segment__btn" data-kind="customer" aria-pressed="true">عميل</button>
          <button type="button" class="segment__btn" data-kind="supplier" aria-pressed="false">مورد</button>
        </div>
        <div class="field"><label class="field__label">الاسم</label>
          <input class="input" id="name" required placeholder="اسم الجهة" /></div>
        <div class="field"><label class="field__label">الهاتف</label>
          <input class="input num" id="phone" inputmode="tel" placeholder="01xxxxxxxxx" /></div>
        <div class="field"><label class="field__label">الرقم الضريبي</label>
          <input class="input num" id="tax_number" placeholder="اختياري" /></div>
        <div class="field"><label class="field__label">مدة السداد (يوم)</label>
          <input class="input num" id="terms" type="number" placeholder="30" min="0" inputmode="numeric" /></div>
        <button class="btn btn--block" type="submit">حفظ</button>
      </form>`);

      let kind = "customer";
      form.querySelectorAll("[data-kind]").forEach((button) => {
        button.onclick = () => {
          kind = button.dataset.kind;
          form.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        };
      });

      const close = openSheet("جهة جديدة", form);
      form.onsubmit = async (event) => {
        event.preventDefault();
        const submit = form.querySelector("button[type=submit]");
        submit.disabled = true;
        try {
          await api("/contacts", {
            method: "POST",
            body: {
              name: form.querySelector("#name").value.trim(),
              kind,
              phone: form.querySelector("#phone").value.trim(),
              tax_number: form.querySelector("#tax_number").value.trim(),
              payment_terms_days: Number(form.querySelector("#terms").value) || 30,
            },
          });
          toast("تمت الإضافة", "success");
          close();
          renderContacts();
        } catch (error) {
          toast(error.message, "error");
          submit.disabled = false;
        }
      };
    };
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderContactDetail(contactId) {
  setScreen(spinner(), { appbar: appbar({ title: "كشف حساب", back: "#/contacts" }) });
  try {
    const data = await api(`/contacts/${contactId}/statement`);
    const view = el(`<div>
      <div class="card">
        <h2 class="card__title">${escapeHtml(data.contact.name)}</h2>
        <div class="list__meta">${data.contact.kind === "customer" ? "عميل" : "مورد"}
          ${data.contact.phone ? `· <span class="num">${escapeHtml(data.contact.phone)}</span>` : ""}</div>
        <div class="totals" style="border-top:0;margin-top:12px">
          <div class="totals__row totals__row--grand"><span>الرصيد المستحق</span>
            <span class="num">${money(data.balance)}</span></div>
        </div>
      </div>

      <div class="section-title">الحركات</div>
      <div class="card card--flush table-wrap">
        ${data.movements.length
          ? `<table><thead><tr><th>التاريخ</th><th>البيان</th><th class="num">مدين</th><th class="num">دائن</th><th class="num">الرصيد</th></tr></thead>
            <tbody>${data.movements
              .map(
                (row) => `<tr><td class="num">${date(row.date)}</td>
                <td>${escapeHtml(row.description || row.reference || "—")}</td>
                <td class="num">${Number(row.debit) ? money(row.debit) : "—"}</td>
                <td class="num">${Number(row.credit) ? money(row.credit) : "—"}</td>
                <td class="num">${money(row.balance)}</td></tr>`
              )
              .join("")}</tbody></table>`
          : emptyState("📄", "لا توجد حركات", "لم تُسجّل أي فواتير أو مدفوعات لهذه الجهة")}
      </div>

      <div class="section-title">الفواتير (${data.invoices.length})</div>
      <div class="card card--flush">
        ${data.invoices.length
          ? `<ul class="list">${data.invoices
              .map(
                (invoice) => `<li><a class="list__item" href="#/invoices/${invoice.id}">
                <div class="list__main"><div class="list__title num">${escapeHtml(invoice.number)}</div></div>
                <div style="text-align:end"><div class="list__value num">${money(invoice.total)}</div>
                  <div style="margin-top:4px">${statusBadge(invoice.status)}</div></div></a></li>`
              )
              .join("")}</ul>`
          : '<div class="list__meta" style="padding:16px">لا توجد فواتير</div>'}
      </div>
    </div>`);
    setScreen(view, { appbar: appbar({ title: data.contact.name, back: "#/contacts" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل الكشف", error.message), { tabbar: tabbar() });
  }
}

// ---------------------------------------------------------------- reports

/* The report catalogue comes from the API, so this menu cannot drift from the
 * endpoints that exist: a report is listed because the server says it is there.
 * Each report declares the filters it accepts, and one generic renderer shows
 * whatever shape the report returns — a block of totals, tables of rows, or
 * both — so a report added on the server needs no new code here.
 *
 * Every report can be downloaded as a real .xlsx, built server-side from the
 * same figures on screen. */

const COLUMN_LABELS = {
  code: "الكود", name: "الاسم", name_ar: "الاسم", account: "الحساب", account_id: "الحساب",
  type: "النوع", debit: "مدين", credit: "دائن", balance: "الرصيد", amount: "المبلغ",
  total: "الإجمالي", date: "التاريخ", entry_date: "التاريخ", issue_date: "تاريخ الفاتورة",
  due_date: "تاريخ الاستحقاق", reference: "المرجع", memo: "البيان", number: "الرقم",
  description: "الوصف", quantity: "الكمية", unit_price: "السعر", unit_cost: "التكلفة",
  cost: "التكلفة", revenue: "الإيراد", profit: "الربح", margin_percent: "الهامش %",
  share_percent: "النسبة %", tax: "الضريبة", net: "الصافي", gross: "الإجمالي",
  discount: "الخصم", contact: "الجهة", contact_id: "الجهة", customer: "العميل",
  supplier: "المورد", item: "الصنف", item_id: "الصنف", warehouse: "المخزن",
  status: "الحالة", invoice_count: "عدد الفواتير", count: "العدد", outstanding: "المتبقي",
  paid: "المدفوع", opening: "الافتتاحي", closing: "الختامي", running_balance: "الرصيد",
  balance_before: "الرصيد قبل", age_days: "العمر (يوم)", days: "الأيام", bucket: "الفئة",
  current: "جاري", value: "القيمة", quantity_remaining: "الكمية المتبقية",
  quantity_received: "الكمية المستلمة", days_overdue: "أيام التأخير", limit: "الحد الأقصى",
  month: "الشهر", year: "السنة", shortfall: "النقص", reorder_level: "حد الطلب",
  party: "الجهة", kind: "النوع", source: "المصدر",
  available: "المتاح", on_hand: "المتاح", tax_total: "إجمالي الضريبة", tax_rate: "نسبة الضريبة",
  cost_of_sales: "تكلفة المبيعات", gross_profit: "الربح الإجمالي", net_profit: "صافي الربح",
  total_revenue: "إجمالي الإيرادات", total_expenses: "إجمالي المصروفات",
  total_cost_of_sales: "إجمالي تكلفة المبيعات", total_assets: "إجمالي الأصول",
  total_liabilities: "إجمالي الالتزامات", total_equity: "حقوق الملكية",
  total_debit: "إجمالي المدين", total_credit: "إجمالي الدائن", total_value: "إجمالي القيمة",
  total_quantity: "إجمالي الكمية", total_in: "إجمالي الوارد", total_out: "إجمالي المنصرف",
  receivables: "المستحق لك", payables: "المستحق عليك", inventory_value: "قيمة المخزون",
  cash: "النقدية", output_tax: "ضريبة المخرجات", input_tax: "ضريبة المدخلات",
  net_payable: "صافي المستحق", overdue_count: "عدد المتأخرات", overdue_total: "إجمالي المتأخرات",
  balanced: "متوازن", costing_method: "طريقة التكلفة", periods: "الفترات",
  cost_of_goods_sold: "تكلفة المبيعات", total_purchases: "إجمالي المشتريات",
  average_invoice: "متوسط الفاتورة", invoices: "الفواتير", lines: "البنود",
  movements: "الحركات", entries: "القيود", contacts: "الجهات", customers: "العملاء",
  suppliers: "الموردون", items: "الأصناف", accounts: "الحسابات", rows: "الصفوف",
  months: "الشهور", bands: "الفئات", buckets: "الفئات", by_type: "حسب النوع",
  asset_rows: "الأصول", liability_rows: "الالتزامات", equity_rows: "حقوق الملكية",
  inflows: "التدفقات الداخلة", outflows: "التدفقات الخارجة", net_change: "صافي التغير",
  discount_total: "إجمالي الخصم", sold_quantity: "الكمية المبيعة",
};

const REPORT_PARAM_LABELS = {
  start: "من تاريخ", end: "إلى تاريخ", upto: "حتى تاريخ",
  as_of: "بتاريخ", days: "عدد الأيام", year: "السنة", limit: "الحد الأقصى",
};

// A pivot column key is a measure plus a dimension value ("net مبيعات"), so an
// unknown key is translated token by token before falling back to the raw text.
const columnLabel = (key) => {
  if (COLUMN_LABELS[key]) return COLUMN_LABELS[key];
  const text = String(key).replace(/_/g, " ");
  const translated = text
    .split(" ")
    .map((token) => COLUMN_LABELS[token] || token)
    .join(" ");
  return translated;
};
const isPercentKey = (key) => /(percent|margin)/.test(key);
const isDateKey = (key) => /(^|_)(date|received_at|closed_at|as_of)($|_)/.test(key) || key === "date";
const isMoneyKey = (key) =>
  /(amount|total|balance|cost|revenue|income|expense|profit|value|price|tax|debit|credit|discount|paid|outstanding|closing|opening|due|net|gross|cash|receivables|payables|shortfall|spend)/.test(key) &&
  !isPercentKey(key) && !/(count|quantity|qty|days)/.test(key);

function formatCell(key, value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (isPercentKey(key)) return `${Number(value).toFixed(2)}%`;
  if (isMoneyKey(key)) return money(value);
  if (isDateKey(key)) return date(value);
  if (typeof value === "number" && !Number.isInteger(value)) return Number(value).toFixed(2);
  return escapeHtml(String(value));
}

/** A row with nested objects collapsed into columns, matching the Excel export. */
function flattenRow(row) {
  const flat = {};
  for (const [key, value] of Object.entries(row)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [inner, innerValue] of Object.entries(value)) flat[`${key} ${inner}`] = innerValue;
    } else if (Array.isArray(value)) {
      flat[`${key} count`] = value.length;
    } else {
      flat[key] = value;
    }
  }
  return flat;
}

/* A report row that names an account, an item or a party links to that thing's
 * own screen. The id that makes the link work is machinery, not information, so
 * it is hidden rather than shown as a bare number column. */
const DRILLDOWN_TARGETS = [
  { id: "account_id", columns: ["code", "name", "name_ar", "account"], href: (id) => `#/ledger/${id}` },
  { id: "contact_id", columns: ["name", "name_ar", "contact", "party"], href: (id) => `#/contacts/${id}` },
  {
    id: "item_id",
    columns: ["item_name", "item_name_ar", "name", "name_ar", "item", "code", "sku"],
    href: (id) => `#/inventory/item/${id}`,
  },
];
const HIDDEN_COLUMNS = DRILLDOWN_TARGETS.map((target) => target.id);

/** The screen a row's ``key`` cell should open, or "" when it opens nothing. */
function drilldownHref(row, key) {
  for (const target of DRILLDOWN_TARGETS) {
    if (!target.columns.includes(key)) continue;
    const id = Number(row[target.id]);
    if (id) return target.href(id);
  }
  return "";
}

function reportTable(rows) {
  if (!rows.length) return emptyState("✓", "لا توجد بيانات", "لا شيء لعرضه في هذا القسم");
  const flat = rows.map(flattenRow);
  const columns = [];
  for (const row of flat)
    for (const key of Object.keys(row))
      if (!columns.includes(key) && !HIDDEN_COLUMNS.includes(key)) columns.push(key);
  const numeric = (key) => (isMoneyKey(key) || isPercentKey(key) ? "num" : "");
  return `<div class="card card--flush table-wrap"><table>
    <thead><tr>${columns
      .map((key) => `<th class="${numeric(key)}">${escapeHtml(columnLabel(key))}</th>`)
      .join("")}</tr></thead>
    <tbody>${flat
      .map((row) => {
        return `<tr>${columns
          .map((key) => {
            const cell = formatCell(key, row[key]);
            const href = drilldownHref(row, key);
            return `<td class="${numeric(key)}">${href ? `<a href="${href}">${cell}</a>` : cell}</td>`;
          })
          .join("")}</tr>`;
      })
      .join("")}</tbody></table></div>`;
}

/* The custom (pivot) report: the user picks dimensions and measures from a
 * fixed list, so nothing they choose can reach the database as SQL. The lists
 * mirror the server whitelist; an unknown name is rejected there regardless. */
const PIVOT_DIMENSIONS = [
  ["party", "الجهة"], ["item", "الصنف"], ["warehouse", "المخزن"],
  ["month", "الشهر"], ["year", "السنة"], ["kind", "النوع"], ["source", "المصدر"],
];
const PIVOT_MEASURES = [
  ["net", "صافي"], ["cost", "التكلفة"], ["profit", "الربح"],
  ["quantity", "الكمية"], ["tax", "الضريبة"], ["discount", "الخصم"], ["total", "الإجمالي"],
];

/** A chip list: tap to toggle, so it works with a thumb on a phone. */
function pivotChips(target, options, selected) {
  return `<div class="chips" data-chips="${target}">${options
    .map(
      ([key, label]) =>
        `<button type="button" class="chip${selected.includes(key) ? " chip--on" : ""}"
          data-value="${key}" aria-pressed="${selected.includes(key)}">${escapeHtml(label)}</button>`
    )
    .join("")}</div>`;
}

function pivotParams(view) {
  const params = {};
  for (const target of ["rows", "columns", "values"]) {
    const chosen = [...view.querySelectorAll(`[data-chips="${target}"] .chip--on`)].map((c) => c.dataset.value);
    if (chosen.length) params[target] = chosen.join(",");
  }
  for (const name of ["start", "end", "kind"]) {
    const input = view.querySelector(`[data-param="${name}"]`);
    if (input && input.value) params[name] = input.value;
  }
  return params;
}

function pivotPanel(params) {
  const rows = (params.rows || "month").split(",").filter(Boolean);
  const columns = (params.columns || "").split(",").filter(Boolean);
  const values = (params.values || "net").split(",").filter(Boolean);
  return `<div class="card">
    <div class="field"><label class="field__label">الصفوف (اضغط للاختيار)</label>
      ${pivotChips("rows", PIVOT_DIMENSIONS, rows)}</div>
    <div class="field"><label class="field__label">الأعمدة (اختياري)</label>
      ${pivotChips("columns", PIVOT_DIMENSIONS, columns)}</div>
    <div class="field"><label class="field__label">القيم</label>
      ${pivotChips("values", PIVOT_MEASURES, values)}</div>
    <div class="field"><label class="field__label">من تاريخ</label>
      <input class="input" type="date" data-param="start" value="${escapeHtml(params.start || "")}" /></div>
    <div class="field"><label class="field__label">إلى تاريخ</label>
      <input class="input" type="date" data-param="end" value="${escapeHtml(params.end || "")}" /></div>
    <div class="field"><label class="field__label">نوع الفاتورة</label>
      <select class="input" data-param="kind">
        <option value="">الكل</option>
        <option value="sales"${params.kind === "sales" ? " selected" : ""}>مبيعات</option>
        <option value="purchase"${params.kind === "purchase" ? " selected" : ""}>مشتريات</option>
      </select></div>
    <button class="btn btn--block" type="button" data-run>تشغيل التقرير</button>
  </div>`;
}

/** Render any report payload: totals block, then a table per list. */
function renderReportBody(data) {
  // Keys starting with "_" describe the report (its dimensions and measures),
  // not its data, so they are not rendered as tables.
  const entries = Object.entries(data).filter(([key]) => !key.startsWith("_"));
  const scalars = entries.filter(([, v]) => v === null || typeof v !== "object");
  const maps = entries.filter(([, v]) => v && typeof v === "object" && !Array.isArray(v));
  const tables = entries.filter(([, v]) => Array.isArray(v) && v.some((row) => row && typeof row === "object"));
  const lists = entries.filter(([, v]) => Array.isArray(v) && v.every((row) => row === null || typeof row !== "object"));

  let html = "";
  if (scalars.length) {
    html += `<div class="card">${scalars
      .map(
        ([key, value]) => `<div class="totals__row"><span>${escapeHtml(columnLabel(key))}</span>
          <span class="num">${formatCell(key, value)}</span></div>`
      )
      .join("")}</div>`;
  }
  for (const [key, value] of maps) {
    const inner = Object.entries(value).filter(([, v]) => v === null || typeof v !== "object");
    if (!inner.length) continue;
    html += `<div class="section-title">${escapeHtml(columnLabel(key))}</div>
      <div class="card">${inner
        .map(
          ([innerKey, innerValue]) => `<div class="totals__row"><span>${escapeHtml(columnLabel(innerKey))}</span>
            <span class="num">${formatCell(innerKey, innerValue)}</span></div>`
        )
        .join("")}</div>`;
  }
  for (const [key, value] of tables) {
    html += `<div class="section-title">${escapeHtml(columnLabel(key))}</div>${reportTable(value)}`;
  }
  for (const [key, value] of lists) {
    if (!value.length) continue;
    html += `<div class="section-title">${escapeHtml(columnLabel(key))}</div>
      <div class="card card--flush"><ul class="list">${value
        .map((item) => `<li class="list__item"><div class="list__main">${formatCell(key, item)}</div></li>`)
        .join("")}</ul></div>`;
  }
  return html || emptyState("✓", "لا توجد بيانات", "لا شيء لعرضه في هذا التقرير");
}

/** Read the filter inputs into a params object, omitting blanks. */
function reportParams(view, spec) {
  const params = {};
  for (const name of spec.params) {
    const input = view.querySelector(`[data-param="${name}"]`);
    if (input && input.value) params[name] = input.value;
  }
  return params;
}

function reportFilterBar(spec) {
  if (!spec.params.length) return "";
  const fields = spec.params
    .map((name) => {
      const type = ["days", "year", "limit", "warehouse_id"].includes(name) ? "number" : "date";
      // Left blank on purpose: the server applies its own default, and a
      // prefilled "50" would be sent as if the user had chosen it.
      const hint = name === "limit" ? 'placeholder="20"' : "";
      return `<div class="field"><label class="field__label">${escapeHtml(REPORT_PARAM_LABELS[name] || name)}</label>
        <input class="input" type="${type}" data-param="${escapeHtml(name)}" ${hint} /></div>`;
    })
    .join("");
  return `<div class="card">${fields}<button class="btn btn--block" type="button" data-run>تشغيل التقرير</button></div>`;
}

/**
 * Fetch a workbook and hand it to the browser as a download.
 *
 * A plain link would not carry the bearer token, so the file is fetched with
 * the usual headers and saved from a blob URL.
 */
async function downloadWorkbook(path, params, label) {
  const query = new URLSearchParams(params || {}).toString();
  const response = await fetch(`${API_BASE}${path}${query ? `?${query}` : ""}`, {
    headers: {
      Authorization: `Bearer ${store.accessToken}`,
      "X-Company-Id": String(store.companyId),
    },
  });
  if (!response.ok) throw new Error("تعذّر التصدير إلى Excel");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${label}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  toast("تم تنزيل ملف Excel", "success");
}

function downloadReport(key, params, label) {
  return downloadWorkbook(`/reports/${key}/export.xlsx`, params, label);
}

let reportCatalog = null;

async function loadReportCatalog() {
  if (!reportCatalog) reportCatalog = await api("/reports/catalog");
  return reportCatalog;
}

async function renderReports() {
  setScreen(spinner(), { appbar: appbar({ title: "التقارير" }), tabbar: tabbar() });
  try {
    const catalog = await loadReportCatalog();
    const view = el(`<div>
      <div class="field field--inline"><input class="input" type="search" id="report-search"
        placeholder="ابحث عن تقرير…" autocomplete="off" />
        <button class="btn btn--ghost btn--sm" type="button" data-clear-search hidden>مسح</button></div>
      <div data-categories>${catalog.categories
        .map(
          (category) => `<div data-category>
            <div class="section-title">${escapeHtml(category.label)}</div>
            <div class="card card--flush"><ul class="list">${category.reports
              .map(
                (report) => `<li data-report="${escapeHtml(report.key)}" data-label="${escapeHtml(report.label)}">
                  <a class="list__item" href="#/reports/${report.key}">
                    <span style="font-size:1.4rem">${report.icon}</span>
                    <div class="list__main">
                      <div class="list__title">${escapeHtml(report.label)}</div>
                      ${report.description ? `<div class="list__meta">${escapeHtml(report.description)}</div>` : ""}
                    </div>
                    <span style="color:var(--ink-400)">‹</span></a></li>`
              )
              .join("")}</ul></div></div>`
        )
        .join("")}</div>
      <div class="section-title">الدفتر اليومي</div>
      <div class="card card--flush"><ul class="list"><li><a class="list__item" href="#/journal">
        <span style="font-size:1.4rem">📒</span>
        <div class="list__main"><div class="list__title">القيود المحاسبية</div>
          <div class="list__meta">عرض وإضافة قيود يدوية</div></div>
        <span style="color:var(--ink-400)">‹</span></a></li></ul></div>
    </div>`);

    // A live filter: typing hides reports whose name does not match, and hides
    // a category once none of its reports match.
    const searchInput = view.querySelector("#report-search");
    const clearButton = view.querySelector("[data-clear-search]");
    const applyFilter = (term) => {
      view.querySelectorAll("[data-report]").forEach((node) => {
        node.hidden = Boolean(term) && !node.dataset.label.includes(term);
      });
      view.querySelectorAll("[data-category]").forEach((node) => {
        node.hidden = !node.querySelector("[data-report]:not([hidden])");
      });
      clearButton.hidden = !term;
    };
    searchInput.addEventListener("input", (event) => applyFilter(event.target.value.trim()));
    clearButton.onclick = () => {
      searchInput.value = "";
      applyFilter("");
      searchInput.focus();
    };

    setScreen(view, { appbar: appbar({ title: "التقارير" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل التقارير", error.message), { tabbar: tabbar() });
  }
}

async function renderReport(key, params = {}, back = "#/reports") {
  const catalog = await loadReportCatalog().catch(() => null);
  const spec =
    catalog?.categories.flatMap((c) => c.reports).find((r) => r.key === key) ||
    { key, label: "تقرير", params: [], icon: "📄" };
  setScreen(spinner(), { appbar: appbar({ title: spec.label, back }) });

  const draw = async () => {
    const query = new URLSearchParams(params).toString();
    const data = await api(`/reports/${key}${query ? `?${query}` : ""}`);
    const isPivot = spec.key === "custom";
    const view = el(`<div>
      ${isPivot ? pivotPanel(params) : reportFilterBar(spec)}
      <div class="action-bar">
        <button class="btn btn--ghost" type="button" data-export>⬇️ تصدير Excel</button>
      </div>
      ${renderReportBody(data)}
    </div>`);

    // Chips toggle in place; a pivot needs no re-render just to change a choice.
    view.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        chip.classList.toggle("chip--on");
        chip.setAttribute("aria-pressed", chip.classList.contains("chip--on"));
      });
    });

    // Keep the entered filters so the export uses the same range on screen.
    for (const [name, value] of Object.entries(params)) {
      const input = view.querySelector(`[data-param="${name}"]`);
      if (input) input.value = value;
    }
    view.querySelector("[data-run]")?.addEventListener("click", () =>
      renderReport(key, isPivot ? pivotParams(view) : reportParams(view, spec), back)
    );
    view.querySelector("[data-export]").addEventListener("click", async (event) => {
      event.target.disabled = true;
      try {
        await downloadReport(key, isPivot ? pivotParams(view) : reportParams(view, spec), spec.label);
      } catch (error) {
        toast(error.message, "error");
      } finally {
        event.target.disabled = false;
      }
    });

    setScreen(view, { appbar: appbar({ title: spec.label, back }) });
  };

  try {
    await draw();
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل التقرير", error.message), { appbar: appbar({ title: spec.label, back }) });
  }
}

// ---------------------------------------------------------------- journal

async function renderJournal() {
  setScreen(spinner(), { appbar: appbar({ title: "قيود اليومية", back: "#/reports" }) });
  try {
    const start = hashParam("jr_start");
    const end = hashParam("jr_end");
    const query = new URLSearchParams();
    if (start) query.set("start", start);
    if (end) query.set("end", end);
    const entries = await api(`/journal${query.toString() ? `?${query}` : ""}`);
    const view = el(`<div>
      ${periodFilter("jr", start, end)}
      <div class="card card--flush">
        ${entries.length
          ? `<ul class="list">${entries
              .map(
                (entry) => `<li><div class="list__item">
                <div class="list__main">
                  <div class="list__title">${escapeHtml(entry.memo || entry.reference || "قيد")}</div>
                  <div class="list__meta"><span class="num">${date(entry.entry_date)}</span>
                    · ${entry.source_type === "manual" ? "يدوي" : escapeHtml(entry.source_type)}
                    ${entry.reverses_entry_id ? " · قيد عكسي" : ""}</div>
                </div>
                <div class="list__value num">${money(
                  entry.lines.reduce((sum, line) => sum + Number(line.debit), 0)
                )}</div></div></li>`
              )
              .join("")}</ul>`
          : emptyState(
              "📒",
              "لا توجد قيود",
              start || end ? "لا شيء في هذه الفترة — جرّب توسيع الفلتر" : "أنشئ قيداً يدوياً"
            )}
      </div>
      <div class="action-bar"><a class="btn" href="#/journal/new">＋ قيد يدوي</a></div>
    </div>`);
    setScreen(view, { appbar: appbar({ title: "قيود اليومية", back: "#/reports" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderJournalForm() {
  const accounts = await loadAccounts();
  const view = el(`<form novalidate>
    <div class="card">
      <div class="field"><label class="field__label">التاريخ</label>
        <input class="input" type="date" id="entry_date" value="${today()}" required /></div>
      <div class="field"><label class="field__label">البيان</label>
        <input class="input" id="memo" placeholder="وصف القيد" /></div>
      <div class="field"><label class="field__label">المرجع</label>
        <input class="input num" id="reference" placeholder="اختياري" /></div>
    </div>
    <div class="section-title">البنود (مدين = دائن)</div>
    <div id="lines"></div>
    <button type="button" class="btn btn--ghost btn--block" data-add>＋ إضافة سطر</button>
    <div class="card" style="margin-top:12px">
      <div class="totals__row"><span>إجمالي المدين</span><span class="num" data-debits>0.00</span></div>
      <div class="totals__row"><span>إجمالي الدائن</span><span class="num" data-credits>0.00</span></div>
      <div class="totals__row totals__row--grand"><span>الفرق</span><span class="num" data-diff>0.00</span></div>
    </div>
    <div class="action-bar"><button class="btn" type="submit">ترحيل القيد</button>
      <button class="btn btn--ghost" type="button" data-nav="#/journal">إلغاء</button></div>
  </form>`);

  const linesHost = view.querySelector("#lines");
  const accountOptions = accounts
    .filter((a) => !a.is_group)
    .map((a) => `<option value="${a.id}">${escapeHtml(a.code)} — ${escapeHtml(a.name_ar || a.name)}</option>`)
    .join("");
  // No account is preselected: a balancing entry on the wrong account looks
  // correct to the balance check and is only caught at audit time.
  const blankAccount = '<option value="">— اختر الحساب —</option>';

  function addLine() {
    const node = el(`<div class="line-editor">
      <div class="line-editor__head"><span>سطر</span>
        <button type="button" class="btn btn--ghost btn--sm" data-remove>حذف</button></div>
      <div class="field"><label class="field__label">الحساب</label>
        <select class="select" data-account>${blankAccount}${accountOptions}</select></div>
      <div class="line-editor__row">
        <div class="field"><label class="field__label">مدين</label>
          <input class="input num" data-debit type="number" step="0.01" min="0" placeholder="0.00" inputmode="decimal" /></div>
        <div class="field"><label class="field__label">دائن</label>
          <input class="input num" data-credit type="number" step="0.01" min="0" placeholder="0.00" inputmode="decimal" /></div>
      </div>
      <div class="field"><label class="field__label">البيان</label>
        <input class="input" data-description placeholder="اختياري" /></div>
    </div>`);
    node.querySelector("[data-remove]").onclick = () => {
      node.remove();
      recalc();
    };
    node.addEventListener("input", recalc);
    linesHost.appendChild(node);
  }

  function collect() {
    return [...linesHost.querySelectorAll(".line-editor")].map((node) => ({
      account_id: Number(node.querySelector("[data-account]").value),
      debit: Number(node.querySelector("[data-debit]").value) || 0,
      credit: Number(node.querySelector("[data-credit]").value) || 0,
      description: node.querySelector("[data-description]").value.trim(),
    }));
  }

  function recalc() {
    const lines = collect();
    const debits = lines.reduce((sum, line) => sum + line.debit, 0);
    const credits = lines.reduce((sum, line) => sum + line.credit, 0);
    const diff = debits - credits;
    view.querySelector("[data-debits]").textContent = money(debits);
    view.querySelector("[data-credits]").textContent = money(credits);
    const diffNode = view.querySelector("[data-diff]");
    diffNode.textContent = money(diff);
    diffNode.style.color = Math.abs(diff) < 0.005 ? "var(--ok-fg)" : "var(--danger-fg)";
    const submit = view.querySelector("button[type=submit]");
    submit.disabled = Math.abs(diff) >= 0.005;
  }

  view.querySelector("[data-add]").onclick = () => {
    addLine();
    addLine();
  };

  view.onsubmit = async (event) => {
    event.preventDefault();
    const lines = collect();
    if (lines.some((line) => !line.account_id)) return toast("اختر حساباً لكل سطر", "error");
    const submit = view.querySelector("button[type=submit]");
    submit.disabled = true;
    submit.textContent = "جارٍ الترحيل...";
    try {
      await api("/journal", {
        method: "POST",
        body: {
          entry_date: view.querySelector("#entry_date").value,
          memo: view.querySelector("#memo").value.trim(),
          reference: view.querySelector("#reference").value.trim(),
          lines,
        },
      });
      toast("تم ترحيل القيد", "success");
      location.hash = "#/journal";
    } catch (error) {
      toast(error.message, "error");
      submit.textContent = "ترحيل القيد";
      recalc();
    }
  };

  addLine();
  addLine();
  recalc();
  setScreen(view, { appbar: appbar({ title: "قيد يدوي", back: "#/journal" }) });
}

// ------------------------------------------------- accounts (cash & banks)

/** Cash and bank accounts are assets under 1xxx. A "cash" account is 1010 and
 * its children; a "bank" account is 1020 and its children. Anything else under
 * assets (receivables, inventory) is not cash, so it stays out of this screen. */
const CASH_ROOTS = { cash: "1010", bank: "1020" };

async function renderAccounts() {
  const expanded = new Set((hashParam("open") || "cash,bank").split(",").filter(Boolean));
  setScreen(spinner(), { appbar: appbar({ title: "الحسابات النقدية والبنوك" }), tabbar: tabbar() });
  try {
    const [accounts, report] = await Promise.all([loadAccounts(true), api("/reports/account-balances")]);
    // account-balances groups by type and carries the live balance, so one call
    // gives both the tree and the numbers without a request per account.
    const balances = new Map();
    for (const group of Object.values(report.by_type || {})) {
      for (const a of group) balances.set(a.id, a);
    }
    const byParent = new Map();
    for (const a of accounts) {
      const key = a.parent_id ?? 0;
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(a);
    }
    const balanceOf = (a) => Number(balances.get(a.id)?.balance ?? 0);

    // A root's balance is the sum of its whole subtree, because the leaf holds
    // the money and the group is only a heading.
    const subtreeBalance = (id) => {
      const children = byParent.get(id) || [];
      if (!children.length) return balanceOf(accounts.find((a) => a.id === id) || {});
      return children.reduce((sum, child) => sum + subtreeBalance(child.id), 0);
    };

    const rowsFor = (root, depth) => {
      const children = byParent.get(root.id) || [];
      return children
        .map((child) => {
          const hasChildren = (byParent.get(child.id) || []).length > 0;
          const open = expanded.has(`c${child.id}`);
          const arrow = hasChildren
            ? `<button class="tree-toggle" type="button" data-toggle-account="${child.id}"
                 aria-expanded="${open}" aria-label="إظهار الحسابات الفرعية">${open ? "▾" : "▸"}</button>`
            : '<span class="tree-toggle tree-toggle--empty"></span>';
          const row = `<li><div class="list__item">
            <div class="list__main" style="padding-inline-start:${depth * 14}px">
              <div class="list__title">${arrow}<a href="#/ledger/${child.id}">${escapeHtml(child.name_ar || child.name)}</a></div>
              <div class="list__meta num">${escapeHtml(child.code)}</div></div>
            <div class="list__value num">${money(subtreeBalance(child.id))}</div></div></li>`;
          return open ? row + rowsFor(child, depth + 1) : row;
        })
        .join("");
    };

    const groups = Object.entries(CASH_ROOTS).map(([group, code]) => {
      const root = accounts.find((a) => a.code === code);
      if (!root) return "";
      const open = expanded.has(group);
      const children = byParent.get(root.id) || [];
      return `<div class="section-title">${group === "cash" ? "النقدية" : "البنك"}</div>
        <div class="card card--flush">
          <div class="list__item list__item--head">
            <div class="list__main">
              <div class="list__title">
                <button class="tree-toggle" type="button" data-toggle-account="${group}"
                  aria-expanded="${open}" aria-label="إظهار/إخفاء">${open ? "▾" : "▸"}</button>
                ${escapeHtml(root.name_ar || root.name)}
              </div>
              <div class="list__meta num">${escapeHtml(root.code)}</div></div>
            <div class="list__value num">${money(subtreeBalance(root.id))}</div>
          </div>
          ${open ? `<ul class="list">${children.length ? rowsFor(root, 1) : '<li class="list__empty">لا توجد حسابات فرعية</li>'}</ul>` : ""}
        </div>`;
    }).join("");

    const view = el(`<div>
      ${groups || emptyState("🏦", "لا توجد حسابات نقدية", "أضف حساب نقدية أو بنك للبدء")}
      <div class="action-bar">
        <button class="btn" data-add-cash>＋ حساب جديد</button>
        <a class="btn btn--ghost" href="#/ledger">دليل الحسابات</a>
      </div>
    </div>`);

    view.querySelectorAll("[data-toggle-account]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.toggleAccount;
        const token = ["cash", "bank"].includes(key) ? key : `c${key}`;
        if (expanded.has(token)) expanded.delete(token);
        else expanded.add(token);
        location.hash = `#/accounts?open=${[...expanded].join(",")}`;
      };
    });
    view.querySelector("[data-add-cash]").onclick = () => openAccountSheet(accounts, renderAccounts);

    setScreen(view, { appbar: appbar({ title: "الحسابات النقدية والبنوك" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/* Any leaf account can be added from here, not just cash and bank. The API
   allows a child under any parent of the same type; it only refuses a group
   heading or a code outside the parent's branch. So every account of the
   chosen type is offered as a parent — 1010 and 1020 included, which is where
   sub-bank accounts like 1021 belong. */
function openAccountSheet(accounts, onDone) {
  if (!accounts.length) {
    toast("دليل الحسابات لم يُهيأ بعد", "error");
    return;
  }

  const typeLabel = { asset: "الأصول", liability: "الالتزامات", equity: "حقوق الملكية", income: "الإيرادات", expense: "المصروفات" };
  const typeOptions = Object.keys(typeLabel)
    .filter((type) => accounts.some((a) => a.type === type))
    .map((type) => `<option value="${type}">${typeLabel[type]}</option>`)
    .join("");

  const form = el(`<form novalidate>
    <div class="field"><label class="field__label">النوع</label>
      <select class="select" id="acc_type">${typeOptions}</select></div>
    <div class="field"><label class="field__label">الحساب الأب</label>
      <select class="select" id="acc_parent"></select></div>
    <div class="field"><label class="field__label">الاسم</label>
      <input class="input" id="acc_name" required placeholder="مثال: خزينة الفرع، مصروف إيجار" /></div>
    <div class="field"><label class="field__label">كود الحساب</label>
      <input class="input num" id="acc_code" placeholder="اتركه فارغاً للتوليد التلقائي" inputmode="numeric" /></div>
    <p style="font-size:.8rem;color:var(--ink-500);margin:0 0 12px">
      الحسابات الرئيسية والتجميعية ثابتة ولا تُنشأ من هنا — بتضيف حساب فرعي فقط.
    </p>
    <button class="btn btn--block" type="submit">حفظ الحساب</button>
  </form>`);

  const typeSelect = form.querySelector("#acc_type");
  const parentSelect = form.querySelector("#acc_parent");

  // The account's type is taken from its parent — the API rejects a mismatch —
  // so the parent list follows the type selector.
  const fillParents = () => {
    const options = accounts
      .filter((a) => a.type === typeSelect.value)
      .sort((a, b) => a.code.localeCompare(b.code));
    parentSelect.innerHTML = options
      .map((a) => `<option value="${a.id}">${escapeHtml(a.code)} — ${escapeHtml(a.name_ar || a.name)}</option>`)
      .join("");
  };
  typeSelect.onchange = fillParents;
  fillParents();

  const close = openSheet("حساب جديد", form);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const type = typeSelect.value;
    const name = form.querySelector("#acc_name").value.trim();
    if (!name) return toast("أدخل اسم الحساب", "error");
    const parentId = Number(parentSelect.value);
    const parentAccount = accounts.find((a) => a.id === parentId);
    if (!parentAccount) return toast("اختر الحساب الأب", "error");
    // Number the new account by continuing the parent's own code — 1021, 1022
    // under 1020 — because the API rejects a code outside the parent's prefix.
    let code = form.querySelector("#acc_code").value.trim();
    if (!code) {
      const base = Number(parentAccount.code);
      const used = new Set(
        accounts.filter((a) => a.parent_id === parentId).map((a) => Number(a.code)).filter(Number.isFinite),
      );
      let candidate = base + 1;
      while (used.has(candidate)) candidate += 1;
      code = String(candidate);
    }
    try {
      await api("/accounts", {
        method: "POST",
        body: { code, name, name_ar: name, type, parent_id: parentId, is_group: false },
      });
      toast("تم إضافة الحساب", "success");
      close();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
    }
  };
}
// ------------------------------------------------- inventory (items, warehouses, stock)

/* The inventory module is four lists behind one route: balances, the item
   catalogue, the warehouses and the movement ledger. Movements (receipt, issue,
   transfer, damage, count) are recorded from a sheet, so a storekeeper can move
   stock from a phone without leaving the screen. */

const ACCOUNT_TYPE_LABELS = {
  asset: "الأصول",
  liability: "الالتزامات",
  equity: "حقوق الملكية",
  income: "الإيرادات",
  expense: "المصروفات",
};

const ITEM_TYPE_LABELS = {
  purchased: "مُشترى",
  manufactured: "مُصنَّع",
  both: "مُشترى ومُصنَّع",
  service: "خدمة",
};

const MOVEMENT_KIND_LABELS = {
  opening: "رصيد افتتاحي",
  receipt: "استلام",
  issue: "صرف",
  transfer_in: "تحويل وارد",
  transfer_out: "تحويل صادر",
  production_issue: "صرف للإنتاج",
  production_receipt: "استلام من الإنتاج",
  adjustment_in: "تسوية بالزيادة",
  adjustment_out: "تسوية بالنقص",
  damage: "هالك",
};

const itemLabel = (item) => item?.name_ar || item?.name || "";

/**
 * One item's card: what is on hand, where it sits, and every movement that
 * brought it there.
 *
 * This is the screen a shopkeeper opens when the count does not match — the
 * stock tab answers "how much of everything", this answers "why is this one
 * what it is", which is a different question.
 */
async function renderItemCard(itemId) {
  setScreen(spinner(), { appbar: appbar({ title: "بطاقة الصنف", back: "#/inventory?inv=items" }) });
  try {
    const [item, stock, movements] = await Promise.all([
      api(`/inventory/items/${itemId}`),
      api("/inventory/stock"),
      api(`/inventory/movements?item_id=${itemId}&limit=100`),
    ]);
    const { warehouses } = await loadInventoryLookups();
    const warehouseName = (id) => warehouses.find((w) => w.id === id)?.name || `#${id}`;

    const mine = stock.filter((row) => row.item_id === itemId);
    const onHand = mine.reduce((sum, row) => sum + Number(row.quantity), 0);
    const value = mine.reduce((sum, row) => sum + Number(row.value), 0);
    const unit = mine[0]?.unit || "";

    const stockRows = mine
      .map(
        (row) => `<li><div class="list__item">
        <div class="list__main">
          <div class="list__title">${escapeHtml(row.warehouse_name)}</div>
          <div class="list__meta">${escapeHtml(row.unit)}${row.variant_code ? ` · ${escapeHtml(row.variant_code)}` : ""}</div>
        </div>
        <div style="text-align:end">
          <div class="list__value num">${Number(row.quantity).toLocaleString("en-US")}</div>
          <div class="list__meta num">${money(row.value)}</div>
        </div></div></li>`
      )
      .join("");

    const movementRows = movements
      .map(
        (movement) => `<li><div class="list__item">
        <div class="list__main">
          <div class="list__title">${escapeHtml(MOVEMENT_KIND_LABELS[movement.kind] || movement.kind)}</div>
          <div class="list__meta">${date(movement.movement_date)} · ${escapeHtml(warehouseName(movement.warehouse_id))}
            ${movement.reference ? ` · ${escapeHtml(movement.reference)}` : ""}</div>
        </div>
        <div style="text-align:end">
          <div class="list__value num">${Number(movement.quantity).toLocaleString("en-US")}</div>
          <div class="list__meta num">${money(movement.total_cost)}</div>
        </div></div></li>`
      )
      .join("");

    setScreen(
      el(`<div>
        <div class="card">
          <div class="list__title" style="font-size:1.125rem">${escapeHtml(itemLabel(item))}</div>
          <div class="list__meta num">${escapeHtml(item.code || "—")}
            · ${escapeHtml(ITEM_TYPE_LABELS[item.item_type] || item.item_type)}
            ${item.barcode ? ` · <span dir="ltr">${escapeHtml(item.barcode)}</span>` : ""}</div>
          <div class="list__meta">سعر البيع: <span class="num">${money(item.sale_price)}</span></div>
        </div>
        <div class="kpi-grid">
          <div class="kpi"><div class="kpi__label">الرصيد الحالي</div>
            <div class="kpi__value num">${onHand.toLocaleString("en-US")}</div>
            <div class="kpi__hint">${escapeHtml(unit)}</div></div>
          <div class="kpi kpi--assets"><div class="kpi__label">قيمة المخزون</div>
            <div class="kpi__value num">${money(value)}</div></div>
        </div>
        <div class="section-title">الأرصدة في المخازن</div>
        <div class="card card--flush">
          ${mine.length ? `<ul class="list">${stockRows}</ul>`
            : emptyState("◇", "لا رصيد", "لم يُستلم هذا الصنف في أي مخزن بعد")}
        </div>
        <div class="section-title">آخر الحركات</div>
        <div class="card card--flush">
          ${movements.length ? `<ul class="list">${movementRows}</ul>`
            : emptyState("↕", "لا حركات", "لم تُسجّل أي حركة على هذا الصنف")}
        </div>
        <div class="action-bar">
          ${item.barcode
            ? '<button class="btn btn--ghost" type="button" data-print-label>🏷️ طباعة ملصق</button>'
            : ""}
          ${store.can("item.manage")
            ? '<button class="btn" data-edit-item>✎ تعديل الصنف</button>'
            : ""}
        </div>
      </div>`),
      { appbar: appbar({ title: "بطاقة الصنف", back: "#/inventory?inv=items" }) }
    );

    document.querySelector("[data-print-label]")?.addEventListener("click", (event) =>
      printDocument("/inventory/item-labels/print-token", event.currentTarget, { ids: String(itemId) })
    );

    document.querySelector("[data-edit-item]")?.addEventListener("click", async () => {
      const lookups = await loadInventoryLookups();
      openItemSheet({ ...lookups, itemId }, () => {
        refreshInventoryLookups();
        renderItemCard(itemId);
      });
    });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderInventory() {
  const view = hashParam("inv", "stock");
  const tabs = [
    { key: "stock", label: "الأرصدة" },
    { key: "items", label: "الأصناف" },
    { key: "warehouses", label: "المخازن" },
    { key: "movements", label: "الحركات" },
  ];
  if (view === "items") return renderInventoryItems(tabs, view);
  if (view === "warehouses") return renderInventoryWarehouses(tabs, view);
  if (view === "movements") return renderInventoryMovements(tabs, view);
  return renderInventoryStock(tabs, view);
}

/** Cached lookups so the four tabs and the movement sheet share one fetch. */
async function loadInventoryLookups() {
  if (!store.cache.inventory) {
    const [items, warehouses, units] = await Promise.all([
      api("/inventory/items"),
      api("/inventory/warehouses"),
      api("/inventory/units"),
    ]);
    store.cache.inventory = { items, warehouses, units };
  }
  return store.cache.inventory;
}

function refreshInventoryLookups() {
  store.cache.inventory = null;
}

async function renderInventoryStock(tabs, view) {
  setScreen(spinner(), { appbar: appbar({ title: "الأصناف والمخازن" }), tabbar: tabbar() });
  try {
    const [stock, summary, lookups] = await Promise.all([
      api("/inventory/stock"),
      api("/inventory/summary"),
      loadInventoryLookups(),
    ]);
    // A negative balance means goods left a warehouse that never held them.
    // It cannot be prevented retroactively, so it is surfaced here with a way
    // to correct it instead of sitting quietly in the table.
    const negatives = stock.filter((s) => Number(s.quantity) < 0);
    const rows = stock
      .map(
        (s) => `<tr${Number(s.quantity) < 0 ? ' class="row--negative"' : ""}>
        <td><a href="#/inventory/item/${s.item_id}">${escapeHtml(s.item_name_ar || s.item_name)}</a></td>
        <td>${escapeHtml(s.warehouse_name)}</td>
        <td>${escapeHtml(s.unit)}</td>
        <td class="num">${Number(s.quantity).toLocaleString("en-US")}</td>
        <td class="num">${money(s.unit_cost)}</td>
        <td class="num">${money(s.value)}</td></tr>`
      )
      .join("");
    setScreen(
      el(`<div>
        ${subTabs("inv", tabs, view)}
        <div class="kpi-grid">
          <div class="kpi"><div class="kpi__label">قيمة المخزون</div>
            <div class="kpi__value num">${money(summary.total_value)}</div></div>
          <div class="kpi"><div class="kpi__label">عدد الأصناف</div>
            <div class="kpi__value num">${Number(summary.item_count).toLocaleString("en-US")}</div></div>
          <div class="kpi"><div class="kpi__label">عدد المخازن</div>
            <div class="kpi__value num">${Number(summary.warehouse_count).toLocaleString("en-US")}</div></div>
          <div class="kpi kpi--assets"><div class="kpi__label">طريقة التكلفة</div>
            <div class="kpi__value" style="font-size:1rem">${escapeHtml(summary.costing_method)}</div></div>
        </div>
        ${negatives.length
          ? `<div class="banner banner--danger">
              <strong>${negatives.length} رصيد سالب</strong>
              <div>صُرفت كمية من مخزن لم يكن فيها. سجّل جرداً بالكمية الفعلية لتصحيحه.</div>
            </div>`
          : ""}
        <div class="card card--flush">
          ${stock.length ? `<div class="table-wrap"><table>
            <thead><tr><th>الصنف</th><th>المخزن</th><th>الوحدة</th><th class="num">الكمية</th>
              <th class="num">تكلفة الوحدة</th><th class="num">القيمة</th></tr></thead>
            <tbody>${rows}</tbody></table></div>`
            : emptyState("📦", "لا يوجد مخزون", "أضف أصنافاً واستلم مخزوناً للبدء")}
        </div>
        ${store.can("stock.manage")
          ? `<div class="action-bar"><button class="btn" data-move>⇄ تسجيل حركة مخزون</button></div>`
          : ""}
      </div>`),
      { appbar: appbar({ title: "الأصناف والمخازن" }), tabbar: tabbar() }
    );
    document.querySelector("[data-move]")?.addEventListener("click", () => openMovementSheet(lookups));
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

async function renderInventoryItems(tabs, view) {
  setScreen(spinner(), { appbar: appbar({ title: "الأصناف" }), tabbar: tabbar() });
  try {
    const { units, warehouses } = await loadInventoryLookups();
    const search = hashParam("q");
    const items = await api(`/inventory/items${search ? `?search=${encodeURIComponent(search)}` : ""}`);
    const unitName = (id) => units.find((u) => u.id === id)?.code || "";
    const rows = items
      .map(
        (item) => `<li><button class="list__item" data-item="${item.id}">
        <div class="list__main">
          <div class="list__title">${escapeHtml(itemLabel(item))}</div>
          <div class="list__meta num">${escapeHtml(item.code || "—")}
            · ${escapeHtml(ITEM_TYPE_LABELS[item.item_type] || item.item_type)}
            ${item.base_unit_id ? ` · ${escapeHtml(unitName(item.base_unit_id))}` : ""}
            ${item.track_inventory ? "" : " · لا يتابع مخزوناً"}</div>
          ${item.barcode ? `<div class="list__meta num" dir="ltr">${escapeHtml(item.barcode)}</div>` : ""}
        </div>
        <div style="text-align:end">
          <div class="list__value num">${money(item.sale_price)}</div>
          ${item.is_active ? "" : '<div class="badge">موقوف</div>'}
        </div>
        <span style="color:var(--ink-400)">‹</span></button></li>`
      )
      .join("");
    setScreen(
      el(`<div>
        ${subTabs("inv", tabs, view)}
        <div class="card">
          <div class="field field--inline" style="margin:0">
            <input class="input" id="item-search" type="search" placeholder="ابحث بالاسم أو الكود أو الباركود"
              value="${escapeHtml(search)}" />
            ${search ? '<button class="btn btn--ghost btn--sm" type="button" data-clear-search>مسح</button>' : ""}
          </div>
        </div>
        <div class="card card--flush">
          ${items.length ? `<ul class="list">${rows}</ul>`
            : emptyState("◇", "لا توجد أصناف", "أضف صنفاً ليظهر في الفواتير والمخزون")}
        </div>
        <div class="action-bar">
          <button class="btn btn--ghost" type="button" data-print-labels>🏷️ ملصقات الأصناف</button>
          ${store.can("item.manage")
            ? '<button class="btn" data-new-item>＋ صنف جديد</button>'
            : ""}
        </div>
      </div>`),
      { appbar: appbar({ title: "الأصناف" }), tabbar: tabbar() }
    );

    const searchInput = document.querySelector("#item-search");
    searchInput?.addEventListener("change", () => {
      const value = searchInput.value.trim();
      location.hash = value ? `#/inventory?inv=items&q=${encodeURIComponent(value)}` : "#/inventory?inv=items";
    });
    document.querySelector("[data-clear-search]")?.addEventListener("click", () => {
      location.hash = "#/inventory?inv=items";
    });
    document.querySelector("[data-print-labels]")?.addEventListener("click", (event) =>
      printDocument("/inventory/item-labels/print-token", event.currentTarget)
    );
    document.querySelector("[data-new-item]")?.addEventListener("click", () =>
      openItemSheet({ units, warehouses }, () => {
        refreshInventoryLookups();
        renderInventoryItems(tabs, view);
      })
    );
    document.querySelectorAll("[data-item]").forEach((button) => {
      button.onclick = () => {
        location.hash = `#/inventory/item/${button.dataset.item}`;
      };
    });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/** Camera scanner for the barcode field, with a manual fallback.

    BarcodeDetector ships only in Chromium today, so Safari and Firefox get a
    clear message instead of a dead button. The input stays editable either
    way, because a cheap USB scanner types into it as a keyboard.
 */
function scanBarcode(onValue) {
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) {
    toast("الكاميرا غير مدعومة على هذا المتصفح — اكتب الباركود يدوياً", "error");
    return;
  }
  const sheet = el(`<div class="sheet-backdrop"><div class="sheet">
      <div class="sheet__handle"></div>
      <h2 class="sheet__title">مسح الباركود</h2>
      <video class="scan-video" playsinline muted></video>
      <p class="scan-hint">وجّه الكاميرا نحو الباركود</p>
      <button class="btn btn--ghost btn--block" type="button" data-stop>إلغاء</button>
    </div></div>`);
  const video = sheet.querySelector("video");
  const stop = () => {
    video.srcObject?.getTracks().forEach((track) => track.stop());
    sheet.remove();
  };
  sheet.querySelector("[data-stop]").onclick = stop;
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) stop();
  });
  document.body.appendChild(sheet);

  const detector = new window.BarcodeDetector();
  let stopped = false;
  const tick = async () => {
    if (stopped || !video.isConnected) return;
    try {
      const [found] = await detector.detect(video);
      if (found?.rawValue) {
        onValue(found.rawValue);
        stop();
        return;
      }
    } catch {
      /* a frame can fail while the camera is still warming up */
    }
    requestAnimationFrame(tick);
  };

  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    .then((stream) => {
      video.srcObject = stream;
      return video.play();
    })
    .then(tick)
    .catch(() => {
      stop();
      toast("لم نتمكن من تشغيل الكاميرا — اكتب الباركود يدوياً", "error");
    });
  // Stop the camera if the sheet is torn down some other way.
  const observer = new MutationObserver(() => {
    if (!sheet.isConnected) {
      stopped = true;
      video.srcObject?.getTracks().forEach((track) => track.stop());
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true });
}

/** Create or edit an item. Editing loads the detail so variants come along. */
function openItemSheet({ units, warehouses, itemId }, onDone) {
  const isEdit = Boolean(itemId);
  const form = el(`<form novalidate>
    <div class="field"><label class="field__label">الاسم</label>
      <input class="input" name="name_ar" required placeholder="مثال: ورق A4" /></div>
    <div class="field"><label class="field__label">الكود</label>
      <input class="input num" name="code" placeholder="اتركه فارغاً للتوليد التلقائي" /></div>
    <div class="field"><label class="field__label">الباركود</label>
      <div class="field--inline">
        <input class="input num" name="barcode" inputmode="numeric" placeholder="امسح الباركود أو اكتبه" />
        <button class="btn btn--ghost" type="button" data-scan-barcode>📷</button>
      </div></div>
    <div class="field"><label class="field__label">النوع</label>
      <select class="select" name="item_type">
        ${Object.entries(ITEM_TYPE_LABELS)
          .map(([key, label]) => `<option value="${key}">${label}</option>`)
          .join("")}
      </select></div>
    <div class="field"><label class="field__label">الوحدة</label>
      <select class="select" name="base_unit_id">
        <option value="">بدون</option>
        ${units
          .map((u) => `<option value="${u.id}">${escapeHtml(u.code)} — ${escapeHtml(u.name_ar || u.name)}</option>`)
          .join("")}
      </select></div>
    <div class="field"><label class="field__label">المخزن الافتراضي</label>
      <select class="select" name="default_warehouse_id">
        <option value="">بدون</option>
        ${warehouses
          .filter((w) => !w.is_group)
          .map((w) => `<option value="${w.id}">${escapeHtml(w.name_ar || w.name)}</option>`)
          .join("")}
      </select></div>
    <div class="field"><label class="field__label">سعر الشراء</label>
      <input class="input num" name="purchase_price" inputmode="decimal" placeholder="0.00" /></div>
    <div class="field"><label class="field__label">سعر البيع</label>
      <input class="input num" name="sale_price" inputmode="decimal" placeholder="0.00" /></div>
    <div class="field"><label class="field__label">حد إعادة الطلب</label>
      <input class="input num" name="reorder_level" inputmode="decimal" placeholder="0" /></div>
    <label class="list__item" style="gap:10px">
      <input type="checkbox" name="track_inventory" checked />
      <div class="list__main"><div class="list__title">يتابع المخزون</div>
        <div class="list__meta">أزل العلامة للخدمات التي لا تُخزَّن</div></div>
    </label>
    <button class="btn btn--block" type="submit" style="margin-top:12px">${
      isEdit ? "حفظ التعديلات" : "حفظ الصنف"
    }</button>
  </form>`);

  const close = openSheet(isEdit ? "تعديل الصنف" : "صنف جديد", form);

  form.querySelector("[data-scan-barcode]").onclick = () =>
    scanBarcode((value) => {
      form.elements.barcode.value = value;
      toast("تم قراءة الباركود", "success");
    });

  if (isEdit) {
    api(`/inventory/items/${itemId}`)
      .then((item) => {
        for (const [key, value] of Object.entries(item)) {
          const field = form.elements[key];
          if (!field) continue;
          if (field.type === "checkbox") field.checked = Boolean(value);
          else if (value !== null && value !== undefined) field.value = value;
        }
      })
      .catch((error) => toast(error.message, "error"));
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name_ar") || "").trim();
    if (!name) return toast("أدخل اسم الصنف", "error");
    const body = {
      name_ar: name,
      name,
      code: String(data.get("code") || "").trim(),
      item_type: data.get("item_type"),
      base_unit_id: data.get("base_unit_id") ? Number(data.get("base_unit_id")) : null,
      default_warehouse_id: data.get("default_warehouse_id")
        ? Number(data.get("default_warehouse_id"))
        : null,
      purchase_price: Number(data.get("purchase_price") || 0),
      sale_price: Number(data.get("sale_price") || 0),
      reorder_level: Number(data.get("reorder_level") || 0),
      barcode: String(data.get("barcode") || "").trim(),
      track_inventory: form.elements.track_inventory.checked,
    };
    if (!body.code) delete body.code; // let the server number it
    try {
      if (isEdit) await api(`/inventory/items/${itemId}`, { method: "PATCH", body });
      else await api("/inventory/items", { method: "POST", body });
      toast(isEdit ? "تم حفظ التعديلات" : "تم إضافة الصنف", "success");
      close();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
    }
  };
}

async function renderInventoryWarehouses(tabs, view) {
  setScreen(spinner(), { appbar: appbar({ title: "المخازن" }), tabbar: tabbar() });
  try {
    const warehouses = await api("/inventory/warehouses");
    const byId = new Map(warehouses.map((w) => [w.id, w]));
    // Children render under their parent so a tree of sub-warehouses reads as
    // one structure rather than a flat list with unexplained indentation.
    const depthOf = (w) => {
      let depth = 0;
      let node = w;
      const seen = new Set();
      while (node?.parent_id && !seen.has(node.parent_id)) {
        seen.add(node.parent_id);
        node = byId.get(node.parent_id);
        depth += 1;
        if (depth > 8) break;
      }
      return depth;
    };
    const ordered = [...warehouses].sort((a, b) => {
      const byDepth = depthOf(a) - depthOf(b);
      return byDepth !== 0 ? byDepth : String(a.code).localeCompare(String(b.code));
    });
    const rows = ordered
      .map((w) => {
        const depth = depthOf(w);
        return `<li><button class="list__item" data-wh="${w.id}">
        <div class="list__main" style="padding-inline-start:${depth * 16}px">
          <div class="list__title">${escapeHtml(w.name_ar || w.name)}</div>
          <div class="list__meta num">${escapeHtml(w.code || "—")}${w.is_group ? " · مجموعة" : ""}${
            w.is_active ? "" : " · موقوف"
          }</div>
        </div>
        <span style="color:var(--ink-400)">‹</span></button></li>`;
      })
      .join("");
    setScreen(
      el(`<div>
        ${subTabs("inv", tabs, view)}
        <div class="card card--flush">
          ${warehouses.length ? `<ul class="list">${rows}</ul>`
            : emptyState("🏬", "لا توجد مخازن", "أضف مخزناً رئيسياً ثم فروعاً تحته")}
        </div>
        ${store.can("warehouse.manage")
          ? `<div class="action-bar"><button class="btn" data-new-wh>＋ مخزن جديد</button></div>`
          : ""}
      </div>`),
      { appbar: appbar({ title: "المخازن" }), tabbar: tabbar() }
    );
    const reload = () => {
      refreshInventoryLookups();
      renderInventoryWarehouses(tabs, view);
    };
    document.querySelector("[data-new-wh]")?.addEventListener("click", () =>
      openWarehouseSheet({ warehouses }, reload)
    );
    document.querySelectorAll("[data-wh]").forEach((button) => {
      button.onclick = () =>
        openWarehouseSheet({ warehouses, warehouseId: Number(button.dataset.wh) }, reload);
    });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

function openWarehouseSheet({ warehouses, warehouseId }, onDone) {
  const isEdit = Boolean(warehouseId);
  const current = warehouses.find((w) => w.id === warehouseId);
  const parents = warehouses.filter((w) => w.id !== warehouseId);
  const form = el(`<form novalidate>
    <div class="field"><label class="field__label">الاسم</label>
      <input class="input" name="name_ar" required value="${escapeHtml(current?.name_ar || "")}" /></div>
    <div class="field"><label class="field__label">الكود</label>
      <input class="input num" name="code" value="${escapeHtml(current?.code || "")}"
        placeholder="اتركه فارغاً للتوليد التلقائي" /></div>
    <div class="field"><label class="field__label">المخزن الأب</label>
      <select class="select" name="parent_id">
        <option value="">مخزن رئيسي</option>
        ${parents
          .map(
            (w) => `<option value="${w.id}" ${w.id === current?.parent_id ? "selected" : ""}>
              ${escapeHtml(w.name_ar || w.name)}</option>`
          )
          .join("")}
      </select></div>
    <label class="list__item" style="gap:10px">
      <input type="checkbox" name="is_group" ${current?.is_group ? "checked" : ""} />
      <div class="list__main"><div class="list__title">مجموعة</div>
        <div class="list__meta">المجموعة تُجمَّع فيها أرصدة المخازن التابعة، ولا تُستلم فيها بضاعة</div></div>
    </label>
    <button class="btn btn--block" type="submit" style="margin-top:12px">${
      isEdit ? "حفظ التعديلات" : "حفظ المخزن"
    }</button>
    ${
      isEdit
        ? `<button class="btn btn--danger btn--block" type="button" data-toggle-active style="margin-top:8px">${
            current?.is_active ? "إيقاف المخزن" : "تفعيل المخزن"
          }</button>`
        : ""
    }
  </form>`);
  const close = openSheet(isEdit ? "تعديل المخزن" : "مخزن جديد", form);

  form.onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name_ar") || "").trim();
    if (!name) return toast("أدخل اسم المخزن", "error");
    const body = {
      name_ar: name,
      name,
      code: String(data.get("code") || "").trim(),
      parent_id: data.get("parent_id") ? Number(data.get("parent_id")) : null,
      is_group: form.elements.is_group.checked,
    };
    if (!body.code) delete body.code;
    try {
      if (isEdit) await api(`/inventory/warehouses/${warehouseId}`, { method: "PATCH", body });
      else await api("/inventory/warehouses", { method: "POST", body });
      toast(isEdit ? "تم حفظ التعديلات" : "تم إضافة المخزن", "success");
      close();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
    }
  };

  form.querySelector("[data-toggle-active]")?.addEventListener("click", async () => {
    try {
      if (current?.is_active) {
        if (!(await confirmDialog("إيقاف المخزن يخفيه من قوائم الاختيار. متابعة؟"))) return;
        await api(`/inventory/warehouses/${warehouseId}`, { method: "DELETE" });
        toast("تم إيقاف المخزن", "success");
      } else {
        await api(`/inventory/warehouses/${warehouseId}`, { method: "PATCH", body: { is_active: true } });
        toast("تم تفعيل المخزن", "success");
      }
      close();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
    }
  });
}

async function renderInventoryMovements(tabs, view) {
  setScreen(spinner(), { appbar: appbar({ title: "حركات المخزون" }), tabbar: tabbar() });
  try {
    const lookups = await loadInventoryLookups();
    const movements = await api("/inventory/movements?limit=200");
    const itemName = (id) => itemLabel(lookups.items.find((i) => i.id === id)) || `#${id}`;
    const whName = (id) => {
      const w = lookups.warehouses.find((x) => x.id === id);
      return w ? w.name_ar || w.name : `#${id}`;
    };
    const rows = movements
      .map((m) => {
        const qty = Number(m.quantity);
        return `<li><div class="list__item">
        <div class="list__main">
          <div class="list__title">${escapeHtml(itemName(m.item_id))}</div>
          <div class="list__meta">${escapeHtml(MOVEMENT_KIND_LABELS[m.kind] || m.kind)}
            · ${escapeHtml(whName(m.warehouse_id))} · ${date(m.movement_date)}
            ${m.reference ? ` · ${escapeHtml(m.reference)}` : ""}</div>
        </div>
        <div class="list__value num" style="color:${qty < 0 ? "var(--danger-fg)" : "var(--ok-fg)"}">
          ${qty > 0 ? "+" : ""}${qty.toLocaleString("en-US")}</div></div></li>`;
      })
      .join("");
    setScreen(
      el(`<div>
        ${subTabs("inv", tabs, view)}
        <div class="card card--flush">
          ${movements.length ? `<ul class="list">${rows}</ul>`
            : emptyState("⇄", "لا توجد حركات", "سجّل استلاماً أو صرفاً ليظهر هنا")}
        </div>
        ${store.can("stock.manage")
          ? `<div class="action-bar"><button class="btn" data-move>⇄ حركة جديدة</button></div>`
          : ""}
      </div>`),
      { appbar: appbar({ title: "حركات المخزون" }), tabbar: tabbar() }
    );
    document.querySelector("[data-move]")?.addEventListener("click", () =>
      openMovementSheet(lookups, async () => {
        refreshInventoryLookups();
        await renderInventoryMovements(tabs, view);
      })
    );
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/* One sheet for all five movement kinds; the kind decides which fields show, so
   a transfer never offers a target warehouse in the source's place and a stock
   count asks for the counted quantity rather than a delta. */
function openMovementSheet(lookups, onDone = () => renderInventory()) {
  const items = lookups.items.filter((i) => i.track_inventory);
  // «هالك المخزن» is created by the server for write-offs; it is a valid
  // destination for a damage entry but a misleading default for anything else,
  // so it sorts last and is only preselected when the item has no default.
  const DAMAGE_CODE = "DMG";
  const warehouses = lookups.warehouses
    .filter((w) => !w.is_group)
    .sort((a, b) => Number(a.code === DAMAGE_CODE) - Number(b.code === DAMAGE_CODE));
  if (!items.length) return toast("أضف صنفاً يتابع المخزون أولاً", "error");
  if (!warehouses.length) return toast("أضف مخزناً أولاً", "error");

  const kinds = [
    { key: "receive", label: "استلام" },
    { key: "issue", label: "صرف" },
    { key: "transfer", label: "تحويل بين مخزنين" },
    { key: "damage", label: "هالك" },
    { key: "count", label: "جرد وتسوية" },
  ];

  const itemOptions = items
    .map(
      (i) =>
        `<option value="${i.id}">${escapeHtml(itemLabel(i))}${i.code ? ` — ${escapeHtml(i.code)}` : ""}</option>`
    )
    .join("");
  const whOptions = warehouses
    .map((w) => `<option value="${w.id}">${escapeHtml(w.name_ar || w.name)}</option>`)
    .join("");
  // Both start blank: a movement booked against a guessed item or warehouse is
  // a stock error that only surfaces when someone counts the shelf.
  const BLANK_ITEM = '<option value="">— اختر الصنف —</option>';
  const BLANK_WH = '<option value="">— اختر المخزن —</option>';

  const form = el(`<form novalidate>
    <div class="field"><label class="field__label">نوع الحركة</label>
      <select class="select" name="kind">
        ${kinds.map((k) => `<option value="${k.key}">${k.label}</option>`).join("")}
      </select></div>
    <div class="field"><label class="field__label">الصنف</label>
      <select class="select" name="item_id">${BLANK_ITEM}${itemOptions}</select></div>
    <div class="field" data-field="warehouse"><label class="field__label">المخزن</label>
      <select class="select" name="warehouse_id">${BLANK_WH}${whOptions}</select></div>
    <div class="field" data-field="to_warehouse" hidden><label class="field__label">إلى مخزن</label>
      <select class="select" name="to_warehouse_id">${BLANK_WH}${whOptions}</select></div>
    <div class="field"><label class="field__label" data-quantity-label>الكمية</label>
      <input class="input num" name="quantity" inputmode="decimal" required /></div>
    <div class="field" data-field="unit_cost" hidden><label class="field__label">تكلفة الوحدة</label>
      <input class="input num" name="unit_cost" inputmode="decimal" placeholder="0.00" /></div>
    <div class="field"><label class="field__label">التاريخ</label>
      <input class="input" type="date" name="movement_date" value="${today()}" required /></div>
    <div class="field" data-field="reference"><label class="field__label">المرجع</label>
      <input class="input" name="reference" placeholder="رقم إذن أو فاتورة" /></div>
    <div class="field" data-field="notes"><label class="field__label">ملاحظات / سبب</label>
      <input class="input" name="notes" /></div>
    <button class="btn btn--block" type="submit" style="margin-top:12px">تسجيل الحركة</button>
  </form>`);

  const close = openSheet("تسجيل حركة مخزون", form);
  const kindSelect = form.elements.kind;

  const syncFields = () => {
    const kind = kindSelect.value;
    const show = (name, visible) => {
      const node = form.querySelector(`[data-field="${name}"]`);
      if (node) node.hidden = !visible;
    };
    show("warehouse", kind !== "transfer");
    show("to_warehouse", kind === "transfer");
    show("unit_cost", kind === "receive");
    show("reference", kind !== "count" && kind !== "damage");
    show("notes", kind !== "transfer");
    form.querySelector("[data-quantity-label]").textContent = kind === "count" ? "الكمية المعدودة" : "الكمية";
    // Seed the target with a different warehouse so a transfer is never
    // submitted with both sides equal.
    if (kind === "transfer") {
      const source = form.elements.warehouse_id;
      const target = form.elements.to_warehouse_id;
      if (source.value && target.value === source.value) {
        const other = warehouses.find((w) => String(w.id) !== source.value);
        if (other) target.value = String(other.id);
      }
    }
  };
  const syncItemWarehouse = () => {
    const chosen = items.find((i) => String(i.id) === form.elements.item_id.value);
    const preferred = chosen?.default_warehouse_id;
    // Only fill an empty choice: overwriting a warehouse the user picked would
    // move stock somewhere they did not choose.
    if (preferred && !form.elements.warehouse_id.value && warehouses.some((w) => w.id === preferred)) {
      form.elements.warehouse_id.value = String(preferred);
    }
  };
  kindSelect.addEventListener("change", syncFields);
  form.elements.item_id.addEventListener("change", () => {
    syncItemWarehouse();
    syncFields();
  });
  form.elements.warehouse_id.addEventListener("change", syncFields);
  syncItemWarehouse();
  syncFields();

  form.onsubmit = async (event) => {
    event.preventDefault();
    const kind = kindSelect.value;
    const data = new FormData(form);
    const quantity = Number(data.get("quantity"));
    if (!Number.isFinite(quantity) || quantity <= 0) return toast("أدخل كمية أكبر من صفر", "error");
    const movementDate = String(data.get("movement_date") || today());
    const notes = String(data.get("notes") || "").trim();
    const reference = String(data.get("reference") || "").trim();
    const itemId = Number(data.get("item_id"));
    if (!itemId) return toast("اختر الصنف", "error");
    // Checked before the transfer branch: with both blank, from === to (0 === 0)
    // would report "pick two different warehouses" instead of the real gap.
    if (!Number(data.get("warehouse_id"))) return toast("اختر المخزن", "error");

    let endpoint;
    let body;
    if (kind === "transfer") {
      const from = Number(data.get("warehouse_id"));
      const to = Number(data.get("to_warehouse_id"));
      if (!to) return toast("اختر المخزن المستلم", "error");
      if (from === to) return toast("اختر مخزنين مختلفين", "error");
      endpoint = "transfer";
      body = {
        item_id: itemId,
        from_warehouse_id: from,
        to_warehouse_id: to,
        quantity,
        movement_date: movementDate,
        reference,
      };
    } else if (kind === "damage") {
      endpoint = "damage";
      body = {
        item_id: itemId,
        warehouse_id: Number(data.get("warehouse_id")),
        quantity,
        movement_date: movementDate,
        reason: notes,
      };
    } else if (kind === "count") {
      endpoint = "count";
      body = {
        item_id: itemId,
        warehouse_id: Number(data.get("warehouse_id")),
        counted_quantity: quantity,
        movement_date: movementDate,
        notes,
      };
    } else if (kind === "issue") {
      endpoint = "issue";
      body = {
        item_id: itemId,
        warehouse_id: Number(data.get("warehouse_id")),
        quantity,
        movement_date: movementDate,
        reference,
        notes,
      };
    } else {
      endpoint = "receive";
      body = {
        item_id: itemId,
        warehouse_id: Number(data.get("warehouse_id")),
        quantity,
        unit_cost: Number(data.get("unit_cost") || 0),
        movement_date: movementDate,
        reference,
        notes,
      };
    }

    try {
      await api(`/inventory/movements/${endpoint}`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": idempotencyKey("mov", { endpoint, ...body }) },
      });
      toast("تم تسجيل الحركة", "success");
      close();
      await onDone();
    } catch (error) {
      toast(error.message, "error");
    }
  };
}

// ------------------------------------------------- ledger (chart of accounts)

async function renderLedger(accountId) {
  if (accountId) return renderAccountActivity(accountId);
  setScreen(spinner(), { appbar: appbar({ title: "شجرة الحسابات والميزان" }), tabbar: tabbar() });
  try {
    const [accounts, trial] = await Promise.all([loadAccounts(true), api("/reports/trial-balance")]);
    // One section per account type, parents bolded and children indented, so the
    // chart reads as a tree rather than a flat list.
    const byType = {};
    for (const a of accounts) (byType[a.type] ||= []).push(a);
    const tree = Object.entries(ACCOUNT_TYPE_LABELS)
      .filter(([type]) => byType[type]?.length)
      .map(
        ([type, label]) => `<div class="section-title">${label}</div>
        <div class="card card--flush"><ul class="list">${byType[type]
          .map(
            (a) => `<li><a class="list__item" href="#/ledger/${a.id}">
            <div class="list__main" ${a.parent_id ? 'style="padding-inline-start:16px"' : ""}>
              <div class="list__title" ${a.is_group ? 'style="font-weight:800"' : ""}>${escapeHtml(a.name_ar || a.name)}</div>
              <div class="list__meta num">${escapeHtml(a.code)}</div></div>
            <span style="color:var(--ink-400)">‹</span></a></li>`
          )
          .join("")}</ul></div>`
      )
      .join("");
    const rows = (trial.rows || [])
      .map(
        (r) => `<tr><td class="num">${escapeHtml(String(r.code || ""))}</td>
        <td>${escapeHtml(r.name_ar || r.name || "")}</td>
        <td class="num">${money(r.debit)}</td><td class="num">${money(r.credit)}</td>
        <td class="num">${money(r.balance)}</td></tr>`
      )
      .join("");
    setScreen(
      el(`<div>
        ${tree || emptyState("📒", "لا توجد حسابات", "دليل الحسابات فارغ")}
        ${rows ? `<div class="section-title">ميزان المراجعة</div>
          <div class="card card--flush"><div class="table-wrap"><table>
            <thead><tr><th class="num">رقم الحساب</th><th>اسم الحساب</th>
              <th class="num">مدين</th><th class="num">دائن</th><th class="num">الرصيد</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr class="total-row"><td colspan="2">الإجمالي</td>
              <td class="num">${money(trial.total_debit)}</td>
              <td class="num">${money(trial.total_credit)}</td>
              <td class="num">${trial.balanced ? "متوازن ✓" : "غير متوازن"}</td></tr></tfoot>
          </table></div></div>` : ""}
      </div>`),
      { appbar: appbar({ title: "شجرة الحسابات والميزان" }), tabbar: tabbar() }
    );
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/** One account's ledger, with a running balance and a link back to the tree.

 * This is the target of every drill-down in the reports: an account code or
 * name in a report is a link here, because the number alone never answers the
 * question the user actually has — "where did this come from?".
 */
async function renderAccountActivity(accountId, params = {}) {
  setScreen(spinner(), { appbar: appbar({ title: "حركة الحساب", back: "#/ledger" }), tabbar: tabbar() });
  try {
    const query = new URLSearchParams(params).toString();
    const data = await api(`/reports/accounts/${accountId}/activity${query ? `?${query}` : ""}`);
    const account = data.account;
    const movements = data.movements || [];
    const view = el(`<div>
      <div class="card">
        <h2 class="card__title">${escapeHtml(account.name_ar || account.name)}</h2>
        <div class="list__meta num">${escapeHtml(account.code)} · ${escapeHtml(ACCOUNT_TYPE_LABELS[account.type] || account.type)}</div>
        <div class="totals" style="border-top:0;margin-top:12px">
          <div class="totals__row"><span>رصيد افتتاحي</span><span class="num">${money(data.opening)}</span></div>
          <div class="totals__row"><span>إجمالي مدين</span><span class="num">${money(data.total_debit)}</span></div>
          <div class="totals__row"><span>إجمالي دائن</span><span class="num">${money(data.total_credit)}</span></div>
          <div class="totals__row totals__row--grand"><span>الرصيد الحالي</span>
            <span class="num">${money(data.closing)}</span></div>
        </div>
      </div>

      <div class="section-title">الحركات (${movements.length})</div>
      <div class="card card--flush table-wrap">
        ${movements.length
          ? `<table><thead><tr><th>التاريخ</th><th>القيد</th><th>البيان</th>
              <th class="num">مدين</th><th class="num">دائن</th><th class="num">الرصيد</th></tr></thead>
            <tbody>${movements
              .map(
                (row) => `<tr><td class="num">${date(row.date)}</td>
                <td class="num">${escapeHtml(row.reference || "—")}</td>
                <td>${escapeHtml(row.description || row.memo || "—")}${
                  row.contact_name ? `<div class="list__meta">${escapeHtml(row.contact_name)}</div>` : ""
                }</td>
                <td class="num">${Number(row.debit) ? money(row.debit) : "—"}</td>
                <td class="num">${Number(row.credit) ? money(row.credit) : "—"}</td>
                <td class="num">${money(row.balance)}</td></tr>`
              )
              .join("")}</tbody></table>`
          : emptyState("📄", "لا توجد حركات", "هذا الحساب ليس عليه أي قيود في الفترة المختارة")}
      </div>
    </div>`);
    setScreen(view, { appbar: appbar({ title: account.name_ar || account.name, back: "#/ledger" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل حركة الحساب", error.message), { tabbar: tabbar() });
  }
}

// ------------------------------------------------- statements (financials)

async function renderStatements() {
  const entries = [
    { key: "income-statement", icon: "📈", label: "قائمة الدخل" },
    { key: "balance-sheet", icon: "⚖️", label: "الميزانية العمومية" },
    { key: "trial-balance", icon: "📋", label: "ميزان المراجعة" },
    { key: "cash-flow", icon: "💧", label: "التدفق النقدي" },
  ];
  setScreen(
    el(`<div>
      <div class="card card--flush"><ul class="list">${entries
        .map(
          (e) => `<li><a class="list__item" href="#/statements/${e.key}">
          <span style="font-size:1.3rem">${e.icon}</span>
          <div class="list__main"><div class="list__title">${e.label}</div></div>
          <span style="color:var(--ink-400)">‹</span></a></li>`
        )
        .join("")}</ul></div>
    </div>`),
    { appbar: appbar({ title: "القوائم المالية" }), tabbar: tabbar() }
  );
}

// ---------------------------------------------------------------- periods

const MONTH_NAMES_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

/**
 * The month-by-month list of fiscal periods.
 *
 * A period row only exists once something is posted into it, so this screen
 * shows every month of the year — the ones with no row yet read as "مفتوحة" —
 * because an accountant looks for the month, not for a database record.
 * Closing freezes posting into that month; the API enforces that and this
 * screen only drives it.
 */
async function renderPeriods() {
  setScreen(spinner(), { appbar: appbar({ title: "الفترات المحاسبية" }), tabbar: tabbar() });
  try {
    const year = Number(hashParam("periods") || new Date().getFullYear());
    const periods = await api(`/reports/periods?year=${year}`);
    const byMonth = new Map(periods.map((p) => [p.month, p]));
    const canManage = store.can("period.manage");

    const rows = MONTH_NAMES_AR.map((label, index) => {
      const month = index + 1;
      const period = byMonth.get(month);
      const closed = period?.status === "closed";
      const badge = closed
        ? '<span class="badge badge--danger">مغلقة</span>'
        : '<span class="badge">مفتوحة</span>';
      const closedNote = closed && period?.closed_at
        ? `<div class="list__meta">أُغلقت في ${dateTime(period.closed_at)}</div>`
        : "";
      const action = canManage
        ? `<button class="btn btn--ghost btn--sm" data-toggle-period="${month}"
             data-closed="${closed}">${closed ? "إعادة فتح" : "إغلاق"}</button>`
        : "";
      return `<li><div class="list__item">
        <div class="list__main">
          <div class="list__title">${label} ${year} ${badge}</div>
          ${closedNote}
        </div>
        ${action}</div></li>`;
    }).join("");

    const view = el(`<div>
      <div class="card">
        <div class="field"><label class="field__label">السنة</label>
          <select class="select" id="year">
            ${[year + 1, year, year - 1, year - 2]
              .map((y) => `<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`)
              .join("")}
          </select></div>
      </div>
      <div class="card card--flush"><ul class="list">${rows}</ul></div>
      <p style="font-size:.82rem;color:var(--ink-500);padding:0 4px">
        إغلاق الفترة يمنع تسجيل أي قيد أو فاتورة أو دفعة بتاريخها. أعد فتحها لو احتجت التعديل.
      </p>
    </div>`);

    view.querySelector("#year").onchange = (event) => {
      location.hash = `#/periods?y=${event.target.value}`;
    };

    view.querySelectorAll("[data-toggle-period]").forEach((button) => {
      button.onclick = async () => {
        const month = button.dataset.togglePeriod;
        const isClosed = button.dataset.closed === "true";
        const label = `${MONTH_NAMES_AR[Number(month) - 1]} ${year}`;
        const question = isClosed
          ? `إعادة فتح ${label}؟ هتقدر تسجّل قيود فيها تاني.`
          : `إغلاق ${label}؟ مش هتقدر تسجّل قيود أو فواتير بتاريخ الشهر ده.`;
        if (!(await confirmDialog(question))) return;
        button.disabled = true;
        try {
          await api(`/reports/periods/${year}/${month}/${isClosed ? "reopen" : "close"}`, {
            method: "POST",
          });
          toast(isClosed ? "تمت إعادة فتح الفترة" : "تم إغلاق الفترة", "success");
          renderPeriods();
        } catch (error) {
          toast(error.message, "error");
          button.disabled = false;
        }
      };
    });

    setScreen(view, { appbar: appbar({ title: "الفترات المحاسبية" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

// ---------------------------------------------------------------- settings

/** Clear the session locally and on the server, then return to the login screen. */
async function logout() {
  try {
    await api("/auth/logout", { method: "POST", body: { refresh_token: store.session.refresh_token } });
  } catch {
    /* logging out locally is enough */
  }
  store.reset();
  renderAuth();
}

function openMenu() {
  const close = openSheet(
    "الإعدادات",
    el(`<div>
      <div class="card">
        <div class="list__meta">مسجّل الدخول</div>
        <div class="list__title">${escapeHtml(store.user?.email || "")}</div>
        <div class="list__meta">${escapeHtml(store.user?.full_name || "")}</div>
      </div>
      <div class="section-title">الشركات</div>
      <div class="card card--flush">
        <ul class="list">${store.memberships
          .map(
            (m) => `<li><button class="list__item" data-company="${m.company.id}">
            <div class="list__main"><div class="list__title">${escapeHtml(m.company.name)}</div>
              <div class="list__meta">${m.company.base_currency} · ${m.role}</div></div>
            ${m.company.id === store.companyId ? '<span style="color:var(--brand-700)">✓</span>' : ""}
            </button></li>`
          )
          .join("")}</ul>
      </div>
      <div class="card card--flush">
        <ul class="list">
          <li><a class="list__item" href="#/settings" data-settings-link>
          <span style="font-size:1.4rem">⚙️</span>
          <div class="list__main"><div class="list__title">الإعدادات والضرائب</div>
            <div class="list__meta">بيانات الشركة وأكواد الضريبة</div></div>
          <span style="color:var(--ink-400)">‹</span></a></li>
          <li><a class="list__item" href="#/team" data-team-link>
          <span style="font-size:1.4rem">👥</span>
          <div class="list__main"><div class="list__title">الفريق والصلاحيات</div>
            <div class="list__meta">إضافة مستخدمين وتحديد الأدوار</div></div>
          <span style="color:var(--ink-400)">‹</span></a></li>
        </ul>
      </div>
      <div class="card">
        <div class="list__meta">النسخة</div><div class="list__title">MS-Factory 1.0</div>
        <div class="list__meta">المنطقة الزمنية: ${Intl.DateTimeFormat().resolvedOptions().timeZone}</div>
      </div>
      <button class="btn btn--danger btn--block" data-logout>تسجيل الخروج</button>
    </div>`)
  );

  document.querySelectorAll("[data-company]").forEach((button) => {
    button.onclick = () => {
      store.companyId = Number(button.dataset.company);
      store.cache = { accounts: null, contacts: null, settings: null, inventory: null };
      close();
      location.hash = "#/dashboard";
      route();
    };
  });
  document.querySelector("[data-logout]").onclick = async () => {
    close();
    await logout();
  };
}

// ---------------------------------------------------------------- team

const ROLE_LABELS = {
  owner: "مالك",
  admin: "مدير",
  accountant: "محاسب",
  sales: "مبيعات",
  storekeeper: "أمين مخزن",
  viewer: "مشاهدة فقط",
  customer: "عميل (بوابة)",
};

async function renderTeam() {
  setScreen(spinner(), { appbar: appbar({ title: "الموظفون والصلاحيات", back: "#/dashboard" }) });
  try {
    const members = await api("/team");
    const rows = members
      .map(
        (m) => `<li class="list__item">
        <div class="list__main">
          <div class="list__title">${escapeHtml(m.full_name || m.email)}</div>
          <div class="list__meta">${escapeHtml(m.email)} · ${escapeHtml(ROLE_LABELS[m.role] || m.role)}</div>
        </div>
        <button class="btn btn--ghost btn--sm" data-edit="${m.id}" data-role="${escapeHtml(m.role)}"
          data-active="${m.is_active}">تعديل</button></li>`
      )
      .join("");

    const view = el(`<div>
      <div class="card card--flush">
        <ul class="list">${rows}</ul>
      </div>
      <button class="btn btn--block" data-add>＋ إضافة عضو</button>
    </div>`);

    view.querySelector("[data-add]").onclick = () => {
      let close = () => {};
      close = openSheet("إضافة عضو", buildMemberForm({ onDone: () => { close(); renderTeam(); } }));
    };
    view.querySelectorAll("[data-edit]").forEach((button) => {
      button.onclick = () => {
        let close = () => {};
        close = openSheet(
          "تعديل العضو",
          buildMemberForm({
            memberId: Number(button.dataset.edit),
            role: button.dataset.role,
            isActive: button.dataset.active === "true",
            onDone: () => {
              close();
              renderTeam();
            },
          })
        );
      };
    });

    setScreen(view, { appbar: appbar({ title: "الموظفون والصلاحيات", back: "#/dashboard" }) });
  } catch (error) {
    setScreen(emptyState("⚠️", "تعذّر تحميل الفريق", error.message), { tabbar: tabbar() });
  }
}

function buildMemberForm({ memberId, role, isActive = true, onDone }) {
  const editing = Boolean(memberId);
  const options = Object.entries(ROLE_LABELS)
    .map(
      ([value, label]) =>
        `<option value="${value}" ${value === role ? "selected" : ""}>${escapeHtml(label)}</option>`
    )
    .join("");

  const form = el(`<form novalidate>
    ${editing
      ? ""
      : `<div class="field"><label class="field__label" for="m_email">البريد الإلكتروني</label>
          <input class="input" id="m_email" type="email" required /></div>
        <div class="field"><label class="field__label" for="m_name">الاسم</label>
          <input class="input" id="m_name" /></div>
        <div class="field"><label class="field__label" for="m_password">كلمة مرور مبدئية</label>
          <input class="input" id="m_password" type="password" required />
          <div class="field__hint">يستخدمها العضو لأول تسجيل دخول ثم يغيّرها</div></div>`}
    <div class="field"><label class="field__label" for="m_role">الدور</label>
      <select class="select" id="m_role" required>${options}</select></div>
    ${editing
      ? `<label class="field__label" style="display:flex;gap:8px;align-items:center">
          <input type="checkbox" id="m_active" ${isActive ? "checked" : ""} /> العضوية نشطة</label>`
      : ""}
    <button class="btn btn--block" type="submit">${editing ? "حفظ التعديلات" : "إضافة العضو"}</button>
  </form>`);

  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      if (editing) {
        await api(`/team/${memberId}`, { method: "PATCH", body: { role: form.querySelector("#m_role").value } });
        if (!form.querySelector("#m_active").checked) {
          await api(`/team/${memberId}`, { method: "DELETE" });
        }
        toast("تم تحديث العضو", "success");
      } else {
        await api("/team", {
          method: "POST",
          body: {
            email: form.querySelector("#m_email").value.trim(),
            full_name: form.querySelector("#m_name").value.trim(),
            role: form.querySelector("#m_role").value,
            password: form.querySelector("#m_password").value,
          },
        });
        toast("تمت إضافة العضو", "success");
      }
      await onDone();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  };
  return form;
}

// ---------------------------------------------------------------- assistant

/** Quick questions answered from reports the app already computes. There is no
 * external model here: each button runs a report and formats its figures, so an
 * answer can never disagree with the report it came from. */
const ASSISTANT_QUICK = [
  { key: "sales", label: "إجمالي المبيعات" },
  { key: "top_item", label: "أكثر صنف مبيعًا" },
  { key: "balance", label: "رصيد عميل" },
  { key: "work_order", label: "تكلفة أمر إنتاج" },
];

async function renderAssistant(answer = null) {
  const view = el(`<div>
    <div class="card">
      <div class="card__head"><h2 class="card__title">أسئلة سريعة</h2></div>
      <div class="assistant__quick">
        ${ASSISTANT_QUICK.map((q) => `<button class="btn btn--ghost btn--sm" data-ask="${q.key}">${q.label}</button>`).join("")}
      </div>
      <div class="field" style="margin-top:12px">
        <label class="field__label" for="assistant-q">اكتب سؤالك</label>
        <textarea class="input" id="assistant-q" rows="3" placeholder="مثال: ما رصيد العميل؟"></textarea>
      </div>
      <button class="btn btn--block" data-ask="free">اسأل</button>
    </div>
    <div id="assistant-answer">${answer || ""}</div>
  </div>`);

  const answerBox = view.querySelector("#assistant-answer");
  const ask = async (key) => {
    answerBox.innerHTML = spinner();
    try {
      answerBox.innerHTML = await answerQuestion(key, view.querySelector("#assistant-q").value);
    } catch (error) {
      answerBox.innerHTML = `<div class="card"><div class="list__meta">تعذّر الحصول على الإجابة: ${escapeHtml(error.message)}</div></div>`;
    }
  };
  view.querySelectorAll("[data-ask]").forEach((btn) => {
    btn.onclick = () => ask(btn.dataset.ask);
  });

  setScreen(view, { appbar: appbar({ title: "مساعد بيانات الشركة" }), tabbar: tabbar() });
}

function answerCard(title, body) {
  return `<div class="card"><div class="card__head"><h2 class="card__title">${escapeHtml(title)}</h2></div>${body}</div>`;
}

function answerRow(label, value) {
  return `<div class="assistant__row"><span>${escapeHtml(label)}</span><strong class="num">${value}</strong></div>`;
}

/** Answer one question by running the report that owns the figure. The free
 * question is routed by keywords, because a real language model is out of scope
 * and a wrong guess is worse than a clear "not understood". */
async function answerQuestion(key, text = "") {
  const period = `من ${date("2026-01-01")} إلى ${date(today())}`;
  if (key === "free") {
    const q = text.trim();
    if (!q) return answerCard("اسأل", '<div class="list__meta">اكتب سؤالاً أولاً.</div>');
    if (/مبيعات|بيع/.test(q)) key = "sales";
    else if (/صنف|منتج/.test(q)) key = "top_item";
    else if (/رصيد|عميل|مديون/.test(q)) key = "balance";
    else if (/إنتاج|أمر/.test(q)) key = "work_order";
    else return answerCard("لم أفهم السؤال", '<div class="list__meta">جرّب: إجمالي المبيعات، أكثر صنف مبيعًا، رصيد عميل، تكلفة أمر إنتاج.</div>');
  }

  if (key === "sales") {
    const data = await api("/reports/sales-summary");
    return answerCard(
      "إجمالي المبيعات",
      answerRow("صافي المبيعات", money(data.net)) +
        answerRow("عدد الفواتير", Number(data.invoice_count).toLocaleString("en-US")) +
        answerRow("متوسط الفاتورة", money(data.average_invoice)) +
        `<div class="list__meta" style="margin-top:8px">${period}</div>`
    );
  }

  if (key === "top_item") {
    const data = await api("/reports/item-profitability");
    const top = (data.items || [])[0];
    if (!top) return answerCard("أكثر صنف مبيعًا", '<div class="list__meta">لا توجد مبيعات مسجّلة بعد.</div>');
    return answerCard(
      "أكثر صنف مبيعًا",
      answerRow("الصنف", escapeHtml(top.item_name_ar || top.item_name)) +
        answerRow("الكمية", Number(top.quantity).toLocaleString("en-US")) +
        answerRow("الإيراد", money(top.revenue)) +
        answerRow("الربح", money(top.profit))
    );
  }

  if (key === "balance") {
    const data = await api("/reports/customer-balances");
    const rows = (data.contacts || []).slice(0, 5);
    if (!rows.length) return answerCard("أرصدة العملاء", '<div class="list__meta">لا توجد أرصدة مستحقة.</div>');
    return answerCard(
      "أرصدة العملاء",
      rows.map((c) => answerRow(c.name, money(c.balance))).join("") +
        answerRow("الإجمالي", money(data.total))
    );
  }

  if (key === "work_order") {
    const orders = await api("/production/work-orders");
    if (!orders.length) return answerCard("تكلفة أوامر الإنتاج", '<div class="list__meta">لا توجد أوامر إنتاج.</div>');
    const STATUS = { planned: "مخطّط", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };
    // unit_cost is only finalised when the finished goods are received, so a
    // running order reports zero there while its consumed materials are already
    // booked in material_cost. Use whichever is real rather than showing zero.
    const orderCost = (o) => {
      const perUnit = Number(o.unit_cost) * Number(o.produced_quantity);
      return perUnit > 0 ? perUnit : Number(o.material_cost);
    };
    return answerCard(
      "تكلفة أوامر الإنتاج",
      orders
        .slice(0, 5)
        .map((o) => answerRow(`${o.number} — ${STATUS[o.status] || o.status}`, money(orderCost(o))))
        .join("")
    );
  }

  return answerCard("اسأل", '<div class="list__meta">اختر سؤالاً سريعاً أو اكتب سؤالك.</div>');
}

// ---------------------------------------------------------------- timeline (audit trail)

/* Human labels for the action codes the services write. Unknown codes fall
   back to the raw code, so a new action never renders as blank. */
const ACTION_LABELS = {
  "invoice.create": "إنشاء فاتورة",
  "invoice.issue": "إصدار فاتورة",
  "invoice.update": "تعديل فاتورة",
  "invoice.void": "إلغاء فاتورة",
  "invoice.return": "إنشاء مرتجع",
  "payment.create": "تسجيل دفعة",
  "payment.reverse": "عكس دفعة",
  "journal.post": "ترحيل قيد",
  "journal.reverse": "عكس قيد",
  "item.create": "إضافة صنف",
  "item.variant.add": "إضافة مقاس/لون",
  "warehouse.create": "إضافة مخزن",
  "work_order.create": "إنشاء أمر إنتاج",
  "work_order.start": "بدء أمر إنتاج",
  "work_order.complete": "إتمام أمر إنتاج",
  "work_order.cancel": "إلغاء أمر إنتاج",
  "settings.update": "تعديل الإعدادات",
  "tax_code.create": "إضافة كود ضريبة",
  "member.add": "إضافة عضو",
  "member.role": "تغيير دور عضو",
  "member.deactivate": "تعطيل عضو",
};

/* Actions that create money/documents are "positive"; corrections are shown in
   a muted tone so a reversal reads differently from the entry it fixes. */
const NEGATIVE_ACTIONS = new Set([
  "invoice.void", "payment.reverse", "journal.reverse", "work_order.cancel", "member.deactivate",
]);

const actionLabel = (action) => ACTION_LABELS[action] || action;

async function renderTimeline() {
  const search = hashParam("timeline_search");
  const action = hashParam("timeline_action");
  const from = hashParam("timeline_from");
  const to = hashParam("timeline_to");
  setScreen(spinner(), { appbar: appbar({ title: "السجل الزمني" }), tabbar: tabbar() });
  try {
    const query = new URLSearchParams({ limit: "200" });
    if (search) query.set("search", search);
    if (action) query.set("action", action);
    if (from) query.set("date_from", from);
    if (to) query.set("date_to", to);
    const [page, actions] = await Promise.all([api(`/audit-logs?${query}`), api("/audit-logs/actions")]);

    const actionOptions = actions
      .map((code) => `<option value="${escapeHtml(code)}" ${code === action ? "selected" : ""}>${escapeHtml(actionLabel(code))}</option>`)
      .join("");

    const rows = page.items
      .map((entry) => {
        const negative = NEGATIVE_ACTIONS.has(entry.action);
        return `<tr>
          <td class="nowrap num">${escapeHtml(dateTime(entry.created_at))}</td>
          <td>${escapeHtml(entry.user_name)}</td>
          <td><span class="badge badge--${negative ? "void" : "issued"}">${escapeHtml(actionLabel(entry.action))}</span></td>
          <td>${escapeHtml(entry.summary || entry.entity_type)}</td></tr>`;
      })
      .join("");

    const view = el(`<div>
      <div class="card filter-card">
        <div class="filter-card__grid">
          <label class="field"><span class="field__label">بحث (يحتوي على)</span>
            <input class="input" id="tl_search" value="${escapeHtml(search)}" placeholder="المستخدم أو البيان أو المرجع" /></label>
          <label class="field"><span class="field__label">الإجراء</span>
            <select class="input" id="tl_action"><option value="">كل الإجراءات</option>${actionOptions}</select></label>
          <label class="field"><span class="field__label">من تاريخ</span>
            <input class="input" type="date" id="tl_from" value="${escapeHtml(from)}" /></label>
          <label class="field"><span class="field__label">إلى تاريخ</span>
            <input class="input" type="date" id="tl_to" value="${escapeHtml(to)}" /></label>
        </div>
        <div class="filter-card__actions">
          <button class="btn btn--ghost" type="button" id="tl_clear">× مسح</button>
          <button class="btn" type="button" id="tl_apply">تصفية</button>
        </div>
      </div>
      <div class="card card--flush">
        <div class="card__head"><h2 class="card__title">آخر العمليات</h2>
          <span class="list__meta num">${Number(page.total).toLocaleString("en-US")} سجل</span></div>
        ${page.items.length
          ? `<div class="table-wrap"><table>
              <thead><tr><th>التاريخ والوقت</th><th>المستخدم</th><th>الإجراء</th><th>البيان</th></tr></thead>
              <tbody>${rows}</tbody></table></div>`
          : emptyState("◷", "لا توجد حركات", "لم تُسجّل أي عملية بهذه الفلاتر")}
      </div>
    </div>`);

    const go = () => {
      const params = new URLSearchParams();
      const s = view.querySelector("#tl_search").value.trim();
      const a = view.querySelector("#tl_action").value;
      const f = view.querySelector("#tl_from").value;
      const t = view.querySelector("#tl_to").value;
      if (s) params.set("timeline_search", s);
      if (a) params.set("timeline_action", a);
      if (f) params.set("timeline_from", f);
      if (t) params.set("timeline_to", t);
      location.hash = `#/timeline${params.toString() ? `?${params}` : ""}`;
    };
    view.querySelector("#tl_apply").addEventListener("click", go);
    view.querySelector("#tl_search").addEventListener("keydown", (e) => e.key === "Enter" && go());
    view.querySelector("#tl_clear").addEventListener("click", () => {
      location.hash = "#/timeline";
    });

    setScreen(view, { appbar: appbar({ title: "السجل الزمني" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}


// ------------------------------------------------------------------ import

/**
 * Import from Manager.io, in three deliberate steps.
 *
 * The key is never stored: it lives in this form's inputs and is sent with each
 * request. A preview comes before the run so the user sees the damage before it
 * happens — an import that surprises someone is worse than one that is slow.
 */
async function renderImport() {
  setScreen(spinner(), { appbar: appbar({ title: "استيراد من Manager.io" }), tabbar: tabbar() });
  try {
    const jobs = await api("/imports/manager/jobs").catch(() => []);

    const view = el(`<div>
      <div class="card">
        <p style="margin:0 0 12px;font-size:.88rem;color:var(--ink-600);line-height:1.6">
          هنجيب العملاء والموردين والأصناف وأكواد الضريبة والفواتير والمدفوعات من حسابك في
          Manager.io. الدليل اللي عندنا مش هيتغيّر: كل حساب جديد هيتعلّق تحت بند موجود بالفعل.
        </p>
        <div class="field"><label class="field__label">مفتاح الـ API من Manager</label>
          <input class="input" id="api-key" type="password" autocomplete="off"
            placeholder="الصقه هنا" />
          <div class="list__meta" style="margin-top:6px">
            من Manager: Settings ← Access Tokens ← New Token
          </div></div>
        <div class="field"><label class="field__label">الشركة (Business)</label>
          <select class="select" id="business"><option value="">— اقرأ القائمة أولاً —</option></select>
        </div>
        <div class="field"><label class="field__label">رابط السيرفر</label>
          <input class="input" id="base-url" value="https://cloud.manager.io" />
          <div class="list__meta" style="margin-top:6px">
            لو بتستخدم Manager على سيرفر خاص، اكتب رابطه هنا
          </div></div>
        <button class="btn btn--ghost btn--block" id="load-businesses" type="button">
          قراءة الشركات المتاحة
        </button>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="section-title" style="margin-top:0">استيراد نسخة Manager من جهازك</div>
        <p style="margin:0 0 12px;color:var(--ink-600);font-size:.88rem;line-height:1.6">
          اختر نسخة قاعدة البيانات بامتداد .manager، ومعها ملف Excel لحركات البرنامج إن وجد.
          سنفحص الملفين ونقترح ربط الحسابات الموجودة بالحسابات التأسيسية قبل أي نقل.
        </p>
        <div class="field"><label class="field__label" for="local-manager-file">ملف قاعدة البيانات (.manager)</label>
          <input class="input" id="local-manager-file" type="file" accept=".manager,application/octet-stream" /></div>
        <div class="field"><label class="field__label" for="local-workbook-file">ملف حركات Excel (.xlsx) — اختياري</label>
          <input class="input" id="local-workbook-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" /></div>
        <button class="btn btn--ghost btn--block" id="local-manager-inspect" type="button">فحص الملفات ومطابقة الحسابات</button>
        <div id="local-manager-report" aria-live="polite"></div>
      </div>

      <div class="section-title">اللي عايز تنقله</div>
      <div class="card" id="options">
        ${[
          ["contacts", "العملاء والموردون"],
          ["accounts", "الحسابات"],
          ["tax_codes", "أكواد الضريبة"],
          ["items", "الأصناف"],
          ["invoices", "الفواتير"],
          ["payments", "المدفوعات"],
        ]
          .map(
            ([key, label]) => `<label class="list__item" style="padding:8px 0">
              <div class="list__main"><div class="list__title">${label}</div></div>
              <input type="checkbox" data-option="${key}" checked />
            </label>`
          )
          .join("")}
        <div class="field" style="margin-top:8px">
          <label class="field__label">من تاريخ (اختياري)</label>
          <input class="input" id="since" type="date" />
          <div class="list__meta" style="margin-top:6px">
            سيبها فاضية تنقل كل التاريخ. حدّد تاريخ تبدأ منه لو عايز سنة واحدة.
          </div>
        </div>
      </div>

      <button class="btn btn--ghost btn--block" id="preview" type="button">
        معاينة بدون تنفيذ
      </button>
      <button class="btn btn--block" id="run" type="button">ابدأ الاستيراد</button>
      <div id="report"></div>

      <div class="section-title">عمليات سابقة</div>
      <div class="card card--flush"><ul class="list">${
        jobs.length
          ? jobs
              .map(
                (job) => `<li class="list__item">
                  <div class="list__main">
                    <div class="list__title">
                      ${job.dry_run ? "معاينة" : "استيراد"}
                      <span class="badge${job.status === "failed" ? " badge--danger" : ""}">${
                        job.status === "completed" ? "تم" : job.status === "failed" ? "فشل" : job.status
                      }</span>
                    </div>
                    <div class="list__meta">${dateTime(job.started_at)} · ${escapeHtml(
                      job.business_name || job.business_key || "—"
                    )}</div>
                  </div>
                </li>`
              )
              .join("")
          : '<li class="list__item"><div class="list__main"><div class="list__meta">مفيش عمليات لسه</div></div></li>'
      }</ul></div>

      <p style="font-size:.82rem;color:var(--ink-500);padding:0 4px;line-height:1.6">
        مفتاح الـ API مش بيتخزّن عندنا — بيتبعت مع الطلب بس. تقدر تلغيه من Manager في أي وقت.
        الاستيراد آمن للتكرار: لو شغّلته تاني، هيتحدّث اللي موجود مش هيتكرر.
      </p>
    </div>`);

    view.querySelector("#local-manager-inspect").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const managerFile = view.querySelector("#local-manager-file").files[0];
      const workbookFile = view.querySelector("#local-workbook-file").files[0];
      const output = view.querySelector("#local-manager-report");
      if (!managerFile) return toast("اختر ملف قاعدة بيانات Manager أولاً", "error");
      if (!managerFile.name.toLowerCase().endsWith(".manager")) return toast("امتداد الملف يجب أن يكون .manager", "error");
      if (workbookFile && !workbookFile.name.toLowerCase().endsWith(".xlsx")) return toast("ملف الحركات يجب أن يكون .xlsx", "error");
      const form = new FormData();
      form.append("manager_file", managerFile);
      if (workbookFile) form.append("workbook_file", workbookFile);
      button.disabled = true;
      button.textContent = "جاري فحص الملفات...";
      output.innerHTML = "";
      try {
        const headers = {};
        if (store.accessToken) headers.Authorization = `Bearer ${store.accessToken}`;
        if (store.companyId) headers["X-Company-Id"] = String(store.companyId);
        const response = await fetch(`${API_BASE}/imports/manager/local/inspect`, { method: "POST", headers, body: form });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.detail || "تعذر فحص الملفات");
        const source = payload.source || {};
        const workbook = payload.workbook || {};
        const mapping = payload.account_mapping || {};
        const operations = Object.entries(workbook.operation_line_counts || {}).map(([name, count]) =>
          `<li class="list__item"><span>${escapeHtml(name)}</span><strong>${Number(count).toLocaleString("en")}</strong></li>`).join("");
        const matches = (mapping.matches || []).map(row =>
          `<li class="list__item"><div class="list__main"><div class="list__title">${escapeHtml(row.source_name)}</div>
          <div class="list__meta">${row.match === "exact" ? `سيُعاد استخدام الحساب ${escapeHtml(row.account_code)} — ${escapeHtml(row.account_name)}` : "مطابقة غير محسومة — تحتاج مراجعة"}</div></div></li>`).join("");
        output.innerHTML = `<div class="card" style="margin-top:12px">
          <div class="badge">فحص سليم: ${escapeHtml(source.integrity || "—")}</div>
          <p>سجلات Manager: <strong>${Number(source.objects || 0).toLocaleString("en-US")}</strong> · التغييرات: <strong>${Number(source.changes || 0).toLocaleString("en-US")}</strong> · الصور: <strong>${Number(source.images || 0).toLocaleString("en-US")}</strong></p>
          <p>سطور Excel: <strong>${Number(workbook.row_count || 0).toLocaleString("en-US")}</strong> · معاملات مرجعية: <strong>${Number(workbook.transaction_count || 0).toLocaleString("en-US")}</strong></p>
          <h3>أنواع المعاملات</h3><ul class="list">${operations || "<li class='list__item'>لم يتم إرفاق Excel</li>"}</ul>
          <h3>الحسابات التي يمكن ربطها بالحسابات التأسيسية</h3>
          <p>مطابقات مؤكدة: <strong>${Number(mapping.matched_count || 0).toLocaleString("en-US")}</strong> · غير محسومة: <strong>${Number(mapping.ambiguous_count || 0).toLocaleString("en-US")}</strong> · حسابات غير موجودة: <strong>${Number((mapping.unmatched || []).length).toLocaleString("en-US")}</strong></p>
          <ul class="list">${matches || "<li class='list__item'>لا توجد مطابقات مؤكدة</li>"}</ul>
          <p style="color:var(--ink-600);font-size:.85rem">${escapeHtml(payload.message || "")}</p>
          <h3>ملخص الحركات حسب النوع</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>العملية</th><th>المعاملات</th><th>السطور</th><th>مدين</th><th>دائن</th></tr></thead>
          <tbody>${(payload.transaction_preview?.operation_summary || []).map(row => `<tr><td>${escapeHtml(row.operation)}</td><td>${Number(row.transactions).toLocaleString("en-US")}</td><td>${Number(row.lines).toLocaleString("en-US")}</td><td>${Number(row.debit).toLocaleString("en-US",{maximumFractionDigits:2})}</td><td>${Number(row.credit).toLocaleString("en-US",{maximumFractionDigits:2})}</td></tr>`).join("")}</tbody></table></div>
          <p>إجمالي المعاملات المجمعة: <strong>${Number(payload.transaction_preview?.transaction_count || 0).toLocaleString("en-US")}</strong> · السطور: <strong>${Number(payload.transaction_preview?.line_count || 0).toLocaleString("en-US")}</strong> · معاملات غير متوازنة: <strong>${Number(payload.transaction_preview?.unbalanced_count || 0).toLocaleString("en-US")}</strong></p>
          <h3>تفاصيل المعاملات — اضغط على أي معاملة لعرض سطورها</h3>
          <div class="field"><input class="input" id="local-preview-filter" type="search" placeholder="ابحث بالعميل أو المورد أو رقم المرجع أو نوع العملية" /></div>
          <div id="local-preview-pages" style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:8px 0">
            <button class="btn btn--ghost btn--sm" id="local-preview-prev" type="button">السابق</button><span id="local-preview-page-label" class="list__meta"></span><button class="btn btn--ghost btn--sm" id="local-preview-next" type="button">التالي</button>
          </div>
          <div id="local-preview-transactions"></div>
          <details style="margin-top:14px"><summary>تفاصيل فنية لملف Manager (للمراجعة فقط)</summary>
          <pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:.75rem;max-height:220px;overflow:auto">${escapeHtml(JSON.stringify(source.protobuf_schema_hints || source.content_type_counts || {}, null, 2))}</pre></details>
        </div>`;
        const previewRows = payload.transaction_preview?.transactions || [];
        let previewPage = 0;
        const pageSize = 25;
        const filterInput = output.querySelector("#local-preview-filter");
        const renderTransactions = () => {
          const query = (filterInput.value || "").trim().toLocaleLowerCase();
          const filtered = previewRows.filter(tx => [tx.operation, tx.reference, tx.customer, tx.supplier, tx.employee, tx.description, tx.cash_account, ...(tx.items || [])]
            .filter(Boolean).join(" ").toLocaleLowerCase().includes(query));
          const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
          previewPage = Math.min(previewPage, pageCount - 1);
          const shown = filtered.slice(previewPage * pageSize, (previewPage + 1) * pageSize);
          output.querySelector("#local-preview-page-label").textContent =
            `صفحة ${previewPage + 1} من ${pageCount} · ${filtered.length.toLocaleString("en-US")} معاملة`;
          output.querySelector("#local-preview-prev").disabled = previewPage === 0;
          output.querySelector("#local-preview-next").disabled = previewPage >= pageCount - 1;
          output.querySelector("#local-preview-transactions").innerHTML = shown.length ? shown.map((tx, index) => {
            const party = tx.customer || tx.supplier || tx.employee || "";
            const lines = (tx.lines || []).map(line => `<tr>
              <td>${escapeHtml(line.item || "—")}</td><td>${escapeHtml(line.account || "—")}</td>
              <td>${line.quantity == null ? "—" : Number(line.quantity).toLocaleString("en-US")}</td>
              <td>${line.unit_price == null ? "—" : Number(line.unit_price).toLocaleString("en-US",{maximumFractionDigits:2})}</td>
              <td>${Number(line.debit || 0).toLocaleString("en-US",{maximumFractionDigits:2})}</td>
              <td>${Number(line.credit || 0).toLocaleString("en-US",{maximumFractionDigits:2})}</td></tr>`).join("");
            return `<details class="card" style="margin:8px 0"><summary style="cursor:pointer">
              <strong>${escapeHtml(tx.operation)}</strong> #${escapeHtml(tx.reference)}
              <span class="badge">${escapeHtml((tx.date || "").slice(0,10))}</span>
              <div class="list__meta">${escapeHtml(party || tx.cash_account || tx.description || "—")} · ${tx.line_count} سطر · ${tx.balanced ? "متوازنة" : "فرق مدين/دائن"}</div>
              <div class="list__meta">مدين: ${Number(tx.debit_total || 0).toLocaleString("en-US",{maximumFractionDigits:2})} · دائن: ${Number(tx.credit_total || 0).toLocaleString("en-US",{maximumFractionDigits:2})}</div>
            </summary>
            <p class="list__meta">${escapeHtml(tx.description || "")} ${tx.cash_account ? " · الحساب النقدي: " + escapeHtml(tx.cash_account) : ""}</p>
            <div class="table-wrap"><table class="table"><thead><tr><th>البند</th><th>الحساب</th><th>الكمية</th><th>سعر الوحدة</th><th>مدين</th><th>دائن</th></tr></thead><tbody>${lines}</tbody></table></div>
            </details>`;
          }).join("") : '<div class="notice">لا توجد معاملات مطابقة للبحث.</div>';
        };
        filterInput.addEventListener("input", () => { previewPage = 0; renderTransactions(); });
        output.querySelector("#local-preview-prev").onclick = () => { previewPage--; renderTransactions(); };
        output.querySelector("#local-preview-next").onclick = () => { previewPage++; renderTransactions(); };
        renderTransactions();
        toast("انتهى الفحص — المعاينة للقراءة فقط ولم يتم نقل أي بيانات", "success");
      } catch (error) {
        output.innerHTML = `<div class="notice notice--danger">${escapeHtml(error.message)}</div>`;
        toast(error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "فحص الملفات ومطابقة الحسابات";
      }
    });

    const credentials = () => ({
      api_key: view.querySelector("#api-key").value.trim(),
      business: view.querySelector("#business").value,
      base_url: view.querySelector("#base-url").value.trim() || "https://cloud.manager.io",
    });

    const options = () => {
      const chosen = {};
      view.querySelectorAll("[data-option]").forEach((box) => {
        chosen[box.dataset.option] = box.checked;
      });
      const since = view.querySelector("#since").value;
      if (since) chosen.since = since;
      return chosen;
    };

    view.querySelector("#load-businesses").onclick = async (event) => {
      const button = event.target;
      if (!credentials().api_key) return toast("اكتب مفتاح الـ API الأول", "error");
      button.disabled = true;
      button.textContent = "جارٍ القراءة...";
      try {
        const rows = await api("/imports/manager/businesses", {
          method: "POST",
          body: credentials(),
        });
        view.querySelector("#business").innerHTML = rows.length
          ? rows
              .map((row) => `<option value="${escapeHtml(row.key)}">${escapeHtml(row.name)}</option>`)
              .join("")
          : '<option value="">— مفيش شركات —</option>';
        toast(`تم العثور على ${rows.length} شركة`, "success");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "قراءة الشركات المتاحة";
      }
    };

    const submit = async (dryRun) => {
      const creds = credentials();
      if (!creds.api_key) return toast("اكتب مفتاح الـ API الأول", "error");
      if (!creds.business) return toast("اختر الشركة من القائمة", "error");

      const buttons = [view.querySelector("#preview"), view.querySelector("#run")];
      buttons.forEach((button) => (button.disabled = true));
      const target = view.querySelector("#report");
      target.innerHTML =
        '<div class="card"><div class="list__meta">جارٍ العمل... ممكن ياخد دقيقة</div></div>';

      try {
        const path = dryRun ? "/imports/manager/preview" : "/imports/manager/run";
        const result = await api(path, {
          method: "POST",
          body: { credentials: creds, options: options() },
        });
        target.innerHTML = importReport(result);
        if (!dryRun) {
          store.cache.accounts = null;
          store.cache.contacts = null;
          store.cache.invoices = null;
          toast("تم الاستيراد", "success");
        }
      } catch (error) {
        target.innerHTML = "";
        toast(error.message, "error");
      } finally {
        buttons.forEach((button) => (button.disabled = false));
      }
    };

    view.querySelector("#preview").onclick = () => submit(true);
    view.querySelector("#run").onclick = async () => {
      if (!(await confirmDialog("نبدأ الاستيراد فعلاً؟ الدليل الحالي هيتأثر."))) return;
      submit(false);
    };

    setScreen(view, { appbar: appbar({ title: "استيراد من Manager.io" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(emptyState("⚠️", "خطأ", error.message), { tabbar: tabbar() });
  }
}

/** Render an import report: what was created, and what was refused and why. */
function importReport(result) {
  const labels = {
    contact: "العملاء والموردون",
    account: "الحسابات",
    tax_code: "أكواد الضريبة",
    item: "الأصناف",
    invoice: "الفواتير",
    payment: "المدفوعات",
  };
  const rows = Object.entries(result.counts || {})
    .filter(([, counts]) => Object.values(counts).some((value) => value > 0))
    .map(([entity, counts]) => {
      const parts = [
        counts.created ? `جديد ${counts.created}` : "",
        counts.updated ? `محدّث ${counts.updated}` : "",
        counts.skipped ? `متخطّى ${counts.skipped}` : "",
        counts.failed ? `مرفوض ${counts.failed}` : "",
      ].filter(Boolean);
      return `<li class="list__item"><div class="list__main">
        <div class="list__title">${labels[entity] || entity}</div>
        <div class="list__meta">${parts.join(" · ") || "لا شيء"}</div></div></li>`;
    })
    .join("");

  const issues = (result.issues || []).length
    ? `<div class="section-title">عناصر لم تُستورد</div>
       <div class="card card--flush"><ul class="list">${result.issues
         .map(
           (issue) => `<li class="list__item"><div class="list__main">
             <div class="list__title">${escapeHtml(issue.label)}</div>
             <div class="list__meta">${escapeHtml(issue.reason)}</div></div></li>`
         )
         .join("")}</ul></div>`
    : "";

  const title = result.dry_run ? "نتيجة المعاينة (لم يُحفظ شيء)" : "نتيجة الاستيراد";
  return `<div class="section-title">${title}</div>
    <div class="card card--flush"><ul class="list">${
      rows ||
      '<li class="list__item"><div class="list__main"><div class="list__meta">لا شيء لاستيراده</div></div></li>'
    }</ul></div>${issues}`;
}

// ---------------------------------------------------------------- settings

const SETTING_FIELDS = [
  { key: "company_name", label: "اسم الشركة", type: "text" },
  { key: "tax_number", label: "الرقم الضريبي", type: "text" },
  { key: "phone", label: "الهاتف", type: "tel" },
  { key: "address", label: "العنوان", type: "text" },
  { key: "currency", label: "العملة", type: "text" },
  { key: "vat_rate", label: "نسبة الضريبة الافتراضية %", type: "number" },
  { key: "invoice_terms_days", label: "مدة السداد (أيام)", type: "number" },
  { key: "fiscal_year_start", label: "بداية السنة المالية (شهر-يوم)", type: "text" },
  { key: "invoice_footer", label: "تذييل الفاتورة", type: "text" },
];

async function loadSettings() {
  if (!store.cache.settings) store.cache.settings = await api("/settings");
  return store.cache.settings;
}

// Settings hold the company's editable identity; the membership name is only
// the fallback before settings load.
function companyName() {
  return store.cache.settings?.settings?.company_name || store.company?.name || "الرئيسية";
}

async function renderSettings() {
  // Keep the Manager import entry available even if settings/accounts API calls
  // are slow or fail. Previously the entire settings screen stayed on a spinner
  // until both requests completed, hiding the import entry from the user.
  const managerImportEntry = `
    <div class="section-title">استيراد البيانات والنسخ الاحتياطي</div>
    <a class="list__item card" href="#/import" style="justify-content:space-between;padding:18px;margin-bottom:18px">
      <div class="list__main">
        <div class="list__title" style="font-size:1.05rem">استيراد من Manager.io</div>
        <div class="list__meta" style="margin-top:8px;line-height:1.8">
          فحص نسخة قاعدة بيانات Manager وملف Excel، ومعاينة الحركات ومطابقة الحسابات قبل الاستيراد.
        </div>
      </div>
      <span style="color:var(--ink-400);font-size:1.3rem">‹</span>
    </a>`;
  setScreen(el(`<div>${managerImportEntry}${spinner()}</div>`), {
    appbar: appbar({ title: "الإعدادات" }),
    tabbar: tabbar(),
  });
  try {
    const data = await loadSettings();
    const accounts = await loadAccounts();
    const taxAccounts = accounts.filter((a) => ["2200", "2300", "1300"].includes(a.code));

    const view = el(`<div>
      ${managerImportEntry}

      <div class="section-title">بيانات الشركة والضرائب</div>
      <form class="card" data-settings-form>
        ${SETTING_FIELDS.map(
          (field) => `<div class="field"><label class="field__label">${field.label}</label>
            <input class="input${field.type === "number" ? " num" : ""}" data-key="${field.key}"
              type="${field.type}" value="${escapeHtml(data.settings[field.key] ?? "")}" /></div>`
        ).join("")}
        <button class="btn btn--block" type="submit">حفظ الإعدادات</button>
      </form>

      <div class="section-title">الفترات المحاسبية</div>
      <a class="list__item card" href="#/periods" style="justify-content:space-between">
        <div class="list__main">
          <div class="list__title">إغلاق وفتح الشهور</div>
          <div class="list__meta">اقفل الشهر بعد المراجعة لمنع أي قيود جديدة فيه</div>
        </div>
        <span style="color:var(--ink-400)">‹</span>
      </a>

      <div class="section-title">أكواد الضريبة</div>
      <div class="card card--flush">
        <ul class="list">${data.tax_codes
          .map(
            (code) => `<li class="list__item">
              <div class="list__main">
                <div class="list__title">${escapeHtml(code.name_ar || code.name)}
                  <span class="badge">${Number(code.rate)}%</span></div>
                <div class="list__meta">${escapeHtml(code.name)} · ${TAX_KIND_LABELS[code.kind] || code.kind}${
                  code.is_active ? "" : " · موقوف"
                }</div>
              </div>
              <button class="btn btn--ghost btn--sm" data-edit-tax="${code.id}">تعديل</button>
            </li>`
          )
          .join("")}</ul>
      </div>
      <button class="btn btn--ghost btn--block" data-add-tax>＋ إضافة كود ضريبة</button>
    </div>`);

    view.querySelector("[data-settings-form]").onsubmit = async (event) => {
      event.preventDefault();
      const button = event.target.querySelector("button[type=submit]");
      const settings = {};
      view.querySelectorAll("[data-key]").forEach((input) => {
        settings[input.dataset.key] = input.value.trim();
      });
      button.disabled = true;
      button.textContent = "جارٍ الحفظ...";
      try {
        store.cache.settings = await api("/settings", { method: "PATCH", body: { settings } });
        store.cache.accounts = null;
        toast("تم حفظ الإعدادات", "success");
        renderSettings();
      } catch (error) {
        toast(error.message, "error");
        button.disabled = false;
        button.textContent = "حفظ الإعدادات";
      }
    };

    view.querySelectorAll("[data-edit-tax]").forEach((button) => {
      const code = data.tax_codes.find((c) => c.id === Number(button.dataset.editTax));
      button.onclick = () => openTaxCodeSheet(code, taxAccounts);
    });
    view.querySelector("[data-add-tax]").onclick = () => openTaxCodeSheet(null, taxAccounts);

    setScreen(view, { appbar: appbar({ title: "الإعدادات" }), tabbar: tabbar() });
  } catch (error) {
    setScreen(el(`<div>${managerImportEntry}${emptyState("⚠️", "تعذّر تحميل باقي الإعدادات", error.message)}</div>`), {
      appbar: appbar({ title: "الإعدادات" }),
      tabbar: tabbar(),
    });
  }
}

const TAX_KIND_LABELS = { vat: "ضريبة قيمة مضافة", withholding: "خصم وإضافة", other: "أخرى" };

function openTaxCodeSheet(code, taxAccounts) {
  const editing = Boolean(code);
  const form = el(`<form novalidate>
    <div class="field"><label class="field__label">الاسم بالعربية</label>
      <input class="input" id="name_ar" value="${escapeHtml(code?.name_ar || "")}" required /></div>
    <div class="field"><label class="field__label">الاسم بالإنجليزية</label>
      <input class="input" id="name" value="${escapeHtml(code?.name || "")}" /></div>
    <div class="field"><label class="field__label">النسبة %</label>
      <input class="input num" id="rate" type="number" step="0.01" min="0" inputmode="decimal"
        placeholder="14" value="${code ? Number(code.rate) : ""}" required /></div>
    <div class="field"><label class="field__label">النوع</label>
      <select class="select" id="kind">
        ${Object.entries(TAX_KIND_LABELS)
          .map(
            ([value, label]) =>
              `<option value="${value}" ${code?.kind === value ? "selected" : ""}>${label}</option>`
          )
          .join("")}
      </select></div>
    <div class="field"><label class="field__label">حساب الضريبة</label>
      <select class="select" id="account_id">
        <option value="">— بدون —</option>
        ${taxAccounts
          .map(
            (a) =>
              `<option value="${a.id}" ${code?.account_id === a.id ? "selected" : ""}>${escapeHtml(
                a.name_ar || a.name
              )}</option>`
          )
          .join("")}
      </select></div>
    <button class="btn btn--block" type="submit">${editing ? "حفظ التعديلات" : "إضافة الكود"}</button>
    ${editing && code.is_active ? '<button class="btn btn--danger btn--block" type="button" data-retire style="margin-top:8px">إيقاف الكود</button>' : ""}
  </form>`);

  const close = openSheet(editing ? "تعديل كود ضريبة" : "كود ضريبة جديد", form);

  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    const payload = {
      name_ar: form.querySelector("#name_ar").value.trim(),
      name: form.querySelector("#name").value.trim() || form.querySelector("#name_ar").value.trim(),
      rate: Number(form.querySelector("#rate").value),
      kind: form.querySelector("#kind").value,
      account_id: Number(form.querySelector("#account_id").value) || null,
    };
    if (!payload.name_ar) return toast("أدخل اسم الكود", "error");

    button.disabled = true;
    try {
      if (editing) {
        await api(`/settings/tax-codes/${code.id}`, { method: "PATCH", body: payload });
      } else {
        await api("/settings/tax-codes", { method: "POST", body: payload });
      }
      store.cache.settings = null;
      toast(editing ? "تم تحديث الكود" : "تمت إضافة الكود", "success");
      close();
      renderSettings();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  };

  const retire = form.querySelector("[data-retire]");
  if (retire) {
    retire.onclick = async () => {
      if (!(await confirmDialog("إيقاف كود الضريبة؟ لن يظهر في الفواتير الجديدة."))) return;
      try {
        await api(`/settings/tax-codes/${code.id}`, { method: "DELETE" });
        store.cache.settings = null;
        toast("تم إيقاف الكود", "success");
        close();
        renderSettings();
      } catch (error) {
        toast(error.message, "error");
      }
    };
  }
}

// ---------------------------------------------------------------- router

function route() {
  const hash = location.hash || "#/dashboard";
  const [path, query] = hash.split("?");
  const parts = path.split("/");
  const [, segment, param, sub] = parts;
  const params = new URLSearchParams(query || "");
  app.dataset.route = hash;

  const publicRoutes = ["login"];
  if (!store.session && !publicRoutes.includes(segment)) {
    renderAuth();
    return;
  }
  if (store.session && segment === "login") {
    location.hash = "#/dashboard";
    return;
  }

  switch (segment) {
    case "dashboard":
      return renderDashboard();
    case "invoices":
      if (param === "new") return renderInvoiceForm();
      if (param && sub === "edit") return renderInvoiceForm({ invoiceId: Number(param) });
      return param ? renderInvoiceDetail(param) : renderInvoices();
    case "payments":
      return renderPayments({ autoNew: params.get("new") });
    case "production":
      return param === "new" ? renderWorkOrderForm() : param ? renderWorkOrderDetail(param) : renderProduction();
    case "contacts":
      return param ? renderContactDetail(param) : renderContacts();
    case "reports":
      return param ? renderReport(param) : renderReports();
    case "statements":
      return param ? renderReport(param, {}, "#/statements") : renderStatements();
    case "ledger":
      return renderLedger(param ? Number(param) : null);
    case "accounts":
      return renderAccounts();
    case "inventory":
      if (param === "item" && sub) return renderItemCard(Number(sub));
      return renderInventory();
    case "journal":
      return param === "new" ? renderJournalForm() : renderJournal();
    case "settings":
      return renderSettings();
    case "periods":
      return renderPeriods();
    case "import":
      return renderImport();
    case "team":
      return renderTeam();
    case "timeline":
      return renderTimeline();
    case "assistant":
      return renderAssistant();
    default:
      location.hash = "#/dashboard";
  }
}

// Global click delegation: navigation and menu actions work from any screen.
document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-nav]");
  if (nav) {
    event.preventDefault();
    location.hash = nav.dataset.nav;
    return;
  }
  if (event.target.closest('[data-action="menu"]')) openMenu();
  if (event.target.closest("[data-toggle-sidebar]")) toggleSidebar();
  if (event.target.closest("[data-close-sidebar]")) toggleSidebar(false);
  if (event.target.closest("[data-logout]")) logout();
  if (event.target.closest("[data-open-theme]")) openThemePicker();
  if (event.target.closest("[data-toggle-privacy]")) {
    const on = !isPrivacyMode();
    setPrivacyMode(on);
    event.target.closest("[data-toggle-privacy]").textContent = on ? "🙈" : "👁";
    event.target.closest("[data-toggle-privacy]").setAttribute("aria-pressed", String(on));
    event.target.closest("[data-toggle-privacy]").title = on ? "إظهار الأرقام" : "إخفاء الأرقام";
    route();
  }
  if (event.target.closest("[data-subtab]")) {
    const [group, key] = event.target.closest("[data-subtab]").dataset.subtab.split(":");
    const [path] = location.hash.split("?");
    location.hash = `${path}?${group}=${key}`;
  }
  const clearPeriod = event.target.closest("[data-clear-period]");
  if (clearPeriod) {
    const group = clearPeriod.dataset.clearPeriod;
    setHashQuery({ [`${group}_start`]: null, [`${group}_end`]: null });
    return;
  }
  if (event.target.closest("[data-toggle-dark]")) {
    const dark = document.documentElement.dataset.theme !== "dark";
    applyDarkMode(dark);
    event.target.closest("[data-toggle-dark]").textContent = dark ? "☀" : "☾";
  }
  // A sidebar link navigates by hash, so the drawer must close by hand on phones.
  if (event.target.closest(".sidebar__link")) toggleSidebar(false);
});

/* A period field is applied on change rather than on a submit button: two
   fields and one tap is the whole interaction on a phone. */
document.addEventListener("change", (event) => {
  const field = event.target.closest("[data-period]");
  if (!field) return;
  const [group] = field.dataset.period.split(":");
  const start = document.querySelector(`[data-period="${group}:start"]`)?.value || "";
  const end = document.querySelector(`[data-period="${group}:end"]`)?.value || "";
  if (start && end && start > end) {
    toast("تاريخ البداية بعد تاريخ النهاية", "error");
    return;
  }
  setHashQuery({ [`${group}_start`]: start, [`${group}_end`]: end });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const sidebarNode = app.querySelector(".sidebar.is-open");
  if (sidebarNode) toggleSidebar(false);
});

window.addEventListener("hashchange", route);
window.addEventListener("online", () => toast("تم استعادة الاتصال", "success"));
window.addEventListener("offline", () => toast("لا يوجد اتصال بالإنترنت", "error"));

async function bootstrap() {
  const me = await api("/auth/me");
  store.user = me.user;
  store.memberships = me.memberships;
  if (!store.memberships.length) {
    toast("لا توجد شركة مرتبطة بحسابك", "error");
    store.reset();
    return renderAuth();
  }
  if (!store.memberships.some((m) => m.company.id === store.companyId)) {
    store.companyId = store.memberships[0].company.id;
  }
  try {
    await loadSettings();
  } catch {
    /* the header falls back to the membership name */
  }
  route();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

store.load();
loadTheme();
if (store.session) {
  bootstrap().catch(() => {
    store.reset();
    renderAuth();
  });
} else {
  renderAuth();
}
