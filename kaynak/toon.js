import * as THREE from 'three';
import { V, rng, clamp } from './core.js';
import { L } from './track.js';

// Comic look shared by everything: plain sRGB colours, two hard light bands, halftone dots between them, ink lines, pale haze.
export const rgb = hex => { const c = new THREE.Color(); c.r = ((hex >> 16) & 255) / 255; c.g = ((hex >> 8) & 255) / 255; c.b = (hex & 255) / 255; return c; };
function noiseTex(n = 256) {
  const r = rng(505), out = new Uint8Array(n * n * 4), sum = Array.from({ length: 4 }, () => new Float64Array(n * n)); // four channels, each four layers of smooth value noise
  for (let c = 0; c < 4; c++) for (const [q, k] of [[8, .5], [16, .27], [32, .15], [64, .08]]) { const g = new Float32Array(q * q), S = sum[c]; for (let i = 0; i < g.length; i++) g[i] = r(); for (let y = 0; y < n; y++) { const fy = y * q / n, b = fy | 0, w = fy - b, v = w * w * (3 - 2 * w), r0 = b * q, r1 = ((b + 1) % q) * q; for (let x = 0; x < n; x++) { const fx = x * q / n, a = fx | 0, a1 = (a + 1) % q, z = fx - a, u = z * z * (3 - 2 * z), A = g[r0 + a], C = g[r1 + a]; S[y * n + x] += ((A + (g[r0 + a1] - A) * u) * (1 - v) + (C + (g[r1 + a1] - C) * u) * v) * k; } } }
  for (let i = 0; i < n * n; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = 255 * clamp((sum[c][i] - .5) * 1.5 + .5);
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const DISC = V(-.62, .27, -.78).normalize();       // where the sun hangs; its light comes from higher up
export const U = {
  uTime: { value: 0 }, uDisc: { value: DISC }, uSun: { value: V(-.52, .8, -.34).normalize() }, uRes: { value: new THREE.Vector2(1, 1) }, uDot: { value: 5 }, uPx: { value: 1 }, uNoise: { value: noiseTex() },
  uLit: { value: rgb(0xFFF8E6) }, uShd: { value: rgb(0x91596B) }, uFog: { value: .00056 }, uFlash: { value: 0 },
};
// Horizon colour in a direction; the haze fades into exactly this, so far things never pop.
export const SKY = `
uniform vec3 uDisc; uniform float uTime;
vec3 skyBase(vec3 d){ float h=max(d.y,0.),m=max(dot(d,uDisc),0.),m2=m*m,m4=m2*m2,m8=m4*m4; vec3 c=mix(vec3(.72,.91,.80),vec3(1.,.90,.64),m4); c=mix(c,vec3(.27,.80,.75),smoothstep(0.,.2,h)); c=mix(c,vec3(.075,.64,.655),smoothstep(.13,.46,h)); c=mix(c,vec3(.03,.45,.53),smoothstep(.45,1.,h)); return c+vec3(.26,.18,.05)*m8*m8; }`;
// On touch devices the haze of the big still surfaces is worked out per corner instead of per pixel (LITE): it changes slowly, nobody sees the difference.
export const LITE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? { LITE: 1 } : {};
const HAZE = `
#ifdef LITE
varying vec4 vHz; vec3 haze(vec3 c,vec3 toP,float dist,float k){ return mix(c,vHz.rgb,vHz.a*k); }
#else
vec3 haze(vec3 c,vec3 toP,float dist,float k){ float f=1.-exp(-dist*uFog*k); vec3 d=toP/dist; return mix(c,skyBase(normalize(vec3(d.x,max(d.y,0.)*.5+.02,d.z))),f); }
#endif
`;
const HAZEV = `
#ifdef LITE
uniform float uFog; varying vec4 vHz; ${SKY}
void hz(vec3 w){ vec3 E=w-cameraPosition; float l=length(E); vec3 d=E/l; vHz=vec4(skyBase(normalize(vec3(d.x,max(d.y,0.)*.5+.02,d.z))),1.-exp(-l*uFog)); }
#else
void hz(vec3 w){}
#endif
`;
const LIGHT = `
uniform vec3 uLit,uShd,uSun; uniform float uDot;
float dots(vec2 fc){ vec2 q=mat2(.707,-.707,.707,.707)*fc/uDot; return length(fract(q)-.5); }
vec3 band(vec3 N,float dd){ float d=dot(N,uSun); float a=smoothstep(-.02,.02,d-.04),b=smoothstep(-.02,.02,d-.62);
  float ht=(1.-a)*step(dd,.52*smoothstep(-.66,.06,d))*.36, ht2=a*(1.-b)*step(dd,.45*smoothstep(.18,.64,d))*.16;
  return mix(uShd,uLit,clamp(a*.76+ht+ht2+b*.24,0.,1.)); }`;
const HASH = `float h1(float n){ return fract(sin(n*127.1)*43758.5453); }`;
const YB = `vec3 stripe(float u,vec3 a,vec3 b){ return mix(a,b,step(.5,fract(u))); }`;

// ---------- canyon and scrap iron: aE carries the distance to the face edges, aK the surface kind ----------
// Kinds: 0 plain, 1 corrugated, 2 riveted plate, 3 hazard stripes, 4 see-through truss, 5 blinking lamp, 6 checkerboard, 7 layered rock
const WV = `
attribute vec4 aCol,aE; attribute float aK; varying vec3 vN,vW; varying vec4 vC,vE; flat varying int vK;
#ifdef USE_INSTANCING_COLOR
varying vec3 vI;
#endif
${HAZEV}
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vI=instanceColor;
  #endif
  vec4 w=modelMatrix*p; vW=w.xyz; vN=mat3(modelMatrix)*n; vC=aCol; vE=aE; vK=int(aK+.5); hz(vW); gl_Position=projectionMatrix*viewMatrix*w; }`;
const WF = `
varying vec3 vN,vW; varying vec4 vC,vE; flat varying int vK; uniform float uFog,uFlash; uniform sampler2D uNoise;
#ifdef TINT
varying vec3 vI;
#endif
${SKY}${HAZE}${LIGHT}${HASH}${YB}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 E=vW-cameraPosition; float dist=length(E); vec3 c=vC.rgb; float em=vC.a;
  #ifdef TINT
    c*=vI;
  #endif
  vec2 e=vE.xy, s=vE.zw; vec2 q=min(e,s-e); float px=max(length(vec2(dFdx(e.x),dFdy(e.x))),length(vec2(dFdx(e.y),dFdy(e.y)))); float ed=min(q.x,q.y); float fade=1.-smoothstep(.35,1.6,px);
  #ifdef LAT
  if(vK==4){ float t=min(s.x,s.y); vec2 g=e/t; vec2 k=abs(fract(g)-.5); float br=min(abs(k.x-k.y),abs(1.-k.x-k.y))*t; float w=max(.15*min(t,2.4),px*.7); if(ed>w*1.3&&br>w*.8&&px<1.4) discard; if(br<=w*.8&&ed>w*1.3) c*=.74; }
  #endif
  float ink=0.;
  if(vK==7){ // rock: flat layers that run on from one mesa to the next, because they only depend on the height
    float n=texture2D(uNoise,vW.xz*.0032).r,n2=texture2D(uNoise,vec2((vW.x-vW.z)*.019,vW.y*.012)).g; float y=vW.y*.082+n*2.6+n2*.6,b=fract(y),h=h1(floor(y)); 
    vec3 r=mix(c,c*vec3(.72,.56,.58),step(.52,b)); r=mix(r,vec3(.98,.74,.44),step(.83,b)*step(.4,h)); r=mix(r,vec3(.93,.46,.22),step(b,.2)*step(h,.55)); float w=fwidth(vW.y)*.082+.0005; float ln=(1.-smoothstep(w*.6,w*1.5+.014,min(abs(b-.83),abs(b-.52))))*(1.-smoothstep(.1,.4,w)); float top=step(.72,N.y);
    c=mix(r,vec3(.95,.60,.31)*(.93+.12*step(.5,n2)),top); ink=max(ln*.5*(1.-top),(1.-smoothstep(px*.8+.08,px*1.9+.22,ed))*(1.-smoothstep(.03,.16,px/min(s.x,s.y)))*.9);
  } else if(em<.5){
    float rs=texture2D(uNoise,e*.09+vC.rg*3.).r;
    if(vK==1){ float r=sin(e.x*(s.x>4.?7.2:9.)); c*=mix(1.,.82+.2*smoothstep(-.15,.15,r),fade); c=mix(c,vec3(.45,.2,.12),smoothstep(.62,.64,rs)*.75); }
    else if(vK==2){ vec2 m=vec2(max(1.,floor(s.x/3.+.5)),max(1.,floor(s.y/3.+.5))),z=s/m,f=mod(e,z); vec2 g=min(f,z-f); float jn=1.-smoothstep(px*.7+.015,px*1.5+.045,min(g.x,g.y)); vec2 rv=vec2(abs(fract(e.x/.75)-.5)*.75,abs(fract(e.y/.75)-.5)*.75); float ri=min(length(vec2(rv.x,g.y-.26)),length(vec2(rv.y,g.x-.26))); c*=.93+.1*step(.5,h1(floor(e.x/z.x)+floor(e.y/z.y)*7.+floor(s.x*3.))); c=mix(c,vec3(.46,.2,.11),smoothstep(.61,.63,rs)*.8); c=mix(c,c*.45,jn*fade*.8); c=mix(c,c*.5,(1.-smoothstep(.07,.1,ri))*(1.-smoothstep(.03,.09,px))); }
    else if(vK==3){ float st=step(.5,fract((e.x+e.y)/2.2)); c=mix(vec3(.13,.09,.08),vec3(1.,.76,.1),st); c=mix(c,vec3(.5,.22,.12),smoothstep(.64,.66,rs)*.8); }
    else if(vK==6){ float t=min(s.x,s.y)/max(1.,floor(min(s.x,s.y)/1.1+.5)); float ck=mod(floor(e.x/t)+floor(e.y/t),2.); c=mix(c,vec3(.13,.09,.08),ck); c=mix(c,vec3(.5,.22,.12),smoothstep(.65,.67,rs)*.7); }
    ink=(1.-smoothstep(px*.9+.02,px*1.9+.05,ed))*fade;
  }
  if(vK==5) em*=.2+.8*step(.5,fract(uTime*.9+vW.x*.013));
  vec3 L=band(N,dots(gl_FragCoord.xy)); vec3 col=c*L; col*=1.-ink*.8; col+=vC.rgb*vec3(.10,.05,.02)*smoothstep(.1,-.8,N.y)*(1.-em); 
  col=mix(col,c*(1.02+.2*em),em); col+=uFlash*vec3(.1,.08,.04);
  col=haze(col,E,dist,1.-em*.5); gl_FragColor=vec4(col,1.);
}`;
export function worldMat(o = {}) { return new THREE.ShaderMaterial({ vertexShader: WV, fragmentShader: WF, side: o.double ? THREE.DoubleSide : THREE.FrontSide, defines: { ...LITE, ...(o.tint ? { TINT: 1 } : o.lat ? { LAT: 1 } : {}) }, uniforms: { ...U } }); }

// ---------- craft: one draw call each, moved by up to 18 bone matrices ----------
// Paint kinds: 0 plain, 1 chipped paint, 2 checkerboard, 3 hazard stripes, 4 skin, 5 black and yellow rings
export const NB = 18;
const BV = `
attribute vec4 aCol; attribute float aB,aK; uniform mat4 uB[${NB}]; varying vec3 vN,vW,vP; varying vec4 vC; flat varying int vK;
void main(){ mat4 b=uB[int(aB+.5)]; vec4 w=b*vec4(position,1.); vW=w.xyz; vN=mat3(b)*normal; vC=aCol; vP=position; vK=int(aK+.5); gl_Position=projectionMatrix*viewMatrix*w; }`;
const BF = `
varying vec3 vN,vW,vP; varying vec4 vC; flat varying int vK; uniform sampler2D uNoise; uniform float uFog,uHit,uGhost,uHeat,uShield,uFill,uBurn; ${SKY}${HAZE}${LIGHT}
void main(){
  float dd=dots(gl_FragCoord.xy); if(uGhost>0.&&dd<.5*uGhost) discard;
  vec3 N=normalize(vN),E=vW-cameraPosition; float dist=length(E); vec3 D=E/dist; float em=vC.a; vec3 b=vC.rgb;
  if(vK==1||vK==2||vK==3){ if(vK==2){ vec3 g=floor(vP*4.6+.02); b=mix(b,vec3(.12,.08,.08),mod(g.x+g.y+g.z,2.)); } else if(vK==3) b=mix(vec3(.12,.08,.08),b,step(.5,fract((vP.x+vP.y*1.2+vP.z)*2.2))); vec4 n=texture2D(uNoise,vP.xz*.42+vP.y*.31); float ch=smoothstep(.655,.665,n.r); b=mix(b,vec3(.42,.36,.36),ch); b=mix(b,vec3(.38,.16,.09),ch*step(.54,n.g)); b*=.95+.08*step(.5,n.b); }
  else if(vK==5) b=mix(b,vec3(.13,.09,.08),step(.5,fract(vP.z*1.55+.2)));
  vec3 Lb=band(N,dd); vec3 c=b*Lb; float fr=1.-max(dot(N,-D),0.);
  c+=vec3(.25,.85,.8)*smoothstep(.52,.56,max(N.y,0.)*.35+fr*.55)*.2*(1.-em);      // sky on the upper edges
  c+=b*uFill*(.45+.55*step(.62+(dd-.3)*.25,1.-fr));                                 // soft light from the camera, so the back of a craft stays readable
  if(vK<4) c+=step(.965,dot(reflect(-uSun,N),-D))*.5*(1.-em); vec3 g=b; if(vC.a>.02&&vC.a<.3){ g=mix(b,vec3(1.,.38,.08),uHeat); em=uHeat*.9; }
  c=mix(c,g*1.12,em); c=mix(c,vec3(.98,.42,.08),uBurn*step(.5,fr+(dd-.3)*.8)); c=mix(c,vec3(1.,.97,.86),uHit); c=mix(c,vec3(.24,.96,1.),uShield*step(.52,fr));
  gl_FragColor=vec4(haze(c,E,dist,.8*(1.-em*.5)),1.);
}`;
const IV = `
attribute vec3 aS; attribute float aB; uniform mat4 uB[${NB}]; uniform vec2 uRes; uniform float uPx,uW; varying vec3 vW;
void main(){ mat4 b=uB[int(aB+.5)]; vec4 w=b*vec4(position,1.); vW=w.xyz; vec3 n=normalize(mat3(b)*aS); float dist=length(w.xyz-cameraPosition); vec4 c=projectionMatrix*viewMatrix*w; vec2 e=(projectionMatrix*viewMatrix*vec4(n,0.)).xy; c.xy+=normalize(e+1e-5)*uW*uPx*clamp(16./dist,.3,1.15)*2./uRes*c.w; c.z+=.0006*c.w; gl_Position=c; }`;
const IF = `varying vec3 vW; uniform float uFog,uGhost; uniform vec3 uInk; ${SKY}${HAZE} uniform float uDot; void main(){ if(uGhost>0.){ vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; if(length(fract(q)-.5)<.5*uGhost) discard; } vec3 E=vW-cameraPosition; gl_FragColor=vec4(haze(uInk,E,length(E),.8),1.); }`;
export function craftMats() {
  const B = { value: Array.from({ length: NB }, () => new THREE.Matrix4()) }, own = { uB: B, uHit: { value: 0 }, uGhost: { value: 0 }, uHeat: { value: 0 }, uShield: { value: 0 }, uBurn: { value: 0 }, uFill: { value: .2 } };
  return { bones: B.value, u: own, body: new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, uniforms: { ...U, ...own }, side: THREE.DoubleSide }), ink: new THREE.ShaderMaterial({ vertexShader: IV, fragmentShader: IF, uniforms: { ...U, ...own, uW: { value: 3.2 }, uInk: { value: rgb(0x150907) } }, side: THREE.BackSide }) };
}

// ---------- plated road. aR: metres along, metres across, half width, curvature ----------
const RV = `attribute vec4 aR; attribute float aT; varying vec4 vR; varying vec3 vN,vW; varying float vT; ${HAZEV} void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vR=aR; vT=aT; hz(vW); gl_Position=projectionMatrix*viewMatrix*w; }`;
const RF = `
varying vec4 vR; varying vec3 vN,vW; varying float vT; uniform float uFog; uniform sampler2D uNoise; ${SKY}${HAZE}${LIGHT}${HASH}
float line(float d,float w,float a){ return 1.-smoothstep(w-a,w+a,abs(d)); }
void main(){
  float s=vR.x,x=vR.y,hw=vR.z,k=vR.w; vec3 E=vW-cameraPosition; float dist=length(E); vec3 D=E/dist,N=normalize(vN); bool under=dot(N,D)>0.; float ax=fwidth(x)*1.2+.012, as_=fwidth(s)*1.1+.02;
  if(under){ float rib=step(vT<.5?.82:.86,fract(s/(vT<.5?8.:10.))); float n=texture2D(uNoise,vec2(s*.03,x*.05)).r; vec3 c=mix(vec3(.60,.25,.14),vec3(.40,.16,.11),step(.56,n)); c=mix(c,vec3(.95,.70,.16),rib*step(.5,vT)); c=mix(c,c*.55,rib*step(vT,.5)); c*=band(-N,dots(gl_FragCoord.xy)); gl_FragColor=vec4(haze(c,E,dist,1.),1.); return; }
  float n1=texture2D(uNoise,vec2(x*.045,s*.012)).r,n2=texture2D(uNoise,vec2(x*.19,s*.05)).g,near=1.-smoothstep(.05,.3,ax); vec2 pl=vec2(floor(s/12.),floor((x+40.)/5.75)); float ph=h1(pl.x+pl.y*17.);
  vec3 c=mix(vec3(.245,.205,.195),vec3(.30,.25,.235),step(.5,ph)); c=mix(c,vec3(.205,.165,.16),smoothstep(.5,.52,n2)*.8); c=mix(c,vec3(.43,.22,.14),smoothstep(.6,.62,n1)*.75); c=mix(c,vec3(.14,.11,.115),smoothstep(.36,.34,n1));
  float gz=pow(1.-abs(dot(N,D)),3.); c+=vec3(.15,.2,.17)*gz*.8;
  vec3 iv=vec3(1.,.94,.8),ye=vec3(1.,.76,.1),bk=vec3(.12,.09,.085); float dd=dots(gl_FragCoord.xy);
  if(vT<.5){
    float dash=smoothstep(0.,as_/9.,fract(s/18.))*(1.-smoothstep(.42,.42+as_/18.,fract(s/18.))); c=mix(c,iv,(line(x-hw*.34,.13,ax)+line(x+hw*.34,.13,ax))*dash*.92);
    float kb=step(hw-1.15,abs(x)); c=mix(c,mix(vec3(.80,.20,.11),iv,smoothstep(.5-as_/7.,.5+as_/7.,abs(fract(s/7.)-.5)*2.)),kb); c=mix(c,bk,line(abs(x)-hw+1.15,.07,ax));
    float kk=abs(k); if(kk>.0016){ float cx=x*-sign(k); float u=fract((s-abs(cx-hw*.58)*1.1)/22.); float on=step(hw*.3,cx)*step(cx,hw*.84)*step(u,.32),run=.5+.5*step(.5,fract(s/66.-uTime*2.2)); c=mix(c,ye,on*smoothstep(.0016,.0026,kk)*run*.9); }
    vec2 g=vec2(abs(fract(s/12.)-.5)*12.,abs(fract((x+40.)/5.75)-.5)*5.75); g=vec2(6.,2.875)-g; float jn=max(line(g.x,.05+as_*.3,as_*.6)*.55,line(g.y,.03,ax)*.5); c*=1.-jn; float rv=min(length(vec2(g.x-.35,abs(fract(x/.95)-.5)*.95)),length(vec2(g.y-.3,abs(fract(s/.95)-.5)*.95))); c=mix(c,c*1.75+.03,(1.-smoothstep(.07,.1,rv))*near*step(abs(x),hw-1.3));
  } else { // inside of the pipe: riveted rings, light slots, a painted line on the floor and one on the ceiling
    float a=x/hw*3.14159,seg=fract(s/20.); vec3 r=mix(vec3(.56,.25,.15),vec3(.44,.18,.12),step(.5,h1(floor(s/20.)+floor((a+3.2)/.785)*5.))); r=mix(r,vec3(.32,.15,.12),smoothstep(.55,.57,n1)); r*=.78+.34*step(dd*.6,.5+.5*cos(a+2.6)); c=r; c=mix(c,ye,step(.92,seg)); c=mix(c,bk,step(.92,seg)*step(.5,fract(a*4.5+s*.15))); float sl=step(.42,seg)*step(seg,.5)*step(.62,abs(cos(a*3.))); c=mix(c,vec3(1.,.95,.72)*1.05,sl); c=mix(c,vec3(.24,.19,.18),step(abs(a),.5)); c=mix(c,iv,line(abs(a)-.5,.014,ax*.12)*.95); float ch=step(fract((s-abs(a)*15.)/26.),.24)*step(abs(a),.34); c=mix(c,ye,ch*(.5+.5*step(.5,fract(s/78.-uTime*2.2)))); c=mix(c,ye*.95,step(2.92,abs(a))*step(fract((s-abs(3.14159-abs(a))*16.)/26.),.22)); }
  float st=min(s,${L}.-s); if(st<3.4){ float ck=mod(floor(x/1.7)+floor((s+10.2)/1.7),2.); c=mix(bk,iv,ck); }
  if(vT<.5) c*=mix(uShd,uLit,clamp(step(.04,dot(N,uSun))*.85+step(dd,.52*smoothstep(-.5,.06,dot(N,uSun)))*.35+.15,0.,1.))*1.04;
  gl_FragColor=vec4(haze(c,E,dist,.85),1.);
}`;
export const roadMat = () => new THREE.ShaderMaterial({ defines: { ...LITE }, vertexShader: RV, fragmentShader: RF, side: THREE.DoubleSide, uniforms: { ...U } });

// ---------- paint on the road. aP: u, v, kind, phase ----------
// Kinds: 0 edge rail, 2 speed pad, 3 wind arrows, 4 hazard stripes, 5 safe lane arrows, 6 ramp arrows, 7 saw slot, 8 scorched floor
const PV = `attribute vec4 aP; varying vec4 vP; varying vec3 vW; ${HAZEV} void main(){ vP=aP; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; hz(vW); gl_Position=projectionMatrix*viewMatrix*w; }`;
const PF = `
varying vec4 vP; varying vec3 vW; uniform float uFog; uniform sampler2D uNoise; ${SKY}${HAZE}
void main(){ float u=vP.x,v=vP.y; int k=int(vP.z+.5); vec3 c; vec3 cy=vec3(.2,.95,1.),iv=vec3(1.,.94,.8),ye=vec3(1.,.76,.1),bk=vec3(.12,.09,.085),rd=vec3(.82,.21,.12);
  if(k==0){ c=mix(rd,iv,step(.5,fract(u/7.))); c=mix(c,bk,step(.86,v)+step(v,.08)); }
  else if(k==2){ float e=min(min(u,1.-u)*5.4,min(v,1.-v)*15.); float ch=fract(v*3.-abs(u-.5)*1.3-uTime*2.6); c=mix(vec3(.02,.36,.44),mix(cy,vec3(.92,1.,1.),step(.62,ch)),step(.45,ch)); c=mix(c,vec3(.95,1.,1.),step(e,.3)); c=mix(c,bk,step(e,.12)); }
  else if(k==3){ float q=fract(u*3.*vP.w-abs(fract(v*3.)-.5)*.5*vP.w-uTime*1.7); if(q>.3||abs(fract(v*3.)-.5)>.36) discard; c=iv; }
  else if(k==4){ float st=step(.5,fract((u*vP.w+v*3.)*.5)); c=mix(bk,ye,st); c=mix(c,bk,step(min(v,1.-v),.05)); }
  else if(k==5){ float q=v*3.-abs(u-.5)*1.1-uTime*1.8; if(fract(q)<.5) discard; c=iv; }
  else if(k==6){ float ch=fract(v*2.-abs(u-.5)*1.1-uTime*1.8); c=mix(bk,ye,step(.5,ch)); c=mix(c,bk,step(min(min(u,1.-u)*4.,min(v,1.-v)),.07)); }
  else if(k==7){ float e=abs(v-.5); c=mix(vec3(.05,.03,.03),vec3(.62,.60,.58),step(.17,e)); c=mix(c,bk,step(.25,e)); c=mix(c,mix(bk,ye,step(.5,fract(u*vP.w*.5+sign(v-.5)*v*2.))),step(.29,e)); }
  else { float n=texture2D(uNoise,vec2(u*.7,v*.5)+vP.w).r; float e=min(min(u,1.-u)*3.,min(v,1.-v)*2.); if(n*.6+e*.6<.42) discard; c=mix(vec3(.09,.06,.06),vec3(.55,.16,.06),step(.62,n)); }
  vec3 E=vW-cameraPosition; gl_FragColor=vec4(haze(c,E,length(E),.5),1.); }`;
export const paintMat = () => new THREE.ShaderMaterial({ defines: { ...LITE }, vertexShader: PV, fragmentShader: PF, side: THREE.DoubleSide, uniforms: { ...U }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ---------- canyon floor: sand in three flat tones, dune lines, a dark oil river ----------
const SV = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SF = `
varying vec3 vW; uniform float uFog,uDot; uniform sampler2D uNoise; ${SKY}${HAZE}
void main(){ vec3 E=vW-cameraPosition; float dist=length(E); float f=1.-smoothstep(150.,900.,dist); vec2 p=vW.xz;
  float a=texture2D(uNoise,p*.0011).r,b=texture2D(uNoise,p*.0062).g,d=texture2D(uNoise,p*.031).b; float h=a*.55+b*.33+d*.12*f; vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; float dd=length(fract(q)-.5);
  vec3 c=mix(vec3(.72,.33,.18),vec3(.86,.47,.23),smoothstep(.44,.447,h+(step(dd,.33)-.5)*.018)); c=mix(c,vec3(.95,.62,.33),smoothstep(.54,.547,h+(step(dd,.33)-.5)*.018)); float w=fwidth(h)*1.2+.0015; c=mix(c,vec3(.36,.13,.1),(1.-smoothstep(w*.6,w*1.5,abs(h-.443)))*.8*f);
  float r=abs(texture2D(uNoise,p*.00085+.37).a-.5); float ed=smoothstep(.026,.028,r); vec3 oil=mix(vec3(.10,.07,.09),vec3(.16,.42,.42),step(.6,texture2D(uNoise,p*.012+vec2(uTime*.006,0.)).r)); c=mix(oil,c,ed); c=mix(c,vec3(.36,.13,.1),ed*(1.-smoothstep(.030,.034,r)));
  gl_FragColor=vec4(haze(c,E,dist,.9),1.); }`;
export const floorMat = () => new THREE.ShaderMaterial({ vertexShader: SV, fragmentShader: SF, uniforms: { ...U } });

// ---------- sky dome: a big flat sun, comic clouds, two rows of far mesas ----------
const KV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const KF = `
varying vec3 vD; uniform sampler2D uNoise; uniform float uDot; ${SKY}${HASH}
void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.)); vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; float dd=length(fract(q)-.5);
  c=mix(c,c*.93,step(dd,.5*smoothstep(.12,.9,el))*.8);
  float sd=acos(clamp(dot(d,uDisc),-1.,1.))/.105; c=mix(c,c+vec3(.16,.13,.05),step(sd,1.75)*step(dd,.6*(1.75-sd))); c=mix(c,vec3(1.,.93,.66),step(sd,1.24)); c=mix(c,vec3(1.,.985,.9),step(sd,1.)); float ra=atan(dot(d,vec3(0.,1.,0.))-uDisc.y,dot(d,normalize(cross(uDisc,vec3(0.,1.,0.)))));
  c=mix(c,c+vec3(.1,.08,.02),step(1.75,sd)*step(sd,4.2)*step(.5,fract(ra*14./6.2831853))*(1.-smoothstep(1.75,4.2,sd)));
  for(int i=0;i<3;i++){ float fi=float(i); vec2 p=vec2(az*(2.+fi)/6.2831853+uTime*(.0014+.0007*fi)+fi*.37,el*(1.25+fi*.34)+fi*.21); float n=texture2D(uNoise,p).r*.70+texture2D(uNoise,p*3.+.3).g*.245+texture2D(uNoise,p*7.).b*.055; float ce=.44-fi*.135,bnd=1.-smoothstep(.0,.17-fi*.025,abs(el-ce)); float v=n*.8+bnd*.2-smoothstep(.55,.85,el)*.3; vec2 pl=p-vec2(.0,.03); float lo=texture2D(uNoise,pl).r*.70+texture2D(uNoise,pl*3.+.3).g*.245+.0275; float e=smoothstep(.628,.633,v); vec3 cc=mix(vec3(1.,.97,.87),vec3(.70,.88,.83),step(.0,lo*.8+bnd*.2-.65+(step(dd,.3)-.5)*.03)); cc=mix(vec3(.07,.36,.40),cc,smoothstep(.638,.642,v)); c=mix(c,cc,e*(.97-fi*.08)); }
  for(int i=0;i<2;i++){ float fi=float(i); float m=fi<.5?94.:56.; float a=az*m/6.2831853+m*.5,ci=mod(floor(a),m),fx=fract(a); float hh=h1(ci+fi*131.); float sl=texture2D(uNoise,vec2(az*2.2281692+fi*.3,.4)).r*.02; float ht=floor((.022+.085*hh*hh)*60.)/60.+sl*.5-abs(fx-.5)*.012*(1.+hh); float gapv=step(.16,h1(ci*3.7+fi)); ht=mix(.012+sl,ht,gapv*step(.06,fx)*step(fx,.94)); float in_=step(el,ht)*step(-.08,el); float ly=fract(el*52.+sl*20.+fi*.4); vec3 bc=mix(vec3(.83,.66,.55),vec3(.85,.50,.36),fi); bc=mix(bc,bc*vec3(.86,.78,.82),step(.55,ly)); bc=mix(bc,bc*.8+vec3(0.,.04,.05),step(.62,fx)); float ln=step(ht-.0035-.0015*fi,el); bc=mix(bc,vec3(.42,.28,.28),ln); bc=mix(bc,skyBase(normalize(vec3(d.x,.02,d.z))),.52-fi*.24); c=mix(c,bc,in_); }
  gl_FragColor=vec4(c,1.); }`;
// The same sky painted once into a wide picture, for tablets and phones: row v holds the height .55v+.45v*v, so the horizon gets most of the rows.
const SKT = new THREE.WebGLRenderTarget(4096, 1024, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
let bk; export function bakeSky(rn, only) { // only: just hand the shader to the driver
  if (!bk) { SKT.setSize(Math.min(4096, rn.capabilities.maxTextureSize), 1024); const m = new THREE.ShaderMaterial({ uniforms: { ...U, uDot: { value: 5 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: KF.replace('varying vec3 vD;', 'varying vec2 vU;').replace('vec3 d=normalize(vD);', 'float A=(vU.x-.5)*6.2831853,B=-.06+1.6308*(.55*vU.y+.45*vU.y*vU.y); vec3 d=vec3(sin(A)*cos(B),sin(B),-cos(A)*cos(B));') }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; bk = new THREE.Scene(); bk.add(q); }
  const old = rn.getRenderTarget(), c = new THREE.Camera(); rn.setRenderTarget(SKT); if (only) rn.compile(bk, c); else rn.render(bk, c); rn.setRenderTarget(old);
}
export const skyMatLite = () => new THREE.ShaderMaterial({ vertexShader: KV, side: THREE.BackSide, depthWrite: false, uniforms: { uSkyT: { value: SKT.texture } }, fragmentShader: `varying vec3 vD; uniform sampler2D uSkyT; void main(){ vec3 d=normalize(vD); float t=clamp((asin(clamp(d.y,-1.,1.))+.06)/1.6308,0.,1.); gl_FragColor=vec4(texture2D(uSkyT,vec2(atan(d.x,-d.z)/6.2831853+.5,(-.55+sqrt(.3025+1.8*t))/.9)).rgb,1.); }` });
export const skyMat = () => new THREE.ShaderMaterial({ vertexShader: KV, fragmentShader: KF, uniforms: { ...U }, side: THREE.BackSide, depthWrite: false });

// ---------- smoke from the stacks: balls that rise, swell and fade. aA: base x y z, phase; aZ: size, speed ----------
export const smokeMat = () => new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: `attribute vec4 aA; attribute vec3 aZ; uniform float uTime; varying vec3 vN,vW; varying float vL; void main(){ float t=fract(uTime*aZ.y+aA.w); float r=aZ.x*(.35+1.5*t)*(1.-smoothstep(.8,1.,t)); vec3 b=aA.xyz+vec3(sin(aA.w*40.+t*3.)*aZ.x*.5+t*t*aZ.x*7.,t*aZ.x*11.,cos(aA.w*31.)*aZ.x*.4); vN=normal; vL=t+aZ.z; vW=b+position*r; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `varying vec3 vN,vW; varying float vL; uniform float uFog; ${SKY}${HAZE}${LIGHT} void main(){ vec3 N=normalize(vN),E=vW-cameraPosition; float dist=length(E); vec3 c=mix(vec3(.34,.25,.27),vec3(.93,.84,.72),clamp(vL,0.,1.))*band(N,dots(gl_FragCoord.xy)); float fr=dot(N,-E/dist); c=mix(vec3(.15,.08,.08),c,smoothstep(.2,.3,fr)); gl_FragColor=vec4(haze(c,E,dist,1.),1.); }` });
// ---------- fire whirl: a funnel cut out of noise ----------
export const vortMat = () => new THREE.ShaderMaterial({ uniforms: { ...U, uPh: { value: 0 }, uIn: { value: 0 } }, side: THREE.DoubleSide, vertexShader: `uniform float uTime,uPh,uIn; varying vec2 vU; varying vec3 vW; void main(){ vU=uv; float h=uv.y; float r=(1.1+2.7*h*h+.35*sin(h*9.+uTime*5.))*(1.-uIn*.45); vec3 p=vec3(position.x*r+sin(h*4.+uTime*3.+uPh)*h*.9,h*11.5,position.z*r+cos(h*4.+uTime*3.+uPh)*h*.9); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uFog,uIn; uniform sampler2D uNoise; ${SKY}${HAZE} void main(){ float n=texture2D(uNoise,vec2(vU.x*2.+vU.y*.9-uTime*(1.1+uIn*.5),vU.y*.8-uTime*.55)).r; float t=n+.16-vU.y*.42+uIn*.06; if(t<.36) discard; vec3 c=t<.42?vec3(.2,.06,.05):t<.53?vec3(.93,.25,.05):t<.64?vec3(1.,.6,.08):vec3(1.,.95,.62); vec3 E=vW-cameraPosition; gl_FragColor=vec4(haze(c,E,length(E),.5),1.); }` });
