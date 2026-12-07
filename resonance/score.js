// Six bars at 128 BPM. Time is expressed in beats, independent of presentation rate.
(function (root) {
  const bpm = 128,
    beatSeconds = 60 / bpm,
    duration = 24 * beatSeconds;
  function features(time, previous) {
    const beat = time / beatSeconds,
      section = Math.floor(beat / 4) % 6;
    const bands = [
      [0, 0, 0],
      [0.91, 0.07, 0.02],
      [0.08, 0.86, 0.05],
      [0.03, 0.07, 0.88],
      [0.85, 0.54, 0.78],
      [0, 0, 0],
    ][section];
    const env = Math.exp(-(beat % 1) * 2.3),
      attack = Math.floor(beat) !== Math.floor(previous / beatSeconds);
    return {
      bass: bands[0] * (0.52 + 0.48 * env),
      mid: bands[1] * (0.7 + 0.3 * env),
      high: bands[2] * (0.4 + 0.6 * env),
      loud: Math.max(...bands),
      events: { kick: attack * bands[0], snare: attack * bands[1], hat: attack * bands[2] },
    };
  }
  function gesture(time) {
    const beat = time / beatSeconds,
      phase = beat % 24;
    const a = {
      x: phase < 8 ? 0.31 : 0.31 + 0.34 * Math.min(1, (phase - 8) / 4),
      y: 0.53,
      tuning: phase >= 12 ? 'high' : 'low',
      active: phase >= 3 && phase < 23,
    };
    if (phase >= 20) a.y = 0.53 - (0.22 * (phase - 20)) / 4;
    const b = { x: 0.49, y: 0.47, tuning: 'low', active: phase >= 16 && phase < 19.5 };
    return { a, b };
  }
  const score = { bpm, beatSeconds, duration, features, gesture };
  if (typeof module === 'object') module.exports = score;
  else root.ResonanceScore = score;
})(globalThis);
