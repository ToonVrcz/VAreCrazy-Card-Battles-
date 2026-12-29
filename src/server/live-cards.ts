/** The cards the game may use: the published ones, and a card that is back in Draft for editing keeps its last published version until it is
 *  published again (so an edit in the CMS neither leaks into the game nor breaks the decks that hold the card). A card that was never published
 *  is in neither list; Archived takes a card out of the game. Use as a table: `FROM ${LIVE_CARDS} c`. */
const EDITING = `c0.status IN ('draft','in_review','approved')`;
export const LIVE_CARDS = `(SELECT * FROM cards WHERE status='published' UNION ALL
  SELECT (jsonb_populate_record(NULL::cards, v.snapshot - 'effects')).* FROM cards c0 JOIN card_versions v ON v.card_id=c0.id AND v.version_no=c0.version_no WHERE ${EDITING})`;
/** The abilities that belong to LIVE_CARDS. */
export const LIVE_EFFECTS = `(SELECT e0.card_id, e0.sort_order, e0.trigger, e0.condition_text, e0.cost_text, e0.target_text, e0.action_text, e0.duration, e0.use_limit, e0.description
  FROM card_effects e0 JOIN cards c1 ON c1.id=e0.card_id AND c1.status='published' UNION ALL
  SELECT c0.id, x.sort_order, x.trigger, x.condition_text, x.cost_text, x.target_text, x.action_text, x.duration, x.use_limit, x.description
  FROM cards c0 JOIN card_versions v ON v.card_id=c0.id AND v.version_no=c0.version_no, jsonb_to_recordset(COALESCE(v.snapshot->'effects','[]'::jsonb)) AS x(sort_order int, trigger text, condition_text text, cost_text text, target_text text, action_text text, duration text, use_limit text, description text)
  WHERE ${EDITING})`;
/** Refreshes the published version just before a card goes back to Draft: migrations and the Balance page change published cards without a new version. */
export const KEEP_PUBLISHED = `INSERT INTO card_versions(card_id, version_no, snapshot)
  SELECT c.id, c.version_no, to_jsonb(c) || jsonb_build_object('effects', COALESCE((SELECT jsonb_agg(to_jsonb(e) - 'card_id' ORDER BY e.sort_order) FROM card_effects e WHERE e.card_id=c.id), '[]'::jsonb))
  FROM cards c WHERE c.id=$1 AND c.status='published' ON CONFLICT (card_id, version_no) DO UPDATE SET snapshot=EXCLUDED.snapshot`;
