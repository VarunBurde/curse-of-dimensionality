/**
 * The way of the sword, shared by temple combat and the expeditions. Raise the guard just as a
 * blow lands to deflect it; hold it and the blow wears down your posture instead. Deflects and
 * strikes wear down a foe's posture the same way, and a foe whose posture breaks is open to a
 * deathblow. Perilous attacks go through any guard: they can only be dodged.
 */
export interface Blade {
  flash: number;
  /** Seconds the guard has been up; 0 when it is down. */
  guard: number;
  /** Seconds left in which a blow is deflected. */
  parry: number;
  /** Raising the guard again before this runs out shortens the deflect window. */
  spam: number;
  /** 0 to POSTURE. Full: the guard breaks. */
  posture: number;
  stun: number;
}
export interface Poise {
  posture: number;
  /** Seconds left open to a deathblow. */
  broken: number;
  wind: number;
}
export type Outcome = 'hit' | 'deflect' | 'block' | 'break';

export const POSTURE = 100;
export const PARRY = 0.2;
export const STUN = 1;
export const BROKEN = 2.4;
export const steel = () => ({ guard: 0, parry: 0, spam: 0, posture: 0, stun: 0 });

/** Each frame, before anything else the fighter does. */
export function raise(b: Blade, held: boolean, dt: number): void {
  b.parry = Math.max(0, b.parry - dt);
  b.spam = Math.max(0, b.spam - dt);
  b.stun = Math.max(0, b.stun - dt);
  if (!held || b.stun) b.guard = 0;
  else {
    if (!b.guard) {
      b.parry = b.spam ? PARRY / 2 : PARRY;
      b.spam = 0.45;
    }
    b.guard += dt;
  }
  b.posture = Math.max(0, b.posture - (b.guard ? 26 : 12) * dt);
}

/** A blow of this weight arrives. */
export function meet(b: Blade, weight: number, perilous: boolean): Outcome {
  if (perilous) return 'hit';
  if (b.parry) {
    b.flash = Math.max(b.flash, 0.2);
    b.posture = Math.max(0, b.posture - 10);
    return 'deflect';
  }
  if (!b.guard) return 'hit';
  b.flash = Math.max(b.flash, 0.25);
  b.posture += weight;
  if (b.posture < POSTURE) return 'block';
  b.posture = b.guard = 0;
  b.stun = STUN;
  return 'break';
}

/** Wear a foe's posture down. True when that breaks it. */
export function sway(f: Poise, amount: number, limit: number): boolean {
  if (f.broken) return false;
  f.posture += amount;
  if (f.posture < limit) return false;
  f.posture = f.wind = 0;
  f.broken = BROKEN;
  return true;
}

/** A foe finds its feet again, more slowly the more it is hurt (`vigour`: health left, 0 to 1). */
export function steady(f: Poise, dt: number, vigour: number): void {
  f.broken = Math.max(0, f.broken - dt);
  if (!f.wind) f.posture = Math.max(0, f.posture - (3 + 9 * vigour) * dt);
}
