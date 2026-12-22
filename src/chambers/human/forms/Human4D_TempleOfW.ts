import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { DRUM, EAR, Ear, HEARD, QUIET, earDistance, type EarEvent } from '../../../core/FourDirections';
import { isMyPart, partColourHex, partName } from '../../../core/TeamParts';
import { ClapWaves } from '../four/ClapWaves';
import { CornersApart } from '../four/CornersApart';
import { GateEar } from '../four/GateEar';
import { PRINT_SIZE, SandalTurner, WHEEL_NAMES, WHEELS } from '../four/SandalTurner';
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
 *  II   The clap that will not end: in an even number of directions every wave leaves a tail. The inner gate opens
 *       to three clean claps (SPACE), each made after the last has died away. Its ear moves along W, and distance
 *       along W counts too.
 *  III  Left sandal, right sandal: three wheels turn the sandal flat, over, and through W. Turning it over gives the
 *       right outline upside down; only half a turn through W makes it a right sandal.
 *  BREAKOUT  Hold SPACE at the tesseract shrine: every corner becomes two, along a fifth direction.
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
const GATE_Z = -8;
const GATE_HALF = 1.7;
// III
const FOOTPRINT = new THREE.Vector3(0, 0, -17);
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
  private tint!: THREE.HemisphereLight;
  private skyU: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color } } | null = null;
  private skyTop0 = new THREE.Color();
  private skyHorizon0 = new THREE.Color();
  private lastBlockToast = -99;

  // ---- I ----
  private lotus!: THREE.Group;

  // ---- II ----
  /** The gate's tower stands between you and the camera once you are through: then it is cut away. */
  private tower!: THREE.Group;
  private ear = new Ear();
  private waves = new ClapWaves();
  private gateEar = new GateEar();
  private drumSkin!: THREE.Mesh;
  /** Shared: each player's last clap [how many so far, x, z, w], and how often the drum has beaten. */
  private claps = [0, 1, 2].map(() => [0, 0, 0, 0]);
  private drumBeats = 0;
  private spoiled = 0;
  private gateOpen = false;
  private gateT = 0;
  private gateLeaves: THREE.Group[] = [];
  private gateSign!: THREE.Sprite;
  /** The camera was lifted to look down into the cell (you were shut in it). */
  private raisedCam = false;

  // ---- III ----
  private turner!: SandalTurner;
  private footSign!: THREE.Object3D;
  private toldUpsideDown = false;

  // ---- breakout ----
  private cube = new CornersApart(1.7);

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
    this.gateOpen = false;
    this.gateT = 0;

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
    this.buildEar();
    this.buildGate();
    this.buildDecor();
    this.buildSandal();
    this.buildShrine();
    this.floors.push({ rect: [-11.7, 11.7, NORTH_Z + 0.3, 10.8], y: 0 });
    this.floors.push({ disc: [SHRINE.x, SHRINE.z, 2.5], y: 0.24 });

    // Spots
    WHEELS.forEach(([x, z], i) => {
      this.spots.push({
        pos: new THREE.Vector3(FOOTPRINT.x + x, 0, FOOTPRINT.z + z + 0.8),
        radius: 1.5,
        prompt: () => (this.lockIndex === 2 && !this.turner.moving && isMyPart(i, this.team) ? `QUARTER TURN · ${WHEEL_NAMES[i]}` : null),
        use: () => this.turnSandal(i),
      });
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
    const tower = (this.tower = new THREE.Group());
    r.add(tower);
    tiers.forEach(([w, h, d], i) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 ? dark : stone);
      t.position.set(0, y + h / 2, GATE_Z);
      t.castShadow = true;
      tower.add(t);
      y += h;
    });
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 12, 1, false, 0, Math.PI), mat(0xc2410c));
    vault.rotation.z = Math.PI / 2;
    vault.position.set(0, y, GATE_Z);
    const kalasha = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
    kalasha.position.set(0, y + 0.75, GATE_Z);
    tower.add(vault, kalasha);
    this.gateSign = label('THE GATE THAT LISTENS', '#fde68a', 3.0, 'three clean claps');
    this.gateSign.position.set(0, 4.9, GATE_Z + 2);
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

  private buildEar(): void {
    this.ear = new Ear();
    this.claps.forEach((c) => c.fill(0));
    this.drumBeats = 0;
    this.spoiled = 0;
    this.waves = new ClapWaves();
    this.gateEar = new GateEar();
    this.gateEar.group.position.set(0, 2.9, GATE_Z + 0.55);
    // The drum of the last round: only there near its own W
    const drum = new THREE.Group();
    drum.position.set(DRUM.x, 0, DRUM.z);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 1.3, 24), mat(0x8a3b1e));
    barrel.position.y = 0.65;
    barrel.castShadow = true;
    this.drumSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 24), mat(0xf3e3c3));
    this.drumSkin.position.y = 1.33;
    drum.add(barrel, this.drumSkin);
    this.addThing('TEMPLE DRUM', drum, 0.2, 1, [[DRUM.x - 0.75, DRUM.x + 0.75, DRUM.z - 0.75, DRUM.z + 0.75]], '#c2603a', 1.4);
    this.root.add(this.waves.group, this.gateEar.group);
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
    this.toldUpsideDown = false;
    this.turner = new SandalTurner(paduka());
    this.turner.group.position.copy(FOOTPRINT);
    r.add(this.turner.group);
    WHEELS.forEach(([x, z], i) => {
      const wx = FOOTPRINT.x + x, wz = FOOTPRINT.z + z;
      this.walls.push({ rect: [wx - 0.4, wx + 0.4, wz - 0.4, wz + 0.4], top: 1.7 });
      const sign = label(WHEEL_NAMES[i], i === 2 ? '#f0abfc' : '#fde68a', 1.7);
      sign.position.set(wx, 2.25, wz);
      r.add(sign);
    });
    // The footprint stone: a RIGHT foot carved into it
    const slabM = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 3.2), mat(0x9a9188));
    slabM.position.set(FOOTPRINT.x, 0.08, FOOTPRINT.z);
    slabM.receiveShadow = true;
    r.add(slabM);
    const print = new THREE.Mesh(footGeometry(0.03), new THREE.MeshStandardMaterial({ color: 0x3f3a36, roughness: 1, side: THREE.DoubleSide }));
    print.scale.set(-PRINT_SIZE, 1, PRINT_SIZE);
    print.position.set(FOOTPRINT.x, 0.14, FOOTPRINT.z);
    r.add(print);
    const sign = (this.footSign = label('A RIGHT FOOTPRINT · A LEFT SANDAL', '#86efac', 3.6, 'strap up, toes on toes'));
    sign.position.set(FOOTPRINT.x, 4.4, FOOTPRINT.z - 0.8);
    r.add(sign);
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
    this.cube = new CornersApart(1.7);
    this.cube.group.position.set(SHRINE.x, 2.9, SHRINE.z);
    r.add(this.cube.group);
    const sign = label('THE TESSERACT SHRINE', '#f0abfc', 3.2, 'hold SPACE here');
    sign.position.set(SHRINE.x, 5.3, SHRINE.z);
    r.add(sign);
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
    if (lock === 1) this.setCheckpoint(new THREE.Vector3(1.2, 0, -2), 0);
    else if (lock === 2) this.setCheckpoint(new THREE.Vector3(0, 0, GATE_Z - 3), 0);
    else if (lock === 3) this.setCheckpoint(new THREE.Vector3(0, 0, SHRINE.z + 4.4), 0);
    // (a saved game may begin past these)
    if (lock >= 2) this.gateOpen = true;
    if (lock >= 3) {
      WHEELS.forEach((_, i) => (this.turner.turns[i] = i === 2 ? 2 : 0));
      this.turner.placed = true;
    }
  }

  /** Your clap, or a friend's, sets out. */
  private clapFrom(x: number, z: number, w: number, by: number): void {
    this.waves.clap(x, z, w, by === this.team.rank ? 0xa78bfa : partColourHex(by, this.team));
    this.ctx.audio.playImpact(0.12);
    this.ear.clap(x, z, w, this.elapsed, by);
  }

  private clap(): void {
    const mine = this.claps[this.team.rank % 3];
    mine[0]++;
    mine[1] = this.pos.x;
    mine[2] = this.pos.z;
    mine[3] = this.w;
    this.clapFrom(this.pos.x, this.pos.z, this.w, this.team.rank);
  }

  private beatDrum(): void {
    this.waves.clap(DRUM.x, DRUM.z, DRUM.w, 0xe07a4b);
    this.ctx.audio.playPulse(132, 0.3, 'triangle');
    this.drumSkin.position.y = 1.24;
  }

  private heard(e: EarEvent): void {
    const audio = this.ctx.audio;
    if (e === 'clean' || e === 'late') {
      audio.playPulse(528 * (1 + 0.25 * (this.ear.count - 1)), 0.22, 'triangle');
      if (e === 'late') this.ctx.notifyCenterToast('CLEAN, BUT TOO LONG AFTER THE LAST ONE · THIS IS ONE AGAIN', 1.8);
    } else if (e === 'smeared') {
      this.spoiled++;
      this.gateEar.jolt();
      audio.playErrorThud();
      this.ctx.notifyCenterToast(this.spoiled % 3 === 1 ? 'IT SMEARED INTO THE LAST SOUND’S TAIL · WAIT UNTIL IT DIES AWAY' : 'SMEARED', 1.6);
    } else if (e === 'faint') this.ctx.notifyCenterToast('TOO FAINT TO HEAR · THE EAR IS FAR FROM YOU, AND W COUNTS TOO', 2);
    else if (e === 'same') this.ctx.notifyCenterToast('NOW SOMEONE ELSE’S CLAP', 1.4);
    else {
      audio.playClang(true);
      if (e === 'done') this.openGate();
      else this.ctx.notifyCenterToast(this.ear.round === 1 ? '✦ THE FIRST SEAL · NOW THE EAR HAS MOVED ALONG W ✦' : '✦ THE SECOND SEAL · AND NOW A DRUM ✦', 2.2);
    }
  }

  private openGate(): void {
    if (this.gateOpen) return;
    this.gateOpen = true;
    if (!this.ear.done) this.ear.goTo(3);
    this.solve(1);
  }

  private turnSandal(i: number): void {
    if (this.lockIndex !== 2 || this.turner.moving) return;
    this.turner.turn(i);
    this.toldUpsideDown = false;
    this.ctx.audio.playWhoosh();
    if (i === 2) this.ctx.audio.playTwoTones(264, 396, 1.3, 0.06);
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
    this.updateLock(dt, t, input);

    let prompt: string | undefined;
    let warp = this.sliding ? 0.12 : 0;
    let strain = this.sliding ? 0.25 : 0;
    const spot = this.spotInReach();
    const cellWallsThere = this.present(this.cellThing);
    const inCell = Math.abs(this.pos.x - CELL.x) < CELL_HALF && Math.abs(this.pos.z - CELL.z) < CELL_HALF;
    let line2 = '';

    // Shut in the cell (its walls are back): lift the camera to look down over them
    if (inCell && cellWallsThere) {
      this.camPitch += (1.05 - this.camPitch) * Math.min(1, dt * 3);
      this.raisedCam = true;
    } else if (this.raisedCam) {
      this.camPitch += (0.44 - this.camPitch) * Math.min(1, dt * 3);
      if (Math.abs(this.camPitch - 0.44) < 0.01) this.raisedCam = false;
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
      const place = this.ear.place, far = earDistance(this.pos.x, this.pos.z, this.w, place), noise = this.ear.noise(t), coming = this.ear.coming(t), quiet = noise <= QUIET && !coming;
      line2 = `THE EAR: W ${place.w > 0 ? '+' : place.w < 0 ? '−' : ''}${Math.abs(place.w).toFixed(1)} · ${far.toFixed(1)} m FROM YOU${far > HEARD ? ' · TOO FAR' : ''}\nCLEAN CLAPS ${this.ear.count} / 3 · SEAL ${Math.min(3, this.ear.round + 1)} / 3 · ${quiet ? 'QUIET' : coming ? 'A SOUND IS ON ITS WAY' : 'STILL RINGING'}`;
      strain = Math.max(strain, 0.35 * Math.cbrt(noise));
      if (inCell && cellWallsThere) prompt = 'YOU’RE SHUT IN THE CELL! SLIDE ALONG W (HOLD E) TO STEP OUT';
      else if (far > HEARD)
        prompt =
          Math.abs(place.w - this.w) > 0.3
            ? `THE EAR IS AT ANOTHER W · HOLD ${place.w < this.w ? 'Q' : 'E'} TO GO TO IT`
            : 'COME NEARER TO THE GATE THAT LISTENS';
      else if (this.ear.round === 0 && this.ear.count === 0 && quiet) prompt = 'CLAP (SPACE), AND WATCH WHAT IT LEAVES BEHIND';
      else if (this.team.size > 1) prompt = quiet ? 'QUIET · TAKE TURNS TO CLAP (SPACE)' : 'WAIT FOR THE TAIL TO DIE AWAY…';
      else prompt = quiet ? 'QUIET · CLAP (SPACE)' : 'WAIT… LET THE DISC SHRINK INSIDE THE GOLD RING';
    } else if (this.lockIndex === 2) {
      const tn = this.turner, hid = Math.round(tn.hidden * 100);
      line2 = `IT IS A ${tn.right ? 'RIGHT' : 'LEFT'} SANDAL${hid > 3 ? ` · ${hid}% OF ITS WIDTH IS OUT ALONG W` : ''}`;
      warp = Math.max(warp, tn.moving ? tn.hidden * 0.3 : 0);
      if (!spot) prompt = tn.moving ? undefined : 'THREE WHEELS TURN THE SANDAL · MAKE IT FIT THE RIGHT FOOTPRINT, STRAP UP';
    } else if (this.lockIndex === 3) {
      const k = this.holdToFinish(dt, input, SHRINE, 3.3, 2.5, 3);
      warp = Math.max(warp, k * 0.8);
      strain = Math.max(strain, k * 0.5);
      this.cube.split = smooth(k);
      this.cube.a += dt * k * 1.6;
      this.cube.b += dt * k * 1.6;
      line2 = k > 0.5 ? '32 CORNERS' : '16 CORNERS';
      prompt = this.near(SHRINE, 3.3) ? (k > 0.02 ? `EVERY CORNER IS BECOMING TWO… ${Math.round(k * 100)}%` : 'HOLD SPACE AT THE SHRINE') : 'GO TO THE TESSERACT SHRINE, BEYOND THE GATE';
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

  /** The puzzles' own time: claps on their way, the drum, the sandal's turns. */
  private updateLock(dt: number, t: number, input: InputState): void {
    if (this.lockIndex === 1 && !this.gateOpen) {
      if (this.pressed(input, 'Space') && !this.spotInReach()) this.clap();
      if ((this.team.size <= 1 || this.team.host) && this.ear.drumBeat(t)) {
        this.drumBeats++;
        this.beatDrum();
      }
      const e = this.ear.step(t, this.team.size);
      if (e) this.heard(e);
    }
    this.waves.update(dt, this.w);
    this.gateEar.update(dt, t, t, this.ear);
    this.drumSkin.position.y += (1.33 - this.drumSkin.position.y) * Math.min(1, dt * 10);
    this.turner.update(dt, t, this.team);
    if (this.lockIndex !== 2) return;
    const fit = this.turner.fit();
    if (fit === 'fits') {
      this.turner.placed = true;
      this.ctx.audio.playPulse(1056, 0.2, 'triangle');
      this.solve(2);
    } else if (fit === 'upside-down' && !this.toldUpsideDown) {
      this.toldUpsideDown = true;
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('THE OUTLINE FITS… BUT IT IS UPSIDE DOWN, STRAP TO THE GROUND', 2.6);
    }
  }

  private animate(dt: number, t: number): void {
    // The lotus inside the cell
    this.lotus.rotation.y = t * 0.4;
    // The gate swings open (north, into the inner court)
    if (this.gateOpen) this.gateT = Math.min(1, this.gateT + dt / 1.4);
    const g = smooth(this.gateT);
    this.gateLeaves.forEach((p, i) => (p.rotation.y = (i === 0 ? 1 : -1) * g * 1.75));
    this.tower.visible = this.pos.z > GATE_Z;
    for (const leaf of this.gateLeaves) leaf.visible = this.pos.z > GATE_Z - 1.5;
    this.footSign.visible = this.lockIndex < 3;
    this.gateSign.visible = this.gateEar.group.visible = !this.gateOpen;

    this.cube.a += dt * 0.35;
    this.cube.b += dt * 0.35;
    this.cube.update();
  }

  // ───────────── the HUD and the rest ─────────────

  protected objective(): THREE.Vector3 | null {
    let p: THREE.Vector3 | null = null;
    switch (this.lockIndex) {
      case 0:
        p = this.present(this.cellThing) ? new THREE.Vector3(CELL.x, 0, CELL.z + CELL_HALF + 1.4) : CELL.clone();
        break;
      case 1:
        p = new THREE.Vector3(0, 0, EAR.z + 3.5);
        break;
      case 2:
        p = new THREE.Vector3(FOOTPRINT.x, 0, FOOTPRINT.z + 5.6);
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
      'Stand a few steps from the gate. Clap once (SPACE) and WAIT until the disc over the gate shrinks inside its gold ring, then clap again, three times. When the ear moves along W, slide to it (Q / E) until the distance is under 8 m. When the drum joins in, wait for its tail to fade, then fit your three claps in before its next beat.',
      'Turn the THROUGH W wheel twice: half way round. The sandal goes flat as paper and comes out as a right sandal. Then turn the FLAT wheel until its toes lie over the toes of the print. Leave the OVER wheel alone: it only puts the strap underneath.',
      'Walk up onto the round shrine with the turning tesseract and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.w = 0;
    if (this.lockIndex === 1) {
      this.ear.goTo(this.ear.round);
      this.w = 0;
    }
    if (this.lockIndex === 2) this.turner.restart();
    if (this.lockIndex === 3) this.holdT = 0;
  }

  protected stageShared(): SharedField[] {
    return [
      ...[0, 1, 2].map((i): SharedField => ({
        key: `clap${i}`,
        kind: 'any',
        get: () => this.claps[i].slice(),
        set: (v) => {
          const c = v as number[], known = this.claps[i][0];
          if (i === this.team.rank || c[0] === known) return;
          c.forEach((n, k) => (this.claps[i][k] = n));
          if (this.lockIndex === 1 && !this.gateOpen) this.clapFrom(c[1], c[2], c[3], i);
        },
      })),
      {
        key: 'round',
        kind: 'max',
        get: () => this.ear.round,
        set: (v) => {
          if (Number(v) > this.ear.round) this.ear.goTo(Number(v));
          if (this.ear.done) this.openGate();
        },
      },
      {
        key: 'drum',
        kind: 'host',
        get: () => this.drumBeats,
        set: (v) => {
          if (Number(v) === this.drumBeats) return;
          this.drumBeats = Number(v);
          if (this.lockIndex !== 1 || !this.ear.place.drum || this.gateOpen) return;
          this.ear.clap(DRUM.x, DRUM.z, DRUM.w, this.elapsed, -1);
          this.beatDrum();
        },
      },
      ...[0, 1, 2].map((i): SharedField => ({
        key: `turn${i}`,
        kind: 'any',
        get: () => this.turner.turns[i],
        set: (v) => (this.turner.turns[i] = Number(v)),
      })),
    ];
  }

  teamPart(): string | null {
    const lead = this.team.rank === 0;
    if (this.lockIndex === 0) return 'Slide along W (Q / E) until the cell’s walls fade, then walk in to the lotus. Everyone has their own W!';
    if (this.lockIndex === 1) return 'Take turns: no two claps in a row from the same person, and each one only when the last has died away.';
    if (this.lockIndex === 2)
      return `Your wheel${this.team.size === 2 && lead ? 's' : ''} (${partName(this.team.rank, this.team)}): ${WHEEL_NAMES.filter((_, i) => isMyPart(i, this.team)).join(' and ')}. Agree which turns it needs.`;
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
      { name: 'THE EAR', w0: this.ear.place.w - 0.04, w1: this.ear.place.w + 0.04, color: '#ffd166', lock: 1 },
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
      const sx = Math.cos((Math.PI / 2) * this.turner.turns[2]) || (this.turner.right ? -0.05 : 0.05);
      c.save();
      c.translate(X(0), sy);
      c.scale(sx, 1);
      c.fillStyle = this.turner.right ? '#86efac' : '#fbbf24';
      c.beginPath();
      c.ellipse(0, 2, 5, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(4, -6, 3, 0, Math.PI * 2); // the big toe (on the right for a left foot)
      c.fill();
      c.restore();
      c.fillStyle = this.turner.right ? '#86efac' : '#fbbf24';
      c.fillText(this.turner.right ? 'RIGHT' : Math.abs(sx) < 0.35 ? 'EDGE-ON' : 'LEFT', x1 - 44, sy + 4);
    } else if (this.lockIndex === 3) {
      c.fillStyle = '#f0abfc';
      c.fillText('16 CORNERS, AND A FIFTH DIRECTION TO PART THEM', x0, sy + 4);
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
      'Distance counts W as well. The ear hears best from its own W, and every clap drags a tail: four is an even number of directions.',
      'Turned half way round through W, a left sandal is a right one. Turned over in our own three directions, it is only upside down.',
      'A tesseract has 16 corners. Pull each one along a direction at right angles to all four, and there are 32: a five-dimensional cube.',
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

