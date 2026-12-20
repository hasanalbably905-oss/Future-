<script>
  import { onMount } from 'svelte';
  let authOpen = false;
  let authMode = 'login';
  let signedIn = false;
  let isVip = false;
  let isAdmin = false;
  let email = '';
  let password = '';
  let currentEmail = 'GUEST';
  let balance = 0;
  let message = '';
  let busy = false;
  let mobileMenu = false;
  let googleEnabled = false;
  let emailEnabled = false;
  let resetToken = '';
  let resetPassword = '';
  let resetConfirm = '';

  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  async function refreshAccount() {
    const meResponse = await fetch('/api/me');
    if (!meResponse.ok) return false;
    const me = await meResponse.json();
    currentEmail = me.email;
    isVip = !!me.isVip;
    isAdmin = !!me.isAdmin;
    const walletResponse = await fetch('/api/wallet');
    if (walletResponse.ok) {
      const wallet = await walletResponse.json();
      balance = wallet.balance;
    }
    signedIn = true;
    if (authMode !== 'reset') authOpen = false;
    return true;
  }
  async function loadAuthConfig() {
    try {
      const response = await fetch('/api/auth/config');
      const config = await response.json();
      googleEnabled = !!config.googleEnabled;
      emailEnabled = !!config.emailEnabled;
    } catch {}
  }
  function openAuth(mode = 'login') {
    authMode = mode;
    message = '';
    authOpen = true;
  }
  async function submitForgot(event) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    message = '';
    try {
      const response = await fetch('/api/password/forgot', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { message = data.error || 'Could not send the reset email.'; return; }
      message = data.message || 'If that email is registered, a reset link has been sent.';
    } catch { message = 'Could not connect. Please try again.'; }
    finally { busy = false; }
  }
  async function submitReset(event) {
    event.preventDefault();
    if (busy) return;
    if (resetPassword.length < 8 || resetPassword.length > 128) { message = 'Password must be 8–128 characters.'; return; }
    if (resetPassword !== resetConfirm) { message = 'Passwords do not match.'; return; }
    busy = true;
    message = '';
    try {
      const response = await fetch('/api/password/reset', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: resetPassword })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { message = data.error || 'This reset link is invalid or expired.'; return; }
      authMode = 'login';
      password = '';
      resetToken = '';
      resetPassword = '';
      resetConfirm = '';
      message = 'Password updated. Please sign in.';
    } catch { message = 'Could not connect. Please try again.'; }
    finally { busy = false; }
  }
  async function submitAuth(event) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    message = '';
    try {
      const response = await fetch(authMode === 'login' ? '/api/login' : '/api/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { message = data.error || 'Could not complete the request.'; return; }
      await refreshAccount();
    } catch { message = 'Could not connect. Please try again.'; }
    finally { busy = false; }
  }
  async function logout() {
    await fetch('/api/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
    signedIn = false;
    isVip = false;
    isAdmin = false;
    currentEmail = 'GUEST';
    balance = 0;
    openAuth('login');
  }
  onMount(() => {
    loadAuthConfig();
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset');
    if (token) {
      resetToken = token;
      authMode = 'reset';
      authOpen = true;
      window.history.replaceState({}, '', window.location.pathname);
    }
    refreshAccount().catch(() => {});
    const timer = setTimeout(() => { if (!signedIn) openAuth('login'); }, 2000);
    return () => clearTimeout(timer);
  });
</script>

<svelte:head>
  <title>Future — The Arcade</title>
  <meta name="description" content="Explore the Future arcade." />
</svelte:head>

<div class="app-shell">
  <aside class:mobile-open={mobileMenu} class="sidebar">
    <a class="logo" href="/">FUTURE<span>.</span></a>
    <div class="side-label">DISCOVER</div>
    <a class="side-link active" href="/"><span>⌂</span> Home</a>
    <a class="side-link" href="#games"><span>▦</span> All games</a>
    <a class="side-link" href="#popular"><span>✦</span> Featured</a>
    <a class="side-link" href="#originals"><span>◈</span> Originals</a>
    <div class="side-label space-top">YOUR SPACE</div>
    {#if signedIn}
      <a class="side-link" href="/account"><span>◉</span> Wallet & account</a>
    {:else}
      <a class="side-link" href="#games" onclick={(e) => { e.preventDefault(); openAuth('login'); }}><span>◉</span> Sign in</a>
    {/if}
    <a class="side-link" href="/settings"><span>⚙</span> Settings</a>
    <div class="side-label space-top">COLLECTIONS</div>
    <a class="side-link" href="#games"><span>✧</span> Arcade</a>
    <a class="side-link" href="#games"><span>◎</span> Number games</a>
    <div class="sidebar-bottom">
      <div class="demo-note"><span class="demo-pulse"></span><div><b>FUTURE ARCADE</b><small>Play with free credits</small></div></div>
      <div class="side-foot">FUTURE © 2026<br/>YOUR ARCADE EXPERIENCE</div>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <button class="mobile-menu" aria-label="Open menu" onclick={() => mobileMenu = !mobileMenu}>☰</button>
      <div class="crumb">ARCADE <span>/</span> LOBBY</div>
      <div class="top-right">
        {#if signedIn}
          <div class="wallet-chip"><span class="wallet-icon">＄</span><div><small>ACCOUNT BALANCE</small><b>{money(balance)}</b></div></div>
          {#if isVip}<a class="vip-badge" href="/account">✦ VIP MEMBER</a>{/if}
          <a class="account-chip" href="/account"><span class="avatar">{currentEmail.slice(0,1).toUpperCase()}</span><span class="account-email">{currentEmail}</span></a>
          <button class="outline-btn" onclick={logout}>Log out</button>
        {:else}
          <div class="wallet-chip guest-wallet"><span class="wallet-icon">＄</span><div><small>ACCOUNT BALANCE</small><b>$0.00</b></div></div>
          <button class="primary-btn small-btn" onclick={() => openAuth('login')}>Sign in <span>↗</span></button>
        {/if}
      </div>
    </header>

    <div class="promo-ticker"><span class="ticker-label">FUTURE UPDATES</span><div class="ticker-track"><span>✦ NEW ORIGINALS AVAILABLE</span><span>◆ EXPLORE MINES, PLINKO & SLIDE</span><span>✦ COMPLIMENTARY PLAY CREDITS</span><span>◆ NEW EXPERIENCES COMING SOON</span><span>✦ NEW ORIGINALS AVAILABLE</span></div></div>

    <section class="welcome universe-hero">
      <div class="universe-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="welcome-copy universe-copy">
        <div class="overline"><span class="green-dot"></span> THE NEXT LEVEL OF PLAY</div>
        <h1>YOUR GAME.<br/><em>YOUR FUTURE.</em></h1>
        <p>Step into a new arcade universe. Discover original games, chase new experiences and play your way.</p>
        <a class="primary-btn explore-btn" href="#games">PLAY NOW <span>→</span></a>
        <div class="universe-proof"><span><b>05</b> ORIGINAL GAMES</span><i></i><span><b>01</b> NEW WORLD</span></div>
      </div>
      <div class="welcome-art universe-art" aria-label="Future universe glowing 3D emblem">
        <div class="universe-halo halo-a"></div><div class="universe-halo halo-b"></div><div class="universe-halo halo-c"></div>
        <div class="universe-ring ring-a"></div><div class="universe-ring ring-b"></div>
        <div class="universe-orbit-dot dot-a"></div><div class="universe-orbit-dot dot-b"></div><div class="universe-orbit-dot dot-c"></div>
        <div class="orb-core universe-core"><span>F</span><i></i></div>
        <div class="universe-wordmark">FUTURE <span>✦</span> ARCADE</div>
        <div class="float-card float-top"><span class="float-icon">✦</span><div><b>PLAY YOUR WAY</b><small>Choose your game</small></div></div>
        <div class="float-card float-bottom"><span class="float-icon green-icon">↗</span><div><b>FUTURE ORIGINALS</b><small>Your next game awaits</small></div></div>
        <div class="art-glow"></div>
      </div>
    </section>

    <section class="games-section" id="games">
      <div class="section-top">
        <div><div class="overline">PICK YOUR EXPERIENCE</div><h2>Explore games<span>.</span></h2></div>
        <a class="view-all" href="#games">VIEW ALL <span>↗</span></a>
      </div>
      <div class="advertising-grid" aria-label="Featured game promotions">
        <a class="game-ad" href={signedIn ? '/games/crash' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div><small>FEATURED EXPERIENCE · 01</small><h3>Take off with Crash</h3><p>Follow the multiplier and choose your moment.</p></div><span class="ad-cta">PLAY NOW ↗</span><span class="ad-glow"></span>
        </a>
        <a class="game-ad secondary" href={signedIn ? '/games/keno' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div><small>NUMBER SPOTLIGHT · 02</small><h3>Your numbers. Your turn.</h3><p>Discover the Keno draw experience.</p></div><span class="ad-cta">EXPLORE ↗</span>
        </a>
      </div>
      <div class="section-top originals-heading" id="originals"><div><div class="overline">MADE FOR THE FUTURE</div><h2>Future <span>Originals.</span></h2></div><span class="view-all">EXCLUSIVE GAMES</span></div>
      {#if isVip}
        <section class="vip-lounge"><div><div class="vip-eyebrow">✦ PRIVATE MEMBER AREA</div><h3>Welcome to the VIP lounge.</h3><p>Exclusive member styling, account tools and priority access are enabled for this account.</p></div><a href="/account">OPEN VIP ACCOUNT ↗</a><span class="vip-glow"></span></section>
      {/if}
      <div class="filter-row"><span class="filter active">All games <b>05</b></span><span class="filter">Arcade</span><span class="filter">Numbers</span><span class="filter">Featured</span></div>
      <div class="game-grid" id="popular">
        <a class="game-card crash-card" href={signedIn ? '/games/crash' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image crash-image"><img src="/images/crash.svg" alt="Crash game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><div class="image-fallback crash-fallback"><span class="rocket">↗</span><div class="trail"></div></div><span class="image-tag">FEATURED</span><span class="game-number">01</span></div>
          <div class="game-info"><div><div class="game-category">ARCADE · MULTIPLIER</div><h3>Crash</h3><p>Watch the multiplier rise. Choose your moment.</p></div><span class="play-circle">↗</span></div>
        </a>
        <a class="game-card keno-card" href={signedIn ? '/games/keno' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image keno-image"><img src="/images/keno.svg" alt="Keno game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><div class="image-fallback keno-fallback"><div class="number-art"><i>07</i><i>12</i><i>24</i><i>31</i><i>38</i></div></div><span class="image-tag purple-tag">NUMBER GAME</span><span class="game-number">02</span></div>
          <div class="game-info"><div><div class="game-category">NUMBERS · DRAW</div><h3>Keno</h3><p>Pick your numbers and see what the draw brings.</p></div><span class="play-circle">↗</span></div>
        </a>

        <a class="game-card" href={signedIn ? '/games/mines' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image"><img src="/images/mines.svg" alt="Mines game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><span class="image-tag">STRATEGY</span><span class="game-number">03</span></div>
          <div class="game-info"><div><div class="game-category">ARCADE · GRID</div><h3>Mines</h3><p>Find safe tiles and cash out before a mine.</p></div><span class="play-circle">↗</span></div>
        </a>
        <a class="game-card" href={signedIn ? '/games/plinko' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image"><img src="/images/plinko.svg" alt="Plinko game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><span class="image-tag">BALL DROP</span><span class="game-number">04</span></div>
          <div class="game-info"><div><div class="game-category">ARCADE · MULTIPLIER</div><h3>Plinko</h3><p>Drop the ball and land on a multiplier.</p></div><span class="play-circle">↗</span></div>
        </a>
        <a class="game-card" href={signedIn ? '/games/slide' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image"><img src="/images/slide.svg" alt="Slide game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><span class="image-tag">MULTIPLIER</span><span class="game-number">05</span></div>
          <div class="game-info"><div><div class="game-category">ARCADE · TARGET</div><h3>Slide</h3><p>Choose a target and try to beat the result.</p></div><span class="play-circle">↗</span></div>
        </a>
      </div>
    </section>

    <footer class="footer"><span>FUTURE<span>.</span></span><span>NO CASH VALUE · NO DEPOSITS OR WITHDRAWALS</span><span>BUILT FOR THE NEXT GENERATION</span></footer>
  </main>
</div>

{#if authOpen}
  <div class="auth-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget && signedIn) authOpen = false; }}>
    <dialog open class="auth-card auth-card-modern" aria-modal="true" aria-labelledby="auth-title">
      <section class="auth-visual" aria-label="Future arcade">
        <div class="visual-orbit visual-orbit-a"></div><div class="visual-orbit visual-orbit-b"></div>
        <div class="visual-brand">FUTURE<span>.</span></div>
        <div class="visual-center"><div class="visual-emblem">F<span>.</span></div><div class="visual-kicker">THE ARCADE EXPERIENCE</div><h2>Make your<br/>next move.</h2><p>One account. A whole new world of play.</p></div>
        <div class="visual-bottom"><span class="visual-live"></span><div><b>PLAY YOUR WAY</b><small>Explore games with complimentary credits</small></div></div>
        <div class="visual-decoration">FUTURE / 2026</div>
      </section>
      <section class="auth-content">
      <div class="auth-top"><a class="logo" href="/">FUTURE<span>.</span></a><span class="secure-label"><i></i> SECURE ACCESS</span></div>
      <div class="auth-mark">F<span>.</span></div>
      <div class="overline centered">YOUR NEXT SESSION STARTS HERE</div>
      <h2 id="auth-title">{authMode === 'login' ? 'Welcome back.' : authMode === 'register' ? 'Create your account.' : authMode === 'forgot' ? 'Reset your password.' : 'Choose a new password.'}</h2>
      <p class="auth-desc">{authMode === 'login' ? 'Sign in to pick up where you left off.' : authMode === 'register' ? 'Create an account and enter the Future arcade.' : authMode === 'forgot' ? 'We’ll email you a secure password reset link.' : 'Your new password must be at least 8 characters.'}</p>
      {#if authMode === 'login' || authMode === 'register'}
        {#if googleEnabled}
          <button class="google-auth" type="button" onclick={() => window.location.assign('/api/auth/google')}><span class="google-g">G</span> Continue with Google</button>
          <div class="auth-divider"><span></span> OR CONTINUE WITH EMAIL <span></span></div>
        {/if}
        <div class="auth-tabs">
          <button class:active={authMode === 'login'} onclick={() => { authMode = 'login'; message = ''; }}>LOG IN</button>
          <button class:active={authMode === 'register'} onclick={() => { authMode = 'register'; message = ''; }}>SIGN UP</button>
        </div>
        <form onsubmit={submitAuth}>
          <label for="email">EMAIL ADDRESS</label>
          <input id="email" type="email" bind:value={email} placeholder="you@example.com" autocomplete="username" required/>
          <label for="password">PASSWORD</label>
          <input id="password" type="password" bind:value={password} placeholder="At least 8 characters" minlength="8" maxlength="128" autocomplete={authMode === 'login' ? 'current-password' : 'new-password'} required/>
          {#if authMode === 'login'}<button class="forgot-link" type="button" onclick={() => { authMode = 'forgot'; message = ''; }}>Forgot password?</button>{/if}
          {#if message}<p class="auth-error">{message}</p>{/if}
          <button class="primary-btn auth-submit" disabled={busy}>{busy ? 'PLEASE WAIT…' : authMode === 'login' ? 'LOG IN' : 'CREATE ACCOUNT'} <span>→</span></button>
        </form>
      {:else if authMode === 'forgot'}
        <form onsubmit={submitForgot}>
          <label for="email">EMAIL ADDRESS</label>
          <input id="email" type="email" bind:value={email} placeholder="you@example.com" autocomplete="email" required/>
          {#if message}<p class:auth-success={message.startsWith('If that email')} class="auth-error">{message}</p>{/if}
          <button class="primary-btn auth-submit" disabled={busy || !emailEnabled}>{busy ? 'SENDING…' : 'SEND RESET LINK'} <span>→</span></button>
          {#if !emailEnabled}<p class="auth-hint">Password reset email is not configured yet. The site owner must add the email service settings.</p>{/if}
        </form>
        <div class="auth-switch"><button onclick={() => { authMode = 'login'; message = ''; }}>← Back to log in</button></div>
      {:else}
        <form onsubmit={submitReset}>
          <label for="new-password">NEW PASSWORD</label>
          <input id="new-password" type="password" bind:value={resetPassword} placeholder="At least 8 characters" minlength="8" maxlength="128" autocomplete="new-password" required/>
          <label for="confirm-password">CONFIRM PASSWORD</label>
          <input id="confirm-password" type="password" bind:value={resetConfirm} placeholder="Enter it again" minlength="8" maxlength="128" autocomplete="new-password" required/>
          {#if message}<p class="auth-error">{message}</p>{/if}
          <button class="primary-btn auth-submit" disabled={busy}>{busy ? 'UPDATING…' : 'UPDATE PASSWORD'} <span>→</span></button>
        </form>
      {/if}
      {#if authMode === 'login' || authMode === 'register'}
        <div class="auth-switch">{authMode === 'login' ? 'New to Future?' : 'Already have an account?'} <button onclick={() => { authMode = authMode === 'login' ? 'register' : 'login'; message = ''; }}>{authMode === 'login' ? 'Create account' : 'Log in'}</button></div>
      {/if}
      <div class="auth-disclaimer">NO DEPOSITS OR WITHDRAWALS</div>
      </section>
    </dialog>
  </div>
{/if}
