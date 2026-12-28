import * as THREE from 'three';
import { Geo, P2, V3, pointedArch } from '../geo';
import { mat } from '../mats';
import { LodSet, Part, addParts } from '../lod';
import { bakeAO } from '../ao';
import { RIWAQ_LINE, RIWAQ_GROUPS } from '../plan';
import { COL } from '../controls';
import { fixWinding, tubePts } from './kaaba';

/** Sandstone riwaq. One prototype = 3 arches (15 m), measured on 2025_80990a with the solved camera. x along the arcade, +z to the Kaaba. */
const G = 15, PIER = 1.5, OPEN = 3.94, COLW = .84, SPR = 6.62, APEX = 8.92, DEP = 4.74, TOPY = 10.3;
/** two rows of domes; one row over the stairs in the middle of a side (live pictures of 27 Dec 2026, steps in OpenStreetMap). lift = higher parapet of the group facing the King Abdullah Gate */
type Kind = 'two' | 'one'; const rowsOf = (k: Kind) => k === 'two' ? 3 : 2, LIFT = .6, STAIRY = 3.78, FOOT = -5.5, HEADZ = -16.3;
const AX = [-1, 0, 1].map(i => i * (OPEN + COLW)), CX = [-(OPEN + COLW) / 2, (OPEN + COLW) / 2];
const M = () => ({
  sand: mat('sandstone', { tex: 'sandstone', tile: [4, 4], metal: 0, normal: 1.2, color: 0xf2f0ff }), marble: mat('colmarble', { color: 0xebe6da, rough: .42 }), white: mat('plaster', { color: 0xf6f3ea, rough: .8 }), plinth: mat('plinth', { tex: 'plinth', tile: [1.6, 1.6], metal: 0 }),
  wood: mat('tiebeam', { color: 0x33211a, rough: .6 }), gold: mat('gold'), bulb: mat('bulb'), medal: mat('medalB', { tex: 'medalB', metal: 1, alpha: true }), trim: mat('sandtrim', { color: 0xcaa06c, rough: .75 }), grey: mat('greystone', { color: 0x8d8c88, rough: .7 }), });
/** front wall outline above the springing line, one polygon with three pointed arches cut from below */
function wallOutline(seg: number, TOPY: number): P2[] {
  const o: P2[] = [[-G / 2, SPR]]; for (const x of AX) o.push(...pointedArch(OPEN, APEX - SPR, SPR, seg, x)); o.push([G / 2, SPR], [G / 2, TOPY], [-G / 2, TOPY]); return o;
}
/** lobed merlon (sharafa): stem, two side lobes, bud and point */
const merlon = (hi: boolean): P2[] => { const h: P2[] = hi ? [[.27, 0], [.27, .10], [.17, .13], [.13, .20], [.17, .25], [.26, .27], [.295, .33], [.28, .40], [.21, .435], [.14, .44], [.115, .49], [.15, .53], [.155, .59], [.11, .65], [.05, .70], [0, .80]] : [[.27, 0], [.15, .16], [.29, .34], [.13, .46], [.15, .58], [0, .80]]; return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P2)]; };
function column(m: ReturnType<typeof geos>, x: number, z: number, hi: boolean) {
  const s = hi ? 20 : 8, pl = m.plinth, w = m.marble; const c = hi ? 1 : 0;
  pl.box(x - .50, 0, z - .50, x + .50, 1.18, z + .50, 1); if (c) { sq(pl, x, z, [[.50, 1.18], [.555, 1.22], [.555, 1.30], [.50, 1.36], [.40, 1.36]]); } else pl.box(x - .55, 1.18, z - .55, x + .55, 1.36, z + .55, 1);
  // attic base: square plinth, torus, scotia, torus
  if (c) { sq(w, x, z, [[.39, 1.36], [.39, 1.52], [.365, 1.56]]); w.lathe(x, z, [[.35, 1.55], [.375, 1.60], [.375, 1.66], [.34, 1.71], [.285, 1.76], [.27, 1.84], [.295, 1.88], [.295, 1.93], [.25, 1.98], [.235, 2.05]], s); m.gold.lathe(x, z, [[.236, 2.05], [.252, 2.07], [.252, 2.12], [.236, 2.14]], s); } else w.lathe(x, z, [[.39, 1.36], [.36, 1.6], [.24, 2.05]], s);
  w.lathe(x, z, c ? [[.235, 2.10], [.232, 3.6], [.222, 4.8], [.212, 5.66]] : [[.235, 2.05], [.212, 5.7]], s);
  if (c) { m.gold.lathe(x, z, [[.214, 5.62], [.232, 5.64], [.232, 5.69], [.214, 5.71]], s); w.lathe(x, z, [[.212, 5.70], [.245, 5.74], [.235, 5.78], [.225, 5.80]], s); // capital: bell with two rows of leaves and corner volutes
    w.lathe(x, z, [[.225, 5.78], [.235, 5.95], [.275, 6.10], [.335, 6.18]], s); leaves(w, x, z, 8, .232, 5.79, .20, .10, 0); leaves(w, x, z, 8, .245, 5.93, .22, .13, Math.PI / 8); for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; w.lathe(x + .375 * Math.cos(a), z + .375 * Math.sin(a), [[0, 6.06], [.055, 6.09], [.065, 6.14], [.045, 6.19]], 8); } sq(w, x, z, [[.30, 6.17], [.365, 6.19], [.39, 6.22], [.39, 6.29]]); }
  else w.lathe(x, z, [[.22, 5.72], [.26, 6.0], [.42, 6.29]], 4, { flat: true, rot: Math.PI / 4 });
  m.grey.box(x - .41, 6.29, z - .46, x + .41, 6.40, z + .46, 1); m.sand.box(x - .40, 6.40, z - .45, x + .40, SPR, z + .45, 1, 'xXzZ');
}
/** square stepped profile (half width, y) around a point */
function sq(g: Geo, x: number, z: number, pr: P2[]) { g.lathe(x, z, pr.map(([r, y]) => [r * Math.SQRT2, y] as P2), 4, { flat: true, rot: Math.PI / 4 }); const [r, y] = pr[pr.length - 1]; g.box(x - r, y - .001, z - r, x + r, y, z + r, 1, 'Y'); }
export function leaves(g: Geo, x: number, z: number, n: number, r: number, y: number, h: number, out: number, rot: number) { // acanthus leaf: curved tongue that curls outward
  for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2, w = Math.PI * r / n * .92, ca = Math.cos(a), sa = Math.sin(a), pr: [number, number, number][] = [[0, 0, 1], [.015, .45, 1.05], [.05, .78, .95], [out * .8, .98, .62], [out, .93, .28], [out * .9, .84, .06]]; const P = (o: number, t: number, s: number): V3 => { const R = r + o + .012; return [x + ca * R - sa * s, y + h * t, z + sa * R + ca * s]; };
    for (let i = 0; i < pr.length - 1; i++) { const [o0, t0, w0] = pr[i], [o1, t1, w1] = pr[i + 1]; g.quad(P(o0, t0, w * w0), P(o0 + .012, t0, 0), P(o1 + .012, t1, 0), P(o1, t1, w * w1), 0, 0, .1, .1); g.quad(P(o0 + .012, t0, 0), P(o0, t0, -w * w0), P(o1, t1, -w * w1), P(o1 + .012, t1, 0), 0, 0, .1, .1); } }
}
/** hanging bowl lamp: chains, pierced gilt bowl, eight bulbs on the rim */
export function bowlLamp(gold: Geo, bulb: Geo, x: number, y: number, z: number, topY: number, hi: boolean) {
  if (!hi) { gold.lathe(x, z, [[0, y - .28], [.35, y - .18], [.55, y]], 8); gold.box(x - .015, y, z - .015, x + .015, topY, z + .015, 1, 'xXzZ'); bulb.lathe(x, z, [[.5, y + .02], [.5, y + .16], [.3, y + .18]], 8); return; }
  gold.lathe(x, z, [[0, y - .42], [.03, y - .38], [.015, y - .35], [.06, y - .31], [.20, y - .27], [.38, y - .20], [.52, y - .09], [.55, y - .02], [.58, y], [.58, y + .03], [.54, y + .035], [.36, y - .12]], 20); tubePts(gold, [[x, y + .82, z], [x, topY, z]], .012, 5); gold.lathe(x, z, [[0, y + .74], [.05, y + .78], [.02, y + .84], [.06, y + .90], [0, y + .96]], 8); gold.lathe(x, z, [[0, topY - 1.05], [.05, topY - 1.0], [0, topY - .94]], 8);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; tubePts(gold, [[x + .54 * Math.cos(a), y + .03, z + .54 * Math.sin(a)], [x, y + .80, z]], .009, 4); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, X = x + .60 * Math.cos(a), Z = z + .60 * Math.sin(a); gold.lathe(X, Z, [[.01, y - .10], [.05, y - .06], [.055, y - .02]], 7); bulb.lathe(X, Z, [[.045, y - .02], [.062, y + .05], [.04, y + .12], [0, y + .15]], 8); }
}
const geos = () => ({ sand: new Geo(), marble: new Geo(), white: new Geo(), plinth: new Geo(), wood: new Geo(), gold: new Geo(), bulb: new Geo(), medal: new Geo(), trim: new Geo(), grey: new Geo() });
function proto(hi: boolean, kind: Kind, lift = 0): Part[] {
  const ROWS = rowsOf(kind), TOPY = 10.3 + lift;
  const m = geos(), seg = hi ? 11 : 4, T = .46, S = m.sand;
  for (let r = 0; r < ROWS; r++) { const z = -r * DEP, front = r === 0 || r === ROWS - 1, w = new Geo(); w.extrude(wallOutline(front && hi ? seg : hi ? 7 : 4, TOPY), [], -T, T, { s: 1, sides: true }); S.add(w, new THREE.Matrix4().makeTranslation(0, 0, z));
    for (const x of CX) column(m, x, z, hi && r < 2); // half piers at both ends; neighbours complete them
    for (const s of [-1, 1]) { const a = s * G / 2, b = s * (G / 2 - PIER / 2), x0 = Math.min(a, b), x1 = Math.max(a, b); S.box(x0, 1.34, z - PIER / 2 + .05, x1, SPR, z + PIER / 2 - .05, 1, s > 0 ? 'xzZ' : 'XzZ'); const p0 = s > 0 ? x0 - .10 : x0, p1 = s > 0 ? x1 : x1 + .10; m.plinth.box(p0 + (s > 0 ? .05 : 0), 0, z - PIER / 2 - .05, p1 - (s > 0 ? 0 : .05), 1.16, z + PIER / 2 + .05, 1, s > 0 ? 'xzZ' : 'XzZ'); m.plinth.box(p0, 1.16, z - PIER / 2 - .12, p1, 1.27, z + PIER / 2 + .12, 1, s > 0 ? 'xzZYy' : 'XzZYy'); if (hi) m.plinth.box(p0 + (s > 0 ? .06 : 0), 1.27, z - PIER / 2 - .02, p1 - (s > 0 ? 0 : .06), 1.35, z + PIER / 2 + .02, 1, s > 0 ? 'xzZY' : 'XzZY'); if (z === 0 || r === ROWS - 1) S.box(x0, SPR, z - PIER / 2 + .05, x1, TOPY, z + PIER / 2 - .05, 1, s > 0 ? 'xzZ' : 'XzZ'); }
    for (const x of AX) m.wood.box(x - OPEN / 2 - .12, 6.32, z - .10, x + OPEN / 2 + .12, 6.56, z + .10, 1); }
  // cross beams, ceiling with a shallow coffer ring, roof deck
  for (let r = 0; r < ROWS - 1; r++) { const z0 = -r * DEP - T, z1 = -(r + 1) * DEP + T; for (const x of CX) { const o: P2[] = [[z1 - .02, SPR - .2], ...pointedArch(z0 - z1, 2.2, SPR - .1, hi ? 7 : 3, (z0 + z1) / 2), [z0 + .02, SPR - .2], [z0 + .02, 9.9], [z1 - .02, 9.9]], w = new Geo(); w.extrude(o, [], -.34, .34, {}); S.add(w, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 0, 0)); m.wood.box(x - .09, 6.32, z1, x + .09, 6.52, z0, 1); }
    for (const x of AX) { m.white.box(x - OPEN / 2 - .1, 9.55, z1, x + OPEN / 2 + .1, 9.56, z0, 1, 'y'); if (hi) { const c = (z0 + z1) / 2; const R = 1.35, k = 24, g = m.white; for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2, b = (i + 1) / k * Math.PI * 2, p = (rr: number, y: number, t: number): V3 => [x + rr * Math.cos(t), y, c + rr * Math.sin(t)]; g.quad(p(R + .18, 9.552, a), p(R + .18, 9.552, b), p(R + .12, 9.47, b), p(R + .12, 9.47, a)); g.quad(p(R + .12, 9.47, a), p(R + .12, 9.47, b), p(R, 9.50, b), p(R, 9.50, a)); g.quad(p(R, 9.50, a), p(R, 9.50, b), p(R - .02, 9.551, b), p(R - .02, 9.551, a)); } } if (r > 0 || !hi) bowlLamp(m.gold, m.bulb, x, 4.95, (z0 + z1) / 2, 9.5, false); else bowlLamp(m.gold, m.bulb, x, 4.95, (z0 + z1) / 2, 9.5, true); } }
  m.white.box(-G / 2, TOPY - .02, -(ROWS - 1) * DEP - .7, G / 2, TOPY, .7, 1, 'Y');
  // roof caps: white domed cones on a low drum with a sandstone finial
  for (let r = 0; r < ROWS - 1; r++) for (const x of AX) { const z = -(r + .5) * DEP, R = DOME.R; const e = TOPY + DOME.drum, hc = DOME.h, top = e + hc; m.white.lathe(x, z, hi ? domeProf(TOPY, true) : domeProf(TOPY, false), hi ? 24 : 10); m.trim.lathe(x, z, (hi ? [[.10, -.06], [.11, .02], [.045, .07], [.075, .14], [.045, .21], [.03, .24], [.022, .52], [0, .56]] : [[.09, -.02], [.035, .2], [0, .56]]).map(([r, y]) => [r, top + y] as [number, number]), hi ? 10 : 4); }
  // string courses, parapet and merlons on the courtyard side (and plain ones behind)
  for (const s of kind === 'two' ? [1, -1] : [1]) { const z = s > 0 ? T : -(ROWS - 1) * DEP - T, box = (y0: number, y1: number, d: number, g = S) => s > 0 ? g.box(-G / 2, y0, z, G / 2, y1, z + d, 1, 'YyZ') : g.box(-G / 2, y0, z - d, G / 2, y1, z, 1, 'Yyz'); if (hi) { box(9.92, 9.98, .05); box(9.98, 10.06, .09); box(10.24, 10.30, .07); } else box(9.95, 10.06, .08); const n = 25, zz = s > 0 ? T - .22 : z, mo = merlon(hi && s > 0); if (!hi && s < 0) { S.box(-G / 2, TOPY, z, G / 2, TOPY + .45, z + .2, 1, 'zZY'); continue; } for (let i = 0; i < n; i++) { const g = new Geo(); g.extrude(mo, [], zz, zz + .22, { back: hi, sides: hi || true }); S.add(g, new THREE.Matrix4().makeTranslation(-G / 2 + (i + .5) * G / n, TOPY, 0)); } }
  if (hi) {
    for (const x of AX) { // two-ring voussoir band, bead and the small ring at the apex
      const p = pointedArch(OPEN, APEX - SPR, SPR, 14, x); S.sweepXY(p, [[0, 0], [0, .035], [-.19, .035], [-.20, .012], [-.23, .012], [-.24, .055], [-.40, .055], [-.42, 0]], T); const c: P2 = [x, APEX + .64], R: P2[] = [], r: P2[] = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; R.push([c[0] + .23 * Math.cos(a), c[1] + .23 * Math.sin(a)]); r.push([c[0] + .12 * Math.cos(a), c[1] + .12 * Math.sin(a)]); } m.trim.extrude(R, [r], T - .01, T + .055, { back: false }); }
    // slim engaged ribs on the piers above the springing, meeting in a cusped head
    for (const s of [-1, 1]) for (const d of [.20, .47]) { const x = s * (G / 2 - d), z = PIER / 2 - .05; m.trim.box(x - .075, 6.55, z - .02, x + .075, 9.88, z + .07, 1, 'xXZyY'); }
  }
  // roundels between the arches
  for (const x of CX) { const g = m.medal, R = .46, y = 8.92, b = g.count, n = hi ? 28 : 10; g.vert(x, y, T + .045, 0, 0, 1, .5, .5); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; g.vert(x + R * Math.cos(a), y + R * Math.sin(a), T + .045, 0, 0, 1, .5 + .49 * Math.cos(a), .5 + .49 * Math.sin(a)); } for (let i = 1; i <= n; i++) g.tri(b, b + i, b + i + 1); if (hi) { const o: P2[] = [], q: P2[] = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; o.push([x + .49 * Math.cos(a), y + .49 * Math.sin(a)]); q.push([x + .445 * Math.cos(a), y + .445 * Math.sin(a)]); } m.grey.extrude(o, [q], T, T + .06, { back: false }); } }
  if (hi) for (const s of [-1, 1]) { // drop-shaped plaque on the pier: text not legible in licensed photos, kept plain
    if (s < 0) continue; const o: P2[] = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, k = Math.sin(a) > 0 ? 1 - .35 * Math.pow(Math.sin(a), 3) : 1; o.push([G / 2 + .24 * Math.cos(a) * k, 5.78 + .32 * Math.sin(a) * (Math.sin(a) > 0 ? 1.25 : 1)]); } m.white.extrude(o, [], PIER / 2 - .05, PIER / 2 - .015, { back: false }); }
  if (kind === 'one') { stairs(m, hi); S.box(-G / 2, TOPY, -DEP - T, G / 2, TOPY + .22, -DEP - T + .25, 1, 'zZY'); for (const s of [-1, 1]) sideWall(S, s * G / 2, DEP, 1, 10.3, hi); }
  const all = Object.values(m); all.forEach(fixWinding); bakeAO(all.filter(g => g !== m.medal && g !== m.bulb), { dist: hi ? 7 : 9, max: hi ? 1.7 : 4 }); const k = hi ? M() : { ...M(), medal: mat('medalfar', { color: 0x6d6137, rough: .6 }) }; return (Object.keys(m) as (keyof typeof m)[]).map(n => ({ g: m[n], m: k[n] }));
}
const DOME = { R: 2.27, drum: .14, h: 2.0 }, domeProf = (y: number, hi: boolean): P2[] => { const { R, drum, h } = DOME, e = y + drum; return hi ? [[R, y], [R, e], [R - .05, e + .05], [R * .93, e + h * .17], [R * .81, e + h * .36], [R * .64, e + h * .55], [R * .44, e + h * .73], [R * .23, e + h * .89], [R * .07, e + h * .975], [.05, e + h]] : [[R, y], [R, e], [R * .81, e + h * .36], [R * .44, e + h * .73], [.05, e + h]]; };
const TURN = new THREE.Matrix4().makeRotationY(-Math.PI / 2);
/** wall across the portico (in the plane x = const) over n bays, starting z0 behind the front: pointed arches below, battlements on top */
function sideWall(g: Geo, x: number, z0: number, n: number, top: number, hi: boolean, merlons = true) {
  const w = new Geo(), a = -(z0 + n * DEP) - .46, b = -z0 + (z0 ? .1 : .46), o: P2[] = [[a, SPR - .1]]; for (let i = n - 1; i >= 0; i--) o.push(...pointedArch(DEP - 1.1, 2.1, SPR, hi ? 9 : 4, -(z0 + (i + .5) * DEP))); o.push([b, SPR - .1], [b, top], [a, top]); w.extrude(o, [], -.27, .27, {});
  if (merlons) { const k = Math.round((b - a) / .6); for (let i = 0; i < k; i++) { const q = new Geo(); q.extrude(merlon(false), [], -.11, .11, {}); w.add(q, new THREE.Matrix4().makeTranslation(a + (i + .5) * (b - a) / k, top, 0)); } }
  g.add(w, TURN.clone().setPosition(x, 0, 0));
}
/** wide stairs from the ground floor down to the mataf, with the sloping sides of the escalators between them */
function stairs(m: ReturnType<typeof geos>, hi: boolean) {
  const n = hi ? 24 : 8, L = FOOT - HEADZ, g = m.marble, X = G / 2 - .75; for (let i = 0; i < n; i++) g.box(-X, STAIRY * i / n, FOOT - L * (i + 1) / n - .02, X, STAIRY * (i + 1) / n, FOOT - L * i / n, 1, 'YZ'); g.box(-X, 3.2, -20.7, X, STAIRY, HEADZ, 1, 'yYxX'); const side = new Geo(); side.extrude([[FOOT, 0], [HEADZ, STAIRY], [HEADZ, 0]], [], -X, X, { front: true, back: true, sides: false }); g.add(side, TURN);
  for (const x of [CX[0], CX[1], -X, X]) for (const d of Math.abs(x) < 4 ? [-.62, .62] : [0]) { const q = new Geo(); q.extrude([[FOOT + .35, 0], [FOOT + .35, .95], [FOOT, 1.0], [HEADZ, STAIRY + 1.0], [HEADZ - .9, STAIRY + 1.0], [HEADZ - .9, STAIRY], [HEADZ, STAIRY - .4], [FOOT - .4, 0]], [], -.10, .10, {}); g.add(q, TURN.clone().setPosition(x + d, 0, 0)); const r = new Geo(); r.extrude([[FOOT + .4, .93], [FOOT + .4, 1.03], [FOOT, 1.09], [HEADZ, STAIRY + 1.09], [HEADZ - .95, STAIRY + 1.09], [HEADZ - .95, STAIRY + .99], [HEADZ, STAIRY + .99], [FOOT, .99]], [], -.13, .13, {}); m.wood.add(r, TURN.clone().setPosition(x + d, 0, 0)); }
  for (const x of CX) { const q = new Geo(); q.extrude([[FOOT + .1, .06], [FOOT + .1, .12], [HEADZ, STAIRY + .12], [HEADZ, STAIRY + .04]], [], -.5, .5, {}); m.grey.add(q, TURN.clone().setPosition(x, 0, 0)); }
}
export function buildRiwaq(scene: THREE.Object3D) {
  const Ms: Record<'two' | 'one' | 'up', THREE.Matrix4[]> = { two: [], one: [], up: [] }, roof = new Geo(), dome = new Geo(), stone = new Geo(), last = RIWAQ_GROUPS.length - 1;
  RIWAQ_GROUPS.forEach((n, i) => { const A = RIWAQ_LINE[i], B = RIWAQ_LINE[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; let z: P2 = [-u[1], u[0]]; const mid: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (z[0] * mid[0] + z[1] * mid[1] > 0) z = [-z[0], -z[1]]; const s = u[0] * z[1] - u[1] * z[0] > 0 ? 1 : -1, sc = L / n / G; // x axis chosen so that (x, up, z) is right handed
    for (let k = 0; k < n; k++) { const c = (k + .5) / n * L, p: P2 = [A[0] + u[0] * c, A[1] + u[1] * c], X = new THREE.Vector3(u[0] * s * sc, 0, u[1] * s * sc), Z = new THREE.Vector3(z[0], 0, z[1]); const m = new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(p[0], 0, p[1]), t = k !== (n - 1) / 2 ? 'two' : i === 1 ? 'up' : 'one'; Ms[t].push(m); if (t !== 'two' && i < last) { const P = (x: number, z: number): P2 => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z]; }; COL.stairs.push(P(0, 1.6)); for (let q = 0; q < 6; q++) for (let j = -3; j <= 3; j++) COL.circles.push([...P(j * 2.1, FOOT - 1.2 - q * 2), 1.15]); }
      if ((i === 0 && k === 0) || (i === last && k === n - 1)) { const e = new THREE.Vector3(-G / 2, 0, 0).applyMatrix4(m), at = i === 0 ? A : B, q = Math.hypot(e.x - at[0], e.z - at[1]) < 2 ? -1 : 1, w = new Geo(); sideWall(w, q * (G / 2 - .2), 0, 2, TOPY, true, false); w.box(q * (G / 2 - .2) - .34, TOPY - .3, -2 * DEP - .5, q * (G / 2 - .2) + .34, TOPY, .5, 1); stone.add(w, m); }
      for (let r = 0; r < (t === 'two' ? 3 : 2); r++) for (const [x, R] of [[CX[0], .62], [CX[1], .62], [-G / 2, 1.0], [G / 2, 1.0]]) { const v = new THREE.Vector3(x, 0, -r * DEP).applyMatrix4(m); COL.circles.push([v.x, v.z, R]); } }
    if (i) { // wedge of roof between two straight runs
      const P = RIWAQ_LINE[i - 1], v = Math.hypot(A[0] - P[0], A[1] - P[1]), t: P2 = [(A[0] - P[0]) / v, (A[1] - P[1]) / v]; let y: P2 = [-t[1], t[0]]; if (y[0] * A[0] + y[1] * A[1] < 0) y = [-y[0], -y[1]]; const d = 2 * DEP + .5, a: V3 = [A[0], TOPY - .03, A[1]], b: V3 = [A[0] + y[0] * d, TOPY - .03, A[1] + y[1] * d], c: V3 = [A[0] - z[0] * d, TOPY - .03, A[1] - z[1] * d]; roof.quad(a, b, [(b[0] + c[0]) / 2 + (y[0] - z[0]) * .3, TOPY - .03, (b[2] + c[2]) / 2 + (y[1] - z[1]) * .3], c);
      // the back row turns the corner with one more dome, and the battlements of the back close the gap
      const bx = y[0] - z[0], bz = y[1] - z[1], bl = Math.hypot(bx, bz), cosH = bl / 2, gap = 3 * DEP * Math.sqrt(Math.max(0, 1 - cosH * cosH)) / cosH; if (gap > 3.2) { const q = 1.5 * DEP / cosH / bl; dome.lathe(A[0] + bx * q, A[1] + bz * q, domeProf(TOPY, true).map(([r, h]) => [r * Math.min(1, gap / 4.6 + .12), h] as P2), 20); }
      const cl = Math.hypot(c[0] - b[0], c[2] - b[2]), cu: P2 = [(c[0] - b[0]) / cl, (c[2] - b[2]) / cl], W = new Geo(); W.box(0, 8.6, -.2, cl, TOPY, .2, 1); const nm = Math.round(cl / .6); for (let k = 0; k < nm; k++) { const g = new Geo(); g.extrude(merlon(false), [], -.11, .11, {}); W.add(g, new THREE.Matrix4().makeTranslation((k + .5) * cl / nm, TOPY, 0)); } stone.add(W, new THREE.Matrix4().makeBasis(new THREE.Vector3(cu[0], 0, cu[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-cu[1], 0, cu[0])).setPosition(b[0], 0, b[2])); } });
  for (let i = 0; i < roof.count; i++) roof.n[i * 3 + 1] = Math.abs(roof.n[i * 3 + 1]); fixWinding(roof); const w = new THREE.Mesh(roof.build(), mat('plaster2', { color: 0xe9e6df, rough: .8, side: THREE.DoubleSide })); w.name = 'riwaqwedge'; w.castShadow = w.receiveShadow = true; scene.add(w);
  const K = M(); for (const g of [dome, stone]) { fixWinding(g); g.ao = new Float32Array(g.count).fill(.9); } addParts(scene, [{ g: dome, m: K.white }, { g: stone, m: K.sand }], 'riwaqcorner');
  new LodSet(scene, 'riwaq', proto(true, 'two'), proto(false, 'two'), Ms.two, 60); new LodSet(scene, 'riwaqone', proto(true, 'one'), proto(false, 'one'), Ms.one, 60); new LodSet(scene, 'riwaqup', proto(true, 'one', LIFT), proto(false, 'one', LIFT), Ms.up, 60);
}
