// The page safety rule in a real browser: allowed services work, anything else is refused, and every contacted address is listed.
import { launch, seed, open, wait, FULL, BASE } from './lib.mjs';
const b = await launch(), p = await b.newPage(); let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const hosts = new Set(); p.on('request', (r) => { if (/^http/.test(r.url())) hosts.add(new URL(r.url()).host); });
await p.evaluateOnNewDocument(() => { window.__v = []; document.addEventListener('securitypolicyviolation', (e) => window.__v.push(e.violatedDirective + ' ' + e.blockedURI)); });
await seed(p, FULL); const seen = []; for (const r of ['home', 'times', 'quran/112', 'quran/book/1', 'duas', 'qibla', 'ramadan', 'reminders', 'settings', 'welcome']) { await open(p, r); await wait(300); } seen.push(...await p.evaluate(() => window.__v));
say(!seen.length, 'normal use breaks no rule', seen);
say(await p.evaluate(async () => { const q = await import(new URL('assets/js/services/quran.js', document.baseURI)); const a = new Audio(q.audioURL(1)); return new Promise((r) => { a.oncanplay = () => r(true); a.onerror = () => r(false); setTimeout(() => r(false), 20000); a.load(); }); }), 'recitation audio loads');
say(await p.evaluate(() => fetch('https://example.com/').then(() => false, () => true)), 'sending data to an unlisted site is refused');
say(await p.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__bad = 1'; document.head.append(s); return !window.__bad; }), 'injected script is refused');
say(!(await p.cookies()).length, 'no cookies'); say(await p.evaluate(async () => (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted'), 'location never granted');
const ok = [new URL(BASE).host, 'fonts.googleapis.com', 'fonts.gstatic.com', 'api.aladhan.com', 'api.alquran.cloud', 'geocoding-api.open-meteo.com', 'cdn.islamic.network', 'wwqtrigcapeqqmyeyzln.supabase.co', 'example.com']; say([...hosts].every((x) => ok.includes(x)), 'contacted only', [...hosts].filter((x) => x !== 'example.com').join(', '));
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
