(() => {
  const form = document.getElementById('auth-form');
  const title = document.getElementById('title');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle');
  const toggleText = document.getElementById('toggle-text');
  const password = document.getElementById('password');
  const msg = document.getElementById('msg');
  let mode = 'login';

  function setMode(next) {
    mode = next;
    const isLogin = next === 'login';
    title.textContent = isLogin ? 'تسجيل الدخول' : 'إنشاء حساب';
    submit.textContent = isLogin ? 'دخول' : 'إنشاء الحساب';
    toggleText.textContent = isLogin ? 'ليس لديك حساب؟' : 'لديك حساب؟';
    toggle.textContent = isLogin ? 'أنشئ حساباً' : 'سجّل الدخول';
    password.autocomplete = isLogin ? 'current-password' : 'new-password';
    msg.textContent = '';
  }

  toggle.addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    msg.textContent = '';
    submit.disabled = true;
    try {
      const res = await fetch(mode === 'login' ? '/api/login' : '/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.value, password: password.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        location.replace('/');
        return;
      }
      msg.textContent = data.error || 'حدث خطأ. حاول مرة أخرى';
    } catch {
      msg.textContent = 'تعذر الاتصال بالخادم. تأكد من اتصالك وحاول مرة أخرى';
    } finally {
      submit.disabled = false;
    }
  });
})();
