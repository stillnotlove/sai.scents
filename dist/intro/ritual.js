import {ritual as c} from './config.js';
import {vertex,fragment,resolve} from './plume.js?v=24.1';

function renderer(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,
    depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return null;
  const attrs=gl.getContextAttributes();
  if(!attrs?.alpha||!attrs.premultipliedAlpha)return null;
  gl.clearColor(0,0,0,0);
  gl.disable(gl.BLEND);
  gl.disable(gl.DITHER);
  function link(source){
    const program=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
      const sh=gl.createShader(kind);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh);gl.deleteShader(sh);
    }
    gl.bindAttribLocation(program,0,'xy');
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    return program;
  }
  const program=link(fragment),composite=link(resolve);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const tex=gl.createTexture(),data=new Uint8Array(128*128*4);
  let seed=8247;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.useProgram(program);
  const u=name=>gl.getUniformLocation(program,name);
  for(const name of ['intensity','opacity','turbulence'])gl.uniform1f(u(name),c[name]);
  const time=u('time'),rect=u('rect');
  const fbo=gl.createFramebuffer(),mask=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,mask);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  gl.useProgram(composite);
  gl.uniform1i(gl.getUniformLocation(composite,'mask'),1);
  const stepUV=gl.getUniformLocation(composite,'stepUV');
  let width=0,height=0;
  return {
    size(bounds,cw,ch){
      gl.viewport(0,0,canvas.width,canvas.height);
      if(width!==canvas.width||height!==canvas.height){
        width=canvas.width;height=canvas.height;
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mask,0);
        const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        if(status!==gl.FRAMEBUFFER_COMPLETE)return false;
      }
      gl.useProgram(program);gl.uniform4fv(rect,bounds);
      gl.useProgram(composite);
      const distance=Math.SQRT2*c.smokeBlur;
      gl.uniform2f(stepUV,distance/cw,distance/ch);
      return true;
    },
    draw(t){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.useProgram(program);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(time,t);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(composite);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose(){
      gl.deleteFramebuffer(fbo);gl.deleteTexture(mask);gl.deleteTexture(tex);
      gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteProgram(composite);
    }
  };
}
class Ritual extends HTMLElement{
  connectedCallback(){
    this.abort=new AbortController();
    const opt={signal:this.abort.signal};
    this.photo=this.querySelector('img');
    this.style.setProperty('--light',c.brightness);
    this.style.setProperty('--contrast',c.contrast);
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.t=5.8;this.visible=false;this.failed=false;
    this.motion.onchange=()=>this.sync();
    document.addEventListener('visibilitychange',this.sync,opt);
    window.addEventListener('pagehide',this.stop,opt);
    window.addEventListener('pageshow',this.sync,opt);
    this.resize=new ResizeObserver(this.fit);this.resize.observe(this);
    this.observe=new IntersectionObserver(([entry])=>{
      this.visible=entry.isIntersecting&&entry.intersectionRatio>0;this.sync();
    });
    this.observe.observe(this);
    this.fit();
  }
  fit=()=>{
    const w=this.clientWidth,h=this.clientHeight;
    if(!w||!h)return;
    const s=Math.max(w/c.photoWidth,h/c.photoHeight);
    const dx=w-s*c.photoWidth,dy=h-s*c.photoHeight;
    const fx=dx<-.01?Math.max(0,Math.min(1,(c.mobileAnchor*w-s*c.emberX)/dx)):.5;
    const fy=c.emberY/c.photoHeight;
    this.style.setProperty('--sx',100*fx+'%');
    this.style.setProperty('--sy',100*fy+'%');
    this.style.setProperty('--lens',c.blur*Math.min(1.5,Math.max(.7,s))+'px');
    if(!this.gpu||this.failed)return;
    // The image and smoke share this single object-fit cover transform.
    const x=dx*fx+c.emberX*s,y=dy*fy+c.emberY*s;
    const left=Math.max(0,x-760*s),right=Math.min(w,x+176*s);
    const cw=right-left,ch=y+1;
    const ratio=Math.min(devicePixelRatio||1,1.6,Math.sqrt(c.pixelBudget/(cw*ch)));
    const cv=this.canvas;
    Object.assign(cv.style,{left:left+'px',top:'0',width:cw+'px',height:ch+'px'});
    cv.width=Math.max(1,Math.round(cw*ratio));cv.height=Math.max(1,Math.round(ch*ratio));
    if(!this.gpu.size([(x-left)/s,(y-ch)/s,-cw/s,ch/s],cw,ch)){this.failed=true;this.fallback();return}
    if(this.active())this.gpu.draw(this.t);
  };
  active=()=>this.isConnected&&this.visible&&!document.hidden&&!this.motion.matches&&!this.failed;
  stop=()=>{cancelAnimationFrame(this.raf);this.raf=0;this.last=0;this.due=0};
  tick=now=>{
    this.raf=0;
    if(this.motion.matches){this.fallback();return}
    if(!this.active())return;
    if(now>=(this.due||0)-.5){
      if(this.last)this.t+=Math.min(.1,(now-this.last)/1000)*c.speed;
      this.last=now;this.due=Math.max(now+500/c.maxFPS,(this.due||now)+1000/c.maxFPS);
      this.gpu.draw(this.t);
    }
    this.raf=requestAnimationFrame(this.tick);
  };
  fallback=()=>{
    this.stop();
    if(this.canvas)this.canvas.hidden=true;
    if(this.clean)this.clean.hidden=true;
    this.photo.hidden=false;this.dataset.state='static';
  };
  sync=async()=>{
    if(this.failed||this.motion.matches){this.fallback();return}
    if(!this.active()){this.stop();this.dataset.state='paused';return}
    if(!this.canvas){
      const canvas=this.canvas=document.createElement('canvas');
      canvas.hidden=true;
      canvas.addEventListener('webglcontextlost',()=>{this.failed=true;this.fallback()},{signal:this.abort.signal});
      try{this.gpu=renderer(canvas)}catch(err){console.warn('SAI intro',err)}
      if(!this.gpu){this.failed=true;this.fallback();return}
      const clean=this.clean=new Image();
      clean.alt='';clean.hidden=true;clean.src='/intro/plate.webp';
      this.append(clean,canvas);
      this.ready=clean.decode();
    }
    try{await this.ready}catch{this.failed=true;this.fallback();return}
    if(!this.active()||this.raf)return;
    this.fit();if(this.failed)return;this.photo.hidden=true;this.clean.hidden=this.canvas.hidden=false;
    this.dataset.state='live';this.raf=requestAnimationFrame(this.tick);
  };
  disconnectedCallback(){
    this.motion.onchange=null;this.abort.abort();this.stop();this.observe.disconnect();this.resize.disconnect();
    this.gpu?.dispose();this.canvas?.remove();this.clean?.remove();
    this.canvas=this.gpu=this.clean=null;this.photo.hidden=false;
  }
}
customElements.define('sai-ritual',Ritual);
