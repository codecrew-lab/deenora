import { h, icon } from '../core/dom.js';
import { installButton, installSlot } from '../services/install.js';
import { disablePush } from '../services/push.js';
import { t } from '../core/i18n.js';
import { state, update, exportJSON, replaceAll, resetAll, cache } from '../core/store.js';
import { confirmDialog, toast, download } from '../core/ui.js';
import { pageHead, cardTitle, live, segmented, switchEl, formModal } from '../core/widgets.js';
import { METHODS, activeMethod } from '../services/prayer.js';
import { TRANSLATIONS } from '../services/quran.js';
import { placeLabel } from '../services/geo.js';
import { openCityDialog, genderPicker } from './onboarding.js';
import { todayKey, fmtHijri } from '../core/time.js';
import { liveInfo, refreshHijri } from '../services/hijrilive.js';
import * as S from '../services/sync.js';

const row = (label, sub, ctl) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, label, sub && h('div', { class: 'sub' }, sub)), h('div', { class: 'ctl' }, ctl));
const all = () => window.DEENORA.refreshAll();

// Sections fold so the page stays short; the ones left open are remembered while the app is open.
const openSecs = new Set(['set.profile', 'set.personal']);
const fold = (key, ...kids) => h('details', { class: 'card fold', open: openSecs.has(key), ontoggle: (e) => { if (e.target.open) openSecs.add(key); else openSecs.delete(key); } }, h('summary', {}, h('b', {}, t(key))), kids);

function account() {
  const err = (e) => t({ invalid_credentials: 'acc.e.creds', email_not_confirmed: 'acc.e.confirm', user_already_exists: 'acc.e.exists', email_exists: 'acc.e.exists', weak_password: 'acc.e.weak', over_email_send_rate_limit: 'acc.e.rate', over_request_rate_limit: 'acc.e.rate', email_address_invalid: 'acc.e.email', validation_failed: 'acc.e.email' }[e.code] || (e.status ? 'acc.e.other' : 'acc.e.net'));
  const msg = h('p', { role: 'status', class: 'muted', style: { minHeight: '1.4em' } });
  const afterIn = async () => {
    if (S.otherAccount()) { if (await confirmDialog({ title: t('acc.otherTitle'), message: t('acc.otherText'), confirm: t('acc.otherOk'), danger: true })) S.adoptAccount(); else { await S.signOut(); box.refresh(); return; } }
    box.refresh(); await S.syncNow(); all();
  };
  const box = live(() => {
    const s = S.session();
    if (s) return [h('p', {}, t('acc.in'), ' ', h('b', {}, s.email)), h('p', { class: 'muted', role: 'status', style: { margin: '6px 0 14px' } }, t('acc.s.' + S.status.state)), h('div', { class: 'hstack' }, h('button', { class: 'btn', onclick: () => S.syncNow() }, icon('refresh', 'sm'), t('acc.sync')),
      h('button', { class: 'btn', onclick: async () => { const v = await formModal({ title: t('acc.newPw'), fields: [{ k: 'p', label: t('acc.newPw'), type: 'password', required: true }], validate: (x) => (x.p.length < 8 ? t('acc.e.weak') : null) }); if (v) try { await S.setPassword(v.p); toast(t('common.saved')); } catch (e) { toast(err(e)); } } }, t('acc.newPw')),
      h('button', { class: 'btn', onclick: async () => { await S.syncNow(); const wipe = await confirmDialog({ title: t('acc.out'), message: t(S.status.state === 'ok' ? 'acc.wipeText' : 'acc.wipeUnsynced'), confirm: t('acc.wipe'), danger: true }); await S.signOut(); if (wipe) { await disablePush(); resetAll(); localStorage.removeItem('deenora:base'); localStorage.removeItem('deenora:lastuser'); window.DEENORA.go('welcome'); } box.refresh(); } }, t('acc.out')),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog({ title: t('acc.delete'), message: t('acc.deleteText'), confirm: t('acc.delete'), danger: true })) try { await S.deleteAccount(); toast(t('acc.deleted')); box.refresh(); } catch (e) { toast(err(e)); } } }, t('acc.delete')))];
    const email = h('input', { class: 'input', type: 'email', autocomplete: 'email', required: true }), pw = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true, minlength: 8 });
    const act = async (fn) => { msg.textContent = t('common.loading'); try { await fn(); } catch (e) { msg.textContent = err(e); } };
    return [h('p', { class: 'muted', style: { marginBottom: '14px' } }, t('acc.text')), h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); act(async () => { await S.signIn(email.value.trim(), pw.value); msg.textContent = ''; await afterIn(); }); } }, h('div', { class: 'grid g2' }, h('label', { class: 'field' }, h('span', {}, t('acc.email')), email), h('label', { class: 'field' }, h('span', {}, t('acc.pw')), pw)), msg, h('div', { class: 'hstack' }, h('button', { class: 'btn primary', type: 'submit' }, t('acc.signIn')), h('button', { class: 'btn', type: 'button', onclick: () => { if (!email.reportValidity() || !pw.reportValidity()) return; act(async () => { const r = await S.signUp(email.value.trim(), pw.value); if (r === 'in') { msg.textContent = ''; await afterIn(); } else msg.textContent = t('acc.check'); }); } }, t('acc.create')), h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (email.reportValidity()) act(async () => { await S.sendReset(email.value.trim()); msg.textContent = t('acc.resetSent'); }); } }, t('acc.forgot'))))];
  });
  const off = S.onStatus(() => { if (S.session()) box.refresh(); });
  return { el: box, off };
}
export async function render({ query } = {}) {
  if (query?.get('open')) openSecs.add(query.get('open'));
  const p = state.prefs, set = (fn, redraw = true) => { update((s) => fn(s.prefs, s)); if (redraw) all(); };
  const select = (label, val, opts, fn) => h('select', { class: 'select', 'aria-label': label, onchange: (e) => fn(e.target.value) }, opts.map((o) => h('option', { value: o[0], selected: String(o[0]) === String(val) }, o[1])));
  const acc = account();
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { if (f.size > 2e7) throw 0; const j = JSON.parse(await f.text()); if (j.app !== 'DEENORA' || !j.data || typeof j.data !== 'object' || Array.isArray(j.data)) throw 0; if (await confirmDialog({ title: t('data.import'), message: t('data.importText'), confirm: t('data.import'), danger: true })) { replaceAll(j.data); await all(); toast(t('data.imported')); } } catch { toast(t('data.bad')); } } });
  const scale = h('input', { type: 'range', min: 0.7, max: 1.8, step: 0.1, value: p.arabicScale, 'aria-label': t('set.arabicSize'), style: { width: '100%', accentColor: 'var(--rose)' }, oninput: () => { document.documentElement.style.setProperty('--arabic-scale', scale.value); set((x) => { x.arabicScale = +scale.value; }, false); } });
  const el = h('div', { class: 'page', style: { maxWidth: '860px' } }, pageHead(t('nav.settings')), h('div', { class: 'stack' },
    installSlot(() => h('section', { class: 'card inst-card' }, icon('download'), h('div', { class: 'grow' }, h('b', {}, t('inst.title')), h('p', { class: 'muted' }, t('inst.long'))), installButton())),
    fold('set.profile', row(t('onb.name'), null, h('input', { class: 'input', maxlength: 40, value: state.profile.name, 'aria-label': t('onb.name'), onchange: (e) => update((s) => { s.profile.name = e.target.value.trim(); }) })), row(t('set.theme'), null, segmented([{ value: 'rose', label: t('theme.rose') }, { value: 'pearl', label: t('theme.pearl') }], p.theme, (v) => set((x) => { x.theme = v; }), t('set.theme'))), row(t('set.clock'), null, segmented([{ value: '12', label: '12h' }, { value: '24', label: '24h' }], p.clock, (v) => set((x) => { x.clock = v; }, false), t('set.clock')))),
    fold('set.personal', row(t('onb.gender'), t('onb.genderHint'), genderPicker(state.profile.gender, (g) => { update((s) => { s.profile.gender = g; }); all(); })),
      (state.profile.gender === 'female' || p.pauseWorship) && row(t('pause.name'), t('pause.desc'), switchEl(p.pauseWorship, t('pause.name'), (on) => { set((x) => { x.pauseWorship = on; }); toast(t(on ? 'pause.on' : 'pause.off'), { ms: 6000 }); }))),
    fold('acc.title', acc.el),
    fold(p.pauseWorship ? 'onb.city' : 'nav.times', row(t('onb.city'), t('city.privacy'), h('button', { class: 'btn', onclick: () => openCityDialog(all) }, icon('pin', 'sm'), placeLabel(state.location) || t('city.choose'))), !p.pauseWorship && [row(t('set.method'), null, select(t('set.method'), activeMethod(), METHODS.map((m) => [m.id, m.name]), (v) => set((x) => { x.method = +v; }, false))), row(t('set.school'), null, select(t('set.school'), p.school, [0, 1].map((v) => [v, t('school.' + v)]), (v) => set((x) => { x.school = +v; }, false))), row(t('set.hijriLive'), t('set.hijriLiveSub', { s: liveInfo() ? t('set.hijriChecked', { d: new Date(liveInfo().at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }) : t('set.hijriNever') }), switchEl(p.hijriLive, t('set.hijriLive'), async (on) => { set((x) => { x.hijriLive = on; }, false); if (on) await refreshHijri(true); all(); })), row(t('set.hijri'), `${t('common.today')}: ${fmtHijri(todayKey())}. ${t('set.hijriHint')}`, select(t('set.hijri'), p.hijriAdjust, [-2, -1, 0, 1, 2].map((v) => [v, v > 0 ? `+${v}` : String(v)]), (v) => set((x) => { x.hijriAdjust = +v; })))]),
    !p.pauseWorship && fold('nav.quran', row(t('set.translation'), null, select(t('set.translation'), p.translation, TRANSLATIONS.map((x) => [x.id, x.name]), (v) => set((x) => { x.translation = v; }, false))), row(t('set.arabicSize'), h('span', { class: 'ar', lang: 'ar', style: { display: 'block' } }, 'سُبْحَانَ اللَّهِ', h('small', { class: 'faint', lang: 'en', dir: 'ltr', style: { fontFamily: 'var(--font-ui)', fontSize: '0.8rem' } }, ' Glory be to Allah')), scale), row(t('set.quranGoal'), null, h('input', { class: 'input', type: 'number', min: 1, max: 6236, value: p.goals.quranAyahs, 'aria-label': t('set.quranGoal'), onchange: (e) => { const v = Math.min(6236, Math.max(1, Math.round(+e.target.value || 10))); e.target.value = v; set((x) => { x.goals.quranAyahs = v; }, false); } }))),
    fold('set.feel', ['sound', 'haptics'].map((k) => row(t('set.' + k), k === 'haptics' && !navigator.vibrate ? t('set.noHaptics') : null, switchEl(p[k], t('set.' + k), (on) => set((x) => { x[k] = on; }, false)))), h('a', { class: 'row', href: '#/reminders' }, icon('bell'), h('span', { class: 'grow' }, t('nav.reminders')), icon('chevR', 'sm flip-rtl'))),
    fold('data.title', h('p', { class: 'muted', style: { marginBottom: '14px' } }, t('data.text')), h('div', { class: 'hstack' }, h('button', { class: 'btn', onclick: () => download(`deenora-${todayKey()}.json`, exportJSON()) }, icon('download', 'sm'), t('data.export')), h('button', { class: 'btn', onclick: () => file.click() }, icon('upload', 'sm'), t('data.import')), file, h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog({ title: t('data.erase'), message: t(S.session() ? 'data.eraseSigned' : 'data.eraseText'), confirm: t('data.erase'), danger: true })) { await S.signOut(); await disablePush(); resetAll(); cache.clear(); ['deenora:base', 'deenora:lastuser', 'deenora:fired', 'deenora:reading', 'deenora:push', 'deenora:installLater', 'deenora:bellLater'].forEach((k) => localStorage.removeItem(k)); await all(); window.DEENORA.go('welcome'); } } }, icon('trash', 'sm'), t('data.erase')))),
    fold('about.title', h('p', { class: 'muted' }, t('brand.philosophy')), h('p', { class: 'muted', style: { marginTop: '10px' } }, t('about.sources'), ' ', h('a', { href: 'https://tanzil.net', target: '_blank', rel: 'noopener' }, 'tanzil.net')))));
  return { el, destroy: acc.off };
}
