import { MODES } from '../core/world/Explorer';
import { gap } from '../core/world/Globe';
import { MOST } from '../core/world/Ramps';
import type { Ear, Rider } from '../core/world/Soundscape';
import { ALLY, BIKE } from '../core/world/Towns';

export interface Heard {
  far: number;
  /** 0–1, −1 left to 1 right, and how the pitch is bent. */
  near: number;
  side: number;
  bend: number;
  /** Metres a second between us: below 0 they come. */
  going: number;
}
const HEARD = 170,
  RIDE = MODES.indexOf('ride');

/** What of a rider reaches the ear. `out` is filled and given back: nothing new is made. */
export function heard(ear: Ear, look: { readonly x: number; readonly z: number }, r: Rider, out: Heard): Heard {
  const dx = gap(ear.x, r.x),
    dy = r.y - ear.y,
    dz = gap(ear.z, r.z),
    far = Math.hypot(dx, dy, dz),
    flat = Math.hypot(look.x, look.z) || 1,
    d = Math.max(far, 0.5),
    vx = Math.sin(r.face) * r.speed - Math.sin(ear.face) * ear.speed,
    vz = Math.cos(r.face) * r.speed - Math.cos(ear.face) * ear.speed;
  out.far = far;
  out.near = Math.max(0, 1 - far / HEARD) ** 3;
  // (right beside you it is in both ears)
  out.side = Math.max(-0.9, Math.min(0.9, (dz * look.x - dx * look.z) / flat / Math.max(d, 5)));
  out.going = (dx * vx + dz * vz) / d;
  // the true shift would be a siren's at these speeds: half an octave each way is plenty
  out.bend = 2 ** (-0.5 * Math.tanh(out.going / 110));
  return out;
}

interface Voice {
  a: OscillatorNode;
  b: OscillatorNode;
  dull: BiquadFilterNode;
  hum: GainNode;
  air: GainNode;
  pan: StereoPannerNode;
  going: number;
}

/** The others' motorbikes and cars, and the slap of air as one goes by. */
export class Riders {
  private voices: (Voice | undefined)[] = [];
  private at: Heard = { far: 0, near: 0, side: 0, bend: 1, going: 0 };
  private due = 0;

  constructor(
    private ctx: BaseAudioContext,
    private out: AudioNode,
    private noise: () => AudioBuffer
  ) {}

  /** Called every frame. */
  set(ear: Ear, look: { readonly x: number; readonly z: number }, all: readonly (Rider | null | undefined)[], mine: number, t: number): void {
    const move = t >= this.due;
    if (move) this.due = t + 1 / 30;
    for (let i = 0; i < all.length; i++) {
      const r = i === mine ? null : all[i];
      let v = this.voices[i];
      if (!r) {
        if (v) v.going = 0;
        continue; // (it fades by itself)
      }
      const h = heard(ear, look, r, this.at),
        engine = !r.down && r.mode === RIDE && ((r.steed >= BIKE && r.steed < ALLY) || r.car),
        // whoever sits behind you, or you behind them, is heard as your own
        with_ = h.far < 1.8 && Math.abs(r.speed - ear.speed) < 3;
      if (!v) {
        if (!h.near || r.speed < 1) continue;
        v = this.voices[i] = this.voice();
      }
      if (v.going < -20 && h.going >= 0 && h.far < 26) this.pass(h, Math.min(1, -v.going / 150), t);
      v.going = with_ || h.far > 60 ? 0 : h.going < 0 ? Math.min(v.going * 0.9, h.going) : 0;
      if (!move) continue;
      const fast = Math.min(1, r.speed / MOST),
        near = with_ ? 0 : h.near,
        hz = (r.car ? 52 : 46 + 5 * i) * (1 + 1.6 * Math.min(1, r.speed / 32) + 1.1 * fast) * h.bend;
      v.a.frequency.setTargetAtTime(hz, t, 0.03);
      v.b.frequency.setTargetAtTime(hz * (r.car ? 1.004 : 0.502), t, 0.03);
      // far off only the low of it carries
      v.dull.frequency.setTargetAtTime(170 + (500 + 900 * fast) * h.near * h.bend, t, 0.05);
      v.pan.pan.setTargetAtTime(h.side, t, 0.03);
      this.hold(v.hum.gain, engine ? near * (0.1 + 0.1 * fast) : 0, t);
      this.hold(v.air.gain, near * near * 0.34 * Math.min(1, r.speed / 90), t);
    }
  }
  private hold(g: AudioParam, level: number, t: number): void {
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.045);
    g.setTargetAtTime(0, t + 0.4, 0.1); // (paused, or gone)
  }
  private voice(): Voice {
    const c = this.ctx,
      a = c.createOscillator(),
      b = c.createOscillator(),
      dull = c.createBiquadFilter(),
      hum = c.createGain(),
      hiss = c.createBufferSource(),
      band = c.createBiquadFilter(),
      air = c.createGain(),
      pan = c.createStereoPanner();
    a.type = 'sawtooth';
    b.type = 'square';
    dull.type = 'lowpass';
    hum.gain.value = air.gain.value = 0;
    hiss.buffer = this.noise();
    hiss.loop = true;
    band.type = 'bandpass';
    band.frequency.value = 720;
    band.Q.value = 0.6;
    a.connect(dull);
    b.connect(dull);
    dull.connect(hum).connect(pan);
    hiss.connect(band).connect(air).connect(pan);
    pan.connect(this.out);
    a.start();
    b.start();
    hiss.start();
    return { a, b, dull, hum, air, pan, going: 0 };
  }
  /** One goes by: the air it pushed, from ahead to behind. */
  private pass(h: Heard, hard: number, t: number): void {
    const c = this.ctx,
      src = c.createBufferSource(),
      band = c.createBiquadFilter(),
      env = c.createGain(),
      pan = c.createStereoPanner(),
      loud = 0.55 * hard * (1 - h.far / 40);
    src.buffer = this.noise();
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(1500, t);
    band.frequency.exponentialRampToValueAtTime(260, t + 0.5);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(loud, t + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
    env.gain.linearRampToValueAtTime(0, t + 0.52);
    pan.pan.value = h.side;
    src.connect(band).connect(env).connect(pan).connect(this.out);
    src.start(t, 0.2 * Math.random());
    src.stop(t + 0.53);
    src.onended = () => pan.disconnect();
  }
}
