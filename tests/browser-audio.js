async (page) => {
await page.setViewportSize({width:1360,height:1000});
await page.goto('http://127.0.0.1:8765/');
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.waitForFunction(()=>imageReady&&frame>10);
await page.locator('#styleCycle').uncheck();
await page.locator('#artFamily').selectOption('discharge');await page.waitForFunction(()=>!journey.active&&!journey.pending);
await page.locator('#reset').click();
await page.locator('#art').screenshot({path:'output/playwright/01-strata.png'});
await page.evaluate(()=>{
  window.qaHits=[];
  const originalTrigger=trigger;
  trigger=(kind,power)=>{if(power>.1&&sourceType==='file')window.qaHits.push({kind,power,time:player.currentTime});originalTrigger(kind,power);};
});
await page.locator('#audioFile').setInputFiles('output/playwright/percussion-check.wav');
await page.waitForFunction(()=>playerNode && !player.paused);
if(!await page.evaluate(()=>Boolean(attackNode)))throw new Error('Raw PCM worklet did not initialize');
await page.evaluate(()=>playerNode.disconnect(audioCtx.destination));
await page.locator('#materialStyle').selectOption('raster');
if(!await page.evaluate(()=>journey.active))throw new Error('Audio test did not exercise a live material transition');
await page.waitForFunction(()=>player.ended,{},{timeout:20000});
const audio=await page.evaluate(()=>({hits:window.qaHits,clock,sourceType,counts:{...counts}}));
if(audio.clock<8||audio.sourceType!=='file')throw new Error('Real-audio time did not progress');
for(const [kind,time] of [['kick',.5],['kick',1.1],['snare',1.7],['snare',2.3],['hat',2.9],['kick',4],['snare',4.6],['hat',5.2]]){
  if(!audio.hits.some(e=>e.kind===kind&&Math.abs(e.time-time)<.16))throw new Error('Missing audio hit '+kind+' at '+time+'; '+JSON.stringify(audio));
}

if(errors.length)throw new Error(errors.join('; '));
return {...audio,liveMaterialTransition:true,errors};
}
