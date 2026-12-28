// Quran data from the Al Quran Cloud API (api.alquran.cloud, by Islamic Network).
// Arabic text: the 'quran-uthmani' edition, shown exactly as served — DEENORA never edits verses.
// Responses are kept in the browser's Cache Storage so surahs you have opened work offline.

const API = 'https://api.alquran.cloud/v1';
const CACHE = 'deenora-quran-v1';
export const ARABIC_EDITION = 'quran-uthmani';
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

/** Surah with Arabic + translation: { meta, ayahs: [{ n, global, juz, page, ar, tr }] } */
export async function getSurah(n, translation) {
  translation = edition(translation).id;
  const j = await getJSON(`/surah/${n}/editions/${ARABIC_EDITION},${translation}`);
  const [ar, tr] = j.data;
  return {
    meta: { number: ar.number, name: ar.name, englishName: ar.englishName, englishNameTranslation: ar.englishNameTranslation, numberOfAyahs: ar.numberOfAyahs, revelationType: ar.revelationType },
    translationName: edition(translation).name,
    ayahs: ar.ayahs.map((a, i) => ({ n: a.numberInSurah, global: a.number, juz: a.juz, page: a.page, ar: a.text, tr: tr.ayahs[i]?.text || '' })),
  };
}

/** Juz: list of { surah, n, global, ar, tr } */
export async function getJuz(n, translation) {
  translation = edition(translation).id;
  const [ar, tr] = await Promise.all([getJSON(`/juz/${n}/${ARABIC_EDITION}`), getJSON(`/juz/${n}/${translation}`)]);
  return ar.data.ayahs.map((a, i) => ({ surah: a.surah.number, surahName: a.surah.englishName, surahAr: a.surah.name, n: a.numberInSurah, global: a.number, page: a.page, ar: a.text, tr: tr.data.ayahs[i]?.text || '' }));
}

/** Specific ayahs (used by Quranic duas): refs like '2:201' → [{ ref, ar, tr }] */
export async function getAyahs(refs, translation) {
  translation = edition(translation).id;
  return Promise.all(refs.map(async (ref) => {
    const j = await getJSON(`/ayah/${ref}/editions/${ARABIC_EDITION},${translation}`);
    return { ref, ar: j.data[0].text, tr: j.data[1].text, surahName: j.data[0].surah.englishName };
  }));
}

export const PAGES = 604;
/** One page of the standard 604-page Madinah division. */
export async function getPage(n, translation) {
  const [ar, tr] = await Promise.all([getJSON(`/page/${n}/${ARABIC_EDITION}`), getJSON(`/page/${n}/${edition(translation).id}`)]);
  const en = new Map(tr.data.ayahs.map((a) => [a.number, a.text]));
  return { page: n, juz: ar.data.ayahs[0].juz, ayahs: ar.data.ayahs.map((a) => ({ surah: a.surah.number, surahName: a.surah.englishName, surahEn: a.surah.englishNameTranslation, surahAr: a.surah.name, n: a.numberInSurah, global: a.number, page: n, ar: a.text, tr: en.get(a.number) || '' })) };
}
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
