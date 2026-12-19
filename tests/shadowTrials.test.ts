import { describe, expect, it } from 'vitest';
import { ProgressStore, type StorageLike } from '../src/core/ProgressStore';
import { createTrial, TRIAL_CHAPTERS, TRIAL_COUNT } from '../src/core/trials/Library';
import { Duet, EmberCube, Lantern, Silk, Twins } from '../src/core/trials/Shapes';
import { Play, route } from '../src/core/trials/Trial';
import { TrialProgress } from '../src/core/trials/TrialProgress';
import { Forge, Origami, Rain, Return, Spindle, Wishes } from '../src/core/trials/Worlds';
import { SharedWorld } from '../src/net/SharedWorld';

describe('The lost song', () => {
  it('has three named trials in every dimension', () => {
    expect(TRIAL_CHAPTERS).toHaveLength(12);
    expect(TRIAL_COUNT).toBe(36);
    expect(new Set(TRIAL_CHAPTERS.flatMap((c) => c.stages)).size).toBe(36);
    expect(() => createTrial(0, 3)).toThrow(RangeError);
    expect(() => createTrial(12, 0)).toThrow(RangeError);
  });

  TRIAL_CHAPTERS.forEach(({ name, stages }, dim) => {
    it(dim + 'D · ' + name + ' gives three solvable puzzles of increasing length', () => {
      expect(stages).toHaveLength(3);
      let length = 1;
      for (let level = 0; level < 3; level++) {
        const puzzle = createTrial(dim, level);
        expect(puzzle.dim).toBe(dim);
        const play = new Play(puzzle);
        const start = [...puzzle.start];
        expect(play.solved).toBe(false);
        const solution = route(puzzle);
        expect(solution).not.toBeNull();
        expect(solution!.length).toBeGreaterThan(length);
        length = solution!.length;
        for (const key of solution!) expect(play.act(key)).toBe(true);
        expect(play.moves).toBe(length);
        expect(play.solved).toBe(true);
        expect(play.act('L')).toBe(false);
        play.undo();
        expect(play.solved).toBe(false);
        const hint = route(puzzle, play.state)!;
        expect(hint).toHaveLength(1);
        expect(play.act(hint[0])).toBe(true);
        expect(play.solved).toBe(true);
        play.reset();
        expect(play.moves).toBe(0);
        expect(play.state).toEqual(start);
      }
    });
  });
});

describe('Rules of the shadow worlds', () => {
  it('rotates a full beat cycle and reverses pulses without moving the spark', () => {
    const play = new Play(createTrial(0, 0));
    for (let i = 0; i < 6; i++) play.act('L');
    expect(play.state).toEqual(play.puzzle.start);
    play.act('P');
    expect(play.state).not.toEqual(play.puzzle.start);
    play.act('P');
    expect(play.state).toEqual(play.puzzle.start);
  });

  it('exchanges strides and bars landing on a broken pearl', () => {
    const silk = new Silk(1);
    expect(silk.move([1, 0, 0], 'R')?.[0]).toBe(5);
    expect(silk.move([1, 1, 0], 'R')).toBeNull();
    const play = new Play(silk);
    expect(play.act('U')).toBe(false);
    expect(play.moves).toBe(0);
  });

  it('lets a wall separate the twins even though both receive the same input', () => {
    const garden = new Twins(0);
    expect(garden.move([1, 4], 'D')).toEqual([1, 10]);
    expect(garden.move(garden.start, 'R')).toEqual([1, 4]);
  });

  it('drops exactly one coordinate at each lantern wall and rotates without drift', () => {
    const lamp = new Lantern(2);
    const [front, side] = lamp.project([0, 0, 0, 0, 0, 1]);
    expect(front).toBe(1 << 4);
    expect(side).toBe((1 << 4) | (1 << 5));
    for (const key of ['L', 'R', 'U', 'D'] as const) {
      let pose = lamp.start;
      for (let i = 0; i < 4; i++) pose = lamp.move(pose, key);
      expect(pose).toEqual(lamp.start);
    }
  });

  it('moves only in W when crossing cubes and burns the previous vertex', () => {
    const cube = new EmberCube(0);
    const inner = cube.move(cube.start, 'D')!;
    expect(inner[0]).toBe(8);
    expect(cube.move(inner, 'D')).toBeNull();
    expect(cube.move(inner, 'L')?.[0]).toBe(9);
  });

  it('replays the exact path a few beats behind, even across waits and undo', () => {
    const duet = new Duet(0);
    const play = new Play(duet);
    play.act('R');
    const first = play.state.at(-1);
    play.act('P');
    play.act('R');
    expect(play.state[1]).toBe(duet.start[1]);
    play.act('R');
    expect(play.state[1]).toBe(first);
    play.undo();
    expect(play.state[1]).toBe(duet.start[1]);
  });

  it('detects an unreachable blossom and recovers the hint after undo', () => {
    const play = new Play(new Wishes(0));
    play.act('L');
    expect(route(play.puzzle, play.state)).toBeNull();
    play.undo();
    expect(route(play.puzzle, play.state)?.[0]).toBe('P');
  });

  it('folds two copies of a mark into nothing, blocking a mismatched fold', () => {
    const page = new Origami(0);
    expect(page.move([2, 1, 2], 'R')).toBeNull();
    expect(page.move([2, 1, 1], 'R')).toEqual([1, 0]);
  });

  it('preserves mass and merges each star only once per pull', () => {
    const forge = new Forge(2);
    const board = [1, 1, 2, 0, ...Array(12).fill(0)];
    expect(forge.move(board, 'L').slice(0, 4)).toEqual([2, 2, 0, 0]);
    let p = forge.start;
    for (const key of ['L', 'U', 'D', 'R', 'L'] as const) {
      p = forge.move(p, key);
      expect(p.reduce((a, b) => a + b, 0)).toBe(16);
    }
  });

  it('collects a star in mid-flight, then stops at the wall', () => {
    const rain = new Rain(0);
    const play = new Play(rain);
    expect(play.act('R')).toBe(true);
    expect(play.state).toEqual([9, 1]);
    expect(play.act('R')).toBe(false);
    expect(play.moves).toBe(1);
  });

  it('links the last circle to the first with an equal opposite turn', () => {
    const spindle = new Spindle(0);
    const last = spindle.move(spindle.start, 'D');
    expect(spindle.move(last, 'R')).toEqual([3, 0, 2, 4]);
  });

  it('shares a seal and a projected position across both depth layers', () => {
    const layers = new Return(0);
    const near = layers.move(layers.start, 'R')!;
    const far = layers.move(near, 'P')!;
    expect(far[0] % layers.area).toBe(near[0]);
    expect(layers.move(near, 'D')).toBeNull();
    expect(layers.move(far, 'D')).toBeNull();
    expect(layers.move(near, 'R')).toBeNull();
    expect(layers.move(far, 'R')).toEqual([layers.area + 2, 2]);
  });
});

describe('Trial records', () => {
  it('stores a personal best without moving the main journey', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    };
    const story = new ProgressStore(storage, 12);
    story.recordReached(2);
    const trials = new TrialProgress(storage);
    trials.complete(11, 0, 25);
    trials.complete(11, 0, 19);
    trials.complete(11, 0, 21);
    const loaded = new TrialProgress(storage);
    expect(loaded.count).toBe(1);
    expect(loaded.record(11, 0)).toBe(19);
    expect(loaded.next(11)).toBe(1);
    expect(story.getFurthestStage()).toBe(2);
  });

  it('keeps playing even with broken saves or blocked storage', () => {
    const trials = new TrialProgress({
      getItem: () => '{',
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {},
    });
    trials.complete(0, 1, 10);
    expect(trials.record(0, 1)).toBe(10);
  });

  it('still announces a local win when another light arrives before the next frame', () => {
    const trials = new TrialProgress(null);
    const world = new SharedWorld();
    world.bind(7, trials.bind(7));
    trials.complete(7, 2, 9);
    world.applyRemote({ trialLight1: true }, true, false, 1000);
    expect(world.collectLocal(false, 1010)).toEqual({ trialLight2: true });
    expect(trials.lit(7, 1)).toBe(true);
    trials.clearParty();
    expect(trials.lit(7, 1)).toBe(false);
    expect(trials.lit(7, 2)).toBe(true);
  });

  it('unites three simultaneous lights, keeping personal records separate from the room', () => {
    const players = [0, 1, 2].map((i) => {
      const trials = new TrialProgress(null);
      const world = new SharedWorld();
      world.bind(3, trials.bind(3));
      trials.complete(3, i, 5);
      return { trials, world, patch: world.collectLocal(i === 0, 1000)! };
    });
    for (const [i, { world, trials }] of players.entries()) {
      players.forEach(({ patch }, j) => {
        if (i !== j) world.applyRemote(patch, j === 0, i === 0, 1100);
      });
      expect(trials.next(3)).toBe(-1);
      expect(trials.count).toBe(1);
      expect(trials.record(3, i)).toBe(5);
      expect(trials.record(3, (i + 1) % 3)).toBeUndefined();
      trials.bind(4);
      expect(trials.next(4)).toBe(0);
      expect(trials.lit(3, (i + 1) % 3)).toBe(false);
    }
  });
});
