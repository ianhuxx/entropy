// Loaded after ENTROPY so the legacy file route stays self-contained.
if (new URLSearchParams(location.search).has('resonance')) {
  document.body.classList.add('resonance');
  const panel = document.createElement('section');
  panel.id = 'livePanel';
  panel.className = 'block';
  panel.innerHTML = `<div class="caption">RESONANCE / LIVE INSTRUMENT</div>
    <h2>Strain</h2><output id="liveStatus">Local stage</output>`;
  document.querySelector('.sidebar').prepend(panel);
  window.resonance = { panel };
}
