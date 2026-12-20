<script>
  import { onMount } from 'svelte';
  let data = null, loading = true, error = '', displayName = '', savingProfile = false, profileNotice = '';
  const money = n => '$' + Number(n || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const date = v => v ? new Date(v).toLocaleDateString() : '—';
  onMount(async () => {
    try {
      const response = await fetch('/api/account/summary',{cache:'no-store'});
      if (!response.ok) { location.href='/'; return; }
      data = await response.json();
      displayName = data.displayName || '';
    } catch { error='Could not load your account. Please try again.'; }
    finally { loading=false; }
  });
  async function saveProfile(event) {
    event.preventDefault();
    if (savingProfile) return;
    const value = displayName.trim().replace(/\s+/g, ' ');
    if (value.length < 2 || value.length > 32) { profileNotice = 'Display name must be 2–32 characters.'; return; }
    savingProfile = true; profileNotice = '';
    try {
      const response = await fetch('/api/account/profile', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ displayName: value }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not save profile.');
      data = { ...data, displayName: result.displayName }; displayName = result.displayName; profileNotice = 'Profile updated successfully.';
    } catch (e) { profileNotice = e.message || 'Could not connect. Please try again.'; }
    finally { savingProfile = false; }
  }
</script>

<svelte:head><title>My Account — Future</title><meta name="description" content="Your Future account, wallet and activity."/></svelte:head>
<main class="account-page">
  <header class="account-head">
    <a class="brand" href="/">FUTURE</a>
    <nav><a href="/">Lobby</a><a href="/settings">Settings</a>{#if data?.isAdmin}<a href="/admin">Control center ↗</a>{/if}</nav>
  </header>
  <section class="account-hero">
    <div><div class="eyebrow">FUTURE / ACCOUNT CENTER</div><h1>My account<span>.</span></h1><p>Your profile, wallet and account activity in one place.</p></div>
    {#if data?.isVip}<div class="vip-seal"><span><span class="ai-mark">AI</span></span><div><b>VIP MEMBER</b><small>EXCLUSIVE ACCESS ENABLED</small></div></div>{:else}<div class="member-seal">FUTURE PLAYER</div>{/if}
  </section>
  {#if loading}<div class="panel loading">Loading your account…</div>{:else if error}<div class="panel error">{error}</div>{:else if data}
    <section class="profile-card panel">
      <div class="avatar">{data.email.slice(0,1).toUpperCase()}</div>
      <div class="identity"><b>{data.displayName || data.email}</b><small>{data.email} · Member since {date(data.createdAt)} · {data.provider || 'email'} account</small></div>
      {#if data.isVip}<span class="vip-tag"><span class="ai-mark">AI</span> VIP VERIFIED</span>{:else}<span class="standard-tag">STANDARD</span>{/if}
    </section>
    <section class="profile-editor panel"><div><div class="eyebrow">PROFILE DETAILS</div><h2>Personalize your profile<span>.</span></h2><p>Choose the display name shown on your account. Your sign-in email will not change.</p></div><form onsubmit={saveProfile}><label for="display-name">DISPLAY NAME</label><input id="display-name" bind:value={displayName} minlength="2" maxlength="32" placeholder="Your display name" required/><button disabled={savingProfile}>{savingProfile ? 'SAVING…' : 'SAVE PROFILE'} <span>→</span></button>{#if profileNotice}<small class:success={profileNotice==='Profile updated successfully.'} class="profile-notice">{profileNotice}</small>{/if}</form></section>
    <section class="stat-grid">
      <article class="stat-card balance-card"><div class="balance-top"><span class="wallet-mark">▣</span><small>MY WALLET</small><span class="demo-label">DEMO CREDITS</span></div><strong>{money(data.balance)}</strong><span>Available balance · complimentary credits, no cash value</span><div class="balance-actions"><a href="/settings">Wallet activity <b>↗</b></a><span>USD <i>•</i> Balance</span></div></article>
      <article class="stat-card"><small>MEMBERSHIP</small><strong>{data.isVip ? 'VIP' : 'PLAYER'}</strong><span>{data.isVip ? 'Exclusive member access' : 'Standard Future access'}</span></article>
      <article class="stat-card"><small>WALLET ADJUSTMENTS</small><strong>{data.transactions?.length || 0}</strong><span>Recent admin wallet operations</span></article>
    </section>
    {#if data.isVip}
      <section class="vip-panel panel"><div class="vip-icon"><span class="ai-mark">AI</span></div><div><div class="eyebrow">EXCLUSIVE MEMBER BENEFITS</div><h2>Welcome to Future VIP.</h2><p>Your account includes the VIP badge, access to the private member area and full administrator control tools.</p></div><a href="/admin">OPEN CONTROL CENTER ↗</a></section>
    {/if}
    <section class="activity panel">
      <div class="section-heading"><div><div class="eyebrow">ACCOUNT ACTIVITY</div><h2>Wallet history<span>.</span></h2></div><a href="/settings">Account settings ↗</a></div>
      {#if data.transactions?.length}
        <div class="table-scroll"><table><thead><tr><th>OPERATION</th><th>AMOUNT</th><th>PREVIOUS</th><th>NEW BALANCE</th><th>DATE</th></tr></thead><tbody>
          {#each data.transactions as tx}<tr><td><b>{tx.action}</b><small>{tx.adminUsername || 'Future admin'}</small></td><td>{money(tx.amount)}</td><td>{money(tx.oldBalance)}</td><td>{money(tx.newBalance)}</td><td>{date(tx.createdAt)}</td></tr>{/each}
        </tbody></table></div>
      {:else}<div class="empty"><span>↕</span><b>No wallet adjustments yet</b><small>Administrative wallet changes will appear here.</small></div>{/if}
      <p class="note">This list currently shows administrator wallet adjustments. Individual game rounds are not yet included in the activity ledger.</p>
    </section>
  {/if}
  <footer>FUTURE · YOUR ACCOUNT CENTER</footer>
</main>

<style>
:global(*){box-sizing:border-box}
:global(body){margin:0;background:#090d0b;color:#f1f5f1;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.account-page{min-height:100vh;max-width:1500px;margin:auto;padding:0 clamp(16px,3vw,46px) 38px;background:#090d0b}
.account-head{height:72px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #202923;position:sticky;top:0;z-index:10;background:#090d0bf2;backdrop-filter:blur(14px)}
.brand{font-size:23px;font-weight:950;letter-spacing:-1.3px;color:#f6faf6;text-decoration:none}.brand span,.account-hero h1 span,.section-heading h2 span,footer span{color:#b8f36b}
.account-head nav{display:flex;gap:24px}.account-head nav a{font-size:11px;color:#9aa69e;text-decoration:none;transition:color .18s}.account-head nav a:hover{color:#b8f36b}
.account-hero{display:flex;align-items:end;justify-content:space-between;gap:20px;padding:36px 0 25px}.eyebrow{font-size:9px;color:#b8f36b;font-weight:900;letter-spacing:1.6px}.account-hero h1{font-size:clamp(30px,4vw,43px);letter-spacing:-1.8px;margin:8px 0 6px}.account-hero p{color:#89958d;font-size:12px;margin:0}
.vip-seal,.member-seal{display:flex;align-items:center;gap:10px;padding:10px 13px;border:1px solid #35432d;border-radius:9px;background:#111a13;color:#d9f4c5}.vip-seal>span{font-size:21px;color:#b8f36b}.vip-seal b,.vip-seal small{display:block}.vip-seal b{font-size:10px;letter-spacing:1px}.vip-seal small{font-size:8px;color:#91a28d;margin-top:4px;letter-spacing:.7px}.member-seal{font-size:9px;font-weight:900;letter-spacing:1px;color:#aab5ac;border-color:#29332d;background:#101512}
.panel,.stat-card{border:1px solid #222d26;border-radius:12px;background:#101613;box-shadow:none}
.profile-card{display:flex;align-items:center;gap:13px;padding:15px 17px}.avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#243322;color:#c9f89c;font-weight:900;font-size:16px;border:1px solid #405638}
.identity{min-width:0}.identity b,.identity small{display:block}.identity b{font-size:12px;overflow-wrap:anywhere}.identity small{font-size:10px;color:#89968d;margin-top:5px}.vip-tag,.standard-tag{margin-left:auto;padding:6px 9px;border:1px solid #526a3e;border-radius:20px;background:#1b2818;color:#c7f49d;font-size:8px;font-weight:900;letter-spacing:.7px}.standard-tag{border-color:#344039;background:#151c18;color:#a6b1a9}
.profile-editor{display:grid;grid-template-columns:1fr minmax(240px,360px);gap:22px;align-items:center;padding:18px;margin-top:12px}.profile-editor h2{font-size:16px;margin:7px 0}.profile-editor h2 span{color:#b8f36b}.profile-editor p{font-size:10px;color:#89968d;line-height:1.7;margin:0}.profile-editor form{display:grid;gap:8px}.profile-editor label{font-size:8px;color:#91a092;font-weight:900;letter-spacing:1px}.profile-editor input{height:40px;padding:0 12px;border:1px solid #303d34;border-radius:8px;background:#0a100c;color:#eef6ef;min-width:0}.profile-editor input:focus{outline:1px solid #b8f36b;border-color:#b8f36b}.profile-editor button{height:39px;border:0;border-radius:8px;background:#b8f36b;color:#10170d;font-weight:950;font-size:10px;cursor:pointer}.profile-editor button:hover{background:#cbff8b}.profile-editor button:disabled{opacity:.6}.profile-notice{color:#ffabb4;font-size:10px}.profile-notice.success{color:#b8f36b}
.stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px;margin:12px 0}.stat-card{padding:17px;min-width:0;transition:border-color .2s}.stat-card:hover{border-color:#526a3e}.stat-card small,.stat-card strong,.stat-card span{display:block}.stat-card small{font-size:8px;color:#8b998f;font-weight:900;letter-spacing:1px}.stat-card strong{font-size:25px;letter-spacing:-.8px;margin:10px 0 4px}.stat-card span{font-size:10px;color:#87948a}.balance-card{background:#141d14;border-color:#3b4b31}.balance-card strong{color:#c8f69c}
.vip-panel{display:flex;align-items:center;gap:15px;padding:19px;margin-bottom:12px;border-color:#405338;background:#131b12}.vip-icon{width:43px;height:43px;flex:none;border-radius:50%;display:grid;place-items:center;background:#26391e;color:#c7f69a;font-size:22px}.vip-panel h2{font-size:16px;margin:6px 0 4px}.vip-panel p{font-size:10px;color:#9aa79c;line-height:1.7;margin:0}.vip-panel>a{margin-left:auto;flex:none;padding:9px 11px;border:1px solid #536b40;border-radius:7px;color:#c9f5a1;font-size:8px;font-weight:900;letter-spacing:.7px;text-decoration:none}
.activity{padding:19px;margin-top:12px}.section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.section-heading h2{font-size:19px;margin:6px 0 0}.section-heading>a{color:#b8f36b;font-size:10px;text-decoration:none}.table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}th{text-align:left;color:#78877c;font-size:8px;letter-spacing:1px;font-weight:850}td,th{padding:12px 10px;border-bottom:1px solid #202923}td{font-size:10px;color:#dce6dd}td small{display:block;color:#7f8c82;font-size:9px;margin-top:4px;text-transform:capitalize}.empty{min-height:140px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#b8f36b}.empty span{font-size:25px}.empty b{font-size:12px;color:#e8f0e9;margin-top:9px}.empty small{font-size:10px;color:#87948a;margin-top:5px}.note{font-size:9px;color:#748178;line-height:1.6;margin:14px 0 0}.loading,.error{padding:28px;text-align:center;color:#a6b2a8}.error{color:#ffabb4}footer{text-align:center;margin:28px 0 0;color:#69766c;font-size:9px;font-weight:900;letter-spacing:1.3px}
@media(max-width:700px){.account-page{padding-left:14px;padding-right:14px}.profile-editor{grid-template-columns:1fr;gap:14px}.account-head{height:62px}.account-head nav{gap:13px}.account-head nav a{font-size:9px}.account-hero{align-items:flex-start;flex-direction:column;padding:27px 0 19px}.account-hero h1{font-size:34px}.profile-card{padding:13px;gap:9px;flex-wrap:wrap}.identity b{font-size:11px}.identity small{font-size:9px}.vip-tag,.standard-tag{font-size:7px;padding:5px 7px;margin-left:0}.stat-grid{grid-template-columns:1fr;gap:8px}.stat-card{padding:15px}.stat-card strong{font-size:23px}.vip-panel{align-items:flex-start;flex-wrap:wrap;padding:15px}.vip-panel>a{margin-left:0}.activity{padding:14px}.section-heading{align-items:flex-start;flex-direction:column}}
@media(prefers-reduced-motion:no-preference){.stat-card,.profile-editor button{transition:transform .18s,border-color .18s,background .18s}.profile-editor button:hover{transform:translateY(-1px)}}

/* Centered profile and Thrill-inspired wallet balance */
.profile-card{min-height:190px;flex-direction:column;justify-content:center;text-align:center;gap:10px;padding:24px 18px;background:radial-gradient(ellipse at 50% 0%,#1b2a1a,#101613 68%);position:relative;overflow:hidden}
.profile-card:before{content:"";position:absolute;width:230px;height:130px;border-radius:50%;background:#b8f36b0b;filter:blur(35px);top:-70px;left:calc(50% - 115px)}
.profile-card .avatar{width:76px;height:76px;border-radius:50%;font-size:27px;border:2px solid #607d45;box-shadow:0 0 0 6px #b8f36b0c,0 8px 28px #0008;position:relative}
.profile-card .identity{position:relative}.profile-card .identity b{font-size:16px}.profile-card .identity small{font-size:10px;line-height:1.6}
.profile-card .vip-tag,.profile-card .standard-tag{margin:0}
.stat-grid{grid-template-columns:minmax(0,1.7fr) repeat(2,minmax(0,1fr))}
.balance-card{min-height:174px;padding:19px 21px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#293b20,#151f15 58%,#111812);border-color:#465b38}
.balance-card:before{content:"";position:absolute;inset:auto 15% -90px;height:130px;background:#b8f36b1c;filter:blur(40px);border-radius:50%}
.balance-top{display:flex;align-items:center;gap:8px;position:absolute;top:15px;left:16px;right:16px}
.balance-top small{font-size:8px;color:#a8b79f;letter-spacing:1.4px;font-weight:900}
.wallet-mark{display:grid;place-items:center;width:23px;height:23px;border-radius:6px;background:#b8f36b1c;color:#c9f69b;font-size:13px}
.demo-label{margin-left:auto;padding:5px 7px;border:1px solid #526c3d;border-radius:4px;color:#c6ed9d;font-size:7px;letter-spacing:.8px}
.balance-card strong{position:relative;font-size:clamp(30px,4vw,42px);font-weight:850;letter-spacing:-1.7px;color:#e9f8dd;margin:19px 0 3px;font-variant-numeric:tabular-nums}
.balance-card>span{position:relative;font-size:9px;color:#9aab94}
.balance-actions{position:relative;width:100%;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #ffffff13;margin-top:16px;padding-top:11px;color:#8c9b87;font-size:8px}
.balance-actions a{color:#c5ee9a;text-decoration:none;font-weight:850}.balance-actions a b{font-size:13px;margin-left:4px}.balance-actions i{font-style:normal;color:#b8f36b;padding:0 4px}
@media(max-width:700px){.stat-grid{grid-template-columns:1fr}.balance-card{min-height:170px}.profile-card{min-height:180px}}
</style>