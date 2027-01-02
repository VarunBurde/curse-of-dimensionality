import { HALF, apart, compass, wrap } from './Globe';
import { ground } from './Land';
import { fits } from './Race';
import { FOLK } from './Towns';

/** Treasures somebody hid, each with a clue, for friends to find one after the other: as a link, or in the same world. */
export interface Treasure { x: number; z: number; clue: string }
export interface Hunt { list: Treasure[]; by: string }

/** At most so many; a clue at most so long; never closer together than this; found from this near. */
export const MOST = 5, LONG = 60, APART = 10, NEAR = 2.4;
/** After so many seconds without a find, the way is told. */
export const HELP = 75;
const FINE = 8;

/** A clue as it may be shown: one line of ordinary characters. */
export const tidy = (s: string): string => [...s.normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, LONG).join('').trim();
const name = (s: string): string => s.replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().slice(0, 16);
/** The same place on every screen. */
const snap = (v: number): number => Math.round((wrap(v) + HALF) * FINE);

/** Why nothing can be hidden here, or ''. */
export function not(list: readonly Treasure[], x: number, y: number, z: number): string {
  if (Math.abs(y - ground(x, z)) > 1) return 'Hide it on firm ground, not on a bridge or a roof.';
  if (!fits(x, z)) return 'Not here: a friend who has just begun could not come here yet.';
  return list.some((t) => apart(t.x, t.z, x, z) < APART) ? 'Too close to another treasure. Walk on a little.' : '';
}

/** A clue for a hand that has no keys to write with: who lives nearest, and where from them. */
export function readyClue(x: number, z: number): string {
  const p = FOLK.filter((f) => !f.late).reduce((a, b) => (apart(b.x, b.z, x, z) < apart(a.x, a.z, x, z) ? b : a)),
    far = apart(p.x, p.z, x, z),
    who = p.name.split(',')[0];
  return far < 8 ? `Right beside ${who}` : `About ${Math.round(far / 5) * 5} m ${compass(wrap(x - p.x), wrap(z - p.z))} of ${who}`;
}

/** As whole numbers, for friends in the same world: how many, then for each its place, the length of its clue, and the clue. */
export const rowOf = (list: readonly Treasure[]): number[] => [
  list.length,
  ...list.flatMap((t) => {
    const clue = [...t.clue].map((c) => c.codePointAt(0)!);
    return [snap(t.x), snap(t.z), clue.length, ...clue];
  }),
];
/** The treasures again, or null if nobody could have hidden them so. */
export function listOf(row: readonly number[]): Treasure[] | null {
  const n = row[0], list: Treasure[] = [];
  if (!(n >= 1 && n <= MOST) || !row.every((v) => Number.isInteger(v) && v >= 0)) return null;
  let i = 1;
  for (let k = 0; k < n; k++) {
    const [a, b, long] = row.slice(i, i + 3), codes = row.slice(i + 3, i + 3 + long);
    if (!(a < 2 * HALF * FINE && b < 2 * HALF * FINE) || long > LONG || codes.length !== long || codes.some((c) => c > 0x10ffff)) return null;
    const x = a / FINE - HALF, z = b / FINE - HALF;
    if (not(list, x, ground(x, z), z)) return null;
    list.push({ x, z, clue: tidy(String.fromCodePoint(...codes)) });
    i += 3 + long;
  }
  return i === row.length ? list : null;
}

export function huntLink(page: string, h: Hunt): string {
  const url = new URL(page);
  url.search = url.hash = '';
  url.searchParams.set('hunt', h.list.map((t) => [t.x, t.z].map((v) => snap(v).toString(36).padStart(3, '0')).join('')).join(''));
  for (const t of h.list) url.searchParams.append('clue', t.clue);
  if (h.by) url.searchParams.set('by', h.by);
  return url.toString();
}
export function readHunt(search: string): Hunt | null {
  const q = new URLSearchParams(search), code = q.get('hunt') ?? '', clues = q.getAll('clue');
  if (!/^([0-9a-z]{6}){1,5}$/.test(code) || clues.length !== code.length / 6) return null;
  const list = listOf([clues.length, ...clues.flatMap((c, i) => {
    const clue = [...tidy(c)].map((k) => k.codePointAt(0)!);
    return [parseInt(code.slice(i * 6, i * 6 + 3), 36), parseInt(code.slice(i * 6 + 3, i * 6 + 6), 36), clue.length, ...clue];
  })]);
  return list && { list, by: name(q.get('by') ?? '') };
}

/** Meera's own, near people of the village one has met: to show what a hunt is. */
export const MEERA = 6;
export const MEERAS: Hunt = {
  list: [
    { x: -26, z: -4, clue: 'Near one who watches goats. The goats know. Ask them.' },
    { x: 25, z: 3, clue: 'Close to pots that are drying. Do not lean on anything.' },
    { x: 10, z: 12, clue: 'Near someone small, who means to ride the stag one day.' },
  ],
  by: 'Meera',
};

export const warmth = (d: number): string => (d < 7 ? 'Burning hot!' : d < 18 ? 'Hot' : d < 45 ? 'Warm' : d < 110 ? 'Cool' : 'Cold');

/** Looking for them, one clue at a time. */
export class Seeking {
  found = 0;
  /** Seconds in all, and since the last find. */
  elapsed = 0;
  since = 0;
  constructor(readonly hunt: Hunt) {}
  get next(): Treasure | undefined {
    return this.hunt.list[this.found];
  }
  /** True when I have just come upon the next one. */
  update(dt: number, x: number, y: number, z: number): boolean {
    const t = this.next;
    if (!t) return false;
    this.elapsed += dt;
    this.since += dt;
    return apart(t.x, t.z, x, z) < NEAR && Math.abs(y - ground(t.x, t.z)) < 3 && this.reach(this.found + 1);
  }
  /** So many are found, by me or by a friend who looks with me. */
  reach(found: number): boolean {
    if (found <= this.found || found > this.hunt.list.length) return false;
    this.found = found;
    this.since = 0;
    return true;
  }
}
