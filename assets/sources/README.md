# Original source library

These artworks were created for Entropy on 11 November 2026 with the OpenAI built-in `image_gen` tool. The user's nine reference images supplied visual direction; their pixels, watermarks and identifiable subjects are not included in the app or repository. No reference artist is inferred or attributed.

- [Fossil Mask](fossil-mask.png): an anonymous eroded mineral shell with deep cavities, faint double exposures and falling graphite-like traces.
- [Prism Terrain](prism-terrain.png): iridescent folded membranes, mineral ravines, striated edges and dark negative space.
- [Exact generation prompts](prompts.json): complete prompt set and generation mode.

The `*-runtime.jpg` files are 720×720 compressed copies for fast offline loading. The original generated PNGs remain intact. `assets/library.js` embeds the runtime files; regenerate it with `node tools/embed-assets.cjs`. The Playwright utility `tests/pack-sources.js` regenerates compact copies from the original PNGs without an image API call.

The existing botanical study is retained separately in `assets/study.js`. User uploads stay in the browser and are never added to this library automatically.
