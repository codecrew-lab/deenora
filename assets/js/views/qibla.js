// Qibla page. The dial only turns when a real compass is giving headings; otherwise it is north-up.
import { h, svg, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state } from '../core/store.js';
import { notice } from '../core/ui.js';
import { pageHead } from '../core/widgets.js';
import { qiblaBearing, distanceKm, startCompass } from '../services/qibla.js';
import { needCity, openCityDialog } from './onboarding.js';
import { placeLabel } from '../services/geo.js';

const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
export async function render() {
  const box = h('div', { class: 'page' });
  let stop = null, dead = false;
  function draw() {
    stop?.(); stop = null;
    clear(box).append(pageHead(t('nav.qibla'), t('qibla.sub')));
    if (!state.location) { box.append(h('div', { class: 'card' }, needCity(draw))); return; }
    const { lat, lng } = state.location, dist = distanceKm(lat, lng);
    if (dist < 5) { box.append(h('div', { class: 'card' }, notice(t('qibla.inMakkah')), h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: () => openCityDialog(draw) }, t('common.change')))); return; }
    const q = qiblaBearing(lat, lng);
    const dial = svg('svg', { class: 'dial', viewBox: '0 0 200 200', 'aria-hidden': 'true' });
    for (let a = 0; a < 360; a += 10) dial.append(svg('line', { x1: 100, x2: 100, y1: 6, y2: a % 90 ? (a % 30 ? 10 : 14) : 18, stroke: a % 90 ? 'var(--text-3)' : 'var(--gold-text)', 'stroke-width': a % 90 ? 0.8 : 1.6, transform: `rotate(${a} 100 100)` }));
    ['n', 'e', 's', 'w'].forEach((d, i) => { const x = svg('text', { x: 100, y: 32, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: d === 'n' ? 'var(--accent)' : 'var(--text-2)', transform: `rotate(${i * 90} 100 100)` }); x.textContent = t('dir.' + d); dial.append(x); });
    dial.append(svg('g', { transform: `rotate(${q} 100 100)` }, svg('path', { d: 'M100 40l9 22-9-5-9 5z', fill: 'var(--accent)' }), svg('line', { x1: 100, x2: 100, y1: 58, y2: 72, stroke: 'var(--accent)', 'stroke-width': 2 }), svg('rect', { x: 93, y: 22, width: 14, height: 14, rx: 2, fill: 'var(--surface)', stroke: 'var(--accent)' })));
    const status = h('p', { class: 'muted', role: 'status', style: { textAlign: 'center' } }, t('qibla.northUp'));
    const help = h('div');
    let shown = 0;
    const onHeading = (hd, acc) => {
      shown += ((-hd - shown + 540) % 360) - 180; // shortest turn, no spin at 359→0
      dial.style.transform = `rotate(${shown}deg)`;
      const off = ((q - hd + 540) % 360) - 180;
      status.textContent = Math.abs(off) < 4 ? t('qibla.facing') : t(off > 0 ? 'qibla.turnRight' : 'qibla.turnLeft', { d: Math.round(Math.abs(off)) });
      if (acc != null && (acc < 0 || acc > 25)) clear(help).append(notice(t('qibla.calibrate'), 'warn'));
    };
    const btn = h('button', { class: 'btn primary', onclick: async () => {
      btn.disabled = true;
      try { const s = await startCompass(onHeading); if (dead) return s(); stop = s; btn.remove(); clear(help).append(notice(t('qibla.calibrate'))); }
      catch (e) { btn.disabled = false; clear(help).append(notice(t('qibla.err.' + e.message), 'warn')); }
    } }, icon('qibla', 'sm'), t('qibla.useCompass'));
    box.append(h('section', { class: 'card e2', style: { maxWidth: '640px', margin: '0 auto' } }, h('div', { class: 'compass' }, dial, h('div', { class: 'center' }, h('div', {}, h('div', { class: 'display num', style: { fontSize: '2.4rem' } }, num(Math.round(q)) + '°'), h('small', { class: 'muted' }, t('dir.' + DIRS[Math.round(q / 45) % 8]))))),
      h('div', { class: 'stack', style: { justifyItems: 'center', marginTop: '16px' } }, status, btn, h('button', { class: 'btn ghost sm', onclick: () => openCityDialog(draw) }, icon('pin', 'sm'), placeLabel(state.location)), h('p', { class: 'faint', style: { textAlign: 'center', fontSize: '0.85rem' } }, t('qibla.fallback', { d: Math.round(q), km: Math.round(dist) })), help)));
  }
  draw();
  return { el: box, destroy: () => { dead = true; stop?.(); } };
}
