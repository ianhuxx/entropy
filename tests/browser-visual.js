async (page) => {
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.setViewportSize({width:1360,height:1000});
await page.goto('http://127.0.0.1:8765/');
await page.waitForFunction(()=>imageReady);
await page.locator('#styleCycle').uncheck();
await page.locator('#transitionDuration').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input'));});
await page.locator('#demo').click();
await page.locator('#reset').click();
for(let i=1;i<5;i++){
  await page.locator('#next').click();
  await page.waitForFunction(expected=>epoch===expected,i,{timeout:10000});
  await page.locator('#art').screenshot({path:`output/playwright/0${i+1}-${['strata','aperture','rift','braid','archipelago'][i]}.png`});
}
await page.locator('#hold').click();
const before=await page.evaluate(()=>passage);
await page.waitForTimeout(300);
if(await page.evaluate(()=>passage)!==before)throw new Error('Hold form drifted');
await page.locator('#hold').click();
await page.locator('#modeImage').click();
await page.waitForFunction(()=>!journey.active&&!journey.pending);
await page.locator('#art').screenshot({path:'output/playwright/06-image.png'});
const version=await page.evaluate(()=>photoVersion);
await page.locator('#next').click();
await page.waitForFunction(prior=>photoVersion>prior,version,{timeout:10000});
await page.locator('#art').screenshot({path:'output/playwright/07-image-evolved.png'});
await page.getByRole('button',{name:'ISOTOPE',exact:true}).click();
if(await page.evaluate(()=>theme)!=='ISOTOPE')throw new Error('Palette failed');
await page.locator('#photoFile').setInputFiles('assets/study_flower.jpg');
await page.waitForFunction(()=>photoWasUploaded);
if(await page.evaluate(()=>mode)!=='image')throw new Error('Upload failed');
await page.locator('#pause').click();
const frozen=await page.evaluate(()=>frame);
await page.waitForTimeout(200);
if(await page.evaluate(()=>frame)!==frozen)throw new Error('Pause failed');
const download=page.waitForEvent('download');await page.locator('#export').click();
await (await download).saveAs('output/playwright/export-check.png');
await page.setViewportSize({width:390,height:844});
await page.evaluate(()=>window.scrollTo(0,0));
await page.screenshot({path:'output/playwright/mobile.png'});
if(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1))throw new Error('Mobile overflow');
if(errors.length)throw new Error(errors.join('; '));
return {errors,checks:'five forms, hold, photo accumulation, palette, upload, pause, PNG, mobile'};

}
