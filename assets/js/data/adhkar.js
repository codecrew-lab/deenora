// Common adhkar for the Tasbih counter, each with its source.
export const ADHKAR = [
  { id: 'subhanallah', ar: 'سُبْحَانَ اللَّهِ', tl: 'SubhanAllah', en: 'Glory be to Allah', target: 33, src: 'Sahih Muslim 597 (33 times after each prayer)' },
  { id: 'alhamdulillah', ar: 'الْحَمْدُ لِلَّهِ', tl: 'Alhamdulillah', en: 'All praise is for Allah', target: 33, src: 'Sahih Muslim 597' },
  { id: 'allahuakbar', ar: 'اللَّهُ أَكْبَرُ', tl: 'Allahu Akbar', en: 'Allah is the Greatest', target: 33, src: 'Sahih Muslim 597 (34 before sleeping — Sahih al-Bukhari 6318)' },
  { id: 'tahlil', ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', tl: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa huwa 'ala kulli shay'in qadir", en: 'There is no god but Allah alone, without partner; His is the dominion and the praise, and He has power over all things', target: 100, src: 'Sahih al-Bukhari 6403; Sahih Muslim 2691 (100 times a day)' },
  { id: 'subhanallah-wabihamdihi', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', tl: 'SubhanAllahi wa bihamdihi', en: 'Glory be to Allah and praise be to Him', target: 100, src: 'Sahih Muslim 2692 (100 times morning and evening); Sahih al-Bukhari 6405' },
  { id: 'two-light-words', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', tl: "SubhanAllahi wa bihamdihi, SubhanAllahil-'azim", en: 'Glory be to Allah and praise be to Him; glory be to Allah, the Magnificent', target: 33, src: 'Sahih al-Bukhari 6682 — “light on the tongue, heavy on the scale”' },
  { id: 'astaghfirullah', ar: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', tl: 'Astaghfirullaha wa atubu ilayh', en: 'I seek Allah’s forgiveness and repent to Him', target: 100, src: 'Sahih al-Bukhari 6307; Sahih Muslim 2702 (a hundred times a day)' },
  { id: 'hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', tl: 'La hawla wa la quwwata illa billah', en: 'There is no might nor power except with Allah', target: 33, src: 'Sahih al-Bukhari 6384 — “a treasure of Paradise”' },
  { id: 'salawat', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', tl: "Allahumma salli 'ala Muhammadin wa 'ala ali Muhammad", en: 'O Allah, send blessings upon Muhammad and the family of Muhammad', target: 10, src: 'Sahih al-Bukhari 3370 (opening of the Ibrahimi salawat); Sahih Muslim 408 — ten blessings for each one' },
  { id: 'baqiyat', ar: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ', tl: 'SubhanAllah, walhamdulillah, wa la ilaha illallah, wallahu akbar', en: 'Glory be to Allah, praise be to Allah, there is no god but Allah, and Allah is the Greatest', target: 33, src: 'Sahih Muslim 2137 — the most beloved words to Allah' },
];

/** Morning / evening sets point to dua ids in the library, with recommended counts. */
export const ADHKAR_SETS = {
  morning: ['ayat-kursi', 'mu-awwidhat', 'asbahna-mulk', 'bika-asbahna', 'sayyid-istighfar', 'la-yadurru', 'afw-afiyah', 'ya-hayyu', 'hasbiyallah'],
  evening: ['ayat-kursi', 'mu-awwidhat', 'asbahna-mulk', 'bika-asbahna', 'sayyid-istighfar', 'la-yadurru', 'afw-afiyah', 'kalimat-tammat', 'hasbiyallah'],
  sleep: ['bismika-amutu', 'aslamtu-nafsi', 'qini-adhabak', 'ayat-kursi', 'baqarah-end', 'mu-awwidhat'],
  // 33 + 33 + 33 and the tahlil once to complete a hundred: Sahih Muslim 597
  'after-salah': ['after-salah', 'ainni-ala-dhikrik', ['subhanallah', 33], ['alhamdulillah', 33], ['allahuakbar', 33], ['tahlil', 1], 'ayat-kursi'],
};
