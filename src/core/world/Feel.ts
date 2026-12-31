/** Seconds within which one blow follows on from the last. */
export const STREAK_GAP = 1.5;

/** Blows that come one after another sound a little higher each time. */
export class Streak {
  private n = 0;
  private at = -Infinity;

  /** The pitch of a blow landing now: 1, then 0.07 more for each that follows, up to eight. */
  next(now: number): number {
    const since = Math.abs(now - this.at); // (joining a friend can set the clock back)
    if (since > STREAK_GAP) this.n = 0;
    else if (since > 0.03) this.n = Math.min(8, this.n + 1); // (one sweep through a crowd is one step)
    this.at = now;
    return 1 + 0.07 * this.n;
  }
}

/** How far a shaken eye is turned about one axis (0 up and down, 1 across, 2 rolled), in radians: the square of the shake, so that small knocks stay small. */
export function sway(shake: number, t: number, axis: number): number {
  return (0.025 * Math.min(1.3, shake) ** 2 * (Math.sin(t * (53 + axis * 7) + axis * 2.1) + 0.6 * Math.sin(t * (89 - axis * 5) + axis * 4.3))) / 1.6;
}
