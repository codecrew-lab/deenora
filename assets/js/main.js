// DEENORA boot + router + navigation chrome.
import { h, icon, clear, wordmark, $ } from './core/dom.js';
import { state, update, subscribe } from './core/store.js';
import { setLang, t } from './core/i18n.js';
import { installRipple, toast } from './core/ui.js';
import { PRIMARY, GROUPS as ALL_GROUPS, sectionOf } from './core/nav.js';
import { paused, routePaused } from './core/pause.js';
import { askReading, pending } from './services/readsession.js';
import { pushReady } from './services/push.js';
import { installed, postponed, later, onInstall, installButton, installSlot } from './services/install.js';

// Paused modules leave the navigation; opening one directly shows a short message.
const GROUPS = ALL_GROUPS;
const lock = (id) => routePaused(id) && h('span', { class: 'lock', title: t('pause.locked') }, icon('lock', 'sm'), h('span', { class: 'sr-only' }, t('pause.locked')));

const VIEWS = {
  welcome: () => import('./views/landing.js'),
  home: () => import('./views/dashboard.js'),
  myday: () => import('./views/myday.js'),
  spiritual: () => import('./views/hub.js'),
  wellness: () => import('./views/hub.js'),
  growth: () => import('./views/hub.js'),
  salah: () => import('./views/salah.js'),
  times: () => import('./views/times.js'),
  quran: () => import('./views/quran.js'),
  duas: () => import('./views/duas.js'),
  dua: () => import('./views/duas.js'),
  dhikr: () => import('./views/dhikr.js'),
  qibla: () => import('./views/qibla.js'),
  ramadan: () => import('./views/ramadan.js'),
  learn: () => import('./views/learn.js'),
  deeds: () => import('./views/deeds.js'),
  water: () => import('./views/water.js'),
  exercise: () => import('./views/exercise.js'),
  walking: () => import('./views/walking.js'),
  sleep: () => import('./views/sleep.js'),
  mood: () => import('./views/mood.js'),
  habits: () => import('./views/habits.js'),
  tasks: () => import('./views/tasks.js'),
  reading: () => import('./views/reading.js'),
  goals: () => import('./views/goals.js'),
  routines: () => import('./views/routines.js'),
  insights: () => import('./views/insights.js'),
  settings: () => import('./views/settings.js'),
  reminders: () => import('./views/reminders.js'),
  search: () => import('./views/search.js'),
  paused: () => import('./views/paused.js'),
};

let current = { route: null, destroy: null };
let renderSeq = 0;

export function go(path) { location.hash = '#/' + path.replace(/^#?\/?/, ''); }

function parseHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { route: parts[0] || '', params: parts.slice(1), query: new URLSearchParams(query) };
}

async function render() {
  const seq = ++renderSeq;
  let { route, params, query } = parseHash();
  if (!route) { route = state.onboarded ? 'home' : 'welcome'; history.replaceState(null, '', '#/' + route); }
  if (!VIEWS[route] || route === 'paused') route = 'home';
  // Leaving the Quran: ask how much was read while the page is still open, then continue
  if (current.route === 'quran' && route !== 'quran' && !paused() && pending()) { await askReading(); return render(); }

  current.destroy?.();
  current = { route, destroy: null };

  const landing = $('#landing'), shell = $('#shell'), bottom = $('#bottom-nav');
  const isLanding = route === 'welcome';
  landing.hidden = !isLanding; shell.hidden = isLanding; bottom.hidden = isLanding;

  let mod;
  try { mod = await VIEWS[routePaused(route) ? 'paused' : route](); }
  catch (e) { console.error(e); toast(t('common.loadFailed')); return; }
  if (seq !== renderSeq) return;

  const host = isLanding ? landing : $('#main');
  if (!isLanding) { renderChrome(route); }
  let out;
  try { out = await mod.render({ route, params, query, go }); }
  catch (e) {
    console.error(e);
    out = h('div', { class: 'page' }, h('div', { class: 'card' }, h('div', { class: 'empty' }, icon('alert'), h('h3', {}, t('common.errorTitle')), h('p', {}, t('common.errorText')),
      h('button', { class: 'btn', onclick: () => render() }, t('common.retry')))));
  }
  if (seq !== renderSeq) { out?.destroy?.(); return; }
  const el = out instanceof Node ? out : out?.el;
  current.destroy = out?.destroy || null;
  // The reading room: while the Quran is open nothing else is on the screen
  const was = document.body.classList.contains('reading'), reading = el.matches('.reader, .book-page');
  document.body.classList.toggle('reading', reading);
  if (was && !reading) import('./services/notify.js').then((m) => m.releaseHeld());
  clear(host);
  if (!isLanding) {
    const section = sectionOf(route);
    if (GROUPS[section] && section !== route && !routePaused(section)) host.append(subNav(section, route));
  }
  el.classList.add('view-enter');
  host.append(el);
  // Bring the current tab into view
  const bar = host.querySelector('.subnav'), tab = bar?.querySelector('.on');
  if (tab) { const a = bar.getBoundingClientRect(), b = tab.getBoundingClientRect(); bar.scrollLeft += b.left - a.left - (a.width - b.width) / 2; }
  if (!isLanding) { window.scrollTo({ top: 0 }); }
  document.title = route === 'welcome' ? 'DEENORA — ' + t('brand.tagline') : `${t('nav.' + route)} · DEENORA`;
  if (!isLanding && document.activeElement === document.body) $('#main').focus({ preventScroll: true });
}

function subNav(section, route) {
  return h('nav', { class: 'subnav', 'aria-label': t('nav.' + section) },
    h('a', { href: '#/' + section, class: 'chip' }, icon('chevL', 'sm flip-rtl'), t('nav.' + section)),
    GROUPS[section].map((i) => h('a', { href: '#/' + i.id, class: 'chip' + (i.id === route || (route === 'dua' && i.id === 'duas') ? ' on' : ''), 'aria-current': i.id === route ? 'page' : null }, t('nav.' + i.id), lock(i.id))));
}

function navLink(id, ic, activeRoute) {
  const on = id === activeRoute || sectionOf(activeRoute) === id;
  return h('a', { class: 'nav-link', href: '#/' + id, 'aria-current': on ? 'page' : null }, icon(ic), h('span', {}, t('nav.' + id)), lock(id));
}

function renderChrome(route) {
  const section = sectionOf(route);
  const side = $('#sidebar');
  clear(side).append(
    h('a', { href: '#/home', class: 'brand', 'aria-label': 'DEENORA' }, wordmark()),
    h('button', { class: 'btn search-trigger', onclick: () => go('search') }, icon('search', 'sm'), h('span', { class: 'grow' }, t('search.placeholderShort')), h('kbd', {}, '/')),
    h('div', { class: 'nav-group' }, PRIMARY.map((p) => {
      const on = p.route === route || section === p.route;
      return h('a', { class: 'nav-link', href: '#/' + p.route, 'aria-current': on && !(GROUPS[p.route] && route !== p.route) ? 'page' : null, 'data-open': on ? 'true' : null }, icon(p.icon), h('span', {}, t('nav.' + p.id)), lock(p.id));
    })),
    ...Object.keys(GROUPS).filter((g) => g === section && !routePaused(g)).map((g) => h('div', { class: 'nav-group' }, h('p', { class: 'eyebrow' }, t('nav.' + g)), GROUPS[g].map((i) => navLink(i.id, i.icon, route)))),
    h('div', { class: 'sidebar-foot' },
      installSlot(() => h('div', { class: 'inst-side' }, h('b', {}, t('inst.title')), h('p', {}, t('inst.short')), installButton('btn primary'))),
      navLink('reminders', 'bell', route),
      navLink('settings', 'settings', route),
      h('p', { class: 'free-note' }, t('brand.freeNote'))),
  );

  const top = $('#topbar');
  clear(top).append(
    h('a', { href: '#/home', 'aria-label': 'DEENORA' }, wordmark()),
    h('div', { class: 'hstack', style: { gap: '4px' } },
      h('button', { class: 'btn icon ghost', 'aria-label': t('nav.search'), onclick: () => go('search') }, icon('search')),
      h('a', { class: 'btn icon ghost', href: '#/reminders', 'aria-label': t('nav.reminders') }, icon('bell')),
      h('a', { class: 'btn icon ghost', href: '#/settings', 'aria-label': t('nav.settings') }, icon('settings'))));

  drawStrip(route);

  const bottom = $('#bottom-nav');
  clear(bottom).append(...PRIMARY.map((p) => h('a', { href: '#/' + p.route, 'aria-current': (p.route === route || section === p.route) ? 'page' : null }, icon(p.icon), h('span', {}, t('nav.' + p.id)))));
}

/** One slim line above the page: install first, then reminders. Each can be put away for a week. */
let stripRoute = 'home';
function drawStrip(route) {
  if (typeof route === 'string') stripRoute = route;
  const line = (ic, title, text, btn, away, cls) => h('div', { class: 'strip ' + cls }, icon(ic), h('div', { class: 'grow' }, h('b', {}, title), h('small', {}, text)), btn, h('button', { class: 'btn icon ghost sm', 'aria-label': t('inst.later'), onclick: away }, icon('x', 'sm')));
  const askBell = stripRoute === 'home' && 'Notification' in window && Notification.permission === 'default' && Date.now() - (+localStorage.getItem('deenora:bellLater') || 0) > 7 * 864e5;
  const showInstall = !['settings', 'quran'].includes(stripRoute) && !installed() && !postponed();
  $('#strip').replaceChildren(...[
    showInstall && line('download', t('inst.title'), t('inst.short'), installButton('btn primary sm'), later, 'phone'),
    askBell && line('bell', t('rem.stripTitle'), t(pushReady() ? 'rem.stripText' : 'rem.stripOpen'), h('a', { class: 'btn primary sm', href: '#/reminders' }, t('rem.stripBtn')), () => { localStorage.setItem('deenora:bellLater', Date.now()); drawStrip(); }, showInstall ? 'desk' : ''),
  ].filter(Boolean));
}

function applyTheme() {
  document.documentElement.dataset.theme = state.prefs.theme === 'pearl' ? 'pearl' : '';
  document.documentElement.style.setProperty('--arabic-scale', state.prefs.arabicScale || 1);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = state.prefs.theme === 'pearl' ? '#FBF1F3' : '#160F17';
}

export async function refreshAll() { applyTheme(); render(); }

async function boot() {
  // Email links (confirm / reset) arrive in the hash, so they are read before routing
  if (/access_token=|error_code=/.test(location.hash)) {
    const { consumeAuthLink } = await import('./services/sync.js');
    const r = await consumeAuthLink();
    if (r) setTimeout(() => toast(t('acc.link.' + r), { ms: 9000 }), 700);
  }
  await setLang('en');
  applyTheme();
  installRipple();
  window.addEventListener('hashchange', render);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.querySelector('.overlay')) { e.preventDefault(); go('search'); }
  });
  window.addEventListener('online', () => document.body.classList.contains('reading') || toast(t('common.backOnline')));
  window.addEventListener('offline', () => document.body.classList.contains('reading') || toast(t('common.offline')));
  onInstall(drawStrip);
  await render();
  // A visit that ended by closing the app is asked about now
  if (current.route !== 'quran' && current.route !== 'welcome' && !paused() && pending()) askReading();
  // Non-critical services after first paint
  setTimeout(async () => {
    (await import('./services/notify.js')).startReminderEngine();
    (await import('./services/push.js')).startPush();
    (await import('./services/sync.js')).initSync();
    (await import('./services/hijrilive.js')).startHijriLive();
  }, 600);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

subscribe(() => { /* views subscribe for themselves; chrome only changes on navigation */ });
window.DEENORA = { go, refreshAll, state, update };
boot();
