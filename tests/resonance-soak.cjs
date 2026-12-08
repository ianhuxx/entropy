// Wall-clock soak, with a real Chrome stage and eight separately authenticated WebSockets.
const { chromium } = require('playwright'),
  { WebSocket } = require('ws');
const { once } = require('node:events'),
  fs = require('node:fs'),
  os = require('node:os');
const assert = require('node:assert/strict'),
  { execFileSync } = require('node:child_process');
const { createRoom } = require('../resonance-server.cjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function distribution(values) {
  values.sort((a, b) => a - b);
  const take = (q) =>
    Number(values[Math.min(values.length - 1, Math.floor(values.length * q))]?.toFixed(2));
  return { count: values.length, p50: take(0.5), p95: take(0.95), worst: take(1) };
}
async function main() {
  const duration = process.argv.includes('--short') ? 8000 : 1800000,
    room = createRoom({ port: 0 }),
    info = await room.listen();
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const clients = [],
    latencies = [],
    accepted = [],
    rtts = [],
    errors = [];
  let interval;
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(info.stageURL);
    await page.locator('#fullStage').click();
    const origin = new URL(info.stageURL).origin;
    for (let i = 0; i < 8; i++) {
      const ws = new WebSocket(origin.replace(/^http/, 'ws') + '/live', { origin });
      await once(ws, 'open');
      const welcomed = once(ws, 'message');
      const send = (msg) => ws.send(JSON.stringify({ v: 1, ...msg }));
      send({ type: 'join', code: info.code, role: 'audience' });
      assert.equal(JSON.parse((await welcomed)[0]).type, 'welcome');
      const pending = new Map();
      clients.push({ i, ws, send, seq: 0, pending });
      ws.on('message', (data) => {
        const msg = JSON.parse(data),
          now = performance.now();
        if (msg.type === 'applied' && pending.has(msg.seq)) {
          latencies.push(now - pending.get(msg.seq));
          pending.delete(msg.seq);
          if (msg.stageMs !== null) accepted.push(msg.stageMs);
        } else if (msg.type === 'pong') rtts.push(now - msg.nonce);
      });
    }
    const started = performance.now();
    interval = setInterval(() => {
      const t = (performance.now() - started) / 1000;
      for (const c of clients) {
        const seq = ++c.seq,
          i = c.i;
        c.pending.set(seq, performance.now());
        if (c.pending.size > 32) c.pending.delete(c.pending.keys().next().value);
        c.send({
          type: 'input',
          seq,
          x: 0.5 + 0.32 * Math.sin(0.37 * t + i * 0.8),
          y: 0.5 + 0.24 * Math.cos(0.29 * t + i * 0.6),
          active: (t + i * 2) % 18 < 16,
          tuning: ['low', 'mid', 'high'][(Math.floor(t / 12) + i) % 3],
        });
        if (seq % 64 === 0) c.send({ type: 'ping', nonce: performance.now() });
      }
    }, 80);
    await page.evaluate(() => {
      const intervals = [],
        cost = [];
      let previous = performance.now();
      const hook = resonance.didRender;
      resonance.didRender = (start) => {
        hook(start);
        const now = performance.now();
        intervals.push(now - previous);
        cost.push(now - start);
        previous = now;
      };
      window.soakSamples = { intervals, cost };
    });
    let checkpoint = 0;
    while (performance.now() - started < duration) {
      await sleep(Math.min(60000, Math.max(1, duration - (performance.now() - started))));
      checkpoint++;
      const state = await page.evaluate(() => ({
        frames: soakSamples.cost.length,
        connected: resonance.network.connected,
        faults: resonance.engine.wave.faults,
        missed: resonance.engine.wave.dropped,
      }));
      console.log('Checkpoint', checkpoint, state);
      assert.equal(state.connected, 8);
      assert.equal(state.faults, 0);
      // Include real legacy transitions within the STRATA performance.
      if (duration > 8000 && checkpoint % 5 === 2) await page.evaluate(() => chooseStyle('dust'));
      if (duration > 8000 && checkpoint % 5 === 3) await page.evaluate(() => chooseStyle('strata'));
    }
    clearInterval(interval);
    const data = await page.evaluate(() => ({
      ...soakSamples,
      dropped: resonance.engine.wave.dropped,
      faults: resonance.engine.wave.faults,
    }));
    const frames = distribution(data.intervals),
      processing = distribution(data.cost);
    const result = {
      revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      os: os.type() + ' ' + os.release(),
      chip: os.cpus()[0].model,
      chrome: browser.version(),
      viewport: '1920x1080, DPR 1',
      wallSeconds: Math.round((performance.now() - started) / 1000),
      clients: 8,
      source: 'ENTROPY 126 BPM synthetic demo',
      frameIntervalMs: frames,
      medianFPS: Number((1000 / frames.p50).toFixed(2)),
      processingMs: processing,
      inputToAppliedRoundTripMs: distribution(latencies),
      gatewayAcceptedToAppliedMs: distribution(accepted),
      pingRoundTripMs: distribution(rtts),
      droppedSteps: data.dropped,
      waveFaults: data.faults,
      errors,
    };
    console.log(JSON.stringify(result, null, 2));
    fs.mkdirSync('output', { recursive: true });
    fs.writeFileSync(
      'output/resonance-soak-' + (duration === 8000 ? 'short' : '30min') + '.json',
      JSON.stringify(result, null, 2) + '\n',
    );
    assert.ok(frames.count > 100 && latencies.length > 100);
    assert.deepEqual(errors, []);
  } finally {
    clearInterval(interval);
    for (const c of clients) c.ws.terminate();
    await browser.close();
    await room.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
