// The preview as a phone on the same Wi-Fi sees it: plain http, so no service worker, notifications or Cache Storage.
// BASE=http://<this computer>:5621/
import fs from 'node:fs';
import { launch, watch, seed, open, wait, BASE, ROUTES } from './lib.mjs';
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await seed(p);
say(await p.evaluate(() => !isSecureContext && !window.caches), 'really an insecure address');
await open(p, 'quran/112'); await wait(1500); const squash = (x) => x.replace(/\s+/g, ''), page = squash(await p.$eval('#main', (e) => e.textContent)); const lines = fs.readFileSync(new URL('../assets/quran/quran-uthmani.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim().split('|')).filter((l) => l[0] === '112');
say(lines.length === 4 && lines.slice(1).every((l) => page.includes(squash(l[2]))) && page.includes(squash(lines[0][2].split(' ').slice(-4).join(' '))), 'Quran opens and matches the verified text');
await open(p, 'quran/book/604'); say(!!(await p.waitForSelector('.sheet', { timeout: 8000 }).catch(() => null)), 'book mode opens');
for (const r of ROUTES) { await open(p, r); const x = await p.$eval('#main', (e) => e.innerText); if (x.trim().length < 20 || /undefined|NaN|\[object/.test(x)) say(false, r, x.slice(0, 80)); } say(true, ROUTES.length + ' screens opened');
await open(p, 'settings'); await p.evaluate(() => document.querySelector('.inst-card .inst-btn').click()); await wait(400); say(!!(await p.$('.modal')), 'install button answers');
for (const x of ['.git/config', 'supabase/migrations/0002_push.sql', 'tests/lib.mjs', 'assets/../README.md', '%2e%2e/nexora/index.html', 'docs/status.md']) { const r = await fetch(BASE + x); say(r.status === 403, 'not served: ' + x, r.status); }
say(!errs.length, 'no page errors', errs.slice(0, 5)); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
