# Development status

Updated 1 January 2027. The rebuild is on the branch `quiet-space`. It is **not live**: the live site still shows the earlier version.

## Completed
- **Home:** greeting, dates, city, next prayer and countdown, five prayers, adhkar shortcuts, continue reading, today's revision, short summary
- **Salah:** worldwide times, method, Asr school, minute adjustments, recording with notes and undo, optional congregation, history and month view, seven groups of voluntary prayers with references, qada, Qibla, Ramadan, learning articles
- **Dhikr:** morning, evening, after-Salah and bedtime sets, tasbih, own dhikr, full-screen mode, history, 109 duas
- **Al-Quran:** one continuous text-only reader with page bands, numbered ayahs, tajweed colours, two other views with English, contents, search, bookmarks, notes, word meanings, Arabic tafsir, recitation by seven reciters with repeat, auto scroll, planner, "how much did you read"
- **Hifz:** student and hafiz paths, strength of each ayah, plans, hiding words, tests, mistakes, activity
- **Shared:** IndexedDB, downloads, offline use, install, closed-app reminders, optional account and sync, export and import, light and dark, menstruation mode

## Incomplete
- English tafsir, and audio for the adhkar: no clearly licensed source found
- Review of the religious content by a qualified scholar, and of the tajweed colours by a teacher

## Removed from the earlier version, and why
Water, exercise, walking, sleep, mood, journal, habits, tasks, goals, routines, reading list, insights, good deeds and charity pages were removed, because the brief limits DEENORA to four pillars. The Quran "book mode" was replaced by the new reader. **Records people already made in those pages are kept** and are included in the export. The old code is in the history of `main`.

## Current errors
None known.

## Credentials needed
None to run it. Accounts and closed-app reminders use the existing Supabase project; its private keys are stored there, not here.

## Content sources
[docs/SOURCES.md](docs/SOURCES.md)

## Test results, 1 January 2027, in Chrome on Windows
| Check | Result |
|---|---|
| Quran text: 6,236 ayahs against quran.com, and as drawn on screen | Pass |
| Reader, recitation, tafsir, auto scroll, reading question | Pass |
| Recording in Salah, Dhikr and Hifz; export and import; kept after reload | Pass |
| Old records move to IndexedDB; a surah downloads and plays offline | Pass |
| Menstruation mode: 19 religious addresses blocked, no reminders, everything returns | Pass |
| 25 screens at 360, 768 and 1366 px; dark theme at 768 px; empty app at 360 px | Pass |
| Text contrast in light and dark | Pass |
| Prayer times in 14 cities; moon sighting; Arabic in all 109 duas | Pass |
| Sync between two devices, against a stand-in server | Pass |
| A real closed-app reminder | Arrived 1.8 s after its minute |
| Security: page rules, strangers refused by the live server | Pass |

**Not tested:** a real iPhone or Android phone (installing, reminders, compass), Safari and Firefox, sign-up with a real email address, a screen reader used by a person.

## Next steps
1. Try it on a real phone, then merge `quiet-space` into `main` to publish
2. Have the religious content reviewed
3. Ask Google to review the Safe Browsing warning on codecrew-lab.github.io, or move to DEENORA's own address
