/**
 * Non-verbal 2-second Ghost-Echo Hint System.
 * Triggers automatically after `thresholdSeconds` (default 240s = 4 minutes) on a sub-lock
 * without progress, or immediately via manual `[H]` intuition pulse.
 */
export class HintSystem {
  private lockElapsed = 0;
  private autoTriggeredForLock = false;
  private activeEchoRemaining = 0;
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

    this.lockElapsed += dt;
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
