import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../legacy/js/app.js', import.meta.url), 'utf8');
const match = source.match(/function cashTransferAccountError\(fromAccount,toAccount,fee,feeAccount\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, 'cash transfer account validation helper must exist');
const context = vm.createContext({});
vm.runInContext(`${match[0]}\nglobalThis.cashTransferAccountError = cashTransferAccountError;`, context);

test('cash transfers cannot silently convert between currencies', () => {
  const egp = { id: 1, cur: 'EGP', cash: 1, t: 'A' };
  const usd = { id: 2, cur: 'USD', cash: 1, t: 'A' };
  assert.equal(context.cashTransferAccountError(egp, egp, 0, null), '');
  assert.match(context.cashTransferAccountError(egp, usd, 0, null), /عملتين مختلفتين/);
});

test('transfer fees must debit an expense account in the same currency', () => {
  const bank = { id: 1, cur: 'EGP', cash: 1, t: 'A' };
  const otherBank = { id: 2, cur: 'EGP', cash: 1, t: 'A' };
  const cashFee = { id: 3, cur: 'EGP', cash: 1, t: 'A' };
  const expense = { id: 4, cur: 'EGP', t: 'X', isGroup: false };
  const usdExpense = { id: 5, cur: 'USD', t: 'X', isGroup: false };
  assert.match(context.cashTransferAccountError(bank, otherBank, 10, cashFee), /حساب مصروفات/);
  assert.match(context.cashTransferAccountError(bank, otherBank, 10, usdExpense), /عملة حساب العمولة/);
  assert.equal(context.cashTransferAccountError(bank, otherBank, 10, expense), '');
});

test('fee picker is populated from expense accounts, not cash accounts', () => {
  const start = source.indexOf('function cashTransferForm()');
  const end = source.indexOf('function closeCashTransfer()', start);
  const form = source.slice(start, end);
  assert.ok(form.includes('const feeAccounts=(S.accts||[]).filter(a=>a.active!==false&&!a.isGroup&&a.t==="X")'));
  assert.ok(form.includes('${feeOptions}</select>'));
  assert.ok(!form.includes('id="ct-fee-acct"><option value="">${LANGEN?"No fee":"بدون عمولة"}</option>${opts()}'));
});
