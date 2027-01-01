// The page safety rule in a real browser: allowed services work, anything else is refused, and every contacted address is listed.
import { launch, seed, open, wait, FULL, BASE } from './lib.mjs';
const b = await launch(), p = await b.newPage(); let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const hosts = new Set(); p.on('request', (r) => { if (/^http/.test(r.url())) hosts.add(new URL(r.url()).host); });
await p.evaluateOnNewDocument(() => { window.__v = []; document.addEventListener('securitypolicyviolation', (e) => window.__v.push(e.violatedDirective + ' ' + e.blockedURI)); });
await seed(p, FULL); const seen = []; for (const r of ['home', 'times', 'quran/112', 'hifz', 'downloads', 'duas', 'qibla', 'ramadan', 'reminders', 'settings', 'welcome']) { await open(p, r); await wait(300); } seen.push(...await p.evaluate(() => window.__v));
say(!seen.length, 'normal use breaks no rule', seen);
say(await p.evaluate(async () => { const a = new Audio('https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3'); return new Promise((r) => { a.oncanplay = () => r(true); a.onerror = () => r(false); setTimeout(() => r(false), 20000); a.load(); }); }), 'recitation audio loads');
say(await p.evaluate(() => fetch('https://example.com/').then(() => false, () => true)), 'sending data to an unlisted site is refused');
say(await p.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__bad = 1'; document.head.append(s); return !window.__bad; }), 'injected script is refused');
say(!(await p.cookies()).length, 'no cookies'); say(await p.evaluate(async () => (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted'), 'location never granted');
const ok = [new URL(BASE).host, 'api.aladhan.com', 'api.alquran.cloud', 'geocoding-api.open-meteo.com', 'cdn.islamic.network', 'everyayah.com', 'wwqtrigcapeqqmyeyzln.supabase.co', 'example.com']; say([...hosts].every((x) => ok.includes(x)), 'contacted only', [...hosts].filter((x) => x !== 'example.com').join(', '));
await open(p, 'quran/112'); say(await p.evaluate(async () => { await document.fonts.ready; const need = ['400 20px Fraunces', '600 16px Inter', '400 20px Amiri', '700 20px Amiri', '400 20px "Scheherazade New"']; for (const f of need) await document.fonts.load(f, 'Aa \u0628\u0650'); return need.every((f) => document.fonts.check(f, 'Aa')) && [...document.fonts].filter((f) => f.status === 'error').length === 0; }), 'own fonts load');
const q = await b.newPage(); await q.goto('data:text/html,<iframe id=f width=600 height=600 sandbox="allow-scripts allow-same-origin" src="' + BASE + '"></iframe>'); await wait(3500); const fr = q.frames().find((x) => x.url().startsWith(BASE)); say(!fr || await fr.evaluate(() => getComputedStyle(document.documentElement).display === 'none'), 'stays hidden inside another website');
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
