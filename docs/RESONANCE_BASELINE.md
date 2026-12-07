# ENTROPY baseline

Upstream main at `481c0563220f8faa6df6c9885ffe5dc13d6aab2d`. Direct-file launch and the three Node suites passed in Chrome 158 / Node 24 on macOS. Run signal, transient, then transitions. A clean parallel run can start the transient test before signal writes its WAV.

The unchanged 360-square draw path is captured after 90 fixed 1/60 s frames of the original 126 BPM demo, default genome seed 41. See [baseline](resonance/baseline.png). The browser harness freezes RAF before page scripts execute. No microphone or permission is needed. The existing engine reads its analyser/worklet once per update and uses its own 64-square matter simulation.
