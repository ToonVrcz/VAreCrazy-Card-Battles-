-- Read-only funnel queries for player_events (after migration 085 is applied and the web build is live). Always report numerator, denominator and window.
-- 1) Visitors (sessions) -> profile -> first battle -> first battle completed, last 7 days
WITH w AS (SELECT * FROM player_events WHERE at > now() - interval '7 days')
SELECT (SELECT count(DISTINCT session) FROM w WHERE name='game_opened') AS sessions_opened,
       (SELECT count(DISTINCT session) FROM w WHERE name='profile_created') AS sessions_new_profile,
       (SELECT count(DISTINCT session) FROM w WHERE name='first_battle_started') AS sessions_first_battle,
       (SELECT count(DISTINCT session) FROM w WHERE name='battle_completed') AS sessions_completed_a_battle;
-- 2) Where do first battles end? (bot vs online, outcome)
SELECT props->>'mode' AS mode, props->>'outcome' AS outcome, count(*) FROM player_events WHERE name='battle_completed' AND at > now() - interval '7 days' GROUP BY 1,2 ORDER BY 3 DESC;
-- 3) Abandoned battles by mode
SELECT props->>'mode' AS mode, count(*) FROM player_events WHERE name='battle_abandoned' AND at > now() - interval '7 days' GROUP BY 1;
-- 4) Tutorial progress (distinct sessions per step)
SELECT props->>'step' AS step, count(DISTINCT session) FROM player_events WHERE name='tutorial_step_completed' GROUP BY 1 ORDER BY 1;
-- 5) What do players do after a game?
SELECT props->>'action' AS action, count(*) FROM player_events WHERE name='next_action_selected' GROUP BY 1 ORDER BY 2 DESC;
-- 6) Feature use (distinct profiles)
SELECT props->>'feature' AS feature, count(DISTINCT coalesce(player_id::text, session)) FROM player_events WHERE name='feature_opened' GROUP BY 1 ORDER BY 2 DESC;
-- 7) D1 return: profiles whose first event day is D and who have an event on D+1 (Bangkok days)
WITH f AS (SELECT player_id, min((at AT TIME ZONE 'Asia/Bangkok')::date) d0 FROM player_events WHERE player_id IS NOT NULL GROUP BY 1)
SELECT count(*) AS cohort, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM player_events e WHERE e.player_id=f.player_id AND (e.at AT TIME ZONE 'Asia/Bangkok')::date = f.d0+1)) AS returned_d1 FROM f WHERE d0 < (now() AT TIME ZONE 'Asia/Bangkok')::date;
-- 8) Client errors by code
SELECT props->>'code' AS code, count(*) FROM player_events WHERE name='client_error' AND at > now() - interval '1 day' GROUP BY 1;

-- Adventure (2026-12-18): where do players stop? one row per stage with starts, wins, losses, distinct players
SELECT props->>'stage' AS stage,
       count(*) FILTER (WHERE name='adventure_stage_started') AS started,
       count(*) FILTER (WHERE name='adventure_stage_result' AND props->>'outcome'='win') AS wins,
       count(*) FILTER (WHERE name='adventure_stage_result' AND props->>'outcome'='loss') AS losses,
       count(DISTINCT session) AS sessions
FROM player_events WHERE name LIKE 'adventure_%' AND props ? 'stage' GROUP BY 1 ORDER BY 1;
-- guide choice
SELECT props->>'guide' AS guide, count(*) FROM player_events WHERE name='adventure_guide_picked' GROUP BY 1;
