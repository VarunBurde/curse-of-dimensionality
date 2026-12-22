import * as THREE from 'three';
import { BRACKET_ROUNDS, joinAt } from '../../../core/SevenDirections';
import type { Floor } from '../HumanStage';
import { glowMat, glyph, mat, smooth } from '../WorldKit';

const GAP = 2, ORBS = 4, STEPS = 6, GREEN = 0x7cf5c8, ROSE = 0xf472b6;
/** The stair, in the stage's own metres: three flights from the ground to the cliff top. */
const FOOT = -16, HEAD = -25.8, WIDE = 1.7;

/** 7D IV · stones in a fixed order; you choose only which neighbours to join first. */
export class BracketStair {
  readonly group = new THREE.Group();
  readonly floors: Floor[] = [];
  round = 0;
  /** The gaps joined so far, in order. */
  order: number[] = [];
  private rise = [0, 0, 0];
  private flights: THREE.Group[] = [];
  private orbs: { g: THREE.Group; name: THREE.Sprite; way: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial> }[] = [];
  private maps: THREE.Texture[];
  private arcs: THREE.Mesh[] = [];
  private shelves: THREE.Mesh[] = [];
  private settle = 0;

  constructor(private readonly x: number, private readonly z: number, private readonly top: number) {
    this.maps = Array.from({ length: 8 }, (_, i) => (glyph(String(i), '#fde68a').material as THREE.SpriteMaterial).map!);
    const plinth = mat(0x9b8a74);
    for (let i = 0; i < ORBS; i++) {
      const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), mat(0xe8d5a8, { emissive: 0xc98b28, emissiveIntensity: 0.4 })), name = glyph('1', '#fde68a', 0.75);
      const way = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), glowMat(GREEN));
      name.position.y = 0.95;
      way.position.y = 1.65;
      ball.castShadow = true;
      g.add(ball, name, way);
      this.orbs.push({ g, name, way });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(GAP / 2, 0.05, 6, 24, Math.PI), glowMat(0xf5e6c4, 0.5));
      this.arcs.push(arc);
      const shelf = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.7, 7), plinth);
      this.shelves.push(shelf);
      shelf.castShadow = shelf.receiveShadow = true;
      this.group.add(g, arc, shelf);
    }
    const stone = mat(0xd9c69a), run = (FOOT - HEAD) / (3 * STEPS);
    for (let f = 0; f < 3; f++) {
      const flight = new THREE.Group();
      for (let i = 0; i < STEPS; i++) {
        const n = f * STEPS + i, h = (top * (n + 1)) / (3 * STEPS), s = new THREE.Mesh(new THREE.BoxGeometry(WIDE * 2, h, run + 0.02), stone);
        s.position.set(x, h / 2, FOOT - run * (n + 0.5));
        s.castShadow = s.receiveShadow = true;
        flight.add(s);
      }
      this.flights.push(flight);
      this.group.add(flight);
      const from = FOOT - f * STEPS * run, to = from - STEPS * run - (f === 2 ? 0.9 : 0);
      this.floors.push({ rect: [x - WIDE, x + WIDE, to, from], y: (_x, zz) => Math.min(top, (top * (FOOT - zz)) / (FOOT - HEAD)), on: () => this.rise[f] > 0.98 });
    }
  }

  get done(): boolean {
    return this.round >= BRACKET_ROUNDS.length;
  }
  /** The stones as they are now, with where each stands. */
  row(): { d: number; x: number; span: [number, number] }[] {
    if (this.done) return [];
    const start = BRACKET_ROUNDS[this.round];
    let ds = start, spans = start.map((_, i) => [i, i] as [number, number]);
    for (const g of this.order) {
      ds = joinAt(ds, g);
      spans = [...spans.slice(0, g), [spans[g][0], spans[g + 1][1]], ...spans.slice(g + 2)];
    }
    return ds.map((d, i) => ({ d, span: spans[i], x: this.x + ((spans[i][0] + spans[i][1]) / 2 - (start.length - 1) / 2) * GAP }));
  }
  goTo(round: number): void {
    this.round = round;
    this.order = [];
    this.settle = 0;
  }
  join(gap: number): void {
    this.order.push(gap);
    this.settle = 0;
  }

  /** 'up' or 'down' once, when a finished row has made up its mind. */
  update(dt: number, t: number): 'up' | 'down' | null {
    const row = this.row(), one = row.length === 1, places = this.done ? 0 : BRACKET_ROUNDS[this.round].length;
    this.shelves.forEach((s, i) => {
      s.visible = i < places;
      s.position.set(this.x + (i - (places - 1) / 2) * GAP, 0.35, this.z);
    });
    this.orbs.forEach((o, i) => {
      const s = row[i];
      o.g.visible = !!s;
      if (!s) return;
      const fresh = o.g.userData.shown !== `${this.round}:${this.order.length}`;
      if (fresh) o.g.userData.shown = `${this.round}:${this.order.length}`;
      if (fresh && !this.order.length) o.g.position.set(s.x, 1.1, this.z);
      o.g.position.x += (s.x - o.g.position.x) * Math.min(1, dt * 7);
      o.g.position.y = 1.15 + Math.sin(t * 2 + i) * 0.05 + (one ? Math.min(1, this.settle) * 0.9 : 0);
      o.g.position.z = this.z;
      o.g.scale.setScalar(1 + (s.span[1] - s.span[0]) * 0.13);
      (o.name.material as THREE.SpriteMaterial).map = this.maps[Math.abs(s.d)];
      // + points up, − points down: a shape, not only a colour
      o.way.rotation.x = s.d > 0 ? 0 : Math.PI;
      o.way.material.color.setHex(s.d > 0 ? GREEN : ROSE);
      const next = row[i + 1], arc = this.arcs[i];
      arc.visible = !!next;
      if (next) {
        arc.position.set((s.x + next.x) / 2, 0.75, this.z);
        arc.scale.set((next.x - s.x) / GAP, 0.7, 1);
      }
    });
    for (let i = row.length; i < ORBS; i++) this.arcs[i].visible = false;
    this.arcs[Math.max(0, row.length - 1)].visible = false;
    for (let f = 0; f < 3; f++) {
      this.rise[f] = Math.min(1, this.rise[f] + (this.round > f ? dt / 1.6 : 0));
      if (this.round <= f) this.rise[f] = 0;
      const sink = one && f === this.round && row[0].d < 0 && this.settle > 0.8 ? 0.25 : 0;
      this.flights[f].position.y = -(this.top + 0.6) * (1 - smooth(this.rise[f])) - sink + (sink ? Math.sin(t * 50) * 0.03 : 0);
      this.flights[f].visible = this.rise[f] > 0;
    }
    if (!one) return null;
    const before = this.settle;
    this.settle += dt;
    return before < 1.5 && this.settle >= 1.5 ? (row[0].d > 0 ? 'up' : 'down') : null;
  }
  get rising(): boolean {
    return this.rise.some((r, f) => this.round > f && r < 1);
  }
}
