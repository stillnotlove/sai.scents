// Linear HDR studio. Broad overhead diffusion, two strips and dark reflection cards.
let table;
function tabletop(){
 if(table)return table;
 const c=document.createElement('canvas'),g=c.getContext('2d');c.width=1280;c.height=900;
 let seed=841;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const p=g.createImageData(c.width,c.height);
 for(let y=0,i=0;y<c.height;y++){
  let streak=0;
  for(let x=0;x<c.width;x++){
   streak=streak*.96+rand()-.5;
   const u=x/1280,v=y/900;
   let b=130+76*Math.exp(-((u-.36)**2*6+(v-.38)**2*2.8))+12*Math.cos(u*8+v*2)+streak+15*(rand()+rand()-1);
   p.data.set([b-5,b,b+1,255],i);i+=4;
  }
 }
 g.putImageData(p,0,0);
 for(let n=0;n<5600;n++){
  let x=rand()*1280,y=rand()*900,a=rand()*Math.PI,d=2+Math.pow(rand(),6)*280;
  g.strokeStyle=rand()>.44?'rgba(255,255,255,.14)':'rgba(30,19,13,.072)';
  g.lineWidth=.3+rand()*.85;g.beginPath();g.moveTo(x,y);g.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));g.stroke();
 }
 return table='url('+c.toDataURL('image/jpeg',.93)+')';
}
export function studio(T,renderer,scene,host,metal){
 const width=512,height=256,pixels=new Float32Array(width*height*4);
 for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++){
  const a=(x/width-.5)*Math.PI*2,b=(y/height-.5)*Math.PI;
  const panel=(az,el,w,h)=>Math.exp(-((Math.atan2(Math.sin(a-az),Math.cos(a-az))/w)**6+((b-el)/h)**6));
  const cool=panel(-1.58,.46,.75,.22)*4.4+panel(2.57,.7,.24,.85)*3.5;
  const warm=panel(-.82,.2,.17,.76)*6+panel(1.2,.92,1.3,.35)*2.5;
  const s=.055+.34*(1+Math.sin(b))+.35*Math.cos(a*4)*Math.cos(b)**2;
  pixels.set([s+cool*.93+warm,s+cool*.98+warm*.97,s+cool+warm*.91,1],i);i+=4;
 }
 const hdr=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);
 hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;
 scene.environment=hdr;scene.environmentIntensity=metal?.95:.6;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=metal?1.03:.89;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const key=new T.DirectionalLight(0xfff9ef,metal?1.4:1.65);
 key.position.set(-3,7,5);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:22});
 key.shadow.mapSize.set(768,768);key.shadow.bias=-.00018;key.shadow.normalBias=.008;
 scene.add(key,new T.HemisphereLight(0xe4edff,0xafa89f,.36));
 const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.31,depthWrite:false}));
 floor.rotation.x=-(metal?58:49)*Math.PI/180;floor.receiveShadow=true;floor.renderOrder=-1;
 scene.add(floor);
 const normal=new T.Vector3(0,0,1).applyQuaternion(floor.quaternion),local=new T.Vector3();
 host.stage.style.setProperty('--mill',tabletop());
 const start=performance.now();
 return {
  floor,frame(root,half,amount=0){
   local.copy(normal).applyQuaternion(root.quaternion.clone().invert());
   const low=half.reduce((s,h,j)=>s+h*Math.abs(local.getComponent(j)),0);
   floor.position.copy(normal).multiplyScalar(-low-.003);
   const phase=host.reduce.matches?1:Math.min(1,(performance.now()-start)/1250);
   scene.environmentRotation.y=(metal?-.18:.08)+.84*(1-phase)**2+.08*amount;
   return phase<1;
  },
  dispose(){hdr.dispose();key.shadow.dispose();floor.geometry.dispose();floor.material.dispose()}
 };
}

// Near-field reflection cards. Sample the reflected eye ray across the light bank.
// The masking between cards changes with eye position and the surface normal.
export function cards(material,finish){
 material.customProgramCacheKey=()=>finish;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;');
  shader.fragmentShader='varying vec3 localP;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 ray=reflect(-normalize(vViewPosition),normal);
   float strip=ray.x-.15*vViewPosition.x+.33*ray.y;
   float lobe=exp(-pow(abs((strip-.56)*4.3),2.));
   float edgeCard=exp(-pow(abs((strip+.37)*7.),2.));
   float shadowCard=exp(-pow(abs((strip+.06)*3.6),2.));
   float grain=fract(sin(dot(floor(vec2(localP.x,localP.y+localP.z)*vec2(84.,1850.)),vec2(12.9898,78.233)))*43758.5453);
   ${finish==='foil'?`
     float shine=exp(-pow(abs((strip-.09)*2.6),2.));
     outgoingLight=outgoingLight*.13+vec3(.08+shine*1.94+edgeCard*.26+grain*.12);
   `:`
     float cavity=${finish==='bed'?'smoothstep(.01,.19,min(.373-abs(localP.y),2.51-localP.x)) * smoothstep(-1.84,-1.47,localP.x)':'1.'};
     float lum=.18+.39*lobe+.12*edgeCard-.144*shadowCard;
     outgoingLight=(outgoingLight*lum+vec3(.94,.95,.97)*(.035+.99*lobe+.27*edgeCard+grain*.019))*(.24+.76*cavity);
   `}
   #include <opaque_fragment>
  `);
 };
}
