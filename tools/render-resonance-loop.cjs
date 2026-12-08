// Write the same PCM file used by the stage's Play study loop control.
const fs = require('node:fs'),
  path = require('node:path');
const render = require('../resonance/study-audio.js');
const file = process.argv[2] || 'output/resonance-128.wav';
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, render());
console.log(file + ' · 48 kHz mono · 11.25 s · 128 BPM');
