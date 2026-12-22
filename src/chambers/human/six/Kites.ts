import * as THREE from 'three';
import { KITE_STEP, KITE_STEPS, landingOf, lorenzStep, nudged, type Landing } from '../../../core/SixDirections';
import { glowMat, mat } from '../WorldKit';

/** Seconds a flight takes to watch. */
export const FLIGHT = 9;
const EVERY = 6, N = Math.floor(KITE_STEPS / EVERY), COLOURS = [0xf5c451, 0x22d3ee, 0xf472b6, 0xa78bfa];
/** From Lorenz's three numbers to a place in the sky over the meadow. */
const sky = (p: number[], out: THREE.Vector3) => out.set(p[0] * 0.33, 3.4 + p[2] * 0.13, p[1] * 0.12);
const v = new THREE.Vector3();

/** 6D V · one kite, one start, four nudges a hair apart, and Lorenz's own equations for wind. */
export class Kites {
  readonly group = new THREE.Group();
  readonly tried = [false, false, false, false];
  readonly landed: Landing[] = [];
  /** The nudge flying now, or −1. */
  flying = -1;
  private at = 0;
  private trails: THREE.Line[] = [];
  private paths: Float32Array[] = [];
  private kites: THREE.Group[] = [];

  constructor(private spots: Record<Landing, THREE.Vector3>) {
    for (let b = 0; b < 4; b++) {
      const p = nudged(b >> 1, b & 1), path = new Float32Array(N * 3);
      for (let i = 0; i < KITE_STEPS; i++) {
        if (i % EVERY === 0 && i / EVERY < N) sky(p, v).toArray(path, (i / EVERY) * 3);
        lorenzStep(p, KITE_STEP);
      }
      this.landed.push(landingOf(p));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(path, 3));
      g.setDrawRange(0, 0);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: COLOURS[b], transparent: true }));
      line.frustumCulled = false;
      this.trails.push(line);
      this.paths.push(path);
      const kite = this.make(COLOURS[b]);
      this.kites.push(kite);
      this.group.add(line, kite);
    }
  }

  private make(color: number): THREE.Group {
    const g = new THREE.Group(), sail = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), mat(color, { side: THREE.DoubleSide }));
    sail.rotation.z = Math.PI / 4;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.3, 0.04), mat(0x3f2a14)), key = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 18), glowMat(0xfde047));
    key.position.set(0, -0.8, 0.05);
    key.name = 'key';
    g.add(sail, cross, key);
    return g;
  }

  release(b: number): void {
    this.flying = b;
    this.at = 0;
  }
  /** 0 to 1 through the flight. */
  get along(): number {
    return this.at;
  }
  get lucky(): number {
    return this.landed.indexOf('grass');
  }

  /** Returns the nudge whose kite has just come down, or −1. */
  update(dt: number, t: number, shown: boolean, chosen: number, keyTaken: boolean): number {
    let down = -1;
    if (this.flying >= 0) {
      this.at += dt / FLIGHT;
      if (this.at >= 1) {
        down = this.flying;
        this.tried[down] = true;
        this.flying = -1;
      }
    }
    for (let b = 0; b < 4; b++) {
      const kite = this.kites[b], line = this.trails[b], mine = b === this.flying;
      line.visible = shown && (mine || this.tried[b]);
      (line.material as THREE.LineBasicMaterial).opacity = mine ? 1 : 0.28;
      // Its last tenth is the fall
      const f = mine ? Math.min(1, this.at / 0.9) : 1, i = Math.min(N - 1, Math.floor(f * N));
      line.geometry.setDrawRange(0, i);
      kite.visible = shown && (mine || this.tried[b] || (this.flying < 0 && b === chosen));
      if (!kite.visible) continue;
      if (mine || !this.tried[b]) {
        kite.position.fromArray(this.paths[b], (mine ? i : 0) * 3);
        kite.rotation.set(-0.3, 0, Math.sin(t * 2.3) * 0.35);
        if (mine && this.at > 0.9) kite.position.lerp(this.spots[this.landed[b]], (this.at - 0.9) * 10);
      } else {
        kite.position.copy(this.spots[this.landed[b]]);
        kite.rotation.set(-Math.PI / 2 + 0.15, 0, b);
      }
      kite.getObjectByName('key')!.visible = !(keyTaken && b === this.lucky);
    }
    return down;
  }
}
