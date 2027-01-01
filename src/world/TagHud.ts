import './tag.css';
import type { Tag } from '../core/world/Tag';
import { ANSWER, PLAY, SECOND_WIND, SHOWN } from '../core/world/Tag';
import { ANSWER as HIDE_ANSWER, SEEK, type Hide } from '../core/world/Hide';

const el = (id: string): HTMLElement => document.getElementById(id)!;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const make = (tag: string, into: HTMLElement): HTMLElement => into.appendChild(document.createElement(tag));
const put = (e: HTMLElement, v: string): void => {
  if (e.textContent !== v) e.textContent = v;
};

/** What the run tells the glass each frame. */
export interface TagScene {
  tag: Tag;
  hide: Hide;
  slot: number;
  now: number;
  name: (slot: number) => string;
  colours: readonly string[];
  /** Seconds this frame took. */
  dt: number;
  /** 0 far away or not hunted, 1 within reach of whoever is it; and which side they are on, in % of the glass. */
  heat: number;
  side: readonly [number, number];
  /** Something else has the player's answer: the quick messages, or the choice of a time. */
  busy: boolean;
  /** Whether a friend is near enough for another game here, and whether anybody is there for one on the open road. */
  near: boolean;
  there: boolean;
  /** Why a yes is not possible just now, or nothing; and how to travel home. */
  kept: string;
  home: string;
  /** In a fight 1 and 2 draw weapons: what to press for yes, no, a game here and one on the open road; else nothing. */
  fight: readonly [string, string, string, string] | null;
}

/** A game of tag on the glass: the score, a friend's challenge, the great moments, and how it ended. */
export class TagHud {
  private chips: { box: HTMLElement; name: HTMLElement; held: HTMLElement }[] = [];
  private stampT = 0;
  private count = 0;
  private ended = '';
  /** What each button for another game stands for: on the open road, or right here. */
  private kinds = [false, true];
  /** The game whose result I have closed. */
  closed = 0;

  constructor(answer: (yes: boolean) => void, private again: (road: boolean) => void) {
    const click = (id: string, act: () => void) => {
      el(id).onclick = () => (el(id).blur(), act()); // (Space is for jumping, not for pressing it again)
    };
    click('tag-yes', () => answer(true));
    click('tag-no', () => answer(false));
    click('tag-again', () => this.rematch(false));
    click('tag-other', () => this.rematch(true));
    click('tag-close', () => this.close());
    for (let i = 0; i < 3; i++) {
      const box = make('div', el('tag-board'));
      box.className = 'tag-chip';
      this.chips.push({ box, name: make('b', box), held: make('span', box) });
    }
  }

  /** Whether a challenge, or the chance of another game, waits for 1 or 2. */
  get asking(): boolean {
    return !el('tag-ask').classList.contains('hidden');
  }
  get offering(): boolean {
    return !el('tag-over').classList.contains('hidden') && !(el('tag-again').hidden && el('tag-other').hidden);
  }
  /** Whether I still read how it ended. */
  get reading(): boolean {
    return !el('tag-over').classList.contains('hidden');
  }
  /** Enough read. Another game can still be asked for from the quick messages. */
  close(): void {
    this.closed = this.round;
    el('tag-over').classList.add('hidden');
  }
  private round = 0;
  /** Another game: the same again, or the other kind. */
  rematch(other: boolean): void {
    if (!el(other ? 'tag-other' : 'tag-again').hidden) this.again(this.kinds[+other]);
  }

  /** A great moment, in the middle of the view; `quick`: smaller, higher and shorter, for whoever is riding flat out. */
  stamp(word: string, under: string, hot: boolean, quick = false): void {
    put(el('tag-stamp-word'), word);
    put(el('tag-stamp-under'), under);
    const s = el('tag-stamp');
    s.classList.toggle('hot', hot);
    s.classList.toggle('quick', quick);
    this.replay(s);
    this.stampT = quick ? 1.5 : 2.2;
  }
  private replay(e: HTMLElement): void {
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
  }
  reset(): void {
    this.stampT = this.count = this.closed = this.round = 0;
    this.ended = '';
    for (const id of ['tag-stamp', 'tag-count']) el(id).classList.remove('on');
    for (const id of ['tag-board', 'tag-ask', 'tag-over']) el(id).classList.add('hidden');
    el('tag-heat').style.opacity = '0';
    el('world').classList.remove('tagging');
  }

  draw(s: TagScene): void {
    const { tag: t, hide: h, slot, now } = s,
      plays = t.plays(slot),
      hides = h.plays(slot),
      sought = h.asks(slot) && !s.busy,
      asks = t.asks(slot) && !s.busy,
      over = t.phase === 3 && t.has(slot) && this.closed !== t.state[0];
    this.round = t.state[0];
    if (this.stampT > 0 && (this.stampT -= s.dt) <= 0) el('tag-stamp').classList.remove('on');
    el('world').classList.toggle('tagging', plays || hides);
    el('tag-board').classList.toggle('hidden', !plays && !hides);
    if (plays) this.board(s);
    else if (hides) this.hideBoard(s);
    this.tick(plays ? s : null);
    el('tag-heat').style.opacity = (plays ? s.heat * 0.8 : 0).toFixed(2);
    if (s.heat > 0) {
      el('tag-heat').style.setProperty('--hx', `${s.side[0].toFixed(0)}%`);
      el('tag-heat').style.setProperty('--hy', `${s.side[1].toFixed(0)}%`);
    }
    el('tag-ask').classList.toggle('hidden', !asks && !sought);
    if (sought && !asks) {
      put(el('tag-ask-title'), `${s.name(h.asker)} wants to play hide and seek`);
      put(el('tag-ask-how'), 'Right here. One of you counts, the others become a jar, a crate or a lamp. Stay hidden for two and a half minutes to win.');
      (el('tag-yes') as HTMLButtonElement).disabled = false;
      el('tag-ask').style.setProperty('--left', (h.left(now) / HIDE_ANSWER).toFixed(3));
      this.keys('tag-ask', s.fight, ['tag-yes', 'tag-no'], [0, 1]);
    }
    if (asks) {
      put(el('tag-ask-title'), `${s.name(t.asker)} wants to play tag${t.road ? ' on the open road' : ''}`);
      put(el('tag-ask-how'), s.kept || `${t.road ? 'It takes all of you to a highway, on your motorbikes.' : 'Right here, with everything you have.'} Whoever is it after five minutes loses.`);
      (el('tag-yes') as HTMLButtonElement).disabled = !!s.kept;
      el('tag-ask').style.setProperty('--left', (t.left(now) / ANSWER).toFixed(3));
      this.keys('tag-ask', s.fight, ['tag-yes', 'tag-no'], [0, 1]);
    }
    el('tag-over').classList.toggle('hidden', !over);
    if (over) {
      const key = `${t.state[0]} ${t.settled}`;
      if (this.ended !== key) (this.ended = key), this.result(s);
      el('tag-again').hidden = !(this.kinds[0] ? s.there : s.near);
      el('tag-other').hidden = !(this.kinds[1] ? s.there : s.near);
      el('tag-over').style.setProperty('--left', Math.min(1, t.left(now) / SHOWN).toFixed(3));
      this.keys('tag-over', s.fight, ['tag-again', 'tag-other'], this.kinds[0] ? [3, 2] : [2, 3]);
      put(el('tag-far'), t.road ? s.home : s.near || !s.there ? '' : 'To play here again, stand within 30 m of a friend.');
    }
  }

  /** On each button, the key that presses it just now. */
  private keys(panel: string, fight: TagScene['fight'], buttons: string[], which: number[]): void {
    el(panel).classList.toggle('fighting', !!fight);
    buttons.forEach((b, i) => put(el(b).querySelector('kbd')!, fight ? fight[which[i]] : String(i + 1)));
  }
  /** You on the left of the clock, your friends on its right. */
  private board({ tag: t, slot, now, name, colours }: TagScene): void {
    const left = Math.min(PLAY, Math.ceil(t.left(now)));
    put(el('tag-clock'), clock(left));
    el('tag-board').classList.toggle('late', left <= 30);
    el('tag-board').classList.toggle('last', left <= 10);
    this.chips.forEach((c, i) => {
      const on = t.plays(i),
        it = on && t.it === i,
        wind = on ? t.wind(i, now) / SECOND_WIND : 0;
      c.box.hidden = !on;
      if (!on) return;
      c.box.classList.toggle('mine', i === slot);
      c.box.classList.toggle('it', it);
      c.box.classList.toggle('wind', wind > 0);
      if (wind) c.box.style.setProperty('--wind', wind.toFixed(2));
      c.box.style.setProperty('--hue', colours[i]);
      put(c.name, i === slot ? 'You' : name(i));
      put(c.held, `${clock(t.heldFor(i, now))} as it`);
    });
  }
  /** The same board for hide and seek: who looks, who hides, who has been found. */
  private hideBoard({ hide: h, slot, now, name, colours }: TagScene): void {
    const left = Math.min(SEEK, Math.ceil(h.left(now)));
    put(el('tag-clock'), clock(left));
    el('tag-board').classList.toggle('late', left <= 30);
    el('tag-board').classList.toggle('last', left <= 10);
    this.chips.forEach((c, i) => {
      c.box.hidden = !h.plays(i);
      if (c.box.hidden) return;
      c.box.classList.toggle('mine', i === slot);
      c.box.classList.toggle('it', h.seeker === i);
      c.box.classList.remove('wind');
      c.box.style.setProperty('--hue', colours[i]);
      put(c.name, i === slot ? 'You' : name(i));
      put(c.held, h.hides(i) ? 'Hidden' : h.seeker === i ? 'Looking' : 'Found, looking');
    });
  }
  /** The count before the chase: all of it for whoever is it, the last three for those who run. */
  private tick(s: TagScene | null): void {
    // (after a catch the wait is short, and the circle on the ground shows it)
    const wait = s && s.tag.opening(s.now) ? Math.ceil(s.tag.waits(s.now)) : 0,
      n = wait && this.stampT <= 0 && (s!.tag.it === s!.slot || wait <= 3) ? wait : 0;
    if (n === this.count) return;
    this.count = n;
    if (n) put(el('tag-count'), String(n)), this.replay(el('tag-count'));
    else el('tag-count').classList.remove('on');
  }
  private result({ tag: t, slot, now, name, colours, near }: TagScene): void {
    const lost = t.loser === slot,
      left = [0, 1, 2].filter((i) => t.leavers & (1 << i)),
      who = [0, 1, 2].filter((i) => t.has(i)).sort((a, b) => +(a === t.loser) - +(b === t.loser) || t.heldFor(a, now) - t.heldFor(b, now));
    // (the open road takes everybody: it comes first when nobody is near enough to play here)
    const road = t.road || !near;
    this.kinds = [road, !road];
    put(el('tag-again-word'), road === t.road ? 'Play again' : 'On the open road');
    put(el('tag-other-word'), road ? 'Right here' : 'On the open road');
    el('tag-over').classList.toggle('lost', lost);
    put(el('tag-over-title'), lost ? 'You lose' : t.loser < 0 ? 'Game over' : 'You win');
    const gone = left.map((i) => (i === slot ? 'You' : name(i))).join(' and ');
    put(el('tag-over-under'), !gone ? `${lost ? 'You were' : `${name(t.it)} was`} it when the time ran out.` : t.loser < 0 ? `${gone} left, so nobody loses.` : `${lost ? 'You were' : `${name(t.it)} was`} it, and left.`);
    put(el('tag-over-score'), `Games lost so far: ${[0, 1, 2].filter((i) => t.has(i)).map((i) => `${i === slot ? 'you' : name(i)} ${t.losses[i]}`).join(', ')}.`);
    const h = t.highlight,
      whose = h && (h.who === slot ? 'You' : name(h.who));
    put(
      el('tag-over-best'),
      !h ? '' : h.kind === 'free' ? `${whose} ${h.who === slot ? 'were' : 'was'} never caught.` : h.kind === 'close' ? `${whose} slipped away ${h.much} times from right beside the circle.` : `The longest escape was ${h.who === slot ? 'yours' : `${whose}’s`}: ${clock(h.much)}.`
    );
    el('tag-over-rows').replaceChildren(
      ...who.map((i) => {
        const row = document.createElement('tr'),
          head = make('th', row);
        head.setAttribute('scope', 'row');
        head.textContent = i === slot ? 'You' : name(i);
        row.style.setProperty('--hue', colours[i]);
        row.classList.toggle('it', i === t.loser);
        make('td', row).textContent = clock(t.heldFor(i, now));
        for (const n of [t.catches[i], t.closes(i), t.tops[i]]) make('td', row).textContent = String(n);
        return row;
      })
    );
  }
}
