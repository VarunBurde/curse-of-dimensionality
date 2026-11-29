import * as THREE from 'three';
import { AudioHooks, InputState, STAGE_CATALOG } from '../core/types';
import {
  ABILITIES,
  AbilityId,
  ArcadeState,
  GATE_COUNT,
  abilitiesFor,
  collectPetals,
  gateState,
  newArcadeState,
  ringBlock,
  takeHit,
  treeBlooms,
  MAX_HEARTS,
} from './OverworldRules';
import {
  Windy,
  addOutline,
  buildButterflies,
  buildCloudShadows,
  buildGrass,
  buildMotes,
  buildPortalMaterial,
  buildSealMaterial,
  buildTerrain,
  buildWaterMaterial,
  toon,
  ToonParams,
} from './IslandArt';
import { CHEST_LINE, DOUBT_TOUCH_LINES, FAINT_LINE, GATE_LINES, NOT_YET } from './GuideScript';

/**
 * The island hub, seen from above at an angle like a classic top-down adventure.
 *
 * Ajita walks between eight shrine gates (one per stage) around the Nāga tree. Each gate sits
 * behind a barrier that only the power from the previous shrine gets past. Māra's doubts
 * (dark wisps) drift about; the Nāda Pulse melts them into lotus petals. Patra, the leaf
 * spirit, flies beside him and darts off to the next objective whenever she wants him to look.
 */

export interface OverworldCallbacks {
  audio: AudioHooks;
  onEnterGate: (stage: number) => void;
  onFinale: () => void;
  /** Patra speaks (opens the dialogue box). */
  say: (lines: string[]) => void;
  /** Patra wants to talk (the "!" on her chip). */
  callForAttention: () => void;
}

// ───────────── Map layout ─────────────
const ISLAND_R = 33;
const START = new THREE.Vector2(0, 5);
const TREE_R = 1.3;
const RIVER_Z: [number, number] = [-26, -17]; // [north edge, south edge]
const ISLET = { x: -4, z: -21.5, r: 1.8 };
const BRIDGE = { x: -4, halfW: 0.8, zFrom: -16.9, zTo: -20 };
const POND_INNER = 1.6;
const POND_OUTER = 4.6;

const GATE_POS: [number, number][] = [
  [8, 8],
  [16, 0],
  [13, -11],
  [-8, 11],
  [-18, 1],
  [-13, -10],
  [ISLET.x, ISLET.z],
  [6, -30],
];
const RING_R = [0, 3.2, 0, 3.2, 3.4, 3.2, 0, 0];
const RING_T = 0.32;
/** Ajita is drawn a little larger than his collision body, so he reads well from above. */
const HERO_LOOK = 1.3;
/** How far in front of each gate you step out after a shrine: always outside its barrier, on dry land. */
const EXIT_DIST = [2.4, 4.5, POND_OUTER + 1, 4.5, 4.7, 4.5, 5.4, 2.4];
const CRACK_HALF = 0.09;
const DOOR_HALF = 0.3;

type CasketNeed = 'hop' | 'giant' | 'echo' | 'lightness';
const CASKETS: { x: number; z: number; need: CasketNeed }[] = [
  { x: 24, z: 12, need: 'hop' },
  { x: -24, z: 14, need: 'giant' },
  { x: -27, z: -6, need: 'echo' },
  { x: -14, z: -28, need: 'lightness' },
];
const CASKET_HEDGE_R = 1.6;

const SKY = {
  dawn: { bg: new THREE.Color(0x7fd0f5), hemiSky: new THREE.Color(0xe4f4ff), hemiGround: new THREE.Color(0x6a8a4a), hemi: 1.05, sun: new THREE.Color(0xfff2d6), sunI: 2.7 },
  dusk: { bg: new THREE.Color(0x3b2a63), hemiSky: new THREE.Color(0xff9e72), hemiGround: new THREE.Color(0x2a2045), hemi: 0.75, sun: new THREE.Color(0xff7a4a), sunI: 1.1 },
};

interface Wisp {
  mesh: THREE.Object3D;
  pos: THREE.Vector2;
  vel: THREE.Vector2;
  alive: boolean;
  respawn: number;
  phase: number;
}

interface Petal {
  mesh: THREE.Object3D;
  pos: THREE.Vector2;
  taken: boolean;
}

interface Boulder {
  mesh: THREE.Mesh;
  pos: THREE.Vector2;
  r: number;
}

interface Ring {
  gate: number;
  cx: number;
  cz: number;
  R: number;
  /** Angle of the gap facing the tree. */
  gapAngle: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let glowTexture: THREE.Texture | null = null;
function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}

function glowSprite(color: number, size: number, opacity = 1): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getGlowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  s.scale.set(size, size, 1);
  return s;
}

function labelSprite(top: string, bottom: string, color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(8,10,20,0.55)';
  g.beginPath();
  g.roundRect(40, 30, 432, 196, 36);
  g.fill();
  g.fillStyle = color;
  g.font = '700 96px Cinzel, serif';
  g.fillText(top, 256, 128);
  g.fillStyle = '#ffffff';
  g.font = '600 34px "Space Grotesk", sans-serif';
  g.fillText(bottom, 256, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(2.6, 1.3, 1);
  return s;
}

function std(color: number, extra: ToonParams = {}): THREE.MeshToonMaterial {
  return toon(color, extra);
}

function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
}

/**
 * Ajita: a wandering monk-prince in saffron robes, with a topknot, a mala of beads and a
 * ringed khakkhara staff. Chibi proportions (big head) so he reads well from above.
 * The ghost variant is his translucent second self.
 */
function buildHero(ghost = false): { root: THREE.Group; body: THREE.Group; feet: THREE.Mesh[]; arms: THREE.Mesh[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mat = (c: number) =>
    ghost ? std(ghost ? 0xaebfff : c, { transparent: true, opacity: 0.5, emissive: 0x5b6cff, emissiveIntensity: 0.7 }) : std(c);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.46, 0.86, 12), mat(0xf08a24));
  robe.position.y = 0.48;
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 18), mat(0xb8401a));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.08;
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.5), mat(0xb8401a));
  sash.position.set(0.06, 0.62, 0);
  sash.rotation.z = -0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat(0xd29a6a));
  head.position.y = 1.12;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x2a1a12));
  hair.position.y = 1.14;
  hair.rotation.x = -0.35;
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(0x2a1a12));
  bun.position.set(0, 1.45, -0.08);
  const bunGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), ghost ? mat(0xffffff) : std(0xffd24a, { emissive: 0xffb020, emissiveIntensity: 0.8 }));
  bunGem.position.set(0, 1.42, 0.05);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1208 });
  const eyes = [-0.1, 0.1].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat);
    e.scale.set(0.8, 1.25, 0.6);
    e.position.set(x, 1.1, 0.27);
    e.userData.noOutline = true;
    return e;
  });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff9a8a, transparent: true, opacity: 0.6 });
  const cheeks = [-0.17, 0.17].map((x) => {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.04, 8), cheekMat);
    c.position.set(x, 1.03, 0.262);
    c.rotation.y = x * 1.4;
    return c;
  });
  const ears = [-1, 1].map((side) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xd29a6a));
    e.scale.set(0.6, 1.3, 0.8);
    e.position.set(side * 0.29, 1.08, 0);
    return e;
  });
  const mala = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), mat(0x7a2e1a));
  mala.rotation.x = Math.PI / 2 - 0.3;
  mala.position.set(0, 0.82, 0.04);
  const arms = [-1, 1].map((side) => {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.46, 8), mat(0xf08a24));
    a.geometry.translate(0, -0.21, 0);
    a.position.set(side * 0.24, 0.84, 0);
    a.rotation.z = side * 0.25;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(0xd29a6a));
    hand.position.y = -0.46;
    a.add(hand);
    return a;
  });
  // the ringed staff, held in the right hand
  const staff = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6), mat(0x8a5a2a));
  pole.position.y = 0.2;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 14), ghost ? mat(0xffffff) : std(0xffcf4a, { emissive: 0xc08a10, emissiveIntensity: 0.3 }));
  crown.position.y = 1.1;
  staff.add(pole, crown);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), crown.material as THREE.Material);
    ring.position.set(side * 0.13, 0.98, 0);
    staff.add(ring);
  }
  staff.position.set(0, -0.46, 0.06);
  arms[1].add(staff);
  const feet = [-1, 1].map((side) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.27), mat(0x6a3a1c));
    f.position.set(side * 0.13, 0.04, 0.04);
    return f;
  });
  body.add(robe, hem, sash, head, hair, bun, bunGem, ...eyes, ...cheeks, ...ears, mala, ...arms, ...feet);
  if (!ghost) {
    shadowed(root);
    addOutline(root, 0.022);
    // a soft blob shadow keeps him readable mid-hop
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x0b2a10, transparent: true, opacity: 0.28, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.name = 'blob';
    root.add(blob);
  }
  return { root, body, feet, arms };
}

/** A chunky cartoon heart (full: red with a shine; empty: dark). */
function heartSvg(full: boolean, pop: boolean): string {
  const fill = full ? 'url(#hg)' : '#2a1830';
  return `<svg class="ow-heart${pop ? ' pop' : ''}" viewBox="0 0 36 32"><defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a8e"/><stop offset="1" stop-color="#d81e45"/></linearGradient></defs>
    <path d="M18 30 C6 21 2 15 2 9.5 2 5 5.5 2 9.8 2 c3.4 0 6.2 2 8.2 5 2-3 4.8-5 8.2-5 C30.5 2 34 5 34 9.5 34 15 30 21 18 30z" fill="${fill}" stroke="#fff" stroke-width="2.2"/>
    ${full ? '<ellipse cx="10.5" cy="9" rx="3.4" ry="2.3" fill="#fff" opacity=".75" transform="rotate(-30 10.5 9)"/>' : ''}</svg>`;
}

const ICON = (body: string) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** Hand-drawn item icons for each island power. */
const ABILITY_ICONS: Record<AbilityId, string> = {
  pulse: ICON('<circle cx="16" cy="16" r="3" fill="#ffe08a" stroke="#ffe08a"/><circle cx="16" cy="16" r="8" stroke="#ffe08a"/><circle cx="16" cy="16" r="13" stroke="#ffe08a" opacity=".55"/>'),
  echo: ICON('<circle cx="8" cy="16" r="2.5" fill="#67f5d8" stroke="#67f5d8"/><path d="M14 9a10 10 0 0 1 0 14M19 5a15 15 0 0 1 0 22M24 2a20 20 0 0 1 0 28" stroke="#67f5d8"/>'),
  hop: ICON('<path d="M5 25 C9 6 23 6 27 25" stroke="#f5c451" stroke-dasharray="3 3"/><path d="M23 21l4 4 2-6" stroke="#f5c451"/><ellipse cx="6" cy="27" rx="3" ry="1.2" fill="#f5c451" stroke="none"/>'),
  size: ICON('<path d="M10 22V8M6 12l4-4 4 4" stroke="#10b981"/><path d="M22 10v14M18 20l4 4 4-4" stroke="#10b981"/><circle cx="10" cy="26" r="2" fill="#10b981" stroke="none"/><circle cx="22" cy="5" r="3.5" fill="#10b981" stroke="none"/>'),
  blink: ICON('<path d="M4 16h6M13 16h4" stroke="#c07aff"/><path d="M20 10l7 6-7 6" stroke="#c07aff"/><rect x="11" y="6" width="3" height="20" rx="1" fill="#c07aff" stroke="none" opacity=".4"/>'),
  twin: ICON('<circle cx="11" cy="9" r="4" stroke="#fff"/><path d="M4 27c0-6 3-9 7-9s7 3 7 9" stroke="#fff"/><circle cx="21" cy="9" r="4" stroke="#8fb6ff" stroke-dasharray="2 2"/><path d="M14 27c0-6 3-9 7-9s7 3 7 9" stroke="#8fb6ff" stroke-dasharray="2 2"/>'),
  timefold: ICON('<path d="M20 4a12 12 0 1 0 8 18A10 10 0 0 1 20 4z" fill="#ffb800" stroke="#ffb800"/><circle cx="24" cy="8" r="1.4" fill="#fff" stroke="none"/>'),
  lightness: ICON('<path d="M3 20c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff"/><path d="M3 26c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff" opacity=".6"/><path d="M16 4c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#bfe8ff" stroke="#bfe8ff"/>'),
};

export class Overworld {
  readonly realisticOutput = true;
  private root = new THREE.Group();
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private prevBackground: THREE.Color | THREE.Texture | null = null;
  private prevFog: THREE.Fog | THREE.FogExp2 | null = null;
  private prevFov = 55;

  private cleared = 0;
  private abilities = new Set<AbilityId>();
  private arcade: ArcadeState = newArcadeState();

  // ---- Ajita ----
  private hero = buildHero();
  private pos = START.clone();
  private vel = new THREE.Vector2();
  private facing = new THREE.Vector2(0, -1);
  private size: 'normal' | 'tiny' | 'giant' = 'normal';
  private scaleNow = 1;
  private hopT = -1;
  private walkPhase = 0;
  private knock = new THREE.Vector2();

  // ---- powers ----
  private pulseRing: THREE.Mesh;
  private pulseT = -1;
  private pulseCooldown = 0;
  private echoRing: THREE.Mesh;
  private echoT = -1;
  private blinkFlash: THREE.Sprite;
  private blinkT = -1;
  private twin: ReturnType<typeof buildHero> | null = null;
  private twinPos: THREE.Vector2 | null = null;
  private dusk = false;
  private duskMix = 0;

  // ---- world ----
  private gates: { group: THREE.Group; portal: THREE.Mesh; beam: THREE.Mesh; lotus: THREE.Object3D; label: THREE.Sprite }[] = [];
  private rings: Ring[] = [];
  private soundOpen = false;
  private soundWall: THREE.Mesh | null = null;
  private doorOpen = false;
  private doorMesh: THREE.Mesh | null = null;
  private plates: { pos: THREE.Vector2; mesh: THREE.Mesh }[] = [];
  private stonesRevealed = false;
  private stones: { pos: THREE.Vector2; mesh: THREE.Mesh }[] = [];
  private bridge!: THREE.Mesh;
  private trunks: { x: number; z: number; r: number }[] = [];
  private boulders: Boulder[] = [];
  private caskets: { x: number; z: number; need: CasketNeed; mesh: THREE.Group; opened: boolean; hidden: boolean }[] = [];
  private blossoms!: THREE.Group;
  private treeGlow!: THREE.Sprite;
  private wisps: Wisp[] = [];
  private petals: Petal[] = [];
  /** Everything that moves with time: water, grass, portals, butterflies, motes… */
  private windies: Windy[] = [];
  private crystals: THREE.Object3D[] = [];
  private gateMotes: { motes: THREE.Points; gate: number }[] = [];
  private sealMat: ReturnType<typeof buildSealMaterial> | null = null;
  private fireflies!: THREE.Points;
  private pollen!: THREE.Points;
  private fallingPetals!: THREE.Points;
  private lamps: THREE.Sprite[] = [];

  // ---- Patra ----
  private guide = new THREE.Group();
  private guidePos = new THREE.Vector3();
  private guideTarget: THREE.Vector3 | null = null;
  private guideTargetT = 0;
  private sparkles: THREE.Sprite[] = [];

  // ---- HUD / story ----
  private hud = document.getElementById('ow-hud')!;
  private heartsEl = document.getElementById('ow-hearts')!;
  private petalsEl = document.getElementById('ow-petals')!;
  private abilitiesEl = document.getElementById('ow-abilities')!;
  private promptEl = document.getElementById('ow-prompt')!;
  private toastEl = document.getElementById('ow-toast')!;
  private toastT = 0;
  private lastHud = '';
  private gateLineSaid = new Set<number>();
  private doubtLineSaid = false;
  private idleT = 0;
  private notYetT = 0;
  private frozen = false;
  /** Title-screen backdrop: no HUD, no control, the camera slowly circles the island. */
  private attract = false;
  private mapCanvas = document.getElementById('ow-map') as HTMLCanvasElement;
  private mapFrame = 0;
  private heartsShown = -1;

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private cb: OverworldCallbacks
  ) {
    this.pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.pulseRing.rotation.x = -Math.PI / 2;
    this.echoRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0x67f5d8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.echoRing.rotation.x = -Math.PI / 2;
    this.blinkFlash = glowSprite(0xc070ff, 3, 0);
  }

  /** Build the island for a player who has cleared `cleared` shrines. */
  enter(cleared: number, fromGate: number | null = null, attract = false): void {
    this.attract = attract;
    this.cleared = Math.max(0, Math.min(GATE_COUNT, cleared));
    this.abilities = abilitiesFor(this.cleared);
    // Barriers you have already passed stay open
    this.soundOpen = this.cleared > 1;
    this.doorOpen = this.cleared > 5;
    this.stonesRevealed = this.cleared > 2;

    this.prevBackground = this.scene.background as THREE.Color | THREE.Texture | null;
    this.prevFog = this.scene.fog;
    this.prevFov = this.camera.fov;
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.scene.background = SKY.dawn.bg.clone();
    this.scene.fog = new THREE.Fog(SKY.dawn.bg.getHex(), 34, 90);

    this.buildLights();
    this.buildGround();
    this.buildTree();
    this.buildGates();
    this.buildBarriers();
    this.buildCaskets();
    this.buildDecor();
    this.buildGuide();
    this.spawnWisps();
    this.scatterPetals();

    this.root.add(this.hero.root, this.pulseRing, this.echoRing, this.blinkFlash);
    this.scene.add(this.root);
    this.respawnAtStart();
    if (fromGate !== null && GATE_POS[fromGate]) {
      // Step out of the shrine you just left, facing the tree
      const [gx, gz] = GATE_POS[fromGate];
      const out = new THREE.Vector2(-gx, -gz).normalize();
      const d = EXIT_DIST[fromGate];
      this.pos.set(gx + out.x * d, gz + out.y * d);
      this.facing.copy(out);
    }
    this.guidePos.set(this.pos.x + 1, 2, this.pos.y);
    this.cb.audio.setDimensionAmbience(3);
    if (!attract) {
      this.hud.classList.remove('hidden');
      const area = document.getElementById('ow-area')!;
      area.classList.remove('show');
      void area.offsetWidth; // restart the banner animation
      area.classList.add('show');
      this.renderHud(true, 0);
    }
    this.snapCamera();
  }

  /** Patra darts off to show where to go next. */
  pointToObjective(): void {
    const t = this.objective();
    this.guideTarget = new THREE.Vector3(t.x, 3.2, t.y);
    this.guideTargetT = 3.2;
  }

  /** Testing only: what the island looks like right now. */
  debugState(): Record<string, unknown> {
    return {
      x: +this.pos.x.toFixed(2),
      z: +this.pos.y.toFixed(2),
      cleared: this.cleared,
      abilities: [...this.abilities],
      size: this.size,
      dusk: this.dusk,
      twin: !!this.twin,
      hearts: this.arcade.hearts,
      petals: this.arcade.petals,
      soundOpen: this.soundOpen,
      doorOpen: this.doorOpen,
      stonesRevealed: this.stonesRevealed,
      near: this.nearInteractable(),
    };
  }

  /** Testing only. */
  debugTeleport(x: number, z: number): void {
    this.pos.set(x, z);
    this.snapCamera();
  }

  /** "Where do I go?" from the guide menu. */
  objectiveIndex(): number {
    return this.cleared;
  }

  getAbilities(): Set<AbilityId> {
    return this.abilities;
  }

  getArcade(): ArcadeState {
    return this.arcade;
  }

  /** While a dialogue is open the world holds still (only the idle animation runs). */
  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
  }

  private objective(): THREE.Vector2 {
    if (treeBlooms(this.cleared)) return new THREE.Vector2(0, 0);
    const [x, z] = GATE_POS[this.cleared];
    return new THREE.Vector2(x, z);
  }

  // ───────────── Building ─────────────

  private buildLights(): void {
    this.hemi = new THREE.HemisphereLight(SKY.dawn.hemiSky, SKY.dawn.hemiGround, SKY.dawn.hemi);
    this.sun = new THREE.DirectionalLight(SKY.dawn.sun, SKY.dawn.sunI);
    this.sun.position.set(18, 30, 14);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -40;
    sc.right = sc.top = 40;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.bias = -0.0008;
    this.root.add(this.hemi, this.sun, this.sun.target);
  }

  /** How far (x, z) is from any water, for damp grass near the shore. */
  private waterDistance(x: number, z: number): number {
    const r = Math.hypot(x, z);
    let d = ISLAND_R + 0.6 - r;
    if (z < RIVER_Z[1] && z > RIVER_Z[0]) d = Math.min(d, Math.max(0, Math.hypot(x - ISLET.x, z - ISLET.z) - ISLET.r) > 0 ? 0 : 3);
    else d = Math.min(d, Math.min(Math.abs(z - RIVER_Z[1]), Math.abs(z - RIVER_Z[0])));
    const pd = Math.hypot(x - GATE_POS[2][0], z - GATE_POS[2][1]);
    if (pd > POND_INNER && pd < POND_OUTER) return 0;
    d = Math.min(d, Math.abs(pd - POND_OUTER), Math.abs(pd - POND_INNER));
    return Math.max(0, d);
  }

  private pathSegments(): [number, number, number, number][] {
    return GATE_POS.map(([gx, gz]) => {
      // paths stop at the river bank (the river has to be crossed some other way)
      const t = gz < RIVER_Z[1] ? (RIVER_Z[1] + 0.3) / gz : 1;
      return [0, 0, gx * t, gz * t] as [number, number, number, number];
    });
  }

  private addWater(geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial & Windy, y: number): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.userData.noOutline = true;
    this.windies.push(mat);
    this.root.add(m);
    return m;
  }

  private buildGround(): void {
    this.root.add(buildTerrain({ radius: ISLAND_R + 0.9, paths: this.pathSegments(), waterDistance: (x, z) => this.waterDistance(x, z) }));

    // beach, shore rocks and the sea
    const beach = new THREE.Mesh(new THREE.RingGeometry(ISLAND_R + 0.4, ISLAND_R + 4.6, 120, 1), std(0xf3dfa6));
    beach.rotation.x = -Math.PI / 2;
    beach.position.y = -0.7;
    beach.receiveShadow = true;
    this.root.add(beach);
    const rng = mulberry32(5);
    const rockMat = std(0x9d988f);
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const r = ISLAND_R + 0.6 + rng() * 3.2;
      if (Math.sin(a) < 0 && Math.abs(r * Math.sin(a) + 21.5) < 5) continue; // keep the river mouth clear
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + rng() * 0.6, 0), rockMat);
      rock.position.set(Math.cos(a) * r, -0.6, Math.sin(a) * r);
      rock.rotation.set(rng() * 3, rng() * 3, 0);
      rock.scale.y = 0.6;
      addOutline(rock, 0.04);
      this.root.add(shadowed(rock));
    }
    const seaGeo = new THREE.PlaneGeometry(320, 320);
    seaGeo.rotateX(-Math.PI / 2);
    this.addWater(seaGeo, buildWaterMaterial({ mode: 'sea', shape: [ISLAND_R + 4.4] }), -0.78);

    // the river, clipped to the island's outline
    const R = ISLAND_R + 0.9;
    const yS = -RIVER_Z[1];
    const yN = -RIVER_Z[0];
    const xs = Math.sqrt(R * R - yS * yS);
    const xn = Math.sqrt(R * R - yN * yN);
    const shape = new THREE.Shape();
    shape.moveTo(-xs, yS);
    shape.lineTo(xs, yS);
    shape.absarc(0, 0, R, Math.atan2(yS, xs), Math.atan2(yN, xn), false);
    shape.lineTo(-xn, yN);
    shape.absarc(0, 0, R, Math.atan2(yN, -xn), Math.atan2(yS, -xs), false);
    const riverGeo = new THREE.ShapeGeometry(shape, 24);
    riverGeo.rotateX(-Math.PI / 2);
    this.addWater(riverGeo, buildWaterMaterial({ mode: 'river', shape: [RIVER_Z[0], RIVER_Z[1], ISLET.x, ISLET.z, ISLET.r] }), 0.04);
    const islet = new THREE.Mesh(new THREE.CylinderGeometry(ISLET.r, ISLET.r + 0.35, 0.3, 28), std(0x6fcf4f));
    islet.position.set(ISLET.x, -0.08, ISLET.z);
    islet.receiveShadow = true;
    this.root.add(islet);

    // the pond, ringed with river stones
    const [px, pz] = GATE_POS[2];
    const pondGeo = new THREE.RingGeometry(POND_INNER, POND_OUTER, 64, 1);
    pondGeo.rotateX(-Math.PI / 2);
    pondGeo.translate(px, 0, pz);
    this.addWater(pondGeo, buildWaterMaterial({ mode: 'pond', shape: [px, pz, POND_INNER, POND_OUTER] }), 0.04);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rng() * 0.1;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + rng() * 0.12, 0), rockMat);
      st.position.set(px + Math.cos(a) * (POND_OUTER + 0.25), 0.05, pz + Math.sin(a) * (POND_OUTER + 0.25));
      st.scale.y = 0.55;
      addOutline(st, 0.03);
      this.root.add(st);
    }

    // The hidden stepping-stones, in a line from the rim (toward the tree) to the islet
    const dir = new THREE.Vector2(-px, -pz).normalize();
    for (const r of [4.1, 3.1, 2.1]) {
      const p = new THREE.Vector2(px + dir.x * r, pz + dir.y * r);
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.62, 0.2, 10),
        std(0xb5bcc4, { emissive: 0x67f5d8, emissiveIntensity: 0.0, transparent: true, opacity: this.stonesRevealed ? 1 : 0 })
      );
      m.position.set(p.x, 0.1, p.y);
      m.visible = this.stonesRevealed;
      this.stones.push({ pos: p, mesh: m });
      this.root.add(m);
    }

    this.bridge = new THREE.Mesh(
      new THREE.BoxGeometry(BRIDGE.halfW * 2, 0.12, BRIDGE.zFrom - BRIDGE.zTo + 0.6),
      new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xff9a2a, emissiveIntensity: 1.8, transparent: true, opacity: 0 })
    );
    this.bridge.position.set(BRIDGE.x, 0.12, (BRIDGE.zFrom + BRIDGE.zTo) / 2);
    this.bridge.visible = false;
    this.root.add(this.bridge);
  }

  private buildTree(): void {
    const tree = new THREE.Group();
    // a round stone dais with little oil lamps, between the paths
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 0.14, 40), std(0xd8cdb4));
    dais.position.y = 0.06;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.16, 40), std(0xc4b597));
    inner.position.y = 0.07;
    tree.add(dais, inner);
    const pathAngles = GATE_POS.map(([x, z]) => Math.atan2(z, x)).sort((a, b) => a - b);
    pathAngles.forEach((a, i) => {
      const b = i + 1 < pathAngles.length ? pathAngles[i + 1] : pathAngles[0] + Math.PI * 2;
      const mid = (a + b) / 2;
      const lx = Math.cos(mid) * 3.5;
      const lz = Math.sin(mid) * 3.5;
      const lamp = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 6), std(0xbfae8c));
      post.position.y = 0.35;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.08, 0.1, 8), std(0xc98a3a));
      bowl.position.y = 0.74;
      lamp.add(post, bowl);
      addOutline(lamp, 0.025);
      const flame = glowSprite(0xffb24a, 0.7, 0.9);
      flame.position.y = 0.92;
      lamp.add(flame);
      this.lamps.push(flame);
      lamp.position.set(lx, 0, lz);
      tree.add(lamp);
      this.trunks.push({ x: lx, z: lz, r: 0.18 });
    });
    // three strands twisted together like coiled serpents: a Nāga tree
    const barkMat = std(0x7a5232);
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const a = t * Math.PI * 1.6 + (k * Math.PI * 2) / 3;
        const r = 0.42 * (1 - t * 0.45);
        pts.push(new THREE.Vector3(Math.cos(a) * r, t * 3.6, Math.sin(a) * r));
      }
      const strand = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.34 - k * 0.03, 8), barkMat);
      tree.add(strand);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const root = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.15, 6, 12, Math.PI * 0.65), std(0x6a4528));
      root.position.set(Math.cos(a) * 0.65, 0.12, Math.sin(a) * 0.65);
      root.rotation.set(Math.PI / 2, 0, -a);
      tree.add(root);
    }
    const leafA = std(0x2e9b4c);
    const leafB = std(0x45b558);
    const canopy: [number, number, number, number][] = [
      [0, 4.4, 0, 2.2],
      [1.7, 3.9, 0.7, 1.5],
      [-1.6, 4.0, -0.5, 1.6],
      [0.4, 3.8, -1.7, 1.45],
      [-0.5, 3.7, 1.7, 1.45],
      [1.2, 5.3, -0.6, 1.3],
      [-0.9, 5.5, 0.6, 1.3],
      [0.1, 6.2, 0, 1.0],
    ];
    canopy.forEach(([x, y, z, r], i) => {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), i % 2 ? leafA : leafB);
      c.position.set(x, y, z);
      tree.add(c);
    });
    this.blossoms = new THREE.Group();
    const rng = mulberry32(7);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfff4f8, emissive: 0xffb6d9, emissiveIntensity: 1.6 });
    for (let i = 0; i < 70; i++) {
      const [x, y, z, r] = canopy[i % canopy.length];
      const v = new THREE.Vector3(rng() - 0.5, rng() - 0.2, rng() - 0.5).normalize().multiplyScalar(r * 1.0);
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), flowerMat);
      f.position.set(x + v.x, y + v.y, z + v.z);
      f.userData.noOutline = true;
      this.blossoms.add(f);
    }
    const blooms = treeBlooms(this.cleared);
    this.blossoms.visible = blooms;
    this.treeGlow = glowSprite(0xffd0ea, 12, blooms ? 0.55 : 0);
    this.treeGlow.position.y = 4.6;
    shadowed(tree);
    addOutline(tree, 0.045);
    tree.add(this.blossoms, this.treeGlow);
    this.fallingPetals = buildMotes(60, 0xffc6e2, 0.32, [9, 6, 9], false, true);
    this.fallingPetals.visible = blooms;
    this.windies.push(this.fallingPetals as unknown as Windy);
    tree.add(this.fallingPetals);
    this.trunks.push({ x: 0, z: 0, r: TREE_R });
    this.root.add(tree);
  }

  private buildGates(): void {
    GATE_POS.forEach(([x, z], i) => {
      const meta = STAGE_CATALOG[i];
      const accent = new THREE.Color(meta.accentHex);
      const state = gateState(i, this.cleared);
      const sealed = state === 'sealed';
      const g = new THREE.Group();
      const solid = new THREE.Group();
      const stoneMat = std(sealed ? 0x8a857c : 0xeae0cc);
      const trimMat = std(sealed ? 0x6c675f : 0xc9b48a);
      const accentMat = std(sealed ? 0x55524c : accent.getHex(), sealed ? {} : { emissive: accent.getHex(), emissiveIntensity: 0.55 });
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.22, 1.7), trimMat);
      step1.position.y = 0.11;
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 1.35), stoneMat);
      step2.position.y = 0.32;
      solid.add(step1, step2);
      for (const side of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.26, 0.58), trimMat);
        base.position.set(side * 1.1, 0.55, 0);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 2.2, 10), stoneMat);
        pillar.position.set(side * 1.1, 1.78, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.6), trimMat);
        cap.position.set(side * 1.1, 2.95, 0);
        solid.add(base, pillar, cap);
        for (const by of [1.05, 2.5]) {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 14), accentMat);
          band.rotation.x = Math.PI / 2;
          band.position.set(side * 1.1, by, 0);
          solid.add(band);
        }
      }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.17, 8, 28, Math.PI), stoneMat);
      arch.position.y = 3.0;
      const key = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), accentMat);
      key.position.y = 4.12;
      solid.add(arch, key);
      shadowed(solid);
      addOutline(solid, 0.035);
      g.add(solid);

      const portalMat = buildPortalMaterial(accent, sealed);
      this.windies.push(portalMat);
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.55), portalMat);
      portal.position.y = 1.72;
      portal.userData.noOutline = true;
      g.add(portal);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.34),
        sealed ? std(0x77736c) : new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.4 })
      );
      crystal.position.y = 4.95;
      crystal.visible = state !== 'cleared';
      if (!sealed) addOutline(crystal, 0.03);
      this.crystals.push(crystal);
      g.add(crystal);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.5, 18, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      beam.position.y = 13;
      beam.visible = state === 'open';
      g.add(beam);

      if (!sealed) {
        const motes = buildMotes(22, accent.getHex(), 0.2, [2.4, 3.6, 1.4]);
        motes.position.y = 0.4;
        g.add(motes);
        this.windies.push(motes as unknown as Windy);
        this.gateMotes.push({ motes, gate: i });
      }

      const lotus = new THREE.Group();
      for (let k = 0; k < 8; k++) {
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xffc0dc, emissive: 0xff7ab8, emissiveIntensity: 0.9 })
        );
        petal.scale.set(0.5, 0.25, 1);
        const a = (k / 8) * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17);
        petal.rotation.set(0, -a + Math.PI / 2, 0.5);
        lotus.add(petal);
      }
      lotus.position.y = 4.6;
      lotus.visible = state === 'cleared';
      g.add(lotus);
      const label = labelSprite(meta.dimTag, sealed ? 'SEALED' : meta.title.split('·')[0].trim().slice(0, 22), meta.accentHex);
      label.position.y = 6.1;
      g.add(label);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-x, -z);
      this.root.add(g);
      this.gates.push({ group: g, portal, beam, lotus, label });
    });
  }

  private wallRing(gate: number, color: number, height: number, gapHalf: number): void {
    const [cx, cz] = GATE_POS[gate];
    const R = RING_R[gate];
    const gapAngle = Math.atan2(-cz, -cx);
    this.rings.push({ gate, cx, cz, R, gapAngle });
    const count = Math.ceil((Math.PI * 2 * R) / 0.62);
    const mat = std(color);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      let d = a - gapAngle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < gapHalf + 0.09) continue;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, height * (0.9 + ((i * 37) % 10) / 50), 0.62), mat);
      b.position.set(cx + Math.cos(a) * R, height / 2, cz + Math.sin(a) * R);
      b.rotation.y = -a;
      addOutline(b, 0.03);
      this.root.add(shadowed(b));
    }
  }

  private buildBarriers(): void {
    // 1 · sound-seal: a shimmering curtain the Nāda Pulse dissolves
    {
      const [cx, cz] = GATE_POS[1];
      this.rings.push({ gate: 1, cx, cz, R: RING_R[1], gapAngle: 0 });
      this.soundWall = new THREE.Mesh(
        new THREE.CylinderGeometry(RING_R[1], RING_R[1], 2.4, 48, 1, true),
        (this.sealMat = buildSealMaterial(new THREE.Color(0xffd27a)))
      );
      this.windies.push(this.sealMat);
      this.soundWall.position.set(cx, 1.2, cz);
      this.soundWall.visible = !this.soundOpen;
      this.root.add(this.soundWall);
    }
    // 3 · a low hedge you hop over
    {
      const [cx, cz] = GATE_POS[3];
      this.rings.push({ gate: 3, cx, cz, R: RING_R[3], gapAngle: 0 });
      this.hedgeRing(cx, cz, RING_R[3]);
    }
    // 4 · a stone ring with one mouse-sized crack (facing the tree)
    this.wallRing(4, 0x8d8a85, 1.9, CRACK_HALF);
    // 5 · an ivory ring with a door that needs two plates pressed at once
    this.wallRing(5, 0xe8e0cc, 1.9, DOOR_HALF);
    {
      const ring = this.rings[this.rings.length - 1];
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(2 * DOOR_HALF * ring.R + 0.3, 1.9, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xbfd0ff, emissive: 0x6f8cff, emissiveIntensity: 1.2, transparent: true, opacity: 0.8 })
      );
      door.position.set(ring.cx + Math.cos(ring.gapAngle) * ring.R, 0.95, ring.cz + Math.sin(ring.gapAngle) * ring.R);
      door.rotation.y = -ring.gapAngle + Math.PI / 2;
      door.visible = !this.doorOpen;
      this.doorMesh = door;
      this.root.add(door);
      for (const turn of [1.3, -1.3]) {
        const a = ring.gapAngle + turn;
        const p = new THREE.Vector2(ring.cx + Math.cos(a) * 5.6, ring.cz + Math.sin(a) * 5.6);
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(0.7, 0.75, 0.12, 20),
          new THREE.MeshStandardMaterial({ color: 0xa8b4d8, emissive: 0x6f8cff, emissiveIntensity: 0.2 })
        );
        m.position.set(p.x, 0.06, p.y);
        m.receiveShadow = true;
        addOutline(m, 0.03);
        this.plates.push({ pos: p, mesh: m });
        this.root.add(m);
      }
    }
  }

  private hedgeRing(cx: number, cz: number, R: number): void {
    const count = Math.ceil((Math.PI * 2 * R) / 0.55);
    const mat = std(0x35a043);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat);
      h.scale.set(1, 0.85, 1);
      h.position.set(cx + Math.cos(a) * R, 0.36, cz + Math.sin(a) * R);
      h.rotation.y = a * 3;
      addOutline(h, 0.03);
      this.root.add(shadowed(h));
    }
  }

  private buildCaskets(): void {
    for (const c of CASKETS) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.55), std(0x9a5a2a));
      box.position.y = 0.25;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.6), std(0xd9a441, { metalness: 0.5, roughness: 0.4 }));
      lid.position.y = 0.55;
      lid.name = 'lid';
      const shine = glowSprite(0xffd27a, 1.6, 0.6);
      shine.position.y = 0.8;
      g.add(shadowed(box), shadowed(lid), shine);
      addOutline(box, 0.03);
      addOutline(lid, 0.03);
      g.position.set(c.x, 0, c.z);
      g.rotation.y = Math.atan2(-c.x, -c.z);
      const hidden = c.need === 'echo';
      g.visible = !hidden;
      this.root.add(g);
      this.caskets.push({ ...c, mesh: g, opened: false, hidden });
      if (c.need === 'hop') {
        this.rings.push({ gate: -1, cx: c.x, cz: c.z, R: CASKET_HEDGE_R, gapAngle: 0 });
        this.hedgeRing(c.x, c.z, CASKET_HEDGE_R);
      } else if (c.need === 'giant') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = 0.78;
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), std(0x8a8580));
          const p = new THREE.Vector2(c.x + Math.cos(a) * 1.7, c.z + Math.sin(a) * 1.7);
          m.position.set(p.x, r * 0.8, p.y);
          m.rotation.set(i, i * 2, 0);
          addOutline(m, 0.04);
          this.root.add(shadowed(m));
          this.boulders.push({ mesh: m, pos: p, r });
        }
      }
    }
  }

  private clearOfLandmarks(x: number, z: number, margin: number): boolean {
    if (Math.hypot(x, z) < 4.5 + margin) return false;
    if (Math.hypot(x - START.x, z - START.y) < 3) return false;
    for (const [gx, gz] of GATE_POS) if (Math.hypot(x - gx, z - gz) < 6.6 + margin) return false;
    for (const c of CASKETS) if (Math.hypot(x - c.x, z - c.z) < 3.4 + margin) return false;
    if (z < RIVER_Z[1] + 2 + margin && z > RIVER_Z[0] - 1.5 - margin) return false;
    if (Math.abs(x - BRIDGE.x) < 2.5 && z > -17 && z < -12) return false;
    // keep the paths from the tree clear
    for (const [gx, gz] of GATE_POS) {
      const len = Math.hypot(gx, gz);
      const t = (x * gx + z * gz) / (len * len);
      if (t > 0 && t < 1 && Math.hypot(x - gx * t, z - gz * t) < 1.8 + margin) return false;
    }
    return true;
  }

  private buildDecor(): void {
    const rng = mulberry32(42);
    const trunkMat = std(0x8a5a32);
    const leafMats = [std(0x3fa64a), std(0x2f8a40), std(0x63bf4e), std(0x87cc50)];
    const pineMat = std(0x237a4a);
    let trees = 0;
    for (let tries = 0; tries < 500 && trees < 52; tries++) {
      const a = rng() * Math.PI * 2;
      const r = 6 + rng() * 26;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x, z) > ISLAND_R - 1.2 || !this.clearOfLandmarks(x, z, 0.6)) continue;
      const t = new THREE.Group();
      const s = 0.85 + rng() * 0.6;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.22 * s, 1.1 * s, 7), trunkMat);
      trunk.position.y = 0.55 * s;
      t.add(trunk);
      if (rng() < 0.4) {
        for (let k = 0; k < 3; k++) {
          const tier = new THREE.Mesh(new THREE.ConeGeometry((0.95 - k * 0.22) * s, 1.0 * s, 8), pineMat);
          tier.position.y = (1.25 + k * 0.6) * s;
          t.add(tier);
        }
      } else {
        const mat = leafMats[trees % leafMats.length];
        const blobs: [number, number, number, number][] = [
          [0, 1.75, 0, 0.85],
          [0.45, 1.5, 0.2, 0.55],
          [-0.4, 1.55, -0.2, 0.6],
          [0.1, 2.25, -0.1, 0.55],
        ];
        for (const [bx, by, bz, br] of blobs) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry(br * s, 1), mat);
          b.position.set(bx * s, by * s, bz * s);
          t.add(b);
        }
      }
      t.position.set(x, 0, z);
      t.rotation.y = rng() * Math.PI * 2;
      shadowed(t);
      addOutline(t, 0.04);
      this.root.add(t);
      this.trunks.push({ x, z, r: 0.35 * s });
      trees++;
    }
    // bushes and rocks
    const bushMat = std(0x4caf45);
    const rockMat = std(0xa29d94);
    for (let i = 0, placed = 0; i < 300 && placed < 40; i++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * 27;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (this.isWater(x, z) || !this.clearOfLandmarks(x, z, 0)) continue;
      const rock = placed % 3 === 0;
      const m = new THREE.Mesh(rock ? new THREE.DodecahedronGeometry(0.35 + rng() * 0.25, 0) : new THREE.IcosahedronGeometry(0.4 + rng() * 0.2, 1), rock ? rockMat : bushMat);
      m.position.set(x, rock ? 0.15 : 0.25, z);
      m.scale.y = rock ? 0.6 : 0.75;
      m.rotation.y = rng() * 6;
      addOutline(m, 0.035);
      this.root.add(shadowed(m));
      this.trunks.push({ x, z, r: rock ? 0.4 : 0.45 });
      placed++;
    }
    // flowers (no collision)
    const flowerColors = [0xffe36e, 0xff8fb3, 0xffffff, 0xb79cff, 0xff7a5a];
    const stemMat = std(0x3f9a3a);
    const petalMats = flowerColors.map((c) => std(c, { emissive: c, emissiveIntensity: 0.25 }));
    for (let i = 0; i < 220; i++) {
      const a = rng() * Math.PI * 2;
      const r = 2 + rng() * 30;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (this.isWater(x, z) || Math.hypot(x, z) < 3.6) continue;
      const f = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 4), stemMat);
      stem.position.y = 0.14;
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), petalMats[i % petalMats.length]);
      head.position.y = 0.3;
      head.scale.y = 0.6;
      f.add(stem, head);
      f.position.set(x, 0, z);
      this.root.add(f);
    }
    // swaying grass
    const paths = this.pathSegments();
    const grass = buildGrass(9000, () => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (ISLAND_R - 0.6);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (this.isWater(x, z) || Math.hypot(x, z) < 3.5) return null;
      if (Math.abs(x - ISLET.x) < 0.1 && Math.abs(z - ISLET.z) < 0.1) return null;
      for (const [x0, z0, x1, z1] of paths) {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < 1.15) return null;
      }
      for (const [gx, gz] of GATE_POS) if (Math.abs(x - gx) < 1.8 && Math.abs(z - gz) < 1.8) return null;
      return [x, z];
    });
    grass.userData.noOutline = true;
    this.windies.push(grass);
    this.root.add(grass);

    // living things
    const butterflies = buildButterflies(12, ISLAND_R);
    const clouds = buildCloudShadows(7, ISLAND_R);
    this.pollen = buildMotes(160, 0xfffbe0, 0.13, [66, 5, 66]);
    this.fireflies = buildMotes(70, 0xfff27a, 0.42, [62, 2.6, 62]);
    (this.fireflies.material as THREE.PointsMaterial).opacity = 0;
    this.windies.push(butterflies, clouds, this.pollen as unknown as Windy, this.fireflies as unknown as Windy);
    this.root.add(butterflies, clouds, this.pollen, this.fireflies);
  }

  private buildGuide(): void {
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8ff8a, emissive: 0xb6ff5a, emissiveIntensity: 2.2 })
    );
    leaf.scale.set(0.8, 0.22, 1.4);
    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.5), new THREE.MeshBasicMaterial({ color: 0xfffbe0 }));
    const halo = glowSprite(0xd8ff8a, 1.8, 0.9);
    const light = new THREE.PointLight(0xd8ff8a, 6, 6, 1.6);
    this.guide.add(leaf, vein, halo, light);
    for (let i = 0; i < 6; i++) {
      const s = glowSprite(0xfff6b0, 0.25, 0.8);
      this.sparkles.push(s);
      this.root.add(s);
    }
    this.root.add(this.guide);
  }

  private spawnWisps(): void {
    if (this.cleared < 1) return;
    const count = Math.min(10, 3 + this.cleared);
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: 0x1a0d2e, emissive: 0x3a1666, emissiveIntensity: 0.8, flatShading: true }));
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4a7a });
      for (const x of [-0.1, 0.1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), eyeMat);
        e.position.set(x, 0.06, 0.28);
        core.add(e);
      }
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0x6a2aa8, transparent: true, opacity: 0.7, depthWrite: false }));
      aura.scale.set(1.5, 1.5, 1);
      g.add(aura, core);
      const w: Wisp = { mesh: g, pos: new THREE.Vector2(), vel: new THREE.Vector2(), alive: true, respawn: 0, phase: i * 1.7 };
      this.placeWisp(w);
      this.wisps.push(w);
      this.root.add(g);
    }
  }

  private placeWisp(w: Wisp): void {
    for (let tries = 0; tries < 40; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 25;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x - this.pos.x, z - this.pos.y) < 10) continue;
      w.pos.set(x, z);
      break;
    }
    w.alive = true;
    w.mesh.visible = true;
    w.mesh.scale.setScalar(1);
  }

  private scatterPetals(): void {
    const rng = mulberry32(99 + this.cleared);
    for (let tries = 0; tries < 300 && this.petals.length < 18; tries++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * 26;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!this.walkable(x, z) || !this.clearOfLandmarks(x, z, -2)) continue;
      this.dropPetal(x, z);
    }
  }

  private dropPetal(x: number, z: number): void {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 5), std(0xffb3d4, { emissive: 0xff6aa8, emissiveIntensity: 0.9 }));
    addOutline(p, 0.025);
    p.rotation.x = Math.PI;
    g.add(p, glowSprite(0xff9ac8, 0.9, 0.6));
    g.position.set(x, 0.5, z);
    this.root.add(g);
    this.petals.push({ mesh: g, pos: new THREE.Vector2(x, z), taken: false });
  }

  // ───────────── Rules of the ground ─────────────

  private isWater(x: number, z: number): boolean {
    if (z < RIVER_Z[1] && z > RIVER_Z[0] && Math.hypot(x - ISLET.x, z - ISLET.z) > ISLET.r) return true;
    const d = Math.hypot(x - GATE_POS[2][0], z - GATE_POS[2][1]);
    return d > POND_INNER && d < POND_OUTER;
  }

  private walkable(x: number, z: number): boolean {
    if (Math.hypot(x, z) > ISLAND_R) return false;
    if (!this.isWater(x, z)) return true;
    if (this.abilities.has('lightness')) return true;
    if (this.stonesRevealed && this.stones.some((s) => Math.hypot(x - s.pos.x, z - s.pos.y) < 0.66)) return true;
    if (this.duskMix > 0.6 && Math.abs(x - BRIDGE.x) < BRIDGE.halfW && z <= BRIDGE.zFrom + 0.2 && z >= BRIDGE.zTo) return true;
    return false;
  }

  private bodyRadius(): number {
    return this.size === 'tiny' ? 0.18 : this.size === 'giant' ? 0.85 : 0.42;
  }

  private ringIsSolid(ring: Ring): boolean {
    if (ring.gate === 1) return !this.soundOpen;
    return true;
  }

  private ringGap(ring: Ring): [number, number] | undefined {
    if (ring.gate === 4 && this.size === 'tiny') return [ring.gapAngle, CRACK_HALF];
    if (ring.gate === 5 && this.doorOpen) return [ring.gapAngle, DOOR_HALF];
    return undefined;
  }

  private isHedge(ring: Ring): boolean {
    return ring.gate === 3 || ring.gate === -1;
  }

  /** Move from pos towards next, respecting walls, water, trunks and boulders. */
  private resolveMove(next: THREE.Vector2, ignoreWalls = false): void {
    const body = this.bodyRadius();
    const airborne = this.hopT >= 0;
    if (!ignoreWalls) {
      for (const ring of this.rings) {
        if (!this.ringIsSolid(ring)) continue;
        if (this.isHedge(ring) && airborne) continue;
        const prevD = Math.hypot(this.pos.x - ring.cx, this.pos.y - ring.cz);
        const nx = next.x - ring.cx;
        const nz = next.y - ring.cz;
        const nextD = Math.hypot(nx, nz);
        const angle = Math.atan2(nz, nx);
        const fixed = ringBlock(prevD, nextD, angle, ring.R, RING_T, body, this.ringGap(ring));
        if (fixed !== null) {
          next.set(ring.cx + Math.cos(angle) * fixed, ring.cz + Math.sin(angle) * fixed);
          if (ring.gate === 4 && this.size !== 'tiny' && Math.abs(Math.atan2(Math.sin(angle - ring.gapAngle), Math.cos(angle - ring.gapAngle))) < 0.3) {
            this.hintOnce('crack', 'The crack is too narrow for you. Too narrow for a HUMAN, anyway…');
          }
        }
      }
    }
    for (const t of this.trunks) {
      const dx = next.x - t.x;
      const dz = next.y - t.z;
      const d = Math.hypot(dx, dz);
      const min = t.r + body;
      if (d < min && d > 1e-5) next.set(t.x + (dx / d) * min, t.z + (dz / d) * min);
    }
    for (const b of this.boulders) {
      const dx = next.x - b.pos.x;
      const dz = next.y - b.pos.y;
      const d = Math.hypot(dx, dz);
      const min = b.r + body;
      if (d < min && d > 1e-5) {
        if (this.size === 'giant') {
          // a giant shoves boulders aside
          const push = min - d;
          b.pos.x -= (dx / d) * push;
          b.pos.y -= (dz / d) * push;
          b.mesh.position.set(b.pos.x, b.r * 0.8, b.pos.y);
          b.mesh.rotation.x += push;
        } else {
          next.set(b.pos.x + (dx / d) * min, b.pos.y + (dz / d) * min);
          this.hintOnce('boulder', 'Heavy! Far too heavy for a human. For a GIANT, though…');
        }
      }
    }
    if (this.walkable(next.x, next.y)) {
      this.pos.copy(next);
      return;
    }
    // slide along water edges
    if (this.walkable(next.x, this.pos.y)) this.pos.x = next.x;
    else if (this.walkable(this.pos.x, next.y)) this.pos.y = next.y;
    if (this.isWater(next.x, next.y)) this.hintOnce('water', this.waterHint(next));
  }

  private waterHint(at: THREE.Vector2): string {
    const nearPond = Math.hypot(at.x - GATE_POS[2][0], at.y - GATE_POS[2][1]) < POND_OUTER + 1;
    if (nearPond && !this.abilities.has('echo')) return 'Too deep to wade. Maybe there’s another way across, one you can’t see yet.';
    if (nearPond && !this.stonesRevealed) return 'Something is hiding under the water… Press Q to ECHO!';
    if (!nearPond && this.abilities.has('timefold') && !this.dusk) return 'The river’s too wide. Press T. Maybe dusk will help?';
    return 'The river is too deep to wade… for now.';
  }

  private hintsGiven = new Set<string>();
  private hintOnce(key: string, msg: string): void {
    if (this.hintsGiven.has(key)) return;
    this.hintsGiven.add(key);
    this.toast(msg, 3.4);
  }

  // ───────────── Frame ─────────────

  update(dt: number, elapsed: number, input: InputState): void {
    if (!this.frozen && !this.attract) this.updatePlay(dt, input);
    this.animate(dt, elapsed);
    if (this.attract) {
      this.orbitCamera(elapsed);
      return;
    }
    this.updateCamera(dt);
    this.renderHud(false, dt);
    if (++this.mapFrame % 3 === 0) this.drawMap(elapsed);
  }

  private orbitCamera(elapsed: number): void {
    const a = elapsed * 0.06 + 0.6;
    this.camera.position.set(Math.cos(a) * 34, 24, Math.sin(a) * 34);
    this.camera.lookAt(0, 0, -2);
    this.sun.position.set(18, 30, 14);
    this.sun.target.position.set(0, 0, 0);
  }

  /** The round minimap: island, water, paths, gates, the tree, and you. */
  private drawMap(elapsed: number): void {
    const c = this.mapCanvas;
    const g = c.getContext('2d');
    if (!g) return;
    const W = c.width;
    const k = W / 2 / (ISLAND_R + 5);
    const X = (x: number) => W / 2 + x * k;
    const Z = (z: number) => W / 2 + z * k;
    g.clearRect(0, 0, W, W);
    g.fillStyle = '#2a83c9';
    g.fillRect(0, 0, W, W);
    g.fillStyle = '#f3dfa6';
    g.beginPath();
    g.arc(X(0), Z(0), (ISLAND_R + 2) * k, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5fbf48';
    g.beginPath();
    g.arc(X(0), Z(0), ISLAND_R * k, 0, Math.PI * 2);
    g.fill();
    // paths
    g.strokeStyle = '#e0c48a';
    g.lineWidth = 2.2 * k;
    g.lineCap = 'round';
    for (const [x0, z0, x1, z1] of this.pathSegments()) {
      g.beginPath();
      g.moveTo(X(x0), Z(z0));
      g.lineTo(X(x1), Z(z1));
      g.stroke();
    }
    // river (clipped to the island) and pond
    g.save();
    g.beginPath();
    g.arc(X(0), Z(0), (ISLAND_R + 2) * k, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#46b8e8';
    g.fillRect(0, Z(RIVER_Z[0]), W, (RIVER_Z[1] - RIVER_Z[0]) * k);
    g.restore();
    g.fillStyle = '#5fbf48';
    g.beginPath();
    g.arc(X(ISLET.x), Z(ISLET.z), ISLET.r * k, 0, Math.PI * 2);
    g.fill();
    if (this.duskMix > 0.6) {
      g.fillStyle = '#ffc46a';
      g.fillRect(X(BRIDGE.x - BRIDGE.halfW), Z(BRIDGE.zFrom), BRIDGE.halfW * 2 * k, (BRIDGE.zTo - BRIDGE.zFrom) * k);
    }
    g.strokeStyle = '#46b8e8';
    g.lineWidth = (POND_OUTER - POND_INNER) * k;
    g.beginPath();
    g.arc(X(GATE_POS[2][0]), Z(GATE_POS[2][1]), ((POND_OUTER + POND_INNER) / 2) * k, 0, Math.PI * 2);
    g.stroke();
    // the tree
    g.fillStyle = treeBlooms(this.cleared) ? '#ffb6d9' : '#2e7d3e';
    g.beginPath();
    g.arc(X(0), Z(0), 2.4 * k, 0, Math.PI * 2);
    g.fill();
    // gates
    GATE_POS.forEach(([x, z], i) => {
      const st = gateState(i, this.cleared);
      const col = st === 'sealed' ? '#6b6b78' : st === 'cleared' ? '#ff9ac8' : STAGE_CATALOG[i].accentHex;
      g.fillStyle = col;
      g.strokeStyle = '#10142a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(X(x), Z(z), 1.5 * k + 2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (st === 'open') {
        const pulse = (elapsed * 1.2) % 1;
        g.strokeStyle = `rgba(255, 240, 160, ${1 - pulse})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(X(x), Z(z), (1.5 + pulse * 4) * k + 2, 0, Math.PI * 2);
        g.stroke();
      }
    });
    // Ajita: an arrow pointing where he faces
    const px = X(this.pos.x);
    const pz = Z(this.pos.y);
    const ang = Math.atan2(this.facing.y, this.facing.x);
    g.save();
    g.translate(px, pz);
    g.rotate(ang);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#e0601a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(11, 0);
    g.lineTo(-7, 7);
    g.lineTo(-3, 0);
    g.lineTo(-7, -7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  private has(id: AbilityId): boolean {
    return this.abilities.has(id);
  }

  private pressed(input: InputState, id: AbilityId): boolean {
    const info = ABILITIES.find((a) => a.id === id)!;
    const hit = info.codes.some((c) => input.justPressed.has(c));
    if (hit && !this.has(id)) {
      if (this.notYetT <= 0) this.toast(NOT_YET, 2.2);
      this.notYetT = 2.5;
      return false;
    }
    return hit;
  }

  private updatePlay(dt: number, input: InputState): void {
    const k = input.keys;
    this.notYetT -= dt;
    this.idleT += dt;
    this.arcade.grace = Math.max(0, this.arcade.grace - dt);

    // ---- movement ----
    const move = new THREE.Vector2(
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0)
    );
    const speed = this.size === 'tiny' ? 3.6 : this.size === 'giant' ? 5.2 : 5.6;
    if (move.lengthSq() > 0) {
      move.normalize();
      this.facing.lerp(move, Math.min(1, dt * 14)).normalize();
      this.idleT = 0;
    }
    const target = move.multiplyScalar(speed);
    this.vel.lerp(target, Math.min(1, dt * (this.hopT >= 0 ? 2 : 12)));
    if (this.hopT >= 0) {
      this.hopT += dt;
      if (this.hopT > 0.55) {
        this.hopT = -1;
        this.cb.audio.playPulse(180, 0.06, 'triangle');
      }
    }
    this.knock.multiplyScalar(Math.max(0, 1 - dt * 6));
    const next = this.pos.clone().addScaledVector(this.vel, dt).addScaledVector(this.knock, dt);
    this.resolveMove(next);
    this.walkPhase += this.vel.length() * dt * 2.2;

    // ---- the gate / tree in front of you takes SPACE first ----
    const near = this.nearInteractable();
    const spaceUsed = near !== null && input.justPressed.has('Space');
    if (spaceUsed) {
      if (near === 'tree') this.cb.onFinale();
      else this.cb.onEnterGate(near);
      return;
    }

    // ---- powers ----
    if (!spaceUsed && this.pressed(input, 'pulse') && this.pulseCooldown <= 0) this.firePulse();
    this.pulseCooldown -= dt;
    if (this.pressed(input, 'echo') && this.echoT < 0) this.fireEcho();
    if (this.pressed(input, 'hop') && this.hopT < 0) {
      this.hopT = 0;
      this.vel.copy(this.facing).multiplyScalar(Math.max(speed, 6.5));
      this.cb.audio.playPulse(520, 0.08, 'sine');
    }
    if (input.justPressed.has('KeyZ') && this.pressed(input, 'size')) this.setSize(this.size === 'tiny' ? 'normal' : 'tiny');
    if (input.justPressed.has('KeyX') && this.pressed(input, 'size')) this.setSize(this.size === 'giant' ? 'normal' : 'giant');
    if (this.pressed(input, 'blink')) this.fireBlink();
    if (this.pressed(input, 'twin')) this.toggleTwin();
    if (this.pressed(input, 'timefold')) {
      this.dusk = !this.dusk;
      this.cb.audio.playPulse(this.dusk ? 196 : 392, 0.12, 'sine');
      this.toast(this.dusk ? 'DUSK · the bridge of light appears' : 'DAWN', 2);
    }

    this.updateWisps(dt);
    this.updatePetals(dt);
    this.updatePlates();
    this.updateCaskets();
    this.updateGateLines();

    if (this.idleT > 45) {
      this.idleT = 0;
      this.cb.callForAttention();
    }
  }

  private nearInteractable(): number | 'tree' | null {
    if (treeBlooms(this.cleared) && Math.hypot(this.pos.x, this.pos.y) < TREE_R + 1.6) return 'tree';
    for (let i = 0; i < GATE_POS.length; i++) {
      if (gateState(i, this.cleared) === 'sealed') continue;
      if (Math.hypot(this.pos.x - GATE_POS[i][0], this.pos.y - GATE_POS[i][1]) < 2.0) return i;
    }
    return null;
  }

  private firePulse(): void {
    this.pulseT = 0;
    this.pulseCooldown = 0.7;
    this.cb.audio.playPulse(432, 0.16, 'sine');
    const reach = 3.4;
    for (const w of this.wisps) {
      if (!w.alive) continue;
      if (Math.hypot(w.pos.x - this.pos.x, w.pos.y - this.pos.y) < reach) {
        w.alive = false;
        w.respawn = 7;
        this.dropPetal(w.pos.x, w.pos.y);
        this.cb.audio.playPulse(660, 0.08, 'triangle');
      }
    }
    if (!this.soundOpen) {
      const [cx, cz] = GATE_POS[1];
      const d = Math.hypot(this.pos.x - cx, this.pos.y - cz);
      if (Math.abs(d - RING_R[1]) < reach) {
        this.soundOpen = true;
        this.cb.audio.playLockChime(1);
        this.toast('The silence-seal sings… and opens!', 2.6);
      }
    }
  }

  private fireEcho(): void {
    this.echoT = 0;
    this.cb.audio.playPulse(1240, 0.1, 'sine');
    const reach = 10;
    const [px, pz] = GATE_POS[2];
    if (!this.stonesRevealed && Math.hypot(this.pos.x - px, this.pos.y - pz) < POND_OUTER + reach) {
      this.stonesRevealed = true;
      for (const s of this.stones) s.mesh.visible = true;
      this.cb.audio.playLockChime(2);
      this.toast('Ping… ping… ping! Stepping-stones answer from under the water.', 3);
    }
    for (const c of this.caskets) {
      if (c.hidden && Math.hypot(this.pos.x - c.x, this.pos.y - c.z) < reach) {
        c.hidden = false;
        c.mesh.visible = true;
        this.toast('Your echo found something hidden in the grass!', 2.6);
      }
    }
  }

  private setSize(s: 'normal' | 'tiny' | 'giant'): void {
    this.size = s;
    this.cb.audio.playPulse(s === 'tiny' ? 880 : s === 'giant' ? 110 : 330, 0.1, 'sine');
    // Growing next to a wall? Make room (giant pushes you out of walls via the normal move).
    this.resolveMove(this.pos.clone());
  }

  private fireBlink(): void {
    for (const dist of [3.6, 3, 2.4]) {
      const t = this.pos.clone().addScaledVector(this.facing, dist);
      if (!this.walkable(t.x, t.y)) continue;
      this.blinkFlash.position.set(this.pos.x, 1, this.pos.y);
      this.blinkT = 0;
      this.pos.copy(t);
      this.resolveMove(this.pos.clone(), true);
      this.cb.audio.playPulse(740, 0.12, 'sawtooth');
      return;
    }
    this.cb.audio.playErrorThud();
  }

  private toggleTwin(): void {
    if (this.twin) {
      this.root.remove(this.twin.root);
      this.twin.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      this.twin = null;
      this.twinPos = null;
      this.cb.audio.playPulse(300, 0.08, 'sine');
      return;
    }
    this.twin = buildHero(true);
    this.twinPos = this.pos.clone();
    this.twin.root.position.set(this.twinPos.x, 0, this.twinPos.y);
    this.twin.root.rotation.y = Math.atan2(this.facing.x, this.facing.y);
    this.root.add(this.twin.root);
    this.cb.audio.playPulse(600, 0.1, 'sine');
  }

  private updatePlates(): void {
    let pressedCount = 0;
    for (const p of this.plates) {
      const on =
        Math.hypot(this.pos.x - p.pos.x, this.pos.y - p.pos.y) < 0.8 ||
        (this.twinPos !== null && Math.hypot(this.twinPos.x - p.pos.x, this.twinPos.y - p.pos.y) < 0.8);
      (p.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2 : 0.2;
      p.mesh.position.y = on ? 0.02 : 0.06;
      if (on) pressedCount++;
    }
    if (!this.doorOpen && pressedCount === this.plates.length && this.plates.length > 0) {
      this.doorOpen = true;
      if (this.doorMesh) this.doorMesh.visible = false;
      this.cb.audio.playLockChime(3);
      this.toast('Two plates, one moment: the door slides open!', 2.6);
    } else if (!this.doorOpen && pressedCount === 1 && !this.twin) {
      this.hintOnce('plate', 'Click! But the door needs BOTH plates at once…');
    }
  }

  private updateCaskets(): void {
    for (const c of this.caskets) {
      if (c.opened || c.hidden) continue;
      if (Math.hypot(this.pos.x - c.x, this.pos.y - c.z) < 1.1) {
        c.opened = true;
        const lid = c.mesh.getObjectByName('lid');
        if (lid) {
          lid.rotation.x = -1.1;
          lid.position.set(0, 0.7, -0.25);
        }
        collectPetals(this.arcade, 5);
        this.arcade.hearts = MAX_HEARTS;
        this.cb.audio.playLockChime(4);
        this.toast('LOTUS CASKET · +5 petals · hearts full', 2.6);
        if (c.need === 'giant') this.cb.say([CHEST_LINE]);
      }
    }
  }

  private updateGateLines(): void {
    const g = this.cleared;
    if (g >= GATE_COUNT || this.gateLineSaid.has(g)) return;
    const [x, z] = GATE_POS[g];
    if (Math.hypot(this.pos.x - x, this.pos.y - z) < 3) {
      this.gateLineSaid.add(g);
      this.cb.say([GATE_LINES[g]]);
    }
  }

  private updateWisps(dt: number): void {
    const chase = 1.6 + this.cleared * 0.12;
    for (const w of this.wisps) {
      if (!w.alive) {
        w.respawn -= dt;
        const s = Math.max(0, w.mesh.scale.x - dt * 4);
        w.mesh.scale.setScalar(s);
        if (s <= 0) w.mesh.visible = false;
        if (w.respawn <= 0) this.placeWisp(w);
        continue;
      }
      w.phase += dt;
      const to = new THREE.Vector2(this.pos.x - w.pos.x, this.pos.y - w.pos.y);
      const d = to.length();
      const desired =
        d < 7.5
          ? to.normalize().multiplyScalar(chase)
          : new THREE.Vector2(Math.cos(w.phase * 0.4 + w.mesh.id), Math.sin(w.phase * 0.33 + w.mesh.id)).multiplyScalar(0.9);
      w.vel.lerp(desired, Math.min(1, dt * 2));
      w.pos.addScaledVector(w.vel, dt);
      if (Math.hypot(w.pos.x, w.pos.y) > ISLAND_R) w.pos.multiplyScalar(ISLAND_R / Math.hypot(w.pos.x, w.pos.y));
      if (d < 0.55 + this.bodyRadius() && this.hopT < 0) {
        const hit = takeHit(this.arcade);
        if (hit.landed) {
          this.cb.audio.playErrorThud();
          this.knock.copy(to.lengthSq() > 0 ? to.clone().normalize().multiplyScalar(9) : new THREE.Vector2(0, 9));
          if (hit.fainted) {
            this.respawnAtStart();
            this.cb.say([FAINT_LINE]);
          } else if (!this.doubtLineSaid) {
            this.doubtLineSaid = true;
            this.cb.say([DOUBT_TOUCH_LINES[0]]);
          } else {
            this.toast(DOUBT_TOUCH_LINES[1 + Math.floor(Math.random() * 2)], 2);
          }
        }
      }
    }
  }

  private updatePetals(dt: number): void {
    for (const p of this.petals) {
      if (p.taken) continue;
      const d = Math.hypot(this.pos.x - p.pos.x, this.pos.y - p.pos.y);
      if (d < 2.4) p.pos.lerp(this.pos, Math.min(1, dt * 5));
      if (d < 0.7 + this.bodyRadius()) {
        p.taken = true;
        this.root.remove(p.mesh);
        const { healed } = collectPetals(this.arcade, 1);
        this.cb.audio.playPulse(1046 + (this.arcade.petals % 5) * 120, 0.05, 'sine');
        if (healed) this.toast('+1 ♥', 1.4);
      }
    }
    if (this.petals.length > 60) this.petals = this.petals.filter((p) => !p.taken);
  }

  private respawnAtStart(): void {
    this.pos.copy(START);
    this.vel.set(0, 0);
    this.knock.set(0, 0);
    this.facing.set(0.3, 1).normalize(); // turned toward the camera, so you see his face
    this.size = 'normal';
    this.hopT = -1;
  }

  // ───────────── Look ─────────────

  private animate(dt: number, elapsed: number): void {
    // Ajita
    const targetScale = this.size === 'tiny' ? 0.42 : this.size === 'giant' ? 1.9 : 1;
    this.scaleNow += (targetScale - this.scaleNow) * Math.min(1, dt * 10);
    const hopY = this.hopT >= 0 ? Math.sin((this.hopT / 0.55) * Math.PI) * 1.3 : 0;
    const moving = this.vel.length() > 0.4;
    const bob = moving ? Math.abs(Math.sin(this.walkPhase * 2)) * 0.08 : Math.sin(elapsed * 2) * 0.015;
    this.hero.root.position.set(this.pos.x, hopY + bob * this.scaleNow, this.pos.y);
    this.hero.root.scale.setScalar(this.scaleNow * HERO_LOOK);
    this.hero.root.rotation.y = Math.atan2(this.facing.x, this.facing.y);
    const swing = moving ? Math.sin(this.walkPhase * 2) * 0.5 : 0;
    this.hero.feet[0].position.z = 0.04 + swing * 0.25;
    this.hero.feet[1].position.z = 0.04 - swing * 0.25;
    this.hero.arms[0].rotation.x = -swing * 0.8;
    this.hero.arms[1].rotation.x = swing * 0.8;
    this.hero.body.visible = this.arcade.grace <= 0 || Math.floor(elapsed * 14) % 2 === 0;
    if (this.twin) this.twin.body.position.y = Math.sin(elapsed * 2.4) * 0.03;

    // power effects
    if (this.pulseT >= 0) {
      this.pulseT += dt;
      const t = this.pulseT / 0.4;
      this.pulseRing.position.set(this.pos.x, 0.2, this.pos.y);
      this.pulseRing.scale.setScalar(0.3 + t * 3.4);
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      if (t >= 1) this.pulseT = -1;
    }
    if (this.echoT >= 0) {
      this.echoT += dt;
      const t = this.echoT / 1.1;
      this.echoRing.position.set(this.pos.x, 0.15, this.pos.y);
      this.echoRing.scale.setScalar(0.5 + t * 10);
      (this.echoRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - t));
      if (t >= 1) this.echoT = -1;
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      this.blinkFlash.material.opacity = Math.max(0, 1 - this.blinkT * 3);
      if (this.blinkT > 0.4) this.blinkT = -1;
    }

    // dawn ↔ dusk
    this.duskMix += ((this.dusk ? 1 : 0) - this.duskMix) * Math.min(1, dt * 2.5);
    const m = this.duskMix;
    const bg = SKY.dawn.bg.clone().lerp(SKY.dusk.bg, m);
    (this.scene.background as THREE.Color).copy(bg);
    if (this.scene.fog) this.scene.fog.color.copy(bg);
    this.hemi.color.copy(SKY.dawn.hemiSky).lerp(SKY.dusk.hemiSky, m);
    this.hemi.groundColor.copy(SKY.dawn.hemiGround).lerp(SKY.dusk.hemiGround, m);
    this.hemi.intensity = THREE.MathUtils.lerp(SKY.dawn.hemi, SKY.dusk.hemi, m);
    this.sun.color.copy(SKY.dawn.sun).lerp(SKY.dusk.sun, m);
    this.sun.intensity = THREE.MathUtils.lerp(SKY.dawn.sunI, SKY.dusk.sunI, m);
    this.bridge.visible = m > 0.05;
    (this.bridge.material as THREE.MeshStandardMaterial).opacity = m * 0.9;

    // water, grass, portals, little living things
    for (const w of this.windies) w.update(elapsed, m);
    (this.fireflies.material as THREE.PointsMaterial).opacity = m * 0.95;
    (this.pollen.material as THREE.PointsMaterial).opacity = (1 - m) * 0.55;
    this.lamps.forEach((l, i) => (l.material.opacity = 0.65 + Math.sin(elapsed * 9 + i * 2.1) * 0.15 + m * 0.3));
    this.crystals.forEach((c, i) => {
      c.rotation.y = elapsed * 1.2 + i;
      c.position.y = 4.95 + Math.sin(elapsed * 2 + i) * 0.12;
    });
    for (const g of this.gateMotes) g.motes.visible = gateState(g.gate, this.cleared) !== 'sealed';
    const blob = this.hero.root.getObjectByName('blob');
    if (blob) {
      blob.position.y = -this.hero.root.position.y / (this.scaleNow * HERO_LOOK) + 0.03;
      blob.scale.setScalar(1 - Math.min(0.5, this.hero.root.position.y * 0.3));
    }
    for (const s of this.stones) {
      const mat = s.mesh.material as THREE.MeshToonMaterial;
      mat.opacity = Math.min(1, mat.opacity + dt * 1.5);
      mat.emissiveIntensity = 0.4 + Math.sin(elapsed * 3 + s.pos.x) * 0.3;
    }

    // barriers
    if (this.soundWall && this.sealMat) {
      if (this.soundOpen) {
        this.sealMat.fade = Math.max(0, this.sealMat.fade - dt * 0.8);
        if (this.sealMat.fade <= 0) this.soundWall.visible = false;
        this.soundWall.scale.y = 1 + (1 - this.sealMat.fade) * 1.5;
      }
    }

    // gates
    this.gates.forEach((g, i) => {
      const state = gateState(i, this.cleared);
      if (state === 'open') {
        (g.beam.material as THREE.MeshBasicMaterial).opacity = 0.1 + Math.sin(elapsed * 2) * 0.04;
      }
      g.lotus.rotation.y = elapsed * 0.8;
    });
    this.blossoms.rotation.y = Math.sin(elapsed * 0.3) * 0.02;
    if (treeBlooms(this.cleared)) this.treeGlow.material.opacity = 0.45 + Math.sin(elapsed * 1.5) * 0.15;

    // wisps & petals
    for (const w of this.wisps) {
      if (!w.mesh.visible) continue;
      w.mesh.position.set(w.pos.x, 0.9 + Math.sin(w.phase * 3) * 0.2, w.pos.y);
      w.mesh.rotation.y = Math.atan2(this.pos.x - w.pos.x, this.pos.y - w.pos.y);
    }
    for (const p of this.petals) {
      if (p.taken) continue;
      p.mesh.position.set(p.pos.x, 0.5 + Math.sin(elapsed * 2.5 + p.pos.x) * 0.12, p.pos.y);
      p.mesh.rotation.y = elapsed * 2;
    }
    for (const c of this.caskets) {
      if (!c.opened) c.mesh.children[2].scale.setScalar(1.4 + Math.sin(elapsed * 3 + c.x) * 0.25);
    }

    this.animateGuide(dt, elapsed);
  }

  private animateGuide(dt: number, elapsed: number): void {
    const s = this.scaleNow;
    let target: THREE.Vector3;
    if (this.guideTarget && this.guideTargetT > 0) {
      this.guideTargetT -= dt;
      target = this.guideTarget.clone().add(new THREE.Vector3(Math.cos(elapsed * 4) * 0.6, Math.sin(elapsed * 5) * 0.25, Math.sin(elapsed * 4) * 0.6));
      if (this.guideTargetT <= 0) this.guideTarget = null;
    } else {
      // flit around Ajita's shoulder
      const a = elapsed * 1.6;
      target = new THREE.Vector3(
        this.pos.x + Math.cos(a) * 0.9 * s + this.facing.y * 0.3,
        1.6 * s + 0.5 + Math.sin(elapsed * 3.1) * 0.2,
        this.pos.y + Math.sin(a) * 0.7 * s
      );
    }
    const speed = this.guideTarget ? 3.2 : 6;
    this.guidePos.lerp(target, Math.min(1, dt * speed));
    this.guide.position.copy(this.guidePos);
    this.guide.rotation.y = elapsed * 2.2;
    this.guide.rotation.z = Math.sin(elapsed * 6) * 0.4;
    this.sparkles.forEach((sp, i) => {
      const t = elapsed * 3 + i * 1.05;
      sp.position.set(this.guidePos.x + Math.cos(t) * 0.35, this.guidePos.y + Math.sin(t * 1.3) * 0.25 - 0.1, this.guidePos.z + Math.sin(t) * 0.35);
      sp.material.opacity = 0.4 + Math.sin(t * 2) * 0.35;
    });
  }

  private camTarget = new THREE.Vector3();
  private updateCamera(dt: number): void {
    const zoom = this.size === 'giant' ? 1.3 : this.size === 'tiny' ? 0.75 : 1;
    const look = new THREE.Vector3(this.pos.x, 0.6, this.pos.y - 1.2);
    this.camTarget.lerp(look, Math.min(1, dt * 6));
    const want = this.camTarget.clone().add(new THREE.Vector3(0, 11.5 * zoom, 9.2 * zoom));
    this.camera.position.lerp(want, Math.min(1, dt * 5));
    this.camera.lookAt(this.camTarget);
    this.sun.position.set(this.pos.x + 18, 30, this.pos.y + 14);
    this.sun.target.position.set(this.pos.x, 0, this.pos.y);
  }

  private snapCamera(): void {
    this.camTarget.set(this.pos.x, 0.6, this.pos.y - 1.2);
    this.camera.position.copy(this.camTarget).add(new THREE.Vector3(0, 11.5, 9.2));
    this.camera.lookAt(this.camTarget);
  }

  // ───────────── HUD ─────────────

  toast(msg: string, seconds = 2.4): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    this.toastT = seconds;
  }

  private renderHud(force: boolean, dt: number): void {
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastEl.classList.add('hidden');
    }
    const near = this.nearInteractable();
    let prompt = '';
    if (near === 'tree') prompt = '<kbd>SPACE</kbd> SIT BENEATH THE NĀGA TREE';
    else if (near !== null) {
      const meta = STAGE_CATALOG[near];
      const again = gateState(near, this.cleared) === 'cleared' ? ' AGAIN' : '';
      prompt = `<kbd>SPACE</kbd> ENTER ${meta.dimTag}${again} · ${meta.title}`;
    }
    const hearts = String(this.arcade.hearts);
    const ab = ABILITIES.map((a) => `${a.id}:${this.has(a.id) ? 1 : 0}`).join(',') + `|${this.size}|${this.dusk}|${this.twin ? 1 : 0}`;
    const key = `${hearts}|${this.arcade.petals}|${prompt}|${ab}`;
    if (!force && key === this.lastHud) return;
    this.lastHud = key;
    if (this.heartsShown !== this.arcade.hearts) {
      const gained = this.heartsShown >= 0 && this.arcade.hearts > this.heartsShown;
      this.heartsShown = this.arcade.hearts;
      this.heartsEl.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => heartSvg(i < this.arcade.hearts, gained && i === this.arcade.hearts - 1)).join('');
    }
    this.petalsEl.textContent = String(this.arcade.petals);
    this.promptEl.innerHTML = prompt;
    this.promptEl.classList.toggle('hidden', !prompt);
    this.abilitiesEl.innerHTML = ABILITIES.map((a) => {
      const got = this.has(a.id);
      const on = (a.id === 'size' && this.size !== 'normal') || (a.id === 'timefold' && this.dusk) || (a.id === 'twin' && !!this.twin);
      return `<div class="ow-slot${got ? '' : ' locked'}${on ? ' active' : ''}" title="${got ? `${a.name}: ${a.what}` : 'Not found yet'}">
        ${got ? ABILITY_ICONS[a.id] : '<span class="ow-slot-q">?</span>'}
        <span class="ow-slot-key">${a.key || 'ALWAYS'}</span></div>`;
    }).join('');
  }

  dispose(): void {
    this.hud.classList.add('hidden');
    this.toastEl.classList.add('hidden');
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) {
        const map = (mat as THREE.SpriteMaterial).map;
        if (map && map !== glowTexture) map.dispose();
        mat.dispose();
      }
    });
    this.scene.background = this.prevBackground;
    this.scene.fog = this.prevFog;
    this.camera.fov = this.prevFov;
    this.camera.updateProjectionMatrix();
  }
}
