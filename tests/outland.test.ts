import { describe, expect, it } from 'vitest';
import { countryAt } from '../src/core/world/Countries';
import { HALF, SPAN, apart, wrap } from '../src/core/world/Globe';
import { SEA, WORLD_R, ground, steep, terrainAt } from '../src/core/world/Land';
import { CAUSEWAYS, CAUSEWAY_HALF, FADE, FLAT, HIGHWAYS, HIGHWAY_HALF, LAKES, LANDING, LEVELS, MESAS, OUTLANDS, STRAIGHTS, highwayNear, outTerrain, outland, shoreOf } from '../src/core/world/Outland';
import { roadNear } from '../src/core/world/Roads';

/** The homeland as it was before there was anything past the sea: x, z, height. */
const BEFORE = [
  [58, 0, 3.106531], [-74, 68, 1.2], [11, -130, 1.022524], [94, 122, 1.2], [-172, -30, 1.2], [163, -104, 1.101756], [-55, 203, 1.745552], [-104, -200, 3.948829], [226, 82, 1.220289], [-235, 97, 4.909947], [113, -242, 1.2], [84, 267, 2.286113], [-252, -146, 2.212976], [296, -65, 2.733723], [-181, 257, 2.617848], [-42, -322, 1.378509], [256, 216, 1.576926], [-345, 14, 4.95103], [251, -250, 5.886958], [-17, 364, 2.86028], [-239, -287, 4.72384], [379, 51, 3.943915], [-321, 224, 1.375471], [88, -390, 7.286161], [203, 354, 2.36424], [-397, -127, 0.386796], [385, -178, 14.2], [-167, 399, 5.788624], [-149, -414, 5.421764], [397, 208, 8.627975], [-441, 116, 3.11001], [250, -389, 4.835303], [80, 463, 1.2], [-378, -292, 21.638667], [483, -40, 7.779855], [-334, 361, 10.554346], [2, -498, 8.803143], [339, 374, 7.795725], [-510, -47, 5.096983], [413, -313, 5.76008], [-94, 517, 5.709652], [-283, -450, 0.625897], [-484, 248, 2.203539], [191, -516, 2.445195], [210, 515, 2.352702], [-508, -241, -4.244452], [543, -168, 0.936204], [-290, 496, -0.585295], [478, 339, -0.886876], [-587, 73, -9.923343], [387, -455, -6.512484], [22, 603, -11.539034], [-428, -434, -8.118447], [614, 31, -5.788801], [-478, 395, -11.335276], [86, -620, -9.69909], [358, 520, -9.384831],
];
/** Every step of a highway, past the homeland, with which way it runs. */
function ride(step: number, see: (x: number, z: number, ux: number, uz: number, name: string) => void): void {
  for (const h of HIGHWAYS)
    for (let i = 1; i < h.points.length; i++) {
      const [ax, az] = h.points[i - 1],
        [bx, bz] = h.points[i],
        long = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < long; s += step) see(ax + ((bx - ax) * s) / long, az + ((bz - az) * s) / long, (bx - ax) / long, (bz - az) / long, h.name);
    }
}

describe('the outland', () => {
  it('leaves the homeland as it was', () => {
    for (const [x, z, y] of BEFORE) expect(ground(x, z), `${x}, ${z}`).toBeCloseTo(y, 5);
    expect(ground(WORLD_R, 0)).toBeLessThan(-2);
    expect(terrainAt(195, -15)).toBe('desert');
    expect(countryAt(-10, -400).land?.name).toBe('The blossom country');
  });
  it('comes back to itself after a whole turn, from any number', () => {
    for (let i = 0; i < 600; i++) {
      const x = Math.round((((i * 0.7548776) % 1) - 0.5) * SPAN),
        z = Math.round((((i * 0.5698402) % 1) - 0.5) * SPAN);
      expect(ground(x + SPAN, z - 2 * SPAN)).toBe(ground(x, z));
      expect(highwayNear(x - SPAN, z + SPAN)).toBe(highwayNear(x, z));
      expect(roadNear(x + SPAN, z)).toBe(roadNear(x, z));
      expect(terrainAt(x, z + SPAN)).toBe(terrainAt(x, z));
      const much = countryAt(x, z).much;
      expect(countryAt(x + SPAN, z).much).toBe(much);
    }
  });
  it('has no step and no fold at the seams, nor at the edge of the homeland', () => {
    const e = 0.01,
      same = (at: (d: number) => number, where: string): void => {
        expect(Math.abs(at(e) - at(-e)), where).toBeLessThan(0.08);
        // the slope on one side and on the other
        expect(Math.abs((at(1.01) - at(0.01)) - (at(-0.01) - at(-1.01))), where).toBeLessThan(0.15);
      };
    for (let v = -HALF; v < HALF; v += 7.3) {
      same((d) => ground(HALF + d, v), `x seam, ${v}`);
      same((d) => ground(v, HALF + d), `z seam, ${v}`);
      const s = steep(HALF - 0.1, v),
        t = steep(-HALF + 0.1, v);
      expect(Math.hypot(s.nx - t.nx, s.nz - t.nz)).toBeLessThan(0.05);
      const a = (v / HALF) * Math.PI;
      same((d) => ground(Math.cos(a) * (WORLD_R + d), Math.sin(a) * (WORLD_R + d)), `shore, ${a}`);
    }
  });
  it('is whole everywhere: no step anywhere in it', () => {
    for (let i = 0; i < 60000; i++) {
      const x = (((i * 0.7548776) % 1) - 0.5) * SPAN,
        z = (((i * 0.5698402) % 1) - 0.5) * SPAN;
      if (Math.hypot(x, z) > WORLD_R + 1) expect(Math.abs(outland(x + 0.02, z + 0.02) - outland(x, z)), `${x}, ${z}`).toBeLessThan(0.15);
    }
  });
  it('is mostly open: nine parts in ten can be crossed flat out, and it is nearly all dry', () => {
    let all = 0,
      gentle = 0,
      dry = 0;
    for (let x = -HALF; x < HALF; x += 31)
      for (let z = -HALF; z < HALF; z += 31) {
        if (Math.hypot(x, z) < 780) continue;
        all++;
        if (steep(x, z).ny > 0.98) gentle++;
        if (ground(x, z) > SEA) dry++;
      }
    expect(gentle / all).toBeGreaterThan(0.9);
    expect(dry / all).toBeGreaterThan(0.95);
  });
  it('is parted from the homeland by the sea, but for six dry causeways', () => {
    for (let d = 0; d < 360; d++) {
      const a = (d * Math.PI) / 180,
        off = Math.min(...CAUSEWAYS.map((c) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)))));
      if (off * 660 > 40) expect(ground(Math.cos(a) * 660, Math.sin(a) * 660), `${d}°`).toBeLessThan(SEA - 2);
      expect(ground(Math.cos(a) * 775, Math.sin(a) * 775), `${d}°`).toBeGreaterThan(SEA);
    }
    for (const a of CAUSEWAYS)
      for (let r = LANDING; r < 900; r += 1)
        for (const side of [-CAUSEWAY_HALF, 0, CAUSEWAY_HALF]) expect(ground(Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side), `${a}, ${r}, ${side}`).toBeGreaterThan(SEA + 1);
  });
  it('has two loops and more each way round the world that close on themselves', () => {
    for (const kind of ['x', 'z'] as const) {
      const loops = HIGHWAYS.filter((h) => h.kind === kind && h.closed);
      expect(loops.length).toBeGreaterThanOrEqual(2);
      for (const h of loops) {
        const [ax, az] = h.points[0],
          [bx, bz] = h.points[h.points.length - 1];
        expect([bx - ax, bz - az].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual(kind === 'x' ? [SPAN, 0] : [0, SPAN]);
        // and go over the seam without a kink
        const p = h.points[1],
          q = h.points[h.points.length - 2],
          turn = Math.atan2(p[1] - az, p[0] - ax) - Math.atan2(bz - q[1], bx - q[0]);
        expect(Math.abs(turn)).toBeLessThan(0.02);
      }
    }
    const ring = HIGHWAYS.find((h) => h.kind === 'ring')!;
    expect(apart(...ring.points[0], ...ring.points[ring.points.length - 1])).toBeLessThan(1e-6);
    // each causeway comes out on the first loop it meets
    for (const h of HIGHWAYS.filter((l) => l.kind === 'link')) {
      const [x, z] = h.points[h.points.length - 1];
      expect(Math.min(...HIGHWAYS.filter((l) => l.kind === 'x' || l.kind === 'z').flatMap((l) => l.points.map((p) => apart(x, z, p[0], p[1]))))).toBeLessThan(12);
    }
  });
  it('keeps every highway dry, level across, and gentle enough for 799 km/h', () => {
    const most = (799 / 3.6) ** 2;
    ride(4, (x, z, ux, uz, name) => {
      const y = ground(x, z);
      expect(highwayNear(x, z), name).toBeLessThan(0.1);
      expect(y, name).toBeGreaterThan(SEA + 1);
      if (Math.hypot(x, z) < WORLD_R + 8) return;
      const a = ground(x - ux * 5, z - uz * 5),
        b = ground(x + ux * 5, z + uz * 5);
      expect(Math.abs(b - a) / 10, name).toBeLessThan(0.06);
      // over a crest the ground falls away no faster than whoever rides it does (22 m/s²)
      expect((Math.abs(a + b - 2 * y) / 25) * most, `${name} ${x} ${z}`).toBeLessThan(22);
      const l = ground(x + uz * HIGHWAY_HALF, z - ux * HIGHWAY_HALF),
        r = ground(x - uz * HIGHWAY_HALF, z + ux * HIGHWAY_HALF);
      expect(Math.abs(l - r) / (2 * HIGHWAY_HALF), name).toBeLessThan(0.06);
      expect(roadNear(x + uz * HIGHWAY_HALF * 0.9, z - ux * HIGHWAY_HALF * 0.9)).toBeLessThan(2.8);
    });
  });
  it('runs dead straight where it says so', () => {
    for (const s of STRAIGHTS)
      for (let v = s.from; v <= s.to; v += 10) expect(s.kind === 'x' ? highwayNear(v, s.at) : highwayNear(s.at, v)).toBeLessThan(0.001);
  });
  it('has level places that are level, lakes with water in them, and mesas to hide behind', () => {
    for (const l of LEVELS) {
      expect(highwayNear(l.x, l.z)).toBeGreaterThan(l.r + FLAT);
      for (let i = 0; i < 40; i++) expect(ground(l.x + Math.cos(i) * l.r * 0.98 * ((i % 5) / 4), l.z + Math.sin(i) * l.r * 0.98 * ((i % 5) / 4))).toBeCloseTo(l.h, 1);
    }
    expect(LAKES.length).toBeGreaterThanOrEqual(5);
    for (const l of LAKES) expect(shoreOf(l)).toBeGreaterThan(30);
    expect(MESAS.length).toBeGreaterThanOrEqual(6);
    for (const m of MESAS) {
      const top = ground(m.x, m.z),
        away = (k: number): number => ground(m.x + m.ux * k * (m.r + 16), m.z + m.uz * k * (m.r + 16));
      expect(top - away(-1)).toBeGreaterThan(10);
      // the long side can be ridden up
      for (let d = 0; d < m.r + 118; d += 4) expect(steep(m.x + m.ux * d, m.z + m.uz * d).ny).toBeGreaterThan(0.8);
    }
  });
  it('has countries that keep apart, each with its own land', () => {
    OUTLANDS.forEach((c, i) => {
      expect(outTerrain(c.x, c.z)).toBe(c.terrain);
      expect(countryAt(c.x, c.z).land).toBe(c);
      for (const d of OUTLANDS.slice(i + 1)) expect(apart(c.x, c.z, d.x, d.z), `${c.name}, ${d.name}`).toBeGreaterThanOrEqual(c.r + d.r + 2 * FADE);
    });
    expect(OUTLANDS.some((c) => wrap(c.z + c.r) !== c.z + c.r)).toBe(true);
    expect(OUTLANDS.some((c) => wrap(c.x + c.r) !== c.x + c.r)).toBe(true);
  });
  it('costs no more than about twice the homeland', () => {
    const time = (at: (i: number) => [number, number]): number => {
      const P = Array.from({ length: 20000 }, (_, i) => at(i));
      let best = 1e9,
        sum = 0;
      for (let k = 0; k < 8; k++) {
        const t = performance.now();
        for (const [x, z] of P) sum += ground(x, z);
        best = Math.min(best, performance.now() - t);
      }
      expect(sum).not.toBeNaN();
      return best;
    };
    const home = time((i) => [Math.cos(i * 2.4) * Math.sqrt(i / 20000) * 530, Math.sin(i * 2.4) * Math.sqrt(i / 20000) * 530]),
      out = time((i) => [(((i * 0.7548776) % 1) - 0.5) * SPAN, (((i * 0.5698402) % 1) - 0.5) * SPAN]);
    // (a wide margin: other tests run at the same time)
    expect(out).toBeLessThan(home * 3);
  });
});
