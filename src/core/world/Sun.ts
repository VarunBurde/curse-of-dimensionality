/** Rising and setting, as parts of a day: the sun has the one stretch, the moon the other. */
const RISE = 0.93,
  SET = 0.61;
/** Where the light comes from at this hour (east is +x), and how strong it still is: nothing at the moment sun and moon change over. */
export function lightAt(hour: number, out: { x: number; y: number; z: number }): number {
  const day = (((hour - RISE) % 1) + 1) % 1,
    long = SET + 1 - RISE,
    s = day < long ? day / long : (day - long) / (1 - long),
    x = Math.cos(Math.PI * s),
    y = 0.1 + 0.9 * Math.sin(Math.PI * s),
    l = Math.hypot(x, y, 0.7);
  out.x = x / l;
  out.y = y / l;
  out.z = -0.7 / l;
  return Math.min(1, s * 12, (1 - s) * 12);
}
