// DEENORA state + persistence. Everything personal lives on this device, in IndexedDB (core/db.js),
// unless the user signs in to sync (see services/sync.js). If the app closes in the middle of a save, the newest copy waits in
// localStorage ("journal") and is taken over on the next start; that is also how records from older versions move across.
import { dbRead, dbWrite, dbReady } from './db.js';

const KEY = 'deenora:v1', LOOK = 'deenora:look';
const listeners = new Set();

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
function defaults() {
  return {
    version: 1,
    onboarded: false,
    profile: { name: '', gender: '' }, // gender: '' not asked yet | female | male | none (prefer not to say)
    prefs: {
      lang: 'en', theme: 'auto', adjust: {}, // adjust: prayer -> minutes
      reciter: 'ar.alafasy', quranView: 'pages', tajweed: true, wordTap: true, scrollSpeed: 2, tafsir: 'ar.muyassar', awake: true,
      adhkar: { tl: true, en: true }, method: null, school: 0, highLat: 3,
      translation: 'en.sahih', arabicScale: 1, hijriAdjust: 0, hijriStarts: {}, hijriLive: true, clock: '12',
      sound: false, haptics: true,
      // hijriStarts: 'year-month' -> first day, set by the user after a local moon sighting
      goals: { quranAyahs: 10, dhikr: 100 },
      // Personal wellness targets — the user's own, never presented as medical advice
      pauseWorship: false, // private, manual only (core/pause.js)
      waterUnit: 'ml', waterGoal: 2000, cupPresets: [150, 250, 350, 500],
      stepGoal: 6000, sleepGoal: 8, moveWeekGoal: 150, readGoalMin: 20, studyGoalMin: 30,
    },
    location: null, // { name, admin, country, cc, lat, lng, tz }
    prayers: {},    // 'YYYY-MM-DD' -> { fajr: { s: 'done'|'late'|'missed', n?: note, t: ts } }
    qada: { enabled: false, fajr: { owed: 0, made: 0 }, dhuhr: { owed: 0, made: 0 }, asr: { owed: 0, made: 0 }, maghrib: { owed: 0, made: 0 }, isha: { owed: 0, made: 0 } },
    duas: { saved: [], recent: [], collections: [] },
    quran: { bookmarks: [], last: null, log: {}, recent: [], page: null, pageMarks: [], notes: {} }, // log: date -> ayahs read; notes: 'surah:ayah' -> text
    dhikr: { counts: {}, log: {}, history: [], custom: [], active: 'subhanallah', sets: {} }, // sets: day -> set -> dua id -> times said
    sunnah: {},     // 'YYYY-MM-DD' -> { rawatibFajr: true, witr: true, ... } voluntary prayers the user chose to record
    // marks: surah -> one digit per ayah (0 not memorised, 1 weak, 2 needs revision, 3 strong). Personal learning notes, nothing more.
    hifz: { ready: false, path: 'student', minutes: null, marks: {}, sessions: [], mistakes: [], plans: [] },
    ramadan: {},    // hijriYear -> { days: { 'YYYY-MM-DD': 'fasted'|'missed'|'excused' }, notes, goals } — by real date, so a moon-sighting change never moves a record
    // Kept from earlier versions so nothing anyone recorded is lost; still exported and synced, no longer shown
    deeds: [],      // { id, day, text, at }
    sadaqah: [],    // { id, day, amount, currency, note, at }  (private, never shown on dashboard)
    // Wellness — each list is the single source of truth for its feature
    water: [],      // { id, day, at, ml }
    exercise: [],   // { id, day, at, type, min, km?, intensity: 1|2|3, note }
    steps: {},      // day -> { steps, km?, src: 'manual' }
    sleep: [],      // { id, day (wake-up date), bed: 'YYYY-MM-DDTHH:MM', wake: 'YYYY-MM-DDTHH:MM', src: 'manual', note }
    mood: [],       // { id, day, at, mood: 1..5, stress: 0..3|null, note }
    journal: [],    // { id, day, at, kind: 'journal'|'gratitude'|'reflection', text }
    // Growth
    habits: [],     // { id, name, cat, freq: { type: 'daily'|'days'|'weekly', days?: [0..6], times?: n }, remind?: 'HH:MM', done: { day: true }, created, archived }
    habitCats: ['Spiritual', 'Health', 'Learning', 'Personal'],
    tasks: [],      // { id, title, prio: 0|1|2, due?: day, dueTime?: 'HH:MM', kind: 'task'|'study'|'reading', list, notes, done, doneAt, created, remind }
    goals: [],      // { id, title, desc, cat, target, unit, progress, start, end, status: 'active'|'paused'|'done', created }
    routines: [],   // { id, name, kind, anchor: null|'fajr'|..., offset, items: [{ id, text, min }], log: { day: [itemId] } }
    books: [],      // { id, title, author, cat: 'islamic'|'general', status: 'want'|'reading'|'done', pages, page, started, finished }
    sessions: [],   // { id, day, at, kind: 'reading'|'study', min, pages?, bookId?, subject?, note }
    reminders: {
      prayer: false, prayerLead: 0, ramadan: false,
      items: [ // generic time-of-day reminders, each individually switchable
        { id: 'morning', cat: 'spiritual', time: '07:00', on: false, days: [0, 1, 2, 3, 4, 5, 6] },
        { id: 'evening', cat: 'spiritual', time: '17:30', on: false, days: [0, 1, 2, 3, 4, 5, 6] },
        { id: 'quran', cat: 'spiritual', time: '20:00', on: false, days: [0, 1, 2, 3, 4, 5, 6] },
        { id: 'hifz', cat: 'spiritual', time: '18:00', on: false, days: [0, 1, 2, 3, 4, 5, 6] },
      ],
    },
    search: { recent: [] },
    updatedAt: 0,
  };
}

function merge(base, saved) {
  if (Array.isArray(base)) return Array.isArray(saved) ? saved : base;
  if (typeof base !== 'object' || base === null) return saved === undefined ? base : saved;
  const out = { ...base };
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const k of Object.keys(saved)) if (k !== '__proto__') out[k] = k in base ? merge(base[k], saved[k]) : saved[k];
  }
  return out;
}

const OLD_THEMES = { rose: 'auto', pearl: 'light' };
function tidy(saved) {
  const s = merge(defaults(), saved);
  s.prefs.theme = OLD_THEMES[s.prefs.theme] || s.prefs.theme;
  for (const it of defaults().reminders.items) if (!s.reminders.items.some((x) => x.id === it.id)) s.reminders.items.push(it);
  return s;
}
const journal = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
async function load() {
  const kept = await dbRead(), wait = journal();
  const newest = wait && (!kept || !wait.updatedAt || wait.updatedAt >= (kept.updatedAt || 0)) ? wait : kept;
  return { s: newest ? tidy(newest) : defaults(), moved: newest === wait && !!wait };
}
const first = await load();
export const state = first.s;

let saveTimer = 0, version = 0, journalled = 0;
function writeJournal() { try { localStorage.setItem(KEY, JSON.stringify(state)); journalled = version; } catch (e) { console.warn('DEENORA: could not save', e); } }
/** The few things needed before the first paint (boot.js) */
function look() { try { localStorage.setItem(LOOK, JSON.stringify({ theme: state.prefs.theme, arabicScale: state.prefs.arabicScale })); } catch { /* full */ } }
async function save() {
  saveTimer = 0; look();
  if (!dbReady()) return writeJournal(); // private windows without IndexedDB
  const v = version;
  if (await dbWrite(state)) { if (journalled <= v) localStorage.removeItem(KEY); } else writeJournal();
}
function persist() { version++; clearTimeout(saveTimer); saveTimer = setTimeout(save, 120); }
if (first.moved) persist();

/** Mutate state through this so listeners and persistence run. */
export function update(fn, { silent = false, sync = true } = {}) {
  fn(state);
  if (sync) state.updatedAt = Date.now();
  persist();
  if (!silent) for (const l of listeners) l(state);
}
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Write a waiting change now: before a sync is recorded, and when the app is closed or hidden. */
export function flush() { if (!saveTimer) return; clearTimeout(saveTimer); writeJournal(); save(); }
if (typeof addEventListener === 'function') { addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); }

export function replaceAll(next) {
  const fresh = tidy(next || {});
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, fresh);
  persist(); flush();
  for (const l of listeners) l(state);
}
export function resetAll() { replaceAll(defaults()); }
export function exportJSON() { return JSON.stringify({ app: 'DEENORA', exportedAt: new Date().toISOString(), data: state }, null, 2); }

// ---- small cache (API responses), separate key space so exports stay small ----
const CK = 'deenora:cache:';
export const cache = {
  get(key, maxAgeMs = Infinity) {
    try {
      const raw = localStorage.getItem(CK + key);
      if (!raw) return null;
      const { t, v } = JSON.parse(raw);
      if (Date.now() - t > maxAgeMs) return null;
      return v;
    } catch { return null; }
  },
  set(key, v) {
    try { localStorage.setItem(CK + key, JSON.stringify({ t: Date.now(), v })); }
    catch { cache.prune(); try { localStorage.setItem(CK + key, JSON.stringify({ t: Date.now(), v })); } catch { /* full */ } }
  },
  prune() {
    const items = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CK)) { try { items.push([k, JSON.parse(localStorage.getItem(k)).t || 0]); } catch { items.push([k, 0]); } }
    }
    items.sort((a, b) => a[1] - b[1]).slice(0, Math.ceil(items.length / 2)).forEach(([k]) => localStorage.removeItem(k));
  },
  clear() { Object.keys(localStorage).filter((k) => k.startsWith(CK)).forEach((k) => localStorage.removeItem(k)); },
};

export function pushRecent(list, item, max = 20) {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
  list.unshift(item);
  if (list.length > max) list.length = max;
}
