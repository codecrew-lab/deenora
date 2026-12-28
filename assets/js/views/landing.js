// Cinematic welcome. The preview cards show the visitor's real data (or an honest prompt), never samples.
import { h, icon, svg, wordmark } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { state, PRAYERS } from '../core/store.js';
import { getDua } from '../data/duas.js';
import { todayKey, fmtCountdown } from '../core/time.js';
import { getSchedule } from '../services/prayer.js';
import { openOnboarding } from './onboarding.js';
import { installButton, installSlot } from '../services/install.js';

function arch(x0, x1, top, bottom, spring) {
  const mid = (x0 + x1) / 2;
  const c1 = spring - (spring - top) * 0.55;
  return `M${x0} ${bottom}V${spring}C${x0} ${c1} ${mid - (mid - x0) * 0.42} ${top + (spring - top) * 0.22} ${mid} ${top}C${mid + (x1 - mid) * 0.42} ${top + (spring - top) * 0.22} ${x1} ${c1} ${x1} ${spring}V${bottom}`;
}

function heroArt() {
  const s = svg('svg', { class: 'arch-svg', viewBox: '0 0 500 640', 'aria-hidden': 'true' });
  s.innerHTML = `
    <defs>
      <linearGradient id="aGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF5F7" stop-opacity=".42"/><stop offset=".45" stop-color="#F4C8D7" stop-opacity=".16"/><stop offset="1" stop-color="#8E6A86" stop-opacity=".22"/></linearGradient>
      <linearGradient id="aGlass2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9A9C0" stop-opacity=".55"/><stop offset=".6" stop-color="#D9BDA9" stop-opacity=".12"/><stop offset="1" stop-color="#160F17" stop-opacity="0"/></linearGradient>
      <linearGradient id="aEdge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".5" stop-color="#F4C8D7" stop-opacity=".5"/><stop offset="1" stop-color="#D9BDA9" stop-opacity=".9"/></linearGradient>
      <radialGradient id="aOrb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF5F7"/><stop offset=".25" stop-color="#F9DDE6" stop-opacity=".85"/><stop offset=".6" stop-color="#E9A9C0" stop-opacity=".25"/><stop offset="1" stop-color="#E9A9C0" stop-opacity="0"/></radialGradient>
      <pattern id="aLattice" width="60" height="60" patternUnits="userSpaceOnUse"><g fill="none" stroke="#FFF5F7" stroke-opacity=".22" stroke-width=".8"><rect x="16" y="16" width="28" height="28"/><rect x="16" y="16" width="28" height="28" transform="rotate(45 30 30)"/><path d="M0 30h10M50 30h10M30 0v10M30 50v10"/></g></pattern>
      <linearGradient id="aFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".75" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="aMask"><path d="${arch(120, 380, 96, 590, 280)}Z" fill="url(#aFade)"/></mask>
      <linearGradient id="aFloor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF5F7" stop-opacity="0"/><stop offset=".5" stop-color="#FFF5F7" stop-opacity=".9"/><stop offset="1" stop-color="#FFF5F7" stop-opacity="0"/></linearGradient>
    </defs>
    <ellipse cx="250" cy="330" rx="230" ry="250" fill="url(#aOrb)" opacity=".55"/>
    <path class="fade" d="${arch(50, 450, 26, 590, 250)}Z" fill="url(#aGlass)"/>
    <path class="draw" d="${arch(50, 450, 26, 590, 250)}" fill="none" stroke="url(#aEdge)" stroke-width="1.6"/>
    <path class="fade" d="${arch(85, 415, 62, 590, 266)}Z" fill="url(#aGlass)" opacity=".7"/>
    <path class="draw d2" d="${arch(85, 415, 62, 590, 266)}" fill="none" stroke="url(#aEdge)" stroke-width="1.2" stroke-opacity=".7"/>
    <g mask="url(#aMask)"><rect x="100" y="80" width="300" height="520" fill="url(#aLattice)"/></g>
    <path class="fade" d="${arch(120, 380, 96, 590, 280)}Z" fill="url(#aGlass2)"/>
    <path class="draw d3" d="${arch(120, 380, 96, 590, 280)}" fill="none" stroke="url(#aEdge)" stroke-width="2"/>
    <circle class="fade" cx="250" cy="330" r="92" fill="url(#aOrb)"/>
    <circle class="fade" cx="250" cy="330" r="40" fill="#FFF5F7" opacity=".9"/>
    <path class="fade" d="M195 590V430c0-34 22-60 55-82 33 22 55 48 55 82v160" fill="#160F17" fill-opacity=".35" stroke="url(#aEdge)" stroke-width="1.4"/>
    <rect class="fade" x="40" y="588" width="420" height="2.4" fill="url(#aFloor)"/>
    <ellipse class="fade" cx="250" cy="604" rx="190" ry="16" fill="#F4C8D7" opacity=".14"/>`;
  return s;
}

export async function render({ go }) {
  const enter = () => { if (state.onboarded) go('home'); else openOnboarding(); };
  const today = state.prayers[todayKey()] || {};
  const doneCount = PRAYERS.filter((p) => today[p]?.s === 'done' || today[p]?.s === 'late').length;
  const heroDua = getDua('ainni-ala-dhikrik');

  const nextCard = h('div', { class: 'float-card fc1' }, h('p', { class: 'eyebrow' }, t('dash.next')), h('div', { class: 'fc-big' }, t('landing.pickCity')), h('p', { class: 'faint', style: { fontSize: '0.75rem' } }, t('landing.pickCityHint')));
  let timer = null;
  if (state.location && !state.prefs.pauseWorship) {
    getSchedule().then((s) => {
      if (!s.next) return;
      const count = h('p', { class: 'num', style: { fontSize: '1rem', color: 'var(--blush)' } });
      nextCard.replaceChildren(h('p', { class: 'eyebrow' }, t('dash.next')), h('div', { class: 'fc-big' }, t('prayer.' + s.next.key)), count, h('p', { class: 'faint', style: { fontSize: '0.75rem' } }, state.location.name));
      const tickFn = () => { count.textContent = fmtCountdown(s.next.at - Date.now()); };
      tickFn(); timer = setInterval(tickFn, 1000);
    }).catch(() => {});
  }

  const el = h('div', { class: 'landing' },
    h('header', { class: 'l-nav' }, wordmark(),
      h('div', { class: 'links' },
        h('a', { class: 'btn ghost sm hide-sm', href: '#everything', onclick: (e) => { e.preventDefault(); document.getElementById('everything')?.scrollIntoView({ behavior: 'smooth' }); } }, t('landing.discover')),
        installSlot(() => installButton('btn primary sm')),
        h('button', { class: 'btn sm', onclick: enter }, state.onboarded ? t('landing.open') : t('landing.enter')))),
    h('section', { class: 'hero' },
      h('div', { class: 'hero-copy' },
        h('p', { class: 'eyebrow rise' }, t('brand.tagline')),
        h('h1', { class: 'rise', style: { '--i': 1 } }, t('landing.h1a') + ' ', h('em', {}, t('landing.h1b'))),
        h('p', { class: 'lede rise', style: { '--i': 2 } }, t('landing.lede')),
        h('div', { class: 'ctas rise', style: { '--i': 3 } },
          h('button', { class: 'btn primary lg', onclick: enter }, t('landing.explore'), icon('arrowR', 'sm flip-rtl')),
          installSlot(() => installButton('btn lg'))),
        h('div', { class: 'assure rise', style: { '--i': 4 } },
          ['landing.a1', 'landing.a2', 'landing.a3'].map((k) => h('span', {}, icon('check'), t(k))))),
      h('div', { class: 'hero-art' }, heroArt(), !state.prefs.pauseWorship && nextCard,
        !state.prefs.pauseWorship && h('div', { class: 'float-card fc2' }, h('p', { class: 'eyebrow' }, t('landing.duaFrom')), h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, heroDua.ar), h('p', { class: 'fc-en' }, heroDua.en), h('p', { class: 'faint', style: { fontSize: '0.72rem' } }, heroDua.src)),
        !state.prefs.pauseWorship && h('div', { class: 'float-card fc3' }, h('p', { class: 'eyebrow' }, t('dash.todayPrayers')), h('div', { class: 'fc-big' }, `${doneCount} / 5`), h('div', { class: 'fc-dots' }, PRAYERS.map((p) => h('i', { class: today[p] ? 'on' : '' })))))),

    h('section', { class: 'l-section', id: 'everything' },
      h('p', { class: 'eyebrow' }, t('landing.s1eyebrow')),
      h('h2', { style: { marginTop: '14px' } }, t('landing.s1title')),
      h('p', { class: 'lead' }, t('landing.s1lead')),
      h('div', { class: 'pillars' }, [
        ['spiritual', ['salah', 'quran', 'duas', 'dhikr', 'qibla', 'ramadan', 'learn']],
        ['wellness', ['water', 'exercise', 'walking', 'sleep', 'mood']],
        ['growth', ['habits', 'tasks', 'reading', 'goals', 'routines']],
      ].filter(([k]) => !state.prefs.pauseWorship || k !== 'spiritual').map(([k, items], i) => h('article', { class: 'card e2 pillar' }, h('span', { class: 'num' }, `0${i + 1}`), h('h3', {}, t('nav.' + k)), h('p', {}, t(`landing.p_${k}`)), h('ul', {}, items.map((x) => h('li', {}, t('nav.' + x)))))))),

    h('section', { class: 'l-section', style: { paddingTop: 0 } },
      h('p', { class: 'eyebrow' }, t('landing.s2eyebrow')),
      h('h2', { style: { marginTop: '14px' } }, t('landing.s2title')),
      h('div', { class: 'features' }, [
        ['salah', 'landing.f1t', 'landing.f1'], ['duas', 'landing.f2t', 'landing.f2'], ['quran', 'landing.f3t', 'landing.f3'], ['qibla', 'landing.f4t', 'landing.f4'],
        ['moon', 'landing.f5t', 'landing.f5'], ['leaf', 'landing.f6t', 'landing.f6'], ['target', 'landing.f7t', 'landing.f7'], ['chart', 'landing.f8t', 'landing.f8'],
      ].filter(([ic]) => !state.prefs.pauseWorship || ['leaf', 'target', 'chart'].includes(ic)).map(([ic, a, b]) => h('article', { class: 'card feature' }, icon(ic), h('h3', {}, t(a)), h('p', {}, t(b)))))),

    h('section', { class: 'l-section', style: { paddingTop: 0 } },
      h('p', { class: 'eyebrow' }, t('landing.s3eyebrow')),
      h('h2', { style: { marginTop: '14px' } }, t('landing.s3title')),
      h('div', { class: 'principles' }, [1, 2, 3, 4].map((i) => h('div', {}, h('h3', {}, t(`landing.v${i}t`)), h('p', {}, t(`landing.v${i}`)))))),

    h('section', { class: 'l-section', style: { paddingTop: 0 } },
      h('div', { class: 'card e3 l-cta' }, h('h2', {}, t('landing.ctaTitle')), h('p', { class: 'lead', style: { marginTop: 0 } }, t('brand.philosophy')), h('button', { class: 'btn primary lg', onclick: enter }, t('landing.explore'), icon('arrowR', 'sm flip-rtl')))),
    h('footer', { class: 'l-foot' }, wordmark(), h('p', {}, t('landing.foot'))));

  return { el, destroy: () => clearInterval(timer) };
}
