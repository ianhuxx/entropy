/* Entropy — independent band attacks, with no dependencies. */
(function (root) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const bands = [[35, 180], [180, 3400], [3800, 15000]];
  const names = ['kick', 'snare', 'hat'];
  class Detector {
    constructor(sampleRate = 48000, fftSize = 2048) {
      this.sampleRate = sampleRate; this.fftSize = fftSize; this.reset();
    }
    reset() {
      this.previous = new Float32Array(this.fftSize / 2);
      this.stats = bands.map(() => ({ mean: 0, deviation: 0, peak: .008, last: -10 }));
      this.time = 0; this.frames = 0;
    }
    process(db, rms, dt, sensitivity = .7) {
      dt = clamp(dt, .001, .1); this.time += dt;
      const energy = [0, 0, 0], flux = [0, 0, 0], count = [0, 0, 0];
      let upperMidPower = 0, upperMidCount = 0;
      // Linear amplitudes preserve quiet transients that byte/log averages flatten.
      for (let i = 1; i < db.length; i++) {
        const hz = i * this.sampleRate / this.fftSize;
        const amplitude = Number.isFinite(db[i]) ? Math.pow(10, db[i] / 20) : 0;
        if (hz >= 700 && hz < 3400) { upperMidPower += amplitude * amplitude; upperMidCount++; }
        for (let b = 0; b < 3; b++) if (hz >= bands[b][0] && hz < bands[b][1]) {
          energy[b] += amplitude * amplitude;
          flux[b] += Math.max(0, amplitude - this.previous[i]); count[b]++;
        }
        this.previous[i] = amplitude;
      }
      const levels = [], events = { kick: 0, snare: 0, hat: 0 };
      const cooldown = [.105, .085, .042];
      for (let b = 0; b < 3; b++) {
        energy[b] = Math.sqrt(energy[b] / Math.max(1, count[b]));
        flux[b] /= Math.max(1, count[b]);
        const s = this.stats[b], f = flux[b];
        s.peak = Math.max(.00025, energy[b], s.peak * Math.exp(-dt / 2.4));
        levels[b] = rms > .0006 ? clamp(Math.pow(energy[b] / s.peak, .7)) : 0;
        // Cap history's threshold relative to the local peak: a loud snare must
        // not hide the following quieter hats for an entire averaging window.
        const adaptive = s.mean * (1.65 - sensitivity * .5) + s.deviation * (1.9 - sensitivity);
        const threshold = Math.max(.000018, Math.min(adaptive, s.peak * (.11 - sensitivity * .065)));
        const active = rms > .0008 && energy[b] > .00006;
        if (this.frames > 0 && active && f > threshold && this.time - s.last > cooldown[b]) {
          events[names[b]] = clamp(.28 + .48 * f / Math.max(threshold, s.peak * .10), .3, 1);
          s.last = this.time;
        }
        const a = 1 - Math.exp(-dt / .7);
        s.deviation += (Math.abs(f - s.mean) - s.deviation) * a;
        s.mean += (f - s.mean) * a;
      }
      // Spectral dominance rejects weak leakage into neighboring bands. These
      // remain musical heuristics, not instrument/stem separation.
      const upperMid = Math.sqrt(upperMidPower / Math.max(1, upperMidCount));
      // A kick's low-mid tail has little upper-mid body. A simultaneous noisy
      // snare retains it even when the kick dominates total energy.
      if (events.snare && upperMid < energy[1] * .18) events.snare = 0;
      if (events.snare && energy[2] > energy[1] * 2.8) events.snare = 0;
      if (events.kick && energy[0] < energy[1] * 1.6 && events.snare) events.kick = 0;
      // A noisy snare can have treble too. Give that shared attack to the fracture.
      if (events.snare && energy[1] > energy[2] * .65) events.hat *= .25;
      this.frames++;
      return { bass: levels[0], mid: levels[1], high: levels[2], loud: clamp(rms * 3.4), events, energy, flux };
    }
  }
  class Demo {
    constructor() { this.time = 0; this.step = -1; this.env = [0, 0, 0]; }
    process(dt) {
      this.time += dt;
      const step = Math.floor(this.time * 126 / 60 * 4), p = step % 32;
      const events = { kick: 0, snare: 0, hat: 0 };
      if (step !== this.step) {
        if (p % 4 === 0) events.kick = .96;
        if (p % 8 === 4) events.snare = .9;
        if (p === 27 || p === 30) events.snare = .36; // ghost notes
        if (p % 2 === 0 || p > 27) events.hat = p % 4 === 2 ? .75 : .38;
        this.step = step;
      }
      const tau = [.14, .09, .045];
      names.forEach((name, i) => this.env[i] = Math.max(events[name], this.env[i] * Math.exp(-dt / tau[i])));
      return { bass: this.env[0], mid: this.env[1] + .09 * (1 + Math.sin(this.time * .6)), high: this.env[2], loud: Math.max(...this.env) * .8, events };
    }
  }
  const api = { Detector, Demo, bands };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EntropySignal = api;
})(typeof window === 'undefined' ? globalThis : window);
