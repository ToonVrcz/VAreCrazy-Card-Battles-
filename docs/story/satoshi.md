# SATOSHI story: คัมภีร์ที่หายไป

Third story of Story Mode (owner picked the BAM script, 2027-01-01; approved text: https://claude.ai/artifact/1nT3XWuTrGKQUr5RX6VhuC).
- Script: `scripts/build-satoshi-story.py` -> `db/story/satoshi.json`; decks `scripts/satoshi-decks.json`; picture prompts `scripts/satoshi-art-prompts.py` (Figma file `1o1VEwNR7rDL9ti9xPGMNH`). `road-01` = last picture of the LALAPING story.
- 30 scenes, 8 duels, 5 pages, 2 road scenes (after 1 and 3 pages). The SATOSHI + BAM fusion before the boss is a scene only; the player uses their own deck.

Simulated win rate of a bot holding an official deck (ละลายเกาะ / หลุมพลาง), enemy at hard level, 60 games each (boss 120):

| Duel | Win rate |
|---|---|
| Opening POINT (lent SATOSHI deck, easy) | 95% |
| LUCKY | 77 / 65 |
| CHAEM | 62 / 47 |
| JAOJAY | 75 / 68 |
| CUTIE | 65 / 80 |
| NORMAN | 90 / 75 |
| POINT, chapter 2 | 65 / 60 |
| Boss OUFILLING (LP +50, 1 extra card) | 47 / 53 |

Tests: `tests/campaign-satoshi.test.ts`, `scripts/story-satoshi-e2e.cjs`.
