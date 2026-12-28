import * as THREE from 'three';
import { x as tx, onLang } from './i18n';
import { icon } from './icons';
/** Doors and stairs that lead from one place to another: a small button at the spot itself, while one walks. */
export type Link = { at: string; p: [number, number, number]; en: string; ar: string; ic: 'up' | 'down' | 'next'; run: () => void };
export class Links {
  box = document.createElement('div'); private els: { l: Link; e: HTMLButtonElement; v: THREE.Vector3; on: boolean }[] = []; private q = new THREE.Vector3(); onPick: (l: Link) => void = l => l.run();
  constructor() { this.box.id = 'links'; document.body.append(this.box); onLang(() => this.write()); }
  add(...ls: Link[]) { for (const l of ls) { const e = document.createElement('button'); e.type = 'button'; e.className = 'golink'; e.onclick = () => { e.blur(); this.onPick(l); }; this.box.append(e); this.els.push({ l, e, v: new THREE.Vector3(...l.p), on: false }); } this.write(); }
  private write() { for (const { l, e } of this.els) e.innerHTML = `${icon(l.ic, l.ic === 'next' ? 'flip' : '')}<span>${tx(l.en, l.ar)}</span>`; }
  get list() { return this.els.map(e => e.l); }
  /** at most three, the nearest ones first, never on top of each other */
  update(cam: THREE.PerspectiveCamera, at: string, w: number, h: number) { const c = cam.position, taken: [number, number, number][] = []; for (const o of this.els.map(o => ({ o, d: at && o.l.at === at ? c.distanceTo(o.v) : 1e9 })).sort((a, b) => a.d - b.d)) { let show = false; if (o.d < (at === 'out' ? 110 : 75) && taken.length < 3) { const q = this.q.copy(o.o.v).project(cam); if (q.z < 1 && Math.abs(q.x) < .93 && Math.abs(q.y) < .9) { const W = 60 + (o.o.e.textContent ?? '').length * 8, x = Math.round(Math.max(W / 2 + 8, Math.min(w - W / 2 - 8, (q.x * .5 + .5) * w))), y = Math.round(Math.max(90, Math.min(h * .72, (.5 - q.y * .5) * h))); if (!taken.some(t => Math.abs(t[0] - x) < (W + t[2]) / 2 && Math.abs(t[1] - y) < 46)) { show = true; taken.push([x, y, W]); o.o.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${Math.max(.82, 1.06 - o.d * .004)})`; } } } if (show !== o.o.on) { o.o.on = show; o.o.e.classList.toggle('show', show); } } }
}
