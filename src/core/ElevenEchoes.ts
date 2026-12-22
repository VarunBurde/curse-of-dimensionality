import { liar } from './SevenDirections';
import { fate, MASSES } from './EightDirections';

/** 11D IV · ten seconds of each world you climbed. `beat`: SPACE with the light, `need` times.
 *  `stop`: SPACE as the moving thing is right. `dial`: Q / E, then SPACE. */
export interface Echo {
  ask: string;
  kind: 'beat' | 'stop' | 'dial';
  /** Seconds the moving thing takes there and back (beat, stop). */
  period?: number;
  /** Settings on the dial, 0 … max. */
  max?: number;
  start?: number;
  /** Is this right? (0..1 for a moving thing, the setting for a dial) */
  right: (v: number, ease?: number) => boolean;
}
export const NEED = 3;
/** 0 → 1 → 0 in one period. */
export const sweep = (t: number, period: number): number => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period);
export const WHEELS = [1, 3, 5];
export const WHEEL_BEATS = 8;
const FACE = 5;
/** Where each wheel points after n beats (0 is facing you). */
export const wheelAt = (i: number, n: number): number => (((n - FACE) * WHEELS[i]) % WHEEL_BEATS + WHEEL_BEATS) % WHEEL_BEATS;
/** Lit lamps with one lying: circles 1, 2 and 4 should each hold an even number. */
export const LIAR_LAMPS = [true, true, false, true, false, true, true];
/** Where a ray aimed at height a (−1..1) lands after bending round a dark star at the middle. */
export const ballBend = (a: number): number => a - 0.42 / Math.max(0.18, Math.abs(a)) * Math.sign(a || 1);
export const LAMP_BEHIND = -0.1;

export const ECHOES: readonly Echo[] = [
  { ask: 'CLAP WITH THE LIGHT', kind: 'beat', period: 1.3, right: (v, e = 1) => v > 1 - 0.3 * e },
  { ask: 'THREE BEADS FLY IN. HOW MANY FLY OUT?', kind: 'dial', max: 5, start: 1, right: (v) => v === 3 },
  { ask: 'STOP THE BALL WHERE ITS SLICE IS WIDEST', kind: 'stop', period: 3.6, right: (v, e = 1) => Math.abs(v - 0.5) < 0.11 * e },
  { ask: 'THROW IT SO IT NEVER LANDS AND NEVER LEAVES', kind: 'stop', period: 4, right: (v) => v * 2 >= 1 && v * 2 < Math.SQRT2 },
  { ask: 'TURN IT OVER THROUGH W UNTIL IT FITS THE OTHER FOOT', kind: 'dial', max: 7, start: 0, right: (v) => v === 4 },
  { ask: 'STOP BOTH LANTERNS AT THE BELL', kind: 'stop', period: 8, right: (v, e = 1) => v < 0.03 * e },
  { ask: 'WHICH BEAT TURNS EVERY WHEEL TO FACE YOU?', kind: 'dial', max: 7, start: 0, right: (v) => WHEELS.every((_, i) => wheelAt(i, v) === 0) },
  { ask: 'ONE LAMP LIES. WHICH?', kind: 'dial', max: 7, start: 1, right: (v) => v === liar(LIAR_LAMPS) },
  { ask: 'NOT TOO LITTLE, NOT TOO MUCH: MAKE A STAR', kind: 'dial', max: MASSES.length - 1, start: 0, right: (v) => fate(v) === 'star' },
  { ask: 'BEND THE LIGHT ROUND THE DARK STAR, INTO THE LAMP', kind: 'stop', period: 4.4, right: (v, e = 1) => Math.abs(ballBend(v) - LAMP_BEHIND) < 0.17 * e },
  { ask: 'WHICH SMALL CIRCLE SINGS THE SONG OF THE BIG ONE (3 WIDE)?', kind: 'dial', max: 5, start: 1, right: (v) => v === 3 },
];
