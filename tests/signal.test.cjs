const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {Detector,Demo,bands}=require('../signal.js');
const sr=48000,n=2048,dt=1/120;
function spectrum(levels){const db=new Float32Array(n/2).fill(-120);for(let i=1;i<db.length;i++){const hz=i*sr/n;bands.forEach(([lo,hi],b)=>{if(hz>=lo&&hz<hi)db[i]=levels[b]>0?20*Math.log10(levels[b]):-120;});}return db;}
function sequence(pulses,duration=3){
  const detector=new Detector(sr,n),events=[];
  for(let t=0;t<duration;t+=dt){
    const levels=[0,0,0];for(const p of pulses){const age=t-p.t;if(age>=0&&age<.35)levels[p.b]+=p.a*Math.exp(-age/(p.b===0?.07:.025));}
    const state=detector.process(spectrum(levels),Math.max(...levels)*2,dt,.7);
    for(const [kind,power] of Object.entries(state.events))if(power>.1)events.push({kind,t,power});
  }return events;
}
assert.equal(sequence([]).length,0,'silence must not invent percussion');
for(let b=0;b<3;b++){
  const kind=['kick','snare','hat'][b],pulses=[.3,.8,1.3,1.8].map(t=>({t,b,a:.08}));
  const hits=sequence(pulses).filter(e=>e.kind===kind);
  assert.equal(hits.length,4,`${kind}: one event per isolated attack`);
  pulses.forEach((p,i)=>assert.ok(Math.abs(hits[i].t-p.t)<.025,`${kind} detector timing`));
}
const hats=sequence(Array.from({length:12},(_,i)=>({t:.3+i*.0625,b:2,a:.08}))).filter(e=>e.kind==='hat');
assert.equal(hats.length,12,'independent detail cooldown must retain 62.5 ms hats');
const quiet=sequence([{t:.3,b:0,a:.012},{t:.8,b:1,a:.009},{t:1.3,b:2,a:.006}]);
assert.ok(['kick','snare','hat'].every(k=>quiet.some(e=>e.kind===k)),'quiet isolated details remain detectable');
const sustain=new Detector(sr,n);let sustained=0;
for(let i=0;i<600;i++){const e=sustain.process(spectrum([.03,.02,.01]),.15,dt).events;sustained+=e.kick+e.snare+e.hat;}
assert.equal(sustained,0,'steady energy must not be treated as repeated attacks');
const demo=new Demo();const demoCounts={kick:0,snare:0,hat:0};
for(let i=0;i<1200;i++){const e=demo.process(dt).events;for(const k in e)if(e[k])demoCounts[k]++;}
assert.ok(demoCounts.hat>demoCounts.kick&&demoCounts.snare>0,'demo includes dense detail and ghost notes');
console.log('PASS: silence, isolated bands, transient timing, 62.5 ms hats, quiet hits, sustain, demo.');

// A reproducible real PCM clip for the browser's FFT path, not mocked feature values.
const seconds=10,pcm=new Float32Array(sr*seconds),schedule=[];
function add(kind,t,gain=1){
  schedule.push({kind,t,gain});const length=kind==='kick'?.28:kind==='snare'?.15:.055;
  let phase=0,seed=71,previous=0;
  for(let i=0;i<length*sr;i++){
    const age=i/sr,at=Math.floor(t*sr)+i;if(at>=pcm.length)break;
    seed=(seed*1664525+1013904223)>>>0;const noise=seed/2147483648-1;
    let sample;
    if(kind==='kick'){phase+=Math.PI*2*(52+78*Math.exp(-age*35))/sr;sample=Math.sin(phase)*Math.exp(-age*22)*.65;}
    else if(kind==='snare'){sample=(noise*.45+Math.sin(age*TAU*190)*.15)*Math.exp(-age*33);}
    else{sample=(noise-previous)*.2*Math.exp(-age*90);previous=noise;}
    pcm[at]+=sample*gain;
  }
}
const TAU=Math.PI*2;
add('kick',.5);add('kick',1.1);add('snare',1.7);add('snare',2.3);
for(let i=0;i<6;i++)add('hat',2.9+i*.125);
add('kick',4,.16);add('snare',4.6,.18);add('hat',5.2,.2);
for(let i=0;i<24;i++){const t=6+i*.125;add('hat',t,.6);if(i%4===0)add('kick',t);if(i%8===4)add('snare',t);}
const wav=Buffer.alloc(44+pcm.length*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length*2,40);
for(let i=0;i<pcm.length;i++)wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),44+i*2);
const dir=path.join(__dirname,'../output/playwright');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'percussion-check.wav'),wav);fs.writeFileSync(path.join(dir,'percussion-schedule.json'),JSON.stringify(schedule,null,2));
console.log('Wrote 10-second PCM percussion fixture (isolated, quiet, dense and overlapping hits).');
