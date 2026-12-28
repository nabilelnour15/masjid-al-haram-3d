/** The path of the sa'i in the axes of the gallery (x across, + east; z along; Safa's foot at z = 0, Marwa's at z = -LEN). People keep to the right-hand hall: east towards Marwa, west towards Safa. */
export const LEN = 394.5, GREEN: [number, number] = [-72, -130];
const ZS = -9, ZM = -(LEN - 8.5), STR = ZS - ZM;
/** trolleys with Zamzam containers, close to the outer walls */
export const CARTS: [number, number][] = [[18.45, -49], [18.45, -79], [18.45, -82], [-18.45, -91], [18.45, -103], [18.45, -121], [-18.45, -127], [18.45, -157], [-18.45, -190], [18.45, -223], [-18.45, -259], [18.45, -301], [-18.45, -340]];
export type SaiP = { x: number; z: number; hx: number; hz: number };
/** length of the half turn for lane a and depth b */
const turn = (a: number, b: number) => Math.PI * Math.sqrt((a * a + b * b) / 2);
export const saiLoop = (a: number, b: number) => 2 * STR + 2 * turn(a, b);
/** point at distance s from the middle of the turn at Safa; half a loop is one trip */
export function saiPoint(s: number, a: number, b: number, o: SaiP) {
  const T = turn(a, b), L = 2 * STR + 2 * T; s = ((s % L) + L) % L; let t = s - T / 2;
  if (t < 0 || t >= 2 * STR + T) { const w = (t < 0 ? t + T : t - 2 * STR - T) / T * Math.PI; // Safa: from the west hall over the foot of the hill into the east hall
    o.x = -a * Math.cos(w); o.z = ZS + b * Math.sin(w); o.hx = a * Math.sin(w); o.hz = b * Math.cos(w); }
  else if (t < STR) { o.x = a; o.z = ZS - t; o.hx = 0; o.hz = -1; }
  else if (t < STR + T) { const w = (t - STR) / T * Math.PI; o.x = a * Math.cos(w); o.z = ZM - b * Math.sin(w); o.hx = -a * Math.sin(w); o.hz = -b * Math.cos(w); }
  else { o.x = -a; o.z = ZM + (t - STR - T); o.hx = 0; o.hz = 1; }
  const l = Math.hypot(o.hx, o.hz) || 1; o.hx /= l; o.hz /= l; return o;
}
/** the direction of the Kaaba from Safa and from Marwa, in these axes */
export const QSAFA: [number, number] = [-127.3, -91.3], QMARWA: [number, number] = [-127.3, 289];
/** keeps a walker inside the gallery and out of its piers, columns and rocks */
export function hallClamp(p: { x: number; z: number }, r = .35) {
  p.x = Math.max(-19 + r, Math.min(19 - r, p.x)); p.z = Math.max(-LEN - .5 + r, Math.min(25, p.z));
  if (p.z < -13 && p.z > -386) { const k = Math.round((p.z + 16) / 6) * 6 - 16, dz = p.z - k, w = 1.08 + r, h = 1.18 + r; if (Math.abs(p.x) < w && Math.abs(dz) < h) { if (w - Math.abs(p.x) < h - Math.abs(dz)) p.x = Math.sign(p.x || 1) * w; else p.z = k + Math.sign(dz || 1) * h; } }
  for (const [x, z] of CARTS) { const w = .52 + r, h = .84 + r, dx = p.x - x, dz = p.z - z; if (Math.abs(dx) < w && Math.abs(dz) < h) { if (w - Math.abs(dx) < h - Math.abs(dz)) p.x = x - Math.sign(x) * w; else p.z = z + Math.sign(dz || 1) * h; } }
  for (const a of [-2.42, -.72, .30, 2.84]) { const x = Math.cos(a) * 13.1, z = 10.5 + Math.sin(a) * 13.1, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = 1.35 + r; if (d < m) { p.x = x + dx / (d || 1) * m; p.z = z + dz / (d || 1) * m; } }
  if (p.x > -12.4 - r && p.x < 12 + r && p.z > -.6) { if (p.x < -11.6) p.x = -12.4 - r; else if (p.x > 11.4) p.x = 12 + r; else p.z = -.6; }
}
