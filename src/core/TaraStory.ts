import type { AudioHooks } from './types';

/**
 * TĀRĀ'S BELL: the story that runs through the whole climb.
 *
 * In 3D, Ajita (now a human) meets his little sister Tārā ("star"). She teaches him a clapping
 * game (the rhythm below) and ties a brass bell to his wrist; he promises to be back "before the
 * mango tree has fruit". But time runs differently up the ladder (Brahmā's world: King Kakudmi
 * waited one song and ages passed on Earth), so on every stage above, Tārā's Window shows her
 * growing up without him.
 *   5D  The bell across time: he can't speak across time, but he can ring the bell on the night
 *       he left, in their rhythm, and she smiles.
 *   9D  The slow star: waiting by a heavy star makes his clock run slow (gravitational time
 *       dilation, which is real). Quick for him… while Tārā's years race by. Or the long way.
 *   11D Sending his light down, he rings her bell when she is old, and sends the same rhythm to
 *       the little spark at 0D: the rhythm that woke him at the very start was his own.
 *   END He comes home. She is old, the mango tree is huge, and she says "I heard you every night."
 */

/** "clap · clap-clap · (pause) · clap": seconds from the first clap. */
export const TARA_RHYTHM = [0, 0.5, 0.75, 1.5];
export const RHYTHM_WORDS = 'CLAP · CLAP-CLAP · (PAUSE) · CLAP';

/** Years the slow star costs Tārā (and the long way). */
export const SLOW_STAR_YEARS = 40;
export const LONG_WAY_YEARS = 2;
/** The 9D comet comes back once every this many years (waiting for it by the slow star costs Tārā the same). */
export const COMET_YEARS = SLOW_STAR_YEARS;

export type SlowStarChoice = 'none' | 'slow' | 'long';

export type TaraScene = 'meeting' | 'gate' | 'sundial' | 'school' | 'roof' | 'observatory' | 'teacher' | 'mother' | 'grandma' | 'porch' | 'home';

export interface TaraMoment {
  age: number;
  scene: TaraScene;
  /** One sentence for the card, the narration and the book. */
  line: string;
  /** Dusk / night picture (stars out). */
  night: boolean;
}

interface TaraState {
  choice: SlowStarChoice;
  /** Years the 9D choice added to Tārā's life (from 10D on). */
  extra: number;
  met: boolean;
  bell: boolean;
  revealed: boolean;
}

const KEY = 'curse-of-dimensionality.tara.v1';
let state: TaraState = load();

function load(): TaraState {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as Partial<TaraState>) : {};
    const choice: SlowStarChoice = v.choice === 'slow' || v.choice === 'long' ? v.choice : 'none';
    return {
      choice,
      extra: typeof v.extra === 'number' && v.extra >= 0 ? v.extra : choice === 'slow' ? SLOW_STAR_YEARS : choice === 'long' ? LONG_WAY_YEARS : 0,
      met: v.met === true,
      bell: v.bell === true,
      revealed: v.revealed === true,
    };
  } catch {
    return { choice: 'none', extra: 0, met: false, bell: false, revealed: false };
  }
}

function save(): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // not kept: fine for this visit
  }
}

/** A new journey from 0D: Tārā's story starts again. */
export function resetTara(): void {
  state = { choice: 'none', extra: 0, met: false, bell: false, revealed: false };
  save();
}

export function taraChoice(): SlowStarChoice {
  return state.choice;
}

/**
 * The way 9D's comet was caught. `years`: how many years went by at home (by default 40 for the
 * slow star, 2 for the long way; a player who waited a while and then walked passes the years they
 * waited). Playing 9D again replaces it: the latest way counts.
 */
export function setTaraChoice(choice: SlowStarChoice, years?: number): void {
  if (choice === 'none') return;
  state.choice = choice;
  state.extra = Math.max(0, years ?? (choice === 'slow' ? SLOW_STAR_YEARS : LONG_WAY_YEARS));
  save();
}

/** Years the 9D choice added to Tārā's life. */
export function taraExtraYears(): number {
  return state.extra;
}

export function metTara(): boolean {
  return state.met;
}

export function setMetTara(): void {
  state.met = true;
  save();
}

export function bellRung(): boolean {
  return state.bell;
}

export function setBellRung(): void {
  state.bell = true;
  save();
}

export function loopRevealed(): boolean {
  return state.revealed;
}

export function setLoopRevealed(): void {
  state.revealed = true;
  save();
}

/** Extra years the 9D choice added (shown from 10D on). */
function extraYears(stage: number): number {
  return stage < 10 ? 0 : state.extra;
}

/** Tārā, back home, while you are in this stage (3D: the day you meet; null below 3D). */
export function taraAt(stage: number): TaraMoment | null {
  const slow = state.extra >= 20;
  const x = extraYears(stage);
  switch (stage) {
    case 3:
      return { age: 7, scene: 'meeting', night: false, line: 'Your little sister Tārā is 7. She knows a clapping game, and she has a brass bell for you.' };
    case 4:
      return { age: 8, scene: 'gate', night: true, line: 'Tārā is 8 now. Every evening she waits by the gate and claps your rhythm.' };
    case 5:
      return { age: 11, scene: 'sundial', night: false, line: 'Tārā is 11. She has learned to read the sundial, and she counts the days.' };
    case 6:
      return { age: 15, scene: 'school', night: false, line: 'Tārā is 15, top of her class in maths. She draws the stars in her notebook.' };
    case 7:
      return { age: 22, scene: 'roof', night: true, line: 'Tārā is 22. She built a telescope on the roof, to look for you.' };
    case 8:
      return { age: 30, scene: 'observatory', night: true, line: 'Tārā is 30, an astronomer at the village observatory.' };
    case 9:
      return { age: 38, scene: 'teacher', night: true, line: 'Tārā is 38. She teaches the village children about the stars, and about her brother up among them.' };
    case 10:
      return slow
        ? { age: 45 + x, scene: 'grandma', night: true, line: `Tārā is ${45 + x}, a grandmother. The slow star cost her many years… but she still claps your rhythm every evening.` }
        : { age: 45 + x, scene: 'mother', night: true, line: `Tārā is ${45 + x}. Her own children ask her about the little bell.` };
    case 11:
      return { age: 52 + x, scene: 'porch', night: true, line: `Tārā is ${52 + x}${slow ? ', very old now' : ', with grey in her hair'}, sitting on the porch at dusk, listening.` };
    default:
      return null;
  }
}

/** Tārā on any day after you left (`years` since that night): for pictures you can scroll through. */
export function taraOnDay(years: number): TaraMoment {
  const age = 7 + Math.max(0, years);
  const scene: TaraScene =
    age < 9 ? 'gate' : age < 13 ? 'sundial' : age < 19 ? 'school' : age < 26 ? 'roof' : age < 34 ? 'observatory' : age < 42 ? 'teacher' : age < 60 ? 'mother' : 'grandma';
  return { age: Math.round(age), scene, night: years < 0.05 || scene === 'gate' || scene === 'roof', line: `Tārā, ${Math.round(age)}.` };
}

/** Coming home, after 11D. */
export function taraHome(): { moment: TaraMoment; lines: string[] } {
  const slow = state.extra >= 20;
  const age = 60 + state.extra;
  return {
    moment: { age, scene: 'home', night: false, line: `Tārā is ${age}.` },
    lines: [
      `You come home. The mango tree is enormous now, heavy with fruit. Under it sits Tārā, ${age} years old${slow ? ', a great-grandmother' : ', a grandmother'}.`,
      'She claps: clap · clap-clap · pause · clap. The bell is long gone, so you clap it back, the way she taught you. She laughs: you were always slow on the second clap.',
      state.bell
        ? '“I heard you every night,” she says, “even that first night, when I was crying by the gate. You were a little late for the mangoes.”'
        : '“I heard you every night,” she says. “You were a little late for the mangoes.”',
      slow
        ? 'Her great-granddaughter runs up and puts a ripe mango in your hand.'
        : 'Her granddaughter runs up and puts a ripe mango in your hand.',
    ],
  };
}

/** Nārada, as you climb past 3D: Kakudmi's story (Śrīmad Bhāgavatam 9.3). */
export const KAKUDMI_LINES = [
  'Listen, Ajita. Long ago King Kakudmi took his daughter Revatī up to Brahmā’s world to ask who she should marry. Brahmā was listening to music, so they waited… for just one song.',
  'When the song ended, Brahmā laughed: “Down on Earth, ages have gone by while you waited. Everyone you knew is gone.” Time runs differently up the ladder. Remember that, when you think of Tārā.',
];

/** The real science of it, for the book. */
export const TIME_SCIENCE = [
  'Einstein found that time really does run at different speeds. Near something very heavy, like a star, clocks tick SLOWER than far away: that is called gravitational time dilation.',
  'It is not just an idea. In 1971 two scientists flew very exact atomic clocks around the world on airliners; when they landed, the clocks no longer agreed with the ones left at home, just as Einstein predicted.',
  'The satellites that tell your phone where it is (GPS) have to correct their clocks every single day, because up there, farther from the heavy Earth, their time runs a tiny bit faster. Without the correction, maps would be wrong by kilometres within a day.',
];

export const TARA_SOURCES = 'Śrīmad Bhāgavatam 9.3.29–36 (Kakudmi and Revatī); Hafele & Keating, Science 1972 (atomic clocks flown around the world); Einstein, general relativity (1915).';

/**
 * Do these taps (seconds, any start) match the rhythm? Lenient for small hands: the gaps between
 * taps must have the same shape (short, shorter, long) within about a third.
 */
export function matchRhythm(taps: number[]): boolean {
  if (taps.length < TARA_RHYTHM.length) return false;
  const t = taps.slice(-TARA_RHYTHM.length);
  const gaps = t.slice(1).map((v, i) => v - t[i]);
  const want = TARA_RHYTHM.slice(1).map((v, i) => v - TARA_RHYTHM[i]);
  const total = gaps.reduce((a, b) => a + b, 0);
  const wantTotal = want.reduce((a, b) => a + b, 0);
  if (total < 0.5 || total > 4.5) return false;
  return gaps.every((g, i) => Math.abs(g / total - want[i] / wantTotal) < 0.12);
}

/** Taps for a rhythm check: forgets taps after a long pause. */
export class RhythmTaps {
  private taps: number[] = [];

  /** Add a tap at time `t` (seconds); returns true when the last taps make the rhythm. */
  tap(t: number): boolean {
    if (this.taps.length && t - this.taps[this.taps.length - 1] > 1.6) this.taps = [];
    this.taps.push(t);
    if (this.taps.length > 8) this.taps.shift();
    return matchRhythm(this.taps);
  }

  count(): number {
    return this.taps.length;
  }

  clear(): void {
    this.taps = [];
  }
}

/** Ring the bell in the rhythm (a soft brass bell; optionally answered later). */
export function playTaraRhythm(audio: AudioHooks, delay = 0, pitch = 1568): void {
  TARA_RHYTHM.forEach((at) => {
    window.setTimeout(() => {
      audio.playPulse(pitch, 0.32, 'triangle');
      audio.playPulse(pitch * 2.01, 0.12, 'sine');
    }, (delay + at) * 1000);
  });
}

/** One bell ding (a tap). */
export function playBellTap(audio: AudioHooks, pitch = 1568): void {
  audio.playPulse(pitch, 0.28, 'triangle');
  audio.playPulse(pitch * 2.01, 0.1, 'sine');
}
