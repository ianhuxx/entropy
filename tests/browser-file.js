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
  await page.locator('#artStudy').selectOption('prismatic');
  await page.waitForFunction(()=>currentAsset==='prism-terrain'&&materialStyle==='prism'&&!journey.active&&photoRebuildProgress===1);
  if(!await page.evaluate(()=>!!materialEngine.gl&&!materialEngine.error))throw new Error('Offline material shader failed');
  const prismDownload=page.waitForEvent('download');await page.locator('#export').click();await (await prismDownload).saveAs('output/playwright/offline-prism.png');
  await page.locator('#sourceLibrary [data-asset="fossil-mask"]').click();await page.waitForFunction(()=>currentAsset==='fossil-mask'&&photoRebuildProgress===1);
  if(!await page.locator('#sourceLibrary img').evaluateAll(images=>images.every(img=>img.complete&&img.naturalWidth>0)))throw new Error('Offline library thumbnail failed');
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/playwright/desktop-final.png'});
  return {directFile:true,pngExport:true,offlineLibrary:true,prismExport:true,...mode,hits};
}
