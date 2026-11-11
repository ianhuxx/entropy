const assert=require('node:assert/strict'),fs=require('node:fs');
const {TransientDetector}=require('../transients.js');
const sr=48000;
function run(samples){const detector=new TransientDetector(sr),hits=[];for(let i=0;i<samples.length;i+=128)hits.push(...detector.process(samples.subarray(i,i+128)));return hits;}
const wav=fs.readFileSync(require('node:path').join(__dirname,'../output/playwright/percussion-check.wav'));
const samples=new Float32Array((wav.length-44)/2);for(let i=0;i<samples.length;i++)samples[i]=wav.readInt16LE(44+i*2)/32768;
const hits=run(samples);
console.log('PCM events',JSON.stringify(hits));
for(const [kind,time] of [['kick',.5],['kick',1.1],['snare',1.7],['snare',2.3],['hat',2.9],['kick',4],['snare',4.6],['hat',5.2]]){
  assert.ok(hits.some(h=>h.kind===kind&&h.time>=time&&h.time-time<.065),kind+' detected within 65 ms at '+time);
}
const dense=hits.filter(h=>h.kind==='hat'&&h.time>=6);assert.equal(dense.length,24,'all dense hats survive overlapped drums');
for(const time of [6.5,7.5,8.5])assert.ok(hits.some(h=>h.kind==='snare'&&Math.abs(h.time-time)<.065),'snare with kick at '+time);
assert.equal(run(new Float32Array(sr*3)).length,0,'silence has no impulses');
const steady=new Float32Array(sr*4);for(let i=0;i<steady.length;i++)steady[i]=Math.sin(i/sr*2*Math.PI*58)*.3;
assert.equal(run(steady).filter(h=>h.time>.2).length,0,'sustained bass is not a drum train');
// Gradual EQ change: crossfade between steady bass and deterministic broadband
// material over seconds; no post-start percussion should be invented.
let seed=7;const ramp=new Float32Array(sr*6);
for(let i=0;i<ramp.length;i++){seed=(seed*1664525+1013904223)>>>0;const t=i/sr,p=.5-.5*Math.cos(Math.min(1,t/5)*Math.PI);ramp[i]=(1-p)*Math.sin(t*2*Math.PI*70)*.2+(seed/2147483648-1)*(.01+p*.13);}
const rampHits=run(ramp).filter(h=>h.time>.3);assert.ok(rampHits.length<=1,'slow EQ blend should not produce impacts: '+JSON.stringify(rampHits));
console.log('PASS: raw PCM, overlapping drums, quiet attacks, dense hats, silence, sustained bass and gradual EQ change.');
