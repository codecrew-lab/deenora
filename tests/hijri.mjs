// Moon sighting: local start of Ramadan and Eid, 29/30 days, records staying on their real dates.
import { launch, watch, seed, open, wait } from './lib.mjs';
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 1366, height: 1000 }); await seed(p); await p.waitForFunction(() => localStorage.getItem('deenora:cache:hijri-live'), { timeout: 20000 }).catch(() => {}); say(await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('deenora:cache:hijri-live') || 'null'); return x && x.v.starts['1448-9'] === '2027-02-08'; }), 'live calendar loaded');
const r = await p.evaluate(async () => { const T = await import('/assets/js/core/time.js'), { ramadanInfo } = await import('/assets/js/views/ramadan.js'), D = window.DEENORA, set = (o, a = 0) => D.update((s) => { s.prefs.hijriStarts = o; s.prefs.hijriAdjust = a; });
  const out = {}, R = ramadanInfo(), run = () => { const v = []; for (let i = -40; i < 75; i++) v.push(T.hijri(T.addDays(R.start, i))); return v; };
  const okRun = (v) => v.every((x, i) => !i || (x.d === v[i - 1].d + 1 && x.m === v[i - 1].m) || (x.d === 1 && v[i - 1].d >= 28) || (x.d === 30 && v[i - 1].d === 30));
  out.calc = [R.start, R.eid, R.len, okRun(run())];
  for (const n of [-1, 1]) { const st = T.addDays(R.start, n); for (const len of [29, 30]) { set({ [`${R.year}-9`]: st, [`${R.year}-10`]: T.addDays(st, len) }); const q = ramadanInfo(); out[`${n}/${len}`] = q.start === st && q.len === len && okRun(run()) && T.hijri(st).d === 1 && T.hijri(T.addDays(st, len)).m === 10 && T.hijri(T.addDays(st, -1)).m === 8; } }
  set({}, 1); out.adjust = ramadanInfo().start === T.addDays(R.start, -1); set({}); return out; });
console.log(JSON.stringify(r)); say(r.calc[3] && Object.entries(r).every(([k, v]) => k === 'calc' || v === true), 'dates follow every local choice');
await open(p, 'ramadan'); const before = await p.$eval('#main .page-head', (e) => e.innerText);
await p.evaluate((d) => window.DEENORA.update((s) => { s.ramadan[1448] = { days: { [d]: 'fasted' }, notes: {}, goals: {} }; }), await p.evaluate((s) => import('/assets/js/core/time.js').then((T) => T.addDays(s, 4)), r.calc[0])); await open(p, 'home'); await open(p, 'ramadan');
const lab = () => p.$$eval('.cal button', (x) => x.filter((e) => /Fasted/.test(e.ariaLabel)).map((e) => e.ariaLabel)); const a = await lab();
await p.evaluate(() => { const s = document.querySelector('#main select'); s.selectedIndex += 1; s.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(900); const c = await lab();
say(a.length === 1 && c.length === 1 && a[0].split(',').slice(1).join() === c[0].split(',').slice(1).join() && /Day 5/.test(a[0]) && /Day 4/.test(c[0]), 'record stays on its date', a[0], '→', c[0]);
say(before !== await p.$eval('#main .page-head', (e) => e.innerText), 'page shows the chosen dates'); await p.reload(); await wait(1200); say(/Use suggested dates/.test(await p.$eval('#main', (e) => e.innerText)), 'choice kept after reload');
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/moon.png' });
await p.evaluate(() => [...document.querySelectorAll('#main button')].find((e) => /Use suggested/.test(e.innerText)).click()); await wait(800); say(before === await p.$eval('#main .page-head', (e) => e.innerText), 'back to calculated');
say(await p.evaluate(async () => { const T = await import('/assets/js/core/time.js'), S = window.DEENORA.state; const a = T.hijri('2027-02-08'); T.setLiveStarts({ '1448-9': '2027-02-09', '1448-10': '2027-03-11' }); const b = T.hijri('2027-02-08'), c = T.hijri('2027-02-09'), e = T.hijri('2027-03-10'); S.prefs.hijriStarts = { '1448-9': '2027-02-08' }; const u = T.hijri('2027-02-08'); S.prefs.hijriStarts = {}; return a.d === 1 && a.m === 9 && b.m === 8 && c.d === 1 && c.m === 9 && e.d === 30 && e.m === 9 && u.d === 1 && u.m === 9; }), 'a changed announcement moves the calendar; the user\'s own date wins');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
