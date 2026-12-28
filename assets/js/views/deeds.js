// Good deeds and sadaqah: private lists, no scores.
import { h, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { fmtDate } from '../core/time.js';
import { pageHead, cardTitle, live, formModal, entryRow, removeWithUndo, dayField } from '../core/widgets.js';
import { monthDays } from '../services/metrics.js';

const CUR = ['AED', 'SAR', 'INR', 'PKR', 'BDT', 'IDR', 'MYR', 'TRY', 'EGP', 'QAR', 'KWD', 'OMR', 'BHD', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'];
export async function render() {
  const mk = (key, title, addLabel, fields, row, foot) => { const el = live(() => { const es = state[key].slice().sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).slice(0, 40); return [cardTitle(title, h('button', { class: 'btn sm primary', onclick: () => edit() }, icon('plus', 'sm'), addLabel)), foot?.(), es.length ? es.map((e) => entryRow({ ...row(e), onEdit: () => edit(e), onDelete: () => removeWithUndo((s) => s[key], e.id, el.refresh) })) : h('p', { class: 'muted' }, t('common.nothingYet'))]; }, 'section', { class: 'card' });
    const edit = async (e) => { const v = await formModal({ title: e ? t('common.edit') : addLabel, fields: fields(e) }); if (v) { update((s) => { if (e) Object.assign(s[key].find((x) => x.id === e.id), v); else s[key].push({ id: uid(), at: Date.now(), ...v }); }); el.refresh(); } }; return el; };
  const d = (k) => fmtDate(k, { day: 'numeric', month: 'short' });
  return h('div', { class: 'page' }, pageHead(t('nav.deeds'), t('deed.sub')), h('div', { class: 'grid g2', style: { alignItems: 'start' } },
    mk('deeds', t('deed.title'), t('deed.add'), (e) => [{ k: 'text', label: t('deed.what'), value: e?.text, required: true }, dayField(e?.day)], (e) => ({ ic: 'sparkle', title: e.text, sub: d(e.day) })),
    mk('sadaqah', t('sadaqah.title'), t('sadaqah.add'), (e) => [{ k: 'amount', label: t('common.amount'), type: 'number', min: 0.01, max: 1e9, value: e?.amount, required: true }, { k: 'currency', label: t('sadaqah.currency'), type: 'select', value: e?.currency || state.sadaqah.at(-1)?.currency || 'AED', options: CUR.map((c) => ({ value: c, label: c })) }, dayField(e?.day), { k: 'note', label: t('common.note'), value: e?.note }], (e) => ({ ic: 'coin', title: `${num(e.amount)} ${e.currency}`, sub: [d(e.day), e.note].filter(Boolean).join(' · ') }),
      () => { const md = new Set(monthDays()), by = {}; state.sadaqah.filter((x) => md.has(x.day)).forEach((x) => { by[x.currency] = (by[x.currency] || 0) + x.amount; }); return Object.keys(by).length ? h('p', { class: 'muted', style: { marginBottom: '8px' } }, `${t('common.month')}: ${Object.entries(by).map(([c, n]) => `${num(n)} ${c}`).join(' + ')}`) : null; })));
}
