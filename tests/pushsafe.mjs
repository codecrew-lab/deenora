// What a stranger can do with the public key: nothing useful.
import fs from 'node:fs'; const c = fs.readFileSync(new URL('../assets/js/services/config.js', import.meta.url), 'utf8'), U = c.match(/SUPABASE_URL = '([^']+)/)[1], K = c.match(/SUPABASE_KEY = '([^']+)/)[1];
let bad = 0; const say = (ok, ...x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...x); };
const f = (p, o = {}) => fetch(U + p, { ...o, headers: { apikey: K, 'Content-Type': 'application/json', ...o.headers } }), rpc = (n, b) => f('/rest/v1/rpc/' + n, { method: 'POST', body: JSON.stringify(b) });
const keys = { p_p256dh: 'B'.repeat(87), p_auth: 'a'.repeat(22) }; let r;
r = await f('/rest/v1/push_devices?select=*'); say(!r.ok, 'device list cannot be read', r.status);
r = await rpc('push_due', { p_key: 'x' }); say(!r.ok, 'due list refused', r.status);
r = await rpc('push_gone', { p_key: 'x', p_ids: [] }); say(!r.ok, 'removal by id refused', r.status);
r = await rpc('push_key_ok', { p_key: 'x' }); say(!r.ok, 'key check refused', r.status);
r = await rpc('push_save', { p_endpoint: 'https://example.com/x', ...keys, p_minutes: [] }); say(!r.ok, 'only real push services accepted', r.status);
r = await rpc('push_save', { p_endpoint: 'https://fcm.googleapis.com/x', ...keys, p_minutes: Array(501).fill(1) }); say(!r.ok, 'too many times refused', r.status);
r = await f('/functions/v1/push-send', { method: 'POST', body: '{}' }); say(r.status === 401, 'sender refuses without the key', r.status);
r = await f('/functions/v1/push-send', { method: 'POST', body: '{}', headers: { 'x-push-key': 'wrong' } }); say(r.status === 401, 'sender refuses a wrong key', r.status);
console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
