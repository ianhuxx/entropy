async(page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1360,height:1000});await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(()=>imageReady);
  await page.locator('#styleCycle').uncheck();await page.locator('#artFamily').selectOption('complete');
  await page.locator('#transitionDuration').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input'));});
  if(!(await page.title()).startsWith('ENTROPY'))throw new Error('Title not renamed');
  await page.locator('#hold').click();
  const results=[];
  for(const modeName of ['field','image']){
    await page.locator(modeName==='field'?'#modeField':'#modeImage').click();
    await page.waitForFunction(()=>!journey.active&&!journey.pending);
    for(const style of ['strata','dust','cells','shards']){
      await page.locator('#materialStyle').selectOption(style);await page.waitForFunction(()=>!journey.active&&!journey.pending);
      const coverage=await page.evaluate(()=>{const pixels=ctx.getImageData(0,0,W,H).data;let lit=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>100)lit++;return lit/(W*H);});
      if(coverage<.018||coverage>.9)throw new Error(modeName+'/'+style+' invalid coverage '+coverage);
      await page.locator('#art').screenshot({path:`output/playwright/${modeName==='field'?'style':'photo-style'}-${style}.png`});
      results.push({mode:modeName,style,coverage});
    }
  }
  await page.locator('#styleCycle').check();const prior=await page.evaluate(()=>materialStyle);
  await page.locator('#next').click();await page.waitForFunction(before=>materialStyle!==before,prior);
  await page.locator('#styleCycle').uncheck();
  await page.setViewportSize({width:390,height:844});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw new Error('Mobile overflow');
  if(errors.length)throw new Error(errors.join('; '));
  return {results,automaticStyleCycle:true,errors};
}
