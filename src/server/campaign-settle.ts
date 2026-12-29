// Story duel settlement. Runs once per room inside the room's transaction. Win = clear the duel (first clear grants the item) and pay Point up to the daily cap.
import type { Game } from '../engine/game.ts';
import type { RoomMeta } from '../engine/turn-timer.ts';
import type { CampaignMeta } from './campaign-bot.ts';
import { CAMPAIGN, POINTS_BY_LEVEL, dailyUsed } from './campaign-rules.ts';
import { DUP_REFUND, copyCap } from './economy.ts';
type Db = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };
export interface CampaignResult { won: boolean; paid: number; firstClear: boolean; item: string | null; advance?: boolean; card?: { id: string; granted: boolean; refund: number } }

export async function settleCampaign(tx: Db, profiles: (string | null)[], g: Game, meta: RoomMeta & { campaign: CampaignMeta; campaignResult?: CampaignResult }): Promise<void> {
  if (g.winner === null || meta.campaignResult) return;
  const pid = profiles?.[0] ?? null, c = meta.campaign;
  const log = (won: boolean) => pid ? tx.query(`INSERT INTO campaign_duel_log(player_id,story_id,duel_id,won,turns) VALUES ($1,$2,$3,$4,$5)`, [pid, c.story, c.duel, won, g.turn ?? 0]) : Promise.resolve();   // battle record (display only)
  if (g.winner !== 0 || !pid) {
    await log(false);
    // Scripted opening duel (fixed deck): the story happens whether the player wins or loses (GOD WA throws the poison bottle either way), so a loss still clears it. No Point, no item.
    if (c.scripted && pid) { await tx.query(`INSERT INTO campaign_progress(player_id,story_id,duel_id,wins) VALUES ($1,$2,$3,0) ON CONFLICT (player_id,story_id,duel_id) DO NOTHING`, [pid, c.story, c.duel]);
      await tx.query(`INSERT INTO campaign_run(player_id,story_id,level,duel_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [pid, c.story, c.tier ?? 'hard', c.duel]); }
    meta.campaignResult = { won: false, paid: 0, firstClear: false, item: null, ...(c.scripted && pid ? { advance: true } : {}) };
    return;
  }
  // The player row lock serialises two simultaneous wins of one player, so the daily cap read below cannot be raced past.
  const locked = (await tx.query(`SELECT id FROM players WHERE id=$1 FOR UPDATE`, [pid])).rows[0];
  if (!locked) { meta.campaignResult = { won: false, paid: 0, firstClear: false, item: null }; return; }
  const up = (await tx.query<any>(`INSERT INTO campaign_progress(player_id,story_id,duel_id) VALUES ($1,$2,$3)
    ON CONFLICT (player_id,story_id,duel_id) DO UPDATE SET wins = campaign_progress.wins + 1 RETURNING wins`, [pid, c.story, c.duel])).rows[0];
  const firstClear = Number(up.wins) === 1;
  await tx.query(`INSERT INTO campaign_run(player_id,story_id,level,duel_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [pid, c.story, c.tier ?? 'hard', c.duel]);
  const paid = c.pays ? Math.max(0, Math.min(POINTS_BY_LEVEL[c.tier ?? 'hard'], CAMPAIGN.dailyCap - await dailyUsed(tx, pid))) : 0;
  if (paid > 0) {
    await tx.query(`UPDATE players SET points = points + $2 WHERE id=$1`, [pid, paid]);
    await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'story',$2,0,$3)`, [pid, paid, `${c.story}:${c.duel}`]);
  }
  await log(true);
  // Boss reward (Adventure Mode): the first clear gives the boss's Lv.15 card (copy 2 of 3 with the free base copy). At the cap the Point refund of a duplicate draw is paid instead.
  let card: CampaignResult['card'];
  if (firstClear && c.rewardCard) {
    const cd = (await tx.query<any>(`SELECT card_type AS type, draw_tier AS tier FROM cards WHERE character_id=$1`, [c.rewardCard])).rows[0];
    if (cd) {
      const have = Number((await tx.query<any>(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [pid, c.rewardCard])).rows[0]?.qty ?? 0);
      const fb = (await tx.query<any>(`SELECT free_base FROM players WHERE id=$1`, [pid])).rows[0]?.free_base !== false;
      if (have >= copyCap(cd.type, fb && cd.type === 'character')) {
        const refund = DUP_REFUND[cd.tier] ?? DUP_REFUND.common;
        await tx.query(`UPDATE players SET points = points + $2 WHERE id=$1`, [pid, refund]);
        await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'story_card_refund',$2,0,$3)`, [pid, refund, c.rewardCard]);
        card = { id: c.rewardCard, granted: false, refund };
      } else {
        await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, c.rewardCard]);
        await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'story_card',0,0,$2)`, [pid, c.rewardCard]);
        card = { id: c.rewardCard, granted: true, refund: 0 };
      }
    }
  }
  meta.campaignResult = { won: true, paid, firstClear, item: firstClear ? c.item : null, ...(card ? { card } : {}) };
}
