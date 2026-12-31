import type { Scape } from '../core/world/Soundscape';
import { RallyAudio } from './RallyAudio';
import { WorldSamples } from './WorldSamples';

type Voice = 'rushing' | 'sand' | 'pines' | 'salt' | 'high' | 'moor' | 'wind' | 'sea' | 'crowd' | 'crickets' | 'rain' | 'thunder';

/** Independent sheets of fine rain in each ear, punctuated by drops hitting
 * nearby leaves and roofs. Build once so a downpour needs no per-drop nodes. */
function rainBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, buffer = ctx.createBuffer(2, 3 * rate, rate);
  for (let ch = 0; ch < 2; ch++) {
    const samples = buffer.getChannelData(ch);
    let bed = 0;
    for (let i = 0; i < samples.length; i++) {
      bed += .29 * (Math.random() * 2 - 1 - bed);
      samples[i] = .52 * bed;
    }
    for (let i = 0; i < 180; i++) {
      const at = Math.floor(Math.random() * samples.length),
        pitch = (850 + Math.random() * 3100) * 2 * Math.PI / rate,
        n = Math.floor((.004 + Math.random() * .012) * rate),
        loud = .08 + .31 * Math.random() ** 2;
      for (let j = 0; j < n; j++) {
        const u = j / n;
        samples[(at + j) % samples.length] += loud * (1 - u) ** 3 * Math.sin(j * pitch * (1 + u * .32));
      }
    }
  }
  return buffer;
}

/** The sound of a place that never stops: wind, water, voices, crickets, and birds that call now and then. */
export class Ambience {
  private gains = {} as Record<Voice, GainNode>;
  private air: BiquadFilterNode;
  private gusts: StereoPannerNode;
  private rumble: BiquadFilterNode;
  private buffet: BiquadFilterNode;
  private sigh: BiquadFilterNode;
  private noise: AudioBuffer;
  private car?: RallyAudio;
  readonly samples: WorldSamples;
  private rumbling = false;
  private recordedThunder = false;
  private boosting = false;
  private sliding = false;
  private bus: GainNode;
  /** The speed the ear has grown used to. */
  private used = 0;
  private bird = 0;
  private due = 0;

  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 2.5; // (measured against the music, which would otherwise cover it)
    this.bus.connect(out);
    this.samples = new WorldSamples(ctx, this.bus);
    const noise = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)),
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
      src.connect(filter).connect(this.voice(voice, voice === 'wind' ? this.gusts : this.bus));
      src.start(0, from);
      return filter;
    };
    this.gusts = ctx.createStereoPanner();
    this.gusts.connect(this.bus);
    this.air = hiss('wind', 'bandpass', 300, 0.9, 0);
    hiss('sea', 'lowpass', 620, 0.3, 1);
    hiss('crowd', 'bandpass', 520, 1.6, 2);
    // speed is a low buffeting, not a hiss: that can be borne for five minutes
    this.buffet = hiss('rushing', 'lowpass', 240, 0.4, 0.7);
    hiss('sand', 'bandpass', 4100, 0.7, 1.4);
    this.sigh = hiss('pines', 'bandpass', 820, 0.7, 2.2);
    // two thin notes over the salt, the root and its fifth
    hiss('salt', 'bandpass', 1056, 34, 0.3);
    hiss('high', 'bandpass', 1584, 42, 1.9);
    hiss('moor', 'bandpass', 2300, 0.55, 3.1);
    this.rumble = hiss('thunder', 'lowpass', 140, 2, 3);
    const rain = ctx.createBufferSource();
    rain.buffer = rainBuffer(ctx);
    rain.loop = true;
    rain.connect(this.voice('rain'));
    rain.start();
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
  private voice(v: Voice, out: AudioNode = this.bus): GainNode {
    const g = (this.gains[v] = this.ctx.createGain());
    g.gain.value = 0;
    g.connect(out);
    return g;
  }

  /** Called every frame; the levels move ten times a second. */
  set(s: Scape | null, t: number): void {
    if (s?.car) this.car ??= new RallyAudio(this.ctx, this.bus, this.noise, this.samples);
    this.car?.set(s?.car, s?.weather?.wet ?? 0, t);
    if (s) {
      const boost = !!s.car?.rush;
      if (boost && !this.boosting) this.samples.hit('boost', t, .71);
      this.boosting = boost;
    }
    // (the car sounds its own tyres, from the same clip)
    const slide = s?.car ? 0 : s?.slide ?? 0;
    // (a slide is heard, and is over, at once)
    if (s && t < this.due && !!slide === this.sliding) return;
    this.sliding = !!slide;
    if (!s?.car) this.samples.loop('skid', t, 0.3 * slide, 0.85 + 0.25 * slide);
    this.due = t + 0.1;
    const to = (v: Voice, level: number, ease: number) => this.gains[v].gain.setTargetAtTime(s ? level : 0, t, s ? ease : 0.15);
    const weather = s?.weather,
      rain = weather?.rain ?? 0,
      thunder = weather?.thunder ?? 0,
      storm = weather?.cloud ?? 0,
      wind = Math.min(1, (s?.wind ?? 0) + .43 * storm * (weather?.wind ?? 0)),
      gust = 0.72 + 0.28 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1),
      swell = 0.45 + 0.55 * Math.sin(t * 0.55) ** 2;
    // It is the change that is heard: at a steady speed the ear grows used to it, and so does this.
    const fast = s?.fast ?? 0;
    this.used += (fast - this.used) * 0.012;
    const rush = fast * (0.62 + 0.38 * Math.max(0, Math.min(1, 0.5 + (fast - this.used) * 1.6))),
      still = 1 - 0.75 * fast,
      wander = Math.sin(t * 2.3) * Math.sin(t * 1.27 + 2);
    to('wind', wind * gust * 0.5 * (1 - 0.35 * fast), 0.5);
    to('rushing', rush * (0.82 + 0.18 * wander) * 0.62, 0.22);
    to('sand', (s?.sand ?? 0) * still * (0.25 + 0.75 * Math.sin(t * 0.47 + Math.sin(t * 0.19)) ** 4) * 0.12, 0.35);
    to('pines', (s?.pines ?? 0) * still * (0.45 + 0.55 * Math.sin(t * 0.21 + 0.6 * Math.sin(t * 0.13)) ** 2) * 0.22, 0.8);
    to('salt', (s?.salt ?? 0) * still * Math.sin(t * 0.17) ** 2 * 1.1, 0.9);
    to('high', (s?.salt ?? 0) * still * Math.sin(t * 0.113 + 1.2) ** 4 * 0.7, 0.9);
    to('moor', (s?.moor ?? 0) * still * (0.4 + 0.6 * Math.sin(t * 0.83 + 1.4 * Math.sin(t * 0.31)) ** 2) * 0.13, 0.3);
    // Keep a little of the stereo patter under the quieter recorded sheet.
    const recordedRain = this.samples.loop('rain', t, rain * (.92 + .23 * gust));
    to('rain', rain * (recordedRain ? .075 : .24 + .06 * gust), .23);
    // The weather clock already accounts for the delay from the flash.
    if (s && thunder > .04 && !this.rumbling) {
      this.recordedThunder = this.samples.hit('thunder', t, .81 * rain);
      this.rumbling = true;
    }
    if (s && !thunder) this.recordedThunder = this.rumbling = false;
    to('thunder', this.recordedThunder ? 0 : thunder * (.93 + .22 * Math.sin(t * 12) + .16 * Math.sin(t * 7)), .065);
    to('sea', (s?.sea ?? 0) * swell * 0.42, 0.4);
    to('crowd', (s?.crowd ?? 0) * (0.35 + 0.65 * Math.random()) * 0.3, 0.09);
    to('crickets', (s?.crickets ?? 0) * (1 - storm) * (t % 1.15 < 0.6 ? 0.045 : 0), 0.03);
    if (!s) return;
    this.rumble.frequency.setTargetAtTime(74 + 144 * thunder ** 4, t, .05);
    this.buffet.frequency.setTargetAtTime(150 + 230 * fast + 40 * wander, t, .2);
    this.sigh.frequency.setTargetAtTime(700 + 420 * Math.sin(t * .21) ** 2, t, .8);
    this.gusts.pan.setTargetAtTime(.47 * wind * Math.sin(.61 * t), t, .3);
    this.air.frequency.setTargetAtTime(210 + 620 * wind * gust + 310 * (weather?.dust ?? 0), t, 0.5);
    // It fades by itself unless called again: every way of pausing, and a hidden tab, simply stops calling.
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(s.hush ? 1.1 : 2.5, t, 0.3);
    this.bus.gain.setTargetAtTime(0, t + 0.4, 0.12);
    const birds = s.birds * (1 - storm);
    if (t < this.bird || birds < 0.05) return;
    if (this.bird) this.call(t, birds);
    this.bird = t + (0.8 + 4.5 * Math.random()) / birds;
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
