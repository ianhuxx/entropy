(function(root) {
  const {unit} = typeof module === 'object' ? require('./audio.js') : root.ResonanceAudio;
  const bands = {low:'bass',mid:'mid',high:'high'};
  const attacks = {low:'kick',mid:'snare',high:'hat'};
  // A 16:9 detail inside ENTROPY's square specimen. Every input uses this transform.
  const view = {x:20,y:90,w:320,h:180};
  class Engine {
    constructor() { this.nodes = new Map(); this.enabled = true; }
    input(id, state) {
      if (!Number.isFinite(state.x) || !Number.isFinite(state.y) || !Object.hasOwn(bands,state.tuning)) return;
      const n = this.nodes.get(id) || {id,gate:0,gain:0,cue:0,attack:0};
      Object.assign(n,{x:unit(state.x),y:unit(state.y),active:!!state.active,tuning:state.tuning,seq:state.seq||0});
      this.nodes.set(id,n);
      return n;
    }
    step(dt, frame) {
      for (const n of this.nodes.values()) {
        n.gate += ((n.active ? .7 : 0)-n.gate) * -Math.expm1(-dt/.07);
        n.cue = n.active ? 1 : Math.max(0,n.cue-dt/.45);
        n.attack *= Math.exp(-dt/.1);
        for (const hit of frame.hits) if (hit.kind === attacks[n.tuning]) n.attack = Math.max(n.attack,hit.strength);
        n.gain = n.active && this.enabled && frame.loud > 0 ? n.gate * Math.min(1,frame[bands[n.tuning]] + n.attack*.45) : 0;
      }
    }
    bend(p) {
      for (const n of this.nodes.values()) {
        if (!n.gain) continue;
        const dx = p.x-view.x-n.x*view.w, dy = p.y-view.y-n.y*view.h;
        const radius = {low:32,mid:22,high:14}[n.tuning];
        const kernel = Math.exp(-(dx*dx+dy*dy)/(2*radius*radius));
        p.y += n.gain*kernel*16*Math.cos(dx/radius*2);
      }
    }
    draw(ctx, palette) {
      if (!this.enabled) return;
      ctx.save();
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
        ctx.fillText(n.id,x+(ctx.textAlign==='right'?-7:7),y+(y<view.y+9?8:-3));
      }
      ctx.restore();
    }
  }
  const api = {Engine,view};
  if(typeof module==='object') module.exports=api; else root.ResonanceEngine=api;
})(globalThis);
