import { describe, expect, it } from 'vitest';
import { STAGE_CATALOG } from '../src/core/types';
import { StageDirector } from '../src/core/StageDirector';

describe('StageDirector, Speedrun Par Splits & Ghost-Echo HintSystem', () => {
  it('covers the full 0D -> 11D -> 0D Ouroboros progression with < 15:00 total speedrun par', () => {
    expect(STAGE_CATALOG).toHaveLength(8);
    expect(STAGE_CATALOG[0].dimTag).toBe('0D');
    expect(STAGE_CATALOG[7].dimTag).toBe('10D–11D');

    const totalPar = STAGE_CATALOG.reduce((sum, s) => sum + s.parSeconds, 0);
    expect(totalPar).toBeLessThanOrEqual(900); // <= 15:00 optimal speedrun target (885s = 14:45)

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
    expect(director.getTotalRunSeconds()).toBeCloseTo(240, 5);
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

  it('formats speedrun split timestamps cleanly', () => {
    expect(StageDirector.formatTime(0)).toBe('00:00.0');
    expect(StageDirector.formatTime(885.4)).toBe('14:45.4');
  });
});
