import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// A finished tournament was polled every 5 s by every open page (558 of 876 calls on 2026-12-25).
const html = readFileSync('public/play.html', 'utf8'), line = (n: string) => html.match(new RegExp(`(?:async )?function ${n}\\([\\s\\S]*?\\n(?=(?:async )?function |let |const |/\\*)`))![0];
function world(tour: any, match: any) {
  const calls: string[] = [], store: any = { K: 'T' };
  const src = `let TNM=null,TNOFF=0,TNSKIP=0;const TNK='K',PK='p',TNRULES=new Map(),document={body:{classList:{contains:()=>true}}},tnBarUpdate=()=>{},Date={now:()=>clock.t};` + line('tnTrack') + line('tnAfterDone') + line('tnRefresh') + 'return tnRefresh';
  const clock = { t: 1e6 };
  const f = new Function('API', 'tnGet', 'tnSet', 'clock', src)(async (p: string) => { calls.push(p); return p.endsWith('my-match') ? { ...match, now: 1e6 } : tour; }, (k: string) => store[k] ?? null, (k: string, v: any) => { store[k] = v; }, clock);
  return { calls, store, run: async (n: number) => { for (let i = 0; i < n; i++) { await f(); clock.t += 5000; } } };
}
const T = (status: string, me: string) => ({ tournament: { id: 'T', status, settings: { cardRules: {} } }, mine: { status: me } });
describe('tournament polling', () => {
  it('stops for good once the tournament is finished', async () => { const w = world(T('finished', 'active'), { status: 'done' }); await w.run(50); expect(w.store.K).toBeNull(); expect(w.calls).toHaveLength(2); });
  it('stops when I am knocked out', async () => { const w = world(T('running', 'eliminated'), { status: 'done' }); await w.run(50); expect(w.calls).toHaveLength(2); });
  it('keeps looking for my next round every 10 s while I am still in', async () => { const w = world(T('running', 'active'), { status: 'done' }); await w.run(12); expect(w.store.K).toBe('T'); expect(w.calls.filter(c => c.endsWith('my-match'))).toHaveLength(6); });
  it('keeps the 5 s pace while a match is being prepared', async () => { const w = world(T('running', 'active'), { status: 'prep' }); await w.run(12); expect(w.calls).toHaveLength(12); });
});
