# ENTROPY / Living Matter v2.3

An audio-reactive visual instrument with charcoal, bone-white and oxide material palettes. Updated 11 November 2026.

## RESONANCE V1

RESONANCE turns read-only music analysis, audience gestures and MIDI into controls for a shared visual instrument. STRATA is the included artist patch. Press **Play study loop**, hold the projection monitor, and switch LOW/MID/HIGH under **Local sources & focus**. Latch L2 to play a duet alone. [Play the GitHub demo](https://ianhuxx.github.io/entropy/) · [Watch the deterministic rehearsal](https://ianhuxx.github.io/entropy/?resonance&replay)

### Run a phone room

Use Node 22 or newer. From the feature-branch checkout, install dependencies once with `npm ci`. Launch the room on a trusted private network with one command.

```sh
npm run live
```

Open the **Private stage** URL printed in the terminal on the VJ laptop. It includes the stage credential in the fragment. Put the laptop and phones on the same Wi-Fi. The phones scan the operator QR or open the **Audience** URL and press **Join instrument**. Each receives a two-character mark. Touch and drag, hold through a musical passage, and release to hear the music continue while the material settles. The phones control only the projection.

**Fullscreen** presents a clean 16:9 stage. **Projector window** opens a second view of the same frames; move it to the projector and double-click to fill the display. Keep the operator tab visible. **B** or **Bypass crowd** immediately switches to the music-only image. The **Artist patch / MIDI** drawer maps a band, mark, beat phase or MIDI input to image deformation. Existing audio and material controls follow the performance panel. [Artist guide and editable patch](docs/RESONANCE_ARTIST.md)

### Solo, offline and troubleshooting

- Double-click `index.html` for the original ENTROPY. Choose **RESONANCE LIVE** in its Output section to run a local instrument from disk. The public demo also works as a local two-source instrument.
- Use `npm start` for a loopback-only room and independent controller tabs. With packages installed, `node resonance-server.cjs --lan` runs the private network show directly. The original `node serve.cjs` continues to serve the legacy lab on port 8765.
- The room defaults to port 8766 and a 16-person cap. Set `RESONANCE_PORT` or `RESONANCE_CAP` (2–16) before launch. If a QR chooses a VPN adapter, use the laptop’s Wi-Fi IPv4 address, the printed port, and `/join`, then enter the printed code. Guest Wi-Fi isolation and a blocked incoming port can prevent phones joining.
- Mic/line-in and MIDI permission prompts follow an explicit operator action. The file input reads locally. Touch controllers need no microphone, camera, sensor or account. If the gateway stops, the stage keeps running locally. Restarting the gateway creates a new room and stage URL.
- GitHub Pages runs the browser demo. Live phone sessions use the LAN gateway. All audience state is in RAM; stop the server with Ctrl+C to end the room.

Run `npm test` for the Node suites. The test report includes the 30-minute measurement, captures, browser commands and physical-device checks still open. [Validation and captures](docs/RESONANCE_TEST_REPORT.md) · [Design decisions](docs/RESONANCE_DECISIONS.md)

![Entropy new material studies](assets/new-material-studies.png)

## Open

Double-click `index.html`. The silent 126 BPM demo starts immediately. Load a local audio file to drive the artwork with music, or upload a photo for IMAGE / DECAY. Processing stays in your browser.

The bundled image is embedded in `assets/study.js`, so image processing and PNG export also work directly from disk. No packages, build, account or internet connection are required for the instrument.

For microphone access, use localhost if your browser refuses permission on a file URL:

```powershell
node serve.cjs
```

Open `http://127.0.0.1:8765`. Stop with Ctrl+C. The server listens only on this computer's loopback interface. Select another port with the `ENTROPY_PORT` environment variable.

## Changes

- Five new materials from the supplied visual references: electrical **Arc**, scan-line **Raster**, eroded **Echo**, etched **Relief** and iridescent **Prism**. Every material works with procedural forms and photographs, responds to percussion and participates in smooth material transitions.
- Original **Fossil Mask** and **Prism Terrain** source artworks join the botanical study. Switch sources in the local library or upload your own; source changes dissolve instead of resetting the scene. Full-resolution originals and generation prompts are in `assets/sources/`.
- Four new starting studies set a coherent material family, image source and palette: **Discharge**, **Afterimage**, **Negative** and **Prismatic**. The original direction remains available. Presets never change the audio input.
- **Prismatic** and **Phosphor** palettes, **Spectral color spread**, and **Original image color** controls. Photographic RGB is retained through sorting and recomposition; monochrome overrides both the original pigments and spectral effects.
- Two independent audio paths: slow FFT/EQ levels shape the material; a raw-waveform AudioWorklet detects attacks on the audio thread. Sustained bass and gradual EQ changes do not use the impact envelope. A labeled spectral fallback supports browsers without AudioWorklet.
- Kick contracts then rebounds; snare sharply shears opposing parts of the material; hats emit short edge fragments. Attack events are queued between animation frames, not randomly discarded.
- The animation clock now advances during local-file and microphone playback, fixing the v1 demo-only clock.
- Five connected forms evolve: STRATA → APERTURE → RIFT → BRAID → ARCHIPELAGO. Later cycles vary fold proportions and orientation. The reaction-diffusion substrate receives audio deposits and affects geometry.
- Photo mode maintains a working image. Actual thresholded segment sorting, persistent scars and recomposed plates carry changed pixels forward.
- Separate percussion impact, fine-detail and evolution controls; form hold, next-form transition, pause and per-band event counters.
- Fixed palette, slow automatic palette drift or true monochrome; adjustable 1–16 second color transitions and chromatic grain. Clicking a palette blends toward it instead of snapping.

## Material styles

- **STRATA** — the original layered linework.
- **DUST** — stippled particle volumes; photos become a variable-density print.
- **CELLS** — porous ink islands and organic cavities; photos become cellular impressions.
- **SHARDS** — solid facets and broken mineral mosaics.
- **ARC** — fractured plates, charged cores and branching sparks.
- **RASTER** — luminous registers, scan lines and spectral displacement.
- **ECHO** — eroded masses, double exposures and falling pigment.
- **RELIEF** — frosted mineral negatives, terraces and grain.
- **PRISM** — shaded folds, interference pigments and metallic highlights.

Choose a **Material family** in either observation mode:

| Family | Materials | Character |
| --- | --- | --- |
| Sediment | Strata + Dust | Layers dissolve into particles and condense again |
| Mineral (default) | Strata + Shards + Dust | Folds fracture into plates, rearrange and settle |
| Organic | Cells + Dust | Porous masses corrode, disperse and regrow |
| Discharge | Arc + Raster + Shards | Electrical fractures become signal traces and plates |
| Spectral | Echo + Raster + Prism | Afterimages resolve into traces and interference folds |
| Geology | Relief + Prism + Dust | Etched terrain becomes reflective matter and sediment |
| Full collection | All nine | A transition selected for each pair |
| Custom | Any checked subset | Keep one identity, or build your own sequence |

**Evolve within this family** cycles only the selected materials at form boundaries. Turn it off to make changes manually. A single checked material keeps that identity while its form and musical response continue to evolve. **Move toward** selects a destination; **Next Material** advances through the set.

## Material journeys

Both materials are rendered live throughout a transition, sharing geometry, palette, photo history and percussion. The default passage lasts **6 seconds**, adjustable from **2–14 seconds**, with gentle acceleration and deceleration. New selections queue the latest destination instead of cutting off the current transition. Switching between abstract and image modes uses the same system.

- **Dissolve → Condense:** matter loosens, drifts and gradually gathers into the next surface.
- **Reshuffle → Rebuild:** small regions slide apart and reorganize into a new material.
- **Corrode → Regrow:** an irregular erosion front opens one surface and reveals another.
- **Unthread → Weave:** a rolling, ribbon-like handoff reforms the surface.

**Composed** chooses a route suited to the family or material pair. Start with Mineral / Composed / 6 s, or Organic / Corrode → Regrow / 8 s. Transition settings apply to the next requested passage. Pause Visual freezes a journey; Reset settles on the latest chosen destination. Cell proportions and photo recompositions also blend across form boundaries.

![Reshuffle and rebuild, five stages from the actual renderer](assets/transition-study.png)

## Controls

Start with Impact **80**, Detail **70**, Transient sensitivity **65**, EQ Influence **40**, Evolution **55**. Impact controls the physical strike; sensitivity changes attack detection; EQ Influence controls slower motion independently. The silent KICK / SNARE / TICK buttons let you audition the three visual responses. Hold Form freezes composition while audio still moves it. Pause Visual freezes the display; playback continues. Next Form blends toward the next specimen in about 2–3 seconds. Reset restores the source photo and first form without rewinding playback or changing color preferences.

Palette behavior starts at **Keep selected palette**. **Slow palette drift** cycles through all five color worlds, resting between transitions. **Monochrome** removes chroma while retaining material contrast. Palette Transition sets the blend duration; Chromatic Grain introduces restrained accent variation inside the existing palette. Spectral Color Spread introduces interference colors in Arc, Raster and Prism; zero retains the selected palette. Original Image Color blends the source pigments into image mode. Both respect monochrome.

Use **Start from a study → Prismatic** to try the colored terrain, **Afterimage** for the mask, **Negative** for etched terrain, or **Discharge** for an abstract electrical field. Presets set starting values; subsequent adjustments switch the label to Custom. Source thumbnails change only the image and observation mode. Reset restores the currently selected original image.

A default demo passage takes roughly 40 seconds; morphing starts earlier within it. Music energy changes this duration. This is not an exact beat/bar tracker or AI image generator: it uses a five-form procedural vocabulary with changing parameters.

## Research

Open `research.html` or Artist Field Notes for primary sources, reference photographs, design interpretations and actual v2 renders. References include Ryoji Ikeda's *test pattern*, Ryoichi Kurokawa's *unfold*, Kim Asendorf's *ASDFPixelSort*, and Memo Akten's *Simple Harmonic Motion*, Casey Reas' *Atomism* / *MicroImage*, and LIA's *Volatile Structures*. The two reference photographs load from the artists' websites; the instrument itself has no remote dependencies. Their artwork is not used as generative output.

## Validation and limits

Run `node tests/signal.test.cjs` for spectral fallback/demo tests and to generate the PCM fixture, then `node tests/transient.test.cjs` for raw-waveform attacks, overlapped drums, sustained bass and gradual EQ-change rejection. Run `node tests/transitions.test.cjs` for transition timing, queuing and routing. The Playwright CLI scripts use `run-code --filename`. See `docs/V2_VALIDATION.md` for scope and observations.

Transitions and the five new materials use WebGL when available, with a simpler live Canvas fallback. Performance depends on the browser and hardware; rendering two dense materials costs more than holding one. No external graphics library or network service is used at runtime. The two new bundled sources were created with the built-in image-generation tool; image generation is not part of the running instrument.

Band-based estimation is not drum source separation. Snare, kick, vocals and synths can overlap. A physical microphone and your own tracks have not been acoustically calibrated. Browser analysis/render latency varies with hardware and music.

This is a browser prototype, not ESP32 firmware. `docs/DEVELOPMENT_SPEC_ZH.md`, `docs/BOM_CNY.csv` and `firmware/README.md` are preserved v1 planning material; their prices, hardware assumptions and proposed algorithms are not newly verified. The untouched original is kept locally in `archive/sonic_relic_v1` and excluded from the shared repository.

## Files

- `index.html` — interface and script entry.
- `signal.js` — band analysis and silent demo.
- `transients.js` — raw-waveform transient detector and audio-worklet source.
- `transitions.js` — material families, queued journeys, GPU compositor and Canvas fallback.
- `materials.js` — five new procedural/image effects and their Canvas fallbacks.
- `assets/sources/` — two original generated PNGs, compact runtime JPEGs and exact prompts.
- `assets/library.js` — compact source images embedded for direct-from-disk use.
- `tools/embed-assets.cjs` — rebuild the offline library after updating source assets.
- `visual.js` — geometry, photo material, audio routing and controls.
- `research.html` — visual references and design rationale.
- `serve.cjs` — optional dependency-free localhost server.
- `tests/` — detector and browser checks.

## Sharing this private repository

Invite a GitHub collaborator from the repository Settings → Collaborators page. After accepting, they can clone the project or choose Code → Download ZIP, extract it, and open `index.html`. A private repository link alone does not grant access. This project is not automatically published as a website.
