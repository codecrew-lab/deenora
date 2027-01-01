// Draws every picture of DEENORA from the app itself: icons, the picture shown when a link is sent, and the install screenshots.
// Needs the preview server and Chrome (see tests/lib.mjs).
import fs from 'node:fs';
import { launch, seed, open, wait, FULL } from '../tests/lib.mjs';
let b = await launch(); const svg = fs.readFileSync('assets/img/icon.svg', 'utf8');
let p = await b.newPage();
const draw = async (file, size, art) => { await p.setViewport({ width: size, height: size }); await p.setContent(`<style>body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${art}`); await p.screenshot({ path: 'assets/img/' + file, omitBackground: true }); };
for (const n of [192, 512]) await draw(`icon-${n}.png`, n, svg);
await draw('apple-touch-icon.png', 180, svg.replace(' rx="112"', '')); // the phone rounds the corners itself
await draw('icon-maskable-512.png', 512, svg.replace(' rx="112"', '').replace('translate(64 64) scale(8)', 'translate(112 112) scale(6)'));
await draw('badge-96.png', 96, svg.replace(/<rect[^>]*>/, '').replace('translate(64 64) scale(8)', 'translate(-32 0) scale(12)').replace(/stroke="#\w+"/g, 'stroke="#fff"').replace('#B99A61', '#fff')); // one colour: Android tints it

const day = new Date().toISOString().slice(0, 10), clean = { ...FULL, profile: { name: '', gender: '' }, prefs: { theme: 'light', jamaah: false }, prayers: { [day]: { fajr: { s: 'done' } } } };
const quiet = () => p.evaluate(() => { localStorage.setItem('deenora:installLater', Date.now()); localStorage.setItem('deenora:bellLater', Date.now()); });
await b.close(); b = await launch(); p = await b.newPage(); // its own browser: after hand-drawn pages the app could hang
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await seed(p, clean); await quiet();
const snap = async (r, file) => { console.log(r); await open(p, r); await wait(1800); return p.screenshot(file ? { path: file, type: 'jpeg', quality: 86 } : { encoding: 'base64' }); };
await snap('home'); await p.reload(); await wait(1500); await snap('home', 'shots/home.jpg'); await snap('dhikr/morning', 'shots/dhikr.jpg'); await snap('quran/2?a=255', 'shots/quran.jpg'); const phone = await snap('quran/1');
await p.evaluate(() => localStorage.removeItem('deenora:reading')); await p.setViewport({ width: 1280, height: 800 }); await p.reload(); await wait(1000); await p.evaluate(() => localStorage.removeItem('deenora:reading')); await snap('home'); await p.evaluate(() => document.querySelector('.overlay')?.remove()); await snap('home', 'shots/wide.jpg');

await p.setViewport({ width: 1200, height: 630 });
await p.evaluate(({ phone, mark }) => {
  document.body.className = ''; document.body.innerHTML = `<style>
  body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#F5F0E5!important;color:#242A25}
  .r{position:absolute;right:0;top:0;width:470px;height:630px;background:#17372F}
  .t{position:absolute;left:76px;top:0;height:630px;width:590px;display:flex;flex-direction:column;justify-content:center}
  .n{display:flex;align-items:center;gap:18px;font:400 34px Fraunces,serif;letter-spacing:.2em;color:#17372F;margin-bottom:44px} .n svg{width:62px;height:62px}
  h1{font:400 58px/1.12 Fraunces,serif;letter-spacing:-.015em;margin:0 0 30px;color:#17372F} .p{font:500 27px Inter,sans-serif;color:#7d6334;margin:0 0 14px} .f{font:400 24px Inter,sans-serif;color:#5b5c53;margin:0}
  .ph{position:absolute;right:92px;top:62px;width:286px;height:620px;border-radius:42px;padding:8px;background:#B99A61} .ph img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:35px;display:block}
  </style><div class="r"></div><div class="ph"><img src="data:image/png;base64,${phone}"></div><div class="t"><div class="n">${mark}DEENORA</div><h1>A quieter space for a stronger connection with Allah.</h1><p class="p">Salah · Dhikr · Al-Quran · Hifz</p><p class="f">Free for everyone. No adverts.</p></div>`; }, { phone, mark: svg });
await wait(900); await p.screenshot({ path: 'assets/img/share.jpg', type: 'jpeg', quality: 88 }); await b.close(); console.log('done');
