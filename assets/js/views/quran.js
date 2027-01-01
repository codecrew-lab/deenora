// Al-Quran: the front page. The reader itself is in reader.js.
import { h } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { state } from '../core/store.js';
import { pageHead } from '../core/widgets.js';
import * as Q from '../services/quran.js';
import { todayKey } from '../core/time.js';
import { quranOn } from '../services/metrics.js';
import { quranIndex, placeHref } from './quranindex.js';

export async function render({ params, query }) {
  await Q.meta();
  const [a, b] = params, n = (x, max) => Math.min(max, Math.max(1, Math.round(+x || 1)));
  let g = 0;
  if (a === 'juz') g = Q.juzSpan(n(b, 30))[0]; else if (a === 'page' || a === 'book') g = Q.pageSpan(n(b, 604))[0]; else if (a === 'hizb') g = Q.quarterSpan((n(b, 60) - 1) * 4 + 1)[0];
  else if (+a >= 1 && +a <= 114) g = Q.gid(+a, n(query.get('a'), Q.surah(+a).count));
  if (g) return (await import('./reader.js')).reader(g, a === 'juz' || a === 'page' || a === 'book' || a === 'hizb' || query.has('a'));
  const l = state.quran.last, today = quranOn(todayKey());
  return h('div', { class: 'page' }, pageHead(t('nav.quran'), t('quran.sub'), h('a', { class: 'btn', href: '#/downloads' }, t('nav.downloads'))),
    h('section', { class: 'card q-continue', style: { marginBottom: '20px' } }, h('div', {}, h('p', { class: 'eyebrow' }, t(l ? 'quran.continue' : 'quran.start')), h('h2', {}, l ? Q.surah(l.s).en : Q.surah(1).en), h('p', {}, l ? `${t('quran.atAyah', { a: l.a })} · ${t('mushaf.page', { n: Q.pageAt(Q.gid(l.s, l.a)) })}` : t('quran.startText'), today ? ` · ${t('quran.readToday', { n: today })}` : '')), h('a', { class: 'btn', href: l ? placeHref(Q.gid(l.s, l.a)) : '#/quran/1' }, t(l ? 'quran.resume' : 'quran.start'))),
    quranIndex((x) => { location.hash = placeHref(x); }));
}
