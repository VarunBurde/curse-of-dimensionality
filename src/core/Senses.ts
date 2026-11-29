import { SonarEcho } from './types';

/**
 * Sonar for a creature that lives on a line.
 *
 * A 1D being has no use for eyes: there is no "picture" to see, only "ahead" and "behind".
 * So it pings and listens. In 1D, sound cannot get around anything, so a solid object
 * swallows the ping: you only ever hear the NEAREST solid thing on each side. Soft things
 * (a beacon, a haze) echo faintly and let the ping carry on past them.
 */

export interface LineObject {
  /** Interval the object occupies on the line. */
  min: number;
  max: number;
  /** 0..1 how strongly it reflects. */
  strength: number;
  color: string;
  /** Soft objects echo but do not block the ping. */
  soft?: boolean;
}

/** Speed of the ping, in world units per second (sets how long each echo takes to return). */
export const SONAR_SPEED = 48;

function falloff(distance: number, range: number): number {
  return Math.max(0, 1 - distance / range) ** 0.6;
}

export function computeSonar(
  x: number,
  bodyHalfLength: number,
  objects: ReadonlyArray<LineObject>,
  range: number
): { ahead: SonarEcho[]; behind: SonarEcho[] } {
  const front = x + bodyHalfLength;
  const back = x - bodyHalfLength;

  const ahead: SonarEcho[] = [];
  for (const o of objects.filter((o) => o.max > front).sort((a, b) => a.min - b.min)) {
    const distance = Math.max(0, o.min - front);
    if (distance > range) break;
    ahead.push({ distance, strength: o.strength * falloff(distance, range), color: o.color });
    if (!o.soft) break;
  }

  const behind: SonarEcho[] = [];
  for (const o of objects.filter((o) => o.min < back).sort((a, b) => b.max - a.max)) {
    const distance = Math.max(0, back - o.max);
    if (distance > range) break;
    behind.push({ distance, strength: o.strength * falloff(distance, range), color: o.color });
    if (!o.soft) break;
  }

  return { ahead, behind };
}

/** Seconds for a ping to reach something `distance` away and come back. */
export function echoReturnTime(distance: number): number {
  return (2 * distance) / SONAR_SPEED;
}
