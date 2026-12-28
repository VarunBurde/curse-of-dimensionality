import { describe, expect, it } from 'vitest';
import { SEA, ground } from '../src/core/world/Land';
import { STRAIGHTS } from '../src/core/world/Outland';
import { Reckon, isGoing, type Going } from '../src/net/Reckon';

const road = STRAIGHTS.find((r) => r.kind === 'x')!;
/** A friend rides round a bend at this pace, their word 80 ms old give or take 40, one in fifty lost, by a clock of their own. */
function chase(v: number, turn: number) {
  const r = new Reckon(),
    at = (t: number) => {
      const a = turn * t;
      return turn ? { x: 1000 + (v / turn) * Math.sin(a), z: road.at + (v / turn) * (1 - Math.cos(a)), vx: v * Math.cos(a), vz: v * Math.sin(a) } : { x: 1000 + v * t, z: road.at, vx: v, vz: 0 };
    };
  let seed = 5,
    heard = { t: 0, x: 0, z: 0, go: [] as Going },
    most = 0;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    post: { due: number; t: number }[] = [];
  for (let i = 0; i < 60 * 8; i++) {
    const t = i / 60;
    if (!(i % 4) && dice() > 0.02) post.push({ due: t + 0.04 + dice() * 0.08, t });
    for (const p of post) if (p.due <= t && p.t > heard.t) {
      const s = at(p.t);
      heard = { t: p.t, x: s.x, z: s.z, go: [p.t + 500, s.vx, 0, s.vz] };
    }
    if (!heard.go.length) continue;
    expect(r.tell(heard.x, ground(heard.x, heard.z), heard.z, heard.go, t, 0.08)).toBe(true);
    if (t > 2) most = Math.max(most, Math.hypot(r.x - at(t).x, r.z - at(t).z));
  }
  return most;
}
describe('where a friend is by now', () => {
  it('is known to a few metres at full speed, straight on and round a bend, over a slow and uneven link', () => {
    expect(chase(222, 0)).toBeLessThan(6);
    expect(chase(222, 0.25)).toBeLessThan(7);
    expect(chase(111, -0.4)).toBeLessThan(5);
  });
  it('is found again at once after either page has stood still for a moment', () => {
    const r = new Reckon();
    for (let i = 0; i < 100; i++) r.tell(1000 + i * 14, 5, road.at, [i / 15, 210, 0, 0], i / 15 + 0.08, 0.08);
    expect(r.x).toBeCloseTo(1000 + 99 * 14 + 210 * 0.08, 1);
    for (let i = 100; i < 104; i++) r.tell(1000 + i * 14, 5, road.at, [i / 15 - 0.25, 210, 0, 0], i / 15 + 0.08, 0.08);
    expect(r.x).toBeCloseTo(1000 + 103 * 14 + 210 * 0.08, 1);
  });
  it('is where they said, when they are slow or have an older page open', () => {
    const r = new Reckon();
    expect(r.tell(1, 2, 3, [], 0, 0.1)).toBe(false);
    expect(r.tell(1, 2, 3, undefined, 0, 0.1)).toBe(false);
  });
  it('comes to a stand soon when nothing more is heard, and never goes under the ground', () => {
    const r = new Reckon(),
      go: Going = [3, 200, -30, 0],
      y = ground(1000, road.at) + 2;
    for (let t = 0; t < 5; t += 1 / 60) r.tell(1000, y, road.at, go, t, 0.05), expect(r.y).toBeGreaterThanOrEqual(Math.max(SEA, ground(r.x, r.z)) - 1e-9);
    expect(r.x).toBeCloseTo(1080, 3);
    expect(r.vx).toBe(0);
  });
  it('believes only what can be', () => {
    for (const v of [[], [1, 2, 3, 4], [0, 236, 24, 0]]) expect(isGoing(v)).toBe(true);
    for (const v of [null, 'x', {}, [1, 2, 3], [1, 2, 3, NaN], [1, 1e9, 0, 0], [-1, 0, 0, 0], [1, 2, 3, '4'], [1, 0, 900, 0]]) expect(isGoing(v)).toBe(false);
  });
});
