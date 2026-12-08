const { chromium } = require('playwright'),
  { createRoom } = require('../resonance-server.cjs');
const { execFileSync } = require('node:child_process'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  execFileSync(process.execPath, ['tools/render-resonance-loop.cjs']);
  const room = createRoom({ port: 0 }),
    info = await room.listen();
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required','--disable-audio-output'],
  });
  try {
    const p = await browser.newPage();
    await p.goto(info.stageURL);
    await p.evaluate(() => {
      window.samples = [];
      window.events = [];
      const original = resonance.onFrame;
      resonance.onFrame = (dt, f) => {
        original(dt, f);
        if (sourceType === 'file') {
          samples.push([player.currentTime, f.bass, f.mid, f.high, f.loud]);
          events.push(...f.hits.map((h) => h.id));
        }
      };
    });
    const file = 'output/resonance-128.wav',
      before = fs.readFileSync(file);
    await p.locator('#audioFile').setInputFiles(file);
    await p.waitForFunction(() => player.currentTime > 0.3);
    // Bypass and restore while this same AudioContext / source node continue playing.
    await p.evaluate(() => {
      window.originalPlayerNode = playerNode;
      window.originalContext = audioCtx;
    });
    await p.locator('#bypass').click();
    await p.locator('#bypass').click();
    await p.waitForFunction(() => player.ended, null, { timeout: 25000 });
    const data = await p.evaluate(() => ({
      samples,
      events,
      same: playerNode === originalPlayerNode && audioCtx === originalContext,
      worklet: !!attackNode,
      rate: audioCtx.sampleRate,
    }));
    assert.ok(data.same && data.worklet);
    assert.deepEqual(fs.readFileSync(file), before);
    const means = [];
    for (let bar = 1; bar <= 3; bar++) {
      const rows = data.samples.filter(
        (r) => r[0] > bar * 1.875 + 0.8 && r[0] < (bar + 1) * 1.875 - 0.1,
      );
      assert.ok(rows.length > 10);
      const mean = [1, 2, 3].map((k) => rows.reduce((sum, r) => sum + r[k], 0) / rows.length);
      means.push(mean.map((x) => Number(x.toFixed(2))));
      assert.equal(mean.indexOf(Math.max(...mean)), bar - 1);
    }
    assert.equal(new Set(data.events).size, data.events.length);
    assert.ok(data.events.length >= 8);
    assert.ok(data.samples.filter((r) => r[0] > 10.8).every((r) => r.slice(1).every((x) => x === 0)));
    console.log(
      'PASS stage audio file, worklet, unique hits, isolated-band means',
      JSON.stringify(means),
      'sample rate',
      data.rate,
    );
  } finally {
    await browser.close();
    await room.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
