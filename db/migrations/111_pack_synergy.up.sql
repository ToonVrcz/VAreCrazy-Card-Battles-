-- Pack Synergy teams (owner 2026-12-29, "ตกลง Synergy"): every pack is a SECOND team of its Lv.15 characters; the 7 adventure teams stay as they are.
-- Lv.40/70 forms inherit through the chain. The per-unit cap (synergy_cap HP14/ATK5/DEF6) covers both teams together, so the amounts below never exceed it.
-- SATOSHI's pack does not exist yet: his team has one member and gives nothing until that pack adds more (its migration must insert the card_affiliations rows).
-- Sims: scripts/pack-synergy-sim.ts (500 games vs random decks: Follow You 54 -> 66 %, LALAPING 42 -> 61 %; the adventure teams win 66-81 %).
INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES
  ('affiliation','pack-follow-you','ฝูงแห่งห้ามิติ'),
  ('affiliation','pack-lalaping','แสงแห่งคริสตัล'),
  ('affiliation','pack-satoshi','ผู้พิทักษ์คัมภีร์')
ON CONFLICT DO NOTHING;
INSERT INTO card_affiliations(card_id,value_id,reason)
SELECT c.id, v.id, 'ทีมประจำแพ็ก' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key = CASE WHEN c.character_id='SATOSHI-015' THEN 'pack-satoshi' ELSE 'pack-'||c.pack END
WHERE c.card_type='character' AND c.level=15 AND (c.pack IN ('follow-you','lalaping') OR c.character_id='SATOSHI-015')
ON CONFLICT DO NOTHING;
INSERT INTO affiliation_synergies(affiliation_id,min_members,stat,amount,max_stacks,description)
SELECT v.id, x.m, x.st, x.a, 1, 'ทีมนี้ครบ '||x.m||' ตัวบนสนาม: '||upper(x.st)||' +'||x.a FROM (VALUES
  ('pack-follow-you',2,'atk',1), ('pack-follow-you',2,'hp',3), ('pack-follow-you',3,'atk',2), ('pack-follow-you',3,'hp',5),
  ('pack-follow-you',4,'atk',2), ('pack-follow-you',4,'hp',6), ('pack-follow-you',5,'atk',3), ('pack-follow-you',5,'hp',8),
  ('pack-follow-you',6,'atk',3), ('pack-follow-you',6,'hp',9), ('pack-follow-you',7,'atk',4), ('pack-follow-you',7,'hp',11),
  ('pack-lalaping',2,'atk',2), ('pack-lalaping',2,'hp',4), ('pack-lalaping',3,'atk',3), ('pack-lalaping',3,'hp',6),
  ('pack-lalaping',4,'atk',4), ('pack-lalaping',4,'hp',8), ('pack-lalaping',5,'atk',5), ('pack-lalaping',5,'hp',10),
  ('pack-lalaping',6,'atk',5), ('pack-lalaping',6,'hp',12), ('pack-lalaping',7,'atk',5), ('pack-lalaping',7,'hp',14),
  ('pack-satoshi',2,'atk',1), ('pack-satoshi',2,'hp',3), ('pack-satoshi',3,'atk',2), ('pack-satoshi',3,'hp',5),
  ('pack-satoshi',4,'atk',2), ('pack-satoshi',4,'hp',6), ('pack-satoshi',5,'atk',3), ('pack-satoshi',5,'hp',8),
  ('pack-satoshi',6,'atk',3), ('pack-satoshi',6,'hp',9), ('pack-satoshi',7,'atk',4), ('pack-satoshi',7,'hp',11)
) x(k,m,st,a) JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key=x.k
ON CONFLICT DO NOTHING;
INSERT INTO affiliation_skills(affiliation_id,min_members,kind,amount,once,description)
SELECT v.id, x.m, x.kind, x.a, false, x.d FROM (VALUES
  ('pack-follow-you',4,'damage_lp',3,'ต้นเทิร์นทำดาเมจ LP ฝ่ายตรงข้าม 3'),
  ('pack-lalaping',4,'heal_lp',5,'ต้นเทิร์นฟื้น LP 5'),
  ('pack-satoshi',4,'draw',NULL::int,'ต้นเทิร์นจั่วการ์ด 1 ใบ')
) x(k,m,kind,a,d) JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key=x.k
ON CONFLICT DO NOTHING;
