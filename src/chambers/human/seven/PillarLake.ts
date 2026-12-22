import * as THREE from 'three';
import { cross } from '../../../core/SevenDirections';
import type { Floor } from '../HumanStage';
import { glowMat, glyph, mat, smooth } from '../WorldKit';

const TOP = 0.3, GOLD = 0xf5c451, GREEN = 0x7cf5c8, ROSE = 0xf472b6;
/** Where each pillar stands (index = direction). 1, 2, 3 on the shore; 7 on the shrine's island. */
export const PILLAR_AT: [number, number][] = [[0, 0], [-4.6, -5.6], [0, -5.6], [4.6, -5.6], [-5.8, -12], [-5.8, -21.6], [2.4, -21.6], [2.4, -13.9]];
/** The bridge of pillars 4…7: which way + runs, how far it reaches for + and for −, and how far from the pillar it starts. */
const GROOVE: Record<number, { x: 0 | 1 | -1; z: 0 | 1 | -1; plus: number; minus: number; from: number }> = {
  4: { x: 0, z: 1, plus: 2.9, minus: 2.6, from: 1.15 },
  5: { x: 0, z: -1, plus: 1.1, minus: 7.4, from: 1.15 },
  6: { x: -1, z: 0, plus: 5.9, minus: 3.9, from: 1.15 },
  7: { x: 0, z: -1, plus: 2.8, minus: 2.6, from: 2.35 },
};
const ISLE_Z = -15.2;

/** 7D II · touch two pillars and a bridge grows from the third. The other order grows it the other way. */
export class PillarLake {
  readonly group = new THREE.Group();
  readonly floors: Floor[] = [];
  /** Which way each pillar's bridge points (−1, 0, +1), index = pillar. */
  bridges: number[] = Array(8).fill(0);
  /** The pillar already touched (0: none), and whose hand it was. */
  first = 0;
  firstBy = 0;
  private grown = Array(8).fill(0) as number[];
  private shownWay = Array(8).fill(0) as number[];
  private decks: (THREE.Mesh | null)[] = [];
  private caps: THREE.MeshBasicMaterial[] = [];
  private spark: THREE.Line;
  private sparkT = 0;

  constructor() {
    const stone = mat(0xb3a386), deckMat = new THREE.MeshStandardMaterial({ color: 0xe3b866, emissive: 0xb9771c, emissiveIntensity: 0.16, roughness: 0.4 });
    PILLAR_AT.forEach(([x, z], i) => {
      this.decks.push(null);
      const cap = glowMat(GOLD);
      this.caps.push(cap);
      if (!i) return;
      if (i > 3 && i < 7) {
        const isle = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 6.3, 14), stone);
        isle.position.set(x, TOP - 3.15, z);
        isle.castShadow = isle.receiveShadow = true;
        this.group.add(isle);
        this.floors.push({ disc: [x, z, 1.25], y: TOP });
      }
      // (a slim post, off to the side of the way through)
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 7), stone), ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 8, 28).rotateX(Math.PI / 2), cap), [px, pz] = this.post(i), y = i > 3 ? TOP : 0;
      post.position.set(px, y + 0.5, pz);
      post.castShadow = true;
      ring.position.set(px, y + 1.04, pz);
      const name = glyph(String(i), i > 3 ? '#d8b4fe' : '#fde68a', 0.8);
      name.position.set(px, y + 1.7, pz);
      this.group.add(post, ring, name);
      const g = GROOVE[i];
      if (!g) return;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(g.x ? 1 : 1.4, 0.22, g.x ? 1.4 : 1), deckMat);
      deck.receiveShadow = true;
      deck.visible = false;
      this.decks[i] = deck;
      this.group.add(deck);
      for (const way of [1, -1] as const) {
        const len = way > 0 ? g.plus : g.minus, zc = i === 7 ? ISLE_Z : z, a = g.from - 0.3, b = g.from + len + 0.3;
        const sx = g.x * way, sz = g.z * way;
        const rect: [number, number, number, number] = g.x ? [Math.min(x + sx * a, x + sx * b), Math.max(x + sx * a, x + sx * b), z - 0.7, z + 0.7] : [x - 0.7, x + 0.7, Math.min(zc + sz * a, zc + sz * b), Math.max(zc + sz * a, zc + sz * b)];
        this.floors.push({ rect, y: TOP, on: () => this.shownWay[i] === way && this.grown[i] > 0.85 });
      }
    });
    this.spark = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    this.spark.frustumCulled = false;
    this.group.add(this.spark);
  }
  /** Where pillar i's post stands: beside the path, never in it. */
  private post(i: number): [number, number] {
    const [x, z] = PILLAR_AT[i];
    return i === 7 ? [x + 1.75, z - 0.6] : i > 3 ? [x - 0.8, z - (i === 4 ? 0 : 0.75)] : [x, z];
  }

  /** Touch a pillar. Returns the direction made (signed), 0 if a pair is not complete yet, or null if this hand may not. */
  touch(i: number, who: number, team: number): number | null {
    if (!this.first || this.first === i) {
      this.first = this.first === i ? 0 : i;
      this.firstBy = who;
      return 0;
    }
    if (team > 1 && who === this.firstBy) return null;
    const made = cross(this.first, i), third = Math.abs(made), pos = this.spark.geometry.getAttribute('position') as THREE.BufferAttribute;
    [this.first, i, third].forEach((p, k) => {
      const [x, z] = this.post(p);
      pos.setXYZ(k, x, (p > 3 ? TOP : 0) + 1.05, z);
    });
    pos.needsUpdate = true;
    this.sparkT = 1.6;
    if (third > 3) this.bridges[third] = Math.sign(made);
    this.first = 0;
    return made;
  }
  reset(): void {
    this.bridges.fill(0);
    this.first = 0;
  }

  update(dt: number, t: number): void {
    this.sparkT = Math.max(0, this.sparkT - dt);
    (this.spark.material as THREE.LineBasicMaterial).opacity = Math.min(1, this.sparkT);
    for (let i = 1; i <= 7; i++) {
      this.caps[i].color.setHex(i === this.first ? 0xffffff : this.bridges[i] ? (this.bridges[i] > 0 ? GREEN : ROSE) : GOLD);
      this.caps[i].opacity = i === this.first ? 0.7 + 0.3 * Math.sin(t * 8) : 0.85;
      this.caps[i].transparent = true;
      const deck = this.decks[i], g = GROOVE[i];
      if (!deck || !g) continue;
      const same = this.shownWay[i] === this.bridges[i];
      // The old bridge draws back before the new one grows
      this.grown[i] = Math.max(0, Math.min(1, this.grown[i] + (same && this.bridges[i] ? dt / 0.9 : -dt / 0.35)));
      if (!same && this.grown[i] === 0) this.shownWay[i] = this.bridges[i];
      const way = this.shownWay[i], len = (way > 0 ? g.plus : g.minus) * smooth(this.grown[i]);
      deck.visible = !!way && len > 0.05;
      if (!deck.visible) continue;
      const [x, z] = PILLAR_AT[i], zc = i === 7 ? ISLE_Z : z, mid = g.from + len / 2;
      deck.position.set(x + g.x * way * mid, TOP - 0.11, zc + g.z * way * mid);
      deck.scale.set(g.x ? len : 1, 1, g.x ? 1 : len);
    }
  }
}
