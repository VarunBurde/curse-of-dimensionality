import { STAGE_CATALOG, StageMetadata } from './types';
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
