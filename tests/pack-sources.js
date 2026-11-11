// Technical downsampling for the offline bundle; full generated PNGs stay intact.
async(page)=>{
  await page.setViewportSize({width:900,height:900});await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.evaluate(()=>{paused=true;const canvas=document.createElement('canvas');canvas.id='sourcePack';canvas.width=720;canvas.height=720;canvas.style.cssText='position:absolute;top:0;left:0;z-index:999;width:720px;height:720px';document.body.append(canvas);});
  for(const id of ['fossil-mask','prism-terrain']){
    await page.evaluate(async id=>{const image=new Image();image.src='assets/sources/'+id+'.png';await image.decode();const c=document.getElementById('sourcePack'),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,0,0,720,720);},id);
    await page.locator('#sourcePack').screenshot({path:`assets/sources/${id}-runtime.jpg`,type:'jpeg',quality:90});
  }
  return {packed:['fossil-mask-runtime.jpg','prism-terrain-runtime.jpg'],dimensions:'720×720',originalsPreserved:true};
}
