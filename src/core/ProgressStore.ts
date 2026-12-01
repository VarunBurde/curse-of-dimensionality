/**
 * Remembers the furthest chamber a player has *earned* (by breaking out of the one before it),
 * so closing the tab mid-odyssey doesn't throw away an hour of play.
 *
 * Storage is injected so the logic stays testable outside the browser; every access is guarded
 * because localStorage can be missing or throw (private windows, blocked site data).
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// v2: one stage per dimension (12 stages). v1 saves counted 8 stages, so their numbers mean other worlds now.
const STORAGE_KEY = 'curse-of-dimensionality.progress.v2';
/** Kept separately: finishing the loop resets progress but not the stories you have met. */
const STORIES_KEY = 'curse-of-dimensionality.stories.v2';
/** The 8-stage layout's key: its stages 0–4 (0D–4D) are the same worlds today. */
const OLD_STORIES_KEY = 'curse-of-dimensionality.stories.v1';

export class ProgressStore {
  constructor(
    private readonly storage: StorageLike | null,
    private readonly stageCount: number
  ) {}

  getFurthestStage(): number {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return 0;
      const value = (JSON.parse(raw) as { furthestStage?: unknown }).furthestStage;
      if (typeof value !== 'number' || !Number.isInteger(value)) return 0;
      return Math.max(0, Math.min(this.stageCount - 1, value));
    } catch {
      return 0;
    }
  }

  recordReached(stageIndex: number): void {
    if (stageIndex <= this.getFurthestStage()) return;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({ furthestStage: stageIndex }));
    } catch {
      // Storage unavailable: progress simply isn't persisted.
    }
  }

  /** Stages whose Watcher story the player has met (seen on a creature card). */
  getStoriesSeen(): Set<number> {
    try {
      // One-time move from the older save: keep the stories that are still the same worlds
      if (this.storage && this.storage.getItem(STORIES_KEY) === null) {
        const old = this.storage.getItem(OLD_STORIES_KEY);
        const seen = old ? (JSON.parse(old) as { seen?: unknown }).seen : null;
        if (Array.isArray(seen)) {
          const kept = seen.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= 4);
          this.storage.setItem(STORIES_KEY, JSON.stringify({ seen: kept.sort((a, b) => a - b) }));
        }
      }
      const raw = this.storage?.getItem(STORIES_KEY);
      if (!raw) return new Set();
      const value = (JSON.parse(raw) as { seen?: unknown }).seen;
      if (!Array.isArray(value)) return new Set();
      return new Set(
        value.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < this.stageCount)
      );
    } catch {
      return new Set();
    }
  }

  recordStorySeen(stageIndex: number): void {
    const seen = this.getStoriesSeen();
    if (seen.has(stageIndex)) return;
    seen.add(stageIndex);
    try {
      this.storage?.setItem(STORIES_KEY, JSON.stringify({ seen: [...seen].sort((a, b) => a - b) }));
    } catch {
      // Storage unavailable.
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function getBrowserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
