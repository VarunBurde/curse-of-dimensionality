/**
 * The music of a chase: tabla, dhol, a plucked and a bowed string over a low drone, written one beat at a time.
 * `Composer` decides what is played and knows nothing of sound; `drawn` makes each instrument's one recording;
 * `ChaseScore` plays the notes a little ahead of time. All of it is in the game's own scale, on 528 Hz.
 */
export type Skin = 'dhol' | 'slap' | 'ge' | 'na' | 'tin' | 'jing';
export type String = 'pluck' | 'bow';
export interface Note {
  /** Seconds after the beat. */
  at: number;
  voice: Skin | String;
  /** 0 for a drum. */
  hz: number;
  loud: number;
  /** Seconds, for a string. */
  long: number;
  /** −1 left, 0 middle, 1 right. */
  side: -1 | 0 | 1;
}
export interface Beat {
  /** Seconds until the next one. */
  long: number;
  /** 0 is the first of its bar; bars run 0–3 in each phrase. */
  beat: number;
  bar: number;
  notes: Note[];
}

const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
/** A step of the scale: 0 is 66 Hz, five to the octave. */
export const pitch = (n: number): number => 66 * 2 ** Math.floor(n / 5) * SCALE[((n % 5) + 5) % 5];
const ramp = (a: number, b: number, v: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** From how much heat each part plays, and by how much more it is all there. */
const ENTERS = { tabla: [0.05, 0.2], pluck: [0.15, 0.32], dhol: [0.28, 0.5], bow: [0.48, 0.66], jing: [0.6, 0.75], drive: [0.78, 0.92] };
export type Part = keyof typeof ENTERS;
export const share = (part: Part, heat: number): number => ramp(ENTERS[part][0], ENTERS[part][1], heat);

/** Sixteen steps to a bar. x loud, o less, - hardly. */
const TABLA: { ge: string; na: string }[] = [
  { ge: 'x.....o...x.....', na: '..o.x..-..o.x.-.' },
  { ge: 'x..o......x..-..', na: '....x.o.-...x..o' },
  { ge: 'x.....x.....o...', na: '..-.x...o.-.x.-o' },
  { ge: 'x...-..o..x.....', na: '..o...x.-.o...x.' },
];
const DHOL: { low: string; high: string }[] = [
  { low: 'x.....x...o.....', high: '....o.......o.-.' },
  { low: 'x..x......x.....', high: '....o..-....o...' },
  { low: 'x.....o.x..o....', high: '..-.o.....-.o..-' },
  { low: 'x...o...x.....x.', high: '......o.......-.' },
];
/** What the drive adds: the dhol's stick, running. */
const RUNS = ['-.o--.o--.o--.oo', 'o.-oo.-oo.-oo.-o', '-o-.-o-.-o-.oo-o'];
/** Eighths of two bars, as steps of the scale (. rests). */
const RIFFS: (number | null)[][] = [
  [10, null, 10, 12, 13, null, 12, 10, 10, null, 8, 10, 12, null, 11, null],
  [10, 11, 12, null, 10, 11, 13, null, 10, 11, 12, null, 14, 13, 12, 11],
  [13, null, 12, 10, null, 10, 12, null, 13, null, 14, 13, null, 12, 11, null],
  [10, null, null, 13, null, null, 12, null, 10, null, null, 11, null, null, 8, null],
  [15, null, 14, 13, 12, null, 13, null, 15, null, 14, 13, 10, null, 11, null],
  [8, 10, null, 8, 10, null, 11, null, 8, 10, null, 12, 11, null, 10, null],
];
/** Under them, one low note to each half bar. */
const BOWS = [
  [5, 5, 8, 6],
  [5, 8, 6, 8],
  [5, 6, 5, 3],
  [8, 6, 5, 6],
];
const HIT: Record<string, number> = { x: 1, o: 0.62, '-': 0.26 };

/** Small and repeatable: the same seed always writes the same music. */
function dice(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Composer {
  /** The heat it is playing at: climbs within two beats, takes a few bars to cool. */
  heat = 0;
  private beat = 0;
  private bar = 0;
  private phrase = -1;
  private tabla = 0;
  private dhol = 0;
  private riff = 0;
  private bow = 0;
  private run = 0;
  /** A phrase with room in it, and how this one ends: 0 it goes on, 1 a roll, 2 a tihāī (one figure three times, home on the first beat). */
  private thin = false;
  private end = 0;
  private roll: () => number;

  constructor(seed = 1) {
    this.roll = dice(seed);
  }
  /** Begin again from the first beat of a new phrase. */
  sam(): void {
    this.beat = this.bar = 0;
  }
  private other(was: number, n: number): number {
    return (was + 1 + Math.floor(this.roll() * (n - 1))) % n;
  }
  next(target: number): Beat {
    const aim = ramp(0, 1, target);
    // (a chase that is over dies away sooner than one that only eases)
    this.heat += Math.max(aim ? -0.045 : -0.11, Math.min(0.3, aim - this.heat));
    if (this.heat < 0.001) this.heat = 0;
    if (!this.beat && !this.bar) {
      this.phrase++;
      this.tabla = this.other(this.tabla, TABLA.length);
      this.dhol = this.other(this.dhol, DHOL.length);
      this.riff = this.other(this.riff, RIFFS.length);
      this.bow = this.other(this.bow, BOWS.length);
      this.run = this.other(this.run, RUNS.length);
      this.thin = this.phrase % 4 === 3;
      this.end = this.phrase % 2 ? 2 : this.roll() < 0.6 ? 1 : 0;
    }
    const { heat, bar, beat, roll } = this,
      long = 60 / (112 + 18 * heat),
      step = long / 4,
      notes: Note[] = [],
      full = 0.42 + 0.7 * heat,
      // the first half of a thin phrase leaves the ground to the tabla, unless it is hot
      room = this.thin && bar < 2 ? ramp(0.6, 0.85, heat) : 1,
      add = (s: number, voice: Note['voice'], loud: number, hz = 0, length = 0, side: Note['side'] = 0): void => {
        // (nobody plays like a clock, least of all the soft strokes)
        if (loud > 0.015) notes.push({ at: s * step + roll() * 0.005, voice, hz, loud: loud * full * (0.88 + 0.24 * roll()), long: length, side });
      },
      tihai = this.end === 2 && bar === 3 && heat > 0.25;
    const t = share('tabla', heat),
      d = share('dhol', heat),
      p = share('pluck', heat),
      b = share('bow', heat),
      j = share('jing', heat),
      r = share('drive', heat);
    for (let s = 0; s < 4; s++) {
      const n = beat * 4 + s,
        on = (row: string): number => HIT[row[n]] ?? 0;
      if (tihai && n > 1) {
        // three times the same four strokes; the last of the third is the next first beat
        const k = (n - 2) % 5;
        if (k < 3) add(s, k === 1 ? 'tin' : 'na', 0.5 * t);
        if (k === 4) add(s, 'dhol', 0.75 * Math.max(d, 0.5)), add(s, 'na', 0.75 * t);
      } else {
        const { ge, na } = TABLA[this.tabla];
        add(s, 'ge', 0.62 * t * on(ge));
        const hit = on(na);
        add(s, roll() < 0.22 ? 'tin' : 'na', 0.5 * t * hit);
        if (!hit && roll() < 0.12) add(s, 'na', 0.1 * t);
        const { low, high } = DHOL[this.dhol];
        add(s, 'dhol', 0.95 * d * room * on(low));
        add(s, 'slap', 0.5 * d * room * on(high));
        add(s, 'slap', 0.34 * r * on(RUNS[this.run]));
        if (this.end === 1 && bar === 3 && n >= 12) add(s, 'slap', (0.2 + 0.12 * s) * d);
      }
      if (s % 2 === 0) add(s, 'jing', 0.3 * j * (s ? 1 : 0.4) * room);
    }
    for (const e of [0, 1]) {
      const n = RIFFS[this.riff][(bar % 2) * 8 + beat * 2 + e];
      // (the second time round it leaves some out)
      if (n !== null && !(bar > 1 && roll() < 0.18)) add(e * 2, 'pluck', 0.42 * p * (e ? 0.75 : 1) * (0.55 + 0.45 * room), pitch(n), 0.9, e ? 1 : -1);
    }
    const under = BOWS[this.bow][((bar % 2) * 2 + (beat >> 1)) % 4];
    if (b) for (const e of [0, 1]) add(e * 2, 'bow', 0.3 * b * (beat % 2 === 0 && !e ? 1 : 0.6) * room, pitch(under + 5), 0.16 + 0.06 * roll(), e ? -1 : 1);
    // at its hottest a long high note leans over every other bar
    if (r && !beat && bar % 2 === 0) add(0, 'bow', 0.26 * r, pitch([18, 16, 20, 18][(this.phrase + bar) % 4]), long * 6, 0);
    if (++this.beat === 4) (this.beat = 0), (this.bar = (bar + 1) % 4);
    return { long, beat, bar, notes };
  }
}

/** The pitch the two strings are drawn at, and the samples a second of every one. */
export const DRAWN_RATE = 24000;
const PERIOD = 91;
export const DRAWN_HZ = { pluck: DRAWN_RATE / (PERIOD + 0.5), bow: 264 };
const LENGTH: Record<Note['voice'], number> = { dhol: 0.55, slap: 0.16, ge: 0.5, na: 0.32, tin: 0.6, jing: 0.2, pluck: 1.6, bow: 1 };
export const VOICES = Object.keys(LENGTH) as Note['voice'][];

/** One stroke of an instrument, worked out sample by sample: it starts and ends at rest, and peaks at 1.
 * Only the bow is a second that goes round without a seam, to be held as long as wanted. */
export function drawn(voice: Note['voice']): Float32Array {
  const n = Math.floor(LENGTH[voice] * DRAWN_RATE),
    out = new Float32Array(n),
    roll = dice(VOICES.indexOf(voice) + 11),
    noise = (): number => roll() * 2 - 1,
    T = 2 * Math.PI;
  let phase = 0,
    soft = 0;
  if (voice === 'pluck') {
    // a string let go: noise going round and round, a little duller each time
    const string = Array.from({ length: PERIOD }, () => (soft += 0.55 * (noise() - soft)));
    const middle = string.reduce((a, b) => a + b) / PERIOD;
    let last = 0;
    for (let i = 0; i < n; i++) {
      const k = i % PERIOD,
        v = string[k] - middle;
      out[i] = v;
      string[k] = middle + 0.994 * 0.5 * (v + last);
      last = v;
    }
  } else
    for (let i = 0; i < n; i++) {
      const t = i / DRAWN_RATE;
      soft += 0.35 * (noise() - soft);
      if (voice === 'dhol') {
        phase += (66 + 95 * Math.exp(-t * 34)) / DRAWN_RATE;
        out[i] = Math.sin(T * phase) * Math.exp(-t * 8) + 0.3 * Math.sin(T * phase * 2) * Math.exp(-t * 17) + 0.9 * soft * Math.exp(-t * 130);
      } else if (voice === 'ge') {
        // the heel of the hand slides in: the note bends up
        phase += (99 - 26 * Math.exp(-t * 11) + 60 * Math.exp(-t * 90)) / DRAWN_RATE;
        out[i] = Math.sin(T * phase) * Math.exp(-t * 7.5) + 0.22 * Math.sin(T * phase * 2) * Math.exp(-t * 12) + 0.25 * soft * Math.exp(-t * 160);
      } else if (voice === 'na' || voice === 'tin') {
        // a tabla's black spot puts its overtones in tune with each other
        const [a, b, c, fall] = voice === 'na' ? [0.35, 1, 0.55, 19] : [1, 0.35, 0.12, 9];
        out[i] = (a * Math.sin(T * 396 * t) + b * Math.sin(T * 792 * t) + c * Math.sin(T * 1188 * t) * Math.exp(-t * 14)) * Math.exp(-t * fall) + 0.8 * soft * Math.exp(-t * 210);
      } else if (voice === 'slap') out[i] = 1.5 * soft * Math.exp(-t * 46) + 0.7 * Math.sin(T * 330 * t) * Math.exp(-t * 42);
      else if (voice === 'jing') out[i] = ([2640, 3960, 5280, 7130].reduce((s, f, k) => s + Math.sin(T * f * t + k) / (k + 1.5), 0) + 0.5 * noise()) * Math.exp(-t * 26);
      else {
        // bow: two strings not quite as one, with the hand's own tremble
        const sway = 0.0022 * Math.sin(T * 5 * t);
        for (let k = 1; k <= 11; k++) out[i] += (Math.sin(T * 264 * k * (t + sway / T)) + 0.7 * Math.sin(T * 265 * k * t + k)) / k ** 1.25;
      }
    }
  let most = 0;
  for (const v of out) most = Math.max(most, Math.abs(v));
  const fall = DRAWN_RATE * 0.03;
  for (let i = 0; i < n; i++) out[i] *= (voice === 'bow' ? 1 : Math.min(1, i / 14) * Math.min(1, (n - 1 - i) / fall)) / most;
  return out;
}

/** How far ahead a beat is written: no slow frame trips it. */
const AHEAD = 0.3;
/** Each instrument against the others. */
const LEVEL: Record<Note['voice'], number> = { dhol: 1.05, slap: 0.52, ge: 0.9, na: 0.42, tin: 0.38, jing: 0.24, pluck: 0.6, bow: 0.58 };

export class ChaseScore {
  private composer: Composer;
  private kit = new Map<Note['voice'], AudioBuffer>();
  /** Pauses, speech and fights; then the held breath after a catch. */
  private bus: GainNode;
  private dip: GainNode;
  private sides: AudioNode[];
  private drone: GainNode;
  private dull: BiquadFilterNode;
  private beatAt = 0;
  private due = 0;

  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
    seed = 1 + Math.floor(Math.random() * 1e6)
  ) {
    this.composer = new Composer(seed);
    this.bus = ctx.createGain();
    this.dip = ctx.createGain();
    this.bus.gain.value = 0;
    this.dip.connect(this.bus).connect(out);
    this.sides = [-0.42, 0, 0.42].map((pan) => {
      if (!pan) return this.dip;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(this.dip);
      return p;
    });
    this.dull = ctx.createBiquadFilter();
    this.dull.type = 'lowpass';
    this.dull.frequency.value = 180;
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    this.dull.connect(this.drone).connect(this.dip);
    // the root, itself again a hair away (they beat slowly), and the fifth
    for (const [hz, loud] of [[66, 0.5], [66.31, 0.5], [99, 0.22]]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      g.gain.value = loud;
      o.connect(g).connect(this.dull);
      o.start();
    }
  }

  /** Called every frame. */
  set(chase: number, hush: boolean, fight: boolean, t: number): void {
    // one instrument a frame, so that none is late for it
    const missing = this.kit.size < VOICES.length ? VOICES.find((v) => !this.kit.has(v)) : undefined;
    if (missing) {
      const data = drawn(missing),
        buffer = this.ctx.createBuffer(1, data.length, DRAWN_RATE);
      buffer.getChannelData(0).set(data);
      this.kit.set(missing, buffer);
    }
    const c = this.composer;
    if (!chase && !c.heat) return;
    if (this.beatAt < t) {
      // it begins, or was away: from the first beat
      if (this.beatAt < t - 1) c.sam();
      this.beatAt = t + 0.08;
    }
    while (this.beatAt < t + AHEAD) {
      const beat = c.next(chase);
      if (!fight) for (const n of beat.notes) this.play(n, this.beatAt + n.at);
      this.drone.gain.setTargetAtTime(0.16 * ramp(0, 0.3, c.heat) + 0.1 * c.heat, this.beatAt, 0.35);
      this.dull.frequency.setTargetAtTime(150 + 420 * c.heat ** 1.5, this.beatAt, 0.4);
      this.beatAt += beat.long;
    }
    if (t < this.due) return;
    this.due = t + 0.1;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(fight ? 0 : hush ? 0.3 : 1, t, fight || hush ? 0.12 : 0.4);
    // (it stops by itself when nobody calls: the game is paused, or its tab hidden)
    this.bus.gain.setTargetAtTime(0, t + 0.6, 0.12);
  }
  /** At once: the world is closed, or the music turned off. */
  quiet(t: number): void {
    if (!this.beatAt) return;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(0, t, 0.08);
    this.due = 0;
    this.beatAt = 0;
    this.composer.heat = 0;
  }
  /** Somebody is caught: it holds its breath, and comes in again on a first beat. */
  breathe(t: number): void {
    const g = this.dip.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.14, t, 0.025);
    g.setTargetAtTime(1, t + 0.55, 0.12);
    this.composer.sam();
  }

  private play(n: Note, at: number): void {
    const buffer = this.kit.get(n.voice);
    if (!buffer) return;
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain(),
      loud = n.loud * LEVEL[n.voice];
    source.buffer = buffer;
    let long = buffer.duration;
    if (n.voice === 'pluck' || n.voice === 'bow') {
      const rate = n.hz / DRAWN_HZ[n.voice];
      source.playbackRate.value = rate;
      long = n.long;
      if (n.voice === 'bow') {
        source.loop = true;
        // a short stroke bites; a long one leans in
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(loud, at + (long > 1 ? long * 0.7 : 0.035));
      } else gain.gain.setValueAtTime(loud, at);
      gain.gain.setTargetAtTime(0, at + long, 0.03);
      long += 0.2;
    } else gain.gain.value = loud;
    source.connect(gain).connect(this.sides[n.side + 1]);
    source.start(at);
    source.stop(at + long);
    source.onended = () => gain.disconnect();
  }
}
