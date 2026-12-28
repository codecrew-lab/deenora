import { h, icon } from '../core/dom.js';
import { t } from '../core/i18n.js';
export const pausedNote = () => h('div', { class: 'notice' }, icon('heart'), h('div', {}, t('pause.short')));
export async function render() {
  return h('div', { class: 'page', style: { maxWidth: '620px' } }, h('section', { class: 'card rose e2' }, h('div', { class: 'empty' }, icon('heart'), h('h1', { class: 'display', style: { fontSize: '1.9rem' } }, t('pause.title')), h('p', {}, t('pause.text')), h('div', { class: 'hstack', style: { justifyContent: 'center', marginTop: '10px' } }, h('a', { class: 'btn primary', href: '#/dhikr' }, t('nav.dhikr')), h('a', { class: 'btn', href: '#/duas' }, t('nav.duas')), h('a', { class: 'btn ghost', href: '#/settings' }, t('nav.settings'))))));
}
