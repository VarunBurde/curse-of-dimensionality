import type { SharedField } from '../types';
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
const medal = (seconds: number) => seconds <= 21 ? 'Gold' : seconds <= 27 ? 'Silver' : 'Bronze';
type Driver = { x: number; y: number; z: number; driving: boolean };

/** Directions a passenger can call out, relative to the car even while looking around. */
export function gateDirection(face: number, dx: number, dz: number): string {
  const angle = Math.atan2(dx, dz) - face;
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (Math.abs(turn) > 2.3) return 'Turn around';
  if (Math.abs(turn) < .22) return 'Straight ahead';
  return (Math.abs(turn) < .65 ? 'Bear ' : 'Turn ') + (turn < 0 ? 'right' : 'left');
}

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
      this.stop(medal(this.elapsed) + (faster ? ' · New best' : ''));
      if (faster) {
        this.best = this.elapsed;
        this.record = this.splits.slice();
        try { this.store?.setItem(BEST, JSON.stringify(this.record)); } catch { /* Best survives this visit. */ }
      }
    }
    return n;
  }
}

/** Share a gate and the clock at that gate. Between crossings passengers
 * advance their display locally. Only the driver ever updates a record. */
export class RallyBoard {
  private serial = 0;
  private rows: number[][] = [[], [], []];
  private watches = [new Circuit(null), new Circuit(null), new Circuit(null)];

  reset(serial: number): void {
    this.serial = serial;
    for (let i = 0; i < 3; i++) {
      this.rows[i] = [];
      this.watches[i] = new Circuit(null);
    }
  }

  report(slot: number, run: Circuit): void {
    const code = run.result ? (run.result === 'Run ended' ? 1 : 2) : 0;
    // Keep a late passenger within half a second of the driver's time.
    const time = code ? Math.round(Math.min(LIMIT, run.elapsed) * 1000) : run.active ? Math.floor(run.elapsed * 2) * 500 : 0;
    const row = this.rows[slot];
    if (row[1] !== run.next || row[2] !== time || row[3] !== code)
      this.rows[slot] = [this.serial, run.next, time, code];
  }

  status(slot: number): string {
    const [, next, ms, code] = this.rows[slot];
    return next > 0 ? `Kite · ${next - 1}/${FINISH}` : code === 2 ? `Kite · ${(ms / 1000).toFixed(2)} s` : '';
  }

  follow(slot: number, dt: number): Circuit | undefined {
    const watch = this.watches[slot];
    if (watch?.next > 0) watch.elapsed = Math.min(LIMIT, watch.elapsed + dt);
    return watch;
  }

  fields(mine: () => number): SharedField[] {
    return [0, 1, 2].map(i => ({
      key: 'worldCircuit' + i, kind: 'any',
      get: () => this.rows[i],
      set: v => {
        if (mine() === i || !Array.isArray(v) || v.length !== 4 || !v.every(Number.isSafeInteger)) return;
        const [serial, next, ms, code] = v as number[];
        if (serial !== this.serial || next < -1 || next > FINISH || ms < 0 || ms > LIMIT * 1000 ||
            code < 0 || code > 2 || (code && next !== -1) || (!code && next <= 0 && ms)) return;
        const watch = this.watches[i];
        watch.next = next;
        if (next <= 0 || Math.abs(watch.elapsed - ms / 1000) > .15) watch.elapsed = ms / 1000;
        watch.result = code === 2 ? medal(watch.elapsed) : code ? 'Run ended' : '';
        this.rows[i] = [serial, next, ms, code];
      },
    }));
  }
}
