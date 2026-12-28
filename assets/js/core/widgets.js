// Reusable view pieces: page heads, forms, charts, calendars, entry rows.
import { h, svg, icon, clear } from './dom.js';
import { t, num, lang } from './i18n.js';
import { modal, toast } from './ui.js';
import { update } from './store.js';
import { addDays, daysInMonth, fmtDate, keyOf, parseKey, todayKey, weekday } from './time.js';

export function pageHead(title, sub, ...actions) {
  return h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), sub && h('p', {}, sub)), actions.length ? h('div', { class: 'hstack' }, actions) : null);
}
export const cardTitle = (title, ...right) => h('div', { class: 'card-title' }, h('h2', {}, title), right.length ? h('div', { class: 'hstack' }, right) : null);
export const stat = (value, label) => h('div', { class: 'stat' }, h('b', { class: 'num' }, value), h('small', {}, label));

export function segmented(options, value, onChange, label) {
  const box = h('div', { class: 'segmented', role: 'group', 'aria-label': label });
  for (const o of options) {
    const b = h('button', { type: 'button', 'aria-pressed': String(o.value === value), onclick: () => {
      for (const c of box.children) c.setAttribute('aria-pressed', String(c === b));
      onChange(o.value);
    } }, o.label);
    box.append(b);
  }
  return box;
}

export function switchEl(on, label, onChange) {
  const i = h('input', { type: 'checkbox', role: 'switch', checked: on, 'aria-label': label });
  i.addEventListener('change', () => onChange(i.checked, i));
  return h('label', { class: 'switch' }, i, h('span'));
}

/**
 * formModal({ title, fields, ok, onDelete, validate }) -> values | null
 * field: { k, label, type, value, options, required, min, max, step, placeholder, hint }
 */
export function formModal({ title, fields, ok = t('common.save'), onDelete, validate, intro }) {
  return new Promise((resolve) => {
    let result = null;
    const inputs = {};
    const err = h('p', { role: 'alert', style: { color: 'var(--danger)', fontSize: '0.875rem', minHeight: '1.2em' } });
    const rows = fields.map((f) => {
      let el;
      if (f.type === 'select') el = h('select', { class: 'select' }, f.options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(f.value ?? '') }, o.label)));
      else if (f.type === 'textarea') el = h('textarea', { class: 'textarea', placeholder: f.placeholder, maxlength: f.maxlength || 5000 }, f.value || '');
      else if (f.type === 'days') {
        const set = new Set(f.value || []);
        const box = h('div', { class: 'chips' }, [0, 1, 2, 3, 4, 5, 6].map((d) => {
          const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(set.has(d)), onclick: () => { set.has(d) ? set.delete(d) : set.add(d); b.setAttribute('aria-pressed', String(set.has(d))); } }, dowName(d));
          return b;
        }));
        inputs[f.k] = { get: () => [...set].sort() };
        return h('div', { class: 'field' }, h('span', {}, f.label), box);
      } else el = h('input', { class: 'input', type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder, min: f.min, max: f.max, step: f.step ?? (f.type === 'number' ? 'any' : null), maxlength: f.type === 'number' ? null : 300, inputmode: f.type === 'number' ? 'decimal' : null });
      inputs[f.k] = { el, get: () => (f.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim()) };
      return h('label', { class: 'field' }, h('span', {}, f.label), el, f.hint && h('small', { class: 'faint' }, f.hint));
    });
    const submit = () => {
      const v = {};
      for (const f of fields) {
        v[f.k] = inputs[f.k].get();
        const empty = v[f.k] === '' || v[f.k] == null;
        const bad = (f.required && empty) || (f.type === 'number' && !empty && (!Number.isFinite(v[f.k]) || (f.min != null && v[f.k] < f.min) || (f.max != null && v[f.k] > f.max)));
        if (f.type === 'date' && !empty && f.max && v[f.k] > f.max) { err.textContent = t('form.future'); return; }
        if (bad) { err.textContent = t(f.type === 'number' && !empty ? 'form.badNumber' : 'form.required', { field: f.label }); inputs[f.k].el?.focus(); return; }
      }
      const custom = validate?.(v);
      if (custom) { err.textContent = custom; return; }
      result = v; m.close();
    };
    const form = h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); submit(); } }, intro && h('p', { class: 'muted' }, intro), rows, err, h('button', { type: 'submit', hidden: true }));
    const m = modal({ title, body: form, actions: [
      onDelete && h('button', { class: 'btn ghost danger', style: { marginInlineEnd: 'auto' }, onclick: () => { m.close(); onDelete(); } }, icon('trash', 'sm'), t('common.delete')),
      h('button', { class: 'btn ghost', onclick: () => m.close() }, t('common.cancel')),
      h('button', { class: 'btn primary', onclick: submit }, ok),
    ].filter(Boolean), onClose: () => resolve(result) });
  });
}

/** Remove from a state list with an Undo toast. pick(state) returns the array. */
export function removeWithUndo(pick, id, after) {
  let item, idx = -1;
  update((s) => { const a = pick(s); idx = a.findIndex((x) => x.id === id); if (idx >= 0) [item] = a.splice(idx, 1); });
  if (idx < 0) return;
  after?.();
  toast(t('common.deleted'), { action: t('common.undo'), ms: 6000, onAction: () => { update((s) => { pick(s).splice(idx, 0, item); }); after?.(); } });
}

export function entryRow({ ic, title, sub, actions = [], onEdit, onDelete }) {
  return h('div', { class: 'entry' }, ic && icon(ic), h('div', { class: 'grow' }, h('div', { class: 't' }, title), sub && h('div', { class: 's' }, sub)),
    h('div', { class: 'acts' }, actions,
      onEdit && h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${title}`, onclick: onEdit }, icon('edit', 'sm')),
      onDelete && h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${title}`, onclick: onDelete }, icon('trash', 'sm'))));
}

export const dowName = (d, style = 'short') => new Intl.DateTimeFormat(lang() === 'ar' ? 'ar' : 'en-GB', { weekday: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + d)));
export const lastDays = (n, end = todayKey()) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));

/** Bars. rows: [{ label, value|null }] — null means "nothing recorded" and draws no bar. */
export function barChart(rows, { goal, fmt = (v) => num(v), label = '', height = 150, values } = {}) {
  const W = 420, H = height, base = H - 20, top = 18, n = rows.length;
  const max = Math.max(goal || 0, ...rows.map((r) => r.value || 0)) || 1;
  const step = W / n, bw = Math.min(30, step * 0.62), showVals = values ?? n <= 8;
  const s = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${rows.map((r) => `${r.label} ${r.value == null ? t('common.noRecord') : fmt(r.value)}`).join(', ')}` });
  s.append(svg('line', { x1: 0, x2: W, y1: base, y2: base, stroke: 'var(--glass-border)' }));
  if (goal) { const y = base - (goal / max) * (base - top); s.append(svg('line', { class: 'goal', x1: 0, x2: W, y1: y, y2: y })); }
  rows.forEach((r, i) => {
    const x = i * step + (step - bw) / 2;
    if (r.value) {
      const bh = Math.max(3, (r.value / max) * (base - top));
      // Solid fill: an objectBoundingBox gradient would vary per bar and read as data
      const b = svg('rect', { x, y: base - bh, width: bw, height: bh, rx: Math.min(6, bw / 2), fill: 'var(--rose)' });
      b.append(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'title'), { textContent: `${r.label}: ${fmt(r.value)}` }));
      s.append(b);
      if (showVals) { const tx = svg('text', { class: 'val', x: x + bw / 2, y: base - bh - 5, 'text-anchor': 'middle' }); tx.textContent = fmt(r.value); s.append(tx); }
    }
    if (n <= 12 || i % Math.ceil(n / 8) === 0) { const tx = svg('text', { x: x + bw / 2, y: H - 5, 'text-anchor': 'middle' }); tx.textContent = r.label; s.append(tx); }
  });
  return s;
}

/** Line with gaps where nothing was recorded. */
export function lineChart(rows, { min = 1, max = 5, label = '', fmt = (v) => num(v), height = 140 } = {}) {
  const W = 420, H = height, base = H - 22, top = 12, step = W / rows.length;
  const s = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${rows.map((r) => `${r.label} ${r.value == null ? t('common.noRecord') : fmt(r.value)}`).join(', ')}` });
  let prev = null;
  rows.forEach((r, i) => {
    const x = i * step + step / 2;
    if (r.value != null) {
      const y = base - ((r.value - min) / (max - min || 1)) * (base - top);
      if (prev) s.append(svg('line', { class: 'line', x1: prev[0], y1: prev[1], x2: x, y2: y }));
      prev = [x, y];
      const c = svg('circle', { class: 'pt', cx: x, cy: y, r: 4 });
      c.append(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'title'), { textContent: `${r.label}: ${fmt(r.value)}` }));
      s.append(c);
    } else prev = null;
    if (rows.length <= 12 || i % Math.ceil(rows.length / 8) === 0) { const tx = svg('text', { x, y: H - 5, 'text-anchor': 'middle' }); tx.textContent = r.label; s.append(tx); }
  });
  return s;
}

/** Month calendar with working previous/next. cell(dayKey, el) decorates; onPick(dayKey) optional. */
export function monthCalendar({ cell, onPick, start = todayKey(), allowFuture = false, onMonth }) {
  let { y, m } = parseKey(start);
  let selected = null;
  const box = h('div');
  function draw() {
    const today = todayKey(), first = keyOf(y, m, 1), lead = weekday(first);
    const grid = h('div', { class: 'cal' }, [0, 1, 2, 3, 4, 5, 6].map((d) => h('div', { class: 'dow' }, dowName(d, 'narrow'))));
    for (let i = 0; i < lead; i++) grid.append(h('div'));
    for (let d = 1; d <= daysInMonth(y, m); d++) {
      const k = keyOf(y, m, d), future = k > today, can = onPick && (allowFuture || !future);
      const el = h(can ? 'button' : 'div', { class: `day${k === today ? ' today' : ''}${future ? ' future' : ''}${k === selected ? ' sel' : ''}`, 'aria-label': can ? fmtDate(k) : null, onclick: can ? () => { selected = k; draw(); onPick(k); } : null }, h('span', {}, num(d)));
      cell?.(k, el); grid.append(el);
    }
    const atEnd = !allowFuture && keyOf(y, m, 1).slice(0, 7) >= today.slice(0, 7);
    clear(box).append(h('div', { class: 'hstack between', style: { marginBottom: '12px' } },
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.prevMonth'), onclick: () => shift(-1) }, icon('chevL', 'sm flip-rtl')),
      h('b', {}, fmtDate(first, { month: 'long', year: 'numeric' })),
      h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.nextMonth'), disabled: atEnd, onclick: () => shift(1) }, icon('chevR', 'sm flip-rtl'))), grid);
    onMonth?.(y, m);
  }
  function shift(n) { m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } draw(); }
  draw();
  box.redraw = draw;
  return box;
}

/** A live region that re-renders one block without touching the rest of the page. */
export function live(fn, tag = 'div', attrs = {}) {
  const el = h(tag, attrs);
  el.refresh = () => { clear(el).append(...[fn()].flat(Infinity).filter(Boolean)); };
  el.refresh();
  return el;
}

export const dayField = (value = todayKey()) => ({ k: 'day', label: t('common.date'), type: 'date', value, max: todayKey(), required: true });
/** Goal editor used by every tracker. get()/set(v) work in the user's own unit. */
export function goalButton(label, get, set, { min = 1, max = 100000, unit = '', hint } = {}) {
  return h('button', { class: 'btn sm', onclick: async () => { const v = await formModal({ title: label, fields: [{ k: 'g', label: unit ? `${label} (${unit})` : label, type: 'number', min, max, value: get(), required: true, hint }] }); if (v) set(v.g); } }, icon('target', 'sm'), label);
}
/** Week / month switch around a bar chart. valueOf(dayKey) -> number | null */
export function trend(title, valueOf, { goal, fmt, extra } = {}) {
  let n = 7;
  const body = live(() => { const days = lastDays(n), vals = days.map(valueOf), rec = vals.filter((v) => v != null); return [
    barChart(days.map((k, i) => ({ label: n === 7 ? dowName(weekday(k)) : num(parseKey(k).d), value: vals[i] })), { goal: goal?.(), fmt, label: title }),
    h('p', { class: 'muted', style: { fontSize: '0.85rem', marginTop: '8px' } }, rec.length ? t('common.avgLine', { v: (fmt || num)(rec.reduce((a, b) => a + b, 0) / rec.length), n: rec.length }) : t('common.nothingYet')), extra?.(days)]; });
  const el = h('section', { class: 'card' }, cardTitle(title, segmented([{ value: 7, label: t('range.7') }, { value: 30, label: t('range.30') }], 7, (v) => { n = v; body.refresh(); }, title)), body);
  el.refresh = body.refresh;
  return el;
}
