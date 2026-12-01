import { AudioHooks } from '../core/types';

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
 * Zero external audio assets required. Unlocks cleanly on first user interaction.
 */
export class AudioEngine implements AudioHooks {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneGains: GainNode[] = [];
  private muted = false;
  private currentDim = 0;

  // A chord built on 528 Hz, one more voice for each dimension you climb (0D → 11D)
  private readonly harmonicFreqs = [
    ROOT_HZ / 8, // 0D: 66 Hz, the root far below
    ROOT_HZ / 4, // 1D: 132 Hz
    (ROOT_HZ / 4) * 1.5, // 2D: 198 Hz, a fifth
    ROOT_HZ / 2, // 3D: 264 Hz
    (ROOT_HZ / 2) * 1.25, // 4D: 330 Hz, a major third
    (ROOT_HZ / 2) * 1.5, // 5D: 396 Hz
    (ROOT_HZ / 2) * (5 / 3), // 6D: 440 Hz
    ROOT_HZ, // 7D: 528 Hz itself
    ROOT_HZ * (9 / 8), // 8D: 594 Hz
    ROOT_HZ * (5 / 4), // 9D: 660 Hz
    ROOT_HZ * (3 / 2), // 10D: 792 Hz
    ROOT_HZ * (5 / 3), // 11D: 880 Hz (all on the 528 Hz pentatonic scale)
  ];

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.26;
    this.masterGain.connect(this.ctx.destination);

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 360;
    this.droneFilter.Q.value = 2.4;
    this.droneFilter.connect(this.masterGain);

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

    this.setDimensionAmbience(this.currentDim);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.26, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setDimensionAmbience(dimIndex: number): void {
    this.currentDim = dimIndex;
    if (!this.ctx || !this.droneFilter) return;
    const now = this.ctx.currentTime;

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
    const now = this.ctx.currentTime;
    const baseCutoff = 260 + this.currentDim * 165;
    const targetCutoff = Math.min(4800, Math.max(180, baseCutoff + amount * 1400 + (wOffset + 2) * 140));
    this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
  }

  /**
   * Two notes at once, exactly as given (not snapped to the scale), so you can hear "beats":
   * when two notes are nearly the same, their sum wobbles, faster the further apart they are.
   */
  playTwoTones(f1: number, f2: number, seconds = 1.2, gain = 0.12): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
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

  playPulse(freq = 220, gain = 0.22, type: OscillatorType = 'sine'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    const tuned = tuneTo528(freq);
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

  playLockChime(lockNum: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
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
    const now = this.ctx.currentTime;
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
    const now = this.ctx.currentTime;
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

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
