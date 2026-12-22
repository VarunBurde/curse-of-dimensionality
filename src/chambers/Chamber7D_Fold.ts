import * as THREE from 'three';
import { cactus, peak } from '../render/Buildings';
import { floraMaterials, growTree, treeMeshes } from '../render/Flora';
import { meadow } from '../render/Landscape';
import { BRACKET_ROUNDS, LAMP_ROUNDS, SUN_HEIGHT, bowFoot, dropsAndSun } from '../core/SevenDirections';
import { isMyPart } from '../core/TeamParts';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage } from './human/HumanStage';
import { Pushes, keepsTime } from './human/Pushes';
import { roundDot } from './human/fold/roundDot';
import { Bow } from './human/seven/Bow';
import { BracketStair } from './human/seven/BracketStair';
import { BELL_AT, BOWL_AT, LAMP_AT, LampCircles } from './human/seven/LampCircles';
import { PILLAR_AT, PillarLake } from './human/seven/PillarLake';
import { drawFano } from './human/seven/fano';
import { Water, clamp01, glowMat, lerp, mat, mountains, rock, slab, smooth, textSprite } from './human/WorldKit';

/**
 * 7D · GAṄGĀ’S FOLD. Two arrows give a third at right angles to both only in three dimensions and in seven. In seven
 * the third arrow comes from the octonions, and there even the brackets matter.
 *
 *  I    The dry riverbed: the fold (a gift of the story). Pick a world with little rain on the 5 × 5 map, and walk across.
 *  II   The third arrow: touch two pillars and a bridge grows from the third; the other order grows it the other way.
 *  III  The lamp that lies: seven lamps, three bells that each hear four, at most one lie (Hamming, 1950).
 *  IV   Order is not enough: stones in a fixed order, and only the brackets are yours. The great stair rises or sinks.
 *  V    The rainbow bridge: 42° round the shadow of your head. Fold to rain and a low Sun, then find where to stand.
 *  BREAKOUT  At Gaṅgā’s ghat, where her light falls in every world, hold SPACE.
 */

const STEPS = 5; // cells per axis
const START = { rain: 3, cold: 1 };
const RIVER: [number, number] = [-2, 6];
const LAKE: [number, number, number, number] = [-8, 8, -24, -8];
const ISLAND = new THREE.Vector3(2.4, 0.35, -15.2);
const GHAT = new THREE.Vector3(12, 0, -2.4);
const FALL_X = 12;
const FALL_Z = 2;

/** Lock III: the three circles, east of the lake. */
const COURT = new THREE.Vector3(14.9, 0, -11.6);
/** Lock IV: the cliffs (tops at CLIFF_Y), the gorge between them, and the cave the stair climbs to. */
const CLIFF_Y = 5;
const CLIFF_FRONT = -26.5;
const WEST_CLIFF: [number, number, number, number] = [-30, -19, -34, CLIFF_FRONT];
const GORGE: [number, number] = [-19, -15];
const EAST_CLIFF: [number, number, number, number] = [-15, -9, -34, CLIFF_FRONT];
const CAVE = new THREE.Vector3(-12, CLIFF_Y, -31.4);
const ROW_Z = -13;
/** Lock V: the sheet of rain the bow stands on, and the island it lifts you to. */
const BOW_AT = { x: 15.5, z: -29 };
const ISLE_R = 2.4;
const CEILING = new THREE.Vector3(18, 30, 12);

export class Chamber7D_Fold extends HumanStage {
  readonly meta = STAGE_CATALOG[7];

  // ---- the possibility map ----
  /** The world you are in (cell indices, 0..4). */
  private world = { ...START };
  /** The world you've picked on the map. */
  private target = { ...START };
  /** What the eye sees (blends during a fold), 0..1 each. */
  private shown = { rain: START.rain / (STEPS - 1), cold: START.cold / (STEPS - 1) };
  private foldFrom = { rain: 0, cold: 0 };
  private foldT = 1;
  private foldPulse = 0;

  // ---- world pieces that change ----
  private groundMat = mat(0x6fa55a);
  private leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  /** Grass on both banks: it stands in the wet worlds and is gone in the dry and frozen ones. */
  private grass: THREE.Mesh[] = [];
  private trees: THREE.Group[] = [];
  private cacti: THREE.Group[] = [];
  private riverWater!: Water;
  private riverSign!: THREE.Sprite;
  private riverIce!: THREE.Mesh;
  private lakeWater!: Water;
  private lakeIce!: THREE.Mesh;
  private previewRiver!: THREE.Mesh;
  private previewLake!: THREE.Mesh;
  private snowCaps: THREE.Mesh[] = [];
  private lotusPads = new THREE.Group();
  private weather!: THREE.Points;
  private weatherMat!: THREE.PointsMaterial;
  private fallCore!: THREE.Mesh;
  private fallGlow!: THREE.Mesh;
  private fallDrops!: THREE.Points;
  private fallCopies: THREE.Mesh[] = [];
  private ripple!: THREE.Mesh;

  private gorgeFall!: THREE.Mesh;
  private gorgeDrops!: THREE.Points;
  private lake!: PillarLake;
  private court!: LampCircles;
  private readonly courtView = { at: new THREE.Vector3(COURT.x, 0, COURT.z + 1.2), dist: 14.5, pitch: 0.92 };
  private ghat = new THREE.Group();
  private stair!: BracketStair;
  /** Where you stand to join two neighbours: between them, wherever they are now. */
  private gaps: THREE.Vector3[] = [];
  private bow!: Bow;
  private isle = new THREE.Vector3();
  /** Who is standing where their own bow rests (shared, one line per player). */
  private marks = new Pushes();
  private bowT = 0;
  private toldBow = false;

  protected sky() {
    return { top: 0x5a92d8, horizon: 0xf2dcb4, bottom: 0x4c4234, fog: 0xe6d8bc, fogNear: 45, fogFar: 150, sun: 0xfff2da, sunI: 2.5, amb: 0xd2e2ff, ambI: 0.95 };
  }

  usablePowers(): PowerId[] {
    return ['fold'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 17), yaw: 0 };
  }

  // ───────────── the world's state ─────────────

  private r(): number {
    return this.world.rain;
  }
  private c(): number {
    return this.world.cold;
  }
  private riverDry(): boolean {
    return this.r() <= 1;
  }
  private frozen(): boolean {
    return this.c() >= 3 && this.r() >= 2;
  }
  /** Rain, and a Sun low enough: only then is there a bow above the ground. */
  private bowWorld(): boolean {
    return dropsAndSun(this.r(), this.c()) && bowFoot(SUN_HEIGHT[this.c()]) !== null;
  }
  /** The map rests while the seven pillars, the lamps and the stones have the floor. */
  private mapAwake(): boolean {
    return this.lockIndex === 0 || this.lockIndex >= 4;
  }

  /** A few words about a world, for the HUD. */
  private describe(rain: number, cold: number): string {
    const river = rain <= 1 ? 'river DRY' : cold >= 3 ? 'river FROZEN' : 'river FULL';
    const lake = rain <= 1 ? 'lake a deep dry pit' : cold >= 3 ? 'lake FROZEN' : 'lake FULL';
    const land = cold >= 3 ? 'snow' : rain <= 1 ? 'desert' : rain >= 3 ? 'green forest' : 'grassland';
    return `${river} · ${lake} · ${land}`;
  }

  private dots(n: number): string {
    let s = '';
    for (let i = 0; i < STEPS; i++) s += i <= n ? '●' : '○';
    return s;
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'grass';
    const r = this.root;
    // Banks: south (start) and north (lake, ghat, hills)
    // Ground slabs (the north bank goes round the lake, which is a deep basin)
    const ground = (x0: number, x1: number, z0: number, z1: number) => {
      const m = slab(x1 - x0, z1 - z0, 0, 0);
      m.material = this.groundMat;
      m.position.x = (x0 + x1) / 2;
      m.position.z = (z0 + z1) / 2;
      r.add(m);
    };
    ground(-35, 35, RIVER[1], 32);
    ground(-35, LAKE[0], -36, RIVER[0]);
    ground(LAKE[1], 35, -36, RIVER[0]);
    ground(LAKE[0], LAKE[1], LAKE[3], RIVER[0]);
    ground(LAKE[0], LAKE[1], -36, LAKE[2]);
    for (const [x0, x1, z0, z1] of [[-30, 30, RIVER[1], 28], [-30, LAKE[0], CLIFF_FRONT, RIVER[0]], [LAKE[1], 23, -30, COURT.z - 7.3], [LAKE[1], 23, COURT.z + 7.3, RIVER[0]]]) {
      const blades = meadow(x1 - x0, z1 - z0);
      blades.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      this.grass.push(blades);
      r.add(blades);
    }
    r.add(mountains(16, 115));
    this.floors.push({ rect: [-30, 30, RIVER[1], 30], y: 0 });
    const [lx0, lx1, lz0, lz1] = LAKE;
    this.floors.push({ rect: [-30, lx0, CLIFF_FRONT, RIVER[0]], y: 0 });
    this.floors.push({ rect: [EAST_CLIFF[1], lx0, -34, CLIFF_FRONT], y: 0 });
    this.floors.push({ rect: [lx1, 30, -34, RIVER[0]], y: 0 });
    this.floors.push({ rect: [lx0, lx1, lz1, RIVER[0]], y: 0 });
    this.floors.push({ rect: [lx0, lx1, -34, lz0], y: 0 });

    // ---- the river: a bed you can walk only when dry; ice when frozen ----
    const bedDepth = 1.25;
    const bedY = (_x: number, z: number) => {
      const d = Math.min(z - RIVER[0], RIVER[1] - z);
      return -bedDepth * smooth(clamp01(d / 1.6));
    };
    const bedGeo = new THREE.PlaneGeometry(70, RIVER[1] - RIVER[0], 2, 16);
    bedGeo.rotateX(-Math.PI / 2);
    const bp = bedGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < bp.length; i += 3) bp[i + 1] = bedY(0, bp[i + 2] + (RIVER[0] + RIVER[1]) / 2);
    bedGeo.computeVertexNormals();
    const bed = new THREE.Mesh(bedGeo, mat(0x9c7b52));
    bed.position.z = (RIVER[0] + RIVER[1]) / 2;
    bed.receiveShadow = true;
    r.add(bed);
    for (let i = 0; i < 9; i++) {
      const k = rock(0.25 + Math.random() * 0.3, 0x8a7f72);
      k.position.set(-24 + i * 6 + Math.random() * 2, -bedDepth + 0.1, RIVER[0] + 2.5 + Math.random() * 3);
      r.add(k);
    }
    this.floors.push({ rect: [-30, 30, RIVER[0], RIVER[1]], y: bedY, on: () => this.riverDry() });
    this.riverWater = new Water(70, RIVER[1] - RIVER[0], 0x3b8fc2, 0.86);
    this.riverWater.mesh.position.z = (RIVER[0] + RIVER[1]) / 2;
    r.add(this.riverWater.mesh);
    this.riverIce = new THREE.Mesh(new THREE.BoxGeometry(70, 0.2, RIVER[1] - RIVER[0]), new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
    this.riverIce.position.set(0, -0.22, (RIVER[0] + RIVER[1]) / 2);
    this.riverIce.receiveShadow = true;
    r.add(this.riverIce);
    this.floors.push({ rect: [-30, 30, RIVER[0], RIVER[1]], y: -0.12, on: () => this.frozen() });
    const riverSign = (this.riverSign = textSprite('THE RIVER · too deep to swim', '#bfdbfe', 3.6, 'in THIS world, anyway…'));
    riverSign.position.set(-7, 2.3, RIVER[1] + 1.4);
    r.add(riverSign);

    // ---- the lake: a deep stone basin with an island shrine ----
    const stone = mat(0x8f8676);
    const depth = 6;
    const walls: [number, number, number, number, number, number][] = [
      [(lx0 + lx1) / 2, -depth / 2, lz1 + 0.3, lx1 - lx0 + 0.6, depth, 0.6],
      [(lx0 + lx1) / 2, -depth / 2, lz0 - 0.3, lx1 - lx0 + 0.6, depth, 0.6],
      [lx0 - 0.3, -depth / 2, (lz0 + lz1) / 2, 0.6, depth, lz1 - lz0],
      [lx1 + 0.3, -depth / 2, (lz0 + lz1) / 2, 0.6, depth, lz1 - lz0],
    ];
    for (const [x, y, z, w, h, d] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
      m.position.set(x, y + 0.02, z);
      m.receiveShadow = true;
      r.add(m);
    }
    const lakeBed = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - lx0, lz1 - lz0), mat(0x5c4a36));
    lakeBed.rotation.x = -Math.PI / 2;
    lakeBed.position.set((lx0 + lx1) / 2, -depth + 0.05, (lz0 + lz1) / 2);
    r.add(lakeBed);
    // The island is a tall stone pillar rising from the lake bed
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, depth + ISLAND.y, 16), mat(0xa89a80));
    pillar.position.set(ISLAND.x, (ISLAND.y - depth) / 2, ISLAND.z);
    pillar.receiveShadow = true;
    pillar.castShadow = true;
    r.add(pillar);
    this.floors.push({ disc: [ISLAND.x, ISLAND.z, 2.4], y: ISLAND.y });
    this.lakeWater = new Water(lx1 - lx0, lz1 - lz0, 0x2f7fb0, 0.85);
    this.lakeWater.mesh.position.set((lx0 + lx1) / 2, -0.3, (lz0 + lz1) / 2);
    r.add(this.lakeWater.mesh);
    this.lakeIce = new THREE.Mesh(new THREE.BoxGeometry(lx1 - lx0, 0.24, lz1 - lz0), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.93 }));
    this.lakeIce.position.set((lx0 + lx1) / 2, -0.15, (lz0 + lz1) / 2);
    this.lakeIce.receiveShadow = true;
    r.add(this.lakeIce);
    this.floors.push({ rect: [lx0, lx1, lz0, lz1], y: -0.05, on: () => this.frozen() });
    this.buildIslandShrine();

    // Previews of the target world's water (faint, pulsing)
    const prevMat = () => new THREE.MeshBasicMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
    this.previewRiver = new THREE.Mesh(new THREE.PlaneGeometry(70, RIVER[1] - RIVER[0]), prevMat());
    this.previewRiver.rotation.x = -Math.PI / 2;
    this.previewRiver.position.z = (RIVER[0] + RIVER[1]) / 2;
    this.previewLake = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - lx0, lz1 - lz0), prevMat());
    this.previewLake.rotation.x = -Math.PI / 2;
    this.previewLake.position.set((lx0 + lx1) / 2, 0, (lz0 + lz1) / 2);
    r.add(this.previewRiver, this.previewLake);

    // ---- trees and cacti (they follow the rain and the cold) ----
    const trunkMat = floraMaterials().bark;
    const spots: [number, number][] = [
      [-14, 14], [-9, 22], [9, 21], [15, 12], [22, 18], [-24, 20], [-26, 8], [25, 8],
      [-26, -5], [-27, -14], [27, -26], [27, -4], [3, -31], [-5, -31],
    ];
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      g.add(...treeMeshes(growTree('broad', 1 + this.trees.length, 4.6, 0xffffff, 0x6b4a2b, 1.4), trunkMat, this.leafMat));
      g.position.set(x, 0, z);
      this.trees.push(g);
      r.add(g);
      this.walls.push({ rect: [x - 0.35, x + 0.35, z - 0.35, z + 0.35] });
    }
    const cactusMat = mat(0x4d7c3a);
    for (const [x, z] of [[-11, 9], [11, 15], [-18, -3], [24, -5], [-6, 24]] as [number, number][]) {
      const g = cactus(2.4, 2);
      g.position.set(x, 0, z);
      this.cacti.push(g);
      r.add(g);
    }

    // ---- hills, snow caps and the ice cave ----
    const rockFace = mat(0x7a6f5a, { flatShading: false }), snowFace = mat(0xb4c0d0, { flatShading: false });
    const crag = (r: number, h: number, seed: number, face: THREE.Material) => {
      const m = peak(r, h, seed);
      (m.material as THREE.Material).dispose();
      m.material = face;
      return m;
    };
    const hill = crag(8, 9, 1, rockFace);
    hill.position.set(28.5, 4.5, -14);
    hill.castShadow = true;
    r.add(hill);
    this.walls.push({ rect: [23.6, 32, -20, -8] });
    for (const [x, z, rr, hh] of [[28.5, -14, 8, 9], [-34, -8, 7, 8], [-27, 2, 6, 7]] as [number, number, number, number][]) {
      if (x < 0) {
        const h2 = crag(rr, hh, rr, rockFace);
        h2.position.set(x, hh / 2, z);
        r.add(h2);
      }
      const cap = crag(rr * 0.45, hh * 0.45, x < 0 ? rr : 1, snowFace);
      cap.position.set(x, hh - hh * 0.22, z);
      this.snowCaps.push(cap);
      r.add(cap);
    }
    // ---- the lotus pads (warm, wet worlds) ----
    for (const [x, z, s] of [[5.8, -9.4, 0.7], [6.6, -11.2, 0.9], [6.2, -18.8, 0.6], [-1.8, -12.4, 0.7], [-2.6, -17.8, 0.8]] as [number, number, number][]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 14, 0.3, Math.PI * 2 - 0.6), mat(0x3f9142, { side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0, z);
      this.lotusPads.add(pad);
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 6), mat(0xf9a8d4));
      flower.position.set(x + 0.2, 0.18, z);
      this.lotusPads.add(flower);
    }
    r.add(this.lotusPads);

    this.lake = new PillarLake();
    this.floors.push(...this.lake.floors);
    r.add(this.lake.group);
    for (let i = 1; i <= 7; i++) {
      const [x, z] = PILLAR_AT[i];
      this.spots.push({ pos: new THREE.Vector3(x, 0, z), radius: 1.7, prompt: () => (this.lockIndex === 1 ? (this.lake.first ? (this.lake.first === i ? 'Let go' : `${this.lake.first}, then ${i}`) : `Touch ${i} first`) : null), use: () => this.touchPillar(i) });
    }
    // The far banks are walled off while the lake is the puzzle: the only way to the island is over the bridges
    const kerb = mat(0xa89a80);
    for (const [x, z, w, d] of [[0, LAKE[2] - 0.35, 17.4, 0.5], [LAKE[0] - 0.35, -17, 0.5, 14], [LAKE[1] + 0.35, -17, 0.5, 14]]) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), kerb);
      k.position.set(x, 0.35, z);
      k.castShadow = k.receiveShadow = true;
      r.add(k);
      this.walls.push({ rect: [x - w / 2, x + w / 2, z - d / 2, z + d / 2] });
    }

    this.court = new LampCircles();
    this.court.group.position.copy(COURT);
    r.add(this.court.group);
    BELL_AT.forEach(([x, z], b) => this.spots.push({ pos: new THREE.Vector3(COURT.x + x, 0, COURT.z + z), radius: 1.5, prompt: () => (this.lockIndex === 2 && !this.court.guess ? 'Ring: does it hear an even number?' : null), use: () => this.ringBell(b) }));
    for (let n = 1; n <= 8; n++) {
      const [x, z] = n === 8 ? BOWL_AT : LAMP_AT[n];
      this.spots.push({ pos: new THREE.Vector3(COURT.x + x, 0, COURT.z + z), radius: 1.05, prompt: () => (this.lockIndex === 2 && !this.court.guess ? (n === 8 ? 'Say: no lamp is lying' : 'Say: this lamp is lying') : null), use: () => this.court.say(n) });
    }

    this.buildGhat();
    this.buildCliffs();
    this.buildRainbow();

    // Weather: rain in wet worlds, snow in cold ones
    const n = 1300;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([(Math.random() - 0.5) * 44, Math.random() * 18, (Math.random() - 0.5) * 44], i * 3);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, map: roundDot(), transparent: true, opacity: 0, depthWrite: false });
    this.weather = new THREE.Points(wg, this.weatherMat);
    this.weather.frustumCulled = false;
    r.add(this.weather);

    // The fold ripple
    this.ripple = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false }));
    r.add(this.ripple);
  }

  private touchPillar(i: number): void {
    const made = this.lake.touch(i, this.team.rank, this.team.size), a = this.ctx.audio;
    if (made === null) {
      a.playErrorThud();
      this.ctx.notifyCenterToast('THE SECOND TOUCH MUST BE ANOTHER HAND', 1.6);
    } else if (made === 0) a.playPulse(262 + i * 44, 0.14, 'triangle');
    else {
      a.playTwoTones(262 + i * 44, 262 + Math.abs(made) * 44);
      if (Math.abs(made) < 4) this.ctx.notifyCenterToast(`THE THIRD ARROW IS ${Math.abs(made)}, HERE ON THE SHORE`, 1.8);
      else a.playWhoosh();
    }
  }
  private ringBell(b: number): void {
    this.court.ring(b);
    if (!isMyPart(b, this.team)) return void this.ctx.audio.playPulse(330, 0.1, 'sine');
    // Even rings clean, odd rings sour
    this.ctx.audio.playClang(!this.court.answer(b));
  }

  private buildIslandShrine(): void {
    const g = new THREE.Group();
    const st = mat(0xe2d3b0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.4, 8), st);
    base.position.y = 0.2;
    g.add(base);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.0, 6), st);
      col.position.set(Math.cos(a) * 1.0, 1.4, Math.sin(a) * 1.0);
      g.add(col);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.4, 8), mat(0xb7791f));
    roof.position.y = 3.1;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
    bell.position.y = 2.1;
    g.add(roof, bell);
    g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.position.copy(ISLAND);
    this.root.add(g);
    const sign = textSprite('THE ISLAND SHRINE', '#fde68a', 3, 'no boat, no bridge');
    sign.position.set(ISLAND.x, 4.6, ISLAND.z);
    this.root.add(sign);
  }

  /** Lock V: the stones, the bow, and the island that waits at its top. */
  private buildRainbow(): void {
    this.bow = new Bow(BOW_AT.x, BOW_AT.z);
    this.root.add(this.bow.group);
    this.isle.set(BOW_AT.x, this.bow.top, BOW_AT.z - ISLE_R - 0.5);
    this.floors.push({ rect: [BOW_AT.x - 6.2, BOW_AT.x + 6.2, BOW_AT.z - 0.8, BOW_AT.z + 0.8], y: (x) => this.bow.heightAt(x), on: () => this.bow.set });
    const isle = new THREE.Group();
    isle.position.copy(this.isle);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLE_R, ISLE_R * 0.9, 0.5, 18), mat(0x6fa55a));
    top.position.y = -0.25;
    top.receiveShadow = true;
    const under = new THREE.Mesh(new THREE.ConeGeometry(ISLE_R * 0.95, 2.6, 9), mat(0x8a7d68));
    under.rotation.x = Math.PI;
    under.position.y = -1.8;
    under.castShadow = true;
    isle.add(top, under);
    for (let i = 0; i < 8; i++) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mat(i % 2 ? 0xf9a8d4 : 0xfbcfe8)), a = (i / 8) * Math.PI * 2;
      petal.scale.set(0.45, 0.25, 1);
      petal.position.set(Math.cos(a) * 0.34, 0.3, Math.sin(a) * 0.34 - 0.6);
      petal.rotation.set(-0.5, -a, 0);
      isle.add(petal);
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowMat(0xfde68a));
    heart.position.set(0, 0.37, -0.6);
    isle.add(heart);
    this.root.add(isle);
    this.floors.push({ disc: [this.isle.x, this.isle.z, ISLE_R], y: this.isle.y });
  }

  /** Two cliffs, a waterfall between them, and lock IV's cave at the top of the great stair. */
  private buildCliffs(): void {
    const rockMat = mat(0x8a7d68);
    const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      b.castShadow = true;
      b.receiveShadow = true;
      this.root.add(b);
      return b;
    };
    box(WEST_CLIFF[0], WEST_CLIFF[1], WEST_CLIFF[2], WEST_CLIFF[3], -0.1, CLIFF_Y, rockMat);
    box(EAST_CLIFF[0], EAST_CLIFF[1], EAST_CLIFF[2], EAST_CLIFF[3], -0.1, CLIFF_Y, rockMat);
    box(-31, -8, -38, -34, -0.1, 13, mat(0x7a6f5a)); // the high cliff behind
    box(GORGE[0], GORGE[1], -34, CLIFF_FRONT, -1.2, -0.6, mat(0x4a4036)); // the gorge floor, far below
    // Walkable tops; the gorge has no floor
    this.floors.push({ rect: WEST_CLIFF, y: CLIFF_Y });
    this.floors.push({ rect: EAST_CLIFF, y: CLIFF_Y });
    // From the ground the cliffs (and the gorge between them) are solid walls
    this.walls.push({ rect: [WEST_CLIFF[0], EAST_CLIFF[1], -34, CLIFF_FRONT], top: CLIFF_Y });
    this.walls.push({ rect: [GORGE[0], GORGE[1], -34, CLIFF_FRONT + 0.3], top: CLIFF_Y });

    this.stair = new BracketStair(CAVE.x, ROW_Z, CLIFF_Y);
    this.floors.push(...this.stair.floors);
    this.root.add(this.stair.group);
    for (let i = 0; i < 3; i++) {
      const pos = new THREE.Vector3(0, -99, 0);
      this.gaps.push(pos);
      this.spots.push({
        pos,
        radius: 1.25,
        prompt: () => {
          const row = this.lockIndex === 3 ? this.stair.row() : [], a = row[i], b = row[i + 1];
          if (!b || this.stair.rising) return null;
          return row.length > 2 && !isMyPart(i, this.team) ? 'This pair is your friend’s' : `Join ${Math.abs(a.d)} and ${Math.abs(b.d)}`;
        },
        use: () => {
          const row = this.stair.row();
          if (this.stair.rising || (row.length > 2 && !isMyPart(i, this.team))) return void this.ctx.audio.playErrorThud();
          this.stair.join(i);
          this.ctx.audio.playClang();
        },
      });
    }

    // The waterfall in the gorge: only where the rain feeds it
    const gw = GORGE[1] - GORGE[0];
    this.gorgeFall = new THREE.Mesh(
      new THREE.BoxGeometry(gw - 1.2, 14, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x7cc4ec, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false })
    );
    this.gorgeFall.position.set((GORGE[0] + GORGE[1]) / 2, 6, -33.6);
    this.root.add(this.gorgeFall);
    const n = 160;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([(GORGE[0] + GORGE[1]) / 2 + (Math.random() - 0.5) * (gw - 1.4), Math.random() * 13, -33.2 + Math.random() * 0.4], i * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.gorgeDrops = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: roundDot(), transparent: true, opacity: 0.8, depthWrite: false }));
    this.gorgeDrops.frustumCulled = false;
    this.root.add(this.gorgeDrops);

    // The cave in the east cliff
    const caveMouth = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.4, 16, 1, false, 0, Math.PI), mat(0x1c1917));
    caveMouth.rotation.z = Math.PI / 2;
    caveMouth.rotation.y = Math.PI / 2;
    caveMouth.position.set(CAVE.x, CLIFF_Y, -33.9);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 6, 18, Math.PI), mat(0x6b6152));
    frame.position.set(CAVE.x, CLIFF_Y, -33.5);
    const glow = new THREE.PointLight(0xfde68a, 2.5, 7);
    glow.position.set(CAVE.x, CLIFF_Y + 1, -33);
    this.root.add(caveMouth, frame, glow);
  }

  private buildGhat(): void {
    // Stone steps down to the water, a little shrine, and Gaṅgā's light falling into the river
    const st = mat(0xd6c7a1);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 0.7), st);
      s.position.set(GHAT.x, -0.15 - i * 0.3, RIVER[0] + 0.3 + i * 0.6);
      s.receiveShadow = true;
      this.root.add(s);
    }
    const mandapa = new THREE.Group();
    for (const [dx, dz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, -3.4], [1.6, -3.4]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.6, 6), st);
      col.position.set(GHAT.x + dx, 1.3, GHAT.z + dz - 0.2);
      mandapa.add(col);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 3.0), mat(0xb7791f));
    roof.position.set(GHAT.x, 2.8, GHAT.z - 2.5);
    mandapa.add(roof);
    this.ghat.add(mandapa);
    this.root.add(this.ghat);
    this.fallCore = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 60, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    this.fallCore.position.set(FALL_X, 30, FALL_Z);
    this.fallGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 60, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    this.fallGlow.position.copy(this.fallCore.position);
    this.root.add(this.fallCore, this.fallGlow);
    for (let i = 0; i < 2; i++) {
      const copy = this.fallGlow.clone();
      copy.material = (this.fallGlow.material as THREE.MeshBasicMaterial).clone();
      (copy.material as THREE.MeshBasicMaterial).color.setHex(i ? 0xfde68a : 0xf9a8d4);
      (copy.material as THREE.MeshBasicMaterial).opacity = 0.09;
      copy.scale.set(0.6, 1, 0.6);
      copy.visible = false;
      this.fallCopies.push(copy);
      this.root.add(copy);
    }
    const n = 220;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([FALL_X + (Math.random() - 0.5) * 1.2, Math.random() * 40, FALL_Z + (Math.random() - 0.5) * 1.2], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.fallDrops = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, map: roundDot(), transparent: true, opacity: 0.9, depthWrite: false }));
    this.fallDrops.frustumCulled = false;
    this.root.add(this.fallDrops);
    const sign = textSprite('GAṄGĀ’S GHAT', '#bae6fd', 3, 'her light falls here in every world');
    sign.position.set(GHAT.x, 4.0, GHAT.z - 2.5);
    this.ghat.add(sign);
  }

  // ───────────── folding ─────────────

  private targetDiffers(): boolean {
    return this.target.rain !== this.world.rain || this.target.cold !== this.world.cold;
  }

  private startFold(): void {
    this.foldFrom = { ...this.shown };
    this.foldT = 0;
    this.foldPulse = 1;
    this.world = { ...this.target };
    this.ctx.audio.playBreakoutRiser(7);
    this.ctx.notifyCenterToast(`⟲ FOLDED INTO A ${this.worldName(this.world.rain, this.world.cold)} WORLD`, 2);
    this.checkStranded();
  }

  /** A friend folded: the world changes for everyone. */
  private remoteWorld(rain: number, cold: number): void {
    if (rain === this.world.rain && cold === this.world.cold) return;
    this.foldFrom = { ...this.shown };
    this.foldT = 0;
    this.foldPulse = 1;
    this.world = { rain, cold };
    this.target = { rain, cold };
    this.checkStranded();
  }
  /** The valley settles by itself into the world the next puzzle needs. */
  private settle(rain: number, cold: number): void {
    this.remoteWorld(rain, cold);
    this.target = { rain, cold };
  }

  private checkStranded(): void {
    // Folding while standing on ice or a dry riverbed that isn't there in the new world: you'll fall
    // (the base respawns you on solid ground); say why
    if (this.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.1) === null) {
      this.ctx.notifyCenterToast('SPLASH! IN THIS WORLD THERE WAS WATER UNDER YOUR FEET', 2.2);
    }
  }

  private worldName(rain: number, cold: number): string {
    const wet = ['VERY DRY', 'DRY', 'RAINY', 'WET', 'VERY WET'][rain];
    const temp = ['HOT', 'WARM', 'MILD', 'COLD', 'ICE-AGE'][cold];
    return `${wet}, ${temp}`;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('fold');
      this.tellOnce([
        'Gaṅgā’s valley. The river is wide and deep, and there is no bridge. In this world, anyway.',
        'Every world that could have grown from the same beginning is on one big map (look at the corner panel). Q makes your pick drier, E wetter. Pick a world with little rain, then press SPACE to fold the map and step into it.',
      ]);
      this.setCheckpoint(new THREE.Vector3(0, 0, 12), 0);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -3.6), 0);
      // (the river fills again: whoever is still crossing it is carried over)
      if (this.pos.z > RIVER[0]) this.respawn();
      this.settle(3, 1);
      this.ctx.narrate([
        'Seven pillars, one for each direction. Touch any two, and a bridge grows from the third.',
        'Touch the same two in the other order, and it grows the opposite way. The seven points in the corner show every rule.',
      ]);
    } else if (lock === 2) {
      this.setCheckpoint(new THREE.Vector3(COURT.x, 0, COURT.z + 8), 0);
      if (this.pos.x < 8) this.respawn();
      this.court.goTo(0);
      this.ctx.narrate(['Seven lamps. Each bell listens to the four in its circle, and is content with an even number burning. At most one lamp is lying. Ring them, and see where the unhappy circles meet.']);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(CAVE.x, 0, ROW_Z + 4), 0);
      if (this.pos.x > -8.6) this.respawn();
      this.stair.goTo(0);
      this.ctx.narrate(['The stones will not change places. You may only choose which two to join first. With numbers it would make no difference at all. These are not numbers.']);
    } else if (lock === 4) {
      this.setCheckpoint(new THREE.Vector3(BOW_AT.x, 0, -19), 0);
      if (this.pos.x < 8.6 || this.pos.y > 1) this.respawn();
      this.settle(0, 0);
      this.marks.clear();
      this.ctx.narrate([
        'An island in the sky, and only a rainbow reaches it. A bow needs drops in the air and a Sun that stands low: C lowers the Sun, E brings the rain.',
        'It always stands round the shadow of your own head, so it goes wherever you go. Find the one place where its feet rest on your stones.',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(9, 0, -3.4), 0);
      if (this.pos.y > 1) this.respawn();
      this.ctx.narrate(['Now walk to Gaṅgā’s ghat, by the river, where her light falls from the sky in every single world. Hold SPACE at the water.']);
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    // Pick a world on the map
    if (this.mapAwake()) {
    if (this.pressed(input, 'KeyQ')) this.moveTarget(-1, 0);
    if (this.pressed(input, 'KeyE')) this.moveTarget(1, 0);
    if (this.pressed(input, 'KeyZ')) this.moveTarget(0, -1);
    if (this.pressed(input, 'KeyC')) this.moveTarget(0, 1);
    } else if (['KeyQ', 'KeyE', 'KeyZ', 'KeyC'].some((k) => this.pressed(input, k))) this.ctx.notifyCenterToast('THE MAP RESTS HERE', 1);
    let prompt: string | undefined;
    // SPACE folds, unless something right here can be used (pick up a seed, plant the pot)
    if (this.mapAwake() && this.targetDiffers() && this.foldT >= 1 && !this.spotInReach()) {
      prompt = `SPACE · FOLD INTO THE ${this.worldName(this.target.rain, this.target.cold)} WORLD`;
      if (this.pressed(input, 'Space')) {
        this.startFold();
        input.justPressed.delete('Space');
      }
    }

    let warp = this.foldPulse * 0.9;
    let strain = this.foldPulse * 0.4;
    // Blend what you see
    this.foldT = Math.min(1, this.foldT + dt / 1.3);
    const k = smooth(this.foldT);
    const wr = this.world.rain / (STEPS - 1);
    const wc = this.world.cold / (STEPS - 1);
    this.shown.rain = lerp(this.foldFrom.rain, wr, this.foldT >= 1 ? 1 : k);
    this.shown.cold = lerp(this.foldFrom.cold, wc, this.foldT >= 1 ? 1 : k);
    this.foldPulse = Math.max(0, this.foldPulse - dt * 0.9);

    if (this.lockIndex === 0) {
      if (this.pos.z < RIVER[0] - 0.6 && this.pos.y > -0.3) this.solve(0);
    } else if (this.lockIndex === 1) {
      if (this.near(ISLAND, 2.3) && this.pos.y > 0.2) this.solve(1);
    } else if (this.lockIndex === 2) {
      const said = this.court.guess;
      if (said && said !== this.lastSaid) {
        if (this.court.right) this.ctx.audio.playLockChime(1);
        else {
          this.ctx.audio.playErrorThud();
          // Nearly right: a lamp the unhappy circles share, or half share, answers more kindly than the wrong bowl
          this.ctx.notifyCenterToast(said === 8 ? 'ONE OF THEM IS LYING' : 'NOT THIS ONE · THE BELLS ARE STILL UNHAPPY', 1.4);
        }
      }
      this.lastSaid = said;
    } else if (this.lockIndex === 3) {
      if (this.near(CAVE, 2.4) && this.pos.y > CLIFF_Y - 0.4) this.solve(3);
    } else if (this.lockIndex === 4) {
      const r = this.team.rank, ready = this.bowWorld() && this.foldT >= 1 && !this.bow.set, here = ready && this.bow.inPlace(r, this.pos);
      if (this.marks.by[r]) this.marks.by[r][0] = here ? 1 : 0;
      const all = ready && this.marks.by.slice(0, Math.max(1, this.team.size)).every((m) => m[0] > 0);
      this.bowT = all ? this.bowT + dt : 0;
      if (this.bowT > 1.1 && keepsTime(this.team)) this.standBow();
      warp = Math.max(warp, Math.min(1, this.bowT) * 0.3);
      if (this.bow.set) {
        if (Math.hypot(this.pos.x - this.isle.x, this.pos.z - this.isle.z) < ISLE_R - 0.2 && this.pos.y > this.isle.y - 0.4) this.solve(4);
        else prompt = this.pos.y < 0.5 ? 'IT HOLDS · STEP UP AT EITHER FOOT' : undefined;
      } else if (!prompt) {
        const p = this.bow.places[r] ?? this.bow.places[0], dx = this.pos.x - p.x, dz = this.pos.z - p.z;
        if (here) prompt = all ? 'YOUR BOW RESTS ON ITS STONES…' : 'YOURS RESTS · HOLD IT FOR YOUR FRIEND';
        else if (ready) prompt = Math.abs(dx) >= 0.6 ? `ITS FEET ARE TOO FAR ${dx > 0 ? 'RIGHT' : 'LEFT'}` : dz > 0 ? 'ITS FEET ARE TOO WIDE APART' : 'ITS FEET ARE TOO CLOSE TOGETHER';
        else if (!dropsAndSun(this.r(), Math.min(2, this.c()))) prompt = this.r() < 1 ? 'NO DROPS IN THE AIR' : 'TOO MUCH RAIN · THE SUN IS HIDDEN';
        else prompt = this.c() > 2 ? 'SNOW BENDS NO RAINBOW' : `THE SUN STANDS ${SUN_HEIGHT[this.c()]}° HIGH · A BOW NEEDS LESS THAN 42°`;
      }
    } else if (this.lockIndex === 5) {
      const h = this.holdToFinish(dt, input, GHAT, 2.8, 2.8, 5);
      warp = Math.max(warp, h * 0.45);
      strain = Math.max(strain, h * 0.15);
      if (h > 0) {
        // She flows in three worlds at once: the valley drifts smoothly through them
        const worlds = [[0, 0.25], [1, 0.1], [0.75, 1]];
        const phase = t * 0.9;
        const i0 = Math.floor(phase) % 3;
        const i1 = (i0 + 1) % 3;
        const f = smooth(phase - Math.floor(phase));
        const blend = smooth(clamp01(h * 3));
        this.shown.rain = lerp(this.shown.rain, lerp(worlds[i0][0], worlds[i1][0], f), blend);
        this.shown.cold = lerp(this.shown.cold, lerp(worlds[i0][1], worlds[i1][1], f), blend);
      }
      this.fallCopies.forEach((cpy, i) => {
        cpy.visible = h > 0.02;
        const spread = (1 - smooth(h)) * 6;
        cpy.position.set(FALL_X + (i ? spread : -spread), 30, FALL_Z + 2);
      });
      if (this.near(GHAT, 2.8)) prompt = h > 0 ? `ONE RIVER IN EVERY WORLD… ${Math.round(h * 100)}%` : 'HOLD SPACE AT GAṄGĀ’S WATER';
    }

    this.paint(dt, t);
    this.riverSign.visible = this.lockIndex === 0;
    this.view = this.lockIndex === 2 && this.near(COURT, 8.6) ? this.courtView : null;
    this.ghat.visible = this.lockIndex !== 2;
    this.lake.update(dt, t);
    this.stairNews(this.stair.update(dt, t));
    if (this.lockIndex === 3) {
      const row = this.stair.row();
      this.gaps.forEach((p, i) => (row[i + 1] ? p.set((row[i].x + row[i + 1].x) / 2, 0, ROW_Z + 1) : p.set(0, -99, 0)));
    }
    const lamps = this.court.update(dt, t, this.team);
    if (lamps && this.lockIndex === 2 && keepsTime(this.team)) {
      if (lamps === 'again') this.court.goTo(this.court.round);
      else {
        this.court.goTo(this.court.round + 1);
        if (this.court.done) this.solve(2);
      }
    }
    this.bow.group.visible = this.lockIndex >= 4;
    this.bow.update(dt, t, this.pos, this.lockIndex === 4 && this.bowWorld() && this.foldT >= 1, this.team);
    // In the bow's puzzle the Sun is behind you, as high as the map says: your own shadow points at the bow's middle
    const row = this.shown.cold * (STEPS - 1), lo = Math.floor(row), high = (lerp(SUN_HEIGHT[lo], SUN_HEIGHT[Math.min(STEPS - 1, lo + 1)], row - lo) * Math.PI) / 180;
    if (this.lockIndex >= 4) this.sunFrom.set(0, Math.sin(Math.max(high, 0.2)) * 38, Math.cos(Math.max(high, 0.2)) * 38);
    else this.sunFrom.copy(CEILING);

    let metric = `THIS WORLD · rain ${this.dots(this.world.rain)} cold ${this.dots(this.world.cold)}\n${this.describe(this.world.rain, this.world.cold)}`;
    if (this.targetDiffers()) {
      metric += `\nPICKED · rain ${this.dots(this.target.rain)} cold ${this.dots(this.target.cold)} → ${this.describe(this.target.rain, this.target.cold)}`;
    }
    if (this.lockIndex === 1) metric = this.lake.first ? `${this.lake.first} × …` : [4, 5, 6, 7].map((p) => `${p} ${this.lake.bridges[p] > 0 ? '▲' : this.lake.bridges[p] < 0 ? '▼' : '·'}`).join('   ');
    if (this.lockIndex === 2) metric = `ROUND ${Math.min(this.court.round + 1, LAMP_ROUNDS.length)} / ${LAMP_ROUNDS.length} · BELLS RUNG ${this.court.heard.filter(Boolean).length} / 3`;
    if (this.lockIndex === 3) metric = `FLIGHT ${Math.min(this.stair.round + 1, BRACKET_ROUNDS.length)} / ${BRACKET_ROUNDS.length} · ${this.spell()}`;
    if (this.lockIndex === 4) metric = `SUN ${SUN_HEIGHT[this.world.cold]}° · rain ${this.dots(this.world.rain)}${this.targetDiffers() ? `\nPICKED · SUN ${SUN_HEIGHT[this.target.cold]}° · rain ${this.dots(this.target.rain)}` : ''}`;
    return {
      metricText: metric,
      centerPrompt: prompt,
      warpPulse: warp,
      strainLevel: strain || undefined,
      activePowers: this.foldPulse > 0.05 || this.targetDiffers() ? ['fold'] : [],
    };
  }

  private lastSaid = 0;
  /** Every bow rested on its stones: it stands. */
  private standBow(): void {
    if (this.bow.set) return;
    this.bow.set = true;
    this.ctx.audio.playBreakoutRiser(7);
    this.ctx.audio.playLockChime(2);
    if (!this.toldBow) this.ctx.narrate(['Nobody else has ever seen that bow. Each person stands under their own.']);
    this.toldBow = true;
  }
  /** What the row of stones has made up its mind to do. */
  private stairNews(news: 'up' | 'down' | null): void {
    if (!news || this.lockIndex !== 3) return;
    const a = this.ctx.audio;
    if (news === 'down') {
      a.playErrorThud();
      a.playImpact(0.6);
      this.ctx.notifyCenterToast('IT SINKS · THE SAME STONES, OTHER BRACKETS', 1.8);
      if (keepsTime(this.team)) this.stair.goTo(this.stair.round);
      return;
    }
    a.playImpact(1);
    if (this.stair.round + 1 >= BRACKET_ROUNDS.length) {
      // The chapter's moment: the whole stair stands
      this.foldPulse = 1;
      a.playBreakoutRiser(7);
      this.ctx.narrate(['The same stones, in the same order. Only the brackets were yours. In our numbers that changes nothing. Here it is the difference between down and up.']);
    } else a.playLockChime(this.stair.round);
    if (keepsTime(this.team)) this.stair.goTo(this.stair.round + 1);
  }
  /** The joining so far, written with its brackets. */
  private spell(): string {
    if (this.stair.done) return 'THE STAIR STANDS';
    let words = BRACKET_ROUNDS[this.stair.round].map(String);
    for (const g of this.stair.order) words = [...words.slice(0, g), `(${words[g]} ${words[g + 1]})`, ...words.slice(g + 2)];
    return words.join('  ');
  }

  private moveTarget(dr: number, dc: number): void {
    const nr = Math.max(0, Math.min(STEPS - 1, this.target.rain + dr));
    const nc = Math.max(0, Math.min(STEPS - 1, this.target.cold + dc));
    if (nr === this.target.rain && nc === this.target.cold) {
      this.ctx.audio.playErrorThud();
      return;
    }
    this.target = { rain: nr, cold: nc };
    this.ctx.audio.playPulse(520 + nr * 60 + nc * 30, 0.06, 'sine');
  }

  /** Make the valley look like the world you're in (blending during a fold). */
  private paint(dt: number, t: number): void {
    const R = this.shown.rain;
    const C = this.shown.cold;
    const snow = smooth(clamp01((C - 0.45) / 0.4));
    // Ground and leaves
    const sand = new THREE.Color(0xd9bb7c);
    const green = new THREE.Color(0x71894a);
    const white = new THREE.Color(0xb4c0d0);
    this.groundMat.color.copy(sand).lerp(green, smooth(clamp01(R * 1.3 - 0.1))).lerp(white, snow * 0.9);
    this.leafMat.color.copy(new THREE.Color(0x9a8a4a)).lerp(new THREE.Color(0x2f8f3e), smooth(clamp01(R * 1.3))).lerp(white, snow * 0.8);
    const lush = smooth(clamp01(R * 1.6 - 0.35)) * (1 - snow);
    for (const g of this.grass) {
      g.visible = lush > 0.02;
      g.scale.y = lush;
    }
    const treeScale = 0.45 + 0.75 * smooth(clamp01(R));
    this.trees.forEach((tr, i) => tr.scale.setScalar(treeScale * (0.9 + (i % 3) * 0.1)));
    const dry = smooth(clamp01((0.45 - R) / 0.3)) * (1 - snow);
    this.cacti.forEach((cc) => {
      cc.visible = dry > 0.02;
      cc.scale.setScalar(Math.max(0.01, dry));
    });
    this.snowCaps.forEach((cap) => cap.scale.setScalar(0.4 + snow * 1.3));

    // Water: river and lake levels, ice
    const frozenLook = smooth(clamp01((C - 0.55) / 0.2)) * smooth(clamp01((R - 0.35) / 0.15));
    const riverLevel = smooth(clamp01((R - 0.25) / 0.4));
    this.riverWater.mesh.visible = riverLevel > 0.02 && frozenLook < 0.98;
    this.riverWater.mesh.position.y = -1.3 + riverLevel * 1.02;
    this.riverWater.update(t);
    this.riverIce.visible = frozenLook > 0.02;
    (this.riverIce.material as THREE.MeshStandardMaterial).opacity = 0.92 * frozenLook;
    const lakeLevel = smooth(clamp01((R - 0.2) / 0.45));
    this.lakeWater.mesh.visible = lakeLevel > 0.02 && frozenLook < 0.98;
    this.lakeWater.mesh.position.y = -5.6 + lakeLevel * 5.3;
    this.lakeWater.update(t + 1.3);
    this.lakeIce.visible = frozenLook > 0.02;
    (this.lakeIce.material as THREE.MeshStandardMaterial).opacity = 0.93 * frozenLook;

    // Things that only exist in some worlds
    const lotus = smooth(clamp01((R - 0.6) / 0.15)) * smooth(clamp01((0.35 - C) / 0.15));
    this.lotusPads.visible = lotus > 0.05 && this.lakeWater.mesh.visible;
    this.lotusPads.position.y = this.lakeWater.mesh.position.y + 0.06;
    this.lotusPads.scale.setScalar(Math.max(0.05, lotus));
    const flowing = riverLevel > 0.05 && frozenLook < 0.98;
    this.gorgeFall.visible = flowing;
    (this.gorgeFall.material as THREE.MeshStandardMaterial).opacity = 0.6 * riverLevel * (1 - frozenLook);
    this.gorgeDrops.visible = flowing;
    if (flowing) {
      const gp = this.gorgeDrops.geometry.attributes.position.array as Float32Array;
      for (let i = 1; i < gp.length; i += 3) {
        gp[i] -= dt * 12;
        if (gp[i] < -0.8) gp[i] += 13.5;
      }
      this.gorgeDrops.geometry.attributes.position.needsUpdate = true;
    }

    // Previews of the picked world's water
    const diff = this.targetDiffers();
    const tR = this.target.rain / (STEPS - 1);
    const tC = this.target.cold / (STEPS - 1);
    const tFrozen = this.target.cold >= 3 && this.target.rain >= 2;
    const pr = this.previewRiver.material as THREE.MeshBasicMaterial;
    const pl = this.previewLake.material as THREE.MeshBasicMaterial;
    const pulse = 0.18 + Math.sin(t * 4) * 0.08;
    this.previewRiver.visible = diff;
    this.previewLake.visible = diff;
    pr.color.setHex(tFrozen ? 0xffffff : tR <= 0.25 ? 0xd9bb7c : 0x7dd3fc);
    pl.color.copy(pr.color);
    pr.opacity = pulse;
    pl.opacity = pulse;
    this.previewRiver.position.y = tFrozen ? -0.1 : tR <= 0.25 ? -1.15 : -1.3 + smooth(clamp01((tR - 0.25) / 0.4)) * 1.02 + 0.03;
    this.previewLake.position.y = tFrozen ? -0.05 : -5.6 + smooth(clamp01((tR - 0.2) / 0.45)) * 5.3 + 0.03;
    void tC;

    // Weather
    const rainy = smooth(clamp01((R - 0.55) / 0.3)) * (1 - snow);
    const snowy = snow * smooth(clamp01((R - 0.15) / 0.3) + 0.3);
    this.weatherMat.opacity = Math.max(rainy * 0.6, snowy * 0.9);
    this.weatherMat.size = snowy > rainy ? 0.16 : 0.09;
    this.weatherMat.color.setHex(snowy > rainy ? 0xffffff : 0xbfdbfe);
    this.weather.visible = this.weatherMat.opacity > 0.03;
    if (this.weather.visible) {
      this.weather.position.set(this.pos.x, 0, this.pos.z);
      const p = this.weather.geometry.attributes.position.array as Float32Array;
      const speed = snowy > rainy ? 2.2 : 13;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= dt * speed;
        if (snowy > rainy) p[i] += Math.sin(t + i) * dt * 0.3;
        if (p[i + 1] < 0) p[i + 1] += 18;
      }
      this.weather.geometry.attributes.position.needsUpdate = true;
    }
    const fog = this.ctx.scene.fog as THREE.Fog | null;
    if (fog) fog.color.copy(new THREE.Color(0xe6d8bc)).lerp(new THREE.Color(0xb8c4d0), rainy * 0.6).lerp(new THREE.Color(0xeef3f8), snow * 0.7);

    // Gaṅgā's light and the fold ripple
    (this.fallCore.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 3) * 0.1;
    const fp = this.fallDrops.geometry.attributes.position.array as Float32Array;
    for (let i = 1; i < fp.length; i += 3) {
      fp[i] -= dt * 16;
      if (fp[i] < -0.5) fp[i] += 40;
    }
    this.fallDrops.geometry.attributes.position.needsUpdate = true;
    this.ripple.position.set(this.pos.x, this.pos.y + 1, this.pos.z);
    this.ripple.scale.setScalar(1 + (1 - this.foldPulse) * 26);
    (this.ripple.material as THREE.MeshBasicMaterial).opacity = this.foldPulse * 0.3;
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return this.riverDry() || this.frozen() ? new THREE.Vector3(0, 0, -4) : new THREE.Vector3(0, 0, RIVER[1] + 1.2);
      case 1:
        return ISLAND;
      case 2:
        return COURT;
      case 3:
        return this.stair.done ? CAVE : new THREE.Vector3(CAVE.x, 0, ROW_Z + 1.4);
      case 4:
        return this.bow.set ? this.isle : null;
      default:
        return GHAT;
    }
  }

  protected hints(): string[] {
    return [
      'Press Q two or three times (watch the gold square move left on the map, to DRY), then SPACE. The river dries up: walk down the bank and across its bed to the far side.',
      '1 then 2 brings the first bridge to the shore. 3 then 2 joins the next two (2 then 3 grows it the wrong way). For the bridge of 6, touch 3 here, walk out to 4 and touch it. 7 then 1 is wrong, 1 then 3 is wrong too: watch which way the bridge of 7 grows and swap the order.',
      'Ring all three bells. The liar stands inside every unhappy circle and outside every happy one. If one bell is unhappy it is the lamp only that bell hears. If all three are, it is the one in the middle. If none is, tell the bowl: no lamp is lying.',
      'There are only two ways to bracket three stones, and they always end opposite. If the stair sank, join the other pair first. With four stones: join the first two, then their stone with the next, and go on from the left.',
      'Press C twice for a low Sun and E twice for rain, then SPACE. Then walk until the rainbow’s two feet touch your two ringed stones: back away to widen it, come closer to narrow it. It must stand on both at once.',
      'Walk to the stone steps by the river, east of the lake, where the column of light falls. Hold SPACE there.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.target = { ...this.world };
    if (this.lockIndex === 1) this.lake.reset();
    if (this.lockIndex === 2) this.court.goTo(this.court.round);
    if (this.lockIndex === 3) this.stair.goTo(this.stair.round);
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'world',
        kind: 'any',
        get: () => [this.world.rain, this.world.cold],
        set: (v) => {
          const [rain, cold] = v as number[];
          this.remoteWorld(Number(rain), Number(cold));
        },
      },
      {
        key: 'lake',
        kind: 'any',
        get: () => [this.lake.first, this.lake.firstBy, ...this.lake.bridges.slice(4)],
        set: (v) => {
          const [first, by, ...b] = (v as number[]).map(Number);
          this.lake.first = first;
          this.lake.firstBy = by;
          b.forEach((w, i) => (this.lake.bridges[4 + i] = Math.sign(w)));
        },
      },
      {
        key: 'lamps',
        kind: 'any',
        get: () => [this.court.round, this.court.guess, ...this.court.heard.map(Number)],
        set: (v) => {
          const [round, guess, ...h] = (v as number[]).map(Number);
          if (round > this.court.round) this.court.goTo(round);
          if (round < this.court.round) return;
          if (guess !== this.court.guess) this.court.say(guess);
          h.forEach((x, b) => (x && !this.court.heard[b] ? this.court.ring(b) : (this.court.heard[b] = !!x)));
        },
      },
      {
        key: 'stones',
        kind: 'any',
        get: () => [this.stair.round, ...this.stair.order],
        set: (v) => {
          const [round, ...order] = (v as number[]).map(Number);
          if (round < this.stair.round) return;
          if (round > this.stair.round) this.stair.goTo(round);
          if (order.join() === this.stair.order.join()) return;
          this.stair.goTo(round);
          for (const g of order) this.stair.join(g);
        },
      },
      ...this.marks.fields(() => this.team.rank),
      { key: 'bow', kind: 'max', get: () => this.bow.set, set: (v) => void (v && this.standBow()) },
    ];
  }

  teamPart(): string | null {
    const me = this.team.rank;
    switch (this.lockIndex) {
      case 0:
        return me === 0 ? 'Fold the world (Q / E / Z / C, SPACE). Everyone moves with you!' : 'Read the map in the corner and tell the folder which world to pick.';
      case 1:
        return 'A pair needs two different hands: one of you touches first, another touches second. Someone must walk out ahead.';
      case 2:
        return `Only you can hear ${[0, 1, 2].filter((b) => isMyPart(b, this.team)).map((b) => ['the far bell', 'the left bell', 'the right bell'][b]).join(' and ')}. Tell the others: odd or even?`;
      case 3:
        return `You may join ${['the first two', 'the next two', 'the last two'].filter((_, g) => isMyPart(g, this.team)).join(' and ')}. Agree on which pair goes first.`;
      case 4:
        return 'The stones in your colour are yours, and so is your bow: nobody else can see it. Everyone must stand in their own place at once.';
      default:
        return 'Meet at Gaṅgā’s ghat and hold SPACE together.';
    }
  }
  needsView(): boolean {
    return this.lockIndex === 1 || this.lockIndex === 3 || (this.lockIndex === 4 && !this.bow.set);
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    if (this.lockIndex === 1 || this.lockIndex === 3) {
      const row = this.lockIndex === 3 ? this.stair.row() : [];
      const gap = row.findIndex((r, i) => row[i + 1] && Math.abs((r.x + row[i + 1].x) / 2 - this.pos.x) < 1.2);
      const near = this.lockIndex === 1 ? PILLAR_AT.findIndex(([x, z], i) => i > 0 && Math.hypot(x - this.pos.x, z - this.pos.z) < 1.8) : 0;
      if (gap >= 0) drawFano(c, w, h, Math.abs(row[gap].d), Math.abs(row[gap + 1].d));
      else drawFano(c, w, h, this.lockIndex === 1 ? this.lake.first : 0, Math.max(0, near));
      return {
        title: 'SEVEN POINTS, SEVEN LINES',
        tag: 'EVERY RULE IN 7D',
        caption: this.lockIndex === 1 ? 'Any two points lie on one line. Its third point is the arrow they make. Along the arrows ▲, against them ▼.' : 'Along the arrows: ▲. Against them: ▼. Two ▼ cancel out. End with ▲.',
      };
    }
    const gx = 46;
    const gy = 10;
    const cw = (w - gx - 10) / STEPS;
    const ch = (h - gy - 28) / STEPS;
    c.font = '9px "JetBrains Mono", monospace';
    for (let ri = 0; ri < STEPS; ri++) {
      for (let ci = 0; ci < STEPS; ci++) {
        const x = gx + ri * cw;
        const y = gy + (STEPS - 1 - ci) * ch;
        const R = ri / (STEPS - 1);
        const C = ci / (STEPS - 1);
        const col = new THREE.Color(0xd9bb7c).lerp(new THREE.Color(0x4f9a5a), R).lerp(new THREE.Color(0xe8f0f8), smooth(clamp01((C - 0.45) / 0.4)) * 0.85);
        c.fillStyle = `#${col.getHexString()}`;
        c.globalAlpha = 0.55;
        c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        c.globalAlpha = 1;
        if (this.lockIndex === 0 && ri <= 1) {
          c.strokeStyle = 'rgba(125,245,200,0.9)';
          c.lineWidth = 1;
          c.setLineDash([3, 2]);
          c.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5);
          c.setLineDash([]);
        }
        if (this.lockIndex === 4) {
          c.fillStyle = '#0f172a';
          c.fillText(`${SUN_HEIGHT[ci]}°`, x + cw / 2 - 7, y + 12);
        }
      }
    }
    // You (the world you're in) and your pick
    const wx = gx + this.world.rain * cw;
    const wy = gy + (STEPS - 1 - this.world.cold) * ch;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.5;
    c.strokeRect(wx + 1, wy + 1, cw - 2, ch - 2);
    c.fillStyle = '#ffffff';
    c.fillText('YOU', wx + 4, wy + ch - 5);
    if (this.targetDiffers()) {
      const tx = gx + this.target.rain * cw;
      const ty = gy + (STEPS - 1 - this.target.cold) * ch;
      c.strokeStyle = `rgba(245,196,81,${0.6 + Math.sin(t * 6) * 0.4})`;
      c.lineWidth = 2.5;
      c.strokeRect(tx + 2, ty + 2, cw - 4, ch - 4);
      // The fold: a curve from you to the pick
      c.strokeStyle = 'rgba(245,196,81,0.7)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(wx + cw / 2, wy + ch / 2);
      c.quadraticCurveTo((wx + tx) / 2 + cw / 2, Math.min(wy, ty) - 12, tx + cw / 2, ty + ch / 2);
      c.stroke();
    }
    // Axes
    c.fillStyle = '#cbd5e1';
    c.fillText('DRY  ← Q   RAIN   E →  WET', gx + 2, h - 14);
    c.save();
    c.translate(12, gy + (STEPS * ch) / 2 + 30);
    c.rotate(-Math.PI / 2);
    c.fillText('WARM ← Z  C → COLD', 0, 0);
    c.restore();
    const caption =
      this.lockIndex === 0
        ? 'Every possible world from one beginning, on one map. The dashed squares have a dry river. Pick one, then fold.'
        : this.lockIndex === 4
          ? 'The number is how high the Sun stands. A bow is 42° round the point opposite: with a higher Sun it is all below the ground.'
          : this.lockIndex === 2
            ? 'The map rests. Listen to the bells.'
            : 'Gaṅgā flows in every square of this map at once. That is what a river from above all worlds looks like.';
    return { title: 'THE VIEW FROM 8D', tag: 'EVERY POSSIBLE WORLD', caption };
  }
}
