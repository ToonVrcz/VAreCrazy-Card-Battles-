import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { validateScript, getScript } from '../src/server/campaign-script';
import { seedPool } from './helpers/seed-pool';

const pool = seedPool();   // seedPool covers toon + support + spell + trap seeds
const s = () => getScript('follow-you')!;
const strings = (o: unknown, out: string[] = []): string[] => { if (typeof o === 'string') out.push(o); else if (Array.isArray(o)) o.forEach(x => strings(x, out)); else if (o && typeof o === 'object') Object.values(o).forEach(x => strings(x, out)); return out; };
const keysOf = (nodes: any[]): string[] => nodes.flatMap(n => n.kind === 'scene' ? [n.bg, n.img].filter(Boolean) : n.kind === 'hub' ? n.targets.flatMap((t: any) => [...keysOf(t.before), ...keysOf(t.after)]) : []);

describe('Follow You script', () => {
  it('the real script validates', () => { // Signature/draw Spell+Trap cards live in DB migrations, not the seed pool, so only those lookups are ignored here.
    expect(validateScript(s(), pool).filter(p => !/enemy deck: ไม่พบการ์ด (SPL|TRP)-/.test(p))).toEqual([]); });
  it("has the five items and the seven duels (six from the handoff + GOD WA final)", () => {
    expect(s().items.map(i => i.id)).toEqual(['tumbler', 'shirt', 'orb', 'cap', 'relic-stand']);
    expect(s().duels.map(d => d.id)).toEqual(['opening-godwa', 'pk', 'guideten', 'lalaping', 'bobo', 'asuna', 'final-godwa']);
    expect(s().duels[0].pays).toBe(false);
    expect(s().duels.slice(1, 6).map(d => [d.pays, d.item])).toEqual([[true, 'tumbler'], [true, 'shirt'], [true, 'orb'], [true, 'cap'], [true, 'relic-stand']]);
    expect(s().chapters.map(c => c.id)).toEqual(['c1-find-the-pup', 'c2-ritual']);
  });
  it('PK grants the tumbler, Guide ten the shirt, LALAPING the orb, BOBO the cap, ASUNA the relic stand', () => {
    const by = Object.fromEntries(s().duels.map(d => [d.id, d.item])); expect(by).toMatchObject({ pk: 'tumbler', guideten: 'shirt', lalaping: 'orb', bobo: 'cap', asuna: 'relic-stand' });
  });
  it('ASUNA\'s reveal is only in her "after" scenes', () => {
    const hub: any = s().chapters[0].nodes.find(n => n.kind === 'hub');
    for (const t of hub.targets) { const spoiler = (ns: any[]) => ns.some(n => n.spoiler || n.lines.some((l: any) => l.spoiler)); expect(spoiler(t.before)).toBe(false); expect(spoiler(t.after)).toBe(t.id === 'asuna'); }
    const outside = s().chapters.flatMap(c => c.nodes).filter((n: any) => n.kind === 'scene' && (n.spoiler || n.lines.some((l: any) => l.spoiler))); expect(outside).toEqual([]);
  });
  it('no player-visible text contains "1GOKU"', () => {
    const { duels, ...visible } = s() as any; const txt = strings({ ...visible, duels: duels.map((d: any) => ({ enemyName: d.enemyName })) });
    expect(txt.filter(t => /1GOKU/i.test(t) && !/^1GOKU-015$/.test(t))).toEqual([]);
  });
  it('every art key used by the script has a file', () => {
    const keys = new Set<string>([s().cover, ...s().chapters.flatMap(c => keysOf(c.nodes as any[]))]);
    const hub: any = s().chapters[0].nodes.find(n => n.kind === 'hub'); hub.targets.forEach((t: any) => keys.add('card-' + t.card));
    const lines = (ns: any[]): any[] => ns.flatMap(n => n.kind === 'scene' ? n.lines : n.kind === 'hub' ? n.targets.flatMap((t: any) => [...lines(t.before), ...lines(t.after)]) : []);
    s().chapters.forEach(c => lines(c.nodes as any[]).forEach(l => l.portrait && keys.add(l.portrait)));
    for (const k of keys) expect(existsSync(`assets/story/follow-you/${k}.webp`), k).toBe(true);
  });
});
