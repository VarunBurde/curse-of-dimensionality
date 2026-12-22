import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanCharacter } from '../entities/HumanCharacter';
import { HumanStage } from './human/HumanStage';
import { clamp01, glowMat, mat, smooth, starField, textSprite } from './human/WorldKit';
import { bubbleMaterial, coilArcs, cosmicWater, CosmicWater, miniGalaxy, radiance } from './human/ocean/Cosmic';
import { calabiYauPoint } from '../core/mathND';
import { createCalabiYauMaterial } from '../shaders/manifoldShaders';
import { isMyPart, partColour, partColourHex, partName, PART_NAMES, partOwner } from '../core/TeamParts';
import { answers, DOORS, energy, PULL_ROUNDS } from '../core/TenDirections';
import { PullStones } from './human/ten/PullStones';
import { CircleSong } from './human/ten/CircleSong';
import { DONUT_H, DONUT_L, DONUT_SPARKS, DONUT_WALLS, DonutWorld } from './human/lotus/DonutWorld';

/**
 * 10D · THE HIDDEN LOTUS. You stay human and learn to see the tiny curled-up dimensions.
 *
 *  I    The rope is a tube: from normal size the rope across the water is a thin line with a knot
 *       on it. Shrink (Z) and it becomes a huge tube; A / D now walk you AROUND it (a curled
 *       direction: keep going and you come back where you began). Go round underneath the knot,
 *       on to the far end, and grow back (Z).
 *  II   The pull that gives it away: carry a bead towards a weight, stone by stone, each half as far
 *       as the last. The pull grows 4 times a stone; once you are nearer than a hidden pair of
 *       directions is wide it grows 16 times, then 64, then 256. Plant a petal at each change.
 *  III  Big or small? Three doors, each opened by a big circle's song. Your circle is tiny, but a
 *       string can run round it or be wound round it: swap the two and it sings the very same song
 *       (T-duality, an idea of string theory).
 *  IV   The donut world: shrink (Z on the glowing tile) into a tiny square world whose opposite
 *       edges are glued, a torus: two curled dimensions at once. Three sparks sit in nooks that
 *       only open onto an edge, so you reach them by walking off the OTHER side. Grow back (Z).
 *  V    The cosmic veena: three giant strings, like the strings of Nārada's veena. String theory's
 *       idea (unproven): how a string wobbles decides which particle it is. Only whole waves fit
 *       between its ends: hold Q / E to shake it slower or faster and it goes limp, then snaps to
 *       the next pattern. Match the recipe drawn behind it and pluck it (SPACE).
 *  BREAKOUT  The lotus stem grows from the waters (Brahmā is born on its flower). Climb it and hold
 *       SPACE at the top.
 *
 * Garbhodakaśāyī Viṣṇu is shown only as the glowing cosmic waters, Ananta's coils on the horizon
 * and the lotus that rises from them.
 */

const LEAF_Y = 0.3;
const C = new THREE.Vector3(0, LEAF_Y, -38); // the great leaf with the hidden lotus
const ROPE_A = 6.6; // rope posts (z), at x = 0
const ROPE_B = -12.6;
const ROPE_H = 1.0;
const SHRINK_A = new THREE.Vector3(0, LEAF_Y, 7.6);
const SHRINK_B = new THREE.Vector3(0, LEAF_Y, -13.6);
// The tiny world: the rope seen from smaller than an ant
const TUBE_R = 2.4;
const TUBE_Y = 1.0;
const TUBE_START = 4;
const TUBE_END = -24;
const KNOT_Z0 = -12.4;
const KNOT_Z1 = -9.0;
const KNOT_HALF = 1.95; // the knot covers |θ| < this (the top and both sides)
const PETALS_SHUT = [0.15, 0.9, 0.3];
const PETALS_OPEN = [0.55, 0.45, 0.6];
const PETAL_TARGET = 0.55; // (only shapes the bud's look)
const STONES_AT = new THREE.Vector3(0.4, LEAF_Y, C.z + 6.9);
const STEPS = 26;
const HELIX_R = 3.4;
const TOP_Y = 12.7;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
// The cosmic veena (lock V): three strings overhead on the south side of the great leaf
const VEENA_X0 = -5.2;
const VEENA_X1 = 3.4;
const VEENA_Y = 2.8;
const VEENA_ZS = [C.z + 4.6, C.z + 6.6, C.z + 8.6];
/** Back string highest, front string lowest, so from the south all three show one above another. */
const VEENA_YS = [3.95, 3.05, 2.2]; // the lowest is still just above your head: you can walk under them all
/** Stand rings in a row south of the whole veena (one per string, in its colour): from there you see all three side-on. */
const VEENA_STANDS = [new THREE.Vector3(-3.6, LEAF_Y, C.z + 9.7), new THREE.Vector3(-0.9, LEAF_Y, C.z + 9.7), new THREE.Vector3(1.8, LEAF_Y, C.z + 9.7)];
/** What each wobble pattern makes (string theory's idea: a string's vibration decides the particle). */
const PARTICLES = ['', 'LIGHT (A PHOTON)', 'AN ELECTRON', 'A QUARK', 'A GLUON'];
const RECIPE = [3, 2, 1]; // an atom: quarks for the middle, an electron round it, light to hold them
const VEENA_START = [1, 4, 3];

/** A string's standing wave: `mode` humps between its two ends. */
class StringCurve extends THREE.Curve<THREE.Vector3> {
  mode = 1;
  amp = 0.1;
  phase = 0;
  constructor(
    private x0: number,
    private x1: number,
    private y: number,
    private z: number
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(this.x0 + (this.x1 - this.x0) * t, this.y + this.amp * Math.sin(this.mode * Math.PI * t) * Math.cos(this.phase), this.z);
  }
}

const z0Of = (i: number) => VEENA_ZS[i];

interface VeenaString {
  curve: StringCurve;
  mesh: THREE.Mesh;
  ghost: THREE.Mesh;
  stand: THREE.Vector3;
  ring: THREE.Mesh;
  label: THREE.Sprite | null;
  labelMode: number;
}
// The donut world floats high above the waters (the big world is hidden while you are in it)
const DONUT_C = new THREE.Vector3(0, 40, 30);
const DONUT_TILE = new THREE.Vector3(-3.4, LEAF_Y, C.z + 3.4); // the glowing tile on the great leaf

interface Universe {
  kind: 'light' | 'ice' | 'life';
  title: string;
  pos: THREE.Vector3;
  group: THREE.Group;
  skin: THREE.Mesh;
  label: THREE.Sprite;
  tried: boolean;
}

export class Chamber10D_Lotus extends HumanStage {
  readonly meta = STAGE_CATALOG[10];

  private big = new THREE.Group();
  private tinyWorld = new THREE.Group();
  private water!: CosmicWater;
  private tiny = false;
  /** −1 shrinking … +1 growing, 0 idle; the swap happens halfway. */
  private morph = 0;
  private morphT = 0;
  private morphTo: { tiny: boolean; pos: THREE.Vector3; z?: number; donut?: boolean } | null = null;
  private theta = 0;
  private tubeZ = TUBE_START;
  private tube!: THREE.Mesh;
  private knot = new THREE.Group();
  private tubeCam = new THREE.Vector3();
  private camUp = new THREE.Vector3(0, 1, 0);
  private laps = 0;
  private lastTheta = 0;
  private aroundTold = false;

  // ---- the hidden lotus ----
  private cyMat!: THREE.ShaderMaterial;
  private cyGeo!: THREE.BufferGeometry;
  private cy!: THREE.Mesh;
  private cyKey = '';
  /** How open the bud's three curls are. */
  private petals = [0.15, 0.9, 0.3];
  private stones = new PullStones(STONES_AT);
  private song = new CircleSong(C);
  private readonly stonesView = { at: new THREE.Vector3(0.6, 1.2, C.z + 6.6), dist: 15.5, pitch: 0.3 };
  private readonly songView = { at: new THREE.Vector3(0, 2.1, C.z + 6), dist: 15.5, pitch: 0.26 };
  private tuneFor = 0;
  private outerPetals: THREE.Mesh[] = [];
  private bloom = 0;

  // ---- universes and the stem ----
  private universes: Universe[] = [];
  private chosen = -1;
  private stemGrow = 0;
  private stem!: THREE.Mesh;
  private steps: THREE.Mesh[] = [];
  private flower = new THREE.Group();
  private brahmaGlow!: THREE.Sprite;
  private rays: THREE.Mesh[] = [];
  private topPos = new THREE.Vector3(0, TOP_Y, C.z);

  // ---- the donut world (two curled dimensions) ----
  private donut!: DonutWorld;
  private inDonut = false;
  private donutTaken = [false, false, false];
  private donutTile = new THREE.Group();
  private wraps = 0;
  private donutToldInside = false;
  private prevTickPos = new THREE.Vector3();

  // ---- the cosmic veena (three strings, three particles) ----
  private veena = new THREE.Group();
  private strings: VeenaString[] = [];
  private modes = [...VEENA_START];
  /** How fast each string is being shaken, in waves: it only rests at whole numbers. */
  private shake = [...VEENA_START];
  private made = [false, false, false];
  private pluckAmp = [0, 0, 0];
  private atom = new THREE.Group();
  private atomT = -1;

  protected sky() {
    return { top: 0x120d38, horizon: 0x7a5fb8, bottom: 0x0a0820, fog: 0x2b2257, fogNear: 60, fogFar: 190, sun: 0xffe6c4, sunI: 1.7, amb: 0xc4b5fd, ambI: 0.95 };
  }

  usablePowers(): PowerId[] {
    return ['curl'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, LEAF_Y, 14.5), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'grass';
    this.root.add(this.big, this.tinyWorld);
    this.tinyWorld.visible = false;
    this.root.add(starField(900, 150, 0xe9d5ff, 0.5));

    // The cosmic waters, Ananta's coils on the horizon, a soft glow where He rests
    this.water = cosmicWater(420, 0x0b0a2e, 0x7dd3fc, 0x2b2257, -0.25);
    this.big.add(this.water.mesh);
    const coils = coilArcs(34);
    coils.position.set(-20, -2, -150);
    this.big.add(coils);
    const glow = radiance(0x93c5fd, 150, 0.32);
    glow.position.set(-20, 14, -165);
    this.big.add(glow);

    // Lotus leaves (floors)
    const leafTex = leafTexture();
    const leaves: [number, number, number, number][] = [
      [0, 12, 6.5, 2.4],
      [0, -18, 6, -0.6],
      [0, -25.6, 2.8, 1.2],
      [C.x, C.z, 11, 3.6],
      [-14, 4, 4, 0.4],
      [13, -6, 3.4, 2],
      [-13, -30, 4.2, 1],
      [15, -44, 5, 2.5],
    ];
    leaves.forEach(([x, z, r, rot], i) => {
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(r, 48, 0.22, Math.PI * 2 - 0.44), new THREE.MeshStandardMaterial({ map: leafTex, color: 0x6fbf5a, roughness: 0.7, side: THREE.DoubleSide }));
      leaf.rotation.x = -Math.PI / 2;
      leaf.rotation.z = rot;
      leaf.position.set(x, LEAF_Y, z);
      leaf.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 6, 48, Math.PI * 2 - 0.44), mat(0x3f7f35));
      rim.rotation.x = -Math.PI / 2;
      rim.rotation.z = rot + 0.22;
      rim.position.set(x, LEAF_Y - 0.02, z);
      this.big.add(leaf, rim);
      if (i < 4) this.floors.push({ disc: [x, z, r - 0.15], y: LEAF_Y, on: () => !this.tiny });
    });

    // The rope: from normal size, a thin line with a little knot
    const ropeLen = ROPE_A - ROPE_B;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, ropeLen, 8), mat(0xe8d9a8));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(0, ROPE_H, (ROPE_A + ROPE_B) / 2);
    this.big.add(rope);
    const smallKnot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.045, 40, 6), mat(0xd6c28c));
    smallKnot.position.set(0, ROPE_H, this.ropeZ((KNOT_Z0 + KNOT_Z1) / 2));
    this.big.add(smallKnot);
    for (const z of [ROPE_A, ROPE_B]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 8), mat(0x9a7b4f));
      post.position.set(0, LEAF_Y + 0.7, z);
      post.castShadow = true;
      this.big.add(post);
      this.walls.push({ rect: [-0.3, 0.3, z - 0.3, z + 0.3], on: () => !this.tiny });
    }
    const ropeSign = textSprite('THE ROPE', '#e9d5ff', 2.8, 'too thin to walk on… for you');
    ropeSign.position.set(-2.2, 2.4, ROPE_A + 0.4);
    this.big.add(ropeSign);

    // On the tube you always stand on its surface (the chamber moves you; this keeps you there)
    this.floors.push({ rect: [-80, 80, -80, 80], y: () => this.pos.y, on: () => this.tiny });

    this.buildTinyWorld();
    this.buildLotus();
    this.buildUniverses();
    this.buildStem();
    this.buildDonut();
    this.buildVeena();
  }

  private buildVeena(): void {
    const v = this.veena;
    v.visible = false;
    this.big.add(v);
    const wood = mat(0x9a6a3a, { roughness: 0.55 });
    // Each string is held by a post and a golden peg at both ends; the round gourd sits at the west end
    const gourd = new THREE.Mesh(new THREE.SphereGeometry(1.5, 28, 18), mat(0xb7793a, { roughness: 0.45 }));
    gourd.position.set(VEENA_X0 - 1.6, LEAF_Y + 1.5, VEENA_ZS[1]);
    gourd.castShadow = true;
    v.add(gourd);
    this.walls.push({ rect: [VEENA_X0 - 3.1, VEENA_X0 - 0.1, VEENA_ZS[1] - 1.5, VEENA_ZS[1] + 1.5], on: () => this.lockIndex === 4 && !this.tiny });
    for (const x of [VEENA_X0 - 0.3, VEENA_X1 + 0.3]) {
      VEENA_ZS.forEach((z, i) => {
        const y = VEENA_YS[i];
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, y - LEAF_Y, 8), wood);
        post.position.set(x, (y + LEAF_Y) / 2, z);
        post.castShadow = true;
        const peg = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat(0xfacc15, { metalness: 0.5, roughness: 0.35 }));
        peg.position.set(x, y, z);
        v.add(post, peg);
      });
    }
    const sign = textSprite('THE COSMIC VEENA', '#fde68a', 4, 'every wobble makes a particle');
    sign.position.set(VEENA_X0 - 1.6, LEAF_Y + 4.2, VEENA_ZS[1]);
    v.add(sign);
    const recipe = textSprite('RECIPE · AN ATOM', '#bbf7d0', 3.6, 'match the green shapes');
    recipe.position.set(-0.8, VEENA_YS[0] + 1.5, VEENA_ZS[0] - 1.4);
    v.add(recipe);

    VEENA_ZS.forEach((z, i) => {
      const y = VEENA_YS[i];
      const curve = new StringCurve(VEENA_X0, VEENA_X1, y, z);
      curve.mode = this.modes[i];
      const colour = partColourHex(i, this.team);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.12, 6), new THREE.MeshBasicMaterial({ color: colour }));
      v.add(mesh);
      // The recipe's pattern, drawn in green just behind the string: a match lines up with it
      const g = new StringCurve(VEENA_X0, VEENA_X1, y, z - 0.55);
      g.mode = RECIPE[i];
      g.amp = 0.45;
      const ghost = new THREE.Mesh(new THREE.TubeGeometry(g, 72, 0.06, 5), glowMat(0x4ade80, 0.6));
      v.add(ghost);
      const stand = VEENA_STANDS[i].clone();
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.8, 36), glowMat(colour, 0.85));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(stand.x, LEAF_Y + 0.03, stand.z);
      v.add(ring);
      this.strings.push({ curve, mesh, ghost, stand, ring, label: null, labelMode: -1 });
      this.spots.push({
        pos: stand,
        radius: 1.0,
        prompt: () => (this.lockIndex === 4 && !this.tiny && this.atomT < 0 ? `Pluck the ${PART_NAMES[partColour(i, this.team)] ?? ''} string` : null),
        use: () => this.pluck(i),
      });
    });

    // The atom the three particles make (a nucleus of quarks, an electron going round, a glow)
    const nucleus = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const q = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), glowMat([0xf87171, 0x60a5fa, 0x4ade80][k]));
      q.position.set(Math.cos((k * Math.PI * 2) / 3) * 0.24, Math.sin((k * Math.PI * 2) / 3) * 0.24, 0);
      nucleus.add(q);
    }
    nucleus.name = 'nucleus';
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.03, 8, 64), glowMat(0x93c5fd, 0.8));
    orbit.rotation.x = Math.PI / 2.6;
    const electron = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glowMat(0x38bdf8));
    electron.name = 'electron';
    this.atom.add(nucleus, orbit, electron, radiance(0xfde68a, 3.4, 0.55));
    this.atom.visible = false;
    v.add(this.atom);
  }

  private pluck(i: number): void {
    if (this.lockIndex !== 4 || this.atomT >= 0) return;
    const mode = this.modes[i];
    if (answers(this.shake[i]) < 0.5) {
      this.ctx.audio.playErrorThud();
      return;
    }
    this.pluckAmp[i] = 1;
    this.ctx.audio.playPulse(264 * mode, 0.24, 'triangle');
    if (mode === RECIPE[i]) {
      if (!this.made[i]) this.ctx.notifyCenterToast(`✦ ${PARTICLES[mode]}!`, 1.6);
      this.made[i] = true;
    } else {
      this.made[i] = false;
      this.ctx.notifyCenterToast(`THAT IS ${PARTICLES[mode]}`, 1.8);
    }
  }

  private buildDonut(): void {
    this.donut = new DonutWorld(DONUT_C);
    this.donut.group.visible = false;
    this.root.add(this.donut.group);
    // Its floor reaches a little past the edges: you walk off, and the chamber wraps you round
    const H = DONUT_H + 1.2;
    this.floors.push({ rect: [DONUT_C.x - H, DONUT_C.x + H, DONUT_C.z - H, DONUT_C.z + H], y: DONUT_C.y, on: () => this.inDonut });
    for (const [x0, x1, z0, z1] of DONUT_WALLS) {
      this.walls.push({ rect: [DONUT_C.x + x0, DONUT_C.x + x1, DONUT_C.z + z0, DONUT_C.z + z1], top: DONUT_C.y + 1.6, on: () => this.inDonut });
    }
    DONUT_SPARKS.forEach((sp, k) => {
      this.spots.push({
        pos: new THREE.Vector3(DONUT_C.x + sp.x, DONUT_C.y, DONUT_C.z + sp.z),
        radius: 1.7,
        prompt: () => (this.inDonut && this.morph === 0 && !this.donutTaken[k] ? 'Pick up the spark' : null),
        use: () => this.takeSpark(k),
      });
    });
    // The way in: a small glowing square tile on the great leaf
    const tile = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 2.2), glowMat(0xc084fc, 0.85));
    tile.position.y = 0.05;
    const edgeA = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.12), glowMat(0x22d3ee, 0.95));
    edgeA.position.set(0, 0.1, -1.1);
    const edgeB = edgeA.clone();
    edgeB.position.z = 1.1;
    const edgeC = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.3), glowMat(0xf472b6, 0.95));
    edgeC.position.set(-1.1, 0.1, 0);
    const edgeD = edgeC.clone();
    edgeD.position.x = 1.1;
    const label = textSprite('A TINY WORLD', '#e9d5ff', 3, 'press Z here to shrink into it');
    label.position.y = 2.2;
    this.donutTile.add(tile, edgeA, edgeB, edgeC, edgeD, label);
    this.donutTile.position.copy(DONUT_TILE);
    this.donutTile.visible = false;
    this.big.add(this.donutTile);
    this.spots.push({
      pos: DONUT_TILE,
      radius: 1.8,
      prompt: () => (this.lockIndex === 3 && !this.inDonut && this.morph === 0 ? 'Shrink into the tiny world (Z)' : null),
      use: () => this.tryShrinkOrGrow(),
    });
  }

  private takeSpark(k: number): void {
    if (this.donutTaken[k]) return;
    this.donutTaken[k] = true;
    this.ctx.audio.playPulse(660 + k * 132, 0.2, 'triangle');
    const n = this.donutTaken.filter(Boolean).length;
    this.ctx.notifyCenterToast(`✦ SPARK ${n} / 3`, 1.6);
    if (n === 3) {
      this.ctx.narrate(['All three sparks! You reached every one of them by walking off the opposite edge. Press Z to grow back to the lotus.']);
    }
  }

  /** Map a point along the tiny tube to the same point along the normal-size rope. */
  private ropeZ(tubeZ: number): number {
    return ROPE_A + ((tubeZ - TUBE_START) / (TUBE_END - TUBE_START)) * (ROPE_B - ROPE_A);
  }

  private buildTinyWorld(): void {
    const w = this.tinyWorld;
    const len = TUBE_START - TUBE_END + 2;
    const tex = ropeTexture();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 6);
    this.tube = new THREE.Mesh(
      new THREE.CylinderGeometry(TUBE_R, TUBE_R, len, 48, 1, true),
      new THREE.MeshStandardMaterial({ map: tex, color: 0xf1e3b8, roughness: 0.85 })
    );
    this.tube.rotation.x = Math.PI / 2;
    this.tube.position.set(0, TUBE_Y, (TUBE_START + TUBE_END) / 2);
    this.tube.receiveShadow = true;
    w.add(this.tube);
    // Fibres sticking out (they show the tube turning as you walk round)
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const z = TUBE_END + Math.random() * len;
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.7 + Math.random() * 0.8, 4), mat(0xe7d7a3));
      f.position.set(Math.sin(a) * (TUBE_R + 0.3), TUBE_Y + Math.cos(a) * (TUBE_R + 0.3), z);
      f.rotation.z = -a;
      f.rotation.x = (Math.random() - 0.5) * 0.6;
      w.add(f);
    }
    // A painted stripe running along the top, so "around" is easy to see
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, len), glowMat(0xc084fc, 0.75));
    stripe.position.set(0, TUBE_Y + TUBE_R + 0.01, (TUBE_START + TUBE_END) / 2);
    w.add(stripe);
    const stripe2 = stripe.clone();
    stripe2.material = glowMat(0x22d3ee, 0.75);
    stripe2.position.set(0, TUBE_Y - TUBE_R - 0.01, (TUBE_START + TUBE_END) / 2);
    w.add(stripe2);

    // The knot: two great bands binding the top and sides of the tube
    const arc = KNOT_HALF * 2;
    for (const [z, thick] of [[KNOT_Z0 + 0.9, 0.85], [KNOT_Z1 - 0.9, 0.85], [(KNOT_Z0 + KNOT_Z1) / 2, 1.05]] as [number, number][]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R + 0.35, thick, 12, 48, arc), mat(0xc9a86a));
      band.rotation.z = Math.PI / 2 - arc / 2;
      band.position.set(0, TUBE_Y, z);
      band.castShadow = true;
      this.knot.add(band);
    }
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), mat(0xbf9a5a));
    lump.position.set(0, TUBE_Y + TUBE_R + 0.9, (KNOT_Z0 + KNOT_Z1) / 2);
    lump.scale.set(1.2, 0.8, 0.85);
    this.knot.add(lump);
    w.add(this.knot);
    const knotSign = textSprite('THE KNOT', '#fde68a', 2.6, 'it only binds the top and sides…');
    knotSign.position.set(0, TUBE_Y + TUBE_R + 4.4, (KNOT_Z0 + KNOT_Z1) / 2);
    w.add(knotSign);

    // The two leaves' edges, seen from so small they are green cliffs
    for (const [z, label] of [[TUBE_START + 1.6, 'THE NEAR LEAF'], [TUBE_END - 1.6, 'THE FAR LEAF · grow back here (Z)']] as [number, string][]) {
      const cliff = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 1.2, 40), mat(0x5aa54a));
      cliff.rotation.x = Math.PI / 2;
      cliff.position.set(0, TUBE_Y - 6, z);
      w.add(cliff);
      const s = textSprite(label, '#bbf7d0', 4.2);
      s.position.set(0, TUBE_Y + TUBE_R + 2.6, z + (z > 0 ? -1.2 : 1.2));
      w.add(s);
    }
    // Dust motes, as big as boulders now
    const motes = starField(260, 22, 0xfef3c7, 0.22);
    motes.position.set(0, TUBE_Y, -10);
    w.add(motes);
  }

  private buildLotus(): void {
    // The hidden lotus: a Calabi–Yau shape (the six curled dimensions), hovering over the great leaf
    this.cyMat = createCalabiYauMaterial();
    this.cyGeo = new THREE.BufferGeometry();
    const sheets = 25;
    const per = 10 * 8;
    this.cyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sheets * per * 3), 3));
    const idx: number[] = [];
    for (let s = 0; s < sheets; s++) {
      for (let iu = 0; iu < 9; iu++) {
        for (let iv = 0; iv < 7; iv++) {
          const a = s * per + iu * 8 + iv;
          const b = s * per + (iu + 1) * 8 + iv;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    this.cyGeo.setIndex(idx);
    this.cy = new THREE.Mesh(this.cyGeo, this.cyMat);
    this.cy.position.set(C.x, 4.2, C.z);
    this.cy.frustumCulled = false;
    this.big.add(this.cy);
    this.updateCY();
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.9, 24), mat(0xd8b4fe));
    altar.position.set(C.x, LEAF_Y + 0.45, C.z);
    this.big.add(altar);
    this.walls.push({ rect: [C.x - 1.3, C.x + 1.3, C.z - 1.3, C.z + 1.3], top: 1.05, on: () => this.stemGrow < 0.02 });
    const lotusSign = textSprite('THE HIDDEN LOTUS', '#f5d0fe', 4, 'six tiny curled dimensions');
    lotusSign.position.set(C.x, 8.2, C.z);
    this.big.add(lotusSign);

    // Outer petals around the shape: they open as the petals are tuned
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat(0xf9a8d4, { roughness: 0.5, emissive: 0x831843, emissiveIntensity: 0.15 }));
      p.scale.set(0.42, 1.25, 0.14);
      p.castShadow = true;
      this.outerPetals.push(p);
      this.big.add(p);
    }

    this.big.add(this.stones.group, this.song.group);
    this.song.group.visible = false;
  }

  private buildUniverses(): void {
    const specs: [Universe['kind'], string, number, number][] = [
      ['light', 'A UNIVERSE OF ONLY LIGHT', Math.PI / 6, 0xfff7d6],
      ['ice', 'A FROZEN UNIVERSE', (5 * Math.PI) / 6, 0xbfe9ff],
      ['life', 'A UNIVERSE OF STARS AND LIFE', (3 * Math.PI) / 2, 0x86efac],
    ];
    specs.forEach(([kind, title, a, col], i) => {
      const pos = new THREE.Vector3(C.x + Math.cos(a) * 8.2, 1.9, C.z + Math.sin(a) * 8.2);
      const group = new THREE.Group();
      group.position.copy(pos);
      const skin = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 20), bubbleMaterial(col, 1.2));
      group.add(skin);
      if (kind === 'light') {
        group.add(radiance(0xfff4cf, 2.2, 0.9));
      } else if (kind === 'ice') {
        for (let k = 0; k < 9; k++) {
          const ice = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + Math.random() * 0.12, 0), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 }));
          ice.position.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4).clampLength(0, 0.85);
          group.add(ice);
        }
      } else {
        group.add(miniGalaxy(0.8, 120));
        const planet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        planet.name = 'planet';
        group.add(planet);
      }
      const label = textSprite(`DOOR ${i + 1}`, '#e9d5ff', 2.6, 'it opens to a song');
      label.position.set(0, 2.1, 0);
      group.add(label);
      group.visible = false;
      this.big.add(group);
      this.universes.push({ kind, title, pos, group, skin, label, tried: false });
      this.walls.push({ rect: [pos.x - 1.0, pos.x + 1.0, pos.z - 1.0, pos.z + 1.0], on: () => group.visible && !this.tiny });
    });
  }

  private buildStem(): void {
    this.stem = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.25, TOP_Y, 16), mat(0x65a30d, { roughness: 0.6 }));
    this.stem.position.set(C.x, TOP_Y / 2, C.z);
    this.stem.castShadow = true;
    this.big.add(this.stem);
    this.walls.push({ rect: [C.x - 1.15, C.x + 1.15, C.z - 1.15, C.z + 1.15], top: TOP_Y - 0.1, on: () => this.stemGrow > 0.02 && !this.tiny });
    const stepMat = mat(0x84cc16, { roughness: 0.55 });
    for (let i = 0; i < STEPS; i++) {
      const a = -Math.PI / 2 + i * 0.45;
      const y = 0.75 + i * 0.46;
      const x = C.x + Math.cos(a) * HELIX_R;
      const z = C.z + Math.sin(a) * HELIX_R;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.2, 14), stepMat);
      s.position.set(x, y - 0.1, z);
      s.castShadow = true;
      s.receiveShadow = true;
      this.steps.push(s);
      this.big.add(s);
      this.floors.push({ disc: [x, z, 1.35], y, on: () => !this.tiny && this.stepGrown(i) >= 1 });
    }
    // The flower at the top: a seed-pod platform and great petals
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 1.6, 0.6, 28), mat(0xfacc15, { roughness: 0.5 }));
    pod.position.y = -0.3;
    pod.receiveShadow = true;
    this.flower.add(pod);
    for (let i = 0; i < 14; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat(0xfbcfe8, { emissive: 0x9d174d, emissiveIntensity: 0.12, roughness: 0.5 }));
      p.scale.set(1.2, 2.3, 0.3);
      const a = (i / 14) * Math.PI * 2;
      p.position.set(Math.cos(a) * 3.3, 0.6, Math.sin(a) * 3.3);
      p.lookAt(0, 0.6, 0);
      p.rotateX(-1.0);
      this.flower.add(p);
    }
    // Brahmā is shown only as light: a golden glow with four rays, looking four ways
    this.brahmaGlow = radiance(0xffd27a, 7, 0);
    this.brahmaGlow.position.y = 2.2;
    this.flower.add(this.brahmaGlow);
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.18, 3.2, 8), glowMat(0xffe7a3, 0));
      ray.rotation.z = Math.PI / 2;
      ray.rotation.y = (i * Math.PI) / 2;
      ray.position.set(Math.cos((i * Math.PI) / 2) * 1.8, 2.2, -Math.sin((i * Math.PI) / 2) * 1.8);
      this.rays.push(ray);
      this.flower.add(ray);
    }
    this.flower.position.set(C.x, TOP_Y, C.z);
    this.big.add(this.flower);
    this.floors.push({ disc: [C.x, C.z, 2.9], y: TOP_Y, on: () => !this.tiny && this.stemGrow >= 1 });
    this.setStem(0);
  }

  private stepGrown(i: number): number {
    return clamp01((this.stemGrow - 0.15 - (i / STEPS) * 0.75) / 0.08);
  }

  private setStem(k: number): void {
    const h = Math.max(0.01, k);
    this.stem.visible = k > 0.01;
    this.stem.scale.y = h;
    this.stem.position.y = (TOP_Y * h) / 2;
    this.steps.forEach((s, i) => {
      const g = this.stepGrown(i);
      s.visible = g > 0.02;
      s.scale.setScalar(Math.max(0.02, g));
    });
    const f = clamp01((k - 0.85) / 0.15);
    this.flower.visible = k > 0.85;
    this.flower.scale.setScalar(Math.max(0.01, f));
    this.flower.position.y = TOP_Y * h;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('curl');
      this.setCheckpoint(new THREE.Vector3(0, LEAF_Y, 12), 0);
      this.tellOnce([
        'Giant lotus leaves float on the cosmic waters. A rope runs to the next leaf: to you it’s a thin line, far too thin to walk on.',
        'But to an ant, a garden hose is not a line: it’s a round road it can walk all the way around. Walk to the end of the rope and press Z to shrink.',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, LEAF_Y, -15), 0);
      this.ctx.narrate([
        'String theory says every point of space hides six tiny curled-up dimensions, like the “around” of that rope, only far smaller. The shape they curl into is the hidden lotus ahead.',
        'If they are too small to see, how would we ever know? By weighing. Pull spreads out into every direction it can feel. Take this bead from stone to stone, each one half as far from the golden weight, and watch how fast its pull grows. Where it suddenly grows faster, two hidden directions have opened: plant a petal there.',
      ]);
    } else if (lock === 2) {
      this.setCheckpoint(new THREE.Vector3(0, LEAF_Y, -29), 0);
      this.universes.forEach((u) => (u.group.visible = true));
      this.song.group.visible = true;
      this.ctx.narrate([
        'Three doors, three universes. Each opens only to the song of a big circle, and yours is far too small. Hopeless?',
        'A string on a circle can run round it, or be wound round it. On a big circle running is easy and winding is hard. On a small one it is the other way about. (An idea from string theory.)',
      ]);
    } else if (lock === 3) {
      this.song.group.visible = false;
      this.setCheckpoint(new THREE.Vector3(-3.4, LEAF_Y, C.z + 6.2), Math.PI);
      this.universes.forEach((u, i) => (u.group.visible = i === this.chosen));
      this.donutTile.visible = true;
      this.ctx.narrate([
        'The rope had ONE curled dimension. Now try TWO at once. Step onto the glowing square tile by the lotus and press Z to shrink into a tiny world.',
        'In it, every edge is glued to the opposite edge: walk off the top and you come back at the bottom; off the left, back at the right. Glue a sheet like that and you get a donut. String theory needs six curled dimensions at once!',
      ]);
    } else if (lock === 4) {
      // A friend brought the last spark home while you were still in the donut world: grow back too
      if (this.inDonut || this.morphTo?.donut) {
        this.ctx.notifyCenterToast('A FRIEND BROUGHT THE LAST SPARK HOME · GROWING BACK TO THE LOTUS', 2.4);
        this.beginMorph({ tiny: false, donut: false, pos: new THREE.Vector3(DONUT_TILE.x, LEAF_Y, DONUT_TILE.z + 2.0) });
      }
      this.setCheckpoint(new THREE.Vector3(1.0, LEAF_Y, C.z + 2.2), Math.PI);
      this.universes.forEach((u, i) => (u.group.visible = i === this.chosen));
      this.donutTile.visible = false;
      this.veena.visible = true;
      this.ctx.narrate([
        'Remember the very first sound, Nārada’s veena string humming through a spark? Here is a veena as big as a house. Some scientists think everything is made of tiny vibrating strings (it’s only an idea so far).',
        'How a string wobbles decides what it makes: one hump is light, two an electron, three a quark. Stand in a coloured ring, press Q or E until the string matches the green picture above it, and pluck it with SPACE.',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(0, LEAF_Y, -31.5), Math.PI);
      this.universes.forEach((u, i) => (u.group.visible = i === this.chosen));
      this.donutTile.visible = false;
      this.veena.visible = false;
      this.ctx.narrate([
        'From the waters a lotus stem rises, and on its flower Brahmā is born, ready to shape the universe you chose.',
        'Climb the stem’s steps all the way to the flower, and hold SPACE at the top.',
      ]);
    }
  }

  /** II: the next round of stones, or the lotus opens. */
  private nextStones(round: number): void {
    if (round <= this.stones.round) return;
    this.stones.goTo(round);
    this.ctx.audio.playLockChime(1);
    if (!this.stones.done) this.ctx.notifyCenterToast('AGAIN · THIS TIME, NO NUMBERS', 2);
  }

  /** III: a door opens, and you see which universe is behind it. */
  private openDoor(round: number): void {
    if (round <= this.song.round) return;
    this.song.goTo(round);
    for (let i = 0; i < Math.min(round, this.universes.length); i++)
      if (!this.universes[i].tried) {
        this.universes[i].tried = true;
        this.updateUniverseLabel(i);
      }
    this.ctx.audio.playLockChime(2);
    if (this.song.done) this.chosen = 2;
  }

  private updateUniverseLabel(i: number): void {
    const u = this.universes[i];
    u.group.remove(u.label);
    u.label = textSprite(u.title, u.kind === 'life' ? '#bbf7d0' : '#94a3b8', 3.4, u.kind === 'life' ? 'stars, rivers and life' : 'no life can grow here');
    u.label.position.set(0, 2.1, 0);
    u.group.add(u.label);
    (u.skin.material as THREE.ShaderMaterial).uniforms.uGlow.value = u.kind === 'life' ? 1.8 : 1.2;
  }

  // ───────────── per frame ─────────────

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    const r = super.update(dt, elapsed, input);
    // The base just placed the avatar and camera for walking on flat ground. On the tube, we roll
    // the avatar around the tube's axis and follow with an "ant's-eye" camera.
    const avatar = this.avatarGroup();
    this.footRing().visible = !this.tiny;
    const cam = this.ctx.camera;
    if (this.tiny) {
      avatar.rotation.order = 'ZYX';
      avatar.rotation.z = -this.theta;
      const up = new THREE.Vector3(Math.sin(this.theta), Math.cos(this.theta), 0);
      this.camUp.lerp(up, Math.min(1, dt * 6)).normalize();
      const want = this.pos.clone().addScaledVector(this.camUp, 2.9).add(new THREE.Vector3(0, 0, 6.2));
      this.tubeCam.lerp(want, Math.min(1, dt * 6));
      cam.position.copy(this.tubeCam);
      cam.up.copy(this.camUp);
      cam.lookAt(this.pos.clone().addScaledVector(this.camUp, 1.1).add(new THREE.Vector3(0, 0, -3.5)));
    } else {
      avatar.rotation.z = 0;
      if (cam.up.y < 0.999) {
        cam.up.set(0, 1, 0);
        cam.lookAt(this.pos.x, this.pos.y + 1.5, this.pos.z);
      }
    }
    return r;
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.water.update(t);
    this.cyMat.uniforms.uTime.value = t;
    this.cy.rotation.y = t * 0.25;
    let metric = '';
    let prompt: string | undefined;
    // The keys this puzzle uses (the tiny rope, the donut world and the veena set their own below)
    const TURN = '<strong>WASD</strong> Walk';
    let controls: string | undefined = [
      `${TURN} · <strong>Z</strong> Shrink (at the end of the rope)`,
      `${TURN} · <strong>SPACE</strong> Plant a petal where the pull changes`,
      `${TURN} · <strong>Q / E</strong> Less / more, at a stand`,
      `${TURN} · <strong>Z</strong> Shrink into the tiny world`,
      undefined,
      `${TURN} · <strong>SPACE</strong> Hold at the top to climb out`,
    ][this.lockIndex];
    let warp = 0;
    let strain = 0;
    const active: PowerId[] = [];

    // ---- shrinking and growing (Z) ----
    if (this.morph !== 0) {
      this.morphT += dt;
      const k = this.morphT / 0.9;
      warp = Math.sin(Math.min(1, k) * Math.PI) * 0.9;
      strain = warp * 0.6;
      if (k >= 0.5 && this.morphTo) {
        this.swapScale(this.morphTo);
        this.morphTo = null;
      }
      if (k >= 1) {
        this.morph = 0;
        this.speedScale = this.tiny ? 0 : 1;
      }
    } else if (this.pressed(input, 'KeyZ')) {
      this.tryShrinkOrGrow();
    }

    if (this.tiny) {
      active.push('curl');
      controls = '<strong>A / D</strong> Walk AROUND the rope · <strong>W / S</strong> Walk along it · <strong>Z</strong> Grow back (at the ends)';
      if (this.morph === 0) this.walkTube(dt, input);
      this.camYaw = 0;
      const deg = Math.round(((wrap(this.theta) * 180) / Math.PI + 360) % 360);
      metric = `YOU ARE SMALLER THAN AN ANT · AROUND THE ROPE: ${deg}° · ALONG: ${Math.round(((TUBE_START - this.tubeZ) / (TUBE_START - TUBE_END)) * 100)}%`;
      if (this.laps > 0) metric += `\nYOU WALKED ALL THE WAY ROUND ${this.laps}× AND CAME BACK TO WHERE YOU STARTED!`;
      if (this.tubeZ < TUBE_END + 2.5) prompt = 'Z · GROW BACK TO NORMAL SIZE';
      else if (this.tubeZ > KNOT_Z1 && this.tubeZ < KNOT_Z1 + 3.5 && Math.abs(wrap(this.theta)) < KNOT_HALF) prompt = 'THE KNOT BLOCKS THE TOP. WALK SIDEWAYS (A / D) AROUND TO THE UNDERSIDE!';
      else if (this.tubeZ > TUBE_START - 1.5) prompt = 'Z · GROW BACK (OR WALK ALONG THE ROPE WITH W)';
    } else if (this.lockIndex === 0 && this.morph === 0) {
      if (this.near(SHRINK_A, 2.4) || this.near(SHRINK_B, 2.4)) prompt = 'Z · SHRINK DOWN TO WALK ON THE ROPE';
    }

    this.view = null;
    if (this.lockIndex === 1 && !this.tiny) {
      const r = this.tickStones(dt, t, input);
      metric = r.metric;
      prompt = r.prompt;
    }

    if (this.lockIndex === 2) {
      const r = this.tickSong(dt, t, input);
      metric = r.metric;
      prompt = r.prompt;
      warp = r.warp;
    }

    if (this.lockIndex === 3) {
      const n = this.donutTaken.filter(Boolean).length;
      if (this.inDonut) {
        if (this.morph === 0) this.wrapDonut();
        active.push('curl');
        controls = '<strong>WASD</strong> Walk (off any edge!) · <strong>SPACE</strong> Pick up a spark · <strong>Z</strong> Grow back';
        metric = `THE DONUT WORLD · SPARKS ${n} / 3 · EDGES CROSSED ${this.wraps}\nTop ↔ bottom and left ↔ right are glued: two curled dimensions`;
        if (n === 3) prompt = 'Z · GROW BACK TO THE LOTUS';
        else {
          const k = this.nextSparkIndex();
          const sp = DONUT_SPARKS[k];
          if (!this.inNook(sp)) prompt = `A SPARK SITS IN A NOOK OPEN TO ${sp.opensTo.toUpperCase()} · WALK OFF THE OTHER SIDE`;
        }
      } else {
        metric = `SPARKS GATHERED ${n} / 3 · the tiny world waits by the lotus`;
        if (this.near(DONUT_TILE, 1.9) && this.morph === 0) prompt = 'Z · SHRINK INTO THE TINY DONUT WORLD';
      }
    }
    this.donut.update(t, { x: this.pos.x - DONUT_C.x, z: this.pos.z - DONUT_C.z }, this.donutTaken);
    if (this.donutTile.visible) this.donutTile.rotation.y = Math.sin(t * 0.6) * 0.05;

    if (this.lockIndex === 4 && !this.tiny) {
      controls = '<strong>WASD</strong> Walk · <strong>Q / E</strong> Shake slower / faster (hold) · <strong>SPACE</strong> Pluck the string';
      const at = this.strings.findIndex((st) => this.near(st.stand, 1.3));
      // At a string, swing the camera round to the south so you see the strings side-on (the humps show)
      if (at >= 0 && !input.mouseDown) {
        let d = 0 - this.camYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.camYaw += d * Math.min(1, dt * 2.5);
        this.camPitch += (0.44 - this.camPitch) * Math.min(1, dt * 2.5);
      }
      if (at >= 0 && this.atomT < 0) {
        const dir = (this.held(input, 'KeyE') ? 1 : 0) - (this.held(input, 'KeyQ') ? 1 : 0), was = answers(this.shake[at]);
        if (dir) {
          this.shake[at] = Math.max(0.8, Math.min(4.2, this.shake[at] + dir * dt * 0.95));
          this.made[at] = false;
          const now = answers(this.shake[at]), mode = Math.round(this.shake[at]);
          this.modes[at] = Math.max(1, Math.min(4, mode));
          // It answers with its note each time a whole number of waves fits
          if (now > 0.8 && was <= 0.8) {
            this.pluckAmp[at] = Math.max(this.pluckAmp[at], 0.6);
            this.ctx.audio.playPulse(264 * mode, 0.13, 'triangle');
          }
        }
        const m = this.modes[at], rests = answers(this.shake[at]) > 0.8;
        prompt = !rests ? 'IT WILL NOT REST BETWEEN' : this.made[at] ? `✓ THIS STRING MAKES ${PARTICLES[m]}` : 'HOLD Q / E · SHAKE IT SLOWER / FASTER · SPACE PLUCKS IT';
      }
      const n = this.made.filter(Boolean).length;
      metric = `THE COSMIC VEENA · PARTICLES MADE ${n} / 3\n${this.strings
        .map((_, i) => `${PART_NAMES[partColour(i, this.team)] ?? 'GOLD'} ${this.modes[i]} hump${this.modes[i] > 1 ? 's' : ''}${this.made[i] ? ' ✓' : ''}`)
        .join(' · ')}  (an idea from string theory)`;
      if (n === 3 && this.atomT < 0) {
        this.atomT = 0;
        this.atom.visible = true;
        this.ctx.audio.playBreakoutRiser(10);
        this.ctx.notifyCenterToast('✦ QUARK + ELECTRON + LIGHT = AN ATOM ✦', 2.4);
      }
      if (this.atomT >= 0) {
        this.atomT = Math.min(1, this.atomT + dt / 2.4);
        warp = Math.max(warp, Math.sin(this.atomT * Math.PI) * 0.4);
        if (this.atomT >= 1) this.solve(4);
      }
    }
    this.animateVeena(dt, t);

    if (this.lockIndex >= 5) {
      this.stemGrow = Math.min(1, this.stemGrow + dt / 5);
      this.setStem(this.stemGrow);
      if (this.stemGrow < 1) {
        prompt = 'THE LOTUS STEM IS RISING…';
        warp = Math.max(warp, 0.15);
      } else {
        const k = this.holdToFinish(dt, input, this.topPos, 2.3, 2.6, 5);
        warp = Math.max(warp, k * 0.9);
        strain = Math.max(strain, k * 0.5);
        if (this.near(this.topPos, 2.3)) prompt = k > 0 ? `CLIMBING OUT OF THE UNIVERSE… ${Math.round(k * 100)}%` : 'HOLD SPACE ON THE FLOWER';
        // On the flower, look down from above so the petals don't hide you
        if (this.pos.y > TOP_Y - 1.5) this.camPitch += (0.95 - this.camPitch) * Math.min(1, dt * 3);
        metric = `THE LOTUS STEM · HEIGHT ${Math.max(0, this.pos.y).toFixed(1)} / ${TOP_Y}`;
      }
      const glow = clamp01((this.stemGrow - 0.85) / 0.15);
      (this.brahmaGlow.material as THREE.SpriteMaterial).opacity = glow * (0.75 + Math.sin(t * 1.7) * 0.15);
      this.rays.forEach((ray, i) => {
        (ray.material as THREE.MeshBasicMaterial).opacity = glow * (0.5 + 0.3 * Math.sin(t * 2 + i));
      });
      this.flower.rotation.y = t * 0.08;
    }

    this.animateLotus(dt, t);
    return { metricText: metric, centerPrompt: prompt, controlsOverride: controls, warpPulse: warp, strainLevel: strain, activePowers: active };
  }

  /** II: walk the bead towards the weight, and mark where its pull starts to grow faster. */
  private tickStones(dt: number, t: number, input: InputState): { metric: string; prompt?: string } {
    const st = this.stones;
    if (st.done) {
      this.ctx.audio.playBreakoutRiser(10);
      this.solve(1);
      return { metric: '' };
    }
    if (Math.abs(this.pos.z - STONES_AT.z) < 5) this.view = this.stonesView;
    const at = st.stoneAt(this.pos), change = at < 0 ? -1 : st.changeAt(at);
    if (at >= 0 && !((st.seen >> at) & 1)) {
      st.seen |= 1 << at;
      // Its sound rises with the pull: the steps between the notes widen where the pull does
      this.ctx.audio.playPulse(110 * Math.pow(st.growthAt(at), 0.32), 0.16, 'triangle');
    }
    if (at > 0 && this.pressed(input, 'Space')) {
      if (change < 0 || !((st.seen >> (at - 1)) & 1)) {
        st.wither(at);
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(change < 0 ? 'NO FASTER HERE THAN THE STONE BEFORE' : 'FEEL THE STONE BEFORE IT FIRST', 1.6);
      } else if (!isMyPart(change, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`A CHANGE! THIS PETAL IS ${partName(change, this.team)}`, 1.8);
      } else if (!((st.planted >> change) & 1)) {
        st.planted |= 1 << change;
        this.ctx.audio.playTwoTones(330, 495 + change * 110, 0.8, 0.14);
        this.ctx.notifyCenterToast('✦ TWO HIDDEN DIRECTIONS', 1.6);
      }
    }
    if (st.planted === 7) this.nextStones(st.round + 1);
    const n = [0, 1, 2].filter((k) => (st.planted >> k) & 1).length;
    return {
      metric: `HIDDEN DIRECTIONS FOUND ${n * 2} / 6 · ROUND ${Math.min(st.round + 1, PULL_ROUNDS.length)} / ${PULL_ROUNDS.length}`,
      prompt: at > 0 && !(change >= 0 && (st.planted >> change) & 1) ? 'SPACE · PLANT A PETAL HERE' : undefined,
    };
  }

  /** III: say how the string runs and winds on your little circle until it sings the door's song. */
  private tickSong(dt: number, t: number, input: InputState): { metric: string; prompt?: string; warp: number } {
    const s = this.song;
    if (s.done) {
      this.solve(2);
      return { metric: '', warp: 0 };
    }
    if (this.pos.z > C.z + 4) this.view = this.songView;
    let at = -1;
    for (let i = 0; i < 3; i++) if (this.near(s.stands[i], 1.1)) at = i;
    const by = (this.pressed(input, 'KeyE') ? 1 : 0) - (this.pressed(input, 'KeyQ') ? 1 : 0);
    if (at >= 0 && by) {
      if (!isMyPart(at, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`THIS STAND IS ${partName(at, this.team)}`, 1.4);
      } else if (s.turn(at, by)) this.tuneFor = 0.25;
      else this.ctx.audio.playErrorThud();
    }
    const opened = s.update(dt, t, (i) => partColourHex(partOwner(i, this.team), this.team));
    // After every change you hear the door's song and yours together: they beat until they are one
    if (this.tuneFor > 0 && (this.tuneFor -= dt) <= 0) this.ctx.audio.playTwoTones(196 + energy(s.door) * 70, 196 + energy(s.mine) * 70, 1.3, 0.09 + s.closeness * 0.08);
    if (opened) this.openDoor(s.round + 1);
    return {
      metric: `DOORS OPEN ${s.round} / ${DOORS.length} · AN IDEA FROM STRING THEORY`,
      prompt: s.same ? 'THE SAME SONG' : at >= 0 ? 'Q / E · LESS / MORE' : undefined,
      warp: s.same ? 0.2 : 0,
    };
  }

  private animateVeena(dt: number, t: number): void {
    if (!this.veena.visible) return;
    this.strings.forEach((st, i) => {
      const mode = this.modes[i];
      this.pluckAmp[i] = Math.max(0, this.pluckAmp[i] - dt * 0.55);
      // Let go and it snaps to the nearest whole number of waves
      const off = mode - this.shake[i];
      this.shake[i] += Math.sign(off) * Math.min(Math.abs(off), dt * 0.45);
      const whole = answers(this.shake[i]);
      st.curve.mode = mode;
      st.curve.amp = 0.03 + (0.11 + this.pluckAmp[i] * 0.5) * whole;
      // Higher patterns wobble faster: their notes are the string's harmonics
      st.curve.phase = t * (3 + mode * 2.2);
      st.mesh.geometry.dispose();
      st.mesh.geometry = new THREE.TubeGeometry(st.curve, 72, 0.12, 6);
      const ok = this.made[i];
      (st.mesh.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x4ade80 : partColourHex(i, this.team));
      (st.ghost.material as THREE.MeshBasicMaterial).opacity = ok ? 0.25 : 0.55 + Math.sin(t * 2 + i) * 0.1;
      (st.ring.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x4ade80 : partColourHex(i, this.team));
      if (st.labelMode !== mode * 10 + (ok ? 1 : 0)) {
        st.labelMode = mode * 10 + (ok ? 1 : 0);
        if (st.label) {
          this.veena.remove(st.label);
          st.label.material.map?.dispose();
          st.label.material.dispose();
        }
        st.label = textSprite(`${mode} HUMP${mode > 1 ? 'S' : ''}${ok ? ' ✓' : ''}`, ok ? '#bbf7d0' : '#e9d5ff', 1.7, PARTICLES[mode].toLowerCase());
        st.label.position.set(VEENA_X1 + 1.1, VEENA_YS[i] + 0.55, z0Of(i));
        this.veena.add(st.label);
      }
    });
    if (this.atom.visible) {
      const k = smooth(Math.max(0, this.atomT));
      this.atom.position.set(-0.8, VEENA_YS[0] + 0.8 + k * 2.0, VEENA_ZS[1]);
      this.atom.scale.setScalar(Math.max(0.05, k));
      const e = this.atom.getObjectByName('electron');
      if (e) e.position.set(Math.cos(t * 3) * 1.3, Math.sin(t * 3) * 1.3 * Math.cos(Math.PI / 2.6), Math.sin(t * 3) * 1.3 * Math.sin(Math.PI / 2.6));
      const n = this.atom.getObjectByName('nucleus');
      if (n) n.rotation.z = t * 1.5;
    }
  }

  private tryShrinkOrGrow(): void {
    if (!this.ctx.hasPower('curl')) {
      this.ctx.notifyCenterToast('YOU HAVEN’T BEEN GIVEN THAT POWER YET', 1.6);
      return;
    }
    if (this.inDonut) {
      const n = this.donutTaken.filter(Boolean).length;
      if (n < 3) this.ctx.notifyCenterToast(`GROWING BACK WITH ${n} / 3 SPARKS · YOU CAN COME BACK FOR THE REST`, 2);
      this.beginMorph({ tiny: false, donut: false, pos: new THREE.Vector3(DONUT_TILE.x, LEAF_Y, DONUT_TILE.z + 2.0) });
      return;
    }
    if (!this.tiny && this.lockIndex === 3 && this.near(DONUT_TILE, 1.9)) {
      this.beginMorph({ tiny: false, donut: true, pos: DONUT_C.clone() });
      return;
    }
    if (!this.tiny) {
      if (this.near(SHRINK_A, 2.4)) this.beginMorph({ tiny: true, pos: this.tubePoint(TUBE_START - 0.5, 0), z: TUBE_START - 0.5 });
      else if (this.near(SHRINK_B, 2.4)) this.beginMorph({ tiny: true, pos: this.tubePoint(TUBE_END + 0.6, 0), z: TUBE_END + 0.6 });
      else this.ctx.notifyCenterToast('NOTHING TINY TO EXPLORE HERE · TRY AT THE END OF THE ROPE', 1.8);
      return;
    }
    if (this.tubeZ < TUBE_END + 2.5) this.beginMorph({ tiny: false, pos: new THREE.Vector3(0, LEAF_Y, -14.2) });
    else if (this.tubeZ > TUBE_START - 1.5) this.beginMorph({ tiny: false, pos: new THREE.Vector3(0, LEAF_Y, 8.2) });
    else this.ctx.notifyCenterToast('GROW BACK AT AN END OF THE ROPE · HERE YOU’D FALL INTO THE WATER!', 1.8);
  }

  private beginMorph(to: { tiny: boolean; pos: THREE.Vector3; z?: number; donut?: boolean }): void {
    this.morph = to.tiny ? -1 : 1;
    this.morphT = 0;
    this.morphTo = to;
    this.speedScale = 0;
    this.ctx.audio.playPulse(to.tiny ? 990 : 330, 0.14, 'sine');
  }

  private swapScale(to: { tiny: boolean; pos: THREE.Vector3; z?: number; donut?: boolean }): void {
    if (to.donut !== undefined) {
      this.setDonut(to.donut, to.pos);
      return;
    }
    this.tiny = to.tiny;
    this.big.visible = !to.tiny;
    this.tinyWorld.visible = to.tiny;
    if (to.tiny) {
      this.theta = 0;
      this.lastTheta = 0;
      this.laps = 0;
      this.tubeZ = to.z ?? TUBE_START - 0.5;
      this.moveTo(to.pos, 0);
      this.camUp.set(0, 1, 0);
      this.tubeCam.copy(to.pos).add(new THREE.Vector3(0, 2.9, 6.2));
      if (!this.aroundTold) {
        this.aroundTold = true;
        this.ctx.narrate([
          'Now you’re smaller than an ant, and the thin rope is a great round road. Press A or D: you walk AROUND it. Keep going and you come back to where you started. That’s a curled-up dimension!',
        ]);
      }
    } else {
      this.moveTo(to.pos, 0);
      const cam = this.ctx.camera;
      cam.up.set(0, 1, 0);
      if (this.lockIndex === 0 && to.pos.z < 0) {
        this.ctx.notifyCenterToast('PAST THE KNOT! BACK TO NORMAL SIZE', 2);
        this.solve(0);
      }
    }
  }

  /** Into (or out of) the donut world. */
  private setDonut(on: boolean, pos: THREE.Vector3): void {
    this.inDonut = on;
    this.big.visible = !on;
    this.donut.group.visible = on;
    this.moveTo(pos, Math.PI);
    this.prevTickPos.copy(pos);
    // Put the camera straight behind you in the new place (no long swoop)
    const d = this.camDist;
    this.ctx.camera.position.set(
      pos.x + Math.sin(this.camYaw) * d * Math.cos(this.camPitch),
      pos.y + 1.5 + d * Math.sin(this.camPitch),
      pos.z + Math.cos(this.camYaw) * d * Math.cos(this.camPitch)
    );
    if (on) {
      this.setCheckpoint(DONUT_C.clone(), Math.PI);
      if (!this.donutToldInside) {
        this.donutToldInside = true;
        this.ctx.narrate(['Look past the edges: the same little world repeats, again and again, and that faint gold figure out there is YOU. In a donut world, going straight on brings you back round.']);
      }
    } else {
      // (After lock IV the next puzzle's own checkpoint stands)
      if (this.lockIndex === 3) this.setCheckpoint(new THREE.Vector3(DONUT_TILE.x, LEAF_Y, DONUT_TILE.z + 2.8), Math.PI);
      if (this.lockIndex === 3 && this.donutTaken.every(Boolean)) this.solve(3);
    }
  }

  /** Walking off an edge of the donut world brings you back on the opposite edge. */
  private wrapDonut(): void {
    const lx = this.pos.x - DONUT_C.x;
    const lz = this.pos.z - DONUT_C.z;
    let dx = 0;
    let dz = 0;
    if (lx > DONUT_H) dx = -DONUT_L;
    else if (lx < -DONUT_H) dx = DONUT_L;
    if (lz > DONUT_H) dz = -DONUT_L;
    else if (lz < -DONUT_H) dz = DONUT_L;
    if (dx === 0 && dz === 0) {
      this.prevTickPos.copy(this.pos);
      return;
    }
    const nx = this.pos.x + dx;
    const nz = this.pos.z + dz;
    if (this.blocked(nx, nz, this.pos.y)) {
      // A wall stands right at the other side of this seam: you can't come through here
      if (dx !== 0) this.pos.x = DONUT_C.x + Math.sign(lx) * (DONUT_H - 0.02);
      if (dz !== 0) this.pos.z = DONUT_C.z + Math.sign(lz) * (DONUT_H - 0.02);
      this.prevTickPos.copy(this.pos);
      return;
    }
    this.pos.x = nx;
    this.pos.z = nz;
    // Keep the walk animation and the camera continuous across the seam
    this.setLastPos(new THREE.Vector3(this.prevTickPos.x + dx, this.prevTickPos.y, this.prevTickPos.z + dz));
    const cam = this.ctx.camera;
    cam.position.x += dx;
    cam.position.z += dz;
    this.prevTickPos.copy(this.pos);
    this.wraps += 1;
    this.ctx.audio.playPulse(990, 0.08, 'sine');
    this.ctx.notifyCenterToast(dz !== 0 ? (dz > 0 ? '↻ OFF THE TOP… BACK AT THE BOTTOM!' : '↻ OFF THE BOTTOM… BACK AT THE TOP!') : dx > 0 ? '↻ OFF THE LEFT… BACK AT THE RIGHT!' : '↻ OFF THE RIGHT… BACK AT THE LEFT!', 1.4);
    if (this.wraps === 1) this.ctx.narrate(['No wall, no edge: the world just curled back round. That direction is a curled dimension, and so is the other one.']);
  }

  /** 0 normal size · 1 tiny on the rope's tube · 2 inside the donut world. */
  private sizeMode(): number {
    return this.inDonut ? 2 : this.tiny ? 1 : 0;
  }

  /** Co-op: friends learn which world-size you are in through your "W". */
  getW(): number {
    return this.sizeMode();
  }

  /** Co-op: a friend in a different-sized world is only a faint ghost to you. */
  friendIsGhost(w: number): boolean {
    return Math.round(w) !== this.sizeMode();
  }

  /** Co-op: a tiny friend is drawn where they shrank: on the rope, or on the donut tile. */
  placeFriend(pos: THREE.Vector3, w: number): THREE.Vector3 {
    const theirs = Math.round(w);
    const mine = this.sizeMode();
    if (theirs === mine) return pos;
    if (theirs === 2) return new THREE.Vector3(DONUT_TILE.x, LEAF_Y, DONUT_TILE.z);
    if (theirs === 1 && mine === 0) return new THREE.Vector3(0, ROPE_H - 0.9, this.ropeZ(pos.z));
    return pos;
  }

  private tubePoint(z: number, theta: number): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(theta) * TUBE_R, TUBE_Y + Math.cos(theta) * TUBE_R, z);
  }

  private knotBlocks(z: number, theta: number): boolean {
    return z > KNOT_Z0 && z < KNOT_Z1 && Math.abs(wrap(theta)) < KNOT_HALF;
  }

  private walkTube(dt: number, input: InputState): void {
    const k = input.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 1.5 : 1;
    let nz = Math.max(TUBE_END, Math.min(TUBE_START, this.tubeZ - fwd * 3.6 * run * dt));
    let nth = this.theta + side * (3.2 * run / TUBE_R) * dt;
    if (this.knotBlocks(nz, nth)) {
      if (!this.knotBlocks(this.tubeZ, nth)) nz = this.tubeZ;
      else if (!this.knotBlocks(nz, this.theta)) nth = this.theta;
      else {
        nz = this.tubeZ;
        nth = this.theta;
      }
    }
    const before = this.tubePoint(this.tubeZ, this.theta);
    this.tubeZ = nz;
    // Count full laps (you come back to where you started)
    const d = wrap(nth - this.lastTheta);
    this.theta = nth;
    this.lapAcc += d;
    this.lastTheta = nth;
    if (Math.abs(this.lapAcc) >= Math.PI * 2) {
      this.lapAcc = 0;
      this.laps += 1;
      this.ctx.audio.playLockChime(1);
      if (this.laps === 1) this.ctx.narrate(['All the way round and back where you started! A curled dimension has no edge. It just comes back to itself.']);
    }
    const now = this.tubePoint(this.tubeZ, this.theta);
    this.pos.copy(now);
    // Tell the walking animation how far we really moved (the base only measures x and z)
    const moved = now.distanceTo(before);
    this.setLastPos(new THREE.Vector3(now.x - moved, now.y, now.z));
    // (The base already turned you to face the way you walk: along is −z, around is ±x.)
  }

  private lapAcc = 0;

  private nextSparkIndex(): number {
    const lx = this.pos.x - DONUT_C.x;
    const lz = this.pos.z - DONUT_C.z;
    // The nook you're standing in first, else the first one not yet taken
    const here = DONUT_SPARKS.findIndex((sp, k) => !this.donutTaken[k] && this.inNook(sp));
    if (here >= 0) return here;
    let best = this.donutTaken.findIndex((x) => !x);
    let bestD = Infinity;
    DONUT_SPARKS.forEach((sp, k) => {
      if (this.donutTaken[k]) return;
      const d = Math.hypot(sp.entry[0] - lx, sp.entry[1] - lz);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    });
    return Math.max(0, best);
  }

  private inNook(sp: (typeof DONUT_SPARKS)[number]): boolean {
    const lx = this.pos.x - DONUT_C.x;
    const lz = this.pos.z - DONUT_C.z;
    const [x0, x1, z0, z1] = sp.nook;
    return this.inDonut && lx >= x0 - 0.1 && lx <= x1 + 0.1 && lz >= z0 - 0.1 && lz <= z1 + 0.1;
  }

  private animateLotus(dt: number, t: number): void {
    this.stones.group.visible = this.lockIndex === 1 && !this.tiny;
    if (this.stones.group.visible) this.stones.update(dt, t, this.pos);
    for (let i = 0; i < 3; i++) {
      const aim = this.lockIndex > 1 || (this.stones.planted >> i) & 1 ? PETALS_OPEN[i] : PETALS_SHUT[i];
      this.petals[i] += (aim - this.petals[i]) * Math.min(1, dt * 2);
    }
    // The Calabi–Yau shape follows the petals; it settles into symmetry when they are tuned
    const key = this.petals.map((v) => v.toFixed(2)).join(',');
    if (key !== this.cyKey) {
      this.cyKey = key;
      this.updateCY();
    }
    const harmony = [0, 1, 2].filter((i) => (this.stones.planted >> i) & 1).length / 3;
    const tuned = this.lockIndex >= 2;
    this.cyMat.uniforms.uHarmony.value = tuned ? 1 : harmony;
    this.bloom = Math.min(1, Math.max(this.bloom, tuned ? this.bloom + dt * 0.5 : 0));
    const open = tuned ? smooth(this.bloom) : harmony * 0.4;
    this.outerPetals.forEach((p, i) => {
      const a = (i / this.outerPetals.length) * Math.PI * 2 + t * 0.05;
      // Opening, the petals fold down flat around the lotus (out of the camera's way)
      const r = 1.5 + open * 1.3;
      p.position.set(C.x + Math.cos(a) * r, 2.2 - open * 1.1, C.z + Math.sin(a) * r);
      p.lookAt(C.x, 2.2 - open * 1.1, C.z);
      p.rotateX(-0.25 - open * 1.2);
    });
    // When the stem rises the hidden lotus rides up into the flower
    if (this.lockIndex >= 5) {
      const k = smooth(this.stemGrow);
      this.cy.position.y = 4.2 + (TOP_Y + 2.5 - 4.2) * k;
      this.cy.scale.setScalar(0.68 * (1 - k * 0.45));
      this.outerPetals.forEach((p) => (p.visible = this.stemGrow < 0.3));
    }
    this.cy.visible = !this.tiny;
    // Once open, the lotus settles smaller so the universes around it are easy to see
    if (this.lockIndex === 2) this.cy.scale.setScalar(Math.max(0.68, this.cy.scale.x - dt * 0.3));
    // Universes gently bob; the chosen one glows
    this.universes.forEach((u, i) => {
      u.group.position.y = u.pos.y + Math.sin(t * 1.1 + i * 2) * 0.12;
      (u.skin.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      const planet = u.group.getObjectByName('planet');
      if (planet) planet.position.set(Math.cos(t * 0.8) * 0.55, 0.1, Math.sin(t * 0.8) * 0.55);
      if (this.lockIndex >= 5 && i === this.chosen) {
        const k = smooth(this.stemGrow);
        u.group.position.set(u.pos.x * (1 - k), u.pos.y + (TOP_Y + 4.5 - u.pos.y) * k, u.pos.z + (C.z - u.pos.z) * k);
      }
    });
  }

  private updateCY(): void {
    const [v0, v1, v2] = this.petals;
    const alpha = 0.25 + v0 * 0.8;
    const stretch = 0.55 + v1 * 0.82;
    const fan = (v2 - PETAL_TARGET) * 2.4;
    const pos = this.cyGeo.attributes.position.array as Float32Array;
    let o = 0;
    for (let k1 = 0; k1 < 5; k1++) {
      for (let k2 = 0; k2 < 5; k2++) {
        const rot = (k1 - 2) * fan + (k2 - 2) * fan * 0.5;
        const cr = Math.cos(rot);
        const sr = Math.sin(rot);
        for (let iu = 0; iu <= 9; iu++) {
          const u = (iu / 9) * (Math.PI * 0.5);
          for (let iv = 0; iv <= 7; iv++) {
            const v = -0.72 + (iv / 7) * 1.44;
            const p = calabiYauPoint(u, v, 5, k1, k2, alpha);
            const x = p.x * 1.9;
            const y = p.y * 1.9 * stretch;
            const z = p.z * 1.9;
            pos[o++] = x * cr - z * sr;
            pos[o++] = y;
            pos[o++] = x * sr + z * cr;
          }
        }
      }
    }
    this.cyGeo.attributes.position.needsUpdate = true;
    this.cyGeo.computeVertexNormals();
  }

  protected objective(): THREE.Vector3 | null {
    if (this.tiny) return this.tubeZ < TUBE_END + 3 ? null : this.tubePoint(TUBE_END + 1.2, 0);
    switch (this.lockIndex) {
      case 0:
        return this.pos.z < 0 ? SHRINK_B.clone() : SHRINK_A.clone();
      case 1: {
        const i = this.stones.next();
        return i < 0 ? null : this.stones.placeOf(i, new THREE.Vector3());
      }
      case 2: {
        const i = [0, 1, 2].findIndex((k) => isMyPart(k, this.team));
        return this.song.stands[Math.max(0, i)].clone();
      }
      case 3: {
        if (!this.inDonut) return this.donutTaken.every(Boolean) ? null : DONUT_TILE.clone();
        if (this.donutTaken.every(Boolean)) return null;
        const sp = DONUT_SPARKS[this.nextSparkIndex()];
        const p = this.inNook(sp) ? [sp.x, sp.z] : sp.entry;
        return new THREE.Vector3(DONUT_C.x + p[0], DONUT_C.y, DONUT_C.z + p[1]);
      }
      case 4: {
        if (this.atomT >= 0) return null;
        const i = this.made.findIndex((m) => !m);
        return i >= 0 ? this.strings[i].stand.clone() : null;
      }
      default:
        if (this.stemGrow < 1) return null;
        if (this.pos.y > TOP_Y - 0.5) return this.topPos.clone();
        return new THREE.Vector3(C.x, LEAF_Y, C.z - HELIX_R);
    }
  }

  protected hints(): string[] {
    return [
      'Go to the end of the rope and press Z. Then hold A (or D) to walk round the tube to the underside, the cyan stripe, and walk along with W past the knot. At the far end press Z to grow back.',
      'Walk from the first stone towards the weight. Each stone is half as far, and at first the pull grows 4 times (two steps of the bar). Find the first stone where it grows 16 times, then 64, then 256, and press SPACE on each. The second time the numbers are hidden: look for the first bar that rises by a bigger step than the one before.',
      'What is travel for the big circle is winding for the small one. Read the door’s two bars in the side panel. Your circle must be one over the door’s size (3 wants ⅓), and your two numbers are the door’s two, swapped.',
      'Step onto the glowing square tile next to the lotus and press Z. Inside, every edge is glued to the opposite one: walk off the bottom to come back at the top, off the left to come back at the right. Each spark sits in a nook that only opens onto an edge, so walk off the OTHER side to arrive in it. Then press Z to grow back.',
      'Stand in a coloured ring and hold E to shake the string faster, Q slower. It goes limp between patterns, then snaps to the next whole number of humps. Let go when it matches the green shape behind it, and press SPACE to pluck it. Do all three.',
      'Wait for the stem to grow, then walk up the green steps that spiral round it. At the very top, hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0 && (this.tiny || this.morph !== 0)) {
      this.morph = 0;
      this.morphTo = null;
      this.speedScale = 1;
      this.swapScale({ tiny: false, pos: this.checkpoint.clone() });
    }
    if (this.lockIndex === 1 && !this.stones.done) this.stones.goTo(this.stones.round);
    if (this.lockIndex === 2) this.song.set = [1, 0, 1];
    if (this.lockIndex === 4 && this.atomT < 0) {
      this.modes = [...VEENA_START];
      this.shake = [...VEENA_START];
      this.made = [false, false, false];
    }
    if (this.lockIndex === 3 && this.inDonut) {
      // Back to the middle of the tiny world (the sparks you have stay yours)
      this.checkpoint.copy(DONUT_C);
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'pullRound', kind: 'max', get: () => this.stones.round, set: (v) => this.nextStones(Number(v)) },
      {
        key: 'pull',
        kind: 'max',
        get: () => [this.stones.round, this.stones.seen, this.stones.planted],
        set: (v) => {
          const [round, seen, planted] = (v as number[]).map(Number);
          if (round !== this.stones.round) return;
          this.stones.seen |= seen;
          this.stones.planted |= planted;
        },
      },
      { key: 'songRound', kind: 'max', get: () => this.song.round, set: (v) => this.openDoor(Number(v)) },
      ...[0, 1, 2].map(
        (i): SharedField => ({
          key: `song${i}`,
          kind: 'any',
          get: () => this.song.set[i],
          set: (v) => {
            if (this.song.set[i] !== Number(v)) this.tuneFor = 0.25;
            this.song.set[i] = Number(v);
          },
        })
      ),
      // One field per string: friends tuning different ones at once never clash
      ...[0, 1, 2].map(
        (i): SharedField => ({
          key: `veenaMode${i}`,
          kind: 'any',
          get: () => this.modes[i],
          set: (v) => {
            this.modes[i] = Math.max(1, Math.min(4, Math.round(Number(v))));
            this.shake[i] = this.modes[i];
          },
        })
      ),
      ...[0, 1, 2].map(
        (i): SharedField => ({
          key: `veenaMade${i}`,
          kind: 'any',
          get: () => this.made[i],
          set: (v) => (this.made[i] = Boolean(v)),
        })
      ),
      {
        key: 'donutSparks',
        kind: 'max',
        get: () => [...this.donutTaken],
        set: (v) => (v as boolean[]).forEach((b, i) => (this.donutTaken[i] = this.donutTaken[i] || !!b)),
      },
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 1) {
      const mine = [0, 1, 2].filter((k) => isMyPart(k, this.team)).map((k) => ['first', 'second', 'third'][k]);
      return mine.length ? `You plant the petal at the ${mine.join(' and ')} change. Walk the stones together and say what you see.` : 'Walk the stones and say where the pull grows faster.';
    }
    if (this.lockIndex === 0) return 'Shrink at the rope (Z) and walk round under the knot.';
    if (this.lockIndex === 2) {
      const mine = [0, 1, 2].filter((k) => isMyPart(k, this.team)).map((k) => ['the travel', 'the winding', 'the size of your circle'][k]);
      return mine.length ? `You set ${mine.join(' and ')} (Q / E at its stand).` : 'Read the door’s two bars aloud, and listen for the two songs to become one.';
    }
    if (this.lockIndex === 3) {
      const k = this.team.rank % 3;
      return `Shrink into the donut world (Z on the glowing tile) and fetch spark ${k + 1}: walk off one edge to come back on the other.`;
    }
    if (this.lockIndex === 4) {
      const k = this.team.rank % 3;
      const name = PART_NAMES[partColour(k, this.team)] ?? 'GOLD';
      return `Shake the ${name} string (hold Q / E) until it snaps to the green shape behind it, then pluck it (SPACE).`;
    }
    return null;
  }

  needsView(): boolean {
    return this.lockIndex === 2;
  }

  dispose(): void {
    this.stones.dispose();
    this.song.dispose();
    this.ctx.camera.up.set(0, 1, 0);
    super.dispose();
  }

  /** Lock IV: the flat square with its glued edges (left) and the donut it makes (right). */
  private drawDonutView(c: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    const lx = this.inDonut ? this.pos.x - DONUT_C.x : 0;
    const lz = this.inDonut ? this.pos.z - DONUT_C.z : 0;
    // The square map
    const S = 86;
    const x0 = 12;
    const y0 = 38;
    const sc = S / DONUT_L;
    c.fillStyle = 'rgba(196,181,253,0.12)';
    c.fillRect(x0, y0, S, S);
    c.lineWidth = 3;
    c.strokeStyle = '#22d3ee';
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0 + S, y0);
    c.moveTo(x0, y0 + S);
    c.lineTo(x0 + S, y0 + S);
    c.stroke();
    c.strokeStyle = '#f472b6';
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0, y0 + S);
    c.moveTo(x0 + S, y0);
    c.lineTo(x0 + S, y0 + S);
    c.stroke();
    c.fillStyle = '#7c5cc4';
    for (const [a, b, d, e] of DONUT_WALLS) c.fillRect(x0 + (a + DONUT_H) * sc, y0 + (d + DONUT_H) * sc, (b - a) * sc, (e - d) * sc);
    DONUT_SPARKS.forEach((sp, k) => {
      if (this.donutTaken[k]) return;
      c.fillStyle = `#${sp.colour.toString(16).padStart(6, '0')}`;
      c.beginPath();
      c.arc(x0 + (sp.x + DONUT_H) * sc, y0 + (sp.z + DONUT_H) * sc, 3.5, 0, Math.PI * 2);
      c.fill();
    });
    if (this.inDonut) {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x0 + (lx + DONUT_H) * sc, y0 + (lz + DONUT_H) * sc, 3.5, 0, Math.PI * 2);
      c.fill();
    }
    c.font = '10px "JetBrains Mono", monospace';
    c.fillStyle = '#cbd5e1';
    c.fillText('GLUE THE EDGES…', x0, y0 - 8);
    // The donut: around the ring (left–right) and around the tube (top–bottom)
    const cx = w * 0.7;
    const cy = 88;
    const R = 46;
    const r = 18;
    c.lineWidth = 2;
    c.strokeStyle = '#c4b5fd';
    c.beginPath();
    c.ellipse(cx, cy, R + r, (R + r) * 0.45, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.ellipse(cx, cy, R - r, (R - r) * 0.4, 0, 0, Math.PI * 2);
    c.stroke();
    // A few tube circles so it reads as a donut
    c.strokeStyle = 'rgba(196,181,253,0.35)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.1;
      c.beginPath();
      c.ellipse(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.45, r * 0.35, r * 0.6, 0, 0, Math.PI * 2);
      c.stroke();
    }
    const u = ((lx + DONUT_H) / DONUT_L) * Math.PI * 2;
    const v = ((lz + DONUT_H) / DONUT_L) * Math.PI * 2;
    const rr = R + r * Math.cos(v);
    const px = cx + Math.cos(u) * rr;
    const py = cy + Math.sin(u) * rr * 0.45 - Math.sin(v) * r * 0.8;
    c.fillStyle = '#fde68a';
    c.beginPath();
    c.arc(px, py, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cbd5e1';
    c.fillText('…AND IT’S A DONUT', cx - 50, cy + 52);
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.font = '10px "JetBrains Mono", monospace';
    c.lineWidth = 2;
    if (this.lockIndex === 0) {
      // Far away: a line. Up close: a circle you can walk round.
      c.strokeStyle = '#e9d5ff';
      c.beginPath();
      c.moveTo(12, 26);
      c.lineTo(w - 12, 26);
      c.stroke();
      const along = this.tiny ? (TUBE_START - this.tubeZ) / (TUBE_START - TUBE_END) : this.pos.z < 0 ? 1 : 0;
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(12 + along * (w - 24), 26, 4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#cbd5e1';
      c.fillText('FROM FAR AWAY: JUST A LINE', 12, 16);
      const cx = w / 2;
      const cy = 95;
      const R = 40;
      c.strokeStyle = '#a78bfa';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(cx, cy, R, 0, Math.PI * 2);
      c.stroke();
      // The knot covers the top and both sides
      c.strokeStyle = 'rgba(248,113,113,0.85)';
      c.lineWidth = 9;
      c.beginPath();
      c.arc(cx, cy, R, -Math.PI / 2 - KNOT_HALF, -Math.PI / 2 + KNOT_HALF);
      c.stroke();
      const a = -Math.PI / 2 + this.theta;
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#cbd5e1';
      c.fillText('UP CLOSE: A CIRCLE', cx - 50, cy + R + 16);
      c.fillStyle = '#fca5a5';
      c.fillText('KNOT', cx - 13, cy - R - 10);
    } else if (this.lockIndex === 1) {
      this.stones.draw(c, w, h, (k) => partColour(k, this.team));
    } else if (this.lockIndex === 2) {
      this.song.draw(c, w, h);
    } else if (this.lockIndex === 3) {
      this.drawDonutView(c, w, h, t);
    } else if (this.lockIndex === 4) {
      // Each string's wobble (its colour) over the recipe's pattern (green)
      c.fillStyle = '#bbf7d0';
      c.fillText('RECIPE · AN ATOM', 10, 16);
      this.strings.forEach((_, i) => {
        const y0 = 44 + i * 40;
        const draw = (mode: number, amp: number, col: string, dash: boolean) => {
          c.strokeStyle = col;
          c.lineWidth = dash ? 1.5 : 2.5;
          c.setLineDash(dash ? [4, 3] : []);
          c.beginPath();
          for (let k = 0; k <= 60; k++) {
            const u = k / 60;
            const x = 70 + u * (w - 84);
            const y = y0 - Math.sin(mode * Math.PI * u) * amp;
            if (k === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.stroke();
          c.setLineDash([]);
        };
        draw(RECIPE[i], 12, '#4ade80', true);
        draw(this.modes[i], 12 * Math.cos(t * (3 + this.modes[i] * 2.2)), this.made[i] ? '#4ade80' : partColour(i, this.team), false);
        c.fillStyle = this.made[i] ? '#4ade80' : '#e2e8f0';
        c.fillText(PARTICLES[RECIPE[i]].split(' (')[0], 6, y0 + 4);
      });
    } else {
      c.strokeStyle = '#84cc16';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(w / 2, h - 12);
      c.lineTo(w / 2, h - 12 - (h - 40) * this.stemGrow);
      c.stroke();
      const k = clamp01(this.pos.y / TOP_Y);
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(w / 2 + 14, h - 12 - (h - 40) * k, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#cbd5e1';
      c.fillText('YOU', w / 2 + 22, h - 9 - (h - 40) * k);
      c.fillStyle = '#fbcfe8';
      c.fillText('THE LOTUS FLOWER', w / 2 - 50, 18);
    }
    const captions = [
      'From far, the rope has one direction: along. Up close it has another, curled into a circle: around.',
      'Pull spreads into every direction it can feel. Nearer than a hidden direction is wide, it has more room to spread, so it grows faster. Real tests have found no change down to 52 thousandths of a millimetre.',
      'Running round a big circle costs little and winding costs much; on a small circle it is the other way about. Swap them, and no string could tell you which circle it is on. (An idea from string theory.)',
      'Glue the square’s top edge to its bottom, and its left to its right: a donut. Two curled dimensions; string theory needs six.',
      'An idea from string theory (not yet proven): everything is made of tiny vibrating strings, and the way a string wobbles decides which particle it is.',
      'The lotus rises from Viṣṇu’s waters, and on it Brahmā begins to shape your universe.',
    ];
    return { title: 'THE VIEW FROM 11D', tag: 'TINY CURLED DIMENSIONS', caption: captions[Math.min(5, this.lockIndex)] };
  }
}

function leafTexture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, '#a7d98a');
  grad.addColorStop(1, '#4f9a3f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(230,255,210,0.45)';
  g.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128, 128);
    g.quadraticCurveTo(128 + Math.cos(a + 0.2) * 70, 128 + Math.sin(a + 0.2) * 70, 128 + Math.cos(a) * 128, 128 + Math.sin(a) * 128);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ropeTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e9dcb4';
  g.fillRect(0, 0, 128, 128);
  for (let i = -128; i < 256; i += 22) {
    g.strokeStyle = 'rgba(150,120,70,0.55)';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 128, 128);
    g.stroke();
    g.strokeStyle = 'rgba(255,250,230,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(i + 6, 0);
    g.lineTo(i + 134, 128);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
