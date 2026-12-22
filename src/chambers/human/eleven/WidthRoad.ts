import * as THREE from 'three';
import { DOUBLINGS, RESTS, ROAD, roadWidth, STRETCHES, WALKABLE } from '../../../core/ElevenDirections';
import { clamp01, glowMat, mat, textSprite } from '../WorldKit';

const OK = 0x6ee7b7, THIN = 0x93c5fd, WIDE = 0xf87171;

/** 11D I · a string in three stretches. Its hidden circle grows as (coupling)^(2/3), and between
 *  stones it changes by itself: one stretch keeps still, one shrinks, one grows. */
export class WidthRoad {
  readonly group = new THREE.Group();
  /** Doublings of the coupling, per stretch. */
  readonly n = [0, 0, 0];
  readonly stones = [new THREE.Vector3(2.4, 0, 22.6), ...RESTS.map((z) => new THREE.Vector3(1.4, 0, z)), new THREE.Vector3(1.7, 0, -17.9)];
  private tubes: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>[] = [];
  private arches: { mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>; bar: THREE.Group; i: number; max: number }[] = [];
  private signs: THREE.Object3D[] = [];
  private shown = [0.63, 0.63, 0.63];

  constructor(private deckY: number) {
    for (const s of this.stones) s.y = deckY;
    ROAD.forEach(([z0, z1], i) => {
      const len = z0 - z1, geo = new THREE.CylinderGeometry(1, 1, len, 40, 1, true).rotateX(Math.PI / 2), mid = (z0 + z1) / 2;
      const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: THIN, emissive: 0x1e3a8a, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.3 }));
      const thin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6).rotateX(Math.PI / 2), glowMat(0xfef3c7));
      tube.position.set(0, deckY, mid);
      thin.position.set(0, deckY, mid);
      this.tubes.push(tube);
      this.group.add(tube, thin);
      for (const a of STRETCHES[i].arches) {
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(a.max / 2 + 0.14, 0.11, 10, 40), mat(0xe9d5ff, { emissive: 0x6d28d9, emissiveIntensity: 0.4 }));
        mesh.position.set(0, deckY - a.max / 2, z0 - a.at * len);
        // A cross bars the way while the road jams it (not only a colour)
        const bar = new THREE.Group();
        for (const turn of [0.7, -0.7]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2, 0.1), glowMat(WIDE));
          b.rotation.z = turn;
          bar.add(b);
        }
        bar.position.set(0, deckY + 0.9, mesh.position.z);
        const sign = textSprite(`FITS ${a.max.toFixed(1)}`, '#ddd6fe', 1.5);
        sign.position.set(-1.7, deckY + 1.3, mesh.position.z);
        this.signs.push(sign);
        this.group.add(mesh, bar, sign);
        this.arches.push({ mesh, bar, i, max: a.max });
      }
    });
    RESTS.forEach((z) => {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2, 0.5, 36), mat(0xc9bdea, { emissive: 0x4c1d95, emissiveIntensity: 0.25, roughness: 0.45 }));
      deck.position.set(0, deckY - 0.25, z);
      deck.receiveShadow = true;
      this.group.add(deck);
    });
    this.stones.forEach((p, i) => {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 1, 8), mat(0xa78bfa, { emissive: 0x4c1d95, emissiveIntensity: 0.6 }));
      stone.position.set(p.x, deckY + 0.5, p.z);
      const sign = textSprite(i < 3 ? ['A ROAD THAT KEEPS STILL', 'A ROAD THAT SHRINKS', 'A ROAD THAT GROWS'][i] : 'COUPLING STONE', '#ddd6fe', 2.8, 'Q half · E double');
      sign.position.set(p.x + 1.7, deckY + 2.2, p.z);
      this.signs.push(sign);
      if (i === 3) this.signs.push(stone);
      this.group.add(stone, sign);
    });
  }
  width(i: number): number {
    return roadWidth(this.n[i]);
  }
  walkable(i: number): boolean {
    return this.width(i) >= WALKABLE;
  }
  /** Which stretch is at this z (−1: a resting place)? */
  at(z: number): number {
    return ROAD.findIndex(([a, b]) => z <= a && z >= b);
  }
  /** Double (+1) or halve (−1) the coupling. */
  turn(i: number, by: number): boolean {
    const n = Math.max(0, Math.min(DOUBLINGS, Math.round(this.n[i]) + by));
    if (n === this.n[i]) return false;
    this.n[i] = n;
    return true;
  }
  drift(i: number, by: number): void {
    this.n[i] = Math.max(0, Math.min(DOUBLINGS, this.n[i] + by));
  }
  update(dt: number, t: number, live: boolean): void {
    this.tubes.forEach((m, i) => {
      this.shown[i] += ((live ? this.width(i) : 1.5) - this.shown[i]) * clamp01(dt * 8);
      const r = this.shown[i] / 2, jam = STRETCHES[i].arches.some((a) => this.shown[i] > a.max);
      m.scale.set(r, r, 1);
      m.position.y = this.deckY - r;
      m.material.color.setHex(this.shown[i] < WALKABLE ? THIN : jam && live ? WIDE : OK);
      m.material.opacity = (this.shown[i] < WALKABLE ? 0.25 : 0.55) + 0.08 * Math.sin(t * 2 + i);
    });
    for (const o of this.signs) o.visible = live;
    for (const a of this.arches) {
      const jam = live && this.width(a.i) > a.max;
      a.bar.visible = jam;
      a.mesh.material.emissive.setHex(jam ? 0xb91c1c : 0x6d28d9);
    }
  }
}
