import { supabase, getCurrentContext } from './supabase.js';

const $ = (id) => document.getElementById(id);
const status = $('auth-status');
const msg = $('auth-msg');
const loginForm = $('auth-form');
const signupForm = $('auth-signup-form');
const rememberBox = $('auth-remember');
const loginButton = $('auth-login');
const forgotButton = $('auth-forgot');
const signupButton = $('auth-signup-submit');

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
function showLogin() {
  if (loginForm) loginForm.hidden = false;
  if (signupForm) signupForm.hidden = true;
}
function showSignup() {
  if (loginForm) loginForm.hidden = true;
  if (signupForm) signupForm.hidden = false;
  $('signup-full-name')?.focus();
}
$('auth-signup-open')?.addEventListener('click', showSignup);
$('auth-login-open')?.addEventListener('click', showLogin);

async function ensureCompanyMembership() {
  try {
    const ctx = await getCurrentContext({ fresh: true });
    try { localStorage.removeItem('msfactory.pending-company-name'); } catch (_) {}
    return ctx;
  } catch (error) {
    const pendingName = localStorage.getItem('msfactory.pending-company-name') || '';
    if (!pendingName || !String(error.message || '').includes('غير مرتبط بعضوية')) throw error;
    const { error: createError } = await supabase.rpc('create_company', {
      p_name: pendingName, p_country: 'EG', p_base_currency: 'EGP',
    });
    if (createError) throw createError;
    localStorage.removeItem('msfactory.pending-company-name');
    return getCurrentContext({ fresh: true });
  }
}

// A confirmed or previously signed-in user should never remain on the
// account/company creation screen. This also completes first-company setup
// after the email-confirmation redirect when Supabase returns a session.
async function resumeExistingSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data?.session) return;

    if (loginButton) loginButton.disabled = true;
    const signupOpen = $('auth-signup-open');
    if (signupOpen) signupOpen.hidden = true;
    setStatus('تم العثور على جلسة دخول. جارٍ فتح البرنامج...');
    await ensureCompanyMembership();
    location.replace('index.html');
  } catch (error) {
    console.error('Existing Supabase session could not resume:', error);
    const signupOpen = $('auth-signup-open');
    if (signupOpen) signupOpen.hidden = false;
    say(error?.message || 'تعذر استكمال جلسة الحساب. سجّل الدخول مرة أخرى.');
  } finally {
    if (loginButton) loginButton.disabled = false;
  }
}

if (!supabase) {
  setStatus('إعداد تسجيل الدخول غير متاح');
  say('تعذر تهيئة Supabase Auth. راجع إعدادات الاتصال.');
} else {
  setStatus(navigator.onLine ? 'جاهز لتسجيل الدخول' : 'لا يوجد اتصال بالإنترنت');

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

  signupForm?.addEventListener('submit', (event) => { event.preventDefault(); signupButton?.click(); });
  signupButton?.addEventListener('click', async (event) => {
    event.preventDefault();
    const fullName = String($('signup-full-name')?.value || '').trim();
    const companyName = String($('signup-company-name')?.value || '').trim();
    const email = String($('signup-email')?.value || '').trim().toLowerCase();
    const password = String($('signup-password')?.value || '');
    const confirm = String($('signup-confirm')?.value || '');
    if (fullName.length < 2) return say('اكتب الاسم بالكامل.');
    if (companyName.length < 2) return say('اكتب اسم الشركة أو المصنع.');
    if (!email.includes('@')) return say('أدخل بريدًا إلكترونيًا صحيحًا.');
    if (password.length < 10) return say('كلمة المرور يجب ألا تقل عن 10 أحرف.');
    if (password !== confirm) return say('كلمتا المرور غير متطابقتين.');
    if (!navigator.onLine) return say('إنشاء الحساب يحتاج اتصالًا بالإنترنت.');

    signupButton.disabled = true;
    say('جارٍ إنشاء الحساب...', false);
    try {
      localStorage.setItem('msfactory.pending-company-name', companyName);
      const redirectTo = new URL('auth.html', window.location.href).toString();
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullName }, emailRedirectTo: redirectTo },
      });
      if (error) throw error;
      if (data.session) {
        const { error: companyError } = await supabase.rpc('create_company', {
          p_name: companyName, p_country: 'EG', p_base_currency: 'EGP',
        });
        if (companyError) throw companyError;
        localStorage.removeItem('msfactory.pending-company-name');
        await getCurrentContext({ fresh: true });
        say('تم إنشاء الحساب والشركة بنجاح. جارٍ فتح البرنامج...', false);
        location.replace('index.html');
      } else {
        say('تم إنشاء الحساب. افتح رسالة التأكيد التي أرسلناها إلى بريدك الإلكتروني، ثم ارجع إلى صفحة الدخول واستخدم كلمة المرور. سيتم إنشاء الشركة بعد تأكيد البريد.', false);
        showLogin();
        $('auth-email').value = email;
      }
    } catch (error) {
      console.error('Supabase sign-up failed:', error);
      say(error?.message || 'تعذر إنشاء الحساب. راجع إعدادات التسجيل والبريد في Supabase.');
    } finally { signupButton.disabled = false; }
  });

  // Run after Supabase has processed any PKCE confirmation callback in the URL.
  void resumeExistingSession();
}
