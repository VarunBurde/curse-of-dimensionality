import type { StorageLike } from '../ProgressStore';
import { Realm } from './Realm';
import { foundIn } from './Found';

/** One open world as a browser keeps it. */
export interface Save {
  /** The same for everyone who has played in it. */
  id?: number;
  /** Friends met in it, and when it was last played. */
  with?: string[];
  when?: number;
  marks?: unknown;
  /** The places of the outland that have been found, one bit each. (None, in a save from before they were counted.) */
  found?: unknown;
  at?: [number, number];
  bag?: unknown;
  hand?: unknown;
  track?: unknown;
  lead?: unknown;
  owed?: unknown;
  half?: unknown;
  /** What I carry to eat and drink, and my coins: mine alone, in whoever's world I am. */
  larder?: unknown;
  /** The missions that have paid me, one bit each: mine alone, like the coins. */
  wages?: unknown;
}
/** My own world, and those I have shared with friends: each of us keeps the whole of it, and can carry it on. */
const OWN = 'cod.world',
  SHARED = 'cod.world.shared';

export const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
/** (small enough to cross the network whole) */
export const newId = (): number => 1 + Math.floor(Math.random() * 2 ** 40);

const read = (store: StorageLike | null, key: string): unknown => {
  try {
    return JSON.parse(store?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};
export function own(store: StorageLike | null): Save {
  const v = read(store, OWN);
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Save) : {};
}
export const keepOwn = (store: StorageLike | null, s: Save): void => store?.setItem(OWN, JSON.stringify(s));

/** Worlds shared with friends, the last played first. */
export function shared(store: StorageLike | null): Save[] {
  const v = read(store, SHARED);
  return Array.isArray(v) ? (v as Save[]).filter((s) => s && typeof s === 'object' && isId(s.id) && Array.isArray(s.marks)).sort((a, b) => (Number(b.when) || 0) - (Number(a.when) || 0)) : [];
}
const names = (s?: Save): string[] => (Array.isArray(s?.with) ? s.with.filter((n) => typeof n === 'string') : []);
/** Two savings of one world: whatever was won in either. */
export function joined(a: unknown, b: number[]): number[] {
  const r = new Realm();
  r.load(a);
  const was = r.save();
  return b.map((v, i) => Math.max(v, was[i]));
}
export const met = (a: Save | undefined, b: string[]): string[] => [...new Set([...names(a), ...b])].slice(-8);
/** Keep a shared world. If I carried it further with others in the meantime, none of that is lost. */
export function keep(store: StorageLike | null, s: Save & { marks: number[] }): void {
  const all = shared(store),
    old = all.find((o) => o.id === s.id);
  store?.setItem(SHARED, JSON.stringify([{ ...s, marks: old ? joined(old.marks, s.marks) : s.marks, found: foundIn(s.found) | foundIn(old?.found), with: met(old, names(s)) }, ...all.filter((o) => o !== old)]));
}

/** What the lobby offers: my own world (0), those shared, and a new one (−1); and which was played last. */
export function choices(store: StorageLike | null): { list: { id: number; label: string }[]; last: number } {
  const mineOwn = own(store),
    all = shared(store),
    lights = (s: Save) => `${Array.isArray(s.marks) ? s.marks.slice(0, 12).filter((m) => m === 1).length : 0} of 12 lights`,
    day = (s: Save) => (Number(s.when) ? ` · ${new Date(Number(s.when)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''),
    people = (s: Save) => names(s).join(', ').replace(/, ([^,]*)$/, ' and $1');
  return {
    list: [
      { id: 0, label: `Your own world · ${lights(mineOwn)}` },
      ...all.map((s) => ({ id: s.id!, label: `${people(s) ? `World with ${people(s)}` : 'A world you began'} · ${lights(s)}${day(s)}` })),
      { id: -1, label: 'A new world, from the beginning' },
    ],
    last: all[0] && (Number(all[0].when) || 0) > (Number(mineOwn.when) || 0) ? all[0].id! : 0,
  };
}
