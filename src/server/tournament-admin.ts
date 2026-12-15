import { AppError, can, type CardService, type User } from './service.ts';
import { TOURNAMENT_SIZES, roundCount } from '../engine/tournament-pairing.ts';
import { drawRound } from './tournament-flow.ts';
import { normalizeConfig, type TournamentRow, type EntryRow, type MatchRow } from './tournament-types.ts';

/** Admin side of tournaments. Every method needs the 'users' permission (same as the Story switch) and writes the audit log. */
export class TournamentAdmin {
  constructor(private svc: CardService) {}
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

  async create(u: User, b: { name?: unknown; size?: unknown; config?: unknown }): Promise<{ id: string }> {
    this.need(u);
    const name = TournamentAdmin.name(b.name), size = TournamentAdmin.size(b.size), config = normalizeConfig(b.config);
    const id = (await this.db.query<any>(`INSERT INTO tournaments(name,size,config,created_by) VALUES ($1,$2,$3::jsonb,$4) RETURNING id`, [name, size, JSON.stringify(config), u.email])).rows[0].id as string;
    await this.audit(u, 'create', id, { name, size });
    return { id };
  }

  /** Name, size and settings can change only while the tournament is a draft or open for registration (settings are frozen once check-in opens). */
  async update(u: User, id: string, b: { name?: unknown; size?: unknown; config?: unknown }): Promise<{ ok: true }> {
    this.need(u);
    const t = await this.row(id);
    if (t.status !== 'draft' && t.status !== 'registration') throw new AppError(409, 'แก้ไขไม่ได้แล้ว (เปิดเช็คอินหรือเริ่มแข่งแล้ว)');
    const name = b.name === undefined ? t.name : TournamentAdmin.name(b.name), size = b.size === undefined ? t.size : TournamentAdmin.size(b.size);
    const config = b.config === undefined ? t.config : normalizeConfig({ ...t.config, ...(b.config as object) });
    await this.db.query(`UPDATE tournaments SET name=$2, size=$3, config=$4::jsonb WHERE id=$1`, [id, name, size, JSON.stringify(config)]);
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
    return { tournaments: (await this.db.query<any>(`SELECT t.*, (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id AND e.status<>'removed') entries FROM tournaments t ORDER BY t.created_at DESC`)).rows };
  }

  async get(u: User, id: string): Promise<{ tournament: TournamentRow; entries: (EntryRow & { name: string })[]; matches: MatchRow[] }> {
    this.need(u);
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
}
