import * as THREE from 'three';
import { Geo, P2 } from '../geo';
import { mat } from '../mats';
import { LodSet, Part, S } from '../lod';
import { MARBLE_RING, RIWAQ_LINE, inPoly } from '../plan';
import { COL } from '../controls';
import { fixWinding } from './kaaba';
/** The many people further away, the white barriers round the tawaf and the people sitting behind them. Ring, lanes and free places were read off the live pictures of 27 Dec 2026 with the recovered cameras (tools/livecams.py).
 *  Every distant figure is a small body without a face that the graphics card moves by itself; near the camera the detailed people of people.ts take over. */
const TAU = Math.PI * 2, R0 = 53, deg = Math.PI / 180, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** directions from the Kaaba, counter-clockwise from the east. lane = way in and out through the ring, free = kept open in front of the wide stairs */
const WAYS: { a: number; w: number; lane: boolean }[] = [[155.7, 3.4, 1], [190, 3, 1], [-20.4, 3.6, 1], [52.4, 3.6, 1], [292.5, 3.6, 1], [123, 6.3, 0], [213, 6.3, 0], [78.7, 6.3, 0], [258, 6.3, 0]].map(([a, w, l]) => ({ a: a * deg, w, lane: !!l }));
const COURT: P2[] = [...RIWAQ_LINE, ...[6, 5, 4].map(i => [MARBLE_RING[i][0] * .95, MARBLE_RING[i][1] * .95] as P2)];
const inWay = (x: number, z: number, m = 0) => { const r = Math.hypot(x, z), a = Math.atan2(-z, x); return WAYS.some(w => { const d = wrap(a - w.a); return Math.abs(d) < 1 && Math.abs(r * Math.sin(d)) < w.w + m; }); };
/** a lane through the rows, kept open during the prayer as well */
export const onLane = (x: number, z: number) => { const a = Math.atan2(-z, x), r = Math.hypot(x, z); return r > R0 && WAYS.some(w => { const d = wrap(a - w.a); return w.lane && Math.abs(d) < 1 && Math.abs(r * Math.sin(d)) < 1.3; }); };
/** true where a barrier stands: nobody prays on that spot */
export const onFence = (x: number, z: number) => { const r = Math.hypot(x, z); if (r < R0 - .7) return false; if (r < R0 + .7) return true; const a = Math.atan2(-z, x); return WAYS.some(w => { const d = wrap(a - w.a); return Math.abs(d) < 1 && Math.abs(Math.abs(r * Math.sin(d)) - w.w) < .7; }); };
function panel(hi: boolean): Part[] { // white plastic barrier, 2.1 m long, 1 m high, with upright slots
  const g = new Geo(), L = 1.03; g.box(-L, .80, -.045, L, 1.0, .045, 1, hi ? 'xXyYzZ' : 'YzZ'); g.box(-L, .10, -.05, L, .30, .05, 1, hi ? 'xXyYzZ' : 'zZ'); const n = hi ? 9 : 5; for (let i = 0; i < n; i++) { const x = -L + .07 + i * (2 * L - .14) / (n - 1), w = hi ? .05 : .08; g.box(x - w, .30, -.035, x + w, .80, .035, 1, hi ? 'xXzZ' : 'zZ'); } for (const s of hi ? [-1, 1] : []) { g.box(s * .72 - .09, 0, -.26, s * .72 + .09, .10, .26, 1, 'xXYzZ'); g.box(s * (L - .02) - .03, .1, -.055, s * (L - .02) + .03, 1.04, .055, 1); }
  fixWinding(g); g.ao = new Float32Array(g.count).fill(.92); return [{ g, m: mat('barrier', { color: 0xf3f3f0, rough: .5 }) }];
}
export type Seat = { x: number; z: number; w: boolean; h: number };
export class Throng {
  seats: Seat[] = []; mesh: THREE.Mesh; fence = new THREE.Group(); tris = 0; private g = new THREE.InstancedBufferGeometry(); private total = 0; private order: number; private t = 0; private fade = 1;
  /** distance (at the normal angle of view) from which the simple bodies are used: base and spread */ near = { x: 14, y: 12 };
  private un = { uHull: { value: null as THREE.Texture | null }, uTm: { value: 0 }, uFade: { value: 1 }, uNear: { value: new THREE.Vector3(14, 12, 1) }, uHC: { value: new THREE.Vector2() }, uMq: { value: new THREE.Vector2() } };
  constructor(parent: THREE.Object3D, hull: Float32Array, HC: [number, number], MR: number, MA: number) {
    let s = 90210; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    // ---- the people who sit: loose rows that face the Kaaba; women in the two places beside the northern stairs, as in the pictures
    for (let r = R0 + 1.7; r < 86; r += 1.04) { const n = Math.floor(TAU * r / .68); for (let i = 0; i < n; i++) { const a = (i + (R() - .5) * .5) / n * TAU, q = r + (R() - .5) * .5, x = Math.cos(a) * q, z = -Math.sin(a) * q, d = (a / deg + 360) % 360, w = d > 97 && d < 153; if (R() > (w ? .95 : .78)) continue; if (!inPoly(x * 1.022, z * 1.022, COURT) || inWay(x, z, 1)) continue; if (COL.circles.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + .5)) continue; this.seats.push({ x, z, w, h: R() }); } }
    // ---- the simple body: a cloak of four sides with rounded shading, and a head
    const P: number[] = [], N: number[] = [], K: number[] = [], I: number[] = [], ring = (y: number, rx: number, rz: number, ny: number) => { const b = P.length / 3; for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(a) * 1.28, d = Math.sin(a) * 1.28; P.push(c * rx, y, d * rz); const l = Math.hypot(c, d, ny); N.push(c / l, ny / l, d / l); K.push(0); } return b; }, join = (a: number, b: number) => { for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; I.push(a + k, b + k, b + n, a + k, b + n, a + n); } };
    const r0 = ring(0, .175, .15, .1), rw = ring(.98, .175, .135, .1), r1 = ring(1.37, .235, .125, .5), r2 = ring(1.52, .055, .055, 1.6); join(r0, rw); join(rw, r1); join(r1, r2); { const b = P.length / 3; for (const [x, y, z] of [[0, 1.76, 0], [.098, 1.62, 0], [0, 1.62, .115], [-.098, 1.62, 0], [0, 1.62, -.115], [0, 1.47, 0]]) { P.push(x, y, z); const l = Math.hypot(x, y - 1.62, z); N.push(x / l, (y - 1.62) / l, z / l); K.push(1); } for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; I.push(b, b + 1 + n, b + 1 + k, b + 5, b + 1 + k, b + 1 + n); } }
    for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map(k => new THREE.Vector3().fromArray(P, I[i + k] * 3)), n = new THREE.Vector3().fromArray(N, I[i] * 3).add(new THREE.Vector3().fromArray(N, I[i + 1] * 3)).add(new THREE.Vector3().fromArray(N, I[i + 2] * 3)); if (v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).dot(n) < 0) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; }
    // ---- who they are: about half in white, a third in black, the others in muted colours with a few bright ones
    const W = 15000, sit = this.seats.length, n = this.total = W + sit, A = new Float32Array(n * 4), C = new Uint8Array(n * 4), H = new Uint8Array(n * 4), c = new THREE.Color(), SK = [0x9a6b4a, 0x7a5238, 0xb98561, 0x573a2a], WH = [0xf6f4ee, 0xefece4, 0xe6e1d5], BL = [0x121215, 0x19191d, 0x1f1d22, 0x24222a], CO = [0x39465c, 0x5a4a40, 0x7d6b57, 0x46594c, 0x6c7886, 0x8d7f70, 0x4a3a52, 0x9aa1a5], BR = [0x8c2430, 0x1f6a58, 0x2c4d8e, 0xb79a3a, 0x7a3a66], pick = (a: number[]) => a[Math.floor(R() * a.length)];
    // walkers and sitters are mixed evenly, so that any smaller number still shows both
    const ord: number[] = []; for (let i = 0; i < n; i++) ord.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; } this.order = n;
    ord.forEach((id, i) => { const o = i * 4, walk = id < W; let fem: boolean, white: boolean; if (walk) { const lane = Math.sqrt(R() * (36.5 * 36.5 + 2 * 14.6 * 36.5) + 14.6 * 14.6) - 14.6; A[o] = R() * TAU; A[o + 1] = .35 + lane * .985; A[o + 2] = .55 + R() * .45; A[o + 3] = R(); fem = R() < .42; white = !fem && R() < .84 || fem && R() < .14; } else { const q = this.seats[id - W]; A[o] = q.x; A[o + 1] = q.z; A[o + 2] = -1; A[o + 3] = q.h; fem = q.w; white = fem ? R() < .16 : R() < .9; }
      const col = white ? pick(WH) : fem && R() < .74 ? pick(BL) : R() < .10 ? pick(BR) : pick(CO), hd = fem ? R() < .7 ? col : pick([...WH, ...BL, ...CO]) : R() < .5 ? 0x1b1512 : R() < .6 ? pick(SK) : pick(WH); const put = (T: Uint8Array, h: number) => { c.set(h).convertLinearToSRGB(); const v = .9 + R() * .14; T[o] = Math.min(255, c.r * 255 * v); T[o + 1] = Math.min(255, c.g * 255 * v); T[o + 2] = Math.min(255, c.b * 255 * v); T[o + 3] = Math.floor(R() * 255); }; put(C, col); put(H, hd); });
    const g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('hd', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.setAttribute('iS', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true)); g.setAttribute('iH', new THREE.InstancedBufferAttribute(H, 4, true)); g.instanceCount = 0; this.tris = I.length / 3;
    const ht = new THREE.DataTexture(new Float32Array(hull), 720, 1, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true; this.un.uHull.value = ht; this.un.uHC.value.set(HC[0], HC[1]); this.un.uMq.value.set(MR, MA);
    const m = new THREE.MeshStandardMaterial({ roughness: .95, name: 'throng' }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.un); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
 attribute vec4 iS,iC,iH; attribute float hd; uniform highp sampler2D uHull; uniform float uTm,uFade; uniform vec3 uNear; uniform vec2 uHC,uMq; varying vec3 vT;
 float hl(float a){float x=fract(a/6.28318531)*720.;int i=int(floor(x));return mix(texelFetch(uHull,ivec2(i%720,0),0).r,texelFetch(uHull,ivec2((i+1)%720,0),0).r,fract(x));}
 vec3 toLin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}`).replace('#include <beginnormal_vertex>', `
 float sit=step(iS.z,0.),hgt=.90+.12*iC.a,cs,sn; vec2 at; vec3 q=position; vec3 objectNormal=normal;
 if(sit>.5){at=iS.xy;vec2 f=-normalize(at);cs=f.y;sn=f.x;q.y=hd>.5?q.y-.84:q.y*.53;q.xz*=hd>.5?1.05:mix(1.9,1.0,clamp(q.y/.6,0.,1.));}
 else{ if(hd<.5&&q.y<.2&&max(iC.r,iC.g)<.45)q.xz*=1.42; float L=iS.y,a=iS.x+uTm*iS.z/(14.6+L),h=hl(a),k=min(1.,L/24.),r=h+(14.6-h)*k+L,dA=abs(mod(a-uMq.y+3.14159265,6.28318531)-3.14159265)*uMq.x; if(dA<7.){float sd=r<uMq.x?-1.:1.,need=uMq.x+sd*1.9;if(sd<0.?r>need:r<need){float t=clamp((dA-1.4)/5.,0.,1.);r+=(need-r)*(1.-t*t*(3.-2.*t));}}
  at=uHC+vec2(cos(a),-sin(a))*r; sn=-sin(a); cs=-cos(a); float ph=uTm*5.2*iS.z+iC.a*40.; q.x+=.02*sin(ph)*q.y; q.z+=(q.y<.2?.07*sin(ph)*sign(q.x):0.); q.y+=.014*abs(cos(ph)); }
 q.y*=hgt; float dC=distance(vec3(at.x,.9,at.y),cameraPosition)*uNear.z; bool gone=dC<uNear.x+uNear.y*iS.w||iH.a>uFade;
 objectNormal.xz=vec2(cs*normal.x+sn*normal.z,-sn*normal.x+cs*normal.z); q.xz=vec2(cs*q.x+sn*q.z,-sn*q.x+cs*q.z)+at; if(gone)q=vec3(0.,-9.,0.);`).replace('#include <begin_vertex>', `vec3 transformed=q; vT=toLin(hd>.5?iH.rgb:iC.rgb)*(hd>.5?1.:mix(.42,1.,smoothstep(0.,1.15,position.y)));`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vT;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vT;'); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.name = 'throng'; this.mesh.receiveShadow = false; parent.add(this.mesh, this.fence);
    // ---- barriers: the ring at 53 m with its openings, and both sides of every lane and free place
    const M: THREE.Matrix4[] = [], put = (x: number, z: number, ux: number, uz: number) => { M.push(new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-uz, 0, ux)).setPosition(x, 0, z)); for (const k of [-.55, .55]) COL.fence.c.push([x + ux * k, z + uz * k, .32]); };
    const nr = Math.round(TAU * R0 / 2.12); for (let i = 0; i < nr; i++) { const a = i / nr * TAU, x = Math.cos(a) * R0, z = -Math.sin(a) * R0; if (WAYS.some(w => w.lane && Math.abs(wrap(a - w.a)) < 1 && Math.abs(R0 * Math.sin(a - w.a)) < w.w + .3)) continue; put(x, z, Math.sin(a), Math.cos(a)); }
    for (const w of WAYS) for (const e of [-1, 1]) for (let r = R0 + 1.2; r < 84; r += 2.12) { const c = Math.cos(w.a), d = -Math.sin(w.a), x = c * r + d * w.w * e, z = d * r - c * w.w * e; if (!inPoly(x * 1.035, z * 1.035, COURT)) break; put(x, z, c, d); }
    // carpet strips on the two lanes of the west side: blue towards the King Abdullah Gate, red towards the Umrah Gate
    for (const [i, h, across] of [[0, 0x24396b, false], [1, 0x54231f, true]] as [number, number, boolean][]) { const w = WAYS[i], c = Math.cos(w.a), d = -Math.sin(w.a), k = new Geo(), T = new THREE.Matrix4().makeBasis(new THREE.Vector3(-d, 0, c), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-c, 0, -d)); for (const e of across ? [-1.5, 0, 1.5] : [-1.2, 1.2]) k.box(e - .42, 0, -(R0 + 13), e + .42, .015, -(R0 + 3), 1, 'Y'); const q = new Geo(); q.add(k, T); fixWinding(q); const me = new THREE.Mesh(q.build(), mat('carpet' + i, { color: h, rough: .95 })); me.name = 'carpet'; me.receiveShadow = true; this.fence.add(me); }
    new LodSet(this.fence, 'barrier', panel(true), panel(false), M, 16, 1e9, false);
  }
  /** the same rule as in the shader: is this seat close enough for a detailed person? */
  close(q: Seat, cx: number, cy: number, cz: number) { return Math.hypot(q.x - cx, .9 - cy, q.z - cz) * S.zoom < this.near.x + this.near.y * q.h; }
  update(dt: number, cam: THREE.Vector3, tawaf: boolean, g: number, on: boolean) {
    this.t += dt; this.fade += ((tawaf ? 1 : Math.max(0, 1 - g * 2.2)) - this.fade) * Math.min(1, dt * 1.5); const low = 1 - Math.min(1, Math.max(0, (cam.y - 3) / 7)); this.near.x = 13 + 11 * low; this.near.y = 11 + 5 * low; const u = this.un; u.uTm.value = this.t % 36000; u.uFade.value = this.fade > .995 ? 2 : this.fade - .004; u.uNear.value.set(this.near.x, this.near.y, S.zoom);
    const v = on && this.fade > .01; this.mesh.visible = v; this.fence.visible = COL.fence.on = on && tawaf; this.g.instanceCount = v ? Math.min(this.total, Math.floor(this.order * (S.showcase ? 1 - .4 * low : .68 - .3 * low))) : 0; return this.g.instanceCount * this.tris;
  }
}
