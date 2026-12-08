const { chromium } = require('playwright');
const { createRoom } = require('../resonance-server.cjs');
const assert = require('node:assert/strict');
(async () => {
  const room = createRoom({ port: 0 }),
    info = await room.listen();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.midiRequests = 0;
      window.mockPort = { state: 'connected', name: 'QA controller' };
      Object.defineProperty(navigator, 'requestMIDIAccess', {
        value: async (options) => {
          if (options.sysex) throw Error('Unexpected system-exclusive request');
          window.midiRequests++;
          return { inputs: new Map([['qa', window.mockPort]]) };
        },
      });
    });
    await page.goto(info.stageURL);
    await page.waitForFunction(() => resonance.network.online);
    await page.locator('#moreLive summary').click();
    await page.locator('#duetPartner').check();
    await page.locator('#liveSurface').focus();
    await page.keyboard.down('Space');
    await page.waitForFunction(() => ResonanceArtist.current.nodes.filter((n) => n.active).length === 2);
    await page.keyboard.up('Space');
    await page.locator('#routing summary').click();
    assert.equal(await page.evaluate(() => midiRequests), 0);
    await page.locator('#enableMidi').click();
    assert.equal(await page.locator('#midiState').textContent(), 'QA controller');
    await page.locator('#testCC').fill('96');
    await page.locator('#mapTarget').selectOption('fold');
    await page.waitForFunction(() => ResonanceArtist.current.routes.fold > 0.4);
    await page.evaluate(() => {
      mockPort.onmidimessage({ data: new Uint8Array([144, 60, 110]) });
    });
    await page.locator('#mapSource').selectOption('velocity');
    await page.waitForFunction(
      () => ResonanceArtist.current.midi.gate === 1 && ResonanceArtist.current.routes.fold > 0.5,
    );
    await page.evaluate(() => mockPort.onmidimessage({ data: new Uint8Array([128, 60, 0]) }));
    await page.waitForFunction(() => ResonanceArtist.current.midi.gate === 0);
    await page.locator('#freeze').click();
    await page.locator('#liveSurface').focus();
    await page.keyboard.down('Space');
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => resonance.engine.nodes.get('L1').active), false);
    await page.keyboard.up('Space');
    await page.locator('#freeze').click();
    const pop = page.waitForEvent('popup');
    await page.locator('#projectStage').click();
    const projection = await pop;
    await projection.waitForSelector('canvas');
    await projection.close();
    await page.locator('#moreLive summary').click();
    await page.locator('#routing summary').click();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: 'docs/resonance/operator.png' });
    await page.locator('#fullStage').click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.screenshot({ path: 'docs/resonance/fullscreen.png' });
    await page.keyboard.press('b');
    assert.equal(await page.evaluate(() => resonance.engine.enabled), false);
    const before = await page.evaluate(() => clock);
    await page.waitForFunction((t) => clock > t + 0.2, before);
    await page.evaluate(() => document.exitFullscreen());
    await page.locator('#clearField').click();
    await page.locator('#clearField').click();
    assert.equal(await page.evaluate(() => resonance.engine.wave.peak), 0);
    assert.deepEqual(errors, []);
    console.log(
      'PASS operator macros, simulated MIDI, keyboard, focus surface, freeze, projector, fullscreen, bypass and guarded clear',
    );
  } finally {
    await browser.close();
    await room.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
