import * as THREE from 'three';
import { hook } from '../mats';
import { WALLS } from './kaaba';
/** Mataf paving. Slab joints are computed in the shader from the measured layout (tools/h_floor.py): concentric rows with radial joints,
 *  narrow coloured strips between the rows beyond ~25 m, plain grid inside the Hijr. */
/** 0 dry, 1 wet: rain darkens the joints and makes the marble mirror the sky */
export const WET = { value: 0 };
export function floorMaterial(marble: THREE.MeshStandardMaterial) {
  const m = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: .34, metalness: 0, name: 'mataf' }); m.map = marble.map;
  const q = WALLS.map(w => new THREE.Vector4(w.A[0], w.A[1], w.n[0], w.n[1]));
  hook(m, s => {
    s.uniforms.uW = { value: q }; s.uniforms.uWet = WET; s.uniforms.uMar = { get value() { return marble.map; } } as THREE.IUniform;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform float uWet; uniform vec4 uW[4]; uniform sampler2D uMar; float gJ; float gRow;
float h21(vec2 p){p=fract(p*vec2(.1031,.1130)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float lineC(float d,float w,float px){return clamp((w*.5+px*.5-d)/max(px,1e-4),0.,1.)*min(1.,w/max(px,1e-4)*1.2);}
float kaabaD(vec2 p){float d=-1e9;for(int i=0;i<4;i++)d=max(d,dot(p-uW[i].xy,uW[i].zw));return d;}
vec3 paving(vec2 p){
  float px=max(length(dFdx(p)),length(dFdy(p)));px=clamp(px,.0006,40.);
  vec2 gr=vec2(length(dFdx(p)),length(dFdy(p)));px=sqrt(gr.x*gr.y)*.75+px*.25;
  float r=length(p),th=atan(p.y,p.x)+PI;
  // rows: outside 25.3 m each row is 1.60 m incl. a 6 cm strip, inside 1.78 m without strip
  float N,pit,r0,st;
  if(r<15.){N=200.;pit=1.5;r0=0.;st=0.;}else if(r<25.36){N=344.;pit=1.727;r0=15.;st=0.;}else if(r<47.76){N=380.;pit=1.6;r0=25.36;st=.06;}else{N=620.;pit=1.6;r0=47.76;st=.06;}
  float row=floor((r-r0)/pit),f=(r-r0)-row*pit,tw=6.2831853*r/N,c=th/6.2831853*N,ci=floor(c),t=(c-ci)*tw;
  float dt=min(t,tw-t),big=step(mod(ci+(t>tw*.5?1.:0.),6.),.5);
  float j=max(lineC(dt,mix(.004,.013,big),px),max(lineC(min(f,pit-f),.004,px),st>0.?lineC(abs(f-st),.004,px):0.));
  float strip=st>0.?(px<st?1.-smoothstep(st-px*.5,st+px*.5,f):0.):0.; float sa=st>0.?st/pit*smoothstep(.02,.2,px):0.;
  float h=h21(vec2(ci,row+r0*3.)),h2=h21(vec2(ci+31.,row+r0));
  vec3 v=texture2D(uMar,vec2(t+h*7.,f+h2*5.)*.23).rgb; float vf=1.-smoothstep(.01,.06,px); v=mix(vec3(.84,.835,.82),v,.55*vf+.12);
  vec3 col=v*mix(1.,.93+.12*h,.8*(1.-smoothstep(.1,.5,px)))*mix(vec3(1.),vec3(1.,.985,.96),h2*.7);
  vec3 sc=mix(vec3(.70,.53,.40),vec3(.78,.72,.64),step(.45,h));sc=mix(sc,vec3(.46,.44,.43),step(.86,h));sc*=.88+.24*texture2D(uMar,vec2(t*.9,f*3.+h)).r;
  col=mix(col,sc,max(strip,sa*.8));gRow=strip;gJ=j;col=mix(col,vec3(.42,.39,.36),j*.62);
  return col;}`)
      .replace('#include <map_fragment>', `vec3 pv=paving(vWp.xz); float kd=kaabaD(vWp.xz); diffuseColor.rgb*=pv*(1.-.45*exp(-max(kd-.7,0.)*.55)*step(-2.,kd)*(1.-smoothstep(0.,14.,kd)));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.62,gJ)*(.85+.3*pv.g); { float pud=uWet*(.55+.45*smoothstep(.35,.7,h21(floor(vWp.xz*.35))*.4+.6*(.5+.5*sin(vWp.x*.31+sin(vWp.z*.23)*2.)*sin(vWp.z*.27)))); roughnessFactor=mix(roughnessFactor,.05,pud); diffuseColor.rgb*=1.-.34*uWet; }');
  }, 'floor'); m.map = null;
  return m;
}
