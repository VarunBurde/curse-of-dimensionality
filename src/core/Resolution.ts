/**
 * Dynamic resolution, as console games do it: drop the render scale when frames run long, win it
 * back once they are steady. A scale that once dropped frames becomes the cap, so the picture does
 * not pump up and down; the cap creeps back up after a long calm spell (the scene may have changed),
 * and each time that retry fails the next calm spell must be twice as long.
 */
export class ResolutionGovernor {
  /** Smoothed frame time, ms. */
  private ms = 16.7;
  private wait = 2;
  private calm = 0;
  /** Seconds frames have run long without a break: the few stalls of a world being built are not a slow GPU. */
  private long = 0;
  /** Seconds of calm before retrying a higher cap, and time since the last retry. */
  private patience = 20;
  private sinceRetry = Infinity;
  private cap: number;
  scale: number;

  constructor(
    private max: number,
    private min = 1,
    private step = 0.25
  ) {
    this.scale = this.cap = max;
  }

  /** Feed one frame's dt (seconds); returns true when `scale` changed. */
  update(dt: number): boolean {
    this.ms += (dt * 1000 - this.ms) * 0.05;
    this.wait -= dt;
    const steady = this.ms < 18;
    this.long = this.ms > 20.5 ? this.long + dt : 0;
    this.calm = steady ? this.calm + dt : 0;
    this.sinceRetry += dt;
    if (this.calm > this.patience && this.cap < this.max) {
      this.cap = Math.min(this.max, this.cap + this.step);
      this.calm = 0;
      this.sinceRetry = 0;
    }
    if (this.wait > 0) return false;
    let next = this.scale;
    if (this.long > 1 && this.scale > this.min) {
      next = Math.max(this.min, this.scale - this.step);
      this.cap = next;
      if (this.sinceRetry < 10) this.patience = Math.min(160, this.patience * 2);
    } else if (steady && this.scale < this.cap) next = Math.min(this.cap, this.scale + this.step);
    if (next === this.scale) return false;
    this.scale = next;
    // Let the average settle on the new scale before judging it again.
    this.ms = 16.7;
    this.long = 0;
    this.wait = 1.5;
    return true;
  }
}
