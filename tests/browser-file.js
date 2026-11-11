async(page)=>{
  await page.setViewportSize({width:1360,height:1000});
  if(!page.url().startsWith('file:'))throw new Error('Open this checkout index.html as a file URL before running this check.');
  await page.reload();
  await page.waitForFunction(()=>imageReady&&frame>10);
  await page.locator('#audioFile').setInputFiles('output/playwright/percussion-check.wav');
  await page.waitForFunction(()=>playerNode&&!player.paused);
  const mode=await page.evaluate(()=>({worklet:!!attackNode,secure:window.isSecureContext}));
  if(!mode.worklet)throw new Error('Direct-file raw PCM worklet unavailable');
  await page.evaluate(()=>playerNode.disconnect(audioCtx.destination));
  await page.waitForFunction(()=>player.currentTime>1.5);
  const hits=await page.evaluate(()=>({...counts}));
  if(hits.kick<2)throw new Error('File URL audio did not trigger kick');
  await page.locator('#demo').click();await page.locator('#modeImage').click();
  await page.waitForFunction(()=>journey.active&&journey.progress>.3);
  const download=page.waitForEvent('download');await page.locator('#export').click();
  await (await download).saveAs('output/playwright/direct-file-export.png');
  await page.locator('#modeField').click();await page.locator('#reset').click();
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/playwright/desktop-final.png'});
  return {directFile:true,pngExport:true,...mode,hits};
}
