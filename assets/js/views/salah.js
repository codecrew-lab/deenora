// Salah tracking: status per prayer, notes, undo, editing past days, calendar, statistics, optional qada.
import { h, icon } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, PRAYERS } from '../core/store.js';
import { addDays, fmtDate, fmtHijri, fmtHM, todayKey } from '../core/time.js';
import { toast, haptic, promptDialog } from '../core/ui.js';
import { pageHead, cardTitle, live, monthCalendar, stat, segmented, barChart, lastDays, dowName, switchEl } from '../core/widgets.js';
import { weekday, parseKey } from '../core/time.js';
import { paused } from '../core/pause.js';
import * as M from '../services/metrics.js';
import { getDay } from '../services/prayer.js';

/** Set (or clear, when s is null) one prayer, with Undo. */
export function setPrayer(day, p, s, after) {
  if (paused()) return;
  const prev = state.prayers[day]?.[p] ? { ...state.prayers[day][p] } : null;
  const put = (v) => update((st) => {
    const d = (st.prayers[day] ||= {});
    if (v) d[p] = v; else delete d[p];
    if (!Object.keys(d).length) delete st.prayers[day];
  });
  if (s) put({ ...(prev || {}), s, t: Date.now() });
  else put(prev?.n ? { n: prev.n } : null);
  haptic(); after?.();
  toast(s ? t('salah.marked', { p: t('prayer.' + p), s: t('status.' + s) }) : t('salah.cleared', { p: t('prayer.' + p) }), { action: t('common.undo'), onAction: () => { put(prev); after?.(); } });
}

export async function render() {
  let day = todayKey(), times = null, range = 7;
  const refresh = () => { tracker.refresh(); stats.refresh(); cal.redraw(); qada.refresh(); };
  const loadTimes = async () => { times = null; if (state.location) { try { times = (await getDay(day)).times; } catch { /* shown on the times page */ } } tracker.refresh(); };

  const tracker = live(() => [
    h('div', { class: 'hstack between', style: { marginBottom: '8px' } },
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.prevDay'), onclick: () => { day = addDays(day, -1); loadTimes(); } }, icon('chevL', 'sm flip-rtl')),
      h('div', { style: { textAlign: 'center' } }, h('b', {}, day === todayKey() ? t('common.today') : fmtDate(day)), h('div', { class: 'faint', style: { fontSize: '0.8rem' } }, fmtHijri(day))),
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.nextDay'), disabled: day >= todayKey(), onclick: () => { day = addDays(day, 1); loadTimes(); } }, icon('chevR', 'sm flip-rtl'))),
    PRAYERS.map((p) => {
      const e = state.prayers[day]?.[p];
      return h('div', { class: 'pray-row' }, h('div', { class: 'pname' }, h('b', {}, t('prayer.' + p)), h('small', {}, [times?.[p] && fmtHM(times[p]), !e?.s && t('status.untracked'), e?.n].filter(Boolean).join(' · '))),
        h('div', { class: 'pstatus', role: 'group', 'aria-label': t('prayer.' + p) }, ['done', 'late', 'missed'].map((s) => h('button', { 'data-s': s, 'aria-pressed': String(e?.s === s), onclick: () => setPrayer(day, p, e?.s === s ? null : s, refresh) }, t('status.' + s))),
          h('button', { 'aria-label': t('salah.note', { p: t('prayer.' + p) }), onclick: async () => {
            const v = await promptDialog({ title: t('prayer.' + p), label: t('common.note'), value: e?.n || '', multiline: true });
            if (v === null) return;
            const d0 = day;
            update((s) => { const d = (s.prayers[d0] ||= {}); const x = { ...(d[p] || {}) }; if (v) x.n = v; else delete x.n; if (Object.keys(x).some((q) => q !== 't')) d[p] = x; else delete d[p]; if (!Object.keys(d).length) delete s.prayers[d0]; });
            refresh();
          } }, icon('edit', 'sm'))));
    }),
    h('p', { class: 'faint', style: { fontSize: '0.8rem', marginTop: '10px' } }, t('salah.tapAgain'))]);

  const stats = live(() => {
    const today = todayKey(), y = parseKey(today).y;
    const days = range === 'year' ? (() => { const a = []; for (let k = `${y}-01-01`; k <= today; k = addDays(k, 1)) a.push(k); return a; })() : lastDays(range);
    const s = M.prayerStats(days);
    const rows = range === 'year'
      ? Array.from({ length: 12 }, (_, i) => { const pre = `${y}-${String(i + 1).padStart(2, '0')}`; const r = M.prayerStats(days.filter((k) => k.startsWith(pre))); return { label: fmtDate(pre + '-01', { month: 'narrow' }), value: r.tracked ? r.done + r.late : null }; })
      : days.map((k) => ({ label: range === 7 ? dowName(weekday(k)) : num(parseKey(k).d), value: M.prayersOn(k).some(Boolean) ? M.prayedOn(k) : null }));
    return [h('div', { class: 'stats' }, stat(s.rate == null ? '—' : num(s.rate, { style: 'percent', maximumFractionDigits: 0 }), t('salah.ofTracked')), stat(num(M.prayerStreak()), t('salah.streak')), stat(num(M.bestPrayerStreak()), t('salah.best'))),
      h('div', { style: { marginTop: '16px' } }, barChart(rows, { label: t('salah.chart'), goal: range === 'year' ? 0 : 5 })),
      h('div', { class: 'legend' }, ['done', 'late', 'missed', 'untracked'].map((k) => h('span', {}, h('i', { class: 'pdot ' + k }), `${t('status.' + k)}: ${num(s[k])}`)))];
  });

  const cal = monthCalendar({ onPick: (k) => { day = k; loadTimes(); }, cell: (k, el) => { if (state.prayers[k]) el.append(h('span', { class: 'mini' }, M.prayersOn(k).map((s) => h('i', { class: s || '' })))); } });

  const qada = live(() => {
    const q = state.qada;
    return [h('div', { class: 'card-title' }, h('div', {}, h('h2', {}, t('qada.title')), h('p', { class: 'muted', style: { fontSize: '0.85rem', marginTop: '4px' } }, t('qada.text'))), switchEl(q.enabled, t('qada.title'), (on) => { update((s) => { s.qada.enabled = on; }); qada.refresh(); })),
      q.enabled && PRAYERS.map((p) => {
        const left = Math.max(0, q[p].owed - q[p].made);
        const step = (f, d) => { update((s) => { s.qada[p][f] = Math.max(0, s.qada[p][f] + d); if (s.qada[p].made > s.qada[p].owed) s.qada[p].made = s.qada[p].owed; }); qada.refresh(); };
        return h('div', { class: 'pray-row' }, h('div', { class: 'pname' }, h('b', {}, t('prayer.' + p)), h('small', {}, t('qada.line', { left, made: q[p].made }))),
          h('div', { class: 'hstack', style: { gap: '4px' } }, h('button', { class: 'btn icon sm', 'aria-label': t('qada.less'), disabled: !q[p].owed, onclick: () => step('owed', -1) }, icon('minus', 'sm')), h('input', { class: 'input', type: 'number', min: 0, max: 99999, value: q[p].owed, 'aria-label': t('qada.owed', { p: t('prayer.' + p) }), style: { width: '84px', minHeight: '36px', padding: '4px 10px' }, onchange: (e) => { const v = Math.min(99999, Math.max(0, Math.floor(+e.target.value || 0))); update((s) => { s.qada[p].owed = v; s.qada[p].made = Math.min(s.qada[p].made, v); }); qada.refresh(); } }), h('button', { class: 'btn sm primary', disabled: !left, onclick: () => step('made', 1) }, t('qada.made'))));
      })];
  }, 'section', { class: 'card' });

  loadTimes();
  return h('div', { class: 'page' }, pageHead(t('nav.salah'), t('salah.sub'), h('a', { class: 'btn', href: '#/times' }, icon('clock', 'sm'), t('nav.times'))),
    h('div', { class: 'grid g2 lead2' }, h('section', { class: 'card e2' }, tracker), h('section', { class: 'card' }, cardTitle(t('salah.calendar')), cal),
      h('section', { class: 'card' }, cardTitle(t('common.statistics'), segmented([{ value: 7, label: t('range.7') }, { value: 30, label: t('range.30') }, { value: 'year', label: t('range.year') }], 7, (v) => { range = v; stats.refresh(); }, t('common.statistics'))), stats), qada));
}
