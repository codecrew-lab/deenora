// "Install DEENORA": the browser's own prompt where there is one, clear steps where there is not.
import { h, icon } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { modal, toast } from '../core/ui.js';

const DK = 'deenora:installLater', IK = 'deenora:installed', subs = new Set(), ua = navigator.userAgent;
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!localStorage.getItem(IK);
export const canPrompt = () => !!window.__install;
export const onInstall = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const tell = () => { if (installed()) document.querySelectorAll('.inst-slot').forEach((x) => x.remove()); subs.forEach((f) => f()); };
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__install = e; localStorage.removeItem(IK); tell(); }); // offered again: it was uninstalled
window.addEventListener('appinstalled', () => { window.__install = null; localStorage.setItem(IK, '1'); toast(t('inst.done'), { ms: 7000 }); tell(); });

export const later = () => { try { localStorage.setItem(DK, Date.now()); } catch { /* full */ } tell(); };
export const postponed = () => Date.now() - (+localStorage.getItem(DK) || 0) < 7 * 864e5;

/** Which set of steps fits this browser */
export function guide() {
  if (isIOS) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'iosOther' : 'ios';
  if (/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'ffAndroid' : 'android';
  if (/Firefox/.test(ua)) return 'firefox';
  if (/Macintosh/.test(ua) && !/Chrome|Edg/.test(ua)) return 'mac';
  return /Edg/.test(ua) ? 'edge' : 'chrome';
}
export async function install() {
  if (installed()) { toast(t('inst.already')); return; }
  const e = window.__install;
  if (e) { window.__install = null; e.prompt(); await e.userChoice; tell(); return; } // a prompt can be used once
  const steps = t('inst.steps.' + guide()).split('|');
  const m = modal({ title: t('inst.title'), body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, t('inst.free')), h('ol', { class: 'inst-steps' }, steps.map((s) => h('li', {}, s)))), actions: [h('button', { class: 'btn primary', onclick: () => m.close() }, t('inst.ok'))] });
}
export const installButton = (cls = 'btn primary') => h('button', { class: cls + ' inst-btn', onclick: install }, icon('download', 'sm'), t('inst.button'));
/** Shown until DEENORA is installed */
export const installSlot = (draw) => (installed() ? null : h('div', { class: 'inst-slot' }, draw()));
