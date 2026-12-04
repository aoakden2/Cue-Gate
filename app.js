/* ---------- part 2 ---------- */
const reel=()=>SHOW.reels[reelI];
const lenFrames=()=>reel().ft*FR_PER_FT[reel().gauge];
const tc=f=>{f=Math.max(0,Math.round(f));
  const s=Math.floor(f/reel().fps);
  return String(Math.floor(s/60)).padStart(2,'0')+':'+
         String(s%60).padStart(2,'0')+':'+String(f%reel().fps).padStart(2,'0')};
const el=()=>state==='running'?(performance.now()-t0)/1000*reel().fps:elapsed;
let t0=0, elapsed=0, tick=0, wake=null, duckOn=false;

function say(t){$('stateTag').textContent=t}
function paintRail(){
  const r=reel();
  $('reelTag').textContent='reel '+r.id+' · '+r.ft+' ft · '+r.fps+' fps';
  $('stripeTag').hidden=!r.stripe;
  $('clock').textContent=tc(el());
}
function paintPads(){
  const host=$('foley'); host.replaceChildren();
  reel().bank.forEach((id,i)=>{
    const p=PADS[id], b=document.createElement('button');
    b.className='fp'+(live.has('f'+id)?' on':'')+((state!=='idle'&&reel().cues[cueI]&&reel().cues[cueI].p===i)?' now':'');
    b.innerHTML='<span>'+(i+1)+'</span><span>'+p.n+'</span><span class="mode">'+
      ((state!=='idle'&&reel().cues[cueI]&&reel().cues[cueI].p===i)?'NOW':p.m)+'</span>';
    b.setAttribute('aria-label',p.n+', '+p.m);
    b.addEventListener('pointerdown',e=>{e.preventDefault();fire(id)});
    if(p.m==='hold'){
      b.addEventListener('pointerup',()=>release(id));
      b.addEventListener('pointerleave',()=>release(id));
    }
    host.append(b);
  });
}
function paintBeds(){
  const host=$('beds'); host.replaceChildren();
  const muted=reel().stripe&&!bedOvr;
  reel().beds.forEach(id=>{
    const b=BEDS[id], el2=document.createElement('button');
    el2.className='bed'+(live.has('b'+id)?' run':'')+(muted?' mute':'');
    el2.textContent=b.n;
    el2.addEventListener('click',()=>bed(id));
    host.append(el2);
  });
  $('bedcount').textContent=[...live.keys()].filter(k=>k[0]==='b').length;
}
let bedOvr=false;
function paintSheet(){
  const host=$('sheet'); host.replaceChildren();
  reel().cues.forEach((c,i)=>{
    const li=document.createElement('li');
    const b=document.createElement('button');
    b.className='crow'+(i<cueI?' done':'')+(i===cueI?' cur':'');
    b.innerHTML='<span class="i">'+String(i+1).padStart(2,'0')+'</span>'+
      '<span class="t">'+tc(c.t*reel().fps)+'</span><span class="x">'+c.x+'</span>';
    b.setAttribute('aria-label',tc(c.t*reel().fps)+', '+c.x);
    b.addEventListener('click',()=>{
      if(i===cueI){ if(state==='idle')start(); fire(reel().bank[c.p]); cueI++; paintSheet(); paintPads(); }
      else { cueI=i; paintSheet(); paintPads(); }
    });
    li.append(b); host.append(li);
  });
  $('left').textContent=(reel().cues.length-cueI)+' left';
  const cur=host.querySelector('.cur');
  if(cur) cur.scrollIntoView({block:'center'});
}
function paintAll(){ paintRail(); paintPads(); paintBeds(); paintSheet() }

function setState(s){
  state=s; say(s);
  $('btnStart').textContent=(s==='running'?'Running':s==='paused'?'Resume':s==='out'?'Reel out':'Start');
  $('btnStart').disabled=(s==='running'||s==='out');
  $('nudge').style.visibility=(s==='running'?'hidden':'visible');
}

function start(){
  audio(); ctx.resume();
  if(!wake&&navigator.wakeLock) navigator.wakeLock.request('screen').then(w=>{
    wake=w; w.addEventListener('release',()=>wake=null);
  }).catch(()=>{});
  t0=performance.now(); elapsed=0; setState('running');
  clearInterval(tick);
  tick=setInterval(()=>{
    paintRail();
    const c=reel().cues[cueI];
    if(c){
      const d=(c.t*reel().fps)-el();
      document.querySelectorAll('.crow').forEach((n,i)=>n.classList.toggle('due',i===cueI&&d<reel().fps*2.5));
      if(d<0) $('left').textContent='overdue';
    }
    if(el()>=lenFrames()) endReel();
  },150);
}
function pause(){
  if(state!=='running') return;
  elapsed=el(); ctx.suspend(); clearInterval(tick);
  if(wake){wake.release().catch(()=>{});wake=null}
  setState('paused');
}
function resume(){ if(state!=='paused') return; ctx.resume(); t0=performance.now(); setState('running'); start(); }
function next(){
  const c=reel().cues[cueI]; if(!c) return;
  if(state==='idle') start();
  fire(reel().bank[c.p]); cueI++; paintSheet(); paintPads();
}
function panic(){
  [...live.keys()].forEach(k=>kill(k,.4));
  duckOn=false; $('btnDuck').classList.remove('on');
  if(bedBus) bedBus.gain.setTargetAtTime(.85,ctx.currentTime,.15);
  paintBeds(); paintPads();
}
function endReel(){
  clearInterval(tick); elapsed=lenFrames(); setState('out'); paintRail();
  if(reelI<SHOW.reels.length-1){
    $('ivNext').textContent='Next: reel '+(reel().id+1)+' — '+SHOW.reels[reelI+1].title;
    $('interval').hidden=false;
  }
}
function loadReel(i){
  reelI=i; cueI=0; elapsed=0; bedOvr=false;
  [...live.keys()].forEach(k=>kill(k,.5));
  $('interval').hidden=true; setState('idle'); paintAll();
}

$('btnStart').addEventListener('click',()=>{
  if(state==='idle') start(); else if(state==='paused') resume();
});
$('btnNext').addEventListener('click',next);
$('btnPanic').addEventListener('click',panic);
$('btnDuck').addEventListener('click',()=>{
  if(!ctx) return; duckOn=!duckOn; $('btnDuck').classList.toggle('on',duckOn);
  bedBus.gain.setTargetAtTime(duckOn?.34:.85,ctx.currentTime,.15);
});
$('ivGo').addEventListener('click',()=>loadReel(reelI+1));

/* nudge */
$('nudge').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b||state==='running') return;
  if(b.id==='btnHere'){ const c=reel().cues[cueI]; if(c){c.t=el()/reel().fps; paintSheet()} return; }
  const c=reel().cues[cueI]; if(!c) return;
  c.t=Math.max(0,c.t+(+b.dataset.n)/reel().fps); paintSheet();
});

/* chrome */
$('btnNight').addEventListener('click',e=>{
  document.body.classList.toggle('night');
  e.currentTarget.classList.toggle('on');
});
$('btnCurtain').addEventListener('click',e=>{
  document.body.classList.toggle('curtain');
  e.currentTarget.classList.toggle('on');
});
$('btnGuest').addEventListener('click',e=>{
  document.body.classList.toggle('guest');
  e.currentTarget.classList.toggle('on');
});
$('dim').addEventListener('input',e=>$('veil').style.opacity=e.target.value/100);
$('veil').style.opacity=.45;

/* output */
$('btnOut').addEventListener('click',async()=>{
  $('out').hidden=false;
  try{
    const ds=await navigator.mediaDevices.enumerateDevices();
    const sel=$('dev'); sel.innerHTML='<option value="">system default</option>';
    ds.filter(d=>d.kind==='audiooutput').forEach((d,i)=>{
      const o=document.createElement('option'); o.value=d.deviceId;
      o.textContent=d.label||('output '+(i+1)); sel.append(o);
    });
  }catch{}
  if(navigator.storage?.estimate){
    const e=await navigator.storage.estimate();
    $('quota').textContent=Math.round(e.usage/1048576)+' MB used';
  }
});
$('closeOut').addEventListener('click',()=>$('out').hidden=true);
$('trim').addEventListener('input',e=>{
  trimDb=+e.target.value; $('trimV').textContent=trimDb+' dB';
  if(trimIn) trimIn.gain.value=db(trimDb);
});
$('lim').addEventListener('change',e=>{ if(comp) comp.ratio.value=+e.target.value?12:1 });
$('off').addEventListener('change',e=>{ offset=Math.max(-300,Math.min(300,+e.target.value||0)) });
$('chan').addEventListener('change',e=>{
  mono=e.target.value==='mono';
  if(!ctx) return;
  trimIn.disconnect();
  if(!split){
    split=ctx.createChannelSplitter(2); gl=ctx.createGain(); gr=ctx.createGain();
    merger=ctx.createChannelMerger(1); gl.gain.value=gr.gain.value=.5;
    split.connect(gl,0); split.connect(gr,1);
    gl.connect(merger,0,0); gr.connect(merger,0,0);
  }
  if(mono){ trimIn.connect(split); merger.connect(comp); }
  else { trimIn.connect(comp); try{merger.disconnect()}catch{} }
});
$('tone').addEventListener('click',()=>{
  audio(); ctx.resume();
  const o=ctx.createOscillator(), g=ctx.createGain(), n=ctx.currentTime;
  o.frequency.value=1000; o.connect(g).connect(trimIn);
  o.start(n); g.gain.linearRampToValueAtTime(db(-18),n+.02);
  g.gain.setValueAtTime(db(-18),n+3.8); g.gain.linearRampToValueAtTime(0,n+4);
  o.stop(n+4.05);
});
$('saveShow').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(SHOW,null,1)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='show.json'; a.click();
});

/* meter */
function meter(){
  const buf=new Float32Array(an.fftSize); let clip=0;
  (function step(){
    an.getFloatTimeDomainData(buf);
    let pk=0; for(let i=0;i<buf.length;i++){const a=Math.abs(buf[i]); if(a>pk)pk=a}
    $('met').style.width=Math.min(100,pk*130)+'%';
    if(pk>.98) clip=1; else if(clip&&pk<.6) clip=0;
    $('met').classList.toggle('clip',!!clip);
    requestAnimationFrame(step);
  })();
}

/* keyboard */
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT') return;
  if(e.code==='Space'){e.preventDefault();panic()}
  else if(e.key==='Enter'){next()}
  else if(e.key==='x'){$('btnDuck').click()}
  else if(/^[1-9]$/.test(e.key)){ const id=reel().bank[+e.key-1]; if(id) fire(id); }
});

/* preflight */
const CHECKS=[
  ['Programme loaded',()=>SHOW.reels.length>0],
  ['Audio engine starts',()=>{audio();return !!ctx}],
  ['Cues decode',()=>{Object.values(PADS).forEach(p=>gen(p.k));return bufs.size>0}],
  ['Wake lock',()=>'wakeLock' in navigator],
  ['Storage persisted',()=>{navigator.storage?.persist?.();return true}],
  ['Clock at zero',()=>elapsed===0]
];
function preflight(){
  const list=$('pfList'); list.replaceChildren();
  let pass=true;
  CHECKS.forEach(([name,fn])=>{
    const li=document.createElement('li');
    let ok=false; try{ok=!!fn()}catch{ok=false}
    li.className=ok?'ok':'bad'; li.textContent=(ok?'Pass — ':'Fail — ')+name;
    if(!ok) pass=false;
    list.append(li);
  });
  $('pfRun').disabled=!pass;
}
$('pfRun').addEventListener('click',()=>{
  $('preflight').hidden=true; $('app').hidden=false;
  setState('idle'); paintAll();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
});
$('pfForce').addEventListener('click',()=>$('pfRun').click());

/* boot */
$('app').hidden=true; $('interval').hidden=true; $('out').hidden=true;
paintAll(); preflight();
