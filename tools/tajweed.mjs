// Writes assets/quran/tajweed.json: node tools/tajweed.mjs <tajweed.hafs.uthmani-pause-sajdah.json> <the 2017 quran-uthmani.txt it was made for>
// Source: github.com/cpfair/quran-tajweed (data CC BY 4.0). Its positions belong to an older Tanzil file, so each verse is aligned
// letter by letter with assets/quran/quran-uthmani.txt. A colour is kept only if it lands on a letter that rule can apply to.
// The Quran text itself is only read here, never written.
import fs from 'node:fs';
const [dj, ot] = process.argv.slice(2), rd = (f) => new Map(fs.readFileSync(f, 'utf8').replace(/\uFEFF/g, '').split(/\r?\n/).map((l) => l.split('|')).filter((p) => p.length === 3).map((p) => [p[0] + ':' + p[1], [...p[2]]]));
const now = rd(new URL('../assets/quran/quran-uthmani.txt', import.meta.url)), old = rd(ot), data = JSON.parse(fs.readFileSync(dj, 'utf8'));
const G = { ghunnah: 'g', ikhfa: 'k', ikhfa_shafawi: 'k', idghaam_ghunnah: 'd', idghaam_shafawi: 'd', iqlab: 'i', qalqalah: 'q' }, NOON = /[ن\u064B-\u064D\u06E2\u06ED\u06E8]/, OK = { g: /[نم]/, k: /[نم\u064B-\u064D]/, d: /[نم\u064B-\u064D]/, i: NOON, q: /[قطبجد]/ }, mark = (c) => /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/.test(c);
function align(a, b) { // longest common subsequence -> index in b for each index in a
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const map = new Int32Array(n).fill(-1); for (let i = 0, j = 0; i < n && j < m;) { if (a[i] === b[j]) map[i++] = j++; else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; } return map;
}
let kept = 0, left = 0; const out = {};
for (const { surah, ayah, annotations } of data) {
  const k = `${surah}:${ayah}`, b = now.get(k), a = old.get(k); if (!a || !b) throw new Error('verse ' + k);
  const same = a.length === b.length && a.every((c, i) => c === b[i]), map = same ? null : align(a, b), r = [];
  for (const x of annotations) { const g = G[x.rule]; if (!g) continue; const ids = []; for (let i = x.start; i < x.end; i++) { const j = same ? i : map[i]; if (j >= 0) ids.push(j); }
    if (!ids.length) { left++; continue; }
    let s = Math.min(...ids), e = Math.max(...ids) + 1; while (s > 0 && mark(b[s])) s--; while (e < b.length && mark(b[e])) e++;
    const t = b.slice(s, e).join(''); if (!OK[g].test(t) || e - s > x.end - x.start + 7) { left++; continue; } r.push([s, e, g]); kept++; }
  r.sort((p, q) => p[0] - q[0]); const clean = []; for (const x of r) { const l = clean.at(-1); if (l && x[0] < l[1]) { if (x[1] <= l[1]) continue; x[0] = l[1]; } clean.push(x); }
  if (clean.length) out[k] = clean.map(([s, e, g]) => g + s.toString(36) + '.' + (e - s).toString(36)).join(' ');
}
fs.writeFileSync(new URL('../assets/quran/tajweed.json', import.meta.url), JSON.stringify(out)); console.log({ kept, left, verses: Object.keys(out).length });
