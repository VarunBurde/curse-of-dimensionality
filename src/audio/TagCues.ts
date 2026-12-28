import { pitch } from './ChaseScore';

/** The short sounds of a game of tag. Each has a shape of its own, to be known with the eyes shut. */
export type TagCue = 'start' | 'go' | 'caught' | 'got' | 'close' | 'win' | 'lose';
/** at, from Hz, to Hz, how loud, seconds to its top, seconds in all, wave. */
export type Tone = [at: number, from: number, to: number, loud: number, rise: number, long: number, wave: OscillatorType];
/** at, filter, from Hz, to Hz, how loud, seconds, where in it the top is (0–1). */
export type Breath = [at: number, type: BiquadFilterType, from: number, to: number, loud: number, long: number, top: number];
export interface Cue {
  tones: Tone[];
  breaths: Breath[];
}

const n = pitch; // 5 is 132 Hz, 10 is 264, 15 is 528, 20 is 1056
/** A string: struck at once, its overtones gone first. */
const string = (at: number, hz: number, loud: number, long = 0.9): Tone[] => [
  [at, hz, hz, loud, 0.004, long, 'triangle'],
  [at, hz * 2, hz * 2, loud * 0.4, 0.003, long * 0.5, 'sine'],
  [at, hz * 3, hz * 3, loud * 0.2, 0.003, long * 0.3, 'sine'],
];
/** A small bell of the temple. */
const bell = (at: number, hz: number, loud: number, long = 1.3): Tone[] => [
  [at, hz, hz, loud, 0.003, long, 'sine'],
  [at, hz * 2.76, hz * 2.76, loud * 0.3, 0.002, long * 0.4, 'sine'],
];
/** A shell: it swells, and rises into its note. */
const conch = (at: number, hz: number, loud: number, long: number): Tone[] => [
  [at, hz * 0.94, hz, loud, 0.22, long, 'triangle'],
  [at, hz * 1.88, hz * 2, loud * 0.45, 0.28, long * 0.95, 'sine'],
  [at, hz * 2.82, hz * 3, loud * 0.2, 0.32, long * 0.85, 'sine'],
];
const drum = (at: number, hz: number, loud: number, long = 0.35): Tone => [at, hz * 1.9, hz, loud, 0.004, long, 'sine'];

export const CUES: Record<TagCue, Cue> = {
  // a call over the land: come
  start: { tones: [...conch(0, n(8), 0.26, 0.75), ...conch(0.6, n(10), 0.3, 1.3)], breaths: [[0, 'bandpass', 420, 800, 0.1, 0.45, 0.5]] },
  // two strokes and a run of strings, up and away
  go: {
    tones: [drum(0, 99, 0.5), drum(0.14, 99, 0.7, 0.45), ...[10, 12, 13, 15, 17].flatMap((k, i) => string(0.14 + i * 0.045, n(k), 0.15 + 0.02 * i, 0.7))],
    breaths: [[0.14, 'bandpass', 700, 2600, 0.24, 0.32, 0.3]],
  },
  // the ground gives way
  caught: {
    tones: [drum(0, 66, 1, 0.75), drum(0.17, 66, 0.55, 0.6), [0.02, n(10), n(5), 0.24, 0.01, 0.8, 'sawtooth'], [0.02, n(8), n(3), 0.18, 0.01, 0.9, 'triangle']],
    breaths: [[0, 'lowpass', 2200, 160, 0.75, 0.42, 0.04]],
  },
  // a light tap, and brass ringing
  got: { tones: [drum(0, 132, 0.45, 0.22), ...bell(0.02, n(17), 0.2, 0.7), ...bell(0.12, n(20), 0.24, 1.5), ...string(0.02, n(12), 0.16), ...string(0.12, n(15), 0.18)], breaths: [[0, 'highpass', 3600, 5200, 0.16, 0.12, 0.05]] },
  // breath drawn in, cut off
  close: { tones: [[0.03, n(12), n(18), 0.13, 0.26, 0.36, 'sine'], [0.03, n(12) * 1.006, n(18) * 1.004, 0.06, 0.26, 0.36, 'triangle']], breaths: [[0, 'bandpass', 380, 3000, 0.5, 0.36, 0.8]] },
  // up the scale to the shell and the bells
  win: {
    tones: [...[10, 12, 13, 15].flatMap((k, i) => string(i * 0.11, n(k), 0.2, 1)), drum(0.46, 66, 0.6, 0.6), ...conch(0.4, n(10), 0.2, 1.7), ...conch(0.42, n(13), 0.15, 1.7), ...bell(0.48, n(20), 0.16, 2), ...bell(0.72, n(22), 0.11, 1.7), ...bell(0.96, n(23), 0.1, 1.9)],
    breaths: [],
  },
  // down it, and home: no scolding
  lose: { tones: [...[13, 12, 11].flatMap((k, i) => string(i * 0.26, n(k), 0.2, 1)), ...string(0.86, n(5), 0.3, 1.7), ...string(0.86, n(10), 0.16, 1.6), drum(0.86, 66, 0.4, 0.6)], breaths: [] },
};
