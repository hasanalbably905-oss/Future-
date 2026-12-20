<script>
import {onMount} from 'svelte';
let bet=1,rows=12,risk='medium',balance=0,busy=false,slot=-1,multiplier=0,payout=0,status='Set your bet, risk and rows, then drop the ball.',dropping=false;
let ballX=300,ballY=12,trail=[],hitPeg=-1,flashPeg=-1;
const money=n=>'$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
$: probabilities=Array.from({length:rows+1},(_,k)=>{let c=1;for(let j=1;j<=k;j++)c=c*(rows-j+1)/j;return c/Math.pow(2,rows)});
$: power=risk==='low'?0.52:risk==='medium'?0.78:1.04;
$: expected=probabilities.reduce((s,p)=>s+p*Math.pow(.97/p,power),0);
$: multipliers=probabilities.map(p=>Math.max(0,Math.floor(Math.pow(.97/p,power)*(.97/expected)*100)/100));
$: pegRows=Array.from({length:rows},(_,r)=>Array.from({length:r+1},(_,i)=>({x:300+(i-r/2)*Math.min(34,500/(rows+1)),y:32+r*(350/rows)})));
async function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
async function load(){const r=await fetch('/api/wallet');if(r.ok)balance=(await r.json()).balance;}
async function drop(){
 if(busy)return;
 busy=true;dropping=true;slot=-1;trail=[];flashPeg=-1;ballX=300;ballY=12;status='Ball is dropping…';
 try{
  const r=await fetch('/api/games/plinko/play',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({bet:Number(bet),rows,risk})});
  const d=await r.json();if(!r.ok)throw Error(d.error);
  const rights=d.slot;const dirs=Array.from({length:rows},(_,i)=>i<rights?1:0);
  for(let i=dirs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[dirs[i],dirs[j]]=[dirs[j],dirs[i]];}
  let x=300;
  for(let step=0;step<rows;step++){
   const direction=dirs[step]?1:-1;
   const spacing=Math.min(34,500/(rows+1));
   const pegX=x,pegY=32+step*(350/rows);
   flashPeg=step*20+Math.max(0,Math.round((x-300)/spacing+step/2));
   ballX=pegX;ballY=pegY+8;await wait(100);
   x+=direction*spacing/2;
   ballX=x;ballY=32+(step+1)*(350/rows)-5;
   trail=[...trail,{x,y:ballY}];
   await wait(155);
  }
  ballX=300+(2*rights-rows)*Math.min(34,500/(rows+1))/2;
  ballY=405;await wait(250);
  slot=d.slot;multiplier=d.multiplier;payout=d.payout;balance=d.balance;
  status=d.multiplier>0?'Ball landed · '+d.multiplier.toFixed(2)+'x':'No payout this time.';
 }catch(e){status=e.message;}
 finally{busy=false;dropping=false;flashPeg=-1;}
}
onMount(load);
</script>
<svelte:head><title>Plinko — Future</title><meta name="theme-color" content="#07131d"/></svelte:head>
<main class="game"><header><a href="/" class="logo">FUTURE<span>.</span></a><div class="balance"><small>DEMO BALANCE</small><b>{money(balance)}</b></div><a href="/">← Lobby</a></header><div class="heading"><div><small>FUTURE ORIGINALS / BALL DROP</small><h1>Plinko<span>.</span></h1><p>Drop the ball through the pegs and land on a multiplier.</p></div><span class="tag">RNG BALL DROP</span></div>
<div class="layout"><section class="board"><div class="boardtop"><span>RISK: <b>{risk.toUpperCase()}</b></span><span>ROWS: <b>{rows}</b></span></div><div class="pyramid">
<svg class="plinko-field" viewBox="0 0 600 430" role="img" aria-label="Interactive Plinko board with ball bouncing between pegs">
{#each pegRows as row,r}
{#each row as peg,i}
<circle cx={peg.x} cy={peg.y} r="5" class:peg-hit={dropping && flashPeg>=0 && r===Math.floor(flashPeg/20)} class="peg"/>
{/each}
{/each}
{#if trail.length>1}<polyline points={trail.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#ffd56c" stroke-width="2" opacity=".35"/>{/if}
{#if dropping || slot>=0}<circle cx={ballX} cy={ballY} r="10" class="plinko-ball"/><circle cx={ballX-3} cy={ballY-3} r="3" fill="#fff4c8"/>{/if}
</svg>
</div><div class="bins">{#each multipliers as m,i}<div class:landed={slot===i} class="bin">{m>=100?m.toFixed(0):m.toFixed(2)}x</div>{/each}</div><div class="boardfoot"><span>LAST RESULT</span><b>{slot<0?'—':multiplier.toFixed(2)+'x'}</b></div></section>
<aside class="controls"><div class="cap">DROP SETTINGS <i></i></div><label>BET AMOUNT</label><div class="amount"><span>$</span><input type="number" min=".10" max="100000" step=".01" bind:value={bet} disabled={busy}/></div><div class="quick"><button onclick={()=>bet=1} disabled={busy}>$1</button><button onclick={()=>bet=5} disabled={busy}>$5</button><button onclick={()=>bet=10} disabled={busy}>$10</button><button onclick={()=>bet=Math.min(100000,Number(bet)*2)} disabled={busy}>2×</button></div><label>RISK LEVEL</label><div class="seg">{#each ['low','medium','high'] as v}<button class:chosen={risk===v} disabled={busy} onclick={()=>risk=v}>{v}</button>{/each}</div><label>NUMBER OF ROWS</label><div class="seg">{#each [8,12,16] as n}<button class:chosen={rows===n} disabled={busy} onclick={()=>{rows=n;slot=-1;}}>{n}</button>{/each}</div><div class="metric"><span>Potential max</span><b>{Math.max(...multipliers).toFixed(2)}x</b></div><div class="metric"><span>Last payout</span><b>{money(payout)}</b></div><button class="primary" disabled={busy} onclick={drop}>{busy?'DROPPING…':'DROP BALL'}</button><p class:good={payout>0}>{status}</p></aside></div><footer>DEMO CREDITS ONLY · NO CASH VALUE</footer></main>
<style>
:global(body){margin:0;background:#07131d;color:#eef8ff;font-family:Inter,system-ui,sans-serif}.game{max-width:1250px;margin:auto;padding:0 26px 40px}header{height:76px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #1e3949}header a{color:#9ccce5;text-decoration:none;font-size:12px}.logo{font-size:23px;font-weight:950;color:#fff}.logo span,h1 span{color:#61c9ff}.balance{text-align:right}.balance small,.balance b{display:block}.balance small{font-size:8px;color:#83a8bd}.balance b{font-size:14px;margin-top:4px}.heading{display:flex;justify-content:space-between;align-items:center;margin:32px 0 22px}.heading small{color:#70c9ff;font-size:9px;letter-spacing:2px;font-weight:900}.heading h1{font-size:38px;margin:8px 0}.heading p{font-size:12px;color:#8ba8ba;margin:0}.tag{border:1px solid #27516b;padding:9px 13px;border-radius:8px;color:#8fc9e8;font-size:9px}.layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px}.board,.controls{background:#0d1d29;border:1px solid #1e3d50;border-radius:17px}.board{padding:22px;display:flex;align-items:center;flex-direction:column;min-height:570px}.boardtop,.boardfoot{width:100%;display:flex;justify-content:space-between;color:#7fa2b8;font-size:9px;letter-spacing:1px}.boardtop b{color:#eaf7ff}.pyramid{width:min(100%,600px);height:410px;position:relative;overflow:hidden}.plinko-field{width:100%;height:100%;display:block;overflow:visible}.peg{fill:#7ab4d0;stroke:#d5f2ff;stroke-width:1.5;filter:drop-shadow(0 0 4px #59b8df88);transition:fill .12s,filter .12s}.peg-hit{fill:#fff0a6;filter:drop-shadow(0 0 9px #ffd56c)}.plinko-ball{fill:#ffd56c;stroke:#fff2be;stroke-width:2;filter:drop-shadow(0 0 10px #ffd56c);transition:cx .15s cubic-bezier(.2,.8,.3,1),cy .15s cubic-bezier(.2,.8,.3,1)}.bins{display:flex;width:100%;gap:4px;margin-top:4px}.bin{flex:1;min-width:0;text-align:center;padding:10px 1px;border-radius:5px;background:#163d3b;color:#9de5c9;font-size:clamp(7px,1vw,10px);font-weight:850;border:1px solid #23594e}.bin:first-child,.bin:last-child{background:#513b20;color:#ffda8a}.bin.landed{background:#d5a83d;color:#17202a;box-shadow:0 0 20px #ffcb5a}.boardfoot{border-top:1px solid #1b394a;padding-top:14px;margin-top:18px}.boardfoot b{color:#ffd56c;font-size:18px}.controls{padding:22px}.cap{font-size:9px;letter-spacing:1.6px;color:#8bb1c8;font-weight:900;margin-bottom:24px}.cap i{float:right;width:7px;height:7px;background:#50d7a4;border-radius:50%}label{display:block;font-size:9px;color:#8eafc2;font-weight:850;letter-spacing:1.2px;margin:15px 0 8px}.amount{display:flex;align-items:center;gap:9px;background:#071722;border:1px solid #25475b;border-radius:8px;padding:0 12px;height:45px}.amount span{color:#8cc6e4}.amount input{width:100%;background:none;border:0;outline:0;color:white;font-size:14px}.quick,.seg{display:flex;gap:6px;margin:8px 0 17px}.quick button,.seg button{background:#142d3d;border:1px solid #24465b;color:#a8c6d7;border-radius:6px;padding:9px;flex:1;font-size:10px;text-transform:capitalize}.seg button.chosen{background:#15527a;border-color:#52b9ed;color:white}.metric{display:flex;justify-content:space-between;border-top:1px solid #1b394a;padding:13px 0 0;margin-top:14px;font-size:10px;color:#85a6ba}.metric b{color:#eaf7ff}.primary{width:100%;height:47px;margin-top:20px;border:0;border-radius:8px;background:linear-gradient(90deg,#087fae,#35b6e6);color:white;font-weight:900;font-size:11px;cursor:pointer}.primary:disabled{opacity:.45}.controls p{font-size:10px;color:#91adbf;line-height:1.5}.controls p.good{color:#80e6b7}footer{text-align:center;color:#54758b;font-size:8px;letter-spacing:1.5px;margin-top:26px}@media(max-width:850px){.layout{grid-template-columns:1fr}.controls{order:-1}.board{min-height:480px;padding:14px}.pyramid{height:350px}.pegrow{gap:clamp(8px,3vw,20px)}}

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