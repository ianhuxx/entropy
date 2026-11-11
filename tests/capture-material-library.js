async(page)=>{
  await page.setViewportSize({width:1500,height:1000});await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.evaluate(()=>{paused=true;sourceType='none';controls.memory=0;cycleStyles=false;hold=true;artFamily='complete';familyStyles=styleNames.slice();});
  const captures=[];
  for(const sourceMode of ['field','image'])for(const [i,style] of ['arc','raster','echo','relief','prism'].entries()){
    const capture=await page.evaluate(async({sourceMode,style,i})=>{
      if(sourceMode==='image')await loadLibraryAsset(i<3?'fossil-mask':'prism-terrain',false);
      mode=sourceMode;journey.reset(sourceMode+':'+style);materialStyle=style;resetMaterial();
      if(sourceMode==='field'){genome=makeGenome([2,4,1,3,0][i]);nextGenome=makeGenome([2,4,1,3,0][i]+1);}
      clock=8;colorMode=(style==='arc'||style==='echo'||style==='relief')?'mono':'fixed';choosePalette(style==='raster'?'PHOSPHOR':'PRISMATIC');updatePalette(100);
      spectralSpread=style==='raster'?.85:.72;photoSourceColor=style==='prism'?.62:0;
      drawFrame();return {src:cvs.toDataURL('image/png'),style,sourceMode};
    },{sourceMode,style,i});
    await page.locator('#art').screenshot({path:`assets/v23-${sourceMode}-${style}.png`});captures.push(capture);
  }
  await page.evaluate(captures=>{
    const board=document.createElement('section');board.id='materialStudy';board.style.cssText='position:absolute;top:0;left:0;z-index:999;width:1460px;padding:26px;background:#10110f;color:#dddcd4';
    const h=document.createElement('div');h.textContent='ENTROPY / NEW MATERIAL STUDIES';h.style.cssText='font:15px monospace;letter-spacing:3px;margin-bottom:24px';board.append(h);
    const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(5,1fr);gap:22px 12px';
    for(const item of captures){const tile=document.createElement('div'),img=new Image(),label=document.createElement('div');img.src=item.src;img.style.cssText='width:100%;display:block';label.textContent=item.style.toUpperCase()+' / '+(item.sourceMode==='field'?'GENERATIVE':'IMAGE');label.style.cssText='font:11px monospace;letter-spacing:1px;color:#a7ab9e;margin-top:9px';tile.append(img,label);grid.append(tile);}
    board.append(grid);document.body.append(board);
  },captures);
  await page.locator('#materialStudy img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await page.locator('#materialStudy').screenshot({path:'assets/new-material-studies.png'});
  await page.goto('http://127.0.0.1:8765/?study=prismatic');await page.waitForFunction(()=>materialStyle==='prism'&&!journey.active&&paletteProgress===1&&photoRebuildProgress===1);
  await page.screenshot({path:'output/playwright/v23-desktop.png'});
  return {atlas:'assets/new-material-studies.png',captures:captures.length};
}
