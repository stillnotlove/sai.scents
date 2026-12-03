// SAI v20 — calibrated paper, independent print and foil; all textures prepared offline.
const THREE_URL=new URL('./vendor/three.module.js',import.meta.url).href;
const url=name=>new URL('./assets/'+name,import.meta.url).href;
export async function createPaperRenderer(host){
 const T=await import(host.getAttribute('three-src')||THREE_URL);
 const token=host.paperToken;const live=()=>host.isConnected&&host.paperToken===token&&!host.closest('.is-closing');
 if(!live())throw Error('Viewer detached');
 const resources=new Set();let renderer,disposed=false;
 const own=x=>(resources.add(x),x);
 const cleanup=()=>{if(disposed)return;disposed=true;renderer?.domElement.remove();for(const d of resources)d.dispose();renderer?.dispose();};
 try{
  const loader=new T.TextureLoader();
  const load=async file=>{const t=await loader.loadAsync(url(file));if(disposed){t.dispose();throw Error('Renderer disposed');}own(t);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
  const files=['front-ink.png','back-ink.png','spec-ink.png','philosophy-ink.png','foil-ink.png','paper-grain.webp'];
  const [front,back,spec,philosophy,foil,grain]=await Promise.all(files.map(load));
  if(!live())throw Error('Viewer detached');
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'default',preserveDrawingBuffer:false});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,0);
  renderer.domElement.className='paper-canvas';renderer.domElement.setAttribute('aria-hidden','true');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,100),root=new T.Group(),model=new T.Group(),sleeve=new T.Group(),tray=new T.Group();scene.add(root);root.add(model);model.add(sleeve,tray);
  // The sleeve is color-managed, not exposed to filmic tone mapping. Lights only affect interior/physical parts.
  scene.add(new T.HemisphereLight(0xffffff,0x939397,1.5));const key=new T.DirectionalLight(0xffffff,1.2);key.position.set(-4,6,7);scene.add(key);
  const fill=new T.DirectionalLight(0xffffff,.45);fill.position.set(5,2,-4);scene.add(fill);
  const L=5.2,H=L*509.8/1848.3,D=L*187.4/1848.3,t=.022,r=.004;
  const edge=own(new T.MeshBasicMaterial({color:0xc9c9cc,toneMapped:false}));
  const inside=own(new T.MeshStandardMaterial({color:0xc4c4c6,roughness:.96,metalness:0}));
  const trayMat=own(new T.MeshStandardMaterial({color:0xd0d0d2,roughness:.95,metalness:0}));
  const stickMat=own(new T.MeshStandardMaterial({color:0x171719,roughness:.94,metalness:0}));
  const mesh=(g,m,parent,x=0,y=0,z=0,rx=0,ry=0)=>{const v=new T.Mesh(own(g),m);v.position.set(x,y,z);v.rotation.set(rx,ry,0);parent.add(v);return v;};
  function board(parent,w,h,d,x,y,z,rx=0,ry=0,material=edge){const b=Math.min(r,d*.2,w*.1,h*.1),s=new T.Shape();s.moveTo(-w/2+b,-h/2+b);s.lineTo(w/2-b,-h/2+b);s.lineTo(w/2-b,h/2-b);s.lineTo(-w/2+b,h/2-b);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1,curveSegments:1});g.translate(0,0,-(d-2*b)/2);return mesh(g,material,parent,x,y,z,rx,ry);}
  const panels=[['front',front,L,H,0,0,D/2,0,0],['back',back,L,H,0,0,-D/2,0,Math.PI],['spec',spec,L,D,0,H/2,0,-Math.PI/2,0],['philosophy',philosophy,L,D,0,-H/2,0,Math.PI/2,0]];
  const paperFaces=[];
  // Independent print layers keep fine black text and original vector contours clear.
  for(const [name,ink,w,h,x,y,z,rx,ry] of panels){
   const p=new T.Group();p.position.set(x,y,z);p.rotation.set(rx,ry,0);sleeve.add(p);
   board(p,w,h,t,0,0,-t/2);mesh(new T.PlaneGeometry(w-2*r,h-2*r),inside,p,0,0,-t-.0007,0,Math.PI);
   const tile=own(grain.clone());tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(w*3,h*3);tile.needsUpdate=true;
   const paper=own(new T.MeshBasicMaterial({map:tile,color:0xffffff,toneMapped:false}));
   const plane=mesh(new T.PlaneGeometry(w-2*r,h-2*r),paper,p,0,0,.0007);paperFaces.push(plane);
   const print=own(new T.MeshBasicMaterial({map:ink,transparent:true,alphaTest:.02,depthWrite:false,toneMapped:false}));
   const printMesh=mesh(new T.PlaneGeometry(w-2*r,h-2*r),print,p,0,0,.0013);printMesh.renderOrder=2;
   if(name==='front'){
    // Analytic neutral softbox reflections on the exact foil mask. No PMREM/cubemap generation.
    const m=own(new T.ShaderMaterial({uniforms:{mask:{value:foil}},transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal);vP=p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform sampler2D mask; varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){float a=texture2D(mask,vUv).a;if(a<0.015)discard;vec3 N=normalize(vN);vec3 R=reflect(normalize(vP),N);float bx=(R.x+0.38+0.16*(vUv.x-.5))/.31;float ry=(R.y-.55)/.27;float band=exp(-bx*bx);float rim=exp(-ry*ry);float c=clamp(.27+.48*band+.18*rim,.23,.91);gl_FragColor=vec4(vec3(c*.985,c*.995,c),a);\n#include <colorspace_fragment>\n}` }));
    const f=mesh(new T.PlaneGeometry(w-2*r,h-2*r),m,p,0,0,.0021);f.renderOrder=3;
   }
  }
  const l=L-.055,h=H-.074,d=D-.074,bt=.019;
  board(tray,l,h,bt,0,0,-d/2+bt/2,0,0,trayMat);
  for(const s of [-1,1]){board(tray,d,h,bt,s*(l/2-bt/2),0,0,0,Math.PI/2,trayMat);board(tray,l,d,bt,0,s*(h/2-bt/2),0,Math.PI/2,0,trayMat);}
  // 24 sticks, one draw call instead of 24. Geometry and material are shared.
  const sticks=new T.InstancedMesh(own(new T.CylinderGeometry(.0245,.0245,l-.21,8,1,false)),stickMat,24);const dummy=new T.Object3D();
  for(let i=0;i<24;i++){dummy.position.set(0,(i-11.5)*.0555,-d/2+.078);dummy.rotation.z=Math.PI/2;dummy.updateMatrix();sticks.setMatrixAt(i,dummy.matrix);}sticks.instanceMatrix.needsUpdate=true;tray.add(sticks);
  let width=0,height=0,aspect=1;const normal=new T.Vector3(),light=new T.Vector3(-.25,.55,1).normalize();
  function resize(){if(disposed)return;const b=host.stage.getBoundingClientRect();const w=Math.round(b.width),h=Math.round(b.height);if(w<2||h<2||w===width&&h===height)return;width=w;height=h;aspect=w/h;const pixelRatio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(650000/(w*h)));renderer.setPixelRatio(Math.max(1,pixelRatio));renderer.setSize(w,h,false);camera.aspect=aspect;camera.updateProjectionMatrix();}
  function draw(){if(disposed||!width||!height||host.mode!=='3d'||document.hidden)return;const [w,x,y,z]=host.q;root.quaternion.set(-x,y,-z,w);model.position.x=host.openAmount*.73;tray.position.x=-host.openAmount*1.6;const fov=34*Math.PI/180;camera.position.z=Math.max(7.15/(2*Math.tan(fov/2)*aspect),3.45/(2*Math.tan(fov/2)))/host.zoom;camera.updateMatrixWorld();scene.updateMatrixWorld(true);
   // At the lit angle the paper is exactly #DDDDE0; other angles receive only restrained neutral shading.
   for(const face of paperFaces){normal.set(0,0,1).transformDirection(face.matrixWorld);const shade=.92+.08*Math.max(0,normal.dot(light));face.material.color.setRGB(shade,shade,shade);}
   renderer.render(scene,camera);
  }
  resize();
  // Compile after the CSS preview is visible. No CPU texture synthesis during the interaction.
  if(renderer.compileAsync)await renderer.compileAsync(scene,camera);else renderer.compile(scene,camera);
  if(!live())throw Error('Viewer detached');
  host.stage.insertBefore(renderer.domElement,host.photo);draw();
  return {draw,resize,dispose:cleanup,canvas:renderer.domElement,revision:T.REVISION};
 }catch(e){cleanup();throw e;}
}
