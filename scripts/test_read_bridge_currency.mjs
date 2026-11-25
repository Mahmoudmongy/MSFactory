import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../legacy/js/read-bridge.js', import.meta.url), 'utf8');
const start = source.indexOf('function mapInvoices(');
const end = source.indexOf('\n}\n\n/** Build ``S.vch``', start);
assert.ok(start >= 0 && end > start, 'mapInvoices function must remain extractable');
const functionSource = source.slice(start, end + 2);
const context = vm.createContext({
  txt: value => String(value ?? ''),
  day: value => String(value ?? '').slice(0, 10),
  num: value => Number(value ?? 0),
  DOC_TYPE_BY_KIND: { sales: 'sale', purchase: 'pur' },
  RETURN_TYPE_BY_KIND: { sales_return: 'sret', purchase_return: 'pret' },
});
vm.runInContext(`${functionSource}\nglobalThis.mapInvoices = mapInvoices;`, context);

test('invoice currency from Supabase is retained by the screen read model', () => {
  const [mapped] = context.mapInvoices([
    { id: 1, kind: 'sales', currency: 'USD', issue_date: '2026-11-24', lines: [] },
  ], [], []);
  assert.equal(mapped.cur, 'USD');
});

test('missing historical currency falls back to the company base currency', () => {
  const [mapped] = context.mapInvoices([
    { id: 2, kind: 'purchase', issue_date: '2026-11-24', lines: [] },
  ], [], []);
  assert.equal(mapped.cur, 'EGP');
});

test('currency filters include base, account and invoice currencies without duplicates', () => {
  const start = source.indexOf('function collectCurrencies(');
  const end = source.indexOf('\n}\n\n/** Build ``S.vch``', start);
  assert.ok(start >= 0 && end > start, 'collectCurrencies function must exist');
  const helperSource = source.slice(start, end + 2);
  const helperContext = vm.createContext({});
  vm.runInContext(`${helperSource}\nglobalThis.collectCurrencies = collectCurrencies;`, helperContext);
  assert.deepEqual(
    Array.from(helperContext.collectCurrencies(['EGP'], [{ cur: 'USD' }, { cur: 'EGP' }], [{ cur: 'EUR' }, { cur: 'USD' }])),
    ['EGP', 'USD', 'EUR'],
  );
});

test('invoice lines resolve item names when numeric foreign keys meet string map keys', () => {
  const [mapped] = context.mapInvoices([
    {
      id: 3, kind: 'sales', currency: 'EGP', issue_date: '2026-11-24',
      lines: [{ id: 9, item_id: 17, description: '', quantity: 2, unit_price: 50 }],
    },
  ], [{ id: 17, name: 'قماش جيرسي' }], []);
  assert.equal(mapped.lines[0].name, 'قماش جيرسي');
});

test('missing invoice currency falls back to the company base currency', () => {
  const [mapped] = context.mapInvoices([
    { id: 4, kind: 'sales', issue_date: '2026-11-24', lines: [] },
  ], [], [], 'USD');
  assert.equal(mapped.cur, 'USD');
});

test('company profit margin settings are restored from Supabase', () => {
  const start = source.indexOf('function mapSettings(');
  const end = source.indexOf('\n}\n', start) + 2;
  assert.ok(start >= 0 && end > start, 'mapSettings function must exist');
  const helperSource = source.slice(start, end);
  const settingsContext = vm.createContext({
    txt: value => String(value ?? ''),
    num: value => Number(value ?? 0),
  });
  vm.runInContext(`${helperSource}\nglobalThis.mapSettings = mapSettings;`, settingsContext);
  assert.deepEqual(
    JSON.parse(JSON.stringify(settingsContext.mapSettings({
      profit_margin_wholesale: 17.5,
      profit_margin_retail: 32,
    }).pct)),
    { w: 17.5, r: 32 },
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(settingsContext.mapSettings({}).pct)),
    { w: 20, r: 40 },
  );
});
