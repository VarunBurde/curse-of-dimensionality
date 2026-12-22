import * as THREE from 'three';
import { CLAPS_NEEDED, EAR_ROUNDS, QUIET, type Ear } from '../../../core/FourDirections';
import { glowMat, mat } from '../WorldKit';

/** What the gate hears: a disc as big as the noise, which must shrink inside the gold ring, and a lamp for each clean clap. */
export class GateEar {
  readonly group = new THREE.Group();
  private noise: THREE.Mesh;
  private noiseMat = glowMat(0xa78bfa, 0.75) as THREE.MeshBasicMaterial;
  private lamps: THREE.Mesh[] = [];
  private seals: THREE.Mesh[] = [];
  private flash = 0;

  constructor() {
    const back = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.18, 40), mat(0x4a3626));
    back.rotation.x = Math.PI / 2;
    this.noise = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.noiseMat);
    this.noise.position.z = 0.12;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 48), glowMat(0xffd166));
    ring.position.z = 0.15;
    this.group.add(back, this.noise, ring);
    for (let i = 0; i < CLAPS_NEEDED; i++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), glowMat(0xffd27a));
      lamp.position.set((i - 1) * 0.55, -1.5, 0.15);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.14, 14), mat(0xb8860b));
      cup.position.set((i - 1) * 0.55, -1.68, 0.15);
      this.lamps.push(lamp);
      this.group.add(lamp, cup);
    }
    for (let i = 0; i < EAR_ROUNDS.length; i++) {
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), glowMat(0x7cf5c8));
      seal.position.set((i - 1) * 0.55, -2.15, 0.2);
      this.seals.push(seal);
      this.group.add(seal);
    }
  }

  /** A clap was spoiled: the disc jolts. */
  jolt(): void {
    this.flash = 1;
  }

  update(dt: number, t: number, now: number, ear: Ear): void {
    this.flash = Math.max(0, this.flash - dt * 2.5);
    const n = Math.min(1, ear.noise(now));
    // The cube root makes a faint tail easy to see; the ring stands exactly at QUIET
    const size = 0.42 * Math.cbrt(n / QUIET) * (n > QUIET ? 1 : 0.92);
    this.noise.scale.setScalar(Math.min(1.12, Math.max(0.03, size)) * (1 + 0.12 * this.flash * Math.sin(t * 60)));
    this.noiseMat.color.setHex(this.flash > 0.1 ? 0xff7a6b : n > QUIET ? 0xa78bfa : 0x7cf5c8);
    this.lamps.forEach((l, i) => l.scale.setScalar(i < ear.count || ear.done ? 1.15 + 0.1 * Math.sin(t * 7 + i) : 0.25));
    this.seals.forEach((s, i) => {
      s.scale.setScalar(i < ear.round ? 1.1 : 0.35);
      s.rotation.y = t * (i < ear.round ? 1.5 : 0.2);
    });
  }
}
