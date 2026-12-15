import { validateDeck, validateEvoDeck, EVO_RULES } from './deck-view';
import type { CardDef } from './game';

/** Per-tournament limits on the cards that may be played (owner 2026-12-15: no Lv.70 / Lv.99 so strong cards do not create inequality). */
export interface CardRules { maxLevel: number; banned: string[]; maxEvoCards: number }
export const DEFAULT_CARD_RULES: CardRules = { maxLevel: 40, banned: [], maxEvoCards: EVO_RULES.max };
export const LEVEL_CHOICES = [15, 40, 70, 99] as const;

export function normalizeCardRules(x: unknown): CardRules {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const lv = Number(o.maxLevel), n = Number(o.maxEvoCards);
  return {
    maxLevel: (LEVEL_CHOICES as readonly number[]).includes(lv) ? lv : DEFAULT_CARD_RULES.maxLevel,
    banned: Array.isArray(o.banned) ? [...new Set(o.banned.filter((v): v is string => typeof v === 'string'))].slice(0, 200) : [],
    maxEvoCards: Number.isInteger(n) && n >= 0 ? Math.min(n, EVO_RULES.max) : DEFAULT_CARD_RULES.maxEvoCards,
  };
}

/** Normal deck checks plus the tournament's card limits. Returns a Thai message naming the card, or null. A null/empty evo deck is valid and stays empty. */
export function validateTournamentDeck(main: unknown, evo: unknown, byId: Map<string, CardDef>, owned: Map<string, number>, rules: CardRules): string | null {
  const e = validateDeck(main, byId); if (e) return e;
  const evoIds = evo === null || evo === undefined ? [] : evo;
  const e2 = validateEvoDeck(evoIds, byId, owned); if (e2) return e2;
  if ((evoIds as string[]).length > rules.maxEvoCards) return `เด็คอีโวในทัวร์นาเมนต์นี้มีได้ไม่เกิน ${rules.maxEvoCards} ใบ (ตอนนี้ ${(evoIds as string[]).length})`;
  for (const id of [...(main as string[]), ...(evoIds as string[])]) {
    const c = byId.get(id)!;
    if (rules.banned.includes(id)) return `${c.name} เป็นการ์ดต้องห้ามในทัวร์นาเมนต์นี้`;
    if ((c.level ?? 0) > rules.maxLevel) return `${c.name} (Lv.${c.level}) ใช้ในทัวร์นาเมนต์นี้ไม่ได้ (เลเวลสูงสุด ${rules.maxLevel})`;
  }
  return null;
}
