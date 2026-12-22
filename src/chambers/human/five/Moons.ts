import * as THREE from 'three';
import { orbitStep, type Orbit } from '../../../core/FiveDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, mat } from '../WorldKit';

/** Metres for radius 1, seconds for one orbit, and how hard a nudge pushes (the pull at radius 1 is 1). */
const SIZE = 1.35, PERIOD = 12;
const NUDGE = 0.45, NEAR = 0.45, FAR = 1.9;
export const ORBITS_NEEDED = 2;
export const LAMPS: [number, number][] = [
  [7.4, -17.2],
  [7.4, -22.6],
  [-7.6, -17.2],
];

/** 5D V · a moon round a lamp. While W and V are curled up small gravity falls as 1/r² and the orbit holds; with
 * all five directions open it falls as 1/r⁴, and every small drift grows. */
export class Moons {
  readonly group = new THREE.Group();
  /** Shared: whose moon has stayed up for long enough. */
  lit = [false, false, false];
  /** Each moon is run by the player it belongs to; the others are shown where they are. */
  readonly orbits: Orbit[] = LAMPS.map(() => ({ x: 1, y: 0, vx: 0, vy: 1 }));
  /** Orbits since the start: the first with the hidden directions shut, the rest with them open. */
  readonly gone = [0, 0, 0];
  private mine = -1;
  private sets: { group: THREE.Group; moon: THREE.Mesh; flame: THREE.Mesh; ring: THREE.MeshBasicMaterial }[] = [];

  constructor(y: number) {
    LAMPS.forEach(([x, z]) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.2, 14), mat(0x8a6d3b));
      post.position.y = 0.6;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), glowMat(0xffd27a));
      flame.position.y = 1.4;
      const ring = glowMat(0xf5c451, 0.8) as THREE.MeshBasicMaterial;
      const path = new THREE.Mesh(new THREE.TorusGeometry(SIZE, 0.02, 6, 72), ring);
      path.rotation.x = Math.PI / 2;
      path.position.y = 1.4;
      for (const r of [NEAR, FAR]) {
        const edge = new THREE.Mesh(new THREE.TorusGeometry(SIZE * r, 0.012, 6, 72), glowMat(0xff8a80, 0.45));
        edge.rotation.x = Math.PI / 2;
        edge.position.y = 1.4;
        g.add(edge);
      }
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), mat(0xe8ecf4, { emissive: 0x8899bb, emissiveIntensity: 0.5 }));
      moon.castShadow = true;
      g.add(post, flame, path, moon);
      this.group.add(g);
      this.sets.push({ group: g, moon, flame, ring });
    });
  }

  open(i: number): boolean {
    return this.gone[i] >= 1;
  }

  radius(i: number): number {
    return Math.hypot(this.orbits[i].x, this.orbits[i].y);
  }

  restart(i: number): void {
    Object.assign(this.orbits[i], { x: 1, y: 0, vx: 0, vy: 1 });
    this.gone[i] = 0;
  }

  /** Run your own moon. Returns false when it has just been lost. */
  run(i: number, dt: number, nudge: number): boolean {
    // Taken over from a friend who left: you know where their moon was, but not how fast it was going
    if (i !== this.mine) this.restart(i);
    this.mine = i;
    const o = this.orbits[i], before = Math.atan2(o.y, o.x), open = this.open(i);
    orbitStep(o, open ? 4 : 2, (dt * Math.PI * 2) / PERIOD, open ? nudge * NUDGE : 0);
    let turned = Math.atan2(o.y, o.x) - before;
    if (turned < -Math.PI) turned += Math.PI * 2;
    this.gone[i] += turned / (Math.PI * 2);
    if (!open && this.open(i)) o.vx += 0.012 * o.x; // the directions open: a breath of a drift
    const r = this.radius(i);
    if (r < NEAR || r > FAR) {
      this.restart(i);
      this.gone[i] = 0.75; // a short calm, then it opens again
      return false;
    }
    if (this.gone[i] >= 1 + ORBITS_NEEDED) this.lit[i] = true;
    return true;
  }

  allLit(players: number): boolean {
    for (let i = 0; i < Math.min(LAMPS.length, Math.max(1, players)); i++) if (!this.lit[i]) return false;
    return true;
  }

  update(t: number, team: TeamInfo): void {
    this.sets.forEach((s, i) => {
      s.group.visible = i < Math.max(1, team.size);
      s.moon.position.set(this.orbits[i].x * SIZE, 1.4, -this.orbits[i].y * SIZE);
      s.flame.scale.setScalar(this.lit[i] ? 1.7 + 0.1 * Math.sin(t * 6) : 0.8);
      s.ring.color.setHex(partColourHex(i, team));
    });
  }
}
