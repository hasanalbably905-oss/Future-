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
    <a class="brand" href="/">FUTURE<span>.</span></a>
    <nav><a href="/">Lobby</a><a href="/settings">Settings</a>{#if data?.isAdmin}<a href="/admin">Control center ↗</a>{/if}</nav>
  </header>
  <section class="account-hero">
    <div><div class="eyebrow">FUTURE / ACCOUNT CENTER</div><h1>My account<span>.</span></h1><p>Your profile, wallet and account activity in one place.</p></div>
    {#if data?.isVip}<div class="vip-seal"><span>✦</span><div><b>VIP MEMBER</b><small>EXCLUSIVE ACCESS ENABLED</small></div></div>{:else}<div class="member-seal">FUTURE PLAYER</div>{/if}
  </section>
  {#if loading}<div class="panel loading">Loading your account…</div>{:else if error}<div class="panel error">{error}</div>{:else if data}
    <section class="profile-card panel">
      <div class="avatar">{data.email.slice(0,1).toUpperCase()}</div><div class="identity"><b>{data.displayName || data.email}</b><small>{data.email} · Member since {date(data.createdAt)} · {data.provider || 'email'} account</small></div>
      {#if data.isVip}<span class="vip-tag">✦ VIP VERIFIED</span>{:else}<span class="standard-tag">STANDARD</span>{/if}
    </section>
    <section class="profile-editor panel"><div><div class="eyebrow">PROFILE DETAILS</div><h2>Personalize your profile<span>.</span></h2><p>Choose the display name shown on your account. Your sign-in email will not change.</p></div><form onsubmit={saveProfile}><label for="display-name">DISPLAY NAME</label><input id="display-name" bind:value={displayName} minlength="2" maxlength="32" placeholder="Your display name" required/><button disabled={savingProfile}>{savingProfile ? 'SAVING…' : 'SAVE PROFILE'} <span>→</span></button>{#if profileNotice}<small class:success={profileNotice==='Profile updated successfully.'} class="profile-notice">{profileNotice}</small>{/if}</form></section>
    <section class="stat-grid">
      <article class="stat-card balance-card"><small>AVAILABLE DEMO BALANCE</small><strong>{money(data.balance)}</strong><span>Complimentary credits · no cash value</span></article>
      <article class="stat-card"><small>MEMBERSHIP</small><strong>{data.isVip ? 'VIP' : 'PLAYER'}</strong><span>{data.isVip ? 'Exclusive member access' : 'Standard Future access'}</span></article>
      <article class="stat-card"><small>WALLET ADJUSTMENTS</small><strong>{data.transactions?.length || 0}</strong><span>Recent admin wallet operations</span></article>
    </section>
    {#if data.isVip}
      <section class="vip-panel panel"><div class="vip-icon">✦</div><div><div class="eyebrow">EXCLUSIVE MEMBER BENEFITS</div><h2>Welcome to Future VIP.</h2><p>Your account includes the VIP badge, access to the private member area and full administrator control tools.</p></div><a href="/admin">OPEN CONTROL CENTER ↗</a></section>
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
  <footer>FUTURE<span>.</span> · YOUR ACCOUNT CENTER</footer>
</main>

<style>
:global(*){box-sizing:border-box}:global(body){margin:0;background:#06111e;color:#edf7ff;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.account-page{min-height:100vh;padding:0 clamp(16px,4vw,64px) 35px;background:radial-gradient(ellipse at 76% 0%,#123e6655,transparent 38%),#06111e;max-width:1600px;margin:auto}
.account-head{height:78px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1b3851}.brand{font-size:24px;font-weight:950;letter-spacing:-1.4px;color:#fff;text-decoration:none}.brand span,.account-hero h1 span,.section-heading h2 span,footer span{color:#75caff}.account-head nav{display:flex;gap:22px}.account-head nav a{font-size:11px;color:#a6c2d8;text-decoration:none}.account-head nav a:hover{color:#8bd5ff}
.account-hero{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:48px 0 30px}.eyebrow{font-size:9px;color:#75caff;font-weight:950;letter-spacing:1.8px}.account-hero h1{font-size:clamp(34px,5vw,52px);letter-spacing:-2px;margin:9px 0}.account-hero p{color:#91abc1;font-size:12px;margin:0}.vip-seal,.member-seal{display:flex;align-items:center;gap:12px;padding:13px 17px;border:1px solid #357eae;border-radius:12px;background:linear-gradient(120deg,#102e4b,#174d75);box-shadow:0 0 32px #3daeff1c}.vip-seal>span{font-size:25px;color:#a8e1ff}.vip-seal b,.vip-seal small{display:block}.vip-seal b{font-size:11px;letter-spacing:1px}.vip-seal small{font-size:8px;color:#9dc9e6;margin-top:4px;letter-spacing:1px}.member-seal{font-size:9px;font-weight:900;letter-spacing:1px;color:#a9c5db;border-color:#29445c;background:#0d2031}
.panel,.stat-card{border:1px solid #1c3c57;border-radius:15px;background:linear-gradient(145deg,#0e2031,#0a1928);box-shadow:0 14px 35px #0003}.profile-card{display:flex;align-items:center;gap:14px;padding:18px 20px}.avatar{width:43px;height:43px;border-radius:13px;display:grid;place-items:center;background:#16466a;color:#bce8ff;font-weight:950;font-size:17px}.identity{min-width:0}.identity b,.identity small{display:block}.identity b{font-size:13px;overflow-wrap:anywhere}.identity small{font-size:10px;color:#8caac1;margin-top:5px}.vip-tag,.standard-tag{margin-left:auto;padding:7px 10px;border:1px solid #397eaa;border-radius:20px;background:#123a5a;color:#a9e0ff;font-size:8px;font-weight:950;letter-spacing:.8px}.standard-tag{border-color:#2a455b;background:#102437;color:#9cb6c9}
.profile-editor{display:grid;grid-template-columns:1fr minmax(240px,380px);gap:24px;align-items:center;padding:20px;margin-top:16px}.profile-editor h2{font-size:17px;margin:7px 0}.profile-editor h2 span{color:#75caff}.profile-editor p{font-size:10px;color:#8ca8bf;line-height:1.6;margin:0}.profile-editor form{display:grid;gap:8px}.profile-editor label{font-size:8px;color:#83a9c4;font-weight:900;letter-spacing:1px}.profile-editor input{height:42px;padding:0 12px;border:1px solid #294965;border-radius:9px;background:#081522;color:#eef8ff;min-width:0}.profile-editor input:focus{outline:2px solid #70c7ff55;border-color:#70c7ff}.profile-editor button{height:40px;border:0;border-radius:8px;background:linear-gradient(100deg,#8bd1ff,#258de5);color:#061729;font-weight:900;font-size:10px;cursor:pointer}.profile-editor button:disabled{opacity:.6}.profile-notice{color:#ffabb4;font-size:10px}.profile-notice.success{color:#8ce6ba}.stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:16px 0}.stat-card{padding:20px;min-width:0}.stat-card small,.stat-card strong,.stat-card span{display:block}.stat-card small{font-size:8px;color:#83a9c4;font-weight:900;letter-spacing:1.3px}.stat-card strong{font-size:27px;letter-spacing:-1px;margin:11px 0 5px}.stat-card span{font-size:10px;color:#8ca8bf}.balance-card{background:linear-gradient(120deg,#103452,#0c2034);border-color:#2b638a}.balance-card strong{color:#a6ddff}
.vip-panel{display:flex;align-items:center;gap:17px;padding:22px;margin-bottom:16px;border-color:#3479a7;background:linear-gradient(110deg,#102b45,#123c5d 55%,#0b1b2d)}.vip-icon{width:48px;height:48px;flex:none;border-radius:14px;display:grid;place-items:center;background:#1b5279;color:#c0eaff;font-size:24px;box-shadow:0 0 25px #55bfff30}.vip-panel h2{font-size:18px;margin:7px 0 5px}.vip-panel p{font-size:10px;color:#9bbbd2;line-height:1.7;margin:0}.vip-panel>a{margin-left:auto;flex:none;padding:10px 12px;border:1px solid #5aa6d7;border-radius:8px;color:#c8ebff;font-size:8px;font-weight:950;letter-spacing:.8px;text-decoration:none}
.activity{padding:22px;margin-top:16px}.section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.section-heading h2{font-size:22px;margin:7px 0 0}.section-heading>a{color:#8bcfff;font-size:10px;text-decoration:none}.table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}th{text-align:left;color:#7fa5c0;font-size:8px;letter-spacing:1px}td,th{padding:13px 10px;border-bottom:1px solid #1b354b}td{font-size:10px;color:#d7eafa}td small{display:block;color:#7e9bb1;font-size:9px;margin-top:4px;text-transform:capitalize}.empty{min-height:150px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#8ccfff}.empty span{font-size:27px}.empty b{font-size:12px;color:#e6f4ff;margin-top:10px}.empty small{font-size:10px;color:#8ba6bb;margin-top:5px}.note{font-size:9px;color:#728da3;line-height:1.6;margin:15px 0 0}.loading,.error{padding:30px;text-align:center;color:#a9c7dc}.error{color:#ffabb4}footer{text-align:center;margin:30px 0 0;color:#6f8ca3;font-size:9px;font-weight:900;letter-spacing:1.4px}
@media(max-width:700px){.profile-editor{grid-template-columns:1fr;gap:15px}.account-head{height:65px}.account-head nav{gap:12px}.account-head nav a{font-size:9px}.account-hero{align-items:flex-start;flex-direction:column;padding:32px 0 22px}.account-hero h1{font-size:38px}.profile-card{padding:14px;gap:10px}.identity b{font-size:11px}.identity small{font-size:9px}.vip-tag,.standard-tag{font-size:7px;padding:6px 7px}.stat-grid{grid-template-columns:1fr;gap:9px}.stat-card{padding:16px}.stat-card strong{font-size:24px}.vip-panel{align-items:flex-start;flex-wrap:wrap;padding:17px}.vip-panel>a{margin-left:0}.activity{padding:16px}.section-heading{align-items:flex-start;flex-direction:column}}

/* Account dashboard interaction polish */
.account-head{position:sticky;top:0;z-index:10;background:#06111eeF;backdrop-filter:blur(16px)}
.stat-card,.profile-card,.activity,.vip-panel{transition:transform .22s,border-color .22s,box-shadow .22s}
.stat-card:hover{transform:translateY(-3px);border-color:#397eaa;box-shadow:0 18px 42px #0005}
.account-head nav a,.section-heading>a,.vip-panel>a{transition:color .2s,border-color .2s}
.account-head nav a:focus-visible,.section-heading>a:focus-visible,.vip-panel>a:focus-visible{outline:2px solid #75caff;outline-offset:4px}
@media(max-width:480px){.account-page{padding-left:14px;padding-right:14px}.account-head nav{gap:9px}.account-head nav a{font-size:8px}.profile-card{flex-wrap:wrap}.vip-tag,.standard-tag{margin-left:0}}

</style>