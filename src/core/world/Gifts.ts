import { SEA, WORLD_R, ground, steep } from './Land';
import { MIST } from './Journey';
import { outside } from './Solid';
import { BOW, loose } from './Arms';
import { borne, type Explorer, type Wish } from './Explorer';
import type { Fight } from './Fight';
import type { Realm } from './Realm';

/** What each lit light lends you for good, anywhere outside the ascents. `rest`: seconds before it can be used again. */
export const GIFTS: { name: string; how: string; rest: number; riding?: boolean }[] = [
  { name: 'Drum pulse', how: 'Throws back every doubt around you.', rest: 8, riding: true },
  { name: 'Serpent’s hum', how: 'Doubts near you stand and listen, until they are struck.', rest: 14, riding: true },
  { name: 'Painting', how: 'Beside a wall, become a picture on it: unseen, untouched, and free to slide up it. Again to step out.', rest: 0.4 },
  { name: 'Hanumān’s leap', how: 'A leap over a house, with fresh breath to glide from it. (More breath, always.)', rest: 6 },
  { name: 'Astral body', how: 'Leave your body sitting and fly out of it as light, through walls. Hidden things shine to you, and doubts you pass through drop their guard. Again to return; a blow to your body calls you back.', rest: 24 },
  { name: 'Still the wheel', how: 'Every doubt near you stops where it stands.', rest: 16, riding: true },
  { name: 'The other branch', how: 'Go back to where and how you were four seconds ago. Works even when you have fallen.', rest: 20 },
  { name: 'Fold the land', how: 'Be where you are looking.', rest: 5 },
  { name: 'Set a stone', how: 'Three stones to climb on or hide behind.', rest: 0.3 },
  { name: 'Turn the falling', how: 'Fall upward for a moment, and doubts with you. They land harder.', rest: 14 },
  { name: 'Great, or small', how: 'Great: twice the blow, for ten seconds. Then small: doubts hardly see you. Then yourself.', rest: 0.5 },
  { name: 'The breath', how: 'Hearts and breath for you and every friend near, even the fallen.', rest: 45, riding: true },
  // …and the second of each dimension, won by its first quest
  { name: 'Echo of you', how: 'Leaves a sound of you behind. Doubts run to it.', rest: 14 },
  { name: 'Cast a thread', how: 'A line to where you look, and you along it.', rest: 4 },
  { name: 'Ink', how: 'Unseen for six seconds.', rest: 16 },
  { name: 'The mountain’s weight', how: 'Up, and down like a mountain on everyone below.', rest: 9 },
  { name: 'Ahead of yourself', how: 'A dash through everyone in the way, who feel it afterwards.', rest: 5 },
  { name: 'The passing ball', how: 'A ball around you turns aside three blows.', rest: 18, riding: true },
  { name: 'Both branches', how: 'For eight seconds every blow counts twice.', rest: 22, riding: true },
  { name: 'Fold them here', how: 'Every doubt near is suddenly beside you, off its guard.', rest: 15 },
  { name: 'Shards', how: 'Eight splinters of crystal, eight ways.', rest: 8, riding: true },
  { name: 'Feather', how: 'Nine seconds of weighing almost nothing.', rest: 15 },
  { name: 'Make them grains', how: 'Doubts near you shrink from every blow: struck, it counts double.', rest: 18, riding: true },
  { name: 'The held breath', how: 'For seven seconds neither you nor a friend near you can fall.', rest: 35, riding: true },
];
/** How far each one reaches. */
export const REACHES = [9, 12, 0, 0, 0, 11, 0, 36, 0, 8, 0, 12, 24, 44, 0, 6, 12, 0, 0, 16, 20, 0, 12, 12];
/** The quest that wins a second gift, or −1 for the first twelve: those come with the light. */
export const giftDeed = (g: number): number => (g < 12 ? -1 : (g - 12) * 4);
const BACK = 4;
/** How long the spirit can stay out, and how far the cord reaches. */
export const ASTRAL = 14;
const CORD = 120;

export class Gifts {
  picked = -1;
  /** The four last taken up: with more than four won, only these are stepped through. */
  hand: number[] = [];
  take(g: number): void {
    this.picked = g;
    if (this.hand.includes(g)) return;
    this.hand.push(g);
    if (this.hand.length > 4) this.hand.shift();
  }
  readonly rest: number[] = Array(24).fill(0);
  private trail: { x: number; y: number; z: number; hp: number }[] = [];
  private trailT = 0;
  private n = { nx: 0, nz: 0 };

  /** Pick the next power held, or the one before. */
  turn(step: 1 | -1): void {
    const few = this.hand.length > 3;
    for (let i = 1; i <= 24; i++) {
      const g = (Math.max(0, this.picked) + step * i + 24 * 24) % 24;
      if (this.has(g) && (!few || this.hand.includes(g))) return void (this.picked = g);
    }
  }
  /** 4: the astral body, while it is out. */
  spirit: { x: number; y: number; z: number; face: number; left: number } | null = null;
  /** Why it came back, for the picture: called, or its body struck. */
  woke: '' | 'called' | 'struck' = '';
  private seat = { x: 0, z: 0, hp: 0 };
  private touched = new Set<number>();

  constructor(
    private realm: Realm,
    private me: Explorer,
    private fight: Fight
  ) {}

  has(d: number): boolean {
    return d < 12 ? this.realm.lit(d) : this.realm.deedDone(giftDeed(d));
  }
  /** The gift in hand here, or −1: an ascent lends its own instead. */
  get ready(): number {
    if (this.picked >= 0 && !this.has(this.picked)) this.picked = -1;
    return this.realm.ascentAt(this.me.x, this.me.z) ? -1 : this.picked;
  }

  /** 15: 1 going up, 2 coming down. */
  private slam = 0;
  /** Where the mountain landed, for the picture. */
  fell = false;

  update(dt: number): void {
    this.weigh();
    this.tether(dt);
    for (let i = 0; i < 24; i++) this.rest[i] = Math.max(0, this.rest[i] - dt);
    if ((this.trailT += dt) < 0.25 || this.fight.down) return;
    this.trailT = 0;
    const { x, y, z } = this.me,
      last = this.trail[this.trail.length - 1];
    if (this.realm.ascentAt(x, z) || (last && Math.hypot(x - last.x, z - last.z) > 60)) this.trail.length = 0;
    else {
      if (this.trail.length >= BACK * 4) this.trail.shift();
      this.trail.push({ x, y, z, hp: this.fight.hp });
    }
  }

  /** The astral body flies where you look; nothing is solid to it but the ground. */
  drift(dt: number, w: Wish): void {
    const s = this.spirit;
    if (!s) return;
    const v = (w.sprint ? 24 : 15) * dt,
      ahead = w.aim ? w.x * w.aim.x + w.z * w.aim.z : 0;
    s.x += w.x * v;
    s.z += w.z * v;
    // (the camera looks down a little on level flight)
    s.y += v * (ahead * ((w.aim?.y ?? 0) + 0.18) + 0.7 * (+!!w.lift - +!!w.sink));
    if (w.x || w.z) s.face = Math.atan2(w.x, w.z);
    const m = this.me,
      far = Math.hypot(s.x - m.x, s.y - m.y, s.z - m.z);
    if (far > CORD) for (const k of ['x', 'y', 'z'] as const) s[k] = m[k] + ((s[k] - m[k]) * CORD) / far;
    s.y = Math.max(s.y, Math.max(SEA, ground(s.x, s.z)) + 0.3);
    for (const f of this.realm.camps.foes) {
      if (f.down || this.touched.has(f.id) || Math.hypot(f.x - s.x, f.z - s.z) > 2.2 || Math.abs(ground(f.x, f.z) - s.y) > 3) continue;
      this.touched.add(f.id);
      this.realm.unguard(f.id, 2);
    }
  }
  /** Back into the body. */
  wake(why: 'called' | 'struck' = 'called'): void {
    if (this.spirit) this.woke = why;
    this.spirit = null;
  }
  private tether(dt: number): void {
    const s = this.spirit,
      m = this.me;
    if (!s) return;
    if (this.fight.down || this.fight.hp < this.seat.hp) this.wake('struck');
    else if ((s.left -= dt) <= 0 || m.mode !== 'walk' || Math.hypot(m.x - this.seat.x, m.z - this.seat.z) > 3) this.wake();
    this.seat.hp = this.fight.hp;
  }

  /** Use the gift in hand. False when it cannot be used here and now. */
  use(aim: { x: number; y: number; z: number }): boolean {
    const g = this.ready,
      m = this.me;
    if (g < 0 || this.rest[g] > 0 || (this.fight.down && g !== 6) || (borne(m.mode) && !GIFTS[g].riding) || !this.act(g, aim)) return false;
    this.rest[g] = GIFTS[g].rest;
    this.realm.cast(m.slot, g);
    return true;
  }
  private act(g: number, aim: { x: number; y: number; z: number }): boolean {
    const m = this.me;
    switch (g) {
      case 2:
        return m.paint();
      case 3:
        if (m.mode === 'flat' || m.flip || m.small) return false;
        m.launch(20);
        m.stamina = m.most;
        m.tired = false;
        return true;
      case 4:
        if (m.mode !== 'walk' || !m.grounded || m.flip || m.small) return false;
        this.spirit = { x: m.x, y: m.y + 0.6, z: m.z, face: m.face, left: ASTRAL };
        this.seat = { x: m.x, z: m.z, hp: this.fight.hp };
        this.touched.clear();
        return true;
      case 6: {
        const p = this.trail[0];
        if (!p) return false;
        m.put(p.x, p.y + 0.05, p.z);
        m.grounded = false;
        m.mode = 'air';
        this.fight.recall(p.hp);
        this.trail.length = 0;
        return true;
      }
      case 7: {
        const p = this.foldSpot(aim);
        if (!p || m.mode === 'flat') return false;
        m.put(p.x, p.y, p.z);
        return true;
      }
      case 8:
        return m.setStone();
      case 9:
        if (m.flip || m.small || m.mode === 'flat' || m.mode === 'swim') return false;
        m.upend(2.2);
        for (const f of this.realm.camps.foes) if (!f.down && Math.hypot(f.x - m.x, f.z - m.z) < REACHES[9]) this.realm.wound(f.id, m.slot, 2);
        return true;
      case 10:
        if (m.mode === 'flat') return false;
        if (m.great > 0) {
          m.great = 0;
          m.small = true;
          if (m.mode === 'glide') m.mode = 'air';
        } else if (m.small) {
          if (m.cramped()) return false;
          m.small = false;
        } else m.great = 10;
        return true;
      case 13: {
        const p = this.foldSpot(aim, REACHES[13]);
        if (!p || m.mode === 'flat' || m.flip || m.small) return false;
        const dx = p.x - m.x,
          dz = p.z - m.z,
          t = Math.max(0.35, Math.hypot(dx, dz) / 30);
        // thrown so that the arc ends there
        m.launch((p.y + 0.4 - m.y) / t + 11 * t);
        m.dash = { x: dx / t, z: dz / t, t };
        m.face = Math.atan2(dx, dz);
        return true;
      }
      case 14:
        m.veil = 6;
        return true;
      case 15:
        if (m.mode === 'flat' || m.mode === 'swim' || m.flip || m.small) return false;
        if (m.grounded) m.launch(11);
        this.slam = 1;
        return true;
      case 16: {
        if (!this.fight.able) return false;
        const dx = Math.sin(m.face),
          dz = Math.cos(m.face);
        m.dash = { x: dx * 46, z: dz * 46, t: 0.26 };
        m.ghost = Math.max(m.ghost, 0.5);
        for (const f of this.realm.camps.foes) {
          const u = (f.x - m.x) * dx + (f.z - m.z) * dz;
          if (!f.down && u > -0.5 && u < REACHES[16] + 1 && Math.abs((f.x - m.x) * dz - (f.z - m.z) * dx) < 1.8) this.realm.wound(f.id, m.slot, 3);
        }
        return true;
      }
      case 17:
        this.fight.shield = 3;
        this.fight.shieldT = 12;
        return true;
      case 18:
        this.fight.twice = 8;
        return true;
      case 19:
      case 22:
        for (const f of this.realm.camps.foes) if (!f.down && Math.hypot(f.x - m.x, f.z - m.z) < REACHES[g]) this.realm.unguard(f.id, g === 22 ? 4 : 0);
        return true;
      case 20:
        for (let i = 0; i < 8; i++) this.fight.shots.push(loose(BOW, 8, m.x, m.y + 1.2, m.z, Math.sin(m.face + i * 0.785), 0, Math.cos(m.face + i * 0.785)));
        return true;
      case 21:
        m.feather = 9;
        return true;
      default:
        return true;
    }
  }
  private weigh(): void {
    const m = this.me;
    if (!this.slam) return;
    if (m.mode !== 'air' && !m.grounded) this.slam = 0;
    else if (this.slam === 1 && m.vy < 2) {
      m.vy = -30;
      this.slam = 2;
    } else if (this.slam === 2 && m.grounded) {
      this.slam = 0;
      this.fell = true;
      for (const f of this.realm.camps.foes) if (!f.down && Math.hypot(f.x - m.x, f.z - m.z) < REACHES[15]) this.realm.wound(f.id, m.slot, 4);
    }
  }
  /** Where a fold would set you down: what you look at, or the last good ground before it. */
  foldSpot(aim: { x: number; y: number; z: number }, far = REACHES[7]): { x: number; y: number; z: number } | null {
    const m = this.me,
      l = Math.hypot(aim.x, aim.z);
    if (l < 0.05) return null;
    let good: { x: number; y: number; z: number } | null = null;
    for (let d = 3; d <= far; d += 0.75) {
      const x = m.x + (aim.x / l) * d,
        z = m.z + (aim.z / l) * d,
        g = ground(x, z),
        sight = m.y + 1.7 + (aim.y / l) * d;
      if (Math.hypot(x, z) > WORLD_R || this.realm.ascentAt(x, z) || (this.realm.veiled && Math.hypot(x - MIST.x, z - MIST.z) < MIST.r)) break;
      let y = g;
      for (const s of this.realm.near(x, z)) if (outside(s, x, z, this.n) < 0.4) y = Math.max(y, s.y1);
      if (y > g + 0.1 ? sight > y - 3 : g > SEA && steep(x, z).ny > 0.72) good = { x, y, z };
      if (sight < y) break;
    }
    return good;
  }

  /** A gift was used, by me or a friend, at this place: what it does to me. */
  heard(who: number, g: number, x: number, z: number): void {
    const m = this.me;
    if (g === 23 && (who === m.slot || Math.hypot(x - m.x, z - m.z) < REACHES[23])) this.fight.stay = 7;
    if (g !== 11 || (who !== m.slot && Math.hypot(x - m.x, z - m.z) > REACHES[11])) return;
    this.fight.recall(this.fight.most);
    m.stamina = m.most;
    m.tired = false;
  }
}
