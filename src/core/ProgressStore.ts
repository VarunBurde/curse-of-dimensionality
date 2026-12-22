import { partsOf, type Part } from './Campaign';
import type { StageForm } from './Form';

/**
 * Remembers the furthest chamber a player has *earned* (by breaking out of the one before it),
 * and how far into it they are (level, puzzle, form), so closing the tab mid-odyssey doesn't throw
 * away an hour of play.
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

/** Where Continue picks the campaign up. */
export interface Checkpoint {
  stage: number;
  part: Part;
  /** The chamber's puzzle to start at, and the form it was reached in (each form has its own puzzles). */
  lock: number;
  form?: StageForm;
  /** Play time of this campaign. */
  seconds: number;
}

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
    this.write({ stage: stageIndex, part: 'chamber', lock: 0, seconds: this.checkpoint().seconds });
  }

  checkpoint(): Checkpoint {
    const stage = this.getFurthestStage();
    const start: Checkpoint = { stage, part: 'chamber', lock: 0, seconds: 0 };
    try {
      const v = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
      const whole = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
      return {
        stage,
        part: partsOf(stage).find((p) => p === v.part) ?? 'chamber',
        lock: whole(v.lock),
        form: v.form === 'human' || v.form === 'being' ? v.form : undefined,
        seconds: whole(v.seconds),
      };
    } catch {
      return start;
    }
  }

  /** Whether there is a campaign here to lose. */
  begun(): boolean {
    const at = this.checkpoint();
    return at.stage > 0 || at.part !== 'chamber' || at.lock > 0;
  }

  /** A puzzle of the furthest chamber is solved. Replays of earlier (or later) worlds leave the save alone. */
  recordLock(stage: number, lock: number, form: StageForm): void {
    const at = this.checkpoint();
    if (stage !== at.stage || at.part !== 'chamber' || (form === at.form && lock <= at.lock)) return;
    this.write({ ...at, lock, form });
  }

  /** The furthest chapter has moved on to `part` (only ever forward). */
  recordPart(stage: number, part: Part): void {
    const at = this.checkpoint();
    const order = partsOf(at.stage);
    if (stage !== at.stage || order.indexOf(part) <= order.indexOf(at.part)) return;
    this.write({ ...at, part, lock: 0, form: undefined });
  }

  addTime(seconds: number): void {
    if (seconds < 1) return;
    const at = this.checkpoint();
    this.write({ ...at, seconds: at.seconds + seconds });
  }

  private write({ stage, ...rest }: Checkpoint): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({ furthestStage: stage, ...rest }));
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
