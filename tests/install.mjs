// Install offer, notification page, service worker push handler. SHOTS=folder saves pictures.
import { launch, watch, seed, open, wait, BASE } from './lib.mjs';
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const S = process.env.SHOTS, shot = (p, n) => S && p.screenshot({ path: `${S}/${n}.png` });
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await seed(p);
const vis = (sel) => p.$$eval(sel, (xs) => xs.filter((e) => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight).length);
const press = (re, root = 'body') => p.evaluate((s, r) => { const x = [...document.querySelectorAll(r + ' button, ' + r + ' a')].find((e) => e.getClientRects().length && new RegExp(s, 'i').test(e.innerText.trim() || e.ariaLabel || '')); if (!x) throw new Error('no button ' + s); x.click(); }, re, root);
const cdp = await p.createCDPSession(); const m = await cdp.send('Page.getAppManifest'); say(!m.errors.length && !!m.data, 'manifest has no errors', m.errors);
await wait(1500); const inst = await cdp.send('Page.getInstallabilityErrors'); say(!inst.installabilityErrors.length, 'browser says DEENORA can be installed', inst.installabilityErrors.map((e) => e.errorId));
for (const s of JSON.parse(m.data).screenshots) say((await fetch(BASE + s.src)).ok, 'store picture', s.src);
await open(p, 'home'); say(await vis('.strip .inst-btn') === 1, 'install visible on phone home'); await shot(p, 'inst-home');
await open(p, 'welcome'); say(await vis('#landing .inst-btn') === 1, 'install visible on the welcome page'); await shot(p, 'inst-welcome');
await open(p, 'settings'); say(await vis('.inst-card .inst-btn') === 1, 'install in settings');
await p.evaluate(() => { window.__install = null; }); await press('install app', '.inst-card'); await wait(400); say(/Install/.test(await p.$eval('.modal', (e) => e.innerText)) && (await p.$$('.inst-steps li')).length === 3, 'steps shown when the browser has no prompt'); await shot(p, 'inst-steps'); await press('^done$', '.modal'); await wait(400);
await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.asked = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); }); await press('install app', '.inst-card'); await wait(200); say(await p.evaluate(() => window.asked === true), 'uses the browser prompt when there is one');
await open(p, 'home'); await press('not now', '.strip'); await wait(200); say(await vis('.strip .inst-btn') === 0, 'can be put away'); await open(p, 'settings'); say(await vis('.inst-card') === 1, 'still in settings afterwards');
await p.evaluate(() => { dispatchEvent(new Event('appinstalled')); }); await wait(200); say((await p.$$('.inst-btn')).length === 0, 'gone once installed');
await p.evaluate(() => { localStorage.removeItem('deenora:installed'); localStorage.removeItem('deenora:installLater'); });
await open(p, 'reminders'); say(/Notifications/.test(await p.$eval('.push-card', (e) => e.innerText)), 'notification card'); await shot(p, 'rem-phone');
// The push handler, with a real message through the browser
await b.defaultBrowserContext().overridePermissions(BASE, ['notifications']);
await p.evaluate(async () => { await navigator.serviceWorker.ready; await (await caches.open('deenora-plan')).put('plan', new Response(JSON.stringify({ 100: [{ title: 'Asr', body: 'It is time to pray.', route: 'salah' }, { title: 'Evening adhkar', body: '', route: 'dhikr/evening' }] }))); });
await cdp.send('ServiceWorker.enable'); let reg; cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { reg = e.registrations.find((r) => !r.isDeleted)?.registrationId || reg; }); await cdp.send('ServiceWorker.disable'); await cdp.send('ServiceWorker.enable'); await wait(500);
const origin = new URL(BASE).origin, shown = () => p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => n.title + '>' + n.data.route).sort());
await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId: reg, data: '{"at":100}' }); let a = []; for (let i = 0; i < 30 && a.length < 2; i++) { await wait(300); a = await shown(); } say(a.join() === 'Asr>salah,Evening adhkar>dhikr/evening', 'closed-app signal shows the right reminders', a);
await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId: reg, data: '{"at":7}' }); await wait(700); say((await shown()).includes('DEENORA>home'), 'unknown time shows a general message');
const d = await b.newPage(); watch(d, errs); await d.setViewport({ width: 1366, height: 768 }); await d.goto(BASE + '#/home'); await wait(1200); say(!!(await d.$('.sidebar .inst-btn')) && await d.$eval('.sidebar .inst-btn', (e) => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight; }), 'install visible in the computer sidebar'); await shot(d, 'inst-desk');
await d.evaluate(() => { location.hash = '#/reminders'; }); await wait(900); await shot(d, 'rem-desk');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
