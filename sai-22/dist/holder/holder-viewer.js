const css = new URL('./holder-viewer.css', import.meta.url).href;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rad=d=>d*Math.PI/180;
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const axis=(x,y,z,a)=>[Math.cos(a/2),x*Math.sin(a/2),y*Math.sin(a/2),z*Math.sin(a/2)];
const norm=q=>{const l=Math.hypot(...q)||1;return q.map(x=>x/l)};
const matrix=q=>{let [w,x,y,z]=q;return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1]};
const slerp=(a,b,t)=>{if(a.reduce((s,x,i)=>s+x*b[i],0)<0)b=b.map(x=>-x);return norm(a.map((x,i)=>x+(b[i]-x)*t));};
const defaultQ=()=>mul(axis(1,0,0,rad(58)),axis(0,0,1,rad(-27)));
const make=(tag,cls,parent)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(parent)parent.append(el);return el};

class SAIHolderViewer extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:'open'});
    this.q=defaultQ();
    this.target=this.q;
    this.zoom=1;
    this.zoomTarget=1;
    this.spin=null;
    this.stickAmount=0;
    this.stickTarget=0;
    this.mode='3d';
    this.pointers=new Map();
    this.raf=0;
    this.last=0;
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)');
  }
  connectedCallback(){
    if(this.ready) return;
    this.ready=true;
    this.shadowRoot.innerHTML=`<link rel="stylesheet" href="${css}"><section class="viewer" aria-label="Interactive incense holder"><div class="toolbar"><div class="modes" role="group" aria-label="View mode"><button data-mode="3d" aria-pressed="true">3D</button><button data-mode="photo" aria-pressed="false">Photo</button></div><span class="index">FORM / INCENSE HOLDER</span></div><div class="stage" tabindex="0" role="group" aria-label="Rotate holder with drag or arrow keys. Use plus and minus to zoom."><div class="ground"></div><div class="space"><div class="model"></div></div><div class="photo" hidden><img alt="Incense holder photograph"></div><div class="hint">DRAG TO ROTATE · SCROLL TO ZOOM</div></div><div class="bottom"><button class="stick-toggle" aria-pressed="false">Remove stick <span>↗</span></button><div class="controls" role="group" aria-label="Camera controls"><button data-action="out" aria-label="Zoom out">−</button><button data-action="in" aria-label="Zoom in">+</button><button data-action="reset" aria-label="Reset view">↺</button></div></div><span class="sr" aria-live="polite"></span></section>`;
    this.stage=this.shadowRoot.querySelector('.stage');
    this.space=this.shadowRoot.querySelector('.space');
    this.model=this.shadowRoot.querySelector('.model');
    this.photo=this.shadowRoot.querySelector('.photo');
    this.hint=this.shadowRoot.querySelector('.hint');
    this.controls=this.shadowRoot.querySelector('.controls');
    this.stickBtn=this.shadowRoot.querySelector('.stick-toggle');
    const photo=this.getAttribute('photo');
    if(photo) this.photo.querySelector('img').src=photo;
    else this.shadowRoot.querySelector('[data-mode="photo"]').hidden=true;
    this.build();
    this.smoking=true;
    this.smokeBtn=document.createElement('button');
    this.smokeBtn.className='vapor';this.smokeBtn.textContent='Smoke';
    this.smokeBtn.hidden=true;this.smokeBtn.setAttribute('aria-pressed','true');
    this.stage.append(this.smokeBtn);
    this.smokeBtn.onpointerdown=e=>e.stopPropagation();
    this.smokeBtn.onclick=()=>{this.smoking=!this.smoking;this.smokeBtn.setAttribute('aria-pressed',String(this.smoking));this.draw()};
    this.dataset.renderer='loading';
    import('./steel.js').then(({createHolder})=>{
     if(!this.isConnected)return;
     this.engine=createHolder(this);
     this.space.hidden=true;this.engine.canvas.hidden=this.mode!=='3d';
     this.smokeBtn.hidden=this.mode!=='3d'||!!this.stickTarget;
     this.dataset.renderer='three';
     if(!this.reduce.matches&&!this.stickTarget&&!this.pointers.size){
       this.stickAmount=.55;this.q=mul(axis(0,1,0,-.26),this.target);this.animate();
     }
     this.draw();
    }).catch(e=>{this.dataset.renderer='css';console.warn('Holder fallback',e)});
    this.shadowRoot.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>this.setMode(b.dataset.mode));
    this.shadowRoot.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>this.action(b.dataset.action));
    this.stickBtn.onclick=()=>this.setStick(!this.stickTarget);
    this.stage.addEventListener('pointerdown',this.down);
    this.stage.addEventListener('pointermove',this.move);
    for(const event of ['pointerup','pointercancel','lostpointercapture']) this.stage.addEventListener(event,this.up);
    this.stage.addEventListener('wheel',this.wheel,{passive:false});
    this.stage.addEventListener('keydown',this.key);
    this.ro=new ResizeObserver(()=>this.resize());
    this.ro.observe(this.stage);
    this.resize();
    this.draw();
  }
  disconnectedCallback(){
    this.engine?.dispose();this.engine=null;this.ro?.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf=0;
    this.pointers.clear();
    this.ready=false;
  }
  face(parent,cls,w,h,x,y,z,rx=0,ry=0,rz=0){
    const el=make('div',`face ${cls}`,parent);
    Object.assign(el.style,{width:`${w}px`,height:`${h}px`,transform:`translate3d(${x-w/2}px,${y-h/2}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`});
    return el;
  }
  build(){
    const outerL=500, outerW=82, outerH=30, radius=outerW/2;
    const innerL=435, innerW=56, innerD=12;
    const blockL=88, blockW=82, blockH=58;
    const model=this.model;

    // outer base
    this.face(model,'base-top',outerL,outerW,0,0,outerH/2);
    this.face(model,'base-bottom',outerL,outerW,0,0,-outerH/2,180);
    this.face(model,'outer-side',outerL,outerH,0,-outerW/2,0,90);
    this.face(model,'outer-side',outerL,outerH,0,outerW/2,0,-90);
    this.face(model,'outer-side',outerW,outerH,-outerL/2,0,0,0,-90,0);
    this.face(model,'end-face',outerW,outerH,outerL/2,0,0,0,90,0);

    // cavity
    const cavityX=45;
    this.face(model,'inner-floor',innerL,innerW,cavityX,0,outerH/2-innerD);
    this.face(model,'inner-side',innerL,innerD,cavityX,-innerW/2,outerH/2-innerD/2,90);
    this.face(model,'inner-side',innerL,innerD,cavityX,innerW/2,outerH/2-innerD/2,-90);
    this.face(model,'inner-side',innerW,innerD,cavityX+innerL/2,0,outerH/2-innerD/2,0,90,0);

    // front block with hole
    const bx=-outerL/2 + blockL/2 + 8;
    const bz=outerH/2 + blockH/2;
    this.face(model,'block-top',blockL,blockW,bx,0,bz);
    this.face(model,'block-side',blockL,blockH,bx,-blockW/2,outerH/2+blockH/2,90);
    this.face(model,'block-side',blockL,blockH,bx,blockW/2,outerH/2+blockH/2,-90);
    this.face(model,'block-front',blockW,blockH,bx-blockL/2,0,outerH/2+blockH/2,0,-90);
    this.face(model,'block-front',blockW,blockH,bx+blockL/2,0,outerH/2+blockH/2,0,90);
    this.face(model,'block-side',blockL,blockW,bx,0,outerH+blockH,180);
    const hole=make('div','face hole-rim',model);
    Object.assign(hole.style,{width:'18px',height:'18px',borderRadius:'50%',transform:`translate3d(${bx-6}px,${-9}px,${outerH+blockH-2}px)`});
    const holeInner=make('div','face hole-rim',model);
    Object.assign(holeInner.style,{width:'10px',height:'10px',borderRadius:'50%',background:'#b9b9be',border:'none',transform:`translate3d(${bx-2}px,${-5}px,${outerH+blockH-5}px)`});

    // stick + smoke group
    this.stickGroup=make('div','stick',model);
    this.stickLength=350;
    const stickLength=this.stickLength;
    const stickRadius=3.2;
    const sideH=stickRadius*2*Math.tan(Math.PI/6);
    for(let j=0;j<6;j++){
      const a=j*60;
      const side=make('div','stick-side',this.stickGroup);
      Object.assign(side.style,{width:`${stickLength}px`,height:`${sideH}px`,transform:`translate3d(${-stickLength*0.1}px,${-sideH/2}px,0) rotateX(${a}deg) translateZ(${stickRadius}px)`});
    }
    const end=this.face(this.stickGroup,'stick-end',stickRadius*2,stickRadius*2,-stickLength*0.1,0,0,0,-90);
    const tip=this.face(this.stickGroup,'stick-tip',8,8,stickLength*0.9,0,0,0,90);
    tip.style.boxShadow='0 0 12px rgba(255,245,230,.30)';

    this.smoke=make('div','smoke',model);
    this.smoke.innerHTML='<span style="transform:translate3d(0,0,0) scale(.86) rotate(12deg)"></span><span style="transform:translate3d(12px,-28px,0) scale(.62) rotate(-6deg)"></span><span style="transform:translate3d(-5px,-55px,0) scale(.48) rotate(10deg)"></span>';
    Object.assign(this.smoke.style,{width:'54px',height:'106px'});
  }
  resize(){
    this.engine?.resize();
    const r=this.stage.getBoundingClientRect();
    this.fit=Math.min(r.width/740,r.height/430);
    this.draw();
  }
  draw(){
    if(this.engine){this.engine.draw();return;}
    const scale=(this.fit||0.7)*this.zoom;
    this.model.style.transform=`scale3d(${scale},${scale},${scale}) matrix3d(${matrix(this.q).join(',')})`;

    const t=this.stickAmount;
    const baseX=-172, baseY=-2, baseZ=72;
    const removeX=175, removeY=58, removeZ=24;
    const rotZ=12 + t*66;
    const rotY=-2 + t*18;
    const stickX=baseX + (removeX-baseX)*t;
    const stickY=baseY + (removeY-baseY)*t;
    const stickZ=baseZ + (removeZ-baseZ)*t;
    this.stickGroup.style.transform=`translate3d(${stickX}px,${stickY}px,${stickZ}px) rotateZ(${rotZ}deg) rotateY(${rotY}deg)`;

    const smokeX=156 + t*18;
    const smokeY=-153 + t*26;
    const smokeZ=127 - t*30;
    this.smoke.style.transform=`translate3d(${smokeX}px,${smokeY}px,${smokeZ}px) rotateX(90deg)`;
    this.smoke.style.opacity=String(0.72*(1-t));
  }
  animate=()=>{
    if(this.raf) return;
    this.last=performance.now();
    const step=(now)=>{
      this.raf=0;
      const dt=Math.min(150,now-this.last);
      this.last=now;
      const t=this.reduce.matches?1:1-Math.exp(-dt/34);
      this.zoom+=(this.zoomTarget-this.zoom)*(this.reduce.matches?1:1-Math.exp(-dt/70));
      if(this.spin&&!this.pointers.size&&!this.reduce.matches){
        const v=this.spin;
        const speed=Math.hypot(v.x,v.y);
        if(speed>.00012){
          this.target=norm(mul(axis(v.y/speed,v.x/speed,0,speed*dt),this.target));
          const k=Math.exp(-dt/90);
          v.x*=k;v.y*=k;
        } else this.spin=null;
      }
      this.q=slerp(this.q,this.target,t);
      this.stickAmount+=(this.stickTarget-this.stickAmount)*(this.reduce.matches?1:1-Math.exp(-dt/150));
      this.draw();
      const diff=Math.min(Math.hypot(...this.q.map((x,i)=>x-this.target[i])),Math.hypot(...this.q.map((x,i)=>x+this.target[i])));
      if(diff>.0002 || Math.abs(this.zoomTarget-this.zoom)>.001 || Math.abs(this.stickTarget-this.stickAmount)>.001 || (this.spin&&!this.pointers.size)) this.raf=requestAnimationFrame(step);
      else {
        this.q=this.target; this.zoom=this.zoomTarget; this.stickAmount=this.stickTarget; this.draw();
      }
    };
    this.raf=requestAnimationFrame(step);
  };
  down=(e)=>{if(this.mode!=='3d'||(e.pointerType==='mouse'&&e.button!==0))return;this.spin=null;this.stage.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:performance.now()});this.stage.classList.add('dragging');};
  move=(e)=>{if(!this.pointers.has(e.pointerId)||this.mode!=='3d')return;const old=this.pointers.get(e.pointerId);const others=[...this.pointers.entries()].filter(([k])=>k!==e.pointerId);if(others.length){const o=others[0][1];const before=Math.hypot(old.x-o.x,old.y-o.y),after=Math.hypot(e.clientX-o.x,e.clientY-o.y);if(before>4)this.zoomTarget=clamp(this.zoomTarget*after/before,.7,3.2);this.spin=null;}else{let dx=e.clientX-old.x,dy=e.clientY-old.y;let r=Math.hypot(dx,dy);if(r){const gain=.014;this.target=norm(mul(axis(dy/r,dx/r,0,r*gain),this.target));const dt=Math.max(10,performance.now()-old.t);this.spin={x:clamp(dx*gain/dt,-.006,.006),y:clamp(dy*gain/dt,-.006,.006)};}}this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:performance.now()});this.animate();};
  up=(e)=>{const old=this.pointers.get(e.pointerId);if(!old)return;if(performance.now()-old.t>95||e.type!=='pointerup'||this.reduce.matches)this.spin=null;this.pointers.delete(e.pointerId);if(!this.pointers.size){this.stage.classList.remove('dragging');this.animate();}};
  wheel=(e)=>{if(this.mode!=='3d')return;e.preventDefault();const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?this.stage.clientHeight:1);this.zoomTarget=clamp(this.zoomTarget*Math.exp(-dy*.0021),.7,3.2);this.animate();};
  key=(e)=>{if(this.mode==='photo')return;const actions={'+':'in','=':'in','-':'out',Home:'reset'};if(actions[e.key]){e.preventDefault();this.action(actions[e.key]);return;}const v={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(v){e.preventDefault();this.target=norm(mul(axis(v[0],v[1],0,rad(12)),this.target));this.animate();}};
  action(a){this.spin=null;if(a==='reset'){this.target=defaultQ();this.zoomTarget=1;}else this.zoomTarget=clamp(this.zoomTarget*(a==='in'?1.24:1/1.24),.7,3.2);this.animate();}
  setStick(remove){
    this.stickTarget=remove?1:0;
    this.smokeBtn.hidden=remove||!this.engine;
    this.stickBtn.setAttribute('aria-pressed',String(remove));
    this.stickBtn.innerHTML=remove?'Insert stick <span>↙</span>':'Remove stick <span>↗</span>';
    this.shadowRoot.querySelector('.sr').textContent=remove?'Stick removed':'Stick inserted';
    this.animate();
  }
  setMode(mode){
    if(!['3d','photo'].includes(mode) || (mode==='photo'&&!this.getAttribute('photo'))) return;
    this.mode=mode;
    this.stage.dataset.mode=mode;
    this.spin=null;
    for(const id of this.pointers.keys()) if(this.stage.hasPointerCapture(id)) this.stage.releasePointerCapture(id);
    this.pointers.clear();
    this.stage.classList.remove('dragging');
    this.space.hidden=mode!=='3d'||!!this.engine;
    if(this.engine){this.engine.canvas.hidden=mode!=='3d';this.smokeBtn.hidden=mode!=='3d'||!!this.stickTarget;this.resize();}
    this.photo.hidden=mode!=='photo';
    this.hint.hidden=mode!=='3d';
    this.stickBtn.disabled=mode!=='3d';
    this.controls.querySelectorAll('button').forEach(b=>b.disabled=mode==='photo');
    this.shadowRoot.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    this.shadowRoot.querySelector('.ground').hidden=mode!=='3d';
    this.shadowRoot.querySelector('.sr').textContent=`${mode} view`;
  }
}
if(!customElements.get('sai-holder-viewer')) customElements.define('sai-holder-viewer',SAIHolderViewer);
