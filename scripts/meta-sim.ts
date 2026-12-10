// Archetype simulation: Synergy / Story / Evolution / Fusion decks vs each other (real engine + production data in /tmp/sim/prod.json, in-memory DB).
// Usage: npx tsx scripts/archetype-sim.ts [gamesPerPair=100] [seed=1]   (env SYN_MOD=1 applies tuning overrides, see below)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, writeFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { loadPlayConfig } from '../src/server/play-config';
import { createGame, act, type CardDef, type Game } from '../src/engine/game';
import { botPick } from '../src/engine/bot';

const MODE = process.env.MODE ?? "rr", N = +(process.argv[2] ?? 100), SEED = +(process.argv[3] ?? 1);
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
  await ins('cards', prod.cards.map((c: any) => ({ ...c, created_by: null, draw_tier: c.draw_tier ?? 'common' })));
  for (const t of ['card_effects', 'card_fusion_partners', 'card_story_links', 'card_affiliations', 'affiliation_synergies']) await ins(t, prod[t]);
  for (const r of prod.game_rules) await db.query(`INSERT INTO game_rules(key, value, label, note, status) VALUES ($1,$2::jsonb,$3,$4,$5) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [r.key, JSON.stringify(r.value), r.label, r.note, r.status]).catch(() => db.query(`UPDATE game_rules SET value=$2::jsonb WHERE key=$1`, [r.key, JSON.stringify(r.value)]));
  if (process.env.SIM_V3 !== '0') { for (const f of (process.env.SIM_MIGS ?? '055_element_matrix_v3,056_signature_v2').split(',')) await db.exec(readFileSync(`db/migrations/${f}.up.sql`, 'utf8')); }
  if (process.env.FUS_BONUS) { const [h, a, d, bp] = process.env.FUS_BONUS.split(',').map(Number); await db.query("UPDATE game_rules SET value=$1::jsonb WHERE key='fusion_any_pair'", [JSON.stringify({ enabled: true, hp: h, atk: a, def: d })]); await db.query("UPDATE game_rules SET value=jsonb_set(value,'{bottom_card_percent}',$1::jsonb) WHERE key='fusion_stack_stats'", [String(bp ?? 50)]); }
  if (process.env.DBG) console.log('DBG', JSON.stringify((await db.query<any>("SELECT support->'ops' o FROM cards WHERE character_id='SPL-011'")).rows));
  if (process.env.SYN_MODE) {   // e.g. SYN_MODE=others:2:2:14:5 -> scale hp x2, def x2 for every group except among-us / goose-goose-duck; cap hp 14 def 5.  all:... scales every group.
    const [mode, kh, kd, ch, cd] = process.env.SYN_MODE.split(':'); const skip = mode === 'others' ? "AND v.key NOT IN ('among-us','goose-goose-duck')" : '';
    await db.exec(`UPDATE affiliation_synergies s SET amount = amount * CASE s.stat WHEN 'hp' THEN ${+kh} ELSE ${+kd} END FROM taxonomy_values v WHERE v.id = s.affiliation_id ${skip}`);
    await db.query("UPDATE game_rules SET value=$1::jsonb WHERE key='synergy_cap'", [JSON.stringify({ hp: +ch, def: +cd })]);
  }
  const rooms: any = new Rooms(svc);
  const { pool, pairs, story } = await rooms.loadPool();
  const cfg = await loadPlayConfig(db as any);
  const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
  const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
  const sigOf = new Map<string, CardDef[]>(); for (const c of pool) if (c.support?.link) sigOf.set(c.support.link, [...(sigOf.get(c.support.link) ?? []), c]);
  function play(a: any, b: any, first: 0 | 1) {
    let g = createGame([a.main, b.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [a.extra ?? [], b.extra ?? []], cfg } as any) as Game;
    let steps = 0; while (g.winner === null && steps++ < 4000) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
    return g;
  }
  const mk = (spec: { main: Record<string, number>; extra?: string[] }) => ({
    main: Object.entries(spec.main).flatMap(([id, n]) => { const c = by.get(id); if (!c) throw new Error('missing card ' + id); return Array.from({ length: n }, () => ({ ...c })); }),
    extra: (spec.extra ?? []).map(id => { const c = by.get(id); if (!c) throw new Error('missing ' + id); return { ...c }; }),
  });
  const t0 = Date.now();
  if (MODE === 'panel') {
    const panel: any[] = JSON.parse(readFileSync('/tmp/sim/decks.json', 'utf8')), vars: any[] = JSON.parse(readFileSync((process.env.VARIANTS ?? '/tmp/sim/variants.json'), 'utf8'));
    for (const v of vars) { let w = 0, n = 0; for (const d of panel) { if (d.name === v.base) continue; for (let k = 0; k < N; k++) { const g = play(mk(v), mk(d), (k % 2) as 0 | 1); if (g.winner === 0) w++; n++; } } console.log(`${v.name}\t${(100 * w / n).toFixed(1)}%\tn=${n}`); }
    console.log(((Date.now() - t0) / 1000).toFixed(0) + 's'); return;
  }
  if (MODE === 'rr') {
    const decks: any[] = JSON.parse(readFileSync(process.env.DECKS ?? '/tmp/sim/decks.json', 'utf8')).filter((d: any) => !process.env.GROUP || d.group === process.env.GROUP);
    for (const d of decks) { const n = Object.values(d.main as Record<string, number>).reduce((s, x) => s + x, 0); if (n !== 40) throw new Error(`${d.name}: ${n} cards`); for (const [id, q] of Object.entries(d.main as Record<string, number>)) if (q > 3) throw new Error(`${d.name}: ${id} x${q}`); if ((d.extra ?? []).length > 15) throw new Error(d.name + ' extra>15'); }
    const stat = decks.map(() => ({ w: 0, n: 0, turns: 0, unf: 0 })); const m: number[][] = decks.map(() => decks.map(() => NaN));
    for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) {
      let w = 0;
      for (let k = 0; k < N; k++) { const g = play(mk(decks[i]), mk(decks[j]), (k % 2) as 0 | 1); const win = g.winner === 0 ? 1 : 0; w += win; stat[i].w += win; stat[j].w += g.winner === 1 ? 1 : 0; stat[i].n++; stat[j].n++; stat[i].turns += g.turn; stat[j].turns += g.turn; if (g.winner === null) { stat[i].unf++; stat[j].unf++; } }
      m[i][j] = w / N; m[j][i] = 1 - w / N;
      console.log(`${decks[i].name} vs ${decks[j].name}: ${(100 * w / N).toFixed(0)}%`);
    }
    const res = decks.map((d, i) => ({ name: d.name, group: d.group, win: stat[i].w / stat[i].n, turns: stat[i].turns / stat[i].n, unfinished: stat[i].unf })).sort((a, b) => b.win - a.win);
    console.log(res.map((r, i) => `${i + 1}. ${r.name} ${(100 * r.win).toFixed(1)}% (avg turns ${r.turns.toFixed(1)}, unfinished ${r.unfinished})`).join('\n'));
    writeFileSync(`/tmp/sim/meta-${process.env.TAG ?? 'rr'}.json`, JSON.stringify({ res, names: decks.map(d => d.name), m }));
  } else {
    // random-deck study: which cards raise / lower win rate (presence vs absence over random legal decks)
    const pickSet = (name: string) => JSON.parse(readFileSync('/tmp/sim/pools.json', 'utf8'))[name] as string[];
    const stPool = pickSet(process.env.POOL ?? 'all'); const allowEvo = process.env.POOL !== 'free';
    const rndDeck = () => {
      const chars = shuffle(l15).slice(0, 6); const main: Record<string, number> = {}; let n = 0; const add = (id: string, q: number) => { const k = Math.min(q, 40 - n, 3 - (main[id] ?? 0)); if (k > 0) { main[id] = (main[id] ?? 0) + k; n += k; } };
      for (const c of chars) add(c.id, 3);
      const useFus = rnd() < 0.35, useEvo = allowEvo && rnd() < 0.3; if (useFus) add('FUS-001', 2 + Math.floor(rnd() * 2)); if (useEvo) add('EVO-001', 2 + Math.floor(rnd() * 2));
      const cand = shuffle([...stPool, ...chars.flatMap(c => (process.env.POOL === 'free' ? [] : (sigOf.get(c.chain!) ?? [])).map(s => s.id))]);
      for (const id of cand) { if (n >= 40) break; add(id, 1 + Math.floor(rnd() * 3)); }
      let fi = 0; const fl = shuffle(l15.filter((x: CardDef) => !chars.includes(x))); while (n < 40) add(fl[fi++ % fl.length].id, 1);
      const extra = useEvo ? chars.flatMap(c => pool.filter((x: CardDef) => x.type === 'character' && (x.level ?? 0) > 15 && x.chain === c.chain).map((x: CardDef) => x.id)).slice(0, 15) : [];
      return { main, extra };
    };
    const seen: Record<string, { w: number; n: number }> = {}; let tot = 0, wins = 0;
    const note = (d: any, won: boolean) => { for (const id of Object.keys(d.main)) { const s = (seen[id] ??= { w: 0, n: 0 }); s.n++; if (won) s.w++; } };
    for (let k = 0; k < N; k++) { const a = rndDeck(), b = rndDeck(); const g = play(mk(a), mk(b), (k % 2) as 0 | 1); if (g.winner === null) continue; tot++; note(a, g.winner === 0); note(b, g.winner === 1); if (k % 200 === 0) console.log('..', k, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
    const rows = Object.entries(seen).filter(([, s]) => s.n >= 25).map(([id, s]) => ({ id, name: by.get(id)?.name, n: s.n, win: s.w / s.n })).sort((x, y) => y.win - x.win);
    console.log('decks played', tot * 2, 'games', tot); for (const r of rows) console.log(`${r.id}\t${r.name}\t${(100 * r.win).toFixed(1)}%\tn=${r.n}`);
    writeFileSync(`/tmp/sim/rand-${process.env.TAG ?? 'x'}.json`, JSON.stringify(rows));
  }
  console.log(((Date.now() - t0) / 1000).toFixed(0) + 's');
})().catch(e => { console.error(e); process.exit(1); });
