import { supabase, getCurrentContext } from './supabase.js?v=29';

const $ = (id) => document.getElementById(id);
const message = $('cp-message');
const form = $('cp-form');
const submit = $('cp-submit');

function say(text, isError = true) {
  message.textContent = text;
  message.style.color = isError ? '#b91c1c' : '#047857';
  message.style.display = 'block';
}

async function boot() {
  if (!navigator.onLine) {
    say('تغيير كلمة المرور يحتاج اتصالًا بالإنترنت. اتصل بالإنترنت ثم أعد فتح الصفحة.');
    return;
  }
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session?.user) {
    location.replace('auth.html');
    return;
  }
  const ctx = await getCurrentContext({ fresh: true });
  $('cp-user').textContent = 'الحساب: ' + (ctx.profile.full_name || ctx.profile.username || 'المستخدم');
  form.hidden = false;
  say('أدخل كلمة المرور الجديدة ثم احفظها.', false);
}

supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    say('اختر كلمة مرور جديدة لحسابك.', false);
    if (form) form.hidden = false;
  }
});

submit?.addEventListener('click', async () => {
  const password = $('cp-password').value;
  const confirm = $('cp-confirm').value;
  if (password.length < 10) return say('كلمة المرور الجديدة يجب ألا تقل عن 10 أحرف.');
  if (password.length > 128) return say('كلمة المرور طويلة أكثر من اللازم.');
  if (password !== confirm) return say('كلمتا المرور غير متطابقتين.');
  submit.disabled = true;
  say('جارٍ تحديث كلمة المرور في Supabase Auth...', false);
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    say('تم تحديث كلمة المرور بنجاح. جارٍ فتح البرنامج...', false);
    setTimeout(() => location.replace('index.html'), 700);
  } catch (error) {
    console.error('Password update failed:', error);
    say(error?.message || 'تعذر تحديث كلمة المرور. تأكد من أنك سجلت الدخول إلى حسابك أولاً.');
  } finally {
    submit.disabled = false;
  }
});

$('cp-logout')?.addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.replace('auth.html');
});

boot().catch((error) => {
  console.error('Password page bootstrap failed:', error);
  say(error?.message || 'تعذر التحقق من الجلسة. افتح رابط الاستعادة من البريد مرة أخرى.');
});
