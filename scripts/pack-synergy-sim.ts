// Pack Synergy sim (owner 2026-12-29): each pack is a SECOND team of its characters, on top of the 7 adventure teams. Copy of synergy-team-sim.ts with 63 characters.
// Original: Real engine + repo seed cards, in-memory DB, NOT production. Cards = production snapshot /tmp/sim/prod.json (see balance-sim.ts); APPLY=<migration.sql> adds one that is not applied yet.
// Usage: npx tsx scripts/synergy-team-sim.ts [gamesPerPair=24] [seed=3] [copies=2]     env BASE='{"t1":{"def":1,"hp":4},...}' to override base buffs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { loadPlayConfig } from '../src/server/play-config';
import { createGame, act, type CardDef, type Game } from '../src/engine/game';
import { botPick } from '../src/engine/bot';

const N = +(process.argv[2] ?? 24), SEED = +(process.argv[3] ?? 3), COP = +(process.argv[4] ?? 2);
let rs = SEED * 9301 + 49297; const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const TEAMS: Record<string, string> = {
  t1: 'CUTIE DNMAN LINLADA MON PIKACHU SMILE NOTE FORGE-APPRENTICE LANTERN-CHILD RAIN-COURIER MIRROR-SCRIBE', t2: 'JAOJAY SKYRA MELON ASUNA GOD-WA POINT MELODY ALPHA-HOUND ALPHA-MOTHER MIST-WALKER BOOK-GHOST', t3: 'BAM BAMMIE BOBO NONG-TAENGMO SOMYES BADGUY NENE FOREST-SEEKER WOLF-CUB LOST-SOUL EMBER-SQUIRE',
  t4: 'MIKI PKXCY THAI26 I-M-GRAPE LEON-S-KENNEDY FOLLOW-YOU CAT CLOAKED-COPTER COPTER PILGRIM MARKET-CAT', t5: 'LORDNAM PK TAN CHAEM 1GOKU LALAPING KK MOONFANG RELIC-KEEPER CHOIR-SISTER VINE-GOLEM', t6: 'BABY NORMAN OUFILLING SKYMOON TEE THAI32 LEGO MAP-KEEPER CRYSTAL-WARDEN FEAST-KNIGHT LAMP-NURSE CAVE-CUB', t7: 'BACKJI LUCKY ZEESKY THOMAS WENDYWENDIE SATOSHI DISCIPLE SHADE-BROKER BUBBLE-SPRITE PAGE-SPRITE HARBOR-BOATMAN',
  FY: 'FOLLOW-YOU COPTER ALPHA-MOTHER WOLF-CUB FOREST-SEEKER RELIC-KEEPER DISCIPLE MOONFANG CLOAKED-COPTER ALPHA-HOUND MAP-KEEPER', LP: 'LALAPING CRYSTAL-WARDEN LANTERN-CHILD CHOIR-SISTER PILGRIM BUBBLE-SPRITE FEAST-KNIGHT SHADE-BROKER FORGE-APPRENTICE MIST-WALKER LOST-SOUL',
  ST: 'SATOSHI LAMP-NURSE CAVE-CUB PAGE-SPRITE HARBOR-BOATMAN EMBER-SQUIRE MARKET-CAT RAIN-COURIER MIRROR-SCRIBE VINE-GOLEM BOOK-GHOST' };
const PACK: Record<string, any> = process.env.PACK ? JSON.parse(process.env.PACK) : {};   // {FY:{hp,atk,def,skill}}
const BASE: Record<string, { hp?: number; atk?: number; def?: number }> = process.env.BASE ? JSON.parse(process.env.BASE) : {
  t1: { def: 1, hp: 1 }, t2: { def: 1, hp: 5 }, t3: { hp: 3, def: 1 }, t4: { atk: 1, def: 1, hp: 3 }, t5: { atk: 2, hp: 3 }, t6: { atk: 2, hp: 3 }, t7: { atk: 2, hp: 5, def: 1 } };
// team skills (env SKILLS='{}' = none; env SKILLS=json overrides)
const SKILLS: Record<string, any> = process.env.SKILLS ? JSON.parse(process.env.SKILLS) : {
  t1: { min: 5, kind: 'damage_lp', amount: 5 }, t2: { min: 4, kind: 'draw' }, t3: { min: 7, kind: 'heal_lp', amount: 3 }, t4: { min: 3, kind: 'cut', amount: 5, once: true },
  t5: { min: 5, kind: 'survive', once: true }, t6: { min: 4, kind: 'cut', amount: 5 }, t7: { min: 4, kind: 'draw' } };
const MULT: Record<number, number> = { 2: 1, 3: 1.5, 4: 2, 5: 2.5, 6: 3, 7: 3.5 }, round = (x: number) => Math.floor(x + 0.5);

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
  const rooms: any = new Rooms(svc), { pool, pairs, story } = await rooms.loadPool(), base = await loadPlayConfig(db as any);
  const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
  const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
  const free = pool.filter((c: CardDef) => /^(SPL|TRP)-0(0\d|10)$/.test(c.id));
  const formsOf = (chain: string) => pool.filter((c: CardDef) => c.type === 'character' && (c.level ?? 0) > 15 && c.chain === chain);
  const mkCfg = (on: boolean) => { const cfg: any = structuredClone(base); const groups: any = {}, members: any = {};
    if (on) for (const [t, names] of Object.entries(TEAMS)) { groups[t] = [];
      for (let n = 2; n <= 7; n++) for (const st of ['hp', 'atk', 'def'] as const) { const b = ((BASE[t] ?? PACK[t]) as any)?.[st]; if (b) groups[t].push({ min: n, stat: st, amount: round(b * MULT[n]), stacks: 1 }); }
      for (const nm of names.split(' ')) { const c = by.get(nm + '-015'); if (!c) { console.log('missing', nm); continue; } for (const x of [c, ...formsOf(c.chain!)]) (members[x.id] ??= []).push(t); } }
    cfg.synergy = { cap: { hp: 14, def: 6, atk: 5 }, groups, members, names: {}, skills: on ? { ...SKILLS, ...Object.fromEntries(Object.entries(PACK).filter(([, v]: any) => v.skill).map(([k, v]: any) => [k, v.skill])) } : {} }; return cfg; };
  const mk = (ids: string[]) => { const main = ids.map(i => ({ ...by.get(i)! })), chains = [...new Set(main.filter(x => x.chain).map(x => x.chain!))];
    return { main, extra: chains.flatMap(k => formsOf(k)).slice(0, 15).map(x => ({ ...x })) }; };
  const supports = () => { const sup: string[] = []; for (const c of shuffle(free)) for (let k = 0; k < 2 && sup.length < 24; k++) sup.push(c.id); return sup; };
  const teamDeck = (t: string) => { const ids = TEAMS[t].split(' ').map(x => x + '-015'); const pick = shuffle(ids).slice(0, 8), ch: string[] = ids.length > 10 ? [...ids, ...shuffle(ids).slice(0, 5)] : [...pick, ...pick];
    const others = shuffle(l15.filter((c: CardDef) => !ids.includes(c.id))).slice(0, 16 - ch.length).map((c: CardDef) => c.id); return [...ch, ...others, ...supports()]; };
  const randDeck = () => [...shuffle(l15).slice(0, 16).map((c: CardDef) => c.id), ...supports()];
  function play(a: any, b: any, first: 0 | 1, cfg: any) {
    let g = createGame([a.main, b.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [a.extra, b.extra], cfg } as any) as Game;
    for (let s = 0; g.winner === null && s < 4000; s++) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
    return g.winner;
  }
  if (Object.values(TEAMS).some(v => v.split(' ').some(n => !by.has(n + '-015')))) { console.error('cards missing from the pool: results would be meaningless'); process.exit(1); }
  const ON = mkCfg(true), OFF = mkCfg(false);
  console.log(`games/pair ${N}, team copies ${COP}, base ${JSON.stringify(BASE)}`);
  console.log('team | vs random decks: synergy OFF % | synergy ON %');
  for (const t of (process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(TEAMS))) { let w0 = 0, w1 = 0;
    for (let k = 0; k < N; k++) { const f = (k % 2) as 0 | 1; if (!process.env.NOOFF && play(mk(teamDeck(t)), mk(randDeck()), f, OFF) === 0) w0++; if (play(mk(teamDeck(t)), mk(randDeck()), f, ON) === 0) w1++; }
    console.log(t, (100 * w0 / N).toFixed(0) + '%', (100 * w1 / N).toFixed(0) + '%'); }
})();
