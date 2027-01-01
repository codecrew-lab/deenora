// Keeps the screen on while something asks for it (reading, counting). Released as soon as nobody does.
const who = new Set(); let lock = null;
async function sync() { try { if (who.size && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock?.request('screen') || null; lock?.addEventListener('release', () => { lock = null; }); if (!who.size) lock?.release(); } else if (!who.size) { await lock?.release(); lock = null; } } catch { /* battery saving, or not offered here */ } }
export function keepAwake(on, name) { if (on) who.add(name); else who.delete(name); sync(); }
document.addEventListener('visibilitychange', sync);
