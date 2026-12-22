import * as THREE from 'three';
import { CELLS, CELL_TOP, cellSolid, type Hidden } from '../../../core/FiveDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import type { Wall } from '../HumanStage';
import { glowMat, mat } from '../WorldKit';

const HALF = 1.5, THICK = 0.3, TALL = 2.3;

/** 5D I · rooms with no door. Their walls run the whole length of W, but end at V = 0.3. */
export class Cells {
  readonly group = new THREE.Group();
  /** Shared: which lamps are lit. */
  lit = [false, false, false];
  private rooms: { group: THREE.Group; stone: THREE.MeshStandardMaterial; flame: THREE.Mesh; ring: THREE.MeshBasicMaterial }[] = [];
  private shown = -1;

  constructor(walls: Wall[], private at: Hidden, private players: () => number) {
    CELLS.forEach((cell, i) => {
      const g = new THREE.Group();
      g.position.set(cell.x, 0, cell.z);
      const stone = mat(0xb9a27a) as THREE.MeshStandardMaterial;
      const side = HALF + THICK / 2;
      for (const [x, z, w, d] of [[-side, 0, THICK, 2 * HALF + 2 * THICK], [side, 0, THICK, 2 * HALF + 2 * THICK], [0, -side, 2 * HALF, THICK], [0, side, 2 * HALF, THICK]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, TALL, d), stone);
        m.position.set(x, TALL / 2, z);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        walls.push({
          rect: [cell.x + x - w / 2, cell.x + x + w / 2, cell.z + z - d / 2, cell.z + z + d / 2],
          on: () => i < this.players() && cellSolid(this.at.v),
        });
      }
      const ring = glowMat(0xf5c451, 0.8) as THREE.MeshBasicMaterial;
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.7, 14), mat(0x8a6d3b));
      foot.position.y = 0.35;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 28), ring);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.72;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), glowMat(0xffd27a));
      flame.scale.y = 1.7;
      flame.position.y = 1;
      g.add(foot, band, flame);
      this.group.add(g);
      this.rooms.push({ group: g, stone, flame, ring });
    });
  }

  /** Standing at (x, z) with this V, would a wall be where you are? */
  inWall(x: number, z: number, v: number): boolean {
    if (!cellSolid(v)) return false;
    for (let i = 0; i < Math.min(CELLS.length, this.players()); i++) {
      const dx = Math.abs(x - CELLS[i].x), dz = Math.abs(z - CELLS[i].z), out = HALF + THICK + 0.3, inn = HALF - 0.3;
      if (Math.max(dx, dz) < out && Math.max(dx, dz) > inn) return true;
    }
    return false;
  }

  allLit(): boolean {
    for (let i = 0; i < Math.min(CELLS.length, this.players()); i++) if (!this.lit[i]) return false;
    return true;
  }

  update(t: number, team: TeamInfo): void {
    // Past their end the walls are only a memory; the nearer it is, the clearer
    const past = this.at.v - CELL_TOP, alpha = past <= 0 ? 1 : 0.28 - 0.2 * past;
    if (alpha !== this.shown) {
      this.shown = alpha;
      for (const r of this.rooms) {
        if (r.stone.transparent !== alpha < 1) r.stone.needsUpdate = true;
        r.stone.transparent = alpha < 1;
        r.stone.depthWrite = alpha === 1;
        r.stone.opacity = alpha;
      }
    }
    this.rooms.forEach((r, i) => {
      r.group.visible = i < Math.max(1, team.size);
      r.flame.visible = this.lit[i];
      r.flame.scale.y = 1.7 + 0.2 * Math.sin(t * 9 + i);
      r.ring.color.setHex(partColourHex(i, team));
    });
  }
}
