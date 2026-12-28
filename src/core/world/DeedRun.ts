import { CAMPS } from './Sites';
import { CHAMPIONS, DEEDS, RIDDLES, Deer, truth } from './Deeds';
import type { Explorer } from './Explorer';
import type { Fight } from './Fight';
import type { Realm } from './Realm';
import { company, mine } from './Team';
import { wrap } from './Globe';

/** Which weapon or gift a quest gives: gifts are 12–23, arms from 1. */
export const prize = (deed: number): { gift: number } | { arm: number } => {
  const { dim } = DEEDS[deed],
    i = deed % 4;
  return i ? { arm: dim * 3 + i } : { gift: 12 + dim };
};

/** The quest under way, from where one player stands. What they do counts for everyone. */
export class DeedRun {
  /** Seconds a stone has listened to me. */
  private song = 0;
  private wrong = 0;
  /** The golden deer, while hers is the quest under way. */
  quarry: Deer | null = null;
  private hunted = 0;
  /** What a friend must do before this goes on, for one frame; or ''. */
  asks = '';
  /** After an answer: why it was right, or a hint. */
  lesson = '';
  constructor(
    private realm: Realm,
    private me: Explorer,
    private fight: Fight
  ) {}

  /** The quest stone within reach that could be begun now, or −1. */
  near(): number {
    if (!this.me.grounded || this.realm.deed >= 0) return -1;
    return DEEDS.findIndex((d, i) => !this.realm.deedDone(i) && this.realm.begins(i) && Math.hypot(d.x - this.me.x, d.z - this.me.z) < 3);
  }
  /** The quest whose stone I stand at while another is under way, or −1. */
  waits(): number {
    const now = this.realm.deed;
    return now < 0 ? -1 : DEEDS.findIndex((d, i) => i !== now && !this.realm.deedDone(i) && this.realm.begins(i) && Math.hypot(d.x - this.me.x, d.z - this.me.z) < 3);
  }
  /** The next place that matters: a ring or a question goes in order; otherwise the nearest not yet found.
   * With friends, each hears only some of what is hidden. */
  next(): number {
    const d = DEEDS[this.realm.deed];
    if (!d) return -1;
    let best = -1,
      near = Infinity;
    for (let i = 0; i < d.spots.length; i++) {
      if (this.realm.hasPiece(i)) continue;
      if (d.kind === 'rings' || d.kind === 'riddle') return i;
      if (d.kind === 'relics' && !mine(this.me, i)) continue;
      const far = Math.hypot(d.spots[i].x - this.me.x, d.spots[i].z - this.me.z);
      if (far < near) (near = far), (best = i);
    }
    return best;
  }
  /** `tune`: what I am playing, or −1. */
  update(dt: number, tune: number): void {
    const r = this.realm,
      id = r.deed,
      m = this.me;
    this.asks = '';
    this.wrong = Math.max(0, this.wrong - dt);
    const run = id < 0 || DEEDS[id].kind !== 'chase' ? 0 : r.begun;
    if (run !== this.hunted) (this.hunted = run), (this.quarry = run ? new Deer(DEEDS[id]) : null);
    if (id < 0) return void (this.song = 0);
    const d = DEEDS[id];
    if (d.limit && r.deedTime > d.limit) return r.dropDeed();
    const with_ = company(m);
    /** Take one, if it is my turn. */
    const take = (i: number): void => {
      if (with_.length && r.tookLast(m.slot, r.deedSince)) return void (this.asks = 'You had the last one. Your friend must take this one.');
      r.givePiece(i);
      r.take(m.slot);
    };
    const at = (i: number, reach: number) => Math.hypot(d.spots[i].x - m.x, d.spots[i].y - m.y - 0.9, d.spots[i].z - m.z) < reach;
    switch (d.kind) {
      case 'champion':
        if (r.camps.cleared(CAMPS.length + CHAMPIONS.findIndex((c) => c.deed === id))) r.winDeed();
        return;
      case 'chase': {
        const p = this.quarry!;
        this.near_.length = 1;
        this.near_[0] = m;
        for (const f of m.friends) this.near_.push({ x: wrap(f.x), z: wrap(f.z) }); // (she is in the homeland, wherever I am)
        p.step(dt, this.near_);
        if (Math.hypot(p.x - m.x, p.z - m.z) < 2.5 && Math.abs(r.floor(p.x, p.z) - m.y) < 3) {
          if (!with_.length || with_.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 15)) r.winDeed();
          else this.asks = 'She slips past you. Your friend must be close to her too.';
        }
        return;
      }
      case 'rings': {
        const n = this.next();
        if (n >= 0 && at(n, m.mode === 'ride' ? 3.6 : 3)) take(n);
        break;
      }
      case 'relics':
        d.spots.forEach((_, i) => !r.hasPiece(i) && at(i, 2.4) && r.givePiece(i));
        break;
      case 'song': {
        const n = this.next();
        const plays = n >= 0 && tune >= 0 && at(n, 5),
          two = !with_.length || with_.some((f) => (f.tune ?? -1) >= 0 && Math.hypot(f.x - d.spots[n].x, f.z - d.spots[n].z) < 7);
        if (plays && !two) this.asks = 'It listens only to two. Your friend must play here too.';
        this.song = plays && two ? this.song + dt : 0;
        if (this.song > 3.5) {
          this.song = 0;
          r.givePiece(n);
        }
        break;
      }
      case 'targets':
        d.spots.forEach((s, i) => {
          if (r.hasPiece(i)) return;
          const hit = this.fight.shots.some((q) => Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 1.5),
            cut = this.fight.biting && Math.hypot(m.x - s.x, m.z - s.z) < 2.8 && Math.abs(m.y + 1.4 - s.y) < 1.9;
          if (hit || cut) take(i);
        });
    }
    if (d.kind !== 'riddle' && d.spots.every((_, i) => r.hasPiece(i))) r.winDeed();
  }
  private near_: { x: number; z: number }[] = [];
  /** Just after a wrong answer. */
  get sulking(): boolean {
    return this.wrong > 0;
  }
  get heard(): number {
    return this.song / 3.5;
  }
  /** The question now, and its three answers as the lamps hold them. With friends, one has the question and the
   * others the answers: what is not mine is left empty. */
  question(): { ask: string; answers: string[] } | null {
    const id = this.realm.deed,
      d = DEEDS[id];
    if (d?.kind !== 'riddle') return null;
    const n = this.next();
    if (n < 0) return null;
    const [ask, ...a] = RIDDLES[d.dim][n],
      t = truth(id, n),
      alone = !company(this.me).length,
      reads = mine(this.me, n);
    return { ask: alone || reads ? ask : '', answers: alone || !reads ? [0, 1, 2].map((i) => a[(i - t + 3) % 3]) : [] };
  }
  /** Which of a riddle's lamps I stand by, or −1. */
  lamp(): number {
    const d = DEEDS[this.realm.deed];
    return d?.kind !== 'riddle' || this.wrong || this.next() < 0 ? -1 : d.spots.findIndex((s) => Math.hypot(s.x - this.me.x, s.z - this.me.z) < 2.6);
  }
  /** Say an answer at the lamp you stand by: 1 right, 0 wrong, −1 not at a lamp. */
  answer(): number {
    const id = this.realm.deed,
      i = this.lamp(),
      n = this.next();
    if (i < 0) return -1;
    this.lesson = RIDDLES[DEEDS[id].dim][n][i === truth(id, n) ? 4 : 5];
    if (i !== truth(id, n)) {
      this.wrong = 2.5;
      return 0;
    }
    this.realm.givePiece(n);
    if (n === 2) this.realm.winDeed();
    return 1;
  }
}
