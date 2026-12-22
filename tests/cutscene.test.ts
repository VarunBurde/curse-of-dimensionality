import { describe, expect, it } from 'vitest';
import { readingTime, spoken } from '../src/ui/Cutscene';

describe('cutscene lines', () => {
  it('names the speaker, and leaves a colon inside a sentence alone', () => {
    expect(spoken('Nārada: Look up.')).toEqual(['Nārada', 'Look up.']);
    expect(spoken('Above 3D the rule changes there: a loop slips free.')).toEqual(['', 'Above 3D the rule changes there: a loop slips free.']);
  });
  it('stays up long enough to read', () => {
    expect(readingTime('Nārada: Go.')).toBe(3);
    expect(readingTime('x'.repeat(170))).toBeCloseTo(11.6);
  });
});
