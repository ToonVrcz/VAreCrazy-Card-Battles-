// Story Mode ("campaign") scripts: JSON files in db/story/, validated and bundled into the server. Enemy decks never leave the server (publicScript).
import { validateDeck } from '../engine/deck-view.ts';
import type { CardDef } from '../engine/game.ts';
import type { Script, SceneNode, Target, PublicScript } from '../engine/story-types.ts';
export type * from '../engine/story-types.ts';

/** All scripts by story id (filled from db/story/*.json). */
import followYou from '../../db/story/follow-you.json';
import lalaping from '../../db/story/lalaping.json';
import satoshi from '../../db/story/satoshi.json';
import adventure from '../../db/story/adventure.json';
export const SCRIPTS: Record<string, Script> = { 'follow-you': followYou as unknown as Script, 'lalaping': lalaping as unknown as Script, 'satoshi': satoshi as unknown as Script, 'adventure': adventure as unknown as Script };
export const getScript = (id: string): Script | null => SCRIPTS[id] ?? null;
export const listScripts = (): Script[] => Object.values(SCRIPTS);

/** Developer-facing list of problems; [] = valid. */
export function validateScript(input: unknown, pool: Map<string, CardDef>): string[] {
  const s = input as Script, out: string[] = [];
  if (!s || typeof s !== 'object' || !s.id || !Array.isArray(s.duels) || !Array.isArray(s.chapters) || !Array.isArray(s.items)) return ['script: missing id/items/duels/chapters'];
  const items = new Set(s.items.map(i => i.id)), duelIds = new Set<string>(), granted = new Set<string>();
  for (const d of s.duels) {
    if (duelIds.has(d.id)) out.push(`duel ${d.id}: duplicate id`); duelIds.add(d.id);
    const e = validateDeck(d.deck, pool); if (e) out.push(`duel ${d.id}: enemy deck: ${e}`);
    if (d.playerDeck) { const pe = validateDeck(d.playerDeck, pool); if (pe) out.push(`duel ${d.id}: player deck: ${pe}`); }
    if (d.rewardCard && !pool.has(d.rewardCard)) out.push(`duel ${d.id}: unknown rewardCard ${d.rewardCard}`);
    if (!pool.has(d.enemyCard)) out.push(`duel ${d.id}: unknown enemyCard ${d.enemyCard}`);
    if (d.item) { if (!items.has(d.item)) out.push(`duel ${d.id}: item ${d.item} is not in items`); else if (granted.has(d.item)) out.push(`duel ${d.id}: item ${d.item} is granted by another duel too`); granted.add(d.item); }
  }
  const spoilerIn = (n: SceneNode) => !!n.spoiler || n.lines.some(l => l.spoiler);
  const checkScenes = (where: string, ns: SceneNode[], allowSpoiler: boolean) => { for (const n of ns) if (!allowSpoiler && spoilerIn(n)) out.push(`${where}: spoiler content outside a target "after"`); };
  for (const c of s.chapters) for (const n of c.nodes) {
    if (n.kind === 'scene') checkScenes(`chapter ${c.id}`, [n], false);
    else if (n.kind === 'duel') { if (!duelIds.has(n.duel)) out.push(`chapter ${c.id}: duel node ${n.duel} does not exist`); }
    else if (n.kind === 'hub') { for (const r of n.interludes ?? []) { if (!(r.at >= 1 && r.at <= n.targets.length)) out.push(`chapter ${c.id}: interlude at ${r.at} is out of range`); checkScenes(`chapter ${c.id} interlude ${r.at}`, r.scenes, false); }
     for (const t of n.targets as Target[]) {
      if (!duelIds.has(t.duel)) out.push(`target ${t.id}: duel ${t.duel} does not exist`);
      if (!pool.has(t.card)) out.push(`target ${t.id}: unknown card ${t.card}`);
      if (t.map && !(t.map.x >= 0 && t.map.x <= 100 && t.map.y >= 0 && t.map.y <= 100)) out.push(`target ${t.id}: map x/y must be 0-100`);
      checkScenes(`target ${t.id} before`, t.before, false); checkScenes(`target ${t.id} after`, t.after, true);
    } }
  }
  return out;
}

/** The script as sent to players: no enemy decks, no fixed player deck. */
export function publicScript(s: Script): PublicScript {
  return { ...s, duels: s.duels.map(({ deck: _d, evo: _e, playerDeck: _p, ...rest }) => ({ ...rest, fixedDeck: !!_p })) };
}
