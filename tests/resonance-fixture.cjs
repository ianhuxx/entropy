// A repeatable 128 BPM performance score. Shared by captures and math tests.
module.exports = function score(time, previous) {
  const beat = Math.floor(time * 128 / 60), part = Math.floor(beat / 4) % 5;
  const attack = beat !== Math.floor(previous * 128 / 60);
  const bands = [[0,0,0],[.9,0,0],[0,.8,0],[0,0,.85],[.85,.52,.7]][part];
  return {bass:bands[0],mid:bands[1],high:bands[2],loud:Math.max(...bands),
    events:{kick:attack*bands[0],snare:attack*bands[1],hat:attack*bands[2]}};
};
