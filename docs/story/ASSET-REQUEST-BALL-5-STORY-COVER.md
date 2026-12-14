# Asset Request #5 — Cover art for "Follow You" (Story Mode) — for Ball

Goal: a cover that makes people WANT to tap Story Mode. The current cover (`assets/story/follow-you/cover.webp`) is just a crop of an in-story scene (op-05). It is a placeholder. Make a real key-art poster.

## Story context (keep the characters faithful)
- Hero: the young Demon Summoner (black hair, white/purple coat, brown belts, fingerless glove, purple tarot-style summon cards).
- Companion: the big purple wolf "Follow You" (red eyes, scar, gold collar with a purple gem).
- World: floating castle, waterfalls, sunset sky, purple magic. Rivals/allies appear later (Goku-like fighter, PK cat, Asuna, Bobo the pug, Lalaping). Use existing art in `assets/story/follow-you/` (`op-05.webp`, `hub-01.webp`, `portrait-*.webp`, `card-FOLLOW-YOU-015.webp`) as the character reference. Do not redesign them.

## Composition (must be eye-catching)
- One strong focal point: hero in a dynamic pose reaching toward camera, wolf looming behind him, summon cards bursting around.
- Dramatic light: purple magic glow + warm gold sunset rim light, high contrast, clear silhouette even at thumbnail size.
- Depth: foreground cards/sparks, midground characters, background castle. Leave the lower 30% and the left 35% calmer so real text can sit there.
- Same style and palette as the lobby (dark purple + gold). Not generic, not blurry, no melted details, no extra fingers.
- **No text, no logo baked in** (the game puts real text on top).

## Files (PNG or WebP, sRGB) → `assets/story/follow-you/`
| File | Size (min) | Use |
|------|-----------|-----|
| `cover-wide.png` | 2400×1350 (16:9) | Event slide on the lobby, Story home banner |
| `cover-tall.png` | 1350×2400 (9:16) | Portrait phone Story home |
| `cover-square.png` | 1600×1600 | Share image / small cards |
| `cover-title.png` (optional) | 1600 px wide, transparent | "FOLLOW YOU" title lockup, gold metal letters in the same style as the VAreCrazy logo (`assets/lobby/ui/logo-landscape.png`) |

Safe area: keep faces and the wolf's eyes inside the central 60% so cropping to 4:3 or 1:1 still works.

## Checklist
- Readable at 300 px wide.
- Characters match the existing story art.
- No baked text. No watermark.
- File names exactly as above.

Note: do NOT merge or deploy. Send/push the files; Claude places them in the game.
