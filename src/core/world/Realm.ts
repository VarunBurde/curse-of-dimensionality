import { WONDERS, wonderSolids } from './Countries';
import { ASCENT_SITES, TOWNS, WORLD_R, ground } from './Land';
import { BEATS, COUNTRY_OF_CLIMB, MISSIONS, PER_TOWN, REVEAL, WOKEN, arrival, countryOf, fromOld } from './Journey';
import {
  BALLS, BLOW, BLUE, BLUE_PACE, BUDS, CREASES, FERRY, HUM_FOR, HUM_REST, COILS, DRUMS, PER_DRUM, PILLARS, RUNGS_PER, sounding, STILL_FOR, STEPS, STONE, STONES, STONE_H, buildAscents, ferryAt, isOpen, paperAt, pillarY, plates, rung, serpentAt, sliceR, type Ascent,
} from './Ascents';
import { QUESTS, SEEDS, townSolids, FOLK } from './Towns';
import type { Solid } from './Solid';
import { ISLET, isletSolids } from './Islet';
import { CHAMPIONS, DEEDS } from './Deeds';
import { CAMPS, Camps, LAIR, TENTS, FOES, OPEN_FOR, PER_FOE, STAMINA_OF } from './Camps';
import { WITH_FRIENDS, WYRMS } from './Wyrms';
import { Quarry } from './Quarry';
import { STALLS } from './Larder';
import { raiseRamps } from './Ramps';
import { openLane } from './Lane';
import { WAYMARKS, gatherWaymarks } from './Waymarks';
import { RING_AT, foundIn } from './Found';
import { RINGS, STONES as RING_STONES } from './Rings';
import { HALF, beside } from './Globe';

/**
 * What every friend shares of the world: a clock, and a row of marks that only ever grow. (A lamp lit, a drum
 * struck at a time, a bud turned once more.) Growing marks merge in any order, so no message can undo another.
 */
/** How many lasting powers there are: two for each dimension, and one for each town. */
export const POWERS = 24 + TOWNS.length;
const DRUM = 12,
  STILL = DRUM + DRUMS,
  BUD = STILL + 1,
  QUEST = BUD + BUDS,
  SPOT = QUEST + QUESTS.length * 2,
  MOST = 5,
  SEED = SPOT + QUESTS.length * MOST;
const HUM = SEED + SEEDS.length,
  BREATH = HUM + 3,
  // for each doubt: what each player has dealt it, and when it was last left open
  FOE = BREATH + 1;
// …and when each player last used each lasting gift
const CAST = FOE + FOES.length * PER_FOE;
// The quest under way (a number that grows with each one begun), when it began, the last one given up, what has been
// found in it (each spot remembers the quest's number), and every quest ever done.
const NOW = CAST + 3 * POWERS,
  SINCE = NOW + 1,
  OVER = NOW + 2,
  PIECE = NOW + 3,
  DONE = PIECE + 8;
// The long story: how far it is, when this part began, the try, what has been found in it, three rings, the answer given;
// and which towns have been visited.
const BEAT = DONE + DEEDS.length,
  BEGUN = BEAT + 1,
  TRY = BEAT + 2,
  BIT = BEAT + 3,
  RING = BIT + 8,
  // (wheels and pictures that run for a while, by when they were last set going)
  GOING = RING + 3,
  ANSWERED = GOING + 4,
  VISIT = ANSWERED + 1;
// …and the lamps of the wonders.
const LAMP = VISIT + TOWNS.length;
// …and, for each camp called back to its fire, how much strength that has added in all, in tenths. Not saved.
const RALLY = LAMP + WONDERS.length;
// …and, for each champion, band and wyrm, all the harm it had taken when it last got its breath back.
const MEND = RALLY + CAMPS.length;
// …and when each player last struck a drum.
const PALM = MEND + LAIR + WYRMS.length - CAMPS.length;
// …and when each player last held 5D's wheel.
const HELD = PALM + 3;
// …and when each player last took one of a quest's things.
const TOOK = HELD + 3;
// …and which wyrms have given their word.
const WORD = TOOK + 3;
// …and which places of the outland have been found.
const FOUND = WORD + WYRMS.length;
// …and which stone rings are whole.
const STOOD = FOUND + WAYMARKS.length;
export const MARKS = STOOD + RINGS.length;
/** The most each mark can honestly be. Whatever a friend sends beyond that is not believed: a story step of a billion
 * would be saved, and read back as none. */
const HIGHEST = Array.from({ length: MARKS }, (_, i) =>
  i < DRUM || (i >= SEED && i < HUM) || (i >= DONE && i < BEAT) || (i >= VISIT && i < RALLY) || i >= WORD ? 1 : i >= QUEST && i < SPOT && (i - QUEST) % 2 === 0 ? 3 : i === BEAT ? BEATS.length : i === ANSWERED ? 2 : 1e9
);
/** What the first saves held of each list. Anything since is kept after them, so old saves still read. */
const OLD = { quests: 6, seeds: 21, camps: 6 };
/** Seconds before the wheel can be stilled again. */
const STILL_REST = 7;

export type Told =
  | { kind: 'lit'; dim: number }
  | { kind: 'spot'; quest: number }
  | { kind: 'quest'; quest: number; stage: number }
  | { kind: 'late'; quest: number }
  | { kind: 'seed' }
  | { kind: 'wonder'; n: number }
  | { kind: 'rally'; camp: number }
  | { kind: 'ally'; n: number }
  /** A place of the outland, by its number among the waymarks. */
  | { kind: 'place'; n: number }
  | { kind: 'ring'; n: number }
  | { kind: 'piece'; n: number }
  /** `last`: what was found in the very moment that ended the part before. */
  | { kind: 'beat'; beat: number; last?: number }
  | { kind: 'bit'; n: number }
  | { kind: 'deed'; deed: number; stage: 'begun' | 'won' | 'lost' }
  | { kind: 'cast'; who: number; power: number }
  | { kind: 'drum'; n: number }
  | { kind: 'still' | 'bud' | 'hum' | 'breath' };

export class Realm {
  clock = 1;
  marks: number[] = Array(MARKS).fill(0);
  readonly ascents: Ascent[] = buildAscents();
  readonly towns: Solid[] = [...townSolids(), ...wonderSolids(), ...isletSolids(), ...RING_STONES];
  /** Where a motorbike is thrown past the speed of light. (Their boards are among the towns' solids.) */
  readonly ramps = raiseRamps(this.towns);
  /** Stones set down on the glass spire, by player. */
  readonly stones: Solid[][] = [[], [], []];
  told: Told[] = [];
  /** 5D's own time: it stops while the wheel is stilled. */
  wheel = 0;
  /** …and the blue floors', which runs only then. */
  blue = 0;
  readonly camps = new Camps(this);
  readonly quarry = new Quarry((x, z) => this.built(x, z));
  private near_: Solid[] = [];
  private last: number[] = [...this.marks];

  // ── marks ──────────────────────────────────────────────────────────────
  lit(d: number): boolean {
    return this.marks[d] > 0;
  }
  private readonly isLit = (d: number): boolean => this.marks[d] > 0;
  open(d: number): boolean {
    return isOpen(d, this.isLit) && !this.lost(COUNTRY_OF_CLIMB[d]);
  }
  get lights(): number {
    let n = 0;
    for (let d = 0; d < 12; d++) n += +this.lit(d);
    return n;
  }
  light(d: number): void {
    this.marks[d] = 1;
  }
  strike(d: number, by = 0): void {
    this.marks[DRUM + d] = this.marks[PALM + by] = this.now();
  }
  /** With friends on the hill, nobody strikes twice running. */
  turnTo(by: number): boolean {
    const mine = this.marks[PALM + by];
    return !mine || mine < this.later(PALM, by);
  }
  /** Seconds a drum's stone will go on sounding. */
  sounds(d: number, i: number): number {
    return this.marks[DRUM + d] ? sounding(d, i, this.clock - this.marks[DRUM + d]) : 0;
  }
  /** Seconds since the palms came down on a drum; below 0, not yet or never. */
  struck(d: number): number {
    return this.marks[DRUM + d] ? this.clock - this.marks[DRUM + d] - BLOW : -1;
  }
  /** When either of the other two last did this. */
  private later(first: number, by: number): number {
    return Math.max(this.marks[first + ((by + 1) % 3)], this.marks[first + ((by + 2) % 3)]);
  }
  still(by = 0): boolean {
    if (this.stillRest > 0) return false;
    this.marks[STILL] = this.marks[HELD + by] = this.now();
    return true;
  }
  /** With friends, the things of a quest are taken in turns. */
  take(who: number): void {
    this.marks[TOOK + who] = this.now();
  }
  /** Whether this player took the last one, since a quest began. */
  tookLast(who: number, since: number): boolean {
    return this.marks[TOOK + who] >= since && this.marks[TOOK + who] > this.later(TOOK, who);
  }
  /** Whether it was this player who held the wheel last. */
  heldBy(who: number): boolean {
    return this.marks[HELD + who] > 0 && this.marks[HELD + who] > this.later(HELD, who); // (two at once: neither)
  }
  get stilled(): boolean {
    return this.marks[STILL] > 0 && this.clock - this.marks[STILL] < STILL_FOR;
  }
  /** How far 5D's two wheels have turned, from the host to whoever came later. */
  wheels(): number[] {
    return [Math.round(this.wheel * 10) / 10, Math.round(this.blue * 10) / 10];
  }
  hearWheels(v: number[]): void {
    if (v.length !== 2 || !v.every(Number.isFinite)) return;
    if (Math.abs(v[0] - this.wheel) > 0.25) this.wheel = v[0];
    if (Math.abs(v[1] - this.blue) > 0.25) this.blue = v[1];
  }
  /** Seconds until the wheel can be stilled again. */
  get stillRest(): number {
    return this.marks[STILL] ? Math.max(0, STILL_REST - this.clock + this.marks[STILL]) : 0;
  }
  /** 1D: calm the serpent for everyone but the one who hums. */
  hum(who: number): boolean {
    if (this.marks[HUM + who] && this.clock - this.marks[HUM + who] < HUM_REST) return false;
    this.marks[HUM + who] = this.now();
    return true;
  }
  calmFor(who: number): boolean {
    for (let i = 0; i < 3; i++) if (i !== who && this.marks[HUM + i] && this.clock - this.marks[HUM + i] < HUM_FOR) return true;
    return false;
  }
  /** 11D: how many of the still pillars friends have rested on together. */
  get breaths(): number {
    return this.marks[BREATH];
  }
  breathe(n: number): void {
    this.marks[BREATH] = Math.max(this.marks[BREATH], n);
  }
  /** Whether a wonder's lamp burns. */
  shines(i: number): boolean {
    return this.marks[LAMP + i] > 0;
  }
  shine(i: number): void {
    this.marks[LAMP + i] = 1;
  }
  get wonders(): number {
    let n = 0;
    for (let i = 0; i < WONDERS.length; i++) n += +this.shines(i);
    return n;
  }
  /** What one player has done to it. */
  dealt(foe: number, by: number): number {
    return this.marks[FOE + foe * PER_FOE + by];
  }
  harm(foe: number): number {
    const i = FOE + foe * PER_FOE,
      m = this.marks,
      all = m[i] + m[i + 1] + m[i + 2];
    if (this.camps.foes[foe]?.kind !== 8) return all;
    const most = Math.max(m[i], m[i + 1], m[i + 2]);
    return Math.floor(most + (all - most) * WITH_FRIENDS + 1e-6);
  }
  /** Against a wyrm: whoever is left to it alone (or all three, once it has slept it off) counts as having struck as hard as the
   * hardest hitter, so their blows count in full from here. The host says so, in the marks everyone shares. */
  evenOut(foe: number, slot = -1): void {
    const i = FOE + foe * PER_FOE,
      most = Math.max(this.marks[i], this.marks[i + 1], this.marks[i + 2]);
    for (let s = 0; s < 3; s++) if (slot < 0 || s === slot) this.marks[i + s] = most;
  }
  /** Harm a champion has slept off. */
  mended(camp: number): number {
    return this.marks[MEND + camp - CAMPS.length] ?? 0;
  }
  /** The champion of the quest under way, if there is one, has all its strength again. */
  mend(): void {
    const i = CHAMPIONS.findIndex((c) => c.deed === this.deed),
      f = this.camps.foes.find((o) => o.camp === CAMPS.length + i);
    if (i >= 0 && f && this.camps.hp(f) > 0) this.marks[MEND + i] = this.harm(f.id);
  }
  mendCamp(camp: number, foe: number): void {
    this.marks[MEND + camp - CAMPS.length] = this.harm(foe);
  }
  /** Whether this wyrm has given its word: it troubles nobody now, and comes when it is called. */
  ally(i: number): boolean {
    return this.marks[WORD + i] > 0;
  }
  befriend(i: number): void {
    this.marks[WORD + i] = 1;
  }
  /** The places of the outland that have been found, one bit each: */
  get places(): number {
    let bits = 0;
    for (let i = 0; i < WAYMARKS.length; i++) if (this.marks[FOUND + i] > 0) bits |= 1 << i;
    return bits;
  }
  /** Somebody has come to these, or a save says so. */
  findPlaces(bits: number): void {
    for (let i = 0; i < WAYMARKS.length; i++) if (bits & (1 << i)) this.marks[FOUND + i] = 1;
  }
  /** The stone rings that are whole, one bit each. */
  get whole(): number {
    let bits = 0;
    for (let i = 0; i < RINGS.length; i++) if (this.marks[STOOD + i] > 0) bits |= 1 << i;
    return bits;
  }
  makeWhole(n: number): void {
    this.marks[STOOD + n] = 1;
  }
  /** Places and rings together: what a save keeps as `found`. */
  get finds(): number {
    return this.places | (this.whole << RING_AT);
  }
  /** After load(): what was found before. None of it is told again. */
  loadPlaces(v: unknown): void {
    const bits = foundIn(v);
    this.findPlaces(bits);
    for (let i = 0; i < RINGS.length; i++) if (bits & (1 << (RING_AT + i))) this.makeWhole(i);
    this.last = [...this.marks];
  }
  /** The wyrm that lies before this town, or −1. */
  trouble(town: number): number {
    return WYRMS.findIndex((w, i) => w.town === town && !this.ally(i));
  }
  /** How strong a camp has been in all, in tenths of what it was at first. */
  rallied(camp: number): number {
    return camp < CAMPS.length ? this.marks[RALLY + camp] : 0;
  }
  /** A beaten camp is called back to its fire, stronger for every light that burns. */
  rally(camp: number): void {
    if (this.camps.cleared(camp)) this.marks[RALLY + camp] += 10 + this.lights;
  }
  wound(foe: number, by: number, much: number): void {
    // (never more than is left: it would count against it when it is called back)
    const f = this.camps.foes[foe],
      left = this.camps.hp(f);
    this.marks[FOE + foe * PER_FOE + by] += f.kind === 8 && left ? much : Math.min(much, left);
    if (left) f.mine = !this.camps.hp(f);
  }
  /** Left open for a moment, or for some seconds more. */
  unguard(foe: number, more = 0): void {
    const i = FOE + foe * PER_FOE + 3;
    this.marks[i] = Math.max(this.marks[i], this.now() + more);
  }
  sinceOpen(foe: number): number {
    const at = this.marks[FOE + foe * PER_FOE + 3];
    return at > 0 ? this.clock - at : 99;
  }
  opened(foe: number): boolean {
    const at = this.marks[FOE + foe * PER_FOE + 3];
    return at > 0 && this.clock - at < OPEN_FOR;
  }
  cast(who: number, power: number): void {
    // (two within a tenth of a second still both count)
    const i = CAST + who * POWERS + power;
    this.marks[i] = Math.max(this.now(), this.marks[i] + 0.1);
  }
  // ── the quest under way ────────────────────────────────────────────────
  deedDone(i: number): boolean {
    return this.marks[DONE + i] > 0;
  }
  get deeds(): number {
    let n = 0;
    for (let i = 0; i < DEEDS.length; i++) n += this.marks[DONE + i];
    return n;
  }
  /** Which one, or −1. */
  get deed(): number {
    const v = this.marks[NOW],
      i = (v - 1) % DEEDS.length;
    return v > this.marks[OVER] && !this.deedDone(i) ? i : -1;
  }
  beginDeed(i: number): void {
    this.marks[NOW] = Math.ceil(this.marks[NOW] / DEEDS.length) * DEEDS.length + i + 1;
    this.marks[SINCE] = this.now();
    this.mend();
  }
  /** A number no other try has, or had. */
  get begun(): number {
    return this.marks[NOW];
  }
  get deedSince(): number {
    return this.marks[SINCE];
  }
  get deedTime(): number {
    return this.clock - this.marks[SINCE];
  }
  hasPiece(n: number): boolean {
    return this.marks[PIECE + n] === this.marks[NOW];
  }
  givePiece(n: number): void {
    this.marks[PIECE + n] = this.marks[NOW];
  }
  winDeed(): void {
    if (this.deed >= 0) this.marks[DONE + this.deed] = 1;
  }
  dropDeed(): void {
    if (this.deed >= 0) this.marks[OVER] = this.marks[NOW];
  }
  // ── the long story ─────────────────────────────────────────────────────
  /** Which part of it is under way; BEATS.length once it is all told. */
  get beat(): number {
    return this.marks[BEAT];
  }
  nextBeat(): void {
    this.marks[BEAT] = Math.min(BEATS.length, this.marks[BEAT] + 1);
    this.marks[BEGUN] = this.now();
  }
  get beatTime(): number {
    return this.clock - this.marks[BEGUN];
  }
  /** Whether the mist holds every town the story has not come to. (Off for a bare realm; the open world turns it on.) */
  misty = false;
  /** A country lent for this visit alone, to whoever the journey sends to a climb in it; or −1. */
  lent = -1;
  /** Whether this town and all its country still lie under the mist. A town walked into before there was one stays open. */
  lost(town: number): boolean {
    return this.misty && town !== this.lent && this.gone(town);
  }
  /** …whatever has been lent. */
  gone(town: number): boolean {
    return this.misty && town > (BEATS[this.beat]?.chapter ?? TOWNS.length) && !this.visited(town);
  }
  /** Whether this very place lies under it. (Never out beyond the homeland, nor in the one lane that leads there.) */
  hidden(x: number, z: number): boolean {
    return this.misty && x * x + z * z < WORLD_R * WORLD_R && this.lost(countryOf(x, z)) && !openLane(x, z);
  }
  /** Missions done in a town, of three each. */
  done(town: number): { main: number; side: number } {
    let main = 0,
      side = 0;
    for (let i = town * PER_TOWN; i < (town + 1) * PER_TOWN; i++) if (this.beat >= MISSIONS[i].to) MISSIONS[i].side ? side++ : main++;
    return { main, side };
  }
  get veiled(): boolean {
    return this.beat < REVEAL;
  }
  get woken(): boolean {
    return this.beat >= WOKEN;
  }
  /** Things found carry the number of this part and this try, and in tenths who found them. */
  private get stamp(): number {
    return (this.beat + 1) * 1000 + (this.marks[TRY] % 1000);
  }
  hasBit(i: number): boolean {
    return Math.floor(this.marks[BIT + i] + 0.05) === this.stamp;
  }
  teller(i: number): number {
    return Math.round((this.marks[BIT + i] % 1) * 10);
  }
  giveBit(i: number, who: number): void {
    this.marks[BIT + i] = Math.max(this.marks[BIT + i], Math.round((this.stamp + who / 10) * 10) / 10);
  }
  afresh(): void {
    this.marks[TRY]++;
  }
  /** Set going: a wheel, a picture. */
  touchBit(i: number): void {
    this.marks[GOING + i] = Math.max(this.marks[GOING + i], (this.beat + 1) * 1e6 + this.now());
  }
  /** Seconds since it was set going. */
  since(i: number): number {
    return Math.max(0, this.clock + (this.beat + 1) * 1e6 - this.marks[GOING + i]);
  }
  lasts(i: number, secs: number): boolean {
    return Math.abs(this.clock + (this.beat + 1) * 1e6 - this.marks[GOING + i]) < secs;
  }
  ring(i: number): number {
    return this.marks[RING + i];
  }
  turnRing(i: number): void {
    this.marks[RING + i]++;
  }
  /** 1 or 2, or 0 while nothing has been answered. */
  get answer(): number {
    return this.marks[ANSWERED];
  }
  choose(n: number): void {
    this.marks[ANSWERED] = Math.max(this.marks[ANSWERED], n + 1);
    this.nextBeat();
  }
  visited(town: number): boolean {
    return this.marks[VISIT + town] > 0;
  }
  visit(town: number): void {
    this.marks[VISIT + town] = 1;
  }
  floor(x: number, z: number): number {
    return ground(x, z);
  }
  /** Seconds a branch turned away still holds: more than none only with friends in the tree. */
  linger = 0;
  private sides = Array<number>(BUDS).fill(0);
  private turned = Array<number>(BUDS).fill(-9);
  turnBud(n: number): void {
    this.marks[BUD + n]++;
  }
  budSide(n: number): number {
    return this.marks[BUD + n] % 2;
  }
  seed(i: number): boolean {
    return this.marks[SEED + i] > 0;
  }
  takeSeed(i: number): void {
    this.marks[SEED + i] = 1;
  }
  get seeds(): number {
    let n = 0;
    for (let i = 0; i < SEEDS.length; i++) n += this.marks[SEED + i];
    return n;
  }
  /** 0 not asked, 1 under way, 2 all found (go and say so), 3 done. */
  questStage(q: number): number {
    return this.marks[QUEST + q * 2];
  }
  /** Seconds left, or Infinity. */
  questLeft(q: number): number {
    const limit = QUESTS[q].limit;
    return limit ? limit - (this.clock - this.marks[QUEST + q * 2 + 1]) : Infinity;
  }
  /** When it was asked. */
  questBegun(q: number): number {
    return this.marks[QUEST + q * 2 + 1];
  }
  /** Begin it, or begin it again: things found in an earlier try carry that try's time, so they no longer count. */
  beginQuest(q: number): void {
    this.marks[QUEST + q * 2] = Math.max(1, this.marks[QUEST + q * 2]);
    this.marks[QUEST + q * 2 + 1] = this.now();
  }
  endQuest(q: number): void {
    this.marks[QUEST + q * 2] = 3;
  }
  found(q: number, i: number): boolean {
    const v = this.marks[SPOT + q * MOST + i];
    return v > 0 && (this.questStage(q) > 1 || v === this.marks[QUEST + q * 2 + 1]);
  }
  find(q: number, i: number): void {
    this.marks[SPOT + q * MOST + i] = this.marks[QUEST + q * 2 + 1];
    if (QUESTS[q].spots.every((_, k) => this.found(q, k))) this.marks[QUEST + q * 2] = 2;
  }
  /** Rounded as the network rounds, so a mark reads the same for everyone. */
  private now(): number {
    return Math.round(this.clock * 10) / 10;
  }

  /** What a save keeps: lights, finished quests and seeds. (The 0 is where the story stood before it had missions.) */
  save(): number[] {
    const quests = QUESTS.map((_, q) => +(this.questStage(q) === 3)),
      seeds = this.marks.slice(SEED, HUM),
      camps = CAMPS.map((_, c) => +this.camps.beaten(c));
    return [
      ...this.marks.slice(0, 12), ...quests.slice(0, OLD.quests), ...seeds.slice(0, OLD.seeds), ...camps.slice(0, OLD.camps), ...this.marks.slice(DONE, BEAT),
      ...quests.slice(OLD.quests), ...seeds.slice(OLD.seeds), ...camps.slice(OLD.camps), ...this.marks.slice(VISIT, LAMP), this.answer, 0, ...this.marks.slice(LAMP, RALLY), ...this.marks.slice(WORD, FOUND), this.beat,
    ];
  }
  /** What is begun and not finished: the story's part, and errands (a timed one only once all of it is found). */
  halfway(): { beat: number; bits: boolean[]; errands: number[][]; deed: number[] } {
    const errands = QUESTS.flatMap((q, n) => (this.questStage(n) === 2 || (this.questStage(n) === 1 && !q.limit) ? [[n, ...q.spots.map((_, i) => +this.found(n, i))]] : []));
    // (a race, a fight and a chase begin again at their stone)
    const d = DEEDS[this.deed],
      deed = d && ['song', 'relics', 'riddle'].includes(d.kind) ? [this.deed, ...d.spots.map((_, i) => +this.hasPiece(i))] : [];
    return { beat: this.beat, bits: Array.from({ length: 8 }, (_, i) => this.hasBit(i)), errands, deed };
  }
  /** After load(). What does not fit the story as it stands is left out. */
  resume(v: unknown): void {
    const h = v as Partial<ReturnType<Realm['halfway']>> | null | undefined;
    if (h?.beat === this.beat && Array.isArray(h.bits)) h.bits.forEach((on, i) => on === true && i < (BEATS[this.beat]?.spots.length ?? 0) && this.giveBit(i, 0));
    for (const e of Array.isArray(h?.errands) ? h.errands : []) {
      const q = Array.isArray(e) ? QUESTS[e[0]] : undefined;
      if (!q || this.questStage(e[0]) || (q.limit && !q.spots.every((_, i) => e[i + 1] === 1))) continue;
      this.marks[QUEST + e[0] * 2] = 1;
      this.marks[QUEST + e[0] * 2 + 1] = Math.max(0.1, this.now()); // (nothing found carries a zero)
      q.spots.forEach((_, i) => e[i + 1] === 1 && this.find(e[0], i));
    }
    const [id, ...got] = Array.isArray(h?.deed) ? h.deed : [],
      deed = DEEDS[id];
    if (deed && ['song', 'relics', 'riddle'].includes(deed.kind) && this.open(deed.dim) && !this.deedDone(id) && deed.spots.some((_, i) => got[i] !== 1)) {
      this.beginDeed(id);
      deed.spots.forEach((_, i) => got[i] === 1 && this.givePiece(i));
    }
    this.last = [...this.marks];
  }
  /** The nearest safe place you know: the village, a town you have been to, or the foot of an ascent. */
  haven(x: number, z: number, clear = 0): { x: number; z: number } {
    let best = { x: 3, z: 12 },
      least = Math.hypot(x - 3, z - 12);
    for (const p of [...this.ascents.filter((a) => !this.lost(COUNTRY_OF_CLIMB[a.dim])).map((a) => a.gate), ...TOWNS.flatMap((_, t) => (t && this.visited(t) && !this.lost(t) ? [arrival(t)] : []))]) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < least && d >= clear && CAMPS.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > 32)) (best = p), (least = d);
    }
    return best;
  }
  /** What a guest's own save becomes: what it was, and what was won while they were here. `base` is how the friend's
   * world stood when they came in. */
  gained(mine: unknown, base: number[]): number[] {
    const own = new Realm();
    own.load(mine);
    const was = own.save(),
      now = this.save(),
      beat = now.length - 1,
      answer = beat - WYRMS.length - WONDERS.length - 2,
      told = was[beat] >= base[beat], // (a story further on than theirs is not theirs yet)
      far = BEATS[told ? Math.max(was[beat], now[beat]) : was[beat]]?.chapter ?? TOWNS.length;
    return now.map((v, i) => {
      if (i === beat) return told ? Math.max(was[i], v) : was[i];
      if (i === answer) return was[i] || (told ? v : 0);
      // (a town seen with a friend is still under the mist at home, until their own story comes to it)
      if (this.misty && i < answer && i >= answer - TOWNS.length && i - answer + TOWNS.length > far) return was[i];
      return was[i] || (v > base[i] ? v : 0);
    });
  }
  load(v: unknown): void {
    if (!Array.isArray(v)) return;
    const yes = (i: number) => +(v[i] === 1);
    for (let d = 0; d < 12; d++) this.marks[d] = yes(d);
    const first = 12 + OLD.quests + OLD.seeds + OLD.camps + DEEDS.length,
      // where the i-th of a list is kept: the early ones in their old place, later ones after everything
      place = (i: number, old: number, start: number, later: number) => (i < old ? start + i : later + i - old),
      quests = first,
      seeds = quests + QUESTS.length - OLD.quests,
      camps = seeds + SEEDS.length - OLD.seeds,
      towns = camps + CAMPS.length - OLD.camps;
    QUESTS.forEach((quest, q) => {
      if (!yes(place(q, OLD.quests, 12, quests))) return;
      this.marks[QUEST + q * 2] = 3;
      quest.spots.forEach((_, i) => (this.marks[SPOT + q * MOST + i] = 1));
    });
    for (let i = 0; i < SEEDS.length; i++) this.marks[SEED + i] = yes(place(i, OLD.seeds, 12 + OLD.quests, seeds));
    const deeds = first - DEEDS.length;
    DEEDS.forEach((_, i) => (this.marks[DONE + i] = yes(deeds + i)));
    FOES.forEach((f, i) => f.camp < CAMPS.length && yes(place(f.camp, OLD.camps, 12 + OLD.quests + OLD.seeds, camps)) && (this.marks[FOE + i * PER_FOE] = STAMINA_OF[f.kind]));
    TOWNS.forEach((_, i) => (this.marks[VISIT + i] = yes(towns + i)));
    const story = towns + TOWNS.length,
      whole = (n: unknown, most: number) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most ? (n as number) : 0);
    this.marks[ANSWERED] = whole(v[story], 2);
    const last = story + 2 + WONDERS.length + WYRMS.length;
    this.marks[BEAT] = v.length > last ? whole(v[last], BEATS.length) : fromOld(whole(v[story + 1], 25));
    WONDERS.forEach((_, i) => (this.marks[LAMP + i] = yes(story + 2 + i)));
    WYRMS.forEach((_, i) => (this.marks[WORD + i] = yes(story + 2 + WONDERS.length + i)));
    this.marks[BEGUN] = this.now();
    this.camps.settle();
    this.last = [...this.marks];
  }
  /** Marks from a friend. */
  merge(v: number[]): void {
    for (let i = 0; i < MARKS; i++) if (Number.isFinite(v[i]) && v[i] > this.marks[i] && v[i] <= HIGHEST[i]) this.marks[i] = v[i];
  }

  // ── the moving parts ───────────────────────────────────────────────────
  update(dt: number): void {
    this.clock += dt;
    const t = this.clock,
      a = this.ascents;
    for (let d = 0; d < DRUMS; d++) {
      for (let i = 0; i < PER_DRUM; i++) a[0].solids[DRUMS + 1 + d * PER_DRUM + i].off = !this.sounds(d, i);
    }
    for (let i = 0; i < COILS; i++) {
      const p = serpentAt(i, t);
      this.shift(a[1].solids[i], p.x, p.y, p.z);
    }
    if (this.stilled) this.blue += dt * BLUE_PACE;
    else this.wheel += dt;
    for (let i = 0; i < BALLS; i++) {
      const s = a[5].solids[i],
        r = sliceR(i, BLUE.includes(i) ? this.blue : this.wheel);
      s.r = s.hx = s.hz = r;
      s.off = r < 0.45;
    }
    for (let n = 0; n < BUDS; n++) if (this.sides[n] !== this.budSide(n)) (this.sides[n] = this.budSide(n)), (this.turned[n] = t);
    for (let n = 0; n < BUDS; n++) for (let side = 0; side < 2; side++) for (let i = 0; i < RUNGS_PER; i++) a[6].solids[rung(n, side, i)].off = this.budSide(n) !== side && t - this.turned[n] >= this.linger;
    for (let i = 0; i < PILLARS; i++) {
      const s = a[11].solids[i];
      this.shift(s, s.x, pillarY(i, t), s.z);
    }
    for (let i = CREASES.length; i < a[7].solids.length; i++) {
      const p = paperAt(i - CREASES.length, t);
      this.shift(a[7].solids[i], p.x, p.y, p.z);
    }
    const ferry = ferryAt(t);
    this.shift(a[9].solids[FERRY], ferry.x, ferry.y, ferry.z);
    STEPS.forEach(([p], i) => (a[8].solids[a[8].solids.length - STEPS.length + i].off = !this.weighed(p)));
    for (const d of [1, 11]) {
      const top = a[d].solids[a[d].solids.length - 1];
      a[d].summit.x = top.x;
      a[d].summit.y = top.y1;
      a[d].summit.z = top.z;
    }
    QUESTS.forEach((_, q) => {
      if (this.questStage(q) === 1 && this.questLeft(q) < 0 && this.questLeft(q) > -999) {
        this.marks[QUEST + q * 2] = 1;
        if (this.questLeft(q) + dt >= 0) this.told.push({ kind: 'late', quest: q });
      }
    });
    this.tell();
  }
  /** Whatever grew since last time, by you or by a friend, is told once. */
  private tell(): void {
    const { marks: m, last } = this;
    let ended: number | undefined;
    if (m[BEAT] !== last[BEAT]) for (let i = BIT; i < RING; i++) if (m[i] !== last[i] && Math.floor(m[i] / 1000) === m[BEAT]) ended = i - BIT;
    for (let i = 0; i < MARKS; i++) {
      if (m[i] === last[i]) continue;
      last[i] = m[i];
      if (i < DRUM) this.told.push({ kind: 'lit', dim: i });
      else if (i < STILL) this.told.push({ kind: 'drum', n: i - DRUM });
      else if (i < BUD) this.told.push({ kind: 'still' });
      else if (i < QUEST) this.told.push({ kind: 'bud' });
      else if (i < SPOT) {
        if ((i - QUEST) % 2 === 0) this.told.push({ kind: 'quest', quest: (i - QUEST) / 2, stage: m[i] });
      } else if (i < SEED) this.told.push({ kind: 'spot', quest: Math.floor((i - SPOT) / MOST) });
      else if (i >= BEAT) {
        if (i === BEAT) this.told.push({ kind: 'beat', beat: m[i], last: ended });
        else if (i >= STOOD) this.told.push({ kind: 'ring', n: i - STOOD });
        else if (i >= FOUND) this.told.push({ kind: 'place', n: i - FOUND });
        else if (i >= WORD) this.told.push({ kind: 'ally', n: i - WORD });
        else if (i >= MEND) continue;
        else if (i >= RALLY) this.told.push({ kind: 'rally', camp: i - RALLY });
        else if (i >= LAMP) this.told.push({ kind: 'wonder', n: i - LAMP });
        else if (i >= BIT && i < RING && this.hasBit(i - BIT)) this.told.push({ kind: 'bit', n: i - BIT });
      } else if (i >= DONE) this.told.push({ kind: 'deed', deed: i - DONE, stage: 'won' });
      else if (i >= PIECE) this.told.push({ kind: 'piece', n: i - PIECE });
      else if (i === OVER) this.told.push({ kind: 'deed', deed: (m[i] - 1) % DEEDS.length, stage: 'lost' });
      else if (i === NOW) this.told.push({ kind: 'deed', deed: this.deed, stage: 'begun' });
      else if (i === SINCE) continue;
      else if (i >= CAST) {
        if (this.clock - m[i] < 2) this.told.push({ kind: 'cast', who: Math.floor((i - CAST) / POWERS), power: (i - CAST) % POWERS });
      } else if (i >= FOE) continue; // the camps tell their own story
      else if (i >= HUM) this.told.push({ kind: i < BREATH ? 'hum' : 'breath' });
      else this.told.push({ kind: 'seed' });
    }
  }
  private shift(s: Solid, x: number, y: number, z: number): void {
    s.dx = x - s.x;
    s.dy = y - s.y1;
    s.dz = z - s.z;
    s.x = x;
    s.z = z;
    s.y0 += s.dy;
    s.y1 = y;
  }

  /** The ascent whose ground this is, or null. */
  ascentAt(x: number, z: number): Ascent | null {
    for (let d = 0; d < 12; d++) if (Math.hypot(x - ASCENT_SITES[d].x, z - ASCENT_SITES[d].z) < ASCENT_SITES[d].r + 14) return this.ascents[d];
    return null;
  }
  /** Everything solid within reach of here: by default, what could be touched. The list is reused: read it, do not keep it. */
  near(x: number, z: number, reach = 4): Solid[] {
    const out = this.near_;
    out.length = 0;
    for (const mine of this.stones) for (const s of mine) {
      // (one set down by the seam stands at the place of that number nearest to whoever asks)
      if (Math.abs(s.x - x) > HALF) s.x = beside(s.x, x);
      if (Math.abs(s.z - z) > HALF) s.z = beside(s.z, z);
      out.push(s);
    }
    if (x * x + z * z > AWAY * AWAY) {
      // (nothing of the homeland is out there)
      gatherWaymarks(x, z, out, reach);
      return out;
    }
    for (const s of this.towns) if (Math.abs(s.x - x) < 24 && Math.abs(s.z - z) < 24) out.push(s);
    const a = this.ascentAt(x, z);
    for (const t of TENTS) if (Math.abs(t.solid.x - x) < 6 && Math.abs(t.solid.z - z) < 6) out.push(t.solid);
    for (const t of STALLS) if (Math.abs(t.solid.x - x) < 6 && Math.abs(t.solid.z - z) < 6) out.push(t.solid);
    if (a) for (const s of a.solids) if (Math.abs(s.x - x) < s.hx + reach && Math.abs(s.z - z) < s.hz + reach) out.push(s);
    return out;
  }
  /** The same, for whoever asks about the ground: without the island that hangs in the sky over it. */
  built(x: number, z: number): Solid[] {
    const out = this.low_;
    out.length = 0;
    for (const s of this.near(x, z)) if (s.look !== 'house' || s.y0 < ISLET.y - 4 || Math.hypot(s.x - ISLET.x, s.z - ISLET.z) > ISLET.r) out.push(s);
    return out;
  }
  private low_: Solid[] = [];
  /** Does anyone's stone lie on this plate of the glass spire? */
  weighed(plate: number): boolean {
    const p = plates[plate];
    return this.stones.some((mine) => mine.some((s) => Math.abs(s.x - p.x) < 0.5 && Math.abs(s.z - p.z) < 0.5 && Math.abs(s.y0 - p.y) < 0.2));
  }
  /** Set a stone down for player `who`; past `most`, the oldest comes back. */
  setStone(who: number, x: number, y: number, z: number, most = STONES): void {
    const mine = this.stones[who];
    while (mine.length >= most) mine.shift();
    mine.push({ a: 8, look: 'stone', x, z, y0: y, y1: y + STONE_H, hx: STONE, hz: STONE, r: 0 });
  }
  /** The quest this person has for you, or −1. */
  questOf(folk: number): number {
    return QUESTS.findIndex((q, i) => q.who === folk && this.asks(i));
  }
  /** Whether a dimension's quest can be begun: its light is awake, and no piece of it lies under the mist. */
  begins(deed: number): boolean {
    const d = DEEDS[deed];
    if (!d || !this.open(d.dim)) return false;
    if (!this.misty) return true;
    const over = (LIES[deed] ??= [d, ...d.spots].reduce((m, p) => m | (1 << countryOf(p.x, p.z)), 0));
    for (let t = 0; t < TOWNS.length; t++) if (over & (1 << t) && this.lost(t)) return false;
    return true;
  }
  /** Whether an errand can be asked: nothing of it lies under the mist. */
  asks(q: number): boolean {
    return !this.misty || (!this.hidden(FOLK[QUESTS[q].who].x, FOLK[QUESTS[q].who].z) && QUESTS[q].spots.every((p) => !this.hidden(p.x, p.z)));
  }
}

/** From here out, nothing built in the homeland can be touched. */
const AWAY = WORLD_R + 160;

/** The countries each quest reaches into, one bit each; worked out when first asked. */
const LIES: number[] = [];

/** Who stands within reach, or −1. */
export function folkNear(x: number, y: number, z: number, awake = false): number {
  return FOLK.findIndex((f) => (!f.late || awake) && Math.hypot(f.x - x, f.z - z) < 2.6 && Math.abs(ground(f.x, f.z) - y) < 2);
}
