const Wave = require('../resonance/wave.js'),
  assert = require('node:assert/strict');
assert.throws(() => new Wave({ speed: 120 }), RangeError);
const impulse = new Wave({ width: 101, height: 101, decay: 0, sponge: 0 });
// A planar impulse has two fronts. Check the right-moving peak before any reflection.
for (let y = 1; y < 100; y++)
  for (let x = 1; x < 100; x++)
    impulse.q[y * 101 + x] = impulse.past[y * 101 + x] = Math.exp(-((x - 50) ** 2) / 8);
for (let i = 0; i < 64; i++) impulse.tick();
const row = impulse.q.slice(50 * 101, 51 * 101);
assert.ok(Math.abs(row.indexOf(Math.max(...row.slice(55)), 55) - 66) <= 2);
for (let x = 1; x < 50; x++) assert.ok(Math.abs(row[50 + x] - row[50 - x]) < 1e-4);
function pair(a, b) {
  const f = new Wave({ limit: Infinity }),
    left = f.kernel(0.45, 0.5, 2),
    right = f.kernel(0.55, 0.5, 2);
  for (let i = 0; i < 140; i++) {
    f.inject(left, a * Math.cos(i * 0.05));
    f.inject(right, b * Math.cos(i * 0.05));
    f.tick();
  }
  return f;
}
const one = pair(30, 0),
  two = pair(0, 30),
  both = pair(30, 30),
  anti = pair(30, -30);
for (let i = 0; i < one.q.length; i++) assert.ok(Math.abs(one.q[i] + two.q[i] - both.q[i]) < 2e-4);
assert.ok(Math.abs(anti.sample(0.5, 0.5)) < 0.001);
assert.ok(Math.abs(both.sample(0.5, 0.5)) > 0.01);
for (let i = 0; i < 1500; i++) both.tick();
assert.ok(both.peak < 0.002);
const f = new Wave();
f.advance(0.2, () => {});
assert.equal(f.dropped, 16);
f.q[140] = NaN;
f.tick();
assert.equal(f.faults, 1);
assert.equal(f.peak, 0);
console.log('PASS wave speed, symmetry, signed superposition, cancellation, decay, cap, recovery');
if (process.argv.includes('--soak')) {
  const kernel = f.kernel(0.48, 0.51, 4);
  let peak = 0;
  for (let i = 0; i < 20 * 60 * 120; i++) {
    f.inject(kernel, 370 * Math.sin(i * 0.05));
    f.tick();
    peak = Math.max(peak, f.peak);
  }
  assert.ok(peak < 100 && f.faults === 1);
  console.log('20 simulated minutes at 120 Hz, peak', peak);
}
