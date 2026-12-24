// Story Mode flow: pure functions that say which step of a script the player is on and where "next" leads. No I/O; shared by tests and the browser (VCZE.storyFlow).
import type { Script, SceneNode, HubNode, Target } from './story-types.ts';

export type Cursor = { c: number; n: number; t?: string; phase?: 'before' | 'duel' | 'after' | 'rematch' | 'road'; i: number; at?: number };
export type HubState = { id: string; label: string; card: string; cleared: boolean };
export type Step =
  | { kind: 'scene'; scene: SceneNode }
  | { kind: 'hub'; hub: HubNode; state: HubState[] }
  | { kind: 'duel'; duel: string; target?: string }
  | { kind: 'end'; text: string };
export type Cleared = ReadonlySet<string>;

const nodeAt = (s: Script, k: Cursor) => s.chapters[k.c]?.nodes[k.n];
const targetOf = (hub: HubNode, id?: string): Target | undefined => hub.targets.find(t => t.id === id);

export const startCursor = (_s: Script): Cursor => ({ c: 0, n: 0, i: 0 });

/** Where to continue when the player re-opens a story: the start if nothing is cleared, otherwise the first node that still blocks progress (an uncleared duel or an unfinished hub). */
export function resumeCursor(s: Script, cleared: Cleared): Cursor {
  if (!cleared.size) return startCursor(s);
  for (let c = 0; c < s.chapters.length; c++) for (let n = 0; n < s.chapters[c].nodes.length; n++) {
    const nd = s.chapters[c].nodes[n];
    if (nd.kind === 'duel' && !cleared.has(nd.duel)) return { c, n, i: 0 };
    if (nd.kind === 'hub' && !nd.targets.every(t => cleared.has(t.duel))) return { c, n, i: 0 };
  }
  const c = s.chapters.length - 1; return { c, n: s.chapters[c].nodes.length - 1, i: 0 };
}

export function stepAt(s: Script, k: Cursor, cleared: Cleared): Step {
  const nd = nodeAt(s, k); if (!nd) throw new Error('story: cursor outside the script');
  if (nd.kind === 'scene') return { kind: 'scene', scene: nd };
  if (nd.kind === 'duel') return { kind: 'duel', duel: nd.duel };
  if (nd.kind === 'end') return { kind: 'end', text: nd.text };
  if (k.phase === 'road') { const sc = nd.interludes?.find(x => x.at === k.at)?.scenes[k.i]; if (sc) return { kind: 'scene', scene: sc }; }
  const t = targetOf(nd, k.t);
  if (!t) return { kind: 'hub', hub: nd, state: nd.targets.map(x => ({ id: x.id, label: x.label, card: x.card, cleared: cleared.has(x.duel) })) };
  if (k.phase === 'before' && t.before[k.i]) return { kind: 'scene', scene: t.before[k.i] };
  if (k.phase === 'after' && cleared.has(t.duel) && t.after[k.i]) return { kind: 'scene', scene: t.after[k.i] };   // the "after" scenes (reward, reveal) only exist once the duel is won
  return { kind: 'duel', duel: t.duel, target: t.id };
}

export function advance(s: Script, k: Cursor, cleared: Cleared): Cursor {
  const nd = nodeAt(s, k); if (!nd || nd.kind === 'end') return k;
  const next = (): Cursor => (s.chapters[k.c].nodes[k.n + 1] ? { c: k.c, n: k.n + 1, i: 0 } : s.chapters[k.c + 1] ? { c: k.c + 1, n: 0, i: 0 } : k);   // the end of a chapter opens the next one
  if (nd.kind === 'scene') return next();
  if (nd.kind === 'duel') return cleared.has(nd.duel) ? next() : k;                       // a duel is a gate: it only opens when the duel is won
  if (k.phase === 'road') return nd.interludes?.find(x => x.at === k.at)?.scenes[k.i + 1] ? { ...k, i: k.i + 1 } : { c: k.c, n: k.n, i: 0 };
  const t = targetOf(nd, k.t);
  if (!t) return nd.targets.every(x => cleared.has(x.duel)) ? next() : k;                  // the hub opens the next chapter at 5/5
  const hub: Cursor = { c: k.c, n: k.n, i: 0 };
  const done = nd.targets.filter(x => cleared.has(x.duel)).length, road = nd.interludes?.find(x => x.at === done && x.scenes.length);
  const back: Cursor = road ? { ...hub, phase: 'road', at: road.at } : hub;                  // first win over a target: a road scene may play before the map (rematches skip it)
  if (k.phase === 'before') return k.i + 1 < t.before.length ? { ...k, i: k.i + 1 } : { ...k, phase: 'duel', i: 0 };
  if (k.phase === 'duel') return !cleared.has(t.duel) ? k : t.after.length ? { ...k, phase: 'after', i: 0 } : back;
  if (k.phase === 'rematch') return cleared.has(t.duel) ? hub : k;
  if (k.phase === 'after') return !cleared.has(t.duel) ? { ...k, phase: 'duel', i: 0 } : k.i + 1 < t.after.length ? { ...k, i: k.i + 1 } : back;
  return hub;
}

/** Picks a target on the hub. A target that is already cleared goes straight to its duel again (rematch: Point only, no replayed scenes). */
export function chooseTarget(s: Script, k: Cursor, targetId: string, cleared: Cleared = new Set()): Cursor {
  const nd = nodeAt(s, k); const t = nd && nd.kind === 'hub' ? targetOf(nd, targetId) : undefined;
  if (!t) throw new Error('story: unknown target ' + targetId);
  return cleared.has(t.duel) ? { c: k.c, n: k.n, t: t.id, phase: 'rematch', i: 0 } : { c: k.c, n: k.n, t: t.id, phase: t.before.length ? 'before' : 'duel', i: 0 };
}

export const itemsOf = (s: Script, cleared: Cleared): string[] => s.duels.filter(d => d.item && cleared.has(d.id)).map(d => d.item as string);
