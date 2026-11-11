async(page)=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.locator('#styleCycle').uncheck();await page.locator('#artFamily').selectOption('complete');
  await page.locator('#materialStyle').selectOption('dust');
  await page.waitForFunction(()=>journey.progress>.1);await page.locator('#pause').click();
  const progress=await page.evaluate(()=>journey.progress);await page.waitForTimeout(250);
  if(await page.evaluate(()=>journey.progress)!==progress)throw new Error('Paused transition advanced');
  await page.locator('#materialStyle').selectOption('cells');await page.locator('#modeImage').click();
  if(await page.evaluate(()=>journey.pending.to)!=='image:cells')throw new Error('Mode switch lost queued material choice');
  await page.locator('#reset').click();
  if(!await page.evaluate(()=>!journey.active&&!journey.pending&&journey.current==='image:cells'))throw new Error('Reset retained obsolete transition');
  const checks=await page.evaluate(()=>{
    sourceType='none';controls.memory=0;hold=false;cycleStyles=false;
    resetMaterial();passage=.999999;morph=1;preparePhotoFrame();const before=imageOutput.data.slice();
    advancePassage(.01);preparePhotoFrame();const after=imageOutput.data;
    let change=0;for(let i=0;i<before.length;i+=4)change+=Math.abs(before[i]-after[i]);
    const boundaryDifference=change/(W*H);
    colorMode='mono';choosePalette('OXIDE');updatePalette(100);
    renderMaterial('field:strata',materialACtx);renderMaterial('field:cells',materialBCtx);
    const probe=Object.assign(document.createElement('canvas'),{width:W,height:H}),g=probe.getContext('2d',{willReadFrequently:true});
    const read=canvas=>{g.clearRect(0,0,W,H);g.drawImage(canvas,0,0);return g.getImageData(0,0,W,H).data;};
    const diff=(a,b)=>{let d=0;for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i]*a[i+3]/255-b[i]*b[i+3]/255);return d/(W*H);};
    const a=read(materialA),b=read(materialB);let maxChroma=0;
    const gpuPixels=read(compositor.compose(materialA,materialB,{p:.5,seed:7,kind:'corrode',accent:livePalette.accent}));
    for(let i=0;i<gpuPixels.length;i+=4)if(gpuPixels[i+3]>20)maxChroma=Math.max(maxChroma,Math.abs(gpuPixels[i]-gpuPixels[i+1]),Math.abs(gpuPixels[i+1]-gpuPixels[i+2]));
    const savedGPU=compositor.gpu;compositor.gpu=null;
    const fallback=[];
    for(const kind of ['coalesce','reshuffle','corrode','weave']){
      const start=diff(a,read(compositor.compose(materialA,materialB,{p:.00001,seed:7,kind})));
      const end=diff(b,read(compositor.compose(materialA,materialB,{p:.99999,seed:7,kind})));
      const middle=read(compositor.compose(materialA,materialB,{p:.5,seed:7,kind}));
      fallback.push({kind,start,end,fromDistance:diff(a,middle),toDistance:diff(b,middle)});
    }
    compositor.gpu=savedGPU;
    familyStyles=['cells'];artFamily='custom';syncFamily();cycleStyles=true;journey.reset('image:cells');
    for(let i=0;i<3;i++){passage=.999;advancePassage(.1);}
    return {boundaryDifference,maxChroma,fallback,singleMaterialHeld:!journey.active&&!journey.pending};
  });
  if(checks.boundaryDifference>.2)throw new Error('Photo jumps at passage boundary: '+checks.boundaryDifference);
  if(checks.maxChroma>1)throw new Error('Transition introduced color in monochrome');
  if(checks.fallback.some(r=>r.start>.2||r.end>.2||r.fromDistance<1||r.toDistance<1))throw new Error('Canvas fallback discontinuity: '+JSON.stringify(checks.fallback));
  if(!checks.singleMaterialHeld)throw new Error('Single material selection cycled');
  if(errors.length)throw new Error(errors.join('; '));
  return {...checks,pause:true,reset:true,modePreservesQueue:true,errors};
}
