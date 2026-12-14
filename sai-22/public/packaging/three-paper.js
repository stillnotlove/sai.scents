import {studio,cards} from '../studio.js';
// Three.js renderer for the existing SAI controller; no changes to product data.
// Three 0.180.0 (MIT), copied from npm at build time. No runtime CDN dependency.
const THREE_URL=new URL('./vendor/three.module.js',import.meta.url).href;
const waitImage=url=>new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(new Error('Cannot load packaging artwork'));i.src=url;});
function random(seed=42){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function noiseCanvas(w,h,seed){const c=canvas(w,h),ctx=c.getContext('2d'),im=ctx.createImageData(w,h),rand=random(seed);for(let p=0;p<im.data.length;p+=4){const v=128+Math.round((rand()+rand()-1)*48);im.data[p]=im.data[p+1]=im.data[p+2]=v;im.data[p+3]=255;}ctx.putImageData(im,0,0);return c;}
// Build a dedicated color/bump texture from the unmodified SVG face.
async function maps(T,inkUrl,ratio,max){
 const w=max,h=Math.round(w/ratio),art=canvas(w,h),ac=art.getContext('2d',{willReadFrequently:true});
 const ink=canvas(w,h),ic=ink.getContext('2d',{willReadFrequently:true});ic.drawImage(await waitImage(inkUrl),0,0,w,h);
 const coverage=ic.getImageData(0,0,w,h),grain=noiseCanvas(w,h,81),gc=grain.getContext('2d'),n=gc.getImageData(0,0,w,h);
 ac.fillStyle='#dddde0';ac.fillRect(0,0,w,h);ac.globalAlpha=.25;ac.drawImage(grain,0,0);ac.globalAlpha=1;ac.drawImage(ink,0,0); // original ink, no noise over it
 for(let i=0;i<n.data.length;i+=4){const exposed=1-coverage.data[i+3]/255;const v=128+(n.data[i]-128)*exposed;n.data[i]=n.data[i+1]=n.data[i+2]=v;}
 gc.putImageData(n,0,0);const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;const bumpMap=new T.CanvasTexture(grain);return {map,bumpMap};
}
async function foilMap(T,url,w,h){const c=canvas(w,h),ctx=c.getContext('2d');ctx.drawImage(await waitImage(url),0,0,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
export async function createPaperRenderer(host,asset){
 const T=await import(host.getAttribute('three-src')||THREE_URL);if(!host.isConnected)throw new Error('Viewer disconnected');
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.max(1.5,Math.min(devicePixelRatio||1,2)));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.setClearColor(0x000000,0);renderer.domElement.className='paper-canvas';renderer.domElement.setAttribute('aria-hidden','true');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,12);camera.lookAt(0,0,0);const root=new T.Group(),model=new T.Group(),sleeve=new T.Group(),tray=new T.Group();scene.add(root);root.add(model);model.add(sleeve,tray);
 const L=5.2,H=L*509.8/1848.3,D=L*187.4/1848.3,t=.022,r=.004;const limit=renderer.capabilities.maxTextureSize;const texW=Math.min(limit,innerWidth<700?2048:3072);const disposables=new Set();
 const rig=studio(T,renderer,scene,host,false);disposables.add(rig);
 const paperGrain=new T.CanvasTexture(noiseCanvas(512,512,323));paperGrain.wrapS=paperGrain.wrapT=T.RepeatWrapping;paperGrain.repeat.set(5,2);disposables.add(paperGrain);
 const plain=new T.MeshStandardMaterial({color:0xd0d0d2,roughness:.91,metalness:0,bumpMap:paperGrain,bumpScale:.008});const inside=new T.MeshStandardMaterial({color:0xc1c0be,roughness:.95,metalness:0,bumpMap:paperGrain,bumpScale:.009});const edge=new T.MeshStandardMaterial({color:0xd9d8d4,roughness:.96,metalness:0});const stickmat=new T.MeshStandardMaterial({color:0x181819,roughness:.96,metalness:0,bumpMap:paperGrain,bumpScale:.004});[plain,inside,edge,stickmat].forEach(x=>disposables.add(x));
 function mesh(g,m,parent,x=0,y=0,z=0,rx=0,ry=0,rz=0){const v=new T.Mesh(g,m);v.position.set(x,y,z);v.rotation.set(rx,ry,rz);v.castShadow=v.receiveShadow=true;parent.add(v);disposables.add(g);return v;}
 // Thin beveled cardboard boards; no solid box, end caps or tray inside the sleeve.
 function board(parent,w,h,d,x,y,z,rx=0,ry=0,material=edge){const b=Math.min(r,d*.2,w*.1,h*.1),s=new T.Shape();s.moveTo(-w/2+b,-h/2+b);s.lineTo(w/2-b,-h/2+b);s.lineTo(w/2-b,h/2-b);s.lineTo(-w/2+b,h/2-b);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:2,steps:1,curveSegments:1});g.translate(0,0,-(d-2*b)/2);return mesh(g,material,parent,x,y,z,rx,ry);}
 const panels=[['front',L,H,0,0,D/2,0,0],['back',L,H,0,0,-D/2,0,Math.PI],['spec',L,D,0,H/2,0,-Math.PI/2,0],['philosophy',L,D,0,-H/2,0,Math.PI/2,0]];
 try{await Promise.all(panels.map(async ([name,w,h,x,y,z,rx,ry])=>{const p=new T.Group();p.position.set(x,y,z);p.rotation.set(rx,ry,0);sleeve.add(p);board(p,w,h,t,0,0,-t/2,0,0,edge);mesh(new T.PlaneGeometry(w-2*r,h-2*r),inside,p,0,0,-t-.0007,0,Math.PI);const map=await maps(T,asset(name+'-ink'),w/h,texW);Object.values(map).forEach(x=>disposables.add(x));const m=new T.MeshStandardMaterial({...map,roughness:.91,metalness:0,bumpScale:.003});disposables.add(m);mesh(new T.PlaneGeometry(w-2*r,h-2*r),m,p,0,0,.0007);if(name==='front'){const fm=await foilMap(T,asset('foil'),texW,Math.round(texW*h/w));disposables.add(fm);const foil=new T.MeshStandardMaterial({map:fm,color:0xe7e8ea,metalness:.88,roughness:.235,bumpMap:paperGrain,bumpScale:.0007,alphaTest:.15,transparent:true,depthWrite:false,envMapIntensity:1.25});cards(foil,'foil');disposables.add(foil);mesh(new T.PlaneGeometry(w-2*r,h-2*r),foil,p,0,0,.0022);}}));}catch(e){renderer.dispose();for(const d of disposables)d.dispose();throw e;}
 const l=L-.055,h=H-.074,d=D-.074,bt=.019;
 board(tray,l,h,bt,0,0,-d/2+bt/2,0,0,plain);
 for(const s of [-1,1]){board(tray,d,h,bt,s*(l/2-bt/2),0,0,0,Math.PI/2,plain);board(tray,l,d,bt,0,s*(h/2-bt/2),0,Math.PI/2,0,plain);}
 const sticks=new T.CylinderGeometry(.041,.041,l-.21,20,1,false);for(let i=0;i<15;i++){const m=mesh(sticks,stickmat,tray,0,(i-7)*.086,-d/2+.077,0,0,Math.PI/2);}

 host.stage.insertBefore(renderer.domElement,host.photo);let disposed=false,raf=0;
 function resize(){const b=host.stage.getBoundingClientRect();if(b.width<2||b.height<2)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;camera.updateProjectionMatrix();}
 function draw(){if(disposed||host.mode!=='3d')return;const b=host.stage.getBoundingClientRect();if(b.width<2||b.height<2)return;const [w,x,y,z]=host.q;root.quaternion.set(-x,y,-z,w);model.position.x=host.openAmount*.73;tray.position.x=-host.openAmount*1.6;const a=b.width/b.height,fov=34*Math.PI/180;camera.position.z=Math.max((6.95+1.25*host.openAmount)/(2*Math.tan(fov/2)*a),4.15/(2*Math.tan(fov/2)))/host.zoom;camera.updateMatrixWorld();
 if(rig.frame(root,[L/2+.8*host.openAmount,H/2,D/2],host.openAmount)&&!raf)raf=requestAnimationFrame(()=>{raf=0;draw()});
 renderer.render(scene,camera);}
 function dispose(){disposed=true;cancelAnimationFrame(raf);renderer.domElement.remove();for(const d of disposables)d.dispose();renderer.dispose();renderer.forceContextLoss();}
 resize();draw();return {draw,resize,dispose,canvas:renderer.domElement,revision:T.REVISION};
}
