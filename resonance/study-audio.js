// Original six-bar calibration study, generated locally on demand.
(function (root) {
  const score = typeof module === 'object' ? require('./score.js') : root.ResonanceScore;
  function render() {
    const { beatSeconds, duration } = score,
      rate = 48000,
      length = Math.ceil(duration * rate),
      tau = 2 * Math.PI;
    const bytes = new Uint8Array(44 + length * 2),
      view = new DataView(bytes.buffer);
    const tag = (s, at) => {
      for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i);
    };
    tag('RIFF', 0);
    view.setUint32(4, bytes.length - 8, true);
    tag('WAVEfmt ', 8);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    tag('data', 36);
    view.setUint32(40, length * 2, true);
    for (let i = 0; i < length; i++) {
      const t = i / rate,
        beat = t / beatSeconds,
        bar = Math.floor(beat / 4),
        n = Math.floor(beat),
        p = (beat % 1) * beatSeconds;
      const envelope = (age, release) => -Math.expm1(-age / 0.006) * Math.exp(-age / release);
      const edge = Math.min(
        1,
        ((beat % 4) * beatSeconds) / 0.015,
        ((4 - (beat % 4)) * beatSeconds) / 0.025,
      );
      const low =
        0.43 * envelope(p, 0.22) * Math.sin(tau * [70.3125, 93.75, 70.3125, 117.1875][n % 4] * p);
      const mid =
        0.27 *
        envelope(p, 0.18) *
        (Math.sin(tau * [562.5, 703.125, 843.75, 703.125][n % 4] * p) +
          0.27 * Math.sin(tau * 1406.25 * p));
      const hatAge = (((beat * 2) % 1) * beatSeconds) / 2;
      const high =
        0.24 *
        envelope(hatAge, 0.065) *
        (Math.sin(tau * 5625 * hatAge) + 0.35 * Math.sin(tau * 8390.625 * hatAge));
      const sample =
        bar === 1 ? low : bar === 2 ? mid : bar === 3 ? high : bar === 4 ? (low + mid + high) * 0.8 : 0;
      view.setInt16(44 + 2 * i, Math.round(32767 * edge * sample), true);
    }
    return bytes;
  }
  if (typeof module === 'object') module.exports = render;
  else root.renderResonanceStudy = render;
})(globalThis);
