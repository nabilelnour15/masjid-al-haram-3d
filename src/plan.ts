import { KAABA } from './config';
import type { P2 } from './geo';
/** Kaaba corners in plan (x east, z south), centred on the origin. E = Black Stone, N = Iraqi, W = Shami, S = Yemeni */
export function kaabaCorners() {
  const { sideNE: a, sideNW: b, sideSW: c, sideSE: d, doorWallDir: u0 } = KAABA;
  const l = Math.hypot(u0.x, u0.z), u = [u0.x / l, u0.z / l], v = [u[1], -u[0]]; if (v[0] > 0) { v[0] *= -1; v[1] *= -1; }
  const E = [0, 0], N = [u[0] * a, u[1] * a], th = 90.6 * Math.PI / 180;
  const W = [N[0] + b * (v[0] * Math.sin(th) - u[0] * Math.cos(th)), N[1] + b * (v[1] * Math.sin(th) - u[1] * Math.cos(th))];
  const D = Math.hypot(W[0], W[1]), x = (c * c - d * d + D * D) / (2 * D), h = Math.sqrt(Math.max(c * c - x * x, 0));
  const e = [-W[0] / D, -W[1] / D], p = [-e[1], e[0]];
  const s1 = [W[0] + e[0] * x + p[0] * h, W[1] + e[1] * x + p[1] * h], s2 = [W[0] + e[0] * x - p[0] * h, W[1] + e[1] * x - p[1] * h];
  const S = Math.hypot(s1[0] - N[0], s1[1] - N[1]) > Math.hypot(s2[0] - N[0], s2[1] - N[1]) ? s1 : s2;
  const P = [E, N, W, S], m = [0, 1].map(i => P.reduce((t, q) => t + q[i], 0) / 4);
  const [e2, n2, w2, s3] = P.map(q => [q[0] - m[0], q[1] - m[1]] as P2);
  return { E: e2, N: n2, W: w2, S: s3 };
}
/** courtyard edge = face of the marble arcade (OSM relation 12795517, inner ring), counter-clockwise from the west point */
export const MARBLE_RING: P2[] = [[-98.7, 1.9], [-81.2, -54.9], [-3.1, -99.0], [41.7, -89.8], [57.7, -64.8], [68.4, 25.4], [56.2, 69.5], [3.0, 97.8], [-41.6, 88.2]];
export const MARBLE_BAYS = [4, 6, 3, 2, 6, 3, 4, 3, 7]; // side length / ~15 m, checked against photos
/** bays with three straight openings on the first floor, above the wide stairs (live pictures of 27 Dec 2026; the steps are mapped in OpenStreetMap) */
export const OPEN_BAYS = [1, 6, 11, 29, 34];
/** sandstone riwaq inner face (OSM way 925367096); open towards the Mas'a (east) */
export const RIWAQ_LINE: P2[] = [[37.7, -70.4], [-7.6, -80.2], [-70.3, -38.5], [-78.6, 5.4], [-37.9, 68.7], [6.4, 77.8], [44.5, 52.2]];
export const RIWAQ_GROUPS = [3, 5, 3, 5, 3, 3];
export type Minaret = { x: number; z: number; kind: 'saudi89' | 'saudi137' | 'abdullah137'; name: string };
export const MINARETS: Minaret[] = [
  { x: -207, z: 154, kind: 'saudi89', name: 'King Fahd Gate N' }, { x: -225, z: 125, kind: 'saudi89', name: 'King Fahd Gate S' },
  { x: 111, z: 101, kind: 'saudi89', name: 'Safa' },
  { x: -15, z: 160, kind: 'saudi137', name: 'King Abdulaziz Gate E' }, { x: -51, z: 153, kind: 'saudi137', name: 'King Abdulaziz Gate W' },
  { x: -155, z: -50, kind: 'saudi137', name: 'Umrah Gate N' }, { x: -163, z: -15, kind: 'saudi137', name: 'Umrah Gate S' },
  { x: 15, z: -162, kind: 'saudi137', name: 'Fath Gate W' }, { x: 49, z: -155, kind: 'saudi137', name: 'Fath Gate E' },
  { x: -354, z: -119, kind: 'abdullah137', name: 'King Abdullah expansion SW' }, { x: 28, z: -372, kind: 'abdullah137', name: 'King Abdullah expansion NE' },
  { x: -183, z: -322, kind: 'abdullah137', name: 'King Abdullah Gate N' }, { x: -226, z: -294, kind: 'abdullah137', name: 'King Abdullah Gate S' },
];
export const inPoly = (x: number, z: number, r: P2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
