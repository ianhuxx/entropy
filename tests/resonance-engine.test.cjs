const assert = require('node:assert/strict');
const { Engine } = require('../resonance/engine.js');
const e = new Engine(),
  n = e.input('L1', { x: -1, y: 2, tuning: 'low', active: true });
assert.deepEqual([n.x, n.y], [0, 1]);
const frame = { bass: 0.8, mid: 0, high: 0, loud: 1, hits: [], clock: { beat: 1, bpm: 128 } };
e.step(1 / 60, frame);
assert.ok(n.gain > 0);
n.tuning = 'high';
e.step(1 / 60, frame);
assert.equal(n.gain, 0);
n.tuning = 'low';
e.step(1 / 60, { ...frame, loud: 0 });
assert.equal(n.gain, 0);
assert.equal(n.cue, 1);
n.active = false;
e.step(0.5, frame);
assert.equal(n.cue, 0);
assert.equal(n.gain, 0);
console.log('PASS local position, tuning, silent locator and release');
// A change of tuning cannot carry the previous band's attack into the next.
n.active = true;
n.tuning = 'low';
e.step(0.01, { ...frame, hits: [{ kind: 'kick', strength: 1 }] });
e.input('L1', { x: 0.5, y: 0.5, active: true, tuning: 'high' });
e.step(0.01, frame);
assert.equal(n.gain, 0);
