import * as THREE from 'three';
import { Geo, P2 } from '../geo';
import { mat } from '../mats';
import { addParts, LodSet, type Part } from '../lod';
import { stand, labelAt, labelMat } from './zamzam';
import { fixWinding } from './kaaba';
import { RIWAQ_LINE, RIWAQ_GROUPS } from '../plan';
import { COL, addSolid } from '../controls';
/** Things of daily use in the portico, seen on the live pictures of 27 Dec 2026: two hanging gate signs, glass screens and the glass-walled openings of the stairs that lead down. Sizes are ESTIMATED from these pictures. */
const frame = (i: number, k: number) => { const A = RIWAQ_LINE[i], B = RIWAQ_LINE[i + 1], t = (k + .5) / RIWAQ_GROUPS[i], c: P2 = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], l = Math.hypot(B[0] - A[0], B[1] - A[1]); let u: P2 = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], z: P2 = [-u[1], u[0]]; if (z[0] * c[0] + z[1] * c[1] > 0) z = [-z[0], -z[1]]; if (u[0] * z[1] - u[1] * z[0] < 0) u = [-u[0], -u[1]]; return new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(z[0], 0, z[1])).setPosition(c[0], 0, c[1]); };
/** plain direction sign: gate name in Arabic and English with an arrow at each end */
function signTexture(ar: string, en: string, bg: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, 1024, 400); g.fillStyle = g.strokeStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = '600 120px "Readex Pro", Tahoma, sans-serif'; g.fillText(ar, 512, 145, 690); g.direction = 'ltr'; g.font = '600 78px "Readex Pro", Arial, sans-serif'; g.fillText(en, 512, 280, 690);
    g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; for (const x of [90, 934]) { g.beginPath(); g.moveTo(x, 205); g.lineTo(x, 320); g.moveTo(x - 38, 282); g.lineTo(x, 320); g.lineTo(x + 38, 282); g.stroke(); } t.needsUpdate = true; };
  draw(); document.fonts?.load('600 80px "Readex Pro"', ar + en).then(draw).catch(() => { }); return t;
}
export function buildFittings(scene: THREE.Object3D) {
  const steel = new Geo(), white = new Geo(), glass = new Geo(), dark = new Geo();
  for (const [i, k, ar, en, bg] of [[1, 4, 'باب الملك عبدالله', 'King Abdullah Gate', '#1d3a78'], [2, 2, 'باب العمرة', 'Al Umrah Gate', '#6d2a22']] as [number, number, string, string, string][]) {
    const m = frame(i, k), W = 3.5, H = 1.37, y = 5.42, tx = signTexture(ar, en, bg), face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tx, roughness: .5, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .12, name: 'gatesign' })); face.name = 'gatesign'; face.applyMatrix4(new THREE.Matrix4().makeTranslation(0, y, .20).premultiply(m)); face.receiveShadow = true; scene.add(face);
    const q = new Geo(); q.box(-W / 2 - .05, y - H / 2 - .05, .05, W / 2 + .05, y + H / 2 + .05, .19, 1); for (const x of [-1.2, 1.2]) q.box(x - .03, y + H / 2, .09, x + .03, 6.35, .15, 1); steel.add(q, m);
  }
  // glass screens between the columns of the group beside the northern stairs
  { const m = frame(1, 3), q = new Geo(), s = new Geo(); for (const x of [-4.78, 0, 4.78]) for (let j = 0; j < 3; j++) { const a = x - 1.92 + j * 1.28; q.box(a + .02, .12, -.02, a + 1.26, 2.35, .02, 1, 'zZ'); s.box(a - .025, 0, -.04, a + .025, 2.42, .04, 1, 'xXzZY'); s.box(a, 0, -.05, a + 1.28, .12, .05, 1, 'zZY'); s.box(a, 2.35, -.03, a + 1.28, 2.42, .03, 1, 'zZYy'); } glass.add(q, m); steel.add(s, m); }
  // openings of stairs going down: white kerb, pale glass around, dark steps inside. Centre, direction, width, length from the pictures 2 and 7
  for (const [i, k, x, z, W, L] of [[3, 1, -6.3, .3, 4.4, 7.6], [0, 2, 3.4, .6, 4.4, 7]]) { const m = frame(i, k), q = new Geo(), s = new Geo(), d = new Geo(), w = new Geo(), x0 = x - W / 2, x1 = x + W / 2, z0 = z - L / 2, z1 = z + L / 2;
    for (const [a, b, c, e] of [[x0, z0, x0 + .18, z1], [x1 - .18, z0, x1, z1], [x0, z1 - .18, x1, z1]]) { w.box(a, 0, b, c, 1.0, e, 1); q.box(a + .07, 1.0, b + .07, c - .07, 2.1, e - .07, 1, 'xXzZ'); s.box(a + .04, 2.1, b + .04, c - .04, 2.16, e - .04, 1); }
    for (let j = 0; j < 8; j++) d.box(x0 + .18, .02, z0 + L * j / 8, x1 - .18, .03 + .02 * (j % 2), z0 + L * (j + 1) / 8, 1, 'Y'); glass.add(q, m); steel.add(s, m); dark.add(d, m); white.add(w, m);
    addSolid([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => { const v = new THREE.Vector3(a, 0, b).applyMatrix4(m); return [v.x, v.z] as P2; })); for (let a = 0; a <= 6; a++) for (const X of [x0, x1]) { const v = new THREE.Vector3(X, 0, z0 + L * a / 6).applyMatrix4(m); COL.circles.push([v.x, v.z, .45]); } for (let a = 1; a < 4; a++) { const v = new THREE.Vector3(x0 + W * a / 4, 0, z1).applyMatrix4(m); COL.circles.push([v.x, v.z, .45]); } }
  // rows of Zamzam containers at the back of the portico
  { const row = (hi: boolean): Part[] => { const b = new Geo(), st = new Geo(), d = new Geo(), l = new Geo(); stand(b, st, d, 8, hi); if (hi) for (let j = 0; j < 8; j++) labelAt(l, -2.24 + (j + .5) * .56, .92, 0, 0); for (const q of [b, st, d, l]) { fixWinding(q); q.ao = new Float32Array(q.count).fill(.85); } return [{ g: b, m: mat('zambeige', { color: 0xc9a878, rough: .6 }) }, { g: st, m: mat('screensteel') }, { g: d, m: mat('stairdark') }, { g: l, m: labelMat() }]; };
    const Ms = ([[0, 0, 0], [1, 0, 2.4], [1, 4, -2.4], [2, 0, 0], [3, 3, 0], [4, 2, 0]] as [number, number, number][]).map(([i, k, x]) => { const m = frame(i, k).multiply(new THREE.Matrix4().makeTranslation(x, 0, -7.5)); for (let j = 0; j < 7; j++) { const v = new THREE.Vector3(-1.95 + j * .65, 0, 0).applyMatrix4(m); COL.circles.push([v.x, v.z, .42]); } return m; }); new LodSet(scene, 'zamzam', row(true), row(false), Ms, 16, 130, false); }
  [steel, white, glass, dark].forEach(g => { fixWinding(g); g.ao = new Float32Array(g.count).fill(.9); });
  const gm = mat('screenglass', { color: 0xa9c4b8, rough: .12, side: THREE.DoubleSide }); gm.transparent = true; gm.opacity = .42; gm.depthWrite = false; gm.userData.noShadow = true;
  addParts(scene, [{ g: steel, m: mat('screensteel', { color: 0x9da19d, rough: .4 }) }, { g: white, m: mat('whitemetal', { color: 0xf2f1ed, rough: .55 }) }, { g: dark, m: mat('stairdark', { color: 0x2b2b2a, rough: .8 }) }, { g: glass, m: gm }], 'fittings');
}
