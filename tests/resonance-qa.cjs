// Run from the repository root. Requires loopback networking for room checks.
const { spawnSync } = require('node:child_process');
const mode = process.argv[2] || 'unit';
const commands = {
  demo: [['tests/resonance-demo-browser.cjs']],
  hosted: [['tests/resonance-demo-browser.cjs', '--public']],
  unit: [
    ['tests/signal.test.cjs'],
    ['tests/transient.test.cjs'],
    ['tests/transitions.test.cjs'],
    [
      '--test',
      ...require('fs')
        .readdirSync('tests')
        .filter((n) => /^resonance-.*\.test\.cjs$/.test(n))
        .map((n) => 'tests/' + n),
    ],
  ],
  audiofile: [['tests/resonance-file-browser.cjs']],
  phones: [['tests/resonance-network-browser.cjs']],
  soak: [['tests/resonance-soak.cjs']],
  smoke: [['tests/resonance-soak.cjs', '--short']],
  legacy: [['tests/resonance-legacy-browser.cjs']],
  rehearsal: [['tests/resonance-rehearsal.cjs']],
};
if (!commands[mode]) throw Error('Unknown check');
for (const args of commands[mode]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
}
