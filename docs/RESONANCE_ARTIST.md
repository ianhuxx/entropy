# Performing and replacing the visual

Open the demo, choose **Play study loop**, and hold the projection monitor. LOW makes a broad fold. HIGH makes a tighter disturbance during the treble passage. **Local sources & focus** lets you select L2, move it, and latch it while playing L1. The six-bar scored rehearsal in that drawer plays the same gesture sequence each time. [Play the instrument](https://ianhuxx.github.io/entropy/) · [Watch the silent rehearsal](https://ianhuxx.github.io/entropy/?resonance&replay)

## Map a control by ear and eye

Open **Artist patch / MIDI**. Choose **MIDI CC**, **Frame shear**, and CC 1. Move **Test CC** while the music plays. The horizontal displacement comes from that slider. Then choose **Low band** as the source. The same displacement now follows the bass. **Depth** sets the maximum strength. The patch bay provides one live assignment. Code patches can use as many control values as they need.

Choose **Connect MIDI** on the stage to use a physical or virtual MIDI input. Set the CC number sent by the controller, or choose note gate or velocity. Inputs listen on all channels. CC values range from zero to one. Note and velocity describe the most recent note. The gateway never sends MIDI or audio to phones. Use localhost or the HTTPS demo in a Web MIDI browser. The test slider also works offline. [Web MIDI permission and availability](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/requestMIDIAccess)

## Give a graph its own image

Edit `resonance/artist-patch.ts`, run `npm run build:patch`, and reload the stage. The generated classic script is committed, so the shipped instrument opens from disk. TypeScript 7.0.2 checks callback names, units and available control fields. `npm run typecheck` checks your edits without emitting code. [Editable patch](../resonance/artist-patch.ts) · [Type definitions](../resonance/artist-api.d.ts)

Three callbacks act on the same frame.

| Callback | Surface | What to edit |
|---|---|---|
| `source(ctx, controls, entropy)` | A 320×180 canvas prefilled with the stage crop | Paint your image, video frame or generated geometry here. The third argument is the original 360×360 canvas. |
| `displace(x, y, controls, out)` | A normalized sampling grid | Write signed `out.dx` and `out.dy`. A value of 0.05 moves pixels by 5% of the stage height. The renderer interpolates the offsets and samples the source image. |
| `draw(ctx, controls, entropy)` | The 960×540 presentation canvas | Draw directly onto the warped frame. The projector presents this same canvas. |

This complete patch replaces the specimen with a drawn grid. The shared wave and CC 1 bend it. The live identity cues stay available for the audience.

```ts
/// <reference path="./artist-api.d.ts" />
window.resonancePatch = {
  always: true,
  contours: false,
  source(ctx) {
    const { width, height } = ctx.canvas;
    ctx.fillStyle = '#181a18';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#c6beab';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let y = 3; y < height; y += 6) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  },
  displace(x, y, controls, out) {
    out.dx = 0;
    out.dy = 0.055 * Math.tanh(controls.field(x, y))
           + 0.026 * controls.midi.cc[1] * Math.sin(x * 12);
  }
} satisfies ResonancePatch;
```

Use a local or CORS-enabled image when sampling pixels. Load assets outside the per-frame callback. A callback exception suspends the patch and appears in operator status. Reload after correcting it. **Bypass crowd** returns to the original material immediately.

## Control values

| Value | Meaning |
|---|---|
| `audio.bass / mid / high / loud` | Read-only normalized analysis. The three bands describe frequency regions. |
| `hits` | This frame’s unique attack records with ID, kind, strength and stage timestamp. |
| `clock.beat / phase / bpm` | Manual continuous beat count, fractional beat, and tempo. Reset sets beat zero. |
| `nodes` | Anonymous mark ID, normalized XY, selected tuning, physical hold, and applied musical gain. |
| `field(x,y)` | Signed shared displacement, sampled bilinearly. Positive and negative values can cancel. |
| `wake(x,y)` | Bounded, decaying nonnegative residue. |
| `midi.cc[0…127] / note / velocity / gate` | Current MIDI controls. Note number is normalized by 127. |
| `macros / routes` | Smoothed performance settings and mapped fold, shear or grain depth. |

An existing browser renderer on the stage page can read `window.ResonanceArtist.current` after each update. XY starts at the top left. Treat snapshots as read-only and sample the live field during the current render. Real-time inputs remain local to the stage. The small versioned messages between controllers and the gateway use JSON, the IETF data-interchange standard. [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259)
