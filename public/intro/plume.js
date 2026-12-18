// Coordinates are distance left and height above the ember in source pixels.
// Trace a continuous, thin sheet back through an advected, folded velocity field.
export const vertex = `
attribute vec2 xy;
varying vec2 uv;
void main(){
  uv=xy*.5+.5;
  gl_Position=vec4(xy,0.,1.);
}`;
export const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D field;
uniform vec4 rect;
uniform float time,opacity,intensity,turbulence;
vec2 noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return texture2D(field,(i+f+.5)/128.).rg*2.-1.;
}
vec2 fbm(vec2 p){
  mat2 r=mat2(1.61,1.23,-1.23,1.61);
  return .59*noise2(p)+.275*noise2(r*p+31.)+.135*noise2(r*r*p+8.);
}
vec2 roll(vec2 p,vec2 origin,float radius,float strength){
  vec2 d=p-origin;
  float a=strength*exp(-dot(d,d)/(radius*radius));
  return origin+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
}
float gau(float x){return exp(-x*x);}
void main(){
  vec2 p=rect.xy+uv*rect.zw;
  float h=max(0.,p.y);
  float z=h/538.;
  float t=time;
  float age=t-h/46.;
  float drift=h*(.12+.78*smoothstep(.0,1.26,z));
  drift+=h*(.058*sin(.63*age+.7)+.053*sin(.37*age+2.6)+.034*sin(.81*age-1.6));
  float spread=1.1+.044*h+.00048*h*h;
  if(p.y<0. || abs(p.x-drift)>spread*3.8+10.)discard;
  vec2 q=vec2(p.x-drift,h-40.*t);
  float mixIn=smoothstep(.075,.42,z)*turbulence;
  vec2 current=fbm(q/vec2(125.,115.)+vec2(.075*t,19.));
  q+=current*min(96.,spread)*(.32+.68*mixIn);
  // Overlapping vortices travel with the flow. Their strength falls to zero
  // before the local coordinates wrap, so the sheet has no playback seam.
  float cell=floor((q.y+120.)/240.);
  vec2 seed=noise2(vec2(cell,.09*t));
  vec2 origin=vec2(34.*seed.x,240.*cell);
  float local=q.y-origin.y;
  float fade=1.-smoothstep(68.,119.,abs(local));
  q=roll(q,origin,48.+10.*seed.y,(3.65+1.1*seed.x)*mixIn*fade);
  q=roll(q,origin+vec2(41.,-36.),29.,-3.1*mixIn*fade);
  vec2 fold=fbm(q/vec2(54.,68.)+vec2(.1*t,-.04*t));
  q+=fold*min(49.,spread)*(.28+.63*mixIn);
  float gy=floor((q.y+60.)/120.);
  vec2 pivot=vec2(23.*sin(gy*7.7+t*.23),gy*120.);
  q=roll(q,pivot,22.,-2.65*mixIn*(1.-smoothstep(32.,59.,abs(q.y-pivot.y))));
  vec2 detail=fbm(q/vec2(24.,38.)-vec2(.075*t,0.));
  float width=spread*(.77+.22*current.y+.15*fold.y);
  float d=q.x/width+.26*detail.x*mixIn;
  float ridge=.54*sin(.028*q.y+fold.x*2.35+t*.26);
  float body=.2*gau(d*1.35)+.10*gau(d*.77);
  float wisps=.43*gau((d-ridge)*5.8)+.38*gau((d+.58+.46*fold.x)*7.5)
              +.32*gau((d-.73+.33*detail.y)*9.1);
  float density=mix(.60*gau(d*1.13),body+wisps,smoothstep(.025,.23,z));
  density*=clamp(.92+.43*fold.y+.32*detail.y+.24*current.x,.2,1.44);
  float extinction=exp(-1.94*z)*(1.-smoothstep(.76,1.11,z));
  float alpha=opacity*(1.-exp(-density*extinction*intensity*1.38))*smoothstep(0.,4.,h);
  // Premultiplied white. Transparent texels carry zero RGB.
  gl_FragColor=vec4(clamp(alpha,0.,1.));
}`;

// A small Gaussian in CSS-pixel units. Filter coverage before compositing,
// so browser filters never need to resample straight RGB from a WebGL layer.
export const resolve = `
precision highp float;
varying vec2 uv;
uniform sampler2D mask;
uniform vec2 stepUV;
float coverage(vec2 offset){
  return texture2D(mask,uv+offset*stepUV).a;
}
void main(){
  vec2 x=vec2(1.,0.), y=vec2(0.,1.);
  float a=coverage(vec2(0.))*.25;
  a+=.125*(coverage(x)+coverage(-x)+coverage(y)+coverage(-y));
  a+=.0625*(coverage(x+y)+coverage(x-y)+coverage(-x+y)+coverage(-x-y));
  gl_FragColor=vec4(clamp(a,0.,1.));
}`;
