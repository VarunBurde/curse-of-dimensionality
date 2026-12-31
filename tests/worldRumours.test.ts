import { describe, expect, it } from 'vitest';
import { EVERY_PLACE } from '../src/core/world/Found';
import { RUMOURS, rumourAt } from '../src/core/world/Rumours';
import { WAYMARKS } from '../src/core/world/Waymarks';

describe('what the townsfolk have heard of', () => {
  it('has a rumour for every place, that says which way and never its name', () => {
    expect(RUMOURS).toHaveLength(WAYMARKS.length);
    RUMOURS.forEach((r, i) => {
      expect(r).toContain('{way}');
      expect(r).not.toContain(WAYMARKS[i].name.replace(/^The /, ''));
    });
    expect(new Set(RUMOURS).size).toBe(RUMOURS.length);
  });
  it('tells of the nearest one not found and not told of, until there are none', () => {
    const w = WAYMARKS[4],
      first = rumourAt(w.x, w.z, 0, 0);
    expect(first).toBe(4);
    expect(rumourAt(w.x, w.z, 1 << 4, 0)).not.toBe(4);
    let told = 0;
    const all = new Set<number>();
    for (let n = 0; n < WAYMARKS.length; n++) {
      const i = rumourAt(0, 0, 0, told);
      all.add(i);
      told |= 1 << i;
    }
    expect(all.size).toBe(WAYMARKS.length);
    expect(rumourAt(0, 0, 0, told)).toBe(-1);
    expect(rumourAt(0, 0, EVERY_PLACE, 0)).toBe(-1);
  });
});
