// The Quran text DEENORA holds (what is on screen is compared in reader.mjs), against the Quran Foundation's text (quran.com). Only leading/trailing spaces are ignored.
import { launch, watch, seed, open, wait } from './lib.mjs';
const get = async (u) => (await fetch(u)).json();
const [qc, en] = await Promise.all([get('https://api.quran.com/api/v4/quran/verses/uthmani'), get('https://api.alquran.cloud/v1/quran/en.sahih')]);
const ref = Object.fromEntries(qc.verses.map((v) => [v.verse_key, v.text_uthmani.trim()]));
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); await p.setViewport({ width: 1366, height: 860 }); await seed(p);
const r = await p.evaluate(async (ref) => { const Q = await import(new URL('assets/js/services/quran.js', document.baseURI)), m = await Q.arabic(), diff = []; let bas = 0;
  for (const [k, raw] of m) { const [s, a] = k.split(':').map(Number), x = Q.splitBasmala(s, a, raw); if (x.basmala) { bas++; if (x.basmala + ' ' + x.text !== raw) diff.push('changed ' + k); } if (x.text.trim() !== ref[k]) diff.push(k + ' | ' + x.text + ' | ' + ref[k]); }
  return { n: m.size, bas, diff: diff.length, first: diff.slice(0, 5) }; }, ref);
say(r.n === 6236 && r.bas === 112 && r.diff === 0, 'all verses identical to quran.com', JSON.stringify(r));
const flat = en.data.surahs.flatMap((s) => s.ayahs.map((a) => ({ k: `${s.number}:${a.numberInSurah}`, g: a.number }))); say(flat.length === 6236 && flat.every((a, i) => a.g === i + 1 && ref[a.k]), 'verse numbering (used for recitation) is continuous');
// A damaged copy must never be shown
await p.setRequestInterception(true); p.on('request', (q) => (/quran-uthmani\.txt/.test(q.url()) ? q.respond({ status: 200, contentType: 'text/plain', body: '1|1|damaged' }) : q.continue())); await p.setBypassServiceWorker(true); await p.reload(); await wait(1500); await open(p, 'quran/112'); await wait(1200);
say(!(await p.$('.v')) && /not loaded/i.test(await p.$eval('#main', (e) => e.innerText)), 'a damaged text file is refused'); await p.setRequestInterception(false);
const real = errs.filter((e) => !/failed its check/.test(e)); say(!real.length && errs.length > real.length, 'no page errors, and the refusal is logged', real); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
