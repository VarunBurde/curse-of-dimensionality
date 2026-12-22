/**
 * Non-verbal 2-second Ghost-Echo Hint System.
 * Triggers automatically after `thresholdSeconds` on a sub-lock without progress (two gentler
 * nudges come first, a third and two thirds of the way), or immediately via manual `[H]` intuition pulse.
 */
export class HintSystem {
  private lockElapsed = 0;
  private autoTriggeredForLock = false;
  private activeEchoRemaining = 0;
  /** 1 or 2 on the frame that step of help is due, else 0. (The third step is the echo itself.) */
  nudge: 0 | 1 | 2 = 0;
  readonly thresholdSeconds: number;
  readonly echoDurationSeconds: number;

  constructor(thresholdSeconds = 240, echoDurationSeconds = 2.4) {
    this.thresholdSeconds = thresholdSeconds;
    this.echoDurationSeconds = echoDurationSeconds;
  }

  resetLockTimer(): void {
    this.lockElapsed = 0;
    this.autoTriggeredForLock = false;
    this.activeEchoRemaining = 0;
  }

  /**
   * Advances hint timer. Returns true on the exact frame an automatic Ghost Echo should trigger.
   */
  update(dt: number): boolean {
    if (this.activeEchoRemaining > 0) {
      this.activeEchoRemaining = Math.max(0, this.activeEchoRemaining - dt);
    }

    const before = this.lockElapsed, third = this.thresholdSeconds / 3;
    this.lockElapsed += dt;
    const crossed = (at: number) => before < at && this.lockElapsed >= at;
    this.nudge = crossed(third * 2) ? 2 : crossed(third) ? 1 : 0;
    if (!this.autoTriggeredForLock && this.lockElapsed >= this.thresholdSeconds) {
      this.autoTriggeredForLock = true;
      this.activeEchoRemaining = this.echoDurationSeconds;
      return true;
    }
    return false;
  }

  triggerManualEcho(): void {
    this.activeEchoRemaining = this.echoDurationSeconds;
  }

  isEchoActive(): boolean {
    return this.activeEchoRemaining > 0;
  }

  getEchoIntensity(): number {
    if (this.activeEchoRemaining <= 0) return 0;
    const progress = 1 - this.activeEchoRemaining / this.echoDurationSeconds;
    // Smooth bell envelope with immediate visual response on trigger frame
    return Math.sin(Math.min(0.98, Math.max(0.06, progress)) * Math.PI);
  }

  getLockElapsed(): number {
    return this.lockElapsed;
  }

  /** Testing: pretend this much time has passed on the current lock. */
  debugSetLockElapsed(seconds: number): void {
    this.lockElapsed = seconds;
  }
}
