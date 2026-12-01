import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { generateTesseract4D, project4DTo3D, rotate4D } from '../../../core/mathND';
import { HumanStage } from '../HumanStage';
import { clamp01, glowMat, mat, mountains, slab, smooth } from '../WorldKit';

/**
 * 4D as a HUMAN · THE TEMPLE OF W. A stone temple courtyard with one extra direction, W. You have
 * a W of your own (Q / E slide along it, from −1 to +1) and the world is tinted cyan toward −1,
 * magenta toward +1. Some things are only there for part of W: solid while your W is inside their
 * range, a faint ghost just outside it, gone further away, and you only bump into them while
 * they're solid. (Nor can you slide along W into a wall that would appear around you.)
 *
 *  I    Through the wall along W: a cell with no door, whose walls only reach up to W = +0.3.
 *       Slide past that (E) and walk in to the golden lotus.
 *  II   Inside the closed chest: three shut chests that only exist down to W = −0.4. Slide below
 *       that (Q) and their insides lie open; reach in at the one with the key (SPACE) and carry it
 *       to the inner gate.
 *  III  Left sandal, right sandal: carry the LEFT sandal all the way along W, from one end to the
 *       other: it turns through W (edge-on halfway) and comes back as a RIGHT sandal, which fits
 *       the footprint.
 *  BREAKOUT  Hold SPACE at the tesseract shrine: many moments at once (4D → 5D).
 */

const W_RATE = 0.75;
const GHOST = 0.3;
/** How far outside its W-range a thing still shows as a ghost. */
const GHOST_W = 0.35;
const CYAN = new THREE.Color(0x22d3ee);
const MAGENTA = new THREE.Color(0xe879f9);
const WHITE = new THREE.Color(0xffffff);
const FOG = new THREE.Color(0xf0dcc0);

const START = new THREE.Vector3(-1.5, 0, 6);
// I
const CELL = new THREE.Vector3(-4.5, 0, -3);
const CELL_HALF = 2;
const CELL_W: [number, number] = [-1, 0.3];
// II
const CHEST_Z = -4;
const CHEST_X = [3.5, 6, 8.5];
const KEY_CHEST = 2;
const CHEST_W: [number, number] = [-0.4, 1];
const GATE_Z = -8;
const GATE_HALF = 1.7;
// III
const PEDESTAL = new THREE.Vector3(3.5, 0, -18.5);
const FOOTPRINT = new THREE.Vector3(-2.5, 0, -19.5);
const END_W = 0.9;
// breakout
const SHRINE = new THREE.Vector3(0, 0, -24);
/** The far (north) wall of the inner court. */
const NORTH_Z = -28;

interface WThing {
  name: string;
  group: THREE.Object3D;
  w0: number;
  w1: number;
  rects: [number, number, number, number][];
  /** Row colour in the view along W. */
  color: string;
  alpha: number;
}

export class Human4D_TempleOfW extends HumanStage {
  readonly meta = stageMeta(4, 'human');

  /** Your own position along W (co-op: each player has their own). */
  private w = 0;
  private sliding = 0;
  private things: WThing[] = [];
  private cellThing!: WThing;
  private chestThings: WThing[] = [];
  private tint!: THREE.HemisphereLight;
  private skyU: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color } } | null = null;
  private skyTop0 = new THREE.Color();
  private skyHorizon0 = new THREE.Color();
  private lastBlockToast = -99;

  // ---- I ----
  private lotus!: THREE.Group;

  // ---- II ----
  private keyMesh!: THREE.Group;
  private keyHeld = false;
  private keyTaken = false;
  private keyFly = 1;
  private keyFrom = new THREE.Vector3();
  private looked = new Set<number>();
  private gateOpen = false;
  private gateT = 0;
  private gateLeaves: THREE.Group[] = [];
  private gateSign!: THREE.Sprite;
  /** The camera was lifted to look down into the cell (you were shut in it). */
  private raisedCam = false;

  // ---- III ----
  private sandal = new THREE.Group();
  private sandalBody = new THREE.Group();
  private sandalState: 'pedestal' | 'carried' | 'placed' = 'pedestal';
  private sandalRight = false;
  /** The end of W the carried sandal set out from (+1 / −1), 0: not at an end yet. */
  private sandalAnchor = 0;
  private sandalTurn = 0;
  private sandalPlaced = false;
  private sandalLabels: { left: THREE.Sprite; right: THREE.Sprite } | null = null;

  // ---- breakout ----
  private tess = generateTesseract4D(0.9);
  private tessEdges!: THREE.InstancedMesh;
  private tessNodes!: THREE.InstancedMesh;
  private tessAngle = 0;
  private tessGroup = new THREE.Group();
  private moments: THREE.Group[] = [];
  private momentMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, depthWrite: false });

  protected sky() {
    return { top: 0x5b8fd6, horizon: 0xf5dcae, bottom: 0x4f4330, fog: 0xf0dcc0, fogNear: 40, fogFar: 140, sun: 0xfff0d0, sunI: 2.4, amb: 0xd6e4ff, ambI: 0.95 };
  }

  protected startPose() {
    return { pos: START.clone(), yaw: 0 };
  }

  /** Co-op: friends see your W. */
  getW(): number {
    return this.w;
  }

  /** Co-op: a friend at a different W is only a faint ghost to you. */
  friendIsGhost(w: number): boolean {
    return Math.abs(w - this.w) > 0.3;
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    this.w = 0;
    this.things = [];
    this.chestThings = [];
    this.keyHeld = false;
    this.keyTaken = false;
    this.gateOpen = false;
    this.gateT = 0;
    this.sandalState = 'pedestal';
    this.sandalRight = false;
    this.sandalAnchor = 0;
    this.sandalPlaced = false;

    // The sky dome (made by the base class): we tint it as you slide along W
    for (const c of r.children) {
      const m = (c as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (m && (m as THREE.ShaderMaterial).uniforms?.uHorizon) {
        this.skyU = m.uniforms as unknown as { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color } };
        this.skyTop0.copy(this.skyU.uTop.value);
        this.skyHorizon0.copy(this.skyU.uHorizon.value);
        break;
      }
    }
    this.tint = new THREE.HemisphereLight(0xffffff, 0x000000, 0);
    r.add(this.tint);

    r.add(slab(110, 110, 0x9c8a66, 0).translateZ(-6));
    r.add(mountains(14, 100, 0x7b8798));
    this.buildCourtyard();
    this.buildCell();
    this.buildChests();
    this.buildGate();
    this.buildDecor();
    this.buildSandal();
    this.buildShrine();
    this.floors.push({ rect: [-11.7, 11.7, NORTH_Z + 0.3, 10.8], y: 0 });
    this.floors.push({ disc: [SHRINE.x, SHRINE.z, 2.5], y: 0.24 });

    // Spots
    CHEST_X.forEach((x, i) => {
      this.spots.push({
        pos: new THREE.Vector3(x, 0, CHEST_Z + 0.95),
        radius: 1.45,
        prompt: () => (this.lockIndex === 1 && !this.keyTaken && !this.present(this.chestThings[i]) ? 'REACH IN ALONG W' : null),
        use: () => this.reachIn(i),
      });
    });
    this.spots.push({
      pos: new THREE.Vector3(0, 0, GATE_Z + 1.1),
      radius: 2.3,
      prompt: () => (this.lockIndex === 1 && !this.gateOpen && (this.keyHeld || this.keyTaken) ? 'UNLOCK THE GATE WITH THE KEY' : null),
      use: () => this.unlockGate(),
    });
    this.spots.push({
      pos: PEDESTAL.clone().setZ(PEDESTAL.z + 0.9),
      radius: 1.7,
      prompt: () => (this.lockIndex === 2 && this.sandalState === 'pedestal' ? 'PICK UP THE LEFT SANDAL' : null),
      use: () => this.pickUpSandal(),
    });
    this.spots.push({
      pos: FOOTPRINT.clone(),
      radius: 1.8,
      prompt: () => (this.lockIndex === 2 && this.sandalState === 'carried' ? (this.sandalRight ? 'PUT THE RIGHT SANDAL ON THE FOOTPRINT' : 'TRY THE SANDAL ON THE FOOTPRINT') : null),
      use: () => this.placeSandal(),
    });
  }

  /** A thing that only exists for W in [w0, w1]. Collision rects only while it's there. */
  private addThing(name: string, group: THREE.Object3D, w0: number, w1: number, rects: [number, number, number, number][], color: string, top?: number): WThing {
    // Every thing gets its own materials (they fade on their own)
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material && !Array.isArray(m.material)) m.material = (m.material as THREE.Material).clone();
    });
    const t: WThing = { name, group, w0, w1, rects, color, alpha: 1 };
    this.things.push(t);
    for (const rect of rects) this.walls.push({ rect, top, on: () => this.present(t) });
    this.root.add(group);
    return t;
  }

  private buildCourtyard(): void {
    const r = this.root;
    // Paving
    const paving = new THREE.Mesh(new THREE.PlaneGeometry(23.4, 11 - NORTH_Z), new THREE.MeshStandardMaterial({ map: pavingTexture(), roughness: 0.9 }));
    paving.rotation.x = -Math.PI / 2;
    paving.position.set(0, 0.01, (11 + NORTH_Z) / 2);
    paving.receiveShadow = true;
    r.add(paving);
    const stone = mat(0xb39169);
    const dark = mat(0x8c6d4f);
    const wall = (x0: number, x1: number, z0: number, z1: number, h: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), stone);
      m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.12, 0.25, z1 - z0 + 0.12), dark);
      band.position.set((x0 + x1) / 2, h - 0.2, (z0 + z1) / 2);
      r.add(m, band);
    };
    // Outer walls (a low parapet behind where you start, so the camera can see over it)
    wall(-12.6, -11.9, NORTH_Z - 0.6, 11.6, 3.6);
    wall(11.9, 12.6, NORTH_Z - 0.6, 11.6, 3.6);
    wall(-12.6, 12.6, NORTH_Z - 0.6, NORTH_Z + 0.1, 3.6);
    wall(-12.6, 12.6, 11.0, 11.6, 1.1);
    this.walls.push({ rect: [-12.6, -11.9, NORTH_Z - 0.6, 11.6] });
    this.walls.push({ rect: [11.9, 12.6, NORTH_Z - 0.6, 11.6] });
    this.walls.push({ rect: [-12.6, 12.6, NORTH_Z - 0.6, NORTH_Z + 0.1] });
    this.walls.push({ rect: [-12.6, 12.6, 11.0, 11.6], top: 1.1 });
    // The inner wall, with the gate in the middle
    wall(-11.9, -GATE_HALF, GATE_Z - 0.35, GATE_Z + 0.35, 4.2);
    wall(GATE_HALF, 11.9, GATE_Z - 0.35, GATE_Z + 0.35, 4.2);
    this.walls.push({ rect: [-11.9, -GATE_HALF, GATE_Z - 0.35, GATE_Z + 0.35] });
    this.walls.push({ rect: [GATE_HALF, 11.9, GATE_Z - 0.35, GATE_Z + 0.35] });
    this.walls.push({ rect: [-GATE_HALF, GATE_HALF, GATE_Z - 0.3, GATE_Z + 0.3], on: () => !this.gateOpen });
    // Pillars along the sides
    for (const x of [-10.9, 10.9]) {
      for (const z of [8, 2.5, -4, -13, -19, -25]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 3.4, 10), stone);
        p.position.set(x, 1.7, z);
        p.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), dark);
        cap.position.set(x, 3.45, z);
        r.add(p, cap);
        this.walls.push({ rect: [x - 0.5, x + 0.5, z - 0.5, z + 0.5] });
      }
    }
    // A gopuram over the gate: stepped tiers and a golden kalasha
    const tiers: [number, number, number][] = [[6.4, 1.2, 1.8], [5.2, 1.1, 1.5], [4.0, 1.0, 1.25], [2.8, 0.9, 1.0]];
    let y = 4.2;
    tiers.forEach(([w, h, d], i) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 ? dark : stone);
      t.position.set(0, y + h / 2, GATE_Z);
      t.castShadow = true;
      r.add(t);
      y += h;
    });
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 12, 1, false, 0, Math.PI), mat(0xc2410c));
    vault.rotation.z = Math.PI / 2;
    vault.position.set(0, y, GATE_Z);
    const kalasha = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
    kalasha.position.set(0, y + 0.75, GATE_Z);
    r.add(vault, kalasha);
    this.gateSign = label('THE INNER GATE', '#fde68a', 3.0, 'locked: the key is in a chest');
    this.gateSign.position.set(0, 3.6, GATE_Z + 0.9);
    r.add(this.gateSign);
  }

  private buildCell(): void {
    const g = new THREE.Group();
    const stone = mat(0xa8835c);
    const band = mat(0x6d4c33);
    const h = 3.0;
    const t = 0.3;
    const s = CELL_HALF;
    const sides: [number, number, number, number][] = [
      [-s, s, -s - t / 2, -s + t / 2],
      [-s, s, s - t / 2, s + t / 2],
      [-s - t / 2, -s + t / 2, -s, s],
      [s - t / 2, s + t / 2, -s, s],
    ];
    const rects: [number, number, number, number][] = [];
    for (const [x0, x1, z0, z1] of sides) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), stone);
      m.position.set(CELL.x + (x0 + x1) / 2, h / 2, CELL.z + (z0 + z1) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.1, 0.3, z1 - z0 + 0.1), band);
      b.position.set(m.position.x, h - 0.15, m.position.z);
      g.add(m, b);
      rects.push([CELL.x + x0, CELL.x + x1, CELL.z + z0, CELL.z + z1]);
    }
    this.cellThing = this.addThing('CELL WALLS', g, CELL_W[0], CELL_W[1], rects, '#d6a36b', h);
    // Inside: a golden lotus on a little plinth (it's there at every W)
    this.lotus = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 12), mat(0x8c6d4f));
    plinth.position.y = 0.15;
    this.lotus.add(plinth);
    const petal = glowMat(0xfbbf24);
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6), petal);
      p.scale.set(0.5, 0.25, 1);
      const a = (i / 8) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.28, 0.5, Math.sin(a) * 0.28);
      p.rotation.y = -a + Math.PI / 2;
      p.rotation.x = -0.5;
      this.lotus.add(p);
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), glowMat(0xfff7d6));
    heart.position.y = 0.55;
    this.lotus.add(heart);
    this.lotus.position.copy(CELL);
    this.root.add(this.lotus);
    const sign = label('THE CELL WITH NO DOOR', '#fde68a', 3.2);
    sign.position.set(CELL.x, 4.0, CELL.z);
    this.root.add(sign);
  }

  private buildChests(): void {
    const wood = mat(0x7c4a24);
    const brass = mat(0xd4a017, { metalness: 0.5, roughness: 0.4 });
    CHEST_X.forEach((x, i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, CHEST_Z);
      // Four sides, a bottom and a lid: shut tight on all six sides
      const W = 1.3;
      const H = 0.85;
      const D = 0.9;
      const th = 0.08;
      const parts: [number, number, number, number, number, number][] = [
        [W, th, D, 0, th / 2, 0],
        [W, H, th, 0, H / 2, -D / 2 + th / 2],
        [W, H, th, 0, H / 2, D / 2 - th / 2],
        [th, H, D, -W / 2 + th / 2, H / 2, 0],
        [th, H, D, W / 2 - th / 2, H / 2, 0],
        [W + 0.08, 0.14, D + 0.08, 0, H + 0.07, 0],
      ];
      for (const [sx, sy, sz, px, py, pz] of parts) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wood);
        m.position.set(px, py, pz);
        m.castShadow = true;
        g.add(m);
      }
      for (const bx of [-0.4, 0.4]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, H + 0.2, D + 0.1), brass);
        strap.position.set(bx, (H + 0.2) / 2, 0);
        g.add(strap);
      }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.06), brass);
      lock.position.set(0, H - 0.12, D / 2 + 0.05);
      g.add(lock);
      const thing = this.addThing(`CHEST ${i + 1}`, g, CHEST_W[0], CHEST_W[1], [[x - W / 2, x + W / 2, CHEST_Z - D / 2, CHEST_Z + D / 2]], '#b7793f');
      this.chestThings.push(thing);
      // What is inside (there at every W, but hidden while the chest is there around it)
      const inside = new THREE.Group();
      inside.position.set(x, 0.12, CHEST_Z);
      if (i === 0) inside.add(elephantToy());
      else if (i === 1) inside.add(jasmine());
      this.root.add(inside);
    });
    this.keyMesh = goldenKey();
    this.keyMesh.position.set(CHEST_X[KEY_CHEST], 0.35, CHEST_Z);
    this.root.add(this.keyMesh);
    const sign = label('THREE SHUT CHESTS', '#fde68a', 3.0, 'one holds the key');
    sign.position.set(CHEST_X[1], 2.7, CHEST_Z - 0.4);
    this.root.add(sign);
  }

  private buildGate(): void {
    const wood = mat(0x5b3417);
    const brass = mat(0xd4a017, { metalness: 0.5, roughness: 0.4 });
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * GATE_HALF, 0, GATE_Z);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(GATE_HALF, 3.4, 0.16), wood);
      leaf.position.set(-side * (GATE_HALF / 2), 1.7, 0);
      leaf.castShadow = true;
      pivot.add(leaf);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), brass);
          stud.position.set(-side * (0.3 + c * 0.55), 0.6 + r * 0.75, 0.1);
          pivot.add(stud);
        }
      }
      this.gateLeaves.push(pivot);
      this.root.add(pivot);
    }
  }

  /** Things only at the ends of W: stone elephants toward −1, tall lamp towers toward +1. */
  private buildDecor(): void {
    for (const x of [-9.6, 9.6]) {
      const e = stoneElephant();
      e.position.set(x, 0, 4.5);
      e.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.addThing('ELEPHANTS', e, -1, -0.55, [[x - 1.0, x + 1.0, 3.7, 5.3]], '#22d3ee');
    }
    for (const [x, z] of [[-9.6, -5.8], [9.6, -5.8], [-9.4, -21.5], [9.4, -21.5]]) {
      const l = lampTower();
      l.position.set(x, 0, z);
      this.addThing('LAMP TOWERS', l, 0.55, 1, [[x - 0.5, x + 0.5, z - 0.5, z + 0.5]], '#e879f9');
    }
  }

  private buildSandal(): void {
    const r = this.root;
    // The pedestal with the LEFT sandal
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.6), mat(0x8c6d4f));
    ped.position.set(PEDESTAL.x, 0.5, PEDESTAL.z);
    ped.castShadow = true;
    r.add(ped);
    this.walls.push({ rect: [PEDESTAL.x - 0.65, PEDESTAL.x + 0.65, PEDESTAL.z - 0.8, PEDESTAL.z + 0.8], top: 1.0 });
    this.sandalBody = paduka();
    this.sandal.add(this.sandalBody);
    r.add(this.sandal);
    const left = label('LEFT', '#fde68a', 1.3);
    const right = label('RIGHT', '#86efac', 1.4);
    left.position.y = 0.95;
    right.position.y = 0.95;
    right.visible = false;
    this.sandal.add(left, right);
    this.sandalLabels = { left, right };
    const sign = label('THE LEFT SANDAL', '#fde68a', 2.8);
    sign.position.set(PEDESTAL.x, 3.0, PEDESTAL.z);
    r.add(sign);
    // The footprint stone: a RIGHT foot carved into it
    const slabM = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 2.2), mat(0x9a9188));
    slabM.position.set(FOOTPRINT.x, 0.08, FOOTPRINT.z);
    slabM.receiveShadow = true;
    r.add(slabM);
    const print = new THREE.Mesh(footGeometry(0.06), new THREE.MeshStandardMaterial({ color: 0x3f3a36, roughness: 1, side: THREE.DoubleSide }));
    print.scale.set(-1, 1, 1);
    print.position.set(FOOTPRINT.x, 0.12, FOOTPRINT.z);
    r.add(print);
    const sign2 = label('THE RIGHT FOOTPRINT', '#86efac', 2.8, 'only a right sandal fits');
    sign2.position.set(FOOTPRINT.x, 2.0, FOOTPRINT.z - 0.6);
    r.add(sign2);
  }

  private buildShrine(): void {
    const r = this.root;
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.24, 28), mat(0xb39169));
    dais.position.set(SHRINE.x, 0.12, SHRINE.z);
    dais.receiveShadow = true;
    r.add(dais);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 8, 48), glowMat(0xe879f9, 0.8));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(SHRINE.x, 0.27, SHRINE.z);
    r.add(ring);
    // The tesseract: 32 glowing edges and 16 corners, turning through W
    const edgeGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true);
    this.tessEdges = new THREE.InstancedMesh(edgeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), this.tess.edges.length);
    this.tessNodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.tess.vertices.length);
    this.tessGroup.add(this.tessEdges, this.tessNodes);
    this.tessGroup.position.set(SHRINE.x, 2.9, SHRINE.z);
    r.add(this.tessGroup);
    const sign = label('THE TESSERACT SHRINE', '#f0abfc', 3.2, 'hold SPACE here');
    sign.position.set(SHRINE.x, 5.3, SHRINE.z);
    r.add(sign);
    // "Many moments at once": golden yous, appearing round the shrine
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.05, 4, 10), this.momentMat);
      b.position.y = 0.88;
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), this.momentMat);
      hd.position.y = 1.68;
      g.add(b, hd);
      const a = (i / 6) * Math.PI * 2;
      g.position.set(SHRINE.x + Math.cos(a) * 3.4, 0, SHRINE.z + Math.sin(a) * 3.4);
      g.visible = false;
      this.moments.push(g);
      r.add(g);
    }
  }

  // ───────────── W ─────────────

  /** Is a thing solid at this W? */
  private inRange(t: WThing, w = this.w): boolean {
    return w >= t.w0 - 1e-6 && w <= t.w1 + 1e-6;
  }

  private present(t: WThing): boolean {
    return this.inRange(t);
  }

  /** Solid 1, a ghost just outside its W-range, nothing further away. */
  private alphaAt(t: WThing, w: number): number {
    if (this.inRange(t, w)) return 1;
    const d = w < t.w0 ? t.w0 - w : w - t.w1;
    return d < GHOST_W ? GHOST * (1 - d / GHOST_W) : 0;
  }

  /** Sliding to W = nw would make something appear right where you stand. */
  private wBlocked(nw: number): WThing | null {
    for (const t of this.things) {
      if (!this.inRange(t, nw) || this.inRange(t)) continue;
      for (const [x0, x1, z0, z1] of t.rects) {
        if (this.pos.x > x0 - 0.3 && this.pos.x < x1 + 0.3 && this.pos.z > z0 - 0.3 && this.pos.z < z1 + 0.3) return t;
      }
    }
    return null;
  }

  private slideW(dt: number, input: InputState): void {
    this.sliding = (this.held(input, 'KeyE') ? 1 : 0) - (this.held(input, 'KeyQ') ? 1 : 0);
    if (!this.sliding) return;
    const nw = THREE.MathUtils.clamp(this.w + this.sliding * W_RATE * dt, -1, 1);
    const hit = this.wBlocked(nw);
    if (hit) {
      if (this.elapsed - this.lastBlockToast > 2.2) {
        this.lastBlockToast = this.elapsed;
        this.ctx.notifyCenterToast(`CAN’T SLIDE HERE: THE ${hit.name} WOULD BE RIGHT WHERE YOU STAND · STEP AWAY FIRST`, 2.2);
      }
      return;
    }
    this.w = nw;
  }

  private setAlpha(g: THREE.Object3D, a: number): void {
    g.visible = a > 0.01;
    if (!g.visible) return;
    const solid = a >= 0.99;
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || Array.isArray(m)) return;
      if (m.transparent !== !solid) {
        m.transparent = !solid;
        m.needsUpdate = true;
      }
      m.opacity = a;
      m.depthWrite = solid;
      // Ghosts glow faintly in the colour of the way along W they are (their own glow comes back when solid)
      if (m.emissive) {
        if (m.userData.e0 === undefined) m.userData.e0 = m.emissive.getHex();
        m.emissive.setHex(solid ? (m.userData.e0 as number) : this.w > 0 ? 0x86198f : 0x0e7490);
      }
    });
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    const intro = humanForm(4)?.lockIntros[lock];
    if (intro) this.ctx.narrate([intro]);
    if (lock === 1) this.setCheckpoint(new THREE.Vector3(1.0, 0, 0.5), 0);
    else if (lock === 2) this.setCheckpoint(new THREE.Vector3(0, 0, GATE_Z - 3), 0);
    else if (lock === 3) this.setCheckpoint(new THREE.Vector3(0, 0, SHRINE.z + 5), 0);
  }

  private reachIn(i: number): void {
    if (this.lockIndex !== 1 || this.keyTaken) return;
    this.looked.add(i);
    if (i === KEY_CHEST) {
      this.takeKey(false);
      return;
    }
    this.ctx.audio.playPulse(330, 0.1, 'sine');
    this.ctx.notifyCenterToast(i === 0 ? 'ONLY A LITTLE CLAY ELEPHANT IN THIS ONE · TRY ANOTHER CHEST' : 'ONLY JASMINE FLOWERS IN THIS ONE · TRY ANOTHER CHEST', 2.2);
  }

  private takeKey(byFriend: boolean): void {
    if (this.keyTaken) return;
    this.keyTaken = true;
    this.keyHeld = !byFriend;
    this.keyFly = 0;
    this.keyFrom.copy(this.keyMesh.position);
    if (byFriend) {
      this.keyMesh.visible = false;
      this.ctx.notifyCenterToast('A FRIEND REACHED IN ALONG W AND TOOK THE KEY · TO THE GATE!', 2.2);
    } else {
      this.ctx.audio.playPulse(880, 0.2, 'triangle');
      this.ctx.notifyCenterToast('✦ YOU REACHED IN ALONG W AND TOOK THE KEY · THE CHEST NEVER OPENED ✦', 2.6);
    }
  }

  private unlockGate(byFriend = false): void {
    if (this.gateOpen) return;
    if (!byFriend && this.lockIndex === 1 && !(this.keyHeld || this.keyTaken)) return;
    this.gateOpen = true;
    this.keyHeld = false;
    this.keyMesh.visible = false;
    if (!byFriend) this.solve(1);
  }

  private pickUpSandal(): void {
    if (this.lockIndex !== 2 || this.sandalState !== 'pedestal') return;
    this.sandalState = 'carried';
    this.sandalRight = false;
    this.sandalAnchor = 0;
    this.sandalTurn = 0;
    this.ctx.audio.playPulse(523, 0.12, 'triangle');
  }

  private placeSandal(): void {
    if (this.lockIndex !== 2 || this.sandalState !== 'carried') return;
    if (this.sandalRight) {
      this.sandalState = 'placed';
      this.sandalPlaced = true;
      this.solve(2);
      return;
    }
    this.ctx.audio.playErrorThud();
    this.ctx.notifyCenterToast(
      this.sandalTurn > 0.08 ? 'IT’S ONLY PART-WAY TURNED THROUGH W · SLIDE ON, ALL THE WAY TO THE OTHER END' : 'IT’S STILL A LEFT SANDAL · SLIDE ALL THE WAY ALONG W AND BACK',
      2.6
    );
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.slideW(dt, input);
    this.updateTint();
    for (const th of this.things) {
      const a = this.alphaAt(th, this.w);
      if (Math.abs(a - th.alpha) > 0.004 || (a > 0 && !th.group.visible)) this.setAlpha(th.group, a);
      th.alpha = a;
    }
    this.animate(dt, t);
    this.updateSandal();

    let prompt: string | undefined;
    let warp = this.sliding ? 0.12 : 0;
    let strain = this.sliding ? 0.25 : 0;
    const spot = this.spotInReach();
    const cellWallsThere = this.present(this.cellThing);
    const inCell = Math.abs(this.pos.x - CELL.x) < CELL_HALF && Math.abs(this.pos.z - CELL.z) < CELL_HALF;
    const chestsThere = this.chestThings.some((c) => this.present(c));
    let line2 = '';

    // Shut in the cell (its walls are back): lift the camera to look down over them
    if (inCell && cellWallsThere) {
      this.camPitch += (1.05 - this.camPitch) * Math.min(1, dt * 3);
      this.raisedCam = true;
    } else if (this.raisedCam) {
      this.camPitch += (0.32 - this.camPitch) * Math.min(1, dt * 3);
      if (Math.abs(this.camPitch - 0.32) < 0.01) this.raisedCam = false;
    }

    if (this.lockIndex === 0) {
      line2 = `THE CELL’S WALLS: ONLY FROM W −1 TO +${CELL_W[1].toFixed(1)}`;
      if (inCell && Math.hypot(this.pos.x - CELL.x, this.pos.z - CELL.z) < 1.0) this.solve(0);
      else if (inCell) prompt = 'YOU’RE IN! WALK TO THE GOLDEN LOTUS';
      else if (Math.hypot(this.pos.x - CELL.x, this.pos.z - CELL.z) < 6) {
        prompt = cellWallsThere
          ? this.w < -0.15
            ? 'THE WALLS ARE STILL SOLID THIS WAY · SLIDE THE OTHER WAY ALONG W (HOLD E)'
            : 'THE CELL HAS NO DOOR · HOLD E TO SLIDE ALONG W, AND WATCH ITS WALLS'
          : 'THE WALLS AREN’T THERE AT THIS W! WALK IN, TO THE GOLDEN LOTUS';
      } else prompt = 'GO TO THE CELL WITH NO DOOR';
    } else if (this.lockIndex === 1) {
      line2 = `THE CHESTS: ONLY FROM W ${CHEST_W[0].toFixed(1).replace('-', '−')} TO +1`;
      const atGate = Math.hypot(this.pos.x, this.pos.z - (GATE_Z + 1.1)) < 2.6;
      if (inCell && cellWallsThere) prompt = 'YOU’RE SHUT IN THE CELL! SLIDE ALONG W (HOLD E) TO STEP OUT';
      else if (spot) prompt = undefined;
      else if (this.keyHeld || this.keyTaken) prompt = 'TAKE THE KEY TO THE INNER GATE';
      else if (atGate) prompt = 'THE GATE IS LOCKED · THE KEY IS IN ONE OF THE THREE CHESTS';
      else if (Math.abs(this.pos.x - CHEST_X[1]) < 5 && Math.abs(this.pos.z - CHEST_Z) < 4.5)
        prompt = chestsThere ? 'ALL SHUT TIGHT · HOLD Q TO SLIDE ALONG W, UNTIL YOU CAN SEE INSIDE' : 'THEIR INSIDES ARE OPEN AT THIS W! STAND BY A CHEST AND REACH IN (SPACE)';
      else prompt = 'GO TO THE THREE SHUT CHESTS';
    } else if (this.lockIndex === 2) {
      line2 =
        this.sandalState !== 'carried' ? 'THE SANDAL: LEFT' : this.sandalRight ? 'THE SANDAL: RIGHT!' : this.sandalAnchor === 0 ? 'THE SANDAL: LEFT · TAKE IT TO AN END OF W' : `THE SANDAL: TURNING THROUGH W · ${Math.round(this.sandalTurn * 100)}%`;
      if (spot) prompt = undefined;
      else if (this.sandalState === 'pedestal') prompt = 'PICK UP THE LEFT SANDAL FROM ITS STONE';
      else if (this.sandalState === 'carried') {
        if (this.sandalRight) prompt = 'IT’S A RIGHT SANDAL NOW! PUT IT ON THE FOOTPRINT (SPACE)';
        else if (this.sandalAnchor === 0) prompt = 'SLIDE ALL THE WAY ALONG W, TO ONE END: HOLD E (OR Q)';
        else {
          const key = this.sandalAnchor > 0 ? 'Q' : 'E';
          prompt =
            this.sandalTurn < 0.04
              ? `AT THE END OF W! NOW SLIDE ALL THE WAY BACK, TO THE OTHER END: HOLD ${key}`
              : `THE SANDAL IS TURNING THROUGH W… KEEP HOLDING ${key} · ${Math.round(this.sandalTurn * 100)}%`;
        }
      }
      if (this.sandalState === 'carried') warp = Math.max(warp, Math.sin(this.sandalTurn * Math.PI) * 0.25);
    } else if (this.lockIndex === 3) {
      const k = this.holdToFinish(dt, input, SHRINE, 3.3, 2.5, 3);
      warp = Math.max(warp, k * 0.8);
      strain = Math.max(strain, k * 0.5);
      this.momentMat.opacity = smooth(k) * 0.55;
      this.moments.forEach((m, i) => {
        m.visible = k > i / 7;
        m.rotation.y = -((i / 6) * Math.PI * 2) + Math.PI / 2;
      });
      this.tessAngle += dt * k * 3;
      line2 = 'MANY MOMENTS AT ONCE';
      prompt = this.near(SHRINE, 3.3) ? (k > 0.02 ? `MANY MOMENTS AT ONCE… ${Math.round(k * 100)}%` : 'HOLD SPACE AT THE SHRINE') : 'GO TO THE TESSERACT SHRINE, BEYOND THE GATE';
    }

    const sign = this.w >= 0 ? '+' : '−';
    const metric = `YOUR W ${sign}${Math.abs(this.w).toFixed(2)} · −1 ◀ Q ${wBar(this.w)} E ▶ +1${line2 ? `\n${line2}` : ''}`;
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp };
  }

  private updateTint(): void {
    const a = Math.abs(this.w);
    const col = this.w >= 0 ? MAGENTA : CYAN;
    this.tint.color.copy(col);
    this.tint.groundColor.copy(col).multiplyScalar(0.4);
    this.tint.intensity = a * 1.1;
    const fog = this.ctx.scene.fog as THREE.Fog | null;
    if (fog) fog.color.copy(FOG).lerp(col, a * 0.35);
    if (this.skyU) {
      this.skyU.uHorizon.value.copy(this.skyHorizon0).lerp(col, a * 0.45);
      this.skyU.uTop.value.copy(this.skyTop0).lerp(col, a * 0.3);
    }
  }

  /** III: the carried sandal turns through W as you take it from one end of W to the other. */
  private updateSandal(): void {
    if (this.sandalState !== 'carried' || this.sandalRight) return;
    if (this.sandalAnchor === 0) {
      if (this.w >= END_W) this.sandalAnchor = 1;
      else if (this.w <= -END_W) this.sandalAnchor = -1;
      this.sandalTurn = 0;
      return;
    }
    this.sandalTurn = this.sandalAnchor > 0 ? clamp01((END_W - this.w) / (2 * END_W)) : clamp01((this.w + END_W) / (2 * END_W));
    if (this.sandalTurn >= 1) {
      this.sandalRight = true;
      this.ctx.audio.playPulse(988, 0.2, 'triangle');
      this.ctx.notifyCenterToast('✦ IT TURNED THROUGH W… IT’S A RIGHT SANDAL NOW! ✦', 2.4);
    }
  }

  private animate(dt: number, t: number): void {
    // The lotus inside the cell
    this.lotus.rotation.y = t * 0.4;
    // The key: in its chest, flying to you, above your head, or gone
    if (this.keyTaken && this.keyHeld) {
      this.keyFly = Math.min(1, this.keyFly + dt / 0.7);
      const above = new THREE.Vector3(this.pos.x, this.pos.y + 2.3, this.pos.z);
      const k = smooth(this.keyFly);
      this.keyMesh.position.lerpVectors(this.keyFrom, above, k);
      this.keyMesh.position.y += Math.sin(k * Math.PI) * 1.2;
      this.keyMesh.rotation.y = t * 2;
      this.keyMesh.visible = true;
    } else if (!this.keyTaken) {
      this.keyMesh.rotation.y = t * 0.8;
    } else {
      this.keyMesh.visible = false;
    }
    // The gate swings open (north, into the inner court)
    if (this.gateOpen) this.gateT = Math.min(1, this.gateT + dt / 1.4);
    const g = smooth(this.gateT);
    this.gateLeaves.forEach((p, i) => (p.rotation.y = (i === 0 ? 1 : -1) * g * 1.75));
    this.gateSign.visible = !this.gateOpen;

    // The sandal: on its pedestal, carried above your head (turned to face the camera), or on the footprint
    const turn = this.sandalRight ? 1 : this.sandalTurn;
    const sx = Math.cos(Math.PI * turn);
    if (this.sandalState === 'pedestal') {
      this.sandal.position.set(PEDESTAL.x, 1.02, PEDESTAL.z);
      this.sandal.rotation.set(0, 0, 0);
      this.sandalBody.scale.set(1, 1, 1);
    } else if (this.sandalState === 'carried') {
      this.sandal.position.set(this.pos.x, this.pos.y + 2.25 + Math.sin(t * 2) * 0.05, this.pos.z);
      this.sandal.rotation.set(0, this.camYaw, 0);
      this.sandalBody.rotation.x = 1.0;
      // (Edge-on, halfway through W, you only see a sliver of it)
      this.sandalBody.scale.set(Math.abs(sx) < 0.06 ? 0.06 * Math.sign(sx || 1) : sx, 1, 1);
    } else {
      this.sandal.position.set(FOOTPRINT.x, 0.14, FOOTPRINT.z);
      this.sandal.rotation.set(0, 0, 0);
      this.sandalBody.rotation.x = 0;
      this.sandalBody.scale.set(-1, 1, 1);
    }
    if (this.sandalState !== 'carried') this.sandalBody.rotation.x = 0;
    if (this.sandalLabels) {
      this.sandalLabels.left.visible = this.sandalState !== 'placed' && sx > 0.35;
      this.sandalLabels.right.visible = this.sandalState === 'carried' && sx < -0.35;
    }
    // The tesseract turning through W
    this.tessAngle += dt * 0.5;
    this.drawTesseract();
  }

  private drawTesseract(): void {
    const a = this.tessAngle;
    const pts = this.tess.vertices.map((v) => {
      let p = rotate4D(v, 'XW', a);
      p = rotate4D(p, 'YZ', a * 0.55);
      p = rotate4D(p, 'ZW', a * 0.3);
      const q = project4DTo3D(p, 3.0);
      return { v: new THREE.Vector3(q.x, q.y, q.z).multiplyScalar(0.85), w: p.w };
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const d = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const col = new THREE.Color();
    this.tess.edges.forEach(([i, j], n) => {
      const A = pts[i].v;
      const B = pts[j].v;
      d.subVectors(B, A);
      const len = d.length();
      q.setFromUnitVectors(up, d.normalize());
      mid.addVectors(A, B).multiplyScalar(0.5);
      sc.set(1, len, 1);
      m.compose(mid, q, sc);
      this.tessEdges.setMatrixAt(n, m);
      col.copy(CYAN).lerp(MAGENTA, clamp01(((pts[i].w + pts[j].w) / 2 + 0.9) / 1.8));
      this.tessEdges.setColorAt(n, col);
    });
    pts.forEach((p, n) => {
      m.makeTranslation(p.v.x, p.v.y, p.v.z);
      this.tessNodes.setMatrixAt(n, m);
      col.copy(CYAN).lerp(MAGENTA, clamp01((p.w + 0.9) / 1.8));
      this.tessNodes.setColorAt(n, col);
    });
    this.tessEdges.instanceMatrix.needsUpdate = true;
    this.tessNodes.instanceMatrix.needsUpdate = true;
    if (this.tessEdges.instanceColor) this.tessEdges.instanceColor.needsUpdate = true;
    if (this.tessNodes.instanceColor) this.tessNodes.instanceColor.needsUpdate = true;
  }

  // ───────────── the HUD and the rest ─────────────

  protected objective(): THREE.Vector3 | null {
    let p: THREE.Vector3 | null = null;
    switch (this.lockIndex) {
      case 0:
        p = this.present(this.cellThing) ? new THREE.Vector3(CELL.x, 0, CELL.z + CELL_HALF + 1.4) : CELL.clone();
        break;
      case 1:
        p = this.keyHeld || this.keyTaken ? new THREE.Vector3(0, 0, GATE_Z + 1.6) : new THREE.Vector3(CHEST_X[1], 0, CHEST_Z + 2.4);
        break;
      case 2:
        p = this.sandalState === 'pedestal' ? PEDESTAL.clone().setZ(PEDESTAL.z + 1.4) : this.sandalRight ? FOOTPRINT.clone() : null;
        break;
      default:
        p = SHRINE.clone().setZ(SHRINE.z + 1.6);
    }
    if (p && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1.3) return null;
    return p;
  }

  protected hints(): string[] {
    return [
      'Walk up to the cell with no door and HOLD E. Watch its walls fade away as your W goes past +0.3 (the world turns pink). Then walk straight in to the golden lotus.',
      'Go to the three chests and HOLD Q until your W is below −0.4 (the world turns blue): the chests fade and you can see inside. Stand by the chest with the golden key and press SPACE. Then take the key to the inner gate and press SPACE.',
      'Pick up the left sandal (SPACE). Hold E until your W is all the way at +1, then hold Q all the way down to −1. Watch it turn through W and come back as a RIGHT sandal. Then put it on the footprint (SPACE).',
      'Walk up onto the round shrine with the turning tesseract and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.w = 0;
    if (this.lockIndex === 1) {
      if (!this.keyTaken) this.keyHeld = false;
      this.w = 0;
    }
    if (this.lockIndex === 2 && this.sandalState === 'carried') {
      this.sandalState = 'pedestal';
      this.sandalRight = false;
      this.sandalAnchor = 0;
      this.sandalTurn = 0;
      this.w = 0;
    }
    if (this.lockIndex === 3) this.holdT = 0;
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'key',
        kind: 'max',
        get: () => (this.keyTaken ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.keyTaken) this.takeKey(true);
        },
      },
      {
        key: 'gate',
        kind: 'max',
        get: () => (this.gateOpen ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0) this.unlockGate(true);
        },
      },
      {
        key: 'sandal',
        kind: 'max',
        get: () => (this.sandalPlaced ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.sandalPlaced) {
            this.sandalPlaced = true;
            this.sandalState = 'placed';
            this.sandalRight = true;
          }
        },
      },
    ];
  }

  teamPart(): string | null {
    const lead = this.team.rank === 0;
    if (this.lockIndex === 0) return 'Slide along W (Q / E) until the cell’s walls fade, then walk in to the lotus. Everyone has their own W!';
    if (this.lockIndex === 1)
      return lead
        ? 'Slide along W until you can see inside the chests, and reach in for the key (SPACE).'
        : 'Slide along W and look inside the chests: tell your friend which one has the key. Then meet at the gate.';
    if (this.lockIndex === 2)
      return lead
        ? 'Carry the left sandal from one end of W to the other, then put it on the footprint.'
        : 'Watch the sandal turn through W (you can carry it too, from the stone).';
    return null;
  }

  // ───────────── the view from 5D: where everything is along W ─────────────

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    const x0 = 86;
    const x1 = w - 12;
    const X = (ww: number) => x0 + ((ww + 1) / 2) * (x1 - x0);
    c.font = 'bold 10px "JetBrains Mono", monospace';
    // The W axis, cyan to magenta
    const grad = c.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(0.5, '#e2e8f0');
    grad.addColorStop(1, '#e879f9');
    c.fillStyle = grad;
    c.fillRect(x0, 18, x1 - x0, 3);
    c.fillStyle = '#67e8f9';
    c.fillText('W −1', x0 - 2, 13);
    c.fillStyle = '#f0abfc';
    c.fillText('+1', x1 - 14, 13);
    c.fillStyle = '#cbd5e1';
    c.fillText('0', X(0) - 3, 13);
    // One row per kind of thing: a bar where it exists along W
    const rows: { name: string; w0: number; w1: number; color: string; lock: number }[] = [
      { name: 'CELL WALLS', w0: CELL_W[0], w1: CELL_W[1], color: '#d6a36b', lock: 0 },
      { name: 'CHESTS', w0: CHEST_W[0], w1: CHEST_W[1], color: '#b7793f', lock: 1 },
      { name: 'ELEPHANTS', w0: -1, w1: -0.55, color: '#22d3ee', lock: -1 },
      { name: 'LAMP TOWERS', w0: 0.55, w1: 1, color: '#e879f9', lock: -1 },
      { name: 'GATE, LOTUS…', w0: -1, w1: 1, color: '#94a3b8', lock: -1 },
    ];
    const rowY = (i: number) => 36 + i * 19;
    rows.forEach((r, i) => {
      const y = rowY(i);
      const hot = r.lock === this.lockIndex;
      c.fillStyle = hot ? '#fde68a' : '#94a3b8';
      c.fillText(r.name, 6, y + 4);
      // The ghost fringe just past each end
      c.fillStyle = r.color + '40';
      c.fillRect(X(Math.max(-1, r.w0 - GHOST_W)), y - 4, X(Math.min(1, r.w1 + GHOST_W)) - X(Math.max(-1, r.w0 - GHOST_W)), 8);
      c.fillStyle = r.color;
      c.fillRect(X(r.w0), y - 4, X(r.w1) - X(r.w0), 8);
      if (hot) {
        c.strokeStyle = '#fde68a';
        c.lineWidth = 1.5;
        c.strokeRect(X(r.w0) - 1, y - 5, X(r.w1) - X(r.w0) + 2, 10);
      }
    });
    // The sandal: turning through W as you carry it
    const sy = rowY(rows.length);
    if (this.lockIndex === 2) {
      c.fillStyle = '#fde68a';
      c.fillText('SANDAL', 6, sy + 4);
      const sx = this.sandalRight ? -1 : this.sandalState === 'carried' ? Math.cos(Math.PI * this.sandalTurn) : 1;
      c.save();
      c.translate(X(this.sandalState === 'carried' ? this.w : 0.0), sy);
      c.scale(sx || 0.05, 1);
      c.fillStyle = this.sandalRight ? '#86efac' : '#fbbf24';
      c.beginPath();
      c.ellipse(0, 2, 5, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(4, -6, 3, 0, Math.PI * 2); // the big toe (on the right for a left foot)
      c.fill();
      c.restore();
      c.fillStyle = this.sandalRight ? '#86efac' : '#fbbf24';
      c.fillText(this.sandalRight ? 'RIGHT' : Math.abs(sx) < 0.35 ? 'EDGE-ON' : 'LEFT', x1 - 44, sy + 4);
    } else if (this.lockIndex === 3) {
      // A little turning tesseract
      const cx = (x0 + x1) / 2;
      const a = this.tessAngle;
      const P = this.tess.vertices.map((v) => {
        let p = rotate4D(v, 'XW', a);
        p = rotate4D(p, 'YZ', a * 0.55);
        const q = project4DTo3D(p, 3.0);
        return [cx + q.x * 9, sy + q.y * 9 - 2] as [number, number];
      });
      c.strokeStyle = 'rgba(240,171,252,0.8)';
      c.lineWidth = 1;
      for (const [i, j] of this.tess.edges) {
        c.beginPath();
        c.moveTo(P[i][0], P[i][1]);
        c.lineTo(P[j][0], P[j][1]);
        c.stroke();
      }
    }
    // You, and your friends, along W
    const yx = X(this.w);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(yx, 24);
    c.lineTo(yx, h - 10);
    c.stroke();
    c.beginPath();
    c.moveTo(yx - 5, 24);
    c.lineTo(yx + 5, 24);
    c.lineTo(yx, 31);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.fillText('YOU', Math.min(x1 - 20, Math.max(x0, yx - 9)), h - 1);
    for (const f of this.friends) {
      c.beginPath();
      c.arc(X(THREE.MathUtils.clamp(f.w, -1, 1)), h - 14, 4, 0, Math.PI * 2);
      c.fillStyle = f.color ?? '#7cf5c8';
      c.fill();
    }
    void t;
    const captions = [
      'From 5D you see every W at once. The cell’s walls only reach part of the way along W: past their end, there is no wall.',
      'The chests only exist for part of W. Slide past their end, and the key just lies there in the open.',
      'Carried from one end of W to the other, the sandal turns through a direction 3D can’t point to, and comes back as its mirror.',
      'Every slice of W is one moment of the temple. Next: many moments at once. That is time.',
    ];
    return { title: 'THE VIEW FROM 5D', tag: 'WHERE THINGS ARE ALONG W', caption: captions[Math.min(captions.length - 1, this.lockIndex)] };
  }
}

function wBar(w: number): string {
  const n = 13;
  const i = Math.round(((w + 1) / 2) * (n - 1));
  let s = '';
  for (let k = 0; k < n; k++) s += k === i ? '●' : '━';
  return s;
}

/** A LEFT foot's outline (toes toward −z, big toe on the +x side), as a flat shape lying on the ground. */
function footShape(): THREE.Shape {
  const L = 1.05;
  const pts: [number, number][] = [
    [0, 0], [0.13, 0.04], [0.15, 0.18], [0.1, 0.38], [0.13, 0.55], [0.21, 0.7], [0.22, 0.84], [0.18, 0.96], [0.09, 1.0],
    [0.0, 0.97], [-0.08, 0.93], [-0.15, 0.86], [-0.19, 0.76], [-0.18, 0.55], [-0.16, 0.3], [-0.13, 0.1], [-0.07, 0.01],
  ];
  const s = new THREE.Shape();
  s.moveTo(pts[0][0] * L, (pts[0][1] - 0.5) * L);
  s.splineThru(pts.slice(1).map(([x, y]) => new THREE.Vector2(x * L, (y - 0.5) * L)));
  s.closePath();
  return s;
}

function footGeometry(depth: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(footShape(), { depth, bevelEnabled: false, curveSegments: 24 });
  // Lie it flat: the shape's +y (toes) → −z, its depth → up
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A wooden paduka (temple sandal) for a LEFT foot, with a golden toe-knob. */
function paduka(): THREE.Group {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(footGeometry(0.1), mat(0x8b5a2b));
  sole.castShadow = true;
  g.add(sole);
  const rim = new THREE.Mesh(footGeometry(0.03), mat(0xd97706));
  rim.scale.set(0.86, 1, 0.86);
  rim.position.y = 0.1;
  g.add(rim);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
  post.position.set(0.07, 0.19, -0.33);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
  knob.position.set(0.07, 0.3, -0.33);
  g.add(post, knob);
  return g;
}

function goldenKey(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 20), gold);
  ring.position.x = -0.22;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.07;
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.04), gold);
  t1.position.set(0.2, -0.07, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.04), gold);
  t2.position.set(0.12, -0.06, 0);
  g.add(ring, shaft, t1, t2);
  g.scale.setScalar(1.8);
  return g;
}

function elephantToy(): THREE.Group {
  const g = new THREE.Group();
  const clay = mat(0xb45309);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), clay);
  body.scale.set(1.3, 0.9, 0.9);
  body.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), clay);
  head.position.set(0.3, 0.38, 0);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.22, 6), clay);
  trunk.position.set(0.4, 0.25, 0);
  g.add(body, head, trunk);
  for (const [x, z] of [[-0.15, -0.1], [-0.15, 0.1], [0.15, -0.1], [0.15, 0.1]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 6), clay);
    leg.position.set(x, 0.09, z);
    g.add(leg);
  }
  return g;
}

function jasmine(): THREE.Group {
  const g = new THREE.Group();
  const white = mat(0xf8fafc);
  const green = mat(0x15803d);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), i % 3 ? white : green);
    f.position.set(Math.cos(a) * 0.32, 0.1, Math.sin(a) * 0.22);
    g.add(f);
  }
  return g;
}

function stoneElephant(): THREE.Group {
  const g = new THREE.Group();
  const s = mat(0x8a8f96);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.95), s);
  body.position.y = 1.25;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.8), s);
  head.position.set(1.0, 1.5, 0);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.1, 8), s);
  trunk.position.set(1.4, 0.95, 0);
  const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 1.3), s);
  ear.position.set(0.8, 1.55, 0);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 1.4), mat(0x6b7280));
  plinth.position.y = 0.1;
  g.add(body, head, trunk, ear, plinth);
  for (const [x, z] of [[-0.55, -0.3], [-0.55, 0.3], [0.5, -0.3], [0.5, 0.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.75, 8), s);
    leg.position.set(x, 0.55, z);
    g.add(leg);
  }
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

function lampTower(): THREE.Group {
  const g = new THREE.Group();
  const brass = mat(0xc08a2e, { metalness: 0.5, roughness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.6, 8), brass);
  pole.position.y = 1.8;
  g.add(pole);
  for (let i = 0; i < 5; i++) {
    const r = 0.55 - i * 0.08;
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.06, 12), brass);
    tier.position.y = 0.9 + i * 0.62;
    g.add(tier);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa53d, emissiveIntensity: 1.5 }));
      fl.position.set(Math.cos(a) * r * 0.9, tier.position.y + 0.09, Math.sin(a) * r * 0.9);
      g.add(fl);
    }
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.3, 10), brass);
  base.position.y = 0.15;
  g.add(base);
  return g;
}

function pavingTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#cdb48a';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const v = 190 + ((x * 37 + y * 53) % 24);
      g.fillStyle = `rgb(${v + 15}, ${v - 5}, ${v - 45})`;
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 8.5);
  t.anisotropy = 4;
  return t;
}

/** A solid, readable floating label (faces the camera; fades when you come close). */
function label(text: string, color = '#fde68a', width = 2.4, sub?: string): THREE.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = sub ? 168 : 116;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(20,14,10,0.92)';
  g.beginPath();
  g.roundRect(6, 6, 500, cv.height - 12, 26);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 50px "Space Grotesk", sans-serif';
  g.fillText(text, 256, sub ? 58 : cv.height / 2, 476);
  if (sub) {
    g.fillStyle = '#f5e6c8';
    g.font = '32px "Space Grotesk", sans-serif';
    g.fillText(sub, 256, 120, 476);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const sp = new THREE.Sprite(m);
  sp.scale.set(width, (width * cv.height) / 512, 1);
  sp.renderOrder = 20;
  const cam = new THREE.Vector3();
  const here = new THREE.Vector3();
  sp.onBeforeRender = (_r, _s, camera) => {
    camera.getWorldPosition(cam);
    sp.getWorldPosition(here);
    m.opacity = Math.max(0, Math.min(1, (cam.distanceTo(here) - width * 1.2) / (width * 1.0)));
  };
  return sp;
}

