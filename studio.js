// All view state stays on this page. The device preview uses the live canvas.
(() => {
  'use strict';

  $('originalThumb').src=$('art').toDataURL();
  function showPendant(enabled) {
    if(!enabled)window.SplicePreview?.stop();
    if (enabled && !$('board').hasAttribute('src')) $('board').src='assets/splice.svg';
    $('board').hidden=!enabled;
    $('studio').classList.toggle('pendant',enabled);
    $('viewArt').setAttribute('aria-pressed',!enabled);
    $('viewPendant').setAttribute('aria-pressed',enabled);
  }
  $('viewArt').onclick=()=>showPendant(false);
  $('viewPendant').onclick=()=>showPendant(true);
  $('board').onerror=()=>{
    showPendant(false);
    $('pendantStatus').textContent='Pendant preview unavailable. Keep assets/splice.svg beside the app.';
    $('board').removeAttribute('src');
  };
  let toast;
  new MutationObserver(()=>{
    clearTimeout(toast);
    if ($('pendantStatus').textContent) toast=setTimeout(()=>$('pendantStatus').replaceChildren(),11000);
  }).observe($('pendantStatus'),{childList:true});
  function focusView(enabled) {
    document.body.classList.toggle('focus',enabled);
    $('focus').setAttribute('aria-pressed',enabled);
    $('focus').setAttribute('aria-label',enabled?'Exit focus view':'Focus view');
    $('focus').title=enabled?'Exit focus view (Esc)':'Focus view (F)';
    for(const part of document.querySelectorAll('header,aside,.deck'))part.inert=enabled;
    $('focus').focus({preventScroll:true});
  }
  $('focus').onclick=()=>focusView(!document.body.classList.contains('focus'));
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
    if(e.key==='Escape'&&document.body.classList.contains('focus')){focusView(false);return;}
    if(e.target.closest('input,select,audio,[contenteditable]'))return;
    const id={' ':'pause',f:'focus',n:'next',r:'reset'}[e.key.toLowerCase()];
    if(!id||(e.key===' '&&e.target.closest('a,button')))return;
    e.preventDefault();
    $(id).click();
  });

  for(const preset of document.querySelectorAll('[data-study]')){
    preset.onclick=()=>applyStudy(preset.dataset.study);
  }
  const paintRange=input=>input.style.setProperty('--progress',100*(input.value-input.min)/(input.max-input.min)+'%');
  for(const slider of document.querySelectorAll('input[type=range]')){
    paintRange(slider);
    slider.addEventListener('input',()=>paintRange(slider));
    // Presets also change these values without a pointer event.
    new MutationObserver(()=>paintRange(slider)).observe($(slider.id+'Val'),{childList:true});
  }

  // Keep every control reachable by scrolling, searching or using the section links.
  const narrow=matchMedia('(max-width:780px)');
  const nav=document.querySelector('nav');
  const links=Array.from(nav.children);
  const pane=$('controls');
  const sections=links.map(button=>$(button.dataset.section));
  const offset=()=>narrow.matches?parseFloat(getComputedStyle(nav).top)+nav.offsetHeight:pane.getBoundingClientRect().top;
  function scrollToSection(section){
    const dest=section.getBoundingClientRect().top-offset();
    if(narrow.matches)window.scrollBy(0,dest);else pane.scrollTop+=dest;
  }
  for(const [i,link] of links.entries())link.onclick=()=>scrollToSection(sections[i]);
  function trackSection(){
    const viewport=narrow.matches?document.scrollingElement:pane;
    const top=offset()+3;
    let index=0;
    for(const [i,section] of sections.entries()){
      if(section.getBoundingClientRect().top<=top)index=i;
    }
    if(viewport.scrollTop+viewport.clientHeight>=viewport.scrollHeight-1)index=sections.length-1;
    for(const [i,link] of links.entries()){
      if(i===index)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  pane.addEventListener('scroll',trackSection,{passive:true});
  window.addEventListener('scroll',trackSection,{passive:true});
  window.addEventListener('resize',trackSection);
  trackSection();

  $('openAudio').onclick=()=>$('audioFile').click();
  $('openPhoto').onclick=()=>$('photoFile').click();
  const updateSource=()=>{
    $('sourceMessage').toggleAttribute('data-demo',$('sourceMessage').textContent==='Silent demo');
    $('player').style.display=sourceType==='file'?'block':'none';
  };
  new MutationObserver(updateSource).observe($('sourceMessage'),{childList:true});
  updateSource();
  window.addEventListener('dragover',e=>{
    if(!Array.from(e.dataTransfer.types).includes('Files'))return;
    e.preventDefault();
    $('drop').hidden=false;
  });
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true;});
  window.addEventListener('drop',e=>{
    $('drop').hidden=true;
    const file=e.dataTransfer.files[0];
    if(!file)return;
    e.preventDefault();
    if(file.type.startsWith('audio/'))openAudioFile(file);
    else if(file.type.startsWith('image/')){window.SplicePreview?.stop();openPhotoFile(file);scrollToSection($('visual'));}
    else $('pendantStatus').textContent='Choose an audio file or image supported by your browser.';
  });

  // Scrolling activity history. Each bar is the peak response in a 40 ms window.
  // Use feature values only. There is no second microphone or recording path.
  const scope=$('scope');
  const pen=scope.getContext('2d');
  const history=new Float32Array(192);
  let time=0,peak=0,head=0,width=0;
  new ResizeObserver(()=>{
    width=scope.clientWidth;
    scope.width=width*2;
    scope.height=88;
    displayScope();
  }).observe(scope);
  function displayScope(){
    const bars=Math.min(history.length,Math.floor(width/4));
    pen.clearRect(0,0,scope.width,scope.height);
    for(let i=0;i<bars;i++){
      const level=history[(head-i-1+history.length)%history.length];
      const h=1+Math.round(level*41);
      pen.fillStyle=level>.62?'#ff7044':level>.1?'#c3bdb1':'#4a4946';
      pen.fillRect(scope.width-i*8-5,44-h,4,h*2);
    }
  }
  window.EntropyStudio={
    renderScope(f,elapsed){
      window.SplicePreview?.update(f,elapsed);
      peak=Math.max(peak,Math.min(1,.18*f.bass+.12*f.mid+.08*f.high+.5*f.kick+.48*f.snare+.32*f.hat));
      time+=elapsed;
      if(time<.04)return;
      time%=.04;
      history[head]=peak;
      head=(head+1)%history.length;
      peak=0;
      if(width)displayScope();
    }
  };
})();
