import { ASCENT_SITES, SEA, TOWNS, ground } from './Land';
import { BEATS, type Beat, type Spot } from './Missions';
import type { Rank } from './Sites';
import type { Realm } from './Realm';
import type { Explorer, Friend } from './Explorer';
import { FOLK } from './Towns';
import { WYRMS } from './Wyrms';

export * from './Missions';

/** The mist round the lost city. */
export const MIST = { x: TOWNS[7].x, z: TOWNS[7].z, r: TOWNS[7].r + 24 };

/** Bands that stand only while the story needs them. */
export const BANDS: { beat: number; name: string; x: number; z: number; who: Rank[] }[] = BEATS.flatMap((b, beat) => (b.act === 'fight' ? [{ beat, name: b.goal, x: b.spots[0].x, z: b.spots[0].z, who: b.foes ?? [0] }] : []));
/** The rings: how they stand at first, and as they stood that night, in eighths of a turn. (Each needs its own number of turns.) */
export const RINGS = { from: [3, 3, 1], to: [6, 1, 3] };
/** How long a sluice wheel turns by itself, alone and with friends; and how long the sighting stone's picture stays when alone. */
export const TURNING = [11, 2.5],
  SIGHT = 22;

const at = (town: number, x: number, z: number, up = 0): Spot => ({ x: TOWNS[town].x + x, y: ground(TOWNS[town].x + x, TOWNS[town].z + z) + up, z: TOWNS[town].z + z });
/** How fast an old man walks. */
export const AMBLE = 1.35;
/** Where a word that got away is blowing: two go round the square, and two round the fields outside. */
export function driftAt(i: number, t: number): Spot {
  const out = i > 1 ? 49 : 10.5,
    a = ((i % 2 ? -5.5 : 5.5) * t) / out + i * 1.9,
    r = out + 2.5 * Math.sin(t * 0.7 + i * 2);
  return at(6, Math.cos(a) * r, Math.sin(a) * r, 1.3 + 0.5 * Math.sin(t * 1.9 + i));
}
/** The rider's speed: more than a stag, more than an idle motorbike, less than one that sprints. And how far it leaps ahead. */
const PACE = 23,
  LEAP = 45;
/** Where the grey coat rides at this moment: round and round the star hill, faster than any stag. */
export function quarryAt(t: number, ahead = 0): { x: number; z: number; face: number } {
  const p = (s: number) => {
      const a = (s * PACE + ahead) / 88,
        r = 88 + 12 * Math.sin(s * 0.6);
      return { x: TOWNS[5].x + Math.cos(a) * r, z: TOWNS[5].z + Math.sin(a) * r };
    },
    a = p(t),
    b = p(t + 0.05);
  return { ...a, face: Math.atan2(b.x - a.x, b.z - a.z) };
}

const TOGETHER = 150;
/** What one player does in the story. */
export class JourneyRun {
  constructor(
    private realm: Realm,
    private me: Explorer
  ) {}
  /** What there is to do now. */
  get beat(): Beat | null {
    return BEATS[this.realm.beat] ?? null;
  }
  private by(p: Spot, reach: number): boolean {
    return Math.hypot(p.x - this.me.x, p.z - this.me.z) < reach && Math.abs(p.y - this.me.y) < 3;
  }
  /** Friends near enough to share this with (no part of it is wider than 100 m). Nothing waits for the others. */
  get company(): Friend[] {
    return this.me.friends.filter((f) => this.beside(f));
  }
  private beside(f: Friend): boolean {
    return !f.away && Math.hypot(f.x - this.me.x, f.z - this.me.z) < TOGETHER;
  }
  private get many(): number {
    for (const f of this.me.friends) if (this.beside(f)) return 1;
    return 0;
  }
  /** Which place E would act on now, or −1. */
  get near(): number {
    const b = this.beat;
    if (!b || !['order', 'align', 'choose', 'pick'].includes(b.act) || this.me.mode === 'ride' || this.me.mode === 'carpet') return -1;
    const n = b.spots.findIndex((p, i) => this.by(p, 2.6) && !(b.act === 'align' && i === 3) && !(b.act === 'order' && this.realm.hasBit(i)));
    return n;
  }
  /** The next place to go: the first not found, or the nearest where any will do. */
  get next(): number {
    const b = this.beat;
    if (!b || !b.spots.length) return -1;
    if (b.act === 'follow' || b.act === 'walk') return b.spots.findIndex((_, i) => !this.realm.hasBit(i));
    if (b.act === 'race') return b.spots.findIndex((_, i) => !this.realm.hasBit(i));
    if (b.act === 'carry' && !this.laden) return 0;
    let best = -1,
      far = Infinity;
    b.spots.forEach((_, i) => {
      if (b.act === 'carry' && (!i || this.realm.hasBit(i))) return;
      if (this.realm.hasBit(i) && ['gather', 'order', 'catch', 'listen'].includes(b.act)) return;
      if ((b.act === 'hold' && this.turning(i)) || (b.act === 'align' && i === 3)) return;
      const p = this.place(i);
      const d = Math.hypot(p.x - this.me.x, p.z - this.me.z);
      if (d < far) (far = d), (best = i);
    });
    return best;
  }
  /** Where the `i`th thing of this part is just now. */
  place(i: number): Spot {
    const b = this.beat!;
    if (b.act === 'catch') return driftAt(i, this.realm.beatTime);
    if (b.act === 'pursue') return { ...this.quarry(), y: this.me.y };
    return b.act === 'walk' ? this.elder()! : b.spots[i];
  }
  /** With friends, the feather goes from one to the next, and so does a race: whoever had the last must let another. */
  get turns(): boolean {
    const b = this.beat,
      n = this.next;
    return (b?.look === 'feather' || b?.act === 'race') && this.many > 0 && n > 0 && this.realm.teller(n - 1) === this.me.slot;
  }
  /** Where the story would have you go. Nothing, once you must find it by ear. */
  get mark(): { x: number; y?: number; z: number } | null {
    const b = this.beat;
    if (!b) return null;
    if (b.act === 'talk') return FOLK[b.who!];
    if (b.act === 'light') return ASCENT_SITES[b.which!];
    if (b.act === 'wyrm') return WYRMS[b.which!];
    const town = TOWNS[b.chapter];
    if (b.act === 'listen') return Math.hypot(town.x - this.me.x, town.z - this.me.z) > town.r ? town : null;
    if (b.act === 'walk') return this.elder();
    // (the next bird must be heard, not pointed at)
    if (b.act === 'order' && b.spots.some((p) => Math.hypot(p.x - this.me.x, p.z - this.me.z) < 30)) return null;
    // (nor is the right one of three)
    if (b.act === 'pick' && b.spots.some((p) => Math.hypot(p.x - this.me.x, p.z - this.me.z) < 14)) return null;
    // the picture first, then the rings that make it
    if (b.act === 'align') return this.realm.lasts(3, SIGHT) && this.next !== 3 ? this.place(this.next) : b.spots[3];
    return this.next < 0 ? null : this.place(this.next);
  }
  /** The hidden singer you can hear: how far off, and whether above you. With friends each hears only some: tell them. */
  get heard(): { far: number; above: boolean } | null {
    const b = this.beat;
    if (b?.act !== 'listen') return null;
    const { x, y, z, slot } = this.me,
      friends = this.company,
      rank = friends.filter((f) => (f.slot ?? 9) < slot).length;
    let best: { far: number; above: boolean } | null = null;
    b.spots.forEach((p, i) => {
      const far = Math.hypot(p.x - x, p.y - y, p.z - z);
      if (!this.realm.hasBit(i) && i % (friends.length + 1) === rank && far < 80 && far < (best?.far ?? 1e9)) best = { far, above: p.y - y > 3 };
    });
    return best;
  }
  /** With friends, nobody can catch or carry more than their share. */
  get full(): boolean {
    const b = this.beat;
    if (b?.act !== 'catch' && b?.act !== 'carry') return false;
    const all = b.spots.length - +(b.act === 'carry');
    return b.spots.filter((_, i) => this.realm.hasBit(i) && this.realm.teller(i) === this.me.slot).length >= Math.ceil(all / (this.company.length + 1));
  }
  /** 'carry': what is in my hands is spent at this moment, in this part. Each carries their own. */
  private load = { beat: -1, till: 0 };
  /** Seconds left of what I carry, or 0. */
  get laden(): number {
    return this.load.beat === this.realm.beat ? Math.max(0, this.load.till - this.realm.clock) : 0;
  }
  /** 'race': seconds to the next gate, or 0 before the first. */
  get left(): number {
    const b = this.beat;
    return b?.act === 'race' && this.realm.hasBit(0) ? Math.max(0, this.lasting - this.realm.since(0)) : 0;
  }
  /** 'pick': what is written on the one before me. With friends, each can read only some: tell them. */
  get sign(): string {
    const b = this.beat;
    if (b?.act !== 'pick') return '';
    const i = b.spots.findIndex((p) => this.by(p, 4)),
      friends = this.company,
      rank = friends.filter((f) => (f.slot ?? 9) < this.me.slot).length;
    return i < 0 ? '' : i % (friends.length + 1) === rank ? b.tells![i] : 'You cannot make this one out. One of the others can.';
  }
  /** 'pick': not again just yet, after a wrong one. */
  private sulk = 0;
  /** What just went wrong, for whoever tells the player; read once. */
  slip: '' | 'late' | 'spent' = '';
  /** The old man out walking: he goes from place to place, and stands at each until someone comes. Worked out from shared
   * marks, so friends see him in the same spot. */
  elder(): (Spot & { face: number; going: boolean }) | null {
    const b = this.beat;
    if (b?.act !== 'walk') return null;
    const home = b.spots[b.spots.length - 1],
      n = this.next < 0 ? b.spots.length : this.next,
      to = n ? b.spots[n - 1] : home,
      from = n > 1 ? b.spots[n - 2] : home,
      long = Math.hypot(to.x - from.x, to.z - from.z),
      gone = n ? Math.min(long, this.realm.since(n - 1) * AMBLE) : 0,
      k = long ? gone / long : 0,
      x = from.x + (to.x - from.x) * k,
      z = from.z + (to.z - from.z) * k;
    return { x, y: ground(x, z), z, face: Math.atan2(to.x - from.x, to.z - from.z), going: gone < long };
  }
  /** Whether the sighting stone's picture can be seen. With friends, only by whoever stands on it: they must say it aloud. */
  get sight(): boolean {
    const b = this.beat;
    return b?.act === 'align' && (this.many ? this.by(b.spots[3], 2.2) : this.realm.lasts(3, SIGHT));
  }
  /** Where the rider in the coat is now, `soon` seconds from now: worked out from shared marks, so friends see the same. */
  quarry(soon = 0): { x: number; z: number; face: number } {
    const r = this.realm;
    let ahead = 0;
    for (let i = 0; i < 2; i++) if (r.hasBit(i)) ahead += LEAP * (1 - Math.exp(-r.since(i) / 1.2));
    return quarryAt(r.beatTime + soon, ahead);
  }
  private get lasting(): number {
    return (this.beat?.secs ?? TURNING)[this.many];
  }
  turning(i: number): boolean {
    return this.realm.lasts(i, this.lasting);
  }
  /** 'hold': how many are going, and for how many more seconds until the first stops. */
  get going(): { n: number; secs: number } | null {
    const b = this.beat,
      on = b?.act === 'hold' ? b.spots.map((_, i) => i).filter((i) => this.turning(i)) : [];
    return on.length ? { n: on.length, secs: Math.ceil(Math.min(...on.map((i) => this.lasting - this.realm.since(i)))) } : null;
  }
  update(): void {
    const r = this.realm,
      b = this.beat;
    if (!b) return;
    switch (b.act) {
      case 'reach':
        // (at the book, both feet on the stair: the view from there is filmed)
        if (b.look === 'book' ? this.me.grounded && this.by(b.spots[0], 1.8) : this.by(b.spots[0], b.spots[0].y === SEA ? 4 : 5)) r.nextBeat();
        return;
      case 'follow': {
        const n = this.next;
        if (n >= 0 && !this.turns && this.by(b.spots[n], b.look === 'feather' ? 2.6 : 4.5)) r.giveBit(n, this.me.slot);
        break;
      }
      case 'catch':
        if (!this.full) b.spots.forEach((_, i) => !r.hasBit(i) && this.by(this.place(i), 2.2) && r.giveBit(i, this.me.slot));
        break;
      case 'walk': {
        const e = this.elder()!,
          n = this.next,
          all = [this.me, ...this.company],
          by = (p: Spot, reach: number) => all.filter((o) => Math.hypot(p.x - o.x, p.z - o.z) < reach && Math.abs(p.y - o.y) < 3),
          beside = by(e, 3.2);
        if (e.going || !beside.length) return;
        if (n < 0) return r.nextBeat();
        // with friends, one is beside him and another holds the lamp where he is to go
        if (this.many && !by(b.spots[n], 4).some((o) => beside.some((s) => s !== o))) return;
        r.touchBit(n);
        r.giveBit(n, this.me.slot);
        return;
      }
      case 'listen':
      case 'gather':
        b.spots.forEach((p, i) => !r.hasBit(i) && this.by(p, 2.8) && r.giveBit(i, this.me.slot));
        break;
      case 'hold':
        b.spots.forEach((p, i) => this.by(p, 2.6) && r.touchBit(i));
        if (b.spots.every((_, i) => this.turning(i))) r.nextBeat();
        return;
      case 'align':
        if (this.by(b.spots[3], 2.2)) r.touchBit(3);
        if (RINGS.to.every((v, i) => (RINGS.from[i] + r.ring(i)) % 8 === v)) r.nextBeat();
        return;
      case 'pursue': {
        // each time you catch up, a piece of the coat comes away and it leaps ahead: three times
        const q = this.quarry(),
          n = b.spots.findIndex((_, i) => !r.hasBit(i));
        if (n < 0 || (n > 0 && r.lasts(n - 1, 3)) || Math.hypot(q.x - this.me.x, q.z - this.me.z) > 5 || Math.abs(ground(q.x, q.z) - this.me.y) > 5) break;
        r.touchBit(n);
        r.giveBit(n, this.me.slot);
        break;
      }
      case 'light':
        if (r.lit(b.which!)) r.nextBeat();
        return;
      case 'wyrm':
        if (r.ally(b.which!)) r.nextBeat();
        return;
      case 'race': {
        const n = this.next;
        if (n > 0 && r.since(0) > this.lasting) {
          r.afresh();
          this.slip = 'late';
          return;
        }
        if (n < 0 || this.turns || !this.by(b.spots[n], 5)) break;
        r.touchBit(0);
        r.giveBit(n, this.me.slot);
        break;
      }
      case 'carry': {
        const had = this.load.beat === r.beat && this.load.till > 0;
        if (had && !this.laden) {
          this.load.till = 0;
          this.slip = 'spent';
        }
        if (this.by(b.spots[0], 2.8) && !this.full) this.load = { beat: r.beat, till: r.clock + this.lasting };
        else if (this.laden) {
          const i = b.spots.findIndex((p, k) => k > 0 && !r.hasBit(k) && this.by(p, 2.8));
          if (i > 0) {
            r.giveBit(i, this.me.slot);
            this.load.till = 0;
          }
        }
        if (b.spots.every((_, i) => !i || r.hasBit(i))) r.nextBeat();
        return;
      }
      case 'fight':
        if (r.camps.band(r.beat)) r.nextBeat();
        return;
      case 'order':
      case 'choose':
      case 'pick':
      case 'talk':
        break;
    }
    if (b.act !== 'talk' && b.act !== 'choose' && b.act !== 'pick' && b.spots.every((_, i) => r.hasBit(i))) r.nextBeat();
  }
  /** E. 'yes', 'no' (wrong bird), 'turns' (a friend must wake the next one), or null: nothing here. */
  act(): 'yes' | 'no' | 'turns' | null {
    const n = this.near,
      r = this.realm,
      b = this.beat;
    if (n < 0 || !b) return null;
    if (b.act === 'align') r.turnRing(n);
    else if (b.act === 'choose') r.choose(n);
    else if (b.act === 'pick') {
      if (r.clock < this.sulk) return 'no';
      if (n !== b.which) {
        this.sulk = r.clock + 4;
        return 'no';
      }
      r.nextBeat();
    }
    else {
      // With friends, nobody wakes two birds running.
      if (this.many && n > 0 && r.hasBit(n - 1) && r.teller(n - 1) === this.me.slot) return 'turns';
      if (n > 0 && !r.hasBit(n - 1)) {
        r.afresh();
        return 'no';
      }
      r.giveBit(n, this.me.slot);
    }
    return 'yes';
  }
}

/** Whether any part of the mission you are on is about this person: then they have no wish of their own to call out. */
export const concerns = (b: Beat | null, who: number): boolean =>
  !!b && BEATS.some((p) => p.mission === b.mission && (p.who === who || p.spots.some((s) => Math.hypot(s.x - FOLK[who].x, s.z - FOLK[who].z) < 12)));
