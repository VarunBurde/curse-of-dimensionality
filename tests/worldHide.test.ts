import { describe, expect, it } from 'vitest';
import { AGAIN, DECOYS, GUISES, HIDING, Hide, SEEK, SHOWN, decoys } from '../src/core/world/Hide';

const at = (x: number, z = 0, era = 0) => ({ x, y: 0, z, era });
type Who = (ReturnType<typeof at> | null)[];
/** A host and a friend's screen, joined the way the shared fields join them. */
const game = (who: Who) => {
  const host = new Hide(),
    guest = new Hide();
  let now = 0;
  const tick = (secs = 0.1) => {
    for (let t = 0; t < secs - 1e-6; t += 0.1) {
      now += 0.1;
      host.hearRow(1, guest.rows[1]);
      host.update(now, true, who);
      guest.hear(host.state);
      guest.hearRow(0, host.rows[0]);
      guest.hearRow(1, host.rows[1], true);
      guest.update(now, false, who);
    }
  };
  return { host, guest, tick, now: () => now };
};
const begun = (who: Who) => {
  const g = game(who);
  g.host.challenge(0);
  g.tick();
  if (who[2]) g.host.answer(2, true);
  g.guest.answer(1, true);
  g.tick(0.3);
  return g;
};

describe('hide and seek', () => {
  it('begins when a friend says yes, and nobody is found during the count', () => {
    const who: Who = [at(0), at(1), null],
      g = begun(who);
    expect([g.host.phase, g.guest.phase, g.guest.seeker]).toEqual([2, 2, 0]);
    expect(g.guest.hides(1) && g.host.guise(1) >= 0 && g.host.guise(0)).toBe(-1);
    g.tick(HIDING - 1);
    expect(g.host.found(1)).toBe(false);
    g.tick(1.5);
    expect(g.guest.phase).toBe(3);
    expect(g.guest.found(1)).toBe(true);
    expect(g.guest.told.map((t) => t.kind)).toEqual(['asked', 'begun', 'found', 'over']);
    g.tick(SHOWN + 0.5);
    expect(g.guest.phase).toBe(0);
    // (and next time the other one looks)
    g.guest.challenge(1);
    g.tick(0.3);
    g.host.answer(0, true);
    g.tick(0.3);
    expect(g.guest.seeker).toBe(1);
  });
  it('is won by whoever is still hidden at the end', () => {
    const g = begun([at(0), at(20), null]);
    g.tick(HIDING + SEEK + 0.5);
    expect([g.guest.phase, g.guest.found(1)]).toEqual([3, false]);
  });
  it('lets whoever is found help to look', () => {
    const who: Who = [at(0), at(1), at(25)],
      g = begun(who);
    g.tick(HIDING + 0.5);
    expect([g.host.phase, g.host.seeks(1), g.host.hides(2)]).toEqual([2, true, true]);
    who[1] = at(25, 1);
    g.tick(0.3);
    expect([g.host.phase, g.host.found(2)]).toEqual([3, true]);
  });
  it('ends when the seeker goes, and never begins on a no', () => {
    const who: Who = [at(0), at(20), null],
      g = begun(who);
    who[0] = null;
    g.tick(0.2);
    expect(g.host.phase).toBe(3);
    const no = game([at(0), at(1), null]);
    no.host.challenge(0);
    no.tick();
    no.guest.answer(1, false);
    no.tick(0.3);
    expect(no.host.phase).toBe(0);
  });
  it('goes on when the seeker of three leaves: a hider counts, and looks for the other', () => {
    const who: Who = [at(0), at(20), at(30)],
      g = begun(who);
    g.tick(HIDING + 1);
    g.host.quit(0);
    g.tick(0.3);
    expect([g.guest.phase, g.guest.seeker, g.guest.has(0), g.guest.hides(2)]).toEqual([2, 1, false, true]);
    expect(g.guest.waits(g.now())).toBeGreaterThan(AGAIN - 1);
    expect(g.guest.left(g.now())).toBeGreaterThan(SEEK);
    expect(g.guest.told.at(-1)).toEqual({ kind: 'takes', who: 1 });
    who[1] = at(30, 1);
    g.tick(1);
    expect(g.host.found(2)).toBe(false); // (not during the count)
    g.tick(AGAIN);
    expect(g.guest.told.slice(-2)).toEqual([{ kind: 'found', who: 2 }, { kind: 'over', left: false }]);
  });
  it('says that somebody left only when that ended it', () => {
    const who: Who = [at(0), at(1), at(25)],
      g = begun(who);
    g.tick(HIDING + 0.5);
    g.host.quit(0); // (the friend who was found looks on alone)
    g.tick(0.3);
    expect(g.guest.phase).toBe(2);
    who[1] = at(25, 1);
    g.tick(0.3);
    expect(g.guest.told.at(-1)).toEqual({ kind: 'over', left: false });
    const h = begun([at(0), at(1), at(25)]);
    h.tick(HIDING + 0.5);
    h.host.quit(2); // (the last who hid)
    h.tick(0.3);
    expect(h.guest.told.at(-1)).toEqual({ kind: 'over', left: true });
  });
  it('lets a hider become something else, on every screen', () => {
    const g = begun([at(0), at(20), null]),
      was = g.host.guise(1);
    g.guest.change(1);
    g.tick(0.2);
    expect(g.host.guise(1)).toBe((was + 1) % GUISES.length);
    expect(g.guest.guise(1)).toBe(g.host.guise(1));
  });
  it('believes nothing broken', () => {
    const h = new Hide();
    for (const v of [null, [1], [1, 9, 0, 0, 3, 0, 0, 0, 0, 0], [1, 2, -1, 0, 3, 0, 0, 0, 0, 0], [1, 2, 0, 0, 3, NaN, 0, 0, 0, 0]]) h.hear(v);
    h.hearRow(1, [1, 2, -1, 0, 0]);
    expect([h.state[0], h.rows[1][0]]).toEqual([0, 0]);
  });
  it('sets the same things about for everybody, only where there is room', () => {
    const free = (x: number) => x > 0,
      a = decoys(3, 0, 0, free);
    expect(a).toEqual(decoys(3, 0, 0, free));
    expect(a.every((d) => d.x > 0 && Math.hypot(d.x, d.z) <= 40)).toBe(true);
    expect(a.length).toBeGreaterThan(8);
    expect(decoys(4, 0, 0, () => true).length).toBe(DECOYS);
  });
});
