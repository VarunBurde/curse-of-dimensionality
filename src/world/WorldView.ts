import { CLOSE, clear, inFrame } from '../core/world/Photo';
import { ISLET, type Islet } from '../core/world/Islet';
import { liveIslet } from './IsletArt';
import { FabledView } from './FabledView';
import type { Companion } from '../core/world/Companion';
import { buildWarrior } from '../entities/Warrior';
import { DOUBT } from '../entities/DoubtArmour';
import type { FoeRig } from '../entities/FoeModels';
import { REACH, CAMPS, LASTS, RUNS, TENTS, slamOf, wyrmOf, type Foe, type Rank } from '../core/world/Camps';
import { PLUNGE, ROLL } from '../core/world/Fight';
import { sway } from '../core/world/Feel';
import * as THREE from 'three';
import { SEA, ground, steep, terrainAt } from '../core/world/Land';
import { apart, beside, gap } from '../core/world/Globe';
import { bend, dipAt, horizonAt, planet } from '../render/Planet';
import { lightAt } from '../core/world/Sun';
import { COILS, CREASES, budOver, BLUE, RHYTHM, DRUMS, FALLS, FERRY, MURAL, PAPERS, PER_DRUM, STEPS, STILL_FOR, plates, shivers } from '../core/world/Ascents';
import { ALLY, BIKE, FOLK, QUESTS, SEEDS, STEEDS, giantRidden } from '../core/world/Towns';
import { GIANTS, THIRD, type Giant } from '../core/world/Giants';
import { ARMS, BEAT, noteAt, BOW, CHAKRA, FAMILIES, fly, loose, type Shot } from '../core/world/Arms';
import { CHAMPIONS, DEEDS, type Deer } from '../core/world/Deeds';
import { forge, lightOf } from '../entities/Smithy';
import { BladeTrail, disposeMeshes } from '../entities/Swordplay';
import { Sidestep } from '../core/world/Street';
import { Downpour } from './Downpour';
import { RallyCar } from '../render/RallyCar';
import { Motorbike } from '../render/Motorbike';
import { SEAT } from '../entities/WindSash';
import { PLANTED, type Eras } from '../core/world/Eras';
import { RAMP } from '../core/world/Ramps';
import { HideArt, type HideGame } from './HideArt';
import { TagArt, type TagGame } from './TagArt';
import { Slipstream } from './Slipstream';
import { OutlandLife } from './OutlandLife';
import { MODES, borne, type Explorer, reaches } from '../core/world/Explorer';
import { REACH as REACH_DOWN, WAVE } from '../entities/Gestures';
import type { Solid } from '../core/world/Solid';
import type { Realm } from '../core/world/Realm';
import { ArenaPost } from '../render/ArenaPost';
import { paintedSky } from '../render/ArenaWorld';
import { beast } from '../render/Fauna';
import { HumanCharacter, RETRY, loadHumanAssets } from '../entities/HumanCharacter';
import { RiggedPerson } from '../earth/EarthHumans';
import { PLAYER_COLORS } from '../net/CoopSession';
import { Batch } from '../roads/Archipelago';
import { Wild } from './Wild';
import { Wilds } from './Wilds';
import { WyrmBody } from '../render/WyrmBody';
import { DREAD, ECHO, LANES, MAUL, WYRMS } from '../core/world/Wyrms';
import { STALLS } from '../core/world/Larder';
import type { Thrown } from '../core/world/Axe';
import { Missiles, carryTrail, type Thrower } from './Missiles';
import { PEOPLE } from '../core/world/People';
import { WONDERS, crownOf } from '../core/world/Countries';
import { pavedAt, WorldArt } from './WorldArt';
import { Footprints } from './Footprints';
import { StoryView } from './StoryView';
import { MistWall } from './MistWall';
import { TownPowers } from './TownPowers';
import { AMBLE, type JourneyRun } from '../core/world/Journey';
import type { Take } from '../core/world/Film';
import type { BanyanRun } from '../core/world/BanyanRun';
import type { Circuit } from '../core/world/Circuit';
import type { Treasure } from '../core/world/Hunt';
import type { Gate } from '../core/world/Race';
import { drawChests } from './HuntArt';
import { drawRings } from './RingArt';
import { Ring } from '../core/world/Rings';
import { drawMade, drawRally } from './RallyCourse';
import { drawBanyan } from './BanyanCourse';

export interface Figure {
  x: number;
  y: number;
  z: number;
  face: number;
  mode: number;
  speed: number;
  small: boolean;
  flip: boolean;
  layer: number;
  steed: number;
  /** Which cut of three, times ten, plus the seconds left of it. */
  swing: number;
  roll: number;
  down: boolean;
  /** Which of the arms, what is being played (−1: nothing), what is at work on them (AURA), and how the motorbike lies.
   * For whoever sits behind (AURA.pillion), `pitch` is which motorbike it is. */
  arm: number;
  tune: number;
  aura: number;
  car?: boolean;
  /** While climbing, mantle progress and ledge height. A roll uses spin for direction.
   * A dive uses −1 and the distance left to fall, then the shock radius on foot. */
  pitch: number;
  spin: number;
  fly: boolean;
  /** Their axe, while it is out of the hand: which it is, how (0 out, 1 stuck, 2 coming back), and where. */
  axe?: { arm: number; how: number; x: number; y: number; z: number; face: number } | null;
  /** The hand it should be in is empty; strike is held, and the weapon rings. */
  bare?: boolean;
  rings?: boolean;
  /** …and before that, while it gathers. */
  winds?: boolean;
  /** The astral body, while it is out of the other. */
  spirit?: { x: number; y: number; z: number; face: number } | null;
}
/** Slower than this, someone stands where they are. */
export const STILL = 0.4;
const RIDING = MODES.indexOf('ride'),
  DUST: Record<string, number> = { snow: 0xffffff, desert: 0xe2c48a };
export const AURA = { ghost: 1, great: 2, veil: 4, shield: 8, raised: 16, feather: 32, astral: 64, aim: 128, pillion: 256, rush: 512, skid: 1024, whirl: 2048, horn: 4096, /** (the power in use plus one, in the four bits from here up) */ deed: 8192, bare: 131072, rings: 262144, winds: 524288, guard: 1048576, car: 2097152, brake: 4194304, reverse: 8388608, radiant: 16777216, past: 33554432, future: 67108864 };

/** The sky through a day: top, horizon, sun, far ridges, stars, light colour and strength. */
const HOURS: { at: number; top: number; horizon: number; sun: number; ridge: number; stars: number; key: number; power: number; fill: number }[] = [
  { at: 0, top: 0x2d76b9, horizon: 0xffe0b7, sun: 0xffdd99, ridge: 0x827c95, stars: 0, key: 0xffd49c, power: 3.7, fill: 1.65 },
  { at: 0.42, top: 0x2f70b4, horizon: 0xd6e0dc, sun: 0xffe8b8, ridge: 0x7a94a4, stars: 0, key: 0xffe6bc, power: 3, fill: 1.4 },
  { at: 0.56, top: 0x3a4a86, horizon: 0xf0a468, sun: 0xffa850, ridge: 0x7a5668, stars: 0.15, key: 0xffb070, power: 2.5, fill: 1.1 },
  { at: 0.66, top: 0x101c42, horizon: 0x3a5484, sun: 0x9ab4ff, ridge: 0x1c2a48, stars: 1, key: 0x9db8ff, power: 1.35, fill: 1 },
  { at: 0.88, top: 0x142450, horizon: 0x4a6694, sun: 0xb4c4ff, ridge: 0x223252, stars: 1, key: 0xa6bcff, power: 1.35, fill: 1 },
  { at: 0.95, top: 0x46609c, horizon: 0xf2b894, sun: 0xffc890, ridge: 0x80708c, stars: 0.2, key: 0xffcaa0, power: 2.2, fill: 1.1 },
];
export const DAY = 720;
const CLOTH = new Set(TENTS.map((t) => t.solid));
/** Colours of 4D's sheets and 7D's creases. */
export const SHEETS = [0xff8a6a, 0x6fd8ff, 0xc89aff];
const FOLDS = [0xff6a5a, 0x5ad0ff, 0xffd25a, 0xd88aff];
const GOLD = 0xffc65c;
/** What hangs about a wyrm: its own breath, gone to smoke. */
const haze = (hex: number): number => new THREE.Color(hex).lerp(new THREE.Color(0x4a4652), 0.72).getHex(),
  HAZE = WYRMS.map((w) => haze(w.breath));
/** Seconds a wyrm that has yielded stays bowed, before it goes; and the lake that is Kāliya's. */
const BOWS = 5.6,
  LAKE = { x: 10, z: 180 };
const UP = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
/** A riddle's three lamps: red, blue, gold. */
/** (Their voices are not part of their looks.) */
const FACES = PEOPLE.map(({ voice: _, ...look }) => look);
export const LAMPS = [0xff6a5a, 0x5ab0ff, 0xffd25a];
const BOSSES = [0x8a7a4a, 0x2a5a42, 0x7a2a5a, 0x7a4a22, 0x2a3a7a, 0x4a2a6a, 0x3a5a22, 0x1f4a6a, 0x4a7a8a, 0x5a3a6a, 0x8a3a5a, 0x1a1420];
const LOOKS: Record<Solid['look'], number> = {
  stone: 0xb9ab95, dark: 0x5d5868, gold: 0xe0b35a, scale: 0x3f8a6a, paint: 0xf3d389, ink: 0x14121e, glass: 0x3d5878, wood: 0x7a5636, leaf: 0x6fae52, petal: 0xf0a8bc, water: 0x5fc8e0, light: 0xcfe8ff, house: 0, plank: 0xa87c50,
};

/** Backed against a wall, the view tips over you by this much more, and looks this far ahead of you for each radian of it: that is the room it needs. */
const OVER = 1.1;
const LEAN = 0.8;

export class WorldView {
  readonly scene = new THREE.Scene();
  private downpour = new Downpour(this.scene);
  private readonly sight = new THREE.Frustum();
  private readonly clipMatrix = new THREE.Matrix4();
  private readonly linkBounds = new THREE.Sphere();
  private street = Array.from({ length: 3 }, () => new THREE.PointLight(0xffac56, 0, 12, 1.72));
  private litAt: (THREE.Vector3 | null)[] = [null, null, null];
  readonly cam = new THREE.PerspectiveCamera(56, 1, 0.12, 1500);
  yaw = Math.PI;
  pitch = 0.24;
  punch = 0;
  warp = 0;
  shake = 0;
  private dist = 6.4;
  private follow = 0.73;
  private compression = 0;
  private landing = 1;
  private near = 1;
  private t = 0;
  readonly art: WorldArt;
  private wild: Wild;
  readonly wilds: Wilds;
  /** The wyrms at their lairs, then those who carry somebody (three for each player). */
  private wyrms: (WyrmBody | undefined)[] = [];
  private keepers: (RiggedPerson | undefined)[] = [];
  /** My own axe, and one for each friend's. */
  axe: Thrown | null = null;
  private hewn: { arm: number; g: THREE.Group; turn: number; stuck: boolean; since: number; x: number; y: number; z: number; wake: BladeTrail }[] = [];
  private crowns = WONDERS.map(crownOf);
  private story: StoryView;
  private wall: MistWall;
  /** What the towns' powers look like. */
  readonly towns = new TownPowers();
  private rock = new Batch(this.scene);
  private live = new Batch(this.scene);
  private sky: ReturnType<typeof paintedSky>;
  private key = new THREE.DirectionalLight();
  private hemi = new THREE.HemisphereLight(0xffffff, 0x665544, 1);
  private post?: ArenaPost;
  private env?: THREE.WebGLRenderTarget;
  private fog = new THREE.Fog(0xffffff, 110, 950);
  private dip = { value: 0 };
  private heroes: (HumanCharacter | undefined)[] = [];
  private tracks = new Footprints(this.scene);
  private floors = [0, 1, 2].map(() => ({ nx: 0, ny: 1, nz: 0, dx: 0, dz: 0 }));
  private boot = new THREE.Vector3();
  stepped = false;
  private wings: THREE.Mesh[] = [];
  private foes: (FoeRig | undefined)[] = [];
  private idleLook = 0;
  private folk: (RiggedPerson | undefined)[] = [];
  private steeds: THREE.Group[] = [];
  private goats: { shy?: number; g: THREE.Group; x: number; z: number }[] = [];
  private loading = new Set<string>();
  /** After a failed download: it may be asked for again, but not at once. */
  private again = (key: string) => (): unknown => setTimeout(() => this.loading.delete(key), RETRY);
  private size = new THREE.Vector2();
  private close: Solid[] = [];
  private aim = new THREE.Vector3();
  private want = new THREE.Vector3();
  /** Where that was a frame ago; and how much the view has opened out for speed (0–1). */
  private wanted = new THREE.Vector3();
  private rush = 0;
  private ca = new THREE.Color();
  private cb = new THREE.Color();
  private mine: Figure | null = null;
  private slot = 0;
  private hum: number[] = [];
  /** 6D: which side each bud was last seen on, and when it changed. */
  private sides: number[] = [];
  private sprung: number[] = [];
  /** The power each player is using, and for how long. */
  /** What each says with their body, and for how much longer. */
  private signed = [0, 1, 2].map(() => ({ kind: -1, left: 0 }));
  sign(slot: number, kind: number, secs: number): void {
    if (this.signed[slot]) Object.assign(this.signed[slot], { kind, left: secs });
  }
  /** Photo mode: the middle of who is in the picture, and how far they are spread. */
  posing: { x: number; y: number; z: number; wide: number } | null = null;
  /** What the body says when no power is in use, or −1. */
  private bodily(i: number, f: Figure, dt: number): number {
    const s = this.signed[i];
    s.left -= dt;
    if (MODES[f.mode] !== 'walk' || f.down || f.roll || f.swing) return -1;
    if (f.speed < STILL && !f.small && !f.flip && this.climbers.some((g) => g !== f && g.layer === f.layer && !g.small && !g.flip && reaches(f, g))) return REACH_DOWN;
    return s.left > 0 ? s.kind : -1;
  }
  private climbers: Figure[] = [];
  private acts = [0, 1, 2].map(() => ({ deed: -1, since: 0, left: 0 }));
  private puffs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; c: number; k: number }[] = [];
  private alive = true;
  private cars: (RallyCar | undefined)[] = [];
  private bikes: (Motorbike | undefined)[] = [];
  private tilt = new THREE.Quaternion();
  private seat = new THREE.Vector3();
  private deer?: THREE.Group;
  /** What friends have loosed: only to be seen. Their own screens say what it hits. */
  private flying: { shot: Shot; who: number }[] = [];
  private was = [0, 0, 0];
  /** Seconds a weapon stays in the hand after its last blow. */
  private out = [0, 0, 0];
  /** Set by the run each frame: my own shots, which quest place is next, and where a fold would land. */
  shots: Shot[] = [];
  next = -1;
  /** 1 → 0 while the stone sounds that is to be answered. */
  sung = 0;
  /** The golden deer, while she is hunted; and places friends have pointed at. */
  quarry: Deer | null = null;
  /** Creatures that somebody has called, by who called them. */
  pals: readonly Companion[][] = [];
  private fabled = new FabledView(this.scene, (x, z) => this.realm.hidden(x, z));
  islet: Islet | null = null;
  eras: Eras | null = null;
  /** A game of tag: who is it (their circle dull while they must still stand). */
  tag: TagGame | null = null;
  /** How it feels to be in it: how near whoever is it has come (0–1), the last half minute, and a second wind. */
  chase: { heat: number; late: boolean; wind: boolean } | null = null;
  private tagArt = new TagArt(this.scene);
  private hideArt = new HideArt(this.scene);
  /** A game of hide and seek under way, or nothing. */
  hiding: HideGame | null = null;
  private slip = new Slipstream(this.scene);
  private life = new OutlandLife(this.scene);
  /** A catch: the fire leaps from one to the other, and breaks over whoever it reaches. */
  caught(from: { x: number; y: number; z: number } | null, to: { x: number; y: number; z: number }): void {
    this.tagArt.caught(from, to);
  }
  /** While held, the eye looks back the way you came. Only the picture turns: `look` and `yaw`, which one steers by, stay. */
  behind = false;
  /** Which way the picture itself looks: `look`, but for a look behind. */
  readonly sees = new THREE.Vector3(0, 0, -1);
  /** How far the light has gone over to the past's, and to the future's; and how tall each planted tree is drawn. */
  private then = { past: 0, future: 0 };
  private grown: number[] = [];
  private calm = false;
  beacons: { x: number; z: number; hue: number }[] = [];
  /** Tip the view this far, unless the player looks elsewhere first. */
  lift: number | null = null;
  /** Hidden things the astral body sees. */
  shine: { x: number; y?: number; z: number }[] = [];
  private spirits: (HumanCharacter | null)[] = [null, null, null];
  private ghosts = [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ color: PLAYER_COLORS[i], transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
  /** Where to go: an arrow over my own head points there. */
  bound: { x: number; y: number; z: number } | null = null;
  spot: { x: number; y: number; z: number } | null = null;
  private eased = 0;
  /** Whom the player's aim is on, and whether it is a bow's: over the shoulder. */
  locked: Foe | null = null;
  course: BanyanRun | null = null;
  circuit: Circuit | null = null;
  /** The gates of a race I am making. */
  making: readonly Gate[] = [];
  /** Treasures to draw, and from how far they are seen. */
  chests: readonly Treasure[] = [];
  chestsFar = 0;
  readonly ring = new Ring();
  sighting = false;
  private shoulder = 0;
  private fight = 1;
  /** Which way the camera looks, for folds. */
  readonly look = new THREE.Vector3(0, 0, -1);

  constructor(
    private realm: Realm,
    private me: Explorer,
    private journey: JourneyRun
  ) {
    this.art = new WorldArt(me);
    this.story = new StoryView(this.scene, realm, me);
    this.wall = new MistWall(this.scene, realm);
    this.wild = new Wild(this.scene);
    this.wilds = new Wilds(this.scene, realm);
    this.sky = paintedSky(HOURS[0], 900);
    this.sky.renderOrder = 100;
    this.sky.material.uniforms.uOpenWorld.value = 1;
    this.sky.material.uniforms.uDir.value = new THREE.Vector3(); // (its own: the arenas share theirs)
    this.live.seeThrough(this.art.focus);
    this.sky.material.uniforms.uFoot.value = 1; // (the far sea is pure haze)
    // On a globe the horizon lies lower the higher one is: the foot of the painted sky goes down with it, and what is
    // overhead stays. It is drawn behind everything, however far the land reaches.
    this.sky.material.uniforms.uDip = this.dip;
    this.sky.material.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }';
// (the sun is moved the same way, so that it is still seen where its light comes from)
      sh.fragmentShader =
        'uniform float uDip; vec3 sunAt; vec3 lowered(vec3 v){ return normalize(vec3(v.x, v.y + uDip * (1. - v.y) / (1. + uDip), v.z)); }\n' +
        sh.fragmentShader.replace(/\buDir\b/g, 'sunAt').replace('uRidge,sunAt;', 'uRidge,uDir;').replace('vec3 dir = normalize(d);', 'vec3 dir = lowered(normalize(d)); sunAt = lowered(uDir);');
    };
    this.sky.material.customProgramCacheKey = () => 'sky-of-a-globe';
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.05;
    const s = this.key.shadow.camera;
    s.left = s.bottom = -38;
    s.right = s.top = 38;
    s.near = 1;
    s.far = 190;
    s.updateProjectionMatrix();
    this.scene.fog = this.fog;
    this.scene.add(this.sky, this.key, this.key.target, this.hemi, this.art.group);
    // What never moves is laid down once.
    for (const a of realm.ascents) if (![0, 1, 4, 5, 11].includes(a.dim)) for (const x of a.solids) if (!x.shared && !(a.dim === 6 && x.look === 'leaf' && x.r < 2) && !(a.dim >= 7 && x.look === 'light')) this.piece(this.rock, x);
    for (const x of realm.ascents[0].solids.slice(0, DRUMS + 1)) this.piece(this.rock, x);
    for (const x of realm.ascents[4].solids) if (x.layer === undefined) this.piece(this.rock, x);
    for (const r of realm.ramps) {
      // a wedge of timber on the hillside, gold along the edges, and blue marks that say which way
      for (let i = 0; i < RAMP.boards; i++) {
        const s = ((i + 0.5) * RAMP.long) / RAMP.boards,
          x = r.x + r.dx * s,
          z = r.z + r.dz * s,
          y = r.y + ((i + 1) * RAMP.high) / RAMP.boards,
          deep = RAMP.long / RAMP.boards;
        this.rock.add('block', i % 2 ? 0xa87c50 : 0x966c44, x, (y + r.y - 5) / 2, z, r.dx ? deep : RAMP.wide * 2, y - r.y + 5, r.dz ? deep : RAMP.wide * 2);
        for (const w of [-1, 1]) {
          const px = x + r.dz * w * RAMP.wide,
            pz = z + r.dx * w * RAMP.wide;
          this.rock.add('block', GOLD, px, y + 0.1, pz, r.dx ? deep : 0.22, 0.3, r.dz ? deep : 0.22);
          if (i % 3 === 2) this.rock.add('block', 0x5e4129, px, (y + r.y - 5) / 2, pz, 0.3, y - r.y + 5, 0.3);
        }
        if (i % 3 === 1) this.rock.add('dash', 0x8ff0ff, x, y + 0.03, z, r.dx ? 0.5 : RAMP.wide * 1.1, 0.04, r.dz ? 0.5 : RAMP.wide * 1.1);
      }
    }
    this.rock.commit();
    for (const b of STEEDS) {
      const g = beast(b.kind, b.name.includes('red') ? 0xa8603c : b.name.includes('grey') ? 0x8f8c88 : b.name.includes('white') ? 0xe6dcc8 : b.kind === 'cow' ? 0xc4b596 : undefined);
      g.scale.setScalar(b.kind === 'deer' ? 1.5 : 1.2);
      this.steeds.push(g);
      this.scene.add(g);
    }
    for (const p of QUESTS[1].spots) {
      const g = beast('goat');
      this.scene.add(g);
      this.goats.push({ g, x: p.x, z: p.z });
    }
    // (always there, dark by day: lights that come and go make every material compile anew)
    this.scene.add(this.beam, ...this.street);
    this.yaw = Math.atan2(-Math.sin(me.face), -Math.cos(me.face));
    this.wanted.copy(this.aim.set(me.x, me.y + 1.5, me.z));
    this.eased = me.y;
  }

  /** Arrived somewhere else in one step: do not sweep the camera across the land. */
  snap(face?: number): void {
    if (face !== undefined) this.yaw = Math.atan2(-Math.sin(face), -Math.cos(face));
    this.wanted.copy(this.aim.set(this.me.x, this.me.y + 1.5, this.me.z));
    this.eased = this.me.y;
  }

  /**
   * I have gone over the seam, and my own numbers have jumped by this much: everything that remembers a place jumps with me,
   * so that the next picture is the one that would have come anyway. (What stands in the homeland stays: it is far off then.)
   */
  shift(dx: number, dz: number): void {
    if (!dx && !dz) return;
    const go = (p: { x: number; z: number } | null | undefined): void => {
      if (p) (p.x += dx), (p.z += dz);
    };
    for (const p of [this.cam.position, this.aim, this.want, this.wanted]) go(p);
    for (const list of [this.puffs, this.waves]) for (const p of list) go(p);
    for (const f of this.flying) go(f.shot);
    for (const h of this.hewn) if (h) go(h), go(h.g.position), carryTrail(h.wake, dx, dz);
    this.tagArt.shift(dx, dz);
    this.life.shift(dx, dz);
    this.tracks.shift(dx, dz);
    this.missiles.shift(dx, dz);
    for (const h of [...this.heroes, ...this.spirits]) if (h) go(h.group.position), carryTrail(h['wield']?.trail, dx, dz);
    for (const w of this.wyrms.slice(WYRMS.length)) if (w) {
      for (const q of w['nodes']) go(q);
      go(w.seat), go(w.mouth), go(w['chest']);
    }
    for (const f of this.wild['flocks']) go(f);
    for (const g of this.towns['going']) go(g);
    for (const c of this.towns['coats']) go(c);
    this.key.position.x += dx;
    this.key.position.z += dz;
    go(this.key.target.position);
    this.beam.position.x += dx;
    this.beam.position.z += dz;
    go(this.beam.target.position);
    this.cam.updateMatrixWorld(); // (names are put on the glass before the next picture is taken)
  }

  turn(dx: number, dy: number, zoom: number): void {
    if (dx || dy) (this.idleLook = 0), (this.lift = null);
    this.yaw -= dx * 0.0042;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0034, -0.95, 1.25);
    this.dist = THREE.MathUtils.clamp(this.dist + zoom * 0.7, 3.4, 13);
  }

  impact(x: number, z: number, strength: number): void {
    this.heroes[this.me.slot]?.impact(x, z, strength);
  }

  land(force: number): void {
    this.compression = force;
    this.landing = 0;
  }

  burst(x: number, y: number, z: number, c: number, n: number, k = 3): void {
    for (let i = 0; i < n && this.puffs.length < 260; i++) {
      const a = Math.random() * 6.3,
        u = Math.random();
      this.puffs.push({ x, y, z, vx: Math.cos(a) * k * u, vy: k * (0.4 + Math.random()), vz: Math.sin(a) * k * u, life: 0.9, max: 0.9, c, k: 0.022 + 0.03 * Math.random() });
    }
  }

  private piece(b: Batch, s: Solid): void {
    const c = LOOKS[s.look],
      h = s.y1 - s.y0,
      y = (s.y0 + s.y1) / 2;
    if (s.look === 'house') return;
    if (!s.r) {
      b.add('block', c, s.x, y, s.z, s.hx * 2, h, s.hz * 2);
      if (s.look === 'glass' && h > 3) {
        // the spire: gold veins round every step
        for (const at of [s.y1 - 0.1, s.y1 - 2.4]) b.add('dash', GOLD, s.x, at, s.z, s.hx * 2 + 0.05, 0.08, s.hz * 2 + 0.05);
        // ribs of brighter glass, a star at every corner
        for (const e of [-1, 1]) for (let k = -2; k <= 2; k++) {
          b.add('block', 0x6f9cc4, s.x + (k * s.hx) / 2.5, y, s.z + e * s.hz, 0.22, h, 0.3);
          b.add('block', 0x6f9cc4, s.x + e * s.hx, y, s.z + (k * s.hz) / 2.5, 0.3, h, 0.22);
        }
        for (const e of [-1, 1]) for (const g of [-1, 1]) b.add('jewel', 0xbfe6ff, s.x + e * (s.hx - 0.5), s.y1 + 0.55, s.z + g * (s.hz - 0.5), 0.3, 0.6, 0.3);
      }
      return;
    }
    b.add('drum', c, s.x, y, s.z, s.r, h, s.r);
    if (s.look === 'stone' && s.a >= 7) {
      // isles taper to a root of rock, with a green cap
      b.add('drum', s.a === 7 ? 0x7fae58 : 0x9ed0c8, s.x, s.y1 + 0.02, s.z, s.r * 0.97, 0.1, s.r * 0.97);
      // what grows on the rim, out of the way of feet
      for (let k = 0; k < 7; k++) {
        const w = k * 0.9 + s.x,
          q = s.r * 0.93;
        b.add('leaf', s.a === 7 ? (k % 2 ? 0x6fa04a : 0xe89ab0) : k % 2 ? 0x5fb8b0 : 0xd8f4ff, s.x + Math.sin(w) * q, s.y1 + 0.14, s.z + Math.cos(w) * q, 0.42, 0.3 + (k % 3) * 0.1, 0.42, w);
        if (s.a === 9) b.add('thorn', 0x7fc8d8, s.x + Math.sin(w) * s.r, (s.y0 + s.y1) / 2, s.z + Math.cos(w) * s.r, 0.34, 1.5, 0.34, w, 0, Math.PI / 2 - 0.3);
      }
      if (s.a === 7) b.add('crown', 0x8d8172, s.x, s.y0 - 1.6, s.z, s.r * 0.95, 3.4, s.r * 0.95, 0, Math.PI);
    } else if (s.look === 'leaf') b.add('drum', 0x9fd070, s.x, s.y1 + 0.01, s.z, s.r * 0.7, 0.06, s.r * 0.7);
    else if (s.look === 'wood') for (let i = 0; i < 46; i++) {
      // the wish tree's crown, over the last branch
      const a = i * 2.4,
        r = 4 + ((i * 1.7) % 9);
      b.add('leaf', i % 3 ? 0x5f9a48 : 0xe8a0b8, s.x + Math.cos(a) * r, s.y1 + 2 + ((i * 0.73) % 6), s.z + Math.sin(a) * r, 2.1, 1.5, 2.1, a);
    }
  }

  // ── every frame ────────────────────────────────────────────────────────
  draw(renderer: THREE.WebGLRenderer, dt: number, slot: number, figures: (Figure | null)[], calm: boolean): void {
    this.t += dt;
    this.calm = calm;
    const me = figures[slot]!.spirit ?? this.me,
      b = this.live;
    this.daylight(renderer, me, calm, dt);
    this.art.update(this.t, this.take?.to.x ?? me.x, this.take?.to.z ?? me.z);
    this.art.focus.value.set(me.x, me.y + 1.1, me.z);
    for (let i = 0; i < this.art.brush.value.length; i++) {
      const f = figures[i], brush = this.art.brush.value[i];
      if (!f || f.flip) brush.w = 0;
      else brush.set(f.x, f.y, f.z, f.small ? 0.36 : f.aura & AURA.great ? 1.35 : f.roll || MODES[f.mode] === 'ride' ? 1.12 : 0.8);
    }
    b.begin();
    this.marks(b);
    drawRings(b, this.ring, this.realm.whole, this.t, dt, me.x, me.z, calm);
    if (this.chests.length && !this.take) drawChests(b, this.chests, this.t, me.x, me.z, this.chestsFar);
    if (this.making.length) drawMade(b, this.making, me.x, me.z);
    else if (this.circuit && !this.take) drawRally(b, this.circuit, me.x, me.z);
    if (this.course && !this.take) drawBanyan(b, this.course, this.me, this.yaw, this.t, calm);
    this.wild.draw(b, dt, this.t, me, this.sky.material.uniforms.uStars.value as number);
    this.life.draw(b, dt, this.realm.clock, me, this.sky.material.uniforms.uStars.value as number, this.me.weather, figures, calm);
    b.eye = this.eye;
    this.wilds.draw(b, dt, this.t, me, this.realm.quarry);
    this.lamps(b);
    for (let i = 0; i < 3; i++) this.rides[i] = this.carrier(figures[i]);
    this.fabled.draw(b, dt, this.t, this.realm.clock, me, calm, this.pals, this.cam.position, this.rides);
    if (this.islet && Math.hypot(me.x - ISLET.x, me.z - ISLET.z) < 230) liveIslet(b, this.islet, me, this.t, dt, calm);
    this.orchard(b, dt);
    this.herd(dt, figures);
    this.crowd(dt, figures);
    this.camps(b, dt);
    this.deeds(b);
    b.eye = this.eye;
    this.story.eye.copy(this.cam.position);
    if (!this.eras?.era) this.story.draw(b, dt, this.t, this.journey, this.fog.color);
    this.wall.draw(dt, this.t, this.fog.color);
    this.towns.draw(b, dt, this.t, figures);
    this.tracks.begin(dt);
    this.ridden(dt, figures);
    const driver = this.me.pillion ? figures.find(f => f === this.me.pillion) : null;
    this.headlight(driver ?? figures[slot]!);
    this.mounts(b, dt, figures);
    this.giants(b, dt, figures);
    this.loosed(b, dt, figures, slot);
    this.axes(b, dt, figures, slot);
    this.heroes.forEach((h) => h && (h.group.visible = false));
    this.wings.forEach((w) => (w.visible = false));
    this.mine = figures[slot]!;
    this.slot = slot;
    this.stepped = false;
    this.climbers.length = 0;
    for (const f of figures) if (f && MODES[f.mode] === 'climb') this.climbers.push(f);
    figures.forEach((f, i) => f && (this.hiding?.guises[i] ?? -1) < 0 && this.figure(i, f, dt));
    this.hideArt.draw(this.t, this.hiding, figures, me, calm);
    this.tracks.commit();
    this.spirits.forEach((h) => h && (h.group.visible = false));
    figures.forEach((f, i) => f?.spirit && this.astral(b, i, f, f.spirit, dt));
    for (const s of this.shine) b.add('dash', 0xffffff, s.x, (s.y ?? ground(s.x, s.z)) + 25, s.z, 0.09, 50, 0.09, this.t);
    this.pointer(b, figures[slot]!);
    if (this.locked) {
      const f = this.locked,
        y = this.realm.floor(f.x, f.z),
        w = f.kind === 8 ? 2.6 : 1.05;
      b.add('ring', 0xff5a3a, f.x, y + 0.08, f.z, w + 0.06 * Math.sin(this.t * 7));
      for (let i = 0; i < 4; i++) b.add('ember', 0xff5a3a, f.x + Math.cos(this.t * 1.5 + i * 1.571) * w, y + 0.12, f.z + Math.sin(this.t * 1.5 + i * 1.571) * w, 0.09, 0.22, 0.09);
    }
    this.dust(b, dt);
    this.camera(dt, figures[slot]!, calm);
    if (this.take) this.film(this.take, calm ? 0 : dt);
    // (a friend who rides through the lens would be all there is to see)
    else for (let i = 0; i < 3; i++) {
      const o = figures[i],
        by = i === slot || !o ? 99 : Math.hypot(o.x - this.cam.position.x, o.y + 0.9 - this.cam.position.y, o.z - this.cam.position.z),
        own = this.heroes[i];
      if (by > 3.2 || (!o!.car && by > 1.9)) continue;
      if (own) own.group.visible = false;
      const ride = o!.steed < BIKE ? undefined : o!.car ? this.cars[o!.steed - BIKE]?.group : this.bikes[o!.steed - BIKE]?.group;
      if (ride) ride.visible = false;
    }
    this.tagArt.draw(b, dt, this.t, this.tag, figures, slot, this.cam, renderer.getSize(this.size).y, this.fog.far, calm);
    if (this.tagArt.felt) this.felt = this.tagArt.felt, this.feltFor = 0;
    this.slip.update(this.me.vx, this.me.vy, this.me.vz, borne(this.me.mode) && !this.take ? this.lifted : 0, 1 - 0.7 * (this.sky.material.uniforms.uStars.value as number), calm || !borne(this.me.mode) || !!this.take);
    this.sky.position.copy(this.cam.position); // (it is always about the eye: one frame behind, at speed, it would swim)
    planet.from(this.cam);
    this.downpour.update(this.cam, this.realm.clock, this.me.weather, calm);
    const size = renderer.getSize(this.size),
      aspect = size.x / Math.max(1, size.y);
    if (Math.abs(this.cam.aspect - aspect) > 0.001) {
      this.cam.aspect = aspect;
      this.cam.updateProjectionMatrix();
    }
    this.ascents(b);
    b.commit();
    if (!this.post) {
      // (made now, and never on first sight: their bodies take a moment to put together)
      WYRMS.forEach((_, n) => !this.realm.ally(n) && !this.wyrms[n] && this.long(n, n, 1.28).hide());
      this.post = new ArenaPost(renderer, this.scene, this.cam, this.key, this.sky.material.uniforms.uDir.value);
      this.post.warm(this.scene, this.cam);
    }
    // being hunted closes the picture in a little; a second wind, and a catch, light its edges for a moment
    this.post.heat = this.take || !this.chase ? 0 : this.chase.heat;
    const hit = this.feltFor < 0.6 ? (1 - this.feltFor / 0.6) ** 1.6 : 0;
    if (this.felt > 0) this.post.rim(1, 0.2, 0.07, 0.95 * hit);
    else if (this.felt < 0) this.post.rim(1, 0.62, 0.22, 0.6 * hit);
    if (!hit && this.lifted > 0.01) this.post.rim(1, 0.68, 0.3, 0.6 * this.lifted);
    this.post.punch = Math.max(this.post.punch, this.punch);
    this.post.warp = Math.max(this.post.warp, this.warp);
    this.punch = this.warp = 0;
    this.post.render(dt, calm);
    planet.from(null);
  }

  /** The lamp of every wonder: a grey bud until someone climbs up to it, then a light seen from afar. */
  private lamps(b: Batch): void {
    this.crowns.forEach((c, i) => {
      const far = Math.hypot(c.x - this.me.x, c.z - this.me.z);
      if (far > 420) return;
      const lit = this.realm.shines(i),
        y = c.y + 0.9 + 0.1 * Math.sin(this.t * 1.6 + i);
      if (lit) b.star(0xffe2a0, c.x, y, c.z, 0.6);
      else b.add('jewel', 0xa8b4c0, c.x, y, c.z, 0.3, 0.48, 0.3, this.t * 0.7);
      if (far < 90) for (let k = 0; k < 2; k++) b.add('ring', lit ? GOLD : 0xdfe8f0, c.x, y, c.z, 0.55 + k * 0.16, 1, 0.55 + k * 0.16, this.t * (k ? -0.8 : 0.6), k ? 1.1 : 0.4);
      if (lit) b.add('dash', 0xffe2a0, c.x, y + 11, c.z, 0.07, 22, 0.07, this.t);
    });
  }

  /** Keep the light count fixed so driving past a lamp never recompiles materials.
   * A lit lamp gets a little extra range before yielding its slot to another. */
  private streetLights(x: number, y: number, z: number, night: number, dt: number): void {
    for (let i = 0; i < this.street.length; i++) {
      const light = this.street[i];
      let best = 24 * 24, lamp = null;
      if (night > .01) for (const p of this.art.lanterns) {
        if (Math.abs(p.x - x) > 24 || Math.abs(p.z - z) > 24) continue;
        const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 - (p === this.litAt[i] ? 18 : 0);
        if (d < best && (p === this.litAt[i] || !this.litAt.includes(p))) {
          best = d;
          lamp = p;
        }
      }
      if (this.litAt[i] !== lamp && light.intensity < .15) {
        this.litAt[i] = lamp;
        if (lamp) light.position.copy(lamp);
      }
      const power = lamp && lamp === this.litAt[i] ? night * 25 * (1 - THREE.MathUtils.smoothstep(best, 260, 560)) : 0;
      light.intensity = THREE.MathUtils.damp(light.intensity, power, 15, dt);
    }
  }

  /** What was planted in the past, as tall as this time makes it: it shoots up, or draws in, as you ride from one to another. */
  private orchard(b: Batch, dt: number): void {
    const e = this.eras;
    if (!e) return;
    const slow = 1 - Math.exp(-1.8 * dt);
    this.then.past += (+(e.era < 0) - this.then.past) * slow;
    this.then.future += (+(e.era > 0) - this.then.future) * slow;
    for (let i = 0; i < e.plots.length; i++) {
      const p = e.plots[i],
        far = Math.hypot(p.x - this.me.x, p.z - this.me.z),
        h = (this.grown[i] = (this.grown[i] ?? e.height(i)) + (e.height(i) - (this.grown[i] ?? 0)) * slow);
      if (far > 420 || this.realm.hidden(p.x, p.z)) continue;
      // a bare place that waits for a sapling
      if (e.era < 0 && !e.marks[i]) {
        b.add('disc', 0x5a3d28, p.x, p.y + 0.06, p.z, 0.9);
        b.add('ring', 0x9aff8a, p.x, p.y + 0.09, p.z, 1.3 + 0.12 * Math.sin(this.t * 2.4));
        b.add('dash', 0x9aff8a, p.x, p.y + 12, p.z, 0.06, 24, 0.06);
      }
      if (h < 0.05) continue;
      const r = h * 0.045,
        crown = h * 0.24,
        sway = this.calm ? 0 : Math.sin(this.t * 0.7 + i) * h * 0.006;
      b.add('crown', 0x6a4a30, p.x, p.y + h * 0.34, p.z, r, h * 0.72, r);
      for (let n = 0; n < 5; n++) b.add('crown', 0x5e4129, p.x + Math.cos(n * 1.257 + i) * r, p.y + r * 0.8, p.z + Math.sin(n * 1.257 + i) * r, r * 0.45, r * 2.2, r * 0.45, -n * 1.257 - i, 0.5);
      for (let n = 0; n < 11; n++) {
        const a = n * 2.4 + i,
          out = n ? crown * (0.55 + 0.45 * ((n * 0.37) % 1)) : 0,
          up = h * (0.66 + 0.26 * ((n * 0.618) % 1)) + (n ? 0 : h * 0.1),
          k = crown * (0.52 + 0.2 * ((n * 0.53) % 1));
        b.add('leaf', n % 3 ? (n % 2 ? 0x4f8a48 : 0x6aa552) : 0x86b95e, p.x + Math.cos(a) * out + sway, p.y + up, p.z + Math.sin(a) * out, k, k * 0.72, k, a);
      }
      // its fruit, in the future, until somebody has tasted it
      if (e.era > 0 && e.marks[i] === PLANTED) {
        for (let n = 0; n < 9; n++) b.add('ember', 0xffd070, p.x + Math.cos(n * 0.698) * crown * 0.95 + sway, p.y + h * (0.55 + 0.05 * (n % 3)), p.z + Math.sin(n * 0.698) * crown * 0.95, 0.26, 0.34, 0.26, this.t + n);
        b.star(0xffe2a0, p.x + r + 0.9, p.y + 1.3 + 0.1 * Math.sin(this.t * 1.8), p.z, 0.7);
        b.add('ring', GOLD, p.x, p.y + 0.09, p.z, 3);
      }
    }
  }

  private daylight(renderer: THREE.WebGLRenderer, me: { x: number; y: number; z: number }, calm: boolean, dt: number): void {
    const h = (this.realm.clock / DAY) % 1;
    let i = HOURS.length - 1;
    while (HOURS[i].at > h) i--;
    const a = HOURS[i],
      b = HOURS[(i + 1) % HOURS.length],
      k = (h - a.at) / ((i + 1 < HOURS.length ? b.at : 1) - a.at),
      u = this.sky.material.uniforms,
      mix = (into: THREE.Color, p: number, q: number) => into.copy(this.ca.setHex(p)).lerp(this.cb.setHex(q), k);
    mix(u.uTop.value as THREE.Color, a.top, b.top);
    mix(u.uHorizon.value as THREE.Color, a.horizon, b.horizon);
    mix(u.uSun.value as THREE.Color, a.sun, b.sun);
    mix(u.uRidge.value as THREE.Color, a.ridge, b.ridge);
    u.uStars.value = a.stars + (b.stars - a.stars) * k;
    const weather = this.me.weather, cloud = weather.cloud, night = u.uStars.value as number,
      flash = calm ? 0 : weather.flash,
      top = u.uTop.value as THREE.Color, horizon = u.uHorizon.value as THREE.Color;
    u.uTime.value = this.realm.clock;
    u.uStorm.value = cloud;
    u.uFlash.value = flash;
    top.lerp(this.ca.setHex(0x334f6c).lerp(this.cb.setHex(0x101930), night), cloud);
    horizon.lerp(this.ca.setHex(0xa0b3bc).lerp(this.cb.setHex(0x344461), night), cloud);
    horizon.lerp(this.ca.setHex(0xd19a62), weather.dust * .86).lerp(this.ca.setHex(0xd2e2ec), weather.snow * .6);
    if (!this.take) {
      // (from high up one sees further round the globe, and the haze stands back to where the land goes under)
      const high = Math.min(3.4, Math.max(1, (1.6 * horizonAt(this.cam.position.y - SEA)) / 620));
      this.fog.near = (76 - cloud * 59) * high;
      this.fog.far = (620 - cloud * 424 - 65 * weather.dust) * high;
    }
    this.dip.value = dipAt(this.cam.position.y - SEA);
    const far = Math.max(1500, this.fog.far * 1.1);
    if (Math.abs(far - this.cam.far) > 20) {
      this.cam.far = far;
      this.cam.updateProjectionMatrix();
    }
    // Another time has its own air: the past is amber, the future green and violet, with stars by day.
    const { past, future } = this.then;
    top.lerp(this.ca.setHex(0x8a6a4a).lerp(this.cb.setHex(0x2a1c18), night), 0.62 * past).lerp(this.ca.setHex(0x3a2f80).lerp(this.cb.setHex(0x120c34), night), 0.72 * future);
    horizon.lerp(this.ca.setHex(0xf0c488).lerp(this.cb.setHex(0x5a4230), night), 0.7 * past).lerp(this.ca.setHex(0x86d8c4).lerp(this.cb.setHex(0x1f5a5c), night), 0.7 * future);
    u.uStars.value = Math.max(night, 0.55 * future);
    this.streetLights(me.x, me.y, me.z, (this.eras?.era ?? 0) > 0 ? 0 : Math.max(night, .54 * cloud), dt);
    this.art.dawn(this.eras?.era ?? 0, this.realm.woken, night, u.uHorizon.value as THREE.Color, u.uTop.value as THREE.Color);
    this.fog.color.copy(horizon);
    mix(this.key.color, a.key, b.key);
    this.key.intensity = a.power + (b.power - a.power) * k;
    this.hemi.color.copy(u.uTop.value as THREE.Color).lerp(this.ca.setHex(0xffffff), 0.45);
    this.hemi.groundColor.copy(this.fog.color).multiplyScalar(0.4);
    this.hemi.intensity = a.fill + (b.fill - a.fill) * k;
    const dir = u.uDir.value as THREE.Vector3,
      full = this.key.intensity;
    this.key.intensity *= lightAt(h, dir) * (1 - cloud * .78);
    this.key.color.lerp(this.ca.setHex(0xc0daf4), cloud).lerp(this.ca.setHex(0xffc27a), 0.5 * past).lerp(this.ca.setHex(0xb8f0e0), 0.5 * future);
    this.hemi.intensity += .15 * cloud + 1.04 * flash;
    this.art.weather(weather, dir);
    this.key.target.position.set(me.x, me.y, me.z);
    this.key.position.set(me.x + dir.x * 80, me.y + Math.max(0.35, dir.y) * 80, me.z + dir.z * 80);
    this.sky.position.copy(this.cam.position);
    if (!this.env) {
      const pmrem = new THREE.PMREMGenerator(renderer),
        room = new THREE.Scene();
      room.add(new THREE.Mesh(this.sky.geometry, this.sky.material));
      this.env = pmrem.fromScene(room, 0.02, 1, 1200);
      pmrem.dispose();
      this.scene.environment = this.env.texture;
    }
    this.scene.environmentIntensity = (.18 + .14 * full) * (1 - .36 * cloud);
  }

  /** The parts of the ascents that move, come and go, or glow. */
  private ascents(b: Batch): void {
    const r = this.realm,
      a = r.ascents,
      t = this.t;
    for (let d = 0; d < DRUMS; d++) {
      // the whole platform is the drum: red wood, brass pegs, and a skin that leaps when it is struck
      const p = a[0].rests[d],
        since = r.struck(d),
        ringing = since >= 0 ? Math.exp(-4 * since) : 0,
        deep = d ? 1.2 : 1.5;
      b.add('drum', 0x9a3f2a, p.x, p.y - deep / 2, p.z, 2.47 + 0.05 * ringing, deep * 0.72, 2.47 + 0.05 * ringing);
      b.add('drum', 0xf0e2c4, p.x, p.y + 0.01 + 0.12 * ringing * Math.abs(Math.sin(since * 34)), p.z, 2.4, 0.06, 2.4);
      for (let k = 0; k < 14; k++) {
        const w = (k / 14) * Math.PI * 2;
        b.add('drum', 0xe0b35a, p.x + Math.cos(w) * 2.46, p.y - 0.12, p.z + Math.sin(w) * 2.46, 0.09, 0.16, 0.09);
      }
      if (since < 0) continue;
      for (let k = 0; k < 4; k++) {
        const u = since * 1.5 - k * 0.16;
        if (u > 0 && u < 1) b.add('ring', k % 2 ? 0xffe2a0 : 0x9fd4ff, p.x, p.y + 0.1 + u * 0.5, p.z, 0.4 + 7 * u * (2 - u));
      }
      // the sound itself, running from stone to stone
      const at = since / RHYTHM[d][0],
        from = Math.floor(at);
      if (from < PER_DRUM - 1) {
        const s = a[0].solids[DRUMS + 1 + d * PER_DRUM + from],
          to = a[0].solids[DRUMS + 2 + d * PER_DRUM + from],
          u = at - from;
        b.add('ember', 0xffffff, s.x + (to.x - s.x) * u, s.y1 + (to.y1 - s.y1) * u + 0.5 + 0.9 * Math.sin(Math.PI * u), s.z + (to.z - s.z) * u, 0.22, 0.34, 0.22, t * 6);
      }
    }
    for (let i = 0; i < DRUMS * PER_DRUM; i++) {
      const s = a[0].solids[DRUMS + 1 + i],
        left = r.sounds(Math.floor(i / PER_DRUM), i % PER_DRUM);
      if (s.off) b.add('ring', 0x7ab8ff, s.x, s.y1, s.z, s.r * 0.35);
      else {
        // it leaps out of the air, and warms as its sound dies away
        const age = RHYTHM[Math.floor(i / PER_DRUM)][1] - left,
          k = age < 0.3 ? 0.4 + 2 * age + 0.25 * Math.sin((Math.PI * age) / 0.3) : Math.min(1, 0.7 + left);
        b.add('drum', left < 0.6 ? 0xffb37a : 0xdcecff, s.x, s.y1 - 0.2, s.z, s.r * k, 0.4, s.r * k);
        if (age < 0.5) b.add('ring', 0xffffff, s.x, s.y1 + 0.05, s.z, s.r * (1 + 2.4 * age));
        b.add('ring', 0x9fd4ff, s.x, s.y1 + 0.03, s.z, s.r * (1.02 + 0.1 * Math.sin(t * 9)));
      }
    }
    // Each coil is two high-detail spheres. Keep links that either the
    // camera or the sun sees, including offscreen links casting shadows.
    this.cam.updateMatrixWorld();
    this.sight.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    this.key.updateMatrixWorld();
    this.key.target.updateMatrixWorld();
    this.key.shadow.updateMatrices(this.key);
    const shadow = this.key.shadow.getFrustum(), bounds = this.linkBounds;
    // Ananta: scales, a ridge down his back, and the shivers
    const sh = shivers(r.clock, this.hum, this.me.shiverEvery),
      calm = this.me.mates.length > 0 && r.calmFor(this.me.slot);
    a[1].solids.forEach((s, i) => {
      const last = i === COILS - 1;
      bounds.center.set(s.x, s.y1, s.z);
      bounds.radius = last ? 9 : 3.5; // hood, tongue, and raised fins
      const casts = shadow.intersectsSphere(bounds);
      if (!casts && !this.sight.intersectsSphere(bounds)) return;
      const lit = sh.some((x) => Math.abs(x - i) < 1.1);
      // the shiver runs down him as one smooth wave, and his flanks go in and out as he breathes
      let up = 0;
      for (const x of sh) up += 0.5 * Math.exp(-((x - i) ** 2) / 2.2);
      const wide = s.r * (1.04 + up * 0.16 + 0.025 * Math.sin(t * 1.3 - i * 0.22)),
        turn = Math.atan2(s.x - a[1].x, s.z - a[1].z),
        ball = !casts && this.cam.position.distanceToSquared(bounds.center) > 72 ** 2 ? 'bead' : 'ball';
      if (last) b.add('drum', 0xd8b04a, s.x, s.y1 - 1.05, s.z, s.r, 2.1, s.r);
      else {
        // round flanks over a pale belly, a flat scale to stand on, and a fin outside every other link
        b.add(ball, lit ? (calm ? 0x8fe0ff : 0xffd36a) : i % 4 < 2 ? 0x3f8a6a : 0x2a6a5e, s.x, s.y1 - 1.05 + up, s.z, wide, 1.12, wide);
        b.add(ball, 0xe6d8a4, s.x, s.y1 - 1.5 + up, s.z, s.r * 0.86, 0.95, s.r * 0.86);
        b.add('crown', lit ? 0xffe9a0 : i % 2 ? 0xc9b66a : 0x5fae84, s.x, s.y1 - 0.02 + up, s.z, 1.25, 0.12, 1.25, turn + Math.PI / 8);
        if (i % 2) b.add('thorn', 0xd8b04a, s.x + Math.sin(turn) * s.r, s.y1 - 0.45 + up, s.z + Math.cos(turn) * s.r, 0.2, 0.9 + up, 0.5, turn, 0, 1.15 - up * 0.9);
      }
      if (last) {
        // his face, looking on along the coil
        const on = turn - Math.PI / 2,
          fx = Math.sin(on),
          fz = Math.cos(on),
          hx = s.x + fx * 3.6,
          hz = s.z + fz * 3.6,
          y = s.y1 - 0.75 + 0.12 * Math.sin(t * 1.3),
          blink = t % 4.7 < 0.16 ? 0.12 : 1;
        b.add(ball, 0x3f8a6a, hx, y, hz, 1.75, 1, 2.3, on);
        b.add(ball, 0xe6d8a4, hx + fx * 0.25, y - 0.5, hz + fz * 0.25, 1.4, 0.7, 2.1, on);
        b.add('dash', 0xe0405a, hx + fx * 2.9, y - 0.3, hz + fz * 2.9, 0.14, 0.05, 1.2 + 0.4 * Math.sin(t * 7), on);
        for (const e of [-1, 1]) {
          const ex = hx + fx * 1 + fz * 1.15 * e,
            ez = hz + fz * 1 - fx * 1.15 * e;
          b.add(ball, 0xffe08a, ex, y + 0.45, ez, 0.36, 0.36 * blink, 0.36);
          b.add('ember', 0x1a1210, ex + fx * 0.22 + fz * 0.2 * e, y + 0.48, ez + fz * 0.22 - fx * 0.2 * e, 0.1, 0.28 * blink, 0.1, on);
          b.add('thorn', GOLD, hx - fx * 0.6 + fz * 0.9 * e, y + 1.25, hz - fz * 0.6 - fx * 0.9 * e, 0.22, 1.3, 0.22, on, 0, -0.5);
        }
        for (let k = 0; k < 7; k++) {
          const w = (k - 3) * 0.42,
            f = Math.atan2(s.x - a[1].x, s.z - a[1].z) + Math.PI / 2,
            px = s.x + Math.sin(f + w) * 4.2,
            py = s.y1 + 3.6 - Math.abs(k - 3) * 0.5,
            pz = s.z + Math.cos(f + w) * 4.2,
            // his hood folds away from the lens, so it never hides who has climbed him
            open = THREE.MathUtils.clamp((Math.hypot(px - this.cam.position.x, py - this.cam.position.y, pz - this.cam.position.z) - 6) / 4, 0, 1);
          if (!open) continue;
          b.add('leaf', 0x3f8a6a, px, py, pz, 0.8 * open, 1.6 * open, 0.8 * open, f + w);
          b.add('jewel', GOLD, s.x + Math.sin(f + w) * 3.5, s.y1 + 4 - Math.abs(k - 3) * 0.5, s.z + Math.cos(f + w) * 3.5, 0.14);
        }
      }
    });
    for (const s of a[2].solids) if (s.paint && this.me.mode === 'flat') b.add('dash', s.look === 'ink' ? 0x2a1a3a : 0xffe08a, s.x, (s.y0 + s.y1) / 2, s.z + 0.05, s.hx * 2 + 0.1, s.y1 - s.y0 + 0.08, 0.5);
    for (const s of a[2].solids) if (s.shared) {
      const h = s.y1 - s.y0;
      b.add(this.me.held(s) ? 'block' : 'glass', LOOKS.stone, s.x, (s.y0 + s.y1) / 2, s.z, s.hx * 2, h, s.hz * 2);
    }
    for (const s of a[4].solids) {
      if (s.layer === undefined) continue;
      const c = SHEETS[s.layer],
        y = (s.y0 + s.y1) / 2,
        h = s.y1 - s.y0;
      if (s.layer === this.me.layer && this.me.held(s)) {
        b.add('block', c, s.x, y, s.z, s.hx * 2, h, s.hz * 2);
        b.add('dash', c, s.x, s.y1 + 0.01, s.z, s.hx * 2 + 0.06, 0.05, s.hz * 2 + 0.06);
      } else b.add('glass', c, s.x, y, s.z, s.hx * 2, h, s.hz * 2);
    }
    a[5].solids.forEach((s, i) => {
      if (s.off) return void b.add('ember', 0xffb0c8, s.x, s.y1, s.z, 0.18);
      // (not for whoever held the wheel last)
      if (!this.me.held(s)) return void b.add('ring', 0x6f9cf0, s.x, s.y1 + 0.02, s.z, s.r);
      b.add('drum', i % 5 ? (BLUE.includes(i) ? 0x6f9cf0 : r.stilled ? 0xf8d8e2 : 0xf0a8bc) : 0xe0b35a, s.x, s.y1 - 0.27, s.z, s.r, 0.55, s.r);
      if (i % 5) b.add('ring', BLUE.includes(i) ? 0x8fc0ff : 0xffc0d4, s.x, s.y1 + 0.02, s.z, 3.1);
      // three marks on the rim go round while its wheel turns, and stand while it is held
      if (i % 5) for (let k = 0; k < 3; k++) {
        const w = (BLUE.includes(i) ? r.blue * 2 : r.wheel) * 1.6 + (k * Math.PI * 2) / 3 + i;
        b.add('ember', BLUE.includes(i) ? 0xbfdcff : 0xffe2ec, s.x + Math.cos(w) * 3.1, s.y1 + 0.1, s.z + Math.sin(w) * 3.1, 0.14, 0.22, 0.14);
      }
    });
    if (r.stilled) b.add('ring', 0x8fe0ff, a[5].x, 2 + (24 * r.stillRest) / (STILL_FOR + 4), a[5].z, 11.5);
    a[6].solids.forEach((s, i) => {
      if (i < 7) return;
      const side = Math.floor((i - 7) / 4) % 2,
        n = Math.floor((i - 7) / 8);
      if (this.sides[n] !== r.budSide(n)) (this.sides[n] = r.budSide(n)), (this.sprung[n] = t);
      // the chosen branch opens leaf by leaf, from the bud outward
      const age = Math.min(1, Math.max(0, (t - this.sprung[n] - (i % 4) * 0.06) * 4 + 0.35)),
        k = age + 0.3 * Math.sin(Math.PI * age) * (1 - age);
      if (s.off) b.add('glass', side ? 0xffb8d4 : 0xc8ffb0, s.x, s.y1 - 0.2, s.z, 1.5, 0.3, 1.5, i);
      else if (r.budSide(n) !== side) b.add('drum', Math.sin(t * 30) > 0 ? 0xffffff : side ? 0xe88ab0 : 0x7fc060, s.x, s.y1 - 0.2, s.z, s.r, 0.4, s.r); // going: it still holds for a moment
      else {
        b.add('drum', side ? 0xe88ab0 : 0x7fc060, s.x, s.y1 - 0.2, s.z, s.r * k, 0.4, s.r * k);
        b.add('leaf', 0x5f9a48, s.x, s.y1 - 0.55, s.z, 0.7 * k, 0.4, 0.7 * k, i + (1 - age) * 3);
      }
    });
    a[6].rests.forEach((p, n) => b.add('jewel', r.budSide(n) ? 0xff9ac0 : 0xb8ff9a, p.x, p.y + 1 + 0.12 * Math.sin(t * 2 + n), p.z, 0.32, 0.5, 0.32, t));
    a[7].solids.forEach((s, i) => {
      if (i >= CREASES.length) {
        // a square of paper, edged and creased in the colour it crosses to
        const c = FOLDS[Math.floor((i - CREASES.length) / PAPERS) + 1];
        b.add('dash', c, s.x, s.y1 - 0.08, s.z, s.hx * 2, 0.08, s.hz * 2);
        b.add('dash', 0xe8dfc8, s.x, s.y1 - 0.04, s.z, s.hx * 2 - 0.24, 0.08, s.hz * 2 - 0.24);
        // (as many bars as that colour has, for whoever cannot tell the colours apart)
        const n = Math.floor((i - CREASES.length) / PAPERS) + 2;
        for (let k = 0; k < n; k++) b.add('dash', c, s.x + (k - (n - 1) / 2) * 0.5, s.y1, s.z, 0.12, 0.02, s.hz * 1.3);
        return;
      }
      const c = FOLDS[CREASES[i][3]];
      b.add('ring', c, s.x, s.y1 + 0.12, s.z, 2.6);
      for (let k = 0, n = CREASES[i][3]; k <= n; k++) b.add('dash', c, s.x + (k - n / 2) * 0.5 * Math.cos(this.yaw), s.y1 + 3.2 + 0.2 * Math.sin(t * 2 + i), s.z - (k - n / 2) * 0.5 * Math.sin(this.yaw), 0.16, 1.5, 0.16);
    });
    const aimed = this.me.foldTo(this.look);
    if (aimed >= 0) {
      const s = a[7].solids[aimed];
      for (let k = 0; k < 3; k++) b.add('ring', 0xffffff, s.x, s.y1 + 0.4 + ((t * 2 + k) % 3), s.z, 3.2);
    }
    plates.forEach((p, i) => {
      const held = r.weighed(i);
      b.add('drum', held ? 0xe0b35a : 0x6f9cc4, p.x, p.y + 0.03, p.z, 1.25, 0.08, 1.25);
      b.add('ring', held ? GOLD : 0x8fe0ff, p.x, p.y + 0.1, p.z, 1.2);
      if (!held) b.add('ring', 0x8fe0ff, p.x, p.y + 0.1 + ((t * 0.7 + i * 0.3) % 1), p.z, 0.9);
    });
    STEPS.forEach((_, i) => {
      const s = a[8].solids[a[8].solids.length - STEPS.length + i];
      b.add(s.off ? 'glass' : 'block', s.off ? 0xbfe6ff : 0xe0b35a, s.x, s.y1 - 0.15, s.z, s.hx * 2, 0.3, s.hz * 2);
    });
    for (const set of r.stones) for (const s of set) b.add('block', 0xc9a873, s.x, (s.y0 + s.y1) / 2, s.z, s.hx * 2, s.y1 - s.y0, s.hz * 2);
    if (this.me.grounded && r.ascentAt(this.me.x, this.me.z)?.dim === 8 && r.open(8)) {
      const p = this.me.stoneSpot();
      if (p) b.add('glass', 0xffe0a0, p.x, p.y + 0.62, p.z, 1.6, 1.25, 1.6);
    }
    // Hanumān's mountain: the rope from whoever holds you
    const rope = this.me.rope;
    if (rope)
      for (let i = 0; i <= 14; i++) {
        const k = i / 14;
        b.add('ember', GOLD, this.me.x + (rope.x - this.me.x) * k, this.me.y + 1.2 + (rope.y - this.me.y) * k - Math.sin(k * Math.PI) * 0.7, this.me.z + (rope.z - this.me.z) * k, 0.07, 0.16, 0.07);
      }
    // the ferry of the falls: a gilded keel to stand under, and lamps hung from it to be seen from the island below
    const f = a[9].solids[FERRY];
    b.add('drum', 0x7fc8d8, f.x, f.y1 - 0.9, f.z, f.r, 1.8, f.r);
    b.add('drum', GOLD, f.x, f.y0 + 0.1, f.z, f.r * 0.98, 0.2, f.r * 0.98);
    for (let k = 0; k < 6; k++) b.add('ember', 0xffe9a0, f.x + Math.cos(k * 1.047 + t * 0.4) * f.r, f.y0 - 0.5, f.z + Math.sin(k * 1.047 + t * 0.4) * f.r, 0.14, 0.3, 0.14);
    // the upward falls: threads of water running the wrong way
    for (let i = 0; i < 64; i++) {
      const w = i * 2.399,
        q = FALLS.r * (0.62 + 0.38 * ((i * 0.37) % 1)),
        y = ((t * 9 + i * 7.7) % 48) + 1;
      b.add('ember', i % 3 ? 0x7fdcf2 : 0xd8f8ff, FALLS.x + Math.cos(w) * q, y, FALLS.z + Math.sin(w) * q, 0.07, 1.7, 0.07);
    }
    for (const u of [...a[3].winds, ...a[10].winds])
      for (let i = 0; i < 10; i++) {
        const w = i * 2.4 + t * 1.6,
          f = (t * 0.35 + i / 10) % 1;
        b.add('ember', !this.me.carried(u) ? 0x6a6070 : u.small ? 0xffd0e0 : 0xeaffff, u.x + Math.cos(w) * u.r * 0.8, u.y0 + (u.y1 - u.y0) * f, u.z + Math.sin(w) * u.r * 0.8, 0.06, 0.5, 0.06);
      }
    a[11].solids.forEach((s, i) => {
      const rising = (s.dy ?? 0) > 0.002;
      if (!this.me.held(s)) return void b.add('ring', 0x5f86c8, s.x, s.y1 + 0.04, s.z, s.r * 0.94);
      b.add('drum', i === a[11].solids.length - 1 ? 0xe0b35a : 0xb9cbe0, s.x, s.y1 - 20, s.z, s.r, 40, s.r);
      b.add('ring', i % 8 === 0 ? GOLD : rising ? 0xffffff : 0x5f86c8, s.x, s.y1 + 0.04, s.z, s.r * 0.94);
      if (i % 8 === 0 || i === a[11].solids.length - 1) return;
      // breathing in, light is drawn to the middle; breathing out, it goes to the edge and spills over
      const u = (t * 0.7 + i * 0.13) % 1;
      b.add('ring', rising ? 0xffffff : 0x5f86c8, s.x, s.y1 + 0.05, s.z, s.r * 0.94 * (rising ? 1 - u : u));
      for (let k = 0; k < 4; k++) {
        const w = (k * Math.PI) / 2 + i;
        b.add('ember', rising ? 0xffffff : 0x7fa4e0, s.x + Math.cos(w) * s.r, s.y1 - (rising ? 2.4 * (1 - u) : 2.4 * u), s.z + Math.sin(w) * s.r, 0.05, 0.4, 0.05);
      }
    });
  }

  /** Lights, resting places, seeds and whatever a quest is about. */
  private marks(b: Batch): void {
    const r = this.realm,
      t = this.t,
      here = r.ascentAt(this.me.x, this.me.z);
    for (const a of r.ascents) {
      const s = a.summit,
        lit = r.lit(a.dim),
        open = r.open(a.dim),
        c = lit ? lightOf(a.dim) : open ? 0x8fe0ff : 0x596070;
      b.add('drum', 0x8d8172, s.x, s.y + 0.25, s.z, 0.6, 0.5, 0.6);
      b.star(c, s.x, s.y + 3.3 + 0.15 * Math.sin(t * 1.7), s.z, 0.8);
      // wide enough to steer by from across the land, a thread when you stand under it
      const eye = this.take ? this.take.from : this.me,
        far = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z),
        // the way you are going stands out; the rest pale into the air the farther off they are
        wanted = !lit && !!this.bound && Math.hypot(this.bound.x - s.x, this.bound.z - s.z) < 90,
        first = a.dim === 0 && !r.lights,
        beam = (first ? 1.3 : wanted ? 0.8 : lit ? 0.4 : 0.2) * THREE.MathUtils.clamp((far - 4) / 60, 0.05, 1),
        pale = wanted || first || this.take ? 0 : THREE.MathUtils.clamp((far - 110) / 260, 0, 0.86);
      if (open) b.add('dash', pale ? this.ca.setHex(c).lerp(this.fog.color, pale).getHex() : c, s.x, s.y + 64, s.z, beam, 120, beam);
      if (first) b.add('dash', 0xffffff, s.x, s.y + 64, s.z, beam * 0.45, 120.5, beam * 0.45);
      if (lit) b.add('ring', c, s.x, s.y + 0.6 + ((t * 0.8) % 2), s.z, 1.5);
      if (a !== here) continue;
      a.rests.forEach((p, i) => {
        const at = p.on ? { x: p.on.x, y: p.on.y1, z: p.on.z } : p,
          mine = this.me.rest?.[0] === a.dim && this.me.rest[1] >= i;
        b.add('ring', mine ? 0x5fe3ff : 0xffffff, at.x, at.y + 0.07, at.z, 1.1);
        b.add('ember', mine ? 0x5fe3ff : 0xc0c8d0, at.x + 1.05, at.y + 0.5, at.z, 0.09, 0.2, 0.09);
      });
    }
    SEEDS.forEach((p, i) => {
      if (r.seed(i) || Math.hypot(p.x - this.me.x, p.z - this.me.z) > 160) return;
      b.add('ember', 0xc8ff8a, p.x, p.y + 0.15 * Math.sin(t * 2 + i), p.z, 0.2, 0.3, 0.2, t * 1.4);
      b.add('ring', 0x9aff6a, p.x, p.y - 0.7, p.z, 0.6 + 0.1 * Math.sin(t * 3 + i));
    });
    QUESTS.forEach((q, n) => {
      const who = FOLK[q.who],
        stage = r.questStage(n),
        y = ground(who.x, who.z);
      // (the story's own star is over them already; close by, the words are)
      if (stage !== 3 && (stage !== 1 || r.questLeft(n) < 0) && !(this.journey.beat?.act === 'talk' && this.journey.beat.who === q.who) && Math.hypot(who.x - this.me.x, who.z - this.me.z) > 2.6) b.star(stage === 2 ? 0x8aff9a : GOLD, who.x, y + 2.5 + 0.06 * Math.sin(t * 2), who.z, 0.3);
      q.spots.forEach((p, i) => {
        const got = r.found(n, i),
          on = stage === 1 && r.questLeft(n) > 0 && !got;
        if (q.look === 'lamp') {
          b.add('drum', 0xb06a34, p.x, p.y, p.z, 0.5, 0.22, 0.5);
          if (got) b.add('ember', 0xffc060, p.x, p.y + 0.4, p.z, 0.16, 0.34 + 0.05 * Math.sin(t * 11 + i), 0.16);
        } else if (q.look === 'bell') {
          b.add('block', 0x6d4a2c, p.x, p.y + 1.9, p.z, 1.4, 0.14, 0.16);
          for (const s of [-0.62, 0.62]) b.add('block', 0x6d4a2c, p.x + s, p.y + 0.95, p.z, 0.12, 1.9, 0.12);
          b.add('crown', 0xd9a441, p.x, p.y + 1.4, p.z, 0.36, 0.6, 0.36, 0, got ? 0.25 * Math.sin(t * 7) : 0);
        } else if (q.look === 'well' && got) {
          b.add('drum', 0xc79a5a, p.x, p.y + 0.4, p.z, 1.3, 0.8, 1.3);
          b.add('drum', 0x3fa0c0, p.x, p.y + 0.82, p.z, 1.05, 0.05, 1.05);
        } else if (q.look === 'duck' && !got) {
          const x = p.x + 0.5 * Math.sin(t * 0.5 + i),
            y = p.y + 0.12 + 0.03 * Math.sin(t * 2 + i);
          b.add('leaf', 0xf6f0e0, x, y, p.z, 0.4, 0.24, 0.26);
          b.add('leaf', 0x2f7a4a, x + 0.36, y + 0.32, p.z, 0.15);
          b.add('block', 0xf0a030, x + 0.55, y + 0.3, p.z, 0.2, 0.05, 0.12);
        } else if (q.look === 'honey' && !got) {
          for (let k = 0; k < 3; k++) b.add('leaf', 0xe8a020, p.x, p.y + 0.3 + k * 0.28, p.z, 0.4 - k * 0.1, 0.2, 0.4 - k * 0.1);
          for (let k = 0; k < 4; k++) b.add('ember', 0x2a1a0a, p.x + Math.cos(t * 4 + k * 1.6) * 0.8, p.y + 0.8 + 0.3 * Math.sin(t * 5 + k), p.z + Math.sin(t * 4 + k * 1.6) * 0.8, 0.05);
        } else if (q.look === 'lens' && !got && Math.hypot(p.x - this.me.x, p.z - this.me.z) < 5) {
          b.add('ring', 0xcfeaff, p.x, p.y + 0.5, p.z, 0.3, 0.3, 0.3, t, 0, Math.PI / 2);
          b.add('ember', 0xffffff, p.x, p.y + 0.5, p.z, 0.06 + 0.04 * Math.sin(t * 6));
        } else if (q.look === 'kite' && stage < 2) b.add('jewel', 0xff5a4a, p.x, p.y + 0.9, p.z, 0.8, 0.9, 0.05, 0.4, 0.2 * Math.sin(t * 2));
        if (on && !q.hidden) b.add('dash', 0xffe08a, p.x, p.y + 16, p.z, 0.12, 26, 0.12);
      });
    });
  }

  private herd(dt: number, figures: (Figure | null)[]): void {
    this.steeds.forEach((g, i) => {
      const f = figures.find((q) => q && q.steed === i),
        s = f ?? this.me.steeds[i],
        speed = f?.speed ?? 0,
        y = f ? f.y : ground(s.x, s.z),
        x = beside(s.x, this.me.x), // (left near the seam, it is still close by from the other side)
        z = beside(s.z, this.me.z);
      g.position.set(x, y + Math.abs(Math.sin(this.t * speed * 0.75)) * Math.min(0.28, speed * 0.03), z);
      g.rotation.y = s.face - Math.PI / 2;
      g.rotation.z = speed > 1 ? 0.07 * Math.sin(this.t * speed * 1.5) : 0;
      g.visible = Math.hypot(x - this.me.x, z - this.me.z) < 220;
    });
    const home = FOLK[QUESTS[1].who];
    this.goats.forEach((q, i) => {
      const p = QUESTS[1].spots[i],
        back = this.realm.found(1, i),
        tx = back ? home.x - 3 - i * 1.4 : p.x + Math.sin(this.t * 0.2 + i) * 1.2,
        tz = back ? home.z + 2 + (i % 2) * 2 : p.z + Math.cos(this.t * 0.17 + i) * 1.2,
        dx = tx - q.x,
        dz = tz - q.z,
        d = Math.hypot(dx, dz),
        go = Math.min(d, dt * (back ? 7 : 0.5));
      if ((q.shy = Math.max(0, (q.shy ?? 0) - dt)) > 0) {
        // away from the horn, in hops
        const l = Math.hypot(q.x - this.me.x, q.z - this.me.z) || 1;
        q.x += ((q.x - this.me.x) / l) * 6 * dt;
        q.z += ((q.z - this.me.z) / l) * 6 * dt;
        q.g.rotation.y = Math.atan2(-(q.z - this.me.z), q.x - this.me.x);
        q.g.position.set(q.x, ground(q.x, q.z) + 0.3 * Math.abs(Math.sin(this.t * 9)), q.z);
        return;
      }
      if (d > 0.3) {
        q.x += (dx / d) * go;
        q.z += (dz / d) * go;
        q.g.rotation.y = Math.atan2(-dz, dx);
      }
      q.g.position.set(q.x, ground(q.x, q.z) + (back && d > 1 ? 0.2 * Math.abs(Math.sin(this.t * 9)) : 0), q.z);
    });
  }

  /** Whether the picture now drawn shows what is here, near enough and with nothing before it. */
  shows(x: number, y: number, z: number): boolean {
    const at = new THREE.Vector3(beside(x, this.me.x), y, beside(z, this.me.z)),
      from = this.cam.position;
    if (at.distanceTo(from) > CLOSE || !clear((a, b) => this.realm.near(a, b), from, at)) return false;
    // (nor may I stand before it myself)
    const me = this.me, u = apart(from.x, from.z, me.x, me.z) / (apart(from.x, from.z, at.x, at.z) || 1);
    if (me.mode !== 'ride' && u < 0.95 && apart(from.x + (at.x - from.x) * u, from.z + (at.z - from.z) * u, me.x, me.z) < 0.35) return false;
    return inFrame(at.project(this.cam));
  }
  get showsGoat(): boolean {
    return this.goats.some((q) => this.shows(q.x, ground(q.x, q.z) + 0.6, q.z));
  }
  /** A horn: goats and passers-by get out of the way. (Only a picture: each player sees their own.) */
  honk(x: number, z: number): void {
    for (const q of this.goats) if (Math.hypot(q.x - x, q.z - z) < 16) q.shy = 1.3;
    this.story.honk(x, z);
  }

  /** Townspeople: made when you first come near, and turned toward you as you arrive. */
  private sidestep = FOLK.map(() => new Sidestep());
  private crowd(dt: number, figures: (Figure | null)[]): void {
    const out = this.journey.elder(),
      walker = out ? this.journey.beat!.who : -1;
    FOLK.forEach((home, i) => {
      const p = i === walker ? { ...home, x: out!.x, z: out!.z } : home,
        going = i === walker && out!.going;
      const who = this.folk[i];
      if ((p.late && !this.realm.woken) || this.eras?.era) return void (who && (who.group.visible = false)); // (nobody lives a hundred years to either side)
      const far = Math.hypot(p.x - this.me.x, p.z - this.me.z);
      if (who) who.group.visible = far < 130;
      if (far > 90) return;
      if (!who) {
        if (this.loading.has('folk' + i)) return;
        this.loading.add('folk' + i);
        void loadHumanAssets().then((assets) => {
          if (!this.alive) return;
          const r = new RiggedPerson(assets, { height: p.tall ?? 1.66, dye: p.dye, who: FACES[i] }, i * 3);
          r.group.position.set(p.x, ground(p.x, p.z), p.z);
          this.folk[i] = r;
          this.scene.add(r.group);
        }).catch(this.again('folk' + i));
        return;
      }
      const step = this.sidestep[i];
      if (!going && !this.take) for (const f of figures) {
        if (f && f.steed >= BIKE && (f.aura & AURA.car))
          step.avoid(this.realm, p.x, p.z, f, !!(f.aura & AURA.reverse), !!(f.aura & AURA.horn));
      }
      step.update(dt);
      const x = p.x + step.x, z = p.z + step.z;
      if (who.group.position.x !== x || who.group.position.z !== z) who.group.position.set(x, ground(x, z), z);
      const to = step.speed ? step.face : going ? out!.face : far < 9 ? Math.atan2(this.me.x - p.x, this.me.z - p.z) : i * 1.7,
        d = to - who.group.rotation.y;
      who.group.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * (step.speed ? 14 : 4));
      who.speaking = i === this.speaking;
      who.notice(far);
      // (with one of those at the edge of town, nobody stands easy)
      const near = WYRMS.findIndex((w) => Math.hypot(w.x - p.x, w.z - p.z) < DREAD),
        dread = near >= 0 && !this.realm.ally(near),
        glad = near >= 0 && (this.glad.get(WYRMS[near].town) ?? 0) > this.t;
      // (they stoop and shiver and keep an eye on it; the evening it is over, they dance)
      who.group.rotation.order = 'YXZ';
      who.group.rotation.x = dread && !going ? 0.2 + 0.018 * Math.sin(this.t * 31 + i) : 0;
      if (dread && far >= 9 && !going) who.group.rotation.y = Math.atan2(WYRMS[near].x - p.x, WYRMS[near].z - p.z);
      who.play(step.speed > 3 ? 'run' : step.speed ? 'walk' : who.speaking ? (this.denying ? 'headShake' : 'agree') : dread && !going ? (i % 3 ? 'headShake' : 'sad') : glad && !going ? 'dance' : going ? 'walk' : !who.speaking ? 'idle' : this.denying ? 'headShake' : 'agree');
      who.update(dt, step.speed || (going ? AMBLE : 0), this.articulation);
    });
    STALLS.forEach((s, i) => {
      const far = Math.hypot(s.x - this.me.x, s.z - this.me.z),
        who = this.keepers[i],
        out = !this.eras?.era && !(s.town > 0 && this.realm.trouble(s.town) >= 0);
      if (who) who.group.visible = out && far < 130;
      if (far > 80 || !out) return;
      const x = s.x - Math.sin(s.face) * 0.35,
        z = s.z - Math.cos(s.face) * 0.35;
      if (!who) {
        if (this.loading.has('keeper' + i)) return;
        this.loading.add('keeper' + i);
        void loadHumanAssets().then((assets) => {
          if (!this.alive) return;
          const r = new RiggedPerson(assets, { height: 1.66, dye: s.dye, who: FACES[s.dye] }, i * 2);
          r.group.position.set(x, ground(x, z), z);
          r.group.rotation.y = s.face;
          this.keepers[i] = r;
          this.scene.add(r.group);
        }).catch(this.again('keeper' + i));
        return;
      }
      who.speaking = this.serving === i;
      who.notice(far);
      who.play(this.serving === i ? 'agree' : 'idle');
      who.update(dt, 0);
    });
  }

  /** Whose stall is open on the screen, or −1. */
  serving = -1;
  private figure(i: number, f: Figure, dt: number): void {
    // Both occupants are behind the smoked glass.
    if (MODES[f.mode] === 'ride' && (f.aura & AURA.car)) return;
    const hero = this.heroes[i],
      mode = MODES[f.mode];
    if (!hero) {
      if (this.loading.has('hero' + i)) return;
      this.loading.add('hero' + i);
      void loadHumanAssets().then((assets) => {
        if (!this.alive) return;
        const h = new HumanCharacter(assets, 1.72);
        h.become(i);
        h.group.rotation.y = f.face;
        this.heroes[i] = h;
        this.scene.add(h.group);
        const cloth = new THREE.BufferGeometry();
        cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.35, 0.75, -1.7, 0, -0.45, 0, 0.28, -0.35, 0, 0.35, 0.75, 0, 0.28, -0.35, 1.7, 0, -0.45], 3));
        cloth.computeVertexNormals();
        const wing = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[i], side: THREE.DoubleSide, roughness: 0.7, emissive: PLAYER_COLORS[i], emissiveIntensity: 0.15 }));
        wing.castShadow = true;
        this.wings[i] = wing;
        this.scene.add(wing);
      }).catch(this.again('hero' + i));
      return;
    }
    const g = hero.group,
      riding = mode === 'ride',
      behind = !!(f.aura & AURA.pillion),
      bike = riding ? this.bikes[behind ? f.pitch : f.steed - BIKE] : undefined,
      steed = riding ? this.steeds[f.steed] : undefined,
      mount = behind ? f.pitch - 3 : f.steed - ALLY,
      wyrm = riding && mount >= 0 && mount < WYRMS.length * 3 ? this.wyrms[WYRMS.length + mount] : undefined,
      giant = GIANTS[riding ? giantRidden(behind ? BIKE + f.pitch : f.steed) : -1],
      sun = !!(f.aura & AURA.radiant),
      soars = sun && mode === 'carpet',
      carpet = mode === 'carpet' && !soars,
      ease = Math.min(1, dt * 14);
    g.visible = true;
    const back = steed ? { deer: 0.52, cow: 0.5, yak: 0.5, camel: 1.1 }[STEEDS[f.steed].kind] : 0;
    g.position.set(f.x, (steed ? steed.position.y : f.y) + back + (mode === 'swim' ? 0.7 : 0), f.z);
    g.rotation.order = 'YXZ';
    const turn = Math.atan2(Math.sin(f.face - g.rotation.y), Math.cos(f.face - g.rotation.y));
    g.rotation.y += turn * Math.min(1, dt * 16);
    g.rotation.z += ((f.flip ? Math.PI : carpet || soars ? THREE.MathUtils.clamp(-turn * 1.6, -0.4, 0.4) : mode === 'glide' ? THREE.MathUtils.clamp(-turn * 3, -0.45, 0.45) : 0) - g.rotation.z) * Math.min(1, dt * (mode === 'glide' ? 4 : 9));
    const tilt = mode === 'glide' ? 0.75 : mode === 'swim' ? 1.25 : mode === 'climb' ? -0.035 : carpet ? -f.pitch * 0.6 : soars ? 0.12 + 1.05 * Math.min(1, f.speed / 26) : 0;
    g.rotation.x += Math.atan2(Math.sin(tilt - g.rotation.x), Math.cos(tilt - g.rotation.x)) * ease;
    const k = f.small ? 0.42 : f.aura & AURA.great ? 1.75 : 1;
    // A figure in the painting has no depth at all.
    g.scale.set(THREE.MathUtils.damp(g.scale.x, mode === 'flat' ? 0.05 : k, 12, dt), THREE.MathUtils.damp(g.scale.y, k, 12, dt), THREE.MathUtils.damp(g.scale.z, k, 12, dt));
    if (mode === 'flat' && Math.abs(f.z - MURAL.z) < 1 && Math.abs(f.x - MURAL.x) < MURAL.w) g.position.z = MURAL.z + 0.34;
    const hanging = mode === 'glide',
      climbing = mode === 'climb';
    const out = !!(f.aura & AURA.astral);
    hero.seated = riding || out || carpet;
    hero.lotus = out || carpet;
    hero.carpet = carpet;
    hero.rolling = f.roll > 0;
    hero.parrying = !!(f.aura & AURA.guard);
    hero.plunge = mode === 'air' && f.pitch === -1 ? Math.max(0, f.spin) : mode === 'walk' && f.pitch >= PLUNGE.min && f.swing ? 0 : null;
    hero.wall(climbing ? f.spin : Infinity, climbing ? THREE.MathUtils.clamp(f.pitch, 0, 1) : 0);
    hero.swimming = mode === 'swim';
    if (out) g.position.y -= 0.74;
    hero.radiant(sun && !f.down, dt, this.calm, soars);
    if (soars) {
      // leaning into the wind about the middle of the body, not the feet
      const a = g.rotation.x;
      g.position.x -= Math.sin(f.face) * Math.sin(a) * 0.95;
      g.position.z -= Math.cos(f.face) * Math.sin(a) * 0.95;
      g.position.y += 0.95 * (1 - Math.cos(a)) + (this.calm ? 0 : 0.05 * Math.sin(this.t * 2.1 + i));
    }
    if (carpet) {
      // cross-legged on the scarf, which breathes a little under the weight
      g.position.y += 0.05 * Math.sin(this.t * 2.1 + i) - SEAT * g.scale.y;
      if (f.speed > 4) for (let n = 0; n < 3; n++) {
        const u = (this.t * 1.3 + n / 3) % 1,
          s = n - 1;
        this.live.add('ember', 0xffcf69, f.x - Math.sin(f.face) * (1.2 + u * 1.8) + Math.cos(f.face) * s * 0.6, f.y - 0.05 + 0.12 * Math.sin(this.t * 5 + n * 2), f.z - Math.cos(f.face) * (1.2 + u * 1.8) - Math.sin(f.face) * s * 0.6, 0.05 * (1.1 - u));
      }
    }
    const act = this.acts[i],
      used = (Math.floor(f.aura / AURA.deed) & 15) - 1,
      deed = used < 0 ? this.bodily(i, f, dt) : used,
      again = f === this.mine && this.me.acting > act.left;
    if (deed !== act.deed || again) (act.deed = deed), (act.since = 0);
    else act.since += dt;
    act.left = this.me.acting;
    hero.gesture(deed, act.since);
    if (deed >= 0 && deed < WAVE) this.shown(f, deed, act.since);
    // A threat or an attack draws the weapon. Keep it out between blows.
    this.out[i] = hero.parrying || hero.plunge !== null || f.swing || f.winds || this.hails(i, f) || f.aura & AURA.aim ? 4 : this.out[i] - dt;
    const left = f.swing % 10,
      steel = !f.down && !f.roll && !out && deed < 0 && (mode !== 'ride' || behind) && !climbing && !hanging && !carpet && (this.out[i] > 0 || this.realm.camps.foes.some((o) => o.at === i && !o.down));
    hero.carry(f.arm, steel || !!(f.aura & AURA.raised), Math.floor(f.swing / 10), left, !!(f.aura & AURA.raised), mode === 'flat' || (f.tune >= 0 && f.tune < 3 && ARMS[f.arm].family === 1), !!(f.aura & AURA.aim), !!f.bare, !!f.winds, !!f.bare && this.hails(i, f), this.wheel(i, f));
    this.pounds(i, f, left);
    // what it gathers comes in from round about, and once it rings stays close
    if (f.winds && !f.rings) for (let k = 0; k < 4; k++) {
      const u = 1 - ((this.t * 1.7 + k / 4) % 1),
        a = this.t * 3 + k * 1.571;
      this.live.add('ember', lightOf(ARMS[f.arm].dim), f.x + Math.cos(a) * (0.3 + u), f.y + 1.1 + 0.5 * u * Math.sin(k * 2.4), f.z + Math.sin(a) * (0.3 + u), 0.045 * (1.2 - u), 0.11 * (1.2 - u), 0.045 * (1.2 - u));
    }
    if (f.rings) for (let k = 0; k < 3; k++) this.live.add('ember', lightOf(ARMS[f.arm].dim), f.x + Math.cos(this.t * 7 + k * 2.1) * 0.62, f.y + 1.05 + 0.35 * Math.sin(this.t * 5 + k), f.z + Math.sin(this.t * 7 + k * 2.1) * 0.62, 0.07, 0.16, 0.07);
    if (f.tune >= 0) {
      const beat = this.realm.clock / BEAT;
      hero.perform(f.tune, beat, noteAt(f.tune, Math.floor(beat)) > 0);
    } else hero.perform(null);
    hero.steer(bike && !behind ? bike.bars : null);
    if (bike) {
      // Seated on the machine, sharing its every tilt.
      bike.tilt(this.tilt);
      g.quaternion.setFromAxisAngle(UP, f.face).multiply(this.tilt);
      g.position.copy(bike.group.position).add(this.seat.set(0, behind ? 0.0 : -0.1, behind ? -0.66 : -0.3).applyQuaternion(g.quaternion));
      g.position.add(this.seat.copy(bike.shift).applyAxisAngle(UP, f.face));
      if (!behind) g.rotateX(0.3);
    }
    if (wyrm) {
      // astride, just behind the heads (and a friend behind that)
      g.position.copy(wyrm.seat);
      g.position.x -= Math.sin(f.face) * (behind ? 0.7 : 0);
      g.position.z -= Math.cos(f.face) * (behind ? 0.7 : 0);
      g.position.y -= 0.42;
    }
    if (giant) {
      // high on its back, wherever that leans (and a friend behind)
      const nose = behind ? 0 : -f.pitch * (f.fly ? 0.7 : 1);
      this.seat.set(0, giant.seat - 0.42, behind ? -0.75 : 0).applyAxisAngle(ACROSS, nose).applyAxisAngle(UP, f.face);
      g.position.set(f.x, f.y, f.z).add(this.seat);
    }
    if (f.roll > 0) {
      // Head over heels, about the middle of the body.
      const u = THREE.MathUtils.smoothstep(1 - f.roll / ROLL, 0.05, 0.96),
        a = u * Math.PI * 2 * (f.spin < 0 ? -1 : 1);
      g.rotation.x = a;
      g.position.y += 0.76 * (1 - Math.cos(a));
      g.position.x -= Math.sin(f.face) * 0.76 * Math.sin(a);
      g.position.z -= Math.cos(f.face) * 0.76 * Math.sin(a);
      g.rotation.y = f.face;
    } else if (f.down) {
      g.rotation.x = -1.45;
      g.position.y += 0.2;
      this.live.add('ring', 0xff6a5e, f.x, f.y + 0.08, f.z, 1.2 + 0.15 * Math.sin(this.t * 4));
    }
    const grounded = mode === 'walk' && !f.flip && !out, floor = this.floors[i];
    hero.floor = grounded && !f.roll && !f.down ? floor : null;
    if (grounded || (i === this.slot && mode === 'air' && !f.flip)) {
      const support = i === this.slot ? this.me.on : null;
      const gap = i === this.slot ? this.me.clearance : 0;
      if (!support && Math.abs(ground(f.x, f.z) - f.y + gap) < 0.12) steep(f.x, f.z, floor);
      else (floor.nx = floor.nz = 0), (floor.ny = 1);
      floor.dx = support?.dx ?? 0;
      floor.dz = support?.dz ?? 0;
      this.boot.set(f.x, f.y, f.z);
      this.tracks.shade(this.boot, f.face, g.scale.y, floor, gap);
    }
    hero.update(dt, carpet || soars || riding || hanging || climbing || f.roll || f.down ? 0 : mode === 'swim' ? 2 : f.speed, 0, mode === 'air' || hanging || soars, hanging, climbing);
    if (hero.footfall(this.boot)) {
      if (i === this.slot) this.stepped = true;
      const soil = terrainAt(f.x, f.z);
      this.boot.y = ground(this.boot.x, this.boot.z);
      if (Math.abs(this.boot.y - f.y) < 0.28 && !(i === this.slot && this.me.on) && !pavedAt(this.boot.x, this.boot.z)) {
        if (soil === 'snow' || soil === 'desert') this.tracks.print(this.boot, g.rotation.y, g.scale.y, floor);
        if (f.speed > 5) this.burst(this.boot.x, this.boot.y + 0.04, this.boot.z, DUST[soil] ?? 0xb8a675, f.speed > 8 ? 4 : 2, f.speed * 0.11);
      }
    }
    const wing = this.wings[i];
    wing.visible = hanging;
    if (hanging) {
      // (it leans with the body, and stays over the hands)
      const over = 2 * Math.sin(g.rotation.z);
      wing.position.set(f.x - Math.cos(g.rotation.y) * over, f.y + 2.15, f.z + Math.sin(g.rotation.y) * over);
      wing.rotation.set(0.12, g.rotation.y, g.rotation.z + 0.06 * Math.sin(this.t * 2.2), 'YXZ');
    }
    this.aura(f);
    if (mode === 'swim') {
      // rings on the water, and a wake while you move
      for (let k = 0; k < 3; k++) {
        const u = (this.t * 0.55 + k / 3) % 1;
        this.live.add('ring', this.ca.setHex(0xb8d4d8).lerp(this.fog.color, u).multiplyScalar(0.9).getHex(), f.x - Math.sin(f.face) * u * Math.min(1, f.speed) * 1.2, SEA + 0.03, f.z - Math.cos(f.face) * u * Math.min(1, f.speed) * 1.2, 0.4 + 1.1 * u);
      }
    }
    if (f.layer) this.live.add('ring', SHEETS[f.layer], f.x, f.y + 0.06, f.z, 0.6);
  }

  /** The light a hill's power makes round whoever uses it, `s` seconds in. */
  private shown(f: Figure, deed: number, s: number): void {
    const b = this.live,
      u = Math.min(1, s / 0.75),
      open = u * (2 - u),
      { x, z } = f,
      y = f.y + 0.9;
    // (what turns a quarter over stands upright, facing the way you do)
    const UPRIGHT = Math.PI / 2;
    if (deed === 1) for (let k = 0; k < 3; k++) b.add('ring', GOLD, x, f.y + 1.5 - k * 0.45 * u, z, 0.3 + (2.6 + k) * open);
    else if (deed === 2) b.add('ring', 0xff9a6a, x, y, z, 0.3 + 1.6 * open, 1, 0.3 + 1.6 * open, 0, 0, UPRIGHT);
    else if (deed === 4) {
      // the edge of the page, going over from one hand to the other
      const a = Math.PI * open;
      for (let k = 1; k < 7; k++) b.add('dash', SHEETS[f.layer], x - Math.cos(f.face) * Math.cos(a) * k * 0.4, f.y + 0.2 + Math.sin(a) * k * 0.4, z + Math.sin(f.face) * Math.cos(a) * k * 0.4, 0.07, 0.07, 1.8, f.face);
    } else if (deed === 5) for (let k = 0; k < 3; k++) b.add('ring', 0x8fe0ff, x, y, z, 0.4 + 6 * open, 1, 0.4 + 6 * open, f.face + k * 1.05, 0, k ? UPRIGHT : 0);
    else if (deed === 6) {
      const c = this.realm.budSide(budOver(f.y)) ? 0xff9ac0 : 0xb8ff9a;
      for (let k = 0; k < 14; k++) {
        const a = k * 0.9 + u * 5,
          far = 0.4 + 1.7 * open * (0.5 + k / 28);
        b.add('ember', c, x + Math.cos(a) * far, f.y + 0.3 + k * 0.13 + u, z + Math.sin(a) * far, 0.1 * (1.2 - u), 0.2 * (1.2 - u), 0.1 * (1.2 - u), a);
      }
    } else if (deed === 7) for (const e of [-1, 1]) for (let k = 0; k < 5; k++) b.add('dash', FOLDS[k % 4], x + Math.cos(f.face) * e * (1 - open) * (1.5 + k), y + 0.4, z - Math.sin(f.face) * e * (1 - open) * (1.5 + k), 0.06, 1.8 * (1 - 0.5 * u), 0.06);
    else if (deed === 9) for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + u * 2;
      b.add('dash', 0x9ad8ff, x + Math.cos(a) * 1.1, y + (f.flip ? 1 : -1) * (-1.4 + 2.8 * open), z + Math.sin(a) * 1.1, 0.05, 0.9 * (1.1 - u), 0.05);
    } else if (deed >= 10) for (let k = 0; k < 3; k++) b.add('ring', 0xffb0d8, x, f.y + 0.1 + k * 0.6, z, 0.3 + (2 + k * 0.4) * (deed === 10 ? 1 - open : open));
  }

  /** Someone out of their body: a figure of light, and the cord that leads home. */
  private astral(b: Batch, i: number, f: Figure, s: { x: number; y: number; z: number; face: number }, dt: number): void {
    const dx = s.x - f.x,
      dy = s.y - f.y,
      dz = s.z - f.z,
      far = Math.hypot(dx, dy, dz);
    b.add('dash', this.ghosts[i].color.getHex(), f.x + dx / 2, f.y + 0.7 + dy / 2, f.z + dz / 2, 0.025, 0.025, far, Math.atan2(dx, dz), 0, -Math.atan2(dy, Math.hypot(dx, dz)));
    for (let k = 0; k < 6; k++) {
      const u = (this.t * 0.35 + k / 6) % 1;
      b.add('ember', 0xffffff, f.x + dx * u, f.y + 0.7 + dy * u, f.z + dz * u, 0.07);
    }
    const h = this.spirits[i];
    if (!h) {
      if (this.loading.has('spirit' + i)) return;
      this.loading.add('spirit' + i);
      void loadHumanAssets().then((assets) => {
        if (!this.alive) return;
        const made = (this.spirits[i] = new HumanCharacter(assets, 1.72));
        made.become(i);
        made.group.traverse((o) => {
          if (o instanceof THREE.Mesh) (o.material = this.ghosts[i]), (o.castShadow = false);
        });
        this.scene.add(made.group);
      }).catch(this.again('spirit' + i));
      return;
    }
    const g = h.group;
    g.visible = true;
    g.rotation.order = 'YXZ';
    g.position.set(s.x, s.y + 0.12 * Math.sin(this.t * 2), s.z);
    const turn = Math.atan2(Math.sin(s.face - g.rotation.y), Math.cos(s.face - g.rotation.y));
    g.rotation.y += turn * Math.min(1, dt * 9);
    g.rotation.x = 0.55;
    h.update(dt, 0, 0, true);
  }

  private tip = new THREE.Vector3();
  private pointer(b: Batch, body: Figure): void {
    const to = this.bound,
      f = body.spirit ? { ...body, ...body.spirit } : body;
    if (!to || this.sighting || this.take || this.posing || MODES[f.mode] === 'flat') return;
    // (somebody to talk to has a star, or the words over their head: one sign is enough)
    if (Math.hypot(to.x - f.x, to.z - f.z) < 9 && FOLK.some((o) => Math.hypot(o.x - to.x, o.z - to.z) < 1)) return;
    const dx = gap(f.x, to.x),
      dy = to.y - f.y,
      dz = gap(f.z, to.z),
      far = Math.hypot(dx, dz) || 1,
      here = far < 4 && Math.abs(dy) < 3,
      over = f.y + (f.flip ? 0.5 : f.small ? 1 : f.aura & AURA.great ? 3.4 : MODES[f.mode] === 'ride' ? 2.35 : 2) + 0.25 + (here ? 0.14 * Math.abs(Math.sin(this.t * 5)) : 0.03 * Math.sin(this.t * 3.4)),
      cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw),
      // Drawn leaning toward the eye: seen from behind, a level arrow is only a dot. Ahead is up, aside is aside.
      side = here ? 0 : (dx * cos - dz * sin) / far,
      ahead = here ? -1 : (-dx * sin - dz * cos) / far,
      lean = 0.8,
      flat = Math.sqrt(1 - lean * lean),
      steep = here ? 0 : THREE.MathUtils.clamp(dy / Math.hypot(far, dy), 0, 0.9);
    // along the arrow (u, v) in its own leaning plane, u to the side and v ahead
    const u = side * (1 - steep),
      v = ahead * (1 - steep) + steep,
      l = Math.hypot(u, v) || 1,
      at = (p: number, q: number): void => {
        const a = (u * p - v * q) / l,
          c = (v * p + u * q) / l;
        this.tip.set(f.x + a * cos - c * flat * sin, over + c * lean, f.z - a * sin - c * flat * cos);
      },
      bar = (p0: number, q0: number, p1: number, q1: number, c: number, k: number): void => {
        at(p0, q0);
        const { x, y, z } = this.tip;
        at(p1, q1);
        const ex = this.tip.x - x,
          ey = this.tip.y - y,
          ez = this.tip.z - z;
        const long = Math.hypot(ex, ey, ez),
          ry = Math.atan2(ex, ez),
          rx = -Math.atan2(ey, Math.hypot(ex, ez));
        b.add('dash', c, x + ex / 2, y + ey / 2, z + ez / 2, 0.07 * k, 0.07 * k, long + 0.04 * k, ry, 0, rx);
        // a dark edge, from just behind: gold on snow is no arrow at all
        b.add('dash', 0x1c1408, x + ex / 2 + this.look.x * 0.09, y + ey / 2 + this.look.y * 0.09, z + ez / 2 + this.look.z * 0.09, 0.14 * k, 0.14 * k, long + 0.12 * k, ry, 0, rx);
      },
      c = here ? 0xffffff : GOLD,
      // a small open arrowhead, smaller still while you are already going that way
      // (…and no bigger on the glass when a wall has pushed the eye close)
      k = (here ? 0.6 : 0.62 - 0.27 * THREE.MathUtils.smoothstep(ahead, 0.8, 0.97)) * THREE.MathUtils.clamp(this.cam.position.distanceTo(this.tip.set(f.x, over, f.z)) / 4.5, 0.3, 1);
    bar(0.3 * k, 0, 0, 0.27 * k, c, k);
    bar(0.3 * k, 0, 0, -0.27 * k, c, k);
    bar(-0.32 * k, 0, -0.2 * k, 0, c, k);
  }
  private aura(f: Figure): void {
    const b = this.live,
      t = this.t,
      a = f.aura;
    if (a & AURA.radiant && !f.down) {
      const fast = Math.min(1, f.speed / 20),
        sx = Math.sin(f.face),
        sz = Math.cos(f.face),
        up = MODES[f.mode] === 'carpet';
      // sparks that rise when you stand and stream behind when you go
      for (let i = 0; i < (this.calm ? 4 : 12); i++) {
        const u = (t * (0.8 + (i % 3) * 0.25) + i * 0.37) % 1,
          w = i * 2.4 + t * 0.6,
          r = 0.34 + 0.22 * ((i * 0.618) % 1),
          back = fast * u * (up ? 3.4 : 1.8),
          k = 0.007 * (1 - u) * (1 + (i % 2));
        b.add('ember', i % 3 ? 0xffa21e : 0xffd060, f.x + Math.cos(w) * r - sx * back, f.y + 0.15 + (up ? 0.8 : 0) + u * (1 - fast * 0.7) * 2, f.z + Math.sin(w) * r - sz * back, k, k * 3.4, k);
      }
    }
    if (a & AURA.ghost) for (let i = 0; i < 3; i++) b.add('ring', SHEETS[i], f.x, f.y + 0.1 + ((t * 1.6 + i / 3) % 1) * 1.8, f.z, 0.62);
    if (a & AURA.great) b.add('ring', 0xff9ac8, f.x, f.y + 0.08, f.z, 1.5 + 0.1 * Math.sin(t * 6));
    if (a & AURA.veil) for (let i = 0; i < 9; i++) b.add('ember', 0x1a1426, f.x + Math.cos(t * 1.5 + i * 0.7) * 0.7, f.y + 0.2 + (i % 5) * 0.36, f.z + Math.sin(t * 1.5 + i * 0.7) * 0.7, 0.26, 0.2, 0.26, t + i);
    if (a & AURA.shield) for (let i = 0; i < 5; i++) b.add('ring', 0xc07aff, f.x, f.y + 1, f.z, 1.25, 1.25, 1.25, t * 0.7 + i * 0.63, 0, Math.PI / 2);
    if (a & AURA.feather) for (let i = 0; i < 5; i++) b.add('ember', 0xffffff, f.x + Math.cos(t + i * 1.26) * 0.6, f.y + ((t * 0.5 + i * 0.2) % 1) * 1.9, f.z + Math.sin(t + i * 1.26) * 0.6, 0.03, 0.12, 0.03);
    if (a & AURA.raised) for (let i = 0; i < 8; i++) b.add('ember', lightOf(ARMS[f.arm].dim), f.x + Math.cos(t * 2 + i * 0.785) * 0.8, f.y + 1.2 + ((t + i * 0.2) % 1.4), f.z + Math.sin(t * 2 + i * 0.785) * 0.8, 0.05, 0.14, 0.05);
  }

  private ridden(dt: number, figures: (Figure | null)[]): void {
    for (let i = 0; i < 3; i++) {
      const f = figures.find((q) => q && MODES[q.mode] === 'ride' && q.steed === BIKE + i),
        s = f ?? this.me.steeds[BIKE + i];
      let car = this.cars[i];
      if (car) car.group.visible = false;
      if (f && (f.aura & AURA.car)) {
        if (this.bikes[i]) this.bikes[i]!.group.visible = false;
        if (Math.hypot(f.x - this.me.x, f.z - this.me.z) > 260) continue;
        if (!car) {
          car = this.cars[i] = new RallyCar(i);
          this.scene.add(car.group);
        }
        const local = f === figures[this.slot] ? this.me : null,
          skid = !!(f.aura & AURA.skid), boost = !!(f.aura & AURA.rush),
          dx = Math.sin(f.face), dz = Math.cos(f.face),
          road = !local?.on && (local ? local.grounded : Math.abs(f.y - ground(f.x, f.z)) < .35);
        this.tracks.wheels(i, f.x, f.z, f.face, road && (skid || !!(f.aura & AURA.brake) && f.speed > 9));
        this.tracks.chassis(f.x, f.y, f.z, f.face, local?.clearance ?? Math.max(0, f.y - ground(f.x, f.z)));
        const bank = road ? Math.atan((ground(f.x + dz, f.z - dx) - ground(f.x - dz, f.z + dx)) * .5) : 0;
        car.group.visible = true;
        car.group.position.set(f.x, f.y + (local?.hang ?? 0), f.z);
        car.group.rotation.set(-f.pitch, f.face, bank, 'YXZ');
        car.pose(dt, f.speed, f.spin, !!(f.aura & AURA.reverse), !!(f.aura & AURA.brake), boost,
          local?.lean ?? f.spin * .15, local?.pull ?? 0, local?.squat ?? 0);
        if (road && f.speed > 5 && (skid || this.me.weather.wet > .35 || f.speed > 15 && Math.random() < .3)) {
          const spray = this.me.weather.wet > .35 || f.y < SEA + .15;
          for (let side = -.9; side <= .9; side += 1.8)
            this.burst(f.x - dx * 1.46 + dz * side, f.y + .11, f.z - dz * 1.46 - dx * side,
              spray ? 0xbde2f7 : skid ? 0xe1dbcf : DUST[terrainAt(f.x, f.z)] ?? 0xa89878, skid ? 2 : 1, spray ? 2.3 : 1.4);
        }
        continue;
      }
      if (car) this.tracks.wheels(i, 0, 0, 0, false);
      let k = this.bikes[i];
      if (!f && s.x > 9000) {
        if (k) k.group.visible = false;
        continue;
      }
      if (!k) {
        k = this.bikes[i] = new Motorbike(PLAYER_COLORS[i]);
        this.scene.add(k.group);
      }
      const x = beside(s.x, this.me.x),
        z = beside(s.z, this.me.z);
      k.group.position.set(x, f ? f.y + (f === figures[this.slot] ? this.me.hang : 0) : Math.max(-1.2, ground(s.x, s.z)), z);
      k.group.rotation.y = s.face;
      k.group.visible = Math.hypot(x - this.me.x, z - this.me.z) < 260;
      const a = f?.aura ?? 0,
        rush = !!(a & AURA.rush),
        skid = !!(a & AURA.skid),
        whirl = !!(a & AURA.whirl);
      k.pose(dt, this.t, f?.speed ?? 0, f?.pitch ?? 0, f?.spin ?? 0, !!f?.fly, !!f, rush, skid, whirl, f && f === figures[this.slot] ? this.me : null);
      // sparks off the foot rest, laid right over
      if (f && f === figures[this.slot] && !f.fly && Math.abs(this.me.lean) > 0.8 && f.speed > 17 && Math.random() < 0.5) this.burst(f.x - Math.cos(f.face) * 0.45 * Math.sign(-this.me.lean), f.y + 0.08, f.z + Math.sin(f.face) * 0.45 * Math.sign(-this.me.lean), 0xffc070, 1, 2.2);
      if (f && !f.fly && (skid || whirl || rush)) this.burst(f.x - Math.sin(f.face) * 0.7, f.y + 0.1, f.z - Math.cos(f.face) * 0.7, rush ? 0xff8a30 : 0xb8b0a4, 2, rush ? 2.5 : 1.4);
      // what the back wheel throws up: snow, sand or dust, more of it the faster it goes
      else if (f && !f.fly && f.mode === RIDING && f.speed > 9 && f.y > -1.1 && f.y - ground(f.x, f.z) < 0.4 && Math.random() < f.speed / 40) this.burst(f.x - Math.sin(f.face) * 0.8, f.y + 0.05, f.z - Math.cos(f.face) * 0.8, DUST[terrainAt(f.x, f.z)] ?? 0xa89878, 1, 1.1);
      if (f && f.y < -1.1 && f.speed > 3 && ground(f.x, f.z) < -1.2) this.burst(f.x, -1.1, f.z, 0xd8f4ff, 2, 2);
    }
  }

  /** The lamp of the motorbike I am on: a beam by night. */
  private beam = new THREE.SpotLight(0xfff0d0, 0, 60, 0.42, 0.7, 0.45);
  private headlight(f: Figure): void {
    const on = MODES[f.mode] === 'ride' && f.steed >= BIKE && f.steed < ALLY,
      night = this.sky.material.uniforms.uStars.value as number,
      sx = Math.sin(f.face),
      sz = Math.cos(f.face);
    const car = !!(f.aura & AURA.car);
    this.beam.intensity = on ? (car ? 43 : 22) * Math.max(night, this.me.weather.cloud * .6) : 0;
    if (!on) return;
    const nose = car ? 2.12 : .7;
    this.beam.position.set(f.x + sx * nose, f.y + .9 + nose * Math.sin(f.pitch), f.z + sz * nose);
    this.beam.target.position.set(f.x + sx * 12, f.y + 12 * Math.sin(f.pitch) - 0.4, f.z + sz * 12);
    this.beam.target.updateMatrixWorld();
  }

  private readonly floor = (x: number, z: number): number => Math.max(SEA, ground(x, z));
  private long(i: number, n: number, size: number): WyrmBody {
    let w = this.wyrms[i];
    if (!w) {
      w = this.wyrms[i] = new WyrmBody(WYRMS[n], size);
      this.scene.add(w.group);
    }
    return w;
  }
  /** Wyrms who have given their word, under whoever called them. */
  private mounts(b: Batch, dt: number, figures: (Figure | null)[]): void {
    for (let i = 0; i < WYRMS.length * 3; i++) {
      const f = figures.find((q) => q && MODES[q.mode] === 'ride' && q.steed === ALLY + i),
        n = Math.floor(i / 3),
        at = WYRMS.length + i;
      if (!f || Math.hypot(f.x - this.me.x, f.z - this.me.z) > 260) {
        const left = this.wyrms[at];
        // (sent home, it goes as it came: in a breath of its own)
        if (left?.group.visible && left.seat.distanceTo(this.cam.position) < 60) for (let k = 0; k < 8; k++) this.burst(left.back(k * 2).x, left.back(k * 2).y, left.back(k * 2).z, k % 3 ? HAZE[n] : WYRMS[n].breath, 5, 2);
        left?.hide();
        continue;
      }
      const w = this.long(at, n, 0.78),
        mine = f === figures[this.slot],
        bite = !!(f.aura & AURA.whirl),
        c = WYRMS[n];
      w.group.visible = true;
      w.pose(dt, this.t, { x: f.x, y: f.y, z: f.z, face: f.face, speed: f.speed, pitch: f.pitch, fly: f.fly, charge: 0, strike: +bite, hurt: false, open: false, heads: 7, down: false, lean: mine ? this.me.lean : 0 }, this.floor);
      if (bite) {
        if (c.kind === 'dragon') this.breathe(b, w.mouth, f.face, f.fly ? -0.35 : -0.12, c.breath, MAUL.dragon.reach);
        else this.burst(w.mouth.x, w.mouth.y, w.mouth.z, c.breath, 3, 3);
      }
      if (f.fly) for (let k = 0; k < 3; k++) b.add('ember', c.breath, f.x - Math.sin(f.face) * (2 + k * 2.2) + Math.sin(this.t * 3 + k) * 0.8, f.y + 0.6 + 0.4 * Math.sin(this.t * 4 + k * 2), f.z - Math.cos(f.face) * (2 + k * 2.2), 0.08);
      else if (f.speed > 6 && Math.random() < 0.4) this.burst(f.x, f.y + 0.05, f.z, f.y < -1.1 ? 0xd8f4ff : (DUST[terrainAt(f.x, f.z)] ?? 0xa89878), 1, 1.4);
    }
  }
  /** Which giant carries each of us, or −1. */
  private rides = [-1, -1, -1];
  private carrier(f: Figure | null): number {
    return f && MODES[f.mode] === 'ride' && !(f.aura & AURA.pillion) ? giantRidden(f.steed) : -1;
  }
  /** Seconds since each giant used its power, and how many times the cù-sìth has barked. */
  private spent = [9, 9, 9];
  private struck = [false, false, false];
  private barked = [0, 0, 0];
  /** The giants under us, and what they do. */
  private giants(b: Batch, dt: number, figures: (Figure | null)[]): void {
    for (let i = 0; i < 3; i++) {
      const f = figures[i],
        k = this.rides[i],
        g = GIANTS[k];
      this.fabled.carry(b, i, k, f ? { x: f.x, y: f.y, z: f.z, face: f.face, speed: f.speed, pitch: f.pitch, fly: !!f.fly } : null, i === this.slot ? this.me.lean : 0, dt, this.t, this.me, this.calm);
      const bite = !!g && !!f && !!(f.aura & AURA.whirl);
      if (bite && !this.struck[i]) {
        this.spent[i] = 0;
        this.barked[i]++;
        if (g.power.show.includes('ring')) this.burst(f.x, f.y + 0.4, f.z, g.breath, this.calm ? 12 : 40, 9);
      }
      this.struck[i] = bite;
      this.spent[i] += dt;
      if (!g || !f) continue;
      if (this.spent[i] < 0.9) this.unleash(b, f, g, this.spent[i] / 0.9, g.kind === 'cusith' && this.barked[i] % 3 === 0 ? THIRD.reach : g.power.reach);
      if (f.fly) for (let n = 0; n < 3; n++) b.add('ember', g.breath, f.x - Math.sin(f.face) * (3 + n * 2.4) + Math.sin(this.t * 3 + n) * 1.4, f.y + 1.6 + 0.6 * Math.sin(this.t * 4 + n * 2), f.z - Math.cos(f.face) * (3 + n * 2.4), 0.09);
      else if (f.speed > 6 && Math.random() < 0.5) this.burst(f.x - Math.sin(f.face) * 2, f.y + 0.05, f.z - Math.cos(f.face) * 2, f.y < -1.1 ? 0xd8f4ff : (DUST[terrainAt(f.x, f.z)] ?? 0xa89878), 2, 2);
    }
  }
  /** One power, `u` of the way through. */
  private unleash(b: Batch, f: Figure, g: Giant, u: number, reach: number): void {
    const p = g.power,
      sx = Math.sin(f.face),
      sz = Math.cos(f.face),
      from = this.maw.set(f.x + sx * g.size * 1.05, f.y + g.seat * 1.12, f.z + sz * g.size * 1.05),
      fade = 1 - u;
    if (p.show.includes('ring')) {
      const out = u * (2 - u) * reach;
      for (let k = 0; k < 3; k++) b.add('ring', g.breath, f.x, f.y + 0.14 + k * 0.1, f.z, Math.max(0.2, out - k * 0.7 * fade));
      for (let k = 0; k < 30; k++) {
        const a = k * 0.2094 + 0.4 * u,
          h = 0.3 + 0.9 * fade * ((k * 0.618) % 1);
        b.add('ember', k % 4 ? g.breath : 0xfff4d8, f.x + Math.cos(a) * out, this.floor(f.x + Math.cos(a) * out, f.z + Math.sin(a) * out) + h, f.z + Math.sin(a) * out, 0.16 * fade, 0.6 * fade, 0.16 * fade, a);
      }
    }
    if (p.show.includes('breath')) this.breathe(b, from, f.face, -(from.y - f.y - 1.1) / reach, g.breath, reach, p.wide > 0.9 ? 0.05 : p.wide > 0.5 ? 0.34 : 0.7, p.wide > 0.9 ? 1.4 : 2);
    if (p.show.includes('light')) for (let k = 0; k < 22; k++) {
      const a = k * 0.571 + this.t * 2.2,
        h = (k / 22 + u) % 1;
      b.add('ember', k % 3 ? g.breath : 0xfff4d8, f.x + Math.cos(a) * g.size * 1.15, f.y + h * g.seat * 1.7, f.z + Math.sin(a) * g.size * 1.15, 0.13 * fade, 0.34 * fade, 0.13 * fade, a);
    }
    const threads = p.show.includes('threads'),
      flames = p.show.includes('flames');
    if (!threads && !flames) return;
    let n = 0;
    const at = (x: number, z: number): void => {
      const y = this.floor(x, z) + 1.3;
      if (threads) {
        const l = Math.hypot(x - from.x, y - from.y, z - from.z) || 1;
        b.add('dash', g.breath, (x + from.x) / 2, (y + from.y) / 2, (z + from.z) / 2, 0.09 * fade + 0.02, 0.09 * fade + 0.02, l, Math.atan2(x - from.x, z - from.z), 0, -Math.asin((y - from.y) / l));
        for (let k = 0; k < 6; k++) b.add('ember', g.breath, x + Math.cos(k * 1.047 + this.t * 3) * 0.8, y + 0.7 * Math.sin(k * 2.1), z + Math.sin(k * 1.047 + this.t * 3) * 0.8, 0.09, 0.2, 0.09);
      } else {
        // out in an arc, a tail's width apart, and in
        const k = Math.min(1, u * 1.5),
          arc = Math.sin(Math.PI * k) * (2.4 + (n % 3)),
          side = (n % 2 ? 1 : -1) * Math.sin(Math.PI * k) * 2.2;
        for (let q = 0; q < 4; q++) {
          const v = Math.max(0, k - q * 0.05);
          b.add('ember', q ? g.breath : 0xffffff, from.x + (x - from.x) * v + sz * side, from.y + (y - from.y) * v + arc, from.z + (z - from.z) * v - sx * side, 0.3 - q * 0.055, 0.5 - q * 0.09, 0.3 - q * 0.055, this.t * 7 + q);
        }
      }
      n++;
    };
    for (const o of this.realm.camps.foes) {
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (o.down > 1 || d > reach + 2 || n >= (p.most ?? 24) || (d > 1 && ((o.x - f.x) * sx + (o.z - f.z) * sz) / d < p.wide - 0.05)) continue;
      at(o.x, o.z);
    }
    // nobody there: it is seen all the same
    if (!n) for (let k = 0, all = flames ? 9 : 5; k < all; k++) {
      const a = f.face + (k - (all - 1) / 2) * (flames ? 0.32 : 0.16);
      at(f.x + Math.sin(a) * reach * 0.6, f.z + Math.cos(a) * reach * 0.6);
    }
  }
  private maw = new THREE.Vector3();
  /** Fire (or lightning) out of a mouth: a cone that widens as it goes. */
  private breathe(b: Batch, from: THREE.Vector3, face: number, fall: number, c: number, far: number, spread = 0.34, thick = 1): void {
    for (let i = 0; i < 46; i++) {
      const u = (this.t * 1.9 + i / 46) % 1,
        d = u * far,
        a = face + Math.sin(i * 12.9) * spread,
        k = (0.12 + u * 0.75) * thick;
      b.add('ember', i % 4 ? c : 0xfff4d8, from.x + Math.sin(a) * d, from.y + fall * d + Math.cos(i * 7.7) * u * 1.3 * thick, from.z + Math.cos(a) * d, k * (1 - u * 0.5), k * (1.1 - u * 0.4), k * (1 - u * 0.5), i + this.t * 6);
    }
  }
  /** Lightning from one place to another, never twice the same way. */
  private bolt(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number, wide = 0.12): void {
    const n = 7,
      loose = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 0.07;
    let [x, y, z] = [x0, y0, z0];
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        off = i < n ? loose : 0,
        nx = x0 + (x1 - x0) * u + (Math.random() - 0.5) * off * 2,
        ny = y0 + (y1 - y0) * u + (Math.random() - 0.5) * off * 2,
        nz = z0 + (z1 - z0) * u + (Math.random() - 0.5) * off * 2,
        l = Math.hypot(nx - x, ny - y, nz - z) || 1;
      b.add('dash', i % 3 ? 0xffffff : c, (x + nx) / 2, (y + ny) / 2, (z + nz) / 2, wide, wide, l * 1.05, Math.atan2(nx - x, nz - z), 0, -Math.asin((ny - y) / l));
      [x, y, z] = [nx, ny, nz];
    }
  }
  private roars: number[] = [];
  /** At half its strength it stops, and lets everybody know. */
  roar(n: number): void {
    this.roars[n] = 1.5;
    this.shake = Math.max(this.shake, 2.2);
    this.punch = 1;
    const w = this.wyrms[n];
    if (w) this.burst(w.mouth.x, w.mouth.y, w.mouth.z, WYRMS[n].breath, 80, 11);
  }
  /** Towns that have just been given back their sleep, and until when they dance about it. */
  private glad = new Map<number, number>();
  gladden(town: number): void {
    this.glad.set(town, this.t + 45);
    this.story.glad = { town, till: this.t + 45 };
  }
  /** One that has yielded close by: the view turns to it, unless you are looking elsewhere. */
  private vow: { x: number; z: number } | null = null;
  /** It has bowed and spoken. Now it goes home: Kāliya back into the lake, the dragons up. */
  private leave(dt: number, n: number, since: number, s: { x: number; z: number; face: number; speed: number }): number {
    const naga = WYRMS[n].kind === 'naga',
      to = naga ? Math.atan2(LAKE.x - s.x, LAKE.z - s.z) : Math.atan2(s.x - this.me.x, s.z - this.me.z),
      d = to - s.face;
    s.speed += ((naga ? 13 : 24) - s.speed) * (1 - Math.exp(-0.9 * dt));
    s.face += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-1.6 * dt));
    s.x += Math.sin(s.face) * s.speed * dt;
    s.z += Math.cos(s.face) * s.speed * dt;
    return naga ? 0 : 0.95 * since * since;
  }
  /** One of them at its lair: how it stands, what it winds up, and how it bows. */
  private lair(b: Batch, dt: number, f: Foe, far: number): void {
    const c = this.realm.camps,
      n = wyrmOf(f),
      w = this.wyrms[n];
    if (far > 230 || f.down > BOWS + 8 || (f.down && this.me.wyrm === WYRMS[n])) return void w?.hide();
    const body = this.long(n, n, 1.28),
      charge = c.charge(f),
      shape = c.shape(f),
      wy = WYRMS[n],
      ease = 1 - Math.exp(-14 * dt),
      s = this.stoodAt[n] ?? (this.stoodAt[n] = { x: f.x, z: f.z, face: f.face, speed: 0 }),
      since = f.down - BOWS,
      off = since > 0 ? this.leave(dt, n, since, s) : 0,
      // (it draws back to bow: at your feet, not on top of you)
      away = Math.hypot(s.x - this.me.x, s.z - this.me.z) || 1,
      back = f.down && since <= 0 && away < 7 ? (dt * Math.min(3, (7 - away) * 3)) / away : 0,
      x = f.down ? s.x + (s.x - this.me.x) * back : s.x + (f.x - s.x) * ease,
      z = f.down ? s.z + (s.z - this.me.z) * back : s.z + (f.z - s.z) * ease,
      turn = since > 0 ? 0 : (f.down ? Math.atan2(this.me.x - x, this.me.z - z) : f.face) - s.face;
    if (since <= 0) s.speed += (Math.min(12, Math.hypot(x - s.x, z - s.z) / Math.max(dt, 1e-3)) - s.speed) * Math.min(1, dt * 6);
    [s.x, s.z] = [x, z];
    s.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * (f.down ? dt * 2 : ease);
    const naga = wy.kind === 'naga',
      strikes = !f.down && f.state === 'strike',
      through = strikes ? Math.min(1, f.t / c.lasts(f)) : 0,
      angry = !f.down && c.angry(f),
      roar = (this.roars[n] = Math.max(0, (this.roars[n] ?? 0) - dt)),
      // all seven rise once more, and then they bow, one after another, the outermost first
      heads = !f.down ? c.hoods(f) : f.down < 0.9 || since > 0 ? 7 : Math.max(0, Math.ceil(7 - (f.down - 0.9) / 0.42)),
      floor = this.floor(x, z);
    body.group.visible = true;
    body.pose(dt, this.t, { x, y: floor + off, z, face: s.face, speed: s.speed, pitch: off ? 0.45 : 0, fly: off > 0.6, charge, strike: +strikes, shape, side: c.style(f) === 1 ? -1 : 1, through, roar: Math.min(1, roar), hurt: f.hurt > 0, open: !f.down && c.open(f), heads, down: f.down > (naga ? 0.9 : 0) && since <= 0, under: naga ? Math.max(0, since - 6) * 1.6 : 0 }, this.floor);
    if (f.down) {
      if (since < 5 && Math.hypot(x - this.me.x, z - this.me.z) < 70) this.vow = s;
      if (since > 0 && naga && since < 7 && Math.random() < 0.5) this.burst(x, floor + 0.1, z, ground(x, z) < SEA ? 0xd8f4ff : 0x9fb070, 3, 2);
      if (since <= 0) for (let i = 0; i < 8; i++) b.add('ember', GOLD, x + Math.cos(this.t + i * 0.785) * 2.6, ground(x, z) + ((this.t * 0.7 + i / 8) % 1) * 3.4, z + Math.sin(this.t + i * 0.785) * 2.6, 0.1);
      return;
    }
    // smoke, spray or storm about it: it is seen from the town
    for (let i = 0; i < 16; i++) {
      const k = (this.t * 0.16 + i / 16) % 1,
        a = i * 2.4 + this.t * 0.3;
      b.add('ember', i % 3 ? HAZE[n] : wy.breath, x + Math.cos(a) * (2 + k * 5), ground(x, z) + 0.6 + k * 11, z + Math.sin(a) * (2 + k * 5), 0.28 * (1 - k), 0.42 * (1 - k), 0.28 * (1 - k), a);
    }
    if (angry) {
      // past half its strength: fire along the back, lightning about it, venom from every mouth that still stands
      if (n === 1) for (let i = 0; i < 26; i++) {
        const q = body.back(i % 18),
          k = (this.t * 1.6 + i * 0.37) % 1;
        b.add('ember', i % 3 ? wy.breath : 0xffd98a, q.x + Math.sin(i * 7.1) * 0.35, q.y + 0.5 + k * 1.7, q.z + Math.cos(i * 5.3) * 0.35, 0.24 * (1 - k), 0.5 * (1 - k), 0.24 * (1 - k), i + this.t * 4);
      }
      else if (n === 2) {
        if (Math.sin(this.t * 23) > 0.2) {
          const i = Math.floor(this.t * 9) % 14,
            q = body.back(i),
            o = body.back(i + 5);
          this.bolt(b, q.x, q.y + 0.9, q.z, o.x, o.y + 0.7, o.z, wy.breath, 0.06);
        }
        const k = (this.t * 0.7) % 1;
        if (k < 0.12) {
          const a = Math.floor(this.t * 0.7) * 2.4,
            px = x + Math.cos(a) * 9,
            pz = z + Math.sin(a) * 9;
          this.bolt(b, px, floor + 26, pz, px, ground(px, pz), pz, wy.breath, 0.16);
        }
      } else for (let i = 0; i < 12; i++) {
        const k = (this.t * 0.9 + i / 12) % 1;
        b.add('ember', wy.breath, body.mouth.x + Math.sin(i * 9.1) * 1.1, body.mouth.y - k * k * 3, body.mouth.z + Math.cos(i * 4.7) * 0.7, 0.07, 0.17, 0.07);
      }
    }
    if (charge > 0.15 && shape === 'wave') for (let i = 0; i < 18; i++) {
      // breathing in: it all goes toward the mouth
      const k = 1 - ((this.t * 1.5 + i / 18) % 1),
        a = i * 2.4,
        r = 0.4 + k * 5;
      b.add('ember', wy.breath, body.mouth.x + Math.cos(a) * r, body.mouth.y + 0.2 + k * 0.9, body.mouth.z + Math.sin(a) * r, 0.12 * charge, 0.12 * charge, 0.12 * charge, a);
    }
    if (charge > 0.2 && shape === 'arrow') b.add('ember', wy.breath, body.mouth.x, body.mouth.y, body.mouth.z, 0.45 * charge, 0.45 * charge, 0.45 * charge, this.t * 9);
    if (f.state === 'strike' && shape === 'arrow') {
      const run = c.runs(f) * f.t;
      for (let l = 0; l < c.lanes(f); l++) {
        const sx = Math.sin(f.face + LANES[l]),
          sz = Math.cos(f.face + LANES[l]),
          ax = f.x + sx * run,
          az = f.z + sz * run,
          ay = ground(ax, az) + 1.1;
        if (n === 2) {
          this.bolt(b, body.mouth.x, body.mouth.y, body.mouth.z, ax, ay, az, wy.breath, 0.2);
          b.add('ember', 0xffffff, ax, ay, az, 0.7, 0.7, 0.7, this.t * 30);
        } else if (n === 1) for (let i = 0; i < 64; i++) {
          // a wall of flame as wide as the ground said, and what follows it
          const u = i < 24 ? 0 : ((i * 0.618) % 1) * 0.8,
            d = run * (1 - u),
            w = (((i * 0.381) % 1) * 2 - 1) * c.half(f, d),
            px = f.x + sx * d + sz * w,
            pz = f.z + sz * d - sx * w,
            k = (0.3 + d * 0.022) * (1 - u * 0.6);
          b.add('ember', i % 5 ? (i % 2 ? wy.breath : 0xffb03a) : 0xfff4d8, px, ground(px, pz) + 0.5 + ((i * 0.7) % 1) * 1.3, pz, k, k * 1.5, k, i + this.t * 9);
        }
        else for (let i = 0; i < 9; i++) b.add('ember', i ? wy.breath : 0xffffff, ax - sx * i * 0.42, ay + 0.12 * Math.sin(this.t * 20 + i), az - sz * i * 0.42, 0.55 - i * 0.05, 0.5 - i * 0.045, 0.55 - i * 0.05, i + this.t * 8);
      }
    }
    if (strikes && shape === 'slam') {
      const wide = slamOf(f) * Math.min(1, f.t / 0.16);
      b.add('ring', wy.breath, f.x, floor + 0.12, f.z, wide);
      if (n === 2) for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + f.blow,
          px = f.x + Math.cos(a) * 5.4,
          pz = f.z + Math.sin(a) * 5.4;
        this.bolt(b, px, floor + 24, pz, px, ground(px, pz), pz, wy.breath, 0.18);
      }
    }
    if (f.state === 'strike' && f.t < 0.05 && far < 30) this.shake = Math.max(this.shake, shape === 'slam' || shape === 'wave' ? 1.3 : 0.5);
  }
  private stoodAt: ({ x: number; z: number; face: number; speed: number } | undefined)[] = [];

  private pounded = [0, 0, 0];
  /** The third blow of a mace goes on into the ground. */
  private pounds(i: number, f: Figure, left: number): void {
    const was = this.pounded[i],
      kind = FAMILIES[ARMS[f.arm].family],
      at = kind.swing[2] - kind.bite - 0.05;
    this.pounded[i] = left;
    if (!kind.breaks || f.bare || Math.floor(f.swing / 10) !== 3 || was <= at || left > at || MODES[f.mode] !== 'walk') return;
    const x = f.x + Math.sin(f.face) * 1.55,
      z = f.z + Math.cos(f.face) * 1.55,
      y = ground(x, z);
    if (Math.abs(y - f.y) > 0.8) return;
    this.wave(x, y, z, 1.5, lightOf(ARMS[f.arm].dim));
    this.burst(x, y + 0.1, z, 0xd8c4a0, this.calm ? 4 : 14, 2.4);
  }
  /** Whether this one's axe is on its way back to them. */
  private hails(i: number, f: Figure): boolean {
    return i === this.slot ? this.axe?.state === 'back' : f.axe?.how === 2;
  }
  /** A ring that runs out over the ground from a great blow. */
  wave(x: number, y: number, z: number, r: number, c: number): void {
    this.waves.push({ x, y, z, r, c, t: 0 });
  }
  private waves: { x: number; y: number; z: number; r: number; c: number; t: number }[] = [];
  private readonly off = new THREE.Vector3();
  /** Axes that are out of the hand: the thing itself, turning over and over. */
  private axes(b: Batch, dt: number, figures: (Figure | null)[], slot: number): void {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i],
        u = (w.t += dt) / 0.34;
      if (u >= 1) this.waves.splice(i, 1);
      else for (let k = 0; k < 3; k++) b.add('ring', k ? w.c : 0xffffff, w.x, w.y + 0.12, w.z, Math.max(0.1, w.r * (1 - (1 - u) ** 2) - k * 0.22));
    }
    figures.forEach((f, i) => {
      const a = i === slot && this.axe ? { arm: this.axe.arm, how: ['out', 'stuck', 'back'].indexOf(this.axe.state), x: this.axe.x, y: this.axe.y, z: this.axe.z, face: this.axe.face } : i === slot ? null : f?.axe;
      let h = this.hewn[i];
      if (!a) return void (h && ((h.g.visible = false), h.wake.update(dt, false)));
      if (h?.arm !== a.arm) {
        h?.g.removeFromParent();
        if (h) disposeMeshes(h.g), h.wake.dispose();
        const made = forge(a.arm);
        h = this.hewn[i] = { arm: a.arm, g: made, turn: 0, stuck: false, since: 9, x: a.x, y: a.y, z: a.z, wake: new BladeTrail(made, made, lightOf(ARMS[a.arm].dim), [0.12, 0.86], 0.2) };
        h.g.visible = false;
        h.g.rotation.order = 'YZX'; // (it turns over, and the wheel it makes in the air leans)
        this.scene.add(h.g);
      }
      const c = lightOf(ARMS[a.arm].dim),
        g = h.g,
        fresh = !g.visible;
      // (it leaves the hand pointing the way it goes)
      if (fresh) h.turn = 0;
      g.visible = true;
      // (far off it is drawn larger, or nobody would see where it went)
      const large = f ? 1 + Math.min(0.9, Math.max(0, Math.hypot(a.x - f.x, a.z - f.z) - 1) / 12) : 1;
      // (and never larger than that, so that it is its own size again as the hand closes on it)
      g.scale.setScalar(fresh ? 1 : Math.min(large, THREE.MathUtils.damp(g.scale.x, a.how === 1 ? 1 : large, 9, dt)));
      // called, it first trembles in what it stands in
      const held = a.how === 2 && !fresh && h.stuck && Math.hypot(a.x - h.x, a.y - h.y, a.z - h.z) < 0.12;
      if (a.how === 1 && !h.stuck) h.since = 0;
      h.since += dt;
      // forged along +z, its edge toward −y: thrown it turns over its own middle; stuck, its edge is in the ground or in what stood in its way
      if (a.how === 1 || held) {
        const low = a.y - ground(a.x, a.z) < 0.6,
          quiver = held ? 0.13 * Math.sin(this.t * 70) : 0.22 * Math.sin(h.since * 42) * Math.exp(-9 * h.since);
        [h.stuck, h.x, h.y, h.z] = [true, a.x, a.y, a.z];
        g.rotation.set((low ? 0.42 : -1.15) + quiver, a.face, held ? 0.1 * Math.sin(this.t * 83) : 0);
        this.off.set(0, -0.2, 0.63).multiplyScalar(g.scale.x).applyEuler(g.rotation);
        g.position.set(a.x, a.y + (low ? 0.14 : 0), a.z).sub(this.off);
        h.wake.update(dt, false);
        if (a.how === 1) b.add('ember', c, a.x, a.y + 1.1 + 0.08 * Math.sin(this.t * 3), a.z, 0.07, 0.16, 0.07, this.t);
        return;
      }
      h.stuck = false;
      h.turn += dt * (a.how === 0 ? 21 : -26);
      g.rotation.set(h.turn, a.face, 0.55);
      this.off.set(0, 0, 0.35).multiplyScalar(g.scale.x).applyEuler(g.rotation);
      g.position.set(a.x, a.y, a.z).sub(this.off);
      h.wake.update(dt, !this.calm);
      [h.x, h.y, h.z] = [a.x, a.y, a.z];
    });
  }

  /** Arrows and wheels in the air, mine and my friends'. */
  private loosed(b: Batch, dt: number, figures: (Figure | null)[], slot: number): void {
    figures.forEach((f, i) => {
      if (!f || i === slot) return void (this.was[i] = 0);
      if (f.aura & AURA.radiant && (MODES[f.mode] === 'carpet' || !FAMILIES[ARMS[f.arm].family].flies || f.bare)) {
        // (theirs is seen going straight ahead: only their own screen knows at whom)
        if (f.swing % 10 > this.was[i] + 0.05) {
          const shot = loose(BOW, -1, f.x + Math.sin(f.face) * 0.5, f.y + 1.3, f.z + Math.cos(f.face) * 0.5, Math.sin(f.face) * 1.45, 0, Math.cos(f.face) * 1.45);
          shot.light = true;
          shot.full = !!(f.aura & AURA.rings);
          this.flying.push({ who: i, shot });
        }
        return void (this.was[i] = f.swing % 10);
      }
      const kind = FAMILIES[ARMS[f.arm].family],
        left = f.swing % 10,
        at = kind.swing[0] - kind.bite;
      if (kind.flies && !f.bare && this.was[i] > at && left > 0 && left <= at) this.flying.push({ who: i, shot: loose(ARMS[f.arm].family, ARMS[f.arm].dim, f.x + Math.sin(f.face) * 0.5, f.y + 1.3, f.z + Math.cos(f.face) * 0.5, Math.sin(f.face), 0, Math.cos(f.face)) });
      this.was[i] = left;
    });
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const { shot, who } = this.flying[i],
        home = figures[who];
      if (!home || !fly(shot, dt, home)) this.flying.splice(i, 1);
      else this.shot(b, shot, who, home, dt);
    }
    for (const s of this.shots) this.shot(b, s, slot, figures[slot]!, dt);
    // an arrow that stopped before its time stopped in something
    this.missiles.rest(dt, (s) => s.family === BOW && s.t < 0.76 && this.burst(s.x, s.y, s.z, lightOf(s.dim), this.calm ? 3 : 8, 2));
  }
  private shot(b: Batch, s: Shot, i: number, who: Thrower, dt: number): void {
    const c = lightOf(s.dim),
      ry = Math.atan2(s.vx, s.vz),
      rx = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz));
    if (s.light) {
      const w = s.full ? 0.3 : 0.1,
        l = s.full ? 5.5 : 1.7,
        k = l / 2 / (Math.hypot(s.vx, s.vy, s.vz) || 1);
      b.add('dash', 0xffb52e, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, w, w, l, ry, 0, rx);
      b.add('dash', 0xfff6dc, s.x - s.vx * k * 0.8, s.y - s.vy * k * 0.8, s.z - s.vz * k * 0.8, w * 0.5, w * 0.5, l, ry, 0, rx);
      b.add('ember', 0xfff6dc, s.x, s.y, s.z, w * 1.6, w * 1.6, w * 2.6, ry, 0, rx);
    } else this.missiles.draw(b, s, who, this.heroes[i]?.grip(this.off) ?? null, dt, this.calm);
  }
  private missiles = new Missiles(this.scene);
  /** Whose wheel is out (1), or nearly home (2). */
  private wheel(i: number, f: Figure): number {
    let far = 0;
    const see = (s: Shot): void => {
      if (s.family === CHAKRA && !s.light) far = Math.max(far, s.back && Math.hypot(s.x - f.x, s.z - f.z) < 8 ? 2 : 1);
    };
    if (i === this.slot) this.shots.forEach(see);
    else for (const g of this.flying) if (g.who === i) see(g.shot);
    return far;
  }

  /** Quest stones, and the places of the quest under way. */
  private deeds(b: Batch): void {
    const r = this.realm,
      me = this.me,
      t = this.t,
      now = r.deed;
    DEEDS.forEach((d, i) => {
      // (while its champion fights, the stone has sunk away: nothing to hide behind, nothing in the picture)
      if (r.deedDone(i) || !(now === i || r.begins(i)) || (now === i && d.kind === 'champion') || Math.hypot(d.x - me.x, d.z - me.z) > 170) return;
      const y = ground(d.x, d.z),
        c = lightOf(d.dim);
      b.add('crown', 0xcfc4b4, d.x, y + 0.45, d.z, 0.75, 1, 0.75, i);
      b.add('ring', c, d.x, y + 0.06, d.z, 1.3 + 0.08 * Math.sin(t * 2 + i));
      if (now === i) return;
      // a gift is a light; a weapon stands upright in the stone
      if (i % 4 === 0) for (let k = 0; k < 3; k++) b.add('ember', c, d.x, y + 1.75 + 0.1 * Math.sin(t * 2), d.z, 0.24 - k * 0.06, 0.32, 0.24 - k * 0.06, t + k);
      else {
        b.add('dash', c, d.x, y + 1.7, d.z, 0.05, 1.5, 0.05, t * 0.8);
        b.add('ember', 0xffffff, d.x, y + 2.5, d.z, 0.1, 0.2, 0.1, t);
      }
      b.add('dash', c, d.x, y + 9, d.z, 0.035, 12, 0.035);
    });
    for (const p of this.beacons) {
      // (tall enough to stand up over the edge of the world, however far round it is)
      const x = beside(p.x, me.x),
        z = beside(p.z, me.z),
        y = ground(p.x, p.z),
        tall = 60 + Math.max(0, Math.hypot(x - me.x, z - me.z) - 120) ** 2 / (2 * planet.R);
      b.add('dash', p.hue, x, y + tall / 2, z, 0.35, tall, 0.35);
      b.add('ring', p.hue, x, y + 0.12, z, 1 + ((t * 1.2) % 1) * 2.4);
    }
    if (this.spot) for (let i = 0; i < 2; i++) b.add('ring', 0x5ad0ff, this.spot.x, this.spot.y + 0.08, this.spot.z, 0.6 + 0.5 * ((t * 1.2 + i / 2) % 1));
    const echo = r.camps.echo;
    if (echo) for (let i = 0; i < 4; i++) b.add('ring', 0xffd98a, echo.x, echo.y + 0.1 + i * 0.5, echo.z, 0.3 + ((t * 2 + i * 0.25) % 1) * 1.2);
    const d = DEEDS[now];
    if (this.deer) this.deer.visible = d?.kind === 'chase';
    if (!d) return;
    const c = lightOf(d.dim);
    if (d.kind === 'chase') {
      const p = this.quarry;
      if (!p) return;
      if (!this.deer) {
        this.deer = beast('deer', 0xffc84a);
        this.deer.scale.setScalar(1.5);
        this.scene.add(this.deer);
      }
      this.deer.position.set(p.x, Math.max(-1.2, ground(p.x, p.z)) + (p.bolting ? Math.abs(Math.sin(t * 9)) * 0.35 : 0), p.z);
      // (spent, she is ringed in white: now is the time)
      if (p.wind <= 0.5) b.add('ring', 0xffffff, p.x, ground(p.x, p.z) + 0.08, p.z, 1.8 + 0.2 * Math.sin(t * 8));
      this.deer.rotation.y = p.face - Math.PI / 2;
      for (let i = 0; i < 4; i++) b.add('ember', GOLD, p.x + Math.cos(t * 3 + i * 1.57) * 0.9, this.deer.position.y + 1 + 0.5 * Math.sin(t * 4 + i), p.z + Math.sin(t * 3 + i * 1.57) * 0.9, 0.09);
      return;
    }
    d.spots.forEach((s, i) => {
      const got = r.hasPiece(i),
        next = i === this.next;
      switch (d.kind) {
        case 'rings': {
          if (got) return;
          const o = d.spots[i + 1] ?? d.spots[i - 1],
            ry = Math.atan2(o.x - s.x, o.z - s.z),
            k = next ? 3.3 + 0.12 * Math.sin(t * 5) : 3;
          for (let j = 0; j < (next ? 4 : 1); j++) b.add('ring', next ? (j % 2 ? 0xffffff : c) : 0x7a7488, s.x, s.y + 1, s.z, k - j * 0.13, k - j * 0.13, k - j * 0.13, ry, 0, Math.PI / 2);
          return;
        }
        case 'relics':
          if (got) return;
          b.add('jewel', c, s.x, s.y + 0.12 * Math.sin(t * 2 + i), s.z, 0.24, 0.34, 0.24, t * 1.4);
          b.add('ring', c, s.x, s.y - 0.82, s.z, 0.5 + ((t * 0.8 + i * 0.3) % 1) * 0.9);
          return;
        case 'targets':
          if (got) return;
          b.add('drum', 0x3a2f42, s.x, (s.y + ground(s.x, s.z)) / 2, s.z, 0.04, s.y - ground(s.x, s.z), 0.04);
          b.add('jewel', 0xffffff, s.x, s.y, s.z, 0.2, 0.3, 0.2, t * 2 + i);
          b.add('ring', c, s.x, s.y, s.z, 0.62, 0.62, 0.62, t + i, 0, Math.PI / 2);
          return;
        case 'song':
          b.add('crown', 0xcfc8d8, s.x, s.y + 1.1, s.z, 0.6, 2.2, 0.6, i);
          b.add('drum', got ? GOLD : c, s.x, s.y + 1.7, s.z, 0.37, 0.1, 0.37);
          // it sings a phrase and waits: while it sings, the sound can be seen going out
          if (next && this.sung > 0) for (let j = 0; j < 3; j++) b.add('ring', 0xffffff, s.x, s.y + 1.7 + j * 0.25, s.z, 0.5 + (1 - this.sung) * 2.4 + j * 0.3);
          if (!got) for (let j = 0; j < (next ? 3 : 1); j++) b.add('ring', c, s.x, s.y + 0.08, s.z, 1 + ((t * 0.7 + j / 3) % 1) * 4);
          return;
        case 'riddle':
          b.add('drum', 0x5a5464, s.x, s.y + 0.6, s.z, 0.24, 1.2, 0.24);
          // one flame, two or three: the answer's number, for whoever cannot tell the colours apart
          for (let k = 0; k <= i; k++) for (let j = 0; j < 3; j++) b.add('ember', LAMPS[i], s.x + (k - i / 2) * 0.5 * Math.cos(this.yaw), s.y + 1.4 + j * 0.16, s.z - (k - i / 2) * 0.5 * Math.sin(this.yaw), 0.17 - j * 0.045, 0.28, 0.17 - j * 0.045, t * 2 + j);
          b.add('ring', LAMPS[i], s.x, s.y + 0.07, s.z, 1.5);
      }
    });
  }

  /** Saṃśaya's camps: fires, banners, and whoever is still standing. */
  private camps(b: Batch, dt: number): void {
    const c = this.realm.camps,
      me = this.me,
      t = this.t;
    CAMPS.forEach((p, n) => {
      if (Math.hypot(p.x - me.x, p.z - me.z) > 190) return;
      const y = ground(p.x, p.z),
        won = c.cleared(n);
      for (let i = 0; i < 6; i++) b.add('block', 0x4a3524, p.x + Math.cos(i * 1.05) * 0.5, y + 0.16, p.z + Math.sin(i * 1.05) * 0.5, 0.2, 0.2, 1, -i * 1.05);
      for (let i = 0; i < 44; i++) {
        const k = (t * (0.7 + (i % 3) * 0.2) + i / 44) % 1,
          w = i * 2.4 + t;
        b.add('ember', won ? 0xffd98a : i % 2 ? 0xff7a3a : 0xc86aff, p.x + Math.cos(w) * 0.35 * (1 - k), y + 0.3 + k * 1.7, p.z + Math.sin(w) * 0.35 * (1 - k), 0.045 * (1 - k), 0.24 * (1 - k), 0.045 * (1 - k));
      }
      for (let i = 0; i < 3; i++) {
        const { a, solid } = TENTS[n * 3 + i],
          { x, z } = solid,
          g = ground(x, z);
        // a round pavilion: walls, a flared roof, its peak, and a door toward the fire
        const cloth = won ? 0xc9b38a : 0x6a3448,
          trim = won ? 0x9a7a4a : 0x2e2436;
        b.add('drum', cloth, x, g + 0.75, z, 1.75, 1.7, 1.75);
        b.add('crown', trim, x, g + 2.05, z, 2.3, 0.95, 2.3);
        b.add('crown', cloth, x, g + 2.95, z, 0.97, 0.9, 0.97);
        b.add('crown', GOLD, x, g + 3.6, z, 0.16, 0.5, 0.16);
        b.add('block', 0x14101a, x - Math.cos(a) * 1.6, g + 0.75, z - Math.sin(a) * 1.6, 0.4, 1.4, 0.9, -a);
        b.add('drum', 0x4a3524, x + 2.6, g + 2.2, z, 0.07, 4.4, 0.07);
        if (Math.hypot(this.cam.position.x - x - 3.1, this.cam.position.z - z) > 3.5) b.add('dash', won ? GOLD : 0x8a1f3a, x + 3.1, g + 3.6, z, 0.95, 1.3, 0.05, 0.12 * Math.sin(t * 2.4 + i));
      }
    });
    for (const f of c.foes) {
      const far = Math.hypot(f.x - me.x, f.z - me.z),
        rig = this.foes[f.id],
        wyrm = f.kind === 8,
        gone = f.down > 2.6;
      if (rig) rig.group.visible = far < 95 && !gone;
      if (wyrm) this.lair(b, dt, f, far);
      if (far > 80 || gone) continue;
      if (!rig && !wyrm) {
        if (this.loading.has('foe' + f.id)) continue;
        this.loading.add('foe' + f.id);
        void loadHumanAssets().then((assets) => {
          if (!this.alive) return;
          const boss = f.kind === 4,
            r = boss ? buildWarrior(assets, [2, 3, 0][f.camp % 3], BOSSES[CHAMPIONS[f.camp - CAMPS.length]?.dim] ?? 0xb8b4ac, DOUBT) : buildWarrior(assets, f.kind, { 0: 0x6e1f22, 1: 0x8a3a62, 2: 0x2a1a2e, 3: 0x1f4a52, 4: 0, 5: 0xa85a20, 6: 0x453768, 7: 0xb08a40 }[f.kind as Exclude<Rank, 8>], DOUBT);
          r.group.scale.setScalar({ 0: 1, 1: 1, 2: 1.18, 3: 1, 4: 1, 5: 1.36, 6: 0.93, 7: 1.04 }[f.kind as Exclude<Rank, 8>]);
          if (boss) r.group.scale.setScalar(1.55);
          r.group.position.set(f.x, ground(f.x, f.z), f.z);
          this.foes[f.id] = r;
          this.scene.add(r.group);
        }).catch(this.again('foe' + f.id));
        continue;
      }
      const y = ground(f.x, f.z),
        ease = 1 - Math.exp(-16 * dt),
        open = !f.down && c.open(f),
        charge = c.charge(f);
      const up = f.state === 'lifted' ? 3.4 * Math.sin(Math.min(1, f.t / 1.6) * Math.PI) : 0;
      if (f.state === 'held') b.add('ring', 0xc07aff, f.x, y + 1.1, f.z, 1, 1, 1, 0, 0.4);
      if (f.state === 'calm') for (let i = 0; i < 3; i++) b.add('ember', 0x6affb0, f.x + Math.sin(t * 2 + i * 2) * 0.5, y + 2.4 + ((t * 0.6 + i / 3) % 1) * 0.6, f.z, 0.07);
      if (rig) {
      const g = rig.group;
      g.position.set(g.position.x + (f.x - g.position.x) * ease, y + up, g.position.z + (f.z - g.position.z) * ease);
      const turn = f.face - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      // thrown away from whoever is nearest: that is who struck it
      let from: { x: number; z: number } = me,
        near = far;
      for (const o of me.friends) {
        const d = Math.hypot(f.x - o.x, f.z - o.z);
        if (d < near) (near = d), (from = o);
      }
      rig.update({ charge, hit: f.hurt, t, speed: 0, seed: f.id, broken: open ? 1 : 0, down: f.down, push: Math.atan2(f.x - from.x, f.z - from.z), style: c.style(f) });
      }
      if (f.down) continue;
      // What is coming, on the ground where it will land; and the glint that says: now.
      const shape = c.shape(f),
        dir = { x: Math.sin(f.face), z: Math.cos(f.face) },
        run = c.runs(f) * f.t;
      if (charge && wyrm && (shape === 'leap' || shape === 'arrow')) {
        // (a wyrm's is as broad as what comes down it: rungs, from one edge to the other)
        const long = shape === 'leap' ? 7.2 : 18;
        for (let l = shape === 'arrow' ? c.lanes(f) : 1; l--; ) {
          const way = f.face + LANES[l],
            sx = Math.sin(way),
            sz = Math.cos(way);
          for (let at = 1.6; at < 1 + long * Math.min(1, charge * 1.3); at += 1.2) {
            const px = f.x + sx * at,
              pz = f.z + sz * at,
              half = c.half(f, at) + (shape === 'leap' ? 1 : 0);
            b.add('dash', charge > 0.75 ? 0xffffff : 0xff5a3a, px, ground(px, pz) + 0.1, pz, 0.12 + half * 2, 0.03, 0.14, way);
            for (const e of [-half, half]) b.add('dash', charge > 0.75 ? 0xffffff : 0xff5a3a, px + sz * e, ground(px + sz * e, pz - sx * e) + 0.1, pz - sx * e, 0.12, 0.03, 0.9, way);
          }
        }
      } else if (charge && (shape === 'leap' || shape === 'arrow')) {
        // a line on the ground: this way, and no wider
        const long = shape === 'leap' ? 7.2 : 18,
          broad = 1;
        for (let i = 0; i < long / 1.2; i++) {
          const at = 0.8 + i * 1.2,
            px = f.x + dir.x * at,
            pz = f.z + dir.z * at;
          if (at < 1 + long * Math.min(1, charge * 1.3)) b.add('dash', charge > 0.75 ? 0xffffff : shape === 'leap' ? 0xb06aff : 0xff76ce, px, ground(px, pz) + 0.09, pz, (shape === 'leap' ? 0.34 : 0.13) * broad, 0.03, 0.75, f.face);
        }
        if (charge > 0.75) b.add('ember', 0xffffff, f.x, y + 2.3, f.z, 0.34, 0.5, 0.34, t * 9);
      }
      if (charge && shape === 'wave') for (let i = 0; i < 3; i++) b.add('ring', charge > 0.8 ? 0xffffff : 0xff9a3a, f.x, y + 0.08, f.z, (RUNS.wave * LASTS.wave * (f.kind === 4 || wyrm ? 1.6 : 1) * (1 + ((i + charge * 3) % 3))) / 4); // (as far as the fire will run)
      if (f.state === 'strike') {
        if (shape === 'arrow' && !wyrm) {
          const ax = f.x + dir.x * run,
            az = f.z + dir.z * run,
            ay = ground(ax, az) + 1.25;
          b.add('dash', 0xffe0f4, ax, ay, az, 0.05, 0.05, 1.1, f.face);
          b.add('ember', 0xff76ce, ax + dir.x * 0.6, ay, az + dir.z * 0.6, 0.11, 0.11, 0.24, f.face);
          b.add('dash', 0xff76ce, ax - dir.x * 1.6, ay, az - dir.z * 1.6, 0.025, 0.025, 2.2, f.face);
        } else if (shape === 'wave') {
          // (thunder comes twice)
          for (let again = 0; again < (wyrm && wyrmOf(f) === 2 && f.t > ECHO ? 2 : 1); again++) {
            const far = run - again * RUNS.wave * ECHO,
              many = wyrm ? 44 : 26,
              k = wyrm ? 1.9 : 1,
              c0 = wyrm ? WYRMS[wyrmOf(f)].breath : 0xff7a3a;
            for (let i = 0; i < many; i++) {
              const a = (i / many) * Math.PI * 2 + f.id,
                wx = f.x + Math.cos(a) * far,
                wz = f.z + Math.sin(a) * far;
              b.add('ember', i % 2 ? (wyrm && wyrmOf(f) === 2 ? 0xffffff : 0xffb45a) : c0, wx, ground(wx, wz) + 0.3, wz, 0.16 * k, (0.34 + 0.2 * Math.sin(i * 5 + t * 20)) * k, 0.16 * k, a);
            }
            b.add('ring', wyrm ? c0 : 0xffd8a0, f.x, y + 0.1, f.z, Math.max(0.2, far));
          }
          if (f.t < 0.05) (this.burst(f.x, y + 0.2, f.z, wyrm ? WYRMS[wyrmOf(f)].breath : 0xffb070, 30, 6), (this.shake = Math.max(this.shake, far < 14 ? 0.7 : 0)));
        } else if (shape === 'leap') for (let i = 1; i < 5; i++) b.add('ember', wyrm ? WYRMS[wyrmOf(f)].breath : 0x8a4aff, f.x - dir.x * i * 0.7, y + 1, f.z - dir.z * i * 0.7, 0.34 - i * 0.05, 0.9 - i * 0.14, 0.34 - i * 0.05, f.face);
      }
      // the murmurer's bell, and a thread to everyone it guards
      if (f.kind === 7) {
        b.add('ring', 0xffd98a, f.x, y + 0.08, f.z, 0.8 + ((t * 1.4) % 1) * 1.6);
        for (const o of c.foes) {
          if (o.camp !== f.camp || o.down || c.warder(o) !== f) continue;
          const oy = ground(o.x, o.z) + 1.4,
            wx = o.x - f.x,
            wy = oy - y - 1.8,
            wz = o.z - f.z,
            l = Math.hypot(wx, wy, wz) || 1;
          b.add('dash', 0xffd98a, f.x + wx / 2, y + 1.8 + wy / 2, f.z + wz / 2, 0.03, 0.03, l, Math.atan2(wx, wz), 0, -Math.asin(wy / l));
          b.add('ring', 0xffd98a, o.x, oy - 0.2, o.z, 0.75, 0.75, 0.75, 0, 0.25 * Math.sin(t * 3 + o.id));
        }
      }
      if (charge && shape === 'slam') {
        // where it will land, all of it from the first moment; and how soon
        // (laid along the ground piece by piece: on a slope half of one flat ring is under the grass)
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2,
            px = f.x + Math.cos(a) * (slamOf(f) - 0.25),
            pz = f.z + Math.sin(a) * (slamOf(f) - 0.25);
          b.add('dash', charge > 0.8 ? 0xffffff : 0xff5a3a, px, ground(px, pz) + 0.1, pz, 0.5, 0.04, 0.74, -a);
        }
        for (let i = 0; i < 3; i++) b.add('ring', charge > 0.8 ? 0xffffff : 0xffa070, f.x, y + 0.08, f.z, slamOf(f) * Math.max(0.1, charge - i * 0.03));
      }
      if (f.state === 'strike' && shape === 'slam' && f.t < 0.05) this.burst(f.x, y + 0.2, f.z, wyrm ? WYRMS[wyrmOf(f)].breath : 0xffb070, wyrm ? 70 : 40, 8);
      if (charge && shape === 'sweep') {
        // an arc on the ground, drawn from the side it will come from: stepping aside is not enough
        const from = c.style(f) === 1 ? -1 : 1,
          // as far as it reaches, and the step it takes into it
          wide = REACH[f.kind] + 0.5,
          n = 13;
        for (let i = 0; i < n * Math.min(1, charge * 1.35); i++) {
          const a = f.face + from * (1.45 - (i / (n - 1)) * 2.9),
            px = f.x + Math.sin(a) * wide,
            pz = f.z + Math.cos(a) * wide;
          b.add('dash', charge > 0.8 ? 0xffffff : 0xff5a3a, px, ground(px, pz) + 0.09, pz, wide * 0.2, 0.03, 0.22, a);
        }
        if (charge > 0.8) b.add('ember', 0xffffff, f.x, y + 2.3, f.z, 0.34, 0.5, 0.34, t * 9);
      }
      if (charge && shape === 'cut') {
        // as far as it reaches, with the step it takes into it
        const mid = (REACH[f.kind] + RUNS.cut * LASTS.cut) / 2;
        b.add('ring', charge > 0.8 ? 0xffffff : 0xff5a3a, f.x + dir.x * mid, y + 0.07, f.z + dir.z * mid, 0.3 + mid * charge);
        if (charge > 0.8) b.add('ember', 0xffffff, f.x, y + 2.3, f.z, 0.34, 0.5, 0.34, t * 9);
      }
      if (open) for (let i = 0; i < 4; i++) b.add('ember', GOLD, f.x + Math.cos(t * 4 + i * 1.57) * 0.55, y + 2.35, f.z + Math.sin(t * 4 + i * 1.57) * 0.55, 0.1);
      const hp = c.hp(f),
        most = f.most;
      if (f.kind === 4 || wyrm || (f.at < 0 && hp === most)) continue; // (a champion's is at the top of the screen)
      if (Math.hypot(this.cam.position.x - f.x, this.cam.position.z - f.z) < 2.5) continue; // (it would hang across the view)
      const w = f.kind === 2 || f.kind === 5 ? 1.5 : 1,
        k = hp / most,
        tall = y + (f.kind === 5 ? 3.3 : f.kind === 2 || f.kind === 7 ? 2.95 : 2.6),
        rx = Math.cos(this.yaw),
        rz = -Math.sin(this.yaw);
      b.add('dash', 0x14101a, f.x, tall, f.z, w + 0.06, 0.12, 0.02, this.yaw);
      b.add('dash', open ? GOLD : 0xff5a4a, f.x - (rx * w * (1 - k)) / 2 + Math.sin(this.yaw) * 0.03, tall, f.z - (rz * w * (1 - k)) / 2 + Math.cos(this.yaw) * 0.03, w * k, 0.08, 0.02, this.yaw);
    }
  }
  /** The nearest doubt that is after you. */
  private rival(): Foe | null {
    let best: Foe | null = null,
      near = 11;
    for (const f of this.realm.camps.foes) {
      const d = Math.hypot(f.x - this.me.x, f.z - this.me.z) * (f.kind === 8 ? 0.5 : 1);
      if (!f.down && f.at === this.me.slot && d < near) (near = d), (best = f);
    }
    return best;
  }

  private dust(b: Batch, dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.puffs[i] = this.puffs[this.puffs.length - 1];
        this.puffs.pop();
        continue;
      }
      p.vy -= 5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = (p.k * p.life) / p.max;
      b.add('ember', p.c, p.x, p.y, p.z, k, k * (1 + 0.6 * Math.abs(p.vy)), k);
    }
  }

  /** A conversation is filmed from here, whatever the player's own camera does. */
  private take: Take | null = null;
  private rolling = 0;
  /** Who of FOLK is speaking, or −1, and whether they shake their head at it. */
  speaking = -1;
  articulation?: number;
  denying = false;
  frame(take: Take | null): void {
    this.take = take;
    this.rolling = 0;
    // (from high up, the whole land is the picture: the haze stands back)
    const high = !!take && take.from.y > 80;
    this.fog.near = high ? 420 : 110;
    this.fog.far = high ? 2600 : 950;
    if (take) return;
    this.cam.fov = 56;
    this.cam.updateProjectionMatrix();
  }
  private film(s: Take, dt: number): void {
    const k = Math.min(s.most, (this.rolling += dt) * s.push);
    this.cam.position.set(s.from.x + (s.to.x - s.from.x) * k, s.from.y + (s.to.y - s.from.y) * k, s.from.z + (s.to.z - s.from.z) * k);
    this.cam.lookAt(bend(this.tip.set(s.to.x, s.to.y, s.to.z), this.cam));
    this.cam.fov = s.fov;
    this.cam.updateProjectionMatrix();
  }

  /** Puts `tip` where this point of the world is drawn. What has gone under the horizon is shown on it. True if it is behind the eye. */
  private drawnAt(x: number, y: number, z: number): boolean {
    const eye = this.cam.position,
      p = bend(this.tip.set(x, y, z), this.cam),
      far = Math.hypot(x - eye.x, z - eye.z),
      high = eye.y - SEA;
    if (far > horizonAt(high)) p.y = Math.max(p.y, eye.y - dipAt(high) * far);
    const e = this.cam.matrixWorldInverse.elements;
    return e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14] > -this.cam.near;
  }

  /** Where a point of the world is on the glass, in CSS pixels, or null when it is behind or off it. */
  onGlass(x: number, y: number, z: number): { x: number; y: number } | null {
    const behind = this.drawnAt(x, y, z),
      p = this.tip.project(this.cam);
    return behind || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95 ? null : { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  }

  /** Where to look for this: its place on the glass, or on an oval inside the edge, and which way it lies from there. */
  toward(x: number, y: number, z: number): { x: number; y: number; off: boolean; turn: number } {
    const back = this.drawnAt(x, y, z) ? -1 : 1,
      p = this.tip.project(this.cam),
      at = this.lead;
    let px = p.x * back,
      py = p.y * back;
    at.off = back < 0 || Math.abs(px) > 0.93 || Math.abs(py) > 0.9;
    if (at.off) {
      // (straight behind is below)
      const far = Math.hypot(px / 0.8, py / 0.62) || 1;
      if (px || py) (px /= far), (py /= far);
      else py = -0.62;
    }
    at.x = ((px + 1) / 2) * innerWidth;
    at.y = ((1 - py) / 2) * innerHeight;
    at.turn = Math.atan2(-py * innerHeight, px * innerWidth);
    return at;
  }
  private lead = { x: 0, y: 0, off: false, turn: 0 };

  /** Which way round the picture is taken from: `yaw`, but that it looks a little into a bend, or behind. */
  private eye = Math.PI;
  private back = false;
  private ahead = 0;
  /** How hard it pulls or brakes, as the eye feels it; the width of the view; and the road under the wheels. */
  private heave = 0;
  private nod = 0;
  /** How much the pace of my own feet widens the view: slow to come and go. */
  private brisk = 0;
  private wide = 56;
  private road = 0;
  /** A second wind, 1 as it comes and then going; and the last catch I was in: 1 caught, −1 caught them. */
  private lifted = 0;
  private winded = false;
  private felt = 0;
  private feltFor = 9;

  private camera(dt: number, f: Figure, calm: boolean): void {
    const me = this.me,
      out = f.spirit,
      flat = MODES[f.mode] === 'flat',
      ride = me.mode === 'ride',
      inCar = me.driving || me.pillion?.car,
      giant = me.giant ?? GIANTS[me.pillion ? giantRidden(me.pillion.steed) : -1],
      k = 1 - Math.exp(-11 * dt);
    // Let a jump rise in the frame. Limit lag on the way back down so a
    // plunging blade and the point of contact stay above the controls.
    const onFoot = !me.flip && (me.mode === 'air' || me.mode === 'walk');
    this.eased += (me.y - this.eased) * (1 - Math.exp(-(me.grounded ? 9 : 14) * dt));
    if (onFoot) this.eased = Math.min(this.eased, me.y + 0.28);
    const up = me.flip ? -1.3 : me.small ? 0.7 : me.great ? 2.6 : ride ? (giant ? giant.seat + 1 : me.wyrm ? 3.1 : inCar ? 1.31 : me.steed >= BIKE || me.pillion ? 1.7 : 2.4) : 1.55 - 0.8 * (1 - this.follow) * (1 - this.shoulder);
    // Very fast, the eye goes up and back a little, to see further over the round of the world.
    this.rush = THREE.MathUtils.damp(this.rush, ride && !out ? THREE.MathUtils.smoothstep(me.speed, 40, 190) : 0, 1.6, dt);
    if (out) this.want.set(out.x, out.y + 1.2, out.z);
    else this.want.set(me.x, this.eased + up + this.rush * 0.7, me.z);
    if (this.posing) this.want.set(this.posing.x, this.eased + up - 0.35, this.posing.z);
    // In a fight the picture leans to hold you both, and stands back a little.
    const foe = out || inCar || this.sighting ? null : (this.locked ?? this.rival());
    this.shoulder = THREE.MathUtils.damp(this.shoulder, +this.sighting, 12, dt);
    if (this.shoulder > 0.01) {
      this.want.x += Math.cos(this.yaw) * 0.85 * this.shoulder;
      this.want.z -= Math.sin(this.yaw) * 0.85 * this.shoulder;
    }
    if (this.locked && foe) {
      // the camera comes round behind you, so both stay in the picture
      const d = Math.atan2(me.x - foe.x, me.z - foe.z) - this.yaw;
      this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-6 * dt));
    }
    if (foe) {
      this.want.x += (foe.x - me.x) * 0.22;
      this.want.z += (foe.z - me.z) * 0.22;
    }
    if (this.vow && !calm && !out && this.idleLook > 0.5 && !this.sighting) {
      const d = Math.atan2(me.x - this.vow.x, me.z - this.vow.z) - this.yaw;
      this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-2.2 * dt));
    }
    this.vow = null;
    this.fight = THREE.MathUtils.damp(this.fight, foe ? 1.22 : 1, 3, dt);
    // Left alone at speed, it settles in behind you.
    this.idleLook += dt;
    const behind = Math.atan2(Math.sin(me.face + Math.PI - this.yaw), Math.cos(me.face + Math.PI - this.yaw));
    const bike = ride && (me.steed >= BIKE || !!me.pillion);
    if (inCar && this.idleLook > .56 && me.speed > 1.2) {
      this.yaw += behind * (1 - Math.exp(-(calm ? 4.2 : 6) * dt));
      this.pitch = THREE.MathUtils.damp(this.pitch, .19 + .07 * this.rush - (calm ? 0 : .35 * me.pitch), 3, dt);
    } else if (this.course?.next && !foe && !this.sighting) {
      // Lead a bend while running forward. Looking around or steering
      // sideways gives control straight back, as does missing the ring.
      const gate = this.course.target;
      const turn = Math.atan2(me.x - gate.x, me.z - gate.z) - this.yaw;
      const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (!calm && this.idleLook > 0.6 && me.speed > 5 && Math.abs(behind) < 0.52 && Math.abs(angle) < 1.8)
        this.yaw += angle * (1 - Math.exp(-5.5 * dt));
    } else if (!foe && !flat && this.idleLook > (bike ? 0.6 : 1.4) && me.speed > 8.5 && Math.abs(behind) < 2.2) this.yaw += behind * (1 - Math.exp(-(bike ? 2 : 1.1) * dt));
    if (this.aim.distanceTo(this.want) > 12 + (ride ? me.speed * dt : 0)) this.aim.copy(this.want);
    else {
      if (ride && dt > 0) {
        // Follow where it has been all through the frame, not only where it ends: else, at two hundred metres a second, a
        // frame that comes a little early or late is seen as a jolt.
        const rate = inCar ? 27 : 11,
          left = Math.exp(-rate * dt),
          back = (1 - left) / (rate * dt);
        this.aim.sub(this.wanted).multiplyScalar(left).addScaledVector(this.wanted, back).addScaledVector(this.want, 1 - back);
      } else this.aim.lerp(this.want, k);
      // (the motorbike goes very fast: on a short leash the eye never falls so far behind that it has to jump)
      const lag = ride ? this.aim.distanceTo(this.want) : 0;
      if (lag > 4) this.aim.lerp(this.want, 1 - 4 / lag);
    }
    // (left looking at the sky, or at the front wheel, at speed: back to where one sees the road, once the hand is off)
    if (bike && !inCar && me.grounded && !foe && !this.sighting && this.idleLook > 2 && me.speed > 25) this.pitch = THREE.MathUtils.damp(this.pitch, THREE.MathUtils.clamp(this.pitch, 0.17, 0.5), 1.4, dt);
    this.wanted.copy(this.want);
    // …but never so softly that a long fall, up or down, takes you out of the picture
    const slack = me.flip ? 0.5 : 1.6;
    if (!out) this.aim.y = THREE.MathUtils.clamp(this.aim.y, me.y + up - slack, me.y + up + (onFoot ? 0.4 : slack + this.rush * 0.7));
    if (flat && !me.hold) {
      // Square on to the picture.
      this.yaw += Math.atan2(Math.sin(-this.yaw), Math.cos(-this.yaw)) * (1 - Math.exp(-4 * dt));
      this.pitch += (0.06 - this.pitch) * (1 - Math.exp(-4 * dt));
    }
    if (this.lift !== null) {
      this.pitch += (this.lift - this.pitch) * (1 - Math.exp(-2 * dt));
      if (Math.abs(this.lift - this.pitch) < 0.02) this.lift = null;
    }
    // Come close on foot, with more room to see the next foothold at speed.
    // Keep the full field in fights, on the ascents and when zoomed out.
    const close = !out && !foe && !me.flip && !me.small && !me.great && (me.mode === 'walk' || me.mode === 'air') && !this.realm.ascentAt(me.x, me.z);
    const trail = close ? 0.73 + (calm ? 0.1 : 0.14 * THREE.MathUtils.smoothstep(me.speed, 2, 10)) : 1;
    this.follow = THREE.MathUtils.damp(this.follow, trail, trail > this.follow ? 5 : 2.6, dt);
    const near = this.dist < 6.4 ? (this.dist - 3.4) / 3 : 1 - THREE.MathUtils.smoothstep(this.dist, 6.4, 9);
    const distance = (this.dist - (1 - this.follow) * 6.4 * near) * (this.posing ? 0.72 : 1) + (this.posing ? this.posing.wide * 1.3 : 0);
    // Weight: pulling away, it leaves the eye behind a little; braking, it comes back to it.
    this.heave = THREE.MathUtils.damp(this.heave, bike && !calm ? THREE.MathUtils.clamp(me.pull / 34, -1, 1) : 0, 3.2, dt);
    // The eye looks into the bend, and leans with it.
    this.ahead = THREE.MathUtils.damp(this.ahead, bike && !calm && !this.sighting ? -me.lean * 0.1 * THREE.MathUtils.smoothstep(me.speed, 12, 60) : 0, 3, dt);
    const astern = this.behind && ride && !out;
    this.eye = this.yaw + this.ahead + (astern ? Math.PI : 0);
    // A second wind, and a catch: short, and only in the width of the view and how far off it stands.
    const wind = !!this.chase?.wind;
    if (wind && !this.winded) this.lifted = 1;
    this.winded = wind;
    this.lifted = calm ? 0 : this.lifted * Math.exp(-1.7 * dt);
    this.feltFor += dt;
    const jolt = calm || this.feltFor > 0.6 ? 0 : THREE.MathUtils.smoothstep(this.feltFor, 0, 0.07) * (1 - this.feltFor / 0.6) ** 2;
    const back = THREE.MathUtils.lerp(Math.max(3.4, distance), 2.7, this.shoulder) * this.fight * (1 + 0.35 * this.rush) * (1 + 0.09 * this.heave + (this.felt > 0 ? 0.2 : -0.12) * jolt) * (me.small ? 0.55 : me.great ? 1.5 : flat && !me.hold ? 1.7 : giant ? 2.7 : me.wyrm ? 2.1 : inCar ? 1.19 : ride ? 1.35 : me.mode === 'glide' || me.mode === 'carpet' ? 1.35 : 1),
      solids = this.close;
    solids.length = 0;
    if (!out) for (const s of this.realm.near(me.x, me.z, back + 1)) if (!CLOTH.has(s)) solids.push(s); // (tents dissolve instead of pushing the eye in)
    // Backed against a wall, the eye goes up and looks over, rather than into the back of your head.
    let fit = this.room(back, this.above, flat);
    const wants = fit < 0.55 && this.pitch < 1.1 && this.room(back, OVER, flat) > fit + 0.15 ? OVER : this.above > 0.05 && fit > 0.3 && this.room(back, 0, flat) < 0.6 ? this.above : 0;
    this.above = THREE.MathUtils.damp(this.above, out || me.mode === 'climb' || this.sighting ? 0 : wants, this.sighting ? 12 : wants > this.above ? 5 : 2, dt); // (never while aiming: it would move the mark)
    const tip = Math.min(1.3, this.pitch + this.above),
      sx = Math.sin(this.eye) * Math.cos(tip),
      sy = Math.sin(tip),
      sz = Math.cos(this.eye) * Math.cos(tip),
      lean = this.above * LEAN;
    // (looking behind is a cut, there and back: swept round at this speed it would only be a blur)
    if (astern !== this.back) this.near = fit;
    this.back = astern;
    this.near = fit < this.near ? THREE.MathUtils.damp(this.near, fit, 22, dt) : THREE.MathUtils.damp(this.near, fit, 3.5, dt);
    const d = back * this.near;
    this.look.set(this.aim.x - Math.sin(this.eye) * lean, this.aim.y, this.aim.z - Math.cos(this.eye) * lean);
    this.cam.position.set(this.look.x + sx * d, this.look.y + sy * d, this.look.z + sz * d);
    this.landing += dt;
    if (!calm && !this.sighting && this.landing < 0.46) {
      const spring = this.compression * 0.19 * Math.sin(this.landing * 19) * Math.exp(-this.landing * 8);
      this.cam.position.y -= spring;
      this.look.y -= spring * 1.44;
    }
    if (calm) this.shake = 0;
    // The road, felt through the wheels: the eye moves by a finger's width and the horizon stays where it is.
    const rough = bike && !calm && me.grounded && !me.wyrm && !giant ? THREE.MathUtils.smoothstep(me.speed, 25, 200) * (pavedAt(me.x, me.z) ? 0.6 : 1) : 0;
    if (rough > 0.01) {
      this.road = (this.road + dt * (0.6 + 0.4 * rough)) % 1000;
      const r = this.road,
        up = 0.016 * rough * (Math.sin(r * 71) + 0.6 * Math.sin(r * 113 + 1.3)),
        by = 0.008 * rough * Math.sin(r * 59 + 0.7);
      this.cam.position.y += up, this.look.y += up;
      this.cam.position.x += Math.cos(this.eye) * by, this.look.x += Math.cos(this.eye) * by;
      this.cam.position.z -= Math.sin(this.eye) * by, this.look.z -= Math.sin(this.eye) * by;
    }
    // (closer than this the lens would be inside your own head)
    const own = this.heroes[this.slot];
    if (own && !out && d < 1.15) own.group.visible = false;
    this.cam.lookAt(this.look);
    // on the motorbike, and under the glider, the horizon goes over a little with you
    this.tipped = THREE.MathUtils.damp(this.tipped, calm ? 0 : bike ? me.lean * (0.115 + 0.02 * this.rush) : me.mode === 'glide' && own ? own.group.rotation.z * 0.13 : 0, 5, dt);
    const roll = (astern ? -1 : 1) * this.tipped + (this.felt > 0 ? 0.05 : -0.02) * jolt;
    if (Math.abs(roll) > 0.001) this.cam.rotateZ(roll);
    this.cam.getWorldDirection(this.sees);
    this.look.copy(this.sees);
    if (astern) (this.look.x *= -1), (this.look.z *= -1);
    // the motorbike's nose dips as it brakes and lifts as it pulls, by a degree at most (after `look`: it never steers or aims)
    this.nod = THREE.MathUtils.damp(this.nod, bike && !calm && !this.sighting && me.grounded && !inCar && !me.beast ? THREE.MathUtils.clamp(me.pull / 34, -1, 1) * 0.017 : 0, 4, dt);
    if (Math.abs(this.nod) > 0.0002) {
      this.cam.rotateX(astern ? -this.nod : this.nod);
      this.cam.updateMatrixWorld();
    }
    // Shaken last of all, so that what is aimed at stays where it was; the next picture looks straight again by itself.
    if (this.shake > 0.01) {
      const t = performance.now() / 1000; // (a blow that stops time still shakes)
      this.cam.rotateX(sway(this.shake, t, 0));
      this.cam.rotateY(sway(this.shake, t, 1));
      this.cam.rotateZ(sway(this.shake, t, 2));
      this.shake *= Math.exp(-3.5 * dt); // (squared in sway: gone as fast as exp(-7t))
    }
    // (on wheels it goes on opening all the way to 799 km/h, so that 700 still feels faster than 400)
    const { smoothstep } = THREE.MathUtils,
      fast = calm || me.speed < 7.5 ? 0 : bike ? 13 * smoothstep(me.speed, 8.5, 50) + 13 * smoothstep(me.speed, 40, 215) : Math.min(9, (me.speed - 7.5) * 4);
    this.brisk = bike ? fast : THREE.MathUtils.damp(this.brisk, fast, 2, dt);
    this.wide += (56 - 14 * this.shoulder + this.brisk - this.wide) * (1 - Math.exp(-4 * dt));
    const fov = this.wide + 6 * this.lifted + (this.felt > 0 ? 8 : -7) * jolt;
    if (Math.abs(fov - this.cam.fov) > 0.02) {
      this.cam.fov = fov;
      this.cam.updateProjectionMatrix();
    }
  }

  private tipped = 0;
  /** Extra tip of the view, to look over a wall behind. */
  private above = 0;
  /** How much of the way back to the eye is free with the view tipped this much further over you (0.03–1). */
  private room(back: number, over: number, flat: boolean): number {
    const pitch = Math.min(1.3, this.pitch + over),
      ax = this.aim.x - Math.sin(this.eye) * over * LEAN,
      az = this.aim.z - Math.cos(this.eye) * over * LEAN,
      sx = Math.sin(this.eye) * Math.cos(pitch),
      sy = Math.sin(pitch),
      sz = Math.cos(this.eye) * Math.cos(pitch);
    const n = Math.max(14, Math.ceil(back / 0.4)); // (coarser steps miss a wall's edge)
    let i = 1;
    for (; i <= n; i++) {
      const d = (back * i) / n;
      if (this.shut(ax + sx * d, this.aim.y + sy * d, az + sz * d, flat)) break;
    }
    // Tipped over a low wall, the eye must still see you, not the wall's far side.
    if (over > 0.05) while (i > 1 && this.hides(ax + (sx * back * (i - 1)) / n, this.aim.y + (sy * back * (i - 1)) / n, az + (sz * back * (i - 1)) / n, flat)) i--;
    return Math.max(0.03, (i - 1) / n);
  }
  /** Is there something between you and an eye here? */
  private hides(x: number, y: number, z: number, flat: boolean): boolean {
    for (let k = 1; k < 24; k++) if (this.shut(this.aim.x + ((x - this.aim.x) * k) / 24, this.aim.y + ((y - this.aim.y) * k) / 24, this.aim.z + ((z - this.aim.z) * k) / 24, flat)) return true;
    return false;
  }
  /** Is this point in the ground, or in (or within a hand of) something solid? */
  private shut(x: number, y: number, z: number, flat: boolean): boolean {
    if (y < ground(x, z) + 0.25) return true;
    if (!flat) for (const s of this.close) if (this.me.solid(s) && y > s.y0 - 0.15 && y < s.y1 + 0.15 && (s.r ? Math.hypot(x - s.x, z - s.z) < s.r + 0.2 : Math.abs(x - s.x) < s.hx + 0.2 && Math.abs(z - s.z) < s.hz + 0.2)) return true;
    return false;
  }

  dispose(): void {
    this.alive = false;
    this.downpour.dispose();
    this.art.dispose();
    this.tracks.dispose();
    this.tagArt.dispose();
    this.hideArt.dispose();
    this.slip.dispose();
    this.life.dispose();
    this.story.dispose();
    this.wall.dispose();
    this.wild.dispose();
    this.wilds.dispose();
    this.fabled.dispose();
    this.wyrms.forEach((w) => w?.dispose());
    this.keepers.forEach((k) => k?.dispose());
    this.hewn.forEach((h) => h && (disposeMeshes(h.g), h.wake.dispose()));
    this.missiles.dispose();
    this.rock.dispose();
    this.live.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.env?.dispose();
    this.post?.dispose();
    this.key.shadow.map?.dispose();
    this.heroes.forEach((h) => h?.dispose());
    this.spirits.forEach((h) => h?.dispose());
    this.ghosts.forEach((m) => m.dispose());
    this.folk.forEach((p) => p?.dispose());
    this.foes.forEach((f) => f?.dispose());
    this.bikes.forEach((k) => k?.dispose());
    this.cars.forEach((k) => k?.dispose());
    // (forEach passes over the empty places: a guest's own is made before the host's is)
    this.wings.forEach((w) => (w.geometry.dispose(), (w.material as THREE.Material).dispose()));
    for (const g of [...this.steeds, ...this.goats.map((q) => q.g), ...(this.deer ? [this.deer] : [])]) g.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  }
}
