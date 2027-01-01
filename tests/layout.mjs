// Order on every screen: each row of boxes reaches both edges, and boxes in a row share one height.
import { launch, seed, open, wait, ROUTES } from './lib.mjs';
const b = await launch(); let bad = 0; const W = (process.env.W || '1366,820,390').split(',').map(Number);
for (const w of W) { const p = await b.newPage(); await p.setViewport({ width: w, height: 900, isMobile: w < 900, hasTouch: w < 900 }); await seed(p, { profile: { name: '', gender: 'female' } });
  for (const r of ROUTES.filter((x) => !/book|quran\/|search/.test(x))) { await open(p, r); await wait(250);
    const out = await p.evaluate(() => { const o = []; for (const g of document.querySelectorAll('#main .g2, #main .g3, #main .dash, #main .hub-grid, #main .cat-grid, #main .juz-grid')) { if (!g.offsetParent || g.closest('.card') || (g.matches('.dk-grid') && innerWidth > 900)) continue; /* the tasbih fills two rows there */ const G = g.getBoundingClientRect(), rows = new Map(); for (const c of g.children) { const q = c.getBoundingClientRect(); if (!q.height) continue; const k = [...rows.keys()].find((y) => Math.abs(y - q.top) < 3) ?? q.top; (rows.get(k) || rows.set(k, []).get(k)).push(q); }
      for (const [, x] of rows) { const n = g.className + ' “' + (document.elementFromPoint(0, 0) && g.innerText.trim().slice(0, 18).replace(/\n/g, ' ')) + '”'; if (Math.abs(Math.max(...x.map((q) => q.right)) - G.right) > 3 || Math.abs(Math.min(...x.map((q) => q.left)) - G.left) > 3) o.push('gap in ' + n); const hs = x.map((q) => q.height); if (Math.max(...hs) - Math.min(...hs) > 3 && !g.querySelector(':scope > details')) o.push('uneven ' + n); } } return [...new Set(o)]; });
    if (out.length) { bad++; console.log(w, r, out.join(' | ')); } }
  await p.close(); }
console.log(bad ? bad + ' to fix' : 'all rows in order'); await b.close(); process.exitCode = bad ? 1 : 0;
