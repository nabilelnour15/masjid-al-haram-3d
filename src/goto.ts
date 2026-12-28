import * as THREE from 'three';
import { COL, collide, insideCourt, walkable } from './controls';
import { MARBLE_RING, inPoly } from './plan';
import { inset } from './scene/marble';
import type { P2 } from './geo';
/** Tap a spot and walk there, as in a street view: what lies under the finger, a free way to it, and the ring on the floor. */

// ---- floors above the ground: the first floor of the mataf building and its roof. Heights are those of the model
export type Deck = { id: 'first' | 'roof'; y: number; inner: P2[]; outer: P2[]; cols: [number, number, number][] };
export const DECKS: Record<'first' | 'roof', Deck> = { first: { id: 'first', y: 12.6, inner: inset(MARBLE_RING, -1.75), outer: inset(MARBLE_RING, -12.2), cols: [] }, roof: { id: 'roof', y: 23.78, inner: inset(MARBLE_RING, 2.55), outer: inset(MARBLE_RING, -17), cols: [] } };
export const onDeck = (d: Deck, x: number, z: number) => inPoly(x, z, d.outer) && !inPoly(x, z, d.inner) && !d.cols.some(c => (x - c[0]) ** 2 + (z - c[1]) ** 2 < (c[2] + .35) ** 2);

export type Ground = { y: number; free: (x: number, z: number) => boolean; /** how far a tap reaches */ reach: number; step?: number };
const tp = new THREE.Vector3();
/** the ground a walker stands on now: a hall, an upper floor, the courtyard, or the squares outside */
export function groundOf(p: THREE.Vector3, room: ((q: { x: number; z: number }, r?: number) => void) | null, deck: Deck | null): Ground {
  if (room) return { y: 0, reach: 130, free: (x, z) => { const q = { x, z }; room(q, .36); return Math.abs(q.x - x) + Math.abs(q.z - z) < .004; } };
  if (deck) return { y: deck.y, reach: 190, free: (x, z) => onDeck(deck, x, z) };
  if (insideCourt(p.x, p.z)) return { y: 0, reach: 190, free: (x, z) => insideCourt(x, z) && !collide(tp.set(x, 1.6, z), .34) };
  return { y: 0, reach: 340, step: 1.6, free: (x, z) => walkable(x, z) && !insideCourt(x, z) };
}
/** the nearest free spot around a point, at most r metres away */
export function nearFree(g: Ground, x: number, z: number, r = 4): P2 | null { if (g.free(x, z)) return [x, z]; for (let d = .35; d <= r; d += .35) for (let i = 0, n = Math.ceil(d * 10); i < n; i++) { const a = i / n * Math.PI * 2; if (g.free(x + d * Math.cos(a), z + d * Math.sin(a))) return [x + d * Math.cos(a), z + d * Math.sin(a)]; } return null; }
/** follows the line of sight: where it meets the floor, or the free spot in front of the wall, pillar or building that it meets first */
export function pick(o: THREE.Vector3, d: THREE.Vector3, g: Ground, ground: (x: number, z: number) => number = () => g.y): P2 | null {
  const h = Math.hypot(d.x, d.z); if (h < 1e-4) return nearFree(g, o.x, o.z); let last: P2 | null = null, far = 0; for (let t = .3; far < g.reach; t += (.25 + far * .006) / Math.max(h, .25)) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; far = h * t; if (y <= ground(x, z)) return nearFree(g, x, z) ?? last; if (g.free(x, z)) last = [x, z]; else if (last && !COL.fence.on || last && !nearFree(g, x, z, 1.1)) return Math.hypot(last[0] - o.x, last[1] - o.z) > 1 ? last : null; }
  return null;
}
/** shortest way over a grid around everything solid; when the goal cannot be reached, the way to the nearest spot that can */
export function route(g: Ground, a: P2, b: P2): P2[] {
  const sight = (p: P2, q: P2) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / .3); for (let i = 1; i < n; i++) if (!g.free(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)) return false; return true; };
  if (sight(a, b)) return [a, b]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.max(.45, Math.min(g.step ?? .9, L / 45)), pad = 34 + L * .35, X0 = Math.min(a[0], b[0]) - pad, Z0 = Math.min(a[1], b[1]) - pad, W = Math.ceil((Math.abs(a[0] - b[0]) + 2 * pad) / h) + 1, H = Math.ceil((Math.abs(a[1] - b[1]) + 2 * pad) / h) + 1;
  const ix = (p: P2) => Math.round((p[0] - X0) / h) + Math.round((p[1] - Z0) / h) * W, at = (k: number): P2 => [X0 + k % W * h, Z0 + Math.floor(k / W) * h], G = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), ok = new Uint8Array(W * H), done = new Uint8Array(W * H), S = ix(a), T = ix(b), tx = T % W, tz = Math.floor(T / W);
  const free = (k: number) => { if (!ok[k]) ok[k] = k === S || g.free(...at(k)) ? 1 : 2; return ok[k] === 1; }, est = (k: number) => { const x = Math.abs(k % W - tx), z = Math.abs(Math.floor(k / W) - tz); return Math.max(x, z) + .414 * Math.min(x, z); };
  const heap: [number, number][] = [[est(S), S]], push = (f: number, k: number) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  G[S] = 0; let best = S, bd = est(S), n = 0; while (heap.length && n++ < 45000) { const [, k] = pop(); if (done[k]) continue; done[k] = 1; const e = est(k); if (e < bd) { bd = e; best = k; } if (k === T) break; const x = k % W, z = Math.floor(k / W); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const u = x + i, v = z + j; if (u < 0 || v < 0 || u >= W || v >= H) continue; const q = u + v * W; if (done[q] || !free(q)) continue; if (i && j && (!free(x + i + z * W) || !free(x + (z + j) * W))) continue; const c = G[k] + (i && j ? 1.414 : 1); if (c < G[q]) { G[q] = c; from[q] = k; push(c + est(q), q); } } }
  const w: P2[] = []; for (let k = best; k >= 0; k = from[k]) w.push(at(k)); w.reverse(); w[0] = a; if (best === T && g.free(...b)) w[w.length - 1] = b; if (w.length < 2) return [a, a];
  const o: P2[] = [w[0]]; let i = 0; while (i < w.length - 1) { let j = Math.min(w.length - 1, i + 1), s = 1; while (i + s < w.length && sight(w[i], w[Math.min(w.length - 1, i + s)])) { j = i + s; s *= 2; } for (let q = Math.min(w.length - 1, i + s) - 1; q > j; q--) if (sight(w[i], w[q])) { j = q; break; } o.push(w[j]); i = j; } return o;
}
/** walks along a line of points: slow start and end, faster in between the longer it is */
export class Trip {
  len = 0; s = 0; v = 0; private at: number[] = [0]; age = 0; constructor(public w: P2[], v0 = 0) { for (let i = 1; i < w.length; i++) this.at.push(this.len += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1])); this.v = Math.min(v0, 6); this.top = Math.max(1.7, Math.min(15, this.len / (2.2 + this.len / 17))); }
  top: number; get goal() { return this.w[this.w.length - 1]; } get done() { return this.s >= this.len - .02; }
  point(s: number): P2 { s = Math.max(0, Math.min(this.len, s)); let i = 1; while (i < this.at.length - 1 && this.at[i] < s) i++; const a = this.w[i - 1], b = this.w[i], l = this.at[i] - this.at[i - 1] || 1, t = (s - this.at[i - 1]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  step(dt: number): P2 { this.age += dt; const acc = Math.max(3, this.top * 1.1), left = this.len - this.s; this.v = Math.min(this.top, this.v + acc * dt, Math.sqrt(2 * acc * Math.max(left, 0)) + .12); this.s = Math.min(this.len, this.s + this.v * dt); return this.point(this.s); }
}
/** the ring on the floor: under the pointer, and at the goal while the visitor walks there */
export class Ring {
  mesh: THREE.Mesh; private t = 0; private m: THREE.MeshBasicMaterial;
  constructor() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const ring = (r: number, w: number, s: string) => { g.beginPath(); g.arc(128, 128, r, 0, 7); g.lineWidth = w; g.strokeStyle = s; g.stroke(); }; g.fillStyle = 'rgba(255,255,255,.20)'; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill(); ring(98, 26, 'rgba(12,40,30,.62)'); ring(98, 14, '#fff'); g.lineCap = g.lineJoin = 'round'; for (const [w, s] of [[24, 'rgba(12,40,30,.62)'], [13, '#fff']] as [number, string][]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(88, 146); g.lineTo(128, 104); g.lineTo(168, 146); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false, side: THREE.DoubleSide }); const p = new THREE.PlaneGeometry(1.5, 1.5); p.rotateX(-Math.PI / 2); this.mesh = new THREE.Mesh(p, this.m); this.mesh.name = 'goring'; this.mesh.visible = false; this.mesh.renderOrder = 5; }
  /** places the ring; its arrow points away from the visitor and it grows a little with the distance, so that it stays visible */
  show(parent: THREE.Object3D, x: number, y: number, z: number, cam: THREE.Vector3, going: boolean, dt: number, exposure: number) { if (this.mesh.parent !== parent) parent.add(this.mesh); this.t += dt; const d = Math.hypot(x - cam.x, z - cam.z), k = (1 + Math.min(2.6, d / 26)) * (going ? 1 + .10 * Math.sin(this.t * 5) : 1); this.mesh.position.set(x, y + .03 + d * .0012, z); this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z); this.mesh.scale.setScalar(k); this.m.opacity = going ? .95 : .8; this.m.color.setScalar(.85 / Math.max(.05, exposure)); this.mesh.visible = true; }
  hide() { this.mesh.visible = false; }
}
