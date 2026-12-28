import { HALF, wrap } from './Globe';
import { TOWNS } from './Land';
import { outAt } from './Outland';

function fade(a: number, b: number, t: number): number {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** How far the front is behind, or ahead, by place along one axis: over the homeland it goes straight, and out beyond it comes back
 * to nothing, so that the same weather lies on both sides of the seam. */
const HOME = 720;
function late(v: number): number {
  if (Math.abs(v) <= HOME) return v;
  const u = wrap(v);
  return Math.abs(u) <= HOME ? u : (Math.sign(u) * HOME * (HALF - Math.abs(u))) / (HALF - HOME);
}

/** Sample the shared world clock, including after joining a friend mid-storm.
 * The front moves east. Snow replaces rain high up, the dunes get windblown dust. */
export class Weather {
  cloud = 0;
  rain = 0;
  snow = 0;
  dust = 0;
  wet = 0;
  wind = 0;
  flash = 0;
  thunder = 0;

  sample(clock: number, x: number, y: number, z: number): void {
    const t = (clock - .029 * late(x) - .013 * late(z) + 240) % 240,
      { land, much } = outAt(x, z), // (it snows on the white fells too, and the red dunes have dust, not rain)
      cold = Math.max(fade(102, 60, Math.hypot(x - TOWNS[2].x, z - TOWNS[2].z)), fade(23, 40, y), land?.terrain === 'snow' ? much : 0),
      dry = Math.max(fade(99, 52, Math.hypot(x - TOWNS[1].x, z - TOWNS[1].z)), land?.terrain === 'desert' ? much : 0) * (1 - cold),
      front = fade(70, 93, t) * fade(136, 115, t),
      shower = front * (.91 + .09 * Math.cos(.74 * t)),
      // Light and sound travel from the same distant strike for nearby players.
      age = (clock + 3.4) % 13.7;
    this.cloud = fade(45, 86, t) * fade(161, 116, t);
    this.snow = shower * cold;
    this.dust = front * dry;
    this.rain = shower * (1 - cold) * (1 - dry);
    this.wet = (1 - cold) * (1 - dry) * fade(73, 100, t) * fade(190, 126, t);
    this.wind = (.2 + .8 * this.cloud) * (.78 + .22 * Math.sin(t * .64));
    this.flash = this.rain * fade(0, .07, age) * fade(.62, .07, age);
    this.thunder = this.rain * fade(1.3, 1.48, age) * fade(5.3, 1.48, age);
  }
}
