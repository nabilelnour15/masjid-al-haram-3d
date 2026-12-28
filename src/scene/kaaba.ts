import * as THREE from 'three';
import { KAABA, SHADHARWAN, DOOR, SITARA, MIZAB } from '../config';
import { kaabaCorners } from '../plan';
import { Geo, V3, P2, norm } from '../geo';
import { mat, hook } from '../mats';
import { addParts, Part } from '../lod';

const C = kaabaCorners(), RC = .10, OFF = .07; // RC: soft corner radius of the cloth, OFF: cloth in front of the masonry
/** walls in order S->E->N->W->S, left to right as seen from outside */
export const WALLS = (['SE', 'NE', 'NW', 'SW'] as const).map((id, i) => {
  const [A, B] = [[C.S, C.E], [C.E, C.N], [C.N, C.W], [C.W, C.S]][i], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  return { id, A, B, L, u, n: [-u[1], u[0]] as P2, p0: 0 };
});
for (const w of WALLS) { const m: P2 = [(w.A[0] + w.B[0]) / 2, (w.A[1] + w.B[1]) / 2]; if (w.n[0] * m[0] + w.n[1] * m[1] < 0) w.n = [-w.n[0], -w.n[1]]; }
{ let p = 0; for (const w of WALLS) { w.p0 = p; p += w.L; } }
const PER = WALLS.reduce((t, w) => t + w.L, 0);
/** masonry plane point: wall i, distance s from its left end, offset outward */
export const wp = (i: number, s: number, y: number, off = 0): V3 => { const w = WALLS[i]; return [w.A[0] + w.u[0] * s + w.n[0] * off, y, w.A[1] + w.u[1] * s + w.n[1] * off]; };
/** point on the rounded cloth surface at perimeter position p */
function ring(p: number, off: number): { x: number; z: number; n: P2 } {
  p = ((p % PER) + PER) % PER; let i = 3; for (let k = 0; k < 4; k++) if (p < WALLS[k].p0 + WALLS[k].L) { i = k; break; }
  const w = WALLS[i], s = p - w.p0, r = RC + off; const corner = (a: typeof w, b: typeof w, t: number) => {
    const c: P2 = [b.A[0] - a.u[0] * 0 - (a.n[0] + b.n[0]) * RC, b.A[1] - (a.n[1] + b.n[1]) * RC], n = norm([a.n[0] * (1 - t) + b.n[0] * t, 0, a.n[1] * (1 - t) + b.n[1] * t]); return { x: c[0] + n[0] * r, z: c[1] + n[2] * r, n: [n[0], n[2]] as P2 }; };
  if (s < RC) return corner(WALLS[(i + 3) % 4], w, .5 + s / RC / 2); if (s > w.L - RC) return corner(w, WALLS[(i + 1) % 4], .5 - (w.L - s) / RC / 2);
  const q = wp(i, s, 0, off); return { x: q[0], z: q[2], n: w.n };
}
const nz = (x: number) => { const i = Math.floor(x), f = x - i, h = (k: number) => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
const TOP = KAABA.height + KAABA.parapet; // 13.55
/** how far the cloth stands off its flat position: soft vertical folds that grow downward, sewn seams, slight sag between roof fixings */
export function drape(p: number, y: number, hem: number) {
  const t = Math.min(1, Math.max(0, (TOP - y) / (TOP - .3))), a = .003 + .015 * Math.pow(t, 1.7) * Math.min(1, (y - hem) / .5 + .35);
  const wob = nz(p * .23) * 5 + nz(y * .35 + p * .1) * .8; let d = a * (.55 * Math.sin(p * 6.9 + wob) + .30 * Math.sin(p * 13.7 + wob * 1.7 + 1) + .35 * (nz(p * 2.1 + 9) * 2 - 1));
  const seam = Math.abs(((p + .35) % .98) - .49); d -= .0045 * Math.max(0, 1 - Math.abs(seam - .49) / .018); // cloth widths are 98 cm
  const hs = Math.abs(((y + .2) % 1.86) - .93); d -= .003 * Math.max(0, 1 - Math.abs(hs - .93) / .02);
  return d + .012 * t;
}
const surf = (p: number, y: number, hem: number, off = 0): V3 => { const r = ring(p, OFF + drape(p, y, hem) + off); return [r.x, y, r.z]; };
type Rect = { p0: number; p1: number; y0: number; y1: number };
/** grid on the cloth between perimeter stations; normals by finite differences */
function sheet(g: Geo, ps: number[], ys: number[], hem: number, off: number, uv: (p: number, y: number) => P2, holes: Rect[] = [], keep?: (p: number, y: number) => boolean) {
  const b = g.count, W = ps.length, e = .02;
  for (const y of ys) for (const p of ps) { const q = surf(p, y, hem, off), a = surf(p - e, y, hem, off), c = surf(p + e, y, hem, off), d = surf(p, y - e, hem, off), f = surf(p, y + e, hem, off);
    const n = norm([(c[1] - a[1]) * (f[2] - d[2]) - (c[2] - a[2]) * (f[1] - d[1]), (c[2] - a[2]) * (f[0] - d[0]) - (c[0] - a[0]) * (f[2] - d[2]), (c[0] - a[0]) * (f[1] - d[1]) - (c[1] - a[1]) * (f[0] - d[0])]); const o = ring(p, 0).n, s = n[0] * o[0] + n[2] * o[1] < 0 ? -1 : 1; g.vert(...q, n[0] * s, n[1] * s, n[2] * s, ...uv(p, y)); }
  const fl = (() => { const a = surf(ps[0], ys[0], hem, off), c = surf(ps[1], ys[0], hem, off), o = ring(ps[0], 0).n; return ((c[2] - a[2]) * o[0] - (c[0] - a[0]) * o[1]) < 0; })();
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    const pm = (ps[i] + ps[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => pm > h.p0 && pm < h.p1 && ym > h.y0 && ym < h.y1) || (keep && !keep(pm, ym))) continue;
    const a = b + j * W + i, c = a + 1, d = a + W + 1, f = a + W; fl ? (g.tri(a, c, d), g.tri(a, d, f)) : (g.tri(a, d, c), g.tri(a, f, d)); }
}
const span = (a: number, b: number, step: number, must: number[] = []) => { const k = Math.max(1, Math.round((b - a) / step)), r = Array.from({ length: k + 1 }, (_, i) => a + (b - a) * i / k); for (const m of must) if (m > a && m < b && !r.some(v => Math.abs(v - m) < 1e-3)) { let j = 0; for (let i = 1; i < r.length - 1; i++) if (Math.abs(r[i] - m) < Math.abs(r[j] - m)) j = i; if (j > 0 && j < r.length - 1) r[j] = m; else r.push(m); } return r.sort((x, y) => x - y); };

export function buildKaaba() {
  const root = new THREE.Group(); root.name = 'kaaba'; const [SE, NE, NW, SW] = WALLS, E = NE.p0, Sc = 0;
  const weave = mat('kiswah', { tex: 'weave', tile: [.45, .9], rough: 1, metal: 0, normal: 1.6, env: 1.1, bright: 5.5 }); weave.color.setRGB(4.7, 5.1, 5.5);
  const granite = mat('granite', { tex: 'granite', tile: [3.7, 3.66], metal: 0 }), marble = mat('marble', { tex: 'marble', tile: [4.4, 4.96], metal: 0 });
  const gold = mat('gold', { color: 0xe0a84a, rough: .3, metal: 1 }), silver = mat('silver', { color: 0xd2d3d4, rough: .13, metal: 1, polished: true }), black = mat('blackstone', { color: 0x1c0f0d, rough: .24 }), rope = mat('rope', { color: 0x0c0b0c, rough: .75 });
  const white = mat('whitecloth', { color: 0xe9e9ea, rough: .85 });
  const dc = NE.p0 + DOOR.fromCorner, dh: Rect = { p0: dc - DOOR.w / 2 - .25, p1: dc + DOOR.w / 2 + .25, y0: 0, y1: DOOR.sill + DOOR.h + .06 };
  dh.y0 = DOOR.sill - .29;
  const eCut: Rect = { p0: E - .72, p1: E + .72, y0: 0, y1: 2.02 }, sCut: Rect = { p0: PER - .42, p1: PER + .42, y0: 0, y1: 1.9 };
  // --- masonry, seen where the cloth is open or raised
  { const g = new Geo(); for (let i = 0; i < 4; i++) { const w = WALLS[i], q = (s0: number, s1: number, y0: number, y1: number) => g.quad(wp(i, s0, y0), wp(i, s1, y0), wp(i, s1, y1), wp(i, s0, y1), s0 + i * 1.3, y0 - .02, s1 + i * 1.3, y1 - .02);
      const cut = i === 1 ? [DOOR.fromCorner - DOOR.w / 2 - .06, DOOR.fromCorner + DOOR.w / 2 + .06] : null; if (!cut) q(0, w.L, 0, 13.1); else { q(0, cut[0], 0, 13.1); q(cut[1], w.L, 0, 13.1); q(cut[0], cut[1], 0, DOOR.sill - .02); q(cut[0], cut[1], DOOR.sill + DOOR.h + .05, 13.1); } }
    // door sill ledge: dark stone slab standing proud
    const a = DOOR.fromCorner - DOOR.w / 2 - .22, b = DOOR.fromCorner + DOOR.w / 2 + .22, y0 = DOOR.sill - .30, y1 = DOOR.sill - .02; const sl = new Geo(); block(sl, 1, a, b, y0 + .03, y1, -.05, .085); fixWinding(sl); addParts(root, [{ g: sl, m: mat('sillstone', { color: 0x4b4944, rough: .9 }) }], 'sill');
    { // round gilded grille set in the middle of the sill (2025_2d7b99)
      const c = (r: number): P2[] => [...Array(20)].map((_, i) => [r * Math.cos(i * Math.PI / 10), r * Math.sin(i * Math.PI / 10)] as P2), t = new Geo(), N = WALLS[1]; t.extrude(c(.056), [], 0, .008, { s: 1 }); t.extrude(c(.046), [], .008, .014, { s: 1 });
      const h = new Geo(); for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) { const x = (q + r / 2) * .014, y = r * .0122; if (Math.hypot(x, y) < .03) h.extrude([0, 1, 2, 3, 4, 5].map(i => [x + .0042 * Math.cos(i * Math.PI / 3), y + .0042 * Math.sin(i * Math.PI / 3)] as P2), [], .014, .0145, { sides: false, back: false }); }
      const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(N.u[0], 0, N.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(N.n[0], 0, N.n[1])).setPosition(...wp(1, DOOR.fromCorner, (y0 + .03 + y1) / 2, .085)); const tt = new Geo(), hh = new Geo(); tt.add(t, M); hh.add(h, M); fixWinding(tt); fixWinding(hh); addParts(root, [{ g: tt, m: mat('gold') }, { g: hh, m: mat('bossholes', { color: 0x2b2419, rough: .8 }) }], 'sillboss'); }
    fixWinding(g); addParts(root, [{ g, m: granite }], 'masonry'); }
  // --- roof: white marble slabs inside the parapet
  { const g = new Geo(), y = KAABA.height, pts = [C.E, C.N, C.W, C.S].map(p => [p[0] * .93, y, p[1] * .93] as V3); g.quad(pts[0], pts[1], pts[2], pts[3], 0, 0, 11, 9.5); if (g.n[1] < 0) flip(g); addParts(root, [{ g, m: mat('kroof', { tex: 'marble', tile: [4.4, 4.96], metal: 0, bright: 1.6 }) }], 'roof');
    // white inner face of the parapet with the rolled, tied edge of the lining, and the low white hatch at the Iraqi corner (2026_0c3ca3)
    const p = new Geo(), hb = new Geo(); WALLS.forEach((w, i) => { const a = .62, L = w.L, n: V3 = [-w.n[0], 0, -w.n[1]], z = p.count; for (const [s, yy] of [[a, y], [L - a, y], [L - a, TOP - .08], [a, TOP - .08]]) p.vert(...wp(i, s, yy, -a), ...n, s, yy); p.tri(z, z + 1, z + 2); p.tri(z, z + 2, z + 3); const k = Math.round((L - 2 * a) / .42), pt: V3[] = []; for (let j = 0; j <= k * 4; j++) pt.push(wp(i, a + (L - 2 * a) * j / (k * 4), TOP - .17 + .03 * Math.abs(Math.sin(j * Math.PI / 4)), -a - .03)); tubePts(p, pt, .05, 6); });
    const q = WALLS[1]; block(hb, 1, q.L - 2.95, q.L - .66, y, y + .42, -2.05, -.66); const top = new Geo(); block(top, 1, q.L - 2.75, q.L - .86, y + .42, y + .46, -1.85, -.86); for (const v of [p, hb, top]) fixWinding(v); p.add(hb); p.add(top); addParts(root, [{ g: p, m: mat('parapetwhite', { color: 0xe9e6dd, rough: .8 }) }], 'roofedge'); }
  // --- Kiswah, two states: lowered (default) and raised for the Hajj season with a white cloth below
  const states = [new THREE.Group(), new THREE.Group()]; states.forEach(s => root.add(s)); states[1].visible = false;
  states.forEach((grp, k) => {
    const hem = k ? 5.22 : .34, must = [dh.p0, dh.p1, eCut.p0, eCut.p1, PER - .42]; const ps: number[] = [];
    for (const w of WALLS) { const a = w.p0, L = w.L, arc = [0, .25, .5, .75, 1].map(t => a + RC * t), str = span(a + RC, a + L - RC, .115, must).slice(1), arc2 = [.25, .5, .75].map(t => a + L - RC + RC * t); ps.push(...arc, ...str, ...arc2); } ps.push(PER);
    const ys = span(hem, TOP - .02, .22, k ? [] : [dh.y0, dh.y1, 2.02, 1.9]), g = new Geo(), hol = k ? [dh] : [dh, eCut, { ...sCut, p1: PER }, { ...sCut, p0: 0, p1: .42 }];
    sheet(g, ps, ys, hem, 0, (p, y) => [p, y], hol);
    // top: the cloth folds over the parapet and falls to the roof
    { const pr: P2[] = [[0, 0], [-.05, .06], [-.13, .09], [-.5, .10], [-.60, .06], [-.625, .0], [-.63, -.09]], b = g.count, y0 = TOP - .02; pr.forEach(([o, h], j) => ps.forEach(p => { const r = ring(p, OFF + drape(p, y0, hem) + Math.max(o, -.12)), inn = Math.min(0, o + .12), j1 = pr[Math.min(j + 1, 6)], j0 = pr[Math.max(j - 1, 0)], dl = Math.hypot(j1[0] - j0[0], j1[1] - j0[1]), nr = (j1[1] - j0[1]) / dl, ny = -(j1[0] - j0[0]) / dl, l = Math.hypot(r.x, r.z); g.vert(r.x + r.n[0] * inn - r.x / l * 0, y0 + h, r.z + r.n[1] * inn, r.n[0] * nr, ny, r.n[1] * nr, p, y0 + j * .12); }));
      for (let j = 0; j < 6; j++) for (let i = 0; i < ps.length - 1; i++) { const a = b + j * ps.length + i; g.tri(a, a + 1, a + ps.length + 1); g.tri(a, a + ps.length + 1, a + ps.length); } }
    fixWinding(g); shadeCloth(g, hem); addParts(grp, [{ g, m: weave }], 'kiswah');
    if (k) { // raised state: white cotton band with its gathered hem
      const w = new Geo(); sheet(w, ps, span(3.42, 5.26, .2), 3.42, -.006, (p, y) => [p, y], [dh]); fixWinding(w); const t = new Geo(); tubeAlong(t, ps.filter((_, i) => i % 2 === 0), p => 3.41 + .018 * Math.sin(p * 9), .06, 3.42, [dh]); shadeCloth(w, 3); addParts(grp, [{ g: w, m: white }, { g: t, m: white }], 'whiteband'); }
    else { const t = new Geo(); tubeAlong(t, ps.filter((_, i) => i % 2 === 0), () => hem, .03, hem, [eCut, { ...sCut, p1: PER }, { ...sCut, p0: 0, p1: .42 }]);
      for (const [c, h] of [[eCut, 2.02], [sCut, 1.9]] as [Rect, number][]) { tubePts(t, [...span(.34, h, .3).map(y => surf(c.p0, y, hem, .0)), ...span(c.p0, c.p1, .06).map(p => surf(p, h, hem, 0)), ...span(.34, h, .3).reverse().map(y => surf(c.p1, y, hem, 0))], .022, 6); }
      addParts(grp, [{ g: t, m: rope }], 'hem'); }
    // --- belt, panels and corner medallions: traced strips following the same folds
    WALLS.forEach((w, i) => { const s = new Geo(), pp = [w.p0, w.p0 + RC / 2, ...span(w.p0 + RC, w.p0 + w.L - RC, .16), w.p0 + w.L - RC / 2, w.p0 + w.L]; sheet(s, pp, span(7.38, 10.30, .17), hem, .013, (p, y) => [(p - w.p0) / w.L, (y - 7.38) / 2.92]); fixWinding(s); addParts(grp, [{ g: s, m: mat('strip_' + w.id, { tex: 'strip_' + w.id, alpha: true, normal: 1.0, metal: .45, bright: 1.25, thread: true }) }], 'belt' + i, false); });
    // Yemeni corner: vertical scroll band below the medallion; Black Stone corner: five lamp-shaped pieces
    { const s = new Geo(), y0 = k ? 3.36 : 1.95; sheet(s, [-.18, -RC, -RC / 2, 0, RC / 2, RC, .18].map(v => PER + v), span(y0, 7.82, .2), hem, .012, (p, y) => [(p - PER + .18) / .36, y / .37]); fixWinding(s); addParts(grp, [{ g: s, m: mat('band', { tex: 'band', normal: 1, metal: .45, bright: 1.35, thread: true }) }], 'cornerband', false);
      const l = new Geo(), n = k ? 2 : 5; for (let j = 0; j < n; j++) { const y1 = 7.80 - j * 1.0, h = .83; sheet(l, [-.26, -.18, -RC, -RC / 2, 0, RC / 2, RC, .18, .26].map(v => E + v), span(y1 - h, y1, .14), hem, .016, (p, y) => [(p - E + .26) / .52, (y - y1 + h) / h]); } fixWinding(l); addParts(grp, [{ g: l, m: mat('lamp', { tex: 'lamp', alpha: true, normal: 1, metal: .45, bright: 1.35 }) }], 'cornerlamps', false); }
    { const c = NW.p0 + 4.89, s = new Geo(); sheet(s, span(c - 1, c + 1, .2), span(11.95, 13.45, .2), hem, .014, (p, y) => [(p - c + 1) / 2, (y - 11.95) / 1.5]); fixWinding(s); addParts(grp, [{ g: s, m: mat('mizabemb', { tex: 'mizabemb', alpha: true, metal: .45, bright: 1.35, thread: true }) }], 'mizabemb', false); }
  });
  // --- door curtain (sitara): hangs free 4 cm in front of the cloth, split below its apex
  { const l = NE.p0 + 1.40, y0 = 2.575, g = new Geo(), W = SITARA.w, H = SITARA.h, nx = 26, ny = 44, f = (s: number, y: number) => .115 + .010 * Math.sin(s * 7 + y) + .012 * (1 - (y - y0) / H) * Math.sin(s * 11 + 2) + .03 * Math.pow(Math.max(0, 1 - (y - y0) / 3), 2);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = l - NE.p0 + W * i / nx, y = y0 + H * j / ny, q = wp(1, s, y, OFF + f(s, y)), e = .02, dfs = (f(s + e, y) - f(s - e, y)) / (2 * e), dfy = (f(s, y + e) - f(s, y - e)) / (2 * e), n = norm([NE.n[0] - NE.u[0] * dfs, -dfy, NE.n[1] - NE.u[1] * dfs]); g.vert(...q, ...n, i / nx, j / ny); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.tri(a, a + 1, a + nx + 2); g.tri(a, a + nx + 2, a + nx + 1); } fixWinding(g); addParts(root, [{ g, m: mat('sitara', { tex: 'sitara', alpha: true, normal: 1.25, metal: .45, bright: 1.35, side: THREE.DoubleSide, thread: true }) }], 'sitara'); }
  door(root, gold, silver); blackStone(root, silver, black, marble, rope); shadharwan(root, marble, gold); mizab(root, gold);
  return { root, setRaised(v: boolean) { states[0].visible = !v; states[1].visible = v; } };
}
/** soft darkening of the cloth near the ground and inside deep folds */
function shadeCloth(g: Geo, hem: number) { g.ao = new Float32Array(g.count); for (let i = 0; i < g.count; i++) { const y = g.p[i * 3 + 1]; g.ao[i] = .58 + .42 * Math.min(1, (y - hem) / 3.2 + .15); } }
function flip(g: Geo) { for (let i = 0; i < g.ix.length; i += 3) [g.ix[i + 1], g.ix[i + 2]] = [g.ix[i + 2], g.ix[i + 1]]; for (let i = 0; i < g.n.length; i++) g.n[i] *= -1; }
/** make triangle winding agree with vertex normals */
export function fixWinding(g: Geo) { const P = g.p, N = g.n, I = g.ix; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; if (x * (N[a] + N[b] + N[c]) + y * (N[a + 1] + N[b + 1] + N[c + 1]) + z * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { I[i + 1] = c / 3; I[i + 2] = b / 3; } } }
/** box aligned to wall i; o0,o1 = distance range from the masonry plane */
function block(g: Geo, i: number, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, scale = 1) {
  const q = (a: V3, b: V3, c: V3, d: V3, w: number, h: number) => g.quad(a, b, c, d, s0 / scale, y0 / scale, (s0 + w) / scale, (y0 + h) / scale), p = (s: number, y: number, o: number) => wp(i, s, y, o), w = s1 - s0, h = y1 - y0, d = o1 - o0;
  q(p(s0, y0, o1), p(s1, y0, o1), p(s1, y1, o1), p(s0, y1, o1), w, h); q(p(s1, y0, o1), p(s1, y0, o0), p(s1, y1, o0), p(s1, y1, o1), d, h); q(p(s0, y0, o0), p(s0, y0, o1), p(s0, y1, o1), p(s0, y1, o0), d, h); q(p(s0, y1, o1), p(s1, y1, o1), p(s1, y1, o0), p(s0, y1, o0), w, d); q(p(s0, y0, o0), p(s1, y0, o0), p(s1, y0, o1), p(s0, y0, o1), w, d);
}
export function tubePts(g: Geo, pts: V3[], r: number, seg = 8) {
  const b = g.count, T = new THREE.Vector3(), up = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3(); let l = 0; const prev = new THREE.Vector3();
  pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)]; T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); if (i === 0) up.set(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0); a.crossVectors(T, up).normalize(); c.crossVectors(a, T).normalize(); up.copy(c); if (i) l += prev.distanceTo(new THREE.Vector3(...p)); prev.set(...p); for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), n: V3 = [a.x * x + c.x * y, a.y * x + c.y * y, a.z * x + c.z * y]; g.vert(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n, l, k / seg * r * 6); } });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const p = b + i * (seg + 1) + k; g.tri(p, p + 1, p + seg + 2); g.tri(p, p + seg + 2, p + seg + 1); } fixWinding(g);
}
function tubeAlong(g: Geo, ps: number[], y: (p: number) => number, r: number, hem: number, holes: Rect[]) { let run: V3[] = []; const out = () => { if (run.length > 1) tubePts(g, run, r, 7); run = []; }; for (const p of ps) { const yy = y(p); if (holes.some(h => p > h.p0 + .01 && p < h.p1 - .01 && yy > h.y0 && yy < h.y1)) out(); else run.push(surf(p, yy, hem, 0)); } out(); }

function door(root: THREE.Object3D, gold: THREE.Material, silver: THREE.Material) {
  const c = DOOR.fromCorner, w = DOOR.w / 2, y0 = DOOR.sill, y1 = y0 + DOOR.h, dep = -.17, leaf = mat('door', { tex: 'door', normal: 1.3, metal: .8, env: 1.5, bright: 1.45 }), scroll = mat('goldplate', { color: 0xc68330, rough: .3, metal: .9, env: 1.4, side: THREE.DoubleSide }), iron = mat('lock', { color: 0x3a2c1e, rough: .42, metal: .8 });
  const L = new Geo(), F = new Geo(), G = new Geo(), K = new Geo(), Si = new Geo();
  L.quad(wp(1, c - w, y0, dep), wp(1, c + w, y0, dep), wp(1, c + w, y1, dep), wp(1, c - w, y1, dep));
  // gold jambs: splayed side panels with a plain rope ring (their small texts are not legible in any licensed photo)
  for (const s of [-1, 1]) { const a = wp(1, c + s * w, y0, dep), b = wp(1, c + s * (w + .17), y0, .13), d: V3 = [b[0], y1, b[2]], e: V3 = [a[0], y1, a[2]]; F.quad(a, b, d, e, 0, 0, .34, DOOR.h);
    for (const yy of [.42, 1.0, 1.58, 2.16, 2.74]) { const pts: V3[] = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI * 2, k = .5 + .34 * Math.cos(t); pts.push([a[0] + (b[0] - a[0]) * k + WALLS[1].n[0] * .008 - s * WALLS[1].u[0] * .006, y0 + yy + .125 * Math.sin(t), a[2] + (b[2] - a[2]) * k + WALLS[1].n[1] * .008 - s * WALLS[1].u[1] * .006]); } tubePts(Si, pts, .006, 5); }
    block(G, 1, c + s * (w + .20) - .035, c + s * (w + .20) + .035, y0 - .02, y1 + .06, .02, .16); }
  block(G, 1, c - w - .235, c + w + .235, y1 + .0, y1 + .1, dep - .02, .17); F.quad(wp(1, c - w - .2, y1 - .002, .14), wp(1, c + w + .2, y1 - .002, .14), wp(1, c + w + .2, y1 - .002, dep), wp(1, c - w - .2, y1 - .002, dep)); block(G, 1, c - w - .1, c + w + .1, y0 - .03, y0 + .012, dep, .14);
  // raised mouldings, centre post, ring handles, lock and bolt
  const post: V3[] = [[0, y0 + .01, 0], [0, y1, 0]].map(p => { const q = wp(1, c, p[1], dep + .012); return q; }); tubePts(G, post, .022, 10);
  for (const s of [-1, 1]) { const pts: V3[] = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI * 2, x = .075 * Math.pow(Math.sin(t), 3) * 1.05, yy = (.075 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15); const o = dep + .06 + .012 * Math.cos(t); pts.push(wp(1, c + s * .175 + x, y0 + 1.46 + yy, o)); } tubePts(G, pts, .010, 6); block(G, 1, c + s * .175 - .022, c + s * .175 + .022, y0 + 1.48, y0 + 1.55, dep, dep + .075); }
  block(K, 1, c - .235, c + .235, y0 + 1.10, y0 + 1.19, dep + .035, dep + .125); tubePts(K, [wp(1, c - .20, y0 + 1.225, dep + .08), wp(1, c + .40, y0 + 1.225, dep + .08)], .014, 8); for (const x of [-.17, .17]) block(K, 1, c + x - .018, c + x + .018, y0 + 1.18, y0 + 1.245, dep + .055, dep + .105); block(G, 1, c - .13, c + .13, y0 + 1.128, y0 + 1.163, dep + .12, dep + .129);
  [L, F, G, K, Si].forEach(fixWinding); addParts(root, [{ g: L, m: leaf }, { g: F, m: scroll }, { g: G, m: gold }], 'door'); addParts(root, [{ g: K, m: iron }, { g: Si, m: silver }], 'doorfine');
}
/** silver frame on the east corner: pointed oval whose rim lies on both walls, a rolled inner ring and the stone set back inside */
/** warm white marble with short grey-blue veins and specks, as on the guard's stand (2025_59f3c6) */
function veined() { const m = mat('veined', { tex: 'marble', tile: [4.4, 4.96], metal: 0, color: 0xfaf4ea }); hook(m, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW3;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW3=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW3; float vh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <map_fragment>', '#include <map_fragment>\n {vec3 p=vW3+vec3(vn(vW3*5.),vn(vW3*5.+7.),vn(vW3*5.+13.))*.16; float a=vn(p*vec3(9.,14.,9.))*.65+vn(p*31.)*.35, v=smoothstep(.10,.0,abs(a-.5))*smoothstep(.45,.75,vn(vW3*3.4+3.)); float sp=smoothstep(.74,.86,vn(vW3*46.))*smoothstep(.5,.8,vn(vW3*7.+9.)); diffuseColor.rgb*=1.-v*vec3(.46,.42,.36)-sp*vec3(.40,.38,.34);}'); }, 'veined'); return m; }
function blackStone(root: THREE.Object3D, silver: THREE.Material, black: THREE.Material, marble: THREE.Material, rope: THREE.Material) {
  const [SE, NE] = WALLS, d = norm([SE.n[0] + NE.n[0], 0, SE.n[1] + NE.n[1]]), t: V3 = [NE.u[0] + SE.u[0], 0, NE.u[1] + SE.u[1]], tn = norm(t), cy = 1.42, g = new Geo(), st = new Geo(), N = 80, R = 30;
  const pt = (x: number, y: number, o: number): V3 => [C.E[0] + tn[0] * x + d[0] * o, cy + y, C.E[1] + tn[2] * x + d[2] * o];
  const outer = (a: number): P2 => { const c = Math.cos(a), s = Math.sin(a), pw = Math.pow(Math.abs(s), 1.0); return [.345 * Math.sign(c) * Math.pow(Math.abs(c), .92), (s > 0 ? .47 : .52) * Math.sign(s) * pw * (1 + .06 * Math.pow(pw, 8))]; }; const inner = (a: number): P2 => [.115 * Math.cos(a), .160 * Math.sin(a) + .015];
  // measured on 2023_ff2132 / 2025_59f3c6: the plate is folded over the corner, a rolled ring stands in front of it, and the fold runs as a ridge from the ring to both tips
  const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const S = (k: number, a: number): V3 => { const o = outer(a), i = inner(a), x = i[0] + (o[0] - i[0]) * k, y = i[1] + (o[1] - i[1]) * k, fold = .045 - (Math.hypot(x, .022) - .022), ridge = .022 * Math.exp(-Math.pow(x / .030, 2)) * (1 - ss(.75, 1, k) * .5), dish = -.012 * Math.sin(Math.PI * ss(.3, 1, k)), m = ss(.20, .52, k);
    const plate = fold + ridge + dish - .028 * ss(.93, 1, k), ring = .088 + .036 * Math.exp(-Math.pow((k - .16) / .085, 2)) - .085 * Math.pow(1 - ss(0, .13, k), 1.6); return pt(x, y, ring * (1 - m) + plate * m); };
  const ks = Array.from({ length: R + 1 }, (_, i) => i / R), e = .01;
  for (const k of ks) for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, p = S(k, a), A = S(Math.max(0, k - e), a), B = S(Math.min(1, k + e), a), Cc = S(k, a - e), D = S(k, a + e); let n = norm([(B[1] - A[1]) * (D[2] - Cc[2]) - (B[2] - A[2]) * (D[1] - Cc[1]), (B[2] - A[2]) * (D[0] - Cc[0]) - (B[0] - A[0]) * (D[2] - Cc[2]), (B[0] - A[0]) * (D[1] - Cc[1]) - (B[1] - A[1]) * (D[0] - Cc[0])]); if (n[0] * d[0] + n[2] * d[2] < 0) n = [-n[0], -n[1], -n[2]]; g.vert(...p, ...n, k, a); }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; g.tri(a, a + 1, a + N + 2); g.tri(a, a + N + 2, a + N + 1); } fixWinding(g);
  g.ao = new Float32Array(g.count); for (let i = 0; i <= R; i++) g.ao.fill(.35 + .65 * Math.min(1, i / R / .28), i * (N + 1), (i + 1) * (N + 1));
  // the stone itself: dark, gently uneven surface with the resin-set fragments suggested only as relief
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 36; j++) { const a = j / 36 * Math.PI * 2, k = i / 10, q = inner(a), X = q[0] * k, Y = q[1] * k, h = .003 * (Math.sin(X * 61 + 3 * Math.sin(Y * 23)) + Math.sin(Y * 47 + 2.4 * Math.sin(X * 31 + 1)) + .6 * Math.sin((X + Y) * 83)); st.vert(...pt(q[0] * k * 1.05, (q[1] - .015) * k * 1.05 + .015, -.004 + .022 * (1 - k * k) + h + .007 * Math.exp(-(Math.pow(q[0] * k - .03, 2) + Math.pow(q[1] * k + .05, 2)) / .0004) + .005 * Math.exp(-(Math.pow(q[0] * k - .02, 2) + Math.pow(q[1] * k - .05, 2)) / .0003)), ...norm([d[0] + tn[0] * h * 34, h * 40, d[2] + tn[2] * h * 34]), 0, 0); }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 36; j++) { const a = i * 37 + j; st.tri(a, a + 1, a + 38); st.tri(a, a + 38, a + 37); } fixWinding(st);
  // guard's marble stand on the door side, and the black ropes hanging beside the corner
  const m = new Geo(); block(m, 1, .30, .86, .1, 1.22, .06, .62, 1); block(m, 1, .285, .875, 1.10, 1.135, .05, .635); block(m, 1, .285, .875, 1.22, 1.30, .05, .635); fixWinding(m);
  const r = new Geo(), loop: V3[] = []; for (let i = 0; i <= 18; i++) { const u = i / 18, x = .13 + .11 * u + .02 * Math.sin(u * 3), y = 3.0 - 1.05 * Math.pow(Math.sin(u * Math.PI), .45); loop.push(wp(1, x, y, .12)); } tubePts(r, loop, .038, 8);
  addParts(root, [{ g, m: silver }, { g: st, m: black }, { g: m, m: veined() }, { g: r, m: rope }], 'blackstone');
}
/** sloped marble skirting with gilded rings that hold the hem of the cloth (absent under the Black Stone, flat step in the Hijr) */
function shadharwan(root: THREE.Object3D, marble: THREE.Material, gold: THREE.Material) {
  const g = new Geo(), r = new Geo(), per = WALLS.reduce((t, w) => t + w.L, 0);
  WALLS.forEach((w, i) => { const q = SHADHARWAN[w.id], s0 = i === 1 ? .9 : 0, s1 = i === 0 ? w.L - .5 : w.L, e0 = i === 1 ? 0 : SHADHARWAN[WALLS[(i + 3) % 4].id].d, e1 = i === 0 ? 0 : SHADHARWAN[WALLS[(i + 1) % 4].id].d; // mitred ends
    const flat = w.id === 'NW', pr: P2[] = flat ? [[q.d, 0], [q.d, q.h - .03], [q.d - .03, q.h], [0, q.h]] : [[q.d, 0], [q.d, .055], [q.d - .035, .075], [.16, q.h - .015], [.10, q.h + .02], [0, q.h + .03]]; let l = 0;
    for (let k = 0; k < pr.length - 1; k++) { const [o0, y0] = pr[k], [o1, y1] = pr[k + 1], dl = Math.hypot(o1 - o0, y1 - y0), sa = (o: number, e: number, d: number) => e * (o / d); g.quad(wp(i, s0 - sa(o0, e0, q.d), y0, o0), wp(i, s1 + sa(o0, e1, q.d), y0, o0), wp(i, s1 + sa(o1, e1, q.d), y1, o1), wp(i, s0 - sa(o1, e0, q.d), y1, o1), 0, l + i, w.L, l + dl + i); l += dl; }
    if (i === 1 || i === 0) { const s = i ? s0 : s1, b = g.count, P = pr.map(([o, y]) => wp(i, s, y, o)); const n: V3 = i ? [-w.u[0], 0, -w.u[1]] : [w.u[0], 0, w.u[1]]; P.push(wp(i, s, 0, 0)); P.forEach((p, k) => g.vert(...p, ...n, k * .2, p[1])); for (let k = 1; k < P.length - 1; k++) g.tri(b, b + k, b + k + 1); }
    const n = Math.round(SHADHARWAN.rings * w.L / per); for (let k = 0; k < n; k++) { const s = (k + .5) * w.L / n; if ((i === 1 && s < 1) || (i === 0 && s > w.L - .8)) continue; const o = flat ? .13 : .2, y = flat ? q.h : q.h - (o - .16) * (q.h - .09) / (q.d - .2), pts: V3[] = []; for (let j = 0; j <= 14; j++) { const t = j / 14 * Math.PI * 2; pts.push(wp(i, s + .048 * Math.cos(t), y + .052 + .048 * Math.sin(t), o)); } tubePts(r, pts, .009, 5); const c = wp(i, s, 0, o); r.lathe(c[0], c[2], [[.035, y - .01], [.035, y + .012], [.012, y + .02], [0, y + .022]], 10); } });
  fixWinding(g); fixWinding(r); g.ao = new Float32Array(g.count).fill(.72); addParts(root, [{ g, m: marble }, { g: r, m: gold }], 'shadharwan');
}
/** golden spout on the Hijr side: open box channel with a hanging lip ("burqu") and engraved sides */
function mizab(root: THREE.Object3D, gold: THREE.Material) { // shape, pins, lip and engraved plate from the 2018 close-up (2018_b31ff0)
  const g = new Geo(), f = new Geo(), pin = new Geo(), pl = new Geo(), s = 4.89, w = MIZAB.w / 2, h = MIZAB.side, y = 13.22, out = MIZAB.length - MIZAB.inWall, t = .018, ax = .17, ay = .15, back = -.55, u0 = .07, U = (o: number) => (o - u0) / (out - u0);
  const top: P2[] = [[back, h], [0, h]]; for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 * (1 - i / 8); top.push([out - ax + ax * Math.cos(a), h - ay + ay * Math.sin(a)]); } top.push([out, .02]);
  block(g, 2, s - w, s + w, y, y + t, back, out);
  for (const k of [-1, 1]) {
    for (let i = 0; i < top.length - 1; i++) { const [a, ya] = top[i], [b, yb] = top[i + 1]; for (const face of [0, 1]) { const x = s + k * (face ? w - t : w), n0 = face ? -k : k, G = !face && k < 0 ? pl : f, base = G.count, N = WALLS[2].u; const V: [number, number][] = [[a, 0], [b, 0], [b, yb], [a, ya]]; for (const [o, yy] of V) G.vert(...wp(2, x, y + yy, o), N[0] * n0, 0, N[1] * n0, U(o), yy / h); G.tri(base, base + 1, base + 2); G.tri(base, base + 2, base + 3); } }
    tubePts(g, top.slice(1).map(([o, yy]) => wp(2, s + k * (w - t / 2), y + yy, o)), .011, 6); tubePts(g, [[0, .004], [out, .004]].map(([o, yy]) => wp(2, s + k * w, y + yy, o)), .010, 6);
    for (let o = .10; o < out - .01; o += .045) { const q = Math.max(0, (o - (out - ax)) / ax), a = Math.acos(Math.min(1, q)), yy = q > 0 ? h - ay + ay * Math.sin(a) : h, tx = q > 0 ? Math.cos(a) : 0, p = wp(2, s + k * (w - t / 2), y + yy + .055 * (q > 0 ? Math.sin(a) : 1), o + tx * .055), b0 = wp(2, s + k * (w - t / 2) - .0022, y + yy, o), b1 = wp(2, s + k * (w - t / 2) + .0022, y + yy, o), c0 = wp(2, s + k * (w - t / 2), y + yy, o + .004), nn: V3 = [WALLS[2].n[0], 0, WALLS[2].n[1]], z = pin.count; for (const v of [b0, b1, p, b0, c0, p, b1, c0, p]) pin.vert(...v, ...nn, 0, 0); for (let i = 0; i < 9; i += 3) { pin.tri(z + i, z + i + 1, z + i + 2); pin.tri(z + i, z + i + 2, z + i + 1); } }
  }
  // lip: long plate with two side points and a rounded tongue (its embossed words are not fully legible, so the plate stays plain)
  const L = .37, lip: P2[] = [[-w, .02], [-w, -L * .86], [-w * .82, -L * .74], [-w * .55, -L * .68], [-w * .42, -L * .84], [-w * .25, -L * .96], [0, -L], [w * .25, -L * .96], [w * .42, -L * .84], [w * .55, -L * .68], [w * .82, -L * .74], [w, -L * .86], [w, .02]];
  const tmp = new Geo(); tmp.extrude(lip, [], 0, .010, { s: 1 }); const W = WALLS[2], m = new THREE.Matrix4().makeBasis(new THREE.Vector3(W.u[0], 0, W.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(W.n[0], 0, W.n[1])).setPosition(...wp(2, s, y, out)); g.add(tmp, m);
  fixWinding(g); fixWinding(f); fixWinding(pl); g.add(pin); addParts(root, [{ g, m: gold }, { g: f, m: gold }, { g: pl, m: mat('mizabside', { tex: 'mizabside', normal: 1.4 }) }], 'mizab');
}
