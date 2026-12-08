# RESONANCE V1 validation

The tests ran on Apple M5, macOS 27.2.1, Node 24.22.3 and Google Chrome 158.0.8127.37. Browser tests used Playwright 1.62.1, separate browser contexts for controllers, and loopback networking. The audio test generated a 48 kHz mono PCM study and played it through the existing file input and AudioWorklet. Test automation used a null output device when the host audio sink stopped advancing. Speaker output and external line-in require an in-room check.

## Results by increment

| Step | Observed result |
|---|---|
| 0 · Baseline | Three original Node suites passed sequentially. The baseline image from the unmodified checkout matched the feature-off PNG byte for byte. Direct-file browser validation exercised audio, PNG export and image studies. |
| 1 · Music | At 128 BPM the beat and bar were 468.75 ms and 1.875 s. Phase stayed continuous on a BPM edit. The worklet and spectral fallback fed unique attack IDs. Actual stage file playback preserved its AudioContext and media source across bypass. |
| 2 · Local input | Matched-seed runs moved the driven maximum from left to right. Selecting a nonexcited band yielded zero field amplitude. In silence the located mark still responded. Keyboard, pointer and release paths were exercised. |
| 3 · Physics | A planar impulse reached the predicted front within two cells. Symmetry passed to 1e-4. Two-source superposition passed to 2e-4 and opposed sources cancelled at the midpoint. A 20-simulated-minute driven run peaked at 7.1463 grid displacement units with no new faults. Separate tests checked a nonfinite reset, overload cap and damped decay. |
| 4 · Room | Two phone-sized Chrome sessions independently held LOW and MID, saw stage-applied feedback and released. Eight simulated sessions passed ownership, sequence, rate, expiry, resume, malformed input and stage-loss tests. Killing the gateway removed remote marks while the stage continued rendering. |
| 5 · VJ and artist | Fullscreen, a projector window, freeze, safe clear, bypass and the patch bay passed a browser rehearsal. MIDI bytes and Test CC drove a real image displacement. A replacement source graph moved measured pixels and a post-frame callback drew into the output. An intentionally failing patch was contained. |
| 6 · Integration | The six-bar score exercised low drive, drag, high tuning, duet, release, movement in silence and bypass. Reloading and replaying reproduced the duet PNG exactly. Nine repository-authored legacy browser checks passed. The static build and public Pages demo both played the loop, accepted two sources and bypassed successfully. |

For the final file-input check, the mean LOW/MID/HIGH levels in the isolated low, mid and high passages were respectively **0.68 / 0.02 / 0.00**, **0.11 / 0.64 / 0.00**, and **0.01 / 0.10 / 0.59**. The trailing silent interval produced zero new drive. The audible study can also be generated with `node tools/render-resonance-loop.cjs` and loaded into a DAW.

## Sustained measurement

The 30-minute wall-clock test used the integrated Step 6 build, local revision `dabab822c4cc724fcaa345d1f61bab78657a3f22`, before final band and UI refinements. One headless stage filled a 1920×1080 viewport. Eight independent WebSocket clients moved, changed tuning and released at 80 ms intervals. The real renderer made repeated STRATA/DUST transitions. Other browser checks also ran on this laptop during part of the measurement. [Raw measurements](resonance/soak-30min.json)

| Measure | Median | p95 | Worst |
|---|---:|---:|---:|
| Render-to-render interval | 16.70 ms | 18.20 ms | 95.90 ms |
| Stage frame processing | 8.40 ms | 10.20 ms | 80.90 ms |
| Client send to stage-applied reply | 36.44 ms | 62.24 ms | 71.06 ms |
| Gateway ping round trip | 0.17 ms | 0.25 ms | 1.31 ms |

The run produced **107,999 frames, 59.88 median FPS, two discarded substeps, zero solver faults and zero browser exceptions**. The round-trip samples used a single client-side clock. They include the gateway and stage application. Wi-Fi radio delay, projector scan-out and physical gesture-to-photon time require separate measurements.

The final playable build at local revision `7c9f1de` passed a separate eight-second, eight-client smoke test after the tuning and presentation changes. It rendered 480 frames at 59.88 median FPS, with an 18.0 ms p95 frame interval and a 69.91 ms p95 input-to-applied reply. It discarded zero steps and reported zero faults. A clean checkout installed from the lockfile, type-checked and built the static demo. [Final smoke measurements](resonance/soak-final-smoke.json)

## Reproduce

Install Node 22+ and Google Chrome, run `npm ci`, then run these from the checkout root.

```sh
npm test
npm run typecheck
node tests/resonance-wave.test.cjs --soak
node tests/resonance-qa.cjs legacy
node tests/resonance-qa.cjs phones
node tests/resonance-qa.cjs audiofile
node tests/resonance-qa.cjs rehearsal
node tests/resonance-browser.cjs baseline
node tests/resonance-browser.cjs causality
node tests/resonance-browser.cjs score
node tests/resonance-browser.cjs bypass
node tests/resonance-browser.cjs artist
npm run build:demo
node tests/resonance-qa.cjs demo
node tests/resonance-qa.cjs hosted
node tests/resonance-qa.cjs soak
```

The legacy browser runner starts the original local server on port 8765. Run `npm test` first to create the legacy percussion fixture. The other network tests select ephemeral loopback ports. Browser rasterization and PNG encoders may differ across Chrome and OS versions. The deterministic repeat test compares two runs inside the same browser. Set `CHROME_CHANNEL` for the deterministic capture runner if necessary.

## Visual evidence

[Original square](resonance/baseline.png) · [One held source](resonance/single.png) · [LOW](resonance/score-low.png) · [HIGH after movement](resonance/score-high.png) · [Two-source overlap](resonance/score-duet.png) · [Moving locator in silence](resonance/score-silent.png) · [Bypass](resonance/bypass.png)

[Short wake](resonance/duet.png) · [Dry comparison](resonance/duet-dry.png) · [Controller](resonance/controller.png) · [Operator](resonance/operator.png) · [Fullscreen](resonance/fullscreen.png)

## Outstanding physical checks

iOS Safari and Android Chrome on the same private Wi-Fi, sleep/wake and OS permission prompts, a physical MIDI controller, a mixer or line-in interface, external monitor/projector timing, and sustained performance on the venue machine remain untested. The eight-client workload ran on one laptop. The 5–10-person agency pilot has no participant data or ratings. Use the score to ask a participant to locate their mark, repeat a band-specific effect, form a duet and release; record attribution and timing only with consent.
