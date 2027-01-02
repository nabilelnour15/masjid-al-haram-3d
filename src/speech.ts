import D from './data/dhikr.json';
import { STEPS, T, Who, Way, Say, Act, Step } from './data/umrah';
import { HSTEPS } from './data/hajj';
/** Everything the voice guide says, made from the texts of the guide, so that what is heard is what is written. Pure data: tools/voice.mjs reads the same lists to have them spoken.
 *  Verses of the Quran are only named. No made voice recites them. */
export type L = 'en' | 'ar'; export type Clip = { id: string; l: L; t: string; dua?: boolean };
/** act: the point of the step it belongs to (-1 the heading, -2 the warnings). say: which words of that point */
export type Line = Clip & { act?: number; say?: number };
const hash = (s: string) => { let a = 0x811c9dc5, b = 0x9dc5811c; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ (c + i), 2246822519); } return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0'); };
/** signs that a voice cannot read are written out or left away */
const plain = (t: string, l: L) => t.replace(/([Ss])aʿi\b/g, "$1a'ee").replace(/([Rr])akʿah/g, "$1ak'ah").replace(/ﷺ/g, l === 'ar' ? 'صلى الله عليه وسلم' : ', peace be upon him,').replace(/ʿ(\p{L})/gu, (_, c: string) => c).replace(/[ʿʾ]/g, '').replace(/’/g, "'").replace(/ ,/g, ',').replace(/,\./g, '.').replace(/\s+/g, ' ').trim();
const clip = (l: L, t: string, dua = false): Clip => { const p = dua ? t : plain(t, l); return { id: hash(l + (dua ? '!' : '|') + p), l, t: p, ...dua ? { dua } : {} }; };
const g = (t: T, l: L) => t[l === 'ar' ? 1 : 0], men = (w: Who, l: L) => l === 'ar' ? w === 'm' ? 'للرجال:' : 'للنساء:' : w === 'm' ? 'For men:' : 'For women:';
const verse = (q: Say, l: L) => l === 'ar' ? q.q![1] : q.q![0].replace(/^Quran (\d+):(\d+)$/, 'Quran, chapter $1, verse $2').replace(/^Surah (\d+), (.*)$/, 'surah $2, chapter $1 of the Quran');
const words = (a: Act, l: L): Line[] => (a.say ?? []).flatMap((q, say) => {
  if (!q.k) return [{ ...clip(l, l === 'ar' ? `${g(q.when, l)}: ${verse(q, l)}.` : `${g(q.when, l)}: ${verse(q, l)}.`), say }];
  const o: Line[] = []; if (a.say!.length > 1 || q.n || a.sight || q.k === 'zamzam' || q.k === 'green') o.push({ ...clip(l, g(q.when, l) + (q.n ? l === 'ar' ? '، ثلاث مرات.' : ', three times.' : l === 'ar' ? ':' : ':')), say });
  o.push({ ...clip('ar', D.text[q.k], true), say }); if (l === 'en' && q.mean) o.push({ ...clip(l, 'It means: ' + q.mean), say }); return o;
});
/** one step of the guide, read from the top to the bottom */
export function stepLines(i: number, l: L, who: Who, steps: Step[] = STEPS, way?: Way): Line[] {
  const s = steps[i], fits = (w?: Who) => !w || !who || w === who, tag = (w: Who | undefined, t: string) => [...w && !who ? [clip(l, men(w, l))] : [], clip(l, t)], o: Line[] = [{ ...clip(l, l === 'ar' ? `الخطوة ${i + 1} من ${steps.length}. ${s.name[1]}.` : `Step ${i + 1} of ${steps.length}. ${s.name[0]}.`), act: -1 }];
  s.acts.forEach((a, act) => { if (!fits(a.who) || way && a.way && !a.way.includes(way)) return; for (const q of [...tag(a.who, g(a.t, l)), ...a.m && fits('m') ? tag('m', g(a.m, l)) : [], ...a.w && fits('w') ? tag('w', g(a.w, l)) : [], ...words(a, l)]) o.push({ ...q, act }); });
  const care = (s.care ?? []).filter(c => fits(c.who)); if (care.length) { o.push({ ...clip(l, l === 'ar' ? 'تنبيهات.' : 'Take care.'), act: -2 }); for (const c of care) o.push(...tag(c.who, g(c.t, l)).map(q => ({ ...q, act: -2 }))); } return o;
}
const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع'];
const dua = (k: keyof typeof D.text) => clip('ar', D.text[k], true), of = (go: string, k: string) => STEPS.find(s => s.go === go)!.acts.find(a => a.say?.some(q => q.k === k))!;
/** what is said on the way: at a place of the tawaf (its English name) or of the saʿi, in round n */
export function wayLines(kind: 'tawaf' | 'sai', place: string, n: number, l: L, who: Who, hajj = false): Clip[] {
  const c = (en: string, ar: string) => clip(l, l === 'ar' ? ar : en), v = (go: string, u: string) => { const q = STEPS.find(s => s.go === go)!.acts.flatMap(a => a.say ?? []).find(q => q.u?.endsWith(u))!; return clip(l, `${g(q.when, l)}: ${verse(q, l)}.`); };
  if (kind === 'tawaf') {
    if (place === 'end') return [c('Your seven rounds are complete. Say the takbir once more. Then pray two rakʿahs behind Maqam Ibrahim.', 'أتممت الأشواط السبعة. كبّر مرة أخيرة، ثم صلِّ ركعتين خلف مقام إبراهيم.'), dua('point')];
    if (place === 'Level with the Black Stone') return [c(`Round ${n}.`, `الشوط ${ORD[n - 1]}.`), ...n === 1 ? [c('Point to the Black Stone and say:', 'أشر إلى الحجر الأسود وقل:')] : [], dua('point')];
    if (place === 'Passing the door of the Kaaba' && n === 1) return [c('There is no fixed prayer for each round. Pray and remember God in your own words, in any language.', 'ليس لكل شوط دعاء مخصوص، فادعُ واذكر الله بما تيسّر لك.')];
    if (place === 'Around the Hijr Ismail' && n === 1) return [c('Stay outside the low wall. It belongs to the Kaaba.', 'امشِ خارج الجدار القصير، فالحِجر من الكعبة.')];
    if (place === 'Yemeni corner') return n === 1 ? [c('This is the Yemeni corner. Touch it if that is easy. If not, pass it without pointing.', 'هذا الركن اليماني. استلمه إن تيسّر، وإلا فامضِ من غير إشارة.')] : [];
    if (place.startsWith('Between')) return [v('tawaf', '/2/201')];
    return [];
  }
  if (place === 'end' && hajj) return [c('Your seven trips are complete. This was the saʿi of the Hajj. No hair is cut after it.', 'أتممت الأشواط السبعة، وهذا سعي الحج. ولا حلق بعده.')];
  if (place === 'end') return [c('Your seven trips are complete. Now the hair is shaved or shortened, and the umrah is complete.', 'أتممت الأشواط السبعة. بقي الحلق أو التقصير، وبه تتم العمرة.')];
  if (place === 'hill') { const q = of('sai', 'safa').say![0]; return [c(`Trip ${n}.`, `الشوط ${ORD[n - 1]}.`), ...n === 1 ? [v('sai', '/2/158')] : [], ...n < 3 ? [c('Face the Kaaba, raise your hands and say three times:', 'استقبل الكعبة وارفع يديك وقل ثلاث مرات:'), dua('safa'), ...n === 1 && l === 'en' ? [clip(l, 'It means: ' + q.mean)] : []] : [c('Face the Kaaba, raise your hands and pray as before.', 'استقبل الكعبة وارفع يديك وادعُ كما فعلت من قبل.')]]; }
  if (place === 'green') return [who === 'm' ? c('Green lights: hurry here if you can and if there is room.', 'بين العلمين الأخضرين أسرع إن استطعت ووجدت متّسعًا.') : who === 'w' ? c('Green lights: women walk on as before.', 'بين العلمين الأخضرين تمشي المرأة مشيًا عاديًا.') : c('Green lights: men hurry here if they can, women walk as before.', 'بين العلمين الأخضرين يسرع الرجل إن استطاع، وتمشي المرأة مشيًا عاديًا.'), ...n === 1 ? [dua('green')] : []];
  return [];
}
/** the first sight of the Kaaba */
export function sightLines(l: L): Clip[] { const a = STEPS.find(s => s.go === 'gate')!.acts.find(a => a.sight)!; return [clip(l, l === 'ar' ? 'هذه الكعبة المشرّفة.' : 'This is the Kaaba.'), clip(l, g(a.t, l)), ...words(a, l).map(({ say: _, ...c }) => c)]; }
/** every clip there is, once: the list for whoever speaks them. only: the lines of one guide */
export function allClips(only?: 'umrah' | 'hajj'): Clip[] {
  const m = new Map<string, Clip>(), put = (q: Line[]) => q.forEach(({ act: _, say: __, ...c }) => m.set(c.id, c));
  if (only !== 'hajj') for (const l of ['ar', 'en'] as const) { for (const w of ['', 'm', 'w'] as const) { STEPS.forEach((_, i) => put(stepLines(i, l, w))); for (let n = 1; n <= 7; n++) for (const p of ['Level with the Black Stone', 'Passing the door of the Kaaba', 'Around the Hijr Ismail', 'Yemeni corner', 'Between the Yemeni corner and the Black Stone', 'end']) put(wayLines('tawaf', p, n, l, w)); for (let n = 1; n <= 7; n++) for (const p of ['hill', 'green', 'end']) put(wayLines('sai', p, n, l, w)); } put(sightLines(l)); }
  if (only !== 'umrah') for (const l of ['ar', 'en'] as const) { for (const w of ['', 'm', 'w'] as const) for (const k of ['t', 'q', 'i'] as const) HSTEPS.forEach((_, i) => put(stepLines(i, l, w, HSTEPS, k))); put(wayLines('sai', 'end', 7, l, '', true)); } return [...m.values()];
}
