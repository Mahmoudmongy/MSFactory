import { supabase } from './supabase.js';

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
try { $('auth-username').value = localStorage.getItem('factory-login-username') || ''; } catch (_) {}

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
function setStatus(text, isError = false) {
  if (!status) return;
  status.className = 'auth-note' + (isError ? ' is-error' : '');
  status.hidden = !text;
  if (text) {
    const title = status.querySelector('.auth-note__title');
    if (title) title.textContent = text; else status.textContent = text;
  }
}
function currentUsername() {
  return String($('auth-username')?.value || '').trim().toLowerCase();
}
function validUsername(username) {
  return /^[a-z0-9._-]{3,40}$/.test(username);
}

async function resumeExistingSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data?.session) return;
    if (loginButton) loginButton.disabled = true;
    setStatus('تم العثور على جلسة دخول. جارٍ فتح البرنامج...');
    location.replace('index.html');
  } catch (error) {
    console.error('Existing Supabase session could not resume:', error);
    say(error?.message || 'تعذر استكمال جلسة الحساب. سجّل الدخول مرة أخرى.');
  }
}

async function handleLogin(event) {
  event.preventDefault();
  if (loginButton?.disabled) return;
  const username = currentUsername();
  const password = String($('auth-password')?.value || '');
  if (!validUsername(username)) {
    say('اكتب اسم مستخدم صحيحًا (3 إلى 40 حرفًا).');
    $('auth-username')?.focus();
    return;
  }
  if (!password) {
    say('أدخل كلمة المرور.');
    $('auth-password')?.focus();
    return;
  }
  if (!navigator.onLine) return say('تسجيل الدخول يحتاج اتصالًا بالإنترنت.');

  const remember = rememberBox?.checked !== false;
  try {
    localStorage.setItem('factory-remember', remember ? '1' : '0');
    if (remember) localStorage.setItem('factory-login-username', username);
    else localStorage.removeItem('factory-login-username');
    localStorage.removeItem('factory-login-email');
  } catch (_) {}

  const startedAt = performance.now();
  say('جارٍ التحقق من الحساب...', false);
  setStatus('');
  if (loginButton) loginButton.disabled = true;
  try {
    const requestStartedAt = performance.now();
    const preferredCompanyId = localStorage.getItem('msfactory.active-company') || '';
    const { data, error } = await supabase.functions.invoke('username-login-preview', {
      body: { username, password, preferredCompanyId },
    });
    const functionMs = Math.round(performance.now() - requestStartedAt);
    if (error || data?.success !== true || !data?.session?.access_token || !data?.session?.refresh_token) {
      throw new Error(data?.error || error?.message || 'تعذر تسجيل الدخول. راجع اسم المستخدم وكلمة المرور.');
    }

    const sessionStartedAt = performance.now();
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
    if (sessionError) throw sessionError;

    // This context is returned only after the password is verified. It avoids
    // repeating profile/membership/permission queries on the immediate redirect.
    if (data.context?.profile?.auth_user_id && data.context?.membership?.id && data.context?.company?.id) {
      try {
        localStorage.setItem('msfactory.active-company', String(data.context.company.id));
        sessionStorage.setItem('msfactory.preview-auth-context', JSON.stringify({
          userId: data.context.profile.auth_user_id,
          companyId: data.context.company.id,
          savedAt: Date.now(),
          context: data.context,
        }));
      } catch (cacheError) {
        console.warn('Could not cache initial account context:', cacheError);
      }
    }
    const sessionMs = Math.round(performance.now() - sessionStartedAt);
    console.info('[MSFactory auth] sign-in timing', {
      edgeFunctionMs: functionMs,
      setSessionMs: sessionMs,
      totalMs: Math.round(performance.now() - startedAt),
      initialContextCached: Boolean(data.context?.membership?.id),
    });
    setStatus('تم تسجيل الدخول بنجاح. جارٍ فتح البرنامج...');
    location.replace('index.html');
  } catch (error) {
    console.error('Username sign-in failed:', error);
    say(error?.message || 'تعذر إكمال تسجيل الدخول. تأكد من تفعيل عضويتك في الشركة.');
  } finally {
    if (loginButton) loginButton.disabled = false;
  }
}

async function handleForgotPassword() {
  if (forgotButton?.disabled) return;
  const username = currentUsername();
  if (!validUsername(username)) {
    say('اكتب اسم المستخدم أولاً في خانة اسم المستخدم لاستعادة كلمة المرور.');
    $('auth-username')?.focus();
    return;
  }
  if (!navigator.onLine) return say('استعادة كلمة المرور تحتاج اتصالًا بالإنترنت.');

  if (forgotButton) forgotButton.disabled = true;
  setStatus('جارٍ إرسال رابط استعادة كلمة المرور...');
  if (msg) msg.hidden = true;
  try {
    const { data, error } = await supabase.functions.invoke('request-password-reset', {
      body: { username },
    });
    if (error || data?.success !== true) {
      throw new Error(data?.error || error?.message || 'تعذر إرسال طلب الاستعادة. حاول مرة أخرى لاحقًا.');
    }
    setStatus(data.message || 'إذا كان الحساب مرتبطًا ببريد إلكتروني صالح، فستصلك رسالة تحتوي على رابط الاستعادة.');
  } catch (error) {
    console.error('Password recovery request failed:', error);
    setStatus(error?.message || 'تعذر إرسال رابط الاستعادة. حاول مرة أخرى لاحقًا.', true);
  } finally {
    if (forgotButton) forgotButton.disabled = false;
  }
}

if (!supabase) {
  setStatus('إعداد تسجيل الدخول غير متاح', true);
  say('تعذر تهيئة Supabase Auth. راجع إعدادات الاتصال.');
} else {
  loginForm?.addEventListener('submit', handleLogin);
  forgotButton?.addEventListener('click', handleForgotPassword);
  void resumeExistingSession();
}
