// Single-copy deck check (owner 2026-12-16). Plays bot-vs-bot games on the real engine with the repo seed cards + all migrations (NOT a production dump).
// Compares: the 3 new official decks (one copy of each Lv.15 character) vs the old official decks (3 copies), each against random single-copy decks and round-robin.
// Usage: npx tsx scripts/balance-sim-single.ts [gamesPerPair=16] [seed=7]      (read-only, in-memory DB)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { loadPlayConfig } from '../src/server/play-config';
import { createGame, act, type CardDef, type Game } from '../src/engine/game';
import { botPick } from '../src/engine/bot';

const N = +(process.argv[2] ?? 16), SEED = +(process.argv[3] ?? 7);
let rs = SEED * 9301 + 49297; const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const expand = (s: string) => s.split(' ').flatMap(t => { const m = t.match(/^(.+)x(\d+)$/)!; return Array(+m[2]).fill(m[1]); });

(async () => {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-sim');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
  const rooms: any = new Rooms(svc), { pool, pairs, story } = await rooms.loadPool(), cfg = await loadPlayConfig(db as any);
  const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
  const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
  const free = pool.filter((c: CardDef) => /^(SPL|TRP)-0(0\d|10)$/.test(c.id));
  const formsOf = (chain: string) => pool.filter((c: CardDef) => c.type === 'character' && (c.level ?? 0) > 15 && c.chain === chain);
  const mk = (ids: string[]) => { const main = ids.map(i => ({ ...by.get(i)! })), chains = [...new Set(main.filter(x => x.chain).map(x => x.chain!))];
    return { main, extra: chains.flatMap(k => formsOf(k)).slice(0, 15).map(x => ({ ...x })) }; };
  const sql = readFileSync('db/migrations/088_official_decks_single_copy.up.sql', 'utf8'), nu = [...sql.matchAll(/'(\[[^\]]*\])'::jsonb, '\[\]'/g)].map(m => JSON.parse(m[1]) as string[]);
  const OLD: Record<string, string[]> = {} as any; const OLD_UNUSED: Record<string, string[]> = {
    'หลุมพลาง(เก่า×3)': expand('BAM-015x3 CUTIE-015x3 FUS-001x3 PIKACHU-015x3 POINT-015x3 SKYMOON-015x3 SPL-001x1 SPL-002x1 SPL-003x2 SPL-004x1 SPL-006x1 SPL-007x3 SPL-008x2 TRP-001x1 TRP-004x2 TRP-006x2 TRP-007x1 TRP-008x2 TRP-009x3'),
    'ละลายเกาะ(เก่า×3)': expand('BACKJI-015x3 BOBO-015x3 FUS-001x3 GOD-WA-015x3 NONG-TAENGMO-015x3 PK-015x3 SPL-001x1 SPL-002x2 SPL-004x2 SPL-005x1 SPL-006x1 SPL-007x3 SPL-008x2 SPL-009x2 SPL-010x1 TRP-001x1 TRP-004x1 TRP-007x1 TRP-009x3 TRP-010x1'),
  };
  const base = nu[0];
  const mod = (rm: string[], add: string[]) => { const d = [...base]; for (const r of rm) { const i = d.indexOf(r); if (i < 0) throw new Error('no ' + r); d.splice(i, 1); } return [...d, ...add]; };
  const NEW: Record<string, string[]> = {
    'V0 base': base,
    'V1 -3trap(009) +3 SPL-001/005': mod(['TRP-009', 'TRP-009', 'TRP-009'], ['SPL-001', 'SPL-001', 'SPL-005']),
    'V2 -4trap +2char +2spl': mod(['TRP-009', 'TRP-009', 'TRP-008', 'TRP-008'], ['GOD-WA-015', 'NORMAN-015', 'SPL-001', 'SPL-005']),
    'V3 -6trap +2char +4spl': mod(['TRP-009', 'TRP-009', 'TRP-009', 'TRP-008', 'TRP-008', 'TRP-006'], ['GOD-WA-015', 'NORMAN-015', 'SPL-001', 'SPL-001', 'SPL-005', 'SPL-009']),
  };
  const randomSingle = () => { const d: string[] = shuffle(l15).slice(0, 16).map((c: CardDef) => c.id); const sup: string[] = []; for (const c of shuffle(free)) { for (let k = 0; k < 2 && sup.length < 24; k++) sup.push(c.id); } return [...d, ...sup].slice(0, 40); };
  function play(a: any, b: any, first: 0 | 1) {
    let g = createGame([a.main, b.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [a.extra, b.extra], cfg } as any) as Game;
    for (let s = 0; g.winner === null && s < 4000; s++) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
    return g.winner;
  }
  const all = { ...NEW, ...OLD }, names = Object.keys(all);
  console.log('Lv15', l15.length, 'free support', free.length, 'games/pair', N);
  console.log('deck | vs random single-copy decks (win %)');
  for (const n of names) { let w = 0, t = 0; for (let k = 0; k < N; k++) { const f = (k % 2) as 0 | 1, r = play(mk(all[n]), mk(randomSingle()), f); if (r === 0) w++; t++; } console.log(n, ((100 * w) / t).toFixed(0) + '%', `(${w}/${t})`); }
  console.log('round robin among the NEW decks (row beats column, %)');
  const nn = Object.keys(NEW);
  for (const a of nn) { const row: string[] = []; for (const b of nn) { if (a === b) { row.push('  -'); continue; } let w = 0; for (let k = 0; k < N; k++) if (play(mk(all[a]), mk(all[b]), (k % 2) as 0 | 1) === 0) w++; row.push(((100 * w) / N).toFixed(0).padStart(3)); } console.log(a.padEnd(22), row.join(' ')); }
  console.log('new vs old official decks (new wins %)');
  for (const a of nn) for (const o of Object.keys(OLD)) { let w = 0; for (let k = 0; k < N; k++) if (play(mk(all[a]), mk(all[o]), (k % 2) as 0 | 1) === 0) w++; console.log(a, 'vs', o, ((100 * w) / N).toFixed(0) + '%'); }
})();
