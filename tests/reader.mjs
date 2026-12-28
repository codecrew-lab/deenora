// The reading room: nothing but the Quran on screen, verse tools on tap, everything back afterwards.
import { launch, watch, seed, open, wait } from './lib.mjs';
const b = await launch(), errs = [], S = process.env.SHOTS; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const shot = (p, n) => S && p.screenshot({ path: `${S}/${n}.png` });
const CH = ['.sidebar', '.topbar', '#strip .strip', '.bottom-nav', '.subnav', '.atmosphere', '.toast'];
const seen = (p) => p.evaluate((c) => c.filter((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length)), CH);
for (const [w, hh] of [[360, 740], [820, 1180], [1366, 768]]) {
  const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: w, height: hh, isMobile: w < 900, hasTouch: w < 900 }); await seed(p);
  for (const r of ['quran/18', 'quran/juz/30', 'quran/book/293']) { await open(p, r); await wait(900); const s = await seen(p); say(!s.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} ${r}: only the Quran`, s); }
  if (w === 1366) say(await p.evaluate(() => document.querySelector('.book-nav').getBoundingClientRect().bottom <= innerHeight), 'whole book page and its buttons fit a laptop screen');
  await open(p, 'quran'); say((await seen(p)).length > 0 && !(await p.evaluate(() => document.body.classList.contains('reading'))), `${w} menus return on the Quran front page`);
  await p.close();
}
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await seed(p); await open(p, 'quran/112'); await wait(600);
const T = () => p.$$eval('.ayah-tools', (x) => x.length), tap = (id) => p.evaluate((i) => document.querySelector('#' + i + ' .quran-ar').click(), id), q = () => p.evaluate(() => JSON.parse(JSON.stringify(window.DEENORA.state.quran)));
say(await T() === 0 && !!(await p.$('.tap-hint')), 'no buttons on the verses, one hint'); await tap('a112-2'); say(await T() === 1 && !(await p.$('.tap-hint')), 'tapping a verse shows its tools'); await shot(p, 'q-open');
await tap('a112-3'); say(await T() === 1 && !!(await p.$('#a112-3 .ayah-tools')), 'one verse at a time');
await p.click('#a112-3 .bm'); await wait(150); say((await q()).bookmarks[0]?.a === 3 && !!(await p.$('#a112-3.marked')), 'bookmark saved and shown quietly');
await p.evaluate(() => [...document.querySelectorAll('.ayah-tools button')].find((e) => /Read to here/.test(e.innerText)).click()); await wait(200); say(Object.values((await q()).log)[0] === 3 && await T() === 0, 'read to here counts 3 and tidies up');
await p.evaluate(() => [...document.querySelectorAll('.reader-end button')][0].click()); await wait(200); say(Object.values((await q()).log)[0] === 4, 'finished surah adds only the rest');
await p.click('.btn.aa'); await wait(400); await shot(p, 'q-opts'); const f0 = await p.$eval('.quran-ar', (e) => parseFloat(getComputedStyle(e).fontSize)); await p.click('.ro-row [aria-label="Larger Arabic text"]'); await wait(100); say(await p.$eval('.quran-ar', (e) => parseFloat(getComputedStyle(e).fontSize)) > f0, 'text size'); await p.click('.ro-row [role="switch"], .ro-row input[type="checkbox"]'); await wait(100); say(await p.$eval('.ayah .tr', (e) => !e.getClientRects().length), 'English can be hidden'); await p.keyboard.press('Escape'); await wait(400); say(/quran\/112/.test(p.url()), 'closing the panel stays on the page');
await p.evaluate(async () => { const m = await import('/assets/js/services/notify.js'); await m.show({ id: 'w', title: 'Drink water', body: '', route: 'water' }); }); await wait(200); say(!(await p.$$eval('.toast', (x) => x.some((e) => /Drink water/.test(e.innerText)))), 'other reminders wait'); await p.evaluate(async () => { const m = await import('/assets/js/services/notify.js'); await m.show({ id: 'p', title: 'Asr', body: '', route: 'salah' }); }); await wait(200); say(await p.$$eval('.toast', (x) => x.some((e) => /Asr/.test(e.innerText))), 'a prayer reminder still appears');
await p.keyboard.press('Escape'); await wait(900); say(p.url().endsWith('#/quran') && await p.$$eval('.toast', (x) => x.some((e) => /Drink water/.test(e.innerText))), 'Escape leaves, waiting reminder shown then');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
