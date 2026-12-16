// Story Mode payout rules, kept apart from campaign.ts / campaign-settle.ts so both can import them without a cycle.
export const CAMPAIGN = { pointsPerWin: 35, dailyCap: 200 } as const;
/** Story difficulty chosen by the player (owner 2026-12-16). Point per win by level; the old fixed value (10) is the hard level. */
export type StoryLevel = 'easy' | 'normal' | 'hard';
export const STORY_LEVELS: readonly StoryLevel[] = ['easy', 'normal', 'hard'];
export const POINTS_BY_LEVEL: Record<StoryLevel, number> = { easy: 10, normal: 20, hard: 35 };
export const storyLevel = (x: unknown): StoryLevel => (STORY_LEVELS as readonly string[]).includes(x as string) ? x as StoryLevel : 'hard';
type Db = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

/** Points paid by Story Mode today (Asia/Bangkok day). */
export async function dailyUsed(tx: Db, playerId: string): Promise<number> {
  const r = (await tx.query(`SELECT COALESCE(sum(points),0)::int AS n FROM economy_ledger WHERE player_id=$1 AND kind='story' AND (created_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [playerId])).rows[0];
  return Number(r?.n ?? 0);
}
