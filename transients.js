/* PCM transient path. Shared verbatim by the audio worklet and Node tests. */
(function factory(root) {
  'use strict';
  const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  class Biquad {
    constructor(sr,hz,highpass=false){
      const w=2*Math.PI*Math.min(hz,sr*.45)/sr,c=Math.cos(w),alpha=Math.sin(w)/(2*.7071),a0=1+alpha;
      this.b0=(highpass?(1+c):(1-c))*.5/a0;this.b1=(highpass?-(1+c):1-c)/a0;this.b2=this.b0;
      this.a1=-2*c/a0;this.a2=(1-alpha)/a0;this.z1=0;this.z2=0;
    }
    step(x){const y=x*this.b0+this.z1;this.z1=x*this.b1-this.a1*y+this.z2;this.z2=x*this.b2-this.a2*y;return y;}
  }
  class TransientDetector {
    constructor(sr=48000){this.sr=sr;this.sensitivity=.65;this.reset();}
    reset(){
      this.filters=[[35,170],[170,950],[800,4500],[4500,14000]].map(([lo,hi])=>[new Biquad(this.sr,lo,true),new Biquad(this.sr,hi)]);
      this.fast=[0,0,0,0];this.slow=[0,0,0,0];this.peaks=[.004,.004,.004,.004];
      this.time=0;this.last={kick:-10,snare:-10,hat:-10};this.pending=null;
    }
    process(pcm){
      const dt=pcm.length/this.sr,sums=[0,0,0,0];
      for(let i=0;i<pcm.length;i++)for(let b=0;b<4;b++){
        const f=this.filters[b],s=f[1].step(f[0].step(pcm[i]));sums[b]+=s*s;
      }
      this.time+=dt;
      const contrast=[],rise=[],energy=[];
      for(let b=0;b<4;b++){
        const rms=Math.sqrt(sums[b]/pcm.length),old=this.fast[b];
        this.fast[b]+=(rms-this.fast[b])*(1-Math.exp(-dt/(b===0?.009:.003)));
        this.peaks[b]=Math.max(.0006,this.fast[b],this.peaks[b]*Math.exp(-dt/1.8));
        contrast[b]=(this.fast[b]-this.slow[b])/Math.max(.00035,this.slow[b],this.peaks[b]*.045);
        rise[b]=(this.fast[b]-old)/Math.max(.00035,this.fast[b]);
        energy[b]=this.fast[b];
        this.slow[b]+=(this.fast[b]-this.slow[b])*(1-Math.exp(-dt/.045));
      }
      const threshold=1.05-this.sensitivity*.65;
      const onset=b=>energy[b]>.00085&&contrast[b]>threshold&&rise[b]>.075;
      const candidates={kick:onset(0),snare:onset(1)||onset(2),hat:onset(3)};
      const events=[];
      // Gather 12 ms of attack shape before classification. This avoids a single
      // early filter sample turning every broadband hit into a kick/snare/hat.
      if(this.pending){
        for(let b=0;b<4;b++){this.pending.energy[b]=Math.max(this.pending.energy[b],energy[b]);this.pending.contrast[b]=Math.max(this.pending.contrast[b],contrast[b]);}
        for(const k of Object.keys(candidates))this.pending.candidates[k] ||= candidates[k];
        if(this.time-this.pending.time>=.012){
          const p=this.pending,e=p.energy,c=p.contrast;
          const want={
            kick:p.candidates.kick&&e[0]>e[1]*.72&&e[0]>e[2]*1.25,
            snare:p.candidates.snare&&e[1]>e[3]*.20&&e[2]>e[1]*.11&&e[2]>e[0]*.035,
            hat:p.candidates.hat
          };
          for(const [kind,b,cooldown] of [['kick',0,.105],['snare',2,.075],['hat',3,.038]]){
            if(!want[kind]||this.time-this.last[kind]<cooldown)continue;
            let strength=clamp(.35+.25*Math.sqrt(Math.max(0,c[b]))+.28*Math.sqrt(e[b]/this.peaks[b]),.25,1);
            if(kind==='hat'&&want.snare)strength*=.35;
            events.push({kind,strength,time:this.time});this.last[kind]=this.time;
          }
          this.pending=null;
        }
      }else if(Object.values(candidates).some(Boolean)){
        this.pending={time:this.time,energy:energy.slice(),contrast:contrast.slice(),candidates};
      }
      return events;
    }
  }
  const api={TransientDetector};
  // Embedded module source keeps offline use free of external dependencies.
  api.workletSource=`(${factory.toString()})(globalThis);\nclass EntropyAttackProcessor extends AudioWorkletProcessor {
    constructor(){super();this.detector=new EntropyTransient.TransientDetector(sampleRate);this.generation=0;this.port.onmessage=e=>{if(e.data.type==='reset'){this.detector.reset();this.generation=e.data.generation;}if(e.data.type==='sensitivity')this.detector.sensitivity=e.data.value;};}
    process(inputs,outputs){const channels=inputs[0];if(channels&&channels.length){let pcm=channels[0];if(channels.length>1){pcm=new Float32Array(channels[0].length);for(let i=0;i<pcm.length;i++){for(const channel of channels)pcm[i]+=channel[i]/channels.length;}}const events=this.detector.process(pcm);if(events.length)this.port.postMessage({events,contextTime:currentTime,generation:this.generation});}return true;}
  }\nregisterProcessor('entropy-attacks',EntropyAttackProcessor);`;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntropyTransient=api;
})(typeof window==='undefined'?globalThis:window);
