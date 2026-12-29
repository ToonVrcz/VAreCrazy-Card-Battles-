import { LIVE_CARDS } from './live-cards.ts';
import { CardService, AppError, can } from './service.ts';
import { Economy } from './economy.ts';
import { validateDeck, validateFreeCopies, isForm, EVO_RULES } from '../engine/deck-view.ts';
import type { CardDef } from '../engine/game.ts';

const MAX_PER_PLAYER = 3, LIST_LIMIT = 60;

/** "Deck แนะนำ": decks that players (or the owner, `official`) publish for everyone to browse and copy. Deck content is only card ids. */
export class SharedDecks {
  private eco: Economy;
  constructor(private svc: CardService) { this.eco = new Economy(svc); }
  private get db() { return this.svc.db; }

  private async pool(): Promise<Map<string, CardDef>> {
    const rows = (await this.db.query<any>(`SELECT c.character_id id, c.name, c.card_type type, c.level, ch.key chain FROM ${LIVE_CARDS} c LEFT JOIN evolution_chains ch ON ch.id=c.chain_id`)).rows;
    return new Map(rows.map((r: any) => [r.id, { id: r.id, name: r.name, type: r.type, level: r.level ?? null, chain: r.chain ?? null, hp: null, atk: null, def: 0, element: null } as CardDef]));
  }

  async list(key: string | undefined, sort: string = 'new') {
    const pid = await this.eco.resolve(key);
    const order = sort === 'popular' ? 'official DESC, copies DESC, created_at DESC' : 'official DESC, created_at DESC';
    const rows = (await this.db.query<any>(`SELECT id, player_id, author, name, cards, evo, copies, official, created_at FROM shared_decks WHERE status='active' ORDER BY ${order} LIMIT ${LIST_LIMIT}`)).rows;
    return rows.map((r: any) => ({ id: r.id, name: r.name, author: r.author, cards: r.cards, evo: r.evo, copies: r.copies, official: r.official, createdAt: r.created_at, mine: !!pid && r.player_id === pid }));
  }

  async publish(key: string | undefined, b: { name?: unknown; cards?: unknown; evo?: unknown }) {
    const pid = await this.eco.resolveRequired(key);
    const name = String(b.name ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 24);
    if (!name) throw new AppError(422, 'ตั้งชื่อเด็คก่อน');
    const byId = await this.pool(), err = validateDeck(b.cards, byId);
    if (err) throw new AppError(400, err);
    const fe = validateFreeCopies(b.cards as string[], byId, await this.eco.inventory(pid), await this.eco.freeBase(pid)); if (fe) throw new AppError(400, fe);
    let evo: string[] | null = null;
    if (b.evo !== undefined && b.evo !== null) {
      if (!Array.isArray(b.evo) || b.evo.length > EVO_RULES.max || b.evo.some(x => typeof x !== 'string' || !byId.has(x) || !isForm(byId.get(x)!))) throw new AppError(400, 'เด็คอีโวไม่ถูกต้อง');
      evo = b.evo as string[];
    }
    const mine = Number((await this.db.query<any>(`SELECT count(*)::int n FROM shared_decks WHERE player_id=$1 AND status='active'`, [pid])).rows[0].n);
    if (mine >= MAX_PER_PLAYER) throw new AppError(409, `แปะได้สูงสุด ${MAX_PER_PLAYER} เด็ค ลบของเก่าก่อน`);
    const author = String((await this.db.query<any>(`SELECT name FROM players WHERE id=$1`, [pid])).rows[0]?.name ?? 'ผู้เล่น').slice(0, 24);
    const r = (await this.db.query<any>(`INSERT INTO shared_decks(player_id, author, name, cards, evo) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING id`, [pid, author, name, JSON.stringify(b.cards), evo ? JSON.stringify(evo) : null])).rows[0];
    return { id: r.id };
  }

  async remove(key: string | undefined, id: string) {
    const pid = await this.eco.resolveRequired(key);
    const r = await this.db.query(`DELETE FROM shared_decks WHERE id=$1 AND player_id=$2`, [id, pid]);
    if (!(r as any).affectedRows && !(r as any).rowCount) throw new AppError(404, 'ไม่พบเด็คนี้ หรือไม่ใช่เด็คของคุณ');
    return { ok: true };
  }

  /** Counts a "use this deck" press (the deck itself is copied by the client into its own deck list). */
  async copied(id: string) { await this.db.query(`UPDATE shared_decks SET copies=copies+1 WHERE id=$1 AND status='active'`, [id]); return { ok: true }; }

  /** Owner moderation (super_admin 'users'): hide / unhide / mark official. */
  async moderate(u: any, id: string, b: { status?: unknown; official?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    const sets: string[] = [], vals: unknown[] = [];
    if (b.status !== undefined) { if (b.status !== 'active' && b.status !== 'hidden') throw new AppError(422, 'status ต้องเป็น active หรือ hidden'); vals.push(b.status); sets.push(`status=$${vals.length}`); }
    if (b.official !== undefined) { if (typeof b.official !== 'boolean') throw new AppError(422, 'official ต้องเป็น true/false'); vals.push(b.official); sets.push(`official=$${vals.length}`); }
    if (!sets.length) throw new AppError(422, 'ไม่มีอะไรให้เปลี่ยน');
    vals.push(id);
    await this.db.query(`UPDATE shared_decks SET ${sets.join(', ')} WHERE id=$${vals.length}`, vals);
    await this.svc.audit(u, 'shared_deck.moderate', id, { status: b.status, official: b.official }, 'shared_deck');
    return { ok: true };
  }
  async adminList(u: any) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    return (await this.db.query<any>(`SELECT id, author, name, copies, official, status, created_at, jsonb_array_length(cards) n FROM shared_decks ORDER BY created_at DESC LIMIT 200`)).rows;
  }
}
