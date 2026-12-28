// On-device prayer-time calculation, used ONLY when the online service (AlAdhan) cannot be reached
// and no cached timetable exists. Standard astronomical method (the PrayTimes.org algorithm):
// sun position -> times for configured twilight angles. Results can differ by a few minutes from
// the online service because the online service applies its own per-method adjustments.

const dtr = (d) => (d * Math.PI) / 180, rtd = (r) => (r * 180) / Math.PI;
const sin = (d) => Math.sin(dtr(d)), cos = (d) => Math.cos(dtr(d)), tan = (d) => Math.tan(dtr(d));
const arcsin = (x) => rtd(Math.asin(x)), arccos = (x) => rtd(Math.acos(x)), arctan2 = (y, x) => rtd(Math.atan2(y, x));
const arccot = (x) => rtd(Math.atan(1 / x));
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
const fixAngle = (a) => fix(a, 360), fixHour = (a) => fix(a, 24);

// Parameters per AlAdhan method id. isha/maghrib: number = degrees, string 'Nmin' = minutes after sunset/maghrib.
export const LOCAL_METHODS = {
  0: { fajr: 16, isha: 14, maghrib: 4 },
  1: { fajr: 18, isha: 18 },
  2: { fajr: 15, isha: 15 },
  3: { fajr: 18, isha: 17 },
  4: { fajr: 18.5, isha: '90min' },
  5: { fajr: 19.5, isha: 17.5 },
  7: { fajr: 17.7, isha: 14, maghrib: 4.5 },
  8: { fajr: 19.5, isha: '90min' },
  9: { fajr: 18, isha: 17.5 },
  10: { fajr: 18, isha: '90min' },
  11: { fajr: 20, isha: 18 },
  12: { fajr: 12, isha: 12 },
  13: { fajr: 18, isha: 17 },
  14: { fajr: 16, isha: 15 },
  16: { fajr: 18.2, isha: 18.2 },
  17: { fajr: 20, isha: 18 },
  18: { fajr: 18, isha: 18 },
  19: { fajr: 18, isha: 17 },
  20: { fajr: 20, isha: 18 },
  21: { fajr: 19, isha: 17 },
  22: { fajr: 18, isha: '77min' },
  23: { fajr: 18, isha: 18 },
};

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D), q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = arctan2(cos(e) * sin(L), cos(L)) / 15;
  return { declination: arcsin(sin(e) * sin(L)), equation: q / 15 - fixHour(RA) };
}

/**
 * compute({ y, m, d, lat, lng, tzOffsetHours, method, school, highLat }) -> { fajr, sunrise, dhuhr, asr, maghrib, isha } as 'HH:MM'
 * school: 0 = Standard (shadow 1x), 1 = Hanafi (2x). highLat: 3 = angle-based (AlAdhan default), 1 = middle of night, 2 = one-seventh.
 */
export function compute({ y, m, d, lat, lng, tzOffsetHours, method = 3, school = 0, highLat = 3, ramadan = false }) {
  const p = LOCAL_METHODS[method];
  if (!p) return null;
  const jDate = julian(y, m, d) - lng / (15 * 24);
  const midDay = (time) => fixHour(12 - sunPosition(jDate + time).equation);
  const sunAngleTime = (angle, time, ccw) => {
    const decl = sunPosition(jDate + time).declination, noon = midDay(time);
    const v = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
    if (v < -1 || v > 1) return NaN;
    const tt = arccos(v) / 15;
    return noon + (ccw ? -tt : tt);
  };
  const asrTime = (factor, time) => {
    const decl = sunPosition(jDate + time).declination;
    return sunAngleTime(-arccot(factor + tan(Math.abs(lat - decl))), time);
  };
  const isMin = (v) => typeof v === 'string';
  const minutes = (v) => parseFloat(v);

  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
  for (let iter = 0; iter < 2; iter++) {
    const dp = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / 24]));
    t = {
      fajr: sunAngleTime(p.fajr, dp.fajr, true),
      sunrise: sunAngleTime(0.833, dp.sunrise, true),
      dhuhr: midDay(dp.dhuhr),
      asr: asrTime(school === 1 ? 2 : 1, dp.asr),
      sunset: sunAngleTime(0.833, dp.sunset),
      maghrib: p.maghrib ? sunAngleTime(p.maghrib, dp.maghrib) : sunAngleTime(0.833, dp.maghrib),
      isha: isMin(p.isha) ? 0 : sunAngleTime(p.isha, dp.isha),
    };
  }
  const adj = tzOffsetHours - lng / 15;
  for (const k of Object.keys(t)) t[k] += adj;

  // High-latitude safety: limit fajr/isha to a portion of the night
  const night = fixHour(t.sunrise - t.sunset);
  const portion = (angle) => (highLat === 1 ? 0.5 : highLat === 2 ? 1 / 7 : angle / 60) * night;
  const fajrP = portion(p.fajr);
  if (isNaN(t.fajr) || fixHour(t.sunrise - t.fajr) > fajrP) t.fajr = t.sunrise - fajrP;
  if (!isMin(p.isha)) {
    const ishaP = portion(p.isha);
    if (isNaN(t.isha) || fixHour(t.isha - t.sunset) > ishaP) t.isha = t.sunset + ishaP;
  } else {
    t.isha = t.sunset + (minutes(p.isha) + (ramadan && method === 4 ? 30 : 0)) / 60;
  }
  if (!p.maghrib) t.maghrib = t.sunset;

  const hm = (x) => {
    if (isNaN(x)) return null;
    x = fixHour(x + 0.5 / 60);
    const h = Math.floor(x), mi = Math.floor((x - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  };
  return { fajr: hm(t.fajr), sunrise: hm(t.sunrise), dhuhr: hm(t.dhuhr), asr: hm(t.asr), maghrib: hm(t.maghrib), isha: hm(t.isha) };
}
