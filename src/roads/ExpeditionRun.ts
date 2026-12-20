import type { WebGLRenderer } from 'three';
import type { AudioHooks, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { getBrowserStorage } from '../core/ProgressStore';
import { ROADS } from '../core/roads/Atlas';
import { ARMS, BREATH, CURL, Expedition, MAX_HP, REACH, ROOMS, SPELL_GROUP, WAVES, idleExp, type ExpOrders } from '../core/expedition/Expedition';
import { WORLDS, actOf, axisName, roomPlan, worldFor } from '../core/expedition/Worlds';
import { PROLOGUE, SAGAS } from '../core/expedition/Saga';
import { Archipelago } from './Archipelago';
import { INTRO, PLAY, CLEAR, RETRY, el } from './RoadHUD';

interface Hooks {
  onEnter: () => void;
  onMenu: () => void;
  /** Campaign: the expedition was the last part of this world. */
  onFinish: () => void;
  slot: () => number;
  here: (slot: number) => boolean;
  /** Road siddhis the player has earned, and the one chosen. */
  spells: () => number[];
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
  champion: 'Champion · the doubt that closes this act. It slams up close and sprays from afar. Beat it and its waves, and the echo is yours.',
  guardian: 'Guardian · three waves. Up close it slams the ground (watch the red ring); from afar it sprays shots in every n-dimensional direction.',
};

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
  /** Hit-stop: the host's simulation crawls for a moment after a blow lands. */
  private stop = 0;
  private seq = -1;
  private pops: { el: HTMLElement; t: number }[] = [];
  private spot = { x: 0, y: 0 };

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
    el('exp-menu').onclick = el('exp-pause').onclick = hooks.onMenu;
    const pops = el('exp-pops');
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('b');
      pops.append(b);
      this.pops.push({ el: b, t: 0 });
    }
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
    this.ex = new Expedition(this.dim, start, serial % 100000);
    this.seq = -1;
    Object.assign(this.last, { hp: MAX_HP, kills: 0, relics: start, room: start, pickups: 0, slipped: 0, wave: 0, cooldown: 0, swing: 0, solved: false, thin: 0 });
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
    el('exp-slate').classList.toggle('hidden', page === PLAY);
    el('exp-chapter').textContent = `Expedition · ${this.dim}D${this.campaign ? '' : '  ·  ← → another world'}`;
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
    else if (page === RETRY) lines = [`Nārada: Again, Ajita. Room ${ex.room + 1} of ${ROOMS}. The faint rings are things just off your floor: follow them.`];
    else if (plan.kind === 'guardian') lines = saga.guardian;
    else if (plan.kind === 'champion') lines = [act.taunt, `Nārada: ${act.champion} guards the echo of this act. Defeat it.`];
    else lines = [...(opensAct ? act.scene : []), act.rooms[plan.slot % 2]];
    if (first) lines = [...(this.read().done.length ? [] : PROLOGUE), `Nārada: Your companion here is ${saga.companion}.`, ...lines];
    this.scene(lines);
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
    if (!first) el('exp-how').textContent = PUZZLE_HELP[plan.puzzle ?? (plan.kind === 'guardian' ? 'guardian' : 'champion')];
    el('exp-play').classList.toggle('hidden', !!this.slot);
    el('exp-skip').classList.toggle('hidden', !!this.slot || page === CLEAR);
    if (page === CLEAR) {
      this.remember();
      this.audio.playLockChime(this.dim);
    }
    if (page === RETRY) this.audio.playErrorThud();
    if (page === PLAY && first) this.say(w.laws[0], 5);
  }

  /** A dialogue scene: each line fades in after the last, speaker first. */
  private scene(lines: string[]): void {
    el('exp-story').replaceChildren(
      ...lines.map((line, i) => {
        const p = document.createElement('p'),
          cut = line.indexOf(': ');
        if (cut > 0 && cut < 24) {
          const who = document.createElement('b');
          who.textContent = line.slice(0, cut);
          p.append(who, ' ' + line.slice(cut + 2));
        } else p.textContent = line;
        p.style.animationDelay = i * 0.7 + 's';
        return p;
      })
    );
  }

  private advance(): void {
    if (!this.active || this.slot || this.page === PLAY) return;
    if (this.page === CLEAR) {
      if (this.campaign) this.hooks.onFinish();
      else this.hooks.onMenu();
      return;
    }
    if (this.page === RETRY) {
      this.ex = new Expedition(this.dim, this.ex!.room, Date.now() % 100000);
      Object.assign(this.last, { kills: 0, pickups: 0, slipped: 0, wave: 0, thin: 0, solved: false, hp: MAX_HP });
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
          if (Array.isArray(v) && v.length <= 10 && v.every(Number.isFinite)) this.messages[i] = v as number[];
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
    };
  }

  private run(dt: number, keys: Set<string>, jp: Set<string>): void {
    const ex = this.ex!,
      me = this.orders(dt, keys, jp);
    if (this.slot) {
      this.messages[this.slot] = [this.serial, me.x, me.z, me.shift, me.axis, +me.attack, +me.dodge, +me.cast, me.spell];
      return;
    }
    const all: (ExpOrders | null)[] = [me];
    for (let i = 1; i <= 2; i++) {
      const [id, x, z, shift, axis, attack, dodge, cast, spell] = this.messages[i];
      if (!this.hooks.here(i)) all.push(null);
      else if (id !== this.serial || !Number.isInteger(spell) || spell < 0 || spell >= ROADS.length || !Number.isInteger(axis)) all.push(idleExp());
      else all.push({ x: Math.sign(x), z: Math.sign(z), shift: Math.sign(shift), axis, attack: !!attack, dodge: !!dodge, cast: !!cast, spell });
    }
    ex.tick(this.stop > 0 ? dt * 0.08 : dt, all);
    if (ex.room !== this.last.room) {
      this.remember();
      if (actOf(ex.room) !== actOf(this.last.room)) this.stage();
      this.show(INTRO); // the next story beat
    }
    if (ex.won) this.show(CLEAR);
    else if (ex.lost) this.show(RETRY);
  }

  /** A number or word that leaps off the arena and fades. */
  private pop(text: string, x: number, z: number, kind: string): void {
    const p = this.pops.find((q) => q.t <= 0) ?? this.pops[0];
    const canvas = document.querySelector('canvas');
    this.view!.project(x, 2.2, z, this.spot, canvas?.clientWidth ?? innerWidth, canvas?.clientHeight ?? innerHeight);
    p.el.textContent = text;
    p.el.className = kind;
    p.el.style.left = this.spot.x + (Math.random() - 0.5) * 30 + 'px';
    p.el.style.top = this.spot.y + 'px';
    p.el.style.animation = 'none';
    void p.el.offsetWidth; // restart the animation
    p.el.style.animation = '';
    p.t = 0.9;
  }

  /** Hit-stop and floating numbers from the event stream. */
  private events(dt: number): void {
    const ex = this.ex!,
      e = ex.events;
    this.stop -= dt;
    for (const p of this.pops) p.t -= dt;
    if (this.seq < 0 || ex.seq < this.seq) this.seq = ex.seq;
    for (let i = 0; i < e.length; i += 5) {
      const [seq, type, x, z, v] = e.slice(i, i + 5);
      if (seq <= this.seq) continue;
      this.seq = seq;
      if (type === 0) {
        this.pop(String(v), x, z, v >= 3 ? 'big' : '');
        this.stop = Math.max(this.stop, 0.05);
      } else if (type === 1) {
        this.pop(v === 3 ? 'VANQUISHED' : '✦', x, z, v === 3 ? 'boss' : 'kill');
        this.stop = Math.max(this.stop, v === 3 ? 0.6 : 0.09);
      } else if (type === 3) this.pop(['+ prāṇa', '+ health', 'weapon', 'ECHO'][v] ?? '', x, z, 'gain');
      else if (type === 6) this.pop('shifts', x, z, 'kill');
    }
  }

  /** Sound, shake and words for what just happened (works the same on guests, from the snapshot). */
  private react(): void {
    const ex = this.ex!,
      h = ex.heroes[this.slot],
      l = this.last;
    if (h) {
      if (h.hp < l.hp) {
        this.audio.playErrorThud();
        this.view!.shake = 0.5;
      }
      if (h.swing > l.swing) this.audio.playPulse(h.combo ? 238 : 124, 0.042, 'triangle');
      if (h.cooldown > l.cooldown) this.audio.playLockChime(h.spell);
      if (h.breath < 20 && Math.floor(ex.time) % 6 === 0 && this.note <= 0) this.say('Prāṇa is running out. Find green fruit: in high dimensions it waits far out along the hidden axes.', 3);
      l.hp = h.hp;
      l.swing = h.swing;
      l.cooldown = h.cooldown;
    }
    if (ex.kills > l.kills) {
      this.audio.playPulse(528, 0.08, 'triangle');
      this.view!.shake = 0.25;
    }
    if (ex.pickups > l.pickups) this.audio.playPulse(784, 0.06, 'sine');
    if (ex.slipped > l.slipped) this.say(`The snare slips: in ${ex.n}D every loop can be pulled free.`, 3);
    if (ex.wave > l.wave && ex.room === l.room) this.say(`Wave ${ex.wave + 1}.`, 2);
    if (ex.solved && !l.solved) {
      this.audio.playLockChime(ex.room);
      this.say(ex.foes.length ? 'The puzzle answers. Clear the room and the relic will rise.' : 'The puzzle answers: the relic rises.', 3);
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
      : ex.boss
        ? `Defeat ${w.guardian}. Wave ${ex.wave + 1} of 3.`
        : ex.champion && ex.foes.length
          ? `Defeat ${SAGAS[this.dim].acts[ex.act].champion}. Wave ${ex.wave + 1} of ${WAVES}.`
        : (ex.foes.length ? `Wave ${ex.wave + 1} of ${WAVES}: ${ex.foes.length} left. ` : '') +
          (ex.items.some((i) => i.kind === 3) ? 'Take the relic.' : this.task(h?.wind ?? 0));
    if (!h) return;
    el('exp-hp').style.width = (100 * h.hp) / MAX_HP + '%';
    el('exp-breath').style.width = (100 * h.breath) / BREATH + '%';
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
      if (jp.has('Enter') || jp.has('Space')) this.advance();
    } else this.run(dt, keys, jp);
    this.react();
    this.events(dt);
    this.note -= dt;
    if (this.note <= 0) el('exp-message').textContent = '';
    this.hud();
    const me = this.ex.heroes[this.slot];
    this.view.follow = me && this.ex.floor > 9 ? { x: me.p[0], z: this.ex.n > 1 ? me.p[1] : 0 } : null;
    this.view.draw(renderer, dt, this.slot, [], this.ex, false, calm);
  }
}
