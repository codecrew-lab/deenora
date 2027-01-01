// Voluntary prayers. Status and numbers follow the cited narrations; where the schools differ it is said, not decided.
// Arabic wording is not quoted here. To be reviewed by a qualified scholar before it is described as verified.
export const SUNNAH = [
  { id: 'rawatib', parts: ['fajr2', 'dhuhrB', 'dhuhrA', 'maghrib2', 'isha2'], name: 'Rawatib', when: 'Attached to the five prayers', status: 'Emphasised Sunnah in most schools',
    text: ['Twelve rak\'ahs across the day and night: two before Fajr, four before Dhuhr and two after it, two after Maghrib, and two after Isha.', 'The two before Fajr are the most emphasised. The Prophet ﷺ said they are better than the world and what is in it.'],
    differ: 'Ibn Umar reported ten, with two before Dhuhr instead of four. Maliki scholars encourage these prayers without fixing a number.', src: ['Sahih Muslim 728', 'Jami at-Tirmidhi 415', 'Sahih Muslim 725', 'Sahih al-Bukhari 1180'] },
  { id: 'witr', name: 'Witr', when: 'After Isha, until Fajr', status: 'Emphasised Sunnah; necessary (wajib) in the Hanafi school',
    text: ['An odd number of rak\'ahs that closes the night prayer. The Prophet ﷺ said to make witr the last prayer of the night.'], differ: 'One rak\'ah is enough for many scholars. In the Hanafi school it is three with one salam, and missing it is made up.', src: ['Sahih al-Bukhari 998', 'Sahih al-Bukhari 990', 'Sunan Abi Dawud 1416', 'Jami at-Tirmidhi 453'] },
  { id: 'tahajjud', name: 'Tahajjud', when: 'At night after sleeping, best in the last third', status: 'Recommended',
    text: ['Night prayer after waking from sleep, prayed two by two. It is mentioned in the Quran (17:79), and the last third of the night is a time when supplication is answered.'], differ: null, src: ['Quran 17:79', 'Sahih al-Bukhari 1145', 'Sahih al-Bukhari 990'] },
  { id: 'qiyam', name: 'Qiyam al-layl', when: 'Any time between Isha and Fajr', status: 'Recommended',
    text: ['The wider name for standing in prayer at night, before or after sleep. Tahajjud and the Ramadan night prayer are both part of it. The Prophet ﷺ called night prayer the best prayer after the obligatory ones.'], differ: null, src: ['Sahih Muslim 1163'] },
  { id: 'duha', name: 'Duha', when: 'From a little after sunrise until shortly before Dhuhr', status: 'Recommended',
    text: ['Two rak\'ahs or more in the morning. Two rak\'ahs of Duha are described as enough for the charity due on every joint of the body.'], differ: 'Eight rak\'ahs are reported from the day Makkah was opened. Scholars differ on the largest number.', src: ['Sahih Muslim 720', 'Sahih al-Bukhari 1176'] },
  { id: 'ishraq', name: 'Ishraq', when: 'Shortly after sunrise, once the sun has risen fully', status: 'Recommended by many scholars',
    text: ['Two rak\'ahs after sitting in remembrance from Fajr until the sun has risen.'], differ: 'Many scholars treat it as the earliest part of Duha. The narration about its reward is graded acceptable by some scholars and weak by others.', src: ['Jami at-Tirmidhi 586'] },
  { id: 'nafl', name: 'Other voluntary prayer', when: 'Any permitted time', status: 'Voluntary',
    text: ['Extra prayer for the sake of Allah, such as two or four rak\'ahs before Asr, or two before Maghrib for whoever wishes.', 'General voluntary prayer is avoided after Fajr until the sun has risen, when the sun is at its highest, and after Asr until sunset.'], differ: 'Schools differ on prayers with a reason, such as greeting the mosque, at those times.', src: ['Sahih Muslim 488', 'Jami at-Tirmidhi 430', 'Sahih al-Bukhari 1183', 'Sahih Muslim 831'] },
];
export const PARTS = { fajr2: '2 before Fajr', dhuhrB: '4 (or 2) before Dhuhr', dhuhrA: '2 after Dhuhr', maghrib2: '2 after Maghrib', isha2: '2 after Isha' };
