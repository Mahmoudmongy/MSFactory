/* Service Worker v538 - refreshed application shell.
 * Business data stays in Supabase. Authenticated API responses are never cached.
 */
const VERSION = 'factory-v538';
const CORE = ['./','./index.html','./auth.html','./change-password.html','./manifest.json','./assets/icon-192.png','./assets/icon-512.png','./assets/icon.svg','./vendor/supabase-js.mjs','./js/supabase.js?v=30','./js/account-storage.js?v=2','./js/auth-bootstrap.js?v=4','./js/auth.js?v=6','./js/auth-appearance.js?v=1','./js/config.js','./js/read-bridge.js?v=17','./js/write-bridge.js?v=26','./js/write-bridge-queue.mjs','./js/error-redaction.mjs','./js/change-password.js?v=4','./css/design-tokens.css?v=5','./css/dialogs.css?v=28','./css/fonts.css?v=2','./css/msfactory-rebuild.css?v=131','./css/screens/dashboard.css?v=65','./css/style.css?v=186','./css/tables.css?v=27','./js/app.js?v=1844','./js/audit-trail.js?v=20','./js/database-first.js?v=22','./js/error-log-panel.js?v=6','./js/error-tracker.js?v=9','./js/lifecycle.js?v=9','./js/manager-history.js?v=15','./js/manager-local-import.js?v=15','./js/ui/dialogs.js?v=18','./js/ui/enhancements.js?v=27','./js/ui/screens/assistant.js?v=6','./js/ui/screens/bank.js?v=4','./js/ui/screens/chart-of-accounts.js?v=4','./js/ui/screens/dashboard.js?v=25','./js/ui/screens/documents.js?v=10','./js/ui/screens/employees.js?v=2','./js/ui/screens/home.js?v=23','./js/ui/screens/journal.js?v=5','./js/ui/screens/parties.js?v=6','./js/ui/screens/production.js?v=6','./js/ui/screens/reports.js?v=6','./js/ui/screens/screen-management.js?v=2','./js/ui/screens/settings.js?v=10','./js/ui/screens/statements.js?v=7','./js/ui/screens/stock.js?v=10','./js/ui/screens/timeline.js?v=7','./js/ui/screens/vouchers.js?v=10','./js/ui/sidebar.js?v=6','./js/ui/tabs.js?v=1'];
// Optional UI assets are cached for offline use without joining the critical shell.
const OPTIONAL = ['./css/overlays.css?v=1'];
const PAGES = ['./index.html','./auth.html','./change-password.html'];
const inFlight = new Map();

// Use one fetch per URL even when CORE and the page-reference scan request it
// concurrently. Cache hits are reused, so repeated references across pages do
// not trigger another network request during installation.
async function cacheOne(cache, url) {
  const key = url.href;
  if (inFlight.has(key)) return inFlight.get(key);

  const pending = (async () => {
    try {
      const cached = await cache.match(key);
      if (cached) return cached;

      const response = await fetchQuick(url);
      if (response.ok && response.type === 'basic') {
        await cache.put(key, response.clone());
        return response;
      }
    } catch (error) {
      console.warn('Offline asset skipped:', url.pathname, error?.name || error);
    }
    return null;
  })();

  inFlight.set(key, pending);
  try {
    return await pending;
  } finally {
    if (inFlight.get(key) === pending) inFlight.delete(key);
  }
}

async function fetchQuick(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    return await fetch(url, { cache: 'reload', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);

    // Start the core downloads first. PAGES and CORE overlap intentionally;
    // cacheOne coalesces those requests instead of downloading them twice.
    const coreTask = Promise.all(
      CORE.map(path => cacheOne(cache, new URL(path, self.registration.scope)))
    );

    const pageResponses = await Promise.all(
      PAGES.map(page => cacheOne(cache, new URL(page, self.registration.scope)))
    );
    const pageAssets = new Set();

    for (let index = 0; index < pageResponses.length; index++) {
      const response = pageResponses[index];
      if (!response || !response.ok) continue;

      const pageUrl = new URL(PAGES[index], self.registration.scope);
      try {
        const html = await response.clone().text();
        const refs = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
          .map(match => match[1]);

        for (const ref of refs) {
          try {
            const assetUrl = new URL(ref, pageUrl);
            if (assetUrl.origin !== self.location.origin ||
                !/\.(?:js|css|svg|png|woff2?)(?:$|\?)/i.test(assetUrl.href)) continue;
            pageAssets.add(assetUrl.href);
          } catch (_) {}
        }
      } catch (error) {
        console.warn('Offline shell inspection skipped:', PAGES[index], error?.name || error);
      }
    }

    await Promise.all([...pageAssets].map(href => cacheOne(cache, new URL(href))));
    await coreTask;
    await Promise.all(OPTIONAL.map(path => cacheOne(cache, new URL(path, self.registration.scope))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(VERSION);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      const cached = await caches.match(request);
      return cached || caches.match(new URL('./index.html', self.registration.scope).href);
    }
  })());
});
