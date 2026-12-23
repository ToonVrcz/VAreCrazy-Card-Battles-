-- Give back anything still held before dropping the table.
INSERT INTO player_cards(player_id,card_id,qty)
  SELECT host_player_id, card_id, count(*)::int FROM tournament_escrow WHERE status='held' GROUP BY 1,2
  ON CONFLICT (player_id,card_id) DO UPDATE SET qty = player_cards.qty + EXCLUDED.qty;
DROP TABLE tournament_escrow;
