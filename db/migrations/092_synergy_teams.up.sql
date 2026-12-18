-- Synergy rework (owner 2026-12-18; proposal docs/synergy/SYNERGY_REWORK_PROPOSAL.md, sims docs/synergy/sim-run*.log).
-- 7 adventure teams replace the 9 old game groups. 1 Lv.15 character = 1 team (grouped by HP/ATK/DEF); Lv.40/70/99 inherit via the chain (no own rows).
-- Buffs: ATK/HP/DEF per number of distinct team units on the field (2..7, multipliers 1 / 1.5 / 2 / 2.5 / 3 / 3.5). Each team also has ONE skill (table affiliation_skills).
-- Old groups stay in taxonomy_values (CMS) but have no cards and no buff rows. A backup of the old rows is kept in synergy_092_* for the down migration.
CREATE TABLE synergy_092_card_affiliations AS SELECT * FROM card_affiliations;
CREATE TABLE synergy_092_synergies AS SELECT * FROM affiliation_synergies;
ALTER TABLE synergy_092_card_affiliations ENABLE ROW LEVEL SECURITY; ALTER TABLE synergy_092_synergies ENABLE ROW LEVEL SECURITY;
DELETE FROM affiliation_synergies;
DELETE FROM card_affiliations;
CREATE TABLE affiliation_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliation_id uuid NOT NULL UNIQUE REFERENCES taxonomy_values(id) ON DELETE CASCADE,
  min_members int NOT NULL CHECK (min_members >= 2),
  kind text NOT NULL CHECK (kind IN ('draw','damage_lp','heal_lp','cut','survive')),
  amount int,
  once boolean NOT NULL DEFAULT false,
  description text
);
ALTER TABLE affiliation_skills ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON affiliation_skills, synergy_092_card_affiliations, synergy_092_synergies FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON affiliation_skills, synergy_092_card_affiliations, synergy_092_synergies FROM authenticated; END IF;
END $$;
INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES
  ('affiliation','team-lightning','ทีมสายฟ้าผ่า'),
  ('affiliation','team-moon','ทีมเงาจันทรา'),
  ('affiliation','team-sun','ทีมอาทิตย์อุทัย'),
  ('affiliation','team-wanderer','ทีมพเนจรแดนไกล'),
  ('affiliation','team-north','ทีมขบวนเหนือ'),
  ('affiliation','team-iron-guild','ทีมกิลด์เหล็ก'),
  ('affiliation','team-south-wind','ทีมสายลมใต้')
ON CONFLICT DO NOTHING;
INSERT INTO card_affiliations(card_id,value_id,reason)
SELECT c.id, v.id, 'ทีม Synergy ใหม่ (จัดตามค่า HP/ATK/DEF)'
FROM (VALUES
  ('CUTIE-015','team-lightning'),
  ('DNMAN-015','team-lightning'),
  ('LINLADA-015','team-lightning'),
  ('MON-015','team-lightning'),
  ('PIKACHU-015','team-lightning'),
  ('SMILE-015','team-lightning'),
  ('JAOJAY-015','team-moon'),
  ('SKYRA-015','team-moon'),
  ('MELON-015','team-moon'),
  ('ASUNA-015','team-moon'),
  ('GOD-WA-015','team-moon'),
  ('POINT-015','team-moon'),
  ('BAM-015','team-sun'),
  ('BAMMIE-015','team-sun'),
  ('BOBO-015','team-sun'),
  ('NONG-TAENGMO-015','team-sun'),
  ('SOMYES-015','team-sun'),
  ('BADGUY-015','team-sun'),
  ('MIKI-015','team-wanderer'),
  ('PKXCY-015','team-wanderer'),
  ('THAI26-015','team-wanderer'),
  ('I-M-GRAPE-015','team-wanderer'),
  ('LEON-S-KENNEDY-015','team-wanderer'),
  ('FOLLOW-YOU-015','team-wanderer'),
  ('LORDNAM-015','team-north'),
  ('PK-015','team-north'),
  ('TAN-015','team-north'),
  ('CHAEM-015','team-north'),
  ('1GOKU-015','team-north'),
  ('LALAPING-015','team-north'),
  ('BABY-015','team-iron-guild'),
  ('NORMAN-015','team-iron-guild'),
  ('OUFILLING-015','team-iron-guild'),
  ('SKYMOON-015','team-iron-guild'),
  ('TEE-015','team-iron-guild'),
  ('THAI32-015','team-iron-guild'),
  ('BACKJI-015','team-south-wind'),
  ('LUCKY-015','team-south-wind'),
  ('ZEESKY-015','team-south-wind'),
  ('THOMAS-015','team-south-wind'),
  ('WENDYWENDIE-015','team-south-wind'),
  ('SATOSHI-015','team-south-wind')
) AS t(cid,team)
JOIN cards c ON c.character_id=t.cid AND c.card_type='character'
JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key=t.team
ON CONFLICT DO NOTHING;
INSERT INTO affiliation_synergies(affiliation_id,min_members,stat,amount,max_stacks,description)
SELECT v.id, g.n, t.stat, t.amt, 1, 'ทีมนี้ครบ '||g.n||' ตัวบนสนาม: '||CASE t.stat WHEN 'hp' THEN 'Max HP +' WHEN 'atk' THEN 'ATK +' ELSE 'DEF +' END||t.amt
FROM (VALUES
  ('team-lightning','def',2,1),
  ('team-lightning','def',3,2),
  ('team-lightning','def',4,2),
  ('team-lightning','def',5,3),
  ('team-lightning','def',6,3),
  ('team-lightning','def',7,4),
  ('team-lightning','hp',2,1),
  ('team-lightning','hp',3,2),
  ('team-lightning','hp',4,2),
  ('team-lightning','hp',5,3),
  ('team-lightning','hp',6,3),
  ('team-lightning','hp',7,4),
  ('team-moon','def',2,1),
  ('team-moon','def',3,2),
  ('team-moon','def',4,2),
  ('team-moon','def',5,3),
  ('team-moon','def',6,3),
  ('team-moon','def',7,4),
  ('team-moon','hp',2,5),
  ('team-moon','hp',3,8),
  ('team-moon','hp',4,10),
  ('team-moon','hp',5,13),
  ('team-moon','hp',6,15),
  ('team-moon','hp',7,18),
  ('team-sun','hp',2,3),
  ('team-sun','hp',3,5),
  ('team-sun','hp',4,6),
  ('team-sun','hp',5,8),
  ('team-sun','hp',6,9),
  ('team-sun','hp',7,11),
  ('team-sun','def',2,1),
  ('team-sun','def',3,2),
  ('team-sun','def',4,2),
  ('team-sun','def',5,3),
  ('team-sun','def',6,3),
  ('team-sun','def',7,4),
  ('team-wanderer','atk',2,1),
  ('team-wanderer','atk',3,2),
  ('team-wanderer','atk',4,2),
  ('team-wanderer','atk',5,3),
  ('team-wanderer','atk',6,3),
  ('team-wanderer','atk',7,4),
  ('team-wanderer','def',2,1),
  ('team-wanderer','def',3,2),
  ('team-wanderer','def',4,2),
  ('team-wanderer','def',5,3),
  ('team-wanderer','def',6,3),
  ('team-wanderer','def',7,4),
  ('team-wanderer','hp',2,3),
  ('team-wanderer','hp',3,5),
  ('team-wanderer','hp',4,6),
  ('team-wanderer','hp',5,8),
  ('team-wanderer','hp',6,9),
  ('team-wanderer','hp',7,11),
  ('team-north','atk',2,2),
  ('team-north','atk',3,3),
  ('team-north','atk',4,4),
  ('team-north','atk',5,5),
  ('team-north','atk',6,6),
  ('team-north','atk',7,7),
  ('team-north','hp',2,3),
  ('team-north','hp',3,5),
  ('team-north','hp',4,6),
  ('team-north','hp',5,8),
  ('team-north','hp',6,9),
  ('team-north','hp',7,11),
  ('team-iron-guild','atk',2,2),
  ('team-iron-guild','atk',3,3),
  ('team-iron-guild','atk',4,4),
  ('team-iron-guild','atk',5,5),
  ('team-iron-guild','atk',6,6),
  ('team-iron-guild','atk',7,7),
  ('team-iron-guild','hp',2,3),
  ('team-iron-guild','hp',3,5),
  ('team-iron-guild','hp',4,6),
  ('team-iron-guild','hp',5,8),
  ('team-iron-guild','hp',6,9),
  ('team-iron-guild','hp',7,11),
  ('team-south-wind','atk',2,2),
  ('team-south-wind','atk',3,3),
  ('team-south-wind','atk',4,4),
  ('team-south-wind','atk',5,5),
  ('team-south-wind','atk',6,6),
  ('team-south-wind','atk',7,7),
  ('team-south-wind','hp',2,5),
  ('team-south-wind','hp',3,8),
  ('team-south-wind','hp',4,10),
  ('team-south-wind','hp',5,13),
  ('team-south-wind','hp',6,15),
  ('team-south-wind','hp',7,18),
  ('team-south-wind','def',2,1),
  ('team-south-wind','def',3,2),
  ('team-south-wind','def',4,2),
  ('team-south-wind','def',5,3),
  ('team-south-wind','def',6,3),
  ('team-south-wind','def',7,4)
) AS t(team,stat,n,amt)
JOIN generate_series(2,7) AS g(n) ON g.n=t.n
JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key=t.team;
INSERT INTO affiliation_skills(affiliation_id,min_members,kind,amount,once,description)
SELECT v.id, t.mn, t.kind, t.amt, t.once, t.d FROM (VALUES
  ('team-lightning',5,'damage_lp',5::int,false,'ต้นเทิร์นทำดาเมจ LP ฝ่ายตรงข้าม 5'),
  ('team-moon',4,'draw',NULL::int,false,'ต้นเทิร์นจั่วการ์ด 1 ใบ'),
  ('team-sun',7,'heal_lp',3::int,false,'ต้นเทิร์นฟื้น LP 3'),
  ('team-wanderer',3,'cut',5::int,true,'ลดดาเมจการต่อสู้ที่ตัวในทีมโดน 5 (ครั้งแรกของเทิร์น)'),
  ('team-north',5,'survive',NULL::int,true,'ตัวในทีม 1 ตัวรอดที่ HP 1 (ครั้งเดียวต่อเทิร์น)'),
  ('team-iron-guild',4,'cut',5::int,false,'ลดดาเมจการต่อสู้ที่ตัวในทีมโดน 5'),
  ('team-south-wind',4,'draw',NULL::int,false,'ต้นเทิร์นจั่วการ์ด 1 ใบ')
) AS t(team,mn,kind,amt,once,d) JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key=t.team;
INSERT INTO game_rules(key,label,value,status,note) VALUES ('synergy_cap','เพดาน Game Synergy ต่อใบ (HP / DEF / ATK)','{"hp":14,"def":6,"atk":5}','proposed','เพดานรวมจากทุกทีมต่อหน่วย 1 ใบ (2026-12-18: เพิ่ม ATK และขยายเพดาน)')
ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, label=EXCLUDED.label, note=EXCLUDED.note;
