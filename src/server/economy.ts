import { LIVE_CARDS } from './live-cards.ts';
import { arenaUsable } from '../engine/arena-deck.ts';
import { CAMPAIGN, POINTS_BY_LEVEL } from './campaign-rules.ts';
// Guest player profiles, wallet (points + Vrcoin), card inventory and the shop for Lv.40/70 cards.
// Profiles are anonymous for now (a secret key kept in the browser); they are meant to be linked to Universe accounts later.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { AppError, CardService } from './service.ts';

/** One-time reward for the first bot win (owner 2026-12-18; amount is a proposal). */
export const FIRST_WIN_POINTS = 50;
/** Monthly season tiers: minimum PvP wins in the month and the Point reward paid for the previous season (proposal, owner may change). */
export const SEASON_TIERS = [{ min: 0, name: 'ทองแดง', reward: 20 }, { min: 3, name: 'เงิน', reward: 50 }, { min: 8, name: 'ทอง', reward: 100 }, { min: 15, name: 'แพลตินัม', reward: 200 }, { min: 30, name: 'เพชร', reward: 400 }] as const;
/** Season rewards v2 (owner 2026-12-20, behind feature flag `season_rewards`, OFF by default): claim needs this many rewarded PvP matches in the season, and the top tier also gets one rare-tier card. Flag OFF = the old Point-only rule. */
export const SEASON_V2 = { minMatches: 20 } as const;
export const seasonTier = (wins: number) => { let t: (typeof SEASON_TIERS)[number] = SEASON_TIERS[0]; for (const x of SEASON_TIERS) if (wins >= x.min) t = x; const i = SEASON_TIERS.indexOf(t), nx = SEASON_TIERS[i + 1]; return { index: i, name: t.name, reward: t.reward, next: nx ? nx.name : null, need: nx ? nx.min - wins : 0 }; };

/** Daily missions (progress is counted from today's finished PvP matches, Asia/Bangkok day). Only matches that paid the normal match reward count (so instant resigns / farmed matches never progress a mission). Total 100 points/day max = 1/6 of the 600/day a player can earn from PvP (3 rewarded matches per pair); a Lv.40 card costs 500, so missions alone need ~5 days per card. Owner wants no point inflation: keep these small. */
export const MISSIONS = [
  { id: 'play1', th: 'เล่น PvP 1 แมตช์', kind: 'played', goal: 1, points: 20 },
  { id: 'win1', th: 'ชนะ PvP 1 แมตช์', kind: 'wins', goal: 1, points: 30 },
  { id: 'play3', th: 'เล่น PvP 3 แมตช์', kind: 'played', goal: 3, points: 50 },
] as const;
/** 7-day login bonus (owner 2026-12-09): one claim per Asia/Bangkok day; missing a day restarts at day 1; after day 7 the cycle restarts. */
export const LOGIN_REWARDS = [20, 20, 30, 30, 40, 40, 100] as const;
/** Draw pity (owner 2026-12-10): after PITY_AT-1 draws in a row without an epic or legendary card, the next draw is guaranteed epic or legendary. */
export const PITY_AT = 25;   // owner 2026-12-23: was 30
/** Owner 2026-12-23: after RARE_PITY_AT-1 draws in a row below rare, the next draw is rare or better. */
export const RARE_PITY_AT = 10;
/** Draw tiers by power, weakest first (owner 2026-12-10). Higher tier = rarer. Percent per draw lives in game_rules.draw_rates (editable in Admin); DRAW_RATES is the default and must sum to 100. Rates are NOT shown to players. */
export const DRAW_TIERS = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type DrawTier = typeof DRAW_TIERS[number];
export const DRAW_RATES: Record<DrawTier, number> = { common: 58, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 };
/** Picks a tier weighted by rate among the tiers in `avail`; roll01 in [0,1). Pure, so the odds can be unit-tested. */
export function weightedTier(rates: Record<DrawTier, number>, avail: readonly DrawTier[], roll01: number): DrawTier {
  if (!avail.length) return 'common';
  const tot = avail.reduce((a, t) => a + rates[t], 0); let roll = roll01 * (tot || avail.length);
  for (const t of avail) { roll -= tot ? rates[t] : 1; if (roll < 0) return t; }
  return avail[avail.length - 1];
}
/** Random-draw pool: Spell/Trap (they carry a support row) and Lv.15 characters (owner 2026-12-16). */
export const DRAW_POOL_SQL = `SELECT character_id id, name, card_type type, draw_tier tier, (support IS NULL) free, pack FROM cards WHERE in_draw AND status='published' AND (support IS NOT NULL OR card_type IN ('spell','trap','fusion') OR (card_type='character' AND level=15)) ORDER BY character_id`;
/** Card packs (owner 2026-12-21): Coin buys `count` random cards of one themed set (cards.pack); the set is also in the shared Point draw pool. One rare-or-better card is guaranteed per pack. */
export const PACKS_SRV: Record<string, { coin: number; count: number; points: number }> = { 'follow-you': { coin: 100, count: 20, points: 200 }, 'lalaping': { coin: 100, count: 20, points: 200 }, 'satoshi': { coin: 100, count: 20, points: 200 } }   // points = price of ONE card drawn from this pack only (owner 2026-12-21);
/** Free Lv.15 characters give 1 usable copy; every further copy (up to 3 in a deck) has to come from the random draw. So a draw can add at most 2. Spell/Trap stay at maxCopies. */
export const copyCap = (type: string, free: boolean = type === 'character') => free ? 2 : 3;
/** Free base cards (Lv.15 characters, plain Spell/Trap, Evolution, Fusion) give 1 usable copy; at most 2 more can be won or bought. */
export const FREE_EXTRA = 2;
/** Point given back when a draw lands on a card the player already holds at its cap (owner 2026-12-16). Deliberately far below the draw price so it cannot be farmed (expected refund is ~21% of the price). */
export const DUP_REFUND: Record<string, number> = { common: 10, uncommon: 20, rare: 40, epic: 80, legendary: 150 };
export const levelOf = (exp: number) => { const lv = 1 + Math.floor(Math.sqrt(exp / 50)), cur = 50 * (lv - 1) ** 2, next = 50 * lv ** 2; return { level: lv, exp, expInto: exp - cur, expNeed: next - cur }; };

/** A player's own profile picture: the page sends a 256px square (JPEG), so the size cap is generous. `perDayAll` bounds storage if someone scripts it. */
export const PICTURE = { maxBytes: 150 * 1024, perDay: 5, perDayAll: 500 } as const;

export const ECONOMY = {
  winPoints: 50,           // PvP match won (owner decision 2026-12-02; was 200 for everyone)
  losePoints: 10,          // PvP match lost
  vrcoinEvery: 50,         // every 50th PvP match ...
  vrcoinBatch: 10,         // ... earns this much Coin
  maxCopies: 3,            // most copies of one card a player can own (= deck limit)
  starterPoints: 500,      // gift on profile creation, so the shop can be tried
  maxPairMatchesPerDay: 3, // the same two players earn from at most 3 matches per Asia/Bangkok day (anti-farming, approved rule)
  maxRewardedPerDay: 10,   // one player is paid for at most this many PvP matches per Asia/Bangkok day, whoever the opponents are (audit ECO-01)
  expPerMatch: 20,         // EXP = matches*20 + wins*30 (derived from pvp_match_players; level = 1 + floor(sqrt(EXP/50)))
  expPerWin: 30,
  minTurnsForReward: 6,    // a match that ends sooner (instant resign) earns nothing: anti-farming
} as const;

/** Guest-profile flood guard. These limits only slow bulk creation; they never change what a profile receives (starterPoints above). */
export const PROFILE_LIMITS = {
  perPeerPer10Min: 100,    // per unforgeable network address (website traffic shares a few Vercel addresses; real traffic is far below this)
  perIpPerHour: 10,        // one network address may open at most this many profiles per hour (shared school/event Wi-Fi fits easily)
  globalPer10Min: 300,     // across all addresses; far above real traffic (21 profiles exist in production), stops scripts that rotate IPs
} as const;

const hash = (k: string) => createHash('sha256').update(k).digest('hex');
type Db = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

export interface Wallet { id: string; name: string; points: number; vrcoin: number; matches: number; matchesToVrcoin: number }

export class Economy {
  constructor(private svc: CardService) {}
  private get db(): any { return this.svc.db; }
  private wallet(r: any): Wallet { return { id: r.id, name: r.name, points: r.points, vrcoin: r.vrcoin, matches: r.pvp_matches, matchesToVrcoin: ECONOMY.vrcoinEvery - (r.pvp_matches % ECONOMY.vrcoinEvery) }; }

  /** Runs a flood-guard query. If migration 021 is not applied yet (table missing, 42P01) the guard is skipped instead of blocking sign-ups; any other error is raised. */
  private async guardSql(sql: string, params: any[] = []) {
    try { return await this.db.query(sql, params); }
    catch (e: any) { if (e?.code === '42P01' && /profile_create_log/.test(String(e.message))) { console.error('profile_create_log missing: apply migration 021 (per-IP profile limit inactive)'); return { rows: [] as any[] }; } throw e; }
  }

  /** @param ip address of the caller when known (edge function / dev server). Without it only the global ceiling applies. */
  async createProfile(name?: string, ip?: string, peer?: string) {
    const ipHash = ip ? hash('vcz-ip:' + ip) : null, peerHash = peer ? 'peer:' + hash('vcz-ip:' + peer) : null;
    const tooMany = new AppError(429, 'สร้างโปรไฟล์ถี่เกินไป โปรดลองใหม่ภายหลัง');
    const recent = Number((await this.db.query(`SELECT count(*)::int AS n FROM players WHERE created_at > now() - interval '10 minutes'`)).rows[0].n);
    if (recent >= PROFILE_LIMITS.globalPer10Min) throw tooMany;
    if (ipHash) {
      const r = await this.guardSql(`SELECT count(*)::int AS n FROM profile_create_log WHERE ip_hash=$1 AND at > now() - interval '1 hour'`, [ipHash]);
      if (Number(r.rows[0]?.n ?? 0) >= PROFILE_LIMITS.perIpPerHour) throw tooMany;
    }
    if (peerHash) {
      const r = await this.guardSql(`SELECT count(*)::int AS n FROM profile_create_log WHERE ip_hash=$1 AND at > now() - interval '10 minutes'`, [peerHash]);
      if (Number(r.rows[0]?.n ?? 0) >= PROFILE_LIMITS.perPeerPer10Min) throw tooMany;
    }
    const key = randomBytes(24).toString('hex'), nm = String(name ?? '').trim().slice(0, 24) || 'ผู้เล่น';
    const out = await this.db.transaction(async (tx: Db) => {
      // accounts made while the arena is open own only what they are given or draw
      const r = (await tx.query(`INSERT INTO players(key_hash,name,points,free_base) VALUES ($1,$2,$3,NOT EXISTS(SELECT 1 FROM feature_flags WHERE key='arena' AND enabled)) RETURNING *`, [hash(key), nm, ECONOMY.starterPoints])).rows[0];
      if (ECONOMY.starterPoints) await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,ref) VALUES ($1,'starter',$2,'welcome')`, [r.id, ECONOMY.starterPoints]);
      return { key, ...this.wallet(r) };
    });
    if (peerHash) await this.guardSql(`INSERT INTO profile_create_log(ip_hash) VALUES ($1)`, [peerHash]);
    if (ipHash) {
      await this.guardSql(`INSERT INTO profile_create_log(ip_hash) VALUES ($1)`, [ipHash]);
      await this.guardSql(`DELETE FROM profile_create_log WHERE at < now() - interval '1 day'`);
    }
    return out;
  }

  /** Resolves a profile key. null/empty = guest (undefined); a key that matches nobody is an error so a stale key is noticed. */
  async resolve(key: string | undefined | null, db: Db = this.db): Promise<string | null> {
    if (!key) return null;
    const r = (await db.query(`SELECT id, banned_at FROM players WHERE key_hash=$1`, [hash(key)])).rows[0];
    if (!r) throw new AppError(401, 'ไม่พบโปรไฟล์ผู้เล่น (คีย์ไม่ถูกต้อง)');
    if (r.banned_at) throw new AppError(403, 'บัญชีนี้ถูกระงับ ติดต่อทีมงาน VAreCrazy');
    return r.id;
  }
  /** Public wrapper: the profile id for this key, or a 401 when there is no profile. */
  async resolveRequired(key: string | undefined | null) { return this.need(key); }
  private async need(key: string | undefined | null) { const id = await this.resolve(key); if (!id) throw new AppError(401, 'ต้องมีโปรไฟล์ผู้เล่นก่อน'); return id; }

  async inventory(playerId: string, db: Db = this.db): Promise<Map<string, number>> {
    // Bot accounts may play any card (their decks are chosen by the server).
    if ((await db.query(`SELECT 1 FROM players WHERE id=$1 AND is_bot`, [playerId])).rows[0])
      return new Map((await db.query(`SELECT character_id id FROM cards`)).rows.map((r: any) => [r.id as string, ECONOMY.maxCopies]));
    // Beta tester (joined through the beta link while the switch is ON): every published card, max copies. Switching the beta off restores the real inventory.
    if ((await db.query(`SELECT 1 FROM players p JOIN beta_access b ON b.id=1 WHERE p.id=$1 AND p.beta AND b.enabled`, [playerId])).rows[0])
      return new Map((await db.query(`SELECT character_id id FROM cards WHERE status='published'`)).rows.map((r: any) => [r.id as string, ECONOMY.maxCopies]));
    return new Map((await db.query(`SELECT card_id, qty FROM player_cards WHERE player_id=$1`, [playerId])).rows.map((r: any) => [r.card_id as string, r.qty as number]));
  }

  /** Whether the account has the free starter cards (accounts made before the arena do). Bots and beta testers always do. */
  async freeBase(playerId: string, db: Db = this.db): Promise<boolean> {
    return (await db.query(`SELECT free_base OR is_bot OR beta AS f FROM players WHERE id=$1`, [playerId])).rows[0]?.f !== false;
  }

  /** The war modes (full-rules PvP, Story, tournaments) open when the account passed the exam or said it is ready (owner 2026-12-29: checked here, not only on the screen).
   *  Accounts from before the arena, beta testers and bots are always in. While the arena is on, playing without an account is no way around it. */
  async needWar(playerId: string | null): Promise<void> {
    const r = (await this.db.query(`SELECT EXISTS(SELECT 1 FROM feature_flags WHERE key='arena' AND enabled) AS on, (SELECT free_base OR war_ready OR is_bot OR beta FROM players WHERE id=$1) AS ok`, [playerId])).rows[0];
    if (!r.on || r.ok) return;
    if (!playerId) throw new AppError(401, 'ต้องมีโปรไฟล์ผู้เล่นก่อน ลองโหลดหน้าเกมใหม่');
    throw new AppError(403, 'โหมดนี้ใช้กติกาสมรภูมิ ต้องสอบเข้าสมรภูมิก่อน หรือกด "ฉันพร้อมแล้ว" ในหน้าสอบ');
  }

  /** Card ids an account still in the arena may draw (only what it can use there, owner 2026-12-29); null = no limit. */
  private async drawLimit(playerId: string, db: Db = this.db): Promise<Set<string> | null> {
    if (!(await db.query(`SELECT 1 FROM players WHERE id=$1 AND NOT free_base AND NOT war_ready AND NOT is_bot AND NOT beta`, [playerId])).rows[0]) return null;
    const rows = (await db.query(`SELECT character_id id, card_type type, level, support, rules_text text FROM cards WHERE status='published'`)).rows as any[];
    return new Set(rows.filter(arenaUsable).map(r => r.id as string));
  }

  async me(key: string | undefined) {
    const id = await this.need(key);
    const row = (await this.db.query(`SELECT * FROM players WHERE id=$1`, [id])).rows[0], w = this.wallet(row);
    return { ...w, freeBase: row.free_base !== false, warReady: !!row.war_ready || row.free_base !== false, avatar: await this.avatarOf(row.avatar_id), inventory: Object.fromEntries(await this.inventory(id)), rules: { winPoints: ECONOMY.winPoints, losePoints: ECONOMY.losePoints, vrcoinEvery: ECONOMY.vrcoinEvery, vrcoinBatch: ECONOMY.vrcoinBatch, maxCopies: ECONOMY.maxCopies },
      trophies: await this.trophies(id) };
  }

  /** Tournaments the player won (place 1), newest first, at most 10. Names only: no ids of other players. */
  private async trophies(id: string): Promise<{ tournamentId: string; name: string; place: 1 }[]> {
    const rows = (await this.db.query<any>(`SELECT p.tournament_id, t.name FROM tournament_prizes p JOIN tournaments t ON t.id=p.tournament_id WHERE p.player_id=$1 AND p.place=1 AND t.kind='official' ORDER BY p.paid_at DESC, t.created_at DESC LIMIT 10`, [id])).rows;
    return rows.map(r => ({ tournamentId: r.tournament_id as string, name: r.name as string, place: 1 as const }));
  }

  /** Level/EXP (derived from finished PvP matches) + today's missions with claim state. */
  async progress(key: string | undefined) {
    const id = await this.need(key);
    const t = (await this.db.query(`SELECT count(*)::int total, count(*) FILTER (WHERE is_winner)::int wins FROM pvp_match_players WHERE player_id=$1`, [id])).rows[0];
    const d = (await this.db.query(`SELECT count(*)::int played, count(*) FILTER (WHERE p.is_winner)::int wins, (now() AT TIME ZONE 'Asia/Bangkok')::date::text AS day
      FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id WHERE p.player_id=$1 AND p.reward_points>0 AND (m.ended_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [id])).rows[0];
    const claimed = new Set((await this.db.query(`SELECT mission FROM mission_claims WHERE player_id=$1 AND claim_day=(now() AT TIME ZONE 'Asia/Bangkok')::date`, [id])).rows.map((r: any) => r.mission));
    return { ...levelOf(t.total * ECONOMY.expPerMatch + t.wins * ECONOMY.expPerWin), day: d.day,
      missions: MISSIONS.map(m => { const n = m.kind === 'played' ? d.played : d.wins; return { id: m.id, title: m.th, goal: m.goal, progress: Math.min(n, m.goal), points: m.points, done: n >= m.goal, claimed: claimed.has(m.id) }; }) };
  }

  async claimMission(key: string | undefined, missionId: unknown) {
    const id = await this.need(key), def = MISSIONS.find(m => m.id === missionId);
    if (!def) throw new AppError(400, 'ไม่พบภารกิจนี้');
    const pr = await this.progress(key), mi = pr.missions.find(m => m.id === def.id)!;
    if (!mi.done) throw new AppError(409, 'ภารกิจยังไม่สำเร็จ');
    return this.db.transaction(async (tx: any) => {
      const ins = await tx.query(`INSERT INTO mission_claims(player_id,claim_day,mission) VALUES ($1,(now() AT TIME ZONE 'Asia/Bangkok')::date,$2) ON CONFLICT DO NOTHING RETURNING mission`, [id, def.id]);
      if (!ins.rows.length) throw new AppError(409, 'รับรางวัลภารกิจนี้ไปแล้ววันนี้');
      await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [id, def.points]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'mission',$2,0,$3)`, [id, def.points, def.id]);
      return { ok: true, points: def.points };
    });
  }

  /** 7-day login bonus state. `next` = which day (1..7) a claim today would be, null when already claimed today. */
  async loginBonus(key: string | undefined) {
    const id = await this.need(key), r = (await this.db.query(`SELECT login_streak, login_day::text AS login_day, (now() AT TIME ZONE 'Asia/Bangkok')::date::text AS today, ((now() AT TIME ZONE 'Asia/Bangkok')::date - 1)::text AS yday FROM players WHERE id=$1`, [id])).rows[0];
    const claimedToday = r.login_day === r.today, streak = r.login_day === r.today || r.login_day === r.yday ? r.login_streak : 0;
    const next = claimedToday ? null : (streak >= 7 ? 1 : streak + 1);
    return { rewards: [...LOGIN_REWARDS], streak: claimedToday ? streak : (streak >= 7 ? 0 : streak), claimedToday, next, nextPoints: next ? LOGIN_REWARDS[next - 1] : null };
  }
  async claimLogin(key: string | undefined) {
    const id = await this.need(key);
    return this.db.transaction(async (tx: any) => {
      const r = (await tx.query(`SELECT login_streak, login_day::text AS login_day, (now() AT TIME ZONE 'Asia/Bangkok')::date::text AS today, ((now() AT TIME ZONE 'Asia/Bangkok')::date - 1)::text AS yday FROM players WHERE id=$1 FOR UPDATE`, [id])).rows[0];
      if (r.login_day === r.today) throw new AppError(409, 'วันนี้รับของล็อกอินไปแล้ว');
      const prev = r.login_day === r.yday ? r.login_streak : 0, day = prev >= 7 ? 1 : prev + 1, pts = LOGIN_REWARDS[day - 1];
      await tx.query(`UPDATE players SET points=points+$2, login_streak=$3, login_day=(now() AT TIME ZONE 'Asia/Bangkok')::date WHERE id=$1`, [id, pts, day]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'login',$2,0,$3)`, [id, pts, 'day' + day]);
      return { ok: true, day, points: pts };
    });
  }

  /** One-time welcome win reward (owner 2026-12-18). The bot game is played in the browser, so the server cannot see it: the claim is capped at ONE per profile (ledger kind 'first_win'), which is also the most a client could ever gain from lying. */
  async claimFirstWin(key: string | undefined) {
    const id = await this.need(key);
    return this.db.transaction(async (tx: any) => {
      await tx.query(`SELECT 1 FROM players WHERE id=$1 FOR UPDATE`, [id]);
      if ((await tx.query(`SELECT 1 FROM economy_ledger WHERE player_id=$1 AND kind='first_win' LIMIT 1`, [id])).rows.length) throw new AppError(409, 'รับรางวัลชนะเกมแรกไปแล้ว');
      await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [id, FIRST_WIN_POINTS]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'first_win',$2,0,'first_win')`, [id, FIRST_WIN_POINTS]);
      return { ok: true, points: FIRST_WIN_POINTS };
    });
  }

  /** Monthly ranked season (Asia/Bangkok calendar month). Tier = PvP wins this month among matches that paid the normal reward. */
  private async seasonWins(db: Db, playerId: string, season: string) {
    const r = (await db.query(`SELECT count(*) FILTER (WHERE p.is_winner)::int wins FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id
      WHERE p.player_id=$1 AND p.reward_points>0 AND to_char(m.ended_at AT TIME ZONE 'Asia/Bangkok','YYYY-MM')=$2`, [playerId, season])).rows[0];
    return Number(r?.wins ?? 0);
  }
  private async seasonV2(db: Db) { return !!(await db.query<any>(`SELECT enabled FROM feature_flags WHERE key='season_rewards'`)).rows[0]?.enabled; }
  /** One rare-tier card for the top season tier: prefers a card the player can still gain; a duplicate pays the Point refund instead. */
  private async grantSeasonCard(tx: Db, pid: string, season: string) {
    const inv = await this.inventory(pid, tx), fb = await this.freeBase(pid, tx), pool: any[] = (await tx.query(DRAW_POOL_SQL)).rows.filter((x: any) => x.tier === 'rare');
    if (!pool.length) return null;
    const under = pool.filter(c => (inv.get(c.id) ?? 0) < copyCap(c.type, c.free && fb)), ok = under.length ? under : pool, c = ok[randomInt(ok.length)];
    const have = inv.get(c.id) ?? 0, dup = have >= copyCap(c.type, c.free && fb), refund = dup ? DUP_REFUND.rare : 0;
    if (dup) { await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [pid, refund]); await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'draw_refund',$2,0,$3)`, [pid, refund, c.id]); }
    else await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, c.id]);
    await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'season_card',0,0,$2)`, [pid, c.id + '@' + season]);
    return { id: c.id, name: c.name, tier: c.tier, dup, refund };
  }
  async season(key: string | undefined) {
    const id = await this.need(key);
    const k = (await this.db.query(`SELECT to_char(now() AT TIME ZONE 'Asia/Bangkok','YYYY-MM') cur, to_char(date_trunc('month', now() AT TIME ZONE 'Asia/Bangkok') - interval '1 month','YYYY-MM') prev,
      to_char(((date_trunc('month', now() AT TIME ZONE 'Asia/Bangkok') + interval '1 month') AT TIME ZONE 'Asia/Bangkok') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') ends`)).rows[0];
    const wins = await this.seasonWins(this.db, id, k.cur), pw = await this.seasonWins(this.db, id, k.prev), pt = seasonTier(pw);
    const claimed = !!(await this.db.query(`SELECT 1 FROM economy_ledger WHERE player_id=$1 AND kind='season' AND ref=$2 LIMIT 1`, [id, k.prev])).rows.length;
    const total = Number((await this.db.query(`SELECT count(*)::int n FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id WHERE p.player_id=$1 AND p.reward_points>0 AND to_char(m.ended_at AT TIME ZONE 'Asia/Bangkok','YYYY-MM')=$2`, [id, k.prev])).rows[0].n);
    const v2 = await this.seasonV2(this.db), played = v2 ? Number((await this.db.query(`SELECT count(*)::int n FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id WHERE p.player_id=$1 AND p.reward_points>0 AND to_char(m.ended_at AT TIME ZONE 'Asia/Bangkok','YYYY-MM')=$2`, [id, k.cur])).rows[0].n) : 0;
    return { season: k.cur, endsAt: k.ends, wins, tier: seasonTier(wins), tiers: SEASON_TIERS.map(t => ({ min: t.min, name: t.name, reward: t.reward })),
      v2: v2 ? { minMatches: SEASON_V2.minMatches, played, topCard: SEASON_TIERS[SEASON_TIERS.length - 1].name } : null,
      prev: { season: k.prev, wins: pw, tier: pt, reward: total > 0 ? pt.reward : 0, claimed, claimable: total > 0 && !claimed && (!v2 || total >= SEASON_V2.minMatches), matches: total, card: v2 && pt.index === SEASON_TIERS.length - 1 } };
  }
  /** Pays the PREVIOUS season's tier reward once per player and season. Needs at least one rewarded PvP match in that season. */
  async claimSeason(key: string | undefined) {
    const id = await this.need(key);
    return this.db.transaction(async (tx: any) => {
      await tx.query(`SELECT 1 FROM players WHERE id=$1 FOR UPDATE`, [id]);
      const prev = (await tx.query(`SELECT to_char(date_trunc('month', now() AT TIME ZONE 'Asia/Bangkok') - interval '1 month','YYYY-MM') prev`)).rows[0].prev as string;
      const played = Number((await tx.query(`SELECT count(*)::int n FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id WHERE p.player_id=$1 AND p.reward_points>0 AND to_char(m.ended_at AT TIME ZONE 'Asia/Bangkok','YYYY-MM')=$2`, [id, prev])).rows[0].n);
      if (!played) throw new AppError(409, 'ฤดูกาลที่แล้วคุณไม่ได้เล่น PvP ที่นับอันดับ');
      if ((await tx.query(`SELECT 1 FROM economy_ledger WHERE player_id=$1 AND kind='season' AND ref=$2 LIMIT 1`, [id, prev])).rows.length) throw new AppError(409, 'รับรางวัลฤดูกาลนี้ไปแล้ว');
      const v2 = await this.seasonV2(tx);
      if (v2 && played < SEASON_V2.minMatches) throw new AppError(409, `ต้องเล่น PvP ที่นับอันดับอย่างน้อย ${SEASON_V2.minMatches} แมตช์ในฤดูกาลนั้น (คุณเล่นไป ${played})`);
      const t = seasonTier(await this.seasonWins(tx, id, prev));
      await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [id, t.reward]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'season',$2,0,$3)`, [id, t.reward, prev]);
      const card = v2 && t.index === SEASON_TIERS.length - 1 ? await this.grantSeasonCard(tx, id, prev) : null;
      return { ok: true, season: prev, tier: t.name, points: t.reward, ...(card ? { card } : {}) };
    });
  }

  async prices() { return (await this.db.query(`SELECT level, currency, price FROM shop_prices ORDER BY level`)).rows; }

  /** Cards on sale: every character above Lv.15 the game plays with (never a card that was not published yet), with its price (null = not for sale yet) and how many the player owns. */
  async shop(key?: string) {
    const id = key ? await this.resolve(key) : null, inv = id ? await this.inventory(id) : new Map<string, number>();
    const pr = new Map((await this.prices()).map((p: any) => [p.level, p]));
    const rows = (await this.db.query(`SELECT character_id id, name, level, card_type, shop_price_points sp, (support IS NOT NULL OR card_type IN ('evolution','fusion')) sig FROM ${LIVE_CARDS} c WHERE ((card_type='character' AND level>15) OR ((support IS NOT NULL OR card_type IN ('evolution','fusion')) AND shop_price_points IS NOT NULL AND status='published')) ORDER BY sig, level, character_id`)).rows;
    return { items: rows.map((c: any) => { const p: any = c.sig ? { currency: 'points', price: c.sp } : pr.get(c.level); return { id: c.id, name: c.name, level: c.level, type: c.card_type, price: p ? { currency: p.currency, amount: p.price } : null, owned: inv.get(c.id) ?? 0, ...(c.card_type === 'evolution' || c.card_type === 'fusion' ? { cap: FREE_EXTRA } : {}) }; }), maxCopies: ECONOMY.maxCopies };
  }

  async buy(key: string | undefined, cardId: unknown) {
    const pid = await this.need(key);
    if (typeof cardId !== 'string') throw new AppError(400, 'ไม่ระบุการ์ด');
    return this.db.transaction(async (tx: Db) => {
      const c = (await tx.query(`SELECT character_id id, name, level, shop_price_points sp, (support IS NOT NULL OR card_type IN ('evolution','fusion')) sig FROM ${LIVE_CARDS} c WHERE character_id=$1 AND ((card_type='character' AND level>15) OR ((support IS NOT NULL OR card_type IN ('evolution','fusion')) AND shop_price_points IS NOT NULL AND status='published'))`, [cardId])).rows[0];
      if (!c) throw new AppError(404, 'ไม่พบการ์ดนี้ในร้านค้า');
      const pr = c.sig ? { currency: 'points', price: c.sp } : (await tx.query(`SELECT currency, price FROM shop_prices WHERE level=$1`, [c.level])).rows[0];
      if (!pr) throw new AppError(409, `การ์ดเลเวล ${c.level} ยังไม่เปิดขาย`);
      const p = (await tx.query(`SELECT * FROM players WHERE id=$1 FOR UPDATE`, [pid])).rows[0];
      const have = (await tx.query(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [pid, cardId])).rows[0]?.qty ?? 0;
      const capB = (await tx.query(`SELECT card_type FROM cards WHERE character_id=$1`, [cardId])).rows[0]?.card_type; const maxB = capB === 'evolution' || capB === 'fusion' ? FREE_EXTRA : ECONOMY.maxCopies;
      if (have >= maxB) throw new AppError(409, `มี ${c.name} ครบ ${maxB} ใบแล้ว`);
      if (p[pr.currency] < pr.price) throw new AppError(402, pr.currency === 'points' ? `Point ไม่พอ (ต้องการ ${pr.price} มี ${p.points})` : `Coin ไม่พอ (ต้องการ ${pr.price} มี ${p.vrcoin})`);
      await tx.query(`UPDATE players SET ${pr.currency}=${pr.currency}-$2 WHERE id=$1`, [pid, pr.price]);
      await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, cardId]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'buy',$2,$3,$4)`, [pid, pr.currency === 'points' ? -pr.price : 0, pr.currency === 'vrcoin' ? -pr.price : 0, cardId]);
      return { ok: true, card: c.id, owned: have + 1, spent: { currency: pr.currency, amount: pr.price } };
    });
  }

  /** Random draw (owner 2026-12-08): Point -> a random Spell/Trap or Lv.15 character from the pool (cards.in_draw). Price = game_rules.draw_price {"points":N}. */
  async drawPrice(db: Db = this.db): Promise<number> {
    const raw = (await db.query(`SELECT value FROM game_rules WHERE key='draw_price'`)).rows[0]?.value, v = typeof raw === 'string' ? JSON.parse(raw) : raw, x = Number(v?.points);
    return Number.isInteger(x) && x >= 1 && x <= 100000 ? x : 100;
  }
  async drawRates(db: Db = this.db): Promise<Record<DrawTier, number>> {
    const raw = (await db.query(`SELECT value FROM game_rules WHERE key='draw_rates'`)).rows[0]?.value, v = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const r: any = {}; let sum = 0;
    for (const t of DRAW_TIERS) { const x = Number(v?.[t]); if (!Number.isFinite(x) || x < 0) return { ...DRAW_RATES }; r[t] = x; sum += x; }
    return sum > 0 ? r : { ...DRAW_RATES };
  }
  async drawInfo(key?: string) {
    const id = key ? await this.resolve(key) : null, inv = id ? await this.inventory(id) : new Map<string, number>();
    const only = id ? await this.drawLimit(id) : null, rows = (await this.db.query(DRAW_POOL_SQL)).rows.filter((c: any) => !only || only.has(c.id)), fb = id ? await this.freeBase(id) : true;
    const pr = id ? (await this.db.query(`SELECT draw_pity, draw_rare_pity FROM players WHERE id=$1`, [id])).rows[0] : null, pity = pr?.draw_pity ?? 0, rarePity = pr?.draw_rare_pity ?? 0;
    const freeAvailable = id ? (await this.db.query(`SELECT free_draw_day IS DISTINCT FROM (now() AT TIME ZONE 'Asia/Bangkok')::date AS ok FROM players WHERE id=$1`, [id])).rows[0]?.ok === true : false;
    return { price: await this.drawPrice(), pity, pityAt: PITY_AT, rarePity, rarePityAt: RARE_PITY_AT, freeAvailable, maxCopies: ECONOMY.maxCopies, pool: rows.map((c: any) => ({ id: c.id, name: c.name, type: c.type, tier: c.tier, pack: c.pack ?? null, owned: inv.get(c.id) ?? 0, cap: copyCap(c.type, c.free && fb) })), packs: Object.entries(PACKS_SRV).map(([id, v]) => ({ id, coin: v.coin, count: v.count, points: v.points })) };
  }
  /** times = 1 or 10. A card the player already holds at its cap is not added again: its Point refund (DUP_REFUND) is paid instead. */
  async draw(key: string | undefined, times: unknown, free?: unknown, pack?: unknown, pay?: unknown) {
    const pk = typeof pack === 'string' && pack ? pack : null, pdef = pk ? PACKS_SRV[pk] : null;
    if (pk && !pdef) throw new AppError(400, 'ไม่พบแพ็กนี้');
    const byPoint = !!pdef && pay === 'point', coinCost = pdef && !byPoint ? pdef.coin : 0;   // single card from the pack for Point, or the whole pack for Coin
    const pid = await this.need(key), n = pdef ? (byPoint ? 1 : pdef.count) : times === 10 ? 10 : times === 1 || times == null ? 1 : 0, useFree = free === true && !pk;
    if (!n) throw new AppError(400, 'สุ่มได้ครั้งละ 1 หรือ 10 ใบ');
    if (useFree && n !== 1) throw new AppError(400, 'สุ่มฟรีได้ครั้งละ 1 ใบ');
    return this.db.transaction(async (tx: Db) => {
      const p = (await tx.query(`SELECT *, free_draw_day IS DISTINCT FROM (now() AT TIME ZONE 'Asia/Bangkok')::date AS free_ok FROM players WHERE id=$1 FOR UPDATE`, [pid])).rows[0];
      if (useFree && !p.free_ok) throw new AppError(409, 'วันนี้สุ่มฟรีไปแล้ว');
      const price = byPoint ? pdef!.points : useFree || pdef ? 0 : await this.drawPrice(tx);
      if (pdef && !byPoint && p.vrcoin < pdef.coin) throw new AppError(402, `Coin ไม่พอ (ต้องการ ${pdef.coin} มี ${p.vrcoin})`);
      if (p.points < price * n) throw new AppError(402, `Point ไม่พอ (ต้องการ ${price * n} มี ${p.points})`);
      const only = await this.drawLimit(pid, tx);
      const pool: { id: string; name: string; type: string; tier: string; pack?: string }[] = (await tx.query(DRAW_POOL_SQL)).rows.filter((c: any) => (!pk || c.pack === pk) && (!only || only.has(c.id)));
      const fb = await this.freeBase(pid, tx), inv = await this.inventory(pid, tx), got: { id: string; name: string; type: string; tier: string; owned: number; dup?: boolean; refund?: number }[] = []; let pity: number = p.draw_pity ?? 0, rarePity: number = p.draw_rare_pity ?? 0, refunded = 0; const rates = await this.drawRates(tx);
      for (let i = 0; i < n; i++) {
        const ok = pool;
        if (!ok.length) throw new AppError(409, 'ยังไม่มีการ์ดในพูลสุ่ม');
        const epicUp = ok.filter(c => c.tier === 'epic' || c.tier === 'legendary'), forced = pity >= PITY_AT - 1 && epicUp.length > 0;
        const pick = (tiers: readonly DrawTier[]): DrawTier => weightedTier(rates, tiers.filter(t => ok.some(c => c.tier === t)), randomInt(1_000_000) / 1_000_000);
        let from = ok;
        const rareUp = ok.filter(c => c.tier === 'rare' || c.tier === 'epic' || c.tier === 'legendary');
        if (pdef && !byPoint && i === n - 1 && !got.some(g => ['rare', 'epic', 'legendary'].includes(g.tier)) && rareUp.length) from = rareUp;   // one rare-or-better per pack
        else if (forced && !pdef) from = epicUp.filter(c => c.tier === pick(['epic', 'legendary']));
        else if (!pdef && rarePity >= RARE_PITY_AT - 1 && rareUp.length) { const want = pick(['rare', 'epic', 'legendary']); from = rareUp.filter(c => c.tier === want); }
        else { const want = pick(DRAW_TIERS), t = ok.filter(c => c.tier === want); if (t.length) from = t; }
        const c = from[randomInt(from.length)]; if (!pdef) { pity = c.tier === 'epic' || c.tier === 'legendary' ? 0 : pity + 1; rarePity = c.tier === 'common' || c.tier === 'uncommon' ? rarePity + 1 : 0; }
        const have = inv.get(c.id) ?? 0;
        await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,$4,$2,0,$3)`, [pid, -price, c.id, pdef ? 'pack_card' : useFree ? 'draw_free' : 'draw']);
        if (have >= copyCap(c.type, (c as any).free && fb)) {   // already at the cap: no card, Point back instead
          const refund = DUP_REFUND[c.tier] ?? DUP_REFUND.common; refunded += refund;
          await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'draw_refund',$2,0,$3)`, [pid, refund, c.id]);
          got.push({ ...c, owned: have, dup: true, refund });
          continue;
        }
        const owned = have + 1; inv.set(c.id, owned);
        await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, c.id]);
        got.push({ ...c, owned });
      }
      if (pdef && !byPoint) await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'pack',0,$2,$3)`, [pid, -pdef.coin, pk]);
      const spent = price * got.length; await tx.query(`UPDATE players SET vrcoin=vrcoin-${coinCost}, points=points-$2+$4, draw_pity=$3, draw_rare_pity=$5${useFree ? `, free_draw_day=(now() AT TIME ZONE 'Asia/Bangkok')::date` : ''} WHERE id=$1`, [pid, spent, pity, refunded, rarePity]);
      return { ok: true, cards: got, spent, refunded, points: p.points - spent + refunded, pity, pityAt: PITY_AT, rarePity, rarePityAt: RARE_PITY_AT, ...(pdef ? { pack: pk, coinSpent: coinCost, vrcoin: p.vrcoin - coinCost } : {}) };
    });
  }

  /** Pays out a finished PvP match to the seats that have a profile. Call once per match, inside the room's transaction. */
  async award(tx: Db, playerIds: (string | null)[], ref: string, winnerSeat: number | null = null) {
    const out: ({ points: number; vrcoin: number; matches: number } | null)[] = [];
    for (const [seat, pid] of playerIds.entries()) {
      if (!pid) { out.push(null); continue; }
      const pts = seat === winnerSeat ? ECONOMY.winPoints : ECONOMY.losePoints;
      const p = (await tx.query(`UPDATE players SET points=points+$2, pvp_matches=pvp_matches+1 WHERE id=$1 RETURNING pvp_matches`, [pid, pts])).rows[0];
      if (!p) { out.push(null); continue; }
      const bonus = p.pvp_matches % ECONOMY.vrcoinEvery === 0 ? ECONOMY.vrcoinBatch : 0;
      if (bonus) await tx.query(`UPDATE players SET vrcoin=vrcoin+$2 WHERE id=$1`, [pid, bonus]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'match',$2,$3,$4)`, [pid, pts, bonus, ref]);
      out.push({ points: pts, vrcoin: bonus, matches: p.pvp_matches });
    }
    return out;
  }

  // ---- player data (read-only history + rename; Phase 2) ----
  /** Renames the caller's profile. Name only: never touches wallet, cards or ledger. */
  async rename(key: string | undefined, name: unknown) {
    const id = await this.need(key), nm = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!nm) throw new AppError(400, 'ชื่อห้ามว่าง');
    await this.db.query(`UPDATE players SET name=$2 WHERE id=$1`, [id, nm]);
    return { ok: true, name: nm };
  }

  // ---- avatars (picture only; a player's avatar is public to the people in the same room, nothing else about them is) ----
  private async avatarOf(avatarId: string | null | undefined) {
    if (!avatarId) return null;
    const r = (await this.db.query(`SELECT a.id, a.label, COALESCE(um.storage_path, cm.storage_path) path FROM avatars a
      LEFT JOIN media_assets um ON um.id=a.media_id LEFT JOIN cards c ON c.character_id=a.card_id LEFT JOIN media_assets cm ON cm.id=c.media_id
      WHERE a.id=$1::uuid AND a.active`, [avatarId])).rows[0];
    return r?.path ? { id: r.id as string, label: r.label as string, path: '/' + r.path } : null;
  }
  /** Gallery the player chooses from (active avatars only). Public: avatars are not secret. */
  /** Public: the active site images, path + display text + link only (no ids). */
  async siteImages() {
    const rows = (await this.db.query<any>(`SELECT s.slot, s.title, s.subtitle, s.link, m.storage_path path FROM site_images s JOIN media_assets m ON m.id=s.media_id WHERE s.active`)).rows;
    const o: Record<string, { path: string; title: string; subtitle: string; link: string }> = {};
    for (const r of rows) o[r.slot] = { path: '/' + r.path, title: r.title, subtitle: r.subtitle, link: r.link };
    return { items: o };
  }
  async avatars() {
    const rows = (await this.db.query(`SELECT a.id, a.label, COALESCE(um.storage_path, cm.storage_path) path FROM avatars a
      LEFT JOIN media_assets um ON um.id=a.media_id LEFT JOIN cards c ON c.character_id=a.card_id AND c.status='published' LEFT JOIN media_assets cm ON cm.id=c.media_id
      WHERE a.active AND a.owner_player_id IS NULL ORDER BY a.sort_order, a.label`)).rows;
    return { items: rows.filter((r: any) => r.path).map((r: any) => ({ id: r.id, label: r.label, path: '/' + r.path })) };
  }
  /** Chooses the caller's avatar (null = default). Only an id from the active gallery is accepted; touches nothing else on the profile. */
  async setAvatar(key: string | undefined, avatarId: unknown) {
    const id = await this.need(key);
    if (avatarId === null || avatarId === undefined || avatarId === '') { await this.db.query(`UPDATE players SET avatar_id=NULL WHERE id=$1`, [id]); return { ok: true, avatar: null }; }
    const aid = String(avatarId);
    if (!/^[0-9a-f-]{36}$/i.test(aid)) throw new AppError(400, 'อวาตาร์ไม่ถูกต้อง');
    const other = (await this.db.query(`SELECT 1 FROM avatars WHERE id=$1::uuid AND owner_player_id IS NOT NULL AND owner_player_id<>$2`, [aid, id])).rows.length;
    const av = other ? null : await this.avatarOf(aid);
    if (!av) throw new AppError(404, 'ไม่พบอวาตาร์นี้');
    await this.db.query(`UPDATE players SET avatar_id=$2::uuid WHERE id=$1`, [id, aid]);
    return { ok: true, avatar: av };
  }
  /** The caller's own picture (base64 of a JPG/PNG/WEBP). One per player: a new one replaces the old file. The type comes from the file's bytes, never from the client. */
  async uploadPicture(key: string | undefined, data: unknown) {
    const id = await this.need(key);
    if (typeof data !== 'string' || !data) throw new AppError(400, 'ไม่พบไฟล์รูป');
    const tooBig = new AppError(413, 'รูปใหญ่เกินไป');
    if (data.length > PICTURE.maxBytes * 2) throw tooBig;
    const bytes = Buffer.from(data, 'base64');
    if (bytes.length > PICTURE.maxBytes) throw tooBig;
    const real = CardService.sniffImage(bytes);
    if (!real) throw new AppError(400, 'ไฟล์ไม่ใช่รูป JPG/PNG/WEBP');
    const today = `(now() AT TIME ZONE 'Asia/Bangkok')::date`;
    const mine = (await this.db.query(`SELECT CASE WHEN changed_day=${today} THEN changes ELSE 0 END n FROM avatars WHERE owner_player_id=$1`, [id])).rows[0];
    const all = Number((await this.db.query(`SELECT COALESCE(sum(changes),0)::int n FROM avatars WHERE changed_day=${today}`)).rows[0].n);
    if ((mine?.n ?? 0) >= PICTURE.perDay || all >= PICTURE.perDayAll) throw new AppError(429, 'วันนี้เปลี่ยนรูปครบจำนวนแล้ว ลองใหม่พรุ่งนี้');
    const path = `media/player-${randomBytes(12).toString('hex')}.${real.ext}`;
    await this.svc.storeFile(path, bytes, real.mime);
    const out = await this.db.transaction(async (tx: any) => {
      const m = (await tx.query(`INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ($1,$2,'art_only') RETURNING id`, [path, real.mime])).rows[0].id;
      const old = (await tx.query(`SELECT a.media_id, m.storage_path path FROM avatars a JOIN media_assets m ON m.id=a.media_id WHERE a.owner_player_id=$1 FOR UPDATE OF a`, [id])).rows[0];
      const av = (await tx.query(`INSERT INTO avatars(label, media_id, owner_player_id, changed_day, changes, sort_order) VALUES ('รูปผู้เล่น', $2, $1, ${today}, 1, 9999)
        ON CONFLICT (owner_player_id) WHERE owner_player_id IS NOT NULL DO UPDATE SET media_id=$2, active=true,
          changes=CASE WHEN avatars.changed_day=${today} THEN avatars.changes+1 ELSE 1 END, changed_day=${today} RETURNING id`, [id, m])).rows[0].id as string;
      await tx.query(`UPDATE players SET avatar_id=$2::uuid WHERE id=$1`, [id, av]);
      if (old) await tx.query(`DELETE FROM media_assets WHERE id=$1`, [old.media_id]);
      return { id: av, old: (old?.path ?? null) as string | null };
    });
    if (out.old) await this.svc.dropFile(out.old);
    return { ok: true, avatar: { id: out.id, label: 'รูปผู้เล่น', path: '/' + path } };
  }

  /** Avatar image paths for two profile ids (room seats). Returns the path only: never an id, name, key or any other profile data. */
  async avatarPaths(ids: (string | null | undefined)[]): Promise<(string | null)[]> {
    const a = ids[0] ?? null, b = ids[1] ?? null;
    if (!a && !b) return [null, null];
    const rows = (await this.db.query(`SELECT p.id, COALESCE(um.storage_path, cm.storage_path) path FROM players p JOIN avatars a ON a.id=p.avatar_id AND a.active
      LEFT JOIN media_assets um ON um.id=a.media_id LEFT JOIN cards c ON c.character_id=a.card_id LEFT JOIN media_assets cm ON cm.id=c.media_id
      WHERE p.id=$1::uuid OR p.id=$2::uuid`, [a, b])).rows;
    return [a, b].map(id => { const r = id ? rows.find((x: any) => x.id === id) : null; return r?.path ? '/' + r.path : null; });
  }

  /** The caller's own ledger (newest first). kind 'buy' rows carry the card name; nothing here can change a balance. */
  async ledger(key: string | undefined, limit = 50) {
    const id = await this.need(key), n = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 50));
    const rows = (await this.db.query(`SELECT l.id, l.kind, l.points, l.vrcoin, l.ref, l.created_at, c.name card FROM economy_ledger l
      LEFT JOIN cards c ON l.kind='buy' AND c.character_id=l.ref WHERE l.player_id=$1 AND l.kind<>'arena_pvp' ORDER BY l.id DESC LIMIT $2`, [id, n])).rows;
    return { items: rows.map((r: any) => ({ id: Number(r.id), kind: r.kind, points: r.points, vrcoin: r.vrcoin, card: r.card ?? null, at: r.created_at })) };
  }

  /** The caller's finished PvP matches (newest first) + totals. Reads pvp_matches / pvp_match_players only. */
  async matches(key: string | undefined, limit = 30) {
    const id = await this.need(key), n = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 30));
    const rows = (await this.db.query(`SELECT m.ended_at, m.turns, m.end_reason, m.forfeit_seat, p.seat, p.is_winner, p.reward_points, p.reward_vrcoin
      FROM pvp_match_players p JOIN pvp_matches m ON m.id=p.match_id WHERE p.player_id=$1 ORDER BY m.ended_at DESC LIMIT $2`, [id, n])).rows;
    const t = (await this.db.query(`SELECT count(*)::int total, count(*) FILTER (WHERE is_winner)::int wins FROM pvp_match_players WHERE player_id=$1`, [id])).rows[0];
    return { total: t.total, wins: t.wins, losses: t.total - t.wins,
      items: rows.map((r: any) => ({ at: r.ended_at, turns: r.turns, win: !!r.is_winner, reason: r.end_reason, youForfeited: r.forfeit_seat === null || r.forfeit_seat === undefined ? null : r.forfeit_seat === r.seat, points: r.reward_points, vrcoin: r.reward_vrcoin })) };
  }


  /** Public leaderboard. Only matches that paid the normal reward count (so farmed / too-short matches never rank). Shows display name, avatar path, level and win stats only. */
  async ranking(key: string | undefined, limit = 50) {
    const n = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 50)), me = await this.resolve(key);
    const rows = (await this.db.query(`SELECT p.id, p.name, c.total, c.wins, a.total all_total, a.wins all_wins, COALESCE(um.storage_path, cm.storage_path) path
      FROM players p
      JOIN (SELECT player_id, count(*)::int total, count(*) FILTER (WHERE is_winner)::int wins FROM pvp_match_players WHERE reward_points > 0 GROUP BY player_id) c ON c.player_id = p.id
      JOIN (SELECT player_id, count(*)::int total, count(*) FILTER (WHERE is_winner)::int wins FROM pvp_match_players GROUP BY player_id) a ON a.player_id = p.id
      LEFT JOIN avatars av ON av.id = p.avatar_id AND av.active LEFT JOIN media_assets um ON um.id = av.media_id
      LEFT JOIN cards cc ON cc.character_id = av.card_id LEFT JOIN media_assets cm ON cm.id = cc.media_id
      ORDER BY c.wins DESC, (c.wins::float / c.total) DESC, c.total DESC, p.created_at ASC LIMIT 500`)).rows;
    const view = (r: any, i: number) => ({ rank: i + 1, name: String(r.name ?? 'ผู้เล่น'), avatar: r.path ? '/' + r.path : null,
      level: levelOf(r.all_total * ECONOMY.expPerMatch + r.all_wins * ECONOMY.expPerWin).level, wins: r.wins, matches: r.total, winRate: Math.round(r.wins * 1000 / r.total) / 10 });
    const idx = me ? rows.findIndex((r: any) => r.id === me) : -1;
    return { items: rows.slice(0, n).map(view), me: idx >= 0 ? view(rows[idx], idx) : null, total: rows.length };
  }
  /** Public: active events inside their time window (no ids). */
  async events() {
    const rows = (await this.db.query(`SELECT title, body, starts_at, ends_at, kind, image_path, link FROM play_events WHERE active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) ORDER BY sort_order, created_at DESC LIMIT 30`)).rows;
    return { items: rows.map((r: any) => ({ title: r.title, body: r.body, startsAt: r.starts_at ?? null, endsAt: r.ends_at ?? null, kind: r.kind, image: r.image_path || null, link: r.link || null })),
      rewards: { loginWeek: LOGIN_REWARDS.reduce((a: number, b) => a + b, 0), missionsDay: MISSIONS.reduce((a: number, m) => a + m.points, 0), win: ECONOMY.winPoints, lose: ECONOMY.losePoints, minTurns: ECONOMY.minTurnsForReward,
        matchesPerDay: ECONOMY.maxRewardedPerDay, storyWin: POINTS_BY_LEVEL.hard, storyDay: CAMPAIGN.dailyCap, seasonMin: SEASON_TIERS[0].reward, seasonMax: SEASON_TIERS[SEASON_TIERS.length - 1].reward } };
  }


  /** In-game bug / feedback report. Anonymous allowed; limits: 5 per hour per profile, 40 per 10 minutes overall. Text only (no screenshots, no device data). */
  async submitFeedback(key: string | undefined, b: { category?: unknown; message?: unknown; page?: unknown }) {
    const pid = await this.resolve(key), cat = String(b.category ?? 'bug'), msg = String(b.message ?? '').trim().slice(0, 1000), page = String(b.page ?? '').replace(/[^\w./ -]/g, '').slice(0, 40);
    if (!['bug', 'card', 'idea', 'other'].includes(cat)) throw new AppError(400, 'ประเภทไม่ถูกต้อง');
    if (msg.length < 5) throw new AppError(400, 'อธิบายอย่างน้อย 5 ตัวอักษร');
    const tooMany = new AppError(429, 'ส่งถี่เกินไป โปรดลองใหม่ภายหลัง');
    if (Number((await this.db.query(`SELECT count(*)::int n FROM bug_reports WHERE created_at > now() - interval '10 minutes'`)).rows[0].n) >= 40) throw tooMany;
    if (pid && Number((await this.db.query(`SELECT count(*)::int n FROM bug_reports WHERE player_id=$1 AND created_at > now() - interval '1 hour'`, [pid])).rows[0].n) >= 5) throw tooMany;
    await this.db.query(`INSERT INTO bug_reports(player_id, category, message, page) VALUES ($1,$2,$3,$4)`, [pid, cat, msg, page]);
    // Optional Discord notification: the edge entry sets globalThis.__feedbackHook when DISCORD_WEBHOOK_URL is configured. Never blocks or fails the report.
    const hook = (globalThis as any).__feedbackHook as undefined | ((r: { category: string; message: string; page: string; player: string }) => Promise<void>);
    if (hook) {
      try {
        const player = pid ? String((await this.db.query(`SELECT name FROM players WHERE id=$1`, [pid])).rows[0]?.name ?? 'ผู้เล่น') : 'ไม่ล็อกอิน';
        await Promise.race([hook({ category: cat, message: msg, page, player }), new Promise(r => setTimeout(r, 3000))]);
      } catch { /* ignore */ }
    }
    return { ok: true };
  }

  // ---- admin ----
  async adminPlayers() { return (await this.db.query(`SELECT id, name, points, vrcoin, pvp_matches, created_at, banned_at IS NOT NULL banned, (SELECT coalesce(sum(qty),0)::int FROM player_cards c WHERE c.player_id=p.id) cards FROM players p WHERE NOT is_bot ORDER BY created_at DESC LIMIT 200`)).rows; }
  /** Moderation (audit ADM-02): suspend or restore a player, or replace an unacceptable name. Suspending also hides their shared decks and drops their own picture. */
  async adminModerate(playerId: string, b: { banned?: unknown; name?: unknown }) {
    if (!/^[0-9a-f-]{36}$/i.test(playerId)) throw new AppError(404, 'ไม่พบผู้เล่น');
    const name = b.name === undefined ? null : String(b.name).trim().slice(0, 24);
    if (name === '') throw new AppError(400, 'ชื่อห้ามว่าง');
    const r = await this.db.query(`UPDATE players SET name=COALESCE($2, name), banned_at=CASE WHEN $3::text='1' THEN now() WHEN $3::text='0' THEN NULL ELSE banned_at END WHERE id=$1::uuid AND NOT is_bot RETURNING id`,
      [playerId, name, b.banned === undefined ? null : b.banned ? '1' : '0']);
    if (!r.rows.length) throw new AppError(404, 'ไม่พบผู้เล่น');
    if (b.banned) {
      await this.db.query(`UPDATE shared_decks SET status='hidden' WHERE player_id=$1::uuid`, [playerId]);
      await this.db.query(`UPDATE players SET avatar_id=NULL WHERE id=$1::uuid AND avatar_id IN (SELECT id FROM avatars WHERE owner_player_id=$1::uuid)`, [playerId]);
    }
    return { ok: true };
  }
  async adminGrant(playerId: string, points: number, vrcoin: number, note: string) {
    if (!Number.isInteger(points) || !Number.isInteger(vrcoin) || Math.abs(points) > 1e6 || Math.abs(vrcoin) > 1e6) throw new AppError(400, 'จำนวนไม่ถูกต้อง');
    return this.db.transaction(async (tx: Db) => {
      const p = (await tx.query(`SELECT points, vrcoin FROM players WHERE id=$1 FOR UPDATE`, [playerId])).rows[0];
      if (!p) throw new AppError(404, 'ไม่พบผู้เล่น');
      if (p.points + points < 0 || p.vrcoin + vrcoin < 0) throw new AppError(400, 'ยอดคงเหลือติดลบไม่ได้');
      await tx.query(`UPDATE players SET points=points+$2, vrcoin=vrcoin+$3 WHERE id=$1`, [playerId, points, vrcoin]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'admin',$2,$3,$4)`, [playerId, points, vrcoin, String(note ?? '').slice(0, 80)]);
      return { ok: true };
    });
  }
  async adminSetPrice(level: number, currency: string, price: number) {
    if (![40, 70, 99].includes(level) || !['points', 'vrcoin'].includes(currency) || !Number.isInteger(price) || price < 0 || price > 1e7) throw new AppError(400, 'ข้อมูลราคาไม่ถูกต้อง');
    await this.db.query(`INSERT INTO shop_prices(level,currency,price) VALUES ($1,$2,$3) ON CONFLICT (level) DO UPDATE SET currency=$2, price=$3`, [level, currency, price]);
    return { ok: true };
  }
  /** Signature Spell/Trap cards sell at their own per-card price in Points (null = not for sale). */
  async adminSignatures() { return (await this.db.query(`SELECT character_id id, name, card_type, status, shop_price_points price FROM cards WHERE support IS NOT NULL AND status<>'archived' ORDER BY character_id`)).rows; }
  async adminSetSignaturePrice(id: string, price: number | null) {
    if (price !== null && (!Number.isInteger(price) || price < 0 || price > 1e7)) throw new AppError(400, 'ราคาไม่ถูกต้อง');
    const r = await this.db.query(`UPDATE cards SET shop_price_points=$2 WHERE character_id=$1 AND support IS NOT NULL AND status<>'archived' RETURNING character_id`, [id, price]);
    if (!r.rows.length) throw new AppError(404, 'ไม่พบการ์ด Signature นี้');
    return { ok: true };
  }
  async adminRemovePrice(level: number) { await this.db.query(`DELETE FROM shop_prices WHERE level=$1`, [level]); return { ok: true }; }
}
