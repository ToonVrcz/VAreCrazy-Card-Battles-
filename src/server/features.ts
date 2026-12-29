import { CardService, AppError, can } from './service.ts';

/** Feature on/off switches (table feature_flags). Reading is public; only super_admin ('users') can change one. */
export class Features {
  constructor(private svc: CardService) {}
  private get db() { return this.svc.db; }
  async on(key: string): Promise<boolean> { return !!(await this.db.query<any>(`SELECT enabled FROM feature_flags WHERE key=$1`, [key])).rows[0]?.enabled; }
  /** A mode is reachable when its switch is ON, or for a preview header while the separate `preview` flag is ON (default: no row = OFF; audit SEC-06). */
  async open(key: string, header: string | undefined): Promise<boolean> { return (await this.on(key)) || (header === '1' && (await this.on('preview'))); }
  async publicFlags() { return { story: await this.on('story'), tournament: await this.on('tournament'), adventure: await this.on('adventure'), arena: await this.on('arena'), arenaRooms: true }; }
  async setStory(u: any, b: { enabled?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false');
    await this.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('story', $1) ON CONFLICT (key) DO UPDATE SET enabled=$1, updated_at=now()`, [b.enabled]);
    await this.svc.audit(u, 'feature.story', 'story', { enabled: b.enabled }, 'feature');
    return { enabled: b.enabled };
  }
  async storyStatus(u: any) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); return { enabled: await this.on('story') }; }
  async setTournament(u: any, b: { enabled?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false');
    await this.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('tournament', $1) ON CONFLICT (key) DO UPDATE SET enabled=$1, updated_at=now()`, [b.enabled]);
    await this.svc.audit(u, 'feature.tournament', 'tournament', { enabled: b.enabled }, 'feature');
    return { enabled: b.enabled };
  }
  async tournamentStatus(u: any) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); return { enabled: await this.on('tournament') }; }
  async setAdventure(u: any, b: { enabled?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false');
    await this.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('adventure', $1) ON CONFLICT (key) DO UPDATE SET enabled=$1, updated_at=now()`, [b.enabled]);
    await this.svc.audit(u, 'feature.adventure', 'adventure', { enabled: b.enabled }, 'feature');
    return { enabled: b.enabled };
  }
  async adventureStatus(u: any) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); return { enabled: await this.on('adventure') }; }
  async setArena(u: any, b: { enabled?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false');
    await this.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('arena', $1) ON CONFLICT (key) DO UPDATE SET enabled=$1, updated_at=now()`, [b.enabled]);
    await this.svc.audit(u, 'feature.arena', 'arena', { enabled: b.enabled }, 'feature');
    return { enabled: b.enabled };
  }
  /** Switch state plus the bot games started today and in the last 30 days (each one costs server calls). */
  async arenaStatus(u: any) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    const r = (await this.db.query<any>(`SELECT COALESCE(sum(games) FILTER (WHERE day = (now() AT TIME ZONE 'Asia/Bangkok')::date),0)::int today, COALESCE(sum(games),0)::int AS "month" FROM arena_daily WHERE day > (now() AT TIME ZONE 'Asia/Bangkok')::date - 30`)).rows[0];
    return { enabled: await this.on('arena'), today: r.today, month: r.month };
  }
  async setSeasonRewards(u: any, b: { enabled?: unknown }) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false');
    await this.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('season_rewards', $1) ON CONFLICT (key) DO UPDATE SET enabled=$1, updated_at=now()`, [b.enabled]);
    await this.svc.audit(u, 'feature.season_rewards', 'season_rewards', { enabled: b.enabled }, 'feature');
    return { enabled: b.enabled };
  }
  async seasonRewardsStatus(u: any) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); return { enabled: await this.on('season_rewards') }; }
}
