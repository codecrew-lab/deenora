// Section hubs: Spiritual, Wellness, Growth. Each card shows today's own figure for that module.
import { h, icon } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { GROUPS } from '../core/nav.js';
import { routePaused, openItems } from '../core/pause.js';
import { state } from '../core/store.js';
import { todayKey } from '../core/time.js';
import * as M from '../services/metrics.js';

function liveText(id) {
  const k = todayKey();
  switch (id) {
    case 'salah': return t('live.prayers', { a: M.prayedOn(k) });
    case 'times': return state.location ? state.location.name : t('city.choose');
    case 'quran': return state.quran.last ? t('live.resume', { s: state.quran.last.name, a: state.quran.last.a }) : null;
    case 'duas': return state.duas.saved.length ? t('live.saved', { n: state.duas.saved.length }) : null;
    case 'dhikr': return M.dhikrOn(k) ? t('live.dhikr', { n: M.dhikrOn(k) }) : null;
    case 'water': return t('live.of', { a: M.fmtWater(M.waterOn(k)), b: M.fmtWater(state.prefs.waterGoal) });
    case 'exercise': return M.exerciseOn(k) ? M.fmtDur(M.exerciseOn(k)) : null;
    case 'walking': return M.stepsOn(k) ? t('live.steps', { n: M.stepsOn(k) }) : null;
    case 'sleep': return M.sleepOn(k) != null ? M.fmtDur(M.sleepOn(k)) : null;
    case 'mood': return M.moodOn(k) != null ? t('mood.' + Math.round(M.moodOn(k))) : null;
    case 'habits': { const x = M.habitsOn(k); return x.due.length ? `${num(x.done)} / ${num(x.due.length)}` : null; }
    case 'tasks': { const n = M.tasksFor(k).length; return n ? t('live.tasks', { n }) : null; }
    case 'reading': return M.sessionsOn(k, 'reading') ? M.fmtDur(M.sessionsOn(k, 'reading')) : null;
    case 'goals': { const n = openItems(state.goals).filter((g) => g.status === 'active').length; return n ? t('live.goals', { n }) : null; }
    default: return null;
  }
}

export async function render({ route }) {
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, t('nav.' + route)), h('p', {}, t('hub.' + route)))),
    h('div', { class: 'hub-grid' }, GROUPS[route].map((i) => { const off = routePaused(i.id), live = off ? t('pause.short') : liveText(i.id); return h('a', { class: 'card interactive hub-card' + (off ? ' locked' : ''), href: '#/' + i.id }, h('span', { class: 'ic' }, icon(off ? 'lock' : i.icon)), h('span', { class: 'tx' }, h('h3', {}, t('nav.' + i.id)), live ? h('span', { class: 'live' }, live) : h('p', {}, t('desc.' + i.id)))); })));
}
