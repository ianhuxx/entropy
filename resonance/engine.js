(function (root) {
  const { unit } = typeof module === 'object' ? require('./audio.js') : root.ResonanceAudio;
  const Wave = typeof module === 'object' ? require('./wave.js') : root.ResonanceWave;
  const profiles = {
    low: { sigma: 4.5, ratio: 0.5, power: 124 },
    mid: { sigma: 2.8, ratio: 1, power: 220 },
    high: { sigma: 2.0, ratio: 1.5, power: 440 },
  };
  const bands = { low: 'bass', mid: 'mid', high: 'high' };
  const attacks = { low: 'kick', mid: 'snare', high: 'hat' };
  // A 16:9 detail inside ENTROPY's square specimen. Every input uses this transform.
  const view = { x: 20, y: 90, w: 320, h: 180 };
  class Engine {
    constructor() {
      this.nodes = new Map();
      this.enabled = true;
      this.wave = new Wave();
      this.memory = 1.1;
      this.music = 1;
      this.crowd = 1;
      this.coupling = 1;
      this.running = false;
      this.focus = '';
    }
    input(id, state) {
      if (this.frozen && state.active) return this.nodes.get(id);
      if (!Number.isFinite(state.x) || !Number.isFinite(state.y) || !Object.hasOwn(bands, state.tuning))
        return;
      const n = this.nodes.get(id) || {
        id,
        gate: 0,
        gain: 0,
        cue: 0,
        attack: 0,
        angle: parseInt(id, 36) * 2.39996,
      };
      if (!n.kernel || n.x !== unit(state.x) || n.y !== unit(state.y) || n.tuning !== state.tuning)
        n.kernel = this.wave.kernel(unit(state.x), unit(state.y), profiles[state.tuning].sigma);
      if (state.tuning !== n.tuning || !state.active) {
        n.attack = 0;
        n.impulse = 0;
      }
      if (state.active && !n.active) n.label = 1;
      Object.assign(n, {
        x: unit(state.x),
        y: unit(state.y),
        active: !!state.active,
        tuning: state.tuning,
        seq: state.seq || 0,
      });
      this.nodes.set(id, n);
      return n;
    }
    step(dt, frame) {
      let driven = false;
      for (const n of this.nodes.values()) {
        n.gate += ((n.active ? 0.7 : 0) - n.gate) * -Math.expm1(-dt / 0.07);
        n.locating = Math.max(0, (n.locating || 0) - dt);
        n.cue = n.active || n.locating > 0 ? 1 : Math.max(0, n.cue - dt / 0.45);
        n.label = Math.max(0, (n.label || 0) - dt);
        n.attack *= Math.exp(-dt / 0.11);
        const allowed = n.active && this.enabled && (!this.focus || this.focus === n.id);
        if (allowed)
          for (const hit of frame.hits)
            if (hit.kind === attacks[n.tuning]) {
              n.impulse = Math.max(n.impulse || 0, hit.strength);
              n.attack = Math.max(n.attack, hit.strength);
            }
        n.level =
          allowed && frame.loud > 0 ? n.gate * frame[bands[n.tuning]] * this.music * this.crowd : 0;
        n.gain =
          allowed && frame.loud > 0
            ? Math.min(1, n.level + n.attack * n.gate * 0.4 * this.music * this.crowd)
            : 0;
        if (!allowed || !frame.loud) n.impulse = 0;
        if (n.gain > 0) driven = this.running = true;
      }
      if (!this.enabled || !this.running) return;
      this.wave.advance(dt, (behind) => {
        const beat = frame.clock.beat - (behind * frame.clock.bpm) / 60;
        for (const n of this.nodes.values()) {
          if (!n.gain) continue;
          const p = profiles[n.tuning],
            oscillator = Math.sin(2 * Math.PI * p.ratio * beat);
          const drive =
            p.power * n.level * oscillator + (n.impulse || 0) * n.gate * 300 * this.crowd * this.music;
          this.wave.inject(n.kernel, drive);
          n.impulse = 0;
        }
      });
      const remaining = this.wave.remember(dt, this.memory);
      this.quietFor =
        !driven && this.wave.peak < 0.0001 && remaining < 0.001 ? (this.quietFor || 0) + dt : 0;
      if (this.quietFor > 0.6) this.clear();
    }
    clear() {
      this.wave.clear();
      this.running = false;
      this.quietFor = 0;
      for (const n of this.nodes.values()) {
        n.attack = 0;
        n.impulse = 0;
        n.gain = 0;
      }
    }
    etch(ctx, palette) {
      if (!this.running || !this.crowd) return;
      // Isolines of the actual signed displacement. Interpolated crossings keep a
      // quiet source visible in negative space without filling the whole specimen.
      const { q, width: w, height: h } = this.wave,
        sx = view.w / (w - 3),
        sy = view.h / (h - 3);
      const levels = [-0.94, -0.46, -0.18, -0.085, 0.085, 0.18, 0.46, 0.94, 1.65, -1.65];
      for (const level of levels) {
        if (Math.abs(level) > this.wave.peak * this.coupling) continue;
        const threshold = level / this.coupling;
        ctx.beginPath();
        for (let y = 1; y < h - 2; y++)
          for (let x = 1; x < w - 2; x++) {
            const k = y * w + x,
              a = q[k],
              b = q[k + 1],
              c = q[k + w + 1],
              d = q[k + w];
            const aa = a >= threshold,
              bb = b >= threshold,
              cc = c >= threshold,
              dd = d >= threshold;
            if (aa === bb && bb === cc && cc === dd) continue;
            const px = view.x + (x - 1) * sx,
              py = view.y + (y - 1) * sy;
            let paired = false;
            if (aa !== bb) {
              ctx.moveTo(px + (sx * (threshold - a)) / (b - a), py);
              paired = true;
            }
            if (bb !== cc) {
              const yy = py + (sy * (threshold - b)) / (c - b);
              if (paired) ctx.lineTo(px + sx, yy);
              else ctx.moveTo(px + sx, yy);
              paired = !paired;
            }
            if (cc !== dd) {
              const xx = px + (sx * (threshold - d)) / (c - d);
              if (paired) ctx.lineTo(xx, py + sy);
              else ctx.moveTo(xx, py + sy);
              paired = !paired;
            }
            if (dd !== aa) ctx.lineTo(px, py + (sy * (threshold - a)) / (d - a));
          }
        const color = level < -0.4 ? palette.accent : palette.white;
        ctx.strokeStyle =
          'rgba(' +
          color.join(',') +
          ',' +
          (Math.abs(level) > 0.4 ? 0.39 : Math.abs(level) > 0.1 ? 0.23 : 0.14) +
          ')';
        ctx.stroke();
      }
    }
    draw(ctx, palette, contours = true) {
      if (!this.enabled || !this.crowd) return;
      ctx.save();
      if (contours) this.etch(ctx, palette);
      for (const n of this.nodes.values()) {
        if (n.cue <= 0) continue;
        const x = view.x + n.x * view.w,
          y = view.y + n.y * view.h;
        const radius = 3 + n.cue * 2;
        ctx.strokeStyle = 'rgb(' + palette.white.join(',') + ')';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.globalAlpha = n.cue * 0.9;
        ctx.lineWidth = 0.85;
        ctx.setLineDash(n.tuning === 'low' ? [] : n.tuning === 'mid' ? [4, 2] : [1, 1.5]);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        const ax = Math.cos(n.angle),
          ay = Math.sin(n.angle);
        ctx.moveTo(x + ax * radius, y + ay * radius);
        ctx.lineTo(x + ax * (radius + 2.3), y + ay * (radius + 2.3));
        ctx.stroke();
        ctx.font = '6px monospace';
        ctx.textAlign = x > view.x + view.w - 22 ? 'right' : 'left';
        if (n.label > 0)
          ctx.fillText(n.id, x + (ctx.textAlign === 'right' ? -7 : 7), y + (y < view.y + 9 ? 8 : -3));
      }
      ctx.restore();
    }
  }
  const api = { Engine, view };
  if (typeof module === 'object') module.exports = api;
  else root.ResonanceEngine = api;
})(globalThis);
