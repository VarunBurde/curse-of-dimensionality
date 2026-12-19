import type { StorageLike } from '../ProgressStore';
import type { SharedField } from '../types';
import { TRIAL_CHAPTERS } from './Library';

const key = 'curse-of-dimensionality.shadow-trials.v1';

/** The campaign keeps its own records. Playing from the title cannot advance
 * the journey. A party shares the three lights of its current dimension. */
export class TrialProgress {
  private best = new Map<string, number>();
  private party = [false, false, false];
  private world = -1;
  revision = 0;

  constructor(private storage: StorageLike | null) {
    try {
      const saved = JSON.parse(storage?.getItem(key) ?? '{}');
      TRIAL_CHAPTERS.forEach((c, d) =>
        c.stages.forEach((_, level) => {
          const id = d + '/' + level;
          if (Number.isSafeInteger(saved[id]) && saved[id] > 0) this.best.set(id, saved[id]);
        })
      );
    } catch {
      /* A damaged save should never prevent a new game. */
    }
  }

  get count() {
    return this.best.size;
  }
  record(dim: number, level: number) {
    return this.best.get(dim + '/' + level);
  }
  lit(dim: number, level: number) {
    return !!this.record(dim, level) || (this.world === dim && this.party[level]);
  }
  next(dim: number) {
    return TRIAL_CHAPTERS[dim].stages.findIndex((_, i) => !this.lit(dim, i));
  }
  complete(dim: number, level: number, moves: number) {
    if (this.world === dim) this.party[level] = true;
    this.revision++;
    const previous = this.record(dim, level);
    if (previous && previous <= moves) return;
    this.best.set(dim + '/' + level, moves);
    try {
      this.storage?.setItem(key, JSON.stringify(Object.fromEntries(this.best)));
    } catch {
      /* Private mode still keeps the lights for this visit. */
    }
  }

  clearParty() {
    this.party.fill(false);
    this.revision++;
  }

  /** Separate fields let simultaneous wins survive even when remote changes
   * arrive between a local move and the next network update. Only a player's
   * own wins count towards their personal records. */
  bind(dim: number): SharedField[] {
    this.world = dim;
    this.clearParty();
    return this.party.map((_, i) => ({
      key: 'trialLight' + i,
      kind: 'max',
      get: () => this.party[i],
      set: (value) => {
        if (value === true && !this.party[i]) {
          this.party[i] = true;
          this.revision++;
        }
      },
    }));
  }
}
