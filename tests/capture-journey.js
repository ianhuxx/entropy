async(page)=>{
  await page.setViewportSize({width:1600,height:1000});await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.evaluate(()=>{
    paused=true;sourceType='none';hold=true;cycleStyles=false;controls.memory=0;mode='field';resetMaterial();
    const board=document.createElement('section');board.id='journeyStudy';
    board.style.cssText='position:absolute;top:0;left:0;z-index:99;width:1560px;padding:28px;background:#10110f;color:#dedbd0;box-sizing:border-box';
    const heading=document.createElement('div');heading.textContent='ENTROPY / RESHUFFLE → REBUILD';heading.style.cssText='font:14px monospace;letter-spacing:3px;margin-bottom:22px';board.append(heading);
    const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(5,1fr);gap:12px';
    for(const [i,label] of ['STRATA','UNBIND','RESHUFFLE','REBUILD','SHARDS'].entries()){
      journey.active={from:'field:strata',to:'field:shards',kind:'reshuffle',p:i/4,elapsed:i*1.5,duration:6,seed:5};drawFrame();
      const tile=document.createElement('div'),image=document.createElement('img'),caption=document.createElement('div');image.src=cvs.toDataURL('image/png');image.style.cssText='width:100%;display:block';
      caption.textContent=`${(i*1.5).toFixed(1)} s / ${label}`;caption.style.cssText='font:11px monospace;letter-spacing:1px;margin-top:10px;color:#a6ab9f';tile.append(image,caption);grid.append(tile);
    }
    board.append(grid);document.body.append(board);
  });
  await page.locator('#journeyStudy img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await page.locator('#journeyStudy').screenshot({path:'assets/transition-study.png'});
  await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>frame>5);
  await page.screenshot({path:'output/playwright/desktop-transitions.png'});
  return {study:'assets/transition-study.png',interface:'output/playwright/desktop-transitions.png'};
}
