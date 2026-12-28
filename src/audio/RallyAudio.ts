import { rallyGear } from '../core/world/Rally';
import type { CarSound } from '../core/world/Soundscape';
import type { WorldSamples } from './WorldSamples';

// Each gear reaches the same shift point. First and reverse slip the clutch near idle.
const RATIO = [0, 13, 6.5, 4.4, 3.35, 2.72, 2.26];
export function crankHz(speed: number, gear: number, load: number): number {
  const coupled = speed * (gear < 0 ? 7.2 : RATIO[gear]);
  return Math.min(112, Math.max(16.5 + load * 15, coupled) + load * 3);
}

/** A four-cylinder engine and a pair of tyre sounds. All three share the
 * ambience bus, including dialogue ducking and automatic fades on pause. */
export class RallyAudio {
  private crank: OscillatorNode;
  private muffler: BiquadFilterNode;
  private engine: GainNode;
  private tread: BiquadFilterNode;
  private road: GainNode;
  private squeal: BiquadFilterNode;
  private skid: GainNode;
  private pan: StereoPannerNode;
  private due = 0;
  private gear = 0;
  private shifted = -1;
  private active = false;

  constructor(ctx: BaseAudioContext, bus: AudioNode, noise: AudioBuffer, private samples: WorldSamples) {
    // Two combustion pulses per crank revolution, with weaker odd harmonics
    // from the unequal exhaust paths. The filter opens as the load rises.
    const harmonics = new Float32Array([0, .28, 1, .22, .74, .12, .38, .18, .23, .1, .2, .06, .12]);
    this.crank = ctx.createOscillator();
    this.crank.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
    this.crank.frequency.value = 16.5;
    this.muffler = ctx.createBiquadFilter();
    this.muffler.type = 'lowpass';
    this.muffler.Q.value = -2;
    this.engine = ctx.createGain();
    this.engine.gain.value = 0;
    this.crank.connect(this.muffler).connect(this.engine).connect(bus);
    this.crank.start();

    // Broadband grit in the exhaust and at the contact patch. The second,
    // narrower resonance only comes through when the rubber slides.
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(this.muffler);
    this.pan = ctx.createStereoPanner();
    this.pan.connect(bus);
    this.tread = ctx.createBiquadFilter();
    this.tread.type = 'bandpass';
    this.tread.Q.value = .8;
    this.road = ctx.createGain();
    this.road.gain.value = 0;
    source.connect(this.tread).connect(this.road).connect(this.pan);
    this.squeal = ctx.createBiquadFilter();
    this.squeal.type = 'bandpass';
    this.squeal.Q.value = 11;
    this.skid = ctx.createGain();
    this.skid.gain.value = 0;
    source.connect(this.squeal).connect(this.skid).connect(this.pan);
    source.start(0, 2.6);
  }

  set(car: CarSound | undefined, wet: number, t: number): void {
    if (!car) {
      if (!this.active) return;
      this.active = false;
      this.samples.loop('idle', t, 0);
      this.samples.loop('rev', t, 0);
      this.samples.loop('skid', t, 0);
      this.engine.gain.setTargetAtTime(0, t, .075);
      this.road.gain.setTargetAtTime(0, t, .055);
      this.skid.gain.setTargetAtTime(0, t, .045);
      return;
    }
    if (this.active && t < this.due) return;
    this.due = t + 1 / 30;
    const { speed, grounded, pull, rally, rush } = car,
      gear = rallyGear(speed, rally.reverse),
      boost = Math.min(1, rush * 4),
      load = Math.min(1, Math.max(0, (rally.reverse ? -pull : pull) / 12) + .5 * boost),
      // (past its gears it only sings a little higher)
      hz = crankHz(speed, gear, load) * (1 + .22 * Math.min(1, Math.max(0, speed - 50) / 172));
    // Let torque fall away momentarily as the higher gear takes over.
    if (this.active && this.gear > 0 && gear > this.gear && t - this.shifted > .22) this.shifted = t;
    this.gear = gear;
    this.active = true;
    const torque = 1 - .53 * Math.max(0, 1 - (t - this.shifted) / .14);
    this.crank.frequency.setTargetAtTime(hz + .6 * Math.sin(32 * t), t, .055);
    this.muffler.frequency.setTargetAtTime(135 + 4.2 * hz + 460 * load + 250 * boost, t, .06);
    const rev = Math.min(1, Math.max(0, (hz - 21) / 34)),
      idleClip = this.samples.loop('idle', t, .23 * (1 - rev), .79 + hz * .013),
      revClip = this.samples.loop('rev', t, rev * torque * (.31 + .19 * load), .5 + hz / 118),
      // Retain a little of the crank tone to tie the two recordings together.
      synth = 1 - .78 * ((idleClip ? 1 - rev : 0) + (revClip ? rev : 0));
    this.engine.gain.setTargetAtTime(synth * torque * (.039 + .00035 * hz + .049 * load), t, .035);
    const rolling = grounded ? Math.min(1, speed / 29) : 0,
      slip = Math.min(1, Math.max(0, (rally.slip - 2) / 7) + (rally.brake ? .24 : 0)),
      slide = Math.min(1, 4 * rolling) * slip;
    this.tread.frequency.setTargetAtTime(340 + rolling * 680 + wet * 1150, t, .08);
    this.road.gain.setTargetAtTime(rolling * (.058 + wet * .062 + .14 * (1 - rally.grip)) + .07 * slide, t, .05);
    this.squeal.frequency.setTargetAtTime(680 + 370 * slide + 160 * rolling + 52 * Math.sin(t * 26), t, .04);
    const tyreClip = this.samples.loop('skid', t, slide * .41 * rally.grip, .83 + .27 * slide, this.pan);
    this.skid.gain.setTargetAtTime(tyreClip ? 0 : slide * .54 * rally.grip, t, .035);
    this.pan.pan.setTargetAtTime(rally.steer * (.12 + .35 * slide), t, .09);
  }
}
