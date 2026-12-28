import * as THREE from 'three';

/** Growable mesh buffer. Every builder in the project writes quads through this. */
export class Geo {
  p: number[] = []; n: number[] = []; uv: number[] = []; ix: number[] = []; ao: Float32Array | null = null;
  get count() { return this.p.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); return this.count - 1;
  }
  tri(a: number, b: number, c: number) { this.ix.push(a, b, c); }
  /** flat quad a-b-c-d counter-clockwise seen from outside; uv rect u0,v0,u1,v1 maps a..c */
  quad(a: V3, b: V3, c: V3, d: V3, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const e1 = sub(b, a), e2 = sub(d, a), n = norm(cross(e1, e2));
    const i = this.count;
    this.vert(...a, ...n, u0, v0); this.vert(...b, ...n, u1, v0); this.vert(...c, ...n, u1, v1); this.vert(...d, ...n, u0, v1);
    this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** axis-aligned box; s = metres per uv unit; faces: letters of the sides to emit */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s = 1, faces = 'xXyYzZ') {
    const q = (a: V3, b: V3, c: V3, d: V3, w: number, h: number, u = 0, v = 0) => this.quad(a, b, c, d, u / s, v / s, (u + w) / s, (v + h) / s);
    if (faces.includes('Z')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], x1 - x0, y1 - y0, x0, y0);
    if (faces.includes('z')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], x1 - x0, y1 - y0, -x1, y0);
    if (faces.includes('X')) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], z1 - z0, y1 - y0, -z1, y0);
    if (faces.includes('x')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], z1 - z0, y1 - y0, z0, y0);
    if (faces.includes('Y')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x1 - x0, z1 - z0, x0, -z1);
    if (faces.includes('y')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x1 - x0, z1 - z0, x0, z0);
    return this;
  }
  /** surface of revolution around (cx,cz). prof = [radius,y][] bottom to top. seg sides; flat = faceted (polygonal) */
  lathe(cx: number, cz: number, prof: [number, number][], seg: number, o: { flat?: boolean; rot?: number; uS?: number; vS?: number; a0?: number; a1?: number } = {}) {
    const { flat = false, rot = 0, uS = 1, vS = 1, a0 = 0, a1 = Math.PI * 2 } = o;
    let len = 0;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
      const dl = Math.hypot(r1 - r0, y1 - y0); if (dl < 1e-6) continue;
      const nr = (y1 - y0) / dl, ny = (r0 - r1) / dl;
      const rm = Math.max(r0, r1);
      for (let i = 0; i < seg; i++) {
        const A = rot + a0 + (a1 - a0) * i / seg, B = rot + a0 + (a1 - a0) * (i + 1) / seg, M = (A + B) / 2;
        const ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B), cm = Math.cos(M), sm = Math.sin(M);
        const uA = rm * (A - rot) / uS, uB = rm * (B - rot) / uS, i0 = this.count;
        const N = (c: number, s: number) => flat ? [cm * nr, ny, sm * nr] as V3 : [c * nr, ny, s * nr] as V3;
        this.vert(cx + r0 * ca, y0, cz + r0 * sa, ...N(ca, sa), uA, len / vS);
        this.vert(cx + r0 * cb, y0, cz + r0 * sb, ...N(cb, sb), uB, len / vS);
        this.vert(cx + r1 * cb, y1, cz + r1 * sb, ...N(cb, sb), uB, (len + dl) / vS);
        this.vert(cx + r1 * ca, y1, cz + r1 * sa, ...N(ca, sa), uA, (len + dl) / vS);
        if (r0 > 1e-6) this.tri(i0, i0 + 2, i0 + 1);
        if (r1 > 1e-6) this.tri(i0, i0 + 3, i0 + 2);
      }
      len += dl;
    }
    return this;
  }
  /** extrude a closed 2D outline [x,y] between z0 and z1 (front face at z1). holes supported */
  extrude(outline: P2[], holes: P2[][], z0: number, z1: number, o: { s?: number; front?: boolean; back?: boolean; sides?: boolean; holeSides?: boolean } = {}) {
    const { s = 1, front = true, back = true, sides = true, holeSides = true } = o;
    const ccw = (r: P2[]) => area(r) > 0 ? r : r.slice().reverse();
    const O = ccw(outline), H = holes.map(h => ccw(h).reverse());
    const all = [O, ...H].flat();
    const tris = THREE.ShapeUtils.triangulateShape(O.map(v2), H.map(h => h.map(v2)));
    if (front) { const b = this.count; for (const [x, y] of all) this.vert(x, y, z1, 0, 0, 1, x / s, y / s); for (const t of tris) this.tri(b + t[0], b + t[1], b + t[2]); }
    if (back) { const b = this.count; for (const [x, y] of all) this.vert(x, y, z0, 0, 0, -1, -x / s, y / s); for (const t of tris) this.tri(b + t[0], b + t[2], b + t[1]); }
    const rim = (r: P2[]) => { let l = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], 0, l / s, (z1 - z0) / s, (l + d) / s); l += d; } };
    if (sides) rim(O); if (holeSides) H.forEach(rim);
    return this;
  }
  /** sweep an open profile [out,up][] along a path of points in the XY plane with smooth mitred normals (arch mouldings) */
  sweepXY(path: P2[], prof: P2[], z: number, o: { s?: number; closed?: boolean } = {}) {
    const { s = 1, closed = false } = o; const n = path.length; let l = 0;
    const nrm = path.map((_, i) => { const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dy / d, -dx / d] as P2; });
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      const j = (i + 1) % n, A = path[i], B = path[j], d = Math.hypot(B[0] - A[0], B[1] - A[1]); let pl = 0;
      for (let k = 0; k < prof.length - 1; k++) {
        const [o0, h0] = prof[k], [o1, h1] = prof[k + 1], P = (q: P2, m: P2, oo: number, hh: number): V3 => [q[0] + m[0] * oo, q[1] + m[1] * oo, z + hh];
        const dl = Math.hypot(o1 - o0, h1 - h0);
        this.quad(P(A, nrm[i], o0, h0), P(B, nrm[j], o0, h0), P(B, nrm[j], o1, h1), P(A, nrm[i], o1, h1), l / s, pl / s, (l + d) / s, (pl + dl) / s); pl += dl;
      }
      l += d;
    }
    return this;
  }
  /** split long edges so that per-vertex shading has enough samples; the rule depends only on edge length, so shared edges stay closed */
  subdivide(max: number) {
    for (let pass = 0; pass < 5; pass++) {
      const I = this.ix, out: number[] = [], mid = new Map<string, number>(); let split = false; const P = this.p;
      const len = (a: number, b: number) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
      const m = (a: number, b: number) => { const k = a < b ? a + '_' + b : b + '_' + a; let v = mid.get(k); if (v === undefined) { const h = (r: number[], s: number, i: number) => (r[a * s + i] + r[b * s + i]) / 2; v = this.vert(h(P, 3, 0), h(P, 3, 1), h(P, 3, 2), h(this.n, 3, 0), h(this.n, 3, 1), h(this.n, 3, 2), h(this.uv, 2, 0), h(this.uv, 2, 1)); mid.set(k, v); } return v; };
      for (let i = 0; i < I.length; i += 3) { let [a, b, c] = [I[i], I[i + 1], I[i + 2]]; let ab = len(a, b), bc = len(b, c), ca = len(c, a); const L = Math.max(ab, bc, ca); if (L <= max) { out.push(a, b, c); continue; } split = true; if (bc === L) { [a, b, c] = [b, c, a]; } else if (ca === L) { [a, b, c] = [c, a, b]; } void ab; const q = m(a, b); out.push(a, q, c, q, b, c); }
      this.ix = out; if (!split) break;
    }
    return this;
  }
  /** append another Geo through a matrix */
  add(g: Geo, m?: THREE.Matrix4) {
    const b = this.count, v = new THREE.Vector3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null, flip = m ? m.determinant() < 0 : false;
    for (let i = 0; i < g.count; i++) {
      v.fromArray(g.p, i * 3); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromArray(g.n, i * 3); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
    }
    if (this.ao || g.ao) { const o = new Float32Array(b + g.count).fill(1); if (this.ao) o.set(this.ao.subarray(0, b)); if (g.ao) o.set(g.ao, b); this.ao = o; }
    for (const u of g.uv) this.uv.push(u);
    for (let i = 0; i < g.ix.length; i += 3) flip ? this.ix.push(b + g.ix[i], b + g.ix[i + 2], b + g.ix[i + 1]) : this.ix.push(b + g.ix[i], b + g.ix[i + 1], b + g.ix[i + 2]);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aob', new THREE.Float32BufferAttribute(this.ao ?? new Float32Array(this.count).fill(1), 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1));
    return g;
  }
}
export type V3 = [number, number, number]; export type P2 = [number, number];
const v2 = (p: P2) => new THREE.Vector2(p[0], p[1]);
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const area = (r: P2[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/** two-centred pointed arch from (-w/2,y0) over the apex to (w/2,y0). rise >= w/2. */
export function pointedArch(w: number, rise: number, y0: number, seg = 10, cx = 0): P2[] {
  const h = w / 2, R = (h * h + rise * rise) / (2 * h), c = R - h; // centres at +-c
  const aEnd = Math.atan2(rise, c), pts: P2[] = [];
  for (let i = 0; i <= seg; i++) { const a = aEnd * i / seg; pts.push([cx + c - R * Math.cos(a), y0 + R * Math.sin(a)]); }
  for (let i = seg - 1; i >= 0; i--) { const a = aEnd * i / seg; pts.push([cx - c + R * Math.cos(a), y0 + R * Math.sin(a)]); }
  return pts;
}
/** opening outline: jambs down to yb plus the arch */
export const archOpening = (w: number, rise: number, spring: number, yb: number, seg = 10, cx = 0): P2[] =>
  [[cx + w / 2, yb], ...pointedArch(w, rise, spring, seg, cx).reverse(), [cx - w / 2, yb]] as P2[];

export const M4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
