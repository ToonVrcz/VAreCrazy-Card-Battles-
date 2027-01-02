// Game engine v1 — pure rules, no UI. Rules come from the agreed/proposed game_rules (LP 100, 4 phases, ATK-DEF min 1 x element,
// counter-attack, first player can't attack on turn 1, spells main-phase only, traps face-down & usable from next turn).
// Chain window: with `interactive: true`, when a face-down trap could answer an event the game pauses (g.pending) and the trap's owner
// answers with {t:'respond', back} or {t:'pass'}. Implemented by replaying the original action with the collected answers (deterministic, seeded).
// With `interactive` off (default) the first matching trap fires automatically. Item cards are not included.
import { ULT_PARTS, ULT_TABLE } from './ultimates';
import { elementMultiplier, evolveHp, setActiveElements, type Element } from './combat';
import type { GameConfig } from './config';
import elementsJson from '../../db/seed/elements.json' with { type: 'json' };
const ELEMENT_BEATS: Record<string, string[]> = Object.fromEntries(Object.entries(elementsJson.elements as Record<string, { strong: string[] }>).map(([k, v]) => [k, v.strong]));

export type CardType = 'character' | 'evolution' | 'fusion' | 'spell' | 'trap' | 'item';
import type { Effect, EffectTrigger } from './effects';
import { emit, type GameEvent } from './events';
/** Data-driven Spell/Trap (Signature cards). Everything a card does is described here, never by card id. */
export type TrapTrigger = 'enemy_attack' | 'self_attacked' | 'own_attack' | 'ally_grave' | 'self_destroyed' | 'kill_by_attack' | 'ally_battle_damage' | 'enemy_target' | 'effect_destroy' | 'enemy_trap';
export type SupportWho = 'link' | 'ally' | 'other_ally' | 'enemy' | 'attacker' | 'victim';
export interface SupportOp { op: 'buff' | 'heal' | 'damage' | 'draw' | 'search_evo_top3' | 'negate_target' | 'reduce_numeric' | 'redirect_attack' | 'survive_at_1' | 'reduce_battle_damage' | 'negate_trap' | 'wipe_trap' | 'board_element' | 'wipe_all' | 'wipe_enemy' | 'heal_lp' | 'damage_lp' | 'revive' | 'bounce' | 'equip'; who?: SupportWho; element?: string; def?: number; stat?: 'atk' | 'def' | 'hp'; amount?: number; until?: 'turn' | 'opp_turn' | 'battle' | 'next_attack'; to?: number }
export interface SupportDef { kind: 'spell' | 'trap'; link: string; trigger?: TrapTrigger; source?: 'spell'; ops: SupportOp[] }
export interface CardDef { support?: SupportDef; id: string; name: string; type: CardType; level: number | null; chain: string | null; hp: number | null; atk: number | null; def: number; element: string | null; effects?: Effect[]; chainName?: string | null }
/** Themed Fusion cards (owner 2026-12-21): using the card with exactly its own pair of chains adds this on top of the pair bonus. */
export const THEMED_FUSION: Record<string, { pair: [string, string]; bonus: { hp: number; atk: number; def: number }; bottomPct: number }> = Object.fromEntries(([['FUS-002', 'copter', 'follow-you'], ['FUS-003', 'wolf-cub', 'moonfang'], ['FUS-004', 'alpha-mother', 'alpha-hound'], ['FUS-005', 'forest-seeker', 'relic-keeper'],
  ['FUS-006', 'lalaping', 'crystal-warden'], ['FUS-007', 'mist-walker', 'lost-soul'], ['FUS-008', 'choir-sister', 'lantern-child'], ['FUS-009', 'forge-apprentice', 'feast-knight'],
  ['FUS-010', 'satoshi', 'lamp-nurse'], ['FUS-011', 'mirror-scribe', 'book-ghost'], ['FUS-012', 'vine-golem', 'cave-cub'], ['FUS-013', 'rain-courier', 'harbor-boatman']] as const).map(([id, a, b]) => [id, { pair: [a, b] as [string, string], bonus: { hp: 20, atk: 6, def: 2 }, bottomPct: 50 }]));
/** A themed Fusion card (FUS-002..013) works ONLY with its own character pair (owner 2026-12-22). */
export function themedPairOk(fc: CardDef, x: CardDef, y: CardDef) { const t = THEMED_FUSION[fc.id]; if (!t) return true; return themedFusionBonus(fc, x, y) !== null; }
/** Result card of a themed Fusion (owner 2026-12-22): on a successful fuse the unit becomes this card. It is never in a deck; art = assets/cards/<id>.jpg (placeholder copy of the Fusion card art). */
export const FUSION_TOP: Record<string, string> = { 'FUS-002': 'follow-you', 'FUS-003': 'moonfang', 'FUS-004': 'alpha-mother', 'FUS-005': 'forest-seeker', 'FUS-006': 'lalaping', 'FUS-007': 'mist-walker', 'FUS-008': 'choir-sister', 'FUS-009': 'feast-knight', 'FUS-010': 'satoshi', 'FUS-011': 'mirror-scribe', 'FUS-012': 'vine-golem', 'FUS-013': 'rain-courier' };
export const FUSION_RESULT: Record<string, { id: string; name: string }> = { 'FUS-002': { id: 'FUSR-002', name: 'Follow You Sovereign' }, 'FUS-003': { id: 'FUSR-003', name: 'Moonfang Bloodmoon' }, 'FUS-004': { id: 'FUSR-004', name: 'Alpha Mother Queen' }, 'FUS-005': { id: 'FUSR-005', name: 'Forest Seeker Warden' },
  'FUS-006': { id: 'FUSR-006', name: 'LALAPING Crystal Saint' }, 'FUS-007': { id: 'FUSR-007', name: 'Mist Walker Soulkeeper' }, 'FUS-008': { id: 'FUSR-008', name: 'Choir Sister Lanternsong' }, 'FUS-009': { id: 'FUSR-009', name: 'Feast Knight Forgeheart' },
  'FUS-010': { id: 'FUSR-010', name: 'SATOSHI Night Healer' }, 'FUS-011': { id: 'FUSR-011', name: 'Mirror Scribe Hollow Author' }, 'FUS-012': { id: 'FUSR-012', name: 'Vine Golem Forest Cradle' }, 'FUS-013': { id: 'FUSR-013', name: 'Rain Courier Storm Runner' } };
export function themedFusionBonus(fc: CardDef, x: CardDef, y: CardDef) { const t = THEMED_FUSION[fc.id]; if (!t || !x.chain || !y.chain) return null; const [p, q] = t.pair; return (x.chain === p && y.chain === q) || (x.chain === q && y.chain === p) ? t.bonus : null; }
export const RULES = { lp: 100, handMax: 10, startHand: 5, fieldSlots: 7, backSlots: 5, sacrifice: { 40: 1, 70: 2, 99: 3 } as Record<number, number>, sacrificeSameLevel: false, directCap: 60, poison: { dmg: 5, turns: 3 } };
/** Run `fn` with this game's rules snapshot active (RULES + element matrix are module state; the engine is synchronous so this is safe). */
let CFG_ON = false;
function withCfg<T>(cfg: GameConfig | undefined, fn: () => T): T {
  if (!cfg || CFG_ON) return fn();                  // nested calls (act -> legalActions) share the outer snapshot
  CFG_ON = true;
  const old = { lp: RULES.lp, handMax: RULES.handMax, sacrifice: RULES.sacrifice, same: RULES.sacrificeSameLevel };
  RULES.lp = cfg.lp; RULES.handMax = cfg.handMax; RULES.sacrifice = cfg.sacrifice; RULES.sacrificeSameLevel = cfg.sacrificeSameLevel; setActiveElements(cfg);
  try { return fn(); } finally { RULES.lp = old.lp; RULES.handMax = old.handMax; RULES.sacrifice = old.sacrifice; RULES.sacrificeSameLevel = old.same; setActiveElements(null); CFG_ON = false; }
}
export class EngineError extends Error {}

/** Story link: while a unit of chain `a` and a unit of chain `b` are on the SAME side's field, every unit of chain `a` gets the modifiers (directional: one row = one side of the story). Never stacked per duplicate copy of `b`. */
export interface StoryLink { a: string; b: string; name?: string; mods: { stat: 'hp' | 'atk' | 'def'; amount: number }[] }
export interface FusionPair { a: string; b: string; hp: number; atk: number; def: number }
export interface Unit { extra?: number; pend?: { i: number; trig: string }[]; skTry?: number; hitTurn?: boolean; nextAtk?: { amount: number; turn: number }; untargetableTurn?: number; tempAtk?: number; tempDef?: number; splTurn?: Record<string, number>; timed?: { stat: 'atk' | 'def'; amount: number; until: number }[]; auraAtk?: number; auraDef?: number; buffs?: { k: 'passive' | 'story' | 'syn' | 'board' | 'timed' | 'equip'; n: string; stat: 'atk' | 'def' | 'hp'; amt: number }[]; auraHp?: number; synHp?: number; synDef?: number; synAtk?: number; synGroups?: string[]; storyNames?: string[]; used?: Record<string, number>; stacks?: Record<string, number>; fused?: CardDef[]; uid: number; card: CardDef; hp: number; maxHp: number; atk: number; def: number; bonusAtk: number; bonusDef: number; summonedTurn: number; attacked: boolean; lockedUntil: number; poison: number }
/** Partner (owner 2026-12-28): a chosen character standing beside the field. Own attacks and lost units charge its ultimate,
 *  which is that card's own ability. */
export interface Partner { id: string; name: string; effect: Effect; points: number; used?: boolean }
export const ULT = { need: 5, onAttack: 1, onLost: 2, heal: 30, damage: 20, atk: 15, draw: 3 };
const ULT_DRAW: Effect = { trigger: 'on_summon', target: 'self', kind: 'draw', amount: ULT.draw, limit: 'none', text: `จั่ว ${ULT.draw} ใบ` };
/** The kind of the card's own ability, made clearly stronger than a spell card and usable once a game (owner 2026-12-28):
 *  the whole board, one fixed number per kind (`ULT`), nothing permanent, no discard. Searching for an Evolution (none here) draws. */
export function ultEffect(card: CardDef): Effect {
  const ops = ULT_TABLE[card.id];
  if (ops) { const k = ULT_PARTS[ops[0]].kind; return { trigger: 'on_summon', target: 'allies', kind: k, amount: 0, limit: 'none', text: ultParts(ops), ops }; }
  const e = card.effects?.[0];
  if (!e || e.kind === 'search_evo' || e.kind === 'draw') return ULT_DRAW;
  const kind = e.kind === 'maxhp' ? 'heal' : e.kind, foes = kind === 'damage' || (kind === 'atk' && e.amount < 0);
  const amount = kind === 'heal' ? ULT.heal : kind === 'damage' ? ULT.damage : kind === 'atk' ? (e.amount < 0 ? -ULT.atk : ULT.atk) : 0;
  return { trigger: 'on_summon', target: foes ? 'enemies' : 'allies', kind, amount, limit: 'none', text: e.text };
}
const ultParts = (ops: string) => [...ops].map(k => ULT_PARTS[k][ops.length > 1 ? 'half' : 'strong']).join(' + ');
export function ultText(e: Effect): string {
  if (e.ops) return ultParts(e.ops);
  const who = e.target === 'enemies' ? 'ศัตรูทั้งกระดาน' : 'ฝ่ายเราทั้งกระดาน';
  if (e.kind === 'draw') return `จั่ว ${e.amount} ใบ`;
  if (e.kind === 'damage') return `${who}เสีย HP ${e.amount}`;
  if (e.kind === 'heal') return `${who}ฟื้น HP ${e.amount}`;
  if (e.kind === 'protect') return `${who} ศัตรูเลือกเป็นเป้าเอฟเฟกต์ไม่ได้ ถึงจบเทิร์นศัตรู`;
  return e.amount < 0 ? `${who} ATK −${-e.amount} ถึงจบเทิร์นศัตรู` : `${who} ATK +${e.amount} ถึงจบเทิร์น`;
}
/** Whether pressing it now would do anything (points are never spent on nothing). */
function ultUsable(g: Game, pi: 0 | 1, e: Effect): boolean {
  if (e.ops) return [...e.ops].some(k => partUsable(g, pi, k));
  if (e.kind === 'draw') return g.players[pi].deck.length > e.amount;   // drawing the last card loses
  if (e.target === 'enemies') return units(g.players[other(pi)]).length > 0;
  return units(g.players[pi]).some(u => e.kind !== 'heal' || u.hp < u.maxHp);
}
/** Field slots of `side`, strongest (ATK) first; `pick` = which units count. */
const byAtk = (g: Game, side: 0 | 1, pick: (u: Unit) => boolean = () => true) => g.players[side].field.map((u, i) => (u && pick(u) ? i : -1)).filter(i => i >= 0).sort((a, b) => effAtk(g.players[side].field[b]!) - effAtk(g.players[side].field[a]!));
const ready = (g: Game, u: Unit) => u.summonedTurn !== g.turn && g.turn >= u.lockedUntil;
/** Whether one part of a partner ultimate would change anything right now. */
function partUsable(g: Game, pi: 0 | 1, k: string): boolean {
  const me = g.players[pi], opp = other(pi), en = g.players[opp];
  switch (k) {
    case 'A': case 'H': case 'I': return units(en).length > 0;
    case 'B': case 'M': case 'O': return byAtk(g, opp, u => targetable(g, u)).length > 0;
    case 'C': return true;
    case 'D': return units(me).some(u => u.hp < u.maxHp);
    case 'E': return me.lp < (g.cfg?.lp ?? RULES.lp);
    case 'F': case 'G': case 'K': return units(me).length > 0;
    case 'J': return me.deck.length > 3;   // drawing the last card loses
    case 'L': return me.hand.length < RULES.handMax && me.grave.some(c => c.type === 'character' && !isForm(c));
    case 'N': return en.back.some(b => b && b.equip === undefined);
    case 'P': return g.turn > 1 && g.turn >= me.noAttackUntil && byAtk(g, pi, u => ready(g, u)).length > 0;
    default: return false;
  }
}
/** Runs one part; `strong` = it is the only part. Parts that cannot act are skipped. */
function runPart(g: Game, pi: 0 | 1, k: string, strong: boolean, src: Unit) {
  if (!partUsable(g, pi, k)) return;
  const me = g.players[pi], opp = other(pi), en = g.players[opp], name = src.card.name, n = ULT_PARTS[k].n[strong ? 0 : 1];
  const hit = (slot: number, amount: number) => { const u = en.field[slot]; if (!u) return; const fx = targetTrap(g, opp, u); if (!fx.negate) damageUnit(g, opp, slot, cut(amount, fx), pi, true, name); };
  const mod = (side: 0 | 1, stat: 'atk' | 'def', amount: number, until: 'turn' | 'opp_turn') => g.players[side].field.forEach(u => { if (u) addMod(g, side, u, stat, amount, until, name); });
  switch (k) {
    case 'A': en.field.forEach((u, i) => { if (u) hit(i, n); }); break;
    case 'B': hit(byAtk(g, opp, u => targetable(g, u))[0], n); break;
    case 'C': dealLp(g, opp, n, pi); break;
    case 'D': me.field.forEach(u => { if (!u) return; const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + n); if (u.hp > b) emit(g, { t: 'heal', p: pi, card: u.card.name, v: u.hp - b, src: name }); }); break;
    case 'E': healLp(g, pi, n, name); break;
    case 'F': mod(pi, 'atk', n, 'turn'); break;
    case 'G': mod(pi, 'def', n, 'opp_turn'); break;
    case 'H': mod(opp, 'atk', -n, 'opp_turn'); break;
    case 'I': mod(opp, 'def', -n, 'turn'); break;
    case 'J': { const c = strong ? 3 : 1; let got = 0; for (let i = 0; i < c && me.deck.length > 1; i++) if (draw(g, pi)) got++; if (got) emit(g, { t: 'draw', p: pi, v: got, src: name }); break; }
    case 'K': for (const i of strong ? byAtk(g, pi) : [byAtk(g, pi).sort((a, b) => me.field[a]!.hp - me.field[b]!.hp)[0]]) { const u = me.field[i]!; u.untargetableTurn = g.turn + 1; emit(g, { t: 'protect', p: pi, card: u.card.name }); } break;
    case 'L': reviveFromGrave(g, pi, strong ? 2 : 1, name); break;
    case 'M': { const all = byAtk(g, opp, u => targetable(g, u)), slot = strong ? all[0] : all.sort((a, b) => en.field[a]!.hp - en.field[b]!.hp)[0]; hit(slot, en.field[slot]!.hp + 99999); break; }
    case 'N': { let left = n; en.back.forEach((b, i) => { if (b && b.equip === undefined && left > 0) { left--; en.grave.push(b.card); en.back[i] = null; log(g, `${name}: ทำลาย ${b.card.name}`); emit(g, { t: 'ability', p: pi, card: name, why: `ทำลาย ${b.card.name}` }); } }); break; }
    case 'O': for (const i of byAtk(g, opp, u => targetable(g, u)).slice(0, n)) { const u = en.field[i]!; u.lockedUntil = Math.max(u.lockedUntil, g.turn + 2); emit(g, { t: 'ability', p: opp, card: u.card.name, why: 'โจมตีไม่ได้ในเทิร์นถัดไป' }); } break;
    case 'P': { const u = me.field[byAtk(g, pi, x => ready(g, x))[0]]!; if (u.attacked) u.attacked = false; else u.extra = (u.extra ?? 0) + 1; if (n) addMod(g, pi, u, 'atk', n, 'turn', name); emit(g, { t: 'ability', p: pi, card: u.card.name, why: 'โจมตีได้อีก 1 ครั้ง' }); break; }
  }
}
export interface Player { partner?: Partner; extra?: CardDef[]; lp: number; deck: CardDef[]; hand: CardDef[]; field: (Unit | null)[]; back: ({ card: CardDef; setTurn: number; equip?: number } | null)[]; grave: CardDef[]; summoned: boolean; evolved: boolean; sigUsed: boolean; noAttackUntil: number }
export interface TargetInfo { side: 'ally' | 'enemy'; kind: 'atk' | 'heal' | 'damage' | 'discard' | 'revive'; amount: number; text: string; source: string; choices: { slot: number; id: string; name: string; hp: number; maxHp: number; atk: number }[] }   // choices = the candidates as they are at the moment of the question (the board shown is the state before the action)
export interface Pending { responder: 0 | 1; event: string; options: number[]; base: Game; action: Action; answers: number[]; info?: TargetInfo }
export interface Game { manualSkill?: boolean; interactive?: boolean; pending?: Pending; players: [Player, Player]; turn: number; active: 0 | 1; phase: 'main' | 'battle'; winner: 0 | 1 | null; log: string[]; seed: number; uid: number; fusion: { pairs: FusionPair[]; topPct: number; bottomPct: number }; story?: StoryLink[]; stats?: [PlayerStats, PlayerStats]; events?: GameEvent[]; evSeq?: number; synUsed?: Record<string, number>; cfg?: GameConfig; boardEl?: { element: string; atk: number; def: number; name: string } | null }
/** Per-player counters of server-validated, state-changing actions (data collection only; never sent to clients, see viewFor). Absent on games created before this existed. */
export interface PlayerStats {
  summon: number; evolve: number; fuse: number; set: number; cast: number;
  attack: number;          // attacks declared (unit or direct); an attack cancelled by a trap still counts
  attackDirect: number;    // subset of `attack` aimed at the player
  trap: number;            // face-down traps of this player that actually fired
  dmgUnit: number;         // unit HP actually removed by this player's attacks, spells, counter-attacks and trap reflections
  dmgLp: number;           // LP actually removed from the opponent
  dmgDelayed: number;      // unit HP removed by this player's lingering effects (poison ticks, turn-start / turn-end traps)
  activeTurns: number;     // own turns in which at least one of summon/evolve/fuse/set/cast/attack succeeded
  lastActiveTurn: number;  // g.turn of the last counted active turn (bookkeeping for activeTurns)
}
/** Version of the PlayerStats layout stored in pvp_matches.stats_version. Bump when a counter's meaning changes. */
export const STATS_VERSION = 1;
export const newStats = (): PlayerStats => ({ summon: 0, evolve: 0, fuse: 0, set: 0, cast: 0, attack: 0, attackDirect: 0, trap: 0, dmgUnit: 0, dmgLp: 0, dmgDelayed: 0, activeTurns: 0, lastActiveTurn: 0 });
type Counter = Exclude<keyof PlayerStats, 'lastActiveTurn' | 'activeTurns'>;
/** Adds to a counter; a no-op for games without stats. Only called after an action has been validated, on the cloned state of that action. */
function bump(g: Game, pi: 0 | 1, k: Counter, n = 1) { if (g.stats && n > 0) g.stats[pi][k] += n; }
/** An own-turn action succeeded: counts the turn once. */
function active(g: Game, pi: 0 | 1, k: 'summon' | 'evolve' | 'fuse' | 'set' | 'cast' | 'attack') {
  const s = g.stats?.[pi]; if (!s) return;
  s[k]++; if (s.lastActiveTurn !== g.turn) { s.lastActiveTurn = g.turn; s.activeTurns++; }
}
export type Action =
  | { t: 'summon'; hand: number; slot: number }
  | { t: 'evolve'; slot: number; evo: number; form: number; sacrifice: number[] }
  | { t: 'cast'; hand: number; target?: { slot?: number; slot2?: number; grave?: number } }
  | { t: 'fuse'; fusion: number; top: number; bottom: number; slot: number; /** true = `top` / `bottom` is a field slot (a Lv15, un-fused character already on your field) instead of a hand index */ topField?: boolean; bottomField?: boolean }
  | { t: 'set'; hand: number }
  | { t: 'skill'; slot: number }   // press to use a character ability that waits for the owner (summon / evolve abilities when `manualSkill`)
  | { t: 'attack'; from: number; to: number | 'player' }
  | { t: 'respond'; back: number }
  | { t: 'pass' }
  | { t: 'ult' }
  | { t: 'next' };

const rnd = (g: Game) => { let t = (g.seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fail = (m: string): never => { throw new EngineError(m); };
const other = (i: 0 | 1) => (1 - i) as 0 | 1;
const effAtk = (u: Unit) => Math.max(0, u.atk + u.bonusAtk + (u.auraAtk ?? 0)), effDef = (u: Unit) => Math.max(0, u.def + u.bonusDef + (u.auraDef ?? 0));
const els = (u: Unit) => (u.card.element ?? 'neutral') as Element;
const hit = (a: Unit, d: Unit) => Math.max(1, Math.floor(Math.max(1, effAtk(a) - effDef(d)) * elementMultiplier(els(a), els(d))));
const log = (g: Game, m: string) => { g.log.push(`T${g.turn}: ${m}`); };
/** Combat-log breakdown (display only): where an attack number came from, so a big hit can be explained. */
const atkParts = (u: Unit) => `ATK ${effAtk(u)} (ฐาน ${u.atk}${u.bonusAtk ? ` ${u.bonusAtk > 0 ? '+' : '−'} บัฟ ${Math.abs(u.bonusAtk)}` : ''}${u.auraAtk ? ` ${u.auraAtk > 0 ? '+' : '−'} Story ${Math.abs(u.auraAtk)}` : ''})`;
const defParts = (u: Unit) => `DEF ${effDef(u)} (ฐาน ${u.def}${u.bonusDef ? ` ${u.bonusDef > 0 ? '+' : '−'} บัฟ ${Math.abs(u.bonusDef)}` : ''}${u.auraDef - (u.synDef ?? 0) ? ` ${u.auraDef - (u.synDef ?? 0) > 0 ? '+' : '−'} Story ${Math.abs(u.auraDef - (u.synDef ?? 0))}` : ''}${u.synDef ? ` + Synergy ${u.synDef}` : ''})`;
const hitDetail = (a: Unit, d: Unit, dealt: number) => `  ↳ ${atkParts(a)} − ${defParts(d)} × ธาตุ ${elementMultiplier(els(a), els(d))} = ${dealt}`;
const hitInfo = (a: Unit, d: Unit) => ({ au: a.uid, tu: d.uid, m: elementMultiplier(els(a), els(d)), b: Math.max(1, effAtk(a) - effDef(d)), atk: effAtk(a), def: effDef(d), ba: effAtk(a) - a.atk, bd: effDef(d) - d.def });
const mk = (g: Game, c: CardDef, hp?: number): Unit => ({ uid: ++g.uid, card: c, hp: hp ?? c.hp ?? 1, maxHp: c.hp ?? 1, atk: c.atk ?? 0, def: c.def ?? 0, bonusAtk: 0, bonusDef: 0, summonedTurn: g.turn, attacked: false, lockedUntil: 0, poison: 0 });
const units = (p: Player) => p.field.filter((u): u is Unit => !!u);

export function createGame(decks: [CardDef[], CardDef[]], seed = 1, first: 0 | 1 = 0, opts: { storyLinks?: StoryLink[]; fusionPairs?: FusionPair[]; topPct?: number; bottomPct?: number; interactive?: boolean; manualSkill?: boolean; extras?: [CardDef[], CardDef[]]; cfg?: GameConfig } = {}): Game {
  return withCfg(opts.cfg, () => { const g = createGame0(decks, seed, first, opts); if (opts.cfg) g.cfg = structuredClone(opts.cfg); return g; });
}
function createGame0(decks: [CardDef[], CardDef[]], seed: number, first: 0 | 1, opts: { storyLinks?: StoryLink[]; fusionPairs?: FusionPair[]; topPct?: number; bottomPct?: number; interactive?: boolean; manualSkill?: boolean; extras?: [CardDef[], CardDef[]] }): Game {
  // Owner rule 2026-12-19: characters are shown by their real card name (the evolution chain's name, e.g. TAN), not by their class (Dev Sumoner). Logs, notices and pop-ups read card.name.
  const nm = (c: CardDef): CardDef => (c.type === 'character' && c.chainName ? { ...c, name: c.chainName } : c);
  decks = [decks[0].map(nm), decks[1].map(nm)]; if (opts.extras) opts = { ...opts, extras: [opts.extras[0].map(nm), opts.extras[1].map(nm)] };
  // extras = each player's separate Evolution deck (Lv40/70/99 forms). Without it, forms live in the hand (legacy rules).
  const g: Game = { players: [0, 1].map(i => ({ lp: RULES.lp, deck: [...decks[i]], hand: [], field: Array(RULES.fieldSlots).fill(null), back: Array(RULES.backSlots).fill(null), grave: [], summoned: false, evolved: false, sigUsed: false, noAttackUntil: 0 })) as unknown as [Player, Player], turn: 1, active: first, phase: 'main', winner: null, log: [], seed, uid: 0, interactive: !!opts.interactive, ...(opts.manualSkill ? { manualSkill: true } : {}), fusion: { pairs: opts.fusionPairs ?? [], topPct: opts.topPct ?? opts.cfg?.fusionStack.top ?? 100, bottomPct: opts.bottomPct ?? opts.cfg?.fusionStack.bottom ?? 50 }, stats: [newStats(), newStats()] };
  if (opts.storyLinks?.length) g.story = opts.storyLinks.map(l => ({ a: l.a, b: l.b, name: l.name, mods: l.mods.map(m => ({ ...m })) }));
  if (opts.extras) g.players.forEach((p, i) => { p.extra = [...opts.extras![i]]; });
  for (const p of g.players) { for (let i = p.deck.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [p.deck[i], p.deck[j]] = [p.deck[j], p.deck[i]]; } p.hand = p.deck.splice(0, RULES.startHand); }
  return g;
}
// Owner rule 2026-12-08: drawing the LAST card of the deck loses the game immediately (the deck is empty after that draw).
function deckOut(g: Game, pi: 0 | 1) { if (g.winner === null && !g.players[pi].deck.length) { g.winner = other(pi); log(g, `ผู้เล่น ${pi + 1} จั่วใบสุดท้ายหมดเด็ค แพ้`); emit(g, { t: 'game_over', p: other(pi), why: 'deck' }); } }
function draw(g: Game, pi: 0 | 1, loseIfEmpty = false) {
  const p = g.players[pi];
  if (!p.deck.length) { if (loseIfEmpty) { g.winner = other(pi); log(g, `ผู้เล่น ${pi + 1} จั่วไม่ได้ แพ้`); emit(g, { t: 'game_over', p: other(pi), why: 'deck' }); } return false; }
  const c = p.deck.shift()!;
  if (p.hand.length >= RULES.handMax) { p.grave.push(c); log(g, `ผู้เล่น ${pi + 1} มือเต็ม การ์ดที่จั่วลงสุสาน: ${c.name}`); emit(g, { t: 'hand_full', p: pi, card: c.name }); deckOut(g, pi); return true; }   // owner rule 2026-12-08: a card drawn with a full hand goes to the graveyard
  p.hand.push(c); deckOut(g, pi); return true;
}
const TRAP: Record<string, string> = { 'TRP-001': 'on_attack', 'TRP-002': 'on_attack', 'TRP-003': 'on_attack_direct', 'TRP-009': 'on_attack', 'TRP-004': 'on_summon', 'TRP-005': 'on_evolve', 'TRP-006': 'turn_end', 'TRP-007': 'turn_start', 'TRP-008': 'on_destroyed', 'TRP-010': 'to_graveyard' };
class NeedAnswer extends Error { constructor(public responder: 0 | 1, public event: string, public options: number[], public info?: TargetInfo) { super('need answer'); } }
let CTX: { answers: number[]; i: number } = { answers: [], i: 0 };
export const chainsOf = (u: Unit) => [u.card.chain, ...(u.fused ?? []).map(c => c.chain)].filter((c): c is string => !!c);
const linkUnit = (g: Game, owner: 0 | 1, link: string) => g.players[owner].field.find((u): u is Unit => !!u && chainsOf(u).includes(link));
/** other_ally: the target needs ANOTHER unit of the linked chain beside it (with two of them, either may receive). */
const holderBesides = (g: Game, owner: 0 | 1, link: string, target: Unit) => !link || g.players[owner].field.some(u => !!u && u !== target && chainsOf(u).includes(link));
/** Whether a Signature trap's linked character condition holds for this event (ctx = the unit the event is about). */
function supportLinkOk(g: Game, owner: 0 | 1, s: SupportDef, ev: string, ctx?: Unit): boolean {
  if (!s.link) return true;                                                   // field-level card (element board etc.): not tied to a character
  if (['self_attacked', 'own_attack', 'self_destroyed', 'kill_by_attack', 'enemy_target'].includes(ev)) return !!ctx && chainsOf(ctx).includes(s.link);
  if (ev === 'ally_grave') return !!linkUnit(g, owner, s.link) && !(ctx && chainsOf(ctx).includes(s.link));      // "another allied character"
  return !!linkUnit(g, owner, s.link);
}
let FIRED: CardDef | null = null;
let CHAINING = false;        // a trap is being answered by a counter-trap: answers never chain further (one level)
let TSRC: 'spell' | 'ability' = 'ability';        // what is targeting, for traps that only answer spells (MON)
/** Trap slots of `owner` that could answer this event (usable only from the turn after they were set). */
export function trapOptions(g: Game, owner: 0 | 1, ev: string, ctx?: Unit): number[] {
  const out: number[] = [];
  g.players[owner].back.forEach((t, i) => {
    if (!t || t.setTurn >= g.turn) return;
    const sp = t.card.support; if (sp) { if (sp.kind === 'trap' && sp.trigger === ev && (!sp.source || ev !== 'enemy_target' || sp.source === TSRC) && supportLinkOk(g, owner, sp, ev, ctx)) out.push(i); return; }
    const k = TRAP[t.card.id]; if (k === ev || (ev === 'on_attack_direct' && k === 'on_attack')) out.push(i);
  });
  return out;
}
/** Extra effects of a counter-trap (owner = the player who answered), applied after the enemy trap was cancelled. Never targets a unit; engine stays deterministic. */
function counterBonus(g: Game, owner: 0 | 1, card: CardDef) {
  for (const o of card.support?.ops ?? []) {
    if (o.op === 'draw') { let n = 0; for (let i = 0; i < (o.amount ?? 1); i++) if (draw(g, owner)) n++; if (n) emit(g, { t: 'draw', p: owner, v: n, src: card.name }); }
    else if (o.op === 'heal_lp') healLp(g, owner, o.amount ?? 0, card.name);
    else if (o.op === 'damage_lp') dealLp(g, other(owner), o.amount ?? 0, owner);
    else if (o.op === 'wipe_trap') {
      const foe = g.players[other(owner)], i = foe.back.findIndex(x => !!x && x.equip === undefined);
      if (i >= 0) { const w = foe.back[i]!; foe.back[i] = null; foe.grave.push(w.card); log(g, `${card.name}: ทำลายกับดัก ${w.card.name}`); emit(g, { t: 'trap_negated', p: other(owner), card: w.card.name }); }
    }
  }
}
/** Fire a face-down trap of `owner` for this event: first match automatically, or the owner's choice in interactive games. */
function fire(g: Game, owner: 0 | 1, ev: string, ctx?: Unit): string | null {
  const opts = trapOptions(g, owner, ev, ctx); if (!opts.length) return null;
  let pick = opts[0];
  if (g.interactive) {
    if (CTX.i >= CTX.answers.length) throw new NeedAnswer(owner, ev, opts);
    const ans = CTX.answers[CTX.i++]; if (ans === -1) return null;
    if (!opts.includes(ans)) fail('เลือกกับดักไม่ถูกต้อง'); pick = ans;
  }
  const p = g.players[owner], t = p.back[pick]!;
  p.back[pick] = null; p.grave.push(t.card); FIRED = t.card; log(g, `กับดัก ${t.card.name} ทำงาน`); emit(g, { t: 'trap_fired', p: owner, card: t.card.name, cid: t.card.id }); bump(g, owner, 'trap');
  if (ev !== 'enemy_trap' && !CHAINING) {          // chain: the opponent may answer this trap with a counter-trap (one level); a negated trap has no effect
    CHAINING = true;
    try {
      if (fire(g, other(owner), 'enemy_trap') && FIRED?.support?.ops.some(o => o.op === 'negate_trap')) { const cc = FIRED; log(g, `กับดัก ${t.card.name} ถูกยกเลิก`); emit(g, { t: 'trap_negated', p: owner, card: t.card.name }); FIRED = null; counterBonus(g, other(owner), cc); return null; }
    } finally { CHAINING = false; }
    FIRED = t.card;
  }
  return t.card.id;
}

/** What a fired Signature trap asks the caller to do (the immediate parts, e.g. buffs and heals, are already done). */
interface Fx { bounce?: boolean; redirect?: boolean; negate?: boolean; reduce?: number; dmgCut?: number }
type BattleMods = [Unit, 'atk' | 'def', number][];
const mostHurt = (g: Game, pi: 0 | 1, not?: Unit) => g.players[pi].field.reduce<Unit | null>((b, u) => (!u || u === not || (b && b.hp / b.maxHp <= u.hp / u.maxHp) ? b : u), null);
function addMod(g: Game, pi: 0 | 1, u: Unit, stat: 'atk' | 'def', amount: number, until: SupportOp['until'], src: string, mods?: BattleMods) {
  if (until === 'next_attack' && stat === 'atk') { u.nextAtk = { amount: (u.nextAtk?.turn === g.turn ? u.nextAtk.amount : 0) + amount, turn: g.turn }; emit(g, { t: 'buff', p: pi, card: u.card.name, stat, v: amount, src }); return; }
  if (until === 'battle' && mods) { if (stat === 'atk') u.bonusAtk += amount; else u.bonusDef += amount; mods.push([u, stat, amount]); }
  else (u.timed ??= []).push({ stat, amount, until: g.turn + (until === 'opp_turn' ? 1 : 0) });
  if (amount > 0) emit(g, { t: 'buff', p: pi, card: u.card.name, stat, v: amount, src });
}
/** Runs the ops of a Signature card that `owner` just used. ctx names the units the event is about. */
/** Board element (owner decision 2026-12-02): stays until another board-element card replaces it or a Board Wipe destroys the board. Both sides are affected. */
function setBoardElement(g: Game, owner: 0 | 1, card: CardDef, o: SupportOp) {
  const el = o.element ?? ''; if (!el) return;
  g.boardEl = { element: el, atk: Math.max(0, o.amount ?? 10), def: Math.max(0, o.def ?? 5), name: card.name };
  emit(g, { t: 'cast', p: owner, card: card.name, why: 'board:' + el }); log(g, `${card.name}: กระดานเปลี่ยนเป็นธาตุ ${el}`);
}
function healLp(g: Game, pi: 0 | 1, n: number, src: string): number { const p = g.players[pi], b = p.lp; p.lp = Math.min(Math.max(b, g.cfg?.lp ?? RULES.lp), b + Math.max(0, n)); if (p.lp > b) { emit(g, { t: 'heal', p: pi, v: p.lp - b, src, why: 'lp' }); log(g, `ผู้เล่น ${pi + 1} ฟื้น LP ${p.lp - b}`); } return p.lp - b; }
/** Destroy every character on the enemy side (or both sides). Each one goes through damageUnit, so a face-down "survive" trap can still answer. The full wipe also destroys the board element. */
function wipeBoard(g: Game, owner: 0 | 1, both: boolean, src: string) {
  const sides: (0 | 1)[] = both ? [other(owner), owner] : [other(owner)];
  for (const side of sides) g.players[side].field.forEach((u, i) => { if (u) damageUnit(g, side, i, u.hp + 99999, owner, false, src); });
  if (both && g.boardEl) { g.boardEl = null; log(g, 'กระดานถูกทำลาย ธาตุของกระดานหายไป'); emit(g, { t: 'board_cleared', p: owner }); }
}
/** `to` = "raise the weak stat up to N" (buff) / "heal up to N HP" (heal): the amount is whatever is missing, 0 when the unit is already there. */
const opAmt = (o: SupportOp, u: Unit | undefined) => (o.to != null && u ? Math.max(0, o.to - (o.op === 'heal' ? u.hp : o.stat === 'def' ? effDef(u) : effAtk(u))) : o.amount ?? 0);
/** A character goes back to its owner's hand (forms go back to the Evolution deck; a full hand sends it to the graveyard). Used by bounce effects. */
function returnToHand(g: Game, side: 0 | 1, slot: number) {
  const p = g.players[side], u = p.field[slot]; if (!u) return;
  p.field[slot] = null;
  for (const c of u.fused ?? [u.card]) { if (p.extra && isForm(c)) p.extra.push(c); else if (p.hand.length < RULES.handMax) p.hand.push(c); else p.grave.push(c); }
  emit(g, { t: 'attack_returned', p: side, card: u.card.name }); log(g, `${u.card.name} ถูกส่งกลับ`);
}
/** Take up to n Lv.15 characters from `owner`'s graveyard (most recent first) back to the hand, as far as the hand has room. */
function reviveFromGrave(g: Game, owner: 0 | 1, n: number, src: string) {
  const p = g.players[owner]; let got = 0;
  if (n === 1 && g.interactive && p.hand.length < RULES.handMax) {   // owner 2026-12-22: the owner picks WHICH Lv.15 character comes back (a pending question); non-interactive games (sims, tests) keep the newest
    const options = p.grave.map((c, i) => (c.type === 'character' && !isForm(c) ? i : -1)).filter(i => i >= 0);
    if (options.length > 1) {
      if (CTX.i >= CTX.answers.length) throw new NeedAnswer(owner, 'effect_target', options, { side: 'ally', kind: 'revive', amount: 0, text: 'เลือกตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ', source: src, choices: options.map(i => ({ slot: i, id: p.grave[i].id, name: p.grave[i].name, hp: p.grave[i].hp ?? 0, maxHp: p.grave[i].hp ?? 0, atk: p.grave[i].atk ?? 0 })) });
      const ans = CTX.answers[CTX.i++];
      if (ans !== -1 && !options.includes(ans)) fail('เลือกการ์ดไม่ถูกต้อง');
      if (ans !== -1) { const c = p.grave.splice(ans, 1)[0]; p.hand.push(c); emit(g, { t: 'ability', p: owner, card: src, why: `เรียกกลับจากสุสาน ${c.name}` }); return; }
    }
  }
  for (let i = p.grave.length - 1; i >= 0 && got < n && p.hand.length < RULES.handMax; i--) { const c = p.grave[i]; if (c.type === 'character' && !isForm(c)) { p.grave.splice(i, 1); p.hand.push(c); got++; } }
  emit(g, got ? { t: 'ability', p: owner, card: src, why: `เรียกกลับจากสุสาน ${got} ใบ` } : { t: 'ability', p: owner, card: src, why: 'ไม่มีตัวละคร Lv.15 ในสุสาน หรือมือเต็ม' });
}
function runOps(g: Game, owner: 0 | 1, card: CardDef, ctx: { unit?: Unit; attacker?: Unit; victim?: Unit }, mods?: BattleMods): Fx {
  const sp = card.support!, fx: Fx = {};
  for (const o of sp.ops) {
    const link = ctx.unit && (!sp.link || chainsOf(ctx.unit).includes(sp.link)) ? ctx.unit : linkUnit(g, owner, sp.link);   // generic card (no link): "link" = the unit the event is about
    const u = o.who === 'attacker' ? ctx.attacker : o.who === 'victim' ? ctx.victim : o.who === 'other_ally' ? mostHurt(g, owner, link) : o.who === 'ally' ? mostHurt(g, owner) : link;
    if (o.op === 'buff' && u && o.stat) addMod(g, owner, u, o.stat, opAmt(o, u), o.until ?? 'turn', card.name, mods);
    else if (o.op === 'heal' && u) { const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + opAmt(o, u)); if (u.hp > b) emit(g, { t: 'heal', p: owner, card: u.card.name, v: u.hp - b, src: card.name }); }
    else if (o.op === 'negate_target') fx.negate = true;
    else if (o.op === 'negate_trap') { /* handled in fire(): the trap it answers never takes effect */ }
    else if (o.op === 'reduce_numeric') fx.reduce = o.amount ?? 0;
    else if (o.op === 'redirect_attack') fx.redirect = true;
    else if (o.op === 'reduce_battle_damage') fx.dmgCut = o.amount ?? 0;
    else if (o.op === 'board_element') setBoardElement(g, owner, card, o);
    else if (o.op === 'heal_lp') healLp(g, owner, o.amount ?? 0, card.name);
    else if (o.op === 'damage_lp') dealLp(g, other(owner), o.amount ?? 0, owner);
    else if (o.op === 'wipe_all' || o.op === 'wipe_enemy') wipeBoard(g, owner, o.op === 'wipe_all', card.name);
    else if (o.op === 'revive') reviveFromGrave(g, owner, o.amount ?? 1, card.name);
    else if (o.op === 'bounce') fx.bounce = true;
    else if (o.op === 'draw') { let n = 0; for (let i = 0; i < (o.amount ?? 1); i++) if (draw(g, owner)) n++; if (n) emit(g, { t: 'draw', p: owner, v: n, src: card.name }); }
    else if (o.op === 'damage' && u) { const side = g.players[owner].field.includes(u) ? owner : other(owner), slot = g.players[side].field.indexOf(u); if (slot >= 0) damageUnit(g, side, slot, o.amount ?? 0, owner, false, card.name); }
  }
  return fx;
}
/** A targeted effect of the opponent selects `tu` (owned by `side`): a face-down Signature trap may negate it or shave 5 off its number. */
function targetTrap(g: Game, side: 0 | 1, tu: Unit, src: 'spell' | 'ability' = 'ability'): Fx { TSRC = src; try { return fire(g, side, 'enemy_target', tu) && FIRED ? runOps(g, side, FIRED, { unit: tu }) : {}; } finally { TSRC = 'ability'; } }
const cut = (n: number, fx: Fx) => (n < 0 ? -Math.max(0, -n - (fx.reduce ?? 0)) : Math.max(0, n - (fx.reduce ?? 0)));
/** An equip card follows its unit when the unit is replaced by an evolved/fused form; a second equip landing on the same unit goes to the graveyard (1 equip per unit). */
function moveEquip(g: Game, pi: 0 | 1, from: number, to: number) {
  const p = g.players[pi];
  p.back.forEach((b, i) => { if (!b || b.equip === undefined || b.equip !== from) return; if (p.back.some(x => x?.equip === to)) { p.grave.push(b.card); p.back[i] = null; } else b.equip = to; });
}
/** A Signature Spell: needs its linked character on the caster's field, then runs its ops. */
function castSupport(g: Game, pi: 0 | 1, c: CardDef, t: { slot?: number }): boolean {
  const sp = c.support!, me = g.players[pi], opp = other(pi), en = g.players[opp];
  const lu = sp.link ? linkUnit(g, pi, sp.link) ?? fail('ต้องมีตัวละครที่ผูกกับการ์ดใบนี้อยู่ในสนามของคุณ') : undefined as unknown as Unit;
  const w = sp.ops.find(o => o.who === 'ally' || o.who === 'other_ally' || o.who === 'enemy')?.who;
  let tu: Unit | undefined;
  if (w) {
    if (t.slot === undefined) fail('ต้องเลือกเป้าหมาย');
    if (w === 'enemy') { tu = en.field[t.slot!] ?? fail('ไม่มีตัวละครในช่องนั้น'); if (!targetable(g, tu)) fail('ตัวละครนี้ถูกป้องกันการเลือกเป็นเป้าหมาย'); }
    else { tu = me.field[t.slot!] ?? fail('ไม่มีตัวละครของคุณในช่องนั้น'); if (w === 'other_ally' && !holderBesides(g, pi, sp.link, tu)) fail('ต้องเลือกตัวละครตัวอื่น'); if (w === 'ally' && sp.link && !chainsOf(tu).includes(sp.link)) fail('การ์ดนี้ใช้ได้กับตัวละครที่ผูกไว้เท่านั้น'); }
  }
  if (sp.link) { if (me.sigUsed) fail('ใช้การ์ด Signature ได้ 1 ใบต่อเทิร์น'); if (me.evolved) fail('เทิร์นที่อัญเชิญพิเศษ (อีโว/ฟิวชั่น) แล้ว ใช้ Signature ไม่ได้'); me.sigUsed = true; }
  // Equip card (owner 2026-12-22): stays face-up in the back row, bound to the chosen unit; its numbers are applied by refreshAuras while that unit is on the field.
  const equip = sp.ops.some(o => o.op === 'equip');
  if (equip) {
    if (!tu) fail('ต้องเลือกตัวละครที่จะติดการ์ด');
    if (me.back.some(b => b?.equip === tu!.uid)) fail('ตัวละครนี้มีการ์ดติดตัวอยู่แล้ว');
    const bi = me.back.findIndex(x => !x); if (bi < 0) fail('ช่องหลังเต็ม');
    me.back[bi] = { card: c, setTurn: g.turn, equip: tu.uid };
    emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'ability', p: pi, card: c.name, why: `ติดตัว ${tu.card.name}` }); log(g, `${c.name} ติดตัว ${tu.card.name}`);
    return true;
  }
  emit(g, { t: 'cast', p: pi, card: c.name });
  const fx: Fx = w === 'enemy' && tu ? targetTrap(g, opp, tu, 'spell') : {};
  for (const o of sp.ops) {
    const u = o.who === 'link' || !o.who ? lu : tu;
    if (o.op === 'buff' && u && o.stat && !(u !== lu && w === 'enemy' && fx.negate)) addMod(g, pi, u, o.stat, w === 'enemy' && u === tu ? cut(o.amount ?? 0, fx) : opAmt(o, u), o.until ?? 'turn', c.name);
    else if (o.op === 'heal' && u) { const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + opAmt(o, u)); if (u.hp > b) emit(g, { t: 'heal', p: pi, card: u.card.name, v: u.hp - b, src: c.name }); }
    else if (o.op === 'damage' && u && !fx.negate) { const side = u === tu && w === 'enemy' ? opp : pi, slot = g.players[side].field.indexOf(u); if (slot >= 0) damageUnit(g, side, slot, cut(o.amount ?? 0, fx), pi, false, c.name); }
    else if (o.op === 'board_element') setBoardElement(g, pi, c, o);
    else if (o.op === 'heal_lp') healLp(g, pi, o.amount ?? 0, c.name);
    else if (o.op === 'damage_lp') dealLp(g, opp, o.amount ?? 0, pi);
    else if (o.op === 'wipe_all' || o.op === 'wipe_enemy') wipeBoard(g, pi, o.op === 'wipe_all', c.name);
    else if (o.op === 'revive') reviveFromGrave(g, pi, o.amount ?? 1, c.name);
    else if (o.op === 'bounce' && u && u === tu && !fx.negate) { const slot = en.field.indexOf(u); if (slot >= 0) returnToHand(g, opp, slot); }
    else if (o.op === 'draw') { let n = 0; for (let i = 0; i < (o.amount ?? 1); i++) if (draw(g, pi)) n++; if (n) emit(g, { t: 'draw', p: pi, v: n, src: c.name }); }
    else if (o.op === 'search_evo_top3') {
      const top = me.deck.splice(0, 3), k = top.findIndex(x => x.type === 'evolution');
      if (k >= 0 && me.hand.length - 1 < RULES.handMax) { me.hand.push(top.splice(k, 1)[0]); emit(g, { t: 'search_evo', p: pi, card: c.name, to: me.hand[me.hand.length - 1].name }); }
      else emit(g, { t: 'ability', p: pi, card: c.name, why: k < 0 ? 'ไม่เจอการ์ด Evolution ใน 3 ใบบนสุดของเด็ค' : 'หาไม่ได้: มือเต็ม' });
      me.deck.push(...top);                                                 // the rest go to the bottom in their original order
    }
  }
  return false;
}
/** Owner rule (2026-12-09): a Lv40/70/99 form always returns to its owner's Evolution deck instead of the graveyard or the hand. Legacy games without an Evolution deck keep the old behaviour. */
const isForm = (c: CardDef) => c.type === 'character' && (c.level ?? 15) > 15;
function toGrave(g: Game, pi: 0 | 1, u: Unit) {
  const p = g.players[pi];
  for (const c of (u.fused ?? [u.card])) { if (p.extra && isForm(c)) p.extra.push(c); else p.grave.push(c); }
  g.players[pi].field.forEach(s => { if (s && s !== u && s.hp > 0) runEffects(g, pi, s, 'to_graveyard'); });   // "when a character of mine goes to the graveyard"
  if (fire(g, pi, 'ally_grave', u) && FIRED) runOps(g, pi, FIRED, { unit: u });
}
/** An opposing unit that effects and spells may choose (a character summoned this turn with "protect" cannot be chosen). */
const targetable = (g: Game, u: Unit | null): u is Unit => !!u && u.untargetableTurn !== g.turn;
/** Bonus for fusing two characters (highest bonus per stat among ticked pairs), else the standard bonus of rule fusion_any_pair, or null when that rule is off. */
export function fusionBonus(g: Game, x: CardDef, y: CardDef) {
  if (x.type !== 'character' || y.type !== 'character' || !x.chain || !y.chain || x.chain === y.chain) return null;
  const m = g.fusion.pairs.filter(p => (p.a === x.chain && p.b === y.chain) || (p.a === y.chain && p.b === x.chain)); if (!m.length) return g.cfg?.fusionAny ? { ...g.cfg.fusionAny } : null;   // not ticked in the CMS: any two Lv15 characters of different chains may still fuse with the standard bonus (rule fusion_any_pair)
  return { hp: Math.max(...m.map(p => p.hp)), atk: Math.max(...m.map(p => p.atk)), def: Math.max(...m.map(p => p.def)) };
}
const charge = (g: Game, pi: 0 | 1, n: number) => { const pt = g.players[pi].partner; if (pt) pt.points = Math.min(ULT.need, pt.points + n); };
/** `by` = the player the damage is credited to in the stats; `delayed` = caused by a lingering effect rather than by the action being resolved. */
function damageUnit(g: Game, pi: 0 | 1, slot: number, amount: number, by: 0 | 1, delayed = false, src?: string) {
  const p = g.players[pi], u = p.field[slot]; if (!u) return;
  if (amount > 0 && u.hp > 0) emit(g, { t: 'dmg', p: pi, card: u.card.name, v: Math.min(amount, u.hp), ...(src ? { src } : {}) });
  bump(g, by, delayed ? 'dmgDelayed' : 'dmgUnit', Math.min(Math.max(0, amount), Math.max(0, u.hp)));
  u.hp -= amount;
  if (u.hp > 0) return;
  for (const { team, sk, units } of synTeams(g, pi, 'survive')) if (units.includes(u) && (!sk.once || synOnce(g, pi, team, 'survive'))) { u.hp = 1; log(g, `ทักษะทีม ${g.cfg?.synergy.names?.[team] ?? team}: ${u.card.name} รอดที่ HP 1`); emit(g, { t: 'ability', p: pi, card: g.cfg?.synergy.names?.[team] ?? team, why: 'รอดที่ HP 1' }); return; }
  if ((delayed || (src !== undefined && src !== 'สวนกลับ')) && fire(g, pi, 'effect_destroy', u)) { u.hp = 1; return; }      // destroyed by an effect (not battle): Signature trap may leave it at 1 HP
  if (fire(g, pi, 'on_destroyed')) { u.hp = 1; return; }
  p.field[slot] = null; charge(g, pi, ULT.onLost); toGrave(g, pi, u); log(g, `${u.card.name} ถูกทำลาย`); emit(g, { t: 'destroyed', p: pi, card: u.card.name });
  runEffects(g, pi, u, 'on_destroyed');
  if (fire(g, pi, 'self_destroyed', u) && FIRED) runOps(g, pi, FIRED, { unit: u });
  if (fire(g, pi, 'to_graveyard')) draw(g, pi);
}
function dealLp(g: Game, pi: 0 | 1, n: number, by: 0 | 1) { const p = g.players[pi], real = Math.min(Math.max(0, n), p.lp); bump(g, by, 'dmgLp', real); if (real > 0) emit(g, { t: 'lp', p: pi, v: real }); p.lp = Math.max(0, p.lp - n); if (p.lp === 0) { g.winner = other(pi); log(g, `ผู้เล่น ${pi + 1} LP หมด`); emit(g, { t: 'game_over', p: other(pi), why: 'lp' }); } }

/** Which of `options` (field slots of `side`) a bot / non-interactive game picks for an ability. */
function autoTarget(g: Game, side: 0 | 1, options: number[], kind: TargetInfo['kind']): number {
  const f = g.players[side].field, score = (i: number) => kind === 'heal' ? -(f[i]!.hp / f[i]!.maxHp) : effAtk(f[i]!);
  return options.reduce((best, i) => (score(i) > score(best) ? i : best), options[0]);
}
/** The one character an ability targets: the owner chooses (a pending question in interactive games). Returns null when nothing can be targeted. */
function chooseTarget(g: Game, owner: 0 | 1, e: Effect, u: Unit): Unit | null {
  const side = e.target === 'ally1' ? owner : other(owner), f = g.players[side].field;
  const options = f.map((x, i) => x && (side === owner || targetable(g, x)) ? i : -1).filter(i => i >= 0); if (!options.length) return null;
  const kind: TargetInfo['kind'] = e.kind === 'heal' ? 'heal' : e.kind === 'damage' ? 'damage' : 'atk';
  let slot: number;
  if (options.length === 1) slot = options[0];
  else if (!g.interactive) slot = autoTarget(g, side, options, kind);
  else {
    if (CTX.i >= CTX.answers.length) throw new NeedAnswer(owner, 'effect_target', options, { side: e.target === 'ally1' ? 'ally' : 'enemy', kind, amount: e.amount, text: e.text, source: u.card.name, choices: options.map(i => ({ slot: i, id: f[i]!.card.id, name: f[i]!.card.name, hp: f[i]!.hp, maxHp: f[i]!.maxHp, atk: effAtk(f[i]!) })) });
    const ans = CTX.answers[CTX.i++];
    if (ans === -1) slot = autoTarget(g, side, options, kind); else if (!options.includes(ans)) fail('เลือกเป้าหมายไม่ถูกต้อง'); else slot = ans;
  }
  return f[slot]!;
}
/** The hand card the owner discards to pay an ability cost; null = declined / nothing to discard (the ability is not used up). */
function chooseDiscard(g: Game, owner: 0 | 1, e: Effect, u: Unit): number | null {
  const hand = g.players[owner].hand; if (!hand.length) return null;
  const options = hand.map((_, i) => i);
  if (!g.interactive) return options[options.length - 1];
  if (CTX.i >= CTX.answers.length) throw new NeedAnswer(owner, 'effect_target', options, { side: 'ally', kind: 'discard', amount: 0, text: e.text, source: u.card.name, choices: hand.map((c, i) => ({ slot: i, id: c.id, name: c.name, hp: 0, maxHp: 0, atk: 0 })) });
  const ans = CTX.answers[CTX.i++];
  if (ans === -1) return null;                                                   // "do not discard": the ability is skipped
  if (!options.includes(ans)) fail('เลือกการ์ดไม่ถูกต้อง'); return ans;
}
/** Runs the character abilities of `u` that match `trig` (abilities come from Admin card_effects, see effects.ts). */
function runEffects(g: Game, pi: 0 | 1, u: Unit, trig: EffectTrigger, ctx: { target?: Unit; after?: boolean; manual?: boolean; only?: number; ult?: boolean } = {}) {
  (u.card.effects ?? []).forEach((e, i) => {
    if (e.trigger !== trig) return;
    if (ctx.only !== undefined && ctx.only !== i) return;
    if (g.manualSkill && !ctx.manual && (trig === 'on_summon' || trig === 'on_evolve')) { (u.pend ??= []).push({ i, trig }); emit(g, { t: 'ability', p: pi, card: u.card.name, why: 'สกิลพร้อมใช้: กดปุ่ม "ใช้สกิล"' }); return; }   // owner 2026-12-22: summon/evolve abilities wait for the owner to press the button
    if ((e.cond === 'target_destroyed') !== !!ctx.after) return;             // "target destroyed" abilities run after the damage, the others before it
    if (e.cond === 'ally_attacked' && !u.hitTurn) return;                // "this character itself was attacked during the opponent's turn"
    if (e.cond === 'target_hp_lower' && !(ctx.target && ctx.target.hp < u.hp)) return;
    const k = String(i); u.used ??= {};
    if (e.limit === 'turn' && u.used[k] === g.turn) return;
    if (e.limit === 'game' && u.used[k]) return;
    let ts: Unit[];
    if (e.target === 'self') ts = [u];
    else if (e.target === 'allies') ts = g.players[pi].field.filter((x): x is Unit => !!x);
    else if (e.target === 'enemies') ts = units(g.players[other(pi)]);
    else if (e.target === 'deck') ts = [];
    else { const t = chooseTarget(g, pi, e, u); if (!t) return; ts = [t]; }   // nothing to target: the ability does not fire and is not used up
    if (e.cost === 'discard1') { const idx = chooseDiscard(g, pi, e, u); if (idx === null) return; const c = g.players[pi].hand.splice(idx, 1)[0]; g.players[pi].grave.push(c); log(g, `${u.card.name}: ทิ้ง ${c.name}`); emit(g, { t: 'discard', p: pi, card: u.card.name, to: c.name }); }
    if (e.kind === 'search_evo') {
      const p = g.players[pi], di = p.deck.findIndex(c => c.type === 'evolution'), gi = di < 0 ? p.grave.findIndex(c => c.type === 'evolution') : -1;   // owner 2026-12-21: from the main deck OR the graveyard
      if ((di < 0 && gi < 0) || p.hand.length >= RULES.handMax) { emit(g, { t: 'ability', p: pi, card: u.card.name, why: di < 0 && gi < 0 ? 'ค้นไม่เจอ: ไม่มีการ์ด Evolution เหลือในเด็คหลักหรือสุสาน' : 'ค้นไม่ได้: มือเต็ม' }); return; }   // nothing to find / hand is full: not used up, but say why
      emit(g, { t: 'ability', p: pi, card: u.card.name, why: e.text });
      p.hand.push(di >= 0 ? p.deck.splice(di, 1)[0] : p.grave.splice(gi, 1)[0]); u.used[k] = e.limit === 'game' ? 1 : g.turn; log(g, `${u.card.name}: ${e.text}`); emit(g, { t: 'search_evo', p: pi, card: u.card.name, to: p.hand[p.hand.length - 1].name }); return;
    }
    if (e.kind === 'heal' && !ts.some(t => t.hp < t.maxHp)) { emit(g, { t: 'ability', p: pi, card: u.card.name, why: 'ไม่มีเป้าหมายที่เลือดไม่เต็ม (ยังไม่ใช้สิทธิ์)' }); return; }   // nothing to heal: not used up
    emit(g, { t: 'ability', p: pi, card: u.card.name, why: e.text });
    u.used[k] = e.limit === 'game' ? 1 : g.turn;
    if (e.kind === 'protect') { for (const t of ts) { t.untargetableTurn = g.turn + (ctx.ult ? 1 : 0); emit(g, { t: 'protect', p: pi, card: t.card.name }); } log(g, `${u.card.name}: ${e.text}`); return; }
    for (const t of ts) {
      if (e.kind === 'atk' && ctx.ult && e.amount < 0) addMod(g, pi, t, 'atk', e.amount, 'opp_turn', u.card.name);
      else if (e.kind === 'atk') {
        let amt = e.amount;
        if (e.perm && e.max !== undefined) { t.stacks ??= {}; amt = Math.min(amt, e.max - (t.stacks[k] ?? 0)); if (amt <= 0) continue; t.stacks[k] = (t.stacks[k] ?? 0) + amt; }
        t.bonusAtk += amt; if (!e.perm) t.tempAtk = (t.tempAtk ?? 0) + amt;
        if (amt > 0) emit(g, { t: 'buff', p: pi, card: t.card.name, stat: 'atk', v: amt, src: u.card.name });
      } else if (e.kind === 'heal') { const before = t.hp; t.hp = e.full ? t.maxHp : Math.min(t.maxHp, t.hp + e.amount); if (t.hp > before) emit(g, { t: 'heal', p: pi, card: t.card.name, v: t.hp - before, src: u.card.name }); }
      else if (e.kind === 'draw') { let n = 0; for (let i = 0; i < e.amount; i++) if (draw(g, pi)) n++; if (n) emit(g, { t: 'draw', p: pi, v: n, src: u.card.name }); }
      else if (e.kind === 'damage') { const side = e.target === 'ally1' ? pi : other(pi), slot = g.players[side].field.indexOf(t); if (slot >= 0) { const fx = side !== pi ? targetTrap(g, side, t) : {}; if (!fx.negate) damageUnit(g, side, slot, cut(e.amount, fx), pi, true, u.card.name); } }
    }
    log(g, `${u.card.name}: ${e.text}`);
  });
}
/** Passive abilities ("while on the field") are recomputed after every action, so they vanish the moment their source leaves. */
export function refreshAuras(g: Game) {
  for (const pi of [0, 1] as const) {
    const us = g.players[pi].field.filter((x): x is Unit => !!x), atk = new Map<Unit, number>(), hp = new Map<Unit, number>(), def = new Map<Unit, number>(), names = new Map<Unit, string[]>(), why = new Map<Unit, NonNullable<Unit['buffs']>>(), note = (u: Unit, k: NonNullable<Unit['buffs']>[number]['k'], n: string, stat: 'atk' | 'def' | 'hp', amt: number) => { if (amt) (why.get(u) ?? why.set(u, []).get(u)!).push({ k, n, stat, amt }); };
    for (const src of us) for (const e of src.card.effects ?? []) {
      if (e.trigger !== 'passive') continue;
      for (const t of e.target === 'self' ? [src] : us) { const m = e.kind === 'atk' ? atk : e.kind === 'maxhp' ? hp : null; if (m) { m.set(t, (m.get(t) ?? 0) + e.amount); note(t, 'passive', src.card.name, e.kind === 'atk' ? 'atk' : 'hp', e.amount); } }
    }
    // Equip cards: bound to a unit uid; when that unit is no longer on this side's field the card goes to the graveyard, otherwise its numbers apply (recomputed each time, never accumulates).
    { const pl = g.players[pi]; pl.back.forEach((b, i) => { if (!b || b.equip === undefined) return; const eu = us.find(x => x.uid === b.equip); if (!eu) { pl.grave.push(b.card); pl.back[i] = null; log(g, `${b.card.name} ลงสุสาน (ตัวละครที่ติดไว้ออกจากสนาม)`); return; }
      for (const o of b.card.support?.ops ?? []) if (o.op === 'equip' && o.stat && o.amount) { const m = o.stat === 'atk' ? atk : o.stat === 'hp' ? hp : def; m.set(eu, (m.get(eu) ?? 0) + o.amount); note(eu, 'equip', b.card.name, o.stat, o.amount); } }); }
    // Story: recomputed from the current field every time, so it starts/stops the moment a partner arrives/leaves and can never accumulate.
    const chains = (u: Unit) => [u.card.chain, ...(u.fused ?? []).map(c => c.chain)].filter((c): c is string => !!c);
    if (g.story?.length) for (const l of g.story) {
      for (const u of us) {
        if (!chains(u).includes(l.a)) continue;
        if (!us.some(x => x !== u && chains(x).includes(l.b))) continue;   // the partner must be ANOTHER unit: a Fusion never triggers a Story row between its own two halves
        for (const m of l.mods) { const mm = m.stat === 'atk' ? atk : m.stat === 'hp' ? hp : def; mm.set(u, (mm.get(u) ?? 0) + m.amount); note(u, 'story', l.name ?? `${l.a}+${l.b}`, m.stat, m.amount); }
        names.set(u, [...(names.get(u) ?? []), l.name ?? `${l.a}+${l.b}`]);
      }
    }
    // Game Synergy (B7): >= tier.min DISTINCT units of this side sharing a game group get max-HP / DEF; recomputed every time, per-unit cap, never accumulates.
    const S = g.cfg?.synergy, syn = new Map<Unit, { hp: number; def: number; atk: number; gr: string[] }>();
    if (S && Object.keys(S.groups).length) {
      const by = new Map<string, Unit[]>();
      for (const u of us) for (const gr of new Set([u.card, ...(u.fused ?? [])].flatMap(c => S.members[c.id] ?? []))) (by.get(gr) ?? by.set(gr, []).get(gr)!).push(u);
      for (const [gr, ms] of by) for (const stat of ['hp', 'def', 'atk'] as const) {
        const t = (S.groups[gr] ?? []).filter(x => x.stat === stat && x.min <= ms.length).sort((a, b) => b.min - a.min)[0];
        if (!t) continue;
        const add = t.amount * Math.min(t.stacks, Math.floor(ms.length / t.min));
        for (const u of ms) { const x = syn.get(u) ?? { hp: 0, def: 0, atk: 0, gr: [] }; x[stat] += add; if (!x.gr.includes(gr)) x.gr.push(gr); syn.set(u, x); }
      }
    }
    // Board element: every unit of that element (both sides) gets +ATK/+DEF, every unit whose element it beats gets -ATK/-DEF; recomputed each time, never accumulates.
    if (g.boardEl) { const B = g.boardEl, beat = (g.cfg?.elements ?? {})[B.element] ?? ELEMENT_BEATS[B.element] ?? [];
      for (const u of us) { const e = (u.card.element ?? 'neutral'); const k = e === B.element ? 1 : beat.includes(e) ? -1 : 0; if (k) { atk.set(u, (atk.get(u) ?? 0) + k * B.atk); def.set(u, (def.get(u) ?? 0) + k * B.def); note(u, 'board', B.element, 'atk', k * B.atk); note(u, 'board', B.element, 'def', k * B.def); } } }
    for (const u of us) if (u.timed?.length) { u.timed = u.timed.filter(x => x.until >= g.turn); for (const x of u.timed) { const mm = x.stat === 'atk' ? atk : def; mm.set(u, (mm.get(u) ?? 0) + x.amount); note(u, 'timed', '', x.stat, x.amount); } }   // Signature buffs with a duration
    for (const u of us) {
      const sy = syn.get(u), sa = sy ? Math.min(sy.atk, g.cfg!.synergy.cap.atk ?? 0) : 0, sd = sy ? Math.min(sy.def, g.cfg!.synergy.cap.def) : 0, sh = sy ? Math.min(sy.hp, g.cfg!.synergy.cap.hp) : 0;
      u.auraAtk = (atk.get(u) ?? 0) + sa; u.synAtk = sa; u.auraDef = (def.get(u) ?? 0) + sd; u.storyNames = names.get(u); u.synDef = sd; u.synGroups = sy?.gr; if (sy) { note(u, 'syn', sy.gr.join(', '), 'def', sd); if (sa) note(u, 'syn', sy.gr.join(', '), 'atk', sa); note(u, 'syn', sy.gr.join(', '), 'hp', sh); } u.buffs = why.get(u);
      const dh = sh - (u.synHp ?? 0);   // max HP only: no instant heal; when it drops, current HP is clamped
      if (dh) { u.maxHp += dh; if (dh < 0) u.hp = Math.max(1, Math.min(u.hp, u.maxHp)); u.synHp = sh; }
      const want = hp.get(u) ?? 0, d = want - (u.auraHp ?? 0);
      if (d) { u.maxHp += d; u.hp = d > 0 ? u.hp + d : Math.max(1, Math.min(u.hp, u.maxHp)); u.auraHp = want; }
    }
  }
}

/** Team skills (Game Synergy, 2026-12-18). The team's distinct units on `side`'s field, if it has a skill of `kind` that is active. */
function synTeams(g: Game, side: 0 | 1, kind: string): { team: string; sk: NonNullable<NonNullable<GameConfig['synergy']['skills']>[string]>; units: Unit[] }[] {
  const S = g.cfg?.synergy, out: { team: string; sk: any; units: Unit[] }[] = [];
  if (!S?.skills) return out;
  for (const [team, sk] of Object.entries(S.skills)) {
    if (sk.kind !== kind) continue;
    const units = g.players[side].field.filter((u): u is Unit => !!u && [u.card, ...(u.fused ?? [])].some(c => (S.members[c.id] ?? []).includes(team)));
    if (units.length >= sk.min) out.push({ team, sk, units });
  }
  return out;
}
/** `once` skills: true the first time per side and turn, false after. */
function synOnce(g: Game, side: 0 | 1, team: string, kind: string) { const k = `${side}:${team}:${kind}`, u = (g.synUsed ??= {}); if (u[k] === g.turn) return false; u[k] = g.turn; return true; }
function synTurnSkills(g: Game, pi: 0 | 1) {
  const name = (t: string) => g.cfg?.synergy.names?.[t] ?? t;
  for (const { team, sk } of synTeams(g, pi, 'draw')) { if (g.winner !== null) return; const hf = g.players[pi].hand.length >= RULES.handMax; if (!draw(g, pi)) { log(g, `ทักษะทีม ${name(team)}: จั่วไม่ได้ (เด็คหมด)`); continue; } log(g, `ทักษะทีม ${name(team)}: จั่วการ์ด 1 ใบ${hf ? ' (มือเต็ม การ์ดลงสุสาน)' : ''}`); emit(g, { t: 'ability', p: pi, card: name(team), why: hf ? 'จั่วการ์ด (มือเต็ม การ์ดลงสุสาน)' : 'จั่วการ์ด' }); }
  for (const { team, sk } of synTeams(g, pi, 'damage_lp')) { if (g.winner !== null) return; dealLp(g, other(pi), sk.amount ?? 0, pi); log(g, `ทักษะทีม ${name(team)}: ทำดาเมจ LP ศัตรู ${sk.amount ?? 0}`); emit(g, { t: 'ability', p: pi, card: name(team), why: 'ดาเมจ LP' }); }
  for (const { team, sk } of synTeams(g, pi, 'heal_lp')) { const got = healLp(g, pi, sk.amount ?? 0, name(team)); if (got > 0) { log(g, `ทักษะทีม ${name(team)}: ฟื้น LP ${got}`); emit(g, { t: 'ability', p: pi, card: name(team), why: `ฟื้น LP ${got}` }); } else log(g, `ทักษะทีม ${name(team)}: LP เต็มแล้ว ไม่ฟื้น`); }
}
function startTurn(g: Game) {
  const pi = g.active, p = g.players[pi]; p.summoned = false; p.evolved = false; p.sigUsed = false; emit(g, { t: 'turn_start', p: pi });
  p.field.forEach(u => { if (u) u.attacked = false; });
  p.field.forEach((u, i) => { if (u?.poison) { u.poison--; damageUnit(g, pi, i, RULES.poison.dmg, other(pi), true, 'พิษ'); } });
  if (fire(g, other(pi), 'turn_start')) p.field.forEach((u, i) => { if (u) damageUnit(g, pi, i, 5, other(pi), true, 'กับดัก'); });
  if (g.winner === null) synTurnSkills(g, pi);
  if (g.winner === null) p.field.forEach(u => { if (u) runEffects(g, pi, u, 'turn_start'); });
  if (g.winner === null) draw(g, pi, true);
  g.phase = 'main';
}
function endTurn(g: Game) {
  const pi = g.active, opp = other(pi);
  if (fire(g, opp, 'turn_end')) { let best = -1; g.players[pi].field.forEach((u, i) => { if (u && (best < 0 || effAtk(u) > effAtk(g.players[pi].field[best]!))) best = i; }); if (best >= 0) damageUnit(g, pi, best, 15, opp, true, 'กับดัก'); }
  g.players[pi].field.forEach(u => { if (u) runEffects(g, pi, u, 'turn_end'); });
  g.players[pi].field.forEach(u => { if (u) { u.hitTurn = false; delete u.extra; } });
  g.players.forEach(p => p.field.forEach(u => { { if (u?.tempAtk) { u.bonusAtk -= u.tempAtk; u.tempAtk = 0; } if (u?.tempDef) { u.bonusDef -= u.tempDef; u.tempDef = 0; } } }));   // "until the end of the turn" bonuses
  if (g.winner !== null) return;
  g.active = opp; g.turn++; startTurn(g);
}

/** Every index in a client-sent action must be a plain integer: keys like '__proto__' or 'length' would otherwise reach Array.prototype (F-07). */
function validateAction(a: Action) {
  const x = a as unknown as Record<string, unknown>;
  if (!x || typeof x !== 'object') fail('คำสั่งไม่ถูกต้อง');
  const int = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1000;
  const need = (...ks: string[]) => { for (const k of ks) if (!int(x[k])) fail('คำสั่งไม่ถูกต้อง'); };
  switch (a.t) {
    case 'summon': need('hand', 'slot'); break;
    case 'skill': need('slot'); break;
    case 'evolve': need('slot', 'evo', 'form'); if (!Array.isArray(x.sacrifice) || x.sacrifice.length > 10 || !x.sacrifice.every(int)) fail('คำสั่งไม่ถูกต้อง'); break;
    case 'fuse': need('fusion', 'top', 'bottom', 'slot'); for (const k of ['topField', 'bottomField']) if (x[k] !== undefined && typeof x[k] !== 'boolean') fail('คำสั่งไม่ถูกต้อง'); break;
    case 'set': need('hand'); break;
    case 'attack': need('from'); if (x.to !== 'player' && !int(x.to)) fail('คำสั่งไม่ถูกต้อง'); break;
    case 'respond': need('back'); break;
    case 'cast': {
      need('hand'); const t = x.target;
      if (t !== undefined && t !== null) {
        if (typeof t !== 'object') fail('คำสั่งไม่ถูกต้อง');
        for (const k of ['slot', 'slot2', 'grave']) { const v = (t as Record<string, unknown>)[k]; if (v !== undefined && !int(v)) fail('คำสั่งไม่ถูกต้อง'); }
      }
      break;
    }
    case 'pass': case 'next': case 'ult': break;
    default: fail('คำสั่งไม่ถูกต้อง');
  }
}
export function act(g0: Game, a: Action): Game { return withCfg(g0.cfg, () => act0(g0, a)); }
function act0(g0: Game, a: Action): Game {
  validateAction(a);
  if (g0.winner !== null) fail('เกมจบแล้ว');
  if (g0.pending) {
    if (a.t !== 'respond' && a.t !== 'pass') fail('รอการตอบโต้ก่อน');
    const pd = g0.pending, base = structuredClone(pd.base);
    return run(base, pd.action, [...pd.answers, a.t === 'pass' ? -1 : (a as { back: number }).back]);
  }
  if (a.t === 'respond' || a.t === 'pass') fail('ไม่มีอะไรให้ตอบโต้');
  return run(g0, a, []);
}
function run(g0: Game, a: Action, answers: number[]): Game {
  CTX = { answers, i: 0 };
  try { const out = step(structuredClone(g0), a); refreshAuras(out); return out; }
  catch (e) {
    if (!(e instanceof NeedAnswer)) throw e;
    const out = structuredClone(g0); out.pending = { responder: e.responder, event: e.event, options: e.options, base: structuredClone(g0), action: a, answers, info: e.info };
    return out;
  }
}
function step(g: Game, a: Action): Game {
  const pi = g.active, opp = other(pi), me = g.players[pi], en = g.players[opp];
  const card = (i: number) => me.hand[i] ?? fail('ไม่พบการ์ดบนมือ');
  const mine = (s: number) => me.field[s] ?? fail('ไม่มีตัวละครในช่องนั้น');
  const theirs = (s: number) => en.field[s] ?? fail('ไม่มีตัวละครฝ่ายตรงข้ามในช่องนั้น');
  const main = () => { if (g.phase !== 'main') fail('ทำได้เฉพาะเฟสหลัก'); };
  const sendTo = (c: CardDef) => me.grave.push(c);
  switch (a.t) {
    case 'respond': case 'pass': return fail('ไม่มีอะไรให้ตอบโต้');
    case 'ult': {
      const pt = me.partner; if (!pt || pt.points < ULT.need) fail('แต้มคู่หูยังไม่ครบ'); if (pt!.used) fail('ท่าไม้ตายใช้ได้เกมละครั้ง');
      const e = pt!.effect; if (!ultUsable(g, pi, e)) fail('ยังใช้ท่าไม้ตายไม่ได้: ไม่มีเป้าหมาย');
      const src = mk(g, { id: pt!.id, name: pt!.name, type: 'character', effects: [e] } as CardDef);   // stands in for the partner; never on the field
      if (e.ops) { pt!.points = 0; pt!.used = true; log(g, `ท่าไม้ตาย ${pt!.name}: ${ultText(e)}`); emit(g, { t: 'ability', p: pi, card: pt!.name, why: ultText(e) }); for (const k of e.ops) if (g.winner === null) runPart(g, pi, k, e.ops.length === 1, src); return g; }
      runEffects(g, pi, src, 'on_summon', { manual: true, ult: true });
      if (src.used?.['0']) { pt!.points = 0; pt!.used = true; log(g, `ท่าไม้ตาย ${pt!.name}: ${ultText(e)}`); }
      return g;
    }
    case 'next':
      if (g.phase === 'main') { g.phase = 'battle'; emit(g, { t: 'phase_battle', p: pi }); } else endTurn(g);
      return g;
    case 'summon': {
      main(); const c = card(a.hand);
      if (c.type !== 'character' || c.level !== 15) fail('เรียกได้เฉพาะตัวละคร Lv.15'); if (me.summoned) fail('เรียกได้ 1 ใบต่อเทิร์น');
      if (a.slot < 0 || a.slot >= RULES.fieldSlots || me.field[a.slot]) fail('ช่องไม่ว่าง');
      me.hand.splice(a.hand, 1); const u = mk(g, c); me.field[a.slot] = u; me.summoned = true; active(g, pi, 'summon'); log(g, `เรียก ${c.name}`); emit(g, { t: 'summon', p: pi, card: c.name });
      if (fire(g, opp, 'on_summon')) u.lockedUntil = g.turn + 3;
      runEffects(g, pi, u, 'on_summon');
      return g;
    }
    case 'evolve': {
      main(); if (me.evolved) fail('อัญเชิญพิเศษ (อีโว/ฟิวชั่น) ได้ 1 ครั้งต่อเทิร์น'); if (me.sigUsed) fail('เทิร์นที่ใช้ Signature แล้ว อัญเชิญพิเศษ (อีโว/ฟิวชั่น) ไม่ได้');
      const ex = me.extra, u = mine(a.slot), evo = card(a.evo), form = ex ? (ex[a.form] ?? fail('ไม่พบร่างนี้ในเด็คอีโว')) : card(a.form); if (u.fused) fail('ตัวละครที่ฟิวชั่นแล้ววิวัฒนาการไม่ได้');
      if (evo.type !== 'evolution') fail('ต้องใช้การ์ดวิวัฒนาการ');
      const next = ({ 15: 40, 40: 70, 70: 99 } as Record<number, number>)[u.card.level ?? 0];
      if (form.type !== 'character' || form.chain !== u.card.chain || form.level !== next) fail('ร่างใหม่ต้องเป็นขั้นถัดไปของสายเดียวกัน');
      const need = RULES.sacrifice[next], sac = Array.isArray(a.sacrifice) ? [...new Set(a.sacrifice)] : [];
      if (sac.length !== need || sac.some(s => !Number.isInteger(s) || s < 0 || s >= RULES.fieldSlots || s === a.slot || !me.field[s])) fail(`ต้องสังเวยตัวละครอื่น ${need} ใบ`);
      if (RULES.sacrificeSameLevel && sac.some(s => me.field[s]!.card.level !== u.card.level)) fail(`ต้องสังเวยตัวละครเลเวล ${u.card.level} ${need} ใบ`);
      if (ex) { me.hand.splice(a.evo, 1); ex.splice(a.form, 1); } else { const [hi, lo] = [Math.max(a.evo, a.form), Math.min(a.evo, a.form)]; me.hand.splice(hi, 1); me.hand.splice(lo, 1); }
      sendTo(evo); me.evolved = true; active(g, pi, 'evolve');
      if (fire(g, opp, 'on_evolve')) { (ex ?? me.hand).push(form); log(g, 'การวิวัฒนาการถูกยกเลิก'); emit(g, { t: 'evolve_cancelled', p: pi, card: u.card.name }); return g; }
      sac.forEach(s => { toGrave(g, pi, me.field[s]!); me.field[s] = null; });
      const nu = mk(g, form, evolveHp(u.maxHp - (u.synHp ?? 0), u.hp, form.hp ?? 1)); nu.bonusAtk = u.bonusAtk - (u.tempAtk ?? 0); nu.bonusDef = u.bonusDef - (u.tempDef ?? 0); me.field[a.slot] = nu; moveEquip(g, pi, u.uid, nu.uid); toGrave(g, pi, u); log(g, `${u.card.name} วิวัฒนาการเป็น ${form.name}`); emit(g, { t: 'evolve', p: pi, card: u.card.name, to: form.name });
      runEffects(g, pi, nu, 'on_evolve');
      return g;
    }
    case 'fuse': {
      main(); const fc = card(a.fusion);
      // each piece comes from the hand or from the field (a Lv15 character that is not already a Fusion)
      const piece = (i: number, fromField: boolean | undefined) => {
        if (!fromField) return card(i);
        const fu = me.field[i] ?? fail('ไม่พบตัวละครบนสนาม');
        if (fu.card.level !== 15 || fu.fused) fail('ต้องเป็นตัวละคร Lv.15 ที่ยังไม่ใช่ Fusion');
        return fu.card;
      };
      let top = piece(a.top, a.topField), bot = piece(a.bottom, a.bottomField);
      if (fc.type !== 'fusion') fail('ต้องใช้การ์ดฟิวชั่น'); if (me.sigUsed) fail('เทิร์นที่ใช้ Signature แล้ว อัญเชิญพิเศษ (อีโว/ฟิวชั่น) ไม่ได้'); if (me.evolved) fail('อัญเชิญพิเศษ (อีโว/ฟิวชั่น) ได้ 1 ครั้งต่อเทิร์น');
      for (const [pc, ff] of [[top, a.topField], [bot, a.bottomField]] as const) if (!ff && pc.level !== 15) fail('ต้องเป็นตัวละคร Lv.15');
      const handIdx = [a.fusion, ...(a.topField ? [] : [a.top]), ...(a.bottomField ? [] : [a.bottom])], fieldIdx = [...(a.topField ? [a.top] : []), ...(a.bottomField ? [a.bottom] : [])];
      if (new Set(handIdx).size !== handIdx.length || new Set(fieldIdx).size !== fieldIdx.length) fail('ต้องเลือกการ์ดคนละใบ');
      if (!themedPairOk(fc, top, bot)) fail('การ์ดฟิวชั่นใบนี้ใช้ได้กับคู่ตัวละครธีมของตัวเองเท่านั้น');
      const b = fusionBonus(g, top, bot) ?? fail('การ์ดสองใบนี้ไม่ได้ติ๊กเป็นคู่ Fusion กัน');
      if (a.slot < 0 || a.slot >= RULES.fieldSlots || (me.field[a.slot] && !fieldIdx.includes(a.slot))) fail('ช่องไม่ว่าง');
      if (THEMED_FUSION[fc.id] && themedFusionBonus(fc, top, bot) && top.chain !== FUSION_TOP[fc.id]) [top, bot] = [bot, top];   // themed Fusion: the named character is always the top card, so the result has fixed stats whichever order the player picks
      const tb = themedFusionBonus(fc, top, bot), f = g.fusion, mix = (k: 'hp' | 'atk' | 'def') => Math.floor((top[k] ?? 0) * f.topPct / 100) + Math.floor((bot[k] ?? 0) * (tb ? THEMED_FUSION[fc.id].bottomPct : f.bottomPct) / 100) + b[k] + (tb?.[k] ?? 0);
      const oldUids = fieldIdx.map(i => me.field[i]!.uid); handIdx.sort((x, y) => y - x).forEach(i => me.hand.splice(i, 1)); fieldIdx.forEach(i => { me.field[i] = null; }); sendTo(fc);
      const u = mk(g, top, Math.max(1, mix('hp'))); u.maxHp = u.hp; u.atk = mix('atk'); u.def = mix('def'); u.fused = [top, bot];
      { const r = tb ? FUSION_RESULT[fc.id] : undefined; if (r) { u.card = { ...top, id: r.id, name: r.name, chainName: r.name, level: 15, hp: u.maxHp, atk: u.atk, def: u.def }; log(g, `${top.name} + ${bot.name} รวมร่างเป็น ${r.name}`); } }
      me.field[a.slot] = u; oldUids.forEach(o => moveEquip(g, pi, o, u.uid)); me.evolved = true; active(g, pi, 'fuse');   // Fusion is a special summon: shares the 1-per-turn special-summon flag with Evolution (`evolved`), separate from the normal Lv.15 summon
      log(g, `ฟิวชั่น ${top.name} + ${bot.name}`); emit(g, { t: 'fuse', p: pi, card: top.name, to: bot.name });
      if (fire(g, opp, 'on_summon')) u.lockedUntil = g.turn + 3;
      runEffects(g, pi, u, 'on_summon');
      return g;
    }
    case 'skill': {
      main(); const u = me.field[a.slot] ?? fail('ไม่พบตัวละครบนสนาม');
      if (!u.pend?.length) fail('ตัวละครนี้ไม่มีสกิลที่รอใช้');
      for (const { i, trig } of [...u.pend]) { runEffects(g, pi, u, trig as EffectTrigger, { manual: true, only: i }); if (u.used?.[String(i)]) u.pend = u.pend!.filter(x => x.i !== i); }
      if (!u.pend!.length) delete u.pend; u.skTry = g.turn; return g;
    }
    case 'set': {
      main(); const c = card(a.hand); if (c.type !== 'trap') fail('ต้องเป็นกับดัก');
      const i = me.back.findIndex(x => !x); if (i < 0) fail('ช่องหลังเต็ม');
      me.hand.splice(a.hand, 1); me.back[i] = { card: c, setTurn: g.turn }; active(g, pi, 'set'); emit(g, { t: 'set_trap', p: pi, card: c.name }); return g;
    }
    case 'cast': {
      main(); const c = card(a.hand); if (c.type !== 'spell') fail('ต้องเป็นเวทมนตร์');
      const t = a.target ?? {}; const need = (v: number | undefined) => v ?? fail('ต้องเลือกเป้าหมาย'); let kept = false;
      switch (c.id) {
        case 'SPL-001': { const x = need(t.slot); if (!targetable(g, theirs(x))) fail('ตัวละครนี้ถูกป้องกันการเลือกเป็นเป้าหมาย'); emit(g, { t: 'cast', p: pi, card: c.name }); const fx = targetTrap(g, opp, theirs(x), 'spell'); if (!fx.negate) damageUnit(g, opp, x, cut(20, fx), pi, false, c.name); break; }
        case 'SPL-002': { const u = mine(need(t.slot)), b = u.hp; u.hp = Math.min(u.maxHp, u.hp + 30); emit(g, { t: 'cast', p: pi, card: c.name }); if (u.hp > b) emit(g, { t: 'heal', p: pi, card: u.card.name, v: u.hp - b, src: c.name }); break; }
        case 'SPL-003': { const u = mine(need(t.slot)); if (u.splTurn?.['SPL-003'] === g.turn) fail('ตัวละครนี้ได้รับบัฟนี้ในเทิร์นนี้แล้ว'); (u.splTurn ??= {})['SPL-003'] = g.turn; u.bonusDef += 15; u.tempDef = (u.tempDef ?? 0) + 15; emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'buff', p: pi, card: u.card.name, stat: 'def', v: 15, src: c.name }); break; }
        case 'SPL-004': { const u = mine(need(t.slot)); if (u.splTurn?.['SPL-004'] === g.turn) fail('ตัวละครนี้ได้รับบัฟนี้ในเทิร์นนี้แล้ว'); (u.splTurn ??= {})['SPL-004'] = g.turn; u.bonusAtk += 15; u.tempAtk = (u.tempAtk ?? 0) + 15; emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'buff', p: pi, card: u.card.name, stat: 'atk', v: 15, src: c.name }); break; }
        case 'SPL-005': { emit(g, { t: 'cast', p: pi, card: c.name }); const n = (draw(g, pi) ? 1 : 0) + (draw(g, pi) ? 1 : 0); if (n) emit(g, { t: 'draw', p: pi, v: n, src: c.name }); break; }
        case 'SPL-006': {
          if (me.hand.length - 1 >= RULES.handMax) fail('มือเต็ม');
          const gi = t.grave ?? me.grave.findIndex(x => x.type === 'character' && x.level === 15);
          const gc = me.grave[gi]; if (!gc || gc.type !== 'character' || gc.level !== 15) fail('ไม่มีตัวละคร Lv.15 ในสุสาน');
          me.grave.splice(gi, 1); me.hand.splice(a.hand, 1); me.hand.push(gc); sendTo(c); active(g, pi, 'cast'); log(g, `ใช้ ${c.name}`); emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'revive', p: pi, card: gc.name }); return g;
        }
        case 'SPL-007': { const x = need(t.slot), y = need(t.slot2); const mu = mine(x), eu = theirs(y); if (!targetable(g, eu)) fail('ตัวละครนี้ถูกป้องกันการเลือกเป็นเป้าหมาย'); [me.field[x], en.field[y]] = [eu, mu]; eu.summonedTurn = g.turn; mu.summonedTurn = g.turn;  /* a swapped unit cannot attack this turn (balance D-2) */ emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'swap', p: pi, card: mu.card.name, to: eu.card.name }); log(g, `สลับ ${mu.card.name} ของผู้เล่น ${pi + 1} กับ ${eu.card.name} ของฝ่ายตรงข้าม`); break; }
        case 'SPL-008': en.noAttackUntil = g.turn + 2; emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'noattack', p: opp }); break;
        case 'SPL-009': { const x = theirs(need(t.slot)); if (!targetable(g, x)) fail('ตัวละครนี้ถูกป้องกันการเลือกเป็นเป้าหมาย'); emit(g, { t: 'cast', p: pi, card: c.name }); if (!targetTrap(g, opp, x, 'spell').negate) { x.poison = RULES.poison.turns; emit(g, { t: 'poison', p: opp, card: x.card.name }); } break; }
        case 'SPL-010': { const b = en.back[need(t.slot)]; if (!b || b.equip !== undefined) fail('ไม่มีกับดักในช่องนั้น'); en.grave.push(b.card); en.back[t.slot!] = null; emit(g, { t: 'cast', p: pi, card: c.name }); emit(g, { t: 'trap_destroyed', p: opp, card: b.card.name }); break; }
        default: if (c.support?.kind === 'spell') { kept = castSupport(g, pi, c, t); break; } fail('ยังไม่รองรับเวทมนตร์ใบนี้');
      }
      me.hand.splice(a.hand, 1); if (!kept) sendTo(c); active(g, pi, 'cast'); log(g, `ใช้ ${c.name}`); return g;
    }
    case 'attack': {
      if (g.phase !== 'battle') fail('โจมตีได้เฉพาะเฟสต่อสู้'); if (g.turn === 1) fail('ผู้เริ่มก่อนโจมตีไม่ได้ในเทิร์นแรก');
      if (g.turn < me.noAttackUntil) fail('ถูกห้ามโจมตีในเทิร์นนี้');
      const u = mine(a.from); if (u.attacked) fail('ตัวนี้โจมตีแล้ว'); if (u.summonedTurn === g.turn) fail('ตัวที่เพิ่งถูกเรียกโจมตีไม่ได้'); if (g.turn < u.lockedUntil) fail('ตัวนี้ถูกห้ามโจมตี');
      const direct = a.to === 'player';
      if (direct && units(en).length) fail('โจมตีผู้เล่นได้เมื่อฝั่งตรงข้ามไม่มีตัวละคร');
      const tgt = direct ? null : theirs(a.to as number); if (u.extra) u.extra--; else u.attacked = true; if (tgt) tgt.hitTurn = true; active(g, pi, 'attack'); charge(g, pi, ULT.onAttack); if (direct) bump(g, pi, 'attackDirect');
      emit(g, { t: 'attack', p: pi, card: u.card.name, cid: u.card.id, to: tgt ? tgt.card.name : null });
      const mods: BattleMods = [], done = () => { for (const [x, st, n] of mods) { if (st === 'atk') x.bonusAtk -= n; else x.bonusDef -= n; } return g; };   // battle-long Signature buffs end with the battle
      if (u.nextAtk) { if (u.nextAtk.turn === g.turn) addMod(g, pi, u, 'atk', u.nextAtk.amount, 'battle', 'ATK', mods); u.nextAtk = undefined; }   // "for its next attack this turn"
      const t = fire(g, opp, direct ? 'on_attack_direct' : 'on_attack');
      if (t === 'TRP-001') { log(g, 'การโจมตีถูกยกเลิก'); emit(g, { t: 'attack_cancelled', p: pi, card: u.card.name }); return done(); }
      if (t === 'TRP-009') { emit(g, { t: 'attack_returned', p: pi, card: u.card.name }); me.field[a.from] = null; for (const c of u.fused ?? [u.card]) { if (me.extra && isForm(c)) me.extra.push(c); else if (me.hand.length < RULES.handMax) me.hand.push(c); else me.grave.push(c); } return done(); }
      // Signature traps: own attack declared / enemy attack declared / my linked character is attacked (may redirect the attack)
      if (fire(g, pi, 'own_attack', u) && FIRED) runOps(g, pi, FIRED, { unit: u }, mods);
      if (fire(g, opp, 'enemy_attack') && FIRED) { const bx = runOps(g, opp, FIRED, { attacker: u }, mods); if (bx.bounce) { returnToHand(g, pi, a.from); return done(); } }
      if (tgt && fire(g, opp, 'self_attacked', tgt) && FIRED) {
        const fx = runOps(g, opp, FIRED, { unit: tgt, victim: tgt, attacker: u }, mods);
        if (fx.bounce) { returnToHand(g, pi, a.from); return done(); }
        if (fx.redirect && en.field.some(x => x && x !== tgt)) { u.attacked = false; log(g, 'การโจมตีถูกเบี่ยงเบน'); emit(g, { t: 'attack_cancelled', p: pi, card: u.card.name }); return done(); }
      }
      if (me.field[a.from] !== u || (tgt && en.field[a.to as number] !== tgt)) return done();   // a trap destroyed the attacker or the target: the attack is over
      const bd = (side: 0 | 1, n: number, hurt?: Unit) => { if (n > 0 && fire(g, side, 'ally_battle_damage') && FIRED) n = Math.max(0, n - (runOps(g, side, FIRED, {}, mods).dmgCut ?? 0));
        if (n > 0 && hurt) for (const { team, sk, units } of synTeams(g, side, 'cut')) if (units.includes(hurt) && (!sk.once || synOnce(g, side, team, 'cut'))) { const cutN = Math.min(n, sk.amount ?? 0); n -= cutN; if (cutN > 0) { log(g, `ทักษะทีม ${g.cfg?.synergy.names?.[team] ?? team}: ลดดาเมจ ${cutN}`); emit(g, { t: 'ability', p: side, card: g.cfg?.synergy.names?.[team] ?? team, why: `ลดดาเมจ ${cutN}` }); } break; }
        return n; };
      runEffects(g, pi, u, 'on_attack', { target: tgt ?? undefined });
      if (tgt && en.field[a.to as number] !== tgt) return done();   // the ability itself destroyed the target: the attack is over (no battle damage, no counter)
      if (direct) { const d = Math.min(effAtk(u), RULES.directCap); dealLp(g, opp, t === 'TRP-003' ? Math.floor(d / 2) : d, pi); if (t === 'TRP-002') damageUnit(g, pi, a.from, Math.floor(d / 2), opp, false, 'สะท้อนความเสียหาย'); log(g, `${u.card.name} โจมตีตรง`); { const w = `${atkParts(u)} ตรงเข้า LP = ${t === 'TRP-003' ? Math.floor(d / 2) : d}${effAtk(u) > d ? ' (เพดานโจมตีตรง ' + RULES.directCap + ')' : ''}`; log(g, `  ↳ ${w}`); emit(g, { t: 'hit_detail', p: pi, card: u.card.name, v: t === 'TRP-003' ? Math.floor(d / 2) : d, why: `↳ ${w}` }); } return done(); }
      const d1 = bd(opp, hit(u, tgt!), tgt!); if (d1 > 0) damageUnit(g, opp, a.to as number, d1, pi); log(g, `${u.card.name} โจมตี ${tgt!.card.name} ${d1}`); log(g, hitDetail(u, tgt!, d1)); emit(g, { t: 'hit_detail', p: pi, card: u.card.name, to: tgt!.card.name, v: d1, why: hitDetail(u, tgt!, d1).trim(), hit: hitInfo(u, tgt!) });
      if (t === 'TRP-002') damageUnit(g, pi, a.from, Math.floor(d1 / 2), opp, false, 'สะท้อนความเสียหาย');
      if (en.field[a.to as number] === tgt && tgt!.hp > 0 && me.field[a.from] === u) { const dc = bd(pi, hit(tgt!, u), u); if (dc > 0) { damageUnit(g, pi, a.from, dc, opp, false, 'สวนกลับ'); log(g, `สวนกลับ${hitDetail(tgt!, u, dc)}`); emit(g, { t: 'hit_detail', p: opp, card: tgt!.card.name, to: u.card.name, v: dc, why: `สวนกลับ ${hitDetail(tgt!, u, dc).trim()}`, hit: hitInfo(tgt!, u) }); } }
      if (me.field[a.from] === u && en.field[a.to as number] !== tgt && fire(g, pi, 'kill_by_attack', u) && FIRED) runOps(g, pi, FIRED, { unit: u }, mods);
      if (me.field[a.from] === u && en.field[a.to as number] !== tgt) runEffects(g, pi, u, 'on_attack', { after: true });
      return done();
    }
  }
}

export function legalActions(g: Game): Action[] { return withCfg(g.cfg, () => legalActions0(g)); }
function legalActions0(g: Game): Action[] {
  if (g.winner !== null) return [];
  if (g.pending) return [...g.pending.options.map(back => ({ t: 'respond', back }) as Action), { t: 'pass' }];
  const me = g.players[g.active], en = g.players[other(g.active)], out: Action[] = [{ t: 'next' }];
  if (me.partner && !me.partner.used && me.partner.points >= ULT.need && ultUsable(g, g.active, me.partner.effect)) out.push({ t: 'ult' });
  if (g.phase === 'main') {
    const slot = me.field.findIndex(x => !x);
    me.hand.forEach((c, h) => {
      if (c.type === 'character' && c.level === 15 && !me.summoned && slot >= 0) out.push({ t: 'summon', hand: h, slot });
      if (c.type === 'trap' && me.back.some(x => !x)) out.push({ t: 'set', hand: h });
      if (c.type === 'fusion' && !me.evolved && !me.sigUsed && slot >= 0) { let best: Action | null = null, bs = -1; me.hand.forEach((x, i) => me.hand.forEach((y, j) => { if (i === j || i === h || j === h || !fusionBonus(g, x, y) || !themedPairOk(c, x, y)) return; const sc = (x.atk ?? 0) * 2 + (x.hp ?? 0) + (y.atk ?? 0) + (y.hp ?? 0) / 2; if (sc > bs) { bs = sc; best = { t: 'fuse', fusion: h, top: i, bottom: j, slot }; } })); if (best) out.push(best); }
      if (c.type === 'spell' && c.support) {
        const sp = c.support, lu = sp.link ? linkUnit(g, g.active, sp.link) : undefined; if (sp.link && (!lu || me.sigUsed || me.evolved)) return;
        const w = sp.ops.find(o => o.who === 'ally' || o.who === 'other_ally' || o.who === 'enemy')?.who, isEq = sp.ops.some(o => o.op === 'equip');
        if (!w) out.push({ t: 'cast', hand: h });
        else if (w === 'enemy') en.field.forEach((u, i) => { if (targetable(g, u)) out.push({ t: 'cast', hand: h, target: { slot: i } }); });
        else me.field.forEach((u, i) => { if (u && (w !== 'other_ally' || holderBesides(g, g.active, sp.link, u)) && (w !== 'ally' || !sp.link || chainsOf(u).includes(sp.link)) && (!isEq || (me.back.some(x => !x) && !me.back.some(b => b?.equip === u.uid)))) out.push({ t: 'cast', hand: h, target: { slot: i } }); });
        return;
      }
      if (c.type === 'spell') {
        const ms = me.field.map((u, i) => u ? i : -1).filter(i => i >= 0), es = en.field.map((u, i) => u ? i : -1).filter(i => i >= 0);
        if (['SPL-002', 'SPL-003', 'SPL-004'].includes(c.id)) ms.filter(s => !(['SPL-003', 'SPL-004'].includes(c.id) && me.field[s]?.splTurn?.[c.id] === g.turn)).forEach(s => out.push({ t: 'cast', hand: h, target: { slot: s } }));
        else if (['SPL-001', 'SPL-009'].includes(c.id)) es.filter(s => targetable(g, en.field[s])).forEach(s => out.push({ t: 'cast', hand: h, target: { slot: s } }));
        else if (c.id === 'SPL-010') en.back.forEach((b, i) => b && b.equip === undefined && out.push({ t: 'cast', hand: h, target: { slot: i } }));
        else if (c.id === 'SPL-007') ms.forEach(x => es.filter(y => targetable(g, en.field[y])).forEach(y => out.push({ t: 'cast', hand: h, target: { slot: x, slot2: y } })));
        else if (c.id !== 'SPL-006' || me.grave.some(x => x.type === 'character' && x.level === 15)) out.push({ t: 'cast', hand: h });
      }
    });
    me.field.forEach((u, s) => { if (u?.pend?.length && u.skTry !== g.turn) out.push({ t: 'skill', slot: s }); });
    if (!me.evolved && !me.sigUsed) me.field.forEach((u, s) => {
      if (!u) return; const nx = ({ 15: 40, 40: 70, 70: 99 } as Record<number, number>)[u.card.level ?? 0];
      const e = me.hand.findIndex(c => c.type === 'evolution'), f = (me.extra ?? me.hand).findIndex(c => c.type === 'character' && c.chain === u.card.chain && c.level === nx);
      const sac = me.field.map((x, i) => x && i !== s && (!RULES.sacrificeSameLevel || x.card.level === u.card.level) ? i : -1).filter(i => i >= 0).sort((i, j) => (me.field[i]!.card.level ?? 0) - (me.field[j]!.card.level ?? 0) || (me.field[i]!.card.atk ?? 0) - (me.field[j]!.card.atk ?? 0)).slice(0, RULES.sacrifice[nx] ?? 9);
      if (e >= 0 && f >= 0 && sac.length === RULES.sacrifice[nx]) out.push({ t: 'evolve', slot: s, evo: e, form: f, sacrifice: sac });
    });
  } else {
    if (g.turn === 1 || g.turn < me.noAttackUntil) return out;
    me.field.forEach((u, s) => { if (!u || u.attacked || u.summonedTurn === g.turn || g.turn < u.lockedUntil) return; const es = en.field.map((x, i) => x ? i : -1).filter(i => i >= 0); if (es.length) es.forEach(i => out.push({ t: 'attack', from: s, to: i })); else out.push({ t: 'attack', from: s, to: 'player' }); });
  }
  return out;
}
