import * as THREE from 'three';
import { ground } from '../core/world/Land';
import { GROVE, type Gifts } from '../core/world/Gifts';
import type { Batch } from '../roads/Archipelago';

interface Body {
  x: number;
  y: number;
  z: number;
  face: number;
}
/** The first: a coat, left standing with a log in it. Then the storm, the fire, the tide, the grove and the star. */
export class TownPowers {
  private coats = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, face: 0, t: 99 }));
  private nextCoat = 0;
  private going = [0, 1, 2].map(() => ({ storm: 0, fire: 0, tide: 99, x: 0, z: 0, face: 0 }));
  gifts: Gifts | null = null;

  leave(at: Body): void {
    Object.assign(this.coats[this.nextCoat], { x: at.x, y: at.y, z: at.z, face: at.face, t: 0 });
    this.nextCoat = (this.nextCoat + 1) % this.coats.length;
  }
  /** Someone has just used one of them. */
  cast(who: number, n: number, at: Body): void {
    const g = this.going[who],
      k = this.gifts?.strength(n) ?? 0;
    if (!g) return;
    if (n === 25) g.storm = 6 + 2 * k;
    else if (n === 26) g.fire = 6 + 2 * k;
    else if (n === 27) Object.assign(g, { tide: 0, x: at.x, z: at.z, face: at.face });
  }

  draw(b: Batch, dt: number, t: number, figures: (Body | null)[]): void {
    for (const c of this.coats) {
      if ((c.t += dt) > 2.4) continue;
      // the log stands a moment in the coat, is cut through, and falls; the coat comes down after it
      const fall = Math.min(1, Math.max(0, c.t - 0.35) * 2.6),
        lean = 1.5 * fall * fall,
        sx = Math.sin(c.face),
        sz = Math.cos(c.face),
        out = Math.sin(lean) * 0.75,
        h = Math.cos(lean) * 0.75,
        gone = Math.min(1, (2.4 - c.t) * 2);
      b.add('drum', 0x6d4a2c, c.x - sx * out, c.y + 0.16 + h, c.z - sz * out, 0.3 * gone, 1.5 * gone, 0.3 * gone, c.face, 0, -lean);
      b.add('drum', 0xc9a26a, c.x - sx * out * 2, c.y + 0.16 + h * 2, c.z - sz * out * 2, 0.26 * gone, 0.05, 0.26 * gone, c.face, 0, -lean);
      b.add('crown', 0x8b8890, c.x - sx * out, c.y + 0.35 + h * (1 - 0.3 * fall), c.z - sz * out, 0.5 * gone, 1.05 * (1 - 0.7 * fall) * gone, 0.42 * gone, c.face, 0, -lean);
      for (const e of [-1, 1]) b.add('block', 0x8b8890, c.x + sz * e * 0.42 - sx * out, c.y + 0.3 + h * 1.4, c.z - sx * e * 0.42 - sz * out, 0.5 * gone, 0.16, 0.18, c.face, e * (0.5 + 0.7 * fall));
    }
    figures.forEach((f, i) => {
      const g = this.going[i];
      if (!f || !g) return;
      if (g.storm > 0) {
        g.storm -= dt;
        const k = Math.min(1, g.storm);
        for (let n = 0; n < 60; n++) {
          const a = n * 2.4 - t * (3.4 - (n % 5) * 0.3),
            d = (1.6 + ((n * 37) % 40) / 14) * k,
            y = ((n * 0.37 + t * 0.6) % 1) * 2.4;
          b.add('dash', n % 3 ? 0xd8a860 : 0xf0cc90, f.x + Math.cos(a) * d, f.y + 0.2 + y, f.z + Math.sin(a) * d, (0.22 + (n % 4) * 0.07) * k, 0.02, 0.03, -a - 1.57);
        }
      }
      if (g.fire > 0) {
        g.fire -= dt;
        for (let n = 0; n < 9; n++) {
          const up = (t * 0.9 + n / 9) % 1,
            a = n * 2.4 + t * 0.7;
          b.add('ember', n % 2 ? 0xff7a2a : 0xffc060, f.x + Math.cos(a) * 0.5, f.y + 0.2 + up * 1.8, f.z + Math.sin(a) * 0.5, 0.09 * (1 - up), 0.2 * (1 - up), 0.09 * (1 - up));
        }
      }
      if (g.tide < 0.75) {
        g.tide += dt;
        const far = 1 + (g.tide / 0.75) * (10 + 3 * (this.gifts?.strength(27) ?? 0)),
          sx = Math.sin(g.face),
          sz = Math.cos(g.face),
          wide = 2.2 + far * 0.3;
        for (let n = -5; n <= 5; n++) {
          const u = n / 5,
            d = far - 1.1 * u * u,
            x = g.x + sx * d + sz * u * wide,
            z = g.z + sz * d - sx * u * wide,
            h = (1.5 - 0.7 * u * u) * Math.sin(Math.min(1, g.tide / 0.75) * 3.14);
          b.add('jewel', 0x4ab8d8, x, ground(x, z) + h * 0.45, z, wide * 0.16, Math.max(0.05, h), 0.6, g.face);
          b.add('dash', 0xe8fbff, x, ground(x, z) + h * 0.95, z, wide * 0.2, 0.09, 0.4, g.face);
        }
      }
    });
    const gifts = this.gifts;
    if (!gifts) return;
    for (const g of gifts.groves) {
      if (g.left <= 0) continue;
      const k = Math.min(1, g.left);
      b.add('ring', 0x8aff9a, g.x, g.y + 0.09, g.z, GROVE * k);
      for (let n = 0; n < 16; n++) {
        const a = n * 0.3927,
          d = GROVE - (n % 2) * 1.1,
          x = g.x + Math.cos(a) * d,
          z = g.z + Math.sin(a) * d,
          y = ground(x, z),
          h = (1.5 + (n % 3) * 0.5) * k;
        b.add('drum', 0x6a4a2e, x, y + h / 2, z, 0.07, h, 0.07);
        b.add('leaf', n % 2 ? 0x4f9a50 : 0x7fbf5a, x, y + h, z, 0.55 * k, 0.5 * k, 0.55 * k, t * 0.2 + n);
      }
      for (let n = 0; n < 8; n++) {
        const up = (t * 0.35 + n / 8) % 1;
        b.add('ember', 0xc8ff9a, g.x + Math.cos(n * 2.4) * 3.6, g.y + up * 2.6, g.z + Math.sin(n * 2.4) * 3.6, 0.07 * (1 - up));
      }
    }
    const s = gifts.star;
    if (s.left > 0) {
      const y = s.y + s.left * 48,
        x = s.x - s.left * 16;
      b.add('ember', 0xeaf0ff, x, y, s.z, 0.8, 0.8, 0.8, t * 6);
      for (let n = 1; n < 9; n++) b.add('ember', n % 2 ? 0xcfd8ff : 0xffe2a0, x - n * 0.5, y + n * 1.5, s.z, 0.6 - n * 0.06);
      b.add('ring', 0xcfd8ff, s.x, s.y + 0.09, s.z, 5 * (1 - s.left * 0.6));
    }
  }
  /** Where the star landed, once. */
  struck(): THREE.Vector3 | null {
    const g = this.gifts;
    if (!g?.landed) return null;
    g.landed = false;
    return this.at.set(g.star.x, g.star.y, g.star.z);
  }
  private at = new THREE.Vector3();
}
