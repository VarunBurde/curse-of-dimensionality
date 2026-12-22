// ── I · the hidden circle: its size grows as (string coupling)^(2/3) (Witten 1995)
/** Too thin to walk on below this. */
export const WALKABLE = 0.95;
export const DOUBLINGS = 4;
/** Eight times the coupling (three doublings) is four times the width. */
export const roadWidth = (doublings: number): number => 0.63 * 2 ** ((2 * doublings) / 3);
export interface Stretch {
  /** Doublings a second, once nobody is at its stone. */
  drift: number;
  /** Arches: how far along (0..1), and the widest road that fits under. */
  arches: { at: number; max: number }[];
}
export const STRETCHES: readonly Stretch[] = [
  { drift: 0, arches: [{ at: 0.5, max: 1.75 }] },
  { drift: -0.6, arches: [{ at: 0.25, max: 3.1 }, { at: 0.55, max: 2.1 }, { at: 0.85, max: 1.5 }] },
  { drift: 0.6, arches: [{ at: 0.3, max: 1.5 }, { at: 0.6, max: 2.2 }, { at: 0.9, max: 3.1 }] },
];
/** Set the road to `doublings`, wait, then walk `length` at `speed`, stopping at arches it jams. Do you get over? */
export function crosses(s: Stretch, doublings: number, length: number, speed: number, wait = 0): boolean {
  const dt = 1 / 60;
  let x = 0;
  for (let t = 0; t < 20; t += dt) {
    const w = roadWidth(Math.max(0, Math.min(DOUBLINGS, doublings + s.drift * t)));
    if (t < wait) continue;
    if (w < WALKABLE) return false;
    const next = x + (speed * dt) / length;
    if (!s.arches.some((a) => a.at > x && a.at <= next && w > a.max)) x = next;
    if (x >= 1) return true;
  }
  return false;
}

/** Where each stretch runs (z, from near to far), and the resting places between them. */
export const ROAD: readonly (readonly [number, number])[] = [[20.9, 11.2], [6.8, -1.8], [-6.2, -16.7]];
export const RESTS = [9, -4] as const;

// ── II · the hidden interval: two sheets that swing, each at its own beat
export const SHEET_GAP = 4.4;
export const BEATS = [2.6, 3.1] as const;
export const KICK = 1.25;
/** One sheet alone cannot reach the other. */
export const SWING_MAX = 2.6;
export type Swing = [place: number, speed: number];
/** `place` is how far a sheet has swung toward the other. */
export function swingStep(s: Swing, i: number, dt: number): void {
  const w = (2 * Math.PI) / BEATS[i];
  s[1] += (-w * w * s[0] - 0.09 * s[1]) * dt;
  s[0] += s[1] * dt;
  if (Math.abs(s[0]) > SWING_MAX) s[0] = SWING_MAX * Math.sign(s[0]);
}
/** A push always goes toward the other sheet: it helps only if the sheet is already going that way. */
export function kick(s: Swing): boolean {
  const good = s[1] > -0.15;
  s[1] += KICK;
  return good;
}
export const sheetGap = (a: Swing, b: Swing): number => SHEET_GAP - a[0] - b[0];

// ── V · clocks run slower deeper in a well: rate = √(1 − depth), depth = r_s / r
export const clockRate = (depth: number): number => Math.sqrt(1 - depth);
export interface Orchard {
  /** The mango is good at these ages (in its own days). */
  ripe: readonly [number, number];
  bubbles: readonly { depth: number; planted: number }[];
}
export const ORCHARDS: readonly Orchard[] = [
  { ripe: [8, 12], bubbles: [{ depth: 0.64, planted: 10 }, { depth: 0.91, planted: 10 }, { depth: 0.19, planted: 10 }] },
  { ripe: [4, 6], bubbles: [{ depth: 0.75, planted: 10 }, { depth: 0.19, planted: 10 }, { depth: 0.96, planted: 10 }] },
  { ripe: [8, 12], bubbles: [{ depth: 0.51, planted: 10 }, { depth: 0.19, planted: 20 }, { depth: 0.75, planted: 20 }] },
];
export const ageIn = (o: Orchard, i: number): number => o.bubbles[i].planted * clockRate(o.bubbles[i].depth);
export const mangoIs = (o: Orchard, i: number): 'sour' | 'ripe' | 'rotten' => {
  const age = ageIn(o, i);
  return age < o.ripe[0] ? 'sour' : age > o.ripe[1] ? 'rotten' : 'ripe';
};

// ── The being · what can hold what: in n directions, a p-sized guest is held by a shell that fills
// the other n − p directions (a sphere of one size less). For M-theory's ten: 2 with 7, 5 with 4.
export interface Guest {
  name: string;
  size: number;
  space: number;
}
export const GUESTS: readonly Guest[] = [
  { name: 'A DOT ON A PAGE', size: 0, space: 2 },
  { name: 'A DOT IN A ROOM', size: 0, space: 3 },
  { name: 'A LONG STRING IN A ROOM', size: 1, space: 3 },
  { name: 'A SHEET (M2) IN TEN DIRECTIONS', size: 2, space: 10 },
  { name: 'A 5-SHEET (M5) IN TEN DIRECTIONS', size: 5, space: 10 },
];
/** Directions left free (it slips out) or shared (they collide): 0 holds it. */
export const slack = (g: Guest, shell: number): number => g.space - g.size - (shell + 1);
