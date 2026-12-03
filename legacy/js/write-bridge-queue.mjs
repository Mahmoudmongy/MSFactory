/**
 * Serial write queue for the legacy-to-Supabase bridge.
 *
 * A failed optimistic save must be reconciled from the database before another
 * queued mutation is allowed to run. If reconciliation itself fails (for
 * example, while offline), subsequent writes remain blocked until a refresh
 * succeeds. This module has no browser or Supabase dependency so its ordering
 * guarantees can be tested with Node's built-in test runner.
 */
export function createWriteQueue({ refresh, notify = () => {}, onError = () => {} }) {
  let pending = Promise.resolve();
  let needsReconciliation = false;

  async function reconcile() {
    let refreshed = false;
    try {
      refreshed = (await refresh()) === true;
    } catch (error) {
      onError('refresh', error);
    }
    needsReconciliation = !refreshed;
    return refreshed;
  }

  function enqueue(name, work, execute) {
    const operation = pending.then(async () => {
      if (needsReconciliation && !(await reconcile())) {
        const error = new Error('تعذر تحديث البيانات من قاعدة البيانات؛ تم إيقاف الحفظ مؤقتاً لحماية البيانات.');
        notify(error.message);
        throw error;
      }

      try {
        await execute(name, work);
      } catch (error) {
        const restored = await reconcile();
        notify(restored
          ? (error?.message || 'تعذر الحفظ؛ تمت استعادة البيانات المحفوظة.')
          : 'فشل الحفظ وتعذر الاتصال لتحديث البيانات. أوقفنا عمليات الحفظ التالية حتى تتم المزامنة.');
        throw error;
      }
    });

    // Keep the queue chain alive, but never swallow the failure before the
    // reconciliation above has run. The next task observes the dirty flag.
    pending = operation.catch((error) => onError(name, error));
    return operation;
  }

  return {
    enqueue,
    get needsReconciliation() { return needsReconciliation; },
  };
}
