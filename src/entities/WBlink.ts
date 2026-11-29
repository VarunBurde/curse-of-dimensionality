import * as THREE from 'three';

/**
 * The W-Blink: a step a little way along the 4th direction and back, landing somewhere else.
 * Draws the golden target ring on the floor, and the shimmer at both ends of a blink
 * (a column folding away into W where you were, a ripple opening where you arrive).
 */

interface Burst {
  column: THREE.Mesh;
  ring: THREE.Mesh;
  age: number;
  arriving: boolean;
}

const BURST_TIME = 0.7;

export class WBlinkFx {
  readonly group = new THREE.Group();
  private target = new THREE.Group();
  private targetRing: THREE.Mesh;
  private targetDot: THREE.Mesh;
  private targetMat: THREE.MeshBasicMaterial;
  private bursts: Burst[] = [];
  private flash = 0;

  constructor() {
    this.targetMat = new THREE.MeshBasicMaterial({
      color: 0xffd36b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 48), this.targetMat);
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetDot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), this.targetMat);
    this.targetDot.rotation.x = -Math.PI / 2;
    this.target.add(this.targetRing, this.targetDot);
    this.target.visible = false;
    this.group.add(this.target);
  }

  /** Where F would take you (null hides the ring). Red when you can't land there. */
  showTarget(pos: THREE.Vector3 | null, valid: boolean, elapsed: number, scale = 1): void {
    this.target.visible = pos !== null;
    if (!pos) return;
    this.target.position.set(pos.x, pos.y + 0.03, pos.z);
    this.target.scale.setScalar(scale * (1 + Math.sin(elapsed * 5) * 0.08));
    this.targetRing.rotation.z = elapsed * 1.6;
    this.targetMat.color.setHex(valid ? 0xffd36b : 0xff5a6e);
    this.targetMat.opacity = valid ? 0.85 : 0.5;
  }

  /** Play the blink between two floor points. */
  trigger(from: THREE.Vector3, to: THREE.Vector3): void {
    this.spawn(from, false);
    this.spawn(to, true);
    this.flash = 1;
  }

  private spawn(at: THREE.Vector3, arriving: boolean): void {
    const colour = arriving ? 0x22d3ee : 0xd946ef;
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 4.2, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: colour,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    column.position.set(at.x, at.y + 2.1, at.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.42, 48),
      new THREE.MeshBasicMaterial({
        color: colour,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(at.x, at.y + 0.05, at.z);
    this.group.add(column, ring);
    this.bursts.push({ column, ring, age: 0, arriving });
  }

  /** Advance the shimmer; returns 0..1 for the screen's space-fold warp. */
  update(dt: number): number {
    this.flash = Math.max(0, this.flash - dt * 2.2);
    for (const b of this.bursts) {
      b.age += dt;
      const p = Math.min(1, b.age / BURST_TIME);
      const colMat = b.column.material as THREE.MeshBasicMaterial;
      const ringMat = b.ring.material as THREE.MeshBasicMaterial;
      if (b.arriving) {
        // Opening out of W: the column unfolds, the ripple spreads
        b.column.scale.set(1 - p * 0.6, 0.2 + Math.min(1, p * 3) * 0.8, 1 - p * 0.6);
        b.ring.scale.setScalar(1 + p * 5);
      } else {
        // Folding away into W: the column narrows to a thread
        b.column.scale.set(Math.max(0.02, 1 - p), 1 + p * 0.5, Math.max(0.02, 1 - p));
        b.ring.scale.setScalar(Math.max(0.05, 1.6 - p * 1.6));
      }
      colMat.opacity = 0.6 * (1 - p);
      ringMat.opacity = 0.9 * (1 - p);
    }
    for (const b of this.bursts.filter((x) => x.age >= BURST_TIME)) {
      this.group.remove(b.column, b.ring);
      b.column.geometry.dispose();
      b.ring.geometry.dispose();
      (b.column.material as THREE.Material).dispose();
      (b.ring.material as THREE.Material).dispose();
    }
    this.bursts = this.bursts.filter((x) => x.age < BURST_TIME);
    return this.flash * 0.7;
  }

  /** True while a blink's shimmer is still playing. */
  isActive(): boolean {
    return this.bursts.length > 0;
  }
}
