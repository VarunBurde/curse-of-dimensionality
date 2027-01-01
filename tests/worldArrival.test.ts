import { describe, expect, it } from 'vitest';
import { Arrival } from '../src/core/world/Arrival';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { FOLK } from '../src/core/world/Towns';

/** Falls into a new world, doing this all the way down. */
function fall(act: (w: Wish, t: number) => void = () => {}, gently = false) {
  const r = new Realm(), me = new Explorer(r), a = new Arrival(), dt = 1 / 60;
  r.misty = true;
  a.begin(me, gently);
  let t = 0, opened = 0;
  for (; a.on && t < 40; t += dt) {
    const w = still();
    act(w, t);
    if (a.steer(me, w)) opened = t;
    if (!a.on) break;
    r.clock += dt;
    me.update(dt, w);
  }
  return { me, t, opened, far: Math.hypot(me.x - FOLK[0].x, me.z - FOLK[0].z) };
}

describe('how a new traveller arrives', () => {
  it('comes down beside Tārā in about ten seconds, touching nothing', () => {
    const { me, t, opened, far } = fall();
    expect(me.grounded).toBe(true);
    expect(opened).toBeGreaterThan(1);
    expect(opened).toBeLessThan(3);
    expect(t).toBeGreaterThan(5);
    expect(t).toBeLessThan(13);
    expect(far).toBeLessThan(16);
  });
  it('opens the scarf sooner for who asks, and never leaves them out of breath', () => {
    const { me, opened } = fall((w, t) => (w.jump = t > 0.5 && t < 0.52));
    expect(opened).toBeLessThan(fall().opened);
    expect(me.tired).toBe(false);
  });
  it('always ends, whichever way one steers: on foot, in the lake, or on the side of something', () => {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [0, -1], [-0.7, -0.7]]) {
      const { me } = fall((w) => ((w.x = x), (w.z = z)));
      expect([x, z, me.grounded || me.mode === 'swim' || me.mode === 'climb']).toEqual([x, z, true]);
    }
  });
  it('spares the fall to who wants less motion', () => {
    expect(fall(undefined, true).opened).toBeLessThan(0.1);
  });
});
