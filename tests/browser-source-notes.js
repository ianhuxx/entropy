async(page)=>{
  await page.setViewportSize({width:1280,height:1000});await page.goto('http://127.0.0.1:8765/research.html',{waitUntil:'domcontentloaded'});
  const localImages=await page.locator('img').evaluateAll(async images=>Promise.all(images.filter(i=>new URL(i.src).origin===location.origin).map(async i=>{await i.decode();return {src:new URL(i.src).pathname,width:i.naturalWidth};})));
  if(localImages.some(i=>!i.width))throw new Error('Missing local study image');
  const studyLinks=await page.locator('a[href*="?study="]').evaluateAll(links=>links.map(a=>new URL(a.href).searchParams.get('study')));
  if(studyLinks.length!==4)throw new Error('Missing study links');
  await page.setViewportSize({width:390,height:844});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw new Error('Field notes overflow on mobile');
  await page.screenshot({path:'output/playwright/v23-research-mobile.png'});
  return {localImages:localImages.length,studyLinks,mobile:true};
}
