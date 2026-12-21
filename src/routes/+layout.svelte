<script>
  import { onMount } from 'svelte';
  import '../app.css';

  let signedIn = false;
  let balance = 0;
  const money = value => '$' + Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function refreshGlobalBalance() {
    try {
      const meResponse = await fetch('/api/me', { cache: 'no-store' });
      if (!meResponse.ok) {
        signedIn = false;
        balance = 0;
        return;
      }
      const walletResponse = await fetch('/api/wallet', { cache: 'no-store' });
      if (!walletResponse.ok) return;
      const wallet = await walletResponse.json();
      balance = Number(wallet.balance || 0);
      signedIn = true;
    } catch {}
  }

  onMount(() => {
    refreshGlobalBalance();
    const interval = setInterval(refreshGlobalBalance, 2500);
    const refreshOnFocus = () => refreshGlobalBalance();
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refreshOnFocus);
    };
  });
</script>

{#if signedIn}
  <a class="future-global-balance" href="/wallet" aria-label="Open wallet. Current demo balance {money(balance)}">
    <span class="global-wallet-icon">$</span>
    <span class="global-balance-copy"><small>MY BALANCE</small><b>{money(balance)}</b></span>
    <span class="global-balance-add" aria-hidden="true">+</span>
  </a>
{/if}

<slot />

<style>
  .future-global-balance {
    position: fixed; z-index: 85; top: 10px; right: 16px;
    display: flex; align-items: center; gap: 9px; min-height: 43px;
    padding: 5px 8px 5px 6px; border: 1px solid #3c4930; border-radius: 9px;
    background: #171b15f5; color: #f5f7ef; text-decoration: none;
    box-shadow: 0 5px 22px #0005; backdrop-filter: blur(14px);
    transition: border-color .18s, transform .18s;
  }
  .future-global-balance:hover { border-color: #c8ff38; transform: translateY(-1px); }
  .global-wallet-icon {
    width: 29px; height: 29px; display: grid; place-items: center;
    border-radius: 7px; background: #c8ff38; color: #171a10;
    font-size: 15px; font-weight: 950;
  }
  .global-balance-copy { display: flex; flex-direction: column; gap: 2px; }
  .global-balance-copy small { color: #a6ad91; font-size: 7px; font-weight: 900; letter-spacing: 1px; }
  .global-balance-copy b { font-size: 12px; font-weight: 850; font-variant-numeric: tabular-nums; }
  .global-balance-add {
    width: 20px; height: 20px; display: grid; place-items: center;
    margin-left: 2px; border-radius: 6px; background: #2c3820;
    color: #d9ff91; font-size: 15px; font-weight: 800;
  }
  :global(.future-header .header-balance), :global(.game-top .game-balance) { display: none !important; }
  :global(.future-header .header-actions), :global(.game-top .game-top-right),
  :global(.wallet-header .wallet-header-actions), :global(.account-head nav) { padding-right: 180px; }
  @media (max-width: 640px) {
    .future-global-balance { top: 8px; right: 8px; min-height: 38px; gap: 6px; padding: 4px 6px 4px 4px; }
    .global-wallet-icon { width: 26px; height: 26px; }
    .global-balance-copy small { font-size: 6px; }
    .global-balance-copy b { font-size: 11px; }
    .global-balance-add { width: 18px; height: 18px; }
    :global(.future-header .header-actions), :global(.game-top .game-top-right),
    :global(.wallet-header .wallet-header-actions), :global(.account-head nav) { padding-right: 145px; }
  }
</style>
