if (window.resonance) {
  const live = window.resonance;
  const link = document.createElement('a');
  link.className = 'replay-link';
  link.href = '?resonance&replay';
  link.textContent = 'Open scored rehearsal ↗';
  link.target = '_blank';
  $('moreLive').append(link);
  if (new URLSearchParams(location.search).has('replay') && !live.network) {
    // Isolated visual fixture. Recorded time, audio features and gestures share a clock.
    // The production audio graph is never opened in this rehearsal.
    const score = ResonanceScore;
    live.replay = { tick: 0, done: false };
    function nextFrame() {
      const r = live.replay;
      if (r.done) return;
      const previous = r.tick / 60,
        time = ++r.tick / 60;
      const { a, b } = score.gesture(time);
      live.engine.input('L1', a);
      live.engine.input('L2', b);
      frame++;
      update(1 / 60, 1 / 60);
      journey.tick(1 / 60);
      drawFrame();
      if (frame % 4 === 0) updateUI();
      if (time >= score.duration) {
        r.done = true;
        live.engine.enabled = false;
        live.engine.clear();
        live.present();
        $('liveStatus').textContent = 'Rehearsal complete · music-only bypass';
      }
    }
    let remainder = 0;
    live.fixedFrame = (elapsed) => {
      remainder += Math.min(0.12, elapsed);
      while (remainder + 1e-9 >= 1 / 60) {
        remainder -= 1 / 60;
        nextFrame();
      }
    };
    // Only this explicit route supplies fixture features and authored timestamps.
    live.readFixture = () => score.features(live.replay.tick / 60, (live.replay.tick - 1) / 60);
    live.fixtureMs = () => (live.replay.tick * 1000) / 60;
    live.audio.clock.reset(0);
    $('liveStatus').textContent = 'Scored rehearsal · 128 BPM';
    $('statusCaption').textContent = 'SILENT FEATURE REPLAY';
    $('sourceMessage').textContent =
      'The rehearsal uses a fixed six-bar score. Return to the local instrument for live audio.';
    for (const id of ['audioFile', 'mic', 'demo', 'soundStudy']) $(id).disabled = true;
    link.target = '_self';
    link.textContent = 'Restart rehearsal';
    link.onclick = (ev) => {
      ev.preventDefault();
      location.reload();
    };
    const exit = document.createElement('a');
    exit.href = '?resonance';
    exit.textContent = 'Return to local instrument';
    $('moreLive').append(exit);
  }
}
