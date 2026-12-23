import type { Scape } from '../core/world/Soundscape';

type Voice = 'wind' | 'sea' | 'crowd' | 'crickets';
/** The sound of a place that never stops: wind, water, voices, crickets, and birds that call now and then. */
export class Ambience {
  private gains = {} as Record<Voice, GainNode>;
  private air: BiquadFilterNode;
  private bus: GainNode;
  private bird = 0;
  private due = 0;

  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 2.5; // (measured against the music, which would otherwise cover it)
    this.bus.connect(out);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
      data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss = (voice: Voice, type: BiquadFilterType, hz: number, q: number, from: number): BiquadFilterNode => {
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      src.buffer = noise;
      src.loop = true;
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      src.connect(filter).connect(this.voice(voice));
      src.start(0, from);
      return filter;
    };
    this.air = hiss('wind', 'bandpass', 300, 0.9, 0);
    hiss('sea', 'lowpass', 620, 0.3, 1);
    hiss('crowd', 'bandpass', 520, 1.6, 2);
    // a cricket: one high note, cut into a trill
    const note = ctx.createOscillator(),
      trill = ctx.createOscillator(),
      cut = ctx.createGain(),
      deep = ctx.createGain();
    note.frequency.value = 4224; // three octaves over the 528 Hz root
    trill.type = 'square';
    trill.frequency.value = 27;
    cut.gain.value = deep.gain.value = 0.5;
    trill.connect(deep).connect(cut.gain);
    note.connect(cut).connect(this.voice('crickets'));
    note.start();
    trill.start();
  }
  private voice(v: Voice): GainNode {
    const g = (this.gains[v] = this.ctx.createGain());
    g.gain.value = 0;
    g.connect(this.bus);
    return g;
  }

  /** Called every frame; the levels move ten times a second. */
  set(s: Scape | null, t: number): void {
    if (s && t < this.due) return;
    this.due = t + 0.1;
    const to = (v: Voice, level: number, ease: number) => this.gains[v].gain.setTargetAtTime(s ? level : 0, t, s ? ease : 0.15);
    const gust = 0.72 + 0.28 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1),
      swell = 0.45 + 0.55 * Math.sin(t * 0.55) ** 2;
    to('wind', (s?.wind ?? 0) * gust * 0.5, 0.5);
    to('sea', (s?.sea ?? 0) * swell * 0.42, 0.4);
    to('crowd', (s?.crowd ?? 0) * (0.35 + 0.65 * Math.random()) * 0.3, 0.09);
    to('crickets', (s?.crickets ?? 0) * (t % 1.15 < 0.6 ? 0.045 : 0), 0.03);
    if (!s) return;
    this.air.frequency.setTargetAtTime(210 + 620 * s.wind * gust, t, 0.5);
    // It fades by itself unless called again: every way of pausing, and a hidden tab, simply stops calling.
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(s.hush ? 1.1 : 2.5, t, 0.3);
    this.bus.gain.setTargetAtTime(0, t + 0.4, 0.12);
    if (t < this.bird || s.birds < 0.05) return;
    if (this.bird) this.call(t, s.birds);
    this.bird = t + (0.8 + 4.5 * Math.random()) / s.birds;
  }
  /** One bird, somewhere to the left or right: a few quick falling or rising notes. */
  private call(t: number, loud: number): void {
    const osc = this.ctx.createOscillator(),
      env = this.ctx.createGain(),
      pan = this.ctx.createStereoPanner(),
      base = 2112 * [1, 1.125, 1.25, 1.5, 1.667][Math.floor(Math.random() * 5)],
      n = 2 + Math.floor(Math.random() * 4),
      long = 0.07 + 0.08 * Math.random(),
      slide = Math.random() < 0.5 ? 0.8 : 1.25;
    pan.pan.value = Math.random() * 1.6 - 0.8;
    env.gain.value = 0;
    for (let i = 0; i < n; i++) {
      const at = t + i * long * 1.7;
      osc.frequency.setValueAtTime(base, at);
      osc.frequency.exponentialRampToValueAtTime(base * slide, at + long);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime((0.03 + 0.05 * Math.random()) * loud, at + long * 0.25);
      env.gain.linearRampToValueAtTime(0, at + long);
    }
    osc.connect(env).connect(pan).connect(this.bus);
    osc.start(t);
    osc.stop(t + n * long * 1.7 + 0.1);
    osc.onended = () => pan.disconnect();
  }
}
