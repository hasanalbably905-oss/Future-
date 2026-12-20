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
  <header class="game-top"><a class="logo" href="/">FUTURE</a><div class="game-top-right"><div class="game-balance"><small>DEMO WALLET</small><b>{money(balance)}</b></div><a class="back-link" href="/">← Lobby</a></div></header>
  <div class="game-title"><div><div class="eyebrow">FUTURE ARCADE / LIVE FLIGHT</div><h1>Crash<span>.</span></h1></div><span class="demo-badge"><span class="ai-mark">AI</span> DEMO ROUND</span></div>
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
.game-page{max-width:1320px;margin:auto;padding:0 28px 50px;color:#f4efff}.game-top{height:82px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #302440}.game-top-right{display:flex;align-items:center;gap:22px}.game-balance small,.game-balance b{display:block}.game-balance small{font-size:8px;color:#a99ab9;letter-spacing:1px}.game-balance b{font-size:13px;margin-top:4px}.back-link{font-size:11px;color:#c5aaff}.game-title{display:flex;justify-content:space-between;align-items:center;margin:35px 0 22px}.game-title h1{font-size:39px;margin:8px 0;letter-spacing:-1px}.game-title h1 span{color:#c2a5ff}.eyebrow{font-size:9px;letter-spacing:1.8px;color:#ad91d5;font-weight:900}.demo-badge{font-size:9px;color:#ddcaff;border:1px solid #644c82;background:#211832;padding:9px 12px;border-radius:8px}.crash-layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:18px}.crash-board,.game-controls{border:1px solid #3b2b4e;border-radius:18px;background:#151020}.crash-board{min-height:510px;position:relative;overflow:hidden;display:flex;align-items:center;flex-direction:column;padding:26px 25px 55px;background:radial-gradient(ellipse at 50% 90%,#392457,#1a1227 54%,#100c19)}.crash-board.crashed{background:radial-gradient(ellipse at 50% 55%,#63202d,#24101c 58%,#100c19);border-color:#a83d50;animation:crashFlash .55s ease-out 2}.crash-board.crashed:before{background-image:linear-gradient(#ff65750d 1px,transparent 1px),linear-gradient(90deg,#ff65750d 1px,transparent 1px)}.crash-board:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#d9c5ff0b 1px,transparent 1px),linear-gradient(90deg,#d9c5ff0b 1px,transparent 1px);background-size:42px 42px;mask-image:linear-gradient(transparent,#000)}.flight-status{z-index:1;display:flex;align-items:center;gap:8px;color:#aa9bbd;font-size:9px;letter-spacing:1.5px;font-weight:900}.flight-status i,.panel-live i{width:7px;height:7px;border-radius:50%;background:#756080}.flight-status i.active,.panel-live i{background:#b89aff;box-shadow:0 0 12px #b89aff}.multiplier-display{z-index:1;margin-top:28px;font-size:clamp(74px,11vw,126px);font-weight:950;letter-spacing:-7px;color:#f0eaff;text-shadow:0 8px 40px #0008}.multiplier-display small{font-size:31px;color:#bda5e2;letter-spacing:0}.multiplier-display.live{color:#d4baff;text-shadow:0 0 45px #b89aff66}.multiplier-display.crashed{color:#ff596d;text-shadow:0 0 35px #ff263f99;animation:redPulse .5s ease-in-out 3}.explosion{position:absolute;z-index:4;transform:translate(-50%,-50%);font-size:76px;filter:drop-shadow(0 0 24px #ff344e);animation:explode .7s cubic-bezier(.1,.8,.2,1) both}.crash-caption{color:#ff7182!important;font-weight:950}@keyframes explode{0%{opacity:0;transform:translate(-50%,-50%) scale(.15) rotate(-25deg)}45%{opacity:1;transform:translate(-50%,-50%) scale(1.45) rotate(12deg)}100%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(0)}}@keyframes crashFlash{0%{box-shadow:inset 0 0 0 #ff334400}40%{box-shadow:inset 0 0 100px #ff334455}100%{box-shadow:inset 0 0 0 #ff334400}}@keyframes redPulse{50%{transform:scale(1.04)}}.flight-stage{position:absolute;inset:185px 4% 55px;overflow:hidden}.flight-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.plane{position:absolute;z-index:2;transform:translate(-50%,-50%) rotate(-19deg);font-size:34px;color:#eadfff;filter:drop-shadow(0 0 12px #c4a4ff);transition:left .1s linear,top .1s linear}.cloud{position:absolute;color:#b9a4d633;font-size:42px}.cloud-one{left:18%;top:27%}.cloud-two{right:15%;top:48%;font-size:30px}.stage-label{position:absolute;bottom:0;color:#89779d;font-size:8px;letter-spacing:1.4px}.stage-start{left:2%}.stage-end{right:2%}.board-caption{position:absolute;bottom:25px;font-size:9px;letter-spacing:2px;color:#a091b2}.game-controls{padding:22px;display:flex;flex-direction:column;gap:13px}.panel-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;color:#e9e0f5;font-size:10px;font-weight:900;letter-spacing:1.2px}.panel-live{display:flex;align-items:center;gap:6px;color:#bfa8df;font-size:8px}.game-controls label{display:flex;justify-content:space-between;color:#c5b8d5;font-size:9px;font-weight:900;letter-spacing:1px}.game-controls label span{color:#907fa3}.money-input{display:flex;align-items:center;gap:8px;padding:0 13px;border-radius:9px;border:1px solid #59446f;background:#0e0a17}.money-input span{color:#c8adff;font-size:17px;font-weight:900}.money-input input{width:100%;min-width:0;padding:13px 0;border:0;background:transparent;color:white;outline:none;font-weight:800}.bet-shortcuts{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.bet-shortcuts button{padding:10px 3px;border:1px solid #49375e;background:#211832;color:#d9c9ee;border-radius:8px;font-size:10px;font-weight:800}.bet-shortcuts button:hover:not(:disabled){border-color:#b89aff;background:#302044}.cashout-preview{display:grid;grid-template-columns:1fr auto;gap:5px;padding:15px;border:1px solid #4c3862;border-radius:11px;background:linear-gradient(135deg,#261a38,#171122)}.cashout-preview small{grid-column:1/-1;color:#a897b9;font-size:8px;letter-spacing:1.2px;font-weight:900}.cashout-preview strong{font-size:23px;color:#e1d1ff;letter-spacing:-.5px}.cashout-preview span{align-self:end;color:#b89aff;font-size:10px}.play-btn,.cash-btn{padding:14px;border:0;border-radius:9px;font-size:10px;font-weight:950;letter-spacing:1px}.play-btn{background:linear-gradient(110deg,#c8adff,#9670ed);color:#180f25}.play-btn:disabled,.cash-btn:disabled,.bet-shortcuts button:disabled{opacity:.35}.cash-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;background:linear-gradient(110deg,#a988ef,#7650bd);color:white}.cash-btn b{font-size:10px}.cash-btn:disabled{background:#32263f}.control-stat{display:flex;justify-content:space-between;padding-top:14px;border-top:1px solid #392a49;color:#a99bb8;font-size:10px}.control-stat b{color:#f0eaff}.game-status{min-height:35px;color:#ad9fbb;font-size:10px;line-height:1.6}.game-status.bad{color:#ff9aaf}.game-status.good{color:#c6ffa5}.game-disclaimer{text-align:center;color:#847590;font-size:9px;margin-top:25px}@media(max-width:760px){.game-page{padding:0 14px 35px}.crash-layout{grid-template-columns:1fr}.game-controls{order:-1}.crash-board{min-height:390px}.flight-stage{inset:190px 4% 52px}.game-title{margin:25px 0 15px}.multiplier-display{font-size:82px}.plane{font-size:28px}}

/* Shared Future game experience */
:global(body){background:#06111e!important;color:#edf7ff!important}
:global(.game-page),:global(.game){color:#edf7ff}
:global(.game-page header),:global(.game header){border-color:#1c3b56}
:global(.game-page .game-title h1),:global(.game .heading h1){color:#f1f8ff}
:global(.game-page .game-title p),:global(.game .heading p){color:#91abc1}
:global(.game-page .crash-board),:global(.game-page .game-controls),:global(.game-page .keno-board-wrap),:global(.game .board),:global(.game .controls),:global(.game .stage){background-color:#0c1d2e;border-color:#1e405c}
:global(.game-page .game-controls),:global(.game .controls){background:linear-gradient(145deg,#10263a,#0a1928);border-color:#214661}
:global(.game-page .money-input),:global(.game-page .money-input input),:global(.game-page .number-tile),:global(.game-page .bet-shortcuts button),:global(.game .amount){background-color:#081827;color:#eaf6ff;border-color:#28506d}
:global(.game-page .play-btn),:global(.game-page .cash-btn),:global(.game .primary){background:linear-gradient(105deg,#8bd7ff,#258fe0);color:#061827;border:0;box-shadow:0 8px 22px #278fdc35}
:global(.game-page .cashout-preview),:global(.game-page .result-panel),:global(.game-page .payout-strip){background:linear-gradient(145deg,#102c45,#0a1b2b);border-color:#285777}
:global(.game-page .cashout-preview strong),:global(.game-page .result-panel strong),:global(.game-page .payout-heading h2 span){color:#b9e6ff}
:global(.game-page .number-tile.selected),:global(.game-page .bet-shortcuts button:hover:not(:disabled)){background:#16466b;border-color:#70c7ff;color:#effaff}
:global(.game .tile:not(:disabled):hover){box-shadow:0 0 0 2px #70c7ff30,0 8px 20px #0005}
:global(.game .quick button),:global(.game .seg button),:global(.game .presets button),:global(.game .mine-options button){background:#102b42;border-color:#28506d;color:#b8d9ef}
:global(.game .quick button:hover),:global(.game .seg button:hover),:global(.game .presets button:hover),:global(.game .mine-options button:hover){border-color:#70c7ff;color:#fff}
:global(.game .seg button.chosen),:global(.game .presets button.chosen),:global(.game .mine-options button.chosen){background:#164b72;border-color:#70c7ff;color:#eaf7ff}
:global(.game .cap),:global(.game label),:global(.game .heading small){color:#91c9eb}
:global(.game .tag){background:#102b42;border-color:#2b5b7c;color:#aee0ff}
:global(.game footer){color:#6688a2}
:global(.game .board),:global(.game .stage){box-shadow:0 18px 45px #0003}
:global(.game .amount:focus-within){border-color:#70c7ff;box-shadow:0 0 0 3px #70c7ff20}
@media(max-width:760px){:global(.game),:global(.game-page){padding-left:14px;padding-right:14px}:global(.game header),:global(.game-page .game-top){gap:10px}:global(.game .layout),:global(.game-page .crash-layout),:global(.game-page .keno-layout){grid-template-columns:minmax(0,1fr)}}

</style>
