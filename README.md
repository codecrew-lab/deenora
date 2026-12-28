# DEENORA

A free Muslim lifestyle web app: worldwide prayer times, Quran (reader and book mode), duas, dhikr, Qibla, Ramadan, and private wellness and growth tools. No adverts, no plans, no location tracking.

Static HTML, CSS and JavaScript modules. No build step.

- Live: https://codecrew-lab.github.io/deenora/
- Preview: `node tools/preview-server.mjs`, then open http://127.0.0.1:5620/
- After adding or removing files: `node tools/precache.mjs`
- Tests (need Chrome and puppeteer-core): the files in `tests/`; `W=360` picks a width for `screens.mjs` and `layout.mjs`
- Accounts and sync are optional and use Supabase: `supabase/migrations/`

What has and has not been checked: [docs/status.md](docs/status.md)

Services: AlAdhan (prayer times), Tanzil (Quran text), Al Quran Cloud (translation, recitation), Open-Meteo (city search).
