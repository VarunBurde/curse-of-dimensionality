import type { WebGLRenderer } from 'three';
import type { AudioHooks, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { getBrowserStorage } from '../core/ProgressStore';
import { ROADS } from '../core/roads/Atlas';
import { ARMS, BREATH, CURL, Expedition, MAX_HP, REACH, ROOMS, SPELL_GROUP, WAVES, idleExp, type ExpOrders } from '../core/expedition/Expedition';
import { WORLDS, actOf, axisName, roomPlan, worldFor } from '../core/expedition/Worlds';
import { LOW_HEALTH, PROLOGUE, SAGAS, TRY_AGAIN } from '../core/expedition/Saga';
import { TALES } from '../core/story/Tale';
import { Archipelago } from './Archipelago';
import { INTRO, PLAY, CLEAR, RETRY, StyleMeter, el } from './RoadHUD';
import { storyInto } from '../core/Campaign';
import { SwordFeel } from './SwordFeel';
import { Cutscene, results, spoken, type SceneReader } from '../ui/Cutscene';

interface Hooks {
  reader: SceneReader;
  onEnter: () => void;
  onMenu: () => void;
  /** Campaign: the expedition was the last part of this world. */
  onFinish: () => void;
  /** Part of the journey: the guardian has fallen (saved before the card is closed). */
  onVictory: () => void;
  slot: () => number;
  here: (slot: number) => boolean;
  /** Road siddhis the player has earned, and the one chosen. */
  spells: () => number[];
  /** Sādhana's hearts and breath for a solo game, or null (co-op plays the base values). */
  edge?: () => { hp: number; breath: number } | null;
  spell: { get: () => number; set: (s: number) => void };
}
const SAVE = 'cod.expeditions';
const empty = new Set<string>();
const directions = [
  ['KeyW', 'ArrowUp'],
  ['KeyD', 'ArrowRight'],
  ['KeyS', 'ArrowDown'],
  ['KeyA', 'ArrowLeft'],
];
const PUZZLE_HELP: Record<string, string> = {
  anchors: 'Puzzle · two lamps far apart. Light both at once. A friend can hold one while you run to the other; alone, a lamp stays lit for 12 s.',
  visitor: 'Puzzle · a ball from one dimension up crosses your world, so you see its slice grow and shrink. Strike it while its slice is near its widest (it glows bright).',
  seal: 'Puzzle · the seal is hidden in the extra directions. The gauges will not show it. Follow the resonance meter and watch for its slice; step into its exact centre.',
  beam: 'Puzzle · the beam fires along aim × axis. Face a direction, pick an axis with R, and strike from the midpoint so one beam reaches both sigils.',
  wind: 'Puzzle · pick a curled axis (C1–C6) with R and hold Q or E. Go all the way round without turning back: that winds the string once.',
  push: 'Puzzle · shove the bead into its socket. It rolls only at its own hidden level, so reach that level first. On a line nothing passes it, but a blow carries through it.',
  loop: 'Puzzle · walk a whole closed loop round it: in 2D round a wandering wisp (a closed curve fences it in), in 3D round a stake through the hidden axis (the loop links it). Above 3D a loop would slip. Take a blow and you drop the rope.',
  hold: 'Puzzle · the ring wanders the floor. Stay inside it (on the floor and at its hidden level) until it fills. Friends fill it faster; a doubt inside stops it. Later rings also drift along a hidden axis.',
  shards: 'Puzzle · catch the shy shards. They are spread evenly through the n-ball (in high dimensions almost all lie far out), and when you come close they slip away along a hidden axis: corner them against a wall.',
  turn: 'Puzzle · the arrow points partly into hidden directions. Stand on it: Q / E now turn it in the plane of X and your chosen axis (R). Turn it until it lies wholly in your world.',
  escort: 'Puzzle · the lantern walks home, through the hidden axes too, but only while you are near and no doubt is close. Keep up with it and clear its way.',
  champion: 'Champion · the doubt that closes this act. Beat it and its waves, and the echo is yours.',
  champion0: 'Champion · a charger. It leaps onto the spot where you stood and slams it: watch the red ring and dodge sideways at the last moment.',
  champion1: 'Champion · a caster. It keeps its distance and throws a ring of shots round the floor: slip through a gap and close in.',
  champion2: 'Champion · a shifter. Every few seconds it steps to another slice of the hidden axes: tune with T and follow it.',
  guardian: 'Guardian · three waves. Up close it slams the ground (watch the red ring); from afar it sprays shots in every n-dimensional direction.',
};

/** The name each kind of room goes by, for its title card. */
const ROOM_TITLE: Record<string, string> = {
  anchors: 'Twin Lamps', visitor: 'The Visitor from Above', seal: 'The Hidden Seal', beam: 'The Sages’ Beam',
  wind: 'The Winding Road', push: 'The Unpassing Bead', loop: 'The Closed Curve', hold: 'The Held Ground',
  shards: 'Scattered Light', turn: 'The Turning Arrow', escort: 'The Lantern Walk',
};
/** What a companion says while you play: when a room begins, halfway, and when it answers. */
const BARKS: Record<string, [string, string]> = {
  anchors: ['Two lamps, far apart. Light one and run: it burns for twelve breaths.', 'One burns. Quick, the other!'],
  visitor: ['Something from one dimension up is passing through us. Watch its slice swell, and strike at the widest.', 'Caught one! Only its middle is solid enough.'],
  seal: ['The seal hides off the floor, where the gauges cannot see. Feel for the resonance.', 'It hums louder. Close now.'],
  beam: ['The beam runs along aim × axis, a product that exists only in 3D and 7D.', 'One sigil lit. Line up the other.'],
  wind: ['This direction is curled small. Walk it all the way round and you arrive where you began.', 'Halfway round the curl. Do not turn back!'],
  push: ['Push the bead into its socket. It cannot go round anything, and neither can you.', 'Nearly home. Keep it straight.'],
  loop: ['Walk a whole loop round the stake. Here a loop truly holds. Take a blow and you drop the rope.', 'Half a loop. Close it!'],
  hold: ['Stand in the ring and hold it. A doubt inside stops the light filling.', 'Half full. Hold!'],
  shards: ['Light, scattered evenly through the ball. In this many dimensions nearly all of it lies far out.', 'Half the light gathered.'],
  turn: ['The arrow points partly where you cannot see. Stand on it; Q and E turn it, one plane at a time.', 'More of it is here than elsewhere now.'],
  escort: ['The lantern only walks while you are near and no doubt is close. Keep it company.', 'Halfway home. Clear the road ahead of it.'],
};
const SOLVED = ['It answers!', 'That is it. The room remembers.', 'Done. The echo stirs.'];
/** The old puzzle each room used to have: its saga line still fits where the puzzle is unchanged. */
const OLD: Record<number, string[]> = {
  1: ['anchors', 'visitor', 'visitor'], 2: ['anchors', 'visitor', 'visitor'], 3: ['anchors', 'seal', 'beam'], 4: ['anchors', 'seal', 'seal'],
  5: ['anchors', 'seal', 'seal'], 6: ['anchors', 'seal', 'seal'], 7: ['anchors', 'seal', 'beam'], 8: ['anchors', 'seal', 'seal'],
  9: ['anchors', 'seal', 'seal'], 10: ['anchors', 'wind', 'seal'], 11: ['anchors', 'wind', 'seal'],
};
const ROMAN = ['I', 'II', 'III'];
/** Where each room sits on the world's map: a path that climbs to the guardian. */
const MAP: [number, number][] = [[0, 3], [1, 3], [2, 3], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1], [2, 1], [1, 0]];

interface Saved {
  done: number[];
  rooms: Record<number, number>;
}

/** Runs one expedition: the host simulates, guests send their orders, and
 * every player sees the world from the slice their own hidden coordinates pick. */
export class ExpeditionRun {
  ex: Expedition | null = null;
  private view?: Archipelago;
  dim = 1;
  page = INTRO;
  campaign = false;
  private serial = 0;
  private axis = 0;
  private messages: number[][] = [[], [], []];
  private latch = { attack: 0, dodge: 0, cast: 0 };
  private last = { hp: MAX_HP, kills: 0, relics: 0, room: 0, pickups: 0, slipped: 0, wave: 0, cooldown: 0, swing: 0, solved: false, thin: 0 };
  private note = 0;
  private gauges: HTMLElement[] = [];
  private store = getBrowserStorage();
  private feel: SwordFeel;
  private style: StyleMeter;
  /** Spoken lines waiting to be shown as subtitles, and how long the current one has left. */
  private subs: string[] = [];
  private subT = 0;
  private cineT = 0;
  private room = -1;
  private beats = { half: false, low: false };
  private hearts = -1;
  private getT = 0;
  private cut: Cutscene;
  /** Build the map of this world's ten rooms. */
  private drawMap(): void {
    const ex = this.ex!,
      box = el('exp-map');
    const cells: HTMLElement[] = [];
    for (let i = 0; i < 16; i++) {
      const c = document.createElement('i');
      c.className = 'empty';
      cells.push(c);
    }
    MAP.forEach(([x, y], room) => {
      const c = cells[y * 4 + x];
      const plan = roomPlan(ex.world, room);
      c.className = room < ex.room ? 'done' : room === ex.room ? 'here' : '';
      c.textContent = plan.kind === 'guardian' ? '✹' : plan.kind === 'champion' ? '◆' : room < ex.room ? '✓' : '';
      c.title = plan.kind === 'puzzle' ? ROOM_TITLE[plan.puzzle!] : plan.kind;
    });
    box.replaceChildren(...cells);
  }
  /** A treasure fanfare: a rising arpeggio and a banner. */
  private found(name: string, what: string): void {
    el('exp-get-name').textContent = name;
    el('exp-get-what').textContent = what;
    el('exp-get').classList.add('on');
    this.getT = 2.4;
    [392, 494, 587, 784, 988].forEach((f, i) => setTimeout(() => this.audio.playPulse(f, 0.12, 'triangle'), i * 90));
  }

  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks
  ) {
    this.cut = new Cutscene(el('exp-slate'), hooks.reader);
    this.style = new StyleMeter('expedition');
    this.feel = new SwordFeel('exp-pops', audio, (line, time) => this.say(line, time));
    el('exp-menu').onclick = el('exp-pause').onclick = hooks.onMenu;
    el('exp-play').onclick = () => this.advance();
    el('exp-skip').onclick = () => {
      if (this.slot) return;
      if (this.campaign) hooks.onFinish();
      else hooks.onMenu();
    };
    for (const b of document.querySelectorAll<HTMLButtonElement>('#expedition [data-press]')) {
      const code = b.dataset.press!;
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        input.press(code);
      };
      b.onlostpointercapture = () => input.release(code);
      b.oncontextmenu = (e) => e.preventDefault();
    }
  }

  // ── progress ───────────────────────────────────────────────────────────
  private read(): Saved {
    try {
      const v = JSON.parse(this.store?.getItem(SAVE) ?? '{}') as Partial<Saved>;
      return { done: Array.isArray(v.done) ? v.done.filter(Number.isInteger) : [], rooms: v.rooms && typeof v.rooms === 'object' ? v.rooms : {} };
    } catch {
      return { done: [], rooms: {} };
    }
  }
  private write(s: Saved): void {
    try {
      this.store?.setItem(SAVE, JSON.stringify(s));
    } catch {
      /* private mode: progress lasts the session */
    }
  }
  done(dim: number): boolean {
    return this.read().done.includes(dim);
  }

  open(dim: number, campaign: boolean, serial = Date.now(), room?: number): void {
    this.hooks.onEnter();
    this.view?.dispose();
    this.dim = Math.max(1, Math.min(11, dim));
    this.campaign = campaign;
    this.serial = serial;
    this.axis = 0;
    this.messages = [[], [], []];
    const start = room ?? (this.slot ? 0 : Math.max(0, Math.min(ROOMS - 1, Number(this.read().rooms[this.dim]) || 0)));
    const e = this.hooks.edge?.();
    this.ex = new Expedition(this.dim, start, serial % 100000, e?.hp, e?.breath);
    this.feel.reset();
    this.room = -1;
    this.subs = [];
    this.hearts = -1;
    Object.assign(this.last, { hp: this.ex.maxHp, kills: 0, relics: start, room: start, pickups: 0, slipped: 0, wave: 0, cooldown: 0, swing: 0, solved: false, thin: 0 });
    this.stage();
    this.remember();
    this.buildGauges();
    document.body.classList.add('on-road');
    el('expedition').classList.remove('hidden');
    this.show(INTRO);
  }

  /** Build the arena for the current act: the floor widens act by act and the camera follows you. */
  private stage(): void {
    this.view?.dispose();
    this.view = new Archipelago(this.dim, 0, null);
    this.view.widen(this.ex!.floor);
  }

  close(): void {
    if (!this.view) return;
    this.cut.stop();
    this.view.dispose();
    this.view = undefined;
    this.ex = null;
    el('expedition').classList.add('hidden');
    document.body.classList.remove('on-road');
  }

  suspend(): void {
    if (this.slot && this.ex) this.messages[this.slot] = [this.serial, 0, 0, 0, this.axis, 0, 0, 0, this.hooks.spell.get()];
  }

  private remember(): void {
    if (this.slot || !this.ex) return;
    const s = this.read();
    s.rooms[this.dim] = this.ex.won ? 0 : this.ex.room;
    if (this.ex.won && !s.done.includes(this.dim)) s.done.push(this.dim);
    this.write(s);
  }

  // ── slates ─────────────────────────────────────────────────────────────
  private show(page: number): void {
    this.page = page;
    const w = worldFor(this.dim),
      ex = this.ex!;
    this.cut.stop();
    this.subs.length = this.subT = 0;
    el('exp-sub').classList.remove('on');
    el('exp-slate').classList.toggle('hidden', page === PLAY);
    el('expedition').classList.toggle('reading', page !== PLAY);
    const detail = page === RETRY ? `  ·  Room ${ex.room + 1} of ${ROOMS}` : this.campaign ? '' : '  ·  ← → another world';
    el('exp-chapter').textContent = `Expedition · ${this.dim}D${detail}`;
    const first = page === INTRO && ex.room === 0 && !ex.time;
    const saga = SAGAS[this.dim],
      plan = roomPlan(w, ex.room),
      act = saga.acts[plan.act];
    const opensAct = ex.room % 3 === 0 && !ex.boss;
    el('exp-name').textContent =
      page === CLEAR ? w.guardian + ' is still' : page === RETRY ? 'Fallen in ' + w.name : first ? w.name
        : plan.kind === 'guardian' ? w.guardian : plan.kind === 'champion' ? act.champion : opensAct ? act.title : `${act.title} · Room ${ex.room + 1} of ${ROOMS}`;
    let lines: string[];
    if (page === CLEAR) lines = saga.ending;
    else if (page === RETRY) lines = [TRY_AGAIN];
    else if (plan.kind === 'guardian') lines = saga.guardian;
    else if (plan.kind === 'champion') lines = [act.taunt, `Nārada: ${act.champion} guards the echo of this act. Defeat it.`];
    else lines = [...(opensAct ? act.scene : []), ...this.roomLines()];
    if (first) lines = [...(this.campaign ? [storyInto(this.dim, 'expedition')] : []), ...(this.read().done.length ? [] : PROLOGUE), `Nārada: Your companion here is ${saga.companion}.`, ...lines];
    // One line stays on the card; more than one is a scene of its own, and the card comes after it.
    const scene = page !== PLAY && (lines.length > 1 || page === CLEAR);
    this.scene(scene ? [] : lines);
    if (page === CLEAR)
      el('exp-story').append(results('', '', [
        ['Echoes', `${Math.min(ex.relics, ROOMS - 1)} of ${ROOMS - 1}`],
        ['Doubts undone', String(ex.kills)],
        ['Hearts left', `${(ex.heroes[this.slot]?.hp ?? 0) / 2} of ${ex.maxHp / 2}`],
      ]));
    const reckon = this.dim === 11 && plan.kind === 'guardian' && page === INTRO;
    if (scene) this.cut.play(lines, reckon ? () => this.reckoning(0) : undefined);
    else if (page === RETRY) this.hooks.reader.readScene(TRY_AGAIN);
    else if (reckon) this.reckoning(lines.length);
    const laws = el('exp-laws');
    laws.replaceChildren(
      ...(first || page === CLEAR ? w.laws : []).map((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        return li;
      })
    );
    const hidden = ex.axes.length;
    el('exp-how').textContent = hidden
      ? `You see only the floor (X, Z). ${hidden} more direction${hidden > 1 ? 's' : ''}: R picks one, Q / E move along it, T tunes to the nearest foe. A foe at another coordinate shows only its slice, √(r² − gap²), or a faint ring.`
      : this.dim === 1
        ? 'A and D are the only ways to go. Nothing passes anything here, not even a friend.'
        : 'The whole world is the floor. Snares hold: a closed loop fences anything in.';
    el('exp-play').textContent = page === CLEAR ? (this.campaign ? 'Continue the journey' : 'Back') : page === RETRY ? 'Try again' : first ? 'Begin' : 'Continue';
    if (page === CLEAR) el('exp-how').textContent = '';
    else if (!first) el('exp-how').textContent = PUZZLE_HELP[plan.puzzle ?? (plan.kind === 'guardian' ? 'guardian' : 'champion' + plan.act)];
    el('exp-play').classList.toggle('hidden', !!this.slot);
    el('exp-skip').classList.toggle('hidden', !!this.slot || page === CLEAR);
    if (page === CLEAR) {
      this.remember();
      if (this.campaign && !this.slot) this.hooks.onVictory();
      this.audio.playLockChime(this.dim);
    }
    if (page === RETRY) this.audio.playErrorThud();
    if (page === PLAY && first) this.say(w.laws[0], 5);
    if (page === PLAY && this.view) this.roomCard();
  }

  private get companion(): string {
    return SAGAS[this.dim].companion.split(',')[0];
  }
  /** The story line for a puzzle room: the saga's own where it still fits, else the companion's. */
  private roomLines(): string[] {
    const w = worldFor(this.dim),
      plan = roomPlan(w, this.ex!.room);
    if (!plan.puzzle) return [];
    const act = SAGAS[this.dim].acts[plan.act];
    const saga = OLD[this.dim][plan.slot % 3] === plan.puzzle ? [act.rooms[plan.slot % 2]] : [];
    return [...saga, `${this.companion}: ${BARKS[plan.puzzle][0]}`];
  }
  /** Rooms that open with a story card; the rest flow on without stopping. */
  private carded(room: number): boolean {
    return room === 0 || room % 3 === 0 || roomPlan(worldFor(this.dim), room).kind !== 'puzzle';
  }
  /** Queue a spoken line as a subtitle. */
  private speak(line: string): void {
    if (this.subs.length < 4) this.subs.push(line);
  }
  /** Letterbox, a sweeping camera and a title card: how every room begins. */
  private cinematic(over: string, title: string, sub: string): void {
    const box = el('exp-cine');
    el('exp-cine-over').textContent = over;
    el('exp-cine-title').textContent = title;
    el('exp-cine-sub').textContent = sub;
    box.classList.remove('on');
    void box.offsetWidth;
    box.classList.add('on');
    this.cineT = 3.6;
    if (this.view) this.view.cine = 1;
    this.audio.playLockChime(this.dim + 2);
  }
  /** The title card for the room now beginning. */
  private roomCard(): void {
    const ex = this.ex!,
      w = ex.world,
      plan = roomPlan(w, ex.room),
      act = SAGAS[this.dim].acts[plan.act];
    const over = `${this.dim}D · Act ${ROMAN[plan.act]} · Room ${ex.room + 1} of ${ROOMS}`;
    if (plan.kind === 'guardian') this.cinematic(over, w.guardian, 'Guardian of ' + w.name);
    else if (plan.kind === 'champion') this.cinematic(over, act.champion, PUZZLE_HELP['champion' + plan.act].replace(/^Champion · /, '').split(':')[0] + '.');
    else this.cinematic(over, ROOM_TITLE[plan.puzzle!], PUZZLE_HELP[plan.puzzle!].replace(/^Puzzle · /, '').split('. ')[0] + '.');
  }
  /** A new room has begun (on host and guests alike). */
  private entered(): void {
    const ex = this.ex!;
    this.remember();
    if (actOf(ex.room) !== actOf(this.room) && this.room >= 0) this.stage();
    const first = this.room < 0;
    this.room = ex.room;
    this.drawMap();
    if (!first) {
      const wipe = el('exp-wipe');
      wipe.classList.remove('on');
      void wipe.offsetWidth;
      wipe.classList.add('on');
    }
    this.beats = { half: false, low: false };
    this.subs = [];
    if (first) return;
    if (this.carded(ex.room)) {
      if (!this.slot) this.show(INTRO);
    } else {
      this.roomCard();
      for (const line of this.roomLines()) this.speak(line);
    }
  }
  /** Lines that come from how play is going: halfway, hurt, a boss's new phase. */
  private beatsOf(): void {
    const ex = this.ex!,
      plan = roomPlan(ex.world, ex.room),
      h = ex.heroes[this.slot];
    if (plan.puzzle && !this.beats.half && !ex.solved && ex.progress() >= 0.5) {
      this.beats.half = true;
      this.speak(`${this.companion}: ${BARKS[plan.puzzle][1]}`);
    }
    if (h && !h.down && h.hp <= 3 && !this.beats.low) {
      this.beats.low = true;
      this.speak(LOW_HEALTH);
    }
  }
  private subtitles(dt: number): void {
    if (this.page !== PLAY) return;
    this.subT -= dt;
    const box = el('exp-sub');
    if (this.subT > 0 || this.hooks.reader.speaking) return;
    const next = this.subs.shift();
    if (!next) {
      box.classList.remove('on');
      return;
    }
    const cut = next.indexOf(': ');
    const who = document.createElement('b');
    who.textContent = cut > 0 ? next.slice(0, cut) : '';
    box.replaceChildren(who, cut > 0 ? next.slice(cut + 2) : next);
    this.hooks.reader.readScene(next);
    box.classList.add('on');
    this.subT = Math.min(7, 2.2 + next.length * 0.045);
  }

  /** A dialogue scene: each line fades in after the last, speaker first. */
  private scene(lines: string[]): void {
    el('exp-story').replaceChildren(
      ...lines.map((line, i) => {
        const p = document.createElement('p'),
          [name, words] = spoken(line),
          who = document.createElement('b');
        who.textContent = name;
        p.append(who, ' ' + words);
        p.style.animationDelay = i * 0.7 + 's';
        return p;
      })
    );
  }

  /** 11D, before the last guardian: every power and the person who learned it lights up in turn. */
  private reckoning(after: number): void {
    const row = document.createElement('div');
    row.className = 'exp-teachers';
    const serial = this.serial,
      start = after * 0.7 + 0.4;
    TALES.forEach((t, d) => {
      const chip = document.createElement('span');
      chip.title = `${d}D · ${t.power}, learned by ${t.teacher}`;
      chip.innerHTML = `<i>${d}D</i>${t.power}<small>${t.teacher}</small>`;
      const at = start + d * 0.22;
      chip.style.animationDelay = at + 's';
      row.append(chip);
      // Each world's chime as its power wakes (not if the card has moved on).
      setTimeout(() => this.serial === serial && this.page === INTRO && this.audio.playLockChime(d), at * 1000);
    });
    el('exp-story').append(row);
  }

  private advance(): void {
    if (!this.active || this.slot || this.page === PLAY || this.cut.talking) return;
    if (this.page === CLEAR) {
      if (this.campaign) this.hooks.onFinish();
      else this.hooks.onMenu();
      return;
    }
    if (this.page === RETRY) {
      const e = this.hooks.edge?.();
      this.ex = new Expedition(this.dim, this.ex!.room, Date.now() % 100000, e?.hp, e?.breath);
      Object.assign(this.last, { kills: 0, pickups: 0, slipped: 0, wave: 0, thin: 0, solved: false, hp: this.ex.maxHp });
    }
    this.show(PLAY);
  }

  private say(text: string, seconds = 3): void {
    el('exp-message').textContent = text;
    this.note = seconds;
  }

  // ── network ────────────────────────────────────────────────────────────
  fields(): SharedField[] {
    const phase: SharedField = {
      key: 'exp',
      kind: 'host',
      get: () => (this.active && this.ex ? [this.serial, this.dim, +this.campaign, this.page, ...this.ex.pack()] : []),
      set: (v) => {
        if (!Array.isArray(v) || !this.slot) return;
        const data = v as number[];
        if (!data.length && this.active) return this.close(); // the host has left the expedition
        if (data.length < 8 || !data.every(Number.isFinite)) return;
        const [serial, dim, campaign, page] = data;
        if (!Number.isInteger(dim) || dim < 1 || dim > 11 || ![INTRO, PLAY, CLEAR, RETRY].includes(page)) return;
        if (!this.active || serial !== this.serial || dim !== this.dim) this.open(dim, !!campaign, serial, 0);
        this.ex?.unpack(data.slice(4));
        if (page !== this.page) this.show(page);
      },
    };
    const players = [1, 2].map(
      (i): SharedField => ({
        key: 'exp' + i,
        kind: 'any',
        get: () => this.messages[i],
        set: (v) => {
          if (Array.isArray(v) && v.length <= 11 && v.every(Number.isFinite)) this.messages[i] = v as number[];
        },
      })
    );
    return [phase, ...players];
  }

  // ── play ───────────────────────────────────────────────────────────────
  /** Pick the hidden axis with the widest gap to the nearest foe (or, with none left, the next goal). */
  private tune(): void {
    const ex = this.ex!,
      me = ex.heroes[this.slot];
    if (!me || !ex.axes.length) return;
    let goal: number[] | null = null,
      best = Infinity;
    for (const f of ex.foes) {
      const d = ex.dist(me.p, f.p);
      if (d < best) (best = d), (goal = f.p);
    }
    goal ??= this.goal();
    if (!goal) return;
    let far = -1;
    ex.axes.forEach((a, k) => {
      const d = Math.abs(ex.delta(me.p, goal!, a));
      if (d > far) (far = d), (this.axis = k);
    });
    this.say(`Tuned to ${axisName(ex.world, ex.axes[this.axis])}: ${far.toFixed(1)} apart along it.`, 2);
  }

  private orders(dt: number, keys: Set<string>, jp: Set<string>): ExpOrders {
    const ex = this.ex!;
    if (jp.has('KeyR') && ex.axes.length) {
      this.axis = (this.axis + 1) % ex.axes.length;
      this.say('Moving along ' + axisName(ex.world, ex.axes[this.axis]) + (ex.world.curled.includes(ex.axes[this.axis]) ? ', a curled direction: go far and you come back round.' : ''), 2);
    }
    if (jp.has('KeyT')) this.tune();
    if (jp.has('KeyC')) {
      const spells = this.hooks.spells();
      const next = spells[(spells.indexOf(this.hooks.spell.get()) + 1) % spells.length] ?? 3;
      this.hooks.spell.set(next);
      this.say(ROADS[next].spell + ' · ' + (SPELL_GROUP[next] ?? 'blast'), 2);
    }
    const down = directions.map((pair) => Number(pair.some((k) => keys.has(k) || jp.has(k))));
    for (const [k, codes] of [
      ['attack', ['Space']],
      ['dodge', ['ShiftLeft', 'ShiftRight']],
      ['cast', ['KeyF']],
    ] as const) {
      this.latch[k] = codes.some((c) => jp.has(c)) ? 0.16 : this.latch[k] - dt;
    }
    return {
      x: down[1] - down[3],
      z: down[2] - down[0],
      shift: Number(keys.has('KeyE')) - Number(keys.has('KeyQ')),
      axis: this.axis,
      attack: keys.has('Space') || this.latch.attack > 0,
      dodge: this.latch.dodge > 0,
      cast: this.latch.cast > 0,
      spell: this.hooks.spell.get(),
      guard: keys.has('KeyG') || keys.has('MouseRight'),
      hold: keys.has('Space'),
    };
  }

  private run(dt: number, keys: Set<string>, jp: Set<string>): void {
    const ex = this.ex!,
      me = this.orders(dt, keys, jp);
    if (this.slot) {
      this.messages[this.slot] = [this.serial, me.x, me.z, me.shift, me.axis, +me.attack, +me.dodge, +me.cast, me.spell, +me.guard, +me.hold];
      return;
    }
    const all: (ExpOrders | null)[] = [me];
    for (let i = 1; i <= 2; i++) {
      const [id, x, z, shift, axis, attack, dodge, cast, spell, guard, hold] = this.messages[i];
      if (!this.hooks.here(i)) all.push(null);
      else if (id !== this.serial || !Number.isInteger(spell) || spell < 0 || spell >= ROADS.length || !Number.isInteger(axis)) all.push(idleExp());
      else all.push({ x: Math.sign(x), z: Math.sign(z), shift: Math.sign(shift), axis, attack: !!attack, dodge: !!dodge, cast: !!cast, spell, guard: !!guard, hold: !!hold });
    }
    ex.tick(this.feel.step(dt), all);
    if (ex.won) this.show(CLEAR);
    else if (ex.lost) this.show(RETRY);
  }

  /** What only an expedition cares about in the event stream; SwordFeel plays the blows. */
  private happened(type: number, x: number, z: number, v: number): void {
    const ex = this.ex!;
    if (type === 3) {
      this.feel.pop(this.view!, ['+ prāṇa', '+ health', 'weapon', 'ECHO'][v] ?? '', x, z, 'gain');
      const h = ex.heroes[this.slot];
      if (v === 2 && h) this.found(ARMS[h.weapon].name, `${ARMS[h.weapon].uses} uses. Space to strike with it.`);
      if (v === 3) this.found(`Echo ${Math.min(ex.relics, ROOMS - 1)} of ${ROOMS - 1}`, ex.n === 1 ? 'The far end of the line opens.' : 'The north door opens. Walk through it.');
    } else if (type === 6) this.feel.pop(this.view!, 'shifts', x, z, 'kill');
    else if (type === 7) {
      const name = ex.boss ? ex.world.guardian.split(',')[0] : SAGAS[this.dim].acts[ex.act].champion.split(',')[0];
      this.cinematic(`Phase ${ROMAN[v] ?? v}`, name + (v > 1 ? ' is desperate' : ' rises again'), v > 1 ? 'Space bends round it. Its doubts gather.' : 'It calls its doubts to its side.');
      this.speak(`${this.companion}: ${v > 1 ? `Careful! ${name} is pulling space itself out of shape!` : `${name} is not done. More doubts are coming!`}`);
      this.feel.hold(0.35);
      this.view!.shake = 0.8;
    }
  }

  /** Sound, shake and words for what just happened (works the same on guests, from the snapshot). */
  private react(): void {
    const ex = this.ex!,
      h = ex.heroes[this.slot],
      l = this.last;
    if (h) {
      if (h.hp < l.hp) this.view!.shake = 0.5;
      if (h.swing > l.swing) this.audio.playWhoosh();
      if (h.cooldown > l.cooldown) this.audio.playLockChime(h.spell);
      if (h.breath < 20 && Math.floor(ex.time) % 6 === 0 && this.note <= 0) this.say('Prāṇa is running out. Find green fruit: in high dimensions it waits far out along the hidden axes.', 3);
      l.hp = h.hp;
      l.swing = h.swing;
      l.cooldown = h.cooldown;
    }
    if (ex.kills > l.kills) this.view!.shake = 0.25;
    if (ex.pickups > l.pickups) this.audio.playPulse(784, 0.06, 'sine');
    if (ex.slipped > l.slipped) this.say(`The snare slips: in ${ex.n}D every loop can be pulled free.`, 3);
    if (ex.wave > l.wave && ex.room === l.room) this.say(`Wave ${ex.wave + 1}.`, 2);
    if (ex.solved && !l.solved) {
      this.audio.playLockChime(ex.room);
      this.say(ex.foes.length ? 'The puzzle answers. Clear the room and the relic will rise.' : 'The puzzle answers: the relic rises.', 3);
      if (ex.marks.length) this.speak(`${this.companion}: ${SOLVED[ex.room % SOLVED.length]}`);
    }
    if (ex.thin > l.thin)
      this.say(ex.marks.some((m) => m.kind === 3) ? 'The beam found only one sigil. Both must lie on one line along aim × axis.' : 'Too thin: only part of it is in your world. Strike as its slice is widest.', 3);
    if (ex.relics > l.relics) {
      this.audio.playLockChime(ex.relics + 3);
      this.say(ex.relics === ROOMS - 1 ? `Every echo of this world. ${ex.world.guardian} wakes.` : `Echo ${ex.relics} of ${ROOMS - 1}.`, 4);
    }
    Object.assign(l, { kills: ex.kills, relics: ex.relics, room: ex.room, pickups: ex.pickups, slipped: ex.slipped, wave: ex.wave, solved: ex.solved, thin: ex.thin });
  }

  private buildGauges(): void {
    const ex = this.ex!,
      box = el('exp-axes');
    box.replaceChildren();
    this.gauges = ex.axes.map((a) => {
      const row = document.createElement('div');
      row.className = 'exp-axis';
      row.innerHTML = `<b>${axisName(ex.world, a)}</b><div class="exp-track${ex.world.curled.includes(a) ? ' curled' : ''}"><i class="goal"></i><i class="foe"></i><i class="me"></i></div>`;
      box.append(row);
      return row;
    });
  }

  /** The next thing to reach, for the gauges and T. A hidden seal is left out: finding it is the puzzle. */
  private goal(): number[] | null {
    const ex = this.ex!;
    return ex.items.find((i) => i.kind === 3)?.p ?? ex.marks.find((m) => m.kind !== 2 && m.kind !== 4 && !m.lit)?.p ?? null;
  }

  /** What this room's puzzle asks for, with progress. */
  private task(wind: number): string {
    const ex = this.ex!,
      me = ex.heroes[this.slot];
    const open = ex.marks.filter((m) => !m.lit);
    switch (roomPlan(ex.world, ex.room).puzzle) {
      case 'anchors':
        return `Light all ${ex.marks.length} lamps at once (each stays lit 12 s).`;
      case 'visitor':
        return `Catch the visitors at their widest: ${ex.marks.length - open.length} of ${ex.marks.length}.`;
      case 'beam':
        return 'Take the Saptarṣi beam. Stand between the sigils and strike so aim × axis reaches both.';
      case 'wind': {
        const loops = ex.marks[0]?.phase ?? 1;
        return `Walk ${loops > 1 ? loops + ' times' : 'once'} round a curled axis (C1–C6) without turning back: ${Math.min(100, Math.round((100 * Math.abs(wind)) / (CURL * loops)))}%.`;
      }
      case 'push':
        return `Push the bead into its socket: ${Math.round(100 * ex.progress())}% of the way.`;
      case 'loop': {
        const turns = Math.abs(me?.wind ?? 0) / (Math.PI * 2);
        return `Walk round the stake without being struck: ${turns.toFixed(1)} of ${ex.marks[0]?.phase ?? 1} loops.`;
      }
      case 'hold':
        return `Hold the ring${ex.marks[0]?.phase ? ' as it drifts' : ''}: ${Math.round(100 * (ex.marks[0]?.lit ? 1 : (ex.marks[0]?.d[0] ?? 0)))}%.`;
      case 'shards':
        return `Catch the drifting shards: ${ex.marks.length - open.length} of ${ex.marks.length}.`;
      case 'turn': {
        const on = me && ex.arrowUnder(me);
        const arrow = on ?? open[0];
        return arrow
          ? `Turn the arrow into your world: ${Math.round(100 * Math.max(0, arrow.d[0]))}% here.${on ? ' Q / E turn it now; R picks the plane.' : ' Stand on it.'}`
          : 'The arrows lie in your world.';
      }
      case 'escort':
        return `Walk the lantern home: ${Math.round(100 * ex.progress())}%. It waits while a doubt is near.`;
      case null:
        return ex.foes.length ? '' : 'Take the echo.';
      default: {
        // Hot and cold: how strongly the nearest unopened seal resonates, by true n-D distance.
        const seal = open.find((m) => m.kind === 2);
        if (!seal || !me) return 'The seals are open.';
        const near = Math.max(0, 1 - ex.dist(me.p, seal.p) / 12);
        return `Find the hidden seal (${ex.marks.length - open.length}/${ex.marks.length}). Resonance ${'▮'.repeat(Math.round(near * 10)).padEnd(10, '▯')}`;
      }
    }
  }

  private hud(): void {
    const ex = this.ex!,
      w = ex.world,
      h = ex.heroes[this.slot];
    el('exp-small').textContent = `${this.dim}D · ${SAGAS[this.dim].acts[ex.act].title} · Room ${ex.room + 1}/${ROOMS}`;
    el('exp-title').textContent = w.name;
    el('exp-goal').textContent = ex.rally
      ? 'The way opens…'
      : ex.doorOpen
        ? ex.n === 1 ? 'The far end of the line is open: walk to it.' : 'The north door stands open: walk through it.'
      : ex.boss
        ? `Defeat ${w.guardian}. Wave ${ex.wave + 1} of 3.`
        : ex.champion && ex.foes.length
          ? `Defeat ${SAGAS[this.dim].acts[ex.act].champion}. Wave ${ex.wave + 1} of ${WAVES}.`
        : (ex.foes.length ? `Wave ${ex.wave + 1} of ${WAVES}: ${ex.foes.length} left. ` : '') +
          (ex.items.some((i) => i.kind === 3) ? 'Take the relic.' : this.task(h?.wind ?? 0));
    if (!h) return;
    this.style.update(h);
    if (h.hp !== this.hearts) {
      const box = el('exp-hearts');
      box.classList.toggle('hurt', h.hp < this.hearts);
      box.replaceChildren(
        ...Array.from({ length: Math.ceil(this.ex!.maxHp / 2) }, (_, i) => {
          const heart = document.createElement('i');
          heart.className = h.hp >= 2 * i + 2 ? 'full' : h.hp === 2 * i + 1 ? 'half' : '';
          return heart;
        })
      );
      this.hearts = h.hp;
    }
    el('exp-breath').style.width = (100 * h.breath) / this.ex!.maxBreath + '%';
    el('exp-arm').textContent = (h.down ? 'Fallen: a friend can stand on you to revive you' : ARMS[h.weapon].name + (h.weapon ? ` · ${h.uses} uses` : '')) + (h.cooldown ? ` · siddhi in ${Math.ceil(h.cooldown)} s` : '');
    el('exp-spell').textContent = ROADS[this.hooks.spell.get()]?.spell ?? 'Siddhi';
    // The gauges: you (gold), the nearest foe (red) and the next goal (green), along each hidden axis.
    let foe: number[] | null = null,
      best = Infinity;
    for (const f of ex.foes) {
      const d = ex.dist(h.p, f.p);
      if (d < best) (best = d), (foe = f.p);
    }
    const goal = this.goal();
    ex.axes.forEach((a, k) => {
      const row = this.gauges[k];
      if (!row) return;
      const span = w.curled.includes(a) ? CURL / 2 : REACH;
      const pos = (v: number) => 50 + (50 * v) / span + '%';
      row.classList.toggle('chosen', k === this.axis);
      const [g, f, m] = row.querySelectorAll('i');
      m.style.left = pos(h.p[a]);
      f.style.display = foe ? '' : 'none';
      if (foe) f.style.left = pos(foe[a]);
      g.style.display = goal ? '' : 'none';
      if (goal) g.style.left = pos(goal[a]);
    });
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    if (!this.ex || !this.view) return;
    const jp = input?.justPressed ?? empty,
      keys = input?.keys ?? empty;
    if (this.page !== PLAY) {
      if (!this.campaign && !this.slot && (jp.has('ArrowLeft') || jp.has('ArrowRight')) && this.page === INTRO) {
        this.open(((this.dim - 1 + (jp.has('ArrowLeft') ? -1 : 1) + WORLDS.length) % WORLDS.length) + 1, false);
        return;
      }
      if (!this.cut.update(dt, jp) && (jp.has('Enter') || jp.has('Space'))) this.advance();
    } else this.run(dt, keys, jp);
    if (!this.ex) return; // that press left the expedition
    if (this.ex.room !== this.room) this.entered();
    if (!this.ex || !this.view) return;
    this.beatsOf();
    this.subtitles(dt);
    this.cineT -= dt;
    this.getT -= dt;
    if (this.getT <= 0) el('exp-get').classList.remove('on');
    if (this.cineT <= 0) el('exp-cine').classList.remove('on');
    el('exp-cine').classList.toggle('bars', this.ex.rally > 0 || this.page !== PLAY);
    // While someone speaks the camera stays low and drifts; then it settles into play.
    this.view.cine = this.cut.talking ? 0.8 + 0.12 * Math.sin(this.subT * 0.2) : Math.max(0, this.view.cine - dt / 2.6);
    this.react();
    this.feel.update(dt, this.ex, this.view, this.slot, (type, x, z, v) => this.happened(type, x, z, v));
    this.note -= dt;
    if (this.note <= 0) el('exp-message').textContent = '';
    this.hud();
    const me = this.ex.heroes[this.slot];
    this.view.follow = me && this.ex.floor > 9 ? { x: me.p[0], z: this.ex.n > 1 ? me.p[1] : 0 } : null;
    this.view.draw(renderer, dt, this.slot, [], this.ex, false, calm);
  }
}
