import * as THREE from 'three';
import { GI, GI_PARS } from './gi';
import LO from './data/texlo.json';
import FIRST from './data/texfirst.json';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
/** shared uniforms: night glow of lit interiors, day bounce */
export const U = { glow: { value: new THREE.Color(0, 0, 0) }, time: { value: 0 }, night: { value: 0 } };
let ktx: KTX2Loader; let maxAniso = 8;
const cache = new Map<string, THREE.Texture>(); const jobs: Promise<unknown>[] = [];
export function initTex(r: THREE.WebGLRenderer) {
  ktx = new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').detectSupport(r).setWorkerLimit(3);
  maxAniso = Math.min(8, r.capabilities.getMaxAnisotropy());
}
export const texBytes = () => { let b = 0; for (const t of cache.values()) for (const m of (t as THREE.CompressedTexture).mipmaps ?? []) b += (m as { data?: ArrayBufferView }).data?.byteLength ?? 0; return b; };
let settled = 0; /** share of the textures that have arrived, 0 to 1 */ export const texShare = () => jobs.length ? settled / jobs.length : 0;
export const texReady = () => Promise.all(jobs);
/** eight textures at a time: fast, and the PC never holds many decoded images at once */
const blanks = new Map<string, THREE.Texture>(), blank = (k: string, rep: THREE.Vector2) => { const c = k + rep.x + ',' + rep.y; let t = blanks.get(c); if (!t) { t = new THREE.DataTexture(new Uint8Array(k === 'normalMap' ? [128, 128, 255, 255] : [255, 255, 255, 255]), 1, 1); if (k === 'map' || k === 'emissiveMap') t.colorSpace = THREE.SRGBColorSpace; t.repeat.copy(rep); t.needsUpdate = true; blanks.set(c, t); } return t; };
const LANES = 8; let busy = 0; const waiting: (() => void)[] = [], loads = new Map<string, Promise<THREE.Texture>>();
/** the largest textures come twice: first a smaller size of the same picture (tools/texlo.mjs), so that the page opens soon, then the full one takes its place */
const small = new Set<string>(LO), later: string[] = []; let filling = false;
const read = async (f: string, n: string) => { const t = await ktx.loadAsync(`${import.meta.env.BASE_URL}tex/${f}.ktx2`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (n.endsWith('_col')) t.colorSpace = THREE.SRGBColorSpace; return t; };
const load = (n: string) => { let p = loads.get(n); if (!p) { p = (async () => { if (busy >= LANES) await new Promise<void>(r => waiting.push(r)); busy++; try { const t = await read(small.has(n) ? 'lo/' + n : n, n); cache.set(n, t); if (small.has(n)) { later.push(n); if (filling) void fillTex(); } return t; } finally { busy--; waiting.shift()?.(); } })(); loads.set(n, p); } return p; };
/** the full textures, one after the other, after the page has opened. The picture is changed inside the texture that the materials already use, so no shader has to be built again */
let at = false; export const texFull = () => later.length === 0 && !at;
export async function fillTex() {
  filling = true; if (at) return; at = true; const rank = (n: string) => /^(sitara|door)_/.test(n) ? 0 : /^(strip|granite|weave)/.test(n) ? 1 : 2; let bad = 0;
  while (later.length) {
    let i = 0; later.forEach((n, k) => { if (rank(n) < rank(later[i])) i = k; }); const n = later.splice(i, 1)[0];
    try { const t = await read(n, n), old = cache.get(n); await new Promise(r => { requestAnimationFrame(r); setTimeout(r, 200); }); /* a page in the background draws no frames */ for (const q of used.get(n) ?? []) { q.dispose(); q.source = t.source; q.mipmaps = t.mipmaps; q.needsUpdate = true; } cache.set(n, t); old?.dispose(); }
    catch (e) { if (++bad < 4) { later.push(n); await new Promise(r => setTimeout(r, 3000 * bad)); } else { console.warn('texture', n, e); break; } } // a line that breaks off: the smaller picture stays
  }
  at = false;
}
/** the textures of the materials, by name */
const used = new Map<string, THREE.CompressedTexture[]>();
/** fetches the textures of the first picture while the scene is still being built (list: src/data/texfirst.json, it only saves time and need not be complete) */
export const early = () => { for (const n of FIRST) load(n).catch(() => { }); };
/** grain of the grey outer marble and veins of the white one, shared by several materials */
export const GRAIN = { value: new THREE.DataTexture(new Uint8Array([150, 152, 156, 255]), 1, 1) as THREE.Texture }, VEIN = { value: new THREE.DataTexture(new Uint8Array([240, 238, 234, 255]), 1, 1) as THREE.Texture };
export const loadStone = () => { GRAIN.value.needsUpdate = VEIN.value.needsUpdate = true; for (const [n, u] of [['grainstone_col', GRAIN], ['whitevein_col', VEIN]] as [string, { value: THREE.Texture }][]) jobs.push(load(n).then(t => { u.value = t; }).catch(e => console.warn('texture', n, e)).then(() => { settled++; })); };
const slots: { m: THREE.Material; k: string; n: string; rep: THREE.Vector2; srgb: boolean }[] = [];
function want(m: THREE.MeshStandardMaterial, k: string, n: string, rep: THREE.Vector2) {
  (m as unknown as Record<string, unknown>)[k] = blank(k, rep); // a stand-in, so that the shaders compile while the textures are still on their way
  const j = load(n).then(t0 => { const t = cache.get(n) ?? t0; // the full one, if it is already there
    const q = t.clone(); q.repeat.set(rep.x, -rep.y); q.offset.set(0, 1); q.needsUpdate = true; if (small.has(n)) (used.get(n) ?? used.set(n, []).get(n)!).push(q as THREE.CompressedTexture); // KTX2 rows run top-down: v is turned so that images (and all lettering) stand upright
    (m as unknown as Record<string, unknown>)[k] = q; m.needsUpdate = true;
  }).catch(e => console.warn('texture', n, e));
  jobs.push(j); void j.then(() => settled++); slots.push({ m, k, n, rep, srgb: true });
}
/** vertex AO + warm interior glow at night. AO multiplies only indirect light. */
export function hook(m: THREE.MeshStandardMaterial, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void, key = '') {
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = U.glow; s.uniforms.uTime = U.time; s.uniforms.uNight = U.night; Object.assign(s.uniforms, GI);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aob; varying float vAob;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAob = aob;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAob; uniform vec3 uGlow; uniform float uNight;' + GI_PARS)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n float aoc=clamp(vAob,0.,1.); float gIn=0.;\n#ifdef USE_FOG\n vec3 gW=cameraPosition+vFogW, gN=inverseTransformDirection(normal,viewMatrix), gQ=giAt(gW,gN); gIn=giIn(gQ);\n if(gIn>0.){ float gv=giS(texture(uGV,gQ),gN), gl=giS(texture(uGL,gQ),gN); float gd=mix(1.,smoothstep(.19,.31,texture(uGV,gQ).x),gIn); reflectedLight.directDiffuse*=gd; reflectedLight.directSpecular*=gd; reflectedLight.indirectDiffuse*=mix(1.,gv/(max(sqrt(aoc),.45)),gIn); reflectedLight.indirectSpecular*=mix(1.,.15+.85*gv,gIn); reflectedLight.indirectDiffuse+=BRDF_Lambert(material.diffuseColor)*vec3(1.,.90,.76)*(gl*uGK.y*max(uNight,.45*(1.-gv))*gIn); }\n#endif\n reflectedLight.indirectDiffuse *= aoc*sqrt(aoc); reflectedLight.indirectSpecular *= aoc*aoc; totalEmissiveRadiance += diffuseColor.rgb * uGlow * smoothstep(.02,.75,1.-aoc)*(1.-.8*gIn);');
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'h' + key; m.userData.plain = !extra; return m;
}
export type MatOpts = { tex?: string; tile?: [number, number]; color?: number; rough?: number; metal?: number; normal?: number; env?: number; alpha?: boolean; side?: THREE.Side; noCol?: boolean; mask?: string; emissive?: number; bright?: number; thread?: boolean; polished?: boolean; map?: string; glow?: string };
/** light of the halls on the rear of the marble arcade: only while the courtyard is drawn for somebody inside (main.ts) */
export const INLIT = { value: 0 };
const rearLit = (s: THREE.WebGLProgramParametersWithUniforms) => { s.uniforms.uInlit = INLIT; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uInlit;').replace('#include <opaque_fragment>', `
#ifdef USE_FOG
 if(uInlit>0.){ float rr=length(gW.xz),f=dot(gN.xz,gW.xz)/max(rr,1.); outgoingLight+=diffuseColor.rgb*vec3(1.,.96,.88)*uInlit*smoothstep(-.15,.75,max(f,abs(gN.y)*.6))*clamp(vAob,.3,1.)*step(gW.y,20.3)*step(60.,rr)*step(rr,115.); }
#endif
#include <opaque_fragment>`); };
const mats = new Map<string, THREE.MeshStandardMaterial>();
/** uv of the geometry is in metres; tile = metres covered by one texture repeat */
export function mat(name: string, o: MatOpts = {}) {
  let m = mats.get(name); if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? (o.tex ? 1 : 0), side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1, name });
  if (o.bright) m.color.setScalar(o.bright);
  if (o.emissive) m.emissive.set(o.emissive);
  if (o.alpha) m.alphaTest = .5;
  const rep = new THREE.Vector2(1 / (o.tile?.[0] ?? 1), 1 / (o.tile?.[1] ?? 1));
  if (o.tex) { if (!o.noCol) want(m, 'map', o.tex + '_col', rep); want(m, 'normalMap', o.tex + '_nrm', rep); want(m, 'roughnessMap', o.tex + '_orm', rep); m.normalScale.set(o.normal ?? 1, -(o.normal ?? 1)); }
  if (o.map) want(m, 'map', o.map, rep); if (o.glow) { m.emissive.set(0xffffff); want(m, 'emissiveMap', o.glow, rep); }
  if (o.mask) want(m, 'alphaMap', o.mask, rep), m.alphaTest = .5;
  // thread: gold embroidery in daylight is a paler, less orange gold than the traced colour. polished: the frame is fixed to a dark wall in an open white court, so
  // mirror directions that turn back to the wall are dark, the crowd and arcade band is mid grey, the sky and the marble floor stay bright.
  hook(m, o.thread ? s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 c=diffuseColor.rgb; float g=clamp((c.r-c.b)*2.,0.,1.); c.g+=.24*(c.r-c.g)*g; c.b+=.07*(c.r-c.b)*g; diffuseColor.rgb=c; }'); }
    : o.polished ? s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 R=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); float o=dot(R,vec3(.962,0.,.271)); float k=mix(.26,1.,smoothstep(-.35,.35,o+.35*max(R.y,0.))); k*=1.-.42*exp(-pow((R.y-.03)/.16,2.)); reflectedLight.indirectSpecular*=k; }'); } : name === 'greymarble' ? s => { s.uniforms.uGrain = GRAIN; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;').replace('#include <map_fragment>', `#ifdef USE_NORMALMAP
 { vec2 q=vNormalMapUv*vec2(4.,6.); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q); vec4 r=fract(sin(vec4(dot(i,vec2(12.98,78.23)),dot(i,vec2(39.35,11.13)),dot(i,vec2(73.16,52.23)),dot(i,vec2(27.62,57.58))))*43758.5); vec2 u=vNormalMapUv*1.25,dx=dFdx(u),dy=dFdy(u); vec2 fl=vec2(r.x<.22?-1.:1.,r.y<.12?-1.:1.); u*=fl; dx*=fl; dy*=fl; if(r.z>.96){u=u.yx;dx=dx.yx;dy=dy.yx;} float z=.8+.5*r.w; vec3 c=textureGrad(uGrain,u*z+r.xy*7.,dx*z,dy*z).rgb;
  float w=max(fwidth(q.x),fwidth(q.y)); vec2 f=abs(fract(q)-.5); float jt=max(smoothstep(.4955-w,.4965,f.x),smoothstep(.4935-w,.4955,f.y))*clamp(1.3-w*5.,0.,1.); c=mix(c,vec3(.34,.345,.355),.42)*(.95+.11*r.z)*(1.-.24*jt); diffuseColor.rgb*=c*1.55*mix(vec3(1.02,.995,.955),vec3(.985,.995,1.01),r.w)*mix(vec3(1.),vec3(.99,1.05,1.15),uNight); }
#endif`); }
    : name === 'minpanel' || name === 'veined' ? s => { s.uniforms.uVein = VEIN; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uVein;').replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
 { vec2 q=vMapUv*vec2(4.,8.); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q); vec3 r=fract(sin(vec3(dot(i,vec2(12.98,78.23)),dot(i,vec2(39.35,11.13)),dot(i,vec2(73.16,52.23))))*43758.5); vec2 u=vMapUv*1.7,dx=dFdx(u),dy=dFdy(u); if(r.x>.5){u.x=-u.x;dx.x=-dx.x;dy.x=-dy.x;} vec3 c=textureGrad(uVein,u+r.yz*5.,dx,dy).rgb; diffuseColor.rgb*=mix(vec3(1.),c*c*1.13,.95)*(.92+.10*r.z)*mix(vec3(1.),vec3(1.,.985,.955),r.y*.8); float w=max(fwidth(q.x),fwidth(q.y)); vec2 f=abs(fract(q)-.5); diffuseColor.rgb*=1.-.26*max(smoothstep(.4945-w,.4965,f.x),smoothstep(.491-w,.4945,f.y))*clamp(1.2-w*5.,0.,1.); }
#endif`); }
    : name === 'spandrel' ? s => { rearLit(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 c=diffuseColor.rgb; float l=dot(c,vec3(.33)); diffuseColor.rgb=mix(c,vec3(.80,.775,.715)*(.80+.26*smoothstep(.10,.75,l)),.86); }'); } // carved white marble: the ground of the pattern is only a little darker than its ribs
    : name === 'sandstone' ? s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 c=diffuseColor.rgb; float l=dot(c,vec3(.3,.5,.2)); diffuseColor.rgb=mix(c,vec3(l)*vec3(1.14,1.0,.74),.42)*vec3(1.13,1.15,1.10); }'); }
    : name === 'diamond' ? s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb*1.15,vec3(.66,.60,.48),.55);'); }
    : name === 'diamondp' ? s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=vec3(.86,.87,.89)*mix(.70,1.,smoothstep(.36,.62,dot(diffuseColor.rgb,vec3(.33))));'); }
    : name === 'diamondw' ? s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=vec3(.84,.83,.79)*mix(.74,1.,smoothstep(.42,.62,dot(diffuseColor.rgb,vec3(.33))));'); }
    : undefined, o.thread ? 'th' : o.polished ? 'po' : name === 'greymarble' ? 'gm' : name === 'minpanel' || name === 'veined' ? 'wm' : name === 'diamond' ? 'di' : name === 'diamondw' ? 'dw' : name === 'diamondp' ? 'dp' : name === 'spandrel' ? 'sp' : name === 'sandstone' ? 'ss' : ''); mats.set(name, m); return m;
}

const KEEP = ['dial', 'lampglass'];
/** plain materials that shine at night: they share the draw call of the plain parts too, their kind travels with the roughness (light.ts and world.ts hold the same colours for the single materials) */
export const GLOWS: Record<string, number> = { bulb: 1, flood: 2, opening: 3, hall: 4, greenroof: 5, arcmarble: 6 };
/** a material that is only a colour, a roughness and a metalness: such parts can share one draw call */
export const isPlain = (x: THREE.Material) => { const m = x as THREE.MeshStandardMaterial; if (GLOWS[m.name] && !m.map) return true; return !!m.userData.plain && !m.transparent && m.side === THREE.FrontSide && !m.alphaTest && !KEEP.includes(m.name) && !slots.some(s => s.m === m) && !m.vertexColors && !(m.emissive.r + m.emissive.g + m.emissive.b) && m.envMapIntensity === 1; };
/** shared material of merged plain parts: colour, roughness and metalness come from the vertices */
export function paintMat() { let m = mats.get('paint'); if (m) return m; m = mat('paint'); m.vertexColors = true; hook(m, s => { rearLit(s); s.uniforms.uVein = VEIN; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rmv; varying vec2 vRm; varying vec2 vPu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm=rmv; vPu=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm; varying vec2 vPu; uniform sampler2D uVein;').replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 c=diffuseColor.rgb; float w=smoothstep(.42,.62,min(c.r,min(c.g,c.b)))*(1.-step(.05,vRm.y)); if(floor(vRm.x/4.+.01)>5.5){ vec2 q=vPu/vec2(1.45,.92); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q); vec3 r=fract(sin(vec3(dot(i,vec2(12.98,78.23)),dot(i,vec2(39.35,11.13)),dot(i,vec2(73.16,52.23))))*43758.5); vec2 u=vPu*.42,dx=dFdx(u),dy=dFdy(u); if(r.x>.5){u.x=-u.x;dx.x=-dx.x;dy.x=-dy.x;} vec3 v=textureGrad(uVein,u+r.yz*5.,dx,dy).rgb; float e=max(fwidth(q.x),fwidth(q.y)); vec2 f=abs(fract(q)-.5); diffuseColor.rgb*=mix(vec3(1.),v*1.06,.42)*(.95+.06*r.z)*mix(vec3(1.),vec3(1.,.99,.97),r.y*.8)*(1.-.17*max(smoothstep(.4945-e,.4965,f.x),smoothstep(.491-e,.4945,f.y))*clamp(1.2-e*5.,0.,1.)); } else { vec3 v=texture2D(uVein,vPu*.31).rgb; diffuseColor.rgb*=mix(vec3(1.),v*v*1.22,w*.8); } }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float gK=floor(vRm.x/4.+.01); roughnessFactor=gK>5.5?.48:vRm.x-gK*4.;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 { float k=floor(vRm.x/4.+.01); if(k>.5) totalEmissiveRadiance+=k<1.5?vec3(1.,.74,.42)*4.*uNight:k<2.5?vec3(1.,.95,.84)*(.12+3.6*uNight):k<3.5?vec3(1.,.82,.56)*(.012+.40*uNight):k<4.5?diffuseColor.rgb*vec3(1.,.90,.74)*(.20+.42*uNight):k<5.5?vec3(.0137,.2747,.0844)*.55*max(0.,1.4*uNight-.4):vec3(0.); }`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=vRm.y;'); }, 'paint'); return m; }
