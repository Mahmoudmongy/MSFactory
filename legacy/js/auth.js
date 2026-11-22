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
    if (logoNode && /^data:image\\//i.test(logo)) {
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
function setStatus(text) {
  if (!status) return;
  status.hidden = !text;
  if (text) {
    const title = status.querySelector('.auth-note__title');
    if (title) title.textContent = text; else status.textContent = text;
  }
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
    const username = String($('auth-username')?.value || '').trim().toLowerCase();
    const password = String($('auth-password')?.value || '');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      return say('اكتب اسم مستخدم صحيحًا من 3 إلى 40 حرفًا إنجليزيًا أو رقمًا، ويسمح بالنقطة والشرطة والشرطة السفلية.');
    }
    if (!password) return say('أدخل كلمة المرور.');
    if (!navigator.onLine) return say('تسجيل الدخول يحتاج اتصالًا بالإنترنت.');

    const remember = rememberBox?.checked !== false;
    try {
      localStorage.setItem('factory-remember', remember ? '1' : '0');
      if (remember) localStorage.setItem('factory-login-username', username);
      else localStorage.removeItem('factory-login-username');
      localStorage.removeItem('factory-login-email');
    } catch (_) {}

    say('جاري التحميل...', false);
    loginButton.disabled = true;
    try {
      const { data, error } = await supabase.functions.invoke('username-login', {
        body: { username, password },
      });
      if (error) {
        console.error('Username login request failed:', error);
        throw new Error('تعذر الاتصال بخدمة تسجيل الدخول. حاول مرة أخرى.');
      }
      if (!data?.success || !data?.session?.access_token || !data?.session?.refresh_token) {
        return say(data?.error || 'اسم المستخدم أو كلمة المرور غير صحيحة، أو أن الحساب غير نشط.');
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      if (sessionError) throw sessionError;
      say('تم تسجيل الدخول بنجاح. جارٍ فتح البرنامج...', false);
      location.replace('index.html');
    } catch (error) {
      console.error('Username sign-in failed:', error);
      await supabase.auth.signOut();
      say(error?.message || 'تعذر إكمال تسجيل الدخول. تأكد من اسم المستخدم وكلمة المرور.');
    } finally {
      loginButton.disabled = false;
    }
  });

  forgotButton?.addEventListener('click', () => {
    say('لإعادة تعيين كلمة المرور، يلزم أن يقوم مسؤول النظام بتعيين كلمة مرور جديدة للحساب.');
  });

  void resumeExistingSession();
}
