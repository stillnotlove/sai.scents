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
   float y=st.y,x=st.x-.73,t=time*.83;
   float bend=-.51*smoothstep(.0,.34,y)+y*(.13*sin(7.*y-t)+.086*sin(12.*y-1.8*t)+.046*sin(23.*y-2.5*t));
   float w=.008+.091*y;
   float a=0.;
   for(int i=0;i<5;i++){
    float f=float(i)*.87;
    float d=(x-bend-y*.29*sin(f+9.*y-t*1.4)-.014*y*sin(25.*y-3.*t+f))/w;
    a+=exp(-d*d*3.)*(.19+.13*sin(f+15.*y-2.*t));
   }
   gl_FragColor=vec4(.99,.99,1.,a*(1.-smoothstep(.13,.49,y))*smoothstep(0.,.055,y));
  }`
 });
 const geo=new T.PlaneGeometry(1.65,1.85);geo.translate(-.3795,.925,0);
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
 // Single full-height exterior. Recess floor and underside stay inside the rim.
 // Sweep the outer edge, lip, concave fillet and trough as one watertight part.
 const bands=[
  [-2.544,.354,-.18],[-2.553,.363,-.177],[-2.56,.37,-.166],
  [-2.56,.37,.17],[-2.557,.367,.177],[-2.55,.36,.18],
  [-1.654,.33,.18],[-1.65,.323,.177],[-1.647,.32,.171],
  [-1.647,.32,.003],[-1.644,.317,-.014],[-1.634,.307,-.029],
  [-1.619,.292,-.039],[-1.602,.275,-.042]
 ];
 const pts=[],uv=[],idx=[],steps=64,N=steps+3;
 for(const [left,r,z] of bands){
  const push=(x,y)=>{pts.push(x,y,z);uv.push(x,y+z)};
  push(left,-r);
  for(let i=0;i<=steps;i++){
   const a=Math.PI*(i/steps-.5);push(2.19+r*Math.cos(a),r*Math.sin(a));
  }
  push(left,r);
 }
 // Retain the sharp back corners while using fine segments at the round end.
 for(let j=1;j<bands.length;j++){
  for(let i=0;i<N;i++){
   const a=(j-1)*N+i,b=(j-1)*N+(i+1)%N;
   idx.push(a,b,a+N,b,b+N,a+N);
  }
 }
 const end=(bands.length-1)*N;
 for(let i=1;i<N-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
 const shell=new T.BufferGeometry();
 shell.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));shell.setIndex(idx);
 const body=shell.toNonIndexed();shell.dispose();body.computeVertexNormals();
 // Interpolate normals around the bullnose, keeping the milled lip sharp.
 const pos=body.attributes.position,norm=body.attributes.normal;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i)-2.19,y=pos.getY(i);
  if(x<-.00001)continue;
  const nx=norm.getX(i),ny=norm.getY(i),r=Math.hypot(x,y);
  if(r>0) {
   const k=Math.sign(nx*x+ny*y)*Math.hypot(nx,ny)/r;
   norm.setXYZ(i,x*k,y*k,norm.getZ(i));
  }
 }
 const bandSize=N*6;
 body.addGroup(0,8*bandSize,0);
 body.addGroup(8*bandSize,5*bandSize,1);
 body.addGroup(13*bandSize,(N-2)*6,1);
 add(body,[wall,bed]);
  const block=new T.Shape();
 block.moveTo(-2.546,-.356);block.lineTo(-1.655,-.356);
 block.lineTo(-1.655,.356);block.lineTo(-2.546,.356);block.closePath();
 const hole=new T.Path();hole.absarc(-1.981,0,.105,0,2*Math.PI,true);block.holes.push(hole);
 form(block,.188,.365,.012,satin);
 const joint=add(new T.BoxGeometry(.885,.721,.009),bore);
 joint.position.set(-2.104,0,.184);
 
 const liner=add(new T.CylinderGeometry(.09,.088,.325,48,1,true),bore);
 bore.side=T.DoubleSide;liner.rotation.x=Math.PI/2;liner.position.set(-1.981,0,.359);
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
  stick.position.set(-1.981+t*.92,0,.507+t*1.1);
  stick.rotation.y=-.516-.34*t;stick.scale.setScalar(1-smooth(.54,1,t));
  camera.position.z=Math.max(6.2/camera.aspect,4.16-.58*t)/(2*Math.tan(14*Math.PI/180))/host.zoom;
  smoke.visible=host.smoking&&u<.03;
  smoke.position.copy(stick.localToWorld(tip.set(3.7,0,0)));
  smoke.material.uniforms.time.value=host.reduce.matches?0:last/1000;
  const anim=rig.frame(root,camera,u);
  const pose=host.q.join(",")+","+u;
  if(pose!==shadowPose){renderer.shadowMap.needsUpdate=true;shadowPose=pose}
  renderer.render(scene,camera);
  if(!raf&&(anim||(smoke.visible&&!host.reduce.matches)))raf=requestAnimationFrame(tick);
 }

 function smooth(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
 function dispose(){
  dead=true;cancelAnimationFrame(raf);canvas.remove();rig.dispose();
  const used=new Set();scene.traverse(o=>{if(o.isMesh){for(const m of [o.material].flat())used.add(m);used.add(o.geometry)}});
  for(const resource of used)resource.dispose();
  brush.dispose();dust.dispose();renderer.dispose();renderer.forceContextLoss();
 }
 resize();return {canvas,resize,draw,dispose};
}
