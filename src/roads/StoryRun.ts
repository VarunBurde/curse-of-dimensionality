import type { WebGLRenderer } from 'three';
import type { AudioHooks, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { rumble } from '../core/PadInput';
import { getBrowserStorage } from '../core/ProgressStore';
import { RANKS, RANK_NAMES } from '../core/roads/Style';
import { AMRTA_MAX, Climb, SPARKS_A_DROP, climbRank, idle, MODES, PARS, type Happening, type Orders } from '../core/story/Climb';
import type { Node } from '../core/story/Course';
import { FALLS, RETURNS, TALES } from '../core/story/Tale';
import { ClimbView, type Figure } from './ClimbView';
import { CLEAR, el, INTRO, PLAY } from './RoadHUD';
import { chapterHeading, storyInto } from '../core/Campaign';
import { Cutscene, results, spoken, type SceneReader } from '../ui/Cutscene';

interface Hooks {
  reader: SceneReader;
  onEnter: () => void;
  onMenu: () => void;
  /** Go to another world of the story (the host takes the team along). */
  onWorld: (dim: number) => void;
  /** Part of the journey: the summit's button carries on to the world's next part instead of the next climb. */
  onChain?: () => void;
  /** Part of the journey: the summit is reached (saved before its card is closed). */
  onSummit?: () => void;
  /** Drops of amṛta to carry (sādhana, solo only). */
  amrta?: () => number | undefined;
  slot: () => number;
  here: (slot: number) => boolean;
}
interface Saved {
  /** The furthest world opened. */
  reached: number;
  /** Where to carry on: world and tīrtha. */
  at: [number, number];
  best: Record<number, [rank: number, seconds: number]>;
}
const SAVE = 'cod.story';
const LAST = TALES.length - 1;
const empty = new Set<string>();

/** Said the first time each move is needed. */
const LESSONS: Partial<Record<Node['act'], string>> = {
  jump: 'Space to leap. Keep → held toward a ledge to catch it.',
  run: 'Leap in front of the painted wall and hold →: you run along it. Space springs off.',
  climb: 'Run at the face and leap. You climb it, catch the edge and pull yourself up.',
  kick: 'Two walls: run up one, press Space to kick to the other, and again. Keep → held.',
  vine: 'Leap for the hanging root. Hold → to swing higher; Space on the way up flies furthest.',
  axe: 'Paraśurāma’s axes. Watch the swing, then go.',
  thorns: 'Śālmali thorns. They shiver before they rise.',
  ferry: 'The stone rows from bank to bank. Leap as it comes to you.',
  plate: 'Lotus plates open the toraṇa. They must all burn at once.',
};

/** Story mode: twelve climbs, one for each world, alone or with friends. */
export class StoryRun {
  climb: Climb | null = null;
  private view?: ClimbView;
  dim = 0;
  page = INTRO;
  private serial = 0;
  private figures: (Figure | null)[] = [null, null, null];
  private messages: number[][] = [[], [], []];
  private store = getBrowserStorage();
  private subs: string[] = [];
  private subT = 0;
  private note = 0;
  private guide = 0;
  private told = new Set<string>();
  private lastStep = -1;
  private jumped = false;
  private drops = -1;
  private stuck = 0;
  /** Sparks gathered without a pause, and how long the run still counts. */
  private run = 0;
  private runT = 0;
  private shownSparks = -1;
  private scene: Cutscene;

  constructor(
    private audio: AudioHooks,
    input: InputManager,
    private hooks: Hooks
  ) {
    this.scene = new Cutscene(el('story-slate'), hooks.reader);
    el('story-menu').onclick = el('story-pause').onclick = hooks.onMenu;
    el('story-play').onclick = () => this.advance();
    for (const b of document.querySelectorAll<HTMLButtonElement>('#story [data-press]')) {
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

  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }

  /** Opened as one part of a journey world (see hooks.onChain), not from the story menu. */
  chained = false;

  // ── progress ───────────────────────────────────────────────────────────
  /** Whether this world's climb has ever been finished. */
  cleared(dim: number): boolean {
    return !!this.saved().best[dim];
  }
  saved(): Saved {
    const whole = (v: unknown, top: number) => (Number.isInteger(v) ? Math.max(-1, Math.min(top, v as number)) : -1);
    try {
      const v = JSON.parse(this.store?.getItem(SAVE) ?? '{}') as Partial<Saved>;
      return {
        reached: Math.max(0, whole(v.reached, LAST)),
        at: Array.isArray(v.at) ? [Math.max(0, whole(v.at[0], LAST)), whole(v.at[1], 9)] : [0, -1],
        best: v.best && typeof v.best === 'object' ? v.best : {},
      };
    } catch {
      return { reached: 0, at: [0, -1], best: {} };
    }
  }
  private write(change: Partial<Saved>): void {
    try {
      this.store?.setItem(SAVE, JSON.stringify({ ...this.saved(), ...change }));
    } catch {
      /* private mode: progress lasts the session */
    }
  }

  open(dim: number, tirtha = -1, serial = Date.now()): void {
    this.hooks.onEnter();
    this.view?.dispose();
    this.dim = Math.max(0, Math.min(LAST, dim));
    this.serial = serial;
    this.messages = [[], [], []];
    this.figures = [null, null, null];
    const c = (this.climb = new Climb(this.dim, this.hooks.amrta?.()));
    if (tirtha >= 0 && tirtha < c.course.tirthas.length) {
      c.tirtha = tirtha;
      c.comeBack();
      c.events.length = 0;
    }
    this.view = new ClimbView(c);
    this.subs = [];
    this.subT = 0;
    this.say('', 0);
    this.lastStep = -1;
    this.drops = this.shownSparks = -1;
    this.guide = this.stuck = 0;
    document.body.classList.add('on-road');
    el('story').classList.remove('hidden');
    this.show(INTRO);
  }
  close(): void {
    this.chained = false;
    if (!this.view) return;
    this.scene.stop();
    this.view.dispose();
    this.view = undefined;
    this.climb = null;
    el('story').classList.add('hidden');
    document.body.classList.remove('on-road');
  }
  /** In a menu while friends play on: stand still where you are. */
  suspend(): void {
    if (this.climb) this.report();
  }

  // ── cards ──────────────────────────────────────────────────────────────
  private show(page: number): void {
    this.page = page;
    this.scene.stop();
    this.subs.length = this.subT = 0;
    el('story-sub').classList.remove('on');
    const tale = TALES[this.dim],
      c = this.climb!,
      guest = !!this.slot,
      resumed = c.tirtha >= 0;
    el('story-slate').classList.toggle('hidden', page === PLAY);
    el('story').classList.toggle('reading', page !== PLAY);
    if (page === PLAY) {
      if (!resumed) this.say(`E · ${tale.power}. ${tale.how}`, 8);
      return;
    }
    el('story-chapter').textContent = this.chained
      ? `${chapterHeading(this.dim).chapter} · the climb`
      : `Story mode · ${this.dim}D` + (guest || page === CLEAR ? '' : '  ·  ← → another world');
    el('story-name').textContent = tale.title;
    const best = this.saved().best[this.dim];
    let lines: string[];
    let how: string;
    let card: HTMLElement[] = [];
    if (page === CLEAR) {
      const rank = climbRank(c.time, PARS[this.dim], c.falls);
      lines = [tale.ending];
      how = '';
      card = [
        results(RANKS[rank], RANK_NAMES[rank], [
          ['Time', clock(c.time)],
          ['Falls', String(c.falls)],
          ['Turns of the wheel', String(c.turns)],
          ['Sparks', `${c.sparks} of ${c.course.sparks.length}`],
        ]),
      ];
      if (!best || rank > best[0] || (rank === best[0] && c.time < best[1])) {
        this.write({ best: { ...this.saved().best, [this.dim]: [rank, Math.round(c.time)] } });
        if (best) how = 'Your best yet.';
      }
      if (this.dim < LAST) this.write({ reached: Math.max(this.saved().reached, this.dim + 1), at: [this.dim + 1, -1] });
      else this.write({ at: [0, -1] });
      if (this.chained && !guest) this.hooks.onSummit?.();
      this.audio.playBreakoutRiser(this.dim);
    } else {
      lines = resumed ? [`Nārada: ${this.dim}D again. The water kept your place.`] : this.chained ? [storyInto(this.dim, 'climb'), ...tale.opening] : tale.opening;
      how = `E · ${tale.power}, lent by ${tale.lender}. ${tale.how}` + (best ? ` Best: ${RANKS[best[0]] ?? ''}, ${clock(best[1])}.` : '');
    }
    el('story-lines').replaceChildren(
      ...(resumed && page !== CLEAR
        ? lines.map((line) => {
            const p = document.createElement('p');
            p.append(...speech(line));
            return p;
          })
        : card)
    );
    if (!resumed || page === CLEAR) this.scene.play(lines);
    el('story-how').textContent = how;
    el('story-play').textContent = guest ? 'Waiting for the host' : page === CLEAR ? (this.chained ? 'Carry on' : this.dim < LAST ? `Climb to ${this.dim + 1}D` : 'Home') : resumed ? 'Carry on' : 'Begin';
    (el('story-play') as HTMLButtonElement).disabled = guest;
  }
  private advance(): void {
    if (!this.active || this.slot || this.page === PLAY || this.scene.talking) return;
    if (this.page === CLEAR) {
      if (this.chained && this.hooks.onChain) this.hooks.onChain();
      else if (this.dim < LAST) this.hooks.onWorld(this.dim + 1);
      else this.hooks.onMenu();
      return;
    }
    this.write({ at: [this.dim, this.climb!.tirtha], reached: Math.max(this.saved().reached, this.dim) });
    this.jumped = true;
    this.show(PLAY);
  }
  private say(text: string, seconds = 3): void {
    el('story-message').textContent = text;
    this.note = seconds;
  }
  private speak(line: string): void {
    if (this.subs.length < 3) this.subs.push(line);
  }

  // ── friends ────────────────────────────────────────────────────────────
  private report(): void {
    const r = this.climb!.me;
    const right = -Math.cos(r.face) * -r.nx + Math.sin(r.face) * -r.nz;
    const f: Figure = {
      x: r.x, y: r.y, z: r.z, face: r.face, mode: MODES.indexOf(r.mode), speed: Math.hypot(r.vx, r.vz),
      side: r.mode === 'wall' ? Math.sign(right) : r.mode === 'free' && !r.grounded && r.coyote === 0 ? 2 : 0, small: r.small,
    };
    this.figures[this.slot] = f;
    this.messages[this.slot] = [this.serial, f.x, f.y, f.z, f.face, f.mode, f.speed, f.side, +f.small, +(r.still > 0)];
  }
  private meet(dt: number): void {
    const c = this.climb!;
    c.others.length = 0;
    c.held = false;
    for (let i = 0; i < 3; i++) {
      if (i === this.slot) continue;
      const m = this.messages[i],
        old = this.figures[i];
      if (!this.hooks.here(i) || m[0] !== this.serial) {
        this.figures[i] = null;
        continue;
      }
      // Friends arrive fifteen times a second; glide between.
      const k = old && Math.hypot(m[1] - old.x, m[3] - old.z) < 6 ? 1 - Math.exp(-14 * dt) : 1,
        f = old ?? ({} as Figure);
      f.x = k === 1 ? m[1] : f.x + (m[1] - f.x) * k;
      f.y = k === 1 ? m[2] : f.y + (m[2] - f.y) * k;
      f.z = k === 1 ? m[3] : f.z + (m[3] - f.z) * k;
      [f.face, f.mode, f.speed, f.side] = [m[4], m[5], m[6], m[7]];
      f.small = !!m[8];
      this.figures[i] = f;
      if (MODES[f.mode] !== 'fallen') c.others.push(f);
      else c.others.push({ x: 0, y: -999, z: 0 }); // counted in the team, standing on nothing
      c.held ||= !!m[9];
    }
  }
  fields(): SharedField[] {
    const world: SharedField = {
      key: 'story',
      kind: 'host',
      get: () => (this.climb ? [this.serial, this.dim, this.page, this.climb.clock, this.climb.open, this.climb.tirtha] : []),
      set: (v) => {
        if (!Array.isArray(v) || !this.slot) return;
        const data = v as number[];
        if (!data.length) return this.close(); // the host has left the story
        if (data.length !== 6 || !data.every(Number.isFinite)) return;
        const [serial, dim, page, time, open, tirtha] = data;
        if (![dim, open, tirtha].every(Number.isInteger) || dim < 0 || dim > LAST || ![INTRO, PLAY, CLEAR].includes(page)) return;
        if (!this.climb || serial !== this.serial) this.open(dim, tirtha, serial);
        const c = this.climb!;
        if (page !== this.page) this.show(page);
        // The host keeps the drum. Small slips are left alone, so nothing under your feet jerks.
        if (Math.abs(time - c.clock) > 0.12) c.clock = time;
        c.unlock(open);
        if (tirtha > c.tirtha && tirtha < c.course.tirthas.length) c.reach(tirtha);
      },
    };
    const players = [0, 1, 2].map(
      (i): SharedField => ({
        key: 'story' + i,
        kind: 'any',
        get: () => this.messages[i],
        set: (v) => {
          if (i !== this.slot && Array.isArray(v) && v.length === 10 && v.every(Number.isFinite) && MODES[v[5] as number]) this.messages[i] = v as number[];
        },
      })
    );
    return [world, ...players];
  }

  // ── play ───────────────────────────────────────────────────────────────
  private orders(keys: Set<string>, jp: Set<string>): Orders {
    const o = idle(),
      any = (...codes: string[]) => codes.some((k) => keys.has(k));
    // 2.5D: → is on along the way, ← back along it, whichever way the stairs run.
    const c = this.climb!,
      [fx, fz] = c.ahead,
      up = any('KeyW', 'ArrowUp') && (c.me.mode === 'ledge' || c.me.mode === 'climb');
    let go = +any('KeyD', 'ArrowRight') - +any('KeyA', 'ArrowLeft');
    if (up) go = -Math.sign(c.me.nx * fx + c.me.nz * fz);
    o.x = fx * go;
    o.z = fz * go;
    // The press that closed a card must not also leap.
    o.jump = jp.has('Space') && !this.jumped;
    this.jumped = false;
    o.power = jp.has('KeyE');
    o.letGo = ['ShiftLeft', 'ShiftRight', 'KeyS', 'ArrowDown'].some((k) => jp.has(k));
    o.rewind = keys.has('KeyQ');
    return o;
  }

  private lesson(): void {
    const c = this.climb!,
      n = c.course.route[Math.min(c.course.route.length - 1, c.step + 1)];
    if (c.step === this.lastStep) return;
    this.lastStep = c.step;
    this.stuck = 0;
    const text = LESSONS[n.act];
    if (!text || this.told.has(n.act)) return;
    this.told.add(n.act);
    this.say(n.act === 'plate' ? `${text} ${this.plateHelp()}` : text, 6);
  }
  private plateHelp(): string {
    const c = this.climb!;
    if (c.team > 1) return `One plate each: ${c.needed} of you at the same moment.`;
    return this.dim === 3 ? 'Leave Chāyā on one with E, and stand on the other.' : 'Each burns for ten breaths after you step off.';
  }

  private happened(e: Happening): void {
    const c = this.climb!,
      v = this.view!,
      a = this.audio;
    switch (e) {
      case 'jump': a.playWhoosh(); v.puff(5); break;
      case 'swish': a.playWhoosh(); break;
      case 'sail': a.playWhoosh(); a.playTwoTones(523, 784, 0.35, 0.09); v.puff(12, 0xffd884, 1.2); rumble(0.25, 90); break;
      case 'kick': a.playWhoosh(); a.playImpact(0.12); v.puff(6); break;
      case 'land': a.playImpact(0.1); v.puff(9); break;
      case 'spark':
        // A run of sparks climbs the scale; stop, and it starts again.
        this.run = this.runT > 0 ? Math.min(14, this.run + 1) : 0;
        this.runT = 0.9;
        a.playPulse(523 * 2 ** ([0, 2, 4, 7, 9][this.run % 5] / 12 + Math.floor(this.run / 5)), 0.045, 'sine');
        v.puff(4, 0xffd884, 0.8);
        break;
      case 'full': a.playPulse(1046, 0.1, 'sine'); this.say(`${SPARKS_A_DROP} sparks: a drop of amṛta.`, 2.5); break;
      case 'wall': a.playPulse(196, 0.05, 'triangle'); break;
      case 'ledge': case 'vine': a.playPulse(262, 0.07, 'triangle'); rumble(0.2, 60); break;
      case 'crumble': a.playPulse(92, 0.08, 'sawtooth'); break;
      case 'plate': a.playPulse(587, 0.12, 'sine'); break;
      case 'drop': a.playPulse(1046, 0.1, 'sine'); this.say('A drop of amṛta: one more turn of the wheel.', 2.5); break;
      case 'power': a.playPulse(440 + 22 * this.dim, 0.12, 'sine'); v.warp = 0.16; break;
      case 'deny': a.playPulse(130, 0.08, 'square'); if (this.dim === 7) this.say('Stand on a river stone to fold.', 2); break;
      case 'rewind': a.playPulse(330, 0.12, 'sine'); v.warp = 0.5; break;
      case 'gate': a.playLockChime(this.dim); v.punch = 0.6; v.shake = 1; this.say('The toraṇa opens.', 2.5); break;
      case 'tirtha':
        a.playLockChime(c.tirtha);
        this.say('Tīrtha. You will come back here if you fall.', 3);
        this.speak(TALES[this.dim].tirthas[c.tirtha] ?? '');
        if (!this.slot) this.write({ at: [this.dim, c.tirtha] });
        break;
      case 'surge':
        // The set piece: the way behind you starts to drown. Run for the summit.
        a.playBreakoutRiser(this.dim);
        rumble(0.6, 400);
        v.shake = 2;
        v.warp = 0.35;
        {
          const ch = TALES[this.dim].chase;
          this.say(`${ch.name[0].toUpperCase()}${ch.name.slice(1)} is coming. Run for the summit!`, 4);
          this.speak(ch.warning);
        }
        break;
      case 'fall': case 'axe': case 'thorns': case 'tide':
        this.hooks.reader.stopSpeaking();
        a.playErrorThud();
        a.playImpact(0.8);
        rumble(0.8, 220);
        v.punch = 1;
        v.shake = 2.5;
        this.subs.length = 0;
        this.subT = 0;
        this.speak(e === 'tide' ? `Nārada: ${TALES[this.dim].chase.name[0].toUpperCase()}${TALES[this.dim].chase.name.slice(1)} took you. Forgetting is patient, Ajita. Be quicker than it.` : FALLS[c.falls % FALLS.length]);
        break;
      case 'return':
        this.hooks.reader.stopSpeaking();
        this.subs.length = 0;
        this.subT = 0;
        this.speak(RETURNS[c.falls % RETURNS.length]);
        v.snap();
        break;
    }
  }

  private subtitles(dt: number): void {
    if (this.page !== PLAY) return;
    this.subT -= dt;
    if (this.subT > 0 || this.hooks.reader.speaking) return;
    const next = this.subs.shift(),
      box = el('story-sub');
    box.classList.toggle('on', !!next);
    if (!next) return;
    box.replaceChildren(...speech(next));
    this.hooks.reader.readScene(next);
    this.subT = Math.min(7, 2.2 + next.length * 0.045);
  }

  private hud(): void {
    const c = this.climb!,
      r = c.me,
      tale = TALES[this.dim];
    el('story-small').textContent = `${this.dim}D · The climb`;
    el('story-title').textContent = tale.title;
    if (c.amrta !== this.drops) {
      this.drops = c.amrta;
      el('story-drops').replaceChildren(
        ...Array.from({ length: AMRTA_MAX }, (_, i) => {
          const d = document.createElement('i');
          d.className = i < c.amrta ? 'full' : '';
          return d;
        })
      );
      el('story-drops').setAttribute('aria-label', `${c.amrta} drops of amṛta`);
    }
    if (c.sparks !== this.shownSparks) el('story-sparks').textContent = `✦ ${(this.shownSparks = c.sparks)}`;
    el('story-way').style.width = (100 * c.step) / (c.course.route.length - 1) + '%';
    const state =
      this.dim === 0 ? (r.ring ? `held ${r.ring.toFixed(1)}` : r.cool ? 'resting' : 'ready')
      : this.dim === 5 ? (r.still ? `still ${r.still.toFixed(1)}` : r.cool ? 'resting' : 'ready')
      : this.dim === 4 ? `sheet ${r.layer + 1} of 3`
      : this.dim === 11 ? (r.layer ? 'breath in' : 'breath out')
      : this.dim === 8 ? `${r.stones} stones`
      : this.dim === 9 ? (r.light ? 'light' : 'heavy')
      : this.dim === 10 ? (r.small ? 'tiny' : 'full size')
      : '';
    el('story-power').textContent = tale.power + (state ? ` · ${state}` : '');
    const fallen = r.mode === 'fallen';
    el('story').classList.toggle('fallen', fallen);
    el('story').classList.toggle('turning', c.rewinding);
    el('story-fall').textContent = !fallen ? '' : c.amrta ? 'Hold Q to turn the wheel of time back · Space to return to the tīrtha' : 'No amṛta left: back to the tīrtha…';
    const open = c.course.gates.findIndex((g, i) => !(c.open & (1 << i)) && Math.hypot(g.plates[2].x - r.x, g.plates[2].z - r.z) < 13);
    if (open >= 0) {
      const from = c.course.gates.slice(0, open).reduce((n, g) => n + g.plates.length, 0);
      const lit = c.lit.slice(from, from + 3).filter(Boolean).length;
      el('story-goal').textContent = `Lotus plates: ${Math.min(lit, c.needed)} of ${c.needed}. ${this.plateHelp()}`;
    } else
      el('story-goal').textContent = Math.hypot(c.course.exit.x - r.x, c.course.exit.z - r.z) < 3 && c.team > 1 ? 'Wait here for your friends.' : 'Climb to the light.';
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    if (!this.climb || !this.view) return;
    const jp = input?.justPressed ?? empty,
      keys = input?.keys ?? empty;
    if (input && (input.mouseDown || input.mouseDelta.lengthSq())) this.view.look(input.mouseDelta.x, input.mouseDelta.y, dt);
    else this.view.look(0, 0, dt);
    this.meet(dt);
    if (this.page === PLAY) {
      const c = this.climb;
      c.update(dt, this.orders(keys, jp));
      for (const e of c.events) this.happened(e);
      c.events.length = 0;
      this.lesson();
      this.stuck += dt;
      if (jp.has('KeyH')) this.guide = 6;
      if (this.stuck > 40) {
        this.stuck = 0;
        this.guide = 6;
        this.say('The motes show the way. H calls them again.', 4);
      }
      if (!this.slot && c.home) {
        this.report();
        this.show(CLEAR);
      }
    } else if (this.scene.update(dt, jp)) {
      // the scene has the keys
    } else if (!this.slot) {
      const turn = +jp.has('ArrowRight') - +jp.has('ArrowLeft');
      if (turn && this.page === INTRO && !this.chained) return this.hooks.onWorld((this.dim + turn + TALES.length) % TALES.length);
      if (jp.has('Enter') || jp.has('Space')) this.advance();
    }
    if (!this.climb || !this.view) return;
    this.report();
    this.subtitles(dt);
    this.note -= dt;
    this.guide -= dt;
    this.runT -= dt;
    if (this.note <= 0) el('story-message').textContent = '';
    this.hud();
    this.view.draw(renderer, dt, this.slot, this.figures, this.guide, calm);
  }
}

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function speech(line: string): (string | HTMLElement)[] {
  const [name, words] = spoken(line);
  if (!name) return [words];
  const who = document.createElement('b');
  who.textContent = name;
  return [who, ' ' + words];
}
