import * as THREE from 'three';
import { STAND, STONES, STREAM, stoneRadius, type Hidden } from '../../../core/FiveDirections';
import type { Floor } from '../HumanStage';
import { glowMat, mat } from '../WorldKit';

/** 5D II · round pillars, each with its own place in W and V. You stand on the slice of them that is where you are. */
export class Stones {
  readonly group = new THREE.Group();
  /** Once the stream is crossed the stones stay big, so nobody who comes after is cut off. */
  settled = false;
  private pillars: THREE.Mesh[] = [];
  private floors: Floor[] = [];
  private radii = STONES.map(() => 0);

  constructor(floors: Floor[], private at: Hidden) {
    const ghost = glowMat(0xffffff, 0.3);
    STONES.forEach((s, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 1.1, 36), mat([0xc8a56a, 0x7fa3a8, 0xb07a92][i]));
      m.position.set(s.x, -0.55, s.z);
      m.castShadow = m.receiveShadow = true;
      const full = new THREE.Mesh(new THREE.RingGeometry(s.r - 0.05, s.r, 48), ghost);
      full.rotation.x = -Math.PI / 2;
      full.position.set(s.x, -0.2, s.z);
      this.group.add(m, full);
      this.pillars.push(m);
      const f: Floor = { disc: [s.x, s.z, 0], y: 0, on: () => this.radii[i] >= STAND };
      this.floors.push(f);
      floors.push(f);
    });
  }

  /** The stone you are on is shrinking under you: how far to step in toward its middle, written to `out`. */
  keepOn(x: number, z: number, out: THREE.Vector2): boolean {
    if (z <= STREAM[0] || z >= STREAM[1]) return false; // (you are on the bank)
    for (let i = 0; i < STONES.length; i++) {
      const s = STONES[i], dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), r = this.radii[i];
      if (r < STAND || d > r + 0.25 || d <= r - 0.12) continue;
      if (STONES.some((o, j) => j !== i && Math.hypot(x - o.x, z - o.z) <= this.radii[j] - 0.12)) return false;
      out.set(s.x + (dx / d) * (r - 0.12), s.z + (dz / d) * (r - 0.12));
      return true;
    }
    return false;
  }

  update(): void {
    STONES.forEach((s, i) => {
      const r = this.settled ? s.r : stoneRadius(s, this.at);
      this.radii[i] = r;
      this.floors[i].disc![2] = r;
      this.pillars[i].visible = r > 0.03;
      this.pillars[i].scale.set(r, 1, r);
      // Too small to hold you: it sinks a little, so you can see it won't
      this.pillars[i].position.y = r >= STAND ? -0.55 : -0.75;
    });
  }
}
