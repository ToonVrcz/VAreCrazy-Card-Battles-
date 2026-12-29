/** Learn-as-you-play (owner 2026-12-28): a new player's first bot games are real games that open one system at a time:
 *  characters -> spells -> traps -> element advantage -> Evolution and Fusion. Pure; the play page stores the progress.
 *  The separate tutorial is not part of this. Card numbers and the rules of every other mode are unchanged. */
import type { CardDef, FusionPair, Game } from './game';
import { DEFAULT_CONFIG, type GameConfig } from './config';

export const LAST_STAGE = 5;
/** The story characters: shown first in the partner choice, and the only opponents of a learn game (automatic, easy abilities, Lv.40 forms). */
export const PARTNERS = ['FOLLOW-YOU-015', 'LALAPING-015', 'SATOSHI-015'];

/** Every Lv.15 character can be the player's partner (owner 2026-12-28); the story characters come first. */
export function partnerChoices(defs: CardDef[]): string[] {
  const all = defs.filter(c => c.type === 'character' && c.level === 15).map(c => c.id);
  return [...PARTNERS.filter(id => all.includes(id)), ...all.filter(id => !PARTNERS.includes(id))];
}

const NEW = ['', '', 'เวท', 'กับดัก', 'ธาตุ', 'วิวัฒนาการและ Fusion'];
/** What the game of `stage` adds, for "next game opens ...". */
export const learnNew = (stage: number): string => NEW[stage] ?? '';
export const learnFoeLp = (stage: number): number | null => (stage === 1 ? 40 : null);

/** Config of a learn game, built on the live rules `base`. */
export function learnCfg(stage: number, base: GameConfig = DEFAULT_CONFIG): GameConfig {
  const c = structuredClone(base);
  if (stage < 4) c.elements = {};
  if (stage < LAST_STAGE) { c.synergy = { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} }; c.fusionAny = null; }
  return c;
}

const EVO_WORDS = /evolution|fusion|วิวัฒนาการ|ฟิวชัน|อีโว/i;
type Def = CardDef & { support?: unknown; text?: string; fx?: { t: string }[] };
const needsEvo = (c: Def) => EVO_WORDS.test([c.text ?? '', ...(c.fx ?? []).map(e => e.t)].join(' '));

export function learnDeck(defs: Def[], partner: string, stage: number, rnd: () => number = Math.random, pairs: FusionPair[] = [], size = 40): CardDef[] {
  const mix = <T>(a: T[]) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const evo = stage >= LAST_STAGE;
  const d: Def[] = [];
  const put = (c: Def | undefined, n = 1) => { for (let i = 0; i < n && c && d.length < size; i++) d.push({ ...c }); };
  const support = (type: string) => mix(defs.filter(c => c.type === type && !c.support && (evo || !needsEvo(c))));
  const take = (list: Def[], n: number) => { for (let i = 0; i < n && list.length; i++) put(list[i % list.length]); };
  if (stage >= 2) take(support('spell'), stage === 2 ? 10 : 7);
  if (stage >= 3) take(support('trap'), 6);
  if (evo) { put(defs.find(c => c.id === 'EVO-001'), 3); put(defs.find(c => c.id === 'FUS-001'), 2); }
  const chars = defs.filter(c => c.type === 'character' && c.level === 15);
  const forms = new Set(defs.filter(c => c.type === 'character' && c.level === 40).map(c => c.chain));
  const paired = new Set(pairs.flatMap(p => [p.a, p.b]));
  // Last game: characters that can evolve or fuse come first, so the new cards have something to work on.
  const rank = (c: Def) => (c.id === partner ? 3 : evo && forms.has(c.chain) ? 2 : evo && paired.has(c.chain!) ? 1 : 0);
  const pool = mix(chars).sort((a, b) => rank(b) - rank(a));
  for (let i = 0; d.length < size && i < pool.length * 3; i++) put(pool[i % pool.length]);
  return d;
}

/** Moves the partner into seat 0's opening hand by swapping it with a card there. */
export function placePartner(g: Game, partner: string): void {
  const p = g.players[0];
  if (p.hand.some(c => c.id === partner)) return;
  const i = p.deck.findIndex(c => c.id === partner);
  if (i < 0 || !p.hand.length) return;
  [p.hand[0], p.deck[i]] = [p.deck[i], p.hand[0]];
}
