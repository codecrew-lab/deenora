// Interface text. DEENORA's interface is English only (product rule); Arabic appears solely as original
// Quran, dua and dhikr text. Strings stay in one dictionary so wording is easy to review.
import en from '../i18n/en.js';

export const LANGS = [{ code: 'en', name: 'English', native: 'English', dir: 'ltr', ready: true }];

const dicts = { en };
let current = 'en';

export async function setLang(code) {
  const meta = LANGS.find((l) => l.code === code && l.ready) || LANGS[0];
  if (!dicts[meta.code]) {
    try { dicts[meta.code] = (await import(`../i18n/${meta.code}.js`)).default; }
    catch { dicts[meta.code] = {}; }
  }
  current = meta.code;
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;
}
export const lang = () => current;
export const isRTL = () => (LANGS.find((l) => l.code === current)?.dir === 'rtl');

/** t('key', { n: 3 }) — {n} placeholders; plural forms via key.one / key.other */
export function t(key, vars) {
  let k = key;
  if (vars && typeof vars.n === 'number') {
    const form = new Intl.PluralRules(current).select(vars.n);
    const d = dicts[current] || {};
    if (d[`${key}.${form}`] || en[`${key}.${form}`]) k = `${key}.${form}`;
    else if (d[`${key}.other`] || en[`${key}.other`]) k = `${key}.other`;
  }
  let s = dicts[current]?.[k] ?? en[k] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, v) => (vars[v] != null ? (typeof vars[v] === 'number' ? num(vars[v]) : vars[v]) : ''));
  return s;
}
export const num = (n, opts) => new Intl.NumberFormat(current === 'ar' ? 'ar' : 'en', opts).format(n);
