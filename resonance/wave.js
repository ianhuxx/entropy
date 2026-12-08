(function (root) {
  class WaveField {
    constructor({
      width = 128,
      height = 72,
      speed = 30,
      hz = 120,
      decay = 3,
      sponge = 7,
      limit = 420,
    } = {}) {
      if (
        ![width, height].every((n) => Number.isInteger(n) && n >= 5) ||
        ![speed, hz].every((n) => Number.isFinite(n) && n > 0) ||
        2 * (speed / hz) ** 2 > 0.96
      )
        throw new RangeError('Invalid grid or unsafe Courant number');
      this.width = width;
      this.height = height;
      this.dt = 1 / hz;
      this.lambda2 = (speed / hz) ** 2;
      this.limit = limit;
      this.sponge = sponge;
      this.faults = 0;
      this.dropped = 0;
      for (const key of ['q', 'past', 'next', 'force', 'inverse', 'history', 'wake'])
        this[key] = new Float32Array(width * height);
      this.setDecay(decay);
      this.clear();
    }
    setDecay(value) {
      if (!Number.isFinite(value) || value < 0 || value > 12) throw new RangeError('Invalid damping');
      if (value === this.decay) return;
      this.decay = value;
      for (let y = 0; y < this.height; y++)
        for (let x = 0; x < this.width; x++) {
          const edge = Math.min(x, y, this.width - 1 - x, this.height - 1 - y);
          const ramp = this.sponge ? Math.max(0, 1 - edge / this.sponge) ** 2 : 0;
          const a = ((value + 18 * ramp) * this.dt) / 2,
            k = y * this.width + x;
          this.inverse[k] = 1 / (1 + a);
          this.history[k] = (1 - a) / (1 + a);
        }
    }
    clear() {
      for (const key of ['q', 'past', 'next', 'force', 'wake']) this[key].fill(0);
      this.remainder = 0;
      this.peak = 0;
    }
    kernel(x, y, sigma) {
      const cx = 1 + x * (this.width - 3),
        cy = 1 + y * (this.height - 3);
      const indices = [],
        weights = [],
        r = Math.ceil(3 * sigma);
      for (
        let j = Math.max(1, Math.floor(cy) - r);
        j <= Math.min(this.height - 2, Math.ceil(cy) + r);
        j++
      )
        for (
          let i = Math.max(1, Math.floor(cx) - r);
          i <= Math.min(this.width - 2, Math.ceil(cx) + r);
          i++
        ) {
          indices.push(j * this.width + i);
          weights.push(Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (2 * sigma * sigma)));
        }
      return { indices: Int32Array.from(indices), weights: Float32Array.from(weights) };
    }
    inject(kernel, amount) {
      const { indices, weights } = kernel;
      for (let i = 0; i < indices.length; i++) this.force[indices[i]] += amount * weights[i];
    }
    tick() {
      const { width: w, q, past, next, force, inverse, history, dt, lambda2, limit } = this;
      let peak = 0;
      for (let y = 1; y < this.height - 1; y++)
        for (let i = y * w + 1, end = (y + 1) * w - 1; i < end; i++) {
          const lap = q[i - 1] + q[i + 1] + q[i - w] + q[i + w] - 4 * q[i];
          const f = Math.max(-limit, Math.min(limit, force[i]));
          const v = (2 * q[i] + lambda2 * lap + dt * dt * f) * inverse[i] - past[i] * history[i];
          next[i] = v;
          peak = Math.max(peak, Math.abs(v));
        }
      if (!Number.isFinite(peak)) {
        this.faults++;
        this.clear();
        return;
      }
      this.peak = peak;
      this.past = q;
      this.q = next;
      this.next = past;
      force.fill(0);
    }
    advance(elapsed, inject) {
      this.remainder += elapsed;
      const due = Math.floor((this.remainder + 1e-10) / this.dt),
        count = Math.min(8, due);
      this.remainder = Math.max(0, this.remainder - due * this.dt);
      this.dropped += due - count;
      for (let i = 0; i < count; i++) {
        inject((count - 1 - i) * this.dt);
        this.tick();
      }
    }
    remember(dt, seconds) {
      const fade = seconds > 0 ? Math.exp(-dt / seconds) : 0;
      let peak = 0;
      for (let i = 0; i < this.q.length; i++) {
        this.wake[i] =
          seconds > 0 ? Math.max(this.wake[i] * fade, Math.min(1, Math.abs(this.q[i]) * 0.22)) : 0;
        peak = Math.max(peak, this.wake[i]);
      }
      return peak;
    }
    sample(x, y, buffer = this.q) {
      if (x < 0 || y < 0 || x > 1 || y > 1) return 0;
      const gx = 1 + x * (this.width - 3),
        gy = 1 + y * (this.height - 3);
      const ix = Math.floor(gx),
        iy = Math.floor(gy),
        k = iy * this.width + ix,
        tx = gx - ix,
        ty = gy - iy;
      return (
        (buffer[k] * (1 - tx) + buffer[k + 1] * tx) * (1 - ty) +
        (buffer[k + this.width] * (1 - tx) + buffer[k + this.width + 1] * tx) * ty
      );
    }
  }
  if (typeof module === 'object') module.exports = WaveField;
  else root.ResonanceWave = WaveField;
})(globalThis);
