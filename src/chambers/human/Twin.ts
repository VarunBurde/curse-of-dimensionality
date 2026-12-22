import * as THREE from 'three';
import { HumanCharacter, loadHumanAssets } from '../../entities/HumanCharacter';
import { glowMat } from './WorldKit';

/** A second Ajita, moved by a puzzle. Turns and walks the way it is taken. */
export class Twin {
  readonly group = new THREE.Group();
  private human: HumanCharacter | null = null;
  private gone = false;
  readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private was = new THREE.Vector3();
  private speed = 0;
  heading = 0;

  constructor(accent: string) {
    const ring = (this.ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 36), glowMat(new THREE.Color(accent).getHex(), 0.8)));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    this.group.add(ring);
    void loadHumanAssets()
      .then((assets) => {
        if (this.gone) return;
        this.human = new HumanCharacter(assets, 1.85);
        this.human.setAccent(accent);
        this.human.group.rotation.y = Math.PI;
        this.group.add(this.human.group);
      })
      .catch((err) => console.warn('Human failed to load', err));
  }

  update(dt: number, x: number, y: number, z: number): void {
    const dx = x - this.was.x, dz = z - this.was.z, moved = Math.hypot(dx, dz);
    // (a jump across the stage is not a stride)
    const pace = moved < 1.5 ? moved / Math.max(dt, 1e-4) : 0;
    this.speed += (pace - this.speed) * Math.min(1, dt * 10);
    if (pace > 0.4) {
      const turn = Math.atan2(-dx, -dz) - this.heading;
      this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    }
    this.was.set(x, y, z);
    this.group.position.copy(this.was);
    this.group.rotation.y = this.heading;
    this.human?.update(dt, this.speed, 0, false);
  }

  dispose(): void {
    this.gone = true;
    this.human?.dispose();
  }
}
