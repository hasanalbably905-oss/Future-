<script>
  import { onMount } from 'svelte';
  let active = 'overview';
  let currencyView = 'crypto';
  let balance = 0;
  let email = '';
  let transactions = [];
  let assets = [];
  let transfers = [];
  let transferCurrency = 'USDT';
  let recipientAddress = '';
  let transferAmount = '';
  let transferBusy = false;
  let loading = true;
  let notice = '';
  let showEmpty = true;
  let currencies = [
    { name: 'Tether', symbol: 'USDT', color: '#26a17b', enabled: true },
    { name: 'Bitcoin', symbol: 'BTC', color: '#f7931a', enabled: true },
    { name: 'Ethereum', symbol: 'ETH', color: '#8b9cff', enabled: true },
    { name: 'USD Coin', symbol: 'USDC', color: '#2775ca', enabled: true },
    { name: 'Solana', symbol: 'SOL', color: '#a88bff', enabled: false },
    { name: 'BNB', symbol: 'BNB', color: '#f3ba2f', enabled: false },
    { name: 'TRON', symbol: 'TRX', color: '#e94b64', enabled: false },
    { name: 'Litecoin', symbol: 'LTC', color: '#a9b6c8', enabled: false }
  ];
  const money = value => '$' + Number(value || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const tabs = [
    { id:'overview', label:'Overview', icon:'▦' },
    { id:'deposit', label:'Deposit', icon:'↓' },
    { id:'withdraw', label:'Withdraw', icon:'↑' },
    { id:'buy', label:'Buy crypto', icon:'◇' },
    { id:'send', label:'Send', icon:'↗' },
    { id:'receive', label:'Receive', icon:'↓' },
    { id:'transactions', label:'Transactions', icon:'▤' },
    { id:'manage', label:'Manage wallets', icon:'⚙' }
  ];
  onMount(async () => {
    const params = new URLSearchParams(location.search);
    const requested = params.get('tab');
    if (tabs.some(item => item.id === requested)) active = requested;
    try {
      const meResponse = await fetch('/api/me',{cache:'no-store'});
      if (!meResponse.ok) { location.href='/'; return; }
      const me = await meResponse.json();
      email = me.email || '';
      const [walletResponse, summaryResponse] = await Promise.all([
        fetch('/api/wallet',{cache:'no-store'}),
        fetch('/api/account/summary',{cache:'no-store'})
      ]);
      if (walletResponse.ok) {
        const wallet = await walletResponse.json();
        balance = Number(wallet.balance || 0);
        assets = Array.isArray(wallet.assets) ? wallet.assets : [];
        transfers = Array.isArray(wallet.transfers) ? wallet.transfers : [];
      }
      if (summaryResponse.ok) {
        const summary = await summaryResponse.json();
        transactions = summary.transactions || [];
      }
      try {
        const saved = JSON.parse(localStorage.getItem('future-wallet-currencies') || 'null');
        if (Array.isArray(saved)) currencies = currencies.map(item => ({...item,enabled:saved.includes(item.symbol)}));
      } catch {}
    } catch { notice = 'Could not load your wallet. Please refresh and try again.'; }
    finally { loading = false; }
  });
  function chooseTab(id) { active = id; notice = ''; }
  function toggleCurrency(symbol) {
    currencies = currencies.map(item => item.symbol === symbol ? {...item,enabled:!item.enabled} : item);
    localStorage.setItem('future-wallet-currencies',JSON.stringify(currencies.filter(item => item.enabled).map(item => item.symbol)));
  }
  async function copyAddress(address) {
    try { await navigator.clipboard.writeText(address); notice = 'Wallet address copied.'; }
    catch { notice = 'Copy failed. Select and copy the address manually.'; }
  }
  async function sendTransfer(event) {
    event.preventDefault();
    if (transferBusy) return;
    const amount = Number(transferAmount);
    if (!recipientAddress.trim() || !Number.isFinite(amount) || amount <= 0) { notice = 'Enter a valid recipient address and amount.'; return; }
    transferBusy = true; notice = '';
    try {
      const response = await fetch('/api/wallet/transfer', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({currency:transferCurrency,address:recipientAddress.trim(),amount}) });
      const result = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || 'Transfer failed.');
      const walletResponse = await fetch('/api/wallet',{cache:'no-store'});
      if (walletResponse.ok) {
        const wallet = await walletResponse.json();
        assets = wallet.assets || [];
        transfers = wallet.transfers || [];
      }
      recipientAddress = ''; transferAmount = '';
      notice = 'Transfer completed successfully.';
    } catch (error) { notice = error.message || 'Transfer failed. Please try again.'; }
    finally { transferBusy = false; }
  }
  function disabledAction() {
    notice = 'This is a demo wallet. Deposits, withdrawals, crypto purchases and tips are disabled. Demo credits have no cash value.';
  }
</script>

<svelte:head>
  <title>Wallet — Future</title>
  <meta name="description" content="Manage your Future demo wallet and account activity." />
</svelte:head>

<div class="wallet-page">
  <aside class="wallet-sidebar">
    <a class="wallet-brand" href="/">FUTURE<span>•</span></a>
    <div class="wallet-nav-label">PLATFORM</div>
    <a class="wallet-nav" href="/">⌂ <span>Casino</span></a>
    <a class="wallet-nav" href="/#originals">◈ <span>Originals</span></a>
    <div class="wallet-nav-label">YOUR ACCOUNT</div>
    <a class="wallet-nav selected" href="/wallet">▣ <span>Wallet</span></a>
    <a class="wallet-nav" href="/wallet?tab=transactions">▤ <span>Transactions</span></a>
    <a class="wallet-nav" href="/account">◉ <span>Account</span></a>
    <a class="wallet-nav" href="/settings">⚙ <span>Settings</span></a>
    <div class="wallet-sidebar-bottom"><span class="online-indicator"></span><div><b>DEMO WALLET</b><small>Credits only · no cash value</small></div></div>
  </aside>

  <main class="wallet-main">
    <header class="wallet-header">
      <div class="wallet-breadcrumb"><a href="/">Casino</a><span>/</span> Wallet</div>
      <div class="wallet-header-actions">
        <a href="/settings" class="wallet-profile"><span>{email.slice(0,1).toUpperCase() || 'U'}</span><b>Account</b></a>
      </div>
    </header>

    <div class="wallet-title-row">
      <div><div class="wallet-kicker">ACCOUNT CENTER</div><h1>Wallet</h1><p>Manage your balances and review your account activity.</p></div>
      <div class="wallet-total"><small>TOTAL DEMO BALANCE</small><strong>{money(balance)}</strong><span>USD · complimentary credits</span></div>
    </div>

    <div class="wallet-tabs" role="tablist" aria-label="Wallet sections">
      {#each tabs as tab}
        <button class:active={active===tab.id} onclick={() => chooseTab(tab.id)}><span>{tab.icon}</span>{tab.label}</button>
      {/each}
    </div>

    {#if notice}<div class="wallet-notice">{notice}</div>{/if}
    {#if loading}
      <div class="wallet-panel wallet-loading">Loading wallet…</div>
    {:else if active === 'overview'}
      <section class="wallet-overview-grid">
        <article class="wallet-panel wallet-balance-card">
          <div class="wallet-card-top"><span class="wallet-coin-icon">＄</span><span>AVAILABLE BALANCE</span><i>DEMO</i></div>
          <strong>{money(balance)}</strong>
          <p>Your Future account balance. Demo credits cannot be deposited, withdrawn or exchanged.</p>
          <div class="wallet-quick-actions">
            <button onclick={() => chooseTab('deposit')}>Deposit <span>↓</span></button>
            <button onclick={() => chooseTab('send')}>Send <span>↗</span></button>
          </div>
        </article>
        <article class="wallet-panel wallet-shortcuts">
          <div class="wallet-panel-heading"><div><small>WALLET TOOLS</small><h2>Quick access</h2></div><span>•••</span></div>
          {#each tabs.slice(3) as tab}
            <button class="wallet-shortcut" onclick={() => chooseTab(tab.id)}><span>{tab.icon}</span><b>{tab.label}</b><i>›</i></button>
          {/each}
        </article>
      </section>
      <section class="wallet-panel currency-panel">
        <div class="wallet-panel-heading"><div><small>YOUR ASSETS</small><h2>My wallets</h2></div><button class="manage-link" onclick={() => chooseTab('manage')}>Manage wallets ↗</button></div>
        <div class="currency-switch"><button class:active={currencyView==='crypto'} onclick={() => currencyView='crypto'}>Crypto</button><button class:active={currencyView==='local'} onclick={() => currencyView='local'}>Local currency</button></div>
        {#if currencyView==='crypto'}
          <div class="asset-list">
            {#each currencies.filter(item => item.enabled || showEmpty) as coin}
              <div class="asset-row"><span class="coin-symbol" style:background={coin.color}>{coin.symbol.slice(0,1)}</span><div class="asset-name"><b>{coin.name}</b><small>{coin.symbol}</small></div><div class="asset-amount"><b>{Number(assets.find(a=>a.currency===coin.symbol)?.balance||0).toLocaleString('en-US',{maximumFractionDigits:8})} {coin.symbol}</b><small>Internal demo balance</small></div><button class="asset-action" onclick={() => {transferCurrency=coin.symbol;chooseTab('receive');}}>Receive</button><span class="asset-arrow">›</span></div>
            {/each}
          </div>
        {:else}
          <div class="local-currency-row"><span class="usd-icon">$</span><div><b>US Dollar</b><small>USD · Display currency</small></div><strong>{money(balance)}</strong></div>
        {/if}
        <label class="wallet-show-empty"><input type="checkbox" bind:checked={showEmpty}/> Show empty wallets</label>
      </section>
      <section class="wallet-panel transaction-panel">
        <div class="wallet-panel-heading"><div><small>RECENT ACTIVITY</small><h2>Transactions</h2></div><button class="manage-link" onclick={() => chooseTab('transactions')}>View all ↗</button></div>
        {#if transfers.length || transactions.length}
          {#each transfers.slice(0,5) as tx}
            <div class="wallet-transaction"><span class="transaction-symbol">{tx.direction==='sent'?'−':'+'}</span><div><b>{tx.direction==='sent'?'Sent':'Received'} {tx.currency}</b><small>{tx.createdAt?new Date(tx.createdAt).toLocaleString():'—'}</small></div><strong>{tx.direction==='sent'?'−':'+'}{Number(tx.amount).toLocaleString('en-US',{maximumFractionDigits:8})} {tx.currency}</strong></div>
          {/each}
          {#each transactions.slice(0,Math.max(0,5-transfers.length)) as tx}
            <div class="wallet-transaction"><span class="transaction-symbol">{tx.action==='subtract'?'−':'+'}</span><div><b>Demo balance adjustment</b><small>{tx.createdAt?new Date(tx.createdAt).toLocaleString():'—'}</small></div><strong>{tx.action==='subtract'?'−':'+'}{money(tx.amount)}</strong></div>
          {/each}
        {:else}
          <div class="wallet-empty"><span>▤</span><b>No transactions yet</b><small>Your transfers and wallet adjustments will appear here.</small></div>
        {/if}
      </section>
    {:else if active === 'manage'}
      <section class="wallet-panel">
        <div class="wallet-panel-heading"><div><small>ASSET PREFERENCES</small><h2>Manage wallets</h2></div><span class="wallet-muted">Choose which demo assets appear in your list.</span></div>
        <div class="asset-list">
          {#each currencies as coin}
            <div class="asset-row"><span class="coin-symbol" style:background={coin.color}>{coin.symbol.slice(0,1)}</span><div class="asset-name"><b>{coin.name}</b><small>{coin.symbol} · {Number(assets.find(a=>a.currency===coin.symbol)?.balance||0).toLocaleString('en-US',{maximumFractionDigits:8})}</small></div><label class="asset-toggle"><input type="checkbox" checked={coin.enabled} onchange={() => toggleCurrency(coin.symbol)}/><span></span></label></div>
          {/each}
        </div>
      </section>
    {:else if active === 'transactions'}
      <section class="wallet-panel transaction-panel">
        <div class="wallet-panel-heading"><div><small>ACCOUNT HISTORY</small><h2>Transactions</h2></div><span class="wallet-muted">{transactions.length} records</span></div>
        {#if transfers.length || transactions.length}
          {#each transfers as tx}
            <div class="wallet-transaction"><span class="transaction-symbol">{tx.direction==='sent'?'−':'+'}</span><div><b>{tx.direction==='sent'?'Sent':'Received'} {tx.currency}</b><small>{tx.createdAt?new Date(tx.createdAt).toLocaleString():'—'} · {tx.direction==='sent'?'To':'From'} {tx.direction==='sent'?tx.receiverEmail:tx.senderEmail}</small></div><strong>{tx.direction==='sent'?'−':'+'}{Number(tx.amount).toLocaleString('en-US',{maximumFractionDigits:8})} {tx.currency}</strong></div>
          {/each}
          {#each transactions as tx}
            <div class="wallet-transaction"><span class="transaction-symbol">{tx.action==='subtract'?'−':'+'}</span><div><b>Demo balance adjustment</b><small>{tx.createdAt?new Date(tx.createdAt).toLocaleString():'—'}</small></div><strong>{tx.action==='subtract'?'−':'+'}{money(tx.amount)}</strong></div>
          {/each}
        {:else}
          <div class="wallet-empty"><span>▤</span><b>No transactions yet</b><small>Transfers you send or receive will appear here.</small></div>
        {/if}
      </section>
    {:else if active === 'receive'}
      <section class="wallet-panel wallet-action-panel">
        <div class="wallet-action-icon">↓</div><div class="wallet-kicker">PLAYER-TO-PLAYER</div><h2>Receive funds</h2>
        <p>Choose a currency and share its unique Future wallet address with the sender.</p>
        <label class="wallet-form-label">CURRENCY</label>
        <select class="wallet-form-control" bind:value={transferCurrency}>{#each currencies as coin}<option value={coin.symbol}>{coin.name} ({coin.symbol})</option>{/each}</select>
        <div class="receive-address"><small>YOUR {transferCurrency} WALLET ADDRESS</small><code>{assets.find(a=>a.currency===transferCurrency)?.address || 'Loading wallet address…'}</code><button onclick={() => copyAddress(assets.find(a=>a.currency===transferCurrency)?.address || '')} disabled={!assets.find(a=>a.currency===transferCurrency)?.address}>Copy address</button></div>
        <div class="demo-disabled"><b>Internal demo wallet</b><span>This address works only for transfers between Future player accounts. It is not a blockchain deposit address.</span></div>
        <button class="wallet-back-button" onclick={() => chooseTab('overview')}>Back to wallet overview</button>
      </section>
    {:else if active === 'send'}
      <section class="wallet-panel wallet-action-panel">
        <div class="wallet-action-icon">↗</div><div class="wallet-kicker">PLAYER-TO-PLAYER</div><h2>Send funds</h2>
        <p>Transfer your demo currency to another Future player's matching currency wallet.</p>
        <form onsubmit={sendTransfer}>
          <label class="wallet-form-label">CURRENCY</label>
          <select class="wallet-form-control" bind:value={transferCurrency}>{#each currencies as coin}<option value={coin.symbol}>{coin.name} ({coin.symbol}) · {Number(assets.find(a=>a.currency===coin.symbol)?.balance||0).toLocaleString('en-US',{maximumFractionDigits:8})}</option>{/each}</select>
          <label class="wallet-form-label">RECIPIENT WALLET ADDRESS</label><input class="wallet-form-control" bind:value={recipientAddress} placeholder="FUT-USDT-…" required maxlength="100"/>
          <label class="wallet-form-label">AMOUNT ({transferCurrency})</label><input class="wallet-form-control" type="number" min="0.00000001" step="0.00000001" bind:value={transferAmount} placeholder="0.00" required/>
          <div class="wallet-balance-hint">Available: {Number(assets.find(a=>a.currency===transferCurrency)?.balance||0).toLocaleString('en-US',{maximumFractionDigits:8})} {transferCurrency}</div>
          <button class="wallet-disabled-button" type="submit" disabled={transferBusy}>{transferBusy?'Sending…':'Confirm transfer'} <span>→</span></button>
        </form>
        <div class="demo-disabled"><b>Internal demo transfer</b><span>Transfers move demo balances only. They cannot be withdrawn or sent to external crypto wallets.</span></div>
        <button class="wallet-back-button" onclick={() => chooseTab('overview')}>Back to wallet overview</button>
      </section>
    {:else}
      <section class="wallet-panel wallet-action-panel">
        <div class="wallet-action-icon">{active==='deposit'?'↓':active==='withdraw'?'↑':'◇'}</div>
        <div class="wallet-kicker">FUTURE DEMO WALLET</div>
        <h2>{active==='deposit'?'Deposit':active==='withdraw'?'Withdraw':'Buy crypto'}</h2>
        <p>External deposits, withdrawals and crypto purchases are not enabled.</p>
        <div class="demo-disabled"><b>Unavailable in demo mode</b><span>Future currently uses complimentary demo credits only. No real payments or blockchain transfers are processed.</span></div>
        <button class="wallet-back-button" onclick={() => chooseTab('overview')}>Back to wallet overview</button>
      </section>
    {/if}
    <footer class="wallet-footer"><span>FUTURE</span><span>DEMO CREDITS HAVE NO CASH VALUE</span><span class="wallet-credit">Dev by : Yahya</span><a href="/settings">Account settings</a></footer>
  </main>

  <nav class="wallet-mobile-nav" aria-label="Main navigation">
    <a href="/"><span>⌂</span><small>Casino</small></a>
    <a class="active" href="/wallet"><span>▣</span><small>Wallet</small></a>
    <a href="/account"><span>◇</span><small>Account</small></a>
    <a href="/settings"><span>⚙</span><small>Settings</small></a>
  </nav>
</div>

<style>
:global(*){box-sizing:border-box}
:global(body){margin:0;background:#10141b;color:#edf2f7;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.wallet-page{min-height:100vh;background:radial-gradient(ellipse at 76% -8%,#24434d55,transparent 38%),#10141b;color:#edf2f7}
.wallet-sidebar{position:fixed;inset:0 auto 0 0;width:244px;padding:27px 17px;background:#151b24;border-right:1px solid #2b3441;display:flex;flex-direction:column;z-index:5}
.wallet-brand{font-size:24px;font-weight:950;letter-spacing:-1.4px;color:#f5f8fb;text-decoration:none}.wallet-brand span{color:#45ddc8}
.wallet-nav-label{margin:45px 0 12px 11px;color:#788697;font-size:9px;font-weight:900;letter-spacing:1.5px}
.wallet-nav{display:flex;align-items:center;gap:13px;padding:12px 13px;margin:2px 0;border-radius:8px;color:#aab5c3;text-decoration:none;font-size:13px}.wallet-nav span{font-size:12px}.wallet-nav:hover,.wallet-nav.selected{background:#20353d;color:#e8fffb;box-shadow:inset 2px 0 #42d9c6}
.wallet-sidebar-bottom{margin-top:auto;display:flex;gap:10px;align-items:center;padding:13px 9px;border:1px solid #33434d;border-radius:10px;background:#1a242d}.wallet-sidebar-bottom b,.wallet-sidebar-bottom small{display:block}.wallet-sidebar-bottom b{font-size:9px;letter-spacing:1px}.wallet-sidebar-bottom small{font-size:9px;color:#93a2b1;margin-top:4px}.online-indicator{width:8px;height:8px;border-radius:50%;background:#49d9c6;box-shadow:0 0 12px #49d9c688}
.wallet-main{margin-left:244px;padding:0 clamp(20px,4vw,54px);max-width:1600px}
.wallet-header{height:76px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #2b3441}.wallet-breadcrumb{font-size:11px;color:#e4ebf2}.wallet-breadcrumb a{color:#9ba9b8;text-decoration:none}.wallet-breadcrumb span{padding:0 9px;color:#697889}
.wallet-profile{display:flex;align-items:center;gap:9px;color:#c9d4df;text-decoration:none;font-size:11px}.wallet-profile span{width:29px;height:29px;border-radius:50%;display:grid;place-items:center;background:#25464a;color:#6de9d7;font-weight:900}
.wallet-title-row{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:34px 0 24px}.wallet-kicker{font-size:9px;letter-spacing:1.8px;color:#49ddc9;font-weight:900}.wallet-title-row h1{font-size:36px;letter-spacing:-1.4px;margin:8px 0 5px}.wallet-title-row p{font-size:12px;color:#9aa8b7;margin:0}.wallet-total{min-width:220px;padding:15px 18px;border:1px solid #36515a;border-radius:11px;background:linear-gradient(135deg,#1e343b,#1b2530)}.wallet-total small,.wallet-total strong,.wallet-total span{display:block}.wallet-total small{font-size:8px;color:#9aabb7;letter-spacing:1px}.wallet-total strong{font-size:25px;margin:7px 0 3px;color:#65e7d5}.wallet-total span{font-size:9px;color:#95a5b3}
.wallet-tabs{display:flex;gap:5px;overflow-x:auto;padding:0 0 14px;border-bottom:1px solid #2b3441}.wallet-tabs button{display:flex;align-items:center;gap:8px;white-space:nowrap;padding:10px 13px;border:1px solid transparent;border-radius:8px;background:transparent;color:#9caaba;font-size:10px;font-weight:750;cursor:pointer}.wallet-tabs button span{font-size:15px;color:#a8b6c5}.wallet-tabs button.active,.wallet-tabs button:hover{background:#203a40;border-color:#345d60;color:#e9fffb}.wallet-tabs button.active span{color:#5ce4d1}
.wallet-notice{margin-top:18px;padding:13px 15px;border:1px solid #6b5940;border-radius:9px;background:#30291f;color:#f4d6a4;font-size:11px;line-height:1.6}
.wallet-overview-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr);gap:15px;margin-top:20px}.wallet-panel{min-width:0;margin-top:16px;padding:21px;border:1px solid #303b49;border-radius:12px;background:#191f29;box-shadow:0 12px 36px #0002}.wallet-overview-grid .wallet-panel{margin-top:0}
.wallet-balance-card{background:linear-gradient(135deg,#1e343a,#1a242f);border-color:#36575d}.wallet-card-top{display:flex;align-items:center;gap:9px;font-size:9px;color:#a5b4c0;letter-spacing:1px}.wallet-coin-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:9px;background:#28504f;color:#68e9d8;font-size:19px}.wallet-card-top i{margin-left:auto;padding:5px 8px;border-radius:5px;background:#25433f;color:#83ecda;font-size:8px;font-style:normal;font-weight:900}.wallet-balance-card>strong{display:block;font-size:35px;letter-spacing:-1px;margin:21px 0 7px;color:#f1faf9}.wallet-balance-card>p{max-width:390px;font-size:10px;line-height:1.7;color:#a0b0bb}.wallet-quick-actions{display:flex;gap:9px;margin-top:20px}.wallet-quick-actions button{flex:1;padding:11px;border:1px solid #4a7777;border-radius:7px;background:#2d7774;color:white;font-size:10px;font-weight:850}.wallet-quick-actions button+button{background:#242f3b;border-color:#455463;color:#dce5ed}
.wallet-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.wallet-panel-heading small{font-size:8px;color:#7f91a2;font-weight:900;letter-spacing:1.4px}.wallet-panel-heading h2{font-size:17px;margin:5px 0 0}.wallet-panel-heading>span{color:#7e8e9e;font-size:10px}.manage-link{border:0;background:none;color:#5bdcca;font-size:10px;font-weight:800;cursor:pointer}
.wallet-shortcut{width:100%;display:flex;align-items:center;gap:12px;padding:13px 2px;border:0;border-top:1px solid #2b3441;background:transparent;color:#d7e0e9;text-align:left;cursor:pointer}.wallet-shortcut>span{width:29px;height:29px;display:grid;place-items:center;border-radius:8px;background:#24373e;color:#63e1cf;font-size:15px}.wallet-shortcut b{font-size:11px}.wallet-shortcut i{margin-left:auto;color:#7c8b9a;font-size:17px;font-style:normal}
.currency-panel,.transaction-panel{margin-top:16px}.currency-switch{display:flex;gap:4px;margin-bottom:13px;padding:3px;width:max-content;border-radius:8px;background:#121922}.currency-switch button{padding:8px 12px;border:0;border-radius:6px;background:transparent;color:#9cabb9;font-size:10px;cursor:pointer}.currency-switch button.active{background:#2a3d45;color:#edfffb}
.asset-list{display:flex;flex-direction:column}.asset-row{display:flex;align-items:center;gap:12px;padding:12px 2px;border-top:1px solid #2b3441}.coin-symbol{width:34px;height:34px;display:grid;place-items:center;flex:none;border-radius:50%;color:#101820;font-size:13px;font-weight:950}.asset-name{min-width:0}.asset-name b,.asset-name small,.asset-amount b,.asset-amount small{display:block}.asset-name b{font-size:11px}.asset-name small,.asset-amount small{font-size:9px;color:#8e9cab;margin-top:4px}.asset-amount{margin-left:auto;text-align:right}.asset-amount b{font-size:10px;color:#dce6ee}.asset-arrow{color:#718192;font-size:17px}.asset-action{border:1px solid #3b6665;border-radius:6px;background:#203a40;color:#67e4d2;padding:6px 9px;font-size:9px;cursor:pointer}
.local-currency-row{display:flex;align-items:center;gap:12px;padding:13px 2px;border-top:1px solid #2b3441}.usd-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:#2a514c;color:#7ce8d8;font-weight:900}.local-currency-row div b,.local-currency-row div small{display:block}.local-currency-row div b{font-size:11px}.local-currency-row div small{font-size:9px;color:#91a0af;margin-top:4px}.local-currency-row strong{margin-left:auto;font-size:12px}
.wallet-show-empty{display:flex;align-items:center;gap:8px;margin-top:12px;color:#96a5b4;font-size:10px}.wallet-show-empty input{accent-color:#40d7c4}
.wallet-transaction{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid #2b3441}.transaction-symbol{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#203b3a;color:#62e4d2;font-weight:900}.wallet-transaction div b,.wallet-transaction div small{display:block}.wallet-transaction div b{font-size:10px}.wallet-transaction div small{font-size:9px;color:#91a0af;margin-top:4px}.wallet-transaction strong{margin-left:auto;font-size:11px;color:#6ce4d2}
.wallet-empty{min-height:130px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#5cdec9}.wallet-empty>span{font-size:25px}.wallet-empty b{margin-top:9px;color:#e6edf4;font-size:11px}.wallet-empty small{margin-top:5px;color:#8c9baa;font-size:9px}
.wallet-muted{font-size:10px;color:#8d9baa}.asset-toggle{margin-left:auto}.asset-toggle input{accent-color:#3bd7c3;width:18px;height:18px}
.wallet-action-panel{max-width:620px;margin:24px auto;text-align:center;padding:35px}.wallet-action-icon{width:54px;height:54px;margin:0 auto 18px;display:grid;place-items:center;border-radius:15px;background:#25484b;color:#6be8d5;font-size:25px}.wallet-action-panel h2{font-size:25px;margin:9px 0}.wallet-action-panel>p{font-size:11px;color:#9aa8b7;line-height:1.7}.demo-disabled{display:flex;flex-direction:column;gap:6px;margin:20px 0;padding:15px;border:1px solid #6b5940;border-radius:9px;background:#30291f;text-align:left}.demo-disabled b{font-size:11px;color:#f3d6a7}.demo-disabled span{font-size:10px;line-height:1.7;color:#c5b69e}.wallet-disabled-button{width:100%;padding:13px;border:0;border-radius:8px;background:linear-gradient(110deg,#43dfc8,#2bb8ba);color:#09211e;font-size:11px;font-weight:900;cursor:pointer}.wallet-back-button{margin-top:14px;border:0;background:none;color:#a7b4c1;font-size:10px;cursor:pointer}.wallet-form-label{display:block;margin:16px 0 7px;text-align:left;color:#8fa0ae;font-size:9px;font-weight:850;letter-spacing:1px}.wallet-form-control{display:block;width:100%;min-height:43px;padding:10px 12px;border:1px solid #3b4754;border-radius:7px;background:#111923;color:#edf4fa;font-size:11px;outline:none}.wallet-form-control:focus{border-color:#4ad9c8}.receive-address{display:flex;flex-direction:column;gap:10px;margin:18px 0;padding:15px;border:1px solid #36565a;border-radius:9px;background:#14252a;text-align:left}.receive-address small{font-size:8px;letter-spacing:1px;color:#9db0b9}.receive-address code{overflow-wrap:anywhere;color:#74e6d6;font-size:11px}.receive-address button{align-self:flex-start;padding:8px 12px;border:1px solid #3c7471;border-radius:6px;background:#244744;color:#d9fffa;font-size:10px;cursor:pointer}.wallet-balance-hint{margin:10px 0;text-align:left;color:#91a2af;font-size:10px}
.wallet-loading{margin-top:25px;padding:30px;text-align:center;color:#a3b0be}.wallet-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:35px;padding:18px 0;border-top:1px solid #2b3441;color:#788898;font-size:8px;letter-spacing:1px}.wallet-footer span:first-child{color:#e8eff5;font-weight:950;font-size:13px}.wallet-footer a{color:#53dcc9;text-decoration:none}
@media(max-width:950px){.wallet-main{padding:0 22px}.wallet-overview-grid{grid-template-columns:1fr}}
.wallet-mobile-nav{display:none}
@media(max-width:720px){.wallet-mobile-nav{position:fixed;z-index:30;inset:auto 0 0;display:flex;justify-content:space-around;padding:9px 5px calc(9px + env(safe-area-inset-bottom));border-top:1px solid #35434f;background:#151d27f5;backdrop-filter:blur(16px)}.wallet-mobile-nav a{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:58px;color:#92a2b1;text-decoration:none;font-size:17px}.wallet-mobile-nav a small{font-size:8px}.wallet-mobile-nav a.active{color:#5ce3d0}.wallet-page{padding-bottom:70px}.wallet-sidebar{position:relative;inset:auto;width:auto;padding:15px 14px;display:flex;flex-direction:row;align-items:center;gap:8px;overflow-x:auto;border-right:0;border-bottom:1px solid #2b3441}.wallet-brand{font-size:20px;margin-right:9px}.wallet-nav-label,.wallet-sidebar-bottom{display:none}.wallet-nav{flex:none;padding:9px 10px;font-size:10px;gap:6px}.wallet-nav span{display:inline}.wallet-main{margin:0;padding:0 14px}.wallet-header{height:58px}.wallet-title-row{align-items:flex-start;flex-direction:column;padding:24px 0 18px}.wallet-title-row h1{font-size:30px}.wallet-total{width:100%}.wallet-tabs{gap:2px}.wallet-tabs button{padding:9px 10px;font-size:9px}.wallet-panel{padding:16px}.wallet-balance-card>strong{font-size:30px}.wallet-footer{flex-wrap:wrap;justify-content:center;text-align:center}.wallet-action-panel{margin:18px auto;padding:24px 17px}}
</style>
