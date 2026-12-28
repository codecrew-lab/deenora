// Every verse DEENORA shows, against the Quran Foundation's text (quran.com). Only leading/trailing spaces are ignored.
import { launch, watch, seed, open, wait } from './lib.mjs';
const get = async (u) => (await fetch(u)).json();
const [qc, en] = await Promise.all([get('https://api.quran.com/api/v4/quran/verses/uthmani'), get('https://api.alquran.cloud/v1/quran/en.sahih')]);
const ref = Object.fromEntries(qc.verses.map((v) => [v.verse_key, v.text_uthmani.trim()]));
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 1366, height: 860 }); await seed(p);
const r = await p.evaluate(async (ref) => { const Q = await import('/assets/js/services/quran.js'), m = await Q.arabic(), diff = []; let bas = 0;
  for (const [k, raw] of m) { const [s, a] = k.split(':').map(Number), x = Q.splitBasmala(s, a, raw); if (x.basmala) { bas++; if (x.basmala + ' ' + x.text !== raw) diff.push('changed ' + k); } if (x.text.trim() !== ref[k]) diff.push(k + ' | ' + x.text + ' | ' + ref[k]); }
  return { n: m.size, bas, diff: diff.length, first: diff.slice(0, 5) }; }, ref);
say(r.n === 6236 && r.bas === 112 && r.diff === 0, 'all verses identical to quran.com', JSON.stringify(r));
const flat = en.data.surahs.flatMap((s) => s.ayahs.map((a) => ({ k: `${s.number}:${a.numberInSurah}`, g: a.number }))); say(flat.length === 6236 && flat.every((a, i) => a.g === i + 1 && ref[a.k]), 'verse numbering (used for recitation) is continuous');
// What is on screen: surah reader, juz reader, book pages
const E = Object.fromEntries(en.data.surahs.flatMap((s) => s.ayahs.map((a) => [`${s.number}:${a.numberInSurah}`, a.text]))), clean = (s) => s.replace(/\s+/g, ' ').trim();
for (const u of ['quran/1', 'quran/9', 'quran/36', 'quran/112', 'quran/juz/30']) { await open(p, u); await wait(700); const v = await p.$$eval('.ayah', (x) => x.map((e) => [e.id.slice(1).replace('-', ':'), (() => { const x = e.querySelector('.quran-ar').cloneNode(true); x.querySelector('.end').remove(); return x.textContent; })(), e.querySelector('.tr').textContent])); say(v.length > 3 && v.every(([k, a, t]) => a.trim() === ref[k] && t === E[k]), 'on screen', u, v.length); }
for (const n of [1, 2, 50, 187, 255, 377, 604]) { await open(p, 'quran/book/' + n); await p.waitForFunction((n) => document.querySelector('.sheet footer')?.innerText === String(n), { timeout: 15000 }, n).catch(() => {}); await wait(900); const v = await p.evaluate(() => { const g = (c) => [...document.querySelectorAll('.sheet:not(.leaf) .' + c)].map((e) => { const x = e.cloneNode(true); x.querySelectorAll('.end,sup').forEach((y) => y.remove()); return [+e.dataset.g, x.textContent]; }); return { ar: g('v-ar'), en: g('v-en') }; }); say(v.ar.length && v.ar.length === v.en.length && v.ar.every(([g, t]) => t.trim() === ref[flat[g - 1].k]) && v.en.every(([g, t]) => clean(t) === clean(E[flat[g - 1].k])), 'book page', n, v.ar.length); }
// A damaged copy must never be shown
await p.setRequestInterception(true); p.on('request', (q) => (/quran-uthmani\.txt/.test(q.url()) ? q.respond({ status: 200, contentType: 'text/plain', body: '1|1|damaged' }) : q.continue())); await p.setBypassServiceWorker(true); await p.reload(); await wait(1500); await open(p, 'quran/112'); await wait(1200);
say(!(await p.$('.ayah')) && /not loaded/i.test(await p.$eval('#main', (e) => e.innerText)), 'a damaged text file is refused'); await p.setRequestInterception(false);
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
