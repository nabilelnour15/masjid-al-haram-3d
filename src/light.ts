import * as THREE from 'three';
import { U, mat } from './mats';
import { LodSet, COREPARTS, S } from './lod';
import { SkyDome, SK, WEATHERS, Weather, sunColour } from './sky';
import { sunAt, moonAt, sidereal, makkahNow, Day } from './astro';
/** objects that never take part in the shadow pass (crowd, rain, markers) */
export const NOSHADOW: THREE.Object3D[] = [];
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const curve = (p: [number, number][], x: number) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * (x - a) / (c - a); } return p[p.length - 1][1]; };
// ---- haze: replaces the plain fog of three.js in every material. Its colour is read from the sky table in the direction of the view, so distant things melt into the sky behind them.
export const FOG = { uFogP: { value: new THREE.Vector4(.0003, 900, 0, 0) }, uGrey: { value: 0 } }; // density, height scale, dust, night glow
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif'; THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogW = transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 varying vec3 vFogW; uniform vec4 uFogP; uniform float uGrey; uniform sampler2D uLut; uniform vec3 uSun; uniform float uGain; uniform float uCity;
 vec3 hazeCol(vec3 d){ d=normalize(vec3(d.x,max(d.y,0.)+.03,d.z)); vec2 a=normalize(d.xz+1e-6),b=normalize(uSun.xz+1e-6); float u=acos(clamp(dot(a,b),-1.,1.))/3.14159265,v=.5+.5*sqrt(asin(d.y)/1.5707963); vec3 c=texture2D(uLut,vec2(u*.992+.004,v)).rgb*uGain; c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(.98,.99,1.03),max(.45,uGrey));c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(1.0,.80,.56),uFogP.z*.75); return c+vec3(.030,.024,.019)*uFogP.w*(1.+2.*uFogP.z); }
 float farK(){ vec3 w=cameraPosition+vFogW; float r=length(w.xz); return mix(1.,max(smoothstep(560.,200.,r),.16+.20*smoothstep(900.,500.,r)),uFogP.w); }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 { float L=length(vFogW); vec3 fd=vFogW/max(L,1e-4); float k=vFogW.y/uFogP.y; float od=uFogP.x*exp(-max(cameraPosition.y,0.)/uFogP.y)*L*(abs(k)>1e-3?(1.-exp(-k))/k:1.); gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(fd),1.-exp(-od)); }
#endif`;
// at night the floodlights belong to the mosque: they fade out over the plazas, and the city beyond keeps only a little stray light
{ const C = THREE.ShaderChunk, a = 'getDirectionalLightInfo( directionalLight, directLight );'; if (!C.lights_fragment_begin.includes(a)) console.error('light patch'); C.lights_fragment_begin = C.lights_fragment_begin.replace(a, a + '\n#ifdef USE_FOG\n directLight.color*=farK();\n#endif\n'); C.lights_fragment_end = '#ifdef USE_FOG\n { float fk=farK();\n #if defined( RE_IndirectDiffuse )\n irradiance*=fk;\n #endif\n #if defined( RE_IndirectSpecular )\n radiance*=fk;\n #endif\n }\n#endif\n' + C.lights_fragment_end; }
/** gives a material the haze inputs; call after its own onBeforeCompile is set */
export function withHaze(m: THREE.Material) { if (m.userData.haze || (m as THREE.ShaderMaterial).isShaderMaterial) return; m.userData.haze = true; const f = m.onBeforeCompile.bind(m), k = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { f(s, r); Object.assign(s.uniforms, FOG, { uLut: SK.uLut, uSun: SK.uSun, uGain: SK.uGain, uCity: SK.uCity }); }; m.customProgramCacheKey = () => k + '|hz'; }
export const hazeAll = (o: THREE.Object3D) => o.traverse(x => { const m = (x as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(withHaze); });
/** Sun, sky, floodlights and weather for any day and hour. */
export class Light {
  sun = new THREE.DirectionalLight(0xffffff, 3); dome: SkyDome; sky: THREE.Mesh; day: Day = { y: 2026, m: 6, d: 21 }; hour = 16.75; speed = 0; /** exposure of the outside scene; the halls have their own */ exposure = 1; weather = 'clear'; W: Weather = { ...WEATHERS.clear }; private last = new THREE.Vector3(1e9, 0, 0); private lastR = 0; dirty = true;
  keyDir = new THREE.Vector3(0, 1, 0); alt = 30; az = 270; flood = 0; wet = 0; /** light level of the scene in EV at ISO 100, for the camera */ ev = 15; onNight: ((n: number) => void)[] = [];
  private pm: THREE.PMREMGenerator; private envS = new THREE.Scene(); private envT: THREE.WebGLRenderTarget | null = null; private tick = 1; private stale = true; private done = { h: -99, d: 0, w: '' }; private sunDirOld = new THREE.Vector3(); private wind = 0;
  get night() { return this.flood > .5; }
  constructor(public scene: THREE.Scene, public r: THREE.WebGLRenderer) {
    this.dome = new SkyDome(r); this.sky = this.dome.mesh; scene.add(this.sky); this.envS.add(this.dome.env); this.pm = new THREE.PMREMGenerator(r); scene.fog = new THREE.FogExp2(0xffffff, .0001);
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.bias = -.0004; sh.normalBias = .035; sh.camera.near = 10; sh.camera.far = 700; this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; this.step(0, true);
  }
  /** true while the clock shows the present moment in Makkah; any other time that is chosen ends it */ live = false; now() { const n = makkahNow(); this.setTime(n.h, n.day); this.live = true; this.speed = 1; }
  setTime(h: number, day?: Day) { this.live = false; this.hour = ((h % 24) + 24) % 24; if (day) this.day = day; }
  setWeather(k: string, now = false) { this.weather = k; if (now) { this.W = { ...WEATHERS[k] }; this.wet = this.W.rain; } }
  /** advances the clock and the weather; heavier updates (sky table, reflections, shadow) are spread out */
  step(dt: number, force = false) {
    if (this.speed) { let h = this.hour + dt * this.speed / 3600; while (h >= 24) { h -= 24; const t = new Date(Date.UTC(this.day.y, this.day.m - 1, this.day.d + 1)); this.day = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; } this.hour = h; }
    const T = WEATHERS[this.weather], W = this.W as unknown as Record<string, number>, k = force ? 1 : 1 - Math.exp(-dt / 1.6); let move = 0; for (const n of ['cover', 'dens', 'cirrus', 'haze', 'fog', 'dust', 'rain', 'sun', 'wind']) { const g = (T as unknown as Record<string, number>)[n], d = (g - W[n]) * k; W[n] += d; move += Math.abs(d) / (Math.abs(g) + .05); } this.W.name = T.name; this.wet += ((this.W.rain > .3 ? 1 : 0) - this.wet) * (force ? 1 : 1 - Math.exp(-dt / (this.W.rain > .3 ? 5 : 40)));
    const s = sunAt(this.day, this.hour), m = moonAt(this.day, this.hour); this.alt = s.alt; this.az = s.az; SK.uSun.value.set(...s.dir); SK.uMoon.value.set(m.dir[0], m.dir[1], m.dir[2], m.lit); SK.uSid.value = sidereal(this.day, this.hour);
    // the exposure of the picture follows the falling light, as the eye does; floodlights take over at dusk
    const gain = Math.pow(2, curve([[-18, 6.2], [-12, 6.2], [-6, 5.2], [-3, 3.6], [0, 1.9], [5, .75], [12, .25], [25, 0]], s.alt)), F = this.flood = 1 - sm(-4, 5, s.alt), w = this.W, c = sunColour(s.dir[1], .6 + w.haze * .5), dim = Math.min(gain, 2.4) * w.sun;
    SK.uGain.value = gain * (1 - .30 * w.cover * w.dens * .6); SK.uNight.value = 1 - sm(-14, -3, s.alt); SK.uHaze.value = w.haze; SK.uCity.value = F * (1 + w.dust + .5 * w.cover); SK.uMoonL.value = m.lit * sm(-2, 12, m.alt) * (1 - .8 * w.cover); (SK.uSunCol.value as THREE.Color).setRGB(c[0] * dim, c[1] * dim, c[2] * dim); SK.uW.value.set(w.cover, w.dens, w.cirrus, w.dust);
    this.wind += dt * w.wind * (this.speed ? Math.min(12, 1 + this.speed / 400) : 1); SK.uOff.value.set(this.wind * .00042, this.wind * .00016, this.wind * .0011, -this.wind * .0004);
    // key light: the sun, or the floodlight masts once the sun has gone
    const up = Math.max(...c) * dim, day = s.alt > -1.2; this.keyDir.set(...s.dir); if (!day) this.keyDir.set(.42, .80, -.42).normalize(); else if (this.keyDir.y < .03) { this.keyDir.y = .03; this.keyDir.normalize(); }
    if (day) { this.sun.color.setRGB(c[0], c[1], c[2]); this.sun.color.multiplyScalar(1 / Math.max(...c, .001)); this.sun.intensity = 4.6 * up; this.sun.shadow.intensity = 1; } else { this.sun.color.set(0xfff8ec); this.sun.intensity = 2.5 * (1 - sm(-6, -1.2, s.alt)); this.sun.shadow.intensity = .4; }
    this.scene.environmentIntensity = .80 - .08 * F; FOG.uFogP.value.set(w.fog, 900 - 500 * w.dust, w.dust, F); FOG.uGrey.value = Math.max(0, Math.min(.9, w.cover * 1.4 - .55)); const n = F; U.night.value = n; U.glow.value.setRGB(1, .84 - .06 * n, .62 - .08 * n).multiplyScalar(.055 + .80 * n); this.r.toneMappingExposure = this.exposure = (.92 + .13 * n) * (1 + .55 * (1 - w.sun) * (1 - n) * (1 - w.dust));
    const lg = mat('lampglass'); lg.opacity = .16 + .5 * n; lg.emissive.setRGB(1, .76, .43).multiplyScalar(3.2 * n); mat('bulb', { color: 0xfff6e6, rough: .4 }).emissive.setRGB(1, .74, .42).multiplyScalar(4 * n); mat('flood', { color: 0xfffaf0, rough: .4 }).emissive.setRGB(1, .95, .84).multiplyScalar(.12 + 3.6 * n);
    this.ev = curve([[-10, 8.3], [-4, 8.8], [0, 10.8], [5, 12.8], [15, 14.2], [30, 15]], s.alt) + (s.alt > 0 ? Math.log2(.18 + .82 * w.sun) : 0);
    if (this.sunDirOld.distanceTo(this.keyDir) > .006) { this.sunDirOld.copy(this.keyDir); this.dirty = true; }
    if (Math.abs(this.hour - this.done.h) > .008 || move > .004 || this.done.w !== this.weather || this.done.d !== this.day.d) this.stale = true; this.tick += dt; if (force || this.stale && this.tick > .22) { this.tick = 0; this.stale = false; this.done = { h: this.hour, d: this.day.d, w: this.weather }; this.refresh(up); this.onNight.forEach(f => f(n)); }
  }
  private refresh(up: number) {
    const w = this.W, F = this.flood; this.dome.table(SK.uSun.value, w.haze, w.dust); const sy = Math.max(SK.uSun.value.y, 0), su = SK.uSunCol.value, amb = .30 * Math.min(1, SK.uGain.value * sm(-9, 12, this.alt)), wetK = 1 - .35 * this.wet; void up;
    const fl = this.dome.envMat.uniforms.uFl.value as THREE.Color, ar = this.dome.envMat.uniforms.uAr.value as THREE.Color, k = Math.min(1, sy * 1.7) * .72; fl.setRGB((su.r * k + amb) * (1 - F) + .60 * F, (su.g * k + amb) * (1 - F) + .59 * F, (su.b * k + amb * 1.05) * (1 - F) + .56 * F).multiplyScalar(wetK); ar.setRGB((su.r * k * .6 + amb * .72) * (1 - F) + .95 * F, (su.g * k * .6 + amb * .72) * (1 - F) + .91 * F, (su.b * k * .6 + amb * .74) * (1 - F) + .83 * F); this.dome.envMat.uniforms.uFlood.value = F;
    const t = this.pm.fromScene(this.envS, .01, .1, 100, { size: 128 } as never); this.scene.environment = t.texture; this.envT?.dispose(); this.envT = t;
  }
  /** one static 2048 map: only drawn again when the view has moved far enough or the light changes */
  update(cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    const h = Math.min(cam.position.y, 200), d = cam.position.distanceTo(focus), half = d < 14 && h < 25 ? 16 : h > 60 || d > 220 ? 230 : h > 12 || d > 45 ? 125 : 88, c = tmp.copy(focus); if (half > 20) c.lerp(cam.position, .25); c.y = 5; const lim = Math.hypot(cam.position.x, cam.position.z) > 165 ? 380 : 150; if (c.length() > lim) c.setLength(lim);
    const step = half * .22; if (!this.dirty && half === this.lastR && c.distanceTo(this.last) < step) return; this.dirty = false; this.last.copy(c); this.lastR = half;
    const dir = tmp2.copy(this.keyDir), sc = this.sun.shadow.camera; this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(dir, 340); sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.updateProjectionMatrix(); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
    this.sun.shadow.normalBias = half > 200 ? .42 : half > 100 ? .22 : half > 20 ? .09 : .012; this.sun.shadow.radius = half > 20 ? 1.6 : 2.2;
    const main = LodSet.all.flatMap(l => l.hi === l.lo ? l.hi : [...l.hi, ...l.lo]).filter(m => m.visible); main.forEach(m => m.visible = false); LodSet.all.forEach(l => l.shadow.forEach(m => m.visible = true)); const core = COREPARTS.filter(o => !o.visible); core.forEach(o => o.visible = true);
    const rt = tinyRT ??= new THREE.WebGLRenderTarget(1, 1), old = this.r.getRenderTarget(), ov = this.sky.visible, hid = NOSHADOW.filter(o => o.visible); this.sky.visible = false; hid.forEach(o => o.visible = false); const vm = this.scene.overrideMaterial; this.r.shadowMap.needsUpdate = true; const lay = pc.layers; lay.set(0); pc.position.copy(c).add(tmp2.set(0, 900, 0)); pc.updateMatrixWorld(); this.r.setRenderTarget(rt); this.r.render(this.scene, pc); this.r.setRenderTarget(old); this.scene.overrideMaterial = vm; this.sky.visible = ov; hid.forEach(o => o.visible = true);
    LodSet.all.forEach(l => l.shadow.forEach(m => m.visible = false)); main.forEach(m => m.visible = true); core.forEach(o => o.visible = false); void S;
  }
}
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), pc = new THREE.PerspectiveCamera(1, 1, 890, 891); let tinyRT: THREE.WebGLRenderTarget | null = null;
