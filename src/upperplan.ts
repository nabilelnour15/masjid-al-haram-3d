import type { P2 } from './geo'; import { WALLS, DOMES, V0, DV, colU, fromKf, ESCS, segDist } from './innerplan';
/** First floor of the mosque around the courtyard, with the extension of King Fahd and the Mas'a.
 *  Measured, not copied: corners of the way of tawaf, its links, bridges and escalators were read from the first-floor layer ("FF") of the public guide map
 *  (hajjmaps.seerab.com, map (c) its author; link given by the owner of this model), on the same axes as innerplan.ts: x east, z south, origin = centre of the Kaaba.
 *  CONFIRMED on the map: columns and large piers stand above those of the ground floor; one way 10 m wide runs all round behind the second row of piers, with links
 *  to the Mas'a at two places; a ring around Safa and a hall at Marwah belong to it; four bridges lead to the northern expansion; the place for electric carts.
 *  At Marwah the map lies up to 8 m beside OpenStreetMap, so the Mas'a keeps the axis of this model (sai) and only its arrangement follows the map.
 *  ESTIMATED: heights inside, everything between the piers, the wall between halls and Mas'a, what stands inside the two rings. */
/** height of this floor above the courtyard, and of its ceiling above the floor: those of the arcade (marble.ts), solved from photographs */
export const LV = 12.6, UH = 7.6;
const F: P2 = [-.1156, -.9933];
/** axes of the Mas'a: a across, b along, 0 at Safa and about -394 at Marwah */
export const sai = (a: number, b: number): P2 => [-F[1] * (a + 127.3) - F[0] * (b + 91.3), F[0] * (a + 127.3) - F[1] * (b + 91.3)], toSai = ([x, z]: P2): P2 => [-F[1] * x + F[0] * z - 127.3, -F[0] * x - F[1] * z - 91.3];
export const SAFA: P2 = [128, 77], MARWA: P2 = sai(0, -381), R_SAFA = 25, HALF = 20, B0 = -14, B1 = -358, B2 = -404, WM = 36, PITCH = 11.6;
/** middle of the way of tawaf, as one walks: with the Kaaba on the left */
export const LOOP: P2[] = [[103, 27], [97.5, -62], [95, -79], [70, -120.5], [4, -133], [-24, -128], [-84, -90], [-104, -78], [-122.5, -52], [-134.5, 0], [-130.5, 25], [-82, 103], [-59, 119.5], [2, 133], [31, 127], [84, 92]], LOOPW = 4.9;
/** links and other ways: from, to, half width */
export const LINKS: [P2, P2, number][] = [[[99, -66.5], sai(0, -153), 3], [[97, 62], [112, 68], 7], [[-132, 27], [-148, 35], 2.6], [[31, 128], [38, 142], 3], [[84, 95], [90, 112], 5], [sai(-20, -268), sai(0, -268), 1.8], [sai(0, -74), sai(20, -74), 1.8], [sai(0, -36), sai(0, -352), 3.4], [sai(-26, -381), sai(26, -381), 14]];
/** bridges to the northern expansion: where they meet the outer wall */
export const BRIDGES: P2[] = [[-160, -66], [-133, -118], [-51, -165], [13, -167.5]];
const arc: P2[] = []; { const c = sai(HALF, B0 - 2), a0 = Math.atan2(c[1] - SAFA[1], c[0] - SAFA[0]); for (let i = 0; i <= 12; i++) { const a = a0 + (2.62 - a0) * i / 12; arc.push([SAFA[0] + R_SAFA * Math.cos(a), SAFA[1] + R_SAFA * Math.sin(a)]); } }
/** outline as one walks along it: the halls of the ground floor, open towards the Mas'a */
export const OUT: P2[] = [WALLS[0], sai(-HALF, -226), sai(-HALF, B1), sai(-WM, B1), sai(-WM, B2), sai(WM, B2), sai(WM, B1), sai(HALF, B1), sai(HALF, B0 - 2), ...arc, WALLS[7], ...WALLS.slice(8)];
/** the domed hall of the ground floor is open upwards here */
const u0 = colU(12), u1 = colU(15), vh = DOMES[2] - V0 + 2.5 * DV; export const VOID: P2[] = [fromKf(u0, V0 - vh), fromKf(u1, V0 - vh), fromKf(u1, V0 + vh), fromKf(u0, V0 + vh)];
export const inMasa = (x: number, z: number) => { const [a, b] = toSai([x, z]); return b < B0 && b > B1 && Math.abs(a) < HALF || b <= B1 && b > B2 && Math.abs(a) < WM || Math.hypot(x - SAFA[0], z - SAFA[1]) < R_SAFA; };
/** distance to the nearest way; below 0 on it */
export const wayD = (x: number, z: number) => { let d = Math.abs(Math.hypot(x - SAFA[0], z - SAFA[1]) - 20.5) - 4; for (let i = 0; i < LOOP.length; i++) d = Math.min(d, segDist(x, z, LOOP[i], LOOP[(i + 1) % LOOP.length]).d - LOOPW); for (const [a, b, w] of LINKS) d = Math.min(d, segDist(x, z, a, b).d - w); return d; };
/** free spots in front of the escalators that do not stand on the way */
export const STAIRS: P2[] = ESCS.filter(e => { for (let i = 0; i <= 10; i++) for (let j = 0; j <= 14; j++) { const a = -3.7 + .74 * i, b = -6.6 + 13.2 * j / 14; if (wayD(e[0] + a * Math.cos(e[2]) + b * Math.sin(e[2]), e[1] - a * Math.sin(e[2]) + b * Math.cos(e[2])) < .3) return false; } return true; }).map(e => [e[0] + 7.8 * Math.sin(e[2]), e[1] + 7.8 * Math.cos(e[2])]);
/** green lights of the sa'i, along the axis: the green field of the map, 54 m */
export const GREEN: P2 = [-140, -86];
