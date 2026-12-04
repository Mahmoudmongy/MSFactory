import { redactText, redactUrl, sanitizeContext } from './error-redaction.mjs';

/**
 * Runtime error tracker.
 *
 * A failure used to be a toast that vanished: nothing recorded it, so a bug
 * that appeared once on a phone could not be reviewed later. This module
 * captures uncaught errors, unhandled rejections and failed network calls,
 * translates them to Arabic, and stores them for review.
 *
 * It must never become a source of errors itself, so every path is guarded and
 * failures are swallowed after being logged to the console.
 */
const MAX_PER_SESSION = 40;
const SENT = new Set();
let queue = Promise.resolve();
let client = null;

const seenKey = (message, screen) => `${screen}|${message}`.slice(0, 400);

function currentScreen() {
  try {
    if (typeof CUR !== 'undefined' && CUR) return String(CUR.sid || CUR.kind || '');
  } catch { /* CUR is not ready yet */ }
  return '';
}

function companyId() {
  try {
    const profile = window.__factoryAuthProfile;
    const company = window.__factoryCompany;
    const membership = window.__factoryMembership;
    const id = Number(
      profile?.company_id ?? profile?.companyId ??
      company?.id ?? company?.company_id ??
      membership?.company_id ?? membership?.companyId
    );
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch { return null; }
}

async function waitForCompanyId() {
  let id = companyId();
  for (let attempt = 0; !id && attempt < 20; attempt += 1) {
    const ready = window.__factoryAuthPromise;
    if (ready && typeof ready.then === 'function') {
      await Promise.race([ready.catch(() => {}), new Promise(resolve => setTimeout(resolve, 250))]);
    } else {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    id = companyId();
  }
  return id;
}

function translate(error, fallback) {
  try {
    if (typeof window.arError === 'function') return window.arError(error, fallback);
  } catch { /* fall through */ }
  const raw = typeof error === 'string' ? error : String(error?.message || '');
  return raw || fallback || 'حدث خطأ غير متوقع.';
}

async function getClient() {
  if (client) return client;
  try {
    const module = await import('./supabase.js?v=30');
    client = module.supabase;
  } catch { client = null; }
  return client;
}

/** Record one failure. Duplicates within a session are sent once. */
export function trackError(error, options = {}) {
  try {
    const message = redactText(String(error?.message || error || '').slice(0, 4000).trim());
    if (!message) return;
    // Offline failures stay in the console; do not enqueue telemetry writes for later replay.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const screen = options.screen || currentScreen();
    const key = seenKey(message, screen);
    if (SENT.has(key) || SENT.size >= MAX_PER_SESSION) return;
    SENT.add(key);

    const payload = {
      p_company_id: companyId(),
      p_severity: options.severity || 'error',
      p_message: message,
      p_message_ar: redactText(translate(error, options.fallback)).slice(0, 4000),
      p_stack: redactText(String(error?.stack || options.stack || '')).slice(0, 8000),
      p_screen: screen,
      p_url: redactUrl(location.href).slice(0, 1000),
      p_user_agent: navigator.userAgent.slice(0, 500),
      p_app_version: String(window.MSFACTORY_VERSION || document.querySelector('meta[name="app-version"]')?.content || ''),
      p_context: sanitizeContext(options.context || {}),
    };

    // Serialise writes so a burst of failures cannot open many connections.
    queue = queue.then(async () => {
      // Connectivity may be lost after the event was queued while online.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const id = await waitForCompanyId();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!id) {
        console.warn('[error-tracker] company context is unavailable; failure was not stored.');
        return;
      }
      payload.p_company_id = id;
      const supabase = await getClient();
      if (!supabase) return;
      const { error: rpcError } = await supabase.rpc('log_runtime_error', payload);
      if (rpcError) console.warn('[error-tracker] could not store failure:', rpcError.message);
    }).catch(() => {});
  } catch (failure) {
    console.warn('[error-tracker] ignored:', failure?.message);
  }
}

/** Wrap a promise-returning call so its failure is both reported and rethrown. */
export function trackPromise(promise, options = {}) {
  return Promise.resolve(promise).catch(error => {
    trackError(error, options);
    throw error;
  });
}

function install() {
  window.addEventListener('error', event => {
    if (event?.error) trackError(event.error, { fallback: 'خطأ غير متوقع في الصفحة.' });
    else if (event?.message) trackError(new Error(event.message), { fallback: 'خطأ غير متوقع في الصفحة.' });
  });

  window.addEventListener('unhandledrejection', event => {
    trackError(event?.reason, { fallback: 'لم تكتمل عملية غير متزامنة.' });
  });

  // A failed request is the most common real-world failure and never reaches
  // the two handlers above, so watch fetch directly.
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function patchedFetch(...args) {
      const request = args[0];
      const method = String(args[1]?.method || request?.method || 'GET').toUpperCase();
      const requestUrl = String(request?.url || request || '').slice(0, 300);
      return originalFetch.apply(this, args).then(response => {
        if (response.status >= 500 || response.status === 429) {
          trackError(new Error('HTTP ' + response.status + ' ' + String(response.statusText || '').slice(0, 120)), {
            severity: response.status >= 500 ? 'error' : 'warning',
            fallback: response.status === 429 ? 'الخادم يطلب تقليل عدد الطلبات.' : 'أعاد الخادم خطأ أثناء معالجة الطلب.',
            context: { request: requestUrl, method, status: response.status },
          });
        }
        return response;
      }).catch(error => {
        trackError(error, {
          fallback: 'تعذر الاتصال بالخادم.',
          context: { request: requestUrl, method },
        });
        throw error;
      });
    };
  }

  window.__factoryTrackError = trackError;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
else install();
