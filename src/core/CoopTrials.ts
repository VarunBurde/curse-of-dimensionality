/**
 * Every dimension has ten stages, alone or in co-op. A world's own puzzles come first; then, just before its
 * breakout, the team is lifted into an arena between worlds for "team trials" until the world has
 * ten stages in all. 4D is different: its last stage is THE TESSERACT, a glowing cube of space
 * that the team charges together until it opens a portal straight into 5D (it takes the place of
 * 4D's own breakout).
 *
 * Every trial is a different puzzle (src/core/TrialCatalog.ts): none is used twice in the game.
 * Kept free of Three.js and the DOM; the arena that plays them is src/chambers/coop/TrialArena.ts.
 */

import type { Goal } from './Goals';
import { TESSERACT_WORDS, TRIAL_CATALOG, TrialWords } from './TrialCatalog';
import { dimensionRule } from './DimensionGrammar';

export const STAGES_PER_DIMENSION = 10;
export const TESSERACT_STAGE = 4;

export interface TrialSpec {
  /** The puzzle's id (its mechanics live under this id in src/chambers/coop/puzzles). */
  id: string;
  title: string;
  /** The trial's name without the "TRIAL" prefix. */
  name: string;
  goal: Goal;
  intro: string;
  hint: string;
  /** The kind of puzzle (unique in the game) and the real science behind it. */
  pattern: string;
  science: string;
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

function spec(words: TrialWords, number: number, stage: number): TrialSpec {
  const title = words.id === 'tesseract' ? 'FINALE · THE TESSERACT (4D → 5D)' : `TRIAL ${ROMAN[number] ?? number + 1} · ${words.name}`;
  // The first trial of a world says the rule they all share; every trial ends with its real science
  const rule = number === 0 ? dimensionRule(stage) : null;
  const intro = `${rule ? `${rule.intro} ` : ''}${words.intro} Real science: ${words.science}`;
  return {
    id: words.id,
    title,
    name: words.name,
    goal: { goal: words.id === 'tesseract' ? words.goal : `${words.name}: ${words.goal}`, how: words.how },
    intro,
    hint: words.hint,
    pattern: words.pattern,
    science: words.science,
  };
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
  const own = TRIAL_CATALOG[stage] ?? [];
  // (Every world's catalogue holds enough unique puzzles for its form with the fewest of its own)
  const trials: TrialSpec[] = own.slice(0, regular).map((words, i) => spec(words, i, stage));
  if (tesseract) trials.push(spec(TESSERACT_WORDS, trials.length, stage));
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
