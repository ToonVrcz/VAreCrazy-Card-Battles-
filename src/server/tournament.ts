import { AppError, type CardService } from './service.ts';
import { Economy } from './economy.ts';
import { Rooms } from './rooms.ts';
import { validateTournamentDeck } from '../engine/tournament-rules.ts';
import type { TConfig, TournamentRow, EntryRow, EntryStatus, TStatus } from './tournament-types.ts';

type Tx = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };
const UUID = /^[0-9a-f-]{36}$/i;

/** Player-facing side of tournaments: list, register, withdraw, check in, change deck, Ready, my match. */
export class Tournaments {
  private eco: Economy; private rooms: Rooms;
  constructor(private svc: CardService) { this.eco = new Economy(svc); this.rooms = new Rooms(svc); }
  private get db() { return this.svc.db; }

  /** Locks and returns the tournament row (404 for a bad id). */
  private async lock(tx: Tx, id: string): Promise<TournamentRow> {
    const r = UUID.test(id) ? (await tx.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1 AND status<>'draft' FOR UPDATE`, [id])).rows[0] : undefined;
    if (!r) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
    return r;
  }

  /** Main + Evolution deck checks of the online rooms (owned cards, Signature cards) plus the tournament's card limits. A main deck is required. */
  private async checked(pid: string, deck: unknown, evo: unknown, cfg: TConfig): Promise<{ deck: string[]; evo: string[] }> {
    if (!Array.isArray(deck)) throw new AppError(400, 'ต้องเลือกเด็คหลัก 40 ใบ');
    const e = evo === undefined || evo === null ? [] : evo;
    const { pool } = await this.rooms.loadPool();
    await this.rooms.checkDecksFor(pid, deck, e, pool);
    const err = validateTournamentDeck(deck, e, new Map(pool.map(c => [c.id, c])), await this.eco.inventory(pid), cfg.cardRules);
    if (err) throw new AppError(400, err);
    return { deck: deck as string[], evo: e as string[] };
  }

  /** Config of an open tournament, read outside any transaction (the deck checks use their own connection; PGlite would deadlock inside a transaction). Settings are frozen once check-in opens. */
  private async configOf(id: string): Promise<TConfig> {
    const r = UUID.test(id) ? (await this.db.query<any>(`SELECT config FROM tournaments WHERE id=$1 AND status<>'draft'`, [id])).rows[0] : undefined;
    if (!r) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
    return r.config as TConfig;
  }

  async list(pkey?: string) {
    const pid = pkey ? await this.eco.resolve(pkey) : null;
    const rows = (await this.db.query<any>(`SELECT t.id, t.name, t.size, t.status, t.rounds, t.config, t.champion_player_id,
        (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id AND e.status<>'removed') entries,
        (SELECT e.status FROM tournament_entries e WHERE e.tournament_id=t.id AND e.player_id=$1::uuid) mine
      FROM tournaments t WHERE t.status<>'draft' ORDER BY (t.status IN ('registration','checkin','running')) DESC, t.created_at DESC LIMIT 50`, [pid])).rows;
    return { tournaments: rows.map(r => ({ id: r.id as string, name: r.name as string, size: r.size as number, status: r.status as TStatus, rounds: r.rounds as number | null,
      entries: r.entries as number, plannedStart: (r.config as TConfig).plannedStart, prizes: (r.config as TConfig).prizes, mine: (r.mine ?? null) as EntryStatus | null })) };
  }

  async register(pkey: string, id: string): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.status !== 'registration' && t.status !== 'checkin') throw new AppError(409, 'ตอนนี้ยังไม่เปิดรับสมัคร หรือปิดรับสมัครแล้ว');
      const mine = (await tx.query<EntryRow>(`SELECT status FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, pid])).rows[0];
      if (mine) throw new AppError(409, mine.status === 'removed' ? 'คุณถูกนำออกจากทัวร์นาเมนต์นี้แล้ว' : 'คุณสมัครทัวร์นาเมนต์นี้แล้ว');
      const n = (await tx.query<any>(`SELECT count(*)::int c FROM tournament_entries WHERE tournament_id=$1 AND status<>'removed'`, [id])).rows[0].c;
      if (n >= t.size) throw new AppError(409, 'ทัวร์นาเมนต์เต็มแล้ว');
      await tx.query(`INSERT INTO tournament_entries(tournament_id, player_id) VALUES ($1,$2)`, [id, pid]);
      return { ok: true as const };
    });
  }

  async withdraw(pkey: string, id: string): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.status !== 'registration' && t.status !== 'checkin') throw new AppError(409, 'ถอนตัวไม่ได้แล้ว');
      const r = await tx.query(`DELETE FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 AND status IN ('registered','checked_in') RETURNING 1`, [id, pid]);
      if (!r.rows.length) throw new AppError(404, 'คุณยังไม่ได้สมัครทัวร์นาเมนต์นี้');
      return { ok: true as const };
    });
  }

  /** Check-in: validates the decks against the online-room checks and the tournament's card limits, then saves them on the entry. */
  async checkIn(pkey: string, id: string, deck: unknown, evo: unknown): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey), cfg = await this.configOf(id);
    const d = await this.checked(pid, deck, evo, cfg);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.status !== 'checkin') throw new AppError(409, 'ยังไม่ถึงช่วงเช็คอิน');
      const e = (await tx.query<EntryRow>(`SELECT status FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 FOR UPDATE`, [id, pid])).rows[0];
      if (!e || (e.status !== 'registered' && e.status !== 'checked_in')) throw new AppError(409, 'คุณยังไม่ได้สมัครทัวร์นาเมนต์นี้');
      await tx.query(`UPDATE tournament_entries SET deck=$3::jsonb, evo=$4::jsonb, status='checked_in', checked_in_at=COALESCE(checked_in_at, now()) WHERE tournament_id=$1 AND player_id=$2`, [id, pid, JSON.stringify(d.deck), JSON.stringify(d.evo)]);
      return { ok: true as const };
    });
  }

  /** Replace the saved decks: while checked in before the start (Task 7 adds the match preparation window). */
  async setDeck(pkey: string, id: string, deck: unknown, evo: unknown): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey), cfg = await this.configOf(id);
    const d = await this.checked(pid, deck, evo, cfg);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      const e = (await tx.query<EntryRow>(`SELECT status FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 FOR UPDATE`, [id, pid])).rows[0];
      if (!e) throw new AppError(404, 'คุณยังไม่ได้สมัครทัวร์นาเมนต์นี้');
      if (!(t.status === 'checkin' && e.status === 'checked_in')) throw new AppError(409, 'เปลี่ยนเด็คไม่ได้ในตอนนี้');
      await tx.query(`UPDATE tournament_entries SET deck=$3::jsonb, evo=$4::jsonb WHERE tournament_id=$1 AND player_id=$2`, [id, pid, JSON.stringify(d.deck), JSON.stringify(d.evo)]);
      return { ok: true as const };
    });
  }
}
