import { describe, expect, it } from 'vitest';
import { DEEDS } from '../src/core/world/Deeds';
import { FABLED } from '../src/core/world/Fabled';
import { BEATS, driftAt, quarryAt } from '../src/core/world/Journey';
import { ASCENT_SITES, SEA, ground } from '../src/core/world/Land';
import { HEARTHS, STALLS } from '../src/core/world/Larder';
import { countryOf } from '../src/core/world/Missions';
import { RAMP } from '../src/core/world/Ramps';
import { Realm } from '../src/core/world/Realm';
import { roadNear } from '../src/core/world/Roads';
import { CAMPS, CAMP_R } from '../src/core/world/Sites';
import { FOLK, QUESTS, SEEDS, STEEDS } from '../src/core/world/Towns';
import { WONDERS } from '../src/core/world/Countries';
import { WYRMS } from '../src/core/world/Wyrms';

/** Where the lost words blow, and where the grey coat rides, in the story: not through the boards. */
const paths = Array.from({ length: 1500 }, (_, k) => [...[0, 1, 2, 3].map((i) => driftAt(i, k * 0.2)), quarryAt(k * 0.2)]).flat();

describe('where the ramps stand', () => {
  const r = new Realm(),
    boards = new Set(r.towns.filter((s) => s.look === 'plank' && r.ramps.some((p) => Math.abs((s.x - p.x) * p.dz - (s.z - p.z) * p.dx) < 0.01 && (s.x - p.x) * p.dx + (s.z - p.z) * p.dz > 0 && (s.x - p.x) * p.dx + (s.z - p.z) * p.dz < RAMP.long))),
    others = r.towns.filter((s) => !boards.has(s)),
    busy = [...FOLK, ...STEEDS, ...SEEDS, ...STALLS, ...HEARTHS, ...FABLED, ...WONDERS, ...QUESTS.flatMap((q) => q.spots), ...DEEDS, ...DEEDS.flatMap((d) => d.spots), ...BEATS.flatMap((b) => b.spots)],
    walled = (x: number, z: number, gap: number, over = -Infinity) => others.some((s) => s.y1 > over && Math.abs(s.x - x) < Math.max(s.hx, s.r) + gap && Math.abs(s.z - z) < Math.max(s.hz, s.r) + gap);
  it('has the boards of all of them among the solids', () => expect(boards.size).toBe(r.ramps.length * RAMP.boards));
  for (const p of r.ramps)
    it(`is dry, clear and out of the way: town ${p.town}`, () => {
      for (let s = -14; s <= RAMP.long + 6; s += 2)
        for (const w of [-3, 0, 3]) {
          const x = p.x + p.dx * s + p.dz * w,
            z = p.z + p.dz * s + p.dx * w,
            g = ground(x, z),
            at = `${s} along, ${w} aside`;
          expect(countryOf(x, z), at).toBe(p.town);
          expect(g, at).toBeGreaterThan(SEA + 0.8);
          // (level enough to ride on to, and never up through the boards)
          expect(g, at).toBeLessThan(s < 0 ? p.y + 3.5 : p.y + 0.6 + (s / RAMP.long) * RAMP.high);
          expect(walled(x, z, 3.5), at).toBe(false);
          expect(ASCENT_SITES.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 12) || CAMPS.some((c) => Math.hypot(c.x - x, c.z - z) < CAMP_R + 3), at).toBe(false);
          expect(busy.some((b) => Math.hypot(b.x - x, b.z - z) < 5) || WYRMS.some((b) => Math.hypot(b.x - x, b.z - z) < 32), at).toBe(false);
          if (s >= 0) expect(roadNear(x, z), at).toBeGreaterThan(3);
          if (s >= 0) expect(paths.some((b) => Math.hypot(b.x - x, b.z - z) < 3), at).toBe(false);
        }
      const lip = p.y + RAMP.high;
      for (let s = RAMP.long; s <= RAMP.long + 100; s += 4) {
        const x = p.x + p.dx * s,
          z = p.z + p.dz * s;
        expect([countryOf(x, z), ground(x, z) < lip - 1, walled(x, z, 2.5, lip - 1), ASCENT_SITES.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2)], `${s - RAMP.long} m beyond`).toEqual([p.town, true, false, false]);
      }
    });
});
