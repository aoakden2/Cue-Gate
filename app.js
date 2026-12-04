'use strict';
const $=i=>document.getElementById(i);
const APP='Cue Gate', FPS_OK=[18,24], FR_PER_FT={s8:72,r8:80};

/* ---------- demo programme (synthetic audio) ---------- */
const PADS={
  boot:{n:'Boots',k:'gravel',m:'retrig'}, handle:{n:'Handle',k:'handle',m:'retrig'},
  slam:{n:'Slam',k:'slam',m:'ring'}, glass:{n:'Glass',k:'glass',m:'ring'},
  chair:{n:'Chair',k:'scrape',m:'retrig'}, match:{n:'Match',k:'match',m:'retrig'},
  paper:{n:'Paper',k:'paper',m:'retrig'}, fall:{n:'Fall',k:'fall',m:'retrig'},
  pour:{n:'Pour',k:'pour',m:'hold'}, creak:{n:'Creak',k:'creak',m:'hold'},
  wind:{n:'Wind',k:'wind',m:'hold'}, phone:{n:'Phone',k:'phone',m:'ring'}
};
const BEDS={tone:{n:'Room tone',k:'tone',v:.22}, drone:{n:'Cello',k:'drone',v:.3},
  shellac:{n:'Shellac',k:'shellac',v:.26}};
const mk=(t,f,x)=>({t,f,x,fired:false});
const SHOW={
  title:'Demo programme',
  reels:[
    {id:1,title:'The Long Walk',gauge:'s8',ft:50,fps:18,stripe:false,
     beds:['tone','creak','wind'],bank:['boot','handle','slam','glass','chair','match','paper','fall','pour','creak','wind','phone'],
     cues:[mk(4,0,'match strike, lantern lit'),mk(11,1,'door handle, she turns'),mk(17,2,'door slam'),
           mk(26,0,'boots on gravel'),mk(33,7,'body fall'),mk(41,3,'glass breaks'),
           mk(52,4,'chair scrape back'),mk(63,11,'telephone bell')]},
    {id:2,title:'Signal',gauge:'s8',ft:50,fps:24,stripe:true,
     beds:['tone','drone','shellac'],bank:['phone','paper','slam','boot','chair','match','glass','fall','pour','wind','creak','handle'],
     cues:[mk(3,0,'phone rings'),mk(9,2,'door slam'),mk(15,1,'paper rustle'),
           mk(24,3,'boots'),mk(31,5,'match'),mk(38,4,'chair'),mk(46,0,'phone, again')]},
    {id:3,title:'Return',gauge:'s8',ft:50,fps:18,stripe:false,
     beds:['tone','drone','wind'],bank:['boot','handle','slam','glass','chair','match','paper','fall','pour','creak','wind','phone'],
     cues:[mk(5,0,'boots'),mk(14,2,'door slam'),mk(22,10,'wind'),mk(35,3,'glass'),
           mk(44,7,'fall'),mk(58,9,'creak')]}
  ]
};
let reelI=0, cueI=0, state='idle';

/* ---------- audio ---------- */
let ctx,bedBus,folBus,trimIn,comp,an,split,gl,gr,merger;
let trimDb=-6,offset=-120,mono=false,limiter=true;
const live=new Map(), bufs=new Map();
const db=v=>Math.pow(10,v/20);

function audio(){
  if(ctx) return;
  ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
  bedBus=ctx.createGain(); folBus=ctx.createGain();
  bedBus.gain.value=.85; folBus.gain.value=1;
  trimIn=ctx.createGain(); trimIn.gain.value=db(trimDb);
  comp=ctx.createDynamicsCompressor();
  comp.threshold.value=-6; comp.knee.value=6; comp.ratio.value=12;
  comp.attack.value=.003; comp.release.value=.25;
  an=ctx.createAnalyser(); an.fftSize=512;
  bedBus.connect(trimIn); folBus.connect(trimIn);
  trimIn.connect(comp); comp.connect(an); an.connect(ctx.destination);
  meter();
}

function gen(k){
  if(bufs.has(k)) return bufs.get(k);
  const sr=ctx.sampleRate;
  const d0={gravel:.35,handle:.5,slam:.75,glass:.9,scrape:.6,match:.3,paper:.5,fall:.8,
    pour:3.5,creak:2.2,wind:6,phone:1.6,tone:8,drone:8,shellac:8}[k]||1;
  const n=Math.floor(sr*d0), b=ctx.createBuffer(1,n,sr), d=b.getChannelData(0);
  let lp=0;
  for(let i=0;i<n;i++){
    const t=i/sr; let s=0;
    switch(k){
      case 'gravel':{const x=Math.random()*2-1;lp+=.4*(x-lp);s=lp*Math.exp(-t*5)*.9;break}
      case 'handle':s=(Math.sin(6.2832*1180*t)*Math.exp(-t*22)+.5*(Math.random()*2-1)*Math.exp(-t*60))*.5;break;
      case 'slam':{const x=Math.random()*2-1;lp+=.12*(x-lp);s=(lp*1.4+Math.sin(6.2832*68*t)*.6)*Math.exp(-t*5.5);break}
      case 'glass':s=(Math.sin(6.2832*2400*t)+Math.sin(6.2832*3130*t)*.8)*Math.exp(-t*4)*.22+(Math.random()*2-1)*Math.exp(-t*14)*.3;break;
      case 'scrape':{const x=Math.random()*2-1;lp+=.55*(x-lp);s=lp*Math.exp(-t*3)*(.55+.45*Math.sin(t*30))*.8;break}
      case 'match':s=(Math.random()*2-1)*Math.exp(-t*26)*.9;break;
      case 'paper':s=(Math.random()*2-1)*Math.exp(-t*4)*(Math.random()>.55?1:.15)*.7;break;
      case 'fall':{const x=Math.random()*2-1;lp+=.1*(x-lp);s=(Math.sin(6.2832*58*t)*.7+lp)*Math.exp(-t*4.2);break}
      case 'pour':{const x=Math.random()*2-1;lp+=.3*(x-lp);s=lp*.55*Math.min(1,t*4)*(.7+.3*Math.sin(t*11));break}
      case 'creak':s=Math.sin(6.2832*(64+52*Math.sin(t*.9))*t)*.3*(.4+.6*Math.sin(t*5.5))*Math.min(1,t*3);break;
      case 'wind':{const x=Math.random()*2-1;lp+=.03*(x-lp);s=lp*2.2*Math.min(1,t*.5)*(.55+.45*Math.sin(t*.8));break}
      case 'phone':{const ph=t%1.1;s=(Math.sin(6.2832*1000*ph)+Math.sin(6.2832*1240*ph))*Math.exp(-ph*1.2)*.16*(ph<.9?1:.3);break}
      case 'tone':{const x=Math.random()*2-1;lp+=.015*(x-lp);s=lp*2.6*Math.min(1,t*.7);break}
      case 'drone':s=(Math.sin(6.2832*110*t)+.7*Math.sin(6.2832*164.8*t))*.14*Math.min(1,t*.4);break;
      case 'shellac':{const x=Math.random()*2-1;lp+=.09*(x-lp);s=lp*.5*.7;break}
    }
    d[i]=s;
  }
  bufs.set(k,b); return b;
}

const ATT=.012, REL=.18;
function fire(id){
  audio(); ctx.resume();
  const p=PADS[id]; if(!p) return;
  if(p.m==='retrig'&&live.has('f'+id)) kill('f'+id,.04);
  if(p.m==='ring'&&live.has('f'+id)){const r=live.get('f'+id);r.n=(r.n||1)+1;if(r.n>3)kill('f'+id,.05)}
  const src=ctx.createBufferSource(), g=ctx.createGain();
  src.buffer=gen(p.k); src.connect(g).connect(folBus);
  const at=Math.max(ctx.currentTime,ctx.currentTime+.02-offset/1000);
  src.start(at);
  g.gain.setValueAtTime(0,ctx.currentTime);
  g.gain.linearRampToValueAtTime(.7,ctx.currentTime+ATT);
  const rec={src,g}; live.set('f'+id,rec);
  src.onended=()=>{ if(live.get('f'+id)===rec){live.delete('f'+id);paintPads()} };
  paintPads();
}
function release(id){
  const k='f'+id, r=live.get(k); if(!r) return;
  live.delete(k);
  try{const n=ctx.currentTime;r.g.gain.cancelScheduledValues(n);
    r.g.gain.setValueAtTime(r.g.gain.value,n);
    r.g.gain.linearRampToValueAtTime(0,n+REL);r.src.stop(n+REL+.03)}catch{}
  paintPads();
}
function kill(k,f){
  const r=live.get(k); if(!r) return; live.delete(k);
  try{r.g.gain.cancelScheduledValues(ctx.currentTime);
    r.g.gain.setValueAtTime(r.g.gain.value,ctx.currentTime);
    r.g.gain.linearRampToValueAtTime(0,ctx.currentTime+f);
    r.src.stop(ctx.currentTime+f+.03)}catch{}
}
function bed(id){
  audio(); ctx.resume();
  const b=BEDS[id], k='b'+id, r=live.get(k);
  if(r){kill(k,3);paintBeds();return}
  const src=ctx.createBufferSource(), g=ctx.createGain();
  src.buffer=gen(b.k); src.loop=true; src.connect(g).connect(bedBus);
  g.gain.value=0; src.start();
  g.gain.linearRampToValueAtTime(b.v,ctx.currentTime+2.5);
  live.set(k,{src,g}); paintBeds();
}
