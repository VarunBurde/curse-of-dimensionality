/**
 * What the body does as each hill's power is used. A key is a time, then in body space (+z ahead, +x the left hand)
 * left upper arm, left forearm, right upper arm, right forearm, how far the knees give, and how far the back bends.
 */
type Key = readonly number[];
const both = (t: number, ux: number, uy: number, uz: number, fx: number, fy: number, fz: number, dip = 0, bend = 0): Key => [t, ux, uy, uz, fx, fy, fz, -ux, uy, uz, -fx, fy, fz, dip, bend];
export const GESTURE_FOR = 0.75;
export const WAVE = 12,
  REACH = 15;
/** What the body does with each quick message (see EMOTES in main), and for how long. */
export const SAYS: Record<number, number> = { 0: WAVE, 1: WAVE, 2: 13, 3: 13, 4: 16, 5: 17, 6: 18, 7: 14, 8: WAVE };
export const SAYS_FOR = 1.9;
/** By the hill's dimension; 11 is 10D's other half, growing. */
export const GESTURES: Record<number, readonly Key[]> = {
  // both arms flung up, and both palms down on the skin
  0: [both(0.08, 0.4, 1, 0.1, -0.15, 1, -0.35, 0, -0.3), both(0.16, 0.2, -0.75, 0.65, 0, -0.95, 0.35, 0.48, 1.25), both(0.36, 0.24, -0.7, 0.7, 0, -0.9, 0.45, 0.44, 1.15), both(0.75, 0.5, -0.8, 0.3, 0.1, -0.5, 0.8, 0.05, 0.1)],
  // palms joined, and the head goes down over the sound
  1: [both(0.18, 0.45, -0.75, 0.5, -0.7, 0.6, 0.5, 0.04, 0.3), both(0.6, 0.45, -0.7, 0.55, -0.7, 0.65, 0.5, 0.08, 0.45)],
  // spread as flat as a picture
  2: [both(0.12, 1, 0.1, 0, 0.6, 0.9, 0, 0.1, 0), both(0.55, 1, 0.25, 0, 0.8, 0.7, 0, 0, -0.1)],
  // a page taken at one side and laid over to the other
  4: [
    [0.1, 0.4, -0.8, 0.4, 0.1, -0.2, 1, -1, 0.35, 0.2, -0.8, 0.5, 0.4, 0.05, 0],
    [0.4, 0.5, -0.8, 0.2, 0.2, -0.4, 0.9, 0.55, 0.15, 0.9, 1, 0.05, 0.4, 0.08, 0.12],
  ],
  // both palms out: stop
  5: [both(0.08, 0.5, -0.5, 0.1, 0, 0.8, 0.5, 0.05, 0), both(0.2, 0.3, 0.05, 1, 0.05, 0.25, 1, 0.12, 0.15), both(0.65, 0.3, 0.05, 1, 0.05, 0.3, 1, 0.1, 0.1)],
  // one hand reaches for the bud and turns it
  6: [
    [0.12, 0.5, -0.8, 0.2, 0.1, -0.5, 0.8, -0.5, 0.7, 0.6, 0.5, 0.8, 0.4, 0, -0.1],
    [0.3, 0.6, -0.7, 0.2, 0.2, -0.4, 0.8, -0.15, 0.8, 0.6, -0.7, 0.7, 0.3, 0, -0.15],
    [0.5, 0.6, -0.7, 0.2, 0.2, -0.4, 0.8, -0.4, 0.8, 0.5, 0.3, 1, 0.3, 0, -0.1],
  ],
  // two far places brought together between the hands
  7: [both(0.06, 1, 0.4, 0.3, 0.9, 0.5, 0.4, 0, -0.15), both(0.24, 0.35, -0.1, 0.95, -0.6, 0.15, 0.8, 0.12, 0.3), both(0.55, 0.35, -0.15, 0.95, -0.55, 0.1, 0.85, 0.06, 0.15)],
  // set down with both hands
  8: [both(0.1, 0.3, -0.3, 0.9, -0.1, 0.1, 1, 0.05, 0), both(0.28, 0.2, -0.55, 0.85, -0.05, -0.6, 0.8, 0.36, 0.8), both(0.45, 0.2, -0.5, 0.9, 0, -0.5, 0.9, 0.3, 0.65)],
  // one arm up, one down, and the world goes over between them
  9: [
    [0.12, 0.35, 1, 0.1, 0.05, 1, 0.1, -0.35, -1, 0.1, -0.1, -1, 0.2, 0, -0.1],
    [0.45, 0.35, -1, 0.1, 0.1, -1, 0.2, -0.35, 1, 0.1, -0.05, 1, 0.1, 0, -0.1],
  ],
  // all drawn in…
  10: [both(0.16, 0.3, -0.7, 0.7, -0.9, 0.4, 0.3, 0.4, 0.9), both(0.4, 0.3, -0.7, 0.7, -0.9, 0.4, 0.3, 0.3, 0.7)],
  // …and all flung open
  // From 12 on, what the body says to friends: the arms go up to the second key, then go round from there to the last.
  // come here: one arm high, waving
  [WAVE]: [[0.12, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.45, 0.9, 0.1, -0.5, 1, 0.1, 0, 0], [0.3, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.45, 0.9, 0.1, -0.75, 0.8, 0.1, 0, 0], [0.52, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.45, 0.9, 0.1, 0.4, 1, 0.1, 0, 0], [0.74, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.45, 0.9, 0.1, -0.75, 0.8, 0.1, 0, 0]],
  // both arms thrown high
  13: [both(0.1, 0.6, 0.4, 0.2, 0.3, 1, 0.1, 0.1, 0.1), both(0.24, 0.6, 0.9, 0, 0.35, 1, 0, 0, -0.12), both(0.5, 0.5, 1, 0, 0.1, 1, 0, 0.06, -0.08), both(0.75, 0.6, 0.9, 0, 0.35, 1, 0, 0, -0.12)],
  // one arm straight out ahead
  14: [[0.16, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.15, 0.15, 1, 0, 0.12, 1, 0, 0.08], [0.3, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.15, 0.12, 1, 0, 0.1, 1, 0, 0.08]],
  // knees bent at the edge, and a hand down to whoever climbs
  [REACH]: [[0.12, 0.7, -0.5, -0.2, 0.3, -0.9, 0.2, -0.2, -0.6, 0.8, 0, -0.7, 0.8, 0.22, 0.7], [0.3, 0.7, -0.5, -0.2, 0.3, -0.9, 0.2, -0.15, -0.8, 0.7, 0, -0.95, 0.5, 0.36, 1]],
  // a palm held up: wait
  16: [[0.12, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.7, -0.3, 0.7, -0.15, 0.8, 0.6, 0, 0], [0.28, 0.4, -1, 0.05, 0.1, -1, 0.2, -0.75, -0.15, 0.7, -0.2, 0.95, 0.35, 0, -0.05]],
  // a deep nod, hands joined: yes
  17: [both(0.14, 0.45, -0.75, 0.5, -0.7, 0.6, 0.5, 0, 0), both(0.3, 0.45, -0.75, 0.5, -0.7, 0.6, 0.5, 0.02, 0.4), both(0.52, 0.45, -0.75, 0.5, -0.7, 0.6, 0.5, 0, 0.05), both(0.74, 0.45, -0.75, 0.5, -0.7, 0.6, 0.5, 0.02, 0.4)],
  // the forearms crossed, and opened: no
  18: [both(0.12, 0.35, -0.3, 0.8, -0.8, 0.5, 0.5, 0, 0), both(0.28, 0.35, -0.3, 0.8, -0.8, 0.5, 0.5, 0, 0.1), both(0.5, 0.7, -0.3, 0.6, 0.6, 0.4, 0.6, 0, 0), both(0.72, 0.35, -0.3, 0.8, -0.8, 0.5, 0.5, 0, 0.1)],
  11: [both(0.08, 0.3, -0.7, 0.7, -0.9, 0.4, 0.3, 0.3, 0.7), both(0.28, 0.9, 0.7, -0.1, 0.7, 0.9, 0.1, 0, -0.35), both(0.55, 0.9, 0.6, -0.1, 0.7, 0.8, 0.1, 0, -0.25)],
};

/** The gesture `t` seconds in, written into `out` (as a key, without its time). False when there is none. */
export function gestureAt(kind: number, t: number, out: number[]): boolean {
  const keys = GESTURES[kind];
  if (!keys || t < 0) return false;
  if (kind >= WAVE) {
    const from = keys[1][0],
      round = keys[keys.length - 1][0] - from;
    if (t > from) t = round ? from + ((t - from) % round) : from;
  } else if (t > GESTURE_FOR) return false;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] < t) i++;
  const a = keys[i],
    b = keys[Math.min(i + 1, keys.length - 1)],
    u = a === b ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))),
    k = u * u * (3 - 2 * u);
  for (let n = 1; n < a.length; n++) out[n - 1] = a[n] + (b[n] - a[n]) * k;
  return true;
}
