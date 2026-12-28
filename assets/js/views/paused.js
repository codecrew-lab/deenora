// Shown in place of anything menstruation mode has disabled: what is disabled, and where to turn the mode off.
import { h, icon } from '../core/dom.js';
import { t } from '../core/i18n.js';
export const PAUSE_SETTING = '#/settings?open=set.personal';
export const pausedNote = () => h('div', { class: 'notice paused-note' }, icon('lock'), h('div', {}, t('pause.short'), ' ', h('a', { href: PAUSE_SETTING }, t('pause.go'))));
const inner = (title) => h('div', { class: 'empty' }, icon('lock'), title, h('p', {}, t('pause.text')), h('a', { class: 'btn primary', href: PAUSE_SETTING }, icon('settings', 'sm'), t('pause.go')), h('p', { class: 'faint' }, t('pause.safe')));
export const pausedCard = () => h('section', { class: 'card rose w12 paused-card' }, inner(h('h2', {}, t('pause.title'))));
export async function render() { return h('div', { class: 'page', style: { maxWidth: '620px' } }, h('section', { class: 'card rose e2 paused-card' }, inner(h('h1', {}, t('pause.title'))))); }
