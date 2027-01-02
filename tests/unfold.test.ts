import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../src/core/ProgressStore';
import { Course, DIMS, FIRST_LEAD, LEAD, chances, dice, presses, through, type Wall } from '../src/core/unfold/Course';
import { CLOSE, EARLY, LATE, PERFECT, Run, wayTo, type Told } from '../src/core/unfold/Run';
import { LOOSE, boast, challenge, pathCode, pathFrom, rarity, rivalFrom, tidyName, today } from '../src/core/unfold/Share';
import { Records, SCARVES } from '../src/core/unfold/Records';
import { Heat, RACERS, ROOM, SILENT, newRoom } from '../src/core/unfold/Heat';

const memory = (): StorageLike & { kept: Map<string, string> } => {
  const kept = new Map<string, string>();
  return { kept, getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) };
};
/** Someone who looks for 0.2 s after each wall, then presses a key every 0.12 s, and strikes `off` seconds from the beat. */
function fly(run: Run, until: (r: Run) => boolean, { hz = 60, off = 0, wait = 0.2, each = 0.12 } = {}): Told[] {
  const told: Told[] = [];
  let ready = 0,
    seen = -1;
  for (let t = 0; run.alive && !until(run) && t < 600; t += 1 / hz) {
    run.advance(t);
    told.push(...run.did.splice(0));
    const w = run.ahead;
    if (w.index !== seen) (seen = w.index), (ready = Math.max(t, w.index ? t : 0) + (w.dim === 7 || w.dim === 10 ? 0.06 : wait));
    if (w.kind !== 'wall') {
      if (t >= w.t + off && t - 1 / hz < w.t + off) run.act('tap');
    } else if (t >= ready && run.stretch.dim === w.dim) {
      const [next] = wayTo(run, w);
      if (next) run.act(next), (ready = t + each);
    }
  }
  told.push(...run.did.splice(0));
  return told;
}
const built = (seed: number, walls = 260): Wall[] => {
  const c = new Course(seed, DIMS);
  c.wall(walls);
  return c.walls;
};

describe('the walls of Unfold', () => {
  it('are the same for everybody on the same day, and others the next', () => {
    const strip = (w: Wall[]) => w.map(({ doors, kind, dim, pull }) => ({ doors, kind, dim, pull }));
    expect(strip(built(5))).toEqual(strip(built(5)));
    expect(strip(built(5))).not.toEqual(strip(built(6)));
  });
  it('do not depend on what somebody has already seen, or on where practice begins', () => {
    const news = new Course(9, 0),
      old = new Course(9, 11),
      late = new Course(9, 11, 4);
    for (const c of [news, old, late]) c.wall(90);
    const of = (c: Course, dim: number) => c.stretches.find((s) => s.dim === dim)!;
    for (const dim of [4, 5, 6]) {
      expect(of(news, dim).walls.map((w) => w.doors)).toEqual(of(old, dim).walls.map((w) => w.doors));
      expect(of(late, dim).walls.map((w) => w.doors)).toEqual(of(old, dim).walls.map((w) => w.doors));
    }
    expect(of(news, 3).first - of(news, 3).from).toBe(FIRST_LEAD);
    expect(of(old, 3).first - of(old, 3).from).toBe(LEAD);
  });
  it('have three places for each direction: 3, 9, 27, 81', () => {
    const all = built(3);
    for (const [dim, n] of [[2, 3], [3, 9], [4, 27], [5, 81]]) {
      const w = all.filter((x) => x.dim === dim && x.kind === 'wall');
      expect(w.length).toBeGreaterThan(5);
      for (const x of w) expect(chances(x).all).toBe(n);
    }
    // one door among them, from 4D on
    for (const x of all.filter((w) => w.kind === 'wall' && (w.dim === 4 || w.dim === 5))) expect(chances(x).open).toBe(1);
  });
  it('mostly need both of you apart in 6D, with doors that only look like a way', () => {
    let apart = 0,
      n = 0,
      lures = 0;
    for (let seed = 1; seed < 40; seed++) for (const w of built(seed, 90)) {
      if (w.dim !== 6 || w.kind !== 'wall') continue;
      n++;
      if (!w.doors.some((d) => d.x === 1 && through(w, { ...d, c: 0, s: 0 }))) apart++;
      if (w.doors.some((d) => !through(w, { ...d, c: 0, s: 0 }))) lures++;
    }
    expect(apart / n).toBeGreaterThan(0.6);
    expect(lures / n).toBeGreaterThan(0.5);
  });
  it('stand on the beat in every world, and still do after a whole round', () => {
    const c = new Course(7, DIMS);
    c.wall(420);
    expect(c.stretches.some((s) => s.loop > 1)).toBe(true);
    for (const s of c.stretches) {
      expect([s.from % 1, s.first % 1, s.to % 1], `${s.dim}D`).toEqual([0, 0, 0]);
      // (10D has a second sheet behind each wall, and that one alone is between two beats)
      for (const [i, w] of s.walls.entries()) if (s.dim !== 10 || i % 2 === 0) expect(w.at % 1).toBe(0);
    }
  });
  it('always leave a way through, and never one everywhere', () => {
    for (let seed = 1; seed < 120; seed++) for (const w of built(seed)) {
      if (w.kind !== 'wall') continue;
      const { open, all } = chances(w);
      expect(open).toBeGreaterThan(0);
      expect(open).toBeLessThan(all);
      if (w.dim === 2) for (const d of w.doors) expect(d.y).toBe(1);
    }
  });
  it('ask for no more presses than there is time for, whichever door was taken before', () => {
    let worst = 0;
    for (let seed = 1; seed < 120; seed++) {
      const all = built(seed).filter((w) => w.index < 150);
      for (let i = 1; i < all.length; i++) {
        const a = all[i - 1],
          b = all[i];
        if (a.kind !== 'wall' || b.kind !== 'wall' || a.dim !== b.dim || a.pull || b.twin) continue;
        const need = Math.max(...a.doors.map((p) => Math.min(...b.doors.map((d) => presses({ ...p, c: Math.max(0, p.c), s: Math.max(0, p.s) }, d, b.wraps)))));
        worst = Math.max(worst, need / (b.t - a.t));
      }
    }
    expect(worst).toBeLessThan(4);
  });
  it('can all be flown by somebody quick, each day of a year, and right round again', () => {
    for (let day = 1; day <= 366; day++) {
      const run = new Run(day, DIMS);
      fly(run, (r) => r.stretch.loop === 1);
      expect(run.alive, `day ${day}, wall ${run.fell?.index} in ${run.fell?.dim}D`).toBe(true);
      expect(run.reached).toBe(11);
    }
  });
  it.each([20, 30, 144])('can be flown at %i frames a second', (hz) => {
    const run = new Run(12, DIMS);
    fly(run, (r) => r.stretch.loop === 1, { hz });
    expect(run.alive).toBe(true);
  });
});

describe('a run', () => {
  it('never ends in 0D or 1D, and ends at the first wall of 2D that is flown into', () => {
    const run = new Run(1, DIMS);
    run.advance(100);
    expect(run.alive).toBe(false);
    expect(run.fell!.dim).toBe(2);
    expect(run.path).toHaveLength(run.doors);
    const t = run.t;
    run.advance(200);
    run.act('left');
    expect(run.t).toBe(t);
  });
  it('knows a struck beat from hammering, early or late', () => {
    const strike = (off: number) => {
      const run = new Run(1, DIMS),
        w = run.ahead;
      run.advance(w.t + off);
      run.did.length = 0;
      run.act('tap');
      run.advance(w.t + LATE + 0.01);
      return run.score;
    };
    expect([strike(0), strike(PERFECT + 0.02), strike(-EARLY - 0.03)]).toEqual([10, 5, 0]);
    const stone = (press: (run: Run, w: Wall, t: number) => boolean) => {
      for (let seed = 1; ; seed++) {
        const run = new Run(seed, DIMS, 8),
          w = run.ahead;
        expect(w.kind).toBe('stone'); // (8D always opens with one)
        for (let t = 0; t < w.t + LATE + 0.05; t += 1 / 60) run.advance(t), press(run, w, t) && run.act('tap');
        return run.alive;
      }
    };
    expect(stone((_, w, t) => Math.abs(t - w.t) < 1 / 120)).toBe(true);
    expect(stone(() => false)).toBe(false);
    expect(stone(() => true)).toBe(false); // hammering at it every frame
  });
  it('leaves your colour alone when you strike stone, and turns it again once the stone is struck', () => {
    for (let seed = 1, seen = 0; seen < 5; seed++) {
      const run = new Run(seed, DIMS, 11);
      if (run.ahead.kind !== 'stone') continue;
      seen++;
      run.advance(run.ahead.t - 0.5);
      run.act('tap'); // (far too early: a swing at nothing)
      run.advance(run.ahead.t);
      run.act('tap');
      expect(run.place.c).toBe(0);
      run.act('tap');
      expect(run.place.c).toBe(1);
      expect(run.did.filter((d) => d.kind === 'strike')).toHaveLength(1);
    }
  });
  it('never asks for more than two presses after a stone that was struck once', () => {
    for (let seed = 1; seed < 200; seed++) {
      const ws = new Course(seed, DIMS, 11).stretches[0].walls;
      let at = { x: 1, y: 1, c: 0, s: 0 };
      for (const w of ws) {
        if (w.kind !== 'wall') continue;
        const [d] = w.doors;
        expect(presses(at, d, w.wraps)).toBeLessThanOrEqual(2);
        at = { x: d.x, y: d.y, c: Math.max(0, d.c), s: 0 };
      }
    }
  });
  it('pays twice for a close call, and only for a real one', () => {
    const last = (ahead: number) => {
      const run = new Run(1, DIMS);
      while (run.ahead.kind !== 'wall') run.advance(run.ahead.t + LATE);
      const w = run.ahead,
        acts = wayTo(run, w);
      expect(acts.length).toBeGreaterThan(0);
      run.advance(w.t - ahead);
      for (const a of acts) run.act(a);
      run.advance(w.t + 0.001);
      const pass = run.did.filter((d) => d.kind === 'pass').pop() as Extract<Told, { kind: 'pass' }>;
      return [pass.close, pass.points];
    };
    expect(last(CLOSE / 2)).toEqual([true, 40]);
    expect(last(0.6)).toEqual([false, 20]);
  });
  it('stops at an edge, and goes round it where the edges meet', () => {
    const at = (dim: number) => {
      const run = new Run(1, DIMS, dim);
      run.did.length = 0;
      for (let i = 0; i < 2; i++) run.act('right');
      return [run.place.x, run.did.map((d) => d.kind)];
    };
    expect(at(3)).toEqual([2, ['move', 'bump']]);
    expect(at(7)).toEqual([0, ['move', 'move']]);
  });
  it('is pulled aside after each wall in 9D', () => {
    const run = new Run(4, DIMS, 9),
      told = fly(run, (r) => r.doors >= 11);
    expect(run.alive).toBe(true);
    expect(told.filter((d) => d.kind === 'pull').length).toBeGreaterThan(3);
  });
  it('counts how unlikely it is, exactly', () => {
    const run = new Run(2, DIMS);
    fly(run, (r) => r.stretch.dim === 5);
    const want = run.course.walls.filter((w) => w.count >= 0 && w.count < run.doors).reduce((n, w) => n + Math.log10(chances(w).all / chances(w).open), 0);
    expect(run.odds).toBeCloseTo(want);
    // 9 walls with one door in three, 11 with one in nine at best, 11 with one in 27
    expect(run.odds).toBeGreaterThan(9 * Math.log10(3) + 11 * Math.log10(27));
  });
  it('comes home from 11D, and goes round again faster', () => {
    const run = new Run(8, DIMS);
    const told = fly(run, (r) => r.stretch.loop === 1 && r.stretch.dim === 3),
      homes = told.filter((d) => d.kind === 'open' && d.stretch.home);
    expect(homes).toHaveLength(1);
    const [a, b] = [0, 1].map((loop) => run.course.stretches.find((s) => s.loop === loop && s.dim === 2)!);
    expect(b.beat).toBeLessThan(a.beat);
  });
});

describe('a challenge', () => {
  const rival = { seed: 42, score: 1234, dim: 4, name: 'Tārā & Co. 🌸', path: [{ x: 1, y: 1, c: 0, s: 0 }, { x: 2, y: 0, c: 2, s: 0 }] };
  it('carries the whole run in the link', () => {
    const link = challenge(rival);
    expect(link).toMatch(/^run=[\w.%~!*'()-]+$/);
    expect(rivalFrom('#' + link)).toEqual(rival);
    expect(rivalFrom('#' + challenge({ ...rival, path: [], name: '' }))).toEqual({ ...rival, path: [], name: 'A friend' });
  });
  it('is nothing at all when it has been tampered with', () => {
    for (const bad of ['', '#', '#run=', '#run=1.2', '#run=0.1.1.-.x', '#run=1.1.z.-.x', '#run=1.1.1.a9b.x', '#run=1.1.1.-.%E0%A4%A', '#run=zzzzzzz.1.1.-.x', `#run=1.1.1.${'a'.repeat(601)}.x`, '#room=ABC']) expect(rivalFrom(bad), bad).toBeNull();
  });
  it('keeps names short, and on one line', () => {
    expect(tidyName('  a\n\u202eb\u0000c  ')).toBe('a b c');
    expect([...tidyName('🌸'.repeat(40))]).toHaveLength(16);
    expect(rivalFrom(`#run=1.1.1.-.${encodeURIComponent('<b>x</b>')}`)!.name).toBe('<b>x</b>'); // (shown as text, never as markup)
  });
  it('writes paths one letter to a wall', () => {
    const roll = dice(3),
      path = Array.from({ length: 200 }, () => ({ x: Math.floor(roll() * 3), y: Math.floor(roll() * 3), c: Math.floor(roll() * 3), s: 0 }));
    expect(pathCode(path)).toHaveLength(200);
    expect(pathFrom(pathCode(path))).toEqual(path);
  });
  it('says it in twelve squares', () => {
    const text = boast({ seed: 3, dim: 4, doors: 31, odds: 22.3, score: 900 }, 'https://x/#run');
    expect(text.match(/🟨/gu)).toHaveLength(5);
    expect(text.match(/⬛/gu)).toHaveLength(7);
    expect(text).toContain('Daily run 3');
    expect(text).toContain('Blind luck gets this far 1 time in 20 sextillion.');
  });
  it('names large numbers', () => {
    expect([0, 1, 3.3, 6, 27].map(rarity)).toEqual(['', '1 time in 10', '1 time in 2 thousand', '1 time in 1 million', '1 time in 10²⁷']);
  });
  it('numbers the days by the player’s own calendar', () => {
    expect(today(new Date(2027, 0, 1, 0, 1))).toBe(1);
    expect(today(new Date(2027, 0, 1, 23, 59))).toBe(1);
    expect(today(new Date(2027, 11, 31, 12))).toBe(365);
    expect(today(new Date(2020, 0, 1))).toBe(1);
  });
});

describe('what is remembered', () => {
  const r = { score: 500, dim: 5, doors: 30, path: [{ x: 0, y: 1, c: 2, s: 0 }], rounds: 0 };
  it('keeps the best of each day with its ghost, and the best of all', () => {
    const store = memory(),
      a = new Records(store);
    expect(a.fresh).toBe(true);
    expect(a.add(3, r)).toEqual({ best: true, today: true, scarf: 2 }); // (two are won, and the finer one is named)
    expect(a.add(3, { ...r, score: 400 })).toEqual({ best: false, today: false, scarf: -1 });
    expect(a.add(4, { ...r, score: 300 })).toEqual({ best: false, today: true, scarf: -1 });
    const b = new Records(store);
    expect([b.best.score, b.runs, b.seen, b.fresh]).toEqual([500, 3, 5, false]);
    expect(b.on(3)).toEqual({ score: 500, dim: 5, doors: 30, path: r.path });
    expect(b.on(9)).toBeNull();
  });
  it('lets go of old days, and keeps none for free runs', () => {
    const store = memory(),
      a = new Records(store);
    for (let d = 1; d <= 30; d++) a.add(d, r);
    a.add(LOOSE + 5, { ...r, score: 9999 });
    const b = new Records(store);
    expect([b.on(16), b.on(17)?.score, b.on(30)?.score, b.on(LOOSE + 5)]).toEqual([null, 500, 500, null]);
    expect(b.best.score).toBe(9999);
  });
  it('gives scarves for whole runs only', () => {
    const a = new Records(memory());
    a.practised(11);
    expect(a.seen).toBe(11);
    expect(SCARVES.map((_, i) => a.won(i))).toEqual([true, false, false, false, false, false]);
    a.wear(3);
    expect(a.scarf).toBe(0);
    a.add(1, { ...r, dim: 7 });
    a.wear(3);
    expect(a.scarf).toBe(3);
  });
  it('shrugs off a damaged or a full store', () => {
    const store = memory();
    for (const bad of ['{', '[]', 'null', '{"best":5,"days":{"1":{"path":"??"},"x":1},"scarf":5,"seen":99}']) {
      store.kept.set('ajita.unfold.v1', bad);
      const a = new Records(store);
      expect([a.best.score, a.scarf, a.on(1)]).toEqual([0, 0, null]);
    }
    store.setItem = () => {
      throw new Error('full');
    };
    const a = new Records(store);
    a.add(1, r);
    expect(a.on(1)?.score).toBe(500);
  });
});

describe('a race', () => {
  /** Rooms joined to each other; what is sent waits until it is delivered. */
  const meet = (names: string[]) => {
    let now = 0;
    const post: (() => void)[] = [],
      heats: Heat[] = names.map((name, i) => {
        const to = (send: (h: Heat) => void, only?: string) => heats.forEach((h, j) => j !== i && (only === undefined || only === String(j)) && post.push(() => send(h)));
        return new Heat(name, 3 + i, {
          hi: (d, only) => to((h) => h.hearHi(String(i), structuredClone(d)), only),
          go: (d) => to((h) => h.hearGo(String(i), structuredClone(d))),
          at: (d) => to((h) => h.hearAt(String(i), structuredClone(d))),
        }, () => now);
      }),
      deliver = () => {
        while (post.length) post.shift()!();
      };
    heats.forEach((h, i) => heats.forEach((_, j) => i !== j && h.met(String(j))));
    deliver();
    return { heats, deliver, wait: (ms: number) => void (now += ms) };
  };
  const flown = (seed: number, doors: number) => {
    const run = new Run(seed, 3);
    fly(run, (r) => r.doors >= doors);
    return run;
  };
  it('gives everybody the same walls, as slowly as the newest of them needs', () => {
    const { heats, deliver } = meet(['A', 'B', 'C']);
    heats[1].call();
    deliver();
    expect(new Set(heats.map((h) => JSON.stringify(h.go))).size).toBe(1);
    expect(heats[0].go).toMatchObject({ race: 1, known: 3 });
    expect(heats[2].racers).toHaveLength(3);
  });
  it('settles on one race when two people call it at once', () => {
    const { heats, deliver } = meet(['A', 'B', 'C']);
    heats[0].call(LOOSE + 9);
    heats[2].call(LOOSE + 4);
    deliver();
    expect(heats.map((h) => h.go!.seed)).toEqual([LOOSE + 4, LOOSE + 4, LOOSE + 4]);
  });
  it('is won by the last one flying, and everybody sees the same', () => {
    const { heats, deliver } = meet(['A', 'B', 'C']),
      won: string[][] = [];
    heats.forEach((h) => (h.onOver = (w) => won.push(w.map((r) => r.name))));
    heats[0].call(LOOSE + 1);
    deliver();
    const runs = [6, 12, 9].map((n) => flown(LOOSE + 1, n));
    heats[0].report(runs[0], false);
    deliver();
    expect(won).toEqual([]);
    heats[2].report(runs[2], false);
    deliver();
    expect(won).toEqual([]); // (B flies on, but has not yet come as far as C)
    heats[1].report(runs[1]);
    deliver();
    expect(won).toEqual([['B'], ['B'], ['B']]);
    expect(heats[0].others.get('1')!.wins).toBe(1);
    expect(heats.every((h) => h.over)).toBe(true);
    heats[0].call();
    deliver();
    expect(heats.map((h) => h.race)).toEqual([2, 2, 2]);
  });
  it('goes on when somebody leaves, and lets late comers in for the next one', () => {
    const { heats, deliver } = meet(['A', 'B', 'C']),
      a = heats[0];
    a.call(LOOSE + 1);
    deliver();
    a.hearHi('9', { name: 'Late', wins: 0, seen: 2, race: 0 });
    expect(a.others.get('9')!.racing).toBe(false);
    a.hearAt('9', [1, 50, 50, 5, 1, 1, 1, 1]);
    expect(a.others.get('9')!.doors).toBe(0);
    a.report(flown(LOOSE + 1, 4));
    a.left('1');
    expect(a.over).toBe(false);
    a.left('2');
    expect(a.others.size).toBe(1);
    a.report(flown(LOOSE + 1, 5), false);
    expect(a.over).toBe(true);
    expect(a.me.wins).toBe(0); // (nobody was left to beat)
  });
  it('does not wait for somebody who has frozen', () => {
    const { heats, deliver, wait } = meet(['A', 'B']),
      a = heats[0];
    a.call(LOOSE + 1);
    deliver();
    a.report(flown(LOOSE + 1, 4));
    wait(SILENT - 1);
    a.listen();
    expect(a.over).toBe(false);
    wait(2);
    a.listen();
    expect([a.over, a.me.wins]).toEqual([true, 1]);
  });
  it('believes nothing odd, and has eight places', () => {
    const { heats, deliver } = meet(['A', 'B']),
      a = heats[0];
    for (const bad of [null, 5, {}, { name: 5, wins: 0, seen: 0, race: 0 }, { name: 'x', wins: -1, seen: 0, race: 0 }]) a.hearHi('7', bad);
    expect(a.others.size).toBe(1);
    for (const bad of [null, { race: 1 }, { race: 1, seed: 0, known: 0 }, { race: 1, seed: 1.5, known: 0 }]) a.hearGo('1', bad);
    a.hearGo('stranger', { race: 1, seed: 1, known: 0 });
    expect(a.go).toBeNull();
    heats[1].call(LOOSE);
    deliver();
    for (const bad of ['x', [1], [1, 2, 3, 4, 9, 1, 1, 1], [1, NaN, 3, 4, 1, 1, 1, 1], [2, 5, 5, 5, 1, 1, 1, 1]]) a.hearAt('1', bad);
    expect(a.others.get('1')!.doors).toBe(0);
    for (let i = 10; i < 30; i++) a.hearHi(String(i), { name: 'n'.repeat(99), wins: 0, seen: 0, race: 0 });
    expect(a.all).toHaveLength(RACERS);
    expect(a.others.get('10')!.name).toHaveLength(16);
  });
  it('has rooms that can be read out loud', () => {
    for (let i = 0; i < 50; i++) expect('#race=' + newRoom()).toMatch(ROOM);
    expect(ROOM.test('#race=<b>')).toBe(false);
  });
});
