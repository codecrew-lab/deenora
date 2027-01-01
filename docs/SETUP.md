# Setup and deployment

## On your computer
1. Install Node.js 20 or later. Nothing else is needed to run DEENORA.
2. `node tools/preview-server.mjs`, then open http://127.0.0.1:5620/
3. To see it on a phone on the same Wi-Fi: `HOST=<this computer's address> PORT=5621 node tools/preview-server.mjs`, then open that address on the phone. Installing, notifications and downloads need https, so they work only on the live site or on the computer itself.

After adding, removing or renaming a file, run `node tools/precache.mjs`. It lists the files kept for offline use.

## Tests
They need Google Chrome and `puppeteer-core`. Put the path of a `package.json` beside an installed `puppeteer-core` in `tests/.puppeteer-from`. Start the preview server, then run any file: `node tests/app.mjs`.

| Test | Checks |
|---|---|
| `reader`, `quran` | Every ayah against the verified text and quran.com; the reader, recitation, tafsir |
| `app` | Recording prayers, dhikr, Hifz; export and import; first visit |
| `offline` | Old records moving over; real downloads; use with no connection |
| `pause` | Menstruation mode |
| `duas`, `hijri`, `world` | Arabic in every dua; moon sighting; prayer times in 14 cities |
| `screens`, `layout`, `readable` | Every screen at three widths (`W=360`, `THEME=dark`, `EMPTY=1`); text contrast |
| `install`, `push`, `pushsafe`, `safety`, `sync`, `phone` | Installing, reminders, security, sync between devices, Wi-Fi preview |

## Publishing
The site is served by GitHub Pages from `main`. **Anything pushed to `main` is live within a few minutes.** Work on a branch and merge when it is ready. Any host that serves plain files over https also works; change the addresses in `index.html` (`og:url`, `og:image`, `canonical`) to match.

## Optional: accounts, sync and closed-app reminders
DEENORA works fully without these. To set them up again from nothing:
1. Create a Supabase project and run the files in `supabase/migrations` in order.
2. Put the project address and the *publishable* key in `assets/js/services/config.js`, and the address in the `connect-src` rule in `index.html`.
3. Make a VAPID key pair. Save it as the function secrets `VAPID_PUBLIC` and `VAPID_PRIVATE`, and put the public half in `PUSH_KEY` in `config.js`.
4. Deploy `supabase/functions/push-send` with JWT checking off (it checks its own key).

Never put a service key, private key or access token in this project.
