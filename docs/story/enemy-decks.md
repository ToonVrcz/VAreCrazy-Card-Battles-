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
- **GOD WA** (poison): Poison board + his signature trap "พันธสัญญานักล่า", poison spell/fog trap; story partner JAOJAY-015. No Evo (owner rule: Evo decks hold only the owner character's own forms; GOD WA has none).
- **PK** (neutral, normal bot): his signature "คำแนะนำจากพีเค", draw spells (merchant), partners CHAEM (story +HP) and TAN (story mixed), all Among Us Synergy.
- **Guide ten** (fire): Fire board (+ trap version), signature "หมัดทะลวงขีดจำกัด", fire units BAM/LINLADA/I-M-GRAPE/THOMAS; Evo: GUIDETEN Lv40 x3.
- **LALAPING** (holy): Holy board, signature "พรแห่งการเยียวยา", partners SATOSHI (story +HP, ghost-story Synergy) and THOMAS (story +HP), holy tanks BABY/THAI32; Evo: LALAPING Lv40 x2 + Lv70 only.
- **BOBO** (water): Water board, signature "ฟันเปิดทาง", water units BAMMIE/BACKJI/JAOJAY/LUCKY, one LINLADA (story partner, fire is weak to the water board, so only x1).
- **ASUNA** (holy glass cannon): ghost-story Synergy (ASUNA, OUFILLING, SATOSHI, PKXCY, CHAEM; OUFILLING is her story partner), signature "คัมภีร์ซากุระฟื้นฟู", shields + heals + stall traps, no board (OUFILLING is dark and would be hurt by a holy board). No Evo (she has no forms).

## Gaps
- Evo rule (owner): an enemy's Evo deck holds only its own character's forms. Only GUIDETEN (Lv40) and LALAPING (Lv40, Lv70) have forms; PK, BOBO, ASUNA, GOD WA get none until forms exist.
- Fusion: partners exist in the DB (e.g. GUIDETEN+LALAPING/SMILE/TEE, LALAPING+OUFILLING/PKXCY/THOMAS/WENDYWENDIE, PK+LINLADA/SKYMOON, GOD WA+THAI26, BOBO/ASUNA+FOLLOW YOU) but no enemy deck uses Fusion yet (pending owner answer).
- Rates vs ละลายเกาะ stay above the target band (the same accepted limit as v1); vs หลุมพลาง they are mostly in or near it.

## Decks without Evo (owner rule: lean on power-ups instead; every card in the game may be used)
- **GOD WA**: ATK burst (ดาบวิญญาณ, พลังระเบิด), hunter traps (จังหวะทอง, เลือดนักล่า), weakening curse (คำสาปอ่อนแรง).
- **PK**: merchant card draw (ตาสว่าง, คลังความรู้), two-in-one buff (สองแรงรวม), shields and heals.
- **BOBO**: duelist burst (ดาบวิญญาณ, สองแรงรวม, พลังระเบิด) + attack traps (ฟาดฟันสุดแรง, ลุกขึ้นสู้).
- **ASUNA**: all-in glass cannon: ATK/DEF buffs (สองแรงรวม, พลังระเบิด, ดาบวิญญาณ), heal, miracle/guard traps.
Latest sim (60-80 games): GOD WA fixed-deck 63%; PK 78/60; BOBO 75/70; ASUNA 83/71 (vs ละลายเกาะ / หลุมพลาง).

## Fusion (owner 2026-12-11: every deck holds 3 Fusion cards and all its fusion partners)
Pairs come from the production table (`docs/story/fusion-pairs-prod-2026-12-11.json`, used by the sim; the seed has only one pair).
- GUIDETEN: LALAPING, SMILE, TEE. LALAPING: GUIDETEN, OUFILLING, PKXCY, THOMAS, WENDYWENDIE. PK: LINLADA, SKYMOON. BOBO and ASUNA: FOLLOW YOU. GOD WA: THAI26.
- Sim with Fusion (50-100 games, vs ละลายเกาะ / หลุมพลาง): PK 78/64, GUIDETEN 90/60, LALAPING 86/68, BOBO 68/72, ASUNA 82/70. Opening duel GOD WA: 49% vs the fixed deck even after softening (bot level set to normal, fewer buffs); a person should do better than the bot driving the fixed deck.
- Side effects: the holy board in LALAPING's deck also hurts its dark OUFILLING (x2); ASUNA has no board; BOBO keeps one LINLADA (fire) under the water board.

## GOD WA — 2 ระดับ (แก้ 2026-12-11)
- **opening-godwa** (ด่านเปิด): ระดับเริ่มต้น `easy` — sim ผู้เล่นชนะ ~91%
- **final-godwa** (ด่านจบ ตอน 2): ยากมาก — `hard` + `bonusLp: 100` (บอทเริ่ม 200 LP) + `bonusDraw: 2` (เริ่มมีการ์ดเพิ่ม 2 ใบ); sim ผู้เล่นชนะ ~43% / ~37% (ละลายเกาะ / หลุมพลาง). ไม่ได้ปลดไอเท็ม, จ่าย Point ตามปกติ
