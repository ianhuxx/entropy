'use strict';
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
const os = require('node:os'),
  crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const qr = require('qrcode-generator');
const token = () => crypto.randomBytes(18).toString('hex');
const unit = (n) => Math.max(0, Math.min(1, n));
const tunes = new Set(['low', 'mid', 'high']);
const maxQueue = 16384;
function createRoom({ lan = false, port = 8766, cap = 16 } = {}) {
  const secret = token(),
    code = crypto.randomInt(100000, 1000000).toString();
  const hosts = ['localhost', '127.0.0.1'];
  if (lan)
    for (const entries of Object.values(os.networkInterfaces()))
      for (const e of entries) if (e.family === 'IPv4' && !e.internal) hosts.push(e.address);
  if (!Number.isInteger(cap) || cap < 2 || cap > 16) throw new RangeError('Room capacity must be 2–16');
  const members = new Map(),
    resume = new Map(),
    origins = new Set(),
    assets = new Map();
  for (const name of [
    'index.html',
    'signal.js',
    'transients.js',
    'transitions.js',
    'materials.js',
    'visual.js',
    'research.html',
    'assets/new-material-studies.png',
    'assets/transition-study.png',
    'assets/style-cells.png',
    'assets/style-dust.png',
    'assets/style-shards.png',
    'assets/style-strata.png',
    'assets/v2-aperture.png',
    'assets/v2-archipelago.png',
    'assets/v2-braid.png',
    'assets/v2-rift.png',
    'assets/v2-strata.png',
    'assets/sources/fossil-mask.png',
    'assets/sources/prism-terrain.png',
    'assets/sources/prompts.json',
    'assets/study.js',
    'assets/library.js',
    'assets/study_flower.jpg',
    'assets/sources/fossil-mask-runtime.jpg',
    'assets/sources/prism-terrain-runtime.jpg',
    'resonance/live.css',
    'resonance/audio.js',
    'resonance/engine.js',
    'resonance/wave.js',
    'resonance/studio.js',
    'resonance/local.js',
    'resonance/stage-network.js',
    'resonance/operator.js',
    'resonance/artist.js',
    'resonance/score.js',
    'resonance/replay.js',
    'resonance/study-audio.js',
    'resonance/artist-patch.js',
    'resonance/controller.html',
    'resonance/controller.js',
    'resonance/controller.css',
  ])
    assets.set('/' + name, name);
  assets.set('/', 'index.html');
  assets.set('/join', 'resonance/controller.html');
  let stage = null,
    ready = false,
    frozen = false,
    serial = 0,
    joinURL = '',
    qrSvg = '',
    coalesced = 0,
    reconnects = 0;
  const mime = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.json': 'application/json',
  };
  const server = http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    let route;
    try {
      route = new URL(req.url, 'http://localhost').pathname;
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (!origins.has('http://' + req.headers.host) || req.method !== 'GET') {
      res.writeHead(403).end();
      return;
    }
    if (route === '/join.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(qrSvg);
      return;
    }
    const asset = assets.get(route);
    if (!asset) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(__dirname, asset), (err, data) => {
      if (err) res.writeHead(404).end();
      else
        res
          .writeHead(200, { 'Content-Type': mime[path.extname(asset)] || 'application/octet-stream' })
          .end(data);
    });
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    if (
      req.url !== '/live' ||
      !origins.has(req.headers.origin) ||
      req.headers.origin !== 'http://' + req.headers.host ||
      wss.clients.size >= cap + 6
    ) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
  });
  function send(ws, msg) {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    if (ws.bufferedAmount > maxQueue) {
      if (ws.bufferedAmount > 4 * maxQueue) ws.terminate();
      return false;
    }
    ws.send(JSON.stringify({ v: 1, ...msg }));
    return true;
  }
  function status() {
    for (const m of members.values())
      send(m.ws, { type: 'stageStatus', online: !!stage && ready, frozen });
  }
  const appliedTimes = [];
  let p95 = 0;
  function snapshot() {
    const nodes = [];
    for (const m of members.values()) if (m.ws) nodes.push({ id: m.id, ...m.state });
    send(stage, { type: 'nodes', nodes, coalesced, reconnects, p95 });
  }
  function remove(m) {
    members.delete(m.id);
    resume.delete(m.token);
    snapshot();
  }
  function reject(ws, reason) {
    ws.close(1008, reason);
  }
  wss.on('connection', (ws) => {
    const authTimer = setTimeout(() => {
      if (!ws.role) reject(ws, 'Join timed out');
    }, 3000);
    ws.alive = true;
    ws.on('pong', () => {
      ws.alive = true;
    });
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return reject(ws, 'Invalid JSON');
      }
      if (binary || !msg || msg.v !== 1 || typeof msg.type !== 'string')
        return reject(ws, 'Invalid protocol');
      const now = performance.now();
      if (!ws.role) {
        if (msg.type !== 'join') return reject(ws, 'Join first');
        if (msg.role === 'stage') {
          if (msg.secret !== secret || stage) return reject(ws, 'Stage credential or occupancy');
          stage = ws;
          ws.role = 'stage';
          ready = false;
          send(ws, { type: 'welcome', role: 'stage', joinURL, code });
          snapshot();
        } else {
          if (msg.role !== 'audience' || msg.code !== code) return reject(ws, 'Check room code');
          let m = resume.get(msg.token);
          if (m?.ws) return reject(ws, 'Session already connected');
          if (!m) {
            if (members.size >= cap) return reject(ws, 'Room full');
            let id;
            do {
              id = (++serial % 1296).toString(36).padStart(2, '0').toUpperCase();
            } while (members.has(id) || id === 'L1' || id === 'L2');
            m = { id, token: token(), state: { x: 0.5, y: 0.5, tuning: 'low', active: false, seq: 0 } };
            members.set(id, m);
            resume.set(m.token, m);
          } else reconnects++;
          ws.role = 'audience';
          ws.member = m;
          m.ws = ws;
          m.seen = now;
          m.credit = 30;
          m.rateTime = now;
          send(ws, {
            type: 'welcome',
            id: m.id,
            token: m.token,
            seq: m.state.seq,
            online: !!stage && ready,
            frozen,
          });
          snapshot();
        }
        clearTimeout(authTimer);
        return;
      }
      // Bound all audience traffic, including control messages and idle pings.
      const m = ws.member;
      if (m) {
        m.credit = Math.min(30, m.credit + (now - m.rateTime) * 0.02);
        m.rateTime = now;
        if (m.credit < 1 && !(msg.type === 'input' && msg.active === false && m.state.active)) {
          coalesced++;
          return;
        }
        m.credit = Math.max(0, m.credit - 1);
      }
      if (msg.type === 'ping') {
        send(ws, { type: 'pong', nonce: Number.isFinite(msg.nonce) ? msg.nonce : 0 });
        return;
      }
      if (ws === stage) {
        if (msg.type === 'stageStatus' && typeof msg.online === 'boolean') {
          ready = msg.online;
          frozen = !!msg.frozen;
          status();
          return;
        }
        if (msg.type !== 'applied') return reject(ws, 'Invalid stage message');
        const dest = members.get(msg.nodeId);
        if (
          !ready ||
          !dest ||
          !Number.isSafeInteger(msg.seq) ||
          msg.seq > dest.state.seq ||
          msg.seq < 0 ||
          ![msg.x, msg.y, msg.gain, msg.beatPhase, msg.appliedFrame].every(Number.isFinite) ||
          !tunes.has(msg.tuning) ||
          typeof msg.active !== 'boolean'
        )
          return;
        if (msg.seq === dest.state.seq && dest.lastAck !== msg.seq) {
          dest.lastAck = msg.seq;
          appliedTimes.push(now - dest.seen);
          if (appliedTimes.length >= 64) {
            appliedTimes.sort((a, b) => a - b);
            p95 = Math.round(appliedTimes[60]);
            appliedTimes.length = 0;
          }
        }
        send(dest.ws, {
          type: 'applied',
          nodeId: dest.id,
          seq: msg.seq,
          x: unit(msg.x),
          y: unit(msg.y),
          active: msg.active,
          tuning: msg.tuning,
          gain: unit(msg.gain),
          beatPhase: unit(msg.beatPhase),
          appliedFrame: msg.appliedFrame,
          stageMs: msg.seq === dest.state.seq ? Math.round(now - dest.seen) : null,
        });
        return;
      }
      if (msg.type === 'leave') {
        remove(m);
        ws.member = null;
        ws.close(1000, 'Left room');
        return;
      }
      if (msg.type === 'locate') {
        if (now - (m.located ?? -Infinity) > 1200 && ready) {
          m.located = now;
          send(stage, { type: 'locate', id: m.id });
        }
        return;
      }
      if (msg.type !== 'input') return reject(ws, 'Invalid audience message');
      if (!Number.isSafeInteger(msg.seq) || msg.seq <= m.state.seq) return;
      if (
        !Number.isFinite(msg.x) ||
        !Number.isFinite(msg.y) ||
        !tunes.has(msg.tuning) ||
        typeof msg.active !== 'boolean'
      )
        return reject(ws, 'Invalid input');
      m.seen = now;
      const released = m.state.active && !msg.active;
      m.state = { x: unit(msg.x), y: unit(msg.y), tuning: msg.tuning, active: msg.active, seq: msg.seq };
      if (released) snapshot();
    });
    ws.on('close', () => {
      clearTimeout(authTimer);
      if (ws === stage) {
        stage = null;
        ready = false;
        status();
      }
      if (ws.member) {
        ws.member.ws = null;
        ws.member.state.active = false;
        ws.member.seen = performance.now();
        snapshot();
      }
    });
  });
  let lastHealth = performance.now();
  const tick = setInterval(() => {
    const now = performance.now();
    if (now - lastHealth >= 5000) {
      lastHealth = now;
      for (const ws of wss.clients) {
        if (!ws.alive) {
          ws.terminate();
          continue;
        }
        ws.alive = false;
        ws.ping();
      }
    }
    for (const m of members.values()) {
      if (m.state.active && now - m.seen >= 1450) m.state.active = false;
      if (!m.ws && now - m.seen > 6000) remove(m);
    }
    snapshot();
  }, 50);
  const listen = () =>
    new Promise((resolve, reject) => {
      server.once('error', (err) => {
        clearInterval(tick);
        reject(err);
      });
      server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
        const p = server.address().port;
        for (const host of hosts) origins.add('http://' + host + ':' + p);
        joinURL = 'http://' + (hosts[2] || hosts[1]) + ':' + p + '/join?room=' + code;
        const symbol = qr(0, 'M');
        symbol.addData(joinURL);
        symbol.make();
        qrSvg = symbol.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
        resolve({
          stageURL: 'http://127.0.0.1:' + p + '/?resonance#stage=' + secret,
          joinURL,
          code,
          secret,
          port: p,
        });
      });
    });
  async function close() {
    clearInterval(tick);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
    await new Promise((r) => server.close(r));
  }
  return { listen, close };
}
module.exports = { createRoom };
if (require.main === module) {
  const lan = process.argv.includes('--lan');
  const room = createRoom({
    lan,
    port: Number(process.env.RESONANCE_PORT || 8766),
    cap: Number(process.env.RESONANCE_CAP || 16),
  });
  room
    .listen()
    .then((info) =>
      console.log(
        'Bind ' +
          (lan ? '0.0.0.0' : '127.0.0.1') +
          ':' +
          info.port +
          '\nPrivate stage ' +
          info.stageURL +
          '\nAudience ' +
          info.joinURL +
          '\nRoom ' +
          info.code,
      ),
    )
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
