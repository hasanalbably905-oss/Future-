<script>
  import { onMount } from 'svelte';
  let active = 'account';
  let email = '—';
  let joined = '—';
  let language = 'English';
  let theme = 'Dark';
  let sounds = true;
  let showActivity = false;
  let currentPassword = '';
  let newPassword = '';
  let confirmPassword = '';
  let notice = '';
  let busy = false;
  let isVip = false;
  let transactionHistory = [];
  const sections = [
    { id: 'account', icon: '◉', name: 'Account details', desc: 'Your personal account information' },
    { id: 'stats', icon: '▥', name: 'Statistics', desc: 'Your activity and game performance' },
    { id: 'preferences', icon: '⚙', name: 'Preferences', desc: 'Make Future feel like yours' },
    { id: 'privacy', icon: '◇', name: 'Privacy', desc: 'Control what others can see' },
    { id: 'security', icon: '⌑', name: 'Security', desc: 'Password and account access' },
    { id: 'verification', icon: '✓', name: 'Verification', desc: 'Your account verification status' },
    { id: 'transactions', icon: '↕', name: 'Transactions', desc: 'Your account activity history' }
  ];
  onMount(async () => {
    try {
      const me = await fetch('/api/me');
      if (!me.ok) { location.href = '/'; return; }
      const data = await me.json();
      email = data.email || '—';
      joined = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '—';
      isVip = !!data.isVip;
      const summary = await fetch('/api/account/summary', { cache: 'no-store' });
      if (summary.ok) transactionHistory = (await summary.json()).transactions || [];
    } catch {}
    try {
      const saved = JSON.parse(localStorage.getItem('future-preferences') || '{}');
      language = saved.language || 'English';
      theme = saved.theme || 'Dark';
      sounds = saved.sounds !== false;
      showActivity = saved.showActivity === true;
    } catch {}
  });
  function savePreferences() {
    localStorage.setItem('future-preferences', JSON.stringify({ language, theme, sounds, showActivity }));
    notice = 'Preferences saved on this device.';
  }
  async function changePassword(event) {
    event.preventDefault();
    notice = '';
    if (newPassword.length < 8 || newPassword.length > 128) { notice = 'Password must be 8–128 characters.'; return; }
    if (newPassword !== confirmPassword) { notice = 'Passwords do not match.'; return; }
    busy = true;
    try {
      const response = await fetch('/api/account/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
      const data = await response.json().catch(() => ({}));
      notice = response.ok ? 'Password updated successfully.' : (data.error || 'Could not update password.');
      if (response.ok) { currentPassword = ''; newPassword = ''; confirmPassword = ''; }
    } catch { notice = 'Could not connect. Please try again.'; }
    finally { busy = false; }
  }
</script>

<svelte:head><title>Settings — Future</title><meta name="description" content="Manage your Future account settings." /></svelte:head>
<div class="settings-shell">
  <aside class="settings-side">
    <a class="brand" href="/">FUTURE<span>.</span></a>
    <div class="side-caption">ACCOUNT</div>
    <a class="back-link" href="/">← <span>Back to lobby</span></a>
    <div class="side-caption section-caption">SETTINGS</div>
    {#each sections as item}
      <button class:chosen={active === item.id} class="settings-nav" onclick={() => { active = item.id; notice = ''; }}>
        <span class="nav-icon">{item.icon}</span><span>{item.name}</span><span class="nav-arrow">›</span>
      </button>
    {/each}
    <div class="side-bottom"><span class="online-dot"></span> FUTURE ACCOUNT CENTER</div>
  </aside>
  <main class="settings-main">
    <header class="settings-header"><div><div class="eyebrow">FUTURE / ACCOUNT</div><h1>Settings<span>.</span></h1><p>Manage your account and personalize your experience.</p></div><a class="profile-pill" href="/"><span class="avatar">{email.slice(0,1).toUpperCase()}</span><span>{email}</span></a></header>
    <div class="settings-layout">
      <section class="settings-content">
        {#each sections as item}
          {#if active === item.id}
            <div class="section-heading"><div class="section-icon">{item.icon}</div><div><h2>{item.name}</h2><p>{item.desc}</p></div></div>
          {/if}
        {/each}
        {#if notice}<div class="notice">{notice}</div>{/if}
        {#if active === 'account'}
          <div class="settings-card">
            <h3>Profile information</h3><p class="card-help">Your registered account information.</p>
            <div class="detail-row"><div><small>EMAIL ADDRESS</small><b>{email}</b></div><span class="status-tag">Account email</span></div>
            <div class="detail-row"><div><small>MEMBER SINCE</small><b>{joined}</b></div></div>
            <div class="detail-row"><div><small>ACCOUNT TYPE</small><b>{isVip ? 'Future VIP' : 'Future Player'}</b></div><span class="status-tag">{isVip ? '✦ VIP' : 'Active'}</span></div>
          </div>
        {:else if active === 'stats'}
          <div class="settings-card"><h3>Your statistics</h3><p class="card-help">Your game statistics will appear here as supported game-history tracking becomes available.</p><div class="empty-state"><span>▥</span><b>No statistics yet</b><small>Play a game to get started.</small></div></div>
        {:else if active === 'preferences'}
          <div class="settings-card">
            <h3>Display preferences</h3><p class="card-help">Choose how Future looks and feels on this device.</p>
            <label class="field-label" for="language">LANGUAGE</label><select id="language" bind:value={language}><option>English</option><option>العربية</option></select>
            <label class="field-label" for="theme">APPEARANCE</label><select id="theme" bind:value={theme}><option>Dark</option><option>System</option></select>
            <div class="toggle-row"><div><b>Game sounds</b><small>Allow sound effects during games.</small></div><input type="checkbox" bind:checked={sounds}/></div>
            <button class="save-btn" onclick={savePreferences}>Save preferences <span>→</span></button>
          </div>
        {:else if active === 'privacy'}
          <div class="settings-card"><h3>Privacy controls</h3><p class="card-help">Choose whether your activity can be shown publicly where supported.</p>
            <div class="toggle-row"><div><b>Show game activity</b><small>Allow your activity to appear in public areas when available.</small></div><input type="checkbox" bind:checked={showActivity}/></div>
            <button class="save-btn" onclick={savePreferences}>Save privacy settings <span>→</span></button>
          </div>
        {:else if active === 'security'}
          <div class="settings-card"><h3>Change password</h3><p class="card-help">Use a strong password you do not use elsewhere.</p>
            <form onsubmit={changePassword}>
              <label class="field-label" for="current-pass">CURRENT PASSWORD</label><input id="current-pass" type="password" bind:value={currentPassword} autocomplete="current-password" required/>
              <label class="field-label" for="new-pass">NEW PASSWORD</label><input id="new-pass" type="password" bind:value={newPassword} minlength="8" maxlength="128" autocomplete="new-password" required/>
              <label class="field-label" for="confirm-pass">CONFIRM NEW PASSWORD</label><input id="confirm-pass" type="password" bind:value={confirmPassword} minlength="8" maxlength="128" autocomplete="new-password" required/>
              <button class="save-btn" disabled={busy}>{busy ? 'Updating…' : 'Update password'} <span>→</span></button>
            </form>
          </div>
        {:else if active === 'verification'}
          <div class="settings-card"><h3>Account verification</h3><p class="card-help">Your account is currently registered with this email address.</p><div class="verification-panel"><span>✓</span><div><b>Email on file</b><small>{email}</small></div><em>Registered</em></div><p class="fine-print">Email verification status is not currently provided by the account system.</p></div>
        {:else if active === 'transactions'}
          <div class="settings-card"><h3>Wallet activity</h3><p class="card-help">Recent administrator wallet adjustments for your account.</p>
            {#if transactionHistory.length}
              <div class="activity-list">
                {#each transactionHistory as tx}
                  <div class="activity-row"><div><b>{tx.action}</b><small>{tx.createdAt ? new Date(tx.createdAt).toLocaleString() : '—'}</small></div><strong>{tx.action === 'subtract' ? '−' : '+'}{''
        {/if}
      </section>
      <aside class="settings-aside"><div class="aside-card"><div class="aside-orb">F<span>.</span></div><b>YOUR FUTURE ACCOUNT</b><p>One place to manage your details, preferences and account security.</p><div class="aside-line"></div><small>FUTURE · ACCOUNT CENTER</small></div></aside>
    </div>
    <footer class="settings-footer"><span>FUTURE<span>.</span></span><span>ACCOUNT SETTINGS</span></footer>
  </main>
</div>

<style>
:global(body){background:#070d18;color:#f4efff}
.settings-shell{min-height:100vh;background:radial-gradient(ellipse at 82% 0%,#123d6c55,transparent 38%),#070d18}
.settings-side{position:fixed;inset:0 auto 0 0;width:255px;padding:30px 18px;background:#081321;border-right:1px solid #17304b;display:flex;flex-direction:column;z-index:5}
.brand{font-size:25px;font-weight:950;letter-spacing:-1.5px;color:#fff;text-decoration:none}.brand span,.settings-header h1 span,.settings-footer>span:first-child span{color:#65baff}
.side-caption{margin:54px 0 12px 12px;color:#6385a6;font-size:9px;font-weight:900;letter-spacing:1.8px}.back-link{padding:12px;color:#9bb9d1;text-decoration:none;font-size:13px}.back-link span{margin-left:8px}.section-caption{margin-top:33px}
.settings-nav{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border:1px solid transparent;border-radius:10px;background:transparent;color:#9bb9d1;text-align:left;font-size:12px;font-weight:650;margin:2px 0}.settings-nav:hover,.settings-nav.chosen{background:#102b45;border-color:#24496a;color:#e8f6ff}.nav-icon{width:20px;text-align:center;color:#83ceff;font-size:16px}.nav-arrow{margin-left:auto;color:#7da4c4}.side-bottom{margin-top:auto;padding:13px 8px;color:#6c849a;font-size:8px;letter-spacing:1.2px}.online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#65baff;box-shadow:0 0 12px #65baff;margin-right:8px}
.settings-main{margin-left:255px;padding:0 42px;max-width:1600px}.settings-header{min-height:155px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1a3048}.eyebrow{font-size:9px;color:#65baff;letter-spacing:1.8px;font-weight:900}.settings-header h1{font-size:38px;letter-spacing:-1.8px;margin:9px 0 4px}.settings-header p{font-size:12px;color:#8ca8c1;margin:0}.profile-pill{display:flex;align-items:center;gap:9px;border:1px solid #24415d;border-radius:30px;padding:7px 12px;color:#c3d9eb;text-decoration:none;font-size:10px}.avatar{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#173957;color:#bde6ff;font-weight:900}
.settings-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:26px;padding:34px 0;max-width:1050px}.settings-content{min-width:0}.section-heading{display:flex;align-items:center;gap:14px;margin-bottom:22px}.section-icon{width:43px;height:43px;border-radius:12px;display:grid;place-items:center;background:#123653;border:1px solid #285579;color:#83ceff;font-size:20px}.section-heading h2{margin:0;font-size:19px}.section-heading p{margin:5px 0 0;color:#8ca8c1;font-size:11px}.settings-card,.aside-card{border:1px solid #1c3a56;border-radius:15px;background:linear-gradient(145deg,#0d1928,#0b1726);padding:23px;box-shadow:0 12px 35px #0003}.settings-card h3{font-size:14px;margin:0 0 6px}.card-help{color:#8ca8c1;font-size:11px;line-height:1.7;margin:0 0 20px}.detail-row{display:flex;align-items:center;justify-content:space-between;padding:17px 0;border-top:1px solid #2a2233}.detail-row small,.field-label{display:block;color:#7896b0;font-size:8px;font-weight:850;letter-spacing:1.3px;margin-bottom:7px}.detail-row b{font-size:12px;color:#eaf6ff}.status-tag{border:1px solid #285579;background:#102b45;color:#83ceff;border-radius:20px;padding:5px 9px;font-size:9px}
.field-label{margin-top:18px}.settings-card input:not([type=checkbox]),.settings-card select{width:100%;height:44px;padding:0 12px;border:1px solid #294965;border-radius:9px;background:#081522;color:#eee8f7;outline:none}.settings-card input:focus,.settings-card select:focus{border-color:#55b8ff}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 0;border-top:1px solid #2a2233;margin-top:17px}.toggle-row b,.toggle-row small{display:block}.toggle-row b{font-size:11px}.toggle-row small{font-size:10px;color:#8ca8c1;margin-top:5px}.toggle-row input{accent-color:#65baff;width:18px;height:18px}.save-btn{display:flex;justify-content:center;align-items:center;gap:18px;width:100%;margin-top:22px;padding:13px;border:0;border-radius:9px;background:linear-gradient(100deg,#8bd1ff,#258de5);color:#061729;font-size:11px;font-weight:900}.save-btn:disabled{opacity:.6}.save-btn span{font-size:16px}
.empty-state{min-height:180px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #24415d;border-radius:12px;color:#83ceff}.empty-state>span{font-size:27px;margin-bottom:12px}.empty-state b{font-size:12px;color:#e5f3ff}.empty-state small{font-size:10px;color:#8ca8c1;margin-top:6px}.verification-panel{display:flex;align-items:center;gap:12px;padding:15px;border:1px solid #24496a;background:#102b45;border-radius:11px}.verification-panel>span{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:#17466b;color:#bde6ff}.verification-panel b,.verification-panel small{display:block}.verification-panel b{font-size:11px}.verification-panel small{font-size:10px;color:#8ca8c1;margin-top:4px}.verification-panel em{margin-left:auto;font-size:9px;color:#83ceff;font-style:normal}.fine-print{font-size:9px;color:#6c849a;margin-top:13px}.notice{padding:11px 13px;border:1px solid #285579;border-radius:9px;background:#102b45;color:#c7eaff;font-size:11px;margin-bottom:15px}
.aside-card{position:sticky;top:25px;text-align:center;padding:22px 18px}.aside-orb{width:100px;height:100px;margin:3px auto 18px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#e3f6ff,#369be8 42%,#124a78 76%);box-shadow:0 0 45px #55b8ff44;color:#071a2b;font-size:42px;font-weight:950}.aside-orb span{color:#fff}.aside-card>b{font-size:9px;letter-spacing:1.3px}.aside-card p{font-size:10px;line-height:1.8;color:#8ca8c1}.aside-line{height:1px;background:#30263b;margin:17px 0}.aside-card>small{font-size:8px;color:#786c83;letter-spacing:1px}.settings-footer{display:flex;justify-content:space-between;border-top:1px solid #1a3048;padding:22px 0;color:#756a80;font-size:8px;letter-spacing:1.2px}.settings-footer>span:first-child{font-size:15px;font-weight:950;color:#fff}
@media(max-width:950px){.settings-layout{grid-template-columns:1fr}.settings-aside{display:none}}
@media(max-width:700px){.settings-side{position:static;width:auto;padding:16px 15px 10px;border-right:0;border-bottom:1px solid #17304b}.settings-side .brand{margin-bottom:10px}.side-caption{display:none}.back-link{padding:8px 2px}.settings-side .section-caption{display:none}.settings-nav{display:inline-flex;width:auto;padding:9px 11px;margin:5px 3px 0 0;font-size:10px}.nav-icon{width:auto}.nav-arrow,.side-bottom{display:none}.settings-main{margin:0;padding:0 17px}.settings-header{min-height:130px}.settings-header h1{font-size:30px}.settings-header p{max-width:210px;line-height:1.6}.profile-pill{max-width:145px}.profile-pill>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.settings-layout{padding:23px 0}.settings-card{padding:18px}.section-heading h2{font-size:17px}}
</style>
 + Number(tx.amount || 0).toFixed(2)}</strong></div>{/each}</div>
            {:else}<div class="empty-state"><span>↕</span><b>No wallet adjustments yet</b><small>Administrative wallet changes will appear here.</small></div>{/if}
          </div>
        {/if}
      </section>
      <aside class="settings-aside"><div class="aside-card"><div class="aside-orb">F<span>.</span></div><b>YOUR FUTURE ACCOUNT</b><p>One place to manage your details, preferences and account security.</p><div class="aside-line"></div><small>FUTURE · ACCOUNT CENTER</small></div></aside>
    </div>
    <footer class="settings-footer"><span>FUTURE<span>.</span></span><span>ACCOUNT SETTINGS</span></footer>
  </main>
</div>

<style>
:global(body){background:#070d18;color:#f4efff}
.settings-shell{min-height:100vh;background:radial-gradient(ellipse at 82% 0%,#123d6c55,transparent 38%),#070d18}
.settings-side{position:fixed;inset:0 auto 0 0;width:255px;padding:30px 18px;background:#081321;border-right:1px solid #17304b;display:flex;flex-direction:column;z-index:5}
.brand{font-size:25px;font-weight:950;letter-spacing:-1.5px;color:#fff;text-decoration:none}.brand span,.settings-header h1 span,.settings-footer>span:first-child span{color:#65baff}
.side-caption{margin:54px 0 12px 12px;color:#6385a6;font-size:9px;font-weight:900;letter-spacing:1.8px}.back-link{padding:12px;color:#9bb9d1;text-decoration:none;font-size:13px}.back-link span{margin-left:8px}.section-caption{margin-top:33px}
.settings-nav{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border:1px solid transparent;border-radius:10px;background:transparent;color:#9bb9d1;text-align:left;font-size:12px;font-weight:650;margin:2px 0}.settings-nav:hover,.settings-nav.chosen{background:#102b45;border-color:#24496a;color:#e8f6ff}.nav-icon{width:20px;text-align:center;color:#83ceff;font-size:16px}.nav-arrow{margin-left:auto;color:#7da4c4}.side-bottom{margin-top:auto;padding:13px 8px;color:#6c849a;font-size:8px;letter-spacing:1.2px}.online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#65baff;box-shadow:0 0 12px #65baff;margin-right:8px}
.settings-main{margin-left:255px;padding:0 42px;max-width:1600px}.settings-header{min-height:155px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1a3048}.eyebrow{font-size:9px;color:#65baff;letter-spacing:1.8px;font-weight:900}.settings-header h1{font-size:38px;letter-spacing:-1.8px;margin:9px 0 4px}.settings-header p{font-size:12px;color:#8ca8c1;margin:0}.profile-pill{display:flex;align-items:center;gap:9px;border:1px solid #24415d;border-radius:30px;padding:7px 12px;color:#c3d9eb;text-decoration:none;font-size:10px}.avatar{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#173957;color:#bde6ff;font-weight:900}
.settings-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:26px;padding:34px 0;max-width:1050px}.settings-content{min-width:0}.section-heading{display:flex;align-items:center;gap:14px;margin-bottom:22px}.section-icon{width:43px;height:43px;border-radius:12px;display:grid;place-items:center;background:#123653;border:1px solid #285579;color:#83ceff;font-size:20px}.section-heading h2{margin:0;font-size:19px}.section-heading p{margin:5px 0 0;color:#8ca8c1;font-size:11px}.settings-card,.aside-card{border:1px solid #1c3a56;border-radius:15px;background:linear-gradient(145deg,#0d1928,#0b1726);padding:23px;box-shadow:0 12px 35px #0003}.settings-card h3{font-size:14px;margin:0 0 6px}.card-help{color:#8ca8c1;font-size:11px;line-height:1.7;margin:0 0 20px}.detail-row{display:flex;align-items:center;justify-content:space-between;padding:17px 0;border-top:1px solid #2a2233}.detail-row small,.field-label{display:block;color:#7896b0;font-size:8px;font-weight:850;letter-spacing:1.3px;margin-bottom:7px}.detail-row b{font-size:12px;color:#eaf6ff}.status-tag{border:1px solid #285579;background:#102b45;color:#83ceff;border-radius:20px;padding:5px 9px;font-size:9px}
.field-label{margin-top:18px}.settings-card input:not([type=checkbox]),.settings-card select{width:100%;height:44px;padding:0 12px;border:1px solid #294965;border-radius:9px;background:#081522;color:#eee8f7;outline:none}.settings-card input:focus,.settings-card select:focus{border-color:#55b8ff}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 0;border-top:1px solid #2a2233;margin-top:17px}.toggle-row b,.toggle-row small{display:block}.toggle-row b{font-size:11px}.toggle-row small{font-size:10px;color:#8ca8c1;margin-top:5px}.toggle-row input{accent-color:#65baff;width:18px;height:18px}.save-btn{display:flex;justify-content:center;align-items:center;gap:18px;width:100%;margin-top:22px;padding:13px;border:0;border-radius:9px;background:linear-gradient(100deg,#8bd1ff,#258de5);color:#061729;font-size:11px;font-weight:900}.save-btn:disabled{opacity:.6}.save-btn span{font-size:16px}
.empty-state{min-height:180px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #24415d;border-radius:12px;color:#83ceff}.empty-state>span{font-size:27px;margin-bottom:12px}.empty-state b{font-size:12px;color:#e5f3ff}.empty-state small{font-size:10px;color:#8ca8c1;margin-top:6px}.verification-panel{display:flex;align-items:center;gap:12px;padding:15px;border:1px solid #24496a;background:#102b45;border-radius:11px}.verification-panel>span{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:#17466b;color:#bde6ff}.verification-panel b,.verification-panel small{display:block}.verification-panel b{font-size:11px}.verification-panel small{font-size:10px;color:#8ca8c1;margin-top:4px}.verification-panel em{margin-left:auto;font-size:9px;color:#83ceff;font-style:normal}.fine-print{font-size:9px;color:#6c849a;margin-top:13px}.notice{padding:11px 13px;border:1px solid #285579;border-radius:9px;background:#102b45;color:#c7eaff;font-size:11px;margin-bottom:15px}
.aside-card{position:sticky;top:25px;text-align:center;padding:22px 18px}.aside-orb{width:100px;height:100px;margin:3px auto 18px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#e3f6ff,#369be8 42%,#124a78 76%);box-shadow:0 0 45px #55b8ff44;color:#071a2b;font-size:42px;font-weight:950}.aside-orb span{color:#fff}.aside-card>b{font-size:9px;letter-spacing:1.3px}.aside-card p{font-size:10px;line-height:1.8;color:#8ca8c1}.aside-line{height:1px;background:#30263b;margin:17px 0}.aside-card>small{font-size:8px;color:#786c83;letter-spacing:1px}.settings-footer{display:flex;justify-content:space-between;border-top:1px solid #1a3048;padding:22px 0;color:#756a80;font-size:8px;letter-spacing:1.2px}.settings-footer>span:first-child{font-size:15px;font-weight:950;color:#fff}
@media(max-width:950px){.settings-layout{grid-template-columns:1fr}.settings-aside{display:none}}
@media(max-width:700px){.settings-side{position:static;width:auto;padding:16px 15px 10px;border-right:0;border-bottom:1px solid #17304b}.settings-side .brand{margin-bottom:10px}.side-caption{display:none}.back-link{padding:8px 2px}.settings-side .section-caption{display:none}.settings-nav{display:inline-flex;width:auto;padding:9px 11px;margin:5px 3px 0 0;font-size:10px}.nav-icon{width:auto}.nav-arrow,.side-bottom{display:none}.settings-main{margin:0;padding:0 17px}.settings-header{min-height:130px}.settings-header h1{font-size:30px}.settings-header p{max-width:210px;line-height:1.6}.profile-pill{max-width:145px}.profile-pill>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.settings-layout{padding:23px 0}.settings-card{padding:18px}.section-heading h2{font-size:17px}}
</style>

<style>
.settings-content{animation:settingsReveal .28s ease both}.settings-card,.settings-nav,.section-icon,.save-btn{transition:transform .2s ease,border-color .2s ease,background .2s ease,box-shadow .2s ease}.settings-card:hover{border-color:#2c638b;box-shadow:0 16px 42px #0005}.settings-nav:hover{transform:translateX(3px)}.settings-nav.chosen{box-shadow:inset 3px 0 #70caff,0 7px 20px #0002}.save-btn:hover{transform:translateY(-2px);box-shadow:0 8px 25px #258de544}.activity-list{display:flex;flex-direction:column}.activity-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-top:1px solid #24415d}.activity-row b,.activity-row small{display:block}.activity-row b{font-size:11px;text-transform:capitalize}.activity-row small{font-size:9px;color:#829fb6;margin-top:5px}.activity-row strong{font-size:12px;color:#9bdcff}@keyframes settingsReveal{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
</style> + Number(tx.amount || 0).toFixed(2)}</strong></div>
                {/each}
              </div>
            {:else}
              <div class="empty-state"><span>↕</span><b>No wallet adjustments yet</b><small>Administrative wallet changes will appear here.</small></div>
            {/if}'
        {/if}
      </section>
      <aside class="settings-aside"><div class="aside-card"><div class="aside-orb">F<span>.</span></div><b>YOUR FUTURE ACCOUNT</b><p>One place to manage your details, preferences and account security.</p><div class="aside-line"></div><small>FUTURE · ACCOUNT CENTER</small></div></aside>
    </div>
    <footer class="settings-footer"><span>FUTURE<span>.</span></span><span>ACCOUNT SETTINGS</span></footer>
  </main>
</div>

<style>
:global(body){background:#070d18;color:#f4efff}
.settings-shell{min-height:100vh;background:radial-gradient(ellipse at 82% 0%,#123d6c55,transparent 38%),#070d18}
.settings-side{position:fixed;inset:0 auto 0 0;width:255px;padding:30px 18px;background:#081321;border-right:1px solid #17304b;display:flex;flex-direction:column;z-index:5}
.brand{font-size:25px;font-weight:950;letter-spacing:-1.5px;color:#fff;text-decoration:none}.brand span,.settings-header h1 span,.settings-footer>span:first-child span{color:#65baff}
.side-caption{margin:54px 0 12px 12px;color:#6385a6;font-size:9px;font-weight:900;letter-spacing:1.8px}.back-link{padding:12px;color:#9bb9d1;text-decoration:none;font-size:13px}.back-link span{margin-left:8px}.section-caption{margin-top:33px}
.settings-nav{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border:1px solid transparent;border-radius:10px;background:transparent;color:#9bb9d1;text-align:left;font-size:12px;font-weight:650;margin:2px 0}.settings-nav:hover,.settings-nav.chosen{background:#102b45;border-color:#24496a;color:#e8f6ff}.nav-icon{width:20px;text-align:center;color:#83ceff;font-size:16px}.nav-arrow{margin-left:auto;color:#7da4c4}.side-bottom{margin-top:auto;padding:13px 8px;color:#6c849a;font-size:8px;letter-spacing:1.2px}.online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#65baff;box-shadow:0 0 12px #65baff;margin-right:8px}
.settings-main{margin-left:255px;padding:0 42px;max-width:1600px}.settings-header{min-height:155px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1a3048}.eyebrow{font-size:9px;color:#65baff;letter-spacing:1.8px;font-weight:900}.settings-header h1{font-size:38px;letter-spacing:-1.8px;margin:9px 0 4px}.settings-header p{font-size:12px;color:#8ca8c1;margin:0}.profile-pill{display:flex;align-items:center;gap:9px;border:1px solid #24415d;border-radius:30px;padding:7px 12px;color:#c3d9eb;text-decoration:none;font-size:10px}.avatar{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#173957;color:#bde6ff;font-weight:900}
.settings-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:26px;padding:34px 0;max-width:1050px}.settings-content{min-width:0}.section-heading{display:flex;align-items:center;gap:14px;margin-bottom:22px}.section-icon{width:43px;height:43px;border-radius:12px;display:grid;place-items:center;background:#123653;border:1px solid #285579;color:#83ceff;font-size:20px}.section-heading h2{margin:0;font-size:19px}.section-heading p{margin:5px 0 0;color:#8ca8c1;font-size:11px}.settings-card,.aside-card{border:1px solid #1c3a56;border-radius:15px;background:linear-gradient(145deg,#0d1928,#0b1726);padding:23px;box-shadow:0 12px 35px #0003}.settings-card h3{font-size:14px;margin:0 0 6px}.card-help{color:#8ca8c1;font-size:11px;line-height:1.7;margin:0 0 20px}.detail-row{display:flex;align-items:center;justify-content:space-between;padding:17px 0;border-top:1px solid #2a2233}.detail-row small,.field-label{display:block;color:#7896b0;font-size:8px;font-weight:850;letter-spacing:1.3px;margin-bottom:7px}.detail-row b{font-size:12px;color:#eaf6ff}.status-tag{border:1px solid #285579;background:#102b45;color:#83ceff;border-radius:20px;padding:5px 9px;font-size:9px}
.field-label{margin-top:18px}.settings-card input:not([type=checkbox]),.settings-card select{width:100%;height:44px;padding:0 12px;border:1px solid #294965;border-radius:9px;background:#081522;color:#eee8f7;outline:none}.settings-card input:focus,.settings-card select:focus{border-color:#55b8ff}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 0;border-top:1px solid #2a2233;margin-top:17px}.toggle-row b,.toggle-row small{display:block}.toggle-row b{font-size:11px}.toggle-row small{font-size:10px;color:#8ca8c1;margin-top:5px}.toggle-row input{accent-color:#65baff;width:18px;height:18px}.save-btn{display:flex;justify-content:center;align-items:center;gap:18px;width:100%;margin-top:22px;padding:13px;border:0;border-radius:9px;background:linear-gradient(100deg,#8bd1ff,#258de5);color:#061729;font-size:11px;font-weight:900}.save-btn:disabled{opacity:.6}.save-btn span{font-size:16px}
.empty-state{min-height:180px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #24415d;border-radius:12px;color:#83ceff}.empty-state>span{font-size:27px;margin-bottom:12px}.empty-state b{font-size:12px;color:#e5f3ff}.empty-state small{font-size:10px;color:#8ca8c1;margin-top:6px}.verification-panel{display:flex;align-items:center;gap:12px;padding:15px;border:1px solid #24496a;background:#102b45;border-radius:11px}.verification-panel>span{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:#17466b;color:#bde6ff}.verification-panel b,.verification-panel small{display:block}.verification-panel b{font-size:11px}.verification-panel small{font-size:10px;color:#8ca8c1;margin-top:4px}.verification-panel em{margin-left:auto;font-size:9px;color:#83ceff;font-style:normal}.fine-print{font-size:9px;color:#6c849a;margin-top:13px}.notice{padding:11px 13px;border:1px solid #285579;border-radius:9px;background:#102b45;color:#c7eaff;font-size:11px;margin-bottom:15px}
.aside-card{position:sticky;top:25px;text-align:center;padding:22px 18px}.aside-orb{width:100px;height:100px;margin:3px auto 18px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#e3f6ff,#369be8 42%,#124a78 76%);box-shadow:0 0 45px #55b8ff44;color:#071a2b;font-size:42px;font-weight:950}.aside-orb span{color:#fff}.aside-card>b{font-size:9px;letter-spacing:1.3px}.aside-card p{font-size:10px;line-height:1.8;color:#8ca8c1}.aside-line{height:1px;background:#30263b;margin:17px 0}.aside-card>small{font-size:8px;color:#786c83;letter-spacing:1px}.settings-footer{display:flex;justify-content:space-between;border-top:1px solid #1a3048;padding:22px 0;color:#756a80;font-size:8px;letter-spacing:1.2px}.settings-footer>span:first-child{font-size:15px;font-weight:950;color:#fff}
@media(max-width:950px){.settings-layout{grid-template-columns:1fr}.settings-aside{display:none}}
@media(max-width:700px){.settings-side{position:static;width:auto;padding:16px 15px 10px;border-right:0;border-bottom:1px solid #17304b}.settings-side .brand{margin-bottom:10px}.side-caption{display:none}.back-link{padding:8px 2px}.settings-side .section-caption{display:none}.settings-nav{display:inline-flex;width:auto;padding:9px 11px;margin:5px 3px 0 0;font-size:10px}.nav-icon{width:auto}.nav-arrow,.side-bottom{display:none}.settings-main{margin:0;padding:0 17px}.settings-header{min-height:130px}.settings-header h1{font-size:30px}.settings-header p{max-width:210px;line-height:1.6}.profile-pill{max-width:145px}.profile-pill>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.settings-layout{padding:23px 0}.settings-card{padding:18px}.section-heading h2{font-size:17px}}
</style>
 + Number(tx.amount || 0).toFixed(2)}</strong></div>{/each}</div>
            {:else}<div class="empty-state"><span>↕</span><b>No wallet adjustments yet</b><small>Administrative wallet changes will appear here.</small></div>{/if}
          </div>
        {/if}
      </section>
      <aside class="settings-aside"><div class="aside-card"><div class="aside-orb">F<span>.</span></div><b>YOUR FUTURE ACCOUNT</b><p>One place to manage your details, preferences and account security.</p><div class="aside-line"></div><small>FUTURE · ACCOUNT CENTER</small></div></aside>
    </div>
    <footer class="settings-footer"><span>FUTURE<span>.</span></span><span>ACCOUNT SETTINGS</span></footer>
  </main>
</div>

<style>
:global(body){background:#070d18;color:#f4efff}
.settings-shell{min-height:100vh;background:radial-gradient(ellipse at 82% 0%,#123d6c55,transparent 38%),#070d18}
.settings-side{position:fixed;inset:0 auto 0 0;width:255px;padding:30px 18px;background:#081321;border-right:1px solid #17304b;display:flex;flex-direction:column;z-index:5}
.brand{font-size:25px;font-weight:950;letter-spacing:-1.5px;color:#fff;text-decoration:none}.brand span,.settings-header h1 span,.settings-footer>span:first-child span{color:#65baff}
.side-caption{margin:54px 0 12px 12px;color:#6385a6;font-size:9px;font-weight:900;letter-spacing:1.8px}.back-link{padding:12px;color:#9bb9d1;text-decoration:none;font-size:13px}.back-link span{margin-left:8px}.section-caption{margin-top:33px}
.settings-nav{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border:1px solid transparent;border-radius:10px;background:transparent;color:#9bb9d1;text-align:left;font-size:12px;font-weight:650;margin:2px 0}.settings-nav:hover,.settings-nav.chosen{background:#102b45;border-color:#24496a;color:#e8f6ff}.nav-icon{width:20px;text-align:center;color:#83ceff;font-size:16px}.nav-arrow{margin-left:auto;color:#7da4c4}.side-bottom{margin-top:auto;padding:13px 8px;color:#6c849a;font-size:8px;letter-spacing:1.2px}.online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#65baff;box-shadow:0 0 12px #65baff;margin-right:8px}
.settings-main{margin-left:255px;padding:0 42px;max-width:1600px}.settings-header{min-height:155px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1a3048}.eyebrow{font-size:9px;color:#65baff;letter-spacing:1.8px;font-weight:900}.settings-header h1{font-size:38px;letter-spacing:-1.8px;margin:9px 0 4px}.settings-header p{font-size:12px;color:#8ca8c1;margin:0}.profile-pill{display:flex;align-items:center;gap:9px;border:1px solid #24415d;border-radius:30px;padding:7px 12px;color:#c3d9eb;text-decoration:none;font-size:10px}.avatar{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#173957;color:#bde6ff;font-weight:900}
.settings-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:26px;padding:34px 0;max-width:1050px}.settings-content{min-width:0}.section-heading{display:flex;align-items:center;gap:14px;margin-bottom:22px}.section-icon{width:43px;height:43px;border-radius:12px;display:grid;place-items:center;background:#123653;border:1px solid #285579;color:#83ceff;font-size:20px}.section-heading h2{margin:0;font-size:19px}.section-heading p{margin:5px 0 0;color:#8ca8c1;font-size:11px}.settings-card,.aside-card{border:1px solid #1c3a56;border-radius:15px;background:linear-gradient(145deg,#0d1928,#0b1726);padding:23px;box-shadow:0 12px 35px #0003}.settings-card h3{font-size:14px;margin:0 0 6px}.card-help{color:#8ca8c1;font-size:11px;line-height:1.7;margin:0 0 20px}.detail-row{display:flex;align-items:center;justify-content:space-between;padding:17px 0;border-top:1px solid #2a2233}.detail-row small,.field-label{display:block;color:#7896b0;font-size:8px;font-weight:850;letter-spacing:1.3px;margin-bottom:7px}.detail-row b{font-size:12px;color:#eaf6ff}.status-tag{border:1px solid #285579;background:#102b45;color:#83ceff;border-radius:20px;padding:5px 9px;font-size:9px}
.field-label{margin-top:18px}.settings-card input:not([type=checkbox]),.settings-card select{width:100%;height:44px;padding:0 12px;border:1px solid #294965;border-radius:9px;background:#081522;color:#eee8f7;outline:none}.settings-card input:focus,.settings-card select:focus{border-color:#55b8ff}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 0;border-top:1px solid #2a2233;margin-top:17px}.toggle-row b,.toggle-row small{display:block}.toggle-row b{font-size:11px}.toggle-row small{font-size:10px;color:#8ca8c1;margin-top:5px}.toggle-row input{accent-color:#65baff;width:18px;height:18px}.save-btn{display:flex;justify-content:center;align-items:center;gap:18px;width:100%;margin-top:22px;padding:13px;border:0;border-radius:9px;background:linear-gradient(100deg,#8bd1ff,#258de5);color:#061729;font-size:11px;font-weight:900}.save-btn:disabled{opacity:.6}.save-btn span{font-size:16px}
.empty-state{min-height:180px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #24415d;border-radius:12px;color:#83ceff}.empty-state>span{font-size:27px;margin-bottom:12px}.empty-state b{font-size:12px;color:#e5f3ff}.empty-state small{font-size:10px;color:#8ca8c1;margin-top:6px}.verification-panel{display:flex;align-items:center;gap:12px;padding:15px;border:1px solid #24496a;background:#102b45;border-radius:11px}.verification-panel>span{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:#17466b;color:#bde6ff}.verification-panel b,.verification-panel small{display:block}.verification-panel b{font-size:11px}.verification-panel small{font-size:10px;color:#8ca8c1;margin-top:4px}.verification-panel em{margin-left:auto;font-size:9px;color:#83ceff;font-style:normal}.fine-print{font-size:9px;color:#6c849a;margin-top:13px}.notice{padding:11px 13px;border:1px solid #285579;border-radius:9px;background:#102b45;color:#c7eaff;font-size:11px;margin-bottom:15px}
.aside-card{position:sticky;top:25px;text-align:center;padding:22px 18px}.aside-orb{width:100px;height:100px;margin:3px auto 18px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#e3f6ff,#369be8 42%,#124a78 76%);box-shadow:0 0 45px #55b8ff44;color:#071a2b;font-size:42px;font-weight:950}.aside-orb span{color:#fff}.aside-card>b{font-size:9px;letter-spacing:1.3px}.aside-card p{font-size:10px;line-height:1.8;color:#8ca8c1}.aside-line{height:1px;background:#30263b;margin:17px 0}.aside-card>small{font-size:8px;color:#786c83;letter-spacing:1px}.settings-footer{display:flex;justify-content:space-between;border-top:1px solid #1a3048;padding:22px 0;color:#756a80;font-size:8px;letter-spacing:1.2px}.settings-footer>span:first-child{font-size:15px;font-weight:950;color:#fff}
@media(max-width:950px){.settings-layout{grid-template-columns:1fr}.settings-aside{display:none}}
@media(max-width:700px){.settings-side{position:static;width:auto;padding:16px 15px 10px;border-right:0;border-bottom:1px solid #17304b}.settings-side .brand{margin-bottom:10px}.side-caption{display:none}.back-link{padding:8px 2px}.settings-side .section-caption{display:none}.settings-nav{display:inline-flex;width:auto;padding:9px 11px;margin:5px 3px 0 0;font-size:10px}.nav-icon{width:auto}.nav-arrow,.side-bottom{display:none}.settings-main{margin:0;padding:0 17px}.settings-header{min-height:130px}.settings-header h1{font-size:30px}.settings-header p{max-width:210px;line-height:1.6}.profile-pill{max-width:145px}.profile-pill>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.settings-layout{padding:23px 0}.settings-card{padding:18px}.section-heading h2{font-size:17px}}
</style>

<style>
.settings-content{animation:settingsReveal .28s ease both}.settings-card,.settings-nav,.section-icon,.save-btn{transition:transform .2s ease,border-color .2s ease,background .2s ease,box-shadow .2s ease}.settings-card:hover{border-color:#2c638b;box-shadow:0 16px 42px #0005}.settings-nav:hover{transform:translateX(3px)}.settings-nav.chosen{box-shadow:inset 3px 0 #70caff,0 7px 20px #0002}.save-btn:hover{transform:translateY(-2px);box-shadow:0 8px 25px #258de544}.activity-list{display:flex;flex-direction:column}.activity-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-top:1px solid #24415d}.activity-row b,.activity-row small{display:block}.activity-row b{font-size:11px;text-transform:capitalize}.activity-row small{font-size:9px;color:#829fb6;margin-top:5px}.activity-row strong{font-size:12px;color:#9bdcff}@keyframes settingsReveal{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
</style>