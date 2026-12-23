import { describe, expect, it } from 'vitest';
import { ResolutionGovernor } from '../src/core/Resolution';

const run = (g: ResolutionGovernor, fps: number, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / fps) g.update(1 / fps);
};

describe('ResolutionGovernor', () => {
  it('holds full scale while frames are steady', () => {
    const g = new ResolutionGovernor(2);
    run(g, 60, 30);
    expect(g.scale).toBe(2);
  });

  it('drops scale under load, never below the floor', () => {
    const g = new ResolutionGovernor(2);
    run(g, 30, 30);
    expect(g.scale).toBe(1);
  });

  it('does not climb back past a scale that dropped frames until a long calm', () => {
    const g = new ResolutionGovernor(2);
    run(g, 40, 3);
    expect(g.scale).toBe(1.75);
    run(g, 60, 10);
    expect(g.scale).toBe(1.75);
    run(g, 60, 30);
    expect(g.scale).toBe(2);
  });

  it('shrugs off a single hitch', () => {
    const g = new ResolutionGovernor(2);
    run(g, 60, 3);
    g.update(0.05);
    run(g, 60, 3);
    expect(g.scale).toBe(2);
  });
});

it('a world being built does not blur the picture', () => {
  const g = new ResolutionGovernor(1, 0.75);
  run(g, 60, 5);
  // the stalls measured on opening the open world, each fed as 50 ms at most
  for (let i = 0; i < 7; i++) (g.update(0.05), run(g, 60, 0.05));
  run(g, 60, 3);
  expect(g.scale).toBe(1);
});

describe('ResolutionGovernor retries', () => {
  it('waits twice as long after a failed retry', () => {
    const g = new ResolutionGovernor(2);
    // A scene that holds 60 at 1.75 but not at 2.
    const frame = () => g.update(g.scale > 1.75 ? 1 / 45 : 1 / 60);
    const sim = (s: number) => { let ups = 0, last = g.scale; for (let t = 0; t < s; t += 1 / 60) { frame(); if (g.scale > last) ups++; last = g.scale; } return ups; };
    sim(5);
    expect(g.scale).toBe(1.75);
    // First retry ~20 s, then ~40 s, then ~80 s: three retries in 150 s, not seven.
    expect(sim(150)).toBeLessThanOrEqual(3);
    expect(g.scale).toBe(1.75);
  });
});
