async(page)=>{
  await page.setViewportSize({width:1280,height:1000});
  await page.goto('http://127.0.0.1:8765/research.html');
  await page.locator('.studies img').first().waitFor();
  await page.locator('.studies:not(.material-studies)').screenshot({path:'output/playwright/evolution-strip.png'});
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/playwright/research.png'});
  await page.locator('.material-studies').screenshot({path:'assets/style-strip.png'});
  return await page.locator('img').evaluateAll(images=>images.map(img=>({alt:img.alt,loaded:img.complete&&img.naturalWidth>0})));
}
