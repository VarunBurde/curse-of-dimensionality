import { STAGE_CATALOG, StageMetadata } from './types';
import { activeTrialPlan, combinedTitles } from './CoopTrials';
import { StageForm, formFor } from './Form';
import { beingForm } from './BeingForms';
import { humanForm } from './HumanForms';

/** The other form's words (titles, goals, Nārada) when a stage is played in it; null: the stage's own. */
export function formText(stage: number, form: StageForm = formFor(stage)) {
  return form === 'being' ? beingForm(stage) : humanForm(stage);
}

/**
 * A stage's metadata in the form it is being played (5D–11D: human or being). The being form
 * has its own title, puzzles and controls; everything else (dimension, colour, timings) is shared.
 */
export function stageMeta(stage: number, form: StageForm = formFor(stage)): StageMetadata {
  const base = STAGE_CATALOG[stage];
  const b = formText(stage, form);
  if (!base || !b) return base;
  return { ...base, title: b.title, axesLabel: b.axesLabel, lockTitles: b.lockTitles, controlsHint: b.controlsHint };
}

/**
 * The stage as the player is playing it right now: in co-op, with the team trials slotted in
 * (ten stages per dimension). Chambers keep using stageMeta for their own locks; the HUD, the
 * director and Nārada use this.
 */
export function playMeta(stage: number, form: StageForm = formFor(stage)): StageMetadata {
  const meta = stageMeta(stage, form);
  const plan = activeTrialPlan(stage);
  if (!meta || !plan || plan.innerCount !== meta.lockTitles.length) return meta;
  return { ...meta, lockTitles: combinedTitles(plan, meta.lockTitles) };
}
