/** In units of the thread half-width, independent of a player's screen size. */
export const CHIMES = [-0.76, 0.78, -0.15] as const;
export const CHIME_RADIUS = 0.16;

export function aligned(position: number, note: number): boolean {
  return Math.abs(position - CHIMES[note]) <= CHIME_RADIUS;
}

/** Each short key tap is a step. Slowing at the next chime makes long holds forgiving. */
export function swim(position: number, direction: number, tap: number, note: number, dt: number): number {
  const speed = aligned(position, note) ? 0.6 : 1.28;
  return Math.min(1, Math.max(-1, position + 0.115 * tap + direction * speed * dt));
}
