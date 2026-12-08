// Optional browser QA. Install playwright or provide it through NODE_PATH.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  try {
    const step = process.argv[2] || 'baseline';
    const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const url = pathToFileURL(path.resolve('index.html')).href;
    // Own the animation clock from the first script, including the legacy bootstrap.
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
      window.fixtureTime = 0;
      performance.now = () => window.fixtureTime;
      window.advance = (frames) => {
        for (let n = 0; n < frames; n++) {
          window.fixtureTime += 1000 / 60;
          loop(window.fixtureTime);
        }
      };
    });
    const suffix = step === 'baseline' ? '' : step === 'score' ? '?resonance&replay' : '?resonance';
    await page.goto(url + suffix);
    await page.waitForFunction(() => imageReady, null, { polling: 50 });
    await page.evaluate(() => advance(90));
    const capture = async (name) => {
      const bytes = await page.locator('#art').evaluate((el) => el.toDataURL().split(',')[1]);
      fs.writeFileSync('docs/resonance/' + name + '.png', Buffer.from(bytes, 'base64'));
    };
    if (step === 'baseline' || step === 'bypass') {
      const original = fs.readFileSync('docs/resonance/baseline.png');
      const actual = await page.locator('#art').evaluate((el) => el.toDataURL().split(',')[1]);
      assert.deepEqual(Buffer.from(actual, 'base64'), original);
    }
    if (step === 'audio') {
      assert.match(await page.locator('#liveMeter').textContent(), /Manual.*EQ/);
      await page.locator('#livePanel').screenshot({ path: 'output/playwright/resonance-audio.png' });
    }
    const surfaceCapture = async (name) => {
      const data = await page.locator('#liveSurface').evaluate((el) => el.toDataURL().split(',')[1]);
      fs.writeFileSync('docs/resonance/' + name + '.png', Buffer.from(data, 'base64'));
    };
    if (step === 'local') {
      await page.evaluate(() => {
        resonance.engine.input('L1', { x: 0.41, y: 0.52, active: true, tuning: 'low' });
        advance(38);
      });
      await surfaceCapture('single');
      await page.evaluate(() => {
        sourceType = 'none';
        advance(2);
      });
      assert.equal(await page.evaluate(() => resonance.engine.nodes.get('L1').gain), 0);
      await surfaceCapture('silence');
    }
    if (step === 'wave' || step === 'dry') {
      await page.evaluate((step) => {
        const e = resonance.engine;
        if (step === 'dry') {
          const slider = document.getElementById('macro-memory');
          slider.value = '0';
          slider.dispatchEvent(new Event('input'));
          e.memory = 0;
        }
        e.input('L1', { x: 0.38, y: 0.53, tuning: 'low', active: true });
        e.input('L2', { x: 0.58, y: 0.49, tuning: 'mid', active: true });
        advance(100);
        e.nodes.get('L1').label = e.nodes.get('L2').label = 1;
        drawFrame();
      }, step);
      await surfaceCapture(step === 'wave' ? 'duet' : 'duet-dry');
      assert.ok((await page.evaluate(() => resonance.engine.wave.peak)) > 0.05);
    }
    if (step === 'bypass') {
      await page.evaluate(() => {
        resonance.engine.input('L1', { x: 0.3, y: 0.4, tuning: 'low', active: true });
        advance(48);
        document.getElementById('bypass').click();
        advance(2);
      });
      const equal = await page.evaluate(() => {
        const target = document.createElement('canvas'),
          s = document.getElementById('liveSurface'),
          v = ResonanceEngine.view;
        target.width = s.width;
        target.height = s.height;
        target.getContext('2d').drawImage(cvs, v.x, v.y, v.w, v.h, 0, 0, s.width, s.height);
        return target.toDataURL() === s.toDataURL();
      });
      assert.ok(equal);
      await surfaceCapture('bypass');
      const baseFrame = await page.locator('#art').evaluate((el) => el.toDataURL());
      await page.goto(url);
      await page.waitForFunction(() => imageReady, null, { polling: 50 });
      await page.evaluate(() => advance(140));
      assert.equal(await page.locator('#art').evaluate((el) => el.toDataURL()), baseFrame);
    }
    if (step === 'score') {
      await page.evaluate(() => advance(112)); // 202 frames, late in low bar
      assert.ok((await page.evaluate(() => resonance.engine.nodes.get('L1').gain)) > 0.1);
      await surfaceCapture('score-low');
      await page.evaluate(() => advance(188)); // high bar, same source after movement
      assert.equal(await page.evaluate(() => resonance.engine.nodes.get('L1').tuning), 'high');
      await surfaceCapture('score-high');
      await page.evaluate(() => advance(105));
      assert.equal(
        await page.evaluate(() => [...resonance.engine.nodes.values()].filter((n) => n.active).length),
        2,
      );
      await surfaceCapture('score-duet');
      const duet = await page.locator('#liveSurface').evaluate((el) => el.toDataURL());
      await page.evaluate(() => advance(96));
      assert.equal(await page.evaluate(() => resonance.engine.nodes.get('L1').gain), 0);
      await surfaceCapture('score-silent');
      await page.evaluate(() => advance(90));
      assert.ok(await page.evaluate(() => resonance.replay.done && !resonance.engine.enabled));
      await page.reload();
      await page.waitForFunction(() => imageReady, null, { polling: 50 });
      await page.evaluate(() => advance(495));
      assert.equal(await page.locator('#liveSurface').evaluate((el) => el.toDataURL()), duet);
    }
    if (step === 'artist') {
      await page.evaluate(() => {
        window.resonancePatch = {
          contours: false,
          source(ctx, m) {
            ctx.fillStyle = '#101820';
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.fillStyle = '#d07050';
            ctx.fillRect(80, 30, 18, 100);
          },
          displace(x, y, m, out) {
            out.dx = m.midi.cc[1] * 0.08;
            out.dy = 0;
          },
          draw(ctx, m) {
            ctx.fillStyle = '#7090a0';
            ctx.fillRect(0, 0, 3, 3);
          },
        };
        advance(2);
      });
      const getPixel = (location) =>
        page.evaluate(
          ([x, y]) =>
            Array.from(
              document.querySelector('#liveSurface').getContext('2d').getImageData(x, y, 1, 1).data,
            ),
          location,
        );
      assert.deepEqual(await getPixel([251, 150]), [208, 112, 80, 255]);
      assert.deepEqual(await getPixel([1, 1]), [112, 144, 160, 255]);
      await page.evaluate(() => {
        resonance.midiInput([177, 1, 127]);
        advance(2);
      });
      assert.deepEqual(await getPixel([251, 150]), [16, 24, 32, 255]);
      assert.deepEqual(await getPixel([301, 150]), [208, 112, 80, 255]);
      await page.evaluate(() => {
        window.resonancePatch.draw = () => {
          throw Error('test patch error');
        };
        advance(4);
      });
      assert.match(await page.locator('#liveStatus').textContent(), /Artist patch paused/);
    }
    if (step === 'causality') {
      const render = async (x, band, tone) => {
        await page.goto(url + '?resonance');
        await page.waitForFunction(() => imageReady, null, { polling: 50 });
        return page.evaluate(
          ({ x, band, tone }) => {
            resonance.readFixture = () => ({
              bass: tone === 'bass' ? 0.9 : 0,
              mid: 0,
              high: tone === 'high' ? 0.9 : 0,
              loud: 0.9,
              events: { kick: 0, snare: 0, hat: 0 },
            });
            resonance.engine.input('L1', { x, y: 0.5, tuning: band, active: true });
            advance(100);
            const w = resonance.engine.wave;
            return {
              gain: resonance.engine.nodes.get('L1').gain,
              left: w.sample(0.3, 0.5),
              right: w.sample(0.7, 0.5),
              peak: w.peak,
              art: cvs.toDataURL(),
              stage: document.getElementById('liveSurface').toDataURL(),
            };
          },
          { x, band, tone },
        );
      };
      const a = await render(0.3, 'low', 'bass'),
        b = await render(0.7, 'low', 'bass');
      const c = await render(0.3, 'high', 'bass'),
        d = await render(0.3, 'high', 'high');
      assert.equal(a.art, b.art);
      assert.equal(a.art, c.art);
      assert.notEqual(a.stage, b.stage);
      assert.ok(Math.abs(a.left) > Math.abs(a.right));
      assert.ok(Math.abs(b.right) > Math.abs(b.left));
      assert.equal(c.gain, 0);
      assert.equal(c.peak, 0);
      assert.ok(a.gain > 0.5 && d.gain > 0.5);
      assert.notEqual(c.stage, d.stage);
    }
    assert.deepEqual(errors, []);
    console.log('Browser check passed:', step, browser.version());
  } finally {
    await browser.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
