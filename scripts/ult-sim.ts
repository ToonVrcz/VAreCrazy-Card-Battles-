// Partner ultimate balance: each Lv.15 partner plays bot-vs-bot arena games against random partners; only the ultimate differs between partners.
// npx tsx scripts/ult-sim.ts [games per partner]
import { createGame, act, ultEffect, ultText, type CardDef } from '../src/engine/game';
import { botPick } from '../src/engine/bot';
import { arenaPick, arenaUsable, ARENA_MAX, ARENA_DECK } from '../src/engine/arena-deck';
import { DEFAULT_CONFIG } from '../src/engine/config';
import { defs } from '../src/play-entry';

const byId = new Map(defs.map(d => [d.id, d as CardDef]));
const chars = defs.filter(d => d.type === 'character' && d.level === 15 && !d.id.startsWith('FUSR')) as CardDef[];
const support = defs.filter(d => (d.type === 'spell' || d.type === 'trap') && arenaUsable(d as any)) as CardDef[];
let seed = 12345; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const deck = () => [...arenaPick(chars.map(c => ({ id: c.id, tier: 'common' })), 20, rnd, { max: {}, copies: { common: 1 } }), ...arenaPick(support.map(c => ({ id: c.id, tier: 'common' })), ARENA_DECK - 20, rnd, ARENA_MAX.support)].map(id => byId.get(id)!);
const cfg = { ...structuredClone(DEFAULT_CONFIG), elements: {}, synergy: { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} }, fusionAny: null };

const ult = (p: CardDef) => ultText(ultEffect(p));
const N = Number(process.argv[2] ?? 400), out: { name: string; win: number; used: number; text: string }[] = [];
const only = process.argv[3]?.split(',');
for (const p of chars.filter(c => !only || only.includes(c.id))) {
  let wins = 0, used = 0, done = 0;
  for (let i = 0; i < N; i++) {
    seed = 1000 + i * 7919;                                   // every partner meets the same decks, opponents and coin flips
    const me = i % 2 as 0 | 1, foe = chars[Math.floor(rnd() * chars.length)];
    let g = createGame([deck(), deck()], 1 + Math.floor(rnd() * 1e9), Math.floor(i / 2) % 2 as 0 | 1, { interactive: false, cfg });
    for (const s of [0, 1] as const) { const c = s === me ? p : foe; g.players[s].partner = { id: c.id, name: c.name, effect: ultEffect(c), points: 0 }; }
    for (let k = 0; k < 2000 && g.winner === null; k++) g = act(g, botPick(g));
    if (g.winner === null) continue;
    done++; if (g.winner === me) wins++; if (g.players[me].partner!.used) used++;
  }
  out.push({ name: (p.chainName ?? p.name)!, win: 100 * wins / done, used: 100 * used / done, text: ultText(ultEffect(p)) });
  { const r = out[out.length - 1]; console.error(`${r.win.toFixed(1)}\t${r.used.toFixed(0)}\t${p.id}\t${r.name}\t${ult(p)}`); }
}
out.sort((a, b) => b.win - a.win);
for (const r of out) console.log(`${r.win.toFixed(1)}\t${r.used.toFixed(0)}\t${r.name}\t${r.text}`);
