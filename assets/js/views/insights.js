// Analytics: four independent areas, never added together. Days without records are left out, not counted as zero.
import { h, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state } from '../core/store.js';
import { todayKey, weekday, parseKey, addDays } from '../core/time.js';
import { pageHead, cardTitle, segmented, barChart, lineChart, lastDays, dowName, stat } from '../core/widgets.js';
import { notice } from '../core/ui.js';
import { paused, openItems, PAUSES } from '../core/pause.js';
import { pausedNote } from './paused.js';
import * as M from '../services/metrics.js';

export async function render() {
  let area = 'all', n = 7;
  const box = h('div', { class: 'stack' });
  const nz = (f) => (k) => f(k) || null;
  const DEF = {
    spiritual: [['prayer', (k) => (M.prayersOn(k).some(Boolean) ? M.prayedOn(k) : null)], ['quran', nz(M.quranOn)], ['dhikr', nz(M.dhikrOn)]],
    physical: [['water', nz(M.waterOn), (v) => M.fmtWater(v)], ['exercise', nz(M.exerciseOn), M.fmtDur], ['steps', nz(M.stepsOn)], ['sleep', M.sleepOn, M.fmtDur]],
    mental: [['mood', M.moodOn, (v) => t('mood.' + Math.round(v)), 'line'], ['journal', nz((k) => M.journalOn(k))], ['gratitude', nz((k) => M.journalOn(k, 'gratitude'))]],
    productivity: [['tasks', nz(M.tasksDoneOn)], ['reading', nz((k) => M.sessionsOn(k, 'reading')), M.fmtDur], ['study', nz((k) => M.sessionsOn(k, 'study')), M.fmtDur], ['habits', nz((k) => openItems(state.habits).filter((x) => x.done[k]).length)]],
  };
  function draw() {
    clear(box);
    const days = n === 1 ? [todayKey()] : lastDays(n), prev = lastDays(n, addDays(todayKey(), -n));
    for (const [a, defs] of Object.entries(DEF)) {
      if (area !== 'all' && area !== a) continue;
      box.append(h('section', {}, h('h2', { class: 'eyebrow', style: { margin: '12px 0' } }, t('area.' + a)), paused() && defs.some(([id]) => PAUSES.metrics.includes(id)) && h('div', { style: { marginBottom: '14px' } }, pausedNote()), h('div', { class: 'grid g2' }, defs.filter(([id]) => !paused() || !PAUSES.metrics.includes(id)).map(([id, f, fmt = (v) => num(+v.toFixed(1)), type]) => {
        const vals = days.map(f), rec = vals.filter((v) => v != null), mean = M.avg(vals), before = M.avg(prev.map(f)), isAvg = id === 'sleep' || id === 'mood';
        const label = t('metric.' + id);
        const month = (k) => num(parseKey(k).d);
        const main = !rec.length ? '—' : fmt(isAvg ? mean : M.sum(rec));
        // Long ranges are grouped by week so bars stay readable
        const rows = n <= 31 ? days.map((k, i) => ({ label: n === 7 ? dowName(weekday(k)) : month(k), value: vals[i] })) : Array.from({ length: Math.ceil(n / 7) }, (_, w) => { const c = vals.slice(w * 7, w * 7 + 7); return { label: month(days[w * 7]), value: type === 'line' || isAvg ? M.avg(c) : M.sum(c) || null }; });
        return h('article', { class: 'card' }, cardTitle(label), h('div', { class: 'stats' }, stat(main, t(isAvg ? 'insight.average' : 'insight.total')), n > 1 && stat(`${num(rec.length)} / ${num(n)}`, t('insight.days')), n > 1 && !isAvg && stat(mean == null ? '—' : fmt(mean), t('insight.perDay'))), n > 1 && h('div', { style: { marginTop: '14px' } }, type === 'line' ? lineChart(rows, { label, fmt }) : barChart(rows, { label, fmt, values: false, height: 120 })), n > 1 && mean != null && before != null && h('p', { class: 'faint', style: { fontSize: '0.8rem', marginTop: '6px' } }, t('insight.before', { v: fmt(before) })));
      }))));
    }
  }
  draw();
  return h('div', { class: 'page' }, pageHead(t('nav.insights'), t('insight.sub')), h('div', { class: 'hstack', style: { marginBottom: '14px' } }, segmented([1, 7, 30, 90].map((v) => ({ value: v, label: t('range.' + v) })), 7, (v) => { n = v; draw(); }, t('insight.range')), segmented(['all', ...Object.keys(DEF)].map((v) => ({ value: v, label: t('area.' + v) })), 'all', (v) => { area = v; draw(); }, t('common.category'))), notice(t('insight.honest')), box);
}
