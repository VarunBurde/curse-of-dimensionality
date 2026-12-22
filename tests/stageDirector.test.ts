import { describe, expect, it } from 'vitest';
import { STAGE_CATALOG } from '../src/core/types';
import { StageDirector } from '../src/core/StageDirector';

describe('StageDirector, Speedrun Par Splits & Ghost-Echo HintSystem', () => {
  it('covers the full 0D -> 11D -> 0D journey, one stage per dimension: a speedrun under 40:00, a first play of 45+ minutes', () => {
    expect(STAGE_CATALOG).toHaveLength(12);
    STAGE_CATALOG.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.dimTag).toBe(`${i}D`); // every dimension is its own stage (no "7D–9D")
    });

    const totalPar = STAGE_CATALOG.reduce((sum, s) => sum + s.parSeconds, 0);
    expect(totalPar).toBeLessThanOrEqual(2400); // <= 40:00 optimal speedrun target
    const casual = STAGE_CATALOG.reduce((sum, s) => sum + s.casualMinutes, 0);
    expect(casual).toBeGreaterThanOrEqual(45); // a first, unhurried play lasts at least 45 minutes

    const director = new StageDirector(240);
    director.startNewRun(0);

    for (let i = 0; i < STAGE_CATALOG.length; i++) {
      expect(director.getCurrentStageIndex()).toBe(i);
      director.tick(30); // simulate 30s per chamber
      const res = director.completeCurrentStage();
      if (i < STAGE_CATALOG.length - 1) {
        expect(res.finishedOuroboros).toBe(false);
        expect(res.nextStage.index).toBe(i + 1);
      } else {
        expect(res.finishedOuroboros).toBe(true);
        expect(res.nextStage.index).toBe(0); // Loops back to 0D Singularity!
      }
    }

    expect(director.getOuroborosCompletedCount()).toBe(1);
    expect(director.getTotalRunSeconds()).toBeCloseTo(30 * STAGE_CATALOG.length, 5);
    expect(director.getSplits().every((s) => s.completedSeconds === 30)).toBe(true);
  });

  it('triggers the non-verbal Ghost-Echo hint automatically at 240s and resets on lock advance', () => {
    const director = new StageDirector(240);
    director.startNewRun(0);

    // Just before 4 minutes: no auto trigger yet
    expect(director.tick(239.5)).toBe(false);
    expect(director.hintSystem.isEchoActive()).toBe(false);

    // Crossing 240s fires the Ghost Echo automatically!
    expect(director.tick(1.0)).toBe(true);
    expect(director.hintSystem.isEchoActive()).toBe(true);
    expect(director.hintSystem.getEchoIntensity()).toBeGreaterThan(0);

    // Advancing to next lock resets the lock hint timer cleanly
    director.setLockIndex(1);
    expect(director.hintSystem.getLockElapsed()).toBe(0);
    expect(director.hintSystem.isEchoActive()).toBe(false);
  });

  it('nudges twice before the full hint, once each', () => {
    const director = new StageDirector(180);
    director.startNewRun(0);
    const seen: string[] = [];
    for (let s = 1; s <= 200; s++) {
      const full = director.tick(1);
      if (director.hintSystem.nudge) seen.push(`${s}:${director.hintSystem.nudge}`);
      if (full) seen.push(`${s}:full`);
    }
    expect(seen).toEqual(['60:1', '120:2', '180:full']);
  });

  it('formats speedrun split timestamps cleanly', () => {
    expect(StageDirector.formatTime(0)).toBe('00:00.0');
    expect(StageDirector.formatTime(885.4)).toBe('14:45.4');
  });

  it('endRun stops an active run without finishing a stage', () => {
    const d = new StageDirector(240);
    d.startNewRun(0);
    expect(d.isRunActive()).toBe(true);
    d.endRun();
    expect(d.isRunActive()).toBe(false);
  });
});
