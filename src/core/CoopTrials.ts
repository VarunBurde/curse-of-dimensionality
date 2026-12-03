/**
 * Co-op: every dimension has ten stages. A world's own puzzles come first; then, just before its
 * breakout, the team is lifted into an arena between worlds for "team trials" until the world has
 * ten stages in all. 4D is different: its last stage is THE TESSERACT, a glowing cube of space
 * that the team charges together until it opens a portal straight into 5D (it takes the place of
 * 4D's own breakout).
 *
 * Kept free of Three.js and the DOM: the plan, the lock titles and the words for each trial live
 * here, and the arena that plays them lives in src/chambers/coop/TrialArena.ts.
 */

import type { Goal } from './Goals';

export type TrialKind = 'motes' | 'plates' | 'bells' | 'dials' | 'tesseract';

export const STAGES_PER_DIMENSION = 10;
export const TESSERACT_STAGE = 4;

export interface TrialSpec {
  kind: TrialKind;
  /** 0 for the first trial of its kind in this world, 1 for the harder second one. */
  tier: number;
  title: string;
  /** The trial's name without the "TEAM TRIAL" prefix (shown in the arena). */
  name: string;
  goal: Goal;
  intro: string;
  hint: string;
}

export interface TrialPlan {
  stage: number;
  /** How many locks the world itself has (the last is its breakout). */
  innerCount: number;
  trials: TrialSpec[];
  /** 4D: the last trial is the Tesseract, and finishing it finishes the stage. */
  tesseract: boolean;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Per dimension: names for the gathering, plates, bells and mirrors trials. */
const NAMES: [string, string, string, string][] = [
  ['GATHER THE SCATTERED NOTES', 'THREE STILL POINTS', 'CALL AND ANSWER', 'AIM THE THREE VOICES'],
  ['BEADS ON THE THREAD', 'HOLD THE THREE KNOTS', 'THE ECHO ROUND', 'TURN THE SONAR HORNS'],
  ['INK DROPS ON THE PAGE', 'THREE CORNERS OF THE PAGE', 'THE PAPER CHIMES', 'TURN THE PAPER MIRRORS'],
  ['HANUMĀN’S SCATTERED FRUIT', 'THE THREE PILLARS', 'TEMPLE BELLS IN TURN', 'AIM THE TEMPLE LAMPS'],
  ['SHARDS OF THE HYPERCUBE', 'THREE CELLS AT ONCE', 'THE W-CHIMES', 'TURN THE W-MIRRORS'],
  ['MOMENTS SPILLED FROM TIME', 'THREE CLOCKS STOPPED', 'THE HOURS IN ORDER', 'SET THE SUNDIALS'],
  ['SEEDS OF EVERY CHOICE', 'THREE FORKS HELD', 'THE BRANCH BELLS', 'TURN THE SIGNPOSTS'],
  ['DROPS OF GAṄGĀ', 'THREE WORLDS AT ONCE', 'THE RIVER CHIMES', 'AIM THE RAINBOW PRISMS'],
  ['SPARKS OF MATTER', 'THREE FORGES', 'ŚIVA’S DRUM', 'AIM THE STAR-FIRE'],
  ['FALLING STARS', 'THREE WEIGHTS ON THE SCALE', 'THE LAW BELLS', 'TURN THE GRAVITY DIALS'],
  ['HIDDEN PETALS', 'THREE CURLED KNOTS', 'THE VEENA STRINGS', 'TUNE THE LOTUS MIRRORS'],
  ['BUBBLES OF UNIVERSES', 'THREE BRANES', 'THE BREATH IN TURN', 'AIM THE THREE LIGHTS'],
];

const KINDS: Exclude<TrialKind, 'tesseract'>[] = ['motes', 'plates', 'bells', 'dials'];

function words(kind: TrialKind, name: string): { goal: Goal; intro: string; hint: string } {
  switch (kind) {
    case 'motes':
      return {
        goal: { goal: `${name}: gather every glowing mote in the arena. Each of you gathers your own colour.`, how: 'Walk (WASD / arrows) into the motes in your colour. The team needs all of them.' },
        intro: 'A team trial, between worlds. The motes are scattered all over the arena, and each one answers only to its own colour. Gather yours, and help your friends find theirs.',
        hint: 'Only motes in YOUR colour can be gathered by you. Look for the ones still glowing, and call your friends over to theirs.',
      };
    case 'plates':
      return {
        goal: { goal: `${name}: light all three plates at the same moment.`, how: 'Stand on the plate in your colour. It stays lit for a few seconds after you step off.' },
        intro: 'Three plates, one for each colour. They must all be lit at once. Count down together, and step on!',
        hint: 'A plate stays lit only a few seconds after you leave it. Stand on yours and wait for your friends to stand on theirs.',
      };
    case 'bells':
      return {
        goal: { goal: `${name}: ring the bells in the order the arena shows.`, how: 'Watch the lights above the bells, then walk to your bell and press SPACE when it is its turn.' },
        intro: 'The bells will play a tune. Watch it, then ring it back in the same order. Each bell belongs to one of you, so you must take turns.',
        hint: 'The glowing ring around a bell means "ring me now". A wrong bell starts the tune again: watch it once more.',
      };
    case 'dials':
      return {
        goal: { goal: `${name}: turn the three mirrors so every beam strikes the crystal in the middle.`, how: 'Stand beside the mirror in your colour and press SPACE to turn it one step.' },
        intro: 'Three mirrors, three beams. When all three beams meet in the crystal, the way opens.',
        hint: 'A mirror’s beam turns green when it hits the crystal. Turn yours one step at a time with SPACE.',
      };
    case 'tesseract':
      return {
        goal: { goal: 'THE TESSERACT: charge the glowing cube together, then step through its portal into 5D.', how: 'Hold SPACE at the pylon in your colour until it is full. When the cube opens, walk into the portal.' },
        intro:
          'There it is: the Tesseract, a cube of blue fire that is really a four-dimensional cube turning through W. Whoever charges it can open a door to anywhere. Charge it together, and it will open the way to 5D.',
        hint: 'Each pylon fills only while its own player holds SPACE beside it. When every pylon is full, the cube opens: walk into the light at its heart.',
      };
  }
}

function spec(stage: number, kind: TrialKind, tier: number, number: number): TrialSpec {
  const base = kind === 'tesseract' ? 'THE TESSERACT' : NAMES[stage]?.[KINDS.indexOf(kind)] ?? 'TEAM TRIAL';
  const name = tier > 0 ? `${base} II` : base;
  const w = words(kind, name);
  const title = kind === 'tesseract' ? 'FINALE · THE TESSERACT (4D → 5D)' : `TEAM TRIAL ${ROMAN[number] ?? number + 1} · ${name}`;
  return { kind, tier, title, name, ...w };
}

/**
 * The trials a world gets in co-op, for a world with `innerCount` locks of its own.
 * Null when it already has ten (2D's storybook).
 */
export function planFor(stage: number, innerCount: number): TrialPlan | null {
  const tesseract = stage === TESSERACT_STAGE;
  // The world keeps its puzzles and its breakout; the trials fill the rest. In 4D the Tesseract
  // takes the breakout's place, so it counts as one of the trials.
  const regular = Math.max(0, STAGES_PER_DIMENSION - innerCount);
  if (regular === 0 && !tesseract) return null;
  const trials: TrialSpec[] = [];
  for (let i = 0; i < regular; i++) {
    const kind = KINDS[(i + stage) % KINDS.length];
    trials.push(spec(stage, kind, Math.floor(i / KINDS.length), i));
  }
  if (tesseract) trials.push(spec(stage, 'tesseract', 0, regular));
  return { stage, innerCount, trials, tesseract };
}

/** What a combined lock index means: one of the world's own locks, or a trial. */
export type LockSlot = { kind: 'inner'; lock: number } | { kind: 'trial'; trial: number };

export function lockCount(plan: TrialPlan): number {
  return plan.innerCount - 1 + plan.trials.length + (plan.tesseract ? 0 : 1);
}

export function lockSlot(plan: TrialPlan, combined: number): LockSlot {
  const innerLast = plan.innerCount - 1;
  const c = Math.max(0, Math.min(lockCount(plan) - 1, combined));
  if (c < innerLast) return { kind: 'inner', lock: c };
  const t = c - innerLast;
  if (t < plan.trials.length) return { kind: 'trial', trial: t };
  return { kind: 'inner', lock: innerLast };
}

/** A world lock's index in the combined list (its breakout comes after every trial). */
export function toCombined(plan: TrialPlan, innerLock: number): number {
  const innerLast = plan.innerCount - 1;
  if (innerLock < innerLast) return innerLock;
  return plan.tesseract ? lockCount(plan) - 1 : innerLast + plan.trials.length;
}

/** The world's lock titles with the trials slotted in before its breakout. */
export function combinedTitles(plan: TrialPlan, innerTitles: string[]): string[] {
  const innerLast = plan.innerCount - 1;
  const out = innerTitles.slice(0, innerLast);
  for (const t of plan.trials) out.push(t.title);
  if (!plan.tesseract) out.push(innerTitles[innerLast]);
  return out;
}

// ───────────── the plan for the stage being played (set by the app when it mounts a stage) ─────────────

let active: TrialPlan | null = null;

export function setActiveTrialPlan(plan: TrialPlan | null): void {
  active = plan;
}

export function activeTrialPlan(stage: number): TrialPlan | null {
  return active && active.stage === stage ? active : null;
}

/** The slot for this stage's lock, given whatever plan is active (no plan: the world's own lock). */
export function activeSlot(stage: number, lock: number): LockSlot {
  const plan = activeTrialPlan(stage);
  return plan ? lockSlot(plan, lock) : { kind: 'inner', lock };
}

export function activeTrial(stage: number, lock: number): TrialSpec | null {
  const plan = activeTrialPlan(stage);
  if (!plan) return null;
  const slot = lockSlot(plan, lock);
  return slot.kind === 'trial' ? plan.trials[slot.trial] : null;
}
