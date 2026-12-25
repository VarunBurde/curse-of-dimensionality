import type { AudioHooks } from '../core/types';
import { BURNT, DISHES, GOLDEN, GOODS, LATE, NEAR, Pot, STALLS, WIDER, moments, type Dish, type Done, type Larder } from '../core/world/Larder';
import type { Fight } from '../core/world/Fight';
import { COIN, armIcon } from '../ui/ArmIcons';
import { asDialog } from '../ui/Dialog';
import { el } from '../roads/RoadHUD';

/** Which drawing stands for which good, in the order of GOODS. */
const DRAWN = [9, 9, 9, 9, 10, 11, 12, 13, 9, 14, 14, 14, 14, 9, 15, 15, 15, 15, 16, 18];
const HUES = ['#d98a72', '#c9705c', '#dba184', '#e0b08a', '#c0986c', '#efe3c0', '#8fc46a', '#ff7a4a', '#e39a62', '#f0d68a', '#d9a06a', '#ffa03c', '#f4c860', '#ff8a4a', '#ff6a5e', '#9ad8ff', '#c9a6ff', '#8fd0a0', '#ffe08a', '#9a8f88'];
/** The drawing for turning a roast. */
const TURN = 19;
const SHELVES = ['Carried', 'Cook', 'Buy', 'Sell'] as const;
const SAID: Record<Done, string> = {
  raw: 'Too soon. It is hardly warm, but it is food.',
  plain: 'Done well enough, for one. Inside the gold band, it feeds two.',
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
  say: (text: string) => void;
  /** Your hearts, for the top of the panel. */
  fight: () => Fight;
  changed: () => void;
}

/** The larder: what is carried, a fire to cook it on, and a stall to buy and sell at. One panel, by keys, pad or thumb. */
export class Pantry {
  shown = false;
  private shelf = 0;
  private at = 0;
  private list: number[] = [];
  /** What is over the fire, and for how long. */
  private pot: Pot | null = null;
  /** How it came off; null while it is on. */
  private served: Done | null = null;
  private since = 0;
  private hp = -1;
  private most = -1;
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
    el('larder-off').onclick = (e) => e.detail && (this.busy ? this.press() : this.back());
    // Tab goes round the panel here; the game would take it for the map
    asDialog(el('world-larder'), 'Larder');
    el('world-larder').addEventListener('keydown', (e) => e.code === 'Tab' && e.stopPropagation());
    el('larder-rally').onclick = () => this.hooks.rally();
  }
  /** Whether something is over the fire just now. */
  get busy(): boolean {
    return !!this.pot && !this.served;
  }
  open(on: boolean): void {
    // (walking off from the fire leaves whatever is on it to be eaten as it is)
    if (!on && this.busy) {
      this.off();
      this.hooks.say(`${el('larder-dish').textContent}, off the fire in a hurry.`);
    }
    this.shown = on;
    this.pot = null;
    el('world-larder').classList.toggle('hidden', !on);
    if (!on) return;
    const { stall, fire } = this.hooks.where();
    this.shelf = stall >= 0 ? 2 : fire ? 1 : 0;
    this.at = 0;
    this.note = '';
    this.hp = -1;
    this.hearts();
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
      go = has('Space', 'Enter', 'KeyE'),
      on = document.activeElement as HTMLElement | null;
    this.hearts();
    if (has('KeyH', 'KeyC')) return true;
    if (this.busy) {
      this.heat(dt);
      if (go && this.busy) this.press();
      return false;
    }
    this.since += dt;
    if (this.pot) return go && this.back(), false;
    // (a tab or a button reached with Tab is what Space presses, not the row it left)
    if (go && on?.matches('#world-larder-tabs button, #world-larder header button, #larder-rally')) return on.click(), false;
    if (has('KeyG') && this.hooks.where().camp >= 0) return this.hooks.rally(), false;
    // (out in the world a pad's D-pad is the four weapons: up, down, left, right)
    const side = +has('KeyX', 'KeyD', 'ArrowRight', 'Digit4') - +has('KeyZ', 'KeyA', 'ArrowLeft', 'Digit3');
    if (side) {
      const can = this.openShelves();
      let i = this.shelf;
      do i = (i + side + 4) % 4;
      while (!can[i]);
      this.turnTo(i);
      return false;
    }
    const step = +has('KeyS', 'ArrowDown', 'Digit2') - +has('KeyW', 'ArrowUp', 'Digit1');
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
        let looked = false;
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
        b.onclick = (e) => e.detail && (looked ? this.act() : this.point(i));
        b.onpointerdown = () => (looked = i === this.at);
        b.onfocus = () => i !== this.at && this.point(i, false);
        return b;
      })
    );
    if (!this.list.length) rows.append(Object.assign(document.createElement('p'), { textContent: this.shelf ? 'You have nothing they would buy. Meat and hides sell well.' : 'Nothing yet. Deer, hares, junglefowl and boar live in open country, away from towns. Every city has a stall for the rest: rice and greens are 6 coins together, and cooked well they feed two.' }));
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
    this.facts(g, d);
    let word = '',
      note = '';
    if (this.shelf === 0) {
      word = good.shelf === 'raw' || good.saves ? '' : good.shelf === 'meal' ? 'Eat it' : 'Drink it';
      note = good.saves ? 'It works by itself, when you fall.' : good.shelf === 'raw' ? (good.does === 'For cooking' ? 'Raw. Turn to Cook, by any fire.' : '') : l.idle(g, this.hooks.fight()) ? 'Every heart is full. It will keep.' : carried;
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
    if (!d) act.disabled = !!why || (this.shelf === 0 && l.idle(g, this.hooks.fight()));
    act.hidden = !word;
    el('larder-act-word').textContent = word;
    el('larder-note').textContent = this.hooks.worded(this.note || note);
  }

  /** What a dish is made of and where that is found; or what a raw thing is good for. */
  private facts(g: number, d: Dish | null): void {
    const l = this.larder,
      stock = STALLS[this.hooks.where().stall]?.stock ?? [],
      // (bought ready-made or cooked: the stall will not mention which is cheaper)
      own = d ?? (this.shelf === 2 ? DISHES.find((o) => o.makes === g) : undefined),
      row = (i: number, name: string, tail: string, lacks = false) => {
        const li = document.createElement('li'),
          say = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });
        li.style.setProperty('--hue', HUES[i]);
        li.classList.toggle('lacks', lacks);
        li.append(armIcon(DRAWN[i]), say('span', name), say('small', tail));
        return li;
      },
      need = (i: number) => row(i, GOODS[i].name, l.has[i] ? `You have ${l.has[i]}` : GOODS[i].buy ? `${GOODS[i].buy} coins ${stock.includes(i) ? 'here' : 'at any stall'}` : GOODS[i].from!, !l.has[i]);
    el('larder-facts-word').textContent = own ? (d ? 'What goes in' : 'Or cook it yourself') : GOODS[g].does === 'For cooking' ? 'Goes into' : '';
    el('larder-facts').replaceChildren(
      ...(own ? [...(own.meat ? [l.wants(own).includes(-1) ? row(0, 'Any meat', 'From game, in open country', true) : row(0, 'Any meat', 'You have some')] : []), ...own.needs.map(need)]
      : GOODS[g].does === 'For cooking' ? DISHES.filter((o) => o.needs.includes(g) || (o.meat && g < 4)).map((o) => row(o.makes, GOODS[o.makes].name, GOODS[o.makes].does))
      : [])
    );
  }
  /** Your hearts, and word of it when something takes one while you are looking in a pot. */
  private hearts(): void {
    const { hp, most } = this.hooks.fight();
    if (hp === this.hp && most === this.most) return;
    const hurt = hp < this.hp && most === this.most,
      box = el('larder-hearts');
    this.hp = hp;
    this.most = most;
    box.textContent = '♥'.repeat(hp) + '♡'.repeat(Math.max(0, most - hp));
    box.setAttribute('aria-label', `${hp} of ${most} hearts`);
    if (!hurt) return;
    this.bump(box, 'translateX(-6px)');
    if (this.busy) return;
    this.note = 'Something is hitting you!';
    this.tell();
  }
  private bump(of: Element, from: string): void {
    if (document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    of.animate([{ transform: from }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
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
      if (!this.hooks.use(g)) return no();
      this.note = GOODS[g].shelf === 'potion' ? `${GOODS[g].name}: gone in one swallow.` : `${GOODS[g].name}: eaten.`;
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
      this.pot = new Pot(d);
      this.served = null;
      a.playImpact(0.25);
      this.stage();
    } else if (this.shelf === 2) {
      if (!l.buy(g)) return no();
      a.playPulse(1180, 0.07, 'sine');
      this.note = `Bought. You carry ${l.has[g]}.`;
    } else {
      if (!l.sell(g)) return no();
      a.playPulse(1320, 0.07, 'sine');
      this.note = l.has[g] ? `Sold. You carry ${l.has[g]}.` : `${GOODS[g].name}: sold, and that was the last.`;
    }
    this.hooks.changed();
    this.draw(true);
  }

  // ── over the fire ──────────────────────────────────────────────────────
  /** What goes in at each of its moments: its number in GOODS, or −1 when a roast is only turned. */
  private due(n: number): number {
    return this.pot!.dish.needs[n + 1] ?? -1;
  }
  private stage(): void {
    const { dish } = this.pot!,
      bar = el('larder-heat'),
      share = (t: number) => `${(100 * t) / this.whole}%`;
    bar.style.setProperty('--from', share(dish.long));
    bar.replaceChildren(
      ...moments(dish).map((m, i) => {
        const b = document.createElement('b'),
          g = this.due(i);
        b.style.left = share(m * dish.long - NEAR);
        b.style.width = share(2 * NEAR);
        if (g >= 0) b.style.setProperty('--hue', HUES[g]), b.append(armIcon(DRAWN[g]));
        else b.style.setProperty('--hue', HUES[dish.makes]), b.append(armIcon(TURN));
        return b;
      }),
      document.createElement('i')
    );
    el('larder-pot').style.setProperty('--hue', HUES[dish.makes]);
    el('larder-dish').textContent = GOODS[dish.makes].name;
    bar.classList.remove('served');
    this.draw();
    el('larder-off').focus();
    this.toss(dish.needs[0] ?? 0);
    this.prompt();
    this.heat(0);
  }
  /** The bar holds the widest the gold can be, so that nothing on it slides about. */
  private get whole(): number {
    const { dish } = this.pot!;
    return dish.long + GOLDEN + WIDER * moments(dish).length + LATE;
  }
  /** The one thing to do now, on the button and over it. */
  private prompt(): void {
    const p = this.pot!,
      g = p.next === 'put' ? this.due(p.put) : -1,
      it = g < 0 ? 'Turn it' : `Add the ${GOODS[g].name.toLowerCase()}`;
    el('larder-off-word').textContent = p.next === 'put' ? it : 'Take it off';
    el('larder-word').textContent = p.next === 'put' ? `${it} at the mark, and the gold band widens.` : 'Now take it off inside the gold band.';
    el('larder-heat').style.setProperty('--to', `${(100 * (p.dish.long + p.gold)) / this.whole}%`);
    [...el('larder-heat').querySelectorAll('b')].forEach((b, i) => b.classList.toggle('past', i < p.put));
  }
  /** Something goes in the pot: it drops, and the pot feels it. */
  private toss(g: number): void {
    const icon = armIcon(g < 0 ? TURN : DRAWN[g]);
    for (const [k, v] of [['x', '46'], ['y', '20'], ['width', '28'], ['height', '28']]) icon.setAttribute(k, v);
    icon.style.setProperty('--hue', HUES[g < 0 ? this.pot!.dish.makes : g]);
    el('larder-toss').replaceChildren(icon);
    this.bump(el('larder-pot'), 'translateY(5px) scale(1.04,.94)');
  }
  private press(): void {
    const p = this.pot!,
      due = p.next === 'put' ? this.due(p.put) : -1,
      did = p.press(),
      a = this.hooks.audio;
    if (did === 'off') return this.off();
    if (did === 'raw') {
      a.playErrorThud();
      el('larder-word').textContent = 'Still raw. Leave it be a moment.';
      return;
    }
    this.toss(due);
    // (each that lands in its moment is a step up the scale)
    if (did === 'met') a.playPulse([660, 792][p.met - 1], 0.12, 'triangle');
    a.playImpact(did === 'met' ? 0.2 : 0.08);
    this.prompt();
    if (did === 'met') el('larder-word').textContent = `In good time. ${el('larder-word').textContent}`;
  }
  private sizzle = 0;
  private heat(dt: number): void {
    const p = this.pot!,
      { long } = p.dish,
      was = p.t,
      unripe = !p.ripe,
      due = p.next === 'put' ? this.due(p.put) : -1;
    if (p.step(dt)) this.toss(due), this.prompt();
    const { done } = p,
      a = this.hooks.audio,
      look = p.t > long + p.gold + LATE * 0.6 ? 'burnt' : done === 'golden' ? 'golden' : p.t > long ? 'late' : 'raw',
      pot = el('larder-pot');
    el('larder-heat').style.setProperty('--at', `${Math.min(100, (100 * p.t) / this.whole)}%`);
    if (pot.dataset.done !== look) pot.dataset.done = look;
    el('larder-off').classList.toggle('now', p.ripe || done === 'golden');
    // it can be heard, too: a tick when the next thing should go in, a note when it is done
    if (unripe && p.ripe) a.playPulse(440, 0.07, 'sine');
    if (was < long && p.t >= long) a.playPulse(880, 0.1, 'sine');
    if ((this.sizzle -= dt) <= 0) {
      this.sizzle = Math.max(0.09, 0.26 - 0.05 * p.t);
      a.playPulse(170 + 60 * Math.random() + 40 * p.t, 0.018, 'triangle');
    }
    if (done === 'burnt') this.off();
  }
  private off(): void {
    const p = this.pot;
    if (!p || this.served) return;
    const { done, made, many } = this.larder.finish(p.dish, p.t, p.gold),
      a = this.hooks.audio;
    this.served = done;
    this.since = 0;
    if (done === 'golden') a.playLockChime(3);
    else if (done === 'burnt') a.playErrorThud();
    else a.playPulse(520, 0.08, 'sine');
    el('larder-pot').dataset.done = 'off-' + done;
    el('larder-pot').style.setProperty('--hue', HUES[made]);
    el('larder-toss').replaceChildren();
    el('larder-dish').textContent = made === BURNT ? GOODS[made].name : `${GOODS[made].name}${many > 1 ? ' × 2' : ''}`;
    el('larder-word').textContent = !many ? 'You can carry no more of it.' : done === 'golden' && many < 2 ? 'Just right, but you can carry only one more.' : SAID[done];
    el('larder-off-word').textContent = 'Back to the recipes';
    el('larder-off').classList.remove('now');
    // the bar gives its place to the bowls, so the button stays where the thumb is
    el('larder-heat').classList.add('served');
    el('larder-heat').replaceChildren(...Array.from({ length: many }, () => armIcon(DRAWN[made])));
    el('larder-heat').style.setProperty('--hue', HUES[made]);
    this.hooks.changed();
  }
  /** To the recipes again; not by the end of the press that took it off. */
  private back(): void {
    if (this.since < 0.35) return;
    this.pot = null;
    this.draw(true);
  }
}
