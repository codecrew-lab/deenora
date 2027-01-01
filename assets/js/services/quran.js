// Arabic: the Tanzil Project's Uthmani text (tanzil.net, version 1.1), kept in the app byte for byte in
// assets/quran/quran-uthmani.txt. Its checksum is tested on every load; if a single byte differs, no verse is shown.
// Surah names and the page, juz and hizb tables: assets/quran/meta.json. Tajweed colours: assets/quran/tajweed.json.
// Translations, word meanings and tafsir: Al Quran Cloud, kept on the device once opened.
import { sha256 } from '../core/sha256.js';
const API = 'https://api.alquran.cloud/v1';
export const TEXT_CACHE = 'deenora-quran-v1';

/** English translations only, by design. */
export const TRANSLATIONS = [
  { id: 'en.sahih', name: 'Saheeh International' },
  { id: 'en.hilali', name: 'Al-Hilali & Muhsin Khan' },
  { id: 'en.pickthall', name: 'Marmaduke Pickthall' },
  { id: 'en.yusufali', name: 'Abdullah Yusuf Ali' },
  { id: 'en.maududi', name: 'Abul Ala Maududi' },
  { id: 'en.itani', name: 'Talal Itani (Clear Quran)' },
];
/** A valid English edition: anything else (an older saved choice) becomes Saheeh International. */
export const edition = (id) => TRANSLATIONS.find((x) => x.id === id) || TRANSLATIONS[0];
/** Published tafsirs, in their original Arabic. `by`: author; nothing is summarised or reworded. */
export const TAFSIRS = [
  { id: 'ar.muyassar', name: 'At-Tafsir Al-Muyassar', by: 'King Fahd Quran Complex' },
  { id: 'ar.jalalayn', name: 'Tafsir Al-Jalalayn', by: 'Al-Mahalli and As-Suyuti' },
  { id: 'ar.baghawi', name: 'Tafsir Al-Baghawi', by: 'Al-Baghawi' },
  { id: 'ar.qurtubi', name: 'Tafsir Al-Qurtubi', by: 'Al-Qurtubi' },
  { id: 'ar.waseet', name: 'At-Tafsir Al-Wasit', by: 'Muhammad Sayyid Tantawi' },
];

// ---- Loading ----
const inflight = new Map();
/** One request per address at a time, shared by everyone who asks for it. */
function getJSON(path) { if (!inflight.has(path)) inflight.set(path, load(path).finally(() => inflight.delete(path))); return inflight.get(path); }
async function load(path) {
  const url = API + path; let store = null;
  try { store = await caches.open(TEXT_CACHE); const hit = await store.match(url); if (hit) return await hit.json(); } catch { /* Cache Storage unavailable */ }
  let res;
  for (const pause of [900, 2200, 0]) { // the service is free and shared: wait when it asks us to slow down
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 25000);
    try { res = await fetch(url, { signal: ctrl.signal }); } catch (e) { res = null; if (!pause || !navigator.onLine) throw e; } finally { clearTimeout(to); }
    if (res && (res.ok || (res.status !== 429 && res.status < 500))) break;
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  if (!res?.ok) throw new Error('quran ' + res?.status);
  const copy = res.clone(), json = await res.json();
  if (json.code !== 200) throw new Error('quran bad response');
  try { await store?.put(url, copy); } catch { /* quota */ }
  return json;
}
export async function savedText(path) { try { return !!(await (await caches.open(TEXT_CACHE)).match(API + path)); } catch { return false; } }

const SHA = '7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326';
let textJob = null;
/** Map 'surah:ayah' -> Arabic, exactly as Tanzil publishes it. */
export function arabic() {
  return (textJob ||= (async () => {
    const res = await fetch('assets/quran/quran-uthmani.txt');
    if (!res.ok) throw new Error('quran text ' + res.status);
    const buf = await res.arrayBuffer();
    if ((await sha256(buf)) !== SHA) throw new Error('quran text failed its check');
    const m = new Map();
    for (const l of new TextDecoder().decode(buf).split('\n')) { const p = l.split('|'); if (p.length === 3) m.set(p[0] + ':' + p[1], p[2]); }
    if (m.size !== 6236) throw new Error('quran text incomplete');
    return m;
  })().catch((e) => { textJob = null; throw e; }));
}

// ---- Structure. `g` is an ayah's number in the whole Quran (1–6236). ----
export const AYAHS = 6236, PAGES = 604;
let M = null, metaJob = null;
export function meta() {
  return (metaJob ||= fetch('assets/quran/meta.json').then((r) => { if (!r.ok) throw new Error('meta'); return r.json(); }).then((j) => {
    let g = 0; const starts = j.surahs.map((s) => { const x = g; g += s[3]; return x; }); const at = (l) => l.map(([s, a]) => starts[s - 1] + a);
    M = { surahs: j.surahs.map((s, i) => ({ n: i + 1, ar: s[0], en: s[1], meaning: s[2], count: s[3], type: s[4], start: starts[i] })), pages: at(j.pages), juz: at(j.juz), quarters: at(j.quarters), sajdas: new Set(at(j.sajdas)) };
    return M;
  }).catch((e) => { metaJob = null; throw e; }));
}
const find = (list, g) => { let lo = 0, hi = list.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (list[mid] <= g) lo = mid; else hi = mid - 1; } return lo + 1; };
export const surah = (n) => M.surahs[n - 1];
export const gid = (s, a) => M.surahs[s - 1].start + a;
export function ref(g) { let lo = 0, hi = 113; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (M.surahs[mid].start < g) lo = mid; else hi = mid - 1; } return { s: lo + 1, a: g - M.surahs[lo].start }; }
export const pageAt = (g) => find(M.pages, g), juzAt = (g) => find(M.juz, g), quarterAt = (g) => find(M.quarters, g), hizbAt = (g) => Math.ceil(quarterAt(g) / 4);
const span = (list, n) => [list[n - 1], (list[n] || AYAHS + 1) - 1];
export const pageSpan = (n) => span(M.pages, n), juzSpan = (n) => span(M.juz, n), quarterSpan = (n) => span(M.quarters, n), surahSpan = (n) => [surah(n).start + 1, surah(n).start + surah(n).count];
export const isSajda = (g) => M.sajdas.has(g);
export const startsQuarter = (g) => { const q = quarterAt(g); return M.quarters[q - 1] === g ? q : 0; };
/** "Al-Baqara 2:255" or "Al-Baqara 2:1–5" */
export function label(from, to = from) { const a = ref(from), b = ref(to), n = surah(a.s).en; return from === to ? `${n} ${a.s}:${a.a}` : a.s === b.s ? `${n} ${a.s}:${a.a}–${b.a}` : `${n} ${a.s}:${a.a} – ${surah(b.s).en} ${b.s}:${b.a}`; }
/** Surah list in the shape other pages use */
export async function listSurahs() { return (await meta()).surahs.map((s) => ({ number: s.n, name: s.ar, englishName: s.en, englishNameTranslation: s.meaning, numberOfAyahs: s.count, revelationType: s.type })); }

/** Basmala: the text puts it before ayah 1 of every surah except 1 and 9. Recognised by its letters, always shown exactly as served. */
const letters = (x) => x.normalize('NFD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '').replace(/\u0671/g, '\u0627');
const BASMALA = 'بسم الله الرحمن الرحيم';
export function splitBasmala(s, a, text) {
  if (s === 1 || s === 9 || a !== 1) return { basmala: null, text, cut: 0 };
  const w = text.split(' '), head = w.slice(0, 4).join(' ');
  return w.length > 4 && letters(head) === BASMALA ? { basmala: head, text: w.slice(4).join(' '), cut: [...head].length + 1 } : { basmala: null, text, cut: 0 };
}

// ---- Translation: one file for the whole Quran, so it is complete offline after the first opening ----
const trs = new Map();
export function translation(id) {
  id = edition(id).id;
  if (!trs.has(id)) trs.set(id, getJSON('/quran/' + id).then((j) => { const m = new Map(); for (const s of j.data.surahs) for (const a of s.ayahs) m.set(`${s.number}:${a.numberInSurah}`, a.text); if (m.size !== AYAHS) throw new Error('translation incomplete'); return m; }).catch((e) => { trs.delete(id); throw e; }));
  return trs.get(id);
}
export const translationSaved = (id) => savedText('/quran/' + edition(id).id);
/** One surah joined to its English by surah and ayah number (used by the dua pages) */
export async function getSurah(n, id) {
  await meta(); const [ar, tr] = await Promise.all([arabic(), translation(id)]), s = surah(n);
  return { translationName: edition(id).name, ayahs: Array.from({ length: s.count }, (_, i) => ({ n: i + 1, ar: ar.get(`${n}:${i + 1}`), tr: tr.get(`${n}:${i + 1}`) })) };
}

// ---- Tajweed ----
let tajJob = null;
/** Map 'surah:ayah' -> [[start, end, rule]] in characters of the full verse */
export function tajweed() {
  return (tajJob ||= fetch('assets/quran/tajweed.json').then((r) => { if (!r.ok) throw new Error('tajweed'); return r.json(); }).then((j) => new Map(Object.entries(j).map(([k, v]) => [k, v.split(' ').map((x) => { const [s, n] = x.slice(1).split('.').map((y) => parseInt(y, 36)); return [s, s + n, x[0]]; })]))).catch((e) => { tajJob = null; throw e; }));
}

// ---- Words: meaning, transliteration, root and grammar. Shown only where the word list matches the verified text word for word. ----
export const isWord = (w) => /[\u0621-\u064A\u0671]/.test(w);
const bones = (x) => x.normalize('NFD').replace(/[^\u0621-\u064A\u0671]/g, '').replace(/[\u0621-\u0627\u0648\u0649\u064A\u0671\u0640]/g, '').replace(/[ةت]/g, 'ه').replace(/ص/g, 'س').replace(/لل+/g, 'ل');
/** For each word of the verse the matching entry, or null when the two do not agree */
export function matchWords(text, list) {
  const w = text.split(' ').filter(isWord), out = []; let i = 0;
  for (const x of list) {
    if (i >= w.length) return null;
    const b = bones(x.word_arabic);
    if (bones(w[i]) === b) { out.push(x); i++; } else if (i + 1 < w.length && bones(w[i] + w[i + 1]) === b) { out.push(x, x); i += 2; } else return null;
  }
  return i === w.length ? out : null;
}
const BW = { "'": 'ء', '|': 'آ', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ', A: 'ا', b: 'ب', t: 'ت', v: 'ث', j: 'ج', H: 'ح', x: 'خ', d: 'د', '*': 'ذ', r: 'ر', z: 'ز', s: 'س', $: 'ش', S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', E: 'ع', g: 'غ', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', y: 'ي', Y: 'ى' };
const TAGS = { N: 'Noun', PN: 'Proper noun', ADJ: 'Adjective', V: 'Verb', PRON: 'Pronoun', DEM: 'Demonstrative', REL: 'Relative pronoun', P: 'Preposition', CONJ: 'Conjunction', SUB: 'Subordinating conjunction', NEG: 'Negative particle', INTG: 'Question word', VOC: 'Vocative particle', COND: 'Conditional', EMPH: 'Emphatic', INL: 'Disconnected letters', T: 'Time adverb', LOC: 'Location adverb', ACC: 'Accusative particle', EXP: 'Exceptive particle', RES: 'Restriction particle', FUT: 'Future particle', CERT: 'Particle of certainty', PERF: 'perfect tense', IMPF: 'imperfect tense', IMPV: 'command', PASS: 'passive', ACT: 'active', PCPL: 'participle', VN: 'verbal noun', NOM: 'nominative', GEN: 'genitive', INDEF: 'indefinite' };
function grammar(raw) {
  const [, , tags = ''] = raw.split('⚓'), p = tags.trim().split('|').map((x) => x.trim()), root = p.find((x) => x.startsWith('ROOT:'))?.slice(5);
  return { root: root && [...root].every((c) => BW[c]) ? [...root].map((c) => BW[c]).join(' ') : null, tags: p.map((x, i) => (x === 'ACC' && i ? 'accusative' : TAGS[x] || (/^\((I|V|X)+\)$/.test(x) ? 'form ' + x.slice(1, -1) : null))).filter(Boolean) };
}
const wordJobs = new Map();
/** Map ayah -> [{ tr, tl, root, tags } | null] for a surah */
export function words(s) {
  if (!wordJobs.has(s)) wordJobs.set(s, (async () => {
    await meta(); const [ar, a, b] = await Promise.all([arabic(), getJSON(`/surah/${s}/quran-wordbyword-2`), getJSON(`/surah/${s}/quran-corpus-qd`).catch(() => null)]), m = new Map();
    a.data.ayahs.forEach((x, i) => {
      const n = x.numberInSurah, { text } = splitBasmala(s, n, ar.get(`${s}:${n}`)), list = JSON.parse(x.text), hit = matchWords(text, list); if (!hit) return;
      const g = b?.data.ayahs[i]?.text.replace(/\uFEFF/g, '').split('★').filter((y) => y.trim()), same = g?.length === hit.length;
      m.set(n, hit.map((y, k) => ({ tr: y.word_translation, tl: y.word_transliteration, ...(same ? grammar(g[k]) : {}) })));
    });
    return m;
  })().catch((e) => { wordJobs.delete(s); throw e; }));
  return wordJobs.get(s);
}
export const wordsSaved = (s) => savedText(`/surah/${s}/quran-wordbyword-2`);
/** One verse of a published tafsir, as published */
export const tafsir = async (s, a, id) => { const t = TAFSIRS.find((x) => x.id === id) || TAFSIRS[0]; return { ...t, text: (await getJSON(`/ayah/${s}:${a}/${t.id}`)).data.text }; };

// ---- Search in Arabic and English ----
export const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase();
export async function searchVerses(q, trId, max = 60) {
  await meta(); const x = plain(q).trim(); if (x.length < 2) return { total: 0, hits: [] };
  const isAr = /[\u0600-\u06FF]/.test(x), [ar, tr] = await Promise.all([arabic(), translation(trId).catch(() => null)]); if (!isAr && !tr) throw new Error('offline');
  const hits = []; let total = 0;
  for (const s of M.surahs) for (let a = 1; a <= s.count; a++) { const k = `${s.n}:${a}`, t = isAr ? plain(splitBasmala(s.n, a, ar.get(k)).text) : plain(tr.get(k)); if (t.includes(x)) { total++; if (hits.length < max) hits.push({ s: s.n, a, g: s.start + a, ar: splitBasmala(s.n, a, ar.get(k)).text, tr: tr?.get(k) || '' }); } }
  return { total, hits };
}
