// One visit to the Quran: what was opened and what was already recorded, so DEENORA can ask
// "How much did you read?" on the way out without counting anything twice.
// Kept on the device until answered, so a visit cut short by closing the app is asked about next time.
import { h } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { modal, toast } from '../core/ui.js';
import { todayKey } from '../core/time.js';

const K = 'deenora:reading';
const get = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const put = (s) => { try { s ? localStorage.setItem(K, JSON.stringify(s)) : localStorage.removeItem(K); } catch { /* full */ } };

/** Add (or take back) ayahs on a day. */
function record(n, day) { update((s) => { s.quran.log[day] = Math.max(0, (s.quran.log[day] || 0) + n); if (!s.quran.log[day]) delete s.quran.log[day]; }); }
/** Recorded with a button while reading. */
export function logAyahs(n) { const s = get(); record(n, s?.day || todayKey()); if (s) { s.logged = Math.max(0, s.logged + n); put(s); } }
/** Called when a page or surah is shown. */
export function opened({ name, page, count }) {
  const s = get() || { day: todayKey(), logged: 0, pages: {} };
  s.name = name; if (page) s.pages[page] = count; put(s);
}
export const pending = () => !!get();

let asking = null;
/** Resolves once answered, skipped or closed. */
export function askReading() {
  const s = get();
  if (!s) return Promise.resolve();
  return (asking ||= new Promise((done) => {
    const pages = Object.values(s.pages), all = pages.reduce((a, b) => a + b, 0), late = s.day !== todayKey();
    const input = h('input', { class: 'input num', type: 'number', min: 0, max: 6236, inputmode: 'numeric', value: s.logged || '', placeholder: '0', 'aria-label': t('ask.ayahs') });
    const add = (n) => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = Math.min(6236, (+input.value || 0) + n); } }, `+${n}`);
    const save = () => { if (input.value !== '' && !input.reportValidity()) return; const n = Math.min(6236, Math.max(0, Math.round(+input.value || 0))), diff = n - s.logged; if (diff) { record(diff, s.day); toast(t('common.saved'), { action: t('common.undo'), onAction: () => { record(-diff, s.day); window.DEENORA.refreshAll(); } }); } m.close(); };
    const m = modal({ title: t('ask.title'), body: h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); save(); } },
      h('p', { class: 'muted' }, late ? t('ask.late', { s: s.name }) : t('ask.text', { s: s.name }), s.logged ? ' ' + t('ask.already', { n: s.logged }) : ''),
      h('label', { class: 'field' }, h('span', {}, t('ask.ayahs')), input), h('div', { class: 'chips' }, add(1), add(5), add(10), pages.length > 0 && all > s.logged && h('button', { type: 'button', class: 'chip', onclick: () => { input.value = all; } }, t(pages.length === 1 ? 'ask.page' : 'ask.pages', { p: num(pages.length), n: num(all) })))),
    actions: [h('button', { class: 'btn ghost', onclick: () => m.close() }, t('ask.skip')), h('button', { class: 'btn primary', onclick: save }, t('common.save'))],
    onClose: () => { put(null); asking = null; done(); } });
  }));
}
