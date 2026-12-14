import * as T from '../packaging/vendor/three.module.js';
import {studio,cards} from '../studio.js';

function grain(brushed){
 const c=document.createElement('canvas');c.width=1024;c.height=512;
 const ctx=c.getContext('2d'),p=ctx.createImageData(c.width,c.height);
 let seed=731;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let y=0,i=0;y<c.height;y++){
  let line=(rand()-.5)*60,drift=0;
  for(let x=0;x<c.width;x++){
   drift=.97*drift+(rand()-.5)*14;
   const v=brushed?180+line+drift+(rand()-.5)*20:120+100*rand();
   p.data.set([v,v,v,255],i);i+=4;
  }
 }
 ctx.putImageData(p,0,0);
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.48,1.3);t.anisotropy=4;return t;
}
function plume(){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float time;varying vec2 st;
  void main(){
   float y=st.y,x=st.x-.5,t=time*.83;
   float bend=y*(.13*sin(7.*y-t)+.086*sin(12.*y-1.8*t)+.046*sin(23.*y-2.5*t));
   float w=.004+.06*y;
   float a=0.;
   for(int i=0;i<5;i++){
    float f=float(i)*.87;
    float d=(x-bend-y*.054*sin(f+9.*y-t*1.4)-.014*y*sin(25.*y-3.*t+f))/w;
    a+=exp(-d*d*3.)*(.07+.05*sin(f+15.*y-2.*t));
   }
   gl_FragColor=vec4(.99,.99,1.,a*(1.-smoothstep(.12,1.,y))*smoothstep(0.,.055,y));
  }`
 });
 const geo=new T.PlaneGeometry(1.65,1.85);geo.translate(0,.925,0);
 return new T.Mesh(geo,material);
}
export function createHolder(host){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setPixelRatio(Math.max(1.5,Math.min(devicePixelRatio,2)));
 const canvas=renderer.domElement;canvas.className='paper-canvas';canvas.setAttribute('aria-hidden','true');
 const camera=new T.PerspectiveCamera(28,1,.1,60),scene=new T.Scene(),root=new T.Group();
 scene.add(root);
 const rig=studio(T,renderer,scene,host,true);
 renderer.shadowMap.autoUpdate=false;let shadowPose="";
 const brush=grain(true),dust=grain(false);
 const satin=new T.MeshPhysicalMaterial({color:0xe2e0dc,metalness:1,roughness:.47,roughnessMap:brush,bumpMap:brush,bumpScale:.00082,anisotropy:.54});
 const wall=satin.clone();wall.bumpScale=.0004;wall.roughness=.36;wall.color.set(0xc1bfba);
 const bed=satin.clone();bed.roughness=.49;
 cards(satin,"block");cards(bed,"bed");cards(wall,"wall");
 const bore=new T.MeshStandardMaterial({color:0x292827,metalness:.82,roughness:.48});
 function add(geo,mat,parent=root){
  const m=new T.Mesh(geo,mat);parent.add(m);m.receiveShadow=m.castShadow=true;return m;
 }
 function form(path,z,depth,r,mat){
  const geo=new T.ExtrudeGeometry(path,{depth:depth-2*r,bevelThickness:r,bevelSize:r,bevelSegments:4,curveSegments:48});
  geo.translate(0,0,z+r);return add(geo,mat);
 }
 function outline(path,left,r){
  path.moveTo(left,-r);path.lineTo(2.14,-r);path.absarc(2.14,0,r,-Math.PI/2,Math.PI/2,false);
  path.lineTo(left,r);path.closePath();return path;
 }
 // Two machined parts. Open rim over a solid recessed bed, with a bored top block.
 form(outline(new T.Shape(),-2.545,.407),-.13,.098,.013,bed);
 const rim=outline(new T.Shape(),-2.55,.412);
 rim.holes.push(outline(new T.Path(),-1.805,.37));
 form(rim,-.039,.176,.008,wall);
 const block=new T.Shape();block.moveTo(-2.546,-.406);block.lineTo(-1.77,-.406);block.lineTo(-1.77,.406);block.lineTo(-2.546,.406);block.closePath();
 const hole=new T.Path();hole.absarc(-2.065,0,.112,0,2*Math.PI,true);block.holes.push(hole);
 form(block,.14,.278,.014,satin);
 const liner=add(new T.CylinderGeometry(.096,.094,.25,48,1,true),bore);
 bore.side=T.DoubleSide;liner.rotation.x=Math.PI/2;liner.position.set(-2.065,0,.26);
 const stick=new T.Group();root.add(stick);
 function segment(start,length,r,color,emissive=0){
  const mat=new T.MeshStandardMaterial({color,roughness:.94,bumpMap:dust,bumpScale:.002,emissive});
  const m=add(new T.CylinderGeometry(r,r,length,20),mat,stick);
  m.rotation.z=-Math.PI/2;m.position.x=start+length/2;
 }
 segment(-.035,3.62,.034,0x161617);
 segment(3.585,.027,.0345,0x6d2817,0xad3512);
 segment(3.612,.09,.033,0xc2b9ad);
 const smoke=plume();scene.add(smoke);
 const tip=new T.Vector3();
 let raf=0,last=0,dead=false;
 host.stage.insertBefore(canvas,host.photo);
 function resize(){
  const w=host.stage.clientWidth,h=host.stage.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 function tick(now){
  raf=0;if(dead||host.mode!=='3d')return;
  if(now-last<32||host.raf){raf=requestAnimationFrame(tick);return}
  draw();
 }
 function draw(){
  if(dead||host.mode!=='3d')return;
  last=performance.now();
  const u=host.stickAmount,t=u*u*(3-2*u);
  const [w,x,y,z]=host.q;root.quaternion.set(-x,y,-z,w);
  root.position.y=-.73*(1-t);
  stick.visible=t<.999;
  stick.position.set(-2.065+t*.92,0,.38+t*1.1);
  stick.rotation.y=-.54-.34*t;stick.scale.setScalar(1-smooth(.54,1,t));
  camera.position.z=Math.max(6.45/camera.aspect,4.57-.92*t)/(2*Math.tan(14*Math.PI/180))/host.zoom;
  smoke.visible=host.smoking&&u<.03;
  smoke.position.copy(stick.localToWorld(tip.set(3.7,0,0)));
  smoke.material.uniforms.time.value=host.reduce.matches?0:last/1000;
  const anim=rig.frame(root,[2.56,.42,.13],u);
  // Keep the receiver at the base as the framing shifts with the stick.
  rigFloorOffset();
  const pose=host.q.join(",")+","+u;
  if(pose!==shadowPose){renderer.shadowMap.needsUpdate=true;shadowPose=pose}
  renderer.render(scene,camera);
  if(!raf&&(anim||(smoke.visible&&!host.reduce.matches)))raf=requestAnimationFrame(tick);
 }
 function rigFloorOffset(){rig.floor.position.y+=root.position.y}
 function smooth(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
 function dispose(){
  dead=true;cancelAnimationFrame(raf);canvas.remove();rig.dispose();
  const used=new Set();scene.traverse(o=>{if(o.isMesh){used.add(o.material);used.add(o.geometry)}});
  for(const resource of used)resource.dispose();
  brush.dispose();dust.dispose();renderer.dispose();renderer.forceContextLoss();
 }
 resize();return {canvas,resize,draw,dispose};
}
