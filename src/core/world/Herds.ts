import { HALF, SPAN, wrap } from './Globe';
import { SEA, ground } from './Land';
import { HIGHWAYS, LAKES, RING_R, highwayNear } from './Outland';
import { LAMP_SIDE, luck, passing, rowsAt } from './Roadside';
import { waymarkNear } from './Waymarks';

/**
 * The herds and the birds of the outland. Nothing of them is ever sent to anybody: where they graze follows from the place and
 * from the clock that all friends share, and how they part round a rider from that rider. They can be neither touched nor hunted.
 *
 * Whatever moves is kept in metres from its own herd's place, so the seam means nothing here.
 */
export type HerdKind = 'blackbuck' | 'nilgai' | 'camel' | 'horse' | 'elephant' | 'yak' | 'khur' | 'chital';
interface Nature {
  /** Metres a second, grazing along and running for it. */
  walk: number;
  run: number;
  /** How near one may come on foot; and how much room each keeps from the next. */
  shy: number;
  room: number;
  many: [number, number];
}
export const NATURE: Record<HerdKind, Nature> = {
  blackbuck: { walk: 1.1, run: 17, shy: 26, room: 2.6, many: [9, 15] },
  nilgai: { walk: 1, run: 13, shy: 22, room: 3.4, many: [5, 8] },
  camel: { walk: 1.2, run: 11, shy: 15, room: 4.4, many: [5, 9] },
  horse: { walk: 1.2, run: 16, shy: 20, room: 3.6, many: [7, 13] },
  elephant: { walk: 1, run: 7, shy: 13, room: 6, many: [4, 7] },
  yak: { walk: 0.8, run: 8, shy: 14, room: 3.6, many: [5, 9] },
  khur: { walk: 1.2, run: 17, shy: 26, room: 3.2, many: [7, 12] },
  chital: { walk: 0.9, run: 14, shy: 22, room: 2.6, many: [6, 11] },
};
/** Who lives in each country, in the order of OUTLANDS, the plains last; and how likely each square of it has a herd. */
const FOLK: [HerdKind[], number][] = [
  [['camel'], 0.75],
  [['yak'], 0.6],
  [['chital'], 0.7],
  [['horse'], 0.75],
  [['nilgai'], 0.12],
  [['khur'], 0.6],
  [['blackbuck', 'horse'], 0.7],
  [['nilgai', 'chital'], 0.45],
  [['blackbuck', 'horse'], 0.8],
  [['blackbuck', 'horse', 'nilgai'], 0.5],
];
export interface Herd {
  kind: HerdKind;
  x: number;
  z: number;
  n: number;
  seed: number;
  /** Those with a pasture on each side of a road: which way is across, and how far out each lies. Then x, z is the road's middle. */
  over: { x: number; z: number; far: number } | null;
  /** A highway is near enough to matter. */
  road: boolean;
}
export type Spot = { x: number; z: number };

const CELL = 240,
  ROW = SPAN / CELL;
/** Which way leads straight off the nearest highway. */
export function offRoad(x: number, z: number, out: Spot): Spot {
  const gx = highwayNear(x + 0.5, z) - highwayNear(x - 0.5, z),
    gz = highwayNear(x, z + 0.5) - highwayNear(x, z - 0.5),
    l = Math.hypot(gx, gz) || 1;
  out.x = gx / l;
  out.z = gz / l;
  return out;
}
const level = (x: number, z: number, wide: number): boolean => {
  const y = ground(x, z);
  if (y < SEA + 1.6) return false;
  for (let i = 0; i < 6; i++) {
    const h = ground(x + Math.cos(i * 1.047) * wide, z + Math.sin(i * 1.047) * wide);
    if (h < SEA + 0.9 || Math.abs(h - y) > 0.22 * wide) return false;
  }
  return true;
};
function scattered(): Herd[] {
  const out: Herd[] = [],
    g = { x: 0, z: 0 },
    clearOf = (x: number, z: number): boolean => Math.hypot(wrap(x), wrap(z)) > RING_R + 70 && !waymarkNear(x, z, 45) && out.every((h) => Math.hypot(wrap(h.x - x), wrap(h.z - z)) > 120);
  // elephants come down to every lake
  LAKES.forEach((l, i) => {
    for (let k = 0; k < 12; k++) {
      const a = luck(i * 31 + 5) * 6.283 + k * 0.52;
      let d = 0;
      while (d < l.r * 1.3 && ground(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d) < SEA + 2) d += 3;
      const x = wrap(l.x + Math.cos(a) * (d + 10)),
        z = wrap(l.z + Math.sin(a) * (d + 10));
      if (highwayNear(x, z) < 60 || !clearOf(x, z)) continue;
      out.push({ kind: 'elephant', x, z, n: 4 + Math.floor(luck(i * 31 + 9) * 4), seed: 900 + i, over: null, road: false });
      break;
    }
  });
  for (let c = 0; c < ROW * ROW; c++) {
    const u = luck(c * 9 + 1),
      v = luck(c * 9 + 2);
    let x = ((c % ROW) + 0.15 + 0.7 * u) * CELL - HALF,
      z = (Math.floor(c / ROW) + 0.15 + 0.7 * v) * CELL - HALF;
    const land = passing(x, z, 60),
      [kinds, often] = FOLK[land],
      kind = kinds[Math.floor(luck(c * 9 + 3) * kinds.length)],
      far = highwayNear(x, z);
    if (luck(c * 9 + 4) > often || Math.hypot(x, z) < RING_R + 70) continue;
    offRoad(x, z, g);
    // most keep within sight of a road, which is where they are seen from; some cross it to graze on the other side
    const want = far > 95 && luck(c * 9 + 5) < 0.6 ? 55 + 40 * u : Math.max(far, 48),
      over = far < 190 && luck(c * 9 + 6) < 0.4,
      nx = wrap(x + g.x * (want - far)),
      nz = wrap(z + g.z * (want - far));
    // (but not out of their own country)
    if (passing(nx, nz, 90) === land) (x = nx), (z = nz);
    else if (far < 48) continue;
    const [least, most] = NATURE[kind].many,
      herd: Herd = { kind, x, z, n: least + Math.floor(luck(c * 9 + 7) * (most - least + 1)), seed: c, over: null, road: highwayNear(x, z) < 170 };
    if (over && highwayNear(x, z) < 190) {
      const d = highwayNear(x, z);
      offRoad(x, z, g);
      const mx = x - g.x * d,
        mz = z - g.z * d,
        out2 = 46 + 12 * v;
      // (a plain stretch: level on both sides, and the same road from either)
      if (highwayNear(mx, mz) < 1.5 && [-1, 1].every((s) => Math.abs(highwayNear(mx + g.x * out2 * s, mz + g.z * out2 * s) - out2) < 3 && level(mx + g.x * out2 * s, mz + g.z * out2 * s, 14)) && clearOf(mx, mz)) {
        out.push({ ...herd, x: wrap(mx), z: wrap(mz), over: { x: g.x, z: g.z, far: out2 }, road: true });
        continue;
      }
    }
    if (clearOf(x, z) && highwayNear(x, z) > 40 && level(x, z, 22)) out.push(herd);
  }
  return out;
}
export const HERDS: readonly Herd[] = scattered();

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Where the middle of a herd means to be, from its own place: it drifts round its pasture; some go over to the other one. */
export function pasture(h: Herd, clock: number, out: Spot): Spot {
  const a = (clock * 2 * Math.PI) / (190 + 70 * luck(h.seed * 5 + 1)) + luck(h.seed * 5 + 2) * 6.283,
    r = h.over ? 9 : 20;
  out.x = Math.cos(a) * r;
  out.z = Math.sin(a * 2) * r * 0.5;
  if (h.over) {
    const round = 170 + 80 * luck(h.seed * 5 + 3),
      t = (((clock / round + luck(h.seed * 5 + 4)) % 1) + 1) % 1,
      // it takes them as long as a brisk trot
      take = (h.over.far * 2) / (NATURE[h.kind].run * 0.45) / round,
      side = 1 - 2 * ease(t / take) + 2 * ease((t - 0.5) / take);
    out.x += h.over.x * h.over.far * side;
    out.z += h.over.z * h.over.far * side;
  }
  return out;
}
/** …and one of them: scattered about it like seeds in a sunflower, each wandering a little. */
export function place(h: Herd, i: number, clock: number, out: Spot): Spot {
  pasture(h, clock, out);
  const d = NATURE[h.kind].room * Math.sqrt(i + 0.6) * 1.15,
    a = i * 2.4 + h.seed,
    w = clock * 0.021 * (1 + (i % 3)) + i * 1.7;
  out.x += Math.cos(a) * d + 1.6 * Math.cos(w);
  out.z += Math.sin(a) * d + 1.6 * Math.sin(w * 1.3);
  return out;
}

/** Somebody who goes by: where, and how fast each way. */
export interface Rider {
  x: number;
  z: number;
  vx: number;
  vz: number;
}
/** No beast is on the road, this far to each side, when somebody comes along it. */
export const LANES = 13;
/** They hear a machine this many seconds off. */
const HEARD = 2.7;
/** How long before it is past does a beast start aside? */
const AHEAD = 1.5;

/** A herd that somebody is near enough to see. Every number is in metres from the herd's own place. */
export class Roaming {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly face: Float32Array;
  readonly speed: Float32Array;
  /** Seconds that each goes on running. */
  readonly fright: Float32Array;
  /** How far each has walked, for its legs. */
  readonly gone: Float32Array;
  /** Whether it has its head down to eat. */
  readonly eats: Uint8Array;
  private to = { x: 0, z: 0 };
  private away = { x: 0, z: 0 };
  private startled = -1;
  private then: number;
  constructor(
    readonly herd: Herd,
    clock: number
  ) {
    const n = herd.n,
      f = (): Float32Array => new Float32Array(n);
    this.x = f();
    this.z = f();
    this.face = f();
    this.speed = f();
    this.fright = f();
    this.gone = f();
    this.eats = new Uint8Array(n);
    this.then = clock;
    this.settle(clock);
  }
  /** Sets everybody down where the clock says. */
  settle(clock: number): void {
    for (let i = 0; i < this.herd.n; i++) {
      place(this.herd, i, clock, this.to);
      this.x[i] = this.to.x;
      this.z[i] = this.to.z;
      this.face[i] = luck(this.herd.seed * 50 + i) * 6.283;
      this.speed[i] = this.fright[i] = 0;
    }
    this.then = clock;
  }
  step(dt: number, clock: number, riders: readonly Rider[], many = riders.length): void {
    // (a clock that has jumped was somebody else's: join it)
    if (Math.abs(clock - this.then) > 4) this.settle(clock);
    this.then = clock;
    if (dt <= 0) return;
    const { herd, to, away, x, z, face, speed, fright } = this,
      { walk, run, shy, room } = NATURE[herd.kind],
      wet = herd.kind === 'elephant';
    let comes = false,
      scared = false;
    for (let r = 0; r < many; r++) {
      const q = riders[r],
        v = Math.hypot(q.vx, q.vz);
      if (v > 4 && Math.hypot(wrap(q.x - herd.x), wrap(q.z - herd.z)) < Math.max(90, v * HEARD)) comes = true;
    }
    for (let i = 0; i < herd.n; i++) {
      // how each rider's way will pass it: aside is straight away from the line, not from where the rider is now
      let px = 0,
        pz = 0,
        press = 0;
      for (let r = 0; r < many; r++) {
        const q = riders[r],
          v = Math.hypot(q.vx, q.vz),
          rx = x[i] - wrap(q.x - herd.x),
          rz = z[i] - wrap(q.z - herd.z),
          along = v > 1 ? Math.max(0, Math.min(v * AHEAD, (rx * q.vx + rz * q.vz) / v)) : 0,
          ax = rx - (v > 1 ? (q.vx / v) * along : 0),
          az = rz - (v > 1 ? (q.vz / v) * along : 0),
          d = Math.hypot(ax, az),
          reach = v < 0.6 ? shy * 0.35 : v < 6 ? shy * 0.75 : shy * (1 + Math.min(0.5, v / 300));
        if (d >= reach) continue;
        const k = 1 - d / reach;
        // (one who stands in the very line of it goes to its own side)
        const lone = d < 0.4,
          s = i % 2 ? 1 : -1;
        px += (lone ? (-q.vz / (v || 1)) * s : ax / d) * (0.4 + k);
        pz += (lone ? (q.vx / (v || 1)) * s : az / d) * (0.4 + k);
        press = Math.max(press, k);
      }
      if (press) (fright[i] = 2.2 + 2.4 * luck(herd.seed * 90 + i)), (scared = true);
      else if (this.startled > 0.12 + 0.7 * luck(herd.seed * 70 + i) && this.startled < 1.2) fright[i] = Math.max(fright[i], 1.5);
      place(herd, i, clock, to);
      let gx = to.x - x[i],
        gz = to.z - z[i],
        want = 0;
      const off = Math.hypot(gx, gz);
      if (fright[i] > 0) {
        fright[i] -= dt;
        const fx = Math.sin(face[i]),
          fz = Math.cos(face[i]);
        gx = px * 2.4 + fx;
        gz = pz * 2.4 + fz;
        want = run * (0.82 + 0.3 * luck(herd.seed * 60 + i)) * (press ? 1 : Math.min(1, 0.3 + fright[i] * 0.5));
      } else if (off > (speed[i] > 0.2 ? 0.5 : 2.4)) want = off > 40 ? run * 0.6 : off > 9 ? run * 0.42 : walk;
      // (nobody walks through the next one)
      for (let k = 0; k < herd.n; k++) {
        if (k === i) continue;
        const sx = x[i] - x[k],
          sz = z[i] - z[k],
          s = sx * sx + sz * sz,
          near = room * 0.62;
        if (s < near * near && s > 1e-6) {
          const d = Math.sqrt(s),
            by = (near - d) * (want > 0 ? 1 : 0.4);
          x[i] += (sx / d) * by * dt * 2;
          z[i] += (sz / d) * by * dt * 2;
        }
      }
      let hold = false;
      if (herd.road && (comes || fright[i] > 0)) {
        const wx = herd.x + x[i],
          wz = herd.z + z[i],
          d = highwayNear(wx, wz);
        if (d < LANES + 5) {
          offRoad(wx, wz, away);
          if (d < LANES) {
            // on the tarmac, and somebody comes: off it, by the shorter way
            gx = away.x;
            gz = away.z;
            want = run;
            fright[i] = Math.max(fright[i], 0.5);
          } else {
            // beside it: they wait, or run along it, but do not go over
            const l = Math.hypot(gx, gz) || 1,
              inward = (gx * away.x + gz * away.z) / l;
            if (inward < 0) {
              gx = gx / l - away.x * inward + away.x * 0.15;
              gz = gz / l - away.z * inward + away.z * 0.15;
              if (fright[i] <= 0) hold = true;
            }
          }
        }
      }
      if (hold) want = 0;
      const pace = speed[i],
        quick = fright[i] > 0 ? 26 : 5;
      speed[i] = pace < want ? Math.min(want, pace + quick * dt) : Math.max(want, pace - quick * 0.7 * dt);
      if (want > 0) {
        const turn = Math.atan2(gx, gz) - face[i],
          by = Math.atan2(Math.sin(turn), Math.cos(turn)),
          most = (fright[i] > 0 ? 9 : 2.2) * dt;
        face[i] += Math.max(-most, Math.min(most, by));
      }
      if (speed[i] > 0.02) {
        const nx = x[i] + Math.sin(face[i]) * speed[i] * dt,
          nz = z[i] + Math.cos(face[i]) * speed[i] * dt,
          y = ground(herd.x + nx, herd.z + nz);
        // (into the water go only elephants, and not they beyond their knees)
        if (y > SEA + (wet ? -0.7 : 0.35) || y > ground(herd.x + x[i], herd.z + z[i])) {
          x[i] = nx;
          z[i] = nz;
          this.gone[i] += speed[i] * dt;
        } else face[i] += 3 * dt;
      }
      this.eats[i] = +(speed[i] < 0.1 && fright[i] <= 0 && !hold && Math.sin(clock * 0.23 + i * 2.1 + herd.seed) > -0.45);
    }
    this.startled = scared ? Math.max(0, this.startled) + dt : -1;
  }
}

// ---- birds ----
export type BirdKind = 'crane' | 'parakeet' | 'kite';
export interface Flock {
  kind: BirdKind;
  x: number;
  z: number;
  /** How high they sit: cranes on the ground, parakeets in the crown of a tree. */
  perch: number;
  n: number;
  seed: number;
}
/** Seconds that a flock is in the air, once put up. */
export const ALOFT: Record<'crane' | 'parakeet', number> = { crane: 26, parakeet: 15 };
function flocks(): Flock[] {
  const out: Flock[] = [];
  // cranes on the shores of the lakes, and where the ground is wide and bare
  LAKES.forEach((l, i) => {
    for (let k = 0; k < 3; k++) {
      const a = luck(i * 17 + k * 3 + 400) * 2 + k * 2.1;
      let d = 0;
      while (d < l.r && ground(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d) < SEA + 0.25) d += 2;
      out.push({ kind: 'crane', x: wrap(l.x + Math.cos(a) * (d + 4)), z: wrap(l.z + Math.sin(a) * (d + 4)), perch: 0, n: 7 + Math.floor(luck(i * 17 + k) * 6), seed: 500 + i * 3 + k });
    }
  });
  HIGHWAYS.forEach((h, no) => {
    if (h.kind !== 'x' && h.kind !== 'z') return;
    for (let k = 0; k < h.points.length - 1; k += 8) {
      const [x, z] = h.points[k],
        along = h.kind === 'x' ? x : z,
        land = passing(x, z),
        s = luck(no * 700 + k) < 0.5 ? -1 : 1,
        side = LAMP_SIDE + 5,
        px = wrap(h.kind === 'x' ? x : x + side * s),
        pz = wrap(h.kind === 'x' ? z + side * s : z);
      if (highwayNear(px, pz) < side - 2 || waymarkNear(px, pz, 10)) continue;
      if (rowsAt(no, along) && land !== 0 && land !== 4 && land !== 5 && land !== 1 && luck(no * 700 + k + 1) < 0.6) out.push({ kind: 'parakeet', x: px, z: pz, perch: 7, n: 9 + Math.floor(luck(no * 700 + k + 2) * 7), seed: no * 1000 + k });
      else if (([3, 5, 8].includes(land) || land === 9) && luck(no * 700 + k + 3) < (land === 9 ? 0.07 : 0.3)) {
        const far = 26 + 22 * luck(no * 700 + k + 4),
          fx = wrap(h.kind === 'x' ? x : x + far * s),
          fz = wrap(h.kind === 'x' ? z + far * s : z);
        if (ground(fx, fz) > SEA + 1 && highwayNear(fx, fz) > 22) out.push({ kind: 'crane', x: fx, z: fz, perch: 0, n: 8 + Math.floor(luck(no * 700 + k + 5) * 7), seed: no * 1000 + k });
      }
    }
  });
  return out;
}
export const FLOCKS: readonly Flock[] = flocks();

/** Is this flock put up by any of them? They go well before a fast machine is there. */
export function startles(f: Flock, riders: readonly Rider[], many = riders.length): Rider | null {
  for (let r = 0; r < many; r++) {
    const q = riders[r],
      v = Math.hypot(q.vx, q.vz),
      rx = wrap(f.x - q.x),
      rz = wrap(f.z - q.z),
      along = v > 1 ? Math.max(0, Math.min(v * 1.7, (rx * q.vx + rz * q.vz) / v)) : 0;
    if (Math.hypot(rx - (v > 1 ? (q.vx / v) * along : 0), rz - (v > 1 ? (q.vz / v) * along : 0)) < (v < 6 ? 15 : 42)) return q;
  }
  return null;
}
/** Bird `i`, `u` seconds after they went up, `way` being where to (radians): from its perch, once round, and down on it again. */
export function flight(f: Flock, i: number, u: number, way: number, out: { x: number; y: number; z: number; face: number; up: number }): typeof out {
  const long = ALOFT[f.kind as 'crane'],
    small = f.kind === 'parakeet',
    r1 = luck(f.seed + i * 7),
    r2 = luck(f.seed + i * 7 + 1),
    late = r1 * (small ? 0.5 : 1.3),
    t = Math.max(0, Math.min(1, (u - late) / (long - 1.4))),
    // (off quickly, home slowly)
    round = t * 2 * Math.PI,
    R = (small ? 34 : 52) * (0.85 + 0.3 * r2),
    sat = Math.sqrt(i + 0.5) * (small ? 0.55 : 2),
    a = i * 2.4 + f.seed,
    sx = Math.cos(a) * sat,
    sz = Math.sin(a) * sat,
    ox = Math.sin(way),
    oz = Math.cos(way),
    // a circle that touches the perch, its middle R away along `way`
    p = R * (1 - Math.cos(round)),
    q = R * Math.sin(round) * (small ? 0.7 : 0.9);
  out.up = t <= 0 || t >= 1 ? 0 : Math.min(1, t * (small ? 9 : 6), (1 - t) * 8);
  const swell = out.up * (small ? 2.2 : 3.2),
    wob = u * (small ? 2.3 : 1.1) + i * 1.9;
  out.x = sx + ox * p + oz * q + Math.sin(wob) * swell * 0.5 + (r1 - 0.5) * swell * 2;
  out.z = sz + oz * p - ox * q + Math.cos(wob * 0.8) * swell * 0.5 + (r2 - 0.5) * swell * 2;
  out.y = f.perch * (small ? 0.75 + 0.35 * r2 : 1) + out.up * ((small ? 7 : 15) * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) + 3 * (r2 - 0.3) + Math.sin(wob) * 0.5);
  if (out.up) {
    const dx = ox * Math.sin(round) + oz * Math.cos(round) * 0.8,
      dz = oz * Math.sin(round) - ox * Math.cos(round) * 0.8;
    out.face = Math.atan2(dx, dz);
  } else out.face = r2 * 6.283;
  return out;
}

/** The kites: one warm current in each square of this many metres, with two or three on it, always turning. */
export const THERMAL = 400;
export function kite(cell: number, i: number, clock: number, out: { x: number; y: number; z: number; face: number }): boolean {
  const n = SPAN / THERMAL,
    s = cell * 13 + 7000;
  if (i >= 1 + Math.floor(luck(s) * 3) || luck(s + 1) < 0.25) return false;
  const a = clock * (0.2 + 0.05 * i) * (luck(s + 2) < 0.5 ? -1 : 1) + i * 2.3,
    turn = luck(s + 2) < 0.5 ? -1 : 1,
    r = 24 + 11 * i + 6 * Math.sin(clock * 0.05 + i);
  out.x = ((cell % n) + 0.3 + 0.4 * luck(s + 3)) * THERMAL - HALF + Math.cos(a) * r + 30 * Math.sin(clock * 0.013 + s);
  out.z = (Math.floor(cell / n) + 0.3 + 0.4 * luck(s + 4)) * THERMAL - HALF + Math.sin(a) * r + 30 * Math.cos(clock * 0.011 + s);
  out.y = 34 + 9 * i + 16 * luck(s + 5) + 6 * Math.sin(clock * 0.07 + i * 2);
  out.face = Math.atan2(-Math.sin(a) * turn, Math.cos(a) * turn);
  return true;
}
