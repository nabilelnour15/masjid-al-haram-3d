import * as THREE from 'three';
/** Light calculated in advance for the courtyard, the arcades and the halls around it: how much of the sky and of the lit surroundings every place sees, and how much light it gets from the lamps at night.
 *  Two small 3D textures of 80 x 12 x 80 points hold it (public/bake/gi.bin). Each point keeps a mean value and a direction (spherical harmonics of the first order), so walls, floors and ceilings are shaded differently.
 *  It is calculated by tools/gi.mjs from the finished scene. Without the file every factor is 1 and the scene looks as before. */
export const GRID = { nx: 80, ny: 12, nz: 80, x0: -114, y0: 0, z0: -114, dx: 2.85, dy: 2.25, dz: 2.85 };
const blank = () => { const t = new THREE.Data3DTexture(new Uint8Array([255, 128, 128, 128]), 1, 1, 1); t.format = THREE.RGBAFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, dark = () => { const t = blank(); (t.image.data as unknown as Uint8Array)[0] = 0; return t; };
export const GI = { uGV: { value: blank() as THREE.Data3DTexture }, uGL: { value: dark() as THREE.Data3DTexture }, uGK: { value: new THREE.Vector4(0, 3, 0, 0) } }; // on, strength of the lamp light, spare
const make = (d: Uint8Array) => { const t = new THREE.Data3DTexture(d as never, GRID.nx, GRID.ny, GRID.nz); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export async function loadGI(base: string) { try { const r = await fetch(base + 'bake/gi.bin'); if (!r.ok) return; const b = new Uint8Array(await r.arrayBuffer()), n = GRID.nx * GRID.ny * GRID.nz * 4; if (b.length !== n * 2) return; GI.uGV.value = make(b.slice(0, n)); GI.uGL.value = make(b.slice(n)); GI.uGK.value.x = 1; } catch { /* the scene works without it */ } }
const f = (v: number) => v.toFixed(4), G = GRID;
/** needs the haze varying (vFogW), so it exists only in the outdoor scene */
export const GI_PARS = `
#ifdef USE_FOG
 uniform highp sampler3D uGV,uGL; uniform vec4 uGK;
 vec3 giAt(vec3 w,vec3 n){ return (w+n*vec3(1.7,1.2,1.7)-vec3(${f(G.x0)},${f(G.y0)},${f(G.z0)}))/vec3(${f(G.nx * G.dx)},${f(G.ny * G.dy)},${f(G.nz * G.dz)}); }
 float giIn(vec3 g){ vec3 e=min(g,1.-g); return uGK.x*smoothstep(0.,.02,min(e.x,e.z))*smoothstep(0.,.06,1.-g.y)*step(-.05,g.y); }
 float giS(vec4 t,vec3 n){ return max(0.,t.x+dot(t.yzw*2.-1.,n)); }
#endif`;
// ---- calculation (the rays themselves are traced by tools/gi.mjs)
type Lamp = { p: THREE.Vector3; n: THREE.Vector3; e: number; big: boolean };
/** triangles and lamps of the finished scene around the courtyard, for tools/gi.mjs */
export async function collectGI(scene: THREE.Scene) {
  const P: number[] = [], I: number[] = [], lamps: Lamp[] = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), M = new THREE.Matrix4(), box = new THREE.Box3(new THREE.Vector3(G.x0 - 12, -3, G.z0 - 12), new THREE.Vector3(-G.x0 + 12, 46, -G.z0 + 12));
  const { LodSet } = await import('./lod'), take = (m: THREE.Mesh, W: THREE.Matrix4) => {
    const g = m.geometry, p = g.attributes.position, ix = g.index, mt = m.material as THREE.MeshStandardMaterial; if (!p || Array.isArray(mt) || mt.transparent || mt.alphaTest > 0 && mt.name !== 'kiswah') return; const rm = g.attributes.rmv, o = P.length / 3, n = ix ? ix.count : p.count, keep = new Int32Array(p.count).fill(-1), at = (i: number) => { if (keep[i] < 0) { v.fromBufferAttribute(p, i).applyMatrix4(W); keep[i] = P.length / 3; P.push(v.x, v.y, v.z); } return keep[i]; }; void o; const cl = new Map<string, { p: THREE.Vector3; n: THREE.Vector3; A: number }>();
    for (let i = 0; i < n; i += 3) { const [i0, i1, i2] = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k); a.fromBufferAttribute(p, i0).applyMatrix4(W); if (!box.containsPoint(a)) continue; const glow = rm ? Math.floor(rm.getX(i0) / 4 + .01) : mt.name === 'bulb' ? 1 : mt.name === 'flood' ? 2 : 0; b.fromBufferAttribute(p, i1).applyMatrix4(W); c.fromBufferAttribute(p, i2).applyMatrix4(W);
      if (glow === 1 || glow === 2 || mt.name === 'lamppanel') { const e1 = b.clone().sub(a), e2 = c.clone().sub(a), N = e1.cross(e2), A = N.length() / 2; if (A < 1e-5) continue; N.normalize(); const q = a.clone().add(b).add(c).multiplyScalar(1 / 3); if (mt.name === 'lamppanel') { for (const t of [.17, .5, .83]) { const u = a.clone().lerp(i1 === i0 ? b : a.distanceTo(b) > a.distanceTo(c) ? b : c, t); lamps.push({ p: q.clone().lerp(u, .7), n: N.clone(), e: A * 2.2 / 3, big: true }); } continue; } const k = `${Math.round(q.x / .9)},${Math.round(q.y / .9)},${Math.round(q.z / .9)}`, s = cl.get(k); if (s) { s.p.addScaledVector(q, A); s.n.addScaledVector(N, A); s.A += A; } else cl.set(k, { p: q.multiplyScalar(A), n: N.multiplyScalar(A), A }); continue; }
      I.push(at(i0), at(i1), at(i2)); }
    for (const s of cl.values()) { const up = s.n.length() / s.A; lamps.push({ p: s.p.multiplyScalar(1 / s.A), n: up > .35 ? s.n.normalize() : new THREE.Vector3(), e: Math.min(s.A, .5) * 3.2, big: false }); } };
  const lod = new Set<THREE.Object3D>(); for (const s of LodSet.all) { for (const m of [...s.hi, ...s.lo, ...s.shadow]) lod.add(m); for (const m of s.lo) for (const W of s.M) take(m, W); }
  scene.updateMatrixWorld(true); const skip = /crowd|people|throng|rain|sky|stand|shadow|startglow|startfar|label|rail-/; const walk = (o: THREE.Object3D) => { if (skip.test(o.name) || o.userData.noGI) return; const m = o as THREE.InstancedMesh; if (m.isMesh && !lod.has(m) && !(m.material as THREE.ShaderMaterial).isShaderMaterial && !(m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) { if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); take(m, M.clone().premultiply(m.matrixWorld)); } else take(m, m.matrixWorld); } o.children.forEach(walk); }; walk(scene);
  return { P: new Float32Array(P), I: new Uint32Array(I), L: lamps.flatMap(l => [l.p.x, l.p.y, l.p.z, l.n.x, l.n.y, l.n.z, l.e, +l.big]), G };
}
