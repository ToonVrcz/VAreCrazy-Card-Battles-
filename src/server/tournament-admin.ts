import { settleEscrow } from './tournament-escrow.ts';
import { AppError, can, type CardService, type User } from './service.ts';
import { TOURNAMENT_SIZES, roundCount } from '../engine/tournament-pairing.ts';
import { drawRound, completeMatch } from './tournament-flow.ts';
import { Rooms } from './rooms.ts';
import { Tournaments } from './tournament.ts';
import { normalizeConfig, type TournamentRow, type EntryRow, type MatchRow } from './tournament-types.ts';

/** Admin side of tournaments. Every method needs the 'users' permission (same as the Story switch) and writes the audit log. */
export class TournamentAdmin {
  private rooms: Rooms; private player: Tournaments;
  constructor(private svc: CardService) { this.rooms = new Rooms(svc); this.player = new Tournaments(svc); }
  private get db() { return this.svc.db; }
  private need(u: User) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); }
  private async audit(u: User, action: string, id: string, diff?: unknown) { await this.svc.audit(u, 'tournament.' + action, id, diff, 'tournament'); }

  private async row(id: string): Promise<TournamentRow> {
    const r = /^[0-9a-f-]{36}$/i.test(id) ? (await this.db.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0] : undefined;
    if (!r) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
    return r;
  }
  private static size(x: unknown): number {
    const n = Number(x);
    if (!(TOURNAMENT_SIZES as readonly number[]).includes(n)) throw new AppError(422, `จำนวนผู้เล่นต้องเป็น ${TOURNAMENT_SIZES.join('/')}`);
    return n;
  }
  private static name(x: unknown): string {
    const s = String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!s) throw new AppError(422, 'ต้องตั้งชื่อทัวร์นาเมนต์');
    return s;
  }

  async create(u: User, b: { name?: unknown; size?: unknown; config?: unknown; season?: unknown }): Promise<{ id: string }> {
    this.need(u);
    const name = TournamentAdmin.name(b.name), size = TournamentAdmin.size(b.size), config = normalizeConfig(b.config);
    const season = String(b.season ?? '').trim().slice(0, 40) || null;
    const id = (await this.db.query<any>(`INSERT INTO tournaments(name,size,config,created_by,season) VALUES ($1,$2,$3::jsonb,$4,$5) RETURNING id`, [name, size, JSON.stringify(config), u.email, season])).rows[0].id as string;
    await this.audit(u, 'create', id, { name, size });
    return { id };
  }

  /** Name, size and settings can change only while the tournament is a draft or open for registration (settings are frozen once check-in opens). */
  async update(u: User, id: string, b: { name?: unknown; size?: unknown; config?: unknown; season?: unknown }): Promise<{ ok: true }> {
    this.need(u);
    const t = await this.row(id);
    if (t.status !== 'draft' && t.status !== 'registration') throw new AppError(409, 'แก้ไขไม่ได้แล้ว (เปิดเช็คอินหรือเริ่มแข่งแล้ว)');
    const name = b.name === undefined ? t.name : TournamentAdmin.name(b.name), size = b.size === undefined ? t.size : TournamentAdmin.size(b.size);
    const config = b.config === undefined ? t.config : normalizeConfig({ ...t.config, ...(b.config as object) });
    const season = b.season === undefined ? t.season ?? null : String(b.season).trim().slice(0, 40) || null;
    await this.db.query(`UPDATE tournaments SET name=$2, size=$3, config=$4::jsonb, season=$5 WHERE id=$1`, [id, name, size, JSON.stringify(config), season]);
    await this.audit(u, 'update', id, { name, size });
    return { ok: true };
  }

  async open(u: User, id: string, stage: 'registration' | 'checkin'): Promise<{ ok: true }> {
    this.need(u);
    const t = await this.row(id), from = stage === 'registration' ? 'draft' : stage === 'checkin' ? 'registration' : null;
    if (!from) throw new AppError(422, 'stage ไม่ถูกต้อง');
    if (t.status !== from) throw new AppError(409, `เปิด ${stage} ได้เฉพาะตอนสถานะ ${from} (ตอนนี้ ${t.status})`);
    await this.db.query(`UPDATE tournaments SET status=$2 WHERE id=$1`, [id, stage]);
    await this.audit(u, 'open', id, { stage });
    return { ok: true };
  }

  async list(u: User): Promise<{ tournaments: (TournamentRow & { entries: number })[] }> {
    this.need(u);
    return { tournaments: (await this.db.query<any>(`SELECT t.*, (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id AND e.status<>'removed') entries FROM tournaments t WHERE t.kind='official' ORDER BY t.created_at DESC`)).rows };
  }

  async get(u: User, id: string): Promise<{ tournament: TournamentRow; entries: (EntryRow & { name: string })[]; matches: MatchRow[] }> {
    this.need(u);
    await this.player.tick(id);   // lazy progress: settle windows that already ended
    const tournament = await this.row(id);
    const entries = (await this.db.query<any>(`SELECT e.*, p.name FROM tournament_entries e JOIN players p ON p.id=e.player_id WHERE e.tournament_id=$1 ORDER BY e.registered_at`, [id])).rows;
    const matches = (await this.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id])).rows;
    return { tournament, entries, matches };
  }

  /** Closes check-in and draws round 1. Players who did not check in (and any in `drop`) are removed; the rest must be an allowed size.
   *  `rnd` is a test seam for a repeatable draw. */
  async start(u: User, id: string, o: { drop?: string[]; rnd?: (n: number) => number } = {}): Promise<{ players: number; rounds: number }> {
    this.need(u);
    const out = await this.db.transaction(async (tx: any) => {
      const t = (await tx.query(`SELECT * FROM tournaments WHERE id=$1 AND status='checkin' FOR UPDATE`, [id])).rows[0];
      if (!t) throw new AppError((await tx.query(`SELECT 1 FROM tournaments WHERE id::text=$1`, [id])).rows.length ? 409 : 404, 'เริ่มแข่งได้เฉพาะตอนเปิดเช็คอินอยู่ (หรือไม่พบทัวร์นาเมนต์)');
      const drop = Array.isArray(o.drop) ? o.drop.filter((x): x is string => typeof x === 'string') : [];
      await tx.query(`UPDATE tournament_entries SET status='removed' WHERE tournament_id=$1 AND (status='registered' OR player_id::text = ANY($2::text[]))`, [id, drop]);
      const n = (await tx.query(`SELECT count(*)::int c FROM tournament_entries WHERE tournament_id=$1 AND status='checked_in'`, [id])).rows[0].c as number;
      if (n < 4) throw new AppError(422, `ผู้เล่นไม่ถึง 4 คน (เช็คอินแล้ว ${n} คน)`);
      if (!(TOURNAMENT_SIZES as readonly number[]).includes(n)) throw new AppError(422, `จำนวนผู้เล่น ${n} คนเริ่มไม่ได้ ต้องเป็น ${TOURNAMENT_SIZES.join('/')} คน — เลือกคนที่จะตัดออกแล้วลองใหม่`);
      const rounds = roundCount(n);
      await tx.query(`UPDATE tournament_entries SET status='active' WHERE tournament_id=$1 AND status='checked_in'`, [id]);
      await tx.query(`UPDATE tournaments SET status='running', rounds=$2, current_round=0, started_at=now() WHERE id=$1`, [id, rounds]);
      await drawRound(tx, id, o.rnd);
      return { players: n, rounds };
    });
    await this.audit(u, 'start', id, out);
    return out;
  }

  /** Locks the tournament row, then returns it (the lock order everywhere is tournament → match → room). */
  private async lockRow(tx: any, id: string): Promise<TournamentRow> {
    const t = /^[0-9a-f-]{36}$/i.test(id) ? (await tx.query(`SELECT * FROM tournaments WHERE id=$1 FOR UPDATE`, [id])).rows[0] : undefined;
    if (!t) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
    return t;
  }
  /** Closes the game room of a match that is being decided by hand; the player in `loserSeat` is the one shown as having lost. */
  private async closeRoom(tx: any, m: MatchRow, loserSeat: 0 | 1) { if (m.room_code && m.status === 'playing') await this.rooms.adminFinish(tx, m.room_code, loserSeat); }

  /** Before the start: the entry becomes `removed`. While running: same as disqualify. */
  async remove(u: User, id: string, playerId: string): Promise<{ ok: true }> {
    this.need(u);
    const t = await this.row(id);
    if (t.status === 'running') return this.disqualify(u, id, playerId);
    if (t.status === 'finished' || t.status === 'cancelled') throw new AppError(409, 'ทัวร์นาเมนต์จบแล้ว');
    const r = await this.db.query(`UPDATE tournament_entries SET status='removed' WHERE tournament_id=$1 AND player_id::text=$2 AND status<>'removed' RETURNING 1`, [id, String(playerId)]);
    if (!r.rows.length) throw new AppError(404, 'ไม่พบผู้เล่นคนนี้ในทัวร์นาเมนต์');
    await this.audit(u, 'remove', id, { playerId });
    return { ok: true };
  }

  /** Disqualifies a player of a running tournament (no prize). Their unfinished match goes to the opponent (`dq`), a running room is closed, and when that was the last open match of the round
   *  the next round is drawn (or the tournament finishes when one player is left). A player who is already eliminated is only marked. */
  async disqualify(u: User, id: string, playerId: string): Promise<{ ok: true }> {
    this.need(u);
    await this.db.transaction(async (tx: any) => {
      const t = await this.lockRow(tx, id);
      if (t.status !== 'running') throw new AppError(409, 'ตัดสิทธิ์ได้เฉพาะตอนทัวร์นาเมนต์กำลังแข่ง ก่อนเริ่มให้ใช้ "นำออก"');
      const e = (await tx.query(`SELECT status FROM tournament_entries WHERE tournament_id=$1 AND player_id::text=$2 FOR UPDATE`, [id, String(playerId)])).rows[0];
      if (!e || e.status === 'removed') throw new AppError(404, 'ไม่พบผู้เล่นคนนี้ในทัวร์นาเมนต์');
      if (e.status === 'dq') return;
      const wasActive = e.status === 'active';
      await tx.query(`UPDATE tournament_entries SET status='dq' WHERE tournament_id=$1 AND player_id::text=$2`, [id, String(playerId)]);
      if (!wasActive) return;
      const m = (await tx.query(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND status<>'done' AND (p0::text=$2 OR p1::text=$2) FOR UPDATE`, [id, String(playerId)])).rows[0] as MatchRow | undefined;
      if (m) { const seat = String(m.p0) === String(playerId) ? 0 : 1; await this.closeRoom(tx, m, seat); await completeMatch(tx, m.id, (seat === 0 ? m.p1 : m.p0)!, 'dq'); return; }
      // No open match (e.g. a bye in this round): nothing to complete. If that leaves the round with nothing open, move on.
      const open = (await tx.query(`SELECT count(*)::int c FROM tournament_matches WHERE tournament_id=$1 AND round=$2 AND status<>'done'`, [id, t.current_round])).rows[0].c;
      if (open === 0) await drawRound(tx, id);
    });
    await this.audit(u, 'disqualify', id, { playerId });
    return { ok: true };
  }

  /** Decides a match by hand (`admin`): closes its room and advances the chosen winner. */
  async setResult(u: User, matchId: string, winnerPlayerId: string): Promise<{ ok: true }> {
    this.need(u);
    const tid = await this.db.transaction(async (tx: any) => {
      const mm = /^[0-9a-f-]{36}$/i.test(matchId) ? (await tx.query(`SELECT tournament_id FROM tournament_matches WHERE id=$1`, [matchId])).rows[0] : undefined;
      if (!mm) throw new AppError(404, 'ไม่พบแมตช์นี้');
      const t = await this.lockRow(tx, mm.tournament_id);
      const m = (await tx.query(`SELECT * FROM tournament_matches WHERE id=$1 FOR UPDATE`, [matchId])).rows[0] as MatchRow;
      if (t.status !== 'running') throw new AppError(409, 'ทัวร์นาเมนต์ไม่ได้กำลังแข่งอยู่');
      if (m.status === 'done') throw new AppError(409, 'แมตช์นี้จบแล้ว');
      if (!m.p1 || (String(winnerPlayerId) !== String(m.p0) && String(winnerPlayerId) !== String(m.p1))) throw new AppError(400, 'ผู้ชนะต้องเป็นผู้เล่นในแมตช์นี้');
      await this.closeRoom(tx, m, String(winnerPlayerId) === String(m.p0) ? 1 : 0);
      await completeMatch(tx, matchId, winnerPlayerId, 'admin');
      return t.id as string;
    });
    await this.audit(u, 'setResult', tid, { matchId, winnerPlayerId });
    return { ok: true };
  }

  /** Adds 30–900 s to the preparation window of a match that is still in `prep` (counted from now when the window already ran out, so the extra time is real). */
  async extend(u: User, matchId: string, seconds: number): Promise<{ ok: true; prepDeadline: string }> {
    this.need(u);
    const n = Number(seconds);
    if (!Number.isInteger(n) || n < 30 || n > 900) throw new AppError(422, 'ต่อเวลาได้ 30–900 วินาที');
    const out = await this.db.transaction(async (tx: any) => {
      const mm = /^[0-9a-f-]{36}$/i.test(matchId) ? (await tx.query(`SELECT tournament_id FROM tournament_matches WHERE id=$1`, [matchId])).rows[0] : undefined;
      if (!mm) throw new AppError(404, 'ไม่พบแมตช์นี้');
      const t = await this.lockRow(tx, mm.tournament_id);
      const r = (await tx.query(`UPDATE tournament_matches SET prep_deadline = GREATEST(prep_deadline, now()) + make_interval(secs => $2) WHERE id=$1 AND status='prep' RETURNING prep_deadline`, [matchId, n])).rows[0];
      if (!r) throw new AppError(409, 'ต่อเวลาได้เฉพาะแมตช์ที่อยู่ในช่วงเตรียมตัว');
      return { tid: t.id as string, prepDeadline: new Date(r.prep_deadline).toISOString() };
    });
    await this.audit(u, 'extend', out.tid, { matchId, seconds: n });
    return { ok: true, prepDeadline: out.prepDeadline };
  }

  /** Cancels a tournament that has not finished: running rooms are closed, nothing is paid. */
  async cancel(u: User, id: string): Promise<{ ok: true }> {
    this.need(u);
    await this.db.transaction(async (tx: any) => {
      const t = await this.lockRow(tx, id);
      if (t.status === 'finished' || t.status === 'cancelled') throw new AppError(409, 'ทัวร์นาเมนต์จบหรือถูกยกเลิกไปแล้ว');
      const live = (await tx.query(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND status='playing' FOR UPDATE`, [id])).rows as MatchRow[];
      for (const m of live) await this.closeRoom(tx, m, 0);   // no result exists: seat 0 is only the one the room shows as having left
      await tx.query(`UPDATE tournaments SET status='cancelled', finished_at=now() WHERE id=$1`, [id]);
      await settleEscrow(tx, id);
    });
    await this.audit(u, 'cancel', id);
    return { ok: true };
  }

  /** Running matches for the admin screen: countdown, who has not pressed Ready, room code. */
  async live(u: User, id: string) {
    this.need(u);
    await this.player.tick(id);
    const t = await this.row(id);
    const rows = (await this.db.query<any>(`SELECT m.*, extract(epoch FROM (m.prep_deadline - now()))::int AS left_s, a.name n0, b.name n1
      FROM tournament_matches m LEFT JOIN players a ON a.id=m.p0 LEFT JOIN players b ON b.id=m.p1
      WHERE m.tournament_id=$1 AND m.status<>'done' ORDER BY m.round, m.slot`, [id])).rows;
    return { tournament: { id: t.id, name: t.name, status: t.status, round: t.current_round, rounds: t.rounds },
      matches: rows.map(m => ({ id: m.id as string, round: m.round as number, slot: m.slot as number, bestOf: m.best_of as number, gameNo: m.game_no as number, wins: m.wins as number[], status: m.status as 'prep' | 'playing',
        secondsLeft: m.status === 'prep' && m.left_s !== null ? Math.max(0, m.left_s as number) : null,
        players: [{ id: m.p0 as string, name: (m.n0 ?? null) as string | null, ready: !!m.ready[0] }, { id: m.p1 as string, name: (m.n1 ?? null) as string | null, ready: !!m.ready[1] }],
        notReady: m.status === 'prep' ? [!m.ready[0] ? m.n0 : null, !m.ready[1] ? m.n1 : null].filter((x): x is string => !!x) : [], roomCode: (m.room_code ?? null) as string | null })) };
  }

  /** Every entry with its decks re-validated against today's card pool, inventory and the tournament's limits. */
  async entries(u: User, id: string) {
    this.need(u);
    const t = await this.row(id);
    const rows = (await this.db.query<any>(`SELECT e.*, p.name FROM tournament_entries e JOIN players p ON p.id=e.player_id WHERE e.tournament_id=$1 ORDER BY e.registered_at, e.player_id`, [id])).rows;
    const out: { playerId: string; name: string; status: string; hadBye: boolean; finalPlace: number | null; checkedInAt: string | null; deckValid: boolean; reason: string | null }[] = [];
    for (const e of rows) {
      const reason = e.status === 'removed' ? null : await this.player.deckProblem(e.player_id, e.deck, e.evo, t.config);
      out.push({ playerId: e.player_id, name: e.name, status: e.status, hadBye: e.had_bye, finalPlace: e.final_place ?? null, checkedInAt: e.checked_in_at ? new Date(e.checked_in_at).toISOString() : null, deckValid: reason === null && e.status !== 'removed', reason });
    }
    return out;
  }
}
