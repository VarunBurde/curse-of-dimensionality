import type { AudioHooks } from '../core/types';
import { BURNT, DISHES, GOLDEN, GOODS, LATE, STALLS, doneness, type Dish, type Done, type Larder } from '../core/world/Larder';
import { COIN, armIcon } from '../ui/ArmIcons';
import { el } from '../roads/RoadHUD';

/** Which drawing stands for which good, in the order of GOODS. */
const DRAWN = [9, 9, 9, 9, 10, 11, 12, 13, 9, 14, 14, 14, 14, 9, 15, 15, 15, 15, 16, 18];
const HUES = ['#d98a72', '#c9705c', '#dba184', '#e0b08a', '#c0986c', '#efe3c0', '#8fc46a', '#ff7a4a', '#e39a62', '#f0d68a', '#d9a06a', '#ffa03c', '#f4c860', '#ff8a4a', '#ff6a5e', '#9ad8ff', '#c9a6ff', '#8fd0a0', '#ffe08a', '#9a8f88'];
const SHELVES = ['Carried', 'Cook', 'Buy', 'Sell'] as const;
const SAID: Record<Done, string> = {
  raw: 'Too soon. It is hardly warm, but it is food.',
  plain: 'Done well enough. Take it off inside the gold band, and it feeds two.',
  golden: 'Just right. There is enough for two helpings.',
  burnt: 'Charcoal. One bite of it is still food.',
};

interface Hooks {
  audio: AudioHooks;
  worded: (text: string) => string;
  /** The stall in front of you, whether there is a fire to cook on, and the beaten camp whose fire it is; or −1. */
  where: () => { stall: number; fire: boolean; camp: number };
  /** Eat or drink; false if it would do nothing now. */
  use: (good: number) => boolean;
  /** Light a fire here: why not, or ''. */
  light: () => string;
  rally: () => void;
  changed: () => void;
}

/** The larder: what is carried, a fire to cook it on, and a stall to buy and sell at. One panel, by keys, pad or thumb. */
export class Pantry {
  shown = false;
  private shelf = 0;
  private at = 0;
  private list: number[] = [];
  /** What is over the fire, and for how long. */
  private pot: { dish: Dish; t: number; done: Done | null } | null = null;
  private note = '';

  constructor(
    private larder: Larder,
    private hooks: Hooks
  ) {
    el('world-larder-tabs').replaceChildren(
      ...SHELVES.map((name, i) => {
        const b = document.createElement('button');
        b.textContent = name;
        b.onclick = () => this.turnTo(i);
        return b;
      })
    );
    el('larder-act').onclick = (e) => e.detail && this.act(); // (by key it comes through the game's own keys)
    el('larder-off').onclick = (e) => e.detail && (this.busy ? this.off() : this.back());
    el('larder-rally').onclick = () => this.hooks.rally();
  }
  /** Whether something is over the fire just now. */
  get busy(): boolean {
    return !!this.pot && !this.pot.done;
  }
  open(on: boolean): void {
    // (walking off from the fire leaves whatever is on it to be eaten as it is)
    if (!on && this.busy) this.off();
    this.shown = on;
    this.pot = null;
    el('world-larder').classList.toggle('hidden', !on);
    if (!on) return;
    const { stall, fire } = this.hooks.where();
    this.shelf = stall >= 0 ? 2 : fire ? 1 : 0;
    this.at = 0;
    this.note = '';
    this.draw(true);
  }
  private openShelves(): boolean[] {
    const { stall } = this.hooks.where();
    return [true, true, stall >= 0, stall >= 0];
  }
  private turnTo(i: number): void {
    if (this.busy) return;
    this.pot = null;
    this.shelf = i;
    this.at = 0;
    this.note = '';
    this.draw(true);
  }

  /** The keys of this moment. True when it wants to be closed. */
  browse(jp: Set<string>, dt: number): boolean {
    const has = (...k: string[]) => k.some((c) => jp.has(c)),
      go = has('Space', 'Enter', 'KeyE');
    if (this.busy) {
      this.heat(dt);
      if (go && this.busy) this.off();
      return false;
    }
    if (has('KeyH', 'KeyC')) return true;
    if (this.pot) return go && this.back(), false;
    if (has('KeyG') && this.hooks.where().camp >= 0) return this.hooks.rally(), false;
    const side = +has('KeyX', 'KeyD', 'ArrowRight') - +has('KeyZ', 'KeyA', 'ArrowLeft');
    if (side) {
      const can = this.openShelves();
      let i = this.shelf;
      do i = (i + side + 4) % 4;
      while (!can[i]);
      this.turnTo(i);
      return false;
    }
    const step = +has('KeyS', 'ArrowDown') - +has('KeyW', 'ArrowUp');
    if (step && this.list.length) this.point((this.at + step + this.list.length) % this.list.length);
    if (go) this.act();
    return false;
  }

  // ── what is on the shelf ───────────────────────────────────────────────
  private fill(): void {
    const { stall } = this.hooks.where(),
      have = GOODS.map((_, i) => i).filter((i) => this.larder.has[i]);
    this.list =
      this.shelf === 0 ? ['meal', 'potion', 'raw'].flatMap((s) => have.filter((i) => GOODS[i].shelf === s))
      : this.shelf === 1 ? DISHES.map((_, i) => i)
      : this.shelf === 2 ? [...(STALLS[stall]?.stock ?? [])]
      : have.filter((i) => GOODS[i].sell);
    this.at = Math.max(0, Math.min(this.at, this.list.length - 1));
  }
  private get good(): number {
    const n = this.list[this.at];
    return n === undefined ? -1 : this.shelf === 1 ? DISHES[n].makes : n;
  }
  private draw(focus = false): void {
    const { stall, camp } = this.hooks.where(),
      l = this.larder,
      can = this.openShelves(),
      rows = el('larder-rows');
    if (!can[this.shelf]) this.shelf = 0;
    this.fill();
    el('world-larder-title').textContent = this.shelf > 1 ? STALLS[stall].keeper : 'Larder';
    el('larder-says').textContent = this.shelf > 1 ? `“${STALLS[stall].says}”` : '';
    el('larder-coins').replaceChildren(armIcon(COIN), String(l.coins));
    el('larder-coins').setAttribute('aria-label', `${l.coins} coins`);
    [...el('world-larder-tabs').children].forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === this.shelf));
      (b as HTMLElement).hidden = !can[i];
    });
    el('larder-rally').hidden = camp < 0;
    el('larder-fire').classList.toggle('hidden', !this.pot);
    el('larder-shelf').classList.toggle('hidden', !!this.pot);
    el('larder-keys').hidden = !!this.pot;
    if (this.pot) return;
    rows.replaceChildren(
      ...this.list.map((n, i) => {
        const d = this.shelf === 1 ? DISHES[n] : null,
          g = d ? d.makes : n,
          b = document.createElement('button'),
          line = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text }),
          price = this.shelf === 2 ? GOODS[g].buy! : this.shelf === 3 ? GOODS[g].sell : 0,
          lacks = d ? l.wants(d).length > 0 : this.shelf === 2 && l.cannot(g) !== null;
        b.style.setProperty('--hue', HUES[g]);
        b.classList.toggle('lacks', lacks);
        b.append(armIcon(DRAWN[g]), line('strong', GOODS[g].name), line('small', d ? this.recipe(d) : GOODS[g].does));
        const tail = line('span', price ? String(price) : l.has[g] ? `× ${l.has[g]}` : '');
        if (price) tail.prepend(armIcon(COIN)), tail.setAttribute('aria-label', `${price} coins`);
        b.append(tail);
        // the first tap looks, the second takes
        b.onclick = (e) => e.detail && (i === this.at ? this.act() : this.point(i));
        return b;
      })
    );
    if (!this.list.length) rows.append(Object.assign(document.createElement('p'), { textContent: this.shelf ? 'You have nothing they would buy. Meat and hides sell well.' : 'Nothing yet. Deer, hares, junglefowl and boar live in open country, away from towns. Every city has a stall for the rest.' }));
    this.point(this.at, focus);
  }
  private recipe(d: Dish): string {
    return [...(d.meat ? ['any meat'] : []), ...d.needs.map((i) => GOODS[i].name.toLowerCase())].join(', ').replace(/^./, (c) => c.toUpperCase());
  }
  private point(i: number, focus = true): void {
    if (i !== this.at) this.note = '';
    this.at = i;
    const kids = el('larder-rows').children;
    for (let k = 0; k < this.list.length; k++) {
      kids[k].classList.toggle('at', k === i);
      kids[k].setAttribute('aria-current', String(k === i));
    }
    if (focus) (kids[i] as HTMLElement | undefined)?.focus?.();
    this.tell();
  }
  /** What is looked at: what it does, and the one thing to do with it. */
  private tell(): void {
    const g = this.good,
      l = this.larder,
      act = el('larder-act') as HTMLButtonElement;
    el('larder-about').classList.toggle('empty', g < 0);
    if (g < 0) return;
    const { fire } = this.hooks.where(),
      good = GOODS[g],
      d = this.shelf === 1 ? DISHES[this.list[this.at]] : null,
      wants = d ? l.wants(d) : [],
      why = this.shelf === 2 ? l.cannot(g) : null,
      carried = l.has[g] ? `You carry ${l.has[g]}.` : 'You carry none.';
    el('larder-name').textContent = good.name;
    el('larder-does').textContent = good.does + '.';
    el('larder-text').textContent = good.about;
    let word = '',
      note = '';
    if (this.shelf === 0) {
      word = good.shelf === 'raw' || good.saves ? '' : good.shelf === 'meal' ? 'Eat it' : 'Drink it';
      note = good.saves ? 'It works by itself, when you fall.' : good.shelf === 'raw' ? (good.does === 'For cooking' ? 'Raw. Turn to Cook, by any fire.' : '') : '';
    } else if (d) {
      const full = l.has[g] >= good.most;
      word = fire ? 'Cook it' : 'Light a fire here';
      note = full ? `You carry ${good.most} already. Eat one first.` : wants.length ? `Still wanting: ${wants.map((w) => (w < 0 ? 'any meat' : GOODS[w].name.toLowerCase())).join(', ')}.` : carried;
      act.disabled = fire && (full || wants.length > 0);
    } else if (this.shelf === 2) {
      word = `Buy for ${good.buy}`;
      note = why === 'coins' ? `You need ${good.buy! - l.coins} more ${good.buy! - l.coins === 1 ? 'coin' : 'coins'}.` : why ? `You carry ${good.most}. No more will fit.` : carried;
    } else {
      word = `Sell for ${good.sell}`;
      note = carried;
    }
    if (!d) act.disabled = !!why;
    act.hidden = !word;
    el('larder-act-word').textContent = word;
    el('larder-note').textContent = this.hooks.worded(this.note || note);
  }

  private act(): void {
    const g = this.good,
      l = this.larder,
      a = this.hooks.audio,
      no = (why = '') => {
        a.playErrorThud();
        this.note = why;
        this.tell();
      };
    if (g < 0) return;
    if (this.shelf === 0) {
      if (GOODS[g].shelf === 'raw' || GOODS[g].saves) return no();
      if (!this.hooks.use(g)) return no('It would do nothing for you now. Every heart is full.');
      this.note = GOODS[g].shelf === 'potion' ? 'Gone in one swallow.' : 'Eaten.';
    } else if (this.shelf === 1) {
      if (!this.hooks.where().fire) {
        const why = this.hooks.light();
        if (why) return no(why);
        a.playImpact(0.3);
        this.note = 'It burns.';
        return this.draw();
      }
      const d = DISHES[this.list[this.at]];
      if (!l.begin(d)) return no();
      this.pot = { dish: d, t: 0, done: null };
      a.playImpact(0.25);
      this.stage();
    } else if (this.shelf === 2) {
      if (!l.buy(g)) return no();
      a.playPulse(1180, 0.07, 'sine');
      this.note = `Bought. You carry ${l.has[g]}.`;
    } else {
      if (!l.sell(g)) return no();
      a.playPulse(1320, 0.07, 'sine');
      this.note = `Sold. ${l.has[g] ? `You carry ${l.has[g]}.` : 'That was the last one.'}`;
    }
    this.hooks.changed();
    this.draw(true);
  }

  // ── over the fire ──────────────────────────────────────────────────────
  private stage(): void {
    const { dish } = this.pot!,
      all = dish.long + GOLDEN + LATE,
      bar = el('larder-heat');
    bar.style.setProperty('--from', `${(100 * dish.long) / all}%`);
    bar.style.setProperty('--to', `${(100 * (dish.long + GOLDEN)) / all}%`);
    bar.style.setProperty('--warm', `${(55 * dish.long) / all}%`);
    el('larder-pot').dataset.done = 'raw';
    el('larder-pot').style.setProperty('--hue', HUES[dish.makes]);
    el('larder-dish').textContent = GOODS[dish.makes].name;
    el('larder-word').textContent = 'Take it off inside the gold band.';
    el('larder-off-word').textContent = 'Take it off';
    el('larder-heat').hidden = false;
    this.draw();
    el('larder-off').focus();
    this.heat(0);
  }
  private sizzle = 0;
  private heat(dt: number): void {
    const p = this.pot!,
      { long } = p.dish,
      was = p.t;
    p.t += dt;
    el('larder-heat').style.setProperty('--at', `${Math.min(100, (100 * p.t) / (long + GOLDEN + LATE))}%`);
    el('larder-pot').dataset.done = p.t > long + GOLDEN + LATE * 0.6 ? 'burnt' : doneness(p.dish, p.t) === 'golden' ? 'golden' : p.t > long ? 'late' : 'raw';
    if (was < long && p.t >= long) this.hooks.audio.playPulse(880, 0.1, 'sine'); // (it can be heard, too)
    if ((this.sizzle -= dt) <= 0) {
      this.sizzle = Math.max(0.09, 0.26 - 0.05 * p.t);
      this.hooks.audio.playPulse(170 + 60 * Math.random() + 40 * p.t, 0.018, 'triangle');
    }
    if (doneness(p.dish, p.t) === 'burnt') this.off();
  }
  private off(): void {
    const p = this.pot;
    if (!p || p.done) return;
    const { done, made, many } = this.larder.finish(p.dish, p.t);
    p.done = done;
    if (done === 'golden') this.hooks.audio.playLockChime(3);
    else if (done === 'burnt') this.hooks.audio.playErrorThud();
    else this.hooks.audio.playPulse(520, 0.08, 'sine');
    el('larder-pot').dataset.done = 'off-' + done;
    el('larder-pot').style.setProperty('--hue', HUES[made]);
    el('larder-dish').textContent = made === BURNT ? GOODS[made].name : `${GOODS[made].name}${many > 1 ? ' × 2' : ''}`;
    el('larder-word').textContent = SAID[done];
    el('larder-off-word').textContent = 'Back to the recipes';
    el('larder-heat').hidden = true;
    this.hooks.changed();
  }
  /** To the recipes again. */
  private back(): void {
    this.pot = null;
    this.draw(true);
  }
}
