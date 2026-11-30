/**
 * إعداد اتصال بيئة الإنتاج.
 * المفتاح عام مخصص للمتصفح فقط، ولا يحتوي على أي صلاحية إدارية.
 *
 * يُنسخ هذا الملف فوق api-config.js أثناء البناء عندما يكون
 * MSFACTORY_ENV=production، فلا يُبنى الإنتاج بإعدادات الاختبار أبدًا.
 */
window.MSFACTORY_SUPABASE_URL = 'https://wgdldjvmjrvpzqivauii.supabase.co';
window.MSFACTORY_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_oZVoq2ST0dE46uMseGPY6g_wsXDb-zG';
