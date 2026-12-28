import * as THREE from 'three';
/** Sky model: single scattering through a spherical atmosphere (Rayleigh, Mie, ozone) with a multiple-scattering term, stored in a small table that is redrawn when the sun or the
 *  haze changes. Clouds are marched through a tiling noise texture and lit by the sun and by the same table. Radiance is scaled so that the noon horizon is close to 0.7. */
export type Weather = { name: string; cover: number; dens: number; cirrus: number; haze: number; fog: number; dust: number; rain: number; sun: number; wind: number };
export const WEATHERS: Record<string, Weather> = {
  clear: { name: 'Clear', cover: .10, dens: .5, cirrus: .25, haze: 1, fog: .00011, dust: 0, rain: 0, sun: 1, wind: 1 },
  fair: { name: 'Scattered clouds', cover: .42, dens: .8, cirrus: .45, haze: 1.2, fog: .00014, dust: 0, rain: 0, sun: 1, wind: 1.4 },
  haze: { name: 'Hazy heat', cover: .16, dens: .4, cirrus: .5, haze: 4.5, fog: .00062, dust: .25, rain: 0, sun: .86, wind: .7 },
  overcast: { name: 'Overcast', cover: 1.22, dens: 1.1, cirrus: .8, haze: 2, fog: .00030, dust: 0, rain: 0, sun: .10, wind: 1.6 },
  rain: { name: 'Rain', cover: 1.45, dens: 1.5, cirrus: .9, haze: 3, fog: .0013, dust: 0, rain: 1, sun: .03, wind: 2.4 },
  dust: { name: 'Dust storm', cover: .30, dens: .5, cirrus: .4, haze: 9, fog: .0062, dust: 1, rain: 0, sun: .30, wind: 4 },
};
const ATM = `
const float RG=6360.,RT=6440.; const vec3 BR=vec3(5.802,13.558,33.1)*1e-3; const vec3 BO=vec3(.650,1.881,.085)*1e-3; const float BM=3.996e-3;
vec2 rsi(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h,float hz){return vec3(exp(-h/8.),exp(-h/1.2)*hz,max(0.,1.-abs(h-25.)/15.));}
vec3 ext(vec3 q){return BR*q.x+BM*1.11*q.y+BO*q.z;}
vec3 sunT(vec3 p,vec3 s,float hz){vec2 g=rsi(p,s,RG);float soft=1.;if(g.x>0.&&g.x<1e8)return vec3(0.);float L=rsi(p,s,RT).y,dt=L/10.;vec3 od=vec3(0.);for(int i=0;i<10;i++){vec3 q=p+s*(float(i)+.5)*dt;od+=dens(length(q)-RG,hz)*dt;}return exp(-ext(od));}
vec3 scatter(vec3 rd,vec3 s,float hz,vec3 dustC){vec3 o=vec3(0.,RG+.3,0.);float L=rsi(o,rd,RT).y;vec2 g=rsi(o,rd,RG);if(g.x>0.&&g.x<1e8)L=min(L,g.x);
 float mu=dot(rd,s),pr=.0597*(1.+mu*mu),gg=.76,pm=.1194*(1.-gg*gg)*(1.+mu*mu)/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5)); vec3 T=vec3(1.),c=vec3(0.); float t0=0.;
 vec3 amb=sunT(vec3(0.,RG+12.,0.),normalize(vec3(s.x,max(s.y,-.02)+.04,s.z)),1.)*smoothstep(-.30,.12,s.y);
 for(int i=0;i<24;i++){float t1=L*pow((float(i)+1.)/24.,2.2),dt=t1-t0;vec3 p=o+rd*(t0+dt*.5);t0=t1;vec3 q=dens(length(p)-RG,hz),e=ext(q);vec3 st=exp(-e*dt),S=sunT(p,s,hz);
  vec3 in1=S*(BR*q.x*pr+BM*q.y*pm*dustC)+amb*(BR*q.x+BM*q.y*dustC)*.018; c+=T*in1*(1.-st)/max(e,vec3(1e-6)); T*=st;} return c;}`;
const FULL = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** direction <-> table coordinates: u = bearing from the sun, v = height above the horizon with more rows near it */
const MAP = `vec2 skyUv(vec3 d,vec3 s){vec2 a=normalize(d.xz+1e-6),b=normalize(s.xz+1e-6);float u=acos(clamp(dot(a,b),-1.,1.))/3.14159265;float v=.5+.5*sign(d.y)*sqrt(abs(asin(clamp(d.y,-1.,1.)))/1.5707963);return vec2(u*.992+.004,clamp(v,.004,.996));}`;
export const SK = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector4(0, -1, 0, 0) }, uSunCol: { value: new THREE.Color() }, uGain: { value: 1 }, uNight: { value: 0 }, uLut: { value: null as THREE.Texture | null }, uNoise: { value: null as THREE.Texture | null },
  uW: { value: new THREE.Vector4() } /* cover, density, cirrus, dust */, uOff: { value: new THREE.Vector4() }, uSid: { value: 0 }, uHaze: { value: 1 }, uCity: { value: 0 }, uMoonL: { value: 0 }, uFlash: { value: 0 },
};
const SHADE = `uniform vec3 uSun,uSunCol;uniform vec4 uMoon,uW,uOff;uniform float uGain,uNight,uSid,uHaze,uCity,uMoonL,uFlash;uniform sampler2D uLut,uNoise;
${MAP}
vec3 lut(vec3 d){return texture2D(uLut,skyUv(d,uSun)).rgb*uGain;}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 nightSky(vec3 d){float y=max(d.y,0.);vec3 c=vec3(.0045,.0065,.014)+vec3(.012,.017,.034)*uMoonL;c+=vec3(.040,.030,.023)*uCity*(exp(-y*8.)+.10*exp(-y*1.6));return c;}
vec3 stars(vec3 d){float c=cos(uSid),s=sin(uSid);const float cp=.9309,sp=.3652;vec3 q=vec3(d.x,d.y*cp+d.z*sp,-d.y*sp+d.z*cp);q.xy=mat2(c,-s,s,c)*q.xy;vec3 a=abs(q);float m=max(a.x,max(a.y,a.z));vec3 col=vec3(0.);
 vec2 u;float f;if(m==a.x){u=q.yz/a.x;f=q.x>0.?0.:1.;}else if(m==a.y){u=q.xz/a.y;f=q.y>0.?2.:3.;}else{u=q.xy/a.z;f=q.z>0.?4.:5.;}
 for(int k=0;k<2;k++){float g=k==0?34.:85.;vec2 w=u*g,i=floor(w),r=fract(w)-.5;float h=h31(vec3(i,f*17.+float(k)*7.+3.));vec2 o=(vec2(h31(vec3(i,f+41.)),h31(vec3(i,f+77.)))-.5)*.7;float mag=pow(h,k==0?9.:16.),l=length(r-o),px=max(fwidth(w.x)+fwidth(w.y),1e-3)*.75;l/=max(px*.8,.030);col+=mix(vec3(1.,.82,.62),vec3(.72,.84,1.),h31(vec3(i,f+9.)))*mag*exp(-l*l)*(k==0?.42:.20);}
 return col;}
vec4 moonDisc(vec3 d){float c=dot(d,uMoon.xyz);if(c<.99996)return vec4(0.);const float R=.00454*1.35;vec3 x=normalize(cross(uMoon.xyz,vec3(0.,1.,.001))),y=cross(x,uMoon.xyz);vec2 p=vec2(dot(d,x),dot(d,y))/R;float r2=dot(p,p);if(r2>1.)return vec4(0.);vec3 n=normalize(x*p.x+y*p.y-uMoon.xyz*sqrt(1.-r2));float l=smoothstep(-.02,.22,dot(n,uSun));
 float ma=texture2D(uNoise,p*.13+.37).r*.6+texture2D(uNoise,p*.42+.1).g*.4;return vec4(vec3(1.,.97,.90)*mix(.45,1.,smoothstep(.36,.62,ma))*l,smoothstep(1.,.93,r2));}
float cld(vec3 p,float lod){vec2 q=p.xz*.000048+uOff.xy;float h=(p.y-1500.)/1100.;if(h<0.||h>1.)return 0.;float cv=uW.x;float b=textureLod(uNoise,q,lod).r*.80+textureLod(uNoise,q*2.7+.31,lod).r*.20;
 float thr=1.-cv*.80,top=mix(.30,1.,smoothstep(thr,thr+.26,b));float base=(b-thr)/(.16+.20*cv);base*=smoothstep(0.,.07,h)*(1.-smoothstep(top*.55,top,h));if(base<=0.)return 0.;
 float d=textureLod(uNoise,q*7.1+uOff.zw+vec2(h*.23,h*.17),lod*.6).g*.62+textureLod(uNoise,q*19.7+uOff.zw*2.+vec2(-h*.41,h*.3),lod*.6).g*.38;float er=(1.-d)*mix(.55,1.25,h)*(1.-cv*.45);return clamp((base-er)*2.4,0.,1.);}
/** rgb = light, a = cover */
vec4 clouds(vec3 d,vec3 back,float jit,int N){if(d.y<.012||uW.x<.02)return vec4(0.);float R=6371000.;float t0=(sqrt(R*R*d.y*d.y+2.*R*1500.)-R*d.y),t1=(sqrt(R*R*d.y*d.y+2.*R*2600.)-R*d.y);t1=min(t1,t0+9000.);if(t0>60000.)return vec4(0.);
 float n=float(N),dt=(t1-t0)/n;vec3 S=uSun.y>-.12?uSun:uMoon.xyz;float mu=dot(d,S);float ph=.62+.45*pow(.5+.5*mu,5.)+2.4*pow(max(mu,0.),40.);vec3 am=lut(normalize(vec3(d.x*.3,1.,d.z*.3)))*1.05+lut(normalize(vec3(d.x,.18,d.z)))*.42+nightSky(vec3(0.,.12,0.))*.9*uNight+vec3(.060,.050,.041)*uCity*uNight+uFlash;am=mix(am,vec3(dot(am,vec3(.3,.5,.2)))*vec3(.98,1.,1.04),clamp(uW.x*.9-.1,0.,.88));vec3 sl=uSunCol*1.55+vec3(.10,.12,.16)*uMoonL*uNight;float T=1.;vec3 c=vec3(0.);float lod=clamp(log2(t0/9000.),0.,3.);
 for(int i=0;i<16;i++){if(i>=N||T<.03)break;vec3 p=d*(t0+dt*(float(i)+jit));float q=cld(p,lod);if(q>.004){float e=q*uW.y*.016;float o=cld(p+S*130.,lod+.5)*130.+cld(p+S*380.,lod+1.)*330.;o*=uW.y*.0075;float li=exp(-o)*.72+exp(-o*.22)*.28;li*=1.-exp(-q*9.)*.30;float h=clamp((p.y-1500.)/1100.,0.,1.);vec3 L=sl*li*ph+am*mix(.50,1.05,h)*mix(1.,.55,uW.x*uW.y*.6);float a=1.-exp(-e*dt);c+=T*a*L;T*=1.-a;}}
 back=mix(back,vec3(dot(back,vec3(.3,.5,.2)))*vec3(.98,1.,1.03),clamp(uW.x*1.4-.7,0.,.85));float far=exp(-t0/21000.);return vec4(mix(back*(1.-T),c,far),(1.-T));}
vec3 skyAll(vec3 d,float jit,int N,float disc){vec3 b=lut(d);vec3 col=b;float up=smoothstep(-.01,.05,d.y);
 float ext=exp(-.12*uHaze/max(d.y+.04,.05)); vec3 nt=nightSky(d); if(uNight>.01&&disc>.5){nt+=stars(d)*up*ext*(1.-.55*uCity);} col+=nt*uNight;
 if(disc>.5){vec4 m=moonDisc(d);col=mix(col,col*.6+m.rgb*mix(.55,1.5,uNight)*up,m.a);float c=dot(d,uMoon.xyz);col+=vec3(.5,.6,.8)*uMoonL*uNight*.05*pow(max(c,0.),900.);
  float a=dot(d,uSun);float ds=smoothstep(.9999880,.9999905,a);col+=uSunCol*ds*42.*smoothstep(-.012,.0,d.y);col+=uSunCol*(pow(max(a,0.),2600.)*1.2+pow(max(a,0.),260.)*.10)*uHaze*.6;}
 // high ice clouds
 if(uW.z>.01&&d.y>.02){vec2 q=d.xz/(d.y+.10)*.10+uOff.xy*2.;float w=texture2D(uNoise,vec2(q.x*.8+q.y*.2,q.y*2.6-q.x*.6)+texture2D(uNoise,q*.6).g*.10).b;float k=smoothstep(.66-uW.z*.34,1.02,w)*uW.z*smoothstep(.02,.22,d.y);float mu=max(dot(d,uSun),0.);col=mix(col,col*.72+uSunCol*(.20+.55*pow(mu,14.))+lut(vec3(0.,1.,0.))*.25+nt*.4*uNight,k*.62);}
 vec4 c=clouds(d,b,jit,N);col=col*(1.-c.a)+c.rgb; if(uW.w>.01){vec3 hz=lut(normalize(vec3(d.x,.03,d.z)));hz=vec3(dot(hz,vec3(.35,.5,.15)))*vec3(1.04,.86,.63)+vec3(.030,.022,.015)*uCity;col=mix(col,hz*mix(.72,1.,exp(-max(d.y,0.)*2.)),clamp(uW.w*(1.05*exp(-max(d.y,0.)*.9)+.35),0.,.97)*smoothstep(.0,.25,uW.w));} return col;}`;
export class SkyDome {
  mesh: THREE.Mesh; private lut: THREE.WebGLRenderTarget; private lm: THREE.ShaderMaterial; private fs = new FullScreen(); env: THREE.Mesh; envMat: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer) {
    this.lut = new THREE.WebGLRenderTarget(160, 192, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); SK.uLut.value = this.lut.texture; SK.uNoise.value = this.noise();
    this.lm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uS: { value: new THREE.Vector3() }, uH: { value: 1 }, uD: { value: new THREE.Color(1, 1, 1) } }, vertexShader: FULL, fragmentShader: `varying vec2 vU;uniform vec3 uS,uD;uniform float uH;${ATM}\nvoid main(){float az=clamp((vU.x-.004)/.992,0.,1.)*3.14159265,w=vU.y*2.-1.,el=sign(w)*w*w*1.5707963;el=max(el,.0015);vec3 s=normalize(vec3(length(uS.xz),uS.y,0.));vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));gl_FragColor=vec4(scatter(d,s,uH,uD)*22.,1.);}` });
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SK as unknown as Record<string, THREE.IUniform>, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;${SHADE}\nvoid main(){vec3 d=normalize(vD);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(min(skyAll(d,j,16,1.),vec3(60.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.name = 'sky';
    // what the objects see: the same sky, plus the sunlit marble below and the pale arcade ring at the horizon
    this.envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...SK, uFl: { value: new THREE.Color() }, uAr: { value: new THREE.Color() }, uFlood: { value: 0 } } as unknown as Record<string, THREE.IUniform>, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;uniform vec3 uFl,uAr;uniform float uFlood;${SHADE}\nvoid main(){vec3 d=normalize(vD);vec3 c=skyAll(vec3(d.x,max(d.y,.0),d.z),.5,6,0.);c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.55);c+=uFlood*vec3(.085,.075,.062);c=mix(c,uAr,smoothstep(.22,.10,d.y)*.8);c=mix(c,uFl,smoothstep(.01,-.04,d.y));if(uFlood>.02){float a=atan(d.z,d.x);float m=pow(.5+.5*cos(a*9.),30.)*smoothstep(.05,0.,abs(d.y-.30));c+=vec3(6.,5.8,5.2)*m*uFlood;}gl_FragColor=vec4(min(c,vec3(12.)),1.);}` });
    this.env = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), this.envMat);
  }
  /** tiling cloud noise, made once on the graphics card: r = cloud shapes, g = detail, b = streaks */
  private noise() {
    const S = 512, rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: FULL, fragmentShader: `varying vec2 vU;vec2 h2(vec2 p,float n){p=mod(p,n);vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+.13);a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
 float pn(vec2 x,float n){x*=n;vec2 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);float r[4];for(int k=0;k<4;k++){vec2 o=vec2(float(k%2),float(k/2));vec2 g=h2(i+o,n)*2.-1.;r[k]=dot(normalize(g+1e-4),f-o);}return .5+.7*mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y);}
 float wn(vec2 x,float n){x*=n;vec2 i=floor(x),f=fract(x);float m=1.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 o=vec2(float(a),float(b));m=min(m,length(o+h2(i+o,n)-f));}return 1.-m;}
 float fbm(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*pn(p,n);n*=2.;a*=.5;}return s/.97;} float wf(vec2 p,float n){return wn(p,n)*.625+wn(p,n*2.)*.25+wn(p,n*4.)*.125;}
 void main(){float p=fbm(vU,5.),w=wf(vU,7.);float base=clamp((p-(1.-w)*.55)/(1.-(1.-w)*.55)*1.15+.12,0.,1.);base=smoothstep(.22,.86,base);float det=wf(vU,16.)*.6+fbm(vU,12.)*.4;gl_FragColor=vec4(base,det,fbm(vU+fbm(vU,4.)*.15,6.),1.);}` });
    this.fs.draw(this.r, m, rt); m.dispose(); rt.texture.anisotropy = 4; return rt.texture;
  }
  table(sun: THREE.Vector3, haze: number, dust: number) { this.lm.uniforms.uS.value.copy(sun); this.lm.uniforms.uH.value = haze; (this.lm.uniforms.uD.value as THREE.Color).setRGB(1, 1 - .20 * dust, 1 - .46 * dust); this.fs.draw(this.r, this.lm, this.lut); }
}
export class FullScreen { private q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); constructor() { this.q.frustumCulled = false; }
  draw(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget | null) { const o = r.getRenderTarget(), a = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; this.q.material = m; r.setRenderTarget(to); r.render(this.q, this.c); r.setRenderTarget(o); r.shadowMap.needsUpdate = a; } }
/** the same physics on the CPU: colour of direct sunlight, and light arriving from one direction (for the fog) */
const BR = [5.802e-3, 13.558e-3, 33.1e-3], BO = [.65e-3, 1.881e-3, .085e-3], BM = 3.996e-3 * 1.11;
export function sunColour(sy: number, haze: number): [number, number, number] { // sy = sine of the sun's height
  const RG = 6360, p = RG + .3, L = -p * sy + Math.sqrt(Math.max(p * p * sy * sy - p * p + 6440 * 6440, 0)), n = 40, dt = L / n; let r = 0, m = 0, o = 0; for (let i = 0; i < n; i++) { const t = (i + .5) * dt, h = Math.max(0, Math.sqrt(p * p + t * t + 2 * p * t * sy) - RG); r += Math.exp(-h / 8) * dt; m += Math.exp(-h / 1.2) * haze * dt; o += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt; }
  const vis = Math.max(0, Math.min(1, (sy + .0145) / .010)); return [0, 1, 2].map(k => vis * Math.exp(-(BR[k] * r + BM * m + BO[k] * o))) as [number, number, number];
}
