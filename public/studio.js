// Screen-space shadow formed from the projected footprint. Keep the near
// contact tight, then let the penumbra expand as the object tilts away.
function grounding(T,host,metal){
 const layer=document.createElement('canvas');
 layer.className='penumbra';layer.setAttribute('aria-hidden','true');
 host.stage.insertBefore(layer,host.photo);
 const ctx=layer.getContext('2d'),v=new T.Vector3();
 let key='';
 function frame(root,camera,amount){
  const w=host.stage.clientWidth,h=host.stage.clientHeight;
  const id=[w,h,...host.q,amount,host.zoom].join(',');
  if(key===id||!w||!h)return;
  key=id;
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  if(!("filter" in ctx))layer.style.filter="blur(8px)";
  ctx.clearRect(0,0,w,h);camera.updateMatrixWorld();
  const base=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-(metal?76:49)*Math.PI/180);
  const align=new T.Vector3(0,0,1).applyQuaternion(root.quaternion).dot(v.set(0,0,1).applyQuaternion(base));
  const contact=Math.pow(Math.max(0,align),12);
  const points=[];
  function point(x,y,z){
   v.set(x,y,z).applyQuaternion(root.quaternion).add(root.position).project(camera);
   points.push([(1+v.x)*w/2,(1-v.y)*h/2]);
  }
  if(metal){
   point(-2.56,-.37,-.18);point(-2.56,.37,-.18);
   for(let i=0;i<=24;i++){
    const a=Math.PI*(i/24-.5);point(2.19+.37*Math.cos(a),.37*Math.sin(a),-.18);
   }
  }else{
   for(const x of [-2.6-.87*amount,2.6+.73*amount])for(const y of [-.717,.717])point(x,y,-.263);
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  function chain(points){
   const out=[];
   for(const c of points){
    while(out.length>1){
     const a=out.at(-2),b=out.at(-1);
     if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))break;
     out.pop();
    }
    out.push(c);
   }
   return out.slice(0,-1);
  }
  const hull=chain(points).concat(chain(points.reverse()));
  function shade(x,y,blur,alpha){
   ctx.save();ctx.translate(x,y);
   ctx.filter='blur('+blur+'px)';
   ctx.beginPath();for(const p of hull)ctx.lineTo(...p);ctx.closePath();
   ctx.fillStyle='rgba(39,35,43,'+alpha+')';ctx.fill();ctx.restore();
  }
  const k=w/600;
  shade(13*k,9*k,19*k,.13+.09*contact);
  shade(4*k,4*k,(7+13*(1-contact))*k,.19*contact);
  shade(.4*k,1.1*k,1.25*k,.48*contact);
 }
 return {frame,dispose:()=>layer.remove()};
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
 const soft=grounding(T,host,metal);
 const start=performance.now();
 return {
  frame(root,camera,amount=0){
   soft.frame(root,camera,amount);
   const phase=host.reduce.matches?1:Math.min(1,(performance.now()-start)/1250);
   scene.environmentRotation.y=(metal?-.18:.08)+.84*(1-phase)**2+.08*amount;
   return phase<1;
  },
  dispose(){hdr.dispose();key.shadow.dispose();soft.dispose()}
 };
}

// Near-field reflection cards. Sample the reflected eye ray across the light bank.
// The masking between cards changes with eye position and the surface normal.
export function cards(material,finish){
 material.customProgramCacheKey=()=>finish;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 localP;varying vec3 localN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;localN=normal;');
  shader.fragmentShader='varying vec3 localP;varying vec3 localN;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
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
     float x=localP.x;
     float side=dot(normal,vec3(0.,0.,1.));
     float bank=0.5+0.5*cos(3.6*ray.x+0.84*x+1.1*ray.y);
     float softbox=exp(-pow(abs(ray.x*2.55+.47*x-.27),2.));
     float sheen=.24+.32*bank+.25*softbox+.26*pow(1.-abs(side),2.);
     float cavity=1.;
     float level=.11+.36*bank+.19*softbox;
     float gloss=.54;
     ${finish==='bed'?`
       float edge=min(.32-abs(localP.y),min(-length(vec2(max(0.,x-2.19),localP.y))+.32,x+1.647));
       cavity=localN.z<-.5?1.:.48+.52*smoothstep(-.005,.15,edge);
       level+=.43*smoothstep(-.04,.15,localP.z)+.53*max(0.,localN.z);
       if(localN.z>-.5)level-=.16*exp(-pow(abs((x+1.63)*3.0),2.));
     `:finish==='wall'?`
       float roll=smoothstep(2.16,2.54,x);
       level=mix(level,.075+.52*bank,roll);
       level+=.61*max(localN.z,0.)+.16*smoothstep(.145,.18,localP.z);
       level*=.63+.37*smoothstep(-.18,-.156,localP.z);
     `:`
       level+=.43*max(localN.z,0.);
       level-=.13*max(localN.x,0.)*(1.-smoothstep(.18,.53,localP.z));
       level*=.5+.5*smoothstep(.18,.205,localP.z);
     `}
     vec3 light=outgoingLight/(vec3(1.2)+outgoingLight);
     outgoingLight=(vec3(.995,.987,.981)*max(.012,level)+light*gloss+grain*.016)*cavity;
      `}
   #include <opaque_fragment>
  `);
 };
}
