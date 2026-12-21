// Balance simulation on the REAL engine + production card data (/tmp/sim/prod.json dumped from production).
// Usage: npx tsx scripts/balance-sim.ts [gamesPerChar=40] [seed=1]   (read-only, in-memory DB; nothing is written to production)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, writeFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { loadPlayConfig } from '../src/server/play-config';
import { createGame, act, type CardDef, type Game } from '../src/engine/game';
import { botPick } from '../src/engine/bot';

const N = +(process.argv[2] ?? 40), SEED = +(process.argv[3] ?? 1);
let rs = SEED * 9301 + 49297; const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

(async () => {
  const prod = JSON.parse(readFileSync('/tmp/sim/prod.json', 'utf8'));
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-sim');
  await db.exec('SET session_replication_role = replica');
  for (const t of ['card_affiliations', 'card_story_links', 'card_fusion_partners', 'card_effects', 'cards', 'evolution_chains', 'taxonomy_values', 'affiliation_synergies']) await db.exec(`DELETE FROM ${t}`);
  const ins = async (t: string, rows: any[]) => { if (rows.length) await db.query(`INSERT INTO ${t} SELECT * FROM jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(rows)]); };
  for (const t of ['taxonomy_values', 'evolution_chains']) await ins(t, prod[t]);
  await ins('cards', prod.cards.map((c: any) => ({ ...c, created_by: null })));
  for (const t of ['card_effects', 'card_fusion_partners', 'card_story_links', 'card_affiliations', 'affiliation_synergies', 'affiliation_skills']) await ins(t, prod[t] ?? []);
  if (process.env.APPLY) await db.exec(readFileSync(process.env.APPLY, 'utf8')); // e.g. APPLY=db/migrations/095_new_chars_6.up.sql: simulate a not-yet-applied migration on the production snapshot
  for (const r of prod.game_rules) await db.query(`INSERT INTO game_rules(key, value, label, note, status) VALUES ($1,$2::jsonb,$3,$4,$5) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [r.key, JSON.stringify(r.value), r.label, r.note, r.status]).catch(() => db.query(`UPDATE game_rules SET value=$2::jsonb WHERE key=$1`, [r.key, JSON.stringify(r.value)]));
  if (process.env.SIM_V3 !== '0') { for (const f of ['055_element_matrix_v3', '056_signature_v2']) await db.exec(readFileSync(`db/migrations/${f}.up.sql`, 'utf8')); }
  const rooms: any = new Rooms(svc);
  const { pool, pairs, story } = await rooms.loadPool();
  const cfg = await loadPlayConfig(db as any);
  const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
  const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
  const sigOf = new Map<string, CardDef[]>(); for (const c of pool) if (c.support?.link) sigOf.set(c.support.link, [...(sigOf.get(c.support.link) ?? []), c]);
  const formsOf = (chain: string) => pool.filter((c: CardDef) => c.type === 'character' && (c.level ?? 0) > 15 && c.chain === chain);
  const evo = by.get('EVO-001')!, fus = by.get('FUS-001');
  console.log('pool', pool.length, 'Lv15', l15.length, 'evo/fus', !!evo, !!fus, 'matrix dark:', (cfg as any).elements?.dark?.length ?? JSON.stringify((cfg as any).element_matrix ?? '').slice(0, 40));

  function build(c: CardDef, withSig: boolean, others: CardDef[]) {
    const main: CardDef[] = [c, c, c]; const sg = sigOf.get(c.chain!) ?? [];
    if (withSig) for (const s of sg) main.push(s, s);
    for (let i = 0; i < 3 && evo; i++) main.push(evo); if (fus) main.push(fus, fus);
    for (const o of others) { if (main.length >= 40) break; for (let i = 0; i < 3 && main.length < 40; i++) main.push(o); }
    const chains = [...new Set(main.filter(x => x.chain).map(x => x.chain!))];
    const extra = chains.flatMap(k => formsOf(k)).slice(0, 15);
    return { main: main.map(x => ({ ...x })), extra: extra.map(x => ({ ...x })) };
  }
  function play(a: { main: CardDef[]; extra: CardDef[] }, b: { main: CardDef[]; extra: CardDef[] }, first: 0 | 1) {
    let g = createGame([a.main, b.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [a.extra, b.extra], cfg } as any) as Game;
    let steps = 0; while (g.winner === null && steps++ < 4000) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
    return { w: g.winner, turns: (g as any).turn ?? 0 };
  }
  const stats: Record<string, { w: number; n: number; ws: number; ns: number; t: number }> = {};
  for (const c of l15) stats[c.id] = { w: 0, n: 0, ws: 0, ns: 0, t: 0 };
  const t0 = Date.now();
  const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean); // e.g. ONLY=BADGUY,SMILE tests only those cards (opponents stay the full Lv15 pool)
  for (const c of l15.filter((x: CardDef) => !ONLY.length || ONLY.some(p => x.id.startsWith(p)))) {
    for (let k = 0; k < N; k++) {
      const withSig = k % 2 === 0, first = (k % 4 < 2 ? 0 : 1) as 0 | 1;
      const pickO = () => shuffle(l15.filter((x: CardDef) => x.chain !== c.chain)).slice(0, 10);
      const oc = shuffle(l15.filter((x: CardDef) => x.chain !== c.chain))[0] as CardDef, ow = rnd() < 0.5;
      const A = build(c, withSig, pickO()), B = build(oc, ow, pickO());
      const r = play(A, B, first), win = r.w === 0 ? 1 : 0;
      const s = stats[c.id]; s.n++; s.w += win; s.t += r.turns; if (withSig) { s.ns++; s.ws += win; }
    }
  }
  const rows = l15.filter((c: CardDef) => stats[c.id].n > 0).map((c: CardDef) => ({ id: c.id, el: c.element, hp: c.hp, atk: c.atk, def: c.def, wr: stats[c.id].w / stats[c.id].n, wrSig: stats[c.id].ws / Math.max(1, stats[c.id].ns), wrNo: (stats[c.id].w - stats[c.id].ws) / Math.max(1, stats[c.id].n - stats[c.id].ns), n: stats[c.id].n, turns: stats[c.id].t / stats[c.id].n }));
  writeFileSync(`/tmp/sim/result-${process.env.SIM_V3 === '0' ? 'prod' : 'v3'}.json`, JSON.stringify(rows));
  console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'games', rows.length * N);
})().catch(e => { console.error(e); process.exit(1); });
