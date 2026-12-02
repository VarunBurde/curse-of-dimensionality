import { STAGE_CATALOG, StageMetadata } from './types';
import { stageMeta } from './StageMeta';
import { HintSystem } from './HintSystem';

export interface SplitRecord {
  stageIndex: number;
  dimTag: string;
  title: string;
  parSeconds: number;
  completedSeconds: number | null;
}

/**
 * Pure progression, speedrun split, and Ouroboros loop state director.
 * Decoupled from DOM/WebGL so it can be deterministically verified in automated tests.
 */
export class StageDirector {
  private currentStageIndex = 0;
  private currentLockIndex = 0;
  private totalRunSeconds = 0;
  private stageElapsedSeconds = 0;
  private runActive = false;
  private ouroborosCompletedCount = 0;
  private splits: SplitRecord[];
  readonly hintSystem: HintSystem;

  constructor(hintThresholdSeconds = 240) {
    this.hintSystem = new HintSystem(hintThresholdSeconds, 2.5);
    this.splits = this.createBlankSplits();
  }

  private createBlankSplits(): SplitRecord[] {
    return STAGE_CATALOG.map((meta) => ({
      stageIndex: meta.index,
      dimTag: meta.dimTag,
      title: meta.title,
      parSeconds: meta.parSeconds,
      completedSeconds: null,
    }));
  }

  startNewRun(startIndex = 0): StageMetadata {
    this.currentStageIndex = Math.max(0, Math.min(STAGE_CATALOG.length - 1, startIndex));
    this.currentLockIndex = 0;
    this.totalRunSeconds = 0;
    this.stageElapsedSeconds = 0;
    this.runActive = true;
    this.splits = this.createBlankSplits();
    this.hintSystem.resetLockTimer();
    return this.getCurrentStage();
  }

  jumpToStage(stageIndex: number): StageMetadata {
    this.currentStageIndex = Math.max(0, Math.min(STAGE_CATALOG.length - 1, stageIndex));
    this.currentLockIndex = 0;
    this.stageElapsedSeconds = 0;
    this.runActive = true;
    this.hintSystem.resetLockTimer();
    return this.getCurrentStage();
  }

  setLockIndex(lockIndex: number): void {
    const last = stageMeta(this.currentStageIndex).lockTitles.length - 1;
    const clamped = Math.max(0, Math.min(last, lockIndex));
    if (clamped !== this.currentLockIndex) {
      this.currentLockIndex = clamped;
      this.hintSystem.resetLockTimer();
    }
  }

  /**
   * Advances timers. Returns whether an automatic Ghost-Echo hint fired this frame.
   */
  tick(dt: number): boolean {
    if (!this.runActive) return false;
    this.totalRunSeconds += dt;
    this.stageElapsedSeconds += dt;
    return this.hintSystem.update(dt);
  }

  /**
   * Marks the current stage complete, records its speedrun split, and advances to the next stage.
   * Returns `{ finishedOuroboros, nextStage }`.
   */
  /** Ends the run without finishing a stage (leaving Earth after the journey's finale). */
  endRun(): void {
    this.runActive = false;
  }

  completeCurrentStage(): { finishedOuroboros: boolean; nextStage: StageMetadata } {
    const split = this.splits[this.currentStageIndex];
    if (split && split.completedSeconds === null) {
      split.completedSeconds = this.stageElapsedSeconds;
    }

    if (this.currentStageIndex >= STAGE_CATALOG.length - 1) {
      this.ouroborosCompletedCount += 1;
      this.runActive = false;
      return {
        finishedOuroboros: true,
        nextStage: STAGE_CATALOG[0],
      };
    }

    this.currentStageIndex += 1;
    this.currentLockIndex = 0;
    this.stageElapsedSeconds = 0;
    this.hintSystem.resetLockTimer();

    return {
      finishedOuroboros: false,
      nextStage: this.getCurrentStage(),
    };
  }

  getCurrentStage(): StageMetadata {
    return stageMeta(this.currentStageIndex);
  }

  getCurrentStageIndex(): number {
    return this.currentStageIndex;
  }

  getCurrentLockIndex(): number {
    return this.currentLockIndex;
  }

  getTotalRunSeconds(): number {
    return this.totalRunSeconds;
  }

  getStageElapsedSeconds(): number {
    return this.stageElapsedSeconds;
  }

  getSplits(): ReadonlyArray<SplitRecord> {
    return this.splits;
  }

  getOuroborosCompletedCount(): number {
    return this.ouroborosCompletedCount;
  }

  isRunActive(): boolean {
    return this.runActive;
  }

  static formatTime(seconds: number): string {
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    const tenths = Math.floor((clamped * 10) % 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
}
