const SENSITIVE_PARAMS = new Set([
  'access_token', 'refresh_token', 'token', 'apikey', 'api_key', 'key',
  'secret', 'client_secret', 'password', 'authorization', 'code',
  'code_verifier', 'state', 'signature', 'sig', 'jwt', 'id_token',
  'session', 'session_id',
]);
const SENSITIVE_KEYS = /(?:access.?token|refresh.?token|api.?key|secret|password|authorization|credential|cookie|signature|\b(?:code|state|session_id|id_token|token|sig)\b)/i;

export function redactText(value) {
  return String(value ?? '')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]')
    .replace(/(["']?(?:access_token|refresh_token|token|api_key|apikey|client_secret|password|secret|authorization|code|state|signature|sig|session_id|id_token|code_verifier|jwt)["']?\s*[:=]\s*["']?)[^"'&,;\s}]+/gi, '$1[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .slice(0, 8000);
}

export function redactUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const absolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
    const url = new URL(raw, 'https://msfactory.invalid');
    url.username = '';
    url.password = '';
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_PARAMS.has(key.toLowerCase())) url.searchParams.set(key, '[REDACTED]');
    }
    // Auth callbacks can carry PKCE codes or bearer tokens in the fragment.
    url.hash = '';
    return absolute ? url.toString() : url.pathname + url.search;
  } catch {
    return redactText(raw.replace(/#.*$/, ''));
  }
}

export function sanitizeContext(value, depth = 0) {
  if (depth > 4) return '[TRUNCATED]';
  if (value == null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return redactText(value).slice(0, 1000);
  if (Array.isArray(value)) return value.slice(0, 20).map(item => sanitizeContext(item, depth + 1));
  if (typeof value !== 'object') return String(value).slice(0, 200);
  const entries = Object.entries(value).slice(0, 30);
  return Object.fromEntries(entries.map(([key, item]) => [
    String(key).slice(0, 80),
    SENSITIVE_KEYS.test(key) ? '[REDACTED]' : sanitizeContext(item, depth + 1),
  ]));
}
