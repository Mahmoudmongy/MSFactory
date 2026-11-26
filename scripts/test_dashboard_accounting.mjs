import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../legacy/js/ui/screens/dashboard.js', import.meta.url), 'utf8');
const match = source.match(/function isPostedDocument\(d\) \{[\s\S]*?\n  \}/);
assert.ok(match, 'dashboard posted-document rule must exist');
const context = vm.createContext({});
vm.runInContext(`${match[0]}\nglobalThis.isPostedDocument = isPostedDocument;`, context);
const isPostedDocument = context.isPostedDocument;

test('dashboard includes only issued, partially paid and paid invoices', () => {
  for (const status of ['issued', 'partially_paid', 'paid']) {
    assert.equal(isPostedDocument({ st: status }), true, status);
  }
  for (const status of ['draft', 'void', 'cancelled', '', null]) {
    assert.equal(isPostedDocument({ st: status }), false, String(status));
  }
  assert.equal(isPostedDocument({}), false);
});

test('all dashboard financial aggregations use the posted-document set', () => {
  assert.ok(source.includes('return postedDocs()'));
  assert.ok(source.includes("const salesInv = postedDocs().filter((d) => d.t === 'sale'"));
  assert.ok(source.includes("return postedDocs().filter((d) => d.t === kind"));
  assert.ok((source.match(/postedDocs\(\)/g) || []).length >= 7);
  assert.ok(source.includes('const postedDocs = () => docs().filter(isPostedDocument);'));
});
