import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
const match = source.match(/function journalPayload\(state, entry, keyPrefix = 'journal'\) \{[\s\S]*?\n\}/);
assert.ok(match, 'journalPayload helper must exist');
const context = vm.createContext({
  day: value => String(value ?? '').slice(0, 10),
  serverIdOf: (rows, id) => {
    const row = (rows || []).find(item => String(item.id) === String(id));
    return row ? Number(row.cloudId || row.id || 0) : 0;
  },
});
vm.runInContext(`${match[0]}\nglobalThis.journalPayload = journalPayload;`, context);

test('journal payload retains resolved account and customer/supplier references', () => {
  const state = {
    accts: [{ id: 101, cloudId: '10' }, { id: 102, cloudId: '11' }],
    partners: [{ id: 201, cloudId: '20' }],
    L: [
      { rid: 5, src: 'je', a: 101, pid: 201, dr: 100, cr: 0, desc: 'استلام التحويل' },
      { rid: 5, src: 'je', a: 102, pid: 0, dr: 0, cr: 100, desc: 'إرسال التحويل' },
      { rid: 6, src: 'je', a: 101, pid: 0, dr: 999, cr: 0, desc: 'قيد آخر' },
    ],
  };
  const payload = context.journalPayload(state, {
    id: 5, date: '2026-11-24', no: 'JE-5', reference: 'BANK-TRF-01', desc: 'تحويل نقدي',
  }, 'cash-transfer');
  assert.equal(payload.entry_date, '2026-11-24');
  assert.equal(payload.memo, 'تحويل نقدي');
  assert.equal(payload.reference, 'BANK-TRF-01');
  assert.equal(payload.idempotency_key, 'cash-transfer:5');
  assert.deepEqual(Array.from(payload.lines, row => [row.account_id, row.contact_id, row.debit, row.credit]), [
    [10, 20, 100, 0],
    [11, null, 0, 100],
  ]);
});

test('cash transfers are connected to the database journal RPC', () => {
  assert.match(source, /wrapSave\('saveCashTransfer'/);
  assert.match(source, /journalPayload\(state, row, 'cash-transfer'\)/);
  assert.match(source, /wrapProfitMarginSave\(\);/);
});
