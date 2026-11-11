/* Entropy reference studies. Original procedural effects, no reference-image pixels. */
(function(root){
  'use strict';
  const catalog={
    arc:{label:'ARC / electrical fractures',description:'Broken plates, branching discharges and fine sparks. Drum attacks charge the fracture.'},
    raster:{label:'RASTER / signal ghosts',description:'Scan lines, displaced registers and luminous circuitry, with adjustable spectral separation.'},
    echo:{label:'ECHO / eroded afterimage',description:'Hollow silhouettes, drifting double exposures and falling pigment.'},
    relief:{label:'RELIEF / mineral negative',description:'Etched terraces, frosted edges and granular geological relief.'},
    prism:{label:'PRISM / iridescent folds',description:'Sculptural folds with interference bands, dark ravines and metallic highlights.'}
  };
  const names=Object.keys(catalog),hash=n=>{const h=Math.sin(n*127.1+78.233)*43758.5453;return h-Math.floor(h);};
  const fragment=`precision highp float;
    varying vec2 uv;
    uniform sampler2D source;
    uniform int effect;
    uniform float imageMode,time,passage,formA,formB,morph,kick,snare,hat,strain,tear,slow,spread,mono;
    uniform vec3 paper,ink,accent;
    float rnd(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);}
    float fbm(vec2 p){return noise(p)*.57+noise(p*2.07+13.)*.28+noise(p*4.13+31.)*.15;}
    float body(vec2 p,float form){
      float d;
      if(form<.5)d=abs(p.y+p.x*.43+.15*sin(p.x*3.+time*.04))-.28;
      else if(form<1.5)d=abs(length(p*vec2(.96,1.16))-.53)-.2;
      else if(form<2.5)d=max(abs(abs(p.x)-.28)-.2,abs(p.y)-.74);
      else if(form<3.5)d=abs(p.y-.34*sin(p.x*4.+time*.035))-.22;
      else d=min(length((p-vec2(-.35,-.28))*vec2(1.,1.4))-.32,min(length((p-vec2(.36,.02))*vec2(1.2,1.))-.3,length((p-vec2(-.02,.48))*vec2(1.,1.2))-.28));
      return 1.-smoothstep(-.09,.14,d);
    }
    vec2 deform(vec2 p){
      if(imageMode>.5)return p;
      p=(p-.5)/(1.+strain)+.5;
      p.x-=sign(p.y-tear)*snare*.047;
      p.y+=sin(p.x*9.+time*.07)*slow*.018;
      return p;
    }
    float heightAt(vec2 p){
      if(imageMode>.5){
        p=clamp(p,.012,.988);vec3 sample=texture2D(source,p).rgb;
        if(effect==4){
          vec2 d=vec2(2.8/360.,0.);
          sample=sample*.2+(texture2D(source,p+d).rgb+texture2D(source,p-d).rgb+texture2D(source,p+d.yx).rgb+texture2D(source,p-d.yx).rgb)*.2;
        }
        return dot(sample,vec3(.21,.72,.07));
      }
      vec2 xy=(p-.5)*2.,q=xy;
      q+=vec2(fbm(xy*2.+time*.012),fbm(xy*2.+17.-time*.01))*.34;
      float shell=mix(body(xy,formA),body(xy,formB),morph);
      float ridge=.5+.5*sin(q.x*7.+q.y*4.+fbm(q*3.)*5.+passage*.32);
      return shell*(.18+.52*ridge+.3*fbm(q*4.+passage*.07));
    }
    vec3 spectral(float t){
      vec3 rainbow=.52+.48*cos(6.2831853*(vec3(0.,.32,.67)+t));
      vec3 chosen=mix(ink,paper,.45+.4*sin(t*6.2831853));
      chosen=mix(chosen,accent,.28+.23*cos(t*9.));
      return mix(chosen,rainbow,spread*(1.-mono));
    }
    float roundedBox(vec2 p,vec2 b,float r){return length(max(abs(p)-b+r,0.))-r;}
    float burst(vec2 p,float seed){
      float r=length(p),a=atan(p.y,p.x);
      float ray=pow(max(0.,cos(a*(13.+seed)+noise(vec2(a*6.,seed))*7.)),24.);
      return ray*exp(-r*11.)*(1.-smoothstep(.025,.33,r))*.85+exp(-r*r*2000.)*1.4;
    }
    void main(){
      vec2 p=deform(uv),pixel=vec2(1./360.,0.);
      float h=heightAt(p),hx=heightAt(p+pixel),hy=heightAt(p+pixel.yx);
      vec2 grad=vec2(hx-h,hy-h);float edge=length(grad);
      float grain=rnd(floor(uv*360.)),alive=.87+.13*sin(time*.19+uv.y*3.);
      vec3 color=paper;float alpha=0.;
      if(effect==0){
        vec2 cell=floor(p*vec2(15.,21.)),local=fract(p*vec2(15.,21.));
        float tile=rnd(cell),plate=step(.16,local.x)*step(.15,local.y)*step(.29,tile);
        float cracks=pow(max(0.,1.-abs(sin(h*42.+p.x*8.))),9.);
        alpha=plate*h*(.25+tile*.55)+cracks*smoothstep(.12,.42,h)*.75;
        vec2 c1=vec2(.34+.03*sin(time*.08),.53),c2=vec2(.66,.38+.03*cos(time*.07));
        float spark=burst(p-c1,2.)+burst(p-c2,7.);
        spark*=.55+kick*.85+snare;
        float flecks=step(.985,grain)*smoothstep(.18,.45,h)*(.2+hat*.65);
        alpha=clamp(alpha+spark+flecks+edge*1.8,0.,1.);
        color=mix(mix(ink,paper,.68),spectral(p.y*.6),spread*.38);color=mix(color,paper,clamp(spark*2.,0.,1.));
      }else if(effect==1){
        vec2 cell=floor(p*vec2(19.,23.)),local=fract(p*vec2(19.,23.))-.5;
        float tile=rnd(cell),box=abs(roundedBox(local,vec2(.17+.24*tile,.2+.2*rnd(cell+8.)),.04+.15*tile));
        float ring=abs(length(local*vec2(1.,1.3))-(.15+.23*tile));box=mix(box,ring,step(.71,tile));
        float gate=smoothstep(.1,.3,heightAt((cell+.5)/vec2(19.,23.)));
        float wire=(1.-smoothstep(.012,.065,box))*gate;
        float register=1.-smoothstep(.009,.028,abs(roundedBox(fract(p*vec2(9.,31.))-.5,vec2(.42,.2),.04)));
        wire=max(wire,register*smoothstep(.15,.32,h)*.45);
        float scan=.45+.55*pow(.5+.5*sin(p.y*1120.),3.);
        float dx=(.004+spread*.018+snare*.025)*sin(floor(p.y*32.)*7.+time*.2);
        vec3 split=vec3(heightAt(p+vec2(dx,0.)),h,heightAt(p-vec2(dx,0.)));
        vec3 tint=mix(paper,spectral(p.y*1.6+tile*.3),.65);
        color=tint*.9+split*spread*(1.-mono)*.35;
        alpha=imageMode>.5?clamp(edge*6.+h*.48,0.,.95)*scan:max(wire*1.15,h*.15)*scan;
        alpha+=step(.994,grain)*gate*(.2+hat*.6);
      }else if(effect==2){
        float drift=.014+.007*sin(time*.14),ghost=heightAt(p+vec2(drift,-.012));
        float trail=heightAt(p+vec2(-drift,.065+noise(vec2(floor(p.x*75.),1.))*.07));
        float core=smoothstep(.19,.72,h),rim=clamp(abs(ghost-h)*7.+edge*4.,0.,1.);
        float filament=pow(noise(vec2(p.x*170.,p.y*2.+time*.035)),9.);
        alpha=clamp(core*.7+rim*.3+trail*filament*.35,0.,.95)*(.82+grain*.18);
        color=mix(ink,paper,clamp(core*.85+rim*.8,0.,1.));
        color=mix(color,accent,rim*.14*(1.-mono));
      }else if(effect==3){
        float terrace=abs(fract(h*17.)-.5),etch=1.-smoothstep(.025,.13,terrace);
        float frost=pow(clamp(edge*18.,0.,1.),.55);
        alpha=smoothstep(.06,.23,h)*clamp(.24+frost*.6+etch*.35+(grain-.5)*.22,0.,.97);
        color=mix(ink,paper,clamp(.42+frost*.65+etch*.28-h*.18,0.,1.));
        color=mix(color,accent,etch*.08*(1.-mono));
      }else{
        vec3 normal=normalize(vec3(-grad.x*42.,-grad.y*42.,.65));
        float light=max(0.,dot(normal,normalize(vec3(-.55,.6,.8))));
        float reflection=pow(.5+.5*sin(h*17.+normal.x*3.-normal.y*2.+time*.035),5.);
        float sheen=pow(max(0.,dot(reflect(vec3(.35,-.5,-.8),normal),vec3(0.,0.,1.))),9.);
        vec3 bands=spectral(h*mix(1.8,.9,imageMode)+normal.x*.09+time*.006);
        color=bands*(.48+light*.85)+paper*(reflection*.35+sheen*.55);
        if(imageMode>.5)color=mix(color,texture2D(source,p).rgb*1.35+paper*sheen*.3,.58);
        alpha=smoothstep(.045,.19,h)*(.82+.18*light);
      }
      color=mix(color,vec3(dot(color,vec3(.21,.72,.07))),mono);
      alpha=clamp(alpha*alive*(1.+kick*.09),0.,1.);
      gl_FragColor=vec4(clamp(color,0.,1.)*alpha,alpha);
    }`;
  class Renderer{
    constructor(width,height){
      this.width=width;this.height=height;this.canvas=Object.assign(document.createElement('canvas'),{width,height});this.error='';
      this.initialize();this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.gl=null;});this.canvas.addEventListener('webglcontextrestored',()=>this.initialize());
    }
    initialize(){
      try{
        const gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});if(!gl)return;
        const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
        const vs=shader(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}'),fs=shader(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();
        gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));gl.useProgram(program);
        const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
        const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
        this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
        for(const x of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,x,gl.LINEAR);
        for(const x of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,x,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        this.uniforms={};for(const key of ['source','effect','imageMode','time','passage','formA','formB','morph','kick','snare','hat','strain','tear','slow','spread','mono','paper','ink','accent'])this.uniforms[key]=gl.getUniformLocation(program,key);
        gl.uniform1i(this.uniforms.source,0);gl.viewport(0,0,this.width,this.height);this.gl=gl;this.program=program;
      }catch(error){this.error=error.message;this.gl=null;}
    }
    render(name,ctx,s){
      if(!catalog[name])return false;
      const gl=this.gl;
      if(!gl||gl.isContextLost()){this.fallback(name,ctx,s);return true;}
      gl.useProgram(this.program);gl.bindTexture(gl.TEXTURE_2D,this.texture);
      if(s.image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s.image);
      const values={imageMode:s.image?1:0,time:s.clock,passage:s.epoch+s.morph,formA:s.formA,formB:s.formB,morph:s.morph,kick:s.features.kick,snare:s.features.snare,hat:s.features.hat,strain:s.strain,tear:1-s.tear,slow:s.features.stress,spread:s.spread,mono:s.mono};
      gl.uniform1i(this.uniforms.effect,names.indexOf(name));for(const [key,value] of Object.entries(values))gl.uniform1f(this.uniforms[key],value);
      for(const [key,value] of [['paper',s.palette.white],['ink',s.palette.mid],['accent',s.palette.accent]])gl.uniform3fv(this.uniforms[key],value.map(v=>v/255));
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);ctx.drawImage(this.canvas,0,0);return true;
    }
    fallback(name,ctx,s){
      const palette=s.palette,rgba=(c,a)=>`rgba(${c.join(',')},${a})`;
      ctx.save();
      if(s.image){
        if(name==='echo')for(let i=3;i>=0;i--){ctx.globalAlpha=i?.12:.65;ctx.drawImage(s.image,(i-1)*3,i*2);}
        else for(let y=34;y<318;y+=name==='raster'?3:6){ctx.globalAlpha=name==='relief'?.85:.72;const shift=Math.sin(y*.09+s.clock*.2)*(2+s.features.snare*12);ctx.drawImage(s.image,0,y,this.width,2,shift,y,this.width,2);}
        ctx.globalAlpha=1;
      }
      for(let i=0;i<110;i++){
        const q=hash(i+7),v=(hash(i*3)-.5)*1.8,p=s.point(q,v),z=s.displace(p,q,v),r=3+hash(i+17)*14;
        ctx.strokeStyle=rgba(i%7?palette.white:palette.accent,.2+hash(i)*.55);ctx.fillStyle=rgba(i%5?palette.mid:palette.accent,.4);ctx.lineWidth=.6+s.features.hat*.4;
        if(name==='arc'){ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.lineTo(z.x+r*(1+s.features.kick),z.y-r*.5);ctx.lineTo(z.x+r*.5,z.y-r*1.5);ctx.stroke();}
        else if(name==='raster')ctx.strokeRect(z.x,z.y,r,r*.6);
        else if(name==='echo'){ctx.globalAlpha=.35;ctx.fillRect(z.x,z.y,2,r*3);ctx.globalAlpha=1;}
        else if(name==='relief'){ctx.beginPath();ctx.ellipse(z.x,z.y,r,r*.4,.4,0,Math.PI*2);ctx.stroke();}
        else{ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.lineTo(z.x+r,z.y-r*1.5);ctx.lineTo(z.x+r*1.3,z.y+r*.4);ctx.closePath();ctx.fill();ctx.stroke();}
      }
      ctx.restore();
    }
  }
  root.EntropyMaterials={catalog,names,Renderer};
})(window);
