const { chromium } = require('playwright');
const { createRoom } = require('../resonance-server.cjs');
const assert = require('node:assert/strict');
async function main() {
  const room = createRoom({ port: 0 }),
    info = await room.listen();
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const errors = [];
  let stopped = false;
  try {
    const stage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    stage.on('pageerror', (e) => errors.push(e.message));
    await stage.goto(info.stageURL);
    const phones = [];
    for (let i = 0; i < 2; i++) {
      const p = await browser.newPage({ viewport: { width: 390, height: 700 } });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(info.joinURL);
      await p.locator('#join button').click();
      await p.waitForFunction(() => !document.querySelector('#instrument').hidden);
      if (i === 1) await p.locator('[data-band=mid]').click();
      const rect = await p.locator('#pad').boundingBox();
      await p.mouse.move(rect.x + rect.width * (i ? 0.66 : 0.3), rect.y + rect.height * 0.5);
      await p.mouse.down();
      phones.push(p);
    }
    await stage.waitForFunction(
      () => Array.from(resonance.engine.nodes.values()).filter((n) => n.active).length === 2,
    );
    await phones[1].waitForFunction(() =>
      document.querySelector('#applied').textContent.startsWith('Applied'),
    );
    await phones[1].screenshot({ path: 'docs/resonance/controller.png' });
    await phones[0].mouse.up();
    await stage.waitForFunction(
      () => Array.from(resonance.engine.nodes.values()).filter((n) => n.active).length === 1,
    );
    const before = await stage.evaluate(() => frame);
    await room.close();
    stopped = true;
    await stage.waitForFunction(
      (n) => frame > n + 10 && !resonance.network.online && resonance.engine.nodes.size === 0,
      before,
    );
    assert.match(await phones[1].locator('#connection').textContent(), /Reconnecting|offline/);
    assert.deepEqual(errors, []);
    console.log('PASS two independent phone views, stage feedback, release and gateway loss');
  } finally {
    await browser.close();
    if (!stopped) await room.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
