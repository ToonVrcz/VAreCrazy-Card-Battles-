// Local load simulation (audit 2026-12-15). In-memory PGlite, no Supabase. N rooms x 2 seats, every seat polls every 1.5 s and bots play.
// Run: ROOMS=50 SECONDS=60 npx tsx scripts/load-sim.ts   — measures the app layer only (PGlite is one in-process connection, so DB numbers are a rough upper bound on serialization, not Supabase).
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate.ts';
import { CardService } from '../src/server/service.ts';
import { Rooms } from '../src/server/rooms.ts';
import { botPick } from '../src/engine/bot.ts';
const N = Number(process.env.ROOMS ?? 50), SECONDS = Number(process.env.SECONDS ?? 60), POLL = 1500;
const db = new PGlite(); await migrateUp(db);
const svc = new CardService(db, '/tmp/vcz-load-storage');
await svc.createUser('a@x.com', 'password123', 'super_admin');
const u = (await svc.login('a@x.com', 'password123')).user;
for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(u, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
const rooms = new Rooms(svc);
type R = { code: string; tok: [string, string]; v: number; done: boolean };
const rs: R[] = [];
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const a = await rooms.create(undefined, undefined, undefined, {}); const b = await rooms.join(a.code);
  await rooms.view(a.code, b.token); await rooms.ready(a.code, b.token, true); await rooms.start(a.code, a.token);
  rs.push({ code: a.code, tok: [a.token, b.token], v: -1, done: false });
}
console.log(`setup ${N} rooms: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const lat: Record<string, number[]> = { poll: [], act: [] }; let errors = 0, bytes = 0, polls = 0, acts = 0;
const timed = async <T>(k: string, f: () => Promise<T>): Promise<T | undefined> => { const s = performance.now(); try { return await f(); } catch (e) { errors++; if (errors < 4) console.log('ERR', k, String(e).slice(0, 120)); } finally { lat[k].push(performance.now() - s); } };
const stopAt = Date.now() + SECONDS * 1000;
async function seat(r: R, s: 0 | 1) {
  await new Promise(res => setTimeout(res, Math.random() * POLL));
  while (Date.now() < stopAt && !r.done) {
    const v: any = await timed('poll', () => rooms.view(r.code, r.tok[s], r.v)); polls++;
    if (v) { bytes += JSON.stringify(v).length; r.v = v.version ?? r.v; if (v.status === 'finished') { r.done = true; break; }
      const row: any = (await db.query<any>(`SELECT state, status FROM play_rooms WHERE code=$1`, [r.code])).rows[0];   // bot brain reads the full state (not timed; a real client sends its own click)
      const g = row.state; if (row.status === 'playing' && g && g.winner == null && (g.pending ? g.pending.responder : g.active) === s) { const a = botPick(g); await timed('act', () => rooms.act(r.code, r.tok[s], a)); acts++; } }
    await new Promise(res => setTimeout(res, POLL));
  }
}
await Promise.all(rs.flatMap(r => [seat(r, 0), seat(r, 1)]));
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
const row = (k: string) => `${k}: n=${lat[k].length} p50=${pct(lat[k], .5).toFixed(0)}ms p95=${pct(lat[k], .95).toFixed(0)}ms p99=${pct(lat[k], .99).toFixed(0)}ms max=${Math.max(0, ...lat[k]).toFixed(0)}ms`;
console.log(JSON.stringify({ rooms: N, players: N * 2, seconds: SECONDS, pollsPerSec: +(polls / SECONDS).toFixed(1), acts, errors, avgPollBytes: Math.round(bytes / Math.max(1, polls)), finished: rs.filter(r => r.done).length }));
console.log(row('poll')); console.log(row('act'));
process.exit(0);
