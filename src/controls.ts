import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HIJR, MAQAM } from './config';
import { WALLS } from './scene/kaaba';
import { HIJR_C } from './scene/hijr';
import { inPoly } from './plan';
import { tawafPoint, START_ANGLE, PASSING } from './scene/people';
import { headAt, CLIP } from './scene/figure';
import type { Crowd } from './scene/people';
import type { P2 } from './geo';
import type { Step } from './scene/people';
import type { Deck, Trip } from './goto';
import { saiPoint, saiLoop, hallClamp, GREEN, LEN } from './sai';
type Solid = { o: P2[]; x0: number; x1: number; z0: number; z1: number };
export const COL = { circles: [] as [number, number, number][], /** barriers round the tawaf: only there while the people are shown */ fence: { on: false, c: [] as [number, number, number][] }, bounds: [] as P2[], solids: [] as Solid[], /** feet of the wide stairs, pillars of the upper floor */ stairs: [] as P2[], pillars: [] as [number, number, number][], ground: (_x: number, _z: number) => 0, reach: 430 };
export const addSolid = (o: P2[]) => { const x = o.map(p => p[0]), z = o.map(p => p[1]); COL.solids.push({ o, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) }); };
/** resting turn of the head during the tawaf: a little to the left, so the Kaaba is in view */
const REST = .55;
const EYE = 1.62, TAU = Math.PI * 2, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** pushes a point out of everything solid at eye height; returns true if it was moved */
export function collide(p: THREE.Vector3, r: number) {
  let hit = false; const push = (nx: number, nz: number, d: number) => { p.x += nx * d; p.z += nz * d; hit = true; };
  { let best = -1e9, bw = WALLS[0]; for (const w of WALLS) { const d = (p.x - w.A[0]) * w.n[0] + (p.z - w.A[1]) * w.n[1]; if (d > best) { best = d; bw = w; } } const m = r + .95; if (best < m) push(bw.n[0], bw.n[1], m - best); }
  { const n = WALLS[2].n, dx = p.x - HIJR_C[0], dz = p.z - HIJR_C[2], o = dx * n[0] + dz * n[1], l = Math.hypot(dx, dz) || 1, R = HIJR.outer + r, q = HIJR.outer - HIJR.thick - r; if (o > -r && l < R && l > q) { const mid = HIJR.outer - HIJR.thick / 2; if (l > mid) push(dx / l, dz / l, R - l); else push(-dx / l, -dz / l, l - q); } }
  { const dx = p.x - MAQAM.x, dz = p.z - MAQAM.z, l = Math.hypot(dx, dz) || 1, R = 1.2 + r; if (l < R) push(dx / l, dz / l, R - l); }
  for (const list of COL.fence.on ? [COL.circles, COL.fence.c] : [COL.circles]) for (const [x, z, R] of list) { const dx = p.x - x, dz = p.z - z, m = R + r; if (Math.abs(dx) < m && Math.abs(dz) < m) { const l = Math.hypot(dx, dz) || 1; if (l < m) push(dx / l, dz / l, m - l); } }
  return hit;
}
const blockedAt = (x: number, z: number) => { for (const s of COL.solids) if (x > s.x0 - .4 && x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4) { if (inPoly(x, z, s.o)) return true; for (const [a, b] of [[.4, 0], [-.4, 0], [0, .4], [0, -.4]]) if (inPoly(x + a, z + b, s.o)) return true; } return false; };
/** squares of 2 m that lie wholly in the open or wholly inside a building are remembered, only squares cut by a wall are tested exactly */
const cells = new Map<number, number>(); let cellsOf = 0;
const blocked = (x: number, z: number) => { if (cellsOf !== COL.solids.length) { cells.clear(); cellsOf = COL.solids.length; } const i = Math.floor(x / 2), j = Math.floor(z / 2), k = (i + 5000) * 10000 + j + 5000; let v = cells.get(k); if (v === undefined) { const cx = i * 2 + 1, cz = j * 2 + 1; let cut = false; for (const s of COL.solids) { if (cx < s.x0 - 2 || cx > s.x1 + 2 || cz < s.z0 - 2 || cz > s.z1 + 2) continue; const o = s.o; for (let n = 0, m = o.length - 1; n < o.length && !cut; m = n++) { const ax = o[m][0], az = o[m][1], dx = o[n][0] - ax, dz = o[n][1] - az, t = clamp(((cx - ax) * dx + (cz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); cut = (ax + dx * t - cx) ** 2 + (az + dz * t - cz) ** 2 < 3.5; } if (cut) break; } v = cut ? 2 : +blockedAt(cx, cz); cells.set(k, v); } return v === 2 ? blockedAt(x, z) : !!v; };
export const insideCourt = (x: number, z: number) => !!COL.bounds.length && inPoly(x, z, COL.bounds);
/** a place where a walker can stand: in the courtyard or on the open ground around the mosque */
export const walkable = (x: number, z: number) => insideCourt(x, z) || Math.hypot(x, z) < COL.reach && !blocked(x, z);
export type Mode = 'orbit' | 'walk' | 'fly' | 'tawaf' | 'pray' | 'sai';
export class Controls {
  orbit: OrbitControls; mode: Mode = 'orbit'; keys = new Set<string>(); yaw = 0; pitch = 0; private vel = new THREE.Vector3(); crowd: Crowd | null = null; smooth = 9;
  /** the visitor on the path of the tawaf */
  taw = { ang: START_ANGLE, lane: 5, v: 0, auto: false, behind: false, turned: 0, look: new THREE.Vector2(), step: 0, done: false }; seat: { x: number; z: number; a: number; /** floor, and centre of the circles, where they are not those of the courtyard */ y?: number; c?: [number, number]; deck?: Deck | null } | null = null; private dist = 4.4;
  /** the round pad on the screen: x to the right, y forward, both -1 to 1 */
  stick = { x: 0, y: 0 }; /** the buttons for up and down while flying, -1 to 1 */ lift = 0; /** the view follows the phone: nothing else may turn it */ steady = false; /** two fingers have changed the lens while walking */ pinched = false; onPinch: (k: number) => void = () => { };
  get walk() { return this.mode !== 'orbit'; }
  /** true while the visitor is in the gallery between Safa and Marwa, which has its own axes */
  hall = false;
  /** the walls of the hall one is in; without one it is the gallery */
  room: ((p: { x: number; z: number }, r?: number) => void) | null = null; get clampNow() { return this.room ?? hallClamp; }
  /** an upper floor or the roof, and the way to a spot that was tapped */
  deck: Deck | null = null; going: Trip | null = null; private dragged = -9; private clock = 0; onTap: (x: number, y: number, twice: boolean) => void = () => { };
  /** a prayer of one's own (the two rakʿahs after the tawaf) behind the Maqam, while the tawaf goes on */
  solo: { steps: Step[]; len: number; t: number } | null = null;
  get soloNow() { const s = this.solo; return s ? s.t < 0 ? null : s.steps.find(q => s.t < q.t + q.d) ?? s.steps[s.steps.length - 1] : null; }
  /** the visitor on the path between the two hills: s = metres walked since the start at Safa, lane = metres from the middle piers */
  sai = { s: 0, lane: 8, b: 8.2, z: 0 };
  get trip() { const h = saiLoop(this.sai.lane, this.sai.b) / 2, n = Math.min(7, Math.floor(this.sai.s / h + 1e-6) + 1), part = Math.min(1, this.sai.s / h - (n - 1)); return { n, part, left: Math.round((1 - part) * LEN), toMarwa: n % 2 === 1, green: this.sai.z < GREEN[0] && this.sai.z > GREEN[1], half: h }; }
  constructor(public cam: THREE.PerspectiveCamera, private el: HTMLElement, public onUser: () => void, public onZoom: (d: number) => void) {
    const o = this.orbit = new OrbitControls(cam, el); o.enableDamping = true; o.dampingFactor = .06; o.minDistance = 1.2; o.maxDistance = 1500; o.maxPolarAngle = Math.PI * .94; o.rotateSpeed = .5; o.zoomToCursor = false; o.addEventListener('start', () => { this.settle(); onUser(); });
    let drag = false, px = 0, py = 0, pid = 0; const down = new Map<number, [number, number]>(); let gap = 0;
    // two fingers: closer or farther while walking, forward or back while flying. The finger that stays goes on turning the view
    const span = () => { const [a, b] = [...down.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); }; el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size === 2) gap = span(); }); const up = (e: PointerEvent) => { if (!down.delete(e.pointerId) || down.size !== 1 || this.mode === 'orbit') return; const [[id, p]] = [...down]; drag = true; pid = id; px = p[0]; py = p[1]; }; addEventListener('blur', () => down.clear());
    el.addEventListener('pointermove', e => { if (!down.has(e.pointerId)) return; down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size !== 2 || this.mode === 'orbit') return; const g = span(), k = g / gap; gap = g; if (this.mode === 'fly') { onUser(); const h = Math.max(0, cam.position.y); cam.position.addScaledVector(cam.getWorldDirection(tv), Math.log(k) * (22 + h * .9)); } else { this.pinched = true; this.onPinch(k); } });
    { let x0 = 0, y0 = 0, t0 = 0, id = -1, lx = 0, ly = 0, lt = -1e9, n = 0; el.addEventListener('pointerdown', e => { n++; if (n > 1) { id = -1; return; } id = e.button ? -1 : e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; }); el.addEventListener('pointercancel', () => { n = Math.max(0, n - 1); id = -1; }); el.addEventListener('pointerup', e => { n = Math.max(0, n - 1); if (e.pointerId !== id || Math.hypot(e.clientX - x0, e.clientY - y0) > (e.pointerType === 'touch' ? 12 : 6) || e.timeStamp - t0 > 450) return; const twice = e.timeStamp - lt < 380 && Math.hypot(e.clientX - lx, e.clientY - ly) < 28; lt = twice ? -1e9 : e.timeStamp; lx = e.clientX; ly = e.clientY; this.onTap(e.clientX, e.clientY, twice); }); }
    el.addEventListener('pointerdown', e => { if (this.mode !== 'orbit') { if (drag) return; drag = true; pid = e.pointerId; px = e.clientX; py = e.clientY; el.setPointerCapture(e.pointerId); if (this.mode === 'walk' || this.mode === 'fly') onUser(); } }); const end = (e: PointerEvent) => { if (e.pointerId === pid) drag = false; up(e); }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('pointermove', e => { if (this.mode === 'orbit' || !drag || e.pointerId !== pid || down.size > 1) return; const mx = e.clientX - px, my = e.clientY - py; px = e.clientX; py = e.clientY; const k = cam.fov / 60 * (e.pointerType === 'touch' ? .0046 : .0026); if (this.mode === 'walk' || this.mode === 'fly') { this.yaw += mx * k; this.pitch = clamp(this.pitch + my * k, -1.4, 1.4); if (Math.abs(mx) + Math.abs(my) > 1) this.dragged = this.clock; } else { this.taw.look.x = this.taw.behind && (this.mode === 'tawaf' || this.mode === 'sai') ? this.taw.look.x - mx * .005 : clamp(this.taw.look.x + mx * k, -Math.PI, Math.PI); this.taw.look.y = clamp(this.taw.look.y + my * k, -1.2, 1.2); } });
    // the wheel: walks along the tawaf, or turns the zoom ring of the lens while walking freely
    el.addEventListener('wheel', e => { if (this.mode === 'orbit') return; e.preventDefault(); const d = clamp(e.deltaY, -120, 120) / 120; if (this.mode === 'tawaf' || this.mode === 'sai') { if (e.ctrlKey) this.onZoom(d); else { this.taw.v = clamp(this.taw.v - d * .55, -1.4, 3.2); this.taw.done = false; } } else this.onZoom(d); }, { passive: false });
    addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !(e.target as HTMLElement).matches?.('input,select,[role=slider]')) this.keys.add(e.code); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  /** turns the view by small angles in radians, whatever one is doing: used while the view follows the phone */
  turn(dy: number, dp: number) {
    if (this.mode === 'walk' || this.mode === 'fly') { this.yaw += dy; this.pitch = clamp(this.pitch + dp, -1.4, 1.4); } else if (this.mode !== 'orbit') { const l = this.taw.look; l.x = this.taw.behind && this.mode !== 'pray' ? l.x + dy : clamp(l.x + dy, -Math.PI, Math.PI); l.y = clamp(l.y + dp, -1.2, 1.2); }
    else { const c = this.cam, t = this.orbit.target, d = Math.max(1.3, c.position.distanceTo(t)), v = c.getWorldDirection(tv), y = Math.atan2(-v.x, -v.z) + dy, p = clamp(Math.asin(clamp(v.y, -1, 1)) + dp, -1.35, 1.3); t.set(c.position.x - Math.sin(y) * Math.cos(p) * d, c.position.y + Math.sin(p) * d, c.position.z - Math.cos(y) * Math.cos(p) * d); }
  }
  /** drop roll and re-aim the orbit pivot at what the camera looks at */
  settle() { if (this.mode !== 'orbit') return; const d = clamp(this.cam.position.distanceTo(this.orbit.target), 4, 160), v = this.cam.getWorldDirection(new THREE.Vector3()); this.orbit.target.copy(this.cam.position).addScaledVector(v, d); }
  setMode(m: Mode) {
    const was = this.mode, c = this.cam; this.mode = m; this.orbit.enabled = m === 'orbit'; this.going = null; if (m !== 'walk') this.deck = null; else if (was === 'pray' && this.seat?.deck) this.deck = this.seat.deck; if (this.crowd) this.crowd.self.on = false; if (m === 'orbit') { if (was !== 'orbit') this.settle(); return; } if (c.view) c.clearViewOffset();
    const v = c.getWorldDirection(new THREE.Vector3()); this.yaw = Math.atan2(-v.x, -v.z); this.pitch = Math.asin(clamp(v.y, -.9, .9)); this.vel.set(0, 0, 0);
    if (m === 'walk' && this.hall) { if (Math.abs(this.pitch) > .6) this.pitch = 0; this.clampNow(c.position); c.position.y = EYE; c.fov = 58; } else if (m === 'walk' && this.deck) { if (Math.abs(this.pitch) > .6) this.pitch = 0; c.position.y = this.deck.y + EYE; c.fov = 58; } else if (m === 'walk') { if (!walkable(c.position.x, c.position.z)) { c.position.set(22, EYE, -26); this.yaw = Math.atan2(22, -26); this.pitch = .1; } if (Math.abs(this.pitch) > .6) this.pitch = .06; collide(c.position, .3); c.position.y = COL.ground(c.position.x, c.position.z) + EYE; if (was === 'orbit') c.fov = 58; }
    if (m === 'sai') { const t = this.taw; t.v = 0; t.done = false; t.look.set(this.sai.s < 1 ? 1.25 : 0, 0); c.fov = 62; }
    if (m === 'tawaf') { const t = this.taw; t.ang = START_ANGLE; t.turned = 0; t.v = 0; t.done = false; t.look.set(REST, 0); c.fov = 62; } if (m === 'pray') { this.taw.look.set(0, 0); c.fov = 62; } c.near = .12; c.updateProjectionMatrix();
  }
  update(dt: number) {
    const c = this.cam, k = this.keys, T = this.taw, f = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown')) + this.stick.y, s = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft')) + this.stick.x;
    if (this.mode === 'orbit') { this.orbit.update(); this.keepOut(); return; }
    if (this.mode === 'walk' || this.mode === 'fly') {
      const fly = this.mode === 'fly', fast = k.has('ShiftLeft') || k.has('ShiftRight'), push = Math.min(1, Math.hypot(this.stick.x, this.stick.y)), /* the higher one flies, the faster; the farther the round pad is pushed, the faster one walks */ sp = fly ? clamp(10 + Math.max(0, c.position.y - 2) * .32, 10, 110) * (fast ? 3 : 1) : fast ? 5.5 : 1.6 + Math.max(0, push - .55) / .45 * 3.2, u = fly ? clamp(+k.has('KeyE') - +k.has('KeyQ') + this.lift, -1, 1) : 0, l = Math.max(1, Math.hypot(f, s, u)); this.clock += dt; if (f || s || u) { this.onUser(); this.going = null; } const cp = fly ? Math.cos(this.pitch) : 1, want = tv.set((-Math.sin(this.yaw) * f * cp + Math.cos(this.yaw) * s) / l * sp, fly ? (Math.sin(this.pitch) * f + u) / l * sp : 0, (-Math.cos(this.yaw) * f * cp - Math.sin(this.yaw) * s) / l * sp);
      if (this.pinched && !fly && (this.going || f || s)) { c.fov += (58 - c.fov) * (1 - Math.exp(-dt * 3)); if (Math.abs(c.fov - 58) < .3) { c.fov = 58; this.pinched = false; } c.updateProjectionMatrix(); }
      this.vel.lerp(want, 1 - Math.exp(-dt * (fly ? 3.4 : this.smooth))); const old = tp.copy(c.position), W = this.going; if (W && !fly) { // on the way to a spot that was tapped
        const q = W.step(dt), a = W.point(W.s + 5), dx = a[0] - q[0], dz = a[1] - q[1]; this.vel.set(0, 0, 0); c.position.x = q[0]; c.position.z = q[1]; if (!this.steady && Math.hypot(dx, dz) > .6 && this.clock - this.dragged > 2.5) { const df = wrap(Math.atan2(-dx, -dz) - this.yaw), over = Math.max(0, Math.abs(df) - .5); this.yaw += Math.sign(df) * Math.min(over, over * 2.2 * dt + .1 * dt); } T.step += Math.min(W.v, 2.2) * dt; const g = (this.hall ? 0 : this.deck ? this.deck.y : COL.ground(c.position.x, c.position.z)) + EYE; c.position.y += (g + Math.sin(T.step * 9.2) * .012 * Math.min(1, W.v) - c.position.y) * Math.min(1, dt * 12); if (W.done) this.going = null; c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); return; }
      c.position.addScaledVector(this.vel, dt); if (fly) { this.keepOut(); const g = COL.ground(c.position.x, c.position.z) + .6; if (c.position.y < g) c.position.y = g; if (c.position.y > 900) c.position.y = 900; }
      else if (this.hall) { this.clampNow(c.position); this.clampNow(c.position); const v = Math.hypot(this.vel.x, this.vel.z); T.step += Math.min(v, 2.2) * dt; c.position.y += (EYE + Math.sin(T.step * 9.2) * .012 * Math.min(1, v) - c.position.y) * Math.min(1, dt * 12); }
      else if (this.deck) { const D = this.deck, nx = c.position.x, nz = c.position.z; if (!D.free(nx, nz)) { c.position.copy(old); if (D.free(nx, old.z)) c.position.x = nx; else if (D.free(old.x, nz)) c.position.z = nz; } const v = Math.hypot(this.vel.x, this.vel.z); T.step += Math.min(v, 2.2) * dt; c.position.y += (D.y + EYE + Math.sin(T.step * 9.2) * .012 * Math.min(1, v) - c.position.y) * Math.min(1, dt * 12); }
      else { if (insideCourt(old.x, old.z)) { collide(c.position, .3); collide(c.position, .3); if (!insideCourt(c.position.x, c.position.z)) c.position.copy(old); } else if (!walkable(c.position.x, c.position.z) || insideCourt(c.position.x, c.position.z)) { const nx = c.position.x, nz = c.position.z; c.position.copy(old); if (walkable(nx, old.z) && !insideCourt(nx, old.z)) c.position.x = nx; else if (walkable(old.x, nz) && !insideCourt(old.x, nz)) c.position.z = nz; else this.vel.multiplyScalar(.2); }
        const g = COL.ground(c.position.x, c.position.z) + EYE, v = Math.hypot(this.vel.x, this.vel.z); T.step += Math.min(v, 2.2) * dt; c.position.y += (g + Math.sin(T.step * 9.2) * .012 * Math.min(1, v) - c.position.y) * Math.min(1, dt * 12); }
      c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); return;
    }
    if (this.mode === 'tawaf') {
      if (f) T.v += f * dt * 2.4; if (s) T.lane = clamp(T.lane + s * dt * 1.3, 1.2, 24); T.v = clamp(T.v, -1.2, 3.2); const goal = T.auto && !T.done ? 1.05 : 0; T.v += (goal - T.v) * (1 - Math.exp(-dt * (Math.abs(T.v) > 1.1 || !goal ? .9 : 2)));
      tawafPoint(T.ang, T.lane, P); const da = T.v * dt / Math.max(P.r, 6); T.ang += da; T.turned = Math.max(0, T.turned + da); if (T.turned >= TAU * 7 && !T.done) { T.done = true; T.auto = false; T.v = 0; } const dist = T.v * dt; T.step += dist;
      tawafPoint(T.ang, T.lane, P); tawafPoint(T.ang + .02, T.lane, P2_); const hx = P2_.x - P.x, hz = P2_.z - P.z, head = Math.atan2(-hx, -hz), ease = Math.exp(-dt * (Math.abs(T.v) > .3 && !this.steady ? .12 : 0)); if (!T.behind) { T.look.x = REST + (T.look.x - REST) * ease; T.look.y *= ease; }
      if (T.behind) { const y = head + T.look.x, r = this.dist, ph = clamp(.36 - T.look.y * .7, -.02, 1.3); c.position.set(P.x + Math.sin(y) * r * Math.cos(ph), 1.35 + Math.sin(ph) * r, P.z + Math.cos(y) * r * Math.cos(ph)); collide(c.position, .3); c.lookAt(P.x, 1.35, P.z); const w = CLIP.walk; if (this.crowd) { const q = this.crowd.self; q.on = true; q.x = P.x; q.z = P.z; q.yaw = Math.atan2(hx, hz); q.frame = Math.abs(T.v) > .12 ? w[0] + ((T.step / 1.2 * (w[1] - w[0])) % (w[1] - w[0]) + (w[1] - w[0])) % (w[1] - w[0]) : CLIP.stand[0]; } }
      else { if (this.crowd) this.crowd.self.on = false; c.position.set(P.x, EYE + Math.sin(T.step * 10.4) * .014 * Math.min(1, Math.abs(T.v)), P.z); c.rotation.set(T.look.y + .05, head + T.look.x, Math.sin(T.step * 5.2) * .0022, 'YXZ'); } return;
    }
    if (this.mode === 'sai') {
      const Q = this.sai; if (f) T.v += f * dt * 2.4; const h0 = saiLoop(Q.lane, Q.b) / 2; if (s) { Q.lane = clamp(Q.lane + s * dt * 1.3, 2, 18); Q.s *= saiLoop(Q.lane, Q.b) / 2 / h0; } const h = saiLoop(Q.lane, Q.b) / 2; T.v = clamp(T.v, -1.2, 3.2); const goal = T.auto && !T.done ? 1.1 : 0; T.v += (goal - T.v) * (1 - Math.exp(-dt * (Math.abs(T.v) > 1.15 || !goal ? .9 : 2)));
      const b0 = Math.floor(Q.s / h + 1e-6); Q.s = Math.max(0, Q.s + T.v * dt); if (Q.s >= h * 7) { Q.s = h * 7; if (!T.done) { T.done = true; T.auto = false; T.v = 0; } } else if (Math.floor(Q.s / h + 1e-6) !== b0 && T.v > 0) this.onEnd(b0 + 1); T.step += T.v * dt;
      saiPoint(Q.s, Q.lane, Q.b, S1); Q.z = S1.z; const head = Math.atan2(-S1.hx, -S1.hz), ease = Math.exp(-dt * (Math.abs(T.v) > .3 && !this.steady ? .12 : 0)); if (!T.behind) { T.look.x *= ease; T.look.y *= ease; }
      if (T.behind) { const y = head + T.look.x, r = this.dist, ph = clamp(.36 - T.look.y * .7, -.02, 1.15); c.position.set(S1.x + Math.sin(y) * r * Math.cos(ph), 1.35 + Math.sin(ph) * r, S1.z + Math.cos(y) * r * Math.cos(ph)); hallClamp(c.position, .2); c.lookAt(S1.x, 1.35, S1.z); const w = CLIP.walk; if (this.crowd) { const q = this.crowd.self; q.on = true; q.x = S1.x; q.z = S1.z; q.yaw = Math.atan2(S1.hx, S1.hz); q.frame = Math.abs(T.v) > .12 ? w[0] + ((T.step / 1.2 * (w[1] - w[0])) % (w[1] - w[0]) + (w[1] - w[0])) % (w[1] - w[0]) : CLIP.stand[0]; } }
      else { if (this.crowd) this.crowd.self.on = false; c.position.set(S1.x, EYE + Math.sin(T.step * 10.4) * .014 * Math.min(1, Math.abs(T.v)), S1.z); c.rotation.set(T.look.y + .02, head + T.look.x, Math.sin(T.step * 5.2) * .0022, 'YXZ'); } return;
    }
    if (this.mode === 'pray' && this.solo) { const S = this.solo; S.t = Math.min(S.len - .01, S.t + dt); const k = this.soloNow, r = this.seat!; let fr = CLIP.stand[0]; if (k) { const e = clamp((S.t - k.t) / k.d, 0, 1); fr = k.a + (k.b - k.a) * e * e * (3 - 2 * e); } const h = headAt(fr), face = Math.atan2(r.x, r.z), fz = Math.min(h.z, .62), low = clamp((h.pitch - 20) / 60, 0, 1); c.position.set(r.x - Math.sin(face) * fz, clamp(h.y, .24, 1.7), r.z - Math.cos(face) * fz); c.rotation.set(clamp(-h.pitch * Math.PI / 180 * .80 + T.look.y, -1.45, 1.2), face - h.yaw * Math.PI / 180 * .8 + T.look.x, 0, 'YXZ'); void low; return; }
    if (this.mode === 'pray' && this.crowd) {
      if (!this.seat) this.seat = this.crowd.seatFor(); const q = this.seat, C = this.crowd, fy = q.y ?? 0, fr = C.phase === 'pray' ? C.frameOf(C.clock - .5) : CLIP.stand[0], h = headAt(fr), face = Math.atan2(q.x - (q.c?.[0] ?? 0), q.z - (q.c?.[1] ?? 0)), y = fy + clamp(h.y, .24, 1.7), fz = Math.min(h.z, .62); c.position.set(q.x - Math.sin(face) * fz, y, q.z - Math.cos(face) * fz); const low = 1 - clamp((h.pitch - 20) / 60, 0, 1); c.rotation.set(clamp(-h.pitch * Math.PI / 180 * .80 + T.look.y, -1.45, 1.2) * (low < 1 ? 1 : 1), face - h.yaw * Math.PI / 180 * .8 + T.look.x, 0, 'YXZ');
    }
  }
  onEnd: (n: number) => void = () => { };
  /** round number (1 to 7) and how far round the visitor is, 0 to 1 */
  get round() { const n = this.taw.turned / TAU; return { n: Math.min(7, Math.floor(n) + 1), part: n % 1, total: n }; }
  /** the free camera stays outside walls, above the floor and never on or in the Kaaba */
  private was = new THREE.Vector3(1e9, 0, 0);
  keepOut() { const p = this.cam.position; if (p.y < .5) p.y = .5;
    // in the courtyard the arcades are a wall as well: the camera stays in front of them and rises instead, until it can pass over the roof
    const court = (x: number, z: number) => insideCourt(x / .93, z / .93); if (p.y < 25 && !court(p.x, p.z) && court(this.was.x, this.was.z) && p.distanceTo(this.was) < 30) { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (court(p.x * m, p.z * m)) a = m; else b = m; } const e = Math.hypot(p.x, p.z) * (1 - a); p.x *= a; p.z *= a; p.y += e * .7; } this.was.copy(p);
    if (p.y < 17) collide(p, .35); else if (p.y < 24 && Math.hypot(p.x, p.z) < 10) p.y = 24; }
  where() { let b = PASSING[0]; for (const n of PASSING) if (Math.abs(wrap(this.taw.ang - n[0])) < Math.abs(wrap(this.taw.ang - b[0]))) b = n; return b[1]; }
}
const S1 = { x: 0, z: 0, hx: 0, hz: 0 }, tv = new THREE.Vector3(), tp = new THREE.Vector3(), P = { x: 0, z: 0, r: 0 }, P2_ = { x: 0, z: 0, r: 0 };
