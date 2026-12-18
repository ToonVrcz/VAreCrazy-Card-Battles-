/** Per-game rules snapshot. Admin edits to game_rules / element_matrix are read when a game is CREATED and stored in the game (g.cfg),
 *  so a running game is never changed by an edit. Pure; shared by the server (resolve/validate) and the engine (apply). */
import elementsJson from '../../db/seed/elements.json' with { type: 'json' };

export const ELEMENT_KEYS = Object.keys(elementsJson.elements);
export interface GameConfig {
  lp: number; handMax: number; sacrifice: Record<number, number>; sacrificeSameLevel: boolean;
  strong: number; weak: number; elements: Record<string, string[]>;     // elements: attacker -> elements it is strong against
  synergy: SynergyConfig;
  /** Bonus for fusing ANY two Lv15 characters of different chains that are not ticked as a pair in the CMS; null = only ticked pairs may fuse. */
  fusionAny: { hp: number; atk: number; def: number } | null;
  /** Fusion stack: share of the top / bottom card's stats that counts (rule fusion_stack_stats; before 2026-12-10 the engine always used 100 / 50 and ignored the rule). */
  fusionStack: { top: number; bottom: number };
}
/** Game Synergy (variant B7): units of one side that share a game group get max-HP / DEF bonuses while >= min distinct units of that group are on the field.
 *  HP raises the MAX only (no instant heal); no ATK. groups = tiers per group (highest tier reached applies), members = card id -> its groups, cap = per-unit ceiling. Empty groups = off. */
export interface SynergyTier { min: number; stat: 'hp' | 'def' | 'atk'; amount: number; stacks: number }
/** Team skill (2026-12-18): active while >= min DISTINCT units of the team are on the field. draw / damage_lp / heal_lp run at the start of the owner's turn; cut = fewer battle damage to a team unit; survive = a team unit left at 1 HP instead of being destroyed by damage. `once`: at most once per turn. */
export interface SynergySkill { min: number; kind: 'draw' | 'damage_lp' | 'heal_lp' | 'cut' | 'survive'; amount?: number; once?: boolean }
export interface SynergyConfig { skills?: Record<string, SynergySkill>; cap: { hp: number; def: number; atk?: number }; groups: Record<string, SynergyTier[]>; members: Record<string, string[]>; /** display names of the groups (key -> current name from the CMS taxonomy); display only */ names?: Record<string, string> }
export const DEFAULT_SYNERGY: SynergyConfig = { cap: { hp: 10, def: 4, atk: 0 }, groups: {}, members: {} };
export const DEFAULT_CONFIG: GameConfig = {
  lp: 100, handMax: 10, sacrifice: { 40: 1, 70: 2, 99: 3 }, sacrificeSameLevel: false,
  strong: elementsJson.multiplier_strong, weak: elementsJson.multiplier_weak,
  elements: Object.fromEntries(Object.entries(elementsJson.elements as Record<string, { strong: string[] }>).map(([k, v]) => [k, [...v.strong]])),
  synergy: DEFAULT_SYNERGY,
  fusionAny: null,
  fusionStack: { top: 100, bottom: 30 },
};
/** Keys of game_rules that feed a game, with the shape check used when an admin edits them. Returns an error message or null. */
export const CONFIG_RULE_KEYS = ['starting_lp', 'hand_max', 'evolution_sacrifice', 'evolution_sacrifice_same_level', 'element_multiplier', 'element_matrix', 'synergy_cap', 'fusion_any_pair', 'fusion_stack_stats'] as const;

const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const int = (v: unknown, lo: number, hi: number) => { const x = num(v); return Number.isInteger(x) && x >= lo && x <= hi ? x : null; };

export function validateRuleValue(key: string, value: unknown): string | null {
  switch (key) {
    case 'starting_lp': return int(value, 1, 9999) === null ? 'LP เริ่มต้นต้องเป็นจำนวนเต็ม 1–9999' : null;
    case 'hand_max': return int(value, 1, 20) === null ? 'ไพ่บนมือสูงสุดต้องเป็นจำนวนเต็ม 1–20' : null;
    case 'evolution_sacrifice_same_level': return typeof value === 'boolean' ? null : 'ต้องเป็น true หรือ false';
    case 'evolution_sacrifice': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return 'ต้องเป็น {"40":1,"70":2,"99":3}';
      const o = value as Record<string, unknown>;
      for (const k of ['40', '70', '99']) if (int(o[k], 0, 6) === null) return `จำนวนสังเวยของ Lv.${k} ต้องเป็นจำนวนเต็ม 0–6`;
      return null;
    }
    case 'element_multiplier': {
      const o = value as any; const s = num(o?.strong), w = num(o?.weak);
      if (!(s >= 1 && s <= 5)) return 'strong ต้องอยู่ระหว่าง 1–5';
      if (!(w > 0 && w <= 1)) return 'weak ต้องมากกว่า 0 และไม่เกิน 1';
      return null;
    }
    case 'element_matrix': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return 'ต้องเป็นออบเจ็กต์ {ธาตุผู้โจมตี: [ธาตุที่ชนะ]}';
      for (const [a, list] of Object.entries(value as Record<string, unknown>)) {
        if (!ELEMENT_KEYS.includes(a)) return `ไม่รู้จักธาตุ "${a.slice(0, 20)}"`;
        if (!Array.isArray(list) || list.some(d => typeof d !== 'string' || !ELEMENT_KEYS.includes(d))) return `รายการของ ${a} ต้องเป็นรายชื่อธาตุที่รู้จัก`;
        if ((list as string[]).includes(a)) return `${a} ชนะธาตุตัวเองไม่ได้`;
      }
      return null;
    }
    case 'fusion_any_pair': {
      const o = value as any;
      if (!o || typeof o !== 'object' || typeof o.enabled !== 'boolean') return 'ต้องเป็น {"enabled":true,"hp":20,"atk":10,"def":0}';
      return int(o.hp, 0, 200) !== null && int(o.atk, 0, 100) !== null && int(o.def, 0, 100) !== null ? null : 'HP 0–200, ATK 0–100, DEF 0–100 (จำนวนเต็ม)';
    }
    case 'fusion_stack_stats': {
      const o = value as any;
      return int(o?.top_card_percent, 0, 200) !== null && int(o?.bottom_card_percent, 0, 200) !== null ? null : 'ต้องเป็น {"top_card_percent":100,"bottom_card_percent":50,...} (เปอร์เซ็นต์ 0–200 จำนวนเต็ม)';
    }
    case 'draw_price': return int((value as any)?.points, 1, 100000) === null ? 'ต้องเป็น {"points":100} (Point ต่อการสุ่ม 1 ครั้ง จำนวนเต็ม 1–100000)' : null;
    case 'draw_rates': {
      const o = value as any, ks = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
      if (!o || typeof o !== 'object' || ks.some(k => typeof o[k] !== 'number' || !(o[k] >= 0) || o[k] > 100)) return 'ต้องเป็น {"common":58,"uncommon":24,"rare":12,"epic":4.5,"legendary":1.5} (เปอร์เซ็นต์ 0–100)';
      return Math.abs(ks.reduce((a, k) => a + o[k], 0) - 100) < 0.001 ? null : 'เปอร์เซ็นต์ทุกระดับรวมกันต้องได้ 100';
    }
    case 'synergy_cap': {
      const o = value as any;
      return int(o?.hp, 0, 100) !== null && int(o?.def, 0, 50) !== null && (o?.atk === undefined || int(o.atk, 0, 50) !== null) ? null : 'ต้องเป็น {"hp":10,"def":4} (HP 0–100, DEF 0–50 ต่อใบ)';
    }
  }
  return null;
}
export interface SynergyInput { synergies: { aff: string; min: number; stat: string; amount: number; stacks: number }[]; members: { card: string; aff: string }[]; skills?: { aff: string; min: number; kind: string; amount: number | null; once: boolean }[] }

/** Build the snapshot from game_rules rows. Any missing or invalid row falls back to the default (never throws), so a bad edit cannot break new games. */
export function resolveConfig(rows: { key: string; value: unknown }[], syn?: SynergyInput): GameConfig {
  const m = new Map(rows.map(r => [r.key, r.value])), ok = (k: string) => m.has(k) && validateRuleValue(k, m.get(k)) === null;
  const c: GameConfig = structuredClone(DEFAULT_CONFIG);
  if (ok('starting_lp')) c.lp = int(m.get('starting_lp'), 1, 9999)!;
  if (ok('hand_max')) c.handMax = int(m.get('hand_max'), 1, 20)!;
  if (ok('evolution_sacrifice_same_level')) c.sacrificeSameLevel = m.get('evolution_sacrifice_same_level') as boolean;
  if (ok('evolution_sacrifice')) { const o = m.get('evolution_sacrifice') as any; c.sacrifice = { 40: num(o['40']), 70: num(o['70']), 99: num(o['99']) }; }
  if (ok('element_multiplier')) { const o = m.get('element_multiplier') as any; c.strong = num(o.strong); c.weak = num(o.weak); }
  if (ok('element_matrix')) c.elements = Object.fromEntries(Object.entries(m.get('element_matrix') as Record<string, string[]>).map(([k, v]) => [k, [...v]]));
  if (ok('fusion_any_pair')) { const o = m.get('fusion_any_pair') as any; c.fusionAny = o.enabled ? { hp: num(o.hp), atk: num(o.atk), def: num(o.def) } : null; }
  if (ok('fusion_stack_stats')) { const o = m.get('fusion_stack_stats') as any; c.fusionStack = { top: num(o.top_card_percent), bottom: num(o.bottom_card_percent) }; }
  c.synergy = structuredClone(DEFAULT_SYNERGY);
  if (ok('synergy_cap')) { const o = m.get('synergy_cap') as any; c.synergy.cap = { hp: num(o.hp), def: num(o.def), atk: o.atk === undefined ? 0 : num(o.atk) }; }
  if (syn) {
    for (const r of syn.synergies) {
      if (!Number.isInteger(r.min) || r.min < 2 || (r.stat !== 'hp' && r.stat !== 'def' && r.stat !== 'atk') || !Number.isInteger(r.amount) || !Number.isInteger(r.stacks) || r.stacks < 1) continue;   // ATK rows and bad rows are ignored: B7 has no ATK
      (c.synergy.groups[r.aff] ??= []).push({ min: r.min, stat: r.stat, amount: r.amount, stacks: r.stacks });
    }
    for (const r of syn.skills ?? []) { if (!Number.isInteger(r.min) || r.min < 2 || !['draw', 'damage_lp', 'heal_lp', 'cut', 'survive'].includes(r.kind)) continue; (c.synergy.skills ??= {})[r.aff] = { min: r.min, kind: r.kind as any, ...(r.amount != null ? { amount: +r.amount } : {}), ...(r.once ? { once: true } : {}) }; if (!c.synergy.groups[r.aff]) c.synergy.groups[r.aff] = []; }
    for (const r of syn.members) if (c.synergy.groups[r.aff]) { const l = (c.synergy.members[r.card] ??= []); if (!l.includes(r.aff)) l.push(r.aff); }
  }
  return c;
}
