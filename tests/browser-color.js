async (page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1360,height:1000});
  await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.locator('#colorFade').evaluate(el=>{el.value='1';el.dispatchEvent(new Event('input'));});
  await page.getByRole('button',{name:'ISOTOPE',exact:true}).click();
  const early=await page.evaluate(()=>({p:paletteProgress,accent:livePalette.accent.slice()}));
  if(early.p>=1)throw new Error('Palette snapped instead of transitioning');
  await page.waitForFunction(()=>paletteProgress===1);
  const target=await page.evaluate(()=>({actual:livePalette.accent,target:palettes.ISOTOPE.accent}));
  if(target.actual.some((v,i)=>Math.abs(v-target.target[i])>.01))throw new Error('Palette transition endpoint mismatch');
  await page.locator('#colorNoise').evaluate(el=>{el.value='78';el.dispatchEvent(new Event('input'));});
  await page.locator('#art').screenshot({path:'output/playwright/color-isotope.png'});
  await page.locator('#colorMode').selectOption('mono');
  await page.waitForFunction(()=>paletteProgress===1);
  const monochrome=await page.evaluate(()=>Object.values(livePalette).every(c=>Math.abs(c[0]-c[1])<.01&&Math.abs(c[1]-c[2])<.01));
  if(!monochrome)throw new Error('Monochrome contains chromatic material');
  await page.locator('#art').screenshot({path:'output/playwright/color-mono.png'});
  await page.locator('#colorMode').selectOption('drift');
  const drift=await page.evaluate(()=>{const before=theme;updatePalette(colorFade+18.1);return {before,after:theme};});
  if(drift.before===drift.after)throw new Error('Slow drift did not select a new palette');
  await page.locator('#colorMode').selectOption('fixed');
  const fixed=await page.evaluate(()=>{const before=theme;updatePalette(100);return before===theme;});
  if(!fixed)throw new Error('Fixed palette drifted');
  // Isolate visual impulses from all spectral motion; use actual renderer pixels.
  const changes=await page.evaluate(()=>{
    paused=true;sourceType='none';controls.flow=0;resetMaterial();
    const render=()=>{drawFrame();return ctx.getImageData(0,0,W,H).data.slice();};
    const base=render();trigger('kick',1);const kick=render();resetMaterial();trigger('snare',1);const snare=render();
    let a=0,b=0,c=0;for(let i=0;i<base.length;i+=4){a+=Math.abs(base[i]-kick[i]);b+=Math.abs(base[i]-snare[i]);c+=Math.abs(kick[i]-snare[i]);}
    return {kick:a/(W*H),snare:b/(W*H),different:c/(W*H)};
  });
  if(changes.kick<3||changes.snare<3||changes.different<3)throw new Error('Impacts not visually distinct: '+JSON.stringify(changes));
  await page.locator('#art').screenshot({path:'output/playwright/impact-snare.png'});
  if(errors.length)throw new Error(errors.join('; '));
  return {paletteTransition:true,monochrome:true,drift:true,fixed:true,changes,errors};
}
