<script>
  import { onMount } from 'svelte';
  let username = 'admin';
  let password = '';
  let authenticated = false;
  let checking = true;
  let busy = false;
  let error = '';

  onMount(async () => {
    try {
      const response = await fetch('/api/admin/session', { cache: 'no-store' });
      authenticated = response.ok;
    } catch {
      error = 'Could not connect to the admin service.';
    } finally {
      checking = false;
    }
  });

  async function login(event) {
    event.preventDefault();
    error = '';
    busy = true;
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) error = data.error || 'Login failed.';
      else { authenticated = true; password = ''; }
    } catch {
      error = 'Could not connect. Please try again.';
    } finally {
      busy = false;
    }
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    authenticated = false;
    password = '';
  }
</script>

<svelte:head>
  <title>Admin — Future</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta name="description" content="Future administration." />
</svelte:head>

<main class="admin-shell">
  <div class="glow"></div>
  <header class="top"><a href="/" class="brand">FUTURE<span>.</span></a><span class="secure">PRIVATE ADMIN AREA</span></header>
  {#if checking}
    <section class="panel"><div class="spinner"></div><p>Checking secure session…</p></section>
  {:else if authenticated}
    <section class="panel dashboard">
      <div class="mark">F<span>.</span></div>
      <div class="eyebrow">FUTURE / CONTROL CENTER</div>
      <h1>Admin Dashboard<span>.</span></h1>
      <p class="sub">You are signed in to the separate administration area.</p>
      <div class="status"><i></i> ADMIN SESSION ACTIVE</div>
      <div class="rule"></div>
      <p class="muted">Administrative modules can be added here without exposing this area to player accounts.</p>
      <button class="logout" onclick={logout}>Sign out <span>↗</span></button>
    </section>
  {:else}
    <section class="panel">
      <div class="mark">F<span>.</span></div>
      <div class="eyebrow">RESTRICTED ACCESS</div>
      <h1>Admin Login<span>.</span></h1>
      <p class="sub">Sign in with your separate administrator credentials.</p>
      {#if error}<div class="error">{error}</div>{/if}
      <form onsubmit={login}>
        <label for="admin-user">USERNAME</label>
        <input id="admin-user" bind:value={username} autocomplete="username" required />
        <label for="admin-pass">PASSWORD</label>
        <input id="admin-pass" type="password" bind:value={password} autocomplete="current-password" required />
        <button disabled={busy}>{busy ? 'Signing in…' : 'Enter Admin Panel'} <span>→</span></button>
      </form>
      <div class="foot"><i></i> SEPARATE ADMIN AUTHENTICATION</div>
    </section>
  {/if}
  <footer>FUTURE<span>.</span> <small>SECURE CONTROL INTERFACE</small></footer>
</main>

<style>
:global(*){box-sizing:border-box}
:global(body){margin:0;background:#050b14;color:#edf7ff;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.admin-shell{min-height:100vh;position:relative;overflow:hidden;padding:28px clamp(20px,5vw,76px);display:flex;flex-direction:column;background:radial-gradient(ellipse at 50% 44%,#10365a55,transparent 44%),linear-gradient(145deg,#050b14,#081526 55%,#050b14)}
.glow{position:absolute;width:460px;height:460px;border:1px solid #2b83bd22;border-radius:50%;left:50%;top:46%;transform:translate(-50%,-50%);box-shadow:0 0 0 65px #2b83bd08,0 0 0 130px #2b83bd05;pointer-events:none}
.top{display:flex;align-items:center;justify-content:space-between;position:relative;z-index:1}
.brand{font-size:23px;letter-spacing:-1.5px;font-weight:950;color:#fff;text-decoration:none}.brand span,footer>span{color:#6ac7ff}
.secure,.eyebrow{font-size:9px;letter-spacing:2px;color:#76bce9;font-weight:850}
.panel{position:relative;z-index:1;width:min(100%,430px);margin:auto;align-self:center;padding:38px;border:1px solid #245071;border-radius:20px;background:linear-gradient(150deg,#0d1d2eF2,#091522F5);box-shadow:0 28px 100px #0008, inset 0 1px #ffffff0b}
.mark{width:47px;height:47px;display:grid;place-items:center;border-radius:14px;background:linear-gradient(145deg,#164b70,#0c2943);border:1px solid #3476a1;color:#fff;font-weight:950;font-size:21px;margin-bottom:25px}.mark span{color:#76ceff}
h1{font-size:30px;letter-spacing:-1.4px;margin:10px 0 8px}h1 span{color:#70c9ff}.sub{font-size:12px;line-height:1.7;color:#91aabe;margin:0 0 26px}
form{display:flex;flex-direction:column}label{font-size:9px;letter-spacing:1.5px;color:#8eb0ca;font-weight:850;margin:0 0 8px}input{height:47px;border:1px solid #27445d;border-radius:9px;background:#071321;color:#f2f9ff;padding:0 13px;font:inherit;font-size:13px;outline:none;margin-bottom:19px}input:focus{border-color:#5abaff;box-shadow:0 0 0 3px #4ba9e522}
button{height:48px;border:0;border-radius:9px;background:linear-gradient(100deg,#1678b7,#38a8e6);color:#fff;font-size:12px;font-weight:900;cursor:pointer;box-shadow:0 9px 25px #1678b744}button span{float:right;margin-right:13px;font-size:17px}button:disabled{opacity:.6;cursor:wait}
.error{padding:11px 12px;border:1px solid #85434c;background:#3b1820;color:#ffc2c9;border-radius:8px;font-size:11px;margin:-8px 0 18px}
.foot{border-top:1px solid #20384d;margin-top:24px;padding-top:18px;color:#718da5;font-size:8px;letter-spacing:1.3px}.foot i,.status i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#54d9a1;box-shadow:0 0 10px #54d9a1;margin-right:8px}
.dashboard{text-align:center}.dashboard .mark{margin:0 auto 25px}.status{display:inline-block;padding:9px 13px;border:1px solid #225d4a;border-radius:30px;color:#9ae8c7;font-size:8px;letter-spacing:1.2px}.rule{height:1px;background:#20384d;margin:25px 0}.muted{font-size:11px;color:#819db4;line-height:1.7}.logout{width:100%;margin-top:17px;background:linear-gradient(100deg,#123a59,#1d6797)}
.spinner{width:28px;height:28px;border:3px solid #24445d;border-top-color:#69c7ff;border-radius:50%;margin:0 auto 15px;animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
footer{position:relative;z-index:1;text-align:center;color:#66839c;font-size:9px;font-weight:900;letter-spacing:1.5px}footer small{margin-left:9px;font-size:8px;font-weight:600;color:#526d84}
@media(max-width:520px){.panel{padding:28px 22px}.secure{font-size:7px;letter-spacing:1px}h1{font-size:26px}}
</style>
