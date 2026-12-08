if (window.resonance) {
  const live = window.resonance,
    engine = (live.engine = new ResonanceEngine.Engine());
  const { view } = ResonanceEngine;
  live.onFrame = (dt, frame) => engine.step(dt, frame);
  live.panel.insertAdjacentHTML(
    'beforeend',
    `<fieldset><legend>Local resonator</legend>
    <label>Mark <select id="localMark"><option>L1</option><option>L2</option></select></label>
    <label>Tuning <select id="liveBand" aria-label="Local tuning"><option>low</option><option>mid</option><option>high</option></select></label>
    <small>Drag the stage, or focus it and use arrows + Space.</small></fieldset>`,
  );
  live.panel.insertAdjacentHTML(
    'beforeend',
    `<label><input type="checkbox" id="duetPartner"> Hold second local source</label>`,
  );
  const localStates = {
    L1: { x: 0.5, y: 0.5, tuning: 'low', active: false },
    L2: { x: 0.61, y: 0.46, tuning: 'mid', active: false },
  };
  $('duetPartner').onchange = (ev) => {
    localStates.L2.active = ev.target.checked;
    engine.input('L2', localStates.L2);
  };
  const surface = document.createElement('canvas');
  surface.id = 'liveSurface';
  surface.width = 960;
  surface.height = 540;
  surface.tabIndex = 0;
  surface.setAttribute('aria-label', 'Local resonator pad. Use arrows to move, hold Space to excite.');
  cvs.parentElement.append(surface);
  live.present = () => {
    const ctx = surface.getContext('2d');
    ctx.drawImage(cvs, view.x, view.y, view.w, view.h, 0, 0, surface.width, surface.height);
    live.renderPatch?.(ctx, view);
    ctx.save();
    ctx.scale(surface.width / view.w, surface.height / view.h);
    ctx.translate(-view.x, -view.y);
    engine.draw(ctx, livePalette, window.resonancePatch?.contours !== false);
    ctx.restore();
    live.didPresent?.();
  };
  let selected = 'L1',
    position = localStates.L1,
    active = false,
    pointer = null;
  const send = () => {
    position.active = active || (selected === 'L2' && $('duetPartner').checked);
    position.tuning = $('liveBand').value;
    engine.input(selected, position);
  };
  $('localMark').onchange = (ev) => {
    release();
    selected = ev.target.value;
    position = localStates[selected];
    $('liveBand').value = position.tuning;
  };
  function move(e) {
    const r = surface.getBoundingClientRect();
    position.x = clamp((e.clientX - r.left) / r.width);
    position.y = clamp((e.clientY - r.top) / r.height);
    send();
  }
  function release() {
    active = false;
    pointer = null;
    send();
  }
  surface.onpointerdown = (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    surface.setPointerCapture(pointer);
    active = true;
    move(e);
  };
  surface.onpointermove = (e) => {
    if (pointer === e.pointerId) move(e);
  };
  surface.onpointerup =
    surface.onpointercancel =
    surface.onlostpointercapture =
      (e) => {
        if (pointer === e.pointerId) release();
      };
  surface.onkeydown = (e) => {
    if (e.code === 'Space') active = true;
    else if (e.key.startsWith('Arrow')) {
      position.x = clamp(position.x + ({ ArrowRight: 0.025, ArrowLeft: -0.025 }[e.key] || 0));
      position.y = clamp(position.y + ({ ArrowDown: 0.025, ArrowUp: -0.025 }[e.key] || 0));
    } else return;
    e.preventDefault();
    send();
  };
  surface.onkeyup = (e) => {
    if (e.code === 'Space') release();
  };
  surface.onblur = release;
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });
  $('liveBand').onchange = send;
}
