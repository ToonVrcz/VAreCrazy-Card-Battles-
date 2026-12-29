-- DB-01: 099, 100 and 101 are applied in production (content checked 2026-12-24) but were run without a history row. History only, no schema or data change.
INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES
 ('20261222120000','099_spl018_text'),('20261222120100','100_card_text_round2'),('20261222120200','101_equip_pilots')
ON CONFLICT (version) DO NOTHING;
