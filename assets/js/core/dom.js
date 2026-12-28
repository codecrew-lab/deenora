// Tiny DOM toolkit. Text is always inserted as text nodes, never parsed as HTML.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * h('div', { class: 'card', onclick: fn, 'aria-label': 'x' }, 'text', child, [more])
 * Attribute values of false/null/undefined are skipped.
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  applyAttrs(el, attrs);
  append(el, children);
  return el;
}

function applyAttrs(el, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'value' && 'value' in el) el.value = v;
    else if (k === 'checked' || k === 'selected' || k === 'disabled') el[k] = !!v;
    else if (k === 'ref' && typeof v === 'function') v(el);
    else el.setAttribute(k, v === true ? '' : v);
  }
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v);
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

// Line icons drawn for DEENORA (24px grid, 1.7 stroke).
const ICONS = {
  home: 'M3.5 10.5 12 3.8l8.5 6.7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z',
  salah: 'M12 2.8c3 2.3 4.5 4.6 4.5 7v1.4H7.5V9.8c0-2.4 1.5-4.7 4.5-7Z M5 21V12.5h14V21 M9.5 21v-4a2.5 2.5 0 0 1 5 0v4 M3 21h18',
  duas: 'M7 11V5.5a1.5 1.5 0 0 1 3 0V10 M10 10V4.5a1.5 1.5 0 0 1 3 0V10 M13 10V5.5a1.5 1.5 0 0 1 3 0v7.5c0 4-2.6 7-6.3 7-2.7 0-4.3-1.7-5.6-4.1L2.6 12.6a1.5 1.5 0 0 1 2.6-1.5L7 13.5',
  quran: 'M12 6.5C10 5 7.3 4.4 3.5 4.5v14c3.8-.1 6.5.5 8.5 2 2-1.5 4.7-2.1 8.5-2v-14c-3.8-.1-6.5.5-8.5 2Z M12 6.5v14',
  explore: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z',
  dhikr: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M6.5 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M17.5 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M5 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M19 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M12 17v4.5 M10 19.5h4',
  qibla: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 6.5l2.6 6.3L12 11.5l-2.6 1.3z M12 3v1.5 M12 19.5V21 M3 12h1.5 M19.5 12H21',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z',
  book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15Z M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3',
  tools: 'M4 7h10 M18 7h2 M16 5v4 M4 17h4 M12 17h8 M10 15v4 M4 12h14 M20 12h0',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 7v5l3.5 2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z M21 21l-4.3-4.3',
  bookmark: 'M6 3.5h12V21l-6-4.2L6 21z',
  share: 'M12 15V3.5 M7.5 8 12 3.5 16.5 8 M5 12.5v6A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-6',
  copy: 'M9 9h10.5v11.5H9z M15 9V4.5H4.5V15H9',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12 M18 6 6 18',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  undo: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  chevR: 'M9 6l6 6-6 6',
  chevL: 'M15 6l-6 6 6 6',
  chevD: 'M6 9l6 6 6-6',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  bell: 'M6 9.5a6 6 0 0 1 12 0c0 4.5 1.8 6.5 1.8 6.5H4.2S6 14 6 9.5Z M10 19.5a2 2 0 0 0 4 0',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z M12 2.5v2 M12 19.5v2 M4.6 4.6 6 6 M18 18l1.4 1.4 M2.5 12h2 M19.5 12h2 M4.6 19.4 6 18 M18 6l1.4-1.4',
  sunrise: 'M12 3v5 M9 5.5 12 3l3 2.5 M4 14h1.5 M18.5 14H20 M6.3 8.3l1 1 M16.7 9.3l1-1 M7.5 18a4.5 4.5 0 0 1 9 0 M3 21h18',
  heart: 'M12 20.5s-8-4.7-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9.5c0 6.3-8 11-8 11Z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  calendar: 'M4 6.5h16V20H4z M4 10.5h16 M8.5 3.5v5 M15.5 3.5v5',
  chart: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
  play: 'M7 4.5v15l12.5-7.5z',
  pause: 'M7 4.5h3.5v15H7z M13.5 4.5H17v15h-3.5z',
  expand: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  trash: 'M4 7h16 M9.5 7V4.5h5V7 M6.5 7l1 13h9l1-13',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4.5 20.5a7.5 7.5 0 0 1 15 0',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M3 12h18 M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z',
  download: 'M12 3.5V15 M7.5 10.5 12 15l4.5-4.5 M5 19.5h14',
  upload: 'M12 15V3.5 M7.5 8 12 3.5 16.5 8 M5 19.5h14',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5.5 M12 7.5v.5',
  alert: 'M12 3.5 2.5 20h19z M12 10v4.5 M12 17.5v.3',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  hand: 'M12 21c-4 0-7-2.6-7-7V9.5a1.5 1.5 0 0 1 3 0V12 M8 12V5.5a1.5 1.5 0 0 1 3 0V11 M11 11V4.5a1.5 1.5 0 0 1 3 0V11 M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4.4-2 7-5 7',
  leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15 M5 19c3-4 6-6.5 9-8',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M14.8 9.2c-.5-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2.1c1.6.4 2.8 1 2.8 2.2s-1.2 2-2.8 2c-1.3 0-2.4-.5-2.9-1.5 M12 6v1.8 M12 16.2V18',
  journal: 'M6 3.5h12a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6z M9.5 8h6 M9.5 11.5h6 M9.5 15h3.5 M6 3.5v17',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  volume: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z M16 9a4 4 0 0 1 0 6 M18.5 6.5a7.5 7.5 0 0 1 0 11',
  vibrate: 'M8 4h8v16H8z M4.5 8v8 M19.5 8v8 M2 10v4 M22 10v4',
  refresh: 'M20 11.5A8 8 0 0 0 6 6.5L4 8.5 M4 4v4.5h4.5 M4 12.5a8 8 0 0 0 14 5l2-2 M20 20v-4.5h-4.5',
  cloud: 'M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17.5 18.5z',
  lock: 'M6 10.5h12V21H6z M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  arrowR: 'M5 12h14 M13 6l6 6-6 6',
  drag: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
  up: 'M12 19V5 M6 11l6-6 6 6',
  down: 'M12 5v14 M18 13l-6 6-6-6',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  eyeOff: 'M3 3l18 18 M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.4 M6.6 6.6C4 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1',
};

export function icon(name, cls = '') {
  const s = svg('svg', { class: `icon-svg ${cls}`.trim(), viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  const d = ICONS[name] || ICONS.info;
  for (const part of d.split(' M').map((p, i) => (i ? 'M' + p : p))) s.append(svg('path', { d: part }));
  return s;
}

/** DEENORA mark: a pointed arch drawn as two arcs meeting above a still horizon, inside a soft ring. */
let markN = 0;
export function brandMark(cls = 'mark') {
  const id = 'dmG' + (++markN), fill = `url(#${id})`; // unique: a gradient inside a hidden element cannot paint others
  return svg('svg', { class: cls, viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    svg('defs', {},
      svg('linearGradient', { id, x1: '0', y1: '0', x2: '1', y2: '1' },
        svg('stop', { offset: '0', 'stop-color': '#FFF5F7' }),
        svg('stop', { offset: '0.5', 'stop-color': '#F4C8D7' }),
        svg('stop', { offset: '1', 'stop-color': '#D9BDA9' }))),
    svg('circle', { cx: 24, cy: 24, r: 22, fill: 'none', stroke: fill, 'stroke-opacity': '0.35', 'stroke-width': 1.2 }),
    svg('path', { d: 'M14 36V22.5C14 15.5 19 11 24 7c5 4 10 8.5 10 15.5V36', fill: 'none', stroke: fill, 'stroke-width': 2.2, 'stroke-linecap': 'round' }),
    svg('path', { d: 'M19 36V24.5c0-3.6 2.2-6.3 5-8.6 2.8 2.3 5 5 5 8.6V36', fill: fill, 'fill-opacity': '0.22', stroke: fill, 'stroke-width': 1.4 }),
    svg('path', { d: 'M10 36h28', stroke: fill, 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
}

export function wordmark(size = '') {
  return h('span', { class: `wordmark ${size}`.trim() }, brandMark(), h('span', { class: 'type' }, 'DEENORA'));
}

/** Progress ring (0..1). Gradient defs are injected once in index.html. */
export function ring(p, label, size = 64, w = 6) {
  const r = (size - w) / 2, c = 2 * Math.PI * r;
  const bar = svg('circle', { class: 'bar', cx: size / 2, cy: size / 2, r, 'stroke-dasharray': c, 'stroke-dashoffset': c });
  const el = h('div', { class: 'ring', style: { '--size': size + 'px', '--w': w + 'px' }, role: 'img', 'aria-label': typeof label === 'string' ? label : '' },
    svg('svg', { viewBox: `0 0 ${size} ${size}` },
      svg('circle', { class: 'track', cx: size / 2, cy: size / 2, r }), bar),
    h('span', { class: 'label' }, label));
  requestAnimationFrame(() => requestAnimationFrame(() => bar.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(1, p))))));
  return el;
}

export function barLine(p) {
  const i = h('i');
  requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; }));
  return h('div', { class: 'bar-line' }, i);
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Debounce helper */
export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
