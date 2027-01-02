import type { StorageLike } from './ProgressStore';

/**
 * Three save slots. The game always plays from its usual ("live") keys; a slot is a copy of every key
 * that belongs to one campaign. Changing slot puts the live copy away and lays the other out, after
 * which the page reloads, so no store can keep an old game in memory.
 * Settings, control bindings, the name and the codex belong to the player and stay out of it.
 */
export const SLOTS = 3;
const KEY = 'ajita.slots.v1';
export const CAMPAIGN_KEYS = [
  'curse-of-dimensionality.progress.v2',
  'curse-of-dimensionality.story-log.v1',
  'curse-of-dimensionality.keepsakes.v1',
  'curse-of-dimensionality.tara.v1',
  'ajita.roads.v1',
  'cod.story',
  'cod.world',
  'cod.world.shared',
  'cod.islet',
  'cod.fabled',
  'cod.talks',
  'cod.eras',
  'cod.expeditions',
  'cod.sadhana.v1',
  'cod.stageSiddhis.v1',
  'cod.islandMemory',
  'cod.earthUnlocked',
];

type Game = Record<string, string>;
interface Shelf {
  active: number;
  games: (Game | null)[];
}

export class SaveSlots {
  constructor(private store: StorageLike | null) {}

  get active(): number {
    return this.shelf().active;
  }

  /** The games in order: the one being played as it stands now, the others as they were put away. */
  games(): (Game | null)[] {
    const { active, games } = this.shelf();
    return games.map((g, i) => (i === active ? this.live() : g));
  }

  /** Read one slot as if it were the browser's storage (for the stores that describe it). */
  view(slot: number): StorageLike {
    const game = this.games()[slot] ?? {};
    return { getItem: (k) => game[k] ?? null, setItem: () => {}, removeItem: () => {} };
  }

  /** Play slot `slot`; `fresh` empties it first. False (and nothing changed) if the browser won't store it. */
  use(slot: number, fresh = false): boolean {
    if (!this.store || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return false;
    const games = this.games();
    const next = fresh ? null : games[slot];
    if (fresh) games[slot] = null;
    try {
      // The shelf first: if there is no room, the live game has not been touched
      this.store.setItem(KEY, JSON.stringify({ active: slot, games }));
      for (const k of CAMPAIGN_KEYS) {
        if (next?.[k] === undefined) this.store.removeItem(k);
        else this.store.setItem(k, next[k]);
      }
      return true;
    } catch {
      return false;
    }
  }

  private live(): Game | null {
    const game: Game = {};
    for (const k of CAMPAIGN_KEYS) {
      const v = this.store?.getItem(k) ?? null;
      if (v !== null) game[k] = v;
    }
    return Object.keys(game).length ? game : null;
  }

  private shelf(): Shelf {
    const empty: Shelf = { active: 0, games: Array(SLOTS).fill(null) };
    try {
      const v = JSON.parse(this.store?.getItem(KEY) ?? 'null') as Shelf | null;
      if (!v || !Array.isArray(v.games)) return empty;
      return {
        active: Number.isInteger(v.active) && v.active >= 0 && v.active < SLOTS ? v.active : 0,
        games: empty.games.map((_, i) => (v.games[i] && typeof v.games[i] === 'object' ? v.games[i] : null)),
      };
    } catch {
      return empty;
    }
  }
}
