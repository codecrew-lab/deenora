// Qibla: great-circle bearing from the chosen city to the Kaʿbah, plus optional device compass.
const KAABA = { lat: 21.4225, lng: 39.8262 };
const rad = (d) => (d * Math.PI) / 180;
export function qiblaBearing(lat, lng) {
  const a = rad(lat), b = rad(KAABA.lat), d = rad(KAABA.lng - lng);
  return ((Math.atan2(Math.sin(d), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(d)) * 180) / Math.PI + 360) % 360;
}
export function distanceKm(lat, lng) {
  const a = rad(KAABA.lat - lat), b = rad(KAABA.lng - lng);
  const x = Math.sin(a / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(b / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
/** Start listening. Resolves to a stop function; rejects with 'unsupported' | 'denied' | 'nodata'. */
export async function startCompass(onHeading) {
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) throw new Error('unsupported');
  if (typeof DOE.requestPermission === 'function') { let r; try { r = await DOE.requestPermission(); } catch { r = 'denied'; } if (r !== 'granted') throw new Error('denied'); }
  const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  return new Promise((resolve, reject) => {
    let got = false;
    const handler = (e) => {
      let hd = null;
      if (typeof e.webkitCompassHeading === 'number') hd = e.webkitCompassHeading; // iOS: already from magnetic north
      else if (e.absolute && e.alpha != null) hd = (360 - e.alpha + (screen.orientation?.angle || 0)) % 360;
      if (hd == null || Number.isNaN(hd)) return;
      if (!got) { got = true; clearTimeout(to); resolve(stop); }
      onHeading(hd, e.webkitCompassAccuracy);
    };
    const stop = () => window.removeEventListener(type, handler);
    const to = setTimeout(() => { if (!got) { stop(); reject(new Error('nodata')); } }, 2500);
    window.addEventListener(type, handler);
  });
}
