import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Geo } from './geo';
import { isPlain, paintMat, GLOWS } from './mats';
export type Part = { g: Geo; m: THREE.Material };
/** plain-coloured parts of one object are joined into a single mesh that carries their colours in its vertices */
type Mesh1 = { g: THREE.BufferGeometry; m: THREE.Material };
export function join(ps: Part[]): Mesh1[] { const q = ps.filter(p => p.g.ix.length), a = q.filter(p => isPlain(p.m)); if (a.length < 2) return q.map(p => ({ g: p.g.build(), m: p.m }));
  const g = mergeGeometries(a.map(p => { const b = p.g.build(), n = b.attributes.position.count, m = p.m as THREE.MeshStandardMaterial, c = new Float32Array(n * 3), r = new Float32Array(n * 2); for (let i = 0; i < n; i++) { c[i * 3] = m.color.r; c[i * 3 + 1] = m.color.g; c[i * 3 + 2] = m.color.b; r[i * 2] = m.roughness + 4 * (GLOWS[m.name] ?? 0); r[i * 2 + 1] = m.metalness; } b.setAttribute('color', new THREE.BufferAttribute(c, 3)); b.setAttribute('rmv', new THREE.BufferAttribute(r, 2)); if (n <= 65535) b.setIndex(new THREE.Uint32BufferAttribute(Array.from(b.index!.array), 1)); return b; }), false)!;
  return [{ g, m: paintMat() }, ...q.filter(p => !isPlain(p.m)).map(p => ({ g: p.g.build(), m: p.m }))]; }
/** shadow casters: everything opaque in one mesh, cut-out patterns on their own */
const shadowMat = new THREE.MeshStandardMaterial({ name: 'shadow' });
const joinShadow = (ps: Part[]): Mesh1[] => { const q = ps.filter(p => p.g.ix.length && !p.m.userData.noShadow), cut = (p: Part) => (p.m as THREE.MeshStandardMaterial).alphaTest > 0 || p.m.side !== THREE.FrontSide, a = q.filter(p => !cut(p)), P: number[] = [], I: number[] = []; for (const p of a) { const b = P.length / 3; for (const v of p.g.p) P.push(v); for (const i of p.g.ix) I.push(i + b); } const r: Mesh1[] = q.filter(cut).map(p => ({ g: p.g.build(), m: p.m })); if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); r.push({ g, m: shadowMat }); } return r; };
const parts2meshes = (ps: Part[], n: number, parent: THREE.Object3D, name: string) => join(ps).map((p, i) => {
  const im = new THREE.InstancedMesh(p.g, p.m, n); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; im.count = 0; im.name = name + i; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(im); return im;
});
/** pieces fixed to a wall: dropped when the camera is behind that wall */
const WALL = /^(facade|expbay|masabay|gate[^K]|pod|woodbay|arcade|portal)/; // gate K also has a finished rear that is seen from the courtyard
/** things inside the courtyard, which nobody standing outside the walls can see */
const COURT = /^(riwaq|marbleA|marbleB|roundel|rail|hijr|cornice|maqam)/;
/** showDist: in showcase mode the detailed level is used up to this distance; the largest one that keeps the frame under SHOW_BUDGET triangles is chosen */
export const S = { showcase: false, lod: 1, zoom: 1, showDist: 1e9, k: 1, inside: false, outside: false, extra: 0, /** triangles of the last picture, all passes */ total: 0, hall: false };
/** fronts, gates and street furniture: hidden behind the arcades for a camera standing in the courtyard */
const OUT = /^(facade|expbay|masabay|gate[^K]|pod|woodbay|arcade|portal|mast|palm|crowdout)/;
const NORM_BUDGET = 3.1e5, NSTEPS = [1, .8, .65, .5, .4, .3, .2], SHOW_BUDGET = 1.12e6, STEPS = [1e9, 420, 340, 280, 230, 190, 160, 130, 105, 85, 65];
/** a coarser triangle list over the same vertices for views from afar: corners that fall in one cell (about a pixel at 250 m) become one, triangles that vanish are left out. Costs no extra draw call and no extra vertex data */
const FARD = 250, farOf = new WeakMap<THREE.BufferGeometry, [THREE.BufferAttribute, THREE.BufferAttribute]>();
function setFar(g: THREE.BufferGeometry, far: boolean, cell: number): number {
  let q = farOf.get(g); if (!q) { if (!far) return g.index!.count / 3; const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute | undefined, n = P.count, rep = new Uint32Array(n), seen = new Map<string, number>(), ix = g.index!, out: number[] = [], done = new Set<string>(); for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) / cell) + ',' + Math.round(P.getY(i) / cell) + ',' + Math.round(P.getZ(i) / cell) + (N ? ',' + Math.round(N.getX(i) * 1.4) + Math.round(N.getY(i) * 1.4) + Math.round(N.getZ(i) * 1.4) : ''), e = seen.get(k); if (e === undefined) { seen.set(k, i); rep[i] = i; } else rep[i] = e; }
    const cellOf = (i: number) => Math.round(P.getX(i) / cell) + ',' + Math.round(P.getY(i) / cell) + ',' + Math.round(P.getZ(i) / cell); for (let i = 0; i < ix.count; i += 3) { const a = rep[ix.getX(i)], b = rep[ix.getX(i + 1)], c = rep[ix.getX(i + 2)]; if (a === b || b === c || a === c) continue; const A = cellOf(a), B = cellOf(b), C = cellOf(c); if (A === B || B === C || A === C) continue; const k = [A, B, C].sort().join('|') + (a < b ? '' : '-'); if (done.has(k)) continue; done.add(k); out.push(a, b, c); }
    q = [ix, new THREE.Uint32BufferAttribute(out.length ? out : [0, 0, 0], 1)]; farOf.set(g, q); }
  const w = q[far ? 1 : 0]; if (g.index !== w) g.setIndex(w); return w.count / 3; }
/** Copies of one prototype drawn with two levels of detail. Copies outside the view are dropped on the CPU; showcase mode uses the detailed level as far out as the triangle budget allows. */
export class LodSet {
  static all: LodSet[] = [];
  hi: THREE.InstancedMesh[]; lo: THREE.InstancedMesh[]; shadow: THREE.InstancedMesh[]; c: THREE.Vector3[] = []; r: number; key = ''; th = 0; tl = 0; ds: number[] = []; isFar = false; out = false; court = false; far = false; n: THREE.Vector3[] | null = null;
  constructor(parent: THREE.Object3D, public name: string, hi: Part[], lo: Part[] | null, public M: THREE.Matrix4[], public dist = 60, public maxDist = 1e9, castShadow = true) {
    this.out = OUT.test(name); this.court = COURT.test(name); this.far = FAR_NAMES.includes(name); if (WALL.test(name)) this.n = M.map(m => new THREE.Vector3().setFromMatrixColumn(m, 2).normalize()); const n = M.length; this.hi = parts2meshes(hi, n, parent, name + '-hi'); this.lo = lo ? parts2meshes(lo, n, parent, name + '-lo') : this.hi;
    const bb = new THREE.Box3(); for (const m of [...this.hi, ...this.lo]) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
    const s = bb.getBoundingSphere(new THREE.Sphere()); this.r = s.radius; for (const m of M) this.c.push(s.center.clone().applyMatrix4(m));
    this.shadow = castShadow ? joinShadow(lo ?? hi).map((p, i) => { const im = new THREE.InstancedMesh(p.g, p.m, n); M.forEach((m, k) => im.setMatrixAt(k, m)); im.castShadow = true; im.frustumCulled = false; im.visible = false; im.name = name + '-sh' + i; parent.add(im); return im; }) : [];
    const tri = (ms: THREE.InstancedMesh[]) => ms.reduce((a, m) => a + m.geometry.index!.count / 3, 0); this.th = tri(this.hi); this.tl = tri(this.lo); LodSet.all.push(this);
  }
  /** distance of every visible copy, -1 when outside the view */
  measure(cam: THREE.Vector3, fr: THREE.Frustum) { if (this.far && cam.length() * S.zoom > 260 || S.inside && this.out || S.outside && this.court) { this.ds.length = this.M.length; this.ds.fill(-1); return; } tmpS.radius = this.r; for (let i = 0; i < this.M.length; i++) { tmpS.center.copy(this.c[i]); this.ds[i] = (!this.n || this.n[i].dot(tmpV.copy(cam).sub(tmpP.setFromMatrixPosition(this.M[i]))) > -2) && fr.intersectsSphere(tmpS) ? Math.max(0, cam.distanceTo(tmpS.center) - this.r * .5) : -1; } }
  update() {
    let near = 1e9; for (const d of this.ds) if (d >= 0 && d < near) near = d; near *= S.zoom; if (this.lo !== this.hi && near < 1e9) { const sc = tmpV.setFromMatrixColumn(this.M[0], 1).length() || 1, f = near > FARD; if (f !== this.isFar) { this.isFar = f; this.tl = this.lo.reduce((a, m) => a + setFar(m.geometry, f, .26 / sc), 0); } }
    const H: number[] = [], L: number[] = [], two = this.lo !== this.hi, lim = S.showcase ? Math.max(Math.min(S.showDist, this.n ? this.dist * 1.6 : 1e9), this.dist) : this.dist * S.lod * S.k; const whole = S.showcase && near > 130 ? near < lim ? 1 : -1 : 0; // far away in showcase: one level for the whole row, to halve the draw calls
    for (let i = 0; i < this.M.length; i++) { const d = this.ds[i]; if (d < 0) continue; if (d > this.maxDist && !S.showcase) continue; (!two || (whole ? whole > 0 : d * S.zoom < lim) ? H : L).push(i); }
    if (two && H.length && L.length && L.length * (this.th - this.tl) < (S.showcase ? 1e4 : 6e3)) { H.push(...L); L.length = 0; H.sort((a, b) => a - b); } // only a few far copies left: all in one level, which saves their draw calls
    const k = H.join() + '|' + L.join(); if (k === this.key) return; this.key = k;
    const put = (ms: THREE.InstancedMesh[], ix: number[]) => { for (const m of ms) { m.count = ix.length; m.visible = ix.length > 0; ix.forEach((i, j) => m.setMatrixAt(j, this.M[i])); m.instanceMatrix.needsUpdate = true; } };
    put(this.hi, H); if (two) put(this.lo, L);
  }
}
const tmpV = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpS = new THREE.Sphere(), fr = new THREE.Frustum(), pm = new THREE.Matrix4();
/** hall: the picture of the courtyard that is seen from the halls around it */
export function updateLods(cam: THREE.PerspectiveCamera, hall = false) { S.inside = hall || cam.position.y < 13 && Math.hypot(cam.position.x, cam.position.z) < 88; S.outside = !hall && cam.position.y < 20 && !insideMosque(cam.position.x, cam.position.z); for (const o of COREPARTS) o.visible = !S.outside; cam.updateMatrixWorld(); S.zoom = Math.tan(cam.fov * Math.PI / 360) / .466; fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const on = LodSet.all.filter(s => s.hi[0]?.parent?.visible !== false); for (const s of on) s.measure(cam.position, fr);
  if (S.showcase) for (const D of STEPS) { S.showDist = D; let t = 0; for (const s of on) for (const d of s.ds) if (d >= 0) t += d * S.zoom < Math.max(s.n ? Math.min(D, s.dist * 1.6) : D, s.dist) ? s.th : s.tl; if (S.hall ? t <= Math.max(2.2e5, (9e5 - S.extra) / 1.8) : t <= Math.max(3e5, SHOW_BUDGET - S.extra)) break; }
  else for (const k of NSTEPS) { S.k = k; let t = 0; for (const s of on) for (const d of s.ds) if (d >= 0 && d <= s.maxDist) t += d * S.zoom < s.dist * S.lod * k ? s.th : s.tl; if (t <= NORM_BUDGET) break; }
  for (const s of on) s.update();
  const D = cam.position.length() * S.zoom; for (const o of SMALL) o.visible = !S.outside && D < 240; for (const m of CLOTH) setFar(m.geometry, D > FARD, .4); for (const o of FINE) o.visible = !S.outside && (o.name === 'roofedge' ? cam.position.y > 12.5 : D < (TINY_NAMES.includes(o.name) ? 230 : 45)); }
/** small pieces that cannot be made out from afar (lock, door rings, sill grille) and the roof edge, which cannot be seen from below: only drawn when they can be seen */
/** lamps, rails and small bands of the courtyard: a pixel or less from the air */
export const SMALL: THREE.Object3D[] = [];
const CLOTH: THREE.Mesh[] = [], FINE: THREE.Object3D[] = [], FINE_NAMES = ['sillboss', 'doorfine', 'roofedge'], FAR_NAMES = ['rail', 'roundel'], TINY_NAMES = ['hijrlamp', 'hijrgate', 'shadharwan', 'blackstone', 'hem', 'maqam', 'mizab', 'cornerlamps'];
/** plain meshes for one-off objects */
export function addParts(parent: THREE.Object3D, ps: Part[], name: string, cast = true) { for (const p of join(ps)) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = cast; m.receiveShadow = true; m.name = name; if (name === 'kiswah') CLOTH.push(m); if (FINE_NAMES.includes(name) || TINY_NAMES.includes(name)) FINE.push(m); parent.add(m); } }

/** the Kaaba and everything beside it: switched off together for a camera outside the walls */
export const COREPARTS: THREE.Object3D[] = []; let insideMosque = (_x: number, _z: number) => true; export const setMosqueTest = (f: (x: number, z: number) => boolean) => { insideMosque = f; };
