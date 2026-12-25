import type { Foe } from './Camps';

/** An axe that has left the hand. It flies, it stays in whatever it meets, and it comes when it is called. */
export interface Thrown {
  arm: number;
  dim: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  state: 'out' | 'stuck' | 'back';
  /** Seconds in this state. */
  t: number;
  /** The way it faces, and how far it has turned over. */
  face: number;
  turn: number;
  /** Whom it is standing in. */
  foe: Foe | null;
  hit: Set<number>;
  /** More for a throw that was drawn back first. */
  might: number;
  /** Where it was called from, and how long the way back takes. */
  fx: number;
  fy: number;
  fz: number;
  long: number;
}
export const FAST = 36;
/** Seconds it trembles in what it stands in before it comes free. */
export const TEAR = 0.16;
const DROP = 26,
  /** Seconds it flies true before it begins to fall. */
  TRUE_FOR = 0.55,
  /** As far as it goes, and as far as it can be left behind. */
  FAR = 2.2;
export const LEASH = 70;

export const hurl = (arm: number, dim: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, might = 0): Thrown => ({ arm, dim, x, y, z, vx: dx * FAST, vy: dy * FAST, vz: dz * FAST, state: 'out', t: 0, face: Math.atan2(dx, dz), turn: 0, foe: null, hit: new Set(), might, fx: x, fy: y, fz: z, long: 1 });

/** How far it will have fallen by the time it has flown this far: aim that much higher. */
export const falls = (far: number): number => (DROP / 2) * Math.max(0, far / FAST - TRUE_FOR) ** 2;

/** Outward: false once it has flown as far as it ever will. */
export function soar(a: Thrown, dt: number): boolean {
  a.t += dt;
  if (a.t > TRUE_FOR) a.vy -= DROP * dt;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  a.z += a.vz * dt;
  a.turn += dt * 21;
  return a.t < FAR;
}
export function stick(a: Thrown, foe: Foe | null = null): void {
  a.state = 'stuck';
  a.t = 0;
  a.foe = foe;
  a.vx = a.vy = a.vz = 0;
}
/** Home: slowly out of what it stands in, then faster and faster, swinging wide. */
export function call(a: Thrown, to: { x: number; y: number; z: number }): void {
  a.t = a.state === 'stuck' ? -TEAR : 0;
  a.state = 'back';
  a.foe = null;
  a.hit.clear();
  [a.fx, a.fy, a.fz] = [a.x, a.y, a.z];
  a.long = Math.min(1.15, 0.26 + Math.hypot(a.x - to.x, a.z - to.z) / 48);
}
/** One step of the way back; true when it is in the hand. */
export function homeward(a: Thrown, dt: number, to: { x: number; y: number; z: number }): boolean {
  a.t += dt;
  if (a.t < 0) return false;
  const u = Math.min(1, a.t / a.long),
    e = u ** 1.8,
    dx = to.x - a.fx,
    dz = to.z - a.fz,
    d = Math.hypot(dx, dz) || 1,
    wide = Math.sin(Math.PI * e) * Math.min(4.5, d * 0.17),
    x = a.fx + dx * e + (dz / d) * wide,
    z = a.fz + dz * e - (dx / d) * wide;
  a.vx = (x - a.x) / Math.max(dt, 1e-4);
  a.vz = (z - a.z) / Math.max(dt, 1e-4);
  a.x = x;
  a.z = z;
  a.y = a.fy + (to.y - a.fy) * e + Math.sin(Math.PI * e) * 0.7;
  a.face = Math.atan2(dx, dz);
  a.turn -= dt * (10 + 22 * u);
  return u >= 1;
}
