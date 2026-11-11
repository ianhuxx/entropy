# v2 implementation and validation

## Entropy 2.3 revision — expanded visual library

The user's nine supplied images were treated as visual references. The new code translates electrical fractures, scan registers, afterimages, frosted relief and interference pigments into five original effects: Arc, Raster, Echo, Relief and Prism. Each supports both a procedural field and a photograph, bringing the material collection to nine. Three additional families constrain cycling: Discharge, Spectral and Geology. Existing materials and transitions remain available.

Two original source images, Fossil Mask and Prism Terrain, were generated with the built-in `image_gen` tool. Full-resolution PNGs and exact prompts are saved in `assets/sources/`. Compact 720×720 JPEG copies reduce the embedded library to 343,298 bytes. Reference image pixels and watermarks were not incorporated into the source library. The running instrument never calls an image-generation service.

Photographic RGB now survives image loading, pixel sorting, scars and recomposition. Original Image Color controls how much of it enters the chosen palette. Spectral Color Spread controls interference colors in Arc, Raster and Prism. Monochrome fades out both sources of chroma along with the palette. New source selections and uploads blend from the currently visible source, while Reset restores the latest selected original. The two new palettes are Prismatic and Phosphor.

Completed revision checks:

- All ten new material/observation-mode combinations rendered nonempty, distinct output and responded to isolated kick and snare events with EQ motion disabled. Their output changed with time. The GPU shaders compiled without errors in the tested Chrome environment.
- Artwork pixels stayed grayscale in monochrome, including with source color and spectral spread enabled. Frame-label LCD text antialiasing was excluded from that pixel check.
- All ten Canvas fallback combinations rendered nonempty output. The fallback is deliberately simpler than the GPU effects; it is not visually identical.
- All four new study presets reached the correct material, family, observation mode, image source and monochrome state through the normal controls.
- Rapid source selection retained the latest image, uploads cleared the library selection, Reset restored the selected source, and the interface fit a 390 px viewport.
- Transition unit checks passed for the expanded nine-material catalog, new families and pair-aware routes. Source/image processing and shader syntax checks passed.
- The real AudioWorklet fixture passed while transitioning from Arc to Raster: all eight expected isolated/quiet attacks were detected within the 160 ms acceptance window. Observed offsets were about 20–31 ms in this run, not a hardware-independent latency guarantee. The visual clock continued through the whole ten-second fixture.
- Photo passage-boundary output remained continuous after RGB preservation. Pause, mode-change queuing, Reset, single-material hold and transition compositor fallback checks passed again.
- All eight original material/mode combinations and automatic cycling passed their regression check, for eighteen verified combinations overall. All thirteen local images and four new study links in the field notes loaded, and that page fit the mobile viewport.
- Direct-from-disk Chrome passed raw AudioWorklet playback, local library thumbnails, both new source selections, the Prism shader and PNG export during a transition and after applying Prismatic. No server is required for the tested offline workflow.

`tests/browser-material-library.js` covers the new effects, source controls, presets and fallback. `tests/capture-material-library.js` produces actual renderer images and the contact sheet in `assets/new-material-studies.png`. `tests/pack-sources.js` creates compact copies without altering the full-resolution originals; `node tools/embed-assets.cjs` rebuilds the offline bundle. Performance and image character depend on source texture, browser graphics support and hardware.

## Entropy 2.2 revision — material continuity

The former 0.8-second frozen-source crossfade is replaced by a queued transition controller and two live material renderers. Geometry, palette, percussion and photo history remain shared. Default duration is 6 seconds, adjustable to 2–14 seconds. Quintic easing settles both ends; newer requests update one pending destination instead of interrupting the active movement. A short rest separates queued passages. Mode switches preserve the latest requested material.

Sediment, Mineral, Organic, Full Collection and custom subsets restrict automatic material cycling. A single-member set retains its material. The four transition methods are dissolve/condense, reshuffle/rebuild, corrode/regrow and unthread/weave. Pair-aware selection respects each family's preferred route. WebGL performs continuous displacement and density exchange; the Canvas fallback uses live transforms or spatial masks with simpler motion.

Other continuity fixes: cell radius interpolates with the form; photo recomposition blends from the currently visible pixels over 2.8 seconds; photographic rotation follows continuous passage progress instead of jumping with the integer epoch. Dust retains 6,700 marks but batches them into 32 pigment paths to reduce paint calls.

Checks completed for this revision:

- Node transition tests passed: duration, latest-selection queue, live handoff, reset, family definitions, pair routing and continuous easing/masks.
- Chrome sampled each GPU transition at 120 equal intervals with frozen inputs, equivalent to a two-second transition sampled at 60 Hz. Exact endpoints and values immediately beside them matched the source/target samples. Maximum adjacent mean change was approximately 1.10–1.43 on a 0–255 premultiplied-red scale, using a 90×90 probe. This checks visual continuity; it is not a measured 60 FPS claim.
- Both live source and destination visibly changed under an isolated kick during a transition. Queue handling, family restriction, abstract/image handoff and 390 px viewport checks passed with no application JavaScript errors.
- Pause freezes progress; Reset clears active/pending transitions; mode changes retain a queued material; a one-material custom set stays fixed across multiple passages. All passed.
- Photo output matched exactly across an isolated passage boundary after the rotation fix. Monochrome corrosion introduced no chroma. Forced Canvas fallback passed endpoint and nonempty-intermediate checks for all four methods.
- All eight material/observation-mode combinations rendered successfully; automatic family cycling passed.
- The generated PCM fixture played through the real AudioWorklet while a six-second material transition was active. All eight expected isolated/quiet drum events passed the 160 ms acceptance window, with no application errors. Node spectral and PCM detector suites also passed.
- Five-form evolution, form hold, photo accumulation, image upload, palette selection, pause, PNG export and mobile layout passed the browser regression check.
- Direct-from-disk Chrome verification passed with the raw PCM AudioWorklet active and PNG export during an abstract-to-photo transition. The isolated Playwright browser required its documented file-URL access option; the instrument itself needs no such setting when opened normally.
- Dense Strata-to-Dust CPU submission time in the local paused Chrome check measured about 22.1 ms median / 26.4 ms maximum over 16 frames after batching, compared with about 36.2 ms median before batching. This excludes animation updates and asynchronous GPU/compositor costs; it is not an end-to-end frame-rate guarantee. Hardware, photo rendering and complex passages affect performance.

Regenerate the visual study with `tests/capture-journey.js`. Transition checks are `tests/browser-transitions.js` and `tests/browser-transition-edges.js`, run through Playwright CLI against the optional local server. The validation scripts write temporary evidence under ignored `output/playwright/`.

## Entropy 2.1 revision

The active project was renamed Entropy, including the interface, documentation, audio-worklet names, export filenames and local folder. The original archive remains unchanged in the ignored local archive directory.

Four material renderers are available in both abstract and photographic modes: STRATA, DUST, CELLS and SHARDS. Material selection crossfades, and optional automatic cycling changes material at form boundaries. Browser checks passed all eight mode/style combinations, nonempty rendered output, automatic cycling and mobile width. Node detector tests and the real-browser raw-waveform audio test also passed after the rename. Previews in `assets/style-*.png` and `assets/photo-style-*.png` are actual renderer captures.

## Scope

The requested changes were stronger percussion/detail response and visual evolution while preserving the existing direction. The pasted historical conversation was treated as reference, not new instructions to produce firmware, manufacture PCBs or publish a website. The archive was extracted under Desktop/Entropy; v1 was left unchanged and v2 was built separately.

## Root causes addressed

The original animation clock advanced only inside the demo branch. Actual audio used averaged byte spectra, analyser smoothing of 0.42, one global onset cooldown of 185 ms, and a probabilistic gate that discarded some triggers. The envelope helper compared the target with a time constant instead of the current envelope. Field composition was mostly a fixed oblique sheet. Image mode sampled the original cached photo every frame.

The final v2 separates the paths. Slow EQ motion comes from spectral levels. Percussion comes from raw PCM in an AudioWorklet, independent of rendering: filtered low (35–170 Hz), body (170–950 Hz), snap (800–4500 Hz) and air (4500–14000 Hz) envelopes are compared with their slower baselines. About 12 ms of attack shape is collected before classifying an event. Kick/snare/detail cooldowns are 105/75/38 ms. Independent events are queued to the renderer, preserving fast attacks between frames. Absolute gates and spectral-dominance heuristics reject silence and reduce band leakage. The classifications are approximate, not stem separation.

Where AudioWorklet is unavailable, a visibly labeled fallback uses positive spectral changes with adaptive thresholds. It is less independent of rendering. `signal.js` supplies the EQ levels, fallback and silent demo; `transients.js` contains the shared waveform detector used by the worklet and tests.

Continuous EQ controls use 220 ms attack and 700 ms release, with a separate EQ Influence knob. Impact envelopes use 130/65/40 ms decay. Kick contracts for 25 ms then rebounds over about 105 ms; snare applies opposite lateral displacement above and below a fault. These are parameters, not measured end-to-end latency.

## Checks completed

- JavaScript syntax checks for the detector, renderer and server.
- Detector tests: digital silence; one onset per isolated band pulse; quiet attacks; steady energy without repeated onsets; 12 hats spaced 62.5 ms apart; demo ghost notes.
- Raw-PCM detector tests: isolated and quiet attacks detected within 65 ms; all 24 hats in the dense mixed section; snare attacks overlapping kicks; sustained 58 Hz bass without repeated impulses; gradual bass-to-noise EQ crossfade without post-start impulses. Fixture detections were typically about 15 ms after onset before rendering.
- Chrome audio-file test: generated 48 kHz PCM passed through an HTML audio element and real AnalyserNode. Expected isolated and quiet kick, snare and hat events were detected within a 160 ms acceptance window. Observed isolated offsets were typically tens of milliseconds in this local test, not a general latency guarantee.
- A mixed section with 24 hats spaced 125 ms apart was used to tune threshold recovery. The revised detector caught all 24 in a checked run. Snare tails can also produce detail events; counts are not a transcription.
- Real-audio animation time continued, including after playback ended.
- All five forms rendered; Next Form transitioned; Hold Form kept passage fixed while audio animation continued.
- Image loaded; a later passage incremented the working-image version; upload switched modes; Reset restored the cached source.
- Direct-from-disk Chrome test passed with the raw PCM AudioWorklet active, local file playback and PNG export. The worklet is embedded as a data module; a server is not required for this tested path.
- Palettes, visual pause, PNG export and a 390 px viewport passed browser checks. No application JavaScript errors occurred in the completed visual run.
- Palette interpolation, exact target colors, fixed-palette behavior, slow drift, true grayscale monochrome and adjustable chromatic grain passed browser checks. Separate kick and snare impulses produced clearly different rendered pixels even with EQ Influence at zero.

Development evidence is in `output/playwright`; selected renders are copied to `assets/v2-*.png`. Regenerate the PCM fixture with the Node test before browser-audio checks. The test URLs require the optional server.

## Remaining validation

A physical microphone, representative full music tracks, long unattended sessions and ESP32 hardware remain untested. The vocabulary has five evolving topologies with parameter variation, not unlimited semantic novelty. Photos change only in browser memory; the original disk file is untouched and Reset restores the cached original. Repeated changes can become strongly abstract.

The browser artwork remains 360×360. No claim is made that the full renderer fits an ESP32 memory, timing or display budget without adaptation. No electrical design, manufacturing verification, BOM repricing or firmware compilation was performed.
