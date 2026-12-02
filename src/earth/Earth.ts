import * as THREE from 'three';
import type { InputState } from '../core/types';
import { SiddhiKit } from '../siddhi/SiddhiKit';
import type { AudioHooks, FoldStop, PowerKeys, SiddhiBody, SiddhiWorld } from '../siddhi/SiddhiWorld';
import { buildHero } from '../overworld/HeroArt';
import { getGlowTexture, glowSprite } from '../overworld/IslandArt';
import { ABILITIES } from '../overworld/OverworldRules';
import { BOONS } from '../overworld/Villagers';
import { EarthArt } from './EarthArt';
import { HERO_START, LANDMARKS, MANGO, SOLIDS, SPAWNS, WALLS, inBounds, isWater } from './EarthMap';
import { EarthRouter } from './EarthRouter';
import type { EarthThing, ThingKind } from './EarthThing';
import { ALL_SIDDHIS, isPassive, type Reaction, type SiddhiEvent, type SiddhiId } from './SiddhiEvent';
import { makeThing } from './things';

/**
 * Earth: Tārā's village, walked in god mode after the journey. Every siddhi is held, nothing can hurt you,
 * and everyone and everything nearby answers each power you use. Solo only.
 */

export interface EarthCallbacks {
  audio: AudioHooks;
  onLeave: () => void;
}

const CODES = new Map<SiddhiId, string[]>([...ABILITIES, ...BOONS].map((s) => [s.id, s.codes]));
/** Keyless siddhis tick on their own; the rainbow body waits for SPACE under the mango tree. */
const PASSIVE = ALL_SIDDHIS.filter((id) => isPassive(id) && id !== 'rainbow');
const ANIMALS = new Set<ThingKind>(['cow', 'goat', 'dog', 'bird']);
const PEOPLE = new Set<ThingKind>(['tara', 'child', 'villager', 'potter', 'priest', 'fisherman']);
const START_FACING = new THREE.Vector2(0.3, 1).normalize();
const HERO_LOOK = 1.3;
const WALL_HALF = 0.25;
const TICK = 0.5;
const RAINBOW_SECONDS = 6;
const PHOWA_SECONDS = 4;
const MARK_SECONDS = 4;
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
  readonly realisticOutput = false as const;
  private root = new THREE.Group();
  private art!: EarthArt;
  private things: EarthThing[] = [];
  private router!: EarthRouter;
  private kit!: SiddhiKit;
  private hero = buildHero();
  private blob: THREE.Object3D | null = null;
  private mark = glowSprite(0xfff1b0, 3, 0);
  private input!: InputState;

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
    this.kit.abilities = new Set(ABILITIES.map((a) => a.id));
    this.kit.boons = new Set(BOONS.map((b) => b.id));
    this.kit.reset(new THREE.Vector2(HERO_START.x, HERO_START.z), START_FACING);
    this.blob = this.hero.root.getObjectByName('blob') ?? null;
    this.root.add(this.hero.root, this.mark);

    this.prevBackground = this.scene.background as THREE.Color | THREE.Texture | null;
    this.prevFog = this.scene.fog;
    this.prevFov = this.camera.fov;
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.scene.background = new THREE.Color(0x8fd4f5);
    this.scene.fog = new THREE.Fog(0x8fd4f5, 34, 90);
    this.scene.add(this.root);

    this.hud.classList.remove('hidden');
    // the island's banner and key hint are not Earth's
    if (this.areaEl && this.keysEl) {
      this.saved = { area: this.areaEl.innerHTML, areaShow: this.areaEl.classList.contains('show'), keys: this.keysEl.innerHTML };
      this.areaEl.innerHTML = '<div class="ow-area-small">TĀRĀ\u2019S VILLAGE</div><div class="ow-area-big">EARTH</div><div class="ow-area-line"></div>';
      this.areaEl.classList.remove('show');
      void (this.areaEl as HTMLElement).offsetWidth; // restart the banner animation
      this.areaEl.classList.add('show');
      this.keysEl.innerHTML = '<kbd>WASD</kbd> Walk &nbsp;·&nbsp; <kbd>M</kbd> Atlas &nbsp;·&nbsp; <kbd>Esc</kbd> Go home';
    }
    for (const e of this.islandOnly) if (e) e.style.display = 'none';
    this.cb.audio.setDimensionAmbience(3);
    this.renderHud(true);
    this.snapCamera();
  }

  // ───────────── The village, as Ajita's siddhis see it ─────────────

  private keys: PowerKeys = {
    pressed: (id) => this.keyed(id),
    boonPressed: (id) => this.keyed(id),
    hit: (code) => this.input.justPressed.has(code),
  };

  private keyed(id: SiddhiId): boolean {
    const codes = CODES.get(id);
    if (!codes) return false;
    for (let i = 0; i < codes.length; i++) {
      if (this.input.justPressed.has(codes[i])) {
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
    groundSpeed: () => 1,
    // the router answers every keyed power after the kit has run, so the area powers need nothing here
    pulse: () => undefined,
    echo: () => undefined,
    tummo: () => undefined,
    mauna: () => 0,
    fireRay: (from, dir, range) => {
      let best: EarthThing | null = null;
      let bestD = range;
      for (const t of this.things) {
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
        if (this.reacted.has(t)) continue;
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
      this.mark.position.set(pos.x, 1.4, pos.y);
      this.markT = MARK_SECONDS;
    },
    snapCamera: () => this.snapCamera(),
  };

  private walkable(x: number, z: number, body: SiddhiBody): boolean {
    return inBounds(x, z) && (!isWater(x, z) || this.kit.abilities.has('lightness') || body.flyT > 0);
  }

  private collide(next: THREE.Vector2, radius: number, ignoreWalls = false): void {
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
      if (!ANIMALS.has(t.kind) && !(people && PEOPLE.has(t.kind))) continue;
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
    this.input = input;
    this.pressedIds.clear();
    const b = this.kit.body;
    this.kit.update(dt, input);

    // SPACE under the mango tree is the rainbow body (not the pulse)
    const nearMango = Math.hypot(b.pos.x - MANGO.x, b.pos.y - MANGO.z) < 2.5;
    if (nearMango && input.justPressed.has('Space')) {
      this.rainbowT = RAINBOW_SECONDS;
      this.art.setRainbow(true);
      this.fire(this.evtAt(this.evt, 'rainbow', true), elapsed);
    } else {
      this.kit.usePowers(dt, this.keys);
      this.now = elapsed;
      this.pressedIds.forEach(this.fireKeyed);
    }

    this.tickT += dt;
    if (this.tickT >= TICK) {
      this.tickT -= TICK;
      for (let i = 0; i < PASSIVE.length; i++) this.fire(this.evtAt(this.passiveEvt, PASSIVE[i], false), elapsed);
    }

    if (this.rainbowT > 0 && (this.rainbowT -= dt) <= 0) this.art.setRainbow(false);
    this.phowaT = Math.max(0, this.phowaT - dt);
    this.markT = Math.max(0, this.markT - dt);

    // befriended animals trail the hero
    for (let i = 0; i < this.things.length; i++) {
      const t = this.things[i];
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
    this.art.update(dt, elapsed, this.things);
    this.updateCamera(dt);
    this.renderHud(false, nearMango, dt);
  }

  private now = 0;
  /** Bound once, so firing this frame's keyed siddhis allocates nothing. */
  private fireKeyed = (id: SiddhiId): void => this.fire(this.evtAt(this.evt, id, true), this.now);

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

  private fire(e: SiddhiEvent, elapsed: number): void {
    const out = this.router.fire(e, 7, elapsed);
    for (let i = 0; i < out.length; i++) this.played(out[i].thing, out[i].reaction, i === 0, !e.passive);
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

  // ───────────── Look (hero animation and camera copied from the island) ─────────────

  private animate(dt: number, elapsed: number): void {
    const b = this.kit.body;
    const targetScale = b.size === 'tiny' ? 0.42 : b.size === 'giant' ? 1.9 : 1;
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
    if (this.blob) {
      this.blob.position.y = -h.root.position.y / (this.scaleNow * HERO_LOOK) + 0.03;
      this.blob.scale.setScalar(1 - Math.min(0.5, h.root.position.y * 0.3));
    }
    this.mark.material.opacity = this.markT > 0 ? Math.min(1, this.markT) * (0.7 + Math.sin(elapsed * 6) * 0.3) : 0;
    this.kit.animate(dt, elapsed);
  }

  private updateCamera(dt: number): void {
    const b = this.kit.body;
    const want0 = (b.size === 'giant' ? 1.3 : b.size === 'tiny' ? 0.75 : 1) * (b.farsight ? (this.kit.boons.has('dibbacakkhu') ? 3.8 : 2.6) : 1);
    this.zoomNow += (want0 - this.zoomNow) * Math.min(1, dt * 3);
    this.liftNow += ((this.phowaT > 0 ? 1 : 0) - this.liftNow) * Math.min(1, dt * 2);
    const zoom = this.zoomNow;
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog && 'near' in fog) {
      fog.near = 34 * zoom + this.liftNow * 60;
      fog.far = 90 * zoom + this.liftNow * 90;
    }
    this.camLook.set(b.pos.x, 0.6, b.pos.y - 1.2);
    this.camTarget.lerp(this.camLook, Math.min(1, dt * 6));
    this.camWant.copy(this.camTarget).add(this.offset(zoom));
    this.camera.position.lerp(this.camWant, Math.min(1, dt * 5));
    this.camera.lookAt(this.camTarget);
  }

  private offset(zoom: number): THREE.Vector3 {
    // Phowa lifts the view straight up over the village
    const l = this.liftNow;
    return this.camOffset.set(0, 11.5 * zoom + l * 55, 9.2 * zoom * (1 - l) + 0.1);
  }
  private camOffset = new THREE.Vector3();

  private snapCamera(): void {
    const b = this.kit.body;
    this.camTarget.set(b.pos.x, 0.6, b.pos.y - 1.2);
    this.camera.position.copy(this.camTarget).add(this.offset(this.zoomNow));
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
    if (nearMango !== this.promptShown || force) {
      this.promptShown = nearMango;
      this.promptEl.innerHTML = nearMango ? '<kbd>SPACE</kbd> RAINBOW BODY' : '';
      this.promptEl.classList.toggle('hidden', !nearMango);
    }
    const b = this.kit.body;
    const state =
      (b.size !== 'normal' ? 1 : 0) | (b.dusk ? 2 : 0) | (this.kit.twin ? 4 : 0) | (b.farsight ? 8 : 0) | (b.wardT > 0 ? 16 : 0) |
      (b.bushForm ? 32 : 0) | (b.sitting ? 64 : 0) | (b.flyT > 0 ? 128 : 0) | (b.videhaT > 0 ? 256 : 0) | (b.dreamT > 0 ? 512 : 0);
    if (!force && state === this.hudState) return;
    this.hudState = state;
    const on: Record<string, number> = { size: 1, timefold: 2, twin: 4, farsight: 8, ward: 16, kamarupa: 32, samadhi: 64, flight: 128, videha: 256, dream: 512 };
    const slot = (id: string, name: string, key: string, what: string, boon: boolean): string =>
      `<div class="ow-slot${boon ? ' ow-boon' : ''}${state & (on[id] ?? 0) ? ' active' : ''}" title="${name}\n${what}"><span class="ow-boon-glyph">✦</span><span class="ow-slot-key">${key || 'ALWAYS'}</span></div>`;
    this.abilitiesEl.innerHTML = ABILITIES.map((a) => slot(a.id, a.name, a.key, a.what, false)).join('');
    this.boonsEl.innerHTML =
      BOONS.filter((x) => x.codes.length).map((x) => slot(x.id, x.name, x.key, x.what, true)).join('') +
      `<div class="ow-siddhi-count">✦ ${ABILITIES.length + BOONS.length} / ${ABILITIES.length + BOONS.length} SIDDHIS</div>`;
  }

  dispose(): void {
    this.hud.classList.add('hidden');
    if (this.areaEl && this.keysEl) {
      this.areaEl.innerHTML = this.saved.area;
      this.areaEl.classList.toggle('show', this.saved.areaShow);
      this.keysEl.innerHTML = this.saved.keys;
    }
    this.toastEl.classList.add('hidden');
    this.promptEl.classList.add('hidden');
    for (const e of this.islandOnly) if (e) e.style.display = '';
    this.kit.dispose();
    this.art.dispose();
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
