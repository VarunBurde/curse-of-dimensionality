import './roads.css';
import type { WebGLRenderer } from 'three';
import type { AudioHooks, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { getBrowserStorage } from '../core/ProgressStore';
import { RoadJournal } from '../core/roads/RoadJournal';
import { storyInto } from '../core/Campaign';
import type { SceneReader } from '../ui/Cutscene';
import { ACTIONS, ALT, ROADS } from '../core/roads/Atlas';
import { Crossing, Step } from '../core/roads/Crossing';
import { idleOrders, Orders, Temple } from '../core/roads/Temple';
import { Archipelago } from './Archipelago';
import { SwordFeel } from './SwordFeel';
import { RoadHUD, INTRO, PLAY, CLEAR, RETRY, el } from './RoadHUD';

interface Hooks {
  reader: SceneReader;
  onEnter: () => void;
  onMenu: () => void;
  onAtlas: () => void;
  onFinish: () => void;
  slot: () => number;
  here: (slot: number) => boolean;
}
const arrows = ['↑', '→', '↓', '←'];
const directions = [
  ['KeyW', 'ArrowUp'],
  ['KeyD', 'ArrowRight'],
  ['KeyS', 'ArrowDown'],
  ['KeyA', 'ArrowLeft'],
];
const empty = new Set<string>();
/** One new move for each wave of the first battle. */
const LESSONS = [
  'R · Rise. Launch the foes around you, then strike in the air. The fourth cut slams.',
  'E · Reach. Pull a far foe to you, or throw a close one into the others.',
  'Edge. Tap Strike again just as a cut ends, and the next one is sharper.',
  'Struck? Hit back within three seconds to win the heart back.',
  'Vary your moves. Higher style brings your siddhi back sooner. T turns time back once.',
];

/** A crossing continues the dimension just completed. It has its own clock
 * so opting into the longer route leaves the chamber speedrun comparable. */
export class BellRoads {
  readonly journal = new RoadJournal(getBrowserStorage());
  private hud = new RoadHUD();
  private feel: SwordFeel;
  /** Seconds since the last blow of a battle, so it can be seen before the page turns. */
  private over = 0;
  private view?: Archipelago;
  map: Crossing | null = null;
  arena: Temple | null = null;
  dim = 0;
  leg = 0;
  page = INTRO;
  campaign = false;
  private checkpoint = false;
  private overview = false;
  private repeat = 0;
  private lastDir = -1;
  private hint = false;
  private serial = 0;
  private party = [-1, -1, -1];
  private messages: number[][] = [[], [], []];
  private dodge = 0;
  private cast = 0;
  private attack = 0;
  private rise = 0;
  private reach = 0;
  private rewind = 0;
  private taught = -1;
  private lastSwing = 0;
  private lastCast = 0;
  private lastRoll = 0;
  private recallUntil = 0;
  private lastSlot = 0;
  private get slot(): number {
    return this.hooks.slot();
  }
  get active(): boolean {
    return !!this.view;
  }

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks
  ) {
    this.feel = new SwordFeel('road-pops', audio, (line, time) => this.hud.message(line, time));
    el('road-menu').onclick = el('road-pause').onclick = hooks.onMenu;
    el('road-chart').onclick = () => this.zoom();
    el('road-help').onclick = () => this.help();
    el('road-play').onclick = () => this.advance();
    el('road-pass').onclick = () => {
      if (this.slot) return;
      if (this.campaign) {
        this.journal.forgetLatest();
        this.hooks.onFinish();
      } else hooks.onAtlas();
    };
    el('spell-prev').onclick = () => this.changeSpell(-1);
    el('spell-next').onclick = () => this.changeSpell(1);
    for (const b of document.querySelectorAll<HTMLButtonElement>('#roads [data-press]')) {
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

  private zoom(): void {
    this.overview = !this.overview;
    el('road-mini').classList.toggle('hidden', this.overview);
    el('road-chart').querySelector('span')!.textContent = this.overview ? 'V  ·  Follow' : 'V  ·  Overview';
  }

  changeSpell(dir: number): void {
    const spells = this.journal.spells();
    this.journal.spell = spells[(spells.indexOf(this.journal.spell) + dir + spells.length) % spells.length];
    this.hud.spell(this.journal);
  }

  open(dim: number, leg: number, campaign: boolean, serial = Date.now(), finished = false): void {
    this.hooks.onEnter();
    this.view?.dispose();
    this.serial = serial;
    this.dim = dim;
    this.leg = leg;
    this.campaign = campaign;
    this.lastSlot = this.slot;
    this.overview = true;
    this.zoom();
    this.hint = false;
    this.dodge = this.attack = this.cast = this.rise = this.reach = this.rewind = this.repeat = this.recallUntil = 0;
    this.lastDir = -1;
    this.taught = -1;
    this.party.fill(-1);
    this.messages = [[], [], []];
    const saved = this.slot ? undefined : this.journal.read(dim, leg);
    this.checkpoint = !!saved;
    this.map = dim === 3 ? null : new Crossing(dim, leg, saved?.walk, this.journal.anchor(dim));
    this.arena = dim === 3 ? new Temple(leg, saved?.wave) : null;
    if (this.arena) {
      this.arena.drafts = true;
      this.arena.fighters[0]!.boons = saved?.boons ?? 0;
    }
    this.view = new Archipelago(dim, leg, this.map);
    this.feel.reset();
    this.over = 0;
    this.hud.setup(dim, leg);
    this.show(finished ? CLEAR : INTRO);
    this.save();
  }

  close(): void {
    if (!this.view) return;
    this.hooks.reader.stopSpeaking();
    this.view.dispose();
    this.view = undefined;
    this.map = null;
    this.arena = null;
    document.body.classList.remove('on-road');
    el('roads').classList.add('hidden');
  }

  private save(): void {
    if (this.slot || this.page === CLEAR) return;
    this.journal.write({
      dim: this.dim,
      leg: this.leg,
      campaign: this.campaign,
      wave: this.arena?.wave ?? 0,
      boons: this.arena?.fighters[0]?.boons,
      walk: this.map?.state,
    });
  }

  private show(page: number): void {
    this.page = page;
    this.hud.slate(this.dim, this.leg, page, this.journal, this.campaign, !!this.slot, this.checkpoint);
    if (page === INTRO) {
      const line = 'Nārada: ' + ROADS[this.dim].story[this.leg];
      if (this.campaign && !this.leg) this.hooks.reader.readScene(storyInto(this.dim, 'road'), line);
      else this.hooks.reader.readScene(line);
    } else this.hooks.reader.stopSpeaking();
    if (page === CLEAR) {
      this.journal.finish(this.dim, this.leg, this.map?.state.first, !!this.slot);
      this.audio.playLockChime(this.dim);
    }
    if (page === PLAY) {
      this.hud.message(ROADS[this.dim].rule, this.arena ? 2.8 : 5);
      if (this.arena && this.view) this.view.cine = 0.8;
      this.save();
    }
    if (page === RETRY) this.audio.playErrorThud();
  }

  private advance(): void {
    if (!this.active || this.slot || this.page === PLAY) return;
    if (this.page === CLEAR) {
      if (this.leg < 2) this.open(this.dim, this.leg + 1, this.campaign);
      else if (this.campaign) this.hooks.onFinish();
      else this.hooks.onAtlas();
      return;
    }
    if (this.page === RETRY) {
      const fallen = this.arena!;
      this.arena = new Temple(this.leg, fallen.wave);
      this.arena.drafts = true;
      // The gifts you chose stay with you.
      this.arena.fighters[0]!.boons = fallen.fighters[0]?.boons ?? 0;
      this.feel.reset();
      this.over = 0;
    } else if (this.arena && !this.arena.wave) this.arena.challenge();
    this.show(PLAY);
  }

  private help(): void {
    if (!this.map) {
      this.hud.message(
        'Guard just as a blow lands to deflect it. Break a foe’s posture, then strike for a deathblow. Red attacks can only be dodged: do it late to slow time. R launches foes, E pulls or throws them, and T turns time back once. Vary your moves to raise your style. F casts ' +
          ROADS[this.journal.spell].spell +
          '.',
        10
      );
      return;
    }
    this.hint = !this.hint;
    if (this.hint) this.preview();
    else this.hud.message(ROADS[this.dim].rule, 6);
  }

  private preview(): void {
    const path = this.map!.route();
    const signs = [...arrows, ACTIONS[this.dim], ALT[this.dim]];
    this.hud.message(
      path.length
        ? 'Next steps    ' +
            path
              .slice(0, 6)
              .map((a) => signs[a])
              .join('   ') +
            '     ·     H to hide'
        : 'Undo a step or recall to the start.',
      15
    );
  }

  private travel(dt: number, keys: Set<string>, jp: Set<string>): void {
    const m = this.map!;
    const old = m.state.lit,
      carry = m.state.cargo;
    this.repeat -= dt;
    if (jp.has('KeyV')) this.zoom();
    const press = directions.findIndex((pair) => pair.some((k) => jp.has(k)));
    const d = press >= 0 ? press : directions.findIndex((pair) => pair.some((k) => keys.has(k)));
    let action = -1;
    if (jp.has('KeyE')) {
      if (!m.warp()) return;
      this.audio.playPulse(831, 0.07, 'sine');
      this.hud.message('Back at the first light.');
    } else if (jp.has('Backspace')) m.undo();
    else if (jp.has('KeyR')) {
      if (this.recallUntil < performance.now()) {
        this.recallUntil = performance.now() + 2400;
        this.hud.message(
          'Press Recall again to return. Delivered lights stay lit. A passenger goes back to its island.'
        );
        return;
      }
      m.undo(true);
      this.recallUntil = 0;
    } else if (jp.has('Space')) action = 4;
    else if (jp.has('KeyQ') && ALT[m.dim]) action = 5;
    else if (d >= 0 && (press >= 0 || this.lastDir !== d || this.repeat <= 0)) action = d;
    else {
      this.lastDir = d;
      return;
    }
    this.lastDir = d;
    this.repeat = m.dim === 9 ? 0.32 : 0.165;
    if (action >= 0 && !m.move(action as Step)) {
      if (jp.size > 0) {
        this.audio.playPulse(128, 0.042, 'triangle');
        this.hud.message(ROADS[this.dim].rule);
      }
      return;
    }
    if (old !== m.state.lit || carry !== m.state.cargo) {
      this.audio.playLockChime(m.litCount);
      this.hud.message(
        m.leg === 0 && !old
          ? 'Waypoint set. Use E to return to the violet star, even on the next roads.'
          : m.state.lit === m.full
            ? 'The white gate is open.'
            : m.state.cargo >= 0
              ? 'Light aboard. Return to the hearth.'
              : 'A light answers.'
      );
    } else if (action >= 4 || m.dim === 0) this.audio.playPulse([392, 493.88, 587.33][m.state.mode], 0.045, 'sine');
    if (this.hint) {
      if (old !== m.state.lit || carry !== m.state.cargo) this.hint = false;
      else this.preview();
    }
    this.save();
  }

  /** The host owns wave state and the current road. Other slots submit only
   * their own controls or light deliveries. A fresh serial isolates replays. */
  fields(dim: number): SharedField[] {
    const phase: SharedField = {
      key: 'road',
      kind: 'host',
      get: () =>
        this.active
          ? [
              this.serial,
              this.leg,
              +this.campaign,
              this.page,
              ...this.party,
              this.map?.state.lit ?? 0,
              this.map?.state.first ?? -1,
              ...(this.arena?.pack() ?? []),
            ]
          : [],
      set: (v) => {
        if (!Array.isArray(v) || !this.slot) return;
        const data = v as number[];
        if (data.length < 9 || !data.every(Number.isFinite)) return;
        const [serial, leg, campaign, page] = data;
        if (!Number.isInteger(leg) || leg < 0 || leg > 2 || ![INTRO, PLAY, CLEAR, RETRY].includes(page)) return;
        if (!this.active || serial !== this.serial) this.open(dim, leg, !!campaign, serial);
        this.party = data.slice(4, 7);
        if (this.map && data[8] >= -1 && data[8] < 4 && Number.isInteger(data[8])) {
          if (leg > 0) this.map.state.first = data[8];
          this.map.share(data[7], data[8], true);
        }
        this.arena?.unpack(data.slice(9));
        if (page !== this.page) this.show(page);
      },
    };
    const players = [1, 2].map(
      (i): SharedField => ({
        key: 'road' + i,
        kind: 'any',
        get: () => this.messages[i],
        set: (v) => {
          if (Array.isArray(v) && v.length <= 12 && v.every(Number.isFinite)) this.messages[i] = v as number[];
        },
      })
    );
    return [phase, ...players];
  }

  private fight(dt: number, keys: Set<string>, jp: Set<string>, input: InputState | null): void {
    if (jp.has('KeyQ') && this.journal.spells().length > 1) {
      this.changeSpell(1);
      const active = ROADS[this.journal.spell];
      this.hud.message(active.spell + ' · ' + active.effect);
    }
    const t = this.arena!,
      slot = this.slot,
      spell = this.journal.spell;
    const down = directions.map((pair) => Number(pair.some((k) => keys.has(k) || jp.has(k))));
    this.dodge = jp.has('ShiftLeft') || jp.has('ShiftRight') ? 0.16 : this.dodge - dt;
    this.cast = jp.has('KeyF') ? 0.16 : this.cast - dt;
    this.attack = jp.has('Space') ? 0.16 : this.attack - dt;
    this.rise = jp.has('KeyR') ? 0.16 : this.rise - dt;
    this.reach = jp.has('KeyE') ? 0.16 : this.reach - dt;
    this.rewind = jp.has('KeyT') ? 0.16 : this.rewind - dt;
    const me: Orders = {
      x: down[1] - down[3],
      z: down[2] - down[0],
      dodge: this.dodge > 0,
      attack: keys.has('Space') || !!input?.mouseDown || this.attack > 0,
      cast: this.cast > 0,
      spell,
      guard: keys.has('KeyG') || keys.has('MouseRight'),
      hold: keys.has('Space') || !!input?.mouseDown,
      rise: this.rise > 0,
      reach: this.reach > 0,
      rewind: this.rewind > 0,
    };
    if (slot) {
      this.messages[slot] = [this.serial, me.x, me.z, +me.attack, +me.dodge, +me.cast, spell, +me.guard, +me.hold, +me.rise, +me.reach, +me.rewind];
      return;
    }
    const orders: (Orders | null)[] = [me];
    for (let i = 1; i <= 2; i++) {
      const [id, x, z, attack, dodge, cast, power, guard, hold, rise, reach, rewind] = this.messages[i];
      if (!this.hooks.here(i)) orders.push(null);
      else if (id !== this.serial || !Number.isInteger(power) || power < 0 || power >= ROADS.length)
        orders.push(idleOrders());
      else
        orders.push({ x: Math.sign(x), z: Math.sign(z), attack: !!attack, dodge: !!dodge, cast: !!cast, spell: power, guard: !!guard, hold: !!hold, rise: !!rise, reach: !!reach, rewind: !!rewind });
    }
    const wave = t.wave,
      boons = t.fighters[0]?.boons;
    t.tick(this.feel.step(dt), orders);
    if (t.wave !== wave) this.audio.playLockChime(t.wave);
    if (t.wave !== wave || t.fighters[0]?.boons !== boons) this.save();
    if ((t.won || t.lost) && (this.over += dt) > 1.1) this.show(t.won ? CLEAR : RETRY);
  }

  /** Never leave held movement/attacks latched on the host while a guest reads a menu. */
  suspend(): void {
    const slot = this.slot;
    if (slot && this.arena) this.messages[slot] = [this.serial, 0, 0, 0, 0, 0, this.journal.spell];
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    const slot = this.slot;
    if (slot !== this.lastSlot) {
      if (!slot && this.arena) {
        this.arena.fighters[0] = this.arena.fighters[this.lastSlot] ?? this.arena.fighters[0];
        this.arena.fighters[1] = this.arena.fighters[2] = null;
      }
      this.lastSlot = slot;
      this.hud.slate(this.dim, this.leg, this.page, this.journal, this.campaign, !!slot, this.checkpoint);
    }
    const jp = input?.justPressed ?? empty,
      keys = input?.keys ?? empty;
    if (this.page !== PLAY) {
      if (this.arena && (jp.has('ArrowLeft') || jp.has('ArrowRight'))) this.changeSpell(jp.has('ArrowLeft') ? -1 : 1);
      if (jp.has('Enter') || jp.has('Space')) this.advance();
    } else {
      if (jp.has('KeyH')) this.help();
      if (this.arena) {
        this.fight(dt, keys, jp, input);
        this.feel.update(dt, this.arena, this.view!, slot);
        const { wave, standoff, enemies } = this.arena;
        if (!this.leg && wave !== this.taught && !standoff && enemies.length) {
          this.taught = wave;
          this.hud.message(LESSONS[wave], 6);
        }
        // The camera hangs low for the standoff, then sweeps up into the fight.
        if (!this.arena.standoff) this.view!.cine = Math.max(0, this.view!.cine - dt / 1.6);
        el('roads').classList.toggle('standoff', this.arena.standoff > 0);
        const p = this.arena.fighters[slot];
        if (p) {
          if (p.swing > this.lastSwing) this.audio.playWhoosh();
          if (p.roll > this.lastRoll) this.audio.playWhoosh();
          if (p.cooldown > this.lastCast) this.audio.playLockChime(p.spell);
          this.lastSwing = p.swing;
          this.lastRoll = p.roll;
          this.lastCast = p.cooldown;
        }
      }
      if (this.map) {
        const m = this.map;
        this.travel(dt, keys, jp);
        this.party[slot] = m.state.at;
        if (slot) this.messages[slot] = [this.serial, m.state.at, m.state.lit, m.state.first];
        else {
          const lit = m.state.lit;
          for (let i = 1; i <= 2; i++) {
            const [id, at, flags, first] = this.messages[i];
            const valid =
              this.hooks.here(i) && id === this.serial && Number.isInteger(at) && at >= 0 && at < m.floor.length;
            this.party[i] = valid ? at : -1;
            if (valid) m.share(flags, first);
          }
          if (m.state.lit !== lit) this.save();
          if (m.state.lit === m.full && this.party.includes(m.exit)) this.show(CLEAR);
        }
      }
    }
    if (!this.view) return;
    this.hud.update(dt, this.map, this.arena, slot, this.party, this.journal.spell);
    this.view.draw(renderer, dt, slot, this.party, this.arena, this.overview, calm);
  }
}
