// Prayer times for the chosen city: next prayer, today's schedule, month timetable, settings.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, PRAYERS } from '../core/store.js';
import { fmtCountdown, fmtDate, fmtHijri, fmtHM, parseKey, todayKey } from '../core/time.js';
import { loader, notice } from '../core/ui.js';
import { pageHead, cardTitle } from '../core/widgets.js';
import { getSchedule, getMonth, polarOn, METHODS, activeMethod } from '../services/prayer.js';
import { needCity, openCityDialog } from './onboarding.js';
import { placeLabel } from '../services/geo.js';

let adjOpen = false;
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const polarNote = (s) => notice(t('times.polar.' + s.polar, { c: state.location.name }), 'warn');
export const sourceNote = (s) => t('times.src.' + s.source, { m: s.method });

export function timeStrip(s) {
  const now = Date.now();
  return h('div', { class: 'timeline-times' }, ORDER.map((p) => { const past = s.at[p] < now; const isNext = s.next.key === p && s.next.day === s.dayKey; return h('div', { class: isNext ? 'now' : past ? 'past' : '' }, h('small', {}, t('prayer.' + p)), h('b', { class: 'num' }, fmtHM(s.today[p]))); }));
}

export async function render() {
  const box = h('div', { class: 'page' });
  let timer;
  async function draw() {
    clearInterval(timer);
    clear(box).append(pageHead(t('nav.times'), t('times.sub')));
    if (!state.location) { box.append(h('div', { class: 'card' }, needCity(draw))); return; }
    const top = h('section', { class: 'card' }, loader()), table = h('section', { class: 'card' }, loader());
    const sel = (label, val, opts, fn) => h('label', { class: 'field' }, h('span', {}, label), h('select', { class: 'select', onchange: (e) => { fn(+e.target.value); draw(); } }, opts.map((o) => h('option', { value: o.value, selected: o.value === val }, o.label))));
    box.append(h('div', { class: 'stack' }, top,
      h('section', { class: 'card' }, cardTitle(t('times.settings')), h('div', { class: 'grid g2' },
        h('div', { class: 'field' }, h('span', {}, t('onb.city')), h('button', { class: 'btn', onclick: () => openCityDialog(draw) }, icon('pin', 'sm'), placeLabel(state.location))),
        sel(t('set.method'), activeMethod(), METHODS.map((m) => ({ value: m.id, label: m.name })), (v) => update((s) => { s.prefs.method = v; })),
        sel(t('set.school'), state.prefs.school, [0, 1].map((v) => ({ value: v, label: t('school.' + v) })), (v) => update((s) => { s.prefs.school = v; })),
        sel(t('set.highLat'), state.prefs.highLat, [3, 1, 2].map((v) => ({ value: v, label: t('highLat.' + v) })), (v) => update((s) => { s.prefs.highLat = v; }))),
        h('details', { class: 'fold', open: adjOpen, ontoggle: (e) => { adjOpen = e.target.open; }, style: { borderTop: '1px solid var(--line)', marginTop: '16px' } }, h('summary', {}, h('b', {}, t('times.adjust')), Object.values(state.prefs.adjust).some(Boolean) ? h('span', { class: 'badge' }, t('times.adjusted')) : null), h('p', { class: 'muted small' }, t('times.adjustText')), PRAYERS.map((p) => { const v = state.prefs.adjust[p] || 0, mv = (d) => { update((s) => { const n = Math.min(60, Math.max(-60, v + d)); if (n) s.prefs.adjust[p] = n; else delete s.prefs.adjust[p]; }); draw(); }; return h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('prayer.' + p)), h('div', { class: 'step' }, h('button', { class: 'btn icon sm', 'aria-label': `${t('times.earlier')}: ${t('prayer.' + p)}`, onclick: () => mv(-1) }, icon('minus', 'sm')), h('b', { class: 'num' }, t('times.min', { m: (v > 0 ? '+' : '') + v })), h('button', { class: 'btn icon sm', 'aria-label': `${t('times.later')}: ${t('prayer.' + p)}`, onclick: () => mv(1) }, icon('plus', 'sm')))); }))), table));
    try {
      const s = await getSchedule();
      const count = h('div', { class: 'count num', role: 'timer' });
      if (!s.next) clear(top).append(polarNote(s));
      else clear(top).append(h('p', { class: 'eyebrow' }, t('dash.next')), h('div', { class: 'next-line' }, h('div', { class: 'name' }, t('prayer.' + s.next.key)), count), timeStrip(s), h('p', { class: 'faint', style: { fontSize: '0.8rem', marginTop: '12px' } }, sourceNote(s), ` · ${s.tz}`));
      const tickFn = () => { const ms = s.next.at - Date.now(); if (ms <= 0) return draw(); count.textContent = fmtCountdown(ms); };
      if (s.next) { tickFn(); timer = setInterval(tickFn, 1000); }
      let { y, m } = parseKey(s.dayKey);
      const drawMonth = async () => {
        clear(table).append(loader());
        try {
          const mo = await getMonth(y, m);
          const shift = (n) => { m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } drawMonth(); };
          clear(table).append(h('div', { class: 'card-title' }, h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.prevMonth'), onclick: () => shift(-1) }, icon('chevL', 'sm flip-rtl')), h('h2', {}, fmtDate(`${y}-${String(m).padStart(2, '0')}-01`, { month: 'long', year: 'numeric' })), h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.nextMonth'), onclick: () => shift(1) }, icon('chevR', 'sm flip-rtl'))),
            h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, h('th', {}, t('common.date')), ORDER.map((p) => h('th', {}, t('prayer.' + p))))), h('tbody', {}, Object.entries(mo.days).map(([k, d]) => h('tr', { class: k === todayKey() ? 'on' : '' }, h('th', { scope: 'row', title: fmtHijri(k) }, num(parseKey(k).d)), ORDER.map((p) => h('td', { class: 'num' }, polarOn(k) ? '–' : ((x) => [x[0], x[1] && h('span', { class: 'ap' }, ' ' + x[1])])(fmtHM(d[p]).split(' '))))))))));
          if (Object.keys(mo.days).some((k) => polarOn(k))) table.append(h('p', { class: 'muted', style: { marginTop: '10px' } }, t('times.polarMonth')));
        } catch { clear(table).append(notice(t('times.failed'), 'warn')); }
      };
      drawMonth();
    } catch { clear(top).append(notice(t('times.failed'), 'warn'), h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: draw }, icon('refresh', 'sm'), t('common.retry'))); clear(table).append(notice(t('times.failed'), 'warn')); }
  }
  await draw();
  return { el: box, destroy: () => clearInterval(timer) };
}
