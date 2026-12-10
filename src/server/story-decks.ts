// Story enemy decks edited in Admin (table story_enemy_decks, migration 078). A row whose key = a duel id overrides that duel's deck/evo/level/bonuses.
import { AppError, can, type CardService } from './service.ts';
import { Rooms } from './rooms.ts';
import { validateDeck } from '../engine/deck-view.ts';
import { listScripts } from './campaign-script.ts';
import type { DuelDef } from '../engine/story-types.ts';

const need = (u: any, p: string) => { if (!can(u, p)) throw new AppError(403, `ไม่มีสิทธิ์: ${p}`); };
const LEVELS = ['easy', 'normal', 'hard'];
const KEY_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
const row = (r: any) => ({ key: r.key, card_id: r.card_id, name: r.name, deck: r.deck, evo: r.evo, level: r.level, bonusLp: r.bonus_lp, bonusDraw: r.bonus_draw, note: r.note, updated_by: r.updated_by, updated_at: r.updated_at });

export class StoryDecks {
  constructor(private svc: CardService) {}
  private get db(): any { return this.svc.db; }

  /** The duel as it should be played: the Admin deck (if any) replaces the script's deck. */
  async override(duel: DuelDef): Promise<DuelDef> {
    const r = (await this.db.query(`SELECT * FROM story_enemy_decks WHERE key=$1`, [duel.id])).rows[0];
    if (!r || !Array.isArray(r.deck) || r.deck.length === 0) return duel;
    return { ...duel, deck: r.deck, evo: r.evo?.length ? r.evo : undefined, level: r.level, bonusLp: r.bonus_lp || undefined, bonusDraw: r.bonus_draw || undefined };
  }

  /** Admin list: every saved deck, every Lv.15 character (with how many decks it has) and the card list for the picker. */
  async list(u: any) {
    need(u, 'read');
    const { pool } = await new Rooms(this.svc).loadPool();
    const decks = (await this.db.query(`SELECT * FROM story_enemy_decks ORDER BY card_id, key`)).rows.map(row);
    const inStory = new Set(listScripts().flatMap(s => s.duels.map(d => d.id)));
    const chars = pool.filter(c => c.type === 'character' && c.level === 15).map(c => ({ id: c.id, name: c.name, element: c.element, chain: c.chain })).sort((a, b) => a.name.localeCompare(b.name));
    const cards = pool.map(c => ({ id: c.id, name: c.name, type: c.type, level: c.level, element: c.element, chain: c.chain })).sort((a, b) => a.id.localeCompare(b.id));
    return { decks: decks.map(d => ({ ...d, inStory: inStory.has(d.key) })), chars, cards };
  }

  async save(u: any, key: string, b: any) {
    need(u, 'write');
    if (!KEY_RE.test(key)) throw new AppError(422, 'key ต้องเป็นตัวพิมพ์เล็ก/ตัวเลข/ขีด 2-40 ตัว');
    const { pool } = await new Rooms(this.svc).loadPool(), byId = new Map(pool.map(c => [c.id, c]));
    const owner = byId.get(String(b?.card_id));
    if (!owner || owner.type !== 'character' || owner.level !== 15) throw new AppError(422, 'การ์ดเจ้าของ deck ต้องเป็นตัวละคร Lv15');
    const deck = Array.isArray(b.deck) ? b.deck.map(String) : null, evo = Array.isArray(b.evo) ? b.evo.map(String) : [];
    if (!deck) throw new AppError(422, 'deck ต้องเป็นรายการการ์ด');
    const e = validateDeck(deck, byId); if (e) throw new AppError(422, 'deck: ' + e);
    if (evo.length > 15) throw new AppError(422, 'Evo deck สูงสุด 15 ใบ');
    for (const id of evo) { const c = byId.get(id); if (!c || c.type !== 'character' || (c.level ?? 0) <= 15 || c.chain !== owner.chain) throw new AppError(422, `Evo ต้องเป็นฟอร์ม Lv40+ ของ ${owner.name} เท่านั้น: ${id}`); }
    if (!LEVELS.includes(b.level)) throw new AppError(422, 'level ต้องเป็น easy/normal/hard');
    const lp = Math.round(Number(b.bonusLp ?? 0)), draw = Math.round(Number(b.bonusDraw ?? 0));
    if (!(lp >= 0 && lp <= 300)) throw new AppError(422, 'LP โบนัส 0-300');
    if (!(draw >= 0 && draw <= 5)) throw new AppError(422, 'การ์ดโบนัส 0-5');
    const name = String(b.name ?? '').slice(0, 60), note = String(b.note ?? '').slice(0, 500);
    await this.db.query(`INSERT INTO story_enemy_decks(key,card_id,name,deck,evo,level,bonus_lp,bonus_draw,note,updated_by,updated_at) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,now())
      ON CONFLICT (key) DO UPDATE SET card_id=$2,name=$3,deck=$4::jsonb,evo=$5::jsonb,level=$6,bonus_lp=$7,bonus_draw=$8,note=$9,updated_by=$10,updated_at=now()`,
      [key, owner.id, name, JSON.stringify(deck), JSON.stringify(evo), b.level, lp, draw, note, u.email]);
    await this.svc.audit(u, 'story_deck.save', key, { card: owner.id, cards: deck.length, evo: evo.length, level: b.level }, 'story_deck');
    return { ok: true };
  }

  async remove(u: any, key: string) {
    need(u, 'write');
    await this.db.query(`DELETE FROM story_enemy_decks WHERE key=$1`, [key]);
    await this.svc.audit(u, 'story_deck.delete', key, null, 'story_deck');
    return { ok: true };
  }
}
