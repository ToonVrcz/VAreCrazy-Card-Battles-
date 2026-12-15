// Audit helper (read-only): maps every seed card to runtime support. Run: npx tsx scripts/audit-card-runtime.ts
import { readFileSync, readdirSync } from 'node:fs';
import { parseEffect } from '../src/engine/effects.ts';
import { validateSupport } from '../src/engine/support-registry.ts';
const game = readFileSync('src/engine/game.ts', 'utf8');
const files = readdirSync('db/seed').filter(f => /cards.*\.json$/.test(f));
const rows: any[] = []; for (const f of files) for (const c of JSON.parse(readFileSync('db/seed/' + f, 'utf8'))) rows.push({ ...c, _f: f });
const out: any[] = []; let effTotal = 0, effBad: string[] = [];
for (const c of rows) {
  const id = c.character_id, t = c.card_type; let status = 'ok', note = '';
  if (t === 'character') {
    for (const e of c.effects ?? []) { effTotal++; if (!parseEffect(e)) { effBad.push(id + ': ' + (e.description ?? e.action_text)); status = 'EFFECT_NOT_EXECUTABLE'; } }
  } else if (t === 'spell' || t === 'trap') {
    if (c.support) { const v = validateSupport(c.support, { cardType: t }); if (v.errors.length) { status = 'SUPPORT_INVALID'; note = v.errors.join('; '); } }
    else { const hard = game.includes(`'${id}'`) || game.includes(`"${id}"`); status = hard ? 'legacy_hardcoded_by_id' : 'NO_RUNTIME_FOUND'; }
  } else if (t === 'evolution' || t === 'fusion') { status = game.includes(`'${t}'`) ? 'ok' : 'check'; }
  out.push({ id, type: t, level: c.level ?? '', status, note });
}
const by: Record<string, number> = {}; for (const o of out) by[o.status] = (by[o.status] ?? 0) + 1;
console.log(JSON.stringify({ cards: out.length, effectsChecked: effTotal, byStatus: by, badEffects: effBad, notOk: out.filter(o => !['ok', 'legacy_hardcoded_by_id'].includes(o.status)) }, null, 1));
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('docs/system-audit', { recursive: true });
writeFileSync('docs/system-audit/CARD_RUNTIME_COMPATIBILITY.csv', 'id,type,level,status,note\n' + out.map(o => [o.id, o.type, o.level, o.status, '"' + o.note.replace(/"/g, "'") + '"'].join(',')).join('\n') + '\n');
