// Full-length pictures of the screens, side by side, for looking over the design. W=390|1280, SHOTS=<folder>, PART=n/2, PAUSE=1, THEME=pearl
import { launch, seed, open, wait, FULL } from './lib.mjs';
const b = await launch(), W = +(process.env.W || 390), phone = W < 900, S = process.env.SHOTS, [n, of] = (process.env.PART || '1/1').split('/').map(Number);
let R = 'home myday spiritual salah times quran duas dua/travel dhikr qibla ramadan learn learn/salah deeds wellness water exercise walking sleep mood growth habits tasks reading goals routines insights reminders settings search'.split(' ');
if (process.env.PAUSE) R = 'home myday spiritual wellness habits goals reading routines insights reminders settings'.split(' ');
R = R.slice(Math.ceil(R.length / of) * (n - 1), Math.ceil(R.length / of) * n);
const p = await b.newPage(); await p.setViewport({ width: W, height: phone ? 800 : 860, isMobile: phone, hasTouch: phone });
await seed(p, { ...FULL, prefs: { theme: process.env.THEME, pauseWorship: !!process.env.PAUSE } }); const pics = [];
for (const r of R) { await open(p, r); await wait(350); await p.addStyleTag({ content: '#bottom-nav{display:none!important}' }); pics.push([r, await p.screenshot({ fullPage: true, encoding: 'base64', type: 'jpeg', quality: 70 })]); }
const q = await b.newPage(), per = phone ? 5 : 3; await q.setViewport({ width: phone ? 1950 : 1950, height: 800 });
for (let i = 0; i < pics.length; i += per) { await q.setContent(`<body style="margin:0;background:#fff;display:flex;gap:10px;align-items:flex-start;font:20px sans-serif">${pics.slice(i, i + per).map(([r, x]) => `<div style="flex:1;max-width:${phone ? 382 : 643}px;max-height:${phone ? 1900 : 1500}px;overflow:hidden"><b>${r}</b><img style="width:100%;display:block" src="data:image/jpeg;base64,${x}"></div>`).join('')}`, { waitUntil: 'load' }); await q.screenshot({ path: `${S}/sheet-${W}${process.env.PAUSE ? '-pause' : ''}${process.env.THEME || ''}-${n}-${i / per}.jpg`, fullPage: true, type: 'jpeg', quality: 80 }); }
await b.close();
