// Random cards for ลานประลอง (owner 2026-12-28: high tiers must not come out often). Drawn by tier weight, with a ceiling
// per tier and fewer copies of high cards. Pure, so the server and the browser use the same rules.
export interface TierCard { id: string; tier: string }
export interface PickRule { max: Record<string, number>; copies: Record<string, number> }
const WEIGHT: Record<string, number> = { common: 58, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 };
export const ARENA_MAX = {
  support: { max: { rare: 4, epic: 2, legendary: 1 }, copies: { common: 3, uncommon: 3, rare: 2, epic: 1, legendary: 1 } },
  characters: { max: { rare: 2, epic: 1, legendary: 1 }, copies: { common: 1, uncommon: 1, rare: 1, epic: 1, legendary: 1 } },
} satisfies Record<string, PickRule>;

/** `n` card ids. The ceilings give way only when nothing else is left to fill the set with. */
export function arenaPick(cards: TierCard[], n: number, rnd: () => number, rule: PickRule): string[] {
  const out: string[] = [], have = new Map<string, number>(), perTier = new Map<string, number>();
  const room = (c: TierCard) => (have.get(c.id) ?? 0) < (rule.copies[c.tier] ?? 3);
  while (out.length < n) {
    let open = cards.filter(c => room(c) && (perTier.get(c.tier) ?? 0) < (rule.max[c.tier] ?? Infinity));
    if (!open.length) open = cards.filter(room);
    if (!open.length) break;
    const tiers = [...new Set(open.map(c => c.tier))], total = tiers.reduce((s, t) => s + (WEIGHT[t] ?? 1), 0);
    let r = rnd() * total, tier = tiers[tiers.length - 1];
    for (const t of tiers) { r -= WEIGHT[t] ?? 1; if (r < 0) { tier = t; break; } }
    const of = open.filter(c => c.tier === tier), c = of[Math.min(of.length - 1, Math.floor(rnd() * of.length))];
    out.push(c.id); have.set(c.id, (have.get(c.id) ?? 0) + 1); perTier.set(c.tier, (perTier.get(c.tier) ?? 0) + 1);
  }
  return out;
}

/** The partner is one of the 40 cards and stands beside the field, so the arena deck is the other 39. */
export const ARENA_DECK = 39;
/** `have(id)` = copies the player may put in the deck (partner copy already taken off). Returns what is wrong, or null. */
export function arenaDeckProblem(ids: unknown, pool: Map<string, { name: string; type: string }>, have: (id: string) => number): string | null {
  if (!Array.isArray(ids) || ids.length !== ARENA_DECK) return `เด็คลานประลองต้องมี ${ARENA_DECK} ใบ (ไม่นับคู่หู)`;
  const n = new Map<string, number>(); let chars = 0;
  for (const id of ids as string[]) {
    const c = pool.get(id); if (!c) return 'มีการ์ดที่ใช้ในลานประลองไม่ได้';
    n.set(id, (n.get(id) ?? 0) + 1); if (c.type === 'character') chars++;
    if (n.get(id)! > Math.min(3, have(id))) return `${c.name}: มีไม่พอ`;
  }
  return chars < 3 ? 'ต้องมีตัวละครอย่างน้อย 3 ใบ' : null;
}

/** What the arena plays with: Lv.15 characters and generic spells / traps. Closed there: Signature cards (tied to a Story link),
 *  board-element cards, Evolution and Fusion. One rule for the server, the browser and the shop draw. */
export function arenaUsable(c: { type: string; level?: number | null; support?: any; text?: string | null }): boolean {
  if (c.type === 'character') return Number(c.level) === 15;
  if (c.type !== 'spell' && c.type !== 'trap') return false;
  if (c.support && (c.support.link || (c.support.ops ?? []).some((o: any) => o.op === 'board_element'))) return false;
  return !/evolution|วิวัฒนาการ/i.test(c.text ?? '');   // cards that only matter with Evolution
}
