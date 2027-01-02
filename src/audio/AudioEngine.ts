import { AudioHooks, Footing } from '../core/types';
import type { Ear, Rider, Scape } from '../core/world/Soundscape';
import { Ambience } from './Ambience';
import { ChaseScore } from './ChaseScore';
import { Riders } from './Riders';
import { CUES, type TagCue } from './TagCues';
import { Voices } from './Voices';
import type { Foley } from './WorldSamples';

/** Every sound in the game is tuned to this root (and its octaves): 528 Hz. */
export const ROOT_HZ = 528;
/** Just-intonation major pentatonic on the root: always consonant, never a sour note. */
const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];

/** Snap any frequency to the nearest note of the 528 Hz pentatonic scale (any octave). */
export function tuneTo528(freq: number): number {
  if (!(freq > 0)) return ROOT_HZ;
  const octave = Math.floor(Math.log2(freq / ROOT_HZ));
  let best = ROOT_HZ;
  let bestDist = Infinity;
  for (const o of [octave - 1, octave, octave + 1]) {
    for (const r of PENTATONIC) {
      const f = ROOT_HZ * Math.pow(2, o) * r;
      const d = Math.abs(Math.log2(f / freq));
      if (d < bestDist) {
        bestDist = d;
        best = f;
      }
    }
  }
  return best;
}

/**
 * Pure Web Audio API procedural cosmic synthesizer & interactive dimensional soundscape.
 * The mix and local recordings unlock on first user interaction.
 */
/**
 * The game's original sound (as it was when the game began), kept as it was. The game later grew
 * from 8 stages to 12; each of the 12 plays the drone of the original stage it grew out of, so
 * no dimension sounds thicker or brighter than the original did.
 */
const ORIGINAL_STAGE = [0, 1, 2, 3, 4, 5, 5, 6, 6, 6, 7, 7];

/** Footsteps: filter, sweep from → to (Hz), gain, seconds. */
const STEPS: Record<Footing, [BiquadFilterType, number, number, number, number]> = {
  stone: ['bandpass', 1900, 700, 0.13, 0.05],
  wood: ['bandpass', 620, 240, 0.24, 0.08],
  grass: ['highpass', 2600, 1700, 0.05, 0.11],
  sand: ['bandpass', 1500, 900, 0.09, 0.12],
  snow: ['bandpass', 3200, 1100, 0.12, 0.16],
};

/** Eight-beat drums for a fight: [skin in Hz, how loud]. */
const DRUMS: [number, number][] = [[66, 0.42], [0, 0], [198, 0.16], [132, 0.2], [66, 0.3], [198, 0.14], [132, 0.26], [198, 0.18]];

/** Seconds from one heartbeat to the next at this heat of a chase; 0 is none, as in a calm game. */
export const heartGap = (chase: number): number => (chase > 0.6 ? 1.05 - 0.63 * Math.min(1, (chase - 0.6) / 0.4) : 0);

export class AudioEngine implements AudioHooks {
  private ctx: BaseAudioContext | null = null;
  readonly dialogue = new Voices(() => this.masterGain);
  readonly narrator = new Voices(() => this.masterGain);
  /** Settings → music on / off: the drone (sounds stay). */
  private musicGain: GainNode | null = null;
  private musicOn = true;
  /** Settings → volume: overall, and the music's share. */
  private volume = 1;
  private musicLevel = 1;
  /** Not the same note again within 40 ms (held keys can't machine-gun it). */
  private lastNoteAt = new Map<number, number>();
  /** Tests: shift "now" to place sounds on an offline timeline. */
  private offset = 0;
  private masterGain: GainNode | null = null;
  private limiter: AudioNode | null = null;
  private tap: MediaStreamAudioDestinationNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneGains: GainNode[] = [];
  /** One soft high voice for each puzzle solved in this chapter. */
  private solvedGains: GainNode[] = [];
  private solved = 0;
  private muted = false;
  private currentDim = 0;
  /** The stage (0–11) whose drone is playing (currentDim is its original-stage voice count). */
  private currentStage = 0;

  // A chord built on 528 Hz, one more voice for each dimension you climb (0D → 11D)
  private readonly harmonicFreqs = [
    ROOT_HZ / 8, // 0D: 66 Hz, the root far below
    ROOT_HZ / 4, // 1D: 132 Hz
    (ROOT_HZ / 4) * 1.5, // 2D: 198 Hz, a fifth
    ROOT_HZ / 2, // 3D: 264 Hz
    (ROOT_HZ / 2) * 1.25, // 4D: 330 Hz, a major third
    (ROOT_HZ / 2) * 1.5, // 5D–6D: 396 Hz
    (ROOT_HZ / 2) * (5 / 3), // 7D–9D: 440 Hz
    ROOT_HZ, // 10D–11D: 528 Hz itself
  ];

  /** Silent while another part of the page plays (Unfold has sound of its own). */
  hush(on: boolean): void {
    this.hushed = on;
    const live = this.ctx as AudioContext | null;
    if (on && live?.state === 'running') void live.suspend?.();
    else if (!on) this.ctx && this.unlock();
  }
  private hushed = false;

  unlock(): void {
    if (this.hushed) return;
    if (this.ctx) {
      const live = this.ctx as AudioContext;
      if (live.state === 'suspended' && typeof live.resume === 'function') {
        void live.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.attach(new AudioCtx());
  }

  /** What is heard now, for a clip of the game (silent while the sound is off). */
  recording(): MediaStream | null {
    if (!this.tap && this.limiter && this.ctx && 'createMediaStreamDestination' in this.ctx) this.limiter.connect((this.tap = (this.ctx as AudioContext).createMediaStreamDestination()));
    return this.tap?.stream ?? null;
  }

  /** Build the sound on a context (the live one, or an OfflineAudioContext in tests). */
  attach(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.26 * this.volume;
    // A safety limiter only: it does nothing unless many sounds at once would clip
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    this.masterGain.connect(limiter);
    limiter.connect(this.ctx.destination);
    this.limiter = limiter;
    this.tap = null;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicOn ? this.musicLevel : 0;
    this.musicGain.connect(this.masterGain);
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 360;
    this.droneFilter.Q.value = 2.4;
    this.droneFilter.connect(this.musicGain);

    for (let i = 0; i < this.harmonicFreqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = this.harmonicFreqs[i];
      osc.detune.value = (i - 3.5) * 3.2;

      const g = this.ctx.createGain();
      g.gain.value = 0.0001;
      osc.connect(g);
      g.connect(this.droneFilter);
      osc.start();

      this.droneOscs.push(osc);
      this.droneGains.push(g);
    }

    this.solvedGains = [2, 4, 5, 3, 6].map((h, i) => {
      const osc = this.ctx!.createOscillator(), g = this.ctx!.createGain();
      let f = this.harmonicFreqs[h % this.harmonicFreqs.length];
      while (f < 260) f *= 2;
      while (f > 800) f /= 2;
      osc.frequency.value = f;
      osc.detune.value = i % 2 ? 4 : -4;
      g.gain.value = 0;
      osc.connect(g).connect(this.musicGain!);
      osc.start();
      return g;
    });

    this.setDimensionAmbience(this.currentStage);
  }

  /** The music grows by a voice with each puzzle solved. */
  setSolved(count: number): void {
    if (count === this.solved) return;
    this.solved = count;
    if (this.ctx) this.solvedGains.forEach((g, i) => g.gain.setTargetAtTime(i < count ? 0.035 / Math.sqrt(i + 1) : 0, this.now(), 1.5));
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.dialogue.hush();
      this.narrator.hush();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.26 * this.volume, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Settings → music on / off (the drone; sound effects stay). */
  setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(on ? this.musicLevel : 0, this.ctx.currentTime, 0.3);
  }

  /** Settings → volume sliders, each 0–1. */
  setVolume(volume: number, music: number): void {
    this.volume = volume;
    if (!volume) {
      this.dialogue.hush();
      this.narrator.hush();
    }
    this.musicLevel = music;
    if (!this.ctx) return;
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : 0.26 * volume, this.ctx.currentTime, 0.08);
    this.musicGain?.gain.setTargetAtTime(this.musicOn ? music : 0, this.ctx.currentTime, 0.08);
  }

  isMusicOn(): boolean {
    return this.musicOn;
  }

  setDimensionAmbience(stageIndex: number): void {
    const dimIndex = ORIGINAL_STAGE[Math.max(0, Math.min(ORIGINAL_STAGE.length - 1, stageIndex))];
    this.currentStage = stageIndex;
    this.currentDim = dimIndex;
    this.setSolved(0);
    if (!this.ctx || !this.droneFilter) return;
    const now = this.now();

    for (let i = 0; i < this.droneGains.length; i++) {
      const active = i <= dimIndex;
      const target = active ? 0.14 / Math.sqrt(i + 1) : 0.0001;
      this.droneGains[i].gain.setTargetAtTime(target, now, 0.45);
    }

    const cutoff = 260 + dimIndex * 165;
    this.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.45);
  }

  setTensionModulation(amount: number, wOffset = 0): void {
    if (!this.ctx || !this.droneFilter) return;
    const now = this.now();
    const baseCutoff = 260 + this.currentDim * 165;
    const targetCutoff = Math.min(4800, Math.max(180, baseCutoff + amount * 1400 + (wOffset + 2) * 140));
    this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
  }

  playPulse(freq = 220, gain = 0.22, type: OscillatorType = 'sine'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    const tuned = tuneTo528(freq);
    const last = this.lastNoteAt.get(tuned) ?? -1;
    if (now - last < 0.04) return;
    this.lastNoteAt.set(tuned, now);
    if (this.lastNoteAt.size > 64) this.lastNoteAt.clear();
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(tuned, now);
    osc.frequency.exponentialRampToValueAtTime(tuned * 0.985, now + 0.28);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  /**
   * Two notes at once, exactly as given (not snapped to the scale), so you can hear "beats":
   * when two notes are nearly the same, their sum wobbles, faster the further apart they are.
   */
  playTwoTones(f1: number, f2: number, seconds = 1.2, gain = 0.12): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.08);
    env.gain.setValueAtTime(gain, now + seconds - 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    env.connect(this.masterGain);
    for (const f of [f1, f2]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + seconds + 0.05);
    }
  }

  playLockChime(lockNum: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    // A rising arpeggio on 528 Hz: root, third, fifth, octave (a step higher for each lock)
    const base = ROOT_HZ * [1, 9 / 8, 5 / 4][Math.max(0, Math.min(2, lockNum - 1))];
    const notes = [base, base * 1.25, base * 1.5, base * 2.0].map(tuneTo528);

    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t0);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.9);
    });
  }

  playBreakoutRiser(dimIndex: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    // Shepard-inspired dual-octave ascending riser for dimensional breakout
    for (let layer = 0; layer < 3; layer++) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = layer === 0 ? 'sawtooth' : 'sine';

      // Two octaves up, landing on 528 Hz (and the fifth / octave above it)
      const startFreq = (ROOT_HZ / 4) * [1, 1.5, 2][layer];
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 4, now + 1.45);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(4200, now + 1.35);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.12 / (layer + 1), now + 0.5);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.7);
    }
  }

  playErrorThud(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(ROOT_HZ / 8, now);
    osc.frequency.exponentialRampToValueAtTime(ROOT_HZ / 16, now + 0.22);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  private noise: AudioBuffer | null = null;
  private lastImpact = -1;

  private hiss(): AudioBuffer {
    if (!this.noise) {
      this.noise = this.ctx!.createBuffer(1, this.ctx!.sampleRate / 2, this.ctx!.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  /** Shaped noise: the breath and crack of a blow, which no pure tone can give. */
  private playNoise(type: BiquadFilterType, from: number, to: number, gain: number, seconds: number, out = this.masterGain, top = 0.08): void {
    if (!this.ctx || !out) return;
    const now = this.now();
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    src.buffer = this.hiss();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + seconds);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + seconds * top);
    env.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    src.connect(filter);
    filter.connect(env);
    env.connect(out);
    src.start(now, Math.random() * 0.1);
    src.stop(now + seconds);
  }

  playImpact(weight = 0.4, pitch = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    if (now - this.lastImpact < 0.03) return; // one sweep through a crowd is one sound
    this.lastImpact = now;
    const length = 0.12 + 0.2 * weight;
    this.playNoise('lowpass', 2600 * pitch, 240 * pitch, 0.35 + 0.35 * weight, length);
    // The body of the blow: a low root note that drops an octave.
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.frequency.setValueAtTime((ROOT_HZ / 4) * pitch, now);
    osc.frequency.exponentialRampToValueAtTime((ROOT_HZ / 8) * pitch, now + length);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.3 + 0.4 * weight, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + length + 0.05);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + length + 0.06);
  }

  playClang(clean = true): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playNoise('highpass', 5200, 2400, clean ? 0.4 : 0.22, clean ? 0.09 : 0.06);
    const now = this.now();
    // The partials of a struck blade: far apart and not in tune with each other, over the 528 root.
    const partials = clean ? [2, 5.43, 8.93] : [1, 2.76];
    partials.forEach((ratio, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const length = (clean ? 0.7 : 0.16) / (1 + i * 0.7);
      osc.frequency.value = ROOT_HZ * ratio;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime((clean ? 0.2 : 0.14) / (i + 1), now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + length);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + length + 0.02);
    });
  }

  playInstrument(kind: number, freq: number, gain = 0.2, bus = this.masterGain): void {
    if (!this.ctx || !bus || this.muted || gain < 0.004) return;
    const ctx = this.ctx,
      now = this.now(),
      out = ctx.createGain();
    out.connect(bus);
    // each voice: [partials with their strength, attack, length, how it falls]
    const [partials, attack, length] = (
      [
        [[[1, 1], [2, 0.32], [3, 0.09]], 0.07, 0.62],
        [[[1, 1], [1.6, 0.4]], 0.004, 0.26],
        [[[1, 1], [2, 0.6], [3, 0.42], [4, 0.24], [5, 0.16], [7, 0.08]], 0.004, 1.5],
        [[[1, 1], [2, 0.7], [3, 0.5], [4, 0.3], [5, 0.2]], 0.35, 2.3],
      ] as [number[][], number, number][]
    )[kind];
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(gain, now + attack);
    if (kind === 0 || kind === 3) out.gain.setValueAtTime(gain * 0.85, now + length * 0.6);
    out.gain.exponentialRampToValueAtTime(0.0001, now + length);
    for (const [ratio, much] of partials) {
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio * (kind === 1 ? 1.7 : kind === 3 ? 0.94 : kind === 2 ? 1.006 : 0.985), now);
      // a drum's skin drops, a breath rises into the note
      osc.frequency.exponentialRampToValueAtTime(freq * ratio, now + (kind === 1 ? 0.07 : 0.09 + 0.25 * +(kind === 3)));
      env.gain.setValueAtTime(much, now);
      if (kind === 2) env.gain.exponentialRampToValueAtTime(0.0001, now + length / (0.6 + ratio * 0.4));
      osc.connect(env);
      env.connect(out);
      osc.start(now);
      osc.stop(now + length + 0.02);
    }
    if (kind !== 2) this.playNoise('bandpass', kind === 1 ? 1500 : freq * 2, kind === 1 ? 500 : freq * 2.2, gain * (kind === 1 ? 0.7 : 0.16), kind === 1 ? 0.05 : Math.min(0.45, length), bus);
  }

  private ambience?: Ambience;
  /** Return false if the clip has yet to load, so the caller can synthesize the hit. */
  playFoley(name: Foley, loud = 1): boolean {
    if (!this.ambience || this.muted) return false;
    return this.ambience.samples.hit(name, this.now(), loud);
  }

  private step = 0;
  private stepAt = 0;
  private phraseAt = 0;
  private heartAt = 0;
  private score?: ChaseScore;
  private riders?: Riders;
  /** How fast we go, past what the engine's own power tells: 0 at 115 km/h, 1 at 799. */
  private fast = 0;
  setScape(s: Scape | null): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.now();
    if (s) this.ambience ??= new Ambience(this.ctx, this.masterGain);
    this.ambience?.set(s, now);
    this.fast = s?.fast ?? 0;
    if (!s || this.muted || !this.musicOn || !this.musicLevel) {
      this.score?.quiet(now);
      // without music, a chaser who is near is still heard: a heart, faster the nearer
      const gap = heartGap(s?.chase ?? 0);
      if (!s || !gap || this.muted || s.fight >= 0.9) this.heartAt = 0;
      else if (now >= this.heartAt) {
        const loud = (0.3 + 0.3 * (1.05 - gap)) * (s.hush ? 0.4 : 1);
        this.playInstrument(1, 66, loud);
        this.later(now + 0.16, () => this.playInstrument(1, 66, loud * 0.6));
        this.heartAt = now + gap;
      }
      return;
    }
    this.heartAt = 0;
    const chase = s.chase ?? 0,
      fought = s.fight >= 0.9;
    if (chase) this.score ??= new ChaseScore(this.ctx, this.musicGain!);
    this.score?.set(chase, s.hush, fought, now);
    if (chase && !fought) {
      // the chase has the drums, and the flute waits
      this.phraseAt = now + 8;
    } else if (s.fight > 0) {
      // drums, written a little ahead so that no slow frame trips them
      if (this.stepAt < now) (this.stepAt = now + 0.05), (this.step = 0);
      for (; this.stepAt < now + 0.15; this.stepAt += 0.17, this.step++) {
        const [skin, loud] = DRUMS[this.step % DRUMS.length];
        if (skin) this.later(this.stepAt, () => this.playInstrument(1, skin, 1.4 * loud * s.fight, this.musicGain));
      }
      this.phraseAt = now + 8;
    } else if (now > this.phraseAt) {
      // now and then a few notes: a flute by day, strings by night
      let at = now + 0.1,
        note = 3 + Math.floor(Math.random() * 4);
      if (this.phraseAt && !s.hush) for (let i = 4 + Math.floor(Math.random() * 4); i >= 0; i--) {
        const n = i ? note : 5; // (it comes home to the root)
        this.later(at, () => this.playInstrument(s.night > 0.5 ? 2 : 0, (ROOT_HZ / 2) * 2 ** Math.floor(n / 5) * PENTATONIC[n % 5], 0.075, this.musicGain));
        at += [0.45, 0.45, 0.9][Math.floor(Math.random() * 3)];
        note = Math.max(1, Math.min(9, note + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      }
      this.phraseAt = at + 11 + 12 * Math.random();
    }
  }
  private later(t: number, fn: () => void): void {
    const was = this.offset;
    this.offset = t - this.ctx!.currentTime;
    fn();
    this.offset = was;
  }

  private cueAt = -9;
  playTag(kind: TagCue): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.now();
    // slipping away never talks over a cue that matters more, nor over itself
    if (kind === 'close' && now - this.cueAt < 0.9) return;
    this.cueAt = now;
    if (kind !== 'close' && kind !== 'start') this.score?.breathe(now);
    const { tones, breaths } = CUES[kind];
    for (const [at, from, to, loud, rise, long, wave] of tones) {
      const osc = this.ctx.createOscillator(),
        env = this.ctx.createGain(),
        t = now + at;
      osc.type = wave;
      osc.frequency.setValueAtTime(from, t);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + Math.min(long * 0.8, from > to ? 0.45 : rise + 0.05));
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(loud, t + rise);
      env.gain.exponentialRampToValueAtTime(loud * 0.002, t + long);
      env.gain.linearRampToValueAtTime(0, t + long + 0.02);
      osc.connect(env).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + long + 0.03);
      osc.onended = () => env.disconnect();
    }
    for (const [at, type, from, to, loud, long, top] of breaths) this.later(now + at, () => this.playNoise(type, from, to, loud, long, this.masterGain, top));
  }

  /** The others on the road, as `ear` hears them while looking along `look`; `mine` is the place in `all` that is our own. */
  hearRiders(ear: Ear, look: { readonly x: number; readonly z: number }, all: readonly (Rider | null | undefined)[], mine: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.riders ??= new Riders(this.ctx, this.masterGain, () => this.hiss());
    this.riders.set(ear, look, all, mine, this.now());
  }

  private engine?: { a: OscillatorNode; b: OscillatorNode; filter: BiquadFilterNode; gain: GainNode };
  setEngine(power: number, flying = false): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.now();
    if (!this.engine) {
      if (power <= 0) return;
      const a = this.ctx.createOscillator(),
        b = this.ctx.createOscillator(),
        filter = this.ctx.createBiquadFilter(),
        gain = this.ctx.createGain();
      a.type = 'sawtooth';
      b.type = 'square';
      filter.type = 'lowpass';
      gain.gain.value = 0;
      a.connect(filter);
      b.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      a.start();
      b.start();
      this.engine = { a, b, filter, gain };
    }
    const { a, b, filter, gain } = this.engine,
      hz = (44 + power * (flying ? 150 : 95)) * (1 + 0.45 * this.fast + 0.012 * Math.sin(now * 1.7) * Math.sin(now * 0.43));
    a.frequency.setTargetAtTime(hz, now, 0.08);
    b.frequency.setTargetAtTime(hz * (flying ? 1.5 : 0.502), now, 0.08);
    filter.frequency.setTargetAtTime(180 + power * 900 + 260 * this.fast, now, 0.08);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(this.muted || power <= 0 ? 0 : (0.028 + 0.035 * power) * (1 + 0.4 * this.fast), now, 0.1);
    gain.gain.setTargetAtTime(0, now + 0.4, 0.1); // (it stops by itself when the game is paused)
  }

  /** A motorbike's horn: two notes that do not quite agree. */
  playHorn(loud = 1): void {
    if (!this.ctx || !this.masterGain || this.muted || loud <= 0) return;
    const now = this.now(),
      gain = this.ctx.createGain(),
      soft = this.ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2400;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.07 * loud, now + 0.015);
    gain.gain.setValueAtTime(0.07 * loud, now + 0.3);
    gain.gain.linearRampToValueAtTime(0, now + 0.36);
    soft.connect(gain).connect(this.masterGain);
    for (const hz of [415, 523]) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = hz;
      o.connect(soft);
      o.start(now);
      o.stop(now + 0.38);
      o.onended = () => o.disconnect();
    }
  }

  playWhoosh(near = 1): void {
    if (this.muted) return;
    this.playNoise('bandpass', 500, 2100, 0.22 * near, 0.17);
  }

  playFootstep(footing: Footing, weight = 0.3): void {
    if (this.muted) return;
    const [type, from, to, gain, seconds] = STEPS[footing];
    const vary = 0.85 + 0.3 * Math.random(); // no two steps alike
    this.playNoise(type, from * vary, to * vary, gain * (0.6 + weight), seconds * (0.9 + 0.5 * weight));
    // the heel's weight under the scuff
    this.playNoise('lowpass', 190 * vary, 60, 0.3 * (0.4 + weight), 0.07);
  }

  dispose(): void {
    const live = this.ctx as AudioContext | null;
    // A rendered OfflineAudioContext closes itself. Chromium also exposes
    // close() there, but calling it rejects with InvalidStateError.
    if (live && live.state !== 'closed' && !('startRendering' in live) && typeof live.close === 'function') void live.close();
    this.ctx = null;
    this.ambience = undefined;
    this.score = undefined;
    this.riders = undefined;
    this.noise = null;
    this.engine = undefined;
  }

  /** Tests: the drone plays by itself (nothing to schedule). */
  scheduleUntil(_t: number): void {}

  /** Tests: run `fn` as if it happened `t` seconds into an offline timeline. */
  at(t: number, fn: () => void): void {
    if (!this.ctx) return;
    this.offset = t - this.ctx.currentTime;
    fn();
    this.offset = 0;
  }

  private now(): number {
    return (this.ctx?.currentTime ?? 0) + this.offset;
  }
}
