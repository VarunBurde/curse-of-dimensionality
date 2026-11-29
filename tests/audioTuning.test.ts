import { describe, expect, it } from 'vitest';
import { ROOT_HZ, tuneTo528 } from '../src/audio/AudioEngine';

describe('Everything is tuned to 528 Hz', () => {
  it('keeps 528 Hz and its octaves exactly', () => {
    expect(ROOT_HZ).toBe(528);
    for (const f of [66, 132, 264, 528, 1056]) expect(tuneTo528(f)).toBeCloseTo(f, 6);
  });

  it('snaps any other pitch to the 528 Hz pentatonic scale', () => {
    const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
    for (const f of [92, 220, 330, 440, 740, 990, 1320]) {
      const tuned = tuneTo528(f);
      const ratio = tuned / ROOT_HZ / Math.pow(2, Math.floor(Math.log2(tuned / ROOT_HZ) + 1e-9));
      expect(scale.some((r) => Math.abs(r - ratio) < 1e-6)).toBe(true);
      expect(Math.abs(Math.log2(tuned / f))).toBeLessThan(0.15); // stays close to what was asked
    }
  });
});
