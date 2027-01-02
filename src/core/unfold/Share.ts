import { DIMS, type Place } from './Course';

/** Runs of the day are numbered from this one, by the player's own calendar. */
const FIRST_DAY = Date.UTC(2027, 0, 1);
/** Seeds from here on are walls of no particular day. */
export const LOOSE = 1_000_000;

export const today = (now = new Date()): number => Math.max(1, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / 86_400_000) + 1);
export const named = (seed: number): string => (seed < LOOSE ? `Daily run ${seed}` : 'Free run');

/** What a friend left behind: how far they came, and where they flew. */
export interface Rival {
  seed: number;
  score: number;
  dim: number;
  name: string;
  path: Place[];
}
const LETTERS = 'abcdefghijklmnopqrstuvwxyzA';
/** Longer than anybody has flown yet; what comes after it is not kept. */
const LONGEST = 600;
export const NAME = 16;
/** One letter for each wall: across, up and colour. (The shape is not drawn on a ghost.) */
export const pathCode = (path: readonly Place[]): string => path.slice(0, LONGEST).map((p) => LETTERS[p.x + 3 * p.y + 9 * p.c]).join('');
export function pathFrom(code: string): Place[] | null {
  if (code.length > LONGEST) return null;
  const path: Place[] = [];
  for (const l of code) {
    const n = LETTERS.indexOf(l);
    if (n < 0) return null;
    path.push({ x: n % 3, y: Math.floor(n / 3) % 3, c: Math.floor(n / 9), s: 0 });
  }
  return path;
}
/** A name as it may be shown: one line, no control or direction marks, not too long. */
export const tidyName = (name: string): string => [...name.normalize('NFC').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, NAME).join('').trim();

/** The part of a link after the #. It never reaches a server: the whole run is in the link itself. */
export function challenge(r: Rival): string {
  return `run=${[r.seed.toString(36), r.score.toString(36), r.dim.toString(36), pathCode(r.path) || '-', encodeURIComponent(tidyName(r.name)).replace(/\./g, '%2E')].join('.')}`;
}
/** Read such a link. Anything at all may be written there, so anything odd is no challenge. */
export function rivalFrom(hash: string): Rival | null {
  const m = /^#?run=([0-9a-z]{1,7})\.([0-9a-z]{1,6})\.([0-9a-b])\.([a-zA]{1,600}|-)\.([^.&]{0,200})$/.exec(hash);
  if (!m) return null;
  try {
    const path = m[4] === '-' ? [] : pathFrom(m[4]),
      seed = parseInt(m[1], 36),
      dim = parseInt(m[3], 36);
    if (!path || seed < 1 || seed > 0xffffffff || dim >= DIMS) return null;
    return { seed, score: parseInt(m[2], 36), dim, path, name: tidyName(decodeURIComponent(m[5])) || 'A friend' };
  } catch {
    return null;
  }
}

const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion'];
/** How rarely blind luck gets this far, from the decimal logarithm: "1 time in 12 million". */
export function rarity(odds: number): string {
  if (odds < 0.3) return '';
  const g = Math.floor((odds + 1e-9) / 3);
  if (g >= SCALES.length) return `1 time in 10${[...String(Math.floor(odds))].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('')}`;
  const n = 10 ** (odds - 3 * g),
    short = n < 10 && g ? Math.round(n * 10) / 10 : Math.round(n);
  return `1 time in ${short}${g ? ' ' + SCALES[g] : ''}`;
}
/** What goes with the link: twelve squares, one for each dimension, as far as they were lit. */
export function boast(o: { seed: number; dim: number; doors: number; odds: number; score: number }, link: string): string {
  const luck = rarity(o.odds);
  return [
    `Ajita · Unfold · ${named(o.seed)}`,
    `${'🟨'.repeat(o.dim + 1)}${'⬛'.repeat(DIMS - 1 - o.dim)} ${o.dim}D`,
    `${o.doors} ${o.doors === 1 ? 'wall' : 'walls'}, ${o.score} points.${luck ? ` Blind luck gets this far ${luck}.` : ''}`,
    `Race my ghost: ${link}`,
  ].join('\n');
}
