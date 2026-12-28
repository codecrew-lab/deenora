// Quran: surah directory, juz, bookmarks, reader with translation, recitation and honest progress.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate } from '../core/time.js';
import { bookmarkButton, loader, notice, emptyState, copyText, toast } from '../core/ui.js';
import { pageHead, cardTitle, switchEl, barChart, lastDays, dowName } from '../core/widgets.js';
import { weekday } from '../core/time.js';
import { barLine } from '../core/dom.js';
import * as Q from '../services/quran.js';
import { quranOn } from '../services/metrics.js';
import { go } from '../core/nav.js';
import { logAyahs, opened } from '../services/readsession.js';
import { verseNodes, endMark, surahHead } from './mushaf.js';
import { readOptions, quietBar } from './readoptions.js';


const HINT = 'deenora:verseHint';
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
  const listenB = h('button', { class: 'btn icon ghost', onclick: () => (playing >= 0 ? play(playing) : play(openAt >= 0 ? openAt : firstSeen())) });
  const mark = (i) => { rows.forEach((el, j) => el.classList.toggle('hl', j === i)); clear(listenB).append(icon(i >= 0 ? 'pause' : 'play')); listenB.setAttribute('aria-label', t(i >= 0 ? 'mushaf.stop' : 'quran.listen')); if (openAt >= 0) tools(openAt); };
  /** The first verse in view, so listening starts where the reader is */
  const firstSeen = () => { for (const [i, el] of rows) if (el.getBoundingClientRect().bottom > 120) return i; return 0; };
  // A verse shows its tools only when it is tapped; one at a time
  let openAt = -1;
  function tools(i) {
    const a = ayahs[i], el = rows.get(i), old = el.querySelector('.ayah-tools');
    const isB = state.quran.bookmarks.some((b) => b.s === a.surah && b.a === a.n), { text } = Q.splitBasmala(a.surah, a.n, a.ar);
    const bar = h('div', { class: 'ayah-tools' }, h('button', { class: 'btn sm play', 'aria-label': t(playing === i ? 'quran.pause' : 'quran.play', { a: a.n }), onclick: () => play(i) }, icon(playing === i ? 'pause' : 'play', 'sm'), t(playing === i ? 'quran.pause' : 'quran.listenShort')),
      h('button', { class: 'btn sm', onclick: () => { markRead(i); close(); } }, icon('check', 'sm'), t('quran.readTo')), h('span', { class: 'grow' }),
      bookmarkButton({ on: isB, label: t('quran.bookmark', { a: `${a.surah}:${a.n}` }), onToggle: (on) => { update((s) => { s.quran.bookmarks = s.quran.bookmarks.filter((b) => !(b.s === a.surah && b.a === a.n)); if (on) s.quran.bookmarks.unshift({ s: a.surah, a: a.n, name: a.surahName, at: Date.now() }); }); el.classList.toggle('marked', on); } }),
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.copy'), onclick: () => copyText(`${text}\n\n${a.tr}\n\n(${a.surah}:${a.n})`) }, icon('copy', 'sm')));
    if (old) { const had = old.contains(document.activeElement) && document.activeElement.classList.contains('play'); old.replaceWith(bar); if (had) bar.querySelector('.play').focus(); } else el.append(bar);
  }
  function close() { if (openAt < 0) return; const el = rows.get(openAt); el?.classList.remove('open'); el?.querySelector('.ayah-tools')?.remove(); el?.querySelector('.ayah-more').setAttribute('aria-expanded', 'false'); openAt = -1; }
  function toggle(i) { const same = openAt === i; close(); if (same) return; openAt = i; const el = rows.get(i); el.classList.add('open'); el.querySelector('.ayah-more').setAttribute('aria-expanded', 'true'); tools(i); if (!localStorage.getItem(HINT)) { try { localStorage.setItem(HINT, '1'); } catch { /* full */ } page.querySelector('.tap-hint')?.remove(); } }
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
  let startIndex = 0, unquiet = null;
  function paint() {
    opened({ name: kind === 'surah' ? meta.englishName : t('quran.juzN', { n }) });
    rows.clear(); clear(page);
    startIndex = Math.max(0, ayahs.findIndex((a) => a.n === jump && kind === 'surah'));
    openAt = -1;
    page.classList.toggle('no-tr', !state.prefs.readEnglish);
    const bar = h('div', { class: 'reader-bar' }, h('a', { class: 'btn icon ghost', href: '#/quran', 'aria-label': t('quran.back') }, icon('chevL')),
      h('b', {}, kind === 'surah' ? meta.englishName : t('quran.juzN', { n })), listenB, h('button', { class: 'btn icon ghost aa', 'aria-label': t('room.options'), onclick: options }, 'Aa'));
    unquiet?.(); unquiet = quietBar(bar); mark(-1);
    page.append(...[bar,
      kind === 'surah' && surahHead({ n, ar: meta.name, en: meta.englishName, meaning: meta.englishNameTranslation, type: meta.revelationType, count: meta.numberOfAyahs }, true),
      !localStorage.getItem(HINT) && h('p', { class: 'tap-hint' }, t('quran.tapHint'))].filter(Boolean));
    ayahs.forEach((a, i) => {
      const { basmala, text } = Q.splitBasmala(a.surah, a.n, a.ar);
      if (kind === 'juz' && (i === 0 || ayahs[i - 1].surah !== a.surah)) page.append(surahHead(a.head));
      if (basmala) page.append(h('p', { class: 'basmala', lang: 'ar' }, basmala));
      const saved = state.quran.bookmarks.some((b) => b.s === a.surah && b.a === a.n);
      const el = h('div', { class: 'ayah' + (saved ? ' marked' : ''), id: `a${a.surah}-${a.n}`, onclick: (e) => { if (!e.target.closest('button, a') && !String(getSelection())) toggle(i); } },
        h('p', { class: 'quran-ar', lang: 'ar' }, verseNodes(text), endMark(a.n)), h('p', { class: 'tr', dir: 'ltr', dataset: { n: a.n } }, a.tr),
        h('button', { class: 'ayah-more', 'aria-expanded': 'false', onclick: () => toggle(i) }, t('quran.more', { a: `${a.surah}:${a.n}` })));
      rows.set(i, el); page.append(el);
    });
    const next = kind === 'surah' ? (n < 114 ? 'quran/' + (n + 1) : null) : n < 30 ? 'quran/juz/' + (n + 1) : null;
    page.append(h('div', { class: 'reader-end' }, h('button', { class: 'btn primary', onclick: () => markRead(ayahs.length - 1) }, icon('check', 'sm'), t(kind === 'surah' ? 'quran.finished' : 'quran.finishedJuz')), next && h('a', { class: 'btn', href: '#/' + next }, t(kind === 'surah' ? 'quran.nextSurah' : 'quran.nextJuz'), icon('chevR', 'sm flip-rtl'))));
    if (kind === 'surah') { const a = ayahs[startIndex]; if (!state.quran.last || state.quran.last.s !== n) saveLast(a); if (startIndex > 0) setTimeout(() => rows.get(startIndex)?.scrollIntoView({ block: 'start' }), 80); }
  }
  const options = () => { const at = ayahs[firstSeen()]; readOptions({ rows: [() => h('div', { class: 'ro-row' }, h('span', { class: 'grow' }, t('room.english')), switchEl(state.prefs.readEnglish, t('room.english'), (on) => { update((s) => { s.prefs.readEnglish = on; }); page.classList.toggle('no-tr', !on); }))], swap: { href: '#/quran/book/' + at.page, label: t('mushaf.open') } }); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) { if (openAt >= 0) close(); else go('quran'); } };
  document.addEventListener('keydown', onKey);
  await load();
  return { el: page, destroy: () => { stopAudio(); unquiet?.(); document.removeEventListener('keydown', onKey); } };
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
    if (tab === 'juz') body.append(h('div', { class: 'juz-grid' }, Q.JUZ_STARTS.map((s, i) => h('a', { class: 'cat-tile', href: '#/quran/juz/' + (i + 1) }, t('quran.juzN', { n: i + 1 }), h('small', {}, s)))));
    else if (tab === 'bookmarks') { const pm = state.quran.pageMarks; if (pm.length) body.append(h('div', { class: 'card rows', style: { marginBottom: '14px' } }, pm.map((n) => h('a', { class: 'row', href: '#/quran/book/' + n }, icon('quran'), h('span', { class: 'grow' }, t('mushaf.page', { n })))))); if (state.quran.bookmarks.length || !pm.length) body.append(state.quran.bookmarks.length ? h('div', { class: 'card rows' }, state.quran.bookmarks.map((b) => h('a', { class: 'row', href: `#/quran/${b.s}?a=${b.a}` }, icon('bookmark'), h('span', { class: 'grow' }, `${b.name} ${b.s}:${b.a}`), h('small', { class: 'faint' }, new Date(b.at).toLocaleDateString())))) : emptyState('bookmark', t('quran.noBookmarks'), t('quran.noBookmarksText'))); }
    else if (tab === 'recent') body.append(h('section', { class: 'card', style: { marginBottom: '14px' } }, cardTitle(t('quran.week')), barChart(lastDays(7).map((k) => ({ label: dowName(weekday(k)), value: state.quran.log[k] ?? null })), { goal: state.prefs.goals.quranAyahs, label: t('quran.week'), height: 110 })), state.quran.recent.length ? h('div', { class: 'card rows' }, state.quran.recent.map((b) => h('a', { class: 'row', href: `#/quran/${b.s}?a=${b.a}` }, icon('clock'), h('span', { class: 'grow' }, `${b.name} ${b.s}:${b.a}`)))) : emptyState('quran', t('quran.noRecent'), ''));
    else if (!surahs) body.append(loader());
    else if (surahs === 'fail') body.append(notice(t('quran.failedText'), 'warn'), h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: load }, t('common.retry')));
    else {
      const f = surahs.filter((s) => !q || String(s.number) === q || simple(s.englishName).includes(simple(q)) || s.englishNameTranslation.toLowerCase().includes(q) || s.name.normalize('NFD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').includes(q));
      body.append(f.length ? h('div', { class: 'grid g2', style: { gap: '0 24px' } }, f.map((s) => h('a', { class: 'surah-row', href: '#/quran/' + s.number }, h('span', { class: 'surah-no' }, h('span', { class: 'num' }, num(s.number))), h('span', {}, h('b', {}, s.englishName), h('small', { class: 'muted', style: { display: 'block' } }, `${s.englishNameTranslation} · ${t('quran.ayahs', { n: s.numberOfAyahs })}`)), h('span', { class: 'ar-name', lang: 'ar' }, s.name)))) : emptyState('search', t('search.none'), ''));
    }
  }
  function load() { surahs = null; draw(); Q.listSurahs().then((s) => { surahs = s; }).catch(() => { surahs = 'fail'; }).finally(draw); }
  load();
  const read = quranOn(todayKey()), aim = state.prefs.goals.quranAyahs;
  const last = state.quran.last;
  return h('div', { class: 'page quran-home' }, pageHead(t('nav.quran'), t('quran.sub')),
    h('section', { class: 'card rose q-continue' }, h('div', { class: 'grow' }, h('p', { class: 'eyebrow' }, t(last ? 'quran.continue' : 'quran.begin')), h('h2', {}, last ? last.name : 'Al-Fatihah'), h('p', { class: 'muted' }, last ? t('quran.atAyah', { a: last.a }) : t('quran.startText'))),
      h('div', { class: 'q-go' }, h('a', { class: 'btn primary lg', href: last ? `#/quran/${last.s}?a=${last.a}` : '#/quran/1' }, t(last ? 'quran.resume' : 'quran.start')), h('a', { class: 'btn lg', href: '#/quran/book' }, icon('quran', 'sm'), state.quran.page ? t('mushaf.bookAt', { n: state.quran.page }) : t('mushaf.open'))),
      h('div', { class: 'q-today' }, h('span', {}, t('quran.goalToday', { a: read, b: aim })), barLine(read / aim))),
    h('div', { class: 'search-box', style: { marginBottom: '14px' } }, icon('search'), input), tabs, body);
}
