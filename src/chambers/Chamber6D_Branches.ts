import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { FERRY_ROUNDS, HOME_ROUNDS, HOME_SIZE, KEY_ROUNDS, KEY_PARTS, AXES, LADDER_ROUNDS, POOL_DEEP, POOL_HALF, fewestTurns, type Key6, type Landing, type Pair } from '../core/SixDirections';
import { cubeEdges } from '../core/FiveDirections';
import { isMyPart, partName } from '../core/TeamParts';
import { floraMaterials, growTree, treeMeshes } from '../render/Flora';
import { Villager } from '../entities/Villager';
import { HumanStage } from './human/HumanStage';
import { Pushes, keepsTime } from './human/Pushes';
import { Twin } from './human/Twin';
import { Polytope, cubeCorners } from './human/five/Polytope';
import { Ferry } from './human/six/Ferry';
import { KeyCourt, PILLARS } from './human/six/KeyCourt';
import { Kites } from './human/six/Kites';
import { LadderLane } from './human/six/LadderLane';
import { TILE, TwinHomes } from './human/six/TwinHomes';
import { Water, glowMat, hedge, hut, mat, mountains, rock, slab, smooth, tree } from './human/WorldKit';

/**
 * 6D · THE OTHER PATH. Two people in ordinary space need 3 + 3 numbers, so two lives are one point in six
 * dimensions. Physicists call it configuration space: six numbers, not six hidden places.
 *
 *  I    Two homes, one step: the Ajita who left and the one who stayed. Tied by the thread, one step moves both,
 *       and a wall stops only the one it is in front of. That is how the gap between them changes.
 *  II   Where, and how fast: a ferry swings on its rope. Board it only when place and speed both agree (phase space).
 *  III  Fifteen turns: a key with parts along hidden directions. Six directions make 15 planes to turn in.
 *  IV   The ladder and the crooked gate: every place and angle a ladder can have, drawn as one point on a map.
 *  V    The butterfly's wing: Lorenz's own equations, and four nudges a hair's width apart.
 *  BREAKOUT  Under the banyan the two become one, and 64 corners part into 128.
 *
 * The rules and the puzzles' layout are in core/SixDirections.ts, where the tests prove them solvable.
 */

const HOMES = new THREE.Vector3(0, 0, -1);
const POOL = new THREE.Vector3(0, 0, -18);
const COURT = new THREE.Vector3(0, 0, -34);
const LANE = new THREE.Vector3(0, 0, -53);
const MEADOW_Z = -63.5;
const WALL_Z = -75;
const STONE = new THREE.Vector3(0, 0, -68.5);
const CHIME = new THREE.Vector3(-3.4, 0, -68);
const WINDOW = new THREE.Vector3(3.4, 0, -68);
const GARDEN = new THREE.Vector3(0, 0, WALL_Z + 1);
const BANYAN = new THREE.Vector3(0, 0, -87);
const LANDS: Record<Landing, THREE.Vector3> = {
  grass: new THREE.Vector3(-5, 0.14, -71.5),
  wall: new THREE.Vector3(4, 0.14, -78),
  pond: new THREE.Vector3(6.4, 0.1, -71.8),
  tree: new THREE.Vector3(-7.4, 4.4, -67.5),
};
const LAND_SAYS: Record<Landing, string> = { grass: 'ON YOUR SIDE', wall: 'OVER THE WALL', pond: 'IN THE POND', tree: 'HIGH IN THE TREE' };
const GOLD = 0xf5c451, CYAN = 0x22d3ee;
const KEYS = [['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'], ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']];
const DIR_NAMES = ['AWAY', 'NEAR', 'LEFT', 'RIGHT'];
const tmp = new THREE.Vector3();

export class Chamber6D_Branches extends HumanStage {
  readonly meta = STAGE_CATALOG[6];
  private pushes = new Pushes();
  private twin!: Twin;
  /** Shared: −1 not chosen; 0 the calf was fed; 1 the gatekeeper was. */
  private calfChoice = -1;
  private homes!: TwinHomes;
  private who: 0 | 1 = 0;
  private repeat = 0;
  private homeT = 0;
  private toldWall = false;
  private ferry!: Ferry;
  private throws = 0;
  private seenThrows = 0;
  private court!: KeyCourt;
  private courtT = 0;
  private lane!: LadderLane;
  private wrongTold = false;
  private carrying = false;
  private kites!: Kites;
  private chime = 0;
  private window = 0;
  /** Shared: [how many releases so far, which nudge]. */
  private release = [0, 0];
  private keyTaken = false;
  private gardenOpen = false;

  private calf = new THREE.Group();
  private keeper!: Villager;
  private water!: Water;
  private doors: { mesh: THREE.Object3D; open: () => boolean; y: number }[] = [];
  private tubes: THREE.Object3D[] = [];
  private shutter!: THREE.Mesh;
  private cube!: Polytope;
  private banyanGhosts: THREE.Group[] = [];
  private merged = 0;
  private readonly homesView = { at: new THREE.Vector3(0, 0, -0.6), dist: 16.5, pitch: 0.98 };
  private readonly poolView = { at: new THREE.Vector3(0, 0, POOL.z + 1), dist: 16, pitch: 0.82 };
  private readonly courtView = { at: new THREE.Vector3(0, 0.6, COURT.z + 2.2), dist: 14.5, pitch: 0.86 };
  private readonly laneView = { at: new THREE.Vector3(-1.2, 0, LANE.z - 3), dist: 17, pitch: 1.05 };
  private readonly kiteView = { at: new THREE.Vector3(0, 2.6, WALL_Z + 4), dist: 15, pitch: 0.32 };

  protected sky() {
    return { top: 0x4f7fc9, horizon: 0xf7d9a6, bottom: 0x4f4330, fog: 0xead6b2, fogNear: 45, fogFar: 150, sun: 0xffe9c0, sunI: 2.5, amb: 0xd6e4ff, ambI: 0.95 };
  }
  usablePowers(): PowerId[] {
    return ['branch'];
  }
  needsView(): boolean {
    return this.still && (this.lockIndex === 1 || this.lockIndex === 3);
  }
  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 18), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'sand';
    const r = this.root;
    const hills = mountains(18, 160);
    hills.position.z = -36;
    r.add(slab(150, 190, 0x7fa35a, 0).translateZ(-36), hills);
    const ground = (x0: number, x1: number, z0: number, z1: number, color: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat(color));
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
      m.receiveShadow = true;
      r.add(m);
      this.floors.push({ rect: [x0, x1, z0, z1], y: 0 });
    };
    ground(-8, 8, 7.4, 22, 0xd8b98a); // the yard
    ground(-10, 10, -12, 7.4, 0xb79a70); // the two homes, and the bank
    ground(-9, 9, LANE.z + 1, -24, 0xcdb48c); // the key court
    ground(-1, 1, LANE.z - 9.4, LANE.z + 1, 0xc2a57a); // the lane's way out
    ground(-9, 9, -94, LANE.z - 9.2, 0xa9b577); // the meadow, the garden and the banyan
    const edge = (x: number, z0: number, z1: number) => {
      const h = hedge(0.7, 1.3, z1 - z0);
      h.position.set(x, 0.65, (z0 + z1) / 2);
      r.add(h);
    };
    for (const s of [-1, 1]) {
      edge(s * 8.5, 7.8, 22);
      edge(s * 10.5, -12, 7);
      edge(s * 9.5, LANE.z + 3, -24);
      edge(s * 9.5, -94, MEADOW_Z);
    }
    this.buildYard();
    this.homes = new TwinHomes();
    this.homes.group.position.copy(HOMES);
    r.add(this.homes.group);
    this.buildPool();
    this.court = new KeyCourt();
    this.court.group.position.copy(COURT);
    r.add(this.court.group);
    this.lane = new LadderLane();
    this.lane.group.position.copy(LANE);
    r.add(this.lane.group);
    this.buildMeadow();
    this.buildBanyan();
    this.twin = new Twin('#22d3ee');
    r.add(this.twin.group);
    this.twin.group.visible = false;

    // Gates between the parts, each sinking when its puzzle is solved
    this.gate(0, 7.4, 16, () => this.calfChoice >= 0);
    this.gate(0, -11.8, 20, () => false, 0.5);
    this.gate(0, LANE.z + 4.4, 18, () => false, 0.5);
    for (const [x, z, h] of [[-15, 15, 5], [15, 17, 6], [-17, -4, 6], [17, -2, 5.5], [-15, -32, 6], [16, -36, 7], [-16, -62, 6], [15, -66, 6.5], [-14, -84, 7], [14, -90, 6]]) {
      const t = tree(h);
      t.position.set(x, 0, z);
      r.add(t);
    }
    for (let i = 0; i < 12; i++) {
      const k = rock(0.4 + (i % 4) * 0.16);
      k.position.set((i % 2 ? -1 : 1) * (18 + ((i * 7) % 12)), 0, 14 - i * 9);
      r.add(k);
    }

    // Spots
    this.spots.push({
      pos: new THREE.Vector3(0.6, 0, 12.4),
      radius: 3.4,
      prompt: () => (this.lockIndex === 0 && this.calfChoice < 0 ? 'One laddu. Who gets it?' : null),
      use: () => this.askCalf(),
    });
    PILLARS.forEach(([x, z], i) =>
      this.spots.push({
        pos: new THREE.Vector3(COURT.x + x, 0, COURT.z + z),
        radius: 1.5,
        prompt: () => (this.lockIndex !== 2 || this.court.moving || !isMyPart(i, this.team) ? null : this.court.lit === i ? `LET GO OF ${AXES[i]}` : this.court.lit < 0 ? `TURN FROM ${AXES[i]}…` : `…TOWARD ${AXES[i]}`),
        use: () => this.touchPillar(i),
      })
    );
    const tiny = (pos: THREE.Vector3, part: number, say: () => string, use: () => void) =>
      this.spots.push({ pos, radius: 1.9, prompt: () => (this.lockIndex === 4 && !this.keyTaken && this.kites.flying < 0 && isMyPart(part, this.team) ? say() : null), use });
    tiny(CHIME, 0, () => (this.chime ? 'QUIET THE CHIME' : 'TOUCH THE CHIME'), () => this.setTiny('chime'));
    tiny(WINDOW, 1, () => (this.window ? 'SHUT THE WINDOW' : 'OPEN THE WINDOW'), () => this.setTiny('window'));
    tiny(STONE, 2, () => 'LET THE KITE GO', () => {
      this.release = [this.release[0] + 1, this.chime * 2 + this.window];
      this.launch();
    });
    this.spots.push({
      pos: LANDS.grass.clone().setY(0),
      radius: 1.9,
      prompt: () => (this.lockIndex === 4 && !this.keyTaken && this.kites.tried[this.kites.lucky] && this.kites.flying < 0 ? 'TAKE THE KEY' : null),
      use: () => {
        this.keyTaken = true;
        this.ctx.audio.playPulse(784, 0.18, 'triangle');
      },
    });
    this.spots.push({
      pos: GARDEN,
      radius: 1.9,
      prompt: () => (this.lockIndex === 4 && this.keyTaken ? 'OPEN THE GARDEN GATE' : null),
      use: () => (this.gardenOpen = true),
    });
  }

  /** A stone rail across the way that sinks when `open`. */
  private gate(x: number, z: number, wide: number, open: () => boolean, high = 1): void {
    const g = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.4), mat(0xa8936b));
    g.position.set(x, high / 2, z);
    g.castShadow = g.receiveShadow = true;
    this.root.add(g);
    this.doors.push({ mesh: g, open, y: high / 2 });
    this.walls.push({ rect: [x - wide / 2, x + wide / 2, z - 0.2, z + 0.2], on: () => !open() });
  }

  private buildCalf(): THREE.Group {
    const g = new THREE.Group();
    const hide = mat(0xe8dcc8);
    const spot = mat(0x8b5e3c);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 1.35), hide);
    body.position.y = 0.95;
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.36, 0.5), spot);
    patch.position.set(0, 1.0, -0.2);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.55), hide);
    head.position.set(0, 1.3, 0.85);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.2), mat(0xd9a3a3));
    nose.position.set(0, 1.2, 1.15);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.14), spot);
    earL.position.set(-0.32, 1.45, 0.75);
    const earR = earL.clone();
    earR.position.x = 0.32;
    g.add(body, patch, head, nose, earL, earR);
    for (const [x, z] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.66, 0.16), hide);
      leg.position.set(x, 0.33, z);
      g.add(leg);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5), spot);
    tail.position.set(0, 0.9, -0.8);
    tail.rotation.x = 0.4;
    g.add(tail);
    g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    return g;
  }

  private buildYard(): void {
    this.calf.add(this.buildCalf());
    this.calf.position.set(2.2, 0, 11.4);
    this.calf.rotation.y = -0.5;
    this.keeper = new Villager(0x1d4ed8, 0x8d5a3b, 0x1f1a17, 1.75);
    this.keeper.position.set(-2.2, 0, 11.2);
    this.root.add(this.calf, this.keeper);
    this.walls.push({ rect: [1.6, 2.8, 10.6, 12.2] }, { rect: [-2.5, -1.9, 10.9, 11.5] });
    for (const s of [-1, 1]) {
      const h = hut(3.8, 3.4, 2.4, s < 0 ? 0xe8d3a8 : 0xd9b98a, 0x8b3a1e);
      h.position.set(s * 5.6, 0, 17);
      h.rotation.y = (-s * Math.PI) / 2;
      this.root.add(h);
      this.walls.push({ rect: [s * 5.6 - 1.9, s * 5.6 + 1.9, 15.1, 18.9] });
    }
  }

  private buildPool(): void {
    const depth = 24 - 12;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, depth), mat(0x4a4130));
    bed.position.set(0, -0.08, POOL.z);
    this.water = new Water(34, depth, 0x2a7086, 0.9);
    this.water.mesh.position.set(0, 0.3, POOL.z);
    this.root.add(bed, this.water.mesh);
    this.ferry = new Ferry();
    this.ferry.group.position.set(POOL.x, 0.36, POOL.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 8), mat(0x6b4a2b));
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 5.6, POOL.z - POOL_DEEP - 1.4);
    this.root.add(this.ferry.group, beam);
    for (const x of [-3, 3]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.8, 8), mat(0x6b4a2b));
      post.position.set(x, 2.8, POOL.z - POOL_DEEP - 1.4);
      post.castShadow = true;
      this.root.add(post);
    }
    // Buoys mark how far the raft may glide
    for (const x of [-1, 1]) for (const z of [-1, 0, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xdc2626));
      b.position.set(x * (POOL_HALF + 1.1), 0.35, POOL.z + z * POOL_DEEP);
      this.root.add(b);
    }
  }

  private buildMeadow(): void {
    const r = this.root, stone = mat(0xb9a98a);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.5, 0.6), stone);
      w.position.set(s * 5.1, 0.75, WALL_Z);
      w.castShadow = w.receiveShadow = true;
      r.add(w);
      this.walls.push({ rect: [s * 5.1 - 3.9, s * 5.1 + 3.9, WALL_Z - 0.3, WALL_Z + 0.3] });
    }
    this.gate(0, WALL_Z, 2.4, () => this.lockIndex > 4 || this.gardenOpen, 1.4);
    const cs = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.8, 8), mat(0x9ca3af));
    cs.position.copy(STONE).setY(0.4);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), mat(0x6b4a2b));
    post.position.copy(CHIME).setY(1.2);
    r.add(cs, post);
    for (let i = 0; i < 5; i++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45 + i * 0.07, 6), mat(0xd4af37, { metalness: 0.7, roughness: 0.3 }));
      tube.position.set(CHIME.x + 0.2 + (i - 2) * 0.1, 2.05 - i * 0.03, CHIME.z);
      this.tubes.push(tube);
      r.add(tube);
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 0.3), mat(0xd9b98a)), hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), mat(0x1f1308));
    wall.position.set(WINDOW.x, 1.15, WINDOW.z - 0.7);
    hole.position.set(WINDOW.x, 1.4, WINDOW.z - 0.54);
    this.shutter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.06).translate(0.45, 0, 0), mat(0x8b5a2b));
    this.shutter.position.set(WINDOW.x - 0.45, 1.4, WINDOW.z - 0.5);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28), mat(0x3b8fc2, { roughness: 0.15 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.copy(LANDS.pond).setY(0.04);
    const t = tree(6);
    t.position.set(LANDS.tree.x, 0, LANDS.tree.z);
    r.add(wall, hole, this.shutter, pond, t);
    for (const [p, s, z] of [[LANDS.pond, 1.6, 1.6], [LANDS.tree, 0.5, 0.5], [CHIME, 0.2, 0.2]] as [THREE.Vector3, number, number][]) this.walls.push({ rect: [p.x - s, p.x + s, p.z - z, p.z + z] });
    this.walls.push({ rect: [WINDOW.x - 1, WINDOW.x + 1, WINDOW.z - 0.9, WINDOW.z - 0.5] }, { rect: [STONE.x - 0.5, STONE.x + 0.5, STONE.z - 0.5, STONE.z + 0.5] });
    // (the kite flies in the sky over the middle of the meadow)
    const local = {} as Record<Landing, THREE.Vector3>;
    for (const k of Object.keys(LANDS) as Landing[]) local[k] = LANDS[k].clone().sub(tmp.set(0, 0, WALL_Z + 2));
    this.kites = new Kites(local);
    this.kites.group.position.set(0, 0, WALL_Z + 2);
    r.add(this.kites.group);
  }

  private buildBanyan(): void {
    const make = () => {
      const g = new THREE.Group();
      // One great spreading tree, the same in every branch, on its hanging roots
      const { bark, leaves } = floraMaterials();
      g.add(...treeMeshes(growTree('mango', 6, 11, 0x4a7a2e, 0x6b4e34), bark, leaves));
      const drop = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.12, 6, 6), mat(0x7c5a3a), 14);
      const o = new THREE.Object3D();
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, reach = 2.2 + (i % 4) * 0.75;
        o.position.set(Math.cos(a) * reach, 3, Math.sin(a) * reach);
        o.rotation.set(Math.sin(i * 3.1) * 0.05, 0, Math.cos(i * 1.7) * 0.05);
        o.scale.set(1 + (i % 3) * 0.3, 1, 1 + (i % 3) * 0.3);
        o.updateMatrix();
        drop.setMatrixAt(i, o.matrix);
      }
      g.add(drop);
      return g;
    };
    const main = make();
    main.position.copy(BANYAN);
    main.traverse((o) => {
      (o as THREE.Mesh).castShadow = true;
    });
    this.root.add(main);
    this.walls.push({ rect: [BANYAN.x - 1.3, BANYAN.x + 1.3, BANYAN.z - 1.3, BANYAN.z + 1.3] });
    for (let i = 0; i < 2; i++) {
      const ghost = make();
      ghost.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: [GOLD, CYAN][i], transparent: true, opacity: 0.1, depthWrite: false });
      });
      ghost.position.copy(BANYAN);
      ghost.visible = false;
      this.banyanGhosts.push(ghost);
      this.root.add(ghost);
    }
    this.cube = new Polytope(cubeCorners(6), cubeEdges(6), 1.5, 0xfde68a, 0.045);
    this.cube.group.position.set(BANYAN.x, 3.4, BANYAN.z + 5);
    this.root.add(this.cube.group);
  }

  // ───────────── the locks ─────────────

  private askCalf(): void {
    if (this.calfChoice >= 0) return;
    this.ctx.ask('You have one laddu. The calf is hungry. The gatekeeper would open his gate for a sweet. Who gets it?', [
      { label: 'Give it to the hungry calf', run: () => this.chooseCalf(0) },
      { label: 'Give it to the gatekeeper', run: () => this.chooseCalf(1) },
    ]);
  }
  private chooseCalf(c: number, remote = false): void {
    if (this.calfChoice >= 0) return;
    this.calfChoice = c;
    this.ctx.grantPower('branch');
    this.homes.goTo(0);
    this.ctx.audio.playBreakoutRiser(6);
    if (!remote)
      this.ctx.narrate([
        c === 0 ? 'You fed the calf. And somewhere, an Ajita fed the gatekeeper instead.' : 'You paid the gatekeeper. And somewhere, an Ajita fed the calf instead.',
        'One of them took to the road. One of them stayed home. To say where both are, you need three numbers, and three more. Six numbers. One point.',
      ]);
  }

  protected onLockStart(lock: number): void {
    const go = (z: number) => {
      this.setCheckpoint(new THREE.Vector3(0, 0, z), 0);
      // Whoever is still behind is carried along: there is no walking across the pool or the lane
      if (this.pos.z > z + 1.5 || this.still) this.respawn();
    };
    this.still = this.carrying = false;
    this.view = null;
    this.twin.group.visible = false;
    this.twin.ring.material.color.setHex(CYAN);
    (this.footRing().material as THREE.MeshBasicMaterial).color.set(this.team.colours[this.team.rank] ?? '#f5c451');
    this.pushes.clear();
    if (lock === 0) this.tellOnce(['One yard, one hungry calf, one shut gate. And you have exactly one laddu.']);
    else {
      this.calfChoice = Math.max(0, this.calfChoice);
      this.homes.goTo(HOME_ROUNDS.length);
    }
    if (lock === 1) {
      go(-9.6);
      this.ferry.goTo(0);
      this.ferry.restart();
      this.ctx.narrate(['A ferry on a rope, and a raft that hardly slows down. Being in the right place is only half of arriving.']);
    } else if (lock === 2) {
      go(-26);
      this.courtT = 0;
      this.court.goTo(0);
      this.ctx.narrate(['The key has a part along a direction you cannot see. Turn that direction into one you can. Six directions can be paired in fifteen ways, and each pair is a way to turn.']);
    } else if (lock === 3) {
      go(LANE.z + 5.6);
      this.lane.goTo(0);
      this.ctx.narrate(['A long ladder, a tight corner. In the lane it looks stuck. On the map, everywhere it could be is one patch, and the ladder is only a point.']);
    } else if (lock === 4) {
      go(MEADOW_Z - 1.5);
      this.ctx.narrate(['The garden key hangs from that kite. The wind follows three plain equations, with no luck in them at all. Touch the chime, or the window, or neither: a hair of difference.']);
    } else if (lock === 5) {
      go(WALL_Z - 2.5);
      this.twin.group.visible = true;
      this.ctx.narrate(['Someone is under the banyan already. The Ajita who stayed. He looks happy. Should you go back?', 'Go to him. Hold SPACE.']);
    }
  }

  private touchPillar(i: number): void {
    const c = this.court;
    if (c.moving || this.lockIndex !== 2) return;
    if (c.lit === i) c.lit = -1;
    else if (c.lit < 0) {
      c.lit = i;
      this.ctx.audio.playPulse(330 + i * 40, 0.12, 'triangle');
    } else {
      c.turn(c.lit, i);
      c.lit = -1;
      this.ctx.audio.playWhoosh();
    }
  }

  private setTiny(which: 'chime' | 'window'): void {
    this[which] = 1 - this[which];
    if (which === 'chime') for (const f of [1046, 1318, 1568]) this.ctx.audio.playPulse(f, 0.05, 'sine');
    else this.ctx.audio.playImpact(0.15);
  }
  private launch(): void {
    if (this.kites.flying >= 0) return;
    this.kites.release(this.release[1]);
    this.ctx.audio.playWhoosh();
  }

  /** May this player call for a step this way? (Tied together, each player owns some of the directions.) */
  private mayStep(d: number): boolean {
    const n = this.team.size, r = this.team.rank;
    return n <= 1 || r === (n === 2 ? [0, 0, 1, 1] : [0, 0, 1, 2])[d];
  }

  private tickHomes(dt: number, input: InputState): string {
    const h = this.homes, joined = h.data.joined, solo = this.team.size <= 1;
    this.view = this.homesView;
    this.still = true;
    this.twin.group.visible = solo;
    if (solo && !joined && (this.pressed(input, 'KeyQ') || this.pressed(input, 'KeyE'))) {
      this.who = this.who ? 0 : 1;
      this.ctx.audio.playPulse(this.who ? 523 : 392, 0.12, 'triangle');
    }
    if (h.home) {
      this.homeT += dt;
      if (this.homeT > 0.9 && keepsTime(this.team)) {
        this.homeT = 0;
        if (h.round + 1 >= HOME_ROUNDS.length) this.solve(0);
        else {
          h.goTo(h.round + 1);
          this.homeRound();
        }
      }
    } else {
      this.homeT = 0;
      this.repeat -= dt;
      const d = KEYS.findIndex((k) => this.pressed(input, ...k)), hold = KEYS.findIndex((k) => this.held(input, ...k));
      const go = d >= 0 ? d : this.repeat <= 0 ? hold : -1;
      if (go >= 0) {
        this.repeat = d >= 0 ? 0.32 : 0.17;
        if (joined && !this.mayStep(go)) {
          if (d >= 0) this.ctx.notifyCenterToast(`${DIR_NAMES[go]} IS YOUR FRIEND’S STEP`, 1.2);
        } else {
          const who = joined || (solo && this.held(input, 'Space')) || (!solo && this.team.rank === 2) ? 'both' : solo ? this.who : (this.team.rank as 0 | 1);
          const moved = h.step(go, who), wanted = who === 'both' ? 2 : 1;
          if (moved === wanted) this.ctx.audio.playPulse(262 + go * 33, 0.07, 'triangle');
          else {
            this.ctx.audio.playImpact(moved ? 0.35 : 0.15);
            if (moved === 1 && !this.toldWall) {
              this.toldWall = true;
              this.ctx.notifyCenterToast('THE WALL STOPPED ONLY ONE OF YOU', 1.8);
            }
          }
          if (h.home) this.ctx.audio.playLockChime(1);
        }
      }
    }
    const me = solo ? this.who : Math.min(2, this.team.rank);
    const a = h.shown[0], b = h.shown[1];
    if (me === 2) tmp.set(0, 0, 2).add(HOMES);
    else tmp.copy(h.shown[me]).add(HOMES);
    this.faceAlong(tmp);
    this.pos.copy(tmp);
    if (solo) {
      const o = me ? a : b;
      this.twin.update(dt, o.x + HOMES.x, o.y, o.z + HOMES.z);
      // Gold is always the one who left, cyan the one who stayed, whichever of them you are
      this.twin.ring.material.color.setHex(me ? GOLD : CYAN);
      (this.footRing().material as THREE.MeshBasicMaterial).color.setHex(me ? CYAN : GOLD);
    }
    if (h.home) return 'TWO LIVES, ONE POINT';
    if (joined) return solo ? 'ONE STEP MOVES BOTH' : `YOURS · ${KEYS.map((_, i) => i).filter((i) => this.mayStep(i)).map((i) => DIR_NAMES[i]).join(' AND ')}`;
    return solo ? `Q / E · ${this.who ? 'THE ONE WHO STAYED' : 'THE ONE WHO LEFT'}   ·   HOLD SPACE · BOTH` : ['YOU ARE THE ONE WHO LEFT', 'YOU ARE THE ONE WHO STAYED', 'YOU HOLD THE THREAD · YOUR STEP MOVES BOTH'][me];
  }
  private homeRound(): void {
    this.ctx.audio.playLockChime(0);
    if (this.homes.round === 1) this.ctx.notifyCenterToast('THE THREAD IS TIED · FROM NOW ON, ONE STEP MOVES BOTH', 2.6);
  }
  /** Turn to face where a puzzle is taking you. */
  private faceAlong(to: THREE.Vector3): void {
    const dx = to.x - this.pos.x, dz = to.z - this.pos.z;
    if (Math.hypot(dx, dz) > 0.012) {
      const turn = Math.atan2(-dx, -dz) - this.heading;
      this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.3;
    }
  }

  private tickFerry(dt: number, t: number, input: InputState): string | undefined {
    const f = this.ferry;
    if (this.pos.z > -10.2 && !this.still) {
      // On the bank until you walk down to the raft
      f.update(dt, t, 0, 0);
      return this.near(tmp.set(0, 0, -9.6), 3) ? 'WALK TO THE WATER' : undefined;
    }
    this.still = true;
    this.view = this.poolView;
    this.pushes.read(input, this.team);
    f.update(dt, t, this.pushes.from(0, 0, this.team), this.pushes.from(1, 1, this.team));
    if (this.pressed(input, 'Space') && !f.resting) {
      input.justPressed.delete('Space');
      if (isMyPart(2, this.team)) this.throws++;
      else this.ctx.notifyCenterToast('YOUR FRIEND HOLDS THE ROPE', 1.2);
    }
    if (this.throws !== this.seenThrows) {
      this.seenThrows = this.throws;
      const v = f.verdict();
      this.ctx.audio.playWhoosh();
      if (v !== 'holds') {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(v === 'fast' ? 'RIGHT PLACE, WRONG SPEED · IT SLIPS OFF' : 'TOO FAR TO REACH', 1.4);
      } else if (keepsTime(this.team)) {
        f.goTo(f.round + 1);
        this.ferryCaught();
      }
    }
    tmp.set(POOL.x + f.raft.x + (this.team.size > 1 ? (this.team.rank - 1) * 0.5 : 0), 0.4, POOL.z + f.raft.z);
    this.faceAlong(tmp);
    this.pos.copy(tmp);
    this.setLastPos(this.pos); // you stand still: it is the raft that moves
    if (f.done && !f.resting) {
      this.solve(1);
      return undefined;
    }
    if (f.resting) return 'IT HOLDS';
    if (f.verdict() === 'holds') return 'SPACE · THROW THE ROPE';
    return ['SLOW DOWN BEFORE YOU ARRIVE', 'IT SWINGS · WHERE IS IT SLOWEST?', 'THIS ONE NEVER STOPS · GO WITH IT'][f.round];
  }
  private ferryCaught(): void {
    this.ctx.audio.playLockChime(1);
    this.ctx.notifyCenterToast('SIX NUMBERS AGREE', 1.4);
  }

  private tickCourt(dt: number): string | undefined {
    const c = this.court;
    if (this.pos.z < -27) this.view = this.courtView;
    if (!c.fits) {
      this.courtT = 0;
      if (c.lit >= 0) return `${AXES[c.lit]} IS LIT · TOUCH THE DIRECTION IT SHOULD TURN TOWARD`;
      return undefined;
    }
    if (!this.courtT) {
      this.ctx.audio.playLockChime(1);
      this.ctx.notifyCenterToast(c.turns <= fewestTurns(KEY_ROUNDS[c.round]) ? 'IT FITS · AND NO WAY IS SHORTER' : 'IT FITS', 1.6);
    }
    this.courtT += dt;
    if (this.courtT > 1.3 && keepsTime(this.team)) {
      this.courtT = 0;
      if (c.round + 1 >= KEY_ROUNDS.length) this.solve(2);
      else c.goTo(c.round + 1);
    }
    return undefined;
  }

  private tickLane(dt: number, input: InputState): string | undefined {
    const L = this.lane;
    if (!this.carrying) {
      if (!this.near(tmp.set(0, 0, LANE.z + 5), 3.6)) return undefined;
      if (this.pressed(input, 'Space')) {
        input.justPressed.delete('Space');
        this.carrying = true;
        this.ctx.audio.playImpact(0.3);
      } else return 'SPACE · TAKE THE LADDER';
    }
    this.still = true;
    this.view = this.laneView;
    this.pushes.read(input, this.team);
    const n = Math.max(1, this.team.size), step = Math.min(dt, 0.1), P = this.pushes;
    let mx = P.by[0][0], mz = P.by[0][1], turn = P.by[0][2];
    if (n > 1) {
      // One at each end: together you carry it, against each other you turn it. A third turns from the middle.
      const [ax, az] = P.by[0], [bx, bz] = P.by[1], s = Math.sin(L.ladder.a), c = Math.cos(L.ladder.a);
      mx = (ax + bx) / 2;
      mz = (az + bz) / 2;
      turn = ((ax - bx) * -s + (az - bz) * c) / 2 + (n > 2 ? P.by[2][2] : 0);
    }
    const was = L.touching;
    L.move(mx * 2.4 * step, mz * 2.4 * step, Math.max(-1, Math.min(1, turn)) * 1.15 * step);
    if (L.touching && !was) this.ctx.audio.playImpact(0.12);
    L.end(n === 1 || this.team.rank === 2 ? 0 : this.team.rank ? -1 : 1, tmp).add(LANE);
    tmp.y = 0;
    this.faceAlong(tmp);
    this.pos.copy(tmp);
    if (L.out && keepsTime(this.team)) {
      if (L.round + 1 >= LADDER_ROUNDS.length) return void this.solve(3);
      L.goTo(L.round + 1);
      this.ladderRound();
    } else if (L.wrongEnd && !this.wrongTold) {
      this.wrongTold = true;
      this.ctx.notifyCenterToast('THE LANTERN MUST COME OUT FIRST · A BAY HAS OPENED ON THE RIGHT', 2.6);
      this.ctx.audio.playErrorThud();
    }
    return n === 1 ? undefined : ['YOU HOLD THE LANTERN END', 'YOU HOLD THE DARK END', 'YOU STAND IN THE MIDDLE · Q / E TURNS IT'][this.team.rank];
  }
  private ladderRound(): void {
    this.wrongTold = false;
    this.ctx.audio.playLockChime(1);
    this.ctx.notifyCenterToast('OUT · NOW AGAIN, LANTERN FIRST', 2);
  }

  private tickKites(dt: number, t: number): string | undefined {
    const K = this.kites, chosen = this.chime * 2 + this.window, down = K.update(dt, t, true, chosen, this.keyTaken);
    if (K.flying >= 0) {
      this.view = this.kiteView;
      this.ctx.audio.setTensionModulation(K.along);
      return K.along < 0.45 && K.tried.some(Boolean) ? 'IT FOLLOWS THE OLD TRAIL… SO FAR' : undefined;
    }
    this.view = null;
    if (down >= 0) {
      const land = K.landed[down];
      this.ctx.audio.setTensionModulation(0);
      if (land === 'grass') this.ctx.audio.playLockChime(2);
      else this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(`IT FELL ${LAND_SAYS[land]}`, 1.8);
    }
    if (this.gardenOpen) this.solve(4);
    if (!this.keyTaken && K.tried[chosen] && !K.tried[K.lucky]) return 'THE SAME START ALWAYS FALLS THE SAME WAY · CHANGE ONE TINY THING';
    return undefined;
  }

  private tickBanyan(dt: number, t: number, input: InputState): { prompt?: string; k: number } {
    const k = this.holdToFinish(dt, input, BANYAN, 5.6, 3.2, 5);
    this.merged = this.completed ? 1 : k;
    // The two are shadows of one light: he comes to meet you, step for step
    const side = tmp.set(BANYAN.x * 2 - this.pos.x, 0, BANYAN.z * 2 - this.pos.z + 9);
    const s = smooth(this.merged);
    this.twin.update(dt, THREE.MathUtils.lerp(side.x + 1.6, this.pos.x, s), 0, THREE.MathUtils.lerp(Math.max(BANYAN.z + 2.2, side.z), this.pos.z, s));
    this.twin.group.visible = this.merged < 0.98;
    this.banyanGhosts.forEach((g, i) => {
      g.visible = true;
      g.position.set(BANYAN.x + (i ? 1 : -1) * (1 - s) * 7, 0, BANYAN.z - 1.5 + Math.sin(t + i) * 0.15);
    });
    return { k, prompt: this.near(BANYAN, 5.6) ? (k > 0 ? undefined : 'HOLD SPACE · BE BOTH') : undefined };
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    let prompt: string | undefined, warp = 0, metric = '';
    const lock = this.lockIndex;
    if (lock === 0) {
      if (this.calfChoice < 0) metric = 'ONE LADDU · ONE CHOICE';
      else {
        prompt = this.tickHomes(dt, input);
        const p = this.homes.p;
        metric = `ONE POINT · (${p.join(', ')}, 0, 0)\nROOM ${Math.min(HOME_ROUNDS.length, this.homes.round + 1)} / ${HOME_ROUNDS.length} · GAP ${p[2] - p[0]} ACROSS, ${p[3] - p[1]} DOWN`;
      }
    } else if (lock === 1) {
      prompt = this.tickFerry(dt, t, input);
      const f = this.ferry, ok = (i: number) => (f.agree(i) ? '✓' : '✗');
      metric = `PLACE · across ${ok(0)} · up ${ok(1)} · along ${ok(2)}\nSPEED · across ${ok(3)} · up ${ok(4)} · along ${ok(5)}\nFERRY ${Math.min(FERRY_ROUNDS.length, f.round + 1)} / ${FERRY_ROUNDS.length}`;
    } else if (lock === 2) {
      prompt = this.tickCourt(dt);
      metric = `LOCK ${Math.min(KEY_ROUNDS.length, this.court.round + 1)} / ${KEY_ROUNDS.length} · TURNS ${this.court.turns}\n${KEY_PARTS.map((n, i) => `${n} ${this.court.key[i] > 0 ? '+' : '−'}${AXES[Math.abs(this.court.key[i]) - 1]}`).join(' · ')}`;
    } else if (lock === 3) {
      prompt = this.tickLane(dt, input);
      metric = `CORNER ${Math.min(LADDER_ROUNDS.length, this.lane.round + 1)} / ${LADDER_ROUNDS.length}${this.lane.data.lanternFirst ? ' · LANTERN FIRST' : ''}`;
    } else if (lock === 4) {
      prompt = this.tickKites(dt, t);
      metric = `CHIME ${this.chime ? 'RINGS' : 'QUIET'} · WINDOW ${this.window ? 'OPEN' : 'SHUT'}\nTRIED ${this.kites.tried.filter(Boolean).length} / 4${this.keyTaken ? ' · KEY ✓' : ''}`;
    } else {
      const b = this.tickBanyan(dt, t, input);
      prompt = b.prompt;
      warp = b.k * 0.45;
      metric = `CORNERS ${this.merged > 0.5 ? 128 : 64}`;
    }
    this.animate(dt, t);
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, activePowers: lock === 0 && this.still ? ['branch'] : [] };
  }

  private animate(dt: number, t: number): void {
    if (this.lockIndex <= 1) {
      this.keeper.animate(dt, t, this.pos);
      this.homes.update(dt, t);
    }
    this.homes.group.visible = this.lockIndex <= 2;
    if (this.lockIndex === 2) this.court.update(dt, t, this.team);
    if (this.lockIndex >= 2 && this.lockIndex <= 4) this.lane.update(dt);
    if (this.lockIndex !== 4) this.kites.group.visible = false;
    else this.kites.group.visible = true;
    this.water.update(t);
    for (const d of this.doors) {
      const y = d.open() ? -d.y - 0.1 : d.y;
      d.mesh.position.y += (y - d.mesh.position.y) * Math.min(1, dt * 4);
    }
    this.tubes.forEach((c, i) => (c.rotation.z = this.chime ? Math.sin(t * 9 + i) * 0.35 : 0));
    this.shutter.rotation.y += ((this.window ? -2.2 : 0) - this.shutter.rotation.y) * Math.min(1, dt * 7);
    this.cube.group.visible = this.lockIndex >= 5;
    if (this.cube.group.visible) {
      this.cube.split = smooth(this.merged);
      this.cube.update(t * 0.5);
    }
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return this.calfChoice < 0 ? new THREE.Vector3(0, 0, 12.6) : null;
      case 1:
        return this.still ? null : new THREE.Vector3(0, 0, -11);
      case 2:
        return this.pos.z > -28 ? COURT.clone().setZ(COURT.z + 3) : null;
      case 3:
        return this.carrying ? null : new THREE.Vector3(0, 0, LANE.z + 5);
      case 4:
        if (this.keyTaken) return GARDEN;
        return this.kites.tried[this.kites.lucky] ? LANDS.grass : STONE.clone().setZ(STONE.z + 1);
      default:
        return new THREE.Vector3(BANYAN.x, 0, BANYAN.z + 4);
    }
  }

  protected hints(): string[] {
    return [
      'Q / E chooses which Ajita walks. Once the thread is tied, every step moves both, unless a wall is in front of one of them. Push one against a wall to change the gap between them until it matches the gap between the two lights.',
      'The raft keeps gliding, so push the other way early to slow down. The swinging ferry is slowest at the ends of its swing: wait for it there. The last one never stops, so follow behind it until you move with it, then press SPACE.',
      'Look at the small shapes over the pillars: they show where each part of the key points now. Shaft belongs on X, tooth on Y, wing on Z, all standing up. Touch the pillar a part is on, then the pillar it should go to. Turning the other way round flips it.',
      'Watch the map in the corner. The bright patch is every place the ladder fits at this angle, and the dot is the ladder. Turn (Q / E) a little at a time as you go round. For the second corner, go on into the bay on the right, then back out the other way.',
      'There are four nudges: chime or not, window or not. Change one, let the kite go, and see where it falls. One of the four brings it down on your side, on the left. Take the key to the garden gate.',
      'Walk to the banyan, where the other Ajita waits, and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.homes.restart();
    if (this.lockIndex === 1) this.ferry.restart();
    if (this.lockIndex === 2) this.court.restart();
    if (this.lockIndex === 3) this.lane.restart();
    this.still = this.carrying = false;
    this.view = null;
  }

  protected stageShared(): SharedField[] {
    return [
      ...this.pushes.fields(() => this.team.rank),
      { key: 'calf', kind: 'max', get: () => this.calfChoice, set: (v) => (this.calfChoice < 0 && Number(v) >= 0 ? this.chooseCalf(Number(v), true) : undefined) },
      {
        key: 'homes',
        kind: 'any',
        get: () => [this.homes.round, ...this.homes.p],
        set: (v) => {
          const [r, ...p] = v as number[];
          if (r > this.homes.round && !this.homes.done) {
            this.homes.goTo(r);
            this.homeRound();
          }
          if (r === this.homes.round) this.homes.p = p as Pair;
        },
      },
      { key: 'throws', kind: 'max', get: () => this.throws, set: (v) => (this.throws = Number(v)) },
      {
        key: 'ferryRound',
        kind: 'max',
        get: () => this.ferry.round,
        set: (v) => {
          if (Number(v) > this.ferry.round) this.ferryCaught();
          this.ferry.goTo(Number(v));
        },
      },
      {
        key: 'raft',
        kind: 'host',
        get: () => (this.lockIndex === 1 ? [this.ferry.raft.x, this.ferry.raft.z, this.ferry.raft.vx, this.ferry.raft.vz, this.ferry.clock].map((n) => Math.round(n * 1000) / 1000) : [0]),
        set: (v) => {
          const a = v as number[], f = this.ferry;
          if (a.length === 5 && !f.resting) [f.raft.x, f.raft.z, f.raft.vx, f.raft.vz, f.clock] = a;
        },
      },
      {
        key: 'key6',
        kind: 'any',
        get: () => [this.court.round, this.court.turns, ...this.court.key],
        set: (v) => {
          const [r, turns, ...k] = v as number[];
          if (r !== this.court.round) this.court.goTo(r);
          this.court.take(k as Key6, turns);
        },
      },
      { key: 'lit', kind: 'any', get: () => this.court.lit, set: (v) => (this.court.lit = Number(v)) },
      {
        key: 'lane',
        kind: 'any',
        get: () => this.lane.round,
        set: (v) => {
          if (Number(v) === this.lane.round) return;
          this.lane.goTo(Number(v));
          this.ladderRound();
        },
      },
      {
        key: 'ladder',
        kind: 'host',
        get: () => [this.lane.ladder.x, this.lane.ladder.z, this.lane.ladder.a].map((n) => Math.round(n * 1000) / 1000),
        set: (v) => ([this.lane.ladder.x, this.lane.ladder.z, this.lane.ladder.a] = v as number[]),
      },
      { key: 'tiny', kind: 'any', get: () => [this.chime, this.window], set: (v) => ([this.chime, this.window] = v as number[]) },
      {
        key: 'release',
        kind: 'any',
        get: () => this.release.slice(),
        set: (v) => {
          this.release = v as number[];
          if (this.lockIndex === 4) this.launch();
        },
      },
      { key: 'tried', kind: 'max', get: () => this.kites.tried.slice(), set: (v) => (v as boolean[]).forEach((b, i) => b && this.kites.flying !== i && (this.kites.tried[i] = true)) },
      { key: 'kiteKey', kind: 'max', get: () => this.keyTaken, set: (v) => (this.keyTaken = this.keyTaken || Boolean(v)) },
      { key: 'garden', kind: 'max', get: () => this.gardenOpen, set: (v) => (this.gardenOpen = this.gardenOpen || Boolean(v)) },
    ];
  }

  teamPart(): string | null {
    const me = this.team.rank, n = this.team.size;
    const mine = (names: string[]) => names.filter((_, i) => isMyPart(i, this.team)).join(' and ');
    switch (this.lockIndex) {
      case 0:
        return ['You are the Ajita who left. Once the thread is tied, you call the steps away and near.', `You are the Ajita who stayed. Once the thread is tied, you call the steps ${n > 2 ? 'left' : 'left and right'}.`, 'You hold the thread: your step moves both. Once it is tied, you call the steps right.'][me] ?? null;
      case 1:
        return `You have ${mine(['the push across (A / D)', 'the push along (W / S)', 'the rope (SPACE)'])}. All of it must agree at one moment.`;
      case 2:
        return `Your directions are ${mine(AXES)} (${partName(me, this.team)}). A turn needs two, so most turns need a friend.`;
      case 3:
        return ['You carry the lantern end (WASD).', 'You carry the dark end (WASD).', 'You stand in the middle and turn it (Q / E).'][me] ?? null;
      case 4:
        return `You have ${mine(['the chime', 'the window', 'the string that lets the kite go'])}. Agree on one tiny change at a time.`;
      default:
        return 'Meet everyone under the great banyan and hold SPACE.';
    }
  }

  dispose(): void {
    this.twin.dispose();
    super.dispose();
  }

  // ───────────── the picture from one dimension up ─────────────

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number): HigherView {
    c.font = '9px "JetBrains Mono", monospace';
    const dot = (x: number, y: number, r: number, color: string) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    };
    const box = (x: number, y: number, s: number, t2: number, title: string) => {
      c.strokeStyle = 'rgba(203,213,225,0.35)';
      c.strokeRect(x, y, s, t2);
      c.fillStyle = '#fde68a';
      c.fillText(title, x, y - 4);
    };
    const S = Math.min((w - 44) / 2, h - 30);
    if (this.lockIndex === 0 && this.calfChoice >= 0) {
      // Two flat maps are one place: left–right against left–right, and far–near against far–near
      const p = this.homes.p, G = this.homes.data.goal, u = S / HOME_SIZE;
      [0, 1].forEach((k) => {
        const x = 14 + k * (S + 16);
        box(x, 20, S, S, k ? 'FAR–NEAR × FAR–NEAR' : 'ACROSS × ACROSS');
        c.fillStyle = 'rgba(45,212,191,0.8)';
        c.fillRect(x + G[k] * u, 20 + S - (G[2 + k] + 1) * u, u, u);
        dot(x + (p[k] + 0.5) * u, 20 + S - (p[2 + k] + 0.5) * u, 4.5, '#ffffff');
      });
      return { title: 'THE VIEW FROM 7D', tag: 'TWO LIVES, ONE POINT', caption: 'Across: the one who left. Up: the one who stayed. Two people, one white point. Physicists call this configuration space: six numbers, not six hidden places.' };
    }
    if (this.lockIndex === 1) {
      const { raft: a, boat: b } = this.ferry;
      ([['x', 'vx', 'ACROSS', POOL_HALF], ['z', 'vz', 'ALONG', POOL_DEEP]] as const).forEach(([p, v, name, far], k) => {
        const x = 14 + k * (S + 16), at = (g: typeof a) => [x + (g[p] / far / 2 + 0.5) * S, 20 + S - (Math.max(-3.5, Math.min(3.5, g[v])) / 7 + 0.5) * S] as const;
        box(x, 20, S, S, `${name} · PLACE → SPEED ↑`);
        c.strokeStyle = 'rgba(203,213,225,0.2)';
        c.beginPath();
        c.moveTo(x, 20 + S / 2);
        c.lineTo(x + S, 20 + S / 2);
        c.stroke();
        dot(...at(b), 6, '#22d3ee');
        dot(...at(a), 4, '#ffffff');
      });
      return { title: 'THE VIEW FROM 7D', tag: 'WHERE, AND HOW FAST', caption: 'Three numbers for place, three for speed. Bring the white point onto the cyan one in both pictures. Physicists call this phase space.' };
    }
    if (this.lockIndex === 2) {
      const R = Math.min(w, h) / 2 - 16, pt = (i: number) => [w / 2 + Math.cos((i / 6) * Math.PI * 2 - Math.PI / 2) * R, h / 2 + 4 + Math.sin((i / 6) * Math.PI * 2 - Math.PI / 2) * R] as const;
      for (let a = 0; a < 6; a++)
        for (let b = a + 1; b < 6; b++) {
          c.strokeStyle = this.court.matters(a, b) ? 'rgba(253,230,138,0.6)' : 'rgba(148,163,184,0.18)';
          c.beginPath();
          c.moveTo(...pt(a));
          c.lineTo(...pt(b));
          c.stroke();
        }
      AXES.forEach((n, i) => {
        dot(...pt(i), 9, i === this.court.lit ? '#ffffff' : i < 3 ? '#92700f' : '#6b21a8');
        c.fillStyle = i === this.court.lit ? '#000' : '#fff';
        c.fillText(n, pt(i)[0] - 3, pt(i)[1] + 3);
      });
      return { title: 'THE VIEW FROM 7D', tag: 'FIFTEEN WAYS TO TURN', caption: 'In our space there are 3 flat planes to turn in. With six directions there are 6 × 5 ÷ 2 = 15: one for every line here.' };
    }
    if (this.lockIndex === 3) {
      this.lane.drawMap(c, 10, 8, w - 20, h - 16);
      return { title: 'THE VIEW FROM 7D', tag: 'THE LADDER IS A POINT', caption: 'Bright: everywhere the ladder’s middle can be at this angle. Turn it, and the map changes shape. Robots find their way through maps like this.' };
    }
    if (this.lockIndex === 4) {
      for (let b = 0; b < 4; b++) {
        const y = 24 + b * ((h - 30) / 4), land = this.kites.landed[b];
        c.fillStyle = this.chime * 2 + this.window === b ? '#ffffff' : 'rgba(203,213,225,0.6)';
        c.fillText(`${b >> 1 ? 'CHIME' : '·····'} ${b & 1 ? 'WINDOW' : '······'}  →  ${this.kites.tried[b] ? LAND_SAYS[land] : '?'}`, 14, y);
      }
      return { title: 'THE VIEW FROM 7D', tag: 'THE BUTTERFLY’S WING', caption: 'Edward Lorenz, 1963: exact rules, no luck, and still a hair’s difference at the start grows until it decides everything.' };
    }
    const n = this.lockIndex === 5 ? 6 : 1, k = this.merged;
    for (let i = 0; i < 1 << n; i++) {
      const a = (i / (1 << n)) * Math.PI * 2, R = h * 0.36;
      for (const s of [-1, 1]) dot(w / 2 + Math.cos(a) * R + s * k * 7, h / 2 + Math.sin(a) * R * 0.85, 2, s < 0 ? '#f5c451' : '#22d3ee');
    }
    return { title: 'THE VIEW FROM 7D', tag: this.lockIndex === 5 ? 'SIXTY-FOUR CORNERS' : 'ONE CHOICE', caption: this.lockIndex === 5 ? 'Every new direction doubles the corners: 64, then 128. Two lives, one light.' : 'One yard and one laddu. What you do next has two answers.' };
  }
}
