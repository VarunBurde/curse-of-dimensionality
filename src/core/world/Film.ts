import type { Spot } from './Journey';

/** Where the camera stands for one line of a conversation, and how it creeps in. */
export interface Take {
  from: Spot;
  to: Spot;
  fov: number;
  /** How much of the way to `to` it has gone after a second, and at most. */
  push: number;
  most: number;
}
/** A face to film: feet, and height. */
export interface Actor extends Spot {
  tall: number;
}
const face = (a: Actor): Spot => ({ x: a.x, y: a.y + a.tall * 0.92, z: a.z });

/**
 * The shot for line `n` between two people: first both of them from the side, then the speaker's face and over the
 * listener's shoulder by turns. The camera stays on one side of the line between them, so they always look the same way.
 * `clear` says whether nothing stands between two places; null when there is room for no shot at all.
 */
export function converse(speaker: Actor, listener: Actor, n: number, clear: (from: Spot, to: Spot) => boolean, side = 1): Take | null {
  const s = face(speaker),
    l = face(listener),
    far = Math.hypot(l.x - s.x, l.z - s.z) || 1,
    // from the speaker to the listener, and across
    ax = (l.x - s.x) / far,
    az = (l.z - s.z) / far,
    both: Spot = { x: (s.x + l.x) / 2, y: (s.y + l.y) / 2 - 0.25, z: (s.z + l.z) / 2 };
  const make = (kind: number, k: number): Take => {
    const cx = -az * k,
      cz = ax * k;
    if (kind === 0) return { from: { x: both.x + cx * (2.2 + far), y: both.y + 0.25, z: both.z + cz * (2.2 + far) }, to: both, fov: 34, push: 0.02, most: 0.12 };
    if (kind === 1) return { from: { x: s.x + ax * 1.35 + cx * 0.75, y: s.y + 0.04, z: s.z + az * 1.35 + cz * 0.75 }, to: { ...s, y: s.y - 0.06 }, fov: 32, push: 0.018, most: 0.14 };
    return { from: { x: l.x + ax * 0.95 + cx * 0.62, y: Math.max(l.y, s.y) + 0.16, z: l.z + az * 0.95 + cz * 0.62 }, to: { ...s, y: s.y - 0.1 }, fov: 36, push: 0.012, most: 0.1 };
  };
  const want = n === 0 ? 0 : n % 2 ? 1 : 2;
  for (const k of [side, -side]) for (const kind of [want, 1, 2, 0]) {
    const shot = make(kind, k);
    if (clear(shot.from, shot.to)) return shot;
  }
  return null;
}
/** Which way they shake their heads, or nod: by what they say. */
export const denies = (words: string): boolean => /\b(no|not|never|nobody|nothing|cannot)\b|n’t\b/i.test(words);
