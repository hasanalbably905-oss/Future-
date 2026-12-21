<script>
  import { onMount } from 'svelte';
  let active = 'account', email = '—', joined = '—', isVip = false;
  let language = 'English', sounds = true, showActivity = false, theme = 'Dark', currency = 'USD', hideRestricted = true;
  let currentPassword = '', newPassword = '', confirmPassword = '';
  let notice = '', busy = false;
  const sections = [
    {id:'account',icon:'◉',name:'Account Details',desc:'Profile details and membership'},
    {id:'statistics',icon:'▥',name:'Statistics',desc:'Your account overview'},
    {id:'preferences',icon:'⚙',name:'Preferences',desc:'Personalize your Future experience'},
    {id:'privacy',icon:'◇',name:'Privacy',desc:'Manage your activity visibility'},
    {id:'security',icon:'⌑',name:'Security',desc:'Password and account protection'},
    {id:'verification',icon:'✓',name:'Verification',desc:'Account verification status'},
  ];
  onMount(async () => {
    try {
      const me = await fetch('/api/me',{cache:'no-store'});
      if (!me.ok) { location.href='/'; return; }
      const data = await me.json();
      email = data.email || '—';
      joined = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '—';
      isVip = !!data.isVip;
    } catch {}
    try {
      const saved = JSON.parse(localStorage.getItem('future-preferences') || '{}');
      language = saved.language || 'English';
      sounds = saved.sounds !== false;
      showActivity = saved.showActivity === true;
      theme = saved.theme || 'Dark';
      currency = saved.currency || 'USD';
      hideRestricted = saved.hideRestricted !== false;
          } catch {}
  });
  function savePreferences() {
    localStorage.setItem('future-preferences',JSON.stringify({language,sounds,showActivity,theme,currency,hideRestricted}));
    notice='Your preferences were saved on this device.';
  }
  async function changePassword(event) {
    event.preventDefault(); notice='';
    if (newPassword.length<8 || newPassword.length>128) {notice='Password must be 8–128 characters.';return;}
    if (newPassword!==confirmPassword) {notice='Passwords do not match.';return;}
    busy=true;
    try {
      const response=await fetch('/api/account/password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currentPassword,newPassword})});
      const result=await response.json().catch(()=>({}));
      notice=response.ok?'Password updated successfully.':(result.error||'Could not update password.');
      if(response.ok){currentPassword='';newPassword='';confirmPassword='';}
    } catch {notice='Could not connect. Please try again.';}
    finally {busy=false;}
  }
  const money = n => '$'+Number(n||0).toFixed(2);
</script>

<svelte:head><title>Settings — Future</title><meta name="description" content="Manage your Future account settings."/></svelte:head>
<div class="settings-shell">
  <aside class="settings-side">
    <a class="brand" href="/">FUTURE</a>
    <div class="side-caption">ACCOUNT CENTER</div>
    <a class="back-link" href="/">← Back to lobby</a>
    <div class="side-caption section-caption">YOUR SETTINGS</div>
    {#each sections as item}
      <button class:chosen={active===item.id} class="settings-nav" onclick={()=>{active=item.id;notice='';}}>
        <span class="nav-icon">{item.icon}</span><span>{item.name}</span><span class="nav-arrow">›</span>
      </button>
    {/each}
    <div class="side-bottom"><span class="online-dot"></span> FUTURE ACCOUNT CENTER</div>
  </aside>
  <main class="settings-main">
    <header class="settings-header">
      <div><div class="eyebrow">FUTURE / ACCOUNT</div><h1>Settings<span>.</span></h1><p>Manage your account and personalize your experience.</p></div>
      <a class="profile-pill" href="/account"><span class="avatar">{email.slice(0,1).toUpperCase()}</span><span>{email}</span></a>
    </header>
    <div class="settings-layout">
      <section class="settings-content">
        {#each sections as item}
          {#if active===item.id}<div class="section-heading"><div class="section-icon">{item.icon}</div><div><h2>{item.name}</h2><p>{item.desc}</p></div></div>{/if}
        {/each}
        {#if notice}<div class="notice">{notice}</div>{/if}
        {#if active==='account'}
          <div class="settings-card"><h3>Profile information</h3><p class="card-help">Your registered account information.</p>
            <div class="detail-row"><div><small>EMAIL ADDRESS</small><b>{email}</b></div><span class="status-tag">On file</span></div>
            <div class="detail-row"><div><small>MEMBER SINCE</small><b>{joined}</b></div></div>
            <div class="detail-row"><div><small>ACCOUNT TYPE</small><b>{isVip?'Future VIP':'Future Player'}</b></div><span class="status-tag">{isVip?' VIP':'Active'}</span></div>
            {#if isVip}<div class="vip-note"> VIP membership is active. Your private member area and administrator tools are enabled.</div>{/if}
            <a class="account-link" href="/account">Open account dashboard ↗</a>
          </div>
        {:else if active==='preferences'}
          <div class="settings-card"><h3>Preferences</h3><p class="card-help">Customize the appearance and display of your Future account.</p>
            <label class="field-label" for="theme">THEME</label><select id="theme" bind:value={theme}><option>Dark</option><option>Light</option><option>System</option></select>
            <label class="field-label" for="currency">DISPLAY CURRENCY</label><select id="currency" bind:value={currency}><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="IQD">IQD — Iraqi Dinar</option></select>
            <label class="field-label" for="language">LANGUAGE</label><select id="language" bind:value={language}><option>English</option><option>العربية</option></select>
            <div class="toggle-row"><div><b>Hide restricted content</b><small>Hide games unavailable in your region.</small></div><input type="checkbox" bind:checked={hideRestricted}/></div>
            <div class="toggle-row"><div><b>Game sounds</b><small>Allow sound effects during games.</small></div><input type="checkbox" bind:checked={sounds}/></div>
            <button class="save-btn" onclick={savePreferences}>Save preferences <span>→</span></button>
          </div>
        {:else if active==='privacy'}
          <div class="settings-card"><h3>Privacy controls</h3><p class="card-help">Control whether your activity can be displayed in public areas when supported.</p>
            <div class="toggle-row"><div><b>Show game activity</b><small>Allow your activity to appear publicly where available.</small></div><input type="checkbox" bind:checked={showActivity}/></div>
            <button class="save-btn" onclick={savePreferences}>Save privacy settings <span>→</span></button>
          </div>
        {:else if active==='security'}
          <div class="settings-card"><h3>Change password</h3><p class="card-help">Use a unique password that you do not use elsewhere.</p>
            <form onsubmit={changePassword}>
              <label class="field-label" for="current-pass">CURRENT PASSWORD</label><input id="current-pass" type="password" bind:value={currentPassword} autocomplete="current-password" required/>
              <label class="field-label" for="new-pass">NEW PASSWORD</label><input id="new-pass" type="password" bind:value={newPassword} minlength="8" maxlength="128" autocomplete="new-password" required/>
              <label class="field-label" for="confirm-pass">CONFIRM NEW PASSWORD</label><input id="confirm-pass" type="password" bind:value={confirmPassword} minlength="8" maxlength="128" autocomplete="new-password" required/>
              <button class="save-btn" disabled={busy}>{busy?'Updating…':'Update password'} <span>→</span></button>
            </form>
          </div>
        {:else if active==='verification'}
          <div class="settings-card"><h3>Account verification</h3><p class="card-help">Verification features are not enabled in this demo build.</p>
            <div class="detail-row"><div><small>ACCOUNT STATUS</small><b>Active account</b></div><span class="status-tag">Active</span></div>
            <div class="detail-row"><div><small>IDENTITY CHECK</small><b>Not required for demo credits</b></div></div>
            <div class="detail-row"><div><small>DOCUMENT UPLOADS</small><b>Disabled</b></div></div>
          </div>
        {:else if active==='statistics'}
          <div class="settings-card"><h3>Account statistics</h3><p class="card-help">A summary of the information currently recorded by Future.</p>
            <div class="detail-row"><div><small>MEMBER SINCE</small><b>{joined}</b></div></div>
            <div class="detail-row"><div><small>MEMBERSHIP</small><b>{isVip?'VIP':'Standard player'}</b></div></div>
            <div class="empty-state"><span>▥</span><b>Game statistics are not available yet</b><small>Game-round tracking has not been enabled.</small></div>
          </div>
        {/if}
      </section>
      <aside class="settings-aside"><div class="aside-card"><div class="aside-orb">01</div><b>YOUR FUTURE ACCOUNT</b><p>One place to manage your details, preferences and account security.</p><div class="aside-line"></div><small>FUTURE · ACCOUNT CENTER</small></div></aside>
    </div>
    <footer class="settings-footer"><span>FUTURE</span><span>ACCOUNT SETTINGS</span></footer>
  </main>
</div>

<style>
:global(*){box-sizing:border-box}:global(body){margin:0;background:#0b111b;color:#eef4ef;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.settings-shell{min-height:100vh;background:radial-gradient(ellipse at 75% -10%,#35d7c50c,transparent 34%),#0b111b}
.settings-side{position:fixed;inset:0 auto 0 0;width:248px;padding:28px 17px;background:#0e1723;border-right:1px solid #27384c;display:flex;flex-direction:column;z-index:5}
.brand{font-size:24px;font-weight:950;letter-spacing:-1.5px;color:#f5faf5;text-decoration:none}.brand span,.settings-header h1 span,.settings-footer>span:first-child span{color:#35d7c5}
.side-caption{margin:48px 0 12px 11px;color:#68766b;font-size:9px;font-weight:900;letter-spacing:1.7px}.back-link{padding:12px;color:#a6b1a8;text-decoration:none;font-size:12px;border-radius:8px}.back-link:hover{background:#151d17;color:#8ceee2}.section-caption{margin-top:28px}
.settings-nav{width:100%;display:flex;align-items:center;gap:12px;padding:12px;border:1px solid transparent;border-radius:8px;background:transparent;color:#929e95;text-align:left;font-size:12px;font-weight:650;margin:2px 0;cursor:pointer;transition:background .18s,border-color .18s,color .18s}.settings-nav:hover,.settings-nav.chosen{background:#172017;border-color:#303e2b;color:#eff8eb}.settings-nav.chosen{box-shadow:inset 2px 0 #35d7c5}.nav-icon{width:20px;text-align:center;color:#35d7c5;font-size:16px}.nav-arrow{margin-left:auto;color:#6f7c70}.side-bottom{margin-top:auto;padding:13px 8px;color:#68756b;font-size:8px;letter-spacing:1.2px}.online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#35d7c5;box-shadow:0 0 10px #35d7c566;margin-right:8px}
.settings-main{margin-left:248px;padding:0 42px;max-width:1600px}.settings-header{min-height:150px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #27384c}.eyebrow{font-size:9px;color:#35d7c5;letter-spacing:1.7px;font-weight:900}.settings-header h1{font-size:38px;letter-spacing:-1.8px;margin:9px 0 4px}.settings-header p{font-size:12px;color:#89958c;margin:0}.profile-pill{display:flex;align-items:center;gap:9px;border:1px solid #30465c;border-radius:30px;padding:7px 12px;color:#c2cdc4;text-decoration:none;font-size:10px}.avatar{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#21465a;color:#a5f4ed;font-weight:900}
.settings-layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:24px;padding:32px 0;max-width:1050px}.settings-content{min-width:0;animation:settingsReveal .25s ease both}.section-heading{display:flex;align-items:center;gap:14px;margin-bottom:20px}.section-icon{width:42px;height:42px;border-radius:10px;display:grid;place-items:center;background:#182319;border:1px solid #34432d;color:#35d7c5;font-size:19px}.section-heading h2{margin:0;font-size:19px}.section-heading p{margin:5px 0 0;color:#89958c;font-size:11px}
.settings-card,.aside-card{border:1px solid #2a4055;border-radius:11px;background:#131e2b;padding:22px;box-shadow:none}.settings-card h3{font-size:14px;margin:0 0 6px}.card-help{color:#89958c;font-size:11px;line-height:1.7;margin:0 0 20px}.detail-row{display:flex;align-items:center;justify-content:space-between;padding:16px 0;border-top:1px solid #2a4055}.detail-row small,.field-label{display:block;color:#7d8b80;font-size:8px;font-weight:850;letter-spacing:1.2px;margin-bottom:7px}.detail-row b{font-size:12px;color:#edf5ee}.status-tag{border:1px solid #405336;background:#1b2818;color:#8ceee2;border-radius:20px;padding:5px 9px;font-size:9px}.vip-note{margin-top:15px;padding:12px;border:1px solid #465b37;border-radius:8px;background:#182318;color:#c8efa9;font-size:10px;line-height:1.7}.account-link{display:inline-block;margin-top:17px;color:#8ceee2;font-size:10px;text-decoration:none}
.field-label{margin-top:18px}.settings-card input:not([type=checkbox]),.settings-card select{width:100%;height:43px;padding:0 12px;border:1px solid #30465c;border-radius:7px;background:#0e1723;color:#eee;outline:none}.settings-card input:focus,.settings-card select:focus{border-color:#39d7ca;box-shadow:0 0 0 3px #35d7c516}.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:16px 0;border-top:1px solid #2a4055;margin-top:17px}.toggle-row b,.toggle-row small{display:block}.toggle-row b{font-size:11px}.toggle-row small{font-size:10px;color:#89958c;margin-top:5px}.toggle-row input{accent-color:#35d7c5;width:18px;height:18px}.save-btn{display:flex;justify-content:center;align-items:center;gap:18px;width:100%;margin-top:22px;padding:13px;border:0;border-radius:7px;background:#35d7c5;color:#11180e;font-size:11px;font-weight:900;cursor:pointer;transition:transform .18s,background .18s}.save-btn:hover{transform:translateY(-1px);background:#c9ff83}.save-btn:disabled{opacity:.6}.save-btn span{font-size:16px}
.empty-state{min-height:175px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #30465c;border-radius:9px;color:#35d7c5}.empty-state>span{font-size:26px;margin-bottom:12px}.empty-state b{font-size:12px;color:#e5eee6}.empty-state small{font-size:10px;color:#89958c;margin-top:6px}.activity-list{display:flex;flex-direction:column}.activity-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-top:1px solid #2a4055}.activity-row b,.activity-row small{display:block}.activity-row b{font-size:11px;text-transform:capitalize}.activity-row small{font-size:9px;color:#829087;margin-top:5px}.activity-row strong{font-size:12px;color:#c4ef9c}
.aside-card{position:sticky;top:25px;text-align:center;padding:22px 18px}.aside-orb{width:92px;height:92px;margin:3px auto 18px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#e3f6c9,#a6d66b 42%,#425c30 78%);box-shadow:0 0 38px #35d7c520;color:#14200e;font-size:40px;font-weight:950}.aside-orb span{color:#fff}.aside-card>b{font-size:9px;letter-spacing:1.3px}.aside-card p{font-size:10px;line-height:1.8;color:#89958c}.aside-line{height:1px;background:#28332b;margin:17px 0}.aside-card>small{font-size:8px;color:#7d8b80;letter-spacing:1px}.settings-footer{display:flex;justify-content:space-between;border-top:1px solid #27384c;padding:22px 0;color:#748077;font-size:8px;letter-spacing:1.2px}.settings-footer>span:first-child{font-size:15px;font-weight:950;color:#fff}
.notice{padding:11px 13px;border:1px solid #465b37;border-radius:8px;background:#182318;color:#c8efa9;font-size:11px;margin-bottom:15px}
@keyframes settingsReveal{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
@media(max-width:950px){.settings-layout{grid-template-columns:1fr}.settings-aside{display:none}}
@media(max-width:760px){.settings-side{position:relative;inset:auto;width:auto;padding:16px;display:block;border-right:0;border-bottom:1px solid #27384c}.settings-side .brand{display:inline-block}.settings-side .side-caption,.settings-side .back-link,.settings-side .side-bottom{display:none}.settings-side .section-caption{display:block;margin:16px 0 9px}.settings-side .settings-nav{display:inline-flex;width:auto;margin:3px;padding:9px 11px;font-size:10px}.settings-side .settings-nav .nav-arrow{display:none}.settings-main{margin:0;padding:0 16px}.settings-header{min-height:125px;gap:12px}.settings-header h1{font-size:32px}.settings-header p{max-width:210px;line-height:1.6}.profile-pill{max-width:145px}.profile-pill>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.settings-layout{display:block;padding:22px 0}.settings-aside{display:none}.settings-card{padding:17px}.section-heading h2{font-size:17px}}

:global(.settings-shell){min-height:100vh!important;background:#101010!important;color:#eee!important;font-family:Manrope,Arial,sans-serif!important}
:global(.settings-side){background:#151515!important;border-right:1px solid #303030!important}
:global(.settings-side .brand),:global(.settings-main .brand){font:700 19px 'Space Grotesk',sans-serif!important;letter-spacing:.16em!important;color:#eee!important}
:global(.settings-side .side-caption),:global(.settings-side .side-bottom),:global(.settings-main .eyebrow){font:9px 'DM Mono',monospace!important;letter-spacing:.1em!important;color:#888!important}
:global(.settings-side .back-link),:global(.settings-side .settings-nav){color:#aaa!important;border-radius:0!important}
:global(.settings-side .settings-nav.chosen),:global(.settings-side .settings-nav:hover){background:#252525!important;border:1px solid #555!important;color:#fff!important}
:global(.settings-main){background:#101010!important}
:global(.settings-header){border-bottom:1px solid #333!important}
:global(.settings-header h1){font:600 clamp(38px,5vw,56px) 'Space Grotesk',sans-serif!important;letter-spacing:-.07em!important;color:#eee!important}
:global(.settings-header h1 span){color:#777!important}
:global(.settings-header p),:global(.settings-content p),:global(.settings-aside p){color:#929292!important;font-size:11px!important;line-height:1.8!important}
:global(.settings-card),:global(.settings-aside .aside-card){background:#171717!important;border:1px solid #383838!important;border-radius:0!important;box-shadow:none!important}
:global(.settings-card h3),:global(.settings-content h2){font:600 21px 'Space Grotesk',sans-serif!important;color:#eee!important}
:global(.settings-card input:not([type=checkbox])),:global(.settings-card select){min-height:42px!important;background:#101010!important;border:1px solid #444!important;border-radius:0!important;color:#eee!important}
:global(.settings-card .field-label){font:9px 'DM Mono',monospace!important;color:#999!important;letter-spacing:.1em!important}
:global(.settings-card .detail-row){border-bottom:1px solid #333!important}
:global(.settings-card .detail-row small){font:8px 'DM Mono',monospace!important;color:#888!important}
:global(.settings-card .detail-row b){font-size:11px!important;color:#eee!important}
:global(.settings-card .save-btn){min-height:43px!important;background:#e5e5df!important;color:#111!important;border:1px solid #e5e5df!important;border-radius:0!important;font:700 9px 'DM Mono',monospace!important}
:global(.settings-card .account-link){color:#ddd!important}
:global(.settings-card .status-tag),:global(.settings-card .vip-note),:global(.settings-content .notice){background:#222!important;border:1px solid #444!important;border-radius:0!important;color:#ccc!important}
:global(.settings-aside .aside-orb){width:52px!important;height:52px!important;display:grid!important;place-items:center!important;border:1px solid #555!important;border-radius:50%!important;background:#222!important;color:#eee!important;font:11px 'DM Mono',monospace!important}
:global(.settings-shell .settings-layout){gap:18px!important}
@media(max-width:760px){:global(.settings-shell){display:block!important}:global(.settings-side){position:relative!important;width:auto!important;padding:18px!important;border-right:0!important;border-bottom:1px solid #333!important}:global(.settings-side .settings-nav){display:inline-flex!important;width:auto!important;margin:4px!important}:global(.settings-main){padding:18px!important}:global(.settings-layout){grid-template-columns:1fr!important}}
</style>