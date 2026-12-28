// Home page order and alignment, for a new user, an old saved order, a user's own order, and menstruation mode.
import { launch, watch, seed, open, wait } from './lib.mjs';
const b = await launch(), errs = []; let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const p = await b.newPage(); watch(p, errs); const NAME = { profile: { name: 'Abdurrahmanibnmuhammadalfarsi', gender: 'female' } };
const titles = () => p.$$eval('.dash > *', (xs) => xs.map((e) => (e.querySelector('.card-title h2, .eyebrow, .paused-card h2, .empty h2') || e).innerText.toLowerCase()));
const WANT = 'next prayer,today’s prayers,quran,dua of the day,today’s tasks,water';
for (const [w, hh] of [[360, 780], [820, 1180], [1366, 768], [1920, 1080]]) {
  await p.setViewport({ width: w, height: hh, isMobile: w < 900, hasTouch: w < 900 }); await seed(p, NAME); await open(p, 'home'); await wait(500);
  const r = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), g = q('.dash'), st = document.querySelector('.strip')?.getBoundingClientRect(), o = [], rows = {};
    for (const e of document.querySelectorAll('.dash > *')) { const c = e.getBoundingClientRect(); (rows[Math.round(c.top)] ||= []).push([e, c]); }
    for (const row of Object.values(rows)) { if (Math.abs(row[0][1].left - g.left) > 2 || Math.abs(row.at(-1)[1].right - g.right) > 2) o.push('row not full width'); if (new Set(row.map((x) => Math.round(x[1].height))).size > 1) o.push('uneven heights');
      const ts = row.map((x) => x[0].querySelector('.card-title h2')).filter(Boolean).map((t) => { const c = t.getBoundingClientRect(); return c.top + c.height / 2; }); if (ts.length > 1 && Math.max(...ts) - Math.min(...ts) > 1.5) o.push('titles not level'); }
    if (st && st.width && (Math.abs(st.left - g.left) > 2 || Math.abs(st.right - g.right) > 2)) o.push('top bar not in line with cards'); if (document.documentElement.scrollWidth > innerWidth) o.push('sideways scroll'); const cu = q('.home-custom'); if (cu.right > g.right + 1 || cu.width < 40) o.push('customise button'); return o; });
  say(!r.length && (await titles()).join() === WANT, w + 'px in order and lined up', r);
}
await p.evaluate(() => document.querySelector('.home-foot .btn[href]').click()); await wait(900); say(/#\/quran\/1/.test(p.url()), 'start reading opens the Quran');
await seed(p, { prefs: { dashboard: 'next,today,lifestyle,water,move,sleep,mood,habits,tasks,goals,quran,dhikr,dua,week,quick'.split(',') } }); await open(p, 'home'); say((await titles()).join() === WANT, 'untouched old order moves to the new one');
await seed(p, { prefs: { dashboard: 'water,next,today,lifestyle,move,sleep,mood,habits,tasks,goals,quran,dhikr,dua,week,quick'.split(',') } }); await open(p, 'home'); say((await titles())[0] === 'water', "a user's own order is kept");
await seed(p, { ...NAME, prefs: { pauseWorship: true } }); await open(p, 'home'); say((await titles()).join() === 'prayer, quran, duas and dhikr are disabled,today’s tasks,water', 'menstruation mode stays tidy');
await p.evaluate(() => [...document.querySelectorAll('.dash button')].find((e) => /Add a task/.test(e.innerText)).click()); await wait(400); say(!!(await p.$('.modal')), 'add a task opens');
say(!errs.length, 'no page errors', errs); console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exitCode = bad ? 1 : 0;
