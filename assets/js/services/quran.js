// Arabic: the Tanzil Project's Uthmani text (tanzil.net, version 1.1), kept in the app byte for byte in
// assets/quran/quran-uthmani.txt. Its checksum is tested on every load; if a single byte differs, no verse is shown.
// Translations, surah names and recitation: Al Quran Cloud. Opened parts are kept for offline reading.

const API = 'https://api.alquran.cloud/v1';
const CACHE = 'deenora-quran-v1';
export const AUDIO_EDITION = 'ar.alafasy';

/** English translations only, by design. */
export const TRANSLATIONS = [
  { id: 'en.sahih', name: 'Saheeh International' },
  { id: 'en.pickthall', name: 'Pickthall' },
  { id: 'en.yusufali', name: 'Yusuf Ali' },
];

/** A valid English edition: anything else (an older saved choice) becomes Saheeh International. */
export const edition = (id) => TRANSLATIONS.find((x) => x.id === id) || TRANSLATIONS[0];

const inflight = new Map();
/** One request per address at a time, shared by everyone who asks for it. */
function getJSON(path) {
  if (!inflight.has(path)) inflight.set(path, load(path).finally(() => inflight.delete(path)));
  return inflight.get(path);
}
async function load(path) {
  const url = API + path;
  let store = null;
  try { store = await caches.open(CACHE); } catch { /* Cache Storage unavailable (private mode) */ }
  if (store) {
    const hit = await store.match(url);
    if (hit) return hit.json();
  }
  let res;
  // The service is free and shared: if it asks us to slow down, wait and try again before giving up.
  for (const pause of [900, 2200, 0]) {
    const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 15000);
    try { res = await fetch(url, { signal: ctrl.signal }); } catch (e) { res = null; if (!pause || !navigator.onLine) throw e; } finally { clearTimeout(to); }
    if (res && (res.ok || (res.status !== 429 && res.status < 500))) break;
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  if (!res.ok) throw new Error('quran ' + res.status);
  if (store) { try { await store.put(url, res.clone()); } catch { /* quota */ } }
  const json = await res.json();
  if (json.code !== 200) throw new Error('quran bad response');
  return json;
}

let surahList = null;
/** [{ number, name, englishName, englishNameTranslation, numberOfAyahs, revelationType }] */
export async function listSurahs() {
  if (surahList) return surahList;
  const j = await getJSON('/surah');
  surahList = j.data;
  return surahList;
}

const SHA = '7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326';
let textJob = null;
/** Map 'surah:ayah' -> Arabic, exactly as Tanzil publishes it. */
export function arabic() {
  return (textJob ||= (async () => {
    const res = await fetch('assets/quran/quran-uthmani.txt');
    if (!res.ok) throw new Error('quran text ' + res.status);
    const buf = await res.arrayBuffer();
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (sum !== SHA) throw new Error('quran text failed its check');
    const m = new Map();
    for (const l of new TextDecoder().decode(buf).split('\n')) { const p = l.split('|'); if (p.length === 3) m.set(p[0] + ':' + p[1], p[2]); }
    if (m.size !== 6236) throw new Error('quran text incomplete');
    return m;
  })().catch((e) => { textJob = null; throw e; }));
}
/** Joins the English edition to the Arabic by surah and ayah number, never by position. */
async function join(path, translation, surahOf) {
  const [ar, j] = await Promise.all([arabic(), getJSON(`${path}/${edition(translation).id}`)]);
  const ayahs = j.data.ayahs.map((a) => { const s = a.surah || surahOf(j.data), text = ar.get(`${s.number}:${a.numberInSurah}`); if (!text || !a.text) throw new Error('verse missing');
    return { surah: s.number, surahName: s.englishName, surahEn: s.englishNameTranslation, surahAr: s.name, head: { n: s.number, ar: s.name, en: s.englishName, meaning: s.englishNameTranslation, type: s.revelationType, count: s.numberOfAyahs }, n: a.numberInSurah, global: a.number, juz: a.juz, page: a.page, ar: text, tr: a.text }; });
  return { data: j.data, ayahs };
}
export async function getSurah(n, translation) {
  const { data: d, ayahs } = await join(`/surah/${n}`, translation, (x) => x);
  if (ayahs.length !== d.numberOfAyahs) throw new Error('surah incomplete');
  return { meta: { number: d.number, name: d.name, englishName: d.englishName, englishNameTranslation: d.englishNameTranslation, numberOfAyahs: d.numberOfAyahs, revelationType: d.revelationType }, translationName: edition(translation).name, ayahs };
}
export const getJuz = async (n, translation) => (await join(`/juz/${n}`, translation)).ayahs;
export const PAGES = 604;
/** One page of the standard 604-page Madinah division. */
export async function getPage(n, translation) { const { ayahs } = await join(`/page/${n}`, translation); return { page: n, juz: ayahs[0].juz, ayahs }; }
export const pageOf = async (s, a) => (await getJSON(`/ayah/${s}:${a}`)).data.page;

export const audioURL = (globalAyah) => `https://cdn.islamic.network/quran/audio/128/${AUDIO_EDITION}/${globalAyah}.mp3`;

/** Basmala handling: the API puts the basmala before ayah 1 of every surah except 1 and 9. It is recognised by its
 *  letters (the order of vowel marks varies between surahs) and always shown exactly as served. */
const letters = (x) => x.normalize('NFD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '').replace(/\u0671/g, '\u0627');
const BASMALA = 'بسم الله الرحمن الرحيم';
export function splitBasmala(surah, ayahN, text) {
  if (surah === 1 || surah === 9 || ayahN !== 1) return { basmala: null, text };
  const w = text.split(' '), head = w.slice(0, 4).join(' ');
  return w.length > 4 && letters(head) === BASMALA ? { basmala: head, text: w.slice(4).join(' ') } : { basmala: null, text };
}

/** Juz start points (surah:ayah), standard 30-part division. */
export const JUZ_STARTS = ['1:1', '2:142', '2:253', '3:93', '4:24', '4:148', '5:82', '6:111', '7:88', '8:41', '9:93', '11:6', '12:53', '15:1', '17:1', '18:75', '21:1', '23:1', '25:21', '27:56', '29:46', '33:31', '36:28', '39:32', '41:47', '46:1', '51:31', '58:1', '67:1', '78:1'];
