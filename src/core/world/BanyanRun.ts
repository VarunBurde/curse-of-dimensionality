import type { StorageLike } from '../ProgressStore';
import type { SharedField } from '../types';
import { BEAMS } from './Cities';
import type { Explorer } from './Explorer';
import { ground } from './Land';

type Step = 'start' | 'vault' | 'run' | 'jump' | 'finish';
function gate(x: number, z: number, step: Step, lift = 0) {
  return { x, y: ground(x, z) + lift, z, step };
}
const start = gate(BEAMS[0].x, BEAMS[0].z + 6, 'start');
/** Clockwise around the village green. The two timbers are actual obstacles. */
export const BANYAN = [
  start,
  ...BEAMS.map(b => gate(b.x, b.z, 'vault', b.y1 - ground(b.x, b.z))),
  gate(-7, -14, 'run'),
  gate(1, -17, 'jump', 1.3),
  gate(10, -13, 'run'),
  gate(12, -3, 'jump', 1.3),
  gate(10, 8, 'run'),
  gate(4, 16, 'jump', 1.3),
  gate(-5, 16, 'run'),
  gate(start.x, start.z, 'finish'),
];
const LIMIT = 40, HZ = 10;
export const BEST_RUN = 'ajita.banyan.v1';
const hundredths = (seconds: number): number => Math.round(seconds * 100);
export const medal = (seconds: number): string => hundredths(seconds) <= 1050 ? 'Gold' : hundredths(seconds) <= 1400 ? 'Silver' : 'Bronze';

interface RecordRun {
  splits: number[];
  /** One xyz sample each tenth of a second, in centimetres. */
  trail: number[];
}
function read(store: StorageLike | null): RecordRun | null {
  try {
    const raw = store?.getItem(BEST_RUN);
    if (!raw || raw.length > 14000) return null;
    const { splits, trail } = JSON.parse(raw);
    if (!Array.isArray(splits) || splits.length !== BANYAN.length || splits[0] !== 0 ||
        !splits.every((s, i) => Number.isFinite(s) && s <= LIMIT && (!i || s > splits[i - 1]))) return null;
    if (!Array.isArray(trail) || trail.length !== (Math.floor(splits[splits.length - 1] * HZ) + 1) * 3 ||
        !trail.every(n => Number.isInteger(n) && Math.abs(n) < 4000)) return null;
    return { splits, trail };
  } catch { return null; }
}

/** A personal lap, independent of story progress and the shared world clock. */
export class BanyanRun {
  next = 0;
  elapsed = 0;
  best: RecordRun | null;
  delta: number | null = null;
  result = '';
  /** Best in this visit only. Saved times and ghost samples stay private. */
  fastest = 0;
  private showing = 0;
  private lap: RecordRun = { splits: [], trail: [] };
  private x = NaN;
  private y = 0;
  private z = 0;
  constructor(private store: StorageLike | null) {
    this.best = read(store);
  }
  get target() { return BANYAN[this.next]; }
  get bestTime(): number | undefined { return this.best?.splits[BANYAN.length - 1]; }

  /** Follow the previous best with a blue light, interpolating between samples. */
  ghost(at: number, out: { x: number; y: number; z: number }): boolean {
    if (!this.best || at < 0 || at > this.bestTime!) return false;
    const a = this.best.trail, sample = at * HZ, i = Math.floor(sample) * 3;
    const j = Math.min(a.length - 3, i + 3), u = sample - Math.floor(sample);
    out.x = (a[i] + (a[j] - a[i]) * u) / 100;
    out.y = (a[i + 1] + (a[j + 1] - a[i + 1]) * u) / 100;
    out.z = (a[i + 2] + (a[j + 2] - a[i + 2]) * u) / 100;
    return true;
  }

  private stop(message: string, seconds: number): void {
    this.next = 0;
    this.showing = seconds;
    this.result = message;
  }

  /** Returns the index of the ring just cleared, including zero for the start. */
  update(dt: number, m: Explorer, sprint: boolean, free: boolean): number {
    const x = this.x, y = this.y, z = this.z;
    this.x = m.x;
    this.y = m.y;
    this.z = m.z;
    if (this.result && (this.showing -= dt) <= 0) this.result = '';
    if (!this.next && (Math.abs(m.x - start.x) > 1.95 || m.z > start.z || z <= start.z)) return -1;
    // Leaving on a mount, warping, using a power or walking out of the
    // village returns the route to its start without changing the quest.
    const onFoot = m.mode === 'walk' || m.mode === 'air' || m.mode === 'climb';
    if (!free || !onFoot || m.small || m.flip || m.feather || m.ghost || m.brisk || m.great || m.blaze ||
        Math.hypot(m.x, m.z) > 27 || !Number.isFinite(x) || Math.hypot(m.x - x, m.z - z) > 0.6 + dt * 15) {
      if (this.next) this.stop('', 0);
      return -1;
    }
    const crossed = z > start.z && m.z <= start.z && Math.abs(m.x - start.x) <= 1.95;
    if (crossed && this.next !== BANYAN.length - 1 && sprint && m.grounded && m.vz < -5) {
      this.lap = { splits: [0], trail: [] };
      this.elapsed = 0;
      this.next = 1;
      this.delta = null;
      this.result = '';
      this.sample(m.x, m.y, m.z);
      return 0;
    }
    if (!this.next) return -1;
    const t = this.elapsed;
    this.elapsed += dt;
    if (this.elapsed > LIMIT || Math.hypot(m.x - this.target.x, m.z - this.target.z) > 19) {
      this.stop('Run ended', 2);
      return -1;
    }
    while (this.lap.trail.length / 3 <= this.elapsed * HZ) {
      const u = (this.lap.trail.length / (3 * HZ) - t) / dt;
      this.sample(x + (m.x - x) * u, y + (m.y - y) * u, z + (m.z - z) * u);
    }
    const p = this.target, gap = m.y - p.y;
    if (Math.hypot(m.x - p.x, m.z - p.z) > 1.95 || gap > 2.4) return -1;
    if (p.step === 'vault' && (gap < -0.12 || m.z > p.z + 0.15)) return -1;
    if (p.step === 'jump' && (gap < -0.72 || m.mode !== 'air')) return -1;
    if (p.step === 'finish' && !crossed) return -1;
    const i = this.next;
    this.lap.splits.push(this.elapsed);
    this.delta = this.best ? (hundredths(this.elapsed) - hundredths(this.best.splits[i])) / 100 : null;
    if (p.step !== 'finish') this.next++;
    else {
      const record = this.delta === null || this.delta < 0;
      this.fastest = Math.min(this.fastest || LIMIT * 100, hundredths(this.elapsed));
      this.stop(medal(this.elapsed) + (record ? ' · New best' : ''), 5);
      if (record) {
        this.best = this.lap;
        try { this.store?.setItem(BEST_RUN, JSON.stringify(this.best)); } catch { /* The in-memory time still stands. */ }
      }
    }
    return i;
  }
  private sample(x: number, y: number, z: number): void {
    this.lap.trail.push(Math.round(x * 100), Math.round(y * 100), Math.round(z * 100));
  }
}

/** Each runner owns one small optional field. Only crossings and finishes
 * change it, so a run adds no stream of position or timer packets. */
export class BanyanTimes {
  private serial = 0;
  private rows: number[][] = [[], [], []];

  reset(serial: number): void {
    this.serial = serial;
    this.rows = [[], [], []];
  }

  report(slot: number, run: BanyanRun): void {
    const row = this.rows[slot];
    if (row[1] !== run.next || row[2] !== run.fastest) this.rows[slot] = [this.serial, run.next, run.fastest];
  }

  status(slot: number): string {
    const [, next, best] = this.rows[slot];
    return next ? `Banyan Run · ${next - 1}/${BANYAN.length - 1}` : best ? `Banyan best · ${(best / 100).toFixed(2)} s` : '';
  }

  fields(mine: () => number): SharedField[] {
    return [0, 1, 2].map(i => ({
      key: 'worldLap' + i, kind: 'any',
      get: () => this.rows[i],
      set: v => {
        if (mine() === i || !Array.isArray(v) || v.length !== 3 || !v.every(Number.isSafeInteger)) return;
        const [serial, next, best] = v as number[];
        if (serial === this.serial && next >= 0 && next < BANYAN.length && best >= 0 && best <= LIMIT * 100)
          this.rows[i] = [serial, next, best];
      },
    }));
  }
}
