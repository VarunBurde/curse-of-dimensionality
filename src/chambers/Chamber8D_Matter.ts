import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage } from './human/HumanStage';
import { clamp01, glowMat, mat, rock, smooth, starField, textSprite } from './human/WorldKit';
import { Burst, floatingIsland } from './human/matter/MatterProps';
import { softDot } from './human/laws/softDot';
import { PairVoid } from './human/eight/PairVoid';
import { SecondStack } from './human/eight/SecondStack';
import { COLS, ROWS, MASSES, brightness, fate, fraction, homeRing, lifeOf, ringAt, twinOf, type Fate, type Side } from '../core/EightDirections';
import { isMyPart, partColourHex, partName, partOwner } from '../core/TeamParts';

/**
 * 8D · THE DANCE OF MAKING. You stay human; now you can turn light into matter and back.
 *
 *  I    Stones from light: light becomes matter only in pairs. Each stone you make has an anti-stone,
 *       and you say on which side it lands (Q west, E east). Side by side they flash back to light,
 *       so a twin thrown carelessly is a wall in your own way.
 *  II   The golden seed: choose how much matter a new universe begins with, and watch it grow:
 *       too little stays a thin dark fog, too much collapses into a black hole, just right makes stars.
 *  III  Light a star: every pull (Q) doubles the gas. Too little warms, glows and fades (a brown dwarf);
 *       far too much burns blue and is gone. Let go (SPACE) of one that will last.
 *  IV   Make a planet: three rings, and which one is right depends on the star you made. Its light
 *       thins as the square of the distance.
 *  V    The gap that fits a second world: a stack of balls with gaps, and its twin. Each new direction
 *       widens the gaps (√n / 2). At eight the twin drops in without a hair to spare: E8.
 *  BREAKOUT  Śiva's ring of fire: making and unmaking are one dance.
 */

const GAP_NEAR = 4;
const GAP_FAR = -8;
const SEED_LOW = 0.42;
const SEED_HIGH = 0.58;

/** The three orbits round the star (near · middle · far). */
const ORBIT_R = [3.4, 5.4, 7.4];
const ORBIT_Y = 2.8;
const ORBIT_SPEED = [0.5, 0.32, 0.2];
type PlanetKind = 'baked' | 'ocean' | 'ice';
const PLANET_COLOUR = { baked: 0xf97316, ocean: 0x4ade80, ice: 0x7dd3fc } as const;
const PLANET_CSS = { baked: '#f97316', ocean: '#4ade80', ice: '#7dd3fc' } as const;

/** V: the stretch between the bridge of starlight and the ring's island. */
const BRIDGE_END = -36;
const ISLAND_C_NEAR = -42;
/** V: where you stand to choose the directions, and to let the copy drop. */
const STACK_STANDS = [new THREE.Vector3(-0.95, 0, -34.4), new THREE.Vector3(0.95, 0, -34.4)];

const EGG = new THREE.Vector3(-4, 0, -14);
const DARK = new THREE.Vector3(4, 0, -18);
const RING = new THREE.Vector3(0, 0, -44);

interface Planet {
  group: THREE.Group;
  body: THREE.Mesh;
  clouds: THREE.Mesh | null;
  steam: THREE.Mesh | null;
  /** 0..1 how far it has formed. */
  t: number;
  angle: number;
  dying: boolean;
  announced: boolean;
}

type SeedOutcome = 'idle' | 'little' | 'right' | 'much';

export class Chamber8D_Matter extends HumanStage {
  readonly meta = STAGE_CATALOG[8];

  // ---- light into pairs ----
  private void = new PairVoid(GAP_NEAR);
  private bursts: Burst[] = [];

  // ---- the golden seed ----
  private seed = 0.15;
  private seedRun: SeedOutcome = 'idle';
  private seedT = 0;
  private eggMesh!: THREE.Mesh;
  private globe!: THREE.Mesh;
  private globeCentre = new THREE.Vector3(EGG.x - 2.9, 2.4, EGG.z - 0.4);
  private cosmos!: THREE.Points;
  private cosmosSeeds: { dir: THREE.Vector3; r: number; galaxy: number; arm: number; along: number }[] = [];
  private blackHole!: THREE.Mesh;
  private blackRing!: THREE.Mesh;
  private dialNeedle!: THREE.Mesh;
  private seedTickClock = 0;

  // ---- the dark universe and its star ----
  /** How many times its gas has been doubled (−1: none yet), and how long since it was let go. */
  private gas = -1;
  private letGo = -1;
  private runs = 0;
  /** Heat from the squeeze alone, 0..1: a small star and a false one look the same at first. */
  private glow = 0;
  /** 0..1 how blue and big it burns. */
  private blue = 0;
  private clumpMeshes: { mesh: THREE.Mesh; t: number; a: number }[] = [];
  private core!: THREE.Mesh;
  private coreMat!: THREE.MeshStandardMaterial;
  private starLight!: THREE.PointLight;
  private corona!: THREE.Sprite;
  private starLit = 0; // 0..1 ignition
  private path!: THREE.Group;
  private darkSign!: THREE.Sprite;
  private litSign!: THREE.Sprite;

  // ---- IV: planets round the star ----
  private planets: (Planet | null)[] = [null, null, null];
  /** Which orbits have a planet (shared in co-op). */
  private planetOn = [false, false, false];
  private orbitTried = [false, false, false];
  private orbitRings: THREE.Mesh[] = [];
  private orbitSpots: THREE.Vector3[] = ORBIT_R.map((r) => new THREE.Vector3(DARK.x - r, 0, DARK.z));
  private spotMarks: THREE.Mesh[] = [];
  private orbitLabels: THREE.Sprite[] = [];

  // ---- V: the second stack ----
  private stack = new SecondStack(BRIDGE_END, ISLAND_C_NEAR);
  private readonly stackView = { at: new THREE.Vector3(0, -0.6, -36.4), dist: 14.5, pitch: 0.5 };
  private stackMarks: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];

  // ---- the ring of fire ----
  private ring!: THREE.Group;
  private flames: THREE.Mesh[] = [];
  private ringLight!: THREE.PointLight;
  private drumClock = 0;

  protected sky() {
    return { top: 0x0d0726, horizon: 0x40205f, bottom: 0x07040f, fog: 0x231338, fogNear: 45, fogFar: 170, sun: 0xffe3c8, sunI: 2.1, amb: 0xa595ff, ambI: 1.05 };
  }

  usablePowers(): PowerId[] {
    return ['matter'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 14), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    r.add(starField(1600, 150, 0xe9d5ff, 0.45));
    r.add(starField(500, 140, 0xfde68a, 0.6));
    // Distant worlds-that-might-have-been: dim planets
    const planets: [number, number, number, number, number][] = [
      [-60, 30, -90, 9, 0x7c3aed],
      [70, 18, -70, 6, 0xf97316],
      [40, 45, 80, 12, 0x0ea5e9],
      [-80, -10, 30, 7, 0xa3e635],
    ];
    for (const [x, y, z, rad, col] of planets) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 16), mat(col, { emissive: col, emissiveIntensity: 0.25, flatShading: false }));
      p.position.set(x, y, z);
      r.add(p);
    }

    // Platform A (start), platform B (the seed and the dark universe), platform C (the ring)
    r.add(floatingIsland(18, 14, 0x8a7f9a, 0x5b4d6b).translateZ(11));
    this.floors.push({ rect: [-9, 9, GAP_NEAR, 18], y: 0 });
    r.add(floatingIsland(18, 16, 0x8f86a3, 0x5b4d6b).translateZ(-16));
    this.floors.push({ rect: [-9, 9, -24, GAP_FAR], y: 0 });
    const islandC = floatingIsland(16, 52 + ISLAND_C_NEAR, 0x9a7f7a, 0x5b3d3d);
    islandC.position.z = (-52 + ISLAND_C_NEAR) / 2;
    r.add(islandC);
    this.floors.push({ rect: [-8, 8, -52, ISLAND_C_NEAR], y: 0 });

    const signA = textSprite('THE VOID', '#e9d5ff', 3, 'no bridge · only light');
    signA.position.set(-4.5, 2.4, GAP_NEAR + 0.6);
    r.add(signA);

    for (const [x, z, s] of [[-5.5, 9, 1.0], [5.5, 10, 1.1], [-3, 15.5, 0.9]]) {
      const m = rock(s, 0x8b8197);
      m.position.set(x, s * 0.45, z);
      r.add(m);
      this.walls.push({ rect: [x - s * 0.8, x + s * 0.8, z - s * 0.8, z + s * 0.8] });
    }

    // A stone floor for every square of the void; each exists only while its stone does
    r.add(this.void.group);
    for (let id = 0; id < COLS * ROWS; id++) {
      const c = this.void.centre(id, new THREE.Vector3());
      this.floors.push({ rect: [c.x - 1.04, c.x + 1.04, c.z - 1.04, c.z + 1.04], y: 0, on: () => this.void.pairs.has(id) });
    }

    this.buildSeed();
    this.buildDarkUniverse();
    this.buildOrbits();
    this.buildStack();
    this.buildRing();

    this.spots.push({
      pos: EGG,
      radius: 2.7,
      prompt: () => (this.lockIndex === 1 && this.seedRun === 'idle' ? `Let the universe begin (matter ${Math.round(this.seed * 100)}%)` : null),
      use: () => this.beginUniverse(),
    });
    this.spots.push({
      pos: RING,
      radius: 2.8,
      prompt: () => (this.lockIndex === 5 ? 'Hold SPACE inside the ring of fire' : null),
    });
  }

  private buildSeed(): void {
    const r = this.root;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 1.0, 8), mat(0x6d5f80));
    pedestal.position.set(EGG.x, 0.5, EGG.z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    r.add(pedestal);
    this.walls.push({ rect: [EGG.x - 0.9, EGG.x + 0.9, EGG.z - 0.9, EGG.z + 0.9] });
    this.eggMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0xf5c451, metalness: 0.85, roughness: 0.25, emissive: 0x8a5a10, emissiveIntensity: 0.35 })
    );
    this.eggMesh.scale.set(1, 1.35, 1);
    this.eggMesh.position.set(EGG.x, 1.75, EGG.z);
    this.eggMesh.castShadow = true;
    r.add(this.eggMesh);
    // The glass globe where the new universe grows
    this.globe = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false, emissive: 0x312e81, emissiveIntensity: 0.4 })
    );
    this.globe.position.copy(this.globeCentre);
    this.globe.scale.setScalar(1.15);
    r.add(this.globe);
    // The globe's slender stand
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 0.9, 8), mat(0x6d5f80));
    stand.position.set(this.globeCentre.x, 0.45, this.globeCentre.z);
    r.add(stand);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 24), mat(0xf5c451, { metalness: 0.7, roughness: 0.3 }));
    cradle.rotation.x = Math.PI / 2;
    cradle.position.set(this.globeCentre.x, 0.95, this.globeCentre.z);
    r.add(cradle);
    this.walls.push({ rect: [this.globeCentre.x - 0.6, this.globeCentre.x + 0.6, this.globeCentre.z - 0.6, this.globeCentre.z + 0.6] });
    const n = 520;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      this.cosmosSeeds.push({ dir, r: Math.cbrt(Math.random()) * 0.25, galaxy: i % 3, arm: i % 2, along: Math.random() });
      const c = new THREE.Color().setHSL(0.08 + Math.random() * 0.6, 0.7, 0.75);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.cosmos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: softDot(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.cosmos.position.copy(this.globeCentre);
    this.cosmos.scale.setScalar(1.15);
    this.cosmos.visible = false;
    r.add(this.cosmos);
    this.blackHole = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.blackHole.position.copy(this.globeCentre);
    this.blackHole.visible = false;
    r.add(this.blackHole);
    this.blackRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.2, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
    this.blackRing.position.copy(this.globeCentre);
    this.blackRing.rotation.x = Math.PI / 2.4;
    this.blackRing.visible = false;
    r.add(this.blackRing);

    // The matter dial on the pedestal's front: too little · just right · too much
    const dial = new THREE.Group();
    const zones: [number, number, number][] = [
      [0, SEED_LOW, 0x60a5fa],
      [SEED_LOW, SEED_HIGH, 0x4ade80],
      [SEED_HIGH, 1, 0xf87171],
    ];
    for (const [a, b, c] of zones) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 24, 1, Math.PI * (1 - b), Math.PI * (b - a)), glowMat(c, 0.9));
      dial.add(arc);
    }
    this.dialNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.02), glowMat(0xffffff));
    this.dialNeedle.geometry.translate(0, 0.37, 0);
    dial.add(this.dialNeedle);
    dial.position.set(EGG.x, 0.35, EGG.z + 1.25);
    dial.rotation.x = -0.35;
    r.add(dial);
    const sign = textSprite('HIRAṆYAGARBHA', '#fde68a', 3.4, 'the golden seed of a universe');
    sign.position.set(EGG.x, 4.9, EGG.z);
    r.add(sign);
  }

  private buildDarkUniverse(): void {
    const r = this.root;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshBasicMaterial({ color: 0x05030b }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(DARK.x, 0.02, DARK.z);
    r.add(disc);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.05, 6, 48), glowMat(0x7c3aed, 0.7));
    edge.rotation.x = Math.PI / 2;
    edge.position.set(DARK.x, 0.05, DARK.z);
    r.add(edge);
    const dust = starField(90, 2.4, 0x94a3b8, 0.06);
    dust.position.set(DARK.x, 1.6, DARK.z);
    r.add(dust);
    this.coreMat = new THREE.MeshStandardMaterial({ color: 0x3b3355, roughness: 0.9, emissive: 0x000000, emissiveIntensity: 1 });
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), this.coreMat);
    this.core.position.set(DARK.x, 1.8, DARK.z);
    this.core.visible = false;
    r.add(this.core);
    this.starLight = new THREE.PointLight(0xfff1c1, 0, 60, 1.4);
    this.starLight.position.copy(this.core.position);
    r.add(this.starLight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d')!;
    const grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,250,220,1)');
    grd.addColorStop(0.3, 'rgba(255,210,120,0.55)');
    grd.addColorStop(1, 'rgba(255,160,60,0)');
    c.fillStyle = grd;
    c.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    this.corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.corona.position.copy(this.core.position);
    this.corona.scale.setScalar(5);
    r.add(this.corona);
    this.darkSign = textSprite('A DARK UNIVERSE', '#c4b5fd', 3.2, 'matter too thin to shine');
    this.darkSign.position.set(DARK.x, 4.6, DARK.z - 1);
    r.add(this.darkSign);
    this.litSign = textSprite('A STAR IS BORN', '#fde68a', 3.2, 'matter, squeezed until it shines');
    this.litSign.position.copy(this.darkSign.position);
    this.litSign.visible = false;
    r.add(this.litSign);

    // The bridge of starlight to the ring (appears when the star lights)
    this.path = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const z = -24.5 - k * 1.7;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(3, 0.18, 1.5), new THREE.MeshStandardMaterial({ color: 0xfff1c1, emissive: 0xfbbf24, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }));
      tile.position.set(0, -0.09, z);
      this.path.add(tile);
    }
    this.path.visible = false;
    r.add(this.path);
    this.floors.push({ rect: [-1.5, 1.5, -36.2, -23.8], y: 0, on: () => this.starLit > 0.5 });
  }

  /** Three orbit rings round the star, each with a marker on the ground where you make its planet. */
  private buildOrbits(): void {
    ORBIT_R.forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 120), glowMat(0xc4b5fd, 0.55));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(DARK.x, ORBIT_Y, DARK.z);
      ring.visible = false;
      this.orbitRings.push(ring);
      this.root.add(ring);
      const spot = this.orbitSpots[i];
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 32), glowMat(0xc4b5fd, 0.75));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(spot.x, 0.04, spot.z);
      mark.visible = false;
      this.spotMarks.push(mark);
      this.root.add(mark);
    });
  }

  /** Each ring's distance from the star you made. */
  private labelOrbits(): void {
    for (const l of this.orbitLabels) {
      this.root.remove(l);
      l.material.map?.dispose();
      l.material.dispose();
    }
    this.orbitLabels = this.orbitSpots.map((spot, i) => {
      const l = textSprite(`${fraction(ringAt(this.star, i))} OF EARTH’S`, '#e9d5ff', 2.1, 'distance from its star', true);
      l.position.set(spot.x, 2.4, spot.z - 1.3); // beyond the marker, so it never sits between the camera and you
      this.root.add(l);
      return l;
    });
  }

  /** V: a stack of balls, its twin above it, and two stands at the end of the bridge. */
  private buildStack(): void {
    this.stack.group.visible = false;
    this.root.add(this.stack.group);
    STACK_STANDS.forEach((p) => {
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.68, 32), glowMat(0xffffff, 0.85));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(p.x, 0.04, p.z);
      this.stackMarks.push(mark);
      this.stack.group.add(mark);
    });
    this.floors.push({ rect: [-2.5, 2.5, ISLAND_C_NEAR - 0.1, BRIDGE_END + 0.1], y: 0, on: () => this.stack.seated || this.lockIndex > 4 });
  }

  private buildRing(): void {
    this.ring = new THREE.Group();
    this.ring.position.set(RING.x, 5.6, RING.z);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.28, 10, 72), new THREE.MeshBasicMaterial({ color: 0xff8a1f }));
    this.ring.add(torus);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.07, 6, 72), glowMat(0xffd27a, 0.9));
    this.ring.add(inner);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 5), flameMat);
      f.position.set(Math.cos(a) * 5.75, Math.sin(a) * 5.75, 0);
      f.rotation.z = a - Math.PI / 2;
      this.flames.push(f);
      this.ring.add(f);
    }
    this.root.add(this.ring);
    this.ringLight = new THREE.PointLight(0xff8a3d, 30, 30, 1.6);
    this.ringLight.position.set(RING.x, 4, RING.z + 1);
    this.root.add(this.ringLight);
    const sign = textSprite('ŚIVA’S RING OF FIRE', '#fdba74', 3.6, 'making and unmaking: one dance');
    sign.position.set(RING.x, 12.6, RING.z);
    this.root.add(sign);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('matter');
      this.tellOnce([
        'You stand on a floating stone in the space between universes. Matter is made of light, the way ice is made of water. But light never makes one of anything: it makes two, a thing and its mirror twin.',
        'Face the gap. Press Q and a stone appears there, with its anti-stone two squares to the west; press E to send the twin east. If a stone and an anti-stone ever touch, flash: both are light again. So mind where you throw.',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -10), 0);
      this.ctx.narrate([
        'This golden egg is the seed of a whole new universe: Hiraṇyagarbha, the golden womb. How much matter should it begin with?',
        'Stand by the egg. Hold Q to add matter, E to take it away, then SPACE to let it begin. Try a little, try a lot!',
      ]);
    } else if (lock === 2) {
      this.ctx.narrate([
        'Over here is a dark universe: plenty of matter, but spread so thin that not one star ever lit up.',
        'Stand in the dark circle. Each press of Q doubles the gas you have pulled together. When you think there is enough, press SPACE and let go. Anything glows while it is being squeezed; the question is whether it lasts.',
      ]);
    } else if (lock === 3) {
      if (this.gas < 3 || this.gas > 7) this.gas = 6; // (a saved game starts here, with a star already lit)
      this.starLit = 1;
      this.labelOrbits();
      this.setCheckpoint(new THREE.Vector3(DARK.x - 4.4, 0, DARK.z + 3), Math.PI / 2);
      this.ctx.narrate([
        `Your star is ${brightness(this.star) < 1 ? `a small one: ${fraction(brightness(this.star))} as bright as the Sun` : 'brighter than the Sun, twice over and a little more'}. Three rings circle it, at three distances.`,
        'Light thins as it spreads: twice as far, a quarter as warm. Find the ring where your star feels as warm as the Sun does from Earth, stand on its marker, and press Q to make a planet there.',
      ]);
    } else if (lock === 4) {
      this.starLit = 1; // (a saved game starts on the bridge, so it must be there)
      this.setCheckpoint(new THREE.Vector3(0, 0, -33), 0);
      this.ctx.narrate([
        'Your star has lit a path toward Śiva’s ring of fire, but it stops short. Beyond its end floats a stack of golden balls, as close as balls can sit, with gaps between them; and above it, a second stack exactly like the first.',
        'In three directions the gaps are far too small. But every new direction makes them a little wider. Stand on the left mark and press E to open another direction; on the right mark, SPACE lets the second stack drop.',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(0, 0, ISLAND_C_NEAR - 1.5), 0);
      this.ctx.narrate(['Śiva’s ring of fire is turning just ahead. Walk into it and hold SPACE.']);
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    let prompt: string | undefined;
    let strain = 0;
    let warp = 0;
    const active: PowerId[] = [];

    const nearEgg = this.lockIndex === 1 && this.near(EGG, 2.7);
    const inDark = this.lockIndex === 2 && this.near(DARK, 2.9);
    const orbitSpot = this.lockIndex === 3 ? this.orbitSpots.findIndex((p) => this.near(p, 1.3)) : -1;

    if (nearEgg) {
      if (this.seedRun === 'idle') {
        const add = this.held(input, 'KeyQ');
        const take = this.held(input, 'KeyE');
        if (add !== take) {
          this.seed = clamp01(this.seed + (add ? 1 : -1) * 0.3 * dt);
          active.push('matter');
          this.seedTickClock -= dt;
          if (this.seedTickClock <= 0) {
            this.seedTickClock = 0.12;
            this.ctx.audio.playPulse(300 + this.seed * 600, 0.04, 'sine');
          }
        }
      }
    } else if (inDark) {
      if (this.letGo < 0) {
        if (this.pressed(input, 'KeyQ')) {
          if (this.gas < MASSES.length - 1) this.pullGas(this.gas + 1);
          else this.ctx.audio.playErrorThud();
          active.push('matter');
        }
        if (this.pressed(input, 'Space') && this.gas >= 0) {
          this.runs++;
          this.letGo = 0;
        }
      }
    } else if (orbitSpot >= 0) {
      if (this.pressed(input, 'KeyQ')) this.makePlanet(orbitSpot);
      if (this.pressed(input, 'KeyE')) this.unmakePlanet(orbitSpot);
      if (this.held(input, 'KeyQ', 'KeyE')) active.push('matter');
    } else if (this.lockIndex === 0) this.tickVoid(input);
    this.view = null;
    if (this.lockIndex === 4) {
      const r = this.tickStack(dt, t, input);
      prompt = r.prompt;
      warp = r.warp;
    }

    this.void.update(dt, t, this.lockIndex === 0);
    this.stack.group.visible = this.lockIndex >= 4;
    if (this.lockIndex > 4 && this.pos.z < -20) {
      // (a saved game may start beyond the road: it must be there)
      this.stack.n = 8;
      this.stack.t = Math.max(this.stack.t, 3);
      this.stack.update(dt, t);
    }
    this.bursts = this.bursts.filter((b) => b.update(dt));
    this.animateSeed(dt, t);
    this.animateStar(dt, t);
    this.animatePlanets(dt, t);
    this.animateRing(dt, t);

    if (this.lockIndex === 0) {
      if (this.pos.z < GAP_FAR - 0.6 && this.pos.y > -0.2) this.solve(0);
    } else if (this.lockIndex === 1) {
      if (this.seedRun !== 'idle') {
        const k = clamp01(this.seedT / 4.5);
        prompt = this.seedRun === 'right' ? (k < 1 ? 'MATTER SPREADS… GATHERS… GALAXIES!' : '') : k < 1 ? 'THE NEW UNIVERSE IS GROWING…' : '';
        warp = Math.sin(k * Math.PI) * 0.3;
      } else if (nearEgg) {
        prompt = `MATTER IN THE SEED: ${Math.round(this.seed * 100)}% · ${seedWord(this.seed)} · SPACE TO BEGIN`;
      }
    } else if (this.lockIndex === 2) {
      if (this.letGo >= 0) {
        const f = fate(this.gas);
        prompt = this.letGo < 1.2 ? 'LET GO…' : f === 'dwarf' ? 'IT NEVER CAUGHT · IT ONLY COOLS' : f === 'giant' ? 'IT BURNS TOO FAST TO LAST' : 'IT CAUGHT, AND IT WILL LAST';
        warp = f === 'giant' && this.letGo > 2.6 ? 0.35 : 0;
      } else if (inDark) prompt = this.gas < 0 ? 'Q · PULL GAS TOGETHER' : 'Q · TWICE AS MUCH · SPACE · LET GO';
      strain = Math.max(0, this.gas) * 0.03;
    } else if (this.lockIndex === 3) {
      if (orbitSpot >= 0) prompt = !this.planetOn[orbitSpot] ? 'Q · MAKE A PLANET HERE' : (this.planets[orbitSpot]?.t ?? 0) < 1 ? 'A PLANET IS FORMING…' : orbitSpot === homeRing(this.star) ? 'OCEANS AND CLOUDS!' : 'E · UNMAKE IT';
    } else if (this.lockIndex === 5) {
      const k = this.holdToFinish(dt, input, RING, 2.8, 3.2, 5);
      warp = k * 0.9;
      strain = k * 0.5;
      // The ḍamaru: beats come faster as the dance builds
      if (k > 0) {
        this.drumClock -= dt;
        if (this.drumClock <= 0) {
          this.drumClock = 0.55 - k * 0.4;
          this.ctx.audio.playPulse(110 + k * 60, 0.22, 'triangle');
        }
        prompt = `THE DANCE OF MAKING AND UNMAKING… ${Math.round(k * 100)}%`;
      }
    }

    const metric = [
      `PAIRS MADE ${this.void.pairs.size}`,
      '',
      this.gas < 0 ? 'NO GAS YET' : `GAS ${massWord(this.gas)}${this.letGo > 1.2 && fate(this.gas) !== 'dwarf' ? ` · ITS LIFE ${ageWord(this.gas)}` : ''}`,
      `YOUR STAR SHINES ${fraction(brightness(this.star))} AS BRIGHT AS THE SUN`,
      `${this.stack.n} DIRECTIONS · THE GAPS ARE √${this.stack.n} / 2`,
      '',
    ][this.lockIndex];
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp, activePowers: active };
  }

  /** The star the planets circle (an ordinary small one until yours is lit). */
  private get star(): number {
    return this.gas >= 3 && this.gas <= 7 ? this.gas : 6;
  }

  /** I: Q and E make a pair, its twin to the west or the east; SPACE brings a pair back together. */
  private tickVoid(input: InputState): void {
    this.void.look(this.aimPoint(2.0));
    const side = this.pressed(input, 'KeyQ') ? 1 : this.pressed(input, 'KeyE') ? 2 : 0;
    if (side) {
      if (!isMyPart(side - 1, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`TWINS SENT ${side === 1 ? 'WEST' : 'EAST'} ARE ${partName(side - 1, this.team)}`, 1.5);
      } else {
        const got = this.void.make(side as Side);
        if (got === 'ok') this.ctx.audio.playTwoTones(660, side === 1 ? 440 : 990, 0.35, 0.14);
        else {
          this.ctx.audio.playErrorThud();
          if (got === 'meets') this.ctx.audio.playPulse(1320, 0.2, 'sine');
          this.ctx.notifyCenterToast(got === 'meets' ? 'FLASH! MATTER TOUCHED ANTIMATTER' : this.void.aim < 0 ? 'FACE THE VOID' : 'NO ROOM THERE FOR BOTH TWINS', 1.4);
        }
      }
    }
    if (this.pressed(input, 'Space')) {
      if (this.void.unmake(this.void.cellAt(this.pos.x, this.pos.z))) this.ctx.audio.playPulse(220, 0.14, 'sawtooth');
      else this.ctx.audio.playErrorThud();
    }
  }

  /** V: choose how many directions, and let the second stack drop. */
  private tickStack(dt: number, t: number, input: InputState): { prompt?: string; warp: number } {
    const s = this.stack;
    if (this.pos.z < -28) this.view = this.stackView;
    const at = STACK_STANDS.findIndex((p) => this.near(p, 0.95)), waits = s.t < 0;
    if (waits && at >= 0) {
      const by = at === 0 ? (this.pressed(input, 'KeyE') ? 1 : 0) - (this.pressed(input, 'KeyQ') ? 1 : 0) : 0, drop = at === 1 && this.pressed(input, 'Space');
      if ((by || drop) && !isMyPart(at, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`THIS MARK IS ${partName(at, this.team)}`, 1.4);
      } else if (by) {
        if (s.turn(by)) this.ctx.audio.playPulse(196 * Math.pow(2, s.n / 12), 0.12, 'triangle');
        else this.ctx.audio.playErrorThud();
      } else if (drop) s.drop();
    }
    const news = s.update(dt, t);
    if (news === 'jam') this.ctx.audio.playClang(false);
    if (news === 'loose') this.ctx.audio.playErrorThud();
    if (news === 'fit') {
      this.ctx.audio.playImpact(0.7);
      this.ctx.audio.playTwoTones(264, 396, 3, 0.2);
      this.ctx.audio.playTwoTones(528, 660, 3, 0.12);
    }
    if (news === 'done') this.solve(4);
    this.stackMarks.forEach((m, i) => m.material.color.setHex(partColourHex(partOwner(i, this.team), this.team)));
    const landed = s.t > 0.55;
    return {
      prompt: landed ? (s.n === 8 ? 'EIGHT · NOT A HAIR TO SPARE' : s.n > 8 ? 'LOOSE · IT RATTLES' : 'IT JAMS') : waits ? ['E · ONE MORE DIRECTION · Q · ONE LESS', 'SPACE · LET THE SECOND STACK DROP'][at] : undefined,
      warp: landed && s.n === 8 ? 0.3 : 0,
    };
  }

  // ───────────── II: the golden seed ─────────────

  private beginUniverse(): void {
    this.seedRun = this.seed < SEED_LOW ? 'little' : this.seed > SEED_HIGH ? 'much' : 'right';
    this.seedT = 0;
    this.ctx.audio.playBreakoutRiser(8);
  }

  private animateSeed(dt: number, t: number): void {
    this.dialNeedle.rotation.z = Math.PI / 2 - this.seed * Math.PI;
    this.eggMesh.rotation.y += dt * 0.5;
    if (this.seedRun === 'idle') {
      this.eggMesh.visible = true;
      this.eggMesh.scale.set(1 + this.seed * 0.4, 1.35 + this.seed * 0.5, 1 + this.seed * 0.4);
      this.globe.visible = true;
      this.cosmos.visible = false;
      this.blackHole.visible = false;
      this.blackRing.visible = false;
      if (this.lockIndex > 1) this.showSettledCosmos(t);
      return;
    }
    const before = this.seedT;
    this.seedT += dt;
    const k = clamp01(this.seedT / 4.5);
    this.eggMesh.visible = false;
    this.globe.visible = true;
    this.cosmos.visible = true;
    const pos = this.cosmos.geometry.attributes.position.array as Float32Array;
    const m = this.cosmos.material as THREE.PointsMaterial;
    const bang = smooth(clamp01(k / 0.25)); // the first moment: everything flies out
    this.cosmosSeeds.forEach((s, i) => {
      let p: THREE.Vector3;
      const out = s.dir.clone().multiplyScalar(s.r + bang * 1.1);
      if (this.seedRun === 'little') {
        // Too thin: it just keeps spreading and fading
        p = out.multiplyScalar(1 + k * 0.4);
      } else if (this.seedRun === 'much') {
        // Too heavy: it flies out, stops, and falls back into one point
        const back = smooth(clamp01((k - 0.3) / 0.5));
        p = out.multiplyScalar(1 - back);
      } else {
        // Just right: it spreads, then gathers into three spiral galaxies
        const gather = smooth(clamp01((k - 0.3) / 0.55));
        const gc = [new THREE.Vector3(-0.6, 0.3, 0.1), new THREE.Vector3(0.55, -0.15, -0.3), new THREE.Vector3(0.05, -0.55, 0.55)][s.galaxy];
        const ang = s.along * 5 + s.arm * Math.PI + t * 0.4;
        const rad = 0.05 + s.along * 0.38;
        const spiral = new THREE.Vector3(gc.x + Math.cos(ang) * rad, gc.y + Math.sin(ang) * rad * 0.35, gc.z + Math.sin(ang) * rad);
        p = out.lerp(spiral, gather);
      }
      if (p.length() > 1.38) p.setLength(1.38);
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
    });
    this.cosmos.geometry.attributes.position.needsUpdate = true;
    if (this.seedRun === 'little') {
      m.opacity = 1 - k * 0.85;
      m.size = 0.16 - k * 0.07;
    } else if (this.seedRun === 'much') {
      m.opacity = 1 - smooth(clamp01((k - 0.7) / 0.3));
      const hole = smooth(clamp01((k - 0.65) / 0.3));
      this.blackHole.visible = hole > 0.01;
      this.blackHole.scale.setScalar(Math.max(0.01, hole));
      this.blackRing.visible = hole > 0.01;
      this.blackRing.scale.setScalar(Math.max(0.01, hole));
      this.blackRing.rotation.z += dt * 3;
    } else {
      m.opacity = 1;
      m.size = 0.16 + Math.sin(t * 6) * 0.02 * k;
    }

    // Results: say why, then (if it didn't work) let Śiva's fire clear it for another try
    if (before < 4.5 && this.seedT >= 4.5) {
      if (this.seedRun === 'right') {
        this.ctx.notifyCenterToast('✦ JUST RIGHT: GALAXIES AND STARS! ✦', 2.4);
        this.solve(1);
        this.ctx.narrate(['Matter spread out, then gathered into galaxies full of stars. That is the kind of universe that can one day hold worlds, worms and people.']);
      } else if (this.seedRun === 'little') {
        this.ctx.notifyCenterToast('TOO LITTLE MATTER: ONLY A THIN DARK FOG · ADD MORE (Q)', 3.2);
        this.ctx.narrate(['Too little matter. Everything just drifted apart into a thin, cold fog. Gravity was too weak to pull anything together, so no star ever lit. Add more (Q) and try again.']);
      } else {
        this.ctx.notifyCenterToast('TOO MUCH MATTER: IT COLLAPSED INTO A BLACK HOLE · TAKE SOME AWAY (E)', 3.2);
        this.ctx.narrate(['Too much matter! It flew out, then gravity pulled it all back into one point: a black hole. Take some away (E) and try again.']);
      }
    }
    if (this.seedRun !== 'right' && this.seedT > 7.5) {
      this.seedRun = 'idle';
      this.bursts.push(new Burst(this.root, this.globeCentre.clone(), 0xfb923c, 'out'));
    }
  }

  /** After lock II, the universe you made keeps turning in its globe. */
  private showSettledCosmos(t: number): void {
    this.eggMesh.visible = false;
    this.globe.visible = true;
    this.cosmos.visible = true;
    this.cosmos.rotation.y = t * 0.15;
  }

  // ───────────── III: light a star ─────────────

  private pullGas(to: number): void {
    this.gas = to;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + to * 0.02, 0), mat(0x6b6190, { emissive: 0x2e1065, emissiveIntensity: 0.4 }));
      this.root.add(m);
      this.clumpMeshes.push({ mesh: m, t: 0, a: (i * Math.PI * 2) / 3 + to });
    }
    this.ctx.audio.playPulse(110 * Math.pow(2, to / 5), 0.14, 'sine');
  }

  private animateStar(dt: number, t: number): void {
    const c = this.core.position;
    this.clumpMeshes = this.clumpMeshes.filter((cl) => {
      cl.t += dt / 1.4;
      const k = smooth(clamp01(cl.t));
      const ang = cl.a + k * Math.PI * 3;
      const rad = 2.5 * (1 - k);
      cl.mesh.position.set(c.x + Math.cos(ang) * rad, c.y + (1 - k) * 0.6 * Math.sin(ang * 2), c.z + Math.sin(ang) * rad);
      cl.mesh.rotation.x += dt * 3;
      if (cl.t >= 1) {
        this.root.remove(cl.mesh);
        cl.mesh.geometry.dispose();
        return false;
      }
      return true;
    });
    // Squeezing alone makes anything glow; let go, and only a big enough one goes on
    const f: Fate = this.gas < 0 ? 'dwarf' : fate(this.gas), squeezed = this.gas < 0 ? 0 : clamp01(0.35 + this.gas * 0.12);
    let shine = this.lockIndex > 2 ? 1 : 0;
    if (this.letGo < 0) this.glow += (squeezed - this.glow) * Math.min(1, dt * 1.5);
    else {
      const was = this.letGo;
      this.letGo += dt;
      const past = (s: number) => was < s && this.letGo >= s;
      if (f === 'dwarf') {
        this.glow = squeezed * Math.max(0, 1 - this.letGo / 3);
        if (past(1.2)) this.ctx.audio.playTwoTones(165, 110, 1.8, 0.12);
        if (past(3.4)) this.scatter();
      } else {
        shine = 1;
        this.glow = 1;
        if (past(0.6)) this.ctx.audio.playBreakoutRiser(8);
        if (f === 'giant') {
          this.blue = Math.min(1, this.blue + dt);
          if (past(3.2)) {
            this.bursts.push(new Burst(this.root, c.clone(), 0xbfdbfe, 'out', 90));
            this.ctx.audio.playImpact(1);
            this.scatter();
          }
        } else if (past(2.8) && this.lockIndex === 2) this.solve(2);
      }
    }
    if (f !== 'giant') this.blue = Math.max(0, this.blue - dt);
    this.starLit = shine ? Math.min(1, this.starLit + dt * 0.7) : Math.max(0, this.starLit - dt * 1.5);
    const hot = this.lockIndex > 2 ? 1 : this.glow, merged = Math.max(0, this.gas + 1);
    this.core.visible = hot > 0.02 || this.starLit > 0;
    this.core.scale.setScalar(1 + merged * 0.15 + this.starLit * 0.4 + this.blue * 1.2 + Math.sin(t * 9) * 0.02 * hot);
    this.coreMat.emissive.setRGB(0.7 * hot + this.starLit * (0.5 - this.blue * 0.7), 0.16 * hot + this.starLit * 0.85, this.starLit * (0.5 + this.blue));
    this.coreMat.color.setHex(this.starLit > 0 ? 0xfff3c4 : 0x3b3355);
    this.starLight.intensity = this.starLit * 55 + hot * 3;
    (this.corona.material as THREE.SpriteMaterial).opacity = this.starLit * (this.lockIndex >= 3 ? 0.7 : 0.95) + hot * 0.15;
    // Softer once its planets circle it (you stand close to it then)
    this.corona.scale.setScalar((this.lockIndex >= 3 ? 3 + this.starLit * 1.6 : 3 + this.starLit * 4) + Math.sin(t * 3) * 0.2);
    this.path.visible = this.lockIndex > 2;
    this.darkSign.visible = this.lockIndex <= 2;
    this.litSign.visible = this.lockIndex > 2;
    this.path.children.forEach((tile, i) => {
      const k = clamp01(this.starLit * 1.6 - i * 0.08);
      tile.scale.set(k, 1, 1);
      ((tile as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.35 + 0.55 * k;
    });
  }

  /** The gas drifts apart again, ready for another try. */
  private scatter(): void {
    this.gas = -1;
    this.letGo = -1;
    this.glow = 0;
  }

  // ───────────── IV: make a planet ─────────────

  private makePlanet(i: number): void {
    if (!isMyPart(i, this.team)) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(`THIS RING IS ${partName(i, this.team)}`, 1.4);
      return;
    }
    if (this.planetOn[i]) return;
    this.planetOn[i] = true;
    this.orbitTried[i] = true;
    this.ctx.audio.playPulse(520, 0.14, 'sine');
  }

  private unmakePlanet(i: number): void {
    if (!this.planetOn[i]) {
      this.ctx.notifyCenterToast('NO PLANET ON THIS ORBIT TO UNMAKE', 1.2);
      return;
    }
    if (this.lockIndex > 3) return; // the ocean world stays
    this.planetOn[i] = false;
    this.ctx.audio.playPulse(220, 0.12, 'sawtooth');
  }

  private kindOf(i: number): PlanetKind {
    const right = homeRing(this.star);
    return i < right ? 'baked' : i > right ? 'ice' : 'ocean';
  }

  private createPlanet(i: number): Planet {
    const group = new THREE.Group();
    const kind = this.kindOf(i);
    let body: THREE.Mesh;
    if (kind === 'ocean') {
      // Blue oceans with green and sandy land, painted per vertex
      const geo = new THREE.IcosahedronGeometry(0.62, 3);
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v);
        const y = pos.getY(v);
        const z = pos.getZ(v);
        const n = Math.sin(x * 5.1 + 1.3) + Math.sin(y * 4.3 + z * 3.7) + Math.sin(z * 6.2 - x * 2.1);
        const c = n > 1.1 ? new THREE.Color(0x22c55e) : n > 0.9 ? new THREE.Color(0xfde68a) : new THREE.Color(0x1d4ed8);
        if (Math.abs(y) > 0.55) c.set(0xf8fafc);
        col.set([c.r, c.g, c.b], v * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, flatShading: true }));
    } else if (kind === 'baked') {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff4500, emissiveIntensity: 0.7, roughness: 0.9, flatShading: true }));
    } else {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x334155, emissiveIntensity: 0.2, roughness: 0.25, metalness: 0.1, flatShading: true }));
    }
    body.castShadow = true;
    group.add(body);
    let clouds: THREE.Mesh | null = null;
    let steam: THREE.Mesh | null = null;
    if (kind === 'ocean') {
      clouds = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
      group.add(clouds);
    } else if (kind === 'baked') {
      steam = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0, depthWrite: false }));
      group.add(steam);
    }
    group.scale.setScalar(0.01);
    this.root.add(group);
    this.bursts.push(new Burst(this.root, this.orbitPoint(i, Math.PI), 0xfde047, 'in'));
    return { group, body, clouds, steam, t: 0, angle: Math.PI, dying: false, announced: false };
  }

  private orbitPoint(i: number, angle: number): THREE.Vector3 {
    return new THREE.Vector3(DARK.x + Math.cos(angle) * ORBIT_R[i], ORBIT_Y, DARK.z + Math.sin(angle) * ORBIT_R[i]);
  }

  private animatePlanets(dt: number, t: number): void {
    const show = this.lockIndex >= 3;
    this.orbitRings.forEach((r, i) => {
      r.visible = show;
      const tried = this.orbitTried[i] || this.planetOn[i];
      (r.material as THREE.MeshBasicMaterial).color.setHex(!tried ? 0xc4b5fd : PLANET_COLOUR[this.kindOf(i)]);
    });
    this.spotMarks.forEach((m, i) => {
      m.visible = show && this.lockIndex === 3;
      if (this.orbitLabels[i]) this.orbitLabels[i].visible = m.visible;
      m.scale.setScalar(1 + (this.near(this.orbitSpots[i], 1.3) ? 0.15 : Math.sin(t * 3 + i) * 0.05));
    });
    for (let i = 0; i < 3; i++) {
      let p = this.planets[i];
      if (this.planetOn[i] && (!p || p.dying)) {
        if (p) this.removePlanet(i);
        p = this.planets[i] = this.createPlanet(i);
      }
      if (!p) continue;
      if (!this.planetOn[i] && !p.dying) {
        p.dying = true;
        this.bursts.push(new Burst(this.root, p.group.position.clone(), 0xfb923c, 'out'));
      }
      p.t = p.dying ? p.t - dt * 2.5 : Math.min(1, p.t + dt / 2.4);
      if (p.dying && p.t <= 0) {
        this.removePlanet(i);
        continue;
      }
      p.angle += dt * ORBIT_SPEED[i] * (p.t >= 1 ? 1 : 0.3);
      p.group.position.copy(this.orbitPoint(i, p.angle));
      p.group.scale.setScalar(Math.max(0.01, smooth(clamp01(p.t))));
      p.body.rotation.y += dt * 0.6;
      const k = clamp01((p.t - 0.4) / 0.6);
      if (p.clouds) {
        (p.clouds.material as THREE.MeshStandardMaterial).opacity = 0.32 * k;
        p.clouds.rotation.y -= dt * 0.25;
      }
      if (p.steam) {
        (p.steam.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(k * Math.PI);
        p.steam.scale.setScalar(1 + k * 0.8);
      }
      if (p.t >= 1 && !p.announced && !p.dying) {
        p.announced = true;
        this.announcePlanet(i);
      }
    }
  }

  private removePlanet(i: number): void {
    const p = this.planets[i];
    if (!p) return;
    this.root.remove(p.group);
    p.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    this.planets[i] = null;
  }

  private announcePlanet(i: number): void {
    if (this.lockIndex !== 3) return;
    const kind = this.kindOf(i);
    if (kind === 'ocean') {
      this.ctx.notifyCenterToast('✦ OCEANS AND CLOUDS: A WORLD WHERE LIFE COULD BE ✦', 2.6);
      this.ctx.audio.playBreakoutRiser(8);
      this.solve(3);
    } else if (kind === 'baked') {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(`${warmWord(this.star, i)} EARTH’S LIGHT · IT BAKED`, 3);
    } else {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(`${warmWord(this.star, i)} EARTH’S LIGHT · IT FROZE`, 3);
    }
  }

  private animateRing(dt: number, t: number): void {
    const dance = this.lockIndex === 5 ? this.holdT / 3.2 : 0;
    this.ring.rotation.z += dt * (0.25 + dance * 2.5);
    this.flames.forEach((f, i) => {
      const s = 0.8 + Math.sin(t * 9 + i * 1.7) * 0.25 + dance * 0.6;
      f.scale.set(1, s, 1);
    });
    this.ringLight.intensity = 26 + Math.sin(t * 7) * 4 + dance * 40;
  }

  protected objective(): THREE.Vector3 | null {
    if (this.lockIndex === 0) {
      return this.pos.z < GAP_NEAR - 0.2 ? null : new THREE.Vector3(-2, 0, GAP_NEAR + 0.8);
    }
    if (this.lockIndex === 1) return this.seedRun === 'idle' ? EGG.clone().setZ(EGG.z + 2) : null;
    if (this.lockIndex === 2) return DARK;
    if (this.lockIndex === 3) {
      const next = this.orbitTried.findIndex((tried) => !tried);
      return next < 0 ? null : this.orbitSpots[next];
    }
    if (this.lockIndex === 4) {
      return this.stack.seated ? new THREE.Vector3(0, 0, ISLAND_C_NEAR - 1.5) : STACK_STANDS[isMyPart(0, this.team) ? 0 : 1].clone();
    }
    return RING;
  }

  protected hints(): string[] {
    return [
      'Q sends the twin two squares west, E two squares east. A stone may not touch an anti-stone edge to edge. Start two or three squares west of the middle sending twins west; the old anti-stone in the third row blocks the middle until you are past it. Then step one square east and send them east. SPACE at a stone takes its pair back; R clears them all.',
      'Stand next to the golden egg. Hold Q or E until the needle is in the GREEN band (about half), then press SPACE.',
      'A star needs about 8 hundredths of the Sun’s mass to catch: press Q four times or more. But above one and a half Suns it burns out long before anything could live by it. Anything between will do. Then press SPACE.',
      'Warmth is the star’s brightness divided by the distance twice over. A star 1/100 as bright is as warm as the Sun from 1/10 of the distance; one 1/9 as bright, from 1/3. Make the planet on the ring at that distance. If one bakes, go further out; if it freezes, come closer.',
      'Stand on the left mark and press E until it says 8 directions. Then stand on the right mark and press SPACE. (Two balls of the stack fit side by side when √n / 2 equals √2: that is n = 8.)',
      'Walk into the ring of fire and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    // Co-op: stones and planets are shared, so R only takes you back to the start
    if (this.teamSize > 1) return;
    if (this.lockIndex === 0) this.void.pairs.clear();
    else if (this.lockIndex === 1) {
      this.seed = 0.15;
      this.seedRun = 'idle';
    } else if (this.lockIndex === 2) this.scatter();
    else if (this.lockIndex === 3) this.planetOn.fill(false);
  }

  protected stageShared(): SharedField[] {
    return [
      // Every square is its own field: two players building in different places never clash
      ...Array.from(
        { length: COLS * ROWS },
        (_, id): SharedField => ({
          key: `st${id}`,
          kind: 'any',
          get: () => this.void.pairs.get(id) ?? 0,
          set: (v) => {
            if (Number(v)) this.void.pairs.set(id, Number(v) as Side);
            else this.void.pairs.delete(id);
          },
        })
      ),
      { key: 'seed', kind: 'any', get: () => Math.round(this.seed * 200) / 200, set: (v) => (this.seed = Number(v)) },
      {
        key: 'gas',
        kind: 'any',
        get: () => this.gas,
        set: (v) => {
          if (this.letGo >= 0) return; // (this one is already burning)
          if (Number(v) > this.gas) this.pullGas(Number(v));
          else this.gas = Number(v);
        },
      },
      {
        key: 'starRuns',
        kind: 'max',
        get: () => this.runs,
        set: (v) => {
          if (Number(v) <= this.runs) return;
          this.runs = Number(v);
          this.letGo = 0;
        },
      },
      { key: 'stackN', kind: 'any', get: () => this.stack.n, set: (v) => (this.stack.n = Number(v)) },
      {
        key: 'stackDrops',
        kind: 'max',
        get: () => this.stack.drops,
        set: (v) => {
          if (Number(v) <= this.stack.drops) return;
          this.stack.drop();
          this.stack.drops = Number(v);
        },
      },
      ...[0, 1, 2].map(
        (i): SharedField => ({
          key: `planet${i}`,
          kind: 'any',
          get: () => this.planetOn[i],
          set: (v) => {
            const on = Boolean(v);
            if (on === this.planetOn[i]) return;
            this.planetOn[i] = on;
            if (on) this.orbitTried[i] = true;
          },
        })
      ),
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) {
      const west = isMyPart(0, this.team), east = isMyPart(1, this.team);
      return west ? 'You make the pairs whose twin goes WEST (Q). The crossing needs both of you.' : east ? 'You make the pairs whose twin goes EAST (E). The crossing needs both of you.' : 'Watch the side panel: say where a twin would block the way, and take back a pair with SPACE.';
    }
    if (this.lockIndex === 1) return this.team.rank === 0 ? 'Set the matter dial at the golden egg (Q / E), then SPACE.' : 'Watch the globe and call it: too little, too much, or just right?';
    if (this.lockIndex === 2) return 'Pull gas together (Q), agree when there is enough, and let go (SPACE).';
    if (this.lockIndex === 3) return `Ring ${[0, 1, 2].filter((i) => isMyPart(i, this.team)).map((i) => i + 1).join(' and ') || '·'} is yours. Work out together which ring is right.`;
    if (this.lockIndex === 4) return isMyPart(0, this.team) ? 'You choose how many directions (left mark, Q / E).' : isMyPart(1, this.team) ? 'You let the second stack drop (right mark, SPACE).' : 'Watch the gap in the side panel, and call when it is just wide enough.';
    return null;
  }

  needsView(): boolean {
    return this.lockIndex === 0 || this.lockIndex === 3 || this.lockIndex === 4;
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.font = '10px "JetBrains Mono", monospace';
    if (this.lockIndex === 0) this.void.draw(c, w, h, this.pos);
    else     if (this.lockIndex === 1) {
      // The seed dial: too little · just right · too much
      const cx = w / 2;
      const cy = 140;
      const R = 46;
      const zones: [number, number, string, string][] = [
        [0, SEED_LOW, '#60a5fa', 'TOO LITTLE'],
        [SEED_LOW, SEED_HIGH, '#4ade80', 'JUST RIGHT'],
        [SEED_HIGH, 1, '#f87171', 'TOO MUCH'],
      ];
      c.lineWidth = 9;
      for (const [a, b, col] of zones) {
        c.strokeStyle = col;
        c.beginPath();
        c.arc(cx, cy, R, Math.PI + a * Math.PI, Math.PI + b * Math.PI);
        c.stroke();
      }
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffffff';
      const ang = Math.PI + this.seed * Math.PI;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(ang) * (R + 6), cy + Math.sin(ang) * (R + 6));
      c.stroke();
      c.fillStyle = '#94a3b8';
      c.fillText('THIN FOG', 8, cy + 4);
      c.fillText('BLACK HOLE', w - 70, cy + 4);
      c.fillStyle = '#4ade80';
      c.fillText('STARS', cx - 16, cy - R - 10);
    } else if (this.lockIndex === 3) {
      // The star, its three orbits, hot near and cold far
      const sx = 30;
      const sy = 120;
      const radii = [30, 58, 86];
      c.fillStyle = '#fff3c4';
      c.shadowColor = '#fbbf24';
      c.shadowBlur = 14;
      c.beginPath();
      c.arc(sx, sy, 9, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      radii.forEach((r, i) => {
        const tried = this.orbitTried[i];
        c.strokeStyle = !tried ? 'rgba(196,181,253,0.55)' : PLANET_CSS[this.kindOf(i)];
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(sx, sy, r, -Math.PI / 4.6, Math.PI / 4.6);
        c.stroke();
        const p = this.planets[i];
        if (p) {
          const a = Math.sin(p.angle) * 0.6;
          c.fillStyle = PLANET_CSS[this.kindOf(i)];
          c.beginPath();
          c.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 5 * Math.max(0.2, p.t), 0, Math.PI * 2);
          c.fill();
        }
      });
      c.fillStyle = '#e2e8f0';
      c.fillText(`STAR: ${fraction(brightness(this.star))} OF THE SUN’S LIGHT`, 8, 16);
      c.fillText('2 × AS FAR → ¼ AS WARM', 8, 32);
      radii.forEach((r, i) => c.fillText(fraction(ringAt(this.star, i)), sx + r - 6, 176));
    } else if (this.lockIndex === 4) {
      this.stack.draw(c, w, h);
    } else if (this.lockIndex >= 2) {
      // Gravity squeezing a cloud into a star
      const cx = w / 2;
      const cy = 132;
      const k = Math.max(0, this.gas) / (MASSES.length - 1);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 0.6;
        const r = 50 * (1 - k) + 8;
        c.fillStyle = 'rgba(167,139,250,0.8)';
        c.beginPath();
        c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = this.starLit > 0 ? '#fff3c4' : `rgba(251,146,60,${0.2 + k * 0.6})`;
      c.shadowColor = '#fbbf24';
      c.shadowBlur = this.starLit > 0 ? 18 : 4;
      c.beginPath();
      c.arc(cx, cy, 5 + k * 8 + this.starLit * 6, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#e2e8f0';
      c.fillText(this.gas < 0 ? 'NO GAS YET' : massWord(this.gas), cx - 40, cy + 52);
    }

    const captions = [
      'Light makes matter only in pairs, a thing and its mirror twin. Side by side they turn back into light.',
      'Every universe begins with a measure of matter. Only a narrow middle makes stars.',
      'A star is matter squeezed by its own gravity until it shines.',
      'Starlight spreads over a sphere, so twice as far is a quarter as warm. A dim star’s oceans must huddle close.',
      this.stack.seated ? 'This is E8. Maryna Viazovska proved in 2016 that nothing packs better. Every ball touches 240 others.' : 'The balls stay the same size. Each new direction leaves the middle of a gap a little further from every ball around it.',
      'Making and unmaking: Śiva’s one dance. Next, the laws themselves.',
    ];
    return { title: 'THE VIEW FROM 9D', tag: 'LIGHT ⇄ MATTER', caption: captions[Math.min(5, this.lockIndex)] };
  }
}

const massWord = (k: number): string => (MASSES[k] < 0.995 ? `${MASSES[k].toFixed(2)} OF THE SUN` : `${MASSES[k].toFixed(1)} SUNS`);
function ageWord(k: number): string {
  const y = lifeOf(k);
  return y > 14 ? 'LONGER THAN THE UNIVERSE IS OLD' : y >= 1 ? `${Math.round(y)} BILLION YEARS` : `${Math.round(y * 1000)} MILLION YEARS`;
}
/** How much light ring `i` gets, against Earth. */
const warmWord = (k: number, i: number): string => {
  const d = i - homeRing(k);
  return d < 0 ? `${4 ** -d} ×` : `1/${4 ** d} OF`;
};

function seedWord(s: number): string {
  if (s < SEED_LOW) return 'TOO LITTLE?';
  if (s > SEED_HIGH) return 'TOO MUCH?';
  return 'JUST RIGHT?';
}
