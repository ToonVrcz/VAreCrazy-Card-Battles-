# SATOSHI story: คัมภีร์ที่หายไป

Third story of Story Mode (owner picked the BAM script, 2027-01-01; approved text: https://claude.ai/artifact/1nT3XWuTrGKQUr5RX6VhuC).
- Script: `scripts/build-satoshi-story.py` -> `db/story/satoshi.json`; decks `scripts/satoshi-decks.json`; picture prompts `scripts/satoshi-art-prompts.py` (Figma file `1o1VEwNR7rDL9ti9xPGMNH`). `road-01` = last picture of the LALAPING story.
- 30 scenes, 8 duels, 5 pages, 2 road scenes (after 1 and 3 pages). The SATOSHI + BAM fusion before the boss is a scene only; the player uses their own deck.

Simulated win rate of a bot holding an official deck (ละลายเกาะ / หลุมพลาง), enemy at hard level, 60 games each (boss 120):

| Duel | Win rate |
|---|---|
| Opening POINT (lent SATOSHI deck, easy) | 91% |
| LUCKY (LP +20) | 79 / 56 |
| CHAEM (LP +60) | 80 / 67 |
| JAOJAY (LP +10) | 84 / 60 |
| CUTIE (LP +10) | 65 / 69 |
| NORMAN (LP +70, Evolution) | 94 / 84 |
| POINT, chapter 2 | 70 / 67 |
| Boss OUFILLING (LP +70, 1 extra card) | 53 / 51 |

Decks were redone on 2027-01-01 (owner: "cards must belong to the character"): allies come from Fusion, Story combos and the same team, RAT THUNDER is out of every deck (150 games each).

Tests: `tests/campaign-satoshi.test.ts`, `scripts/story-satoshi-e2e.cjs`.
