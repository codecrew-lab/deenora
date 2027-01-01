// Worldwide prayer times: city search, time zones, order of the day, Arctic days, Isha after midnight.
import { launch, watch, seed, open, wait } from './lib.mjs';
const CITIES = [['London','GB'],['New York','US'],['Sao Paulo','BR'],['Cape Town','ZA'],['Lagos','NG'],['Istanbul','TR'],['Kathmandu','NP'],['Kozhikode','IN'],['Tokyo','JP'],['Sydney','AU'],['Auckland','NZ'],['Honolulu','US'],['Reykjavik','IS'],['Tromso','NO']];
const b = await launch(), p = await b.newPage(), errs = []; watch(p, errs); await p.setViewport({ width: 1100, height: 900 });
await seed(p); let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
for (const [q, cc] of CITIES) {
  const r = await p.evaluate(async (q, cc) => {
    const geo = await import(new URL('assets/js/services/geo.js', document.baseURI)), pr = await import(new URL('assets/js/services/prayer.js', document.baseURI));
    const c = (await geo.searchCities(q)).find((x) => x.cc === cc); if (!c) return { fail: 'city not found' };
    window.DEENORA.update((s) => { s.location = c; });
    const O = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], out = { tz: c.tz, bad: [], polar: 0, late: 0 };
    for (const m of [3, 6, 9, 12]) { const mo = await pr.getMonth(2026, m); if (mo.source === 'device') out.bad.push('not from service'); if (mo.tz !== c.tz) out.bad.push('tz ' + mo.tz);
      for (const [k, d] of Object.entries(mo.days)) { if (pr.polarOn(k)) { out.polar++; continue; } const i = pr.instantsFor(k, d, c.tz), v = O.map((x) => i[x]); if (d.isha < d.maghrib) out.late++; if (!v.every((x, n) => !n || x > v[n - 1]) || v[5] - v[0] > 864e5) out.bad.push(k + ' ' + O.map((x) => d[x]).join(' ')); } }
    const s = await pr.getSchedule(); out.next = s.polar || s.next.key; if (!s.polar && s.next.at <= Date.now()) out.bad.push('next in the past');
    return out;
  }, q, cc).catch((e) => ({ fail: e.message }));
  say(!r.fail && !r.bad.length, q, JSON.stringify({ ...r, bad: r.bad?.slice(0, 3), nBad: r.bad?.length }));
}
await open(p, 'times'); await wait(1200);
say(/sun does not rise in Troms/.test(await p.$eval('#main', (e) => e.innerText)), 'Tromso shows the Arctic message');
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/tromso.png' });
// Pick a city with the real search box
await p.evaluate(() => [...document.querySelectorAll('#main button')].find((x) => /Troms/.test(x.innerText)).click()); await wait(400);
await p.type('.modal input[type=search]', 'Melbourne'); await wait(2500);
await p.evaluate(() => [...document.querySelectorAll('.modal .row')].find((x) => /Australia/.test(x.innerText)).click()); await wait(3500);
const txt = await p.$eval('#main', (e) => e.innerText); say(/Australia\/Melbourne/.test(txt) && /NEXT PRAYER/i.test(txt), 'city search box → Melbourne');
await p.reload(); await wait(2500); say(/Australia\/Melbourne/.test(await p.$eval('#main', (e) => e.innerText)), 'city kept after reload');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
