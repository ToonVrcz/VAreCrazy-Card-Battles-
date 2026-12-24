// Story Mode script types (pure; shared by the server validator and the browser bundle). In code the feature is called "campaign" because
// "story" already means card Story links in the engine.
import type { BotLevel } from './bot.ts';
export type Line = { who: string; text: string; portrait?: string; spoiler?: boolean };
/** bg / img are art keys: /assets/story/<story id>/<key>.webp */
export type SceneNode = { kind: 'scene'; bg?: string; img?: string; lines: Line[]; spoiler?: boolean };
export type Target = { id: string; label: string; card: string; before: SceneNode[]; duel: string; after: SceneNode[]; map?: { x: number; y: number } };   // map = marker position on the hub world map, in % (0-100)
/** Scenes on the road, played when the player returns to the map with exactly `at` targets cleared. */
export type Interlude = { at: number; scenes: SceneNode[] };
export type HubNode = { kind: 'hub'; prompt: string; targets: Target[]; interludes?: Interlude[] };
export type Node = SceneNode | HubNode | { kind: 'duel'; duel: string } | { kind: 'end'; text: string };
export type DuelDef = { id: string; enemyName: string; enemyCard: string; deck: string[]; evo?: string[]; level: BotLevel; playerDeck?: string[]; pays: boolean; item?: string; rewardCard?: string; bonusLp?: number; bonusDraw?: number };
export interface Script { id: string; title: string; subtitle?: string; cover: string; items: { id: string; name: string; art?: string }[]; duels: DuelDef[]; chapters: { id: string; title: string; nodes: Node[] }[] }
export type PublicDuel = Omit<DuelDef, 'deck' | 'evo' | 'playerDeck'> & { fixedDeck: boolean };
export type PublicScript = Omit<Script, 'duels'> & { duels: PublicDuel[] };
