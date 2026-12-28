import { SITE } from './config';
/** Sun, moon and prayer times for Makkah. Low-precision almanac formulas (sun < 0.02 deg, moon < 0.4 deg); prayer times follow the published Umm al-Qura rules:
 *  Fajr sun 18.5 deg below the horizon, Asr at one shadow length, Isha 90 minutes after Maghrib (120 in Ramadan). */
const R = Math.PI / 180, sin = (d: number) => Math.sin(d * R), cos = (d: number) => Math.cos(d * R);
export type Day = { y: number; m: number; d: number };
export const daysJ2000 = (D: Day, h: number) => (Date.UTC(D.y, D.m - 1, D.d) - Date.UTC(2000, 0, 1, 12)) / 864e5 + (h - SITE.utcOffset) / 24;
export type Sky = { alt: number; az: number; dir: [number, number, number] };
function horizon(ra: number, dec: number, n: number): Sky { const H = 280.46062 + 360.98564737 * n + SITE.lon - ra, sa = sin(SITE.lat) * sin(dec) + cos(SITE.lat) * cos(dec) * cos(H), alt = Math.asin(sa) / R; let az = Math.atan2(-sin(H) * cos(dec), sin(dec) * cos(SITE.lat) - cos(dec) * sin(SITE.lat) * cos(H)) / R; if (az < 0) az += 360; return { alt, az, dir: [sin(az) * cos(alt), sa, -cos(az) * cos(alt)] }; }
const equ = (lam: number, bet: number, n: number) => { const e = 23.439 - 4e-7 * n; return { ra: Math.atan2(sin(lam) * cos(e) - Math.tan(bet * R) * sin(e), cos(lam)) / R, dec: Math.asin(sin(bet) * cos(e) + cos(bet) * sin(e) * sin(lam)) / R }; };
const sunLon = (n: number) => { const g = 357.529 + .98560028 * n; return 280.459 + .98564736 * n + 1.915 * sin(g) + .02 * sin(2 * g); };
export function sunAt(D: Day, h: number): Sky { const n = daysJ2000(D, h), q = equ(sunLon(n), 0, n); return horizon(q.ra, q.dec, n); }
/** moon with its lit fraction; dir towards the moon */
export function moonAt(D: Day, h: number): Sky & { lit: number } {
  const n = daysJ2000(D, h), T = n / 36525; const l = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T) + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T);
  const b = 5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T), q = equ(l, b, n); return { ...horizon(q.ra, q.dec, n), lit: (1 - cos(b) * cos(l - sunLon(n))) / 2 };
}
/** local sidereal angle in radians: turns the star field */
export const sidereal = (D: Day, h: number) => ((280.46062 + 360.98564737 * daysJ2000(D, h) + SITE.lon) % 360) * R;
const hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const hijri = (D: Day) => hijriFmt.format(new Date(Date.UTC(D.y, D.m - 1, D.d, 12))).replace(/ (AH|ERA\d)$/, ' AH');
export type PrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
export type Prayer = { key: PrayerKey; ar: string; at: number; rakah: number; iqamah: number };
/** hours (local time) of the five prayers and of sunrise. iqamah: minutes from the call to the start of the prayer (ESTIMATED: usual practice, it varies by season) */
export function prayerTimes(D: Day): { list: Prayer[]; sunrise: number; ramadan: boolean } {
  const noon = (() => { let t = 12.35; for (let i = 0; i < 4; i++) { const s = sunAt(D, t); let H = s.az > 180 ? 1 : -1; const n = daysJ2000(D, t), q = equ(sunLon(n), 0, n); H = ((280.46062 + 360.98564737 * n + SITE.lon - q.ra + 540) % 360 + 360) % 360 - 180; t -= H / 15.041; } return t; })();
  const cross = (alt: number, side: -1 | 1) => { let a = side < 0 ? noon - 12 : noon, b = side < 0 ? noon : noon + 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, up = sunAt(D, m).alt > alt; if (side < 0 ? up : !up) b = m; else a = m; } return (a + b) / 2; };
  const zen = 90 - sunAt(D, noon).alt, asr = Math.atan(1 / (1 + Math.tan(zen * R))) / R, set = cross(-.833, 1), ram = /^Ramadan/.test(hijri(D)) || hijri(D).includes('Ramadan');
  return { ramadan: ram, sunrise: cross(-.833, -1), list: [{ key: 'Fajr', ar: 'الفجر', at: cross(-18.5, -1), rakah: 2, iqamah: 25 }, { key: 'Dhuhr', ar: 'الظهر', at: noon, rakah: 4, iqamah: 20 }, { key: 'Asr', ar: 'العصر', at: cross(asr, 1), rakah: 4, iqamah: 20 }, { key: 'Maghrib', ar: 'المغرب', at: set, rakah: 3, iqamah: 10 }, { key: 'Isha', ar: 'العشاء', at: set + (ram ? 2 : 1.5), rakah: 4, iqamah: 20 }] };
}
export const hhmm = (h: number) => { const m = Math.round(((h % 24 + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const makkahNow = (): { day: Day; h: number } => { const t = new Date(Date.now() + SITE.utcOffset * 36e5); return { day: { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }, h: t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600 }; };
