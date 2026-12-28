# Status

## Tested in a browser
- Every button on every screen (up to 70 a screen) and every internal link, with records in place (`tests/buttons.mjs`)
- Text contrast in both themes on phone width (`tests/readable.mjs`)
- Two-device sync against a stand-in server: offline edits, deletions, counts, sudden close (`tests/sync.mjs`)
- Every screen at 1366, 768 and 360 px wide; home page order and alignment at 360, 820, 1366 and 1920 px
- All 6,236 Quran verses match the Tanzil text and quran.com exactly. The app refuses a damaged copy
- The reading room: nothing but the Quran on screen, tools on tap, held-back reminders (`tests/reader.mjs`)
- All 109 duas show Arabic wherever they appear; the 32 Quranic ones equal the verified Quran text (`tests/duas.mjs`)
- Quran book mode, page starts (604) and juz starts (30), English-only translations, the reading question
- Prayer times in 14 cities, four months each: order, time zone, Isha after midnight, Arctic days
- Gender step, menstruation mode, recording, undo, reload, offline opening
- Live Hijri calendar (Saudi, through AlAdhan), local Ramadan and Eid dates
- The Wi-Fi phone preview (`HOST=0.0.0.0`, `tests/phone.mjs`): every screen over plain http, app files only
- Install: Chrome reports no installability errors; browser prompt and written steps
- Closed-app reminders: a real one delivered to desktop Chrome with DEENORA closed; strangers cannot read or trigger anything (`tests/push.mjs`, `tests/pushsafe.mjs`)

## Not verified yet: do before public launch
- The 77 non-Quranic duas and the dhikr list: Arabic wording, hadith numbers and gradings were not checked against the books. A qualified person should review them
- Knowledge articles: references not checked by a scholar
- Sign-up with a real email address and sync on the live database (the live service answers and refuses strangers)
- Push delivery to a real phone, installing on a real phone, and the compass on a real phone

## Closed-app reminders
Live on Supabase: `supabase/migrations/0002_push.sql` and `supabase/functions/push-send`. The server holds only times and the browser's delivery address. Planned 14 days ahead, so DEENORA must be opened at least once in that time.

To deploy again from scratch: make a VAPID key pair, save it as the function secrets `VAPID_PUBLIC` and `VAPID_PRIVATE`, deploy `push-send` with JWT checking off (it checks its own key), run the migration, then put the public key in `PUSH_KEY`.

## Limits
- iPhone and iPad allow notifications only after DEENORA is installed on the home screen
- A phone that is switched off or offline cannot receive a reminder; one more than 15 minutes late is dropped
- The live Hijri calendar follows Saudi Arabia only
- Days not recorded during menstruation mode end a prayer streak, because no dates are stored
