import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import {
  buildWallMeshes,
  FlatHost,
  FlatPage,
  FlatStep,
  firstTallCrossing,
  hitsWall,
  squareRoom,
  Wall,
  wallShapes,
} from './FlatTrial';

/**
 * Page 5 · "Drops of Gangā"
 * Four drops of the heavenly river are shut inside sealed squares. A flat creature could
 * never reach them, but you have Trivikrama's Hop now: lift up out of the page and land on
 * the other side of a line. Red walls are too tall to hop. Bring all four drops to the lotus pot.
 */

const DROPS: [number, number][] = [
  [-5.2, 0],
  [-1.2, -3.6],
  [2.6, 2.0],
  [6.4, -3.4],
];
const POT = new THREE.Vector2(7.2, 3.0);

export class GangaDrops implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-8.2, 0];
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>F</strong> Hop over a line · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private walls: Wall[] = [];
  private got = [false, false, false, false];
  private delivered = false;
  private deliverT = 0;
  private dropMeshes: THREE.Group[] = [];
  private potWater: THREE.Mesh;
  private trail: THREE.Group[] = [];
  private hops = 0;

  constructor() {
    this.walls.push(
      ...squareRoom(-5.2, 0, 1.25),
      ...squareRoom(-1.2, -3.6, 1.3),
      // Red on three sides: you have to come at it from the west
      { ax: 1.3, az: 0.7, bx: 3.9, bz: 0.7, tall: true },
      { ax: 3.9, az: 0.7, bx: 3.9, bz: 3.3, tall: true },
      { ax: 3.9, az: 3.3, bx: 1.3, bz: 3.3, tall: true },
      { ax: 1.3, az: 3.3, bx: 1.3, bz: 0.7 },
      // A square inside a square: two hops
      ...squareRoom(6.4, -3.4, 2.1),
      ...squareRoom(6.4, -3.4, 0.8),
      // The lotus pot's own little room
      ...squareRoom(POT.x, POT.y, 1.2),
      // A red fence in the middle of the page, so you go round it
      { ax: -3.0, az: 1.6, bx: -3.0, bz: 5.6, tall: true }
    );
    this.group.add(buildWallMeshes(this.walls).group);

    for (const [x, z] of DROPS) {
      const g = new THREE.Group();
      const water = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.6,
        roughness: 0.05,
        clearcoat: 1,
        transparent: true,
        opacity: 0.9,
      });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), water);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 24), water);
      tip.position.y = 0.33;
      ball.castShadow = true;
      g.add(ball, tip);
      g.position.set(x, 0.45, z);
      this.dropMeshes.push(g);
      this.group.add(g);
      // Collected drops follow the worm in a little line
      const follower = g.clone(true);
      follower.scale.setScalar(0.6);
      follower.visible = false;
      this.trail.push(follower);
      this.group.add(follower);
    }

    // A golden lotus pot
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0a526, metalness: 0.9, roughness: 0.25 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.38, 0.55, 32, 1, true), gold);
    pot.position.set(POT.x, 0.28, POT.y);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 10, 32), gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(POT.x, 0.55, POT.y);
    this.potWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 32),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8, roughness: 0.05 })
    );
    this.potWater.rotation.x = -Math.PI / 2;
    this.potWater.position.set(POT.x, 0.06, POT.y);
    this.group.add(pot, rim, this.potWater);
    for (let i = 0; i < 8; i++) {
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 10),
        new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5 })
      );
      petal.scale.set(1, 0.25, 0.5);
      const a = (i / 8) * Math.PI * 2;
      petal.position.set(POT.x + Math.cos(a) * 0.82, 0.05, POT.y + Math.sin(a) * 0.82);
      petal.rotation.y = -a;
      this.group.add(petal);
    }
  }

  reset(): void {
    this.got = [false, false, false, false];
    this.delivered = false;
    this.deliverT = 0;
    this.hops = 0;
  }

  blocked(x: number, z: number): boolean {
    return hitsWall(x, z, this.walls);
  }

  limitHop(ax: number, az: number, bx: number, bz: number): [number, number] {
    const t = firstTallCrossing(ax, az, bx, bz, this.walls);
    if (t >= 1) return [bx, bz];
    // Bump into the tall wall and drop back down before it
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const back = Math.max(0, t - 0.45 / len);
    return [ax + (bx - ax) * back, az + (bz - az) * back];
  }

  onHopStart(): void {
    this.hops += 1;
  }

  update(dt: number, elapsed: number, _input: InputState, host: FlatHost): FlatStep {
    const count = this.got.filter(Boolean).length;
    this.dropMeshes.forEach((g, i) => {
      g.visible = !this.got[i];
      g.position.y = 0.45 + Math.sin(elapsed * 2 + i) * 0.08;
      g.rotation.y = elapsed;
      if (!this.got[i] && !host.hopping && host.player.distanceTo(new THREE.Vector2(DROPS[i][0], DROPS[i][1])) < 0.8) {
        this.got[i] = true;
        host.ctx.audio.playPulse(784 + i * 98, 0.2, 'sine');
        host.ctx.notifyCenterToast(`A DROP OF GANGĀ! (${this.got.filter(Boolean).length} / 4)`, 1.8);
      }
    });
    // Collected drops trail behind the worm
    let k = 0;
    this.trail.forEach((f, i) => {
      f.visible = this.got[i] && !this.delivered;
      if (!f.visible) return;
      k += 1;
      const back = 0.55 + k * 0.45;
      f.position.set(
        host.player.x - Math.cos(host.heading) * back,
        0.35 + (host.hopping ? Math.sin(host.hopT * Math.PI) * 1.4 : 0) + Math.sin(elapsed * 3 + i) * 0.05,
        host.player.y - Math.sin(host.heading) * back
      );
    });

    if (!this.delivered && count === 4 && !host.hopping && host.player.distanceTo(POT) < 1.0) {
      this.delivered = true;
      host.ctx.audio.playPulse(1046.5, 0.25, 'triangle');
    }
    if (this.delivered) {
      this.deliverT += dt;
      this.potWater.position.y = 0.06 + Math.min(1, this.deliverT / 1.2) * 0.44;
      if (this.deliverT > 1.6) return { metric: '', prompt: '', solved: true };
      return { metric: 'THE LOTUS POT IS FULL!', prompt: 'GANGĀ’S WATER IS HOME!' };
    }

    let prompt = '';
    if (this.hops === 0) prompt = 'YOU CAN HOP NOW! FACE THE SQUARE AND PRESS [F] TO HOP OVER ITS WALL';
    else if (count < 4) prompt = 'HOP INTO EACH SEALED SQUARE FOR ITS DROP · RED WALLS ARE TOO TALL TO HOP';
    else prompt = 'ALL FOUR DROPS! HOP INTO THE LOTUS POT’S SQUARE (BOTTOM RIGHT)';
    return {
      metric: `DROPS OF GANGĀ: ${count} / 4${count === 4 ? ' · BRING THEM TO THE LOTUS POT' : ''}\nHOPS: ${this.hops}`,
      prompt,
    };
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0x3b5aa8, 1), rgbFromHex(0xe74c3c, 1.2));
    DROPS.forEach(([x, z], i) => {
      if (!this.got[i]) shapes.push(flatDisk(x, z, 0.34, rgbFromHex(0x38bdf8, 2), 8));
    });
    shapes.push(flatDisk(POT.x, POT.y, 0.55, rgbFromHex(0xe0a526, 1.6), 6));
    return shapes;
  }

  hint(): string {
    const count = this.got.filter(Boolean).length;
    if (this.hops === 0) return 'HINT: Turn to face a square (the worm faces the way it last moved), then press F. You lift up into the third direction and come down past the line!';
    if (!this.got[2]) return 'HINT: The square at the top-middle has red walls on three sides. Go round to its LEFT side and hop in from there.';
    if (!this.got[3]) return 'HINT: The bottom-right drop is in a square inside a square: hop once to land between the walls, then hop again.';
    if (count === 4) return 'HINT: Carry all four drops to the golden lotus pot in the small square at the right. Hop in!';
    return 'HINT: Each sealed square has a drop inside. Face it, press F, grab the drop, then hop back out.';
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'dropsGot', kind: 'max', get: () => [...this.got], set: (v) => (v as boolean[]).forEach((g, i) => (this.got[i] = this.got[i] || g)) },
      { key: 'dropsDelivered', kind: 'max', get: () => this.delivered, set: (v) => (this.delivered = this.delivered || (v as boolean)) },
    ];
  }
}
