import { PLAN } from '../core/unfold/Course';
import type { Run } from '../core/unfold/Run';

/** Sa, and the five notes of Bhūpālī: any of them sounds well with any other. */
const SA = 146.83,
  SCALE = [0, 2, 4, 7, 9];
const note = (n: number): number => SA * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12);
/** How far ahead the next notes are handed to the sound card. */
const AHEAD = 0.14;
/** The tune the walls play as they are passed: it climbs, turns and climbs higher, as an ālāp does. */
const TUNE = [0, 2, 4, 5, 4, 2, 4, 7, 5, 4, 7, 9, 7, 5, 9, 10, 9, 7, 5, 7, 4, 5, 2, 4];

/** The music of a run. Each dimension brings one more voice, and every wall stands on its beat. */
export class Music {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private tone!: BiquadFilterNode;
  private band!: GainNode;
  private tap!: GainNode;
  private hiss!: AudioBuffer;
  private drone: { stop(): void } | null = null;
  /** The next quarter beat to be written down. */
  private step = 0;
  private walls = 0;
  private held = false;

  constructor(
    private volume: number,
    private music: number
  ) {}

  /** Browsers let sound begin only with a press. */
  wake(): void {
    if (this.ctx) return void (this.ctx.state === 'suspended' && !this.held && this.ctx.resume());
    const Kind = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Kind) return;
    const c = (this.ctx = new Kind({ latencyHint: 'interactive' }));
    this.out = c.createGain();
    this.out.gain.value = this.volume * 0.7;
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 5;
    press.release.value = 0.16;
    this.out.connect(press).connect(c.destination);
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 16000;
    this.band = c.createGain();
    this.band.gain.value = this.music;
    this.band.connect(this.tone).connect(this.out);
    // a room to play in: three echoes, each darker
    this.tap = c.createGain();
    this.tap.gain.value = 0.3;
    const wait = c.createDelay(1),
      back = c.createGain(),
      dull = c.createBiquadFilter();
    wait.delayTime.value = 0.28;
    back.gain.value = 0.36;
    dull.frequency.value = 2400;
    this.tap.connect(wait).connect(dull).connect(back).connect(wait);
    dull.connect(this.out);
    const n = c.sampleRate;
    this.hiss = c.createBuffer(1, n, n);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.hum();
  }
  /** The tanpura under everything: four strings, always sounding. */
  private hum(): void {
    const c = this.ctx!,
      g = c.createGain(),
      all: OscillatorNode[] = [];
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.055, c.currentTime + 1.5);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    for (const [hz, off] of [[SA / 2, 0], [SA / 2, 4], [SA * 0.75, -3], [SA, 2]]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      o.detune.value = off;
      o.connect(f);
      o.start();
      all.push(o);
    }
    f.connect(g).connect(this.band);
    this.drone = { stop: () => all.forEach((o) => o.stop()) };
  }

  private pluck(hz: number, at: number, loud: number, long = 0.5, into: AudioNode = this.out): void {
    const c = this.ctx!,
      g = c.createGain(),
      a = c.createOscillator(),
      b = c.createOscillator(),
      f = c.createBiquadFilter();
    a.type = 'triangle';
    b.type = 'sawtooth';
    a.frequency.setValueAtTime(hz * 1.012, at);
    a.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
    b.frequency.value = hz * 2.001;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(9000, hz * 9), at);
    f.frequency.exponentialRampToValueAtTime(hz * 1.6, at + long * 0.7);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    const thin = c.createGain();
    thin.gain.value = 0.3;
    a.connect(f);
    b.connect(thin).connect(f);
    f.connect(g);
    g.connect(into);
    g.connect(this.tap);
    for (const o of [a, b]) o.start(at), o.stop(at + long + 0.02);
  }
  private drum(from: number, to: number, at: number, loud: number, long: number, into: AudioNode = this.band): void {
    const c = this.ctx!,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long * 0.45);
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(into);
    o.start(at);
    o.stop(at + long + 0.02);
  }
  private air(hz: number, q: number, at: number, loud: number, long: number, to = hz, into: AudioNode = this.band): void {
    const c = this.ctx!,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.hiss;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(hz, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(f).connect(g).connect(into);
    s.start(at, Math.random() * 0.5);
    s.stop(at + long + 0.02);
  }

  begin(): void {
    this.step = 0;
    this.walls = 0;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t);
    this.tone.frequency.setTargetAtTime(16000, t, 0.05);
    this.air(300, 1.2, t, 0.16, 0.3, 3800, this.out);
  }
  /** Write down what falls in the next moment. */
  play(run: Run): void {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    for (;;) {
      const beat = this.step / 4,
        s = run.course.stretches.find((o) => beat >= o.from && beat < o.to);
      if (!s) {
        // (not built yet: it will be before it is heard)
        if (beat > run.beat + 4) return;
        run.course.at(run.t + 4);
        if (!run.course.stretches.some((o) => beat < o.to)) return;
        continue;
      }
      const at = s.t + (beat - s.from) * s.beat - run.t;
      if (at > AHEAD) return;
      this.step++;
      if (at < -0.03) continue;
      this.bar(s.home ? 11 : s.dim, this.step - 1, c.currentTime + Math.max(0, at), s.home);
    }
  }
  private bar(dim: number, step: number, t: number, home: boolean): void {
    const q = step % 16,
      beat = q % 4 === 0;
    // 0D: a heart. Each world after it adds a voice, and keeps the others.
    if (beat) {
      this.drum(dim < 2 ? 92 : 128, 41, t, dim < 2 ? 0.46 : 0.5, dim < 2 ? 0.26 : 0.18);
      // the slap of the hand on the skin: a phone plays nothing of the drum itself, and this is the beat it is flown to
      this.drum(q ? 640 : 760, 250, t, 0.3, 0.06);
      this.air(2300, 0.9, t, q ? 0.24 : 0.32, 0.03, 1500);
    }
    if (dim >= 1 && q % 8 === 0) this.pluck(note(q ? -2 : -5), t, 0.1, 0.7, this.band), this.pluck(note(q ? 3 : 0), t, 0.07, 0.5, this.band);
    if (dim >= 2 && q % 4 === 2) this.air(7600, 1.2, t, 0.13, 0.05);
    if (dim >= 3 && (q === 4 || q === 12)) this.air(1900, 0.8, t, 0.24, 0.12), this.drum(330, 210, t, 0.2, 0.09);
    if (dim >= 4 && [0, 3, 6, 10, 14].includes(q)) this.drum(note(-5) * 1.03, note(-5) * 0.5, t, 0.16, 0.19);
    // the tabla
    if (dim >= 5 && [2, 5, 7, 11, 13, 15].includes(q)) this.drum(q % 5 ? 560 : 400, q % 5 ? 520 : 260, t, 0.13, 0.11);
    if (dim >= 6 && q % 2 === 1) this.air(9000, 2, t, 0.045, 0.035);
    if (dim >= 7 && q % 2 === 0) this.pluck(note(5 + TUNE[(step / 2 + 3) % TUNE.length]), t, 0.035, 0.2, this.band);
    if (dim >= 9 && q === 14) this.air(900, 0.7, t, 0.14, 0.24, 5200);
    if (dim >= 11 && q % 4 === 0) this.pluck(note(10 + TUNE[(step / 4) % TUNE.length]), t, 0.03, 0.4, this.band);
    if (home && beat) this.pluck(note(10 - (step / 4) % 12), t, 0.1, 0.9);
  }

  // ── answers to what is done ────────────────────────────────────────────
  private now(play: (t: number) => void): void {
    if (this.ctx?.state === 'running') play(this.ctx.currentTime);
  }
  move(lane: number): void {
    this.now((t) => (this.air(2600 + lane * 500, 3, t, 0.09, 0.045, 900, this.out), this.drum(460 + lane * 90, 300 + lane * 60, t, 0.07, 0.05, this.out)));
  }
  bump(): void {
    this.now((t) => this.drum(110, 70, t, 0.22, 0.09, this.out));
  }
  turn(to: number, shape: boolean): void {
    this.now((t) => this.pluck(note((shape ? 8 : 10) + to * 2), t, 0.1, 0.22));
  }
  pass(close: boolean): void {
    const n = TUNE[this.walls++ % TUNE.length] + (this.walls > 48 ? 5 : 0);
    this.now((t) => {
      this.pluck(note(5 + n), t, 0.17, 0.6);
      if (close) this.pluck(note(10 + n), t + 0.035, 0.13, 0.7), this.air(5200, 1, t, 0.11, 0.2, 9000, this.out);
    });
  }
  strike(good: boolean): void {
    this.now((t) => (this.drum(good ? 620 : 380, 190, t, 0.3, 0.14, this.out), good && this.pluck(note(10), t, 0.16, 0.5)));
  }
  miss(): void {
    this.now((t) => this.air(500, 1, t, 0.07, 0.07, 260, this.out));
  }
  /** One dimension opens into the next. */
  unfold(dim: number): void {
    this.now((t) => {
      const beat = 60 / PLAN[dim].bpm;
      this.air(260, 0.9, t, 0.2, beat * 2.6, 6400, this.out);
      for (let i = 0; i < 4; i++) this.pluck(note(dim + i * 2), t + i * beat * 0.25, 0.09, 1);
    });
  }
  fell(): void {
    this.now((t) => {
      this.drum(150, 28, t, 0.95, 0.9, this.out);
      this.air(3200, 0.5, t, 0.42, 0.55, 180, this.out);
      for (const [i, n] of [7, 5, 2, 0].entries()) this.pluck(note(n), t + 0.12 + i * 0.09, 0.07, 0.8);
      this.tone.frequency.cancelScheduledValues(t);
      this.tone.frequency.setValueAtTime(5000, t);
      this.tone.frequency.exponentialRampToValueAtTime(260, t + 0.5);
    });
  }
  best(): void {
    this.now((t) => [5, 7, 9, 10, 12].forEach((n, i) => this.pluck(note(n), t + i * 0.085, 0.13, 1)));
  }
  hold(on: boolean): void {
    this.held = on;
    if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume());
  }
  /** Seconds between what is written down and what is heard: a strike is judged by what was heard. */
  get late(): number {
    const c = this.ctx;
    return c?.state === 'running' ? Math.min(0.08, (c.outputLatency || c.baseLatency || 0)) : 0;
  }
  dispose(): void {
    this.drone?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
