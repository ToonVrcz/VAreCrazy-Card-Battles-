// Story Mode enemy tuning: bot-vs-bot on the seed card data (no DB). The "player" side is also driven by the bot, which plays more
// mechanically than a person, so read the rates as a rough guide, not a promise. Usage: npx tsx scripts/story-enemy-sim.ts [games=100]
import { readFileSync } from 'node:fs';
import { createGame, act, ultEffect, type CardDef, type Game } from '../src/engine/game.ts';
import { botPick } from '../src/engine/bot.ts';
import { defs, pairs, story } from '../src/play-entry.ts';

const N = +(process.argv[2] ?? 100);
const fp = JSON.parse(readFileSync(process.env.FP ?? 'docs/story/fusion-pairs-prod-2026-12-11.json', 'utf8'));   // production fusion pairs (the seed has only one)
const pool = new Map<string, CardDef>((defs as any[]).map(c => [c.id, c as CardDef]));
const script = JSON.parse(readFileSync(`db/story/${process.env.STORY ?? 'follow-you'}.json`, 'utf8'));
const sql = readFileSync('db/migrations/072_official_decks.up.sql', 'utf8');
const official = (name: string): { cards: string[]; evo: string[] } => {
  const m = sql.match(new RegExp(`'VAreCrazy', '${name}', '(\\[.*?\\])', '(\\[.*?\\])'`, 's')) ?? sql.match(new RegExp(`'${name}', '(\\[.*?\\])'(?:::jsonb)?, '(\\[.*?\\])'`, 's'));
  if (!m) throw new Error('official deck not found: ' + name);
  return { cards: JSON.parse(m[1]), evo: JSON.parse(m[2]) };
};
const refs: Record<string, { cards: string[]; evo: string[] }> = { 'ละลายเกาะ': official('ละลายเกาะ'), 'หลุมพลาง': official('หลุมพลาง') };
const defsOf = (ids: string[]) => ids.map(id => { const c = pool.get(id); if (!c) throw new Error('unknown card ' + id); return { ...c }; });

let rs = 12345; const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
function play(player: { cards: string[]; evo: string[] }, enemy: { deck: string[]; evo?: string[]; bonusLp?: number }, level: any, playerFirst: boolean): { win: boolean; turns: number } {
  let g: Game = createGame([defsOf(player.cards), defsOf(enemy.deck)], Math.floor(rnd() * 1e9), playerFirst ? 0 : 1, { storyLinks: story, fusionPairs: fp, interactive: true, extras: [defsOf(player.evo), defsOf(enemy.evo ?? [])] });
  if (process.env.PARTNER) {   // both sides have a partner: the boss itself, and a random Lv.15 of the player's deck
    const mine = defsOf(player.cards).filter(c => c.type === 'character' && c.level === 15), boss = pool.get((enemy as any).enemyCard)!, b15 = boss.level === 15 ? boss : [...pool.values()].find(c => c.type === 'character' && c.level === 15 && c.chain === boss.chain) ?? boss;
    [mine[Math.floor(rnd() * mine.length)], b15].forEach((c, s) => { g.players[s].partner = { id: c.id, name: c.name, effect: ultEffect(c), points: 0 }; });
  }
  for (let k = 0; k < ((enemy as any).bonusDraw ?? 0); k++) { const bp = g.players[1]; const c = bp.deck.shift(); if (c) bp.hand.push(c); }
  if (enemy.bonusLp) { g.players[1].lp += enemy.bonusLp; if (process.env.DBG) console.error('LP', g.players[1].lp); }
  if (level === 'hard') { const bp = g.players[1]; const c = bp.deck.shift(); if (c) bp.hand.push(c); }   // same extra opening card the server gives a hard bot
  for (let i = 0; i < 4000 && g.winner === null; i++) {
    const lv = g.active === 0 || (g.pending && (g.pending as any).responder === 0) ? 'normal' : level;
    let a; try { a = botPick(g, lv); } catch { a = null; }
    try { g = act(g, a ?? { t: 'next' }); } catch { try { g = act(g, { t: 'next' }); } catch { try { g = act(g, { t: 'pass' }); } catch { break; } } }
  }
  return { win: g.winner === 0, turns: g.turn };
}
const nameCount = (ids: string[]) => { const m = new Map<string, number>(); for (const id of ids) m.set(pool.get(id)?.name ?? id, (m.get(pool.get(id)?.name ?? id) ?? 0) + 1); return [...m].map(([n, c]) => `${n} ×${c}`).join(', '); };
const rows: any[] = [];
for (const d of script.duels) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(d.id)) continue;
  const refSet = d.playerDeck ? { 'เด็คสำเร็จของด่าน': { cards: d.playerDeck, evo: [] as string[] } } : refs;
  const cells: Record<string, { rate: number; turns: number }> = {};
  for (const [rn, rd] of Object.entries(refSet)) {
    let w = 0, t = 0;
    for (let i = 0; i < N; i++) { const r = play(rd, d, d.level, i % 2 === 0); if (r.win) w++; t += r.turns; }
    cells[rn] = { rate: Math.round(100 * w / N), turns: Math.round(10 * t / N) / 10 };
  }
  rows.push({ id: d.id, enemy: d.enemyName, level: d.level, deck: nameCount(d.deck), cells });
  console.log(JSON.stringify(rows[rows.length - 1]));
}
console.log('\n' + JSON.stringify(rows));
