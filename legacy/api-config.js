/**
 * إعداد اتصال بيئة الاختبار المستقلة.
 * المفتاح عام مخصص للمتصفح فقط، ولا يحتوي على أي صلاحية إدارية.
 */
window.MSFACTORY_SUPABASE_URL = 'https://lwdoxnetioqtgmkloygp.supabase.co';
window.MSFACTORY_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wwet5qSlGw7dVKoRlH0-zQ_y6bwq0J4';

/**
 * Separate authenticated Production read-only API. This publishable key is
 * intentionally public; the endpoint requires a Production user JWT and
 * exposes GET-only, RLS-scoped reads. Never place a secret/service-role key here.
 */
window.MSFACTORY_PRODUCTION_READONLY_URL = 'https://wgdldjvmjrvpzqivauii.supabase.co';
window.MSFACTORY_PRODUCTION_READONLY_PUBLISHABLE_KEY = 'sb_publishable_oZVoq2ST0dE46uMseGPY6g_wsXDb-zG';
window.MSFACTORY_PRODUCTION_READONLY_API_URL = 'https://wgdldjvmjrvpzqivauii.supabase.co/functions/v1/msfactory-readonly-bootstrap';
window.MSFACTORY_PRODUCTION_USERNAME_LOGIN_URL = 'https://wgdldjvmjrvpzqivauii.supabase.co/functions/v1/username-login';
