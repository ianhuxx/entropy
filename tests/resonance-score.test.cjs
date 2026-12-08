const score = require('../resonance/score.js'),
  assert = require('assert/strict');
for (const [bar, dominant] of [
  [1, 'bass'],
  [2, 'mid'],
  [3, 'high'],
]) {
  const t = (4 * bar + 0.1) * score.beatSeconds,
    f = score.features(t, t - 1 / 60);
  assert.ok(f[dominant] > 0.5);
  for (const band of ['bass', 'mid', 'high'].filter((k) => k !== dominant)) assert.ok(f[band] < 0.1);
}
for (const bar of [0, 5]) {
  const t = 4 * bar * score.beatSeconds;
  assert.equal(score.features(t, t - 0.01).loud, 0);
}
assert.equal(score.gesture(17 * score.beatSeconds).b.active, true);
assert.equal(score.gesture(21 * score.beatSeconds).b.active, false);
assert.ok(score.gesture(22 * score.beatSeconds).a.y < score.gesture(21 * score.beatSeconds).a.y);
console.log('PASS 128 BPM score, spectral isolation, duet timing, move in silence');
