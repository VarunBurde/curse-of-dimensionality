import { BEATS, MIST, countryOf } from './Journey';
import { HALF, SPAN, beside, gap, wrap } from './Globe';
import { ASCENT_SITES, SEA, TOWNS, WORLD_R, ground, steep, terrainAt } from './Land';
import { budOver, BREATHER, PILLARS, SHIVER_EVERY, CREASES, FALLS, FOLD_REACH, MURAL, STONE, STONE_H, STONES, STONES_WITH, LINGER, COILS, plates, shivers, serpentAt } from './Ascents';
import { CAMPS, CAMP_R } from './Sites';
import { ALLY, BIKE, FOLK, GIANT, RIDES, giantRidden, wyrmRidden } from './Towns';
import { GIANTS, type Giant } from './Giants';
import { WYRMS, type Wyrm } from './Wyrms';
import { outside, type Solid } from './Solid';
import { Rally } from './Rally';
import { Weather } from './Weather';
import type { Realm } from './Realm';
import { laneAhead, laneBack, openLane } from './Lane';
import { kick } from './Waymarks';
import { MOST, RAMP, THROW, TOSS, rampAt, type Ramp } from './Ramps';

/** What the player asks for this frame. x/z are a direction in the world; aim is where the camera looks. */
export interface Wish {
  x: number;
  z: number;
  sprint: boolean;
  jump: boolean;
  /** E, once. */
  power: boolean;
  /** F, once. */
  ride: boolean;
  letGo: boolean;
  /** Q, once: back to the last resting place. */
  back: boolean;
  aim: { x: number; y: number; z: number };
  /** The jump button was let go: a short jump. */
  cut?: boolean;
  /** Held: up and down, for whoever is flying. */
  lift?: boolean;
  sink?: boolean;
  /** Vehicle-local controls, independent of free look. Positive steer turns left. */
  throttle?: number;
  steer?: number;
}
export const still = (): Wish => ({ x: 0, z: 0, sprint: false, jump: false, power: false, ride: false, letGo: false, back: false, aim: { x: 0, y: 0, z: -1 } });

export const MODES = ['walk', 'air', 'climb', 'glide', 'swim', 'ride', 'flat', 'carpet'] as const;
export type Mode = (typeof MODES)[number];
/** Carried by something, not on their own feet. */
export const borne = (m: Mode): boolean => m === 'ride' || m === 'carpet';
export type Did = 'soar' | 'there' | 'stuck' | 'jump' | 'land' | 'thud' | 'grab' | 'top' | 'glide' | 'splash' | 'tired' | 'thrown' | 'sheet' | 'paint' | 'flip' | 'small' | 'grown' | 'fold' | 'stone' | 'no' | 'mount' | 'bike' | 'car' | 'noCar' | 'crash' | 'fly' | 'wheel' | 'barred' | 'mist' | 'rest' | 'back' | 'leap' | 'rush' | 'behind' | 'crest' | 'ally' | 'carpet' | 'furl' | 'ramp' | 'thrownOff';

export const RUN = 7.2;
const SPRINT = 9.6;
const BOUND = 1.15;
const SPRING_FOR = 0.18;
const GRAVITY = 22;
const JUMP = 8.7;
/** A hop on the motorbike is 0.85 s on the flat; this much needs a hillside or a roof. */
const LONG = 1.1;
/** The motorbike with Shift held goes on gaining at least this much each second, up to its `fleet`. */
const SURGE = 8;
/** Faster than it may be, it loses this much each second until it is not. */
const EASE = 25;
const ACT_FOR = 0.75;
/** The scarf as a carpet: how high it floats over whatever is below, and how fast it goes, hurried or not. Faster than feet,
 * slower than the motorbike; but it stays up by itself, and hangs still in the air. */
export const HOVER = 0.5;
const CARPET = [13, 19];
/** As the sun: on foot and flying, hurried or not, and how high a jump begins. */
const BLAZE = { feet: [11, 19], air: [20, 34], jump: 13.6 };
/** How far below level the view looks when it is left alone (`WorldView.pitch`). */
const REST = 0.25;
const STEP = 0.55;
/** What a fast motorbike still gets on top of: a kerb it meets, or an edge it comes down a little too low for. */
const CLIP = 0.8;
/** Where a beast stands that is nowhere until it is called. */
const AWAY = 9999;
export const TALL = 1.7;
/** Sheer enough that feet alone will not hold: about 50°. */
const SHEER = 0.64;

/** What the ascents need to know of someone else in this world. */
export interface Friend {
  x: number;
  y: number;
  z: number;
  mode: Mode;
  layer: number;
  small: boolean;
  flip: boolean;
  down?: boolean;
  /** In a menu, or gone from the screen: nothing may wait for them. */
  away?: boolean;
  slot?: number;
  /** The machine or wyrm whose passenger seat is occupied, if any. */
  seat?: number;
  /** Burning as the sun (see Surya). */
  blaze?: boolean;
  /** What they are playing, or −1. */
  tune?: number;
  /** Standing where they are, on their own feet: whoever climbs just below can take their hand. */
  still?: boolean;
}
/** How far below, and to the side of, whoever stands still a hand can be taken. */
export const HAND = { down: 4, side: 2.4 };
/** Whether `up`, who stands, can reach `low`, who climbs. */
export const reaches = (up: { x: number; y: number; z: number }, low: { x: number; y: number; z: number }): boolean =>
  up.y - low.y > 0.4 && up.y - low.y < HAND.down && Math.hypot(up.x - low.x, up.z - low.z) < HAND.side;

/** One traveller's body in the open world. */
export class Explorer {
  x = 3;
  y = 0;
  z = 12;
  vx = 0;
  vy = 0;
  vz = 0;
  face = Math.PI;
  mode: Mode = 'walk';
  grounded = true;
  /** What is underfoot (null: the earth), or in hand while climbing. */
  on: Solid | null = null;
  hold: Solid | null = null;
  stamina = 8;
  tired = false;
  small = false;
  /** Falling upward (9D). */
  flip = false;
  /** Which of the three sheets you stand on (4D). */
  layer = 0;
  steed = -1;
  readonly weather = new Weather();
  readonly rally = new Rally();
  private car = false;
  get driving(): boolean {
    return this.car && this.mode === 'ride' && !this.pillion;
  }
  /** Where each beast stands. */
  readonly steeds = RIDES.map((s) => ({ x: s.x, z: s.z, face: 0.6 }));
  /** Last resting place: dimension and number, or null. */
  rest: [number, number] | null = null;
  did: Did[] = [];
  /** The hill's power last used (its dimension; 11 for growing again), and seconds left of using it: for the picture. */
  act = -1;
  acting = 0;
  /** Everyone else in this world, and those of them on the same ascent as you. */
  friends: Friend[] = [];
  readonly mates: Friend[] = [];
  /** Set by a fight: a top speed, and a burst that overrides the feet. */
  pace = Infinity;
  /** Aiming: the way to keep facing, whichever way the feet go. */
  gaze: number | null = null;
  dash: { x: number; z: number; t: number; stop?: boolean } = { x: 0, z: 0, t: 0 };
  /** Seconds left of lasting gifts: on another sheet, great, falling upward; and of a drum's rhythm in the legs. */
  ghost = 0;
  /** Someone is after me: only then, and on an ascent, does running cost breath. */
  chased = false;
  great = 0;
  /** The sun is in me (see Surya). */
  blaze = false;
  turned = 0;
  brisk = 0;
  /** How much faster my own feet are, for whoever is it in a game of tag. */
  zeal = 1;
  /** The most my own motorbike does by its engine, in metres a second (a game of tag may hold it lower). */
  fleet = MOST;
  /** How far my own numbers jumped this frame, going over the world's seam: 0, or ±SPAN each way. Whatever else is remembered
   * by its place near me must move by as much. */
  readonly shifted = { x: 0, z: 0 };
  /** Going up a ramp by motorbike: which, how far along it, and how fast it was at the foot. */
  private ramp: { on: Ramp; s: number; v0: number; side: number } | null = null;
  get ramping(): boolean {
    return !!this.ramp;
  }
  veil = 0;
  feather = 0;
  /** The motorbike: off its wheels, its nose above level, and which way it points on a wall. */
  fly = false;
  pitch = 0;
  spin = 0;
  /** How far the machine leans into its bend, how far its springs are pressed down, and how hard it pulls or brakes (all of
   * it felt by the steering, and seen in the picture). */
  lean = 0;
  squat = 0;
  pull = 0;
  private springs = 0;
  /** How far above where it stands it is still seen, coming up or down a step (less than nothing: below). */
  hang = 0;
  /** How fast it is coming round, and how fast the ground under it is rising. */
  private swerve = 0;
  private climb = 0;
  /** Seconds it will still stand, having braked, before it turns about. */
  private halt = 0;
  /** The wall it last brushed: for a moment, it is steered along it. */
  private brush = { nx: 0, nz: 0, t: 0 };
  /** Seconds this slide has lasted, and seconds left of the rush it earned. */
  skid = 0;
  rush = 0;
  /** Seconds off the ground without flying: a long jump lands in a rush. */
  private aloft = 0;
  /** Where the motorbike is taking you by itself, until you steer. */
  auto: { x: number; z: number } | null = null;
  private way = 0;
  private nearest = Infinity;
  private lost = 0;
  /** Sitting behind a friend on their motorbike. It moves by itself: this is read every frame. */
  pillion: { x: number; y: number; z: number; face: number; steed: number; car?: boolean } | null = null;
  /** Rising up a row of boards faster than its own jump: the board it is on. And just down, and still drifting: it is caught. */
  private lifted: Solid | null = null;
  private caught = false;
  /** The way it was last steered by a key, and seconds left of keeping to it. */
  private given = 0;
  private keeps = 0;
  private seatedOn = -1;
  private inCar = false;
  /** Up here by motorbike: an unlit ascent will not be entered this way. */
  private sky = false;
  private coyote = 0;
  /** A jump pressed a moment too soon, kept until the feet land. */
  private early = 0;
  private gap = 0;
  /** Distance to the floor found by the collision pass, including platforms. */
  get clearance(): number {
    return this.grounded ? 0 : Math.max(0, this.gap);
  }
  landingSpeed = 0;
  /** Sprint off a vault, or jump on landing, to carry more speed into the next jump. */
  bounds = 0;
  private spring = 0;
  private rising = false;
  private press = 0;
  private leapT = 0;
  /** Pulling over an edge. The start is relative to the moving handhold. */
  private mantling: { wall: Solid; x: number; z: number; rise: number; nx: number; nz: number; run: number; u: number } | null = null;
  get mantle(): number {
    return this.mantling?.u ?? 0;
  }
  private wall = { s: null as Solid | null, nx: 0, nz: 0, into: 0 };
  private n = { nx: 0, nz: 0 };
  /** The slope underfoot, as last asked for. */
  private slope = { nx: 0, ny: 1, nz: 0 };
  /** Height of the surface last stood on, for how far one can fall upward. */
  private from = 0;
  private throwT = 0;
  private hum: number[] = [];

  constructor(
    readonly realm: Realm,
    /** 0–2: whose stones are whose. */
    public slot = 0
  ) {
    this.y = ground(this.x, this.z);
  }

  get most(): number {
    return 8 + Math.floor(this.realm.seeds / 3) + this.realm.lights * 0.25 + (this.realm.lit(3) ? 4 : 0);
  }
  get tall(): number {
    return this.small ? 0.75 : TALL;
  }
  private get girth(): number {
    return this.driving ? .97 : this.small ? 0.16 : 0.34;
  }
  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  put(x: number, y: number, z: number): void {
    if (this.car) this.dismount();
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = this.vy = this.vz = 0;
    this.dash.t = 0;
    this.mode = 'walk';
    this.grounded = true;
    this.on = this.hold = null;
    this.mantling = null;
    this.gap = this.landingSpeed = 0;
    this.bounds = this.spring = 0;
    this.early = this.press = this.leapT = this.coyote = 0;
    this.flip = false;
    this.from = y;
  }

  update(dt: number, w: Wish): void {
    this.shifted.x = this.shifted.z = 0;
    this.move(dt, w);
    this.goRound();
  }
  /** Past the last metre of the world is its first: my own place is always told by the same numbers, and all I remember goes along. */
  private goRound(): void {
    const { x, z } = this,
      dx = x >= -HALF && x < HALF ? 0 : -SPAN * Math.floor((x + HALF) / SPAN),
      dz = z >= -HALF && z < HALF ? 0 : -SPAN * Math.floor((z + HALF) / SPAN);
    if (dx || dz) {
      this.shifted.x = dx;
      this.shifted.z = dz;
      this.x += dx;
      this.z += dz;
      this.clearX += dx;
      this.clearZ += dz;
      // what I stand on, hold or climb is the same thing, numbered from this side
      const near = this.realm.near(this.x, this.z),
        twin = (s: Solid | null): Solid | null => (s && near.find((o) => o === s || (Math.abs(o.x - s.x - dx) < 1e-6 && Math.abs(o.z - s.z - dz) < 1e-6 && o.y1 === s.y1 && o.hx === s.hx && o.hz === s.hz))) ?? null;
      this.on = twin(this.on);
      this.hold = twin(this.hold);
      if (this.mantling) {
        const wall = twin(this.mantling.wall);
        if (wall) this.mantling.wall = wall;
        else this.mantling = null;
      }
      this.wall.s = twin(this.wall.s);
    }
    // (a beast that waits somewhere waits at the place of that number nearest to me)
    for (const s of this.steeds) {
      if (s.x === AWAY) continue;
      if (Math.abs(s.x - this.x) > HALF) s.x = beside(s.x, this.x);
      if (Math.abs(s.z - this.z) > HALF) s.z = beside(s.z, this.z);
    }
  }
  private move(dt: number, w: Wish): void {
    this.weather.sample(this.realm.clock, this.x, this.y, this.z);
    this.ghost = Math.max(0, this.ghost - dt);
    this.great = Math.max(0, this.great - dt);
    this.turned = Math.max(0, this.turned - dt);
    this.brisk = Math.max(0, this.brisk - dt);
    this.veil = Math.max(0, this.veil - dt);
    this.feather = Math.max(0, this.feather - dt);
    // The world has moved already this frame: go with what is underfoot.
    this.gather();
    if (this.on && !this.solid(this.on)) this.on = null;
    const support = this.grounded ? this.on : this.mode === 'climb' ? this.hold : null;
    if (support && this.solid(support)) {
      this.x += support.dx ?? 0;
      this.y += support.dy ?? 0;
      this.z += support.dz ?? 0;
    }
    if (this.pillion) return this.carriedBehind(dt, w);
    if (this.auto) this.pilot(dt, w);
    if (w.back) this.goBack();
    if (w.ride) this.mountUp();
    this.acting = Math.max(0, this.acting - dt);
    if (w.power) {
      const n = this.did.length,
        a = this.realm.ascentAt(this.x, this.z);
      this.power(w);
      if (a && !this.did.includes('no', n)) (this.act = a.dim === 10 && !this.small ? 11 : a.dim), (this.acting = ACT_FOR);
    }
    this.leave();
    if (this.upRamp(dt)) return;
    if (this.blaze || !w.sprint || this.tired || this.pace < SPRINT || this.dash.t > 0 || this.small || this.flip ||
        this.feather || (this.mode !== 'walk' && this.mode !== 'air' && !this.mantling)) this.bounds = this.spring = 0;
    if (this.mode !== 'climb' || this.hold !== this.mantling?.wall) this.mantling = null;
    // (the motorbike goes very fast: the faster it goes the shorter its steps, so that it still meets the walls)
    const far = this.boundless ? Math.min(64, Math.ceil((Math.hypot(this.speed, this.vy) * dt) / 0.55)) : 1,
      n = Math.max(1, Math.ceil(dt / 0.017), far);
    for (let i = 0; i < n; i++) this.step(dt / n, w, i === 0 && w.jump);
    // (its engine never quite catches light)
    // (a fall is not the engine's: it costs nothing of the way ahead)
    const pace = this.boundless ? Math.hypot(this.speed, this.fly || this.hold ? this.vy : 0) : 0;
    if (pace > Math.min(MOST, this.fleet)) {
      const k = Math.min(MOST, Math.max(this.fleet, pace - EASE * dt)) / pace;
      this.vx *= k;
      this.vz *= k;
      if (this.fly || this.hold) this.vy *= k;
    }
    this.shiver();
    this.bar();
    this.restHere();
    if (!borne(this.mode)) this.pitch = this.spin = 0;
    if (this.mode !== 'ride' || !this.grounded) this.skid = 0;
    if (this.mode !== 'ride') this.rush = this.lean = this.squat = this.springs = this.pull = this.swerve = this.hang = this.halt = this.brush.t = 0;
    const breathing = this.grounded || this.mode === 'swim' || borne(this.mode);
    if (breathing && !(w.sprint && this.speed > RUN)) this.stamina = Math.min(this.most, this.stamina + dt * (this.mode === 'swim' ? 0.8 : 3.6));
    if (this.tired && this.stamina > this.most * 0.35) this.tired = false;
  }

  spend(v: number): void {
    if (this.blaze) return;
    this.stamina -= v;
    if (this.stamina > 0) return;
    this.stamina = 0;
    if (!this.tired) this.did.push('tired');
    this.tired = true;
  }

  /** Whether this is there for me: on my sheet, and as flat or as round as I am. */
  solid(s: Solid): boolean {
    return !s.off && (s.layer === undefined || s.layer === this.layer) && !!s.paint === (this.mode === 'flat') && !(this.ghost > 0 && s.a === -1) && this.held(s);
  }

  // ── friends on the same ascent ─────────────────────────────────────────
  private gather(): void {
    const m = this.mates;
    m.length = 0;
    const a = this.friends.length ? this.realm.ascentAt(this.x, this.z) : null;
    this.realm.linger = 0;
    if (!a) return;
    for (const f of this.friends) if (!borne(f.mode) && f.mode !== 'glide' && this.realm.ascentAt(f.x, f.z) === a) m.push(f);
    if (a.dim === 6 && m.length) this.realm.linger = LINGER;
    if (a.dim !== 11 || !m.length || !this.grounded) return;
    const n = this.realm.breaths + 1,
      p = a.solids[n * BREATHER];
    const on = (f: { x: number; y: number; z: number }) => Math.hypot(f.x - p.x, f.z - p.z) < 2.6 && Math.abs(f.y - p.y1) < 1.5;
    if (n * BREATHER < PILLARS && on(this) && m.every(on)) this.realm.breathe(n);
  }
  /** Whether friends let this part of the ascent hold you. Alone, it always does. */
  held(s: Solid): boolean {
    if (!s.shared || !this.mates.length) return true;
    if (s.a === 2) return this.mates.some((f) => f.mode === 'flat' || f.y > MURAL.h - 1);
    if (s.a === 4) return !this.mates.some((f) => f.layer === s.layer && f.y > 2 && Math.abs(f.y - s.y1) < 3 && f.y < 30);
    if (s.a === 5) return !this.realm.heldBy(this.slot);
    return this.realm.ascents[11].solids.indexOf(s) <= (this.realm.breaths + 1) * BREATHER;
  }
  /** 3D: the friend who stands above and holds your rope. */
  get rope(): Friend | undefined {
    return this.mode === 'climb' && !this.hold ? this.mates.find((f) => f.mode === 'walk' && f.y > this.y + 1 && Math.hypot(f.x - this.x, f.y - this.y, f.z - this.z) < 22) : undefined;
  }
  /** Anywhere: the friend who stands still just above and can take your hand. (One who has waited long is still there.) */
  get helper(): Friend | undefined {
    if (this.small || this.flip) return undefined;
    return this.friends.find((f) => f.still && !f.down && !f.small && !f.flip && f.layer === this.layer && reaches(f, this));
  }
  /** Whose hand has you now. */
  hand: Friend | null = null;
  /** 10D: whether this breath is rising for you. */
  carried(u: { x: number; z: number; small?: boolean }): boolean {
    return !u.small || !this.mates.length || this.mates.some((f) => !f.small && Math.hypot(f.x - u.x, f.z - u.z) < 7);
  }
  get shiverEvery(): number {
    return this.mates.length && this.realm.ascentAt(this.x, this.z)?.dim === 1 ? SHIVER_EVERY / 2 : SHIVER_EVERY;
  }

  // ── a step ─────────────────────────────────────────────────────────────
  private step(dt: number, w: Wish, jump: boolean): void {
    if (this.mode === 'flat') return this.hold ? this.wallStep(dt, w) : this.flatStep(dt, w, jump);
    if (this.mode === 'climb') return this.climbStep(dt, w, jump);
    this.hand = null;
    const near = this.realm.near(this.x, this.z),
      dir = this.flip ? -1 : 1,
      wish = Math.hypot(w.x, w.z),
      riding = this.mode === 'ride',
      bike = riding && this.steed >= BIKE,
      swimming = this.mode === 'swim';
    if (this.mode === 'carpet') return this.carpetStep(dt, w, near);
    if (bike && this.hold) return this.wallRide(dt, w, jump);
    if (bike && this.fly) return this.flyStep(dt, w, near);
    const sprint = w.sprint && !this.tired && wish > 0.1 && !this.small && !swimming;
    this.spring = Math.max(0, this.spring - dt);
    if (this.bounds && (!sprint || (this.grounded && !this.spring) || w.x * this.vx + w.z * this.vz < 3)) this.bounds = 0;
    let top = this.small ? 3.4 : swimming ? 3.8 : sprint ? SPRINT : RUN;
    if (this.blaze && !this.small) top = swimming ? 8 : BLAZE.feet[+sprint];
    if (this.bounds) top += this.bounds * BOUND;
    top *= this.zeal;
    if (riding) {
      const s = RIDES[this.steed];
      top = s.speed * (this.steed >= BIKE || terrainAt(this.x, this.z) === s.home ? 1 : 0.85) * (w.sprint ? 1.12 : 1);
    } else if (this.mode === 'glide') top = 9.5;
    else if (this.grounded && !this.on && terrainAt(this.x, this.z) !== 'village') top *= 0.92;
    if (sprint && this.grounded && !riding && !this.brisk && (this.chased || this.realm.ascentAt(this.x, this.z))) this.spend(dt * 1.1);
    top = Math.min(top, this.pace);
    // Plant the outside foot to stop or reverse. Steering in the air remains lighter.
    const brake = wish < 0.1 || w.x * this.vx + w.z * this.vz < -1;
    const k = 1 - Math.exp(-dt * (riding ? 3.2 : this.grounded ? (brake && !this.on ? 19 : 13) : this.mode === 'glide' ? 2.2 : this.throwT > 0 ? 0.6 : 5));
    if (this.driving) {
      this.rally.drive(dt, this, w, this.on ? 0 : this.grade(), !!this.on && !this.free(this.on));
      this.sprung(dt);
    } else if (bike) this.drive(dt, w, wish);
    else {
      this.vx += (w.x * top - this.vx) * k;
      this.vz += (w.z * top - this.vz) * k;
    }
    this.throwT -= dt;
    const plant = this.dash.stop && this.dash.t > 0 && this.dash.t <= dt;
    if (this.dash.t > 0) {
      // A lunge ends at sword's reach. Integrate the last fraction of a
      // step so a slow frame cannot carry us through the other player.
      const part = plant ? this.dash.t / dt : 1;
      this.dash.t = Math.max(0, this.dash.t - dt);
      this.vx = this.dash.x * part;
      this.vz = this.dash.z * part;
    } else if (this.gaze !== null && !riding) this.turn(this.gaze, dt, 18);
    else if (wish > 0.1 && this.pace > 3 && !bike) this.turn(Math.atan2(w.x, w.z), dt, riding ? 4 : 13);

    // up and down
    this.early -= dt;
    if (this.driving || this.pace < 1) jump = false;
    else if (jump && !this.grounded && !swimming && this.coyote <= 0 && this.mode === 'air' && this.vy * dir < 0 && this.gap < 1.1) {
      this.early = 0.16;
      jump = false;
    } else if (this.early > 0 && this.grounded) jump = true;
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    if (bike && jump && !this.grounded && this.coyote <= 0 && !this.barred() && this.wings) {
      this.fly = this.sky = true;
      this.vy = Math.max(this.vy, 7);
      return void this.did.push('fly');
    }
    if (jump && (this.coyote > 0 || swimming)) {
      // No extra height. Only a planted, forward step carries momentum.
      // Keep the measured jumps of the twelve ascents unchanged.
      if (this.spring && sprint && this.grounded && this.pace >= SPRINT && this.dash.t <= 0 &&
          w.x * this.vx + w.z * this.vz > 6 && !this.realm.ascentAt(this.x, this.z)) {
        this.bounds = Math.min(3, this.bounds + 1);
        const speed = (SPRINT + this.bounds * BOUND) / wish;
        this.vx = w.x * speed;
        this.vz = w.z * speed;
      } else this.bounds = 0;
      this.spring = 0;
      this.vy = dir * (this.small ? 4.2 : riding ? (this.beast ? 11 : 9.4) : this.blaze ? BLAZE.jump : JUMP);
      if (bike) this.springs += 1.6;
      if (this.on?.dy && dt) this.vy += Math.max(0, this.on.dy * 20);
      this.grounded = false;
      this.on = null;
      this.coyote = this.early = 0;
      this.rising = true;
      if (!riding) this.mode = 'air';
      this.did.push('jump');
    } else if (jump && !this.grounded && !riding && !this.flip && !this.small) {
      if (this.blaze && !this.barred()) return this.callCarpet();
      if (this.mode === 'glide') this.mode = 'air';
      else if (!this.tired) {
        this.mode = 'glide';
        this.did.push('glide');
      }
    }
    if (w.letGo && this.mode === 'glide') this.mode = 'air';
    const was = this.y;
    if (!this.grounded && !swimming) {
      if (this.vy * dir <= 0 || this.mode === 'glide') this.rising = false;
      // Let go early and the jump is a hop.
      this.vy -= dir * GRAVITY * dt * (this.rising && w.cut && this.vy * dir > 2.5 ? 2.6 : 1) * (this.feather && !this.flip && !riding ? 0.32 : 1);
      let lift = -Infinity;
      const a = this.realm.ascentAt(this.x, this.z);
      if (a && (this.mode === 'glide' || this.small)) for (const u of a.winds) if (!!u.small === this.small && this.carried(u) && Math.hypot(this.x - u.x, this.z - u.z) < u.r && this.y > u.y0 - 1 && this.y < u.y1) lift = 6.5;
      if (this.mode === 'glide') {
        this.vy = Math.max(this.vy, -1.7);
        if (lift < 0) this.spend(dt * 0.5); // (rising air does the work itself)
        if (this.tired) this.mode = 'air';
      }
      if (lift > 0) this.vy += (lift - this.vy) * (1 - Math.exp(-6 * dt));
      this.vy = Math.max(-34, Math.min(34, this.vy));
      this.y += this.vy * dt;
      if (this.flip && this.y - this.from > 13.5) {
        this.flip = false;
        this.did.push('flip');
      }
    } else if (this.small && this.grounded) {
      // The small are picked up off their feet by rising air.
      const a = this.realm.ascentAt(this.x, this.z);
      if (a?.winds.some((u) => u.small && this.carried(u) && Math.hypot(this.x - u.x, this.z - u.z) < u.r && this.y < u.y1 - 0.5 && this.y > u.y0 - 1)) {
        this.grounded = false;
        this.on = null;
        this.vy = 3;
        this.mode = 'air';
      }
    }
    // Up a slope with the feet: how sheer is it, and which way does it face?
    const s0 = this.flip ? null : steep(this.x, this.z, this.slope),
      onEarth = this.grounded && !this.on;
    if (s0 && onEarth && s0.ny < SHEER && !swimming && !(bike && !this.driving && !this.barred())) {
      if (!riding && !this.tired && !this.small) {
        this.mode = 'climb';
        this.hold = null;
        this.grounded = false;
        this.did.push('grab');
        return;
      }
      const l = Math.hypot(s0.nx, s0.nz) || 1;
      this.vx = (s0.nx / l) * 7;
      this.vz = (s0.nz / l) * 7;
    }
    // (a motorbike on a mountainside spends its speed on height)
    const along = bike && onEarth && s0 ? Math.max(0.4, s0.ny) : 1;
    this.x += this.vx * along * dt;
    this.z += this.vz * along * dt;
    this.shore();
    this.bump(near, was);
    if (plant) this.vx = this.vz = 0;
    if (this.driving) {
      if (this.wall.into > 5) {
        this.vx += this.wall.nx * this.wall.into * .27;
        this.vz += this.wall.nz * this.wall.into * .27;
        this.springs -= Math.min(3, this.wall.into * .12);
        this.pull = -32;
        if (this.wall.into > 8) {
          this.rally.crash();
          this.skid = this.rush = 0;
          this.did.push('crash');
        }
      }
    } else if (bike && !this.beast) this.knock(w, wish);
    if (bike && onEarth && this.grounded) this.crest(along, dt);
    if (!riding && this.grounded && this.dash.t <= 0) this.makeWay();

    // what holds me up
    const step = this.stride;
    // (the motorbike skims the water, so it can come for you anywhere)
    let floor = this.flip ? Infinity : bike && !this.driving ? Math.max(SEA, ground(this.x, this.z)) : ground(this.x, this.z),
      under: Solid | null = null;
    for (const s of near) {
      if (!this.solid(s) || outside(s, this.x, this.z, this.n) > this.girth * 0.6) continue;
      if (this.flip) {
        if (s.y0 >= Math.max(was, this.y - this.vy * dt) - step && s.y0 < floor) (floor = s.y0), (under = s);
      } else if (s.y1 <= Math.max(was, this.y) + step && s.y1 > floor) (floor = s.y1), (under = s);
    }
    const gap = (this.gap = (this.y - floor) * dir),
      deep = !this.flip && floor < SEA - 0.9;
    if (deep && this.y < SEA - 0.7 && this.vy <= 0.01) {
      if (this.mode === 'ride') this.dismount();
      if (this.mode !== 'swim') this.did.push('splash');
      this.mode = 'swim';
      this.grounded = false;
      this.vy = 0;
      this.y = SEA - 0.95;
      this.on = null;
      return;
    }
    if (swimming && !deep) this.mode = 'walk';
    // (down a steep hill at speed the wheels keep to it, however few steps a second it is ridden in)
    // (off a crest and still rising a little, wheels that are already in a board are on it: else the next board stops them dead)
    if (gap <= (this.grounded ? (bike && onEarth && !under ? Math.max(0.4, 0.1 + this.speed * dt * 1.3) : 0.4) : 0) && (this.vy * dir <= 0.01 || (bike && !!under && gap < -0.01 && this.vy < 4))) {
      if (!this.grounded) {
        this.landingSpeed = Math.abs(this.vy);
        if (this.mode === 'air' && sprint && this.landingSpeed >= 4 && this.landingSpeed <= 17 && this.speed > 6 &&
            !this.flip && !this.feather && this.pace >= SPRINT && this.dash.t <= 0) this.spring = SPRING_FOR;
        else this.spring = this.bounds = 0;
        this.did.push(Math.abs(this.vy) > 17 ? 'thud' : 'land');
        this.caught = this.boundless;
        if (bike) this.springs -= Math.min(20, Math.abs(this.vy)) * 0.3;
        if (Math.abs(this.vy) > 24) this.spend(3);
        if (bike && this.aloft > LONG && !this.barred() && Math.hypot(this.vx, this.vz) > 8) {
          this.rush = Math.max(this.rush, 1);
          this.did.push('rush');
        }
      }
      else if (bike && this.on !== under && Math.abs(floor - was) > 0.05) {
        // up a kerb or off one: the springs take it, and the eye sees it come up, not jump
        this.hang = Math.max(-0.5, Math.min(0.5, this.hang + was - floor));
        this.springs -= (floor - was) * 3;
      }
      this.aloft = 0;
      this.lifted = null;
      this.y = floor;
      this.vy = 0;
      this.grounded = true;
      this.on = under;
      this.from = floor;
      this.sky = false;
      if (this.mode !== 'ride') this.mode = 'walk';
    } else {
      if (this.grounded) this.vy = bike && this.on ? kick(this.on, this.vx, this.vz) : 0;
      this.aloft += dt;
      // (leaping at a steep slope, the feet go up along it, not into it)
      if (gap < 0 && !under && !this.flip && !swimming) this.y = floor;
      // (rising, but not as fast as the boards under it: up along them, its jump kept, and off the last as any wheels are)
      if (this.boundless && gap < 0 && under) {
        this.hang = Math.max(-0.5, this.hang + gap);
        this.y = floor;
        this.lifted = under;
      } else if (this.lifted) {
        if (this.boundless) this.vy = Math.max(this.vy, kick(this.lifted, this.vx, this.vz));
        this.lifted = null;
      }
      this.grounded = false;
      this.on = null;
      if (this.mode === 'walk' || this.mode === 'swim') this.mode = 'air';
    }

    // (on the ground its nose follows the slope; off it, the way it is falling)
    if (bike) this.nose(this.grounded ? (this.on ? 0 : Math.atan(this.grade())) : Math.atan2(this.vy, Math.max(9, this.speed)) * 0.55, dt);
    // Into a wall, on purpose: take hold of it.
    const { s, nx, nz } = this.wall;
    if (this.driving) {
      if (this.wall.into <= 8) this.rally.score(dt, this);
      return;
    }
    if (bike && !this.beast && s && wish > 0.1 && -(w.x * nx + w.z * nz) > 0.4 && s.y1 > this.y + 1 && this.free(s)) {
      this.hold = s;
      this.grounded = false;
      this.on = null;
      // (what it came with carries it up)
      this.vy = Math.max(this.vy, Math.min(15, this.wall.into * 0.7));
      return void this.did.push('wheel');
    }
    this.press = s && wish > 0.1 && -(w.x * nx + w.z * nz) > 0.5 * wish ? this.press + dt : 0;
    const vault = this.grounded && sprint && this.wall.into > 5 && s && s.y1 - this.y <= 1.32;
    if (s && !s.slick && (!this.tired || this.helper) && !this.small && !this.flip && !riding && this.dash.t <= 0 && this.pace >= 3 && this.press > (this.grounded && !vault ? 0.16 : 0) && s.y1 > this.y + STEP) {
      this.mode = 'climb';
      this.hold = s;
      this.grounded = false;
      this.on = null;
      this.vx = this.vy = this.vz = 0;
      this.press = 0;
      this.leapT = this.coyote = this.early = 0;
      if (vault) this.startPull(s, nx, nz, Math.min(this.wall.into, SPRINT));
      this.did.push('grab');
    }
  }

  /** The wyrm under you, if it is one. */
  get wyrm(): Wyrm | undefined {
    return this.mode === 'ride' ? WYRMS[wyrmRidden(this.steed)] : undefined;
  }
  /** Or the giant. */
  get giant(): Giant | undefined {
    return this.mode === 'ride' ? GIANTS[giantRidden(this.steed)] : undefined;
  }
  /** Whichever living thing answered my call and carries me. */
  get beast(): Wyrm | Giant | undefined {
    return this.wyrm ?? this.giant;
  }
  /** On my own motorbike, neither car nor beast: what gains all the way to `MOST`. */
  private get boundless(): boolean {
    return this.mode === 'ride' && this.steed >= BIKE && !this.driving && !this.beast;
  }
  /** How much higher than my feet something may be, and still be stepped on to, not run into. */
  private get stride(): number {
    return this.boundless && this.speed > 15 ? CLIP : this.grounded ? STEP : 0.3;
  }
  /** On to a ramp at a ride, it takes the machine: faster and faster to its lip, and off. True while it does. */
  private upRamp(dt: number): boolean {
    if (!this.boundless) this.ramp = null;
    else if (!this.ramp && !this.auto && this.grounded && !this.hold && this.speed > 8) {
      const on = rampAt(this.realm.ramps, this.x, this.y, this.z, this.face, this.speed * dt);
      if (on) (this.ramp = { on, s: Math.max(0, (this.x - on.x) * on.dx + (this.z - on.z) * on.dz), v0: this.speed, side: (this.x - on.x) * on.dz - (this.z - on.z) * on.dx }), this.did.push('ramp');
    }
    const p = this.ramp;
    if (!p) return false;
    const { on } = p,
      v = Math.min(THROW, Math.sqrt(p.v0 ** 2 + (THROW ** 2 - p.v0 ** 2) * (p.s / RAMP.long) ** 2) + 6);
    p.s = Math.min(RAMP.long, p.s + v * dt);
    p.side *= Math.exp(-14 * dt); // (drawn to the middle)
    this.x = on.x + on.dx * p.s + on.dz * p.side;
    this.z = on.z + on.dz * p.s - on.dx * p.side;
    this.y = on.y + (RAMP.high * p.s) / RAMP.long + 0.25;
    this.vx = on.dx * v;
    this.vz = on.dz * v;
    this.vy = 0;
    this.face = Math.atan2(on.dx, on.dz);
    this.lean = this.swerve = this.skid = 0;
    this.pitch += (0.3 - this.pitch) * (1 - Math.exp(-14 * dt));
    this.on = null;
    if (p.s < RAMP.long) return true;
    this.ramp = null;
    this.vx = on.dx * THROW;
    this.vz = on.dz * THROW;
    this.vy = TOSS;
    this.grounded = false;
    this.fly = this.sky = true;
    this.did.push('thrownOff');
    return true;
  }
  /** Slowed to this speed, going the same way. */
  ease(v: number): void {
    const k = Math.min(1, v / (this.speed || 1));
    this.vx *= k;
    this.vz *= k;
    this.vy *= k;
  }
  /** Whether what you ride can fly. */
  private get wings(): boolean {
    return !this.beast || !!this.beast.wing;
  }
  /** How steeply the ground rises the way it points. */
  private grade(): number {
    const sx = Math.sin(this.face),
      sz = Math.cos(this.face);
    return (ground(this.x + sx, this.z + sz) - ground(this.x - sx, this.z - sz)) / 2;
  }
  /** Over the top of a rise at speed, the ground falls away faster than the wheels can: they leave it. */
  private crest(along: number, dt: number): void {
    const vx = this.vx * along,
      vz = this.vz * along,
      e = 0.02,
      // how fast this ground is rising under it, and what that change of heart does to the springs
      rise = (Math.max(SEA, ground(this.x + vx * e, this.z + vz * e)) - Math.max(SEA, ground(this.x - vx * e, this.z - vz * e))) / (2 * e);
    this.springs -= Math.max(-60 * dt, Math.min(60 * dt, rise - this.climb)) * 0.12;
    this.climb = rise;
    if (this.auto || this.skid || this.speed < 15) return;
    // (it has begun to fall away, and goes on doing so)
    const y = Math.max(SEA, ground(this.x, this.z)),
      over = (t: number): number => y + rise * t - (GRAVITY / 2) * t * t - Math.max(SEA, ground(this.x + vx * t, this.z + vz * t));
    if (over(0.05) < 0.008 || over(0.3) < 0.35) return;
    this.grounded = false;
    this.vy = Math.min(11, rise);
    this.y = y + 0.02;
    this.springs += 1.2;
    if (rise > 2) this.did.push('crest');
  }
  /** Weight on two springs: whatever pulls, brakes, lands or leans is felt in them. */
  private sprung(dt: number): void {
    this.springs += (-210 * (this.squat + (this.grounded ? 0.05 * (1 / Math.cos(this.lean) - 1) : 0)) - 17 * this.springs) * dt;
    this.squat = Math.max(-0.2, Math.min(0.14, this.squat + this.springs * dt));
    this.hang *= Math.exp(-16 * dt);
    this.brush.t -= dt;
  }
  /** Metal on a wall: a glance turns it along, and a square hit throws it back a little. */
  private knock(w: Wish, wish: number): void {
    const { s, nx, nz, into } = this.wall;
    if (!s) return;
    if (this.grounded && into < 0.7 * Math.hypot(this.speed, into)) {
      this.brush.nx = nx;
      this.brush.nz = nz;
      this.brush.t = 0.25;
    } else if (into > 6 && !(wish > 0.1 && -(w.x * nx + w.z * nz) > 0.4 && this.free(s))) {
      const back = Math.min(into, 45);
      this.vx += nx * back * 0.22;
      this.vz += nz * back * 0.22;
      this.springs -= back * 0.12;
      this.pull = -34;
      if (into > 10) this.did.push('thud');
    }
  }
  /**
   * The motorbike goes where it points. Turning is leaning: it takes a moment to go over and a moment to come up, and the
   * faster it goes the wider it swings. The tyres hold only so much; past that the back steps out, sooner on snow and sand.
   * Hills pull at it, and it gathers, coasts and brakes with its own weight.
   */
  private drive(dt: number, w: Wish, wish: number): void {
    const sx = Math.sin(this.face),
      sz = Math.cos(this.face);
    let v = this.vx * sx + this.vz * sz,
      slide = this.vx * sz - this.vz * sx,
      pull = 0;
    const was = v,
      wyrm = this.beast;
    // (along a wall it has brushed, not into it)
    const by = this.brush.t > 0 ? Math.min(0, w.x * this.brush.nx + w.z * this.brush.nz) : 0,
      to = Math.atan2(w.x - by * this.brush.nx, w.z - by * this.brush.nz) - this.face,
      d = this.settled(Math.atan2(Math.sin(to), Math.cos(to)), v, w, dt);
    if (this.grounded) {
      // On an ascent's own stones it goes no faster than feet: those are for climbing.
      const own = !!this.on && !this.free(this.on),
        // C held in a bend: the back comes round, and the longer it slides the longer the rush that follows
        sliding = !!w.sink && !own && wish > 0.1 && Math.hypot(this.vx, this.vz) > 8;
      if (sliding) this.skid += dt;
      else {
        if (this.skid > 0.6) {
          this.rush = Math.min(1.8, 0.6 + this.skid * 0.6);
          this.did.push('rush');
        }
        this.skid = 0;
      }
      this.rush = own ? 0 : Math.max(0, this.rush - dt);
      const full = own ? RUN : wyrm ? wyrm.pace[+w.sprint] * (this.rush ? 1.25 : 1) : this.rush ? 38 : w.sprint ? 30 : 21,
        // (taking you somewhere, it slows as it comes in)
        top = this.auto ? Math.min(full, 5 + Math.hypot(gap(this.x, this.auto.x), gap(this.z, this.auto.z)) * 0.8) : full;
      const land = this.on ? 'village' : terrainAt(this.x, this.z);
      // Shift held, and nobody else steering: from here on it only ever gains
      const surge = w.sprint && !this.auto && !own && !wyrm;
      let turn = 0;
      const hill = this.on || own ? 0 : this.grade(),
        // coming round takes a moment: quick at a walk, heavier at speed
        quick = 17 - (wyrm ? 8 : 9) * Math.min(1, Math.abs(v) / 30);
      if (wish > 0.1) {
        // Pulled right back, it brakes to a stand, and only then turns about.
        if (Math.abs(d) > 2.3 && (v > 5 || (this.halt > 0 && !wyrm))) {
          this.halt = v > 0.5 ? 0.18 : this.halt - dt;
          v = Math.max(0, v - (32 + Math.max(0, v - 40) * 1.5) * dt); // (from any speed, a stand within a few seconds)
        } else {
          this.halt = 0;
          // (no faster round than its tyres and its lean can carry)
          const most = Math.min((4.7 - 2.6 * Math.min(1, Math.abs(v) / 24)) * (sliding ? 1.7 : 1), wyrm || sliding ? 9 : (46 + (land === 'snow' || land === 'desert' ? 0 : 14 * Math.max(0, Math.min(1, (v - 70) / 80)))) / Math.max(1, Math.abs(v))),
            // up a hill it has less to give, and down one a little more
            want = top * Math.max(0.3, Math.cos(d)) * (wyrm ? 1 : 1 - 0.3 * Math.max(-0.7, Math.min(0.9, hill)));
          // (easing off as it comes to where it is wanted, so it does not swing past)
          turn = Math.max(-most, Math.min(most, wyrm ? d * 9 : (d - this.swerve / quick) * 9));
          // the engine: hardest from a stand, and less and less toward the top; too fast for the bend, and it eases off
          const gain = (this.rush ? 62 : w.sprint ? 27 : 23) * (1 - 0.88 * Math.max(0, v / want) ** 2);
          if (surge && Math.cos(d) > 0.9) v += v < this.fleet ? Math.max(SURGE, gain) * dt : 0;
          // (a bend costs less and less of its pace the faster it goes: keys and sticks steer by whole eighths of a turn, and
          // else no road could be followed with them at more than a hundred)
          else if (surge && v > want) v += (Math.max(want, v * Math.max(0.3, Math.cos(d))) - v) * (1 - Math.exp(-2.4 * (1 - 0.95 * Math.max(0, Math.min(1, (v - 30) / 32))) * dt));
          else if (v > want) v += (want - v) * (1 - Math.exp(-2.4 * dt));
          else v = Math.min(want, v + gain * dt);
        }
      } else v -= Math.sign(v) * Math.min(Math.abs(v), (2.6 + 0.42 * Math.abs(v)) * dt); // (engine and wind: it rolls to a stand, and stops)
      this.swerve += (turn - this.swerve) * (1 - Math.exp(-quick * dt));
      this.face += this.swerve * dt;
      // a hill pulls it back, or down
      v -= Math.max(-9, Math.min(9, hill * 11)) * dt * (wish > 0.1 ? 0.55 : Math.abs(v) > 1.5 ? 1 : 0);
      // what the tyres can hold back in a second, and no more
      const slip = slide * (1 - Math.exp(-(sliding ? 1.8 : land === 'snow' ? 2.9 : land === 'desert' ? 5.5 : wyrm ? 7.5 : 10) * dt)),
        hold = (land === 'snow' ? 26 : land === 'desert' ? 44 : 64) * dt;
      const drift = slide;
      slide -= Math.max(-hold, Math.min(hold, slip));
      // (come down turned a little from the way it flew, it swings round to where it points and keeps its pace; turned far, it scrubs)
      if (sliding || v < 15 || Math.abs(drift) < 2) this.caught = false;
      else if (this.caught) v += (Math.sqrt(v * v + drift * drift - slide * slide) - v) * Math.max(0, Math.min(1, 2 - Math.abs(drift) / v));
      pull = (v - was) / Math.max(dt, 1e-4);
    } else {
      // In the air it cannot push, only turn a little on itself; how it comes down is how it goes on.
      this.swerve += ((wish > 0.1 ? Math.max(-1.5, Math.min(1.5, d * 3)) : 0) - this.swerve) * (1 - Math.exp(-5 * dt));
      this.face += this.swerve * dt;
      this.pull *= Math.exp(-6 * dt);
      this.sprung(dt);
      this.lean += (-this.swerve * 0.12 - this.lean) * (1 - Math.exp(-4 * dt));
      return; // (and its flight does not change with the way it points)
    }
    this.pull += (Math.max(-34, Math.min(34, pull)) - this.pull) * (1 - Math.exp(-10 * dt));
    this.lean += (Math.max(-0.92, Math.min(0.92, -Math.atan((v * this.swerve) / GRAVITY))) - this.lean) * (1 - Math.exp(-(wyrm ? 11 : 8.5) * dt));
    this.sprung(dt);
    this.vx = v * sx + slide * sz;
    this.vz = v * sz - slide * sx;
  }

  /** Let go of a key, or of the stick, and the eye is still coming round behind it: at speed it holds the line it was given, and is
   * not steered back to where the eye still looks. */
  private settled(d: number, v: number, w: Wish, dt: number): number {
    if (w.steer) (this.given = Math.sign(w.steer)), (this.keeps = 0.9);
    else if ((this.keeps -= dt) > 0 && v > 35 && w.throttle && d * this.given < 0 && Math.abs(d) < 0.2) return 0;
    else this.keeps = 0;
    return d;
  }
  /** To there, by itself (nothing: stop). */
  rideTo(to: { x: number; z: number } | null): void {
    this.auto = to && { x: wrap(to.x), z: wrap(to.z) };
    this.way = this.lost = 0;
    this.nearest = Infinity;
  }
  /** Where to steer for on the way there: the lane, if the mist holds the straight way in or out; or there itself. */
  private via(to: { x: number; z: number }): { x: number; z: number } {
    const r = this.realm;
    if (!r.misty || !TOWNS.some((_, t) => r.lost(t))) return to;
    const out = Math.hypot(this.x, this.z) > WORLD_R,
      there = Math.hypot(to.x, to.z) > WORLD_R;
    if (!out && there) return this.beyond(1);
    return (out && !there) || (!out && r.lost(countryOf(this.x, this.z))) ? this.beyond(-1) : to;
  }
  private beyond(way: 1 | -1): { x: number; z: number } {
    const p = laneAhead(this.x, this.z, 0);
    return Math.hypot(p.x - this.x, p.z - this.z) > 45 ? p : laneAhead(this.x, this.z, way * 30);
  }
  private pilot(dt: number, w: Wish): void {
    const to = this.auto!,
      via = this.via(to),
      dx = gap(this.x, to.x),
      dz = gap(this.z, to.z),
      d = Math.hypot(dx, dz),
      hill = this.realm.ascentAt(to.x, to.z);
    if (this.mode !== 'ride' || this.steed < BIKE || this.pace < 1 || Math.hypot(w.x, w.z) > 0.1) return this.rideTo(null);
    if (d < (hill && Math.hypot(to.x - ASCENT_SITES[hill.dim].x, to.z - ASCENT_SITES[hill.dim].z) < ASCENT_SITES[hill.dim].r ? ASCENT_SITES[hill.dim].r + 8 : 7)) {
      this.did.push('there');
      return this.rideTo(null);
    }
    if (d < this.nearest - 2) (this.nearest = d), (this.lost = 0);
    else if ((this.lost += dt) > (d < 45 ? 4 : 14)) {
      // (as near as streets, bridges and canals let a motorbike come, it has arrived)
      this.did.push(d < 45 ? 'there' : 'stuck');
      return this.rideTo(null);
    }
    // Straight there, or by the least turn that is clear; the side once chosen is kept to while it will do.
    const ahead = via === to ? Math.atan2(dx, dz) : Math.atan2(gap(this.x, via.x), gap(this.z, via.z)),
      side = Math.sign(this.way) || 1;
    let turn = side * 2.6;
    for (const t of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.8, -1.8, 2.2]) if (this.clear(ahead + t * side, Math.min(26, d - 4))) {
      turn = t * side;
      break;
    }
    this.way = turn;
    w.x = Math.sin(ahead + turn);
    w.z = Math.cos(ahead + turn);
    w.aim.x = w.x;
    w.aim.y = 0;
    w.aim.z = w.z;
  }
  /** Nothing to ride into that way: no wall, no hill of a light, no mist. */
  private clear(face: number, far: number): boolean {
    const sx = Math.sin(face),
      sz = Math.cos(face),
      to = this.auto!;
    for (let d = 3; d <= far; d += 2.5) {
      const x = this.x + sx * d,
        z = this.z + sz * d;
      if ((this.realm.veiled && Math.hypot(x - MIST.x, z - MIST.z) < MIST.r + 4) || this.realm.hidden(x, z)) return false;
      for (const c of ASCENT_SITES) if (Math.hypot(x - c.x, z - c.z) < c.r + 3 && Math.hypot(x - c.x, z - c.z) < Math.hypot(this.x - c.x, this.z - c.z)) return false;
      // (nor through a camp, unless that is where you are going)
      for (let i = 0; i < CAMPS.length; i++) {
        const c = CAMPS[i],
          r = CAMP_R + 10,
          near = Math.hypot(x - c.x, z - c.z);
        if (near < r && near < Math.hypot(this.x - c.x, this.z - c.z) && Math.hypot(to.x - c.x, to.z - c.z) > r && !this.realm.camps.cleared(i)) return false;
      }
      const y = Math.max(SEA, ground(x, z), this.fly ? this.y : -99);
      for (const s of this.realm.near(x, z)) if (s.a < 0 && this.solid(s) && s.y1 > y + STEP && s.y0 < y + TALL && outside(s, x, z, this.n) < 1) return false;
    }
    return true;
  }

  /** When a guest carries on alone, the old host's slot becomes theirs.
   * Move the car or motorbike with its driver and release any old passenger link. */
  takeSlot(slot: number): void {
    if (this.slot === slot) return;
    if (this.mode === 'ride' && !this.pillion && this.steed === BIKE + this.slot) this.steed = BIKE + slot;
    this.slot = slot;
    if (this.pillion) this.checkSeat(false);
  }

  /** Anyone already there takes precedence. Two simultaneous boardings
   * settle in favour of the lower slot as soon as both poses arrive. */
  seatFree(steed: number, before = 3): boolean {
    return !this.friends.some(f => f.mode === 'ride' && f.seat === steed && (f.slot ?? 0) < before);
  }

  /** The driver object is updated in place. A different ride can reuse it,
   * and even reuse the same machine number, without an intervening walk. */
  checkSeat(present: boolean): void {
    const driver = this.pillion;
    if (!driver) return;
    // From one friendly beast straight onto the next: whoever sits behind goes along.
    if (present && !this.inCar && !driver.car && this.seatedOn >= ALLY && driver.steed >= ALLY && this.seatFree(driver.steed, this.slot)) this.seatedOn = driver.steed;
    if (present && driver.steed === this.seatedOn && !!driver.car === this.inCar && this.seatFree(this.seatedOn, this.slot)) return;
    this.dismount();
    this.launch(2);
  }

  /** Up behind a friend who is riding. */
  sitBehind(host: NonNullable<Explorer['pillion']>): void {
    this.pillion = host;
    this.seatedOn = host.steed;
    this.inCar = !!host.car;
    this.mode = 'ride';
    this.steed = -1;
    this.grounded = false;
    this.on = this.hold = null;
    this.dash.t = 0;
    this.did.push('behind');
  }
  private carriedBehind(dt: number, w: Wish): void {
    const p = this.pillion!,
      x = beside(p.x, this.x) + (p.car ? Math.cos(p.face) * .44 : -Math.sin(p.face) * .5),
      z = beside(p.z, this.z) - (p.car ? Math.sin(p.face) * .44 : Math.cos(p.face) * .5);
    this.vx = (x - this.x) / Math.max(dt, 1e-3);
    this.vz = (z - this.z) / Math.max(dt, 1e-3);
    [this.x, this.y, this.z, this.face] = [x, p.y, z, p.face];
    this.stamina = Math.min(this.most, this.stamina + dt * 3.6);
    if (!w.jump && !w.ride && !w.letGo) return;
    // off, sideways, and on their own feet again
    this.dismount();
    this.x += Math.cos(p.face) * 1.1;
    this.z -= Math.sin(p.face) * 1.1;
    this.vx = this.vz = 0;
    this.launch(4);
  }

  /** Where I last stood outside the mist. */
  private clearX = 3;
  private clearZ = 12;
  /** Countries the story has not come to: whoever walks in walks out again, or along the edge. */
  private turnBack(): void {
    const r = this.realm;
    if (!r.misty) return;
    if (!r.hidden(this.x, this.z)) return void ((this.clearX = this.x), (this.clearZ = this.z));
    if (r.hidden(this.clearX, this.clearZ)) ({ x: this.clearX, z: this.clearZ } = r.haven(this.x, this.z));
    const far = Math.hypot(this.x - this.clearX, this.z - this.clearZ) > 6;
    if (!far && this.alongLane()) return;
    if (!far && !r.hidden(this.x, this.clearZ)) (this.z = this.clearZ), (this.vz = 0);
    else if (!far && !r.hidden(this.clearX, this.z)) (this.x = this.clearX), (this.vx = 0);
    else (this.x = this.clearX), (this.z = this.clearZ), (this.vx *= -0.4), (this.vz *= -0.4);
    this.clearX = this.x;
    this.clearZ = this.z;
    this.dash.t = 0;
    if (this.grounded || this.y < ground(this.x, this.z)) this.y = Math.max(far ? -99 : this.y, ground(this.x, this.z));
    this.did.push('mist');
  }
  /** At the side of the lane that leads out: along it, as along a wall. */
  private alongLane(): boolean {
    if (!openLane(this.clearX, this.clearZ)) return false;
    const to = laneBack(this.x, this.z);
    if (!to || this.realm.hidden(to.x, to.z)) return false;
    const dx = to.x - this.x,
      dz = to.z - this.z,
      d = Math.hypot(dx, dz) || 1,
      into = -(this.vx * dx + this.vz * dz) / d;
    this.x = this.clearX = to.x;
    this.z = this.clearZ = to.z;
    if (into <= 0) return true;
    if (into > 0.8 * this.speed) this.did.push('mist');
    this.vx += (dx / d) * into;
    this.vz += (dz / d) * into;
    this.brush.nx = dx / d;
    this.brush.nz = dz / d;
    this.brush.t = 0.25;
    return true;
  }
  private shore(): void {
    this.turnBack();
    const mx = this.x - MIST.x || 0.01,
      mz = this.z - MIST.z,
      deep = Math.hypot(mx, mz);
    if (deep < MIST.r && this.realm.veiled) {
      // Whoever walks into the mist walks out where they went in.
      const k = (MIST.r + 1.5) / (deep || 1);
      this.x = MIST.x + mx * k;
      this.z = MIST.z + mz * k;
      this.vx = (mx / (deep || 1)) * 5;
      this.vz = (mz / (deep || 1)) * 5;
      if (this.grounded || this.y < ground(this.x, this.z)) this.y = Math.max(this.y, ground(this.x, this.z));
      this.did.push('mist');
    }
  }
  private nose(to: number, dt: number): void {
    this.pitch += (to - this.pitch) * (1 - Math.exp(-9 * dt));
    if (!this.hold && !this.driving) this.spin = 0;
  }
  /** On an ascent whose light does not burn yet: that one is for your own hands and feet. */
  barred(): boolean {
    const a = this.realm.ascentAt(this.x, this.z);
    return !!a && !this.realm.lit(a.dim);
  }
  private free(s: Solid): boolean {
    return s.a < 0 || this.realm.lit(s.a);
  }
  /** Whoever comes by air on a motorbike is turned back at the edge of an unlit ascent. */
  private bar(): void {
    if (!this.sky || this.grounded || !this.barred()) return;
    const a = this.realm.ascentAt(this.x, this.z)!,
      c = ASCENT_SITES[a.dim],
      dx = this.x - c.x,
      dz = this.z - c.z,
      d = Math.hypot(dx, dz) || 1,
      r = c.r + 14.05;
    this.x = c.x + (dx / d) * r;
    this.z = c.z + (dz / d) * r;
    const into = (this.vx * dx + this.vz * dz) / d;
    if (into >= 0) return;
    this.vx -= (dx / d) * into * 1.3;
    this.vz -= (dz / d) * into * 1.3;
    if (into < -4) this.did.push('barred');
  }
  /** Flying: forward is wherever you look, up and down too. */
  private flyStep(dt: number, w: Wish, near: Solid[]): void {
    const l = Math.hypot(w.aim.x, w.aim.z) || 1,
      ahead = (w.x * w.aim.x + w.z * w.aim.z) / l,
      k = 1 - Math.exp(-2.6 * dt),
      level = 1 - Math.abs(ahead) * (1 - l),
      wish = Math.hypot(w.x, w.z),
      // (with Shift held always a little more than it has, so it goes on gaining in the air too)
      more = this.boundless && w.sprint && wish > 0.1 ? (this.speed + SURGE / 2.6) / Math.max(0.5, level * Math.min(1, wish)) : 0,
      top = this.beast?.wing ? this.beast.wing[+w.sprint] : w.sprint ? Math.max(40, more) : 25,
      // (the eye rests looking a little down on you: that much is level flight, or every flight would end at once)
      rise = (w.aim.y < 0 ? Math.min(0, w.aim.y + REST) * 1.3 : w.aim.y) * ahead * top + (w.lift ? 13 : 0) - (w.sink ? 15 : 0),
      was = this.y;
    this.vx += (w.x * top * level - this.vx) * k;
    this.vz += (w.z * top * level - this.vz) * k;
    this.vy += (rise - this.vy) * (1 - Math.exp(-4 * dt));
    const from = this.face;
    if (Math.hypot(w.x, w.z) > 0.1) this.turn(Math.atan2(w.x, w.z), dt, 4);
    this.lean += (Math.max(-0.85, Math.min(0.85, (-(this.face - from) / Math.max(dt, 1e-4)) * 0.42)) - this.lean) * (1 - Math.exp(-7 * dt));
    this.sprung(dt);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y = Math.min(this.y + this.vy * dt, 170);
    this.shore();
    this.bump(near, was);
    this.nose(Math.atan2(this.vy, Math.max(6, this.speed)) * 0.8, dt);
    let floor = Math.max(SEA, ground(this.x, this.z)),
      under: Solid | null = null;
    for (const s of near) if (this.solid(s) && s.y1 <= was + this.stride && s.y1 > floor && outside(s, this.x, this.z, this.n) < 0.2) (floor = s.y1), (under = s);
    this.aloft = 0;
    if (this.y > floor) return;
    this.y = floor;
    this.landingSpeed = Math.abs(this.vy);
    this.vy = Math.max(0, this.vy);
    if (w.lift) return;
    this.fly = this.sky = false;
    this.grounded = true;
    this.on = under;
    this.did.push('land');
  }
  /** The scarf, spread out under you: on foot, in the air, off a wall or out of the water. Again to fold it. */
  callCarpet(): void {
    if (this.mode === 'carpet') return this.furl();
    if (this.barred()) return void this.did.push('barred');
    if ((this.mode === 'flat' && !this.hold) || this.cramped()) return void this.did.push('no');
    if (this.mode === 'ride') this.dismount();
    if (this.mode === 'flat') this.paint();
    if (this.mode === 'swim') this.y = SEA;
    this.small = this.flip = this.grounded = this.rising = false;
    this.on = this.hold = null;
    this.dash.t = 0;
    this.vy = Math.max(this.vy, 0);
    this.mode = 'carpet';
    this.sky = true; // (it comes by air, and an unlit ascent will not have it)
    this.did.push(this.blaze ? 'soar' : 'carpet');
  }
  /** Back round the neck. High up, that is a fall, and one can glide from it. */
  furl(): void {
    if (this.mode !== 'carpet') return;
    this.mode = 'air';
    this.from = this.y;
    this.did.push('furl');
  }
  /** Low enough to step off. */
  get skims(): boolean {
    return this.mode === 'carpet' && this.gap < HOVER + 0.25;
  }
  /** Forward is wherever you look, as on any wings; left alone it hangs in the air, and it never quite touches the ground. */
  private carpetStep(dt: number, w: Wish, near: Solid[]): void {
    if ((w.letGo || (this.blaze && w.sink)) && this.skims) return this.furl();
    const l = Math.hypot(w.aim.x, w.aim.z) || 1,
      ahead = (w.x * w.aim.x + w.z * w.aim.z) / l,
      top = (this.blaze ? BLAZE.air : CARPET)[+w.sprint],
      k = 1 - Math.exp(-2.8 * dt),
      level = 1 - Math.abs(ahead) * (1 - l),
      rise = (w.aim.y < 0 ? Math.min(0, w.aim.y + REST) * 1.3 : w.aim.y) * ahead * top + (w.lift ? (this.blaze ? 16 : 9) : 0) - (w.sink ? (this.blaze ? 18 : 11) : 0),
      was = this.y;
    this.vx += (w.x * top * level - this.vx) * k;
    this.vz += (w.z * top * level - this.vz) * k;
    this.vy += (rise - this.vy) * (1 - Math.exp(-4 * dt));
    if (Math.hypot(w.x, w.z) > 0.1) this.turn(Math.atan2(w.x, w.z), dt, 4);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y = Math.min(this.y + this.vy * dt, 170);
    this.shore();
    this.bump(near, was);
    this.nose(Math.atan2(this.vy, Math.max(6, this.speed)) * 0.6, dt);
    let floor = Math.max(SEA, ground(this.x, this.z));
    for (const s of near) if (this.solid(s) && s.y1 <= was + 0.3 && s.y1 > floor && outside(s, this.x, this.z, this.n) < 0.2) floor = s.y1;
    this.aloft = 0;
    if (this.y < floor + HOVER) {
      this.y = Math.max(floor, this.y + (floor + HOVER - this.y) * (1 - Math.exp(-10 * dt)));
      this.vy = Math.max(0, this.vy);
    }
    this.gap = this.y - floor;
  }
  /** Wheels on a wall: up it, along it, down it, and off the top. */
  private wallRide(dt: number, w: Wish, jump: boolean): void {
    const s = this.hold!;
    outside(s, this.x, this.z, this.n);
    const { nx, nz } = this.n,
      up = -(w.x * nx + w.z * nz),
      side = w.x * -nz + w.z * nx,
      go = w.sprint ? 21 : 15;
    if (jump || w.letGo || !this.solid(s)) {
      this.hold = null;
      this.vx = nx * 8;
      this.vz = nz * 8;
      this.vy = 6;
      return void this.did.push('jump');
    }
    const k = 1 - Math.exp(-5 * dt);
    this.vy += (up * go - this.vy) * k;
    this.vx += (-nz * side * go - this.vx) * k;
    this.vz += (nx * side * go - this.vz) * k;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y += this.vy * dt;
    // (drawn in to it, not snatched)
    const off = (0.12 - outside(s, this.x, this.z, this.n)) * (1 - Math.exp(-16 * dt));
    this.x += this.n.nx * off;
    this.z += this.n.nz * off;
    this.turn(Math.atan2(-this.n.nx, -this.n.nz), dt, 14);
    this.nose(Math.PI / 2, dt);
    if (Math.hypot(up, side) > 0.2) {
      const to = Math.atan2(-side, up) - this.spin;
      this.spin += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-8 * dt));
    }
    const low = Math.max(SEA, ground(this.x, this.z));
    if (this.y > s.y1 - 0.2) {
      // over the edge, wheels first
      this.y = s.y1 + 0.1;
      this.x -= this.n.nx * 0.8;
      this.z -= this.n.nz * 0.8;
      this.vx = -this.n.nx * 7;
      this.vz = -this.n.nz * 7;
      this.vy = 2.5;
      this.hold = null;
    } else if (this.y <= low && up < 0.1) {
      this.y = low;
      this.hold = null;
      this.vy = 0;
      this.vx = this.n.nx * 4;
      this.vz = this.n.nz * 4;
      this.face = Math.atan2(this.n.nx, this.n.nz);
    } else this.y = Math.max(low, this.y);
  }

  /** Townsfolk are not walked through: round them, at arm's length. */
  private makeWay(): void {
    const walks = BEATS[this.realm.beat]?.act === 'walk' ? BEATS[this.realm.beat].who : -1;
    for (let i = 0; i < FOLK.length; i++) {
      const f = FOLK[i],
        dx = this.x - f.x,
        dz = this.z - f.z,
        d = Math.hypot(dx, dz);
      if (d > 0.6 || i === walks || (f.late && !this.realm.woken) || Math.abs(ground(f.x, f.z) - this.y) > 1.5) continue;
      const k = 0.6 / (d || 1);
      this.x = f.x + (d ? dx * k : 0.6);
      this.z = f.z + dz * k;
    }
  }
  /** Push out of anything solid at body height; remember the wall. */
  /** The car spans three overlapping circles, from one bumper to the other. */
  private hull(s: Solid, car: boolean): number {
    let best = outside(s, this.x, this.z, this.n);
    if (!car) return best;
    let nx = this.n.nx, nz = this.n.nz;
    const dx = Math.sin(this.face) * 1.08, dz = Math.cos(this.face) * 1.08;
    for (let end = -1; end <= 1; end += 2) {
      const d = outside(s, this.x + dx * end, this.z + dz * end, this.n);
      if (d < best) {
        best = d;
        nx = this.n.nx;
        nz = this.n.nz;
      }
    }
    this.n.nx = nx;
    this.n.nz = nz;
    return best;
  }
  private bump(near: Solid[], was: number): void {
    this.wall.s = null;
    this.wall.into = 0;
    const dir = this.flip ? -1 : 1,
      step = this.stride;
    for (const s of near) {
      if (!this.solid(s)) continue;
      // (what the feet have come down through in this very step is a floor, not a wall)
      const lo = this.flip ? this.y - this.tall : Math.max(was, this.y) + step,
        hi = this.flip ? Math.min(was, this.y) - step : this.y + this.tall;
      if (s.y1 <= lo || s.y0 >= hi) continue;
      const d = this.hull(s, this.driving);
      if (d >= this.girth) continue;
      // Straight up into its underside: the head stops, the feet stay under it.
      const head = was + dir * this.tall,
        face = this.flip ? s.y1 : s.y0;
      if (this.vy * dir > 0 && (face - head) * dir >= -0.05 && d < this.girth * 0.6) {
        this.y = face - dir * this.tall;
        this.vy = 0;
        continue;
      }
      const { nx, nz } = this.n;
      this.x += nx * (this.girth - d);
      this.z += nz * (this.girth - d);
      const into = this.vx * nx + this.vz * nz;
      if (into < 0) {
        this.vx -= nx * into;
        this.vz -= nz * into;
        if (this.driving && -into <= this.wall.into) continue;
        this.wall.into = Math.max(this.wall.into, -into);
      }
      if (this.driving && into >= 0) continue;
      this.wall.s = s;
      this.wall.nx = nx;
      this.wall.nz = nz;
    }
  }

  /** Check headroom above the hands and along the path onto the roof.
   * Thin platforms, other players' panels and low ceilings obey normal collision rules. */
  private roomOnTop(s: Solid, x: number, z: number, nx: number, nz: number): boolean {
    const near = this.realm.near(x, z);
    if (s.slick || !near.includes(s)) return false;
    for (const other of near) {
      if (other === s || other.y1 <= s.y1 || other.y0 >= s.y1 + this.tall || !this.solid(other)) continue;
      for (let i = 0; i <= 4; i++) {
        const d = i * (this.girth + 0.45) / 4;
        if (outside(other, x - nx * d, z - nz * d, this.n) < this.girth) return false;
      }
    }
    return outside(s, x - nx * (this.girth + 0.45), z - nz * (this.girth + 0.45), this.n) <= 0;
  }

  private startPull(s: Solid, nx: number, nz: number, run: number): void {
    if (!this.roomOnTop(s, this.x, this.z, nx, nz)) return;
    this.mantling = { wall: s, x: this.x - s.x, z: this.z - s.z, rise: s.y1 - this.y, nx, nz, run, u: 0 };
  }

  private pullUp(dt: number, w: Wish, jump: boolean, p: NonNullable<Explorer['mantling']>): void {
    const { wall: s, nx, nz, run } = p, x = s.x + p.x, z = s.z + p.z;
    if (!this.solid(s) || (this.tired && !this.hand) || w.letGo || !this.roomOnTop(s, x, z, nx, nz)) {
      // Release from the outside, even if the platform disappeared mid-pull.
      this.x = x;
      this.z = z;
      return this.fallOff(nx, nz, 2.2);
    }
    const u = p.u = Math.min(1, p.u + dt / (run ? 0.24 : 0.34));
    if (jump && u > 0.5) this.early = 0.16;
    this.turn(Math.atan2(-nx, -nz), dt, 24);
    // Push down on the hands first, then swing the trailing foot over the lip.
    const lift = Math.min(1, u / 0.78), over = Math.max(0, (u - 0.25) / 0.75);
    const reach = (this.girth + 0.45) * (run ? over * over : over * over * (3 - 2 * over));
    this.x = x - nx * reach;
    this.z = z - nz * reach;
    this.y = s.y1 - p.rise * (1 - lift) ** 2;
    if (u < 1) return;
    const carry = run * Math.max(0, -nx * w.x - nz * w.z) * 0.83;
    if (carry > 6 && w.sprint) this.spring = SPRING_FOR;
    this.vx = -nx * carry;
    this.vz = -nz * carry;
    this.vy = this.leapT = 0;
    this.mode = 'walk';
    this.grounded = true;
    this.on = s;
    this.hold = this.mantling = null;
    this.from = this.y;
    this.did.push('top');
  }

  private climbStep(dt: number, w: Wish, jump: boolean): void {
    if (this.mantling) return this.pullUp(dt, w, jump, this.mantling);
    const s = this.hold,
      slope = s ? null : steep(this.x, this.z, this.slope);
    if (s) outside(s, this.x, this.z, this.n);
    else {
      const l = Math.hypot(slope!.nx, slope!.nz) || 1;
      this.n.nx = slope!.nx / l;
      this.n.nz = slope!.nz / l;
    }
    const { nx, nz } = this.n,
      up = -(w.x * nx + w.z * nz),
      side = w.x * -nz + w.z * nx;
    this.turn(Math.atan2(-nx, -nz), dt, 14);
    // A friend's hand pulls you up by itself, out of breath or not; climb down, or let go, and it lets you.
    this.hand = (up > -0.3 && !w.letGo && this.helper) || null;
    if ((this.tired && !this.hand) || w.letGo || (s && (s.slick || !this.solid(s) || !this.realm.near(this.x, this.z).includes(s)))) return this.fallOff(nx, nz, 2.2);
    if (jump && up < -0.3) {
      this.fallOff(nx, nz, 6.5);
      this.vy = 6.5;
      this.did.push('jump');
      return;
    }
    if (jump && this.leapT <= 0) {
      this.spend(1.1);
      this.leapT = 0.3;
      this.did.push('leap');
    }
    this.leapT -= dt;
    const fast = this.leapT > 0 ? 2.6 : 1,
      climb = this.hand ? 5.2 : (this.leapT > 0 ? Math.max(up, 0.6) : up) * 2.9 * fast;
    const load = s || !this.mates.length ? 1 : this.rope ? 0 : 1.4;
    if (!this.hand) this.spend(dt * load * (Math.hypot(up, side) > 0.1 ? 1 : 0.22));
    this.vx = this.vz = 0;
    this.vy = climb;
    if (!s) {
      // On the mountain itself: hands on the slope, body moving over it.
      const across = side * 2.9,
        flat = climb * Math.max(0.3, slope!.ny);
      this.x += (-nx * flat + -nz * across) * dt;
      this.z += (-nz * flat + nx * across) * dt;
      this.y = ground(this.x, this.z);
      if (steep(this.x, this.z, this.slope).ny > SHEER + 0.06) {
        this.mode = 'walk';
        this.grounded = true;
        this.from = this.y;
        this.did.push('top');
      }
      return;
    }
    const d = outside(s, this.x, this.z, this.n);
    this.x += nx * (this.girth - d) - nz * side * 2.4 * dt;
    this.z += nz * (this.girth - d) + nx * side * 2.4 * dt;
    this.y += climb * dt;
    // Round a corner, the nearest face takes over by itself (see `outside`).
    const low = ground(this.x, this.z);
    if (this.y <= low) {
      this.y = low;
      if (up < 0) {
        this.mode = 'walk';
        this.grounded = true;
        this.hold = null;
        this.vy = 0;
        return;
      }
    }
    if (this.y + 0.9 >= s.y1) {
      // A stack of touching blocks has a continuous wall. Move the grip
      // to the next block instead of trying to stand inside it.
      for (const above of this.realm.near(this.x, this.z)) {
        if (above === s || above.slick || !this.solid(above) || Math.abs(above.y0 - s.y1) > 0.03) continue;
        if (Math.abs(outside(above, this.x, this.z, this.n) - this.girth) < 0.05) {
          this.hold = above;
          return;
        }
      }
      this.y = Math.max(low, Math.min(this.y, s.y1 - 0.3));
      this.vy = 0;
      this.startPull(s, nx, nz, 0);
      if (!this.mantling) this.y = Math.max(low, s.y1 - 0.9);
    }
  }
  private fallOff(nx: number, nz: number, push: number): void {
    this.mantling = null;
    this.early = 0;
    this.mode = 'air';
    this.hold = null;
    this.grounded = false;
    this.vx = nx * push;
    this.vz = nz * push;
    this.vy = 0;
    this.y += 0.05;
    this.throwT = 0.25;
  }

  /** A picture on any wall: along it, up it and down it, and over the top edge onto the roof. */
  private wallStep(dt: number, w: Wish): void {
    const s = this.hold!;
    outside(s, this.x, this.z, this.n);
    const { nx, nz } = this.n,
      side = w.x * -nz + w.z * nx,
      up = -(w.x * nx + w.z * nz);
    if (Math.abs(side) > 0.2) this.face = Math.atan2(-nz * Math.sign(side), nx * Math.sign(side));
    this.x += -nz * side * 4.5 * dt;
    this.z += nx * side * 4.5 * dt;
    const d = outside(s, this.x, this.z, this.n);
    this.x += this.n.nx * (0.14 - d);
    this.z += this.n.nz * (0.14 - d);
    const low = ground(this.x, this.z);
    this.y = Math.max(low, this.y + up * 3.2 * dt);
    this.grounded = this.y <= low + 0.05;
    this.vx = this.vz = this.vy = 0;
    if (this.y < s.y1 - 0.5) return;
    this.put(this.x - this.n.nx * 0.8, s.y1, this.z - this.n.nz * 0.8);
    this.did.push('top');
  }
  // ── what lasting gifts ask of the body ─────────────────────────────────
  /** Into the nearest wall, or out of it. */
  paint(): boolean {
    if (this.mode === 'flat') {
      const s = this.hold;
      if (!s) return false;
      outside(s, this.x, this.z, this.n);
      this.x += this.n.nx * 0.35;
      this.z += this.n.nz * 0.35;
      this.hold = null;
      this.mode = 'air';
      this.grounded = false;
      return true;
    }
    if (this.small || this.flip) return false;
    let best: Solid | null = null,
      near = 1.6;
    for (const s of this.realm.near(this.x, this.z)) {
      const d = outside(s, this.x, this.z, this.n);
      if (s.a !== -1 || !this.solid(s) || d < -0.1 || d > near || s.y1 < this.y + 1.8 || s.y0 > this.y + 0.5) continue;
      near = d;
      best = s;
    }
    if (!best) return false;
    outside(best, this.x, this.z, this.n);
    this.x += this.n.nx * (0.14 - near);
    this.z += this.n.nz * (0.14 - near);
    this.face = Math.atan2(-this.n.nz, this.n.nx);
    this.hold = best;
    this.on = null;
    this.mode = 'flat';
    return true;
  }
  launch(v: number): void {
    this.vy = v;
    this.mode = 'air';
    this.grounded = this.rising = false;
    this.on = this.hold = null;
    this.coyote = 0;
  }
  upend(seconds: number): void {
    this.y += this.tall;
    this.from = this.y;
    this.vy = 0;
    this.flip = true;
    this.turned = seconds;
    this.mode = 'air';
    this.grounded = false;
    this.on = this.hold = null;
  }
  /** No room overhead to be your own size. */
  cramped(): boolean {
    return this.small && this.realm.near(this.x, this.z).some((s) => this.solid(s) && s.y0 < this.y + TALL && s.y1 > this.y + STEP && outside(s, this.x, this.z, this.n) < 0.34);
  }
  /** Uses the owner's machine slot, leaving a parked motorbike where it was. */
  callCar(): void {
    if (this.driving) return this.dismount();
    if (this.mode !== 'walk' || !this.grounded || this.small || this.flip || this.y < SEA || this.taken(BIKE + this.slot))
      return void this.did.push('noCar');
    for (const s of this.realm.near(this.x, this.z)) {
      if (s.y1 > this.y + STEP && s.y0 < this.y + this.tall && this.solid(s) && this.hull(s, true) < .97)
        return void this.did.push('noCar');
    }
    this.rally.reset();
    this.steed = BIKE + this.slot;
    this.mode = 'ride';
    this.car = true;
    this.rush = this.skid = this.spin = this.dash.t = this.early = this.aloft = 0;
    this.fly = this.sky = false;
    this.auto = null;
    this.did.push('car');
  }
  /** Your motorbike, under you: on foot, in the air, on a wall or in the water. Again to get off. */
  callBike(): void {
    if (this.driving) this.dismount();
    this.summon(BIKE + this.slot);
  }
  /** A wyrm that has given its word, the same way. */
  callAlly(kind: number): void {
    if (this.realm.ally(kind)) this.summon(ALLY + kind * 3 + this.slot);
  }
  /** A creature of the old tales that is my friend (the Menagerie knows who is). */
  callGiant(kind: number): void {
    this.summon(GIANT + kind * 3 + this.slot);
  }
  private summon(mine: number): void {
    if (this.mode === 'ride' && this.steed === mine) return this.dismount();
    if ((this.mode === 'flat' && !this.hold) || this.cramped() || this.taken(mine)) return void this.did.push('no');
    if (this.mode === 'ride') {
      // (from one straight onto the next, and not a step aside each time)
      const { x, z } = this;
      this.dismount();
      if (this.mode !== 'ride') (this.x = x), (this.z = z);
    }
    if (this.mode === 'flat') this.paint();
    if (this.mode === 'swim') this.y = SEA;
    this.small = this.flip = false;
    this.hold = null;
    this.steed = mine;
    this.mode = 'ride';
    this.fly = false;
    // Called in mid-air, it comes flying.
    if (!this.grounded && !this.barred() && this.wings) this.fly = this.sky = this.y - ground(this.x, this.z) > 3;
    this.did.push(mine >= ALLY ? 'ally' : 'bike');
  }

  /** In the painting: left, right and up are all there is. */
  private flatStep(dt: number, w: Wish, jump: boolean): void {
    this.vx += (w.x * 6 - this.vx) * (1 - Math.exp(-13 * dt));
    if (Math.abs(w.x) > 0.1) this.face = (Math.sign(w.x) * Math.PI) / 2;
    if (jump && this.grounded) {
      this.vy = JUMP;
      this.grounded = false;
      this.did.push('jump');
    }
    const was = this.y;
    this.vy = Math.max(-24, this.vy - GRAVITY * dt);
    this.y += this.vy * dt;
    this.x = Math.max(MURAL.x - MURAL.w + 0.4, Math.min(MURAL.x + MURAL.w - 0.4, this.x + this.vx * dt));
    this.z = MURAL.z + 0.12;
    let floor = ground(this.x, MURAL.z + 1);
    this.on = null;
    for (const s of this.realm.ascents[2].solids) {
      if (!s.paint) continue;
      const over = Math.abs(this.x - s.x) - s.hx;
      if (s.look === 'ink') {
        if (over < 0.3 && this.y < s.y1 && this.y + TALL > s.y0) {
          this.x = s.x + Math.sign(this.x - s.x) * (s.hx + 0.3);
          this.vx = 0;
        }
      } else if (over < 0.15 && s.y1 <= was + 0.05 && s.y1 > floor) (floor = s.y1), (this.on = s);
    }
    const landed = this.y <= floor && this.vy <= 0;
    if (landed) {
      if (!this.grounded) (this.landingSpeed = Math.abs(this.vy)), this.did.push('land');
      this.y = floor;
      this.vy = 0;
    } else this.on = null;
    this.grounded = landed;
    // Over the top edge there is no more picture.
    if (this.y > MURAL.h - 0.7) this.put(this.x, MURAL.h, MURAL.z - 0.9);
  }

  // ── powers ─────────────────────────────────────────────────────────────
  /** The drum underfoot, or −1. */
  private drum(): number {
    return this.realm.ascents[0].rests.findIndex((p) => Math.hypot(p.x - this.x, p.z - this.z) < 3 && Math.abs(p.y - this.y) < 2);
  }
  private get byMural(): boolean {
    return Math.abs(this.x - MURAL.x) < MURAL.w - 0.4 && this.z > MURAL.z && this.z < MURAL.z + 2.9 && this.y < MURAL.h - 1;
  }
  /** Whether this hill's power would do something here and now: only then is it offered on screen. */
  lent(aim: { x: number; y: number; z: number }): boolean {
    const a = this.realm.ascentAt(this.x, this.z);
    if (!a || !this.realm.open(a.dim) || borne(this.mode)) return false;
    switch (a.dim) {
      case 0: return this.drum() >= 0;
      case 1: return this.mates.length > 0;
      case 2: return this.mode === 'flat' || this.byMural;
      case 6: return this.budFor(aim) >= 0;
      case 7: return this.foldTo(aim) >= 0;
      case 8: return this.grounded;
      case 9: return Math.hypot(this.x - FALLS.x, this.z - FALLS.z) <= FALLS.r && this.mode !== 'climb';
      default: return a.dim === 4 || a.dim === 5 || a.dim === 10;
    }
  }
  private power(w: Wish): void {
    const a = this.realm.ascentAt(this.x, this.z);
    if (!a) return;
    if (!this.realm.open(a.dim) || borne(this.mode)) return void this.did.push('no');
    const r = this.realm;
    switch (a.dim) {
      case 0: {
        const d = this.drum();
        if (d >= 0 && (!this.mates.length || r.turnTo(this.slot))) r.strike(d, this.slot);
        else this.did.push('no');
        return;
      }
      case 1:
        if (!this.mates.length || !r.hum(this.slot)) this.did.push('no');
        return;
      case 2: {
        if (this.mode === 'flat') {
          this.mode = 'air';
          this.z = MURAL.z + 0.75;
          this.vx = this.vz = 0;
          this.grounded = false;
        } else if (this.byMural) {
          this.mode = 'flat';
          this.face = Math.PI / 2; // a painting is seen from the side
          this.hold = this.on = null;
          this.vz = 0;
          this.grounded = false;
        } else return void this.did.push('no');
        return void this.did.push('paint');
      }
      case 4:
        this.layer = (this.layer + 1) % 3;
        return void this.did.push('sheet');
      case 5:
        if (!r.still(this.slot)) this.did.push('no');
        return;
      case 6: {
        const n = this.budFor(w.aim);
        if (n >= 0) r.turnBud(n);
        else this.did.push('no');
        return;
      }
      case 7: {
        const to = this.foldTo(w.aim),
          paper = !this.mates.length || this.mates.some((f) => f.mode === 'walk' && a.solids.some((s, i) => i < CREASES.length && Math.hypot(f.x - s.x, f.z - s.z) < s.r && Math.abs(f.y - s.y1) < 0.6));
        if (to < 0 || !paper) return void this.did.push('no');
        const s = a.solids[to];
        this.put(s.x, s.y1, s.z);
        this.on = s;
        return void this.did.push('fold');
      }
      case 8:
        if (!this.setStone()) this.did.push('no');
        return;
      case 9:
        if (Math.hypot(this.x - FALLS.x, this.z - FALLS.z) > FALLS.r || this.mode === 'climb') return void this.did.push('no');
        if (!this.flip && this.mates.length && this.mates.filter((f) => f.flip).length * 2 + 1 > this.mates.length) return void this.did.push('no');
        // Turn about the middle of the body, so nothing is pushed into a wall.
        this.y += this.flip ? -this.tall : this.tall;
        this.flip = !this.flip;
        if (this.mode !== 'air') this.mode = 'air';
        this.grounded = false;
        this.on = null;
        return void this.did.push('flip');
      case 10: {
        if (this.cramped()) return void this.did.push('no');
        this.small = !this.small;
        if (this.mode === 'glide') this.mode = 'air';
        return void this.did.push(this.small ? 'small' : 'grown');
      }
      default:
        this.did.push('no');
    }
  }
  /** 6D: the bud E would turn, or −1: mine alone; with friends, that of the one I look at. */
  private budFor(aim: { x: number; y: number; z: number }): number {
    if (!this.mates.length) return budOver(this.y);
    let bud = -1,
      most = -2;
    for (const f of this.mates) {
      const n = budOver(f.y),
        dx = f.x - this.x,
        dy = f.y - this.y,
        dz = f.z - this.z,
        dot = (dx * aim.x + dy * aim.y + dz * aim.z) / (Math.hypot(dx, dy, dz) || 1);
      if (n >= 0 && dot > most) (most = dot), (bud = n);
    }
    return bud;
  }
  /** The crease a fold would reach, by where you look: −1 for none. */
  foldTo(aim: { x: number; y: number; z: number }): number {
    const s = this.realm.ascents[7].solids,
      here = this.on ? s.indexOf(this.on) : -1;
    if (here < 0 || here >= CREASES.length) return -1;
    let best = -1,
      most = 0.9;
    for (let i = 0; i < CREASES.length; i++) {
      if (i === here || CREASES[i][3] !== CREASES[here][3]) continue;
      const dx = s[i].x - this.x,
        dy = s[i].y1 - this.y,
        dz = s[i].z - this.z,
        d = Math.hypot(dx, dy, dz),
        dot = (dx * aim.x + dy * aim.y + dz * aim.z) / d;
      if (d <= FOLD_REACH + 3 && dot > most) (most = dot), (best = i);
    }
    return best;
  }
  /** Where a stone would land: at arm's length, on whatever is there. */
  stoneSpot(): { x: number; y: number; z: number } | null {
    let x = this.x + Math.sin(this.face) * 1.5,
      z = this.z + Math.cos(this.face) * 1.5;
    for (const p of plates) if (Math.hypot(p.x - x, p.z - z) < 1.2 && Math.abs(p.y - this.y) < 0.5) (x = p.x), (z = p.z);
    const near = this.realm.near(this.x, this.z);
    for (const s of near) if (s.look === 'stone' && Math.hypot(s.x - x, s.z - z) < 1.1) (x = s.x), (z = s.z);
    let y = ground(x, z);
    for (const s of near) {
      if (outside(s, x, z, this.n) > 0.1 || s.y1 > this.y + STONE_H * 2 + 0.1) continue;
      y = Math.max(y, s.y1);
    }
    for (const s of near) {
      if (s.y0 >= y + STONE_H || s.y1 <= y + 0.05) continue;
      const d = outside(s, x, z, this.n);
      if (d < STONE) {
        if (s.look === 'stone') return null;
        x += this.n.nx * (STONE - d);
        z += this.n.nz * (STONE - d);
      }
    }
    return { x, y, z };
  }
  setStone(): boolean {
    const p = this.grounded ? this.stoneSpot() : null;
    if (!p) return false;
    this.realm.setStone(this.slot, p.x, p.y, p.z, this.mates.length ? STONES_WITH : STONES);
    // Set down too close? Step back to make room for it.
    const near = Math.max(Math.abs(p.x - this.x), Math.abs(p.z - this.z)) - STONE - this.girth;
    if (near < 0 && p.y < this.y + TALL && p.y + STONE_H > this.y + 0.1) {
      this.x += Math.sin(this.face) * near;
      this.z += Math.cos(this.face) * near;
    }
    this.did.push('stone');
    return true;
  }

  /** A place's gifts stay in that place. */
  private leave(): void {
    const dim = this.realm.ascentAt(this.x, this.z)?.dim ?? -1;
    // …until its light is lit: then it goes where you go, but not into another ascent.
    const mine = (d: number) => dim === d || (dim < 0 && this.realm.lit(d));
    if (!mine(10)) this.small = false;
    if (dim >= 0) this.great = this.ghost = this.turned = this.veil = this.feather = 0;
    if (dim !== 4) this.layer = 0;
    if (this.flip && this.turned <= 0 && Math.hypot(this.x - FALLS.x, this.z - FALLS.z) > FALLS.r + 1) {
      this.flip = false;
      this.grounded = false;
      this.on = null;
      this.did.push('flip');
    }
    if (!mine(8) && this.realm.stones[this.slot].length) this.realm.stones[this.slot].length = 0;
  }
  /** The serpent's shiver throws whoever stands in its way. */
  private shiver(): void {
    const { solids } = this.realm.ascents[1],
      i = this.on ? solids.indexOf(this.on) : -1;
    if (i < 1 || i > COILS - 4 || !this.grounded) return;
    if (this.realm.calmFor(this.slot) && this.mates.length) return;
    if (!shivers(this.realm.clock, this.hum, this.shiverEvery).some((s) => Math.abs(s - i) < 0.8)) return;
    if (this.mode === 'ride') this.dismount();
    const p = serpentAt(i, this.realm.clock),
      dx = p.x - ASCENT_SITES[1].x,
      dz = p.z - ASCENT_SITES[1].z,
      l = Math.hypot(dx, dz) || 1;
    this.vx = (dx / l) * 7;
    this.vz = (dz / l) * 7;
    this.vy = 7;
    this.grounded = false;
    this.on = null;
    this.mode = 'air';
    this.throwT = 0.8;
    this.did.push('thrown');
  }

  private restHere(): void {
    const a = this.realm.ascentAt(this.x, this.z);
    if (!a || !this.grounded || this.mode === 'ride') return;
    for (let i = a.rests.length - 1; i >= 0; i--) {
      const p = a.rests[i],
        at = p.on ?? p;
      if (Math.hypot(at.x - this.x, at.z - this.z) > 2.4 || Math.abs((p.on ? p.on.y1 : p.y) - this.y) > 1.2) continue;
      if (this.rest?.[0] === a.dim && this.rest[1] >= i) return;
      this.rest = [a.dim, i];
      this.did.push('rest');
      return;
    }
  }
  private goBack(): void {
    const a = this.realm.ascentAt(this.x, this.z);
    if (this.mode === 'ride') this.dismount();
    if (!a || this.rest?.[0] !== a.dim) return void this.did.push('no');
    const p = a.rests[this.rest[1]];
    this.small = false;
    this.put(p.on?.x ?? p.x, (p.on ? p.on.y1 : p.y) + 0.05, p.on?.z ?? p.z);
    this.did.push('back');
  }

  // ── beasts ─────────────────────────────────────────────────────────────
  /** The beast within reach, or −1. */
  steedNear(taken: (i: number) => boolean = () => false): number {
    return this.steeds.findIndex((s, i) => !taken(i) && Math.hypot(s.x - this.x, s.z - this.z) < 3 && Math.abs(ground(s.x, s.z) - this.y) < 2);
  }
  taken: (i: number) => boolean = () => false;
  private mountUp(): void {
    if (this.mode === 'ride') return this.dismount();
    if (this.mode === 'carpet') return this.furl();
    const i = this.mode === 'walk' && !this.small ? this.steedNear(this.taken) : -1;
    if (i < 0) return;
    this.steed = i;
    this.mode = 'ride';
    this.x = this.steeds[i].x;
    this.z = this.steeds[i].z;
    this.face = this.steeds[i].face;
    this.did.push('mount');
  }
  /** Somebody, I or a friend, got down here: a beast stays where it is. */
  left(steed: number, at: { x: number; z: number; face: number }): void {
    const s = this.steeds[steed];
    // (a wyrm does not wait about: it is gone until it is called)
    s.x = steed >= ALLY ? AWAY : at.x;
    s.z = steed >= ALLY ? AWAY : at.z;
    s.face = at.face;
  }
  dismount(): void {
    // A passenger's measured speed includes interpolation and can spike
    // on a delayed pose. Never carry it into a fall on disconnect.
    if (this.pillion) this.vx = this.vz = 0;
    if (this.car) {
      this.car = false;
      this.rally.reset();
      this.rush = this.skid = this.spin = this.vx = this.vz = 0;
    } else if (this.steed >= 0) {
      this.left(this.steed, this);
      this.x += Math.cos(this.face) * 1.1;
      this.z -= Math.sin(this.face) * 1.1;
    }
    this.steed = -1;
    this.pillion = null;
    this.fly = false;
    this.hold = null;
    this.mode = 'walk';
    this.did.push('mount');
  }

  private turn(to: number, dt: number, rate: number): void {
    const d = to - this.face;
    this.face += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-rate * dt));
  }
}
