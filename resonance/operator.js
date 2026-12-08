if (window.resonance) {
  const live = window.resonance,
    e = live.engine,
    panel = live.panel,
    surface = $('liveSurface');
  const q = (s) => document.querySelector(s);
  document.title = 'RESONANCE · Live instrument';
  q('.brand').innerHTML = 'ENTROPY <span>/</span> RESONANCE';
  q('.subbrand').textContent = 'Live visual instrument';
  q('.headmeta').textContent = 'V1 / OPERATOR';
  q('.gallery-head > span').textContent = 'Projection monitor';
  q('.device-label span').textContent = 'STAGE OUTPUT';
  q('.device-label strong').textContent = '16:9';
  $('artTitle').textContent = 'STRAIN / STRATA';
  $('artText').textContent = 'Drag to place a resonator. Hold to excite the material.';
  $('styleCycle').checked = false;
  $('styleCycle').onchange();
  const legacy = document.createElement('details');
  legacy.className = 'legacy-controls';
  legacy.innerHTML = '<summary>ENTROPY material & evolution</summary>';
  const sidebar = q('.sidebar'),
    source = $('demo').closest('.block');
  for (const block of [...sidebar.children])
    if (block !== panel && block !== source) legacy.append(block);
  sidebar.append(legacy);
  const consoleBar = document.createElement('div');
  consoleBar.className = 'stage-tools';
  consoleBar.innerHTML =
    '<button id="soundStudy">Play study loop</button><button id="fullStage">Fullscreen</button><button id="projectStage">Projector window ↗</button><button id="bypass" aria-pressed="false">Bypass crowd</button>';
  q('.gallery').append(consoleBar);
  $('soundStudy').onclick = async () => {
    if (player.dataset.study === '1' && sourceType === 'file' && !player.paused) {
      startDemo();
      return;
    }
    const file = new File([renderResonanceStudy()], 'RESONANCE · 128 BPM study.wav', {
      type: 'audio/wav',
    });
    await playLocalFile(file, true);
  };
  const perf = document.createElement('output');
  perf.id = 'performance';
  q('.gallery').append(perf);
  const local = panel.querySelector('fieldset'),
    second = $('duetPartner').parentElement;
  local.append(second);
  panel.insertAdjacentHTML(
    'beforeend',
    `<section class="macros" id="macros"></section>
    <div class="actions"><button id="freeze" aria-pressed="false">Freeze input</button><button id="clearField">Clear field</button></div>
    <details id="routing"><summary>Artist patch / MIDI</summary><div class="patch-grid">
    <label>Control source<select id="mapSource"></select></label><label>Visual target<select id="mapTarget"><option value="shear">Frame shear</option><option value="fold">Contour fold</option><option value="grain">Etched lines</option></select></label>
    <label>CC number<input id="ccNumber" type="number" min="0" max="127" value="1"></label>
    <label>Depth<input id="mapDepth" type="range" min="0" max="1" step=".01" value=".65"></label>
    <label>Test CC<input id="testCC" type="range" min="0" max="127" value="0"></label>
    <button id="enableMidi">Connect MIDI</button><output id="midiState">On-screen CC available</output>
    </div></details>
    <details id="moreLive"><summary>Local sources & focus</summary><label>Focus<select id="focusNode"><option value="">All marks</option></select></label>
    <label><input type="checkbox" checked id="allowLocate"> Allow locate requests</label>
    <label><input type="checkbox" id="calm"> Reduced motion</label></details>`,
  );
  $('moreLive').append(local);
  const names = {
    music: 'Music drive',
    crowd: 'Crowd influence',
    decay: 'Wave decay',
    coupling: 'Wave travel mix',
    memory: 'Wake length',
  };
  const ranges = {
    music: [0, 1, 1],
    crowd: [0, 1, 1],
    decay: [1, 8, 3],
    coupling: [0, 1.5, 1],
    memory: [0, 3, 1.1],
  };
  const targets = {};
  for (const [key, [min, max, value]] of Object.entries(ranges)) {
    const lab = document.createElement('label');
    lab.innerHTML = `<span>${names[key]}</span><output>${value}</output>
      <input type="range" id="macro-${key}" min="${min}" max="${max}" step=".01" value="${value}">`;
    $('macros').append(lab);
    targets[key] = value;
    lab.querySelector('input').oninput = (event) => {
      const v = event.target.valueAsNumber;
      targets[key] = v;
      lab.querySelector('output').textContent = v.toFixed(2);
      if (key === 'crowd' && v === 0) {
        e.crowd = 0;
        e.clear();
      }
    };
  }
  for (const [key, name] of Object.entries({
    cc: 'MIDI CC',
    velocity: 'Note velocity',
    gate: 'Note gate',
    bass: 'Low band',
    mid: 'Mid band',
    high: 'High band',
    loud: 'Loudness',
    phase: 'Beat phase',
    x: 'Mark X',
    y: 'Mark Y',
    response: 'Mark gain',
  }))
    $('mapSource').add(new Option(name, key));
  $('mapSource').onchange = (ev) => (live.mapping.source = ev.target.value);
  $('mapTarget').onchange = (ev) => (live.mapping.target = ev.target.value);
  $('ccNumber').onchange = (ev) => {
    live.mapping.cc = Math.round(clamp(ev.target.valueAsNumber || 0, 0, 127));
    ev.target.value = live.mapping.cc;
  };
  $('mapDepth').oninput = (ev) => (live.mapping.depth = ev.target.valueAsNumber);
  $('testCC').oninput = (ev) => live.midiInput([176, live.mapping.cc, ev.target.valueAsNumber]);
  $('enableMidi').onclick = async () => {
    if (!navigator.requestMIDIAccess) {
      $('midiState').textContent = 'Web MIDI unavailable · use Test CC';
      return;
    }
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      function bind() {
        const connected = [...access.inputs.values()].filter((input) => input.state === 'connected');
        for (const input of connected) input.onmidimessage = (ev) => live.midiInput(ev.data);
        $('midiState').textContent = connected.length
          ? connected.map((i) => i.name).join(', ')
          : 'No MIDI inputs · use Test CC';
        if (!connected.length) live.resetMidi();
      }
      bind();
      access.onstatechange = bind;
    } catch {
      $('midiState').textContent = 'MIDI permission unavailable · use Test CC';
    }
  };
  $('calm').checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('calm').onchange = () => {
    live.reduced = $('calm').checked;
  };
  $('calm').onchange();
  $('allowLocate').onchange = (ev) => (live.locate = ev.target.checked);
  $('focusNode').onchange = (ev) => (e.focus = ev.target.value);
  $('freeze').onclick = () => {
    live.frozen = !live.frozen;
    e.frozen = live.frozen;
    $('freeze').setAttribute('aria-pressed', String(live.frozen));
  };
  let confirmUntil = 0,
    confirmTimer;
  $('clearField').onclick = () => {
    if (performance.now() < confirmUntil) {
      e.clear();
      confirmUntil = 0;
      $('clearField').textContent = 'Clear field';
      return;
    }
    confirmUntil = performance.now() + 2500;
    $('clearField').textContent = 'Confirm clear?';
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => {
      $('clearField').textContent = 'Clear field';
    }, 2500);
  };
  function bypass() {
    e.enabled = !e.enabled;
    e.clear();
    $('bypass').setAttribute('aria-pressed', String(!e.enabled));
    $('bypass').textContent = e.enabled ? 'Bypass crowd' : 'Resume crowd';
    live.present();
  }
  $('bypass').onclick = bypass;
  document.addEventListener('keydown', (ev) => {
    if (
      ev.key.toLowerCase() === 'b' &&
      !ev.repeat &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      !/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)
    ) {
      ev.preventDefault();
      bypass();
    }
  });
  const fullscreen = (el) =>
    el.requestFullscreen?.().catch((err) => {
      $('liveStatus').textContent = err.message;
    });
  $('fullStage').onclick = () => fullscreen(surface.parentElement);
  let projector = null,
    mirror = null;
  $('projectStage').onclick = () => {
    if (projector && !projector.closed) {
      projector.focus();
      return;
    }
    projector = window.open('', 'resonanceProjection', 'popup,width=960,height=540');
    if (!projector) {
      $('liveStatus').textContent = 'Allow the projector popup or use Fullscreen';
      return;
    }
    const doc = projector.document;
    doc.title = 'RESONANCE / Projection';
    doc.body.style.cssText =
      'margin:0;background:#080907;display:grid;place-items:center;height:100vh;overflow:hidden';
    mirror = doc.createElement('canvas');
    mirror.width = surface.width;
    mirror.height = surface.height;
    mirror.style.cssText = 'width:min(100vw,177.77778vh);height:auto';
    doc.body.replaceChildren(mirror);
    doc.body.ondblclick = () => fullscreen(doc.documentElement);
    doc.onkeydown = (ev) => {
      if (ev.key.toLowerCase() === 'b' && !ev.repeat) bypass();
    };
    live.present();
  };
  window.addEventListener('pagehide', () => projector?.close());
  const render = live.present;
  live.present = () => {
    render();
    if (projector && !projector.closed && mirror) mirror.getContext('2d').drawImage(surface, 0, 0);
  };
  const prev = live.onFrame;
  let lastTime = 0,
    countsKey = '',
    counter = 0;
  const intervals = [],
    processing = [];
  live.onFrame = (dt, f) => {
    const smooth = -Math.expm1(-dt / 0.16);
    for (const key of ['music', 'crowd', 'coupling', 'memory']) {
      const target = targets[key] * (live.reduced && (key === 'coupling' || key === 'music') ? 0.45 : 1);
      e[key] += (target - e[key]) * smooth;
    }
    e.wave.setDecay(Math.round((e.wave.decay + (targets.decay - e.wave.decay) * smooth) * 1000) / 1000);
    prev(dt, f);
    live.prepareControls(dt, f);
    if (lastTime) intervals.push(f.tMs - lastTime);
    lastTime = f.tMs;
    if (intervals.length > 120) intervals.shift();
    if (++counter % 15) return;
    $('soundStudy').textContent =
      player.dataset.study === '1' && sourceType === 'file' && !player.paused
        ? 'Stop study loop'
        : 'Play study loop';
    const active = [...e.nodes.values()].filter((n) => n.active);
    const ids = [...e.nodes.keys()].sort(),
      key = ids.join();
    if (key !== countsKey) {
      countsKey = key;
      $('focusNode').replaceChildren(
        new Option('All marks', ''),
        ...ids.map((id) => new Option(id, id)),
      );
      if (!ids.includes(e.focus)) e.focus = '';
      $('focusNode').value = e.focus;
    }
    const sorted = intervals.slice().sort((a, b) => a - b),
      p = processing.slice().sort((a, b) => a - b);
    perf.textContent = `${Math.round(1000 / (sorted[Math.floor(sorted.length * 0.5)] || 16.7))} FPS · ${active.length} active / ${live.network?.connected || 0} connected · ${e.wave.dropped} missed steps${live.network?.p95 ? ' · apply p95 ' + live.network.p95 + ' ms' : ''}`;
    perf.title = `Frame work p50/p95 ${(p[Math.floor(p.length * 0.5)] || 0).toFixed(1)} / ${(p[Math.floor(p.length * 0.95)] || 0).toFixed(1)} ms · wave faults ${e.wave.faults} · throttled ${live.network?.coalesced || 0} · reconnects ${live.network?.reconnects || 0}`;
  };
  live.didRender = (start) => {
    processing.push(performance.now() - start);
    if (processing.length > 120) processing.shift();
  };
}
