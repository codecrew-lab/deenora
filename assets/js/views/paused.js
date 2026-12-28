// Shown in place of anything menstruation mode has disabled: what is disabled, and where to turn the mode off.
import { h, icon } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { paused, itemPaused } from '../core/pause.js';
export const PAUSE_SETTING = '#/settings?open=set.personal';
export const pausedNote = (key = 'pause.short') => h('div', { class: 'notice paused-note' }, icon('lock'), h('div', {}, t(key), ' ', h('a', { href: PAUSE_SETTING }, t('pause.go'))));
const inner = (title) => h('div', { class: 'empty' }, icon('lock'), title, h('p', {}, t('pause.text')), h('a', { class: 'btn primary', href: PAUSE_SETTING }, icon('settings', 'sm'), t('pause.go')), h('p', { class: 'faint' }, t('pause.safe')));
export const pausedCard = () => h('section', { class: 'card rose w12 paused-card' }, inner(h('h2', {}, t('pause.title'))));
export async function render() { return h('div', { class: 'page', style: { maxWidth: '620px' } }, h('section', { class: 'card rose e2 paused-card' }, inner(h('h1', {}, t('pause.title'))))); }
/** For lists of the user's own things: says so when some of them are hidden */
export const hiddenNote = (xs) => paused() && xs.some(itemPaused) && pausedNote('pause.someHidden');
