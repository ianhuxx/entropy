(function (root) {
  const unit = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0);
  class BeatClock {
    constructor(time = 0, bpm = 128) {
      this.origin = time;
      this.bpm = bpm;
      this.offset = 0;
    }
    read(time) {
      const beat = this.offset + ((time - this.origin) * this.bpm) / 60000;
      return { bpm: this.bpm, beat, phase: beat - Math.floor(beat), source: 'manual', valid: true };
    }
    reset(time) {
      this.origin = time;
      this.offset = 0;
    }
    setBpm(bpm, time) {
      if (!Number.isFinite(bpm)) return;
      this.offset = this.read(time).beat;
      this.origin = time;
      this.bpm = Math.max(40, Math.min(240, bpm));
    }
  }
  class AudioAdapter {
    constructor(time) {
      this.clock = new BeatClock(time);
      this.serial = 0;
    }
    read(input, smoothed, time, contextSeconds) {
      const hits = [];
      const append = (kind, power, tMs = time) => {
        const strength = unit(power);
        if (strength > 0.02) hits.push({ id: ++this.serial, kind, strength, tMs });
      };
      if (input.hits) {
        for (const hit of input.hits) {
          const age = contextSeconds - hit.contextTime;
          append(hit.kind, hit.strength, Number.isFinite(age) ? time - 1000 * Math.max(0, age) : time);
        }
      } else {
        for (const kind of ['kick', 'snare', 'hat']) append(kind, input.events[kind]);
      }
      const band = (key) => (input.loud > 0.0001 ? unit(smoothed[key]) : 0);
      return {
        tMs: time,
        bass: band('bass'),
        mid: band('mid'),
        high: band('high'),
        loud: unit(input.loud),
        hits,
        clock: this.clock.read(time),
      };
    }
  }
  const api = { BeatClock, AudioAdapter, unit };
  if (typeof module === 'object') module.exports = api;
  else root.ResonanceAudio = api;
})(globalThis);
