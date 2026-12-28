// Quran book mode, English-only translations, and the gender step.
import { launch, watch, seed, open, wait, BASE } from './lib.mjs';
const b = await launch(), errs = [], S = process.env.SHOTS; let bad = 0;
const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 1366, height: 860 }); await seed(p, { prefs: { translation: 'ur.jalandhry' } });
const st = () => p.evaluate(() => JSON.parse(JSON.stringify(window.DEENORA.state)));
const btn = (t, root = '#main') => p.evaluate((t, r) => [...document.querySelectorAll(r + ' button')].find((x) => (x.innerText.trim() || x.ariaLabel) === t).click(), t, root);
const pg = () => p.evaluate(() => ({ hash: location.hash, sheets: [...document.querySelectorAll('.sheet:not(.leaf)')].map((s) => s.className + '|' + s.querySelector('footer').innerText), leaves: document.querySelectorAll('.leaf').length, h: [...document.querySelectorAll('.sheet')].map((s) => s.offsetHeight), fs: [...document.querySelectorAll('.sheet .body')].map((s) => s.style.fontSize) }));
const shot = (n) => S && p.screenshot({ path: `${S}/${n}.png` });
await open(p, 'quran/book/1'); await wait(1500); let i = await pg(); say(i.sheets.length === 2, 'opens facing pages', i); await shot('book-1');
const en = await p.$eval('.sheet.en', (e) => e.innerText); say(/Entirely Merciful/.test(en), 'English is used even when Urdu was saved before');
await btn('Next page'); await wait(300); await shot('book-flip'); await p.waitForFunction(() => location.hash.endsWith('/2') && !document.querySelector('.leaf'), { timeout: 8000 }).catch(() => {}); i = await pg(); say(i.hash.endsWith('/2') && !i.leaves, 'next page turns and tidies up', i);
await p.keyboard.press('ArrowLeft'); await wait(1500); say((await pg()).hash.endsWith('/3'), 'left arrow = next'); await p.keyboard.press('ArrowRight'); await wait(1500); say((await pg()).hash.endsWith('/2'), 'right arrow = previous');
for (let n = 0; n < 5; n++) { await p.keyboard.press('ArrowLeft'); await wait(120); } await p.waitForFunction(() => location.hash.endsWith('/7') && !document.querySelector('.leaf'), { timeout: 12000 }).catch(() => {}); i = await pg(); say(i.sheets.length === 2 && !i.leaves && i.hash.endsWith('/7') && i.sheets[0].endsWith('|7'), 'fast page turning stays correct', i);
await btn('Page read'); await wait(200); const n1 = (await st()).quran.log; await btn('Page read'); await wait(200); say(JSON.stringify(n1) === JSON.stringify((await st()).quran.log) && Object.values(n1)[0] > 0, 'page read counted once', n1);
await p.click('.book-bar .bm'); await wait(200); say((await st()).quran.pageMarks.length === 1, 'page bookmark saved');
await p.click('.btn.aa'); await wait(400); await p.select('.book-go select', '18'); await wait(2500); say((await pg()).hash.endsWith('/293'), 'go to surah Al-Kahf = page 293', (await pg()).hash);
await open(p, 'quran/book/255'); await wait(1500); await shot('book-255'); await p.click('.btn.aa'); await wait(400); await btn('Arabic only', '.modal'); await p.keyboard.press('Escape'); await wait(1500); i = await pg(); say(i.sheets.length === 2 && i.sheets.every((s) => s.includes(' arab ')), 'Arabic only shows two Arabic pages', i.sheets); await shot('book-ar');
await open(p, 'quran/book/604'); await wait(1500); say(await p.$eval('.book-nav .btn', (e) => e.disabled), 'last page stops'); await shot('book-604');
await p.reload(); await wait(1500); await open(p, 'quran'); say(/page 603/i.test(await p.$eval('#main', (e) => e.innerText)), 'place kept after reload');
await btn('Bookmarks'); await wait(200); say(/Page \d+/.test(await p.$eval('#main .card.rows', (e) => e.innerText)), 'page bookmark listed');
// every basmala is separated on the pages where surahs begin
say(await p.evaluate(async () => { const Q = await import('/assets/js/services/quran.js'); let badN = 0; const j = await (await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani')).json(); for (const x of j.data.surahs) { const t = x.ayahs[0].text, r = Q.splitBasmala(x.number, 1, t), want = x.number !== 1 && x.number !== 9; if (!!r.basmala !== want || (want && r.basmala + ' ' + r.text !== t)) badN++; } return badN; }) === 0, 'basmala separated in all 112 surahs, text unchanged');
await open(p, 'settings'); const sett = await p.$eval('#main', (e) => e.innerText); say(!/[\u0980-\u0D7F]|Jalandhry|Hamidullah|Basmeih/.test(sett), 'settings lists English translations only');
// phone
await p.setViewport({ width: 375, height: 760, isMobile: true, hasTouch: true }); await p.evaluate(() => window.DEENORA.update((s) => { s.prefs.bookView = 'both'; })); await open(p, 'quran/book/50'); await wait(1800); await shot('book-phone'); i = await pg(); say(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone fits', i);
await p.evaluate(() => { const e = document.querySelector('.book'), t = (x) => new Touch({ identifier: 1, target: e, clientX: x, clientY: 300 }); e.dispatchEvent(new TouchEvent('touchstart', { touches: [t(80)], changedTouches: [t(80)] })); e.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(260)] })); }); await wait(1500); say((await pg()).hash.endsWith('/51'), 'swipe right = next');
// gender step
await p.evaluate(() => localStorage.clear()); await p.goto('about:blank'); await p.goto(BASE); await p.evaluate(() => { localStorage.clear(); }); await p.goto('about:blank'); await p.goto(BASE); await wait(2500);
await p.click('.hero .btn.primary'); await wait(900); await shot('gender'); await btn('Start', '.modal'); await wait(300); say(/choose an option/.test(await p.$eval('.modal', (e) => e.innerText)), 'gender is asked before entering');
await btn('Female', '.modal'); await btn('Start', '.modal'); await wait(1500); let s = await st(); say(s.profile.gender === 'female' && s.onboarded && s.prefs.pauseWorship === false, 'saved; menstruation mode stays off');
await open(p, 'settings'); say(/Menstruation mode/i.test(await p.$eval('#main', (e) => e.innerText)), 'private setting available'); await btn('Male'); await wait(600); say(!/Menstruation mode/i.test(await p.$eval('#main', (e) => e.innerText)), 'setting hidden for male'); await btn('Prefer not to say'); await wait(600); say(!/Menstruation mode/i.test(await p.$eval('#main', (e) => e.innerText)), 'setting hidden when gender is not given');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
