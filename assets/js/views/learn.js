import { h, icon } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { todayKey, diffDays } from '../core/time.js';
import { notice } from '../core/ui.js';
import { pageHead } from '../core/widgets.js';
import { ARTICLES, KNOWLEDGE_CATS, DAILY_KNOWLEDGE } from '../data/knowledge.js';

export const dailyKnowledge = () => DAILY_KNOWLEDGE[diffDays('2026-01-01', todayKey()) % DAILY_KNOWLEDGE.length];
export async function render({ params }) {
  const a = ARTICLES.find((x) => x.id === params[0]);
  if (a) { const i = ARTICLES.indexOf(a), next = ARTICLES[(i + 1) % ARTICLES.length]; return h('article', { class: 'page article', lang: 'en', dir: 'ltr' }, h('a', { href: '#/learn', class: 'btn ghost sm' }, icon('chevL', 'sm'), t('nav.learn')), h('p', { class: 'eyebrow', style: { marginTop: '20px' } }, `${t('kcat.' + a.cat)} · ${t('learn.min', { n: a.minutes })}`), h('h1', { class: 'display', style: { fontSize: 'clamp(2rem,5vw,3rem)', margin: '12px 0' } }, a.title), h('p', { class: 'muted', style: { fontSize: '1.1rem' } }, a.summary), a.sections.map((s) => [h('h2', {}, s.h), s.p.map((p) => h('p', {}, p)), s.ar?.map(([ar, tl, en]) => h('div', { class: 'card dua-card', style: { margin: '10px 0' } }, h('p', { class: 'ar', lang: 'ar' }, ar), h('p', { class: 'tl', lang: 'ar-Latn' }, tl), h('p', { class: 'en' }, en)))]), a.differences && h('section', { class: 'card', style: { margin: '24px 0' } }, h('h2', { style: { marginTop: 0 } }, t('learn.differ')), h('ul', { class: 'stack' }, a.differences.map((d) => h('li', { class: 'muted' }, d)))), h('div', { class: 'src-box', style: { margin: '24px 0' } }, h('b', {}, t('learn.sources')), a.sources.map((s) => h('span', {}, s))), notice(t('learn.disclaimer')), h('a', { class: 'btn wrap', href: '#/learn/' + next.id, style: { marginTop: '20px' } }, next.title, icon('arrowR', 'sm'))); }
  const d = dailyKnowledge();
  return h('div', { class: 'page' }, pageHead(t('nav.learn'), t('learn.sub')), h('section', { class: 'card', style: { marginBottom: '20px' } }, h('p', { class: 'eyebrow' }, t('learn.daily')), h('p', { class: 'display', lang: 'en', dir: 'ltr', style: { fontSize: '1.5rem', lineHeight: 1.35, margin: '12px 0 8px' } }, d.text), h('small', { class: 'faint' }, d.src)), KNOWLEDGE_CATS.map((c) => h('section', {}, h('h2', { class: 'eyebrow', style: { margin: '18px 0 10px' } }, t('kcat.' + c)), h('div', { class: 'grid g2' }, ARTICLES.filter((x) => x.cat === c).map((x) => h('a', { class: 'card interactive hub-card', href: '#/learn/' + x.id, lang: 'en', dir: 'ltr', style: { minHeight: 0 } }, h('h3', {}, x.title), h('p', {}, x.summary), h('small', { class: 'faint' }, t('learn.min', { n: x.minutes }))))))), h('div', { style: { marginTop: '24px' } }, notice(t('learn.disclaimer'))));
}
