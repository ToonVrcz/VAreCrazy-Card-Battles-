// Browser bundle for the play screen: engine + bot + all seed cards (images/text for the UI).
import * as G from './engine/game';
import { botPick } from './engine/bot';
import { viewEvents, formatEvent, createNotifier, squash } from './engine/events';
import toon from '../db/seed/toon-cards.json' with { type: 'json' };
import support from '../db/seed/support-cards.json' with { type: 'json' };
import traps from '../db/seed/trap-cards.json' with { type: 'json' };
import { parseEffect } from './engine/effects';
import counterTrap4 from '../db/seed/counter-trap-4.json' with { type: 'json' };
import fusionPairs from '../db/seed/fusion-pairs.json' with { type: 'json' };
import storyLinks from '../db/seed/story-links.json' with { type: 'json' };
import spells from '../db/seed/spell-cards.json' with { type: 'json' };
import signature from '../db/seed/signature-cards.json' with { type: 'json' };
import elementCards from '../db/seed/element-cards.json' with { type: 'json' };
import signatureB from '../db/seed/signature-cards-b.json' with { type: 'json' };
import counterTrap from '../db/seed/counter-trap.json' with { type: 'json' };
import drawCards from '../db/seed/draw-cards.json' with { type: 'json' };
import * as exam from './engine/exam';
export { exam };
import * as storyFlow from './engine/story-flow';
export { storyFlow };
import * as tournamentRules from './engine/tournament-rules';
import * as tournamentTime from './engine/tournament-time';
import * as tournamentPairing from './engine/tournament-pairing';
export { tournamentRules, tournamentTime, tournamentPairing };
import * as nextAction from './engine/next-action';
export { nextAction };
import * as animQueue from './engine/anim-queue';
export { animQueue };
export const pairs: G.FusionPair[] = fusionPairs as any;
export const story: G.StoryLink[] = storyLinks as any;
export const engine = { ...G, botPick, viewEvents, formatEvent, createNotifier, squash };
export const defs = [...toon, ...support, ...traps, ...spells, ...signature, ...signatureB, ...counterTrap, ...counterTrap4, ...elementCards, ...drawCards].map((c: any) => ({
  id: c.character_id, name: c.name, type: c.card_type, level: c.level ?? null, chain: c.chain_key ?? null, chainName: c.chain_name ?? null,
  hp: c.hp ?? null, atk: c.atk ?? null, def: c.def ?? 0, element: c.element ?? null, support: c.support ?? undefined, img: '/' + c.image_path,
  text: c.rules_text ?? '', flavor: c.flavor_text ?? '', fx: (c.effects ?? []).map((e: any) => ({ t: e.description, ok: !!parseEffect(e) })),
  effects: (c.effects ?? []).map(parseEffect).filter(Boolean) }));
import * as perfGovernor from './engine/perf-governor';
export { perfGovernor };
import * as assetPlan from './engine/asset-plan';
export { assetPlan };
import * as learn from './engine/learn';
export { learn };
import * as arena from './engine/arena-deck';
export { arena };
