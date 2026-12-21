<script>
  import { onDestroy, onMount } from 'svelte';
  let bet = 10;
  let balance = 1000;
  let roundId = '';
  let startedAt = 0;
  let multiplier = 1;
  let running = false;
  let crashed = false;
  let status = 'Set your stake and launch the flight.';
  let statusType = '';
  let payout = 0;
  let tick;
  $: cashoutValue = Math.floor(Number(bet || 0) * multiplier * 100) / 100;
  $: planeX = Math.min(88, 12 + (multiplier - 1) * 18);
  $: planeY = Math.max(15, 82 - (multiplier - 1) * 16);
  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  async function loadBalance(){const r=await fetch('/api/wallet');if(r.ok){const d=await r.json();balance=d.balance;}}
  async function start(){
    if(running)return;
    const amount=Number(bet);
    if(!Number.isFinite(amount)||amount<.1||amount>100000){status='Enter a stake between $0.10 and $100,000.';statusType='error';return;}
    status='Preparing takeoff…';statusType='';
    const r=await fetch('/api/games/crash/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({bet:amount})});
    const d=await r.json();
    if(!r.ok){status=d.error||'Could not start.';statusType='error';return;}
    roundId=d.roundId;startedAt=d.startedAt;balance=d.balance;multiplier=1;payout=0;running=true;crashed=false;status='IN FLIGHT · Cash out before the crash.';statusType='';
    clearInterval(tick);
    let checkingStatus=false;
    tick=setInterval(async()=>{
      if(!running || checkingStatus)return;
      checkingStatus=true;
      try{
        const check=await fetch('/api/games/crash/status',{cache:'no-store'});
        if(check.ok){
          const state=await check.json();
          multiplier=Number(state.multiplier)||multiplier;
          if(state.crashed){
            multiplier=Number(state.multiplier)||multiplier;
            running=false;
            crashed=true;
            clearInterval(tick);
            balance=Number(state.balance);
            status='CRASHED · You lost this demo bet.';
            statusType='error';
          }
        }
      }catch(error){
        console.error('Crash status check failed',error);
      }finally{checkingStatus=false;}
    },100);
  }
  async function cashout(){
    if(!running)return;
    const r=await fetch('/api/games/crash/cashout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({roundId})});
    const d=await r.json();clearInterval(tick);running=false;
    if(!r.ok){if(d.crashed){crashed=true;multiplier=d.multiplier||multiplier;await loadBalance();status='CRASHED · You lost this demo bet.';statusType='error';}else{status=d.error||'Flight ended.';statusType='error';}return;}
    payout=d.payout;balance=d.balance;multiplier=d.multiplier;status='CASHED OUT · '+d.multiplier.toFixed(2)+'x · '+money(d.payout);statusType='good';
  }
  onMount(loadBalance);onDestroy(()=>clearInterval(tick));
</script>
<svelte:head><title>Crash — Future</title><meta name="theme-color" content="#0c0815"/></svelte:head>
<div class="game-page crash-page">
  <header class="game-top"><a class="logo" href="/">FUTURE<span class="logo-reg">®</span></a><nav class="game-nav-links"><a href="/">← ALL GAMES</a><span>FUTURE ARCADE / DEMO</span></nav></header>
  <div class="game-title"><div><div class="eyebrow">FUTURE ARCADE / LIVE FLIGHT</div><h1>Crash<span>.</span></h1></div><span class="demo-badge"> DEMO ROUND</span></div>
  <div class="crash-layout">
    <section class:crashed class="crash-board">
      <div class="flight-status"><i class:active={running}></i>{crashed?'FLIGHT CRASHED':running?'FLIGHT IN PROGRESS':'READY FOR TAKEOFF'}</div>
      <div class:live={running} class:crashed class="multiplier-display">{multiplier.toFixed(2)}<small>x</small></div>
      <div class="flight-stage">
        <svg class="flight-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="flightGradient" x1="0" x2="1"><stop offset="0%" stop-color="#7850b9"/><stop offset="100%" stop-color="#c7a8ff"/></linearGradient></defs>
          <path d="M5 88 C22 87 26 75 39 76 S57 56 67 54 S80 27 95 15" fill="none" stroke="#5b456f" stroke-width="1.1" stroke-dasharray="2 3"/>
          <path d="M5 88 C22 87 26 75 39 76 S57 56 67 54 S80 27 95 15" fill="none" stroke="url(#flightGradient)" stroke-width="1.8" stroke-linecap="round" pathLength="100" stroke-dasharray={running?Math.min(100,Math.max(4,(multiplier-1)*15))+' 100':'0 100'}/>
          <circle cx={planeX} cy={planeY} r="2.2" fill="#d9c5ff" />
        </svg>
        {#if crashed}<div class="explosion" style="left:{planeX}%;top:{planeY}%">💥</div>{:else}<div class="plane" style="left:{planeX}%;top:{planeY}%">✈</div>{/if}
        <div class="cloud cloud-one">☁</div><div class="cloud cloud-two">☁</div>
        <div class="stage-label stage-start">TAKE OFF</div><div class="stage-label stage-end">THE SKY IS THE LIMIT</div>
      </div>
      <div class:crash-caption={crashed} class="board-caption">{crashed?'CRASHED · BET LOST':running?'MULTIPLIER IS CLIMBING':'PLACE A DEMO BET TO BEGIN'}</div>
    </section>
    <aside class="game-controls">
      <div class="panel-heading"><span>YOUR FLIGHT</span><span class="panel-live"><i></i> LIVE DEMO</span></div>
      <label for="bet">YOUR BET <span>USD ($)</span></label>
      <div class="money-input"><span>$</span><input id="bet" type="number" min="0.10" max="100000" step="0.01" bind:value={bet} disabled={running}/></div>
      <div class="bet-shortcuts"><button disabled={running} onclick={()=>bet=1}>$1</button><button disabled={running} onclick={()=>bet=5}>$5</button><button disabled={running} onclick={()=>bet=10}>$10</button><button disabled={running} onclick={()=>bet=Math.min(100000,Math.round(Number(bet)*2*100)/100)}>2×</button></div>
      <div class="cashout-preview"><small>ESTIMATED CASH OUT</small><strong>{money(cashoutValue)}</strong><span>{multiplier.toFixed(2)}x multiplier</span></div>
      <button class="play-btn" disabled={running} onclick={start}>✈ START FLIGHT</button>
      <button class="cash-btn" disabled={!running} onclick={cashout}><span>CASH OUT</span><b>{money(cashoutValue)} · {multiplier.toFixed(2)}x</b></button>
      <div class="control-stat"><span>Potential at 2.00x</span><b>{money(Number(bet)*2)}</b></div>
      <div class:bad={statusType==='error'} class:good={statusType==='good'} class="game-status">{status}</div>
    </aside>
  </div>
  <p class="game-disclaimer">DEMO MODE ONLY · Credits are fictional, have no cash value and cannot be deposited or withdrawn.</p>
</div>
<style>
:global(.game-page),:global(main.game){min-height:100vh!important;padding:0 clamp(16px,5vw,76px) 48px!important;background:#101010!important;color:#f3f3ef!important;font-family:Manrope,Arial,sans-serif!important}
:global(.game-top),:global(.game header){height:76px!important;display:flex!important;align-items:center!important;gap:22px!important;border-bottom:1px solid #303030!important;background:transparent!important}
:global(.game-top .logo),:global(.game header .logo){font:700 19px 'Space Grotesk',sans-serif!important;letter-spacing:.16em!important;color:#f4f4f0!important}
:global(.game-top-right){margin-left:auto;display:flex;align-items:center;gap:22px}
:global(.game-nav-links){margin-left:auto;display:flex;align-items:center;gap:22px;font:9px 'DM Mono',monospace;letter-spacing:.1em;color:#858585}
:global(.game-nav-links a),:global(.game .back-link),:global(.game-page .back-link),:global(.game header>a:last-child){color:#aaa!important;font:9px 'DM Mono',monospace!important;letter-spacing:.1em!important}
:global(.game-title),:global(.game .heading){max-width:1380px!important;margin:48px auto 26px!important;display:flex!important;justify-content:space-between!important;align-items:end!important;gap:18px!important}
:global(.game-title h1),:global(.game .heading h1){font:600 clamp(44px,6vw,70px)/.95 'Space Grotesk',sans-serif!important;letter-spacing:-.07em!important;margin:12px 0 0!important;color:#f4f4f0!important}
:global(.game-title h1 span),:global(.game .heading h1 span){color:#777!important}
:global(.game-title p),:global(.game .heading p){color:#929292!important;font-size:12px!important;line-height:1.7!important}
:global(.game-title .eyebrow),:global(.game .heading small),:global(.game .eyebrow){font:9px 'DM Mono',monospace!important;letter-spacing:.12em!important;color:#929292!important}
:global(.demo-badge),:global(.game .tag){padding:8px 10px!important;border:1px solid #444!important;border-radius:0!important;background:#1a1a1a!important;color:#c4c4bd!important;font:9px 'DM Mono',monospace!important;letter-spacing:.1em!important}
:global(.crash-layout),:global(.keno-layout),:global(.game .layout){max-width:1380px!important;margin:0 auto!important;display:grid!important;grid-template-columns:minmax(0,1.55fr) minmax(285px,.72fr)!important;gap:15px!important;align-items:stretch!important}
:global(.crash-board),:global(.keno-board-wrap),:global(.game .board),:global(.game .stage){min-width:0!important;position:relative!important;background:#171717!important;border:1px solid #383838!important;border-radius:0!important;box-shadow:none!important;padding:22px!important}
:global(.game-controls),:global(.game .controls){background:#171717!important;border:1px solid #383838!important;border-radius:0!important;padding:21px!important;display:flex!important;flex-direction:column!important;gap:13px!important}
:global(.panel-heading),:global(.cap){display:flex!important;justify-content:space-between!important;align-items:center!important;padding-bottom:14px!important;border-bottom:1px solid #333!important;color:#ddd!important;font:9px 'DM Mono',monospace!important;letter-spacing:.12em!important}
:global(.panel-live),:global(.cap i){color:#aaa!important;font:8px 'DM Mono',monospace!important}
:global(.panel-live i),:global(.cap i){display:inline-block!important;width:6px!important;height:6px!important;border-radius:50%!important;background:#aaa!important;margin-right:6px!important}
:global(.game-controls label),:global(.game .controls label){display:flex!important;justify-content:space-between!important;color:#aaa!important;font:9px 'DM Mono',monospace!important;letter-spacing:.1em!important}
:global(.game-controls label span){color:#666!important}
:global(.money-input),:global(.game .amount){height:45px!important;display:flex!important;align-items:center!important;gap:10px!important;padding:0 12px!important;border:1px solid #444!important;background:#101010!important;border-radius:0!important;color:#ddd!important}
:global(.money-input input),:global(.game .amount input){min-width:0!important;width:100%!important;background:transparent!important;border:0!important;outline:0!important;color:#f5f5f0!important;font:13px 'DM Mono',monospace!important}
:global(.bet-shortcuts),:global(.game .quick),:global(.game .presets),:global(.game .seg),:global(.game .mine-options){display:flex!important;flex-wrap:wrap!important;gap:6px!important}
:global(.bet-shortcuts button),:global(.game .quick button),:global(.game .presets button),:global(.game .seg button),:global(.game .mine-options button),:global(.pick-actions button){min-height:32px!important;padding:0 10px!important;border:1px solid #3c3c3c!important;border-radius:0!important;background:#202020!important;color:#aaa!important;font:9px 'DM Mono',monospace!important}
:global(.bet-shortcuts button:hover),:global(.game .quick button:hover),:global(.game .presets button:hover),:global(.game .seg button:hover),:global(.game .mine-options button:hover),:global(.pick-actions button:hover){border-color:#aaa!important;color:#fff!important}
:global(.game .chosen),:global(.game .presets button.chosen),:global(.game .seg button.chosen),:global(.game .mine-options button.chosen){background:#e6e6df!important;color:#111!important;border-color:#e6e6df!important}
:global(.play-btn),:global(.cash-btn),:global(.game .primary){min-height:46px!important;padding:0 14px!important;border:1px solid #e5e5df!important;border-radius:0!important;background:#e5e5df!important;color:#111!important;font:700 10px 'DM Mono',monospace!important;letter-spacing:.08em!important}
:global(.play-btn:hover),:global(.cash-btn:hover),:global(.game .primary:hover){background:transparent!important;color:#eee!important}
:global(.play-btn:disabled),:global(.cash-btn:disabled),:global(.game .primary:disabled){opacity:.35!important}
:global(.cashout-preview),:global(.control-stat),:global(.game .metric),:global(.game .result-panel),:global(.game .payout){padding:13px!important;border:1px solid #383838!important;border-radius:0!important;background:#202020!important;color:#bbb!important}
:global(.cashout-preview small),:global(.result-panel small),:global(.game .metric span),:global(.game .payout small){display:block!important;color:#888!important;font:8px 'DM Mono',monospace!important;letter-spacing:.1em!important}
:global(.cashout-preview strong),:global(.result-panel strong),:global(.game .metric b),:global(.game .payout b){display:block!important;margin-top:7px!important;color:#f3f3ef!important;font:600 21px 'Space Grotesk',sans-serif!important}
:global(.cashout-preview span){display:block!important;margin-top:5px!important;color:#888!important;font-size:9px!important}
:global(.control-stat){display:flex!important;align-items:center!important;justify-content:space-between!important;font-size:10px!important}
:global(.control-stat b){color:#eee!important;font:11px 'DM Mono',monospace!important}
:global(.game-status),:global(.game .controls>p){margin:0!important;padding:12px!important;border:1px solid #383838!important;background:#202020!important;color:#aaa!important;font-size:10px!important;line-height:1.6!important}
:global(.game-status.good),:global(.game .good){color:#ddd!important;border-color:#777!important}
:global(.game-status.bad),:global(.game .bad){color:#eee!important;border-color:#999!important}
:global(.flight-status),:global(.stage-label),:global(.boardtop),:global(.boardfoot),:global(.board-heading),:global(.grid-toolbar),:global(.draw-title){color:#aaa!important;font:9px 'DM Mono',monospace!important;letter-spacing:.1em!important}
:global(.flight-status){padding-bottom:12px!important;border-bottom:1px solid #333!important}
:global(.flight-status i){display:inline-block!important;width:6px!important;height:6px!important;border-radius:50%!important;background:#777!important;margin-right:8px!important}
:global(.flight-status i.active){background:#eee!important;box-shadow:0 0 12px #fff8!important}
:global(.multiplier-display){font:600 clamp(55px,8vw,100px)/1 'Space Grotesk',sans-serif!important;letter-spacing:-.08em!important;color:#f4f4ef!important;text-align:center!important;padding:20px 0 8px!important}
:global(.multiplier-display small){font-size:.38em!important;color:#888!important;margin-left:5px!important}
:global(.flight-stage){height:280px!important;position:relative!important;overflow:hidden!important;background:radial-gradient(ellipse at 70% 80%,#292929,#171717 65%)!important;border:1px solid #333!important}
:global(.flight-svg){position:absolute!important;inset:0!important;width:100%!important;height:100%!important}
:global(.flight-svg path:last-of-type){stroke:#eee!important}
:global(.plane),:global(.explosion){position:absolute!important;transform:translate(-50%,-50%)!important;color:#fff!important;font-size:24px!important}
:global(.cloud){color:#555!important}
:global(.board-caption){padding-top:12px!important;color:#888!important;font:8px 'DM Mono',monospace!important;letter-spacing:.12em!important}
:global(.crash-caption){color:#ddd!important}
:global(.game .tiles){display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:9px!important;padding:20px 0!important}
:global(.game .tile){aspect-ratio:1!important;min-width:0!important;display:grid!important;place-items:center!important;border:1px solid #414141!important;border-radius:0!important;background:linear-gradient(145deg,#292929,#1d1d1d)!important;color:#eee!important}
:global(.game .tile:hover:not(:disabled)){border-color:#bbb!important;transform:translateY(-2px)!important}
:global(.game .tile.safe){background:#242d28!important;border-color:#63786b!important}
:global(.game .tile.mine){background:#302020!important;border-color:#765050!important}
:global(.safe-gem),:global(.bomb-icon){width:58%!important;height:58%!important}
:global(.tile-question){font-size:24px!important;color:#777!important}
:global(.boardtop),:global(.boardfoot){display:flex!important;justify-content:space-between!important;padding:8px 0!important;border-bottom:1px solid #333!important}
:global(.boardfoot){border-top:1px solid #333!important;border-bottom:0!important}
:global(.boardtop b),:global(.boardfoot strong){color:#eee!important}
:global(.game .numbers){display:grid!important;grid-template-columns:repeat(8,minmax(0,1fr))!important;gap:7px!important;margin:14px 0!important}
:global(.number-tile){aspect-ratio:1!important;min-width:0!important;position:relative!important;display:grid!important;place-items:center!important;border:1px solid #414141!important;border-radius:0!important;background:#202020!important;color:#aaa!important}
:global(.number-tile.selected){border-color:#aaa!important;background:#303030!important;color:#fff!important}
:global(.number-tile.hit){border-color:#ddd!important;background:#e5e5df!important;color:#111!important}
:global(.number-tile.miss){opacity:.45!important}
:global(.tile-number){font:11px 'DM Mono',monospace!important}
:global(.tile-check),:global(.tile-selected){position:absolute!important;right:5px!important;top:3px!important;font-size:9px!important}
:global(.grid-toolbar),:global(.draw-area){padding:12px 0!important;border-top:1px solid #333!important}
:global(.draw-progress){height:3px!important;background:#333!important;margin:10px 0!important}
:global(.draw-progress span){display:block!important;height:100%!important;background:#eee!important}
:global(.drawn-balls){display:flex!important;flex-wrap:wrap!important;gap:7px!important;min-height:35px!important}
:global(.drawn-balls span){width:30px!important;height:30px!important;display:grid!important;place-items:center!important;border:1px solid #555!important;background:#252525!important;color:#ddd!important;font:9px 'DM Mono',monospace!important}
:global(.drawn-balls span.hit){background:#eee!important;color:#111!important}
:global(.payout-strip){max-width:1380px!important;margin:22px auto 0!important;padding:22px!important;border:1px solid #383838!important;background:#171717!important}
:global(.payout-heading){display:flex!important;align-items:center!important;justify-content:space-between!important}
:global(.payout-heading h2){font:600 24px 'Space Grotesk',sans-serif!important;margin:7px 0!important}
:global(.payout-heading p){font-size:10px!important;color:#888!important}
:global(.payout-cards),:global(.payout-ladder){display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:7px!important;margin-top:14px!important}
:global(.payout-card),:global(.payout-step){padding:12px!important;border:1px solid #3a3a3a!important;background:#202020!important;display:grid!important;gap:6px!important}
:global(.payout-card.active),:global(.payout-step.winning){border-color:#aaa!important}
:global(.payout-card span),:global(.payout-step span){font:8px 'DM Mono',monospace!important;color:#888!important}
:global(.payout-card strong),:global(.payout-step b){font:600 17px 'Space Grotesk',sans-serif!important;color:#eee!important}
:global(.payout-card small),:global(.payout-step small){font-size:9px!important;color:#888!important}
:global(.current-payout-title){display:flex!important;justify-content:space-between!important;margin-top:20px!important;color:#aaa!important;font-size:9px!important}
:global(.game .pyramid){min-height:360px!important;background:radial-gradient(ellipse at 50% 75%,#262626,#171717 65%)!important;display:grid!important;place-items:center!important;overflow:hidden!important}
:global(.plinko-field){width:100%!important;max-height:390px!important}
:global(.peg){fill:#777!important;stroke:#aaa!important;stroke-width:1!important}
:global(.peg-hit){fill:#fff!important;filter:drop-shadow(0 0 6px #fff)!important}
:global(.plinko-ball){fill:#fff!important;stroke:#aaa!important;stroke-width:2!important}
:global(.game .bins){display:flex!important;gap:3px!important;margin-top:7px!important}
:global(.game .bin){flex:1!important;min-width:0!important;padding:8px 1px!important;text-align:center!important;background:#292929!important;border:1px solid #444!important;color:#bbb!important;font:8px 'DM Mono',monospace!important}
:global(.game .bin.landed){background:#eee!important;color:#111!important;border-color:#fff!important}
:global(.game .result){padding:35px 10px!important;text-align:center!important;font:600 clamp(55px,8vw,90px) 'Space Grotesk',sans-serif!important;letter-spacing:-.08em!important;color:#eee!important}
:global(.game .result small){font-size:.4em!important;color:#888!important}
:global(.game .scale-track){height:5px!important;background:#333!important;position:relative!important}
:global(.game .scale-fill){height:100%!important;background:#eee!important}
:global(.game .marker){position:absolute!important;top:-6px!important;width:2px!important;height:17px!important;background:#aaa!important}
:global(.game .scale-labels){display:flex!important;justify-content:space-between!important;margin-top:10px!important;color:#777!important;font:8px 'DM Mono',monospace!important}
:global(.game .outcome){margin:25px 0!important;padding:12px!important;text-align:center!important;border:1px solid #444!important;background:#202020!important;color:#aaa!important;font:9px 'DM Mono',monospace!important}
:global(.game .outcome.won){color:#eee!important;border-color:#aaa!important}
:global(.game .outcome.lost){color:#aaa!important}
:global(.game footer),:global(.game-disclaimer){max-width:1380px!important;margin:22px auto 0!important;color:#777!important;font:8px 'DM Mono',monospace!important;letter-spacing:.08em!important}
:global(.game-balance),:global(.game .balance){display:none!important}
@media(max-width:760px){
:global(.game-page),:global(main.game){padding:0 14px 32px!important}
:global(.game-title),:global(.game .heading){margin:30px auto 18px!important;align-items:flex-start!important}
:global(.crash-layout),:global(.keno-layout),:global(.game .layout){grid-template-columns:minmax(0,1fr)!important}
:global(.crash-board),:global(.keno-board-wrap),:global(.game .board),:global(.game .stage){padding:13px!important}
:global(.game-controls),:global(.game .controls){padding:15px!important}
:global(.game .numbers){grid-template-columns:repeat(5,minmax(0,1fr))!important}
:global(.payout-cards),:global(.payout-ladder){grid-template-columns:repeat(2,minmax(0,1fr))!important}
:global(.flight-stage){height:210px!important}
:global(.game-nav-links){gap:12px!important;font-size:8px!important}
:global(.game .tiles){gap:6px!important}
}
@media(prefers-reduced-motion:reduce){:global(*),:global(*:before),:global(*:after){animation-duration:.01ms!important;transition-duration:.01ms!important}}
</style>
