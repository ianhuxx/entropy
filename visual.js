'use strict';
const $ = id => document.getElementById(id);
const W = 360, H = 360, TAU = Math.PI * 2;
const cvs = $('art'), displayCtx = cvs.getContext('2d', { alpha: false });
let ctx=displayCtx;
const makeCanvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const feedback = makeCanvas(), fx = feedback.getContext('2d');
const photo = makeCanvas(), px = photo.getContext('2d', { willReadFrequently: true });
const photoNext = makeCanvas(), nx = photoNext.getContext('2d', { willReadFrequently: true });
const photoView = makeCanvas(), vx = photoView.getContext('2d', { willReadFrequently: true });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, p) => a + (b - a) * p;
const smooth = p => (p = clamp(p), p * p * (3 - 2 * p));
const hash = n => { const x = Math.sin(n * 127.1 + 78.233) * 43758.5453; return x - Math.floor(x); };
const rgba = (a, opacity = 1) => `rgba(${a[0]},${a[1]},${a[2]},${clamp(opacity)})`;
const controls = {};
for (const id of ['stress', 'erosion', 'memory', 'response', 'punch', 'detail', 'evolution', 'flow']) {
  controls[id] = Number($(id).value) / 100;
  $(id).oninput = () => { controls[id] = Number($(id).value) / 100; $(id + 'Val').textContent = $(id).value;
    if(id==='response'&&attackNode)attackNode.port.postMessage({type:'sensitivity',value:controls.response}); };
}
const palettes = {
  OXIDE: { bg: '#090a09', white: [220,216,200], mid: [114,118,112], accent: [207,77,38] },
  ISOTOPE: { bg: '#07100e', white: [194,210,197], mid: [64,98,86], accent: [194,230,82] },
  ULTRAVIOLET: { bg: '#0d0b15', white: [206,193,217], mid: [98,75,118], accent: [225,105,69] },
  PRISMATIC: { bg: '#070b0e', white: [222,224,231], mid: [38,121,140], accent: [235,91,165] },
  PHOSPHOR: { bg: '#070b09', white: [208,230,218], mid: [49,116,91], accent: [144,237,126] }
};
const paletteNames=Object.keys(palettes);
const rgbHex=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const copyPalette=p=>({bg:typeof p.bg==='string'?rgbHex(p.bg):p.bg.slice(),white:p.white.slice(),mid:p.mid.slice(),accent:p.accent.slice()});
let livePalette=copyPalette(palettes.OXIDE),paletteFrom=copyPalette(palettes.OXIDE),paletteTarget=copyPalette(palettes.OXIDE);
let paletteProgress=1,colorMode='fixed',colorFade=6,colorNoise=.12,colorDriftTime=0,monochromeMix=0,monochromeFrom=0;
let spectralSpread=.28,photoSourceColor=0;
function destinationPalette(name){
  const p=copyPalette(palettes[name]);
  if(colorMode==='mono')for(const key of ['bg','white','mid','accent']){const c=p[key],l=c[0]*.21+c[1]*.72+c[2]*.07;p[key]=[l,l,l];}
  return p;
}
function choosePalette(name){
  theme=name;paletteFrom=copyPalette(livePalette);paletteTarget=destinationPalette(name);paletteProgress=0;monochromeFrom=monochromeMix;colorDriftTime=0;renderPalettes();
}
function updatePalette(dt){
  paletteProgress=clamp(paletteProgress+dt/colorFade);const blend=smooth(paletteProgress);
  monochromeMix=mix(monochromeFrom,colorMode==='mono'?1:0,blend);
  for(const key of ['bg','white','mid','accent'])livePalette[key]=paletteFrom[key].map((v,i)=>mix(v,paletteTarget[key][i],blend));
  if(colorMode==='drift'){
    colorDriftTime+=dt;if(colorDriftTime>colorFade+18)choosePalette(paletteNames[(paletteNames.indexOf(theme)+1)%paletteNames.length]);
  }
  if(frame%4===0)document.documentElement.style.setProperty('--accent',rgba(livePalette.accent));
}
function paletteNow(){return {...livePalette,bg:rgba(livePalette.bg)};}
function pigment(p,index){
  const time=clock*.35,whole=Math.floor(time),a=smooth(time-whole),n=mix(hash(index*19+whole),hash(index*19+whole+1),a);
  const amount=colorNoise*Math.max(0,n-.35)*1.15;
  return p.white.map((c,i)=>mix(c,p.accent[i],amount));
}
$('colorMode').onchange=()=>{colorMode=$('colorMode').value;choosePalette(theme);};
$('colorFade').oninput=()=>{colorFade=Number($('colorFade').value);$('colorFadeVal').textContent=colorFade+' s';};
$('colorNoise').oninput=()=>{colorNoise=Number($('colorNoise').value)/100;$('colorNoiseVal').textContent=$('colorNoise').value;};
$('spectralSpread').oninput=()=>{spectralSpread=Number($('spectralSpread').value)/100;$('spectralSpreadVal').textContent=$('spectralSpread').value;};
$('photoSourceColor').oninput=()=>{photoSourceColor=Number($('photoSourceColor').value)/100;$('photoSourceColorVal').textContent=$('photoSourceColor').value;};
let theme = 'OXIDE', mode = 'field', frame = 0, clock = 0, last = performance.now();
let materialStyle='strata',cycleStyles=true,styleBlend=1,artFamily='mineral';
let familyStyles=EntropyTransitions.families.mineral.styles.slice(),transitionMethod='auto',transitionDuration=6;
const journey=new EntropyTransitions.Journey('field:strata');
const compositor=new EntropyTransitions.Compositor(W,H);
const materialEngine=new EntropyMaterials.Renderer(W,H);
const materialA=makeCanvas(),materialB=makeCanvas(),materialACtx=materialA.getContext('2d'),materialBCtx=materialB.getContext('2d');
const styleNames=['strata','dust','cells','shards',...EntropyMaterials.names];
const styleDescriptions={strata:'Fine layered lines, folds and persistent faults.',dust:'A volume of luminous stippled particles; light is carried by density.',cells:'Porous, ink-like islands with dark cavities and granular boundaries.',shards:'Broken mineral plates: solid facets, gaps and displaced mosaics.',...Object.fromEntries(Object.entries(EntropyMaterials.catalog).map(([key,item])=>[key,item.description]))};
for(const [key,item] of Object.entries(EntropyMaterials.catalog)){
  $('materialStyle').add(new Option(item.label,key));
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=key;label.append(input,document.createTextNode(' '+key[0].toUpperCase()+key.slice(1)));$('materialMembers').append(label);
}
function requestMaterial(nextMode,style){
  if(!familyStyles.includes(style))return;
  const preferred=EntropyTransitions.families[artFamily]?.route||'auto';
  journey.request(nextMode+':'+style,{kind:transitionMethod,preferred,duration:transitionDuration});
  materialStyle=journey.target.split(':')[1];styleBlend=journey.progress;updateJourneyUI();
}
function chooseStyle(style){requestMaterial(mode,style);drawFrame();}
function nextMaterial(){
  if(familyStyles.length<2)return;
  const latest=(journey.pending?.to||journey.target).split(':')[1],i=familyStyles.indexOf(latest);
  requestMaterial(mode,familyStyles[(i+1)%familyStyles.length]);
}
function updateJourneyUI(){
  const active=journey.active;
  $('materialStyle').value=(journey.pending?.to||journey.target).split(':')[1];
  $('styleDescription').textContent=styleDescriptions[materialStyle];
  if(active){const phase=EntropyTransitions.phases[active.kind][Math.min(2,Math.floor(active.p*3))];
    $('journeyLabel').textContent=active.from.split(':')[1].toUpperCase()+' → '+active.to.split(':')[1].toUpperCase()+' / '+phase;
  }else $('journeyLabel').textContent=materialStyle.toUpperCase()+' / SETTLED';
  $('journeyQueue').textContent=journey.pending?'Next: '+journey.pending.to.replace(':',' / ').toUpperCase():paused&&active?'Resume visual to continue':'';
  $('journeyMeter').style.width=journey.progress*100+'%';
}
function syncFamily(){
  $('familyDescription').textContent=EntropyTransitions.families[artFamily]?.description||'Your own set. Only checked materials take part in the journey.';
  for(const box of $('materialMembers').querySelectorAll('input'))box.checked=familyStyles.includes(box.value);
  for(const option of $('materialStyle').options)option.disabled=!familyStyles.includes(option.value);
  $('nextMaterial').disabled=familyStyles.length<2;
  const intended=(journey.pending?.to||journey.target).split(':')[1];
  if(!familyStyles.includes(intended))requestMaterial(mode,familyStyles[0]);
  updateJourneyUI();
}
$('materialStyle').onchange=()=>chooseStyle($('materialStyle').value);
$('styleCycle').onchange=()=>{cycleStyles=$('styleCycle').checked;};
$('artFamily').onchange=()=>{artFamily=$('artFamily').value;if(EntropyTransitions.families[artFamily])familyStyles=EntropyTransitions.families[artFamily].styles.slice();syncFamily();};
for(const box of $('materialMembers').querySelectorAll('input'))box.onchange=()=>{
  const selected=Array.from($('materialMembers').querySelectorAll('input:checked'),el=>el.value);
  if(!selected.length){box.checked=true;return;}
  familyStyles=selected;artFamily='custom';$('artFamily').value='custom';syncFamily();
};
$('nextMaterial').onclick=()=>{markStudyCustom();nextMaterial();};
$('transitionMethod').onchange=()=>{transitionMethod=$('transitionMethod').value;};
$('transitionDuration').oninput=()=>{transitionDuration=Number($('transitionDuration').value);$('transitionDurationVal').textContent=transitionDuration+' s';};
let paused = false, hold = matchMedia('(prefers-reduced-motion: reduce)').matches;
let sourceType = 'demo', demo = new EntropySignal.Demo();
const features = { bass: 0, mid: 0, high: 0, loud: 0, stress: 0, entropy: 0, kick: 0, snare: 0, hat: 0 };
const counts = { kick: 0, snare: 0, hat: 0 };
let faults = [], motes = [], kicks = [], impactX = .48, impactY = .51, tearY = .5;
const shapes = ['STRATA', 'APERTURE', 'RIFT', 'BRAID', 'ARCHIPELAGO'];
let epoch = 0, passage = 0, morph = 0, forcedPassage = false;
let genome = makeGenome(0), nextGenome = makeGenome(1);
function makeGenome(n) {
  return { type: n % shapes.length, seed: n * 17 + 41, angle: (hash(n + 2) - .5) * .42,
    fold: .8 + hash(n + 37) * .5, bias: (hash(n + 89) - .5) * 22 };
}
// Small reaction-diffusion field: audio deposits matter; fixed simulation ticks.
const N = 64, SIZE = N * N;
let u = new Float32Array(SIZE), v = new Float32Array(SIZE), nu = new Float32Array(SIZE), nv = new Float32Array(SIZE), rdTime = 0;
function seedMatter(clear = true) {
  if (clear) { u.fill(1); v.fill(0); }
  for (let j = 0; j < 7; j++) deposit(.22 + hash(epoch * 13 + j) * .56, .22 + hash(j * 5 + epoch + 90) * .56, 3 + j % 3);
}
function deposit(x, y, radius) {
  const cx = Math.round(x * N), cy = Math.round(y * N);
  for (let yy = Math.max(1, cy - radius); yy < Math.min(N - 1, cy + radius); yy++)
    for (let xx = Math.max(1, cx - radius); xx < Math.min(N - 1, cx + radius); xx++) {
      const k = yy * N + xx; if ((xx-cx)**2 + (yy-cy)**2 < radius*radius) { u[k] = .48; v[k] = .42; }
    }
}
function rdStep() {
  const feed = .029 + features.mid * .008 + morph * .003, kill = .058 + features.entropy * .004;
  for (let y = 1; y < N-1; y++) for (let x = 1; x < N-1; x++) {
    const k = y*N+x, a = u[k], b = v[k], reaction = a*b*b;
    const lap = arr => .2*(arr[k-1]+arr[k+1]+arr[k-N]+arr[k+N])+.05*(arr[k-N-1]+arr[k-N+1]+arr[k+N-1]+arr[k+N+1])-arr[k];
    nu[k] = clamp(a + .17*lap(u) - reaction + feed*(1-a));
    nv[k] = clamp(b + .09*lap(v) + reaction - (feed+kill)*b);
  }
  [u, nu] = [nu, u]; [v, nv] = [nv, v];
}
seedMatter();
function fieldAt(x, y) { return v[clamp(Math.floor(y/H*N), 0, N-1)*N + clamp(Math.floor(x/W*N), 0, N-1)]; }
function trigger(kind, strength) {
  if (strength <= .02) return;
  counts[kind]++;
  const power = strength * (.28 + controls.punch * 1.3);
  features[kind] = Math.max(features[kind], power);
  if (kind === 'kick') {
    // Nearby hits grow the same fault region; they do not relocate every pixel.
    impactX = .4 + .16 * Math.sin(clock * .24); impactY = .46 + .16 * Math.cos(clock * .19);
    kicks.push({ x: impactX*W, y: impactY*H, age: 0, born: clock, power });
    if (kicks.length > 6) kicks.shift();
    deposit(impactX, impactY, 3);
  } else if (kind === 'snare') {
    tearY = .28 + hash(counts.snare + epoch * 7) * .44;
    faults.push({ x: impactX, y: tearY, dir: counts.snare % 2 ? 1 : -1, power, age: 0, life: 1.5 + controls.memory * 4 });
    if (faults.length > 10) faults.shift();
    if (imageReady) scarPhoto(power);
  }
  const amount = kind === 'hat' ? Math.round(5 + controls.detail * 15) : kind === 'snare' ? 16 : 5;
  for (let i = 0; i < amount; i++) {
    const seed = counts[kind] * 89 + i * 17;
    const q = hash(seed), s = (hash(seed+13)-.5)*1.8;
    const p = materialPoint(q, s);
    motes.push({ x: p.x, y: p.y, vx: (hash(seed+4)-.5) * (kind === 'snare' ? 95 : 30),
      vy: -8-hash(seed+23)*38, age: 0, life: .12+hash(seed+8)*(.2+controls.memory*.7),
      power: strength, accent: i%7===0, size: kind==='hat' ? .6+controls.detail : 1.2 });
  }
  if (motes.length > 250) motes.splice(0, motes.length-250);
}
function advancePassage(dt) {
  if (!hold || forcedPassage) {
    const speed = forcedPassage ? .38 : (1 / mix(70, 12, controls.evolution)) * (.55 + features.loud*.55 + features.stress*.28);
    passage += dt * speed;
    if (passage >= 1) {
      passage %= 1; epoch++; genome = nextGenome; nextGenome = makeGenome(epoch+1); forcedPassage = false;
      seedMatter(false); if (imageReady) evolvePhoto();
      if(cycleStyles&&!journey.active&&!journey.pending)nextMaterial();
    }
  }
  morph = smooth((passage-.15)/.8);
}
function update(dt, elapsed = dt) {
  clock += dt; // Wall time continues for file and microphone as well as demo.
  updatePalette(dt);
  const input = window.resonance?.readFixture?.() ?? readSignal(dt);
  for (const key of ['bass','mid','high','loud']) {
    const target = clamp(input[key]);
    // Frequency balance is a slow material control, never the impact envelope.
    const tau = target > features[key] ? .22 : .7;
    features[key] += (target - features[key]) * (1 - Math.exp(-dt/tau));
  }
  window.resonance?.update(elapsed, input, features, window.resonance?.fixtureMs?.() ?? performance.now());
  for (const kind of ['kick','snare','hat']) {
    features[kind] *= Math.exp(-dt / ({kick:.13,snare:.065,hat:.04}[kind]));
    if(!input.hits)trigger(kind, input.events[kind]);
  }
  if(input.hits)for(const hit of input.hits)trigger(hit.kind,hit.strength);
  features.stress += ((features.bass*.7 + features.loud*.24)*controls.stress*controls.flow-features.stress)*dt*.8;
  features.entropy += ((features.high*.7*controls.flow+features.snare*.15)*controls.erosion-features.entropy)*dt*.8;
  for (const f of faults) f.age += dt;
  faults = faults.filter(f => f.age < f.life);
  for (const k of kicks) k.age = clock-k.born;
  kicks = kicks.filter(k => k.age < .65);
  for (const p of motes) { p.age += dt; p.x += p.vx*dt; p.y += p.vy*dt; p.vy += dt*13; }
  motes = motes.filter(p => p.age < p.life);
  advancePassage(dt);
  rdTime += dt;
  while (rdTime > 1/30) { for (let i=0;i<3;i++) rdStep(); rdTime -= 1/30; }
  if (imageReady) { photoTick += dt; if (photoTick > .12) { evolveSurface(); photoTick = 0; } }
  if(photoPrevious){photoRebuildProgress=clamp(photoRebuildProgress+dt/2.8);if(photoRebuildProgress===1)photoPrevious=null;}
}
function shapePoint(g, q, s) {
  const t = clock*.13, a = q*TAU, fold = g.fold, wobble = Math.sin(q*5.2+t*.24)*7;
  let x, y;
  switch (g.type) {
    case 0: // Retain the oblique, finely layered v1 material.
      x = 26+q*308;
      y = H*(.69-.43*q)+H*.10*Math.sin(q*5.2-.55+t*.2)+(62+40*Math.sin(q*3.8+.3)+20*Math.cos(q*8.2))*s
        +17*Math.sin(s*3.4+q*4.8+t*.6)*(1-Math.abs(s)*.37); break;
    case 1: { // A folded aperture opens within the sheet.
      const r = 88+s*39 + 15*Math.sin(a*3+t*.3+s*1.4)*fold;
      x = 180+Math.cos(a)*r*1.13; y = 178+Math.sin(a)*r*.85 + s*14*Math.cos(a*2+t*.4); break;
    }
    case 2: { // A torn architectural seam with an asymmetrical negative space.
      const side = s < 0 ? -1 : 1;
      x = 178+side*(15+Math.abs(s)*84)+Math.sin(q*4.4+s*2+t*.3)*30;
      y = 38+q*270+Math.sin(s*3+q*5+t*.3)*28;
      x += side*Math.sin(q*Math.PI)*17*fold; break;
    }
    case 3: { // Folds crossing in depth, rather than a fixed wave silhouette.
      const angle = q*Math.PI*2.1 + s*.7;
      x = 42+q*276+Math.sin(angle)*s*31;
      y = 180+Math.cos(angle+t*.25)*64*fold+s*43*(.5+.5*Math.sin(angle)); break;
    }
    default: { // Three related islands reuse one continuous material parameterization.
      const island = Math.min(2,Math.floor(q*3)), local = q*3-island, angle=local*TAU;
      const r=30+s*15+6*Math.sin(angle*3+t*.2);
      x=[109,230,170][island]+Math.cos(angle)*r*(1.4+island*.15);
      y=[113,166,260][island]+Math.sin(angle)*r*.8+s*11; break;
    }
  }
  const dx=x-180, dy=y-180, angle=g.angle+Math.sin(clock*.035+g.seed)*.08;
  return { x:180+dx*Math.cos(angle)-dy*Math.sin(angle), y:180+dx*Math.sin(angle)+dy*Math.cos(angle)+g.bias+wobble*.15 };
}
function materialPoint(q,s) {
  const a = shapePoint(genome,q,s), b=shapePoint(nextGenome,q,s);
  return {x:mix(a.x,b.x,morph), y:mix(a.y,b.y,morph)};
}
function kickStrain(){
  const hit=kicks[kicks.length-1];if(!hit)return 0;
  // A fast contraction followed by an elastic rebound: distinguish the hit
  // from a sustained bass level, with no full-frame strobe.
  return hit.age<.025 ? -.075*hit.power : .15*hit.power*Math.exp(-(hit.age-.025)/.105);
}
function displaced(p, q, s) {
  let x=p.x, y=p.y;
  const matter=fieldAt(x,y);
  y += (matter-.1)*13*(.4+features.mid*controls.flow);
  x += Math.sin(q*9+s*5+clock*.3)*features.mid*controls.flow*7;
  const scale=1+kickStrain();
  x=180+(x-180)*scale; y=180+(y-180)*scale;
  x+=Math.sign(y-tearY*H)*features.snare*17;
  for(const k of kicks) {
    const dx=x-k.x, dy=y-k.y, d=Math.hypot(dx,dy)+1;
    const wave=Math.exp(-(((d-k.age*330)/32)**2))*Math.exp(-k.age*6)*k.power*17;
    x+=dx/d*wave; y+=dy/d*wave;
  }
  for(const f of faults) {
    const edge=f.y*H+(x-W*f.x)*f.dir*.22, distance=y-edge;
    if(Math.abs(distance)<40) {
      const strength=(1-f.age/f.life)**2;
      x+=Math.sign(distance)*f.dir*(6+f.power*16)*strength*Math.exp(-Math.abs(distance)/30);
      y+=f.dir*strength*3;
    }
  }
  return {x,y,matter};
}
function background() { ctx.fillStyle=rgba(livePalette.bg);ctx.fillRect(0,0,W,H); }
function drawExpanded(style,image=null){
  return materialEngine.render(style,ctx,{image,clock,epoch,morph,formA:genome.type,formB:nextGenome.type,features,palette:paletteNow(),strain:kickStrain(),tear:tearY,spread:spectralSpread,mono:monochromeMix,point:materialPoint,displace:displaced});
}
function drawField(style=materialStyle){
  if(drawExpanded(style))return;
  if(style==='dust')return drawDust();
  if(style==='cells')return drawCells();
  if(style==='shards')return drawShards();
  drawStrata();
}
const dustPoints=Array.from({length:6700},(_,i)=>({q:hash(i*13+4),s:(hash(i*31+10)-.5)*2,depth:.2+.8*hash(i*3),tint:hash(i+9)}));
function drawDust(){
  const pal=paletteNow(),paths=Array.from({length:32},()=>new Path2D());
  // Batch similar pigment marks into 32 paths. All 6,700 particles retain
  // their own position and response, without thousands of paint calls.
  for(let i=0;i<dustPoints.length;i++){
    const {q,s,depth,tint}=dustPoints[i],p=displaced(materialPoint(q,s),q,s);
    const wander=1.3+features.hat*controls.detail*3;
    p.x+=Math.sin(clock*.17+i)*wander;p.y+=Math.cos(clock*.12+i*.6)*wander;
    const bin=Math.min(15,Math.floor((depth-.2)/.8*16)),color=tint<.04+colorNoise*.17?1:0;
    const radius=.35+depth*.65+features.kick*.12,path=paths[color*16+bin];
    path.moveTo(p.x+radius,p.y);path.arc(p.x,p.y,radius,0,TAU);
  }
  for(let tint=0;tint<2;tint++)for(let bin=0;bin<16;bin++){
    const depth=.2+.8*(bin+.5)/16;ctx.fillStyle=rgba(tint?pal.accent:pal.white,.18+depth*.61);ctx.fill(paths[tint*16+bin]);
  }
}
function drawCells(){
  const pal=paletteNow(),centers=[];
  for(let i=0;i<7;i++){
    const p=materialPoint((i+.5)/7,Math.sin(i*4+clock*.06)*.6);
    centers.push({...p,r:mix(23+hash(i+genome.seed)*22,23+hash(i+nextGenome.seed)*22,morph)});
  }
  for(let y=37;y<318;y+=3)for(let x=19;x<342;x+=3){
    let density=0;
    for(const p of centers)density+=p.r*p.r/((x-p.x)**2+(y-p.y)**2+35);
    const matter=fieldAt(x,y),grain=hash(x*9+y*71);
    density+=matter*.6+(grain-.5)*.12;
    if(density<1.05||density>9.5)continue;
    const p=displaced({x,y},x/W,(y-180)/180);
    const edge=density<1.27,light=density<2.1?.75:density<4.6?.42:.16;
    const color=edge&&grain<.4+colorNoise*.4?pal.accent:pal.white;
    ctx.fillStyle=rgba(color,light+features.kick*.12);ctx.fillRect(p.x,p.y,3.1,3.1);
    if(grain>.94){ctx.fillStyle=rgba(livePalette.bg,.9);ctx.fillRect(p.x,p.y,1.3,1.3);}
  }
}
function drawShards(){
  const pal=paletteNow();
  for(let row=0;row<19;row++)for(let col=0;col<34;col++){
    const seed=row*83+col*19;if(hash(seed)>.94)continue;
    const q=col/34,s=(row/19-.5)*2;
    const points=[[q,s],[q+.027,s+.012],[q+.029,s+.094],[q-.003,s+.083]].map(([a,b])=>displaced(materialPoint(a,b),a,b));
    const cx=points.reduce((n,p)=>n+p.x,0)/4,cy=points.reduce((n,p)=>n+p.y,0)/4;
    if(points.some(p=>Math.hypot(p.x-cx,p.y-cy)>32))continue;
    const gap=.78+hash(seed+6)*.15;
    ctx.beginPath();points.forEach((p,i)=>{const x=cx+(p.x-cx)*gap,y=cy+(p.y-cy)*gap;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();
    ctx.fillStyle=rgba(hash(seed+5)<.07+colorNoise*.2?pal.accent:pal.white,.2+hash(seed+37)*.62);ctx.fill();
    ctx.strokeStyle=rgba(pal.white,.16+features.hat*.15);ctx.lineWidth=.35;ctx.stroke();
  }
}
function drawStrata() {
  const pal=paletteNow();
  for(let j=0;j<120;j++) {
    const s=(j-59.5)/60;
    ctx.beginPath(); let previous=null;
    for(let i=0;i<=144;i++) {
      const q=i/144, p=displaced(materialPoint(q,s),q,s);
      const split=genome.type===4&&morph<.5&&i%48===0;
    const erosion=controls.erosion*features.high*controls.flow;
      const gap=hash(j*331+i*.2+Math.floor(clock*2))>1-erosion*.10 && Math.abs(s)>.4;
      if(gap) { previous=null;continue; }
      if(!previous||split||Math.hypot(p.x-previous.x,p.y-previous.y)>32)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      previous=p;
    }
    const accent=j%23===0;
    ctx.strokeStyle=rgba(accent?pal.accent:pigment(pal,j), .15+(1-Math.abs(s))**2*.48+features.kick*.13+features.hat*controls.detail*.09);
    ctx.lineWidth=j%16===0?1.05:.53+features.kick*.11;
    ctx.stroke();
  }
  // Grain travels with the specimen, including the morph, rather than a fixed screen region.
  for(let i=0;i<650;i++) {
    const q=hash(i*17+10),s=(hash(i*31)-.5)*2.25,p=displaced(materialPoint(q,s),q,s);
    if(hash(i+61)>.28+p.matter*.6)continue;
    ctx.fillStyle=rgba(hash(i+3)<.035+colorNoise*.35?pal.accent:pal.white,.10+hash(i+40)*.24);
    ctx.fillRect(p.x,p.y,.65+features.hat*.9,.55);
  }
}
let imageReady=false, photoOriginal=null, photoPixels=null, photoTick=0, photoVersion=0,photoPrevious=null,photoRebuildProgress=1;
const imageOutput=vx.createImageData(W,H);
function prepareImage(img,blendFromCurrent=false) {
  let previous=null;
  if(blendFromCurrent&&photoPixels){previous=photoPixels.data.slice();if(photoPrevious){const t=EntropyTransitions.ease(photoRebuildProgress);for(let k=0;k<previous.length;k++)if(k%4!==3)previous[k]=mix(photoPrevious[k],previous[k],t);}}
  px.fillStyle='#090a09';px.fillRect(0,0,W,H);
  const scale=Math.max(W/img.width,H/img.height),w=img.width*scale,h=img.height*scale;
  px.drawImage(img,(W-w)/2,(H-h)/2,w,h);
  const data=px.getImageData(0,0,W,H);
  photoOriginal=new Uint8ClampedArray(data.data);photoPixels=data;photoPrevious=previous;photoRebuildProgress=previous?0:1;
  px.putImageData(data,0,0);imageReady=true;photoVersion++;
}
function scarPhoto(power) {
  // Persistent edits use the last material, not a fresh copy of the uploaded photo.
  nx.clearRect(0,0,W,H);nx.drawImage(photo,0,0);
  const y=Math.floor(tearY*H),height=4+Math.floor(power*9),shift=(counts.snare%2?1:-1)*(3+power*8);
  nx.drawImage(photo,0,y,W,height,shift,y,W,height);
  px.clearRect(0,0,W,H);px.drawImage(photoNext,0,0);photoPixels=px.getImageData(0,0,W,H);
}
function evolveSurface() {
  if(hold)return;
  const data=photoPixels.data;
  // Actual thresholded segment sorting, alternating direction through the passage.
  const vertical=(epoch%2)===1, line=Math.floor(hash(frame+epoch*43)*W),low=48+epoch%3*12,high=221;
  let start=-1;
  const pixelIndex=i=>(vertical?i*W+line:line*W+i)*4;
  for(let i=0;i<=W;i++) {
    const at=i<W?pixelIndex(i):0,value=i<W?data[at]*.21+data[at+1]*.72+data[at+2]*.07:0;
    if(value>low&&value<high) {if(start<0)start=i;}
    else if(start>=0) {
      if(i-start>3) {
        const values=[];for(let k=start;k<i;k++){const at=pixelIndex(k);values.push([data[at],data[at+1],data[at+2]]);}
        const lum=c=>c[0]*.21+c[1]*.72+c[2]*.07;values.sort((a,b)=>(lum(a)-lum(b))*(epoch%3===0?-1:1));
        for(let k=start;k<i;k++){const at=pixelIndex(k);for(let c=0;c<3;c++)data[at+c]=values[k-start][c];}
      }
      start=-1;
    }
  }
  px.putImageData(photoPixels,0,0);
}
function evolvePhoto() {
  const previous=photoPixels.data.slice(),blend=EntropyTransitions.ease(photoRebuildProgress);
  if(photoPrevious)for(let k=0;k<previous.length;k++)if(k%4!==3)previous[k]=mix(photoPrevious[k],previous[k],blend);
  photoPrevious=previous;photoRebuildProgress=0;
  // Carry the changed photograph into the next composition as offset, rotated plates.
  nx.fillStyle='#090a09';nx.fillRect(0,0,W,H);
  nx.save();nx.translate(180,180);nx.rotate((hash(epoch+5)-.5)*.32);nx.scale(1.015,1.015);nx.drawImage(photo,-180,-180);nx.restore();
  const vertical=epoch%2===0;
  for(let i=0;i<5;i++) {
    const offset=(hash(epoch*7+i)-.5)*24;
    if(vertical) nx.drawImage(photo,i*72,0,72,H,i*72,offset,72,H);
    else nx.drawImage(photo,0,i*72,W,72,offset,i*72,W,72);
  }
  px.drawImage(photoNext,0,0);photoPixels=px.getImageData(0,0,W,H);photoVersion++;
}
function preparePhotoFrame() {
  if(!imageReady)return;
  const pal=paletteNow(),base=photoPixels.data,d=imageOutput.data,rebuild=EntropyTransitions.ease(photoRebuildProgress);
  const amount=Math.sin(morph*Math.PI)*.75, angle=Math.sin(clock*.028)*.13+(epoch+morph)*.11;
  const ca=Math.cos(angle),sa=Math.sin(angle),kick=1+kickStrain();
  const type=genome.type;
  for(let y=0;y<H;y++) {
    let shift=0;
    for(const f of faults) {const dy=Math.abs(y-f.y*H);if(dy<35)shift+=f.dir*f.power*25*(1-f.age/f.life)**2*(1-dy/35);}
    for(let x=0;x<W;x++) {
      const dx=(x-180)/kick,dy=(y-180)/kick;
      let xx=dx*ca-dy*sa,yy=dx*sa+dy*ca;
      const radius=Math.hypot(xx,yy),a=Math.atan2(yy,xx);
      // New compositions are derived from the user's own pixels, not a static filter stack.
      if(type===1) {xx+=Math.cos(a)*Math.sin(radius*.025+clock*.12)*amount*24;yy+=Math.sin(a)*amount*20;}
      if(type===2)xx+=Math.sign(xx)*amount*25+Math.sin(yy*.02)*amount*18;
      if(type===3)xx+=Math.sin(yy*.025+clock*.12)*amount*36;
      if(type===4){xx+=Math.sin(Math.floor(yy/62)*7+epoch)*amount*35;yy+=Math.cos(Math.floor(xx/70)*5+epoch)*amount*25;}
      xx+=shift+Math.sign(y-tearY*H)*features.snare*19+Math.sin(y*.025+clock*.22)*features.stress*8;
      yy+=Math.sin(x*.03+clock*.11)*features.mid*controls.flow*6;
      const sx=Math.round(clamp(xx+180,0,W-1)),sy=Math.round(clamp(yy+180,0,H-1));
      const sourceIndex=(sy*W+sx)*4,edgeIndex=(sy*W+Math.min(W-1,sx+1))*4;
      let red=base[sourceIndex],green=base[sourceIndex+1],blue=base[sourceIndex+2];
      let edgeValue=base[edgeIndex]*.21+base[edgeIndex+1]*.72+base[edgeIndex+2]*.07;
      if(photoPrevious){red=mix(photoPrevious[sourceIndex],red,rebuild);green=mix(photoPrevious[sourceIndex+1],green,rebuild);blue=mix(photoPrevious[sourceIndex+2],blue,rebuild);edgeValue=mix(photoPrevious[edgeIndex]*.21+photoPrevious[edgeIndex+1]*.72+photoPrevious[edgeIndex+2]*.07,edgeValue,rebuild);}
      let value=clamp((red*.21+green*.72+blue*.07-14)*1.12,0,255);
      const edge=Math.abs(value-clamp((edgeValue-14)*1.12,0,255));
      value*=.92+features.kick*.14;
      const tile=(Math.floor(x/6)*13+Math.floor(y/6)*7+Math.floor(clock*.7))%19;
      const ink=clamp(edge/100*controls.detail*(.15+features.hat*.8)+features.snare*.06+colorNoise*(tile>14?.20:.018));
      const k=(y*W+x)*4;
      const retain=photoSourceColor*(1-monochromeMix);
      for(let c=0;c<3;c++)d[k+c]=clamp(mix(value*pal.white[c]/255*(1-ink)+pal.accent[c]*ink,(c===0?red:c===1?green:blue)*(1+features.kick*.1),retain),0,255);
      d[k+3]=255;
    }
  }
  vx.putImageData(imageOutput,0,0);
}
function drawImage(style=materialStyle){
  if(!imageReady){drawField(style);return;}
  if(drawExpanded(style,photoView))return;
  if(style==='strata')ctx.drawImage(photoView,0,0);else drawPhotoMaterial(imageOutput.data,paletteNow(),style);
}
function drawPhotoMaterial(data,pal,style){
  const step=style==='dust'?3:style==='cells'?9:10;
  for(let y=36;y<319;y+=step)for(let x=18;x<342;x+=step){
    const seed=x*17+y*61,k=(y*W+x)*4;
    const brightness=(data[k]+data[k+1]+data[k+2])/765;
    if(brightness<.055)continue;
    const accent=hash(seed)<colorNoise*.3;
    ctx.fillStyle=accent?rgba(pal.accent,.65):`rgb(${data[k]},${data[k+1]},${data[k+2]})`;
    if(style==='dust'){
      const radius=.3+Math.sqrt(brightness)*1.25;
      ctx.beginPath();ctx.arc(x+(hash(seed+7)-.5)*2,y+(hash(seed+3)-.5)*2,radius,0,TAU);ctx.fill();
    }else if(style==='cells'){
      const radius=1+brightness*5;
      ctx.beginPath();ctx.ellipse(x+(Math.floor(y/step)%2)*3,y,radius,radius*(.6+hash(seed+3)*.55),hash(seed)*Math.PI,0,TAU);ctx.fill();
      if(brightness>.6){ctx.fillStyle=rgba(livePalette.bg,.85);ctx.beginPath();ctx.arc(x,y,radius*.35,0,TAU);ctx.fill();}
    }else{
      const cut=2+hash(seed+3)*4,shift=features.snare*Math.sin(y)*3;
      ctx.beginPath();ctx.moveTo(x+shift,y+1);ctx.lineTo(x+step-1+shift,y+cut);ctx.lineTo(x+step-cut+shift,y+step-1);ctx.lineTo(x+1+shift,y+step-2);ctx.closePath();ctx.fill();
    }
  }
}
function drawImpacts() {
  const pal=paletteNow();
  for(const f of faults) {
    if(f.age>.24)continue;
    const a=(1-f.age/.24)*f.power;
    ctx.fillStyle=rgba(pal.accent,a*.65);ctx.fillRect(40,f.y*H,150+f.power*45,.6+a*1.2);
    ctx.fillStyle=rgba(pal.white,a*.65);ctx.fillRect(45,f.y*H+4,70,.65);
  }
  for(const p of motes) {
    ctx.fillStyle=rgba(p.accent?pal.accent:pal.white,(1-p.age/p.life)*p.power*(.3+controls.detail*.7));
    ctx.fillRect(p.x,p.y,p.size+(features.hat*3),p.size);
  }
}
function renderMaterial(key,target){
  const [sourceMode,style]=key.split(':');
  target.clearRect(0,0,W,H);target.save();target.beginPath();target.rect(17,34,W-34,H-76);target.clip();
  const previous=ctx;ctx=target;
  try{if(sourceMode==='field')drawField(style);else drawImage(style);}finally{ctx=previous;target.restore();}
}
function drawFrame() {
  ctx=displayCtx;
  background();
  ctx.save();ctx.beginPath();ctx.rect(17,34,W-34,H-76);ctx.clip();
  const active=journey.active;
  if((active?[active.from,active.to]:[journey.current]).some(key=>key.startsWith('image:')))preparePhotoFrame();
  if(active){
    renderMaterial(active.from,materialACtx);renderMaterial(active.to,materialBCtx);
    ctx.drawImage(compositor.compose(materialA,materialB,{...active,accent:livePalette.accent}),0,0);
  }else{renderMaterial(journey.current,materialACtx);ctx.drawImage(materialA,0,0);}
  if(controls.memory>.05) {
    ctx.save();ctx.globalAlpha=controls.memory*.13;ctx.globalCompositeOperation='screen';
    ctx.drawImage(feedback,-.4,-.25);ctx.restore();
  }
  drawImpacts();ctx.restore();fx.clearRect(0,0,W,H);fx.drawImage(cvs,0,0);
  const pal=paletteNow();ctx.strokeStyle=rgba(pal.white,.19);ctx.lineWidth=.5;ctx.strokeRect(14.5,16.5,W-29,H-39);
  ctx.fillStyle=rgba(pal.white,.48);ctx.font='8px monospace';ctx.textAlign='left';ctx.fillText('EN / '+String(epoch+1).padStart(3,'0'),22,29);
  ctx.textAlign='right';ctx.fillText(materialStyle.toUpperCase()+' / '+shapes[genome.type],W-23,29);ctx.textAlign='left';
  ctx.fillStyle=rgba(pal.accent,.8);ctx.fillRect(22,H-34,12+passage*45,1.2);
  ctx.fillStyle=rgba(pal.white,.42);ctx.font='7px monospace';ctx.fillText('MATERIAL IN TRANSIT',84,H-31);
  ctx.textAlign='right';ctx.fillText(clock.toFixed(1).padStart(6,'0'),W-23,H-31);ctx.textAlign='left';
  window.resonance?.present?.();
}
function updateUI() {
  updateJourneyUI();
  $('frameTag').textContent=`${paused?'PAUSED':hold?'FORM HELD':'LIVING'} / ${String(epoch+1).padStart(3,'0')}`;
  for(const key of ['bass','mid','high'])$(key+'Meter').style.width=(features[key]*100)+'%';
  for(const key of ['kick','snare','hat']) {const el=$(key+'Hit');el.classList.toggle('hit',features[key]>.15);el.querySelector('b').textContent=String(counts[key]).padStart(3,'0');}
  $('epochName').textContent=String(epoch+1).padStart(2,'0')+' / '+shapes[genome.type];
  $('epochNext').textContent='→ '+shapes[nextGenome.type];$('epochMeter').style.width=passage*100+'%';
}
function loop(t) {
  const wallDt=Math.max(0,(t-last)/1000);
  const elapsed=clamp(wallDt,.001,.15),dt=Math.min(.05,elapsed);last=t;
  if(!paused&&!document.hidden){
    const live=window.resonance;
    if(live?.fixedFrame)live.fixedFrame(elapsed);
    else {
      const start=live?performance.now():0;
      frame++;update(dt,wallDt);journey.tick(elapsed);
      materialStyle=journey.target.split(':')[1];styleBlend=journey.progress;drawFrame();
      if(frame%4===0)updateUI();
      live?.didRender?.(start);
    }
  }
  requestAnimationFrame(loop);
}
function resetMaterial() {
  faults=[];kicks=[];motes=[];epoch=0;passage=0;morph=0;clock=0;forcedPassage=false;
  genome=makeGenome(0);nextGenome=makeGenome(1);seedMatter();fx.clearRect(0,0,W,H);
  for(const k of Object.keys(features))features[k]=0;
  for(const k of Object.keys(counts))counts[k]=0;
  if(photoOriginal){photoPixels=px.createImageData(W,H);photoPixels.data.set(photoOriginal);px.putImageData(photoPixels,0,0);photoVersion=0;}
  const intended=(journey.pending?.to||journey.target).split(':')[1];materialStyle=familyStyles.includes(intended)?intended:familyStyles[0];
  photoPrevious=null;photoRebuildProgress=1;photoTick=0;journey.reset(mode+':'+materialStyle);styleBlend=1;resetSignal();drawFrame();updateUI();
}
function modeSet(value) {
  mode=value;$('modeField').classList.toggle('active',mode==='field');$('modeImage').classList.toggle('active',mode==='image');
  $('modeField').setAttribute('aria-pressed',mode==='field');$('modeImage').setAttribute('aria-pressed',mode==='image');
  $('artTitle').textContent=mode==='field'?'FIELD / LIVING TOPOLOGY':'IMAGE / ACCUMULATED MEMORY';
  $('artText').textContent=mode==='field'?'A layered specimen opens, folds, fractures, and reforms. Each drum leaves a different trace.':'Your photograph becomes new material: sorted, displaced, and recomposed across successive passages.';
  requestMaterial(mode,(journey.pending?.to||journey.target).split(':')[1]);drawFrame();
}
function renderPalettes() {
  $('palettes').replaceChildren();
  for(const [name,p] of Object.entries(palettes)) {
    const b=document.createElement('button');b.className='palette'+(theme===name?' active':'');b.setAttribute('aria-pressed',theme===name);
    b.innerHTML=`<div class="swatches"><i style="background:${p.bg}"></i><i style="background:rgb(${p.white})"></i><i style="background:rgb(${p.mid})"></i><i style="background:rgb(${p.accent})"></i></div><span>${name}</span>`;
    b.onclick=()=>choosePalette(name);$('palettes').append(b);
  }
}
let audioCtx, analyser, detector, bins, timeData, playerNode, micNode, micStream;
let attackNode=null,attackReady=null,attackQueue=[],attackGeneration=0;
let sourceRequest=0, photoRequest=0, photoWasUploaded=false;
let currentAsset='botanical',studySerial=0;
const library=[{id:'botanical',name:'Botanical',description:'The original botanical study.',url:window.ENTROPY_SAMPLE_IMAGE},...(window.ENTROPY_LIBRARY||[])];
const studies={
  original:{family:'mineral',style:'strata',mode:'field',palette:'OXIDE',color:'fixed',spread:28,retain:0,transition:'auto',note:'The original layered specimen, with a curated mineral cycle.'},
  discharge:{family:'discharge',style:'arc',mode:'field',palette:'PHOSPHOR',color:'mono',spread:18,retain:0,transition:'reshuffle',note:'Electrical faults, charged cores and scan fragments. Try the snare and kick buttons.'},
  afterimage:{family:'spectral',style:'echo',mode:'image',asset:'fossil-mask',palette:'OXIDE',color:'mono',spread:18,retain:0,transition:'weave',note:'A mineral mask erodes into drifting double exposures and signal traces.'},
  negative:{family:'geology',style:'relief',mode:'image',asset:'prism-terrain',palette:'OXIDE',color:'mono',spread:0,retain:0,transition:'corrode',note:'Frosted terraces and grain turn the terrain into an etched mineral negative.'},
  prismatic:{family:'geology',style:'prism',mode:'image',asset:'prism-terrain',palette:'PRISMATIC',color:'fixed',spread:72,retain:62,transition:'coalesce',note:'Reflective folds, spectral bands and dark ravines, retaining the source pigments.'}
};
function markStudyCustom(){studySerial++;$('artStudy').value='custom';$('studyDescription').textContent='Your own combination of source, material, family and color.';}
function updateLibrarySelection(){for(const button of $('sourceLibrary').children)button.setAttribute('aria-pressed',button.dataset.asset===currentAsset);}
function loadLibraryAsset(id,enterImage=true){
  const asset=library.find(a=>a.id===id);if(!asset)return Promise.resolve(false);
  const request=++photoRequest;
  return new Promise(resolve=>{const img=new Image();
    img.onload=()=>{if(request!==photoRequest){resolve(false);return;}photoWasUploaded=false;currentAsset=id;prepareImage(img,imageReady);updateLibrarySelection();$('photoMessage').textContent=asset.name+' · '+asset.description;if(enterImage)modeSet('image');resolve(true);};
    img.onerror=()=>{if(request===photoRequest)$('photoMessage').textContent='Could not load this study · previous image retained';resolve(false);};img.src=asset.url;
  });
}
async function applyStudy(id){
  if(!Object.hasOwn(studies,id))return;const spec=studies[id],request=++studySerial;
  $('artStudy').value=id;$('studyDescription').textContent=spec.note;
  if(spec.asset){if(!await loadLibraryAsset(spec.asset,false)||request!==studySerial)return;}
  else if(imageReady)photoRequest++; // Supersede pending choices, but let the first source finish loading.
  artFamily=spec.family;familyStyles=EntropyTransitions.families[artFamily].styles.slice();$('artFamily').value=artFamily;
  transitionMethod=spec.transition;$('transitionMethod').value=transitionMethod;
  spectralSpread=spec.spread/100;$('spectralSpread').value=spec.spread;$('spectralSpreadVal').textContent=spec.spread;
  photoSourceColor=spec.retain/100;$('photoSourceColor').value=spec.retain;$('photoSourceColorVal').textContent=spec.retain;
  colorMode=spec.color;$('colorMode').value=colorMode;choosePalette(spec.palette);
  requestMaterial(spec.mode,spec.style);modeSet(spec.mode);syncFamily();
}
for(const asset of library){
  const button=document.createElement('button');button.className='source-card';button.dataset.asset=asset.id;button.setAttribute('aria-label','Load '+asset.name);
  const img=new Image();img.src=asset.url;img.alt=asset.name;const label=document.createElement('span');label.textContent=asset.name.toUpperCase();button.append(img,label);
  button.onclick=()=>{markStudyCustom();loadLibraryAsset(asset.id);};$('sourceLibrary').append(button);
}
$('artStudy').onchange=()=>{$('artStudy').value==='custom'?markStudyCustom():applyStudy($('artStudy').value);};
for(const id of ['artFamily','materialMembers','materialStyle','transitionMethod','colorMode','spectralSpread','photoSourceColor','palettes'])$(id).addEventListener(id==='palettes'?'click':'change',markStudyCustom);
updateLibrarySelection();
const player=$('player');
function resetSignal(){demo=new EntropySignal.Demo();if(detector)detector.reset();attackQueue=[];attackGeneration++;if(attackNode)attackNode.port.postMessage({type:'reset',generation:attackGeneration});}
function readSignal(dt) {
  if(sourceType==='demo')return demo.process(dt);
  const empty={bass:0,mid:0,high:0,loud:0,events:{kick:0,snare:0,hat:0}};
  if(!analyser||audioCtx.state!=='running'||(sourceType==='file'&&(player.paused||player.ended)))return empty;
  analyser.getFloatFrequencyData(bins);analyser.getFloatTimeDomainData(timeData);
  let sum=0;for(const n of timeData)sum+=n*n;
  const state=detector.process(bins,Math.sqrt(sum/timeData.length),dt,controls.response);
  if(attackNode){state.hits=attackQueue.filter(hit=>audioCtx.currentTime-hit.contextTime<.2);attackQueue=[];state.events={kick:0,snare:0,hat:0};}
  return state;
}
async function ensureAudio() {
  if(!audioCtx) {
    audioCtx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    analyser=audioCtx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=0;
    bins=new Float32Array(analyser.frequencyBinCount);timeData=new Float32Array(analyser.fftSize);
    detector=new EntropySignal.Detector(audioCtx.sampleRate,analyser.fftSize);
  }
  if(audioCtx.state==='suspended')await audioCtx.resume();
  if(!attackReady)attackReady=(async()=>{
    if(!audioCtx.audioWorklet)return;
    // A data module also works from file://, where Chrome rejects blob:null modules.
    const url='data:text/javascript;base64,'+btoa(String.fromCharCode(...new TextEncoder().encode(EntropyTransient.workletSource)));
    try{
      await audioCtx.audioWorklet.addModule(url);
      attackNode=new AudioWorkletNode(audioCtx,'entropy-attacks');
      attackNode.connect(audioCtx.destination); // Processor output is silent; mic is never monitored.
      attackNode.port.onmessage=({data})=>{
        if(data.generation!==attackGeneration||sourceType==='demo'||sourceType==='none'||paused||document.hidden)return;
        for(const hit of data.events)attackQueue.push({...hit,contextTime:data.contextTime});
        if(attackQueue.length>64)attackQueue.splice(0,attackQueue.length-64);
      };
      attackNode.port.postMessage({type:'sensitivity',value:controls.response});
    }catch(e){console.info('Audio worklet unavailable; using spectral transient fallback.',e.message);}
  })();
  await attackReady;
}
function stopMic() {
  if(micNode){micNode.disconnect();micNode=null;}
  if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
}
function selectSource(type,message) {
  sourceType=type;resetSignal();
  $('demo').classList.toggle('on',type==='demo');$('mic').classList.toggle('on',type==='mic');
  $('statusCaption').textContent=type==='demo'?'DEMO CLOCK / 126 BPM':type==='mic'?'MIC INPUT':type==='file'?'LOCAL AUDIO':'NO SIGNAL';
  $('sourceMessage').textContent=message;
  $('analysisMode').textContent=type==='demo'?'Independent attacks + slow EQ motion · demo':attackNode?'PCM ATTACKS / separate slow EQ path':'Spectral attack fallback / separate slow EQ motion';
  $('liveDot').style.background=type==='demo'?'#8b9479':'#d06b45';
}
function startDemo() {
  sourceRequest++;stopMic();player.pause();selectSource('demo','126 BPM · kick, snare, ghost notes & hats (silent)');
}
$('demo').onclick=startDemo;
$('mic').onclick=async()=>{
  const request=++sourceRequest;
  try {
    await ensureAudio();if(request!==sourceRequest)return;
    $('sourceMessage').textContent='Waiting for microphone permission…';
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(request!==sourceRequest){stream.getTracks().forEach(t=>t.stop());return;}
    stopMic();player.pause();micStream=stream;micNode=audioCtx.createMediaStreamSource(stream);micNode.connect(analyser);if(attackNode)micNode.connect(attackNode);
    selectSource('mic','Microphone active · local analysis only');
    for(const track of stream.getTracks())track.onended=()=>{if(sourceType==='mic'){stopMic();selectSource('none','Microphone disconnected · select a source');}};
  }catch(e){if(request===sourceRequest)$('sourceMessage').textContent='Microphone unavailable: '+e.message+' · current source retained';}
};
$('audioFile').onchange=function(){
  const file=this.files[0];this.value='';if(file)return playLocalFile(file);
};
async function playLocalFile(file, repeatStudy=false){
  const request=++sourceRequest;
  try {
    await ensureAudio();if(request!==sourceRequest)return;
    stopMic();player.pause();
    if(player.dataset.blob)URL.revokeObjectURL(player.dataset.blob);
    player.loop=repeatStudy;player.dataset.study=repeatStudy?'1':'0';
    player.dataset.blob=URL.createObjectURL(file);player.src=player.dataset.blob;player.style.display='block';
    if(!playerNode){playerNode=audioCtx.createMediaElementSource(player);playerNode.connect(analyser);playerNode.connect(audioCtx.destination);if(attackNode)playerNode.connect(attackNode);}
    selectSource('file',file.name);await player.play();
    if(request!==sourceRequest&&sourceType!=='file')player.pause();
  }catch(e){if(request===sourceRequest){selectSource('none','Cannot play local audio: '+e.message+' · select Demo or another file');}}
}
player.addEventListener('play',async()=>{
  if(sourceType!=='file'){sourceRequest++;stopMic();selectSource('file','Local audio playback');}
  await ensureAudio();
});
player.addEventListener('seeking',resetSignal);
player.addEventListener('ended',()=>{$('sourceMessage').textContent='Playback finished · replay or choose another source';});
player.addEventListener('error',()=>{if(sourceType==='file')selectSource('none','Audio format unavailable · choose another file or Demo');});
$('photoFile').onchange=function(){
  const file=this.files[0];this.value='';if(!file)return;
  markStudyCustom();
  const request=++photoRequest,url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);if(request!==photoRequest)return;photoWasUploaded=true;currentAsset='uploaded';prepareImage(img,imageReady);updateLibrarySelection();modeSet('image');$('photoMessage').textContent=file.name+' · evolves locally in your browser';};
  img.onerror=()=>{URL.revokeObjectURL(url);if(request===photoRequest)$('photoMessage').textContent='Unsupported image · previous image retained';};img.src=url;
};
$('modeField').onclick=()=>{markStudyCustom();modeSet('field');};$('modeImage').onclick=()=>{markStudyCustom();modeSet('image');};
$('next').onclick=()=>{forcedPassage=true;passage=Math.max(passage,.16);};
$('hold').onclick=()=>{hold=!hold;forcedPassage=false;$('hold').setAttribute('aria-pressed',hold);$('hold').textContent=hold?'RESUME EVOLUTION':'HOLD FORM';updateUI();};
$('pause').onclick=()=>{paused=!paused;$('pause').setAttribute('aria-pressed',paused);$('pause').textContent=paused?'RESUME VISUAL':'PAUSE VISUAL';if(!paused)resetSignal();updateUI();};
$('testKick').onclick=()=>trigger('kick',1);$('testSnare').onclick=()=>trigger('snare',1);$('testHat').onclick=()=>trigger('hat',1);
$('reset').onclick=resetMaterial;
$('export').onclick=()=>{
  const a=document.createElement('a');a.href=cvs.toDataURL('image/png');a.download=`entropy_v2_${mode}_${String(epoch+1).padStart(3,'0')}_${frame}.png`;a.click();
};
window.addEventListener('pagehide',()=>{stopMic();if(player.dataset.blob)URL.revokeObjectURL(player.dataset.blob);});
document.addEventListener('visibilitychange',()=>{last=performance.now();resetSignal();});
renderPalettes();syncFamily();modeSet('field');
if(hold){$('hold').setAttribute('aria-pressed','true');$('hold').textContent='RESUME EVOLUTION';controls.punch=.35;$('punch').value=35;$('punchVal').textContent=35;}
loadLibraryAsset('botanical',false).then(()=>{const initialStudy=new URLSearchParams(location.search).get('study');if(initialStudy&&Object.hasOwn(studies,initialStudy)&&studySerial===0)applyStudy(initialStudy);});
updateUI();requestAnimationFrame(loop);
