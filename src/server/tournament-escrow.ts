import { AppError } from './service.ts';
import { copyCap } from './economy.ts';
import type { Tx } from './tournament-flow.ts';

export const MAX_PRIZE_CARDS = 3;
export interface PrizeCard { id: string; name: string; tier: string; count: number }

/** Cards the player may put up: Epic or higher, counting only copies that did not come from Coin and were not won as a prize.
 *  A Coin copy is a Coin shop buy or a Coin-pack pull that added a card (a pull followed by its duplicate refund added none). */
export async function eligibleCards(tx: Tx, pid: string): Promise<PrizeCard[]> {
  const rows = (await tx.query<any>(`
    WITH led AS (SELECT kind, ref, points, vrcoin, lead(kind) OVER (ORDER BY id) nk, lead(ref) OVER (ORDER BY id) nr FROM economy_ledger WHERE player_id=$1),
    paid AS (
      SELECT ref card_id FROM led WHERE (kind='buy' AND vrcoin<0) OR (kind='pack_card' AND points=0 AND NOT (coalesce(nk,'')='draw_refund' AND coalesce(nr,'')=ref))
      UNION ALL SELECT card_id FROM tournament_escrow WHERE winner_player_id=$1 AND status='awarded')
    SELECT c.character_id id, c.name, c.draw_tier tier, p.qty - (SELECT count(*)::int FROM paid x WHERE x.card_id=p.card_id) count
    FROM player_cards p JOIN cards c ON c.character_id=p.card_id
    WHERE p.player_id=$1 AND c.draw_tier IN ('epic','legendary') ORDER BY c.draw_tier DESC, c.name, c.character_id`, [pid])).rows;
  return rows.filter(r => r.count > 0).map(r => ({ id: r.id as string, name: r.name as string, tier: r.tier as string, count: Number(r.count) }));
}

const book = (tx: Tx, pid: string, kind: string, card: string) => tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,$2,0,0,$3)`, [pid, kind, card]);
const addCopy = (tx: Tx, pid: string, card: string) => tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, card]);
const held = async (tx: Tx, tid: string) => (await tx.query<any>(`SELECT id, host_player_id host, card_id card FROM tournament_escrow WHERE tournament_id=$1 AND status='held' ORDER BY id FOR UPDATE`, [tid])).rows as { id: string; host: string; card: string }[];

async function giveBack(tx: Tx, r: { id: string; host: string; card: string }): Promise<void> {
  await addCopy(tx, r.host, r.card);
  await book(tx, r.host, 'prize_return', r.card);
  await tx.query(`UPDATE tournament_escrow SET status='returned' WHERE id=$1`, [r.id]);
}

/** Replaces the room's prize with `cards` (one entry per copy). Call with the tournament row locked. */
export async function replacePrizes(tx: Tx, tid: string, pid: string, cards: string[]): Promise<void> {
  await tx.query(`SELECT 1 FROM players WHERE id=$1 FOR UPDATE`, [pid]);
  for (const r of await held(tx, tid)) { await giveBack(tx, r); await tx.query(`DELETE FROM tournament_escrow WHERE id=$1`, [r.id]); }
  const left = new Map((await eligibleCards(tx, pid)).map(c => [c.id, c.count]));
  for (const card of cards) {
    const n = left.get(card) ?? 0;
    if (n <= 0) throw new AppError(409, 'การ์ดบางใบใช้เป็นรางวัลไม่ได้ (ต้องเป็น Epic ขึ้นไป และไม่ได้มาจาก Coin หรือจากรางวัล)');
    left.set(card, n - 1);
    const q = (await tx.query<any>(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [pid, card])).rows[0].qty;
    if (q === 1) await tx.query(`DELETE FROM player_cards WHERE player_id=$1 AND card_id=$2`, [pid, card]);
    else await tx.query(`UPDATE player_cards SET qty=qty-1 WHERE player_id=$1 AND card_id=$2`, [pid, card]);
    await book(tx, pid, 'prize_escrow', card);
    await tx.query(`INSERT INTO tournament_escrow(tournament_id, host_player_id, card_id) VALUES ($1,$2,$3)`, [tid, pid, card]);
  }
}

/** A finished room pays its champion; a cancelled one (or the host winning, or a champion already at the copy cap) returns the card. Safe to call again. */
export async function settleEscrow(tx: Tx, tid: string): Promise<void> {
  const t = (await tx.query<any>(`SELECT status, champion_player_id champ FROM tournaments WHERE id=$1`, [tid])).rows[0];
  if (!t || (t.status !== 'finished' && t.status !== 'cancelled')) return;
  for (const r of await held(tx, tid)) {
    const champ: string | null = t.status === 'finished' ? t.champ : null;
    if (champ && champ !== r.host) {
      const c = (await tx.query<any>(`SELECT c.card_type type, (c.support IS NULL AND (SELECT free_base FROM players WHERE id=$2)) free, coalesce((SELECT qty FROM player_cards WHERE player_id=$2 AND card_id=$1),0)::int qty FROM cards c WHERE c.character_id=$1`, [r.card, champ])).rows[0];
      if (c && c.qty < copyCap(c.type, c.free)) {
        await addCopy(tx, champ, r.card);
        await book(tx, champ, 'prize_award', r.card);
        await tx.query(`UPDATE tournament_escrow SET status='awarded', winner_player_id=$2 WHERE id=$1`, [r.id, champ]);
        continue;
      }
    }
    await giveBack(tx, r);
  }
}
