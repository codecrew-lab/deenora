// Presses every button on every screen and follows every internal link: each must do something and nothing may break.
// PART=1/2 or 2/2 runs half of the screens.
import { launch, watch, seed, open, wait, ROUTES, FULL } from './lib.mjs';
const [k, n] = (process.env.PART || '1/1').split('/').map(Number), b = await launch(), errs = []; let bad = 0, pressed = 0; const links = new Set();
const p = await b.newPage(); watch(p, errs); p.on('dialog', (d) => d.dismiss()); await p.setViewport({ width: 1366, height: 900 });
await seed(p, FULL);
await p.evaluate(() => { window.__n = 0; document.addEventListener('focusin', (e) => { if (e.target.matches('input')) window.__n++; }); document.addEventListener('invalid', () => { window.__n++; }, true); new MutationObserver((m) => { window.__n += m.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); for (const [o, f] of [[HTMLAnchorElement.prototype, 'click'], [HTMLMediaElement.prototype, 'play'], [HTMLInputElement.prototype, 'click']]) { const old = o[f]; o[f] = function (...a) { window.__n++; return f === 'play' ? Promise.resolve() : old.apply(this, a); }; } if (navigator.clipboard) navigator.clipboard.writeText = async () => { window.__n++; }; navigator.share = async () => { window.__n++; }; window.print = () => { window.__n++; }; const f = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (...a) { window.__n++; return f.apply(this, a); }; });
const SEL = '#main button, #strip button, #topbar button', idOf = `(e) => (e.innerText.trim() || e.ariaLabel || '?').replace(/\\s+/g, ' ').slice(0, 40)`;
for (const r of ROUTES.filter((_, i) => i % n === k - 1)) {
  await open(p, r); (await p.$$eval('#main a[href^="#/"], #sidebar a', (x) => x.map((a) => a.getAttribute('href')))).forEach((x) => links.add(x));
  const count = await p.$$eval(SEL, (x) => x.length), seen = new Map(), dead = [];
  for (let i = 0; i < Math.min(count, 70); i++) {
    const res = await p.evaluate(async (sel, i, idSrc) => { const e = document.querySelectorAll(sel)[i]; if (!e || e.disabled || !e.checkVisibility()) return null; const id = eval(idSrc)(e), sig = id + e.className; const was = location.hash, st = JSON.stringify(window.DEENORA.state); const on = e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-checked') === 'true' || e.classList.contains('on'); window.__install = { prompt() { window.__n++; }, userChoice: Promise.resolve({}) }; window.__n = 0; e.click(); await new Promise((r) => setTimeout(r, 45)); const n = window.__n; return { id, sig, on, ok: n > 0 || location.hash !== was || JSON.stringify(window.DEENORA.state) !== st, moved: location.hash !== was }; }, SEL, i, idOf).catch((e) => ({ id: 'crash ' + e.message.slice(0, 60), ok: false }));
    if (!res) continue; pressed++; seen.set(res.sig, (seen.get(res.sig) || 0) + 1); if (!res.ok && !res.on) dead.push(res.id);
    for (let z = 0; z < 3 && await p.$('.overlay:not(.closing), .focus-mode'); z++) { await p.keyboard.press('Escape'); await wait(60); }
    if (await p.evaluate((x) => decodeURIComponent(location.hash).split('?')[0] !== '#/' + x && !(x.startsWith('quran/book') && /quran\/book/.test(location.hash)), r)) await open(p, r);
  }
  if (dead.length) { bad++; console.log('DEAD', r, dead); } if (errs.length) { bad++; console.log('ERROR', r, errs.splice(0)); }
}
const mine = [...links].filter((l) => !ROUTES.includes(l.slice(2))); let broken = 0; for (const l of (process.env.PART ? mine.filter((_, i) => i % n === k - 1) : mine)) { await open(p, l.slice(2)); const x = await p.$eval('#main', (e) => e.innerText); const want = l.slice(2).split(/[/?]/)[0]; if (x.trim().length < 20 || /Something went wrong|undefined|NaN/.test(x) || !(await p.evaluate(() => location.hash)).includes(want)) { broken++; console.log('LINK', l, x.slice(0, 60)); } }
if (errs.length) { bad++; console.log('ERROR after links', errs); } console.log(`${pressed} buttons pressed, ${links.size} links found, others followed`); bad += broken; console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
