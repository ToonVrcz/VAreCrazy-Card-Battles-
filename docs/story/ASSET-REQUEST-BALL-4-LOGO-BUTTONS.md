# Asset Request #4 — Logo, Play button, menu icons, button frames (for Ball)

Branch: `feat/story-hub-modern-rpg-impl` (PR #53). Style: same dark-purple gothic + gold as the approved lobby (see `assets/lobby/lobby-art.jpg` for the current look, `assets/lobby/old/lobby-art-v1.jpg` for the original concept).

## General rules
- PNG with **real transparent background** (no baked checkerboard, no dark box around it).
- **No text baked in** except the logo itself. Buttons are delivered BLANK; the game puts real Thai/English text on top.
- Sharp, no blur, not "AI-looking" (no melted gold, no random runes). Crisp gold edges, clean glow.
- Deliver big (2x what is listed is fine). Put files in `assets/lobby/ui/`.

## List
| # | File | Size (min) | What |
|---|------|-----------|------|
| 1 | `logo-landscape.png` | 1200 px wide | "VAreCrazy Card Battle" logo, transparent. Used top-left of the lobby (shown ~350 px wide). |
| 2 | `logo-portrait.png` | 1200 px wide | Same logo, version that stays readable at ~200 px wide (phone top bar). Do not shrink to "VC". |
| 3 | `btn-play.png` | 1400×600 | Big purple/gold "Play" medallion, **blank** (no text), with the card fan behind it. Glow inside the canvas. |
| 4 | `btn-play-portrait.png` | 1200×420 | Wide, flat version of the Play button for the phone layout, blank. |
| 5 | `btn-frame.png` | 800×200 | Blank gold-framed dark-purple button (for Quick match / Join code / Create room / Public rooms). Must stretch horizontally without breaking the corners (give 9-slice margins ≈ 60 px, tell us the numbers). |
| 6 | `btn-frame-active.png` | 800×200 | Same frame, "pressed/selected" look (brighter gold + purple glow). |
| 7 | `icon-lobby.png` `icon-collection.png` `icon-deck.png` `icon-shop.png` `icon-ranking.png` `icon-history.png` `icon-profile.png` | 256×256 each | Menu icons in one consistent gold-line style, transparent. Replace the current emoji. |

## Where they are used (so you can see the size on screen)
- Logo: top-left corner of lobby, over the dark castle background.
- Play button: centre bottom of lobby, in front of Toon's coat (dark red/black area), so it must read well on dark.
- Button frames: row under the Play button, 4 buttons ~208×80 px at 1672-wide canvas.
- Menu icons: top bar, ~50 px tall, on a dark purple plate.

## Checklist before sending
- Alpha channel checked on a white and a black background.
- No text in buttons/icons.
- Same gold colour and same line weight across all files.
- File names exactly as above.

Note: do NOT merge or deploy. Push or send the files to Toon; Claude places them in the game.
