import { Circuit, COURSE, MADE_LIMIT, RallyBoard, SPLINES, gateDirection } from '../core/world/Circuit';
import { CHAIN, rallyGear } from '../core/world/Rally';
import type { WebGLRenderer } from 'three';
import type { AudioHooks, Footing, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { scapeAt, type Scape } from '../core/world/Soundscape';
import { rumble } from '../core/PadInput';
import { getBrowserStorage } from '../core/ProgressStore';
import { Explorer, MODES, borne, reaches, still, type Did, type Friend, type Wish } from '../core/world/Explorer';
import { MARKS, Realm, folkNear, type Told } from '../core/world/Realm';
import { BEAMS } from '../core/world/Cities';
import { BANYAN, BanyanRun, BanyanTimes } from '../core/world/BanyanRun';
import { BLOW, PER_DRUM, RHYTHM, LORE, STONES, WITH, plates } from '../core/world/Ascents';
import { WONDERS, countryAt, crownOf } from '../core/world/Countries';
import { PAPERS, drawPaper, type Paper } from './Paper';
import { ASCENT_SITES, SEA, TOWNS, WORLD_R, coast, ground, terrainAt, townAt } from '../core/world/Land';
import { CAMPS, wyrmOf, type Foe, type Rank, type Target } from '../core/world/Camps';
import { BOUNTY, GOODS, HEARTHS, Larder, STALLS, stallAt } from '../core/world/Larder';
import { SORTS, type Hunter } from '../core/world/Quarry';
import { INSIGHT, LEAST, Surya } from '../core/world/Surya';
import { MOST, THROW, type Ramp } from '../core/world/Ramps';
import { ISLET, ISLET_MARKS, Islet, LANDING, ROUNDS, onIslet, type IsletThing, type IsletTold } from '../core/world/Islet';
import { FABLED, Menagerie, RESTED, TOGETHER } from '../core/world/Fabled';
import { Company, DOES, EVERYONE, HELP, type Owner } from '../core/world/Companion';
import { ANUMA, Talks, unvoiced, type Facts, type Turn } from '../core/world/Talks';
import { DREAD, WYRMS } from '../core/world/Wyrms';
import { Pantry } from './Pantry';
import { helps, Fight, PLUNGE, PARRY, COUNTER, type Fought } from '../core/world/Fight';
import { Streak } from '../core/world/Feel';
import { ALLY, BIKE, FOLK, QUESTS, RIDES, SEEDS, giantRidden, wyrmRidden } from '../core/world/Towns';
import { GIANTS, SHARED } from '../core/world/Giants';
import { outside } from '../core/world/Solid';
import { ARMS, AXE, BEAT, BELT, FAMILIES, FEEL, GREAT, RINGS_AT, HEARD, TRAITS, TUNES, armsOf, deedOf, errands, hasArm, hasTune, noteAt } from '../core/world/Arms';
import { DEEDS, DO, howTo } from '../core/world/Deeds';
import { TEAM, company, mine, needs, teamErrand } from '../core/world/Team';
import { isId, joined, keep, keepOwn, met, newId, own, shared, type Save } from '../core/world/Kept';
import { concerns, ANSWER, BEATS, CHAPTERS, COUNTRY_OF_CLIMB, JourneyRun, MISSIONS, PER_TOWN, SHOWS, WAGE, wageOf, arrival, countryOf, MIST, ofBlood, SIGHT, type Spot } from '../core/world/Journey';
import { converse, denies } from '../core/world/Film';
import { DeedRun, prize } from '../core/world/DeedRun';
import { GIFTS, Gifts, REACHES, STRONGER, TOWN_GIFT, giftDeed } from '../core/world/Gifts';
import { lightOf } from '../entities/Smithy';
import { PLAYER_COLORS } from '../net/CoopSession';
import { el } from '../roads/RoadHUD';
import type { Voices } from '../audio/Voices';
import { readingTime, spoken } from '../ui/Cutscene';
import { clickOnly, joystick } from '../ui/TouchControls';
import { AURA, DAY, STILL as STILL_AT, WorldView, type Figure } from './WorldView';
import { AFTER, ERAS, Eras, LIGHT, STAY, type Era } from '../core/world/Eras';
import { GUISES, Hide, NEAR as HIDE_NEAR, RATTLE, SEEK, TOUCH, WITHIN, decoys } from '../core/world/Hide';
import { CIRCLE, FLEET, GRACE, KEPT, NEAR as ASKED_WITHIN, PLAY, ROLLS, SECOND_WIND, Tag, ZEAL, reach, together, type Runner } from '../core/world/Tag';
import { LEAD, standAt } from '../core/world/StartLine';
import { TagHud } from './TagHud';
import { HALF, SPAN, apart, beside, compass, gap, wrap, sunk } from '../core/world/Globe';
import { HIGHWAYS, HIGHWAY_HALF, OUTLANDS, highwayNear } from '../core/world/Outland';
import { WAYMARKS } from '../core/world/Waymarks';
import { RINGS, WHOLE } from '../core/world/Rings';
import { Borders, COME_BY, EVERY_PLACE, broughtHome, comeBy, foundIn, howMany } from '../core/world/Found';
import './places.css';
import { NOTES } from './StoryView';
import { forKeys, forTouch } from '../core/world/Words';
import { STORY, TRACK, leading } from '../core/world/Lead';
import { Lens } from './Lens';
import { Arrival } from '../core/world/Arrival';
import { HELP as LOST_FOR, type Hunt, LONG, MEERA, MEERAS, MOST as MOST_HIDDEN, Seeking, type Treasure, huntLink, listOf, readHunt, not as cannotHide, readyClue, rowOf, tidy, warmth } from '../core/world/Hunt';
import { KUMBHA, WISHES } from '../core/world/Photo';
import { BACK, type Gate, GOAT, MOHAN, MOHANS, RaceMaker, LONGEST, gatesOf, likely, marksOf, raceCode, readRace } from '../core/world/Race';
import { OPEN, ahead, dareLink, type Dare } from '../core/world/Dare';
import { RUMOURS, rumourAt } from '../core/world/Rumours';
import { SAYS, SAYS_FOR } from '../entities/Gestures';
import { FAST, Reckon, isGoing, type Going } from '../net/Reckon';
import { holding, lens, placeLabels, rim, towards, trace, turns, wayside, type Label, type Mark } from '../core/world/Chart';
import { COIN, FIST, POWER, TUNE, armIcon, PAW } from '../ui/ArmIcons';
import { mapSpan, paintMap, pavedAt, type MapSheet } from './WorldArt';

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
  name: (slot: number) => string;
  /** The name I play under, or nothing if I never gave one. */
  me: () => string;
  /** Seconds since anything was heard from them. */
  quiet: (slot: number) => number;
  /** Seconds a word takes from them to here. */
  lag?: (slot: number) => number;
  /** Say one of the quick messages to friends. */
  call: (word: number) => void;
  /** What this player presses for one of the game's keys: rebound, or a pad's button. */
  key: (code: string) => string;
}
const STILL: Going = [];
const empty = new Set<string>(),
  WALKS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
/** How far from its stone a quest is let go, and how close the story's next step must be to come before other things. */
const LET_GO = 200,
  AT_HAND = 60;
/** The quick messages, in the order of their keys: which one of the game's, and its name. On a pad, jump and dodge say yes and no. */
const CALLS: [word: number, says: string][] = [[1, 'Over here!'], [4, 'Wait'], [7, 'Look there'], [2, 'Help!'], [5, 'Yes'], [6, 'No']];
const LOOK_THERE = 7;
/** Powers that do nothing where there is no doubt. */
const FOR_FOES = [0, 1, 5, 12, 19, 20, 22, 27];
/** The colour of each town's power. */
const TOWN_HUE = [0xb9b4c4, 0xe0a24a, 0xff7a3a, 0x4ab8d8, 0x6fc46a, 0xcfd8ff, 0xbfeee0, 0xffd98a];
const townName = (t: number): string => TOWNS[t].name.split(',')[0];
/** Seconds in a menu, with friends playing on, before the doubts look past you. */
const SAFE_AWAY = 2;
const none: { x: number; y?: number; z: number }[] = [];
/** (nobody lights a fire out here) */
const NOWHERE = 9999;
const FIELDS = 32 + STONES * 3;
/** What would carry off whoever stands and counts, in tag. */
const COUNTS = ['KeyK', 'KeyJ', 'KeyO', 'KeyV', 'KeyE', 'KeyQ', 'KeyH'];
/** A close call pushes a rider on by this much, in metres a second. */
const PUSH = 14;
/** What is said less than this long after a key was pressed is an answer to it (the keys for moving about do not count). */
const ANSWERED = 0.8;
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyC'];
/** From this near, whoever is it is felt coming; and further off for each metre a second they do, so that there is time to turn. */
const HUNTED = 38,
  COMING = 0.9;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The open world: one land, twelve ascents, alone or with friends. */
const CROWNS = WONDERS.map(crownOf);
const RING = 'Watch the white glint. Face a cut and tap Parry, or dodge (C). Strike straight back to counter.';
const MEET: Partial<Record<Rank, string>> = {
  0: RING,
  3: RING,
  1: 'An archer. Step off the pink line, or swing as the arrow arrives and send it back.',
  5: 'A great mace. It cannot be hurried and does not flinch. Jump the ring of fire, then strike while it rests.',
  6: 'A shade. It leaps along the violet line. Step aside, and it lands with its back to you.',
  7: 'A murmurer. Its bell guards all the others. Go for the bell first.',
  8: 'It strikes in a round of five, and rests after each. Dodge through, strike while it rests, and use the great blow: hold strike until it rings, then let go.',
};
/** The whole land from the south, with every light burning. */
const ALL_LIT: [Spot, Spot] = [{ x: 0, y: 130, z: 410 }, { x: 0, y: 30, z: -60 }];

const RALLY_BEST = 'ajita.rally.best.v2';
/** The last race made here: its code, and its maker's best time. */
const OWN_RACE = 'ajita.race.v1',
  OWN_HUNT = 'ajita.hunt.v1',
  MEERA_DONE = 'ajita.meera.v1',
  MOHAN_DONE = 'ajita.mohan.v1',
  KUMBHAS = 'ajita.kumbha.v1';
const NONE: readonly Gate[] = [];
const BIKE_KEY = '[data-press="KeyB"]';
/** The hints, the most wanted first, and whether each is a basic that steps aside once known. */
const RISE: [string, boolean][] = [['[data-press="Space"]', false], ['#world-drop', false], ['#world-auto', false]];
const HANDS: [string, boolean][] = [['[data-press="KeyE"]', false], ['#world-auto', false], ['[data-press="KeyF"]', false], ['#world-strike', false], ['#world-back', false], ['#world-drop', false], ['#world-aim', false], ['[data-press="Space"]', true], ['[data-press="ShiftLeft"]', true], [BIKE_KEY, true], ['#world-sun', true], ['#world-carpet', true], ['#world-pal', true], ['#world-ally', true], ['#world-horn', true], ['#world-next', true], ['#world-wheel', true], ['[data-press="KeyG"]', true]],
  THUMB: [string, boolean][] = [['[data-press="Space"]', false], ['#world-strike', false], ['#world-back', false], ['#world-drop', false], ['[data-press="KeyE"]', false], ['[data-press="KeyF"]', false], ['#world-aim', true], ['[data-press="ShiftLeft"]', true], [BIKE_KEY, true], ['#world-sun', true], ['#world-carpet', true], ['#world-pal', true], ['#world-ally', true], ['#world-horn', true], ['#world-next', true], ['#world-wheel', true], ['[data-press="KeyG"]', true]];

/** In the air, how to go up and down comes before anything else. */
/** …and as the sun, striking comes second. */
const SOAR: [string, boolean][] = [RISE[0], ['#world-strike', false], RISE[1], ...HANDS.filter(([id]) => id !== '#world-strike' && id !== '#world-drop' && id !== '[data-press="Space"]' && id !== '[data-press="KeyF"]')];
const ALOFT = [...RISE, ...HANDS.filter(([id]) => !RISE.some(([up]) => up === id))];
/** At the handlebars or the wheel, whatever else can be done, going faster comes first. */
const FASTER = '[data-press="ShiftLeft"]',
  throttle = (keys: [string, boolean][]): [string, boolean][] => [[FASTER, false], ...keys.filter(([id]) => id !== FASTER)],
  RIDING = throttle(HANDS),
  FLYING = throttle(ALOFT);

/** How many lights the kept world has, for the title. */
export function lightsLit(): number {
  const { marks } = own(getBrowserStorage());
  return Array.isArray(marks) ? marks.slice(0, 12).filter((m) => m === 1).length : 0;
}
/** Friends come after every place in the list of where one can go. */
/** Shelves in the satchel: from the start, one for each dimension, and the towns'. */
const ROWS = 15;
/** The satchel's last row: creatures that are friends. */
const TALES_ROW = 14;
/** …the island in the sky last of all. */
const SKY = 12 + TOWNS.length + WONDERS.length;
/** …and after it the creatures one has met. */
const TALES_AT = SKY + 1;
/** …and the marks of the outland. */
const WAYS_AT = TALES_AT + FABLED.length;
const PLACES = WAYS_AT + WAYMARKS.length;
const LEGEND: [Mark, string, string][] = [['gem', '#6fdcff', 'A light, ready'], ['gem', '#ffc65c', 'A light that burns'], ['gem', '#5a6474', 'A light asleep'], ['home', '#fff6df', 'City'], ['star', '#ffe2a0', 'Wonder'], ['star', '#8ff0ff', 'Ramp'], ['disc', '#ffffff', 'Your story'], ['disc', '#ffe08a', 'Someone who needs help'], ['spike', '#c89aff', 'Weapon or power quest'], ['spike', '#ffffff', 'The quest you follow, or the one under way'], ['tent', '#ff5a4a', 'Camp'], ['wyrm', '#ff5a4a', 'A wyrm that troubles a town'], ['stall', '#8fd0a0', 'Food and potions'], ['hoof', '#d98a72', 'Game'], ['hoof', '#c89a68', 'Animal to ride'], ['hoof', '#d9b8ff', 'Creature of the old tales'], ['lantern', '#ffb8a0', 'Place found in the outland'], ['post', '#8fa0b0', 'Place you have only heard of'], ['flag', '#ff9ad5', 'Your marker'], ['burst', '#ff6a4a', 'Who is it, in a game of tag']];

/** What a singing stone hums. */
const SONG = [264, 330, 396, 352];

export class WorldRun {
  realm: Realm | null = null;
  me: Explorer | null = null;
  fight: Fight | null = null;
  gifts: Gifts | null = null;
  deed: DeedRun | null = null;
  journey: JourneyRun | null = null;
  /** A chapter's name, waiting for the last words of the one before. */
  private card = false;
  /** Which missions have paid me, one bit each, in whoever's world; and whether the last one's coins are still to be told. */
  private wages = 0;
  private waged = false;
  /** Seconds the name of a place stays on the glass. */
  private titleT = 0;
  /** How a hill is climbed, said once Nārada has finished about it. */
  private later = '';
  /** Who beat you, for when you wake. */
  private beaten = '';
  /** Until then no place says its name: you have just woken. */
  private hush = 0;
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
  /** Which way each of us is going, by whose clock, and what I make of it (see Reckon); my own clock, and how high I last was by it. */
  private goings?: Going[];
  private reckons?: Reckon[];
  private ran?: number;
  private rose?: [y: number, at: number];
  private others: (Friend | null)[] = [null, null, null];
  private stood: ({ x: number; y: number; z: number; layer: number } | null)[] = [null, null, null];
  /** Marks that arrive before this world has opened. */
  private early: number[] = [];
  private store = getBrowserStorage();
  private course!: BanyanRun;
  private circuit!: Circuit;
  private readonly times = new BanyanTimes();
  private readonly rallyBoard = new RallyBoard();
  private subs: string[] = [];
  private subT = 0;
  private note = 0;
  private saveT = 0;
  private stepT = 0;
  /** Seconds to the next stroke, handhold or tremor of a slide. */
  private feelT = 0;
  private scape: Scape | null = null;
  private scapeT = 0;
  private place = '';
  private targets: Target[] = [];
  /** Alone, time itself takes the weight of a blow. */
  private freeze = 0;
  private readonly blows = new Streak();
  private slow = 0;
  private held = false;
  /** How many times the axe has turned over in the air. */
  private rounds = 0;
  private big = false;
  private pick = -1;
  private mapT = 0;
  /** Frames in a row that the map's painting has stood back. */
  private unbaked = 0;
  /** The map's size on the page. It is read when it changes, not each time the map is drawn: that would lay the page out again. */
  private charted = { wide: 0, high: 0 };
  private measure(): void {
    const c = el('world-chart');
    (this.charted.wide = c.clientWidth), (this.charted.high = c.clientHeight);
    this.mapT = 0;
  }
  private seen = new Set<string>();
  private waiting = 0;
  private done = false;
  private canvas: HTMLElement;

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks,
    canvas: HTMLElement,
    private voices: Voices
  ) {
    this.canvas = canvas;
    this.pantry = this.kitchens();
    el('world-menu').onclick = hooks.onMenu;
    this.lens = new Lens(() => this.audio.playPulse(1400, 0.04, 'square'), () => this.audio.recording());
    this.lens.wish = () => (this.wanted ? `For Kumbha: ${this.wanted}, close by.` : '');
    this.lens.judge = () => this.judge();
    el('world-dare').onclick = () => void this.sendTime();
    this.huntDialog();
    el('world-invite').onclick = () => el('btn-invite').click();
    el('world-carry').onclick = () => this.hooks.onChain();
    this.handleMap(el('world-chart'));
    new ResizeObserver(() => this.measure()).observe(el('world-chart'));
    // Space and Enter reach the satchel through the game's own keys; the button under them must not press as well.
    for (const kind of ['keydown', 'keyup'] as const) for (const id of ['world-bag', 'world-choose', 'world-atlas', 'world-larder']) el(id).addEventListener(kind, (e) => ['Space', 'Enter'].includes(e.code) && e.preventDefault());
    el('world-calls').append(
      ...CALLS.map(([, says], i) => {
        const b = document.createElement('button');
        b.append(Object.assign(document.createElement('kbd'), { textContent: String(i + 1) }), says);
        b.onclick = () => this.shout(i);
        return b;
      }),
      Object.assign(document.createElement('button'), { id: 'world-tag', onclick: () => this.tagged() }),
      Object.assign(document.createElement('button'), { id: 'world-tag-road', onclick: () => this.tagged(true) }),
      Object.assign(document.createElement('button'), { id: 'world-hide', onclick: () => this.seekers() })
    );
    el('world-hide').append(Object.assign(document.createElement('kbd'), { textContent: '9' }), Object.assign(document.createElement('span'), { id: 'world-hide-word', textContent: 'Hide and seek' }));
    el('world-tag-road').append(Object.assign(document.createElement('kbd'), { textContent: '8' }), 'Tag on the open road');
    el('world-tag').append(Object.assign(document.createElement('kbd'), { textContent: '7' }), Object.assign(document.createElement('span'), { id: 'world-tag-word', textContent: 'Play tag' }));
    for (const b of document.querySelectorAll<HTMLButtonElement>('#world-bag-tabs button')) b.onclick = () => this.shelve(+b.dataset.shelf!);
    el('world-more').onclick = () => el('world-more').setAttribute('aria-expanded', String(el('world').classList.toggle('more')));
    // (the map, the satchel and the menu leave a clear view behind them; what is held or used while walking stays)
    // (the map hides its button under the finger, and then no click comes: letting go counts, but only for what acts when pressed)
    for (const sort of ['click', 'lostpointercapture']) document.querySelector('#world .world-keep')!.addEventListener(sort, (e) => {
      if (sort !== 'click' && !(e.target as Element).closest('[data-press]')) return;
      el('world').classList.remove('more');
      el('world-more').setAttribute('aria-expanded', 'false');
    });
    // Panels open and close as they are pressed, so the finger comes up over something else: that is no tap on it.
    let pressed: EventTarget | null = null;
    document.addEventListener('pointerdown', (e) => (pressed = e.target), true);
    el('world').addEventListener('click', (e) => {
      if (clickOnly(e) || !(pressed instanceof Node) || !pressed.isConnected || (e.target as Node).contains(pressed)) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    joystick(el('world-stick'), (code, on) => (on ? input.press(code) : input.release(code)), true);
    for (const b of document.querySelectorAll<HTMLButtonElement>('#world [data-press]')) {
      const code = b.dataset.press!;
      // (a screen reader or a switch only clicks: no pointer comes first)
      b.onclick = (e) => {
        if (!clickOnly(e)) return;
        input.press(code);
        setTimeout(() => input.release(code), 80);
      };
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        input.press(code);
      };
      b.onlostpointercapture = () => input.release(code);
      b.oncontextmenu = (e) => e.preventDefault();
    }
    // Esc takes the mouse back before the game hears of it: that one press opens the menu too.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) return void (this.freed = false);
      if (!this.freed && this.active) hooks.onMenu();
    });
    // A click takes the mouse for looking about; Esc gives it back.
    canvas.addEventListener('click', () => {
      if (this.active && !this.big && !this.bag && !this.pantry.shown && this.offer < 0 && matchMedia('(pointer:fine)').matches) void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    });
  }

  // ── food, game and coins ───────────────────────────────────────────────
  private larder = new Larder();
  private readonly pantry: Pantry;
  private kitchens(): Pantry {
    return new Pantry(this.larder, {
    audio: this.audio,
    worded: (t) => this.worded(t),
    where: () => this.kitchen(),
    use: (i) => {
      const me = this.me!,
        done = this.larder.use(i, this.fight!, me);
      if (done) {
        this.audio.playPulse(GOODS[i].shelf === 'potion' ? 700 : 420, 0.1, 'sine');
        this.view!.burst(me.x, me.y + 1.2, me.z, GOODS[i].shelf === 'potion' ? 0x9ad8ff : 0xffc070, 18, 2);
      }
      return done;
    },
    light: () => {
      const me = this.me!,
        r = this.realm!;
      if (me.mode !== 'walk' || !me.grounded || me.on || me.small || r.ascentAt(me.x, me.z)) return 'Not here. A fire wants firm, open ground.';
      const x = me.x + Math.sin(me.face) * 1.6,
        z = me.z + Math.cos(me.face) * 1.6;
      if (Math.abs(ground(x, z) - me.y) > 0.7 || r.built(x, z).some((s) => outside(s, x, z, { nx: 0, nz: 0 }) < 0.9)) return 'Not here. A fire wants firm, open ground.';
      this.fire = { x, z };
      this.hearths();
      return '';
    },
    rally: () => {
      this.eat(false);
      this.rallies();
    },
    say: (t) => this.say(t, 4),
    fight: () => this.fight!,
    changed: () => this.save(),
  });
  }
  /** The fire I lit last, and all that burn now. */
  private fire: { x: number; z: number } | null = null;
  private hearths(): void {
    const all = this.view!.wilds.fires;
    all.length = 0;
    if (this.fire) (this.fire.x = beside(this.fire.x, this.me!.x)), (this.fire.z = beside(this.fire.z, this.me!.z)), all.push(this.fire);
    for (let i = 0; i < 3; i++) {
      const m = this.messages[i],
        n = 30 + STONES * 3;
      if (i !== this.slot && this.figures[i] && m[n] < NOWHERE) all.push({ x: beside(m[n], this.me!.x), z: beside(m[n + 1], this.me!.z) });
    }
  }
  private spot3 = { stall: -1, fire: false, camp: -1 };
  /** What there is to cook on and buy from, right here. */
  private kitchen(): { stall: number; fire: boolean; camp: number } {
    const me = this.me!,
      r = this.realm!,
      out = this.spot3,
      by = (f: { x: number; z: number }) => Math.hypot(f.x - me.x, f.z - me.z) < 2.7 && Math.abs(ground(f.x, f.z) - me.y) < 1.5;
    out.stall = out.camp = -1;
    out.fire = false;
    if (me.mode !== 'walk' || !me.grounded || me.small) return out;
    const s = stallAt(me.x, me.z);
    // (with a dragon before the town the shutters are down; the first stall keeps open, whatever comes out of the lake)
    if (s >= 0 && !this.eras!.era && (!STALLS[s].town || r.trouble(STALLS[s].town) < 0)) out.stall = s;
    out.camp = r.camps.ashes(me.x, me.z);
    out.fire = out.stall >= 0 || out.camp >= 0 || HEARTHS.some(by) || this.view!.wilds.fires.some(by);
    return out;
  }
  private eat(on: boolean): void {
    if (on) {
      this.free();
      this.playing = false;
    }
    this.pantry.open(on);
    el('world').classList.toggle('busy', on || this.bag || this.offer >= 0);
    this.view!.serving = on ? this.kitchen().stall : -1;
  }
  /** E at something of the wild, a stall or a fire. */
  private fed(): boolean {
    const me = this.me!,
      q = this.realm!.quarry,
      b = this.fight!.down || me.mode !== 'walk' ? null : q.lying(me.x, me.y, me.z);
    if (b) {
      const got = q.take(b).map(([i, n]): [number, number] => [i, this.larder.add(i, n)]),
        in_ = got.filter(([, n]) => n);
      this.audio.playPulse(392, 0.09, 'triangle');
      this.view!.burst(b.x, ground(b.x, b.z) + 0.6, b.z, 0xffd9a0, 16, 2);
      this.say(in_.length ? `${in_.map(([i, n]) => `${GOODS[i].name}${n > 1 ? ` × ${n}` : ''}`).join(', ')}.${this.seen.has('cook') ? '' : ' Cook it by any fire, or light your own (H).'}` : 'You can carry no more of it.', 4);
      this.seen.add('cook');
      this.save();
      return true;
    }
    const k = this.kitchen();
    if (this.fight!.down || (k.stall < 0 && !k.fire)) return false;
    this.eat(true);
    return true;
  }
  /** Coins, and where they came from. */
  private paid(n: number): void {
    this.larder.earn(n);
    this.audio.playPulse(1180, 0.05, 'sine');
  }
  private hunters: Hunter[] = [];
  private hunt(dt: number): void {
    const me = this.me!,
      q = this.realm!.quarry;
    this.hunters.length = 0;
    for (let i = 0; i < 3; i++) {
      const f = i === this.slot ? me : this.figures[i];
      if (!f) continue;
      const steed = i === this.slot ? (me.mode === 'ride' ? me.steed : -1) : MODES[this.figures[i]!.mode] === 'ride' ? this.figures[i]!.steed : -1,
        h = (this.stalkers[i] ??= { x: 0, y: 0, z: 0, speed: 0 });
      [h.x, h.y, h.z, h.speed, h.loud] = [wrap(f.x), f.y, wrap(f.z), f.speed, steed >= BIKE]; // (game lives in the homeland: where a friend is there, not beside me)
      h.gone = i === this.slot ? me.veil > 0 || this.awayFor > SAFE_AWAY : !!(this.figures[i]!.aura & AURA.veil) || this.absent[i] > SAFE_AWAY;
      this.hunters.push(h);
    }
    q.update(dt, this.hunters, !this.slot || !this.hooks.here(0));
    for (const b of q.fell) {
      if (Math.hypot(b.x - me.x, b.z - me.z) > 60) continue;
      this.view!.burst(b.x, ground(b.x, b.z) + 0.6, b.z, 0xd8c8a8, 14, 2.2);
      this.audio.playImpact(0.3);
      if (!this.seen.has('game')) {
        this.seen.add('game');
        this.say('Yours. Stand by it and take what it gives (E).', 5);
      }
    }
    q.fell.length = 0;
    // (not in a story's first minutes: the hunt can wait for the first light)
    if (!this.seen.has('stalk') && this.realm!.lights && me.mode === 'walk' && !this.fight!.hunted && this.note <= 0 && !this.subs.length && this.subT <= 0 && q.beasts.some((b) => b.mood === 'graze' && Math.hypot(b.x - me.x, b.z - me.z) < 28)) {
      this.seen.add('stalk');
      this.say('Game. They hear someone running from far off. Hold aim to go softly, and stand still when a head comes up.', 7);
    }
    if (q.beasts.some((b) => b.mood === 'warn' && Math.hypot(b.x - me.x, b.z - me.z) < 22) && !this.seen.has('boar')) {
      this.seen.add('boar');
      this.say('A boar does not run away. It scrapes the ground, then comes straight. Dodge (C), and it is spent for a moment.', 6);
    }
  }
  private stalkers: Hunter[] = [];

  // ── the wyrms ──────────────────────────────────────────────────────────
  /** The one still unbeaten and nearest, within this far, or −1. */
  private wyrm(within: number): number {
    const me = this.me!;
    let best = -1;
    WYRMS.forEach((w, i) => {
      const d = Math.hypot(w.x - me.x, w.z - me.z);
      if (!this.realm!.ally(i) && d < within) (within = d), (best = i);
    });
    return best;
  }
  /** The wyrms and then the giants, in one line. Which of them I ride, or −1. */
  private astride(): number {
    const me = this.me!,
      giant = me.mode === 'ride' ? giantRidden(me.steed) : -1;
    return giant >= 0 ? WYRMS.length + giant : me.mode === 'ride' ? wyrmRidden(me.steed) : -1;
  }
  /** Whom I rode last: on foot, that one comes first. */
  private lately = 0;
  /** The next friend to call: after the one you ride, and round again. The one you ride when it is the only one, −1 when there is none. */
  private nextAlly(): number {
    const on = this.astride(),
      all = WYRMS.length + GIANTS.length;
    for (let k = 0; k < all; k++) {
      const i = ((on < 0 ? this.lately : on + 1) + k) % all;
      if (i < WYRMS.length ? this.realm!.ally(i) : this.beasts.friends[i - WYRMS.length]) return i;
    }
    return -1;
  }
  /** What strike does now, or how long until it can again. */
  private powerWord(g: (typeof GIANTS)[number]): string {
    const fight = this.fight!,
      left = g.power.rest + fight.whirl;
    if (left > 0.4 && fight.whirl <= 0 && g.power.rest > 2) return `${g.power.word} · ${Math.ceil(left)} s`;
    return g.kind === 'cusith' ? ['First bark', 'Second bark', 'Third bark'][fight.barks % 3] : g.power.word;
  }
  private callAlly(): void {
    const me = this.me!,
      n = this.nextAlly();
    if (n < 0) return this.say('Nobody would come yet. Hear both the tales of a creature, or beat a wyrm, and it will carry you.', 5);
    if (n === this.astride()) return me.dismount();
    this.lately = n;
    n < WYRMS.length ? me.callAlly(n) : me.callGiant(n - WYRMS.length);
  }
  private dreads(): void {
    if (this.vowed && this.realm!.clock > this.vowed.at) {
      const w = WYRMS[this.vowed.n];
      this.vowed = null;
      this.title(`${TOWNS[w.town].name.split(',')[0]} can sleep`, `${w.short} is your friend`);
      this.say(`Press J, anywhere, to call ${w.short}. ${w.wing ? 'In the air, Space again and it flies.' : 'It goes over water as if it were road.'} Strike, and it strikes.`, 9);
    }
    const n = this.wyrm(DREAD);
    if (n < 0 || this.arrival.on || this.seen.has('wyrm' + n) || this.fight!.down || this.circuit.active || this.maker.on || this.trying) return;
    // (from afar it waits until you have met somebody, and until nothing else is being told)
    const far = Math.hypot(WYRMS[n].x - this.me!.x, WYRMS[n].z - this.me!.z) > 40;
    if (far && (!this.realm!.beat || this.titleT > 0 || this.subs.length || this.subT > 0)) return;
    this.seen.add('wyrm' + n);
    this.speak(`${FOLK[WYRMS[n].who].name.split(',')[0]}: ${WYRMS[n].plea}`);
    this.title(`It troubles ${TOWNS[WYRMS[n].town].name.split(',')[0]}`, WYRMS[n].name);
    if (WYRMS[n].short !== 'Druk' || !this.audio.playFoley?.('druk', .68)) this.audio.playTwoTones(98, 147, 2.4, 0.12);
  }

  /** One of Kāliya's hoods goes down, or any of them reaches half its strength and says so. */
  private humbled(kind: 'roused' | 'hood', f: Foe): void {
    const n = wyrmOf(f),
      v = this.view!;
    if (Math.hypot(f.x - this.me!.x, f.z - this.me!.z) > 60) return;
    if (kind === 'hood') {
      v.burst(f.x, ground(f.x, f.z) + 3, f.z, 0xffd98a, 26, 5);
      this.audio.playTwoTones(330 - 24 * this.realm!.camps.hoods(f), 165, 0.5, 0.08);
      if (!this.seen.has('hood')) {
        this.seen.add('hood');
        this.say('One hood bows. Bring one down while he winds up, and the blow never comes.', 5);
      }
      return;
    }
    v.roar(n);
    if (WYRMS[n].short !== 'Druk' || !this.audio.playFoley?.('druk')) this.audio.playHorn(0.9);
    this.audio.playImpact(0.9);
    rumble(0.7, 400);
    this.clearDialogue();
    this.speak(WYRMS[n].turns);
  }
  /** Its word is given, and it is still bowed: what that means is said as it goes. */
  private vowed: { n: number; at: number } | null = null;

  private freed = false;
  /** Give the mouse back on purpose. */
  private free(): void {
    this.freed = true;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }

  // ── what is kept ───────────────────────────────────────────────────────
  /** Which world this is, for everyone in it. */
  private id = 0;
  /** Friends met in it, while I was here. */
  private known = new Set<string>();
  /** In a world that is not my own: my own save as it was, and how this one stood when I came in. */
  private guest: { kept: Save; base?: number[]; found?: number } | null = null;
  private save(): void {
    if (!this.realm || !this.me) return;
    try {
      this.islet?.save(this.store, !!this.guest);
      this.eras?.save(this.store);
      this.talks.save(this.store);
      this.beasts.save(this.store); // (whom I have met, I have met, in anybody's world)
      const marks = this.realm.save(),
        now = { id: this.id, with: [...this.known], when: Date.now(), marks, found: this.realm.finds, at: [wrap(Math.round(this.me.x)), wrap(Math.round(this.me.z))] as [number, number], bag: [this.fight!.arm, this.tune, this.gifts!.picked, ...this.fight!.belt], hand: this.gifts!.hand, track: this.track, lead: this.lead, larder: this.larder.save(), wages: this.wages, owed: this.offering > 0 ? this.owed : -1, half: this.realm.halfway() };
      if (!this.guest) return keepOwn(this.store, now);
      const { kept, base, found = 0 } = this.guest;
      if (!base) return;
      // My own world, carried on by a friend: all of it is mine. Any other is kept beside my own, which gains what is won here.
      if (this.id === kept.id) return keepOwn(this.store, { ...now, marks: joined(kept.marks, marks), found: now.found | foundIn(kept.found) });
      if (this.id) keep(this.store, now);
      keepOwn(this.store, { ...kept, larder: this.larder.save(), wages: this.wages, marks: this.realm.gained(kept.marks, base), found: broughtHome(kept.found, now.found, found) });
    } catch {
      /* private mode: progress lasts the session */
    }
  }
  /** Whether this ascent has ever been lit. */
  cleared(dim: number): boolean {
    const m = own(this.store).marks;
    return Array.isArray(m) && m[dim] === 1;
  }

  /** What was carried, as far as this world has given it. */
  private outfit({ bag, hand }: Save): void {
    const r = this.realm!,
      [arm, tune, gift, ...belt] = Array.isArray(bag) ? (bag as number[]) : [],
      mine = [...new Set(belt)].filter((i) => ARMS[i] && hasArm(r, i)).slice(0, BELT);
    if (mine.length) this.fight!.belt = mine;
    this.fight!.take(ARMS[arm] && hasArm(r, arm) ? arm : this.fight!.belt[0]);
    this.tune = TUNES[tune] && hasTune(r, tune) ? tune : 0;
    this.gifts!.picked = GIFTS[gift] && this.gifts!.has(gift) ? gift : GIFTS.findIndex((_, i) => this.gifts!.has(i));
    this.gifts!.hand = Array.isArray(hand) ? [...new Set(hand as number[])].filter((g) => GIFTS[g] && this.gifts!.has(g)).slice(0, 4) : [];
  }
  /** Step into the world: at the foot of `dim`'s ascent for the journey, or where you last stood. `which`: my own world
   * (0), one shared with friends, or a new one (−1). */
  open(dim = -1, serial = Date.now(), which = 0): void {
    this.hooks.onEnter();
    this.view?.dispose();
    // (the line broke, and I am back in the world I was in)
    const back = serial === this.serial,
      // (a race rides on through a broken line, and through a friend's world opening afresh)
      races = !!this.slot && this.guested && !!this.made;
    this.guested = !!this.slot;
    this.undone = back && this.slot && Date.now() - this.cutAt < 60_000 ? this.left : null;
    this.dim = dim;
    this.serial = serial;
    this.times.reset(serial);
    this.rallyBoard.reset(serial);
    this.done = false;
    this.messages = [[], [], []];
    this.goings = this.reckons = undefined;
    this.figures = [null, null, null];
    const r = (this.realm = new Realm()),
      me = (this.me = new Explorer(r, this.slot)),
      home = own(this.store);
    r.misty = true;
    // (the journey sends you to a climb whatever the story has come to: its country is lent for this visit)
    r.lent = dim >= 0 ? COUNTRY_OF_CLIMB[dim] : -1;
    home.id = isId(home.id) ? home.id : newId();
    if (!this.slot) this.id = which < 0 ? newId() : which || home.id;
    const elsewhere = this.id !== home.id,
      kept = (elsewhere && shared(this.store).find((w) => w.id === this.id)) || (elsewhere && !this.slot ? {} : home);
    this.guest = this.slot || elsewhere ? { kept: home } : null;
    this.known = new Set(met(kept, []));
    if (!this.slot) {
      r.load(kept.marks);
      r.resume(kept.half);
      r.loadPlaces(kept.found);
      if (this.guest) (this.guest.base = r.save()), (this.guest.found = r.finds);
    }
    this.fight = new Fight(r, me);
    this.surya = new Surya(r, me, this.fight);
    this.islet = new Islet();
    this.islet.load(this.store);
    this.learnt = this.islet.lesson === 3;
    if (this.slot) this.islet = new Islet(); // (theirs is on its way)
    this.eras = new Eras(r);
    this.eras.load(this.store);
    if (!races || !this.rival?.race) this.rival = null;
    this.trying = this.proud = false;
    this.unsaid.length = 0;
    this.rumour = -1;
    this.hinted = 0;
    this.gossips.clear();
    this.crossing = false;
    this.noGames();
    this.late = !!this.slot;
    this.pressedAt = -9;
    this.thing = null;
    this.beasts = new Menagerie();
    this.beasts.load(this.store);
    this.talks = new Talks();
    this.talks.load(this.store);
    this.palsOf = [0, 0, 0];
    this.company = [0, 1, 2].map(() => new Company(r));
    this.creature = -1;
    this.fight.trunk = (x, y, z) => this.view!.art.trunk(x, y, z);
    // what a traveller carries goes with them, whoever's world it is
    this.larder.load(home.larder ?? [12]);
    this.wages = Number.isInteger(home.wages) ? (home.wages as number) : 0;
    this.fight.rescue = () => this.larder.rescue();
    this.fire = null;
    this.gifts = new Gifts(r, me, this.fight);
    this.deed = new DeedRun(r, me, this.fight);
    this.journey = new JourneyRun(r, me);
    this.card = this.waged = false;
    this.film = null;
    this.outfit(kept);
    this.playing = false;
    this.raised = 0;
    const chosen = DEEDS[kept.track as number];
    this.track = chosen && r.begins(kept.track as number) && !r.deedDone(kept.track as number) ? (kept.track as number) : -1;
    this.lead = Number.isInteger(kept.lead) ? (kept.lead as number) : -1;
    this.trial = -1;
    this.news.length = 0;
    this.calling = 0;
    this.signs = [[], [], []];
    this.pinged = [0, 0, 0];
    this.pings = 0;
    // (a choice not yet offered when you left is still owed)
    this.owed = Number.isInteger(kept.owed) && r.lit(kept.owed as number) ? (kept.owed as number) : -1;
    this.offering = this.owed >= 0 ? 3 : 0;
    this.bound = null;
    this.choosing(-1);
    this.freeze = this.slow = 0;
    try {
      const best = Number(this.store?.getItem(RALLY_BEST));
      if (Number.isSafeInteger(best) && best > 0) me.rally.best = best;
    } catch { /* Scores still work in a private window. */ }
    me.taken = (i) => this.figures.some((f, k) => k !== this.slot && f?.steed === i);
    if (dim >= 0) {
      // The journey takes you there whatever is lit: those before it are behind you already.
      for (let d = 0; d < dim; d++) if (!r.lit(d)) r.light(d);
      this.goTo(dim);
    } else if (Array.isArray(kept.at) && kept.at.length === 2 && kept.at.every(Number.isFinite)) {
      const [x0, z0] = kept.at.map(wrap),
        far = Math.hypot(x0, z0) > WORLD_R,
        stands = (x: number, z: number): boolean => !(r.veiled && Math.hypot(x - MIST.x, z - MIST.z) < MIST.r) && !r.hidden(x, z) && ground(x, z) > -1 && !r.built(x, z).some((s) => outside(s, x, z, { nx: 0, nz: 0 }) < 0.5 && s.y1 > ground(x, z) + 0.1);
      // on a height or against a wall when it was kept: beside it, out there; at home, the nearest place that is known
      let to: { x: number; z: number } | null = stands(x0, z0) ? { x: x0, z: z0 } : null;
      for (let i = 1; i < 240 && !to && far; i++) {
        const x = wrap(x0 + Math.cos(i * 2.4) * 5 * Math.sqrt(i)),
          z = wrap(z0 + Math.sin(i * 2.4) * 5 * Math.sqrt(i));
        if (stands(x, z)) to = { x, z };
      }
      to ??= r.haven(x0, z0);
      me.put(to.x, ground(to.x, to.z), to.z);
    }
    // friends who arrive at the same place stand side by side
    if (this.slot) for (const side of [1.6, -1.6, 3.2, -3.2]) {
      const x = me.x + side * this.slot * Math.cos(me.face),
        z = me.z - side * this.slot * Math.sin(me.face);
      if (Math.abs(ground(x, z) - me.y) > 0.6 || r.built(x, z).some((s) => outside(s, x, z, { nx: 0, nz: 0 }) < 0.5)) continue;
      me.put(x, ground(x, z), z);
      break;
    }
    r.update(1e-4);
    r.told.length = 0;
    this.view = new WorldView(r, me, this.journey);
    this.course = new BanyanRun(this.store);
    this.circuit = this.kite = new Circuit(this.store);
    this.maker.cancel();
    if (races) {
      if (this.lap!.active) this.lap!.toggle(), (this.raceCut = true);
    } else {
      this.made = this.recall();
      this.offered = false;
      this.freshTill = 0;
    }
    this.recallPictures();
    this.theirs = [[], [], []];
    if (!back) {
      this.cutShort ||= !!this.slot && !!this.seeking;
      this.hiding = this.seeking = this.buried = null;
      this.hunts = [[], [], []];
      this.foundAll = [];
    }
    this.view.towns.gifts = this.gifts;
    this.view.islet = this.islet;
    this.view.eras = this.eras;
    if (dim >= 0) this.face(dim);
    if (this.early.length) this.welcome(this.early);
    this.early = [];
    this.clearDialogue();
    this.note = this.saveT = 0;
    this.hush = 0;
    this.place = this.later = this.beaten = this.announced = this.warned = '';
    this.borders = new Borders();
    this.trod = null;
    this.passed.length = 0;
    this.lanternsDue = false;
    this.titleT = this.walked = this.turnedBy = 0;
    this.novice = !Array.isArray(kept.at);
    this.touching = matchMedia('(pointer:coarse)').matches;
    this.arrival.on = false;
    if (this.novice && dim < 0 && !r.beat) this.dropIn();
    el('world-place').classList.remove('on');
    el('world').classList.remove('more');
    el('world-more').setAttribute('aria-expanded', 'false');
    this.seen.clear();
    this.openBag(false);
    this.eat(false);
    this.bigMap(false);
    document.body.classList.add('on-road');
    el('world').classList.remove('hidden');
    el('world-carry').classList.add('hidden');
    this.audio.setDimensionAmbience(3);
    if (dim >= 0 && r.lit(dim)) {
      this.finish(); // lit on an earlier walk: nothing left to wait for
      this.say(`${LORE[dim].name} already burns. Climb it again, or carry on the journey.`, 6);
    } else if (dim >= 0) this.say(`${LORE[dim].name} stands before you.`, 5);
    else if (this.guest) this.say(`You are in ${this.hooks.name(0)}’s world. What you win here is added to your own, and this one is kept here too.`, 8);
    else if (r.beat && r.beat < BEATS.length) this.speak(`Nārada: ${CHAPTERS[BEATS[r.beat].chapter].before}`);
    else if (!r.lit(0) && !r.beat && !this.arrival.on) this.greet();
  }
  private arrival = new Arrival();
  /** A new game begins in the air, with something to do; what there is to hear waits for the ground. */
  private dropIn(): void {
    const v = this.view!;
    this.arrival.begin(this.me!, matchMedia('(prefers-reduced-motion:reduce)').matches);
    v.snap(Math.PI);
    v.pitch = 0.3;
    this.hush = Infinity;
  }
  private fallIn(w: Wish): void {
    const a = this.arrival,
      me = this.me!,
      was = a.on;
    if (a.steer(me, w)) {
      this.view!.burst(me.x, me.y, me.z, 0xffc65c, 40, 6);
      this.view!.punch = 0.4;
      rumble(0.4, 140);
      this.tell('Your scarf carries you. Steer it down to the village.', 5);
    } else if (a.on && !a.open && this.note <= 0) this.tell(this.touching ? 'Tap Glide to open your scarf!' : this.worded('Space opens your scarf!'), 3);
    if (!was || a.on) return;
    this.hush = 0;
    if (!this.guest) this.greet();
  }
  private greet(): void {
    this.speak('Nārada: There is a whole land out here, little spark, and nobody remembers more of it than this one village. The rest is under the mist.');
    this.speak('Nārada: The little one with the crayons, Tārā, wants a word. She has noticed. I shall be listening.');
    // (not in his own words: those are recorded)
    this.soon('Twelve lamps stand dark on the heights. Light them, and the land comes back from the mist.', 7);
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
    (el('hunt-dialog') as HTMLDialogElement).close();
    this.clearDialogue();
    this.save();
    this.view.dispose();
    this.lens.end();
    this.view = undefined;
    this.left = this.realm?.marks.slice() ?? null;
    this.realm = null;
    if (!this.slot) this.id = 0;
    this.me = this.fight = this.gifts = this.deed = this.journey = this.surya = this.islet = this.eras = null;
    this.audio.setEngine(0);
    this.audio.setScape(null);
    this.free();
    el('world').classList.add('hidden');
    document.body.classList.remove('on-road');
  }
  suspend(): void {
    if (!this.view) return;
    this.audio.setEngine(0);
    this.audio.setScape(null);
    this.shown.clear(); // (keys may be moved in the settings: say everything again)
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
    // (the painted cliff is a wall: look at it, not along it)
    me.face = dim === 2 ? Math.atan2(7, s.z - me.z) : Math.atan2(s.x - me.x, s.z - me.z);
    this.view!.snap(me.face);
    this.view!.pitch = -0.1; // up at what there is to climb
  }

  // ── friends ────────────────────────────────────────────────────────────
  /** When I lost the host, all that was done in the world I last left, and the same if I am back in it at once: what I did while
   * the line was down still counts for everybody. (Not after longer: a story played on alone is not theirs.) */
  private cutAt = 0;
  private left: number[] | null = null;
  private undone: number[] | null = null;
  /** The first marks of a friend's world: how it stood before me, with none of it told as if I had just done it. */
  private welcome(marks: number[]): void {
    const r = this.realm!;
    r.merge(marks);
    if (this.undone) r.merge(this.undone);
    this.undone = null;
    r.camps.settle();
    r.update(1e-4);
    r.told.length = r.camps.told.length = 0;
    this.guest!.base = r.save();
    this.guest!.found = r.finds;
    this.outfit((this.id !== this.guest!.kept.id && shared(this.store).find((w) => w.id === this.id)) || this.guest!.kept);
  }
  /** Something about the room, said where it can be seen. */
  tell(text: string, seconds = 5): void {
    this.say(text, seconds, true);
    this.bulletin = seconds;
  }
  private bulletin = 0;
  /** A quick message from a friend. */
  hear(slot: number, text: string, word?: number): void {
    this.words[slot] = { text, t: 5 };
    if (word !== undefined) this.view?.sign(slot, SAYS[word], SAYS_FOR);
    el('world-said').textContent = `${this.hooks.name(slot)}: ${text}`;
  }
  private words: ({ text: string; t: number } | undefined)[] = [];
  /** Seconds each friend has left on the ground. */
  private lying = [0, 0, 0];
  private rows: { name: HTMLElement; row: HTMLElement; at: HTMLElement; tag: HTMLElement }[] = [];
  /** Each friend by name: over their head, and under your goal with where they are and how they fare. */
  private roll(dt: number): void {
    const me = this.me!;
    let ox = -999,
      oy = 0; // where the friend before this one is named
    for (let i = 0; i < 3; i++) {
      const f = i === this.slot ? null : this.figures[i],
        w = this.words[i];
      if (w && (w.t -= dt) <= 0) this.words[i] = undefined;
      if (!f && !this.rows[i]) continue;
      const r = (this.rows[i] ??= this.friendRow(i));
      r.row.hidden = !f;
      const over = f && !this.film && !this.big && !this.bag && !this.pantry.shown ? this.view!.toward(f.x, f.y + (f.small ? 0.5 : 2.15), f.z) : null,
        far = f ? Math.hypot(f.x - me.x, f.z - me.z) : 0;
      const secret = this.secret(i);
      r.tag.hidden = !over || secret;
      if (!f) continue;
      const when: Era = f.aura & AURA.past ? -1 : f.aura & AURA.future ? 1 : 0,
        name = this.hooks.name(i) + (when === this.eras!.era ? '' : `, in ${ERAS[when].name.toLowerCase()}`) + (this.tag.plays(i) && this.tag.it === i ? ' · IT' : ''),
        left = Math.ceil(this.lying[i]),
        lap = this.rallyBoard.status(i) || (!f.car && Math.hypot(f.x, f.z) < 29 && Math.hypot(me.x, me.z) < 29 ? this.times.status(i) : ''),
        where = far < 8 ? 'beside you' : `${Math.round(far / 5) * 5} m ${compass(f.x - me.x, f.z - me.z)}`;
      this.put(r.name, name);
      this.put(r.at, f.down ? `down, ${left} s left, ${where}` : this.words[i] && !secret ? `“${this.words[i]!.text}” ${where}` : this.gone(i) ? 'away' : secret ? 'hidden somewhere' : lap || where);
      r.row.classList.toggle('fallen', f.down);
      if (over && !r.tag.hidden) {
        const off = far > 30 ? ` ${Math.round(far / 5) * 5} m` : '';
        this.put(r.tag, this.words[i] ? `${name}: ${this.words[i]!.text}` : f.down ? `${name} down, ${left} s${off}` : name + (this.gone(i) ? ', away' : '') + off);
        r.tag.classList.toggle('off', over.off);
        r.tag.classList.toggle('it', this.tag.plays(i) && this.tag.it === i);
        if (over.off) r.tag.style.setProperty('--turn', `${over.turn.toFixed(2)}rad`);
        // (two friends the same way: one name above the other, each with its arrow)
        const y = Math.abs(over.x - ox) < 130 && Math.abs(over.y - oy) < 54 ? oy + 54 : over.y;
        ox = over.x;
        oy = y;
        r.tag.style.transform = `translate(-50%,-100%) translate(${over.x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
    }
  }
  private put(e: HTMLElement, v: string): void {
    if (e.textContent !== v) e.textContent = v;
  }
  private friendRow(i: number): (typeof this.rows)[number] {
    const make = (tag: string, into: HTMLElement) => into.appendChild(document.createElement(tag)),
      row = make('li', el('world-friends')),
      name = make('b', row),
      at = make('span', row),
      tag = make('span', el('world-names'));
    for (const e of [row, tag]) e.style.setProperty('--hue', PLAYER_COLORS[i]);
    return { row, name, at, tag };
  }
  // ── pointing ───────────────────────────────────────────────────────────
  /** What each player shows the others: whether a marker is set and where, how often they have pointed, and where to. */
  private signs: number[][] = [[], [], []];
  private pings = 0;
  private pointed = { x: 0, z: 0 };
  /** Seconds a place pointed at is still shown. */
  private pinged = [0, 0, 0];
  private ping(i: number): void {
    this.pinged[i] = 12;
    this.audio.playPulse(880, 0.09, 'sine');
  }
  /** What the middle of the view rests on, within sight. */
  private aimed(): { x: number; z: number } {
    const { look, cam } = this.view!,
      p = { x: cam.position.x, z: cam.position.z };
    for (let d = 4; d < 260; d += 2) {
      p.x = cam.position.x + look.x * d;
      p.z = cam.position.z + look.z * d;
      if (cam.position.y + look.y * d < ground(p.x, p.z) - sunk(d * Math.hypot(look.x, look.z))) break;
    }
    return p;
  }
  // ── a hand up ──────────────────────────────────────────────────────────
  private heldBy = -1;
  private holds = -1;
  /** Who has whom by the hand: told to both, and whoever holds turns to the one below. */
  private hands(): void {
    const me = this.me!,
      up = me.hand?.slot ?? -1;
    if (up >= 0 && up !== this.heldBy) {
      this.tell(`${this.hooks.name(up)} has your hand.`, 2.5);
      this.audio.playTwoTones(440, 660, 0.25, 0.1);
      rumble(0.35, 120);
    }
    this.heldBy = up;
    let low = -1;
    if (me.mode === 'walk' && !me.small && !me.flip && !this.fight!.down) for (const f of me.friends) {
      if (f.mode !== 'climb' || f.small || f.flip || f.layer !== me.layer || f.slot === undefined) continue;
      if (me.speed < STILL_AT && reaches(me, f)) {
        low = f.slot;
        me.face = Math.atan2(f.x - me.x, f.z - me.z);
      } else if (!this.seen.has('hand') && me.y - f.y > 1 && me.y - f.y < 12 && Math.hypot(f.x - me.x, f.z - me.z) < 9) {
        this.seen.add('hand');
        this.soon(`Stand still at the edge above ${this.hooks.name(f.slot)}, and you pull them up.`, 5);
      }
    }
    if (low >= 0 && low !== this.holds) {
      this.seen.add('hand');
      this.tell(`You have ${this.hooks.name(low)} by the hand.`, 2.5);
      rumble(0.35, 120);
    }
    this.holds = low;
  }
  // ── a picture ──────────────────────────────────────────────────────────
  private lens: Lens;
  private photograph(): void {
    const me = this.me!,
      v = this.view!;
    if (this.fight!.hunted || this.fight!.down) return this.tell('Not in the middle of a fight.', 2.5);
    if (!me.grounded && !borne(me.mode)) return this.tell('Stand somewhere first.', 2.5);
    this.lens.open();
    v.yaw = me.face; // (from the front)
    v.pitch = 0.08;
    if (me.friends.some((f) => !f.away && Math.hypot(f.x - me.x, f.z - me.z) < 60)) this.hooks.call(8);
  }
  /** Everyone who is close enough belongs in it. */
  private compose(): void {
    const me = this.me!;
    if (this.lens.on && (this.fight!.hunted || this.fight!.down)) this.lens.close();
    if (!this.lens.on) return void (this.view!.posing = null);
    let [x, z, n] = [me.x, me.z, 1];
    const with_ = me.friends.filter((f) => !f.away && Math.hypot(f.x - me.x, f.z - me.z) < 9 && Math.abs(f.y - me.y) < 4);
    for (const f of with_) (x += f.x), (z += f.z), n++;
    (x /= n), (z /= n);
    this.view!.posing = { x, y: me.y, z, wide: with_.reduce((w, f) => Math.max(w, Math.hypot(f.x - x, f.z - z)), 0) };
  }
  /** Seconds the quick messages stay open. */
  private calling = 0;
  private calls(jp: Set<string>, dt: number): void {
    const me = this.me!,
      open = (this.calling -= dt) > 0;
    if (jp.has('KeyY') && me.friends.length) {
      if (this.fight!.down) this.hooks.call(2);
      else this.calling = open ? 0 : 6;
    } else if (open) {
      const n = jp.has('Space') ? 4 : jp.has('KeyC') ? 5 : CALLS.findIndex((_, i) => jp.has('Digit' + (i + 1)));
      if (n >= 0) this.shout(n);
      // (a pad has no 7 and no 8)
      const pad = document.body.classList.contains('pad');
      if (jp.has('Digit7') || (pad && jp.has('KeyE'))) this.tagged();
      else if ((jp.has('Digit8') || (pad && jp.has('KeyF'))) && !el('world-tag-road').hidden) this.tagged(true);
      else if (jp.has('Digit9') || (pad && jp.has('KeyT'))) this.seekers();
      for (const k of pad ? ['Digit7', 'Digit8', 'KeyE', 'KeyF', 'KeyT'] : ['Digit7', 'Digit8', 'Digit9']) jp.delete(k);
      // (the press was an answer, not a jump or a change of weapon)
      if (n >= 0) for (const k of ['Space', 'KeyC', ...CALLS.map((_, i) => 'Digit' + (i + 1))]) jp.delete(k);
    }
    el('world-calls').classList.toggle('hidden', this.calling <= 0);
  }
  /** In a fight 1 and 2 are for weapons: a challenge is answered by way of the quick messages. */
  private get fending(): boolean {
    return this.fight!.hunted && !this.fight!.down;
  }
  /** What to press then for yes, no, a game here and one on the open road. */
  private get fightKeys(): [string, string, string, string] {
    const { key } = this.hooks,
      pad = document.body.classList.contains('pad'),
      by = (n: string, code: string) => `${key('KeyY')}, ${pad ? key(code) : n}`;
    return [by('5', 'Space'), by('6', 'KeyC'), by('7', 'KeyE'), by('8', 'KeyF')];
  }
  /** A friend's challenge, or the chance of another game, is answered straight away, from the map and the satchel too. */
  private tagKeys(jp: Set<string>): void {
    if (this.tagHud.reading && jp.has('Backspace')) this.tagHud.close();
    if (this.calling > 0 || this.crossing || this.fending || !(this.tagHud.asking || this.tagHud.offering)) return;
    const yes = jp.has('Digit1');
    if (yes || jp.has('Digit2')) this.tagHud.offering ? this.tagHud.rematch(!yes) : this.answerTag(yes);
    jp.delete('Digit1');
    jp.delete('Digit2');
  }
  private shout(n: number): void {
    const [word] = CALLS[n];
    // (to a friend who asks for a game, yes and no are the answer)
    if ((word === 5 || word === 6) && (this.tag.asks(this.slot) || this.hide.asks(this.slot))) this.answerTag(word === 5);
    if (word === LOOK_THERE) {
      this.pointed = this.aimed();
      this.pings++;
      this.ping(this.slot);
      // (the arm goes out ahead: turn to what is meant)
      const me = this.me!;
      if (me.mode === 'walk' && me.speed < STILL_AT) me.face = Math.atan2(gap(me.x, this.pointed.x), gap(me.z, this.pointed.z));
    }
    this.view!.sign(this.slot, SAYS[word], SAYS_FOR);
    this.hooks.call(word);
    this.calling = 0;
  }
  // ── tag ────────────────────────────────────────────────────────────────
  /** From the quick messages: challenge whoever is near, or everybody to a game on the open road, or leave the game under way. */
  private tagged(road = false): void {
    const t = this.tag,
      away = 'Your friends are away just now. Ask them again when they are back.';
    this.calling = 0;
    if (this.hide.active) return this.tell('Finish hide and seek first.', 3);
    if (t.plays(this.slot) || (t.phase === 1 && t.asker === this.slot)) return t.quit(this.slot);
    if (t.asks(this.slot)) return this.answerTag(true);
    if (t.phase === 1 || t.phase === 2) return this.tell('Your friends are playing. Wait for the next game.', 3);
    if (this.fight!.down) return;
    if (road) {
      const no = this.kept();
      if (no) return this.tell(no, 4);
      if (!this.awake) return this.tell(away, 4);
    } else if (!this.playmate()) return this.tell(!this.awake || this.playmate(true) ? away : `Nobody is near enough. Come within ${ASKED_WITHIN} m of a friend, or play on the open road from anywhere.`, 4);
    t.challenge(this.slot, road);
  }
  private answerTag(yes: boolean): void {
    if (this.hide.asks(this.slot)) return this.hide.answer(this.slot, yes);
    if (!this.tag.asks(this.slot)) return;
    const no = yes && this.tag.road ? this.kept() : '';
    if (no) return this.tell(no, 4);
    this.tag.answer(this.slot, yes);
  }
  /** Why I cannot be taken to the open road just now, or nothing. */
  private kept(): string {
    const hurry = this.hurry();
    return this.fight!.down ? 'You are down. Get up first, then play on the open road.' : hurry >= 0 ? `“${QUESTS[hurry].name}” is a race against time. Finish it first, then play on the open road.` : '';
  }
  /** Whether any friend is there to be asked, wherever they are. */
  private get awake(): boolean {
    return this.me!.friends.some((f) => !f.away);
  }
  /** Whether a friend is near enough to be asked (or `away`: near, whether they are awake or not). */
  private playmate(away = false): boolean {
    const me = this.me!;
    return me.friends.some((f) => (away || !f.away) && apart(f.x, f.z, me.x, me.z) <= ASKED_WITHIN);
  }
  /** Whether I play, or read how it ended: whatever else there is to say waits. */
  private get gaming(): boolean {
    return this.hide.plays(this.slot) || (this.tag.phase > 1 && this.tag.has(this.slot) && this.tagHud.closed !== this.tag.state[0]);
  }
  /** Off to the start: out of whatever I was at, on to the road, and on my motorbike. (Somebody who has just gone down gets up first;
   * and if a friend still sits on my motorbike, it comes as soon as they are off it.) */
  private lineUp(): void {
    const t = this.tag,
      me = this.me!,
      v = this.view!,
      mine = BIKE + this.slot;
    if (!t.plays(this.slot)) this.lining = this.lined = false;
    if (!this.lining || this.fight!.down) return;
    if (!this.lined) {
      this.dismiss();
      this.vista = null;
      if (this.film) this.wrap();
      this.clearDialogue();
      if (this.gifts!.spirit) this.gifts!.wake();
      if (this.circuit.active) this.circuit.toggle();
      this.maker.cancel();
      if (me.mode === 'ride') me.dismount();
      this.eras!.era = 0;
      const others = [0, 1, 2].filter((i) => t.plays(i) && i !== t.it),
        at = standAt(t.place, others.indexOf(this.slot) + 1, others.length);
      me.small = false;
      me.auto = null;
      me.put(at.x, ground(at.x, at.z), at.z);
      me.face = at.face;
      this.pressedAt = -9;
      this.lined = true;
      v.snap(at.face);
      v.warp = 1;
    }
    if (me.mode === 'ride' && me.steed === mine) this.lining = this.lined = false;
    else if (!me.taken(mine)) me.callBike();
  }
  private lining = false;
  private lined = false;
  /** Caught at speed: I roll on while I count. */
  private rolling = false;
  /** I must stand still. (Known only once the news that I am it has been told: until then I may be going very fast.) */
  private frozen = false;
  /** How tense the game is, for the music. */
  private tension = 0;
  private readonly sensed = { heat: 0, late: false, wind: false };
  /** When a key was last pressed that is not for moving about. */
  private pressedAt = -9;
  /** The game itself, over the whole world and with everything we have. The host judges. */
  private noGames(): void {
    this.tag = new Tag();
    this.hide = new Hide();
    this.things = [];
    this.thingsOf = this.rattled = -1;
    el('hide-blind').classList.remove('on');
    this.tagHud.reset();
    this.tagBeat = this.tension = 0;
    this.lining = this.lined = this.rolling = false;
  }
  /** I have just come (or come back), and do not know yet whether the others are in the middle of a game. */
  private late = false;
  private missed(what: string): void {
    this.late = false;
    this.soon(`Your friends are in the middle of ${what}. You can join the next game.`, 6);
  }
  /** The round of tag, and of hide and seek, that I was last seen playing. */
  private seats = [0, 0];
  /** Out of a game that goes on, and not by my own wish: the host had not heard from me for too long. */
  private unseated(k: number, g: Tag | Hide): void {
    const round = g.state[0];
    if (g.plays(this.slot)) this.seats[k] = round;
    else if (this.seats[k]) {
      if (g.phase === 2 && this.seats[k] === round && g.rows[this.slot][3] !== round) this.soon('You were away too long, so they play on without you. You can join the next game.', 6);
      this.seats[k] = 0;
    }
  }
  private playTag(dt: number): void {
    const t = this.tag,
      me = this.me!,
      now = this.realm!.clock,
      who = (i: number) => (i === this.slot ? 'You' : this.hooks.name(i));
    for (let i = 0; i < 3; i++) {
      const f = this.figures[i],
        p = i === this.slot ? (this.awayFor > 10 ? null : me) : f && this.absent[i] < 10 ? this.others[i] : null,
        at = this.spots[i];
      if (f && i !== this.slot) t.meet(i, this.hooks.name(i));
      this.runners[i] = p ? at : null;
      if (!p) continue;
      (at.x = p.x), (at.y = p.y), (at.z = p.z), (at.pace = i === this.slot ? me.speed : f!.speed), (at.aboard = i === this.slot ? (me.pillion?.steed ?? me.steed) : (this.others[i]!.seat ?? f!.steed)), (at.era = i === this.slot ? this.eras!.era : f!.aura & AURA.past ? -1 : f!.aura & AURA.future ? 1 : 0);
    }
    t.update(now, !this.slot, this.runners);
    this.unseated(0, t);
    const plays = t.plays(this.slot),
      it = plays && t.it === this.slot;
    const v = this.view!,
      left = plays ? Math.ceil(t.left(now)) : 0,
      wait = Math.ceil(t.waits(now)),
      opening = plays && t.opening(now);
    if (this.late && t.phase === 2 && !t.has(this.slot)) this.missed('a game of tag');
    for (const n of t.told) {
      if (n.kind === 'asked') this.late = false;
      if (!t.has(this.slot)) continue;
      const own = 'it' in n && n.it === this.slot;
      if (n.kind === 'asked') {
        if (t.asker === this.slot) this.tell(t.road ? 'You have asked for tag on the open road. Waiting for an answer…' : 'You have asked for a game of tag. Waiting for an answer…', 5);
        else {
          this.audio.playTwoTones(440, 660, 0.9, 0.1);
          rumble(0.4, 200);
        }
      } else if (n.kind === 'nobody') this.tell('No game of tag this time.', 3);
      else if (n.kind === 'off') this.tell('The game of tag is over: somebody left.', 4);
      else if (n.kind === 'over') {
        // (nobody has won when a runner has left)
        if (t.loser >= 0) this.audio.playTag?.(own ? 'lose' : 'win');
        if (t.loser >= 0 && !own) v.warp = 0.7;
        rumble(0.6, 300);
      } else if (n.kind === 'begun') {
        if (this.reading.startsWith('You have asked')) this.note = 0;
        if (t.road) (this.lining = true), (this.lined = false);
        // (whoever was speaking from somewhere is not heard out)
        if (this.beside() < 0) this.subT = 0, this.voices.hush();
        this.tagHud.stamp(
          own ? 'You are it' : t.road ? 'Get ready' : 'Run!',
          t.road ? (own ? `They start ${LEAD} m ahead. Everybody goes at once.` : `${who(n.it)} is it, ${LEAD} m behind you. Everybody goes at once.`) : own ? 'Count to ten, then get a friend inside your circle.' : `${who(n.it)} is it, and counts to ten.`,
          own
        );
        this.audio.playTag?.('start');
        rumble(0.4, 220);
      } else if (n.kind === 'close') {
        if (n.who === this.slot) {
          this.tagHud.stamp('So close!', `Second wind for ${SECOND_WIND} seconds.`, false, true);
          this.audio.playTag?.('close');
          rumble(0.5, 180);
          const k = me.mode === 'ride' && me.speed > ROLLS ? Math.max(1, Math.min(MOST, me.speed + PUSH) / me.speed) : 1;
          me.vx *= k;
          me.vz *= k;
          me.stamina = me.most;
          me.tired = false;
        } else if (it) this.tell(`${who(n.who)} slipped away, with a second wind.`, 2.5);
      } else {
        const p = this.runners[n.it],
          mine = own || n.by === this.slot,
          by = n.by < 0 ? null : this.runners[n.by];
        if (p) v.caught(by, p), v.burst(p.x, p.y + 1, p.z, 0xff6a4a, 46, 5);
        this.tagHud.stamp(own ? (by ? 'Caught!' : 'You are it') : n.by === this.slot ? 'Got them!' : `${who(n.it)} is it`, own ? (by ? `You are it. ${who(n.by)} is getting away.` : 'Whoever was it has left.') : by ? (n.by === this.slot ? `${who(n.it)} is it. Run!` : `Caught by ${who(n.by)}.`) : 'Whoever was it has left.', own);
        if (mine) this.audio.playTag?.(own ? 'caught' : 'got');
        else this.audio.playImpact(0.4); // (between two others, somewhere)
        if (own && me.mode === 'ride' && me.speed > ROLLS) {
          this.rolling = true;
          me.vx *= KEPT;
          me.vz *= KEPT;
        }
        if (mine) {
          v.punch = 0.9;
          v.shake = Math.max(v.shake, 0.6);
        }
        rumble(own ? 0.9 : mine ? 0.6 : 0.2, 260);
      }
    }
    t.told.length = 0;
    // the count before the chase, the last half minute, and the last ten seconds
    this.lineUp();
    if (!it || !wait) this.rolling = false;
    this.frozen = plays && !!wait && !this.rolling && (it || (t.road && opening));
    const wind = t.wind(this.slot, now) > 0;
    me.zeal = it || wind ? ZEAL : 1;
    me.fleet = this.rolling ? Math.max(30, me.speed) : plays && !it && !wind ? FLEET : MOST;
    const beat = opening ? (it || wait <= 3 ? wait : 0) : left <= 30 ? left : 0;
    if (plays && beat !== this.tagBeat) {
      if (opening) {
        if (beat) this.audio.playPulse(beat > 3 ? 440 : 550, 0.07, 'triangle');
      } else if (this.tagBeat && !left) this.tagBeat = 0;
      else if (this.tagBeat && !beat) {
        this.tagHud.stamp('Go!', it ? 'Get a friend inside your circle.' : `${who(t.it)} is coming.`, it, t.road);
        this.audio.playTag?.('go');
        rumble(0.5, 160);
      } else if (beat === 30) this.tell('Thirty seconds left. Don’t be it at 0:00.', 4);
      else if (beat && beat <= 10) this.audio.playPulse(beat > 3 ? 660 : 880, 0.07, 'triangle');
    }
    this.tagBeat = plays ? beat : 0;
    // being hunted is felt
    const by = plays && !it ? this.runners[t.it] : null,
      dx = by ? gap(me.x, by.x) : 0,
      dz = by ? gap(me.z, by.z) : 0,
      far = Math.hypot(dx, dz),
      felt = HUNTED + COMING * (by?.pace ?? 0),
      look = v.sees,
      flat = Math.hypot(look.x, look.z) * far || 1,
      heat = by && by.era === this.eras!.era && !this.film ? Math.max(0, Math.min(1, (felt - far) / (felt - CIRCLE))) : 0;
    this.tagSide[0] = 50 + (50 * (dz * look.x - dx * look.z)) / flat;
    this.tagSide[1] = 50 - (50 * (dx * look.x + dz * look.z)) / flat;
    // (and whoever hunts hears how near they are)
    let near = heat;
    if (it) for (let i = 0; i < 3; i++) {
      const p = i !== this.slot && t.plays(i) ? this.runners[i] : null;
      if (p && p.era === this.eras!.era) near = Math.max(near, 0.7 * Math.min(1, (HUNTED + COMING * me.speed - apart(p.x, p.z, me.x, me.z)) / HUNTED));
    }
    const late = plays && !opening && left <= 30;
    this.tension = plays ? (opening ? 0.25 : Math.max(late ? 1 - left / 200 : 0, 0.35 + 0.65 * near)) : 0;
    this.sensed.heat = heat;
    this.sensed.late = late;
    this.sensed.wind = wind;
    v.chase = plays ? this.sensed : null;
    // (the circle lies under the feet we see, not where a friend's last word put them)
    v.tag = t.phase === 2 ? { it: t.it === this.slot ? this.runners[t.it] : this.runners[t.it] && this.figures[t.it], ready: !t.waits(now), charge: 1 - t.waits(now) / (opening ? t.opens : GRACE), mine: it, reach: reach(this.runners[t.it]?.pace), who: t.it, plays: t.state[4] } : null;
    this.tagHud.draw({ tag: t, hide: this.hide, slot: this.slot, now, name: (i) => t.names[i] || this.hooks.name(i), colours: PLAYER_COLORS, dt, heat, side: this.tagSide, busy: this.calling > 0 || this.crossing, near: t.phase === 3 && this.playmate(), there: t.phase === 3 && this.awake, kept: t.phase === 1 && t.road ? this.kept() : '', home: this.home, fight: (t.phase === 1 || t.phase === 3) && this.fending ? this.fightKeys : null });
    const label = plays || (t.phase === 1 && t.asker === this.slot) ? 'Stop playing tag' : t.asks(this.slot) ? 'Play tag: yes' : 'Play tag';
    this.text('world-tag-word', label);
    el('world-tag-road').hidden = label !== 'Play tag';
  }
  // ── hide and seek ──────────────────────────────────────────────────────
  private hide = new Hide();
  /** The things that are only things in this round, and which of them have been looked at. */
  private things: { x: number; z: number; look: number; face: number; gone: boolean }[] = [];
  private thingsOf = -1;
  private rattled = -1;
  /** I count, with my eyes shut. */
  private shuts = false;
  /** Whether where this friend is must not be told. (Who strays too far from where it began can be seen by everybody.) */
  private secret(i: number): boolean {
    const f = this.figures[i];
    return !!f && this.hide.hides(i) && apart(f.x, f.z, this.hide.x, this.hide.z) <= WITHIN;
  }
  /** From the quick messages: ask whoever is near, or leave the game under way. */
  private seekers(): void {
    const h = this.hide,
      me = this.me!;
    this.calling = 0;
    if (h.plays(this.slot) || (h.phase === 1 && h.asker === this.slot)) return h.quit(this.slot);
    if (h.asks(this.slot)) return h.answer(this.slot, true);
    if (h.active || this.tag.phase === 1 || this.tag.phase === 2) return this.tell('A game is under way. Wait for it to end.', 3);
    if (this.fight!.down) return;
    if (!me.friends.some((f) => !f.away && apart(f.x, f.z, me.x, me.z) <= HIDE_NEAR)) return this.tell(`Nobody is near enough. Come within ${HIDE_NEAR} m of a friend to play.`, 4);
    h.challenge(this.slot);
  }
  /** It is played on foot, with no powers: E is for becoming something else. */
  private hideKeys(jp: Set<string>): void {
    if (jp.has('KeyE') && this.hide.hides(this.slot) && this.calling <= 0) {
      this.hide.change(this.slot);
      this.audio.playPulse(520, 0.06, 'sine');
    }
    // (whoever still sits on something may get down)
    for (const k of borne(this.me!.mode) ? ['KeyE', 'KeyU', 'KeyV', 'KeyO', 'KeyQ'] : ['KeyE', 'KeyU', 'KeyV', 'KeyO', 'KeyQ', 'KeyB', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'KeyM']) jp.delete(k);
  }
  private playHide(): void {
    const h = this.hide,
      me = this.me!,
      v = this.view!,
      now = this.realm!.clock,
      who = (i: number) => (i === this.slot ? 'You' : this.hooks.name(i));
    h.update(now, !this.slot, this.runners);
    this.unseated(1, h);
    const plays = h.plays(this.slot),
      wait = Math.ceil(h.waits(now)),
      left = Math.ceil(h.left(now));
    if (this.late && h.phase === 2 && !h.has(this.slot)) this.missed('hide and seek');
    for (const n of h.told) {
      if (n.kind === 'asked') this.late = false;
      if (!h.has(this.slot)) continue;
      if (n.kind === 'asked') {
        if (h.asker === this.slot) this.tell('You have asked for hide and seek. Waiting for an answer…', 5);
        else this.audio.playTwoTones(440, 660, 0.9, 0.1), rumble(0.4, 200);
      } else if (n.kind === 'nobody') this.tell('No hide and seek this time.', 3);
      else if (n.kind === 'begun') {
        if (this.reading.startsWith('You have asked')) this.note = 0;
        this.dismiss();
        if (this.film) this.wrap();
        if (this.gifts!.spirit) this.gifts!.wake();
        if (me.mode === 'ride') me.dismount();
        if (h.seeker !== this.slot) this.tagHud.stamp('Hide!', `You are ${GUISES[h.guise(this.slot)]}. Stand still among the others.`, false);
        this.audio.playTag?.('start');
        rumble(0.4, 220);
      } else if (n.kind === 'found') {
        const p = this.runners[n.who],
          secs = Math.max(1, Math.round(SEEK - this.sought));
        if (p) v.burst(p.x, p.y + 1, p.z, 0xffd98a, 40, 4);
        this.tagHud.stamp(n.who === this.slot ? 'Found!' : `Found ${who(n.who)}!`, h.phase === 2 ? (n.who === this.slot ? 'Now help to look for the other one.' : h.hides(this.slot) ? 'Only you are left.' : 'One more to find.') : `Hidden for ${secs} second${secs > 1 ? 's' : ''}.`, n.who === this.slot);
        this.audio.playTag?.(n.who === this.slot ? 'caught' : 'got');
        rumble(0.6, 260);
      } else if (n.kind === 'takes') {
        this.tagHud.stamp(n.who === this.slot ? 'You look now!' : `${who(n.who)} looks now`, n.who === this.slot ? 'The seeker has left. Count, then look.' : 'The seeker has left. Stay hidden.', false);
        this.audio.playTag?.('start');
      } else {
        const free = [0, 1, 2].filter((i) => h.has(i) && i !== h.seeker && !h.found(i));
        if (free.length && this.sought <= 0.5) {
          this.tagHud.stamp(free.includes(this.slot) ? 'Never found!' : 'Time is up', free.includes(this.slot) ? 'You win.' : `${free.map((i) => `${who(i)} was ${GUISES[(h.rows[i][4] + h.round + i * 2) % GUISES.length]}`).join(', ')}.`, false);
          this.audio.playTag?.(free.includes(this.slot) ? 'win' : 'lose');
        } else if (n.left) this.tell('Hide and seek is over: somebody left.', 4);
        if (me.friends.length) this.soon(`Another round? ${this.touching ? 'Tap “Call · Games”, then Hide and seek' : 'Press Y, then 9'}. The next one looks.`, 5);
      }
    }
    h.told.length = 0;
    if (h.phase === 2) this.sought = h.left(now);
    this.shuts = plays && h.seeker === this.slot && wait > 0;
    if (this.shuts) this.frozen = true;
    el('hide-blind').classList.toggle('on', this.shuts);
    if (this.shuts) this.text('hide-count', String(wait));
    // the things stand there from the first moment, and vanish when somebody who looks has come right up to them
    if (h.phase === 2 && this.thingsOf !== h.round) {
      const r = this.realm!;
      this.thingsOf = h.round;
      this.things = decoys(h.round, h.x, h.z, (x, z) => ground(x, z) > 0.2 && !r.hidden(x, z) && r.built(x, z).every((s) => outside(s, x, z, { nx: 0, nz: 0 }) > 1)).map((d) => ({ ...d, gone: false }));
    }
    if (h.phase !== 2) this.rattled = -1;
    else if (!wait) for (const d of this.things) if (!d.gone) for (let i = 0; i < 3; i++) {
      const p = h.seeks(i) ? this.runners[i] : null;
      if (!p || apart(p.x, p.z, d.x, d.z) > TOUCH) continue;
      d.gone = true;
      v.burst(d.x, ground(d.x, d.z) + 0.6, d.z, 0xcbb9a0, 18, 2.4);
      this.audio.playImpact(0.3);
      break;
    }
    // in the last minute whoever still hides gives themselves away a little
    const beat = h.phase === 2 && !wait && left <= 60 ? Math.floor(left / RATTLE) : -1;
    if (beat >= 0 && beat !== this.rattled && plays) for (let i = 0; i < 3; i++) {
      const p = h.hides(i) ? this.runners[i] : null;
      if (!p) continue;
      v.burst(p.x, p.y + 1, p.z, 0xffd98a, 14, 2);
      this.audio.playTwoTones(880, 1174, 0.35, 0.1 / (1 + apart(p.x, p.z, me.x, me.z) / 18));
    }
    this.rattled = beat;
    if (h.phase === 2) for (let i = 0; i < 3; i++) this.guises[i] = h.guise(i);
    v.hiding = h.phase === 2 ? { round: h.round, guises: this.guises, things: this.things } : null;
    this.text('world-hide-word', plays || (h.phase === 1 && h.asker === this.slot) ? 'Stop hide and seek' : h.asks(this.slot) ? 'Hide and seek: yes' : 'Hide and seek');
  }
  private sought = 0;
  private guises = [-1, -1, -1];
  private hideLine(): { goal: string; beside: string; to: { x: number; z: number } | null } {
    const h = this.hide,
      me = this.me!,
      wait = Math.ceil(h.waits(this.realm!.clock)),
      out = apart(me.x, me.z, h.x, h.z) > WITHIN,
      more = [0, 1, 2].filter((i) => h.hides(i)).length;
    if (h.hides(this.slot)) return out
      ? { goal: 'Too far away: everybody can see your name. Go back.', beside: ' ', to: { x: h.x, z: h.z } }
      : { goal: wait ? `Hide! They look in ${wait} seconds.` : 'Keep still. They must not come right up to you.', beside: `You are ${GUISES[h.guise(this.slot)]}. ${this.touching ? 'Tap Change' : this.worded('Press E')} to be something else.`, to: null };
    return { goal: wait ? 'Count. The others are hiding.' : `Walk right up to anything that might be ${more > 1 ? 'one of them' : 'somebody'}.`, beside: `They are within ${WITHIN} m of where you began.`, to: out ? { x: h.x, z: h.z } : null };
  }
  private get home(): string {
    return this.touching ? 'The map takes you home.' : this.worded('The map (Tab) takes you home.');
  }
  /** Nobody aims from a saddle or a driver's seat: there the button for it looks behind. */
  private get looksBack(): boolean {
    const me = this.me!;
    return me.mode === 'ride' && (!me.pillion || !!me.pillion.car);
  }
  /** Whether I am it, and must still stand and count; on the open road everybody waits for the start. */
  private get counting(): boolean {
    if (this.shuts) return true;
    if (this.tag.road && this.tag.plays(this.slot) && this.tag.opening(this.realm!.clock)) return true;
    return this.tag.it === this.slot && this.tag.plays(this.slot) && this.tag.waits(this.realm!.clock) > 0;
  }
  /** What the lines at the top say while you play, and where the arrow leads: whoever is it is shown the nearest of the others. */
  private tagLine(): { goal: string; beside: string; to: { x: number; z: number } | null } {
    const t = this.tag,
      me = this.me!,
      now = this.realm!.clock,
      wait = Math.ceil(t.waits(now)),
      mine = t.it === this.slot,
      era = this.eras!.era;
    let who = mine ? -1 : t.it,
      d0 = Infinity;
    // (those in another time only when nobody is in this one)
    if (mine) for (let i = 0; i < 3; i++) {
      const p = this.runners[i],
        d = p && i !== this.slot && t.plays(i) ? apart(p.x, p.z, me.x, me.z) + (p.era === era ? 0 : 1e5) : Infinity;
      if (d < d0) (who = i), (d0 = d);
    }
    const p = who < 0 ? null : this.runners[who],
      name = who < 0 ? '' : this.hooks.name(who),
      // (how far off they are stands beside their name)
      where = !p || p.era === era ? ' ' : `${name} is in ${p.era ? ERAS[p.era as Era].name.toLowerCase() : 'our own time'}.${mine ? ' Ride up a ramp to follow.' : ''}`;
    // (in one saddle nobody is caught)
    const by = mine ? [0, 1, 2].find((i) => i !== this.slot && t.plays(i) && together(this.runners[i], this.runners[this.slot])) : together(this.runners[t.it], this.runners[this.slot]) ? t.it : undefined;
    if (by !== undefined && !t.opening(now)) {
      const other = this.hooks.name(by);
      return { goal: mine ? `You are it, and share a ride with ${other}.` : `${other} is it, and you share a ride.`, beside: mine ? `To catch ${other}, one of you must get down first.` : 'Nobody is caught in one saddle. If one of you gets down, run!', to: null };
    }
    return mine
      ? { goal: wait ? (this.rolling ? 'You are it. Your circle is waking…' : 'You are it. Wait…') : 'You are it! Get a friend inside your circle.', beside: where, to: wait ? null : p && p.era !== era ? this.nearRamp(me) : p }
      : { goal: `${name} is it. ${!wait ? 'Stay out of the circle.' : t.road && t.opening(now) ? 'Wait for the go.' : 'Run, ride or fly!'}`, beside: where, to: null };
  }
  /** Places pointed at, for the picture. */
  private beacons(dt: number): { x: number; z: number; hue: number }[] {
    this.beams.length = 0;
    for (let i = 0; i < 3; i++) {
      const s = this.signs[i];
      if ((this.pinged[i] -= dt) > 0 && s.length) this.beams.push({ x: beside(s[4], this.me!.x), z: beside(s[5], this.me!.z), hue: parseInt(PLAYER_COLORS[i].slice(1), 16) });
    }
    return this.beams;
  }
  private beams: { x: number; z: number; hue: number }[] = [];

  /** In a menu, on another tab, or cut off. */
  private gone(i: number): boolean {
    return this.lying[i] < 0 || this.hooks.quiet(i) > 2.5;
  }
  private report(): void {
    const m = this.me!,
      f: Figure = { x: m.x, y: m.y, z: m.z, face: m.face, mode: MODES.indexOf(m.mode), speed: m.speed, small: m.small, flip: m.flip, layer: m.layer, steed: m.steed, swing: this.fight!.swing ? this.fight!.combo * 10 + this.fight!.swing : this.fight!.flare ? 10 + this.fight!.flare : 0, roll: this.fight!.roll, down: this.fight!.down > 0, arm: this.fight!.arm, tune: this.playing ? this.tune : -1, aura: this.aura(), pitch: m.pillion ? m.pillion.steed - BIKE : m.pitch, spin: m.spin, fly: m.fly, spirit: this.gifts!.spirit, bare: this.fight!.bare, rings: this.fight!.charge >= RINGS_AT, winds: this.fight!.charge > 0.12 },
      axe = this.fight!.thrown,
      stones = this.realm!.stones[this.slot],
      out = [this.serial, f.x, f.y, f.z, f.face, f.mode, f.speed, +f.small, +f.flip, f.layer, f.steed];
    // On foot these two motion channels are free. Share the pull-up and
    // the height of the lip so friends see the hands catch the same edge.
    if (m.mode === 'climb') {
      f.pitch = m.mantle;
      f.spin = m.hold ? m.hold.y1 - m.y : 99;
    } else if (f.roll) f.spin = m.dash.x * Math.sin(m.face) + m.dash.z * Math.cos(m.face) < 0 ? -1 : 1;
    else if (this.fight!.diving) {
      f.pitch = -1;
      f.spin = m.clearance;
    } else if (m.mode === 'walk') f.pitch = this.fight!.shock;
    this.figures[this.slot] = f;
    for (let i = 0; i < STONES; i++) out.push(stones[i]?.x ?? 0, stones[i]?.y0 ?? -999, stones[i]?.z ?? 0);
    // (seconds left on the ground, or −1 while in a menu)
    out.push(f.swing, f.roll, f.down ? 0.1 + this.fight!.left : -this.aside, f.arm, f.tune, f.aura, f.pitch, f.spin, +f.fly, f.spirit?.x ?? 0, f.spirit?.y ?? 0, f.spirit?.z ?? 0, f.spirit?.face ?? 0);
    out.push(axe?.arm ?? -1, axe ? ['out', 'stuck', 'back'].indexOf(axe.state) : 0, axe?.x ?? 0, axe?.y ?? 0, axe?.z ?? 0, axe?.face ?? 0, this.fire?.x ?? NOWHERE, this.fire?.z ?? NOWHERE);
    this.messages[this.slot] = out;
    const quick = m.speed >= FAST && !m.pillion && (m.mode === 'ride' || m.mode === 'carpet' || m.mode === 'glide' || m.mode === 'air'),
      now = this.ran ?? 0,
      was = (this.rose ??= [m.y, now]),
      // (up a row of boards the machine has no speed upward of its own: what it rose since the last picture tells)
      up = !m.on && !m.ramping ? (m.grounded ? 0 : m.vy) : now > was[1] ? Math.max(-34, Math.min(34, (m.y - was[0]) / (now - was[1]))) : 0;
    (this.goings ??= [[], [], []])[this.slot] = quick ? [now, m.vx, up, m.vz] : STILL;
    was[0] = m.y;
    was[1] = now;
    this.seatThem();
    this.signs[this.slot] = [+!!this.flag, this.flag?.x ?? 0, this.flag?.z ?? 0, this.pings, this.pointed.x, this.pointed.z];
  }
  /** Whoever sits behind is where the seat is: their own word of it is a tenth of a second old, thirty metres of road at full speed. */
  private seatThem(): void {
    for (let i = 0; i < 3; i++) {
      const o = i === this.slot ? null : this.others[i],
        f = this.figures[i];
      if (!o || !f || o.seat === undefined) continue;
      const d = this.figures.find((g, k) => g && k !== i && g.steed === o.seat && MODES[g.mode] === 'ride');
      if (!d) continue;
      const [side, back] = d.car ? [0.44, 0] : [0, 0.5];
      f.x = o.x = beside(d.x, this.me!.x) + Math.cos(d.face) * side - Math.sin(d.face) * back;
      f.z = o.z = beside(d.z, this.me!.z) - Math.sin(d.face) * side - Math.cos(d.face) * back;
      f.y = o.y = d.y;
      f.face = d.face;
      f.speed = d.speed;
    }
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
    return (this.eras!.era < 0 ? AURA.past : this.eras!.era ? AURA.future : 0) | (m.driving || m.pillion?.car ? AURA.car : 0) | (m.driving && m.rally.brake ? AURA.brake : 0) |
      (m.driving && m.rally.reverse ? AURA.reverse : 0) | (this.fight!.guard ? AURA.guard : 0) | (m.acting > 0 ? (m.act + 1) * AURA.deed : (this.lens?.gesture ?? -1) >= 0 ? (this.lens!.gesture + 1) * AURA.deed : 0) | (m.ghost > 0 ? AURA.ghost : 0) | (m.great > 0 ? AURA.great : 0) | (m.veil > 0 ? AURA.veil : 0) | (this.fight!.shield > 0 ? AURA.shield : 0) | (this.raised > 0 ? AURA.raised : 0) | (m.feather > 0 ? AURA.feather : 0) | (this.gifts!.spirit ? AURA.astral : 0) | (this.fight!.aiming ? AURA.aim : 0) | (m.pillion ? AURA.pillion : 0) | (m.rush > 0 ? AURA.rush : 0) | (m.skid > 0 ? AURA.skid : 0) | (this.fight!.whirl > 0 ? AURA.whirl : 0) | (this.horn > 0 ? AURA.horn : 0) | (this.fight!.bare ? AURA.bare : 0) | (this.fight!.charge >= RINGS_AT || this.fight!.beam >= RINGS_AT || (this.fight!.flare > 0 && this.beamed) ? AURA.rings : 0) | (this.fight!.charge > 0.12 || this.fight!.beam > 0.12 ? AURA.winds : 0) | (this.surya!.on ? AURA.radiant : 0);
  }
  private horn = 0;
  /** Past, present and future, by motorbike; and whether the question of which is on the glass. */
  private eras: Eras | null = null;
  private crossing = false;
  /** Tag with friends, and who is here to play it. */
  private tag = new Tag();
  private readonly tagHud = new TagHud(
    (yes) => this.answerTag(yes),
    (road) => this.tagged(road)
  );
  private tagBeat = 0;
  private tagSide: [number, number] = [50, 100];
  private runners: (Runner | null)[] = [null, null, null];
  private spots: Runner[] = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, era: 0 }));
  /** The sun in you, the island in the sky, whether my own save knows all its lessons, and what there is in reach of my hand. */
  private surya: Surya | null = null;
  private islet: Islet | null = null;
  private learnt = false;
  private thing: IsletThing | null = null;
  /** The creatures of the old tales, and the one in reach, or −1. */
  private beasts = new Menagerie();
  private creature = -1;
  /** Which creatures each of us has called (a bit for each), and where they are. */
  private palsOf = [0, 0, 0];
  private company: Company[] = [];
  /** Whether the light last thrown was a beam (for friends' pictures). */
  private beamed = false;
  /** The errand that runs against the clock just now, or −1. */
  private hurry(): number {
    const r = this.realm!;
    return QUESTS.findIndex((q, i) => q.limit && r.questStage(i) === 1 && r.questLeft(i) > 0);
  }
  /** A place marked on the map by hand, and where the line at the top leads, fighting or not. */
  private flag: { x: number; z: number; place?: number } | null = null;
  private goal: { x: number; z: number } | null = null;
  private rideThere(): void {
    const me = this.me!,
      to = this.goal;
    if (me.auto) return me.rideTo(null);
    if (!to) return this.say('Nowhere to ride to. Click the map (Tab) to set a marker.', 4);
    if (apart(to.x, to.z, me.x, me.z) < 20) return this.say('You are there already.', 3);
    if (me.driving || me.mode !== 'ride' || me.steed !== BIKE + me.slot) me.callBike(); // (a wyrm goes where it is pointed: only the machine is told the way)
    if (me.mode !== 'ride') return;
    me.rideTo(to);
    this.say('The motorbike knows the way. Shift hurries it. Steer, and it is yours again.', 5);
  }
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
  /** A nearby driver with a vacant passenger seat, or −1. */
  private lift(): number {
    const me = this.me!;
    if (me.mode !== 'walk' || me.small) return -1;
    return this.figures.findIndex((f, i) => f && i !== this.slot && !f.down && !this.gone(i) && MODES[f.mode] === 'ride' && f.steed >= BIKE &&
      Math.hypot(f.x - me.x, f.z - me.z) < 3.2 && Math.abs(f.y - me.y) < 2 && me.seatFree(f.steed));
  }
  /** I went over the world's seam: everything told by its place near me goes along, before anything is drawn. */
  private overSeam(dx: number, dz: number): void {
    this.fight!.shift(dx, dz);
    this.gifts!.shift(dx, dz);
    for (const c of this.company) for (const p of c.pals) (p.x += dx), (p.z += dz);
    for (let i = 0; i < 3; i++) this.bring(i);
    this.hearths();
    this.view!.shift(dx, dz);
  }
  /** Friends are known by the numbers nearest to mine, whichever side of the seam they are on: figure, spirit, axe and all. */
  private bring(i: number): void {
    const f = i === this.slot ? null : this.figures[i],
      me = this.me!;
    if (!f) return;
    const far = (a: number, b: number): number => (Math.abs(a - b) > HALF ? beside(a, b) - a : 0),
      dx = far(f.x, me.x),
      dz = far(f.z, me.z);
    if (dx || dz) for (const p of [f, f.spirit, f.axe, this.stood[i], this.others[i]]) if (p) (p.x += dx), (p.z += dz);
  }
  /** Seconds since each friend's last word. */
  private meet(dt: number): void {
    const r = this.realm!,
      me = this.me!;
    me.friends.length = 0;
    this.ran = (this.ran ?? 0) + dt;
    this.goings ??= [[], [], []];
    this.reckons ??= [];
    for (let i = 0; i < 3; i++) {
      if (i === this.slot) continue;
      const m = this.messages[i],
        old = this.figures[i];
      if (!this.hooks.here(i) || m[0] !== this.serial) {
        this.figures[i] = this.stood[i] = null;
        r.stones[i].length = 0;
        continue;
      }
      this.bring(i);
      const mx = beside(m[1], me.x),
        mz = beside(m[3], me.z);
      const wasPlunge = old && MODES[old.mode] === 'walk' && old.pitch >= PLUNGE.min;
      // where they are by now, if they are fast; else where they said they were
      const by = (this.reckons![i] ??= new Reckon()),
        fast = by.tell(mx, m[2], mz, this.goings![i], this.ran!, this.hooks.lag?.(i) ?? 0),
        px = fast ? by.x : mx,
        py = fast ? by.y : m[2],
        pz = fast ? by.z : mz,
        near = old && Math.hypot(px - old.x, pz - old.z) < Math.max(9, m[6] * 0.3), // (a fast motorbike is far on by the next message)
        k = near ? 1 - Math.exp(-(fast ? 9 : 14) * dt) : 1,
        f = old ?? ({ x: px, y: py, z: pz, face: m[4], steed: -1 } as Figure);
      if (!old) this.known.add(this.hooks.name(i));
      if (!old) {
        const off = Math.hypot(mx - me.x, mz - me.z),
          lost = !!this.slot && !i && off > 60 && !this.seen.has('afar'),
          text = `${this.hooks.name(i)} is here in the world with you${lost ? `, ${Math.round(off / 5) * 5} m ${compass(mx - me.x, mz - me.z)}. ${this.touching ? 'Tap the map' : 'Open the map (Tab)'} and pick their name to travel there` : ''}.`;
        if (lost) this.seen.add('afar');
        // (whose world this is, is read out first)
        if (this.note > 0) this.soon(text, lost ? 8 : 4);
        else this.tell(text, lost ? 8 : 4);
      }
      if (fast && near) (f.x += by.vx * dt), (f.z += by.vz * dt);
      f.x += (px - f.x) * k;
      f.y += (py - f.y) * (near ? 1 - Math.exp(-14 * dt) : 1);
      f.z += (pz - f.z) * k;
      const turn = m[4] - f.face;
      f.face = fast && near ? f.face + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt)) : m[4];
      [f.mode, f.speed] = [m[5], m[6]];
      f.small = !!m[7];
      f.flip = !!m[8];
      f.layer = m[9];
      // A beast stands where its rider got down.
      if (!(f.aura & AURA.car) && f.steed >= 0 && f.steed !== m[10]) me.left(f.steed, f);
      f.steed = m[10];
      // where they last stood firmly: whoever travels to them arrives there
      if ((f.mode === 0 || MODES[f.mode] === 'ride') && !f.flip && !f.small && (Math.abs(m[2] - f.y) < 0.04 || !this.stood[i])) this.stood[i] = { x: mx, y: m[2], z: mz, layer: m[9] };
      const more = 11 + STONES * 3;
      // (messages come fifteen times a second: between them, a swing and a roll run on by themselves)
      if (m !== this.heard[i]) [f.swing, f.roll] = [m[more], m[more + 1]];
      else [f.swing, f.roll] = [f.swing % 10 > dt ? f.swing - dt : 0, Math.max(0, f.roll - dt)];
      this.heard[i] = m;
      this.lying[i] = m[more + 2];
      this.absent[i] = this.gone(i) ? this.absent[i] + dt : 0;
      f.down = this.lying[i] > 0;
      if (m[more + 5] & AURA.horn && !(f.aura & AURA.horn)) this.honk(f.x, f.z);
      [f.arm, f.tune, f.aura, f.pitch, f.spin] = [m[more + 3], m[more + 4], m[more + 5], m[more + 6], m[more + 7]];
      f.car = !!(f.aura & AURA.car);
      if (!wasPlunge && MODES[f.mode] === 'walk' && f.pitch >= PLUNGE.min && f.pitch <= PLUNGE.max) {
        // Damage comes through shared progress. Only the host applies the push.
        if (!this.slot || !this.hooks.here(0)) r.camps.shockwave(m[1], m[2], m[3], f.pitch);
        this.view!.wave(mx, m[2], mz, f.pitch, 0xffd274);
      }
      f.fly = !!m[more + 8];
      if (f.aura & AURA.astral) {
        const s = (f.spirit ??= { x: f.x, y: f.y, z: f.z, face: f.face }),
          e = 1 - Math.exp(-14 * dt);
        s.x += (beside(m[more + 9], me.x) - s.x) * e;
        s.y += (m[more + 10] - s.y) * e;
        s.z += (beside(m[more + 11], me.z) - s.z) * e;
        s.face = m[more + 12];
      } else f.spirit = null;
      f.bare = !!(f.aura & AURA.bare);
      f.rings = !!(f.aura & AURA.rings);
      f.winds = !!(f.aura & AURA.winds);
      if (m[more + 13] < 0) f.axe = null;
      else {
        const x = (f.axe ??= { arm: 0, how: 0, x: beside(m[more + 15], me.x), y: m[more + 16], z: beside(m[more + 17], me.z), face: 0 }),
          e = 1 - Math.exp(-18 * dt);
        [x.arm, x.how, x.face] = [m[more + 13], m[more + 14], m[more + 18]];
        x.x += (beside(m[more + 15], me.x) - x.x) * e;
        x.y += (m[more + 16] - x.y) * e;
        x.z += (beside(m[more + 17], me.z) - x.z) * e;
      }
      if (f.steed >= 0 && f.steed === me.steed && i < this.slot) me.dismount();
      this.figures[i] = f;
      // Judged by where they said they are (or, if they are fast, have come to since), not by where the picture has caught up to.
      const o = (this.others[i] ??= { x: 0, y: 0, z: 0, mode: 'walk', layer: 0, small: false, flip: false });
      [o.x, o.y, o.z, o.layer, o.small, o.flip] = [px, py, pz, m[9], !!m[7], !!m[8]];
      o.mode = MODES[m[5]] ?? 'walk';
      o.down = f.down;
      o.away = this.gone(i);
      o.slot = i;
      o.seat = f.steed === -1 && (f.aura & AURA.pillion) && Number.isInteger(f.pitch) && f.pitch >= 0 && f.pitch < RIDES.length - BIKE ? BIKE + f.pitch : undefined;
      o.tune = f.tune;
      o.still = o.mode === 'walk' && m[6] < STILL_AT;
      o.blaze = !!(f.aura & AURA.radiant);
      me.friends.push(o);
      if (!old && !this.seen.has('tag')) {
        this.seen.add('tag');
        this.soon(`${this.touching ? 'Tap “Call · Games”' : 'Press Y'} to call to your friends, or to play tag.`, 5);
      }
      const mine = r.stones[i],
        want = [0, 1, 2].filter((s) => m[12 + s * 3] > -900);
      if (want.length !== mine.length || want.some((s, n) => Math.abs(gap(mine[n].x, m[11 + s * 3])) + Math.abs(mine[n].y0 - m[12 + s * 3]) + Math.abs(gap(mine[n].z, m[13 + s * 3])) > 0.02)) {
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
    const which: SharedField = {
      key: 'worldId',
      kind: 'host',
      get: () => [this.id],
      set: (v) => {
        if (this.slot && Array.isArray(v) && isId(v[0])) this.id = v[0];
      },
    };
    const marks: SharedField = {
      key: 'worldMarks',
      kind: 'max',
      // (nothing, until theirs have come: even an empty world must arrive once, to count from)
      get: () => (this.realm && (!this.slot || this.guest?.base) ? this.realm.marks.slice() : this.early),
      set: (v) => {
        if (!Array.isArray(v) || v.length > MARKS || !v.every(Number.isFinite)) return;
        if (!this.slot) this.realm?.merge(v as number[]);
        else if (!this.realm || !this.guest) this.early = v as number[];
        else if (this.guest.base) this.realm.merge(v as number[]);
        else this.welcome(v as number[]);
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
          if (MODES[m[5]] && [0, 1, 2].includes(m[9]) && Number.isInteger(m[10]) && m[10] >= -1 && m[10] < RIDES.length && ARMS[m[14 + STONES * 3]] && (m[15 + STONES * 3] === -1 || TUNES[m[15 + STONES * 3]]) && (m[24 + STONES * 3] === -1 || ARMS[m[24 + STONES * 3]]?.family === AXE) && [0, 1, 2].includes(m[25 + STONES * 3])) this.messages[i] = m;
        },
      })
    );
    // (a row of their own, so that whoever has an older page open still sees everybody)
    const goings = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldGoing' + i,
        kind: 'any',
        get: () => (this.goings?.[i] ?? STILL) as number[],
        set: (v) => {
          if (i !== this.slot && isGoing(v)) (this.goings ??= [[], [], []])[i] = v;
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
    const signs = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldSign' + i,
        kind: 'any',
        get: () => this.signs[i],
        set: (v) => {
          if (!Array.isArray(v) || v.length !== 6 || !v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e5)) return;
          // (my own, from before I left: I count on from there, or my next one would not be news)
          if (i === this.slot) return void (this.pings = Math.max(this.pings, v[3] as number));
          const was = this.signs[i];
          this.signs[i] = v as number[];
          if (was.length && this.signs[i][3] > was[3]) this.ping(i);
        },
      })
    );
    const deer: SharedField = {
      key: 'worldDeer',
      kind: 'host',
      get: () => this.deed?.quarry?.report() ?? [],
      set: (v) => {
        if (this.slot && Array.isArray(v)) this.deed?.quarry?.hear(v as number[]);
      },
    };
    const game: SharedField = {
      key: 'worldHunt',
      kind: 'host',
      get: () => this.realm?.quarry.report() ?? [],
      set: (v) => {
        if (this.slot && this.realm && Array.isArray(v)) this.realm.quarry.hear(v as number[]);
      },
    };
    const blows = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldHunt' + i,
        kind: 'any',
        get: () => this.realm?.quarry.blows(i) ?? [],
        set: (v) => {
          // (my own too: after a reload the others still know what I had done)
          if (this.realm && Array.isArray(v)) this.realm.quarry.struck(i, v as number[]);
        },
      })
    );
    const islet: SharedField = {
      key: 'worldIslet',
      kind: 'max',
      get: () => this.islet?.marks.slice() ?? [],
      set: (v) => {
        if (this.islet && Array.isArray(v) && v.length === ISLET_MARKS && v.every(Number.isFinite)) this.islet.hear(v as number[]);
      },
    };
    const eras: SharedField = {
      key: 'worldEras',
      kind: 'max',
      get: () => this.eras?.marks.slice() ?? [],
      set: (v) => this.eras?.hear(v),
    };
    const tag: SharedField = {
      key: 'worldTag',
      kind: 'host',
      get: () => (this.realm ? this.tag.state : []),
      set: (v) => {
        if (this.slot && this.realm) this.tag.hear(v);
      },
    };
    const tags = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldTag' + i,
        kind: 'any',
        get: () => (this.realm ? this.tag.rows[i] : []),
        set: (v) => {
          if (this.realm) this.tag.hearRow(i, v, i === this.slot);
        },
      })
    );
    const hide: SharedField = {
      key: 'worldHide',
      kind: 'host',
      get: () => (this.realm ? this.hide.state : []),
      set: (v) => {
        if (this.slot && this.realm) this.hide.hear(v);
      },
    };
    const hides = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldHide' + i,
        kind: 'any',
        get: () => (this.realm ? this.hide.rows[i] : []),
        set: (v) => {
          if (this.realm) this.hide.hearRow(i, v, i === this.slot);
        },
      })
    );
    const races = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldRace' + i,
        kind: 'any',
        get: () => (this.realm ? this.raceRow(i) : []),
        set: (v) => {
          if (this.realm) this.hearRace(i, v);
        },
      })
    );
    const hunts = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldTreasure' + i,
        kind: 'any',
        get: () => (this.realm ? this.huntRow(i) : []),
        set: (v) => {
          if (this.realm) this.hearHunt(i, v);
        },
      })
    );
    const fabled: SharedField = {
      key: 'worldFabled',
      kind: 'max',
      get: () => (this.realm ? this.beasts.greeted.slice() : []),
      set: (v) => {
        if (!this.realm || !this.me || !Array.isArray(v)) return;
        for (const i of this.beasts.hear(v as number[])) if (Math.hypot(FABLED[i].x - this.me.x, FABLED[i].z - this.me.z) < TOGETHER && !this.aloft) this.welcomed(i, false);
      },
    };
    const pals = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'worldPal' + i,
        kind: 'any',
        get: () => (this.realm ? [this.palsOf[i]] : []),
        set: (v) => {
          const n = Array.isArray(v) && v.length === 1 ? Number(v[0]) : NaN;
          if (i !== this.slot && this.realm && Number.isInteger(n) && n >= 0 && n <= EVERYONE) this.palsOf[i] = n;
        },
      })
    );
    const tally: SharedField = {
      key: 'worldTagEnd',
      kind: 'host',
      get: () => (this.realm ? this.tag.tally : []),
      set: (v) => {
        if (this.slot && this.realm) this.tag.hearTally(v);
      },
    };
    const losses: SharedField = {
      key: 'worldTagLosses',
      kind: 'host',
      get: () => (this.realm ? this.tag.losses : []),
      set: (v) => {
        if (this.slot && this.realm) this.tag.hearLosses(v);
      },
    };
    return [which, world, marks, islet, eras, tag, ...tags, hide, ...hides, ...races, ...hunts, tally, losses, fabled, ...pals, wheels, foes, deer, game, ...players, ...goings, ...signs, ...blows, ...this.times.fields(() => this.slot), ...this.rallyBoard.fields(() => this.slot)];
  }

  // ── play ───────────────────────────────────────────────────────────────
  private wish(keys: Set<string>, jp: Set<string>): Wish {
    const w = still(),
      any = (...c: string[]) => c.some((k) => keys.has(k)),
      f = +any('KeyW') - +any('KeyS'),
      s = +any('KeyD') - +any('KeyA'),
      l = Math.hypot(f, s) || 1,
      yaw = this.view!.yaw;
    w.x = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / l;
    w.z = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / l;
    w.throttle = f;
    w.steer = -s;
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
      posing = this.lens.on,
      jp = filmed || posing || this.answers ? empty : (input?.justPressed ?? empty),
      me = this.me,
      r = this.realm,
      fight = this.fight!;
    if (me.slot !== this.slot) {
      if (!this.slot) this.cutAt = Date.now();
      // (without the host nobody here can judge a game: mine would name a winner of its own)
      const out = this.tag.plays(me.slot) || this.hide.plays(me.slot);
      this.noGames();
      if (out) this.soon('The connection broke, so you are out of this game.', 5);
      me.takeSlot(this.slot);
    }
    if (this.answers) this.reply(input?.justPressed ?? empty, dt);
    else if (filmed) this.watch(input?.justPressed ?? empty);
    else if (posing) this.lens.keys(input?.justPressed ?? empty);
    else if (jp.has('KeyU') && !!input && !this.big && !this.bag && !this.pantry.shown && this.offer < 0) this.photograph();
    this.compose();
    if (this.vista) {
      this.shoot(-1, this.vista);
      if (this.film || (!this.subs.length && this.subT <= 0)) this.vista = null;
    }
    // half a minute without a key or a look round is as good as gone: nobody's puzzle waits for them
    const { yaw, pitch } = this.view!;
    this.idle = jp.size || input?.keys.size || yaw !== this.faced[0] || pitch !== this.faced[1] || !me.friends.length || this.hide.plays(this.slot) ? 0 : this.idle + dt; // (who hides keeps still)
    this.faced[0] = yaw;
    this.faced[1] = pitch;
    // (but whoever keeps still in a game of tag may be hiding: only a menu takes them out of it)
    this.aside = +(!input || (this.idle > 30 && !this.tag.plays(this.slot)));
    this.awayFor = this.aside ? this.awayFor + dt : 0;
    const real = dt; // (what is on the fire does not wait)
    if (!me.friends.length) {
      if ((this.freeze -= dt) > 0) dt *= 0.06;
      else if ((this.slow -= dt) > 0) dt *= 0.32;
      if (this.crossing) dt *= 0.03; // at the speed of light, time all but stands
    }
    // (whoever is it stands and counts: nothing carries them off meanwhile)
    if (this.counting) for (const k of COUNTS) jp.delete(k);
    if (this.counting && this.tag.road) jp.delete('KeyB');
    for (const k of jp) if (!MOVES.includes(k)) this.pressedAt = r.clock;
    if (!filmed) this.tagKeys(jp);
    if (this.hide.plays(this.slot)) this.hideKeys(jp);
    const mapping = this.big; // (the press that picks a light must not also jump there)
    const bagged = this.bag || this.offer >= 0 || this.pantry.shown;
    if (this.pantry.shown && (fight.down || filmed || this.pantry.browse(jp, real))) this.eat(false);
    else if (this.pantry.shown) jp.delete('KeyT'), jp.delete('Tab');
    if (this.offer >= 0) this.weigh(jp, dt);
    else if (this.offering > 0 && !this.bag && !this.pantry.shown && !this.big && !this.film && !this.vista && this.trial < 0 && this.settled() && (this.offering -= dt) <= 0) this.choosing(this.realm.lights ? this.owed : -1);
    else if (jp.has('KeyT') && !this.big) this.openBag(!this.bag);
    else if (this.bag) this.browse(jp);
    if (!filmed) this.calls(jp, dt);
    if ((this.bag || this.big || this.pantry.shown || this.offer >= 0) && !me.friends.length) dt *= 0.12; // alone, the world waits while you look
    if (jp.has('Tab') && !this.bag && this.offer < 0) this.bigMap(!this.big);
    else if (this.big) this.choose(jp);
    // the arrow keys look about, for whoever has no mouse in hand
    const held = (k: string) => +!!input?.keys.has(k),
      lookX = (held('ArrowRight') - held('ArrowLeft')) * 520 * dt,
      lookY = (held('ArrowDown') - held('ArrowUp')) * 330 * dt;
    if (input && this.novice) this.turnedBy += Math.abs(input.mouseDelta.x) + Math.abs(lookX);
    if (input && !filmed && !this.bag && !this.pantry.shown && this.offer < 0) this.view.turn(input.mouseDelta.x + (mapping || this.big ? 0 : lookX), input.mouseDelta.y + (mapping || this.big ? 0 : lookY), +jp.has('Minus') - +jp.has('Equal'));
    this.meet(dt);
    this.hands();
    r.update(dt);
    const able = !!input && !filmed && !posing && !this.lens.on && !this.answers && !mapping && !this.big && !bagged && !this.bag && !this.pantry.shown && this.offer < 0,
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
    // (on a controller a gate needs a button the thumb can reach at speed)
    if (this.maker.on && document.body.classList.contains('pad') && jp.has('KeyE')) (w.power = false), jp.add('KeyM');
    if (free && jp.has('KeyM') && !fight.down) this.biking ? this.dropGate() : this.hiding && this.askClue();
    if (w.power) {
      const who = this.beside();
      if (who >= 0 && !fight.down) this.talk(who);
      if (who >= 0 || this.timely() || this.storied() || this.inferred() || this.greets() || this.quested() || this.fed() || this.gifted()) w.power = false;
    }
    if (free && jp.has('KeyB') && !fight.down) me.callBike();
    if (free && jp.has('KeyK') && !fight.down) me.callCarpet();
    if (free && jp.has('KeyO') && !fight.down) this.kindle();
    if (this.surya!.update(dt)) this.sunset();
    if (free && jp.has('KeyJ') && !fight.down) this.callAlly();
    if (free && jp.has('KeyL') && !fight.down) this.callPals();
    if (free && jp.has('KeyV') && !fight.down) {
      if (me.driving) {
        this.circuit = this.kite;
        this.circuit.toggle();
        this.note = 0;
        this.audio.playPulse(this.circuit.active ? 550 : 260, .1, 'sine');
      } else if (this.maker.on) this.closeRace();
      else if (this.lap?.active || this.atHand) this.raceIt();
      else this.rideThere();
    }
    if (free && jp.has('KeyN') && this.boasts) void this.sendTime();
    if (free && jp.has('KeyH') && me.mode !== 'ride' && !fight.down) this.eat(true);
    this.horn -= dt;
    this.sound();
    if (free && jp.has('KeyH') && me.mode === 'ride' && me.steed >= BIKE && me.steed < ALLY && this.horn <= 0) {
      this.horn = 0.4;
      this.honk(me.x, me.z);
    }
    const host = me.pillion;
    if (host) {
      me.checkSeat(!fight.down && this.figures.some((f, i) => f === host && !f.down && MODES[f.mode] === 'ride' &&
        f.steed >= BIKE && this.hooks.quiet(i) <= 2.5));
    } else if (w.ride && !fight.down) {
      const driver = this.lift();
      if (driver >= 0) {
        me.sitBehind(this.figures[driver]!);
        w.ride = false;
      }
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
    fight.away = this.awayFor > SAFE_AWAY;
    // A captured mouse strikes; a finger on the glass only looks around.
    const calls = free && !!fight.thrown && fight.thrown.state !== 'back' && (jp.has('KeyQ') || (jp.has('MouseRight') && fight.bare));
    if (calls) w.back = false;
    fight.update(dt, {
      x: w.x, z: w.z, aim: this.view.look, call: calls,
      strike: free && (jp.has('KeyR') || (!!input?.mouseJustClicked && this.held)),
      held: free && (input!.keys.has('KeyR') || (input!.mouseDown && this.held)),
      parry: free && (jp.has('MouseRight') || jp.has('KeyP')),
      dodge: free && jp.has('KeyC') && me.mode === 'walk',
      eye: free && (input!.keys.has('MouseRight') || input!.keys.has('KeyP')) ? this.view.cam.position : null,
    });
    this.view.locked = fight.locked;
    this.view.sighting = fight.aiming && fight.hurls;
    el('world-cross').classList.toggle('hidden', !this.view.sighting && !(me.blaze && me.mode === 'carpet'));
    el('world-cross').classList.toggle('on', !!(fight.locked ?? fight.sees));
    this.held = document.pointerLockElement === this.canvas;
    const stands = this.counting && this.frozen;
    if (fight.down || stands) Object.assign(w, still());
    if (stands) (me.auto = null), (me.vx = me.vz = 0);
    if (this.arrival.on) this.fallIn(w);
    el('world').classList.toggle('arriving', this.arrival.on);
    const { best, chain } = me.rally;
    me.update(this.crossing && me.friends.length ? dt * 0.03 : dt, w); // (with friends, their time runs on and only mine stands)
    if (me.shifted.x || me.shifted.z) this.overSeam(me.shifted.x, me.shifted.z);
    if (me.rally.best > best) {
      try { this.store?.setItem(RALLY_BEST, String(me.rally.best)); } catch { /* Keep the in-memory record. */ }
      this.audio.playLockChime(2);
    }
    if (chain && !me.rally.chain && me.rally.banked && me.rally.message !== 'Wipeout') this.chained(me.rally.banked, me.rally.best > best);
    fight.afterMove();
    if (!this.realm) return;
    this.gifts!.update(dt);
    const fell = this.view!.towns.struck();
    if (fell) {
      this.view!.burst(fell.x, fell.y + 0.6, fell.z, 0xcfd8ff, 80, 8);
      this.view!.punch = 0.8;
      this.audio.playImpact(0.9);
      rumble(0.7, 220);
    }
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
    if (this.deed!.asks && this.note <= 0) this.say(this.deed!.asks, 3);
    if (!this.eras!.era) this.journey!.update(); // (the story is of your own time, and waits there)
    this.relativity();
    this.playTag(dt);
    this.playHide();
    this.playHunt(dt);
    this.infer(dt, out);
    this.creature = me.mode === 'walk' && !out && !fight.down && !fight.hunted ? this.beasts.near(me.x, me.y, me.z, r.clock, (x, z) => r.hidden(x, z), (i) => this.palsOf.some((who) => who & (1 << i)) || this.figures.some((f) => f && MODES[f.mode] === 'ride' && giantRidden(f.steed) === i)) : -1;
    this.accompany(dt);
    this.hark(dt);
    this.raised = Math.max(0, this.raised - dt);
    this.targets.length = 0;
    this.targets.push({ slot: this.slot, x: me.x, y: me.y, z: me.z, down: fight.down > 0, hidden: this.tag.plays(this.slot) || this.hide.plays(this.slot) || me.mode === 'flat' || me.veil > 0 || this.awayFor > SAFE_AWAY || this.aloft, small: me.small }); // (nobody below reaches the island in the sky)
    this.figures.forEach((f, i) => f && i !== this.slot && this.targets.push({ slot: i, x: wrap(f.x), y: f.y, z: wrap(f.z), down: f.down, hidden: this.tag.plays(i) || this.hide.plays(i) || MODES[f.mode] === 'flat' || !!(f.aura & AURA.veil) || this.absent[i] > SAFE_AWAY || onIslet(f.x, f.y, f.z), small: f.small }));
    // (while the host is out of reach, somebody must still move them)
    r.camps.update(dt, this.targets, !this.slot || !this.hooks.here(0));
    this.hunt(dt);
    this.dreads();
    for (const d of fight.did) this.fought(d);
    fight.did.length = 0;
    for (const t of r.camps.told) this.battle(t.kind, t.id);
    r.camps.told.length = 0;
    for (const d of me.did) this.happened(d);
    me.did.length = 0;
    this.touch();
    for (const t of r.told) this.told(t);
    r.told.length = 0;
    this.arrive();
    this.wander();
    this.stand(dt);
    this.together();
    this.report();
    this.subtitles(dt);
    if (!me.pillion?.car && this.reading.startsWith('Riding shotgun.')) this.note = 0;
    if ((!me.driving || fight.hunted || this.circuit.next > 0) && this.reading.startsWith('Kite ·')) this.note = 0;
    if ((this.note -= dt) <= 0 && this.reading) (this.reading = this.aloud = ''), this.put(el('world-message'), '');
    if (this.titleT > 0 && (this.titleT -= dt) <= 0) el('world-place').classList.remove('on');
    // (news, and how a hill works, wait until a game of tag or a race is over)
    const quiet = !this.gaming && !this.circuit.active && this.note <= 0 && !this.subs.length && this.subT <= 0 && this.voices.left <= 0 && !fight.hunted;
    if (quiet && this.news.length) this.say(...this.news.shift()!);
    // (how the drums work is said on the first of them, where it can be tried)
    else if (this.later && quiet && (this.later !== LORE[0].how || me.on)) {
      this.say(this.later, 9);
      this.seen.add(this.later);
      this.later = '';
    }
    if ((this.saveT += dt) > 10) {
      this.saveT = 0;
      this.save();
    }
    this.hud(dt);
    this.runBanyan(real, w.sprint, free && !this.film && !fight.down && !fight.hunted && !fight.roll && !fight.swing && !fight.diving && !w.power && !w.back);
    this.runCircuit(real);
    const riding = me.mode === 'ride' && me.steed >= BIKE && me.steed < ALLY;
    this.hearths();
    const lamps = this.view.art.marks.lanterns;
    lamps.found = r.places;
    lamps.away = this.eras!.era !== 0;
    lamps.calm = calm;
    this.view.axe = fight.thrown;
    // heard once in every turn it makes, louder the nearer it is
    const over = fight.thrown && fight.thrown.state !== 'stuck' ? Math.floor(fight.thrown.turn / 6.28) : 0;
    if (over && over !== this.rounds) this.audio.playWhoosh(Math.max(0.12, 0.9 - Math.hypot(fight.thrown!.x - me.x, fight.thrown!.z - me.z) / 32));
    this.rounds = over;
    this.audio.setEngine(riding && !me.driving ? 0.12 + 0.88 * Math.min(1, Math.hypot(me.speed, me.vy) / 32) : 0, me.fly);
    this.listen(dt);
    this.view.shots = fight.shots;
    this.view.bound = this.bound;
    this.view.shine = gifts.spirit ? this.hidden() : none;
    this.view.next = this.deed!.next();
    this.sing(dt);
    this.view.quarry = this.deed!.quarry;
    this.view.beacons = this.beacons(dt);
    this.view.spot = borne(me.mode) ? null : this.gifts!.ready === 7 && !this.gifts!.rest[7] ? this.gifts!.foldSpot(this.view.look) : this.gifts!.ready === 13 && !this.gifts!.rest[13] ? this.gifts!.foldSpot(this.view.look, REACHES[13]) : null;
    this.view.behind = able && this.looksBack && (input!.keys.has('MouseRight') || input!.keys.has('KeyP'));
    this.view.draw(renderer, dt, this.slot, this.figures, calm);
    this.lens.drawn(renderer.domElement, !this.touching);
    this.steps(dt, Math.hypot(w.x, w.z));
  }

  // ── the sun in you ─────────────────────────────────────────────────────
  /** Sūrya form: take it, or let it go. */
  private kindle(): void {
    const s = this.surya!,
      me = this.me!,
      v = this.view!,
      was = s.on,
      no = s.turn();
    if (no) {
      this.audio.playErrorThud();
      return this.say({
        dark: `Sūrya form wakes when all twelve lights burn. You have lit ${this.realm!.lights}.`,
        hill: 'This hill is climbed as yourself. Step off it first.',
        busy: 'Not like this. Stand on your own feet first.',
        spent: `The sun in you is still rising. ${Math.ceil(LEAST - s.left)} more seconds.`,
      }[no], 4);
    }
    if (was) return this.sunset();
    v.burst(me.x, me.y + 0.9, me.z, 0xffc65c, 70, 8);
    v.wave(me.x, me.y, me.z, 6, 0xffd98a);
    v.punch = 0.9;
    v.warp = 0.5;
    v.shake = Math.max(v.shake, 0.8);
    this.audio.playBreakoutRiser(11);
    this.audio.playImpact(0.9);
    rumble(0.9, 320);
    if (this.seen.has('surya')) return;
    this.seen.add('surya');
    this.say('Jump, then jump again to fly. Strike throws light. Hold strike and let go for a beam. Press O again to let the sun go.', 8);
  }
  /** It has gone out, by itself or because it was let go. */
  private sunset(): void {
    const me = this.me!;
    this.view!.burst(me.x, me.y + 1.2, me.z, 0xffa050, 24, 2.4);
    this.audio.playPulse(196, 0.12, 'sine');
    if (!this.surya!.left) this.say(me.mode === 'carpet' ? 'The sun in you has set. The scarf has you.' : 'The sun in you has set. It rises again by itself.', 4);
  }
  /** How much sun is left: shown while it burns, and while it rises again. */
  private sunbar(): void {
    const s = this.surya!,
      bar = el('world-sunlight');
    s.wise = this.learnt || this.islet!.lesson === 3;
    bar.classList.toggle('on', s.won && (s.on || s.left < s.most - 0.05));
    bar.classList.toggle('low', s.on ? s.left < 8 : s.left < LEAST);
    bar.classList.toggle('burning', s.on);
    bar.style.setProperty('--least', `${(100 * LEAST) / s.most}%`);
    this.label('world-sunlight', `Sūrya form, ${Math.round((4 * s.left) / s.most) * 25}% of its light left`);
    (bar.firstElementChild as HTMLElement).style.transform = `scaleX(${(s.left / s.most).toFixed(3)})`;
    if (s.on && s.twinned && !this.seen.has('twins')) {
      this.seen.add('twins');
      this.soon('Two suns side by side: both last twice as long.', 5);
    }
    if (s.won && !s.on && !this.seen.has('dawn') && !this.novice) {
      this.seen.add('dawn');
      this.soon('All twelve lights burn. Press O, and they burn in you.', 7);
    }
  }

  // ── creatures of the old tales ─────────────────────────────────────────
  private greets(): boolean {
    if (this.creature < 0) return false;
    if (this.subT > 0 || this.subs.length) (this.subT = 0), this.voices.hush();
    else this.welcomed(this.creature, true);
    return true;
  }
  /** One of them has been greeted, by me or by a friend at my side: both have met it, and both go on rested. */
  private welcomed(i: number, mine: boolean): void {
    const f = FABLED[i],
      me = this.me!,
      b = this.beasts,
      fresh = !b.met[i];
    const { line, friend } = mine ? b.greet(i) : b.hearken(i),
      it = f.name.replace(/^The /, 'the ');
    this.speak(line);
    me.brisk = Math.max(me.brisk, RESTED);
    this.fight!.hp = this.fight!.most;
    this.audio.playTwoTones(330, 495, 1.4, 0.08);
    if (friend) {
      this.title('Your friend, from now on', f.name);
      this.view!.burst(me.x, me.y + 1, me.z, 0xffd98a, 36, 3.4);
      this.audio.playLockChime(3);
      rumble(0.4, 220);
      this.news = this.news.filter(([t]) => !t.includes(`Greet ${it} once more`)); // (no longer news)
      this.soon(`Press L, anywhere, and ${it} comes to your side, with every other friend you have among them. Press J, and it carries you: ${GIANTS[i].power.does[0].toLowerCase()}${GIANTS[i].power.does.slice(1)}`, 9);
      return this.save();
    }
    if (!fresh) return;
    this.title(`From the tales of ${f.from.replace(/^The /, 'the ')}`, f.name);
    this.view!.burst(me.x, me.y + 1, me.z, 0xd9b8ff, 26, 3);
    this.audio.playLockChime(2);
    rumble(0.3, 160);
    this.soon(b.count === FABLED.length ? 'You have met every creature of the old tales. All of them remember you.' : `You have met ${b.count} of ${FABLED.length} creatures of the old tales. Greet ${it} once more: whoever hears both its tales is its friend.`, 6);
    this.save();
  }

  /** Every friend I have among them comes, or all who are here go home. */
  private callPals(): void {
    const b = this.beasts;
    if (this.palsOf[this.slot]) {
      for (const p of this.company[this.slot].pals) if (!p.waits) this.view!.burst(p.x, p.y + p.up + 0.9, p.z, 0xd9b8ff, 10, 3);
      this.palsOf[this.slot] = 0;
      this.audio.playPulse(294, 0.12, 'sine');
      return this.say('They go home. Press L and they come again.', 3);
    }
    if (!b.all) {
      this.audio.playErrorThud();
      return this.say('Nobody would come yet. Greet a creature of the old tales twice, and hear both its tales. Then it is your friend.', 5);
    }
    this.summon(b.all);
    const n = b.friends.filter(Boolean).length,
      f = FABLED[b.friends.indexOf(true)];
    this.say(n > 1 ? `All ${n} of your friends are with you. To call only some of them, open the satchel (T).` : `${f.name} is with you. ${DOES[HELP[f.kind]]}`, 5);
  }
  private summon(who: number): void {
    this.palsOf[this.slot] = who;
    if (who && this.realm!.ascentAt(this.me!.x, this.me!.z)) this.soon('An ascent is climbed as yourself. Your friends wait for you below.', 5);
    this.audio.playTwoTones(330, 660, 1.2, 0.08);
    rumble(0.3, 160);
  }
  /** Whether each friend's giant was using its power a moment ago. */
  private using = [false, false, false];
  private owner: Owner = { x: 0, y: 0, z: 0, face: 0, speed: 0, odd: false };
  /** The creatures at our sides: where they go, and what mine does for me. */
  private accompany(dt: number): void {
    const o = this.owner,
      me = this.me!,
      fight = this.fight!;
    for (let i = 0; i < 3; i++) {
      const who = i === this.slot ? me : this.figures[i],
        all = this.company[i];
      // (the one that carries somebody is not beside them as well)
      const f = this.figures[i],
        under = f && MODES[f.mode] === 'ride' ? giantRidden(f.steed) : -1;
      all.call(who ? this.palsOf[i] & ~(under < 0 ? 0 : 1 << under) : 0);
      // a friend's giant does good to whoever is near it
      const used = i !== this.slot && under >= 0 && !!(f!.aura & AURA.whirl);
      if (used && !this.using[i] && GIANTS[under].power.shared && Math.hypot(f!.x - me.x, f!.z - me.z) < SHARED) {
        fight.favour(GIANTS[under]);
        this.view!.burst(me.x, me.y + 1.1, me.z, GIANTS[under].breath, 18, 2.5);
        this.audio.playTwoTones(440, 660, 0.8, 0.06);
      }
      this.using[i] = used;
      if (!who) continue;
      [o.x, o.y, o.z, o.face, o.speed] = [who.x, who.y, who.z, who.face, who.speed];
      o.odd = who.small || who.flip || who.layer > 0 || who.mode === 'flat' || who.mode === MODES.indexOf('flat');
      const few = all.pals.length > 3 ? 8 : 30;
      for (const p of all.pals) {
        const hid = p.waits,
          foe = p.update(dt, o);
        if (hid && !p.waits) this.view!.burst(p.x, p.y + p.up + 0.9, p.z, 0xd9b8ff, few, 3);
        if (foe) this.view!.burst(foe.x, ground(foe.x, foe.z) + 1.1, foe.z, p.help === 'snare' ? 0xd9b8ff : 0xffd98a, 12, 3);
        if (i !== this.slot) continue;
        if (foe) this.audio.playClang(p.strike(foe, this.slot));
        if (p.help === 'swift' && !p.waits) me.brisk = Math.max(me.brisk, 0.2);
        if (p.mends(dt, !fight.down && fight.hp < fight.most)) {
          fight.hp++;
          this.view!.burst(me.x, me.y + 1.1, me.z, 0xff9a9a, 16, 2);
          this.audio.playTwoTones(440, 660, 0.8, 0.06);
        }
      }
      all.apart();
    }
    // (a jar that a white elephant walks beside is no jar)
    this.view!.pals = this.company.map((c, i) => (this.hide.hides(i) ? [] : c.pals));
  }

  // ── the island that guesses ────────────────────────────────────────────
  /** Standing on it, or close above. */
  private get aloft(): boolean {
    return onIslet(this.me!.x, this.me!.y, this.me!.z);
  }
  private infer(dt: number, out: boolean): void {
    const l = this.islet!,
      me = this.me!,
      x = me.x - ISLET.x,
      z = me.z - ISLET.z,
      far = Math.hypot(x, z),
      on = this.aloft && me.mode === 'walk' && !out;
    l.update(dt, far < 230, x, z, on);
    this.thing = on && !this.fight!.down ? l.near(x, z) : null;
    if (on && !l.found) {
      l.find();
      this.save();
    } else if (!l.found && far < 45 && me.y < 40 && !this.novice && !this.seen.has('overhead')) {
      this.seen.add('overhead');
      this.soon('Something hangs in the sky here. The scarf carpet can take you up to it.', 6);
    }
    for (const t of l.told) this.inferring(t);
    l.told.length = 0;
  }
  private handy(t: IsletThing): string {
    const l = this.islet!;
    if (t.kind === 'host') return 'Talk to Anumā';
    if (t.kind === 'wipe') return 'Clear the floor';
    if (t.kind === 'pillar') return l.awake(t.i) ? 'Let this pillar sleep' : 'Wake this pillar';
    return ['Set a gold lamp', 'Make this lamp blue', 'Take this lamp away'][l.lamp(t.i)];
  }
  /** E at something there. */
  private inferred(): boolean {
    const t = this.thing;
    if (!t) return false;
    if (t.kind !== 'host') this.islet!.use(t);
    else if (this.next) this.onward();
    else this.chat(ANUMA);
    return true;
  }
  /** Something changed there, by my hand or a friend's. */
  private inferring(t: IsletTold): void {
    const l = this.islet!,
      a = this.audio;
    if (!this.aloft && t.kind !== 'lesson') return;
    if (t.kind === 'lamp') a.playPulse(l.lamp(t.i) === 1 ? 660 : 440, 0.08, 'triangle');
    else if (t.kind === 'wake') a.playPulse(196 * 2 ** (t.i / 5), 0.12, 'triangle');
    else if (t.kind === 'wipe') a.playWhoosh(0.6);
    else if (t.kind === 'round') {
      const g = l.guesser,
        hit = l.said === t.i;
      a.playPulse(hit ? 294 : 587, 0.09, 'triangle');
      if (g.past.length < ROUNDS) this.say(`It had guessed ${l.said ? 'right' : 'left'}. ${hit ? 'It knew.' : 'You surprised it.'}`, 2.5);
      else this.say(`It guessed ${g.hits} of your ${ROUNDS} choices from the few before each. ${g.hits > 12 ? 'A coin would get about ten. The rest is habit.' : 'A coin would do about as well: you were hard to read.'}`, 9);
    } else {
      a.playLockChime(t.i + 1);
      this.view!.punch = 0.5;
      rumble(0.4, 220);
      this.save();
      if (t.i === 0) this.say('One pillar draws one straight line, and moves it until it is wrong about nothing. That is all learning is, here.', 9);
      else if (t.i === 1) this.say('Each pillar still draws one line. Added together, they bend. Nobody told it where: it only kept getting less wrong.', 9);
      else this.soon(`You know how it guesses. Sūrya form now lasts ${INSIGHT} seconds longer.`, 7);
    }
  }

  /** The stone to be played to hums its phrase every few seconds, and listens in between. */
  private sing(dt: number): void {
    const v = this.view!,
      d = DEEDS[this.realm!.deed],
      s = d?.kind === 'song' ? d.spots[v.next] : undefined,
      me = this.me!;
    v.sung = Math.max(0, v.sung - dt / 0.5);
    if (!s || this.playing) return void (this.phrase = -1);
    const was = this.phrase;
    this.phrase = (this.phrase + dt) % 5;
    const far = Math.hypot(s.x - me.x, s.z - me.z);
    for (let i = 0; i < 4; i++) {
      const at = 0.5 + i * 0.4;
      if (was >= at || this.phrase < at || far > 60) continue;
      this.audio.playInstrument(2, SONG[i], 0.22 * (1 - far / 60));
      v.sung = 1;
    }
  }
  private phrase = -1;

  // ── what is carried ────────────────────────────────────────────────────
  /** E at something of the long story. */
  private storied(): boolean {
    if (this.eras!.era) return false;
    const j = this.journey!,
      act = j.beat?.act,
      said = j.act();
    if (!said) return false;
    if (said === 'no') {
      this.audio.playErrorThud();
      if (act === 'pick') this.say('Not that one. Read them all again, and think it through.', 4);
      else if (this.journey!.beat?.look === 'bells') this.say('They fall silent. The biggest comes first. Again.', 4);
      else this.say('They fall silent. That was not how the song began. From the biggest again.', 4);
    } else if (said === 'turns') this.say('You had the last one. The next is for one of the others.', 3);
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
    // (what a wyrm or a light has just said is heard out)
    if (done.act !== 'wyrm' && done.act !== 'light') this.clearDialogue();
    const blood = 1 + this.figures.filter((f, i) => f && i !== this.slot).length;
    for (const line of [...(this.lastWord ? [this.lastWord] : []), ...done.say, ...(done.kin && blood > 1 ? [ofBlood(done.kin, blood)] : []), ...(next?.open ?? [])]) this.subs.push(line);
    if (done.act === 'choose') this.subs.push(ANSWER[r.answer - 1] ?? ANSWER[0]);
    this.lastWord = '';
    const who = done.act === 'talk' || done.act === 'walk' ? done.who! : -1,
      { x, z } = this.me!;
    this.shoot(who, done.film, [...done.spots, ...(who < 0 ? [] : [FOLK[who]])].some((p) => Math.hypot(p.x - x, p.z - z) < 25));
    this.audio.playLockChime(1 + (n % 4));
    this.view!.punch = 0.5;
    const wage = wageOf(n) & ~this.wages;
    if (wage) {
      this.wages |= wage;
      this.waged = true;
      this.paid(WAGE);
    }
    if (done.mission !== next?.mission) {
      this.card = true;
      const m = MISSIONS[done.mission];
      if (!m.side && m.nth === 3) {
        this.trial = TOWN_GIFT + m.town;
        this.trialT = 45;
        this.gifts!.take(this.trial);
      }
    }
    if (done.chapter !== (next?.chapter ?? CHAPTERS.length)) {
      this.fight!.hp = this.fight!.most;
      this.audio.playBreakoutRiser(done.chapter);
      rumble(0.6, 400);
      this.view!.warp = 1;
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
    const b = BEATS[this.realm!.beat] as (typeof BEATS)[number] | undefined,
      done = MISSIONS[(b?.mission ?? MISSIONS.length) - 1] as (typeof MISSIONS)[number] | undefined;
    if (!done) return;
    const g = TOWN_GIFT + done.town;
    if (this.waged) this.soon(`Mission done. ${townName(done.town)} gives you ${WAGE} coins.`, 5);
    this.waged = false;
    if (!b) this.title('The map has no more holes, but one', 'To be continued');
    else if (b.chapter !== done.town) this.title(`Chapter ${b.chapter} of ${CHAPTERS.length} done. The mist has gone from here`, townName(b.chapter));
    else this.title(this.mission(b.mission), MISSIONS[b.mission].name);
    // (after what is already being read)
    if (!done.side && done.nth === 3) this.soon(`${townName(done.town)} gives you a power for good: ${GIFTS[g].name}.`, 7);
    else if (done.side) this.soon(`${done.nth === 3 ? `${GIFTS[g].name.split(',')[0]} is as strong as it can be. ${STRONGER[done.town]} You carry one more heart.` : `The power ${townName(done.town)} gives you will be the stronger for that.`}`, 7);
  }
  /** …and more shortly, for the line that is always there. */
  private six(i: number): string {
    return `${MISSIONS[i].side ? 'side' : 'main'} mission ${MISSIONS[i].nth} of 3`;
  }
  /** Which one it is, in words. */
  private mission(i: number): string {
    const m = MISSIONS[i];
    return `${m.side ? 'Side' : 'Main'} mission ${m.nth} of 3 · ${townName(m.town)}`;
  }
  /** A place's name, and below it what it is. `brief`: at speed, small and clear of the road. `line`: what Nārada says of it,
   * to be read (at speed, only on the map). */
  private title(under: string, name: string, brief = false, line = ''): void {
    const card = el('world-place'),
      put = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });
    card.replaceChildren(put('strong', name), put('small', under));
    if (line && !brief) {
      const [who, words] = spoken(line),
        p = put('p', '');
      p.append(put('b', who), words);
      card.append(p);
    }
    card.classList.remove('on');
    card.classList.toggle('brief', brief);
    card.classList.toggle('told', !!line && !brief);
    void card.offsetWidth;
    card.classList.add('on');
    this.titleT = brief ? 3 : line ? 7.5 : 4.2;
  }
  /** The story's own line under the goal: what to do, how far on, and where. */
  private thread(): string {
    const j = this.journey!,
      b = j.beat,
      me = this.me!,
      eye = this.gifts!.spirit ?? me,
      r = this.realm!;
    if (!b) return '';
    if (b.act === 'align') {
      const at = Math.hypot(b.spots[3].x - me.x, b.spots[3].z - me.z);
      if (at < 30) return b.goal + (j.company.length ? ' Only whoever stands on it can see: say it aloud.' : j.sight ? ' You still see it, in blue.' : ` It stays with you for ${SIGHT} seconds.`);
    }
    const p = j.mark,
      d = p ? apart(p.x, p.z, eye.x, eye.z) : 0,
      n = b.spots.filter((_, i) => r.hasBit(i)).length,
      many = ['gather', 'order', 'pursue', 'catch', 'listen'].includes(b.act) ? ` ${n} of ${b.spots.length}.` : '',
      ear = j.heard,
      on = j.going,
      team = j.company.length > 0,
      extra = on ? ` ${on.n} of ${b.spots.length}, for ${on.secs} more second${on.secs > 1 ? 's' : ''}.` : b.act === 'listen' && !p ? (ear ? ` You hear it ${ear.far > 40 ? 'far off' : ear.far > 20 ? 'faintly' : ear.far > 9 ? 'clearly' : 'very close'}${ear.above ? ', above you' : ''}.` : ' Quiet.') + (team ? ' Each of you hears a different one.' : '') : j.full ? ' Your hands are full: a friend must catch the rest.' : j.turns ? ' It slips past you: a friend must catch it next.' : b.act === 'walk' && team ? ' One stays beside him, one waits with the lamp at the next ring.' : '';
    if (b.act === 'race') return b.goal + (n ? ` ${n} of ${b.spots.length}, ${Math.ceil(j.left)} seconds to the next.` : ' The clock starts at the first.') + (j.turns ? ' The next is for one of the others.' : '') + (d > 45 ? ` ${Math.round(d / 10) * 10} m ${compass(gap(eye.x, p!.x), gap(eye.z, p!.z))}.` : '');
    if (b.act === 'carry') return b.goal + ` ${n} of ${b.spots.length - 1}.` + (j.laden ? ` Yours lasts ${Math.ceil(j.laden)} more seconds.` : j.full ? ' You have done your share: a friend must carry the rest.' : ' Fetch it first.') + (d > 45 ? ` ${Math.round(d / 10) * 10} m ${compass(gap(eye.x, p!.x), gap(eye.z, p!.z))}.` : '');
    return b.goal + many + extra + (d > 45 ? ` ${Math.round(d / 10) * 10} m ${compass(gap(eye.x, p!.x), gap(eye.z, p!.z))}.` : '');
  }
  /** What is written on the thing before me; what just ran out; and brothers and sisters side by side. */
  private signpost(): void {
    if (this.eras!.era) return;
    const j = this.journey!;
    if (j.sign && !this.film && this.note <= 0.1) this.say(j.sign, 0.3);
    if (j.slip) {
      this.audio.playErrorThud();
      this.say(j.slip === 'late' ? 'Too late for that one. Again, from the first.' : 'Spent, just now. Go back and fetch some more.', 4);
      j.slip = '';
    }
    if (this.gifts!.kin && !this.seen.has('kin') && this.note <= 0) {
      this.seen.add('kin');
      const n = 1 + this.figures.filter((f, i) => f && i !== this.slot).length;
      this.say(`You are ${n > 2 ? 'triplets' : 'twins'}, of one blood. Side by side, your powers come back sooner.`, 6);
    }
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
    if (a) {
      this.audio.playLockChime(2);
      this.say(`Yes. ${d.lesson}`, 5);
    } else {
      this.audio.playErrorThud();
      this.say(`No. A hint: ${d.lesson}`, 4.5);
    }
    return true;
  }
  /** E at the fire of a camp already beaten: for whoever wants the fight again. */
  private rallies(): boolean {
    const n = this.fight!.down ? -1 : this.realm!.camps.ashes(this.me!.x, this.me!.z);
    if (n < 0) return false;
    this.realm!.rally(n);
    return true;
  }
  /** E with a lasting gift, anywhere outside the ascents. */
  private gifted(): boolean {
    const g = this.gifts!,
      n = g.ready;
    if (n < 0) return false;
    // (one that only works on doubts is not spent on empty air, except the first time, to see it)
    if (n !== this.trial && FOR_FOES.includes(n) && !g.rest[n] && !this.realm!.camps.foes.some((f) => !f.down && Math.hypot(f.x - this.me!.x, f.z - this.me!.z) < REACHES[n])) return this.say('No doubt is near enough for that. It is still ready.', 3), true;
    if (g.use(this.view!.look)) return true;
    this.audio.playErrorThud();
    this.say(g.rest[n] > 0 ? `${GIFTS[n].name}: ${Math.ceil(g.rest[n])} more seconds.` : borne(this.me!.mode) && !GIFTS[n].riding ? 'Get down first.' : ({ 2: 'Stand close beside a wall.', 6: 'There is nothing to go back to yet.', 4: 'Stand on firm ground first.', 7: 'Look at open ground.', 8: 'There is no room for a stone there.', 13: 'Look at open ground or a roof.', 24: 'Not while you ride.', 28: 'Stand on firm ground first.', 29: 'Look at open ground.' }[n] ?? 'Not from here.'), 2);
    return true;
  }
  /** A gift was used, by me or a friend. */
  private cast(who: number, n: number): void {
    const v = this.view!,
      me = this.me!,
      f = who === this.slot ? me : this.figures[who];
    if (!f) return;
    if (!this.slot) this.realm!.camps.cast(n, wrap(f.x), wrap(f.z), REACHES[n]);
    this.gifts!.heard(who, n, f.x, f.z);
    v.towns.cast(who, n, f);
    const c = n < TOWN_GIFT ? lightOf(n % 12) : TOWN_HUE[n - TOWN_GIFT],
      mine = who === this.slot;
    v.burst(f.x, f.y + 0.9, f.z, c, REACHES[n] ? 46 : 26, REACHES[n] ? 8 : 3.5);
    if (n === 0 || n === 12) this.audio.playInstrument(1, 88, 0.4);
    else if (n === 1) this.audio.playInstrument(0, 264, 0.2);
    else if (n === 24) this.audio.playWhoosh();
    else if (n === 11 || n === 23 || n === 28 || n === 31) this.audio.playInstrument(3, 198, 0.25);
    else this.audio.playPulse([330, 440, 392, 294, 466, 262, 349, 523, 587, 494, 220, 264][n % 12], 0.11, 'triangle');
    if (!mine) return;
    if (n === this.trial) this.trial = -1;
    rumble(0.5, 140);
    if ([4, 6, 7, 9, 16].includes(n)) v.warp = 0.7;
    if (n === 6 || n === 7) v.snap(me.face);
    if ([0, 5, 19, 27].includes(n)) v.punch = 0.7;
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
  private cells(row: number): { name: string; under: string; about: string; has: boolean; held: boolean; deed: number; hue: number; icon: number; take: () => void; arm: number }[] {
    const r = this.realm!,
      gifts = this.gifts!,
      fight = this.fight!;
    const arm = (i: number) => {
      const a = ARMS[i],
        kind = FAMILIES[a.family].name;
      return { name: a.name, under: fight.belt.includes(i) ? `${kind} · carried as ${fight.belt.indexOf(i) + 1}` : kind, about: `${kind}. ${FEEL[a.family]}${a.dim < 0 ? '' : ' ' + TRAITS[a.dim]} ${GREAT[a.family].name}: ${GREAT[a.family].how.replace(/^./, (c) => c.toLowerCase())}`, icon: a.family, has: hasArm(r, i), held: fight.belt.includes(i), deed: deedOf(i), hue: lightOf(a.dim), take: () => fight.take(i), arm: i };
    };
    if (!row) return [arm(0), ...TUNES.map((t, i) => ({ name: t.name, under: 'Instrument', about: hasTune(r, i) ? `${t.how} Press G to play.` : `Given after ${t.after} favours for the townsfolk. You have done ${errands(r)}.`, has: hasTune(r, i), held: this.tune === i, deed: -1, hue: 0xc8ff8a, icon: TUNE, take: () => void (this.tune = i), arm: -1 }))];
    const d = row - 1;
    if (d === 12) return TOWNS.map((_, t) => ({ name: GIFTS[TOWN_GIFT + t].name.split(',')[0], under: gifts.has(TOWN_GIFT + t) ? `Strength ${gifts.strength(TOWN_GIFT + t)} of 3` : townName(t), about: `${GIFTS[TOWN_GIFT + t].how}${gifts.has(TOWN_GIFT + t) ? '' : ` Yours after the three main missions of ${townName(t)}.`}`, has: gifts.has(TOWN_GIFT + t), held: gifts.picked === TOWN_GIFT + t, deed: -1, hue: TOWN_HUE[t], icon: POWER, take: () => gifts.take(TOWN_GIFT + t), arm: -1 }));
    if (row === TALES_ROW) return FABLED.map((f, i) => ({ name: f.name.replace(/^The (.)/, (_, c: string) => c.toUpperCase()), under: this.palsOf[this.slot] & (1 << i) ? 'With you' : f.from, about: `${GIANTS[i].power.word}, when you ride it: ${GIANTS[i].power.does[0].toLowerCase()}${GIANTS[i].power.does.slice(1)} At your side: ${DOES[HELP[f.kind]][0].toLowerCase()}${DOES[HELP[f.kind]].slice(1)} ${this.beasts.friends[i] ? 'Choose it to call it or to send it home. Press L for all of them. Press J to ride one.' : this.beasts.met[i] ? 'Greet it once more to make a friend.' : 'Find it and greet it twice to make a friend.'}`, has: this.beasts.friends[i], held: !!(this.palsOf[this.slot] & (1 << i)), deed: -1, hue: 0xd9b8ff, icon: PAW, take: () => this.summon(this.palsOf[this.slot] ^ (1 << i)), arm: -1 }));
    return [
      ...[d, d + 12].map((g) => ({ name: GIFTS[g].name, under: gifts.hand.length > 3 && gifts.hand.includes(g) ? 'Power · to hand' : 'Power', about: GIFTS[g].how, has: gifts.has(g), held: gifts.picked === g, deed: giftDeed(g), hue: lightOf(d), icon: POWER, take: () => gifts.take(g), arm: -1 })),
      ...[1, 2, 3].map((n) => arm(d * 3 + n)),
    ];
  }
  /** Escape: put away the satchel or the map, if either is open. */
  dismiss(): boolean {
    const d = el('hunt-dialog') as HTMLDialogElement;
    if (d.open) return d.close(), true;
    const was = this.bag || this.big || this.offer >= 0 || this.pantry.shown || !!this.answers;
    this.hushReplies();
    if (this.pantry.shown) this.eat(false);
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
    this.free();
    this.playing = false;
    const rows = el('world-bag-rows');
    rows.replaceChildren();
    for (const b of document.querySelectorAll<HTMLButtonElement>('#world-bag-tabs button')) b.setAttribute('aria-pressed', String(+b.dataset.shelf! === this.shelf));
    for (let y = 0; y < ROWS; y++) {
      const row = document.createElement('div'),
        head = document.createElement('span');
  row.className = y === TALES_ROW ? 'bag-row tales' : y > 12 ? 'bag-row towns' : 'bag-row';
      head.textContent = y === TALES_ROW ? 'Creatures of the old tales' : y > 12 ? 'From the towns' : y ? LORE[y - 1].name : this.shelf ? 'Instruments' : 'From the start';
      row.append(head);
      rows.append(row);
      if (this.shelf && this.asleep(y)) {
        row.classList.add('asleep');
        // (those that sleep for the same reason say so once)
        const why = this.sealed(y - 1),
          same = y > 1 && this.asleep(y - 1) && this.sealed(y - 2) === why;
        row.classList.toggle('same', same);
        let last = y;
        while (last < 12 && this.asleep(last + 1) && this.sealed(last) === why) last++;
        if (last > y) head.textContent = `${last - y + 1} more climbs`;
        row.append(why);
        continue;
      }
      const here = this.onShelf(y);
      row.classList.toggle('same', !here.length);
      row.style.setProperty('--deep', String(Math.ceil(here.length / 5)));
      here.forEach((c, x) => {
        const b = document.createElement('button'),
          under = document.createElement('small');
        b.append(armIcon(c.icon), c.name);
        under.textContent = c.held && c.arm < 0 && y !== TALES_ROW ? `${c.under} · in use` : c.under;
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
  /** 0 what is yours, 1 what is still to be won. */
  private shelf = 0;
  private shelve(n: number): void {
    if (n === this.shelf) return;
    this.shelf = n;
    this.at = [0, 0];
    this.openBag(true);
  }
  private onShelf(row: number): ReturnType<WorldRun['cells']> {
    return this.cells(row).filter((c) => c.has === !this.shelf);
  }
  /** A dimension whose light still sleeps is one line in the satchel, not five promises. */
  private asleep(row: number): boolean {
    return row > 0 && row < 13 && !this.realm!.open(row - 1) && !this.cells(row).some((c) => c.has);
  }
  private point(x: number, y: number): void {
    const down = y < this.at[1] ? -1 : 1,
      bare = (n: number) => (this.shelf > 0 && this.asleep(n)) || !this.onShelf(n).length;
    y = (y + ROWS) % ROWS;
    for (let i = 0; i < ROWS && bare(y); i++) y = (y + down + ROWS) % ROWS;
    const wide = this.onShelf(y).length;
    if (!wide) return; // (everything has been won)
    this.at = [(x + wide) % wide, y];
    const rows = el('world-bag-rows').children;
    for (let j = 0; j < ROWS; j++)
      if (!bare(j)) this.onShelf(j).forEach((c, i) => {
        const b = rows[j].children[i + 1];
        b.classList.toggle('locked', !c.has);
        b.classList.toggle('held', c.held);
        b.setAttribute('aria-pressed', String(c.held));
        b.classList.toggle('at', i === this.at[0] && j === this.at[1]);
      });
    const c = this.onShelf(this.at[1])[this.at[0]],
      d = DEEDS[c.deed],
      dim = this.at[1] - 1;
    el('world-bag-about').textContent = this.worded(c.has || (dim < 0 && !d) || dim > 11 ? c.about : `${c.about} ${!d ? `Yours when ${LORE[dim].name} is lit.` : this.realm!.open(d.dim) && !this.realm!.begins(c.deed) ? `Won by the quest “${d.name}”. Part of it still lies under the mist.` : this.realm!.open(d.dim) ? `Won by the quest “${d.name}”. ${c.deed === this.track ? 'The arrow leads there now. Choose it again to stop.' : 'Choose it to be shown the way.'}` : this.sealed(d.dim)}`);
    el('world-bag-name').textContent = c.name;
    (rows[this.at[1]].children[this.at[0] + 1] as HTMLElement).focus(); // (and scrolls to it, and is read aloud)
  }
  private browse(jp: Set<string>): void {
    const has = (...k: string[]) => +k.some((c) => jp.has(c)),
      x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    if (has('KeyZ', 'KeyX')) return this.shelve(1 - this.shelf);
    if (x || y) this.point(x ? this.at[0] + x : Math.min(this.at[0], 4), this.at[1] + y);
    if (has('Space', 'Enter', 'KeyE')) this.takeUp();
    for (let i = 0; i < BELT; i++) if (jp.has('Digit' + (i + 1))) this.pack(i);
  }
  /** In the satchel, 1–4: carry the weapon looked at in that place. */
  private pack(i: number): void {
    const [x, y] = this.at,
      arm = this.onShelf(y)[x]?.arm ?? -1,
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
    this.free();
    this.playing = false;
    this.look = arms.indexOf(open[0]);
    el('world-choose-title').textContent = `The weapons of ${LORE[dim].name.replace(/^The /, 'the ')}`;
    el('world-choose-trait').textContent = `All three share one gift: ${TRAITS[dim][0].toLowerCase()}${TRAITS[dim].slice(1)}`;
    el('world-later').onclick = () => void this.dismiss();
    el('world-choices').replaceChildren(
      ...arms.map((a, i) => {
        const b = document.createElement('button'),
          d = DEEDS[deedOf(a)],
          line = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });
        b.append(armIcon(ARMS[a].family), line('strong', ARMS[a].name), line('small', FAMILIES[ARMS[a].family].name), FEEL[ARMS[a].family], line('i', hasArm(r, a) ? 'Already yours.' : `Quest: ${d.name}. ${this.worded(howTo(d.kind))}`));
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
    this.lead = TRACK;
    this.audio.playPulse(520, 0.06, 'sine');
    this.say(`${prize}: won by the quest “${DEEDS[deed].name}”. Follow the arrow over your head.`, 6);
    this.save();
  }
  private takeUp(): void {
    const c = this.onShelf(this.at[1])[this.at[0]];
    if (!c) return;
    if (c.has) {
      const before = [...this.fight!.belt];
      c.take();
      const gone = ARMS[before.find((i) => !this.fight!.belt.includes(i)) ?? -1];
      this.audio.playClang(true);
      if (this.at[1] === TALES_ROW) return this.openBag(true); // (one may want several)
      this.save();
      this.openBag(false);
      return this.say(gone ? `${c.name}, carried in place of ${gone.name}. ${c.about}` : `${c.name}. ${c.about}`, 5);
    }
    const d = DEEDS[c.deed];
    if (d && c.deed === this.track) {
      this.track = -1;
      this.save();
      this.openBag(false);
      return this.say(`The arrow leads to “${d.name}” no longer.`, 4);
    }
    if (!d || !this.realm!.begins(c.deed)) return this.audio.playErrorThud();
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
      // (a friend's, far off, does not talk over what you are doing)
      if (Math.hypot(d.x - me.x, d.z - me.z) > LET_GO) return this.say(`A friend has begun “${d.name}”.`, 5);
      this.clearDialogue();
      this.speak(d.ask);
      this.say(`${d.name}. ${howTo(d.kind)}`, 7);
      this.audio.playLockChime(1);
      return;
    }
    if (stage === 'lost') {
      this.audio.playErrorThud();
      const got = d.spots.filter((_, i) => this.realm!.hasPiece(i)).length,
        late = d.limit > 0 && this.realm!.deedTime > d.limit;
      return this.say(late ? `Time ran out for “${d.name}”: ${got} of ${d.spots.length}. Go back to its stone to try again.` : `You went too far from “${d.name}”, so it has ended. Go back to its stone to begin again.`, 6);
    }
    const p = prize(id),
      name = 'arm' in p ? ARMS[p.arm].name : GIFTS[p.gift].name;
    const before = [...this.fight!.belt];
    if ('arm' in p) {
      this.fight!.take(p.arm);
      if (me.mode === 'walk') this.raised = 2.6;
    } else this.gifts!.take(p.gift);
    const gone = ARMS[before.find((i) => !this.fight!.belt.includes(i)) ?? -1];
    if (this.track === id) this.track = -1;
    this.paid(30);
    v.burst(me.x, me.y + 1.6, me.z, lightOf(d.dim), 80, 6);
    v.punch = 1;
    this.slow = 0.6;
    this.audio.playBreakoutRiser(d.dim);
    rumble(0.7, 400);
    this.title(`${d.dim}D · ${'arm' in p ? FAMILIES[ARMS[p.arm].family].name : 'power'}`, name);
    this.say('arm' in p ? `${TRAITS[d.dim]} It is in your hand, and is number ${this.fight!.belt.indexOf(p.arm) + 1} of the four you carry${gone ? `, in place of ${gone.name}, which waits in your satchel` : ''}.` : `${GIFTS[p.gift].how} Press E.`, 8);
    this.save();
  }

  private reading = '';
  private aloud = '';
  private say(text: string, seconds = 3.5, now = false): void {
    // In a game of tag only what belongs to it is said, and what answers a key just pressed. A lesson waits; the rest is not missed.
    if (!now && this.gaming && !this.fight!.down && this.realm!.clock - this.pressedAt > ANSWERED) return void (seconds >= 5 && this.soon(text, seconds));
    this.note = seconds;
    if (text === this.reading) return;
    this.reading = text;
    const said = this.worded(text),
      plain = said.replace(/\d+/g, '');
    this.put(el('world-message'), said);
    // a countdown changes on the glass every second; aloud it is said once
    if (plain !== this.aloud) (this.aloud = plain), (el('world-news').textContent = said);
  }
  /** News that can wait until whatever is being read, heard or fought is over. */
  private soon(text: string, seconds: number): void {
    if (this.news.length < 4 && !this.news.some(([t]) => t === text)) this.news.push([text, seconds]);
  }
  private news: [string, number][] = [];
  /** Keys in a sentence are the ones this player has: their own, a pad's buttons, or on a phone the buttons' names. */
  private worded(text: string): string {
    return this.touching ? forTouch(text) : forKeys(text, this.hooks.key);
  }
  private clearDialogue(): void {
    this.hushReplies();
    this.subs.length = this.subT = 0;
    this.voices.hush();
  }
  private speak(line: string): void {
    if (this.subs.length < 5) this.subs.push(line);
  }
  /** Who of FOLK the line on screen belongs to, or −1. */
  private said = -1;
  private subFor = 1;
  /** A conversation being filmed: `cut` finds the shot for the next line. */
  private film: { cut(speaker: number): void } | null = null;
  /** The first light, or the last, has just caught: show the land, as soon as whoever is in mid-leap has landed. */
  private vista: [Spot, Spot] | null = null;
  /** The first light, seen from the village below it. */
  private outlook(s: Spot): [Spot, Spot] {
    const { x, z } = TOWNS[0],
      d = Math.hypot(x - s.x, z - s.z) || 1,
      from = { x: s.x + ((x - s.x) / d) * 46, y: 0, z: s.z + ((z - s.z) / d) * 46 };
    from.y = ground(from.x, from.z) + 7;
    return [from, { x: s.x, y: s.y + 5, z: s.z }];
  }
  /** A power just won and not yet tried: its number, and how long it is still asked for. */
  private trial = -1;
  private trialT = 0;
  /** Films what is about to be said: with one of FOLK, on the player's own face, or a view of a place. `halt`: worth
   * stopping a ride for. */
  private shoot(who: number, view?: (typeof BEATS)[number]['film'], halt = false): void {
    const me = this.me!,
      r = this.realm!,
      v = this.view!,
      p = FOLK[who],
      rides = halt && me.mode === 'ride' && !me.pillion;
    // (only somebody standing idle: nobody is pulled out of a fight or a climb, nor out of the saddle for small talk)
    if ((!p && !view) || !me.grounded || (me.mode !== 'walk' && !rides) || me.small || me.great > 0 || this.gifts!.spirit || this.fight!.hunted || this.fight!.down || this.bag || this.pantry.shown || this.big || this.offer >= 0) return;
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
  // ── what you answer ────────────────────────────────────────────────────
  private talks = new Talks();
  /** What you may say once the line now coming has been put. */
  private next: Turn['replies'] | null = null;
  /** The answers on the screen, and which is looked at. */
  private answers: Turn['replies'] | null = null;
  private eyed = 0;
  /** A press meant for the line before is not an answer. */
  private settle = 0;
  /** How I come to them, as anybody would see it. */
  private facts(): Facts {
    const w = this.me!.weather,
      pals = this.company[this.slot].pals.filter((p) => !p.waits),
      hour = (this.realm!.clock / DAY) % 1;
    return {
      lights: this.realm!.lights,
      sun: this.surya!.on,
      pal: pals.length > 1 ? `${['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen'][pals.length - 2]} creatures of the old tales` : pals.length ? FABLED[pals[0].kind].name.replace(/^The /, 'the ') : '',
      wet: Math.max(w.rain, w.snow, w.dust) > 0.4,
      night: hour > 0.63 && hour < 0.91,
    };
  }
  private chat(i: number, first = ''): void {
    this.clearDialogue();
    this.audio.playPulse(520, 0.05, 'sine');
    this.voiceTurn(this.talks.open(i, this.facts(), first));
  }
  private voiceTurn(t: Turn): void {
    t.lines.forEach((l) => this.speak(l));
    this.next = t.replies.length ? t.replies : null;
    this.subT = 0;
  }
  /** The next line, for whoever has read this one. */
  private onward(): void {
    this.subT = 0;
    this.voices.hush();
  }
  private showReplies(replies: string[]): void {
    this.next = null;
    this.answers = replies;
    this.settle = 0.35;
    const box = el('world-reply');
    box.replaceChildren(
      ...replies.map((text, i) => {
        const b = document.createElement('button'),
          k = document.createElement('kbd');
        k.textContent = String(i + 1);
        b.append(k, Object.assign(document.createElement('span'), { textContent: text }));
        b.onpointerenter = () => this.eyeReply(i);
        b.onclick = () => this.answer(i);
        return b;
      })
    );
    box.classList.remove('hidden');
    this.eyeReply(0);
    // what was said stands just above what can be answered
    el('world').style.setProperty('--reply', `${box.offsetHeight}px`);
  }
  private eyeReply(i: number): void {
    this.eyed = i;
    [...el('world-reply').children].forEach((b, n) => b.classList.toggle('at', n === i));
  }
  private hushReplies(): void {
    this.next = null;
    this.crossing = false;
    this.rumour = -1;
    this.riddling = -1;
    if (!this.answers) return;
    this.answers = null;
    this.subT = 0;
    this.talks.leave();
    el('world-reply').classList.add('hidden');
  }
  private answer(i: number): void {
    if (!this.answers || this.settle > 0) return;
    this.answers = null;
    el('world-reply').classList.add('hidden');
    this.voices.hush();
    this.audio.playPulse(i ? 494 : 587, 0.05, 'sine');
    if (this.crossing) return this.cross(i);
    if (this.rumour >= 0) return this.showTheWay(i);
    if (this.riddling >= 0) return this.riddled(i);
    const who = this.talks.with,
      turn = this.talks.say(i);
    this.voiceTurn(turn);
    if (!turn.replies.length) this.gossip(who);
    this.save();
  }
  /** The place being told of, or −1; those told of already, and by whom. */
  private rumour = -1;
  private hinted = 0;
  /** Its words, which nobody has recorded. */
  private hearsay = '';
  private gossips = new Set<number>();
  /** On parting, once: something they have heard of that nobody here has found yet. (Not before the first light: there is enough to do.) */
  private gossip(who: number): void {
    const p = FOLK[who],
      r = this.realm!;
    if (!p || !r.lights || this.gossips.has(who)) return;
    const n = rumourAt(p.x, p.z, r.places, this.hinted);
    if (n < 0) return;
    const w = WAYMARKS[n];
    this.gossips.add(who);
    this.hinted |= 1 << n;
    this.rumour = n;
    this.talks.with = who; // (still talking: walking off ends it)
    this.hearsay = `${p.name.split(',')[0]}: ${RUMOURS[n].replace('{way}', compass(gap(p.x, w.x), gap(p.z, w.z)))}`;
    this.speak(this.hearsay);
    this.next = ['Show me the way.', 'Another day.'];
  }
  private showTheWay(i: number): void {
    const n = this.rumour,
      w = WAYMARKS[n];
    this.rumour = -1;
    this.talks.leave();
    this.subT = 0;
    if (i) return;
    if (this.flag?.place !== n) this.leadTo(n);
    this.tell(`The arrow leads to ${w.name.replace(/^The /, 'the ')}. Press V, and the motorbike takes you there.`, 6);
  }
  /** Meera has hidden something, Mohan has a race, and Kumbha wants pictures; and once that is done, each asks me to make one for a friend. Each is offered
   * once in a visit, and not before the first light: there is enough to do. */
  private riddling = -1;
  private riddles = new Set<string>();
  private solved(who: number): boolean {
    if (who === KUMBHA) return this.pictures >= WISHES.length;
    try {
      return !!this.store?.getItem(who === MEERA ? MEERA_DONE : MOHAN_DONE);
    } catch {
      return false;
    }
  }
  private solve(who: number): void {
    try { this.store?.setItem(who === MEERA ? MEERA_DONE : MOHAN_DONE, '1'); } catch { /* (they ask again another day) */ }
  }
  private offers(who: number): boolean {
    if (!this.realm!.lights || this.seeking || this.hiding || this.maker.on || this.circuit.active || this.eras!.era || this.gaming) return false;
    // (whoever has a race of their own, or a friend's, knows what one is, and keeps it)
    if (who === MOHAN && this.made && !this.isMohans(this.made.marks)) return false;
    if (who === KUMBHA && this.wanted) return false;
    return !this.riddles.has(who + (this.solved(who) ? 'b' : 'a'));
  }
  private riddle(who: number): boolean {
    if (!this.offers(who)) return false;
    const done = this.solved(who),
      [line, yes] =
        who === MEERA
          ? done
            ? ['You found all three! Now you. Hide something, write a clue for each, and send it to a friend.', 'Yes. I know a good place.']
            : ['I have hidden three things near people you know. I give you a clue, you follow your nose. Shall we?', 'Yes. What is the first clue?']
          : who === KUMBHA
            ? done
              ? ['Three pictures, three pots! Now take one of whatever you like, and send it to a friend. Not to me. I am out of pots.', 'Yes. Right here.']
              : ['I want to paint something new on my pots, and I never leave them. Bring me three pictures. Shall we?', 'Yes. What of?']
          : done
            ? ['My goat wants a new road. Make one, and send it to a friend. She will watch.', 'Yes. How do I make one?']
            : [`Once round the village, and back to my goats. My fastest goat needs ${GOAT} seconds. You have a motorbike. Shall we?`, 'Yes. Where is the start?'];
    this.riddles.add(who + (done ? 'b' : 'a'));
    this.riddling = who;
    this.talks.with = who; // (still talking: walking off ends it)
    this.hearsay = `${FOLK[who].name.split(',')[0]}: ${line}`;
    this.speak(this.hearsay);
    this.next = [yes, 'Another day.'];
    return true;
  }
  private riddled(i: number): void {
    const who = this.riddling,
      done = this.solved(who);
    this.riddling = -1;
    this.talks.leave();
    this.subT = 0;
    if (i) return;
    if (who === MOHAN) {
      if (done) return this.tell(`Ride your motorbike to where the race should start. ${this.touching ? 'Tap Make a race' : `Press ${this.hooks.key(document.body.classList.contains('pad') ? 'KeyE' : 'KeyM')}`}, and drop gates as you go.`, 9);
      if (!this.made) this.take({ marks: [...MOHANS], seconds: 0 });
      if (!this.rival?.race) this.rival = this.goat;
      return this.raceIt();
    }
    if (who === KUMBHA) {
      if (done) return this.photograph();
      this.keepPictures(0);
      return this.tell(`First, a picture of ${WISHES[0]}. Go close, then ${this.cameraKey} for the camera.`, 9);
    }
    if (!done) this.lookFor(MEERAS);
    else if (!this.hiding && !this.seeking) this.huntMenu();
  }
  /** How many pictures Kumbha has of me, or −1 before he has asked. */
  private pictures = -1;
  private recallPictures(): void {
    let n = -1;
    try { n = parseInt(this.store?.getItem(KUMBHAS) ?? '-1', 10); } catch { /* (he asks again) */ }
    this.pictures = n >= 0 && n <= WISHES.length ? n : -1;
  }
  private keepPictures(n: number): void {
    this.pictures = n;
    try { this.store?.setItem(KUMBHAS, String(n)); } catch { /* (it counts today) */ }
  }
  /** What he wants now, or ''. Somebody else is a friend, if one is in this world. */
  private get wanted(): string {
    const w = WISHES[this.pictures] ?? '',
      pal = this.pictures === 2 && this.me!.friends.find((f) => !f.away);
    return pal ? 'you and a friend' : w;
  }
  private get cameraKey(): string {
    return this.touching ? 'open More and tap Photo' : `press ${this.hooks.key('KeyU')}`;
  }
  /** The picture just taken: is that what he wanted? */
  private judge(): string {
    const want = this.wanted,
      me = this.me!,
      v = this.view!,
      n = this.pictures;
    if (!want) return '';
    const pals = me.friends.filter((f) => !f.away),
      ok =
        n === 0 ? v.showsGoat
        : n === 1 ? me.steeds.some((s, i) => i < BIKE && [0, 1.2, -1.2].some((d) => v.shows(s.x + Math.sin(s.face) * d, ground(s.x, s.z) + 1, s.z + Math.cos(s.face) * d))) // (head, middle or tail)
        : (pals.length ? pals : FOLK.map((p) => ({ x: p.x, y: ground(p.x, p.z), z: p.z }))).some((p) => v.shows(p.x, p.y + 1.2, p.z));
    if (!ok) return `Kumbha wants ${want} in the picture: close, and not hidden, not even by you.`;
    this.keepPictures(n + 1);
    this.audio.playLockChime(this.wanted ? 1 : 3);
    return this.wanted ? `Kumbha will paint that! Next: ${this.wanted}.` : 'That is all three! Go and tell Kumbha.';
  }
  private isMohans(marks: readonly number[]): boolean {
    return marks.join() === MOHANS.join();
  }
  private get goat(): Dare {
    return { seconds: GOAT, score: 0, by: 'Mohan’s goat', race: [...MOHANS] };
  }
  private reply(jp: Set<string>, dt: number): void {
    const me = this.me!,
      p = FOLK[this.talks.with],
      has = (...k: string[]) => k.some((c) => jp.has(c)),
      n = this.answers!.length;
    if (this.crossing ? this.fight!.down : this.fight!.hunted || this.fight!.down || (p ? Math.hypot(me.x - p.x, me.z - p.z) > 7 : !this.aloft)) return void (this.hushReplies(), this.film && this.wrap());
    this.settle -= dt;
    const step = +has('KeyS', 'ArrowDown', 'KeyD', 'ArrowRight') - +has('KeyW', 'ArrowUp', 'KeyA', 'ArrowLeft');
    if (step) this.eyeReply((this.eyed + step + n) % n);
    const digit = [1, 2, 3].findIndex((d) => jp.has('Digit' + d));
    if (digit >= 0 && digit < n) this.answer(digit);
    else if (has('Space', 'Enter', 'KeyE')) this.answer(this.eyed);
    else if (has('KeyC', 'KeyQ', 'KeyT')) this.answer(n - 1);
  }
  // ── the speed of light ─────────────────────────────────────────────────
  /** My own motorbike and how near it is to light; and, sitting behind a friend, whatever time they ride into. */
  private relativity(): void {
    const e = this.eras!,
      me = this.me!,
      own = me.mode === 'ride' && me.steed >= BIKE && !me.driving && !me.beast && !me.pillion,
      near = own ? me.speed / LIGHT : 0;
    if (near > 0.5 && !e.era && this.seen.has('bike')) this.lesson('light', 'This bike stops just short of light. A ramp throws you past it.', 'This bike stops just short of light. A ramp throws you past it.');
    // (the world bends a little before it gives)
    if (near > 0.75) this.view!.warp = Math.max(this.view!.warp, Math.min(1, near - 0.75) * 0.8);
    if (!this.crossing && !me.ramping && e.touches(own && !this.fight!.down ? me.speed : 0)) {
      this.clearDialogue();
      this.crossing = true;
      this.view!.punch = 0.6;
      this.audio.playTwoTones(220, 660, 1.6, 0.1);
      rumble(0.6, 260);
      this.voiceTurn({ lines: ['Nārada: You have caught up with light, and time has let go of you. When shall we go?'], replies: [...e.others.map((t) => ERAS[t].go), STAY] });
    }
    const host = me.pillion && this.figures.find((f) => f === me.pillion);
    if (host) {
      const then: Era = host.aura & AURA.past ? -1 : host.aura & AURA.future ? 1 : 0;
      if (then !== e.era) this.shift(then);
    }
    e.tell();
    for (const t of e.told) {
      const p = e.plots[t.i],
        where = townName(p.town);
      if (Math.hypot(p.x - me.x, p.z - me.z) < 60) this.view!.burst(p.x, p.y + 1, p.z, t.kind === 'planted' ? 0x9aff8a : 0xffd98a, 46, 4);
      if (t.kind === 'planted') {
        this.audio.playLockChime(1 + (t.i % 4));
        this.soon(t.mine ? `Planted outside ${where}. It has a hundred years to grow, and then a hundred more.` : `A friend has planted a sapling outside ${where}, in the past.`, 5);
      } else {
        // (what one finds is for everyone in this world)
        this.fight!.hp = this.fight!.most;
        me.brisk = Math.max(me.brisk, RESTED);
        this.paid(25);
        this.audio.playLockChime(3);
        this.soon(`${t.mine ? 'The fruit of your two-hundred-year tree' : 'A friend shares the fruit of a two-hundred-year tree'}: every heart back, no tiring for ${RESTED} seconds, and 25 coins.`, 6);
        if (e.tasted === e.plots.length) this.title('Eight trees, planted before you were born', 'The orchard of time');
      }
      this.save();
    }
    e.told.length = 0;
  }
  /** What was chosen there: one of the two other times, or to ride on in this one. */
  private cross(i: number): void {
    this.crossing = false;
    this.subT = 0;
    this.me!.ease(AFTER);
    const to = this.eras!.others[i];
    if (to !== undefined) this.shift(to);
  }
  private shift(to: Era): void {
    const e = this.eras!,
      me = this.me!,
      v = this.view!;
    e.era = to;
    v.warp = v.punch = 1;
    v.burst(me.x, me.y + 0.8, me.z, to < 0 ? 0xffc070 : to ? 0x7affe8 : 0xffffff, 80, 9);
    this.audio.playBreakoutRiser(to < 0 ? 2 : to ? 9 : 5);
    rumble(0.9, 420);
    this.place = '';
    this.hush = this.realm!.clock + 5; // (the time says its name first, then the place)
    this.title(ERAS[to].under, ERAS[to].name);
    if (this.seen.has('era' + to)) return;
    this.seen.add('era' + to);
    if (to) this.soon(to < 0 ? 'Nobody you know is born yet. But what you plant here will have grown by the time you are home.' : 'Moss has the towns now. Whatever you planted in the past stands here as a giant.', 7);
  }
  /** E at a plot, in the past or the future. */
  private timely(): boolean {
    const e = this.eras!,
      me = this.me!;
    if (me.mode !== 'walk' || !me.grounded || this.fight!.down) return false;
    return e.act(e.reach(me.x, me.y, me.z));
  }
  /** The nearest ramp that is not under the mist. */
  private nearRamp(at: { x: number; z: number }): Ramp {
    const r = this.realm!;
    let best = r.ramps[0],
      d0 = Infinity;
    for (const p of r.ramps) {
      const d = apart(p.x, p.z, at.x, at.z);
      if (d < d0 && !r.hidden(p.x, p.z)) (best = p), (d0 = d);
    }
    return best;
  }
  /** What there is to do in another time, and where. */
  private errandOfTime(eye: { x: number; z: number }): { goal: string; beside: string; to: { x: number; y: number; z: number } | null } {
    const e = this.eras!,
      i = e.nearest(eye.x, eye.z),
      p = e.plots[i] ?? null,
      far = p ? apart(p.x, p.z, eye.x, eye.z) : 0,
      way = p ? (far < 4 ? 'right here' : `${Math.round(far / 5) * 5} m ${compass(gap(eye.x, p.x), gap(eye.z, p.z))}`) : '',
      ramp = this.nearRamp(eye),
      home = `To go home, ride up a ramp again: ${Math.round(apart(ramp.x, ramp.z, eye.x, eye.z) / 5) * 5} m ${compass(gap(eye.x, ramp.x), gap(eye.z, ramp.z))}.`;
    if (e.era < 0) return { goal: p ? `Plant a sapling outside ${townName(p.town)}: ${way}.` : 'All is planted that can be. See what has become of it in the future.', beside: home, to: p ?? ramp };
    return { goal: p ? `Taste the fruit of the great tree outside ${townName(p.town)}: ${way}.` : e.planted ? 'No fruit is left. Plant more in the past.' : 'No great tree stands here. Plant one in the past.', beside: home, to: p ?? ramp };
  }

  private paper: Paper | null = null;
  /** Holds up what the words are about, for as long as they are about it. */
  private showPaper(what: Paper | null): void {
    if (what === this.paper) return;
    this.paper = what;
    const box = el('world-paper');
    box.classList.toggle('on', !!what);
    if (!what) return;
    box.dataset.what = what;
    box.setAttribute('aria-label', PAPERS[what]);
    box.replaceChildren(drawPaper(what));
  }
  private subtitles(dt: number): void {
    this.subT -= dt;
    this.voices.update(dt);
    this.view!.articulation = this.voices.articulation;
    this.view!.speaking = this.voices.left > 0 || this.subT > this.subFor * 0.3 ? this.said : -1;
    const box = el('world-sub');
    // a line stays until it has been said as well as read
    if (this.subT > 0 || this.voices.left > 0) return;
    // (what you were asked stays until you answer)
    if (this.answers && (this.crossing || !this.subs.length)) return;
    if (this.answers) this.hushReplies();
    // (nobody talks over a chase, unless you stand there and listen)
    if (this.gaming && this.subs.length && this.beside() < 0) return void (box.classList.remove('on'), this.voices.hush());
    const line = this.subs.shift();
    box.classList.toggle('on', !!line);
    if (!line) {
      this.showPaper(null);
      this.said = -1;
      return this.voices.hush();
    }
    const [who, words] = spoken(line),
      b = document.createElement('b');
    b.textContent = who;
    box.replaceChildren(b, words);
    this.showPaper(SHOWS.find(([start]) => line.startsWith(start))?.[1] ?? null);
    this.said = FOLK.findIndex((f) => who && f.name.split(/[ ,]/)[0] === who.split(/[ ,]/)[0]);
    this.view!.denying = denies(words);
    this.film?.cut(this.said);
    if (this.hooks.voice() && !this.crossing && line !== this.hearsay && !unvoiced(line)) void this.voices.say(who, words);
    if (this.next && !this.subs.length) this.showReplies(this.next);
    this.subT = this.subFor = readingTime(line);
  }

  /** Who of FOLK stands close enough to talk to, or −1. (Not one who is out walking.) */
  private beside(): number {
    const me = this.me!,
      b = this.journey!.beat,
      i = !this.eras!.era && me.grounded && !(me.driving && (me.speed > 2 || this.circuit.active)) ? folkNear(me.x, me.y, me.z, this.realm!.woken) : -1;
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
    if (this.next) return this.onward();
    this.clearDialogue();
    this.audio.playPulse(520, 0.05, 'sine');
    const part = this.journey!.beat;
    if (part?.act === 'talk' && part.who === i) return r.nextBeat(); // (what is said comes to everyone, in `turned`)
    if (q >= 0 && stage === 2) {
      r.endQuest(q);
      this.speak(QUESTS[q].thanks);
      return this.shoot(i);
    }
    // (his errand has a clock, and may never be done: his pictures do not wait for it)
    if (i === KUMBHA && stage === 1 && r.questLeft(q) < 0 && this.riddle(i)) return this.shoot(i);
    if (q >= 0 && (stage === 0 || (stage === 1 && r.questLeft(q) < 0))) {
      r.beginQuest(q);
      this.speak(QUESTS[q].ask);
      if (!QUESTS[q].limit) this.shoot(i); // (that one's clock is running)
      return;
    }
    if (stage === 1 && QUESTS[q].limit) return this.speak(`${who.name.split(',')[0]}: Go, go! It will not wait.`);
    const dread = WYRMS.findIndex((w, n) => w.who === i && !r.ally(n));
    if (dread >= 0 && !this.seen.has('plea' + dread)) {
      this.seen.add('plea' + dread);
      this.speak(`${who.name.split(',')[0]}: ${WYRMS[dread].plea}`);
      return this.shoot(i);
    }
    const calm = WYRMS.findIndex((w, n) => w.who === i && r.ally(n));
    if (calm >= 0 && !this.seen.has('thanks' + calm)) {
      this.seen.add('thanks' + calm);
      this.speak(WYRMS[calm].thanks);
      return this.shoot(i);
    }
    if ((i === MEERA || i === MOHAN || i === KUMBHA) && this.riddle(i)) return this.shoot(i);
    this.chat(i, stage === 1 ? 'Not yet? No hurry. Some hurry.' : '');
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
          const wait = needs(r, me, n, i);
          if (wait) return void (this.note <= 0 && this.say(wait, 3));
          r.find(n, i);
          r.take(me.slot);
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
    const slow = this.figures.some((f, i) => i !== this.slot && f && !this.gone(i) && Math.hypot(f.x - a.x, f.z - a.z) < ASCENT_SITES[a.dim].r + 14 && !at(f, 6));
    if (slow) {
      const wait = 'The light waits for everyone. Help your friend up.';
      if (this.note <= 0 || el('world-message').textContent !== wait) this.say(wait, 2);
      return;
    }
    r.light(a.dim);
  }
  private sealed(dim: number): string {
    const t = COUNTRY_OF_CLIMB[dim];
    if (this.realm!.lost(t)) return `This light lies in ${townName(t)}’s country, and the mist still has that.`;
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
    if (this.realm!.clock < this.hush) return;
    const me = this.me!,
      r = this.realm!,
      a = r.ascentAt(me.x, me.z),
      sky = this.aloft,
      town = sky ? null : townAt(me.x, me.z),
      wonder = a || town || sky ? -1 : WONDERS.findIndex((w) => Math.hypot(me.x - w.x, me.z - w.z) < 24),
      { land, much } = countryAt(me.x, me.z),
      name = sky ? ISLET.name.split(',')[0] : a ? LORE[a.dim].name : town?.name ?? WONDERS[wonder]?.name ?? (land && much > 0.6 && me.x * me.x + me.z * me.z < WORLD_R * WORLD_R && terrainAt(me.x, me.z) === 'village' ? land.name : '');
    if (name === this.place) return;
    // Racing through, or with someone after you, only a city says its name: the rest waits until you slow down.
    if (name && !town && ((me.mode === 'ride' && me.speed > 12) || this.fight!.hunted)) return;
    this.place = name;
    this.later = '';
    if (!name) return;
    if (!a && !town) {
      // open country and wonders are announced once a visit
      if (this.seen.has(name)) return;
      this.seen.add(name);
      this.title(sky ? 'The island that guesses' : wonder < 0 ? 'Open country' : 'A wonder', name);
      if (wonder >= 0 && !r.shines(wonder)) this.soon('Climb to its lamp and light it.', 5);
      return;
    }
    this.title(a ? `One of twelve climbs · ${a.dim} ${a.dim === 1 ? 'dimension' : 'dimensions'}` : '', name);
    if (!a) {
      const t = TOWNS.indexOf(town!);
      if (r.visited(t) || r.gone(t)) return;
      r.visit(t);
      this.save();
      if (!t) return; // (where you begin)
      return this.soon('A new city. You can travel here from the map now.', 5);
    }
    if (!r.open(a.dim)) return this.say(this.sealed(a.dim), 5);
    if (!this.seen.has('come' + a.dim) && !r.lit(a.dim)) {
      this.seen.add('come' + a.dim);
      this.speak(LORE[a.dim].come);
      if (me.mode !== 'ride') this.view!.lift = -0.1; // up at what there is to climb
    }
    if (r.lit(a.dim) || this.seen.has(LORE[a.dim].how)) return;
    this.later = LORE[a.dim].how; // (after Nārada: never two things to read at once)
  }

  // ── the outland's places and countries ─────────────────────────────────
  private borders = new Borders();
  /** Where I was at the last look. */
  private trod: { x: number; z: number } | null = null;
  /** Places come to in a game of tag: told when it is over. */
  private readonly passed: number[] = [];
  /** Too fast for more than a name. */
  private get rushing(): boolean {
    return this.me!.mode !== 'walk' && this.me!.speed > 16;
  }
  /** Out beyond the homeland: what I come by is found, and a country says its name. */
  private wander(): void {
    const me = this.me!,
      r = this.realm!,
      { x, z } = me,
      was = this.trod;
    this.trod ??= { x, z };
    if (!this.aloft) r.findPlaces(comeBy(was?.x ?? x, was?.z ?? z, x, z) & ~r.places);
    (this.trod.x = x), (this.trod.z = z);
    const playing = this.tag.plays(this.slot);
    if (this.passed.length && !playing && !this.tag.phase) {
      const names = this.passed.map((n) => WAYMARKS[n].name.replace(/^The /, 'the ')),
        last = names.pop();
      this.soon(`While you played, you found ${names.length > 2 ? `${names.length + 1} new places. They are on your map` : names.length ? `${names.join(', ')} and ${last}` : last}.`, 6);
      this.passed.length = 0;
      this.lanternsDue = true;
    }
    if (this.lanternsDue && !playing && this.titleT <= 0) this.placesNews();
    const out = x * x + z * z > WORLD_R * WORLD_R,
      { land, much } = countryAt(x, z),
      free = !playing && this.titleT <= 0 && !this.film && !this.big && !this.fight!.hunted && !this.fight!.down && r.clock > this.hush,
      name = this.borders.cross(out ? (land?.name ?? '') : '', much, r.clock, free);
    if (name) this.title('Open country', name, this.rushing);
  }
  /** A place of the outland was found, by me or a friend. */
  private placed(n: number): void {
    const w = WAYMARKS[n],
      r = this.realm!,
      near = (p: { x: number; z: number }, more: number) => apart(p.x, p.z, w.x, w.z) - w.r - COME_BY < more;
    this.save();
    if (near(this.me!, 40)) {
      if (this.tag.plays(this.slot)) return void this.passed.push(n);
      this.title(`Place ${howMany(r.places)} of ${WAYMARKS.length}`, w.name, this.rushing, w.said);
      this.audio.playLockChime(1 + (n % 4));
      rumble(0.3, 160);
      if (this.me!.mode === 'walk') this.view!.lift = -0.16; // up after its lantern
    } else {
      if (this.tag.plays(this.slot)) return;
      const i = this.figures.findIndex((f, k) => f && k !== this.slot && near(f, 160));
      this.soon(`${i < 0 ? 'A friend' : this.hooks.name(i)} has found ${w.name.replace(/^The /, 'the ')}.`, 4);
    }
    this.lanternsDue = true;
  }
  /** A stone ring, and everyone on their feet beside it. */
  private stand(dt: number): void {
    const r = this.realm!,
      ring = this.view!.ring;
    this.feet.length = 0;
    if (this.me!.mode === 'walk' && !this.fight!.down && !this.aloft && !this.tag.phase && !this.hide.phase) this.feet.push(this.me!);
    if (this.feet.length) for (let i = 0; i < 3; i++) {
      const f = i === this.slot || this.gone(i) ? null : this.figures[i];
      if (f && MODES[f.mode] === 'walk' && !f.down && (f.aura & AURA.past ? -1 : f.aura & AURA.future ? 1 : 0) === this.eras!.era) this.feet.push(f);
    }
    if (ring.step(dt, this.feet, r.whole)) r.makeWhole(ring.n);
    // the first one is given a word, after a while of looking at it
    if (ring.n < 0 || r.whole || this.seen.has('ring')) return void (this.puzzled = 0);
    if ((this.puzzled += dt) < 9) return;
    this.seen.add('ring');
    this.soon(ring.gaps > 1 ? `There are ${ring.gaps} gaps in this ring of stones, and ${ring.gaps} of you.` : 'There is a gap in this ring of stones. It is about as wide as you.', 6);
  }
  private feet: { x: number; y: number; z: number }[] = [];
  private puzzled = 0;
  /** A stone ring is whole, by me or a friend. */
  private ringed(n: number): void {
    const p = RINGS[n],
      whole = this.realm!.whole,
      many = RINGS.filter((_, i) => (whole >> i) & 1).length,
      all = whole === WHOLE;
    if (Math.hypot(p.x - this.me!.x, p.z - this.me!.z) < 30) {
      this.view!.burst(p.x, ground(p.x, p.z) + 0.6, p.z, 0xffd27a, 36, 3);
      this.audio.playLockChime(1 + (n % 4));
      rumble(0.3, 160);
      this.paid(all ? 60 : 15);
      this.tell(all ? 'The last ring is whole. All eight of them remember you now. 60 coins lay under the stone.' : `The ring is whole. 15 coins lay in the grass. ${many === 1 ? 'There are seven more like it.' : `${many} of ${RINGS.length} rings.`}`, 6);
    } else this.soon(`A friend has made a stone ring whole. ${many} of ${RINGS.length}.`, 4);
    this.save();
  }
  /** Something of the lanterns is still to be said, once the card is gone. */
  private lanternsDue = false;
  /** The first lantern, and the last. */
  private placesNews(): void {
    this.lanternsDue = false;
    const all = this.realm!.places === EVERY_PLACE,
      key = all ? 'lanterns all' : 'lanterns';
    if (this.seen.has(key) || (!all && howMany(this.realm!.places) > 1)) return;
    this.seen.add(key).add('lanterns');
    this.soon(all ? 'All fifteen places found. Tārā has strung their lanterns together. Go home and look up.' : 'A lantern goes up over every place you find, and Tārā hangs one more over the village to match.', 8);
  }

  /** Something of the story was found, by me or a friend. */
  private found(n: number): void {
    const b = this.journey!.beat,
      p = b && this.journey!.place(n);
    if (!b || !p) return;
    this.view!.burst(p.x, p.y + 1, p.z, 0xfff0d0, 26, 3);
    if (Math.hypot(p.x - this.me!.x, p.z - this.me!.z) < 12) rumble(0.25, 90); // (not for what a friend finds far away)
    this.save();
    if (b.act === 'order') this.audio.playTwoTones(NOTES[n], NOTES[n] * 1.5, 1.6, 0.1);
    else this.audio.playLockChime(1 + (n % 4));
    if (b.tells && !b.spots.every((_, i) => this.realm!.hasBit(i))) {
      this.clearDialogue();
      this.speak(b.tells[n]);
    } else if (b.tells) this.lastWord = b.tells[n];
  }
  private lastWord = '';

  private told(t: Told): void {
    const v = this.view!,
      me = this.me!;
    if (t.kind === 'beat') return this.turned(t.beat, t.last);
    if (t.kind === 'bit') return this.found(t.n);
    if (t.kind === 'ally') {
      const w = WYRMS[t.n],
        near = Math.hypot(w.x - me.x, w.z - me.z) < 90;
      if (near) this.paid(BOUNTY(4) * 2);
      this.save(); // (the coins with it: whoever leaves now has both)
      if (!near) return this.soon(`${w.short} has given its word. Press J to call it.`, 6);
      this.fight!.hp = this.fight!.most;
      this.slow = 0.9;
      v.punch = 1;
      v.burst(w.x, ground(w.x, w.z) + 2, w.z, 0xffd98a, 90, 8);
      this.audio.playBreakoutRiser(6);
      rumble(0.8, 500);
      this.clearDialogue();
      this.speak(w.yields);
      v.gladden(w.town);
      this.vowed = { n: t.n, at: this.realm!.clock + 6 };
      return;
    }
    if (t.kind === 'rally') {
      const c = CAMPS[t.camp];
      if (Math.hypot(c.x - me.x, c.z - me.z) > 60) return;
      v.burst(c.x, ground(c.x, c.z) + 1, c.z, 0xc86aff, 60, 6);
      this.audio.playBreakoutRiser(1);
      return this.say(`${c.name} is back at its fire, ${this.realm!.lights ? 'and stronger than before' : 'as strong as before'}. Make ready.`, 5);
    }
    if (t.kind === 'place') return this.placed(t.n);
    if (t.kind === 'ring') return this.ringed(t.n);
    if (t.kind === 'cast') return this.cast(t.who, t.power);
    if (t.kind === 'deed') return this.quest(t.deed, t.stage);
    if (t.kind === 'piece') {
      const p = DEEDS[this.realm!.deed]?.spots[t.n];
      if (p) v.burst(p.x, p.y + 0.5, p.z, 0xffffff, 30, 4);
      if (p && Math.hypot(p.x - me.x, p.z - me.z) < 12) rumble(0.25, 90);
      return this.audio.playLockChime(1 + (t.n % 4));
    }
    if (t.kind === 'lit') {
      const s = this.realm!.ascents[t.dim].summit;
      v.burst(s.x, s.y + 1, s.z, 0xffd070, 90, 7);
      v.warp = 1;
      this.audio.playBreakoutRiser(t.dim);
      rumble(0.8, 400);
      this.speak(LORE[t.dim].lit);
      this.gifts!.take(t.dim);
      const n = this.realm!.lights;
      this.title(`${n} of 12 lights`, `${LORE[t.dim].name} is lit`);
      this.soon(n === 12 ? 'All twelve lights burn. The land is awake.' : `The light lends you a power for good: ${GIFTS[t.dim].name}. Press E to use it, anywhere away from the twelve climbs.`, 7);
      this.trial = t.dim;
      this.trialT = 45;
      this.owed = t.dim;
      this.offering = 3;
      this.vista = n === 12 ? ALL_LIT : n === 1 ? this.outlook(s) : null;
      this.save();
      if (t.dim === this.dim && !this.done) {
        this.finish();
      }
    } else if (t.kind === 'quest') {
      const q = QUESTS[t.quest];
      if (t.stage === 3) this.paid(20);
      this.save();
      if (t.stage === 1) this.soon(`New errand: ${q.name}`, 4);
      if (t.stage === 2) this.say(`${q.spots.length > 1 ? 'All found' : 'Done'}. Go back to ${FOLK[q.who].name}.`, 5);
      if (t.stage === 3) {
        this.say(`Errand done: ${q.name}. They press 20 coins on you.`, 5);
        this.audio.playLockChime(3);
      }
    } else if (t.kind === 'late') {
      this.say(`Time ran out for “${QUESTS[t.quest].name}”. Ask ${FOLK[QUESTS[t.quest].who].name} to try again.`, 6);
      this.audio.playErrorThud();
    } else if (t.kind === 'spot') {
      const q = QUESTS[t.quest];
      this.save();
      if (this.realm!.questStage(t.quest) < 2) this.say(`${q.thing[0].toUpperCase()}${q.thing.slice(1)}: ${q.spots.filter((_, i) => this.realm!.found(t.quest, i)).length} of ${q.spots.length}`);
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
      case 'swing':
        if (this.fight!.bare || ARMS[this.fight!.arm].family !== 0 || !a.playFoley?.('blade', .74)) a.playWhoosh();
        break;
      case 'bolt':
        this.beamed = false;
        a.playPulse(620 + 90 * Math.random(), 0.08, 'triangle');
        a.playWhoosh(0.35);
        rumble(0.12, 40);
        break;
      case 'beam':
        this.beamed = true;
        a.playPulse(196, 0.16, 'sawtooth');
        a.playImpact(0.8);
        v.burst(me.x, me.y + 1.3, me.z, 0xffd98a, 30, 5);
        v.punch = 0.6;
        weigh(0, 0.7, 0.6);
        break;
      case 'plunge': {
        const radius = this.fight!.shock;
        v.wave(me.x, me.y, me.z, radius, 0xffd274);
        v.burst(me.x, me.y + 0.12, me.z, 0xffc371, 25, radius);
        v.punch = 0.48;
        a.playImpact(0.85);
        weigh(0.055, 0.65, 0.66);
        break;
      }
      case 'rings': a.playPulse(1568, 0.09, 'sine'); v.burst(me.x, me.y + 1.2, me.z, lightOf(ARMS[this.fight!.arm].dim), 10, 1.6); rumble(0.25, 60); break;
      case 'great': {
        // (as it lands, not as it is let go)
        const kind = ARMS[this.fight!.arm].family,
          c = lightOf(ARMS[this.fight!.arm].dim);
        this.seen.add('great' + kind);
        a.playWhoosh();
        v.punch = 0.7;
        if (kind === 1) for (let i = 0; i < 7; i++) v.burst(me.x + Math.sin(me.face) * i, me.y + 1.1, me.z + Math.cos(me.face) * i, c, 4, 1.6);
        if (kind === 2) {
          a.playImpact(1);
          v.wave(me.x, me.y, me.z, 5.6, 0xffc27a);
          v.shake = Math.max(v.shake, 1.6);
          v.burst(me.x, me.y + 0.1, me.z, 0xe0c090, 60, 8);
          rumble(0.9, 240);
        } else if (kind === 0) v.wave(me.x, me.y + 0.9, me.z, 3.8, c), v.burst(me.x, me.y + 1, me.z, c, 34, 6);
        break;
      }
      case 'throw': a.playWhoosh(); a.playPulse(196, 0.09, 'triangle'); v.punch = 0.25; rumble(0.3, 80); if (!this.seen.has('axe')) this.seen.add('axe'), this.say(this.touching ? 'Fists until it is back. Tap Call axe, and it cuts its way home.' : 'Fists until it is back. Q, or right click, calls it home, through whoever is in between.', 6); break;
      case 'stick': {
        const x = this.fight!.thrown,
          far = x ? Math.hypot(x.x - me.x, x.z - me.z) : 99;
        if (!x) break;
        a.playImpact(Math.max(0.12, 0.75 - far / 60));
        v.burst(x.x, x.y, x.z, x.foe ? 0xffb070 : 0xd8c8a8, 22, 3);
        if (far < 14) v.shake = Math.max(v.shake, 0.35);
        break;
      }
      case 'call': a.playPulse(294, 0.1, 'triangle'); a.playWhoosh(); if (this.fight!.thrown) v.burst(this.fight!.thrown.x, this.fight!.thrown.y, this.fight!.thrown.z, 0xffffff, 12, 3); break;
      case 'catch': a.playClang(true); a.playImpact(0.55); weigh(0.07, 0.75, 0.75); v.punch = 0.55; v.burst(me.x - Math.cos(me.face) * 0.5, me.y + 1.4, me.z + Math.sin(me.face) * 0.5, lightOf(ARMS[this.fight!.arm].dim), 20, 3.4); break;
      case 'game': {
        const b = this.fight!.game;
        if (!b) break;
        a.playImpact(0.35);
        v.burst(b.x, ground(b.x, b.z) + SORTS[b.sort].tall * 0.7, b.z, 0xe8b890, 10, 2.4);
        weigh(0.03, 0.25, 0.3);
        break;
      }
      case 'power': {
        const g = me.giant;
        if (!g) break;
        a.playImpact(0.8);
        a.playPulse(70 + g.size * 9, 0.22, 'sawtooth');
        if (g.power.shared) a.playTwoTones(392, 587, 1, 0.08);
        v.shake = Math.max(v.shake, 0.6);
        v.punch = 0.5;
        rumble(0.7, 220);
        break;
      }
      case 'risen': a.playLockChime(3); v.burst(me.x, me.y + 1, me.z, 0xff7a1e, 60, 6); v.warp = 0.6; this.say('Out of the ash, as the phoenix does. You rise again.', 4); break;
      case 'maul': a.playImpact(0.7); a.playPulse(92, 0.16, 'sawtooth'); v.shake = Math.max(v.shake, 0.7); v.punch = 0.4; rumble(0.6, 200); break;
      case 'saved': a.playLockChime(3); v.burst(me.x, me.y + 0.8, me.z, 0xffe08a, 50, 5); v.warp = 0.6; this.save(); this.say('One drop of sanjīvanī. You stand up again.', 4); break;
      case 'hit':
        // the great blow is told of once for each kind of weapon, when the fight in which it was first used is over
        if (!this.fight!.bare && !this.seen.has('great' + ARMS[this.fight!.arm].family)) {
          const { name, how } = GREAT[ARMS[this.fight!.arm].family];
          this.seen.add('great' + ARMS[this.fight!.arm].family);
          this.soon(`${name}. ${how}`, 6);
        }
        // (one impact at a time is heard: the blow that fells is the heavy one)
        a.playImpact(f?.mine ? 0.9 : 0.45, this.blows.next(this.realm!.clock)); spark(0xffb070, 12, 3); weigh(0.05, 0.4, 0.35); break;
      case 'heavy':
        if (this.fight!.shock) break; // the whole shockwave has one impact
        a.playImpact(0.95, this.blows.next(this.realm!.clock)); spark(0xffe0a0, 28, 5); weigh(0.1, 1, 0.8); v.punch = 0.6; break;
      case 'clang':
        v.impact(-Math.sin(me.face), -Math.cos(me.face), 0.54);
        a.playClang(false);
        spark(0xffffff, 14, 4);
        weigh(0.04, 0.5, 0.4);
        if (this.fight!.struck && this.realm!.camps.warder(this.fight!.struck)) this.say('The bell guards it. Strike the one who rings it, and the guard is gone.', 4);
        else this.say(me.friends.length ? `The ${this.fight!.struck?.kind === 4 ? 'champion' : 'captain'} guards whoever is in front. One of you hold its eye, the other go round.` : `The ${this.fight!.struck?.kind === 4 ? 'champion' : 'captain'} guards its front. Dodge (C) through its blow and it is left open.`, 4);
        break;
      case 'dodge': a.playWhoosh(); v.burst(me.x, me.y + 0.1, me.z, 0xd8c8a8, 8, 1.6); break;
      case 'parry':
        if (!a.playFoley?.('parry')) a.playClang(true);
        a.playPulse(880, 0.13, 'triangle');
        v.burst(me.x + Math.sin(me.face) * 0.65, me.y + 1.25, me.z + Math.cos(me.face) * 0.65, 0xb0f6ff, 26, 5);
        weigh(0.065, 0.45, 0.5);
        this.slow = 0.32;
        this.say('Parried! Strike to counter.', 1.1);
        break;
      case 'counter':
        v.burst(me.x, me.y + 0.2, me.z, 0xffda86, 17, 3.5);
        a.playPulse(330, 0.12, 'triangle');
        break;
      case 'swap': {
        a.playImpact(0.6);
        a.playWhoosh();
        const c = this.gifts!.coat;
        if (c) v.towns.leave(c), v.burst(c.x, c.y + 1, c.z, 0xd8d4cc, 40, 3.2);
        this.gifts!.coat = null;
        v.burst(me.x, me.y + 0.9, me.z, 0xb9b4c4, 26, 3);
        v.snap(me.face);
        this.slow = 0.5;
        rumble(0.6, 140);
        this.say('It struck a coat. You are behind it: strike!', 1.8);
        break;
      }
      case 'perfect':
        a.playClang(true);
        v.burst(me.x, me.y + 1, me.z, 0x8fe0ff, 30, 4);
        this.slow = 0.55;
        v.warp = 0.5;
        this.say('Perfect dodge. It is open: strike!', 1.6);
        break;
      case 'hurt': case 'down':
        v.impact(me.dash.x, me.dash.z, 1.6);
        if (d === 'down') {
          const c = CAMPS.find((p) => Math.hypot(p.x - me.x, p.z - me.z) < 45);
          this.beaten = this.realm!.camps.foes.some((q) => q.kind === 4 && !q.down && Math.hypot(q.x - me.x, q.z - me.z) < 45) ? 'The champion' : (c?.name ?? 'The doubts');
        }
        a.playImpact(0.8);
        weigh(0.08, 1.2, 0.9);
        this.from(-me.dash.x, -me.dash.z);
        el('world-hurt').classList.add('on');
        requestAnimationFrame(() => requestAnimationFrame(() => el('world-hurt').classList.remove('on')));
        break;
      case 'returned': a.playClang(true); spark(0xff76ce, 26, 5); weigh(0.06, 0.6, 0.6); v.punch = 0.5; this.say('Struck back!', 1.4); break;
      case 'turned': a.playClang(true); v.burst(me.x, me.y + 1, me.z, 0xc07aff, 24, 4); break;
      case 'up': a.playLockChime(2); v.burst(me.x, me.y + 0.8, me.z, 0xc8ff8a, 24); this.say('Up again.', 2); break;
      case 'wake': this.hush = this.realm!.clock + 6; v.snap(); v.warp = 0.8; this.speak('Nārada: You lay down in the wrong place. I moved you. The doubts are still there, and so are you.'); this.say(`${this.beaten || 'The doubts'} beat you this time. You wake at a safe place, with every heart.`, 6);
    }
  }
  /** Which side of the screen a blow comes from: that edge reddens most. True when it is out of sight. */
  private from(x: number, z: number): boolean {
    const yaw = this.view!.yaw,
      l = Math.hypot(x, z) || 1,
      ahead = (-x * Math.sin(yaw) - z * Math.cos(yaw)) / l,
      right = (x * Math.cos(yaw) - z * Math.sin(yaw)) / l,
      e = el('world-hurt');
    e.style.setProperty('--hx', `${Math.round(50 + 50 * right)}%`);
    e.style.setProperty('--hy', `${Math.round(50 - 50 * ahead)}%`);
    return ahead < 0.45;
  }
  private warned = '';
  /** Prefer the first attack that can actually reach us, including a
   * sweep meant for a friend. A second attacker can be out of view. */
  private heed(): void {
    const m = this.me!, fight = this.fight!, c = this.realm!.camps;
    let next: Foe | null = null, behind: Foe | null = null;
    if (!fight.down) for (const f of c.foes) {
      if (f.down || f.state !== 'wind' || Math.hypot(f.x - m.x, f.z - m.z) > 20) continue;
      const close = c.lands(f, m.x, m.y, m.z, 0.4);
      if (close && (!next || c.windLeft(f) < c.windLeft(next))) next = f;
      if (!behind && (close || f.at === m.slot) && this.from(f.x - m.x, f.z - m.z)) behind = f;
    }
    el('world-hurt').classList.toggle('near', !!behind);
    if (behind && this.warned !== `${behind.id} ${behind.blow}`) {
      this.warned = `${behind.id} ${behind.blow}`;
      this.audio.playPulse(196, 0.12, 'triangle');
    }
    const cue = el('world-timing'), counter = fight.counter;
    let label = '', phase = '', fill = 0;
    if (counter) {
      label = 'Counter';
      phase = 'counter';
      fill = fight.counterTime / COUNTER;
    } else if (next && fight.able && m.grounded && m.mode === 'walk' && !fight.roll) {
      const shape = c.shape(next), parry = (fight.canParry || fight.guard) && fight.parryable(next);
      const now = c.windLeft(next) < (parry ? PARRY : 0.25);
      label = shape === 'wave' ? 'Jump' : parry ? 'Parry' : 'Dodge';
      if (fight.guard && parry) label = 'Guard up';
      else if (now) label += ' now';
      phase = now ? 'now' : 'wind';
      fill = c.charge(next);
    } else if (fight.charge > 0.12) {
      label = fight.charge >= RINGS_AT ? 'Release' : GREAT[ARMS[fight.arm].family].name;
      phase = fight.charge >= RINGS_AT ? 'now' : 'charge';
      fill = Math.min(1, fight.charge / RINGS_AT);
    }
    if (cue.className !== (phase || 'hidden')) cue.className = phase || 'hidden';
    if (label) {
      this.text('world-move', label);
      cue.style.setProperty('--fill', String(Math.round(fill * 100) / 100));
    }
  }
  private battle(kind: 'felled' | 'camp' | 'roused' | 'hood', id: number): void {
    if (kind === 'roused' || kind === 'hood') return this.humbled(kind, this.realm!.camps.foes[id]);
    const v = this.view!,
      p = kind === 'camp' ? CAMPS[id] : this.realm!.camps.foes[id];
    v.burst(p.x, ground(p.x, p.z) + 1, p.z, kind === 'camp' ? 0xffd98a : 0xc86aff, kind === 'camp' ? 80 : 30, kind === 'camp' ? 7 : 3.5);
    if (kind === 'felled') {
      const f = this.realm!.camps.foes[id];
      if (f.kind !== 8 && Math.hypot(f.x - this.me!.x, f.z - this.me!.z) < 30) {
        this.paid(BOUNTY(f.kind));
        if (f.mine) {
          this.freeze = Math.max(this.freeze, 0.12);
          v.punch = Math.max(v.punch, 0.6);
          v.shake = Math.max(v.shake, 0.9);
          this.audio.playImpact(0.9);
          rumble(0.7, 140);
        }
      }
      return;
    }
    this.fight!.hp = this.fight!.most;
    this.audio.playBreakoutRiser(4);
    this.slow = 0.7;
    v.punch = 1;
    this.say(this.realm!.rallied(id) ? `${CAMPS[id].name} is sent home again. Every heart is full.` : `${CAMPS[id].name} is sent home. You carry one more heart. Its fire can call them back, if you want the fight again.`, 7);
    this.save();
  }

  private happened(d: Did): void {
    const me = this.me!,
      v = this.view!,
      a = this.audio,
      puff = (c: number, n: number, k = 2) => v.burst(me.x, me.y + 0.1, me.z, c, n, k),
      foot = this.footing();
    switch (d) {
      case 'jump':
        if (me.bounds) {
          puff(0xffcf73, 10 + 4 * me.bounds, 2.4);
          a.playPulse(330 * 2 ** (me.bounds / 4), 0.09, 'triangle');
          rumble(0.15, 60);
        }
        a.playWhoosh();
        break;
      case 'leap': case 'glide': a.playWhoosh(); break;
      case 'soar':
        a.playWhoosh();
        puff(0xffc65c, 24, 5);
        v.punch = 0.4;
        rumble(0.3, 90);
        break;
      case 'land': {
        if (this.fight!.shock) return v.land(1);
        const force = Math.min(1, me.landingSpeed / 13);
        if (this.wheels) {
          if (force > .2) a.playImpact(.15 + .45 * force);
        } else if (me.mode !== 'walk' || force < .38 || !a.playFoley?.('land', .35 + .65 * force))
          a.playFootstep(foot, .25 + force * .65);
        if (force > 0.35) puff(foot === 'snow' ? 0xe7f6ff : foot === 'grass' ? 0xafa668 : 0xd8c8a8, Math.ceil(force * 7), 0.68 + force);
        if (me.mode === 'walk') v.land(force);
        if (force > .75) rumble(1.4 * (force - .5), 90); // (an ordinary running jump lands at about .67)
        break;
      }
      case 'thud': {
        if (this.fight!.shock) return v.land(1.4);
        const rolled = this.fight!.tuck();
        if (me.mode === 'walk') v.land(rolled ? 0.7 : 1.4);
        a.playImpact(rolled ? 0.35 : 0.6);
        puff(0xd8c8a8, 18);
        v.shake = Math.max(v.shake, rolled ? 0.3 : 0.8);
        rumble(rolled ? 0.3 : 0.6, 150);
        break;
      }
      case 'splash': a.playWhoosh(); a.playImpact(0.4); rumble(0.35, 140); puff(0xc8f0ff, 24); break;
      case 'grab': case 'top': a.playFootstep(foot, d === 'grab' ? 0.32 : 0.48); break;
      case 'tired': this.say('Out of breath. Rest on your feet a moment.'); a.playErrorThud(); break;
      case 'thrown': this.say('The shiver threw you off. Jump as the gold reaches you.', 4); a.playImpact(0.9); v.shake = 1; rumble(0.9, 200); break;
      case 'sheet': case 'paint': case 'fold': case 'flip': if (d === 'fold') v.snap(), (v.pitch = Math.max(v.pitch, 0.2)); v.warp = 0.55; a.playPulse(d === 'fold' ? 330 : 440, 0.1, 'triangle'); puff(0xb8d8ff, 18); break;
      case 'small': case 'grown': a.playPulse(d === 'small' ? 880 : 300, 0.09, 'sine'); puff(0xffc8e0, 20); break;
      case 'stone': {
        a.playImpact(0.35);
        const mine = this.realm!.stones[this.slot],
          s = mine[mine.length - 1];
        if (plates.some((p) => p.x === s.x && p.z === s.z && Math.abs(p.y - s.y0) < 0.2)) a.playLockChime(2);
        break;
      }
      case 'mount': a.playFootstep(foot, 1); break;
      case 'noCar':
        this.say('Stand on open ground with space for the car.', 2.5);
        a.playErrorThud();
        break;
      case 'car':
        v.snap(me.face);
        v.pitch = .18;
        if (!a.playFoley?.('ignition')) a.playImpact(.45);
        puff(0xffaf5c, 24, 3);
        el('world').classList.remove('more');
        el('world-more').setAttribute('aria-expanded', 'false');
        if (!this.seen.has('car')) {
          this.seen.add('car');
          this.say(this.touching ? 'Kite · Drive with the stick. Hold Slide in a turn and release to boost.' :
            document.body.classList.contains('pad') ? 'Kite · Drive with the left stick. Hold Space through a bend, then release to boost.' :
              'Kite · W accelerates, S brakes and reverses. Steer with A/D. Hold Space through a bend, then release to boost.', 5);
        }
        break;
      case 'crash':
        v.shake = Math.max(v.shake, .65);
        if (!a.playFoley?.('crash')) a.playImpact(.85);
        puff(0xffb359, 20, 5);
        rumble(.74, 160);
        break;
      case 'ramp':
        a.playWhoosh();
        a.playBreakoutRiser(8);
        rumble(0.6, 400);
        break;
      case 'thrownOff':
        puff(0x8ff0ff, 60, 9);
        v.punch = 1;
        a.playImpact(1);
        rumble(1, 300);
        break;
      case 'bike':
        a.playImpact(0.5);
        puff(0xffffff, 26, 4);
        v.punch = 0.4;
        if (!this.seen.has('bike')) {
          this.seen.add('bike');
          this.say(this.touching ? 'Tap Jump to hop. Tap it again in the air, and it flies.' : 'Space hops. Space again in the air, and it flies.', 6);
        }
        break;
      case 'carpet':
        a.playWhoosh();
        puff(0xffcf69, 22, 3);
        v.punch = 0.3;
        if (!this.seen.has('carpet')) {
          this.seen.add('carpet');
          this.say(this.touching ? 'Your scarf carries you. You go where you look. Rise climbs, Come down sinks.' : 'Your scarf carries you. You go where you look. Space rises, C comes down, K folds it.', 6);
        }
        break;
      case 'furl': a.playWhoosh(0.5); puff(0xffcf69, 8, 1.5); break;
      case 'crest': a.playWhoosh(); puff(0xcab48c, 10, 2); break;
      case 'ally': {
        const g = me.giant;
        if (g) {
          a.playTwoTones(98, 147, 1.4, 0.14);
          puff(g.breath, 50, 7);
          v.punch = 0.6;
          v.shake = Math.max(v.shake, 0.5);
          rumble(0.5, 200);
          const name = g.short.replace(/^./, (c) => c.toUpperCase());
          if (!this.seen.has('giant' + g.kind)) this.seen.add('giant' + g.kind), this.say(`${name}. ${this.touching ? g.power.word : `${document.body.classList.contains('pad') ? this.hooks.key('KeyR') : 'Click'} for ${g.power.word}`}: ${g.power.does[0].toLowerCase()}${g.power.does.slice(1)}${g.wing ? ' It flies.' : ''}`, 6);
          else this.say(`${name} · ${g.power.word}${this.touching || this.nextAlly() === this.astride() ? '' : '. Press J for the next.'}`, 2.5);
          break;
        }
        const w = me.wyrm;
        if (!w) break;
        a.playTwoTones(w.kind === 'naga' ? 110 : 82, w.kind === 'naga' ? 165 : 123, 1.6, 0.14);
        puff(w.breath, 50, 6);
        v.punch = 0.6;
        v.shake = Math.max(v.shake, 0.6);
        if (!this.seen.has('ally')) {
          this.seen.add('ally');
          this.say(w.wing ? (this.touching ? 'Tap Jump, and again in the air: it flies. Strike, and it breathes.' : 'Space, and Space again in the air: it flies. Click, and it breathes.') : 'He crosses water as if it were road. Strike, and seven mouths strike.', 6);
        }
        break;
      }
      case 'rush':
        if (me.driving) {
          v.punch = .44;
          rumble(.48, 145);
          break;
        }
        if (!me.beast) this.lesson('wall', 'Ride at a wall, and you ride up it.', 'Ride at a wall, and you ride up it.');
        a.playWhoosh(); a.playImpact(0.5); v.punch = 0.7; rumble(0.7, 200);
        break;
      case 'behind':
        a.playFootstep(foot, 1);
        this.say(me.pillion?.car ? (this.touching ? 'Riding shotgun. Tap Exit car to get out.' : 'Riding shotgun. Jump or F to get out.') : 'Your hands are free. Strike or shoot. Jump or F to get off.', 5);
        break;
      case 'fly': this.lesson('fly', 'You go where you look. Space rises, C comes down.', 'You go where you look. Rise climbs, Come down sinks.'); a.playWhoosh(); puff(0x9ad8ff, 24, 4); v.punch = 0.5; break;
      case 'wheel': a.playFootstep('stone', 1); break;
      case 'there': this.say('Here you are.', 3); a.playPulse(660, 0.12, 'sine'); break;
      case 'stuck': this.say('The motorbike finds no way on from here. Steer it yourself.', 5); break;
      case 'mist':
        if (this.note <= 0) {
          const r = this.realm!,
            past = r.beat < BEATS.length && r.misty ? townName(BEATS[r.beat].chapter) : '';
          this.say(past && !(r.veiled && Math.hypot(me.x - MIST.x, me.z - MIST.z) < MIST.r + 8 && !r.lost(7)) ? `You walked straight on, and you are walking out again. Finish ${past}’s missions, and somebody will remember what was here.` : 'You walked straight on. You are walking out again.', 4);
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
  /** Show a hint once, where the move is possible. */
  private lesson(id: string, keys: string, touch: string): void {
    if (this.gaming || this.note > 0 || this.seen.has('lesson:' + id)) return;
    this.seen.add('lesson:' + id);
    this.say(this.touching ? touch : keys, 5);
  }
  /** Why nothing happened. */
  private refuse(): void {
    const a = this.realm!.ascentAt(this.me!.x, this.me!.z);
    if (!a) return this.say('No resting place here.');
    if (!this.realm!.open(a.dim)) return this.say(this.sealed(a.dim));
    if (borne(this.me!.mode)) return this.say('Get down first (F).');
    const w = this.me!.mates.length ? WITH[a.dim]?.no : '';
    if (w && !(a.dim === 7 && this.me!.foldTo(this.view!.look) < 0)) return this.say(w);
    this.say(
      { 0: 'Stand on a drum to strike it.', 2: 'Stand close against the painted wall.', 5: 'The wheel needs a moment before it can be stilled again.', 6: 'Stand by a bud to turn it.', 7: 'Stand on a crease and look at another of the same colour.', 8: 'There is no room for a stone there.', 9: 'Down only turns inside the falls.', 10: 'No room to grow in here.' }[a.dim] ?? 'No power is lent here.'
    );
  }

  /** The place's own sound. Where you are is looked up four times a second; a fight or a voice is heard at once. */
  private passengerAudio = {
    speed: 0, pull: 0, grounded: true, rush: 0,
    rally: { steer: 0, reverse: false, brake: false, slip: 0, grip: 1 },
  };
  private listen(dt: number): void {
    const at = this.gifts!.spirit ?? this.me!,
      me = this.me!,
      r = this.realm!;
    if (!this.scape || (this.scapeT -= dt) <= 0) {
      this.scapeT = 0.25;
      this.scape = scapeAt(at.x, at.y, at.z, (r.clock / DAY) % 1, Math.hypot(me.speed, me.vy), r.woken);
      // (the wing over you catches the air; the scape is new each time, so this never adds up)
      if (me.mode === 'glide') this.scape.wind = Math.min(1, this.scape.wind + 0.35);
    }
    this.scape.fight = this.fight!.hunted && !this.fight!.down ? 1 : 0;
    this.scape.chase = this.tension;
    this.scape.hush = this.subT > 0 || this.voices.left > 0;
    this.scape.weather = me.weather;
    this.scape.car = me.driving ? me : undefined;
    this.scape.slide = this.wheels && !me.driving && me.skid ? Math.min(1, 0.35 + me.skid) : 0;
    // Passengers hear the same gears and skid cues from the driver's pose.
    if (me.pillion?.car) {
      const host = this.figures.find(f => f === me.pillion);
      if (host) {
        const car = this.passengerAudio;
        car.speed = host.speed;
        car.grounded = Math.abs(host.y - ground(host.x, host.z)) < .45;
        car.rush = host.aura & AURA.rush ? 1 : 0;
        car.rally.steer = host.spin / .52;
        car.rally.reverse = !!(host.aura & AURA.reverse);
        car.rally.brake = !!(host.aura & AURA.brake);
        car.rally.slip = host.aura & AURA.skid ? 7 : 0;
        this.scape.car = car;
      }
    }
    this.audio.setScape(this.scape);
    this.audio.hearRiders?.(me, this.view!.look, this.figures, this.slot);
  }
  private footing(): Footing {
    const me = this.me!,
      land = terrainAt(me.x, me.z);
    const support = me.on ?? me.hold;
    if (support) return support.look === 'leaf' || support.look === 'wood' || support.look === 'plank' ? 'wood' : 'stone';
    return pavedAt(me.x, me.z) ? 'stone' : land === 'desert' ? 'sand' : land === 'snow' ? 'snow' : 'grass';
  }
  /** On my own motorbike or in my car: wheels, not feet. */
  private get wheels(): boolean {
    const me = this.me!;
    return me.mode === 'ride' && me.steed >= BIKE && me.steed < ALLY;
  }
  /** `wish`: how hard I ask to move, which on a wall is all there is to tell by. */
  private steps(dt: number, wish: number): void {
    const me = this.me!,
      swims = me.mode === 'swim' && me.speed > 1,
      climbs = me.mode === 'climb' && wish > 0.1 && !me.mantle,
      slides = this.wheels && !me.driving && me.skid > 0;
    if ((swims || climbs || slides) && (this.feelT -= dt) <= 0) {
      this.feelT = swims ? 0.85 : climbs ? 0.45 : 0.2;
      if (swims) this.audio.playWhoosh(0.25);
      else if (climbs) this.audio.playFootstep(this.footing(), 0.1);
      else rumble(0.12, 220);
    }
    if (!me.grounded || me.speed < 1) return;
    if (me.mode === 'walk') {
      if (this.view!.stepped) this.audio.playFootstep(this.footing(), 0.13 + Math.min(0.29, me.speed * 0.03));
      return;
    }
    this.stepT += dt * me.speed;
    if (this.stepT < (me.mode === 'ride' ? 3.4 : 2.1)) return;
    this.stepT = 0;
    if (!this.wheels) this.audio.playFootstep(this.footing(), me.mode === 'ride' ? 0.5 : 0.2);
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
    this.label('world-breath', me.tired ? 'Out of breath' : `Breath, ${Math.round((4 * me.stamina) / me.most) * 25}%`);
    (bar.firstElementChild as HTMLElement).style.width = `${(100 * me.stamina) / me.most}%`;
    bar.style.width = `${90 + (me.most - 8) * 9}px`;
    this.sunbar();
    const at = BEATS[r.beat];
    this.text('world-lights', `${at ? `${townName(at.chapter)}: ${this.six(at.mission)}. ` : ''}✦ ${r.lights} of 12 lights${r.seeds ? ` · ${r.seeds} glowing ${r.seeds === 1 ? 'seed' : 'seeds'}` : ''}`);
    el('world').classList.toggle('filming', !!this.film);
    // One thing to do: the quest under way, the climb underfoot, a running clock, what you picked, the story if it is at hand, an errand, the story.
    let goal = '',
      beside = '',
      to: { x: number; z: number; y?: number } | null = null;
    const deed = DEEDS[r.deed];
    const fell = this.wyrm(48);
    const camp = CAMPS.findIndex((c, i) => Math.hypot(c.x - me.x, c.z - me.z) < 32 && !r.camps.cleared(i));
    const way = (p: { x: number; z: number }) => `${Math.round(apart(p.x, p.z, eye.x, eye.z) / 5) * 5} m ${compass(gap(eye.x, p.x), gap(eye.z, p.z))}`,
      hurry = this.hurry(),
      led = this.leads(),
      errand = QUESTS[led],
      far = deed ? Math.hypot(deed.x - me.x, deed.z - me.z) : 0,
      // (riding past a hill, or along its foot, is not climbing it)
      climbs = !!a && !borne(me.mode) && !r.lit(a.dim) && r.open(a.dim) && (Math.hypot(me.x - a.x, me.z - a.z) < ASCENT_SITES[a.dim].r + 4 || me.y > ground(me.x, me.z) + 1.5);
    let left = Infinity;
    // walked off, everyone: let it go
    if (deed && far > LET_GO && me.friends.every((f) => apart(deed.x, deed.z, f.x, f.z) > LET_GO)) r.dropDeed();
    if (deed && far < LET_GO) {
      const got = deed.spots.filter((_, i) => r.hasPiece(i)).length;
      if (company(me).length) beside = TEAM[deed.kind];
      goal = DO[deed.kind] + (deed.kind === 'champion' || deed.kind === 'chase' ? '.' : `: ${got} of ${deed.spots.length}`);
      // (a hidden thing is found by listening, and a riddle by thinking: for those the arrow only leads back to the quest)
      const vein = deed.kind === 'chase' ? this.deed!.quarry : deed.spots[this.deed!.next()];
      to = deed.kind === 'relics' ? (far > 55 ? deed : null) : deed.kind === 'riddle' || !vein ? deed : vein;
      if (deed.limit) goal += ` · ${clock((left = Math.max(0, deed.limit - r.deedTime)))}`;
      if (deed.kind === 'song' && this.deed!.heard > 0) goal += ` · it listens… ${Math.round(this.deed!.heard * 100)}%`;
      if (deed.kind === 'relics') {
        const s = deed.spots[this.deed!.next()],
          d = s ? Math.hypot(s.x - me.x, s.z - me.z) : 99;
        goal += !s ? ' · your friend can hear the rest' : d < 8 ? ' · right here' : d < 22 ? ' · a strong hum' : ' · a faint hum';
        this.waiting += dt;
        if (s && this.waiting > Math.max(0.3, d / 24)) {
          this.waiting = 0;
          this.audio.playPulse(150 + 200 * Math.max(0, 1 - d / 60), 0.05, 'sine');
        }
      }
      const q = this.deed!.question();
      if (q && far < 16 && !this.deed!.sulking && (this.note <= 0 || this.asking)) (this.asking = true), this.say([q.ask || 'Your friend has the question.', q.answers.length ? `1, red: ${q.answers[0]}.  2, blue: ${q.answers[1]}.  3, gold: ${q.answers[2]}.` : 'Your friend can see the answers.'].join('  '), 0.3);
      else this.asking = false;
      if (this.deed!.waits() >= 0 && this.note <= 0) this.say(`One quest at a time. “${deed.name}” is still under way: finish it, or go ${LET_GO} m from its stone to end it.`);
    } else if (hurry < 0 && climbs) {
      // the way up goes by the resting places
      to = a!.summit;
      for (const q of a!.rests) if (q.y > me.y + 0.3 && q.y < (to.y ?? 0)) to = q;
      goal = a!.dim === 0 && [0, 1, 2].some((d) => r.sounds(d, PER_DRUM - 1) > 0) ? 'Climb the stones while the drum sounds.' : LORE[a!.dim].goal;
    } else if (hurry < 0 && this.trial >= 0 && this.gifts!.picked === this.trial) {
      // the light's gift is tried before anything else is asked
      const g = GIFTS[this.trial];
      if (!a && (this.trialT -= dt) <= 0) this.trial = -1;
      goal = a ? `${LORE[a.dim].name} is lit. Go back down to the land.` : `Press E to try your new power: ${g.name}.`;
      beside = a ? '' : g.how;
    } else if (led === TRACK) {
      const d = DEEDS[this.track];
      to = d;
      goal = `Go to the quest “${d.name}”: ${way(d)}.`;
    } else if (errand) {
      const ready = r.questStage(led) === 2,
        rest = errand.spots.filter((_, i) => !r.found(led, i)).sort((p, o) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(o.x - me.x, o.z - me.z));
      if (!ready && company(me).length) beside = teamErrand(led);
      left = ready ? Infinity : r.questLeft(led);
      to = ready ? FOLK[errand.who] : errand.hidden ? null : rest[0];
      goal = ready ? `Go back to ${FOLK[errand.who].name}.` : errand.goal + (errand.spots.length > 1 ? `: ${errand.spots.length - rest.length} of ${errand.spots.length}` : '');
      if (left < 1e6) goal += ` · ${clock(left)}`;
      if (errand.hidden && !ready) {
        const d = Math.min(...errand.spots.map((p, i) => (r.found(led, i) || !mine(me, i) ? 1e9 : Math.hypot(p.x - me.x, p.z - me.z))));
        goal += d > 1e8 ? ' · your friend can hear the rest' : d < 8 ? ' · a loud hum, right here' : d < 25 ? ' · a strong hum' : d < 60 ? ' · a faint hum' : ' · only wind';
        this.waiting += dt;
        if (d < 60 && this.waiting > Math.max(0.35, d / 22)) {
          this.waiting = 0;
          this.audio.playPulse(150 + 200 * (1 - d / 60), 0.06, 'sine');
        }
      }
    } else if (led !== STORY && camp >= 0) (to = CAMPS[camp]), (goal = `Beat ${CAMPS[camp].name.replace('The', 'the')}: ${r.camps.foes.filter((f) => f.camp === camp && !f.down).length} left`);
    else if (led !== STORY && fell >= 0) (to = WYRMS[fell]), (goal = WYRMS[fell].kind === 'naga' ? `Make all seven heads of ${WYRMS[fell].short} bow` : `Beat ${WYRMS[fell].short}, and ${TOWNS[WYRMS[fell].town].name.split(',')[0]} can sleep`);
    else {
      let best = -1,
        d0 = 1e9;
      for (let d = 0; d < 12; d++) {
        const far = apart(ASCENT_SITES[d].x, ASCENT_SITES[d].z, eye.x, eye.z);
        if (!r.lit(d) && r.open(d) && far < d0) (best = d), (d0 = far);
      }
      const beat = this.journey!.beat;
      // The story leads, and says itself when it wants a light. The nearest one is named below it.
      const told = !!beat,
        light = best < 0 ? '' : `${LORE[best].name.replace(/^The /, 'the ')}: ${way(ASCENT_SITES[best])}.`;
      to = !told ? (ASCENT_SITES[best] ?? null) : this.journey!.mark;
      goal = told ? this.thread() : (light && `Go to ${light}`) || 'Every light burns. Wander where you like.';
      beside = this.wanted ? `Picture ${this.pictures + 1} of ${WISHES.length} for Kumbha: ${this.wanted}. ${this.cameraKey.replace(/^./, (c) => c.toUpperCase())}.` : told ? (light && `Nearest light: ${light}`) || ' ' : '';
    }
    if (this.aloft && hurry < 0) {
      const l = this.islet!;
      goal = l.goal;
      beside = l.lesson === 2 ? (l.guesser.past.length ? `It has guessed ${l.guesser.hits} of ${l.guesser.past.length}.` : ' ') : l.lamps ? `It is sure of ${l.right} of ${l.lamps} lamps.` : ' ';
      to = null;
    }
    if (this.eras!.era && hurry < 0 && !(deed && far < LET_GO) && !climbs && !this.aloft) ({ goal, beside, to } = this.errandOfTime(eye));
    if (this.hiding || this.seeking) ({ goal, beside, to } = this.huntLine());
    if (this.tag.plays(this.slot)) ({ goal, beside, to } = this.tagLine());
    if (this.hide.plays(this.slot)) ({ goal, beside, to } = this.hideLine());
    // A marker set by hand takes the arrow. What there is to do, and its clock, stay on the line above.
    const chosen = WAYMARKS[this.flag?.place ?? -1];
    if (this.flag && (apart(this.flag.x, this.flag.z, eye.x, eye.z) < 12 || (chosen && apart(chosen.x, chosen.z, eye.x, eye.z) < chosen.r + 12))) {
      this.flag = null;
      if (this.note <= 0 && !chosen) this.say('You are at your marker.', 3);
    } else if (this.flag && !(this.tag.plays(this.slot) && this.tag.it === this.slot)) {
      to = this.flag;
      beside = `The arrow leads to ${chosen?.name.replace(/^The /, 'the ') ?? 'your marker'}: ${way(to)}.`;
    }
    // the last ten seconds are heard, and seen
    const last = left <= 10 ? Math.ceil(left) : 0;
    if (last && last !== this.ticked) this.audio.playPulse(last > 3 ? 660 : 880, 0.07, 'triangle');
    this.ticked = last;
    el('world-goal').classList.toggle('late', !!last);
    this.goal = to;
    // The first of each kind to come after you, once: what it does, and what to do.
    // (how to live through a blow does not wait for other news)
    if (!me.driving && (this.note <= 0 || !this.seen.has(RING))) for (const f of r.camps.foes) {
      const tip = MEET[f.kind];
      if (f.down || f.at !== me.slot || !tip || this.seen.has(tip) || (this.note > 0 && tip !== RING)) continue;
      this.seen.add(tip);
      this.say(tip, 6);
      break;
    }
    const eyed = !me.driving && this.note <= 0 && me.friends.length && !this.fight!.down ? r.camps.foes.find((f) => f.kind === 8 && !f.down && f.at >= 0 && Math.hypot(f.x - me.x, f.z - me.z) < 30) : undefined,
      role = eyed && (eyed.at === me.slot ? 'watched' : 'free');
    if (role && !this.seen.has(role)) {
      this.seen.add(role);
      this.say(role === 'watched' ? 'It watches you now. Dodge at the last moment, and it is open to all of you.' : `It watches ${this.hooks.name(eyed!.at)}. Strike while it does: after every fifth blow it looks at the next of you.`, 6);
    }
    if (!borne(me.mode) && !this.seen.has('sweep') && r.camps.foes.some((f) => f.at === me.slot && f.state === 'wind' && r.camps.shape(f) === 'sweep')) {
      this.seen.add('sweep');
      this.say('An arc on the ground is a wide cut. A step aside is not enough: step back, or dodge (C) through it.', 6);
    }
    // (a wyrm's only once it is in a fight: the first lies within sight of the first village)
    const boss = r.camps.foes.find((f) => (f.kind === 4 || (f.kind === 8 && !r.ally(wyrmOf(f)) && (f.at >= 0 || r.camps.hp(f) < f.most))) && !f.down && Math.hypot(f.x - me.x, f.z - me.z) < 45);
    el('world-boss').classList.toggle('hidden', !boss);
    if (boss) {
      el('world-boss').classList.toggle('seven', boss.kind === 8 && WYRMS[wyrmOf(boss)].kind === 'naga');
      this.text('world-boss-name', boss.kind === 8 ? WYRMS[wyrmOf(boss)].name : deed?.kind === 'champion' ? deed.name : this.clash ? this.journey!.beat!.goal.replace('.', '') : 'Saṃśaya’s champion');
      this.label('world-boss-left', `${Math.round((10 * r.camps.hp(boss)) / boss.most) * 10}% left`);
      el('world-boss-left').style.width = `${(100 * r.camps.hp(boss)) / boss.most}%`;
    }
    // In a fight nothing hangs over your head or asks for you elsewhere.
    const fighting = this.fight!.hunted || this.fight!.down > 0 || r.camps.foes.some((f) => !f.down && f.at >= 0 && Math.hypot(f.x - me.x, f.z - me.z) < 16);
    // (nor before a place that is being told of)
    this.bound = to && !fighting && !(this.titleT > 0 && el('world-place').classList.contains('told')) ? { x: me.x + gap(me.x, to.x), y: to.y ?? ground(to.x, to.z), z: me.z + gap(me.z, to.z) } : null;
    // What friends must do for each other here comes before anything else, lit or not, until you stand by its light.
    const shared = a && me.mates.length && r.open(a.dim) && !(r.lit(a.dim) && me.y > a.summit.y - 3) ? WITH[a.dim] : undefined;
    if (shared) beside ||= goal;
    this.text('world-goal', shared?.goal ?? goal);
    // Told aloud when it changes, and not at every ten metres of the way.
    const plain = (shared?.goal ?? goal).replace(/[,.·:]? *\d.*$/, '');
    if (plain !== this.announced) (this.announced = plain), (el('world-said').textContent = this.worded(plain));
    const under = (beside || this.thread()).trim();
    this.text('world-story', fighting || !!boss || under === goal ? '' : under);
    this.chapter();
    this.signpost();
    const out = this.gifts!.spirit,
      who = out ? -1 : this.beside(),
      spot = this.journey!.near,
      part = this.journey!.beat,
      steed = me.mode === 'walk' ? me.steedNear(me.taken) : -1,
      lore = a && r.open(a.dim) ? LORE[a.dim] : null,
      ready = borne(me.mode) && !GIFTS[this.gifts!.ready]?.riding ? -1 : this.gifts!.ready,
      stone = this.deed!.near(),
      here = this.kitchen(),
      plot = me.mode === 'walk' && !out ? this.eras!.reach(me.x, me.y, me.z) : -1,
      lying = me.mode === 'walk' ? r.quarry.lying(me.x, me.y, me.z) : null,
      reply = this.deed!.lamp(),
      lent = lore && me.lent(this.view!.look) ? (me.mates.length && WITH[a!.dim]?.power) || lore.power : '',
      power = plot >= 0 ? (this.eras!.era < 0 ? 'Plant a sapling' : 'Taste the fruit') : this.thing ? this.handy(this.thing) : this.creature >= 0 ? this.subT > 0 || this.subs.length ? 'Skip' : `${this.beasts.met[this.creature] && !this.beasts.friends[this.creature] ? 'Befriend' : 'Greet'} ${FABLED[this.creature].name.replace(/^The /, 'the ')}` : out ? `Back to your body · ${Math.ceil(out.left)}` : spot >= 0 ? (part!.words?.[spot] ?? part!.verb ?? 'Use it') : reply >= 0 ? `Answer ${['red', 'blue', 'gold'][reply]}` : stone >= 0 ? `Begin “${DEEDS[stone].name}”` : lying ? `Take the ${SORTS[lying.sort].name.toLowerCase()}` : here.stall >= 0 ? `Trade with ${STALLS[here.stall].keeper.split(' ')[0]}` : here.fire ? (here.camp >= 0 ? 'Cook, or call the camp back' : 'Cook') : ready >= 0 ? GIFTS[ready].name + (this.gifts!.rest[ready] >= 1 ? ` · ${Math.ceil(this.gifts!.rest[ready])}` : '') : lent;
    // Who can be spoken to says so over their own head.
    const p = FOLK[who],
      over = p && !this.film ? this.view!.onGlass(p.x, ground(p.x, p.z) + (p.tall ?? 1.66) + 0.5, p.z) : null,
      ask = el('world-ask');
    ask.classList.toggle('hidden', !over);
    if (over) {
      this.text('world-ask-word', `Talk to ${p.name.split(',')[0]}`);
      ask.style.transform = `translate(-50%,-100%) translate(${over.x.toFixed(1)}px,${over.y.toFixed(1)}px)`;
    }
    const poses = this.hide.hides(this.slot);
    this.text('world-power', poses ? 'Change' : who >= 0 ? `Talk to ${p.name}` : power);
    el('world').classList.toggle('replying', !!this.answers);
    el('world-power').parentElement!.classList.toggle('hidden', !poses && (!!over || (who < 0 && !power)));
    el('world-next').classList.toggle('hidden', ready < 0 || !!out || GIFTS.filter((_, i) => this.gifts!.has(i)).length < 2);
    const beast = me.beast,
      next = this.nextAlly();
    this.text('world-bike', !me.driving && me.mode === 'ride' && me.steed >= BIKE && !beast ? 'Get off' : 'Motorbike');
    const carpet = me.mode === 'carpet';
    this.text('world-carpet-word', carpet ? (me.blaze ? 'Stop flying' : 'Fold carpet') : 'Scarf carpet');
    el('world-sun').classList.toggle('hidden', !this.surya!.won || !!out);
    this.text('world-sun-word', this.surya!.on ? 'Let the sun go' : 'Sūrya form');
    const pack = this.company[this.slot].pals,
      friends = this.beasts.friends.filter(Boolean).length,
      only = FABLED[pack.length === 1 ? pack[0].kind : friends === 1 ? this.beasts.friends.indexOf(true) : -1]?.name.replace(/^The /, 'the ');
    el('world-pal').classList.toggle('hidden', !friends || !!out);
    this.text('world-pal-word', pack.length ? `Send ${only ?? 'them'} home` : `Call ${only ?? 'your creatures'}`);
    el('world-ally').classList.toggle('hidden', next < 0);
    this.text('world-ally-word', next < 0 ? '' : next === this.astride() ? 'Send it home' : `${beast ? 'Swap for' : 'Call'} ${(WYRMS[next] ?? GIANTS[next - WYRMS.length]).short}`);
    const spent = (s: number) => (s > 90 ? `${Math.round(s / 60)} min` : `${Math.ceil(s)} s`),
      buffs = [this.fight!.fed > 0 ? `Two more hearts, ${spent(this.fight!.fed)}` : '', me.brisk > 0.3 ? `Tireless, ${spent(me.brisk)}` : me.brisk > 0 && pack.some((p) => p.help === 'swift') ? 'Tireless' : '', this.fight!.twice > 0 ? `Doubled blows, ${spent(this.fight!.twice)}` : this.fight!.roused > 0 ? `Harder blows, ${spent(this.fight!.roused)}` : '', this.fight!.phoenix > 0 ? `You would rise again, ${spent(this.fight!.phoenix)}` : '', this.fight!.shield > 0 ? `Next ${this.fight!.shield > 1 ? `${this.fight!.shield} blows` : 'blow'} turned, ${spent(this.fight!.shieldT)}` : ''].filter(Boolean).join(' · ');
    if (this.shown.get('coins') !== String(this.larder.coins)) {
      this.shown.set('coins', String(this.larder.coins));
      el('world-coins').replaceChildren(armIcon(COIN), String(this.larder.coins));
      this.label('world-coins', `${this.larder.coins} coins`);
    }
    this.text('world-buffs', buffs);
    this.text('world-tune', this.playing ? 'Stop playing' : `Play ${TUNES[this.tune].name}`);
    const own = me.mode === 'ride' && me.steed >= BIKE,
      axe = this.fight!.thrown,
      away = !!axe && axe.state !== 'back',
      wild = fell >= 0 || !this.aloft && r.quarry.beasts.some((b) => r.quarry.alive(b) && Math.hypot(b.x - me.x, b.z - me.z) < 34),
      lift = this.lift() >= 0;
    el('world-horn').classList.toggle('hidden', me.mode === 'ride' && (!own || !!beast));
    this.text('world-horn-word', own ? 'Horn' : 'Food');
    const races = this.maker.on || !!this.lap?.active || this.atHand;
    el('world-auto').classList.toggle('hidden', !races && (!own || !!beast || (!me.driving && !to && !me.auto)));
    this.text('world-auto-word', me.driving ? (this.circuit.active ? 'Cancel rally' : 'Start rally') : this.maker.on ? 'Finish here' : this.lap?.active ? 'Cancel race' : races ? 'Race' : me.auto ? 'Take over' : 'Ride there');
    el('world-make').classList.toggle('hidden', !(this.biking || this.hiding) || this.circuit.active || this.gaming);
    this.text('world-make-word', this.maker.on ? 'Drop a gate' : this.biking ? 'Make a race' : 'Hide one here');
    el('world').classList.toggle('making', this.maker.on || (!!this.hiding && !this.biking));
    el('world-dare').classList.toggle('hidden', !this.boasts);
    this.text('world-dare-word', this.showsScore ? 'Send your score' : 'Send your time');
    el('world-invite').classList.toggle('hidden', this.boasts);
    this.dial(own && !beast);
    this.text('world-ride', me.driving || me.pillion?.car ? 'Exit car' : borne(me.mode) ? 'Get down' : lift ? (this.figures[this.lift()]?.car ? 'Ride along' : 'Ride behind your friend') : steed >= 0 ? `Ride ${RIDES[steed].name}` : '');
    el('world-ride').parentElement!.classList.toggle('hidden', !borne(me.mode) && steed < 0 && !lift);
    el('world-back').classList.toggle('hidden', !away && (!a || me.rest?.[0] !== a.dim));
    this.text('world-back-word', away ? 'Call axe' : 'Last resting place');
    this.text('world-leap', me.pillion?.car ? 'Exit car' : me.driving ? 'Handbrake' : me.fly || out || carpet ? 'Rise' : me.mode === 'ride' && me.steed >= BIKE && !me.grounded && (!beast || beast.wing) ? 'Fly' : me.mode === 'climb' ? 'Leap up' : me.mode === 'air' ? (me.blaze ? 'Fly' : 'Glide') : me.mode === 'glide' ? 'Fold wings' : 'Jump');
    el('world-drop').classList.toggle('hidden', me.mode !== 'climb' && me.mode !== 'glide' && !me.fly && !carpet && !own && !out && !fighting && camp < 0 && fell < 0 && deed?.kind !== 'champion' && !this.clash && !r.quarry.angry(me.x, me.z));
    this.text('world-drop-word', me.skims ? 'Step off' : carpet ? 'Come down' : me.mode === 'climb' || me.mode === 'glide' ? 'Let go' : me.fly || out ? 'Come down' : own ? (me.hold ? 'Let go' : 'Slide') : me.pillion ? 'Get off' : 'Dodge');
    this.heed();
    const fight = this.fight!;
    el('world-strike').classList.toggle('hidden', me.driving || !!me.pillion?.car || (!(carpet && me.blaze) && (carpet || (me.mode === 'ride' && !own && !me.pillion) || (!fighting && camp < 0 && !wild && !away && !fight.canDive && !fight.diving && !(fight.aiming && fight.hurls) && deed?.kind !== 'champion' && deed?.kind !== 'targets' && !this.clash && !own))));
    this.text('world-strike-word', carpet ? (fight.beam >= RINGS_AT ? 'Sunbeam: let go' : 'Throw light') : me.giant ? this.powerWord(me.giant) : beast ? (beast.kind === 'naga' ? 'Seven strikes' : 'Breathe') : own ? 'Spin' : fight.counter ? 'Counter' : fight.canDive || fight.diving ? 'Plunge' : fight.charge >= RINGS_AT ? `${GREAT[ARMS[fight.arm].family].name}: let go` : fight.aiming && fight.hurls && !fight.with.flies ? 'Throw axe' : fight.bare ? 'Punch' : 'Strike');
    const rear = this.looksBack && this.tag.plays(this.slot) && !out;
    el('world-aim').classList.toggle('hidden', !rear && (!!me.pillion?.car || !!out || carpet || own || (me.mode === 'ride' && !me.pillion) || (el('world-strike').classList.contains('hidden') && !fight.with.flies)));
    el('world-aim').classList.toggle('rear', rear);
    const parry = !fight.hurls && !fight.bare && me.mode === 'walk' && !me.small && !me.flip;
    this.text('world-aim-word', rear ? 'Look behind' : parry ? this.touching ? 'Parry' : 'Parry · hold to aim' : 'Aim');
    el('world-aim').classList.toggle('parry', parry && fighting && !fight.down && el('world-ride').parentElement!.classList.contains('hidden'));
    el('world-wheel').classList.toggle('hidden', fight.belt.length < 2);
    for (let i = 0; i < BELT; i++) {
      const b = (el('world-belt').children[i] ?? el('world-belt').appendChild(this.strap(i))) as HTMLButtonElement,
        arm = fight.belt[i],
        gone = !!axe && axe.arm === arm,
        name = (ARMS[arm]?.name ?? 'empty') + (gone ? ', thrown' : '');
      if (b.dataset.arm !== name) {
        b.dataset.arm = b.lastChild!.textContent = name;
        b.querySelector('svg')?.remove();
        if (arm !== undefined) b.lastChild!.before(armIcon(gone ? FIST : ARMS[arm].family));
        b.hidden = arm === undefined;
        b.style.setProperty('--hue', arm === undefined ? '#555' : '#' + lightOf(ARMS[arm].dim).toString(16).padStart(6, '0'));
      }
      b.classList.toggle('held', arm === fight.arm);
    }
    this.text('world-hearts', '♥'.repeat(fight.hp) + '♡'.repeat(Math.max(0, fight.most - fight.hp)));
    this.label('world-hearts', `${fight.hp} of ${fight.most} hearts`);
    el('world-hearts').classList.toggle('on', camp >= 0 || fell >= 0 || this.fight!.fed > 0 || this.clash || deed?.kind === 'champion' || fight.hp < fight.most);
    el('world-hurt').classList.toggle('low', fight.down > 0 || fight.hp === 1);
    const hurt = me.friends.find((f) => f.down);
    if (fight.down) this.say(fight.lift ? `Your friend is lifting you up… ${Math.round(fight.lift * 100)}%` : `You are down. ${fight.left > 3 ? 'A friend standing by you can lift you up. If nobody comes, you' : 'You'} wake at a resting place in ${Math.ceil(fight.left)} s.`, 0.3);
    else if (hurt && this.bulletin <= 0) {
      const far = Math.hypot(hurt.x - me.x, hurt.z - me.z),
        name = this.hooks.name(hurt.slot!);
      this.say(far < helps(me.mode === 'ride') ? `Lifting ${name} up. Stay close.` : `${name} is down, ${Math.round(far)} m ${compass(hurt.x - me.x, hurt.z - me.z)}. Stand by them to lift them up: ${Math.ceil(this.lying[hurt.slot!])} s.`, 0.3);
    }
    this.bulletin -= dt;
    this.roll(dt);
    el('world-call').classList.toggle('hidden', !me.friends.length);
    this.tidy(own, dt);
    const tense = fight.hunted;
    if (tense !== this.tense) this.audio.setTensionModulation((this.tense = tense) ? 1 : 0);
    // (what lies about you comes first, and quickly; the rest can take its time)
    // (not in a frame that lays fine ground, but for every fourth: whoever rides on and on needs a map too)
    if (this.big || !this.view!.art.laying || ++this.unbaked > 3) (this.unbaked = 0), this.bake(this.big ? 6 : !this.sheets.home?.done || Math.hypot(this.me!.x, this.me!.z) > 700 ? 3 : 1.5);
    if ((this.mapT -= dt) <= 0) {
      this.mapT = this.widening ? 0.05 : 0.1;
      this.chart();
    }
  }
  /** What the line at the top is about: an errand's number, STORY, TRACK, or −1 for whatever is near. */
  private leads(): number {
    const r = this.realm!,
      j = this.journey!,
      p = j.mark,
      list = this.asked;
    list.length = 0;
    QUESTS.forEach((_, q) => {
      const stage = r.questStage(q);
      if (stage === 2 || (stage === 1 && r.questLeft(q) > 0)) list.push({ q, ready: stage === 2, begun: r.questBegun(q) });
    });
    return leading({ choice: this.lead, story: !!j.beat, near: !!j.beat && !!p && Math.hypot(p.x - this.me!.x, p.z - this.me!.z) < AT_HAND, track: this.track >= 0 && !r.deedDone(this.track), hurry: this.hurry(), errands: list });
  }
  private asked: { q: number; ready: boolean; begun: number }[] = [];
  /** Picked on the map to lead the way: an errand, STORY, TRACK, or −1. */
  private lead = -1;
  /** A riddle's question is on the glass; the second last heard of a running clock. */
  private asking = false;
  private ticked = 0;

  /** On the motorbike: how fast, and how much of a rush the slide has earned. */
  private dial(own: boolean): void {
    const me = this.me!,
      box = el('world-dial');
    box.classList.toggle('on', own);
    box.classList.toggle('kite', me.driving);
    el('world').classList.toggle('driving', me.driving);
    el('world').classList.toggle('passenger', !!me.pillion?.car);
    if (!own) return;
    this.text('world-speed', String(Math.round((this.crossing ? THROW : Math.hypot(me.speed, me.fly || me.hold ? me.vy : 0)) * 3.6)));
    if (me.driving) {
      const r = me.rally, d = this.rival?.score ? this.rival : null, skill = r.chain ? `${r.message}  ×${r.multiplier}  ·  ${Math.round(r.chain)}${d ? ' / ' + d.score : ''}  ·  ${Math.ceil(r.left)} s` :
        r.display ? r.message + (r.message === 'Wipeout' ? '' : '  ·  ' + r.banked) : d ? `${d.by || 'To beat'}  ·  ${d.score}` : r.best ? 'Best  ·  ' + r.best : 'Link drifts, speed & jumps';
      this.text('world-chain', skill);
      const gear = rallyGear(me.speed, r.reverse);
      this.text('world-gear', gear < 0 ? 'R' : gear ? 'D' + gear : 'N');
      box.classList.toggle('ready', me.skid > .32);
      box.classList.toggle('rush', me.rush > 0);
      el('world-rush').style.transform = 'scaleX(' + (me.rush ? me.rush / 1.8 : r.time / 3).toFixed(2) + ')';
      this.text('world-dial-word', me.rush ? 'Boost' : r.brake && me.skid > .32 ? 'Release to boost' : me.weather.wet > .4 ? 'Wet road' : 'Kite');
      return;
    }
    const light = this.crossing ? 1 : me.beast ? 0 : me.speed / LIGHT;
    box.classList.toggle('ready', me.skid > 0.6 || light > 0.5);
    box.classList.toggle('rush', me.rush > 0);
    el('world-rush').style.transform = `scaleX(${(me.rush > 0 ? me.rush / 1.8 : me.skid ? Math.min(1, me.skid / 2) : light > 0.5 ? Math.min(1, light) : 0).toFixed(2)})`;
    this.text('world-dial-word', me.rush > 0 ? 'Rush' : me.skid > 0.6 ? 'Let go for a rush' : me.auto ? 'Rides by itself' : light > 0.5 ? `${Math.min(100, Math.floor(light * 100))}% of light speed` : me.fly ? 'Flying' : '');
  }
  /** Of everything that can be pressed, at most four hints: what is at hand first, then what you have not used yet. */
  private tidy(own: boolean, dt: number): void {
    const me = this.me!,
      down = this.fight!.down > 0; // nothing can be pressed but the call for help
    if (this.novice) {
      this.walked += me.mode === 'walk' ? me.speed * dt : 0;
      this.novice = this.walked < 9 || (this.turnedBy < 260 && this.walked < 40);
    }
    if (this.touching && this.novice && me.mode === 'walk' && !down && !this.film) this.lesson('walk', '', 'Push the stick to run. Drag anywhere to look.');
    el('world-walk').classList.toggle('hidden', me.mode !== 'walk' || !this.novice || this.touching || this.fight!.hunted || down);
    if (me.mode === 'walk' && !down && !this.course.next && Math.abs(me.x - BEAMS[0].x) < 3.2 && me.z > BEAMS[1].z - 7 && me.z < BEAMS[0].z + 5) {
      this.lesson('vault', 'Sprint (Shift) straight at a wooden beam to vault it.', 'Push the stick all the way toward a wooden beam to vault it.');
    }
    const rides = own && !me.pillion,
      gift = GIFTS[this.gifts!.ready]?.name;
    this.text('world-sprint', rides ? 'Faster' : 'Sprint');
    el('world-sprint').parentElement!.classList.toggle('first', rides);
    if (rides && this.touching && me.speed > 12) this.lesson('faster', '', 'Push the stick all the way to go faster.');
    if (own && !me.driving && !me.beast && me.grounded && me.speed > 16) this.lesson('slide', 'Hold C in a bend to slide. Let go for a rush.', 'Hold Slide in a bend. Let go for a rush.');
    let left = down ? 0 : this.touching ? 5 : 4;
    for (const [id, basic] of this.touching ? THUMB : rides ? (me.fly ? FLYING : RIDING) : me.blaze && me.mode === 'carpet' ? SOAR : me.fly || me.mode === 'carpet' || this.gifts!.spirit ? ALOFT : HANDS) {
      const b = (this.keys[id] ??= document.querySelector<HTMLElement>(`#world .exp-keys ${id}`)!);
      // (a basic one goes once you know it; on a phone it stays, under More. Until then the motorbike has the place of Ride and Parry, while neither wants it)
      const bike = id === BIKE_KEY && me.mode === 'walk' && !b.classList.contains('learned') && el('world-ride').parentElement!.classList.contains('hidden') && !el('world-aim').classList.contains('parry');
      // (Tārā says to take the motorbike: from then on even a newcomer sees its key)
      const early = this.novice && !(id === BIKE_KEY && this.realm!.beat > 0);
      // (riding, the power in hand leaves its place to the rest; the key still works)
      const idle = rides && !this.touching && !!gift && id === '[data-press="KeyE"]' && el('world-power').textContent!.startsWith(gift);
      const known = idle || basic && ((this.touching && !bike) || early || b.classList.contains('learned') || (own && id === BIKE_KEY));
      const show = !b.classList.contains('hidden') && !known && left > 0;
      if (show) left--;
      b.classList.toggle('spare', !show);
    }
  }
  private keys: Record<string, HTMLElement> = {};
  /** Only show the race card on the approach, on a lap and for its result.
   * Pinning the next hoop is temporary. It leaves the player's marker alone. */
  private runBanyan(dt: number, sprint: boolean, free: boolean): void {
    const m = this.me!, v = this.view!, run = this.course;
    const passed = run.update(dt, m, sprint, free);
    this.times.report(this.slot, run);
    const start = BANYAN[0], distance = Math.hypot(m.x - start.x, m.z - start.z);
    const approaching = distance < 8 && m.z >= start.z - 0.5 && m.mode === 'walk';
    const visible = free && !m.driving && (!!run.next || !!run.result || approaching);
    v.course = free && !m.driving && (run.next || distance < 22) ? run : null;
    if (this.circuit.active || this.circuit.result || this.maker.on || m.pillion?.car) return;
    el('world-lap').classList.toggle('hidden', !visible);
    el('world').classList.toggle('racing', visible);
    if (!visible) return;
    if (passed >= 0) {
      const p = BANYAN[passed];
      v.burst(p.x, p.y + 1, p.z, 0xffd774, run.next ? 14 : 52, run.next ? 2.6 : 6);
      rumble(run.next ? 0.16 : 0.4, run.next ? 70 : 220);
      if (run.next) this.audio.playPulse(330 * 2 ** (passed / 9), 0.12, 'sine');
      else this.audio.playLockChime(3);
    }
    this.bound = run.next ? run.target : null;
    const best = run.bestTime, n = BANYAN.length - 1, elapsed = run.elapsed;
    const title = run.next ? `Banyan Run · ${run.next - 1}/${n}` : run.result || 'Banyan Run';
    const hint = run.next ? ({
      vault: 'Sprint over the beam', jump: 'Jump at the chevron', run: 'Follow the gold', finish: 'Cross the line', start: '',
    }[run.target.step]) : run.result ? 'Sprint through again' : this.touching ? 'Full stick toward the beams' : 'Sprint (Shift) toward the beams';
    const split = run.delta;
    this.text('world-lap-title', title);
    this.text('world-lap-time', run.next || run.result ? `${elapsed.toFixed(2)} s` : best ? `Best ${best.toFixed(2)} s` : 'Gold 10.50 s');
    this.text('world-lap-step', hint);
    this.text('world-lap-split', split !== null && (run.next || run.result) ? `${split > 0 ? '+' : ''}${split.toFixed(2)} s` : '');
    el('world-lap-split').classList.toggle('behind', split !== null && split > 0);
    el('world-lap').style.setProperty('--lap', String(run.next ? (run.next - 1) / n : run.result ? 1 : 0));
    if (passed >= 0) el('world-news').textContent = `${title}. ${this.worded(hint)}`;
  }
  /** A friend's time to beat, from the link they sent. */
  private rival: Dare | null = null;
  /** What was being said when the race began: it is said after it. */
  private unsaid: string[] = [];
  /** A friend's score is to be beaten, and no chain has been finished yet. */
  private trying = false;
  /** The newest thing to show a friend is a score, not a lap. */
  private proud = false;
  /** Into the car, against this time (at the start of the Kite Rally) or this score (where there is room to slide). */
  race(d: Dare): void {
    const me = this.me!,
      p = COURSE[0];
    this.rival = d;
    if (this.arrival.on) (this.arrival.on = false), (this.hush = 0), this.greet();
    this.unsaid = this.subs.splice(0);
    this.clearDialogue();
    this.news.length = 0; // (how to drive is what matters now)
    if (d.race) {
      this.take({ marks: d.race, seconds: 0 });
      this.offered = true;
      this.raceIt();
      return;
    }
    // (straight behind the line stands the banyan, and it would hide everything: from beside it, the arch is in plain view)
    const x = d.score ? OPEN.x : p.x + 8,
      z = d.score ? OPEN.z : p.z + 7;
    me.put(x, ground(x, z), z);
    me.face = d.score ? Math.PI : Math.atan2(p.x - x, p.z - z);
    me.callCar();
    if (d.score) {
      this.trying = me.driving;
      this.soon(`Score more than ${d.by || 'your friend'}: ${d.score}. Link drifts, speed and jumps for up to ${CHAIN} seconds, and do not crash.`, 8);
    } else if (me.driving && !this.circuit.active) this.circuit.toggle();
  }
  /** At the wheel between races, with a time or a score to show for it. */
  get boasts(): boolean {
    if (this.biking) return !!this.made?.seconds && !this.circuit.active && !this.maker.on && !this.gaming;
    return !!this.me?.driving && !this.circuit.active && (this.circuit.best > 0 || this.me!.rally.best > 0);
  }
  private get showsScore(): boolean {
    return !this.biking && (this.proud || !this.circuit.best);
  }
  private async sendTime(): Promise<void> {
    const score = this.showsScore ? this.me!.rally.best : 0,
      made = this.biking && this.made,
      seconds = score ? 0 : made ? made.seconds : this.circuit.best,
      mark = score ? `score: ${score}` : `time: ${seconds.toFixed(2)} s`,
      url = dareLink(window.location.href, { seconds, score, by: this.hooks.me(), ...(made && { race: made.marks }) }),
      text = score ? `I scored ${score} with drifts and jumps in one go. Beat me:` : made ? `I drove this race in ${seconds.toFixed(2)} s. Beat me:` : `I drove the Kite Rally in ${seconds.toFixed(2)} s. Beat me:`;
    try {
      if (this.touching && 'share' in navigator) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      this.tell(`Link copied, with your best ${mark}. Send it to a friend.`, 5);
    } catch (e) {
      // (closing the share sheet is no failure)
      if ((e as Error).name !== 'AbortError') this.tell('The link could not be copied. Click the page once, and try again.', 5);
    }
  }
  /** Over the line: how it went against the friend who sent their time, and that yours can be sent too. */
  private raced(seconds: number): void {
    if (!this.circuit.made) this.proud = false;
    const d = this.toBeat,
      his = this.circuit === this.lap && this.isMohans(this.made!.marks);
    if (his) this.solve(MOHAN);
    const send = his && !this.riddles.has(MOHAN + 'b') ? 'Go and tell Mohan' : this.sends('time');
    if (this.circuit === this.lap) this.keepRace(), (this.freshTill = this.realm!.clock + 60);
    if (!d) return this.tell(`${send}.`, 6);
    const by = ahead(d, seconds),
      who = d.by || 'Your friend';
    this.tell(by > 0 ? `You beat ${d.by || 'your friend'} by ${by.toFixed(2)} s! ${send}.` : by ? `${who} is still ${(-by).toFixed(2)} s ahead. ${this.again} to try again.` : `Level with ${d.by || 'your friend'}, to the hundredth! ${this.again} to settle it.`, 8);
  }
  /** The friend's time that counts in what is being driven. */
  private get toBeat(): Dare | null {
    return this.rival?.seconds && !!this.rival.race === this.circuit.made ? this.rival : null;
  }
  private get again(): string {
    return this.touching ? `Tap ${this.circuit.made ? 'Race' : 'Start rally'}` : this.hooks.key('KeyV');
  }
  // ── treasure hunts that players make ───────────────────────────────────
  /** What I am hiding now, what I am looking for now, and what I have hidden for the friends in this world. */
  private hiding: Treasure[] | null = null;
  private seeking: Seeking | null = null;
  private buried: Treasure[] | null = null;
  /** What each friend last told of theirs. */
  private hunts: number[][] = [[], [], []];
  private link = '';
  /** What I have hidden and not sent yet outlasts the game: kept as its own link. */
  private get draft(): Treasure[] | null {
    try {
      return readHunt(this.store?.getItem(OWN_HUNT) ?? '')?.list ?? null;
    } catch {
      return null;
    }
  }
  private keepHunt(list: Treasure[] | null): void {
    try {
      if (list) this.store?.setItem(OWN_HUNT, new URL(huntLink(window.location.href, { list, by: '' })).search);
      else this.store?.removeItem(OWN_HUNT);
    } catch { /* (it is still hidden today) */ }
  }
  /** What the pause menu offers, and doing it. */
  get huntWord(): string {
    return this.seeking ? 'Stop the treasure hunt' : !this.hiding ? (this.draft ? 'Carry on your treasure hunt' : 'Make a treasure hunt') : this.hiding.length ? 'Finish and send the treasure hunt' : 'Stop hiding treasure';
  }
  huntMenu(): void {
    if (this.seeking) (this.seeking = null), this.tell('You have stopped looking.', 3);
    else if (!this.hiding) {
      this.hiding = this.draft ?? [];
      if (this.hiding.length >= MOST_HIDDEN) return this.sendHunt();
      this.tell(`${this.hiding.length ? `You have hidden ${this.hiding.length} so far. ` : ''}Go to a good place on foot, then ${this.touching ? 'tap Hide one here' : 'press ' + this.hooks.key('KeyM')}.`, 7);
    } else if (this.hiding.length) this.sendHunt();
    else this.hiding = null;
  }
  private menuKey(): string {
    return this.touching ? 'More, then Menu' : document.body.classList.contains('pad') ? 'Menu button' : 'Esc';
  }
  private huntDialog(): void {
    const d = el('hunt-dialog') as HTMLDialogElement,
      clue = el('hunt-clue') as HTMLInputElement;
    d.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      if (this.hiding) this.hideOne();
    };
    d.oncancel = (e) => e.preventDefault(); // (Esc comes round through the game, which would open its menu otherwise)
    el('hunt-close').onclick = () => d.close();
    el('hunt-send').onclick = () => {
      if (!this.hiding) return void this.copyHunt();
      if (this.hideOne() && this.hiding) this.sendHunt();
    };
    el('hunt-back').onclick = () => this.takeBack();
    el('hunt-bin').onclick = (e) => {
      const b = e.currentTarget as HTMLElement;
      // (asked once more: the clues cannot be had again)
      if (!b.dataset.sure) return (b.dataset.sure = '1'), void (b.textContent = 'Really throw it away?');
      this.hiding = this.buried = null;
      this.keepHunt(null);
      d.close();
      this.tell('Your treasure hunt is thrown away.', 4);
    };
    clue.onfocus = () => clue.readOnly && clue.select();
    clue.oncopy = () => clue.readOnly && this.keepHunt(null); // (copied by hand)
  }
  private showHunt(title: string, label: string, value: string, note: string, close: string): void {
    const d = el('hunt-dialog') as HTMLDialogElement,
      clue = el('hunt-clue') as HTMLInputElement,
      ready = !this.hiding;
    el('hunt-title').textContent = title;
    el('hunt-label').textContent = label;
    el('hunt-note').textContent = note;
    el('hunt-close').textContent = close;
    el('hunt-hide').hidden = ready;
    el('hunt-undo').hidden = !(this.hiding ?? this.buried)?.length;
    el('hunt-bin').textContent = 'Throw this hunt away';
    delete el('hunt-bin').dataset.sure;
    el('hunt-send').textContent = ready ? (this.touching && 'share' in navigator ? 'Send the link' : 'Copy the link') : 'Hide it, and finish';
    if (ready) clue.removeAttribute('maxlength');
    else clue.maxLength = LONG;
    clue.readOnly = ready;
    clue.value = value;
    this.free();
    if (!d.open) d.showModal();
    (document.body.classList.contains('pad') ? el(ready ? 'hunt-send' : 'hunt-hide') : clue).focus();
  }
  /** Why nothing can be hidden where I am, or ''. */
  private noHiding(): string {
    const me = this.me!;
    return this.eras!.era ? 'Treasure is hidden in your own time. Go back to it first.' : me.mode !== 'walk' || !me.grounded ? 'Stand on the ground to hide it.' : cannotHide(this.hiding!, me.x, me.y, me.z);
  }
  private askClue(): void {
    const n = this.hiding!.length,
      no = this.noHiding();
    // (with some hidden it opens anywhere, to take one back)
    if (this.gaming || (no && !n)) return this.tell(this.gaming ? 'Finish the game first.' : no, 4);
    // (a controller has nothing to write with)
    const me = this.me!,
      pad = document.body.classList.contains('pad');
    this.writeClue(pad ? readyClue(me.x, me.z) : '', no || (pad ? 'This clue is ready to use. With a keyboard you can write your own.' : n ? '' : 'They follow your clues one after the other, and hear how warm they are.'));
  }
  private writeClue(clue: string, note: string): void {
    this.showHunt(`Hide treasure ${this.hiding!.length + 1} of up to ${MOST_HIDDEN}`, 'A clue for your friends', clue, note, 'Not here');
  }
  /** The last one is in my hand again, its clue ready to be put right. */
  private takeBack(): void {
    const list = [...(this.hiding ?? this.buried ?? [])],
      last = list.pop();
    if (!last) return;
    this.hiding = list;
    this.buried = null;
    this.keepHunt(list.length ? list : null);
    this.writeClue(last.clue, this.noHiding() || 'Taken back. Hide it here, or close this and find a better place.');
  }
  private hideOne(): boolean {
    const me = this.me,
      clue = tidy((el('hunt-clue') as HTMLInputElement).value);
    if (!me || !this.hiding) return false;
    const no = this.noHiding();
    if (no || !clue) return (el('hunt-note').textContent = no || 'Write a clue first.'), false;
    this.hiding.push({ x: me.x, z: me.z, clue });
    this.keepHunt(this.hiding);
    (el('hunt-dialog') as HTMLDialogElement).close();
    this.view!.burst(me.x, me.y + 0.8, me.z, 0xffd97a, 24, 3);
    this.audio.playLockChime(1);
    if (this.hiding.length >= MOST_HIDDEN) this.sendHunt();
    return true;
  }
  private sendHunt(): void {
    const list = listOf(rowOf(this.hiding!))!;
    this.hiding = null;
    this.buried = list;
    this.foundAll = [];
    this.link = huntLink(window.location.href, { list, by: this.hooks.me() });
    this.audio.playLockChime(3);
    this.showHunt('Your treasure hunt is ready', `${list.length} hidden. Send this link to your friends:`, this.link, this.me!.friends.length ? 'Your friends in this world can look for it already.' : '', 'Close');
  }
  private async copyHunt(): Promise<void> {
    const text = 'I have hidden treasure for you. Find it:',
      note = el('hunt-note');
    try {
      if (this.touching && 'share' in navigator) await navigator.share({ text, url: this.link });
      else await navigator.clipboard.writeText(`${text} ${this.link}`), (note.textContent = 'Copied. Send it to a friend.');
      this.keepHunt(null);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') note.textContent = 'It could not be copied. Select the link above and copy it yourself.';
    }
  }
  /** Somebody's treasure is to be found, from a link or from a friend in this world. */
  lookFor(h: Hunt): void {
    this.hiding = null;
    this.seeking = new Seeking(h);
    this.unsay();
    this.soon((this.herald = `${h.by || 'Your friend'} has hidden ${h.list.length > 1 ? `${h.list.length} treasures` : 'a treasure'} for you. Follow the clue at the top left.`), 7);
  }
  /** I was a guest when a world last opened; and that stopped my race. */
  private guested = false;
  private raceCut = false;
  /** A friend's world has opened in the middle of a hunt, and ended it. */
  private cutShort = false;
  private playHunt(dt: number): void {
    if (this.cutShort && !this.seeking) this.soon('Your friend’s world opened afresh, so your treasure hunt is over.', 6);
    this.cutShort = false;
    // (once the host's clock is here, by which V knows the race is fresh)
    if (this.raceCut && this.me!.friends.length) {
      this.raceCut = false;
      this.freshTill = this.realm!.clock + 60;
      this.soon(`The connection broke, so your race stopped. ${this.touching ? 'Tap Race' : `Press ${this.hooks.key('KeyV')}`} to start it again.`, 7);
    }
    const s = this.seeking,
      me = this.me!,
      v = this.view!;
    this.patience -= dt;
    this.waves(KUMBHA, 'Kumbha waves: “You see so much, and I see only pots. Come here!”');
    this.waves(MEERA, 'Meera waves: “Do you like looking for things? Come here!”');
    // (once the motorbike's own first lesson has been read)
    if (this.biking && this.seen.has('bike')) this.waves(MOHAN, 'Mohan calls: “Is that thing faster than a goat? Stop here!”');
    v.chests = this.hiding ?? (s ? s.hunt.list.slice(s.found, s.found + 1) : this.buried ?? []);
    v.chestsFar = s && !this.hiding ? 14 : 90;
    if (!s || this.gaming || this.arrival.on) return;
    if (s.update(dt, me.x, me.y, me.z)) this.unearthed(s, 'You');
  }
  /** Seconds before anybody else calls out to me: one wish at a time. */
  private patience = 0;
  private waves(who: number, text: string): void {
    const me = this.me!,
      p = FOLK[who],
      q = this.realm!.questOf(who);
    // (what they ask of everybody comes first)
    if (q >= 0 && (this.realm!.questStage(q) % 2 === 0 || (this.realm!.questStage(q) === 1 && QUESTS[q].limit && this.realm!.questLeft(q) > 0))) return;
    if (this.patience > 0 || this.news.length || this.film || this.subs.length || this.subT > 0 || concerns(this.journey!.beat, who) || this.seen.has('wave' + who) || this.note > 0 || this.fight!.hunted || apart(me.x, me.z, p.x, p.z) > 16 || !this.offers(who)) return;
    this.seen.add('wave' + who);
    this.patience = 120;
    this.soon(text, 5); // (not under whatever else this very moment says)
  }
  /** That a hunt has come, if it still waits to be said: no news any more once something is found. */
  private herald = '';
  private unsay(): void {
    const i = this.news.findIndex(([text]) => text === this.herald);
    if (i >= 0) this.news.splice(i, 1);
  }
  private unearthed(s: Seeking, who: string): void {
    this.unsay();
    const t = s.hunt.list[s.found - 1],
      all = s.hunt.list.length;
    this.view!.burst(beside(t.x, this.me!.x), ground(t.x, t.z) + 0.8, beside(t.z, this.me!.z), 0xffd97a, 50, 5);
    rumble(0.45, 200);
    if (s.next) this.audio.playLockChime(1), this.tell(`${who} found treasure ${s.found} of ${all}! Here is the next clue.`, 5);
    else {
      const hers = this.isMeeras(rowOf(s.hunt.list));
      if (hers) this.solve(MEERA);
      this.foundAll = [this.serial, 1, s.found, ...rowOf(s.hunt.list)];
      this.seeking = null;
      this.audio.playLockChime(3);
      this.tell(`${who} found the last one! ${all > 1 ? `All ${all}` : 'Found'} in ${clock(Math.ceil(s.elapsed))}. ${hers ? 'Go and tell Meera.' : `Hide some for a friend: see the menu (${this.menuKey()}).`}`, 9);
    }
  }
  private isMeeras(row: readonly number[]): boolean {
    return rowOf(MEERAS.list).join() === row.join();
  }
  private huntLine(): { goal: string; beside: string; to: null } {
    const me = this.me!,
      s = this.seeking;
    if (this.hiding) {
      const n = this.hiding.length;
      return { goal: this.biking ? 'Get down where you want to hide a treasure.' : `Hide a treasure: ${this.touching ? 'tap Hide one here' : 'press ' + this.hooks.key('KeyM')} where you stand.`, beside: n ? `${n} of up to ${MOST_HIDDEN} hidden. Finish from the menu (${this.menuKey()}).` : ' ', to: null };
    }
    const t = s!.next!,
      far = apart(me.x, me.z, t.x, t.z);
    return {
      goal: `${t.clue ? `“${t.clue}”` : 'Find the treasure'} · ${warmth(far)}`,
      beside: `Treasure ${s!.found + 1} of ${s!.hunt.list.length}${s!.hunt.by ? `, hidden by ${s!.hunt.by}` : ''}.${s!.since > LOST_FOR && far > 7 ? ` It is about ${Math.round(far / 10) * 10 || 10} m ${compass(gap(me.x, t.x), gap(me.z, t.z))}.` : ''}`,
      to: null,
    };
  }
  /** What friends hear: the world, whether I look (1) or have hidden (0), how many are found, and the treasures. */
  private huntRow(i: number): number[] {
    if (i !== this.slot) return this.hunts[i];
    const s = this.seeking;
    return s ? [this.serial, 1, s.found, ...rowOf(s.hunt.list)] : this.foundAll.length ? this.foundAll : this.buried ? [this.serial, 0, 0, ...rowOf(this.buried)] : [];
  }
  /** My last word on a hunt that is over: all found. (A friend may not have heard it yet.) */
  private foundAll: number[] = [];
  private hearHunt(i: number, v: unknown): void {
    if (i === this.slot || !Array.isArray(v) || v.length < 7 || v[0] !== this.serial || !v.every(Number.isSafeInteger)) return;
    const [, looks, found, ...row] = v as number[],
      was = this.hunts[i],
      list = listOf(row),
      same = (a: readonly number[]) => a.length === row.length && a.every((n, k) => n === row[k]),
      name = this.hooks.name(i),
      s = this.seeking,
      // (friends who look together all tell of the same find: the first to say so found it)
      told = Math.max(0, ...this.hunts.filter((h) => same(h.slice(3))).map((h) => h[2]));
    if (!list || looks < 0 || looks > 1 || found < 0 || found > list.length) return;
    this.hunts[i] = v as number[];
    if (s && same(rowOf(s.hunt.list))) {
      if (s.reach(found)) this.unearthed(s, name);
    } else if (this.buried && same(rowOf(this.buried))) {
      if (found > told) this.soon(`${name} found ${found === list.length ? 'your last treasure!' : `treasure ${found} of ${list.length}.`}`, 5);
    } else if (!s && !this.hiding && !same(was.slice(3)) && !same(this.foundAll.slice(3)) && found < list.length) {
      this.lookFor(this.isMeeras(row) ? MEERAS : { list, by: looks ? '' : name });
      this.seeking!.reach(found);
    }
  }
  // ── races that players make ────────────────────────────────────────────
  private maker = new RaceMaker();
  private kite!: Circuit;
  /** The newest race known here: made by me, or got from a link or a friend. `seconds`: my own best in it, or 0. */
  private made: { marks: number[]; seconds: number } | null = null;
  /** My runs in it. */
  private lap: Circuit | null = null;
  private startOf: readonly Gate[] = NONE;
  /** Made or driven since this world opened: friends are told of it. */
  private offered = false;
  /** What each friend last offered, as it came. */
  private theirs: number[][] = [[], [], []];
  /** Until when V races wherever I am: it was just made, ridden, or offered by a friend. Later only near its start, as V also rides to the goal. */
  private freshTill = 0;
  private get fresh(): boolean {
    return this.realm!.clock < this.freshTill;
  }
  /** On my own motorbike: everybody has one, so races are ridden on it. */
  private get biking(): boolean {
    const me = this.me;
    return !!me && me.mode === 'ride' && me.steed === BIKE + this.slot && !me.driving && !me.pillion;
  }
  private get atHand(): boolean {
    const g = this.lap?.course[0],
      me = this.me!;
    return !!g && !this.gaming && !me.driving && !me.pillion && !me.auto && !this.fight!.down && (this.fresh || (this.biking && apart(g.x, g.z, me.x, me.z) < 40));
  }
  /** The motorbike as the gates see it. In the air under its own power it passes none. */
  private readonly rider = { x: 0, y: 0, z: 0, face: 0, vx: 0, vz: 0, grounded: false, driving: false };
  private ride(): typeof this.rider {
    const r = this.rider,
      me = this.me!;
    (r.x = me.x), (r.y = me.fly || me.hold ? 1e4 : me.y), (r.z = me.z), (r.face = me.face), (r.vx = me.vx), (r.vz = me.vz);
    r.grounded = me.grounded && !me.fly && !me.hold;
    r.driving = this.biking;
    return r;
  }
  private recall(): { marks: number[]; seconds: number } | null {
    this.lap = null;
    this.startOf = NONE;
    try {
      const [code, time] = (this.store?.getItem(OWN_RACE) ?? '').split(','),
        marks = readRace(code);
      if (marks && likely(marks, +time)) this.take({ marks, seconds: +time });
      else return null;
    } catch { return null; /* (a race can be made without storage) */ }
    return this.made;
  }
  private take(race: { marks: number[]; seconds: number }): void {
    this.made = race;
    this.lap = new Circuit(null, gatesOf(race.marks)!, MADE_LIMIT);
    this.lap.best = race.seconds;
    this.startOf = this.lap.course.slice(0, 1);
  }
  /** My time in it was bettered. Only a race of my own is kept for next time. */
  private keepRace(): void {
    const r = this.made!;
    r.seconds = this.lap!.best;
    try {
      const code = raceCode(r.marks);
      if (this.store?.getItem(OWN_RACE)?.startsWith(code + ',')) this.store.setItem(OWN_RACE, `${code},${r.seconds.toFixed(2)}`);
    } catch { /* (it still counts today) */ }
  }
  /** Off, or out of it: on to the spot where its maker started, standing still as they did. */
  private raceIt(): void {
    const me = this.me!,
      lap = this.lap!;
    this.freshTill = this.realm!.clock + 60;
    this.note = 0;
    if (lap.active) return lap.toggle(), this.audio.playPulse(260, 0.1, 'sine');
    const [g] = lap.course,
      // (friends stand side by side, all as far from the line)
      side = [0, 2.4, -2.4][this.slot] ?? 0,
      x = g.x - Math.sin(g.face) * BACK + Math.cos(g.face) * side,
      z = g.z - Math.cos(g.face) * BACK - Math.sin(g.face) * side,
      far = apart(x, z, me.x, me.z) > 60;
    if (this.gifts!.spirit) this.gifts!.wake();
    this.eras!.era = 0;
    if (me.mode === 'ride') me.dismount();
    me.small = false;
    me.auto = null;
    me.put(x, ground(x, z), z);
    me.face = g.face;
    this.view!.snap(g.face);
    if (far) this.view!.warp = 1;
    me.callBike();
    if (!this.biking) return;
    this.offered = true;
    this.circuit = lap;
    lap.toggle();
    this.audio.playPulse(550, 0.1, 'sine');
  }
  private dropGate(): void {
    const k = this.maker,
      me = this.me!;
    if (this.circuit.active || this.gaming) return;
    if (k.full) return this.closeRace();
    if (!k.on && this.eras!.era) return this.tell('Races are made in your own time. Go back to it first.', 4);
    const fresh = !k.on,
      no = fresh ? k.begin(this.ride()) : k.drop(this.ride());
    if (no) return this.tell(no, 4);
    if (fresh) (me.vx = me.vz = 0), (me.auto = null), (this.circuit = this.kite), this.dismiss();
    this.planted();
  }
  private planted(): void {
    const g = this.maker.gates.at(-1)!;
    this.view!.burst(g.x, g.y + 1.6, g.z, 0xffc557, 16, 3);
    this.audio.playPulse(392 * 2 ** ((this.maker.gates.length % 8) / 12), 0.115, 'triangle');
    rumble(0.14, 60);
  }
  /** The last gate, here: now it is a race. */
  private closeRace(quiet = false): void {
    const k = this.maker,
      no = k.drop(this.ride());
    if (no) return quiet ? undefined : this.tell(no, 4);
    const marks = marksOf(k.gates),
      seconds = +k.elapsed.toFixed(2);
    if (!gatesOf(marks) || !likely(marks, seconds)) return void k.gates.pop(), this.tell('Ride a little further first.', 4);
    this.planted();
    k.cancel();
    this.take({ marks, seconds });
    this.circuit = this.lap!;
    this.offered = true;
    this.freshTill = this.realm!.clock + 60;
    this.rival = null;
    try { this.store?.setItem(OWN_RACE, `${raceCode(marks)},${seconds.toFixed(2)}`); } catch { /* (it can still be sent) */ }
    this.audio.playLockChime(3);
    rumble(0.48, 200);
    this.tell(`Your race is ready: ${marks.length / 3} gates, ${seconds.toFixed(2)} s. ${this.touching ? 'Open More to send it to a friend' : `${this.hooks.key('KeyN')} sends it to a friend`}.`, 9);
  }
  /** What friends in this world hear of it: the world, whether I am driving it now, my best in hundredths, and its gates. */
  private raceRow(i: number): number[] {
    if (i !== this.slot) return this.theirs[i];
    const r = this.made;
    return this.offered && r ? [this.serial, +(this.circuit === this.lap && (this.circuit.active || !!this.circuit.result)), Math.round(r.seconds * 100), ...r.marks] : [];
  }
  private hearRace(i: number, v: unknown): void {
    if (i === this.slot || !Array.isArray(v) || v.length < 9 || v[0] !== this.serial || !v.every(Number.isSafeInteger)) return;
    const [, on, best, ...marks] = v as number[],
      gates = gatesOf(marks),
      was = this.theirs[i],
      same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n, k) => n === b[k]),
      name = this.hooks.name(i);
    if (!gates || on < 0 || on > 1 || best < 0 || (best && !likely(marks, best / 100))) return;
    this.theirs[i] = v as number[];
    if (on !== (was[1] ?? 0) || (on && !same(was.slice(3), marks))) this.rallyBoard.on(i, on ? gates : undefined);
    if (this.made && same(this.made.marks, marks)) {
      if (!best || best === was[2] || (this.rival?.race && Math.round(this.rival.seconds * 100) <= best)) return;
      this.rival = { seconds: best / 100, score: 0, by: name, race: marks };
      if (this.made.seconds && this.made.seconds * 100 > best) this.soon(`${name} is faster now: ${(best / 100).toFixed(2)} s.`, 5);
    } else if (!same(was.slice(3), marks) && !this.maker.on && !(this.circuit === this.lap && this.circuit.active)) {
      if (this.circuit === this.lap) this.circuit = this.kite;
      this.take({ marks, seconds: 0 });
      this.freshTill = this.realm!.clock + 60;
      this.rival = best ? { seconds: best / 100, score: 0, by: name, race: marks } : this.isMohans(marks) ? this.goat : null;
      this.soon(`${name} has a race for you: ${marks.length / 3} gates${best ? `, ${(best / 100).toFixed(2)} s to beat` : ''}. ${this.touching ? 'Tap Race' : 'Press V'} to ride it.`, 8);
    }
  }
  /** While one is being made: the clock, and which button does what. */
  private makeRace(dt: number): boolean {
    const k = this.maker,
      was = k.on;
    if (!k.update(dt, this.ride())) this.tell('You got off, so this race was not kept.', 4);
    if (k.on && k.full) this.closeRace(true);
    // (the start of a race I know stands there for me to find)
    this.view!.making = k.on ? k.gates : this.biking && !this.circuit.active && this.lap && !this.gaming ? this.startOf : NONE;
    if (!k.on) return was && !this.circuit.result;
    const key = (code: string) => this.hooks.key(code);
    this.view!.circuit = null;
    this.bound = null;
    el('world-lap').classList.remove('hidden');
    el('world').classList.add('racing');
    this.text('world-lap-title', `Your race · ${k.gates.length} ${k.gates.length > 1 ? 'gates' : 'gate'}`);
    this.text('world-lap-time', `${k.elapsed.toFixed(2)} s`);
    this.text('world-lap-step', k.full ? 'The finish goes here' : this.touching ? 'Drop gates as you ride' : `${key(document.body.classList.contains('pad') ? 'KeyE' : 'KeyM')} drops a gate · ${key('KeyV')} finishes`);
    this.text('world-lap-split', '');
    el('world-lap').style.setProperty('--lap', String(Math.min(1, k.elapsed / LONGEST)));
    return true;
  }
  private sends(what: string): string {
    return this.touching ? `Open More to send your best ${what} to a friend` : `${this.hooks.key('KeyN')} sends your best ${what} to a friend`;
  }
  /** A chain of drifts, speed and jumps is counted. */
  private chained(score: number, best: boolean): void {
    const d = this.rival?.score ? this.rival : null,
      first = this.trying;
    this.trying = false;
    if (best) this.proud = true;
    if (this.circuit.active) return;
    if (d && score > d.score) this.tell(`You beat ${d.by || 'your friend'} by ${score - d.score}! ${this.sends('score')}.`, 8);
    else if (d && (first || score > d.score / 2)) this.tell(score === d.score ? `Level with ${d.by || 'your friend'}!` : `${d.by || 'Your friend'} is still ${d.score - score} ahead. Mix drifts, speed and jumps: each change is worth more.`, 7);
    else if (!d && best && score >= 1000) this.tell(`New best: ${score}. ${this.sends('score')}.`, 6);
  }
  private runCircuit(dt: number): void {
    const m = this.me!, v = this.view!;
    if (this.makeRace(dt)) return;
    if (m.driving && !this.kite.active) this.circuit = this.kite;
    const n = this.circuit.update(dt, this.circuit.made ? this.ride() : m);
    this.rallyBoard.report(this.slot, this.circuit);
    const riding = m.pillion && this.rallyBoard.follow(this.figures.findIndex(f => f === m.pillion), dt);
    const run = riding || this.circuit;
    v.circuit = run.active ? run : null;
    if (!run.active && !run.result) {
      if (!m.driving) this.trying = false;
      if (!this.trying) for (const line of this.unsaid.splice(0)) this.speak(line);
      if (m.pillion) {
        el('world-lap').classList.add('hidden');
        el('world').classList.remove('racing');
      }
      return;
    }
    el('world-lap').classList.remove('hidden');
    el('world').classList.add('racing');
    if (n >= 0) {
      const gate = run.course[n];
      v.burst(gate.x, gate.y + 1.6, gate.z, 0xffc557, run.active ? 12 : 56, run.active ? 3 : 7);
      rumble(run.active ? .11 : .48, run.active ? 55 : 200);
      if (run.active) this.audio.playPulse(392 * 2 ** ((n % 8) / 12), .115, 'triangle');
      else {
        this.audio.playLockChime(3);
        if (!riding) this.raced(run.elapsed);
      }
    }
    const rival = riding ? null : this.toBeat;
    this.bound = run.active ? run.target : null;
    const name = run.made ? 'Race' : 'Kite Rally', title = run.result || (run.next ? `${name} · ${run.next - 1}/${run.finish}` : name);
    const target = run.active ? run.target : run.course[0];
    const driver = m.pillion ?? m;
    const dx = gap(target.x, driver.x), dz = gap(target.z, driver.z), distance = Math.round(Math.hypot(dx, dz));
    const wrongSide = dx * Math.sin(target.face) + dz * Math.cos(target.face) > 0;
    const hint = !run.active ? (riding ? 'Driver’s result' : `${this.again} to retry`) :
      wrongSide && distance < 28 ? 'Circle back through gold' : riding ? gateDirection(driver.face, -dx, -dz) :
      run.next === 0 ? (run.made ? 'Go!' : 'Cross north to start') : run.next === run.finish ? 'Finish' : 'Follow the gold';
    const delta = run.delta;
    this.text('world-lap-title', title);
    this.text('world-lap-time', run.next ? `${run.elapsed.toFixed(2)}${rival && run.active ? ' / ' + rival.seconds.toFixed(2) : ''} s` : rival ? `${rival.by || 'To beat'} ${rival.seconds.toFixed(2)} s` : run.best ? `Best ${run.best.toFixed(2)} s` : run.made ? '' : 'Gold 21 s');
    this.text('world-lap-step', hint);
    this.text('world-lap-split', delta !== null ? `${delta > 0 ? '+' : ''}${delta.toFixed(2)} s` : run.active ? `${distance} m` : '');
    el('world-lap-split').classList.toggle('behind', delta !== null && delta > 0);
    const progress = run.active ? Math.max(0, run.next - 1) / run.finish : +(run.result !== 'Run ended');
    el('world-lap').style.setProperty('--lap', String(progress));
    if (n >= 0) el('world-news').textContent = title + '. ' + hint;
  }

  /** For the pause menu: what to do now, and how the hill underfoot is climbed. */
  status(): { goal: string; how: string } {
    const a = this.realm && this.me ? this.realm.ascentAt(this.me.x, this.me.z) : null,
      how = a && this.realm!.open(a.dim) && !this.realm!.lit(a.dim) ? LORE[a.dim].how : '';
    return { goal: el('world-goal').textContent ?? '', how: this.worded(how) };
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
  /** Seconds each of us has been in a menu or cut off: after two, nobody attacks us. */
  private awayFor = 0;
  private absent = [0, 0, 0];
  /** 1 while a menu is open over the world. */
  private aside = 0;
  private idle = 0;
  private readonly faced = [0, 0];
  private shown = new Map<string, string>();
  private text(id: string, v: string): void {
    if (this.shown.get(id) === v) return;
    this.shown.set(id, v);
    el(id).textContent = this.worded(v);
  }
  /** What a screen reader calls it. */
  private label(id: string, v: string): void {
    if (this.shown.get(id + ' label') === v) return;
    this.shown.set(id + ' label', v);
    el(id).setAttribute('aria-label', v);
  }

  /** The middle of the open map, and how close it is looked at. */
  private pane = { x: 0, z: 0, zoom: 1 };
  /** The painted sheets: the whole world in a rough wash, the homeland, the whole world, and the homeland again for looking at closely. */
  private sheets: { rough?: MapSheet; home?: MapSheet; world?: MapSheet; close?: MapSheet } = {};
  /** Paint at them for so many milliseconds, what is looked at first. */
  private bake(ms: number): void {
    const p = this.sheets,
      { z } = this.big ? this.pane : this.me!,
      till = performance.now() + ms,
      // (the homeland's sheets are no use to somebody far out of it)
      out = this.big ? this.pane.zoom < 0.6 || apart(this.pane.x, this.pane.z, 0, 0) > 1300 : apart(this.me!.x, this.me!.z, 0, 0) > 1300;
    do {
      let next: MapSheet | undefined = (p.rough ??= paintMap(160, SPAN));
      if (next.done && !out) next = p.home ??= paintMap(640, mapSpan, z);
      if (next.done && !out && this.big) next = p.close ??= paintMap(1600, mapSpan, z);
      if (next.done) next = p.world ??= paintMap(1600, SPAN, z);
      if (!next.more(till)) return;
    } while (performance.now() < till);
  }
  private bigMap(on: boolean): void {
    this.big = on;
    this.pick = -1;
    this.hover = -1;
    this.listed = '';
    // it opens on the homeland, or, for somebody far out of it, on where they are
    const at = this.gifts?.spirit ?? this.me,
      out = on && !!at && apart(0, 0, at.x, at.z) > 700;
    this.pane = out ? { x: at.x, z: at.z, zoom: 0.6 } : { x: 0, z: 0, zoom: 1 };
    this.fingers.clear();
    if (on) this.legend(), this.guide();
    el('world').classList.toggle('mapping', on);
    if (on && !out) this.nearby();
    this.measure();
    if (!on) return void (el('world-atlas').contains(document.activeElement) && (document.activeElement as HTMLElement).blur());
    this.free();
    el('world-atlas').querySelector<HTMLElement>('header button')!.focus({ preventScroll: true });
  }
  /** While the mist has towns, the map opens as close as shows all the land there is to see, and you, and every friend. */
  private nearby(): void {
    const r = this.realm!;
    if (!TOWNS.some((_, t) => r.lost(t))) return;
    const seen: { x: number; z: number }[] = [this.gifts?.spirit ?? this.me!, ...this.figures.flatMap((f, i) => (f && i !== this.slot ? [{ x: wrap(f.x), z: wrap(f.z) }] : []))];
    for (let x = -WORLD_R; x <= WORLD_R; x += 20) for (let z = -WORLD_R; z <= WORLD_R; z += 20) if (Math.hypot(x, z) < Math.min(WORLD_R, coast(x, z)) && !r.hidden(x, z)) seen.push({ x, z });
    const box = el('world-chart').getBoundingClientRect(),
      // (room at the edges for the marks and the zoom buttons)
      { x, z, k } = holding(seen, box.width - 120, box.height - 120),
      zoom = (k * mapSpan) / Math.min(box.width, box.height);
    // (a friend further off than the homeland is at the edge, and in the list)
    if (zoom > 1) this.pane = { x, z, zoom: Math.min(2, zoom) };
  }
  private guide(): void {
    this.text('world-tip', this.touching ? 'Tap a player or a place you know to travel there. Drag to move, pinch to zoom out to the whole world.' : 'Click a player or a place you know to travel there, or anywhere else to set a marker. Drag to move, scroll to zoom out to the whole world. Arrow keys and Space work too.');
  }
  private fingers = new Map<number, { x: number; y: number }>();
  private dragged = 0;
  private handleMap(c: HTMLElement): void {
    c.onclick = (e) => {
      if (!this.big) return void (this.active && !this.bag && !this.pantry.shown && this.offer < 0 && this.bigMap(true));
      if (this.dragged >= 8) return;
      const i = this.under(e);
      if (i >= 0) this.travelTo(i);
      else this.plant(this.over(e));
    };
    c.onpointerdown = (e) => {
      if (!this.fingers.size) this.dragged = 0;
      if (!this.big) return;
      c.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    c.onpointermove = (e) => {
      if (!this.big) return;
      const was = this.fingers.get(e.pointerId);
      if (!was) return this.hovered(e);
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1],
        k = this.scale(c.getBoundingClientRect());
      this.dragged += Math.hypot(e.clientX - was.x, e.clientY - was.y);
      if (other) this.zoom(Math.hypot(e.clientX - other.x, e.clientY - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), other.x, other.y);
      else if (this.dragged >= 8) this.gaze(this.pane.x - (e.clientX - was.x) / k, this.pane.z - (e.clientY - was.y) / k);
      [was.x, was.y] = [e.clientX, e.clientY];
    };
    c.onlostpointercapture = (e) => void this.fingers.delete(e.pointerId);
    c.addEventListener('wheel', (e) => {
      if (!this.big) return;
      e.preventDefault();
      this.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002), e.clientX, e.clientY);
    }, { passive: false });
    el('world-nearer').onclick = () => this.zoom(1.5);
    el('world-wider').onclick = () => this.zoom(1 / 1.5);
  }
  /** Set the marker here, or take it up again. */
  private plant(to: { x: number; z: number }): void {
    const at = { x: wrap(to.x), z: wrap(to.z) };
    const near = this.flag && apart(this.flag.x, this.flag.z, at.x, at.z) * this.scale(el('world-chart').getBoundingClientRect()) < 22;
    if (!near && Math.hypot(at.x, at.z) > coast(at.x, at.z) - 34 && ground(at.x, at.z) < SEA) return this.text('world-tip', 'That is open water. Set your marker on land.');
    this.flag = near ? null : { x: at.x, z: at.z };
    this.text('world-tip', near ? 'Marker taken away.' : 'Marker set. Close the map and press V: the motorbike takes you there. Click the marker, or press E there again, to take it away.');
    this.mapT = 0;
  }
  /** Lead the arrow to a place of the outland (to the wayside by it, where one can stand), or no longer. */
  private leadTo(n: number): void {
    const w = WAYMARKS[n],
      on = this.flag?.place !== n;
    this.flag = on ? { ...this.wayside(w), place: n } : null;
    this.text('world-tip', on ? `The arrow leads to ${w.name.replace(/^The /, 'the ')}. Close the map and press V: the motorbike takes you there.` : 'Marker taken away.');
    this.mapT = 0;
  }
  /** Level ground by the highway, in sight of this place. */
  private wayside(to: { x: number; z: number }): { x: number; z: number } {
    return wayside(to, { road: highwayNear, high: ground, clear: (x, z) => !this.realm!.near(x, z).some((s) => Math.hypot(gap(x, s.x), gap(z, s.z)) < Math.max(s.hx, s.hz, s.r) + 3), sea: SEA, lane: HIGHWAY_HALF });
  }
  /** The place in the world under the pointer. */
  private over(e: MouseEvent): { x: number; z: number } {
    const box = el('world-chart').getBoundingClientRect(),
      k = this.scale(box);
    return { x: wrap((e.clientX - box.left - box.width / 2) / k + this.pane.x), z: wrap((e.clientY - box.top - box.height / 2) / k + this.pane.z) };
  }
  /** Screen pixels to a metre of the open map. */
  private scale(box: { width: number; height: number }): number {
    return (Math.min(box.width, box.height) / mapSpan) * this.pane.zoom;
  }
  private gaze(x: number, z: number): void {
    // (there is no edge to stop at: past the last of it is the first)
    this.pane.x = wrap(x);
    this.pane.z = wrap(z);
    this.mapT = 0;
  }
  /** Closer or wider; what is under this point of the screen stays under it. */
  private zoom(by: number, sx?: number, sy?: number): void {
    const box = el('world-chart').getBoundingClientRect(),
      dx = (sx ?? box.left + box.width / 2) - box.left - box.width / 2,
      dy = (sy ?? box.top + box.height / 2) - box.top - box.height / 2,
      was = this.scale(box);
    this.pane.zoom = Math.max(mapSpan / SPAN, Math.min(6, this.pane.zoom * by));
    const now = this.scale(box);
    this.gaze(this.pane.x + dx / was - dx / now, this.pane.z + dy / was - dy / now);
  }
  private listed = '';
  private far: { i: number; e: HTMLElement }[] = [];
  /** Beside the map: everyone and everywhere one can go, by name. */
  private stops(): void {
    const box = el('world-stops'),
      know = Array.from({ length: PLACES + 3 }, (_, i) => i).filter((i) => this.stop(i).known),
      key = know.map((i) => i + this.stop(i).name).join() + this.jobs().map((j) => j.lead + j.name + (j.lead === this.leads())).join() + this.realm!.beat + ':' + this.realm!.places + ':' + this.flag?.place;
    if (key !== this.listed) {
      this.listed = key;
      this.far.length = 0;
      const unfolded = !!box.querySelector('details')?.open;
      box.textContent = '';
      this.todo(box);
      this.tale(box);
      const wonders = 12 + TOWNS.length;
      for (const [title, from, to] of [['Players', PLACES, PLACES + 3], ['Lights', 0, 12], ['Cities', 12, wonders], ['Wonders', wonders, TALES_AT], ['The outland', WAYS_AT, PLACES], ['Creatures of the old tales', TALES_AT, WAYS_AT]] as const) {
        const here = know.filter((i) => i >= from && i < to);
        if (!here.length) continue;
        const head = document.createElement('h3'),
          list = document.createElement('ul'),
          unfound = document.createElement('ul');
        head.textContent = title;
        list.className = unfound.className = from === WAYS_AT ? 'ways' : '';
        for (const i of here) {
          const b = document.createElement('button'),
            name = document.createElement('span'),
            e = document.createElement('small');
          name.textContent = this.stop(i).name;
          b.dataset.stop = String(i);
          b.append(this.mark(...this.sign(i)), name, e);
          b.onclick = () => this.big && this.travelTo(i);
          b.onpointerenter = b.onfocus = () => {
            this.seek(i);
            const w = WAYMARKS[i - WAYS_AT];
            if (w) this.text('world-tip', this.realm!.places & (1 << (i - WAYS_AT)) ? w.said : 'You have only heard of this place. Go there, and a lantern goes up over it.');
          };
          const row = (from === WAYS_AT && !(this.realm!.places & (1 << (i - WAYS_AT))) ? unfound : list).appendChild(document.createElement('li'));
          row.append(b);
          if (from === WAYS_AT) {
            const lead = document.createElement('button'),
              on = this.flag?.place === i - WAYS_AT;
            lead.className = 'lead';
            lead.append(this.mark('flag', on ? '#ff9ad5' : '#8fa0b0'));
            lead.setAttribute('aria-pressed', String(on));
            lead.setAttribute('aria-label', `Lead the arrow to ${this.stop(i).name}`);
            lead.title = on ? 'Take the marker away' : 'Lead the arrow here';
            lead.onfocus = () => void ((this.pick = i), (this.mapT = 0));
            lead.onclick = () => {
              this.leadTo(i - WAYS_AT);
              this.stops(); // (the list is written anew: whoever pressed this stays on it)
              el('world-stops').querySelector<HTMLElement>(`[data-stop="${i}"] + .lead`)?.focus({ preventScroll: true });
            };
            row.append(lead);
          }
          this.far.push({ i, e });
        }
        box.append(head);
        if (from === WAYS_AT && this.realm!.places === EVERY_PLACE) box.append(Object.assign(document.createElement('p'), { textContent: `All ${WAYMARKS.length} places found.` }));
        if (list.childElementCount) box.append(list);
        if (unfound.childElementCount) {
          // the ones only heard of, folded away
          const fold = document.createElement('details'),
            says = document.createElement('summary');
          says.append(`Places found: ${howMany(this.realm!.places)} of ${WAYMARKS.length}`, Object.assign(document.createElement('kbd'), { className: 'keys-only', textContent: this.hooks.key('KeyF') }));
          fold.open = unfolded;
          fold.append(says, unfound);
          box.append(fold);
        }
      }
      if (!know.some((i) => i < WAYS_AT)) box.appendChild(document.createElement('p')).textContent = 'Light a hill or walk into a city, and you can travel back to it from here.';
    }
    for (const { i, e } of this.far) {
      const s = this.stop(i),
        d = apart(s.x, s.z, this.me!.x, this.me!.z);
      this.put(e, i >= PLACES && this.figures[i - PLACES]?.down ? 'down' : d < 25 ? 'here' : d < 995 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`);
      e.parentElement!.classList.toggle('at', i === this.pick || i === this.hover);
    }
  }
  /** Everything under way that the arrow could lead to. */
  private jobs(): { lead: number; name: string; does: string }[] {
    const b = this.journey!.beat;
    this.leads(); // (fills `asked`)
    return [
      ...(b ? [{ lead: STORY, name: 'Your story', does: b.goal }] : []),
      ...(this.track >= 0 ? [{ lead: TRACK, name: DEEDS[this.track].name, does: DO[DEEDS[this.track].kind] + '.' }] : []),
      ...this.asked.map((a) => ({ lead: a.q, name: QUESTS[a.q].name, does: a.ready ? `Go back to ${FOLK[QUESTS[a.q].who].name}.` : QUESTS[a.q].goal })),
    ];
  }
  /** The top of the list beside the map: which of them the arrow follows. */
  private todo(box: HTMLElement): void {
    const jobs = this.jobs();
    if (!jobs.length) return;
    const list = document.createElement('ul'),
      now = this.leads();
    box.append(Object.assign(document.createElement('h3'), { textContent: 'To do: the arrow follows the one you pick' }), list);
    for (const j of jobs) {
      const b = document.createElement('button');
      b.className = 'job';
      b.setAttribute('aria-pressed', String(j.lead === now));
      b.append(Object.assign(document.createElement('strong'), { textContent: j.name }), Object.assign(document.createElement('small'), { textContent: this.worded(j.does) }));
      b.onclick = () => {
        this.lead = j.lead;
        this.save();
        this.mapT = 0;
        this.text('world-tip', `The arrow now leads to: ${j.name}.`);
      };
      list.appendChild(document.createElement('li')).append(b);
    }
  }
  /** The towns the story has come to: six missions each, and the power they give. */
  private tale(box: HTMLElement): void {
    const r = this.realm!,
      now = BEATS[r.beat]?.mission ?? MISSIONS.length,
      list = document.createElement('ol'),
      put = (tag: string, text: string, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
    list.className = 'tale';
    for (let t = Math.min(TOWNS.length - 1, Math.floor(now / PER_TOWN)); t >= 0; t--) {
      const li = document.createElement('li'),
        { main, side } = r.done(t),
        here = Math.floor(now / PER_TOWN) === t,
        pips = put('span', '', 'pips');
      for (let i = 0; i < PER_TOWN; i++) pips.append(put('i', '', `${i % 2 ? 'side' : 'main'}${t * PER_TOWN + i < now ? ' done' : t * PER_TOWN + i === now ? ' now' : ''}`));
      pips.setAttribute('role', 'img');
      pips.setAttribute('aria-label', `${main} of 3 main missions, ${side} of 3 side missions done`);
      li.append(put('strong', townName(t)), pips);
      const g = GIFTS[TOWN_GIFT + t];
      li.append(put('p', main === 3 ? `${g.name}. Strength ${side} of 3.` : `Power still to win: ${g.name}.`));
      if (here) {
        const six = document.createElement('ul');
        for (let i = t * PER_TOWN; i <= Math.min(now, t * PER_TOWN + 5); i++) six.append(put('li', `${MISSIONS[i].side ? 'Side' : 'Main'}: ${MISSIONS[i].name}`, i < now ? 'done' : 'now'));
        li.append(six);
      }
      list.append(li);
    }
    box.append(put('h3', 'The story'), list);
    const next = Math.floor(now / PER_TOWN) + 1;
    if (next < TOWNS.length) box.append(put('p', `${TOWNS.length - next} ${TOWNS.length - next > 1 ? 'towns are' : 'town is'} still under the mist. Six missions here bring back the next.`));
  }
  /** Something in the list is looked at: ring it on the map, and bring it into view. */
  private seek(i: number): void {
    const s = this.stop(i),
      box = el('world-chart').getBoundingClientRect(),
      k = this.scale(box);
    this.pick = i;
    this.mapT = 0;
    if (Math.abs(gap(this.pane.x, s.x)) * k > box.width / 2 - 30 || Math.abs(gap(this.pane.z, s.z)) * k > box.height / 2 - 30) this.gaze(s.x, s.z);
  }
  /** The shape and colour that stand for a stop. */
  private sign(i: number): [Mark, string, string?] {
    return i >= PLACES ? ['disc', PLAYER_COLORS[i - PLACES], this.stop(i).name] : i < 12 ? ['gem', '#ffc65c'] : i < 12 + TOWNS.length ? ['home', '#fff6df'] : i < TALES_AT ? ['star', '#ffe2a0'] : i < WAYS_AT ? ['hoof', '#d9b8ff'] : this.realm!.places & (1 << (i - WAYS_AT)) ? ['lantern', '#ffb8a0'] : ['post', '#8fa0b0'];
  }
  private mark(shape: Mark, hue: string, name = ''): HTMLCanvasElement {
    const c = document.createElement('canvas'),
      g = c.getContext('2d')!;
    c.width = c.height = 44;
    trace(g, shape, 22, 22, name ? 18 : 11);
    g.fillStyle = hue;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#08131f';
    g.stroke();
    if (name) this.initial(g, name, 22, 22, 24);
    return c;
  }
  private initial(g: CanvasRenderingContext2D, name: string, x: number, y: number, tall: number): void {
    g.font = `700 ${tall}px ${(this.type ||= getComputedStyle(el('world-chart')).fontFamily)}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#08131f';
    g.fillText([...name][0]?.toUpperCase() ?? '', x, y + tall * 0.06);
  }
  /** What each shape on the map is. Drawn once, by the same hand as the map. */
  private legend(): void {
    const box = el('world-legend');
    if (box.childElementCount) return;
    for (const [mark, hue, says] of LEGEND) {
      const row = document.createElement('li');
      row.append(this.mark(mark, hue), says);
      box.append(row);
    }
  }
  private hover = -1;
  private chart(): void {
    const c = el('world-chart') as HTMLCanvasElement,
      // drawn at the size it is shown, in the screen's own pixels: `u` of them to one of the page
      u = Math.min(2, devicePixelRatio || 1),
      wide = Math.round(this.charted.wide * u) || 200,
      high = Math.round(this.charted.high * u) || 200,
      me = this.me!,
      // out of the body, the map goes with the light
      at = this.gifts!.spirit ?? me,
      r = this.realm!;
    if (c.width !== wide || c.height !== high) (c.width = wide), (c.height = high);
    const g = c.getContext('2d')!,
      // the small one follows you, 170 m across, and wider the faster you go; the big one is everything
      k = this.big ? this.scale({ width: wide, height: high }) : wide / this.widen(me.pillion ? (this.figures.find((f) => f === me.pillion)?.speed ?? 0) : me.speed),
      ox = this.big ? this.pane.x : at.x,
      oz = this.big ? this.pane.z : at.z,
      // (everything stands where it is nearest to the middle: the world goes on past its own seam)
      X = (x: number) => wide / 2 + gap(ox, x) * k,
      Z = (z: number) => high / 2 + gap(oz, z) * k,
      [west, east] = turns(ox, wide / 2 / k),
      [north, south] = turns(oz, high / 2 / k),
      lay = (paper: HTMLCanvasElement, span: number) => {
        for (let i = west; i <= east; i++) for (let j = north; j <= south; j++) {
          // (whole pixels, so that no line shows where two sheets meet)
          const x = Math.round(wide / 2 + (i * SPAN - span / 2 - ox) * k),
            z = Math.round(high / 2 + (j * SPAN - span / 2 - oz) * k);
          g.drawImage(paper, x, z, Math.round(wide / 2 + (i * SPAN + span / 2 - ox) * k) - x, Math.round(high / 2 + (j * SPAN + span / 2 - oz) * k) - z);
        }
      },
      // seen from far off, or at speed, only what one steers by
      sparse = this.big ? this.pane.zoom < 0.55 : this.across > 420,
      edge = wide / 2 - 9 * u,
      names: Label[] = [],
      marks: { x: number; y: number; r: number }[] = [],
      tall = (document.body.classList.contains('large-text') ? 17 : 14) * u,
      font = `600 ${tall}px ${(this.type ||= getComputedStyle(c).fontFamily)}`,
      // the small map is round
      round = () => {
        g.beginPath();
        if (this.big) g.rect(0, 0, wide, high);
        else g.arc(wide / 2, high / 2, wide / 2 - 1, 0, 7);
        g.clip();
      };
    if (this.big) this.stops();
    g.font = font;
    g.clearRect(0, 0, wide, high);
    g.save();
    round();
    g.fillStyle = '#3f7c95'; // (the painted sea)
    g.fillRect(0, 0, wide, high);
    const { rough, home, world, close } = this.sheets;
    g.imageSmoothingQuality = 'medium';
    for (const s of [world?.done ? null : rough, world, home, this.big && this.pane.zoom > 0.7 ? close : null]) if (s) lay(s.canvas, s.span);
    this.lanes(g, ox, oz, wide, high, k, u);
    const [start] = this.startOf;
    if (start && !this.view?.circuit?.active) {
      // (where the race I know begins)
      g.beginPath();
      g.arc(X(start.x), Z(start.z), 4 * u, 0, Math.PI * 2);
      g.fillStyle = '#fff6df';
      g.fill();
      g.strokeStyle = '#112738';
      g.lineWidth = 2 * u;
      g.setLineDash([2 * u, 2 * u]);
      g.stroke();
      g.setLineDash([]);
    }
    if (this.view?.circuit?.active) {
      const run = this.view.circuit, end = run.target;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      const line = run.line, lx = X(line[0].x), lz = Z(line[0].z);
      for (const p of line) g.lineTo(lx + (p.x - line[0].x) * k, lz + (p.z - line[0].z) * k);
      g.strokeStyle = '#112738';
      g.lineWidth = 4 * u;
      g.stroke();
      g.strokeStyle = '#6ed7db';
      g.lineWidth = 2 * u;
      g.stroke();
      g.beginPath();
      if (run.next) {
        for (let i = (run.next - 1) * SPLINES; i <= run.next * SPLINES; i++) g.lineTo(lx + (line[i].x - line[0].x) * k, lz + (line[i].z - line[0].z) * k);
      } else {
        g.moveTo(X(me.x), Z(me.z));
        g.lineTo(X(end.x), Z(end.z));
      }
      g.strokeStyle = '#ffcb52';
      g.lineWidth = 3 * u;
      g.stroke();
      g.beginPath();
      g.arc(X(end.x), Z(end.z), 3.8 * u, 0, Math.PI * 2);
      g.fillStyle = '#ffe090';
      g.fill();
      g.strokeStyle = '#112738';
      g.lineWidth = 1.6 * u;
      g.stroke();
    }
    g.restore();
    this.fogMap(g, lay, round);
    const over = r.beat >= BEATS.length;
    if ((r.veiled && !r.lost(7)) || over) {
      // the place the crayon slides off; and, once all is told, the next one
      const hole = over ? TOWNS[0] : MIST,
        x = X(hole.x),
        z = Z(hole.z),
        rad = (hole.r + 14) * k,
        blot = g.createRadialGradient(x, z, rad * 0.62, x, z, rad);
      blot.addColorStop(0, '#efe6d2');
      blot.addColorStop(1, '#efe6d200');
      g.save();
      round();
      g.fillStyle = blot;
      g.fillRect(x - rad, z - rad, rad * 2, rad * 2);
      g.restore();
    }
    const dot = (x: number, z: number, hue: string, rad: number, label = '', stay = false, mark: Mark = 'disc', rank = 3) => {
      if (sparse && !label && mark !== 'gem' && mark !== 'home' && mark !== 'star') return null;
      rad *= sparse && !stay ? 0.7 * u : u;
      const put = (px: number, pz: number) => {
        trace(g, mark, px, pz, rad);
        g.fillStyle = hue;
        g.fill();
        g.lineWidth = 1.5 * u;
        g.strokeStyle = '#08131f';
        g.stroke();
        if (this.big) marks.push({ x: px, y: pz, r: rad });
        // (creatures, rank 7, say their names only from close by, or when pointed at)
        if (label && this.big && (rank !== 7 || this.pane.zoom >= 1.5)) names.push({ text: label, x: px, y: pz, gap: rad + 4 * u, wide: g.measureText(label).width, rank });
      };
      // past the edge of a round map, or of a square one
      const to = this.big ? rim(X(x) - wide / 2, Z(z) - high / 2, wide / 2 - 16 * u, high / 2 - 16 * u) : rim(X(x) - wide / 2, Z(z) - high / 2, edge);
      // (a view wider than the world shows some of the land twice: a place is then marked on both)
      if (sparse && this.big) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const px = X(x) + i * SPAN * k,
          pz = Z(z) + j * SPAN * k;
        if ((!i && !j) || Math.abs(px - wide / 2) > wide / 2 - 16 * u || Math.abs(pz - high / 2) > high / 2 - 16 * u) continue;
        put(px, pz);
      }
      if (to.out && !stay) return null;
      const px = to.x + wide / 2,
        pz = to.y + high / 2;
      put(px, pz);
      return { x: px, y: pz };
    };
    const asked = (i: number, or: number) => (i === this.pick || i === this.hover ? 0 : or);
    for (let d = 0; d < 12; d++) {
      const s = ASCENT_SITES[d];
      if (r.lost(COUNTRY_OF_CLIMB[d])) continue;
      dot(s.x, s.z, r.lit(d) ? '#ffc65c' : r.open(d) ? '#6fdcff' : '#5a6474', this.big ? 10 : 5, r.open(d) || Math.hypot(s.x - me.x, s.z - me.z) < 130 ? LORE[d].name : '', r.open(d) && !r.lit(d), 'gem', asked(d, r.open(d) ? 2 : 5));
    }
    TOWNS.forEach((s, t) => (t < 7 || !r.veiled) && !r.lost(t) && dot(s.x, s.z, r.visited(t) ? '#fff6df' : '#8a8f98', this.big ? 9 : 5, r.visited(t) || Math.hypot(s.x - me.x, s.z - me.z) < 160 ? s.name.split(',')[0] : '', false, 'home', asked(12 + t, r.visited(t) ? 3 : 4)));
    FABLED.forEach((f, i) => !r.hidden(f.x, f.z) && (this.beasts.met[i] || Math.hypot(f.x - me.x, f.z - me.z) < 110) && dot(f.x, f.z, this.beasts.met[i] ? '#d9b8ff' : '#a8a0b4', this.big ? 7 : 4, this.beasts.met[i] ? f.name.replace(/^The /, '') : '', false, 'hoof', asked(TALES_AT + i, 7)));
    if (!r.hidden(ISLET.x, ISLET.z) && (this.islet!.found || Math.hypot(ISLET.x - me.x, ISLET.z - me.z) < 130)) dot(ISLET.x, ISLET.z, this.islet!.found ? '#ffe2a0' : '#a8b4c0', this.big ? 7 : 4, ISLET.name.split(',')[0], false, 'star', asked(SKY, 6));
    WONDERS.forEach((w, i) => !r.hidden(w.x, w.z) && (r.shines(i) || Math.hypot(w.x - me.x, w.z - me.z) < 130) && dot(w.x, w.z, r.shines(i) ? '#ffe2a0' : '#a8b4c0', this.big ? 7 : 4, w.name, false, 'star', asked(12 + TOWNS.length + i, 6)));
    // places pointed at, in the colour of whoever points
    for (const p of this.beams) {
      const to = this.big ? { x: X(p.x), y: Z(p.z) } : rim(X(p.x) - wide / 2, Z(p.z) - high / 2, edge);
      g.beginPath();
      g.arc(to.x + (this.big ? 0 : wide / 2), to.y + (this.big ? 0 : high / 2), (this.big ? 12 : 7) * u, 0, 7);
      g.lineWidth = 2.5 * u;
      g.strokeStyle = `#${p.hue.toString(16).padStart(6, '0')}`;
      g.stroke();
    }
    const b = this.journey!.beat;
    if (b) {
      // the story's next step, in white
      const p = this.journey!.mark ?? TOWNS[CHAPTERS[b.chapter].town];
      dot(p.x, p.z, '#ffffff', this.big ? 7 : 5, 'Your story', true, 'disc', 1);
      g.beginPath();
      if (this.big) g.arc(X(p.x), Z(p.z), 14 * u, 0, 7);
      g.lineWidth = 2 * u;
      g.strokeStyle = '#ffffff';
      g.stroke();
    }
    if (this.big && this.pick >= 0) {
      const s = this.stop(this.pick);
      g.beginPath();
      g.arc(X(s.x), Z(s.z), 18 * u, 0, 7);
      g.lineWidth = 3 * u;
      g.strokeStyle = '#fff6df';
      g.stroke();
    }
    QUESTS.forEach((q, n) => {
      const stage = r.questStage(n);
      if ((stage === 0 && r.asks(n)) || stage === 2) dot(FOLK[q.who].x, FOLK[q.who].z, stage ? '#8aff9a' : '#ffe08a', this.big ? 7 : 4, stage ? `Return: ${q.name}` : '', stage === 2, 'disc', 1);
      if (stage === 1 && !q.hidden && r.questLeft(n) > 0) q.spots.forEach((p, i) => !r.found(n, i) && dot(p.x, p.z, '#ff9a5a', this.big ? 6 : 4, '', true));
    });
    CAMPS.forEach((c, i) => !r.camps.cleared(i) && !r.hidden(c.x, c.z) && dot(c.x, c.z, '#ff5a4a', this.big ? 7 : 5, '', false, 'tent'));
    DEEDS.forEach((d, i) => !r.deedDone(i) && (i === r.deed || r.begins(i)) && (i === this.track || i === r.deed || this.big) && dot(d.x, d.z, i === this.track || i === r.deed ? '#ffffff' : '#c89aff', this.big ? (i === this.track ? 9 : 4) : 6, i === this.track || i === r.deed ? d.name : '', i === this.track || i === r.deed, 'spike', 1));
    if (r.deed >= 0) DEEDS[r.deed].spots.forEach((s, i) => !r.hasPiece(i) && DEEDS[r.deed].kind !== 'relics' && dot(s.x, s.z, i === this.deed!.next() ? '#ffffff' : '#c89aff', this.big ? 5 : 4));
    WYRMS.forEach((w, i) => !r.ally(i) && !r.hidden(w.x, w.z) && (this.big || Math.hypot(w.x - me.x, w.z - me.z) < 130) && dot(w.x, w.z, '#ff5a4a', this.big ? 9 : 6, w.short, false, 'wyrm', 2));
    STALLS.forEach((t) => (!this.big || r.visited(t.town) || !t.town) && !r.hidden(t.x, t.z) && dot(t.x, t.z, '#8fd0a0', this.big ? 5 : 5, '', false, 'stall'));
    r.ramps.forEach((p) => !r.hidden(p.x, p.z) && (this.big || Math.hypot(p.x - me.x, p.z - me.z) < 130) && dot(p.x, p.z, '#8ff0ff', this.big ? 7 : 5, '', !!this.eras!.era && !this.big, 'star', 4));
    if (!this.big) for (const b of r.quarry.beasts) r.quarry.alive(b) && !r.hidden(b.x, b.z) && dot(b.x, b.z, '#d98a72', 3.6, '', false, 'hoof');
    // (one that is nowhere is kept far outside the world)
    me.steeds.forEach((s) => Math.abs(s.x) < SPAN * 1.5 && !r.hidden(wrap(s.x), wrap(s.z)) && dot(s.x, s.z, '#c89a68', this.big ? 5 : 3, '', false, 'hoof'));
    this.figures.forEach((f, i) => f?.spirit && i !== this.slot && dot(f.spirit.x, f.spirit.z, '#ffffff', this.big ? 6 : 4));
    WAYMARKS.forEach((w, i) => {
      const [shape, hue] = this.sign(WAYS_AT + i);
      dot(w.x, w.z, hue, this.big ? 7 : 5, w.name, false, shape, asked(WAYS_AT + i, 3));
    });
    // (only a country whose middle is in view: else its name would stand at the edge, over other land)
    if (this.big) for (const c of OUTLANDS) if (Math.abs(X(c.x) - wide / 2) < wide / 2) names.push({ text: c.name, x: X(c.x), y: Z(c.z), gap: 0, wide: g.measureText(c.name).width, rank: 8 });
    if (this.flag) dot(this.flag.x, this.flag.z, '#ff9ad5', this.big ? 9 : 6, 'Your marker', true, 'flag', 1);
    this.signs.forEach((s, i) => i !== this.slot && this.figures[i] && s[0] && dot(s[1], s[2], PLAYER_COLORS[i], this.big ? 9 : 6, `${this.hooks.name(i)}’s marker`, true, 'flag', 1));
    // friends last, over everything, and at the edge when they are past it
    this.figures.forEach((f, i) => {
      if (!f || i === this.slot || this.secret(i)) return;
      const name = this.hooks.name(i),
        it = this.tag.plays(i) && this.tag.it === i,
        rad = (this.big ? 11 : 8) * u,
        // (room at the edge for the arrow, and for the burst behind whoever is it)
        off = rad * 1.8 + 2 * u,
        to = this.big ? rim(X(f.x) - wide / 2, Z(f.z) - high / 2, wide / 2 - off, high / 2 - off) : rim(X(f.x) - wide / 2, Z(f.z) - high / 2, wide / 2 - off),
        x = to.x + wide / 2,
        z = to.y + high / 2;
      g.strokeStyle = '#08131f';
      g.lineWidth = 1.5 * u;
      if (it) this.burst(g, x, z, rad);
      if (to.out) {
        // which way they are, the short way round
        g.save();
        g.translate(x, z);
        g.rotate(to.turn);
        g.beginPath();
        g.moveTo(-rad * 0.85, -rad * 0.6);
        g.lineTo(0, -rad * 1.8);
        g.lineTo(rad * 0.85, -rad * 0.6);
        g.fillStyle = PLAYER_COLORS[i];
        g.fill();
        g.stroke();
        g.restore();
      }
      trace(g, 'disc', x, z, rad);
      if (this.big) marks.push({ x, y: z, r: rad });
      g.fillStyle = PLAYER_COLORS[i];
      g.fill();
      g.stroke();
      if (this.big) names.push({ text: it ? `${name} is it` : name, x, y: z, gap: off, wide: g.measureText(it ? `${name} is it` : name).width, rank: 0 });
      this.initial(g, name, x, z, (this.big ? 14 : 11) * u);
      g.font = font;
    });
    if (at !== me) dot(me.x, me.z, PLAYER_COLORS[this.slot] ?? '#fff', this.big ? 8 : 5, 'Your body', true, 'disc', 1);
    const mine = this.big ? rim(X(at.x) - wide / 2, Z(at.z) - high / 2, wide / 2 - 16 * u, high / 2 - 16 * u) : { x: 0, y: 0 };
    if (this.big) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 4 * u;
      g.strokeStyle = '#08131fe0';
      g.fillStyle = '#fff6df';
      for (const n of placeLabels(names, tall * 1.15, wide, marks, { x: mine.x + wide / 2, y: mine.y + high / 2, r: 12 * u })) {
        g.strokeText(n.text, n.x, n.y);
        // (the name of a country, not of a place to go to)
        g.fillStyle = OUTLANDS.some((c) => c.name === n.text) ? '#c9d6c4' : '#fff6df';
        g.fillText(n.text, n.x, n.y);
      }
    }
    // you, pointing where you look
    if (this.tag.plays(this.slot) && this.tag.it === this.slot) this.burst(g, mine.x + wide / 2, mine.y + high / 2, (this.big ? 11 : 8) * u);
    g.save();
    g.translate(mine.x + wide / 2, mine.y + high / 2);
    g.rotate(-this.view!.yaw);
    g.beginPath();
    const s = (this.big ? 12 : 7) * u;
    g.moveTo(0, -s);
    g.lineTo(s * 0.7, s * 0.8);
    g.lineTo(0, s * 0.35);
    g.lineTo(-s * 0.7, s * 0.8);
    g.fillStyle = PLAYER_COLORS[this.slot] ?? '#fff';
    g.fill();
    g.strokeStyle = '#08131f';
    g.stroke();
    g.restore();
  }
  /** The highways, as lines: sharp however close they are looked at, and never thinner than can be seen. */
  private lanes(g: CanvasRenderingContext2D, ox: number, oz: number, wide: number, high: number, k: number, u: number): void {
    if (!this.roads) {
      this.roads = new Path2D();
      for (const h of HIGHWAYS) h.points.forEach(([x, z], i) => (i ? this.roads!.lineTo(x, z) : this.roads!.moveTo(x, z)));
    }
    // (they swing a little way over the seam: the next world's are looked for that much sooner)
    const [west, east] = turns(ox, wide / 2 / k + 150),
      [north, south] = turns(oz, high / 2 / k + 150);
    g.save();
    g.lineJoin = g.lineCap = 'round';
    for (const [hue, more] of [['#2a2219b0', 2.4], ['#f2dfae', 0]] as const) {
      g.strokeStyle = hue;
      g.lineWidth = Math.max(HIGHWAY_HALF * 2, (1.8 * u) / k) + (more * u) / k;
      for (let i = west; i <= east; i++) for (let j = north; j <= south; j++) {
        g.save();
        g.translate(wide / 2 + (i * SPAN - ox) * k, high / 2 + (j * SPAN - oz) * k);
        g.scale(k, k);
        g.stroke(this.roads);
        g.restore();
      }
    }
    g.restore();
  }
  private roads?: Path2D;
  /** What stands behind whoever is it. */
  private burst(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    trace(g, 'burst', x, y, r);
    g.fillStyle = '#ff6a4a';
    g.fill();
    g.lineWidth = 1.5 * devicePixelRatio;
    g.strokeStyle = '#08131f';
    g.stroke();
  }
  /** Metres across the small map, and whether that is changing. */
  private across = 170;
  private widening = false;
  private widen(speed: number): number {
    const to = lens(speed);
    this.widening = !this.big && Math.abs(to / this.across - 1) > 0.02;
    return (this.across = this.widening ? this.across * (to / this.across) ** 0.12 : to);
  }
  private veil: { key: string; sheet: HTMLCanvasElement } | null = null;
  /** The bare paper over every country the mist still has. */
  private fogMap(g: CanvasRenderingContext2D, lay: (paper: HTMLCanvasElement, span: number) => void, round: () => void): void {
    const r = this.realm!,
      key = TOWNS.map((_, t) => +r.lost(t)).join('');
    if (!key.includes('1')) return;
    if (this.veil?.key !== key) {
      const n = 420,
        sheet = this.veil?.sheet ?? document.createElement('canvas'),
        c = sheet.getContext('2d')!;
      sheet.width = sheet.height = n;
      const paint = c.createImageData(n, n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const px = ((i + 0.5) / n - 0.5) * mapSpan,
          pz = ((j + 0.5) / n - 0.5) * mapSpan,
          at = (j * n + i) * 4;
        // (it stops in the sea: the outland was never under it)
        if (Math.hypot(px, pz) > coast(px, pz) + 12 || !r.hidden(px, pz)) continue;
        // (paper, with the grain of a crayon that slides off it)
        const v = ((i * 7 + j * 13) % 5) * 2;
        paint.data.set([236 - v, 227 - v, 208 - v, 255], at);
      }
      c.putImageData(paint, 0, 0);
      this.veil = { key, sheet };
    }
    g.save();
    round();
    g.imageSmoothingEnabled = true;
    lay(this.veil.sheet, mapSpan);
    g.restore();
  }
  /** Pointing at a place says its name. */
  private hovered(e: MouseEvent): void {
    const i = this.under(e);
    if (i === this.hover) return;
    this.hover = i;
    el('world-chart').classList.toggle('on-stop', i >= 0 && this.stop(i).known);
    this.mapT = 0;
  }
  private type = '';
  /** The friend or place on the big map under the pointer, or −1. */
  private under(e: MouseEvent): number {
    if (!this.big || !this.realm) return -1;
    const k = this.scale(el('world-chart').getBoundingClientRect()),
      { x, z } = this.over(e);
    let best = -1,
      least = 22; // (pixels: a thumb's width across)
    for (let i = 0; i < PLACES + 3; i++) {
      if ((i < PLACES && this.realm.hidden(this.stop(i).x, this.stop(i).z)) || (i === 19 && this.realm.veiled) || (i >= PLACES && !this.stop(i).known)) continue;
      const s = this.stop(i),
        // a friend stands on top of the place they are in
        d = apart(s.x, s.z, x, z) * k - (i >= PLACES ? 8 : 0);
      if (d < least) (least = d), (best = i);
    }
    return best;
  }
  /** Where one can travel: 0–11 the ascents, then the towns, the wonders, and the friends by slot. */
  private stop(i: number): { x: number; z: number; name: string; known: boolean } {
    if (i >= PLACES) {
      const f = i - PLACES === this.slot ? null : this.figures[i - PLACES];
      return { x: f?.x ?? 0, z: f?.z ?? 0, name: f ? this.hooks.name(i - PLACES) : '', known: !!f };
    }
    const f = FABLED[i - TALES_AT],
      way = WAYMARKS[i - WAYS_AT];
    if (way) return { x: way.x, z: way.z, name: way.name, known: true };
    if (f) return { x: f.x, z: f.z, name: f.name, known: this.beasts.met[i - TALES_AT] && !this.realm!.hidden(f.x, f.z) };
    if (i === SKY) return { x: ISLET.x, z: ISLET.z, name: ISLET.name.split(',')[0], known: this.islet!.found && !this.realm!.hidden(ISLET.x, ISLET.z) };
    const t = TOWNS[i - 12],
      w = WONDERS[i - 12 - TOWNS.length];
    if (w) return { x: w.x, z: w.z, name: w.name, known: this.realm!.shines(i - 12 - TOWNS.length) && !this.realm!.hidden(w.x, w.z) };
    return t ? { x: t.x, z: t.z, name: t.name.split(',')[0], known: this.realm!.visited(i - 12) && !this.realm!.lost(i - 12) } : { ...ASCENT_SITES[i], name: LORE[i].name, known: this.realm!.lit(i) && !this.realm!.lost(COUNTRY_OF_CLIMB[i]) };
  }
  /** Without a mouse: the arrows go to the nearest known place that way, jump travels to it. */
  private choose(jp: Set<string>): void {
    const dx = +(jp.has('KeyD') || jp.has('ArrowRight')) - +(jp.has('KeyA') || jp.has('ArrowLeft')),
      dz = +(jp.has('KeyS') || jp.has('ArrowDown')) - +(jp.has('KeyW') || jp.has('ArrowUp')),
      lit = Array.from({ length: PLACES + 3 }, (_, i) => i).filter((i) => this.stop(i).known);
    const n = dx || dz ? towards(lit.map((i) => this.stop(i)), this.pick < 0 ? this.me! : this.stop(this.pick), dx, dz) : -1;
    if (n >= 0) {
      this.seek(lit[n]);
      this.text('world-tip', `Travel to ${this.stop(this.pick).name}? Space goes. E sets a marker there.`);
    }
    const on = document.activeElement?.closest('.job, .lead, summary');
    if (on && (jp.has('Space') || jp.has('Enter'))) return (on as HTMLElement).click();
    const fold = jp.has('KeyF') && el('world-stops').querySelector('details');
    if (fold) {
      fold.open = !fold.open;
      fold.scrollIntoView({ block: fold.open ? 'start' : 'nearest' });
    }
    if (jp.has('KeyE') && this.pick >= WAYS_AT && this.pick < PLACES) return this.leadTo(this.pick - WAYS_AT);
    if (jp.has('KeyE')) return this.plant(this.pick >= 0 ? this.stop(this.pick) : { x: this.pane.x, z: this.pane.z });
    if (this.pick >= 0 && (jp.has('Space') || jp.has('Enter'))) this.travelTo(this.pick);
  }
  private travelTo(d: number): void {
    const to = this.stop(d),
      beside = d >= PLACES ? this.stood[d - PLACES] : null;
    if (this.fight!.down) return this.text('world-tip', 'You cannot travel while you are down.');
    if (this.tag.road && this.tag.plays(this.slot)) return this.text('world-tip', 'No travelling in a game on the open road. Stop playing first, from the quick messages (Y).');
    if (this.counting) return this.text('world-tip', 'You are it: count first.');
    // (else one press on the map would be the whole chase)
    if (this.hide.plays(this.slot)) return this.text('world-tip', 'No travelling while you play hide and seek. Stop playing first, from the quick messages (Y).');
    if (d >= PLACES && this.tag.plays(this.slot) && this.tag.plays(d - PLACES)) return this.text('world-tip', 'Not straight to a friend while you play tag. Travel to a place near them.');
    const hurry = this.hurry();
    if (!beside && hurry >= 0) return this.text('world-tip', `“${QUESTS[hurry].name}” is a race: go there yourself. The motorbike is quick.`);
    if (d >= PLACES && !beside) return this.text('world-tip', 'There is no firm ground by your friend yet. Try again in a moment.');
    if (!to.known) return this.text('world-tip', d < PLACES && this.realm!.hidden(to.x, to.z) ? 'The mist still has that place.' : d < 12 ? `${to.name} must be lit before you can travel there.` : `Go to ${to.name} once, and you can travel there afterwards.`);
    if (beside) {
      const me = this.me!;
      if (me.mode === 'ride') me.dismount();
      // next to them where there is room, else right where they stand
      const side = [1.5, -1.5].map((d) => ({ x: beside.x + d, z: beside.z })).find((p) => Math.abs(ground(p.x, p.z) - beside.y) < 0.4 && !this.realm!.near(p.x, p.z).some((s) => s.y1 > beside.y + 0.3 && s.y0 < beside.y + 1.8 && Math.hypot(s.x - p.x, s.z - p.z) < Math.max(s.hx, s.hz, s.r) + 0.5));
      me.put(wrap(side?.x ?? beside.x), side ? ground(side.x, side.z) : beside.y, wrap(side?.z ?? beside.z));
      me.layer = beside.layer;
      this.view!.snap(me.face);
    } else if (d < 12) {
      this.goTo(d);
      this.face(d);
    } else if (d === SKY) {
      if (this.me!.mode === 'ride') this.me!.dismount();
      this.me!.put(ISLET.x + LANDING.x, ISLET.y, ISLET.z + LANDING.z);
      this.view!.snap(Math.PI);
    } else if (d >= WAYS_AT) {
      // on level ground by the highway, looking at what stands there
      const me = this.me!,
        at = this.wayside(to);
      if (me.mode === 'ride') me.dismount();
      me.put(at.x, ground(at.x, at.z), at.z);
      me.face = Math.atan2(gap(at.x, to.x), gap(at.z, to.z));
      this.view!.snap(me.face);
    } else {
      const at = d < 12 + TOWNS.length ? arrival(d - 12) : { x: to.x, z: to.z + (d >= TALES_AT ? 9 : 18) };
      if (this.me!.mode === 'ride') this.me!.dismount();
      this.me!.put(at.x, ground(at.x, at.z), at.z);
      this.view!.snap(Math.PI);
    }
    this.bigMap(false);
    this.view!.warp = 1;
    this.audio.playWhoosh();
  }
}
