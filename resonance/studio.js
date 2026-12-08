// Loaded after ENTROPY so the legacy file route stays self-contained.
if (new URLSearchParams(location.search).has('resonance')) {
  document.body.classList.add('resonance');
  const panel = document.createElement('section');
  panel.id = 'livePanel';
  panel.className = 'block';
  panel.innerHTML = `<div class="caption">RESONANCE / LIVE INSTRUMENT</div>
    <h2>Strain</h2><output id="liveStatus">Local stage</output>`;
  document.querySelector('.sidebar').prepend(panel);
  panel.insertAdjacentHTML(
    'beforeend',
    `<div class="param"><label>Manual BPM <input id="liveBpm" type="number" value="128" min="40" max="240"></label>
    <button id="liveResetBeat">Reset beat</button></div><output id="liveMeter"></output>`,
  );
  const audio = new ResonanceAudio.AudioAdapter(performance.now());
  window.resonance = {
    panel,
    audio,
    update(dt, input, bands, now) {
      this.frame = audio.read(input, bands, now, input.hits ? audioCtx?.currentTime : undefined);
      if (this.frame.hits.length) this.lastHit = this.frame.hits.map((h) => h.kind).join('+');
      this.onFrame?.(dt, this.frame);
      if (frame % 8 === 0)
        $('liveMeter').textContent =
          `Manual · beat ${(1 + (this.frame.clock.beat % 4)).toFixed(1)} · ${this.lastHit || 'quiet'} · EQ ${['bass', 'mid', 'high'].map((k) => Math.round(this.frame[k] * 100)).join(' / ')}`;
    },
  };
  $('liveBpm').onchange = (e) => {
    audio.clock.setBpm(e.target.valueAsNumber, performance.now());
    e.target.value = audio.clock.bpm;
  };
  $('liveResetBeat').onclick = () => audio.clock.reset(performance.now());
}
