// The Quran reader: live text in one continuous scroll, with a slim band where each of the 604 pages begins.
// Pages are added above and below as the reader moves, and the verse at the top of the screen is the saved place,
// so changing the size, the view or the translation never loses it.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { modal, toast, loader, copyText, shareText, emptyState, promptDialog } from '../core/ui.js';
import { segmented, switchEl } from '../core/widgets.js';
import * as Q from '../services/quran.js';
import { P, play, onPlayer } from '../services/player.js';
import { opened } from '../services/readsession.js';
import { verseEl, release, surahHead, STOPS, canColour } from './mushaf.js';
import { quranIndex, isMarked, toggleBookmark } from './quranindex.js';
import { playOptions } from './playerbar.js';
import { LEVELS, setMarks, mark } from '../services/hifz.js';
import { keepAwake } from '../core/awake.js';
import { go } from '../core/nav.js';

const KEEP = 24; // pages kept in the document at once

export async function reader(start, exact) {
  const p = state.prefs, rd = h('div', { class: 'page rd' }), flow = h('div', { class: 'flow' }, loader()); rd.style.maxWidth = 'none';
  let ar, tj = null, tr = null, first = 0, last = 0, here = start, dead = false, sel = null, panel = null, auto = null, timer = 0, lastY = 0, hold = 0, focus = false;
  const title = h('button', { class: 'rd-title', 'aria-label': t('quran.contents'), onclick: () => contents() }), mk = h('button', { class: 'btn icon bm', onclick: () => { toast(t(toggleBookmark(here) ? 'quran.marked' : 'quran.unmarked', { v: Q.label(here) })); paintMarks(); } }, icon('bookmark'));
  const top = h('header', { class: 'rd-top' }, h('a', { class: 'btn icon', href: '#/quran', 'aria-label': t('quran.back') }, icon('chevL')), title, mk, h('button', { class: 'btn icon', 'aria-label': t('room.options'), onclick: () => options() }, icon('sliders')));
  const bot = h('footer', { class: 'rd-bot' });
  rd.append(top, flow, bot);

  // ---- Pages ----
  const vis = () => p.quranView;
  function page(n) {
    const [a, b] = Q.pageSpan(n), body = h('div', { class: 'pg-body' + (vis() === 'english' ? ' eng' : '') }), list = vis() !== 'pages'; let para = null;
    for (let g = a; g <= b; g++) {
      const r = Q.ref(g), s = Q.surah(r.s), raw = ar.get(`${r.s}:${r.a}`);
      if (r.a === 1) { para = null; body.append(surahHead(s)); const { basmala } = Q.splitBasmala(r.s, 1, raw); if (basmala && vis() !== 'english') body.append(h('p', { class: 'basmala', lang: 'ar' }, basmala)); }
      const opt = { tj: p.tajweed ? tj : null, marked: isMarked(g) };
      if (!list) { if (!para) { para = h('p', { class: 'qt', lang: 'ar' }); body.append(para); } else para.append(' '); para.append(verseEl(g, ar, opt)); continue; }
      const text = tr?.get(`${r.s}:${r.a}`);
      body.append(h('div', { class: 'vs', 'data-g': g }, vis() === 'english' ? null : h('p', { class: 'qt', lang: 'ar' }, verseEl(g, ar, opt)), text ? h('p', { class: 'tr', lang: 'en' }, h('b', {}, `${r.s}:${r.a}`), text) : vis() === 'english' ? h('p', { class: 'tr' }, h('b', {}, `${r.s}:${r.a}`), t('quran.trMissing')) : null));
    }
    return h('section', { class: 'pg', 'data-p': n, 'aria-label': t('mushaf.page', { n }) }, h('div', { class: 'pg-band' }, t('mushaf.page', { n }), h('small', {}, t('quran.juzN', { n: Q.juzAt(a) }))), body);
  }
  const addBelow = () => { if (last >= 604) return false; flow.append(page(++last)); return true; };
  /** Adding or removing above the eye must not move the text being read */
  function steady(fn) { const el = rowOf(here), y = el?.getBoundingClientRect().top; fn(); const e2 = rowOf(here); if (e2 && y != null) { const d = e2.getBoundingClientRect().top - y; if (Math.abs(d) > 0.5) { hold = Date.now() + 120; scrollBy(0, d); } } lastY = scrollY; }
  const addAbove = () => { if (first <= 1) return; steady(() => flow.prepend(page(--first))); };
  const trim = () => { const n = Q.pageAt(here); if (last - first < KEEP) return; steady(() => { while (n - first > KEEP / 2) { const e = flow.firstElementChild; release(e); e.remove(); first++; } while (last - n > KEEP / 2) { const e = flow.lastElementChild; release(e); e.remove(); last--; } }); };
  const rowOf = (g) => flow.querySelector(`[data-g="${g}"]`);
  const barH = () => (rd.classList.contains('away') ? 0 : top.offsetHeight);
  function jump(g, smooth = false) {
    const n = Q.pageAt(g);
    if (n < first || n > last || !first) { release(flow); clear(flow); first = last = n; flow.append(page(n)); addBelow(); }
    here = g; const el = rowOf(g), r = Q.ref(g), lead = r.a === 1 && vis() === 'pages' ? el.closest('.pg-body').querySelectorAll('.surah-head') : null;
    const head = lead && [...lead].reverse().find((x) => x.compareDocumentPosition(el) & 4), box = (head || (vis() === 'pages' ? el : el.closest('.vs'))).getClientRects()[0];
    hold = Date.now() + 250; scrollTo({ top: scrollY + box.top - top.offsetHeight - 14, behavior: smooth ? 'smooth' : 'instant' }); lastY = scrollY; paintTop(); if (!smooth) settle();
  }
  function firstSeen() {
    const line = top.offsetHeight + 6, pages = [...flow.children]; let lo = pages.find((x) => x.getBoundingClientRect().bottom > line + 20); if (!lo) return here;
    for (const e of lo.querySelectorAll(vis() === 'pages' ? '.v' : '.vs')) { const rs = e.getClientRects(); if (rs.length && rs[rs.length - 1].bottom > line + 14) return +e.dataset.g; }
    return lo.nextElementSibling ? Q.pageSpan(+lo.dataset.p + 1)[0] : here;
  }
  function paintTop() { const r = Q.ref(here), s = Q.surah(r.s), n = Q.pageAt(here); clear(title).append(h('b', {}, h('span', {}, `${r.s}. ${s.en}`), icon('chevD', 'sm')), h('small', {}, `${t('mushaf.page', { n })} · ${t('quran.juzN', { n: Q.juzAt(here) })} · ${t('quran.hizbN', { n: Q.hizbAt(here) })}`)); const on = isMarked(here); mk.setAttribute('aria-pressed', String(on)); mk.setAttribute('aria-label', t('quran.bookmark', { a: Q.label(here) })); }
  const paintMarks = () => { paintTop(); flow.querySelectorAll('.v').forEach((v) => v.querySelector('.vn')?.classList.toggle('bk', isMarked(+v.dataset.g))); };
  /** When the scroll comes to rest: keep the place, add pages above, drop far ones */
  function settle() {
    if (dead) return; here = firstSeen(); paintTop(); const r = Q.ref(here), n = Q.pageAt(here), s = Q.surah(r.s).en;
    if (state.quran.last?.s !== r.s || state.quran.last?.a !== r.a) update((st) => { st.quran.last = { s: r.s, a: r.a, name: s, at: Date.now() }; st.quran.page = n; const q = st.quran.recent; const i = q.findIndex((x) => x.s === r.s); if (i >= 0) q.splice(i, 1); q.unshift({ s: r.s, a: r.a, name: s, at: Date.now() }); q.length = Math.min(q.length, 12); }, { silent: true });
    const [a, b] = Q.pageSpan(n); opened({ name: s, page: n, count: b - a + 1 });
    if (flow.firstElementChild && scrollY < innerHeight * 1.2) addAbove(); while (rd.scrollHeight - scrollY < innerHeight * 3 && addBelow()); if (!auto) trim();
  }
  function onScroll() {
    if (rd.scrollHeight - scrollY < innerHeight * 2.5) addBelow();
    const d = scrollY - lastY; if (Date.now() > hold && Math.abs(d) > 8) { if (!auto && !focus && !panel) rd.classList.toggle('away', d > 0 && scrollY > 80); lastY = scrollY; } else if (Date.now() <= hold) lastY = scrollY;
    clearTimeout(timer); timer = setTimeout(settle, 160);
  }
  /** Draw everything again at the same verse */
  function redraw() { const g = here; release(flow); clear(flow); first = last = 0; jump(g); paintPlay(); }

  // ---- A verse: translation, words, tafsir, and what can be done with it ----
  function close() { panel?.remove(); panel = null; flow.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); sel = null; }
  let tab = 'tr';
  function openVerse(g, wi = null) {
    close(); sel = g; rd.classList.remove('away'); const r = Q.ref(g), key = `${r.s}:${r.a}`, v = rowOf(g); (v.matches('.v') ? v : v.querySelector('.v') || v).classList.add('on'); if (wi != null) v.querySelector(`.w[data-i="${wi}"]`)?.classList.add('on');
    if (wi != null) tab = 'words'; const body = h('div', { class: 'vp-body' }), tabs = h('div', { class: 'tabs', role: 'tablist' });
    const act = (ic, label, fn, on) => h('button', { class: 'btn sm', 'aria-pressed': on == null ? null : String(on), onclick: fn }, icon(ic, 'sm'), label);
    const plainText = () => Q.splitBasmala(r.s, r.a, ar.get(key)).text;
    const acts = () => [act('play', t('quran.listenShort'), () => { play({ from: g, to: Q.surahSpan(r.s)[1] }); close(); }), act('bookmark', t(isMarked(g) ? 'quran.unbookmark' : 'quran.bookmarkShort'), () => { toggleBookmark(g); paintMarks(); bar.replaceChildren(...acts()); }, isMarked(g)),
      act('edit', t('quran.note'), async () => { const x = await promptDialog({ title: Q.label(g), label: t('quran.noteLabel'), value: state.quran.notes[key] || '', multiline: true }); if (x === null) return; update((s) => { if (x) s.quran.notes[key] = x; else delete s.quran.notes[key]; }); if (panel) draw(); }, !!state.quran.notes[key]),
      act('copy', t('common.copy'), () => copyText(`${plainText()}\n\n${tr?.get(key) ? tr.get(key) + '\n' : ''}(${Q.label(g)}${tr ? ', ' + Q.edition(p.translation).name : ''})`)), act('share', t('common.share'), () => shareText({ title: Q.label(g), text: `${plainText()}\n\n${tr?.get(key) || ''}\n(${Q.label(g)})` })), act('hifz', t('nav.hifz'), () => planner(g))];
    const bar = h('div', { class: 'vp-acts' }, acts());
    async function draw() {
      const mine = tab; clear(tabs).append(...['tr', 'words', 'taf'].map((k) => h('button', { role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; draw(); } }, t('quran.vt.' + k)))); clear(body).append(loader());
      const put = (...x) => { if (tab === mine && panel && sel === g) clear(body).append(...x.filter(Boolean)); }, off = () => put(emptyState('cloud', t('quran.failed'), t('quran.failedText')));
      try {
        if (mine === 'tr') { const m = await Q.translation(p.translation); put(h('p', { class: 'tr', lang: 'en' }, m.get(key)), h('p', { class: 'faint small', style: { marginTop: '8px' } }, Q.edition(p.translation).name), state.quran.notes[key] && h('div', { class: 'notice', style: { marginTop: '12px' } }, icon('edit'), h('div', { style: { whiteSpace: 'pre-line' } }, state.quran.notes[key]))); }
        if (mine === 'words') {
          const list = (await Q.words(r.s)).get(r.a); if (!list) return put(h('p', { class: 'muted' }, t('quran.noWords'))); const ws = plainText().split(' ').filter(Q.isWord), info = h('div');
          const show = (i) => { const x = list[i]; grid.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i)); clear(info).append(h('div', { class: 'word-info' }, h('b', {}, x.tr), h('span', {}, x.tl), x.root && h('span', {}, t('quran.root'), ' ', h('span', { class: 'ar', lang: 'ar', style: { fontSize: '1.15rem', lineHeight: 1.4 } }, x.root)), x.tags?.length ? h('span', { class: 'muted' }, x.tags.join(', ')) : null)); flow.querySelectorAll('.w.on').forEach((e) => e.classList.remove('on')); rowOf(g)?.querySelector(`.w[data-i="${i}"]`)?.classList.add('on'); };
          const grid = h('div', { class: 'words' }, list.map((x, i) => h('button', { onclick: () => { show(i); body.scrollTo({ top: 0 }); } }, h('b', { class: 'quran-ar', lang: 'ar' }, ws[i]), h('span', {}, x.tr), h('em', {}, x.tl)))); put(info, grid, h('p', { class: 'faint small', style: { marginTop: '12px' } }, t('quran.wordsSrc'))); if (wi != null) show(Math.min(wi, list.length - 1));
        }
        if (mine === 'taf') { const pick = h('select', { class: 'select', 'aria-label': t('quran.vt.taf'), onchange: (e) => { update((s) => { s.prefs.tafsir = e.target.value; }); draw(); } }, Q.TAFSIRS.map((x) => h('option', { value: x.id, selected: x.id === p.tafsir }, `${x.name} (${x.by})`))); const x = await Q.tafsir(r.s, r.a, p.tafsir); put(pick, h('p', { class: 'faint small', style: { margin: '8px 0' } }, t('quran.tafNote')), h('p', { class: 'taf', lang: 'ar' }, x.text), h('p', { class: 'faint small', style: { marginTop: '10px' } }, `${x.name}, ${x.by}. Al Quran Cloud.`)); }
      } catch { off(); }
    }
    const step = (d) => { const n = g + d; if (n < 1 || n > Q.AYAHS) return; if (!rowOf(n)) jump(n); openVerse(n); const e = rowOf(n).getBoundingClientRect(); if (e.top < barH() + 10 || e.bottom > innerHeight - panel.offsetHeight) { hold = Date.now() + 600; scrollBy({ top: e.top - barH() - 40, behavior: 'smooth' }); } };
    panel = h('section', { class: 'vp', role: 'dialog', 'aria-label': Q.label(g) }, h('div', { class: 'vp-head' }, h('b', {}, Q.label(g)), h('button', { class: 'btn icon ghost', 'aria-label': t('quran.prevAyah'), onclick: () => step(-1) }, icon('up', 'sm')), h('button', { class: 'btn icon ghost', 'aria-label': t('quran.nextAyah'), onclick: () => step(1) }, icon('down', 'sm')), h('button', { class: 'btn icon ghost', 'aria-label': t('common.close'), onclick: close }, icon('x'))), bar, tabs, body);
    document.body.append(panel); draw();
  }
  flow.addEventListener('click', (e) => { const v = e.target.closest('.v, .vs'); if (auto) return stopAuto(); if (!v) { if (panel) close(); else if (!focus) rd.classList.toggle('away'); return; } const g = +v.dataset.g; if (sel === g && !e.target.closest('.w')) return close(); const w = p.wordTap && vis() !== 'english' && e.target.closest('.w'); openVerse(g, w ? +w.dataset.i : null); });

  // ---- Bottom bar ----
  const contents = () => { const m = modal({ title: t('quran.contents'), wide: true, body: quranIndex((g) => { m.close(); close(); jump(g); }) }); };
  function drawBot() {
    if (auto) { const s = h('input', { type: 'range', min: 1, max: 10, step: 1, value: p.scrollSpeed, 'aria-label': t('quran.speed'), oninput: () => update((x) => { x.prefs.scrollSpeed = +s.value; }, { silent: true }) }); clear(bot).append(h('div', { class: 'scrollbar-row' }, h('span', {}, t('quran.speed')), s, h('button', { class: 'btn icon', 'aria-label': t('quran.stopScroll'), onclick: () => stopAuto() }, icon('pause')))); return; }
    const b = (ic, k, fn) => h('button', { onclick: fn }, icon(ic), t(k));
    clear(bot).append(h('div', { class: 'rd-acts' }, b('menu', 'quran.contents', () => contents()), b('scroll', 'quran.autoScroll', startAuto), b('play', 'quran.playAudio', () => { close(); if (P.on) playOptions(); else play({ from: here, to: Q.surahSpan(Q.ref(here).s)[1] }); }), b('hifz', 'quran.planner', () => planner(here))));
  }
  function startAuto() { close(); let y = scrollY, t0 = performance.now(); rd.classList.remove('away'); const tick = (n) => { if (!auto) return; const dt = Math.min(60, n - t0); t0 = n; if (Math.abs(scrollY - y) > 3) y = scrollY; y += (dt / 1000) * (6 + p.scrollSpeed * 7); hold = Date.now() + 200; scrollTo({ top: y, behavior: 'instant' }); auto = requestAnimationFrame(tick); }; auto = requestAnimationFrame(tick); drawBot(); }
  function stopAuto() { cancelAnimationFrame(auto); auto = null; drawBot(); settle(); }
  function planner(g) {
    const r = Q.ref(g), n = Q.pageAt(g), j = Q.juzAt(g), ranges = [[t('mushaf.page', { n }), Q.pageSpan(n)], [Q.surah(r.s).en, Q.surahSpan(r.s)], [t('quran.juzN', { n: j }), Q.juzSpan(j)]]; let span = ranges[0][1];
    const m = modal({ title: t('quran.planner'), body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, t('quran.plannerText')), segmented(ranges.map(([l], i) => ({ value: i, label: l })), 0, (i) => { span = ranges[i][1]; }, t('hifz.range')), h('button', { class: 'btn primary', onclick: () => { m.close(); go(`hifz/work/${span[0]}-${span[1]}`); } }, t('hifz.memorise')), h('button', { class: 'btn', onclick: () => { m.close(); go(`hifz/plan/${span[0]}-${span[1]}`); } }, t('hifz.addPlan')), h('p', { class: 'label' }, t('hifz.markAs')), h('div', { class: 'levels' }, [...LEVELS].reverse().map((l) => h('button', { class: 'btn', onclick: () => { setMarks(span[0], span[1], l); m.close(); toast(t('hifz.markedAs', { r: Q.label(...span), l: t('hifz.l.' + l) })); } }, t('hifz.l.' + l)))), mark(g) ? h('p', { class: 'faint small' }, t('hifz.nowIs', { v: Q.label(g), l: t('hifz.l.' + mark(g)) })) : null) });
  }
  function options() {
    const set = (k, v, again = true) => { update((s) => { s.prefs[k] = v; }); if (again) redraw(); }, sw = (k, label, sub, again) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, label, sub && h('div', { class: 'sub' }, sub)), switchEl(p[k], label, (on) => { set(k, on, again); if (k === 'awake') keepAwake(on, 'reader'); }));
    const size = h('b', { class: 'num' }), grow = (d) => { const v = Math.min(1.8, Math.max(0.7, Math.round((p.arabicScale + d) * 10) / 10)); update((s) => { s.prefs.arabicScale = v; }); steady(() => document.documentElement.style.setProperty('--arabic-scale', v)); show(); }, show = () => { size.textContent = Math.round(p.arabicScale * 100) + '%'; }; show();
    const m = modal({ title: t('room.options'), body: h('div', {}, h('div', { style: { marginBottom: '8px' } }, segmented(['pages', 'verses', 'english'].map((v) => ({ value: v, label: t('quran.v.' + v) })), vis(), async (v) => { if (v !== 'pages') await needTr(); set('quranView', v); }, t('quran.view'))),
      h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('set.arabicSize')), h('div', { class: 'step' }, h('button', { class: 'btn icon', 'aria-label': t('quran.smaller'), onclick: () => grow(-0.1) }, icon('minus', 'sm')), size, h('button', { class: 'btn icon', 'aria-label': t('quran.larger'), onclick: () => grow(0.1) }, icon('plus', 'sm')))),
      h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('set.translation')), h('div', { class: 'ctl' }, h('select', { class: 'select', 'aria-label': t('set.translation'), onchange: async (e) => { update((s) => { s.prefs.translation = e.target.value; }); tr = null; await needTr(); redraw(); } }, Q.TRANSLATIONS.map((x) => h('option', { value: x.id, selected: x.id === Q.edition(p.translation).id }, x.name))))),
      canColour && sw('tajweed', t('quran.tajweed'), h('div', { class: 'tj-key' }, ['k', 'd', 'g', 'i', 'q'].map((r) => h('span', {}, h('i', { style: { background: `var(--tj-${r})` } }), t('quran.tj.' + r))))), sw('wordTap', t('quran.wordTap'), t('quran.wordTapSub'), false), sw('awake', t('quran.awake'), null, false),
      h('details', { class: 'fold', style: { borderTop: '1px solid var(--line)' } }, h('summary', {}, h('b', {}, t('stop.title'))), h('dl', {}, Object.entries(STOPS).map(([c, k]) => h('div', { class: 'hstack', style: { padding: '3px 0' } }, h('dt', { class: 'quran-ar', lang: 'ar', style: { width: '36px', lineHeight: 1.6 } }, '\u00a0' + c), h('dd', { class: 'small', style: { margin: 0, flex: 1 } }, t('stop.' + k))))), h('p', { class: 'faint small' }, t('stop.note'))),
      h('button', { class: 'btn', style: { width: '100%', marginTop: '14px' }, onclick: () => { m.close(); setFocus(true); } }, icon('expand', 'sm'), t('quran.focus')), h('p', { class: 'faint small', style: { marginTop: '12px' } }, t('quran.credit'))) });
  }
  const exit = h('button', { class: 'btn icon rd-exit', 'aria-label': t('quran.focusOff'), hidden: true, onclick: () => setFocus(false) }, icon('x')); rd.append(exit);
  function setFocus(on) { focus = on; close(); rd.classList.toggle('away', on); exit.hidden = !on; }
  async function needTr() { if (tr) return; try { tr = await Q.translation(p.translation); } catch { toast(t('quran.trMissing')); } }

  // ---- Following the recitation ----
  let shown = 0;
  function paintPlay() { const g = P.on ? P.g : 0; flow.querySelectorAll('.play').forEach((x) => x.classList.remove('play')); if (g) rowOf(g)?.classList.add('play'); }
  const off = onPlayer(() => { if (P.g === shown) return; const was = shown; shown = P.g; paintPlay(); if (!P.g || panel || auto) return; if (!rowOf(P.g)) { if (was) jump(P.g); return paintPlay(); } const r = rowOf(P.g).getClientRects(), a = r[0], z = r[r.length - 1]; if (a.top < barH() + 8 || z.bottom > innerHeight - 130) { hold = Date.now() + 900; scrollBy({ top: a.top - barH() - 60, behavior: 'smooth' }); } });

  const onKey = (e) => { if (document.querySelector('.overlay') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'Escape') { if (panel) close(); else if (focus) setFocus(false); else if (auto) stopAuto(); } };
  async function load() {
    clear(flow).append(loader());
    try {
      const need = vis() !== 'pages'; [ar] = await Promise.all([Q.arabic(), Q.meta()]); tj = await Q.tajweed().catch(() => null); await Promise.race([document.fonts.load('32px "Scheherazade New"', 'بسم').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
      if (need) await needTr(); else Q.translation(p.translation).then((m) => { tr = m; }).catch(() => {}); // ready for the verse panel, and kept for offline
      if (dead) return; clear(flow); requestAnimationFrame(() => { if (dead) return; jump(start); drawBot(); });
    } catch (e) { console.warn('DEENORA: Quran', e.message); clear(flow).append(emptyState('cloud', t('quran.failed'), t('quran.failedText'), h('button', { class: 'btn', onclick: load }, t('common.retry')))); }
  }
  addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('keydown', onKey); if (p.awake) keepAwake(true, 'reader');
  setTimeout(load);
  return { el: rd, destroy: () => { dead = true; clearTimeout(timer); cancelAnimationFrame(auto); auto = null; off(); close(); removeEventListener('scroll', onScroll); document.removeEventListener('keydown', onKey); keepAwake(false, 'reader'); release(flow); } };
}
