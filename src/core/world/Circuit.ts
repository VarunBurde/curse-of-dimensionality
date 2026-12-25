import type { StorageLike } from '../ProgressStore';
import { ground } from './Land';

/** The village ring leaves the banyan heading north. The same centreline
 * supplies the road surface, the racing line and the passing gates. */
const path = [
  [3, -12], [10, -27], [24, -41], [49, -39], [67, -27], [73, -8], [65, 8],
  [48, 23], [41, 44], [18, 56], [-9, 57], [-36, 48], [-46, 29], [-60, 12],
  [-64, -11], [-48, -34], [-29, -44], [-14, -39], [-10, -20], [3, -12],
];
export const WIDTH = 5.8;
export const COURSE = path.map(([x, z], i) => {
  const [ax, az] = path[Math.max(0, i - 1)], [bx, bz] = path[Math.min(path.length - 1, i + 1)];
  return { x, z, y: ground(x, z), face: Math.atan2(bx - ax, bz - az) };
});
export const FINISH = COURSE.length - 1;
export const SPLINES = 6;
export const LINE = COURSE.slice(0, FINISH).flatMap((p, i) => {
  const q = COURSE[i + 1], d = Math.hypot(q.x - p.x, q.z - p.z);
  return Array.from({ length: SPLINES }, (_, k) => {
    const u = k / SPLINES, v = 1 - u, t = u * u * (1 + 2 * v);
    const x = p.x + (q.x - p.x) * t + d * u * v * (v * Math.sin(p.face) - u * Math.sin(q.face));
    const z = p.z + (q.z - p.z) * t + d * u * v * (v * Math.cos(p.face) - u * Math.cos(q.face));
    return { x, z, y: ground(x, z) };
  });
});
LINE.push(COURSE[FINISH]);

const BEST = 'ajita.kite.circuit.v1', LIMIT = 80;
type Driver = { x: number; y: number; z: number; driving: boolean };

/** Pressing Rally marks the start. Timing begins on crossing the first
 * gate. Racing never moves a player, edits a map pin or changes story flags. */
export class Circuit {
  next = -1;
  elapsed = 0;
  best = 0;
  result = '';
  private showing = 0;
  private x = NaN;
  private z = 0;
  private splits: number[] = [];
  private record: number[] = [];
  delta: number | null = null;

  constructor(private store: StorageLike | null) {
    try {
      const s = JSON.parse(store?.getItem(BEST) ?? 'null');
      if (Array.isArray(s) && s.length === FINISH + 1 && s[0] === 0 &&
          s.every((v, i) => Number.isFinite(v) && v <= LIMIT && (i === 0 || v > s[i - 1]))) {
        this.record = s;
        this.best = s[FINISH];
      }
    } catch { /* The stopwatch works without browser storage. */ }
  }

  get active(): boolean { return this.next >= 0; }
  get target() { return COURSE[this.next]; }

  toggle(): void {
    this.next = this.active ? -1 : 0;
    this.elapsed = this.showing = this.splits.length = 0;
    this.x = NaN;
    this.delta = null;
    this.result = '';
  }

  private stop(message: string): void {
    this.next = -1;
    this.result = message;
    this.showing = 5;
  }

  update(dt: number, m: Driver): number {
    if (!m.driving) {
      if (this.active) this.toggle();
      this.result = '';
      return -1;
    }
    if (!this.active) {
      if ((this.showing -= dt) <= 0) this.result = '';
      return -1;
    }
    const p = this.target, ax = Number.isFinite(this.x) ? this.x : m.x, az = Number.isFinite(this.x) ? this.z : m.z;
    this.x = m.x;
    this.z = m.z;
    if (this.next > 0) this.elapsed += dt;
    const dx = m.x - ax, dz = m.z - az;
    if (this.elapsed > LIMIT || dx * dx + dz * dz > 12 * 12) {
      this.stop('Run ended');
      return -1;
    }
    // Sweep a front-facing line segment so a low frame rate cannot skip
    // the gate, and cutting back across it from the wrong side never scores.
    const nx = Math.sin(p.face), nz = Math.cos(p.face);
    const before = (ax - p.x) * nx + (az - p.z) * nz, along = dx * nx + dz * nz;
    if (before >= 0 || before + along < 0 || Math.abs(m.y - p.y) > 4) return -1;
    const u = -before / along;
    if (Math.abs((ax + dx * u - p.x) * nz - (az + dz * u - p.z) * nx) > WIDTH) return -1;
    const n = this.next++, carry = dt * (1 - u);
    if (!n) this.elapsed = carry;
    this.splits[n] = this.elapsed - carry;
    this.delta = n && this.best ? this.splits[n] - this.record[n] : null;
    if (n === FINISH) {
      this.elapsed = this.splits[n];
      const faster = !this.best || this.elapsed < this.best;
      this.stop((this.elapsed <= 21 ? 'Gold' : this.elapsed <= 27 ? 'Silver' : 'Bronze') + (faster ? ' · New best' : ''));
      if (faster) {
        this.best = this.elapsed;
        this.record = this.splits.slice();
        try { this.store?.setItem(BEST, JSON.stringify(this.record)); } catch { /* Best survives this visit. */ }
      }
    }
    return n;
  }
}
