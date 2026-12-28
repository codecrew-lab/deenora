// Quran book mode: the 604 pages of the standard Madinah division, Arabic facing English.
// It turns like an Arabic book: the next page is on the left.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { bookmarkButton, loader, toast } from '../core/ui.js';
import { segmented } from '../core/widgets.js';
import * as Q from '../services/quran.js';
import { logAyahs, opened } from '../services/readsession.js';
import { verseNodes, endMark, surahHead, stopGuide } from './mushaf.js';

const LAST = Q.PAGES, clampPage = (p) => Math.min(LAST, Math.max(1, Math.round(p) || 1));
const counted = new Set();
let sized = false;
// pages already added to the reading log in this visit
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function book(start) {
  const wide = matchMedia('(min-width: 1000px)');
  let page = clampPage(start), goal = page, seq = 0, audio = null, playing = null, shown = [];
  const mode = () => state.prefs.bookView;
  const pair = () => wide.matches && mode() === 'arabic';
  const step = () => (pair() ? 2 : 1);
  const norm = (p) => (pair() && p % 2 === 0 ? p - 1 : p);

  const spread = h('div', { class: 'book', 'aria-live': 'polite' }, loader()), wrap = h('div', { class: 'book-wrap' }, spread);
  const input = h('input', { class: 'input num', type: 'number', min: 1, max: LAST, inputmode: 'numeric', 'aria-label': t('mushaf.goPage') });
  input.addEventListener('change', () => { if (input.value) show(+input.value); });
  const surahSel = h('select', { class: 'select', 'aria-label': t('mushaf.goSurah') }, h('option', { value: '' }, t('mushaf.goSurah')));
  Q.listSurahs().then((l) => surahSel.append(...l.map((s) => h('option', { value: s.number }, `${s.number}. ${s.englishName}`)))).catch(() => {});
  surahSel.addEventListener('change', async () => { const s = +surahSel.value; if (!s) return; try { show(await Q.pageOf(s, 1)); } catch { toast(t('quran.failedText')); } surahSel.value = ''; });
  const marks = h('span'), playBtn = h('button', { class: 'btn icon ghost', onclick: () => (playing ? stop() : playFrom(0)) });
  const slider = h('input', { type: 'range', min: 1, max: LAST, 'aria-label': t('mushaf.goPage'), oninput: () => { input.value = slider.value; }, onchange: () => show(+slider.value) });
  const nextB = h('button', { class: 'btn', onclick: () => turn(1) }, icon('chevL', 'sm'), t('mushaf.next'));
  const prevB = h('button', { class: 'btn', onclick: () => turn(-1) }, t('mushaf.prev'), icon('chevR', 'sm'));
  const readB = h('button', { class: 'btn primary', onclick: markRead }, icon('check', 'sm'), h('span', {}, ''));

  function stop() { if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio = null; } playing = null; hl(); }
  function hl() { clear(playBtn).append(icon(playing ? 'pause' : 'play')); playBtn.setAttribute('aria-label', t(playing ? 'mushaf.stop' : 'mushaf.listen')); spread.querySelectorAll('[data-g]').forEach((e) => e.classList.toggle('hl', !!playing && +e.dataset.g === playing)); }
  function playFrom(i) {
    stop(); const a = shown[i];
    if (!a) return;
    playing = a.global; hl(); audio = new Audio(Q.audioURL(a.global));
    audio.onended = async () => { if (i + 1 < shown.length) return playFrom(i + 1); if (page + step() > LAST) return stop(); stop(); if (await show(page + step())) playFrom(0); };
    audio.onerror = () => { stop(); toast(t('quran.audioFailed')); };
    audio.play().catch(() => {});
  }
  const verse = (a, cls, ...kids) => h('span', { class: 'bv ' + cls, dataset: { g: a.global }, onclick: () => (playing === a.global ? stop() : playFrom(shown.findIndex((x) => x.global === a.global))) }, kids);

  function sheet(d, lang, side) {
    const flow = h('div', { class: 'flow' }); let para = null;
    for (const a of d.ayahs) {
      const { basmala, text } = Q.splitBasmala(a.surah, a.n, a.ar);
      if (a.n === 1) { para = null; flow.append(surahHead(a.head)); if (basmala && lang === 'ar') flow.append(h('p', { class: 'bk-bas', lang: 'ar', dir: 'rtl' }, basmala)); }
      if (!para) { para = h('p', lang === 'ar' ? { class: 'bk-ar', lang: 'ar', dir: 'rtl' } : { class: 'bk-en' }); flow.append(para); }
      para.append(lang === 'ar' ? verse(a, 'v-ar', verseNodes(text), endMark(a.n)) : verse(a, 'v-en', h('sup', {}, a.n), a.tr), ' ');
    }
    return h('section', { class: `sheet ${lang === 'ar' ? 'arab' : 'en'} ${side}`, 'aria-label': `${t('mushaf.page', { n: d.page })} · ${t(lang === 'ar' ? 'mushaf.arabic' : 'mushaf.english')}` },
      h('header', {}, h('span', {}, [...new Set(d.ayahs.map((a) => a.surahName))].join(' · ')), h('span', {}, t('quran.juzN', { n: d.juz }))), h('div', { class: 'body' }, flow), h('footer', { class: 'num' }, num(d.page)));
  }
  /** Largest text that fits the page; a very full page on a small screen grows instead of shrinking the text too far. */
  function fit() {
    const target = Math.max(430, Math.min(820, innerHeight - (wide.matches ? 250 : 270)));
    spread.style.setProperty('--sheet-h', target + 'px');
    for (const s of spread.querySelectorAll('.sheet')) {
      const ar = s.classList.contains('arab'), body = s.querySelector('.body'), flow = s.querySelector('.flow'), room = target - 104;
      let lo = ar ? (wide.matches ? 17 : 19) : 13.5, hi = ar ? 34 : 19;
      const k = Math.min(1.8, Math.max(0.7, state.prefs.arabicScale || 1)); if (ar) { lo *= Math.max(1, k); hi = Math.max(lo, hi * k); }
      for (let n = 0; n < 8 && hi - lo > 0.3; n++) { const mid = (lo + hi) / 2; body.style.fontSize = mid + 'px'; if (flow.offsetHeight <= room) lo = mid; else hi = mid; }
      body.style.fontSize = lo.toFixed(1) + 'px';
    }
  }
  /** Lift the old leaf over the spine and lay the new one down. Purely visual, on copies. */
  function flip(dir, old) {
    if (calm() || !old.length || !spread.animate) return;
    const now = [...spread.querySelectorAll('.sheet')], one = now.length < 2 || !wide.matches;
    const place = (el, ref) => { el.classList.add('leaf'); el.setAttribute('aria-hidden', 'true'); Object.assign(el.style, { left: ref.offsetLeft + 'px', top: ref.offsetTop + 'px', width: ref.offsetWidth + 'px', height: ref.offsetHeight + 'px' }); spread.append(el); return el; };
    const ms = 420, up = 'cubic-bezier(.5,0,.9,.5)', down = 'cubic-bezier(.1,.5,.4,1)';
    if (one) { const l = place(old[0], now[0]); l.style.transformOrigin = dir > 0 ? 'right center' : 'left center'; l.animate([{ transform: 'rotateY(0)', opacity: 1 }, { transform: `rotateY(${dir > 0 ? 88 : -88}deg)`, opacity: 0.5 }], { duration: ms, easing: up, fill: 'forwards' }).onfinish = () => l.remove(); return; }
    // DOM order is right page, left page
    const [from, to] = dir > 0 ? [1, 0] : [0, 1], a = dir > 0 ? 90 : -90;
    const lift = place(old[from], now[from]), rest = place(old[to], now[to]);
    lift.style.transformOrigin = dir > 0 ? 'right center' : 'left center';
    lift.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${a}deg)` }], { duration: ms, easing: up, fill: 'forwards' }).onfinish = () => lift.remove();
    const land = now[to]; land.style.transformOrigin = dir > 0 ? 'left center' : 'right center'; land.classList.add('landing-leaf');
    land.animate([{ transform: `rotateY(${-a}deg)` }, { transform: 'rotateY(0)' }], { duration: ms, delay: ms, easing: down, fill: 'backwards' }).onfinish = () => { rest.remove(); land.classList.remove('landing-leaf'); };
  }

  const isMarked = () => state.quran.pageMarks.includes(page);
  function controls() {
    input.value = slider.value = page; nextB.disabled = page + step() > LAST; prevB.disabled = page <= 1;
    readB.lastChild.textContent = t(pair() ? 'mushaf.readBoth' : 'mushaf.read'); hl();
    clear(marks).append(bookmarkButton({ on: isMarked(), label: t('mushaf.mark', { n: page }), onToggle: (on) => update((s) => { s.quran.pageMarks = s.quran.pageMarks.filter((x) => x !== page); if (on) s.quran.pageMarks.unshift(page); }) }));
  }
  async function show(p, dir) {
    const mine = ++seq, to = norm(clampPage(p)), was = page; goal = to; stop();
    dir ??= to === was ? 0 : to > was ? 1 : -1;
    const need = pair() ? [to, to + 1] : [to], tr = state.prefs.translation;
    const slow = setTimeout(() => { if (mine === seq) spread.classList.add('wait'); }, 250);
    let data;
    try { data = await Promise.all(need.map((n) => Q.getPage(n, tr))); }
    catch { if (mine === seq) { page = to; controls(); clear(spread).append(h('div', { class: 'card empty', style: { gridColumn: '1 / -1' } }, icon('cloud'), h('h3', {}, t('quran.failed')), h('p', {}, t('quran.failedText')), h('button', { class: 'btn', onclick: () => show(to) }, t('common.retry')))); } return false; }
    finally { clearTimeout(slow); if (mine === seq) spread.classList.remove('wait'); }
    if (mine !== seq) return false;
    const old = [...spread.querySelectorAll('.sheet:not(.leaf)')];
    page = to; shown = data.flatMap((d) => d.ayahs);
    const both = mode() === 'both';
    spread.className = 'book' + (both || pair() ? ' two' : '');
    clear(spread).append(...(pair() ? [sheet(data[0], 'ar', 'right'), sheet(data[1], 'ar', 'left')] : both ? [sheet(data[0], 'ar', 'right'), sheet(data[0], 'en', 'left')] : [sheet(data[0], 'ar', 'right')]));
    fit(); controls(); if (dir) flip(dir, old);
    document.fonts?.load('20px "Amiri Quran"', 'بسم').then((f) => { if (f.length && mine === seq && !sized) { sized = true; fit(); } }).catch(() => {}); // first page: size again once the Quran font is in
    const a = shown[0];
    for (const d of data) opened({ name: a.surahName, page: d.page, count: d.ayahs.length });
    update((s) => { s.quran.page = page; s.quran.last = { s: a.surah, a: a.n, name: a.surahName, at: Date.now() }; }, { silent: true });
    history.replaceState(null, '', '#/quran/book/' + page);
    // Load the next page quietly once the reader has settled on this one
    setTimeout(async () => { for (let n = page + step(), i = 0; i < step(); i++, n++) if (mine === seq && n <= LAST) await Q.getPage(n, tr).catch(() => {}); }, 900);
    return true;
  }
  const turn = (d) => { const to = goal + d * step(); if (to >= 1 && to <= LAST) show(to, d); else if (d < 0 && goal > 1) show(1, d); /* from the page asked for, so quick presses all count */ };
  function markRead() {
    const pages = [...new Set(shown.map((a) => a.page))].filter((p) => !counted.has(p)), n = shown.filter((a) => pages.includes(a.page)).length;
    if (!n) { toast(t('mushaf.already')); return; }
    pages.forEach((p) => counted.add(p)); logAyahs(n);
    toast(t('quran.logged', { n }), { action: t('common.undo'), onAction: () => { pages.forEach((p) => counted.delete(p)); logAyahs(-n); } });
  }

  const onKey = (e) => { if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('.overlay')) return; if (e.key === 'ArrowLeft') turn(1); else if (e.key === 'ArrowRight') turn(-1); };
  let x0 = null, y0 = 0;
  spread.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  spread.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(dx > 0 ? 1 : -1); }, { passive: true });
  let rt; const onSize = () => { clearTimeout(rt); rt = setTimeout(fit, 120); }, onWide = () => show(page, 0);
  document.addEventListener('keydown', onKey); addEventListener('resize', onSize); wide.addEventListener('change', onWide);
  const size = (d) => { update((s) => { s.prefs.arabicScale = Math.min(1.8, Math.max(0.7, +(s.prefs.arabicScale + d).toFixed(1))); }); document.documentElement.style.setProperty('--arabic-scale', state.prefs.arabicScale); fit(); };

  const el = h('div', { class: 'page book-page' },
    h('div', { class: 'book-bar' }, h('a', { class: 'btn icon ghost', href: '#/quran', 'aria-label': t('quran.back') }, icon('chevL')), h('h1', {}, t('mushaf.title')),
      segmented([{ value: 'both', label: t('mushaf.both') }, { value: 'arabic', label: t('mushaf.arabic') }], mode(), (v) => { update((s) => { s.prefs.bookView = v; }); show(page, 0); }, t('mushaf.view')),
      h('div', { class: 'hstack', style: { gap: '4px' } }, h('button', { class: 'btn icon ghost sm', 'aria-label': t('quran.smaller'), onclick: () => size(-0.1) }, 'A−'), h('button', { class: 'btn icon ghost sm', 'aria-label': t('quran.larger'), onclick: () => size(0.1) }, 'A+'), playBtn, marks)),
    wrap, h('div', { class: 'book-nav' }, nextB, readB, prevB),
    h('div', { class: 'book-go' }, surahSel, slider, input, h('span', { class: 'muted' }, t('mushaf.of', { n: LAST }))),
    stopGuide(), h('p', { class: 'faint', style: { fontSize: '0.8rem', textAlign: 'center', marginTop: '12px' } }, t('mushaf.hint'), ' ', t('quran.credit', { t: Q.edition(state.prefs.translation).name })));
  requestAnimationFrame(() => show(page, 0));
  return { el, destroy: () => { seq++; stop(); clearTimeout(rt); document.removeEventListener('keydown', onKey); removeEventListener('resize', onSize); wide.removeEventListener('change', onWide); } };
}
