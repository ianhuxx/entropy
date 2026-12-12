async page => {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(()=>imageReady&&frame>5);
  for(const [width,height] of [[1440,900],[1024,740],[390,844],[320,640]]){
    await page.setViewportSize({width,height});
    await page.locator('#viewPendant').click();
    await page.locator('#board').evaluate(img=>img.decode());
    const fit=await page.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect();
      const board=box('board'),art=box('art');
      const px=board.width/46;
      return {
        overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
        maxError:Math.max(Math.abs(art.left-board.left-14.5*px),Math.abs(art.top-board.top-14*px),
                          Math.abs(art.width-23.5*px),Math.abs(art.height-23.5*px))
      };
    });
    if(fit.overflow>1||fit.maxError>1)throw new Error('Bad fit at '+width+': '+JSON.stringify(fit));
    await page.locator('#viewArt').click();
  }
  await page.setViewportSize({width:1366,height:768});
  await page.locator('#viewPendant').click();
  await page.locator('#trySplice').click();
  await page.locator('#spliceScreen').waitFor({state:'visible'});
  const captured=await page.locator('#spliceScreen').evaluate(c=>c.toDataURL());
  await page.waitForFunction(prev=>document.querySelector('#spliceScreen').toDataURL()!==prev,captured);
  const download=page.waitForEvent('download');
  await page.locator('#exportPendant').click();
  if((await download).suggestedFilename()!=='entropy.bmp')throw new Error('Unexpected USB image name');
  await page.locator('#viewArt').click();
  if(await page.locator('#spliceScreen').isVisible())throw new Error('Capture leaked into live mode');
  await page.locator('#focus').click();
  await page.keyboard.press('Escape');
  if(await page.locator('#focus').getAttribute('aria-pressed')!=='false')throw new Error('Still in focus view');
  if(errors.length)throw new Error(errors.join('; '));
  return {errors,fit:true,splice:true,download:true,focus:true};
}
