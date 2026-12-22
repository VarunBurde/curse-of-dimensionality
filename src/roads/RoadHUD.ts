import { storyInto } from '../core/Campaign';
import { ACTIONS, ALT, ROADS, ROAD_KEYS, TONES } from '../core/roads/Atlas';
import { Crossing } from '../core/roads/Crossing';
import type { Archipelago } from './Archipelago';
import { RoadJournal } from '../core/roads/RoadJournal';
import { BOONS, RANKS, RANK_NAMES, rankOf, type Flair } from '../core/roads/Style';
import { SHRINES, Temple, WAVE_COUNT, LAMP_HP, MAX_HP } from '../core/roads/Temple';

export const el = (id: string) => document.getElementById(id)!;
export const keyButton = (key: string) => document.querySelector<HTMLButtonElement>(`#roads [data-press="${key}"]`)!;
function label(id: string, text: string): void {
  const node = el(id);
  if (node.textContent !== text) node.textContent = text;
}
const count = ['I', 'II', 'III'];
/** Numbers and words that leap off the arena and fade. */
export class HitPops {
  private pool: { el: HTMLElement; t: number }[] = [];
  private spot = { x: 0, y: 0 };
  constructor(id: string) {
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('b');
      el(id).append(b);
      this.pool.push({ el: b, t: 0 });
    }
  }
  tick(dt: number): void {
    for (const p of this.pool) p.t -= dt;
  }
  show(view: Archipelago, text: string, x: number, z: number, kind = ''): void {
    const p = this.pool.find((q) => q.t <= 0) ?? this.pool[0];
    const canvas = el('game-canvas');
    view.project(x, 2.2, z, this.spot, canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);
    p.el.textContent = text;
    p.el.className = kind;
    p.el.style.left = this.spot.x + (Math.random() - 0.5) * 30 + 'px';
    p.el.style.top = this.spot.y + 'px';
    p.el.style.animation = 'none';
    void p.el.offsetWidth; // restart the animation
    p.el.style.animation = '';
    p.t = 0.9;
  }
}
/** The rank a hero's style has earned, and how close the next one is. */
export class StyleMeter {
  private box = document.createElement('div');
  private letter = document.createElement('b');
  private word = document.createElement('span');
  private bar = document.createElement('i');
  private rank = -1;
  constructor(parent: string) {
    this.box.className = 'style-meter';
    this.box.setAttribute('aria-hidden', 'true');
    this.box.append(this.letter, this.word, this.bar);
    el(parent).append(this.box);
  }
  update(f: Flair): void {
    const rank = rankOf(f);
    this.bar.style.transform = `scaleX(${((f.style % 100) / 100).toFixed(2)})`;
    if (rank === this.rank) return;
    this.box.classList.remove('up');
    if (rank > this.rank && this.rank >= 0) {
      void this.box.offsetWidth; // restart the animation
      this.box.classList.add('up');
    }
    this.rank = rank;
    this.box.dataset.rank = String(rank);
    this.letter.textContent = RANKS[rank] ?? '';
    this.word.textContent = RANK_NAMES[rank] ?? '';
  }
}
export const INTRO = 0,
  PLAY = 1,
  CLEAR = 2,
  RETRY = 3;

export function mission(dim: number, leg: number): string {
  return dim === 3
    ? [
        'Defeat five waves. Close in between volleys and dodge across the lancers’ red lines.',
        'Defend the central lamp for five waves. Pull enemies away from the flame.',
        'Beat the royal guard and the Hollow King. His second phase unleashes a storm of fire.',
      ][leg]
    : [
        'Find four lights and reach the white gate. The first light becomes your waypoint on all three roads.',
        'Bring three lights, one at a time, to the blue hearth. Then reach the white gate.',
        'Follow five lights in order, then reach the white gate.',
      ][leg];
}

export class RoadHUD {
  private notice = 0;
  private style = new StyleMeter('roads');
  private offered = '';
  /** Best style rank of the battle just fought. */
  private best = 0;
  private stood = false;
  private lastChart = '';
  private ctx = (el('road-mini') as HTMLCanvasElement).getContext('2d')!;

  setup(dim: number, leg: number): void {
    el('roads').classList.remove('hidden');
    document.body.classList.add('on-road');
    el('roads').classList.toggle('battle', dim === 3);
    keyButton('KeyE').classList.toggle('hidden', dim !== 3);
    keyButton('KeyE').querySelector('span')!.textContent = dim === 3 ? 'Reach' : 'Waypoint';
    keyButton('KeyR').querySelector('span')!.textContent = dim === 3 ? 'Rise' : 'Recall';
    this.best = 0;
    this.offered = '';
    el('road-draft').replaceChildren();
    el('road-chart').classList.toggle('hidden', dim === 3);
    keyButton('Backspace').classList.toggle('hidden', dim === 3);
    for (const k of ['KeyF', 'ShiftLeft', 'KeyG', 'KeyT']) keyButton(k).classList.toggle('hidden', dim !== 3);
    keyButton('KeyQ').classList.toggle('hidden', !ALT[dim]);
    keyButton('KeyQ').querySelector('span')!.textContent = ALT[dim] ?? '';
    keyButton('Space').querySelector('span')!.textContent = ACTIONS[dim];
    label('road-small', `${dim}D    /    ${dim === 3 ? 'Temple combat' : ROAD_KEYS[leg]}    ·    ${count[leg]} of III`);
    label('road-name', ROADS[dim].names[leg]);
    label('road-message', '');
    this.lastChart = '';
  }

  slate(
    dim: number,
    leg: number,
    page: number,
    journal: RoadJournal,
    campaign: boolean,
    guest: boolean,
    checkpoint: boolean
  ): void {
    const r = ROADS[dim],
      battle = dim === 3,
      end = page === CLEAR,
      retry = page === RETRY;
    el('roads').classList.toggle('reading', page !== PLAY);
    el('road-slate').classList.toggle('hidden', page === PLAY);
    if (page === PLAY) {
      if (dim === 3) {
        keyButton('KeyQ').classList.toggle('hidden', journal.spells().length < 2);
        keyButton('KeyQ').querySelector('span')!.textContent = 'Switch spell';
      }
      return;
    }
    const tag = battle ? 'Temple combat' : 'The Bell Roads';
    label('road-chapter', `${dim}D   /   ${tag}   ·   Stage ${leg + 1} of 3`);
    label('road-title', end ? (battle ? 'Victory' : 'Crossing complete') : retry ? 'The flame fell' : r.names[leg]);
    label(
      'road-story',
      end
        ? leg < 2
          ? 'Next up  ·  ' + r.names[leg + 1] + '. ' + r.story[leg + 1]
          : 'A clear note reaches the other side. Tārā has heard you.'
        : retry
          ? 'The temple remembers each wave you survived. Guard just as a blow lands to deflect it, and dodge the red ones.'
          : (campaign && !leg ? storyInto(dim, 'road').replace(/^Nārada: /, '') + ' ' : '') + r.story[leg]
    );
    label('road-power', end ? (battle ? r.names[leg] + ' cleared' : 'Temple spell earned  ·  ' + r.spell) : r.power);
    label(
      'road-rule',
      end ? (battle ? (this.best ? `Best style  ·  ${RANKS[this.best]}  ·  ${RANK_NAMES[this.best]}. ` : '') + 'Your reflection will fight beside you again whenever you return.' : r.effect) : r.rule
    );
    const beacon = !battle && leg > 0 && journal.anchor(dim) >= 0 ? ' Waypoint returns you to the violet star.' : '';
    label('road-mission', end ? '' : mission(dim, leg) + beacon);
    el('spell-choice').classList.toggle('hidden', !battle || end);
    this.spell(journal);
    el('road-play').classList.toggle('hidden', guest);
    label(
      'road-play',
      end
        ? leg < 2
          ? 'Next stage'
          : campaign
            ? dim === 11
              ? 'Go home'
              : 'Next dimension'
            : 'Chapter select'
        : retry
          ? 'Retry wave'
          : checkpoint
            ? 'Resume'
            : battle
              ? 'Enter combat'
              : 'Set out'
    );
    el('road-pass').classList.toggle('hidden', guest || (end && leg === 2));
    label('road-pass', campaign ? 'Continue story only' : 'Chapter select');
    label('road-pause', guest ? 'Waiting for host  ·  Menu' : 'Menu');
  }

  spell(journal: RoadJournal): void {
    const r = ROADS[journal.spell],
      many = journal.spells().length > 1;
    label('spell-name', `F   ·   ${r.spell}   /   ${journal.spell}D`);
    label('spell-desc', r.effect + (many ? '' : ' Finish a road in another dimension to learn its spell.'));
    el('spell-prev').classList.toggle('hidden', !many);
    el('spell-next').classList.toggle('hidden', !many);
  }

  message(line: string, time = 3): void {
    this.notice = time;
    label('road-message', line);
  }

  update(dt: number, map: Crossing | null, arena: Temple | null, slot: number, party: number[], spell: number): void {
    if (this.notice > 0 && (this.notice -= dt) <= 0) label('road-message', '');
    if (map) {
      const s = map.state;
      keyButton('KeyE').classList.toggle('hidden', s.first < 0);
      const task =
        s.lit === map.full
          ? 'Reach the white gate'
          : s.cargo >= 0
            ? 'Return to the blue hearth'
            : map.leg === 2
              ? 'Follow the next light'
              : map.leg === 1
                ? 'Bring a light home'
                : 'Find the lights';
      label('road-job', task + '   ·   ' + map.litCount + ' / ' + map.lights.length);
      label('road-status', [ROADS[map.dim].power, map.status()].filter(Boolean).join('   ·   '));
      const chart = [s.at, s.first, s.lit, s.other, s.cargo, s.mode, ...party].join(',');
      if (chart !== this.lastChart) {
        this.drawChart(map, party, slot);
        this.lastChart = chart;
      }
    }
    if (arena) {
      const stand = ['', 'Standoff · hold Strike', 'Hold…', 'Release!'][arena.standoff];
      if (stand) label('road-message', stand);
      else if (this.stood && this.notice <= 0) label('road-message', '');
      this.stood = arena.standoff > 0;
      const me = arena.fighters[slot];
      const boss = arena.enemies.find((e) => e.kind === 2);
      const wave = `Wave ${arena.wave + 1} / ${WAVE_COUNT[arena.leg]}`;
      label(
        'road-job',
        wave +
          '  ·  ' +
          (arena.draft
            ? 'Choose a gift'
            : arena.rally
            ? 'Rally  +3'
            : arena.leg === 1
              ? `Lamp  ${Math.max(0, arena.lamp)}/${LAMP_HP}`
              : boss
                ? `King  ${boss.health}/${boss.max}`
                : `${arena.enemies.length} ${arena.enemies.length === 1 ? 'foe' : 'foes'}`)
      );
      this.gifts(arena, me ?? null);
      if (me) {
        this.style.update(me);
        this.best = Math.max(this.best, RANKS[me.best] ? me.best : 0);
        keyButton('KeyT').classList.toggle('charging', !arena.turns);
        keyButton('KeyR').classList.toggle('charging', me.rise > 0);
        keyButton('KeyE').classList.toggle('charging', me.reach > 0);
        label(
          'road-status',
          me.health
            ? '♥ '.repeat(me.health) + '♡ '.repeat(MAX_HP - me.health) + (me.ward ? ' +' + me.ward : '')
            : 'Rejoin at the next wave'
        );
        const cast = keyButton('KeyF');
        const name = cast.querySelector('span')!,
          next = me.cooldown ? Math.ceil(me.cooldown) + 's' : ROADS[spell].spell;
        if (name.textContent !== next) name.textContent = next;
        cast.classList.toggle('charging', me.cooldown > 0);
        keyButton('ShiftLeft').classList.toggle('charging', me.roll > 0);
      }
    }
  }

  /** The three gifts between waves; the one you stand at lights up. */
  private gifts(arena: Temple, me: Temple['fighters'][number]): void {
    const box = el('road-draft'),
      key = arena.draft ? arena.offers.join() : '';
    if (key !== this.offered) {
      el('roads').classList.toggle('choosing', !!key);
      this.offered = key;
      box.replaceChildren(
        ...(key ? arena.offers : []).map((b) => {
          const card = document.createElement('div'),
            boon = BOONS[b];
          if (!boon) return card;
          card.style.setProperty('--gift', '#' + boon.colour.toString(16).padStart(6, '0'));
          for (const [tag, text] of [['small', boon.god], ['strong', boon.name], ['p', boon.effect]]) {
            const line = document.createElement(tag);
            line.textContent = text;
            card.append(line);
          }
          return card;
        })
      );
    }
    if (!key || !me) return;
    const at = me.chosen ? -1 : SHRINES.findIndex((s) => Math.hypot(s.x - me.x, s.z - me.z) < 1.5);
    [...box.children].forEach((c, i) => c.classList.toggle('near', i === at));
    box.classList.toggle('chosen', !!me.chosen);
    label('road-message', me.chosen ? 'Waiting for your companions' : at >= 0 ? 'Strike to take this gift' : 'Walk to a gift');
    this.notice = 0.1;
  }

  private drawChart(m: Crossing, party: number[], slot: number): void {
    const c = this.ctx,
      s = m.state;
    const unit = Math.min(330 / m.width, 210 / m.height);
    const x = (p: number) => 174 + ((p % m.width) - (m.width - 1) / 2) * unit;
    const y = (p: number) => 114 + (Math.floor(p / m.width) - (m.height - 1) / 2) * unit;
    const dot = (p: number, col: string, r: number) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x(p), y(p), r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#041423';
      c.lineWidth = 2;
      c.stroke();
    };
    c.clearRect(0, 0, 348, 228);
    for (let p = 0; p < m.floor.length; p++) {
      if (!m.floor[p]) continue;
      c.fillStyle = m.seal[p] === -1 ? '#768d9a' : '#' + TONES[m.seal[p]].toString(16);
      const r = unit * (m.solid(p) ? 0.49 : 0.29);
      c.fillRect(x(p) - r, y(p) - r, 2 * r, 2 * r);
    }
    c.fillStyle = '#fff';
    c.fillRect(x(m.exit) - 8, y(m.exit) - 8, 16, 16);
    if (m.leg === 1) dot(m.start, '#3bc9ff', 10);
    for (const p of m.targets)
      if (p !== m.start && p !== m.exit) {
        dot(p, m.dim === 6 && m.lights.indexOf(p) % 2 ? '#59edff' : '#ffbd3e', 9);
      }
    if (m.anchor >= 0) dot(m.anchor, '#ce82ff', 9);
    if (s.other >= 0) dot(s.other, '#4deaff', 7);
    party.forEach((p, i) => {
      if (i !== slot && p >= 0) dot(p, ['#ffc43e', '#38deff', '#ff83c5'][i], 8);
    });
    dot(s.at, '#ff513c', 10);
    dot(s.at, '#fff', 4);
  }
}
