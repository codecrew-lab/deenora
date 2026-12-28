# Status

## Tested in a browser
- Every screen at 1366 and 360 px wide after the latest changes; 768 px before the install and notification work
- All 6,236 Quran verses match the Tanzil text and quran.com exactly. The app refuses a damaged copy
- Quran book mode, page starts (604) and juz starts (30), English-only translations, the reading question
- Prayer times in 14 cities, four months each: order, time zone, Isha after midnight, Arctic days
- Gender step, menstruation mode, recording, undo, reload, offline opening
- Live Hijri calendar (Saudi, through AlAdhan), local Ramadan and Eid dates
- Install: Chrome reports no installability errors; browser prompt and written steps
- The push signal handler in the service worker, using simulated messages

## Not verified yet: do before public launch
- The 77 non-Quranic duas and the dhikr list: Arabic wording, hadith numbers and gradings were not checked against the books. A qualified person should review them
- Knowledge articles: references not checked by a scholar
- Sign-up and sync against the live database
- Push delivery to a real phone, and the compass on a real phone

## Closed-app reminders
Written but not deployed: `supabase/migrations/0002_push.sql` and `supabase/functions/push-send`. While `PUSH_KEY` in `assets/js/services/config.js` is empty, reminders work only while DEENORA is open and the app says so.

To deploy: make a VAPID key pair, save it as the function secrets `VAPID_PUBLIC` and `VAPID_PRIVATE`, deploy `push-send` with JWT checking off (it checks its own key), run the migration, then put the public key in `PUSH_KEY`.

## Limits
- iPhone and iPad allow notifications only after DEENORA is installed on the home screen
- A phone that is switched off or offline cannot receive a reminder; one more than 15 minutes late is dropped
- The live Hijri calendar follows Saudi Arabia only
- Days not recorded during menstruation mode end a prayer streak, because no dates are stored
