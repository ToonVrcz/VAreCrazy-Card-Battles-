# HTML/CSS prototypes
Each file is a single page that links `../dist/tokens.css` and reads art from `../../assets/` (nothing is copied or moved).
Render both orientations: `node scripts/design-shot.cjs design/prototypes/tournament-hub.html` → `design/exports/html/<name>-port.png` and `-land.png` (390×844 and 844×390).
Prototypes are never loaded by the game. When one is approved, it is ported into `public/play.html` in a separate branch with a preview link first.
