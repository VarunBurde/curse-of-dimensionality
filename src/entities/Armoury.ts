import { STAND, type Step } from './Footwork';
import { ACROSS, ACROSS_FEET, BACK, BACK_FEET, CHOP, CHOP_FEET, REST, THRUST, THRUST_FEET, type Hold, type Stance } from './Swordplay';

// ── how each is carried and swung ────────────────────────────────────────
// (right upper arm, right forearm, left upper arm, left forearm, blade, twist, lean, weight of each arm)
/** Upright at the side, like a guard at a gate. */
const SPEAR: Stance = [-0.45, -0.85, 0.2, -0.22, -0.05, 1, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, 0.03, 1, 0.14, 0.05, 0.02, 0.9, 0];
/** Over the shoulder. */
const HEAVY: Stance = [-0.4, -0.72, 0.52, -0.02, 0.72, 0.5, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.22, 0.62, -0.72, 0.08, 0.03, 1, 0];
const ARCHER: Stance = [-0.45, -0.85, 0.1, -0.1, -0.5, 0.8, 0.45, -0.8, 0.3, 0.2, -0.45, 0.85, 0.25, 0.9, 0.3, -0.1, 0.02, 0.4, 0.9];
const WHEEL: Stance = [-0.5, -0.82, 0.15, -0.35, -0.35, 0.85, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.25, 0.25, 0.92, 0.06, 0.02, 0.95, 0];
/** Two hands, from far back over the shoulder, down through whatever is there. */
const HEW: readonly Stance[] = [
  [-0.75, 0.35, -0.3, 0.05, 0.8, -0.35, 0.05, 0.25, 0.75, -0.75, 0.55, 0.05, -0.5, 0.55, -0.67, -0.85, -0.12, 1, 1],
  [-0.4, 0.05, 0.92, 0.1, 0.05, 1, 0.3, -0.05, 0.93, -0.25, 0, 0.95, 0.1, 0.25, 0.96, 0.05, 0.18, 1, 1],
  [0.2, -0.55, 0.8, 0.35, -0.6, 0.6, 0.65, -0.6, 0.45, 0.15, -0.6, 0.75, 0.75, -0.6, 0.28, 0.75, 0.32, 1, 1],
];
const UNHEW: readonly Stance[] = [HEW[2], [-0.3, -0.05, 0.95, 0.1, 0.1, 1, 0.4, -0.1, 0.9, -0.15, 0.05, 0.95, 0.15, 0.3, 0.94, 0, 0.12, 1, 1], [-0.85, 0.3, 0.15, -0.35, 0.65, 0.2, 0.25, 0.1, 0.9, -0.7, 0.35, 0.4, -0.7, 0.68, -0.2, -0.7, 0, 1, 1]];
/** Side on, the bow arm straight, the string to the cheek; then loosed, the hand slipping back past the ear. */
const SHOOT: readonly Stance[] = [
  [-0.55, -0.25, 0.75, 0.75, 0.1, 0.65, 0.55, 0, 0.84, 0.42, 0.04, 0.9, 0.1, 0.99, 0, -0.55, 0, 1, 1],
  [-0.92, 0.12, -0.2, 0.85, 0.12, 0.5, 0.58, 0.05, 0.82, 0.5, 0.05, 0.86, 0.1, 0.99, 0, -0.95, 0, 1, 1],
  [-0.93, 0.02, -0.38, 0.62, 0.5, -0.12, 0.58, 0.05, 0.82, 0.5, 0.05, 0.86, 0.14, 0.97, 0.18, -1, -0.03, 1, 1],
];
/** Coiled across the chest, then flung flat from the wrist. */
const FLING: readonly Stance[] = [
  [0.35, -0.15, 0.85, 0.85, 0.1, -0.1, 0.5, -0.6, 0.3, 0.1, -0.6, 0.6, 0.85, 0.1, -0.45, 0.85, 0.06, 1, 0.6],
  [-0.4, 0.02, 0.92, -0.1, 0.05, 1, 0.6, -0.6, 0, 0.3, -0.7, 0.4, -0.05, 0.05, 1, 0, 0.14, 1, 0.6],
  [-0.96, 0.1, 0.25, -0.85, 0.15, 0.5, 0.6, -0.6, -0.2, 0.3, -0.7, 0.3, -0.95, 0.15, 0.2, -0.6, 0.12, 1, 0.6],
];
const HEW_FEET: readonly Step[] = [
  [-0.7, 0.05, -0.14, 0.14, 0.26, -0.2, -0.3],
  [0, 0.18, 0.12, 0.16, 0.2, -0.17, 0.2],
  [0.65, 0.3, 0.22, 0.18, -0.24, -0.12, 0.54],
];
const UNHEW_FEET: readonly Step[] = [HEW_FEET[2], [0, 0.18, 0.12, 0.16, 0.3, -0.18, 0.14], [-0.65, 0.24, 0.18, 0.12, 0.54, -0.2, -0.24]];
/** Side on to whoever it is, and leaning away as the string comes back. */
const SHOOT_FEET: readonly Step[] = [[-0.7, 0.05, -0.03, 0.06, 0.26, -0.12, -0.24], [-0.95, 0.09, -0.06, 0.05, 0.3, -0.14, -0.3], [-0.9, 0.07, 0.02, 0.05, 0.3, -0.14, -0.3]];
const FLING_FEET: readonly Step[] = [[0.55, 0.14, -0.1, 0.16, -0.24, -0.12, 0.26], [0.1, 0.17, 0.12, 0.15, 0, -0.14, 0.42], [-0.6, 0.16, 0.2, 0.15, 0.1, -0.16, 0.46]];
/** All the way round, the weapon out at arm's length and low to the ground on its way back. */
const WHIRL: readonly Stance[] = [
  ACROSS[0],
  [-0.62, -0.08, 0.78, -0.22, 0.02, 0.97, 0.3, -0.3, 0.85, -0.5, -0.1, 0.8, -0.1, -0.05, 1, -0.2, 0.2, 1, 1],
  [0.2, -0.22, 0.95, 0.6, -0.15, 0.75, 0.7, -0.4, 0.5, 0.1, -0.3, 0.9, 0.85, -0.3, 0.4, 0.6, 0.26, 1, 1],
];
const WHIRL_FEET: readonly Step[] = [ACROSS_FEET[0], [0, 0.24, 0.02, 0.2, 0.06, -0.2, 0.0], [0.5, 0.3, 0.2, 0.2, -0.22, -0.12, 0.52]];
export interface Way {
  hold: Hold;
  rest: Stance;
  /** The three blows. */
  blows: readonly (readonly Stance[])[];
  /** The feet and hips at rest, and in each blow. */
  stand: Step;
  steps: readonly (readonly Step[])[];
  /** Where along it its light is left behind (null: none); whether its first two blows are thrusts; and whether its last spins right round. */
  light: [number, number] | null;
  thrusts?: boolean;
  whirls?: boolean;
  /** Carried on the back: where, and which way it points, in body space. */
  back: { at: [number, number, number]; to: [number, number, number] };
}
const slung = (x: number, y: number, z: number, tx: number, ty: number, tz: number): Way['back'] => ({ at: [x, y, z], to: [tx, ty, tz] });
const CUTS_FEET = [ACROSS_FEET, BACK_FEET, CHOP_FEET],
  HEWS_FEET = [HEW_FEET, UNHEW_FEET, CHOP_FEET],
  WIDE: Step = [-0.35, 0.09, 0, 0.16, 0.2, -0.2, -0.2];
export const WAYS: Way[] = [
  { hold: { off: -0.13 }, rest: REST, blows: [ACROSS, BACK, CHOP], stand: STAND, steps: CUTS_FEET, light: [0.42, 1.08], back: slung(-0.17, 0.2, -0.17, 0.5, -0.86, -0.04) },
  { hold: { off: 0.5 }, rest: SPEAR, blows: [THRUST, THRUST, WHIRL], stand: STAND, steps: [THRUST_FEET, THRUST_FEET, WHIRL_FEET], light: [0.85, 1.45], thrusts: true, whirls: true, back: slung(0.02, -0.12, -0.19, -0.42, 0.9, 0) },
  { hold: { off: -0.2, heavy: true }, rest: HEAVY, blows: [HEW, UNHEW, CHOP], stand: WIDE, steps: HEWS_FEET, light: [0.5, 1], back: slung(0.1, -0.28, -0.2, -0.4, 0.92, 0) },
  { hold: { off: -0.26, heavy: true }, rest: HEAVY, blows: [HEW, UNHEW, WHIRL], stand: WIDE, steps: [HEW_FEET, UNHEW_FEET, WHIRL_FEET], light: [0.4, 0.95], whirls: true, back: slung(0.12, -0.2, -0.18, -0.45, 0.9, 0) },
  { hold: { bow: true }, rest: ARCHER, blows: [SHOOT, SHOOT, SHOOT], stand: STAND, steps: [SHOOT_FEET, SHOOT_FEET, SHOOT_FEET], light: null, back: slung(0, -0.02, -0.17, -0.55, 0.83, 0) },
  { hold: {}, rest: WHEEL, blows: [FLING, FLING, FLING], stand: STAND, steps: [FLING_FEET, FLING_FEET, FLING_FEET], light: null, back: slung(0.02, -0.25, -0.17, 0, 1, 0) },
];
/** Two bare hands, while the axe is somewhere else. (The left stays just shy of the weight that would have it take hold of the shaft.) */
const GUARD_UP: Stance = [-0.35, -0.85, 0.3, 0.2, 0.5, 0.85, 0.4, -0.7, 0.5, -0.25, 0.55, 0.8, 0, 0.2, 1, 0.25, 0.1, 0.95, 0.74],
  JAB: readonly Stance[] = [
    [-0.5, -0.6, -0.35, 0.05, 0.25, 0.95, 0.35, -0.55, 0.65, -0.3, 0.5, 0.8, 0, 0, 1, -0.45, 0.04, 1, 0.74],
    [-0.2, -0.05, 0.96, 0.05, 0.05, 1, 0.45, -0.65, 0.3, -0.3, 0.6, 0.7, 0, 0, 1, 0.45, 0.16, 1, 0.74],
    [-0.1, 0, 1, 0.15, 0.02, 1, 0.45, -0.7, 0.2, -0.3, 0.6, 0.7, 0, 0, 1, 0.6, 0.18, 1, 0.74],
  ],
  CROSS: readonly Stance[] = [
    [-0.35, -0.6, 0.6, 0.3, 0.5, 0.8, 0.5, -0.6, -0.35, -0.05, 0.25, 0.95, 0, 0.2, 1, 0.5, 0.06, 1, 0.74],
    [-0.45, -0.65, 0.3, 0.3, 0.6, 0.7, 0.2, -0.05, 0.96, -0.05, 0.05, 1, 0, 0.2, 1, -0.4, 0.16, 1, 0.74],
    [-0.45, -0.7, 0.2, 0.3, 0.6, 0.7, 0.1, 0, 1, -0.15, 0.02, 1, 0, 0.2, 1, -0.55, 0.18, 1, 0.74],
  ],
  UPPER: readonly Stance[] = [
    [-0.45, -0.85, -0.2, 0.05, -0.4, 0.9, 0.35, -0.6, 0.6, -0.3, 0.5, 0.8, 0, 0, 1, -0.7, 0.3, 1, 0.74],
    [-0.3, -0.4, 0.85, 0.05, 0.7, 0.7, 0.45, -0.7, 0.2, -0.2, 0.5, 0.8, 0, 0.6, 0.8, 0.3, 0.08, 1, 0.74],
    [-0.15, 0.55, 0.8, 0.1, 0.98, 0.15, 0.5, -0.75, 0, -0.2, 0.4, 0.8, 0, 1, 0.2, 0.7, -0.06, 1, 0.74],
  ];
export const BARE: Way = { hold: {}, rest: GUARD_UP, blows: [JAB, CROSS, UPPER], stand: STAND, steps: [THRUST_FEET, BACK_FEET, CHOP_FEET], light: null, back: slung(0, 0, 0, 0, 1, 0) };
/** The axe is on its way: the right hand open to it; and the moment it arrives, which takes the whole arm back. */
export const CALLING: Stance = [-0.75, -0.02, 0.66, -0.5, 0.28, 0.82, 0.45, -0.85, -0.1, 0.2, -0.65, 0.45, 0, 0.7, 0.7, -0.35, 0.02, 1, 0.74],
  CAUGHT: Stance = [-0.8, 0.12, -0.42, -0.62, 0.62, -0.3, 0.5, -0.6, 0.55, 0.2, -0.35, 0.85, -0.35, 0.85, -0.4, -0.95, -0.14, 1, 0.74];
/** The wheel back in the hand: out at the side, and the arm gives with it. */
export const WHEELED: Stance = [-0.9, -0.12, -0.05, -0.75, 0.42, 0.3, 0.45, -0.8, 0.2, 0.15, -0.6, 0.6, -0.72, 0.6, 0.3, -0.5, -0.04, 1, 0.3];
/** A step back to take the weight of it. */
export const HEAVE: Step = [-0.6, 0.16, -0.12, 0.13, 0.3, -0.18, -0.34];
/** Held high: this is yours now. */
export const LIFT: Stance = [-0.25, 0.95, 0.2, 0.02, 1, 0.12, 0.7, -0.75, 0.1, 0.3, -0.6, 0.6, 0.02, 1, 0.05, 0, -0.1, 1, 0.7];
