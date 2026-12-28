# DEENORA

A free Muslim lifestyle web app: worldwide prayer times, Quran (reader and book mode), duas, dhikr, Qibla, Ramadan, and private wellness and growth tools. No adverts, no plans, no location tracking.

Static HTML, CSS and JavaScript modules. No build step.

- Preview: `node tools/preview-server.mjs`, then open http://127.0.0.1:5620/
- After adding or removing files: `node tools/precache.mjs`
- Tests (need Chrome and puppeteer-core): `tests/screens.mjs`, `tests/world.mjs`, `tests/book.mjs`, `tests/flows.mjs`, `tests/hijri.mjs`
- Accounts and sync are optional and use Supabase: `supabase/migrations/`

What has and has not been checked: [docs/status.md](docs/status.md)

Services: AlAdhan (prayer times), Al Quran Cloud (Quran text, translation, recitation), Open-Meteo (city search).
