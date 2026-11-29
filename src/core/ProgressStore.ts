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

const STORAGE_KEY = 'curse-of-dimensionality.progress.v1';
/** Kept separately: finishing the loop resets progress but not the stories you have met. */
const STORIES_KEY = 'curse-of-dimensionality.stories.v1';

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
