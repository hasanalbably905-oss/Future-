(() => {
  const $ = (id) => document.getElementById(id);
  const overlay = $('auth-overlay');
  const form = $('auth-form');
  const title = $('auth-title');
  const subtitle = $('auth-subtitle');
  const submit = $('auth-submit');
  const toggle = $('toggle-auth');
  const switchCopy = $('switch-copy');
  const password = $('password');
  const message = $('auth-message');
  const logout = $('logout');
  let mode = 'login';
  let signedIn = false;

  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function showAuth() {
    overlay.classList.add('visible');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    setTimeout(() => $('email').focus(), 80);
  }
  function hideAuth() {
    overlay.classList.remove('visible');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }
  function setMode(next) {
    mode = next;
    const login = mode === 'login';
    title.textContent = login ? 'Welcome back' : 'Create your account';
    subtitle.textContent = login ? 'Sign in to continue to Future.' : 'Join Future and start exploring.';
    submit.textContent = login ? 'Sign in' : 'Create account';
    switchCopy.textContent = login ? 'New to Future?' : 'Already have an account?';
    toggle.textContent = login ? 'Create an account' : 'Sign in';
    password.autocomplete = login ? 'current-password' : 'new-password';
    message.textContent = '';
  }
  async function refreshAccount() {
    const meResponse = await fetch('/api/me');
    if (!meResponse.ok) return false;
    const me = await meResponse.json();
    $('user-email').textContent = me.email;
    $('logout').hidden = false;
    $('open-auth').hidden = true;
    const walletResponse = await fetch('/api/wallet');
    if (walletResponse.ok) {
      const wallet = await walletResponse.json();
      $('balance').textContent = money(wallet.balance);
      $('balance-pill').hidden = false;
    }
    signedIn = true;
    hideAuth();
    return true;
  }

  toggle.addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
  $('open-auth').addEventListener('click', () => { setMode('login'); showAuth(); });
  $('close-auth').addEventListener('click', () => {
    if (!signedIn) { message.textContent = 'Sign in or create an account to play.'; return; }
    hideAuth();
  });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay && signedIn) hideAuth();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    submit.disabled = true;
    try {
      const response = await fetch(mode === 'login' ? '/api/login' : '/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('email').value, password: password.value })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        message.textContent = data.error || 'Something went wrong. Please try again.';
        return;
      }
      await refreshAccount();
    } catch {
      message.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      submit.disabled = false;
    }
  });
  logout.addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } finally {
      signedIn = false;
      $('user-email').textContent = 'GUEST';
      $('balance').textContent = '$1,000.00';
      $('balance-pill').hidden = true;
      logout.hidden = true;
      $('open-auth').hidden = false;
      setMode('login');
      showAuth();
    }
  });

  $('balance-pill').hidden = true;
  refreshAccount().then((ok) => {
    if (!ok) setTimeout(() => { if (!signedIn) { setMode('login'); showAuth(); } }, 2000);
  }).catch(() => setTimeout(() => { if (!signedIn) showAuth(); }, 2000));
})();