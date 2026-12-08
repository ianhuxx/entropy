const assert = require('node:assert/strict');
const { AudioAdapter } = require('../resonance/audio.js');
const adapter = new AudioAdapter(0),
  clock = adapter.clock;
assert.equal(clock.read(468.75).beat, 1);
assert.equal(clock.read(1875).beat, 4);
clock.setBpm(100, 1000);
assert.equal(clock.read(1000).beat, 128 / 60);
clock.reset(1020);
assert.equal(clock.read(1020).phase, 0);
const state = Object.freeze({ bass: 0.8, mid: 0.2, high: 0.1, loud: 0.7, events: { kick: 0.9 } });
assert.equal(adapter.read(state, state, 2000).hits[0].id, 1);
const raw = adapter.read({ ...state, hits: [{ kind: 'hat', strength: 0.5 }] }, state, 2010);
assert.deepEqual(
  raw.hits.map((h) => [h.id, h.kind]),
  [[2, 'hat']],
);
assert.equal(adapter.read({ ...state, hits: [] }, state, 2020).hits.length, 0);
assert.equal(adapter.read({ ...state, loud: 0 }, state, 2030).bass, 0);
console.log('PASS manual clock, immutable frame, attack stream priority and silence gate');
