<script>
  import { onMount } from 'svelte';
  let username = 'admin', password = '', authenticated = false, checking = true, busy = false, error = '';
  let section = 'overview', overview = null, users = [], search = '';
  async function api(path, options = {}) {
    const response = await fetch(path, { cache: 'no-store', ...options, headers: { ...(options.headers || {}), ...(options.body ? { 'content-type': 'application/json' } : {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed');
    return data;
  }
  onMount(async () => {
    try { await api('/api/admin/session'); authenticated = true; await loadAll(); }
    catch (e) { if (e.message !== 'Unauthorized') error = e.message; }
    finally { checking = false; }
  });
  async function login(event) {
    event.preventDefault(); busy = true; error = '';
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) }); authenticated = true; password = ''; await loadAll(); }
    catch (e) { error = e.message; }
    finally { busy = false; }
  }
  async function loadAll() {
    const [o,u] = await Promise.all([api('/api/admin/overview'), api('/api/admin/users')]);
    overview = o; users = u.users;
  }
  async function findUsers() {
    try { users = (await api('/api/admin/users?q=' + encodeURIComponent(search))).users; }
    catch (e) { error = e.message; }
  }
  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    authenticated = false; overview = null; users = [];
  }
  function date(value) { return value ? new Date(value).toLocaleString() : '—'; }
</script>

<svelte:head><title>Admin — Future</title><meta name="robots" content="noindex, nofollow" /></svelte:head>
<main class="admin-shell">
  <header class="top"><a href="/" class="brand">FUTURE</a><span class="secure">PRIVATE ADMIN AREA</span></header>
  {#if checking}
    <section class="login-panel"><div class="spinner"></div><p>Checking secure session…</p></section>
  {:else if !authenticated}
    <section class="login-panel">
      <div class="mark">01</div><div class="eyebrow">RESTRICTED ACCESS</div><h1>Admin Login<span>.</span></h1>
      <p class="sub">Sign in with your separate administrator credentials.</p>
      {#if error}<div class="error">{error}</div>{/if}
      <form onsubmit={login}>
        <label>USERNAME</label><input bind:value={username} autocomplete="username" required />
        <label>PASSWORD</label><input type="password" bind:value={password} autocomplete="current-password" required />
        <button disabled={busy}>{busy ? 'Signing in…' : 'Enter Admin Panel'} →</button>
      </form>
      <div class="foot">SEPARATE ADMIN AUTHENTICATION</div>
    </section>
  {:else}
    <div class="layout">
      <aside class="sidebar">
        <div class="side-brand">FUTURE<small>CONTROL CENTER</small></div>
        <button class:active={section==='overview'} onclick={() => section='overview'}>◈ Overview</button>
        <button class:active={section==='users'} onclick={() => section='users'}>♙ Players</button>
        <button class="logout" onclick={logout}>Sign out ↗</button>
      </aside>
      <section class="content">
        <div class="page-head"><div><div class="eyebrow">FUTURE / ADMINISTRATION</div><h1>{section==='overview'?'Overview':'Players'}<span>.</span></h1></div><button class="refresh" onclick={loadAll}>Refresh ↻</button></div>
        {#if error}<div class="error">{error}</div>{/if}
        {#if section==='overview'}
          {#if overview}
            <div class="stats">
              <article><small>TOTAL PLAYERS</small><strong>{overview.users}</strong><span>Registered accounts</span></article>
            </div>
            <div class="panel"><h2>Storage mode</h2><p>{overview.storage==='temporary-json'?'Temporary JSON database — data may be lost when the hosting service restarts or redeploys.':'PostgreSQL database — persistent storage.'}</p></div>
          {/if}
          <div class="panel"><h2>Control center</h2><p>Manage player accounts and review the Future service status.</p></div>
        {:else if section==='users'}
          <div class="panel"><div class="toolbar"><h2>Player accounts</h2><div class="search"><input bind:value={search} placeholder="Search by email" onkeydown={(e)=>e.key==='Enter'&&findUsers()} /><button onclick={findUsers}>Search</button></div></div>
            <div class="table-wrap"><table><thead><tr><th>Email</th><th>Provider</th><th>Created</th></tr></thead><tbody>{#each users as user}<tr><td>{user.email}</td><td>{user.provider}</td><td>{date(user.createdAt)}</td></tr>{/each}</tbody></table></div>
            {#if !users.length}<p class="empty">No matching accounts.</p>{/if}
          </div>
        {:else}
          <div class="panel"><h2>Choose a section</h2><p>Select a section from the navigation.</p></div>
        {/if}
      </section>
    </div>
  {/if}
  <footer>FUTURE <small>SECURE CONTROL INTERFACE</small></footer>
</main>

<style>
:global(*){box-sizing:border-box}:global(body){margin:0;background:#06101b;color:#eaf5ff;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.admin-shell{min-height:100vh;padding:24px clamp(14px,3vw,42px);background:radial-gradient(ellipse at 50% 0%,#10365a66,transparent 42%),#06101b}
.top{display:flex;justify-content:space-between;align-items:center;max-width:1600px;margin:0 auto 25px}.brand,.side-brand{font-size:22px;font-weight:950;letter-spacing:-1px;color:white;text-decoration:none}.brand span,.side-brand span,footer span,h1 span{color:#70c9ff}.secure,.eyebrow{font-size:9px;letter-spacing:2px;color:#76bce9;font-weight:850}
.login-panel{width:min(100%,430px);margin:12vh auto;padding:36px;border:1px solid #245071;border-radius:18px;background:#0b1a29;box-shadow:0 25px 80px #0008}.mark{width:45px;height:45px;display:grid;place-items:center;background:#123b5b;border-radius:12px;margin-bottom:22px;font-weight:950}.mark span{color:#70c9ff}
h1{font-size:30px;letter-spacing:-1px;margin:8px 0}.sub{color:#91aabe;font-size:12px;margin-bottom:24px}
form{display:flex;flex-direction:column}label{font-size:9px;letter-spacing:1.5px;color:#8eb0ca;font-weight:850;margin:12px 0 7px}input,select{height:43px;border:1px solid #29465e;border-radius:8px;background:#071321;color:#f2f9ff;padding:0 12px;font:inherit;font-size:12px;min-width:0}button{border:0;border-radius:8px;background:#167db9;color:white;font-size:11px;font-weight:850;padding:12px 15px;cursor:pointer}form>button{margin-top:18px;height:45px}.error,.notice{padding:11px;border-radius:8px;margin:12px 0;font-size:12px}.error{background:#3b1820;color:#ffc2c9;border:1px solid #85434c}.notice{background:#10392d;color:#9ce9c7;border:1px solid #28644e}
.layout{max-width:1600px;margin:auto;display:grid;grid-template-columns:220px minmax(0,1fr);gap:22px;min-height:78vh}.sidebar,.panel,.stats article{background:linear-gradient(150deg,#0d1d2e,#091522);border:1px solid #1d3b54;border-radius:13px}.sidebar{padding:18px;display:flex;flex-direction:column;gap:8px}.side-brand{font-size:19px;padding:6px 5px 20px}.side-brand small{display:block;font-size:8px;letter-spacing:2px;color:#6f91aa;margin-top:4px}.sidebar button{text-align:left;background:transparent;color:#9ab3c8}.sidebar button.active,.sidebar button:hover{background:#123d5d;color:#fff}.sidebar .logout{margin-top:auto;background:#173149;color:#d9edfc}
.content{min-width:0}.page-head{display:flex;justify-content:space-between;align-items:center;margin:3px 0 20px}.page-head h1{font-size:28px}.refresh{background:#15344d}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:16px}.stats article{padding:20px;display:flex;flex-direction:column;gap:9px}.stats small{font-size:9px;letter-spacing:1.5px;color:#8db2cc;font-weight:800}.stats strong{font-size:28px;letter-spacing:-1px}.stats span,.panel p{font-size:11px;color:#809db4}.panel{padding:20px;margin-bottom:15px;min-width:0}.panel h2{font-size:15px;margin:0 0 14px}.panel p{line-height:1.7}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:11px}th{text-align:left;color:#79a7c6;font-size:9px;letter-spacing:1px}td,th{padding:12px 10px;border-bottom:1px solid #1b354a}td{color:#d7e7f4}.small{padding:7px 10px;font-size:10px}.toolbar{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:12px}.toolbar h2{margin:0}.search{display:flex;gap:7px}.search input{width:min(270px,45vw)}.wallet-panel{max-width:600px}.wallet-panel form{max-width:440px}.wallet-panel form label{margin-top:15px}.primary{background:linear-gradient(90deg,#1678b7,#38a8e6)}.empty{padding:20px;text-align:center;color:#7d9ab1}.spinner{width:27px;height:27px;border:3px solid #24445d;border-top-color:#69c7ff;border-radius:50%;margin:auto;animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}footer{text-align:center;color:#66839c;font-size:9px;font-weight:900;letter-spacing:1.5px;margin:26px auto 0}footer small{margin-left:8px;color:#526d84}
@media(max-width:800px){.layout{grid-template-columns:1fr}.sidebar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.side-brand{grid-column:1/-1}.sidebar .logout{margin-top:0}.stats{grid-template-columns:1fr}.toolbar{align-items:stretch;flex-direction:column}.search input{width:100%;flex:1}}

:global(.admin-shell){min-height:100vh!important;padding:0 clamp(16px,5vw,76px) 45px!important;background:#101010!important;color:#f4f4ef!important;font-family:Manrope,Arial,sans-serif!important}
:global(.admin-shell .top){height:76px!important;background:transparent!important;border-bottom:1px solid #303030!important}
:global(.admin-shell .brand),:global(.admin-shell .side-brand){font:700 19px 'Space Grotesk',sans-serif!important;letter-spacing:.16em!important;color:#f4f4ef!important}
:global(.admin-shell .secure),:global(.admin-shell .eyebrow),:global(.admin-shell footer){font:9px 'DM Mono',monospace!important;letter-spacing:.12em!important;color:#888!important}
:global(.admin-shell .layout){max-width:1400px!important;margin:36px auto!important;display:grid!important;grid-template-columns:210px minmax(0,1fr)!important;gap:16px!important}
:global(.admin-shell .sidebar),:global(.admin-shell .content),:global(.admin-shell .login-panel),:global(.admin-shell .panel){background:#171717!important;border:1px solid #383838!important;border-radius:0!important;box-shadow:none!important}
:global(.admin-shell .sidebar){padding:18px!important;display:flex!important;flex-direction:column!important;gap:7px!important}
:global(.admin-shell .side-brand){padding:4px 4px 20px!important;border-bottom:1px solid #333!important}
:global(.admin-shell .side-brand small){display:block!important;margin-top:7px!important;font:8px 'DM Mono',monospace!important;color:#777!important}
:global(.admin-shell .sidebar button){padding:12px!important;text-align:left!important;background:transparent!important;border:1px solid transparent!important;border-radius:0!important;color:#999!important;font-size:11px!important}
:global(.admin-shell .sidebar button.active),:global(.admin-shell .sidebar button:hover){background:#252525!important;border-color:#555!important;color:#fff!important}
:global(.admin-shell .sidebar .logout){margin-top:auto!important;border-top:1px solid #333!important}
:global(.admin-shell .content){padding:24px!important}
:global(.admin-shell .page-head h1),:global(.admin-shell .login-panel h1){font:600 clamp(36px,5vw,54px) 'Space Grotesk',sans-serif!important;letter-spacing:-.07em!important;color:#f4f4ef!important}
:global(.admin-shell .page-head h1 span),:global(.admin-shell .login-panel h1 span){color:#777!important}
:global(.admin-shell .refresh),:global(.admin-shell .login-panel button),:global(.admin-shell .search button){padding:10px 14px!important;border:1px solid #e5e5df!important;border-radius:0!important;background:#e5e5df!important;color:#111!important;font:700 9px 'DM Mono',monospace!important}
:global(.admin-shell .panel){padding:20px!important;margin-top:14px!important}
:global(.admin-shell .panel h2){font:600 20px 'Space Grotesk',sans-serif!important;color:#eee!important}
:global(.admin-shell .panel p),:global(.admin-shell .empty){font-size:11px!important;line-height:1.7!important;color:#999!important}
:global(.admin-shell .stats article){padding:18px!important;background:#202020!important;border:1px solid #444!important;border-radius:0!important}
:global(.admin-shell .stats small),:global(.admin-shell .stats span){display:block!important;color:#888!important;font:8px 'DM Mono',monospace!important}
:global(.admin-shell .stats strong){display:block!important;margin:10px 0!important;color:#eee!important;font:600 30px 'Space Grotesk',sans-serif!important}
:global(.admin-shell input){min-height:40px!important;padding:0 10px!important;background:#101010!important;border:1px solid #444!important;border-radius:0!important;color:#eee!important}
:global(.admin-shell table){width:100%!important;border-collapse:collapse!important;color:#ddd!important;font-size:10px!important}
:global(.admin-shell th),:global(.admin-shell td){padding:12px 10px!important;text-align:left!important;border-bottom:1px solid #333!important}
:global(.admin-shell th){font:8px 'DM Mono',monospace!important;color:#888!important}
:global(.admin-shell .login-panel){width:min(440px,100%)!important;margin:90px auto!important;padding:32px!important}
:global(.admin-shell .mark){width:60px!important;height:60px!important;display:grid!important;place-items:center!important;border:1px solid #555!important;border-radius:50%!important;background:#202020!important;color:#eee!important;font:600 17px 'DM Mono',monospace!important}
:global(.admin-shell .login-panel input){width:100%!important;margin:7px 0 17px!important}
:global(.admin-shell .login-panel button){width:100%!important;margin-top:8px!important}
:global(.admin-shell .error){padding:10px!important;background:#292020!important;border:1px solid #634!important;color:#ddd!important;font-size:10px!important}
@media(max-width:760px){:global(.admin-shell){padding:0 14px 30px!important}:global(.admin-shell .layout){grid-template-columns:1fr!important;margin:20px auto!important}:global(.admin-shell .sidebar){display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}:global(.admin-shell .side-brand){grid-column:1/-1!important}:global(.admin-shell .content){padding:14px!important}:global(.admin-shell .table-wrap){overflow:auto!important}}
</style>