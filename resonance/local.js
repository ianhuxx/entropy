if (window.resonance) {
  const live=window.resonance, engine=live.engine=new ResonanceEngine.Engine();
  const {view}=ResonanceEngine;
  live.onFrame=(dt,frame)=>engine.step(dt,frame);
  live.panel.insertAdjacentHTML('beforeend', `<fieldset><legend>Local resonator</legend>
    <select id="liveBand" aria-label="Local tuning"><option>low</option><option>mid</option><option>high</option></select>
    <small>Drag the stage, or focus it and use arrows + Space.</small></fieldset>`);
  live.panel.insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="duetPartner"> Hold second local source</label>`);
  $('duetPartner').onchange=e=>engine.input('L2',{x:.61,y:.46,tuning:'mid',active:e.target.checked});
  const surface = document.createElement('canvas');
  surface.id='liveSurface'; surface.width=960; surface.height=540; surface.tabIndex=0;
  surface.setAttribute('aria-label','Local resonator pad. Use arrows to move, hold Space to excite.');
  cvs.parentElement.append(surface);
  live.present=()=> {
    const ctx=surface.getContext('2d');
    ctx.drawImage(cvs,view.x,view.y,view.w,view.h,0,0,surface.width,surface.height);
    live.renderPatch?.(ctx,view);
    ctx.save(); ctx.scale(surface.width/view.w,surface.height/view.h); ctx.translate(-view.x,-view.y);
    engine.draw(ctx,livePalette); ctx.restore();
  };
  let position={x:.5,y:.5}, active=false, pointer=null;
  const send=()=>engine.input('L1',{...position,active,tuning:$('liveBand').value});
  function move(e) {
    const r=surface.getBoundingClientRect();
    position={x:clamp((e.clientX-r.left)/r.width),y:clamp((e.clientY-r.top)/r.height)};
    send();
  }
  function release() { active=false; pointer=null; send(); }
  surface.onpointerdown=e=>{
    if (pointer!==null) return;
    pointer=e.pointerId; surface.setPointerCapture(pointer); active=true; move(e);
  };
  surface.onpointermove=e=>{if (pointer===e.pointerId) move(e);};
  surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{if (pointer===e.pointerId) release();};
  surface.onkeydown=e=>{
    if (e.code==='Space') active=true;
    else if (e.key.startsWith('Arrow')) {
      position.x=clamp(position.x+({'ArrowRight':.025,'ArrowLeft':-.025}[e.key]||0));
      position.y=clamp(position.y+({'ArrowDown':.025,'ArrowUp':-.025}[e.key]||0));
    } else return;
    e.preventDefault(); send();
  };
  surface.onkeyup=e=>{if(e.code==='Space') release();};
  surface.onblur=release; window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) release();});
  $('liveBand').onchange=send;
}
