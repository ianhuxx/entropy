const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const publicSite = process.argv.includes('--public');
  const url = publicSite
    ? 'https://ianhuxx.github.io/entropy/'
    : pathToFileURL(path.resolve('output/pages/index.html')).href;
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(r.status() + ' ' + r.url());
    });
    const response = await page.goto(url);
    if (publicSite) assert.equal(response.status(), 200);
    await page.waitForFunction(() => window.ResonanceArtist?.current?.clock.valid);
    await page.locator('#soundStudy').click();
    await page
      .waitForFunction(() => sourceType === 'file' && player.currentTime > 2, null, { timeout: 8000 })
      .catch(async (error) => {
        console.error(
          await page.evaluate(() => ({
            type: sourceType,
            source: document.getElementById('sourceMessage').textContent,
            context: audioCtx?.state,
            play: player.readyState,
            paused: player.paused,
            time: player.currentTime,
            error: player.error?.message,
            frame,
          })),
          errors,
        );
        throw error;
      });
    await page.locator('#moreLive summary').click();
    await page.locator('#duetPartner').check();
    const pad = page.locator('#liveSurface'),
      r = await pad.boundingBox();
    await page.mouse.move(r.x + r.width * 0.36, r.y + r.height * 0.51);
    await page.mouse.down();
    await page.waitForFunction(
      () =>
        ResonanceArtist.current.nodes.filter((n) => n.active).length === 2 &&
        resonance.engine.wave.peak > 0.02,
    );
    await page.mouse.up();
    await page.locator('#bypass').click();
    assert.equal(await page.evaluate(() => resonance.engine.enabled), false);
    await page.locator('#soundStudy').click();
    await page.waitForFunction(() => sourceType === 'demo');
    assert.deepEqual(errors, []);
    console.log('PASS playable static demo', url, '· audible study, two sources and bypass');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
