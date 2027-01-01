// Writes assets/quran/meta.json: surah names and the published page, juz and quarter-hizb starts (Al Quran Cloud, /v1/meta).
import fs from 'node:fs';
const d = (await (await fetch('https://api.alquran.cloud/v1/meta')).json()).data, ref = (x) => x.references.map((r) => [r.surah, r.ayah]);
if (d.surahs.count !== 114 || d.pages.count !== 604 || d.juzs.count !== 30 || d.hizbQuarters.count !== 240 || d.sajdas.count !== 15) throw new Error('unexpected tables');
fs.writeFileSync(new URL('../assets/quran/meta.json', import.meta.url), JSON.stringify({ surahs: d.surahs.references.map((s) => [s.name, s.englishName, s.englishNameTranslation, s.numberOfAyahs, s.revelationType]), pages: ref(d.pages), juz: ref(d.juzs), quarters: ref(d.hizbQuarters), sajdas: ref(d.sajdas) }));
console.log('ok');
