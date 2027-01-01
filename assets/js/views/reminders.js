import { h, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { fmtHM, todayKey, pad, activeTZ } from '../core/time.js';
import { notice } from '../core/ui.js';
import { pageHead, cardTitle, live, switchEl, formModal, dowName, removeWithUndo } from '../core/widgets.js';
import { paused } from '../core/pause.js';
import { pausedNote } from './paused.js';
import { permission, askPermission, planFor, shown } from '../services/notify.js';
import { toast } from '../core/ui.js';
import { pushReady, pushSupported, pushOn, pushLive, enablePush, disablePush, testPush, onPush } from '../services/push.js';
import { isIOS, installed, installButton } from '../services/install.js';

const inCat = (x, c) => shown(x) && (!x.label || x.cat === 'spiritual') === (c === 'spiritual');
export async function render() {
  function refresh() { list.refresh(); drawPlan(); perm.refresh(); }
  const turnOn = async () => { if (!pushReady()) { if (permission() === 'default') await askPermission(); if (perm.isConnected) perm.refresh(); return; } if (pushSupported() && !pushOn() && permission() !== 'denied') await enable(); };
  const enable = async () => { toast(t('rem.pushStarting'), { ms: 6000 }); const r = await enablePush(); if (r === 'on') toast(t('rem.pushReady')); if (r === 'failed') toast(t('rem.pushFail')); if (perm.isConnected) perm.refresh(); };
  const anyOn = () => state.reminders.prayer || state.reminders.ramadan || state.reminders.items.some((x) => x.on);
  const perm = live(() => {
    const row = (text, ...btns) => [h('div', { class: 'push-row' }, icon('bell'), h('div', { class: 'grow' }, h('h2', {}, t('rem.pushTitle')), h('p', { class: 'muted' }, text)), h('div', { class: 'hstack' }, btns)), pushReady() && h('p', { class: 'faint push-note' }, t('rem.pushPrivate'), ' ', t('rem.pushDays'))];
    if (!pushReady()) { const p = permission(); return p === 'default' ? row(t('rem.openOff'), h('button', { class: 'btn primary', onclick: turnOn }, t('rem.pushBtn'))) : row(t(p === 'granted' ? 'rem.openOn' : 'rem.' + p)); }
    if (!pushSupported()) return isIOS && !installed() ? row(t('rem.pushIOS'), installButton()) : row(t('rem.unsupported'));
    if (permission() === 'denied') return row(t('rem.denied'));
    if (!pushOn()) return row(t('rem.pushOff'), h('button', { class: 'btn primary', onclick: enable }, t('rem.pushBtn')));
    return row([t(pushLive() ? 'rem.pushOn' : 'rem.pushWait'), !anyOn() && h('b', {}, ' ' + t('rem.pushNone'))], h('button', { class: 'btn', onclick: async () => toast(t((await testPush()) ? 'rem.pushTesting' : 'rem.pushFail'), { ms: 8000 }) }, t('rem.pushTest')), h('button', { class: 'btn ghost', onclick: async () => { await disablePush(); perm.refresh(); } }, t('rem.pushStop')));
  }, 'section', { class: 'card push-card' });
  const off = onPush(() => perm.refresh());
  const edit = async (it) => {
    const v = await formModal({ title: it ? it.label || t('rem.' + it.id) : t('rem.new'), fields: [...(!it || it.label ? [{ k: 'label', label: t('common.name'), value: it?.label, required: true }, { k: 'cat', label: t('common.category'), type: 'select', value: it?.cat === 'spiritual' ? 'spiritual' : it ? 'other' : paused() ? 'other' : 'spiritual', options: ['spiritual', 'other'].filter((c) => !paused() || c !== 'spiritual').map((c) => ({ value: c, label: t('rem.c.' + c) })) }] : []), { k: 'time', label: t('common.time'), type: 'time', value: it?.time || '09:00', required: true }, { k: 'days', label: t('hifz.days'), type: 'days', value: it?.days || [0, 1, 2, 3, 4, 5, 6] }, { k: 'every', label: t('rem.every'), type: 'number', min: 30, max: 720, step: 15, value: it?.every, hint: t('rem.everyHint') }, { k: 'until', label: t('rem.until'), type: 'time', value: it?.until }],
      validate: (x) => (!x.days.length ? t('hifz.pickDay') : x.every && !x.until ? t('rem.needUntil') : x.every && x.until <= x.time ? t('rem.badUntil') : null), onDelete: it?.label && (() => removeWithUndo((s) => s.reminders.items, it.id, refresh)) });
    if (!v) return;
    update((s) => { if (it) Object.assign(s.reminders.items.find((x) => x.id === it.id), v); else s.reminders.items.push({ id: 'u' + uid(), on: true, route: 'reminders', ...v }); });
    if (!it) turnOn(); refresh();
  };
  const list = live(() => { const r = state.reminders; return [
    h('section', { class: 'card' }, cardTitle(t(paused() ? 'pause.name' : 'rem.prayers')), paused() ? pausedNote() : [ h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('rem.prayer'), h('div', { class: 'sub' }, state.location ? state.location.name : t('city.needText'))), switchEl(r.prayer, t('rem.prayer'), (on) => { update((s) => { s.reminders.prayer = on; }); if (on) turnOn(); refresh(); })), h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('rem.lead')), h('div', { class: 'ctl' }, h('select', { class: 'select', 'aria-label': t('rem.lead'), onchange: (e) => { update((s) => { s.reminders.prayerLead = +e.target.value; }); refresh(); } }, [0, 5, 10, 15, 30].map((v) => h('option', { value: v, selected: v === r.prayerLead }, v ? t('rem.minBefore', { n: v }) : t('rem.onTime')))))), h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('rem.ramadan'), h('div', { class: 'sub' }, t('rem.ramadanSub'))), switchEl(r.ramadan, t('rem.ramadan'), (on) => { update((s) => { s.reminders.ramadan = on; }); if (on) turnOn(); refresh(); }))]),
    ['spiritual', 'other'].filter((c) => (!paused() || c !== 'spiritual') && r.items.some((x) => inCat(x, c))).map((c) => h('section', { class: 'card' }, cardTitle(t('rem.c.' + c)), r.items.filter((x) => inCat(x, c)).map((it) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, it.label || t('rem.' + it.id), h('div', { class: 'sub' }, fmtHM(it.time), it.every && it.until ? ` – ${fmtHM(it.until)}, ${t('rem.everyN', { n: it.every })}` : '', ' · ', it.days.length === 7 ? t('hifz.daily') : it.days.map((d) => dowName(d)).join(', '))), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${it.label || t('rem.' + it.id)}`, onclick: () => edit(it) }, icon('edit', 'sm')), switchEl(it.on, it.label || t('rem.' + it.id), (on) => { update((s) => { s.reminders.items.find((x) => x.id === it.id).on = on; }); if (on) turnOn(); refresh(); })))))]; }, 'div', { class: 'grid g2' });
  const planBox = h('section', { class: 'card' });
  const drawPlan = async () => { const p = await planFor(todayKey()); planBox.replaceChildren(cardTitle(t('rem.today'), h('span', { class: 'badge' }, num(p.length))), ...(p.length ? p.map((x) => h('div', { class: 'tl-item', style: { marginBottom: '6px' } }, h('time', {}, fmtHM(`${pad(Math.floor(x.min / 60))}:${pad(x.min % 60)}`)), h('span', { class: 'grow' }, x.title))) : [h('p', { class: 'muted' }, t('rem.nonePlanned'))]), h('p', { class: 'faint', style: { fontSize: '0.78rem', marginTop: '10px' } }, t('rem.tz', { z: activeTZ() }))); };
  drawPlan();
  return { destroy: off, el: h('div', { class: 'page' }, pageHead(t('nav.reminders'), t('rem.sub'), h('button', { class: 'btn', onclick: () => { update((s) => { s.reminders.prayer = s.reminders.ramadan = false; s.reminders.items.forEach((x) => { x.on = false; }); }); refresh(); } }, t('rem.allOff')), h('button', { class: 'btn primary', onclick: () => edit() }, icon('plus', 'sm'), t('rem.new'))), h('div', { class: 'stack' }, perm, planBox, list, notice(t(paused() ? 'pause.honest' : 'rem.honest')))) };
}
