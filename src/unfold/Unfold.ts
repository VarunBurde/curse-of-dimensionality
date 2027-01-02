import { getBrowserStorage } from '../core/ProgressStore';
import { DIMS, type Stretch } from '../core/unfold/Course';
import { Run, type Act, type Told } from '../core/unfold/Run';
import { COUNT, newRoom, type Go, type Heat, type Racer } from '../core/unfold/Heat';
import { Records, SCARVES } from '../core/unfold/Records';
import { LOOSE, NAME, boast, challenge, named, rarity, today, type Rival } from '../core/unfold/Share';
import { loadPrefs } from '../ui/Settings';
import { isTouchDevice } from '../ui/TouchControls';
import { Music } from './Music';
import { Stage, type Ghost } from './Stage';

const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById('uf-' + id) as T;
type Hands = 'keys' | 'touch' | 'pad';
/** What each dimension is, its one new rule, and what does it. */
const WORLDS: { name: string; rule: string; keys: Record<Hands, string> | null }[] = [
  { name: 'A point', rule: 'No where. Only when.', keys: { keys: 'Space, as the ring closes', touch: 'Tap, as the ring closes', pad: 'A, as the ring closes' } },
  { name: 'A line', rule: 'Strike each pearl as you meet it.', keys: { keys: 'Space', touch: 'Tap', pad: 'A' } },
  { name: 'A plane', rule: '3 places. 1 door.', keys: { keys: '← →', touch: 'Swipe left or right', pad: 'Stick or D-pad' } },
  { name: 'Space', rule: '9 places. Find the door.', keys: { keys: '← → ↑ ↓', touch: 'Swipe any way', pad: 'Stick or D-pad' } },
  { name: 'A fourth direction', rule: '27 places. Match the colour.', keys: { keys: 'Space changes your colour', touch: 'Tap changes your colour', pad: 'A changes your colour' } },
  { name: 'A fifth direction', rule: '81 places. Match the shape too.', keys: { keys: 'Q or Shift changes your shape', touch: 'Tap the left half: shape. Right half: colour', pad: 'X changes your shape' } },
  { name: 'Every choice', rule: 'There are two of you. Both need a door.', keys: null },
  { name: 'The fold', rule: 'The edges meet. Leave left, arrive right.', keys: null },
  { name: 'Matter', rule: 'No door? Strike as the ring closes.', keys: { keys: 'Space turns stone to water', touch: 'Tap turns stone to water', pad: 'A turns stone to water' } },
  { name: 'The laws', rule: 'After each wall, something pulls you.', keys: null },
  { name: 'The curled world', rule: 'Small, and fast. The edges meet.', keys: null },
  { name: 'The ocean', rule: 'Everything at once.', keys: null },
];
const ACTS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'tap', KeyE: 'tap', Enter: 'tap', KeyQ: 'alt', ShiftLeft: 'alt', ShiftRight: 'alt', KeyX: 'alt',
};
/** Buttons of a standard pad. */
const PAD: [number, Act][] = [[14, 'left'], [15, 'right'], [12, 'up'], [13, 'down'], [0, 'tap'], [2, 'alt'], [1, 'alt'], [5, 'tap'], [4, 'alt']];
/** Pressing again counts from this long after a fall: the last frantic press is not a wish to go on. */
const BREATH = 0.45;
/** A frame longer than this is a stall, and time waits for it. */
const STALL = 0.1;
/** Pixels a finger moves before it is a swipe. */
const SWIPE = 22;

export class Unfold {
  private stage: Stage;
  private music: Music;
  private records = new Records(getBrowserStorage());
  private run!: Run;
  private seed = today();
  private start = 0;
  private rival: Rival | null = null;
  /** Which of the ghosts has been passed already. */
  private passed = new Set<Ghost>();
  private ghosts: Ghost[] = [];
  private best = 0;
  private running = false;
  private held = false;
  private zero = 0;
  private last = 0;
  private fellAt = 0;
  private heldAt = 0;
  private shown = false;
  private frame = 0;
  private hands: Hands = isTouchDevice() ? 'touch' : 'keys';
  private cardGone = 0;
  private pops: HTMLElement[] = [];
  private pop = 0;
  private finger: { id: number; x: number; y: number; at: number; swiped: boolean } | null = null;
  private down = new Set<string>();
  /** Going from button to button with Tab: then Space presses the button, and does not start again. */
  private tabbed = false;
  private said = new Map<string, string>();

  constructor(private leave: (to: 'title' | 'world') => void) {
    const prefs = loadPrefs(),
      light = prefs.quality === 'low' || (prefs.quality === 'auto' && isTouchDevice());
    this.stage = new Stage(document.getElementById('unfold-canvas') as HTMLCanvasElement, light);
    this.music = new Music(prefs.volume, prefs.music ? prefs.musicVolume : 0);
    for (let i = 0; i < DIMS; i++) el('dims').append(document.createElement('i')), el('bar').append(document.createElement('i'));
    for (let i = 0; i < 6; i++) this.pops.push(el('pops').appendChild(document.createElement('span')));
    el('again').onclick = () => this.begin();
    el('pause').onclick = () => this.hold(true);
    el('on').onclick = () => this.hold(false);
    el('over').onclick = () => this.begin();
    el('out').onclick = el('home').onclick = () => this.close('title');
    el('world').onclick = () => this.close('world');
    el('share').onclick = () => this.sending();
    el('copy').onclick = () => void this.send();
    el('picture').onclick = () => void this.picture();
    el('walls').onclick = () => {
      this.seed = this.seed === today() ? LOOSE + Math.floor(Math.random() * 1e9) : today();
      this.start = 0;
      this.begin();
    };
    const name = el<HTMLInputElement>('name');
    name.maxLength = NAME;
    name.value = this.records.name;
    name.onchange = () => this.records.call(name.value);
    el('race').onclick = () => void this.gather(newRoom());
    el('room-go').onclick = () => this.heat?.call();
    el('room-link').onclick = () => void this.invite();
    el('room-out').onclick = () => this.close('title');
    const racer = el<HTMLInputElement>('room-name');
    racer.maxLength = NAME;
    racer.onchange = () => (this.records.call(racer.value), this.heat?.rename(racer.value));
    const c = document.getElementById('unfold-canvas')!;
    c.addEventListener('pointerdown', this.press);
    c.addEventListener('pointermove', this.drag);
    for (const e of ['pointerup', 'pointercancel'] as const) c.addEventListener(e, this.lift);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.getElementById('unfold')!.addEventListener('pointerdown', () => (this.tabbed = false), true);
  }

  // ── coming and going ───────────────────────────────────────────────────
  /** `room`: a race room to go to instead of a run of one's own. */
  open(rival: Rival | null, room = ''): void {
    if (this.running) return;
    const prefs = loadPrefs();
    this.stage.calm = prefs.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.running = true;
    this.rival = rival;
    this.seed = rival?.seed ?? today();
    this.start = 0;
    document.body.classList.add('unfolding');
    document.getElementById('unfold')!.classList.remove('hidden');
    // (before the game's own listeners: while this is open, its keys are for nobody else)
    addEventListener('keydown', this.key, true);
    addEventListener('keyup', this.keyUp, true);
    addEventListener('resize', this.resize);
    addEventListener('blur', this.away);
    document.addEventListener('visibilitychange', this.away);
    this.resize();
    this.music.wake();
    this.music.hold(false);
    if (room) void this.gather(room);
    else this.begin();
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }
  private close(to: 'title' | 'world'): void {
    if (!this.running) return;
    this.running = false;
    this.part();
    cancelAnimationFrame(this.frame);
    removeEventListener('keydown', this.key, true);
    removeEventListener('keyup', this.keyUp, true);
    removeEventListener('resize', this.resize);
    removeEventListener('blur', this.away);
    document.removeEventListener('visibilitychange', this.away);
    this.music.hold(true);
    document.body.classList.remove('unfolding');
    document.getElementById('unfold')!.classList.add('hidden');
    this.leave(to);
  }
  private resize = (): void => this.stage.resize();
  private away = (): void => {
    // (a race waits for nobody: whoever turns away has fallen)
    if (this.heat) return void (document.hidden && this.yield());
    if ((document.hidden || !document.hasFocus()) && this.run.alive) this.hold(true);
  };

  private begin(start = this.start): void {
    if (this.heat) return;
    this.start = start;
    this.held = this.shown = this.tabbed = false;
    this.fellAt = 0;
    this.run = new Run(this.seed, this.records.seen, start);
    this.ghosts = [];
    this.passed.clear();
    const mine = this.records.on(this.seed);
    this.best = mine?.score ?? (this.seed < LOOSE ? 0 : this.records.best.score);
    if (!start) {
      if (mine?.path.length) this.ghosts.push({ path: mine.path, name: '', mine: true });
      if (this.rival?.seed === this.seed) this.ghosts.push({ path: this.rival.path, name: this.rival.name, mine: false });
    }
    this.stage.scarf(this.records.scarf);
    this.stage.begin(this.run, this.ghosts);
    this.music.wake();
    this.music.begin();
    for (const id of ['result', 'hold', 'send']) el(id).classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.put('score', '0');
    this.chase();
    this.zero = performance.now();
    this.hear();
  }

  // ── time ───────────────────────────────────────────────────────────────
  private loop = (now: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.max(0.001, (now - this.last) / 1000);
    this.last = now;
    if (dt > STALL) this.zero += (dt - 1 / 60) * 1000; // (a stall must not fly anybody into a wall)
    this.pad();
    this.heat?.listen();
    if (!this.held && !this.waiting) this.tick(now);
    if (now >= this.zero && !this.waiting) this.music.play(this.run);
    if (!this.held) this.stage.draw(this.run, Math.min(dt, 0.05));
    if (this.cardGone && now > this.cardGone) (this.cardGone = 0), el('card').classList.remove('on');
    if (this.fellAt && !this.shown && now - this.fellAt > 620) this.result();
  };
  /** Bring the run up to this moment, and answer what happened in it. */
  private tick(now: number): void {
    this.run.advance((now - this.zero) / 1000);
    this.hear();
  }
  private act(a: Act, now = performance.now()): void {
    if (this.held || this.waiting || now < this.zero || !this.run.alive) return;
    this.tick(now);
    this.run.act(a, this.music.late / 2);
    this.hear();
  }
  private hold(on: boolean): void {
    if (this.heat) return void (on && this.yield());
    if (on === this.held || !this.run.alive) return;
    const now = performance.now();
    if (on) this.heldAt = now;
    this.held = on;
    el('hold').classList.toggle('hidden', !on);
    this.music.hold(on);
    if (on) return el('on').focus({ preventScroll: true });
    this.zero += now - this.heldAt;
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  // ── what happened ──────────────────────────────────────────────────────
  private hear(): void {
    const { did } = this.run;
    for (const d of did) this.told(d);
    did.length = 0;
    this.heat?.report(this.run);
  }
  private told(d: Told): void {
    const r = this.run,
      m = this.music,
      v = this.stage;
    switch (d.kind) {
      case 'move':
        m.move(d.dx ? r.place.x : r.place.y);
        return v.moved(d.dx, d.dy, d.round);
      case 'bump':
        return m.bump();
      case 'pull':
        return v.moved(d.dx, d.dy, false);
      case 'colour':
        m.turn(r.place.c, false);
        return v.turned(r.place.c);
      case 'shape':
        m.turn(r.place.s, true);
        return v.turned(r.place.c);
      case 'swing':
        return m.miss();
      case 'strike':
        m.strike(Math.abs(d.off) < 0.055);
        return v.struck(Math.abs(d.off) < 0.055);
      case 'open':
        return this.opens(d.stretch);
      case 'pass': {
        if (d.wall.count >= 0) {
          m.pass(d.close);
          v.passed(d.close);
          this.buzz(d.close ? 18 : 7);
        }
        if (d.points) this.float(d.close ? (d.wall.kind === 'wall' ? `Close! +${d.points}` : `On the beat +${d.points}`) : `+${d.points}`, d.close);
        this.put('score', r.score.toLocaleString('en'));
        return this.chase();
      }
      case 'fell':
        this.fellAt = performance.now();
        m.fell();
        v.fell();
        this.buzz([40, 30, 90]);
        el('card').classList.remove('on');
    }
  }
  private opens(s: Stretch): void {
    const fresh = s.dim > this.records.seen || this.records.fresh,
      w = WORLDS[s.dim];
    [...el('dims').children].forEach((i, n) => i.classList.toggle('on', s.home || s.loop > 0 || n <= s.dim));
    if (s.n !== this.start) this.music.unfold(s.home ? 11 : s.dim), this.stage.opened(this.run);
    this.put('card-dim', s.home ? 'Ajita' : `${s.dim}D`);
    this.put('card-rule', s.home ? 'Unconquered. 0D to 11D, and home again.' : w.rule);
    this.put('card-keys', s.home ? 'Now once more, faster' : w.keys?.[this.hands] ?? '');
    const c = el('card');
    c.classList.toggle('low', s.home || s.dim < 2);
    c.classList.remove('on');
    void c.offsetWidth;
    c.classList.add('on');
    this.cardGone = performance.now() + (s.first - s.from + (fresh ? 1.5 : 0.2)) * s.beat * 1000 + (s.home ? 3000 : 0);
  }
  /** Whoever is next to be passed: a friend, my best on these walls, or nobody. */
  private chase(): void {
    if (this.heat) return this.put('chase', `Race ${this.heat.race}`);
    const at = this.run.score,
      friend = this.rival && this.rival.seed === this.seed && !this.start ? this.rival : null;
    for (const g of this.ghosts) {
      const mark = g.mine ? this.best : friend!.score;
      if (at > mark && !this.passed.has(g)) {
        this.passed.add(g);
        if (this.run.doors) this.float(g.mine ? 'New best on these walls' : `Past ${g.name}!`, true), this.music.best();
      }
    }
    const marks: [string, number][] = [];
    if (friend) marks.push([friend.name, friend.score]);
    if (this.best && !this.start) marks.push(['Best', this.best]);
    const next = marks.filter(([, n]) => n >= at).sort((a, b) => a[1] - b[1])[0];
    this.put('chase', this.start ? 'Practice' : next ? `${next[0]} ${next[1].toLocaleString('en')}` : this.best ? 'New best' : friend ? `Ahead of ${friend.name}` : named(this.seed));
  }
  private float(text: string, big: boolean): void {
    const p = this.pops[(this.pop = (this.pop + 1) % this.pops.length)];
    p.textContent = text;
    p.className = '';
    void p.offsetWidth;
    p.className = big ? 'on big' : 'on';
  }
  private buzz(ms: number | number[]): void {
    if (this.hands === 'touch') navigator.vibrate?.(ms);
  }
  private put(id: string, text: string): void {
    if (this.said.get(id) === text) return;
    this.said.set(id, text);
    el(id).textContent = text;
  }

  // ── how it went ────────────────────────────────────────────────────────
  private result(): void {
    this.shown = true;
    const r = this.run;
    if (this.heat) {
      this.records.add(this.seed, { score: r.score, dim: r.reached, doors: r.doors, path: r.path, rounds: r.rounds });
      this.heat.me.seen = this.records.seen;
      return this.lobby();
    }
    const
      dim = r.reached,
      friend = this.rival && this.rival.seed === this.seed && !this.start ? this.rival : null,
      mine = this.records.on(this.seed);
    let news = '';
    if (this.start) {
      this.records.practised(dim);
      news = `Practice from ${this.start}D`;
    } else {
      const was = this.records.best.score,
        n = this.records.add(this.seed, { score: r.score, dim, doors: r.doors, path: r.path, rounds: r.rounds }),
        short = mine ? mine.doors - r.doors : 0;
      if (n.scarf > 0) news = `New scarf: ${SCARVES[n.scarf].name}`;
      else if (friend && r.score > friend.score) news = `You passed ${friend.name}. Send the challenge back`;
      else if (n.best && was) news = 'Your best run ever';
      else if (n.today && mine) news = 'Your best on these walls';
      else if (friend) news = `${friend.name} is ${(friend.score - r.score).toLocaleString('en')} points ahead`;
      else if (short > 0 && short <= 8) news = short === 1 ? 'One wall short of your best' : `${short} walls short of your best`;
      else news = named(this.seed);
      if (n.best || (n.today && mine)) this.music.best();
    }
    this.put('news', news);
    this.put('how-far', r.rounds ? `${'↻'.repeat(Math.min(3, r.rounds))} ${r.stretch.dim}D` : `${dim}D`);
    this.put('sum', `${r.doors} ${r.doors === 1 ? 'wall' : 'walls'} · ${r.score.toLocaleString('en')} points${r.close ? ` · ${r.close} close ${r.close === 1 ? 'call' : 'calls'}` : ''}`);
    const luck = this.start ? '' : rarity(r.odds),
      // (fallen at once to a rule only just met: how it works helps more than how rare it was)
      w = WORLDS[dim],
      lost = r.fell?.dim === dim && r.stretch.walls.indexOf(r.fell) < 3;
    this.put('luck', lost ? `${dim}D: ${w.rule} ${w.keys ? `${w.keys[this.hands]}.` : ''}${dim === 2 ? ' Be in the gap before the wall reaches you.' : ''}` : (luck ? `Blind luck gets this far ${luck}. Every new direction makes the door harder to find: that is the curse of dimensionality.` : 'Each new direction gives a wall three times as many places, and still one door.') + (dim > 9 ? ' (10D and 11D come from string theory, which nobody has proven yet.)' : ''));
    [...el('bar').children].forEach((i, n) => i.classList.toggle('on', n <= dim));
    el('share').classList.toggle('hidden', !!this.start || !r.doors);
    this.put('walls', this.seed === today() ? 'Play new walls' : 'Play today’s walls');
    this.choices();
    el('result').classList.remove('hidden');
  }
  // ── a race ─────────────────────────────────────────────────────────────
  private heat: Heat | null = null;
  private room = '';
  private quit: (() => void) | null = null;
  /** In the room, between races. */
  private waiting = false;
  /** Go to a race room, and wait there for the others. */
  private async gather(room: string): Promise<void> {
    this.room = room;
    this.seed = today();
    this.start = 0;
    this.rival = null;
    this.ghosts = [];
    this.fellAt = 0;
    this.held = false;
    this.shown = this.waiting = true;
    this.run = new Run(this.seed);
    this.run.did.length = 0;
    this.stage.scarf(this.records.scarf);
    this.stage.begin(this.run, []);
    for (const id of ['result', 'hold', 'send']) el(id).classList.add('hidden');
    el('card').classList.remove('on');
    this.put('score', '');
    this.put('chase', '');
    [...el('dims').children].forEach((i) => i.classList.remove('on'));
    el<HTMLInputElement>('room-name').value = this.records.name;
    this.put('room-title', `Race room ${room}`);
    this.put('room-news', '');
    this.put('room-note', 'Opening the room…');
    el('room-list').replaceChildren();
    el('room').classList.remove('hidden');
    const url = new URL(location.href);
    url.hash = `race=${room}`;
    history.replaceState(history.state, '', url);
    try {
      const { openRoom } = await import('./Room');
      if (!this.running || this.room !== room || this.heat) return;
      const { heat, leave } = openRoom(room, this.records.name, this.records.seen, (why) => this.put('room-note', why));
      this.heat = heat;
      this.quit = leave;
      heat.onChange = () => this.list();
      heat.onGo = (go) => this.race(go);
      heat.onFall = (r) => {
        const g = this.ghosts.find((o) => o.live === r);
        if (g) this.stage.lost(g);
        this.float(`${r.name || 'A racer'} fell`, false);
      };
      heat.onOver = (won) => this.decided(won);
      this.list();
    } catch {
      this.put('room-note', 'The room could not be opened. Check your connection, then leave and try again.');
    }
  }
  private part(): void {
    this.quit?.();
    this.quit = this.heat = null;
    this.waiting = false;
    this.room = '';
    el('room').classList.add('hidden');
    el('racers').replaceChildren();
    if (location.hash.startsWith('#race=')) history.replaceState(history.state, '', location.pathname + location.search);
  }
  /** Out of the race, but not of the room. */
  private yield(): void {
    if (!this.heat || this.waiting || !this.run.alive) return;
    this.run.alive = false;
    this.heat.report(this.run, false);
    this.fellAt = performance.now();
  }
  private race(go: Go): void {
    this.seed = go.seed;
    this.waiting = this.shown = this.tabbed = false;
    this.fellAt = 0;
    this.best = 0;
    this.run = new Run(go.seed, go.known);
    this.ghosts = [...this.heat!.others.values()].map((r) => ({ path: [], name: r.name || 'Racer', mine: false, hue: r.hue, live: r }));
    this.stage.begin(this.run, this.ghosts);
    this.music.wake();
    this.music.begin();
    el('room').classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.put('score', '0');
    this.zero = performance.now() + COUNT;
    for (let i = 0; i < 3; i++) setTimeout(() => this.heat?.go === go && (this.float(String(3 - i), true), this.music.turn(i, false)), i * 1000);
    this.chase();
    this.hear();
  }
  private decided(won: Racer[]): void {
    const me = won.includes(this.heat!.me),
      names = won.map((r) => r.name || 'A racer').join(' and ');
    this.put('room-news', !won.length ? '' : me ? (won.length > 1 ? 'A dead heat' : 'You won') : `${names} won`);
    if (me) this.float('You won!', true), this.music.best();
  }
  /** Between races: who is here, how far they came, and one button. */
  private lobby(): void {
    this.waiting = true;
    el('room').classList.remove('hidden');
    this.list();
  }
  private list(): void {
    const h = this.heat;
    if (!h) return;
    const li = (r: Racer, far: string, cls: string) => {
        const e = document.createElement('li'),
          dot = document.createElement('i');
        e.style.setProperty('--hue', '#' + r.hue.toString(16).padStart(6, '0'));
        e.className = cls;
        e.append(dot, r === h.me ? `${r.name || 'You'}${r.name ? ' (you)' : ''}` : r.name || 'Racer', Object.assign(document.createElement('span'), { className: 'far', textContent: far }));
        return e;
      },
      wins = (r: Racer) => (r.wins ? ` · ${r.wins} ${r.wins === 1 ? 'win' : 'wins'}` : '');
    if (this.waiting) {
      const o = [...h.order, ...h.all.filter((r) => !r.racing)],
        flying = o.filter((r) => r.racing && r.alive);
      el('room-list').replaceChildren(...o.map((r, i) => li(r, (r.racing ? `${r.alive ? 'flying, ' : ''}${r.dim}D, ${r.doors} ${r.doors === 1 ? 'wall' : 'walls'}` : 'ready') + wins(r), h.over && !i && r.racing && o.length > 1 ? 'won' : '')));
      const go = el<HTMLButtonElement>('room-go');
      go.disabled = !h.over;
      if (!this.linked) this.put('room-note', !h.over ? `${flying.map((r) => r.name || 'A racer').join(', ')} still flying. The next race can start when they fall.` : h.others.size ? 'Same walls for everybody. The last one flying wins.' : 'Nobody else is here yet. Send the room link, and keep this page open.');
    } else {
      el('racers').replaceChildren(...h.order.slice(0, 8).map((r) => li(r, `${r.doors}`, r.alive ? '' : 'fell')));
    }
  }
  private linked = false;
  private async invite(): Promise<void> {
    const url = new URL(location.href);
    url.search = '';
    url.hash = `race=${this.room}`;
    this.linked = true;
    setTimeout(() => ((this.linked = false), this.list()), 6000);
    try {
      if (this.hands === 'touch' && navigator.share) await navigator.share({ text: `Race me from 0D to 11D in Ajita · Unfold: ${url.href}` });
      else {
        await navigator.clipboard.writeText(url.href);
        this.put('room-note', 'Copied. Whoever opens it joins this room.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') this.put('room-note', url.href);
    }
  }

  private choices(): void {
    const from = el('from'),
      scarves = el('scarves'),
      top = Math.min(DIMS - 1, this.records.seen);
    from.replaceChildren();
    if (top >= 3) {
      from.append(Object.assign(document.createElement('span'), { textContent: 'Practise' }));
      for (let d = 2; d <= top; d++) {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: `${d}D` });
        b.onclick = () => this.begin(d);
        from.append(b);
      }
      if (this.start) {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Full run', className: 'whole' });
        b.onclick = () => this.begin(0);
        from.append(b);
      }
    }
    scarves.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Scarf' }));
    SCARVES.forEach((s, i) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', disabled: !this.records.won(i) }),
        hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
      b.title = this.records.won(i) ? s.name : `${s.name}: reach ${s.dim}D`;
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(this.records.scarf === i));
      b.style.background = `linear-gradient(135deg, ${hex(s.hue)}, ${hex(s.tip)})`;
      b.onclick = () => (this.records.wear(i), this.stage.scarf(i), this.choices());
      scarves.append(b);
    });
  }

  // ── telling a friend ───────────────────────────────────────────────────
  private link(): string {
    const r = this.run,
      url = new URL(location.href);
    url.search = '';
    url.hash = challenge({ seed: this.seed, score: r.score, dim: r.reached, path: r.path, name: el<HTMLInputElement>('name').value });
    return url.href;
  }
  private boast(link: string): string {
    const r = this.run;
    return boast({ seed: this.seed, dim: r.reached, doors: r.doors, odds: r.odds, score: r.score }, link);
  }
  private sending(): void {
    el('send').classList.toggle('hidden');
    this.put('sent', 'The link holds your whole flight. Whoever opens it gets the same walls, with your ghost beside them.');
    el('copy').textContent = this.hands === 'touch' && 'share' in navigator ? 'Send the challenge' : 'Copy the challenge';
  }
  private async send(): Promise<void> {
    this.records.call(el<HTMLInputElement>('name').value);
    const text = this.boast(this.link());
    try {
      if (this.hands === 'touch' && navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        this.put('sent', 'Copied. Paste it to a friend.');
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      // (no clipboard here: the text itself, ready to be copied by hand)
      this.put('sent', text);
    }
  }
  /** A picture of the run, for wherever pictures are shown. */
  private async picture(): Promise<void> {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }),
      x = c.getContext('2d')!,
      r = this.run,
      art = new Image();
    art.src = './assets/ascent/ascent.webp';
    await art.decode().catch(() => {});
    if (art.naturalWidth) {
      const k = Math.max(1200 / art.naturalWidth, 630 / art.naturalHeight);
      x.drawImage(art, (1200 - art.naturalWidth * k) * 0.67, (630 - art.naturalHeight * k) * 0.25, art.naturalWidth * k, art.naturalHeight * k);
    }
    const g = x.createLinearGradient(0, 0, 900, 0);
    g.addColorStop(0, 'rgba(3,10,22,.95)');
    g.addColorStop(0.6, 'rgba(3,10,22,.72)');
    g.addColorStop(1, 'rgba(3,10,22,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 1200, 630);
    const say = (text: string, y: number, font: string, hue: string) => ((x.font = font), (x.fillStyle = hue), x.fillText(text, 70, y));
    say('Ajita · Unfold', 104, '600 34px Cinzel, Georgia, serif', '#f4ce8a');
    say(`${r.reached}D`, 300, '700 190px Cinzel, Georgia, serif', '#fff5dc');
    say(WORLDS[r.reached].name, 356, '500 34px "Space Grotesk", sans-serif', '#f4ce8a');
    for (let i = 0; i < DIMS; i++) (x.fillStyle = i <= r.reached ? '#ffc247' : 'rgba(255,255,255,.16)'), x.fillRect(70 + i * 46, 396, 36, 36);
    say(`${r.doors} ${r.doors === 1 ? 'wall' : 'walls'} · ${r.score.toLocaleString('en')} points`, 494, '600 32px "Space Grotesk", sans-serif', '#fff5dc');
    const luck = rarity(r.odds);
    say(luck ? `Blind luck gets this far ${luck}.` : named(this.seed), 542, '400 25px "Space Grotesk", sans-serif', '#c9d4ea');
    say(location.host + location.pathname.replace(/\/$/, ''), 584, '400 21px "Space Grotesk", sans-serif', '#8fa3c4');
    const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/png'));
    if (!blob) return this.put('sent', 'The picture could not be made.');
    const file = new File([blob], `ajita-unfold-${r.reached}d.png`, { type: 'image/png' });
    try {
      if (this.hands === 'touch' && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: this.boast(this.link()) });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    this.put('sent', 'Saved to your downloads.');
  }

  // ── hands ──────────────────────────────────────────────────────────────
  private key = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    const typing = e.target instanceof HTMLInputElement;
    if (typing && e.code !== 'Escape' && e.code !== 'Enter') return;
    if (typing) return void (e.target as HTMLElement).blur();
    this.hands = 'keys';
    this.music.wake(); // (some browsers let sound begin only inside a press, and the one that opened this was a while ago)
    if (this.shown || this.held) {
      // a button that was reached with Tab is pressed by its own keys
      if (e.code === 'Tab') return void (this.tabbed = true);
      if (this.tabbed && document.activeElement instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    }
    if (e.code.startsWith('F') && e.code !== 'KeyF') return;
    e.preventDefault();
    if (e.repeat || this.down.has(e.code)) return;
    this.down.add(e.code);
    this.command(e.code);
  };
  private keyUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code);
    if (!(e.target instanceof HTMLInputElement)) e.stopImmediatePropagation();
  };
  private command(code: string): void {
    const go = code === 'Space' || code === 'Enter';
    if (this.heat || this.waiting) {
      if (!this.waiting) {
        if (code === 'Escape') this.yield();
        else if (ACTS[code]) this.act(ACTS[code]);
      } else if (code === 'Escape') this.close('title');
      else if (go && this.heat?.over && performance.now() - this.fellAt > BREATH * 1000) this.heat.call();
      return;
    }
    if (this.held) {
      if (code === 'Escape') this.close('title');
      else if (code === 'KeyR') this.begin();
      else if (go || code === 'KeyP') this.hold(false);
    } else if (!this.run.alive) {
      if (code === 'Escape') this.close('title');
      else if ((go || code === 'KeyR') && performance.now() - this.fellAt > BREATH * 1000) this.begin();
    } else if (code === 'Escape' || code === 'KeyP') this.hold(true);
    else if (code === 'KeyR') this.begin();
    else if (ACTS[code]) this.act(ACTS[code]);
  }
  private press = (e: PointerEvent): void => {
    e.preventDefault();
    this.hands = e.pointerType === 'mouse' ? 'keys' : 'touch';
    this.music.wake();
    if (this.finger && this.finger.id !== e.pointerId) this.lift(new PointerEvent('pointerup', { pointerId: this.finger.id }));
    this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), swiped: false };
    (e.target as Element).setPointerCapture?.(e.pointerId);
    // where there is nowhere to go, a touch can only be a strike: it counts as it lands
    if (this.run.alive && this.run.stretch.dim < 2) (this.finger.swiped = true), this.act('tap');
  };
  private drag = (e: PointerEvent): void => {
    const f = this.finger;
    if (!f || f.id !== e.pointerId) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    // (answered while the finger still moves, and one long stroke can turn corners)
    this.act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    [f.x, f.y, f.swiped] = [e.clientX, e.clientY, true];
  };
  private lift = (e: PointerEvent): void => {
    const f = this.finger;
    if (!f || f.id !== e.pointerId) return;
    this.finger = null;
    if (f.swiped || e.type === 'pointercancel') return;
    const shape = this.run.shapes && f.x < innerWidth / 2;
    const now = performance.now();
    if (this.held || this.waiting || now < this.zero || !this.run.alive) return;
    this.tick(now);
    this.run.act(shape ? 'alt' : 'tap', Math.min(0.12, (now - f.at) / 1000)); // (meant when the finger came down)
    this.hear();
  };
  private buttons: boolean[] = [];
  private stick = '';
  private pad(): void {
    const p = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected && g.mapping === 'standard');
    if (!p) return;
    const now = p.buttons.map((b) => b.pressed),
      [x, y] = p.axes,
      way = Math.max(Math.abs(x), Math.abs(y)) < 0.55 ? '' : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
    if (now.some((b, i) => b && !this.buttons[i]) || way) this.hands = 'pad';
    const turned = way !== this.stick,
      was = this.buttons;
    this.stick = way;
    this.buttons = now;
    if (now[9] && !was[9]) return this.command(this.held || !this.run.alive ? 'Space' : 'Escape');
    if (!this.run.alive || this.held) {
      if (now[0] && !was[0]) this.command('Space');
      else if (now[1] && !was[1]) this.command('Escape');
      return;
    }
    if (way && turned) this.act(way as Act);
    for (const [i, a] of PAD) if (now[i] && !was[i]) this.act(a);
  }

  /** Testing: the run under way. */
  get debug(): { run: Run; stage: Stage; records: Records } {
    return { run: this.run, stage: this.stage, records: this.records };
  }
}
