const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { once } = require('node:events'),
  { WebSocket } = require('ws');
const { createRoom } = require('../resonance-server.cjs');
test('ephemeral room ownership, latest state, release, expiry, reconnect and stage loss', async (t) => {
  const room = createRoom({ port: 0, cap: 8 }),
    info = await room.listen();
  t.after(() => room.close());
  const origin = 'http://127.0.0.1:' + info.port;
  async function client(join) {
    const ws = new WebSocket(origin.replace('http', 'ws') + '/live', { origin });
    await once(ws, 'open');
    const send = (msg) => ws.send(JSON.stringify({ v: 1, ...msg }));
    const next = (type, pred = () => true, ms = 2400) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ws.off('message', read);
          reject(Error('Timeout ' + type));
        }, ms);
        function read(data) {
          const m = JSON.parse(data);
          if (m.type === type && pred(m)) {
            clearTimeout(timer);
            ws.off('message', read);
            resolve(m);
          }
        }
        ws.on('message', read);
      });
    const accepted = next('welcome');
    send({ type: 'join', ...join });
    return { ws, send, next, hello: await accepted };
  }
  const stage = await client({ role: 'stage', secret: info.secret });
  stage.send({ type: 'stageStatus', online: true });
  const crowd = await Promise.all(
    Array.from({ length: 8 }, () => client({ role: 'audience', code: info.code })),
  );
  assert.equal(new Set(crowd.map((c) => c.hello.id)).size, 8);
  const input = { type: 'input', seq: 1, x: 1.3, y: 0.2, active: true, tuning: 'low' };
  crowd.forEach((c, i) => c.send({ ...input, y: i / 8 }));
  const snap = await stage.next('nodes', (m) => m.nodes.filter((n) => n.active).length === 8);
  assert.equal(snap.nodes[0].x, 1);
  const a = crowd[0],
    id = a.hello.id;
  a.send({ ...input, seq: 0, x: 0 });
  const ack = a.next('applied');
  stage.send({
    type: 'applied',
    nodeId: id,
    seq: 1,
    x: 1,
    y: 0,
    active: true,
    tuning: 'low',
    gain: 0.4,
    beatPhase: 0.3,
    appliedFrame: 5,
  });
  assert.equal((await ack).gain, 0.4);
  const release = stage.next('nodes', (m) => m.nodes.find((n) => n.id === id)?.seq === 2);
  a.send({ ...input, seq: 2, active: false });
  assert.equal((await release).nodes.find((n) => n.id === id).active, false);
  await stage.next('nodes', (m) => m.nodes.every((n) => !n.active));
  const closed = once(a.ws, 'close');
  a.ws.close();
  await closed;
  const back = await client({ role: 'audience', code: info.code, token: a.hello.token });
  assert.equal(back.hello.id, id);
  for (let i = 3; i < 103; i++) back.send({ ...input, seq: i, x: 0.6 });
  const limited = await stage.next('nodes', (m) => m.coalesced > 0);
  assert.ok(limited.nodes.find((n) => n.id === id).seq < 102);
  back.send({ ...input, seq: 105, active: false });
  await stage.next('nodes', (m) => m.nodes.some((n) => n.seq === 105 && !n.active));
  const offline = back.next('stageStatus');
  stage.ws.close();
  assert.equal((await offline).online, false);
  assert.equal((await fetch(origin + '/package.json')).status, 404);
  assert.equal((await fetch(origin + '/join.svg')).status, 200);
  const invalid = once(crowd[1].ws, 'close');
  crowd[1].send({ ...input, seq: 2, x: 'invalid' });
  assert.equal((await invalid)[0], 1008);
  const role = once(crowd[2].ws, 'close');
  crowd[2].send({ type: 'applied' });
  assert.equal((await role)[0], 1008);
});
