(() => {
  const userEmail = document.getElementById('user-email');
  const logout = document.getElementById('logout');
  const form = document.getElementById('contact-form');
  const send = document.getElementById('send');
  const msg = document.getElementById('msg');

  function showMessage(text, isError) {
    msg.textContent = text;
    msg.classList.toggle('is-error', Boolean(isError));
  }

  // إذا انتهت الجلسة نرجع إلى شاشة تسجيل الدخول
  fetch('/api/me')
    .then((res) => {
      if (!res.ok) throw new Error('unauthorized');
      return res.json();
    })
    .then((data) => {
      userEmail.textContent = data.email;
    })
    .catch(() => location.replace('/'));

  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } finally {
      location.replace('/');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage('', false);
    send.disabled = true;
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name.value, message: form.message.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        location.replace('/');
        return;
      }
      if (!res.ok) {
        showMessage(data.error || 'تعذر إرسال الرسالة. حاول مرة أخرى', true);
        return;
      }
      form.reset();
      showMessage('وصلتنا رسالتك. سنرد عليك على بريدك المسجّل.', false);
    } catch {
      showMessage('تعذر الاتصال بالخادم. تأكد من اتصالك وحاول مرة أخرى', true);
    } finally {
      send.disabled = false;
    }
  });
})();
