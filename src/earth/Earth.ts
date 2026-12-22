import * as THREE from 'three';
import type { InputState } from '../core/types';
import { SiddhiKit } from '../siddhi/SiddhiKit';
import type { AudioHooks, FoldStop, PowerKeys, SiddhiBody, SiddhiWorld } from '../siddhi/SiddhiWorld';
import { buildHero } from '../overworld/HeroArt';
import { getGlowTexture, glowSprite } from '../overworld/IslandArt';
import { ABILITIES } from '../overworld/OverworldRules';
import { ABILITY_ICONS } from '../overworld/PowerIcons';
import { BOONS } from '../overworld/Villagers';
import { EarthArt } from './EarthArt';
import { DESERT, HERO_START, LANDMARKS, MANGO, SNOW, SOLIDS, SPAWNS, VILLAGE, WALLS, cityAt, groundSpeedAt, inBounds, isWater, terrainAt, terrainWeight, type City } from './EarthMap';
import { EarthRouter } from './EarthRouter';
import type { EarthThing, ThingKind } from './EarthThing';
import { ALL_SIDDHIS, isPassive, type P, type Reaction, type SiddhiEvent, type SiddhiId } from './SiddhiEvent';
import { resetDimState, ruleFor, rule10D, type Dim, type MoveBody, type Rule, type RuleCtx } from './dims';
import { makeThing } from './things';
import { loadHumanAssets } from '../entities/HumanCharacter';
import { loadStudioEnvironment } from '../render/Environment';
import { paintedSky } from '../render/ArenaWorld';
import { RiggedPerson, type RigMotion } from './EarthHumans';
import { PLAYER_COLORS } from '../net/CoopSession';
import { talk, talkVerb } from './Talk';
import { lensBody } from './dims/looks/high';
import { LOOKS, type CameraMode, type Look } from './dims/looks/Look';

/**
 * Earth: Tārā's village, walked in god mode after the journey. Every siddhi is held, nothing can hurt you,
 * and everyone and everything nearby answers each power you use. Solo only.
 */

export interface EarthCallbacks {
  audio: AudioHooks;
  /** For the studio light the rigged humans' skin needs (none in tests). */
  renderer?: THREE.WebGLRenderer;
  onLeave: () => void;
  /** Visiting before the journey is done: only the powers earned so far (default: every siddhi). */
  held?: ReadonlySet<SiddhiId>;
}

const CODES = new Map<SiddhiId, string[]>([...ABILITIES, ...BOONS].map((s) => [s.id, s.codes]));
const INFO = new Map<string, { name: string; siddhi: string; codes: string[] }>([...ABILITIES, ...BOONS].map((s) => [s.id, s]));
/** The always-on boons, listed in the siddhi drawer so each one can be clicked too. */
const PASSIVE_BOONS = BOONS.filter((b) => b.codes.length === 0);
const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** Keyless siddhis tick on their own; the rainbow body waits for SPACE under the mango tree. */
const PASSIVE = ALL_SIDDHIS.filter((id) => isPassive(id) && id !== 'rainbow');
const ANIMALS = new Set<ThingKind>(['cow', 'goat', 'dog', 'bird']);
const PEOPLE = new Set<ThingKind>(['tara', 'child', 'villager', 'potter', 'priest', 'fisherman']);
const START_FACING = new THREE.Vector2(0.3, 1).normalize();
const HERO_LOOK = 1.3;
const WALL_HALF = 0.25;
const TICK = 0.5;
const WALK_SPEED = 5.6;
const SKY = 0x8fd4f5;
const RAINBOW_SECONDS = 6;
const PHOWA_SECONDS = 4;
const MARK_SECONDS = 4;
/** How long a new dimension's look takes to blend in. */
const LOOK_SECONDS = 0.6;
/**
 * The 2.5D view: a narrow lens from further away, so the village reads like a painted board seen at an angle
 * (no wide-angle stretch at the edges). CAM_K scales every framing to keep the old field of view's coverage.
 */
const CAM_FOV = 30;
const CAM_K = Math.tan((48 / 2) * (Math.PI / 180)) / Math.tan((CAM_FOV / 2) * (Math.PI / 180));
const ZOOM_MIN = 0.55;
const ZOOM_MAX = 2;
const ZOOM_START = 1.3;
/** Things further than this from the hero hold still (they are out of sight), unless they follow you. */
const LIVE_R = 70;
/** People stroll only where walking is ordinary (not on a point, a thread, a page, in the breath or the light). */
const WANDER_DIMS = new Set<Dim>([3, 4, 5, 7, 8, 9]);
/** How close you must stand to talk to, pet or use something. */
const TALK_R = 3.2;
const HERO_HEIGHT = 2.2;
/** Powers that go somewhere: with the cursor over the world they head toward it. */
const AIMED = new Set<SiddhiId>(['blink', 'dash', 'tejolesya', 'hop', 'leap']);
const SKY_DESERT = 0xf3d6a2;
const SKY_SNOW = 0xd9e6f4;
/** What the cursor calls each kind of thing (cows, trees and flowers take their city's shape). */
const THING_NAMES: Record<ThingKind, string> = {
  tara: 'Tārā', child: 'a child', villager: 'a villager', potter: 'the potter', priest: 'the priest', fisherman: 'the fisherman',
  cow: 'a cow', goat: 'a goat', dog: 'a dog', bird: 'a bird', pot: 'a clay pot', bell: 'a temple bell', lamp: 'a lamp', boat: 'a boat',
  ice: 'the kulfi cart\u2019s ice', boulder: 'a boulder', well: 'the well', kite: 'a kite', flower: 'a flower', tree: 'a tree',
};
function thingName(t: EarthThing): string {
  if (t.kind === 'tree' && Math.hypot(t.pos.x - MANGO.x, t.pos.z - MANGO.z) < 1) return 'the great mango tree';
  const land = terrainAt(t.pos.x, t.pos.z);
  if (land === 'desert') {
    if (t.kind === 'cow') return 'a camel';
    if (t.kind === 'tree') return 'a date palm';
    if (t.kind === 'flower') return 'a flowering cactus';
    if (t.kind === 'potter') return 'the spice seller';
  }
  if (land === 'snow') {
    if (t.kind === 'cow') return 'a yak';
    if (t.kind === 'tree') return 'a pine';
    if (t.kind === 'priest') return 'a monk';
    if (t.kind === 'ice') return 'the frozen fountain';
    if (t.kind === 'flower') return 'a blue poppy';
  }
  return THING_NAMES[t.kind];
}
/** The kit speaks of the island (doubts, petals, the bridge); Earth has none of those. */
export const EARTH_TOASTS = new Map<string, string>([
  ['You sit, and breathe. Your heart is already full.', 'You sit, and breathe.'],
  ['The doubt turns gold. It’s on your side now!', 'It trusts you now. It’ll follow a while.'],
  ['No doubt close enough to ask.', 'No creature near enough to ask.'],
  ['No doubt near enough to slip into.', 'No one near enough to slip into.'],
  ['OMMMM… the doubts can’t touch you for a moment.', 'OMMMM… the whole village hums along.'],
  ['…………  (the doubts hang still)', '…………'],
  ['You let go of your body. The doubts can’t find you.', 'You let go of your body. Light as a thought.'],
  ['You wish… and three petals drift down.', 'You wish… and the air smells of flowers.'],
  ['DUSK · the bridge of light appears', 'DUSK'],
]);

/** Fold and tayy land a step south of a place, clear of its trunk, well or boulder. */
const stopAt = (x: number, z: number): THREE.Vector2 => new THREE.Vector2(x, z + 2.5);

export class Earth {
  readonly realisticOutput = true as const;
  private root = new THREE.Group();
  private art!: EarthArt;
  private things: EarthThing[] = [];
  private router!: EarthRouter;
  private kit!: SiddhiKit;
  private hero = buildHero();
  private blob: THREE.Object3D | null = null;
  private mark = glowSprite(0xfff1b0, 3, 0);
  /** Where pointTo put the mark, before any look moves it. */
  private markAt = new THREE.Vector2();
  private input!: InputState;
  /** Keys a clicked HUD slot pressed: they count as pressed on the next frame. */
  private injected = new Set<string>();
  private injectedNext = new Set<string>();
  /** This frame's real presses plus the injected ones; rebuilt in place. */
  private jp = new Set<string>();
  private inWrap: InputState = { keys: new Set(), justPressed: this.jp, mouseNDC: new THREE.Vector2(), mouseDown: false, mouseJustClicked: false, mouseDelta: new THREE.Vector2(), wheelDelta: 0 };
  /** A clicked keyless siddhi, fired on the next frame. */
  private clickedPassive: SiddhiId | null = null;
  private drawerOpen = false;
  private pendingDim: Dim | null = null;

  // ── the cursor ──
  private canvas = document.getElementById('game-canvas') as HTMLElement | null;
  /** The pointer's last move was over the world (not the HUD or a panel). */
  private overCanvas = false;
  private onPointerMove = (e: Event): void => {
    this.overCanvas = e.target === this.canvas;
  };
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private hit = new THREE.Vector3();
  /** Where the cursor meets the ground this frame (valid only while `cursorOk`). */
  readonly cursor = new THREE.Vector2();
  cursorOk = false;
  /** The thing under the cursor. */
  hovered: EarthThing | null = null;
  /** Click-to-walk: where the hero is heading, the thing he is walking up to, and how close counts as there. */
  walkTo: THREE.Vector2 | null = null;
  private walkToV = new THREE.Vector2();
  private walkThing: EarthThing | null = null;
  private walkStop = 0.4;
  private walkBest = Infinity;
  private walkStuckT = 0;
  private hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  private goRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  private goT = 0;
  private hoverEl: HTMLDivElement | null = null;
  private hoverShown: EarthThing | null = null;
  private cursorStyle = '';
  /** The 2.5D view starts pulled back to show more of the land; the wheel moves it. */
  private userZoom = ZOOM_START;
  private city: City | null = VILLAGE;
  private skyC = new THREE.Color();

  // ── the rigged humans, and talking ──
  private heroRig: RiggedPerson | null = null;
  private disposed = false;
  private prevEnv: THREE.Texture | null = null;
  private prevEnvI = 1;
  private envSet = false;
  private talkN = new Map<EarthThing, number>();
  /** The hero's nod while he talks. */
  private talkT = 0;
  /** The nearest thing you can talk to, pet or use (for the ENTER prompt). */
  nearby: EarthThing | null = null;
  private promptText = '';
  private onDialClick = (e: Event): void => {
    const t = (e.target as HTMLElement).closest('[data-dim]') as HTMLElement | null;
    if (t) this.pendingDim = Number(t.dataset.dim) as Dim;
  };
  private onHudClick = (e: Event): void => {
    const el = (e.target as HTMLElement).closest('[data-power]') as HTMLElement | null;
    if (!el) {
      if ((e.target as HTMLElement).closest('.ow-siddhi-count')) {
        this.drawerOpen = !this.drawerOpen;
        this.renderHud(true);
      }
      return;
    }
    this.usePick(el.dataset.power as SiddhiId);
  };

  // ── the dimension dial ──
  private rule: Rule = ruleFor(3);
  /** 0→1 over LOOK_SECONDS after a switch. */
  lookBlend = 1;
  private fromLook: Look = LOOKS[3];
  private toLook: Look = LOOKS[3];
  private offA = new THREE.Vector3();
  private offB = new THREE.Vector3();
  private lookA = new THREE.Vector3();
  private lookB = new THREE.Vector3();
  private skyA = new THREE.Color();
  private skyB = new THREE.Color();
  /** What the kit sees of the keys after the rule filters the walk; rebuilt in place each frame. */
  private moveIn: InputState = { keys: new Set(), justPressed: new Set(), mouseNDC: new THREE.Vector2(), mouseDown: false, mouseJustClicked: false, mouseDelta: new THREE.Vector2(), wheelDelta: 0 };
  private mv = { x: 0, z: 0 };
  private mb: MoveBody = lensBody; // shared with the 4D look
  private heroP: P = { x: 0, z: 0 };
  private probe: P = { x: 0, z: 0 };
  private prevPos = new THREE.Vector2();
  private step = new THREE.Vector2();
  private ruleCtx: RuleCtx = {
    things: [],
    hero: this.heroP,
    now: 0,
    toast: (msg) => this.toast(msg),
    fire: (id, at, reach) => {
      const e = this.evtAt(this.evt, id, true);
      e.at.x = at.x;
      e.at.z = at.z;
      this.fire(e, this.ruleCtx.now, reach);
    },
  };
  private reachOk = (t: EarthThing): boolean => this.rule.reachable(t, this.mb);
  private dialEl = document.getElementById('earth-dial');

  get dim(): Dim {
    return this.rule.dim;
  }

  /** Siddhis pressed this frame; cleared and reused. */
  private pressedIds = new Set<SiddhiId>();
  private tickT = 0;
  private rainbowT = 0;
  private phowaT = 0;
  private liftNow = 0;
  private markT = 0;
  private tayyIdx = 0;
  private scaleNow = 1;
  private zoomNow = 1;
  private reacted = new Set<EarthThing>();
  private evt: SiddhiEvent = { siddhi: 'pulse', at: { x: 0, z: 0 }, dir: { x: 0, z: 0 } };
  private passiveEvt: SiddhiEvent = { siddhi: 'pulse', at: { x: 0, z: 0 }, passive: true };
  private scratch = new THREE.Vector2();
  private camTarget = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camWant = new THREE.Vector3();

  private prevBackground: THREE.Color | THREE.Texture | null = null;
  private prevFog: THREE.Fog | THREE.FogExp2 | null = null;
  private prevFov = 55;

  private hud = document.getElementById('ow-hud')!;
  private abilitiesEl = document.getElementById('ow-abilities')!;
  private boonsEl = document.getElementById('ow-boons')!;
  private promptEl = document.getElementById('ow-prompt')!;
  private toastEl = document.getElementById('ow-toast')!;
  /** Hearts, petals and the island map mean nothing here. */
  private islandOnly = [document.querySelector('.ow-top-left'), document.querySelector('.ow-map-wrap')] as (HTMLElement | null)[];
  private toastT = 0;
  private hudState = -1;
  private promptShown = false;
  private areaEl = document.getElementById('ow-area');
  private keysEl = document.querySelector('.ow-keys');
  private saved = { area: '', areaShow: false, keys: '' };

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private cb: EarthCallbacks
  ) {}

  enter(): void {
    this.things = SPAWNS.map((s) => makeThing({ kind: s.kind, at: { ...s.at } })); // things move; the map stays put
    this.art = new EarthArt(this.root);
    this.art.build(this.things);
    this.router = new EarthRouter(this.things);
    this.kit = new SiddhiKit(this.root, this.cb.audio, (msg, s) => this.toast(msg, s), this.world, () => buildHero(true));
    const held = this.cb.held;
    this.kit.abilities = new Set(ABILITIES.filter((a) => !held || held.has(a.id)).map((a) => a.id));
    this.kit.boons = new Set(BOONS.filter((b) => !held || held.has(b.id)).map((b) => b.id));
    this.kit.reset(new THREE.Vector2(HERO_START.x, HERO_START.z), START_FACING);
    this.blob = this.hero.root.getObjectByName('blob') ?? null;
    this.ruleCtx.things = this.things;
    this.applyDim(3); // every visit starts in 3D, with no lens state left from the last one
    this.lookBlend = 1;
    this.fromLook = this.toLook = LOOKS[3];
    this.root.add(this.hero.root, this.mark, this.dome);

    this.prevBackground = this.scene.background as THREE.Color | THREE.Texture | null;
    this.prevFog = this.scene.fog;
    this.prevFov = this.camera.fov;
    this.camera.fov = CAM_FOV;
    this.camera.updateProjectionMatrix();
    this.scene.background = new THREE.Color(SKY);
    this.scene.fog = new THREE.Fog(SKY, 34 * CAM_K, 100 * CAM_K);
    this.scene.add(this.root);

    this.hud.classList.remove('hidden');
    // the island's banner and key hint are not Earth's
    if (this.areaEl && this.keysEl) {
      this.saved = { area: this.areaEl.innerHTML, areaShow: this.areaEl.classList.contains('show'), keys: this.keysEl.innerHTML };
      this.areaEl.innerHTML = '<div class="ow-area-small">TĀRĀ\u2019S VILLAGE</div><div class="ow-area-big">EARTH</div><div class="ow-area-line"></div>';
      this.areaEl.classList.remove('show');
      void (this.areaEl as HTMLElement).offsetWidth; // restart the banner animation
      this.areaEl.classList.add('show');
      this.keysEl.innerHTML = '<kbd>WASD</kbd> / <kbd>CLICK</kbd> Walk &nbsp;·&nbsp; <kbd>WHEEL</kbd> Zoom &nbsp;·&nbsp; <kbd>[</kbd> <kbd>]</kbd> Dimension &nbsp;·&nbsp; <kbd>M</kbd> Atlas &nbsp;·&nbsp; <kbd>Esc</kbd> Go home';
    }
    for (const e of this.islandOnly) if (e) e.style.display = 'none';
    this.dialEl?.classList.remove('hidden');
    this.hud.addEventListener('click', this.onHudClick);
    if (typeof window !== 'undefined') window.addEventListener('pointermove', this.onPointerMove);
    this.overCanvas = false;
    for (const r of [this.hoverRing, this.goRing]) {
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      r.renderOrder = 2;
      this.root.add(r);
    }
    this.hoverEl = document.createElement?.('div') ?? null;
    if (this.hoverEl) {
      this.hoverEl.className = 'earth-hover hidden';
      this.hud.appendChild?.(this.hoverEl);
    }
    this.city = VILLAGE;
    this.userZoom = ZOOM_START;
    this.loadRigs();
    this.walkTo = null;
    this.dialEl?.addEventListener('click', this.onDialClick);
    this.cb.audio.setDimensionAmbience(3);
    this.renderHud(true);
    this.snapCamera();
  }

  // ───────────── The village, as Ajita's siddhis see it ─────────────

  private keys: PowerKeys = {
    pressed: (id) => this.keyed(id),
    boonPressed: (id) => this.keyed(id),
    hit: (code) => this.jp.has(code),
  };

  /** A HUD slot was clicked: press its key next frame, or fire a keyless siddhi straight at whoever is near. */
  usePick(id: SiddhiId): void {
    if (!this.holds(id)) return;
    if (id === 'size') {
      this.injectedNext.add(this.kit.body.size === 'normal' ? 'KeyZ' : 'KeyX');
      return;
    }
    const codes = CODES.get(id);
    if (codes && codes.length) {
      this.injectedNext.add(codes[0]);
      return;
    }
    if (id === 'rainbow') {
      const b = this.kit.body;
      if (Math.hypot(b.pos.x - MANGO.x, b.pos.y - MANGO.z) < 2.5 || (this.rule.rainbowAnywhere && b.sitting)) this.injectedNext.add('Space');
      else this.toast('RAINBOW BODY: stand under the great mango tree, beside Tārā.', 3);
      return;
    }
    this.clickedPassive = id;
  }

  private holds(id: SiddhiId): boolean {
    return this.kit.abilities.has(id as never) || this.kit.boons.has(id as never);
  }

  private keyed(id: SiddhiId): boolean {
    const codes = CODES.get(id);
    if (!codes || !this.holds(id)) return false;
    for (let i = 0; i < codes.length; i++) {
      if (this.jp.has(codes[i])) {
        this.pressedIds.add(id);
        return true;
      }
    }
    return false;
  }

  private world: SiddhiWorld = {
    walkable: (x, z, body) => this.walkable(x, z, body),
    isWater: (x, z) => isWater(x, z),
    collide: (_prev, next, _body, radius, ignoreWalls) => this.collide(next, radius, ignoreWalls),
    waterBlocked: () => undefined,
    groundSpeed: (p) => (this.kit.body.flyT > 0 ? 1 : groundSpeedAt(p.x, p.y)),
    // the router answers every keyed power after the kit has run, so the area powers need nothing here
    pulse: () => undefined,
    echo: () => undefined,
    tummo: () => undefined,
    mauna: () => 0,
    fireRay: (from, dir, range) => {
      let best: EarthThing | null = null;
      let bestD = range;
      for (const t of this.things) {
        if (!this.reachOk(t)) continue;
        const dx = t.pos.x - from.x;
        const dz = t.pos.z - from.y;
        const d = Math.hypot(dx, dz);
        if (d < bestD && (dx * dir.x + dz * dir.y) / Math.max(d, 1e-5) > 0.85) {
          bestD = d;
          best = t;
        }
      }
      return best ? this.scratch.set(best.pos.x, best.pos.z) : null;
    },
    befriendNearest: (at, within) => {
      const t = this.nearest(at, within, false);
      if (!t) return false;
      const r = t.react({ siddhi: 'vasita', at: { x: at.x, z: at.y } });
      if (r) {
        t.play(r);
        this.played(t, r, false, true); // the kit sounds the befriending; the router may answer too
      }
      return true;
    },
    swapNearest: (at, within) => {
      const t = this.nearest(at, within, true);
      if (!t) return null;
      const was = this.scratch.set(t.pos.x, t.pos.z);
      t.pos.x = at.x;
      t.pos.z = at.y;
      return was;
    },
    dropPetal: () => undefined,
    foldStops: (everywhere) => {
      const stops: FoldStop[] = LANDMARKS.map((l) => ({ label: `the ${l.label}`, pos: stopAt(l.at.x, l.at.z), facing: new THREE.Vector2(0, -1), tag: l.tag }));
      if (everywhere) for (const s of SPAWNS) stops.push({ label: `the ${s.kind}`, pos: stopAt(s.at.x, s.at.z) });
      return stops;
    },
    tayyTarget: () => {
      const l = LANDMARKS[(this.tayyIdx = (this.tayyIdx + 1) % LANDMARKS.length)].at;
      return stopAt(l.x, l.z);
    },
    travel: () => {
      this.phowaT = PHOWA_SECONDS; // Phowa: sight lifts above the village, then comes home
      this.toast('Your sight rises above the village…', 2.4);
    },
    recallTarget: (at) => {
      let best: EarthThing | null = null;
      let bestD = Infinity;
      for (const t of this.things) {
        if (this.reacted.has(t) || !this.reachOk(t)) continue;
        const d = Math.hypot(t.pos.x - at.x, t.pos.z - at.y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best ? new THREE.Vector2(best.pos.x, best.pos.z) : null;
    },
    hurt: () => false,
    heal: () => undefined,
    grace: () => undefined,
    blessedAt: () => false,
    pointTo: (pos) => {
      this.markAt.copy(pos);
      this.mark.position.set(pos.x, 1.4, pos.y);
      this.markT = MARK_SECONDS;
    },
    snapCamera: () => this.snapCamera(),
  };

  private walkable(x: number, z: number, body: SiddhiBody): boolean {
    const relax = this.rule.relax;
    return inBounds(x, z) && (relax === 'all' || relax === 'water' || !isWater(x, z) || this.kit.abilities.has('lightness') || body.flyT > 0);
  }

  private collide(next: THREE.Vector2, radius: number, ignoreWalls = false): void {
    if (this.rule.relax === 'all' || this.rule.relax === 'solids-slow') return;
    for (let i = 0; i < SOLIDS.length; i++) {
      const s = SOLIDS[i];
      const dx = next.x - s.x;
      const dz = next.y - s.z;
      const d = Math.hypot(dx, dz);
      const min = s.r + radius;
      if (d < min && d > 1e-5) next.set(s.x + (dx / d) * min, s.z + (dz / d) * min);
    }
    if (ignoreWalls) return;
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      const wx = w.x1 - w.x0;
      const wz = w.z1 - w.z0;
      const u = Math.max(0, Math.min(1, ((next.x - w.x0) * wx + (next.y - w.z0) * wz) / (wx * wx + wz * wz)));
      const cx = w.x0 + wx * u;
      const cz = w.z0 + wz * u;
      const dx = next.x - cx;
      const dz = next.y - cz;
      const d = Math.hypot(dx, dz);
      const min = WALL_HALF + radius;
      if (d < min && d > 1e-5) next.set(cx + (dx / d) * min, cz + (dz / d) * min);
    }
  }

  /** The nearest animal (or, with `people`, animal or person) within reach. */
  private nearest(at: THREE.Vector2, within: number, people: boolean): EarthThing | null {
    let best: EarthThing | null = null;
    let bestD = within;
    for (const t of this.things) {
      if ((!ANIMALS.has(t.kind) && !(people && PEOPLE.has(t.kind))) || !this.reachOk(t)) continue;
      const d = Math.hypot(t.pos.x - at.x, t.pos.z - at.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  // ───────────── Frame ─────────────

  update(dt: number, elapsed: number, input: InputState): void {
    if (input.justPressed.has('Escape')) {
      this.cb.onLeave();
      return;
    }
    // a clicked slot's key counts as pressed this frame
    const swap = this.injected;
    swap.clear();
    this.injected = this.injectedNext;
    this.injectedNext = swap;
    this.jp.clear();
    input.justPressed.forEach(this.addJp);
    this.injected.forEach(this.addJp);
    const w = this.inWrap;
    w.keys = input.keys;
    w.mouseNDC = input.mouseNDC;
    w.mouseDown = input.mouseDown;
    w.mouseJustClicked = input.mouseJustClicked;
    w.mouseDelta = input.mouseDelta;
    w.wheelDelta = input.wheelDelta;
    input = w;
    this.input = input;
    this.pressedIds.clear();
    const b = this.kit.body;
    if (input.justPressed.has('BracketLeft')) this.setDim(Math.max(0, this.rule.dim - 1) as Dim);
    if (input.justPressed.has('BracketRight')) this.setDim(Math.min(11, this.rule.dim + 1) as Dim);
    if (this.pendingDim !== null) {
      this.setDim(this.pendingDim);
      this.pendingDim = null;
    }
    this.lookBlend = Math.min(1, this.lookBlend + dt / LOOK_SECONDS);
    const rule = this.rule;
    this.ruleCtx.now = this.elapsedNow = elapsed;

    this.updateCursor(input, dt);
    this.talkT = Math.max(0, this.talkT - dt);
    this.nearby = this.nearest3();
    if ((input.justPressed.has('Enter') || input.justPressed.has('NumpadEnter')) && this.rule.dim !== 0) {
      if (this.nearby) this.interact(this.nearby);
      else this.toast('Walk up to someone, or something, and press ENTER (or click it).', 2.6);
    }

    // walk through the dimension's rules; a hero already somewhere disallowed may always walk out
    this.syncBody();
    this.prevPos.copy(b.pos);
    const wasAllowed = rule.allowed(b.pos.x, b.pos.y, this.mb, this.ruleCtx);
    const airborne = b.hopT >= 0 || b.dashT >= 0;
    this.kit.update(dt, this.filterInput(input));
    if (rule.hopScale !== 1 && b.hopT >= 0) this.kit.resolveMove(this.step.copy(b.pos).addScaledVector(b.vel, dt * (rule.hopScale - 1)));
    if (rule.relax === 'solids-slow' && this.inSolid(b.pos.x, b.pos.y, 0) && b.vel.length() > WALK_SPEED / 2) b.vel.setLength(WALK_SPEED / 2); // half walk speed inside a solid
    this.settle(wasAllowed);
    // a hop or dash that lands inside a blocker: step to the nearest free spot, or he would ghost on through
    if (airborne && b.hopT < 0 && b.dashT < 0 && !rule.allowed(b.pos.x, b.pos.y, this.mb, this.ruleCtx)) this.unstick();

    // SPACE under the mango tree is the rainbow body (not the pulse); in 11D, wherever you sit
    const nearMango = Math.hypot(b.pos.x - MANGO.x, b.pos.y - MANGO.z) < 2.5 || (rule.rainbowAnywhere && b.sitting);
    if (nearMango && input.justPressed.has('Space')) {
      this.rainbowT = RAINBOW_SECONDS;
      this.art.setRainbow(true);
      this.fire(this.evtAt(this.evt, 'rainbow', true), elapsed);
    } else {
      this.aimAtCursor();
      this.kit.usePowers(dt, this.keys);
      if (rule.flyScale !== 1 && b.flyT > 0) b.flyT += dt * (1 - 1 / rule.flyScale); // flight lasts flyScale times as long
      this.settle(wasAllowed); // blink, fold and the rest move the hero inside usePowers
      this.now = elapsed;
      this.pressedIds.forEach(this.fireKeyed);
      if (this.clickedPassive) {
        const id = this.clickedPassive;
        this.clickedPassive = null;
        this.rule.onSiddhi(id, this.ruleCtx, this.mb);
        const n = this.fire(this.evtAt(this.evt, id, true), elapsed);
        const name = INFO.get(id)?.name ?? id;
        this.toast(n ? `✦ ${name}` : `✦ ${name} · no one near enough to feel it. Walk closer to someone.`, n ? 2 : 3);
      }
    }
    rule.update(dt, this.ruleCtx, this.mb);

    this.tickT += dt;
    if (this.tickT >= TICK) {
      this.tickT -= TICK;
      // 0D's endless reach is for powers you use; passive ticks keep the base reach, or every thing would speak at once
      const reach = rule.dim === 0 ? 7 : undefined;
      for (let i = 0; i < PASSIVE.length; i++) this.fire(this.evtAt(this.passiveEvt, PASSIVE[i], false), elapsed, reach);
    }

    if (this.rainbowT > 0 && (this.rainbowT -= dt) <= 0) this.art.setRainbow(false);
    this.phowaT = Math.max(0, this.phowaT - dt);
    this.markT = Math.max(0, this.markT - dt);

    // befriended animals trail the hero; in 10D a hurrying hero freezes everything
    const live = rule.thingsLive(this.mb);
    for (let i = 0; live && i < this.things.length; i++) {
      const t = this.things[i];
      t.wanders = WANDER_DIMS.has(rule.dim);
      if (!t.following && t.anim === null && Math.abs(t.pos.x - b.pos.x) + Math.abs(t.pos.z - b.pos.y) > LIVE_R) continue; // out of sight holds still
      t.update(dt);
      if (!t.following) continue;
      const dx = b.pos.x - t.pos.x;
      const dz = b.pos.y - t.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.8) {
        const step = Math.min(d - 1.8, 5.5 * dt) / d;
        t.pos.x += dx * step;
        t.pos.z += dz * step;
      }
    }

    this.animate(dt, elapsed);
    this.art.setLook(this.fromLook, this.toLook, this.lookBlend);
    this.art.update(dt, elapsed, this.things, this.heroP, rule);
    this.updateCamera(dt);
    this.drawCursor(dt, elapsed);
    this.checkCity();
    this.renderHud(false, nearMango, dt);
  }

  // ───────────── Rigged humans (as in the 3D stage), and walking up to things ─────────────

  /** Loads the animated human once (shared with the 3D stage) and swaps every person and the hero onto it. */
  private loadRigs(): void {
    if (typeof window === 'undefined') return; // tests: the toon figures stay
    loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return;
        this.art.attachRigs(assets);
        const rig = (this.heroRig = new RiggedPerson(assets, { height: HERO_HEIGHT, dye: 0, sash: PLAYER_COLORS[0] }, 0));
        rig.group.traverse((o) => (o.userData.shared = true));
        this.root.add(rig.group);
        // the toon hero keeps only his shadow
        for (const c of this.hero.root.children) if (c !== this.blob) c.visible = false;
      })
      .catch(() => undefined); // the toon figures are fine without it
    const r = this.cb.renderer;
    if (r)
      loadStudioEnvironment(r)
        .then((env) => {
          if (this.disposed) return;
          this.prevEnv = this.scene.environment;
          this.prevEnvI = this.scene.environmentIntensity;
          this.scene.environment = env;
          this.scene.environmentIntensity = 0.55;
          this.envSet = true;
        })
        .catch(() => undefined);
  }

  /** Talk to a person, pet an animal, use a thing: no siddhi needed. */
  interact(t: EarthThing): void {
    const n = this.talkN.get(t) ?? 0;
    this.talkN.set(t, n + 1);
    const mango = t.kind === 'tree' && Math.hypot(t.home.x - MANGO.x, t.home.z - MANGO.z) < 1;
    const r = talk(t.kind, terrainAt(t.home.x, t.home.z), n, mango);
    t.play(r);
    this.played(t, r, true, false);
    const b = this.kit.body;
    const dx = t.pos.x - b.pos.x;
    const dz = t.pos.z - b.pos.y;
    const d = Math.hypot(dx, dz);
    if (d > 1e-3) b.facing.set(dx / d, dz / d);
    this.talkT = 1.6;
  }

  /** The nearest thing within talking distance (in reach of this dimension). */
  private nearest3(): EarthThing | null {
    const b = this.kit.body;
    let best: EarthThing | null = null;
    let bestD = TALK_R;
    for (const t of this.things) {
      const d = Math.hypot(t.pos.x - b.pos.x, t.pos.z - b.pos.y) - t.radius;
      if (d < bestD && this.reachOk(t)) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private heroMotion(): RigMotion {
    const b = this.kit.body;
    if (this.rainbowT > 0) return 'dance';
    if (this.talkT > 0) return 'agree';
    if (b.sitting) return 'sneak';
    const v = b.vel.length();
    return v > 4.2 ? 'run' : v > 0.35 ? 'walk' : 'idle';
  }

  // ───────────── The cursor: hover to name, click to walk, aim the powers that go somewhere ─────────────

  /** The cursor works in the views that look down on the ground (3D-like and 2D's page). */
  private cursorView(): boolean {
    const c = this.toLook.camera;
    return c === 'follow' || c === 'top';
  }

  private updateCursor(input: InputState, dt: number): void {
    // the wheel zooms the 2.5D view
    if (input.wheelDelta !== 0) this.userZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.userZoom * Math.exp(input.wheelDelta * 0.12)));
    this.cursorOk = false;
    this.hovered = null;
    // a click is the canvas's own, so it counts as over the world even before the pointer has moved
    if ((this.overCanvas || input.mouseJustClicked) && this.cursorView() && this.lookBlend >= 1) {
      this.ray.setFromCamera(input.mouseNDC, this.camera);
      if (this.ray.ray.intersectPlane(this.ground, this.hit)) {
        this.cursor.set(this.hit.x, this.hit.z);
        this.cursorOk = true;
        let best = Infinity;
        for (const t of this.things) {
          if (!this.reachOk(t)) continue;
          const d = Math.hypot(t.pos.x - this.cursor.x, t.pos.z - this.cursor.y) - (t.radius + 0.7);
          if (d < 0 && d < best) {
            best = d;
            this.hovered = t;
          }
        }
      }
    }
    const kb = input.keys;
    const walking = kb.has('KeyW') || kb.has('KeyA') || kb.has('KeyS') || kb.has('KeyD') || kb.has('ArrowUp') || kb.has('ArrowDown') || kb.has('ArrowLeft') || kb.has('ArrowRight');
    if (walking) this.walkTo = null; // the keys take over
    else if (this.cursorOk && input.mouseJustClicked) {
      const t = this.hovered;
      this.setWalk(t ? t.pos.x : this.cursor.x, t ? t.pos.z : this.cursor.y, t ? t.radius + 1.3 : 0.4, t);
      this.goT = 1;
    } else if (this.cursorOk && input.mouseDown && !this.walkThing && this.walkTo) this.setWalk(this.cursor.x, this.cursor.y, 0.4, null); // hold to keep walking toward the cursor
    this.steer(dt);
  }

  setWalk(x: number, z: number, stop: number, thing: EarthThing | null): void {
    this.walkTo = this.walkToV.set(x, z);
    this.walkStop = stop;
    this.walkThing = thing;
    this.walkBest = Infinity;
    this.walkStuckT = 0;
  }

  /** Point the kit at the walk target; stop on arrival, or when a wall or a dimension's rule holds him back. */
  private steer(dt: number): void {
    const b = this.kit.body;
    const st = this.kit.steer;
    st.set(0, 0);
    const to = this.walkTo;
    if (!to) return;
    if (this.walkThing) to.set(this.walkThing.pos.x, this.walkThing.pos.z);
    const dx = to.x - b.pos.x;
    const dz = to.y - b.pos.y;
    const d = Math.hypot(dx, dz);
    if (d <= this.walkStop) {
      const t = this.walkThing;
      this.walkTo = null;
      this.walkThing = null;
      if (t) this.interact(t); // walked up to them: say hello (it turns him to face them)
      return;
    }
    if (d < this.walkBest - 0.05) {
      this.walkBest = d;
      this.walkStuckT = 0;
    } else if ((this.walkStuckT += dt) > 0.8) {
      this.walkTo = null; // blocked: give up rather than push at the wall
      return;
    }
    this.mv.x = dx / d;
    this.mv.z = dz / d;
    this.rule.filterMove(this.mv);
    st.set(this.mv.x, this.mv.z);
    if (st.lengthSq() > 1e-6) st.normalize();
  }

  /** A power that goes somewhere, pressed with the cursor over the world, turns the hero to face the cursor first. */
  private aimAtCursor(): void {
    if (!this.cursorOk) return;
    let aim = false;
    for (const id of AIMED) {
      const codes = CODES.get(id);
      if (codes) for (let i = 0; i < codes.length; i++) if (this.jp.has(codes[i])) aim = true;
    }
    if (!aim) return;
    const b = this.kit.body;
    const dx = this.cursor.x - b.pos.x;
    const dz = this.cursor.y - b.pos.y;
    const d = Math.hypot(dx, dz);
    if (d > 0.5) b.facing.set(dx / d, dz / d);
  }

  private drawCursor(dt: number, elapsed: number): void {
    const h = this.hovered;
    const ring = this.hoverRing;
    ring.visible = !!h;
    if (h) {
      ring.position.set(h.pos.x, 0.08, h.pos.z);
      ring.scale.setScalar(h.radius + 0.6 + Math.sin(elapsed * 5) * 0.06);
    }
    this.goT = Math.max(0, this.goT - dt * 1.6);
    const go = this.goRing;
    go.visible = this.goT > 0 && !!this.walkTo;
    if (go.visible && this.walkTo) {
      go.position.set(this.walkTo.x, 0.08, this.walkTo.y);
      go.scale.setScalar(1 + (1 - this.goT) * 0.8);
      (go.material as THREE.MeshBasicMaterial).opacity = this.goT;
    }
    const style = h ? 'pointer' : this.cursorOk ? 'crosshair' : '';
    if (this.canvas && style !== this.cursorStyle) this.canvas.style.cursor = this.cursorStyle = style;
    const el = this.hoverEl;
    if (!el) return;
    if (h !== this.hoverShown) {
      this.hoverShown = h;
      el.classList.toggle('hidden', !h);
      if (h) el.innerHTML = `<b>${esc(thingName(h))}</b><span>click to ${talkVerb(h.kind)} · power keys act here</span>`;
    }
    if (h) {
      const sx = (this.input.mouseNDC.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-this.input.mouseNDC.y * 0.5 + 0.5) * window.innerHeight;
      el.style.transform = `translate(${Math.round(sx + 16)}px, ${Math.round(sy + 14)}px)`;
    }
  }

  /** Walking into a city (or back home) raises its banner. */
  private checkCity(): void {
    const b = this.kit.body;
    const c = cityAt(b.pos.x, b.pos.y);
    if (!c || c === this.city) return;
    this.city = c;
    if (!this.areaEl) return;
    this.areaEl.innerHTML = `<div class="ow-area-small">${esc(c.title)}</div><div class="ow-area-big">${esc(c.name)}</div><div class="ow-area-line"></div>`;
    this.areaEl.classList.remove('show');
    void (this.areaEl as HTMLElement).offsetWidth;
    this.areaEl.classList.add('show');
  }

  private now = 0;
  private addJp = (c: string): void => {
    this.jp.add(c);
  };
  /** Bound once, so firing this frame's keyed siddhis allocates nothing. */
  private fireKeyed = (id: SiddhiId): void => {
    // the lens first, so a 6D echo collapses a thing that can then answer it
    this.rule.onSiddhi(id, this.ruleCtx, this.mb);
    this.fire(this.evtAt(this.evt, id, true), this.now);
  };

  private evtAt(e: SiddhiEvent, id: SiddhiId, withDir: boolean): SiddhiEvent {
    const b = this.kit.body;
    e.siddhi = id;
    e.at.x = b.pos.x;
    e.at.z = b.pos.y;
    if (withDir && e.dir) {
      e.dir.x = b.facing.x;
      e.dir.z = b.facing.y;
    }
    return e;
  }

  private fire(e: SiddhiEvent, elapsed: number, reach = this.rule.reach(e.siddhi, 7)): number {
    const out = this.router.fire(e, reach, elapsed, this.reachOk);
    for (let i = 0; i < out.length; i++) this.played(out[i].thing, out[i].reaction, i === 0, !e.passive);
    return out.length;
  }

  /** `tried`: the player aimed a power at it (Recall then skips it); passive ticks don't count. */
  private played(t: EarthThing, r: Reaction, sound: boolean, tried: boolean): void {
    if (tried) this.reacted.add(t);
    this.art.showLine(t);
    if (sound && r.sound) this.sound(r.sound);
  }

  private sound(s: NonNullable<Reaction['sound']>): void {
    const a = this.cb.audio;
    switch (s) {
      case 'chime': return a.playLockChime(1);
      case 'bell': return a.playPulse(660, 0.12, 'sine');
      case 'laugh': return a.playPulse(880, 0.06, 'triangle');
      case 'moo': return a.playPulse(110, 0.12, 'sawtooth');
      case 'bark': return a.playPulse(240, 0.08, 'square');
      case 'chirp': return a.playPulse(1760, 0.05, 'sine');
      case 'splash': return a.playPulse(300, 0.08, 'triangle');
      case 'hiss': return a.playPulse(2400, 0.04, 'sawtooth');
    }
  }

  // ───────────── The dimension dial ─────────────

  setDim(d: Dim): void {
    if (d === this.rule.dim) return;
    this.applyDim(d);
    this.lookBlend = 0;
    this.toast(this.rule.arriveToast);
  }

  private applyDim(d: Dim): void {
    this.rule = ruleFor(d);
    this.syncBody();
    this.rule.enter(this.things, this.heroP);
    if (this.rule.snapHero) this.snapHero();
    this.unstick();
    this.renderDial();
    this.fromLook = this.toLook;
    this.toLook = LOOKS[d];
  }

  /** The kit's body as the rules see it; copies fields, allocates nothing. */
  private syncBody(): void {
    const b = this.kit.body;
    const m = this.mb;
    m.size = b.size;
    m.hopT = b.hopT;
    m.dashT = b.dashT;
    m.flyT = b.flyT;
    m.diveT = b.diveT;
    m.sitting = b.sitting;
    m.farsight = b.farsight;
    m.speed = b.vel.length();
    this.heroP.x = b.pos.x;
    this.heroP.z = b.pos.y;
  }

  /** Snap to the rule's line and undo a move into a disallowed spot (unless he was already in one). */
  private settle(wasAllowed: boolean): void {
    const b = this.kit.body;
    this.syncBody();
    if (this.rule.snapHero) this.snapHero();
    if (wasAllowed && !this.rule.allowed(b.pos.x, b.pos.y, this.mb, this.ruleCtx)) {
      b.pos.copy(this.prevPos);
      b.vel.set(0, 0);
    }
    this.syncBody();
  }

  private snapHero(): void {
    this.rule.snapHero!(this.heroP);
    this.kit.body.pos.set(this.heroP.x, this.heroP.z);
  }

  /** The held walk keys, filtered by the rule, as a reused InputState for the kit. */
  private filterInput(input: InputState): InputState {
    const k = input.keys;
    const m = this.mv;
    m.x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    m.z = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    this.rule.filterMove(m);
    const f = this.moveIn;
    f.keys.clear();
    if (m.x > 0) f.keys.add('KeyD');
    else if (m.x < 0) f.keys.add('KeyA');
    if (m.z > 0) f.keys.add('KeyS');
    else if (m.z < 0) f.keys.add('KeyW');
    f.justPressed = input.justPressed;
    f.mouseNDC = input.mouseNDC;
    f.mouseDown = input.mouseDown;
    f.mouseJustClicked = input.mouseJustClicked;
    f.mouseDelta = input.mouseDelta;
    f.wheelDelta = input.wheelDelta;
    return f;
  }

  /** Within `radius` of a solid or a wall. */
  private inSolid(x: number, z: number, radius: number): boolean {
    for (const s of SOLIDS) if (Math.hypot(x - s.x, z - s.z) < s.r + radius) return true;
    for (const w of WALLS) {
      const wx = w.x1 - w.x0;
      const wz = w.z1 - w.z0;
      const u = Math.max(0, Math.min(1, ((x - w.x0) * wx + (z - w.z0) * wz) / (wx * wx + wz * wz)));
      if (Math.hypot(x - (w.x0 + wx * u), z - (w.z0 + wz * u)) < WALL_HALF + radius) return true;
    }
    return false;
  }

  /** Can the hero stand at (x, z) in this dimension? */
  private standable(x: number, z: number): boolean {
    const relax = this.rule.relax;
    if (!this.walkable(x, z, this.kit.body)) return false;
    if ((relax === 'none' || relax === 'water') && this.inSolid(x, z, this.kit.radius())) return false;
    return this.rule.allowed(x, z, this.mb, this.ruleCtx);
  }

  /** Never stuck: a switch that leaves the hero inside something puts him on the nearest spot he may stand. */
  private unstick(): void {
    const b = this.kit.body;
    if (this.standable(b.pos.x, b.pos.y)) return;
    const p = this.probe;
    for (let r = 0.5; r <= 60; r += 0.5) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        p.x = b.pos.x + Math.cos(a) * r;
        p.z = b.pos.y + Math.sin(a) * r;
        this.rule.snapHero?.(p);
        if (!this.standable(p.x, p.z)) continue;
        b.pos.set(p.x, p.z);
        b.vel.set(0, 0);
        this.syncBody();
        return;
      }
    }
  }

  private renderDial(): void {
    if (!this.dialEl) return;
    const r = this.rule;
    let ticks = '';
    for (let d = 0; d < 12; d++) ticks += `<span class="earth-dial-tick${d === r.dim ? ' on' : ''}" data-dim="${d}" title="Turn Earth to ${d}D">${d}D</span>`;
    this.dialEl.innerHTML =
      `<div class="earth-dial-ticks">${ticks}</div><div class="earth-dial-name">${r.dim}D · ${r.name}</div><div class="earth-dial-blurb">${r.blurb}</div>`;
  }

  // ───────────── Look (hero animation and camera copied from the island) ─────────────

  private animate(dt: number, elapsed: number): void {
    const b = this.kit.body;
    // in 0D the hero is a point too: a speck of light at the heart of the collapsed village
    const targetScale = (b.size === 'tiny' ? 0.42 : b.size === 'giant' ? 1.9 : 1) * (this.rule.dim === 0 ? 0.12 : 1);
    this.scaleNow += (targetScale - this.scaleNow) * Math.min(1, dt * 10);
    const hopLen = this.kit.hopLength();
    const hopY = b.hopT >= 0 ? Math.sin((b.hopT / hopLen) * Math.PI) * 1.3 * (hopLen / 0.55) ** 0.5 : 0;
    const moving = b.vel.length() > 0.4;
    const bob = moving ? Math.abs(Math.sin(b.walkPhase * 2)) * 0.08 : Math.sin(elapsed * 2) * 0.015;
    const sitDrop = (b.sitting ? -0.35 : 0) + (b.flyT > 0 ? 1.8 + Math.sin(elapsed * 3) * 0.15 : 0);
    const sink = sitDrop + (b.diveT >= 0 ? -Math.sin(Math.min(1, b.diveT / 1.0) * Math.PI) * 1.9 : 0);
    const h = this.hero;
    h.root.position.set(b.pos.x, hopY + bob * this.scaleNow + sink, b.pos.y);
    h.root.visible = !b.bushForm && (b.videhaT <= 0 || Math.floor(elapsed * 6) % 2 === 0);
    h.root.scale.setScalar(this.scaleNow * HERO_LOOK);
    h.root.rotation.y = Math.atan2(b.facing.x, b.facing.y);
    const swing = moving ? Math.sin(b.walkPhase * 2) * 0.5 : 0;
    h.feet[0].position.z = 0.04 + swing * 0.25;
    h.feet[1].position.z = 0.04 - swing * 0.25;
    h.arms[0].rotation.x = -swing * 0.8;
    h.arms[1].rotation.x = swing * 0.8;
    const rig = this.heroRig;
    if (rig) {
      rig.group.position.copy(h.root.position);
      rig.group.rotation.y = h.root.rotation.y;
      rig.group.scale.setScalar(this.scaleNow);
      rig.group.visible = h.root.visible;
      rig.play(this.heroMotion());
      rig.update(dt, b.vel.length());
    }
    if (this.blob) {
      this.blob.position.y = -h.root.position.y / (this.scaleNow * HERO_LOOK) + 0.03;
      this.blob.scale.setScalar(1 - Math.min(0.5, h.root.position.y * 0.3));
    }
    if (this.rule.dim === 10) {
      // the mark breathes with the village, about the hero (as look10 poses things)
      const s = 1 + 0.06 * rule10D.breath(elapsed);
      this.mark.position.x = b.pos.x + (this.markAt.x - b.pos.x) * s;
      this.mark.position.z = b.pos.y + (this.markAt.y - b.pos.y) * s;
    } else this.mark.position.set(this.markAt.x, 1.4, this.markAt.y);
    this.mark.material.opacity = this.markT > 0 ? Math.min(1, this.markT) * (0.7 + Math.sin(elapsed * 6) * 0.3) : 0;
    this.kit.animate(dt, elapsed);
  }

  private updateCamera(dt: number): void {
    const b = this.kit.body;
    const want0 = (b.size === 'giant' ? 1.3 : b.size === 'tiny' ? 0.75 : 1) * (b.farsight ? (this.kit.boons.has('dibbacakkhu') ? 3.8 : 2.6) : 1) * this.userZoom;
    this.zoomNow += (want0 - this.zoomNow) * Math.min(1, dt * 3);
    this.liftNow += ((this.phowaT > 0 ? 1 : 0) - this.liftNow) * Math.min(1, dt * 2);
    const zoom = this.zoomNow;
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog && 'near' in fog) {
      fog.near = (34 * zoom + this.liftNow * 60) * CAM_K;
      fog.far = (100 * zoom + this.liftNow * 90) * CAM_K;
    }
    this.blendCam(zoom);
    this.camLook.set(b.pos.x, 0, b.pos.y).add(this.lookA);
    this.camTarget.lerp(this.camLook, Math.min(1, dt * 6));
    this.camWant.copy(this.camTarget).add(this.offA);
    this.camera.position.lerp(this.camWant, Math.min(1, dt * 5));
    this.camera.lookAt(this.camTarget);
    this.tintSky();
  }

  /** The two looks' camera framings, blended by lookBlend into offA (position) and lookA (aim), both relative to the hero. */
  private blendCam(zoom: number): void {
    this.frame(this.fromLook.camera, zoom, this.offA, this.lookA);
    if (this.lookBlend >= 1 && this.fromLook === this.toLook) return;
    this.frame(this.toLook.camera, zoom, this.offB, this.lookB);
    this.offA.lerp(this.offB, this.lookBlend);
    this.lookA.lerp(this.lookB, this.lookBlend);
  }

  private frame(mode: CameraMode, zoom: number, off: THREE.Vector3, look: THREE.Vector3): void {
    switch (mode) {
      case 'follow': {
        // Phowa lifts the view straight up over the village
        const l = this.liftNow;
        // a three-quarter view over the shoulder (horizon and sky in frame), rising to straight down for phowa
        off.set(0, (2.6 * zoom + l * 60) * CAM_K, 10 * zoom * (1 - l) * CAM_K + 0.1);
        look.set(0, 1.6, -3 * (1 - l));
        break;
      }
      case 'side': off.set(0, 5.5, 30 * zoom * CAM_K); look.set(0, 5, 0); break; // looks along −z, so screen-right is +x (D); framed to fit the mango
      case 'top': off.set(0, 30 * zoom * CAM_K, 0.1); look.set(0, 0, 0); break;
      case 'point': off.set(0, 2.5 * CAM_K, 7 * CAM_K); look.set(0, 0.6, 0); break;
    }
  }

  /** Sky and fog colour: the looks' tints blended, or plain daylight. */
  private tintSky(): void {
    const bg = this.scene.background as THREE.Color | null;
    if (!bg || !bg.isColor) return;
    const t = this.elapsedNow;
    // daylight takes the colour of the land: warm over the sand, pale over the snow
    const b = this.kit.body;
    const sky = this.skyC.setHex(SKY).lerp(this.skyTmp.setHex(SKY_DESERT), terrainWeight(DESERT, b.pos.x, b.pos.y) * 0.8);
    sky.lerp(this.skyTmp.setHex(SKY_SNOW), terrainWeight(SNOW, b.pos.x, b.pos.y) * 0.85);
    if (!this.fromLook.tint?.(t, this.skyA.copy(sky))) this.skyA.copy(sky);
    if (!this.toLook.tint?.(t, this.skyB.copy(sky))) this.skyB.copy(sky);
    bg.copy(this.skyA).lerp(this.skyB, this.lookBlend);
    (this.scene.fog as THREE.Fog | null)?.color.copy(bg);
    // the dome only where the camera can see a horizon; its foot is the fog colour, so the land melts into it
    const u = this.dome.material.uniforms;
    this.dome.visible = this.fromLook.camera === 'follow' && this.toLook.camera === 'follow';
    (u.uHorizon.value as THREE.Color).copy(bg);
    (u.uTop.value as THREE.Color).copy(bg).lerp(Earth.ZENITH, this.rule.dim === 3 ? 0.7 : 0.35);
    u.uTime.value = t;
    this.dome.position.copy(this.camera.position);
  }
  private elapsedNow = 0;
  private skyTmp = new THREE.Color();
  /** The climbs' painted heavens over the village, retinted by tintSky and carried with the camera. */
  private dome = paintedSky({ top: 0x2f62b0, horizon: SKY, sun: 0xfff1d0, ridge: 0x5a7086, stars: 0 }, 190);
  private static readonly ZENITH = new THREE.Color(0x2a5cae);

  private snapCamera(): void {
    const b = this.kit.body;
    this.blendCam(this.zoomNow);
    this.camTarget.set(b.pos.x, 0, b.pos.y).add(this.lookA);
    this.camera.position.copy(this.camTarget).add(this.offA);
    this.camera.lookAt(this.camTarget);
  }

  // ───────────── HUD ─────────────

  private toast(msg: string, seconds = 2.4): void {
    this.toastEl.textContent = EARTH_TOASTS.get(msg) ?? msg;
    this.toastEl.classList.remove('hidden');
    this.toastT = seconds;
  }

  /** Lists every power; redraws only when one of the lit states changes. */
  private renderHud(force: boolean, nearMango = false, dt = 0): void {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.toastEl.classList.add('hidden');
    const n = this.nearby;
    const text = nearMango
      ? '<kbd>SPACE</kbd> RAINBOW BODY'
      : n && this.rule.dim !== 0
        ? `<kbd>ENTER</kbd> ${talkVerb(n.kind) === 'talk' ? 'TALK TO' : talkVerb(n.kind) === 'pet' ? 'PET' : 'USE'} ${esc(thingName(n).replace(/^(the|a|an) /i, (w) => (talkVerb(n.kind) === 'talk' ? '' : w))).toUpperCase()}`
        : '';
    if (text !== this.promptText || force) {
      this.promptText = text;
      this.promptShown = !!text;
      this.promptEl.innerHTML = text;
      this.promptEl.classList.toggle('hidden', !text);
    }
    const b = this.kit.body;
    const state =
      (b.size !== 'normal' ? 1 : 0) | (b.dusk ? 2 : 0) | (this.kit.twin ? 4 : 0) | (b.farsight ? 8 : 0) | (b.wardT > 0 ? 16 : 0) |
      (b.bushForm ? 32 : 0) | (b.sitting ? 64 : 0) | (b.flyT > 0 ? 128 : 0) | (b.videhaT > 0 ? 256 : 0) | (b.dreamT > 0 ? 512 : 0);
    if (!force && state === this.hudState) return;
    this.hudState = state;
    const on: Record<string, number> = { size: 1, timefold: 2, twin: 4, farsight: 8, ward: 16, kamarupa: 32, samadhi: 64, flight: 128, videha: 256, dream: 512 };
    const tip = (id: string, key: string): string => {
      const i = INFO.get(id)!;
      return esc(`${i.name}\n${i.siddhi}\n${key ? `Key ${key} · ` : ''}click to use`);
    };
    this.abilitiesEl.innerHTML = ABILITIES.filter((a) => this.holds(a.id)).map(
      (a) => `<div class="ow-slot${state & (on[a.id] ?? 0) ? ' active' : ''}" data-power="${a.id}" title="${tip(a.id, a.key)}">${ABILITY_ICONS[a.id]}<span class="ow-slot-key">${a.key || 'TAP'}</span></div>`
    ).join('');
    const total = ABILITIES.length + BOONS.length,
      held = this.kit.abilities.size + this.kit.boons.size;
    this.boonsEl.classList.toggle('earth-drawer', this.drawerOpen);
    this.boonsEl.innerHTML =
      BOONS.filter((x) => x.codes.length && this.holds(x.id))
        .map((x) => `<div class="ow-slot ow-boon${state & (on[x.id] ?? 0) ? ' active' : ''}" data-power="${x.id}" title="${tip(x.id, x.key)}"><span class="earth-boon-name">${esc(x.name.split(/[ -]/)[0].slice(0, 6))}</span><span class="ow-slot-key">${x.key}</span></div>`)
        .join('') +
      `<div class="ow-siddhi-count earth-count" title="Show every always-on siddhi, to use any of them by hand">✦ ${held} / ${total} SIDDHIS ${this.drawerOpen ? '▲' : '▼'}</div>` +
      (this.drawerOpen
        ? `<div class="earth-chips">${PASSIVE_BOONS.filter((x) => this.holds(x.id)).map((x) => `<div class="earth-chip" data-power="${x.id}" title="${tip(x.id, '')}">${esc(x.name)}</div>`).join('')}</div>`
        : '');
  }

  dispose(): void {
    this.hud.removeEventListener('click', this.onHudClick);
    if (typeof window !== 'undefined') window.removeEventListener('pointermove', this.onPointerMove);
    if (this.canvas) this.canvas.style.cursor = '';
    this.hoverEl?.remove?.();
    this.hoverEl = null;
    this.dialEl?.removeEventListener('click', this.onDialClick);
    this.boonsEl.classList.remove('earth-drawer');
    this.hud.classList.add('hidden');
    if (this.areaEl && this.keysEl) {
      this.areaEl.innerHTML = this.saved.area;
      this.areaEl.classList.toggle('show', this.saved.areaShow);
      this.keysEl.innerHTML = this.saved.keys;
    }
    this.toastEl.classList.add('hidden');
    this.promptEl.classList.add('hidden');
    this.dialEl?.classList.add('hidden');
    for (const e of this.islandOnly) if (e) e.style.display = '';
    this.disposed = true;
    if (this.heroRig) {
      this.heroRig.group.removeFromParent(); // the shared model's skin: never disposed here
      this.heroRig.dispose();
      this.heroRig = null;
    }
    if (this.envSet) {
      this.scene.environment = this.prevEnv;
      this.scene.environmentIntensity = this.prevEnvI;
      this.envSet = false;
    }
    this.kit.dispose();
    this.art.dispose();
    resetDimState();
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !(obj as THREE.Sprite).isSprite) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const map = (m as THREE.SpriteMaterial).map;
        if (map && map !== getGlowTexture()) map.dispose();
        m.dispose();
      }
    });
    this.root.clear();
    this.scene.background = this.prevBackground;
    this.scene.fog = this.prevFog;
    this.camera.fov = this.prevFov;
    this.camera.updateProjectionMatrix();
  }
}
