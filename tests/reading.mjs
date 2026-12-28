// "How much did you read?" when leaving the Quran.
import { launch, watch, seed, open, wait, BASE } from './lib.mjs';
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await seed(p);
const click = (re, root) => p.evaluate((s, r) => { const x = [...document.querySelectorAll(r + ' button')].find((e) => new RegExp(s, 'i').test(e.innerText.trim() || e.ariaLabel || '')); if (!x) throw new Error('no button ' + s); x.click(); }, re, root);
const M = '.overlay:not(.closing) .modal', dlg = () => p.$eval(M, (e) => e.innerText).catch(() => ''), num = () => p.$eval(M + ' input', (e) => e.value), log = () => p.evaluate(() => Object.values(window.DEENORA.state.quran.log)[0] || 0);
const leave = (r) => p.evaluate((x) => { location.hash = '#/' + x; }, r), book = async () => { await open(p, 'quran/book/604'); await p.waitForSelector('.sheet'); await wait(400); };
await open(p, 'quran'); await leave('home'); await wait(700); say(!(await dlg()), 'no question when nothing was opened');
await book(); await leave('water'); await wait(500); say(/How much did you read/.test(await dlg()) && !!(await p.$('.sheet')), 'asked before leaving, page still open');
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/ask.png' });
await click('page I opened', M); await click('^save$', M); await wait(900); say((await log()) === 15 && !!(await p.evaluate(() => /Water/.test(document.querySelector('#main h1').innerText))), 'answer saved, then continues');
await book(); await click('page read', '#main'); await wait(300); await leave('home'); await wait(500); say((await num()) === '15', 'recorded amount already filled in'); await click('^save$', M); await wait(700); say((await log()) === 30, 'nothing counted twice');
await open(p, 'quran/112'); await wait(800); await p.goto('about:blank'); await p.goto(BASE + '#/home'); await wait(1500); say(/You were reading Al-Ikh/.test(await dlg()), 'asked next time if the app was closed');
await click('^skip$', M); await wait(500); say((await log()) === 30, 'skip records nothing'); await p.reload(); await wait(1200); say(!(await dlg()), 'asked only once');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
