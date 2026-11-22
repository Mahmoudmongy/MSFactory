import { supabase, getCurrentContext } from './supabase.js';
import { scopeFactoryStorage } from './account-storage.js';

window.__factoryAuthReady = false;
window.__factoryBootStartedAt = performance.now();
window.__factorySetBootPhase = (message) => {
  const node = document.getElementById('factory-boot-phase');
  if (node) node.textContent = String(message || '');
  window.__factoryBootPhaseText = String(message || '');
};

async function bootstrapFactoryApp() {
  window.__factorySetBootPhase('جارٍ التحقق من حسابك...');
  if (!navigator.onLine) throw new Error('الاتصال بالإنترنت مطلوب للتحقق من الجلسة.');
  const sessionStartedAt = performance.now();
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  window.__factorySessionRestoreMs = Math.round(performance.now() - sessionStartedAt);
  if (sessionError) throw sessionError;
  if (!session) {
    location.replace('auth.html');
    return;
  }
  const contextStartedAt = performance.now();
  const ctx = await getCurrentContext({ fresh: true });
  window.__factoryAuthElapsedMs = Math.round(performance.now() - contextStartedAt);
  const profile = ctx.legacyProfile;
  const user = ctx.user;

  try { scopeFactoryStorage(profile); }
  catch (error) { console.warn('Account storage scoping skipped:', error); }

  window.__factoryAuthProfile = profile;
  window.__factoryAuthUser = user;
  window.__factoryAuthEmail = user.email || '';
  window.__factoryCompany = ctx.company;
  window.__factoryMembership = ctx.membership;
  window.__factoryOfflineMode = false;
  window.__factoryAuthReady = true;

  document.documentElement.style.visibility = 'visible';
  if (typeof window.setFactoryAuthProfile === 'function') window.setFactoryAuthProfile(profile);
  window.__factorySetBootPhase('تم التحقق من الحساب — جارٍ تحميل بيانات الشركة...');
  window.__factoryAuthPromise = Promise.resolve(true);
}

window.__factoryAuthPromise = bootstrapFactoryApp().catch(async (error) => {
  console.error('Authentication bootstrap failed:', error);
  if (String(error?.message || '').includes('غير مرتبط بعضوية')) {
    await supabase.auth.signOut();
    location.replace('auth.html');
    return;
  }
  window.__showFactoryBootError?.('تعذر التحقق من حسابك على Supabase Auth', error?.message || String(error));
  throw error;
});
