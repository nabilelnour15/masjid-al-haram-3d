import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Geo } from './geo';
/** hemisphere ambient occlusion per vertex, ray cast against every part of the prototype plus the floor. Stored once per prototype and shared by all its copies. */
const dirs: THREE.Vector3[] = []; { const N = 28; for (let i = 0; i < N; i++) { const z = Math.sqrt(1 - (i + .5) / N), r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z)); } }
/** finished bakes are stored in public/bake so that visitors do not wait for the ray casting; a changed shape has a new key and is baked again */
const store = new Map<string, Uint8Array>(), fresh = new Map<string, Uint8Array>(), used = new Set<string>();
export async function preloadBakes(base: string) { try { const j = await (await fetch(base + 'bake/ao.json')).json() as [string, number, number][], b = new Uint8Array(await (await fetch(base + 'bake/ao.bin')).arrayBuffer()); for (const [k, o, n] of j) if (o + n <= b.length) store.set(k, b.subarray(o, o + n)); } catch { /* no stored bakes: they are computed */ } }
export const bakeDump = (all = false) => { const out: [string, number, number][] = [], ks = [...new Set([...used, ...(all ? store.keys() : [])])]; let o = 0; for (const k of ks) { const n = (fresh.get(k) ?? store.get(k)!).length; out.push([k, o, n]); o += n; } const b = new Uint8Array(o); for (const [k, p] of out) b.set(fresh.get(k) ?? store.get(k)!, p); return { fresh: fresh.size, index: out, data: b }; };
export function bakeAO(parts: Geo[], o: { floor?: number; dist?: number; extra?: Geo[]; min?: number; max?: number } = {}) {
  const { floor = 0, dist = 9, extra = [], min = .035, max = 0 } = o, all = [...parts, ...extra]; if (max) for (const g of parts) g.subdivide(max); let nv = 0, ni = 0; for (const g of all) { nv += g.count; ni += g.ix.length; }
  const P = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0;
  for (const g of all) { P.set(g.p, a * 3); for (let i = 0; i < g.ix.length; i++) I[b + i] = g.ix[i] + a; a += g.count; b += g.ix.length; }
  let h1 = 2166136261, h2 = 5381; const mix = (v: number) => { h1 = Math.imul(h1 ^ v, 16777619); h2 = (Math.imul(h2, 33) + v) | 0; }; for (let i = 0; i < P.length; i++) mix(Math.round(P[i] * 500)); for (let i = 0; i < ni; i += 3) mix(I[i]); mix(Math.round(floor * 100)); mix(Math.round(dist * 100)); mix(Math.round(min * 1000)); mix(3);
  const nb = parts.reduce((s, g) => s + g.count, 0), id = (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + nb.toString(36), hit = store.get(id); used.add(id);
  if (hit && hit.length === nb) { let o = 0; for (const g of parts) { g.ao = new Float32Array(g.count); for (let i = 0; i < g.count; i++) g.ao[i] = hit[o++] / 255; } return; }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(P, 3)); bg.setIndex(new THREE.BufferAttribute(I, 1));
  const bvh = new MeshBVH(bg, { maxLeafSize: 8 } as never), ray = new THREE.Ray(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(), d = new THREE.Vector3(), memo = new Map<string, number>();
  for (const g of parts) {
    g.ao = new Float32Array(g.count);
    for (let i = 0; i < g.count; i++) {
      const k = i * 3; n.fromArray(g.n, k); const key = `${Math.round(g.p[k] * 50)},${Math.round(g.p[k + 1] * 50)},${Math.round(g.p[k + 2] * 50)},${Math.round(n.x * 4)},${Math.round(n.y * 4)},${Math.round(n.z * 4)}`;
      let v = memo.get(key);
      if (v === undefined) {
        q.setFromUnitVectors(z, n); let s = 0, inside = 0; ray.origin.fromArray(g.p, k).addScaledVector(n, .015);
        for (const D of dirs) { d.copy(D).applyQuaternion(q); ray.direction.copy(d); const h = bvh.raycastFirst(ray, THREE.DoubleSide, .001, dist); if (h && h.face && h.face.normal.dot(d) > 0 && h.distance < 1.2) inside++; if (h) s += Math.pow(1 - Math.min(1, h.distance / dist), .6); else if (d.y < 0 && ray.origin.y > floor) { const t = (ray.origin.y - floor) / -d.y; if (t < 1.2) s += .35 * (1 - t / 1.2); } }
        v = inside > dirs.length * .45 ? -1 : Math.max(min, 1 - s / dirs.length); memo.set(key, v); // -1: vertex buried in a neighbouring solid
      }
      g.ao[i] = v;
    }
    // buried vertices take the shade of the visible corners of the faces they belong to
    for (let pass = 0; pass < 2; pass++) { const sum = new Float32Array(g.count), cnt = new Float32Array(g.count); for (let i = 0; i < g.ix.length; i += 3) for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const w = g.ao[g.ix[i + j]]; if (w >= 0) { sum[g.ix[i + k]] += w; cnt[g.ix[i + k]]++; } } for (let i = 0; i < g.count; i++) if (g.ao[i] < 0 && cnt[i]) g.ao[i] = sum[i] / cnt[i]; }
    for (let i = 0; i < g.count; i++) if (g.ao[i] < 0) g.ao[i] = .6;
  }
  const outA = new Uint8Array(nb); { let o = 0; for (const g of parts) for (let i = 0; i < g.count; i++) outA[o++] = Math.round(Math.min(1, g.ao![i]) * 255); } fresh.set(id, outA);
}
