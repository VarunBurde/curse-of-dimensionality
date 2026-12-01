/**
 * You choose HOW to climb each dimension (every stage but 3D, where the human IS the being):
 *  - 0D, 1D, 2D, 4D: as that dimension's creature (the original stages), or as a human visiting it
 *    (temple bells, a tightrope, a shadow theatre, a temple with a direction W);
 *  - 5D–11D: as a HUMAN who has been given that dimension's power (walk the world at human size),
 *    or as a BEING of that dimension (see the whole of it at once, from outside: threads of time,
 *    trees of branches, planes of possible worlds…).
 * The choice is made on each stage's opening card and remembered as the next default.
 * In co-op the host chooses for the whole team.
 */

export type StageForm = 'human' | 'being';

export const FIRST_FORM_STAGE = 5;
export const LAST_FORM_STAGE = 11;

/** Does this stage (5D–11D) have a being form beside its human one? */
export function hasBeingForm(stage: number): boolean {
  return stage >= FIRST_FORM_STAGE && stage <= LAST_FORM_STAGE;
}

/** Does this stage (0D, 1D, 2D, 4D) have a human form beside its creature one? */
export function hasHumanForm(stage: number): boolean {
  return stage === 0 || stage === 1 || stage === 2 || stage === 4;
}

/** Can this stage be played in two forms? (All but 3D.) */
export function hasFormChoice(stage: number): boolean {
  return hasBeingForm(stage) || hasHumanForm(stage);
}

/** The form a stage was first made in: the creature below 5D (3D: human), the human from 5D. */
export function defaultForm(stage: number): StageForm {
  return hasHumanForm(stage) ? 'being' : 'human';
}

let active: StageForm = 'human';

/** The form of the stage you are playing now. */
export function activeForm(): StageForm {
  return active;
}

export function setActiveForm(form: StageForm): void {
  active = form;
}

/** The form a stage is played in (3D: always human). */
export function formFor(stage: number): StageForm {
  return hasFormChoice(stage) ? active : defaultForm(stage);
}

/** 5D–11D (human / being); 0D–4D keep their own (creature / human), so one never flips the other. */
const KEY = 'curse-of-dimensionality.form.v1';
const LOWER_KEY = 'curse-of-dimensionality.form.lower.v1';

/** The form you chose last time (the default on the next card); nothing chosen yet: the stage's own. */
export function preferredForm(stage: number): StageForm {
  try {
    const v = window.localStorage.getItem(hasHumanForm(stage) ? LOWER_KEY : KEY);
    if (v === 'being' || v === 'human') return v;
  } catch {
    // no storage: the stage's own form
  }
  return defaultForm(stage);
}

export function rememberForm(form: StageForm, stage: number): void {
  try {
    window.localStorage.setItem(hasHumanForm(stage) ? LOWER_KEY : KEY, form);
  } catch {
    // not kept: fine for this visit
  }
}
