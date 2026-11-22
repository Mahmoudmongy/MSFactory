import { supabase, getCurrentContext } from './supabase.js';

const $ = (id) => document.getElementById(id);
const status = $('auth-status');
const msg = $('auth-msg');
const loginForm = $('auth-form');
const rememberBox = $('auth-remember');
const loginButton = $('auth-login');
const forgotButton = $('auth-forgot');

function applyFactoryBranding() {
  const nameNode = $('auth-brand-name');
  const logoNode = $('auth-brand-logo');
  if (nameNode) nameNode.textContent = 'مدير الشركة';
  document.title = 'مدير الشركة - تسجيل الدخول';
  if (logoNode) { logoNode.src = './assets/icon.svg'; logoNode.hidden = false; }
  try {
    const brand = JSON.parse(localStorage.getItem('factory-branding') || '{}');
    const name = typeof brand.name === 'string' ? brand.name.trim().slice(0, 120) : '';
    if (name && nameNode) { nameNode.textContent = name; document.title = name + ' - تسجيل الدخول'; }
    const logo = typeof brand.logo === 'string' ? brand.logo : '';
    if (logoNode && /^data:image\//i.test(logo)) {
      logoNode.src = logo; logoNode.hidden = false;
      logoNode.onerror = () => { logoNode.src = './assets/icon.svg'; };
    }
  } catch (_) {}
}
applyFactoryBranding();
window.addEventListener('storage', (event) => { if (event.key === 'factory-branding') applyFactoryBranding(); });

if (rememberBox) rememberBox.checked = localStorage.getItem('factory-remember') !== '0';
try { $('auth-email').value = localStorage.getItem('factory-login-email') || ''; } catch (_) {}

function say(text, isError = true) {
  if (!msg) return;
  const title = msg.querySelector('.auth-note__title');
  const hint = msg.querySelector('.auth-note__hint');
  msg.className = 'auth-note' + (isError ? (navigator.onLine ? ' is-error' : ' is-warn') : '');
  msg.hidden = false;
  if (title) title.textContent = text; else msg.textContent = text;
  if (hint) {
    hint.textContent = navigator.onLine ? '' : 'لا يوجد اتصال بالإنترنت. أعد الاتصال ثم حاول مرة أخرى.';
    hint.hidden = !hint.textContent;
  }
}
function setStatus(text) {
  if (!status) return;
  status.hidden = !text;
  if (text) {
    const title = status.querySelector('.auth-note__title');
    if (title) title.textContent = text; else status.textContent = text;
  }
}
async function ensureCompanyMembership() {
  // Login is restricted to users who already belong to a company.
  // Company creation is intentionally not available from the login screen.
  return getCurrentContext({ fresh: true });
}

// Resume a valid existing session after Supabase processes any auth callback.
async function resumeExistingSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data?.session) return;

    if (loginButton) loginButton.disabled = true;
""    setStatus('تم العثور على جلسة دخول. جارٍ فتح البرنامج...');
    await ensureCompanyMembership();
    location.replace('index.html');
  } catch (error) {
    console.error('Existing Supabase session could not resume:', error);
""    say(error?.message || 'تعذر استكمال جلسة الحساب. سجّل الدخول مرة أخرى.');
  } finally {
    if (loginButton) loginButton.disabled = false;
  }
}

if (!supabase) {
  setStatus('إعداد تسجيل الدخول غير متاح');
  say('تعذر تهيئة Supabase Auth. راجع إعدادات الاتصال.');
} else {
  loginForm?.addEventListener('submit', (event) => { event.preventDefault(); loginButton?.click(); });
  loginButton?.addEventListener('click', async (event) => {
    event.preventDefault();
    const email = String($('auth-email')?.value || '').trim().toLowerCase();
    const password = String($('auth-password')?.value || '');
    if (!email || !email.includes('@')) return say('أدخل البريد الإلكتروني المسجل في الحساب.');
    if (!password) return say('أدخل كلمة المرور.');
    if (!navigator.onLine) return say('تسجيل الدخول يحتاج اتصالًا بالإنترنت.');

    const remember = rememberBox?.checked !== false;
    try {
      localStorage.setItem('factory-remember', remember ? '1' : '0');
      if (remember) localStorage.setItem('factory-login-email', email);
      else localStorage.removeItem('factory-login-email');
    } catch (_) {}

    say('جارٍ التحقق من الحساب...', false);
    loginButton.disabled = true;
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (String(error.message || '').toLowerCase().includes('email not confirmed')) {
          return say('البريد الإلكتروني غير مؤكد. افتح رسالة التأكيد أولاً.');
        }
        return say('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      }
      await ensureCompanyMembership();
      say('تم تسجيل الدخول بنجاح. جارٍ فتح البرنامج...', false);
      location.replace('index.html');
    } catch (error) {
      console.error('Supabase sign-in failed:', error);
      await supabase.auth.signOut();
      say(error?.message || 'تعذر إكمال تسجيل الدخول. تأكد من تفعيل عضويتك في الشركة.');
    } finally {
      loginButton.disabled = false;
    }
  });

  forgotButton?.addEventListener('click', async () => {
    const email = String($('auth-email')?.value || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return say('اكتب البريد الإلكتروني أولاً، ثم اضغط نسيت كلمة المرور.');
    if (!navigator.onLine) return say('استعادة كلمة المرور تحتاج اتصالًا بالإنترنت.');
    forgotButton.disabled = true;
    say('جارٍ إرسال رابط استعادة كلمة المرور...', false);
    try {
      const redirectTo = new URL('change-password.html', window.location.href).toString();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      say('إذا كان البريد مسجلاً، ستصلك رسالة تحتوي على رابط آمن لتعيين كلمة مرور جديدة. افحص البريد الوارد والرسائل غير المرغوب فيها.', false);
    } catch (error) {
      console.error('Password recovery request failed:', error);
      say(error?.message || 'تعذر إرسال رابط الاستعادة. راجع إعدادات البريد وروابط إعادة التوجيه في Supabase.');
    } finally { forgotButton.disabled = false; }
  });

  // Run after Supabase has processed any PKCE confirmation callback in the URL.
  void resumeExistingSession();
}
