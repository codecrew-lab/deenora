// IndexedDB. Two stores: "state" holds one record per part of the user's data (prayers, hifz, quran …), so a tap on the
// dhikr counter rewrites only that part; "device" holds things that belong to this device alone, such as what is downloaded.
const NAME = 'deenora', VERSION = 1;
/** Upgrades run in order from the version on the device. Add a step for every new version; never edit an old one. */
const STEPS = { 1: (db) => { db.createObjectStore('state'); db.createObjectStore('device'); } };

const db = await new Promise((done) => {
  let q; try { q = indexedDB.open(NAME, VERSION); } catch { return done(null); }
  q.onupgradeneeded = (e) => { for (let v = e.oldVersion + 1; v <= VERSION; v++) STEPS[v](q.result, q.transaction); };
  q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); done(q.result); };
  q.onerror = q.onblocked = () => done(null); setTimeout(() => done(null), 4000);
});
export const dbReady = () => !!db;
const run = (store, mode, fn) => new Promise((ok, no) => { const tx = db.transaction(store, mode), out = fn(tx.objectStore(store)); tx.oncomplete = () => ok(out?.result); tx.onerror = tx.onabort = () => no(tx.error); });

const last = new Map();
export async function dbRead() {
  if (!db) return null;
  try {
    const o = {}; await run('state', 'readonly', (s) => { s.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { o[c.key] = c.value; last.set(c.key, JSON.stringify(c.value)); c.continue(); } }; });
    return Object.keys(o).length ? o : null;
  } catch { return null; }
}
/** Writes the parts that changed, all together or not at all */
export async function dbWrite(state) {
  const put = Object.entries(state).map(([k, v]) => [k, JSON.stringify(v)]).filter(([k, s]) => s !== undefined && last.get(k) !== s), gone = [...last.keys()].filter((k) => !(k in state));
  if (!put.length && !gone.length) return true;
  try { await run('state', 'readwrite', (o) => { put.forEach(([k, s]) => o.put(JSON.parse(s), k)); gone.forEach((k) => o.delete(k)); }); put.forEach(([k, s]) => last.set(k, s)); gone.forEach((k) => last.delete(k)); return true; } catch (e) { console.warn('DEENORA: could not save', e); return false; }
}
export const deviceGet = async (k) => { try { return await run('device', 'readonly', (s) => s.get(k)); } catch { return undefined; } };
export const deviceSet = async (k, v) => { try { await run('device', 'readwrite', (s) => (v === undefined ? s.delete(k) : s.put(v, k))); } catch { /* unavailable */ } };
