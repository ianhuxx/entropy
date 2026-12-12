// The screen, not the surrounding case or browser controls, becomes the image.
// Uncompressed Windows BMP, BGR pixel order, bottom scanline first.
(function () {
  'use strict';
  const size = 240;
  function encode(rgba) {
    if (rgba.length !== size * size * 4) throw new RangeError('Expected a square 240 px RGBA frame');
    const stride = (size * 3 + 3) & ~3;
    const pixels = stride * size;
    const out = new Uint8Array(54 + pixels);
    const h = new DataView(out.buffer);
    h.setUint16(0, 0x4d42, true);
    h.setUint32(2, out.length, true);
    h.setUint32(10, 54, true);
    h.setUint32(14, 40, true);
    h.setInt32(18, size, true);
    h.setInt32(22, size, true);
    h.setUint16(26, 1, true);
    h.setUint16(28, 24, true);
    h.setUint32(34, pixels, true);
    for (let y = 0; y < size; y++) {
      let from = (size - 1 - y) * size * 4;
      let to = 54 + y * stride;
      for (let x = 0; x < size; x++, from += 4) {
        out[to++] = rgba[from + 2];
        out[to++] = rgba[from + 1];
        out[to++] = rgba[from];
      }
    }
    return out;
  }
  // Match firmware/entropy.py's full-size BMP loader. Preserve the original
  // pixels for export, since the device applies this dither at import time.
  function quantize(rgba) {
    if (rgba.length !== size * size * 4) throw new RangeError('Expected a square 240 px RGBA frame');
    const bias = [45, 19, 7, 32];
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i += 4) {
        const r = rgba[i], g = rgba[i+1], b = rgba[i+2];
        if (Math.max(r,g,b) - Math.min(r,g,b) < 20) {
          const index = Math.floor(((r+2*g+b)*39+510)/1020);
          rgba[i] = rgba[i+1] = rgba[i+2] = Math.floor((index*255+19)/39);
        } else {
          const d = bias[2*(y & 1)+(x & 1)];
          rgba[i] = Math.floor((r+d)/51)*51;
          rgba[i+1] = Math.floor((g+d)/51)*51;
          rgba[i+2] = Math.floor((b+d)/51)*51;
        }
      }
    }
  }

  // Use the device's 12 strips and phase table with the browser's envelopes.
  // A physical microphone and display will have different levels and timing.
  function stripOffset(phase, i, f) {
    const p = Math.floor(phase);
    const swell = f.bass*4 + Math.min(1,f.kick)*9;
    const slip = Math.min(1,f.snare)*17 + f.mid*4;
    const flicker = Math.min(1,f.hat)*9 + f.high*2;
    const sine = Math.trunc(127*Math.sin(((p+i*22)&255)*Math.PI/128));
    let x = sine*swell/127 + (i%4 < 2 ? slip : -slip);
    if ((i + Math.floor(p/7))%3 === 0) x += i%2 ? flicker : -flicker;
    return Math.trunc(x);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { encode, quantize, stripOffset };
    return;
  }

  const button = document.getElementById('exportPendant');
  const feedback = document.getElementById('pendantStatus');
  const toggle = document.getElementById('trySplice');
  const preview = document.getElementById('spliceScreen');
  const screen = preview.getContext('2d', {alpha:false});
  const surface = document.createElement('canvas');
  surface.width = surface.height = size;
  const ctx = surface.getContext('2d', {alpha:false,willReadFrequently:true});
  let lockedFrame = null;
  let phase = 0;
  function capture() {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(document.getElementById('art'), 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size);
  }
  function stop() {
    if (!lockedFrame) return;
    lockedFrame = null;
    preview.hidden = true;
    document.getElementById('studio').classList.remove('simulated');
    toggle.setAttribute('aria-pressed','false');
    toggle.textContent = 'Try Splice';
    toggle.title = 'Capture this frame and preview its response to browser audio';
    feedback.replaceChildren();
  }
  toggle.addEventListener('click', () => {
    if (lockedFrame) return stop();
    try {
      const snapshot = capture();
      lockedFrame = snapshot.data.slice();
      quantize(snapshot.data);
      ctx.putImageData(snapshot, 0, 0);
      screen.drawImage(surface, 0, 0);
      phase = 0;
      preview.hidden = false;
      document.getElementById('studio').classList.add('simulated');
      toggle.setAttribute('aria-pressed','true');
      toggle.textContent = 'Back to live';
      toggle.title = 'Return to the live artwork';
      feedback.replaceChildren();
    } catch {
      stop();
      feedback.textContent = 'Could not sample the frame. Choose a local image or switch to Field.';
    }
  });
  // A change to the artwork releases the captured frame. Source and sound
  // controls remain live so a single design can be tried with different music.
  for (const eventName of ['input','change','click']) {
    document.addEventListener(eventName, e => {
      if (!lockedFrame || !e.target.closest('#visual,#colorPanel,#motionPanel,#next,#reset')) return;
      if (eventName !== 'click' || e.target.closest('button')) stop();
    }, true);
  }
  window.SplicePreview = {
    stop,
    update(f, dt) {
      if (!lockedFrame) return;
      phase = (phase + dt * (13 + 19*f.bass + 65*Math.min(1,f.snare))) % 256;
      screen.fillStyle = '#000';
      screen.fillRect(0,0,size,size);
      for (let i=0; i<12; i++) {
        screen.drawImage(surface, 0,i*20,size,20,stripOffset(phase,i,f),i*20,size,20);
      }
    }
  };

  button.addEventListener('click', () => {
    let url;
    try {
      const bytes = encode(lockedFrame || capture().data);
      url = URL.createObjectURL(new Blob([bytes], { type: 'image/bmp' }));
      const link = document.createElement('a');
      link.download = 'entropy.bmp';
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      feedback.textContent = 'Copy entropy.bmp to the top level of CIRCUITPY, then eject and restart the pendant.';
    } catch (error) {
      feedback.textContent = 'Frame unavailable. Try a local image or switch to Field and save again.';
    } finally {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  });
})();
