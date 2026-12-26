import { describe, expect, it } from 'vitest';
import { CAMPAIGN_KEYS } from '../src/core/SaveSlots';
import { ANUMA, FRIEND, LEAVE, MINDS, TALKS_KEY, Talks, nameOf, unvoiced } from '../src/core/world/Talks';
import { FOLK } from '../src/core/world/Towns';

const plain = { lights: 0, sun: false, pal: '', wet: false, night: false };
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('talking with people', () => {
  it('everybody has a mind of their own, and it fits on the screen', () => {
    expect(MINDS.length).toBe(FOLK.length + 1);
    const all = MINDS.flatMap((m) => [m.back, m.warm, m.sun, m.pal, m.wet, m.night, m.bye, m.asks, ...m.topics.flat(), ...m.answers.flat(), ...(m.heard?.slice(1) ?? [])] as string[]);
    expect(new Set(all).size, 'nobody repeats anybody').toBe(all.length);
    for (const l of all) expect(l.length, l).toBeLessThan(190);
    for (const m of MINDS) {
      expect(m.pal).toContain('{pal}');
      for (const r of [...m.topics.map((t) => t[0]), ...m.answers.map((a) => a[0])]) expect(r.length, r).toBeLessThan(43);
      if (m.heard) expect(MINDS[m.heard[0]]).toBeDefined();
    }
  });
  it('can always be left, always goes on, and every topic can be reached', () => {
    MINDS.forEach((m, i) => {
      const t = new Talks();
      let turn = t.open(i, plain);
      const heard = new Set<string>();
      for (let n = 0; n < 12; n++) {
        expect(turn.replies.length).toBeGreaterThan(1);
        expect(turn.replies.length).toBeLessThan(4);
        turn.lines.forEach((l) => heard.add(l));
        turn = t.say(0);
      }
      for (const [, say] of m.topics) expect(heard.has(`${nameOf(i)}: ${say}`), say).toBe(true);
      expect(t.friend(i)).toBe(true);
      if (turn.replies.at(-1) !== LEAVE) turn = t.say(0);
      const bye = t.say(turn.replies.length - 1);
      expect([bye.lines[0].endsWith(m.bye), bye.replies.length, t.with]).toEqual([true, 0, -1]);
    });
  });
  it('they notice how you come, once', () => {
    const t = new Talks();
    t.open(1, plain);
    const how = { ...plain, sun: true, pal: 'the griffin' };
    expect(t.open(1, how).lines[0]).toContain(MINDS[1].sun);
    expect(t.open(1, how).lines[0]).toContain('the griffin');
    expect(t.open(1, how).lines[0]).not.toContain(MINDS[1].sun);
  });
  it('they remember your answer another day, and tell a neighbour', () => {
    const s = store(),
      t = new Talks();
    t.open(1, plain);
    t.say(0);
    const asked = t.say(0);
    expect(asked.lines[1]).toContain(MINDS[1].asks);
    expect(t.say(1).lines[0]).toContain(MINDS[1].answers[1][1]);
    expect(t.open(1, plain).lines[0]).not.toContain(MINDS[1].answers[1][2]);
    t.open(0, plain);
    t.save(s);
    const next = new Talks();
    next.load(s);
    expect(next.open(1, plain).lines[0]).toContain(MINDS[1].answers[1][2]);
    expect(next.open(0, plain).lines[0]).toContain(MINDS[0].heard![2]);
    expect(next.open(0, plain).lines[0]).not.toContain(MINDS[0].heard![2]);
  });
  it('the last topic is for friends', () => {
    const t = new Talks(),
      last = MINDS[2].topics.at(-1)![0];
    let turn = t.open(2, plain);
    for (let n = 0; n < FRIEND; n++) {
      expect(turn.replies).not.toContain(last);
      turn = t.say(0);
      if (!turn.replies.includes(LEAVE)) turn = t.say(0);
    }
    turn = t.say(0);
    expect([...turn.replies, ...t.open(2, plain).replies]).toContain(last);
    const all = new Talks();
    all.befriend();
    expect(all.friend(5)).toBe(true);
  });
  it('Anumā counts, and says what she has truly counted', () => {
    const t = new Talks();
    t.open(ANUMA, plain);
    t.picks.splice(0, 3, 7, 2, 1);
    expect(t.open(ANUMA, plain).lines[0]).toContain('you take the first. 7 times out of 10');
    const u = new Talks();
    u.open(ANUMA, plain);
    u.picks.splice(0, 3, 3, 4, 3);
    expect(u.open(ANUMA, plain).lines[0]).toContain('The second, 4 times');
  });
  it('a line with no recording is known for one, and the recorded ones are not', () => {
    expect(unvoiced(`${nameOf(0)}: ${MINDS[0].back}`)).toBe(true);
    expect(unvoiced(`${nameOf(0)}: ${FOLK[0].says[0]}`)).toBe(false);
    expect(unvoiced('Mohan the shepherd: With the griffin? The goats have decided not to notice. I shall do the same.')).toBe(true);
    expect(unvoiced('Nārada: Coats.')).toBe(false);
  });
  it('is kept with the rest of the game, and a spoilt save is an empty one', () => {
    expect(CAMPAIGN_KEYS).toContain(TALKS_KEY);
    const s = store();
    for (const bad of ['{', '[]', 'null', '{"folk":{"Meera":[1]},"picks":["x"]}']) {
      s.setItem(TALKS_KEY, bad);
      const t = new Talks();
      t.load(s);
      expect(t.known.every((k) => !k.met)).toBe(true);
    }
  });
});
