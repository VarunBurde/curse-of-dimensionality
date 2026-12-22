import { describe, expect, it } from 'vitest';
import { Climb, idle, SWING_R } from '../src/core/story/Climb';
import { AHEAD, course } from '../src/core/story/Course';

/** Leaps for the first root of a crossing holding on, and lets go `after` seconds on each root. */
function cross(dim: number, i: number, after: number) {
  const k = course(dim),
    start = k.route[i - 1],
    bank = k.route.slice(i).find((n) => n.act !== 'vine')!,
    [fx, fz] = AHEAD[start.dir],
    c = new Climb(dim),
    r = c.me;
  Object.assign(c, { chase: () => {} }); // (set down here, not climbed here: the last stretch's tide would think you late)
  Object.assign(r, { x: start.x - fx * 2, y: start.y + 0.02, z: start.z - fz * 2, leg: c.legAt(start.x, start.z) });
  let jumped = false,
    left = 0,
    wide = 0;
  for (let t = 0; t < 14; t += 1 / 60) {
    const o = { ...idle(), x: fx, z: fz };
    if (!jumped && (r.x - start.x) * fx + (r.z - start.z) * fz > -0.1) o.jump = jumped = true;
    if (r.mode === 'vine') {
      wide = Math.max(wide, r.swing);
      if (r.t >= after && r.t < after + 1 / 50) o.jump = true;
    }
    const before = r.mode;
    c.update(1 / 60, o);
    if (before === 'vine' && c.me.mode === 'free') left = Math.hypot(r.vx, r.vz);
    if (c.me.mode === 'fallen') return { over: false, left, wide };
    if (jumped && r.grounded && (r.x - bank.x) * fx + (r.z - bank.z) * fz > -1.8) return { over: true, left, wide };
  }
  return { over: false, left, wide };
}
const crossings = (dim: number) => course(dim).route.flatMap((n, i, a) => (n.act === 'vine' && a[i - 1].act !== 'vine' ? [i] : []));

describe('Swinging on a root', () => {
  it('gets you over whenever you let go: at once, on the way back, or after a long swing', () => {
    for (let dim = 0; dim < 12; dim++) for (const i of crossings(dim)) for (let t = 0; t < 3; t += 0.25) expect(cross(dim, i, t).over, `${dim}D node ${i} after ${t}`).toBe(true);
  });
  it('builds while you hold the way you swing, and pays you back in speed', () => {
    const [i] = crossings(0),
      early = cross(0, i, 0),
      late = cross(0, i, 2.6);
    expect(late.wide).toBeGreaterThan(early.wide * 1.3);
    expect(late.left).toBeGreaterThan(early.left);
  });
  it('keeps the speed you arrive with and never snaps you about', () => {
    const [i] = crossings(0),
      c = new Climb(0),
      s = course(0).route[i - 1],
      [fx, fz] = AHEAD[s.dir],
      r = c.me;
    Object.assign(r, { x: s.x - fx * 2, y: s.y + 0.02, z: s.z - fz * 2, leg: c.legAt(s.x, s.z) });
    let far = 0,
      came = 0;
    for (let t = 0; t < 2.5; t += 1 / 60) {
      const [x, y, z, v] = [r.x, r.y, r.z, Math.hypot(r.vx, r.vz)],
        o = { ...idle(), x: fx, z: fz, jump: r.mode === 'free' && r.grounded && (r.x - s.x) * fx + (r.z - s.z) * fz > -0.1 };
      c.update(1 / 60, o);
      if (r.mode === 'vine' && !came) (came = v), expect(r.spin * SWING_R).toBeGreaterThan(v * 0.8);
      if (r.mode === 'vine') far = Math.max(far, Math.hypot(r.x - x, r.y - y, r.z - z));
    }
    expect(came).toBeGreaterThan(3);
    expect(far).toBeLessThan(0.35);
  });
  it('never repeats a crossing twice running', () => {
    for (let dim = 0; dim < 12; dim++) {
      const k = course(dim).route,
        kinds = crossings(dim).map((i) => `${k[i + 1].act === 'vine'} ${(k.slice(i).find((n) => n.act !== 'vine')!.y - k[i - 1].y).toFixed(1)}`);
      kinds.slice(1).forEach((x, j) => expect(x, `${dim}D`).not.toBe(kinds[j]));
    }
  });
});
