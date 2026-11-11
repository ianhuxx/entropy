async(page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1360,height:1000});await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  const engine=await page.evaluate(()=>({gpu:!!materialEngine.gl,error:materialEngine.error}));if(engine.error)throw new Error('Material shader failed: '+engine.error);
  await page.locator('#styleCycle').uncheck();
  for(const [id,value] of [['transitionDuration','2'],['colorFade','1']])await page.locator('#'+id).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input'));},value);
  const studies=[];
  for(const id of ['discharge','afterimage','negative','prismatic']){
    await page.locator('#artStudy').selectOption(id);
    await page.waitForFunction(id=>!journey.active&&!journey.pending&&paletteProgress===1&&photoRebuildProgress===1&&materialStyle===studies[id].style,id,{timeout:15000});
    const state=await page.evaluate(()=>({style:materialStyle,mode,family:artFamily,asset:currentAsset,mono:monochromeMix}));
    await page.locator('#art').screenshot({path:`output/playwright/study-${id}.png`});studies.push({id,...state});
  }
  const materialMetrics=await page.evaluate(()=>{
    paused=true;sourceType='none';controls.memory=0;cycleStyles=false;hold=true;resetMaterial();
    colorMode='fixed';choosePalette('PRISMATIC');updatePalette(100);spectralSpread=.7;photoSourceColor=.65;
    const metrics=[],probe=Object.assign(document.createElement('canvas'),{width:90,height:90}),g=probe.getContext('2d',{willReadFrequently:true});
    const pixels=()=>{g.clearRect(0,0,90,90);g.drawImage(cvs,0,0,90,90);return g.getImageData(0,0,90,90).data.slice();};
    const diff=(a,b)=>{let d=0;for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i]-b[i]);return d/(90*90);};
    const clear=()=>{faults=[];kicks=[];motes=[];for(const k of Object.keys(features))features[k]=0;};
    for(const modeName of ['field','image'])for(const style of EntropyMaterials.names){
      mode=modeName;journey.reset(modeName+':'+style);materialStyle=style;clear();drawFrame();const before=pixels();
      let lit=0;for(let i=0;i<before.length;i+=4)if(before[i]+before[i+1]+before[i+2]>100)lit++;
      trigger('kick',1);drawFrame();const kick=diff(before,pixels());clear();trigger('snare',1);drawFrame();const snare=diff(before,pixels());clear();
      clock+=2;drawFrame();const temporal=diff(before,pixels());
      colorMode='mono';choosePalette('PRISMATIC');updatePalette(100);drawFrame();const mono=pixels();let chroma=0;
      // Ignore browser LCD text antialiasing in the frame labels; test artwork.
      for(let y=10;y<78;y++)for(let x=5;x<85;x++){const i=(y*90+x)*4;chroma=Math.max(chroma,Math.abs(mono[i]-mono[i+1]),Math.abs(mono[i+1]-mono[i+2]));}
      colorMode='fixed';choosePalette('PRISMATIC');updatePalette(100);
      metrics.push({mode:modeName,style,coverage:lit/8100,kick,snare,temporal,chroma});
    }
    const saved=materialEngine.gl;materialEngine.gl=null;const fallback=[];
    for(const modeName of ['field','image'])for(const style of EntropyMaterials.names){mode=modeName;journey.reset(modeName+':'+style);clear();drawFrame();fallback.push({mode:modeName,style,lit:pixels().filter((v,i)=>i%4===0&&v>35).length});}
    materialEngine.gl=saved;
    return {metrics,fallback};
  });
  for(const m of materialMetrics.metrics)if(m.coverage<.01||m.coverage>.95||m.kick<.25||m.snare<.25||m.temporal<.1||m.chroma>1)throw new Error('Material regression: '+JSON.stringify(m));
  if(materialMetrics.fallback.some(m=>m.lit<30))throw new Error('Empty fallback');
  await page.evaluate(()=>{paused=false;});
  await page.locator('#sourceLibrary [data-asset="fossil-mask"]').click();await page.locator('#sourceLibrary [data-asset="prism-terrain"]').click();
  await page.waitForFunction(()=>currentAsset==='prism-terrain'&&photoRebuildProgress===1);
  await page.locator('#photoFile').setInputFiles('assets/sources/fossil-mask.png');await page.waitForFunction(()=>currentAsset==='uploaded'&&photoWasUploaded);
  if(await page.locator('#sourceLibrary [aria-pressed="true"]').count()!==0)throw new Error('Uploaded image left library source selected');
  await page.locator('#reset').click();const reset=await page.evaluate(()=>photoPixels.data.every((v,i)=>v===photoOriginal[i]));
  if(!reset)throw new Error('Reset did not restore the selected image');
  await page.setViewportSize({width:390,height:844});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw new Error('Mobile overflow');
  if(errors.length)throw new Error(errors.join('; '));
  return {engine,studies,...materialMetrics,sourceSelection:true,upload:true,reset,mobile:true,errors};
}
