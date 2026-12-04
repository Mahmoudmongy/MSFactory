/**
 * Serial write queue for the legacy-to-Supabase bridge.
 *
 * A failed optimistic save must be reconciled from the database before another
 * queued mutation is allowed to run. If reconciliation itself fails (for
 * example, while offline), subsequent writes remain blocked until a refresh
 * succeeds. This module has no browser or Supabase dependency so its ordering
 * guarantees can be tested with Node's built-in test runner.
 */
export function createWriteQueue({
  refresh,
  notify = () => {},
  onError = () => {},
  isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false,
}) {
  let pending = Promise.resolve();
  let needsReconciliation = false;

  function offlineError() {
    return new Error('انقطع الاتصال بالإنترنت. يمكنك تصفح البيانات، لكن الحفظ والتعديل والحذف متوقفة حتى عودة الاتصال.');
  }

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
    // Reject synchronously before joining the queue: a write requested offline
    // must never be retained and replayed when connectivity returns.
    if (!isOnline()) {
      const error = offlineError();
      notify(error.message);
      return Promise.reject(error);
    }

    const operation = pending.then(async () => {
      // Connectivity may be lost while this operation waits behind another.
      if (!isOnline()) {
        const error = offlineError();
        notify(error.message);
        throw error;
      }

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
