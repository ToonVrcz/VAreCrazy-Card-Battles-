// Arena mode (ลานประลอง, owner 2026-12-28/29): the easy mode. One inventory with every other mode; new accounts own only what they get here.
// The only opponent with a reward is the server bot (a play_rooms row with meta.arena), so a win cannot be faked by the browser.
import { randomInt } from 'node:crypto';
import { AppError, type CardService } from './service.ts';
import { Economy, ECONOMY, DRAW_POOL_SQL, DUP_REFUND, weightedTier, DRAW_TIERS, type DrawTier } from './economy.ts';
import { Rooms, type ArenaSeat } from './rooms.ts';
import type { Game } from '../engine/game.ts';
import { arenaPick, arenaDeckProblem, arenaUsable, ARENA_MAX } from '../engine/arena-deck.ts';
type Db = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

export const ARENA = { deck: 40, chars: 16, dupCapPerDay: 200, winPoints: 10, winCapPerDay: 100 } as const;
const luck = () => randomInt(1e9) / 1e9;
export interface ArenaResult { won: boolean; points?: number; card?: { id: string; name: string; tier: string; dup: boolean; refund: number }; /** the winner had no draw left today */ capped?: boolean }
export interface ArenaMeta { partner: string; pvp?: boolean; partners?: string[] }

interface PoolCard { id: string; name: string; type: string; tier: string }
/** Cards the arena plays with: Lv.15 characters and generic spells / traps. */
export async function arenaPool(db: Db): Promise<PoolCard[]> {
  const rows = (await db.query<any>(`SELECT character_id id, name, card_type type, draw_tier tier, rules_text, support FROM cards WHERE status='published' AND (card_type IN ('spell','trap') OR (card_type='character' AND level=15)) ORDER BY character_id`)).rows;
  return rows.filter(c => arenaUsable({ type: c.type, level: c.type === 'character' ? 15 : null, support: c.support, text: c.rules_text })).map(c => ({ id: c.id, name: c.name, type: c.type, tier: c.tier || 'common' }));
}
/** One card, weighted by draw tier. */
function roll(cards: PoolCard[]): PoolCard {
  const rates = { common: 58, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 };
  const tiers = DRAW_TIERS.filter(t => cards.some(c => c.tier === t)) as DrawTier[];
  const tier = tiers.length ? weightedTier(rates, tiers, randomInt(10000) / 10000) : null;
  const c = tier ? cards.filter(x => x.tier === tier) : cards;
  return c[randomInt(c.length)];
}
const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const expand = (m: Map<string, number>) => [...m].flatMap(([id, n]) => Array(n).fill(id) as string[]);

export class Arena {
  private eco: Economy;
  constructor(private svc: CardService) { this.eco = new Economy(svc); }
  private get db(): any { return this.svc.db; }

  private async owned(db: Db, pid: string) { return new Map((await db.query<any>(`SELECT card_id, qty FROM player_cards WHERE player_id=$1`, [pid])).rows.map(r => [r.card_id as string, Number(r.qty)])); }
  private async row(db: Db, pid: string) { return (await db.query<any>(`SELECT p.free_base, a.partner FROM players p LEFT JOIN arena_players a ON a.player_id=p.id WHERE p.id=$1`, [pid])).rows[0]; }

  async state(key?: string) {
    const pid = await this.eco.resolveRequired(key), row = await this.row(this.db, pid), pool = await arenaPool(this.db);
    const characters = pool.filter(c => c.type === 'character').map(c => c.id), mine = await this.owned(this.db, pid), inPool = new Set(pool.map(c => c.id));
    const me = (await this.db.query(`SELECT points FROM players WHERE id=$1`, [pid])).rows[0];
    return { started: !!row.partner, partner: row.partner ?? null, characters, freeBase: !!row.free_base, points: me.points, price: await this.eco.drawPrice(),
      owned: row.free_base ? characters : characters.filter(id => mine.has(id)), cards: expand(mine).filter(id => inPool.has(id)) };
  }
  /** "I am ready for the war": the owner lets anyone leave the arena at any time (2026-12-29). */
  async ready(key: string | undefined) {
    const pid = await this.eco.resolveRequired(key);
    await this.db.query(`UPDATE players SET war_ready=true WHERE id=$1`, [pid]);
    return { ok: true };
  }
  private check(partner: unknown, pool: PoolCard[]) {
    if (!pool.some(c => c.type === 'character' && c.id === partner)) throw new AppError(400, 'คู่หูต้องเป็นการ์ดตัวละคร Lv.15');
  }
  /** First visit: everything is drawn, nothing is chosen (owner 2026-12-29). A new account gets 40 cards into its one inventory,
   *  the drawn partner among them. Accounts from before the mode already have every starter card, so they only draw a partner. */
  async start(key: string | undefined) {
    const pid = await this.eco.resolveRequired(key);
    return this.db.transaction(async (tx: any) => {
      await tx.query(`SELECT id FROM players WHERE id=$1 FOR UPDATE`, [pid]);
      const row = await this.row(tx, pid);
      if (row.partner) throw new AppError(409, 'เริ่มลานประลองไปแล้ว');
      const pool = await arenaPool(tx), partner = arenaPick(pool.filter(c => c.type === 'character'), 1, luck, ARENA_MAX.characters)[0];
      if (!partner) throw new AppError(409, 'ยังไม่มีการ์ดตัวละคร');
      const got = new Map<string, number>();
      if (!row.free_base) {
        const support = pool.filter(c => c.type !== 'character'), chars = pool.filter(c => c.type === 'character' && c.id !== partner);
        got.set(partner, 1);
        for (const id of arenaPick(chars, support.length ? Math.min(ARENA.chars - 1, chars.length) : chars.length, luck, ARENA_MAX.characters)) got.set(id, 1);
        for (const id of arenaPick(support, ARENA.deck - got.size, luck, ARENA_MAX.support)) got.set(id, (got.get(id) ?? 0) + 1);
        for (const [id, n] of got) await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,$3) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+$3`, [pid, id, n]);
        await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_start',0,0,$2)`, [pid, partner]);
      }
      await tx.query(`INSERT INTO arena_players(player_id,partner) VALUES ($1,$2) ON CONFLICT (player_id) DO UPDATE SET partner=$2`, [pid, partner]);
      return { ok: true, partner, cards: expand(got) };
    });
  }
  async setPartner(key: string | undefined, partner: unknown) {
    const pid = await this.eco.resolveRequired(key), row = await this.row(this.db, pid);
    if (!row.partner) throw new AppError(409, 'ยังไม่ได้เริ่มลานประลอง');
    this.check(partner, await arenaPool(this.db));
    if (!row.free_base && !(await this.owned(this.db, pid)).has(partner as string)) throw new AppError(403, 'ยังไม่มีตัวละครนี้');
    await this.db.query(`UPDATE arena_players SET partner=$2 WHERE player_id=$1`, [pid, partner]);
    return { ok: true };
  }
  /** The player's arena deck: the one they built (checked against what they own), else one dealt from their cards. */
  private async deckFor(pid: string, deck: unknown) {
    const row = await this.row(this.db, pid);
    if (!row.partner) throw new AppError(409, 'ยังไม่ได้เริ่มลานประลอง');
    const pool = await arenaPool(this.db), byId = new Map(pool.map(c => [c.id, c])), mine = await this.owned(this.db, pid);
    const have = (id: string) => (mine.get(id) ?? 0) + (row.free_base ? 1 : 0) - (!row.free_base && id === row.partner ? 1 : 0);
    if (deck !== undefined && deck !== null) {
      const bad = arenaDeckProblem(deck, byId, have); if (bad) throw new AppError(400, bad);
      return { partner: row.partner as string, ids: shuffle([...deck as string[]]), pool };
    }
    const allChars = pool.filter(c => c.type === 'character'), allSupport = pool.filter(c => c.type !== 'character');
    const chars = shuffle(arenaPick(allChars.filter(c => c.id !== row.partner && (row.free_base || mine.has(c.id))), 22, luck, { ...ARENA_MAX.characters, max: { rare: 3 } }));
    let support = shuffle(expand(mine).filter(id => byId.has(id) && byId.get(id)!.type !== 'character'));
    if (row.free_base && !support.length) support = shuffle(arenaPick(allSupport, 24, luck, ARENA_MAX.support));
    return { partner: row.partner as string, ids: this.deckOf(chars, support), pool };
  }
  /** A seat for a player-made arena room (owner 2026-12-29): the same checks as the queue. */
  async seat(key: string | undefined, deck?: unknown): Promise<ArenaSeat> {
    const pid = await this.eco.resolveRequired(key), m = await this.deckFor(pid, deck);
    return { pid, ids: m.ids, partner: m.partner };
  }
  private async counted() { await this.db.query(`INSERT INTO arena_daily(day, games) VALUES ((now() AT TIME ZONE 'Asia/Bangkok')::date, 1) ON CONFLICT (day) DO UPDATE SET games=arena_daily.games+1`); }
  async battle(key: string | undefined, deck?: unknown) {
    const pid = await this.eco.resolveRequired(key), m = await this.deckFor(pid, deck);
    const allChars = m.pool.filter(c => c.type === 'character'), allSupport = m.pool.filter(c => c.type !== 'character');
    const bot = this.deckOf(shuffle(arenaPick(allChars, 22, luck, { ...ARENA_MAX.characters, max: { rare: 3 } })), shuffle(arenaPick(allSupport, 18, luck, ARENA_MAX.support)));
    const r = await new Rooms(this.svc).createArena({ pid, mine: m.ids, bot, meta: { partner: m.partner } });
    await this.counted();
    return r;
  }
  /** Arena PvP: joins another player who is waiting, or waits. Its own queue, never the main quick match. */
  async match(key: string | undefined, deck?: unknown) {
    const pid = await this.eco.resolveRequired(key), m = await this.deckFor(pid, deck);
    const r = await new Rooms(this.svc).matchArena({ pid, deck: m.ids, partner: m.partner });
    if (r.matched) await this.counted();
    return r;
  }
  /** About 22 characters and the rest support; when one side runs short the other fills up (characters may then repeat up to 3 times). */
  private deckOf(chars: string[], support: string[]): string[] {
    const d = [...chars.slice(0, 22), ...support.slice(0, ARENA.deck - 1 - Math.min(22, chars.length))];
    for (const c of chars.slice(22)) if (d.length < ARENA.deck - 1) d.push(c);
    for (let i = 0; d.length < ARENA.deck - 1 && i < chars.length * 2; i++) d.push(chars[i % chars.length]);
    return d.slice(0, ARENA.deck - 1);
  }
}

/** Win in the arena: one Lv.15 character. A new one is added; an owned one pays Point, up to ARENA.dupCapPerDay a day (Bangkok). */
export async function settleArena(tx: Db, profiles: (string | null)[], g: Game, meta: { arena?: ArenaMeta; arenaResult?: ArenaResult; arenaResults?: ArenaResult[] }): Promise<void> {
  if (g.winner === null || meta.arenaResult || meta.arenaResults) return;
  if (!meta.arena?.pvp) {
    if (g.winner !== 0 || !profiles?.[0]) { meta.arenaResult = { won: false }; return; }
    const res = await prize(tx, profiles[0]);
    meta.arenaResult = { ...res, points: await winPoint(tx, profiles[0]) };
    return;
  }
  // PvP: only the winner draws, and only from a real game (6 turns, like the normal match reward), so two accounts cannot farm it
  const w = g.winner as 0 | 1, out: ArenaResult[] = [{ won: w === 0 }, { won: w === 1 }];
  if (profiles?.[w] && profiles[1 - w] && g.turn >= 6) out[w] = (await pvpDrawLeft(tx, profiles[w]!, profiles[1 - w]!)) ? await prize(tx, profiles[w]!) : { won: true, capped: true };
  meta.arenaResults = out;
}
/** The same daily limits as war PvP (owner 2026-12-29): 10 paid wins a player, 3 between the same two players (Asia/Bangkok). Counts and books in one step:
 *  each paid win is a ledger row of kind 'arena_pvp' whose ref is the loser (never shown to players). */
async function pvpDrawLeft(tx: Db, winner: string, loser: string): Promise<boolean> {
  const pair = [winner, loser].sort().join(':');
  await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, ['arena-pair:' + pair]);
  await tx.query(`SELECT 1 FROM players WHERE id=$1 FOR UPDATE`, [winner]);
  const r = (await tx.query<any>(`SELECT count(*) FILTER (WHERE player_id=$1::uuid)::int mine, count(*) FILTER (WHERE (player_id=$1::uuid AND ref=$4) OR (player_id=$2::uuid AND ref=$3))::int pair
    FROM economy_ledger WHERE kind='arena_pvp' AND player_id IN ($1::uuid,$2::uuid) AND (created_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [winner, loser, winner, loser])).rows[0];
  if (r.mine >= ECONOMY.maxRewardedPerDay || r.pair >= ECONOMY.maxPairMatchesPerDay) return false;
  await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1::uuid,'arena_pvp',0,0,$2)`, [winner, loser]);
  return true;
}
/** Point for beating the arena bot (owner 2026-12-29: the only steady way a new account earns Point). Call after `prize`, which locks the player row. */
async function winPoint(tx: Db, pid: string): Promise<number> {
  const used = Number((await tx.query<any>(`SELECT COALESCE(sum(points),0)::int n FROM economy_ledger WHERE player_id=$1 AND kind='arena_win' AND (created_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [pid])).rows[0].n);
  const pay = Math.max(0, Math.min(ARENA.winPoints, ARENA.winCapPerDay - used));
  if (pay) { await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [pid, pay]); await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_win',$2,0,'')`, [pid, pay]); }
  return pay;
}
async function prize(tx: Db, pid: string): Promise<ArenaResult> {
  const locked = (await tx.query(`SELECT id FROM players WHERE id=$1 FOR UPDATE`, [pid])).rows[0];
  if (!locked) return { won: false };
  const chars = (await arenaPool(tx)).filter(c => c.type === 'character');
  if (!chars.length) return { won: true };
  const c = roll(chars);
  const row = (await tx.query<any>(`SELECT free_base FROM players WHERE id=$1`, [pid])).rows[0];
  const dup = !!row?.free_base || !!(await tx.query(`SELECT 1 FROM player_cards WHERE player_id=$1 AND card_id=$2`, [pid, c.id])).rows.length;
  let refund = 0;
  if (dup && !row?.free_base) {   // accounts that already have every free card get no Point for duplicates (owner 2026-12-29: that was 200 a day for free)
    const used = Number((await tx.query<any>(`SELECT COALESCE(sum(points),0)::int n FROM economy_ledger WHERE player_id=$1 AND kind='arena_refund' AND (created_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [pid])).rows[0].n);
    refund = Math.max(0, Math.min(DUP_REFUND[c.tier] ?? DUP_REFUND.common, ARENA.dupCapPerDay - used));
    if (refund) { await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [pid, refund]); await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_refund',$2,0,$3)`, [pid, refund, c.id]); }
  } else if (!dup) {
    await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO NOTHING`, [pid, c.id]);
    await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_card',0,0,$2)`, [pid, c.id]);
  }
  return { won: true, card: { id: c.id, name: c.name, tier: c.tier, dup, refund } };
}
