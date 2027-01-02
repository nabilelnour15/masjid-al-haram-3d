/** Arabic and English. Every text on screen is given in both languages where it is used: x('English', 'عربي'). A change of language redraws the controls at once, without loading the scene again. */
export type Lang = 'en' | 'ar'; export type Two = readonly [en: string, ar: string];
type Prefs = { lang?: Lang; big?: boolean; theme?: 'auto' | 'light' | 'dark'; seen?: boolean; hq?: boolean; auto?: boolean; pro?: boolean; who?: '' | 'm' | 'w'; /** the guide that was open last, and the kind of Hajj */ rite?: 'umrah' | 'hajj'; way?: 't' | 'q' | 'i'; /** the voice guide speaks on the way and when a step is opened */ voice?: boolean; /** after one step it goes on to the next */ flow?: boolean; rate?: number; /** the first steps have been shown or skipped */ taught?: boolean; /** the view follows the phone */ gyro?: boolean; /** ways of moving that are known by now */ did?: string[] };
export const prefs: Prefs = (() => { try { const p = JSON.parse(localStorage.getItem('ui') ?? '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; } })();
export const savePrefs = (p: Prefs) => { Object.assign(prefs, p); try { localStorage.setItem('ui', JSON.stringify(prefs)); } catch { /* a private window keeps nothing */ } };
export const I: { lang: Lang } = { lang: prefs.lang === 'ar' || prefs.lang === 'en' ? prefs.lang : /^ar\b/i.test(navigator.language) ? 'ar' : 'en' };
export const x = (en: string, ar: string) => I.lang === 'ar' ? ar : en, two = (p: Two) => p[I.lang === 'ar' ? 1 : 0], rtl = () => I.lang === 'ar';
const subs: (() => void)[] = []; export const onLang = (f: () => void) => { subs.push(f); };
const mark = () => { const h = document.documentElement; h.lang = I.lang; h.dir = rtl() ? 'rtl' : 'ltr'; document.title = x('Masjid al-Haram', 'المسجد الحرام'); };
export const setLang = (l: Lang) => { if (l === I.lang) return; I.lang = l; savePrefs({ lang: l }); mark(); for (const f of subs) f(); };
mark();
/** words that come from the scene itself, which speaks English inside */
const AR: Record<string, string> = {
  'Standing (qiyam)': 'القيام', 'Bowing (ruku)': 'الركوع', 'Rising (i\u02BFtidal)': 'الاعتدال من الركوع', 'Prostration (sujud)': 'السجود', 'Sitting between the prostrations': 'الجلوس بين السجدتين', 'Sitting (tashahhud)': 'التشهد', 'Closing greeting (taslim)': 'التسليم', 'The prayer has ended': 'انتهت الصلاة',
  'Level with the Black Stone': 'بمحاذاة الحجر الأسود', 'Passing the door of the Kaaba': 'عند باب الكعبة', 'Passing Maqam Ibrahim': 'عند مقام إبراهيم', 'Iraqi corner': 'الركن العراقي', 'Around the Hijr Ismail': 'حول حِجر إسماعيل', 'Shami corner': 'الركن الشامي', 'Rear wall of the Kaaba': 'خلف الكعبة', 'Yemeni corner': 'الركن اليماني', 'Between the Yemeni corner and the Black Stone': 'بين الركن اليماني والحجر الأسود',
  Clear: 'صافٍ', 'Scattered clouds': 'غيوم متفرقة', 'Hazy heat': 'حرّ وغبار خفيف', Overcast: 'غائم', Rain: 'ممطر', 'Dust storm': 'عاصفة ترابية',
  Auto: 'تلقائي', Tungsten: 'مصباح أصفر', Fluorescent: 'فلورسنت', Daylight: 'ضوء النهار', Cloudy: 'غائم', Shade: 'ظل', Kelvin: 'كلفن', Natural: 'طبيعي', Vivid: 'زاهٍ', Film: 'فيلم', 'Golden hour': 'الساعة الذهبية', Mono: 'أبيض وأسود', Full: 'كامل',
  Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء',
};
export const word = (en: string) => I.lang === 'ar' ? AR[en] ?? en : en;
/** how many rakʿahs, with the right Arabic form */
export const rakahs = (n: number) => x(`${n} rakʿahs`, n === 2 ? 'ركعتان' : `${n} ركعات`);
export const left = (min: number) => { const h = Math.floor(min / 60), m = min % 60; return x(`${h ? h + ' h ' : ''}${m} min`, `${h ? h + ' س ' : ''}${m} د`); };
const fmt = (l: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, { ...o, timeZone: 'UTC' });
export const hijriText = (d: Date) => rtl() ? fmt('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d) : fmt('en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d).replace(/ (AH|ERA\d)$/, ' AH');
export const dateText = (d: Date) => fmt(rtl() ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
