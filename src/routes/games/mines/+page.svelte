<script>
import {onMount} from 'svelte';
let bet=1,mineCount=3,balance=0,active=false,busy=false,tiles=[],safe=0,multiplier=1,payout=0,status='Choose your stake and number of mines.',result='',explodedIndex=-1;
const money=n=>'$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
async function load(){const r=await fetch('/api/wallet',{cache:'no-store'});if(r.ok)balance=(await r.json()).balance;const state=await fetch('/api/games/mines/status',{cache:'no-store'});if(state.ok){const d=await state.json();balance=d.balance;if(d.active){bet=d.bet;mineCount=d.mineCount;safe=d.safe;multiplier=d.multiplier;payout=d.cashout;tiles=Array.from({length:25},(_,i)=>({i,state:d.revealed.includes(i)?'safe':'hidden'}));active=true;status='Active round restored. Continue or cash out.';}}}
async function start(){if(busy||active)return;busy=true;result='';status='Starting round…';try{const r=await fetch('/api/games/mines/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({bet:Number(bet),mineCount:Number(mineCount)})});const d=await r.json();if(!r.ok)throw Error(d.error);balance=d.balance;tiles=Array.from({length:25},(_,i)=>({i,state:'hidden'}));explodedIndex=-1;safe=0;multiplier=1;payout=0;active=true;status='Round active — reveal safe tiles or cash out.';}catch(e){status=e.message;}finally{busy=false;}}
async function reveal(i){if(!active||busy||tiles[i].state!=='hidden')return;busy=true;try{const r=await fetch('/api/games/mines/reveal',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({index:i})});const d=await r.json();if(!r.ok)throw Error(d.error);if(d.mine){const mineSet=new Set(d.minePositions||[i]);const safeSet=new Set(d.revealed||[]);explodedIndex=i;tiles=tiles.map((t,n)=>({...t,state:mineSet.has(n)?'mine':safeSet.has(n)?'safe':'hidden'}));active=false;balance=d.balance;result='lost';status='💥 BOOM! You hit a mine. Round lost.';}else{tiles=tiles.map((t,n)=>n===i?{...t,state:'safe'}:t);safe=d.safe;multiplier=d.multiplier;payout=d.cashout;status='Safe tile! Cash out or keep going.';} }catch(e){status=e.message;}finally{busy=false;}}
async function cashout(){if(!active||busy||safe<1)return;busy=true;try{const r=await fetch('/api/games/mines/cashout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});const d=await r.json();if(!r.ok)throw Error(d.error);balance=d.balance;multiplier=d.multiplier;payout=d.payout;active=false;result='win';status='Cashed out successfully.';}catch(e){status=e.message;}finally{busy=false;}}
onMount(load);
</script>
<svelte:head><title>Mines — Future</title><meta name="theme-color" content="#07131d"/></svelte:head>
<main class="game"><header><a href="/" class="logo">FUTURE<span class="logo-reg">®</span></a><nav class="game-nav-links"><a href="/">← ALL GAMES</a><span>FUTURE ARCADE / DEMO</span></nav></header>
<div class="heading"><div><small>FUTURE ORIGINALS / STRATEGY</small><h1>Mines<span>.</span></h1><p>Reveal safe tiles. Avoid the mines. Cash out whenever you want.</p></div><span class="tag">25 TILES</span></div>
<div class="layout"><section class="board"><div class="boardtop"><span>SAFE TILES <b>{safe}</b></span><span>MINES <b>{mineCount}</b></span></div><div class="tiles">{#each tiles as tile}<button class="tile" aria-label={tile.state==='safe'?'Safe gem':tile.state==='mine'?'Mine bomb':'Hidden tile'} class:opened={tile.state!=='hidden'} class:safe={tile.state==='safe'} class:mine={tile.state==='mine'} class:exploded={tile.state==='mine' && tile.i===explodedIndex} disabled={!active||busy||tile.state!=='hidden'} onclick={()=>reveal(tile.i)}>{#if tile.state==='safe'}<svg class="safe-gem" viewBox="0 0 64 64" role="img" aria-label="Safe tile"><path d="M32 5 55 24 32 59 9 24Z" fill="#22c987" stroke="#a3ffd9" stroke-width="3" stroke-linejoin="round"/><path d="m9 24 23 4 23-4M32 28v31" fill="none" stroke="#d4ffec" stroke-width="2" opacity=".8"/><path d="m23 20 9-10 9 10" fill="none" stroke="#eafff5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>{:else if tile.state==='mine'}{#if tile.i===explodedIndex}<svg class="bomb-icon explosion" viewBox="0 0 64 64" aria-label="Exploded bomb"><path class="blast" d="M32 1 38 14 51 7 49 22 64 25 52 35 61 48 45 48 40 63 30 51 18 62 16 46 1 42 13 31 3 19 20 18 22 3Z"/><circle cx="32" cy="33" r="13" fill="#a81432"/><path d="M26 26l12 14M38 26 26 40" stroke="#ffe8ec" stroke-width="4" stroke-linecap="round"/></svg>{:else}<svg class="bomb-icon" viewBox="0 0 64 64" aria-label="Mine"><path d="M37 14c1-7 7-9 12-8" fill="none" stroke="#ffc56e" stroke-width="5" stroke-linecap="round"/><path d="M47 3l3 5 5-4" fill="none" stroke="#ffdf85" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="36" r="19" fill="#e93650" stroke="#ff9ba9" stroke-width="3"/><path d="M19 29c4-8 12-11 20-8" fill="none" stroke="#ffc0c8" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="43" r="3" fill="#9b1830"/></svg>{/if}{:else}<span class="tile-question">◇</span>{/if}</button>{/each}</div><div class="boardfoot"><span>{safe} SAFE REVEALED</span><strong>{multiplier.toFixed(2)}x</strong></div></section>
<aside class="controls"><div class="cap">ROUND SETTINGS <i></i></div><label>BET AMOUNT</label><div class="amount"><span>$</span><input type="number" min=".10" max="100000" step=".01" bind:value={bet} disabled={active||busy}/></div><div class="quick"><button onclick={()=>bet=1} disabled={active}>$1</button><button onclick={()=>bet=5} disabled={active}>$5</button><button onclick={()=>bet=10} disabled={active}>$10</button><button onclick={()=>bet=Math.min(100000,Number(bet)*2)} disabled={active}>2×</button></div><label>NUMBER OF MINES</label><div class="mine-options">{#each [1,3,5,8,10,15,20,24] as n}<button class:chosen={mineCount===n} disabled={active} onclick={()=>mineCount=n}>{n}</button>{/each}</div><div class="metric"><span>Next safe multiplier</span><b>{multiplier.toFixed(2)}x</b></div><div class="metric"><span>Current cash out</span><b>{money(payout)}</b></div>{#if !active}<button class="primary" disabled={busy} onclick={start}> {result==='lost'?'PLAY AGAIN':'START MINES'} </button>{:else}<button class="primary cash" disabled={busy||safe===0} onclick={cashout}>CASH OUT · {money(payout)}</button>{/if}<p class:bad={result==='lost'} class:good={result==='win'}>{status}</p></aside></div><footer>DEMO CREDITS ONLY · NO CASH VALUE</footer></main>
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
