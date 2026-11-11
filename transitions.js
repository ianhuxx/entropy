/* Entropy material journeys: live sources, continuous handoffs, no snapshots. */
(function(root){
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const hash=n=>{const v=Math.sin(n*127.1+78.233)*43758.5453;return v-Math.floor(v);};
  const families={
    sediment:{name:'SEDIMENT',styles:['strata','dust'],description:'Layered matter loosens into dust, then condenses into a new surface.',route:'coalesce'},
    mineral:{name:'MINERAL',styles:['strata','shards','dust'],description:'Folds fracture into mineral plates, rearrange, then settle as sediment.',route:'auto'},
    organic:{name:'ORGANIC',styles:['cells','dust'],description:'Porous cells erode into particulate matter and gradually grow back.',route:'corrode'},
    discharge:{name:'DISCHARGE',styles:['arc','raster','shards'],description:'Electrical fractures resolve into scan registers and broken plates.',route:'reshuffle'},
    spectral:{name:'SPECTRAL',styles:['echo','raster','prism'],description:'Afterimages become signal traces, then gather into iridescent folds.',route:'weave'},
    geology:{name:'GEOLOGY',styles:['relief','prism','dust'],description:'Etched mineral negatives open into reflective terrain and eroded dust.',route:'corrode'},
    complete:{name:'FULL COLLECTION',styles:['strata','dust','cells','shards','arc','raster','echo','relief','prism'],description:'All nine materials, connected by a transition chosen for each pair.',route:'auto'}
  };
  const phases={coalesce:['LOOSEN','DRIFT','CONDENSE'],reshuffle:['UNBIND','RESHUFFLE','REBUILD'],corrode:['ETCH','CORRODE','REGROW'],weave:['UNTHREAD','REFORM','WEAVE']};
  function routeFor(from,to,requested='auto',preferred='auto'){
    if(phases[requested])return requested;if(phases[preferred])return preferred;
    from=from.split(':').pop();to=to.split(':').pop();
    if([from,to].some(s=>s==='echo'||s==='relief'))return 'corrode';
    if([from,to].includes('arc'))return 'reshuffle';
    if([from,to].includes('raster'))return 'weave';
    if(from==='cells'||to==='cells')return 'corrode';
    if(from==='dust'||to==='dust')return 'coalesce';
    if(from==='shards'||to==='shards')return 'reshuffle';return 'weave';
  }
  class Journey{
    constructor(style='strata'){this.current=style;this.active=null;this.pending=null;this.rest=0;this.serial=0;}
    request(to,options={}){
      if(this.active){this.pending=to===this.active.to?null:{to,options};return;}
      if(to===this.current){this.pending=null;return;}
      if(this.rest>0){this.pending={to,options};return;}
      this.start(to,options);
    }
    start(to,options){this.active={from:this.current,to,kind:routeFor(this.current,to,options.kind,options.preferred),duration:Math.max(2,Number(options.duration)||6),elapsed:0,p:0,seed:++this.serial};this.pending=null;}
    tick(dt){
      if(this.active){
        this.active.elapsed+=Math.max(0,dt);this.active.p=clamp(this.active.elapsed/this.active.duration);
        if(this.active.p===1){this.current=this.active.to;this.active=null;this.rest=.35;}
      }else{this.rest=Math.max(0,this.rest-dt);if(this.rest===0&&this.pending){const next=this.pending;this.pending=null;if(next.to!==this.current)this.start(next.to,next.options);}}
    }
    reset(style=this.current){this.current=style;this.active=null;this.pending=null;this.rest=0;}
    get target(){return this.active?this.active.to:this.current;}
    get progress(){return this.active?this.active.p:1;}
  }
  // A cached, continuous field gives the corrosion front spatial structure.
  function noise(x,y,seed){
    const ix=Math.floor(x),iy=Math.floor(y),u=ease(x-ix),v=ease(y-iy);
    return mix(mix(hash(ix+iy*157+seed),hash(ix+1+iy*157+seed),u),mix(hash(ix+(iy+1)*157+seed),hash(ix+1+(iy+1)*157+seed),u),v);
  }
  function reveal(p,field,kind){
    if(p<=0)return 0;if(p>=1)return 1;
    const width=kind==='weave'?.32:.38;
    return ease((p-field*(1-width))/width);
  }
  function createGPU(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
    if(!gl)return null;
    const vertex='attribute vec2 position; varying vec2 uv; void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
    const fragment=`precision highp float;
      varying vec2 uv; uniform sampler2D sourceA; uniform sampler2D sourceB;
      uniform float progress; uniform float seed; uniform int method; uniform vec3 accent;
      float smooth5(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
      float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed*19.3)*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(random(i),random(i+vec2(1.,0.)),f.x),mix(random(i+vec2(0.,1.)),random(i+1.),f.x),f.y);}
      vec4 sampleA(vec2 q){if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return vec4(0.);return texture2D(sourceA,q);}
      vec4 sampleB(vec2 q){if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return vec4(0.);return texture2D(sourceB,q);}
      void main(){
        float p=smooth5(progress),envelope=pow(sin(3.14159265*p),2.);
        vec2 qa=uv,qb=uv;float field=.65*noise(uv*7.)+.25*noise(uv*19.)+.1*noise(uv*43.);
        float blend=p,etch=0.;
        if(method==0){
          vec2 flow=vec2(noise(uv*3.+11.)-.5,noise(uv*3.+39.)-.5);
          flow=flow*.065+(uv-.5)*.045;
          qa=uv-flow*envelope;qb=uv+flow*envelope*.7;
          blend=smooth5((p-field*.35)/.65);
        }else if(method==1){
          vec2 block=floor(uv*10.);
          vec2 offset=vec2(sin(block.y*2.2+seed),cos(block.x*1.8+seed))*.042*envelope;
          qa=uv-offset;qb=uv+offset*.65;
          blend=smooth5((p-field*.28)/.72);
        }else if(method==2){
          blend=smooth5((p-field*.54)/.46);
          vec2 drift=vec2(noise(uv*12.+4.)-.5,noise(uv*12.+19.)-.5)*.012*envelope;
          qa=uv+drift;qb=uv-drift;
          etch=exp(-abs(blend-.5)*15.)*envelope;
        }else{
          float ribbon=.15+.55*(1.-uv.y)+.14*sin(uv.x*9.+uv.y*5.)+field*.15;
          blend=smooth5((p-ribbon*.64)/.36);
          float wave=sin(uv.y*9.+uv.x*3.)*.025*envelope;
          qa=uv+vec2(wave,0.);qb=uv-vec2(wave*.7,0.);
        }
        vec4 a=sampleA(qa),b=sampleB(qb),result=mix(a,b,blend);
        float material=smoothstep(.08,.35,max(max(a.r,a.g),max(b.r,b.g)));
        result.rgb=min(vec3(result.a),result.rgb+accent*etch*material*.06);
        gl_FragColor=result;
      }`;
    function shader(type,text){const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
    try{
      const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();
      gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;gl.useProgram(program);
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      const textures=[0,1].map(i=>{const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);for(const setting of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,setting,gl.CLAMP_TO_EDGE);for(const setting of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,setting,gl.LINEAR);return texture;});
      const locations={};for(const key of ['sourceA','sourceB','progress','seed','method','accent'])locations[key]=gl.getUniformLocation(program,key);
      gl.uniform1i(locations.sourceA,0);gl.uniform1i(locations.sourceB,1);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.viewport(0,0,canvas.width,canvas.height);
      return {render(a,b,t){if(gl.isContextLost())return false;gl.useProgram(program);[a,b].forEach((image,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);});gl.uniform1f(locations.progress,t.p);gl.uniform1f(locations.seed,t.seed);gl.uniform1i(locations.method,['coalesce','reshuffle','corrode','weave'].indexOf(t.kind));gl.uniform3fv(locations.accent,(t.accent||[207,77,38]).map(v=>v/255));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;}};
    }catch{return null;}
  }
  class Compositor{
    constructor(width,height){
      this.w=width;this.h=height;
      const canvas=()=>Object.assign(document.createElement('canvas'),{width,height});
      this.a=canvas();this.b=canvas();this.output=canvas();this.ac=this.a.getContext('2d');this.bc=this.b.getContext('2d');this.ctx=this.output.getContext('2d');
      this.mask=Object.assign(document.createElement('canvas'),{width:120,height:120});this.mc=this.mask.getContext('2d');this.maskData=this.mc.createImageData(120,120);
      this.field=new Float32Array(120*120);this.fieldKey='';
      this.gpuCanvas=canvas();this.gpu=createGPU(this.gpuCanvas);
      this.gpuCanvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.gpu=null;});
      this.gpuCanvas.addEventListener('webglcontextrestored',()=>{this.gpu=createGPU(this.gpuCanvas);});
    }
    makeField(kind,seed){
      const key=kind+seed;if(key===this.fieldKey)return;this.fieldKey=key;
      for(let y=0;y<120;y++)for(let x=0;x<120;x++){
        const n=.65*noise(x/18,y/18,seed)+.25*noise(x/7,y/7,seed+30)+.1*noise(x/3,y/3,seed+91);
        this.field[y*120+x]=kind==='weave'?clamp(.16+.55*y/120+.17*Math.sin(x*.095+y*.04)+n*.16):n;
      }
    }
    compose(from,to,transition){
      const g=this.ctx,p=transition.p;
      g.clearRect(0,0,this.w,this.h);g.globalCompositeOperation='source-over';g.globalAlpha=1;
      if(p<=0){g.drawImage(from,0,0);return this.output;}if(p>=1){g.drawImage(to,0,0);return this.output;}
      if(this.gpu&&this.gpu.render(from,to,transition))return this.gpuCanvas;
      if(transition.kind==='corrode'||transition.kind==='weave')this.masked(from,to,transition);else this.fragments(from,to,transition);
      g.globalCompositeOperation='source-over';g.globalAlpha=1;return this.output;
    }
    masked(from,to,t){
      this.makeField(t.kind,t.seed);const d=this.maskData.data;
      for(let i=0;i<this.field.length;i++){const k=i*4;d[k]=d[k+1]=d[k+2]=255;d[k+3]=Math.round(reveal(t.p,this.field[i],t.kind)*255);}
      this.mc.putImageData(this.maskData,0,0);
      for(const [g,source,operation] of [[this.ac,from,'destination-out'],[this.bc,to,'destination-in']]){
        g.globalCompositeOperation='copy';g.drawImage(source,0,0);g.globalCompositeOperation=operation;g.drawImage(this.mask,0,0,this.w,this.h);g.globalCompositeOperation='source-over';
      }
      this.ctx.drawImage(this.a,0,0);this.ctx.globalCompositeOperation='lighter';this.ctx.drawImage(this.b,0,0);
    }
    fragments(from,to,t){
      // Low-cost fallback for browsers without WebGL: live deformation and
      // density exchange, with the same continuous endpoints.
      const g=this.ctx,p=ease(t.p),travel=Math.sin(Math.PI*p)**2;
      for(const [source,alpha,sign] of [[from,1-p,1],[to,p,-1]]){
        g.save();g.globalCompositeOperation='lighter';g.globalAlpha=alpha;g.translate(this.w/2,this.h/2);
        if(t.kind==='reshuffle')g.rotate(travel*.035*sign);else g.translate(travel*7*sign,-travel*6);
        g.scale(1+travel*.035*sign,1+travel*.035*sign);g.drawImage(source,-this.w/2,-this.h/2);g.restore();
      }
    }
  }
  const api={Journey,Compositor,families,phases,routeFor,reveal,ease};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntropyTransitions=api;
})(typeof window==='undefined'?globalThis:window);
