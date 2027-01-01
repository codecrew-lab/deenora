// Hifz: memorising and revising. Every number here comes from what the user marked or recorded.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, weekday, addDays } from '../core/time.js';
import { modal, toast, emptyState, confirmDialog, promptDialog } from '../core/ui.js';
import { pageHead, cardTitle, live, segmented, formModal, stat, barChart, lastDays, dowName, removeWithUndo } from '../core/widgets.js';
import { uid } from '../core/dom.js';
import * as Q from '../services/quran.js';
import * as H from '../services/hifz.js';
import { play, P, stop } from '../services/player.js';
import { verseEl, release } from './mushaf.js';
import { placeHref } from './quranindex.js';
import { go } from '../core/nav.js';

const back = () => h('a', { class: 'btn icon ghost', href: '#/hifz', 'aria-label': t('hifz.back') }, icon('chevL'));
const spanOf = (x) => { const [a, b] = (x || '').split('-').map(Number); return a >= 1 && a <= Q.AYAHS ? [a, Math.min(Q.AYAHS, Math.max(a, b || a))] : null; };
const size = (sp) => { const l = H.lengthOf(sp); return `${t('quran.ayahs', { n: l.ayahs })} · ${t('hifz.pagesN', { n: l.pages })}`; };
const title = (sp) => { const a = Q.ref(sp[0]), s = Q.surahSpan(a.s); if (s[0] === sp[0] && s[1] === sp[1]) return Q.surah(a.s).en; const pa = Q.pageAt(sp[0]), pb = Q.pageAt(sp[1]), ja = Q.juzSpan(Q.juzAt(sp[0])); if (ja[0] === sp[0] && ja[1] === sp[1]) return t('quran.juzN', { n: Q.juzAt(sp[0]) }); if (Q.pageSpan(pa)[0] === sp[0] && Q.pageSpan(pb)[1] === sp[1]) return pa === pb ? t('mushaf.page', { n: pa }) : t('hifz.pages', { a: pa, b: pb }); return Q.label(...sp); };
const seal = (c) => { const all = c.reduce((a, b) => a + b, 0); return h('div', { class: 'seal', role: 'img', 'aria-label': [3, 2, 1].map((l) => `${t('hifz.l.' + l)} ${num(c[l])}`).join(', ') }, [3, 2, 1].map((l) => h('i', { class: 'l' + l, style: { width: (c[l] / all) * 100 + '%' } }))); };
const levels = (fn) => h('div', { class: 'levels' }, [3, 2, 1].map((l) => h('button', { class: 'btn', onclick: () => fn(l) }, h('i', { class: 'dot l' + l }), t('hifz.l.' + l))));
/** Asks how a portion went. Resolves the level, or null */
const askLevel = (name) => new Promise((ok) => { let v = null; const m = modal({ title: t('hifz.how'), body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, name), levels((l) => { v = l; m.close(); })), onClose: () => ok(v) }); });

/** Choose a range by surah and ayah, page or juz */
function rangePicker(sp) {
  let now = sp || Q.pageSpan(1), kind = 'surah'; const box = h('div'), line = h('p', { class: 'muted small', role: 'status' });
  const show = () => { line.textContent = `${title(now)} · ${size(now)}`; };
  const number = (label, v, max, fn) => h('label', { class: 'field' }, h('span', {}, label), h('input', { class: 'input num', type: 'number', min: 1, max, value: v, inputmode: 'numeric', oninput: (e) => { const x = Math.round(+e.target.value); if (x >= 1 && x <= max) fn(x); } }));
  function draw() {
    const a = Q.ref(now[0]), b = Q.ref(now[1]); clear(box);
    if (kind === 'surah') { const s = Q.surah(a.s); let f = a.a, e = b.s === a.s ? b.a : s.count; const set = () => { now = [Q.gid(s.n, Math.min(f, e)), Q.gid(s.n, Math.max(f, e))]; show(); }; set(); box.append(h('label', { class: 'field', style: { marginBottom: '12px' } }, h('span', {}, t('quran.tab.surahs')), h('select', { class: 'select', onchange: (x) => { now = Q.surahSpan(+x.target.value); draw(); } }, Array.from({ length: 114 }, (_, i) => h('option', { value: i + 1, selected: i + 1 === s.n }, `${i + 1}. ${Q.surah(i + 1).en}`)))), h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1fr' } }, number(t('player.from'), f, s.count, (x) => { f = x; set(); }), number(t('player.to'), e, s.count, (x) => { e = x; set(); }))); }
    else { const at = kind === 'page' ? Q.pageAt : Q.juzAt, of = kind === 'page' ? Q.pageSpan : Q.juzSpan, max = kind === 'page' ? 604 : 30; let f = at(now[0]), e = at(now[1]); const set = () => { now = [of(Math.min(f, e))[0], of(Math.max(f, e))[1]]; show(); }; set(); box.append(h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1fr' } }, number(t('player.from'), f, max, (x) => { f = x; set(); }), number(t('player.to'), e, max, (x) => { e = x; set(); }))); }
  }
  draw();
  return { el: h('div', { class: 'stack' }, segmented(['surah', 'page', 'juz'].map((k) => ({ value: k, label: t('hifz.u.' + k) })), kind, (k) => { kind = k; draw(); }, t('hifz.range')), box, line), get: () => now };
}
function memorise() { const p = rangePicker(), m = modal({ title: t('hifz.memorise'), body: p.el, actions: [h('button', { class: 'btn primary', onclick: () => { m.close(); go(`hifz/work/${p.get().join('-')}`); } }, t('hifz.open'))] }); }

function planForm(sp, after) {
  const full = [1, Q.AYAHS], h_ = state.hifz; let scope = sp ? 'custom' : h_.path === 'hafiz' ? 'full' : 'custom', unit = 'page', amount = 1, days = [0, 1, 2, 3, 4, 5, 6];
  const pick = rangePicker(sp), name = h('input', { class: 'input', maxlength: 60, placeholder: t('hifz.planNamePh') }), range = h('div'), fin = h('p', { class: 'muted small', role: 'status' }), err = h('p', { role: 'alert', class: 'small', style: { color: 'var(--danger)' } });
  const tell = () => { const s = scope === 'full' ? full : pick.get(), p = { from: s[0], to: s[1], unit, amount }; let g = s[0], n = 0; while (g <= s[1] && n < 7000) { g = H.portion(p, g)[1] + 1; n++; } fin.textContent = days.length ? t('hifz.takes', { n, w: Math.max(1, Math.ceil(n / days.length)) }) : ''; };
  const draw = () => { range.replaceChildren(...(scope === 'custom' ? [pick.el] : [])); tell(); }; pick.el.addEventListener('input', () => setTimeout(tell)); pick.el.addEventListener('click', () => setTimeout(tell));
  const AM = [['page', 1], ['page', 2], ['page', 5], ['page', 10], ['juz', 1], ['surah', 1], ['ayah', 5]], dayBox = h('div', { class: 'chips' }, [0, 1, 2, 3, 4, 5, 6].map((d) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'true', onclick: (e) => { days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort(); e.target.setAttribute('aria-pressed', String(days.includes(d))); tell(); } }, dowName(d))));
  const m = modal({ title: t('hifz.addPlan'), body: h('div', { class: 'stack' }, h('div', { class: 'field' }, h('span', {}, t('hifz.what')), segmented([{ value: 'full', label: t('hifz.whole') }, { value: 'custom', label: t('hifz.aRange') }], scope, (v) => { scope = v; draw(); }, t('hifz.what'))), range,
    h('div', { class: 'field' }, h('span', {}, t('hifz.each')), h('div', { class: 'chips' }, AM.map(([u, n], i) => h('button', { type: 'button', class: 'chip am', 'aria-pressed': String(!i), onclick: (e) => { unit = u; amount = n; m.el.querySelectorAll('.am').forEach((x) => x.setAttribute('aria-pressed', String(x === e.target))); tell(); } }, t(`hifz.am.${u}`, { n }))))), h('div', { class: 'field' }, h('span', {}, t('hifz.days')), dayBox), fin, h('label', { class: 'field' }, h('span', {}, t('hifz.planName')), name), err),
  actions: [h('button', { class: 'btn primary', onclick: () => { if (!days.length) { err.textContent = t('hifz.pickDay'); return; } const s = scope === 'full' ? full : pick.get(); H.addPlan({ name: name.value.trim(), from: s[0], to: s[1], unit, amount, days }); m.close(); toast(t('hifz.planAdded')); after?.(); } }, t('common.save'))] });
  draw();
}

function welcome(done) {
  const start = (path) => { update((s) => { s.hifz.ready = true; if (path) s.hifz.path = path; }); done(); if (path === 'hafiz') hafizStart(done); };
  return h('div', { class: 'page narrow' }, pageHead(t('hifz.welcome'), t('hifz.welcomeText')), h('div', { class: 'grid g2' }, ['student', 'hafiz'].map((k) => h('button', { class: 'path', onclick: () => start(k) }, h('b', {}, t('hifz.path.' + k)), h('span', {}, t('hifz.pathText.' + k))))), h('div', { class: 'hstack', style: { marginTop: '18px' } }, h('button', { class: 'btn ghost', onclick: () => start(null) }, t('hifz.skip')), h('span', { class: 'faint small' }, t('hifz.private'))));
}
function hafizStart(done) { const m = modal({ title: t('hifz.hafizTitle'), body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, t('hifz.hafizText')), levels((l) => { H.setMarks(1, Q.AYAHS, (x) => x || l); m.close(); done(); planForm(null, done); })), actions: [h('button', { class: 'btn ghost', onclick: () => m.close() }, t('ask.skip'))] }); }

export async function render({ params }) {
  await Q.meta();
  if (params[0] === 'work' && spanOf(params[1])) return workspace(spanOf(params[1]), params[2]);
  if (params[0] === 'test') return test();
  const box = h('div'); let range = 7;
  const draw = () => {
    if (!state.hifz.ready) { clear(box).append(welcome(draw)); return; }
    const c = H.tally(), known = c[1] + c[2] + c[3], hz = state.hifz;
    const today = live(() => { const xs = H.today(); return [cardTitle(t('hifz.today')), xs.length ? xs.map(({ plan, done, span }) => h('div', { class: 'todo' + (done ? ' fin' : '') }, h('div', { class: 'grow' }, h('b', {}, title(span)), h('small', {}, [plan.name, size(span)].filter(Boolean).join(' · '))), done ? h('span', { class: 'badge' }, icon('check', 'sm'), t('hifz.done')) : [h('button', { class: 'btn sm', onclick: () => go(`hifz/work/${span.join('-')}/${plan.id}`) }, t('hifz.open')), h('button', { class: 'btn sm primary', onclick: async () => { const l = await askLevel(title(span)); if (l) { H.complete(plan.id, l); draw(); } } }, t('hifz.markDone'))]))
      : h('p', { class: 'muted' }, t(hz.plans.length ? 'hifz.restToday' : 'hifz.noPlan')), !hz.plans.length && h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: () => planForm(null, draw) }, icon('plus', 'sm'), t('hifz.addPlan'))]; }, 'section', { class: 'card' });
    const juz = h('div', { class: 'juzgrid' }, Array.from({ length: 30 }, (_, i) => h('button', { 'aria-label': t('quran.juzN', { n: i + 1 }), onclick: () => juzSheet(i + 1, draw) }, h('span', { class: 'num' }, num(i + 1)), seal(H.tally(...Q.juzSpan(i + 1))))));
    const weak = H.stretches((m) => m === 1, 30), chart = live(() => { const ds = lastDays(range), of = (k) => H.sessionsOn(k).filter((x) => x.kind !== 'test').reduce((a, x) => a + x.to - x.from + 1, 0); const v = ds.map(of); return [barChart(ds.map((k, i) => ({ label: range === 7 ? dowName(weekday(k)) : num(+k.slice(8)), value: v[i] || null })), { label: t('hifz.ayahsWorked') }), h('p', { class: 'muted small', style: { marginTop: '8px' } }, t('hifz.inRange', { n: v.reduce((a, b) => a + b, 0), s: ds.reduce((a, k) => a + H.sessionsOn(k).length, 0) }))]; });
    clear(box).append(h('div', { class: 'page' }, pageHead(t('nav.hifz'), t('hifz.sub.' + hz.path), h('button', { class: 'btn primary', onclick: memorise }, t('hifz.memorise')), h('button', { class: 'btn', disabled: !known, title: known ? null : t('hifz.testNeeds'), onclick: () => go('hifz/test') }, t('hifz.test'))),
      h('div', { class: 'grid g2' }, today,
        h('section', { class: 'card' }, cardTitle(t('hifz.progress')), h('p', { style: { marginBottom: '12px' } }, known ? t('hifz.knownLine', { n: known, p: num(known / Q.AYAHS, { style: 'percent', maximumFractionDigits: 1 }) }) : t('hifz.knownNone')), seal(c), h('div', { class: 'legend' }, [3, 2, 1].map((l) => h('span', {}, h('i', { class: 'dot l' + l }), `${t('hifz.l.' + l)}: ${num(c[l])}`)))),
        h('section', { class: 'card' }, cardTitle(t('hifz.byJuz')), h('p', { class: 'muted small', style: { marginBottom: '12px' } }, t('hifz.byJuzText')), juz),
        h('section', { class: 'card' }, cardTitle(t('hifz.plans'), h('button', { class: 'btn sm', onclick: () => planForm(null, draw) }, icon('plus', 'sm'), t('hifz.newPlan'))), hz.plans.length ? hz.plans.map((p) => h('div', { class: 'entry' }, h('div', { class: 'grow' }, h('div', { class: 't' }, p.name || title([p.from, p.to])), h('div', { class: 's' }, [t('hifz.am.' + p.unit, { n: p.amount }), p.days.length === 7 ? t('hifz.daily') : p.days.map((d) => dowName(d)).join(', '), t('hifz.nextAt', { s: title(H.portion(p)) }), p.rounds ? t('hifz.rounds', { n: p.rounds }) : ''].filter(Boolean).join(' · '))), h('div', { class: 'acts' }, h('button', { class: 'btn icon ghost sm', 'aria-label': `${t(p.on ? 'hifz.pause' : 'hifz.resume')}: ${p.name || title([p.from, p.to])}`, onclick: () => { update((s) => { const x = s.hifz.plans.find((y) => y.id === p.id); x.on = !x.on; }); draw(); } }, icon(p.on ? 'pause' : 'play', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${p.name || title([p.from, p.to])}`, onclick: () => removeWithUndo((s) => s.hifz.plans, p.id, draw) }, icon('trash', 'sm'))))) : h('p', { class: 'muted' }, t('hifz.plansNone')), ((u) => u.length ? h('details', { style: { marginTop: '12px' } }, h('summary', { class: 'eyebrow' }, t('hifz.week')), u.map((x) => h('div', { class: 'tl-item' }, h('time', {}, x.day === addDays(todayKey(), 1) ? t('hifz.tomorrow') : fmtDate(x.day, { weekday: 'short', day: 'numeric' })), h('span', { class: 'grow' }, title(x.span))))) : null)(H.upcoming(7))),
        h('section', { class: 'card' }, cardTitle(t('hifz.care')), weak.length || hz.mistakes.length ? [weak.slice(0, 6).map((s) => h('a', { class: 'linkrow', href: `#/hifz/work/${s.join('-')}` }, h('i', { class: 'dot l1' }), h('span', { class: 'grow' }, h('b', {}, Q.label(...s)), h('small', {}, t('hifz.l.1'))), icon('chevR', 'sm'))), hz.mistakes.slice(0, 8).map((m) => h('div', { class: 'entry' }, h('a', { class: 'grow', style: { color: 'inherit' }, href: placeHref(m.g) }, h('div', { class: 't' }, Q.label(m.g)), h('div', { class: 's' }, m.text)), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('hifz.fixed')}: ${Q.label(m.g)}`, onclick: () => removeWithUndo((s) => s.hifz.mistakes, m.id, draw) }, icon('check', 'sm'))))] : h('p', { class: 'muted' }, t('hifz.careNone'))),
        h('section', { class: 'card' }, cardTitle(t('hifz.activity'), segmented([{ value: 7, label: t('range.7') }, { value: 30, label: t('range.30') }], range, (v) => { range = v; chart.refresh(); }, t('hifz.activity'))), chart, hz.sessions.length ? h('details', { style: { marginTop: '12px' } }, h('summary', { class: 'eyebrow' }, t('hifz.history')), hz.sessions.slice(0, 20).map((x) => h('div', { class: 'entry' }, h('div', { class: 'grow' }, h('div', { class: 't' }, title([x.from, x.to])), h('div', { class: 's' }, [fmtDate(x.day, { day: 'numeric', month: 'short' }), t('hifz.k.' + x.kind), x.level && t('hifz.l.' + x.level)].filter(Boolean).join(' · '))), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${title([x.from, x.to])}`, onclick: () => removeWithUndo((s) => s.hifz.sessions, x.id, draw) }, icon('trash', 'sm'))))) : null)),
      h('div', { class: 'hstack', style: { marginTop: '18px' } }, h('span', { class: 'faint small' }, t('hifz.private')), h('button', { class: 'btn ghost sm', onclick: () => { update((s) => { s.hifz.ready = false; }); draw(); } }, t('hifz.changePath')))));
  };
  draw(); if (params[0] === 'plan') { update((s) => { s.hifz.ready = true; }); draw(); history.replaceState(null, '', '#/hifz'); planForm(spanOf(params[1]), draw); }
  return box;
}
function juzSheet(j, after) {
  const sp = Q.juzSpan(j), a = Q.ref(sp[0]).s, b = Q.ref(sp[1]).s;
  const m = modal({ title: t('quran.juzN', { n: j }), body: h('div', { class: 'stack' }, h('p', { class: 'muted small' }, t('hifz.setWhole')), levels((l) => { H.setMarks(...sp, l); m.close(); after(); }), h('div', { class: 'rows' }, Array.from({ length: b - a + 1 }, (_, i) => { const s = Q.surahSpan(a + i), r = [Math.max(s[0], sp[0]), Math.min(s[1], sp[1])]; return h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, Q.label(...r)), h('div', { style: { marginTop: '6px' } }, seal(H.tally(...r)))), h('a', { class: 'btn sm', href: `#/hifz/work/${r.join('-')}`, onclick: () => m.close() }, t('hifz.open'))); }))), actions: [h('button', { class: 'btn ghost danger', onclick: async () => { m.close(); if (await confirmDialog({ title: t('hifz.clear'), message: t('hifz.clearText', { s: t('quran.juzN', { n: j }) }), confirm: t('hifz.clear'), danger: true })) { H.setMarks(...sp, 0); after(); } } }, t('hifz.clear'))] });
}

/** Verses on screen with a way to hide them, listen, and say how it went */
async function workspace(span, planId) {
  const [ar] = await Promise.all([Q.arabic(), Q.meta()]), t0 = Date.now(), long = span[1] - span[0] > 120; let hide = 'none', part = long ? [span[0], Q.pageSpan(Q.pageAt(span[0]))[1]] : span, each = 1, loops = 1;
  const text = h('div', { class: 'qt', lang: 'ar' }), nav = h('div');
  const apply = () => { text.querySelectorAll('.v').forEach((v) => { const w = [...v.querySelectorAll('.w')]; w.forEach((x, i) => x.classList.toggle('hid', hide === 'all' || (hide === 'first' && i > 0) || (hide === 'some' && (i * 7 + +v.dataset.g * 3) % 5 < 2))); }); text.classList.toggle('hid-h', hide !== 'none'); };
  const draw = () => { clear(text); for (let g = part[0]; g <= part[1]; g++) text.append(verseEl(g, ar), ' '); apply(); clear(nav); if (long) { const mv = (d) => { const n = Q.pageAt(part[0]) + d, s = Q.pageSpan(n); part = [Math.max(span[0], s[0]), Math.min(span[1], s[1])]; draw(); scrollTo(0, 0); }; nav.append(h('div', { class: 'hstack between', style: { marginBottom: '12px' } }, h('button', { class: 'btn sm', disabled: part[0] <= span[0], onclick: () => mv(-1) }, t('mushaf.prev')), h('b', {}, t('mushaf.page', { n: Q.pageAt(part[0]) })), h('button', { class: 'btn sm', disabled: part[1] >= span[1], onclick: () => mv(1) }, t('mushaf.next')))); } };
  text.addEventListener('click', async (e) => { const v = e.target.closest('.v'), w = e.target.closest('.w'); if (!v) return; if (hide !== 'none' && w) { if (w.classList.contains('hid')) w.classList.remove('hid'); else v.querySelectorAll('.w').forEach((x) => x.classList.remove('hid')); return; } const g = +v.dataset.g, old = state.hifz.mistakes.find((m) => m.g === g), x = await promptDialog({ title: Q.label(g), label: t('hifz.mistakeLabel'), value: old?.text || '', multiline: true }); if (x === null) return; update((s) => { s.hifz.mistakes = s.hifz.mistakes.filter((m) => m.g !== g); if (x) s.hifz.mistakes.unshift({ id: uid(), g, text: x, day: todayKey() }); }); toast(t(x ? 'hifz.noted' : 'hifz.noteGone')); });
  const finish = (l) => { const min = Math.min(240, Math.max(1, Math.round((Date.now() - t0) / 60000))), p = state.hifz.plans.find((x) => x.id === planId); if (p && !H.doneOn(p, todayKey())) H.complete(planId, l, min); else H.record({ kind: state.hifz.path === 'hafiz' || H.mark(span[0]) ? 'revise' : 'learn', from: span[0], to: span[1], level: l, min }); toast(t('hifz.markedAs', { r: title(span), l: t('hifz.l.' + l) })); go('hifz'); };
  draw();
  return { el: h('div', { class: 'page narrow wk' }, h('div', { class: 'hstack', style: { marginBottom: '14px', flexWrap: 'nowrap' } }, back(), h('div', { class: 'grow' }, h('h1', { style: { fontSize: '1.25rem', fontWeight: 600 } }, title(span)), h('p', { class: 'muted small' }, size(span)))),
    h('div', { class: 'card wk-tools', style: { marginBottom: '14px' } }, segmented(['none', 'some', 'first', 'all'].map((k) => ({ value: k, label: t('hifz.hide.' + k) })), hide, (k) => { hide = k; apply(); }, t('hifz.hideLabel')), h('div', { class: 'hstack' }, h('button', { class: 'btn primary', onclick: () => play({ from: part[0], to: part[1], each, loops }) }, icon('play', 'sm'), t('hifz.listen')), h('label', { class: 'hstack', style: { gap: '6px' } }, h('span', { class: 'small muted' }, t('player.each')), h('select', { class: 'select', style: { width: '84px' }, onchange: (e) => { each = +e.target.value; } }, [1, 2, 3, 5, 10].map((n) => h('option', { value: n }, `${n}×`)))), h('label', { class: 'hstack', style: { gap: '6px' } }, h('span', { class: 'small muted' }, t('player.loops')), h('select', { class: 'select', style: { width: '84px' }, onchange: (e) => { loops = +e.target.value; } }, [1, 2, 3, 5, 10].map((n) => h('option', { value: n }, `${n}×`))))), h('p', { class: 'faint small' }, t('hifz.tapHint'))),
    nav, h('section', { class: 'card' }, text), h('section', { class: 'card', style: { marginTop: '14px' } }, h('p', { style: { marginBottom: '12px', fontWeight: 600 } }, t('hifz.how')), levels(finish))), destroy: () => { release(text); if (P.on && P.from === part[0]) stop(); } };
}

/** A random place from what is memorised: recite on, then look */
async function test() {
  const ar = await Q.arabic(), box = h('div'); let juz = 0, g = 0;
  const pool = () => H.memorised().filter((x) => !juz || Q.juzAt(x) === juz);
  const js = [...new Set(H.memorised().map(Q.juzAt))].sort((a, b) => a - b);
  function next() {
    const xs = pool(); if (!xs.length) { clear(box).append(emptyState('hifz', t('hifz.testNeeds'), null, h('a', { class: 'btn', href: '#/hifz' }, t('hifz.back')))); return; }
    g = xs[Math.floor(Math.random() * xs.length)]; const end = Math.min(Q.surahSpan(Q.ref(g).s)[1], g + 3), text = h('div', { class: 'qt', lang: 'ar' }, verseEl(g, ar)), foot = h('div', { class: 'stack' });
    const reveal = () => { for (let x = g + 1; x <= end; x++) text.append(' ', verseEl(x, ar)); clear(foot).append(h('p', { style: { fontWeight: 600 } }, t('hifz.how')), levels((l) => { H.record({ kind: 'test', from: g, to: end, level: l }); next(); }), h('a', { class: 'btn ghost', href: placeHref(g) }, t('hifz.seeInQuran'))); };
    foot.append(h('button', { class: 'btn primary', onclick: reveal }, t('hifz.reveal')), h('button', { class: 'btn ghost', onclick: next }, t('hifz.another')));
    clear(box).append(h('section', { class: 'card' }, h('p', { class: 'eyebrow', style: { marginBottom: '10px' } }, `${Q.label(g)} · ${t('mushaf.page', { n: Q.pageAt(g) })}`), text), h('section', { class: 'card', style: { marginTop: '14px' } }, h('p', { class: 'muted small', style: { marginBottom: '12px' } }, t('hifz.testText')), foot));
  }
  next();
  return h('div', { class: 'page narrow wk' }, h('div', { class: 'hstack', style: { marginBottom: '14px', flexWrap: 'nowrap' } }, back(), h('h1', { class: 'grow', style: { fontSize: '1.25rem', fontWeight: 600 } }, t('hifz.test')), js.length > 1 && h('select', { class: 'select', style: { width: '150px' }, 'aria-label': t('hifz.testFrom'), onchange: (e) => { juz = +e.target.value; next(); } }, h('option', { value: 0 }, t('hifz.anyJuz')), js.map((j) => h('option', { value: j }, t('quran.juzN', { n: j }))))), box);
}
