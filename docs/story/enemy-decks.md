# Story Mode — enemy decks v2 (each deck built around its own character)

Built by `scripts/build-story-decks.py` into `db/story/follow-you.json`. Sim: `npx tsx scripts/story-enemy-sim.ts 60` (player win rate; bot drives both sides, no Synergy because that comes from the DB). Placeholder until the owner approves.

| Enemy | Bot | vs ละลายเกาะ | vs หลุมพลาง | vs fixed deck |
|---|---|---|---|---|
| GOD WA | hard | –% | –% | 58 |
| PK | normal | 68% | 60% | – |
| Guide ten | hard | 83% | 50% | – |
| LALAPING | hard | 85% | 67% | – |
| BOBO | hard | 78% | 72% | – |
| ASUNA | hard | 83% | 70% | – |

## Themes
- **GOD WA** (poison): Poison board + his signature trap "พันธสัญญานักล่า", poison spell/fog trap; story partner JAOJAY-015; Evo: BADGUY Lv40 x2, TEE Lv40.
- **PK** (neutral, normal bot): his signature "คำแนะนำจากพีเค", draw spells (merchant), partners CHAEM (story +HP) and TAN (story mixed), all Among Us Synergy.
- **Guide ten** (fire): Fire board (+ trap version), signature "หมัดทะลวงขีดจำกัด", fire units BAM/LINLADA/I-M-GRAPE/THOMAS; Evo: GUIDETEN Lv40 x3.
- **LALAPING** (holy): Holy board, signature "พรแห่งการเยียวยา", partners SATOSHI (story +HP, ghost-story Synergy) and THOMAS (story +HP), holy tanks BABY/THAI32; Evo: LALAPING Lv40 x2 + Lv70, SATOSHI Lv40 x2 + Lv70.
- **BOBO** (water): Water board, signature "ฟันเปิดทาง", water units BAMMIE/BACKJI/JAOJAY/LUCKY, one LINLADA (story partner, fire is weak to the water board, so only x1).
- **ASUNA** (holy glass cannon): ghost-story Synergy (ASUNA, OUFILLING, SATOSHI, PKXCY, CHAEM; OUFILLING is her story partner), signature "คัมภีร์ซากุระฟื้นฟู", shields + heals + stall traps, no board (OUFILLING is dark and would be hurt by a holy board); Evo: SATOSHI Lv40 x2 + Lv70.

## Gaps
- Only GUIDETEN, LALAPING (and SATOSHI/BADGUY/TEE) have Lv40/70 forms in the DB; PK, BOBO, ASUNA, GOD WA have none of their own. Forms for them would need new cards.
- Fusion: rule `fusion_any_pair` is off in production, and the only recipe is BACKJI + NONG-TAENGMO, so no enemy uses Fusion.
- Rates vs ละลายเกาะ stay above the target band (the same accepted limit as v1); vs หลุมพลาง they are mostly in or near it.
