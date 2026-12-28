// Real delivery with DEENORA closed: live server, real push service. Takes up to 2.5 minutes because the sender runs once a minute.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { puppeteer, watch, seed, open, wait, BASE } from './lib.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dnpush-')), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: process.env.HEADED ? false : 'new', userDataDir: dir, ignoreDefaultArgs: ['--disable-background-networking'], args: ['--no-first-run'] });
try {
  const keep = await b.newPage(); const p = await b.newPage(); watch(p, errs);
  await b.defaultBrowserContext().overridePermissions(BASE, ['notifications']); await seed(p); await open(p, 'reminders');
  const press = (re) => p.evaluate((s) => { const x = [...document.querySelectorAll('.push-card button')].find((e) => new RegExp(s, 'i').test(e.innerText)); if (!x) throw new Error('no button ' + s); x.click(); }, re);
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('deenora:push') || '{}'));
  await p.evaluate(() => window.DEENORA.update((s) => { s.reminders.prayer = true; }));
  const t1 = Date.now(); await press('turn on'); for (let i = 0; i < 120 && !(await saved()).ok; i++) await wait(500);
  const s = await saved(); say(s.ok, `subscribed and saved on the server after ${Math.round((Date.now() - t1) / 1000)} s`, JSON.stringify(s).slice(0, 80)); if (!s.ok) { console.log(await p.evaluate(async () => { try { const r = await navigator.serviceWorker.ready; const c = await import('./assets/js/services/config.js'); await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: c.PUSH_KEY }); return 'subscribe works'; } catch (e) { return String(e); } })); throw new Error('stopped'); }
  say(/even when DEENORA is closed/.test(await p.$eval('.push-card', (e) => e.innerText)), 'page says reminders arrive when closed');
  say(await p.evaluate(async () => Object.values(await (await (await caches.open('deenora-plan')).match('plan')).json()).flat().filter((x) => x.route === 'salah').length) >= 60, 'two weeks of prayers planned');
  await press('test'); await wait(1500); say(await p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).some((n) => n.title === 'This is a test reminder')), 'the first test shows at once'); await wait(2500); await p.close(); const t0 = Date.now(); let got = [], late = null;
  while (!got.length && Date.now() - t0 < 140000) { await wait(4000); const w = b.targets().find((t) => t.type() === 'service_worker' && t.url().startsWith(BASE)); if (w) { const r = await (await w.worker()).evaluate(async () => (await self.registration.getNotifications()).filter((n) => /^deenora-\d+-/.test(n.tag)).map((n) => [n.title, n.timestamp - n.tag.split('-')[1] * 60000])).catch(() => []); got = r.map((x) => x[0]); late = r[0]?.[1]; } }
  say(got.includes('Reminders are working') && late < 20000, `${(late / 1000).toFixed(1)} s after its set minute; ` + `arrived with DEENORA closed after ${Math.round((Date.now() - t0) / 1000)} s`, got);
  const q = await b.newPage(); await q.goto(BASE + '#/reminders'); await wait(1500); await q.evaluate(() => [...document.querySelectorAll('.push-card button')].find((e) => /turn off/i.test(e.innerText)).click()); await wait(2500);
  say(await q.evaluate(async () => !(await (await navigator.serviceWorker.ready).pushManager.getSubscription()) && !JSON.parse(localStorage.getItem('deenora:push')).on), 'turned off and removed'); say(!errs.length, 'no page errors', errs);
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* still locked by Chrome */ } }
console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
