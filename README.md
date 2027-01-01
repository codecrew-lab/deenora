# DEENORA

*A quieter space for a stronger connection with Allah.*

A free web app built around four things: **Salah, Dhikr, Al-Quran and Hifz**. No adverts, no paid parts, no account needed, no location tracking. It installs on a phone or computer and keeps working without a connection.

| | |
|---|---|
| Live | https://codecrew-lab.github.io/deenora/ |
| What is finished, tested and missing | [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) |
| Running and publishing it | [docs/SETUP.md](docs/SETUP.md) |
| Where the religious content comes from, and licences | [docs/SOURCES.md](docs/SOURCES.md) |
| What it cannot do | [docs/LIMITATIONS.md](docs/LIMITATIONS.md) |

## Start it

```
node tools/preview-server.mjs
```

Then open http://127.0.0.1:5620/. There is nothing to build or install: it is plain HTML, CSS and JavaScript modules.

## How it is arranged

| Folder | What is in it |
|---|---|
| `assets/js/core` | Storage, routing, time and dates, interface pieces, menstruation mode |
| `assets/js/services` | Prayer times, Quran text, recitation, Hifz, reminders, sync, search |
| `assets/js/views` | One file for each screen |
| `assets/js/data` | Duas, adhkar, voluntary prayers, articles |
| `assets/quran` | The Quran text, page and juz tables, tajweed positions |
| `supabase` | Optional account, sync and closed-app reminders |
| `tests`, `tools` | Checks in a real browser; scripts that make the tables, pictures and offline list |

Personal records live in IndexedDB on the device. They leave it only if the user signs in to sync.

**Never edit `assets/quran/quran-uthmani.txt`.** The app compares its fingerprint before showing it and refuses a changed copy.
