import type { Explorer, Wish } from './Explorer';
import { terrainAt } from './Land';
import { roadNear } from './Roads';

const limit = (n: number, cap: number): number => Math.min(cap, Math.max(-cap, n));
const stop = (v: number, amount: number): number => v - limit(v, amount);

export function rallyGear(speed: number, reverse: boolean): number {
  return reverse ? -1 : speed < .4 ? 0 : 1 + Math.min(5, Math.floor(speed / 7));
}

/** Seconds a chain can last: held for ever, plain speed would beat any skill. (In the air it waits for the landing.) */
export const CHAIN = 20;

/** Kite, a short-wheelbase rally car. Velocities stay in world space when
 * the body rotates. A skid needs real lateral travel to earn anything. */
export class Rally {
  steer = 0;
  yaw = 0;
  brake = false;
  reverse = false;
  slip = 0;
  grip = 1;
  chain = 0;
  multiplier = 1;
  time = 0;
  banked = 0;
  best = 0;
  message = '';
  display = 0;
  private last = '';
  private air = 0;
  private held = 0;
  /** How long this chain has run, and the pause after one that ran its whole time. */
  private since = 0;
  private rest = 0;

  get left(): number {
    return Math.max(0, CHAIN - this.since);
  }

  reset(): void {
    this.steer = this.yaw = this.slip = this.rest = this.air = this.held = this.display = this.banked = 0;
    this.message = '';
    this.reverse = this.brake = false;
    this.clear();
  }

  private clear(): void {
    this.chain = this.time = this.since = 0;
    this.multiplier = 1;
    this.last = '';
  }

  private earn(skill: string, points: number): void {
    if (this.last && this.last !== skill) this.multiplier = Math.min(5, this.multiplier + 1);
    this.last = this.message = skill;
    this.chain += points * this.multiplier;
    this.time = 3;
    this.display = 0;
  }

  crash(): void {
    this.yaw *= -.28;
    this.held = this.air = 0;
    if (this.chain) {
      this.clear();
      this.message = 'Wipeout';
      this.display = 1.6;
    }
  }

  score(dt: number, m: Explorer): void {
    this.display = Math.max(0, this.display - dt);
    if ((this.rest -= dt) > 0) return;
    if (this.chain) this.since += dt;
    if (!m.grounded) {
      this.air += dt;
      return;
    }
    let over = this.since >= CHAIN;
    if (this.air > .36 && m.speed > 8) this.earn('Air', 200 * this.air);
    this.air = 0;
    if (m.skid > .14) this.earn('Drift', dt * (40 + this.slip * 16));
    else if (m.speed > 29 && !this.reverse) this.earn('Speed', dt * (m.speed - 24) * 6);
    else if (this.chain && (this.time -= dt) <= 0) over = true;
    if (over) {
      if (this.since >= CHAIN) this.rest = 2.6; // (long enough to read it)
      this.banked = Math.round(this.chain);
      this.message = this.banked > this.best ? 'New best' : 'Banked';
      this.best = Math.max(this.banked, this.best);
      this.display = 2.6;
      this.clear();
    }
  }

  drive(dt: number, m: Explorer, w: Wish, grade: number, restricted: boolean): void {
    const x = Math.sin(m.face), z = Math.cos(m.face),
      forward = m.vx * x + m.vz * z, lateral = m.vx * z - m.vz * x,
      speed = Math.abs(forward), gas = w.throttle ?? 0,
      hand = !!(w.sink || w.lift), braking = forward * gas < -.6,
      drift = hand && speed > 6 && !restricted;
    this.brake = hand || braking;
    this.reverse = forward < -.4;
    this.steer += ((w.steer ?? 0) - this.steer) * (1 - Math.exp(-11 * dt));
    m.spin = this.steer * .52;
    m.rush = restricted ? 0 : Math.max(0, m.rush - dt);
    if (!m.grounded) {
      this.yaw *= Math.exp(-3 * dt);
      m.face += this.yaw * dt;
      m.lean *= Math.exp(-5 * dt);
      m.pull *= Math.exp(-5 * dt);
      return;
    }

    const land = terrainAt(m.x, m.z), road = !!m.on || roadNear(m.x, m.z) < 2.8;
    this.grip = (land === 'snow' ? .6 : road ? 1 : land === 'desert' ? .68 : .81) * (1 - .29 * m.weather.wet);
    const grip = this.grip;
    let v = forward;
    if (braking || (hand && !drift)) v = stop(v, dt * 27 * grip);
    else if (gas) {
      const top = restricted ? 7 : gas < 0 ? 10 : m.rush ? 43 : w.sprint ? 35 : 26;
      const force = (m.rush ? 31 : w.sprint ? 18 : 14) * Math.sqrt(grip);
      v += gas * dt * force * Math.max(0, 1 - .87 * (speed / top) ** 2);
      if (speed > top) v = stop(v, (speed - top) * (1 - Math.exp(-2.1 * dt)));
    } else v = stop(v, dt * (1.85 + .16 * speed));
    if (drift) v = stop(v, 6 * dt);
    if (speed > .7 || gas) v -= limit(grade * 10, 8) * dt;

    // Front wheels pull into a turn, rear wheels resist yaw. Locking the
    // rear axle frees the tail. Steering assist caps rotation at high speed.
    const target = this.steer * Math.sign(v) * Math.min(speed * .39, 2.55, (drift ? 59 : 35) / Math.max(1, speed));
    this.yaw += (target - this.yaw) * (1 - Math.exp(-(drift ? 7 : 11) * dt));
    const front = lateral + 1.28 * (this.yaw - target), rear = lateral - 1.28 * this.yaw;
    const side = lateral - limit((front * 6 + rear * (drift ? 1 : 9)) * dt, (drift ? 13 : 43) * grip * dt);
    m.face += this.yaw * dt;
    m.vx = v * x + side * z;
    m.vz = v * z - side * x;
    m.pull += (limit((v - forward) / Math.max(.001, dt), 30) - m.pull) * (1 - Math.exp(-9 * dt));
    m.lean += (limit(v * this.yaw * .0037, .13) - m.lean) * (1 - Math.exp(-7 * dt));
    this.slip = Math.abs(lateral);
    m.skid = !restricted && speed > 6 && this.slip > 3.2 ? m.skid + dt : 0;
    if (drift && m.skid) this.held += dt;
    if (!hand || !drift) {
      if (!hand && !restricted && this.held > .32 && v > 5) {
        m.rush = Math.min(1.8, .65 + this.held);
        m.did.push('rush');
      }
      this.held = 0;
    }
  }
}
