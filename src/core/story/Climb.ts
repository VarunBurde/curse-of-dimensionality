import { AHEAD, BEAT, course, DROP, LANE, type Course, type Mirror, type Piece } from './Course';

/**
 * Story mode's rules: running, walls, ledges, roots, and a wheel of time that turns back.
 * Every player moves their own traveller; the host keeps the drum, the gates and the tīrthas.
 */
export interface Orders {
  /** Which way to go, in the world (length ≤ 1). Only the part along the rail counts. */
  x: number;
  z: number;
  /** Pressed this frame. */
  jump: boolean;
  power: boolean;
  letGo: boolean;
  /** Held. */
  rewind: boolean;
}
export const idle = (): Orders => ({ x: 0, z: 0, jump: false, power: false, letGo: false, rewind: false });

export type Mode = 'free' | 'wall' | 'climb' | 'ledge' | 'pull' | 'vine' | 'silk' | 'fallen';
export const MODES: Mode[] = ['free', 'wall', 'climb', 'ledge', 'pull', 'vine', 'silk', 'fallen'];

export interface Runner {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  face: number;
  /** Which stretch of the rail the feet are on. */
  leg: number;
  mode: Mode;
  /** Seconds in this mode. */
  t: number;
  grounded: boolean;
  /** Grace after leaving an edge, and a jump asked for just before landing. */
  coyote: number;
  buffer: number;
  /** The way out from the wall, ledge or root being held. */
  nx: number;
  nz: number;
  /** The piece held or stood on, and the last wall used since the ground. */
  on: number;
  last: number;
  /** Seconds a kick still carries you before the air lets you steer. */
  fling: number;
  /** Seconds before a ledge or a root can be caught again. */
  busy: number;
  /** Where a pull or a thread is going. */
  tx: number;
  ty: number;
  tz: number;
  /** On a root: how far out along the swing (radians), how fast, the last of the snatch easing away, and a leap asked for. */
  swing: number;
  spin: number;
  slip: number;
  wish: boolean;
  // The powers
  layer: number;
  ring: number;
  wing: boolean;
  still: number;
  light: boolean;
  small: boolean;
  stones: number;
  cool: number;
}

export const HALF = 0.32;
export const TALL = 1.75;
const SPEED = 6.2;
const G = 22;
const LEAP = 8.2;
const RUN_TIME = 1.25;
const CLIMB_TIME = 0.46;
/** Hanging hands are this far above the feet. */
export const REACH = 1.95;
/** A root is this long above the hands, and the whole swing (root and body) this long; its pace, widest swing, and where a leap is ripe. */
export const ROOT = 5.5;
export const SWING_R = ROOT + REACH;
const SWING_W = 2.7,
  SWING_MAX = 0.62;
export const RIPE = 0.24;
export const AMRTA = 3;
export const AMRTA_MAX = 5;
export const REWIND = 8;
const TICK = 1 / 30;
export const HOLD_ALONE = 10;
export const HOLD_TEAM = 1.5;
export const RING = 3.4;
export const STILL = 4.5;
const STONE_LIFE = 5;
const CRUMBLE = 0.7;
const MEND = 3.5;

export type Happening =
  | 'jump' | 'sail' | 'swish' | 'land' | 'wall' | 'kick' | 'ledge' | 'vine' | 'fall' | 'axe' | 'thorns'
  | 'drop' | 'tirtha' | 'plate' | 'gate' | 'power' | 'deny' | 'rewind' | 'return' | 'crumble' | 'end'
  | 'surge' | 'tide' | 'spark' | 'full';

/** The last stretch is a chase: Saṃśaya's tide follows the way at this share of a perfect pace,
 * after this many seconds' start. */
const TIDE_PACE = 0.6,
  TIDE_GRACE = 4;

/** This many sparks make a drop of amṛta. */
export const SPARKS_A_DROP = 40;

interface Moment {
  r: Runner;
  clock: number;
  crumble: Float32Array;
}
interface Stone {
  piece: Piece;
  left: number;
}

const born = (x: number, y: number, z: number, face: number): Runner => ({
  x, y, z, vx: 0, vy: 0, vz: 0, face, leg: 0, mode: 'free', t: 0, grounded: true, coyote: 0, buffer: 0, nx: 0, nz: 0, on: -1, last: -1, fling: 0, busy: 0,
  tx: 0, ty: 0, tz: 0, swing: 0, spin: 0, slip: 0, wish: false, layer: 0, ring: 0, wing: true, still: 0, light: false, small: false, stones: 3, cool: 0,
});

export const angleOf = (x: number, z: number): number => Math.atan2(x, z);

export class Climb {
  readonly course: Course;
  me: Runner;
  clock = 0;
  time = 0;
  /** Drops of amṛta: each one turns the wheel of time back once. */
  amrta = AMRTA;
  taken = 0; // bits, one per drop picked up
  tirtha = -1;
  open = 0; // bits, one per gate
  /** Seconds each lotus plate stays lit. */
  lit: number[];
  crumble: Float32Array;
  stones: Stone[] = [];
  /** Chāyā, standing where she was left. */
  shadow: { x: number; y: number; z: number } | null = null;
  /** The next step of the way, for the camera and for hints. */
  step = 0;
  falls = 0;
  /** Sparks of light gathered along the way, one flag each, and how many in all. */
  readonly got: Uint8Array;
  sparks = 0;
  /** How far along the way Saṃśaya's tide has come (a route step), or -1 when it is not rising. */
  tide = -1;
  turns = 0;
  rewinding = false;
  ended = false;
  /** Everyone's places this frame; mine is not in it. */
  others: { x: number; y: number; z: number }[] = [];
  /** Someone in the room is holding time still (5D). */
  held = false;
  events: Happening[] = [];
  private past: Moment[] = [];
  private since = 0;
  private spent = 0;

  /** `amrtaMax`: drops of amṛta you can carry, raised by sādhana in a solo game. */
  constructor(readonly dim: number, readonly amrtaMax = AMRTA_MAX) {
    this.course = course(dim);
    this.lit = this.course.gates.flatMap((g) => g.plates.map(() => 0));
    this.crumble = new Float32Array(this.course.pieces.length);
    this.got = new Uint8Array(this.course.sparks.length);
    const [fx, fz] = AHEAD[0];
    this.me = born(0, 0, 0, angleOf(fx, fz));
  }

  get team(): number {
    return 1 + this.others.length;
  }
  /** Plates that have to burn together: two alone, one each for a team. */
  get needed(): number {
    return Math.max(2, Math.min(3, this.team));
  }

  // ── the shape of the world right now ───────────────────────────────────
  sway(p: Piece, clock = this.clock): number {
    return p.sway ? Math.sin((clock / p.sway.period + p.sway.phase) * Math.PI * 2) : 0;
  }
  /** On which beat of the drum the stones are now. */
  get beat(): number {
    return Math.floor(this.clock / BEAT) % 2;
  }
  /** Seconds until the beat turns. */
  get beatLeft(): number {
    return BEAT - (this.clock % BEAT);
  }
  solid(i: number): boolean {
    const p = this.piece(i),
      r = this.me;
    if (p.layer !== undefined && p.layer !== r.layer) return false;
    if (p.beat !== undefined && p.beat !== this.beat && !r.ring) return false;
    if (p.gate !== undefined && this.open & (1 << p.gate)) return false;
    return !(p.look === 'crumble' && i < this.crumble.length && this.crumble[i] > CRUMBLE);
  }
  piece(i: number): Piece {
    const n = this.course.pieces.length;
    return i < n ? this.course.pieces[i] : this.stones[i - n].piece;
  }
  private get count(): number {
    return this.course.pieces.length + this.stones.length;
  }
  get height(): number {
    return this.me.small ? TALL * 0.45 : TALL;
  }
  private get half(): number {
    return this.me.small ? HALF * 0.55 : HALF;
  }

  /** The first solid piece a body at this place would be inside, or −1. */
  private inside(x: number, y: number, z: number, wide = this.half, tall = this.height): number {
    for (let i = 0; i < this.count; i++) {
      const p = this.piece(i);
      const s = this.sway(p),
        px = p.x + (p.sway ? p.sway.x * s : 0),
        pz = p.z + (p.sway ? p.sway.z * s : 0);
      if (Math.abs(x - px) >= p.a + wide || Math.abs(z - pz) >= p.c + wide) continue;
      if (y >= p.y + p.b - 0.001 || y + tall <= p.y - p.b + 0.001) continue;
      if (this.solid(i)) return i;
    }
    return -1;
  }
  /** A face within arm's reach in this direction that rises past the waist. */
  private face(dx: number, dz: number, reach: number): number {
    const r = this.me,
      k = this.height / TALL;
    return this.inside(r.x + dx * reach, r.y + 0.5 * k, r.z + dz * reach, this.half, 0.7 * k);
  }

  // ── the rail ───────────────────────────────────────────────────────────
  /** The stretch of rail nearest a place. */
  legAt(x: number, z: number): number {
    let best = 0,
      near = Infinity;
    this.course.legs.forEach((l, i) => {
      const [fx, fz] = AHEAD[l.dir],
        f = (x - l.x) * fx + (z - l.z) * fz,
        off = Math.abs((x - l.x) * fz) + Math.abs((z - l.z) * fx),
        d = off + Math.max(0, -f, f - l.len);
      if (d < near) (near = d), (best = i);
    });
    return best;
  }
  /** Which way "on" is: → on the keys, right in the picture. */
  get ahead(): readonly [number, number] {
    return AHEAD[this.course.legs[this.me.leg].dir];
  }
  /** Between two facing walls every push carries on the way the last kick sent you. */
  private facing(): boolean {
    const r = this.me;
    if (r.mode !== 'free' || r.grounded || r.last < 0) return false;
    const [fx, fz] = this.ahead;
    if (Math.abs(r.nx * fx + r.nz * fz) < 0.5) return false;
    for (let d = 0.4; d < 3.4; d += 0.5) {
      const i = this.face(r.nx, r.nz, d);
      if (i >= 0) return i !== r.last && !this.piece(i).slick;
    }
    return false;
  }
  /** Orders cut down to the one line there is to walk. */
  private onRail(o: Orders): Orders {
    const [fx, fz] = this.ahead,
      f = o.x * fx + o.z * fz;
    if (Math.abs(f) > 0.1 && this.facing()) return { ...o, x: this.me.nx, z: this.me.nz };
    return { ...o, x: fx * f, z: fz * f };
  }
  /** Feet back on the line: speed across it is lost, and at a corner speed along it turns with it. */
  private rail(): void {
    const r = this.me,
      legs = this.course.legs;
    let l = legs[r.leg],
      [fx, fz] = AHEAD[l.dir],
      f = (r.x - l.x) * fx + (r.z - l.z) * fz;
    const v = r.vx * fx + r.vz * fz,
      look = Math.sin(r.face) * fx + Math.cos(r.face) * fz;
    let side = (r.z - l.z) * fx - (r.x - l.x) * fz;
    const past = f > l.len ? 1 : f < 0 && r.leg ? -1 : 0;
    if (past) {
      f = past > 0 ? f - l.len : f + legs[r.leg - 1].len;
      r.leg += past;
      l = legs[r.leg];
      [fx, fz] = AHEAD[l.dir];
      side = 0;
      if (r.mode === 'free') r.face = angleOf(fx * Math.sign(look || 1), fz * Math.sign(look || 1));
    }
    let lane = 0;
    for (const m of this.course.mirrors) {
      if (m.leg !== r.leg || f <= m.from || f >= m.to) continue;
      const out = Math.min(1, (f - m.from) / 1.4, (m.to - f) / 1.4);
      const s = out < 1 ? (f - m.from < m.to - f ? m.first : m.last) : Math.sign(side) || m.first;
      lane = LANE * s * out;
    }
    r.x = l.x + fx * f - fz * lane;
    r.z = l.z + fz * f + fx * lane;
    r.vx = fx * v;
    r.vz = fz * v;
  }

  // ── time ───────────────────────────────────────────────────────────────
  private remember(dt: number): void {
    this.since += dt;
    if (this.since < TICK) return;
    this.since = 0;
    const m = this.past.length >= REWIND / TICK ? this.past.shift()! : { r: { ...this.me }, clock: 0, crumble: new Float32Array(this.crumble.length) };
    Object.assign(m.r, this.me);
    m.clock = this.clock;
    m.crumble.set(this.crumble);
    this.past.push(m);
  }
  /** Seconds of the past still on the wheel. */
  get wheel(): number {
    return this.past.length * TICK;
  }
  private turnBack(dt: number): void {
    this.spent += dt * 1.7;
    let m: Moment | undefined;
    while (this.spent >= TICK && this.past.length) {
      this.spent -= TICK;
      m = this.past.pop();
    }
    if (!m) return;
    Object.assign(this.me, m.r);
    // Alone, the whole world turns with you. Friends keep their own time.
    if (this.team === 1) {
      this.clock = m.clock;
      this.crumble.set(m.crumble);
    }
  }
  /** Back to the last tīrtha, with the wheel wound afresh. */
  comeBack(): void {
    const s = this.tirtha < 0 ? null : this.course.tirthas[this.tirtha];
    const [fx, fz] = AHEAD[s?.dir ?? 0];
    this.me = born(s ? s.x - fx * 0.9 : 0, s?.y ?? 0, s ? s.z - fz * 0.9 : 0, angleOf(fx, fz));
    this.me.leg = this.legAt(this.me.x, this.me.z);
    this.crumble.fill(0);
    this.stones.length = 0;
    this.past.length = 0;
    this.rewinding = false;
    this.amrta = Math.max(this.amrta, AMRTA);
    this.step = this.nearestStep();
    this.tide = -1; // the chase starts over, with its head start
    this.events.push('return');
  }
  private nearestStep(): number {
    let best = 0,
      near = Infinity;
    this.course.route.forEach((n, i) => {
      const d = Math.hypot(n.x - this.me.x, n.z - this.me.z) + 3 * Math.abs(n.y - this.me.y);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  }

  // ── one frame ──────────────────────────────────────────────────────────
  update(dt: number, o: Orders): void {
    if (this.ended) return;
    this.time += dt;
    // Held past the end of memory, the world waits for the key to be let go: one hold, one drop.
    const wantsBack = o.rewind && (this.rewinding || (this.past.length > 0 && this.amrta > 0));
    if (wantsBack && !this.rewinding) {
      this.amrta--;
      this.turns++;
      this.spent = 0;
      this.events.push('rewind');
    }
    this.rewinding = wantsBack;
    if (this.rewinding) {
      if (this.team > 1) this.clock += dt;
      if (this.tide >= 0) this.tide -= 2 * this.tidePace() * dt; // turning back time turns the tide back too
      this.turnBack(dt);
      return;
    }
    if (this.me.mode === 'fallen') {
      this.me.t += dt;
      if (this.team > 1) this.clock += dt;
      if (this.me.t > 0.35 && (o.jump || (!this.amrta && this.me.t > 1.4) || this.me.t > 9)) this.comeBack();
      return;
    }
    this.remember(dt);
    const steps = Math.ceil(dt / (1 / 90)),
      h = dt / steps;
    for (let i = 0; i < steps && this.is('free', 'wall', 'climb', 'ledge', 'pull', 'vine', 'silk'); i++) {
      const before = this.clock;
      if (!this.held && !this.me.still) this.clock += h;
      this.carry(before);
      this.tick(h, o);
      o = { ...o, jump: false, power: false, letGo: false };
    }
    this.world(dt);
    this.chase(dt);
  }
  private tidePace(): number {
    return (TIDE_PACE * this.course.route.length) / PARS[this.dim];
  }
  /** From the second-last tīrtha to the summit, the way behind you drowns. */
  private chase(dt: number): void {
    const t = this.course.tirthas,
      k = t.length - 2;
    if (k < 1 || this.tirtha !== k || this.ended) {
      this.tide = -1;
      return;
    }
    if (this.tide < 0) {
      const s = t[k];
      let from = 0;
      this.course.route.forEach((n, i) => Math.hypot(n.x - s.x, n.z - s.z) + Math.abs(n.y - s.y) < 2.5 && (from = from || i));
      this.tide = from - TIDE_GRACE * this.tidePace();
      this.events.push('surge');
    }
    this.tide += this.tidePace() * dt;
    if (this.step < this.tide - 0.5) this.fall('tide');
  }
  private is(...m: Mode[]): boolean {
    return m.includes(this.me.mode);
  }
  /** Ride on whatever is moving under your feet or hands. */
  private carry(before: number): void {
    const r = this.me;
    if (r.on < 0 || r.on >= this.count || !(r.grounded || this.is('ledge', 'wall', 'climb'))) return;
    const p = this.piece(r.on);
    if (!p.sway) return;
    const d = this.sway(p) - this.sway(p, before);
    r.x += p.sway.x * d;
    r.z += p.sway.z * d;
  }
  private to(mode: Mode): void {
    this.me.mode = mode;
    this.me.t = 0;
  }

  private tick(h: number, o: Orders): void {
    const r = this.me;
    r.t += h;
    r.busy = Math.max(0, r.busy - h);
    r.fling = Math.max(0, r.fling - h);
    r.cool = Math.max(0, r.cool - h);
    r.ring = Math.max(0, r.ring - h);
    r.still = Math.max(0, r.still - h);
    r.buffer = o.jump ? 0.14 : Math.max(0, r.buffer - h);
    o = this.onRail(o);
    if (o.power) this.power(o);
    if (r.mode === 'free') this.free(h, o);
    else if (r.mode === 'wall') this.wall(h, o);
    else if (r.mode === 'climb') this.climb(h, o);
    else if (r.mode === 'ledge') this.ledge(o);
    else if (r.mode === 'pull') this.pull(h);
    else if (r.mode === 'vine') this.vine(h, o);
    else if (r.mode === 'silk') this.silk(h);
    this.rail();
    this.dangers();
  }

  private leap(vx: number, vz: number, vy: number, what: Happening): void {
    const r = this.me;
    r.vx = vx;
    r.vz = vz;
    r.vy = vy;
    r.buffer = 0;
    r.coyote = 0;
    r.grounded = false;
    r.fling = what === 'kick' ? 0.42 : 0;
    if (vx || vz) r.face = angleOf(vx, vz);
    this.to('free');
    this.events.push(what);
  }

  private free(h: number, o: Orders): void {
    const r = this.me,
      size = r.small ? 0.72 : 1;
    const want = Math.hypot(o.x, o.z),
      top = SPEED * size;
    const k = Math.min(1, h * (r.grounded ? 13 : r.fling ? 0.3 : want ? 3.4 : 0.6));
    r.vx += (o.x * top - r.vx) * k;
    r.vz += (o.z * top - r.vz) * k;
    if (want > 0.1) r.face = angleOf(o.x, o.z);
    r.coyote = r.grounded ? 0.1 : Math.max(0, r.coyote - h);
    if (r.buffer && r.coyote) this.leap(r.vx, r.vz, LEAP * (r.small ? 0.72 : 1), 'jump');
    r.vy = Math.max(-26, r.vy - (r.light ? 7.4 : G) * h);
    this.move(h);
    if (r.grounded || r.small || want < 0.1) return;
    const ux = o.x / want,
      uz = o.z / want;
    if (!r.busy && r.vy < 4 && this.catchLedge(ux, uz)) return;
    if (this.catchVine()) return;
    for (const [dx, dz] of AHEAD) {
      const i = this.face(dx, dz, 0.45);
      if (i < 0 || i === r.last || this.piece(i).slick || this.piece(i).b < 1) continue;
      const into = ux * dx + uz * dz,
        along = Math.abs(r.vx * dz) + Math.abs(r.vz * dx);
      r.nx = -dx;
      r.nz = -dz;
      if (into > 0.75) {
        r.on = r.last = i;
        this.to('climb');
        this.events.push('wall');
        return;
      }
      if (into > -0.3 && along > 3.2 && r.vy > -7) {
        r.on = r.last = i;
        this.to('wall');
        this.events.push('wall');
        return;
      }
    }
  }

  /** Slide along each axis in turn, stop at stone and stand on it. */
  private move(h: number): void {
    const r = this.me;
    for (const axis of ['x', 'z'] as const) {
      const v = axis === 'x' ? 'vx' : 'vz',
        was = r[axis];
      r[axis] += r[v] * h;
      const i = this.inside(r.x, r.y, r.z);
      if (i < 0) continue;
      const p = this.piece(i),
        up = p.y + p.b - r.y;
      // Small steps are walked up without a jump.
      if (up < 0.42 && (r.grounded || r.vy <= 0) && this.inside(r.x, p.y + p.b, r.z) < 0) r.y = p.y + p.b;
      else {
        r[axis] = was;
        r[v] = 0;
      }
    }
    const was = r.y,
      stood = r.grounded;
    r.y += r.vy * h;
    const i = this.inside(r.x, r.y, r.z);
    r.grounded = false;
    if (i < 0) {
      r.on = -1;
      return;
    }
    const p = this.piece(i);
    if (r.vy <= 0) {
      r.y = p.y + p.b;
      if (!stood && r.vy < -3) this.events.push('land');
      r.grounded = true;
      r.on = i;
      r.last = -1;
      r.wing = true;
      if (i < this.course.pieces.length) r.stones = 3;
      r.vy = -1; // keeps the feet on the stone, whatever the gravity
    } else {
      r.y = was;
      r.vy = 0;
    }
  }

  private wall(h: number, o: Orders): void {
    const r = this.me;
    // Along the wall, the way we were already going.
    if (r.t <= h * 1.5) {
      const along = r.vx * -r.nz + r.vz * r.nx >= 0 ? 1 : -1;
      r.tx = -r.nz * along;
      r.tz = r.nx * along;
      r.face = angleOf(r.tx, r.tz);
    }
    if (r.buffer) {
      r.busy = 0.12;
      return this.leap(r.tx * 5.4 + r.nx * 5.2, r.tz * 5.4 + r.nz * 5.2, LEAP * 0.94, 'kick');
    }
    r.vx = r.tx * 7.1;
    r.vz = r.tz * 7.1;
    r.vy = 3.2 - 5 * r.t;
    const vy = r.vy;
    this.move(h);
    r.vy = vy;
    const gone = this.face(-r.nx, -r.nz, 0.55) < 0;
    if (r.grounded) return this.to('free');
    if (gone || r.t > RUN_TIME || o.letGo || o.x * r.tx + o.z * r.tz < -0.4 || (!o.x && !o.z)) {
      r.vy = gone ? 3.4 : 0.5;
      this.to('free');
    }
  }

  private climb(h: number, o: Orders): void {
    const r = this.me;
    r.face = angleOf(-r.nx, -r.nz);
    if (r.buffer) {
      r.busy = 0.1;
      return this.leap(r.nx * 6, r.nz * 6, LEAP, 'kick');
    }
    r.vx = r.vz = 0;
    r.vy = 8.4 * (1 - r.t / (CLIMB_TIME * 1.6));
    this.move(h);
    if (this.catchLedge(-r.nx, -r.nz)) return;
    if (r.t > CLIMB_TIME || o.letGo || this.face(-r.nx, -r.nz, 0.55) < 0 || r.vy <= 0) {
      // A breath on the wall in which a kick still counts.
      if (r.t < CLIMB_TIME + 0.22 && !o.letGo && this.face(-r.nx, -r.nz, 0.55) >= 0) return;
      this.to('free');
      r.vy = Math.min(r.vy, 0);
    }
  }

  private catchLedge(ux: number, uz: number): boolean {
    const r = this.me;
    const dx = Math.abs(ux) >= Math.abs(uz) ? Math.sign(ux) : 0,
      dz = dx ? 0 : Math.sign(uz);
    const x = r.x + dx * 0.4,
      z = r.z + dz * 0.4;
    // Reach at three heights: a low lip, the chest and the raised hands.
    for (const up of [REACH - 0.1, 1.3, 0.6]) {
      const i = this.inside(x, r.y + up - 0.15, z, this.half, 0.15);
      if (i < 0) continue;
      const p = this.piece(i),
        top = p.y + p.b,
        rise = top - r.y;
      if (rise < 0.42 || rise > REACH + 0.25 || this.inside(x + dx * 0.3, top + 0.01, z + dz * 0.3) >= 0) return false;
      r.nx = -dx;
      r.nz = -dz;
      r.on = i;
      r.vx = r.vy = r.vz = 0;
      r.face = angleOf(dx, dz);
      if (rise < 1.25) this.over(top);
      else {
        r.y = top - REACH;
        this.to('ledge');
      }
      this.events.push('ledge');
      return true;
    }
    return false;
  }
  private over(top: number): void {
    const r = this.me;
    r.tx = r.x - r.nx * 0.85;
    r.ty = top;
    r.tz = r.z - r.nz * 0.85;
    this.to('pull');
  }

  private ledge(o: Orders): void {
    const r = this.me,
      p = this.piece(r.on),
      into = -(o.x * r.nx + o.z * r.nz);
    if (!p || !this.solid(r.on) || o.letGo) {
      r.busy = 0.45;
      return this.to('free');
    }
    r.face = angleOf(-r.nx, -r.nz);
    if (r.buffer && into < -0.4) {
      r.last = r.on;
      r.busy = 0.25;
      return this.leap(r.nx * 6, r.nz * 6, LEAP, 'kick');
    }
    if ((r.buffer || (into > 0.5 && r.t > 0.18)) && r.t > 0.08) return this.over(p.y + p.b);
  }
  private pull(h: number): void {
    const r = this.me,
      k = Math.min(1, r.t / 0.34);
    // Up first, then over the lip.
    r.y += (r.ty + 0.01 - r.y) * (1 - Math.exp(-38 * k * h));
    if (k > 0.45) {
      r.x += (r.tx - r.x) * (1 - Math.exp(-14 * h));
      r.z += (r.tz - r.z) * (1 - Math.exp(-14 * h));
    }
    if (k < 1) return;
    if (this.inside(r.tx, r.ty + 0.01, r.tz) < 0) {
      r.x = r.tx;
      r.y = r.ty + 0.01;
      r.z = r.tz;
    }
    r.last = -1;
    r.coyote = 0.1;
    this.to('free');
  }

  private catchVine(): boolean {
    const r = this.me;
    if (r.busy) return false;
    for (const v of this.course.vines) {
      const hands = r.y + REACH - v.y;
      // Anywhere on the root will do: caught high, you slide to its end.
      if (Math.hypot(v.x - r.x, v.z - r.z) > 1.05 || hands < -1.1 || hands > 3.4) continue;
      const [fx, fz] = AHEAD[v.dir],
        way = r.vx * fx + r.vz * fz < -0.5 ? -1 : 1;
      r.nx = fx * way;
      r.nz = fz * way;
      r.tx = v.x;
      r.ty = v.y;
      r.tz = v.z;
      // The root takes you as you come: where you are along its arc, and every bit of your speed.
      const along = (r.x - v.x) * r.nx + (r.z - v.z) * r.nz;
      r.swing = Math.asin(along / SWING_R);
      r.spin = Math.max(0.55, (r.vx * r.nx + r.vz * r.nz) / SWING_R);
      r.slip = r.y - (v.y + ROOT - Math.cos(r.swing) * SWING_R);
      r.vx = r.vy = r.vz = 0;
      r.last = -1;
      r.buffer = 0;
      this.to('vine');
      this.events.push('vine');
      return true;
    }
    return false;
  }
  /** On the way up, far enough out: letting go now flies furthest. */
  get ripe(): boolean {
    const r = this.me;
    return r.mode === 'vine' && r.swing > RIPE && r.spin > 0.12;
  }
  /** A true pendulum. Holding the way you swing builds it; you leave with the speed you really have. */
  private vine(h: number, o: Orders): void {
    const r = this.me;
    let push = o.x * r.nx + o.z * r.nz;
    if (push < -0.6) {
      r.nx *= -1;
      r.nz *= -1;
      r.swing *= -1;
      r.spin *= -1;
      push *= -1;
    }
    const was = r.swing,
      wide = Math.hypot(r.swing, r.spin / SWING_W);
    r.spin -= SWING_W * SWING_W * Math.sin(r.swing) * h;
    if (push > 0.3 && r.spin >= 0 && wide < SWING_MAX) r.spin += 1.5 * h;
    else if (push <= 0.3) r.spin *= 1 - 0.35 * h;
    r.swing += r.spin * h;
    if (was * r.swing < 0 && Math.abs(r.spin) > 0.5) this.events.push('swish');
    r.slip *= Math.max(0, 1 - 7 * h);
    const out = Math.sin(r.swing) * SWING_R,
      x = r.tx + r.nx * out,
      y = r.ty + ROOT - Math.cos(r.swing) * SWING_R + r.slip,
      z = r.tz + r.nz * out;
    // Against stone the swing turns back.
    if (this.inside(x, y, z) >= 0) {
      r.swing = was;
      r.spin *= -0.5;
    } else (r.x = x), (r.y = y), (r.z = z);
    r.face = angleOf(r.nx, r.nz);
    // Asked for too soon, or on the way back, the leap waits until you are rising the way you want to go.
    if (r.buffer) r.wish = true;
    if (r.wish && r.spin > 0 && (r.swing > 0.14 || (r.swing > 0 && r.spin < 0.2))) {
      const speed = r.spin * SWING_R,
        on = 1.6 + 0.85 * speed * Math.cos(r.swing),
        up = 5.4 + Math.max(0, speed * Math.sin(r.swing)),
        sail = this.ripe;
      r.busy = 0.3;
      r.wish = false;
      this.leap(r.nx * on, r.nz * on, up + (sail ? 1.3 : 0), sail ? 'sail' : 'jump');
    } else if (o.letGo) {
      r.busy = 0.5;
      r.wish = false;
      this.to('free');
    }
  }
  private silk(h: number): void {
    const r = this.me,
      dx = r.tx - r.x,
      dy = r.ty - r.y,
      dz = r.tz - r.z,
      far = Math.hypot(dx, dy, dz),
      go = 17 * h;
    if (far > go && r.t < 1.6) {
      r.x += (dx / far) * go;
      r.y += (dy / far) * go;
      r.z += (dz / far) * go;
      r.face = angleOf(dx, dz);
      return;
    }
    r.last = -1;
    this.leap(r.nx * 6.6, r.nz * 6.6, 6.4, 'jump');
  }

  // ── the twelve powers ──────────────────────────────────────────────────
  mirrored(m: Mirror | undefined = this.mirror()): { x: number; z: number } | null {
    if (!m) return null;
    const r = this.me;
    return m.axis === 'x' ? { x: 2 * m.at - r.x, z: r.z } : { x: r.x, z: 2 * m.at - r.z };
  }
  private mirror(): Mirror | undefined {
    const r = this.me;
    return this.course.mirrors.find((m) => r.x > m.x0 && r.x < m.x1 && r.z > m.z0 && r.z < m.z1);
  }
  /** The knot the thread would reach from here. */
  knot(): number {
    const r = this.me,
      fx = Math.sin(r.face),
      fz = Math.cos(r.face);
    let best = -1,
      near = 13;
    this.course.knots.forEach((k, i) => {
      const dx = k.x - r.x,
        dz = k.z - r.z,
        d = Math.hypot(dx, dz);
      if (d > 2 && d < near && (dx * fx + dz * fz) / d > 0.6 && Math.abs(k.y - r.y) < 7) {
        near = d;
        best = i;
      }
    });
    return best;
  }
  private power(o: Orders): void {
    const r = this.me;
    const done = (ok: boolean): void => void this.events.push(ok ? 'power' : 'deny');
    if (this.dim === 0) {
      if (r.cool) return done(false);
      r.ring = RING;
      r.cool = RING + 1;
    } else if (this.dim === 1) {
      const i = this.knot();
      if (i < 0) return done(false);
      const k = this.course.knots[i],
        [fx, fz] = AHEAD[k.dir];
      Object.assign(r, { tx: k.x, ty: k.y - 1.2, tz: k.z, nx: fx, nz: fz, grounded: false });
      this.to('silk');
    } else if (this.dim === 2) {
      if (r.grounded || !r.wing || r.mode !== 'free') return done(false);
      r.wing = false;
      const w = Math.hypot(o.x, o.z) || 1;
      this.leap(o.x || o.z ? (o.x / w) * SPEED : r.vx, o.x || o.z ? (o.z / w) * SPEED : r.vz, LEAP, 'power');
      return;
    } else if (this.dim === 3) this.shadow = { x: r.x, y: r.y, z: r.z };
    else if (this.dim === 4 || this.dim === 11) {
      const was = r.layer;
      r.layer = (r.layer + 1) % (this.dim === 4 ? 3 : 2);
      if (this.inside(r.x, r.y + 0.02, r.z) >= 0) {
        r.layer = was;
        return done(false);
      }
    } else if (this.dim === 5) {
      if (r.cool) return done(false);
      r.still = STILL;
      r.cool = STILL + 1.5;
    } else if (this.dim === 6) {
      const to = this.mirrored();
      if (!to || this.inside(to.x, r.y + 0.02, to.z) >= 0) return done(false);
      Object.assign(r, to);
      r.last = -1;
      if (r.mode !== 'free') this.to('free');
    } else if (this.dim === 7) {
      const near = (s: { x: number; y: number; z: number }) => Math.hypot(s.x - r.x, s.z - r.z) < 1.7 && Math.abs(s.y - r.y) < 2.5;
      for (const [a, b] of this.course.folds) {
        const from = near(a) ? a : near(b) ? b : null;
        if (!from) continue;
        const to = from === a ? b : a;
        Object.assign(r, { x: to.x, y: to.y + 0.02, z: to.z, last: -1 });
        return done(true);
      }
      return done(false);
    } else if (this.dim === 8) {
      if (!r.stones) return done(false);
      r.stones--;
      r.y += 0.02;
      this.stones.push({ piece: { x: r.x, y: r.y - 0.21, z: r.z, a: 1.05, b: 0.2, c: 1.05, look: 'tile' }, left: STONE_LIFE });
    } else if (this.dim === 9) r.light = !r.light;
    else if (this.dim === 10) {
      r.small = !r.small;
      if (!r.small && this.inside(r.x, r.y + 0.02, r.z) >= 0) {
        r.small = true;
        return done(false);
      }
    }
    done(true);
  }

  // ── the world answers ──────────────────────────────────────────────────
  /** How far an axe has swung (−1…1), or how far thorns are out (0…1). */
  hazard(i: number, clock = this.clock): number {
    const h = this.course.hazards[i],
      turn = h.period ? clock / h.period + h.phase : 0.75;
    if (h.kind === 'axe') return Math.sin(turn * Math.PI * 2);
    // Up for a third of the turn, with a warning shiver just before.
    const u = ((turn % 1) + 1) % 1;
    return u < 0.6 ? 0 : u < 0.68 ? 0.16 : u < 0.72 ? (u - 0.68) / 0.04 : u < 0.95 ? 1 : (1 - u) / 0.05;
  }
  private dangers(): void {
    const r = this.me;
    if (r.y < this.floorBelow()) return this.fall('fall');
    for (let i = 0; i < this.course.hazards.length; i++) {
      const h = this.course.hazards[i];
      if (Math.abs(h.x - r.x) > 4 || Math.abs(h.z - r.z) > 4 || Math.abs(h.y - r.y) > 4) continue;
      const s = this.hazard(i);
      if (h.kind === 'axe') {
        // A blade that time holds cannot cut: there is no way round it on a line.
        if (r.still || this.held) continue;
        const x = h.x + Math.sign(h.a) * h.a * s,
          z = h.z + Math.sign(h.c) * h.c * s;
        if (Math.hypot(x - r.x, z - r.z) < 0.62 + this.half * 0.5 && r.y < h.y + 0.6 && r.y + this.height > h.y - 0.7) return this.fall('axe');
      } else if (s > 0.5 && Math.abs(h.x - r.x) < h.a + 0.1 && Math.abs(h.z - r.z) < h.c + 0.1 && r.y < h.y + 0.75 && r.y > h.y - 0.3) return this.fall('thorns');
    }
  }
  private floorBelow(): number {
    const route = this.course.route;
    let low = Infinity;
    for (let i = Math.max(0, this.step - 4); i <= Math.min(route.length - 1, this.step + 4); i++) low = Math.min(low, route[i].y);
    return low - DROP;
  }
  private fall(how: Happening): void {
    if (this.me.mode === 'fallen') return;
    this.falls++;
    this.to('fallen');
    this.events.push(how);
  }

  private world(dt: number): void {
    const { course: c, me: r } = this;
    // Old tiles give way under you, and mend out of sight.
    for (let i = 0; i < this.crumble.length; i++) {
      if (c.pieces[i].look !== 'crumble') continue;
      const on = r.grounded && r.on === i;
      if (on && !this.crumble[i]) this.events.push('crumble');
      if (on || this.crumble[i]) this.crumble[i] += dt;
      if (this.crumble[i] > MEND) this.crumble[i] = 0;
    }
    for (const s of this.stones) s.left -= dt;
    if (this.stones.length && this.stones[0].left <= 0) {
      this.stones.shift();
      if (r.on >= c.pieces.length) r.on = -1;
      if (r.mode === 'ledge') this.to('free');
    }
    c.drops.forEach((d, i) => {
      if (this.taken & (1 << i) || Math.hypot(d.x - r.x, d.z - r.z) > 1 || Math.abs(d.y - r.y - 0.8) > 1.6) return;
      this.taken |= 1 << i;
      this.amrta = Math.min(this.amrtaMax, this.amrta + 1);
      this.events.push('drop');
    });
    c.sparks.forEach((s, i) => {
      if (this.got[i] || Math.abs(s.x - r.x) > 1.1 || Math.abs(s.z - r.z) > 1.1 || Math.abs(s.y - r.y - 0.9) > 1.4) return;
      this.got[i] = 1;
      this.events.push('spark');
      if (++this.sparks % SPARKS_A_DROP || this.amrta >= this.amrtaMax) return;
      this.amrta++;
      this.events.push('full');
    });
    this.shared();
    // Follow the way.
    for (let i = Math.min(c.route.length - 1, this.step + 5); i > this.step; i--) {
      const n = c.route[i];
      if (Math.hypot(n.x - r.x, n.z - r.z) < 1.7 && Math.abs(n.y - r.y) < 2.6) {
        this.step = i;
        break;
      }
    }
  }

  /** What the whole team does together. Everyone works it out from where everyone stands. */
  shared(): void {
    const c = this.course,
      r = this.me;
    const near = (s: { x: number; y: number; z: number }, x: number, y: number, z: number, wide: number) =>
      Math.hypot(s.x - x, s.z - z) < wide && Math.abs(s.y - y) < 1.4;
    const anyone = (s: { x: number; y: number; z: number }, wide: number) =>
      (r.mode !== 'fallen' && near(s, r.x, r.y, r.z, wide)) || this.others.some((o) => near(s, o.x, o.y, o.z, wide));
    for (let i = c.tirthas.length - 1; i > this.tirtha; i--)
      if (anyone(c.tirthas[i], 2)) {
        this.reach(i);
        break;
      }
    let k = 0;
    c.gates.forEach((g, gi) => {
      let burning = 0;
      g.plates.forEach((p, pi) => {
        const held = anyone(p, 1.05) || (!!this.shadow && near(p, this.shadow.x, this.shadow.y, this.shadow.z, 1.05));
        const j = k + pi;
        if (held) {
          if (!this.lit[j] && !(this.open & (1 << gi))) this.events.push('plate');
          this.lit[j] = this.time + (this.team > 1 || this.dim === 3 ? HOLD_TEAM : HOLD_ALONE);
        } else if (this.lit[j] < this.time) this.lit[j] = 0;
        if (this.lit[j]) burning++;
      });
      k += g.plates.length;
      if (burning >= this.needed && !(this.open & (1 << gi))) this.unlock(1 << gi);
    });
  }
  reach(i: number): void {
    this.tirtha = i;
    this.amrta = Math.max(this.amrta, AMRTA);
    this.events.push('tirtha');
  }
  unlock(bits: number): void {
    if ((this.open | bits) === this.open) return;
    this.open |= bits;
    this.events.push('gate');
  }
  /** Everyone still walking stands at the end. */
  get home(): boolean {
    const e = this.course.exit,
      at = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - e.x, p.z - e.z) < 3.2 && Math.abs(p.y - e.y) < 2;
    return at(this.me) && this.others.every(at);
  }
}

/** 1–7, one of the seven upper worlds: a clean, quick climb reaches the highest. */
export function climbRank(seconds: number, par: number, falls: number): number {
  const over = seconds / par;
  const base = over < 1.6 ? 7 : over < 2.1 ? 6 : over < 2.8 ? 5 : over < 4 ? 4 : over < 6 ? 3 : 2;
  return Math.max(1, base - Math.min(4, Math.floor((falls + 1) / 2)));
}

/** Seconds a perfect traveller takes for each climb (kept true by the tests). */
export const PARS = [74, 81, 98, 117, 89, 95, 106, 85, 89, 97, 100, 133];
