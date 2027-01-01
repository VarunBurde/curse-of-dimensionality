import { HALF, apart, gap, wrap } from './Globe';
import { openLane } from './Lane';
import { SEA, WORLD_R, ground } from './Land';
import { MOST as MOST_SPEED } from './Ramps';
import { countryOf } from './Missions';

/** A race somebody made by driving it: gates dropped from the motorbike, sent as a link or to the friends in the same world. */
export interface Gate { x: number; z: number; y: number; face: number }

export const MOST = 20, APART = 12, LONGEST = 120;
/** How far before the first gate everybody starts, from a standstill, as its maker did. */
export const BACK = 1.5;
const FINE = 8, ROUND = 1296;

/** Where a gate can stand: on dry ground that is open to somebody who has only just begun. */
export function fits(x: number, z: number): boolean {
  return ground(x, z) > SEA + 0.6 && (x * x + z * z >= WORLD_R * WORLD_R || countryOf(x, z) === 0 || openLane(x, z));
}

/** Three whole numbers a gate: what goes to friends, and what every screen builds the same gates from. */
export const marksOf = (gates: readonly Gate[]): number[] =>
  gates.flatMap((g) => [Math.round((wrap(g.x) + HALF) * FINE), Math.round((wrap(g.z) + HALF) * FINE), ((Math.round((g.face / (2 * Math.PI)) * ROUND) % ROUND) + ROUND) % ROUND]);

/** The gates again, or null if no rider could have left them. */
export function gatesOf(marks: readonly number[]): Gate[] | null {
  if (marks.length < 6 || marks.length > MOST * 3 || marks.length % 3) return null;
  const gates: Gate[] = [];
  for (let i = 0; i < marks.length; i += 3) {
    const [a, b, f] = marks.slice(i, i + 3);
    if (![a, b, f].every(Number.isInteger) || a < 0 || b < 0 || a >= 2 * HALF * FINE || b >= 2 * HALF * FINE || f < 0 || f >= ROUND) return null;
    const x = a / FINE - HALF, z = b / FINE - HALF, last = gates.at(-1);
    if (!fits(x, z) || (last && apart(x, z, last.x, last.z) < APART - 1)) return null;
    gates.push({ x, z, y: ground(x, z), face: (f / ROUND) * 2 * Math.PI });
  }
  return gates;
}

/** Mohan's own, once round the first village and back to his goats: to show what a race is. */
export const MOHAN = 1, GOAT = 18;
const ROUND_THE_VILLAGE = [[-42, 4], [-41, -10], [-30, -30], [-12, -46], [12, -48], [34, -36], [47, -14], [46, 8], [41, 24], [20, 23], [-2, 20], [-20, 21], [-37, 21]];
export const MOHANS: readonly number[] = marksOf(
  ROUND_THE_VILLAGE.map(([x, z], i, all) => {
    const [a, b] = all[Math.max(0, i - 1)], [c, d] = all[Math.min(all.length - 1, i + 1)];
    return { x, z, y: ground(x, z), face: Math.atan2(c - a, d - b) };
  })
);

export const raceCode = (marks: readonly number[]): string => marks.map((n, i) => n.toString(36).padStart(i % 3 < 2 ? 3 : 2, '0')).join('');
export function readRace(code: string): number[] | null {
  if (!/^([0-9a-z]{8})+$/.test(code) || code.length > MOST * 8) return null;
  const marks = code.match(/.{8}/g)!.flatMap((g) => [g.slice(0, 3), g.slice(3, 6), g.slice(6)].map((s) => parseInt(s, 36)));
  return gatesOf(marks) && marks;
}
/** Whether a motorbike could have done it in this time. */
export function likely(marks: readonly number[], seconds: number): boolean {
  const gates = gatesOf(marks);
  if (!gates || !(seconds >= 2 && seconds <= LONGEST + 60)) return false;
  return gates.reduce((m, g, i) => m + (i ? apart(g.x, g.z, gates[i - 1].x, gates[i - 1].z) : 0), 0) / seconds < MOST_SPEED;
}

type Rider = { x: number; y: number; z: number; face: number; vx: number; vz: number; grounded: boolean; driving: boolean };

/** Making one: the motorbike stops, the start stands before it, and the clock runs from there as in the race itself. */
export class RaceMaker {
  on = false;
  gates: Gate[] = [];
  elapsed = 0;
  private running = false;

  /** Why no gate can stand here, or ''. */
  private not(m: Rider, x: number, z: number): string {
    if (!m.grounded || Math.abs(m.y - ground(x, z)) > 1) return 'A gate needs firm ground under it, not a bridge, a roof or the air.';
    if (!fits(x, z)) return 'Not here: a friend who has just begun could not drive here yet.';
    const last = this.gates.at(-1);
    return last && apart(x, z, last.x, last.z) < APART ? 'Too close to the last gate. Drive on a little.' : '';
  }
  begin(m: Rider): string {
    this.cancel();
    const x = m.x + Math.sin(m.face) * BACK, z = m.z + Math.cos(m.face) * BACK, no = this.not(m, x, z);
    if (no) return no;
    this.on = true;
    this.gates = [{ x, z, y: ground(x, z), face: m.face }];
    return '';
  }
  drop(m: Rider): string {
    const no = this.not(m, m.x, m.z);
    if (!no) this.gates.push({ x: m.x, z: m.z, y: ground(m.x, m.z), face: Math.hypot(m.vx, m.vz) > 2 ? Math.atan2(m.vx, m.vz) : m.face });
    return no;
  }
  cancel(): void {
    this.on = this.running = false;
    this.gates = [];
    this.elapsed = 0;
  }
  /** False once the rider gets off: then there is no race. */
  update(dt: number, m: Rider): boolean {
    if (!this.on) return true;
    if (!m.driving) return this.cancel(), false;
    const [g] = this.gates;
    if (this.running) this.elapsed += dt;
    else this.running = gap(g.x, m.x) * Math.sin(g.face) + gap(g.z, m.z) * Math.cos(g.face) >= 0;
    return true;
  }
  /** It has as many gates, or lasts as long, as a race may: the next place a gate can stand is the finish. */
  get full(): boolean {
    return this.gates.length >= MOST - 1 || this.elapsed >= LONGEST;
  }
}
