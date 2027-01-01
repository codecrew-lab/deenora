// Salah: the five prayers, voluntary prayers, and a plain monthly overview. No score and no streaks.
import { h, icon } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, PRAYERS } from '../core/store.js';
import { addDays, fmtDate, fmtHijri, fmtHM, todayKey, parseKey, keyOf, daysInMonth } from '../core/time.js';
import { toast, haptic, promptDialog } from '../core/ui.js';
import { pageHead, cardTitle, live, monthCalendar, stat, switchEl } from '../core/widgets.js';
import { paused } from '../core/pause.js';
import * as M from '../services/metrics.js';
import { getDay } from '../services/prayer.js';
import { SUNNAH, PARTS } from '../data/sunnah.js';

/** Set (or clear, when s is null) one prayer, with Undo. */
export function setPrayer(day, p, s, after) {
  if (paused()) return;
  const prev = state.prayers[day]?.[p] ? { ...state.prayers[day][p] } : null;
  const put = (v) => update((st) => { const d = (st.prayers[day] ||= {}); if (v) d[p] = v; else delete d[p]; if (!Object.keys(d).length) delete st.prayers[day]; });
  if (s) { const n = { ...(prev || {}), s, t: Date.now() }; if (s === 'missed') delete n.j; put(n); } else put(prev?.n ? { n: prev.n } : null);
  haptic(); after?.();
  toast(s ? t('salah.marked', { p: t('prayer.' + p), s: t('status.' + s) }) : t('salah.cleared', { p: t('prayer.' + p) }), { action: t('common.undo'), onAction: () => { put(prev); after?.(); } });
}

export async function render() {
  let day = todayKey(), times = null, month = day.slice(0, 7);
  const refresh = () => { tracker.refresh(); stats.refresh(); cal.redraw(); sunnah.refresh(); };
  const loadTimes = async () => { times = null; if (state.location) { try { times = (await getDay(day)).times; } catch { /* shown on the times page */ } } tracker.refresh(); };
  const move = (k) => { day = k; loadTimes(); sunnah.refresh(); };
  const tracker = live(() => [
    h('div', { class: 'hstack between', style: { marginBottom: '8px', flexWrap: 'nowrap' } },
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.prevDay'), onclick: () => move(addDays(day, -1)) }, icon('chevL', 'sm')),
      h('div', { style: { textAlign: 'center' } }, h('b', {}, day === todayKey() ? t('common.today') : fmtDate(day)), h('div', { class: 'faint small' }, fmtHijri(day))),
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.nextDay'), disabled: day >= todayKey(), onclick: () => move(addDays(day, 1)) }, icon('chevR', 'sm'))),
    PRAYERS.map((p) => {
      const e = state.prayers[day]?.[p], said = e?.s === 'done' || e?.s === 'late';
      return h('div', { class: 'pray-row' }, h('div', { class: 'pname' }, h('b', {}, t('prayer.' + p)), h('small', {}, [times?.[p] && fmtHM(times[p]), !e?.s && t('status.untracked'), e?.n].filter(Boolean).join(' · '))),
        h('div', { class: 'pstatus', role: 'group', 'aria-label': t('prayer.' + p) }, ['done', 'late', 'missed'].map((s) => h('button', { 'data-s': s, 'aria-pressed': String(e?.s === s), onclick: () => setPrayer(day, p, e?.s === s ? null : s, refresh) }, t('status.' + s))),
          state.prefs.jamaah && said && h('button', { 'data-s': 'jam', 'aria-pressed': String(!!e.j), 'aria-label': `${t('salah.jamaah')}: ${t('prayer.' + p)}`, onclick: () => { update((s) => { const x = s.prayers[day][p]; if (x.j) delete x.j; else x.j = true; }); refresh(); } }, t('salah.jamShort')),
          h('button', { style: { flex: 'none' }, 'aria-label': t('salah.note', { p: t('prayer.' + p) }), onclick: async () => {
            const d0 = day, v = await promptDialog({ title: t('prayer.' + p), label: t('common.note'), value: e?.n || '', multiline: true }); if (v === null) return;
            update((s) => { const d = (s.prayers[d0] ||= {}), x = { ...(d[p] || {}) }; if (v) x.n = v; else delete x.n; if (Object.keys(x).some((q) => q !== 't')) d[p] = x; else delete d[p]; if (!Object.keys(d).length) delete s.prayers[d0]; }); refresh(); } }, icon('edit', 'sm'))));
    }),
    h('div', { class: 'set-row', style: { borderTop: '1px solid var(--line)', marginTop: '6px' } }, h('div', { class: 'grow' }, t('salah.jamaah'), h('div', { class: 'sub' }, t('salah.jamaahSub'))), switchEl(!!state.prefs.jamaah, t('salah.jamaah'), (on) => { update((s) => { s.prefs.jamaah = on; }); refresh(); }))]);

  const stats = live(() => { const [y, m] = month.split('-').map(Number), days = Array.from({ length: daysInMonth(y, m) }, (_, i) => keyOf(y, m, i + 1)).filter((k) => k <= todayKey()), s = M.prayerStats(days), v = days.reduce((a, k) => a + Object.keys(state.sunnah[k] || {}).length, 0);
    return h('div', { class: 'stats', style: { marginTop: '18px' } }, [['done', 'status.done'], ['late', 'status.late'], ['missed', 'status.missed'], ['untracked', 'status.untracked'], ...(state.prefs.jamaah ? [['jam', 'salah.jamaah']] : [])].map(([k, l]) => stat(num(s[k]), t(l))), stat(num(v), t('salah.voluntary'))); });
  const cal = monthCalendar({ onPick: move, onMonth: (y, m) => { month = keyOf(y, m, 1).slice(0, 7); stats?.refresh(); }, cell: (k, el) => { if (state.prayers[k]) el.append(h('span', { class: 'mini' }, M.prayersOn(k).map((s) => h('i', { class: s || '' })))); } });

  const opened = new Set();
  const sunnah = live(() => {
    const log = state.sunnah[day] || {}, flip = (id, on) => { update((s) => { const d = (s.sunnah[day] ||= {}); if (on) d[id] = true; else delete d[id]; if (!Object.keys(d).length) delete s.sunnah[day]; }); haptic(); stats.refresh(); };
    return [cardTitle(t('salah.sunnah'), h('span', { class: 'muted small' }, day === todayKey() ? t('common.today') : fmtDate(day, { day: 'numeric', month: 'short' }))), h('p', { class: 'muted small' }, t('salah.sunnahText')), SUNNAH.map((x) => h('div', { class: 'sun' }, h('div', { class: 'head' },
      h('details', { open: opened.has(x.id), ontoggle: (e) => (e.target.open ? opened.add(x.id) : opened.delete(x.id)) }, h('summary', {}, h('b', {}, x.name), h('small', {}, x.when)), h('div', { class: 'more' }, h('p', {}, h('span', { class: 'badge sunnah', style: { whiteSpace: 'normal' } }, x.status)), x.parts && h('div', {}, x.parts.map((p) => h('div', { class: 'set-row' }, h('span', { class: 'grow' }, PARTS[p]), switchEl(!!log[p], PARTS[p], (on) => flip(p, on))))), x.text.map((p) => h('p', {}, p)), x.differ && h('p', {}, h('b', {}, t('learn.differ') + ': '), x.differ), h('p', { class: 'faint small' }, x.src.join('; ')))),
      !x.parts && switchEl(!!log[x.id], `${x.name}: ${t('salah.prayedIt')}`, (on) => flip(x.id, on))))), h('p', { class: 'faint small', style: { marginTop: '12px' } }, t('salah.review'))];
  }, 'section', { class: 'card' });

  const qada = live(() => { const q = state.qada; return [
    h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('qada.title'), h('div', { class: 'sub' }, t('qada.text'))), switchEl(q.enabled, t('qada.title'), (on) => { update((s) => { s.qada.enabled = on; }); qada.refresh(); })),
    q.enabled && PRAYERS.map((p) => { const left = Math.max(0, q[p].owed - q[p].made);
      return h('div', { class: 'pray-row' }, h('div', { class: 'pname' }, h('b', {}, t('prayer.' + p)), h('small', {}, t('qada.line', { left, made: q[p].made }))), h('div', { class: 'hstack', style: { gap: '6px', flexWrap: 'nowrap' } }, h('input', { class: 'input num', type: 'number', min: 0, max: 99999, value: q[p].owed, 'aria-label': t('qada.owed', { p: t('prayer.' + p) }), style: { width: '84px' }, onchange: (e) => { const v = Math.min(99999, Math.max(0, Math.floor(+e.target.value || 0))); update((s) => { s.qada[p].owed = v; s.qada[p].made = Math.min(s.qada[p].made, v); }); qada.refresh(); } }), h('button', { class: 'btn sm', disabled: !left, onclick: () => { update((s) => { s.qada[p].made++; }); qada.refresh(); } }, t('qada.made')))); })]; }, 'section', { class: 'card' });
  loadTimes();
  return h('div', { class: 'page' }, pageHead(t('nav.salah'), t('salah.sub')), h('div', { class: 'grid g2' }, h('section', { class: 'card' }, tracker), h('section', { class: 'card' }, cardTitle(t('salah.month')), cal, stats), sunnah, qada));
}
