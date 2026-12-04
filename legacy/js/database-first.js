/**
 * Persistence bridge for the legacy screen set.
 *
 * Replaces the old record-batch synchroniser with a direct call to this
 * project's API. The relational database is the only source of truth. Writes
 * are serialized by a small in-memory queue; it is not a durable offline queue,
 * and no write is retained for retry after a browser restart.
 *
 * The legacy ``app.js`` calls ``window.__factoryPersistState(S)`` after every
 * change. For now this bridge persists nothing on write — the write half is
 * wired screen by screen in ``write-bridge.js`` — but it does load the real
 * data on startup so every screen shows this company's records.
 */
import { hydrateLegacyState } from './read-bridge.js?v=17';
import { installWriteBridge } from './write-bridge.js?v=26';

window.__factoryDatabaseFirst = true;
window.__factoryDatabaseFirstFailed = false;

function setBootPhase(text) {
  window.__factorySetBootPhase?.(text);
}

async function boot() {
  // The inline bootstrap in index.html verifies the session first; wait for it
  // so we never read the API before we have a token.
  try {
    if (window.__factoryAuthPromise) await window.__factoryAuthPromise;
  } catch (_) {}

  if (window.__factoryAuthReady !== true) return;

  setBootPhase('جاري التحميل');
  try {
    const startupStartedAt = performance.now();
    await hydrateLegacyState();
    // Install the relational write adapters only after the legacy screen
    // functions and the initial server-backed state are both available.
    installWriteBridge();
    window.__factoryDatabaseFirstReady = true;
    window.__factoryStartupElapsedMs = Math.round(performance.now() - (window.__factoryBootStartedAt || startupStartedAt));
    console.info('[MSFactory startup] database hydration complete', {
      elapsedMs: window.__factoryStartupElapsedMs,
      sessionRestoreMs: window.__factorySessionRestoreMs ?? null,
      authAndContextMs: window.__factoryAuthElapsedMs ?? null,
      bootstrapRpcMs: window.__factoryBootstrapRpcMs ?? null,
      employeeDocumentSigningMs: window.__factoryStorageSigningMs ?? null,
      legacyMappingMs: window.__factoryMappingElapsedMs ?? null,
      dataReadAndMappingMs: Math.round(performance.now() - startupStartedAt),
    });
    window.__factoryDatabaseFirstFailed = false;
    window.dispatchEvent(new CustomEvent('factory-database-ready'));
  } catch (error) {
    console.error('Legacy data load failed:', error);
    window.__factoryDatabaseFirstFailed = true;
    window.__showFactoryBootError?.(
      'تعذر تحميل بيانات الشركة',
      error?.message || 'تحقق من الاتصال ثم أعد المحاولة.',
    );
  }
}

// The legacy state-level save hook is intentionally not a blind whole-state
// upsert. Individual screen mutations are persisted by write-bridge.js after
// its wrappers are installed. Returning false before installation prevents
// the UI from claiming that an unsaved mutation was committed.
window.__factoryPersistState = async () => {
  if (window.__factoryWriteBridgeReady === true) return true;
  throw new Error('لم يكتمل تهيئة الحفظ على قاعدة البيانات بعد. أعد المحاولة بعد اكتمال التحميل.');
};
window.__factoryDatabaseSyncNow = async () => {
  await hydrateLegacyState({ fresh: true });
};

boot();
