import * as THREE from 'three';
import { LAMP_ROUNDS, hears, liar, odd } from '../../../core/SevenDirections';
import { isMyPart, partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, mat } from '../WorldKit';

const S = 1.15, GREEN = 0x7cf5c8, RED = 0xfb7185;
/** Each bell's circle lies toward its own side; the lamps lie where the circles do and do not overlap. */
const SIDE = [-90, 150, 30].map((d) => (d * Math.PI) / 180);
export const BELL_AT = SIDE.map((a) => [Math.cos(a) * 6.2, Math.sin(a) * 6.2] as [number, number]);
/** Lamps 1…7 (index 0 unused): alone in one circle, shared by two, or in the middle of all three. */
export const LAMP_AT = Array.from({ length: 8 }, (_, n) => {
  const mine = [0, 1, 2].filter((b) => hears(b, n)), r = [0, 3.4, 1.85, 0][mine.length];
  const x = mine.reduce((s, b) => s + Math.cos(SIDE[b]), 0), z = mine.reduce((s, b) => s + Math.sin(SIDE[b]), 0), l = Math.hypot(x, z) || 1;
  return [(x / l) * r * S, (z / l) * r * S] as [number, number];
});
export const BOWL_AT: [number, number] = [0, 5.2];

/** 7D III · seven lamps, three bells that each listen to four of them, and at most one lie. */
export class LampCircles {
  readonly group = new THREE.Group();
  round = 0;
  /** Which bells have been rung this round. */
  heard = [false, false, false];
  /** A lamp someone has just touched (1…7), 8 for the bowl, 0 for nothing; and whether it was right. */
  guess = 0;
  private guessT = 0;
  private flames: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  private rings: THREE.MeshBasicMaterial[] = [];
  private marks: THREE.Group[] = [];
  private bells: THREE.Object3D[] = [];
  private swing = [0, 0, 0];

  constructor() {
    const stone = mat(0xcabd9f), brass = mat(0xd4af37, { metalness: 0.7, roughness: 0.3 });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.2, 0.12, 48), mat(0x6f665a));
    floor.receiveShadow = true;
    this.group.add(floor);
    for (let b = 0; b < 3; b++) {
      const paint = glowMat(0xffffff, 0.7);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6 * S - 0.1, 2.6 * S, 64).rotateX(-Math.PI / 2), paint);
      ring.position.set(Math.cos(SIDE[b]) * 1.7 * S, 0.075 + b * 0.004, Math.sin(SIDE[b]) * 1.7 * S);
      this.rings.push(paint);
      const [x, z] = BELL_AT[b], frame = new THREE.Group();
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.9, 6), mat(0x6b4a2b));
        leg.position.set(s * 0.55, 0.95, 0);
        frame.add(leg);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.14), mat(0x6b4a2b)), bell = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 0.55, 16), brass);
      beam.position.y = 1.9;
      body.position.y = -0.4;
      bell.position.y = 1.86;
      bell.add(body);
      // Its answer, as a shape: two dots side by side for even, one alone for odd
      const mark = new THREE.Group();
      for (const s of [-1, 1]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), glowMat(0xffffff));
        dot.position.x = s * 0.24;
        mark.add(dot);
      }
      mark.position.y = 2.5;
      mark.visible = false;
      frame.add(beam, bell, mark);
      frame.position.set(x, 0, z);
      frame.traverse((o) => (o.castShadow = true));
      this.bells.push(bell);
      this.marks.push(mark);
      this.group.add(ring, frame);
    }
    for (let n = 1; n <= 7; n++) {
      const [x, z] = LAMP_AT[n], cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.18, 0.45, 12), brass), flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), glowMat(0xffc65c));
      cup.position.set(x, 0.28, z);
      cup.castShadow = true;
      flame.position.set(x, 0.72, z);
      this.flames.push(flame);
      this.group.add(cup, flame);
    }
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.36, 0.6, 18), stone), water = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24).rotateX(-Math.PI / 2), mat(0x3b8fc2, { roughness: 0.1 }));
    bowl.position.set(BOWL_AT[0], 0.32, BOWL_AT[1]);
    water.position.set(BOWL_AT[0], 0.625, BOWL_AT[1]);
    bowl.castShadow = true;
    this.group.add(bowl, water);
  }

  get done(): boolean {
    return this.round >= LAMP_ROUNDS.length;
  }
  get right(): boolean {
    return !this.done && !!this.guess && (this.guess === 8 ? 0 : this.guess) === liar(LAMP_ROUNDS[this.round]);
  }
  answer(bell: number): boolean {
    return !this.done && odd(LAMP_ROUNDS[this.round], bell);
  }
  goTo(round: number): void {
    this.round = round;
    this.guess = this.guessT = 0;
    this.heard = [false, false, false];
  }
  ring(b: number): void {
    this.heard[b] = true;
    this.swing[b] = 1;
  }
  say(what: number): void {
    this.guess = what;
    this.guessT = 0;
  }

  /** Returns 'next' once when a right answer has had its moment, 'again' when a wrong one has. */
  update(dt: number, t: number, team: TeamInfo): 'next' | 'again' | null {
    const lit = this.done ? [] : LAMP_ROUNDS[this.round];
    for (let i = 0; i < 7; i++) {
      const on = this.done || (this.guess === i + 1 ? !lit[i] : lit[i]), f = this.flames[i];
      f.material.color.setHex(on ? 0xffc65c : 0x2b3444);
      f.scale.setScalar(on ? 1 + Math.sin(t * 9 + i * 2) * 0.07 : 0.6);
    }
    for (let b = 0; b < 3; b++) {
      this.swing[b] = Math.max(0, this.swing[b] - dt * 0.7);
      this.bells[b].rotation.z = Math.sin(t * 11) * 0.5 * this.swing[b];
      const known = this.done || this.right || (this.heard[b] && isMyPart(b, team)), bad = known && !this.done && !this.right && this.answer(b), mark = this.marks[b];
      this.rings[b].color.setHex(known ? (bad ? RED : GREEN) : partColourHex(b, team));
      this.rings[b].opacity = known ? 1 : this.heard[b] ? 0.85 : 0.55;
      mark.visible = known && !this.done;
      const [one, two] = mark.children as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[];
      two.visible = !bad;
      one.position.x = bad ? 0 : -0.24;
      one.material.color.setHex(bad ? RED : GREEN);
      two.material.color.setHex(GREEN);
    }
    if (!this.guess || this.done) return null;
    this.guessT += dt;
    if (this.right) return this.guessT > 1.6 ? 'next' : null;
    return this.guessT > 1.1 ? 'again' : null;
  }
}
