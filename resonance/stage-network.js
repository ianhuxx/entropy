if (window.resonance && /^https?:$/.test(location.protocol)) {
  const secret = new URLSearchParams(location.hash.slice(1)).get('stage');
  if (secret) {
    const live = window.resonance,
      engine = live.engine;
    const net = (live.network = { online: false, connected: 0, coalesced: 0, reconnects: 0 });
    let socket,
      retry,
      closing = false,
      latest = [],
      remote = new Set(),
      ackTime = 0,
      ready = false;
    let lastSnapshot = 0,
      held = false;
    const sent = new Map();
    const send = (msg) => {
      if (socket?.readyState === 1 && socket.bufferedAmount < 16384) {
        socket.send(JSON.stringify({ v: 1, ...msg }));
        return true;
      }
      return false;
    };
    function availability() {
      if (!net.online) return;
      const next = !paused && !document.hidden;
      if (next !== ready || held !== !!live.frozen) {
        ready = next;
        held = !!live.frozen;
        send({ type: 'stageStatus', online: ready, frozen: held });
      }
    }
    function connect() {
      socket = new WebSocket(location.origin.replace(/^http/, 'ws') + '/live');
      socket.onopen = () => send({ type: 'join', role: 'stage', secret });
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'welcome') {
          net.online = true;
          ready = false;
          availability();
          $('liveStatus').textContent = 'Gateway connected';
          if (!document.getElementById('roomJoin')) {
            const link = document.createElement('a');
            link.id = 'roomJoin';
            link.href = msg.joinURL;
            link.target = '_blank';
            link.textContent = msg.joinURL;
            const qr = new Image();
            qr.src = '/join.svg';
            qr.alt = 'Scan to join room ' + msg.code;
            qr.width = 96;
            qr.height = 96;
            live.panel.append(qr, link);
          }
        }
        if (msg.type === 'locate' && live.locate !== false) {
          const n = engine.nodes.get(msg.id);
          if (n) {
            n.label = 1;
            n.cue = 1;
            n.locating = 1;
          }
        }
        if (msg.type === 'nodes') {
          lastSnapshot = performance.now();
          latest = msg.nodes;
          net.connected = latest.length;
          net.p95 = msg.p95;
          net.coalesced = msg.coalesced;
          net.reconnects = msg.reconnects;
        }
      };
      socket.onclose = (e) => {
        net.online = false;
        net.connected = 0;
        latest = [];
        ready = false;
        $('liveStatus').textContent =
          e.code === 1008 ? e.reason : 'Gateway offline · local stage running';
        if (!closing && e.code !== 1008) retry = setTimeout(connect, 1000);
      };
    }
    let appliedFrame = null;
    const tick = live.onFrame;
    live.onFrame = (dt, frameState) => {
      availability();
      if (net.online && performance.now() - lastSnapshot > 1500 && lastSnapshot) {
        latest = [];
        net.connected = 0;
        socket.close();
      }
      const present = new Set();
      for (const node of latest) {
        present.add(node.id);
        if (!live.frozen || !node.active) engine.input(node.id, node);
      }
      for (const id of remote)
        if (!present.has(id)) {
          engine.nodes.delete(id);
          sent.delete(id);
        }
      remote = present;
      tick(dt, frameState);
      appliedFrame = frameState;
    };
    live.didPresent = () => {
      if (!ready || !appliedFrame) return;
      const frameState = appliedFrame;
      appliedFrame = null;
      const periodic = frameState.tMs - ackTime >= 100;
      for (const id of remote) {
        const node = engine.nodes.get(id);
        if (!node || (sent.get(id) === node.seq && !(periodic && node.active))) continue;
        if (
          send({
            type: 'applied',
            nodeId: id,
            seq: node.seq,
            x: node.x,
            y: node.y,
            tuning: node.tuning,
            active:
              node.active &&
              engine.enabled &&
              engine.crowd > 0 &&
              (!engine.focus || engine.focus === id),
            gain: node.gain,
            beatPhase: frameState.clock.phase,
            appliedFrame: frame,
          })
        )
          sent.set(id, node.seq);
      }
      if (periodic) ackTime = frameState.tMs;
    };
    document.addEventListener('visibilitychange', availability);
    $('pause').addEventListener('click', availability);
    window.addEventListener('pagehide', () => {
      closing = true;
      clearTimeout(retry);
      socket?.close();
    });
    connect();
  }
}
