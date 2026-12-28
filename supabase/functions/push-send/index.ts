// Sends the due reminder signals. Called by the database every minute that something is due (0002_push.sql).
// The signal carries only the minute; the device finds its own words.
import webpush from 'npm:web-push@3.6.7';

const URL_ = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
webpush.setVapidDetails('https://codecrew-lab.github.io/deenora/', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);
const rpc = (name: string, body: unknown) => fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

Deno.serve(async (req) => {
  const p_key = req.headers.get('x-push-key') || '';
  if (!p_key) return new Response('not allowed', { status: 401 });
  let sent = 0, failed = 0; const gone: string[] = [];
  for (let round = 0; round < 20; round++) {
    const r = await rpc('push_due', { p_key });
    if (!r.ok) return new Response('not allowed', { status: 401 });
    const due = await r.json();
    for (let i = 0; i < due.length; i += 50) {
      await Promise.all(due.slice(i, i + 50).map(async (d: { id: string; endpoint: string; p256dh: string; auth: string; at: number | null }) => {
        if (!d.at) return;
        try { await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify({ at: d.at }), { TTL: 900, urgency: 'high', timeout: 10000 }); sent++; }
        catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) gone.push(d.id); else { failed++; console.error('push failed', c ?? (e as Error).message); } }
      }));
    }
    if (due.length < 400) break;
  }
  if (gone.length) await rpc('push_gone', { p_key, p_ids: gone });
  return Response.json({ sent, failed, removed: gone.length });
});
