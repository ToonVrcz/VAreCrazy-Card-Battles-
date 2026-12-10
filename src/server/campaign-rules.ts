// Story Mode payout rules, kept apart from campaign.ts / campaign-settle.ts so both can import them without a cycle.
export const CAMPAIGN = { pointsPerWin: 10, dailyCap: 100 } as const;
type Db = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

/** Points paid by Story Mode today (Asia/Bangkok day). */
export async function dailyUsed(tx: Db, playerId: string): Promise<number> {
  const r = (await tx.query(`SELECT COALESCE(sum(points),0)::int AS n FROM economy_ledger WHERE player_id=$1 AND kind='story' AND (created_at AT TIME ZONE 'Asia/Bangkok')::date = (now() AT TIME ZONE 'Asia/Bangkok')::date`, [playerId])).rows[0];
  return Number(r?.n ?? 0);
}
