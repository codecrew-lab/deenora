// Quran: surah directory, juz, bookmarks, reader with translation, recitation and honest progress.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate } from '../core/time.js';
import { bookmarkButton, loader, notice, emptyState, copyText, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, barChart, lastDays, dowName } from '../core/widgets.js';
import { weekday } from '../core/time.js';
import { barLine } from '../core/dom.js';
import * as Q from '../services/quran.js';
import { quranOn } from '../services/metrics.js';
import { go } from '../core/nav.js';

export function logAyahs(n) { const k = todayKey(); update((s) => { s.quran.log[k] = Math.max(0, (s.quran.log[k] || 0) + n); if (!s.quran.log[k]) delete s.quran.log[k]; }); }

let audio = null;
function stopAudio() { if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio = null; } }

async function reader(kind, n, jump) {
  const page = h('div', { class: 'page reader' }, loader());
  let ayahs, meta, trName = '';
  const tr = Q.edition(state.prefs.translation).id;
  const load = async () => {
    clear(page).append(loader());
    try {
      if (kind === 'surah') { const s = await Q.getSurah(n, tr); meta = s.meta; trName = s.translationName; ayahs = s.ayahs.map((a) => ({ ...a, surah: n, surahName: meta.englishName })); } else ayahs = await Q.getJuz(n, tr);
    } catch { clear(page).append(h('div', { class: 'card' }, h('div', { class: 'empty' }, icon('cloud'), h('h3', {}, t('quran.failed')), h('p', {}, t('quran.failedText')), h('button', { class: 'btn', onclick: load }, t('common.retry')), h('a', { href: '#/quran' }, t('quran.back'))))); return; }
    paint();
  };
  const rows = new Map();
  let playing = -1;
  const mark = (i) => { rows.forEach((el, j) => { el.classList.toggle('hl', j === i); const b = el.querySelector('.play'); if (b) { clear(b).append(icon(j === i ? 'pause' : 'play', 'sm')); b.setAttribute('aria-label', t(j === i ? 'quran.pause' : 'quran.play', { a: ayahs[j].n })); } }); };
  function play(i) {
    if (playing === i) { stopAudio(); playing = -1; mark(-1); return; }
    stopAudio();
    if (!ayahs[i]) { playing = -1; mark(-1); return; }
    playing = i; mark(i);
    audio = new Audio(Q.audioURL(ayahs[i].global));
    audio.onended = () => { playing = -1; play(i + 1); rows.get(i + 1)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    audio.onerror = () => { playing = -1; mark(-1); toast(t('quran.audioFailed')); };
    audio.play().catch(() => {});
  }
  function saveLast(a) { update((s) => { s.quran.last = { s: a.surah, a: a.n, name: a.surahName, at: Date.now() }; s.quran.recent = [{ s: a.surah, name: a.surahName, a: a.n, at: Date.now() }, ...s.quran.recent.filter((x) => x.s !== a.surah)].slice(0, 8); }); }
  // Marks everything up to this ayah read; only ayahs not already counted in this sitting are added.
  let countedTo = -1;
  function markRead(i) {
    const add = i - countedTo;
    if (add <= 0) { saveLast(ayahs[i]); toast(t('quran.placeSaved')); return; }
    const start = countedTo < 0 && startIndex > 0 ? startIndex : countedTo + 1, count = Math.max(1, i - start + 1), prev = countedTo;
    const last = state.quran.last;
    countedTo = i; logAyahs(count); saveLast(ayahs[i]);
    toast(t('quran.logged', { n: count }), { action: t('common.undo'), onAction: () => { logAyahs(-count); countedTo = prev; update((s) => { s.quran.last = last; }); } });
  }
  let startIndex = 0;
  function paint() {
    rows.clear(); clear(page);
    startIndex = Math.max(0, ayahs.findIndex((a) => a.n === jump && kind === 'surah'));
    page.append(h('div', { class: 'reader-bar glass glass-live' }, h('a', { class: 'btn icon ghost sm', href: '#/quran', 'aria-label': t('quran.back') }, icon('chevL', 'sm flip-rtl')),
      h('b', { style: { flex: 1, textAlign: 'center' } }, kind === 'surah' ? `${num(n)}. ${meta.englishName}` : t('quran.juzN', { n })),
      h('a', { class: 'btn icon ghost sm', href: '#/quran/book/' + ayahs[startIndex].page, 'aria-label': t('mushaf.open'), title: t('mushaf.open') }, icon('quran', 'sm')),
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('quran.smaller'), onclick: () => size(-0.1) }, 'A−'), h('button', { class: 'btn icon ghost sm', 'aria-label': t('quran.larger'), onclick: () => size(0.1) }, 'A+')),
      h('label', { class: 'field', style: { margin: '12px 0' } }, h('span', {}, t('set.translation')), h('select', { class: 'select', onchange: (e) => { update((s) => { s.prefs.translation = e.target.value; }); stopAudio(); go(`quran/${kind === 'juz' ? 'juz/' : ''}${n}?r=${Date.now()}`); } }, Q.TRANSLATIONS.map((x) => h('option', { value: x.id, selected: x.id === tr }, x.name)))),
      kind === 'surah' && h('div', { class: 'card rose reader-head' }, h('div', { class: 'ar-title', lang: 'ar' }, meta.name), h('h1', { class: 'display', style: { fontSize: '1.7rem', margin: '4px 0' } }, meta.englishName), h('p', { class: 'muted' }, `${meta.englishNameTranslation} · ${t('quran.ayahs', { n: meta.numberOfAyahs })} · ${t('quran.' + meta.revelationType.toLowerCase())}`)));
    ayahs.forEach((a, i) => {
      const { basmala, text } = Q.splitBasmala(a.surah, a.n, a.ar);
      if (kind === 'juz' && (i === 0 || ayahs[i - 1].surah !== a.surah)) page.append(h('h2', { class: 'display', style: { textAlign: 'center', margin: '28px 0 8px' } }, a.surahName));
      if (basmala) page.append(h('p', { class: 'basmala', lang: 'ar' }, basmala));
      const isB = () => state.quran.bookmarks.some((b) => b.s === a.surah && b.a === a.n);
      const el = h('div', { class: 'ayah', id: `a${a.surah}-${a.n}` }, h('div', { class: 'ayah-tools' }, h('span', { class: 'ayah-no num' }, `${a.surah}:${a.n}`),
        h('button', { class: 'btn icon ghost sm play', 'aria-label': t('quran.play', { a: a.n }), onclick: () => play(i) }, icon('play', 'sm')),
        bookmarkButton({ on: isB(), label: t('quran.bookmark', { a: `${a.surah}:${a.n}` }), onToggle: (on) => update((s) => { s.quran.bookmarks = s.quran.bookmarks.filter((b) => !(b.s === a.surah && b.a === a.n)); if (on) s.quran.bookmarks.unshift({ s: a.surah, a: a.n, name: a.surahName, at: Date.now() }); }) }),
        h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.copy'), onclick: () => copyText(`${text}\n\n${a.tr}\n\n(${a.surah}:${a.n})`) }, icon('copy', 'sm')),
        h('button', { class: 'btn sm', onclick: () => markRead(i) }, icon('check', 'sm'), t('quran.readTo'))),
        h('p', { class: 'quran-ar', lang: 'ar' }, text), h('p', { class: 'tr', dir: 'ltr', }, a.tr));
      rows.set(i, el); page.append(el);
    });
    const next = kind === 'surah' ? (n < 114 ? 'quran/' + (n + 1) : null) : n < 30 ? 'quran/juz/' + (n + 1) : null;
    page.append(h('div', { class: 'hstack between', style: { marginTop: '24px' } }, h('small', { class: 'faint' }, t('quran.credit', { t: Q.edition(tr).name })), next && h('a', { class: 'btn', href: '#/' + next }, t(kind === 'surah' ? 'quran.nextSurah' : 'quran.nextJuz'), icon('chevR', 'sm flip-rtl'))));
    if (kind === 'surah') { const a = ayahs[startIndex]; if (!state.quran.last || state.quran.last.s !== n) saveLast(a); if (startIndex > 0) setTimeout(() => rows.get(startIndex)?.scrollIntoView({ block: 'start' }), 80); }
  }
  const size = (d) => { update((s) => { s.prefs.arabicScale = Math.min(1.8, Math.max(0.7, +(s.prefs.arabicScale + d).toFixed(1))); }); document.documentElement.style.setProperty('--arabic-scale', state.prefs.arabicScale); };
  await load();
  return { el: page, destroy: stopAudio };
}

export async function render({ params, query }) {
  if (params[0] === 'book') return (await import('./book.js')).book(+params[1] || state.quran.page || 1);
  if (params[0] === 'juz' && +params[1] >= 1 && +params[1] <= 30) return reader('juz', +params[1]);
  if (+params[0] >= 1 && +params[0] <= 114) return reader('surah', +params[0], +(query.get('a') || 1));
  let tab = 'surahs', surahs = null, q = '';
  const body = h('div');
  const input = h('input', { class: 'input', type: 'search', placeholder: t('quran.searchPh'), 'aria-label': t('quran.searchPh'), oninput: () => { q = input.value.trim().toLowerCase(); tab = 'surahs'; draw(); } });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const simple = (s) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '');
  function draw() {
    clear(tabs).append(...['surahs', 'juz', 'bookmarks', 'recent'].map((k) => h('button', { role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; draw(); } }, t('quran.tab.' + k))));
    clear(body);
    if (tab === 'juz') body.append(h('div', { class: 'cat-grid' }, Q.JUZ_STARTS.map((s, i) => h('a', { class: 'cat-tile', href: '#/quran/juz/' + (i + 1) }, t('quran.juzN', { n: i + 1 }), h('small', {}, s)))));
    else if (tab === 'bookmarks') { const pm = state.quran.pageMarks; if (pm.length) body.append(h('div', { class: 'card rows', style: { marginBottom: '14px' } }, pm.map((n) => h('a', { class: 'row', href: '#/quran/book/' + n }, icon('quran'), h('span', { class: 'grow' }, t('mushaf.page', { n })))))); if (state.quran.bookmarks.length || !pm.length) body.append(state.quran.bookmarks.length ? h('div', { class: 'card rows' }, state.quran.bookmarks.map((b) => h('a', { class: 'row', href: `#/quran/${b.s}?a=${b.a}` }, icon('bookmark'), h('span', { class: 'grow' }, `${b.name} ${b.s}:${b.a}`), h('small', { class: 'faint' }, new Date(b.at).toLocaleDateString())))) : emptyState('bookmark', t('quran.noBookmarks'), t('quran.noBookmarksText'))); }
    else if (tab === 'recent') body.append(state.quran.recent.length ? h('div', { class: 'card rows' }, state.quran.recent.map((b) => h('a', { class: 'row', href: `#/quran/${b.s}?a=${b.a}` }, icon('clock'), h('span', { class: 'grow' }, `${b.name} ${b.s}:${b.a}`)))) : emptyState('quran', t('quran.noRecent'), ''));
    else if (!surahs) body.append(loader());
    else if (surahs === 'fail') body.append(notice(t('quran.failedText'), 'warn'), h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: load }, t('common.retry')));
    else {
      const f = surahs.filter((s) => !q || String(s.number) === q || simple(s.englishName).includes(simple(q)) || s.englishNameTranslation.toLowerCase().includes(q) || s.name.normalize('NFD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').includes(q));
      body.append(f.length ? h('div', { class: 'grid g2', style: { gap: '0 24px' } }, f.map((s) => h('a', { class: 'surah-row', href: '#/quran/' + s.number }, h('span', { class: 'surah-no' }, h('span', { class: 'num' }, num(s.number))), h('span', {}, h('b', {}, s.englishName), h('small', { class: 'muted', style: { display: 'block' } }, `${s.englishNameTranslation} · ${t('quran.ayahs', { n: s.numberOfAyahs })}`)), h('span', { class: 'ar-name', lang: 'ar' }, s.name)))) : emptyState('search', t('search.none'), ''));
    }
  }
  function load() { surahs = null; draw(); Q.listSurahs().then((s) => { surahs = s; }).catch(() => { surahs = 'fail'; }).finally(draw); }
  load();
  const goal = live(() => { const n = quranOn(todayKey()), g = state.prefs.goals.quranAyahs; return [cardTitle(t('quran.today')), h('p', { style: { marginBottom: '10px' } }, t('quran.goalLine', { a: n, b: g })), barLine(n / g), h('div', { style: { marginTop: '14px' } }, barChart(lastDays(7).map((k) => ({ label: dowName(weekday(k)), value: state.quran.log[k] ?? null })), { goal: g, label: t('quran.today'), height: 110 }))]; }, 'section', { class: 'card' });
  const last = state.quran.last;
  return h('div', { class: 'page' }, pageHead(t('nav.quran'), t('quran.sub'), h('a', { class: 'btn primary', href: '#/quran/book' }, icon('quran', 'sm'), state.quran.page ? `${t('mushaf.title')} · ${t('mushaf.page', { n: state.quran.page })}` : t('mushaf.open'))),
    h('div', { class: 'grid g2', style: { marginBottom: '20px' } }, h('section', { class: 'card rose' }, cardTitle(t('quran.continue')), last ? [h('div', { class: 'display', style: { fontSize: '1.9rem' } }, last.name), h('p', { class: 'muted', style: { margin: '6px 0 16px' } }, t('quran.atAyah', { a: last.a }), last.at ? ` · ${fmtDate(new Date(last.at).toISOString().slice(0, 10), { day: 'numeric', month: 'short' })}` : ''), h('a', { class: 'btn primary', href: `#/quran/${last.s}?a=${last.a}` }, t('quran.resume'))] : [h('p', { class: 'muted', style: { marginBottom: '16px' } }, t('quran.startText')), h('a', { class: 'btn primary', href: '#/quran/1' }, t('quran.start'))]), goal),
    h('div', { class: 'search-box', style: { marginBottom: '14px' } }, icon('search'), input), tabs, body);
}
