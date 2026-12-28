// Global search across content and the user's own records. Runs on the device.
import { state } from '../core/store.js';
import { t } from '../core/i18n.js';
import { GROUPS, PRIMARY } from '../core/nav.js';
import { paused, routePaused, openItems } from '../core/pause.js';
import { ADHKAR } from '../data/adhkar.js';
import { ARTICLES } from '../data/knowledge.js';
import { searchDuas, normalise } from '../views/duas.js';
import { listSurahs } from './quran.js';

export const KINDS = ['pages', 'duas', 'quran', 'learn', 'dhikr', 'saved', 'records'];
export async function globalSearch(q) {
  const words = normalise(q).split(/\s+/).filter(Boolean);
  if (!words.length) return {};
  const hit = (...xs) => { const s = normalise(xs.filter(Boolean).join(' ')); return words.every((w) => s.includes(w)); };
  const out = Object.fromEntries(KINDS.map((k) => [k, []]));
  for (const i of [...PRIMARY, ...Object.values(GROUPS).flat(), { id: 'reminders', icon: 'bell' }, { id: 'settings', icon: 'settings' }]) if (hit(t('nav.' + i.id), i.id, t('desc.' + i.id))) out.pages.push({ icon: i.icon, title: t('nav.' + i.id), sub: routePaused(i.id) ? t('pause.short') : null, href: '#/' + i.id });
  if (!paused()) { // nothing spiritual can be reached through search in menstruation mode
  const ds = searchDuas(q);
  out.duas = ds.map((d) => ({ icon: 'duas', title: d.ti, dua: d, sub: d.src, href: '#/dua/' + d.id }));
  out.saved = ds.filter((d) => state.duas.saved.includes(d.id)).map((d) => ({ icon: 'bookmark', title: d.ti, dua: d, sub: d.src, href: '#/dua/' + d.id }));
  for (const b of state.quran.bookmarks) if (hit(b.name, `${b.s}:${b.a}`)) out.saved.push({ icon: 'bookmark', title: `${b.name} ${b.s}:${b.a}`, sub: t('nav.quran'), href: `#/quran/${b.s}?a=${b.a}` });
  const ref = q.trim().match(/^(\d{1,3}):(\d{1,3})$/);
  if (ref && +ref[1] >= 1 && +ref[1] <= 114) out.quran.push({ icon: 'quran', title: `${t('nav.quran')} ${ref[0]}`, href: `#/quran/${ref[1]}?a=${ref[2]}` });
  try { for (const s of await listSurahs()) if (hit(s.englishName, s.englishNameTranslation, s.name, String(s.number)) || normalise(s.englishName).includes(words.join(''))) out.quran.push({ icon: 'quran', title: `${s.number}. ${s.englishName}`, sub: s.englishNameTranslation, href: '#/quran/' + s.number }); } catch { /* offline and never loaded */ }
  }
  if (!paused()) for (const a of ARTICLES) if (hit(a.title, a.summary, ...a.sections.flatMap((s) => [s.h, ...s.p]))) out.learn.push({ icon: 'book', title: a.title, sub: a.summary, href: '#/learn/' + a.id });
  if (!paused()) for (const d of [...ADHKAR, ...state.dhikr.custom]) if (hit(d.tl, d.en, d.ar)) out.dhikr.push({ icon: 'dhikr', title: d.tl, ar: d.ar, sub: d.en, href: '#/dhikr', dhikr: d.id });
  const rec = (icon, title, sub, href) => { if (hit(title, sub)) out.records.push({ icon, title, sub, href }); };
  state.tasks.forEach((x) => rec('edit', x.title, x.notes || x.list, '#/tasks')); openItems(state.habits).forEach((x) => rec('check', x.name, x.cat, '#/habits')); openItems(state.goals).forEach((x) => rec('target', x.title, x.desc, '#/goals'));
  openItems(state.books).forEach((x) => rec('book', x.title, x.author, '#/reading')); state.routines.forEach((x) => rec('clock', x.name, x.items.map((i) => i.text).join(', '), '#/routines')); state.journal.forEach((x) => rec('journal', x.text.slice(0, 90), x.day, '#/mood')); if (!paused()) state.deeds.forEach((x) => rec('sparkle', x.text, x.day, '#/deeds'));
  return out;
}
