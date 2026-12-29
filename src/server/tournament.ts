import { AppError, type CardService } from './service.ts';
import { Economy } from './economy.ts';
import { Rooms } from './rooms.ts';
import { validateTournamentDeck } from '../engine/tournament-rules.ts';
import { GRACE_MS } from '../engine/tournament-time.ts';
import { buildSet, validateFreeCopies } from '../engine/deck-view.ts';
import { completeMatch, drawRound, botLevels, secureRnd, type BotLevelName } from './tournament-flow.ts';
import { TOURNAMENT_SIZES, roundCount } from '../engine/tournament-pairing.ts';
const FRIENDLY_TTL_H = 6;
const MAX_BANNED = 30;
/** True when somebody besides the host (and bots) is in the room: from then on a card prize cannot be changed or taken back (owner 2026-12-23). */
const prizeLocked = async (db: Tx, tid: string, host: string) =>
  (await db.query(`SELECT 1 FROM tournament_escrow WHERE tournament_id=$1 AND status='held' LIMIT 1`, [tid])).rows.length > 0 && await othersInside(db, tid, host);
const othersInside = async (db: Tx, tid: string, host: string) =>
  (await db.query(`SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND player_id<>$2 AND bot_level IS NULL AND status<>'removed' LIMIT 1`, [tid, host])).rows.length > 0;
import { normalizeConfig } from './tournament-types.ts';
import { applyGameResult } from './tournament-settle.ts';
import { MAX_PRIZE_CARDS, eligibleCards, replacePrizes, settleEscrow, type PrizeCard } from './tournament-escrow.ts';
import type { TConfig, TournamentRow, EntryRow, EntryStatus, TStatus, MatchRow } from './tournament-types.ts';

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

  /** Re-checks a saved deck pair against the current card pool, the player's inventory and the tournament's limits. null = still legal, otherwise the Thai reason (used by the admin entry list). */
  async deckProblem(pid: string, deck: unknown, evo: unknown, cfg: TConfig): Promise<string | null> {
    if (!Array.isArray(deck) || !deck.length) return 'ยังไม่ได้ส่งเด็ค';
    try { await this.checked(pid, deck, evo ?? [], cfg); return null; }
    catch (e) { if (e instanceof AppError) return e.message; throw e; }
  }

  /** Friendly rooms nobody started within FRIENDLY_TTL_H hours are cancelled, so abandoned rooms cannot fill the open-room cap. */
  private async expireFriendly(): Promise<void> {
    await this.db.transaction(async (tx: Tx) => {
      const gone = (await tx.query<any>(`UPDATE tournaments SET status='cancelled', finished_at=now() WHERE kind='friendly' AND status='checkin' AND created_at < now() - make_interval(hours => $1) RETURNING id`, [FRIENDLY_TTL_H])).rows;
      for (const t of gone) await settleEscrow(tx, t.id);
    });
  }

  async list(pkey?: string) {
    await this.expireFriendly();
    const pid = pkey ? await this.eco.resolve(pkey) : null;
    const rows = (await this.db.query<any>(`SELECT t.id, t.name, t.size, t.status, t.rounds, t.config, t.champion_player_id, t.kind, t.season, t.host_player_id, (SELECT name FROM players WHERE id=t.host_player_id) host_name,
        (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id AND e.status<>'removed') entries,
        (SELECT e.status FROM tournament_entries e WHERE e.tournament_id=t.id AND e.player_id=$1::uuid) mine
      FROM tournaments t WHERE t.status<>'draft' AND (t.kind='official' OR t.status IN ('checkin','running'))
      ORDER BY (t.status IN ('registration','checkin','running')) DESC, t.created_at DESC LIMIT 60`, [pid])).rows;
    return { tournaments: rows.map(r => ({ id: r.id as string, name: r.name as string, size: r.size as number, status: r.status as TStatus, rounds: r.rounds as number | null, kind: (r.kind ?? 'official') as 'official' | 'friendly', season: (r.season ?? null) as string | null,
      hostName: (r.host_name ?? null) as string | null, isHost: !!pid && r.host_player_id === pid,
      entries: r.entries as number, plannedStart: (r.config as TConfig).plannedStart, prizes: (r.config as TConfig).prizes, mine: (r.mine ?? null) as EntryStatus | null })) };
  }

  /** A player opens a friendly room: no prizes, the host is already inside, everybody else registers and presses ready (= check-in with a deck); the host starts when it is full and all are ready. */
  async createFriendly(pkey: string, b: { name?: unknown; size?: unknown; maxLevel?: unknown; maxEvoCards?: unknown; banned?: unknown; prepSeconds?: unknown }): Promise<{ id: string }> {
    const pid = await this.eco.resolveRequired(pkey); await this.eco.needWar(pid);
    const name = String(b.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 40), size = Number(b.size);
    if (!name) throw new AppError(422, 'ต้องตั้งชื่อห้อง');
    if (!(TOURNAMENT_SIZES as readonly number[]).includes(size)) throw new AppError(422, `จำนวนผู้เล่นต้องเป็น ${TOURNAMENT_SIZES.join('/')}`);
    const config = normalizeConfig({ cardRules: { maxLevel: b.maxLevel, maxEvoCards: b.maxEvoCards, banned: b.banned }, prepSeconds: b.prepSeconds });
    if (config.cardRules.banned.length > MAX_BANNED) throw new AppError(422, `แบนการ์ดได้ไม่เกิน ${MAX_BANNED} ใบ`);
    if (config.cardRules.banned.length) {
      const known = new Set((await this.rooms.loadPool()).pool.map(c => c.id));
      if (config.cardRules.banned.some(c => !known.has(c))) throw new AppError(422, 'ไม่พบการ์ดที่เลือกแบน');
    }
    await this.expireFriendly();
    return this.db.transaction(async (tx: Tx) => {
      await tx.query(`SELECT 1 FROM players WHERE id=$1 FOR UPDATE`, [pid]);   // serialises one host's concurrent creates
      if ((await tx.query<any>(`SELECT 1 FROM tournaments WHERE kind='friendly' AND host_player_id=$1 AND status IN ('checkin','running')`, [pid])).rows.length) throw new AppError(409, 'คุณมีห้องแข่งที่ยังเปิดอยู่แล้ว ยกเลิกหรือแข่งให้จบก่อน');
      if ((await tx.query<any>(`SELECT count(*)::int c FROM tournaments WHERE kind='friendly' AND status='checkin'`)).rows[0].c >= 100) throw new AppError(409, 'ห้องแข่งกระชับมิตรเต็มระบบ ลองใหม่ภายหลัง');
      const id = (await tx.query<any>(`INSERT INTO tournaments(name,size,status,config,created_by,kind,host_player_id) VALUES ($1,$2,'checkin',$3::jsonb,'player','friendly',$4) RETURNING id`, [name, size, JSON.stringify(config), pid])).rows[0].id as string;
      await tx.query(`INSERT INTO tournament_entries(tournament_id, player_id) VALUES ($1,$2)`, [id, pid]);
      return { id };
    });
  }

  async hostCancel(pkey: string, id: string): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.kind !== 'friendly' || t.host_player_id !== pid) throw new AppError(403, 'เฉพาะเจ้าของห้องเท่านั้น');
      if (t.status !== 'checkin') throw new AppError(409, 'ยกเลิกไม่ได้แล้ว (เริ่มแข่งไปแล้ว)');
      await tx.query(`UPDATE tournaments SET status='cancelled', finished_at=now() WHERE id=$1`, [id]);
      await settleEscrow(tx, id);
      return { ok: true as const };
    });
  }

  /** The caller's friendly room while it is still open for players (403 for anyone but the host). */
  private async hostRoom(tx: Tx, pid: string, id: string): Promise<TournamentRow> {
    const t = await this.lock(tx, id);
    if (t.kind !== 'friendly' || t.host_player_id !== pid) throw new AppError(403, 'เฉพาะเจ้าของห้องเท่านั้น');
    if (t.status !== 'checkin') throw new AppError(409, 'เริ่มแข่งไปแล้ว แก้รายชื่อไม่ได้');
    return t;
  }

  /** What the host may put up as the champion's prize. */
  async prizeCards(pkey: string, id: string): Promise<{ max: number; cards: PrizeCard[] }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      await this.hostRoom(tx, pid, id);
      const mine = (await tx.query<any>(`SELECT card_id id, count(*)::int n FROM tournament_escrow WHERE tournament_id=$1 AND status='held' GROUP BY 1`, [id])).rows;
      const cards = await eligibleCards(tx, pid);
      // copies already put up in this room are still selectable: saving replaces the whole prize
      for (const h of mine) {
        const c = cards.find(x => x.id === h.id);
        if (c) c.count += h.n;
        else { const r = (await tx.query<any>(`SELECT name, draw_tier tier FROM cards WHERE character_id=$1`, [h.id])).rows[0]; cards.push({ id: h.id, name: r.name, tier: r.tier, count: h.n }); }
      }
      return { max: MAX_PRIZE_CARDS, cards };
    });
  }

  /** Host sets the whole card prize (an empty list takes it back). Only while the room waits, only in a room without bots. */
  async setPrizes(pkey: string, id: string, cards: unknown): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey);
    if (!Array.isArray(cards) || cards.some(c => typeof c !== 'string')) throw new AppError(400, 'รายการการ์ดไม่ถูกต้อง');
    if (cards.length > MAX_PRIZE_CARDS) throw new AppError(422, `ใส่รางวัลได้ไม่เกิน ${MAX_PRIZE_CARDS} ใบ`);
    const world = await this.rooms.loadPool(), byId = new Map(world.pool.map(c => [c.id, c]));
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.hostRoom(tx, pid, id);
      if (await prizeLocked(tx, id, pid)) throw new AppError(409, 'รางวัลถูกล็อกแล้ว มีผู้เล่นอื่นอยู่ในห้อง (ยกเลิกทั้งห้องถึงจะได้การ์ดคืน)');
      if (cards.length && (await botLevels(tx, id)).size) throw new AppError(409, 'ห้องที่มีบอทตั้งรางวัลไม่ได้ ลบบอทออกก่อน');
      await replacePrizes(tx, id, pid, cards as string[]);
      // the deck the host already checked in with must still be playable without the cards put up
      const e = (await tx.query<EntryRow>(`SELECT deck, evo FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, pid])).rows[0];
      const fb = await this.eco.freeBase(pid, tx), inv = await this.eco.inventory(pid, tx), short = (d: string[]) => d.some(id => byId.get(id)?.support && d.filter(x => x === id).length > (inv.get(id) ?? 0));
      if (cards.length && e?.deck && (validateFreeCopies(e.deck, byId, inv, fb) || short(e.deck) || validateTournamentDeck(e.deck, e.evo ?? [], byId, inv, t.config.cardRules)))
        throw new AppError(409, 'การ์ดรางวัลอยู่ในเด็คที่คุณใช้แข่ง เปลี่ยนเด็คก่อน');
      return { ok: true as const };
    });
  }

  /** A deck for a bot from the story enemy library (its level first), filtered by the room's card limits. */
  private async botDeck(level: BotLevelName, cfg: TConfig, world: Awaited<ReturnType<Rooms['loadPool']>>, decks: { level: string; deck: string[]; evo: string[] | null }[]): Promise<{ deck: string[]; evo: string[] }> {
    const byId = new Map(world.pool.map(c => [c.id, c]));
    const pool = [...decks.filter(d => d.level === level), ...decks.filter(d => d.level !== level)];
    const from = secureRnd(Math.max(1, decks.filter(d => d.level === level).length));
    for (let i = 0; i < pool.length; i++) {
      const d = pool[(from + i) % pool.length];
      const evo = (d.evo ?? []).filter(x => byId.has(x) && !cfg.cardRules.banned.includes(x) && (byId.get(x)!.level ?? 0) <= cfg.cardRules.maxLevel).slice(0, cfg.cardRules.maxEvoCards);
      const owned = new Map(evo.map(x => [x, 3]));
      if (!validateTournamentDeck(d.deck, evo, byId, owned, cfg.cardRules)) return { deck: d.deck, evo };
    }
    for (let i = 0; i < 5; i++) {   // no library deck fits the room's limits: a random deck from the pool
      const allowed = world.pool.filter(c => !cfg.cardRules.banned.includes(c.id) && (c.level ?? 0) <= cfg.cardRules.maxLevel);
      const deck = buildSet(allowed, world.pairs, Math.random, () => []).main.map(c => c.id);
      if (!validateTournamentDeck(deck, [], byId, new Map(), cfg.cardRules)) return { deck, evo: [] };
    }
    throw new AppError(409, 'ยังไม่มีเด็คบอทที่ใช้ได้กับกติกาของห้องนี้');
  }

  /** Host adds one bot, or with `fill` as many as there are free places. 'random' draws a level for each bot. */
  async addBot(pkey: string, id: string, b: { level?: unknown; fill?: unknown }): Promise<{ added: number }> {
    const pid = await this.eco.resolveRequired(pkey), want = String(b.level ?? 'random');
    const LEVELS: BotLevelName[] = ['easy', 'normal', 'hard'];
    if (want !== 'random' && !LEVELS.includes(want as BotLevelName)) throw new AppError(422, 'ระดับบอทต้องเป็น ง่าย กลาง ยาก หรือสุ่ม');
    const world = await this.rooms.loadPool();
    const decks = (await this.db.query<any>(`SELECT level, deck, evo FROM story_enemy_decks ORDER BY key`)).rows;
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.hostRoom(tx, pid, id);
      if ((await tx.query(`SELECT 1 FROM tournament_escrow WHERE tournament_id=$1 AND status='held' LIMIT 1`, [id])).rows.length) throw new AppError(409, 'ห้องที่มีรางวัลเพิ่มบอทไม่ได้');
      const n = (await tx.query<any>(`SELECT count(*)::int c FROM tournament_entries WHERE tournament_id=$1 AND status<>'removed'`, [id])).rows[0].c;
      const free = t.size - n;
      if (free <= 0) throw new AppError(409, 'ห้องเต็มแล้ว');
      await tx.query(`INSERT INTO players(key_hash, name, is_bot, created_at) SELECT 'bot:' || n, '🤖 บอท ' || n, true, '2000-01-01' FROM generate_series(1, 31) n ON CONFLICT (key_hash) DO NOTHING`);
      const ids = (await tx.query<any>(`SELECT id FROM players p WHERE is_bot AND NOT EXISTS(SELECT 1 FROM tournament_entries e WHERE e.tournament_id=$1 AND e.player_id=p.id) ORDER BY length(name), name LIMIT $2`, [id, b.fill === true ? free : 1])).rows;
      for (const bot of ids) {
        const level = want === 'random' ? LEVELS[secureRnd(3)] : want as BotLevelName, d = await this.botDeck(level, t.config, world, decks);
        await tx.query(`INSERT INTO tournament_entries(tournament_id, player_id, status, checked_in_at, deck, evo, bot_level) VALUES ($1,$2,'checked_in',now(),$3::jsonb,$4::jsonb,$5)`, [id, bot.id, JSON.stringify(d.deck), JSON.stringify(d.evo), level]);
      }
      return { added: ids.length };
    });
  }

  async removeBot(pkey: string, id: string, name: unknown): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      await this.hostRoom(tx, pid, id);
      const r = await tx.query(`DELETE FROM tournament_entries e USING players p WHERE p.id=e.player_id AND p.is_bot AND p.name=$2 AND e.tournament_id=$1 RETURNING 1`, [id, String(name ?? '')]);
      if (!r.rows.length) throw new AppError(404, 'ไม่พบบอทตัวนี้ในห้อง');
      return { ok: true as const };
    });
  }

  /** Host starts a friendly room: at least 4 players (owner 2026-12-23, it does not have to be full) and everybody inside checked in (ready). Draws the fixed bracket. */
  async hostStart(pkey: string, id: string): Promise<{ players: number; rounds: number }> {
    const pid = await this.eco.resolveRequired(pkey);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.kind !== 'friendly' || t.host_player_id !== pid) throw new AppError(403, 'เฉพาะเจ้าของห้องเท่านั้น');
      if (t.status !== 'checkin') throw new AppError(409, 'เริ่มแข่งไม่ได้ในตอนนี้');
      const c = (await tx.query<any>(`SELECT count(*)::int n, count(*) FILTER (WHERE status='checked_in')::int ready FROM tournament_entries WHERE tournament_id=$1 AND status<>'removed'`, [id])).rows[0];
      if (c.n < 4 || c.ready !== c.n) throw new AppError(409, `ต้องมีผู้เล่นอย่างน้อย 4 คนและทุกคนกดพร้อมก่อน (ตอนนี้ ${c.n} คน พร้อม ${c.ready})`);
      const rounds = roundCount(c.n);
      await tx.query(`UPDATE tournament_entries SET status='active' WHERE tournament_id=$1 AND status='checked_in'`, [id]);
      await tx.query(`UPDATE tournaments SET status='running', rounds=$2, current_round=0, started_at=now() WHERE id=$1`, [id, rounds]);
      await drawRound(tx, id);
      return { players: c.n, rounds };
    });
  }

  /** Ranking hall of fame: finished official tournaments (one per season) with their top three by name and avatar. */
  async hall() {
    const ts = (await this.db.query<any>(`SELECT id, name, season, size, finished_at, config FROM tournaments WHERE kind='official' AND status='finished' AND champion_player_id IS NOT NULL ORDER BY finished_at DESC NULLS LAST, created_at DESC LIMIT 20`)).rows;
    const seasons = [];
    for (const t of ts) {
      const r = (await this.db.query<any>(`SELECT p.name, COALESCE(um.storage_path, cm.storage_path) path, CASE WHEN p.id=$2::uuid THEN 1 ELSE e.final_place END place
        FROM tournament_entries e JOIN players p ON p.id=e.player_id
        LEFT JOIN avatars a ON a.id=p.avatar_id AND a.active LEFT JOIN media_assets um ON um.id=a.media_id LEFT JOIN cards c ON c.character_id=a.card_id LEFT JOIN media_assets cm ON cm.id=c.media_id
        WHERE e.tournament_id=$1 AND e.status NOT IN ('removed','dq') AND (p.id=$2::uuid OR e.final_place IN (2,3)) ORDER BY 3, p.name, p.id`, [t.id, (await this.db.query<any>(`SELECT champion_player_id c FROM tournaments WHERE id=$1`, [t.id])).rows[0].c])).rows;
      seasons.push({ id: t.id as string, name: t.name as string, season: (t.season ?? null) as string | null, size: t.size as number, finishedAt: t.finished_at ? new Date(t.finished_at).toISOString() : null,
        prizes: (t.config as TConfig).prizes, podium: r.map(x => ({ place: x.place as number, name: x.name as string, avatar: x.path ? '/' + (x.path as string) : null })) });
    }
    return { seasons };
  }

  async register(pkey: string, id: string): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey); await this.eco.needWar(pid);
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
      if (t.kind === 'friendly' && t.host_player_id === pid) throw new AppError(409, 'เจ้าของห้องถอนตัวไม่ได้ ให้ยกเลิกห้องแทน');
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

  /** Replace the saved decks: while checked in before the start, or in the preparation window of the player's own match. A deck change in preparation clears that player's Ready. */
  async setDeck(pkey: string, id: string, deck: unknown, evo: unknown): Promise<{ ok: true }> {
    const pid = await this.eco.resolveRequired(pkey), cfg = await this.configOf(id);
    const d = await this.checked(pid, deck, evo, cfg);
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      const e = (await tx.query<EntryRow>(`SELECT status FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 FOR UPDATE`, [id, pid])).rows[0];
      if (!e) throw new AppError(404, 'คุณยังไม่ได้สมัครทัวร์นาเมนต์นี้');
      let inPrep: MatchRow | undefined;
      if (t.status === 'running' && e.status === 'active')
        inPrep = (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND status='prep' AND (p0=$2 OR p1=$2) FOR UPDATE`, [id, pid])).rows[0];
      if (!(t.status === 'checkin' && e.status === 'checked_in') && !inPrep) throw new AppError(409, 'เปลี่ยนเด็คไม่ได้ในตอนนี้');
      if (inPrep && inPrep.game_no > 1 && t.config.betweenGameSeconds === 0) throw new AppError(409, 'ทัวร์นาเมนต์นี้ไม่ให้เปลี่ยนเด็คระหว่างเกม');
      await tx.query(`UPDATE tournament_entries SET deck=$3::jsonb, evo=$4::jsonb WHERE tournament_id=$1 AND player_id=$2`, [id, pid, JSON.stringify(d.deck), JSON.stringify(d.evo)]);
      if (inPrep) { const seat = inPrep.p0 === pid ? 0 : 1; await tx.query(`UPDATE tournament_matches SET ready[$2]=false WHERE id=$1`, [inPrep.id, seat + 1]); }   // a new deck means pressing Ready again
      return { ok: true as const };
    });
  }

  private async botSeat(tx: Tx, tid: string, m: MatchRow): Promise<{ seat: 0 | 1; level: BotLevelName } | undefined> {
    const bots = await botLevels(tx, tid);
    for (const seat of [0, 1] as const) { const level = bots.get((seat === 0 ? m.p0 : m.p1)!); if (level) return { seat, level }; }
    return undefined;
  }

  /** Starts the current game of a match whose seats are both ready: game 1 creates the room, later games rebuild the same room (the previous loser moves first). Decks are read from the entries now,
   *  so a change made in the preparation window is what gets played. Runs inside the caller's transaction on a locked match row; `world` was loaded beforehand. */
  /** Starts the next game of a match. Returns false when it did not start: a seat whose saved deck is no longer legal (card removed from the pool, level above the tournament limit) loses that game by walkover; both illegal → Ready is cleared and the deadline decides. */
  private async startGame(tx: Tx, t: TournamentRow, m: MatchRow, world: Awaited<ReturnType<Rooms['loadPool']>>): Promise<boolean> {
    const es = (await tx.query<EntryRow>(`SELECT player_id, deck, evo FROM tournament_entries WHERE tournament_id=$1 AND player_id IN ($2,$3)`, [t.id, m.p0, m.p1])).rows;
    const seat = (pid: string | null) => { const e = es.find(x => x.player_id === pid); return { m: e?.deck ?? null, e: e?.evo ?? null }; };
    const decks: [{ m: string[] | null; e: string[] | null }, { m: string[] | null; e: string[] | null }] = [seat(m.p0), seat(m.p1)], w = { pool: world.pool, pairs: world.pairs, story: world.story };
    const byId = new Map(world.pool.map(c => [c.id, c])), bad: (0 | 1)[] = [];
    for (const sd of [0, 1] as const) { const pid = sd === 0 ? m.p0 : m.p1, d = decks[sd]; if (!d.m || !pid || validateTournamentDeck(d.m, d.e ?? [], byId, await this.eco.inventory(pid, tx), t.config.cardRules)) bad.push(sd); }
    if (bad.length === 2) { await tx.query(`UPDATE tournament_matches SET ready='{f,f}' WHERE id=$1`, [m.id]); return false; }
    if (bad.length === 1) {
      const win = (1 - bad[0]) as 0 | 1;
      if (m.game_no === 1) await completeMatch(tx, m.id, (win === 0 ? m.p0 : m.p1)!, 'walkover'); else await applyGameResult(tx, m, win, 'walkover', 0);
      return false;
    }
    let code = m.room_code;
    if (!code) code = await this.rooms.createTournamentRoom(tx, { tid: t.id, matchId: m.id, players: [m.p0!, m.p1!], decks, turnMs: t.config.turnSec ? t.config.turnSec * 1000 : null, gameNo: m.game_no, name: `${t.name} R${m.round}`, world: w, bot: await this.botSeat(tx, t.id, m) });
    else { const last = m.games[m.games.length - 1]; await this.rooms.startTournamentGame(tx, code, { first: (last ? 1 - last.winnerSeat : 0) as 0 | 1, gameNo: m.game_no, decks, world: w, bot: await this.botSeat(tx, t.id, m) }); }
    await tx.query(`UPDATE tournament_matches SET status='playing', room_code=$2, ready='{t,t}' WHERE id=$1`, [m.id, code]);
    return true;
  }

  /** One tournament for the player screens: settings that matter to players, the entry list (names only), the bracket (names, scores, results; a room code only while its game is running so anyone can watch),
   *  the caller's own entry and match, and the server clock. No deck contents and no seat tokens of anybody else. */
  async get(pkey: string | undefined, id: string) {
    const pid = pkey ? await this.eco.resolve(pkey) : null;
    await this.tick(id);
    const t = UUID.test(id) ? (await this.db.query<any>(`SELECT t.*, (SELECT name FROM players WHERE id=t.champion_player_id) champion, (SELECT name FROM players WHERE id=t.host_player_id) host_name FROM tournaments t WHERE t.id=$1 AND t.status<>'draft'`, [id])).rows[0] : undefined;
    if (!t) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
    const cfg = t.config as TConfig;
    const entries = (await this.db.query<any>(`SELECT e.player_id, e.status, e.final_place, e.bot_level, p.name FROM tournament_entries e JOIN players p ON p.id=e.player_id WHERE e.tournament_id=$1 AND e.status<>'removed' ORDER BY e.registered_at, e.player_id`, [id])).rows;
    const matches = (await this.db.query<any>(`SELECT m.id, m.round, m.slot, m.best_of, m.status, m.game_no, m.wins, m.result_reason, m.winner_player_id, m.p0, m.p1, m.room_code, a.name n0, b.name n1
      FROM tournament_matches m LEFT JOIN players a ON a.id=m.p0 LEFT JOIN players b ON b.id=m.p1 WHERE m.tournament_id=$1 ORDER BY m.round, m.slot`, [id])).rows;
    const mine = pid ? entries.find(e => e.player_id === pid) : undefined;
    let myMatch: Awaited<ReturnType<Tournaments['myMatch']>> | null = null;
    if (mine && pkey && t.status === 'running') { try { myMatch = await this.myMatch(pkey, id); } catch (e) { if (!(e instanceof AppError && e.code === 404)) throw e; } }
    const cardPrizes = (await this.db.query<any>(`SELECT x.card_id id, c.name, c.draw_tier tier, x.status FROM tournament_escrow x JOIN cards c ON c.character_id=x.card_id WHERE x.tournament_id=$1 ORDER BY x.id`, [id])).rows as { id: string; name: string; tier: string; status: 'held' | 'awarded' | 'returned' }[];
    return { now: Date.now(), cardPrizes, prizeLocked: t.status === 'checkin' && t.host_player_id ? await prizeLocked(this.db as unknown as Tx, id, t.host_player_id) : t.status !== 'checkin' && cardPrizes.length > 0,
      tournament: { kind: (t.kind ?? 'official') as 'official' | 'friendly', season: (t.season ?? null) as string | null, isHost: !!pid && t.host_player_id === pid, hostName: (t.host_name ?? null) as string | null, id: t.id as string, name: t.name as string, size: t.size as number, status: t.status as TStatus, round: t.current_round as number, rounds: t.rounds as number | null, champion: (t.champion ?? null) as string | null,
        settings: { prizes: cfg.prizes, prepSeconds: cfg.prepSeconds, betweenGameSeconds: cfg.betweenGameSeconds, turnSec: cfg.turnSec, cardRules: cfg.cardRules, rulesText: cfg.rulesText, plannedStart: cfg.plannedStart } },
      players: entries.map(e => ({ name: e.name as string, status: e.status as EntryStatus, place: (e.final_place ?? null) as number | null, me: e.player_id === pid, host: e.player_id === t.host_player_id, bot: (e.bot_level ?? null) as BotLevelName | null })),
      matches: matches.map(m => ({ id: m.id as string, round: m.round as number, slot: m.slot as number, bestOf: m.best_of as number, status: m.status as string, gameNo: m.game_no as number, wins: m.wins as number[],
        reason: (m.result_reason ?? null) as string | null, p0: (m.n0 ?? null) as string | null, p1: (m.n1 ?? null) as string | null, winner: m.winner_player_id ? (m.winner_player_id === m.p0 ? m.n0 : m.n1) as string : null,
        winSeat: (m.winner_player_id ? (m.winner_player_id === m.p0 ? 0 : 1) : null) as 0 | 1 | null, mine: !!pid && (m.p0 === pid || m.p1 === pid),
        roomCode: m.status === 'playing' ? (m.room_code as string | null) : null })),
      mine: mine ? { status: mine.status as EntryStatus, place: (mine.final_place ?? null) as number | null } : null, myMatch };
  }

  /** Ready: re-checks the saved decks against the card limits and the player's inventory, then marks this seat ready. When both seats are ready the room is created (exactly once). */
  async ready(pkey: string, id: string): Promise<{ ok: true; started: boolean }> {
    const pid = await this.eco.resolveRequired(pkey);
    await this.tick(id);
    const cfg = await this.configOf(id);
    const e = (await this.db.query<EntryRow>(`SELECT deck, evo FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 AND status='active'`, [id, pid])).rows[0];
    if (!e) throw new AppError(409, 'คุณไม่ได้อยู่ในรอบแข่งขัน');
    await this.checked(pid, e.deck, e.evo ?? [], cfg);
    const world = await this.rooms.loadPool();
    return this.db.transaction(async (tx: Tx) => {
      const t = await this.lock(tx, id);
      if (t.status !== 'running') throw new AppError(409, 'ทัวร์นาเมนต์ไม่ได้กำลังแข่งอยู่');
      const m = (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND status='prep' AND (p0=$2 OR p1=$2) FOR UPDATE`, [id, pid])).rows[0];
      if (!m) throw new AppError(409, 'ตอนนี้ไม่มีแมตช์ที่ต้องกด Ready');
      const seat = m.p0 === pid ? 0 : 1, ready = [m.ready[0], m.ready[1]]; ready[seat] = true;
      if (ready[0] && ready[1]) return { ok: true as const, started: await this.startGame(tx, t, m, world) };
      await tx.query(`UPDATE tournament_matches SET ready=$2::boolean[] WHERE id=$1`, [m.id, `{${ready.join(',')}}`]);
      return { ok: true as const, started: false };
    });
  }

  /** The caller's latest match: stage, deadline, opponent name, and (once the room exists) the room code and the caller's own seat token. Safe to call repeatedly and after a reload. */
  async myMatch(pkey: string, id: string) {
    const pid = await this.eco.resolveRequired(pkey);
    await this.tick(id);
    const m = UUID.test(id) ? (await this.db.query<any>(`SELECT m.*, (SELECT name FROM players WHERE id = CASE WHEN m.p0=$2::uuid THEN m.p1 ELSE m.p0 END) opp,
        (SELECT tokens FROM play_rooms r WHERE r.code=m.room_code) tokens
      FROM tournament_matches m JOIN tournaments t ON t.id=m.tournament_id AND t.status<>'draft'
      WHERE m.tournament_id=$1 AND (m.p0=$2::uuid OR m.p1=$2::uuid) ORDER BY m.round DESC LIMIT 1`, [id, pid])).rows[0] : undefined;
    if (!m) throw new AppError(404, 'คุณไม่มีแมตช์ในทัวร์นาเมนต์นี้');
    const cfg = await this.configOf(id), seat = (m.p0 === pid ? 0 : 1) as 0 | 1, hasRoom = !!m.room_code && Array.isArray(m.tokens);
    return { matchId: m.id as string, round: m.round as number, bestOf: m.best_of as number, gameNo: m.game_no as number, wins: m.wins as number[], status: m.status as 'prep' | 'playing' | 'done',
      prepDeadline: m.prep_deadline ? new Date(m.prep_deadline).toISOString() : null, windowSec: (m.game_no === 1 ? cfg.prepSeconds : cfg.betweenGameSeconds) as number, opponent: (m.opp ?? null) as string | null, ready: m.ready as boolean[], youReady: !!(m.ready as boolean[])[seat], youSeat: seat,
      code: hasRoom ? (m.room_code as string) : null, token: hasRoom ? ((m.tokens as (string | null)[])[seat] ?? null) : null, seat: hasRoom ? seat : null };
  }

  /** Lazy progress (there is no cron): settles every preparation window that ended more than the server grace ago, and starts games whose seats are both ready (a zero between-game window).
   *  Both ready → starts the game; one ready → the other loses by walkover (game 1: the match; later games: that game only); neither → the player who checked in first wins. When a round's last match is decided the next round is drawn. */
  async tick(id: string): Promise<void> {
    if (!UUID.test(id)) return;
    const due = (await this.db.query<any>(`SELECT m.id FROM tournament_matches m JOIN tournaments t ON t.id=m.tournament_id AND t.status='running'
      WHERE m.tournament_id=$1 AND m.status='prep' AND ((m.ready[1] AND m.ready[2]) OR m.prep_deadline + make_interval(secs => $2) < now()) ORDER BY m.round, m.slot`, [id, GRACE_MS / 1000])).rows;
    if (!due.length) return;
    const world = await this.rooms.loadPool();
    for (const d of due) {
      try { await this.db.transaction(async (tx: Tx) => {
        const t = (await tx.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1 AND status='running' FOR UPDATE`, [id])).rows[0];
        const m = t && (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE id=$1 AND status='prep' AND ((ready[1] AND ready[2]) OR prep_deadline + make_interval(secs => $2) < now()) FOR UPDATE`, [d.id, GRACE_MS / 1000])).rows[0];
        if (!t || !m) return;   // someone else settled it first
        if (m.ready[0] && m.ready[1]) { await this.startGame(tx, t, m, world); return; }
        let winner: 0 | 1;
        if (m.ready[0] || m.ready[1]) winner = m.ready[0] ? 0 : 1;
        else {
          const ci = (await tx.query<any>(`SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND player_id IN ($2,$3) ORDER BY checked_in_at ASC NULLS LAST, (player_id=$2) DESC LIMIT 1`, [id, m.p0, m.p1])).rows[0];
          winner = ci.player_id === m.p0 ? 0 : 1;
        }
        if (m.game_no === 1) await completeMatch(tx, m.id, (winner === 0 ? m.p0 : m.p1)!, 'walkover');   // never showed up for the match
        else await applyGameResult(tx, m, winner, 'walkover', 0);                                          // missed one between-game window: loses that game only
      }); } catch (e) { if (!(e instanceof AppError)) throw e; }   // one stuck match must never block the others or the pages that call tick
    }
  }
}
