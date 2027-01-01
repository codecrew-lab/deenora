// Opens every screen at three widths: errors, untranslated keys, unlabelled buttons, sideways overflow.
import { launch, watch, seed, open, ROUTES, FULL } from './lib.mjs';
const b = await launch(); let bad = 0; const langs = (process.env.LANGS || 'en').split(','), shots = process.env.SHOTS;
for (const lang of langs) for (const [w, hh] of [[1366, 850], [768, 1024], [360, 780]].filter(([w]) => !process.env.W || process.env.W.split(',').includes(String(w)))) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: hh, isMobile: w < 900, hasTouch: w < 900 }); const errs = []; watch(p, errs);
  await seed(p, { ...(process.env.EMPTY ? {} : FULL), prefs: { ...(process.env.EMPTY ? {} : FULL.prefs), lang, theme: process.env.THEME || 'light' } });
  for (const r of ROUTES) {
    errs.length = 0; await open(p, r);
    const i = await p.evaluate((W) => { const innerWidth = W; /* a phone page that is too wide also widens window.innerWidth, which hid the fault */ const vis = (e) => e.offsetParent !== null && e.checkVisibility(); const txt = document.body.innerText + '\n' + [...document.querySelectorAll('[aria-label],[placeholder]')].map((e) => (e.ariaLabel || '') + ' ' + (e.placeholder || '')).join(' ');
      return { over: document.documentElement.scrollWidth - innerWidth, who: [...document.querySelectorAll('#main *')].filter((e) => vis(e) && !e.closest('.chips.scroll,.subnav,.table-wrap,.phrase,.segmented,.tabs,.pg-band,svg') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).slice(0, 2).map((e) => e.className || e.tagName),
        keys: [...new Set(txt.match(/\b[a-z][a-zA-Z0-9]*\.[a-zA-Z][\w.]*\b/g) || [])].filter((k) => !/^(quran|sunnah)\.com$|^tanzil\.net$|^en\.sahih$|^e\.g|^i\.e/.test(k)), undef: /undefined|NaN|\[object/.test(txt), nolabel: [...document.querySelectorAll('button,a')].filter((e) => vis(e) && !e.innerText.trim() && !e.ariaLabel).length, h: document.querySelector('#main h1, #main h2')?.innerText }; }, w);
    const e = [...errs, ...(i.over > 1 || i.who.length ? [`overflow ${i.over} ${i.who}`] : []), ...(i.keys.length ? ['keys ' + i.keys] : []), ...(i.undef ? ['undefined text'] : []), ...(i.nolabel ? [i.nolabel + ' unlabelled'] : []), ...(!i.h && !/quran|dua\//.test(r) ? ['no heading'] : [])];
    if (e.length) { bad++; console.log(lang, w, r, '→', e.join(' | ')); }
    if (shots) await p.screenshot({ path: `${shots}/${lang}-${w}-${r.replace(/[\/?]/g, '_')}.png` });
  }
  await p.close();
}
await b.close(); console.log(bad ? bad + ' screens with problems' : 'all screens clean'); process.exitCode = bad ? 1 : 0;
