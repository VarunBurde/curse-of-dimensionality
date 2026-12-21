import { Vector3, type WebGLRenderer } from 'three';
import type { AudioHooks, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { ROADS } from '../core/roads/Atlas';
import { RADIUS } from '../core/roads/Temple';
import { Bot, Duel, DuelOrders, DUEL_HP, LEVELS, MAX_REWIND, WEAPONS, WINS, idleDuel } from '../core/roads/Duel';
import { Archipelago } from './Archipelago';
import { el } from './RoadHUD';
import { rumble } from '../core/PadInput';

interface Hooks {
  onEnter: () => void;
  onMenu: () => void;
  slot: () => number;
  here: (slot: number) => boolean;
}
const SPELL_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const KEY_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const directions = [
  ['KeyW', 'ArrowUp'],
  ['KeyD', 'ArrowRight'],
  ['KeyS', 'ArrowDown'],
  ['KeyA', 'ArrowLeft'],
];
const empty = new Set<string>();
/** Quick-cast shortcuts: the first ready siddhi of each group. */
const QUICK: Record<string, number[]> = {
  KeyZ: [11, 3, 0, 2, 7], // blast
  KeyX: [10, 5], // heal
  KeyC: [8, 4, 6], // guard
  KeyV: [1, 9], // control
};
const LEVEL_KEY = 'duel-level';
const store = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
interface Pop {
  el: HTMLElement;
  x: number;
  z: number;
  t: number;
}
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

/** 1v1 in the temple court: against a bot alone, or against a friend in the
 * same co-op room. The host simulates; a guest predicts its own movement and
 * smooths the rival, and the host rewinds hit checks by the guest's lag. */
export class DuelArena {
  duel: Duel | null = null;
  private view?: Archipelago;
  private serial = 0;
  private rival = 0; // slot of the human rival; 0 = the bot
  private spell = 0;
  private messages: number[][] = [[], [], []];
  private seen = [0, 0, 0].map(() => [0, 0, 0, 0]);
  private seq = [0, 0, 0, 0]; // strike, dodge, cast, ultimate presses
  private ack = 0;
  private snap = [
    { x: 0, z: 0, face: 0 },
    { x: 0, z: 0, face: 0 },
  ];
  private shown = [
    { x: 0, z: 0, face: 0 },
    { x: 0, z: 0, face: 0 },
  ];
  private sprint = 0;
  private bot = new Bot(Math.max(0, Math.min(2, Number(store?.getItem(LEVEL_KEY) ?? 1) || 0)));
  private started = false;
  private stop = 0; // hit-stop
  private slowmo = 0; // knockout slow motion
  private combo = 0;
  private comboTime = 0;
  private pops: Pop[] = [];
  private scratch = new Vector3();
  private lastReady = 0;
  private shownCount = -1;
  private orders = idleDuel();
  private guest = idleDuel();
  private last = { health: DUEL_HP, rival: DUEL_HP, weapon: 0, cast: 0, swing: 0, round: 0, ult: 0, rivalUlt: 0, swapped: 0, chakra: 0 };
  private notice = 0;
  private spellButtons: HTMLButtonElement[] = [];

  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }
  /** Which fighter this player controls: 0 host, 1 the rival, -1 a spectator. */
  private get mine(): number {
    const s = this.slot;
    return !s ? 0 : s === this.rival ? 1 : -1;
  }

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks
  ) {
    el('duel-menu').onclick = el('duel-leave').onclick = hooks.onMenu;
    el('duel-again').onclick = () => {
      if (!this.slot) this.open(Date.now(), true);
    };
    el('duel-change').onclick = () => {
      if (!this.slot) this.open();
    };
    document.querySelectorAll<HTMLButtonElement>('#duel-start [data-level]').forEach((b) => {
      b.onclick = () => this.begin(Number(b.dataset.level));
    });
    const pops = el('duel-pops');
    for (let i = 0; i < 10; i++) {
      const p = document.createElement('b');
      pops.append(p);
      this.pops.push({ el: p, x: 0, z: 0, t: 0 });
    }
    const bar = el('duel-spells');
    ROADS.forEach((r, i) => {
      const b = document.createElement('button');
      b.innerHTML = `<kbd>${KEY_LABELS[i]}</kbd><span>${r.spell}</span><i></i>`;
      b.title = r.effect;
      b.onclick = () => {
        this.spell = i;
        input.press(SPELL_KEYS[i]);
        setTimeout(() => input.release(SPELL_KEYS[i]), 60);
      };
      bar.append(b);
      this.spellButtons.push(b);
    });
    for (const b of document.querySelectorAll<HTMLButtonElement>('#duel [data-press]')) {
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

  /** Host: pick the bot's level (ignored while a friend is the rival) and start. */
  private begin(level: number): void {
    if (this.slot || !this.duel || this.started) return;
    this.bot.level = level;
    store?.setItem(LEVEL_KEY, String(level));
    this.started = true;
    el('duel-start').classList.add('hidden');
  }

  open(serial = Date.now(), start = false): void {
    this.hooks.onEnter();
    this.view?.dispose();
    this.serial = serial;
    this.duel = new Duel();
    this.view = new Archipelago(3, 0, null);
    this.messages = [[], [], []];
    for (const s of this.seen) s.fill(0);
    this.seq.fill(0);
    this.ack = 0;
    this.last = { health: DUEL_HP, rival: DUEL_HP, weapon: 0, cast: 0, swing: 0, round: 0, ult: 0, rivalUlt: 0, swapped: 0, chakra: 0 };
    this.copySnap();
    for (let i = 0; i < 2; i++) Object.assign(this.shown[i], this.snap[i]);
    document.body.classList.add('on-road');
    el('duel').classList.remove('hidden');
    el('duel-end').classList.add('hidden');
    this.started = start;
    this.combo = this.stop = this.slowmo = 0;
    for (const p of this.pops) p.t = 0;
    const picking = !start && !this.slot;
    el('duel-start').classList.toggle('hidden', !picking);
    if (picking) {
      const friend = [1, 2].some((i) => this.hooks.here(i));
      el('duel-start-note').textContent = friend
        ? 'A friend is in your room: they take the bot’s place. Any button starts.'
        : 'Press 1, 2 or 3. Host an online co-op room to duel a friend instead.';
      document.querySelectorAll('#duel-start [data-level]').forEach((b, i) => b.classList.toggle('chosen', i === this.bot.level));
    }
    this.say('Fight in the middle. Weapons wait at the rim and change every few seconds.', 4);
  }

  close(): void {
    if (!this.view) return;
    this.view.dispose();
    this.view = undefined;
    this.duel = null;
    document.body.classList.remove('on-road');
    el('duel').classList.add('hidden');
  }

  private copySnap(): void {
    this.duel!.fighters.forEach((f, i) => Object.assign(this.snap[i], { x: f.x, z: f.z, face: f.face }));
  }

  /** Host: the duel state. Guests: their controls, with press counters so a
   * dropped packet never loses a strike, and the host time they last saw. */
  fields(): SharedField[] {
    const state: SharedField = {
      key: 'duel',
      kind: 'host',
      get: () => (this.duel ? [this.serial, this.rival, ...this.duel.pack()] : []),
      set: (v) => {
        if (!Array.isArray(v) || !this.slot || v.length < 3) return;
        const data = v as number[];
        if (!Number.isFinite(data[0]) || ![0, 1, 2].includes(data[1])) return;
        if (!this.active || data[0] !== this.serial) this.open(data[0]);
        const d = this.duel!;
        const round = d.round;
        if (!d.unpack(data.slice(2))) return;
        this.rival = data[1];
        this.ack = d.time;
        this.copySnap();
        if (d.round !== round) for (let i = 0; i < 2; i++) Object.assign(this.shown[i], this.snap[i]);
      },
    };
    const players = [1, 2].map(
      (i): SharedField => ({
        key: 'duel' + i,
        kind: 'any',
        get: () => this.messages[i],
        set: (v) => {
          if (Array.isArray(v) && v.length <= 12 && v.every(Number.isFinite)) this.messages[i] = v as number[];
        },
      })
    );
    return [state, ...players];
  }

  suspend(): void {
    const s = this.slot;
    if (s && this.duel) this.messages[s] = [this.serial, 0, 0, 0, ...this.seq, this.spell, this.ack];
  }

  private say(line: string, time = 2.5): void {
    el('duel-message').textContent = line;
    this.notice = time;
  }

  private read(keys: Set<string>, jp: Set<string>, input: InputState | null): DuelOrders {
    const down = directions.map((pair) => Number(pair.some((k) => keys.has(k) || jp.has(k))));
    if (jp.has('KeyQ')) this.spell = (this.spell + 11) % 12;
    if (jp.has('KeyE')) this.spell = (this.spell + 1) % 12;
    let cast = jp.has('KeyF');
    const wheel = input?.wheelDelta ?? 0;
    if (wheel) this.spell = (this.spell + (wheel > 0 ? 1 : 11)) % 12;
    const f = this.duel?.fighters[Math.max(0, this.mine)];
    for (const code in QUICK) {
      if (!jp.has(code) || !f) continue;
      const pick = QUICK[code].find((s) => !f.cd[s]);
      if (pick === undefined) this.say('Those siddhis are still recovering.', 1.2);
      else {
        this.spell = pick;
        cast = true;
      }
    }
    SPELL_KEYS.forEach((k, i) => {
      if (jp.has(k)) {
        this.spell = i;
        cast = true;
      }
    });
    return Object.assign(this.orders, {
      x: down[1] - down[3],
      z: down[2] - down[0],
      attack: keys.has('Space') || jp.has('Space') || !!input?.mouseDown,
      dodge: jp.has('ShiftLeft') || jp.has('ShiftRight'),
      cast,
      spell: this.spell,
      guard: keys.has('KeyG'),
      charge: keys.has('KeyR'),
      ult: jp.has('KeyT'),
      lag: 0,
    });
  }

  /** The host turns a guest's message into orders, firing each counted press once. */
  private remote(i: number): DuelOrders {
    const [id, x, z, held, a, d, c, u, spell, ack] = this.messages[i];
    const o = Object.assign(this.guest, idleDuel());
    if (id !== this.serial) return o;
    const seen = this.seen[i];
    o.x = Math.sign(x);
    o.z = Math.sign(z);
    o.attack = !!(held & 1) || a > seen[0];
    o.guard = !!(held & 2);
    o.charge = !!(held & 4);
    o.ult = u > seen[3];
    o.dodge = d > seen[1];
    o.cast = c > seen[2];
    o.spell = Number.isInteger(spell) ? spell : 0;
    o.lag = Math.max(0, Math.min(MAX_REWIND, this.duel!.time - ack));
    seen[0] = Math.max(seen[0], a);
    seen[1] = Math.max(seen[1], d);
    seen[2] = Math.max(seen[2], c);
    seen[3] = Math.max(seen[3], u);
    return o;
  }

  /** Guest: move our own fighter immediately, and let the host's word win
   * only when we stand still or are knocked far off our guess. */
  private predict(dt: number, o: DuelOrders): void {
    const d = this.duel!,
      f = d.fighters[1],
      p = this.shown[1],
      s = this.snap[1],
      mag = Math.hypot(o.x, o.z);
    this.sprint = Math.max(0, this.sprint - dt);
    if (f.health && !f.bound && !f.stun && !d.pause && !d.ready && !(o.charge && !mag)) {
      if (mag && !this.sprint) p.face = Math.atan2(o.x, o.z);
      if (o.dodge && !f.roll) {
        this.sprint = 0.2;
        if (!mag) p.face = Math.atan2(d.fighters[0].x - p.x, d.fighters[0].z - p.z);
      }
      if (mag || this.sprint) {
        const stride = (this.sprint ? 19 : o.guard ? 2.4 : 6) * dt * (f.slow ? 0.45 : 1);
        p.x += Math.sin(p.face) * stride;
        p.z += Math.cos(p.face) * stride;
        const scale = (RADIUS - 0.4) / (Math.hypot(p.x, p.z) || 1);
        if (scale < 1) {
          p.x *= scale;
          p.z *= scale;
        }
      }
    }
    const error = Math.hypot(s.x - p.x, s.z - p.z);
    if (error > 1.6 || !f.health || d.pause) Object.assign(p, s);
    else if (!mag && !this.sprint) {
      p.x = damp(p.x, s.x, 8, dt);
      p.z = damp(p.z, s.z, 8, dt);
    }
    if (f.swing > 0) p.face = s.face;
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    const d = this.duel;
    if (!d || !this.view) return;
    const slot = this.slot,
      mine = this.mine,
      jp = input?.justPressed ?? empty,
      keys = input?.keys ?? empty;
    const me = this.read(keys, jp, input);
    if (!slot) {
      if (d.winner >= 0 && jp.has('Enter')) return this.open(Date.now(), true);
      this.rival = [1, 2].find((i) => this.hooks.here(i)) ?? 0;
      if (!this.started) {
        const pick = ['Digit1', 'Digit2', 'Digit3'].findIndex((k) => jp.has(k));
        if (pick >= 0) this.begin(pick);
        else if (jp.has('Enter')) this.begin(this.bot.level);
      } else {
        // Hit-stop freezes the blow for a beat; a knockout plays out slowly.
        const pause = d.pause;
        const step = this.stop > 0 ? dt * 0.05 : this.slowmo > 0 ? dt * 0.3 : dt;
        this.stop -= dt;
        this.slowmo -= dt;
        const other = this.rival ? this.remote(this.rival) : this.bot.decide(d, 1, step);
        d.tick(step, [me, other]);
        if (!pause && d.pause) this.slowmo = 0.9;
      }
    } else {
      if (me.attack && jp.has('Space')) this.seq[0]++;
      if (me.dodge) this.seq[1]++;
      if (me.cast) this.seq[2]++;
      if (me.ult) this.seq[3]++;
      const held = +(keys.has('Space') || !!input?.mouseDown) | (+me.guard << 1) | (+me.charge << 2);
      this.messages[slot] = [this.serial, me.x, me.z, held, ...this.seq, this.spell, this.ack];
      if (mine === 1) this.predict(dt, me);
      for (let i = 0; i < 2; i++) {
        const v = this.shown[i],
          s = this.snap[i];
        if (i !== mine) {
          v.x = damp(v.x, s.x, 15, dt);
          v.z = damp(v.z, s.z, 15, dt);
          v.face = s.face;
        }
        Object.assign(d.fighters[i], v);
      }
    }
    this.feedback(d, mine);
    this.hud(dt, d, mine);
    this.view.draw(renderer, dt, Math.max(0, mine), [-1, -1, -1], d, false, calm);
    this.drawPops(dt);
  }

  /** Screen shake, a brief freeze and a floating number at the hit. */
  private impact(x: number, z: number, amount: number, colour: number): void {
    this.view!.shake = Math.max(this.view!.shake, 0.18 + 0.1 * amount);
    if (!this.slot) this.stop = 0.05 + 0.025 * amount;
    const pop = this.pops.reduce((a, b) => (a.t < b.t ? a : b));
    Object.assign(pop, { x, z, t: 0.9 });
    pop.el.textContent = String(amount);
    pop.el.style.color = '#' + colour.toString(16).padStart(6, '0');
    pop.el.style.fontSize = `${22 + amount * 7}px`;
  }

  private banner(text: string, ms: number): void {
    const b = el('duel-count');
    b.textContent = text;
    b.animate([{ transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: ms });
  }

  private drawPops(dt: number): void {
    const cam = this.view!.camera,
      w = window.innerWidth,
      h = window.innerHeight;
    for (const p of this.pops) {
      if (p.t <= 0) {
        p.el.style.opacity = '0';
        continue;
      }
      p.t -= dt;
      this.scratch.set(p.x, 3.4 + (0.9 - p.t) * 1.6, p.z).project(cam);
      p.el.style.opacity = String(Math.min(1, p.t * 3));
      p.el.style.transform = `translate(${((this.scratch.x + 1) / 2) * w}px, ${((1 - this.scratch.y) / 2) * h}px) translate(-50%,-50%)`;
    }
  }

  private feedback(d: Duel, mine: number): void {
    const l = this.last,
      i = Math.max(0, mine),
      p = d.fighters[i],
      q = d.fighters[1 - i];
    if (p.health < l.health) {
      this.audio.playImpact(1);
      rumble(0.9, 220);
      this.impact(p.x, p.z, l.health - p.health, 0xff5a5a);
      el('duel-flash').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
      this.combo = 0;
    }
    if (q.health < l.rival) {
      this.audio.playImpact(Math.min(1, (l.rival - q.health) / 4));
      rumble(0.4, 90);
      this.impact(q.x, q.z, l.rival - q.health, 0xffe39a);
      this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
      this.comboTime = 1.4;
      if (this.combo > 1) {
        const c = el('duel-combo');
        c.textContent = `${this.combo} hit combo`;
        c.animate([{ transform: 'scale(1.5)', opacity: 1 }, { transform: 'scale(1)', opacity: 1 }, { opacity: 0 }], { duration: 1400 });
      }
    }
    const count = Math.ceil(d.ready - 0.4);
    if (d.ready && count !== this.lastReady && count > 0) this.audio.playPulse(440, 0.07, 'square');
    if (!d.ready && this.lastReady > 0) this.audio.playPulse(880, 0.09, 'square');
    this.lastReady = d.ready ? count : 0;
    if (d.round !== l.round) {
      this.view!.shake = 0.9;
      this.audio.playBreakoutRiser(3);
      this.banner(d.winner >= 0 ? 'K.O.' : 'K.O.', 1100);
    }
    if (p.weapon !== l.weapon && p.weapon) {
      this.audio.playPulse(660, 0.06, 'sine');
      this.say(WEAPONS[p.weapon].name);
    }
    if (p.cast > l.cast + 0.5) {
      this.audio.playLockChime(p.spell);
      this.say(ROADS[p.spell].spell + ' · ' + ROADS[p.spell].effect);
    }
    for (const f of d.fighters) {
      if (f.ult > 1.2) {
        this.view!.shake = 1.2;
        if (!this.slot) this.slowmo = Math.max(this.slowmo, 0.7);
      }
    }
    if (p.ult > l.ult) {
      this.banner('Ananta', 1200);
      this.audio.playBreakoutRiser(11);
    } else if (q.ult > l.rivalUlt) this.audio.playBreakoutRiser(5);
    if (p.swapped > l.swapped) {
      this.audio.playPulse(990, 0.06, 'sine');
      this.say('Substitution!', 1.2);
    }
    if (p.chakra >= 100 && l.chakra < 100) this.say('Ultimate ready · press T', 2);
    if (p.swing > l.swing) this.audio.playWhoosh();
    if (d.round !== l.round) {
      this.audio.playLockChime(d.round);
    }
    Object.assign(l, {
      health: p.health, rival: q.health, weapon: p.weapon, cast: p.cast, swing: p.swing, round: d.round,
      ult: p.ult, rivalUlt: q.ult, swapped: p.swapped, chakra: p.chakra,
    });
  }

  private hud(dt: number, d: Duel, mine: number): void {
    const i = Math.max(0, mine),
      names = [mine < 0 ? 'Host' : 'You', mine < 0 ? 'Rival' : this.slot || this.rival ? 'Rival' : 'Shadow bot'];
    [i, 1 - i].forEach((f, side) => {
      const p = d.fighters[f],
        w = WEAPONS[p.weapon];
      el(`duel-name${side}`).textContent = names[side ? 1 : 0];
      (el(`duel-hp${side}`) as HTMLElement).style.setProperty('--v', String(p.health / DUEL_HP));
      el(`duel-arm${side}`).textContent = w.name + (p.weapon ? ` · ${p.uses}` : '') + (p.ward ? ` · ward ${p.ward}` : '');
      (el(`duel-chakra${side}`) as HTMLElement).style.setProperty('--v', String(p.chakra / 100));
      el(`duel-chakra${side}`).classList.toggle('full', p.chakra >= 100);
      el(`duel-subs${side}`).textContent = '◆'.repeat(Math.floor(p.subs)) + '◇'.repeat(4 - Math.floor(p.subs));
      el(`duel-wins${side}`).textContent = '●'.repeat(d.score[f]) + '○'.repeat(WINS - d.score[f]);
    });
    el('duel-round').textContent = `Round ${Math.min(d.round + 1, 2 * WINS - 1)}`;
    const p = d.fighters[i];
    this.spellButtons.forEach((b, s) => {
      b.classList.toggle('chosen', s === this.spell);
      b.style.setProperty('--cd', String(p.cd[s] / 8));
      b.classList.toggle('dry', p.chakra < 25);
    });
    this.comboTime -= dt;
    el('duel-hp0').classList.toggle('low', d.fighters[i].health <= 3);
    const count = Math.ceil(d.ready - 0.4);
    if (d.ready && count !== this.shownCount) {
      this.shownCount = count;
      this.banner(count > 0 ? String(count) : 'Fight!', count > 0 ? 700 : 900);
      if (count === 3) el('duel-round').textContent = `Round ${d.round + 1}`;
    }
    if (!d.ready) this.shownCount = -1;
    el('duel-waiting').classList.toggle('hidden', !this.slot || d.time > 0);
    this.notice -= dt;
    if (this.notice < 0) el('duel-message').textContent = '';
    const over = d.winner >= 0;
    el('duel-end').classList.toggle('hidden', !over);
    if (over) {
      el('duel-result').textContent = mine < 0 ? 'Match over' : d.winner === i ? 'Victory' : 'Defeat';
      el('duel-again').classList.toggle('hidden', !!this.slot);
      el('duel-wait').classList.toggle('hidden', !this.slot);
    }
  }
}
