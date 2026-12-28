// Draws assets/img/share.jpg, the picture shown when a DEENORA link is sent. Needs the preview server and Chrome (see tests/lib.mjs).
import { launch, seed, open, wait, FULL, BASE } from '../tests/lib.mjs';
const b = await launch(), p = await b.newPage();
await p.setViewport({ width: 390, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await seed(p, { ...FULL, profile: { name: '', gender: '' }, quran: undefined }); await p.evaluate(() => { localStorage.setItem('deenora:installLater', Date.now()); localStorage.setItem('deenora:bellLater', Date.now()); });
await open(p, 'home'); await p.reload(); await wait(2500); await p.addStyleTag({ content: '#strip{display:none!important}' }); const shot = await p.screenshot({ encoding: 'base64' });
await p.setViewport({ width: 1200, height: 800 }); await open(p, 'welcome'); await wait(3500); const [art, mark] = await p.evaluate(() => [document.querySelector('.arch-svg').outerHTML, document.querySelector('.wordmark').outerHTML]);
await p.setViewport({ width: 1200, height: 630 });
await p.evaluate(({ art, mark, shot }) => {
  document.body.className = ''; document.body.innerHTML = `<style>
  body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:radial-gradient(900px 620px at 82% 40%,#5a3850 0,#2f1f2e 48%,#160F17 100%)!important;color:#FFF5F7}
  .lat{position:absolute;inset:0;background:url(assets/img/lattice.svg) 0 0/120px;opacity:.5;-webkit-mask:linear-gradient(90deg,transparent,#000)}
  .t{position:absolute;left:72px;top:0;height:630px;width:600px;display:flex;flex-direction:column;justify-content:center}
  .t .wordmark{transform:scale(1.7);transform-origin:left;margin-bottom:46px}
  .t h1{font:400 76px/1.06 Fraunces,serif;letter-spacing:-.02em;margin:0 0 26px} .t p{font:400 29px/1.4 Inter,sans-serif;color:#dccdd6;margin:0 0 34px}
  .t span.pill{align-self:flex-start;font:600 25px Inter,sans-serif;color:#2A1220;background:linear-gradient(160deg,#F7D3E0,#E9A9C0);padding:15px 30px;border-radius:99px;box-shadow:0 10px 40px rgba(233,169,192,.35)}
  .a{position:absolute;left:585px;top:-6px;width:630px} .a svg{position:static!important;transform:none!important;width:630px!important;height:806px!important;max-width:none!important;display:block} .a svg *{animation:none!important;stroke-dashoffset:0!important}
  .ph{position:absolute;left:752px;top:150px;width:278px;height:570px;border-radius:44px;padding:9px;background:linear-gradient(150deg,#fff5f7aa,#8e6a86 40%,#d9bda9);box-shadow:0 30px 90px #0009} .ph img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:36px;display:block}
  </style><div class="lat"></div><div class="a">${art}</div><div class="ph"><img src="data:image/png;base64,${shot}"></div><div class="t">${mark}<h1>Your faith, beautifully connected.</h1><p>Prayer times, Quran, duas and dhikr<br>in one calm place.</p><span class="pill">Free for everyone</span></div>`; }, { art, mark, shot });
await wait(900); await p.screenshot({ path: 'assets/img/share.jpg', type: 'jpeg', quality: 88 }); await b.close(); console.log('done');
