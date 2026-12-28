import D from './data/dhikr.json';
import { STEPS, SOURCES, ASK, READY, MIQATS, T, Who, Go, Say, Act } from './data/umrah';
import { x, two, rtl, onLang, prefs, savePrefs } from './i18n';
import { icon } from './icons';
/** The guide to the ʿumrah: a path of eight steps, each one a short list of things to do with the words that belong to each. All text is in src/data/umrah.ts. */
export type { Go }; export { STEPS };
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const who = (): Who => prefs.who ?? '', fits = (w?: Who) => !w || !who() || w === who();
const tag = (w: Who) => who() ? '' : `<span class="tag">${w === 'm' ? x('Men', 'للرجال') : x('Women', 'للنساء')}</span> `;
export const stepName = (i: number) => two(STEPS[i].name);
const acts = (i: number) => STEPS[i].acts.map((a, k) => ({ a, k })).filter(q => fits(q.a.who)), asks = (i: number) => ASK.filter(q => q.s === i && fits(q.who));
const links = (src: string[], full = false) => src.map(k => { const s = SOURCES[k]; return `<li><a href="${s.u}" target="_blank" rel="noopener">${two(s.t)}</a>${full ? ` <small dir="ltr">${decodeURI(s.u)}</small>` : k === 'moh' ? ` <small>${x('(not opened while this guide was written: the site refuses programs)', '(لم يُفتح عند كتابة هذا الدليل، لأن الموقع يمنع البرامج)')}</small>` : ''}</li>`; }).join('');
function map() {
  const X = (lo: number) => 150 + (lo - 39.83) * 93 * .62, Y = (la: number) => 196 - (la - 21.42) * 100 * .62; let s = `<svg viewBox="0 0 340 262" direction="ltr" role="img" aria-label="${x('The five miqats around Makkah', 'المواقيت الخمسة حول مكة')}"><path d="M0 0H${X(39.0)}L${X(38.9)} ${Y(23.2)}L${X(39.05)} ${Y(22.3)}L${X(39.15)} ${Y(21.6)}L${X(39.35)} ${Y(20.8)}L${X(39.9)} 262H0Z" class="sea"/><text x="12" y="215" class="s">${x('Red Sea', 'البحر الأحمر')}</text>`;
  for (const m of MIQATS) { const px = X(m.lo), y = Y(m.la), end = m.lo < 39.5 && m.la < 23, n = m.n[0], t = two(m.n).replace(/ \(.*\)/, ''); s += `<path d="M${X(39.83)} ${Y(21.42)}L${px} ${y}" class="l"/><circle cx="${px}" cy="${y}" r="4.5"/><text x="${px + (end ? -9 : 9)}" y="${y + (n[0] === 'Q' ? 13 : n[0] === 'D' && m.la < 23 ? -5 : 4)}"${end ? ' text-anchor="end"' : ''}>${x(`${t}, ${m.km} km`, `${t}، ${m.km} كم`)}</text>`; }
  return s + `<rect x="${X(39.83) - 5}" y="${Y(21.42) - 5}" width="10" height="10" class="m"/><text x="${X(39.83) - 10}" y="${Y(21.42) + 5}" text-anchor="end" class="b">${x('Makkah', 'مكة')}</text></svg>`;
}
const say = (q: Say, print: boolean) => `<div class="say"><small>${two(q.when)}${q.n ? x(`, ${q.n} times`, `، ${q.n} مرات`) : ''}</small>${q.k ? `<p lang="ar" dir="rtl">${esc(D.text[q.k])}</p>${rtl() ? '' : `${q.tr ? `<i lang="ar-Latn">${q.tr}</i>` : ''}${q.mean ? `<span>${q.mean}</span>` : ''}`}${q.n && !print ? `<button type="button" class="times" data-n="${q.n}"></button>` : ''}` : `<a href="${q.u}" target="_blank" rel="noopener">${two(q.q!)}</a>`}</div>`;
const more = (title: string, body: string, full: boolean, cls = '') => full ? `<h4>${title}</h4>${body}` : `<details class="${cls}"><summary>${title}${icon('fold')}</summary>${body}</details>`;
const askHTML = (q: (typeof ASK)[number], full: boolean) => full ? `<p><b>${tagged(q)}</b><br>${two(q.a)}</p>` : `<details class="q"><summary><span>${tagged(q)}</span>${icon('fold')}</summary><p>${two(q.a)}</p><ul class="src">${links(q.src)}</ul></details>`;
const tagged = (q: (typeof ASK)[number]) => (q.who ? tag(q.who) : '') + two(q.q);
/** one step. full: for paper, everything unfolded */
export function stepHTML(i: number, full = false) {
  const s = STEPS[i], note = (t: T | undefined, w: Who) => t && fits(w) ? `<p class="add">${tag(w)}${two(t)}</p>` : '', body = (a: Act) => `<p>${a.who ? tag(a.who) : ''}${two(a.t)}</p>${note(a.m, 'm')}${note(a.w, 'w')}`;
  let h = `<p class="where">${two(s.where)}</p><h3 tabindex="-1">${two(s.name)}</h3>${rtl() ? '' : `<p class="other" lang="ar" dir="rtl">${s.name[1]}</p>`}${full ? '' : `<button type="button" class="go">${icon(s.go === 'miqat' ? 'places' : s.go === 'gate' || s.go === 'marwa' || s.go === 'zamzam' ? 'explore' : s.go === 'maqam' ? 'pray' : s.go === 'kaaba' ? 'umrah' : s.go)}<span>${two(s.label)}</span></button>`}`;
  h += `<ol class="acts">${acts(i).map(({ a, k }, n) => `<li>${full ? '' : `<button type="button" class="tick" data-k="${k}" aria-label="${x(`Done: ${n + 1}`, `تمّ: ${n + 1}`)}">${n + 1}</button>`}<div>${body(a)}${a.say?.map(q => say(q, full)).join('') ?? ''}</div></li>`).join('')}</ol>`;
  const care = s.care?.filter(c => fits(c.who)) ?? []; if (care.length) h += `<section class="care"><h4>${x('Take care', 'تنبيهات')}</h4><ul>${care.map(c => `<li>${c.who ? tag(c.who) : ''}${two(c.t)}</li>`).join('')}</ul></section>`;
  const q = asks(i); if (q.length) h += `<h4>${x('If something happens', 'إذا حدث لك شيء')}</h4>${q.map(v => askHTML(v, full)).join('')}`;
  if (s.map) h += more(x('The five miqats', 'المواقيت الخمسة'), `<div class="map">${map()}</div><table>${MIQATS.map(m => `<tr><td>${two(m.n)}</td>${rtl() ? '' : `<td lang="ar" dir="rtl">${m.n[1]}</td>`}<td>${two(m.for)}</td></tr>`).join('')}</table><p class="fine">${x('Distances from Wikipedia, positions approximate. People inside the miqat line begin where they are. People in Makkah go outside the Haram limit first, usually to the mosque of ʿAʾishah at Tanʿim.', 'المسافات من ويكيبيديا، والمواضع تقريبية. من كان منزله دون المواقيت أحرم من مكانه. ومن كان في مكة خرج أولًا إلى الحِلّ، والمعتاد أن يخرج إلى مسجد عائشة بالتنعيم.')}</p>`, full, 'miqats');
  if (s.differ) h += more(x('Where the schools differ', 'ما اختلفت فيه المذاهب'), `<ul>${s.differ.map(d => `<li>${two(d)}</li>`).join('')}</ul>`, full);
  return h + more(x('Sources of this step', 'مصادر هذه الخطوة'), `<ul class="src">${links(s.src, full)}</ul>`, full);
}
const NOTE = () => x('A summary for preparation. It does not replace a scholar or the official instructions. Rules for permits and entry change, so check them before you travel.', 'هذا ملخص للاستعداد، ولا يغني عن سؤال أهل العلم ولا عن التعليمات الرسمية. وضوابط التصاريح والدخول تتغير، فراجعها قبل السفر.');
/** what is done or said at the place one is passing in the tawaf of the scene */
export function cue(place: string, round: number) {
  const m = who() !== 'w', say = `<bdi lang="ar">${D.text.point}</bdi>`;
  if (place === 'Level with the Black Stone') return x(`Point to the Black Stone and say ${say} (Allāhu akbar).`, `أشر إلى الحجر الأسود وقل: ${say}.`);
  if (place === 'Yemeni corner') return x('Touch this corner if that is easy. If not, pass it without pointing.', 'استلم هذا الركن إن تيسّر، وإلا فامضِ من غير إشارة.');
  if (place.startsWith('Between')) return x('Here the prayer of Quran 2:201 is said.', 'هنا يُدعى بما ورد في سورة البقرة، الآية 201.');
  if (/Hijr/.test(place)) return x('Stay outside the low wall. It belongs to the Kaaba.', 'امشِ خارج الجدار القصير، فالحِجر من الكعبة.');
  return m && round <= 3 ? who() ? x('Walk briskly in the first three rounds if there is room.', 'أسرع المشي في الأشواط الثلاثة الأولى إن وجدت متّسعًا.') : x('Men walk briskly in the first three rounds if there is room.', 'يسرع الرجل في الأشواط الثلاثة الأولى إن وجد متّسعًا.') : x('Pray and remember God in your own words.', 'ادعُ واذكر الله بما تيسّر لك.');
}
/** the same for the green lights of the saʿi */
export const greenCue = () => who() === 'm' ? x('Green lights: hurry here if you can and if there is room.', 'بين العلمين الأخضرين أسرع إن استطعت ووجدت متّسعًا.') : who() === 'w' ? x('Green lights: women walk on as before.', 'بين العلمين الأخضرين تمشي المرأة مشيًا عاديًا.') : x('Green lights: men hurry here if they can, women walk as before.', 'بين العلمين الأخضرين يسرع الرجل إن استطاع، وتمشي المرأة مشيًا عاديًا.');
type View = 'home' | 'step' | 'ready' | 'ask';
type Store = { done?: number[]; rounds?: number; trips?: number; i?: number; t?: string[] };
export class Guide {
  i = 0; view: View = 'home'; /** true while the visitor is on the way that a step of the guide opened */ following = false;
  private box = document.querySelector<HTMLElement>('#guide')!; private body!: HTMLElement; private tally: HTMLElement | null = null; private done = new Set<number>(); private ticks = new Set<string>(); private n: Record<string, number> = {}; private said = 0; private y = 0;
  constructor(private o: { go: (g: Go) => void; open: (v: boolean) => void; isOpen: () => boolean }) {
    try { const d: Store = JSON.parse(localStorage.getItem('umrah') ?? '{}'); this.done = new Set((d.done ?? []).filter(v => typeof v === 'number')); this.ticks = new Set((d.t ?? []).filter(v => typeof v === 'string')); for (const k of ['rounds', 'trips'] as const) this.n[k] = Math.max(0, Math.min(7, Number(d[k]) || 0)); this.i = Math.max(0, Math.min(7, Number(d.i) || 0)); } catch { /* a private window keeps nothing */ }
    this.draw(); onLang(() => this.draw(true));
  }
  get open() { return this.o.isOpen(); }
  private save() { try { localStorage.setItem('umrah', JSON.stringify({ done: [...this.done], t: [...this.ticks], ...this.n, i: this.i })); } catch { /* nothing to do */ } }
  show(v: boolean) { this.o.open(v); }
  /** opens the step that belongs to a place in the scene */
  at(g: Go) { const i = STEPS.findIndex(s => s.go === g); if (i >= 0 && (i !== this.i || this.view !== 'step')) this.set(i); }
  set(i: number) { if (i < 0 || i > 7) return; this.i = i; this.said = 0; this.to('step'); this.save(); }
  /** this step is finished: on to the next one, or to the overview after the last */
  finish() { this.done.add(this.i); if (this.i < 7) this.set(this.i + 1); else { this.save(); this.to('home'); } }
  to(v: View) { if (this.view === 'home') this.y = this.body?.scrollTop ?? 0; this.view = v; this.draw(); if (v === 'home') this.body.scrollTop = this.y; else if (this.open) this.body.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); }
  private draw(keep = false) {
    const y = keep ? this.body?.scrollTop ?? 0 : 0, v = this.view; this.tally = null; this.box.dataset.view = v; this.box.innerHTML = v === 'home' ? '' : `<div class="bar"><button type="button" class="all">${icon('prev', 'flip')}<span>${x('All steps', 'كل الخطوات')}</span></button>${v === 'step' ? `<b>${x(`Step ${this.i + 1} of 8`, `الخطوة ${this.i + 1} من 8`)}</b>` : ''}</div>${v === 'step' ? `<div class="prog" aria-hidden="true">${STEPS.map((_, j) => `<i class="${j === this.i ? 'now' : this.done.has(j) ? 'done' : ''}"></i>`).join('')}</div>` : ''}`;
    this.body = document.createElement('div'); this.body.className = 'body'; this.box.append(this.body); const all = this.box.querySelector<HTMLButtonElement>('.all'); if (all) all.onclick = () => this.to('home');
    if (v === 'home') this.home(); else if (v === 'step') this.step(); else if (v === 'ready') this.ready(); else this.ask(); this.body.scrollTop = y;
  }
  private on<K extends HTMLElement = HTMLButtonElement>(q: string, f: (e: K) => void) { this.body.querySelectorAll<K>(q).forEach(e => { e.onclick = () => f(e); }); }
  private left(i: number) { const a = acts(i); return [a.filter(q => this.ticks.has(`${i}.${q.k}`)).length, a.length]; }
  // ---- the overview: the whole path at a glance
  private home() {
    const d = this.done.size, over = d === 8, fresh = !d && !this.ticks.size, r = READY.filter((_, k) => this.ticks.has('r.' + k)).length, cur = over ? 0 : this.done.has(this.i) ? [...Array(8).keys()].find(j => !this.done.has(j))! : this.i, n = ASK.filter(q => fits(q.who)).length;
    this.body.innerHTML = `<p class="lead">${over ? x('You have gone through all eight steps. May God accept it.', 'أتممت الخطوات الثماني كلها. تقبّل الله منك.') : x('Ihram, tawaf, saʿi, then the hair. Each step shows what to do and what to say.', 'إحرام ثم طواف ثم سعي ثم حلق أو تقصير. وفي كل خطوة ما تفعله وما تقوله.')}</p>
<h4 id="forwho">${x('Show the steps for', 'اعرض الخطوات')}</h4><div class="seg who" role="group" aria-labelledby="forwho">${([['', x('Everyone', 'للجميع')], ['m', x('Men', 'للرجال')], ['w', x('Women', 'للنساء')]] as const).map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${who() === k}">${t}</button>`).join('')}</div>
<button type="button" class="main cont"><span><b>${over ? x('Read it again', 'اقرأها من جديد') : fresh && !cur ? x('Start', 'ابدأ') : x('Continue', 'تابع')}</b><small>${cur + 1}. ${stepName(cur)}</small></span>${icon('next', 'flip')}</button>
<ol class="path">${STEPS.map((s, i) => { const [a, b] = this.left(i), ok = this.done.has(i); return `<li class="${ok ? 'done' : ''}"><button type="button" data-i="${i}"${i === cur && !over ? ' aria-current="step"' : ''}><u>${ok ? icon('check') : i + 1}</u><span><b>${two(s.name)}</b><small>${ok ? x('Done', 'تمّت') : a ? x(`${a} of ${b} done`, `تمّ ${a} من ${b}`) : two(s.where)}</small></span></button></li>`; }).join('')}</ol>
<div class="cards"><button type="button" class="toready">${icon('check')}<span><b>${x('Before you travel', 'قبل السفر')}</b><small>${r ? x(`${r} of ${READY.length} ready`, `جهّزت ${r} من ${READY.length}`) : x('Permit, vaccines, what to pack', 'التصريح واللقاحات وما تحمله معك')}</small></span></button><button type="button" class="toask">${icon('ask')}<span><b>${x('If something happens', 'إذا حدث لك شيء')}</b><small>${x(`${n} answers: doubt, illness, a period, a mistake`, `${n} جوابًا: الشك والمرض والحيض والخطأ`)}</small></span></button></div>
<div class="foot"><button type="button" class="print">${icon('print')}<span>${x('Print or save everything', 'اطبع الدليل كله أو احفظه')}</span></button>${fresh && !r ? '' : `<button type="button" class="clear">${x('Clear my progress', 'امسح ما أنجزته')}</button>`}</div><p class="fine">${NOTE()}</p>`;
    this.on('[data-w]', b => { savePrefs({ who: b.dataset.w as Who }); this.draw(true); this.body.querySelector<HTMLElement>(`[data-w="${who()}"]`)!.focus(); }); this.on('.cont', () => this.set(cur)); this.on('.path button', b => this.set(+b.dataset.i!)); this.on('.toready', () => this.to('ready')); this.on('.toask', () => this.to('ask')); this.on('.print', () => this.print());
    this.on('.clear', b => { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = x('Press again to clear everything', 'اضغط مرة أخرى لمسح كل شيء'); return; } this.done.clear(); this.ticks.clear(); this.n = { rounds: 0, trips: 0 }; this.i = 0; this.save(); this.draw(); });
  }
  // ---- one step
  private step() {
    const i = this.i, b = this.body; b.innerHTML = stepHTML(i); this.checks(`${i}.`, () => this.nextB(foot)); this.on('.go', () => { const g = STEPS[i].go; if (g === 'miqat') { const m = b.querySelector<HTMLDetailsElement>('.miqats')!; m.open = true; m.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } else { this.following = true; this.o.go(g); } });
    const t = b.querySelector<HTMLButtonElement>('.times'); if (t) { const N = +t.dataset.n!, put = () => { t.innerHTML = `${'<i></i>'.repeat(N)}<span>${this.said >= N ? x('Said three times', 'قلته ثلاث مرات') : x(`Said ${this.said} of ${N}. Press after each time`, `قلته ${this.said} من ${N}. اضغط بعد كل مرة`)}</span>`; t.querySelectorAll('i').forEach((e, k) => e.classList.toggle('on', k < this.said)); }; t.onclick = () => { this.said = this.said >= N ? 0 : this.said + 1; put(); }; put(); }
    if (STEPS[i].count) { this.tally = document.createElement('div'); this.tally.className = 'tally'; this.box.append(this.tally); this.count(); }
    const foot = document.createElement('footer'); foot.innerHTML = `<button type="button" class="p" aria-label="${x('Previous step', 'الخطوة السابقة')}"${i ? '' : ' disabled'}>${icon('prev', 'flip')}</button><button type="button" class="n"></button>`; foot.querySelector<HTMLButtonElement>('.p')!.onclick = () => this.set(i - 1); foot.querySelector<HTMLButtonElement>('.n')!.onclick = () => this.finish(); this.box.append(foot); this.nextB(foot);
  }
  /** the button at the foot turns green once every point is ticked, and always says where it leads */
  private nextB(foot: HTMLElement) { const [a, n] = this.left(this.i), b = foot.querySelector<HTMLButtonElement>('.n')!; b.classList.toggle('main', a === n); b.innerHTML = `<span><small>${this.i === 7 ? x('Finish', 'إنهاء') : x('Next', 'التالي')}</small><b>${this.i === 7 ? x('Back to all steps', 'العودة إلى كل الخطوات') : stepName(this.i + 1)}</b></span>${icon('next', 'flip')}`; }
  /** numbered points that can be ticked, with the number or with the text */
  private checks(pre: string, then: () => void) { const put = (b: HTMLButtonElement) => { const v = this.ticks.has(pre + b.dataset.k); b.setAttribute('aria-pressed', String(v)); b.innerHTML = v ? icon('check') : b.dataset.no!; b.closest('li')!.classList.toggle('ok', v); }; this.body.querySelectorAll<HTMLButtonElement>('.tick').forEach(b => { b.dataset.no = b.textContent!; const f = () => { const k = pre + b.dataset.k; if (!this.ticks.delete(k)) this.ticks.add(k); put(b); this.save(); then(); }; b.onclick = f; const p = b.parentElement!.querySelector<HTMLElement>('div>p')!; p.onclick = () => { if (!getSelection()?.toString()) f(); }; put(b); }); }
  private count() {
    const c = STEPS[this.i].count, t = this.tally; if (!c || !t) return; const n = this.n[c] ?? 0, set = (v: number) => { this.n[c] = Math.max(0, Math.min(7, v)); this.said = 0; this.count(); this.save(); }; t.innerHTML = `<div><span>${x(c === 'rounds' ? 'My rounds' : 'My trips', 'أشواطي')} <b>${x(`${n} of 7`, `${n} من 7`)}</b></span><div class="seven" aria-hidden="true">${[...Array(7).keys()].map(j => `<i><u${j < n ? ' style="width:100%"' : ''}></u></i>`).join('')}</div></div><button type="button" aria-label="${x('One less', 'أنقص واحدًا')}"${n ? '' : ' disabled'}>${icon('minus')}</button><button type="button" class="plus"${n === 7 ? ' disabled' : ''}>${icon(n === 7 ? 'check' : 'plus')}<span>${n === 7 ? x('Complete', 'اكتملت') : c === 'rounds' ? x('Round done', 'أتممت شوطًا') : x('Trip done', 'أتممت شوطًا')}</span></button>`;
    const [m, p] = t.querySelectorAll('button'); m.onclick = () => { set(n - 1); t.querySelector<HTMLElement>('button:not(:disabled)')?.focus(); }; p.onclick = () => { set(n + 1); navigator.vibrate?.(n === 6 ? [60, 60, 60] : 30); t.querySelector<HTMLElement>('.plus:not(:disabled)')?.focus(); };
  }
  private ready() { this.body.innerHTML = `<h3 tabindex="-1">${x('Before you travel', 'قبل السفر')}</h3><p class="lead">${x('Tick what you have ready.', 'ضع علامة على ما جهّزته.')}</p><ol class="acts">${readyHTML(false)}</ol><button type="button" class="main on1">${x('Go to step 1', 'اذهب إلى الخطوة الأولى')}</button>`; this.checks('r.', () => { }); this.on('.on1', () => this.set(0)); }
  private ask() { this.body.innerHTML = `<h3 tabindex="-1">${x('If something happens', 'إذا حدث لك شيء')}</h3><p class="lead">${x('Short answers with their sources. For your own case, ask a scholar.', 'أجوبة مختصرة مع مصادرها. وفي حالتك الخاصة اسأل أهل العلم.')}</p>` + [-1, 0, 1, 2, 3, 4, 5, 6, 7].map(i => { const q = asks(i); return q.length ? `<h4>${i < 0 ? x('The whole ʿumrah', 'العمرة عمومًا') : stepName(i)}</h4>${q.map(v => askHTML(v, false)).join('')}` : ''; }).join(''); }
  print() { let e = document.querySelector('#guideprint'); if (!e) { e = document.createElement('div'); e.id = 'guideprint'; document.body.append(e); } e.innerHTML = `<h2>${x('How to perform ʿumrah', 'مناسك العمرة خطوة بخطوة')}</h2><p>${NOTE()}</p><section><h3>${x('Before you travel', 'قبل السفر')}</h3><ol class="acts">${readyHTML(true)}</ol></section>` + STEPS.map((_, i) => `<section><p class="no">${x('Step', 'الخطوة')} ${i + 1}</p>${stepHTML(i, true)}</section>`).join('') + `<section><h3>${x('The whole ʿumrah', 'العمرة عمومًا')}</h3>${asks(-1).map(q => askHTML(q, true)).join('')}</section>`; print(); }
}
const readyHTML = (full: boolean) => READY.map((r, k) => `<li>${full ? '' : `<button type="button" class="tick" data-k="${k}" aria-label="${x(`Ready: ${k + 1}`, `جاهز: ${k + 1}`)}">${k + 1}</button>`}<div><p><b>${two(r.t)}</b></p>${r.d ? `<p class="add">${two(r.d)}</p>` : ''}${r.src ? `<ul class="src">${links([r.src], full)}</ul>` : ''}</div></li>`).join('');
