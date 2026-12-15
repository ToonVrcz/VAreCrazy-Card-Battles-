# TEST_BASELINE — 2026-12-15

Audited ref: `main` @ `4c24bb0` + splash merge (branch `audit/full-game-2026-12-15`, docs only). Node v22.23.5, vitest 5.1.0.

| Check | Command | Result |
|---|---|---|
| Full suite | `npx vitest run` | **107 files passed (107); 963 tests passed, 1 skipped, 0 failed** (re-run after adding migration 084 + `tests/rls-public-tables.test.ts`; first run was 106 files / 961 tests, 778 s) |
| Browser bundle | `npx esbuild src/play-entry.ts --bundle --format=iife --global-name=VCZE --minify --charset=utf8` vs `public/engine.js` | byte-identical (`cmp`) |
| Admin tools bundle | `npx esbuild src/admin-entry.ts ... --global-name=VCZX` vs `public/admin-tools.js` | byte-identical |
| XSS lint | `npx vitest run tests/xss-allowlist-lint.test.ts` | 124 pass (earlier this session) |

Skipped: the `describe.skipIf(!can)` blocks in `tests/xss-dom.test.ts` (browser DOM tests; skip when Playwright is unavailable). Not run: Tournament/CMS browser e2e scripts (`scripts/*-e2e.cjs`), edge-bundle byte comparison (needs the deployed function body), migration down/up replay on a disposable DB beyond what the test suite does.
No `typecheck`/`lint` script and no `tsconfig.json` exist (package.json has only `test` and `dev`).
