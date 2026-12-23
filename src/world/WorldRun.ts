import type { WebGLRenderer } from 'three';
import type { AudioHooks, Footing, InputState, SharedField } from '../core/types';
import type { InputManager } from '../core/InputManager';
import { rumble } from '../core/PadInput';
import { getBrowserStorage } from '../core/ProgressStore';
import { Explorer, MODES, still, type Did, type Friend, type Wish } from '../core/world/Explorer';
import { MARKS, Realm, folkNear, type Told } from '../core/world/Realm';
import { LORE, STONES, WITH } from '../core/world/Ascents';
import { ASCENT_SITES, ground, terrainAt, townAt } from '../core/world/Land';
import { CAMPS, type Target } from '../core/world/Camps';
import { Fight, type Fought } from '../core/world/Fight';
import { FOLK, QUESTS, SEEDS, STEEDS } from '../core/world/Towns';
import { PLAYER_COLORS } from '../net/CoopSession';
import { el } from '../roads/RoadHUD';
import { readingTime, spoken } from '../ui/Cutscene';
import { WorldView, type Figure } from './WorldView';
import { mapSpan, paintMap } from './WorldArt';

interface Hooks {
  onEnter: () => void;
  onMenu: () => void;
  /** The journey's own ascent has been lit: on to the world's next part. */
  onChain: () => void;
  /** …and is saved the moment it is lit. */
  onSummit: () => void;
  slot: () => number;
  here: (slot: number) => boolean;
}
const SAVE = 'cod.world';
const empty = new Set<string>();
const FIELDS = 14 + STONES * 3;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The open world: one land, twelve ascents, alone or with friends. */
export class WorldRun {
  realm: Realm | null = null;
  me: Explorer | null = null;
  fight: Fight | null = null;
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
  private subT = 0;
  private note = 0;
  private saveT = 0;
  private stepT = 0;
  private place = '';
  private targets: Target[] = [];
  /** Alone, time itself takes the weight of a blow. */
  private freeze = 0;
  private slow = 0;
  private held = false;
  private map?: HTMLCanvasElement;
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
    el('world-chart').onclick = (e) => this.travel(e as MouseEvent);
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
      if (this.active && !this.big && matchMedia('(pointer:fine)').matches) void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    });
  }

  get active(): boolean {
    return !!this.view;
  }
  private get slot(): number {
    return this.hooks.slot();
  }

  // ── what is kept ───────────────────────────────────────────────────────
  private saved(): { marks?: unknown; at?: [number, number] } {
    try {
      const v = JSON.parse(this.store?.getItem(SAVE) ?? '{}') as { marks?: unknown; at?: [number, number] };
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }
  private save(): void {
    if (!this.realm || !this.me) return;
    try {
      this.store?.setItem(SAVE, JSON.stringify({ marks: this.realm.save(), at: [Math.round(this.me.x), Math.round(this.me.z)] }));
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
    this.freeze = this.slow = 0;
    this.early = [];
    me.taken = (i) => this.figures.some((f, k) => k !== this.slot && f?.steed === i);
    if (dim >= 0) {
      // The journey takes you there whatever is lit: those before it are behind you already.
      for (let d = 0; d < dim; d++) if (!r.lit(d)) r.light(d);
      this.goTo(dim);
    } else if (Array.isArray(kept.at) && kept.at.every(Number.isFinite) && Math.hypot(...kept.at) < 320 && ground(...kept.at) > -1 && !r.near(...kept.at).length) me.put(kept.at[0], ground(...kept.at), kept.at[1]);
    r.update(1e-4);
    r.told.length = 0;
    this.view = new WorldView(r, me);
    if (dim >= 0) this.face(dim);
    this.subs = [];
    this.subT = this.note = this.saveT = 0;
    this.place = '';
    this.seen.clear();
    this.bigMap(false);
    document.body.classList.add('on-road');
    el('world').classList.remove('hidden');
    el('world-carry').classList.add('hidden');
    this.audio.setDimensionAmbience(3);
    if (dim >= 0 && r.lit(dim)) {
      this.finish(); // lit on an earlier walk: nothing left to wait for
      this.say(`${LORE[dim].name} already burns. Climb it again, or carry on the journey.`, 6);
    } else if (dim >= 0) this.say(`${LORE[dim].name} stands before you.`, 5);
    else if (!r.lit(0)) {
      this.speak('Nārada: All of it is yours to walk, little spark. No road, no walls. Only things worth climbing.');
      this.speak('Nārada: Start with the drum hill, north-east of the village. The blue light. I shall be listening.');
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
    this.save();
    this.view.dispose();
    this.view = undefined;
    this.realm = null;
    this.me = this.fight = null;
    if (document.pointerLockElement) document.exitPointerLock();
    el('world').classList.add('hidden');
    document.body.classList.remove('on-road');
  }
  suspend(): void {
    if (this.view) this.report();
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
      f: Figure = { x: m.x, y: m.y, z: m.z, face: m.face, mode: MODES.indexOf(m.mode), speed: m.speed, small: m.small, flip: m.flip, layer: m.layer, steed: m.steed, swing: this.fight!.swing ? this.fight!.combo * 10 + this.fight!.swing : 0, roll: this.fight!.roll, down: this.fight!.down > 0 },
      stones = this.realm!.stones[this.slot],
      out = [this.serial, f.x, f.y, f.z, f.face, f.mode, f.speed, +f.small, +f.flip, f.layer, f.steed];
    this.figures[this.slot] = f;
    for (let i = 0; i < STONES; i++) out.push(stones[i]?.x ?? 0, stones[i]?.y0 ?? -999, stones[i]?.z ?? 0);
    out.push(f.swing, f.roll, +f.down);
    this.messages[this.slot] = out;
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
      if (f.steed >= 0 && f.steed === me.steed && i < this.slot) me.dismount();
      this.figures[i] = f;
      // Judged by where they said they are, not by where the picture has caught up to.
      const o = (this.others[i] ??= { x: 0, y: 0, z: 0, mode: 'walk', layer: 0, small: false, flip: false });
      [o.x, o.y, o.z, o.layer, o.small, o.flip] = [m[1], m[2], m[3], m[9], !!m[7], !!m[8]];
      o.mode = MODES[m[5]] ?? 'walk';
      o.down = f.down;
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
          if (MODES[m[5]] && [0, 1, 2].includes(m[9]) && Number.isInteger(m[10]) && m[10] >= -1 && m[10] < STEEDS.length) this.messages[i] = m;
        },
      })
    );
    const foes: SharedField = {
      key: 'worldFoes',
      kind: 'host',
      get: () => this.realm?.camps.report() ?? [],
      set: (v) => {
        if (this.slot && this.realm && Array.isArray(v)) this.realm.camps.hear(v as number[]);
      },
    };
    return [world, marks, foes, ...players];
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
    w.aim = this.view!.look;
    return w;
  }

  update(dt: number, input: InputState | null, renderer: WebGLRenderer, calm: boolean): void {
    if (!this.realm || !this.view || !this.me) return;
    const jp = input?.justPressed ?? empty,
      me = this.me,
      r = this.realm,
      fight = this.fight!;
    me.slot = this.slot;
    if (!me.friends.length) {
      if ((this.freeze -= dt) > 0) dt *= 0.06;
      else if ((this.slow -= dt) > 0) dt *= 0.32;
    }
    const mapping = this.big; // (the press that picks a light must not also jump there)
    if (jp.has('Tab')) this.bigMap(!this.big);
    else if (this.big) this.choose(jp);
    if (input) this.view.turn(input.mouseDelta.x, input.mouseDelta.y, input.wheelDelta ?? 0);
    this.meet(dt);
    r.update(dt);
    const w = input && !mapping && !this.big ? this.wish(input.keys, jp) : still();
    if (w.power) {
      const who = me.grounded ? folkNear(me.x, me.y, me.z) : -1;
      if (who >= 0) {
        w.power = false;
        this.talk(who);
      }
    }
    const free = !!input && !mapping && !this.big;
    // A captured mouse strikes; a finger on the glass only looks around.
    fight.update(dt, { x: w.x, z: w.z, strike: free && (jp.has('KeyR') || (!!input?.mouseJustClicked && this.held)), dodge: free && jp.has('KeyC') && me.mode === 'walk' });
    this.held = document.pointerLockElement === this.canvas;
    if (fight.down) Object.assign(w, still());
    me.update(dt, w);
    if (!this.realm) return;
    this.targets.length = 0;
    this.targets.push({ slot: this.slot, x: me.x, y: me.y, z: me.z, down: fight.down > 0 });
    this.figures.forEach((f, i) => f && i !== this.slot && this.targets.push({ slot: i, x: f.x, y: f.y, z: f.z, down: f.down }));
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
    if ((this.saveT += dt) > 10) {
      this.saveT = 0;
      this.save();
    }
    this.hud(dt);
    this.view.draw(renderer, dt, this.slot, this.figures, calm);
  }

  private say(text: string, seconds = 3.5): void {
    el('world-message').textContent = text;
    this.note = seconds;
  }
  private speak(line: string): void {
    if (this.subs.length < 5) this.subs.push(line);
  }
  private subtitles(dt: number): void {
    this.subT -= dt;
    const box = el('world-sub');
    if (this.subT > 0) return;
    const line = this.subs.shift();
    box.classList.toggle('on', !!line);
    if (!line) return;
    const [who, words] = spoken(line),
      b = document.createElement('b');
    b.textContent = who;
    box.replaceChildren(b, words);
    this.subT = readingTime(line);
  }

  /** The beginning, middle and end of what people ask. */
  private talk(i: number): void {
    const r = this.realm!,
      who = FOLK[i],
      q = r.questOf(i),
      stage = q < 0 ? 3 : r.questStage(q);
    this.subs.length = 0;
    this.subT = 0;
    this.audio.playPulse(520, 0.05, 'sine');
    if (q >= 0 && stage === 2) {
      r.endQuest(q);
      return this.speak(QUESTS[q].thanks);
    }
    if (q >= 0 && (stage === 0 || (stage === 1 && r.questLeft(q) < 0))) {
      r.beginQuest(q);
      return this.speak(QUESTS[q].ask);
    }
    if (stage === 1) return this.speak(`${who.name}: ${QUESTS[q].limit ? 'Go, go! It will not wait.' : 'Not yet? No hurry. Some hurry.'}`);
    const lines = r.lights >= 4 ? [who.later, ...who.says] : who.says,
      key = 'talk' + i,
      n = [...this.seen].filter((k) => k.startsWith(key + ':')).length;
    this.seen.add(`${key}:${n}`);
    this.speak(`${who.name}: ${lines[n % lines.length]}`);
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
      name = a ? LORE[a.dim].name : town?.name ?? '';
    if (name === this.place) return;
    this.place = name;
    if (!name) return;
    const card = el('world-place');
    card.innerHTML = '';
    const over = document.createElement('small'),
      h = document.createElement('strong');
    over.textContent = a ? `${a.dim}D · ascent` : 'You have come to';
    h.textContent = name;
    card.append(over, h);
    card.classList.remove('on');
    void card.offsetWidth;
    card.classList.add('on');
    if (!a) return;
    if (!r.open(a.dim)) return this.say(this.sealed(a.dim), 5);
    if (!this.seen.has('come' + a.dim) && !r.lit(a.dim)) {
      this.seen.add('come' + a.dim);
      this.speak(LORE[a.dim].come);
    }
    this.say(LORE[a.dim].how, 9);
  }

  private told(t: Told): void {
    const v = this.view!,
      me = this.me!;
    if (t.kind === 'lit') {
      const s = this.realm!.ascents[t.dim].summit;
      v.burst(s.x, s.y + 1, s.z, 0xffd070, 90, 7);
      v.warp = 1;
      this.audio.playBreakoutRiser(t.dim);
      rumble(0.8, 400);
      this.speak(LORE[t.dim].lit);
      const n = this.realm!.lights;
      this.say(n === 12 ? 'All twelve lights burn. The land is awake.' : `${LORE[t.dim].name} is lit. ${n} of 12. From the map (Tab) you can now return here at once.`, 8);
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
    } else if (t.kind === 'drum') {
      this.audio.playImpact(0.7);
      const p = this.realm!.ascents[0];
      if (Math.hypot(p.x - me.x, p.z - me.z) < 60) v.shake = 0.5;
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
      spark = (c: number, n: number, k: number) => v.burst(at.x, ground(at.x, at.z) + 1.2, at.z, c, n, k),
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
        this.say(me.friends.length ? 'A captain guards whoever is in front. One of you hold its eye, the other go round.' : 'A captain guards its front. Dodge (C) through its blow and it is left open.', 4);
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
        a.playImpact(0.8);
        weigh(0.08, 1.2, 0.9);
        el('world-hurt').classList.add('on');
        requestAnimationFrame(() => requestAnimationFrame(() => el('world-hurt').classList.remove('on')));
        break;
      case 'up': a.playLockChime(2); v.burst(me.x, me.y + 0.8, me.z, 0xc8ff8a, 24); this.say('Up again.', 2); break;
      case 'wake': v.snap(); v.warp = 0.8; this.speak('Nārada: You lay down in the wrong place. I moved you. The doubts are still there, and so are you.');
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
      case 'thud': a.playImpact(0.6); puff(0xd8c8a8, 18); v.shake = 0.8; rumble(0.6, 150); break;
      case 'splash': a.playWhoosh(); puff(0xc8f0ff, 24); break;
      case 'grab': case 'top': a.playFootstep('stone', 0.4); break;
      case 'tired': this.say('Out of breath. Rest on your feet a moment.'); a.playErrorThud(); break;
      case 'thrown': this.say('The shiver threw you off. Jump as the gold reaches you.', 4); a.playImpact(0.9); v.shake = 1; rumble(0.9, 200); break;
      case 'sheet': case 'paint': case 'fold': case 'flip': v.warp = 0.55; a.playPulse(d === 'fold' ? 330 : 440, 0.1, 'triangle'); puff(0xb8d8ff, 18); break;
      case 'small': case 'grown': a.playPulse(d === 'small' ? 880 : 300, 0.09, 'sine'); puff(0xffc8e0, 20); break;
      case 'stone': a.playImpact(0.35); break;
      case 'mount': a.playFootstep(foot, 1); break;
      case 'rest': this.say('Resting place. Q brings you back here if you fall.'); a.playPulse(560, 0.05, 'sine'); break;
      case 'back': v.warp = 0.7; v.snap(); a.playWhoosh(); break;
      case 'no': this.refuse(); a.playErrorThud();
    }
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
      r = this.realm!,
      a = r.ascentAt(me.x, me.z),
      low = me.stamina < me.most - 0.05,
      bar = el('world-breath');
    bar.classList.toggle('on', low);
    bar.classList.toggle('tired', me.tired);
    (bar.firstElementChild as HTMLElement).style.width = `${(100 * me.stamina) / me.most}%`;
    bar.style.width = `${90 + (me.most - 8) * 9}px`;
    this.text('world-lights', `✦ ${r.lights} of 12 lights · ${r.seeds} seeds`);
    // One thing to do: the ascent underfoot, else an errand, else the nearest open light.
    let goal = '';
    const camp = CAMPS.findIndex((c, i) => Math.hypot(c.x - me.x, c.z - me.z) < 32 && !r.camps.cleared(i));
    const busy = QUESTS.findIndex((_, q) => r.questStage(q) === 2 || (r.questStage(q) === 1 && r.questLeft(q) > 0));
    if (busy >= 0) {
      const q = QUESTS[busy],
        left = r.questLeft(busy);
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
    } else if (camp >= 0) goal = `${CAMPS[camp].name}: ${r.camps.foes.filter((f) => f.camp === camp && !f.down).length} left`;
    else if (a && !r.lit(a.dim) && r.open(a.dim)) goal = 'Reach the light at the top.';
    else {
      let best = -1,
        d0 = 1e9;
      for (let d = 0; d < 12; d++) {
        const far = Math.hypot(ASCENT_SITES[d].x - me.x, ASCENT_SITES[d].z - me.z);
        if (!r.lit(d) && r.open(d) && far < d0) (best = d), (d0 = far);
      }
      goal = best < 0 ? 'Every light burns. Wander where you like.' : `${LORE[best].name}, ${Math.round(d0 / 5) * 5} m ${this.compass(ASCENT_SITES[best].x - me.x, ASCENT_SITES[best].z - me.z)}`;
    }
    // What friends must do for each other here comes before anything else, lit or not.
    const shared = a && me.mates.length && r.open(a.dim) ? WITH[a.dim] : undefined;
    this.text('world-goal', shared?.goal ?? goal);
    const who = me.grounded ? folkNear(me.x, me.y, me.z) : -1,
      steed = me.mode === 'walk' ? me.steedNear(me.taken) : -1,
      lore = a && r.open(a.dim) ? LORE[a.dim] : null,
      power = lore ? (me.mates.length && WITH[a!.dim]?.power) || lore.power : '';
    this.text('world-power', who >= 0 ? `Talk to ${FOLK[who].name}` : power);
    el('world-power').parentElement!.classList.toggle('hidden', who < 0 && !power);
    this.text('world-ride', me.mode === 'ride' ? 'Get down' : steed >= 0 ? `Ride ${STEEDS[steed].name}` : '');
    el('world-ride').parentElement!.classList.toggle('hidden', me.mode !== 'ride' && steed < 0);
    el('world-back').classList.toggle('hidden', !a || me.rest?.[0] !== a.dim);
    this.text('world-leap', me.mode === 'climb' ? 'Leap up' : me.mode === 'air' ? 'Glide' : me.mode === 'glide' ? 'Fold wings' : 'Jump');
    el('world-drop').classList.toggle('hidden', me.mode !== 'climb' && me.mode !== 'glide' && camp < 0);
    this.text('world-drop-word', me.mode === 'climb' || me.mode === 'glide' ? 'Let go' : 'Dodge');
    el('world-strike').classList.toggle('hidden', camp < 0);
    const fight = this.fight!;
    this.text('world-hearts', '♥'.repeat(fight.hp) + '♡'.repeat(Math.max(0, fight.most - fight.hp)));
    el('world-hearts').classList.toggle('on', camp >= 0 || fight.hp < fight.most);
    el('world-hurt').classList.toggle('low', fight.down > 0 || fight.hp === 1);
    if (fight.down) this.say(me.friends.length ? (fight.lift ? `Your friend is lifting you up… ${Math.round(fight.lift * 100)}%` : 'You are down. A friend standing by you can lift you up.') : 'You are down.', 0.3);
    else if (me.friends.some((f) => f.down)) this.say('A friend is down. Stand by them to lift them up.', 0.3);
    const tense = fight.hunted;
    if (tense !== this.tense) this.audio.setTensionModulation((this.tense = tense) ? 1 : 0);
    if ((this.mapT -= dt) <= 0) {
      this.mapT = 0.1;
      this.chart();
    }
  }
  private tense = false;
  private shown = new Map<string, string>();
  private text(id: string, v: string): void {
    if (this.shown.get(id) === v) return;
    this.shown.set(id, v);
    el(id).textContent = v;
  }
  private compass(dx: number, dz: number): string {
    return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8];
  }

  private bigMap(on: boolean): void {
    this.big = on;
    this.pick = -1;
    this.text('world-tip', this.realm!.lights ? 'Choose a golden light to travel there.' : 'Lights you have lit turn gold here. You can travel back to those.');
    el('world').classList.toggle('mapping', on);
    this.mapT = 0;
    if (on && document.pointerLockElement) document.exitPointerLock();
  }
  private chart(): void {
    const c = el('world-chart') as HTMLCanvasElement,
      size = this.big ? 900 : 200,
      me = this.me!,
      r = this.realm!;
    if (c.width !== size) c.width = c.height = size;
    const g = c.getContext('2d')!,
      // the small one is 170 m across and follows you; the big one is everything
      k = size / (this.big ? mapSpan : 170),
      ox = this.big ? 0 : me.x,
      oz = this.big ? 0 : me.z,
      X = (x: number) => size / 2 + (x - ox) * k,
      Z = (z: number) => size / 2 + (z - oz) * k,
      edge = size / 2 - 9;
    this.map ??= paintMap(420);
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 1, 0, 7);
    g.clip();
    g.fillStyle = '#0c2b3a';
    g.fillRect(0, 0, size, size);
    g.drawImage(this.map, X(-mapSpan / 2), Z(-mapSpan / 2), mapSpan * k, mapSpan * k);
    g.restore();
    const dot = (x: number, z: number, hue: string, rad: number, label = '', stay = false) => {
      let px = X(x) - size / 2,
        pz = Z(z) - size / 2;
      const d = Math.hypot(px, pz);
      if (d > edge) {
        if (!stay) return;
        px *= edge / d;
        pz *= edge / d;
      }
      g.beginPath();
      g.arc(size / 2 + px, size / 2 + pz, rad, 0, 7);
      g.fillStyle = hue;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#08131f';
      g.stroke();
      if (!label || !this.big) return;
      g.font = '600 15px system-ui';
      g.textAlign = 'center';
      g.lineWidth = 4;
      g.strokeText(label, size / 2 + px, size / 2 + pz - rad - 6);
      g.fillStyle = '#fff6df';
      g.fillText(label, size / 2 + px, size / 2 + pz - rad - 6);
    };
    for (let d = 0; d < 12; d++) {
      const s = ASCENT_SITES[d];
      dot(s.x, s.z, r.lit(d) ? '#ffc65c' : r.open(d) ? '#6fdcff' : '#5a6474', this.big ? 10 : 5, `${d}D ${LORE[d].name}`, r.open(d) && !r.lit(d));
    }
    if (this.big && this.pick >= 0) {
      const s = ASCENT_SITES[this.pick];
      g.beginPath();
      g.arc(X(s.x), Z(s.z), 18, 0, 7);
      g.lineWidth = 4;
      g.strokeStyle = '#fff6df';
      g.stroke();
    }
    QUESTS.forEach((q, n) => {
      const stage = r.questStage(n);
      if (stage === 0 || stage === 2) dot(FOLK[q.who].x, FOLK[q.who].z, stage ? '#8aff9a' : '#ffe08a', this.big ? 7 : 4, stage ? `Return: ${q.name}` : '', stage === 2);
      if (stage === 1 && !q.hidden && r.questLeft(n) > 0) q.spots.forEach((p, i) => !r.found(n, i) && dot(p.x, p.z, '#ff9a5a', this.big ? 6 : 4, '', true));
    });
    CAMPS.forEach((c, i) => !r.camps.cleared(i) && dot(c.x, c.z, '#ff5a4a', this.big ? 8 : 5, c.name));
    me.steeds.forEach((s) => dot(s.x, s.z, '#c89a68', this.big ? 5 : 3));
    this.figures.forEach((f, i) => f && i !== this.slot && dot(f.x, f.z, PLAYER_COLORS[i], this.big ? 8 : 5, 'Friend', true));
    // you, pointing where you look
    g.save();
    g.translate(X(me.x), Z(me.z));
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
    if (!this.big || !this.realm) return;
    const box = el('world-chart').getBoundingClientRect(),
      x = ((e.clientX - box.left) / box.width - 0.5) * mapSpan,
      z = ((e.clientY - box.top) / box.height - 0.5) * mapSpan,
      d = ASCENT_SITES.findIndex((s) => Math.hypot(s.x - x, s.z - z) < 24);
    if (d >= 0) this.travelTo(d);
  }
  /** Without a mouse: left and right step through the lit lights, jump goes to the one picked. */
  private choose(jp: Set<string>): void {
    const step = +(jp.has('KeyD') || jp.has('ArrowRight')) - +(jp.has('KeyA') || jp.has('ArrowLeft')),
      lit = ASCENT_SITES.map((_, d) => d).filter((d) => this.realm!.lit(d));
    if (step && lit.length) {
      const i = lit.indexOf(this.pick);
      this.pick = lit[i < 0 ? (step > 0 ? 0 : lit.length - 1) : (i + step + lit.length) % lit.length];
      this.text('world-tip', `Travel to ${LORE[this.pick].name}? Space goes.`);
      this.mapT = 0;
    }
    if (this.pick >= 0 && (jp.has('Space') || jp.has('Enter'))) this.travelTo(this.pick);
  }
  private travelTo(d: number): void {
    if (!this.realm!.lit(d)) return this.text('world-tip', `${LORE[d].name} must be lit before you can travel there.`);
    this.goTo(d);
    this.face(d);
    this.bigMap(false);
    this.view!.warp = 1;
    this.audio.playWhoosh();
  }
}
