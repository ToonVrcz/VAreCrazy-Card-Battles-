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
  await ins('cards', prod.cards.map((c: any) => ({ ...c, created_by: null, draw_tier: c.draw_tier ?? 'common' })));
  for (const t of ['card_effects', 'card_fusion_partners', 'card_story_links', 'card_affiliations', 'affiliation_synergies']) await ins(t, prod[t]);
  for (const r of prod.game_rules) await db.query(`INSERT INTO game_rules(key, value, label, note, status) VALUES ($1,$2::jsonb,$3,$4,$5) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [r.key, JSON.stringify(r.value), r.label, r.note, r.status]).catch(() => db.query(`UPDATE game_rules SET value=$2::jsonb WHERE key=$1`, [r.key, JSON.stringify(r.value)]));
  if (process.env.SIM_V3 !== '0') { for (const f of (process.env.SIM_MIGS ?? '055_element_matrix_v3,056_signature_v2').split(',')) await db.exec(readFileSync(`db/migrations/${f}.up.sql`, 'utf8')); }
  if (process.env.FUS_BONUS) { const [h, a, d, bp] = process.env.FUS_BONUS.split(',').map(Number); await db.query("UPDATE game_rules SET value=$1::jsonb WHERE key='fusion_any_pair'", [JSON.stringify({ enabled: true, hp: h, atk: a, def: d })]); await db.query("UPDATE game_rules SET value=jsonb_set(value,'{bottom_card_percent}',$1::jsonb) WHERE key='fusion_stack_stats'", [String(bp ?? 50)]); }
  if (process.env.DBG) console.log('DBG', JSON.stringify((await db.query<any>("SELECT support->'ops' o FROM cards WHERE character_id='SPL-011'")).rows));
  const rooms: any = new Rooms(svc);
  const { pool, pairs, story } = await rooms.loadPool();
  const cfg = await loadPlayConfig(db as any);
  const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
  const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
  const sigOf = new Map<string, CardDef[]>(); for (const c of pool) if (c.support?.link) sigOf.set(c.support.link, [...(sigOf.get(c.support.link) ?? []), c]);
  const formsOf = (chain: string) => pool.filter((c: CardDef) => c.type === 'character' && (c.level ?? 0) > 15 && c.chain === chain);
  const evo = by.get('EVO-001')!, fus = by.get('FUS-001');
  if (process.env.DBG2) {
    const c = by.get('BOBO-015')!, s = (sigOf.get('bobo') ?? [])[0]; const filler = l15.filter((x: CardDef) => x !== c).slice(0, 30);
    const main = [c, s, ...filler, ...filler.slice(0, 8)].map(x => ({ ...x }));
    let g = createGame([main, main.map(x => ({ ...x }))], 5, 0, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [[], []], cfg } as any) as Game;
    g.players[0].hand = [{ ...c }, { ...s }];
    console.log('hand', g.players[0].hand.map(x => x.id).join(','), 'sig', s?.id, JSON.stringify(s?.support?.ops));
    const hi = g.players[0].hand.findIndex(x => x.id === c.id); g = act(g, { t: 'summon', hand: hi, slot: 0 } as any) as Game;
    const si = g.players[0].hand.findIndex(x => x.id === s.id); console.log('sig idx', si);
    if (si >= 0) { g = act(g, { t: 'cast', hand: si } as any) as Game; const u = g.players[0].field[0]!; console.log('after cast atk', u.atk, 'bonusAtk', u.bonusAtk, 'timed', JSON.stringify(u.timed), 'tempAtk', u.tempAtk, 'nextAtk', JSON.stringify(u.nextAtk)); }
  }
  console.log('pool', pool.length, 'Lv15', l15.length, 'evo/fus', !!evo, !!fus, 'matrix dark:', (cfg as any).elements?.dark?.length ?? JSON.stringify((cfg as any).element_matrix ?? '').slice(0, 40));

  // ---- group membership of Lv15 characters (Game Synergy groups) ----
  const mem = (await db.query<any>(`SELECT c.character_id card, c.chain_id, v.key aff FROM cards c JOIN card_affiliations ca ON ca.card_id=c.id JOIN taxonomy_values v ON v.id=ca.value_id WHERE c.level=15 AND c.card_type='character' AND c.status<>'archived'`)).rows;
  const tiers = new Set<string>((await db.query<any>(`SELECT v.key aff FROM affiliation_synergies s JOIN taxonomy_values v ON v.id=s.affiliation_id`)).rows.map((r: any) => r.aff));
  const groups = new Map<string, CardDef[]>(); for (const r of mem) if (tiers.has(r.aff) && by.get(r.card)) groups.set(r.aff, [...(groups.get(r.aff) ?? []), by.get(r.card)!]);
  const bigGroups = [...groups.entries()].filter(([, v]) => v.length >= 3);
  const storyPartners = (chain: string) => [...new Set(story.filter(s => s.a === chain).map(s => s.b))].map(k => l15.find((x: CardDef) => x.chain === k)).filter(Boolean) as CardDef[];
  console.log('groups>=3:', bigGroups.map(([k, v]) => `${k}:${v.length}`).join(' '), '| story rows', story.length);

  const sigs = (c: CardDef) => (sigOf.get(c.chain!) ?? []);
  function deck(chars: CardDef[], kind: string) {
    const main: CardDef[] = []; const add = (c: CardDef, n: number) => { for (let i = 0; i < n && main.length < 40; i++) main.push(c); };
    for (const c of chars) add(c, 3);
    for (const c of chars) for (const s of sigs(c)) add(s, kind === 'fus' ? +(process.env.SIG_COPIES_FUS ?? process.env.SIG_COPIES ?? 1) : +(process.env.SIG_COPIES ?? 1));
    if (kind === 'evo') add(evo, 3);
    if (kind === 'fus' && fus) add(fus, 3);
    const filler = shuffle(l15.filter((x: CardDef) => !chars.includes(x)));
    // filler: pure cards only (never Evolution/Fusion), keeps archetypes comparable at 40
    let fi = 0; while (main.length < 40) add(filler[fi++ % filler.length], 1);
    const extra = kind === 'evo' ? chars.flatMap(c => formsOf(c.chain!)).slice(0, 15) : [];
    return { main: main.map(x => ({ ...x })), extra: extra.map(x => ({ ...x })) };
  }
  const pick = (kind: string) => {
    if (kind === 'syn') { const [, v] = bigGroups[Math.floor(rnd() * bigGroups.length)]; return deck(shuffle(v).slice(0, 5), 'syn'); }
    if (kind === 'story') { for (let t = 0; t < 30; t++) { const c = l15[Math.floor(rnd() * l15.length)] as CardDef; const p = storyPartners(c.chain!); if (p.length >= 2) return deck([c, ...shuffle(p).slice(0, 4)], 'story'); } return deck(shuffle(l15).slice(0, 5), 'story'); }
    if (kind === 'ctl') return deck(shuffle(l15).slice(0, 5), 'ctl');
    return deck(shuffle(l15).slice(0, 5), kind);   // evo / fus
  };
  let USED = 0, HANDSIG = 0, NULLS = 0, CASTS = 0, GAMES = 0, TURNS = 0;
  function play(a: any, b: any, first: 0 | 1) {
    let g = createGame([a.main, b.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [a.extra, b.extra], cfg } as any) as Game;
    let steps = 0; while (g.winner === null && steps++ < 4000) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
    if (process.env.DBG3 && GAMES < 3) { console.log('--- game', GAMES, 'winner', g.winner, 'turn', g.turn); console.log(g.log.filter(l => /Signature|ฟิวชั่น|ลงสนาม|โจมตี|ใช้/.test(l)).slice(0, 70).join('\n')); }
    USED += g.log.filter(l => /^T\d+: ใช้ /.test(l)).length; HANDSIG += 0;
    if (g.winner === null) NULLS++; CASTS += (g.stats?.[0].cast ?? 0) + (g.stats?.[1].cast ?? 0); GAMES++; TURNS += g.turn;
    return g.winner;
  }
  const kinds = (process.env.KINDS ?? 'syn,story,evo,fus,ctl').split(','), names: Record<string, string> = { syn: 'Synergy', story: 'Story', evo: 'Evo', fus: 'Fusion', ctl: 'Plain' };
  const tot: Record<string, { w: number; n: number }> = Object.fromEntries(kinds.map(k => [k, { w: 0, n: 0 }]));
  const out: any[] = []; const t0 = Date.now();
  for (let i = 0; i < kinds.length; i++) for (let j = i + 1; j < kinds.length; j++) {
    let w = 0;
    for (let k = 0; k < N; k++) { const win = play(pick(kinds[i]), pick(kinds[j]), (k % 2) as 0 | 1) === 0 ? 1 : 0; w += win; tot[kinds[i]].w += win; tot[kinds[i]].n++; tot[kinds[j]].w += 1 - win; tot[kinds[j]].n++; }
    out.push({ a: kinds[i], b: kinds[j], aWin: w / N, n: N });
    console.log(`${names[kinds[i]]} vs ${names[kinds[j]]}: ${names[kinds[i]]} wins ${(100 * w / N).toFixed(0)}%`);
  }
  console.log(`used-lines/game ${(USED / GAMES).toFixed(2)} unfinished ${NULLS}/${GAMES} avg casts/game ${(CASTS / GAMES).toFixed(2)} avg turns ${(TURNS / GAMES).toFixed(1)}`);
  const overall = Object.fromEntries(kinds.map(k => [k, tot[k].w / tot[k].n]));
  console.log('overall', Object.entries(overall).map(([k, v]) => `${names[k]} ${(100 * (v as number)).toFixed(0)}%`).join(' | '), ((Date.now() - t0) / 1000).toFixed(0) + 's');
  writeFileSync(`/tmp/sim/arch-${process.env.TAG ?? 'base'}.json`, JSON.stringify({ out, overall }));
})().catch(e => { console.error(e); process.exit(1); });
