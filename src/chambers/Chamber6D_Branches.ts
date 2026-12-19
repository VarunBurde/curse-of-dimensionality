import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { loadPBRSet } from '../render/Environment';
import { Villager } from '../entities/Villager';
import { HumanStage } from './human/HumanStage';
import { roundDot } from './human/fold/roundDot';
import { glowMat, hut, mat, mountains, rock, slab, smooth, textSprite, tree } from './human/WorldKit';

/**
 * 6D · THE TREE OF CHOICES. Every choice splits the world into branches, side by side. You can
 * step sideways (Q / E) into the neighbouring branch, the world where the choice went the other
 * way. Things you carry come with you.
 *
 *  I    The calf and the gate (a choice): feed your laddu to the hungry calf blocking the lane,
 *       or give it to the gatekeeper, who opens the north gate. Both happened, in two branches:
 *       walk the lane in the branch where the calf moved, step across, go through the open gate.
 *  II   Three keys in three worlds: three villagers chose differently this morning (a felled tree,
 *       a flooded path, a cart in the way). Each key lies in one branch, at the end of a path that
 *       is blocked in that very branch: walk in another branch, step across at the end, take it.
 *  III  The rain festival (a choice): save the lamps or the garlands. Take a lit lamp from one
 *       branch and a fresh garland from the other to the shrine.
 *  IV   The bridge of three branches: the storm turned the north stream into a river and washed
 *       the bridge away. In each branch the villagers rebuilt a different third of it. Cross by
 *       stepping into the next branch where two parts overlap (you can't step onto nothing).
 *  V    The butterfly's wing: two tiny choices (ring the wind chime? open the hut's window?) make
 *       FOUR worlds. The breeze is a little different in each, so the kite carrying the garden-gate
 *       key fell somewhere different: over the wall, in the pond, in a tree… and in one world, on
 *       your side. Step through the four, take the key there, open the garden gate.
 *  BREAKOUT  Under the great banyan, hold SPACE: all the branches fold together.
 */

interface BranchDef {
  /** What happened in this branch. */
  label: string;
  /** Short name on the map, e.g. "FED THE CALF". */
  short: string;
  color: number;
  css: string;
}

const GOLD = 0xf5c451;
const CYAN = 0x22d3ee;
const PINK = 0xf472b6;

/** Walkable ground of the village (everything else is hedges and fields). */
const AREAS: [number, number, number, number][] = [
  [-8, 8, 10, 22], // start yard
  [-1.5, 1.5, 2.9, 10.1], // the lane
  [-8, 8, -1, 3], // courtyard
  [-1.5, 1.5, -1.7, -0.7], // the gateway
  [-5, 5, -16, -1.4], // the plaza
  [-18, -5, -11.5, -8.5], // west path
  [5, 18, -11.5, -8.5], // east path
  [-1.5, 1.5, -18, -15.9], // north path (south of the stream)
  [-1.5, 1.5, -31, -28], // north path (north of the stream)
  [-9, 9, -46, -30.9], // the banyan clearing
];

const CALF_LANE = new THREE.Vector3(0, 0, 6);
const CALF_YARD = new THREE.Vector3(5, 0, 1.2);
const PLAZA_GOAL = new THREE.Vector3(0, 0, -5);
const SHRINE_SPOT = new THREE.Vector3(3.9, 0, -3.9);
const BANYAN = new THREE.Vector3(0, 0, -39);
const LAMP_STALL = new THREE.Vector3(-8.5, 0, -10);
const GARLAND_STALL = new THREE.Vector3(8.5, 0, -10);

/** Lock IV: the river the storm made (along the north path), and each branch's third of the bridge. */
const RIVER6: [number, number] = [-28, -18];
const PLANK_Y = 0.3;
const BRIDGE_PARTS: { z0: number; z1: number; short: string; label: string; color: number; css: string }[] = [
  { z0: -22.2, z1: -17.6, short: 'NEAR END', label: 'THE POTTERS REBUILT THE NEAR END · planks from this bank', color: GOLD, css: '#f5c451' },
  { z0: -25.4, z1: -21.2, short: 'THE MIDDLE', label: 'THE WEAVERS REBUILT THE MIDDLE · planks out in the river', color: CYAN, css: '#22d3ee' },
  { z0: -28.4, z1: -24.4, short: 'FAR END', label: 'THE FARMERS REBUILT THE FAR END · planks to the far bank', color: PINK, css: '#f472b6' },
];

/** Lock V: the butterfly's wing, in the banyan clearing (south of a low garden wall). */
const GARDEN_WALL_Z = -35;
const CHOICE_STONE = new THREE.Vector3(-2.6, 0, -32.4);
const GARDEN_GATE = new THREE.Vector3(0, 0, -34.1);
const POND = new THREE.Vector3(6, 0, -33);
const KITE_TREE = new THREE.Vector3(-7.2, 0, -32.6);
const HUT6 = new THREE.Vector3(6.8, 0, -28.6);
type Landing = 'grass' | 'wall' | 'pond' | 'tree';
const LANDING_AT: Record<Landing, THREE.Vector3> = {
  grass: new THREE.Vector3(-4.2, 0.12, -33.9),
  wall: new THREE.Vector3(3.6, 0.12, -37.6),
  pond: new THREE.Vector3(6.2, -0.05, -33.1),
  tree: new THREE.Vector3(-7.0, 4.6, -32.4),
};
const LANDING_SAYS: Record<Landing, string> = {
  grass: 'ON YOUR SIDE, IN THE GRASS!',
  wall: 'OVER THE GARDEN WALL, OUT OF REACH',
  pond: 'IN THE MIDDLE OF THE POND',
  tree: 'STUCK HIGH IN THE TREE',
};

/** Lock II: each key lives in one branch, at the end of a path blocked in that same branch. */
const KEYS = [
  { name: 'GOLD KEY', branch: 0, pos: new THREE.Vector3(16.6, 0, -10), color: GOLD, css: '#f5c451' },
  { name: 'CYAN KEY', branch: 1, pos: new THREE.Vector3(-16.6, 0, -10), color: CYAN, css: '#22d3ee' },
  { name: 'PINK KEY', branch: 2, pos: new THREE.Vector3(0, 0, -29.6), color: PINK, css: '#f472b6' },
];

export class Chamber6D_Branches extends HumanStage {
  readonly meta = STAGE_CATALOG[6];

  // ---- branches ----
  private branches: BranchDef[] = [{ label: 'THIS MORNING (ONE WORLD, FOR NOW)', short: 'TODAY', color: 0xffffff, css: '#ffffff' }];
  private branch = 0;
  /** −1 = not chosen yet; 0 = fed the calf; 1 = gave the gatekeeper the laddu. */
  private calfChoice = -1;
  /** −1 = not chosen yet; 0 = saved the lamps; 1 = saved the garlands. */
  private rainChoice = -1;
  private rainAskT = 0;
  private flash = 0;
  private flashRing!: THREE.Mesh;
  private hemiTint!: THREE.HemisphereLight;
  private branchTag: THREE.Sprite | null = null;
  private branchTagKey = '';
  /** Which branch you were in when each earlier choice was left behind (for the tree picture). */
  private pathBranches = [0, 0, 0, 0];

  // ---- lock I ----
  private calfLane = new THREE.Group();
  private calfYard = new THREE.Group();
  private gateClosed = new THREE.Group();
  private gateOpen = new THREE.Group();
  private gatekeeper!: Villager;
  private gatekeeperAtGate!: Villager;

  // ---- lock II ----
  private blockers: THREE.Group[] = []; // per branch 0..2
  private keyMeshes: THREE.Group[] = [];
  private keyTags: THREE.Sprite[] = [];
  private keyTaken = [false, false, false];
  private keyPlaced = [false, false, false];
  private carrying: number[] = [];
  private carriedGroup = new THREE.Group();
  private keyholes: THREE.Mesh[] = [];
  private shrineDoor!: THREE.Mesh;
  private shrineOpen = false;

  // ---- lock III ----
  private rain!: THREE.Points;
  private lampsLit = new THREE.Group();
  private lampsOut = new THREE.Group();
  private garlandsFresh = new THREE.Group();
  private garlandsWet = new THREE.Group();
  private carryLamp = false;
  private carryGarland = false;
  private lampPlaced = false;
  private garlandPlaced = false;
  private altarLamp!: THREE.Group;
  private altarGarland!: THREE.Group;
  private flames: THREE.Mesh[] = [];

  // ---- lock IV ----
  private riverWater!: THREE.Mesh;
  private riverBed!: THREE.Mesh;
  private riverHedges: THREE.Mesh[] = [];
  private midPathDirt!: THREE.Mesh;
  private bridgeParts: THREE.Group[] = [];
  private riverSign!: THREE.Sprite;

  // ---- lock V: the butterfly's wing ----
  /** −1 = not chosen; 0 = no, 1 = yes. */
  private chimeChoice = -1;
  private windowChoice = -1;
  private asking = false;
  /** Which of the four worlds has the kite on your side. */
  private luckyBranch = 0;
  private landings: Landing[] = ['wall', 'pond', 'tree', 'grass'];
  private kites: THREE.Group[] = [];
  private flyingKite!: THREE.Group;
  private kiteKeyTaken = false;
  private carryKiteKey = false;
  private gardenGateOpen = false;
  private gardenGate!: THREE.Mesh;
  private chime!: THREE.Group;
  private shutter!: THREE.Mesh;
  private kiteSeen = new Set<number>();

  // ---- breakout ----
  private banyanGhosts: THREE.Group[] = [];

  protected sky() {
    return { top: 0x5b8fd6, horizon: 0xf5dcae, bottom: 0x4f4330, fog: 0xead6b2, fogNear: 45, fogFar: 150, sun: 0xfff0d0, sunI: 2.5, amb: 0xd6e4ff, ambI: 0.95 };
  }

  usablePowers(): PowerId[] {
    return ['branch'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 17), yaw: 0 };
  }

  /** Co-op: which branch you stand in (friends see it as your "W"). */
  getW(): number {
    return this.branch;
  }

  /** Co-op: a friend in another branch is only a faint ghost to you. */
  friendIsGhost(w: number): boolean {
    return Math.round(w) !== this.branch;
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    const lanes = [...AREAS, [-1.5,1.5,...RIVER6]];
    const road = (x: number, z: number) => Number(lanes.some(([l,r,s,n]) =>
      x >= l && x <= r && z-10 >= s && z-10 <= n));
    r.add(slab(120, 120, 0x7fa35a, 0, .6, road).translateZ(-10));
    r.add(mountains(16, 115));
    for (const a of AREAS) this.floors.push({ rect: a, y: 0 });
    // The north path across the stream: plain ground until the storm (lock IV) makes it a river
    this.floors.push({ rect: [-1.5, 1.5, RIVER6[0], RIVER6[1]], y: 0, on: () => this.lockIndex < 3 });
    // Dirt paths on the walkable ground
    const dirt = mat(0xf5cf9d, loadPBRSet('concrete_wall_008', 1));
    dirt.normalScale.setScalar(.38);
    for (const [x0, x1, z0, z1] of AREAS) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), dirt);
      const uv = p.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x0+uv.getX(i)*(x1-x0))/5, (uv.getY(i)*(z1-z0)-z1)/5);
      }
      p.rotation.x = -Math.PI / 2;
      p.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
      p.receiveShadow = true;
      r.add(p);
    }
    this.midPathDirt = new THREE.Mesh(new THREE.PlaneGeometry(3, RIVER6[1] - RIVER6[0]), dirt);
    this.midPathDirt.rotation.x = -Math.PI / 2;
    this.midPathDirt.position.set(0, 0.012, (RIVER6[0] + RIVER6[1]) / 2);
    r.add(this.midPathDirt);
    this.buildHedges();
    this.buildLockI();
    this.buildLockII();
    this.buildLockIII();
    this.buildBridge();
    this.buildButterfly();
    this.buildBanyan();

    // Fields, trees and rocks outside the village
    const outside: [number, number, number][] = [[-14, 16, 5], [14, 18, 6], [-24, -2, 6], [24, 2, 5.5], [-22, -24, 6], [22, -26, 7], [-14, -40, 6], [15, -42, 6.5]];
    for (const [x, z, h] of outside) {
      const t = tree(h, 0x3f8f4a, 0x6b4a2b, Math.random() < 0.3 ? 'palm' : 'round');
      t.position.set(x, 0, z);
      r.add(t);
    }
    for (let i = 0; i < 14; i++) {
      const k = rock(0.4 + Math.random() * 0.5);
      k.position.set((Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 14), 0, -40 + Math.random() * 60);
      r.add(k);
    }

    // The sideways-step flash
    this.flashRing = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false }));
    r.add(this.flashRing);
    this.hemiTint = new THREE.HemisphereLight(0xffffff, 0x000000, 0);
    r.add(this.hemiTint);
    r.add(this.carriedGroup);

    // Spots
    this.spots.push({
      pos: new THREE.Vector3(0, 0, 8.2),
      radius: 2.8,
      prompt: () => (this.lockIndex === 0 && this.calfChoice < 0 ? 'The calf looks hungry… (you have one laddu)' : null),
      use: () => this.askCalf(),
    });
    this.spots.push({
      pos: new THREE.Vector3(-4.6, 0, 13),
      radius: 2.6,
      prompt: () => (this.lockIndex === 0 && this.calfChoice < 0 ? 'Talk to the gatekeeper' : null),
      use: () => this.askCalf(),
    });
    KEYS.forEach((k, i) => {
      this.spots.push({
        pos: k.pos,
        radius: 1.9,
        prompt: () => {
          if (this.lockIndex !== 1 || this.keyTaken[i]) return null;
          return this.branch === k.branch ? `Pick up the ${k.name}` : `The ${k.name} is only a ghost here (Q / E to its branch)`;
        },
        use: () => {
          if (this.branch !== k.branch) {
            this.ctx.notifyCenterToast(`YOUR HAND GOES RIGHT THROUGH IT! THE ${k.name} LIVES IN THE BRANCH WITH ${['THE FELLED TREE', 'THE FLOOD', 'THE CART'][k.branch]}`, 2.6);
            return;
          }
          this.keyTaken[i] = true;
          this.carrying.push(i);
          this.ctx.audio.playPulse(990, 0.12, 'triangle');
          this.ctx.notifyCenterToast(`YOU HAVE THE ${k.name}! IT COMES WITH YOU INTO EVERY BRANCH`, 2.2);
        },
      });
    });
    this.spots.push({
      pos: SHRINE_SPOT,
      radius: 2.4,
      prompt: () => {
        if (this.lockIndex === 1) return this.carrying.length > 0 ? `Put ${this.carrying.length === 1 ? 'the key' : `${this.carrying.length} keys`} in the shrine door` : null;
        if (this.lockIndex === 2) {
          if (this.carryLamp) return 'Put the lit lamp on the shrine';
          if (this.carryGarland) return 'Hang the fresh garland on the shrine';
        }
        return null;
      },
      use: () => this.useShrine(),
    });
    this.spots.push({
      pos: LAMP_STALL,
      radius: 2.4,
      prompt: () => {
        if (this.lockIndex !== 2 || this.rainChoice < 0 || this.carryLamp || this.lampPlaced) return null;
        return this.branch === 0 ? 'Take a lit lamp' : 'Look at the lamps';
      },
      use: () => {
        if (this.branch === 0) {
          this.carryLamp = true;
          this.ctx.audio.playPulse(880, 0.1, 'triangle');
          this.ctx.notifyCenterToast('A LIT LAMP! IT KEEPS BURNING IN EVERY BRANCH YOU CARRY IT TO', 2.2);
        } else {
          this.ctx.notifyCenterToast('THE RAIN PUT THESE LAMPS OUT. IN ANOTHER BRANCH, SOMEONE SAVED THEM…', 2.6);
        }
      },
    });
    this.spots.push({
      pos: GARLAND_STALL,
      radius: 2.4,
      prompt: () => {
        if (this.lockIndex !== 2 || this.rainChoice < 0 || this.carryGarland || this.garlandPlaced) return null;
        return this.branch === 1 ? 'Take a fresh garland' : 'Look at the garlands';
      },
      use: () => {
        if (this.branch === 1) {
          this.carryGarland = true;
          this.ctx.audio.playPulse(880, 0.1, 'triangle');
          this.ctx.notifyCenterToast('A FRESH MARIGOLD GARLAND!', 2);
        } else {
          this.ctx.notifyCenterToast('THESE GARLANDS ARE SOAKED AND BROWN. IN ANOTHER BRANCH, SOMEONE CARRIED THEM INSIDE…', 2.8);
        }
      },
    });
  }

  private hedge(x0: number, x1: number, z0: number, z1: number, h = 1.3): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, x1 - x0), h, Math.max(0.6, z1 - z0)), mat(0x2f6b34));
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    this.root.add(m);
    return m;
  }

  private buildHedges(): void {
    // Start yard
    this.hedge(-8.8, -8.2, 10, 22.6);
    this.hedge(8.2, 8.8, 10, 22.6);
    this.hedge(-8.8, 8.8, 22.3, 22.9);
    // Houses either side of the lane
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const h = hut(5.6, 3.2, 2.6, side < 0 ? 0xe2c9a0 : 0xd9b98a, i ? 0x9c4a2e : 0x7c3a22);
        h.position.set(side * 4.9, 0, 4.7 + i * 3.6);
        h.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        this.root.add(h);
      }
    }
    // Courtyard sides and the north wall with its gateway
    this.hedge(-8.8, -8.2, -1, 3);
    this.hedge(8.2, 8.8, -1, 3);
    const wall = mat(0xbfae8a);
    for (const [x0, x1] of [[-8.8, -1.6], [1.6, 8.8]] as [number, number][]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2.4, 0.6), wall);
      m.position.set((x0 + x1) / 2, 1.2, -1.2);
      m.castShadow = true;
      this.root.add(m);
    }
    for (const x of [-1.85, 1.85]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.8), mat(0xa8936b));
      post.position.set(x, 1.6, -1.2);
      post.castShadow = true;
      this.root.add(post);
    }
    // Plaza edges (gaps for the paths and the shrine)
    this.hedge(-5.6, -5.0, -8.4, -1.4);
    this.hedge(-5.6, -5.0, -16.6, -11.6);
    this.hedge(5.0, 5.6, -16.6, -11.6);
    this.hedge(5.0, 5.6, -8.4, -6.2);
    this.hedge(-5.6, -1.6, -16.6, -16.0);
    this.hedge(1.6, 5.6, -16.6, -16.0);
    // Paths
    for (const side of [-1, 1]) {
      this.hedge(side < 0 ? -18.6 : 5, side < 0 ? -5 : 18.6, -8.4, -7.8);
      this.hedge(side < 0 ? -18.6 : 5, side < 0 ? -5 : 18.6, -12.2, -11.6);
      this.hedge(side < 0 ? -18.6 : 18.0, side < 0 ? -18.0 : 18.6, -12.2, -7.8);
    }
    // North path hedges; the stretch over the stream is washed away by the storm (lock IV)
    for (const [x0, x1] of [[-2.2, -1.6], [1.6, 2.2]] as [number, number][]) {
      this.hedge(x0, x1, -31, RIVER6[0] - 0.4);
      this.hedge(x0, x1, RIVER6[1] + 0.4, -16);
      this.riverHedges.push(this.hedge(x0, x1, RIVER6[0] - 0.4, RIVER6[1] + 0.4));
    }
    // Clearing
    this.hedge(-9.6, -1.6, -31.2, -30.6);
    this.hedge(1.6, 9.6, -31.2, -30.6);
    this.hedge(-9.6, -9.0, -46.6, -30.6);
    this.hedge(9.0, 9.6, -46.6, -30.6);
    this.hedge(-9.6, 9.6, -46.6, -46.0);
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

  private buildLockI(): void {
    // The calf: blocking the lane (before the choice, and in the branch where you kept the sweet)
    this.calfLane.add(this.buildCalf());
    this.calfLane.position.copy(CALF_LANE);
    this.calfLane.rotation.y = Math.PI / 2;
    this.calfYard.add(this.buildCalf());
    this.calfYard.position.copy(CALF_YARD);
    this.calfYard.rotation.y = 2.4;
    const laddu = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xf59e0b));
    laddu.position.set(0, 0.1, 1.3);
    this.calfYard.add(laddu);
    this.root.add(this.calfLane, this.calfYard);
    this.walls.push({ rect: [-1.5, 1.5, CALF_LANE.z - 0.8, CALF_LANE.z + 0.8], on: () => this.calfBlocks() });

    // The gatekeeper: at his window (before), and at the open gate (in the branch where he got the sweet)
    const hutG = hut(3.4, 3.4, 2.4, 0xe8d3a8, 0x8b3a1e);
    hutG.position.set(-5.9, 0, 15.5);
    hutG.rotation.y = Math.PI / 2;
    this.root.add(hutG);
    this.gatekeeper = new Villager(0x1d4ed8, 0x8d5a3b, 0x1f1a17, 1.75);
    this.gatekeeper.position.set(-4.4, 0, 13.4);
    this.gatekeeper.rotation.y = Math.PI / 2;
    this.root.add(this.gatekeeper);
    this.gatekeeperAtGate = new Villager(0x1d4ed8, 0x8d5a3b, 0x1f1a17, 1.75);
    this.gatekeeperAtGate.position.set(2.8, 0, 0.2);
    this.gatekeeperAtGate.rotation.y = -0.6;
    this.root.add(this.gatekeeperAtGate);
    const keeperSign = textSprite('THE GATEKEEPER', '#bfdbfe', 2.8, '“A sweet, and I open the gate!”');
    keeperSign.position.set(-4.4, 2.6, 13.4);
    this.root.add(keeperSign);

    // The north gate: two wooden leaves
    for (const side of [-1, 1]) {
      const closed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.2), mat(0x7c2d12));
      closed.position.set(side * 0.78, 1.3, -1.2);
      closed.castShadow = true;
      this.gateClosed.add(closed);
      const open = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.2), mat(0x7c2d12));
      open.position.set(side * 1.6, 1.3, -1.95);
      open.rotation.y = side * Math.PI / 2;
      this.gateOpen.add(open);
    }
    this.root.add(this.gateClosed, this.gateOpen);
    this.walls.push({ rect: [-1.6, 1.6, -1.5, -0.9], on: () => !this.gateIsOpen() });
    const gateSign = textSprite('THE NORTH GATE', '#fde68a', 2.8, 'locked by the gatekeeper');
    gateSign.position.set(0, 3.6, -1.0);
    this.root.add(gateSign);
  }

  private buildLockII(): void {
    // Blockers: branch 0 a felled tree on the EAST path, branch 1 a flood on the WEST path,
    // branch 2 the potter's cart on the NORTH path
    const felled = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5, 8), mat(0x6b4423));
    trunk.rotation.x = Math.PI / 2;
    trunk.position.set(10, 0.5, -10);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), mat(0x3a9440));
    leaves.position.set(10, 1.0, -12.4);
    felled.add(trunk, leaves);
    const flood = new THREE.Group();
    const water = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 3.2), new THREE.MeshStandardMaterial({ color: 0x3b8fc2, roughness: 0.15, transparent: true, opacity: 0.85 }));
    water.position.set(-11, 0.12, -10);
    flood.add(water);
    const cart = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 2.2), mat(0x9a6a3a));
    bed.position.set(0, 0.95, -22);
    const pots: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat(0xb45309));
      p.position.set(-0.8 + (i % 3) * 0.8, 1.55, -22.5 + Math.floor(i / 3) * 0.9);
      pots.push(p);
    }
    const wheelA = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 6, 16), mat(0x4a2f1c));
    wheelA.position.set(-1.35, 0.55, -22);
    wheelA.rotation.y = Math.PI / 2;
    const wheelB = wheelA.clone();
    wheelB.position.x = 1.35;
    cart.add(bed, ...pots, wheelA, wheelB);
    this.blockers = [felled, flood, cart];
    for (const b of this.blockers) {
      b.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      this.root.add(b);
    }
    this.walls.push({ rect: [7.4, 12.6, -11.5, -8.5], on: () => this.lockIndex === 1 && this.branch === 0 });
    this.walls.push({ rect: [-13.5, -8.5, -11.5, -8.5], on: () => this.lockIndex === 1 && this.branch === 1 });
    this.walls.push({ rect: [-1.5, 1.5, -23.3, -20.7], on: () => this.lockIndex === 1 && this.branch === 2 });

    // The keys: each only in its own branch
    KEYS.forEach((k) => {
      const g = new THREE.Group();
      const m = glowMat(k.color);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 18), m);
      bow.position.y = 0.45;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), m);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(0.55, 0.45, 0);
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.06), m);
      tooth.position.set(0.8, 0.33, 0);
      g.add(bow, shaft, tooth);
      g.position.copy(k.pos).setY(0.6);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.6, 10), mat(0xa8936b));
      ped.position.copy(k.pos).setY(0.3);
      this.root.add(ped, g);
      this.keyMeshes.push(g);
      const tag = textSprite(k.name, k.css, 2.6, `only in branch: ${['the felled tree', 'the flood', 'the cart'][k.branch]}`);
      tag.position.copy(k.pos).setY(2.6);
      this.root.add(tag);
      this.keyTags.push(tag);
    });

    // The shrine: three keyholes in its door
    const shrine = new THREE.Group();
    const stone = mat(0xd6c7a1);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.4), stone);
    body.position.set(7.4, 1.6, -3.8);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.6, 4), mat(0xb7791f));
    roof.position.set(7.4, 4.5, -3.8);
    roof.rotation.y = Math.PI / 4;
    shrine.add(body, roof);
    shrine.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    this.root.add(shrine);
    this.walls.push({ rect: [5.2, 9.6, -6.1, -1.5] });
    this.shrineDoor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.3, 1.8), mat(0x7c2d12));
    this.shrineDoor.position.set(5.2, 1.15, -3.8);
    this.root.add(this.shrineDoor);
    KEYS.forEach((k, i) => {
      const hole = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 14), glowMat(k.color, 0.4));
      hole.position.set(5.05, 1.9 - i * 0.45, -3.8);
      hole.rotation.y = Math.PI / 2;
      this.keyholes.push(hole);
      this.root.add(hole);
    });
    const shrineSign = textSprite('THE SHRINE OF THREE KEYS', '#fde68a', 3.4, 'gold · cyan · pink');
    shrineSign.position.set(5.0, 3.9, -3.8);
    this.root.add(shrineSign);
  }

  private lamp(lit: boolean): THREE.Group {
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xb45309, { side: THREE.DoubleSide }));
    bowl.rotation.x = Math.PI;
    bowl.position.y = 0.14;
    g.add(bowl);
    if (lit) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), glowMat(0xffb84d));
      flame.position.y = 0.3;
      this.flames.push(flame);
      g.add(flame);
    }
    return g;
  }

  private garland(fresh: boolean): THREE.Group {
    const g = new THREE.Group();
    const col = fresh ? 0xf59e0b : 0x7a5a2a;
    const m = mat(col);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), m);
      b.position.set(Math.cos(a) * 0.32, 0.42 + Math.sin(a) * 0.32 * 0.6, 0);
      g.add(b);
    }
    return g;
  }

  private buildLockIII(): void {
    // Stalls on the plaza side of the west and east paths
    for (const [p, label] of [
      [LAMP_STALL, 'OIL LAMPS'],
      [GARLAND_STALL, 'MARIGOLD GARLANDS'],
    ] as [THREE.Vector3, string][]) {
      this.walls.push({ rect: [p.x - 1.1, p.x + 1.1, p.z - 1.5, p.z - 0.5] });
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.0), mat(0x8b5a2b));
      table.position.set(p.x, 0.4, p.z - 1.0);
      table.castShadow = true;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.6), mat(0xdc2626));
      canopy.position.set(p.x, 2.2, p.z - 1.0);
      this.root.add(table, canopy);
      for (const dx of [-1.2, 1.2]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), mat(0x4a2f1c));
        pole.position.set(p.x + dx, 1.1, p.z - 0.3);
        this.root.add(pole);
      }
      const sign = textSprite(label, '#fde68a', 2.6);
      sign.position.set(p.x, 3.0, p.z - 1.0);
      this.root.add(sign);
    }
    for (let i = 0; i < 4; i++) {
      const a = this.lamp(true);
      a.position.set(LAMP_STALL.x - 0.75 + i * 0.5, 0.8, LAMP_STALL.z - 1.0);
      this.lampsLit.add(a);
      const b = this.lamp(false);
      b.position.copy(a.position);
      this.lampsOut.add(b);
      const g = this.garland(true);
      g.position.set(GARLAND_STALL.x - 0.75 + i * 0.5, 0.8, GARLAND_STALL.z - 1.0);
      g.scale.setScalar(0.7);
      this.garlandsFresh.add(g);
      const w = this.garland(false);
      w.position.copy(g.position);
      w.scale.setScalar(0.7);
      this.garlandsWet.add(w);
    }
    this.root.add(this.lampsLit, this.lampsOut, this.garlandsFresh, this.garlandsWet);
    // On the shrine once placed
    this.altarLamp = this.lamp(true);
    this.altarLamp.position.set(4.95, 0.9, -2.7);
    this.altarGarland = this.garland(true);
    this.altarGarland.position.set(5.0, 1.6, -3.8);
    this.altarGarland.rotation.y = Math.PI / 2;
    this.altarLamp.visible = false;
    this.altarGarland.visible = false;
    this.root.add(this.altarLamp, this.altarGarland);

    // Rain
    const n = 1400;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([(Math.random() - 0.5) * 40, Math.random() * 18, (Math.random() - 0.5) * 40], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.rain = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfdbfe, size: 0.1, map: roundDot(), transparent: true, opacity: 0.75, depthWrite: false }));
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.root.add(this.rain);
  }

  /** Lock IV: the storm's river across the north path, and three thirds of a bridge (one per branch). */
  private buildBridge(): void {
    const len = RIVER6[1] - RIVER6[0];
    const mid = (RIVER6[0] + RIVER6[1]) / 2;
    this.riverBed = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, len), mat(0x5c4a33));
    this.riverBed.position.set(0, -1.1, mid);
    this.riverWater = new THREE.Mesh(
      new THREE.PlaneGeometry(26, len, 26, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b8fc2, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.88, flatShading: true })
    );
    this.riverWater.geometry.rotateX(-Math.PI / 2);
    this.riverWater.position.set(0, -0.32, mid);
    this.riverWater.receiveShadow = true;
    this.root.add(this.riverBed, this.riverWater);
    BRIDGE_PARTS.forEach((part) => {
      // Each part gets its own wood: one part is solid while the others are ghosts
      const wood = mat(0x8b5a2b);
      const g = new THREE.Group();
      for (let z = part.z1 - 0.2; z > part.z0; z -= 0.42) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.34), wood);
        p.position.set(0, PLANK_Y - 0.06, z);
        p.castShadow = true;
        p.receiveShadow = true;
        g.add(p);
      }
      const ropeMat = mat(part.color);
      for (const x of [-1.2, 1.2]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, part.z1 - part.z0, 6), ropeMat);
        rope.rotation.x = Math.PI / 2;
        rope.position.set(x, 1.0, (part.z0 + part.z1) / 2);
        g.add(rope);
        for (const z of [part.z0 + 0.15, part.z1 - 0.15]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), wood);
          post.position.set(x, 0.25, z);
          g.add(post);
        }
      }
      g.visible = false;
      this.bridgeParts.push(g);
      this.root.add(g);
    });
    BRIDGE_PARTS.forEach((part, i) => {
      // Once you've crossed (lock V and after), the families have finished the whole bridge
      this.floors.push({ rect: [-1.2, 1.2, part.z0, part.z1], y: PLANK_Y, on: () => this.lockIndex >= 4 || (this.lockIndex === 3 && this.branch === i) });
    });
    this.riverSign = textSprite('THE STORM’S NEW RIVER', '#bfdbfe', 3.2, 'each branch rebuilt a different part');
    this.riverSign.position.set(-5.2, 3.2, RIVER6[1] - 0.6);
    this.riverSign.visible = false;
    this.root.add(this.riverSign);
  }

  /** Lock V: the choice stone, the wind chime, the hut window, the pond, the tree, the kite(s). */
  private buildButterfly(): void {
    const r = this.root;
    // The low garden wall across the clearing, with a locked gate in the middle
    const stone = mat(0xb9a98a);
    for (const [x0, x1] of [
      [-9, -1.2],
      [1.2, 9],
    ] as [number, number][]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.4, 0.6), stone);
      w.position.set((x0 + x1) / 2, 0.7, GARDEN_WALL_Z);
      w.castShadow = true;
      w.receiveShadow = true;
      r.add(w);
      this.walls.push({ rect: [x0, x1, GARDEN_WALL_Z - 0.3, GARDEN_WALL_Z + 0.3], top: 1.4 });
    }
    this.gardenGate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.18), mat(0x7c4a24));
    this.gardenGate.position.set(0, 0.8, GARDEN_WALL_Z);
    r.add(this.gardenGate);
    this.walls.push({ rect: [-1.2, 1.2, GARDEN_WALL_Z - 0.3, GARDEN_WALL_Z + 0.3], top: 1.4, on: () => !this.gardenGateOpen });
    const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.1), glowMat(GOLD));
    lockMesh.position.set(0, 0.9, 0.12);
    this.gardenGate.add(lockMesh);
    const gateSign = textSprite('THE GARDEN GATE', '#fde68a', 2.8, 'its key was on a kite…');
    gateSign.position.set(0, 2.6, GARDEN_WALL_Z + 0.6);
    r.add(gateSign);

    // The choice stone and the wind chime beside it
    const cs = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 8), mat(0x9ca3af));
    cs.position.set(CHOICE_STONE.x, 0.45, CHOICE_STONE.z);
    r.add(cs);
    this.walls.push({ rect: [CHOICE_STONE.x - 0.55, CHOICE_STONE.x + 0.55, CHOICE_STONE.z - 0.55, CHOICE_STONE.z + 0.55], top: 0.9 });
    const csSign = textSprite('THE CHOICE STONE', '#e9d5ff', 2.4, 'two tiny choices');
    csSign.position.set(CHOICE_STONE.x, 2.1, CHOICE_STONE.z);
    r.add(csSign);
    this.chime = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), mat(0x6b4a2b));
    post.position.y = 1.2;
    this.chime.add(post);
    for (let i = 0; i < 5; i++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45 + i * 0.07, 6), mat(0xd4af37, { metalness: 0.7, roughness: 0.3 }));
      tube.position.set(0.18 + (i - 2) * 0.09, 2.05 - i * 0.03, 0);
      tube.name = 'tube';
      this.chime.add(tube);
    }
    this.chime.position.set(CHOICE_STONE.x - 1.1, 0, CHOICE_STONE.z + 0.6);
    r.add(this.chime);

    // A hut by the clearing, its window open or shut depending on the branch
    const h = hut(3.4, 3, 2.4, 0xd9b98a, 0x9c4a2e);
    h.position.copy(HUT6);
    h.rotation.y = Math.PI;
    r.add(h);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), mat(0x1f1308));
    frame.position.set(HUT6.x + 1.0, 1.4, HUT6.z - 1.52);
    frame.rotation.y = Math.PI;
    r.add(frame);
    this.shutter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.06), mat(0x8b5a2b));
    this.shutter.position.set(HUT6.x + 1.0, 1.4, HUT6.z - 1.56);
    r.add(this.shutter);

    // The pond and the tall tree (the same in every branch)
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), new THREE.MeshStandardMaterial({ color: 0x3b8fc2, roughness: 0.15, transparent: true, opacity: 0.9 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(POND.x, 0.03, POND.z);
    r.add(pond);
    this.walls.push({ rect: [POND.x - 1.5, POND.x + 1.5, POND.z - 1.5, POND.z + 1.5], top: 0.3 });
    const t = tree(6.2, 0x2f7d32, 0x6b4423, 'round');
    t.position.copy(KITE_TREE);
    r.add(t);
    this.walls.push({ rect: [KITE_TREE.x - 0.5, KITE_TREE.x + 0.5, KITE_TREE.z - 0.5, KITE_TREE.z + 0.5] });

    // The kite: flying before the choice; one landed kite per branch afterwards
    const makeKite = () => {
      const g = new THREE.Group();
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide, roughness: 0.6 }));
      sail.rotation.z = Math.PI / 4;
      sail.scale.y = 1.4;
      g.add(sail);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.75, 0.04), mat(0x3f2a14));
      g.add(cross);
      for (let i = 0; i < 4; i++) {
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.02), mat(i % 2 ? 0xfacc15 : 0x22d3ee));
        bow.position.set(0, -0.95 - i * 0.28, 0);
        bow.rotation.z = i % 2 ? 0.4 : -0.4;
        g.add(bow);
      }
      const key = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 18), glowMat(GOLD));
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), glowMat(GOLD));
      bar.position.x = 0.22;
      key.add(ring, bar);
      key.position.set(0.15, -0.5, 0.05);
      key.name = 'key';
      g.add(key);
      return g;
    };
    this.flyingKite = makeKite();
    this.flyingKite.position.set(0, 8.5, -33);
    r.add(this.flyingKite);
    for (let i = 0; i < 4; i++) {
      const k = makeKite();
      k.visible = false;
      this.kites.push(k);
      r.add(k);
    }

    this.spots.push({
      pos: CHOICE_STONE,
      radius: 2.4,
      prompt: () => (this.lockIndex === 4 && this.windowChoice < 0 && !this.asking ? 'Sit at the choice stone' : null),
      use: () => this.askButterfly(),
    });
    this.spots.push({
      pos: LANDING_AT.grass.clone().setY(0),
      radius: 1.8,
      prompt: () =>
        this.lockIndex === 4 && this.windowChoice >= 0 && !this.kiteKeyTaken && this.branch === this.luckyBranch ? 'Take the key from the kite' : null,
      use: () => {
        this.kiteKeyTaken = true;
        this.carryKiteKey = true;
        this.ctx.audio.playPulse(784, 0.18, 'triangle');
        this.ctx.notifyCenterToast('YOU HAVE THE GARDEN-GATE KEY!', 1.8);
      },
    });
    this.spots.push({
      pos: GARDEN_GATE,
      radius: 2.0,
      prompt: () => (this.lockIndex === 4 && this.carryKiteKey ? 'Open the garden gate' : null),
      use: () => {
        this.carryKiteKey = false;
        this.gardenGateOpen = true;
        this.ctx.audio.playLockChime(2);
      },
    });
  }

  private askButterfly(): void {
    if (this.windowChoice >= 0 || this.asking) return;
    this.asking = true;
    this.ctx.ask('A little breeze is blowing. Tiny choice number one: do you ring the wind chime?', [
      { label: 'Ring the wind chime', run: () => this.askWindow(1) },
      { label: 'Leave it quiet', run: () => this.askWindow(0) },
    ]);
  }

  private askWindow(chime: number): void {
    this.chimeChoice = chime;
    this.ctx.ask('Tiny choice number two: the hut’s window is shut. Do you open it?', [
      { label: 'Open the window', run: () => this.makeButterflyChoice(chime, 1) },
      { label: 'Leave it shut', run: () => this.makeButterflyChoice(chime, 0) },
    ]);
  }

  /** Two tiny choices → four worlds. The kite lands somewhere different in each. */
  private makeButterflyChoice(chime: number, window: number, remote = false): void {
    if (this.windowChoice >= 0) return;
    this.asking = false;
    this.chimeChoice = chime;
    this.windowChoice = window;
    const start = chime * 2 + window;
    // The world you start in never has the kite on your side: you must go and look
    this.luckyBranch = (start + 2) % 4;
    const others: Landing[] = ['wall', 'pond', 'tree'];
    let n = start;
    this.landings = [0, 1, 2, 3].map((b) => (b === this.luckyBranch ? 'grass' : others[n++ % 3]));
    const name = (b: number) => `${Math.floor(b / 2) ? 'CHIME RANG' : 'CHIME QUIET'} · ${b % 2 ? 'WINDOW OPEN' : 'WINDOW SHUT'}`;
    const css = ['#f5c451', '#22d3ee', '#f472b6', '#a78bfa'];
    const col = [GOLD, CYAN, PINK, 0xa78bfa];
    this.setBranches([0, 1, 2, 3].map((b) => ({ label: `${name(b)} · the kite fell ${this.landings[b] === 'grass' ? 'on your side' : this.landings[b] === 'wall' ? 'over the wall' : this.landings[b] === 'pond' ? 'in the pond' : 'in the tree'}`, short: name(b), color: col[b], css: css[b] })));
    this.setBranch(start, true);
    this.kiteSeen = new Set([start]);
    if (!remote) {
      this.ctx.audio.playBreakoutRiser(6);
      this.ctx.narrate([
        'Whoosh! A gust snaps the kite string, and down it tumbles… And the world splits into FOUR: chime or no chime, window open or shut. Each tiny choice nudged the breeze a little differently.',
        'In each of the four worlds the kite landed somewhere else. Step through them (Q / E) and find the one where it fell on your side of the wall.',
      ]);
    }
  }

  private buildBanyan(): void {
    const make = () => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 6, 10), mat(0x6b4423));
      trunk.position.y = 3;
      g.add(trunk);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), mat(i % 2 ? 0x2f7d32 : 0x3a9440));
        c.position.set(Math.cos(a) * 3.2, 6.8 + (i % 2) * 0.8, Math.sin(a) * 3.2);
        c.scale.y = 0.6;
        g.add(c);
        // Aerial roots
        const root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), mat(0x7c5a3a));
        root.position.set(Math.cos(a + 0.5) * 4.6, 3, Math.sin(a + 0.5) * 4.6);
        g.add(root);
      }
      const top = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), mat(0x357f38));
      top.position.y = 8.6;
      top.scale.y = 0.55;
      g.add(top);
      return g;
    };
    const main = make();
    main.position.copy(BANYAN);
    main.traverse((o) => {
      (o as THREE.Mesh).castShadow = true;
    });
    this.root.add(main);
    this.walls.push({ rect: [BANYAN.x - 1.3, BANYAN.x + 1.3, BANYAN.z - 1.3, BANYAN.z + 1.3] });
    for (let i = 0; i < 4; i++) {
      const ghost = make();
      ghost.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: [GOLD, CYAN, PINK, 0xa78bfa][i], transparent: true, opacity: 0.1, depthWrite: false });
      });
      ghost.position.copy(BANYAN);
      ghost.visible = false;
      this.banyanGhosts.push(ghost);
      this.root.add(ghost);
    }
    const sign = textSprite('THE GREAT BANYAN', '#fde68a', 3.2, 'every branch grows from one trunk');
    sign.position.set(BANYAN.x, 3.2, BANYAN.z + 3);
    this.root.add(sign);
  }

  // ───────────── choices and branches ─────────────

  private calfBlocks(): boolean {
    if (this.lockIndex > 0) return false;
    return this.calfChoice < 0 || this.branch === 1;
  }

  private gateIsOpen(): boolean {
    if (this.lockIndex > 0) return true;
    return this.calfChoice >= 0 && this.branch === 1;
  }

  private askCalf(): void {
    if (this.calfChoice >= 0) return;
    this.ctx.ask('You have one laddu. The hungry calf is blocking the lane. The gatekeeper says he’ll open the north gate for a sweet. Who gets your laddu?', [
      { label: 'Give it to the hungry calf', run: () => this.makeCalfChoice(0) },
      { label: 'Keep it for the gatekeeper', run: () => this.makeCalfChoice(1) },
    ]);
  }

  private makeCalfChoice(choice: number): void {
    if (this.calfChoice >= 0) return;
    this.calfChoice = choice;
    this.setBranches([
      { label: 'THE CALF ATE YOUR LADDU · the lane is open, the gate is shut', short: 'FED THE CALF', color: GOLD, css: '#f5c451' },
      { label: 'THE GATEKEEPER GOT YOUR LADDU · the gate is open, the calf blocks the lane', short: 'GAVE THE GATEKEEPER', color: CYAN, css: '#22d3ee' },
    ]);
    this.setBranch(choice, true);
    this.ctx.grantPower('branch');
    this.ctx.narrate([
      choice === 0
        ? 'The calf munches happily and wanders off. The lane is open… but the gatekeeper shrugs: no sweet, no gate.'
        : 'The gatekeeper beams and swings the north gate open. But the calf is still standing in the lane, hungry and stubborn.',
      'But look closely: the world split in two! In one branch you fed the calf, in the other you fed the gatekeeper. Both are real. Press Q or E to step sideways into the other one.',
    ]);
  }

  private setBranches(defs: BranchDef[]): void {
    this.branches = defs;
    this.branch = Math.min(this.branch, defs.length - 1);
  }

  private setBranch(b: number, silent = false): void {
    this.branch = b;
    this.flash = 1;
    if (!silent) this.ctx.audio.playPulse(440 + b * 110, 0.12, 'sine');
    const def = this.branches[b];
    this.hemiTint.color.setHex(def.color);
  }

  private tryStep(dir: number): void {
    if (this.branches.length < 2) {
      this.ctx.notifyCenterToast(this.lockIndex === 0 ? 'THERE IS ONLY ONE WORLD… UNTIL YOU MAKE A CHOICE' : 'NO OTHER BRANCH HERE YET', 2);
      return;
    }
    const prev = this.branch;
    const next = (prev + dir + this.branches.length) % this.branches.length;
    this.branch = next;
    if (this.groundAt(this.pos.x, this.pos.z, this.pos.y) === null) {
      // There is no plank (or ground) under you in that branch: don't let anyone fall through
      this.branch = prev;
      this.ctx.notifyCenterToast('IN THAT BRANCH THERE’S NO PLANK UNDER YOU! STEP ACROSS WHERE TWO PARTS OF THE BRIDGE OVERLAP', 2.4);
      this.ctx.audio.playErrorThud();
      return;
    }
    if (this.blocked(this.pos.x, this.pos.z, this.pos.y)) {
      this.branch = prev;
      const why =
        this.lockIndex === 0 ? 'IN THAT BRANCH, THE CALF IS STANDING RIGHT WHERE YOU ARE!' : 'IN THAT BRANCH, SOMETHING IS STANDING RIGHT WHERE YOU ARE! MOVE A LITTLE FIRST';
      this.ctx.notifyCenterToast(why, 2);
      this.ctx.audio.playErrorThud();
      return;
    }
    this.branch = prev;
    this.setBranch(next);
    this.ctx.notifyCenterToast(`↔ ${this.branches[next].short}`, 1.4);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.tellOnce([
        'One village, one lane, one locked gate. And you have exactly one laddu. Go and look at the hungry calf in the lane.',
        'Every choice splits the world into branches, like a tree. Right now there is only one branch. Choose, and watch what happens.',
      ]);
    } else if (lock === 1) {
      this.pathBranches[0] = this.branch;
      this.setCheckpoint(new THREE.Vector3(0, 0, -5), 0);
      this.setBranches([
        { label: 'THE WOODCUTTER FELLED THE OLD TREE · it lies across the east path', short: 'FELLED TREE', color: GOLD, css: '#f5c451' },
        { label: 'THE FARMER OPENED THE DAM · the west path is flooded', short: 'THE FLOOD', color: CYAN, css: '#22d3ee' },
        { label: 'THE POTTER LEFT HIS CART · it blocks the north path', short: 'THE CART', color: PINK, css: '#f472b6' },
      ]);
      this.setBranch(2, true);
      this.ctx.narrate([
        'This morning three villagers each made a choice: the woodcutter, the farmer and the potter. Three choices, three branches of the same village.',
        'The shrine needs three keys. Each key lies in just ONE branch, and its path is blocked in that very branch. Walk the path in a branch where it’s clear, then step across at the end.',
      ]);
    } else if (lock === 2) {
      this.pathBranches[1] = this.branch;
      this.setCheckpoint(new THREE.Vector3(0, 0, -6), 0);
      this.setBranches([{ label: 'THE FESTIVAL · before the rain', short: 'FESTIVAL', color: 0xffffff, css: '#ffffff' }]);
      this.setBranch(0, true);
      this.rain.visible = true;
      this.rainAskT = 1.6;
      this.ctx.narrate(['The shrine is open, and the lamp festival is about to begin… but dark clouds roll in. Rain!']);
    } else if (lock === 3) {
      this.pathBranches[2] = this.branch;
      this.setCheckpoint(new THREE.Vector3(0, 0, -14), 0);
      // Anyone already across the stream runs back to the near bank before the storm: the river
      // must be crossed on the bridge (otherwise a friend waiting up north would skip it for everyone)
      if (this.pos.z < RIVER6[1] + 0.4) {
        this.respawn();
        this.ctx.notifyCenterToast('THE STORM! YOU RUN BACK TO THE NEAR BANK', 2.4);
      }
      this.setBranches(BRIDGE_PARTS.map((p) => ({ label: p.label, short: p.short, color: p.color, css: p.css })));
      this.setBranch(1, true);
      this.ctx.narrate([
        'The storm turned the little stream on the north path into a river, and washed the old bridge away. Afterwards, in each branch, a different family rebuilt a different part of it.',
        'Walk onto the planks, and when they run out, press Q or E to step into the branch where the next part was built. Only step where there’s a plank to land on!',
      ]);
    } else if (lock === 4) {
      this.pathBranches[3] = this.branch;
      if (this.pos.z < RIVER6[0]) this.setCheckpoint(new THREE.Vector3(0, 0, -30.4), 0);
      this.setBranches([{ label: 'THE BANYAN CLEARING · a kite is flying overhead', short: 'THE CLEARING', color: 0xffffff, css: '#ffffff' }]);
      this.setBranch(0, true);
      this.ctx.narrate([
        'A child is flying a red kite above the clearing. Tied to its tail is the key to the garden gate! The great banyan is just beyond that wall.',
        'Sit at the choice stone. You’ll make two tiny choices: so tiny, they can’t matter… can they?',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(0, 0, GARDEN_WALL_Z - 1.6), Math.PI);
      this.ctx.narrate([
        'The garden gate is open. Now walk on to the great banyan tree: all its branches grow from one trunk. Hold SPACE beneath it.',
      ]);
    }
  }

  private askRain(): void {
    this.ctx.ask('The rain is pouring down! You only have time to save ONE thing for the shrine. What do you save?', [
      { label: 'Cover the oil lamps', run: () => this.makeRainChoice(0) },
      { label: 'Carry the flower garlands inside', run: () => this.makeRainChoice(1) },
    ]);
  }

  private makeRainChoice(choice: number): void {
    if (this.rainChoice >= 0) return;
    this.rainChoice = choice;
    this.setBranches([
      { label: 'YOU SAVED THE LAMPS · lamps lit, garlands soaked', short: 'SAVED THE LAMPS', color: GOLD, css: '#f5c451' },
      { label: 'YOU SAVED THE GARLANDS · garlands fresh, lamps out', short: 'SAVED THE GARLANDS', color: PINK, css: '#f472b6' },
    ]);
    this.setBranch(choice, true);
    this.ctx.narrate([
      choice === 0 ? 'You threw your shawl over the lamps: they still burn! But the garlands are soaked brown.' : 'You carried the garlands inside: fresh and golden! But the rain put every lamp out.',
      'The shrine needs both. Luckily, in another branch, you chose the other way. Q / E.',
    ]);
  }

  private useShrine(): void {
    if (this.lockIndex === 1) {
      for (const i of this.carrying) this.keyPlaced[i] = true;
      this.carrying = [];
      this.ctx.audio.playLockChime(1);
      const n = this.keyPlaced.filter(Boolean).length;
      this.ctx.notifyCenterToast(n < 3 ? `${n} OF 3 KEYS IN THE DOOR` : 'ALL THREE KEYS!', 1.8);
    } else if (this.lockIndex === 2) {
      if (this.carryLamp) {
        this.carryLamp = false;
        this.lampPlaced = true;
      } else if (this.carryGarland) {
        this.carryGarland = false;
        this.garlandPlaced = true;
      }
      this.ctx.audio.playPulse(660, 0.12, 'triangle');
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    if (this.pressed(input, 'KeyQ')) this.tryStep(-1);
    if (this.pressed(input, 'KeyE')) this.tryStep(1);

    let prompt: string | undefined;
    let warp = this.flash * 0.4;
    let strain = 0;

    if (this.lockIndex === 0) {
      if (this.calfChoice >= 0 && this.gateIsOpen() && this.near(PLAZA_GOAL, 1.6)) this.solve(0);
      else if (this.pos.z < -1.5 && this.lockIndex === 0 && this.calfChoice >= 0) this.solve(0);
    } else if (this.lockIndex === 1) {
      if (this.keyPlaced.every(Boolean)) {
        this.shrineOpen = true;
        this.solve(1);
      }
    } else if (this.lockIndex === 2) {
      if (this.rainChoice < 0) {
        this.rainAskT -= dt;
        if (this.rainAskT <= 0) {
          this.rainAskT = 99;
          this.askRain();
        }
      }
      if (this.lampPlaced && this.garlandPlaced) this.solve(2);
    } else if (this.lockIndex === 3) {
      if (this.pos.z < RIVER6[0] - 0.6) this.solve(3);
      else if (this.pos.z < RIVER6[1] + 0.4 && this.pos.z > RIVER6[0] - 0.4) {
        // On the bridge: say when the next part starts here, in another branch
        const z = this.pos.z;
        const here = BRIDGE_PARTS[this.branch];
        const other = BRIDGE_PARTS.findIndex((p, i) => i !== this.branch && z >= p.z0 && z <= p.z1);
        if (other >= 0) prompt = `Q / E · THE ${BRIDGE_PARTS[other].short} IS BUILT HERE IN ANOTHER BRANCH`;
        else if (here && z < here.z0 + 0.9) prompt = 'THE PLANKS END… WALK BACK TO WHERE THE NEXT PART OVERLAPS';
      }
    } else if (this.lockIndex === 4) {
      if (this.gardenGateOpen) this.solve(4);
      else if (this.windowChoice >= 0) {
        this.kiteSeen.add(this.branch);
        const here = this.landings[this.branch];
        const kp = LANDING_AT[here];
        if (this.carryKiteKey) prompt = 'TAKE THE KEY TO THE GARDEN GATE';
        else if (Math.hypot(kp.x - this.pos.x, kp.z - this.pos.z) < 5 || here === 'tree' || here === 'wall')
          prompt = here === 'grass' ? 'THE KITE FELL ON YOUR SIDE IN THIS WORLD! TAKE THE KEY (SPACE)' : `IN THIS WORLD THE KITE FELL ${LANDING_SAYS[here]} · TRY ANOTHER (Q / E)`;
      }
    } else if (this.lockIndex === 5) {
      const k = this.holdToFinish(dt, input, BANYAN, 3.4, 2.8, 5);
      warp = Math.max(warp, k * 0.45);
      strain = k * 0.15;
      this.banyanGhosts.forEach((g, i) => {
        g.visible = true;
        // The other branches' banyans stand beside and behind it, and slide into it as you hold
        const spread = (1 - smooth(k)) * 9;
        const side = i % 2 ? 1 : -1;
        g.position.set(BANYAN.x + side * spread * (i < 2 ? 1 : 0.55), 0, BANYAN.z - 1.5 - (i < 2 ? 0 : spread * 0.5) + Math.sin(t + i) * 0.2);
      });
      if (this.near(BANYAN, 3.4)) prompt = k > 0 ? `THE BRANCHES ARE FOLDING TOGETHER… ${Math.round(k * 100)}%` : 'HOLD SPACE UNDER THE BANYAN';
    }

    this.animate(dt, t);

    const def = this.branches[this.branch];
    let metric = this.branches.length > 1 ? `BRANCH ${this.branch + 1} / ${this.branches.length} · ${def.label}` : def.label;
    if (this.lockIndex === 1) {
      const placed = this.keyPlaced.filter(Boolean).length;
      metric += `\nKEYS · carried ${this.carrying.length} · in the door ${placed} / 3`;
    } else if (this.lockIndex === 4 && this.windowChoice >= 0) {
      metric += `\nWORLDS LOOKED IN · ${this.kiteSeen.size} / 4${this.kiteKeyTaken ? ' · KEY ✓' : ''}`;
    } else if (this.lockIndex === 2 && this.rainChoice >= 0) {
      metric += `\nSHRINE · lamp ${this.lampPlaced ? '✓' : this.carryLamp ? '(carrying)' : '✗'} · garland ${this.garlandPlaced ? '✓' : this.carryGarland ? '(carrying)' : '✗'}`;
    }
    return {
      metricText: metric,
      centerPrompt: prompt,
      warpPulse: warp,
      strainLevel: strain || undefined,
      activePowers: this.flash > 0.05 ? ['branch'] : [],
    };
  }

  private setAlpha(g: THREE.Object3D, a: number): void {
    g.visible = a > 0.01;
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!m || Array.isArray(m)) return;
      const solid = a >= 0.99;
      if (m.transparent !== !solid) {
        m.transparent = !solid;
        m.needsUpdate = true;
      }
      m.opacity = a;
      m.depthWrite = solid;
    });
  }

  private animate(dt: number, t: number): void {
    this.gatekeeper.animate(dt,t,this.pos);
    this.gatekeeperAtGate.animate(dt,t,this.pos);
    const GHOST = 0.16;
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.flashRing.position.set(this.pos.x, this.pos.y + 1, this.pos.z);
    const fr = 1 + (1 - this.flash) * 9;
    this.flashRing.scale.setScalar(fr);
    (this.flashRing.material as THREE.MeshBasicMaterial).opacity = this.flash * 0.35;
    (this.flashRing.material as THREE.MeshBasicMaterial).color.setHex(this.branches[this.branch].color);
    this.hemiTint.intensity = this.branches.length > 1 ? 0.25 : 0;

    // Lock I: the calf and the gate, solid in this branch, ghostly in the other
    const choseYet = this.calfChoice >= 0;
    const l0 = this.lockIndex === 0;
    this.setAlpha(this.calfLane, !choseYet || (l0 && this.branch === 1) ? 1 : l0 ? GHOST : 0);
    this.setAlpha(this.calfYard, choseYet && (!l0 || this.branch === 0) ? 1 : choseYet ? GHOST : 0);
    this.setAlpha(this.gateClosed, this.gateIsOpen() ? (l0 && choseYet ? GHOST : 0) : 1);
    this.setAlpha(this.gateOpen, this.gateIsOpen() ? 1 : choseYet ? GHOST : 0);
    this.setAlpha(this.gatekeeper, !choseYet || (l0 && this.branch === 0) ? 1 : l0 ? GHOST : 0);
    this.setAlpha(this.gatekeeperAtGate, choseYet && (!l0 || this.branch === 1) ? 1 : choseYet ? GHOST : 0);
    this.calfYard.children[0].rotation.x = Math.sin(t * 3) * 0.05;

    // Lock II: blockers and keys
    const l1 = this.lockIndex === 1;
    this.blockers.forEach((b, i) => this.setAlpha(b, l1 ? (this.branch === i ? 1 : GHOST) : 0));
    this.keyMeshes.forEach((k, i) => {
      const there = !this.keyTaken[i] && this.lockIndex <= 1;
      this.setAlpha(k, there ? (l1 && this.branch === KEYS[i].branch ? 1 : l1 ? 0.22 : 0.22) : 0);
      k.rotation.y += dt * 1.5;
      k.position.y = 0.75 + Math.sin(t * 2 + i) * 0.1;
      this.keyTags[i].visible = there;
    });
    this.keyholes.forEach((h, i) => ((h.material as THREE.MeshBasicMaterial).opacity = this.keyPlaced[i] || this.lockIndex > 1 ? 1 : 0.35));
    if (this.shrineOpen || this.lockIndex > 1) this.shrineDoor.position.y = Math.max(-1.3, this.shrineDoor.position.y - dt * 1.4);

    // Carried things float in front of you
    this.carriedGroup.position.set(this.pos.x - Math.sin(this.heading) * 0.55, this.pos.y + 1.15, this.pos.z - Math.cos(this.heading) * 0.55);
    if (this.carriedGroup.children.length !== this.carrying.length + (this.carryLamp ? 1 : 0) + (this.carryGarland ? 1 : 0) + (this.carryKiteKey ? 1 : 0)) {
      // Free what the old carried copies used: their own materials (the shapes are shared with the
      // originals, so those stay), and a carried lamp's flame leaves the flicker list
      this.carriedGroup.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[];
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
      const gone = new Set<THREE.Object3D>();
      this.carriedGroup.traverse((o) => gone.add(o));
      this.flames = this.flames.filter((f) => !gone.has(f));
      this.carriedGroup.clear();
      this.carrying.forEach((i, n) => {
        const k = this.keyMeshes[i].clone();
        k.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.material = glowMat(KEYS[i].color);
        });
        k.position.set(n * 0.3 - 0.3, 0, 0);
        k.rotation.set(0, 0, 0);
        k.scale.setScalar(0.6);
        this.carriedGroup.add(k);
      });
      if (this.carryLamp) this.carriedGroup.add(this.lamp(true));
      if (this.carryKiteKey) {
        const key = this.kites[0].getObjectByName('key')!.clone();
        key.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.material = glowMat(GOLD);
        });
        key.scale.setScalar(1.6);
        this.carriedGroup.add(key);
      }
      if (this.carryGarland) {
        const g = this.garland(true);
        g.position.y = -0.4;
        g.scale.setScalar(0.6);
        this.carriedGroup.add(g);
      }
    }
    this.carriedGroup.rotation.y = this.heading;

    // Lock III: rain, lamps and garlands per branch
    const l2 = this.lockIndex >= 2;
    const chosen = this.rainChoice >= 0;
    const lampBranch = !chosen || this.branch === 0;
    this.setAlpha(this.lampsLit, l2 && lampBranch ? 1 : l2 && chosen ? GHOST : 0);
    this.setAlpha(this.lampsOut, l2 && chosen && !lampBranch ? 1 : 0);
    const garlandBranch = !chosen || this.branch === 1;
    this.setAlpha(this.garlandsFresh, l2 && garlandBranch ? 1 : l2 && chosen ? GHOST : 0);
    this.setAlpha(this.garlandsWet, l2 && chosen && !garlandBranch ? 1 : 0);
    this.altarLamp.visible = this.lampPlaced;
    this.altarGarland.visible = this.garlandPlaced;
    for (const f of this.flames) f.scale.set(1, 0.85 + Math.sin(t * 13 + f.id) * 0.15, 1);
    if (this.rain.visible) {
      this.rain.position.set(this.pos.x, 0, this.pos.z);
      const p = this.rain.geometry.attributes.position.array as Float32Array;
      for (let i = 1; i < p.length; i += 3) {
        p[i] -= dt * 14;
        if (p[i] < 0) p[i] += 18;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rain.visible = this.lockIndex === 2;
    }

    // Lock IV: the river, and each branch's third of the bridge (solid here, ghostly elsewhere)
    const l3 = this.lockIndex >= 3;
    this.riverWater.visible = l3;
    this.riverBed.visible = l3;
    this.midPathDirt.visible = !l3;
    this.riverHedges.forEach((h) => (h.visible = !l3));
    this.riverSign.visible = l3;
    this.bridgeParts.forEach((g, i) => this.setAlpha(g, l3 ? (this.lockIndex >= 4 || this.branch === i ? 1 : GHOST + 0.06) : 0));
    if (l3) {
      const wp = this.riverWater.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < wp.length; i += 3) wp[i + 1] = Math.sin(wp[i] * 0.8 + t * 1.6) * 0.05 + Math.cos(wp[i + 2] * 1.1 + t * 1.2) * 0.04;
      this.riverWater.geometry.attributes.position.needsUpdate = true;
    }

    // Lock V: the kite (flying, then landed somewhere different in each of four branches)
    const l4 = this.lockIndex === 4;
    const chose = this.windowChoice >= 0;
    this.flyingKite.visible = l4 && !chose;
    if (this.flyingKite.visible) {
      this.flyingKite.position.set(Math.sin(t * 0.7) * 2.5, 8.5 + Math.sin(t * 1.3) * 0.6, -33 + Math.cos(t * 0.5));
      this.flyingKite.rotation.z = Math.sin(t * 1.1) * 0.3;
    }
    this.kites.forEach((k, b) => {
      const on = l4 && chose && !(this.kiteKeyTaken && b === this.luckyBranch);
      if (!on) {
        k.visible = false;
        return;
      }
      const where = this.landings[b];
      const p = LANDING_AT[where];
      k.position.copy(p);
      k.rotation.set(where === 'tree' ? -0.3 : -Math.PI / 2 + 0.15, b * 0.7, where === 'tree' ? 0.4 : 0);
      if (where === 'pond') k.position.y = -0.02 + Math.sin(t * 2 + b) * 0.03;
      this.setAlpha(k, b === this.branch ? 1 : GHOST);
    });
    const ringing = l4 && chose ? Math.floor(this.branch / 2) === 1 : this.chimeChoice === 1 && this.lockIndex >= 4;
    this.chime.children.forEach((c, i) => {
      if (c.name === 'tube') c.rotation.z = ringing ? Math.sin(t * 9 + i) * 0.35 : 0;
    });
    const open = l4 && chose ? this.branch % 2 === 1 : this.windowChoice === 1 && this.lockIndex >= 4;
    this.shutter.rotation.y = open ? -1.4 : 0;
    this.shutter.position.x = HUT6.x + (open ? 1.45 : 1.0);
    if (this.gardenGateOpen || this.lockIndex > 4) this.gardenGate.position.y = Math.max(-1.0, this.gardenGate.position.y - dt * 1.2);

    // A tag over your head saying which branch you're in
    const key = `${this.lockIndex}:${this.branch}:${this.branches.length}`;
    if (key !== this.branchTagKey) {
      this.branchTagKey = key;
      if (this.branchTag) {
        this.root.remove(this.branchTag);
        this.branchTag.material.map?.dispose();
        this.branchTag.material.dispose();
      }
      this.branchTag = null;
      if (this.branches.length > 1) {
        const def = this.branches[this.branch];
        this.branchTag = textSprite(`BRANCH: ${def.short}`, def.css, 1.9);
        this.root.add(this.branchTag);
      }
    }
    if (this.branchTag) this.branchTag.position.set(this.pos.x, this.pos.y + 2.45, this.pos.z);
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        if (this.calfChoice < 0) return new THREE.Vector3(0, 0, 8.6);
        if (this.pos.z > 4.9) return this.branch === 0 ? new THREE.Vector3(0, 0, 3.5) : new THREE.Vector3(0, 0, 8.6);
        return this.gateIsOpen() ? PLAZA_GOAL : new THREE.Vector3(0, 0, 1.2);
      case 1: {
        if (this.carrying.length > 0 && this.keyTaken.every((tk, i) => tk || this.keyPlaced[i])) return SHRINE_SPOT;
        const next = KEYS.findIndex((_, i) => !this.keyTaken[i]);
        return next >= 0 ? KEYS[next].pos : SHRINE_SPOT;
      }
      case 2:
        if (this.carryLamp || this.carryGarland) return SHRINE_SPOT;
        if (!this.lampPlaced) return LAMP_STALL;
        if (!this.garlandPlaced) return GARLAND_STALL;
        return SHRINE_SPOT;
      case 3:
        return this.pos.z > RIVER6[1] + 0.4 ? new THREE.Vector3(0, 0, RIVER6[1] + 0.9) : new THREE.Vector3(0, 0, RIVER6[0] - 1.6);
      case 4: {
        if (this.windowChoice < 0) return CHOICE_STONE.clone().setZ(CHOICE_STONE.z + 1.2);
        if (this.carryKiteKey || this.kiteKeyTaken) return GARDEN_GATE.clone().setZ(GARDEN_GATE.z + 0.8);
        const here = this.landings[this.branch];
        return here === 'grass' ? LANDING_AT.grass.clone().setY(0) : LANDING_AT[here].clone().setY(0);
      }
      default:
        return new THREE.Vector3(BANYAN.x, 0, BANYAN.z + 2.4);
    }
  }

  protected hints(): string[] {
    return [
      'First choose: walk up to the calf in the lane and press SPACE. Then: in the branch where the calf moved away, walk through the lane into the courtyard. There, press Q or E to step into the branch where the gate is open, and walk north through it.',
      'Each key has a tag saying which branch it lives in. Its path is blocked in that branch, so walk it in a different branch (the blocker looks ghostly there), and press Q / E at the very end, next to the key. Then SPACE to take it, and bring the keys to the shrine door.',
      'Choose what to save. Then fetch a LIT lamp from the lamp stall (west) in the branch where you saved the lamps, and a FRESH garland from the garland stall (east) in the branch where you saved the garlands. SPACE at the shrine door puts each one there.',
      'The GOLD branch has the near end of the bridge, CYAN the middle, PINK the far end. Start in gold (Q / E on the bank), walk out to where the cyan planks begin (the prompt tells you), step into cyan, walk on, then step into pink where its planks begin, and walk to the far bank.',
      'Sit at the choice stone (SPACE) and make the two tiny choices. Then press Q or E to step through the four worlds. In one of them the kite (with the key) lies in the grass on YOUR side of the wall: take the key (SPACE) and press SPACE at the garden gate.',
      'Go through the open garden gate to the great banyan tree and hold SPACE under it.',
    ];
  }

  protected resetLockState(): void {
    // Co-op: keys, lamps and garlands are shared, so R only takes you back to the start
    if (this.teamSize > 1) return;
    if (this.lockIndex === 1) {
      // Keys you were carrying go back to their pedestals
      for (const i of this.carrying) this.keyTaken[i] = false;
      this.carrying = [];
    }
    if (this.lockIndex === 2) {
      this.carryLamp = false;
      this.carryGarland = false;
    }
    if (this.lockIndex === 4 && this.carryKiteKey) {
      this.carryKiteKey = false;
      this.kiteKeyTaken = false;
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'calf', kind: 'max', get: () => this.calfChoice, set: (v) => this.remoteCalf(Number(v)) },
      { key: 'rain', kind: 'max', get: () => this.rainChoice, set: (v) => this.remoteRain(Number(v)) },
      { key: 'keyTaken', kind: 'max', get: () => this.keyTaken.slice(), set: (v) => ((v as boolean[]).forEach((b, i) => b && (this.keyTaken[i] = true))) },
      { key: 'keyPlaced', kind: 'max', get: () => this.keyPlaced.slice(), set: (v) => ((v as boolean[]).forEach((b, i) => b && (this.keyPlaced[i] = true))) },
      { key: 'lampPlaced', kind: 'max', get: () => this.lampPlaced, set: (v) => (this.lampPlaced = this.lampPlaced || Boolean(v)) },
      {
        key: 'butterfly',
        kind: 'max',
        get: () => (this.windowChoice >= 0 ? this.chimeChoice * 2 + this.windowChoice : -1),
        set: (v) => {
          const n = Number(v);
          if (n >= 0 && this.windowChoice < 0 && this.lockIndex === 4) this.makeButterflyChoice(Math.floor(n / 2), n % 2, true);
          // Two friends chose at the same moment: everyone adopts the shared choice, so the four
          // worlds (and where the kite landed in each) are the same for the whole team
          else if (n >= 0 && this.windowChoice >= 0 && n !== this.chimeChoice * 2 + this.windowChoice) {
            const here = this.branch;
            this.windowChoice = -1;
            this.makeButterflyChoice(Math.floor(n / 2), n % 2, true);
            this.setBranch(here, true);
          }
        },
      },
      { key: 'kiteKey', kind: 'max', get: () => this.kiteKeyTaken, set: (v) => (this.kiteKeyTaken = this.kiteKeyTaken || Boolean(v)) },
      { key: 'gardenGate', kind: 'max', get: () => this.gardenGateOpen, set: (v) => (this.gardenGateOpen = this.gardenGateOpen || Boolean(v)) },
      { key: 'garlandPlaced', kind: 'max', get: () => this.garlandPlaced, set: (v) => (this.garlandPlaced = this.garlandPlaced || Boolean(v)) },
    ];
  }

  /** A friend made the calf choice: the world splits for everyone (you start in their branch). */
  private remoteCalf(v: number): void {
    if (v >= 0 && this.calfChoice < 0) this.makeCalfChoice(v);
    // Two friends chose at once: both branches exist either way, so just agree on the shared value
    else if (v >= 0 && v !== this.calfChoice) this.calfChoice = v;
  }

  private remoteRain(v: number): void {
    if (v >= 0 && this.rainChoice < 0 && this.lockIndex === 2) this.makeRainChoice(v);
    else if (v >= 0 && this.rainChoice >= 0 && v !== this.rainChoice) this.rainChoice = v;
  }

  teamPart(): string | null {
    const me = this.team.rank;
    if (this.lockIndex === 0) return me === 0 ? 'Make the choice at the calf, then walk the lane in the branch where it moved.' : 'Stand at the gate in the branch where it opened, and call your friend across.';
    if (this.lockIndex === 1) return `Fetch the ${KEYS[me % 3].name}${this.team.size < 3 && me === 0 ? ' (and any key nobody is fetching)' : ''}.`;
    if (this.lockIndex === 2) return me % 2 === 0 ? 'Fetch the lit lamp (west stall, lamp branch).' : 'Fetch the fresh garland (east stall, garland branch).';
    if (this.lockIndex === 3)
      return me === 0
        ? 'Cross first, and call out where each part of the bridge starts.'
        : 'Cross the river: step into the next branch (Q / E) where two parts of the bridge overlap.';
    if (this.lockIndex === 4)
      return me === 0
        ? 'Make the two tiny choices at the choice stone.'
        : 'Step through the four worlds (Q / E) and find where the kite fell on your side.';
    return 'Meet everyone under the great banyan and hold SPACE.';
  }

  /** Lock V, zoomed in: you → CHIME? → WINDOW? → four worlds, and where the kite fell in each. */
  private drawButterfly(c: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    const x0 = 22;
    const x1 = w * 0.42;
    const x2 = w * 0.7;
    const mid = h / 2 + 4;
    c.font = '9px "JetBrains Mono", monospace';
    c.fillStyle = '#fde68a';
    c.fillText('CHIME?', x1 - 18, 12);
    c.fillText('WINDOW?', x2 - 20, 12);
    const chose = this.windowChoice >= 0;
    const leafY = (b: number) => 26 + ((h - 40) / 4) * (b + 0.5);
    const midY = (k: number) => (leafY(k * 2) + leafY(k * 2 + 1)) / 2;
    const edge = (ax: number, ay: number, bx: number, by: number, on: boolean) => {
      c.strokeStyle = !chose ? 'rgba(148,163,184,0.18)' : on ? '#f5c451' : 'rgba(203,213,225,0.4)';
      c.lineWidth = on ? 3 : 1.3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.bezierCurveTo((ax + bx) / 2, ay, (ax + bx) / 2, by, bx, by);
      c.stroke();
    };
    for (let k = 0; k < 2; k++) {
      edge(x0, mid, x1, midY(k), chose && Math.floor(this.branch / 2) === k);
      for (let j = 0; j < 2; j++) edge(x1, midY(k), x2, leafY(k * 2 + j), chose && this.branch === k * 2 + j);
    }
    for (let b = 0; b < 4; b++) {
      const y = leafY(b);
      const seen = chose && this.kiteSeen.has(b);
      const land = this.landings[b];
      c.fillStyle = !seen ? 'rgba(203,213,225,0.5)' : land === 'grass' ? '#4ade80' : '#fca5a5';
      c.fillText(seen ? (land === 'grass' ? 'KITE: HERE ✓' : `KITE: ${land.toUpperCase()}`) : chose ? 'KITE: ?' : '', x2 + 6, y + 3);
    }
    c.beginPath();
    c.arc(chose ? x2 : x0, chose ? leafY(this.branch) : mid, 5 + Math.sin(t * 5), 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    if (this.lockIndex === 4) {
      this.drawButterfly(c, w, h, t);
      return {
        title: 'THE VIEW FROM 7D',
        tag: 'THE BUTTERFLY’S WING',
        caption:
          this.windowChoice < 0
            ? 'Two tiny choices are coming. Each one splits the world in two: four worlds in all.'
            : 'Four worlds from two tiny choices, and the kite fell somewhere different in each. Small changes grow into big differences.',
      };
    }
    // The whole tree: CALF? (2) → THIS MORNING (3) → RAIN? (2) → BRIDGE (3) → BREEZE (4). Your path is gold.
    const levels = [2, 3, 2, 3, 4];
    const labels = ['CALF?', 'MORNING?', 'RAIN?', 'BRIDGE?', 'BREEZE?'];
    const xs = [10, 54, 98, 142, 186, 230].map((x) => (x * (w - 18)) / 240);
    const top = 26;
    const bottom = h - 14;
    // Which levels are revealed, and your branch at each
    const revealed =
      this.lockIndex === 0 ? (this.calfChoice >= 0 ? 1 : 0) : this.lockIndex === 1 ? 2 : this.lockIndex === 2 ? (this.rainChoice >= 0 ? 3 : 2) : this.lockIndex === 3 ? 4 : 5;
    const path = [
      this.lockIndex === 0 ? this.branch : this.pathBranches[0],
      this.lockIndex === 1 ? this.branch : this.pathBranches[1],
      this.lockIndex === 2 ? this.branch : this.pathBranches[2],
      this.lockIndex === 3 ? this.branch : this.pathBranches[3],
      this.lockIndex >= 4 ? this.branch : 0,
    ];
    const leaves = levels.reduce((a, b) => a * b, 1);
    const yOf = (level: number, index: number) => {
      // index among the nodes at this level (product of the splits so far)
      const count = levels.slice(0, level).reduce((a, b) => a * b, 1);
      const span = (bottom - top) / count;
      return top + span * (index + 0.5);
    };
    c.lineCap = 'round';
    c.font = '9px "JetBrains Mono", monospace';
    // Draw edges level by level
    for (let L = 0; L < levels.length; L++) {
      const parents = levels.slice(0, L).reduce((a, b) => a * b, 1);
      for (let p = 0; p < parents; p++) {
        for (let k = 0; k < levels[L]; k++) {
          const child = p * levels[L] + k;
          const y0 = yOf(L, p);
          const y1 = yOf(L + 1, child);
          const show = L < revealed;
          // Is this edge on your path?
          let onPath = show;
          let idx = 0;
          for (let q = 0; q <= L && onPath; q++) {
            idx = idx * levels[q] + path[q];
          }
          onPath = show && idx === child && (L === 0 || this.onPathTo(L, p, path, levels));
          c.strokeStyle = !show ? 'rgba(148,163,184,0.08)' : onPath ? '#f5c451' : 'rgba(203,213,225,0.35)';
          c.lineWidth = onPath ? 3 : 1.2;
          c.beginPath();
          c.moveTo(xs[L], y0);
          c.bezierCurveTo((xs[L] + xs[L + 1]) / 2, y0, (xs[L] + xs[L + 1]) / 2, y1, xs[L + 1], y1);
          c.stroke();
        }
      }
      c.fillStyle = L < revealed ? '#fde68a' : L === revealed ? `rgba(253,230,138,${0.5 + Math.sin(t * 4) * 0.4})` : 'rgba(148,163,184,0.4)';
      c.fillText(labels[L], xs[L] + 2, 12);
    }
    // You
    let idx = 0;
    let level = 0;
    for (let q = 0; q < revealed; q++) {
      idx = idx * levels[q] + path[q];
      level = q + 1;
    }
    const yx = xs[level];
    const yy = yOf(level, idx);
    c.beginPath();
    c.arc(yx, yy, 5 + Math.sin(t * 5) * 1, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.shadowColor = '#f5c451';
    c.shadowBlur = 10;
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#ffffff';
    c.fillText('YOU', Math.min(w - 26, yx + 7), yy + 3);
    if (leaves && this.lockIndex === 5) {
      c.fillStyle = 'rgba(253,230,138,0.85)';
      c.fillText(`${leaves} branches… folding`, 90, h - 3);
    }
    const captions = [
      this.calfChoice < 0 ? 'One road… until you choose. Every choice will split it.' : 'Your choice split the world in two. From 7D, both branches are side by side. Q / E steps across.',
      'Three villagers, three choices, three branches. A key in each.',
      this.rainChoice < 0 ? 'The rain is coming. One more choice, one more split.' : 'Lamps saved in one branch, garlands in the other. You can visit both.',
      'After the storm, three families each rebuilt a different third of the bridge: three branches. Cross on all three.',
      '',
      'A hundred and forty-four branches from your choices and the villagers’. Fold them, and every branch touches every other.',
    ];
    return { title: 'THE VIEW FROM 7D', tag: 'EVERY CHOICE BRANCHES', caption: captions[Math.min(5, this.lockIndex)] };
  }

  /** Is node p at level L on your path? */
  private onPathTo(L: number, p: number, path: number[], levels: number[]): boolean {
    let idx = 0;
    for (let q = 0; q < L; q++) idx = idx * levels[q] + path[q];
    return idx === p;
  }
}

