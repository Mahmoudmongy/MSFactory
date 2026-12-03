import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../legacy/js/app.js", import.meta.url), "utf8");
const uiEnhancements = await readFile(new URL("../legacy/js/ui/enhancements.js", import.meta.url), "utf8");
const homeScreen = await readFile(new URL("../legacy/js/ui/screens/home.js", import.meta.url), "utf8");
const assistantScreen = await readFile(new URL("../legacy/js/ui/screens/assistant.js", import.meta.url), "utf8");
const tableCss = await readFile(new URL("../legacy/css/tables.css", import.meta.url), "utf8");
const readBridge = await readFile(new URL("../legacy/js/read-bridge.js", import.meta.url), "utf8");
const start = source.indexOf("function factorySearchNormalize(value){");
const end = source.indexOf("function clearFactoryFilters(k){", start);
assert.ok(start >= 0 && end > start, "legacy search functions must exist");

const rows = [
  makeRow("فاتورة إبراهيم للملابس"),
  makeRow("فاتورة شراء قميص رجالي"),
];
const root = {
  querySelectorAll(selector) {
    return selector === "table.l tr" ? rows : [];
  },
};
const stored = new Map();
const context = {
  ACT: root,
  CUR: { sid: "test-company" },
  tab: "sale",
  sessionStorage: { setItem: (key, value) => stored.set(key, value) },
  HTMLInputElement: class {
    constructor(value, scope = "sale") {
      this.value = value;
      this.tagName = "INPUT";
      this.dataset = { searchScope: scope };
    }
    matches(selector) {
      return selector === "[data-factory-global-search]";
    }
  },
};
vm.runInNewContext(
  `${source.slice(start, end)};
   globalThis.match = factorySearchMatch;
   globalThis.apply = factorySearchApply;
   globalThis.handle = factoryHandleGlobalSearchEvent;`,
  context,
);
const match = context.match;

function makeRow(textContent) {
  const style = {
    value: "",
    priority: "",
    removeProperty(property) {
      if (property === "display") {
        this.value = "";
        this.priority = "";
      }
    },
    setProperty(property, value, priority) {
      if (property === "display") {
        this.value = value;
        this.priority = priority;
      }
    },
  };
  return {
    textContent,
    hidden: false,
    style,
    querySelector: (selector) => (selector === "td" ? {} : null),
  };
}

test("contains search matches Arabic text regardless of hamza spelling", () => {
  assert.equal(match("فاتورة إبراهيم للملابس", "ابراهيم"), true);
  assert.equal(match("فاتورة ابراهيم للملابس", "إبراهيم"), true);
});

test("contains search ignores Arabic diacritics and tatweel", () => {
  assert.equal(match("مُحَمَّد للملابس", "محمد"), true);
  assert.equal(match("مصنــــع ملابس", "مصنع"), true);
});

test("AND requires every term and OR accepts either group", () => {
  assert.equal(match("قميص رجالي أزرق", "قميص AND أزرق"), true);
  assert.equal(match("قميص رجالي أزرق", "قميص و أزرق"), true);
  assert.equal(match("قميص رجالي أزرق", "بنطلون OR أزرق"), true);
  assert.equal(match("قميص رجالي أزرق", "بنطلون AND أزرق"), false);
});

test("numeric comparisons continue to use numeric values in the row", () => {
  assert.equal(match("الإجمالي 1,250.50 جنيه", "> 1000"), true);
  assert.equal(match("الإجمالي 1,250.50 جنيه", "< 1000"), false);
});

test("mobile global-search event filters matching table rows immediately", () => {
  const input = new context.HTMLInputElement("ابراهيم");
  context.handle({ target: input });
  assert.equal(rows[0].hidden, false);
  assert.equal(rows[1].hidden, true);
  assert.equal(rows[1].style.value, "none");
  assert.equal(rows[1].style.priority, "important");
  assert.equal(stored.get("factory-search:test-company:sale"), "ابراهيم");
});

test("clearing the search restores rows hidden by the previous query", () => {
  context.handle({ target: new context.HTMLInputElement("") });
  assert.equal(rows[0].hidden, false);
  assert.equal(rows[1].hidden, false);
  assert.equal(rows[1].style.value, "");
});

test("empty queries show all rows and unmatched text stays hidden", () => {
  assert.equal(match("أي نص", ""), true);
  assert.equal(match("فاتورة شراء", "فاتورة بيع"), false);
});

test("mobile search has direct input handlers and keyboard fallback", () => {
  assert.match(source, /oninput="factorySearchApply\(this\)"/);
  assert.match(source, /onsearch="factorySearchApply\(this\)"/);
  assert.match(source, /document\.addEventListener\("keyup",factoryHandleGlobalSearchEvent,true\)/);
  assert.doesNotMatch(
    source.slice(source.indexOf("function factoryHandleGlobalSearchEvent"), source.indexOf("function clearFactoryFilters")),
    /instanceof HTMLInputElement/,
  );
});

test("first-column header overrides the LTR static reset and shares the sticky summary offset", () => {
  assert.match(tableCss, /html\[dir="ltr"\] \.factory-table-scroll table\.l > thead > tr > th\.factory-col-sticky/);
  assert.match(tableCss, /top: var\(--factory-table-summary-height, 0px\) !important/);
  assert.match(tableCss, /inset-inline-start: 0 !important/);
});

test("filter clearing does not depend on cross-realm HTMLInputElement checks", () => {
  const clearStart = source.indexOf("function clearFactoryFilters(k){");
  const clearEnd = source.indexOf("function factoryFbar(", clearStart);
  const clearCode = source.slice(clearStart, clearEnd);
  assert.match(clearCode, /el\.tagName==="INPUT"\|\|el\.tagName==="SELECT"/);
  assert.doesNotMatch(clearCode, /instanceof HTMLInputElement|instanceof HTMLSelectElement/);
});

test("imported Manager credit and debit notes map to native return screens", () => {
  assert.match(readBridge, /!!inv\.return_of_id\s*\|\|\s*\['sales_return', 'purchase_return'\]\.includes\(inv\.kind\)/);
});

test("Manager cash and bank accounts are exposed to the legacy bank screen", () => {
  assert.match(readBridge, /String\(a\.code \|\| ''\)\.startsWith\('MGR5-CASH-'\)/);
});

test("each large table gets its own searchable toolbar even when a screen has another search box", () => {
  assert.match(uiEnhancements, /data-search-table-id=/);
  assert.match(uiEnhancements, /factorySearchApply\(inp\)/);
  assert.match(uiEnhancements, /t\.dataset\.factorySearchId/);
});
test("no extra search box is injected above a select", () => {
  // A separate box above every select doubled the height of each form row and
  // pushed the layout past the viewport on a phone.
  assert.doesNotMatch(uiEnhancements, /factoryInstallSelectSearch/);
  assert.doesNotMatch(uiEnhancements, /اكتب هنا لتصفية القائمة/);
  assert.doesNotMatch(uiEnhancements, /factory-select-search-control/);
});
test("every select can be typed into to filter its own options", () => {
  assert.match(uiEnhancements, /function factoryEnhanceCombos\(root\)/);
  // Filtering must reuse the Arabic normaliser so hamza/alef variants match.
  assert.match(uiEnhancements, /factorySearchNormalize\(entry\.text\)\.includes\(q\)/);
  // The native select stays in the DOM so existing value reads keep working.
  assert.match(uiEnhancements, /select\.classList\.add\("fc-native"\)/);
  // Picking an option must notify existing callers through a change event.
  assert.match(uiEnhancements, /select\.dispatchEvent\(new Event\("change",\{bubbles:true\}\)\)/);
  // Callers rebuild innerHTML in place, so the visible label has to follow.
  assert.match(uiEnhancements, /new MutationObserver/);
  assert.match(uiEnhancements, /factoryEnhanceCombos\(root\);/);
});
test("supplier statement display sign is positive for purchases and negative for payments", () => {
  assert.match(source, /function partnerStatementSign\(pid,kind\)/);
  assert.match(source, /if\(kind==="supplier"\)return 1/);
  assert.match(source, /const delta=\(Number\(row\.delta\)\|\|0\)\*sign/);
});
test("zipper 15 cm entries resolve to the canonical zipper item", () => {
  assert.match(source, /function canonicalItemName\(name\)/);
  assert.match(source, /سوستة\(\?:15\)\?/);
  assert.match(source, /name=canonicalItemName\(name\)/);
});
test("financial date panels stay collapsed when hidden and stay open after applying", () => {
  // Applying a period must not force the panel shut: the user's chosen open
  // state is kept so the figures refresh in place. Closing is the user's call.
  // Applying the selected period updates the data and re-renders without changing the user's open/closed panel state.
  const quickPeriodHandler = source.split(/\r?\n/).find(line => line.startsWith("function hpr(k){"));
  assert.ok(quickPeriodHandler, "quick period handler must remain available");
  assert.match(quickPeriodHandler, /factoryCyclePeriod\("home",k\);HOME_PERIOD_OVERRIDE=\{from,to\};render\(\)\}$/);
  assert.doesNotMatch(quickPeriodHandler, /S\.rep=/);
  assert.doesNotMatch(source, /HOME_PERIOD_OPEN=false;\s*closeHomePeriod\(card\)/);
  assert.match(homeScreen, /class="home-period-fields"[^>]*hidden/);
  assert.match(homeScreen, /class="home-period-actions"/);
  assert.doesNotMatch(homeScreen, /class="home-period-actions"[^>]*hidden/);
});
test("assistant account lookup is a native Arabic customer or supplier picker", () => {
  assert.match(assistantScreen, /assistant-partner-kind/);
  assert.match(assistantScreen, /assistant-partner-id/);
  assert.match(assistantScreen, /فتح كشف الحساب/);
  assert.match(source, /function fillAssistantPartners\(\)/);
  assert.match(source, /function openAssistantPartnerStatement\(\)/);
});
