# Design workflow — VAreCrazy Card Battles
Goal: pick the tool that fits the job, never be tied to one program. **Nothing here changes the live game**: `public/play.html`, game logic, database and API stay untouched until a design is approved and ported on its own branch (preview link first, then wait for "Deploy").

## Which tool for which job
| Tool | Use when | Status (2026-12-15) |
|---|---|---|
| **HTML/CSS prototype** (default) | You want to *see* a screen fast, portrait + landscape, using real art and the shared tokens | Works. `design/prototypes/`, render with `scripts/design-shot.cjs` |
| **Figma** | A designer-editable file, AI image generation, handing frames to people | Connected, but the Starter plan's tool-call limit was reached on 2026-12-15 (resets/upgrade is the owner's call; paid). File: "VAreCrazy Tournament UI" (key `5v9iWxkSjp5LP4GtiaI424`), team "VAreCrazy Board Game". Old Figma work and node ids in CLAUDE.md are untouched |
| **Penpot** (free, open source) | Same as Figma without the plan limit | **No MCP connection in this setup.** Needs a Penpot account + its MCP server installed by the owner; until then import `design/tokens.json` by hand (Penpot reads DTCG token files) |
| **GitHub design system** | Tokens, exported art and prototypes that every tool and the frontend read | This folder |

## Shared design tokens
- Source of truth: `design/tokens.json` (W3C DTCG). Values were read from the current game, unchanged.
- Build: `node scripts/build-tokens.mjs` writes `design/dist/tokens.css` (CSS variables `--vcz-*`) and `design/dist/tokens.tokens-studio.json` (Figma "Tokens Studio" plugin). A test fails if the committed dist is stale.
- **Penpot:** import `design/tokens.json` directly. **Figma:** load `tokens.tokens-studio.json` in Tokens Studio. **Frontend:** link `design/dist/tokens.css` in prototypes; the live game does not use it yet (porting is a separate, approved step).
- Change a value: edit `tokens.json` → rebuild → commit both → tell the other tools to re-import.

## Handing design assets to GitHub
1. Work on a branch (`design/<topic>`), never on `main`.
2. Put exports under `design/exports/<tool>/<screen>-<port|land>.png` (tool = `figma`, `penpot`, `html`). Final game art that ships goes where it always went (`assets/...`); **never overwrite or delete existing assets** — add new files with new names.
3. Source files live in their tool (Figma/Penpot); record the link or file key in this README's table.
4. Open a preview link, get the owner's OK, then port into `play.html` on a separate branch.

## HTML/CSS prototype loop
`design/prototypes/*.html` + `node scripts/design-shot.cjs <file>` → portrait (390×844) and landscape (844×390) PNGs. Same functions in both orientations; no needed button below the fold; card names, not ids.
