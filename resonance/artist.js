if (window.resonance) {
  const live = window.resonance,
    e = live.engine;
  const midi = { cc: Array(128).fill(0), note: 0, velocity: 0, gate: 0 };
  function midiInput(bytes) {
    const [status, key, value] = bytes;
    if (
      ![status, key, value].every(Number.isInteger) ||
      key < 0 ||
      key > 127 ||
      value < 0 ||
      value > 127
    )
      return;
    switch (status & 240) {
      case 176:
        midi.cc[key] = value / 127;
        live.lastCC = key;
        break;
      case 144:
        if (value) {
          midi.note = key / 127;
          midi.velocity = value / 127;
          midi.gate = 1;
          break;
        }
      // Note-on with zero velocity is a release.
      case 128:
        if (Math.round(midi.note * 127) === key) {
          midi.gate = 0;
          midi.velocity = 0;
        }
        break;
    }
  }
  live.midiInput = midiInput;
  live.resetMidi = () => {
    midi.cc.fill(0);
    midi.gate = midi.velocity = 0;
  };
  live.mapping = { source: 'cc', cc: 1, target: 'shear', depth: 0.65 };
  live.lastCC = 1;
  let current = null;
  window.ResonanceArtist = Object.freeze({
    get current() {
      return current;
    },
  });
  const warp = document.createElement('canvas'),
    w = (warp.width = 320),
    h = (warp.height = 180);
  const raster = warp.getContext('2d', { willReadFrequently: true }),
    output = raster.createImageData(w, h);
  // Interpolate the artist's graph over a regular lattice. Sampling cost is independent of output DPI.
  const stride = 4,
    cols = w / stride + 1,
    rows = h / stride + 1;
  const dx = new Float32Array(cols * rows),
    dy = new Float32Array(cols * rows),
    offset = { dx: 0, dy: 0 };
  const field = (x, y) => e.wave.sample(x, y),
    wake = (x, y) => e.wave.sample(x, y, e.wave.wake);
  let previous = 0;
  live.prepareControls = (dt, f) => {
    const nodes = Array.from(e.nodes.values(), (n) => ({
      id: n.id,
      x: n.x,
      y: n.y,
      tuning: n.tuning,
      active: n.active,
      gain: n.gain,
    }));
    const map = live.mapping,
      source = map.source;
    const node = nodes.find((n) => n.active && (!e.focus || e.focus === n.id));
    const value =
      source === 'cc'
        ? midi.cc[map.cc]
        : source === 'velocity'
          ? midi.velocity
          : source === 'gate'
            ? midi.gate
            : source === 'x'
              ? node?.x || 0
              : source === 'y'
                ? node?.y || 0
                : source === 'response'
                  ? node?.gain || 0
                  : source === 'phase'
                    ? f.clock.phase
                    : f[source] || 0;
    previous += (value * map.depth - previous) * -Math.expm1(-dt / 0.09);
    const routes = { fold: 0, shear: 0, grain: 0 };
    routes[map.target] = previous;
    current = {
      tMs: f.tMs,
      audio: { bass: f.bass, mid: f.mid, high: f.high, loud: f.loud },
      hits: f.hits,
      clock: f.clock,
      nodes,
      midi: { ...midi, cc: midi.cc.slice() },
      routes,
      macros: { travel: e.coupling, crowd: e.crowd, music: e.music, memory: e.memory },
      field,
      wake,
    };
  };
  function deform(patch) {
    const pixels = raster.getImageData(0, 0, w, h).data,
      dest = output.data;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        offset.dx = offset.dy = 0;
        patch.displace(i / (cols - 1), j / (rows - 1), current, offset);
        const k = j * cols + i;
        dx[k] = Number.isFinite(offset.dx) ? Math.max(-0.09, Math.min(0.09, offset.dx)) * h : 0;
        dy[k] = Number.isFinite(offset.dy) ? Math.max(-0.09, Math.min(0.09, offset.dy)) * h : 0;
      }
    for (let y = 0; y < h; y++) {
      const row = (y >> 2) * cols,
        ty = (y % stride) / stride;
      for (let x = 0; x < w; x++) {
        const k = row + (x >> 2),
          tx = (x % stride) / stride,
          a = (1 - tx) * (1 - ty),
          b = tx * (1 - ty),
          c = (1 - tx) * ty,
          d = tx * ty;
        const sx = clamp(
          x - (dx[k] * a + dx[k + 1] * b + dx[k + cols] * c + dx[k + cols + 1] * d),
          0,
          w - 1,
        );
        const sy = clamp(
          y - (dy[k] * a + dy[k + 1] * b + dy[k + cols] * c + dy[k + cols + 1] * d),
          0,
          h - 1,
        );
        const ix = Math.floor(sx),
          iy = Math.floor(sy),
          fx = sx - ix,
          fy = sy - iy;
        const p0 = (iy * w + ix) * 4,
          p1 = ix + 1 < w ? p0 + 4 : p0,
          p2 = iy + 1 < h ? p0 + w * 4 : p0,
          p3 = p2 + p1 - p0;
        const out = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++)
          dest[out + ch] =
            (pixels[p0 + ch] * (1 - fx) + pixels[p1 + ch] * fx) * (1 - fy) +
            (pixels[p2 + ch] * (1 - fx) + pixels[p3 + ch] * fx) * fy;
        dest[out + 3] = 255;
      }
    }
    raster.putImageData(output, 0, 0);
  }
  live.renderPatch = (ctx, view) => {
    const patch = window.resonancePatch;
    if (!e.enabled || !e.crowd || !patch || !current || live.patchError) return;
    try {
      const warpActive =
        patch.displace && (e.running || previous > 0.001 || patch.always || patch !== live.stockPatch);
      if (patch.source || warpActive) {
        raster.drawImage(cvs, view.x, view.y, view.w, view.h, 0, 0, w, h);
        if (patch.source) {
          raster.save();
          try {
            patch.source(raster, current, cvs);
          } finally {
            raster.restore();
          }
        }
        if (warpActive) deform(patch);
        ctx.drawImage(warp, 0, 0, ctx.canvas.width, ctx.canvas.height);
      }
      ctx.save();
      try {
        patch.draw?.(ctx, current, cvs);
      } finally {
        ctx.restore();
      }
    } catch (err) {
      live.patchError = String(err);
      $('liveStatus').textContent = 'Artist patch paused · ' + live.patchError;
    }
  };
  live.stockPatch = window.resonancePatch;
}
