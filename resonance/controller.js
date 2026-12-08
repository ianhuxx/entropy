(() => {
  const el = (id) => document.getElementById(id),
    pad = el('pad');
  const initialRoom = new URLSearchParams(location.search).get('room');
  el('code').value = initialRoom || '';
  const state = { x: 0.5, y: 0.5, tuning: 'low', active: false };
  let socket,
    joined = false,
    wanted = false,
    online = false,
    dirty = false,
    seq = 0,
    confirmed = -1;
  let lastResponse = 0,
    frozen = false;
  let pointer = null,
    retry,
    token = '',
    lastSent = 0,
    lastPing = 0,
    ackMs = 0;
  const pending = new Map();
  function send(msg) {
    if (socket?.readyState !== 1 || socket.bufferedAmount > 8192) return false;
    socket.send(JSON.stringify({ v: 1, ...msg }));
    return true;
  }
  function paint() {
    for (const id of ['cursor', 'trail']) {
      el(id).style.left = state.x * 100 + '%';
      el(id).style.top = state.y * 100 + '%';
    }
    pad.classList.toggle('held', state.active);
    el('cursor').style.borderStyle = { low: 'solid', mid: 'dashed', high: 'dotted' }[state.tuning];
    for (const b of document.querySelectorAll('[data-band]'))
      b.setAttribute('aria-pressed', b.dataset.band === state.tuning);
  }
  function transmit() {
    if (!joined) return;
    const now = performance.now();
    if (send({ type: 'input', ...state, seq: seq + 1 })) {
      pending.set(++seq, now);
      while (pending.size > 32) pending.delete(pending.keys().next().value);
      dirty = false;
      lastSent = now;
    }
  }
  function change(immediate = false) {
    dirty = true;
    paint();
    el('applied').textContent = frozen ? 'Input frozen' : online ? 'Pending stage' : 'Stage unavailable';
    if (immediate) transmit();
  }
  function release() {
    if (!state.active) return;
    state.active = false;
    pointer = null;
    change(true);
  }
  function availability(value, hold = false) {
    frozen = hold;
    online = value;
    el('connection').textContent = value ? (hold ? 'Input frozen' : 'Stage live') : 'Stage offline';
    if (!value) {
      el('cursor').style.boxShadow = 'none';
      el('gain').value = 0;
      el('applied').textContent = 'Stage unavailable';
    }
  }
  function connect() {
    if (!wanted) return;
    socket = new WebSocket(location.origin.replace(/^http/, 'ws') + '/live');
    socket.onopen = () => send({ type: 'join', role: 'audience', code: el('code').value, token });
    socket.onmessage = (e) => {
      lastResponse = performance.now();
      const m = JSON.parse(e.data);
      if (m.type === 'welcome') {
        joined = true;
        token = m.token;
        seq = m.seq;
        confirmed = -1;
        pending.clear();
        el('tag').textContent = m.id;
        el('padTag').textContent = 'MARK ' + m.id;
        el('join').hidden = true;
        el('instrument').hidden = false;
        el('notice').textContent = '';
        availability(m.online, m.frozen);
        change(true);
      } else if (m.type === 'stageStatus') {
        availability(m.online, m.frozen);
        if (m.online && !frozen) change(true);
      } else if (m.type === 'applied' && online && m.seq >= confirmed) {
        confirmed = m.seq;
        if (pending.has(m.seq)) ackMs = performance.now() - pending.get(m.seq);
        for (const k of pending.keys()) if (k <= m.seq) pending.delete(k);
        if (m.seq === seq && !dirty) {
          el('applied').textContent =
            (frozen
              ? 'Input frozen'
              : m.active
                ? m.gain > 0.01
                  ? 'Applied · ' + m.tuning
                  : 'Located · quiet'
                : state.active
                  ? 'Stage muted'
                  : 'At rest') +
            ' · ' +
            Math.round(ackMs) +
            ' ms';
          el('gain').value = m.gain;
          el('cursor').style.boxShadow = '0 0 0 ' + (5 * m.gain).toFixed(1) + 'px #dfbd9240';
        }
      } else if (m.type === 'pong')
        el('connection').title = 'Gateway round trip ' + Math.round(performance.now() - m.nonce) + ' ms';
    };
    socket.onclose = (e) => {
      joined = false;
      availability(false);
      pointer = null;
      state.active = false;
      paint();
      if (!wanted) return;
      if (e.code === 1008) {
        wanted = false;
        token = '';
        el('instrument').hidden = true;
        el('join').hidden = false;
        el('notice').textContent = e.reason;
        return;
      }
      el('connection').textContent = 'Reconnecting';
      retry = setTimeout(connect, 800);
    };
  }
  el('join').onsubmit = (e) => {
    e.preventDefault();
    if (wanted) return;
    wanted = true;
    el('notice').textContent = 'Joining…';
    connect();
  };
  function position(e) {
    const r = pad.getBoundingClientRect();
    state.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    state.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
  }
  pad.onpointerdown = (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    position(e);
    state.active = true;
    change(true);
  };
  pad.onpointermove = (e) => {
    if (pointer === e.pointerId) {
      position(e);
      change();
    }
  };
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => {
        if (pointer === e.pointerId) release();
      };
  pad.onkeydown = (e) => {
    if (e.code === 'Space') {
      if (e.repeat) return;
      state.active = true;
    } else if (e.key.startsWith('Arrow')) {
      state.x = Math.max(0, Math.min(1, state.x + ({ ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key] || 0)));
      state.y = Math.max(0, Math.min(1, state.y + ({ ArrowUp: -0.03, ArrowDown: 0.03 }[e.key] || 0)));
    } else return;
    e.preventDefault();
    change(true);
  };
  pad.onkeyup = (e) => {
    if (e.code === 'Space') release();
  };
  pad.onblur = release;
  for (const b of document.querySelectorAll('[data-band]'))
    b.onclick = () => {
      state.tuning = b.dataset.band;
      change(true);
    };
  el('locate').onclick = () => {
    if (joined && online) send({ type: 'locate' });
  };
  el('leave').onclick = () => {
    wanted = false;
    clearTimeout(retry);
    release();
    send({ type: 'leave' });
    socket?.close();
    token = '';
    el('instrument').hidden = true;
    el('join').hidden = false;
  };
  window.addEventListener('blur', release);
  window.addEventListener('pagehide', () => {
    wanted = false;
    release();
    socket?.close();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });
  setInterval(() => {
    const now = performance.now();
    if (joined && now - lastResponse > 12000) {
      socket.close();
      return;
    }
    if (joined && (dirty || (state.active && now - lastSent > 350))) transmit();
    if (joined && now - lastPing > 5000) {
      send({ type: 'ping', nonce: now });
      lastPing = now;
    }
  }, 50);
})();
