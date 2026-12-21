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
  let gameSearch = '';
  let gameCategory = 'All';
  const gameMatches = (name, category) => { const queryMatch = !gameSearch || name.toLowerCase().includes(gameSearch.toLowerCase()); const categoryMatch = gameCategory === 'All' || gameCategory === 'Originals' || (gameCategory === 'Popular' && ['Crash', 'Keno'].includes(name)) || category === gameCategory; return queryMatch && categoryMatch; };
  let googleEnabled = false;
  let emailEnabled = false;
  let resetToken = '';
  let resetPassword = '';
  let resetConfirm = '';

  const gameCards = [
    { name: 'Crash', category: 'Popular', description: 'Ride the multiplier. Cash out in time.', href: '/games/crash', art: 'crash', tag: 'TRENDING', icon: '↗' },
    { name: 'Mines', category: 'Originals', description: 'Find the safe tiles and avoid the mines.', href: '/games/mines', art: 'mines', tag: 'ORIGINAL', icon: '✳' },
    { name: 'Keno', category: 'Numbers', description: 'Pick your numbers and watch the draw.', href: '/games/keno', art: 'keno', tag: 'POPULAR', icon: '▦' },
    { name: 'Plinko', category: 'Originals', description: 'Drop the ball through the multiplier board.', href: '/games/plinko', art: 'plinko', tag: 'ORIGINAL', icon: '⠿' },
    { name: 'Slide', category: 'Arcade', description: 'Set a target and see where the slide lands.', href: '/games/slide', art: 'slide', tag: 'INSTANT', icon: '⌁' }
  ];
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
  <title>Future — Play your next move</title>
  <meta name="description" content="Future is a modern demo arcade. Play with complimentary credits." />
  <meta name="theme-color" content="#101116" />
</svelte:head>

<div class="future-app">
  <aside class:mobile-open={mobileMenu} class="future-sidebar">
    <a class="future-logo" href="/"><span class="logo-mark">F</span><span>FUTURE<small>ARCADE</small></span></a>
    <div class="side-caption">MENU</div>
    <a class="nav-item active" href="/"><span class="nav-icon">⌂</span><span>Lobby</span><i>⌂</i></a>
    <a class="nav-item" href="#games"><span class="nav-icon">▦</span><span>All games</span></a>
    <a class="nav-item" href="#popular"><span class="nav-icon">↗</span><span>Popular</span></a>
    <a class="nav-item" href="#originals"><span class="nav-icon">✦</span><span>Originals</span></a>
    <div class="side-caption account-caption">YOUR ACCOUNT</div>
    {#if signedIn}
      <a class="nav-item" href="/wallet"><span class="nav-icon">▣</span><span>Wallet</span></a>
      <a class="nav-item" href="/wallet?tab=transactions"><span class="nav-icon">⇄</span><span>Transactions</span></a>
      <a class="nav-item" href="/account"><span class="nav-icon">◉</span><span>Profile</span></a>
    {:else}
      <button class="nav-item nav-button" onclick={() => openAuth('login')}><span class="nav-icon">◉</span><span>Sign in</span></button>
    {/if}
    <div class="side-caption account-caption">PREFERENCES</div>
    <a class="nav-item" href="/settings"><span class="nav-icon">⚙</span><span>Settings</span></a>
    {#if isAdmin}<a class="nav-item admin-link" href="/admin"><span class="nav-icon">♜</span><span>Admin center</span></a>{/if}
    <div class="sidebar-spacer"></div>
    <div class="sidebar-promo"><div class="promo-orb">✦</div><b>YOUR NEXT SESSION</b><p>Discover original games and play with complimentary credits.</p><a href="#games">Explore games <span>↗</span></a></div>
    <div class="sidebar-foot"><span class="live-dot"></span> FUTURE ARCADE <small>DEMO MODE</small></div>
  </aside>

  <main class="future-main">
    <header class="future-header">
      <button class="mobile-menu-btn" aria-label="Open menu" onclick={() => mobileMenu = !mobileMenu}>☰</button>
      <div class="header-breadcrumb"><span>FUTURE</span><i>/</i> LOBBY</div>
      <label class="header-search"><span>⌕</span><input bind:value={gameSearch} placeholder="Search games..." aria-label="Search games"/><kbd>⌘ K</kbd></label>
      <div class="header-actions">
        {#if signedIn}
          <a class="header-balance" href="/wallet"><span class="balance-icon">$</span><span><small>DEMO BALANCE</small><b>{money(balance)}</b></span><i>⌄</i></a>
          <a class="header-avatar" href="/account" title={currentEmail}>{currentEmail.slice(0,1).toUpperCase()}</a>
          <button class="header-logout" onclick={logout}>Log out</button>
        {:else}
          <button class="header-login" onclick={() => openAuth('login')}>Log in</button>
          <button class="header-signup" onclick={() => openAuth('register')}>Create account <span>↗</span></button>
        {/if}
      </div>
    </header>

    <div class="page-content">
      <section class="hero-panel">
        <div class="hero-copy">
          <div class="hero-eyebrow"><span class="live-dot"></span> THE FUTURE STARTS HERE</div>
          <h1>Make your<br/><em>next move.</em></h1>
          <p>Discover original games, explore new experiences and play your way in the Future arcade.</p>
          <div class="hero-actions"><a class="hero-primary" href="#games">Explore games <span>↗</span></a><span class="hero-note">FREE DEMO CREDITS · NO CASH VALUE</span></div>
        </div>
        <div class="hero-visual" aria-hidden="true">
          <div class="hero-ring ring-one"></div><div class="hero-ring ring-two"></div><div class="hero-ring ring-three"></div>
          <div class="hero-core"><span>F</span></div><div class="hero-chip chip-one">✦</div><div class="hero-chip chip-two">↗</div>
          <div class="hero-float float-a"><small>FUTURE ORIGINALS</small><b>PLAY DIFFERENT.</b></div>
          <div class="hero-float float-b"><i></i> ARCADE ONLINE</div>
        </div>
        <div class="hero-bottom"><span>01 <i>/</i> 05</span><span>BUILT FOR THE NEXT GENERATION</span></div>
      </section>

      <section class="quick-strip">
        <a href="#popular"><span class="quick-icon">↗</span><span><b>Popular games</b><small>See what's trending</small></span><i>→</i></a>
        <a href="#originals"><span class="quick-icon">✦</span><span><b>Future Originals</b><small>Only on Future</small></span><i>→</i></a>
        <a href="/wallet"><span class="quick-icon">▣</span><span><b>Your wallet</b><small>Manage demo credits</small></span><i>→</i></a>
      </section>

      <section class="featured-section" id="popular">
        <div class="section-heading"><div><small>HANDPICKED FOR YOU</small><h2>Featured <em>games</em></h2></div><a href="#games">VIEW ALL <span>↗</span></a></div>
        <div class="featured-grid">
          <a class="feature-card feature-crash" href={signedIn ? '/games/crash' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
            <div class="feature-art crash-art"><div class="crash-sun"></div><div class="crash-trajectory"></div><div class="crash-plane">✈</div><span class="art-label">01 / MULTIPLIER</span></div>
            <div class="feature-info"><div><small>FUTURE ORIGINAL</small><h3>Crash</h3><p>How far will you fly?</p></div><span class="feature-play">↗</span></div>
          </a>
          <a class="feature-card feature-mines" href={signedIn ? '/games/mines' : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
            <div class="feature-art mines-art"><div class="mine-grid-art">{#each Array.from({length:25}) as _,i}<span class:mine-lit={[2,6,8,12,16,18,22].includes(i)}>{[2,6,8,12,16,18,22].includes(i) ? '✦' : ''}</span>{/each}</div><span class="art-label">02 / STRATEGY</span></div>
            <div class="feature-info"><div><small>FUTURE ORIGINAL</small><h3>Mines</h3><p>Trust your instincts.</p></div><span class="feature-play">↗</span></div>
          </a>
        </div>
      </section>

      <section class="games-section" id="games">
        <div class="section-heading"><div><small>FIND YOUR GAME</small><h2>Explore the <em>arcade</em></h2></div><span class="game-count">05 GAMES AVAILABLE</span></div>
        <div class="game-filters">
          {#each ['All','Popular','Originals','Numbers','Arcade'] as category}
            <button class:active={gameCategory===category} onclick={() => gameCategory=category}>{category}</button>
          {/each}
        </div>
        <div class="arcade-grid">
          {#each gameCards.filter(g => gameMatches(g.name,g.category)) as game}
            <a class="arcade-card" href={signedIn ? game.href : '#'} onclick={(e) => { if (!signedIn) { e.preventDefault(); openAuth('login'); } }}>
              <div class="arcade-art art-{game.art}">
                <span class="arcade-tag">{game.tag}</span><span class="arcade-symbol">{game.icon}</span><span class="arcade-art-name">{game.name.toUpperCase()}</span><span class="arcade-open">↗</span>
              </div>
              <div class="arcade-card-info"><div><h3>{game.name}</h3><p>{game.description}</p></div><span>PLAY</span></div>
            </a>
          {/each}
          {#if gameCards.filter(g => gameMatches(g.name,g.category)).length === 0}
            <div class="no-games">No games found. Try another search.</div>
          {/if}
        </div>
      </section>

      <section class="originals-banner" id="originals"><div class="originals-symbol">F.</div><div><small>EXCLUSIVE TO FUTURE</small><h2>Original games.<br/><em>New possibilities.</em></h2><p>Explore a growing collection of games built for the Future arcade.</p></div><a href="#games">DISCOVER ORIGINALS <span>↗</span></a></section>
      <footer class="future-footer"><a class="future-logo footer-logo" href="/"><span class="logo-mark">F</span><span>FUTURE<small>ARCADE</small></span></a><span>DEMO CREDITS ONLY · NO CASH VALUE</span><span>© FUTURE 2026</span></footer>
    </div>
  </main>

  <nav class="mobile-bottom-nav">
    <a class="current" href="/"><span>⌂</span><small>Lobby</small></a><a href="#games"><span>▦</span><small>Games</small></a><a href="/wallet"><span>▣</span><small>Wallet</small></a><a href="/account"><span>◉</span><small>Account</small></a>
  </nav>
</div>

{#if authOpen}
  <div class="auth-overlay" role="presentation" onclick={(e) => { if (e.target === e.currentTarget && signedIn) authOpen = false; }}>
    <section class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button class="auth-close" aria-label="Close" onclick={() => { if (signedIn) authOpen=false; }}>×</button>
      <div class="auth-art"><div class="auth-art-logo">F</div><div class="auth-art-lines"></div><small>WELCOME TO THE FUTURE</small><h2>One world.<br/><em>Many ways to play.</em></h2><p>Your next session is one step away.</p></div>
      <div class="auth-form-area">
        <a class="future-logo auth-logo" href="/"><span class="logo-mark">F</span><span>FUTURE<small>ARCADE</small></span></a>
        <div class="auth-kicker">SECURE ACCOUNT ACCESS</div>
        <h2 id="auth-title">{authMode === 'login' ? 'Welcome back.' : authMode === 'register' ? 'Create account.' : authMode === 'forgot' ? 'Reset password.' : 'Choose a new password.'}</h2>
        <p class="auth-intro">{authMode === 'login' ? 'Log in and get back into the arcade.' : authMode === 'register' ? 'Join Future and explore the games.' : authMode === 'forgot' ? 'We will send you a secure reset link.' : 'Choose a strong new password.'}</p>
        {#if authMode === 'login' || authMode === 'register'}
          {#if googleEnabled}<button class="google-button" type="button" onclick={() => window.location.assign('/api/auth/google')}><b>G</b> Continue with Google</button><div class="auth-or"><span></span> OR WITH EMAIL <span></span></div>{/if}
          <div class="auth-switch-tabs"><button class:active={authMode==='login'} onclick={() => {authMode='login';message='';}}>LOG IN</button><button class:active={authMode==='register'} onclick={() => {authMode='register';message='';}}>SIGN UP</button></div>
          <form onsubmit={submitAuth}>
            <label for="auth-email">EMAIL ADDRESS</label><input id="auth-email" type="email" bind:value={email} placeholder="you@example.com" autocomplete="username" required/>
            <label for="auth-password">PASSWORD</label><input id="auth-password" type="password" bind:value={password} placeholder="At least 8 characters" minlength="8" maxlength="128" autocomplete={authMode==='login'?'current-password':'new-password'} required/>
            {#if authMode==='login'}<button type="button" class="forgot-button" onclick={() => {authMode='forgot';message='';}}>Forgot password?</button>{/if}
            {#if message}<p class="auth-message">{message}</p>{/if}
            <button class="auth-submit-button" disabled={busy}>{busy?'PLEASE WAIT…':authMode==='login'?'LOG IN TO FUTURE':'CREATE ACCOUNT'} <span>↗</span></button>
          </form>
        {:else if authMode === 'forgot'}
          <form onsubmit={submitForgot}><label for="auth-email">EMAIL ADDRESS</label><input id="auth-email" type="email" bind:value={email} placeholder="you@example.com" autocomplete="email" required/>{#if message}<p class="auth-message">{message}</p>{/if}<button class="auth-submit-button" disabled={busy || !emailEnabled}>{busy?'SENDING…':'SEND RESET LINK'} <span>↗</span></button>{#if !emailEnabled}<p class="auth-muted">Password reset email is not configured yet.</p>{/if}</form>
          <button class="back-login" onclick={() => {authMode='login';message='';}}>← Back to log in</button>
        {:else}
          <form onsubmit={submitReset}><label for="new-password">NEW PASSWORD</label><input id="new-password" type="password" bind:value={resetPassword} placeholder="At least 8 characters" minlength="8" maxlength="128" autocomplete="new-password" required/><label for="confirm-password">CONFIRM PASSWORD</label><input id="confirm-password" type="password" bind:value={resetConfirm} placeholder="Enter it again" minlength="8" maxlength="128" autocomplete="new-password" required/>{#if message}<p class="auth-message">{message}</p>{/if}<button class="auth-submit-button" disabled={busy}>{busy?'UPDATING…':'UPDATE PASSWORD'} <span>↗</span></button></form>
        {/if}
        {#if authMode==='login' || authMode==='register'}<div class="auth-switch-line">{authMode==='login'?'New to Future?':'Already have an account?'} <button onclick={() => {authMode=authMode==='login'?'register':'login';message='';}}>{authMode==='login'?'Create an account':'Log in'}</button></div>{/if}
        <div class="auth-footnote">COMPLIMENTARY DEMO CREDITS · NO CASH VALUE</div>
      </div>
    </section>
  </div>
{/if}
