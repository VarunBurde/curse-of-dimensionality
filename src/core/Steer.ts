/** Move a ground velocity toward (tx, tz) by at most `most`, so a body gathers speed and brakes. Changes `v`. */
export function steer(v: { x: number; y: number }, tx: number, tz: number, most: number): void {
  const dx = tx - v.x,
    dz = tz - v.y,
    gap = Math.hypot(dx, dz);
  if (gap <= most) {
    v.x = tx;
    v.y = tz;
    return;
  }
  v.x += (dx / gap) * most;
  v.y += (dz / gap) * most;
}
