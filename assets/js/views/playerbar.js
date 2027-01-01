// The small recitation bar that stays while other pages are opened, and its options.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { modal } from '../core/ui.js';
import { segmented } from '../core/widgets.js';
import * as Q from '../services/quran.js';
import { RECITERS } from '../services/audio.js';
import { P, onPlayer, toggle, skip, stop, setRate, setRepeat, setReciter, reciter, play } from '../services/player.js';

export function mountPlayer() {
  const box = h('div', { id: 'player', role: 'region', 'aria-label': t('player.title'), hidden: true }); document.body.append(box);
  const b = (ic, label, fn, off) => h('button', { class: 'btn icon', 'aria-label': label, disabled: off, onclick: fn }, icon(ic));
  const draw = () => {
    box.hidden = !P.on; if (!P.on) return;
    clear(box).append(h('div', { class: 'pl' }, h('a', { class: 'grow', style: { color: 'inherit', minWidth: 0 }, href: `#/quran/${Q.ref(P.g).s}?a=${Q.ref(P.g).a}`, onclick: (e) => { if (document.body.classList.contains('reading')) e.preventDefault(); } }, h('b', {}, Q.label(P.g)), h('small', { role: 'status' }, P.error ? t('quran.audioFailed') : P.loading ? t('common.loading') : [reciter().name, P.each > 1 && t('player.eachOf', { a: P.said + 1, b: P.each }), P.loops > 1 && t('player.roundOf', { a: P.round, b: P.loops })].filter(Boolean).join(' · '))),
      b('prev', t('quran.prevAyah'), () => skip(-1), P.g <= P.from), b(P.paused ? 'play' : 'pause', t(P.paused ? 'player.play' : 'quran.pause'), toggle), b('next', t('quran.nextAyah'), () => skip(1), P.g >= P.to), b('sliders', t('player.options'), playOptions), b('x', t('player.stop'), stop)));
  };
  onPlayer(draw);
}
/** Reciter, range, repeats and speed */
export function playOptions() {
  const s = Q.surah(Q.ref(P.g || 1).s), [a, b] = Q.surahSpan(s.n), from = h('input', { class: 'input num', type: 'number', min: 1, max: s.count, value: Math.max(P.from, a) - a + 1 }), to = h('input', { class: 'input num', type: 'number', min: 1, max: s.count, value: Math.min(P.to, b) - a + 1 });
  const times = (label, v, opts, fn) => h('div', { class: 'field' }, h('span', {}, label), segmented(opts.map((n) => ({ value: n, label: n > 99 ? '∞' : `${num(n)}×` })), v, fn, label));
  const range = () => { const c = (x) => Math.min(s.count, Math.max(1, Math.round(+x.value || 1))), x = a + c(from) - 1, y = a + Math.max(c(from), c(to)) - 1; play({ from: x, to: y, at: P.g >= x && P.g <= y ? P.g : x, each: P.each, loops: P.loops }); };
  from.addEventListener('change', range); to.addEventListener('change', range);
  modal({ title: t('player.options'), body: h('div', { class: 'stack' }, h('label', { class: 'field' }, h('span', {}, t('player.reciter')), h('select', { class: 'select', onchange: (e) => setReciter(e.target.value) }, RECITERS.map((r) => h('option', { value: r.id, selected: r.id === reciter().id }, r.name)))),
    h('div', { class: 'field' }, h('span', {}, t('player.range', { s: s.en })), h('div', { class: 'hstack', style: { flexWrap: 'nowrap' } }, h('label', { class: 'grow' }, h('span', { class: 'sr-only' }, t('player.from')), from), '–', h('label', { class: 'grow' }, h('span', { class: 'sr-only' }, t('player.to')), to))),
    times(t('player.each'), P.each, [1, 2, 3, 5, 10], (n) => setRepeat(n, P.loops)), times(t('player.loops'), P.loops, [1, 2, 3, 5, 999], (n) => setRepeat(P.each, n)), h('div', { class: 'field' }, h('span', {}, t('player.speed')), segmented([0.75, 1, 1.25, 1.5].map((n) => ({ value: n, label: n + '×' })), P.rate, setRate, t('player.speed'))), h('a', { class: 'btn', href: '#/downloads' }, icon('download', 'sm'), t('player.offline'))) });
}
