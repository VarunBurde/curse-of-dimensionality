/**
 * Fighting well, not just winning. Varied moves raise a hero's style; repeating one barely does,
 * and being hit costs it. A tap of Strike just as a cut ends sharpens the next one, and a heart
 * just lost can be won back by striking before the pain fades.
 */
export interface Flair {
  /** 0 to 799: a hundred for each rank. */
  style: number;
  /** The last four moves, one hex digit each. */
  recent: number;
  /** Highest rank reached in this battle. */
  best: number;
  /** Strike was held last tick. */
  held: number;
  /** 1: the next cut is sharpened. −1: tapped too early, so this cut's chance is gone. */
  edge: number;
  /** Seconds left to win back the last heart lost. */
  mend: number;
}
export const MOVE = { cut: 1, finisher: 2, air: 3, slam: 4, rise: 5, pull: 6, hurl: 7, deflect: 8, dodge: 9, deathblow: 10, edge: 11, spell: 12 } as const;
/** Style climbs through the seven upper worlds. */
export const RANKS = ['', 'Bhū', 'Bhuvas', 'Svar', 'Mahas', 'Janas', 'Tapas', 'Satya'];
export const RANK_NAMES = ['', 'Earth', 'Sky', 'Heaven', 'The great', 'Creation', 'Fire of will', 'Truth'];
/** Strike tapped with this much of the cut left sharpens the next. Also how long a tap is buffered. */
export const EDGE = 0.14;
export const MEND = 3;
export const flair = (): Flair => ({ style: 0, recent: 0, best: 0, held: 0, edge: 0, mend: 0 });
export const rankOf = (f: Flair): number => Math.floor(f.style / 100);

export function show(f: Flair, move: number, points: number): void {
  let seen = 0;
  for (let r = f.recent; r; r >>= 4) if ((r & 15) === move) seen++;
  f.recent = ((f.recent << 4) | move) & 0xffff;
  f.style = Math.min(799, f.style + points / (1 + seen));
  f.best = Math.max(f.best, rankOf(f));
}
/** Each frame: style fades, faster the higher it stands. */
export function fade(f: Flair, dt: number, hold = 1): void {
  f.style = Math.max(0, f.style - (6 + 5 * rankOf(f)) * hold * dt);
  f.mend = Math.max(0, f.mend - dt);
}
export function sting(f: Flair, hurt: boolean): void {
  f.style = Math.max(0, f.style - 200);
  if (hurt) f.mend = MEND;
}
/** Reads the rhythm of the hand. Call each frame, before any new cut starts. */
export function timing(f: Flair, hold: boolean, swing: number): void {
  if (hold && !f.held && swing > 0 && !f.edge) f.edge = swing <= EDGE ? 1 : -1;
  f.held = +hold;
}
/** A new cut begins. True if it was sharpened. */
export function sharpen(f: Flair): boolean {
  const sharp = f.edge === 1;
  f.edge = 0;
  return sharp;
}

/** Gifts offered between waves, one bit each in a hero's `boons`. */
export const BOONS = [
  { god: 'Agni', name: 'Burning Edge', effect: 'Every cut deals 1 more damage.', colour: 0xff7a3c },
  { god: 'Vāyu', name: 'Second Wind', effect: 'Dodge again in half the time.', colour: 0x9fe8ff },
  { god: 'Varuṇa', name: 'Tidal Guard', effect: 'Each deflect strikes every foe near you.', colour: 0x4d9dff },
  { god: 'Kāla', name: 'Borrowed Moment', effect: 'A perfect dodge restores a heart.', colour: 0xc59bff },
  { god: 'Indra', name: 'Storm Above', effect: 'Air cuts and slams deal 2 more damage.', colour: 0xffe066 },
  { god: 'Yama', name: 'Last Judgement', effect: 'A deathblow wounds everyone around it.', colour: 0xff2b3a },
  { god: 'Soma', name: 'Moon Nectar', effect: 'Striking back restores 2 hearts, not 1.', colour: 0xdfe8ff },
  { god: 'Hanumān', name: 'Mountain Arm', effect: 'Reach twice as often, and throw harder.', colour: 0xffa63c },
  { god: 'Sarasvatī', name: 'Unbroken Verse', effect: 'Style fades at half speed.', colour: 0x7dff9a },
] as const;
export const [AGNI, VAYU, VARUNA, KALA, INDRA, YAMA, SOMA, HANUMAN, SARASVATI] = BOONS.keys();
