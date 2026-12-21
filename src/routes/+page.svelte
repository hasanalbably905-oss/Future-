<script>
  import { onMount } from 'svelte';

  let authOpen = false;
  let authMode = 'login';
  let signedIn = false;
  let isAdmin = false;
  let email = '';
  let password = '';
  let currentEmail = 'GUEST';
  let message = '';
  let busy = false;
  let search = '';
  let category = 'All';
  let resetToken = '';
  let resetPassword = '';
  let resetConfirm = '';
  let googleEnabled = false;
  let emailEnabled = false;

  const games = [
    { name:'Crash', type:'Instant', description:'Stay in the air. Leave before the drop.', href:'/games/crash', image:'/images/crash.svg', number:'01' },
    { name:'Mines', type:'Strategy', description:'Read the board. Choose your next tile.', href:'/games/mines', image:'/images/mines.svg', number:'02' },
    { name:'Keno', type:'Numbers', description:'Choose your numbers and follow the draw.', href:'/games/keno', image:'/images/keno.svg', number:'03' },
    { name:'Plinko', type:'Instant', description:'One drop. A board full of possibilities.', href:'/games/plinko', image:'/images/plinko.svg', number:'04' },
    { name:'Slide', type:'Arcade', description:'Set the target. See where you land.', href:'/games/slide', image:'/images/slide.svg', number:'05' }
  ];
  $: filteredGames = games.filter(g => (category === 'All' || g.type === category) && (!search || g.name.toLowerCase().includes(search.toLowerCase())));

  async function loadAuthConfig() {
    try {
      const r = await fetch('/api/auth/config');
      const d = await r.json();
      googleEnabled = !!d.googleEnabled;
      emailEnabled = !!d.emailEnabled;
    } catch {}
  }
  async function refreshAccount() {
    const r = await fetch('/api/me', {cache:'no-store'});
    if (!r.ok) { signedIn = false; return false; }
    const d = await r.json();
    currentEmail = d.email || 'PLAYER';
    isAdmin = !!d.isAdmin;
    signedIn = true;
    authOpen = false;
    return true;
  }
  function openAuth(mode='login') { authMode=mode; message=''; authOpen=true; }
  async function submitAuth(event) {
    event.preventDefault();
    if (busy) return;
    busy=true; message='';
    try {
      const r=await fetch(authMode==='login'?'/api/login':'/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){message=d.error||'Unable to continue.';return;}
      password='';
      await refreshAccount();
    } catch { message='Connection failed. Try again.'; }
    finally { busy=false; }
  }
  async function forgotPassword(event) {
    event.preventDefault(); if(busy)return; busy=true; message='';
    try {
      const r=await fetch('/api/password/forgot',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})});
      const d=await r.json().catch(()=>({}));
      message=r.ok?(d.message||'If the account exists, a reset link has been sent.'):(d.error||'Could not send reset link.');
    } catch { message='Connection failed. Try again.'; }
    finally { busy=false; }
  }
  async function resetPasswordSubmit(event) {
    event.preventDefault(); if(busy)return;
    if(resetPassword.length<8||resetPassword.length>128){message='Password must be 8–128 characters.';return;}
    if(resetPassword!==resetConfirm){message='Passwords do not match.';return;}
    busy=true;message='';
    try {
      const r=await fetch('/api/password/reset',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:resetToken,password:resetPassword})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){message=d.error||'This reset link is invalid or expired.';return;}
      authMode='login';password='';resetPassword='';resetConfirm='';resetToken='';message='Password updated. Sign in to continue.';
    } catch {message='Connection failed. Try again.';}
    finally {busy=false;}
  }
  async function logout() {
    await fetch('/api/logout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).catch(()=>{});
    signedIn=false;isAdmin=false;currentEmail='GUEST';openAuth('login');
  }
  onMount(() => {
    loadAuthConfig();
    const params=new URLSearchParams(window.location.search);
    const token=params.get('reset');
    if(token){resetToken=token;authMode='reset';authOpen=true;window.history.replaceState({},'',window.location.pathname);}
    refreshAccount().catch(()=>{});
  });
</script>

<svelte:head>
  <title>Future — Play beyond the usual</title>
  <meta name="description" content="Future is a modern arcade experience. Explore original games and play with demo credits."/>
  <meta name="theme-color" content="#111111"/>
</svelte:head>

<div class="future-shell">
  <header class="site-header">
    <a class="wordmark" href="/" aria-label="Future home">FUTURE<span>®</span></a>
    <nav class="primary-nav" aria-label="Main navigation">
      <a class="nav-current" href="#games">Discover</a>
      <a href="#originals">Originals</a>
      <a href="#about">About</a>
    </nav>
    <div class="header-right">
      <label class="search-box"><span>⌕</span><input bind:value={search} placeholder="Find a game" aria-label="Find a game"/><kbd>/</kbd></label>
      {#if signedIn}
        <a class="user-chip" href="/account"><span class="user-avatar">{currentEmail.slice(0,1).toUpperCase()}</span><span>{currentEmail.split('@')[0]}</span></a>
        {#if isAdmin}<a class="header-text-link" href="/admin">Admin</a>{/if}
        <button class="header-text-link" onclick={logout}>Sign out</button>
      {:else}
        <button class="header-text-link" onclick={()=>openAuth('login')}>Log in</button>
        <button class="header-cta" onclick={()=>openAuth('register')}>Create account <span>↗</span></button>
      {/if}
    </div>
  </header>

  <main>
    <section class="intro-section">
      <div class="intro-meta"><span class="status-mark"></span> THE ARCADE, REIMAGINED <span class="meta-line"></span> EST. 2026</div>
      <div class="intro-layout">
        <div class="intro-copy">
          <h1>Play beyond<br/>the <span>usual.</span></h1>
          <p>A new kind of arcade. Five original ways to play, one place to explore, and a world that keeps moving.</p>
          <div class="intro-actions"><a class="button-solid" href="#games">Explore the games <span>↘</span></a><span class="intro-footnote">COMPLIMENTARY DEMO PLAY</span></div>
        </div>
        <div class="intro-art" aria-hidden="true">
          <div class="art-index">F—001 / FUTURE SYSTEM</div>
          <div class="orbit orbit-a"></div><div class="orbit orbit-b"></div><div class="orbit orbit-c"></div>
          <div class="art-disc"><div class="disc-core"></div><span class="disc-word">FUTURE</span></div>
          <span class="art-cross cross-a">＋</span><span class="art-cross cross-b">＋</span>
          <div class="art-coordinate">35° 53' N<br/>43° 07' E</div>
          <div class="art-side-note">A DIFFERENT<br/>POINT OF VIEW</div>
        </div>
      </div>
      <div class="intro-bottom"><span>SCROLL TO EXPLORE <b>↓</b></span><span>01 — 05 / ORIGINAL EXPERIENCES</span></div>
    </section>

    <section class="manifesto-strip" id="about">
      <span class="manifesto-number">01 / THE IDEA</span>
      <p>Less noise. More play. <em>Make every move count.</em></p>
      <span class="manifesto-caption">BUILT FOR THE CURIOUS</span>
    </section>

    <section class="games-section" id="games">
      <div class="section-topline"><span>02 / THE COLLECTION</span><span>FIVE EXPERIENCES — ONE DESTINATION</span></div>
      <div class="games-heading"><div><h2>Choose your<br/><i>next move.</i></h2></div><p>Explore a growing collection of quick-play originals and familiar challenges, redesigned for the Future arcade.</p></div>
      <div class="filter-row">
        <div class="filters">{#each ['All','Instant','Strategy','Numbers','Arcade'] as item}<button class:filter-active={category===item} onclick={()=>category=item}>{item}</button>{/each}</div>
        <span class="result-count">{String(filteredGames.length).padStart(2,'0')} / 05 GAMES</span>
      </div>
      <div class="game-grid">
        {#each filteredGames as game}
          <a class="game-card" href={signedIn?game.href:'#'} onclick={(e)=>{if(!signedIn){e.preventDefault();openAuth('login');}}}>
            <div class="game-card-art">
              <span class="game-number">{game.number}</span>
              <img src={game.image} alt="" loading="lazy"/>
              <span class="game-arrow">↗</span>
              <span class="game-type">{game.type}</span>
            </div>
            <div class="game-card-info"><div><h3>{game.name}</h3><p>{game.description}</p></div><span class="play-label">PLAY <b>↗</b></span></div>
          </a>
        {/each}
        {#if filteredGames.length===0}<div class="empty-games">No matching games. Try another search.</div>{/if}
      </div>
    </section>

    <section class="originals-section" id="originals">
      <div class="originals-art"><span class="big-asterisk">✳</span><span class="orbit-label">FUTURE / ORIGINALS</span><span class="orbit-caption">NOTHING<br/>ORDINARY</span></div>
      <div class="originals-copy"><span class="section-kicker">03 / MADE FOR THIS PLACE</span><h2>Original by<br/><i>nature.</i></h2><p>Fresh ideas, unexpected mechanics, and experiences made to feel different from the first click.</p><a href="#games">DISCOVER THE COLLECTION <span>↗</span></a></div>
    </section>
  </main>

  <footer class="site-footer"><a class="wordmark" href="/">FUTURE<span>®</span></a><span>DEMO EXPERIENCE · NO CASH VALUE</span><span>© 2026 FUTURE STUDIO</span><a href="#games">BACK TO TOP ↑</a></footer>
</div>

{#if authOpen}
  <div class="auth-backdrop" role="presentation" onclick={(e)=>{if(e.target===e.currentTarget&&signedIn)authOpen=false;}}>
    <section class="auth-window" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button class="auth-dismiss" aria-label="Close" onclick={()=>{if(signedIn)authOpen=false;}}>×</button>
      <div class="auth-visual"><div class="auth-visual-top">FUTURE® / MEMBER ACCESS</div><div class="auth-visual-mark">F<span>.</span></div><div class="auth-visual-bottom"><b>THE NEXT MOVE<br/>IS YOURS.</b><small>ONE ARCADE. MANY POSSIBILITIES.</small></div></div>
      <div class="auth-content">
        <a class="wordmark auth-wordmark" href="/">FUTURE<span>®</span></a>
        {#if authMode==='reset'}
          <span class="auth-kicker">ACCOUNT RECOVERY</span><h2 id="auth-title">New password.</h2><p>Choose a new password for your account.</p>
          <form onsubmit={resetPasswordSubmit}><label>NEW PASSWORD<input type="password" bind:value={resetPassword} minlength="8" maxlength="128" required autocomplete="new-password"/></label><label>CONFIRM PASSWORD<input type="password" bind:value={resetConfirm} minlength="8" maxlength="128" required autocomplete="new-password"/></label><button class="auth-submit" disabled={busy}>{busy?'PLEASE WAIT':'UPDATE PASSWORD'} <span>↗</span></button></form>
        {:else if authMode==='forgot'}
          <span class="auth-kicker">ACCOUNT RECOVERY</span><h2 id="auth-title">Find your way back.</h2><p>We'll send a reset link if this email is registered.</p>
          <form onsubmit={forgotPassword}><label>EMAIL ADDRESS<input type="email" bind:value={email} required autocomplete="email" placeholder="you@example.com"/></label><button class="auth-submit" disabled={busy}>{busy?'SENDING…':'SEND RESET LINK'} <span>↗</span></button></form>
          <button class="auth-switch" onclick={()=>{authMode='login';message='';}}>Back to log in</button>
        {:else}
          <span class="auth-kicker">{authMode==='login'?'WELCOME BACK':'JOIN THE ARCADE'}</span><h2 id="auth-title">{authMode==='login'?'Good to see you.':'Make your entrance.'}</h2><p>{authMode==='login'?'Sign in and pick up where you left off.':'Create an account and explore the Future arcade.'}</p>
          <form onsubmit={submitAuth}><label>EMAIL ADDRESS<input type="email" bind:value={email} required autocomplete="email" placeholder="you@example.com"/></label><label>PASSWORD<input type="password" bind:value={password} required minlength="8" maxlength="128" autocomplete={authMode==='login'?'current-password':'new-password'} placeholder="At least 8 characters"/></label><button class="auth-submit" disabled={busy}>{busy?'PLEASE WAIT':authMode==='login'?'LOG IN':'CREATE ACCOUNT'} <span>↗</span></button></form>
          {#if authMode==='login'}<button class="forgot-link" onclick={()=>{authMode='forgot';message='';}}>Forgot password?</button>{/if}
          <div class="auth-switch-row"><span>{authMode==='login'?"NEW TO FUTURE?":"ALREADY A MEMBER?"}</span><button class="auth-switch" onclick={()=>{authMode=authMode==='login'?'register':'login';message='';}}>{authMode==='login'?'CREATE ACCOUNT':'LOG IN'} ↗</button></div>
        {/if}
        {#if message}<div class="auth-message" role="status">{message}</div>{/if}
        <div class="auth-legal">DEMO CREDITS ONLY · NO CASH VALUE</div>
      </div>
    </section>
  </div>
{/if}
