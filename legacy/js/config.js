/**
 * Public browser configuration. Both values are intentionally public:
 * Supabase URL + publishable key are not secrets. RLS protects all data.
 */
(function () {
  'use strict';
  var url = String(window.MSFACTORY_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  var key = String(window.MSFACTORY_SUPABASE_PUBLISHABLE_KEY || '').trim();
  window.MSFACTORY_CONFIG = {
    supabaseUrl: url,
    supabasePublishableKey: key,
    productionReadOnlyUrl: String(window.MSFACTORY_PRODUCTION_READONLY_URL || '').trim().replace(/\\/+$/, ''),
    productionReadOnlyPublishableKey: String(window.MSFACTORY_PRODUCTION_READONLY_PUBLISHABLE_KEY || '').trim(),
    productionReadOnlyApiUrl: String(window.MSFACTORY_PRODUCTION_READONLY_API_URL || '').trim(),
    productionUsernameLoginUrl: String(window.MSFACTORY_PRODUCTION_USERNAME_LOGIN_URL || '').trim(),
  };
})();