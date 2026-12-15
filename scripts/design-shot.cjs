// Renders a prototype page in phone portrait and landscape. Run: node scripts/design-shot.cjs design/prototypes/<file>.html
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const file = process.argv[2]; if (!file) { console.error('usage: node scripts/design-shot.cjs <html file>'); process.exit(1); }
  const name = path.basename(file, '.html'), out = path.join('design', 'exports', 'html'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const [tag, w, h] of [['port', 390, 844], ['land', 844, 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto('file://' + path.resolve(file)); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(out, `${name}-${tag}.png`) }); console.log('wrote', path.join(out, `${name}-${tag}.png`));
  }
  await b.close();
})();
