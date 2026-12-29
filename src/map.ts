import { x } from './i18n';
import { COL } from './controls';
import { PLACES, Place } from './labels';
import { MARBLE_RING, inPoly } from './plan';
import { toSite } from './northplan';
import { button, el } from './ui';
import type { P2 } from './geo';
/** A small map of the mosque, north at the top: where one is, which way one looks, and the main places to tap. The outlines are the walls of the scene itself (OpenStreetMap). */
const X0 = -300, Z0 = -396, W = 500, H = 640, SP: [string, string, string][] = [['kaaba', 'Kaaba', 'الكعبة'], ['safa', 'Safa', 'الصفا'], ['marwa', 'Marwah', 'المروة'], ['hfahd', 'King Fahd halls', 'توسعة الملك فهد'], ['hthird', 'Northern halls', 'التوسعة الشمالية'], ['g1', 'Gate 1', 'باب ١'], ['g79', 'Gate 79', 'باب ٧٩'], ['g100', 'Gate 100', 'باب ١٠٠'], ['gu', 'Gate 40', 'باب ٤٠'], ['gf', 'Gate 30', 'باب ٣٠']];
/** Safa to Marwa on the site: the gallery has axes of its own, with the Kaaba at -127.3, -91.3 */
const F: P2 = [-.1156, -.9933]; const saiSite = (a: number, b: number): P2 => [-F[1] * (a + 127.3) - F[0] * (b + 91.3), F[0] * (a + 127.3) - F[1] * (b + 91.3)];
export class SiteMap {
  private me: HTMLElement | null = null;
  constructor(private o: { go: (p: Place) => void; /** position and direction of view in the axes of the place one is in */ now: () => { room: string | null; x: number; z: number; dx: number; dz: number } }) { }
  build = (box: HTMLElement) => {
    const m = el('div', { class: 'sitemap', dir: 'ltr' }), d = (r: P2[]) => 'M' + r.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', near = COL.solids.map(s => s.o).filter(o => o.length > 3 && o.some(p => p[0] > X0 && p[0] < X0 + W && p[1] > Z0 && p[1] < Z0 + H)), mosque = ([[-60, 128], [-150, 78], [-134, -200], [118, -111]] as P2[]).map(q => near.find(o => inPoly(...q, o))).filter(o => !!o);
    m.innerHTML = `<svg viewBox="${X0} ${Z0} ${W} ${H}" aria-hidden="true"><g class="town">${near.filter(o => !mosque.includes(o)).map(o => `<path d="${d(o)}"/>`).join('')}</g><g class="mosque">${mosque.map(o => `<path d="${d(o!)}"/>`).join('')}</g><path class="court" d="${d(MARBLE_RING)}"/><rect x="-6" y="-6" width="12" height="12" transform="rotate(35)"/></svg>`;
    for (const [id, en, ar] of SP) { const p = PLACES.find(q => q.id === id)!; const b = button(m, { text: x(en, ar), title: x(`Go to ${p.en}`, `انتقل إلى ${p.ar}`), run: () => this.o.go(p) }); b.style.left = (p.p[0] - X0) / W * 100 + '%'; b.style.top = (p.p[2] - Z0) / H * 100 + '%'; }
    this.me = el('i', { class: 'me' }); this.me.innerHTML = '<svg viewBox="-20 -20 40 40"><path d="M0 0-11-17a20 20 0 0 1 22 0Z"/><circle r="7"/></svg>'; m.append(this.me); box.append(m, el('p', { class: 'fine' }, x('The blue dot is you. Tap a name to go there. North is at the top.', 'النقطة الزرقاء هي موقعك. اضغط على اسم لتنتقل إليه. الشمال في الأعلى.'))); this.update();
  };
  update() {
    const e = this.me; if (!e?.isConnected || !e.offsetParent) return; const n = this.o.now(); let p: P2 = [n.x, n.z], v: P2 = [n.dx, n.dz]; const f = n.room === 'third' ? (a: number, b: number) => toSite([a, b]) : n.room === 'sai' ? saiSite : null; if (f) { const q = f(n.x + n.dx, n.z + n.dz); p = f(n.x, n.z); v = [q[0] - p[0], q[1] - p[1]]; }
    const c = (a: number) => Math.max(2, Math.min(98, a)); e.style.left = c((p[0] - X0) / W * 100) + '%'; e.style.top = c((p[1] - Z0) / H * 100) + '%'; e.style.rotate = Math.atan2(v[0], -v[1]) + 'rad';
  }
}
