import R from './data/voice.json';
import type { Clip, L } from './speech';
/** Speaks the lines of the guide. A line that was recorded (tools/voice.mjs, Google) is played from public/audio. Any other line is read by the voice of the device. If the device has no voice for the language, the line is shown for as long as it takes to read it.
 *  Nothing is ever heard before the visitor has pressed something that asks for it. */
export type Source = 'google' | 'device' | 'none';
const base = import.meta.env.BASE_URL + 'audio/';
export const SPEEDS = [1, 1.25, .75];
export class Voice {
  /** the lines that were recorded, with their length in seconds */ static made: Record<string, number> = { ...(R as { clips: Record<string, number> }).clips };
  lines: Clip[] = []; i = 0; active = false; playing = false; source: Source = 'device'; speed = 1; /** 'step': the guide reads. 'way': a word on the way */ kind: 'step' | 'way' = 'step';
  onChange: () => void = () => { }; private then: (() => void) | null = null; private run = 0; private audio: HTMLAudioElement | null = null; private timer = 0; private next3: Clip[] | null = null;
  play(lines: Clip[], kind: 'step' | 'way' = 'step', then: (() => void) | null = null, at = 0) { this.halt(); this.next3 = null; if (!lines.length) return; this.lines = lines; this.kind = kind; this.then = then; this.i = at; this.active = true; this.start(); }
  /** a word on the way waits for the one before it. Of several that wait only the newest is said */
  way(lines: Clip[]) { if (this.active && this.kind === 'way' && this.playing) this.next3 = lines; else this.play(lines, 'way'); }
  toggle() { if (!this.active) return; if (this.playing) { this.halt(); this.onChange(); } else this.start(); }
  go(d: number) { if (!this.active) return; const n = this.i + d; if (n >= this.lines.length) { this.finish(); return; } this.i = Math.max(0, n); this.start(); }
  stop() { this.halt(); this.active = false; this.lines = []; this.next3 = null; this.then = null; this.onChange(); }
  rate(v: number) { this.speed = v; if (this.playing && this.source === 'google' && this.audio) { this.audio.playbackRate = v; this.onChange(); } else if (this.playing) this.start(); else this.onChange(); }
  private halt() { this.run++; this.playing = false; clearTimeout(this.timer); this.audio?.pause(); try { speechSynthesis?.cancel(); } catch { /* no voice in this browser */ } }
  private finish() { const f = this.then, w = this.next3; this.halt(); this.next3 = null; if (w?.length) { this.play(w, 'way'); return; } this.active = false; this.lines = []; this.then = null; this.onChange(); f?.(); }
  private start() {
    this.halt(); const run = this.run, c = this.lines[this.i], on = () => run === this.run, done = () => { if (!on()) return; clearTimeout(this.timer); this.timer = window.setTimeout(() => { if (on()) this.go(1); }, (c.dua ? 900 : 320) / this.speed); }; this.playing = true;
    if (Voice.made[c.id]) { this.source = 'google'; const a = this.audio ??= new Audio(); a.onended = done; a.onerror = () => { if (on()) this.device(c, on, done); }; a.src = `${base}${c.l}/${c.id}.mp3`; a.playbackRate = this.speed; a.play().catch(e => { if (!on() || (e as Error).name === 'AbortError') return; if ((e as Error).name === 'NotAllowedError') { this.halt(); this.onChange(); } else this.device(c, on, done); }); this.onChange(); } else this.device(c, on, done);
  }
  private static pick(l: L) { try { const v = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(l)), n = (q: SpeechSynthesisVoice) => (/natural|neural|enhanced|premium/i.test(q.name) ? 4 : 0) + (/ar-(SA|EG)|en-(GB|US)/i.test(q.lang) ? 2 : 0) + (q.default ? 1 : 0); return v.sort((a, b) => n(b) - n(a))[0] ?? null; } catch { return null; } }
  private device(c: Clip, on: () => boolean, done: () => void, tried = false) {
    const v = Voice.pick(c.l); if (!v && !tried && 'speechSynthesis' in window && !speechSynthesis.getVoices().length) { this.timer = window.setTimeout(() => { if (on()) this.device(c, on, done, true); }, 700); return; } // some browsers fetch their voices only when asked
    const read = (Math.max(2.4, c.t.length * .085) * 1000) / this.speed; if (!v) { this.source = 'none'; this.timer = window.setTimeout(done, read); this.onChange(); return; }
    this.source = 'device'; const part = c.t.match(/[^.!?؟]+[.!?؟:]*/g)?.map(s => s.trim()).filter(Boolean) ?? [c.t]; let k = 0; const say = () => { if (!on()) return; if (k >= part.length) { done(); return; } const t = part[k++], u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = this.speed * (c.dua ? .8 : .95); let once = false; const f = () => { if (once) return; once = true; clearTimeout(this.timer); say(); }; u.onend = u.onerror = f; clearTimeout(this.timer); this.timer = window.setTimeout(f, (5 + t.length * .22) * 1000 / this.speed); speechSynthesis.speak(u); }; say(); this.onChange();
  }
}
