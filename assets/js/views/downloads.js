// What is kept on this device for use without a connection, with the real size of each recitation.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { confirmDialog, toast } from '../core/ui.js';
import { pageHead, cardTitle } from '../core/widgets.js';
import { state } from '../core/store.js';
import * as Q from '../services/quran.js';
import * as A from '../services/audio.js';
import { reciter, setReciter } from '../services/player.js';

export async function render() {
  const m = await Q.meta(), list = h('div', { class: 'surah-list' }), space = h('p', { class: 'muted small' }), rows = new Map(), trs = h('div'); let r = reciter(), dead = false;
  const idx = await A.downloads();
  const tellEnd = (x) => { if (x === 'full') toast(t('dl.full'), { ms: 7000 }); if (x === 'failed') toast(t('dl.failed'), { ms: 7000 }); };
  const one = (s) => { const x = idx[`${r.id}|${s.n}`], j = A.job(r, s.n), done = x?.n === s.count;
    return [h('span', { class: 'surah-no num' }, num(s.n)), h('span', {}, h('b', {}, s.en), h('small', { role: j ? 'status' : null }, j ? t('dl.going', { a: j.n, b: j.total, m: A.mb(j.bytes) }) : done ? t('dl.kept', { m: A.mb(x.bytes) }) : x ? t('dl.part', { a: x.n, b: s.count }) : t('quran.ayahs', { n: s.count }))),
      j ? h('button', { class: 'btn icon ghost', 'aria-label': `${t('dl.stop')}: ${s.en}`, onclick: () => A.cancel(r, s.n) }, icon('x')) : done ? h('button', { class: 'btn icon ghost', 'aria-label': `${t('dl.remove')}: ${s.en}`, onclick: () => A.remove(r, s.n) }, icon('trash')) : h('button', { class: 'btn icon ghost', 'aria-label': `${t('dl.get')}: ${s.en}`, disabled: !navigator.onLine, onclick: async () => tellEnd(await A.download(r, s.n)) }, icon('download'))]; };
  const draw = () => { if (dead) return; for (const s of m.surahs) { let e = rows.get(s.n); if (!e) { e = h('div', { class: 'surah-row' }); rows.set(s.n, e); list.append(e); } const x = idx[`${r.id}|${s.n}`], j = A.job(r, s.n), sig = `${r.id}${j ? 'j' + j.n : ''}${x ? 'x' + x.n : ''}`; if (e.dataset.sig !== sig) { e.dataset.sig = sig; clear(e).append(...one(s)); } } sum(); };
  const sum = async () => { const all = Object.values(idx), b = all.reduce((a, x) => a + x.bytes, 0), key = `${all.length}|${b}`; if (space.dataset.k === key) return; space.dataset.k = key; let free = ''; try { const e = await navigator.storage.estimate(); free = e.quota ? ' ' + t('dl.room', { m: A.mb(e.quota - e.usage) }) : ''; } catch { /* not reported here */ } space.textContent = (b ? t('dl.total', { n: all.length, m: A.mb(b) }) : t('dl.none')) + free; };
  const text = async () => { const ok = await Q.translationSaved(state.prefs.translation); if (dead) return; const row = (a, b, btn) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, a, h('div', { class: 'sub' }, b)), btn); clear(trs).append(row(t('dl.arabic'), t('dl.inApp'), icon('check')), row(Q.edition(state.prefs.translation).name, t(ok ? 'dl.saved' : 'dl.trSize'), ok ? icon('check') : h('button', { class: 'btn sm', onclick: async (e) => { e.target.disabled = true; try { await Q.translation(state.prefs.translation); } catch { toast(t('dl.failed')); } text(); } }, t('dl.get')))); };
  const off = A.onDownloads(draw); draw(); text();
  return { el: h('div', { class: 'page' }, pageHead(t('nav.downloads'), t('dl.sub')), h('div', { class: 'stack' }, h('section', { class: 'card' }, cardTitle(t('dl.text')), trs), h('section', { class: 'card' }, cardTitle(t('dl.audio'), Object.keys(idx).length ? h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmDialog({ title: t('dl.removeAll'), message: t('dl.removeAllText'), confirm: t('dl.removeAll'), danger: true })) { await A.removeAll(); window.DEENORA.refreshAll(); } } }, t('dl.removeAll')) : null), space,
    h('label', { class: 'field', style: { margin: '14px 0' } }, h('span', {}, t('player.reciter')), h('select', { class: 'select', onchange: (e) => { setReciter(e.target.value); r = reciter(); draw(); } }, A.RECITERS.map((x) => h('option', { value: x.id, selected: x.id === r.id }, x.name)))), list))), destroy: () => { dead = true; off(); } };
}
