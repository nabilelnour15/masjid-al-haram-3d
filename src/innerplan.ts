import type { P2 } from './geo'; import { inPoly } from './plan'; import { A_OUT, R_IN, R_OUT, pol, toOwn } from './northplan';
/** Ground floor of the whole mosque south of the northern expansion: extension of King Fahd and the building around the courtyard.
 *  Measured, not copied: positions were read by colour and by eye from the public guide map of the ground floor (hajjmaps.seerab.com, map (c) its author),
 *  set on OpenStreetMap as in northplan.ts (mean difference 0.7 m). Site axes: x east, z south, origin = centre of the Kaaba.
 *  CONFIRMED on the map: columns of the extension stand on a grid of 4.98 x 5.08 m (fit of 283 columns, 0.9 of 1), turned by 32.5 degrees; squares of 15 m without
 *  columns between double rows; the way of King Fahd Gate runs exactly along the middle line towards the Kaaba; three domes 20.3 m apart; large piers every 15 m around the courtyard.
 *  ESTIMATED: every height, which columns stand under the painted way and under lettering, the shape of the service rooms at the outer wall. */
const A = -32.5 * Math.PI / 180; export const CU = Math.cos(A), SU = Math.sin(A);
/** own axes of the extension: u along the way towards the Kaaba, v across it to the south-east */
export const toKf = ([x, z]: P2): P2 => [x * CU + z * SU, -x * SU + z * CU]; export const fromKf = (u: number, v: number): P2 => [u * CU - v * SU, u * SU + v * CU];
/** turn of a piece whose own x axis shall run along u or along v */
export const RY_U = -A, RY_V = -A - Math.PI / 2;
export const DU = 4.98, DV = 5.08, V0 = .5, NU = 20; export const colU = (i: number) => -235.1 + DU * i, rowV = (n: number) => V0 + DV * (Math.abs(n) - .5) * Math.sign(n);
/** lines of columns: double rows with squares of three bays between them, the same in both directions */
export const lineU = (i: number) => i % 4 === 0 || i % 4 === 3, lineV = (n: number) => { const m = Math.abs(n) % 4; return m === 2 || m === 3; };
/** the hall under the three domes: columns 12 to 15, rows -6 to 6 */
export const DOMES = [-20.32, 0, 20.32].map(d => V0 + d), NAVE = [12, 15] as const;
export const hasCol = (i: number, n: number) => { const a = Math.abs(n); if (a === 1 || !lineU(i) && !lineV(n)) return false; return !(i >= 12 && i <= 15 && a <= 6 && (i === 13 || i === 14 || a === 4 || a === 5)); };
/** long piers where the old outer wall was opened, 9 x 3.6 m, along u */
export const BLOCKU = -129, BLOCKV = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => V0 + 7.62 + 15.24 * k);
/** large piers around the courtyard. The first list stands at the edge, the others behind it */
export const PIERS: P2[] = [
  // south, between the King Abdulaziz Gate and the extension
  [-55, 109], [-46, 115], [-31, 118], [-5, 108], [-1, 124], [9, 124], [23.5, 121.5], [34, 118], [53, 120.5], [-33, 129], [11, 135], [25.5, 133], [59, 102.3], [65, 112.3], [-66, 98.7], [-72.6, 108.6],
  // west
  [-122, 5], [-119.6, 19], [-116, 29.5], [-107.5, 42], [-91, 69], [-82.5, 81], [-98, 55.5], [-118, -7], [-131, -21.5], [-129, -38],
  // north-west
  [-116, -50.5], [-113, -36.5], [-108.5, -59.7], [-99.6, -71.5], [-93.5, -79], [-81.5, -88], [-124.4, -52.7], [-118, -66], [-109.5, -78.5], [-99.2, -87.5], [-128.5, -73.4], [-120.2, -85.7], [-87.5, -98], [-75.2, -104.2],
  // north
  [-61, -113.3], [-49, -121.2], [-43, -111.5], [-36.3, -128.8], [-30.5, -118.8], [-20.6, -122.3], [-23, -134], [-8, -136.5], [-6, -124.7], [4.4, -125.3], [6.5, -135.7], [20.5, -133], [18.5, -122], [-43.4, -139.2], [-25.3, -146.2], [-10.5, -148.6],
  // north-east
  [36.4, -129.5], [48.6, -115.2], [50.8, -126], [66.4, -122.4], [58.9, -111.8], [65.7, -102.9], [75, -109.3], [83.3, -96.2], [73.6, -89.6], [73.8, -133.2], [84.9, -115.3],
  // east and south-east
  [89.6, -82.1], [88.4, -65.6], [90.1, -50.6], [91.8, -35.5], [93.5, -20.4], [95.2, -5.4], [97, 9.6], [98.8, 24.8], [94.8, 36], [90.8, 50.4], [86.6, 64.6], [82.2, 79.3], [79.4, 88.8], [73, 94.6], [102, 54], [98, 68.3]];
/** wide ways without carpets, from a gate to the steps that lead down to the courtyard: from, to, half width */
export const WAYS: [P2, P2, number][] = [[fromKf(-262, V0), fromKf(-82, V0), 7.4], [[-32, 157], [-17.6, 92.5], 6.7], [[-157, -36.8], [-91.5, -21.2], 7], [[-94, -147], [-44.5, -75.5], 7], [[36, -163], [20.6, -92.5], 7], [[69.5, 131.5], [49.5, 100], 6]];
/** escalators, turn of their long side, and steps: middle, angle. The way up is ESTIMATED */
export const ESCS: [number, number, number][] = [[-10, 117, .22], [-75, 83.5, -.58], [-107, 31.5, -.58], [-105.5, -42.5, 1.35], [-84.5, -75, .55], [-34, -109, .57], [10.5, -117, -.22], [-54, -140.5, .57], [-39, 108.5, .22], [-109, -4.5, 1.35], [41.5, -109, -.22]];
/** closed rooms (feet of the minarets, stairs, washing places), as boxes: middle, half sizes, turn. Shapes ESTIMATED from the lines of the map */
export const ROOMS: [number, number, number, number, number][] = [[-49.5, 151, 5.5, 5.5, -.21], [-14, 158.5, 5.5, 5.5, -.21], [-43.5, 139.5, 4.5, 4.5, -.21], [-9, 146, 6, 5, -.21], [2, 146, 3.4, 9, -.1], [27.5, 147.5, 4, 10.5, .18], [-60, 137, 6, 9, -.21], [89, 97, 12, 7, .55], [106, 95, 5, 5, .55],
  [-39, -153, 3.6, 9, .26], [-.5, -156, 3.6, 8, .05], [17.5, -153, 5.5, 8, -.22], [55, -150, 11, 7.5, -.22], [-140, -75, 4, 8, .55], [-152, -53.5, 5, 5, -.2], [-140.5, -52, 4, 6.5, -.2], [-157, -19, 4.5, 4.5, -.2], [-146.5, -18, 5, 4.5, -.2], [-143, 1, 5, 6, -.2], [-134, 14, 4.5, 6.5, -.1]];

/** Every gate number on the guide map (ground floor), with its place on that map to about 2 m. Side: m = this building, s = Mas'a, n = northern expansion.
 *  35 and 36 are printed twice, once on the north side and once at Marwa. Numbers have changed before; sources of 2025 and 2026 give other numbers for the Umrah and Al-Fath gates. */
export const GATE_NO: [number, number, number, 'm' | 's' | 'n'][] = [[1, -32, 157, 'm'], [2, 11, 167, 'm'], [3, 25, 163, 'm'], [4, 47, 152, 'm'], [5, 69.5, 133, 'm'], [7, 94, 119, 'm'], [13, 160, 70, 's'], [14, 161, 38, 's'], [15, 160, 25, 's'], [16, 162, 4, 's'], [17, 146, -45, 's'], [20, 138, -169, 's'], [21, 132, -213, 's'], [22, 130, -238, 's'], [23, 130, -249, 's'], [25, 131, -307, 's'], [26, 104, -326, 's'], [27, 90, -325, 's'], [28, 79, -324, 's'], [35, 54, -301, 's'], [36, 55, -289, 's'], [38, 63, -281, 's'], [41, 72, -243, 's'],
  [30, 35, -163, 'm'], [31, -26, -176, 'm'], [33, -53, -168, 'm'], [35, -94, -147, 'm'], [36, -119, -132, 'm'], [37, -131, -119, 'm'], [39, -149, -96, 'm'], [40, -156, -35, 'm'], [64, -171, -9, 'm'], [65, -188, -10, 'm'], [66, -213, 5, 'm'], [67, -188, 2, 'm'], [68, -205, 13, 'm'], [69, -221, 22, 'm'], [70, -232, 35, 'm'], [71, -234, 45, 'm'], [72, -238, 61, 'm'], [73, -240, 69, 'm'], [74, -237, 90, 'm'], [78, -229, 107, 'm'], [79, -215, 133, 'm'], [80, -194, 164, 'm'], [84, -176, 174, 'm'], [85, -167, 188, 'm'], [86, -155, 191, 'm'], [87, -143, 194, 'm'], [88, -131, 197, 'm'], [89, -112, 192, 'm'], [90, -95, 182, 'm'], [91, -97, 193, 'm'], [92, -73, 175, 'm'], [93, -78, 170, 'm'], [94, -63, 161, 'm'],
  ...([[175, 690, 82], [176, 650, 118], [177, 618, 138], [178, 588, 158], [179, 555, 180], [100, 468, 214], [101, 395, 279], [102, 363, 301], [103, 330, 321], [104, 295, 345], [105, 246, 362], [106, 241, 425], [107, 222, 458], [108, 200, 488], [109, 203, 544], [110, 151, 571], [111, 132, 602], [112, 115, 633], [113, 62, 670], [114, 108, 742], [115, 135, 752], [116, 163, 765], [117, 201, 750], [118, 238, 768], [119, 255, 803], [120, 285, 813], [121, 310, 826], [122, 336, 836], [123, 362, 848], [124, 396, 832], [125, 433, 846], [126, 454, 882], [127, 482, 893], [128, 532, 858], [129, 555, 831], [130, 565, 815], [131, 572, 803], [132, 583, 784], [133, 595, 767], [134, 605, 752], [135, 615, 737], [136, 628, 710], [137, 660, 689], [138, 674, 678], [139, 688, 667], [140, 701, 656], [141, 772, 607], [142, 791, 596], [143, 807, 590], [144, 824, 582], [145, 852, 565], [146, 890, 563], [147, 907, 560], [148, 925, 557], [149, 944, 553], [150, 963, 551], [151, 979, 550], [152, 996, 549], [153, 1032, 538], [154, 1085, 501], [155, 1086, 474], [156, 1062, 437], [157, 1059, 407], [158, 1086, 372], [159, 1086, 343], [160, 1088, 315], [161, 1088, 285], [162, 1088, 257], [163, 1089, 229], [164, 1090, 199], [165, 1090, 168], [166, 1092, 114], [167, 1046, 31], [168, 996, 66], [169, 958, 70], [170, 917, 75], [171, 878, 112], [172, 820, 88], [173, 785, 93], [174, 749, 98]] as [number, number, number][]).map(([n, x, y]) => [n, Math.round((x - 2) / 2.655 - 380), Math.round((y - 45) / 2.655 - 380), 'n'] as [number, number, number, 'n'])];
/** main entrances that the map marks with a green and orange square */
export const MAIN = [1, 5, 25, 30, 35, 40, 79, 100];
/** walls of the halls as one walks along them: the mapped outline of the building, moved in by about 3 m and without its small notches; rooms between the first columns
 *  and the west front are left closed (ESTIMATED). The notch of 15 m holds the porch of King Fahd Gate */
export const WALLS: P2[] = [[86.5, -147], [95.2, -72], [106, 24.5], [109.2, 52.6], [99, 69], [98, 77.5], [100.5, 88], [84, 115], [75, 127.5], [49, 144.5], [38, 148.5], [37.5, 155.2], [20, 158.5], [-4, 159.5], [-10, 159.5], [-15, 163.5], [-42.5, 158.6], [-54.5, 151.5], [-61.3, 151.5], [-84, 165.8], [-100, 176], [-116.5, 187], [-124.3, 192.5], [-139.9, 189], [-164, 184], [-173.5, 182], [-181, 170],
  fromKf(-243, 8.1), fromKf(-258.5, 8.1), fromKf(-258.5, -7.1), fromKf(-243, -7.1), [-235.2, 84], [-234.5, 68.5], [-229.5, 45], [-227.3, 35.5], [-205.5, 21.3], [-188.3, 10.2], [-167.5, -2.5], [-165.5, -9], [-168, -14], [-160, -57], [-160, -70.5], [-146.3, -90.7], [-134.5, -108.8], [-125.2, -120.2], [-111.4, -129], [-76, -151.8], [-61.8, -161.2], [-48, -165.5], [-26, -169.5], [-2, -173.7], [5.5, -170], [12.5, -166.8], [69.7, -154.8], [75, -153.2], [76, -146.5]];
/** line where the extension meets the halls around the courtyard */
export const SEAM = colU(20);
/** porches behind the main gates: number, place on the wall */
export const PORCH = [1, 5, 30, 35, 40, 79];
/** floor of these halls above the courtyard: the ground floor of the marble arcade */
export const FLOOR_Y = 3.79, CEIL = 8.6;
export const PORCH_W = 7.1; // half width of a porch
export const segDist = (x: number, z: number, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), px = a[0] + dx * t, pz = a[1] + dz * t; return { d: Math.hypot(x - px, z - pz), px, pz, t }; };
export const near = (x: number, z: number, r: P2[]) => { let b = { d: 1e9, px: 0, pz: 0, t: 0, i: 0 }; for (let i = 0; i < r.length; i++) { const q = segDist(x, z, r[i], r[(i + 1) % r.length]); if (q.d < b.d) b = { ...q, i }; } return b; };
/** place on the wall, direction into the hall */
export type Door = { n: number; x: number; z: number; ix: number; iz: number; i: number; s: number };
export const wallAt = (i: number) => { const a = WALLS[i], b = WALLS[(i + 1) % WALLS.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; if (!inPoly((a[0] + b[0]) / 2 + n[0] * .3, (a[1] + b[1]) / 2 + n[1] * .3, WALLS)) { n[0] *= -1; n[1] *= -1; } return { a, b, L, n }; };
/** the numbered gates on the walls of these halls. Neighbours that fall on the same spot are moved apart along the wall */
export const DOORS: Door[] = (() => {
  const off: number[] = [0]; WALLS.forEach((_, i) => off.push(off[i] + wallAt(i).L));
  const D: Door[] = GATE_NO.filter(g => g[3] === 'm').map(([n, x, z]) => { let q = near(x, z, WALLS); if (n === 79) { const p = fromKf(-258.5, V0); q = { d: 0, px: p[0], pz: p[1], t: .5, i: WALLS.findIndex((_, i) => { const w = wallAt(i); return segDist(p[0], p[1], w.a, w.b).d < .4; }) }; } return { n, x: q.px, z: q.pz, ix: 0, iz: 0, i: q.i, s: off[q.i] + q.t * wallAt(q.i).L }; }).sort((a, b) => a.s - b.s);
  const half = (d: Door) => PORCH.includes(d.n) ? PORCH_W + .2 : 2.7; for (let r = 0; r < 60; r++) for (let j = 1; j < D.length; j++) { const a = D[j - 1], b = D[j], g = half(a) + half(b) - (b.s - a.s); if (g > 0) { const pa = PORCH.includes(a.n), pb = PORCH.includes(b.n); if (!pa) a.s -= pb ? g : g / 2; if (!pb) b.s += pa ? g : g / 2; } }
  for (const d of D) { let i = off.findIndex((o, k) => d.s >= o && d.s < off[k + 1]); if (i < 0) i = 0; const w = wallAt(i), h = Math.min(half(d) + .1, w.L / 2), t = Math.max(h, Math.min(w.L - h, d.s - off[i])) / w.L; d.i = i; d.x = w.a[0] + (w.b[0] - w.a[0]) * t; d.z = w.a[1] + (w.b[1] - w.a[1]) * t; d.ix = w.n[0]; d.iz = w.n[1]; } return D;
})();
export const door = (n: number) => DOORS.find(d => d.n === n)!;
/** the numbered gates of the northern expansion in its own frame: every number takes the free gate of the hall that lies nearest to its place on the map. x, z on the wall, ry = turn of the gate */
export const NDOORS: { n: number; x: number; z: number; ry: number }[] = (() => {
  const S: { x: number; z: number; ry: number; n: number }[] = [], D = Math.PI / 180; for (const [r, n, ry] of [[R_IN, 11, 0], [R_OUT, 22, Math.PI]]) { S.push({ x: 0, z: r, ry, n: 0 }); const a0 = Math.asin(5.5 / r) / D; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = a0 + (A_OUT - a0) * i / n, b = a0 + (A_OUT - a0) * (i + 1) / n, p = pol(r, s * a), q = pol(r, s * b); S.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: s * (a + b) / 2 * D + ry, n: 0 }); } }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const p = pol(R_IN + (R_OUT - R_IN) * (i + .5) / 16, s * A_OUT); S.push({ x: p[0], z: p[1], ry: s * A_OUT * D - s * Math.PI / 2, n: 0 }); }
  const C: [number, number, number][] = []; for (const [n, x, z, w] of GATE_NO) if (w === 'n') { const p = toOwn([x, z]); S.forEach((s, i) => C.push([n === 100 ? (i === S.findIndex(q => q.z === R_OUT && !q.x) ? -1 : 1e4) : Math.hypot(p[0] - s.x, p[1] - s.z), n, i])); } C.sort((a, b) => a[0] - b[0]); const done = new Set<number>(); for (const [d, n, i] of C) if (d < 60 && !S[i].n && !done.has(n)) { S[i].n = n; done.add(n); } return S.filter(s => s.n).sort((a, b) => a.n - b.n);
})();
