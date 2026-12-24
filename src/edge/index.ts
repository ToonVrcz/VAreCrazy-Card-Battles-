import { Buffer } from 'node:buffer';
(globalThis as any).Buffer ??= Buffer; // Supabase Edge (Deno) has no global Buffer
// Supabase Edge Function entry (Deno). Bundled with esbuild -> single file.
import postgres from 'postgres';
import { CardService } from '../server/service.ts';
import { dispatch } from '../server/api.ts';

const env = (k: string) => (globalThis as any).Deno.env.get(k) as string;
// postgres.js JSON.stringify()s every value bound to a jsonb parameter. Our code already passes JSON text (JSON.stringify(x) + `$n::jsonb`, which is what PGlite expects), so jsonb columns were stored as a JSON *string* (double-encoded): rooms (tokens/profiles/meta) came back as strings and every room poll / join failed. Pass text through unchanged, stringify only real objects.
const jsonText = (x: unknown) => (typeof x === 'string' ? x : JSON.stringify(x));
const sql = postgres(env('SUPABASE_DB_URL'), { max: 3, prepare: false, types: {
  json: { to: 114, from: [114, 3802], serialize: jsonText, parse: (x: string) => JSON.parse(x) },
  jsonb: { to: 3802, from: [], serialize: jsonText } } });
const wrap = (q: any): any => ({
  query: async (text: string, params: unknown[] = []) => {
    const r = await q.unsafe(text, params as any);
    return { rows: Array.from(r), affectedRows: (r as any).count };
  },
  transaction: (fn: (tx: any) => Promise<unknown>) => q.begin((t: any) => fn(wrap(t))),
});
const svc = new CardService(wrap(sql), '/tmp/storage');
// Player reports -> Discord (optional). The webhook URL comes from the DISCORD_WEBHOOK_URL secret, or from the `integrations` table (key 'discord_feedback_webhook'); without either nothing is sent.
{
  const CAT: Record<string, string> = { bug: '🐞 บั๊ก', card: '🃏 การ์ด', idea: '💡 ข้อเสนอ', other: '📝 อื่น ๆ' };
  const okUrl = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(u);
  (globalThis as any).__feedbackHook = async (r: { category: string; message: string; page: string; player: string }) => {
    let url: unknown = env('DISCORD_WEBHOOK_URL');
    if (!okUrl(url)) url = (await sql`SELECT value FROM integrations WHERE key='discord_feedback_webhook'`)[0]?.value;
    if (!okUrl(url)) return;
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      username: 'VAreCrazy รายงานปัญหา', allowed_mentions: { parse: [] },
      embeds: [{ title: CAT[r.category] ?? r.category, description: r.message.slice(0, 1000), color: r.category === 'bug' ? 0xe04040 : 0x8e5bd8,
        fields: [{ name: 'ผู้ส่ง', value: r.player.slice(0, 60) || '-', inline: true }, { name: 'หน้า', value: r.page || '-', inline: true }], timestamp: new Date().toISOString() }] }) });
  };
}
const SB = env('SUPABASE_URL'), KEY = env('SUPABASE_SERVICE_ROLE_KEY');
svc.put = async (path, data, mime) => {
  const r = await fetch(`${SB}/storage/v1/object/card-media/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': mime, 'x-upsert': 'true' }, body: data });
  if (!r.ok) throw new Error('storage ' + r.status);
};
svc.remove = async path => {
  const r = await fetch(`${SB}/storage/v1/object/card-media/${path}`, { method: 'DELETE', headers: { authorization: `Bearer ${KEY}` } });
  if (!r.ok && r.status !== 404) throw new Error('storage ' + r.status);
};
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,x-player-key', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS' };

(globalThis as any).Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const u = new URL(req.url);
  const path = u.pathname.replace(/^\/functions\/v1\/api/, '').replace(/^\/api(?=\/api)/, '') || '/';
  const h: Record<string, string> = {}; req.headers.forEach((v, k) => (h[k] = v));
  const out = await dispatch(svc, { method: req.method, path, query: u.searchParams, headers: h,
    body: async () => new Uint8Array(await req.arrayBuffer()) });
  const isJson = out.type === 'application/json';
  return new Response(isJson ? JSON.stringify(out.data) : (out.data as any), { status: out.status, headers: { ...cors, 'content-type': out.type } });
});
