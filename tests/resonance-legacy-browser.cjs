// Run existing repository-authored Playwright callbacks on their original entry points.
const { chromium } = require('playwright'),
  { spawn } = require('node:child_process'),
  fs = require('node:fs');
const { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  { once } = require('node:events');
(async () => {
  const server = spawn(process.execPath, ['serve.cjs'], {
    env: { ...process.env, ENTROPY_PORT: '8765' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const listening = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Legacy test port 8765 unavailable');
    }),
  ]);
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required','--disable-audio-output', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const name of [
      'file',
      'audio',
      'visual',
      'transitions',
      'transition-edges',
      'styles',
      'color',
      'material-library',
      'source-notes',
    ]) {
      const p = await browser.newPage();
      if (name === 'file') await p.goto(pathToFileURL(path.resolve('index.html')).href);
      const callback = require('node:vm').runInThisContext(
        fs.readFileSync('tests/browser-' + name + '.js', 'utf8'),
      );
      const result = await callback(p);
      console.log('PASS legacy browser-' + name, JSON.stringify(result).slice(0, 240));
      await p.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
