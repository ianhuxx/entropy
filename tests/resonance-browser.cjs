// Optional browser QA. Install playwright or provide it through NODE_PATH.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
  });
  try {
    const step = process.argv[2] || 'baseline';
    const page = await browser.newPage({viewport:{width:1280,height:840}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const url = pathToFileURL(path.resolve('index.html')).href;
    // Own the animation clock from the first script, including the legacy bootstrap.
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
      window.fixtureTime = 0;
      performance.now = () => window.fixtureTime;
      window.advance = frames => {
        for (let n = 0; n < frames; n++) {
          window.fixtureTime += 1000/60;
          loop(window.fixtureTime);
        }
      };
    });
    await page.goto(url + (step === 'baseline' ? '' : '?resonance'));
    await page.waitForFunction(() => imageReady, null, {polling:50});
    await page.evaluate(() => advance(90));
    const capture = async name => {
      const bytes = await page.locator('#art').evaluate(el => el.toDataURL().split(',')[1]);
      fs.writeFileSync('docs/resonance/' + name + '.png', Buffer.from(bytes,'base64'));
    };
    if (step === 'baseline') await capture('baseline');
    if (step === 'audio') {
      assert.match(await page.locator('#liveMeter').textContent(), /Manual.*EQ/);
      await page.locator('#livePanel').screenshot({path:'output/playwright/resonance-audio.png'});
    }
    const surfaceCapture = async name => {
      const data = await page.locator('#liveSurface').evaluate(el => el.toDataURL().split(',')[1]);
      fs.writeFileSync('docs/resonance/'+name+'.png', Buffer.from(data,'base64'));
    };
    if (step === 'local') {
      await page.evaluate(() => {
        resonance.engine.input('L1',{x:.41,y:.52,active:true,tuning:'low'});
        advance(38);
      });
      await surfaceCapture('single');
      await page.evaluate(() => {sourceType='none';advance(2);});
      assert.equal(await page.evaluate(()=>resonance.engine.nodes.get('L1').gain),0);
      await surfaceCapture('silence');
    }
    if (step === 'wave' || step === 'dry') {
      await page.evaluate(step => {
        const e=resonance.engine; if(step==='dry') e.memory=0;
        e.input('L1',{x:.38,y:.53,tuning:'low',active:true});
        e.input('L2',{x:.58,y:.49,tuning:'mid',active:true});
        advance(100);
        e.nodes.get('L1').label=e.nodes.get('L2').label=1;drawFrame();
      },step);
      await surfaceCapture(step==='wave'?'duet':'duet-dry');
      assert.ok(await page.evaluate(()=>resonance.engine.wave.peak)>.05);
    }
    // STEP CHECKS
    assert.deepEqual(errors, []);
    console.log('Browser check passed:', step, browser.version());
  } finally { await browser.close(); }
}
main().catch(err => { console.error(err); process.exitCode=1; });
