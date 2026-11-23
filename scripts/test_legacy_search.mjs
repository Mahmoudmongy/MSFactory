import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../legacy/js/app.js", import.meta.url), "utf8");
const start = source.indexOf("function factorySearchNormalize(value){");
const end = source.indexOf("function factorySearchApply(input){", start);
assert.ok(start >= 0 && end > start, "legacy search matcher must exist");

const context = {};
vm.runInNewContext(
  `${source.slice(start, end)}; globalThis.match = factorySearchMatch;`,
  context,
);
const match = context.match;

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

test("empty queries show all rows and unmatched text stays hidden", () => {
  assert.equal(match("أي نص", ""), true);
  assert.equal(match("فاتورة شراء", "فاتورة بيع"), false);
});
