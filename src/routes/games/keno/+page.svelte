<script>
  import { onMount } from 'svelte';
  let picks=[];
  let bet=5;
  let balance=1000;
  let drawn=[];
  let revealed=[];
  let hits=0;
  let payout=0;
  let multiplier=0;
  let status='Tap the squares to choose your lucky numbers.';
  let busy=false;
  const lowPaytable={
    1:[0,1.5],2:[0,0,3],3:[0,0,1,5],4:[0,0,0.5,2,8],
    5:[0,0,0.5,1.5,5,15],6:[0,0,0.5,1.2,3,8,20],
    7:[0,0,0.3,1,2.5,6,15,30],8:[0,0,0.3,0.8,2,5,10,22,45],
    9:[0,0,0.2,0.7,1.5,4,8,16,35,65],
    10:[0,0,0.2,0.5,1.2,3,6,12,25,50,90]
  };
  const money=(n)=>'$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  async function loadBalance(){const r=await fetch('/api/wallet');if(r.ok){const d=await r.json();balance=d.balance;}}
  function toggle(n){
    if(busy)return;
    if(picks.includes(n))picks=picks.filter(x=>x!==n);
    else if(picks.length<10)picks=[...picks,n];
    else status='You can select up to 10 squares.';
  }
  function quickPick(){
    if(busy)return;
    const pool=Array.from({length:40},(_,i)=>i+1);
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    picks=pool.slice(0,Math.min(10,Math.max(1,picks.length||5))).sort((a,b)=>a-b);
    status='Lucky picks selected. Ready when you are!';
  }
  async function play(){
    if(busy)return;
    if(!picks.length){status='Choose at least one square first.';return;}
    const amount=Number(bet);
    if(!Number.isFinite(amount)||amount<.1||amount>100000){status='Enter a bet from $0.10 to $100,000.';return;}
    busy=true;drawn=[];revealed=[];hits=0;payout=0;multiplier=0;status='The draw is starting…';
    try{
      const r=await fetch('/api/games/keno/play',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({bet:amount,picks})});
      const d=await r.json();
      if(!r.ok){status=d.error||'Could not play.';busy=false;await loadBalance();return;}
      drawn=d.drawn;hits=d.hits;payout=d.payout;multiplier=d.multiplier;balance=d.balance;
      status='Numbers are being revealed…';
      for(const n of d.drawn){revealed=[...revealed,n];await new Promise(resolve=>setTimeout(resolve,145));}
      status=hits+' MATCH'+(hits===1?'':'ES')+' · '+money(payout)+' DEMO PAYOUT';
    }catch{status='Connection error. Please try again.';}
    finally{busy=false;}
  }
  function clearPicks(){if(busy)return;picks=[];drawn=[];revealed=[];hits=0;payout=0;multiplier=0;status='Choose your numbers to start a new round.';}
  onMount(loadBalance);
</script>
<svelte:head><title>Keno — Future</title><meta name="theme-color" content="#0c0815"/></svelte:head>
<div class="game-page keno-page">
  <header class="game-top"><a class="logo" href="/">FUTURE</a><div class="game-top-right"><div class="game-balance"><small>DEMO WALLET</small><b>{money(balance)}</b></div><a class="back-link" href="/">← Lobby</a></div></header>
  <div class="game-title"><div><div class="eyebrow">FUTURE ARCADE / NUMBER DRAW</div><h1>Keno<span>.</span></h1></div><span class="demo-badge"><span class="ai-mark">AI</span> 40 NUMBER GRID</span></div>
  <div class="keno-layout">
    <section class="keno-board-wrap">
      <div class="board-heading"><div><span class="board-kicker">YOUR LUCKY GRID</span><h2>Pick your squares<span>.</span></h2><p>Select 1–10 numbers. Watch the draw reveal each square.</p></div><div class="selected-counter"><strong>{picks.length}<small>/10</small></strong><span>SELECTED</span></div></div>
      <div class="grid-toolbar"><span>01 — 40</span><span class="grid-hint"><i></i> Selected <i class="hit-key"></i> Match</span></div>
      <div class="numbers" aria-label="Keno number selection grid">
        {#each Array.from({length:40},(_,i)=>i+1) as n}
          <button class="number-tile" class:selected={picks.includes(n)} class:drawn={revealed.includes(n)} class:hit={revealed.includes(n)&&picks.includes(n)} class:miss={revealed.includes(n)&&!picks.includes(n)} disabled={busy} aria-pressed={picks.includes(n)} aria-label={'Number '+n} onclick={()=>toggle(n)}>
            <span class="tile-number">{n.toString().padStart(2,'0')}</span>
            {#if revealed.includes(n)&&picks.includes(n)}<span class="tile-check">✓</span>{:else if revealed.includes(n)}<span class="tile-dot"></span>{:else if picks.includes(n)}<span class="tile-selected">✓</span>{/if}
          </button>
        {/each}
      </div>
      <div class="draw-area"><div class="draw-title"><span>DRAW RESULTS</span><span>{revealed.length}/10 REVEALED</span></div><div class="draw-progress"><span style="width:{revealed.length*10}%"></span></div><div class="drawn-balls">{#each revealed as n}<span class:hit={picks.includes(n)}>{n.toString().padStart(2,'0')}</span>{:else}<small>Your drawn numbers will appear here.</small>{/each}</div></div>
    </section>
    <aside class="game-controls">
      <div class="panel-heading"><span>ROUND SETTINGS</span><span class="panel-live"><i></i> DEMO</span></div>
      <label for="bet">YOUR BET <span>USD ($)</span></label>
      <div class="money-input"><span>$</span><input id="bet" type="number" min="0.10" max="100000" step="0.01" bind:value={bet} disabled={busy}/></div>
      <div class="bet-shortcuts"><button disabled={busy} onclick={()=>bet=1}>$1</button><button disabled={busy} onclick={()=>bet=5}>$5</button><button disabled={busy} onclick={()=>bet=10}>$10</button><button disabled={busy} onclick={()=>bet=Math.min(100000,Number(bet)*2)}>2×</button></div>
      <div class="pick-actions"><button class="quick-pick" disabled={busy} onclick={quickPick}><span class="ai-mark">AI</span> QUICK PICK</button><button class="clear-btn" disabled={busy} onclick={clearPicks}>CLEAR</button></div>
      <div class="control-stat"><span>Numbers selected</span><b>{picks.length} / 10</b></div>
      <button class="play-btn" disabled={busy||!picks.length} onclick={play}>{busy?'DRAWING NUMBERS…':'PLAY KENO'} <span>↗</span></button>
      <div class="result-panel"><div><small>MATCHES</small><strong>{drawn.length?hits:'—'}</strong></div><div><small>DEMO PAYOUT</small><strong>{money(payout)}</strong></div></div>
      <p class:good={drawn.length>0&&payout>0} class="game-status">{status}</p>
    </aside>
  </div>
  <section class="payout-strip">
    <div class="payout-heading"><div><span class="board-kicker">LOW RISK PAYTABLE</span><h2>Potential returns<span>.</span></h2><p>Full-match payout for each selection size · demo credits only</p></div><span class="low-risk-tag">● LOW RISK</span></div>
    <div class="payout-cards">
      {#each Array.from({length:10},(_,i)=>i+1) as count}
        <div class="payout-card" class:active={picks.length===count}>
          <span>{count} {count===1?'PICK':'PICKS'}</span>
          <strong>{lowPaytable[count][count].toFixed(2)}×</strong>
          <small>{money(Number(bet||0)*lowPaytable[count][count])}</small>
        </div>
      {/each}
    </div>
    {#if picks.length>0}
      <div class="current-payouts">
        <div class="current-payout-title"><b>{picks.length} PICK{picks.length===1?'':'S'} PAYOUTS</b><span>Based on your current bet of {money(bet)}</span></div>
        <div class="payout-ladder">
          {#each Array.from({length:picks.length+1},(_,i)=>i) as matchCount}
            <div class="payout-step" class:winning={lowPaytable[picks.length][matchCount]>0}>
              <span>{matchCount} HIT{matchCount===1?'':'S'}</span>
              <b>{lowPaytable[picks.length][matchCount].toFixed(2)}×</b>
              <small>{money(Number(bet||0)*lowPaytable[picks.length][matchCount])}</small>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </section>
  <p class="game-disclaimer">DEMO MODE ONLY · Credits are fictional, have no cash value and cannot be deposited or withdrawn.</p>
</div>
<style>
.game-page{max-width:1320px;margin:auto;padding:0 28px 50px;color:#f4efff}.game-top{height:82px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #302440}.game-top-right{display:flex;align-items:center;gap:22px}.game-balance small,.game-balance b{display:block}.game-balance small{font-size:8px;color:#a99ab9;letter-spacing:1px}.game-balance b{font-size:13px;margin-top:4px}.back-link{font-size:11px;color:#c5aaff}.game-title{display:flex;justify-content:space-between;align-items:center;margin:35px 0 22px}.game-title h1{font-size:39px;margin:8px 0;letter-spacing:-1px}.game-title h1 span{color:#c2a5ff}.eyebrow{font-size:9px;letter-spacing:1.8px;color:#ad91d5;font-weight:900}.demo-badge{font-size:9px;color:#ddcaff;border:1px solid #644c82;background:#211832;padding:9px 12px;border-radius:8px}.keno-layout{display:grid;grid-template-columns:minmax(0,1fr) 315px;gap:18px;align-items:start}.keno-board-wrap,.game-controls{border:1px solid #3b2b4e;border-radius:18px;background:#151020}.keno-board-wrap{padding:22px}.board-heading{display:flex;align-items:center;justify-content:space-between;gap:15px}.board-kicker{font-size:8px;font-weight:900;letter-spacing:1.8px;color:#b99cde}.board-heading h2{font-size:23px;letter-spacing:-.7px;margin:7px 0 4px}.board-heading h2 span{color:#c3a5ff}.board-heading p{font-size:10px;color:#a395b2;margin:0}.selected-counter{width:67px;height:67px;flex:none;border:1px solid #624b80;border-radius:15px;background:linear-gradient(145deg,#302044,#1b1428);display:flex;flex-direction:column;align-items:center;justify-content:center}.selected-counter strong{font-size:22px;color:#e4d5ff}.selected-counter strong small{font-size:11px;color:#9e8ab8}.selected-counter span{font-size:7px;letter-spacing:1px;color:#a797b8;margin-top:2px}.grid-toolbar{display:flex;justify-content:space-between;align-items:center;margin:23px 2px 10px;color:#a695b9;font-size:8px;font-weight:900;letter-spacing:1.2px}.grid-hint{display:flex;align-items:center;gap:6px;letter-spacing:.3px;font-weight:600}.grid-hint i{width:7px;height:7px;border-radius:2px;background:#a987ec}.grid-hint i.hit-key{margin-left:6px;background:#65e6a5}.numbers{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:9px}.number-tile{position:relative;aspect-ratio:1;min-width:0;display:grid;place-items:center;border:1px solid #49365f;border-radius:11px;background:linear-gradient(145deg,#241a32,#171222);color:#d9cce9;box-shadow:inset 0 1px #ffffff08;transition:transform .18s,border-color .18s,background .18s,box-shadow .18s;overflow:hidden}.number-tile:not(:disabled):hover{transform:translateY(-3px);border-color:#c1a2ff;box-shadow:0 7px 20px #9f77e82a}.tile-number{font-size:clamp(11px,1.5vw,15px);font-weight:850;letter-spacing:.3px}.number-tile.selected{border-color:#b99aff;background:linear-gradient(145deg,#7250a1,#49316d);color:white;box-shadow:0 0 0 2px #b99aff24,0 5px 17px #8d65c544}.tile-selected,.tile-check{position:absolute;right:5px;top:4px;width:15px;height:15px;display:grid;place-items:center;border-radius:50%;font-size:9px;background:#d8c6ff;color:#28143e}.number-tile.drawn{animation:tile-reveal .42s cubic-bezier(.2,.8,.2,1) both}.number-tile.hit{border-color:#65e6a5;background:linear-gradient(145deg,#36bd83,#187b60);color:#f2fff8;box-shadow:0 0 0 2px #65e6a533,0 0 24px #45d99755}.number-tile.hit .tile-check{background:#e2fff0;color:#08764c}.number-tile.miss{border-color:#55476a;background:#292033;color:#c1b5cd}.tile-dot{position:absolute;right:7px;top:7px;width:5px;height:5px;border-radius:50%;background:#b79aff}.draw-area{margin-top:22px;padding-top:17px;border-top:1px solid #392a49}.draw-title{display:flex;justify-content:space-between;color:#b9a9c9;font-size:8px;font-weight:900;letter-spacing:1.3px}.draw-title span:last-child{color:#b89aff}.draw-progress{height:4px;border-radius:5px;background:#30243d;margin-top:11px;overflow:hidden}.draw-progress span{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#8e69d6,#c9aaff);transition:width .2s}.drawn-balls{display:flex;flex-wrap:wrap;gap:7px;margin-top:13px;min-height:29px}.drawn-balls span{width:29px;height:29px;display:grid;place-items:center;border-radius:8px;background:#332545;border:1px solid #604b79;color:#e5d8f6;font-size:9px;font-weight:900;animation:tile-reveal .3s ease both}.drawn-balls span.hit{background:#187b60;border-color:#65e6a5;color:#edfff5}.drawn-balls small{color:#8f809f;font-size:9px}.game-controls{padding:21px;display:flex;flex-direction:column;gap:13px}.panel-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;color:#e9e0f5;font-size:10px;font-weight:900;letter-spacing:1.2px}.panel-live{display:flex;align-items:center;gap:6px;color:#bfa8df;font-size:8px}.panel-live i{width:7px;height:7px;border-radius:50%;background:#b89aff;box-shadow:0 0 12px #b89aff}.game-controls label{display:flex;justify-content:space-between;color:#c5b8d5;font-size:9px;font-weight:900;letter-spacing:1px}.game-controls label span{color:#907fa3}.money-input{display:flex;align-items:center;gap:8px;padding:0 13px;border-radius:9px;border:1px solid #59446f;background:#0e0a17}.money-input span{color:#c8adff;font-size:17px;font-weight:900}.money-input input{width:100%;min-width:0;padding:13px 0;border:0;background:transparent;color:white;outline:none;font-weight:800}.bet-shortcuts{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.bet-shortcuts button,.clear-btn{padding:10px 3px;border:1px solid #49375e;background:#211832;color:#d9c9ee;border-radius:8px;font-size:9px;font-weight:800}.bet-shortcuts button:hover:not(:disabled),.clear-btn:hover:not(:disabled){border-color:#b89aff;background:#302044}.pick-actions{display:grid;grid-template-columns:1.3fr 1fr;gap:8px}.quick-pick{padding:11px 7px;border:1px solid #7558a0;border-radius:8px;background:#302044;color:#e2d2ff;font-size:9px;font-weight:900;letter-spacing:.5px}.clear-btn{padding:11px}.control-stat{display:flex;justify-content:space-between;padding-top:13px;border-top:1px solid #392a49;color:#a99bb8;font-size:10px}.control-stat b{color:#f0eaff}.play-btn{padding:15px;border:0;border-radius:9px;background:linear-gradient(110deg,#c8adff,#9670ed);color:#180f25;font-size:10px;font-weight:950;letter-spacing:1px;box-shadow:0 8px 22px #9c73df2a}.play-btn span{float:right;font-size:16px}.play-btn:disabled,.quick-pick:disabled,.clear-btn:disabled,.bet-shortcuts button:disabled{opacity:.35}.result-panel{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:13px;border:1px solid #49365e;border-radius:11px;background:#211832}.result-panel>div+div{border-left:1px solid #4b385e;padding-left:12px}.result-panel small,.result-panel strong{display:block}.result-panel small{font-size:7px;color:#a897b9;letter-spacing:1px;font-weight:900}.result-panel strong{font-size:14px;color:#e5d7ff;margin-top:5px}.game-status{min-height:34px;color:#ad9fbb;font-size:9px;line-height:1.6;margin:0}.game-status.good{color:#83edb6}.payout-strip{margin-top:18px;padding:21px;border:1px solid #49365e;border-radius:17px;background:linear-gradient(145deg,#191225,#120d1c)}.payout-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}.payout-heading h2{font-size:20px;margin:6px 0 3px}.payout-heading h2 span{color:#c3a5ff}.payout-heading p{margin:0;color:#9e90ad;font-size:9px}.low-risk-tag{flex:none;padding:8px 11px;border-radius:20px;border:1px solid #397c62;background:#173b30;color:#8af0bd;font-size:8px;font-weight:950;letter-spacing:1px}.payout-cards{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:7px;margin-top:17px;overflow-x:auto}.payout-card{min-width:0;padding:11px 5px;border:1px solid #443353;border-radius:10px;background:#20172c;text-align:center;display:flex;flex-direction:column;gap:5px}.payout-card.active{border-color:#b99aff;background:linear-gradient(155deg,#49316d,#2a1d3b);box-shadow:0 0 0 2px #b99aff20}.payout-card span{font-size:7px;color:#b9a9c9;font-weight:900;white-space:nowrap}.payout-card strong{font-size:14px;color:#e3d4ff}.payout-card small{font-size:8px;color:#9fe7c1;white-space:nowrap}.current-payouts{margin-top:17px;padding-top:15px;border-top:1px solid #3c2c4d}.current-payout-title{display:flex;justify-content:space-between;gap:10px;align-items:center;color:#e7dcf3;font-size:9px}.current-payout-title span{color:#9b8daa;font-size:8px}.payout-ladder{display:flex;gap:7px;overflow-x:auto;padding:11px 1px 2px}.payout-step{flex:1;min-width:75px;padding:9px 7px;border:1px solid #49375c;border-radius:9px;background:#21182c;display:flex;flex-direction:column;gap:5px;text-align:center}.payout-step span{font-size:7px;color:#a99ab8;font-weight:900}.payout-step b{font-size:12px;color:#e4d7f4}.payout-step small{font-size:8px;color:#a99ab8}.payout-step.winning{border-color:#347d60;background:#17372d}.payout-step.winning b,.payout-step.winning small{color:#8df0bc}.game-disclaimer{text-align:center;color:#847590;font-size:9px;margin-top:25px}@keyframes tile-reveal{0%{transform:scale(.72) rotate(-7deg);filter:brightness(1.8)}70%{transform:scale(1.08)}100%{transform:scale(1);filter:brightness(1)}}@media(max-width:850px){.keno-layout{grid-template-columns:1fr}.game-controls{order:-1}.game-controls{display:grid;grid-template-columns:1fr 1fr;align-items:center}.panel-heading,.money-input,.bet-shortcuts,.pick-actions,.control-stat,.play-btn,.result-panel,.game-status{grid-column:1/-1}.game-controls label{grid-column:1/-1}.numbers{gap:7px}}@media(max-width:560px){.game-page{padding:0 12px 32px}.keno-board-wrap{padding:13px}.numbers{gap:5px}.number-tile{border-radius:8px}.tile-number{font-size:12px}.board-heading h2{font-size:19px}.board-heading p{font-size:9px}.selected-counter{width:57px;height:57px}.game-title{margin:25px 0 15px}}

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
