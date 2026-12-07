(function(root) {
  const {unit} = typeof module === 'object' ? require('./audio.js') : root.ResonanceAudio;
  const Wave = typeof module === 'object' ? require('./wave.js') : root.ResonanceWave;
  const profiles={low:{sigma:4.5,ratio:.5,power:124},mid:{sigma:2.8,ratio:1,power:220},high:{sigma:1.6,ratio:2,power:360}};
  const bands = {low:'bass',mid:'mid',high:'high'};
  const attacks = {low:'kick',mid:'snare',high:'hat'};
  // A 16:9 detail inside ENTROPY's square specimen. Every input uses this transform.
  const view = {x:20,y:90,w:320,h:180};
  class Engine {
    constructor() { this.nodes = new Map(); this.enabled = true;
      this.wave = new Wave(); this.memory=1.1; this.music=1; this.crowd=1; this.coupling=1;
      this.running=false; this.focus=''; }
    input(id, state) {
      if (!Number.isFinite(state.x) || !Number.isFinite(state.y) || !Object.hasOwn(bands,state.tuning)) return;
      const n = this.nodes.get(id) || {id,gate:0,gain:0,cue:0,attack:0};
      if (!n.kernel || n.x!==unit(state.x) || n.y!==unit(state.y) || n.tuning!==state.tuning)
        n.kernel=this.wave.kernel(unit(state.x),unit(state.y),profiles[state.tuning].sigma);
      if (state.active && !n.active) n.label=1;
      Object.assign(n,{x:unit(state.x),y:unit(state.y),active:!!state.active,tuning:state.tuning,seq:state.seq||0});
      this.nodes.set(id,n);
      return n;
    }
    step(dt, frame) {
      for (const n of this.nodes.values()) {
        n.gate += ((n.active ? .7 : 0)-n.gate) * -Math.expm1(-dt/.07);
        n.locating=Math.max(0,(n.locating||0)-dt);
        n.cue = n.active || n.locating>0 ? 1 : Math.max(0,n.cue-dt/.45);
        n.label=Math.max(0,(n.label||0)-dt);
        n.attack *= Math.exp(-dt/.11);
        const allowed=n.active && this.enabled && (!this.focus || this.focus===n.id);
        if (allowed) for (const hit of frame.hits) if (hit.kind===attacks[n.tuning]) {
          n.impulse=Math.max(n.impulse||0,hit.strength); n.attack=Math.max(n.attack,hit.strength);
        }
        n.level=allowed && frame.loud>0 ? n.gate*frame[bands[n.tuning]]*this.music*this.crowd : 0;
        n.gain=allowed && frame.loud>0 ? Math.min(1,n.level+n.attack*n.gate*.4*this.music*this.crowd) : 0;
        if (!allowed || !frame.loud) n.impulse=0;
        if(n.gain>0) this.running=true;
      }
      if(!this.enabled || !this.running) return;
      this.wave.advance(dt,behind=>{
        const beat=frame.clock.beat-behind*frame.clock.bpm/60;
        for(const n of this.nodes.values()) {
          if(!n.gain) continue;
          const p=profiles[n.tuning], oscillator=Math.sin(2*Math.PI*p.ratio*beat);
          const drive=p.power*n.level*oscillator+(n.impulse||0)*n.gate*300*this.crowd*this.music;
          this.wave.inject(n.kernel,drive);n.impulse=0;
        }
      });
      this.wave.remember(dt,this.memory);
    }
    clear() {
      this.wave.clear();this.running=false;
      for(const n of this.nodes.values()){n.attack=0;n.impulse=0;n.gain=0;}
    }
    bend(p) {
      if (!this.enabled || !this.running || !this.crowd) return;
      const x=(p.x-view.x)/view.w, y=(p.y-view.y)/view.h;
      const q=this.wave.sample(x,y);
      const wake=this.wave.sample(x,y,this.wave.wake);
      p.y+=13*Math.tanh(q*.45*this.coupling)+wake*2.8;
      p.x+=4*Math.tanh(q*.38*this.coupling);
    }
    etch(ctx,palette) {
      if (!this.running || !this.crowd) return;
      // Sparse secondary strata reveal a wave even in the specimen's negative space.
      ctx.lineWidth=.55;
      for(let row=0;row<46;row++){
        const y=(row+.5)/46;ctx.beginPath();let drawing=false;
        for(let col=0;col<=96;col++) {
          const x=col/96,q=this.wave.sample(x,y),wake=this.wave.sample(x,y,this.wave.wake);
          if(Math.abs(q)*this.coupling+wake<.12){drawing=false;continue;}
          const px=view.x+x*view.w,py=view.y+y*view.h+4*Math.sin(x*4+.3*row)+10*Math.tanh(q*.45*this.coupling)+wake*1.7;
          if(drawing)ctx.lineTo(px,py);else ctx.moveTo(px,py);
          drawing=true;
        }
        ctx.strokeStyle='rgba('+(row%11===0?palette.accent:palette.white).join(',')+','+(row%11===0?.48:.24)+')';
        ctx.stroke();
      }
    }
    draw(ctx, palette) {
      if (!this.enabled) return;
      ctx.save();
      this.etch(ctx,palette);
      for (const n of this.nodes.values()) {
        if (n.cue <= 0) continue;
        const x=view.x+n.x*view.w, y=view.y+n.y*view.h;
        const radius=3+n.cue*2;
        ctx.strokeStyle='rgb('+palette.white.join(',')+')';
        ctx.fillStyle=ctx.strokeStyle;
        ctx.globalAlpha=n.cue*.9; ctx.lineWidth=.85;
        ctx.setLineDash(n.tuning==='low'?[]:n.tuning==='mid'?[4,2]:[1,1.5]);
        ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.stroke();
        ctx.setLineDash([]); ctx.font='6px monospace'; ctx.textAlign=x>view.x+view.w-22?'right':'left';
        if(n.label>0) ctx.fillText(n.id,x+(ctx.textAlign==='right'?-7:7),y+(y<view.y+9?8:-3));
      }
      ctx.restore();
    }
  }
  const api = {Engine,view};
  if(typeof module==='object') module.exports=api; else root.ResonanceEngine=api;
})(globalThis);
