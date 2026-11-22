import test from 'node:test';
import assert from 'node:assert/strict';
import { createWriteQueue } from '../legacy/js/write-bridge-queue.mjs';

test('failed save refreshes persisted state before the next queued write', async () => {
  const events = [];
  let refreshCount = 0;
  const queue = createWriteQueue({
    refresh: async () => { events.push('refresh'); refreshCount++; return true; },
    notify: () => events.push('notify'),
    onError: () => {},
  });

  const first = queue.enqueue('first', [], async () => {
    events.push('first');
    throw new Error('denied');
  });
  const second = queue.enqueue('second', [], async () => events.push('second'));

  await assert.rejects(first, /denied/);
  await second;
  assert.deepEqual(events, ['first', 'refresh', 'notify', 'second']);
  assert.equal(refreshCount, 1);
  assert.equal(queue.needsReconciliation, false);
});

test('failed refresh blocks later writes until a successful reconciliation', async () => {
  const events = [];
  let refreshResults = [false, false, true];
  const queue = createWriteQueue({
    refresh: async () => { events.push('refresh'); return refreshResults.shift(); },
    notify: () => events.push('notify'),
    onError: () => {},
  });

  const first = queue.enqueue('first', [], async () => {
    events.push('first');
    throw new Error('offline');
  });
  const second = queue.enqueue('second', [], async () => events.push('second'));
  const third = queue.enqueue('third', [], async () => events.push('third'));

  await assert.rejects(first, /offline/);
  await assert.rejects(second, /إيقاف الحفظ/);
  await third;
  assert.deepEqual(events, ['first', 'refresh', 'notify', 'refresh', 'refresh', 'third']);
  assert.equal(queue.needsReconciliation, false);
});

test('legacy save handlers including company settings use the reconciled queue', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  assert.match(source, /writeQueue\.enqueue\(name, work, runWork\)/);
  assert.match(source, /writeQueue\.enqueue\('saveBiz', work, runWork\)/);
  assert.doesNotMatch(source, /pending\s*=\s*pending/);
});

test('invoice draft deletion uses the protected RPC and issued invoices are not erased locally', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../legacy/js/write-bridge.js', import.meta.url), 'utf8');
  const client = await readFile(new URL('../legacy/js/supabase.js', import.meta.url), 'utf8');
  assert.match(bridge, /function wrapDocumentDelete\(\)/);
  assert.match(bridge, /String\(invoice\.st \|\| invoice\.status \|\| ''\).*draft/);
  assert.match(bridge, /لا يمكن حذف فاتورة مُصدَرة/);
  assert.match(client, /rpc\('delete_invoice_draft'/);
  assert.match(client, /method === 'DELETE'/);
});
