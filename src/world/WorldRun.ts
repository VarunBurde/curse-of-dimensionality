import type { WebGLRenderer } from 'three';
import type { AudioHooks, Footing, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { scapeAt, type Scape } from '../core/world/Soundscape';
import { rumble } from '../core/PadInput';
import { getBrowserStorage } from '../core/ProgressStore';
import { Explorer, MODES, still, type Did, type Friend, type Wish } from '../core/world/Explorer';
import { MARKS, Realm, folkNear, type Told } from '../core/world/Realm';
import { BLOW, PER_DRUM, RHYTHM, LORE, STONES, WITH, plates } from '../core/world/Ascents';
import { WONDERS, countryAt, crownOf } from '../core/world/Countries';
import { ASCENT_SITES, TOWNS, WORLD_R, ground, terrainAt, townAt } from '../core/world/Land';
import { CAMPS, STAMINA_OF, type Rank, type Target } from '../core/world/Camps';
import { Fight, type Fought } from '../core/world/Fight';
import { BIKE, FOLK, QUESTS, RIDES, SEEDS } from '../core/world/Towns';
import { outside } from '../core/world/Solid';
import { ARMS, BEAT, BELT, FAMILIES, FEEL, HEARD, TRAITS, TUNES, armsOf, deedOf, errands, hasArm, hasTune, noteAt } from '../core/world/Arms';
import { DEEDS, deerAt, howTo } from '../core/world/Deeds';
import { ANSWER, BEATS, CHAPTERS, JourneyRun, NOT_YET, STIRS, arrival, MIST, SIGHT, type Spot } from '../core/world/Journey';
import { converse, denies } from '../core/world/Film';
import { DeedRun, prize } from '../core/world/DeedRun';
import { GIFTS, Gifts, REACHES, giftDeed } from '../core/world/Gifts';
import { lightOf } from '../entities/Smithy';
import { PLAYER_COLORS } from '../net/CoopSession';
import { el } from '../roads/RoadHUD';
import { Voices } from '../audio/Voices';
import { voiceOf } from '../core/world/People';
import { readingTime, spoken } from '../ui/Cutscene';
import { joystick } from '../ui/TouchControls';
import { AURA, DAY, WorldView, type Figure } from './WorldView';
import { NOTES } from './StoryView';
import { forTouch } from '../core/world/Words';
import { placeLabels, towards, trace, type Label, type Mark } from '../core/world/Chart';
import { POWER, TUNE, armIcon } from '../ui/ArmIcons';
import { mapSpan, paintMap } from './WorldArt';

interface Hooks {
  onEnter: () => void;
  onMenu: () => void;
  /** The journey's own ascent has been lit: on to the world's next part. */
  onChain: () => void;
  /** …and is saved the moment it is lit. */
  onSummit: () => void;
  /** How loud people speak: 0 is not at all. */
  voice: () => number;
  slot: () => number;
  here: (slot: number) => boolean;
}
const SAVE = 'cod.world';
const empty = new Set<string>(),
  WALKS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const none: { x: number; y?: number; z: number }[] = [];
const FIELDS = 24 + STONES * 3;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The open world: one land, twelve ascents, alone or with friends. */
const CROWNS = WONDERS.map(crownOf);
const MEET: Partial<Record<Rank, string>> = {
  1: 'An archer. Step off the pink line, or swing as the arrow arrives and send it back.',
  5: 'A hammer. It cannot be hurried and does not flinch. Jump the ring of fire, then strike while it rests.',
  6: 'A shade. It leaps along the violet line. Step aside, and it lands with its back to you.',
  7: 'A murmurer. Its bell guards all the others. Go for the bell first.',
};
/** The whole land from the south, with every light burning. */
const ALL_LIT: [Spot, Spot] = [{ x: 0, y: 130, z: 410 }, { x: 0, y: 30, z: -60 }];

const BIKE_KEY = '[data-press="KeyB"]';
/** The hints, the most wanted first, and whether each is a basic that steps aside once known. */
const HANDS: [string, boolean][] = [['[data-press="KeyE"]', false], ['[data-press="KeyF"]', false], ['#world-strike', false], ['#world-drop', false], ['#world-aim', false], ['[data-press="Space"]', true], ['[data-press="ShiftLeft"]', true], [BIKE_KEY, true], ['#world-back', false], ['#world-horn', true], ['#world-next', true], ['#world-wheel', true], ['[data-press="KeyG"]', true]],
  THUMB: [string, boolean][] = [['[data-press="Space"]', false], ['#world-strike', false], ['#world-drop', false], ['[data-press="KeyE"]', false], ['[data-press="KeyF"]', false], ['#world-aim', true], ['[data-press="ShiftLeft"]', true], [BIKE_KEY, true], ['#world-back', true], ['#world-horn', true], ['#world-next', true], ['#world-wheel', true], ['[data-press="KeyG"]', true]];

/** How many lights the kept world has, for the title. */
export function lightsLit(): number {
  try {
    const marks = (JSON.parse(localStorage.getItem(SAVE) ?? '{}') as { marks?: unknown }).marks;
    return Array.isArray(marks) ? marks.slice(0, 12).filter((m) => m === 1).length : 0;
  } catch {
    return 0;
  }
}
const LEGEND: [Mark, string, string][] = [['gem', '#6fdcff', 'A light, ready'], ['gem', '#ffc65c', 'A light that burns'], ['gem', '#5a6474', 'A light asleep'], ['home', '#fff6df', 'City'], ['star', '#ffe2a0', 'Wonder'], ['disc', '#ffffff', 'Your story'], ['disc', '#ffe08a', 'Someone who needs help'], ['spike', '#c89aff', 'Weapon or power quest'], ['tent', '#ff5a4a', 'Camp'], ['hoof', '#c89a68', 'Animal to ride']];

export class WorldRun {
  realm: Realm | null = null;
  me: Explorer | null = null;
  fight: Fight | null = null;
  gifts: Gifts | null = null;
  deed: DeedRun | null = null;
  journey: JourneyRun | null = null;
  /** A chapter's name, waiting for the last words of the one before. */
  private card = false;
  /** Seconds the name of a place stays on the glass. */
  private titleT = 0;
  /** How a hill is climbed, said once Nārada has finished about it. */
  private later = '';
  /** Who beat you, for when you wake. */
  private beaten = '';
  /** Walking and looking still to be shown: metres walked, and how far the eye has turned. */
  private novice = false;
  private walked = 0;
  private turnedBy = 0;
  private touching = false;
  private announced = '';
  /** The instrument in the satchel, and whether it is being played. */
  tune = 0;
  playing = false;
  private beat = -1;
  private healT = 0;
  /** Seconds a newly won weapon is still held high. */
  private raised = 0;
  /** The quest the satchel points to, or −1. */
  private track = -1;
  private bag = false;
  /** Choosing which weapon to go after: whose three (−1: not choosing), which is looked at, and seconds until it opens. */
  private offer = -1;
  private look = 0;
  private offering = 0;
  /** Where the line at the top says to go: the arrow overhead points there. */
  private bound: { x: number; y: number; z: number } | null = null;
  private at: [number, number] = [0, 0];
  view?: WorldView;
  /** The ascent the journey sent you to, or −1 when you are simply out walking. */
  dim = -1;
  private serial = 0;
  private figures: (Figure | null)[] = [null, null, null];
  private messages: number[][] = [[], [], []];
  private heard: number[][] = [[], [], []];
  private others: (Friend | null)[] = [null, null, null];
  /** Marks that arrive before this world has opened. */
  private early: number[] = [];
  private store = getBrowserStorage();
  private subs: string[] = [];
  private voices = new Voices();
  private subT = 0;
  private note = 0;
  private saveT = 0;
  private stepT = 0;
  private scape: Scape | null = null;
  private scapeT = 0;
  private place = '';
  private targets: Target[] = [];
  /** Alone, time itself takes the weight of a blow. */
  private freeze = 0;
  private slow = 0;
  private held = false;
  private map?: ReturnType<typeof paintMap>;
  private big = false;
  private pick = -1;
  private mapT = 0;
  private seen = new Set<string>();
  private waiting = 0;
  private done = false;
  private canvas: HTMLElement;

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks,
    canvas: HTMLElement
  ) {
    this.canvas = canvas;
    el('world-menu').onclick = hooks.onMenu;
    el('world-carry').onclick = () => this.hooks.onChain();
    el('world-chart').onclick = (e) => (this.big ? this.travel(e as MouseEvent) : this.active && !this.bag && this.offer < 0 && this.bigMap(true));
    el('world-chart').onpointermove = (e) => this.hovered(e);
    // Space and Enter reach the satchel through the game's own keys; the button under them must not press as well.
    for (const kind of ['keydown', 'keyup'] as const) for (const id of ['world-bag', 'world-choose']) el(id).addEventListener(kind, (e) => ['Space', 'Enter'].includes(e.code) && e.preventDefault());
    el('world-more').onclick = () => el('world-more').setAttribute('aria-expanded', String(el('world').classList.toggle('more')));
    joystick(el('world-stick'), (code, on) => (on ? input.press(code) : input.release(code)), true);
    for (const b of document.querySelectorAll<HTMLButtonElement>('#world [data-press]')) {
      const code = b.dataset.press!;
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        input.press(code);
      };
      b.onlostpointercapture = () => input.release(code);
      b.oncontextmenu = (e) => e.preventDefault();
    }
    // A click takes the mouse for looking about; Esc gives it back.
    canvas.addEventListener('click', () => {
      if (this.active && !this.big && !this.bag && this.offer < 0 && matchMedia('(pointer:fine)').matches) void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    });
  }

  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }

  // ── what is kept ───────────────────────────────────────────────────────
  private saved(): { marks?: unknown; at?: [number, number]; bag?: unknown; track?: unknown; owed?: unknown } {
    try {
      const v = JSON.parse(this.store?.getItem(SAVE) ?? '{}') as { marks?: unknown; at?: [number, number]; bag?: unknown; track?: unknown; owed?: unknown };
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }
  private save(): void {
    if (!this.realm || !this.me) return;
    try {
      this.store?.setItem(SAVE, JSON.stringify({ marks: this.realm.save(), at: [Math.round(this.me.x), Math.round(this.me.z)], bag: [this.fight!.arm, this.tune, this.gifts!.picked, ...this.fight!.belt], track: this.track, owed: this.offering > 0 ? this.owed : -1 }));
    } catch {
      /* private mode: progress lasts the session */
    }
  }
  /** Whether this ascent has ever been lit. */
  cleared(dim: number): boolean {
    const m = this.saved().marks;
    return Array.isArray(m) && m[dim] === 1;
  }

  /** Step into the world: at the foot of `dim`'s ascent for the journey, or where you last stood. */
  open(dim = -1, serial = Date.now()): void {
    this.hooks.onEnter();
    this.view?.dispose();
    this.dim = dim;
    this.serial = serial;
    this.done = false;
    this.messages = [[], [], []];
    this.figures = [null, null, null];
    const r = (this.realm = new Realm()),
      me = (this.me = new Explorer(r, this.slot)),
      kept = this.saved();
    r.load(kept.marks);
    r.merge(this.early);
    r.camps.settle();
    this.fight = new Fight(r, me);
    this.gifts = new Gifts(r, me, this.fight);
    this.deed = new DeedRun(r, me, this.fight);
    this.journey = new JourneyRun(r, me);
    this.card = false;
    this.film = null;
    this.waited = 0;
    const [arm, tune, gift, ...belt] = Array.isArray(kept.bag) ? (kept.bag as number[]) : [],
      mine = [...new Set(belt)].filter((i) => ARMS[i] && hasArm(r, i)).slice(0, BELT);
    if (mine.length) this.fight.belt = mine;
    this.fight.take(ARMS[arm] && hasArm(r, arm) ? arm : this.fight.belt[0]);
    this.tune = TUNES[tune] && hasTune(r, tune) ? tune : 0;
    this.gifts.picked = GIFTS[gift] && this.gifts.has(gift) ? gift : GIFTS.findIndex((_, i) => this.gifts!.has(i));
    this.playing = false;
    this.raised = 0;
    const chosen = DEEDS[kept.track as number];
    this.track = chosen && r.open(chosen.dim) && !r.deedDone(kept.track as number) ? (kept.track as number) : -1;
    // (a choice not yet offered when you left is still owed)
    this.owed = Number.isInteger(kept.owed) && r.lit(kept.owed as number) ? (kept.owed as number) : -1;
    this.offering = this.owed >= 0 ? 3 : 0;
    this.bound = null;
    this.choosing(-1);
    this.freeze = this.slow = 0;
    this.early = [];
    me.taken = (i) => this.figures.some((f, k) => k !== this.slot && f?.steed === i);
    if (dim >= 0) {
      // The journey takes you there whatever is lit: those before it are behind you already.
      for (let d = 0; d < dim; d++) if (!r.lit(d)) r.light(d);
      this.goTo(dim);
    } else if (Array.isArray(kept.at) && kept.at.every(Number.isFinite) && Math.hypot(...kept.at) < WORLD_R - 40 && !(r.veiled && Math.hypot(kept.at[0] - MIST.x, kept.at[1] - MIST.z) < MIST.r) && ground(...kept.at) > -1 && !r.near(...kept.at).some((s) => outside(s, kept.at![0], kept.at![1], { nx: 0, nz: 0 }) < 0.5 && s.y1 > ground(...kept.at!) + 0.1)) me.put(kept.at[0], ground(...kept.at), kept.at[1]);
    r.update(1e-4);
    r.told.length = 0;
    this.view = new WorldView(r, me, this.journey);
    if (dim >= 0) this.face(dim);
    this.subs = [];
    this.subT = this.note = this.saveT = 0;
    this.place = this.later = this.beaten = this.announced = '';
    this.titleT = this.walked = this.turnedBy = 0;
    this.novice = !Array.isArray(kept.at);
    this.touching = matchMedia('(pointer:coarse)').matches;
    el('world-place').classList.remove('on');
    el('world').classList.remove('more');
    this.seen.clear();
    this.openBag(false);
    this.bigMap(false);
    document.body.classList.add('on-road');
    el('world').classList.remove('hidden');
    el('world-carry').classList.add('hidden');
    this.audio.setDimensionAmbience(3);
    if (dim >= 0 && r.lit(dim)) {
      this.finish(); // lit on an earlier walk: nothing left to wait for
      this.say(`${LORE[dim].name} already burns. Climb it again, or carry on the journey.`, 6);
    } else if (dim >= 0) this.say(`${LORE[dim].name} stands before you.`, 5);
    else if (r.beat && r.beat < BEATS.length) this.speak(`Nārada: ${CHAPTERS[BEATS[r.beat].chapter].before}`);
    else if (!r.lit(0) && !r.beat) {
      this.speak('Nārada: All of it is yours to walk, little spark. No road, no walls. Only things worth climbing.');
      this.speak('Nārada: The little one with the crayons, Tārā, wants a word. After her, the drum hill, north-east of the village: the blue light. I shall be listening.');
    }
  }
  /** The journey's light burns: the host may carry on. */
  private finish(): void {
    this.done = true;
    if (this.slot) return;
    this.hooks.onSummit();
    el('world-carry').classList.remove('hidden');
  }
  close(): void {
    if (!this.view) return;
    el('world-cross').classList.add('hidden');
    this.voices.hush();
    this.save();
    this.view.dispose();
    this.view = undefined;
    this.realm = null;
    this.me = this.fight = this.gifts = this.deed = this.journey = null;
    this.audio.setEngine(0);
    this.audio.setScape(null);
    if (document.pointerLockElement) document.exitPointerLock();
    el('world').classList.add('hidden');
    document.body.classList.remove('on-road');
  }
  suspend(): void {
    if (!this.view) return;
    this.audio.setEngine(0);
    this.audio.setScape(null);
    this.report();
  }

  private goTo(dim: number): void {
    const g = this.realm!.ascents[dim].gate;
    if (this.me!.mode === 'ride') this.me!.dismount();
    this.me!.put(g.x, ground(g.x, g.z), g.z);
  }
  private face(dim: number): void {
    const s = ASCENT_SITES[dim],
      me = this.me!;
    me.face = Math.atan2(s.x - me.x, s.z - me.z);
    this.view!.snap(me.face);
  }

  // ── friends ────────────────────────────────────────────────────────────
  private report(): void {
    const m = this.me!,
      f: Figure = { x: m.x, y: m.y, z: m.z, face: m.face, mode: MODES.indexOf(m.mode), speed: m.speed, small: m.small, flip: m.flip, layer: m.layer, steed: m.steed, swing: this.fight!.swing ? this.fight!.combo * 10 + this.fight!.swing : 0, roll: this.fight!.roll, down: this.fight!.down > 0, arm: this.fight!.arm, tune: this.playing ? this.tune : -1, aura: this.aura(), pitch: m.pillion ? m.pillion.steed - BIKE : m.pitch, spin: m.spin, fly: m.fly, spirit: this.gifts!.spirit },
      stones = this.realm!.stones[this.slot],
      out = [this.serial, f.x, f.y, f.z, f.face, f.mode, f.speed, +f.small, +f.flip, f.layer, f.steed];
    this.figures[this.slot] = f;
    for (let i = 0; i < STONES; i++) out.push(stones[i]?.x ?? 0, stones[i]?.y0 ?? -999, stones[i]?.z ?? 0);
    out.push(f.swing, f.roll, +f.down, f.arm, f.tune, f.aura, f.pitch, f.spin, +f.fly, f.spirit?.x ?? 0, f.spirit?.y ?? 0, f.spirit?.z ?? 0, f.spirit?.face ?? 0);
    this.messages[this.slot] = out;
  }
  /** Hidden things still to be found, which only the astral body sees from afar. */
  private hidden(): { x: number; y?: number; z: number }[] {
    const r = this.realm!,
      out: { x: number; y?: number; z: number }[] = [];
    if (r.deed >= 0 && DEEDS[r.deed].kind === 'relics') DEEDS[r.deed].spots.forEach((s, i) => r.hasPiece(i) || out.push(s));
    QUESTS.forEach((q, n) => q.hidden && r.questStage(n) === 1 && q.spots.forEach((s, i) => r.found(n, i) || out.push(s)));
    return out;
  }
  private aura(): number {
    const m = this.me!;
    return (m.acting > 0 ? (m.act + 1) * AURA.deed : 0) | (m.ghost > 0 ? AURA.ghost : 0) | (m.great > 0 ? AURA.great : 0) | (m.veil > 0 ? AURA.veil : 0) | (this.fight!.shield > 0 ? AURA.shield : 0) | (this.raised > 0 ? AURA.raised : 0) | (m.feather > 0 ? AURA.feather : 0) | (this.gifts!.spirit ? AURA.astral : 0) | (this.fight!.aiming ? AURA.aim : 0) | (m.pillion ? AURA.pillion : 0) | (m.rush > 0 ? AURA.rush : 0) | (m.skid > 0 ? AURA.skid : 0) | (this.fight!.whirl > 0 ? AURA.whirl : 0) | (this.horn > 0 ? AURA.horn : 0);
  }
  private horn = 0;
  /** What a struck drum has still to sound: −1 the skin itself, then its stones. */
  private notes: { at: number; i: number; x: number; y: number; z: number }[] = [];
  private sound(): void {
    while (this.notes.length && this.notes[0].at <= this.realm!.clock) {
      const { i, x, y, z } = this.notes.shift()!;
      if (i >= 0) this.audio.playInstrument(2, 264 * 2 ** ([0, 2, 4, 7, 9, 12][i] / 12), 0.16);
      else {
        this.audio.playImpact(0.9);
        this.audio.playInstrument(1, 66, 1.2);
        this.view!.shake = 0.5;
        this.view!.burst(x, y + 0.1, z, 0xf0d8a8, 26, 3.4);
      }
    }
  }
  private honk(x: number, z: number): void {
    this.audio.playHorn(Math.max(0, 1 - Math.hypot(x - this.me!.x, z - this.me!.z) / 90));
    this.view!.honk(x, z);
  }
  /** A friend on a motorbike close by, with nobody behind them yet, or −1. */
  private lift(): number {
    const me = this.me!;
    if (me.mode !== 'walk' || me.small) return -1;
    return this.figures.findIndex((f, i) => f && i !== this.slot && MODES[f.mode] === 'ride' && f.steed >= BIKE && Math.hypot(f.x - me.x, f.z - me.z) < 3.2 && Math.abs(f.y - me.y) < 2 && !this.figures.some((o) => o && o.aura & AURA.pillion && o.pitch === f.steed - BIKE));
  }
  private meet(dt: number): void {
    const r = this.realm!,
      me = this.me!;
    me.friends.length = 0;
    for (let i = 0; i < 3; i++) {
      if (i === this.slot) continue;
      const m = this.messages[i],
        old = this.figures[i];
      if (!this.hooks.here(i) || m[0] !== this.serial) {
        this.figures[i] = null;
        r.stones[i].length = 0;
        continue;
      }
      const near = old && Math.hypot(m[1] - old.x, m[3] - old.z) < 9,
        k = near ? 1 - Math.exp(-14 * dt) : 1,
        f = old ?? ({ x: m[1], y: m[2], z: m[3], steed: -1 } as Figure);
      f.x += (m[1] - f.x) * k;
      f.y += (m[2] - f.y) * k;
      f.z += (m[3] - f.z) * k;
      [f.face, f.mode, f.speed] = [m[4], m[5], m[6]];
      f.small = !!m[7];
      f.flip = !!m[8];
      f.layer = m[9];
      // A beast stands where its rider got down.
      if (f.steed >= 0 && f.steed !== m[10]) Object.assign(me.steeds[f.steed], { x: f.x, z: f.z, face: f.face });
      f.steed = m[10];
      const more = 11 + STONES * 3;
      // (messages come fifteen times a second: between them, a swing and a roll run on by themselves)
      if (m !== this.heard[i]) [f.swing, f.roll] = [m[more], m[more + 1]];
      else [f.swing, f.roll] = [f.swing % 10 > dt ? f.swing - dt : 0, Math.max(0, f.roll - dt)];
      this.heard[i] = m;
      f.down = !!m[more + 2];
      if (m[more + 5] & AURA.horn && !(f.aura & AURA.horn)) this.honk(f.x, f.z);
      [f.arm, f.tune, f.aura, f.pitch, f.spin] = [m[more + 3], m[more + 4], m[more + 5], m[more + 6], m[more + 7]];
      f.fly = !!m[more + 8];
      if (f.aura & AURA.astral) {
        const s = (f.spirit ??= { x: f.x, y: f.y, z: f.z, face: f.face }),
          e = 1 - Math.exp(-14 * dt);
        s.x += (m[more + 9] - s.x) * e;
        s.y += (m[more + 10] - s.y) * e;
        s.z += (m[more + 11] - s.z) * e;
        s.face = m[more + 12];
      } else f.spirit = null;
      if (f.steed >= 0 && f.steed === me.steed && i < this.slot) me.dismount();
      this.figures[i] = f;
      // Judged by where they said they are, not by where the picture has caught up to.
      const o = (this.others[i] ??= { x: 0, y: 0, z: 0, mode: 'walk', layer: 0, small: false, flip: false });
      [o.x, o.y, o.z, o.layer, o.small, o.flip] = [m[1], m[2], m[3], m[9], !!m[7], !!m[8]];
      o.mode = MODES[m[5]] ?? 'walk';
      o.down = f.down;
      o.slot = i;
      me.friends.push(o);
      const mine = r.stones[i],
        want = [0, 1, 2].filter((s) => m[12 + s * 3] > -900);
      if (want.length !== mine.length || want.some((s, n) => Math.abs(mine[n].x - m[11 + s * 3]) + Math.abs(mine[n].y0 - m[12 + s * 3]) + Math.abs(mine[n].z - m[13 + s * 3]) > 0.02)) {
        mine.length = 0;
        for (const s of want) r.setStone(i, m[11 + s * 3], m[12 + s * 3], m[13 + s * 3]);
      }
    }
  }
  fields(): SharedField[] {
    const world: SharedField = {
      key: 'world',
      kind: 'host',
      get: () => (this.realm ? [this.serial, this.dim, Math.round(this.realm.clock * 2) / 2] : []),
      set: (v) => {
        if (!Array.isArray(v) || !this.slot) return;
        const data = v as number[];
        if (!data.length) return this.close(); // the host has gone elsewhere
        if (data.length !== 3 || !data.every(Number.isFinite) || !Number.isInteger(data[1]) || data[1] < -1 || data[1] > 11) return;
        const [serial, dim, time] = data;
        if (!this.realm || serial !== this.serial) {
          this.open(dim, serial);
          this.realm!.clock = time;
        }
        if (Math.abs(time - this.realm!.clock) > 0.75) this.realm!.clock = time;
      },
    };
    const marks: SharedField = {
      key: 'worldMarks',
      kind: 'max',
      get: () => this.realm?.marks.slice() ?? this.early,
      set: (v) => {
        if (!Array.isArray(v) || v.length > MARKS || !v.every(Number.isFinite)) return;
        if (this.realm) this.realm.merge(v as number[]);
        else if (this.slot) this.early = v as number[];
      },
    };
    const players = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'world' + i,
        kind: 'any',
        get: () => this.messages[i],
        set: (v) => {
          if (i === this.slot || !Array.isArray(v) || v.length !== FIELDS || !v.every(Number.isFinite)) return;
          const m = v as number[];
          if (MODES[m[5]] && [0, 1, 2].includes(m[9]) && Number.isInteger(m[10]) && m[10] >= -1 && m[10] < RIDES.length && ARMS[m[14 + STONES * 3]] && (m[15 + STONES * 3] === -1 || TUNES[m[15 + STONES * 3]])) this.messages[i] = m;
        },
      })
    );
    const wheels: SharedField = {
      key: 'worldWheels',
      kind: 'host',
      get: () => this.realm?.wheels() ?? [],
      set: (v) => {
        if (this.slot && this.realm && Array.isArray(v)) this.realm.hearWheels(v as number[]);
      },
    };
    const foes: SharedField = {
      key: 'worldFoes',
      kind: 'host',
      get: () => this.realm?.camps.report() ?? [],
      set: (v) => {
        if (this.slot && this.realm && Array.isArray(v)) this.realm.camps.hear(v as number[]);
      },
    };
    return [world, marks, wheels, foes, ...players];
  }

  // ── play ───────────────────────────────────────────────────────────────
  private wish(keys: Set<string>, jp: Set<string>): Wish {
    const w = still(),
      any = (...c: string[]) => c.some((k) => keys.has(k)),
      f = +any('KeyW', 'ArrowUp') - +any('KeyS', 'ArrowDown'),
      s = +any('KeyD', 'ArrowRight') - +any('KeyA', 'ArrowLeft'),
      l = Math.hypot(f, s) || 1,
      yaw = this.view!.yaw;
    w.x = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / l;
    w.z = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / l;
    w.sprint = any('ShiftLeft', 'ShiftRight');
    w.jump = jp.has('Space');
    w.letGo = jp.has('KeyC');
    w.ride = jp.has('KeyF');
    w.back = jp.has('KeyQ');
    w.power = jp.has('KeyE');
    w.cut = !keys.has('Space');
    w.lift = keys.has('Space');
    w.sink = keys.has('KeyC');
    w.aim = this.view!.look;
    return w;
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    if (!this.realm || !this.view || !this.me) return;
    const filmed = !!this.film, // (the press that ends it must not also jump)
      jp = filmed ? empty : (input?.justPressed ?? empty),
      me = this.me,
      r = this.realm,
      fight = this.fight!;
    if (filmed) this.watch(input?.justPressed ?? empty);
    if (this.vista) {
      this.shoot(-1, ALL_LIT);
      this.vista = !this.film && (this.subs.length > 0 || this.subT > 0);
    }
    me.slot = this.slot;
    if (!me.friends.length) {
      if ((this.freeze -= dt) > 0) dt *= 0.06;
      else if ((this.slow -= dt) > 0) dt *= 0.32;
    }
    const mapping = this.big; // (the press that picks a light must not also jump there)
    const bagged = this.bag || this.offer >= 0;
    if (this.offer >= 0) this.weigh(jp, dt);
    else if (this.offering > 0 && !this.bag && !this.big && !this.film && !this.vista && this.settled() && (this.offering -= dt) <= 0) this.choosing(this.realm.lights ? this.owed : -1);
    else if (jp.has('KeyT') && !this.big) this.openBag(!this.bag);
    else if (this.bag) this.browse(jp);
    if ((this.bag || this.big || this.offer >= 0) && !me.friends.length) dt *= 0.12; // alone, the world waits while you look
    if (jp.has('Tab') && !this.bag && this.offer < 0) this.bigMap(!this.big);
    else if (this.big) this.choose(jp);
    if (input && this.novice) this.turnedBy += Math.abs(input.mouseDelta.x);
    if (input && !filmed && !this.bag && this.offer < 0) this.view.turn(input.mouseDelta.x, input.mouseDelta.y, +jp.has('Minus') - +jp.has('Equal'));
    this.meet(dt);
    r.update(dt);
    const able = !!input && !filmed && !mapping && !this.big && !bagged && !this.bag && this.offer < 0,
      w = able ? this.wish(input!.keys, jp) : still(),
      gifts = this.gifts!,
      out = !!gifts.spirit,
      free = able && !out;
    if (out) {
      // Out of the body: the keys move the light, and the body sits.
      if (w.power) gifts.wake();
      else gifts.drift(dt, w);
      Object.assign(w, still());
    }
    if (w.power) {
      const who = this.beside();
      if (who >= 0 && !fight.down) this.talk(who);
      if (who >= 0 || this.storied() || this.quested() || this.gifted()) w.power = false;
    }
    if (free && jp.has('KeyB') && !fight.down) me.callBike();
    this.horn -= dt;
    this.sound();
    if (free && jp.has('KeyH') && me.mode === 'ride' && me.steed >= BIKE && this.horn <= 0) {
      this.horn = 0.4;
      this.honk(me.x, me.z);
    }
    const host = me.pillion;
    if (host && (fight.down || !this.figures.some((f) => f === host && MODES[f.mode] === 'ride' && f.steed >= BIKE))) {
      me.dismount(); // (they got off, or they are gone)
      me.launch(2);
    } else if (w.ride && !fight.down && this.lift() >= 0) {
      me.sitBehind(this.figures[this.lift()]!);
      w.ride = false;
    }
    if (free && (jp.has('KeyX') || jp.has('KeyZ')) && gifts.ready >= 0) {
      gifts.turn(jp.has('KeyX') ? 1 : -1);
      this.audio.playPulse(520, 0.06, 'sine');
      this.say(`${GIFTS[gifts.picked].name}. ${GIFTS[gifts.picked].how}`, 3);
    }
    if (free) for (let i = 0; i < BELT; i++) if (jp.has('Digit' + (i + 1))) this.unsheathe(i);
    // shortcut: one notch at a time, so a trackpad's long glide steps slowly; count pixels if that annoys
    this.notch -= dt;
    if (free && input!.wheelDelta && this.notch <= 0) {
      this.notch = 0.16;
      if (fight.belt.length > 1) this.unsheathe(fight.after(Math.sign(input!.wheelDelta)));
      else this.say('This is the only weapon you carry. Win more, and carry four (T).', 3);
    }
    this.play(dt, free && jp.has('KeyG'), w);
    // A captured mouse strikes; a finger on the glass only looks around.
    fight.update(dt, { x: w.x, z: w.z, strike: free && (jp.has('KeyR') || (!!input?.mouseJustClicked && this.held)), dodge: free && jp.has('KeyC') && me.mode === 'walk', aim: this.view.look, eye: free && input!.keys.has('MouseRight') ? this.view.cam.position : null });
    this.view.locked = fight.locked;
    this.view.sighting = fight.aiming && !!fight.with.flies;
    el('world-cross').classList.toggle('hidden', !this.view.sighting);
    el('world-cross').classList.toggle('on', !!fight.locked);
    this.held = document.pointerLockElement === this.canvas;
    if (fight.down) Object.assign(w, still());
    me.update(dt, w);
    if (!this.realm) return;
    this.gifts!.update(dt);
    if (gifts.woke) {
      if (gifts.woke === 'struck') this.say('A blow to your body calls you back.', 3);
      gifts.woke = '';
      this.view.warp = 0.7;
      this.view.burst(me.x, me.y + 0.8, me.z, lightOf(4), 26, 3.5);
      this.audio.playPulse(233, 0.11, 'triangle');
    }
    if (this.gifts!.fell) {
      this.gifts!.fell = false;
      this.view.burst(me.x, me.y + 0.1, me.z, 0xffa050, 60, 9);
      this.view.shake = 2;
      this.audio.playImpact(1);
      rumble(1, 260);
    }
    this.deed!.update(dt, this.playing ? this.tune : -1);
    this.journey!.update();
    this.hark(dt);
    this.raised = Math.max(0, this.raised - dt);
    this.targets.length = 0;
    this.targets.push({ slot: this.slot, x: me.x, y: me.y, z: me.z, down: fight.down > 0, hidden: me.mode === 'flat' || me.veil > 0, small: me.small });
    this.figures.forEach((f, i) => f && i !== this.slot && this.targets.push({ slot: i, x: f.x, y: f.y, z: f.z, down: f.down, hidden: MODES[f.mode] === 'flat' || !!(f.aura & AURA.veil), small: f.small }));
    r.camps.update(dt, this.targets, !this.slot);
    for (const d of fight.did) this.fought(d);
    fight.did.length = 0;
    for (const t of r.camps.told) this.battle(t.kind, t.id);
    r.camps.told.length = 0;
    for (const d of me.did) this.happened(d);
    me.did.length = 0;
    this.touch();
    for (const t of r.told) this.told(t);
    r.told.length = 0;
    this.steps(dt);
    this.arrive();
    this.together();
    this.report();
    this.subtitles(dt);
    if ((this.note -= dt) <= 0) el('world-message').textContent = '';
    if (this.titleT > 0 && (this.titleT -= dt) <= 0) el('world-place').classList.remove('on');
    if (this.later && this.note <= 0 && !this.subs.length && this.subT <= 0 && this.voices.left <= 0) {
      this.say(this.later, 9);
      this.later = '';
    }
    if ((this.saveT += dt) > 10) {
      this.saveT = 0;
      this.save();
    }
    this.hud(dt);
    const riding = me.mode === 'ride' && me.steed >= BIKE;
    this.audio.setEngine(riding ? 0.12 + 0.88 * Math.min(1, Math.hypot(me.speed, me.vy) / 32) : 0, me.fly);
    this.listen(dt);
    this.view.shots = fight.shots;
    this.view.bound = this.bound;
    this.view.shine = gifts.spirit ? this.hidden() : none;
    this.view.next = this.deed!.next();
    this.view.spot = me.mode === 'ride' ? null : this.gifts!.ready === 7 && !this.gifts!.rest[7] ? this.gifts!.foldSpot(this.view.look) : this.gifts!.ready === 13 && !this.gifts!.rest[13] ? this.gifts!.foldSpot(this.view.look, REACHES[13]) : null;
    this.view.draw(renderer, dt, this.slot, this.figures, calm);
  }

  // ── what is carried ────────────────────────────────────────────────────
  /** E at something of the long story. */
  private storied(): boolean {
    const j = this.journey!,
      act = j.beat?.act,
      said = j.act();
    if (!said) return false;
    if (said === 'no') {
      this.audio.playErrorThud();
      this.say('They fall silent. That was not how the song began. From the biggest again.', 4);
    } else if (said === 'turns') this.say('You woke the last one. Your friend must wake the next.', 3);
    else if (act === 'align') this.audio.playImpact(0.3);
    return true;
  }
  /** One part of the story is over, for everyone: its last words, and how the next begins. */
  private turned(n: number, last = -1): void {
    const r = this.realm!,
      done = BEATS[n - 1],
      next = BEATS[n] as (typeof BEATS)[number] | undefined;
    if (!done) return;
    this.lastWord = done.tells?.[last] ?? this.lastWord;
    this.subs.length = this.subT = this.voices.left = 0;
    for (const line of [...(this.lastWord ? [this.lastWord] : []), ...done.say, ...(next?.open ?? [])]) this.subs.push(line);
    if (done.act === 'choose') this.subs.push(ANSWER[r.answer - 1] ?? ANSWER[0]);
    this.lastWord = '';
    const who = done.act === 'talk' || done.act === 'walk' ? done.who! : -1,
      { x, z } = this.me!;
    this.shoot(who, done.film, [...done.spots, ...(who < 0 ? [] : [FOLK[who]])].some((p) => Math.hypot(p.x - x, p.z - z) < 25));
    this.audio.playLockChime(1 + (n % 4));
    this.view!.punch = 0.5;
    if (done.chapter !== (next?.chapter ?? CHAPTERS.length)) {
      this.card = true;
      this.fight!.hp = this.fight!.most;
      this.audio.playBreakoutRiser(done.chapter);
      rumble(0.6, 400);
      if (done.chapter === 5) this.view!.warp = 1;
    }
    if (done.act === 'choose') {
      this.audio.playTwoTones(196, 294, 4, 0.12);
      this.view!.warp = 1;
    }
    this.save();
  }
  private chapter(): void {
    if (!this.card || this.subs.length || this.subT > 0 || this.voices.left > 0) return;
    this.card = false;
    const b = BEATS[this.realm!.beat] as (typeof BEATS)[number] | undefined;
    this.title(b ? `Chapter ${b.chapter + 1} of ${CHAPTERS.length}` : 'The map has no more holes, but one', b ? CHAPTERS[b.chapter].name : 'To be continued');
    const more = this.journey!.waiting;
    this.say('A chapter told. You carry one more heart.' + (more ? ` The next waits for ${more} more ${more > 1 ? 'lights' : 'light'}.` : ''), 7);
  }
  private title(over: string, name: string): void {
    const card = el('world-place');
    card.replaceChildren(Object.assign(document.createElement('small'), { textContent: over }), Object.assign(document.createElement('strong'), { textContent: name }));
    card.classList.remove('on');
    void card.offsetWidth;
    card.classList.add('on');
    this.titleT = 4.2;
  }
  /** The story's own line under the goal: what to do, how far on, and where. */
  private thread(): string {
    const j = this.journey!,
      b = j.beat,
      me = this.me!,
      eye = this.gifts!.spirit ?? me,
      r = this.realm!;
    if (j.waiting) return `${CHAPTERS[BEATS[r.beat].chapter].name}: this chapter waits for ${j.waiting} more ${j.waiting > 1 ? 'lights' : 'light'}.`;
    if (!b) return '';
    if (b.act === 'align') {
      const at = Math.hypot(b.spots[3].x - me.x, b.spots[3].z - me.z);
      if (at < 30) return b.goal + (me.friends.length ? ' Only whoever stands on it can see: say it aloud.' : j.sight ? ' You still see it, in blue.' : ` It stays with you for ${SIGHT} seconds.`);
    }
    const p = j.mark,
      d = p ? Math.hypot(p.x - eye.x, p.z - eye.z) : 0,
      n = b.spots.filter((_, i) => r.hasBit(i)).length,
      many = ['gather', 'order', 'pursue', 'catch', 'listen'].includes(b.act) ? ` ${n} of ${b.spots.length}.` : '',
      ear = j.heard,
      on = j.going,
      team = me.friends.length > 0,
      extra = on ? ` ${on.n} of ${b.spots.length}, for ${on.secs} more second${on.secs > 1 ? 's' : ''}.` : b.act === 'listen' && !p ? (ear ? ` You hear it ${ear.far > 40 ? 'far off' : ear.far > 20 ? 'faintly' : ear.far > 9 ? 'clearly' : 'very close'}${ear.above ? ', above you' : ''}.` : ' Quiet.') + (team ? ' Each of you hears a different one.' : '') : j.full ? ' Your hands are full: a friend must catch the rest.' : j.turns ? ' It slips past you: a friend must catch it next.' : b.act === 'walk' && team ? ' One stays beside him, one waits with the lamp at the next ring.' : '';
    return b.goal + many + extra + (d > 45 ? ` ${Math.round(d / 10) * 10} m ${this.compass(p!.x - eye.x, p!.z - eye.z)}.` : '');
  }
  /** Whether the story's own band is close by. */
  private get clash(): boolean {
    const b = this.journey!.beat;
    return b?.act === 'fight' && Math.hypot(b.spots[0].x - this.me!.x, b.spots[0].z - this.me!.z) < 45;
  }
  /** E at a quest stone or a riddle's lamp. */
  private quested(): boolean {
    const r = this.realm!,
      d = this.deed!,
      i = d.near();
    if (i >= 0) {
      r.beginDeed(i);
      return true;
    }
    const a = d.answer();
    if (a < 0) return false;
    if (a) this.audio.playLockChime(2);
    else {
      this.audio.playErrorThud();
      this.say('No. The lamp dims a moment. Think again.', 2.4);
    }
    return true;
  }
  /** E with a lasting gift, anywhere outside the ascents. */
  private gifted(): boolean {
    const g = this.gifts!,
      n = g.ready;
    if (n < 0) return false;
    if (g.use(this.view!.look)) return true;
    this.audio.playErrorThud();
    this.say(g.rest[n] > 0 ? `${GIFTS[n].name}: ${Math.ceil(g.rest[n])} more seconds.` : this.me!.mode === 'ride' && !GIFTS[n].riding ? 'Get down first.' : ({ 2: 'Stand close beside a wall.', 6: 'There is nothing to go back to yet.', 4: 'Stand on firm ground first.', 7: 'Look at open ground.', 8: 'There is no room for a stone there.', 13: 'Look at open ground or a roof.' }[n] ?? 'Not from here.'), 2);
    return true;
  }
  /** A gift was used, by me or a friend. */
  private cast(who: number, n: number): void {
    const v = this.view!,
      me = this.me!,
      f = who === this.slot ? me : this.figures[who];
    if (!f) return;
    if (!this.slot) this.realm!.camps.cast(n, f.x, f.z, REACHES[n]);
    this.gifts!.heard(who, n, f.x, f.z);
    const c = lightOf(n % 12),
      mine = who === this.slot;
    v.burst(f.x, f.y + 0.9, f.z, c, REACHES[n] ? 46 : 26, REACHES[n] ? 8 : 3.5);
    if (n === 0 || n === 12) this.audio.playInstrument(1, 88, 0.4);
    else if (n === 1) this.audio.playInstrument(0, 264, 0.2);
    else if (n === 11 || n === 23) this.audio.playInstrument(3, 198, 0.25);
    else this.audio.playPulse([330, 440, 392, 294, 466, 262, 349, 523, 587, 494, 220, 264][n % 12], 0.11, 'triangle');
    if (!mine) return;
    rumble(0.5, 140);
    if ([4, 6, 7, 9, 16].includes(n)) v.warp = 0.7;
    if (n === 6 || n === 7) v.snap(me.face);
    if ([0, 5, 19].includes(n)) v.punch = 0.7;
  }
  /** Take up an instrument, or put it down; and what everyone hears when anyone plays. */
  private play(dt: number, pressed: boolean, w: Wish): void {
    const me = this.me!,
      r = this.realm!,
      fight = this.fight!;
    if (pressed) {
      if (this.playing) this.playing = false;
      else if (me.mode === 'walk' && me.grounded && !me.small) {
        this.playing = true;
        this.say(`${TUNES[this.tune].name}. ${TUNES[this.tune].how}`, 3);
      }
    }
    if (this.playing && (Math.hypot(w.x, w.z) > 0.1 || w.jump || me.mode !== 'walk' || fight.swing || fight.roll || fight.down)) this.playing = false;
    const beat = Math.floor(r.clock / BEAT),
      fresh = beat !== this.beat;
    this.beat = beat;
    let strings = 0;
    for (let i = 0; i < 3; i++) {
      const tune = i === this.slot ? (this.playing ? this.tune : -1) : this.figures[i]?.tune ?? -1,
        f = i === this.slot ? me : this.figures[i];
      if (tune < 0 || !f) continue;
      const far = Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z),
        note = noteAt(tune, beat);
      if (fresh && note) {
        this.audio.playInstrument(tune, note, 0.2 * Math.max(0, 1 - far / 45));
        if (far < 45) this.view!.burst(f.x, f.y + 1.9, f.z, [0xc8ff8a, 0xff9a5a, 0xffd98a, 0xeaffff][tune], 2, 0.8);
      }
      if (tune === 0) this.beckon(f, dt);
      if (far > HEARD) continue;
      if (tune === 1) me.brisk = 15;
      if (tune === 2) strings++;
      if (tune === 3) fight.roused = 12;
    }
    // Two playing together heal twice as fast.
    this.healT = strings ? this.healT + dt * strings : 0;
    if (this.healT < 2.5) return;
    this.healT = 0;
    if (fight.hp >= fight.most || fight.down) return;
    fight.hp++;
    this.view!.burst(me.x, me.y + 1, me.z, 0xff8a8a, 10, 1.5);
  }
  /** The nearest free beast comes to the flute. */
  private beckon(f: { x: number; z: number }, dt: number): void {
    const me = this.me!;
    let best = -1,
      near = 150;
    for (let i = 0; i < BIKE; i++) {
      const s = me.steeds[i],
        d = Math.hypot(s.x - f.x, s.z - f.z);
      if (d < near && s !== me.steeds[me.steed] && !me.taken(i)) (near = d), (best = i);
    }
    if (best < 0 || near < 3) return;
    const s = me.steeds[best],
      go = Math.min(near - 2.8, 13 * dt),
      x = s.x + ((f.x - s.x) / near) * go,
      z = s.z + ((f.z - s.z) / near) * go;
    s.face = Math.atan2(f.x - s.x, f.z - s.z);
    s.x = x;
    s.z = z;
  }

  // ── the satchel ────────────────────────────────────────────────────────
  /** Rows: instruments and the plain sword, then each dimension's two gifts and three arms. */
  private cells(row: number): { name: string; under: string; about: string; has: boolean; held: boolean; deed: number; hue: number; icon: number; take: () => void }[] {
    const r = this.realm!,
      gifts = this.gifts!,
      fight = this.fight!;
    const arm = (i: number) => {
      const a = ARMS[i],
        kind = FAMILIES[a.family].name;
      return { name: a.name, under: fight.belt.includes(i) ? `${kind} · carried as ${fight.belt.indexOf(i) + 1}` : kind, about: `${kind}. ${FEEL[a.family]}${a.dim < 0 ? '' : ' ' + TRAITS[a.dim]}`, icon: a.family, has: hasArm(r, i), held: fight.belt.includes(i), deed: deedOf(i), hue: lightOf(a.dim), take: () => fight.take(i) };
    };
    if (!row) return [arm(0), ...TUNES.map((t, i) => ({ name: t.name, under: 'Instrument', about: hasTune(r, i) ? `${t.how} Press G to play.` : `Given after ${t.after} favours for the townsfolk. You have done ${errands(r)}.`, has: hasTune(r, i), held: this.tune === i, deed: -1, hue: 0xc8ff8a, icon: TUNE, take: () => void (this.tune = i) }))];
    const d = row - 1;
    return [
      ...[d, d + 12].map((g) => ({ name: GIFTS[g].name, under: 'Power', about: GIFTS[g].how, has: gifts.has(g), held: gifts.picked === g, deed: giftDeed(g), hue: lightOf(d), icon: POWER, take: () => void (gifts.picked = g) })),
      ...[1, 2, 3].map((n) => arm(d * 3 + n)),
    ];
  }
  /** Escape: put away the satchel or the map, if either is open. */
  dismiss(): boolean {
    const was = this.bag || this.big || this.offer >= 0;
    if (this.offer >= 0) (this.offering = 0), this.choosing(-1);
    if (this.bag) this.openBag(false);
    if (this.big) this.bigMap(false);
    return was;
  }
  private openBag(on: boolean): void {
    this.bag = on;
    el('world-bag').classList.toggle('hidden', !on);
    el('world').classList.toggle('busy', on || this.offer >= 0);
    if (!on) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.playing = false;
    const rows = el('world-bag-rows');
    rows.replaceChildren();
    for (let y = 0; y < 13; y++) {
      const row = document.createElement('div'),
        head = document.createElement('span');
      row.className = 'bag-row';
      head.textContent = y ? `${y - 1}D` : 'Yours';
      row.append(head);
      rows.append(row);
      if (this.asleep(y)) {
        row.classList.add('asleep');
        row.append(this.sealed(y - 1));
        continue;
      }
      this.cells(y).forEach((c, x) => {
        const b = document.createElement('button'),
          under = document.createElement('small');
        b.append(armIcon(c.icon), c.name);
        under.textContent = c.has ? c.under : `${c.under} · not yet`;
        b.append(under);
        b.style.setProperty('--hue', '#' + c.hue.toString(16).padStart(6, '0'));
        b.onpointerenter = () => this.point(x, y);
        b.onclick = () => {
          this.point(x, y);
          this.takeUp();
        };
        row.append(b);
      });
    }
    // the four places on the belt: a tap puts what is looked at there, as 1–4 do
    el('world-bag-belt').replaceChildren(
      ...Array.from({ length: BELT }, (_, i) => {
        const b = document.createElement('button'),
          arm = ARMS[this.fight!.belt[i]];
        b.append(Object.assign(document.createElement('kbd'), { textContent: String(i + 1) }), ...(arm ? [armIcon(arm.family)] : []), arm?.name ?? 'empty');
        b.setAttribute('aria-label', `Carry it in place ${i + 1}, now ${arm?.name ?? 'empty'}`);
        b.onclick = () => this.pack(i);
        return b;
      })
    );
    this.point(this.at[0], this.at[1]);
  }
  /** A dimension whose light still sleeps is one line in the satchel, not five promises. */
  private asleep(row: number): boolean {
    return row > 0 && !this.realm!.open(row - 1) && !this.cells(row).some((c) => c.has);
  }
  private point(x: number, y: number): void {
    const down = y < this.at[1] ? -1 : 1;
    y = (y + 13) % 13;
    while (this.asleep(y)) y = (y + down + 13) % 13;
    this.at = [(x + 5) % 5, y];
    const rows = el('world-bag-rows').children;
    for (let j = 0; j < 13; j++)
      if (!this.asleep(j)) this.cells(j).forEach((c, i) => {
        const b = rows[j].children[i + 1];
        b.classList.toggle('locked', !c.has);
        b.classList.toggle('held', c.held);
        b.classList.toggle('at', i === this.at[0] && j === this.at[1]);
      });
    const c = this.cells(this.at[1])[this.at[0]],
      d = DEEDS[c.deed],
      dim = this.at[1] - 1;
    el('world-bag-about').textContent = c.has || (dim < 0 && !d) ? c.about : `${c.about} ${!d ? `Yours when ${LORE[dim].name} is lit.` : this.realm!.open(d.dim) ? `Won by the quest “${d.name}”. Choose it to be shown the way.` : this.sealed(d.dim)}`;
    el('world-bag-name').textContent = c.name;
    (rows[this.at[1]].children[this.at[0] + 1] as HTMLElement).focus(); // (and scrolls to it, and is read aloud)
  }
  private browse(jp: Set<string>): void {
    const has = (...k: string[]) => +k.some((c) => jp.has(c)),
      x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    if (x || y) this.point(this.at[0] + x, this.at[1] + y);
    if (has('Space', 'Enter', 'KeyE')) this.takeUp();
    for (let i = 0; i < BELT; i++) if (jp.has('Digit' + (i + 1))) this.pack(i);
  }
  /** In the satchel, 1–4: carry the weapon looked at in that place. */
  private pack(i: number): void {
    const [x, y] = this.at,
      arm = y ? (x > 1 ? armsOf(y - 1)[x - 2] : -1) : x ? -1 : 0,
      f = this.fight!;
    if (arm < 0 || !hasArm(this.realm!, arm)) return this.audio.playErrorThud();
    const was = f.belt.indexOf(arm),
      to = Math.min(i, f.belt.length - +(was >= 0)),
      there = f.belt[to];
    if (was < 0) f.belt[to] = arm;
    else [f.belt[was], f.belt[to]] = [there, arm];
    // whatever left the belt also leaves the hand
    if (!f.belt.includes(f.arm)) f.take(arm);
    this.audio.playClang(true);
    this.openBag(true); // (its labels say what is carried where)
    this.save();
  }
  /** Seconds before the wheel may change weapon again. */
  private notch = 0;
  /** Draw the weapon carried in this place. */
  private unsheathe(i: number): void {
    const f = this.fight!,
      arm = f.belt[i];
    if (arm === undefined) return this.say('That place is empty. Win weapons and carry four of them (T).', 3);
    if (arm === f.arm || f.down) return;
    f.take(arm);
    this.audio.playClang(true);
    if (this.me!.mode === 'walk') this.raised = 0.5;
  }

  // ── which weapon next ──────────────────────────────────────────────────
  private owed = -1;
  /** Down from the light, on open ground, with nothing going on: only then is a choice worth making. */
  private settled(): boolean {
    const me = this.me!,
      s = this.realm!.ascents[this.owed]?.summit;
    return !!s && Math.hypot(me.x - s.x, me.z - s.z) + Math.abs(me.y - s.y) > 12 && me.mode === 'walk' && me.grounded && !me.on && !me.small && !this.gifts!.spirit && !this.fight!.hunted && !this.fight!.down && !this.subs.length && this.subT <= 0 && this.voices.left <= 0;
  }
  /** Offers the three weapons of a dimension just lit; −1 puts the choice away. */
  private choosing(dim: number): void {
    const r = this.realm!,
      arms = dim < 0 ? [] : armsOf(dim),
      open = arms.filter((a) => !hasArm(r, a));
    this.offer = open.length ? dim : -1;
    el('world-choose').classList.toggle('hidden', this.offer < 0);
    el('world').classList.toggle('busy', this.bag || this.offer >= 0);
    if (this.offer < 0) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.playing = false;
    this.look = arms.indexOf(open[0]);
    el('world-choose-title').textContent = `The weapons of ${LORE[dim].name}`;
    el('world-choose-trait').textContent = `All three share one gift: ${TRAITS[dim][0].toLowerCase()}${TRAITS[dim].slice(1)}`;
    el('world-later').onclick = () => void this.dismiss();
    el('world-choices').replaceChildren(
      ...arms.map((a, i) => {
        const b = document.createElement('button'),
          d = DEEDS[deedOf(a)],
          line = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });
        b.append(armIcon(ARMS[a].family), line('strong', ARMS[a].name), line('small', FAMILIES[ARMS[a].family].name), FEEL[ARMS[a].family], line('i', hasArm(r, a) ? 'Already yours.' : `Quest: ${d.name}. ${howTo(d.kind)}`));
        b.style.setProperty('--hue', '#' + lightOf(dim).toString(16).padStart(6, '0'));
        b.disabled = hasArm(r, a);
        b.onpointerenter = () => this.eye(i);
        b.onclick = () => (this.eye(i), this.pursue());
        return b;
      })
    );
    this.eye(this.look);
    this.offering = -0.6;
  }
  private eye(i: number): void {
    this.look = i;
    [...el('world-choices').children].forEach((b, k) => b.classList.toggle('at', k === i));
    (el('world-choices').children[i] as HTMLElement | undefined)?.focus();
  }
  private weigh(jp: Set<string>, dt: number): void {
    // a jump pressed just as it opened is not a choice
    if ((this.offering += dt) < 0) return;
    const has = (...k: string[]) => +k.some((c) => jp.has(c)),
      step = has('KeyD', 'ArrowRight', 'KeyS', 'ArrowDown') - has('KeyA', 'ArrowLeft', 'KeyW', 'ArrowUp'),
      arms = armsOf(this.offer);
    if (step) {
      let i = this.look;
      do i = (i + step + 3) % 3;
      while (hasArm(this.realm!, arms[i]) && i !== this.look);
      this.eye(i);
    }
    if (has('Space', 'Enter', 'KeyE')) this.pursue();
    else if (has('KeyT', 'KeyC')) (this.offering = 0), this.choosing(-1);
  }
  private pursue(): void {
    const arm = armsOf(this.offer)[this.look];
    if (hasArm(this.realm!, arm)) return;
    this.offering = 0;
    this.choosing(-1);
    this.follow(deedOf(arm), ARMS[arm].name);
  }
  /** From now on the arrow leads to this quest. */
  private follow(deed: number, prize: string): void {
    this.track = deed;
    this.audio.playPulse(520, 0.06, 'sine');
    this.say(`${prize}: won by the quest “${DEEDS[deed].name}”. Follow the arrow over your head.`, 6);
    this.save();
  }
  private takeUp(): void {
    const c = this.cells(this.at[1])[this.at[0]];
    if (c.has) {
      const before = [...this.fight!.belt];
      c.take();
      const gone = ARMS[before.find((i) => !this.fight!.belt.includes(i)) ?? -1];
      this.audio.playClang(true);
      this.save();
      this.openBag(false);
      return this.say(gone ? `${c.name}, carried in place of ${gone.name}. ${c.about}` : `${c.name}. ${c.about}`, 5);
    }
    const d = DEEDS[c.deed];
    if (!d || !this.realm!.open(d.dim)) return this.audio.playErrorThud();
    this.openBag(false);
    this.follow(c.deed, c.name);
  }
  /** A quest begun, won or lost. */
  private quest(id: number, stage: 'begun' | 'won' | 'lost'): void {
    const d = DEEDS[id],
      v = this.view!,
      me = this.me!;
    if (!d) return;
    if (stage === 'begun') {
      this.subs.length = this.subT = this.voices.left = 0;
      this.speak(d.ask);
      this.say(`${d.name}. ${howTo(d.kind)}`, 7);
      this.audio.playLockChime(1);
      return;
    }
    if (stage === 'lost') {
      this.audio.playErrorThud();
      return this.say(`“${d.name}” slipped away. The stone will wait.`, 5);
    }
    const p = prize(id),
      name = 'arm' in p ? ARMS[p.arm].name : GIFTS[p.gift].name;
    if ('arm' in p) {
      this.fight!.take(p.arm);
      if (me.mode === 'walk') this.raised = 2.6;
    } else this.gifts!.picked = p.gift;
    if (this.track === id) this.track = -1;
    v.burst(me.x, me.y + 1.6, me.z, lightOf(d.dim), 80, 6);
    v.punch = 1;
    this.slow = 0.6;
    this.audio.playBreakoutRiser(d.dim);
    rumble(0.7, 400);
    this.title(`${d.dim}D · ${'arm' in p ? FAMILIES[ARMS[p.arm].family].name : 'power'}`, name);
    this.say('arm' in p ? `${TRAITS[d.dim]} It is in your hand, and is number ${this.fight!.belt.indexOf(p.arm) + 1} of the four you carry.` : `${GIFTS[p.gift].how} Press E.`, 8);
    this.save();
  }

  private say(text: string, seconds = 3.5): void {
    el('world-message').textContent = this.touching ? forTouch(text) : text;
    this.note = seconds;
  }
  private speak(line: string): void {
    if (this.subs.length < 5) this.subs.push(line);
  }
  /** Who of FOLK the line on screen belongs to, or −1. */
  private said = -1;
  private subFor = 1;
  /** A conversation being filmed: `cut` finds the shot for the next line. */
  private film: { cut(speaker: number): void } | null = null;
  /** The last light has just caught: show the land, as soon as whoever is in mid-leap has landed. */
  private vista = false;
  /** Films what is about to be said: with one of FOLK, on the player's own face, or a view of a place. `halt`: worth
   * stopping a ride for. */
  private shoot(who: number, view?: (typeof BEATS)[number]['film'], halt = false): void {
    const me = this.me!,
      r = this.realm!,
      v = this.view!,
      p = FOLK[who],
      rides = halt && me.mode === 'ride' && !me.pillion;
    // (only somebody standing idle: nobody is pulled out of a fight or a climb, nor out of the saddle for small talk)
    if ((!p && !view) || !me.grounded || (me.mode !== 'walk' && !rides) || me.small || me.great > 0 || this.gifts!.spirit || this.fight!.hunted || this.fight!.down || this.bag || this.big || this.offer >= 0) return;
    if (typeof view === 'object') {
      const [from, to] = view;
      this.film = { cut: () => {} };
      if (rides) me.vx = me.vz = 0;
      return v.frame({ from, to, fov: view === ALL_LIT ? 56 : 42, push: 0.012, most: 0.3 });
    }
    if (rides && (!p || Math.hypot(me.x - p.x, me.z - p.z) < 5)) me.dismount();
    const other = p ? { x: p.x, y: ground(p.x, p.z), z: p.z, tall: p.tall ?? 1.66 } : { x: me.x + Math.sin(me.face) * 2, y: me.y, z: me.z + Math.cos(me.face) * 2, tall: 1.7 },
      far = Math.hypot(me.x - other.x, me.z - other.z);
    if (far > 6) return; // a friend talks to them, somewhere else
    if (p) {
      if (far < 1.25) {
        const k = far > 0.05 ? 1.25 / far : 0;
        me.put(other.x + (k ? (me.x - other.x) * k : 1.25), me.y, other.z + (me.z - other.z) * k);
      }
      me.face = Math.atan2(other.x - me.x, other.z - me.z);
    }
    const self = { x: me.x, y: me.y, z: me.z, tall: 1.7 },
      clear = (a: Spot, b: Spot): boolean => {
        for (let i = 0; i <= 10; i++) {
          const k = (i / 10) * 0.85,
            x = a.x + (b.x - a.x) * k,
            y = a.y + (b.y - a.y) * k,
            z = a.z + (b.z - a.z) * k;
          if (y < ground(x, z) + 0.2 || r.near(x, z).some((s) => !s.off && y > s.y0 - 0.15 && y < s.y1 + 0.15 && outside(s, x, z, { nx: 0, nz: 0 }) < 0.2)) return false;
        }
        return true;
      };
    let n = p ? 0 : 1;
    this.film = {
      cut: (speaker) => {
        // Nārada has no face: while he speaks, we watch yours.
        const shot = p && speaker >= 0 ? converse(other, self, n, clear) : converse(self, other, 1, clear, n % 2 ? -1 : 1);
        n++;
        if (shot) v.frame(shot);
        else this.wrap();
      },
    };
  }
  /** Back to the player's own eyes. */
  private wrap(): void {
    this.film = null;
    this.view!.frame(null);
  }
  /** While filmed: Space, E or Enter for the next line; the first step away ends it, and the words go on by themselves. */
  private watch(jp: Set<string>): void {
    if (WALKS.some((k) => jp.has(k)) || this.fight!.hunted || this.fight!.down) return this.wrap();
    if (jp.has('Space') || jp.has('KeyE') || jp.has('Enter')) {
      this.subT = 0;
      this.voices.hush();
    }
    if (!this.subs.length && this.subT <= 0 && this.voices.left <= 0) this.wrap();
  }
  private subtitles(dt: number): void {
    this.subT -= dt;
    this.voices.update(dt);
    this.view!.speaking = this.voices.left > 0 || this.subT > this.subFor * 0.3 ? this.said : -1;
    const box = el('world-sub');
    // a line stays until it has been said as well as read
    if (this.subT > 0 || this.voices.left > 0) return;
    const line = this.subs.shift();
    box.classList.toggle('on', !!line);
    if (!line) {
      this.said = -1;
      return this.voices.hush();
    }
    const [who, words] = spoken(line),
      b = document.createElement('b');
    b.textContent = who;
    box.replaceChildren(b, words);
    this.said = FOLK.findIndex((f) => who && f.name.split(/[ ,]/)[0] === who.split(/[ ,]/)[0]);
    this.view!.denying = denies(words);
    this.film?.cut(this.said);
    this.voices.volume = this.hooks.voice();
    this.voices.say(who, words, voiceOf(who, FOLK));
    this.subT = this.subFor = readingTime(line);
  }

  /** Who of FOLK stands close enough to talk to, or −1. (Not one who is out walking.) */
  private beside(): number {
    const me = this.me!,
      b = this.journey!.beat,
      i = me.grounded ? folkNear(me.x, me.y, me.z, this.realm!.woken) : -1;
    return b?.act === 'walk' && b.who === i ? -1 : i;
  }
  /** The hidden bird: its call comes quicker and higher the nearer you are. */
  private call = 0;
  private hark(dt: number): void {
    const h = this.journey!.heard;
    if (!h || (this.call -= dt) > 0) return;
    this.call = 0.3 + h.far / 28;
    this.audio.playPulse(1500 - Math.min(60, h.far) * 12, 0.02 + 0.06 * Math.max(0, 1 - h.far / 60), 'sine');
  }

  /** The beginning, middle and end of what people ask. */
  private talk(i: number): void {
    const r = this.realm!,
      who = FOLK[i],
      q = r.questOf(i),
      stage = q < 0 ? 3 : r.questStage(q);
    this.subs.length = this.subT = this.voices.left = 0;
    this.audio.playPulse(520, 0.05, 'sine');
    const part = this.journey!.beat;
    if (part?.act === 'talk' && part.who === i) return r.nextBeat(); // (what is said comes to everyone, in `turned`)
    if (q >= 0 && stage === 2) {
      r.endQuest(q);
      this.speak(QUESTS[q].thanks);
      return this.shoot(i);
    }
    if (q >= 0 && (stage === 0 || (stage === 1 && r.questLeft(q) < 0))) {
      r.beginQuest(q);
      this.speak(QUESTS[q].ask);
      if (!QUESTS[q].limit) this.shoot(i); // (that one's clock is running)
      return;
    }
    if (stage === 1) return this.speak(`${who.name.split(",")[0]}: ${QUESTS[q].limit ? 'Go, go! It will not wait.' : 'Not yet? No hurry. Some hurry.'}`);
    const wanted = BEATS[r.beat] as (typeof BEATS)[number] | undefined;
    if (this.journey!.waiting && wanted?.who === i) {
      this.speak(NOT_YET[wanted.chapter]);
      return this.shoot(i);
    }
    const lines = r.lights >= 4 ? [who.later, ...who.says] : who.says,
      key = 'talk' + i,
      n = [...this.seen].filter((k) => k.startsWith(key + ':')).length;
    this.seen.add(`${key}:${n}`);
    this.speak(`${who.name.split(",")[0]}: ${lines[n % lines.length]}`);
    this.shoot(i);
  }

  /** Things reached by standing near them: quest things, seeds, the light on top. */
  private touch(): void {
    const r = this.realm!,
      me = this.me!;
    QUESTS.forEach((q, n) => {
      if (r.questStage(n) !== 1 || r.questLeft(n) < 0) return;
      const reach = q.look === 'pot' ? 6 : q.look === 'well' ? 3 : 2.4;
      q.spots.forEach((p, i) => {
        if (!r.found(n, i) && Math.hypot(p.x - me.x, p.z - me.z) < reach && Math.abs(p.y - me.y) < 2.4) {
          r.find(n, i);
          this.view!.burst(p.x, p.y + 1, p.z, 0xffd98a, 26);
        }
      });
    });
    SEEDS.forEach((p, i) => {
      if (r.seed(i) || Math.hypot(p.x - me.x, p.y - 0.9 - me.y, p.z - me.z) > 1.7) return;
      r.takeSeed(i);
      this.view!.burst(p.x, p.y, p.z, 0xc8ff8a, 30);
    });
    if (me.grounded && me.mode !== 'ride') CROWNS.forEach((c, i) => !r.shines(i) && Math.hypot(c.x - me.x, c.z - me.z) < 2.3 && Math.abs(c.y - me.y) < 1.2 && r.shine(i));
    const a = r.ascentAt(me.x, me.z);
    if (!a || !me.grounded || r.lit(a.dim)) return;
    const s = a.summit,
      at = (f: { x: number; y: number; z: number }, d: number) => Math.hypot(f.x - s.x, f.z - s.z) < d && Math.abs(f.y - s.y) < 2.5;
    if (!at(me, 2.8)) return;
    if (!r.open(a.dim)) return void (this.note <= 0 && this.say(this.sealed(a.dim)));
    // Whoever is on this ascent with you lights it with you.
    const slow = this.figures.some((f, i) => i !== this.slot && f && Math.hypot(f.x - a.x, f.z - a.z) < ASCENT_SITES[a.dim].r + 14 && !at(f, 6));
    if (slow) {
      const wait = 'The light waits for everyone. Help your friend up.';
      if (this.note <= 0 || el('world-message').textContent !== wait) this.say(wait, 2);
      return;
    }
    r.light(a.dim);
  }
  private sealed(dim: number): string {
    return dim === 11 ? 'This light wakes last, after the other eleven.' : dim > 6 ? 'This light sleeps until six others burn.' : dim > 3 ? 'This light sleeps until three others burn.' : 'This light sleeps until the drum hill’s is lit.';
  }

  /** A friend is on this ascent with you: what is now in their hands. */
  private together(): void {
    const me = this.me!,
      dim = me.mates.length ? this.realm!.ascentAt(me.x, me.z)!.dim : -1,
      w = WITH[dim];
    if (!w || this.seen.has('with' + dim) || !this.realm!.open(dim)) return;
    this.seen.add('with' + dim);
    this.speak(w.say);
  }

  /** Coming to a town or an ascent: its name, and how it is climbed. */
  private arrive(): void {
    const me = this.me!,
      r = this.realm!,
      a = r.ascentAt(me.x, me.z),
      town = townAt(me.x, me.z),
      wonder = a || town ? -1 : WONDERS.findIndex((w) => Math.hypot(me.x - w.x, me.z - w.z) < 24),
      { land, much } = countryAt(me.x, me.z),
      name = a ? LORE[a.dim].name : town?.name ?? WONDERS[wonder]?.name ?? (land && much > 0.6 && terrainAt(me.x, me.z) === 'village' ? land.name : '');
    if (name === this.place) return;
    this.place = name;
    this.later = '';
    if (!name) return;
    if (!a && !town) {
      // open country and wonders are announced once a visit
      if (this.seen.has(name)) return;
      this.seen.add(name);
      this.title(wonder < 0 ? 'Open country' : 'A wonder', name);
      if (wonder >= 0 && !r.shines(wonder)) this.say('Climb to its lamp and light it.', 5);
      return;
    }
    this.title(a ? `${a.dim}D · ascent` : 'You have come to', name);
    if (!a) {
      const t = TOWNS.indexOf(town!);
      if (r.visited(t)) return;
      r.visit(t);
      this.save();
      if (!t) return; // (where you begin)
      return this.say('A new city. You can travel here from the map now.', 5);
    }
    if (!r.open(a.dim)) return this.say(this.sealed(a.dim), 5);
    if (!this.seen.has('come' + a.dim) && !r.lit(a.dim)) {
      this.seen.add('come' + a.dim);
      this.speak(LORE[a.dim].come);
    }
    if (r.lit(a.dim) || this.seen.has('how' + a.dim)) return;
    this.seen.add('how' + a.dim);
    this.later = LORE[a.dim].how; // (after Nārada: never two things to read at once)
  }

  /** Something of the story was found, by me or a friend. */
  private found(n: number): void {
    const b = this.journey!.beat,
      p = b && this.journey!.place(n);
    if (!b || !p) return;
    this.view!.burst(p.x, p.y + 1, p.z, 0xfff0d0, 26, 3);
    if (b.act === 'order') this.audio.playTwoTones(NOTES[n], NOTES[n] * 1.5, 1.6, 0.1);
    else this.audio.playLockChime(1 + (n % 4));
    if (b.tells && !b.spots.every((_, i) => this.realm!.hasBit(i))) {
      this.subs.length = this.subT = this.voices.left = 0;
      this.speak(b.tells[n]);
    } else if (b.tells) this.lastWord = b.tells[n];
  }
  private lastWord = '';

  private told(t: Told): void {
    const v = this.view!,
      me = this.me!;
    if (t.kind === 'beat') return this.turned(t.beat, t.last);
    if (t.kind === 'bit') return this.found(t.n);
    if (t.kind === 'cast') return this.cast(t.who, t.power);
    if (t.kind === 'deed') return this.quest(t.deed, t.stage);
    if (t.kind === 'piece') {
      const p = DEEDS[this.realm!.deed]?.spots[t.n];
      if (p) v.burst(p.x, p.y + 0.5, p.z, 0xffffff, 30, 4);
      return this.audio.playLockChime(1 + (t.n % 4));
    }
    if (t.kind === 'lit') {
      const s = this.realm!.ascents[t.dim].summit;
      v.burst(s.x, s.y + 1, s.z, 0xffd070, 90, 7);
      v.warp = 1;
      this.audio.playBreakoutRiser(t.dim);
      rumble(0.8, 400);
      this.speak(LORE[t.dim].lit);
      this.gifts!.picked = t.dim;
      const n = this.realm!.lights;
      this.say(n === 12 ? 'All twelve lights burn. The land is awake.' : `${LORE[t.dim].name} is lit. ${n} of 12. You keep its power: ${GIFTS[t.dim].name} (E, outside the ascents).`, 8);
      this.owed = t.dim;
      this.offering = 3;
      this.vista = n === 12;
      this.save();
      if (t.dim === this.dim && !this.done) {
        this.finish();
      }
    } else if (t.kind === 'quest') {
      const q = QUESTS[t.quest];
      if (t.stage === 1) this.say(`New errand: ${q.name}`, 5);
      if (t.stage === 2) this.say(`All found. Go back to ${FOLK[q.who].name}.`, 5);
      if (t.stage === 3) {
        this.say(`Errand done: ${q.name}`, 5);
        this.audio.playLockChime(3);
        this.save();
      }
    } else if (t.kind === 'late') {
      this.say(`Too late for “${QUESTS[t.quest].name}”. Ask ${FOLK[QUESTS[t.quest].who].name} to try again.`, 6);
      this.audio.playErrorThud();
    } else if (t.kind === 'spot') {
      const q = QUESTS[t.quest];
      this.say(`${q.thing[0].toUpperCase()}${q.thing.slice(1)}: ${q.spots.filter((_, i) => this.realm!.found(t.quest, i)).length} of ${q.spots.length}`);
      if (q.look === 'bell') this.audio.playTwoTones(392, 588, 2.2, 0.09);
      else this.audio.playLockChime(1);
    } else if (t.kind === 'seed') {
      const n = this.realm!.seeds;
      this.say(n % 3 ? `A glowing seed. ${3 - (n % 3)} more and your breath grows longer.` : 'Three seeds. Your breath is longer now.');
      this.audio.playLockChime(2);
      this.save();
    } else if (t.kind === 'wonder') {
      const w = WONDERS[t.n],
        c = CROWNS[t.n],
        n = this.realm!.wonders;
      v.burst(c.x, c.y + 0.9, c.z, 0xffe2a0, 60, 6);
      this.title(`Wonder ${n} of ${WONDERS.length}`, w.name);
      this.say(n === WONDERS.length ? 'Every lamp burns. There is nothing left in this land that has not been looked at properly.' : 'Its lamp is lit. You can travel here from the map now.', 6);
      this.speak(w.said);
      this.audio.playBreakoutRiser(2 + (n % 8));
      this.save();
    } else if (t.kind === 'drum') {
      // the palms land a moment after the key; then each stone answers, a step higher than the last
      const p = this.realm!.ascents[0].rests[t.n],
        near = Math.hypot(p.x - me.x, p.z - me.z) < 60,
        [step] = RHYTHM[t.n];
      this.notes.length = 0;
      if (near) for (let i = -1; i < PER_DRUM; i++) this.notes.push({ at: this.realm!.clock + BLOW + Math.max(0, i) * step, i, x: p.x, y: p.y, z: p.z });
    } else if (t.kind === 'breath') {
      this.say('You breathed together. The next pillars wake.');
      this.audio.playLockChime(2);
    } else this.audio.playPulse({ still: 180, bud: 660, hum: 220 }[t.kind], 0.08, 'sine');
  }

  private fought(d: Fought): void {
    const me = this.me!,
      v = this.view!,
      a = this.audio,
      f = this.fight!.struck,
      at = f ?? me,
      // where the weapon meets it, not the middle of its chest
      far = Math.hypot(me.x - at.x, me.z - at.z) || 1,
      spark = (c: number, n: number, k: number) => v.burst(at.x + ((me.x - at.x) / far) * Math.min(0.45, far), ground(at.x, at.z) + 1.3, at.z + ((me.z - at.z) / far) * Math.min(0.45, far), c, n, k),
      weigh = (freeze: number, shake: number, buzz: number) => {
        this.freeze = freeze;
        v.shake = Math.max(v.shake, shake);
        rumble(buzz, 90 + 120 * buzz);
      };
    switch (d) {
      case 'swing': a.playWhoosh(); break;
      case 'hit': a.playImpact(0.45); spark(0xffb070, 12, 3); weigh(0.05, 0.4, 0.35); break;
      case 'heavy': a.playImpact(0.95); spark(0xffe0a0, 28, 5); weigh(0.1, 1, 0.8); v.punch = 0.6; break;
      case 'clang':
        a.playClang(false);
        spark(0xffffff, 14, 4);
        weigh(0.04, 0.5, 0.4);
        if (this.fight!.struck && this.realm!.camps.warder(this.fight!.struck)) this.say('The bell guards it. Strike the one who rings it, and the guard is gone.', 4);
        else this.say(me.friends.length ? 'A captain guards whoever is in front. One of you hold its eye, the other go round.' : 'A captain guards its front. Dodge (C) through its blow and it is left open.', 4);
        break;
      case 'dodge': a.playWhoosh(); v.burst(me.x, me.y + 0.1, me.z, 0xd8c8a8, 8, 1.6); break;
      case 'perfect':
        a.playClang(true);
        v.burst(me.x, me.y + 1, me.z, 0x8fe0ff, 30, 4);
        this.slow = 0.55;
        v.warp = 0.5;
        this.say('Perfect dodge. It is open: strike!', 1.6);
        break;
      case 'hurt': case 'down':
        if (d === 'down') {
          const c = CAMPS.find((p) => Math.hypot(p.x - me.x, p.z - me.z) < 45);
          this.beaten = this.realm!.camps.foes.some((q) => q.kind === 4 && !q.down && Math.hypot(q.x - me.x, q.z - me.z) < 45) ? 'The champion' : (c?.name ?? 'The doubts');
        }
        a.playImpact(0.8);
        weigh(0.08, 1.2, 0.9);
        el('world-hurt').classList.add('on');
        requestAnimationFrame(() => requestAnimationFrame(() => el('world-hurt').classList.remove('on')));
        break;
      case 'returned': a.playClang(true); spark(0xff76ce, 26, 5); weigh(0.06, 0.6, 0.6); v.punch = 0.5; this.say('Struck back!', 1.4); break;
      case 'turned': a.playClang(true); v.burst(me.x, me.y + 1, me.z, 0xc07aff, 24, 4); break;
      case 'up': a.playLockChime(2); v.burst(me.x, me.y + 0.8, me.z, 0xc8ff8a, 24); this.say('Up again.', 2); break;
      case 'wake': v.snap(); v.warp = 0.8; this.speak('Nārada: You lay down in the wrong place. I moved you. The doubts are still there, and so are you.'); this.say(`${this.beaten || 'The doubts'} beat you this time. You wake at a safe place, with every heart.`, 6);
    }
  }
  private battle(kind: 'felled' | 'camp', id: number): void {
    const v = this.view!,
      p = kind === 'camp' ? CAMPS[id] : this.realm!.camps.foes[id];
    v.burst(p.x, ground(p.x, p.z) + 1, p.z, kind === 'camp' ? 0xffd98a : 0xc86aff, kind === 'camp' ? 80 : 30, kind === 'camp' ? 7 : 3.5);
    if (kind === 'felled') return;
    this.fight!.hp = this.fight!.most;
    this.audio.playBreakoutRiser(4);
    this.slow = 0.7;
    v.punch = 1;
    this.say(`${CAMPS[id].name} is sent home. You carry one more heart.`, 6);
    this.save();
  }

  private happened(d: Did): void {
    const me = this.me!,
      v = this.view!,
      a = this.audio,
      puff = (c: number, n: number, k = 2) => v.burst(me.x, me.y + 0.1, me.z, c, n, k),
      foot = this.footing();
    switch (d) {
      case 'jump': case 'leap': case 'glide': a.playWhoosh(); break;
      case 'land': a.playFootstep(foot, 0.7); puff(0xd8c8a8, 5, 1.2); break;
      case 'thud': {
        const rolled = this.fight!.tuck();
        a.playImpact(rolled ? 0.35 : 0.6);
        puff(0xd8c8a8, 18);
        v.shake = rolled ? 0.3 : 0.8;
        rumble(rolled ? 0.3 : 0.6, 150);
        break;
      }
      case 'splash': a.playWhoosh(); puff(0xc8f0ff, 24); break;
      case 'grab': case 'top': a.playFootstep('stone', 0.4); break;
      case 'tired': this.say('Out of breath. Rest on your feet a moment.'); a.playErrorThud(); break;
      case 'thrown': this.say('The shiver threw you off. Jump as the gold reaches you.', 4); a.playImpact(0.9); v.shake = 1; rumble(0.9, 200); break;
      case 'sheet': case 'paint': case 'fold': case 'flip': v.warp = 0.55; a.playPulse(d === 'fold' ? 330 : 440, 0.1, 'triangle'); puff(0xb8d8ff, 18); break;
      case 'small': case 'grown': a.playPulse(d === 'small' ? 880 : 300, 0.09, 'sine'); puff(0xffc8e0, 20); break;
      case 'stone': {
        a.playImpact(0.35);
        const mine = this.realm!.stones[this.slot],
          s = mine[mine.length - 1];
        if (plates.some((p) => p.x === s.x && p.z === s.z && Math.abs(p.y - s.y0) < 0.2)) a.playLockChime(2);
        break;
      }
      case 'mount': a.playFootstep(foot, 1); break;
      case 'bike':
        a.playImpact(0.5);
        puff(0xffffff, 26, 4);
        v.punch = 0.4;
        if (!this.seen.has('bike')) {
          this.seen.add('bike');
          this.say(this.touching ? 'Tap Jump to hop. Tap it again in the air, and it flies.' : 'Space hops. Space again in the air, and it flies.', 6);
        }
        break;
      case 'rush': this.lesson('wall', 'Ride at a wall, and you ride up it.', 'Ride at a wall, and you ride up it.'); a.playWhoosh(); a.playImpact(0.5); v.punch = 0.7; rumble(0.7, 200); break;
      case 'behind': a.playFootstep(foot, 1); this.say('Your hands are free: strike or shoot. Jump or F to get off.', 5); break;
      case 'fly': this.lesson('fly', 'You go where you look. Space rises, C comes down.', 'You go where you look. Rise climbs, Come down sinks.'); a.playWhoosh(); puff(0x9ad8ff, 24, 4); v.punch = 0.5; break;
      case 'wheel': a.playFootstep('stone', 1); break;
      case 'mist':
        if (this.note <= 0) {
          this.say('You walked straight on. You are walking out again.', 4);
          a.playPulse(147, 0.1, 'sine');
          v.warp = 0.6;
        }
        break;
      case 'barred':
        if (this.note <= 0) this.say('This light wants your own hands and feet first. Once it burns, fly here all you like.', 4);
        break;
      case 'rest': if (this.note <= 0) this.say('Resting place. Q brings you back here if you fall.'); // (never over how the hill works)
        a.playPulse(560, 0.05, 'sine'); break;
      case 'back': v.warp = 0.7; v.snap(); a.playWhoosh(); break;
      case 'no': this.refuse(); a.playErrorThud();
    }
  }
  /** One thing about the motorbike, the first time it can be done. */
  private lesson(id: string, keys: string, touch: string): void {
    if (this.note > 0 || this.seen.has('bike:' + id)) return;
    this.seen.add('bike:' + id);
    this.say(this.touching ? touch : keys, 5);
  }
  /** Why nothing happened. */
  private refuse(): void {
    const a = this.realm!.ascentAt(this.me!.x, this.me!.z);
    if (!a) return this.say('No resting place here.');
    if (!this.realm!.open(a.dim)) return this.say(this.sealed(a.dim));
    if (this.me!.mode === 'ride') return this.say('Get down first (F).');
    const w = this.me!.mates.length ? WITH[a.dim]?.no : '';
    if (w && !(a.dim === 7 && this.me!.foldTo(this.view!.look) < 0)) return this.say(w);
    this.say(
      { 0: 'Stand on a drum to strike it.', 2: 'Stand close against the painted wall.', 5: 'The wheel needs a moment before it can be stilled again.', 6: 'Stand by a bud to turn it.', 7: 'Stand on a crease and look at another of the same colour.', 8: 'There is no room for a stone there.', 9: 'Down only turns inside the falls.', 10: 'No room to grow in here.' }[a.dim] ?? 'No power is lent here.'
    );
  }

  /** The place's own sound. Where you are is looked up four times a second; a fight or a voice is heard at once. */
  private listen(dt: number): void {
    const at = this.gifts!.spirit ?? this.me!,
      me = this.me!,
      r = this.realm!;
    if (!this.scape || (this.scapeT -= dt) <= 0) {
      this.scapeT = 0.25;
      this.scape = scapeAt(at.x, at.y, at.z, (r.clock / DAY) % 1, Math.hypot(me.speed, me.vy), r.woken);
    }
    this.scape.fight = this.fight!.hunted && !this.fight!.down ? 1 : 0;
    this.scape.hush = this.subT > 0 || this.voices.left > 0;
    this.audio.setScape(this.scape);
  }
  private footing(): Footing {
    const me = this.me!,
      land = terrainAt(me.x, me.z);
    return me.on ? (['leaf', 'wood'].includes(me.on.look) ? 'wood' : 'stone') : land === 'desert' ? 'sand' : land === 'snow' ? 'snow' : 'grass';
  }
  private steps(dt: number): void {
    const me = this.me!;
    if (!me.grounded || me.speed < 1) return;
    this.stepT += dt * me.speed;
    if (this.stepT < (me.mode === 'ride' ? 3.4 : 2.1)) return;
    this.stepT = 0;
    this.audio.playFootstep(this.footing(), me.mode === 'ride' ? 0.5 : 0.2);
    if (me.speed > 8.5) this.view!.burst(me.x, me.y + 0.05, me.z, terrainAt(me.x, me.z) === 'snow' ? 0xffffff : 0xcab48c, 3, 1);
  }

  // ── on the glass ───────────────────────────────────────────────────────
  private hud(dt: number): void {
    const me = this.me!,
      // out of the body, ways are measured from the light, as the arrow points
      eye = this.gifts!.spirit ?? me,
      r = this.realm!,
      a = r.ascentAt(me.x, me.z),
      low = me.stamina < me.most - 0.05,
      bar = el('world-breath');
    bar.classList.toggle('on', low);
    bar.classList.toggle('tired', me.tired);
    (bar.firstElementChild as HTMLElement).style.width = `${(100 * me.stamina) / me.most}%`;
    bar.style.width = `${90 + (me.most - 8) * 9}px`;
    this.text('world-lights', `✦ ${r.lights} of 12 lights · ${r.seeds} ${r.seeds === 1 ? 'seed' : 'seeds'}`);
    el('world').classList.toggle('filming', !!this.film);
    const waiting = this.journey!.waiting;
    if (!waiting && this.waited) this.speak(STIRS[BEATS[r.beat].chapter]);
    this.waited = waiting;
    // One thing to do: the ascent underfoot, else an errand, else the nearest open light.
    let goal = '',
      beside = '',
      to: { x: number; z: number; y?: number } | null = null;
    const deed = DEEDS[r.deed];
    const camp = CAMPS.findIndex((c, i) => Math.hypot(c.x - me.x, c.z - me.z) < 32 && !r.camps.cleared(i));
    const busy = QUESTS.findIndex((_, q) => r.questStage(q) === 2 || (r.questStage(q) === 1 && r.questLeft(q) > 0));
    if (deed) {
      const got = deed.spots.filter((_, i) => r.hasPiece(i)).length;
      goal = deed.kind === 'champion' || deed.kind === 'chase' ? deed.name : `${deed.name}: ${got} of ${deed.spots.length}`;
      // (a hidden thing is found by listening, and a riddle by thinking: for those only the place of the quest)
      const vein = deed.kind === 'chase' ? deerAt(deed, r.deedTime) : deed.spots[this.deed!.next()];
      to = deed.kind === 'relics' || deed.kind === 'riddle' || !vein ? deed : vein;
      if (deed.limit) goal += ` · ${clock(Math.max(0, deed.limit - r.deedTime))}`;
      if (deed.kind === 'song' && this.deed!.heard > 0) goal += ` · it listens… ${Math.round(this.deed!.heard * 100)}%`;
      if (deed.kind === 'relics') {
        const s = deed.spots[this.deed!.next()],
          d = s ? Math.hypot(s.x - me.x, s.z - me.z) : 99;
        goal += d < 8 ? ' · right here' : d < 22 ? ' · a strong hum' : ' · a faint hum';
        this.waiting += dt;
        if (this.waiting > Math.max(0.3, d / 24)) {
          this.waiting = 0;
          this.audio.playPulse(150 + 200 * Math.max(0, 1 - d / 60), 0.05, 'sine');
        }
      }
      const q = this.deed!.question();
      if (q && Math.hypot(deed.x - me.x, deed.z - me.z) < 16 && !this.deed!.sulking) this.say(`${q.ask}  Red: ${q.answers[0]}.  Blue: ${q.answers[1]}.  Gold: ${q.answers[2]}.`, 0.3);
      // walked off: let it go
      if (Math.hypot(deed.x - me.x, deed.z - me.z) > 190 && !me.friends.length) r.dropDeed();
    } else if (this.track >= 0 && !r.deedDone(this.track)) {
      const d = DEEDS[this.track];
      to = d;
      goal = `“${d.name}”, ${Math.round(Math.hypot(d.x - eye.x, d.z - eye.z) / 5) * 5} m ${this.compass(d.x - eye.x, d.z - eye.z)}`;
    } else if (busy >= 0) {
      const q = QUESTS[busy],
        left = r.questLeft(busy),
        rest = q.spots.filter((_, i) => !r.found(busy, i)).sort((p, o) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(o.x - me.x, o.z - me.z));
      to = r.questStage(busy) === 2 ? FOLK[q.who] : q.hidden ? null : rest[0];
      goal = r.questStage(busy) === 2 ? `Return to ${FOLK[q.who].name}.` : `${q.name}: ${q.spots.filter((_, i) => r.found(busy, i)).length} of ${q.spots.length}`;
      if (left < 1e6 && r.questStage(busy) === 1) goal += ` · ${clock(left)}`;
      if (q.hidden && r.questStage(busy) === 1) {
        const d = Math.min(...q.spots.map((p, i) => (r.found(busy, i) ? 1e9 : Math.hypot(p.x - me.x, p.z - me.z))));
        goal += d < 8 ? ' · a loud hum, right here' : d < 25 ? ' · a strong hum' : d < 60 ? ' · a faint hum' : ' · only wind';
        this.waiting += dt;
        if (d < 60 && this.waiting > Math.max(0.35, d / 22)) {
          this.waiting = 0;
          this.audio.playPulse(150 + 200 * (1 - d / 60), 0.06, 'sine');
        }
      }
    } else if (camp >= 0) (to = CAMPS[camp]), (goal = `${CAMPS[camp].name}: ${r.camps.foes.filter((f) => f.camp === camp && !f.down).length} left`);
    else if (a && !r.lit(a.dim) && r.open(a.dim)) {
      // the way up goes by the resting places
      to = a.summit;
      for (const q of a.rests) if (q.y > me.y + 0.3 && q.y < (to.y ?? 0)) to = q;
      goal = 'Reach the light at the top.';
    }
    else {
      let best = -1,
        d0 = 1e9;
      for (let d = 0; d < 12; d++) {
        const far = Math.hypot(ASCENT_SITES[d].x - eye.x, ASCENT_SITES[d].z - eye.z);
        if (!r.lit(d) && r.open(d) && far < d0) (best = d), (d0 = far);
      }
      const part = this.journey!.beat;
      // First whoever wants a word; then the first light; from there the story leads. The other is named below it.
      const led = !!part && (!r.beat || r.lights > 0 || best < 0),
        light = best < 0 ? '' : `${LORE[best].name}, ${Math.round(d0 / 5) * 5} m ${this.compass(ASCENT_SITES[best].x - eye.x, ASCENT_SITES[best].z - eye.z)}`;
      to = !led ? (ASCENT_SITES[best] ?? null) : this.journey!.mark;
      goal = led ? this.thread() : light || 'Every light burns. Wander where you like.';
      beside = led ? (light && `Nearest light: ${light}`) || ' ' : '';
    }
    // The first of each kind to come after you, once: what it does, and what to do.
    if (this.note <= 0) for (const f of r.camps.foes) {
      if (f.down || f.at !== me.slot || !MEET[f.kind] || this.seen.has('foe' + f.kind)) continue;
      this.seen.add('foe' + f.kind);
      this.say(MEET[f.kind]!, 6);
      break;
    }
    if (!this.seen.has('sweep') && r.camps.foes.some((f) => f.at === me.slot && f.state === 'wind' && r.camps.shape(f) === 'sweep')) {
      this.seen.add('sweep');
      this.say('An arc on the ground is a wide cut. A step aside is not enough: step back, or dodge (C) through it.', 6);
    }
    const boss = r.camps.foes.find((f) => f.kind === 4 && !f.down && Math.hypot(f.x - me.x, f.z - me.z) < 45);
    el('world-boss').classList.toggle('hidden', !boss);
    if (boss) {
      this.text('world-boss-name', deed?.kind === 'champion' ? deed.name : this.clash ? this.journey!.beat!.goal.replace('.', '') : 'Saṃśaya’s champion');
      el('world-boss-left').style.width = `${(100 * r.camps.hp(boss)) / STAMINA_OF[4]}%`;
    }
    // In a fight nothing hangs over your head or asks for you elsewhere.
    const fighting = this.fight!.hunted || this.fight!.down > 0 || r.camps.foes.some((f) => !f.down && f.at >= 0 && Math.hypot(f.x - me.x, f.z - me.z) < 16);
    this.bound = to && !fighting ? { x: to.x, y: to.y ?? ground(to.x, to.z), z: to.z } : null;
    // What friends must do for each other here comes before anything else, lit or not, until you stand by its light.
    const shared = a && me.mates.length && r.open(a.dim) && !(r.lit(a.dim) && me.y > a.summit.y - 3) ? WITH[a.dim] : undefined;
    this.text('world-goal', shared?.goal ?? goal);
    // Told aloud when it changes, and not at every ten metres of the way.
    const plain = (shared?.goal ?? goal).replace(/[,.·:]? *\d.*$/, '');
    if (plain !== this.announced) el('world-said').textContent = this.announced = plain;
    this.text('world-story', a || fighting ? '' : (beside || this.thread()).trim());
    this.chapter();
    const out = this.gifts!.spirit,
      who = out ? -1 : this.beside(),
      spot = this.journey!.near,
      part = this.journey!.beat,
      steed = me.mode === 'walk' ? me.steedNear(me.taken) : -1,
      lore = a && r.open(a.dim) ? LORE[a.dim] : null,
      ready = this.gifts!.ready,
      stone = this.deed!.near(),
      lent = lore && me.lent(this.view!.look) ? (me.mates.length && WITH[a!.dim]?.power) || lore.power : '',
      power = out ? `Back to your body · ${Math.ceil(out.left)}` : spot >= 0 ? (part!.words?.[spot] ?? (part!.act === 'align' ? 'Turn the ring' : 'Wake the bird')) : stone >= 0 ? `Begin “${DEEDS[stone].name}”` : ready >= 0 ? GIFTS[ready].name + (this.gifts!.rest[ready] >= 1 ? ` · ${Math.ceil(this.gifts!.rest[ready])}` : '') : lent;
    // Who can be spoken to says so over their own head.
    const p = FOLK[who],
      over = p && !this.film ? this.view!.onGlass(p.x, ground(p.x, p.z) + (p.tall ?? 1.66) + 0.5, p.z) : null,
      ask = el('world-ask');
    ask.classList.toggle('hidden', !over);
    if (over) {
      this.text('world-ask-word', `Talk to ${p.name.split(',')[0]}`);
      ask.style.transform = `translate(-50%,-100%) translate(${over.x.toFixed(1)}px,${over.y.toFixed(1)}px)`;
    }
    this.text('world-power', who >= 0 ? `Talk to ${p.name}` : power);
    el('world-power').parentElement!.classList.toggle('hidden', !!over || (who < 0 && !power));
    el('world-next').classList.toggle('hidden', ready < 0 || !!out || GIFTS.filter((_, i) => this.gifts!.has(i)).length < 2);
    this.text('world-bike', me.mode === 'ride' && me.steed >= BIKE ? 'Get off' : 'Motorbike');
    this.text('world-tune', this.playing ? 'Stop playing' : `Play ${TUNES[this.tune].name}`);
    const own = me.mode === 'ride' && me.steed >= BIKE,
      lift = this.lift() >= 0;
    el('world-horn').classList.toggle('hidden', !own);
    this.text('world-ride', me.mode === 'ride' ? 'Get down' : lift ? 'Ride behind your friend' : steed >= 0 ? `Ride ${RIDES[steed].name}` : '');
    el('world-ride').parentElement!.classList.toggle('hidden', me.mode !== 'ride' && steed < 0 && !lift);
    el('world-back').classList.toggle('hidden', !a || me.rest?.[0] !== a.dim);
    this.text('world-leap', me.fly || out ? 'Rise' : me.mode === 'ride' && me.steed >= BIKE && !me.grounded ? 'Fly' : me.mode === 'climb' ? 'Leap up' : me.mode === 'air' ? 'Glide' : me.mode === 'glide' ? 'Fold wings' : 'Jump');
    el('world-drop').classList.toggle('hidden', me.mode !== 'climb' && me.mode !== 'glide' && !me.fly && !own && !out && camp < 0 && deed?.kind !== 'champion' && !this.clash);
    this.text('world-drop-word', me.mode === 'climb' || me.mode === 'glide' ? 'Let go' : me.fly || out ? 'Come down' : own ? (me.hold ? 'Let go' : 'Slide') : me.pillion ? 'Get off' : 'Dodge');
    el('world-strike').classList.toggle('hidden', camp < 0 && deed?.kind !== 'champion' && deed?.kind !== 'targets' && !this.clash && !own);
    this.text('world-strike-word', own ? 'Spin' : 'Strike');
    const fight = this.fight!;
    el('world-aim').classList.toggle('hidden', !!out || own || (el('world-strike').classList.contains('hidden') && !fight.with.flies));
    el('world-wheel').classList.toggle('hidden', fight.belt.length < 2);
    for (let i = 0; i < BELT; i++) {
      const b = (el('world-belt').children[i] ?? el('world-belt').appendChild(this.strap(i))) as HTMLButtonElement,
        arm = fight.belt[i],
        name = ARMS[arm]?.name ?? 'empty';
      if (b.dataset.arm !== name) {
        b.dataset.arm = b.lastChild!.textContent = name;
        b.querySelector('svg')?.remove();
        if (arm !== undefined) b.lastChild!.before(armIcon(ARMS[arm].family));
        b.hidden = arm === undefined;
        b.style.setProperty('--hue', arm === undefined ? '#555' : '#' + lightOf(ARMS[arm].dim).toString(16).padStart(6, '0'));
      }
      b.classList.toggle('held', arm === fight.arm);
    }
    this.text('world-hearts', '♥'.repeat(fight.hp) + '♡'.repeat(Math.max(0, fight.most - fight.hp)));
    el('world-hearts').classList.toggle('on', camp >= 0 || this.clash || deed?.kind === 'champion' || fight.hp < fight.most);
    el('world-hurt').classList.toggle('low', fight.down > 0 || fight.hp === 1);
    if (fight.down) this.say(me.friends.length ? (fight.lift ? `Your friend is lifting you up… ${Math.round(fight.lift * 100)}%` : 'You are down. A friend standing by you can lift you up.') : 'You are down.', 0.3);
    else if (me.friends.some((f) => f.down)) this.say('A friend is down. Stand by them to lift them up.', 0.3);
    this.tidy(own, dt);
    const tense = fight.hunted;
    if (tense !== this.tense) this.audio.setTensionModulation((this.tense = tense) ? 1 : 0);
    this.map?.more();
    if ((this.mapT -= dt) <= 0) {
      this.mapT = 0.1;
      this.chart();
    }
  }
  /** Of everything that can be pressed, at most four hints: what is at hand first, then what you have not used yet. */
  private tidy(own: boolean, dt: number): void {
    const me = this.me!;
    if (this.novice) {
      this.walked += me.mode === 'walk' ? me.speed * dt : 0;
      this.novice = this.walked < 9 || this.turnedBy < 260;
    }
    el('world-walk').classList.toggle('hidden', !this.novice || this.touching);
    if (own && me.grounded && me.speed > 16) this.lesson('slide', 'Hold C in a bend to slide. Let go for a rush.', 'Hold Slide in a bend. Let go for a rush.');
    let left = this.touching ? 5 : 4;
    for (const [id, basic] of this.touching ? THUMB : HANDS) {
      const b = (this.keys[id] ??= document.querySelector<HTMLElement>(`#world .exp-keys ${id}`)!);
      // (a basic one goes once you know it; on a phone it stays, under More)
      const known = basic && (this.touching || this.novice || b.classList.contains('learned') || (own && id === BIKE_KEY));
      const show = !b.classList.contains('hidden') && !known && left > 0;
      if (show) left--;
      b.classList.toggle('spare', !show);
    }
  }
  private keys: Record<string, HTMLElement> = {};
  /** For the pause menu: what to do now, and how the hill underfoot is climbed. */
  status(): { goal: string; how: string } {
    const a = this.realm && this.me ? this.realm.ascentAt(this.me.x, this.me.z) : null,
      how = a && this.realm!.open(a.dim) ? LORE[a.dim].how : '';
    return { goal: el('world-goal').textContent ?? '', how: this.touching ? forTouch(how) : how };
  }
  /** From the pause menu. */
  show(what: 'map' | 'bag'): void {
    if (what === 'map') this.bigMap(true);
    else this.openBag(true);
  }
  private strap(i: number): HTMLButtonElement {
    const b = document.createElement('button');
    b.append(Object.assign(document.createElement('kbd'), { textContent: String(i + 1) }), document.createElement('span'));
    b.onclick = () => this.unsheathe(i);
    return b;
  }
  private tense = false;
  private waited = 0;
  private shown = new Map<string, string>();
  private text(id: string, v: string): void {
    if (this.shown.get(id) === v) return;
    this.shown.set(id, v);
    el(id).textContent = this.touching ? forTouch(v) : v;
  }
  private compass(dx: number, dz: number): string {
    return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8];
  }

  private bigMap(on: boolean): void {
    this.big = on;
    this.pick = -1;
    this.hover = -1;
    this.text('world-tip', this.touching ? 'Tap a golden light, a city you have seen or a wonder you have lit to travel there.' : 'Click a golden light, a city you have seen or a wonder you have lit to travel there. Or choose with the arrow keys.');
    if (on) this.legend();
    el('world').classList.toggle('mapping', on);
    this.mapT = 0;
    if (on && document.pointerLockElement) document.exitPointerLock();
  }
  /** What each shape on the map is. Drawn once, by the same hand as the map. */
  private legend(): void {
    const box = el('world-legend');
    if (box.childElementCount) return;
    for (const [mark, hue, says] of LEGEND) {
      const row = document.createElement('li'),
        c = document.createElement('canvas'),
        g = c.getContext('2d')!;
      c.width = c.height = 44;
      trace(g, mark, 22, 22, 11);
      g.fillStyle = hue;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#08131f';
      g.stroke();
      row.append(c, says);
      box.append(row);
    }
  }
  private hover = -1;
  private chart(): void {
    const c = el('world-chart') as HTMLCanvasElement,
      size = this.big ? 900 : 200,
      me = this.me!,
      // out of the body, the map goes with the light
      at = this.gifts!.spirit ?? me,
      r = this.realm!;
    if (c.width !== size) c.width = c.height = size;
    const g = c.getContext('2d')!,
      // the small one is 170 m across and follows you; the big one is everything
      k = size / (this.big ? mapSpan : 170),
      ox = this.big ? 0 : at.x,
      oz = this.big ? 0 : at.z,
      X = (x: number) => size / 2 + (x - ox) * k,
      Z = (z: number) => size / 2 + (z - oz) * k,
      edge = size / 2 - 9,
      names: Label[] = [],
      // on a phone the same map is shown small: everything on it is drawn larger to match
      zoom = this.big ? Math.max(1, Math.min(2.2, (13 / 15) * (size / (c.clientWidth || size)))) : 1,
      tall = 15 * zoom;
    if (this.big) g.font = `600 ${tall}px ${(this.type ||= getComputedStyle(c).fontFamily)}`;
    this.map ??= paintMap(640);
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 1, 0, 7);
    g.clip();
    g.fillStyle = '#0c2b3a';
    g.fillRect(0, 0, size, size);
    g.drawImage(this.map.canvas, X(-mapSpan / 2), Z(-mapSpan / 2), mapSpan * k, mapSpan * k);
    g.restore();
    const over = r.beat >= BEATS.length;
    if (r.veiled || over) {
      // the place the crayon slides off; and, once all is told, the next one
      const hole = over ? TOWNS[0] : MIST,
        x = X(hole.x),
        z = Z(hole.z),
        rad = (hole.r + 14) * k,
        blot = g.createRadialGradient(x, z, rad * 0.62, x, z, rad);
      blot.addColorStop(0, '#efe6d2');
      blot.addColorStop(1, '#efe6d200');
      g.save();
      g.beginPath();
      g.arc(size / 2, size / 2, size / 2 - 1, 0, 7);
      g.clip();
      g.fillStyle = blot;
      g.fillRect(x - rad, z - rad, rad * 2, rad * 2);
      g.restore();
    }
    const dot = (x: number, z: number, hue: string, rad: number, label = '', stay = false, mark: Mark = 'disc', rank = 3) => {
      rad *= Math.sqrt(zoom);
      let px = X(x) - size / 2,
        pz = Z(z) - size / 2;
      const d = Math.hypot(px, pz);
      if (d > edge) {
        if (!stay) return;
        px *= edge / d;
        pz *= edge / d;
      }
      trace(g, mark, size / 2 + px, size / 2 + pz, rad);
      g.fillStyle = hue;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#08131f';
      g.stroke();
      if (label && this.big) names.push({ text: label, x: size / 2 + px, y: size / 2 + pz, gap: rad + 4, wide: g.measureText(label).width, rank });
    };
    const asked = (i: number, or: number) => (i === this.pick || i === this.hover ? 0 : or);
    for (let d = 0; d < 12; d++) {
      const s = ASCENT_SITES[d];
      dot(s.x, s.z, r.lit(d) ? '#ffc65c' : r.open(d) ? '#6fdcff' : '#5a6474', this.big ? 10 : 5, `${d}D ${LORE[d].name}`, r.open(d) && !r.lit(d), 'gem', asked(d, r.open(d) ? 2 : 5));
    }
    TOWNS.forEach((s, t) => (t < 7 || !r.veiled) && dot(s.x, s.z, r.visited(t) ? '#fff6df' : '#8a8f98', this.big ? 9 : 5, s.name.split(',')[0], false, 'home', asked(12 + t, r.visited(t) ? 3 : 4)));
    WONDERS.forEach((w, i) => (r.shines(i) || Math.hypot(w.x - me.x, w.z - me.z) < 130) && dot(w.x, w.z, r.shines(i) ? '#ffe2a0' : '#a8b4c0', this.big ? 7 : 4, w.name, false, 'star', asked(12 + TOWNS.length + i, 6)));
    const b = this.journey!.beat;
    if (b) {
      // the story's next step, in white
      const p = this.journey!.mark ?? TOWNS[CHAPTERS[b.chapter].town];
      dot(p.x, p.z, '#ffffff', this.big ? 7 : 5, 'Your story', true, 'disc', 1);
      g.beginPath();
      if (this.big) g.arc(X(p.x), Z(p.z), 14, 0, 7);
      g.lineWidth = 2;
      g.strokeStyle = '#ffffff';
      g.stroke();
    }
    if (this.big && this.pick >= 0) {
      const s = this.stop(this.pick);
      g.beginPath();
      g.arc(X(s.x), Z(s.z), 18, 0, 7);
      g.lineWidth = 4;
      g.strokeStyle = '#fff6df';
      g.stroke();
    }
    QUESTS.forEach((q, n) => {
      const stage = r.questStage(n);
      if (stage === 0 || stage === 2) dot(FOLK[q.who].x, FOLK[q.who].z, stage ? '#8aff9a' : '#ffe08a', this.big ? 7 : 4, stage ? `Return: ${q.name}` : '', stage === 2, 'disc', 1);
      if (stage === 1 && !q.hidden && r.questLeft(n) > 0) q.spots.forEach((p, i) => !r.found(n, i) && dot(p.x, p.z, '#ff9a5a', this.big ? 6 : 4, '', true));
    });
    CAMPS.forEach((c, i) => !r.camps.cleared(i) && dot(c.x, c.z, '#ff5a4a', this.big ? 7 : 5, '', false, 'tent'));
    DEEDS.forEach((d, i) => !r.deedDone(i) && r.open(d.dim) && (i === this.track || i === r.deed || this.big) && dot(d.x, d.z, i === this.track || i === r.deed ? '#ffffff' : '#c89aff', this.big ? (i === this.track ? 9 : 4) : 6, i === this.track || i === r.deed ? d.name : '', i === this.track || i === r.deed, 'spike', 1));
    if (r.deed >= 0) DEEDS[r.deed].spots.forEach((s, i) => !r.hasPiece(i) && DEEDS[r.deed].kind !== 'relics' && dot(s.x, s.z, i === this.deed!.next() ? '#ffffff' : '#c89aff', this.big ? 5 : 4));
    me.steeds.forEach((s) => dot(s.x, s.z, '#c89a68', this.big ? 5 : 3, '', false, 'hoof'));
    this.figures.forEach((f, i) => f && i !== this.slot && dot(f.x, f.z, PLAYER_COLORS[i], this.big ? 8 : 5, 'Friend', true, 'disc', 1));
    this.figures.forEach((f, i) => f?.spirit && i !== this.slot && dot(f.spirit.x, f.spirit.z, '#ffffff', this.big ? 6 : 4));
    if (at !== me) dot(me.x, me.z, PLAYER_COLORS[this.slot] ?? '#fff', this.big ? 8 : 5, 'Your body', true, 'disc', 1);
    if (this.big) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 4 * zoom;
      g.strokeStyle = '#08131fe0';
      g.fillStyle = '#fff6df';
      for (const n of placeLabels(names, tall * 1.15, size)) {
        g.strokeText(n.text, n.x, n.y);
        g.fillText(n.text, n.x, n.y);
      }
    }
    // you, pointing where you look
    g.save();
    g.translate(X(at.x), Z(at.z));
    g.rotate(-this.view!.yaw);
    g.beginPath();
    const u = this.big ? 11 : 7;
    g.moveTo(0, -u);
    g.lineTo(u * 0.7, u * 0.8);
    g.lineTo(0, u * 0.35);
    g.lineTo(-u * 0.7, u * 0.8);
    g.fillStyle = PLAYER_COLORS[this.slot] ?? '#fff';
    g.fill();
    g.strokeStyle = '#08131f';
    g.stroke();
    g.restore();
  }
  /** On the big map, a lit light is a way back to it. */
  private travel(e: MouseEvent): void {
    const i = this.under(e);
    if (i >= 0) this.travelTo(i);
  }
  /** Pointing at a place says its name. */
  private hovered(e: MouseEvent): void {
    const i = this.under(e);
    if (i === this.hover) return;
    this.hover = i;
    this.mapT = 0;
  }
  private type = '';
  /** The place on the big map under the pointer, or −1. */
  private under(e: MouseEvent): number {
    if (!this.big || !this.realm) return -1;
    const box = el('world-chart').getBoundingClientRect(),
      x = ((e.clientX - box.left) / box.width - 0.5) * mapSpan,
      z = ((e.clientY - box.top) / box.height - 0.5) * mapSpan,
      far = (i: number) => Math.hypot(this.stop(i).x - x, this.stop(i).z - z),
      d = Array.from({ length: 12 + TOWNS.length + WONDERS.length }, (_, i) => i).filter((i) => i !== 19 || !this.realm!.veiled).sort((a, b) => far(a) - far(b))[0];
    return far(d) < 32 ? d : -1;
  }
  /** Where one can travel: 0–11 the ascents, then the towns. */
  private stop(i: number): { x: number; z: number; name: string; known: boolean } {
    const t = TOWNS[i - 12],
      w = WONDERS[i - 12 - TOWNS.length];
    if (w) return { x: w.x, z: w.z, name: w.name, known: this.realm!.shines(i - 12 - TOWNS.length) };
    return t ? { x: t.x, z: t.z, name: t.name.split(',')[0], known: this.realm!.visited(i - 12) } : { ...ASCENT_SITES[i], name: LORE[i].name, known: this.realm!.lit(i) };
  }
  /** Without a mouse: the arrows go to the nearest known place that way, jump travels to it. */
  private choose(jp: Set<string>): void {
    const dx = +(jp.has('KeyD') || jp.has('ArrowRight')) - +(jp.has('KeyA') || jp.has('ArrowLeft')),
      dz = +(jp.has('KeyS') || jp.has('ArrowDown')) - +(jp.has('KeyW') || jp.has('ArrowUp')),
      lit = Array.from({ length: 12 + TOWNS.length + WONDERS.length }, (_, i) => i).filter((i) => this.stop(i).known);
    const n = dx || dz ? towards(lit.map((i) => this.stop(i)), this.pick < 0 ? this.me! : this.stop(this.pick), dx, dz) : -1;
    if (n >= 0) {
      this.pick = lit[n];
      this.text('world-tip', `Travel to ${this.stop(this.pick).name}? Space goes.`);
      this.mapT = 0;
    }
    if (this.pick >= 0 && (jp.has('Space') || jp.has('Enter'))) this.travelTo(this.pick);
  }
  private travelTo(d: number): void {
    const to = this.stop(d);
    if (!to.known) return this.text('world-tip', d < 12 ? `${to.name} must be lit before you can travel there.` : `Go to ${to.name} once, and you can travel there afterwards.`);
    if (d < 12) {
      this.goTo(d);
      this.face(d);
    } else {
      const at = d < 12 + TOWNS.length ? arrival(d - 12) : { x: to.x, z: to.z + 18 };
      if (this.me!.mode === 'ride') this.me!.dismount();
      this.me!.put(at.x, ground(at.x, at.z), at.z);
      this.view!.snap(Math.PI);
    }
    this.bigMap(false);
    this.view!.warp = 1;
    this.audio.playWhoosh();
  }
}
