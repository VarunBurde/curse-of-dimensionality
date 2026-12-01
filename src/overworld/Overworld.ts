import * as THREE from 'three';
import { InputState, STAGE_CATALOG } from '../core/types';
import { SiddhiKit } from '../siddhi/SiddhiKit';
import type { AudioHooks, FoldStop, PowerKeys, SiddhiBody, SiddhiWorld } from '../siddhi/SiddhiWorld';

export type { AudioHooks };
import { GATE_NAMES, GATE_STAGES } from './OverworldRules';

/** Each gate's look: its name, and the colour of the first world behind it. */
const GATES = GATE_NAMES.map((n, i) => ({ ...n, accentHex: STAGE_CATALOG[GATE_STAGES[i][0]].accentHex }));
import { getBrowserStorage } from '../core/ProgressStore';
import {
  ABILITIES,
  AbilityId,
  abilityInfo,
  ArcadeState,
  GATE_COUNT,
  abilitiesFor,
  collectPetals,
  gateState,
  newArcadeState,
  TWELFTH,
  dimLabel,
  nextFold,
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
import { BOONS, BoonId, GUARD_HINTS, SHRINES, ShrineGuard, TEMPLES, TRADITION_COLOR, VILLAGERS, Villager, boonInfo, boonsFrom, cooldown, isSolved, kaivalyaReady } from './Villagers';
import { CHEST_LINE, DOUBT_TOUCH_LINES, FAINT_LINE, GATE_LINES, ICE_HINT, MEMORY_STONES, NOT_YET, SAINT_STONES, TWELFTH_LINES } from './GuideScript';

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
/** The whole map is laid out at this scale: distances between landmarks, not the landmarks themselves. */
const S = 2.6;
/** Stones, saints, villagers and the ice casket were placed on the map as drawn at scale 1.9; L scales them with it. */
const L = S / 1.9;
const ISLAND_R = 33 * S;
const START = new THREE.Vector2(0, 5);
/** Turned toward the camera, so you see his face. */
const START_FACING = new THREE.Vector2(0.3, 1).normalize();
const TREE_R = 1.3;
const ISLET = { x: -4 * S, z: -21.5 * S, r: 1.8 };
const RIVER_Z: [number, number] = [ISLET.z - 4.5, ISLET.z + 4.5]; // [north edge, south edge]
const BRIDGE = { x: ISLET.x, halfW: 0.8, zFrom: RIVER_Z[1] + 0.1, zTo: ISLET.z + 1.5 };
const POND_INNER = 1.6;
const POND_OUTER = 4.6;

const GATE_POS: [number, number][] = [
  [8 * S, 8 * S],
  [16 * S, 0],
  [13 * S, -11 * S],
  [-8 * S, 11 * S],
  [-18 * S, 1 * S],
  [-13 * S, -10 * S],
  [ISLET.x, ISLET.z],
  [6 * S, -30 * S],
];
const RING_R = [0, 3.2, 0, 3.2, 3.4, 3.2, 0, 0];
const RING_T = 0.32;
/** Ajita is drawn a little larger than his collision body, so he reads well from above. */
const HERO_LOOK = 1.3;
/** How far in front of each gate you step out after a shrine: always outside its barrier, on dry land. */
const EXIT_DIST = [2.4, 4.5, POND_OUTER + 1, 4.5, 4.7, 4.5, 5.4, 2.4];
const CRACK_HALF = 0.09;
const DOOR_HALF = 0.3;

type CasketNeed = 'hop' | 'giant' | 'echo' | 'lightness' | 'tummo';
const CASKETS: { x: number; z: number; need: CasketNeed }[] = [
  { x: 24 * S, z: 12 * S, need: 'hop' },
  { x: -24 * S, z: 14 * S, need: 'giant' },
  { x: -27 * S, z: -6 * S, need: 'echo' },
  { x: -14 * S, z: -28 * S, need: 'lightness' },
  { x: -33 * L, z: 45 * L, need: 'tummo' }, // ringed with ice
];
/** One stone per saint, in SAINT_STONES order. */
const SAINT_POS: [number, number][] = [
  [-10 * L, -22 * L], // Ramaṇa
  [-25 * L, 45 * L], // Milarepa, beside the ice casket
  [50 * L, 5 * L], // Shirdi Sai Baba
  [-55 * L, 5 * L], // Giri Bala
  [32 * L, 46 * L], // Pranabananda
  [50 * L, -25 * L], // the Buddha
  [30 * L, -50 * L], // Trailaṅga, across the river
  [-38 * L, -30 * L], // Bhaduri
  [12 * L, -28 * L], // Gandha Bābā
  [-12 * L, -55 * L], // the Tibetan yogis
  [-10 * L, 57 * L], // Neem Karoli Bābā, near the twelfth gate
];
/** The secret twelfth gate on the south shore: it appears when the tree flowers. */
const TWELFTH_POS: [number, number] = [8 * L, 54 * L];
const ICE_R = 1.6;
const ISLAND_MEMORY_KEY = 'cod.islandMemory';
/** Standing stones that remember the worlds; Patra reads each one the first time you come close. */
const MEMORY_POS: [number, number][] = [
  [0 * L, 26 * L], // 0D's stone is the first you meet, just south of the tree
  [42 * L, -14 * L],
  [40 * L, -28 * L],
  [-2 * L, 44 * L],
  [-46 * L, 34 * L],
  [-48 * L, -30 * L],
  [-32 * L, -49 * L], // the Law-Fold's and the Breath's stones wait across the river
  [24 * L, -54 * L],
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
  /** Seconds left of Mauna's stillness. */
  still: number;
  /** Seconds left as a friend (Vaśitā): it hunts the other doubts. */
  ally: number;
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
  /** Shrine and casket rings: what they are made of, their meshes, and whether they've been opened. */
  kind?: 'ice' | 'hedge' | 'stone';
  meshes?: THREE.Object3D[];
  open?: boolean;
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
  ward: ICON('<circle cx="16" cy="16" r="12" stroke="#ffe08a" stroke-dasharray="4 3"/><text x="16" y="21" text-anchor="middle" font-size="13" fill="#ffe08a" stroke="none">ॐ</text>'),
  dash: ICON('<path d="M3 16h20" stroke="#67f5d8"/><path d="M19 9l8 7-8 7" stroke="#67f5d8"/><path d="M4 10h7M4 22h7" stroke="#67f5d8" opacity=".5"/>'),
  fold: ICON('<path d="M5 6h11v20H5z" stroke="#f5c451"/><path d="M16 6l11 4v20l-11-4" stroke="#f5c451" opacity=".6"/><circle cx="10" cy="12" r="2" fill="#f5c451" stroke="none"/><circle cx="22" cy="22" r="2" fill="#f5c451" stroke="none"/>'),
  farsight: ICON('<path d="M3 16c4-7 9-10 13-10s9 3 13 10c-4 7-9 10-13 10S7 23 3 16z" stroke="#8fb6ff"/><circle cx="16" cy="16" r="4.5" fill="#8fb6ff" stroke="none"/>'),
  rewind: ICON('<path d="M7 9a11 11 0 1 1-2 9" stroke="#ffb800"/><path d="M3 4v6h6" stroke="#ffb800"/><path d="M16 10v6l4 3" stroke="#ffb800"/>'),
  leap: ICON('<path d="M4 26 C10 2 22 2 28 26" stroke="#5fc4ff" stroke-dasharray="3 3"/><path d="M14 18l2-4 2 4" stroke="#5fc4ff"/>'),
  seeall: ICON('<circle cx="16" cy="16" r="12" stroke="#d9b3ff"/><circle cx="16" cy="16" r="5" stroke="#d9b3ff"/><circle cx="16" cy="16" r="1.6" fill="#d9b3ff" stroke="none"/><path d="M16 1v6M16 25v6M1 16h6M25 16h6" stroke="#d9b3ff"/>'),
  petalwind: ICON('<path d="M4 12c6-4 12 4 20 0M4 20c6-4 12 4 20 0" stroke="#ffa8cf"/><path d="M26 8c2 3 2 5 0 7-2-2-2-4 0-7z" fill="#ffa8cf" stroke="none"/>'),
  mauna: ICON('<path d="M8 16h16" stroke="#ffe08a"/><circle cx="16" cy="16" r="12" stroke="#ffe08a" opacity=".5"/>'),
  tummo: ICON('<path d="M16 4c5 6 7 10 7 14a7 7 0 0 1-14 0c0-3 2-5 3-7 1 3 2 4 4 4-1-4-1-7 0-11z" fill="#ff8a3a" stroke="#ffb15a"/>'),
  kamarupa: ICON('<circle cx="12" cy="18" r="7" fill="#4caf45" stroke="#7fe07a"/><circle cx="21" cy="15" r="6" fill="#4caf45" stroke="#7fe07a"/><path d="M16 26v4" stroke="#8a5a32"/>'),
  anurmi: ICON('<path d="M4 22l6-6 5 4 8-10 5 4" stroke="#10b981"/><circle cx="26" cy="8" r="3" fill="#10b981" stroke="none"/>'),
  bilocate: ICON('<circle cx="8" cy="10" r="3.5" stroke="#8fb6ff"/><circle cx="24" cy="10" r="3.5" stroke="#8fb6ff"/><path d="M8 18c4 6 12 6 16 0" stroke="#8fb6ff"/><path d="M22 16l2 2 2-3M10 16l-2 2-2-3" stroke="#8fb6ff"/>'),
  recall: ICON('<path d="M16 4a12 12 0 1 0 12 12" stroke="#ffb800"/><path d="M16 9a7 7 0 1 0 7 7" stroke="#ffb800" opacity=".7"/><circle cx="16" cy="16" r="2" fill="#ffb800" stroke="none"/>'),
  dive: ICON('<path d="M3 14h26" stroke="#c9a46a"/><path d="M16 4v18M11 17l5 5 5-5" stroke="#5fc4ff"/><path d="M5 20h22M7 26h18" stroke="#c9a46a" opacity=".6"/>'),
  rainbow: ICON('<path d="M4 24a12 12 0 0 1 24 0" stroke="#ff6a6a"/><path d="M8 24a8 8 0 0 1 16 0" stroke="#ffd23a"/><path d="M12 24a4 4 0 0 1 8 0" stroke="#5fc4ff"/>'),
  touch: ICON('<path d="M10 28V14a2 2 0 0 1 4 0v6-9a2 2 0 0 1 4 0v9-7a2 2 0 0 1 4 0v11c0 4-3 6-7 6h-1c-3 0-5-2-6-4l-3-5a2 2 0 0 1 3-2l2 2" stroke="#fff6e0"/>'),
  samadhi: ICON('<circle cx="16" cy="7" r="3" stroke="#fff6e0"/><path d="M6 26c3-2 6-3 10-3s7 1 10 3M10 22l6-9 6 9" stroke="#fff6e0"/>'),
  lightness: ICON('<path d="M3 20c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff"/><path d="M3 26c3-3 5-3 8 0s5 3 8 0 5-3 8 0" stroke="#5fc4ff" opacity=".6"/><path d="M16 4c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#bfe8ff" stroke="#bfe8ff"/>'),
};

/** A villager: a simple robed figure with a head and a little headscarf. */
function buildVillagerFigure(robe: number, skin: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 0.95, 12), std(robe));
  body.position.y = 0.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), std(skin));
  head.position.y = 1.2;
  const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(robe));
  scarf.position.y = 1.24;
  g.add(body, head, scarf);
  addOutline(g, 0.03);
  return shadowed(g);
}

/** A little four-legged animal (the deer, the calf). */
function buildAnimal(color: number, size: number): THREE.Group {
  const g = new THREE.Group();
  const mat = std(color);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.6, 4, 10), mat);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat);
  head.position.set(0.55, 1.0, 0);
  g.add(body, head);
  for (const [x, z] of [[0.3, 0.15], [0.3, -0.15], [-0.3, 0.15], [-0.3, -0.15]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), mat);
    leg.position.set(x, 0.28, z);
    g.add(leg);
  }
  g.scale.setScalar(size);
  addOutline(g, 0.03);
  return shadowed(g);
}

export class Overworld {
  readonly realisticOutput = true;
  private root = new THREE.Group();
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private prevBackground: THREE.Color | THREE.Texture | null = null;
  private prevFog: THREE.Fog | THREE.FogExp2 | null = null;
  private prevFov = 55;

  private cleared = 0;
  /** Ajita's body and powers (created on enter). */
  private kit!: SiddhiKit;
  private get abilities(): Set<AbilityId> {
    return this.kit.abilities;
  }
  private set abilities(a: Set<AbilityId>) {
    this.kit.abilities = a;
  }
  private get boons(): Set<BoonId> {
    return this.kit.boons;
  }
  private set boons(b: Set<BoonId>) {
    this.kit.boons = b;
  }
  /** This frame's input, for the power keys the kit reads. */
  private input!: InputState;
  private arcade: ArcadeState = newArcadeState();

  // ---- Ajita ----
  private hero = buildHero();
  private scaleNow = 1;

  // ---- powers ----
  private pulseRing: THREE.Mesh;
  private pulseT = -1;
  private pulseCooldown = 0;
  private echoRing: THREE.Mesh;
  private echoT = -1;
  private blinkFlash: THREE.Sprite;
  private blinkT = -1;
  private twin: ReturnType<typeof buildHero> | null = null;
  private duskMix = 0;
  private wardCooldown = 0;
  private wardGlow: THREE.Sprite;
  private dashCooldown = 0;
  /** Page Fold: where the last fold landed (-1 = the tree). */
  private foldAt = -1;
  private zoomNow = 1;
  private trailT = 0;
  private memories: { id: string; pos: THREE.Vector2; glow: THREE.Sprite; color: string; lines: string[]; ready: () => boolean }[] = [];
  private maunaCooldown = 0;
  // ---- villagers, shrines and the boons they give ----
  private villagers: { v: Villager; group: THREE.Group; label: THREE.Sprite; pos: THREE.Vector2; prop: THREE.Object3D | null; revealed: boolean }[] = [];
  private nearVillager: string | null = null;
  private shrines: { boon: BoonId; guard: ShrineGuard; pos: THREE.Vector2; group: THREE.Group; revealed: boolean }[] = [];
  /** Powers pressed this frame (villagers watch for them). */
  private used = new Set<AbilityId>();
  private usedFrom = new THREE.Vector2();
  /** Codes "pressed" by clicking a power or the selected-power click. */
  private injected = new Set<string>();
  private injectedNext = new Set<string>();
  private selected = 0;
  private wishCooldown = 0;
  private allyCooldown = 0;
  private swapCooldown = 0;
  private videhaCooldown = 0;
  private dreamCooldown = 0;
  private flyCooldown = 0;
  private stopNext = false;
  private foldSpot = 0;
  private glow: THREE.Sprite;
  private healT = 0;
  private rizqT = 0;
  private barakaT = 0;
  private fireCooldown = 0;
  private tayyCooldown = 0;
  private refilled = new Map<object, number>();
  private temples: { id: string; pos: THREE.Vector2; lines: string[] }[] = [];
  private listeners: [EventTarget, string, EventListener][] = [];
  private bush: THREE.Group;
  private diveCooldown = 0;
  private stillT = 0;
  private rainbowGlow: THREE.Sprite;
  private twelfthGate: THREE.Group | null = null;
  /** Saved in the browser: the twelfth gate walked, and which stones have spoken. */
  private static twelfthWalked = false;
  private static memorySaid = new Set<string>();
  private static helped = new Set<string>();
  private static shrinesFound = new Set<string>();
  private static memoryLoaded = false;

  /** Read the island's memory from the browser once (a fresh or private browser starts empty). */
  private static loadMemory(): void {
    if (Overworld.memoryLoaded) return;
    Overworld.memoryLoaded = true;
    try {
      const raw = getBrowserStorage()?.getItem(ISLAND_MEMORY_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as { twelfth?: unknown; stones?: unknown; helped?: unknown; shrines?: unknown };
      Overworld.twelfthWalked = data.twelfth === true;
      const load = (list: unknown, into: Set<string>) => {
        if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') into.add(id);
      };
      load(data.stones, Overworld.memorySaid);
      load(data.helped, Overworld.helped);
      load(data.shrines, Overworld.shrinesFound);
    } catch {
      // unreadable memory: start fresh
    }
  }

  private static saveMemory(): void {
    try {
      getBrowserStorage()?.setItem(ISLAND_MEMORY_KEY, JSON.stringify({
          twelfth: Overworld.twelfthWalked,
          stones: [...Overworld.memorySaid],
          helped: [...Overworld.helped],
          shrines: [...Overworld.shrinesFound],
        }));
    } catch {
      // storage full or blocked: keep playing, it just won't be remembered
    }
  }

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
  private boonsEl = document.getElementById('ow-boons')!;
  private selectedEl = document.getElementById('ow-selected')!;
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
    this.wardGlow = glowSprite(0xffe08a, 4.2, 0);
    this.rainbowGlow = glowSprite(0xffffff, 6, 0);
    this.glow = glowSprite(0xfff1b0, 5, 0);
    this.bush = new THREE.Group();
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), std(0x4caf45));
    leaves.scale.y = 0.8;
    leaves.position.y = 0.45;
    addOutline(leaves, 0.035);
    this.bush.add(leaves);
    this.bush.visible = false;
  }

  /** The finale asks: did Ajita walk the twelfth direction first? */
  static walkedTwelfth(): boolean {
    Overworld.loadMemory();
    return Overworld.twelfthWalked;
  }

  /** Build the island for a player who has cleared `cleared` shrines. */
  enter(cleared: number, fromGate: number | null = null, attract = false): void {
    this.attract = attract;
    this.cleared = Math.max(0, Math.min(GATE_COUNT, cleared));
    Overworld.loadMemory();
    this.kit = new SiddhiKit(this.root, this.cb.audio, (msg, s) => this.toast(msg, s), this.world);
    this.abilities = abilitiesFor(this.cleared, Overworld.twelfthWalked);
    this.boons = boonsFrom(Overworld.helped, Overworld.shrinesFound);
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
    this.buildMemories();
    this.buildVillagers();
    this.buildTemples();
    this.buildShrines();
    this.buildTwelfthGate();
    this.buildDecor();
    this.buildGuide();
    this.spawnWisps();
    this.scatterPetals();

    this.root.add(this.hero.root, this.pulseRing, this.echoRing, this.blinkFlash, this.wardGlow, this.rainbowGlow, this.bush, this.glow);
    this.scene.add(this.root);
    this.respawnAtStart();
    if (fromGate !== null && GATE_POS[fromGate]) {
      // Step out of the shrine you just left, facing the tree
      this.kit.body.pos.copy(this.gateExit(fromGate));
      this.kit.body.facing.set(-GATE_POS[fromGate][0], -GATE_POS[fromGate][1]).normalize();
      this.foldAt = fromGate;
    }
    this.guidePos.set(this.kit.body.pos.x + 1, 2, this.kit.body.pos.y);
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
    if (!attract) this.listenForPicks();
  }

  // ───────────── Picking powers: click a slot, or choose with the wheel / , . and left-click ─────────────

  private listen(target: EventTarget, type: string, fn: EventListener): void {
    target.addEventListener(type, fn);
    this.listeners.push([target, type, fn]);
  }

  private listenForPicks(): void {
    this.listen(document.getElementById('ow-hud')!, 'click', (e) => {
      const slot = (e.target as HTMLElement).closest('[data-power]') as HTMLElement | null;
      if (!slot || this.frozen) return;
      const id = slot.dataset.power!;
      const list = this.pickList();
      if (list.includes(id)) this.selected = list.indexOf(id);
      this.usePick(id);
      this.lastHud = '';
    });
    this.listen(window, 'wheel', (e) => {
      if (this.frozen) return;
      this.cyclePick((e as WheelEvent).deltaY > 0 ? 1 : -1);
    });
    const canvas = document.getElementById('game-canvas');
    if (canvas)
      this.listen(canvas, 'pointerdown', (e) => {
        if (this.frozen || (e as PointerEvent).button !== 0) return;
        const id = this.pickList()[this.selected];
        if (id) this.usePick(id);
      });
  }

  /** Powers you can press, in HUD order: abilities with a key, then boons with a key ('b:' prefix). */
  private pickList(): string[] {
    return [
      ...ABILITIES.filter((a) => a.codes.length && this.has(a.id)).map((a) => a.id as string),
      ...BOONS.filter((b) => b.codes.length && this.boons.has(b.id)).map((b) => `b:${b.id}`),
    ];
  }

  private cyclePick(step: number): void {
    const n = this.pickList().length;
    if (!n) return;
    this.selected = (((this.selected + step) % n) + n) % n;
    this.lastHud = '';
  }

  /** Use a power as if its key had been pressed (next frame). */
  private usePick(id: string): void {
    if (id.startsWith('b:')) {
      const b = boonInfo(id.slice(2) as BoonId);
      if (!b.codes.length) this.toast(`${b.name}: ${b.what}`, 3);
      else this.injectedNext.add(b.codes[0]);
      return;
    }
    const a = abilityInfo(id as AbilityId);
    if (!a.codes.length) {
      this.toast(`${a.name}: ${a.what}`, 3);
      return;
    }
    // Tiny / Giant cycles normal → tiny → giant → normal
    if (a.id === 'size') this.injectedNext.add(this.kit.body.size === 'normal' ? 'KeyZ' : 'KeyX');
    else this.injectedNext.add(a.codes[0]);
  }

  private hit(input: InputState, code: string): boolean {
    return input.justPressed.has(code) || this.injected.has(code);
  }

  /** A boon's key was pressed (and you hold it). */
  private boonPressed(input: InputState, id: BoonId): boolean {
    return this.boons.has(id) && boonInfo(id).codes.some((c) => this.hit(input, c));
  }

  /** Where you step out in front of a gate: always outside its barrier, on dry land, facing the tree. */
  private gateExit(gate: number): THREE.Vector2 {
    const [gx, gz] = GATE_POS[gate];
    const out = new THREE.Vector2(-gx, -gz).normalize();
    return new THREE.Vector2(gx + out.x * EXIT_DIST[gate], gz + out.y * EXIT_DIST[gate]);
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
      x: +this.kit.body.pos.x.toFixed(2),
      z: +this.kit.body.pos.y.toFixed(2),
      cleared: this.cleared,
      abilities: [...this.abilities],
      size: this.kit.body.size,
      dusk: this.kit.body.dusk,
      twin: !!this.twin,
      hearts: this.arcade.hearts,
      petals: this.arcade.petals,
      soundOpen: this.soundOpen,
      doorOpen: this.doorOpen,
      stonesRevealed: this.stonesRevealed,
      near: this.nearInteractable(),
      sitting: this.kit.body.sitting,
      twelfth: Overworld.twelfthWalked,
      wisps: this.wisps.filter((w) => w.alive).map((w) => [+w.pos.x.toFixed(2), +w.pos.y.toFixed(2)]),
      boons: [...this.boons],
      villagers: this.villagers.map((v) => ({ id: v.v.id, x: +v.pos.x.toFixed(1), z: +v.pos.y.toFixed(1), visible: v.group.visible, helped: Overworld.helped.has(v.v.id) })),
      shrines: this.shrines.map((sh) => ({ boon: sh.boon, guard: sh.guard, x: +sh.pos.x.toFixed(1), z: +sh.pos.y.toFixed(1), visible: sh.group.visible })),
    };
  }

  /** Testing only. */
  debugSetHearts(n: number): void {
    this.arcade.hearts = Math.max(1, Math.min(MAX_HEARTS, n));
  }

  /** Testing only. */
  debugTeleport(x: number, z: number): void {
    this.kit.body.pos.set(x, z);
    this.snapCamera();
  }

  /** "Where do I go?" from the guide menu. */
  objectiveIndex(): number {
    return this.cleared;
  }

  getAbilities(): Set<AbilityId> {
    return this.abilities;
  }

  getBoons(): Set<BoonId> {
    return this.boons;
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
    sc.left = sc.bottom = -45;
    sc.right = sc.top = 45;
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
    for (let i = 0; i < 46 * S; i++) {
      const a = rng() * Math.PI * 2;
      const r = ISLAND_R + 0.6 + rng() * 3.2;
      if (Math.abs(r * Math.sin(a) - ISLET.z) < 5) continue; // keep the river mouth clear
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + rng() * 0.6, 0), rockMat);
      rock.position.set(Math.cos(a) * r, -0.6, Math.sin(a) * r);
      rock.rotation.set(rng() * 3, rng() * 3, 0);
      rock.scale.y = 0.6;
      addOutline(rock, 0.04);
      this.root.add(shadowed(rock));
    }
    const seaGeo = new THREE.PlaneGeometry(700, 700);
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
      const meta = GATES[i];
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
      const hidden = c.need === 'echo' && !this.has('seeall') && !this.boons.has('siddhadarsana');
      g.visible = !hidden;
      this.root.add(g);
      this.caskets.push({ ...c, mesh: g, opened: false, hidden });
      if (c.need === 'hop') {
        this.rings.push({ gate: -1, cx: c.x, cz: c.z, R: CASKET_HEDGE_R, gapAngle: 0 });
        this.hedgeRing(c.x, c.z, CASKET_HEDGE_R);
      } else if (c.need === 'tummo') {
        this.iceRing(c.x, c.z, ICE_R);
      } else if (c.need === 'giant') {
        this.boulderRing(c.x, c.z);
      }
    }
  }

  private iceRing(cx: number, cz: number, R: number): void {
    const meshes: THREE.Object3D[] = [];
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xcdefff, emissive: 0x7fc8ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.8, roughness: 0.1 });
    const count = Math.ceil((Math.PI * 2 * R) / 0.55);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), iceMat);
      m.scale.y = 1.8;
      m.position.set(cx + Math.cos(a) * R, 0.65, cz + Math.sin(a) * R);
      m.rotation.y = a;
      this.root.add(m);
      meshes.push(m);
    }
    this.rings.push({ gate: -2, cx, cz, R, gapAngle: 0, kind: 'ice', meshes, open: false });
  }

  /** A closed stone ring with no door: Blink, Earth Dive or Flight gets you in. */
  private stoneRing(cx: number, cz: number, R: number): void {
    this.rings.push({ gate: -3, cx, cz, R, gapAngle: 0, kind: 'stone' });
    const count = Math.ceil((Math.PI * 2 * R) / 0.62);
    const mat = std(0x9a958d);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.7 * (0.9 + ((i * 37) % 10) / 50), 0.62), mat);
      b.position.set(cx + Math.cos(a) * R, 0.85, cz + Math.sin(a) * R);
      b.rotation.y = -a;
      addOutline(b, 0.03);
      this.root.add(shadowed(b));
    }
  }

  /** Boulders only a giant (or Bhūta-jaya) can shove. */
  private boulderRing(cx: number, cz: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 0.78;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), std(0x8a8580));
      const p = new THREE.Vector2(cx + Math.cos(a) * 1.7, cz + Math.sin(a) * 1.7);
      m.position.set(p.x, r * 0.8, p.y);
      m.rotation.set(i, i * 2, 0);
      addOutline(m, 0.04);
      this.root.add(shadowed(m));
      this.boulders.push({ mesh: m, pos: p, r });
    }
  }

  private buildMemories(): void {
    const stoneMat = std(0xb9b1c9);
    const saintMat = std(0xe9dcc0);
    const add = (id: string, x: number, z: number, color: string, mat: THREE.Material, lines: string[], ready: () => boolean) => {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.35), mat);
      slab.position.y = 1.1;
      slab.rotation.z = ((this.memories.length % 3) - 1) * 0.06;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.18, 16), std(0xd8cdb4));
      base.position.y = 0.09;
      const rune = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(color) }));
      rune.position.set(0, 1.45, 0.18);
      g.add(shadowed(slab), shadowed(base), rune);
      addOutline(slab, 0.03);
      const glow = glowSprite(new THREE.Color(color).getHex(), 2.2, 0.5);
      glow.position.y = 1.5;
      g.add(glow);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-x, -z);
      this.root.add(g);
      this.trunks.push({ x, z, r: 0.6 });
      this.memories.push({ id, pos: new THREE.Vector2(x, z), glow, color, lines, ready });
    };
    MEMORY_POS.forEach(([x, z], i) => add(`world${i}`, x, z, GATES[i].accentHex, stoneMat, MEMORY_STONES[i], () => this.cleared > i));
    SAINT_STONES.forEach((st, i) => {
      const [x, z] = SAINT_POS[i];
      add(`saint${i}`, x, z, '#ffd27a', saintMat, st.lines, () => this.abilities.has(st.power as AbilityId));
    });
  }

  private buildTwelfthGate(): void {
    if (!treeBlooms(this.cleared)) return;
    const g = new THREE.Group();
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.2, 10, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 1.6 }));
    arch.position.y = 1.9;
    const portalMat = buildPortalMaterial(new THREE.Color(0xfff6e0), false);
    this.windies.push(portalMat);
    const portal = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), portalMat);
    portal.position.y = 1.9;
    portal.userData.noOutline = true;
    const label = labelSprite('12D', Overworld.twelfthWalked ? 'WALKED' : 'THE TWELFTH DIRECTION', '#fff6e0');
    label.position.y = 4.2;
    g.add(arch, portal, label, glowSprite(0xfff6e0, 7, 0.45));
    g.position.set(TWELFTH_POS[0], 0, TWELFTH_POS[1]);
    g.rotation.y = Math.atan2(-TWELFTH_POS[0], -TWELFTH_POS[1]);
    this.root.add(g);
    this.twelfthGate = g;
  }

  private walkTwelfth(): void {
    Overworld.twelfthWalked = true;
    Overworld.saveMemory();
    this.abilities = abilitiesFor(this.cleared, true);
    this.cb.audio.playLockChime(5);
    this.cb.say(TWELFTH_LINES);
  }

  /** A stone speaks the first time you come close, once you have walked its world (or hold its power). */
  private updateMemories(): void {
    for (const m of this.memories) {
      if (Overworld.memorySaid.has(m.id) || Math.hypot(this.kit.body.pos.x - m.pos.x, this.kit.body.pos.y - m.pos.y) > 2.4) continue;
      if (m.ready()) {
        Overworld.memorySaid.add(m.id);
        Overworld.saveMemory();
        this.cb.say(m.lines);
        return;
      }
      this.hintOnce(m.id, 'This stone is asleep. It remembers something you haven’t found yet. Come back later!');
    }
  }

  // ───────────── Villagers ─────────────

  private buildVillagers(): void {
    for (const v of VILLAGERS) {
      const g = new THREE.Group();
      const [x, z] = [v.pos[0] * L, v.pos[1] * L];
      g.add(v.id === 'deer' ? buildAnimal(v.color, 1) : buildVillagerFigure(v.color, v.id === 'sadhu' ? 0x9fd0ff : 0xe0b48a));
      const helped = Overworld.helped.has(v.id);
      const label = labelSprite(v.name, helped ? '✓ HELPED' : '!  NEEDS HELP', helped ? '#7fe07a' : '#ffd23a');
      label.position.y = 2.6;
      label.scale.multiplyScalar(0.8);
      g.add(label);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-x, -z);
      const revealed = !v.hidden || helped || this.has('seeall') || this.boons.has('siddhadarsana');
      g.visible = revealed;
      this.root.add(g);
      this.trunks.push({ x, z, r: 0.45 });
      const prop = this.buildVillagerProp(v, helped);
      this.villagers.push({ v, group: g, label, pos: new THREE.Vector2(x, z), prop, revealed });
    }
  }

  /** The thing each villager is worried about (the calf, the stone, the net, the bells…). */
  private buildVillagerProp(v: Villager, helped: boolean): THREE.Object3D | null {
    const s = v.solve;
    const at = (p: [number, number], y = 0) => new THREE.Vector3(p[0] * L, y, p[1] * L);
    let prop: THREE.Object3D | null = null;
    if (v.id === 'cowherd' && s.kind === 'use') prop = buildAnimal(0xf5efe6, 0.7);
    else if (v.id === 'grandmother' && s.kind === 'use') prop = glowSprite(0xffe08a, 0.6, 0.5);
    else if (v.id === 'potter' && s.kind === 'state') {
      prop = new THREE.Group();
      const kiln = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 12), std(0xb5651d));
      kiln.position.set(1.6, 0.7, 0);
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), std(0x8a8580));
      stone.position.y = 0.9;
      stone.name = 'stone';
      stone.visible = !helped;
      prop.add(shadowed(kiln), shadowed(stone));
    } else if (v.id === 'fisher' && s.kind === 'reach') {
      const net = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.08, 6, 20), std(0xe8d8a0));
      net.rotation.x = Math.PI / 2;
      net.position.y = 0.12;
      prop = net;
      prop.visible = !helped;
    } else if (v.id === 'twins' && s.kind === 'bells') {
      prop = new THREE.Group();
      for (const p of [s.a, s.b]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), std(0x8a5a32));
        post.position.set(p[0] * L, 1.1, p[1] * L);
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 12, 1, true), std(0xd9a441, { metalness: 0.6, roughness: 0.3 }));
        bell.position.set(p[0] * L, 1.9, p[1] * L);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 18), std(0xd8cdb4));
        pad.position.set(p[0] * L, 0.03, p[1] * L);
        prop.add(shadowed(post), shadowed(bell), pad);
      }
      this.root.add(prop);
      return prop;
    } else if (v.id === 'weaver') {
      const loom = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.5), std(0xa0522d));
      loom.position.y = 0.6;
      prop = shadowed(loom);
    } else if (v.id === 'moles' && s.kind === 'use') {
      prop = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), std(0x8a8580));
        r.position.set(i * 0.8, 0.4, 0);
        prop.add(shadowed(r));
      }
    }
    if (!prop) return null;
    const p = s.kind === 'bells' ? v.pos : s.at;
    prop.position.copy(v.id === 'weaver' ? at([v.pos[0] + 1.6, v.pos[1]]) : at(p));
    this.root.add(prop);
    return prop;
  }

  private updateVillagers(): void {
    const twin = this.twin && this.kit.body.twinPos ? { x: this.kit.body.twinPos.x, z: this.kit.body.twinPos.y } : null;
    for (const vr of this.villagers) {
      const { v } = vr;
      if (!vr.group.visible && (this.has('seeall') || this.boons.has('siddhadarsana'))) {
        vr.revealed = true;
        vr.group.visible = true;
      }
      const helped = Overworld.helped.has(v.id);
      const d = Math.hypot(this.kit.body.pos.x - vr.pos.x, this.kit.body.pos.y - vr.pos.y);
      if (vr.group.visible && d < 2.8 && this.nearVillager !== v.id) {
        this.nearVillager = v.id;
        if (helped) this.toast(`${v.name} waves at you.`, 1.8);
        else {
          const need = abilityInfo(v.needs);
          const hint = this.has(v.needs)
            ? `Patra: “You can do this one! Your ${need.name}${need.key ? ` (${need.key})` : ''} would help.”`
            : `Patra: “That needs ${need.name}. You’ll find it in the ${dimLabel(need.fromStage, GATES.map((m) => m.dimTag))} world.”`;
          this.cb.say([...v.problem, hint]);
        }
      } else if (this.nearVillager === v.id && d > 6) this.nearVillager = null;
      if (helped || !vr.group.visible) continue;
      const from = v.solve.kind === 'use' ? this.usedFrom : this.kit.body.pos;
      const solved = isSolved(v.solve, { x: from.x, z: from.y, size: this.kit.body.size, bush: this.kit.body.bushForm, twin, used: this.used }, L);
      if (solved) this.helpVillager(vr);
    }
  }

  private helpVillager(vr: (typeof this.villagers)[number]): void {
    const { v } = vr;
    Overworld.helped.add(v.id);
    Overworld.saveMemory();
    this.boons = boonsFrom(Overworld.helped, Overworld.shrinesFound);
    collectPetals(this.arcade, 5, this.petalsPerHeart());
    if (this.boons.has('healing')) this.arcade.hearts = MAX_HEARTS;
    this.cb.audio.playLockChime(4);
    vr.group.remove(vr.label);
    vr.label = labelSprite(v.name, '✓ HELPED', '#7fe07a');
    vr.label.position.y = 2.6;
    vr.label.scale.multiplyScalar(0.8);
    vr.group.add(vr.label);
    if (vr.prop && (v.id === 'fisher')) vr.prop.visible = false;
    vr.prop?.getObjectByName('stone')?.removeFromParent();
    const b = boonInfo(v.boon);
    this.cb.say([...v.thanks, `NEW SIDDHI · ${b.name}${b.key ? ` (${b.key})` : ''}: ${b.what}  (${b.siddhi})`]);
    this.lastHud = '';
  }

  // ───────────── Temples of the four traditions ─────────────

  private buildTemples(): void {
    // north-east, north-west, south-west, south-east of the tree, out in the wide fields
    const spots: [number, number][] = [
      [44 * L, 12 * L],
      [-30 * L, -2 * L],
      [-36 * L, 20 * L],
      [24 * L, 52 * L],
    ];
    TEMPLES.forEach((t, i) => {
      const [x, z] = spots[i];
      const g = new THREE.Group();
      const white = std(0xf3e9d2);
      const tint = TRADITION_COLOR[t.tradition];
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 3.2), std(0xd8cdb4));
      base.position.y = 0.15;
      g.add(base);
      if (t.tradition === 'jain') {
        for (let k = 0; k < 3; k++) {
          const tier = new THREE.Mesh(new THREE.CylinderGeometry(1.3 - k * 0.35, 1.4 - k * 0.35, 1, 8), white);
          tier.position.y = 0.8 + k * 0.95;
          g.add(tier);
        }
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 8), white);
        spire.position.y = 3.9;
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), std(tint));
        flag.position.set(0.3, 4.4, 0);
        g.add(spire, flag);
      } else if (t.tradition === 'taoist') {
        const hall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.2), std(0xb5442b));
        hall.position.y = 1.1;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.1, 4), std(0x2e6b4f));
        roof.position.y = 2.45;
        roof.rotation.y = Math.PI / 4;
        g.add(hall, roof);
      } else if (t.tradition === 'sufi') {
        const hall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 2.4), white);
        hall.position.y = 1.15;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(tint));
        dome.position.y = 2;
        g.add(hall, dome);
      } else {
        const hall = new THREE.Mesh(new THREE.BoxGeometry(2, 1.7, 2.8), white);
        hall.position.y = 1.15;
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.5, 1.1, 4, 1), std(0x8a5a32));
        roof.position.y = 2.55;
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1, 1, 1.35);
        const bell = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), white);
        bell.position.set(0, 3.4, 1);
        g.add(hall, roof, bell);
      }
      addOutline(g, 0.035);
      shadowed(g);
      const label = labelSprite(t.name, t.keeper.toUpperCase().slice(0, 34), `#${tint.toString(16).padStart(6, '0')}`);
      label.position.y = 5.4;
      g.add(label);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-x, -z);
      this.root.add(g);
      this.trunks.push({ x, z, r: 1.9 });
      this.temples.push({ id: `temple-${t.tradition}`, pos: new THREE.Vector2(x, z), lines: t.lines });
      const keeper = buildVillagerFigure(t.tradition === 'christian' ? 0x7a5230 : t.tradition === 'jain' ? 0xf5f5f0 : t.tradition === 'sufi' ? 0x3a6a8a : 0x5a7a5a, 0xe0b48a);
      const out = new THREE.Vector2(-x, -z).normalize();
      keeper.position.set(x + out.x * 2.6, 0, z + out.y * 2.6);
      keeper.rotation.y = Math.atan2(out.x, out.y);
      this.root.add(keeper);
    });
  }

  private updateTemples(): void {
    for (const t of this.temples) {
      if (Math.hypot(this.kit.body.pos.x - t.pos.x, this.kit.body.pos.y - t.pos.y) > 4.4 || Overworld.memorySaid.has(t.id)) continue;
      Overworld.memorySaid.add(t.id);
      Overworld.saveMemory();
      this.cb.say(t.lines);
      return;
    }
  }

  // ───────────── Siddhi shrines ─────────────

  private buildShrines(): void {
    const rng = mulberry32(2024); // same places every visit
    for (const sh of SHRINES) {
      const tint = sh.tradition ? TRADITION_COLOR[sh.tradition] : 0xc07aff;
      let x = 0;
      let z = -7;
      if (sh.guard !== 'all') {
        let placed = false;
        for (let tries = 0; tries < 4000 && !placed; tries++) {
          if (sh.guard === 'water') {
            x = (rng() * 2 - 1) * ISLAND_R * 0.75;
            z = ISLET.z + (rng() * 2 - 1) * 2.2;
            if (Math.abs(x - ISLET.x) < 10 || Math.hypot(x, z) > ISLAND_R - 4) continue;
          } else {
            const a = rng() * Math.PI * 2;
            const r = 14 + rng() * (ISLAND_R - 20);
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
            if (this.isWater(x, z) || !this.clearOfLandmarks(x, z, 3)) continue;
          }
          if (this.shrines.some((o) => Math.hypot(o.pos.x - x, o.pos.y - z) < 10)) continue;
          placed = true;
        }
      }
      const found = Overworld.shrinesFound.has(sh.boon);
      const g = new THREE.Group();
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.7, 10), std(0xe9dcc0));
      pedestal.position.y = 0.35;
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: found ? 0.3 : 2.2 }));
      orb.position.y = 1.25;
      orb.name = 'orb';
      g.add(shadowed(pedestal), orb, glowSprite(tint, found ? 1.2 : 2.6, found ? 0.25 : 0.7));
      g.position.set(x, sh.guard === 'water' ? -0.2 : 0, z);
      const hidden = sh.guard === 'hidden' || sh.guard === 'all';
      g.visible = found || !hidden || this.boons.has('siddhadarsana');
      this.root.add(g);
      const entry = { boon: sh.boon, guard: sh.guard, pos: new THREE.Vector2(x, z), group: g, revealed: g.visible };
      this.shrines.push(entry);
      if (found) continue; // its guard has already been passed
      if (sh.guard === 'hedge') {
        this.rings.push({ gate: -1, cx: x, cz: z, R: CASKET_HEDGE_R, gapAngle: 0, kind: 'hedge' });
        this.hedgeRing(x, z, CASKET_HEDGE_R);
      } else if (sh.guard === 'ice') this.iceRing(x, z, ICE_R);
      else if (sh.guard === 'stone') this.stoneRing(x, z, 1.7);
      else if (sh.guard === 'boulders') this.boulderRing(x, z);
    }
  }

  private updateShrines(): void {
    for (const sh of this.shrines) {
      if (Overworld.shrinesFound.has(sh.boon)) continue;
      if (!sh.group.visible) {
        const wake = sh.guard === 'all' ? kaivalyaReady(this.boons) : this.boons.has('siddhadarsana') || this.has('seeall');
        if (!wake) continue;
        sh.group.visible = true;
        sh.revealed = true;
      }
      const d = Math.hypot(this.kit.body.pos.x - sh.pos.x, this.kit.body.pos.y - sh.pos.y);
      if (d < 4.5 && GUARD_HINTS[sh.guard]) this.hintOnce(`guard-${sh.guard}`, GUARD_HINTS[sh.guard]);
      if (d > 1.4) continue;
      Overworld.shrinesFound.add(sh.boon);
      Overworld.saveMemory();
      this.boons = boonsFrom(Overworld.helped, Overworld.shrinesFound);
      const orb = sh.group.getObjectByName('orb') as THREE.Mesh | undefined;
      if (orb) (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3;
      if (this.boons.has('healing')) this.arcade.hearts = MAX_HEARTS;
      this.cb.audio.playLockChime(5);
      const b = boonInfo(sh.boon);
      const total = ABILITIES.length + BOONS.length;
      const held = ABILITIES.filter((a) => this.has(a.id)).length + this.boons.size;
      this.cb.say([`A SIDDHI SHRINE · ${b.name}${b.key ? ` (${b.key})` : ''}`, `${b.what}`, `(${b.siddhi}) · ${held} of ${total} siddhis`]);
      this.lastHud = '';
    }
  }

  // ───────────── Boon powers with keys ─────────────

  private updateBoonKeys(dt: number, input: InputState): void {
    this.wishCooldown -= dt;
    this.allyCooldown -= dt;
    this.swapCooldown -= dt;
    this.videhaCooldown -= dt;
    this.dreamCooldown -= dt;
    this.flyCooldown -= dt;
    this.kit.body.videhaT = Math.max(0, this.kit.body.videhaT - dt);
    this.kit.body.dreamT = Math.max(0, this.kit.body.dreamT - dt);
    if (this.kit.body.flyT > 0) {
      this.kit.body.flyT -= dt;
      // never come down onto water you can't stand on
      if (this.kit.body.flyT <= 0 && this.isWater(this.kit.body.pos.x, this.kit.body.pos.y) && !this.has('lightness')) this.kit.body.flyT = 0.2;
    }
    if (this.boonPressed(input, 'prakamya') && this.wishCooldown <= 0) {
      this.wishCooldown = cooldown(30, this.boons);
      for (let i = 0; i < 3; i++) this.dropPetal(this.kit.body.pos.x + Math.cos(i * 2.1) * 1.2, this.kit.body.pos.y + Math.sin(i * 2.1) * 1.2);
      this.cb.audio.playLockChime(2);
      this.toast('You wish… and three petals drift down.', 2);
    }
    if (this.boonPressed(input, 'vasita') && this.allyCooldown <= 0) {
      if (this.world.befriendNearest(this.kit.body.pos, 8)) {
        this.allyCooldown = cooldown(20, this.boons);
        this.cb.audio.playPulse(660, 0.1, 'sine');
        this.toast('The doubt turns gold. It’s on your side now!', 2);
      } else this.toast('No doubt close enough to ask.', 1.6);
    }
    if (this.boonPressed(input, 'parakaya') && this.swapCooldown <= 0) {
      const here = this.kit.body.pos.clone();
      const was = this.world.swapNearest(here, 15);
      if (was) {
        this.kit.body.pos.copy(was);
        this.swapCooldown = cooldown(5, this.boons);
        this.blinkFlash.position.set(here.x, 1, here.y);
        this.blinkT = 0;
        this.world.grace(1);
        this.snapCamera();
        this.cb.audio.playPulse(392, 0.1, 'triangle');
      } else this.toast('No doubt near enough to slip into.', 1.6);
    }
    if (this.boonPressed(input, 'phowa')) this.world.travel(this.foldAt);
    if (this.boonPressed(input, 'videha') && this.videhaCooldown <= 0) {
      this.kit.body.videhaT = 8;
      this.videhaCooldown = cooldown(16, this.boons);
      this.toast('You let go of your body. The doubts can’t find you.', 2);
    }
    if (this.boonPressed(input, 'flight') && this.flyCooldown <= 0) {
      this.kit.body.flyT = 3;
      this.flyCooldown = cooldown(6, this.boons);
      this.cb.audio.playPulse(784, 0.1, 'sine');
    }
    this.fireCooldown -= dt;
    this.tayyCooldown -= dt;
    if (this.boonPressed(input, 'tejolesya') && this.fireCooldown <= 0) this.fireRay();
    if (this.boonPressed(input, 'tayy') && this.tayyCooldown <= 0) {
      this.tayyCooldown = cooldown(10, this.boons);
      const o = this.world.tayyTarget();
      this.blinkFlash.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
      this.blinkT = 0;
      this.kit.body.pos.copy(o);
      this.kit.body.vel.set(0, 0);
      this.kit.body.trail.length = 0;
      this.snapCamera();
      this.cb.audio.playPulse(440, 0.1, 'triangle');
      this.toast('The earth folded under your feet.', 1.8);
    }
    // slow healing gifts
    const hurt = this.world.hurt();
    this.healT = hurt && this.boons.has('ausadhi') ? this.healT + dt : 0;
    if (this.healT > 30) {
      this.healT = 0;
      this.world.heal();
      this.toast('+1 ♥ (sarvauṣadhi)', 1.4);
    }
    this.rizqT = hurt && this.boons.has('rizq') ? this.rizqT + dt : 0;
    if (this.rizqT > 12) {
      this.rizqT = 0;
      this.dropPetal(this.kit.body.pos.x + 1.2, this.kit.body.pos.y + 0.6);
      this.dropPetal(this.kit.body.pos.x - 1.1, this.kit.body.pos.y + 0.9);
    }
    const blessed = hurt && this.boons.has('baraka') && this.world.blessedAt(this.kit.body.pos);
    this.barakaT = blessed ? this.barakaT + dt : 0;
    if (this.barakaT > 4) {
      this.barakaT = 0;
      this.world.heal();
      this.toast('+1 ♥ (baraka)', 1.4);
    }
    if (this.boonPressed(input, 'dream') && this.dreamCooldown <= 0) {
      this.kit.body.dreamT = 8;
      this.dreamCooldown = cooldown(16, this.boons);
      this.toast('Dreaming awake… everything slows.', 2);
    }
  }

  private nearestWisp(at: THREE.Vector2, within: number): Wisp | null {
    let best: Wisp | null = null;
    let bestD = within;
    for (const w of this.wisps) {
      if (!w.alive || w.ally > 0) continue;
      const d = Math.hypot(w.pos.x - at.x, w.pos.y - at.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  /** A befriended doubt (Vaśitā) hunts the others and turns them into petals. */
  private updateAlly(w: Wisp, dt: number): void {
    w.ally -= dt;
    const aura = w.mesh.children[0] as THREE.Sprite;
    aura.material.color.setHex(w.ally > 0 ? 0xffd27a : 0x6a2aa8);
    let prey: Wisp | null = null;
    let pd = 14;
    for (const o of this.wisps) {
      if (o === w || !o.alive || o.ally > 0) continue;
      const d = Math.hypot(o.pos.x - w.pos.x, o.pos.y - w.pos.y);
      if (d < pd) {
        pd = d;
        prey = o;
      }
    }
    const target = prey ? prey.pos : this.kit.body.pos;
    const to = new THREE.Vector2(target.x - w.pos.x, target.y - w.pos.y);
    if (to.length() > 1.2 || prey) w.vel.lerp(to.normalize().multiplyScalar(3.6), Math.min(1, dt * 3));
    else w.vel.multiplyScalar(0.9);
    w.pos.addScaledVector(w.vel, dt);
    if (prey && pd < 0.7) {
      prey.alive = false;
      prey.respawn = 7;
      this.dropPetal(prey.pos.x, prey.pos.y);
      this.cb.audio.playPulse(990, 0.05, 'sine');
    }
  }

  private petalsPerHeart(): number {
    return this.boons.has('neidan') ? 6 : 12;
  }

  /** On one of the dirt paths from the tree to a gate? */
  private onPath(at: THREE.Vector2): boolean {
    for (const [x0, z0, x1, z1] of this.pathSegments()) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const t = Math.max(0, Math.min(1, ((at.x - x0) * dx + (at.y - z0) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(at.x - (x0 + dx * t), at.y - (z0 + dz * t)) < 1.3) return true;
    }
    return false;
  }

  /** Tejoleśyā: a ray of fire melts the first doubt ahead, up to 14 steps away. */
  private fireRay(): void {
    this.fireCooldown = cooldown(3, this.boons);
    const hit = this.world.fireRay(this.kit.body.pos, this.kit.body.facing, 14);
    this.cb.audio.playPulse(220, 0.12, 'sawtooth');
    if (!hit) {
      this.toast('The ray of fire finds nothing ahead.', 1.4);
      return;
    }
    this.blinkFlash.position.set(hit.x, 1, hit.y);
    this.blinkT = 0;
  }

  private pulseReach(): number {
    return this.boons.has('hastibala') ? 5.8 : 3.4;
  }

  /** Page Fold with Bhuvana-jñāna: every gate walked, every stone read and every shrine found is a stop. */
  private foldEverywhere(): void {
    const ok = this.world.foldStops(true);
    this.foldSpot = (this.foldSpot + 1) % ok.length;
    const to = ok[this.foldSpot];
    this.blinkFlash.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
    this.blinkT = 0;
    this.kit.body.pos.copy(to.pos);
    this.kit.body.vel.set(0, 0);
    this.kit.body.trail.length = 0;
    this.snapCamera();
    this.cb.audio.playPulse(587, 0.1, 'triangle');
    this.toast(`Folded to ${to.label} (${this.foldSpot + 1}/${ok.length})`, 1.8);
  }

  private clearOfLandmarks(x: number, z: number, margin: number): boolean {
    if (Math.hypot(x, z) < 4.5 + margin) return false;
    if (Math.hypot(x - START.x, z - START.y) < 3) return false;
    for (const [gx, gz] of GATE_POS) if (Math.hypot(x - gx, z - gz) < 6.6 + margin) return false;
    for (const c of CASKETS) if (Math.hypot(x - c.x, z - c.z) < 3.4 + margin) return false;
    if (z < RIVER_Z[1] + 2 + margin && z > RIVER_Z[0] - 1.5 - margin) return false;
    if (Math.abs(x - BRIDGE.x) < 2.5 && z > RIVER_Z[1] && z < RIVER_Z[1] + 5) return false;
    for (const [mx, mz] of [...MEMORY_POS, ...SAINT_POS, TWELFTH_POS]) if (Math.hypot(x - mx, z - mz) < 2.6 + margin) return false;
    for (const v of VILLAGERS) if (Math.hypot(x - v.pos[0] * L, z - v.pos[1] * L) < 3.4 + margin) return false;
    for (const sh of this.shrines) if (Math.hypot(x - sh.pos.x, z - sh.pos.y) < 3.2 + margin) return false;
    for (const t of this.temples) if (Math.hypot(x - t.pos.x, z - t.pos.y) < 5 + margin) return false;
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
    for (let tries = 0; tries < 3600 && trees < 280; tries++) {
      const a = rng() * Math.PI * 2;
      const r = 6 + rng() * (ISLAND_R - 7);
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
    for (let i = 0, placed = 0; i < 1800 && placed < 200; i++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * (ISLAND_R - 6);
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
    for (let i = 0; i < 1100; i++) {
      const a = rng() * Math.PI * 2;
      const r = 2 + rng() * (ISLAND_R - 3);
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
    const grass = buildGrass(44000, () => {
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
    const butterflies = buildButterflies(50, ISLAND_R);
    const clouds = buildCloudShadows(28, ISLAND_R);
    this.pollen = buildMotes(700, 0xfffbe0, 0.13, [ISLAND_R * 2, 5, ISLAND_R * 2]);
    this.fireflies = buildMotes(320, 0xfff27a, 0.42, [ISLAND_R * 1.9, 2.6, ISLAND_R * 1.9]);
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
    const count = Math.min(30, 8 + this.cleared * 3);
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
      const w: Wisp = { mesh: g, pos: new THREE.Vector2(), vel: new THREE.Vector2(), alive: true, respawn: 0, phase: i * 1.7, still: 0, ally: 0 };
      this.placeWisp(w);
      this.wisps.push(w);
      this.root.add(g);
    }
  }

  private placeWisp(w: Wisp): void {
    for (let tries = 0; tries < 40; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * (ISLAND_R - 8);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x - this.kit.body.pos.x, z - this.kit.body.pos.y) < (this.boons.has('prophecy') ? 24 : 10)) continue;
      w.pos.set(x, z);
      break;
    }
    w.alive = true;
    w.mesh.visible = true;
    w.mesh.scale.setScalar(1);
  }

  private scatterPetals(): void {
    const rng = mulberry32(99 + this.cleared);
    for (let tries = 0; tries < 1800 && this.petals.length < 80; tries++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * (ISLAND_R - 7);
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

  // ───────────── The island, as Ajita's siddhis see it ─────────────

  private keys: PowerKeys = {
    pressed: (id) => this.pressed(this.input, id),
    boonPressed: (id) => this.boonPressed(this.input, id),
    hit: (code) => this.hit(this.input, code),
  };

  private world: SiddhiWorld = {
    walkable: (x, z, body) => this.walkable(x, z, body),
    isWater: (x, z) => this.isWater(x, z),
    collide: (prev, next, body, radius, ignoreWalls) => this.collide(prev, next, body, radius, ignoreWalls),
    waterBlocked: (at) => this.hintOnce('water', this.waterHint(at)),
    groundSpeed: (at) => (this.boons.has('carana') && this.onPath(at) ? 1.4 : 1),
    pulse: (at, reach) => {
      for (const w of this.wisps) {
        if (!w.alive || w.ally > 0) continue;
        if (Math.hypot(w.pos.x - at.x, w.pos.y - at.y) < reach) {
          w.alive = false;
          w.respawn = 7;
          this.dropPetal(w.pos.x, w.pos.y);
          if (this.boons.has('maitri')) this.dropPetal(w.pos.x + 0.6, w.pos.y + 0.4);
          this.cb.audio.playPulse(660, 0.08, 'triangle');
        }
      }
      if (!this.soundOpen) {
        const [cx, cz] = GATE_POS[1];
        const d = Math.hypot(at.x - cx, at.y - cz);
        if (Math.abs(d - RING_R[1]) < reach) {
          this.soundOpen = true;
          this.cb.audio.playLockChime(1);
          this.toast('The silence-seal sings… and opens!', 2.6);
        }
      }
    },
    echo: (at, reach) => {
      const [px, pz] = GATE_POS[2];
      if (!this.stonesRevealed && Math.hypot(at.x - px, at.y - pz) < POND_OUTER + reach) {
        this.stonesRevealed = true;
        for (const s of this.stones) s.mesh.visible = true;
        this.cb.audio.playLockChime(2);
        this.toast('Ping… ping… ping! Stepping-stones answer from under the water.', 3);
      }
      for (const v of this.villagers) {
        if (!v.revealed && Math.hypot(at.x - v.pos.x, at.y - v.pos.y) < reach + 4) {
          v.revealed = true;
          v.group.visible = true;
          this.toast('Your echo bounced off… someone sitting perfectly still!', 2.6);
        }
      }
      for (const sh of this.shrines) {
        if (!sh.revealed && sh.guard === 'hidden' && Math.hypot(at.x - sh.pos.x, at.y - sh.pos.y) < reach + 4) {
          sh.revealed = true;
          sh.group.visible = true;
          this.toast('Your echo found a hidden siddhi shrine!', 2.6);
        }
      }
      for (const c of this.caskets) {
        if (c.hidden && Math.hypot(at.x - c.x, at.y - c.z) < reach) {
          c.hidden = false;
          c.mesh.visible = true;
          this.toast('Your echo found something hidden in the grass!', 2.6);
        }
      }
    },
    tummo: (at) => {
      for (const ring of this.rings) {
        if (ring.kind !== 'ice' || ring.open || Math.hypot(at.x - ring.cx, at.y - ring.cz) > ring.R + 4) continue;
        ring.open = true;
        for (const m of ring.meshes ?? []) m.visible = false;
        this.cb.audio.playLockChime(3);
        this.toast('Hsssss… the ice melts into steam.', 2.4);
      }
    },
    mauna: (at, radius) => {
      let n = 0;
      for (const w of this.wisps) {
        if (w.alive && Math.hypot(w.pos.x - at.x, w.pos.y - at.y) < radius) {
          w.still = 6;
          n++;
        }
      }
      return n;
    },
    fireRay: (from, dir, range) => {
      let best: Wisp | null = null;
      let bestD = range;
      for (const w of this.wisps) {
        if (!w.alive || w.ally > 0) continue;
        const dx = w.pos.x - from.x;
        const dz = w.pos.y - from.y;
        const d = Math.hypot(dx, dz);
        if (d < bestD && (dx * dir.x + dz * dir.y) / Math.max(d, 1e-5) > 0.85) {
          bestD = d;
          best = w;
        }
      }
      if (!best) return null;
      best.alive = false;
      best.respawn = 7;
      this.dropPetal(best.pos.x, best.pos.y);
      return best.pos;
    },
    befriendNearest: (at, within) => {
      const w = this.nearestWisp(at, within);
      if (w) w.ally = this.boons.has('discernment') ? 30 : 15;
      return w !== null;
    },
    swapNearest: (at, within) => {
      const w = this.nearestWisp(at, within);
      if (!w) return null;
      const was = w.pos.clone();
      w.pos.copy(at);
      return was;
    },
    dropPetal: (x, z) => this.dropPetal(x, z),
    foldStops: (everywhere) => {
      const stops: FoldStop[] = [{ label: 'the Nāga tree', pos: START.clone(), facing: START_FACING.clone(), tag: -1 }];
      for (let i = 0; i < Math.min(this.cleared, GATE_COUNT); i++) {
        stops.push({ label: `${GATES[i].dimTag} · ${GATES[i].title}`, pos: this.gateExit(i), facing: new THREE.Vector2(-GATE_POS[i][0], -GATE_POS[i][1]).normalize(), tag: i });
      }
      if (!everywhere) return stops;
      // Bhuvana-jñāna: every stone read, every shrine found and every temple heard is a stop too
      const stepToward = (p: THREE.Vector2) => p.clone().add(new THREE.Vector2(-p.x, -p.y).normalize().multiplyScalar(2.4));
      for (const m of this.memories) if (Overworld.memorySaid.has(m.id)) stops.push({ label: 'a memory stone', pos: stepToward(m.pos) });
      for (const sh of this.shrines) if (Overworld.shrinesFound.has(sh.boon)) stops.push({ label: `the shrine of ${boonInfo(sh.boon).name}`, pos: stepToward(sh.pos) });
      for (const t of this.temples) if (Overworld.memorySaid.has(t.id)) stops.push({ label: 'a temple', pos: t.pos.clone().add(new THREE.Vector2(-t.pos.x, -t.pos.y).normalize().multiplyScalar(4.5)) });
      return stops.filter((s) => this.walkable(s.pos.x, s.pos.y));
    },
    tayyTarget: () => (this.cleared < GATE_COUNT ? this.gateExit(this.cleared) : START.clone()),
    travel: (tag) => {
      const stage = tag !== undefined && tag >= 0 && tag < GATE_COUNT ? tag : this.cleared - 1;
      if (stage < 0) this.toast('You haven’t walked any world yet.', 1.8);
      else this.cb.onEnterGate(Math.min(stage, GATE_COUNT - 1));
    },
    recallTarget: (at) => this.recallTarget(at),
    hurt: () => this.arcade.hearts < MAX_HEARTS,
    heal: () => {
      this.arcade.hearts += 1;
    },
    grace: (seconds) => {
      this.arcade.grace = Math.max(this.arcade.grace, seconds);
    },
    blessedAt: (at) => this.villagers.some((v) => Overworld.helped.has(v.v.id) && Math.hypot(v.pos.x - at.x, v.pos.y - at.y) < 4),
    pointTo: (pos) => {
      this.guideTarget = new THREE.Vector3(pos.x, 3.2, pos.y);
      this.guideTargetT = 4;
    },
    snapCamera: () => this.snapCamera(),
  };

  // ───────────── Rules of the ground ─────────────

  private isWater(x: number, z: number): boolean {
    if (z < RIVER_Z[1] && z > RIVER_Z[0] && Math.hypot(x - ISLET.x, z - ISLET.z) > ISLET.r) return true;
    const d = Math.hypot(x - GATE_POS[2][0], z - GATE_POS[2][1]);
    return d > POND_INNER && d < POND_OUTER;
  }

  private walkable(x: number, z: number, body: SiddhiBody = this.kit.body): boolean {
    if (Math.hypot(x, z) > ISLAND_R) return false;
    if (!this.isWater(x, z) || body.flyT > 0) return true;
    if (this.abilities.has('lightness')) return true;
    if (this.stonesRevealed && this.stones.some((s) => Math.hypot(x - s.pos.x, z - s.pos.y) < 0.66)) return true;
    if (this.duskMix > 0.6 && Math.abs(x - BRIDGE.x) < BRIDGE.halfW && z <= BRIDGE.zFrom + 0.2 && z >= BRIDGE.zTo) return true;
    return false;
  }

  private ringIsSolid(ring: Ring): boolean {
    if (ring.gate === 1) return !this.soundOpen;
    if (ring.kind === 'ice') return !ring.open && !this.boons.has('zhenren');
    if (this.boons.has('zhenren') && this.isHedge(ring)) return false;
    return true;
  }

  private ringGap(ring: Ring): [number, number] | undefined {
    if (ring.gate === 4 && this.kit.body.size === 'tiny') return [ring.gapAngle, CRACK_HALF];
    if (ring.gate === 5 && this.doorOpen) return [ring.gapAngle, DOOR_HALF];
    return undefined;
  }

  private isHedge(ring: Ring): boolean {
    return ring.gate === 3 || ring.gate === -1 || ring.kind === 'hedge';
  }

  /** Push `next` out of the rings, trunks and boulders (the kit skips this when diving or flying). */
  private collide(prev: THREE.Vector2, next: THREE.Vector2, hero: SiddhiBody, body: number, ignoreWalls = false): void {
    const airborne = hero.hopT >= 0;
    if (!ignoreWalls) {
      for (const ring of this.rings) {
        if (!this.ringIsSolid(ring)) continue;
        if (this.isHedge(ring) && airborne) continue;
        const prevD = Math.hypot(prev.x - ring.cx, prev.y - ring.cz);
        const nx = next.x - ring.cx;
        const nz = next.y - ring.cz;
        const nextD = Math.hypot(nx, nz);
        const angle = Math.atan2(nz, nx);
        const fixed = ringBlock(prevD, nextD, angle, ring.R, RING_T, body, this.ringGap(ring));
        if (fixed !== null) {
          next.set(ring.cx + Math.cos(angle) * fixed, ring.cz + Math.sin(angle) * fixed);
          if (ring.gate === 4 && hero.size !== 'tiny' && Math.abs(Math.atan2(Math.sin(angle - ring.gapAngle), Math.cos(angle - ring.gapAngle))) < 0.3) {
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
        if (hero.size === 'giant' || this.boons.has('bhutajaya')) {
          // a giant (or a master of the elements) shoves boulders aside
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
  }

  private waterHint(at: THREE.Vector2): string {
    const nearPond = Math.hypot(at.x - GATE_POS[2][0], at.y - GATE_POS[2][1]) < POND_OUTER + 1;
    if (nearPond && !this.abilities.has('echo')) return 'Too deep to wade. Maybe there’s another way across, one you can’t see yet.';
    if (nearPond && !this.stonesRevealed) return 'Something is hiding under the water… Press Q to ECHO!';
    if (!nearPond && this.abilities.has('timefold') && !this.kit.body.dusk) return 'The river’s too wide. Press T. Maybe dusk will help?';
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
      const col = st === 'sealed' ? '#6b6b78' : st === 'cleared' ? '#ff9ac8' : GATES[i].accentHex;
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
    // memory stones (lit once read), and with Seeing All every unopened casket
    for (const m of this.memories) {
      g.fillStyle = Overworld.memorySaid.has(m.id) ? m.color : '#b9b1c9';
      g.fillRect(X(m.pos.x) - 3, Z(m.pos.y) - 5, 6, 10);
    }
    for (const t of this.temples) {
      g.fillStyle = '#f3e9d2';
      g.fillRect(X(t.pos.x) - 5, Z(t.pos.y) - 5, 10, 10);
    }
    for (const v of this.villagers) {
      if (!v.group.visible) continue;
      g.fillStyle = Overworld.helped.has(v.v.id) ? '#7fe07a' : '#ffd23a';
      g.beginPath();
      g.arc(X(v.pos.x), Z(v.pos.y), 4, 0, Math.PI * 2);
      g.fill();
      if (this.boons.has('firasa') && !Overworld.helped.has(v.v.id)) {
        g.fillStyle = '#ffffff';
        g.font = '700 13px sans-serif';
        g.fillText(abilityInfo(v.v.needs).key || abilityInfo(v.v.needs).name.slice(0, 4), X(v.pos.x) + 6, Z(v.pos.y) + 4);
      }
    }
    for (const sh of this.shrines) {
      if (!sh.group.visible) continue;
      const tr = SHRINES.find((x) => x.boon === sh.boon)?.tradition;
      g.fillStyle = Overworld.shrinesFound.has(sh.boon) ? '#555a70' : tr ? `#${TRADITION_COLOR[tr].toString(16).padStart(6, '0')}` : '#d9b3ff';
      g.save();
      g.translate(X(sh.pos.x), Z(sh.pos.y));
      g.rotate(Math.PI / 4);
      g.fillRect(-3.5, -3.5, 7, 7);
      g.restore();
    }
    if (this.boons.has('paracitta')) {
      for (const w of this.wisps) {
        if (!w.alive) continue;
        g.fillStyle = w.ally > 0 ? '#ffd27a' : '#6a2aa8';
        g.fillRect(X(w.pos.x) - 2, Z(w.pos.y) - 2, 4, 4);
      }
    }
    if (this.boons.has('dhruva')) {
      const o = this.objective();
      g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      g.setLineDash([6, 5]);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(this.kit.body.pos.x), Z(this.kit.body.pos.y));
      g.lineTo(X(o.x), Z(o.y));
      g.stroke();
      g.setLineDash([]);
    }
    if (this.twelfthGate) {
      g.fillStyle = '#fff6e0';
      g.beginPath();
      g.arc(X(TWELFTH_POS[0]), Z(TWELFTH_POS[1]), 1.6 * k + 2, 0, Math.PI * 2);
      g.fill();
    }
    if (this.has('seeall')) {
      g.fillStyle = '#ffd27a';
      for (const c of this.caskets) if (!c.opened) g.fillRect(X(c.x) - 4, Z(c.z) - 3, 8, 6);
    }
    // Ajita: an arrow pointing where he faces
    const px = X(this.kit.body.pos.x);
    const pz = Z(this.kit.body.pos.y);
    const ang = Math.atan2(this.kit.body.facing.y, this.kit.body.facing.x);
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
    const hit = info.codes.some((c) => this.hit(input, c));
    if (hit && !this.has(id)) {
      if (this.notYetT <= 0) this.toast(NOT_YET, 2.2);
      this.notYetT = 2.5;
      return false;
    }
    if (hit) this.used.add(id);
    return hit;
  }

  private updatePlay(dt: number, input: InputState): void {
    const swap = this.injected;
    swap.clear();
    this.injected = this.injectedNext;
    this.injectedNext = swap;
    this.used.clear();
    this.usedFrom.copy(this.kit.body.pos); // where powers were used from (Rewind and Fold move you before villagers look)
    if (this.hit(input, 'Comma')) this.cyclePick(-1);
    if (this.hit(input, 'Period')) this.cyclePick(1);
    this.notYetT -= dt;
    this.idleT += dt;
    this.arcade.grace = Math.max(0, this.arcade.grace - dt);

    // ---- movement ----
    this.input = input;
    this.kit.update(dt, input, this.keys);
    if (!this.kit.body.idle) this.idleT = 0;
    const speed = this.kit.speed;

    // ---- the gate / tree in front of you takes SPACE first ----
    const near = this.nearInteractable();
    const spaceUsed = near !== null && this.hit(input, 'Space');
    if (spaceUsed) {
      if (near === 'tree') {
        if (this.has('rainbow')) this.kit.body.rainbowT = 0;
        this.cb.onFinale();
      } else if (near === 'twelfth') this.walkTwelfth();
      else this.cb.onEnterGate(near);
      return;
    }

    // ---- powers ----
    if (!spaceUsed && this.pressed(input, 'pulse') && this.pulseCooldown <= 0) this.firePulse();
    this.pulseCooldown -= dt;
    if (this.pressed(input, 'echo') && this.echoT < 0) this.fireEcho();
    if (this.pressed(input, 'hop') && this.kit.body.hopT < 0) {
      this.kit.body.hopT = 0;
      this.kit.body.vel.copy(this.kit.body.facing).multiplyScalar(Math.max(speed, 6.5));
      this.cb.audio.playPulse(520, 0.08, 'sine');
    }
    if (this.hit(input, 'KeyZ') && this.pressed(input, 'size')) this.setSize(this.kit.body.size === 'tiny' ? 'normal' : 'tiny');
    if (this.hit(input, 'KeyX') && this.pressed(input, 'size')) this.setSize(this.kit.body.size === 'giant' ? 'normal' : 'giant');
    if (this.pressed(input, 'blink')) this.fireBlink();
    if (this.pressed(input, 'twin')) this.toggleTwin();
    this.wardCooldown -= dt;
    this.dashCooldown -= dt;
    this.kit.body.wardT = Math.max(0, this.kit.body.wardT - dt);
    if (this.pressed(input, 'ward') && this.wardCooldown <= 0) {
      this.kit.body.wardT = 4;
      this.wardCooldown = cooldown(9, this.boons);
      this.cb.audio.playPulse(136.1, 0.2, 'sine'); // Om, the "earth year" tone
      this.toast('OMMMM… the doubts can’t touch you for a moment.', 2);
    }
    if (this.pressed(input, 'dash') && this.dashCooldown <= 0 && this.kit.body.hopT < 0) {
      this.kit.body.dashT = 0;
      this.dashCooldown = cooldown(0.9, this.boons);
      this.cb.audio.playPulse(990, 0.07, 'triangle');
    }
    if (this.pressed(input, 'fold')) this.pageFold();
    if (this.pressed(input, 'farsight')) {
      this.kit.body.farsight = !this.kit.body.farsight;
      this.cb.audio.playPulse(this.kit.body.farsight ? 660 : 440, 0.08, 'sine');
    }
    this.trailT += dt;
    if (this.trailT > 0.25) {
      this.trailT = 0;
      this.kit.body.trail.push(this.kit.body.pos.clone());
      if (this.kit.body.trail.length > 16) this.kit.body.trail.shift();
    }
    if (this.pressed(input, 'rewind')) this.rewind();

    this.maunaCooldown -= dt;
    this.diveCooldown -= dt;
    if (this.pressed(input, 'mauna') && this.maunaCooldown <= 0) {
      this.maunaCooldown = cooldown(10, this.boons);
      const n = this.world.mauna(this.kit.body.pos, 12);
      this.cb.audio.playPulse(66, 0.05, 'sine');
      this.toast(n ? '…………  (the doubts hang still)' : '…………', 2);
    }
    if (this.pressed(input, 'tummo')) {
      this.pulseT = 0; // the fire shows as a warm ring
      this.cb.audio.playPulse(150, 0.14, 'sawtooth');
      this.world.tummo(this.kit.body.pos);
    }
    if (this.pressed(input, 'kamarupa')) {
      this.kit.body.bushForm = !this.kit.body.bushForm;
      this.cb.audio.playPulse(this.kit.body.bushForm ? 280 : 420, 0.08, 'triangle');
      if (this.kit.body.bushForm) this.toast('You are a bush. (L to be Ajita again)', 2);
    }
    if (this.pressed(input, 'bilocate')) {
      if (this.twin && this.kit.body.twinPos) {
        const here = this.kit.body.pos.clone();
        this.kit.body.pos.copy(this.kit.body.twinPos);
        this.kit.body.twinPos.copy(here);
        this.twin.root.position.set(here.x, 0, here.y);
        this.blinkFlash.position.set(here.x, 1, here.y);
        this.blinkT = 0;
        this.kit.body.trail.length = 0;
        this.snapCamera();
        this.cb.audio.playPulse(784, 0.1, 'sine');
      } else this.toast('Leave your second self somewhere first (C).', 2);
    }
    if (this.pressed(input, 'recall')) this.recall();
    if (this.pressed(input, 'dive') && this.diveCooldown <= 0 && this.kit.body.hopT < 0) {
      this.kit.body.diveT = 0;
      this.diveCooldown = cooldown(1.6, this.boons);
      this.kit.body.vel.copy(this.kit.body.facing).multiplyScalar(Math.max(speed, 6));
      this.cb.audio.playPulse(98, 0.12, 'triangle');
    }
    if (this.kit.body.diveT >= 0) {
      this.kit.body.diveT += dt;
      if (this.kit.body.diveT > 1.0) this.kit.body.diveT = -1;
    }
    // Samādhi: sit (0) and breathe, and the hearts come back one breath at a time
    if (this.pressed(input, 'samadhi')) {
      this.kit.body.sitting = !this.kit.body.sitting;
      this.stillT = 0;
      this.cb.audio.playPulse(this.kit.body.sitting ? 132 : 264, 0.1, 'sine');
      if (this.kit.body.sitting) this.toast(this.arcade.hearts < MAX_HEARTS ? 'You sit, and breathe…' : 'You sit, and breathe. Your heart is already full.', 2);
    }
    if (this.kit.body.sitting) {
      this.stillT += dt;
      if (this.stillT > 1.5) {
        this.stillT = 0;
        if (this.arcade.hearts < MAX_HEARTS) {
          this.arcade.hearts += 1;
          this.cb.audio.playPulse(528, 0.08, 'sine');
          this.toast('+1 ♥  (breathe…)', 1.4);
        }
      }
    } else this.stillT = 0;
    for (const ring of this.rings) {
      if (ring.kind === 'ice' && !ring.open && Math.hypot(this.kit.body.pos.x - ring.cx, this.kit.body.pos.y - ring.cz) < ring.R + 2.2) this.hintOnce('ice', ICE_HINT);
    }
    this.updateBoonKeys(dt, input);
    if (this.pressed(input, 'timefold')) {
      this.kit.body.dusk = !this.kit.body.dusk;
      this.cb.audio.playPulse(this.kit.body.dusk ? 196 : 392, 0.12, 'sine');
      this.toast(this.kit.body.dusk ? 'DUSK · the bridge of light appears' : 'DAWN', 2);
      if (this.boons.has('sunmoon')) for (const w of this.wisps) if (w.alive && w.ally <= 0) w.still = Math.max(w.still, 3);
    }

    this.updateWisps(dt);
    this.updatePetals(dt);
    this.updatePlates();
    this.updateCaskets();
    this.updateGateLines();
    this.updateMemories();
    this.updateVillagers();
    this.updateTemples();
    this.updateShrines();

    if (this.idleT > 45) {
      this.idleT = 0;
      this.cb.callForAttention();
    }
  }

  private nearInteractable(): number | 'tree' | 'twelfth' | null {
    if (treeBlooms(this.cleared) && Math.hypot(this.kit.body.pos.x, this.kit.body.pos.y) < TREE_R + 1.6) return 'tree';
    if (this.twelfthGate && !Overworld.twelfthWalked && Math.hypot(this.kit.body.pos.x - TWELFTH_POS[0], this.kit.body.pos.y - TWELFTH_POS[1]) < 2.2) return 'twelfth';
    for (let i = 0; i < GATE_POS.length; i++) {
      if (gateState(i, this.cleared) === 'sealed') continue;
      if (Math.hypot(this.kit.body.pos.x - GATE_POS[i][0], this.kit.body.pos.y - GATE_POS[i][1]) < 2.0) return i;
    }
    return null;
  }

  private firePulse(): void {
    this.pulseT = 0;
    this.pulseCooldown = 0.7;
    this.cb.audio.playPulse(432, 0.16, 'sine');
    this.world.pulse(this.kit.body.pos, this.pulseReach());
  }

  private fireEcho(): void {
    this.echoT = 0;
    this.cb.audio.playPulse(1240, 0.1, 'sine');
    this.world.echo(this.kit.body.pos, 10);
  }

  private setSize(s: 'normal' | 'tiny' | 'giant'): void {
    this.kit.body.size = s;
    this.cb.audio.playPulse(s === 'tiny' ? 880 : s === 'giant' ? 110 : 330, 0.1, 'sine');
    // Growing next to a wall? Make room (giant pushes you out of walls via the normal move).
    this.kit.resolveMove(this.kit.body.pos.clone());
  }

  private pageFold(): void {
    if (this.boons.has('bhuvana')) {
      this.foldEverywhere();
      return;
    }
    const to = nextFold(this.foldAt, this.cleared);
    if (to === null) return;
    this.foldAt = to;
    this.blinkFlash.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
    this.blinkT = 0;
    if (to < 0) this.respawnAtStart();
    else {
      this.kit.body.pos.copy(this.gateExit(to));
      this.kit.body.facing.set(-GATE_POS[to][0], -GATE_POS[to][1]).normalize();
    }
    this.kit.body.vel.set(0, 0);
    this.kit.body.trail.length = 0;
    this.snapCamera();
    this.cb.audio.playPulse(587, 0.1, 'triangle');
    this.toast(to < 0 ? 'Folded to the Nāga tree' : `Folded to ${GATES[to].dimTag} · ${GATES[to].title}`, 1.8);
  }

  /** Past-life recall: Patra flies to the nearest stone or casket you haven't found yet. */
  private recall(): void {
    const found = this.world.recallTarget(this.kit.body.pos);
    if (!found) {
      this.toast('You remember everything there is to find here.', 2.2);
      return;
    }
    this.world.pointTo(found.pos);
    this.cb.audio.playPulse(523, 0.08, 'sine');
    this.toast(`You remember… something ${Math.round(found.dist)} steps away. Follow Patra!`, 2.6);
  }

  /** The nearest stone, casket, villager or shrine you haven't found yet. */
  private recallTarget(at: THREE.Vector2): { pos: THREE.Vector2; dist: number } | null {
    let best: THREE.Vector2 | null = null;
    let bestD = Infinity;
    const consider = (x: number, z: number) => {
      const d = Math.hypot(x - at.x, z - at.y);
      if (d < bestD) {
        bestD = d;
        best = new THREE.Vector2(x, z);
      }
    };
    for (const m of this.memories) if (!Overworld.memorySaid.has(m.id) && m.ready()) consider(m.pos.x, m.pos.y);
    for (const c of this.caskets) if (!c.opened) consider(c.x, c.z);
    for (const v of this.villagers) if (!Overworld.helped.has(v.v.id)) consider(v.pos.x, v.pos.y);
    for (const sh of this.shrines) if (!Overworld.shrinesFound.has(sh.boon) && (sh.guard !== 'all' || kaivalyaReady(this.boons))) consider(sh.pos.x, sh.pos.y);
    const b = best as THREE.Vector2 | null;
    return b ? { pos: b, dist: bestD } : null;
  }

  private rewind(): void {
    const back = this.kit.body.trail.find((p) => this.walkable(p.x, p.y));
    if (!back) return;
    this.blinkFlash.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
    this.blinkT = 0;
    this.kit.body.pos.copy(back);
    this.kit.body.vel.set(0, 0);
    this.kit.body.trail.length = 0;
    this.cb.audio.playPulse(330, 0.1, 'sawtooth');
  }

  private fireBlink(): void {
    for (const dist of [3.6, 3, 2.4]) {
      const t = this.kit.body.pos.clone().addScaledVector(this.kit.body.facing, dist);
      if (!this.walkable(t.x, t.y)) continue;
      this.blinkFlash.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
      this.blinkT = 0;
      this.kit.body.pos.copy(t);
      this.kit.resolveMove(this.kit.body.pos.clone(), true);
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
      this.kit.body.twinPos = null;
      this.cb.audio.playPulse(300, 0.08, 'sine');
      return;
    }
    this.twin = buildHero(true);
    this.kit.body.twinPos = this.kit.body.pos.clone();
    if (this.boons.has('illusory')) {
      const ahead = this.kit.body.pos.clone().addScaledVector(this.kit.body.facing, 6);
      if (this.walkable(ahead.x, ahead.y)) this.kit.body.twinPos.copy(ahead);
    }
    this.twin.root.position.set(this.kit.body.twinPos.x, 0, this.kit.body.twinPos.y);
    this.twin.root.rotation.y = Math.atan2(this.kit.body.facing.x, this.kit.body.facing.y);
    this.root.add(this.twin.root);
    this.cb.audio.playPulse(600, 0.1, 'sine');
  }

  private updatePlates(): void {
    let pressedCount = 0;
    for (const p of this.plates) {
      const on =
        Math.hypot(this.kit.body.pos.x - p.pos.x, this.kit.body.pos.y - p.pos.y) < 0.8 ||
        (this.kit.body.twinPos !== null && Math.hypot(this.kit.body.twinPos.x - p.pos.x, this.kit.body.twinPos.y - p.pos.y) < 0.8);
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
      if (c.opened && this.boons.has('aksina') && Math.hypot(this.kit.body.pos.x - c.x, this.kit.body.pos.y - c.z) < 1.4) {
        // Akṣīṇa-mahānasa: the casket that never runs out
        const now = performance.now();
        const last = this.refilled.get(c) ?? 0;
        if (now - last > 60000) {
          this.refilled.set(c, now);
          collectPetals(this.arcade, 3, this.petalsPerHeart());
          this.toast('The casket is full again! +3 petals', 1.8);
        }
      }
      if (c.opened || c.hidden) continue;
      if (Math.hypot(this.kit.body.pos.x - c.x, this.kit.body.pos.y - c.z) < 1.1) {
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
    if (Math.hypot(this.kit.body.pos.x - x, this.kit.body.pos.y - z) < 3) {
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
      if (w.ally > 0) {
        this.updateAlly(w, dt);
        continue;
      }
      if (w.still > 0) {
        w.still -= dt; // Mauna: it hangs still, and can't hurt anyone
        w.vel.set(0, 0);
        w.mesh.position.set(w.pos.x, 0.8, w.pos.y);
        continue;
      }
      const to = new THREE.Vector2(this.kit.body.pos.x - w.pos.x, this.kit.body.pos.y - w.pos.y);
      const d = to.length();
      const lost = this.kit.body.bushForm || this.kit.body.videhaT > 0 || (this.boons.has('tara') && this.kit.body.dusk);
      const slow = (this.boons.has('ruta') ? 0.67 : 1) * (this.kit.body.dreamT > 0 ? 0.5 : 1) * (this.boons.has('jvalana') && d < 2.5 ? 0.5 : 1);
      const aura = w.mesh.children[0] as THREE.Sprite;
      aura.material.color.setHex(this.boons.has('aparanta') && d < 3 ? 0xff2a4a : 0x6a2aa8);
      const desired =
        d < (this.boons.has('wuwei') ? 3 : 7.5)
          ? lost
            ? new THREE.Vector2(Math.cos(w.phase * 0.4 + w.mesh.id), Math.sin(w.phase * 0.33 + w.mesh.id)).multiplyScalar(0.9)
            : to.normalize().multiplyScalar(this.kit.body.wardT > 0 ? -chase * 1.8 : chase * slow)
          : new THREE.Vector2(Math.cos(w.phase * 0.4 + w.mesh.id), Math.sin(w.phase * 0.33 + w.mesh.id)).multiplyScalar(0.9);
      w.vel.lerp(desired, Math.min(1, dt * 2));
      w.pos.addScaledVector(w.vel, dt);
      if (Math.hypot(w.pos.x, w.pos.y) > ISLAND_R) w.pos.multiplyScalar(ISLAND_R / Math.hypot(w.pos.x, w.pos.y));
      if (d < 0.55 + this.kit.radius() && this.has('touch') && this.kit.body.flyT <= 0) {
        // Divine Touch: the doubt becomes a lotus
        w.alive = false;
        w.respawn = 7;
        this.dropPetal(w.pos.x, w.pos.y);
        this.cb.audio.playPulse(880, 0.06, 'sine');
        continue;
      }
      const steady = this.boons.has('kurma') && this.kit.body.vel.length() < 0.2;
      if (d < 0.55 + this.kit.radius() && this.kit.body.hopT < 0 && this.kit.body.wardT <= 0 && !this.kit.body.bushForm && this.kit.body.diveT < 0 && this.kit.body.flyT <= 0 && this.kit.body.videhaT <= 0 && !steady && this.arcade.grace <= 0) {
        if (this.boons.has('advandva') && this.arcade.hearts <= 1) {
          this.arcade.grace = 1; // beyond opposites: the last heart can't be taken
          this.hintOnce('advandva', 'The doubt reached for your last heart… and found nothing to take.');
          continue;
        }
        if (this.boons.has('pratistambha') && (this.stopNext = !this.stopNext)) {
          this.arcade.grace = 1;
          this.toast('Stopped! (Pratiṣṭambha)', 1.2);
          continue;
        }
        const hit = takeHit(this.arcade);
        if (hit.landed) {
          this.cb.audio.playErrorThud();
          if (this.boons.has('kayasampat')) this.arcade.grace *= 2;
          if (!this.boons.has('garima')) this.kit.body.knock.copy(to.lengthSq() > 0 ? to.clone().normalize().multiplyScalar(9) : new THREE.Vector2(0, 9));
          if (hit.fainted) {
            if (!this.boons.has('svacchanda')) this.respawnAtStart();
            if (this.boons.has('bardo')) this.arcade.grace = 6;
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
      const d = Math.hypot(this.kit.body.pos.x - p.pos.x, this.kit.body.pos.y - p.pos.y);
      const pull = this.boons.has('odor') ? 16 : this.has('petalwind') ? 9 : 2.4;
      if (d < pull) p.pos.lerp(this.kit.body.pos, Math.min(1, dt * (d < 2.4 ? 5 : 2)));
      if (d < 0.7 + this.kit.radius()) {
        p.taken = true;
        this.root.remove(p.mesh);
        const { healed } = collectPetals(this.arcade, this.boons.has('kamavasayita') ? 2 : 1, this.petalsPerHeart());
        this.cb.audio.playPulse(1046 + (this.arcade.petals % 5) * 120, 0.05, 'sine');
        if (healed) this.toast('+1 ♥', 1.4);
      }
    }
    if (this.petals.length > 60) this.petals = this.petals.filter((p) => !p.taken);
  }

  private respawnAtStart(): void {
    this.kit.reset(START, START_FACING);
  }

  // ───────────── Look ─────────────

  private animate(dt: number, elapsed: number): void {
    // Ajita
    const targetScale = this.kit.body.size === 'tiny' ? 0.42 : this.kit.body.size === 'giant' ? 1.9 : 1;
    this.scaleNow += (targetScale - this.scaleNow) * Math.min(1, dt * 10);
    const hopLen = this.kit.hopLength();
    const hopY = this.kit.body.hopT >= 0 ? Math.sin((this.kit.body.hopT / hopLen) * Math.PI) * 1.3 * (hopLen / 0.55) ** 0.5 : 0;
    this.wardGlow.position.set(this.kit.body.pos.x, 1, this.kit.body.pos.y);
    this.wardGlow.material.opacity = Math.min(0.75, this.kit.body.wardT) * (0.8 + Math.sin(elapsed * 9) * 0.2);
    for (const m of this.memories) m.glow.material.opacity = 0.35 + Math.sin(elapsed * 2 + m.pos.x) * 0.2;
    const moving = this.kit.body.vel.length() > 0.4;
    const bob = moving ? Math.abs(Math.sin(this.kit.body.walkPhase * 2)) * 0.08 : Math.sin(elapsed * 2) * 0.015;
    const sitDrop = (this.kit.body.sitting ? -0.35 : 0) + (this.kit.body.flyT > 0 ? 1.8 + Math.sin(elapsed * 3) * 0.15 : 0);
    this.glow.position.set(this.kit.body.pos.x, 1.2, this.kit.body.pos.y);
    this.glow.material.opacity = this.boons.has('jvalana') ? 0.35 + Math.sin(elapsed * 4) * 0.08 : 0;
    const sink = sitDrop + (this.kit.body.diveT >= 0 ? -Math.sin(Math.min(1, this.kit.body.diveT / 1.0) * Math.PI) * 1.9 : 0);
    this.hero.root.position.set(this.kit.body.pos.x, hopY + bob * this.scaleNow + sink, this.kit.body.pos.y);
    this.hero.root.visible = !this.kit.body.bushForm && (this.kit.body.rainbowT < 0 || this.kit.body.rainbowT < 2.5) && (this.kit.body.videhaT <= 0 || Math.floor(elapsed * 6) % 2 === 0);
    this.bush.visible = this.kit.body.bushForm;
    this.bush.position.set(this.kit.body.pos.x, 0, this.kit.body.pos.y);
    if (this.kit.body.rainbowT >= 0) {
      // the rainbow body: the hero fades into a light that cycles through every colour
      this.kit.body.rainbowT += dt;
      this.rainbowGlow.position.set(this.kit.body.pos.x, 1.4, this.kit.body.pos.y);
      this.rainbowGlow.material.color.setHSL((elapsed * 0.3) % 1, 0.9, 0.65);
      this.rainbowGlow.material.opacity = Math.min(1, this.kit.body.rainbowT * 0.5);
      this.rainbowGlow.scale.setScalar(3 + this.kit.body.rainbowT * 1.5);
    }
    this.hero.root.scale.setScalar(this.scaleNow * HERO_LOOK);
    this.hero.root.rotation.y = Math.atan2(this.kit.body.facing.x, this.kit.body.facing.y);
    const swing = moving ? Math.sin(this.kit.body.walkPhase * 2) * 0.5 : 0;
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
      this.pulseRing.position.set(this.kit.body.pos.x, 0.2, this.kit.body.pos.y);
      this.pulseRing.scale.setScalar(0.3 + t * this.pulseReach());
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      if (t >= 1) this.pulseT = -1;
    }
    if (this.echoT >= 0) {
      this.echoT += dt;
      const t = this.echoT / 1.1;
      this.echoRing.position.set(this.kit.body.pos.x, 0.15, this.kit.body.pos.y);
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
    this.duskMix += ((this.kit.body.dusk ? 1 : 0) - this.duskMix) * Math.min(1, dt * 2.5);
    const m = this.duskMix;
    const bg = SKY.dawn.bg.clone().lerp(SKY.dusk.bg, m);
    (this.scene.background as THREE.Color).copy(bg);
    if (this.scene.fog) this.scene.fog.color.copy(bg);
    this.hemi.color.copy(SKY.dawn.hemiSky).lerp(SKY.dusk.hemiSky, m);
    this.hemi.groundColor.copy(SKY.dawn.hemiGround).lerp(SKY.dusk.hemiGround, m);
    const lit = this.boons.has('clearlight') ? m * 0.3 : m; // Clear Light: dusk never gets dark
    this.hemi.intensity = THREE.MathUtils.lerp(SKY.dawn.hemi, SKY.dusk.hemi, lit);
    this.sun.color.copy(SKY.dawn.sun).lerp(SKY.dusk.sun, m);
    this.sun.intensity = THREE.MathUtils.lerp(SKY.dawn.sunI, SKY.dusk.sunI, lit);
    this.bridge.visible = m > 0.05;
    (this.bridge.material as THREE.MeshStandardMaterial).opacity = m * 0.9;

    // water, grass, portals, little living things
    for (const w of this.windies) w.update(elapsed, m);
    (this.fireflies.material as THREE.PointsMaterial).opacity = Math.max(m, this.boons.has('devakrida') ? 0.7 : 0) * 0.95;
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
      w.mesh.rotation.y = Math.atan2(this.kit.body.pos.x - w.pos.x, this.kit.body.pos.y - w.pos.y);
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
        this.kit.body.pos.x + Math.cos(a) * 0.9 * s + this.kit.body.facing.y * 0.3,
        1.6 * s + 0.5 + Math.sin(elapsed * 3.1) * 0.2,
        this.kit.body.pos.y + Math.sin(a) * 0.7 * s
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
    const want0 = (this.kit.body.size === 'giant' ? 1.3 : this.kit.body.size === 'tiny' ? 0.75 : 1) * (this.kit.body.farsight ? (this.boons.has('dibbacakkhu') ? 3.8 : 2.6) : 1);
    this.zoomNow += (want0 - this.zoomNow) * Math.min(1, dt * 3);
    const zoom = this.zoomNow;
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog && 'near' in fog) {
      fog.near = 34 * zoom;
      fog.far = 90 * zoom;
    }
    const look = new THREE.Vector3(this.kit.body.pos.x, 0.6, this.kit.body.pos.y - 1.2);
    this.camTarget.lerp(look, Math.min(1, dt * 6));
    const want = this.camTarget.clone().add(new THREE.Vector3(0, 11.5 * zoom, 9.2 * zoom));
    this.camera.position.lerp(want, Math.min(1, dt * 5));
    this.camera.lookAt(this.camTarget);
    this.sun.position.set(this.kit.body.pos.x + 18, 30, this.kit.body.pos.y + 14);
    this.sun.target.position.set(this.kit.body.pos.x, 0, this.kit.body.pos.y);
  }

  private snapCamera(): void {
    this.camTarget.set(this.kit.body.pos.x, 0.6, this.kit.body.pos.y - 1.2);
    this.camera.position.copy(this.camTarget).add(new THREE.Vector3(0, 11.5 * this.zoomNow, 9.2 * this.zoomNow));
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
    else if (near === 'twelfth') prompt = '<kbd>SPACE</kbd> STEP INTO THE TWELFTH DIRECTION';
    else if (near !== null) {
      const meta = GATES[near];
      const again = gateState(near, this.cleared) === 'cleared' ? ' AGAIN' : '';
      prompt = `<kbd>SPACE</kbd> ENTER ${meta.dimTag}${again} · ${meta.title}`;
    }
    const hearts = String(this.arcade.hearts);
    const ab = ABILITIES.map((a) => `${a.id}:${this.has(a.id) ? 1 : 0}`).join(',') + `|${this.kit.body.size}|${this.kit.body.dusk}|${this.twin ? 1 : 0}|${this.kit.body.farsight}|${this.kit.body.wardT > 0}|${this.kit.body.bushForm}|${this.kit.body.sitting}|${this.selected}|${[...this.boons].join(',')}|${this.kit.body.flyT > 0}|${this.kit.body.videhaT > 0}|${this.kit.body.dreamT > 0}`;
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
    const picks = this.pickList();
    const sel = picks[this.selected] ?? '';
    const tags = GATES.map((m) => m.dimTag);
    this.abilitiesEl.innerHTML = ABILITIES.map((a) => {
      const got = this.has(a.id);
      const on = (a.id === 'size' && this.kit.body.size !== 'normal') || (a.id === 'timefold' && this.kit.body.dusk) || (a.id === 'twin' && !!this.twin) || (a.id === 'farsight' && this.kit.body.farsight) || (a.id === 'ward' && this.kit.body.wardT > 0) || (a.id === 'kamarupa' && this.kit.body.bushForm) || (a.id === 'samadhi' && this.kit.body.sitting);
      const dim = dimLabel(a.fromStage, tags);
      return `<div class="ow-slot${got ? '' : ' locked'}${on ? ' active' : ''}${sel === a.id ? ' selected' : ''}" ${got ? `data-power="${a.id}"` : ''} title="${got ? `${dim} · ${a.name}\n${a.siddhi}\n${a.what}\n(click to use)` : `A power of ${dim}. Walk that world to find it.`}">
        ${got ? ABILITY_ICONS[a.id] : '<span class="ow-slot-q">?</span>'}
        <span class="ow-slot-key">${a.key || 'ALWAYS'}</span></div>`;
    }).join('');
    const keyed = BOONS.filter((b) => b.codes.length && this.boons.has(b.id));
    const onBoon = (id: BoonId) => (id === 'flight' && this.kit.body.flyT > 0) || (id === 'videha' && this.kit.body.videhaT > 0) || (id === 'dream' && this.kit.body.dreamT > 0);
    const held = ABILITIES.filter((a) => this.has(a.id)).length + this.boons.size;
    this.boonsEl.innerHTML =
      keyed
        .map(
          (b) => `<div class="ow-slot ow-boon${onBoon(b.id) ? ' active' : ''}${sel === `b:${b.id}` ? ' selected' : ''}" data-power="b:${b.id}" title="${b.name}\n${b.siddhi}\n${b.what}\n(click to use)">
        <span class="ow-boon-glyph">✦</span><span class="ow-slot-key">${b.key}</span></div>`
        )
        .join('') + `<div class="ow-siddhi-count" title="Siddhis held: powers from the worlds, boons from villagers and shrines">✦ ${held} / ${ABILITIES.length + BOONS.length} SIDDHIS</div>`;
    const selName = sel ? (sel.startsWith('b:') ? boonInfo(sel.slice(2) as BoonId).name : abilityInfo(sel as AbilityId).name) : '';
    this.selectedEl.innerHTML = sel
      ? `<kbd>,</kbd> <b>${selName}</b> <kbd>.</kbd> &nbsp;·&nbsp; scroll to choose · <kbd>CLICK</kbd> to use`
      : '';
    this.selectedEl.classList.toggle('hidden', !sel);
  }

  dispose(): void {
    for (const [t, type, fn] of this.listeners) t.removeEventListener(type, fn);
    this.listeners = [];
    this.hud.classList.add('hidden');
    this.toastEl.classList.add('hidden');
    this.kit.dispose();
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
