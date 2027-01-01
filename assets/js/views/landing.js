// A quiet welcome: what DEENORA is, and one way in.
import { h, brandMark, wordmark } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { state } from '../core/store.js';
import { openOnboarding } from './onboarding.js';
import { installButton, installSlot } from '../services/install.js';
export async function render({ go }) {
  const on = state.prefs.pauseWorship;
  return h('div', { class: 'welcome' }, h('header', {}, wordmark()),
    h('div', { class: 'mid' }, brandMark(), h('h1', {}, t('brand.tagline')), !on && h('p', { class: 'lede' }, t('landing.lede')), h('div', { class: 'hstack', style: { justifyContent: 'center' } }, h('button', { class: 'btn primary lg', onclick: () => (state.onboarded ? go('home') : openOnboarding()) }, t(state.onboarded ? 'landing.open' : 'landing.enter')), installSlot(() => installButton('btn lg'))),
      !on && h('div', { class: 'four' }, ['salah', 'dhikr', 'quran', 'hifz'].map((k) => h('div', {}, h('b', {}, t('nav.' + k)), h('span', {}, t('landing.' + k)))))),
    h('footer', {}, ['landing.a1', 'landing.a2', 'landing.a3'].map((k) => h('span', {}, t(k)))));
}
