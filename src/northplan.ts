import type { P2 } from './geo';
/** Plan of the ground floor of the northern (King Abdullah, third Saudi) expansion.
 *  Measured, not copied: corner points were read from the public guide map of the ground floor and set on OpenStreetMap by eight escalators
 *  that both show (mean difference 0.7 m, largest 1.2 m). Seen from the Kaaba the building is a fan: every row of columns is a circle around
 *  the Kaaba, every wall a ray. Left and right halves agree to about half a degree, so the mean of both is used.
 *  Own axes of the building: origin = centre of the Kaaba, -z towards the Kaaba, x to the right, angles in degrees from the middle line.
 *  CONFIRMED by two sources: nave 24 m wide (published 24 m; piers measured at 12.2 m from the middle), bays of about 400 m2 with four columns
 *  (published 400 m2; measured 19.2 x 21 m). Heights are published (12.6, 18.9 and 26 m) but no source says which space has which height. */
export const AXIS: P2 = [.5555, .8316]; // direction of the middle line from the King Abdullah Gate to the Kaaba, x east, z south
/** rows of columns: distance from the Kaaba in metres. Between them closed bays (22 m) and open ones (17 to 18 m) take turns, a closed one first */
export const LINES = [209.6, 232.2, 250.6, 272.9, 290.0, 312.3, 329.3, 352.0];
export const R_IN = 195.5, R_OUT = 370, A_OUT = 38.6;
/** three prayer halls on each side: from which to which angle, and the middle of the nave between its two rows of columns */
export const HALLS = [{ a: 3.85, b: 12.6, c: 9.2 }, { a: 17.65, b: 24.2, c: 20.9 }, { a: 26.0, b: 32.5, c: 29.25 }];
export const NAVE_U = 9.6; // half the distance between the two rows of columns in a hall
/** ways between the halls: middle, and whether escalators and lifts stand in it */
export const WAYS = [{ a: 12.6, b: 17.65, c: 15.12, core: true }, { a: 24.2, b: 26.0, c: 25.1, core: false }, { a: 32.5, b: 38.6, c: 35.3, core: true }];
export const PIER_X = 12.2, PIERS = [209.6, 232.4, 250.5, 271.8, 330.5, 352.0];
export const DOME = { r: 301.6, half: 14.2 }; // four piers at 287.3 and 315.8 m, 14.1 m from the middle
export const ESC = [241, 320.7], LIFTS = [221.3, 301.2, 340.7]; // OpenStreetMap ways 949149629 to 949149641; guide map
export const H_WAY = 18.9, H_HALL = 12.6, H_NAVE = 26, H_TOP = H_HALL + 18.9; // which space has which height is ESTIMATED
const D = Math.PI / 180;
export const pol = (r: number, deg: number): P2 => [r * Math.sin(deg * D), r * Math.cos(deg * D)];
/** a point of the building's own axes on the site plan (x east, z south) and back */
export const toSite = ([x, z]: P2): P2 => [-AXIS[1] * x - AXIS[0] * z, AXIS[0] * x - AXIS[1] * z];
export const toOwn = ([x, z]: P2): P2 => [-AXIS[1] * x + AXIS[0] * z, -AXIS[0] * x - AXIS[1] * z];
