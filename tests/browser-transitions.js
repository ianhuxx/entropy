async(page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1360,height:1000});await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>imageReady);
  await page.locator('#styleCycle').uncheck();await page.locator('#artFamily').selectOption('complete');
  await page.locator('#transitionDuration').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input'));});
  await page.locator('#materialStyle').selectOption('dust');await page.waitForFunction(()=>journey.active&&journey.progress>.1);
  const original=await page.evaluate(()=>({from:journey.active.from,seed:journey.active.seed}));
  await page.locator('#materialStyle').selectOption('cells');await page.locator('#materialStyle').selectOption('shards');
  const queued=await page.evaluate(()=>({from:journey.active.from,seed:journey.active.seed,pending:journey.pending.to}));
  if(queued.seed!==original.seed||queued.pending!=='field:shards')throw new Error('Rapid selection interrupted rather than queued');
  await page.waitForFunction(()=>!journey.active&&!journey.pending,{},{timeout:10000});
  if(await page.evaluate(()=>materialStyle)!=='shards')throw new Error('Queued target did not settle');
  await page.locator('#artFamily').selectOption('organic');await page.waitForFunction(()=>!journey.active&&!journey.pending);
  const organicBefore=await page.evaluate(()=>journey.current);
  await page.locator('#nextMaterial').click();await page.waitForFunction(before=>!journey.active&&!journey.pending&&journey.current!==before,organicBefore);
  if(!await page.evaluate(()=>familyStyles.includes(materialStyle)&&familyStyles.length===2))throw new Error('Family leaked an unrelated material');
  await page.locator('#materialMembers input[value="cells"]').uncheck();
  await page.locator('#materialMembers input[value="dust"]').click();
  if(await page.locator('#materialMembers input:checked').count()!==1)throw new Error('Empty custom family allowed');
  await page.locator('#artFamily').selectOption('complete');await page.locator('#reset').click();
  const metrics=await page.evaluate(()=>{
    paused=true;sourceType='none';controls.memory=0;mode='field';journey.reset('field:strata');materialStyle='strata';
    for(const k of Object.keys(features))features[k]=0;faults=[];kicks=[];motes=[];
    renderMaterial('field:strata',materialACtx);renderMaterial('field:cells',materialBCtx);
    const probe=Object.assign(document.createElement('canvas'),{width:90,height:90}),pg=probe.getContext('2d',{willReadFrequently:true});
    const sample=canvas=>{pg.clearRect(0,0,90,90);pg.drawImage(canvas,0,0,90,90);return pg.getImageData(0,0,90,90).data.slice();};
    const a=sample(materialA),b=sample(materialB);
    const difference=(x,y)=>{let total=0;for(let i=0;i<x.length;i+=4)total+=Math.abs(x[i]*x[i+3]/255-y[i]*y[i+3]/255);return total/(90*90);};
    const result=[];
    for(const kind of ['coalesce','reshuffle','corrode','weave']){
      const start=compositor.compose(materialA,materialB,{kind,p:0,seed:3});let prior=sample(start);
      const endpointStart=difference(a,prior);let maxStep=0;
      // 120 samples represent the fastest two-second transition at 60 Hz.
      for(let step=1;step<=120;step++){
        const image=sample(compositor.compose(materialA,materialB,{kind,p:step/120,seed:3}));
        maxStep=Math.max(maxStep,difference(prior,image));prior=image;
      }
      const nearStart=difference(a,sample(compositor.compose(materialA,materialB,{kind,p:.00001,seed:3})));
      const nearEnd=difference(b,sample(compositor.compose(materialA,materialB,{kind,p:.99999,seed:3})));
      result.push({kind,endpointStart,endpointEnd:difference(b,prior),nearStart,nearEnd,maxStep});
    }
    journey.active={from:'field:strata',to:'field:dust',kind:'coalesce',p:.45,elapsed:2.7,duration:6,seed:2};drawFrame();
    const sourceBefore=sample(materialA),targetBefore=sample(materialB);
    trigger('kick',1);drawFrame();
    const sourceAlive=difference(sourceBefore,sample(materialA)),targetAlive=difference(targetBefore,sample(materialB));
    const timings=[];for(let i=0;i<16;i++){const start=performance.now();drawFrame();timings.push(performance.now()-start);}timings.sort((a,b)=>a-b);
    return {gpu:!!compositor.gpu,result,sourceAlive,targetAlive,renderMedianMs:timings[8],renderP95Ms:timings[15]};
  });
  if(metrics.result.some(m=>m.endpointStart>.1||m.endpointEnd>.1||m.nearStart>.2||m.nearEnd>.2||m.maxStep>4))throw new Error('Discontinuous transition: '+JSON.stringify(metrics));
  if(metrics.sourceAlive<1||metrics.targetAlive<1)throw new Error('One material stopped reacting');
  for(const [kind,to] of [['coalesce','dust'],['reshuffle','shards'],['corrode','cells'],['weave','shards']]){
    await page.evaluate(({kind,to})=>{journey.active={from:'field:strata',to:'field:'+to,kind,p:.5,elapsed:3,duration:6,seed:5};drawFrame();},{kind,to});
    await page.locator('#art').screenshot({path:`output/playwright/transition-${kind}.png`});
  }
  await page.evaluate(()=>{paused=false;journey.reset('field:strata');materialStyle='strata';});
  await page.locator('#modeImage').click();await page.waitForFunction(()=>!journey.active);
  if(await page.evaluate(()=>journey.current)!=='image:strata')throw new Error('Observation modes did not transition');
  await page.setViewportSize({width:390,height:844});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw new Error('Mobile overflow');
  if(errors.length)throw new Error(errors.join('; '));
  return {...metrics,queuedSelections:true,familyControls:true,modeTransition:true,errors};
}
