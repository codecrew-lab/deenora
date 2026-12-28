// First-run setup and the city picker (search only; the device location is never read).
import { h, icon, clear, debounce } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { modal, loader, toast } from '../core/ui.js';
import { state, update } from '../core/store.js';
import { searchCities, POPULAR, placeLabel } from '../services/geo.js';
import { METHODS, suggestMethod, methodName } from '../services/prayer.js';
import { segmented } from '../core/widgets.js';
import { go } from '../core/nav.js';

/** Inline city search. onPick(city) */
export function cityPicker(onPick) {
  const list = h('div', { class: 'rows', style: { maxHeight: '260px', overflowY: 'auto' } });
  let ctrl = null;
  const row = (c) => h('button', { type: 'button', class: 'row', onclick: () => onPick(c) }, icon('pin', 'sm'), h('span', { class: 'grow' }, h('span', { class: 'title' }, c.name), h('span', { class: 'sub', style: { display: 'block' } }, [c.admin, c.country].filter(Boolean).join(', '))));
  const popular = () => clear(list).append(h('p', { class: 'eyebrow', style: { padding: '8px' } }, t('city.popular')), ...POPULAR.map(row));
  const run = debounce(async (q) => {
    ctrl?.abort();
    if (q.trim().length < 2) return popular();
    const mine = (ctrl = new AbortController());
    clear(list).append(loader());
    try {
      const r = await searchCities(q, { signal: mine.signal });
      clear(list).append(...(r.length ? r.map(row) : [h('p', { class: 'muted', style: { padding: '14px' } }, t('city.none', { q }))]));
    } catch (e) { if (e.name !== 'AbortError') clear(list).append(h('p', { class: 'muted', style: { padding: '14px' } }, t('city.failed'))); }
  }, 280);
  const input = h('input', { class: 'input', type: 'search', placeholder: t('city.placeholder'), 'aria-label': t('city.placeholder'), autocomplete: 'off', oninput: (e) => run(e.target.value) });
  popular();
  return h('div', { class: 'stack', style: { gap: '10px' } }, h('div', { class: 'search-box' }, icon('search'), input), list);
}

export function setCity(c) {
  update((s) => { s.location = { name: c.name, admin: c.admin || '', country: c.country, cc: c.cc, lat: c.lat, lng: c.lng, tz: c.tz }; });
}

export function openCityDialog(after) {
  const m = modal({ title: t('city.title'), body: [h('p', { class: 'muted', style: { marginBottom: '14px' } }, t('city.privacy')), cityPicker((c) => { setCity(c); m.close(); toast(t('city.set', { city: c.name })); after?.(); })] });
}

export const GENDERS = ['female', 'male', 'none'];
export const genderPicker = (value, fn) => segmented(GENDERS.map((g) => ({ value: g, label: t('gender.' + g) })), value, fn, t('onb.gender'));

export function openOnboarding() {
  let city = state.location, method = null, school = state.prefs.school, gender = state.profile.gender;
  const need = h('small', { role: 'alert', style: { color: 'var(--danger)' } });
  const name = h('input', { class: 'input', maxlength: 40, value: state.profile.name, placeholder: t('onb.namePh'), autocomplete: 'given-name' });
  const chosen = h('div'), opts = h('div', { class: 'stack' });
  function draw() {
    if (!city) { clear(chosen).append(cityPicker((c) => { city = c; method = null; draw(); })); clear(opts); return; }
    clear(chosen).append(h('div', { class: 'src-box' }, h('div', { class: 'hstack between' }, h('b', {}, placeLabel(city)), h('button', { type: 'button', class: 'btn sm', onclick: () => { city = null; draw(); } }, t('common.change')))));
    const sug = suggestMethod(city.cc);
    clear(opts).append(
      h('label', { class: 'field' }, h('span', {}, t('set.method')), h('select', { class: 'select', onchange: (e) => { method = +e.target.value; } }, METHODS.map((x) => h('option', { value: x.id, selected: x.id === (method ?? sug) }, x.name))), h('small', { class: 'faint' }, t('onb.methodHint', { m: methodName(sug) }))),
      h('label', { class: 'field' }, h('span', {}, t('set.school')), h('select', { class: 'select', onchange: (e) => { school = +e.target.value; } }, [0, 1].map((x) => h('option', { value: x, selected: x === school }, t('school.' + x))))));
  }
  draw();
  const finish = () => {
    if (!gender) { need.textContent = t('onb.genderNeed'); need.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    update((s) => { s.profile.name = name.value.trim(); s.profile.gender = gender; s.onboarded = true; if (city) s.prefs.method = method; s.prefs.school = school; });
    if (city) setCity(city);
    m.close(); go('home');
  };
  const m = modal({ title: t('onb.title'), body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, t('onb.text')), h('label', { class: 'field' }, h('span', {}, t('onb.name')), name), h('div', { class: 'field' }, h('span', {}, t('onb.gender')), genderPicker(gender, (g) => { gender = g; need.textContent = ''; }), h('small', { class: 'faint' }, t('onb.genderHint')), need), h('div', { class: 'field' }, h('span', {}, t('onb.city')), chosen), opts),
    actions: [h('button', { class: 'btn primary', onclick: finish }, t('onb.start'))] });
}

export function needCity(after) {
  return h('div', { class: 'empty' }, icon('pin'), h('h3', {}, t('city.needTitle')), h('p', {}, t('city.needText')), h('button', { class: 'btn primary', onclick: () => openCityDialog(after) }, t('city.choose')));
}
