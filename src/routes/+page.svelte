<script>
  import { onMount } from 'svelte';
  let authOpen = false;
  let authMode = 'login';
  let signedIn = false;
  let email = '';
  let password = '';
  let currentEmail = 'GUEST';
  let balance = 1000;
  let message = '';
  let busy = false;
  let mobileMenu = false;

  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  async function refreshAccount() {
    const meResponse = await fetch('/api/me');
    if (!meResponse.ok) return false;
    const me = await meResponse.json();
    currentEmail = me.email;
    const walletResponse = await fetch('/api/wallet');
    if (walletResponse.ok) {
      const wallet = await walletResponse.json();
      balance = wallet.balance;
    }
    signedIn = true;
    authOpen = false;
    return true;
  }
  function openAuth(mode = 'login') {
    authMode = mode;
    message = '';
    authOpen = true;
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
    currentEmail = 'GUEST';
    balance = 1000;
    openAuth('login');
  }
  onMount(() => {
    refreshAccount().catch(() => {});
    const timer = setTimeout(() => { if (!signedIn) openAuth('login'); }, 2000);
    return () => clearTimeout(timer);
  });
</script>

<svelte:head>
  <title>Future — The Arcade</title>
  <meta name="description" content="Explore the Future demo arcade." />
</svelte:head>

<div class="app-shell">
  <aside class:mobile-open={mobileMenu} class="sidebar">
    <a class="logo" href="/">FUTURE<span>.</span></a>
    <div class="side-label">MENU</div>
    <a class="side-link active" href="/"><span>⌂</span> Home</a>
    <a class="side-link" href="#games"><span>▦</span> All games</a>
    <a class="side-link" href="#popular"><span>✦</span> Popular</a>
    <div class="side-label space-top">CATEGORIES</div>
    <a class="side-link" href="#games"><span>🚀</span> Arcade</a>
    <a class="side-link" href="#games"><span>🎯</span> Number games</a>
    <div class="sidebar-bottom">
      <div class="demo-note"><span class="demo-pulse"></span><div><b>DEMO ARCADE</b><small>Play with free credits</small></div></div>
      <div class="side-foot">FUTURE © 2026<br/>DEMO MODE ONLY</div>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <button class="mobile-menu" aria-label="Open menu" onclick={() => mobileMenu = !mobileMenu}>☰</button>
      <div class="crumb">ARCADE <span>/</span> LOBBY</div>
      <div class="top-right">
        {#if signedIn}
          <div class="wallet-chip"><span class="wallet-icon">＄</span><div><small>DEMO BALANCE</small><b>{money(balance)}</b></div></div>
          <div class="account-chip"><span class="avatar">{currentEmail.slice(0,1).toUpperCase()}</span><span class="account-email">{currentEmail}</span></div>
          <button class="outline-btn" onclick={logout}>Log out</button>
        {:else}
          <div class="wallet-chip guest-wallet"><span class="wallet-icon">＄</span><div><small>DEMO BALANCE</small><b>$1,000.00</b></div></div>
          <button class="primary-btn small-btn" onclick={() => openAuth('login')}>Sign in <span>↗</span></button>
        {/if}
      </div>
    </header>

    <section class="welcome">
      <div class="welcome-copy">
        <div class="overline"><span class="green-dot"></span> THE NEXT LEVEL OF PLAY</div>
        <h1>Enter the world<br/><em>of Future.</em></h1>
        <p>A fresh arcade experience. Discover your next favourite game and play with free demo credits.</p>
        <a class="primary-btn explore-btn" href="#games">Explore games <span>→</span></a>
      </div>
      <div class="welcome-art" aria-label="Decorative arcade artwork">
        <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div>
        <div class="orb-core"><span>F</span></div>
        <div class="float-card float-top"><span class="float-icon">✦</span><div><b>PLAY YOUR WAY</b><small>Choose your game</small></div></div>
        <div class="float-card float-bottom"><span class="float-icon green-icon">↗</span><div><b>FUTURE ARCADE</b><small>Always in demo mode</small></div></div>
        <div class="art-glow"></div>
      </div>
      <div class="hero-index">01 <span>—</span> 03</div>
    </section>

    <section class="games-section" id="games">
      <div class="section-top">
        <div><div class="overline">PICK YOUR EXPERIENCE</div><h2>Explore games<span>.</span></h2></div>
        <a class="view-all" href="#games">VIEW ALL <span>↗</span></a>
      </div>
      <div class="filter-row"><span class="filter active">All games <b>02</b></span><span class="filter">Arcade</span><span class="filter">Numbers</span><span class="filter">Featured</span></div>
      <div class="game-grid" id="popular">
        <a class="game-card crash-card" href={signedIn ? '/games/crash' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image crash-image"><img src="/images/crash.png" alt="Crash game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><div class="image-fallback crash-fallback"><span class="rocket">↗</span><div class="trail"></div></div><span class="image-tag">FEATURED</span><span class="game-number">01</span></div>
          <div class="game-info"><div><div class="game-category">ARCADE · MULTIPLIER</div><h3>Crash</h3><p>Watch the multiplier rise. Choose your moment.</p></div><span class="play-circle">↗</span></div>
        </a>
        <a class="game-card keno-card" href={signedIn ? '/games/keno' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
          <div class="game-image keno-image"><img src="/images/keno.png" alt="Keno game artwork" onerror={(e) => e.currentTarget.style.display='none'}/><div class="image-fallback keno-fallback"><div class="number-art"><i>07</i><i>12</i><i>24</i><i>31</i><i>38</i></div></div><span class="image-tag purple-tag">NUMBER GAME</span><span class="game-number">02</span></div>
          <div class="game-info"><div><div class="game-category">NUMBERS · DRAW</div><h3>Keno</h3><p>Pick your numbers and see what the draw brings.</p></div><span class="play-circle">↗</span></div>
        </a>
      </div>
    </section>

    <footer class="footer"><span>FUTURE<span>.</span></span><span>DEMO CREDITS ONLY · NO CASH VALUE</span><span>BUILT FOR THE NEXT GENERATION</span></footer>
  </main>
</div>

{#if authOpen}
  <div class="auth-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget && signedIn) authOpen = false; }}>
    <section class="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div class="auth-top"><a class="logo" href="/">FUTURE<span>.</span></a><span class="secure-label">● SECURE ACCESS</span></div>
      <div class="auth-mark">F<span>.</span></div>
      <div class="overline centered">WELCOME TO THE ARCADE</div>
      <h2 id="auth-title">{authMode === 'login' ? 'Welcome back.' : 'Create your account.'}</h2>
      <p class="auth-desc">{authMode === 'login' ? 'Sign in to continue your Future experience.' : 'Join Future and explore the arcade.'}</p>
      <form onsubmit={submitAuth}>
        <label for="email">EMAIL ADDRESS</label>
        <input id="email" type="email" bind:value={email} placeholder="you@example.com" autocomplete="username" required/>
        <label for="password">PASSWORD</label>
        <input id="password" type="password" bind:value={password} placeholder="At least 8 characters" minlength="8" maxlength="128" autocomplete={authMode === 'login' ? 'current-password' : 'new-password'} required/>
        {#if message}<p class="auth-error">{message}</p>{/if}
        <button class="primary-btn auth-submit" disabled={busy}>{busy ? 'PLEASE WAIT…' : authMode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'} <span>→</span></button>
      </form>
      <div class="auth-switch">{authMode === 'login' ? 'New to Future?' : 'Already have an account?'} <button onclick={() => { authMode = authMode === 'login' ? 'register' : 'login'; message = ''; }}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></div>
      <div class="auth-disclaimer">DEMO CREDITS ONLY · NO DEPOSITS OR WITHDRAWALS</div>
    </section>
  </div>
{/if}
