import type { Caller } from './caller.ts';
// Online 2-player rooms. The server owns the game state (src/engine/game.ts); clients get a seat-relative, redacted view and
// send actions. Polling transport: GET room every ~1.5s. Opponent hand/deck/face-down traps are never sent.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { parseEffect, type Effect } from '../engine/effects.ts';
import { loadPlayConfig } from './play-config.ts';
import { createGame, act, ultEffect, EngineError, STATS_VERSION, type Action, type CardDef, type Game, type FusionPair, type StoryLink } from '../engine/game.ts';
import { buildDeck, buildSet, viewFor, viewSpectator, validateDeck, validateFreeCopies, validateEvoDeck, deckFromIds, EVO_RULES } from '../engine/deck-view.ts';
import { Economy, ECONOMY } from './economy.ts';
import { TIMING, TURN_RANGE, newMeta, tickRoom, needsTick, forfeit, turnLen, type RoomMeta, type NoReward } from '../engine/turn-timer.ts';
import { LIVE_CARDS, LIVE_EFFECTS } from './live-cards.ts';
import { AppError, type CardService } from './service.ts';
import { advanceBot, openBot, hasBot, botSeat, type RoomBot, BOT_SEAT, type CampaignMeta, type CampaignRoomMeta } from './campaign-bot.ts';
import { settleCampaign } from './campaign-settle.ts';
import { settleArena, type ArenaMeta } from './arena.ts';
import { DEFAULT_CONFIG } from '../engine/config.ts';
import { settleTournament } from './tournament-settle.ts';
import type { DuelDef } from '../engine/story-types.ts';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rnd = (n: number) => { const b = randomBytes(1)[0]; return b % n; };
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[rnd(CODE_CHARS.length)]).join('');
const newToken = () => randomBytes(16).toString('hex');
/** Cryptographic shuffle (audit SEC-01). The engine's own shuffle is a 32-bit seeded PRNG that a player could search through, so the server mixes the deck first: whatever the seed is, the final order stays unknown. */
const shuffled = <T>(a: T[]): T[] => { const d = [...a]; for (let i = d.length - 1; i > 0; i--) { const j = randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; };
export const ROOM = { spectatorMax: 10, nameMax: 24, lobbyPresenceMs: 30_000, listWaitMs: 10 * 60_000, waitingPerClient: 5, waitingPerPeer: 60 } as const;

export { buildDeck, buildSet, viewFor };

type Tx = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };
/** The rules of a player-made room: the easy arena game or the full war game (owner 2026-12-29). A room without a mode is a war room. */
export type RoomMode = 'arena' | 'war';
/** One checked arena seat (Arena.seat): the 39 cards and the partner. */
export interface ArenaSeat { pid: string; ids: string[]; partner: string }
interface SeatDeck { m: string[] | null; e: string[] | null }
const asSeatDeck = (x: any): SeatDeck => (Array.isArray(x) ? { m: x, e: null } : x && typeof x === 'object' ? { m: x.m ?? null, e: x.e ?? null } : { m: null, e: null });

export const REMATCH_MS = 60_000;
export const EMOTES = ['gg', 'nice', 'wow', 'oops', 'think', 'hurry'];

export class Rooms {
  private eco: Economy;
  constructor(private svc: CardService) { this.eco = new Economy(svc); }
  private get db() { return this.svc.db; }

  /** Story links as engine rows. Row = one directional side (the card's chain gets the modifiers while the partner chain is on its field). Falls back to the single stat/amount columns if migration 028 is not applied yet. */
  private async loadStory(): Promise<StoryLink[]> {
    const q = async (cols: string) => (await this.db.query<any>(`SELECT a.key a, b.key b, l.name, l.stat, l.amount${cols} FROM card_story_links l JOIN cards c ON c.id=l.card_id JOIN evolution_chains a ON a.id=c.chain_id JOIN evolution_chains b ON b.id=l.partner_chain_id`)).rows;
    let rows: any[];
    try { rows = await q(', l.modifiers'); } catch (e: any) { if (e?.code !== '42703') throw e; rows = await q(''); }
    const out: StoryLink[] = [];
    for (const r of rows) {
      const mods = (Array.isArray(r.modifiers) && r.modifiers.length ? r.modifiers : r.stat && Number.isInteger(r.amount) ? [{ stat: r.stat, amount: r.amount }] : [])
        .filter((m: any) => ['hp', 'atk', 'def'].includes(m?.stat) && Number.isInteger(m?.amount) && m.amount !== 0);
      if (mods.length) out.push({ a: r.a, b: r.b, name: r.name, mods });
    }
    return out;
  }
  async loadPool() {
    const rows = (await this.db.query<any>(`SELECT c.character_id id, c.name, c.card_type type, c.level, ch.key chain, ch.name chain_name, c.hp, c.atk, c.def, el.key element, c.support
      FROM ${LIVE_CARDS} c LEFT JOIN evolution_chains ch ON ch.id=c.chain_id LEFT JOIN taxonomy_values el ON el.id=c.element_id`)).rows;
    const fxRows = (await this.db.query<any>(`SELECT c.character_id id, e.trigger, e.target_text, e.action_text, e.condition_text, e.cost_text, e.duration, e.use_limit, e.description
      FROM ${LIVE_EFFECTS} e JOIN cards c ON c.id=e.card_id ORDER BY c.character_id, e.sort_order`)).rows;
    const fx = new Map<string, Effect[]>();
    for (const r of fxRows) { const e = parseEffect(r); if (e) fx.set(r.id, [...(fx.get(r.id) ?? []), e]); }   // only abilities the engine understands exactly
    const pool: CardDef[] = rows.map(r => ({ id: r.id, name: r.name, type: r.type, level: r.level ?? null, chain: r.chain ?? null, chainName: r.chain_name ?? null, hp: r.hp ?? null, atk: r.atk ?? null, def: r.def ?? 0, element: r.element ?? null, effects: fx.get(r.id), ...(r.support ? { support: typeof r.support === 'string' ? JSON.parse(r.support) : r.support } : {}) }));
    const fp = (await this.db.query<any>(`SELECT a.key a, b.key b, f.hp_bonus hp, f.atk_bonus atk, f.def_bonus def FROM card_fusion_partners f
      JOIN cards c ON c.id=f.card_id JOIN evolution_chains a ON a.id=c.chain_id JOIN evolution_chains b ON b.id=f.partner_chain_id`)).rows;
    return { pool, pairs: fp as FusionPair[], story: await this.loadStory() };
  }

  /** Checks the chosen decks (main: 40 ids, evo: <=15 owned forms). null = let the server pick. Returns the profile id (null = guest). */
  private async checkDecks(deck: unknown, evo: unknown, key: string | undefined, pool: CardDef[]): Promise<{ pid: string | null; d: SeatDeck }> {
    const pid = await this.eco.resolve(key); await this.eco.needWar(pid);
    return this.checkDecksFor(pid, deck, evo, pool);
  }
  async checkDecksFor(pid: string | null, deck: unknown, evo: unknown, pool: CardDef[], scripted = false): Promise<{ pid: string | null; d: SeatDeck }> {
    const byId = new Map(pool.map(c => [c.id, c]));
    let m: string[] | null = null, e: string[] | null = null;
    if (deck !== undefined && deck !== null) { const err = validateDeck(deck, byId); if (err) throw new AppError(400, err); m = deck as string[];
      const fe = scripted ? null : validateFreeCopies(m, byId, pid ? await this.eco.inventory(pid) : null, pid ? await this.eco.freeBase(pid) : true); if (fe) throw new AppError(400, fe);
      const sig = m.filter(id => byId.get(id)?.support);                       // Signature Spell/Trap cards must be bought first (shop)
      if (sig.length) {
        if (!pid) throw new AppError(401, 'การ์ด Signature ต้องมีโปรไฟล์ผู้เล่นและซื้อจากร้านค้าก่อน');
        const inv = await this.eco.inventory(pid), need = new Map<string, number>(); for (const id of sig) need.set(id, (need.get(id) ?? 0) + 1);
        for (const [id, n] of need) if (!scripted && (inv.get(id) ?? 0) < n) throw new AppError(400, `ยังมี ${byId.get(id)!.name} ไม่ครบ ${n} ใบ (ซื้อได้ที่ร้านค้า)`);
      } }
    if (evo !== undefined && evo !== null) {
      if (!pid) throw new AppError(401, 'ต้องมีโปรไฟล์ผู้เล่นถึงจะใช้เด็คอีโวได้');
      const err = validateEvoDeck(evo, byId, await this.eco.inventory(pid)); if (err) throw new AppError(400, err); e = evo as string[];
    }
    return { pid, d: { m, e } };
  }

  private roomName(name: unknown) { return String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, ROOM.nameMax) || null; }
  private turnMsOf(sec: unknown): number | null {
    if (sec === undefined || sec === null || sec === '') return null;
    const ms = Math.round(Number(sec) * 1000);
    if (!Number.isFinite(ms) || ms < TURN_RANGE.minMs || ms > TURN_RANGE.maxMs) throw new AppError(400, `เวลาต่อเทิร์นต้องอยู่ระหว่าง ${TURN_RANGE.minMs / 1000}–${TURN_RANGE.maxMs / 1000} วินาที`);
    return ms === TIMING.turnMs ? null : ms;
  }

  async create(deck?: unknown, evo?: unknown, key?: string, opts: { name?: unknown; public?: unknown; turnSec?: unknown; caller?: Caller; arena?: ArenaSeat } = {}) {
    await this.floodGuard(opts.caller);
    await this.db.query(`DELETE FROM play_rooms WHERE updated_at < now() - interval '1 day'`);
    const turnMs = this.turnMsOf(opts.turnSec), name = this.roomName(opts.name), isPublic = opts.public === true;
    const ar = opts.arena, { pid, d } = ar ? { pid: ar.pid as string | null, d: { m: ar.ids, e: null } as SeatDeck } : await this.checkDecks(deck, evo, key, (await this.loadPool()).pool);
    const tok = newToken(), now = Date.now();
    for (let i = 0; i < 8; i++) {
      const code = newCode();
      const r = await this.db.query(`INSERT INTO play_rooms(code,tokens,decks,profiles,name,is_public,turn_ms,meta) VALUES ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6,$7,$8::jsonb) ON CONFLICT DO NOTHING RETURNING code`,
        [code, JSON.stringify([tok, null]), JSON.stringify([d, null]), JSON.stringify([pid, null]), name, isPublic, turnMs, JSON.stringify({ seen: [now, null], kicked: [], ...(ar ? { mode: 'arena', partners: [ar.partner, null] } : {}), ...(opts.caller?.client ? { src: opts.caller.client, peer: opts.caller.peer } : {}) })]);
      if (r.rows.length) return { code, token: tok, seat: 0 };
    }
    throw new AppError(500, 'สร้างห้องไม่สำเร็จ ลองใหม่');
  }

  /** Story Mode duel: a room that starts in `playing` with the human in seat 0 and a server-driven bot in seat 1 (no token, never joinable). Any other running
   *  campaign room of this player is ended as a loss first (one duel at a time). The bot may move first; its moves are played before this returns. */
  async createCampaign(o: { pid: string; deck: unknown; evo: unknown; duel: DuelDef; storyId: string; tier?: 'easy' | 'normal' | 'hard' }): Promise<{ code: string; token: string; seat: 0 }> {
    const { pool, pairs, story } = await this.loadPool(), byId = new Map(pool.map(c => [c.id, c]));
    const mine = await this.checkDecksFor(o.pid, o.duel.playerDeck ?? o.deck, o.duel.playerDeck ? null : o.evo, pool, !!o.duel.playerDeck);   // a scripted story deck is the author's, not the player's: the free-copy rule does not apply
    const tok = newToken(), now = Date.now();
    return this.db.transaction(async (tx: Tx) => {
      await this.abandonCampaign(tx, o.pid);
      const row = { profiles: [o.pid, null], decks: [mine.d, { m: o.duel.deck, e: o.duel.evo ?? null }], scripted: !!o.duel.playerDeck };   // the author's fixed deck is dealt as written, even with copies the player does not own (else a random deck replaced it)
      let g = await this.buildGame(tx, row, pool, pairs, story, byId);
      await this.givePartners(tx, g, row.profiles, byId, [null, o.duel.enemyCard]);   // the boss is its own partner
      if (o.duel.level === 'hard') { const bp = g.players[BOT_SEAT]; const c = bp.deck.shift(); if (c) bp.hand.push(c); }   // same extra opening card the client gives a hard bot
      for (let k = 0; k < (o.duel.bonusDraw ?? 0); k++) { const bp = g.players[BOT_SEAT]; const c = bp.deck.shift(); if (c) bp.hand.push(c); }   // very hard duels: extra opening cards
      if (o.duel.bonusLp) g.players[BOT_SEAT].lp += o.duel.bonusLp;   // very hard duels: the bot starts with extra LP
      const campaign: CampaignMeta = { story: o.storyId, duel: o.duel.id, pays: o.duel.pays, item: o.duel.item ?? null, ...(o.duel.rewardCard ? { rewardCard: o.duel.rewardCard } : {}), level: o.duel.level, ...(o.tier ? { tier: o.tier } : {}), ...(o.duel.playerDeck ? { scripted: true } : {}) };
      const meta = { ...newMeta(now), matchId: randomUUID(), startedAt: now, kicked: [], campaign } as CampaignRoomMeta;
      g = advanceBot(g, meta, now);
      for (let i = 0; i < 8; i++) {
        const code = newCode();
        const r = await tx.query(`INSERT INTO play_rooms(code,status,tokens,decks,profiles,is_public,meta,state,version) VALUES ($1,'playing',$2::jsonb,$3::jsonb,$4::jsonb,false,$5::jsonb,$6::jsonb,1) ON CONFLICT DO NOTHING RETURNING code`,
          [code, JSON.stringify([tok, null]), JSON.stringify(row.decks), JSON.stringify(row.profiles), JSON.stringify(meta), JSON.stringify(g)]);
        if (r.rows.length) return { code, token: tok, seat: 0 as const };
      }
      throw new AppError(500, 'สร้างห้องไม่สำเร็จ ลองใหม่');
    });
  }

  /** Tournament game: a public room that starts straight in `playing` with both seats filled from the saved tournament decks (nothing is auto-filled; an empty Evolution deck stays empty).
   *  Runs inside the caller's transaction, so the card pool (`world`) must be loaded by the caller beforehand. `first` fixes who moves first (default random). Returns the room code. */
  async createTournamentRoom(tx: Tx, o: { tid: string; matchId: string; players: [string, string]; decks: [SeatDeck, SeatDeck]; turnMs: number | null; gameNo: number; name?: string; first?: 0 | 1;
    world: { pool: CardDef[]; pairs: FusionPair[]; story: StoryLink[] }; bot?: RoomBot }): Promise<string> {
    const { pool, pairs, story } = o.world, byId = new Map(pool.map(c => [c.id, c])), now = Date.now();
    const row = { profiles: o.players, decks: o.decks, tournament: true };
    let g = await this.buildGame(tx, row, pool, pairs, story, byId, o.first);
    const partners = await this.givePartners(tx, g, o.players, byId);
    const meta = { ...newMeta(now, o.turnMs ?? undefined), matchId: randomUUID(), startedAt: now, kicked: [], tournament: { tid: o.tid, matchId: o.matchId, gameNo: o.gameNo, partners }, ...(o.bot ? { bot: o.bot } : {}) } as any;
    if (o.bot) g = openBot(g, meta, now);
    const tokens = [newToken(), newToken()];
    for (let i = 0; i < 8; i++) {
      const code = newCode();
      const r = await tx.query(`INSERT INTO play_rooms(code,status,tokens,decks,profiles,name,is_public,turn_ms,meta,state,version) VALUES ($1,'playing',$2::jsonb,$3::jsonb,$4::jsonb,$5,true,$6,$7::jsonb,$8::jsonb,1) ON CONFLICT DO NOTHING RETURNING code`,
        [code, JSON.stringify(tokens), JSON.stringify(o.decks), JSON.stringify(o.players), (o.name ?? 'Tournament').slice(0, ROOM.nameMax), o.turnMs, JSON.stringify(meta), JSON.stringify(g)]);
      if (r.rows.length) return code;
    }
    throw new AppError(500, 'สร้างห้องไม่สำเร็จ ลองใหม่');
  }

  /** Next game of a tournament Bo3, in the same (finished) room: new game from the match's saved decks, same tokens and profiles, `first` moves first.
   *  Runs inside the caller's transaction; the card pool (`world`) was loaded by the caller. Only a finished room can be restarted, so no game of it can be settling at the same time. */
  async startTournamentGame(tx: Tx, code: string, o: { first: 0 | 1; gameNo: number; decks: [SeatDeck, SeatDeck]; world: { pool: CardDef[]; pairs: FusionPair[]; story: StoryLink[] }; bot?: RoomBot }): Promise<void> {
    const row = (await tx.query<any>(`SELECT status, profiles, meta, turn_ms, version FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
    if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
    const old = (row.meta ?? {}) as any;
    if (row.status !== 'finished' || !old.tournament) throw new AppError(409, 'เริ่มเกมถัดไปไม่ได้ เกมก่อนหน้ายังไม่จบ');
    const { pool, pairs, story } = o.world, byId = new Map(pool.map(c => [c.id, c])), now = Date.now();
    let g = await this.buildGame(tx, { profiles: row.profiles, decks: o.decks, tournament: true }, pool, pairs, story, byId, o.first);
    const partners = await this.givePartners(tx, g, row.profiles, byId, old.tournament.partners);   // no change of partner during a match (owner 2026-12-30)
    const meta = { ...newMeta(now, row.turn_ms ?? undefined), matchId: randomUUID(), startedAt: now, kicked: old.kicked ?? [], tournament: { ...old.tournament, gameNo: o.gameNo, partners }, ...(o.bot ? { bot: o.bot } : {}) } as any;
    if (o.bot) g = openBot(g, meta, now);
    await tx.query(`UPDATE play_rooms SET status='playing', state=$2::jsonb, meta=$3::jsonb, decks=$4::jsonb, version=$5, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(meta), JSON.stringify(o.decks), row.version + 1]);
  }

  /** Admin override: closes a tournament room that is still playing. `loserSeat` forfeits (the other seat is shown as the winner). The room is marked as rewarded first so the normal
   *  settle path can never count this game; the caller decides the match result. A room that is not playing is left alone. Runs inside the caller's transaction. */
  async adminFinish(tx: Tx, code: string, loserSeat: 0 | 1): Promise<void> {
    const row = (await tx.query<any>(`SELECT status, state, meta, version FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
    if (!row || row.status !== 'playing') return;
    const g = row.state as Game, meta = row.meta as RoomMeta;
    forfeit(g, loserSeat, 'left', meta); meta.rewarded = true;
    await tx.query(`UPDATE play_rooms SET state=$2::jsonb, meta=$3::jsonb, status='finished', version=$4, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(meta), row.version + 1]);
  }

  /** Ends every running story duel of this player as a loss (they started another one, so the old one can never be finished). */
  private async abandonCampaign(tx: Tx, pid: string) {
    const rows = (await tx.query<any>(`SELECT code, state, meta, profiles, version FROM play_rooms WHERE status='playing' AND (meta->'campaign' IS NOT NULL OR meta->'arena' IS NOT NULL) AND profiles->>0 = $1 FOR UPDATE`, [pid])).rows;
    for (const r of rows) {
      const g = r.state as Game, meta = r.meta as RoomMeta; forfeit(g, 0, 'left', meta); await this.settle(tx, r.code, r.profiles, g, meta);
      await tx.query(`UPDATE play_rooms SET state=$2::jsonb, meta=$3::jsonb, status='finished', version=$4, updated_at=now() WHERE code=$1`, [r.code, JSON.stringify(g), JSON.stringify(meta), r.version + 1]);
    }
  }

  /** Quick Match: join the oldest public waiting room (not our own), otherwise open one and wait. Same lobby/ready/start flow as a normal room. */
  /** Audit SEC-04: rooms still waiting for an opponent are limited per player address and per network address. */
  private async floodGuard(c?: Caller) {
    if (!c?.client) return;
    const r = (await this.db.query<any>(`SELECT count(*) FILTER (WHERE meta->>'src'=$1)::int mine, count(*) FILTER (WHERE meta->>'peer'=$2)::int peer
      FROM play_rooms WHERE status='waiting' AND updated_at > now() - interval '10 minutes'`, [c.client, c.peer])).rows[0];
    if (r.mine >= ROOM.waitingPerClient || r.peer >= ROOM.waitingPerPeer) throw new AppError(429, 'สร้างห้องถี่เกินไป รอสักครู่แล้วลองใหม่');
  }

  async quick(deck?: unknown, evo?: unknown, key?: string, caller?: Caller) {
    const cands = (await this.db.query<any>(`SELECT code FROM play_rooms WHERE is_public AND status='waiting' AND meta->>'mode' IS DISTINCT FROM 'arena' AND updated_at > now() - interval '10 minutes' ORDER BY updated_at ASC LIMIT 10`)).rows;
    for (const c of cands) {
      try { return { ...(await this.join(c.code, deck, evo, key)), matched: true }; }
      catch (e: any) { if (!(e instanceof AppError) || ![404, 409].includes(e.status)) throw e; }
    }
    return { ...(await this.create(deck, evo, key, { name: 'Quick Match', public: true })), matched: false };
  }

  /** Which rules a room uses, so the caller knows which deck to bring. */
  async modeOf(code: string): Promise<RoomMode> {
    const r = (await this.db.query<any>(`SELECT meta->>'mode' m FROM play_rooms WHERE code=$1`, [code.toUpperCase()])).rows[0];
    return r?.m === 'arena' ? 'arena' : 'war';
  }

  /** The guest takes seat 1 and the room enters the lobby. The game does NOT start: the host starts it (start()). */
  async join(code: string, deck?: unknown, evo?: unknown, key?: string, ar?: ArenaSeat) {
    code = code.toUpperCase();
    const { pool } = await this.loadPool();
    if (pool.filter(c => c.type === 'character' && c.level === 15).length < 3) throw new AppError(409, 'ยังมีการ์ดไม่พอสำหรับเล่น');
    const mine = ar ? { pid: ar.pid as string | null, d: { m: ar.ids, e: null } as SeatDeck } : await this.checkDecks(deck, evo, key, pool), tok = newToken();
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, meta FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      if (row.status === 'lobby') throw new AppError(409, 'ห้องนี้มีผู้เล่นครบแล้ว');
      if (row.status !== 'waiting') throw new AppError(409, 'ห้องนี้เริ่มเล่นแล้ว');
      if (mine.pid && mine.pid === row.profiles?.[0]) throw new AppError(409, 'เข้าห้องของตัวเองไม่ได้');
      const meta = (row.meta ?? {}) as any; meta.seen = [meta.seen?.[0] ?? null, Date.now()];
      if ((meta.mode === 'arena') !== !!ar) throw new AppError(409, 'กติกาของห้องนี้ไม่ตรงกับเด็คที่ส่งมา ลองเข้าห้องใหม่');
      if (ar) meta.partners = [meta.partners?.[0] ?? null, ar.partner];
      await tx.query(`UPDATE play_rooms SET status='lobby', tokens=$2::jsonb, decks=$3::jsonb, profiles=$4::jsonb, ready='[false,false]'::jsonb, meta=$5::jsonb, version=version+1, updated_at=now() WHERE code=$1`,
        [code, JSON.stringify([row.tokens[0], tok]), JSON.stringify([asSeatDeck(row.decks?.[0]), mine.d]), JSON.stringify([row.profiles?.[0] ?? null, mine.pid]), JSON.stringify(meta)]);
      return { code, token: tok, seat: 1 };
    });
  }

  /** Guest (seat 1) marks themself ready / not ready. */
  async ready(code: string, token: string, ready: unknown) {
    code = code.toUpperCase();
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      const seat = this.seatOf(row.tokens, token);
      if (seat !== 1) throw new AppError(409, 'เจ้าของห้องไม่ต้องกด Ready — กดเริ่มเกมได้เมื่อผู้เล่นอีกคนพร้อม');
      if (row.status !== 'lobby') throw new AppError(409, 'ห้องนี้ไม่อยู่ในช่วงรอเริ่มเกม');
      await tx.query(`UPDATE play_rooms SET ready=$2::jsonb, version=version+1, updated_at=now() WHERE code=$1`, [code, JSON.stringify([false, ready === true])]);
      return { ok: true, ready: ready === true };
    });
  }

  /** Builds a fresh game for the two seats of a room row (decks/profiles as stored). Used by Start and Rematch. */
  /** Arena battle (ลานประลอง): no elements, Synergy, Story links, Evolution or Fusion; the player's partner stands beside the field. Decks are dealt by arena.ts. */
  async createArena(o: { pid: string; mine: string[]; bot: string[]; meta: ArenaMeta }): Promise<{ code: string; token: string; seat: 0 }> {
    const { pool } = await this.loadPool(), byId = new Map(pool.map(c => [c.id, c])), tok = newToken(), now = Date.now();
    return this.db.transaction(async (tx: Tx) => {
      await this.abandonCampaign(tx, o.pid);
      const cfg = await loadPlayConfig(tx);
      Object.assign(cfg, { elements: {}, synergy: { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} }, fusionAny: null });
      let g = createGame([shuffled(deckFromIds(o.mine, byId)), shuffled(deckFromIds(o.bot, byId))], randomInt(2 ** 31), rnd(2) as 0 | 1, { interactive: true, manualSkill: true, cfg });
      const pc = byId.get(o.meta.partner)!;
      g.players[0].partner = { id: o.meta.partner, name: pc.chainName ?? pc.name, effect: ultEffect(pc), points: 0 };
      const meta = { ...newMeta(now), matchId: randomUUID(), startedAt: now, kicked: [], arena: o.meta } as CampaignRoomMeta;
      g = advanceBot(g, meta, now);
      for (let i = 0; i < 8; i++) {
        const code = newCode();
        const r = await tx.query(`INSERT INTO play_rooms(code,status,tokens,decks,profiles,is_public,meta,state,version) VALUES ($1,'playing',$2::jsonb,$3::jsonb,$4::jsonb,false,$5::jsonb,$6::jsonb,1) ON CONFLICT DO NOTHING RETURNING code`,
          [code, JSON.stringify([tok, null]), JSON.stringify([null, null]), JSON.stringify([o.pid, null]), JSON.stringify(meta), JSON.stringify(g)]);
        if (r.rows.length) return { code, token: tok, seat: 0 as const };
      }
      throw new AppError(500, 'สร้างห้องไม่สำเร็จ ลองใหม่');
    });
  }

  /** Arena PvP: same easy rules as the bot battle, two partners. A private room the main lobby list and quick match never show. */
  async matchArena(o: { pid: string; deck: string[]; partner: string }): Promise<{ code: string; token: string; seat: 0 | 1; matched: boolean }> {
    const { pool } = await this.loadPool(), byId = new Map(pool.map(c => [c.id, c])), tok = newToken(), now = Date.now();
    return this.db.transaction(async (tx: Tx) => {
      await this.abandonCampaign(tx, o.pid);
      await tx.query(`DELETE FROM play_rooms WHERE status='waiting' AND meta->'arena' IS NOT NULL AND profiles->>0=$1`, [o.pid]);   // my own earlier wait
      const wait = (await tx.query(`SELECT code, tokens, decks, profiles, meta FROM play_rooms WHERE status='waiting' AND meta->'arena'->>'pvp'='true' AND (meta->'seen'->>0)::bigint > $1 AND profiles->>0<>$2 ORDER BY updated_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED`, [now - 20_000, o.pid])).rows[0];
      if (!wait) {
        const meta = { ...newMeta(now), kicked: [], arena: { partner: o.partner, pvp: true } } as CampaignRoomMeta;
        for (let i = 0; i < 8; i++) {
          const code = newCode();
          const r = await tx.query(`INSERT INTO play_rooms(code,status,tokens,decks,profiles,is_public,meta) VALUES ($1,'waiting',$2::jsonb,$3::jsonb,$4::jsonb,false,$5::jsonb) ON CONFLICT DO NOTHING RETURNING code`,
            [code, JSON.stringify([tok, null]), JSON.stringify([{ m: o.deck, e: null }, null]), JSON.stringify([o.pid, null]), JSON.stringify(meta)]);
          if (r.rows.length) return { code, token: tok, seat: 0 as const, matched: false };
        }
        throw new AppError(500, 'สร้างห้องไม่สำเร็จ ลองใหม่');
      }
      const partners = [wait.meta.arena.partner as string, o.partner], g = await this.arenaGame(tx, [wait.decks[0], { m: o.deck, e: null }], partners, byId);
      const meta = { ...newMeta(now), matchId: randomUUID(), startedAt: now, kicked: [], arena: { partner: partners[0], pvp: true, partners } } as CampaignRoomMeta;
      await tx.query(`UPDATE play_rooms SET status='playing', tokens=$2::jsonb, decks=$3::jsonb, profiles=$4::jsonb, meta=$5::jsonb, state=$6::jsonb, version=version+1, updated_at=now() WHERE code=$1`,
        [wait.code, JSON.stringify([wait.tokens[0], tok]), JSON.stringify([wait.decks[0], { m: o.deck, e: null }]), JSON.stringify([wait.profiles[0], o.pid]), JSON.stringify(meta), JSON.stringify(g)]);
      return { code: wait.code as string, token: tok, seat: 1 as const, matched: true };
    });
  }

  /** A two-player arena game (queue, room or rematch): easy rules, both partners beside the field. */
  private async arenaGame(tx: Tx, decks: unknown[], partners: string[], byId: Map<string, CardDef>): Promise<Game> {
    const cfg = await loadPlayConfig(tx), seat = [0, 1].map(s => asSeatDeck(decks?.[s]).m ?? []);
    if ([...seat.flat(), ...partners].some(id => !byId.has(id))) throw new AppError(409, 'มีการ์ดในเด็คที่ถูกถอดออกจากเกมแล้ว ตั้งห้องใหม่อีกครั้ง');
    Object.assign(cfg, { elements: {}, synergy: { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} }, fusionAny: null });
    const g = createGame([shuffled(deckFromIds(seat[0], byId)), shuffled(deckFromIds(seat[1], byId))], randomInt(2 ** 31), rnd(2) as 0 | 1, { interactive: true, manualSkill: true, cfg });
    partners.forEach((id, s) => { const c = byId.get(id)!; g.players[s].partner = { id, name: c.chainName ?? c.name, effect: ultEffect(c), points: 0 }; });
    return g;
  }
  private arenaMeta(partners: string[]) { return { mode: 'arena' as const, partners, arena: { partner: partners[0], pvp: true, partners } as ArenaMeta }; }

  private async buildGame(tx: Tx, row: any, pool: CardDef[], pairs: FusionPair[], story: StoryLink[], byId: Map<string, CardDef>, firstSeat?: 0 | 1) {
      const first = firstSeat ?? (rnd(2) as 0 | 1), pids = [row.profiles?.[0] ?? null, row.profiles?.[1] ?? null], seatDecks = [asSeatDeck(row.decks?.[0]), asSeatDeck(row.decks?.[1])];
      // Build each seat: chosen main deck (else random), chosen evo deck (else every owned form that fits the main deck's chains, max 15)
      const sets: { main: CardDef[]; extra: CardDef[] }[] = [];
      for (let s = 0; s < 2; s++) {
        const inv = pids[s] ? await this.eco.inventory(pids[s], tx) : new Map<string, number>(), sd = seatDecks[s];
        const auto = (chains: string[]) => pool.filter(c => c.type === 'character' && (c.level ?? 0) > 15 && c.chain && chains.includes(c.chain) && inv.has(c.id)).sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
          .flatMap(c => Array.from({ length: Math.min(inv.get(c.id)!, ECONOMY.maxCopies) }, () => c)).slice(0, EVO_RULES.max);
        const mainOk = sd.m && !validateDeck(sd.m, byId) && (!pids[s] || (row.scripted && s === 0) || !validateFreeCopies(sd.m, byId, inv, pids[s] ? await this.eco.freeBase(pids[s]!, tx) : true)), evoOk = sd.e && !validateEvoDeck(sd.e, byId, inv);
        if (row.tournament) {   // tournament seats are played exactly as saved: no random main deck, no auto-filled Evolution deck
          if (!mainOk) throw new AppError(409, 'เด็คของผู้เล่นใช้ไม่ได้แล้ว');
          if (sd.e && sd.e.length && !evoOk) throw new AppError(409, 'เด็คอีโวลูชันของผู้เล่นใช้ไม่ได้แล้ว');
          sets.push({ main: deckFromIds(sd.m!, byId), extra: sd.e && sd.e.length ? deckFromIds(sd.e, byId) : [] });
          continue;
        }
        if (mainOk) {
          const main = deckFromIds(sd.m!, byId), chains = [...new Set(main.filter(c => c.type === 'character' && c.chain).map(c => c.chain!))];
          sets.push({ main, extra: evoOk ? deckFromIds(sd.e!, byId) : auto(chains).map(c => ({ ...c })) });
        } else { const b = buildSet(pool, pairs, Math.random, auto); sets.push({ main: b.main, extra: evoOk ? deckFromIds(sd.e!, byId) : b.extra }); }
      }
      return createGame([shuffled(sets[0].main), shuffled(sets[1].main)], randomInt(2 ** 31), first, { storyLinks: story, fusionPairs: pairs, interactive: true, manualSkill: true, extras: [sets[0].extra, sets[1].extra], cfg: await loadPlayConfig(tx) });
  }

  /** Partner and ultimate in every mode (owner 2026-12-30), while the arena is on: each seat gets the partner the player chose (if they may still use it),
   *  else a Lv.15 character of its own deck, so both sides always have one. `fixed` names a seat's partner: the boss of a story duel, or the partners of a
   *  tournament match that is already running. Returns the two partner ids. */
  private async givePartners(tx: Tx, g: Game, profiles: (string | null)[] | null, byId: Map<string, CardDef>, fixed: (string | null | undefined)[] = []): Promise<(string | null)[]> {
    if (!(await tx.query(`SELECT 1 FROM feature_flags WHERE key='arena' AND enabled`)).rows.length) return [null, null];
    for (const s of [0, 1] as const) {
      const pid = profiles?.[s] ?? null, p = g.players[s];
      const row = pid ? (await tx.query(`SELECT p.free_base, a.partner FROM players p JOIN arena_players a ON a.player_id=p.id WHERE p.id=$1`, [pid])).rows[0] : undefined;
      const set = fixed[s] ? byId.get(fixed[s]!) : undefined, own15 = set && set.level !== 15 ? [...byId.values()].find(c => c.type === 'character' && c.level === 15 && !!c.chain && c.chain === set.chain) : set;
      let card = own15?.type === 'character' ? own15 : row?.partner && (row.free_base || (await this.eco.inventory(pid!, tx)).has(row.partner)) ? byId.get(row.partner) : undefined;
      if (!card) { const own = [...p.hand, ...p.deck].filter(c => c.type === 'character' && c.level === 15); card = own[rnd(own.length)]; }
      if (card) p.partner = { id: card.id, name: card.chainName ?? card.name, effect: ultEffect(card), points: 0 };
    }
    return [g.players[0].partner?.id ?? null, g.players[1].partner?.id ?? null];
  }

  /** Host starts the game. Checked on the server: both seats taken, guest ready, both still connected, both decks still valid. */
  async start(code: string, token: string) {
    code = code.toUpperCase();
    const { pool, pairs, story } = await this.loadPool(), byId = new Map(pool.map(c => [c.id, c]));
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, ready, meta, turn_ms FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      if (this.seatOf(row.tokens, token) !== 0) throw new AppError(403, 'เฉพาะเจ้าของห้องที่เริ่มเกมได้');
      if (row.status === 'playing' || row.status === 'finished') throw new AppError(409, 'ห้องนี้เริ่มเล่นไปแล้ว');
      if (row.status !== 'lobby' || !row.tokens[1]) throw new AppError(409, 'ยังรอผู้เล่นอีกคนเข้าห้อง');
      if (!row.ready?.[1]) throw new AppError(409, 'ผู้เล่นอีกคนยังไม่กด Ready');
      const now = Date.now(), meta0 = (row.meta ?? {}) as any, seen1 = meta0.seen?.[1];
      if (!seen1 || now - seen1 > ROOM.lobbyPresenceMs) throw new AppError(409, 'ผู้เล่นอีกคนหลุดการเชื่อมต่อ รอให้กลับมาก่อน');
      const arena = meta0.mode === 'arena', g = arena ? await this.arenaGame(tx, row.decks, meta0.partners, byId) : await this.buildGame(tx, row, pool, pairs, story, byId);
      if (!arena) await this.givePartners(tx, g, row.profiles, byId);   // arena games bring their own partners
      const meta = { ...newMeta(now, row.turn_ms ?? undefined), matchId: randomUUID(), startedAt: now, kicked: meta0.kicked ?? [], ...(arena ? this.arenaMeta(meta0.partners) : {}) };
      // the version must go on counting: a guest who still holds an old number would be told "unchanged" and stay in the lobby (QA NT-06)
      await tx.query(`UPDATE play_rooms SET status='playing', state=$2::jsonb, meta=$3::jsonb, version=version+1, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(meta)]);
      return { ok: true };
    });
  }

  /** Host removes the guest (lobby only) or a spectator (any time). target: 'guest' | { spectator: index } */
  async kick(code: string, token: string, target: unknown) {
    code = code.toUpperCase();
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, meta, spectators FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      if (this.seatOf(row.tokens, token) !== 0) throw new AppError(403, 'เฉพาะเจ้าของห้องที่เชิญออกได้');
      const meta = (row.meta ?? {}) as any; meta.kicked = [...(meta.kicked ?? [])].slice(-50);
      if (target === 'guest') {
        if (row.status !== 'lobby') throw new AppError(409, row.status === 'waiting' ? 'ยังไม่มีผู้เล่นอีกคนในห้อง' : 'เชิญผู้เล่นออกกลางเกมไม่ได้ (ใช้ยอมแพ้แทน)');
        meta.kicked.push(row.tokens[1]); meta.seen = [meta.seen?.[0] ?? null, null];
        await tx.query(`UPDATE play_rooms SET status='waiting', tokens=$2::jsonb, decks=$3::jsonb, profiles=$4::jsonb, ready='[false,false]'::jsonb, meta=$5::jsonb, version=version+1, updated_at=now() WHERE code=$1`,
          [code, JSON.stringify([row.tokens[0], null]), JSON.stringify([row.decks?.[0] ?? null, null]), JSON.stringify([row.profiles?.[0] ?? null, null]), JSON.stringify(meta)]);
        return { ok: true };
      }
      const i = target && typeof target === 'object' ? Number((target as any).spectator) : NaN, sp = [...(row.spectators ?? [])] as string[];
      if (!Number.isInteger(i) || i < 0 || i >= sp.length) throw new AppError(404, 'ไม่พบผู้ชมคนนี้');
      meta.kicked.push(sp[i]); sp.splice(i, 1);
      await tx.query(`UPDATE play_rooms SET spectators=$2::jsonb, meta=$3::jsonb, version=version+1 WHERE code=$1`, [code, JSON.stringify(sp), JSON.stringify(meta)]);
      return { ok: true };
    });
  }

  /** Join as a read-only spectator. Public rooms only; at most ROOM.spectatorMax per room. */
  async spectate(code: string) {
    code = code.toUpperCase(); const tok = newToken();
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, is_public, spectators FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      if (!row.is_public) throw new AppError(403, 'ห้องส่วนตัวไม่รับผู้ชม');
      if (row.status === 'finished') throw new AppError(409, 'เกมในห้องนี้จบแล้ว');
      const sp = [...(row.spectators ?? [])] as string[];
      if (sp.length >= ROOM.spectatorMax) throw new AppError(409, `ห้องนี้มีผู้ชมครบ ${ROOM.spectatorMax} คนแล้ว`);
      sp.push(tok);
      await tx.query(`UPDATE play_rooms SET spectators=$2::jsonb, version=version+1 WHERE code=$1`, [code, JSON.stringify(sp)]);
      return { code, token: tok, seat: 'spectator' as const };
    });
  }

  /** Public rooms that can still be joined or watched (waiting rooms must have been active in the last 10 minutes). */
  async listPublic() {
    const rows = (await this.db.query<any>(`SELECT code, name, status, turn_ms, jsonb_array_length(spectators) sp, profiles, meta->>'mode' mode FROM play_rooms
      WHERE is_public AND (status='playing' AND updated_at > now() - interval '2 hours' OR status IN ('waiting','lobby') AND updated_at > now() - interval '10 minutes')
      ORDER BY (status='waiting') DESC, updated_at DESC LIMIT 30`)).rows;
    const out = [];
    for (const r of rows) { const nm = await this.names(r.profiles); out.push({ code: r.code, mode: r.mode === 'arena' ? 'arena' : 'war', name: r.name, host: nm[0], status: r.status, turnSec: Math.round((r.turn_ms ?? TIMING.turnMs) / 1000), spectators: r.sp, spectatorMax: ROOM.spectatorMax, canJoin: r.status === 'waiting', canWatch: r.sp < ROOM.spectatorMax }); }
    return { rooms: out };
  }

  private async names(profiles: (string | null)[] | null | undefined): Promise<(string | null)[]> {
    const ids = [profiles?.[0] ?? null, profiles?.[1] ?? null];
    const rows = ids.some(Boolean) ? (await this.db.query<any>(`SELECT id, name FROM players WHERE id = $1::uuid OR id = $2::uuid`, [ids[0], ids[1]])).rows : [];
    return ids.map(id => (id ? rows.find((r: any) => r.id === id)?.name ?? 'ผู้เล่น' : null));
  }

  private seatOf(tokens: (string | null)[], token: string): 0 | 1 {
    const s = tokens.findIndex(t => t && t === token); if (s < 0) throw new AppError(403, 'โทเค็นห้องไม่ถูกต้อง'); return s as 0 | 1;
  }

  /** Pays both seats (that have profiles) once, when a match ends after enough turns. Mutates meta; call inside the room transaction. */
  private async settle(tx: Tx, code: string, profiles: (string | null)[], g: Game, meta: RoomMeta) {
    if (g.winner === null || meta.rewarded) return;
    meta.rewarded = true;
    if ((meta as CampaignRoomMeta).campaign) { await settleCampaign(tx, profiles, g, meta as any); return; }   // story duels are not PvP: no pvp_matches row, no PvP reward
    if ((meta as CampaignRoomMeta).arena) { await settleArena(tx, profiles, g, meta as CampaignRoomMeta); return; }
    if ((meta as any).tournament) { await settleTournament(tx, profiles, g, meta as any); return; }   // tournament games: no pvp_matches row, no PvP reward (prizes come from the tournament)
    if (g.turn >= ECONOMY.minTurnsForReward) meta.rewards = await this.eco.award(tx, await this.eligible(tx, profiles ?? [null, null], meta), code, g.winner);
    else meta.noReward = ['short', 'short'];
    await this.record(tx, code, profiles ?? [null, null], g, meta);   // history only: never changes rewards (anti-farming phase 1)
  }

  /** F-03 anti-farming (rules approved in docs/PVP-ANTI-FARMING.md §9): returns the profile ids that may be paid for this match, null for seats that may not.
   *  Both seats need two different, existing profiles; the seat that surrendered / timed out / disconnected gets nothing; and an unordered pair earns at
   *  most ECONOMY.maxPairMatchesPerDay rewarded matches per Asia/Bangkok day (neither player is paid from the next one on). */
  private async eligible(tx: Tx, profiles: (string | null)[], meta: RoomMeta): Promise<(string | null)[]> {
    const [a, b] = [profiles[0] ?? null, profiles[1] ?? null], none: (string | null)[] = [null, null];
    const refuse = (why: NoReward) => { meta.noReward = [why, why]; return none; };
    if (!a || !b || a === b) return refuse('profile');
    const ok = (await tx.query<any>(`SELECT id FROM players WHERE id = $1::uuid OR id = $2::uuid`, [a, b])).rows.length === 2;
    if (!ok) return refuse('profile');
    const [lo, hi] = a < b ? [a, b] : [b, a];
    let used = 0;
    try {   // isolated in a savepoint: if history is unreadable (migration 014 missing) the game must still finish, so the pair limit is skipped and logged
      await tx.query(`SAVEPOINT pvp_pair`);
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, ['pvp-pair:' + lo + ':' + hi]);   // two rooms of one pair settling at once must not both pass the limit
      used = (await tx.query<any>(`SELECT count(*)::int c FROM pvp_matches WHERE rewards_paid AND LEAST(player0_id::text, player1_id::text) = $1 AND GREATEST(player0_id::text, player1_id::text) = $2
        AND (ended_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [lo, hi])).rows[0].c;
      await tx.query(`RELEASE SAVEPOINT pvp_pair`);
    } catch (e) {
      console.error('pvp pair limit not evaluated', e);
      try { await tx.query(`ROLLBACK TO SAVEPOINT pvp_pair`); await tx.query(`RELEASE SAVEPOINT pvp_pair`); } catch { /* transaction already unusable: let the caller see it */ }
    }
    if (used >= ECONOMY.maxPairMatchesPerDay) return refuse('pair');
    const out: (string | null)[] = [a, b], f = meta.endReason ? meta.forfeit : undefined;   // a normal win has no forfeit seat
    await this.capDaily(tx, out);
    meta.noReward = [out[0] ? null : 'daily', out[1] ? null : 'daily'];
    if (f === 0 || f === 1) { out[f] = null; meta.noReward[f] = 'left'; }
    return out;
  }

  /** Audit ECO-01: a player who already has ECONOMY.maxRewardedPerDay paid matches today (Asia/Bangkok) is not paid again; the opponent is unaffected.
   *  Locks are taken in id order so two settles cannot deadlock. Isolated in a savepoint like the pair limit. */
  private async capDaily(tx: Tx, seats: (string | null)[]) {
    try {
      await tx.query(`SAVEPOINT pvp_cap`);
      for (const id of (seats.filter(Boolean) as string[]).sort()) {
        await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, ['pvp-cap:' + id]);
        const n = (await tx.query<any>(`SELECT count(*)::int c FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id
          WHERE p.player_id=$1::uuid AND p.reward_points>0 AND (m.ended_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [id])).rows[0].c;
        if (n >= ECONOMY.maxRewardedPerDay) seats[seats.indexOf(id)] = null;
      }
      await tx.query(`RELEASE SAVEPOINT pvp_cap`);
    } catch (e) {
      console.error('pvp daily cap not evaluated', e);
      try { await tx.query(`ROLLBACK TO SAVEPOINT pvp_cap`); await tx.query(`RELEASE SAVEPOINT pvp_cap`); } catch { /* transaction already unusable */ }
    }
  }

  /** Writes the persistent match record (pvp_matches + pvp_match_players). Runs once per match, inside the settle transaction (guarded by meta.rewarded
   *  and by the primary key on the match id). A failure here must never block the game or the payout, so it is isolated in a savepoint. */
  private async record(tx: Tx, code: string, profiles: (string | null)[], g: Game, meta: RoomMeta) {
    const id = (meta.matchId ??= randomUUID());   // rooms created before this update have no id yet
    try {
      await tx.query(`SAVEPOINT pvp_record`);
      const valid = new Set((await tx.query<any>(`SELECT id FROM players WHERE id = $1::uuid OR id = $2::uuid`, [profiles[0] ?? null, profiles[1] ?? null])).rows.map(r => r.id as string));
      const has = [0, 1].map(s => !!profiles[s] && valid.has(profiles[s]!)), pid = [0, 1].map(s => (has[s] ? profiles[s] : null)), win = g.winner as 0 | 1;
      const reason = meta.endReason === 'left' ? 'surrender' : meta.endReason === 'timeout' ? 'timeout' : meta.endReason === 'absent' ? 'disconnect' : 'normal';
      const paid = (s: number) => meta.rewards?.[s] ?? null;
      const ins = await tx.query<any>(`INSERT INTO pvp_matches(id,room_code,started_at,ended_at,player0_id,player1_id,seat0_profile,seat1_profile,winner_seat,end_reason,forfeit_seat,turns,stats_version,rewards_paid)
        VALUES ($1::uuid,$2,$3::timestamptz,now(),$4::uuid,$5::uuid,$6::boolean,$7::boolean,$8::smallint,$9,$10::smallint,$11::int,$12::smallint,$13::boolean) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [id, code, meta.startedAt ? new Date(meta.startedAt).toISOString() : null, pid[0], pid[1], has[0], has[1], win, reason, reason === 'normal' ? null : meta.forfeit ?? null, g.turn, g.stats ? STATS_VERSION : null, !!meta.rewards?.some(r => r)]);
      if (ins.rows.length) for (const s of [0, 1]) {
        await tx.query(`INSERT INTO pvp_match_players(match_id,seat,player_id,has_profile,is_winner,stats,reward_points,reward_vrcoin) VALUES ($1::uuid,$2::smallint,$3::uuid,$4::boolean,$5::boolean,$6::jsonb,$7::int,$8::int)`,
          [id, s, pid[s], has[s], win === s, g.stats ? JSON.stringify(g.stats[s as 0 | 1]) : null, paid(s)?.points ?? 0, paid(s)?.vrcoin ?? 0]);
      }
      await tx.query(`RELEASE SAVEPOINT pvp_record`);
      meta.historyRecorded = true;
    } catch (e) {
      console.error('pvp match history not recorded', e);
      meta.historyRecorded = false; meta.historyError = String((e as any)?.message ?? e).slice(0, 200);   // traceable: play_rooms.meta ->> 'historyRecorded' = 'false' (see docs/PVP-ANTI-FARMING.md)
      try { await tx.query(`ROLLBACK TO SAVEPOINT pvp_record`); await tx.query(`RELEASE SAVEPOINT pvp_record`); } catch { /* transaction already unusable: let the caller see it */ }
    }
  }

  private shape(row: any, seat: 0 | 1, now: number, full: boolean, spectator = false) {
    const meta = (row.meta ?? {}) as RoomMeta, base: any = { status: row.status, seat, version: row.version, serverNow: now, deadline: meta.deadline ?? null };
    if (spectator) base.spectator = true;
    if ((meta as any).emote) base.emote = (meta as any).emote;
    if (row.status === 'finished' && !spectator) { const rm = ((meta as any).rematch ?? [null, null]) as (number | null)[], live = (t: number | null) => !!t && now - t < REMATCH_MS; base.rematch = { you: live(rm[seat]), opp: live(rm[1 - seat]), declined: !!(meta as any).rematchNo && now - (meta as any).rematchNo < REMATCH_MS }; }
    if (row.status === 'finished') { base.endReason = meta.endReason ?? null; base.forfeitedYou = spectator || meta.forfeit === undefined || meta.forfeit === null ? null : meta.forfeit === seat; base.reward = spectator ? null : meta.rewards?.[seat] ?? null; base.noReward = spectator ? null : meta.noReward?.[seat] ?? null; }
    const cm = (meta as CampaignRoomMeta).campaign; if (cm) base.campaign = { story: cm.story, duel: cm.duel, item: cm.item, ...(row.status === 'finished' && (meta as any).campaignResult ? { result: (meta as any).campaignResult } : {}) };
    const am = meta as CampaignRoomMeta;
    if (am.arena) { const res = am.arena.pvp ? am.arenaResults?.[seat] : am.arenaResult; base.arena = { ...(am.arena.pvp ? { pvp: true } : {}), ...((meta as any).mode === 'arena' ? { room: true } : {}), ...(row.status === 'finished' && res ? { result: res } : {}) }; }
    return full ? { ...base, game: spectator ? viewSpectator(row.state as Game) : viewFor(row.state as Game, seat) } : { ...base, unchanged: true };
  }

  /** Adds both seats' avatar image paths (indexed by seat, absolute) to a full game view. Picture paths only. */
  private async withAvatars(row: any, v: any) {
    if (v?.unchanged) return v;
    try { v.avatars = await this.eco.avatarPaths(row.profiles ?? []); } catch { v.avatars = [null, null]; }   // avatars are cosmetic: never break a game view
    return v;
  }

  /** What everyone in a not-yet-started room sees (waiting / lobby). */
  private async lobbyShape(code: string, row: any, who: { seat?: 0 | 1; spectator?: boolean }, now: number) {
    const nm = await this.names(row.profiles), av = await this.eco.avatarPaths(row.profiles ?? []).catch(() => [null, null] as (string | null)[]), meta = (row.meta ?? {}) as any, here = (s: 0 | 1) => !!meta.seen?.[s] && now - meta.seen[s] < ROOM.lobbyPresenceMs;
    return { status: row.status, seat: who.seat ?? 0, version: row.version, spectator: !!who.spectator, serverNow: now,
      room: { code, mode: meta.mode === 'arena' ? 'arena' : 'war', name: row.name ?? null, isPublic: !!row.is_public, turnSec: Math.round((row.turn_ms ?? TIMING.turnMs) / 1000), ready: row.ready ?? [false, false],
        players: [{ name: nm[0] ?? 'ผู้เล่น', avatar: av[0], here: here(0) }, row.tokens?.[1] ? { name: nm[1] ?? 'ผู้เล่น', avatar: av[1], here: here(1) } : null],
        spectators: (row.spectators ?? []).length, spectatorMax: ROOM.spectatorMax } };
  }

  /** Lobby presence: stamps `seen` for the caller (at most every few seconds) and sends a guest who vanished back out of the lobby. */
  private async touch(code: string, seat: 0 | 1, now: number) {
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, meta, version, ready, name, is_public, turn_ms, spectators FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row || (row.status !== 'waiting' && row.status !== 'lobby')) return row;
      const meta = (row.meta ?? {}) as any; meta.seen = [meta.seen?.[0] ?? null, meta.seen?.[1] ?? null]; meta.seen[seat] = now;
      let { tokens, decks, profiles, status, version, ready } = row;
      if (status === 'lobby' && meta.seen[1] && now - meta.seen[1] > TIMING.absentMs) {   // the guest left without telling us
        (meta.kicked ??= []).push(tokens[1]); meta.seen[1] = null; tokens = [tokens[0], null]; decks = [decks?.[0] ?? null, null]; profiles = [profiles?.[0] ?? null, null]; status = 'waiting'; ready = [false, false]; version += 1;
      }
      if (status === 'lobby' && meta.seen[0] && now - meta.seen[0] > TIMING.absentMs) { await tx.query(`DELETE FROM play_rooms WHERE code=$1`, [code]); return undefined; }   // the host left
      await tx.query(`UPDATE play_rooms SET status=$2, tokens=$3::jsonb, decks=$4::jsonb, profiles=$5::jsonb, ready=$6::jsonb, meta=$7::jsonb, version=$8, updated_at=now() WHERE code=$1`,
        [code, status, JSON.stringify(tokens), JSON.stringify(decks), JSON.stringify(profiles), JSON.stringify(ready), JSON.stringify(meta), version]);
      return { ...row, status, tokens, decks, profiles, ready, meta, version };
    });
  }

  /** Housekeeping on the write path: stamps presence, runs timeouts / absence forfeits, bumps the version if the game changed. */
  private async tick(code: string, seat: 0 | 1, now: number) {
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, state, version, meta, profiles FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      if (row.status !== 'playing') return row;
      const meta = row.meta as CampaignRoomMeta; if (hasBot(meta)) meta.seen[botSeat(meta)] = now;   // the bot seat is never "absent"
      const r = tickRoom(row.state as Game, meta, seat, now);
      if (hasBot(meta)) r.game = advanceBot(r.game, meta, now);
      await this.settle(tx, code, row.profiles, r.game, meta);
      const status = r.game.winner !== null ? 'finished' : 'playing', version = row.version + (r.changed ? 1 : 0);
      await tx.query(`UPDATE play_rooms SET state=$2::jsonb, meta=$3::jsonb, status=$4, version=$5${r.changed ? ', updated_at=now()' : ''} WHERE code=$1`, [code, JSON.stringify(r.game), JSON.stringify(meta), status, version]);
      return { ...row, state: r.game, meta, status, version };
    });
  }

  async view(code: string, token: string, since = -1) {
    code = code.toUpperCase();
    let row = (await this.db.query<any>(`SELECT status, tokens, state, version, meta, profiles, ready, name, is_public, turn_ms, spectators FROM play_rooms WHERE code=$1`, [code])).rows[0];
    if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
    const now = Date.now(), seatIdx = (row.tokens as (string | null)[]).findIndex(t => t && t === token);
    if (seatIdx < 0) {
      if ((row.spectators ?? []).includes(token)) {                                   // spectator: read-only
        if (row.status === 'waiting' || row.status === 'lobby') return this.lobbyShape(code, row, { spectator: true }, now);
        return this.withAvatars(row, this.shape(row, 0, now, since !== row.version, true));
      }
      if (((row.meta as any)?.kicked ?? []).includes(token)) return { status: 'kicked', seat: 0, version: row.version };
      throw new AppError(403, 'โทเค็นห้องไม่ถูกต้อง');
    }
    const seat = seatIdx as 0 | 1;
    if (row.status === 'waiting' || row.status === 'lobby') {
      const seen = (row.meta as any)?.seen?.[seat];
      if (!seen || now - seen > ROOM.lobbyPresenceMs / 3) { const t = await this.touch(code, seat, now); if (!t) throw new AppError(404, 'ห้องนี้ถูกปิดแล้ว'); row = { ...row, ...t }; }
      return this.lobbyShape(code, row, { seat }, now);
    }
    if (row.status === 'playing' && needsTick(row.state as Game, row.meta as RoomMeta, seat, now)) row = await this.tick(code, seat, now);
    return this.withAvatars(row, this.shape(row, seat, now, since !== row.version));
  }

  /** Rematch: after a finished game both players must accept (each request is valid for 60 s). When both have accepted the same room starts a new game with the same decks. accept=false declines. */
  async rematch(code: string, token: string, accept: unknown) {
    code = code.toUpperCase();
    const { pool, pairs, story } = await this.loadPool(), byId = new Map(pool.map(c => [c.id, c]));
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, meta, turn_ms, version FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      const seat = this.seatOf(row.tokens, token), now = Date.now(), meta = (row.meta ?? {}) as any;
      if (row.status !== 'finished') throw new AppError(409, 'ขอเล่นอีกรอบได้เมื่อเกมจบแล้วเท่านั้น');
      if (meta.campaign) throw new AppError(409, 'ดวลสตอรี่เล่นซ้ำจากหน้าสตอรี่');
      if (meta.arena && meta.mode !== 'arena') throw new AppError(409, 'เริ่มเกมใหม่จากหน้าลานประลอง');
      if (meta.tournament) throw new AppError(409, 'เกมทัวร์นาเมนต์เล่นซ้ำเองไม่ได้ รอรอบถัดไปจากหน้าทัวร์นาเมนต์');
      const rm = meta.rematch ?? [null, null];
      if (accept !== true) { meta.rematch = [null, null]; meta.rematchNo = now; await tx.query(`UPDATE play_rooms SET meta=$2::jsonb WHERE code=$1`, [code, JSON.stringify(meta)]); return { ok: true, started: false }; }
      rm[seat] = now; delete meta.rematchNo;
      const live = (t: number | null) => !!t && now - t < REMATCH_MS;
      if (!(live(rm[0]) && live(rm[1]))) { meta.rematch = rm; await tx.query(`UPDATE play_rooms SET meta=$2::jsonb WHERE code=$1`, [code, JSON.stringify(meta)]); return { ok: true, started: false }; }
      const arena = meta.mode === 'arena', g = arena ? await this.arenaGame(tx, row.decks, meta.partners, byId) : await this.buildGame(tx, row, pool, pairs, story, byId);
      if (!arena) await this.givePartners(tx, g, row.profiles, byId);   // arena games bring their own partners
      const nm = { ...newMeta(now, row.turn_ms ?? undefined), matchId: randomUUID(), startedAt: now, kicked: meta.kicked ?? [], ...(arena ? this.arenaMeta(meta.partners) : {}) } as any;
      await tx.query(`UPDATE play_rooms SET status='playing', state=$2::jsonb, meta=$3::jsonb, version=$4, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(nm), row.version + 1]);
      return { ok: true, started: true };
    });
  }

  /** Quick chat: one of a fixed set of emotes (ids only, no free text). One per 2 s per seat. The newest emote is shown to both players and spectators. */
  async emote(code: string, token: string, id: unknown) {
    code = code.toUpperCase();
    if (typeof id !== 'string' || !EMOTES.includes(id)) throw new AppError(400, 'อีโมจิไม่ถูกต้อง');
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, meta FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      const seat = this.seatOf(row.tokens, token), now = Date.now(), meta = (row.meta ?? {}) as any;
      if (row.status !== 'playing') throw new AppError(409, 'ส่งอีโมจิได้เฉพาะระหว่างเล่น');
      if (meta.emote && meta.emote.seat === seat && now - meta.emote.at < 2000) throw new AppError(429, 'ช้าลงหน่อย');
      meta.emote = { seat, id, at: now };
      await tx.query(`UPDATE play_rooms SET meta=$2::jsonb WHERE code=$1`, [code, JSON.stringify(meta)]);
      return { ok: true };
    });
  }

  async act(code: string, token: string, action: Action) {
    code = code.toUpperCase();
    if (!action || typeof action !== 'object' || typeof (action as any).t !== 'string') throw new AppError(400, 'รูปแบบการกระทำไม่ถูกต้อง');
    const done = await this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, state, version, meta, profiles FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      const seat = this.seatOf(row.tokens, token), now = Date.now();
      if (row.status !== 'playing') throw new AppError(409, row.status === 'waiting' ? 'ยังรอผู้เล่นอีกคน' : 'เกมจบแล้ว');
      const meta = row.meta as CampaignRoomMeta; if (hasBot(meta)) meta.seen[botSeat(meta)] = now;
      const t = tickRoom(row.state as Game, meta, seat, now);   // a late move runs overdue timeouts first
      let g = t.game, version = row.version + (t.changed ? 1 : 0);
      if (hasBot(meta)) g = advanceBot(g, meta, now);          // story duel: the bot answers a timeout-ended turn before the human's move is checked
      const save = async (status: string) => { await this.settle(tx, code, row.profiles, g, meta); await tx.query(`UPDATE play_rooms SET state=$2::jsonb, meta=$3::jsonb, status=$4, version=$5, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(meta), status, version]); };
      if (g.winner !== null) { await save('finished'); throw new AppError(409, 'เกมจบแล้ว'); }
      if ((g.pending ? g.pending.responder : g.active) !== seat) { if (t.changed) await save('playing'); throw new AppError(409, 'ยังไม่ถึงตาของคุณ'); }
      try { g = act(g, action); } catch (e) { if (e instanceof EngineError) { if (t.changed) await save('playing'); throw new AppError(400, e.message); } throw e; }
      meta.misses[seat] = 0; meta.deadline = g.winner !== null ? null : now + turnLen(meta); version += 1;
      if (hasBot(meta)) g = advanceBot(g, meta, now);          // the bot plays its whole turn inside the human's request
      await save(g.winner !== null ? 'finished' : 'playing');
      return { ok: true, version };
    });
    // The answer carries the new table, so the player does not need a second request to see what the action did (owner 2026-12-24).
    // Read after the commit; if that fails the action still stands and the next poll shows it.
    try { return { ...done, view: await this.view(code, token) }; } catch { return done; }
  }

  /** Leaving a running game = resigning. Waiting room: the host closes it. Lobby: the guest steps out (room goes back to waiting), the host closes it. Spectator: just leaves. */
  async leave(code: string, token: string) {
    code = code.toUpperCase();
    return this.db.transaction(async (tx: Tx) => {
      const row = (await tx.query(`SELECT status, tokens, decks, profiles, state, version, meta, spectators FROM play_rooms WHERE code=$1 FOR UPDATE`, [code])).rows[0];
      if (!row) throw new AppError(404, 'ไม่พบห้องนี้');
      const sp = (row.spectators ?? []) as string[], si = sp.indexOf(token);
      if (si >= 0 && !row.tokens.includes(token)) { sp.splice(si, 1); await tx.query(`UPDATE play_rooms SET spectators=$2::jsonb, version=version+1 WHERE code=$1`, [code, JSON.stringify(sp)]); return { ok: true }; }
      const seat = this.seatOf(row.tokens, token);
      if (row.status === 'waiting' || (row.status === 'lobby' && seat === 0)) { await tx.query(`DELETE FROM play_rooms WHERE code=$1`, [code]); return { ok: true }; }
      if (row.status === 'lobby') {
        const meta = (row.meta ?? {}) as any; meta.seen = [meta.seen?.[0] ?? null, null];
        await tx.query(`UPDATE play_rooms SET status='waiting', tokens=$2::jsonb, decks=$3::jsonb, profiles=$4::jsonb, ready='[false,false]'::jsonb, meta=$5::jsonb, version=version+1, updated_at=now() WHERE code=$1`,
          [code, JSON.stringify([row.tokens[0], null]), JSON.stringify([row.decks?.[0] ?? null, null]), JSON.stringify([row.profiles?.[0] ?? null, null]), JSON.stringify(meta)]);
        return { ok: true };
      }
      if (row.status === 'playing') {
        const g = row.state as Game, meta = row.meta as RoomMeta; forfeit(g, seat, 'left', meta);
        await this.settle(tx, code, (await tx.query(`SELECT profiles FROM play_rooms WHERE code=$1`, [code])).rows[0].profiles, g, meta);
        await tx.query(`UPDATE play_rooms SET state=$2::jsonb, meta=$3::jsonb, status='finished', version=$4, updated_at=now() WHERE code=$1`, [code, JSON.stringify(g), JSON.stringify(meta), row.version + 1]);
      }
      return { ok: true };
    });
  }
}
