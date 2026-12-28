// Shared UI behaviours: toasts, modals, confirm, copy/share, haptics, ripple.
import { h, icon, $ } from './dom.js';
import { t } from './i18n.js';
import { state } from './store.js';

export function toast(msg, { action, onAction, ms = 3800 } = {}) {
  let host = $('.toasts');
  if (!host) { host = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(host); }
  const el = h('div', { class: 'toast' }, h('span', { class: 'grow' }, msg),
    action && h('button', { class: 'btn sm', onclick: () => { onAction?.(); close(); } }, action));
  host.append(el);
  let done = false;
  function close() { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); }
  setTimeout(close, ms);
  return close;
}

let openCount = 0;
/** modal({ title, body: Node|Node[], actions: Node[], wide }) → { close, el } */
export function modal({ title, body, actions, wide = false, onClose, label } = {}) {
  const prevFocus = document.activeElement;
  const titleId = 'm' + Math.random().toString(36).slice(2, 7);
  const box = h('div', { class: `modal${wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': title ? titleId : null, 'aria-label': title ? null : label },
    title && h('div', { class: 'modal-head' }, h('h2', { id: titleId }, title),
      h('button', { class: 'btn icon ghost', 'aria-label': t('common.close'), onclick: () => close() }, icon('x'))),
    h('div', { class: 'modal-body' }, body),
    actions && actions.length ? h('div', { class: 'modal-actions' }, actions) : null);
  const ov = h('div', { class: 'overlay', onmousedown: (e) => { if (e.target === ov) close(); } }, box);
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { // focus trap
      const f = [...box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }
  document.addEventListener('keydown', onKey, true);
  document.body.append(ov);
  openCount++; document.body.style.overflow = 'hidden';
  setTimeout(() => (box.querySelector('[autofocus]') || box.querySelector('input, select, textarea') || box.querySelector('button'))?.focus(), 40);
  let closed = false;
  function close(result) {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey, true);
    ov.classList.add('closing');
    setTimeout(() => { ov.remove(); if (--openCount <= 0) { openCount = 0; document.body.style.overflow = ''; } }, 240);
    prevFocus?.focus?.();
    onClose?.(result);
  }
  return { close, el: box };
}

export function confirmDialog({ title, message, confirm = t('common.confirm'), danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const m = modal({
      title, body: h('p', { class: 'muted' }, message),
      actions: [
        h('button', { class: 'btn ghost', onclick: () => m.close() }, t('common.cancel')),
        h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => { result = true; m.close(); } }, confirm),
      ],
      onClose: () => resolve(result),
    });
  });
}

export function promptDialog({ title, label, value = '', placeholder = '', multiline = false, ok = t('common.save') }) {
  return new Promise((resolve) => {
    let result = null;
    const input = multiline
      ? h('textarea', { class: 'textarea', placeholder, maxlength: 2000 }, value)
      : h('input', { class: 'input', value, placeholder, maxlength: 200 });
    const submit = () => { result = input.value.trim(); m.close(); };
    if (!multiline) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    const m = modal({
      title, body: h('label', { class: 'field' }, h('span', {}, label), input),
      actions: [h('button', { class: 'btn ghost', onclick: () => m.close() }, t('common.cancel')), h('button', { class: 'btn primary', onclick: submit }, ok)],
      onClose: () => resolve(result),
    });
  });
}

export async function copyText(text, msg = t('common.copied')) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, text);
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); toast(msg); } catch { toast(t('common.copyFailed')); }
    ta.remove();
  }
}

export async function shareText({ title, text }) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  copyText(text, t('common.copiedShare'));
}

export function haptic(ms = 12) {
  if (state.prefs.haptics && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* unsupported */ } }
}

let audioCtx;
export function tick(freq = 880) {
  if (!state.prefs.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.16);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.18);
  } catch { /* audio unavailable */ }
}

/** Glass ripple on any .btn press (delegated once) */
export function installRipple() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
    const dot = h('span', { class: 'ripple', style: { width: s + 'px', height: s + 'px', left: e.clientX - r.left - s / 2 + 'px', top: e.clientY - r.top - s / 2 + 'px' } });
    b.append(dot); setTimeout(() => dot.remove(), 650);
  }, { passive: true });
}

export const loader = () => h('div', { class: 'loader', role: 'status', 'aria-label': t('common.loading') }, h('i'), h('i'), h('i'));

export function emptyState(iconName, title, text, action) {
  return h('div', { class: 'empty' }, icon(iconName), h('h3', {}, title), text && h('p', {}, text), action);
}

export function notice(text, kind = '') {
  return h('div', { class: `notice ${kind}`.trim() }, icon(kind === 'warn' ? 'alert' : 'info'), h('div', {}, text));
}

export function bookmarkButton({ on, onToggle, label }) {
  const b = h('button', { class: 'btn icon ghost bm', 'aria-pressed': String(!!on), 'aria-label': label, title: label }, icon('bookmark'));
  b.addEventListener('click', () => {
    const next = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(next));
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    haptic(10);
    onToggle(next);
  });
  return b;
}

export function download(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
