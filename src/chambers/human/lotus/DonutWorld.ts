import * as THREE from 'three';
import { glowMat, mat, textSprite } from '../WorldKit';
import { radiance } from '../ocean/Cosmic';

/**
 * 10D · LOCK IV: the donut world. A tiny square world whose opposite edges are glued together
 * (walk off the north edge and you come back at the south edge; the same east and west), which is
 * exactly a torus: two curled dimensions at once. The real tile sits in the middle; faded copies
 * all around it show that the world repeats (what you would really see inside a torus), with a
 * little gold marker for "you, over there".
 *
 * Everything here is in the tile's local coordinates: x and z from −L/2 to +L/2.
 */

export const DONUT_L = 16;
export const DONUT_H = DONUT_L / 2;

export interface DonutSpark {
  x: number;
  z: number;
  /** Where to walk off the opposite edge to arrive in its nook. */
  entry: [number, number];
  /** The nook around the spark (x0, x1, z0, z1): once inside, the beacon points at the spark. */
  nook: [number, number, number, number];
  /** Which edge the nook opens onto (for the hint). */
  opensTo: string;
  colour: number;
}

/** Inner walls (x0, x1, z0, z1). Each spark sits in a nook that is open only toward an edge. */
export const DONUT_WALLS: [number, number, number, number][] = [
  // Nook 1, open to the NORTH edge (reach it by walking off the SOUTH edge)
  [-2.6, -2.2, -DONUT_H, -4.4],
  [2.2, 2.6, -DONUT_H, -4.4],
  [-2.6, 2.6, -4.8, -4.4],
  // Nook 2, open to the EAST edge (reach it by walking off the WEST edge)
  [4.4, DONUT_H, -2.6, -2.2],
  [4.4, DONUT_H, 2.2, 2.6],
  [4.4, 4.8, -2.6, 2.6],
  // Nook 3, the south-west corner, open to the WEST and SOUTH edges
  [-DONUT_H, -4.4, 4.2, 4.6],
  [-4.6, -4.2, 4.2, DONUT_H],
];

export const DONUT_SPARKS: DonutSpark[] = [
  { x: 0, z: -6.6, entry: [0, 7.2], nook: [-2.2, 2.2, -DONUT_H, -4.8], opensTo: 'the top edge', colour: 0xfde68a },
  { x: 6.6, z: 0, entry: [-7.2, 0], nook: [4.8, DONUT_H, -2.2, 2.2], opensTo: 'the right edge', colour: 0x86efac },
  { x: -6.4, z: 6.4, entry: [-6.4, -7.2], nook: [-DONUT_H, -4.6, 4.6, DONUT_H], opensTo: 'the left and bottom edges', colour: 0xf9a8d4 },
];

const RING = 2; // copies in each direction (a 5 × 5 patch of the repeating world)

export class DonutWorld {
  readonly group = new THREE.Group();
  /** Per spark: its mesh in the real tile and in every copy. */
  private sparkMeshes: THREE.Object3D[][] = DONUT_SPARKS.map(() => []);
  /** "You, over there": a gold marker in every copy. */
  private youMarkers: THREE.Object3D[] = [];
  private seams: THREE.Mesh[] = [];

  constructor(centre: THREE.Vector3) {
    this.group.position.copy(centre);
    const floorTex = gridTexture();
    const realFloor = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xd8ccff, roughness: 0.8 });
    const ghostFloor = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xb9a7f5, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false });
    const realWall = mat(0x7c5cc4, { roughness: 0.5, emissive: 0x2e1065, emissiveIntensity: 0.3 });
    const ghostWall = mat(0x7c5cc4, { roughness: 0.5, transparent: true, opacity: 0.45, emissive: 0x2e1065, emissiveIntensity: 0.3 });
    const floorGeo = new THREE.BoxGeometry(DONUT_L, 0.4, DONUT_L);
    const youGeo = new THREE.CapsuleGeometry(0.3, 1.0, 4, 8);
    const youMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.55, depthWrite: false });

    for (let i = -RING; i <= RING; i++) {
      for (let j = -RING; j <= RING; j++) {
        const real = i === 0 && j === 0;
        const tile = new THREE.Group();
        tile.position.set(i * DONUT_L, 0, j * DONUT_L);
        const floor = new THREE.Mesh(floorGeo, real ? realFloor : ghostFloor);
        floor.position.y = -0.2;
        floor.receiveShadow = real;
        tile.add(floor);
        for (const [x0, x1, z0, z1] of DONUT_WALLS) {
          const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.6, z1 - z0), real ? realWall : ghostWall);
          w.position.set((x0 + x1) / 2, 0.8, (z0 + z1) / 2);
          w.castShadow = real;
          tile.add(w);
        }
        DONUT_SPARKS.forEach((s, k) => {
          const g = new THREE.Group();
          const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat(s.colour, real ? 1 : 0.6));
          g.add(core);
          if (real) g.add(radiance(s.colour, 2.6, 0.75));
          g.position.set(s.x, 1.2, s.z);
          tile.add(g);
          this.sparkMeshes[k].push(g);
        });
        if (!real) {
          const you = new THREE.Mesh(youGeo, youMat);
          tile.add(you);
          this.youMarkers.push(you);
        }
        this.group.add(tile);
      }
    }

    // The seams: matching colours show which edges are glued (top ↔ bottom cyan, left ↔ right pink)
    const seam = (x: number, z: number, w: number, d: number, colour: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), glowMat(colour, 0.85));
      m.position.set(x, 0.03, z);
      this.seams.push(m);
      this.group.add(m);
    };
    seam(0, -DONUT_H, DONUT_L, 0.22, 0x22d3ee);
    seam(0, DONUT_H, DONUT_L, 0.22, 0x22d3ee);
    seam(-DONUT_H, 0, 0.22, DONUT_L, 0xf472b6);
    seam(DONUT_H, 0, 0.22, DONUT_L, 0xf472b6);

    const sign = textSprite('THE DONUT WORLD', '#e9d5ff', 4.2, 'walk off any edge…');
    sign.position.set(0, 4.6, 4.2);
    this.group.add(sign);
    const a = textSprite('↓ off the bottom… back at the top ↑', '#a5f3fc', 4.6);
    a.position.set(0, 1.9, DONUT_H - 1.2);
    this.group.add(a);
    const b = textSprite('← off the left… back at the right →', '#fbcfe8', 4.6);
    b.position.set(-DONUT_H + 2.6, 1.9, -1.0);
    this.group.add(b);
  }

  /** Spin the sparks, hide taken ones, move the "you" markers, pulse the seams. */
  update(t: number, local: { x: number; z: number }, taken: boolean[]): void {
    this.sparkMeshes.forEach((copies, k) => {
      for (const g of copies) {
        g.visible = !taken[k];
        g.rotation.y = t * 1.6 + k;
        g.position.y = 1.2 + Math.sin(t * 2.2 + k) * 0.15;
      }
    });
    for (const m of this.youMarkers) m.position.set(local.x, 0.85, local.z);
    this.seams.forEach((s, i) => ((s.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.35 * Math.sin(t * 3 + i * 0.8)));
  }
}

function gridTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#efe7ff';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(124,92,196,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
