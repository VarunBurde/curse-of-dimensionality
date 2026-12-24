import { describe, expect, it } from 'vitest';
import { Explorer, still, type Did, type Wish } from '../src/core/world/Explorer';
import { MARKS, Realm } from '../src/core/world/Realm';
import { BLUE, BUDS, CREASES, FALLS, FERRY, FOLD_WAY, LORE, MURAL, PAPERS, WAY_UP, ferryAt, isOpen, plates, rung } from '../src/core/world/Ascents';
import { ASCENT_SITES, MOUNTAIN, WORLD_R, ground } from '../src/core/world/Land';
import { FOLK, HOUSES, QUESTS, SEEDS, STEEDS } from '../src/core/world/Towns';
import { outside, type Solid } from '../src/core/world/Solid';

const DT = 1 / 60;
/** Plays with the same wishes a person's keys make. */
class Bot {
  realm = new Realm();
  e = new Explorer(this.realm);
  did: Did[] = [];
  constructor(readonly dim: number, open = true) {
    if (open) for (let d = 0; d < 12; d++) if (d !== dim) this.realm.light(d);
    const g = this.realm.ascents[dim].gate;
    this.e.put(g.x, ground(g.x, g.z), g.z);
    this.realm.update(DT);
  }
  get solids(): Solid[] {
    return this.realm.ascents[this.dim].solids;
  }
  tick(w: Partial<Wish> = {}): void {
    this.realm.update(DT);
    this.e.update(DT, { ...still(), ...w });
    this.did.push(...this.e.did.splice(0));
  }
  toward(x: number, z: number, ease = 0.6): { x: number; z: number } {
    const dx = x - this.e.x, dz = z - this.e.z, d = Math.hypot(dx, dz), k = Math.min(1, d / ease);
    return d < 0.05 ? { x: 0, z: 0 } : { x: (dx / d) * k, z: (dz / d) * k };
  }
  until(done: () => boolean, w: () => Partial<Wish>, secs = 8): boolean {
    for (let t = 0; t < secs; t += DT) {
      if (done()) return true;
      this.tick(w());
    }
    return done();
  }
  walk(x: number, z: number, near = 0.4, secs = 12): boolean {
    return this.until(() => Math.hypot(x - this.e.x, z - this.e.z) < near, () => this.toward(x, z), secs);
  }
  /** Run at a solid and leap from the edge of what is underfoot. */
  hop(s: Solid, secs = 6): boolean {
    const n = { nx: 0, nz: 0 };
    return this.until(() => this.e.grounded && this.e.on === s, () => {
      const w = this.toward(s.x, s.z), on = this.e.on, far = outside(s, this.e.x, this.e.z, n);
      const edge = (on && outside(on, this.e.x + w.x * 0.5, this.e.z + w.z * 0.5, n) > 0) || ((!on || s.y1 > this.e.y + 0.5) && far < 1.3);
      return { ...w, jump: this.e.grounded && edge && far > -0.2 };
    }, secs);
  }
  get atTop(): boolean {
    const s = this.realm.ascents[this.dim].summit;
    return Math.hypot(s.x - this.e.x, s.z - this.e.z) < 3 && Math.abs(s.y - this.e.y) < 2;
  }
}

describe('the twelve ascents can each be climbed in their own way', () => {
  it('0D: on stones that last as long as the drum sounds', () => {
    const b = new Bot(0);
    expect(b.hop(b.solids[0])).toBe(true);
    for (let d = 0; d < 3; d++) {
      b.walk(b.solids[d].x, b.solids[d].z);
      b.tick({ power: true });
      for (let i = 0; i < 6; i++) {
        const s = b.solids[4 + d * 6 + i];
        b.until(() => b.realm.sounds(d, i) > 1, () => ({}), 3);
        expect(b.hop(s, 3), `drum ${d} stone ${i}`).toBe(true);
      }
      expect(b.hop(b.solids[d + 1])).toBe(true);
    }
    expect(b.atTop).toBe(true);
  });
  it('0D: with no drum there is nothing to stand on', () => {
    const b = new Bot(0);
    b.hop(b.solids[0]);
    expect(b.hop(b.solids[4], 2)).toBe(false);
  });
  it('1D: up the serpent, leaping its shivers', () => {
    const b = new Bot(1);
    expect(b.hop(b.solids[0])).toBe(true);
    let at = 0;
    const hum: number[] = [];
    const ok = b.until(() => b.atTop && b.e.grounded, () => {
      if (b.e.on) at = Math.max(0, b.solids.indexOf(b.e.on));
      const next = b.solids[Math.min(b.solids.length - 1, at + 2)];
      return { ...b.toward(next.x, next.z), jump: b.e.grounded && shiversNear(b.realm.clock, at, hum) };
    }, 60);
    expect(ok).toBe(true);
    expect(b.did).not.toContain('thrown');
  });
  it('1D: standing in the way of a shiver throws you off', () => {
    const b = new Bot(1);
    b.e.put(b.solids[40].x, b.solids[40].y1, b.solids[40].z);
    b.until(() => b.did.includes('thrown'), () => ({}), 20);
    expect(b.did).toContain('thrown');
  });
  it('2D: through the picture and out of it again', () => {
    const b = new Bot(2);
    b.walk(MURAL.x - 21, MURAL.z + 1.2);
    b.tick({ power: true });
    expect(b.e.mode).toBe('flat');
    const paints = b.solids.filter((s) => s.look === 'paint'), shelves = b.solids.filter((s) => s.look === 'stone' && s !== b.solids[0]);
    for (let tier = 0; tier < 3; tier++) {
      const p = paints.slice(tier * 7, tier * 7 + 7);
      for (let i = 0; i < 5; i++) expect(b.hop(p[i]), `tier ${tier} ledge ${i}`).toBe(true);
      // ink bars the way inside the picture
      if (!tier) expect(b.hop(p[5], 2)).toBe(false);
      for (const s of b.e.on === p[4] ? [] : p.slice(0, 5)) expect(b.hop(s)).toBe(true);
      b.walk(shelves[tier].x - Math.sign(shelves[tier].x - p[4].x) * 3.2, MURAL.z, 0.3, 2);
      b.tick({ power: true });
      expect(b.until(() => b.e.on === shelves[tier], () => ({}), 2), `shelf ${tier}`).toBe(true);
      b.walk(shelves[tier].x + Math.sign(p[5].x - shelves[tier].x) * 3, MURAL.z + 1, 0.3);
      b.tick({ power: true });
      expect(b.e.mode).toBe('flat');
      expect(b.until(() => b.e.on === p[5], () => b.toward(p[5].x, MURAL.z), 3), `past the ink ${tier}`).toBe(true);
      expect(b.hop(p[6])).toBe(true);
    }
    for (const s of paints.slice(21)) expect(b.hop(s)).toBe(true);
    expect(b.until(() => b.e.mode !== 'flat', () => ({ jump: b.e.grounded }), 3)).toBe(true);
    b.walk(MURAL.x, MURAL.z - 1.6);
    expect(b.atTop).toBe(true);
  });
  it.each([0, 0.3, 0.7, 1.2, 1.57, 2.5, 3.9, 5.1])('3D: walking straight on gets nobody up Hanumān’s mountain (%s)', (a) => {
    const b = new Bot(3, false), r = MOUNTAIN.r + 2;
    for (let d = 0; d < 6; d++) if (d !== 3) b.realm.light(d);
    b.e.put(MOUNTAIN.x + Math.cos(a) * r, 0, MOUNTAIN.z + Math.sin(a) * r);
    b.e.y = ground(b.e.x, b.e.z);
    expect(b.until(() => b.atTop, () => b.toward(MOUNTAIN.x, MOUNTAIN.z), 60)).toBe(false);
    expect(b.did).toContain('tired');
  });
  /** To the second ledge from the south, with a rest at each shrine. */
  const ledge = (): Bot => {
    const b = new Bot(3, false), rests = b.realm.ascents[3].rests;
    b.realm.light(0);
    for (const p of rests.slice(0, 2)) {
      expect(b.until(() => b.e.grounded && Math.hypot(p.x - b.e.x, p.z - b.e.z) < 1, () => b.toward(p.x, p.z), 40), `reached ${b.e.y.toFixed(1)} m`).toBe(true);
      b.until(() => b.e.stamina >= b.e.most * 0.98, () => ({}), 6);
    }
    return b;
  };
  it('3D: up by the ledges, round to the east where the last wall is broken', () => {
    const b = ledge(), rests = b.realm.ascents[3].rests, from = Math.atan2(rests[1].z - MOUNTAIN.z, rests[1].x - MOUNTAIN.x), to = Math.atan2(rests[2].z - MOUNTAIN.z, rests[2].x - MOUNTAIN.x);
    for (let k = 0.15; k <= 1; k += 0.17) {
      const a = from + (to - from) * k;
      b.walk(MOUNTAIN.x + Math.cos(a) * 37, MOUNTAIN.z + Math.sin(a) * 37, 1.5);
    }
    const up = b.until(() => b.atTop, () => (b.e.mode === 'walk' && b.e.stamina < b.e.most * 0.98 ? {} : b.toward(MOUNTAIN.x, MOUNTAIN.z)), 60);
    expect(up, `reached ${b.e.y.toFixed(1)} m`).toBe(true);
  });
  it('3D: or off the second ledge, onto the rising wind and over to the top', () => {
    const b = ledge(), u = b.realm.ascents[3].winds[0], a = Math.atan2(u.z - MOUNTAIN.z, u.x - MOUNTAIN.x);
    b.walk(MOUNTAIN.x + Math.cos(a) * 37, MOUNTAIN.z + Math.sin(a) * 37, 1.5);
    b.until(() => b.e.stamina >= b.e.most * 0.98, () => ({}), 6);
    b.until(() => !b.e.grounded && b.e.vy < 0, () => ({ ...b.toward(u.x, u.z), jump: b.e.grounded && ground(b.e.x + (u.x - b.e.x) * 0.06, b.e.z + (u.z - b.e.z) * 0.06) < b.e.y - 0.6 }));
    b.tick({ ...b.toward(u.x, u.z), jump: true });
    expect(b.until(() => b.e.y > u.y1 - 1.5, () => b.toward(u.x, u.z, 3), 14), `rose to ${b.e.y.toFixed(1)} m, ${b.e.mode}`).toBe(true);
    const up = b.until(() => b.atTop, () => b.toward(MOUNTAIN.x, MOUNTAIN.z), 25);
    expect(up, `reached ${b.e.y.toFixed(1)} m, ${b.e.mode}`).toBe(true);
  });
  it('3D: and off the top on the wind', () => {
    const b = new Bot(3);
    b.e.put(MOUNTAIN.x, ground(MOUNTAIN.x, MOUNTAIN.z), MOUNTAIN.z);
    b.tick({ jump: true, z: 1 });
    b.until(() => b.e.vy < 0, () => ({ z: 1 }));
    b.tick({ jump: true, z: 1 });
    expect(b.e.mode).toBe('glide');
    const from = b.e.z;
    b.until(() => b.e.mode !== 'glide', () => ({ z: 1 }), 30);
    expect(b.e.z - from).toBeGreaterThan(40);
  });
  it('4D: each flight is on another sheet', () => {
    const b = new Bot(4), steps = b.solids.filter((s) => s.layer !== undefined && s.hx > 0.3 && s.hz > 0.3);
    for (const s of steps) {
      const from = b.e.on;
      b.until(() => b.e.layer === s.layer || !b.e.grounded, () => ({ ...(from ? b.toward(s.x, s.z) : {}), jump: !!from && b.e.grounded && outside(from, b.e.x + b.toward(s.x, s.z).x * 0.5, b.e.z + b.toward(s.x, s.z).z * 0.5, { nx: 0, nz: 0 }) > 0, power: !from }), 4);
      while (b.e.layer !== s.layer) b.tick({ ...b.toward(s.x, s.z), power: true });
      expect(b.hop(s), `flight ${steps.indexOf(s)}`).toBe(true);
    }
    expect(b.hop(b.solids[b.solids.length - 1])).toBe(true);
    expect(b.atTop).toBe(true);
  });
  /** Somebody at the foot of the same ascent. */
  const friend = (b: Bot): Explorer => {
    const f = new Explorer(b.realm, 1), g = b.realm.ascents[b.dim].gate;
    f.put(g.x, ground(g.x, g.z), g.z);
    b.e.friends = [f];
    return f;
  };
  it.each([0, 0.4, 0.9, 1.3, 1.8, 2.3, 2.7, 3.2, 3.6, 4.1, 5, 6.4].flatMap((s) => [[s, 'alone'], [s, 'a friend holds the wheel']] as [number, string][]))('5D: pink floors held still, and blue ones that turn only then (from %s s, %s)', (late, how) => {
    const b = new Bot(5), two = how !== 'alone';
    if (two) friend(b);
    b.until(() => false, () => ({}), late);
    b.hop(b.solids[0]);
    for (const [i, s] of b.solids.entries()) {
      if (!i) continue;
      const here = b.solids[i - 1], blue = BLUE.includes(i), next = BLUE.includes(i + 1), firm = (i - 1) % 5 === 0 || BLUE.includes(i - 1);
      let was = s.r;
      const go = b.until(() => {
        const grows = s.r > was;
        was = s.r;
        if (i % 5 === 0) return true; // gold never leaves
        if (blue) return s.r > 1.7 && (grows || !b.realm.stilled);
        // before stepping on a pink one with a blue beyond it: the wheel must be ready to be held
        return s.r > 1.9 && (b.realm.stilled ? !firm : grows && (!next || b.realm.stillRest < 0.6));
      }, () => {
        const hold = b.realm.stillRest === 0 && (blue ? s.r <= 1.7 || !firm : !firm && here.r < 1.3 && s.r > 1.2);
        if (hold && two) b.realm.still(1);
        return { ...b.toward(here.x, here.z), power: hold && !two };
      }, 25);
      expect(go, `waiting for floor ${i}`).toBe(true);
      expect(b.hop(s, 3), `floor ${i}`).toBe(true);
    }
    expect(b.atTop).toBe(true);
  });
  it('5D: whoever comes late finds the floors as the host sees them', () => {
    const host = new Realm(), late = new Realm();
    for (let i = 0; i < 900; i++) {
      if (i === 500) host.still();
      host.update(DT);
    }
    late.clock = host.clock;
    late.merge(host.marks);
    late.hearWheels([NaN, 3]); // (nonsense is not heeded)
    expect(late.wheel).toBe(0);
    late.hearWheels(host.wheels());
    late.update(DT);
    host.update(DT);
    host.ascents[5].solids.forEach((s, i) => expect(Math.abs(late.ascents[5].solids[i].r - s.r), `floor ${i}`).toBeLessThan(0.35));
  });
  it('5D: with nobody holding the wheel the blue floors do not stir', () => {
    const r = new Realm(), at = () => BLUE.map((i) => r.ascents[5].solids[i].r);
    r.update(DT);
    const was = at();
    for (let i = 0; i < 480; i++) r.update(DT);
    expect(at()).toEqual(was);
    expect(r.still()).toBe(true);
    for (let i = 0; i < 60; i++) r.update(DT);
    expect(at()).not.toEqual(was);
  });
  it('6D: by choosing which branch is real', () => {
    const b = new Bot(6);
    for (let n = 0; n < BUDS; n++) {
      expect(b.hop(b.solids[1 + n]), `bud ${n}`).toBe(true);
      for (let i = 0; i < 4; i++) {
        const side = WAY_UP[n][i], s = b.solids[rung(n, side, i)];
        // from the bud, at leisure; from a rung, only once in the air
        if (b.realm.budSide(n) !== side) {
          if (i) b.until(() => !b.e.grounded, () => ({ ...b.toward(s.x, s.z), jump: outside(b.e.on!, b.e.x + b.toward(s.x, s.z).x * 0.5, b.e.z + b.toward(s.x, s.z).z * 0.5, { nx: 0, nz: 0 }) > 0 }), 2);
          b.tick({ ...(i ? b.toward(s.x, s.z) : {}), power: true });
          expect(b.realm.budSide(n)).toBe(side);
        }
        expect(b.hop(s), `bud ${n} rung ${i}`).toBe(true);
      }
    }
    expect(b.hop(b.solids[1 + BUDS])).toBe(true);
    expect(b.atTop).toBe(true);
  });
  it.each([-0.6, -0.3, 0.2, 0.45])('6D: the friend turns the bud %s s after the jump, and that is soon enough', (after) => {
    const b = new Bot(6);
    friend(b);
    for (let n = 0; n < BUDS; n++) {
      expect(b.hop(b.solids[1 + n]), `bud ${n}`).toBe(true);
      for (let i = 0; i < 4; i++) {
        const side = WAY_UP[n][i], s = b.solids[rung(n, side, i)];
        if (b.realm.budSide(n) !== side) {
          if (!i || after < 0) b.realm.turnBud(n);
          const wait = i ? -after : 0;
          b.until(() => false, () => ({}), Math.max(0, wait));
          if (i && after > 0) {
            b.until(() => !b.e.grounded, () => ({ ...b.toward(s.x, s.z), jump: outside(b.e.on!, b.e.x + b.toward(s.x, s.z).x * 0.5, b.e.z + b.toward(s.x, s.z).z * 0.5, { nx: 0, nz: 0 }) > 0 }), 2);
            b.until(() => false, () => b.toward(s.x, s.z), after);
            b.realm.turnBud(n);
          }
        }
        expect(b.hop(s), `bud ${n} rung ${i}`).toBe(true);
      }
    }
    expect(b.hop(b.solids[1 + BUDS])).toBe(true);
    expect(b.atTop).toBe(true);
  });
  /** Where to look, from where the bot stands, to see the middle of a solid's top. */
  const look = (b: Bot, to: number) => {
    const s = b.solids[to], d = Math.hypot(s.x - b.e.x, s.y1 - b.e.y, s.z - b.e.z);
    return { x: (s.x - b.e.x) / d, y: (s.y1 - b.e.y) / d, z: (s.z - b.e.z) / d };
  };
  it.each([0, 1.7, 3.5, 5.2])('7D: four folds, with drifting papers to cross between them (from %s s)', (late) => {
    const b = new Bot(7);
    b.until(() => false, () => ({}), late);
    expect(b.hop(b.solids[0])).toBe(true);
    for (let k = 0; k < FOLD_WAY; k += 2) {
      b.walk(b.solids[k].x, b.solids[k].z);
      b.tick({ power: true, aim: look(b, k + 1) });
      expect(b.e.on, `fold to ${k + 1}`).toBe(b.solids[k + 1]);
      if (k + 2 < FOLD_WAY) for (let i = 0; i < PAPERS; i++) expect(b.hop(b.solids[CREASES.length + (k / 2) * PAPERS + i]), `run ${k / 2} paper ${i}`).toBe(true);
      if (k + 2 < FOLD_WAY) expect(b.hop(b.solids[k + 2]), `onto ${k + 2}`).toBe(true);
    }
    expect(b.atTop).toBe(true);
  });
  it('7D: a crease folds to every other of its colour in reach and to no other colour, and paper cannot be folded from', () => {
    const b = new Bot(7);
    CREASES.forEach((c, i) => {
      b.e.put(b.solids[i].x, b.solids[i].y1, b.solids[i].z);
      b.e.on = b.solids[i];
      const to = CREASES.map((_, k) => k).filter((k) => k !== i && b.e.foldTo(look(b, k)) === k);
      expect(to.length, `a way back from ${i}`).toBeGreaterThan(0);
      for (const k of to) expect(CREASES[k][3]).toBe(c[3]);
    });
    b.e.on = b.solids[CREASES.length];
    expect(b.e.foldTo(look(b, 2))).toBe(-1);
  });
  /** Stand south of a spot, face it, and press E `n` times. */
  const lay = (b: Bot, x: number, z: number, n = 1) => {
    expect(b.walk(x, z + 1.5, 0.12), `to ${x}, ${z}`).toBe(true);
    b.until(() => b.e.speed < 0.05, () => ({}), 1);
    b.e.face = Math.PI;
    for (let i = 0; i < n; i++) b.tick({ power: true });
  };
  const south = (b: Bot, t: number) => b.solids[t].z + b.solids[t].hz;
  it('8D: three stones, first to stand on, then to weigh the plates down', () => {
    const b = new Bot(8), c = b.realm.ascents[8], tiers = c.rests.length, steps = b.solids.slice(tiers), mine = b.realm.stones[0];
    lay(b, c.x, south(b, 0) + 0.8, 3);
    expect(b.until(() => b.e.grounded && b.e.on === mine[2], () => b.toward(mine[2].x, mine[2].z), 6)).toBe(true);
    expect(b.until(() => b.e.grounded && b.e.on === b.solids[0], () => ({ z: -1, jump: b.e.grounded }), 4)).toBe(true);
    // one plate, two plates and a stone to start from, three plates
    const ways = [{ p: [0], s: [0, 1], stone: true }, { p: [1, 2], s: [2, 3], stone: true }, { p: [3, 4, 5], s: [4, 5, 6], stone: false }];
    ways.forEach(({ p, s, stone }, i) => {
      const t = i + 1, out = b.solids[t].hx + 1.75;
      if (t === 3) b.walk(c.x - out, c.z + out);
      for (const k of p) {
        expect(steps[s[p.indexOf(k)]].off).toBe(true);
        if (k === 4) b.walk(c.x - out, c.z - out + 1.5), b.walk(c.x - 2, c.z - out + 0.6);
        if (k === 5) b.walk(c.x + out, c.z - out);
        if (k === 4) {
          b.walk(plates[k].x - 1.5, plates[k].z, 0.12);
          b.until(() => b.e.speed < 0.05, () => ({}), 1);
          b.e.face = Math.PI / 2;
          b.tick({ power: true });
          b.walk(c.x - 2, c.z - out - 1.1), b.walk(c.x + 2, c.z - out - 1.1);
        } else if (k === 5) {
          b.walk(plates[k].x, plates[k].z - 1.5, 0.12);
          b.until(() => b.e.speed < 0.05, () => ({}), 1);
          b.e.face = 0;
          b.tick({ power: true });
          b.walk(c.x + out + 1.1, c.z - 2), b.walk(c.x + out + 1.1, c.z + 2), b.walk(c.x + out, c.z + out);
        } else lay(b, plates[k].x, plates[k].z);
        b.tick();
        expect(b.realm.weighed(k), `plate ${k}`).toBe(true);
      }
      if (stone) {
        lay(b, c.x - 2.2, south(b, t) + 0.8);
        const last = mine[mine.length - 1];
        expect(b.hop(last), `onto the stone, tier ${t}`).toBe(true);
      }
      for (const k of s) expect(b.hop(steps[k]), `step ${k}`).toBe(true);
      expect(b.until(() => b.e.grounded && b.e.on === b.solids[t], () => ({ z: -1, jump: b.e.grounded }), 4), `tier ${t}`).toBe(true);
    });
    b.walk(c.x, c.z);
    expect(b.atTop).toBe(true);
  });
  it('8D: with a friend, two stones each: the third wall wants three, so the friend lays one', () => {
    const b = new Bot(8), c = b.realm.ascents[8], steps = b.solids.slice(c.rests.length), t = 2;
    friend(b);
    b.e.put(c.x, b.solids[t - 1].y1, south(b, t) + 1.6);
    lay(b, plates[1].x, plates[1].z);
    lay(b, plates[2].x, plates[2].z);
    b.tick();
    expect(steps.slice(2, 4).map((s) => s.off)).toEqual([false, false]);
    // both plates weighed down, and no stone left to reach the first step from
    b.walk(steps[2].x, south(b, t) + 2.6);
    b.until(() => false, () => ({ ...b.toward(steps[2].x, steps[2].z), jump: b.e.grounded }), 3);
    expect(b.e.y).toBeLessThan(b.solids[t - 1].y1 + 2.5);
    b.walk(steps[2].x, south(b, t) + 3);
    // one more of my own takes the oldest away; the friend's does not
    lay(b, c.x - 2.2, south(b, t) + 0.8);
    b.tick();
    expect(steps[2].off).toBe(true);
    b.walk(c.x - 2.2, south(b, t) + 3);
    b.realm.setStone(0, plates[1].x, plates[1].y, plates[1].z, 2);
    b.realm.setStone(0, plates[2].x, plates[2].y, plates[2].z, 2);
    b.realm.setStone(1, c.x - 2.2, plates[1].y, south(b, t) + 0.8, 2);
    b.tick();
    expect(b.hop(b.realm.stones[1][0])).toBe(true);
    for (const k of [2, 3]) expect(b.hop(steps[k]), `step ${k}`).toBe(true);
    expect(b.until(() => b.e.on === b.solids[t], () => ({ z: -1, jump: b.e.grounded }), 4)).toBe(true);
  });
  it('8D: with a friend, the last wall: three plates are more than two stones, and the friend has the third', () => {
    const b = new Bot(8), c = b.realm.ascents[8], steps = b.solids.slice(c.rests.length), on = () => [4, 5, 6].filter((k) => !steps[k].off).length;
    friend(b);
    for (const k of [3, 4, 5]) b.realm.setStone(0, plates[k].x, plates[k].y, plates[k].z, 2);
    b.tick();
    expect(on()).toBe(2);
    b.realm.setStone(1, plates[3].x, plates[3].y, plates[3].z, 2);
    b.tick();
    expect(on()).toBe(3);
    b.e.put(steps[4].x, b.solids[2].y1, south(b, 3) + 2.6);
    for (const k of [4, 5, 6]) expect(b.hop(steps[k]), `step ${k}`).toBe(true);
    expect(b.until(() => b.e.on === b.solids[3], () => ({ z: -1, jump: b.e.grounded }), 4)).toBe(true);
    b.walk(c.x, c.z);
    expect(b.atTop).toBe(true);
  });
  it('a wall further off than you can touch is still found by whoever looks further', () => {
    const r = new Realm(), wall = r.ascents[8].solids[0], z = wall.z - wall.hz - 8;
    expect(r.near(wall.x, z)).not.toContain(wall);
    expect(r.near(wall.x, z, 9)).toContain(wall);
  });
  it('8D: no jumping it without a stone, and past the first tier not on three either', () => {
    const b = new Bot(8), c = b.realm.ascents[8], mine = b.realm.stones[0];
    b.walk(c.x, south(b, 0) + 1.5);
    b.until(() => false, () => ({ z: -1, jump: b.e.grounded }), 3);
    expect(b.e.y).toBeLessThan(3);
    b.e.put(c.x - 3, b.solids[0].y1, south(b, 1) + 2);
    lay(b, c.x - 3, south(b, 1) + 0.8, 3);
    expect(b.until(() => b.e.grounded && b.e.on === mine[2], () => b.toward(mine[2].x, mine[2].z), 6)).toBe(true);
    expect(b.until(() => b.e.on === b.solids[1], () => ({ z: -1, jump: b.e.grounded }), 4)).toBe(false);
  });
  /** E, and wait to stand on (or under) a rock. */
  const turn = (b: Bot, s: Solid, go: { x: number; z: number } | null = null) => {
    if (!go) b.until(() => b.e.speed < 0.2, () => ({}), 1);
    b.tick({ power: true, ...go });
    return b.until(() => b.e.grounded && b.e.on === s, () => (go ? b.toward(s.x, s.z) : {}), 3);
  };
  /** Hop to the next underside, upside down. */
  const under = (b: Bot, s: Solid) => b.until(() => b.e.grounded && b.e.on === s, () => {
    const on = b.e.on, w = b.toward(s.x, s.z), n = { nx: 0, nz: 0 };
    return { ...w, jump: !!on && outside(on, b.e.x + w.x * 0.5, b.e.z + w.z * 0.5, n) > 0 };
  }, 5);
  it.each([0, 3, 6])('9D: up and down, along the undersides, under the ferry, and turning in mid-leap (from %s s)', (late) => {
    const b = new Bot(9), s = b.solids, mid = (p: Solid, q: Solid, k = 0.5): [number, number] => [p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k];
    b.until(() => false, () => ({}), late);
    b.walk(s[0].x, s[0].z);
    expect(turn(b, s[0]) && b.e.flip).toBe(true);
    b.walk(...mid(s[0], s[1], 0.55), 0.3);
    expect(turn(b, s[1])).toBe(true);
    b.walk(s[2].x, s[2].z, 0.3);
    expect(turn(b, s[2]) && b.e.flip).toBe(true);
    for (const k of [3, 4, 5]) expect(under(b, s[k]), `underside ${k}`).toBe(true);
    b.walk(s[5].x, s[5].z, 0.3);
    expect(turn(b, s[6])).toBe(true);
    // wait at the far edge until the ferry has come and all but stopped, ride it, and get off at the other end
    b.walk(...mid(s[6], { ...s[FERRY], ...ferryAt(0) }, 0.8), 0.3);
    b.until(() => false, () => ({}), 0.5);
    expect(b.until(() => Math.hypot(s[FERRY].x - b.e.x, s[FERRY].z - b.e.z) < 1.4, () => ({}), 10)).toBe(true);
    expect(turn(b, s[FERRY]) && b.e.flip).toBe(true);
    expect(b.until(() => Math.hypot(s[8].x - b.e.x, s[8].z - b.e.z) < 4.2, () => b.toward(s[FERRY].x, s[FERRY].z), 10)).toBe(true);
    expect(turn(b, s[8])).toBe(true);
    // straight up from the edge there is nothing: it takes a run
    b.walk(s[8].x, s[8].z);
    expect(b.until(() => !b.e.on, () => b.toward(s[9].x, s[9].z), 4)).toBe(true);
    expect(turn(b, s[9], b.toward(s[9].x, s[9].z)) && b.e.flip).toBe(true);
    b.walk(...mid(s[9], s[10], 0.45), 0.3);
    expect(turn(b, s[10])).toBe(true);
    b.walk(s[10].x, s[10].z);
    expect(b.atTop).toBe(true);
    expect(FALLS.top).toBeGreaterThan(b.e.y);
  });
  it('9D: and lands however the frames fall', () => {
    for (let i = 0; i < 40; i++) {
      const b = new Bot(9), s = b.solids[0], dt = 0.0145 + i * 0.0002;
      b.e.put(s.x + 1, ground(s.x + 1, s.z), s.z);
      b.tick();
      b.tick({ power: true });
      for (let t = 0; t < 2; t += dt) b.e.update(dt, still());
      expect(b.e.on, `under, at ${dt}`).toBe(s);
      // and the right way up, from a great height
      b.e.put(s.x + 1, s.y1 + 14, s.z);
      for (let t = 0; t < 3; t += dt) b.e.update(dt, still());
      expect(b.e.on, `on top, at ${dt}`).toBe(s);
    }
  });
  it('10D: small for the breath and the door, great for the step', () => {
    const b = new Bot(10), a = b.realm.ascents[10], floors = b.solids.filter((s) => s.look === 'petal' && s.hx === 8.6);
    b.e.put(a.x, a.rests[0].y, a.z - 11);
    for (let f = 0; f < 3; f++) {
      const wind = a.winds[f], s = Math.sign(a.x - wind.x), step = b.solids.find((p) => p.look === 'petal' && p.hx === 2.2 && p.hz === 4.4 && p.y1 > floors[f].y1 && p.y1 < floors[f].y1 + 3)!;
      if (b.e.small) b.tick({ power: true });
      b.walk(wind.x, wind.z, 0.8);
      expect(b.e.y, 'the great are not lifted').toBeLessThan(wind.y0 + 3);
      b.tick({ power: true });
      expect(b.until(() => b.e.y > floors[f].y1 + 0.5, () => b.toward(wind.x, wind.z), 6), `breath ${f}`).toBe(true);
      expect(b.until(() => b.e.on === floors[f], () => b.toward(a.x - s * 6, a.z), 4), `floor ${f}`).toBe(true);
      expect(b.walk(a.x + s * 1, a.z, 0.4, 6), `door ${f}`).toBe(true);
      expect(b.hop(step, 2), 'the small cannot jump the step').toBe(false);
      b.walk(a.x + s * 1, a.z);
      b.tick({ power: true });
      expect(b.e.small).toBe(false);
      expect(b.hop(step), `step ${f}`).toBe(true);
    }
    expect(b.atTop).toBe(true);
  });
  it('10D: the great cannot pass the little door', () => {
    const b = new Bot(10), a = b.realm.ascents[10], floor = b.solids.find((s) => s.look === 'petal' && s.hx === 8.6)!;
    b.e.put(a.x - 6, floor.y1, a.z);
    b.e.on = floor;
    expect(b.walk(a.x + 1, a.z, 0.4, 3)).toBe(false);
  });
  it('11D: on pillars that breathe', () => {
    const b = new Bot(11);
    for (const [i, s] of b.solids.entries()) {
      b.until(() => s.y1 - b.e.y < 1.1, () => (b.e.on ? b.toward(b.e.on.x, b.e.on.z) : {}), 10);
      expect(b.hop(s, 5), `pillar ${i}`).toBe(true);
    }
    expect(b.atTop).toBe(true);
  });
  it('and no two are built of the same pieces', () => {
    const kinds = new Realm().ascents.map((a) => [...new Set(a.solids.map((s) => `${s.look}:${s.r ? 'o' : '#'}:${s.layer !== undefined}:${!!s.paint}`))].sort().join());
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(11);
    expect(LORE.length).toBe(12);
  });
});

function shiversNear(t: number, at: number, hum: number[]): boolean {
  hum.length = 0;
  for (let s = (t % 7) * 5; s < 84; s += 35) hum.push(83 - s);
  return hum.some((s) => s > at && s - at < 2.6);
}

describe('the land', () => {
  it('is dry and level at every town and gate, and ends in the sea', () => {
    for (const h of HOUSES) expect(ground(h.x, h.z)).toBeGreaterThan(0);
    for (const f of FOLK) expect(ground(f.x, f.z), f.name).toBeGreaterThan(-0.8);
    for (const s of STEEDS) expect(ground(s.x, s.z)).toBeGreaterThan(0);
    expect(ground(WORLD_R, 0)).toBeLessThan(-2);
    ASCENT_SITES.forEach((a, i) => ASCENT_SITES.forEach((c, k) => i < k && expect(Math.hypot(a.x - c.x, a.z - c.z), `${i}-${k}`).toBeGreaterThan(40)));
  });
  it('puts nobody and nothing inside a wall', () => {
    const r = new Realm(), n = { nx: 0, nz: 0 };
    for (const p of [...FOLK, ...STEEDS, ...QUESTS.flatMap((q) => q.spots), ...SEEDS]) for (const s of r.towns) {
      const y = 'y' in p ? (p as { y: number }).y : ground(p.x, p.z);
      if (y < s.y1 - 0.5) expect(outside(s, p.x, p.z, n), `${p.x},${p.z}`).toBeGreaterThan(0.3);
    }
  });
});

describe('what friends share', () => {
  it('opens a few ascents at a time and the last one last', () => {
    const lit = (n: number[]) => (d: number) => n.includes(d);
    expect([...Array(12).keys()].filter((d) => isOpen(d, lit([])))).toEqual([0]);
    expect([...Array(12).keys()].filter((d) => isOpen(d, lit([0])))).toEqual([0, 1, 2, 3]);
    expect(isOpen(11, lit([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBe(false);
    expect(isOpen(11, lit([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))).toBe(true);
  });
  it('merges to the same world whichever message comes first, and saves what lasts', () => {
    const a = new Realm(), b = new Realm();
    a.light(0); a.beginQuest(1); b.takeSeed(3); b.strike(1);
    const am = [...a.marks], bm = [...b.marks];
    a.merge(bm); b.merge(am);
    expect(a.marks).toEqual(b.marks);
    a.endQuest(0);
    const c = new Realm();
    c.load(a.save());
    expect([c.lit(0), c.seed(3), c.questStage(0), c.questStage(1)]).toEqual([true, true, 3, 0]);
    c.load('rubbish');
    expect(c.marks.length).toBe(MARKS);
  });
  it('a timed quest begun again forgets what the last try found', () => {
    const r = new Realm(), q = QUESTS.findIndex((x) => x.name === 'Four bells, one breath');
    r.beginQuest(q); r.find(q, 0);
    expect(r.found(q, 0)).toBe(true);
    for (let i = 0; i < 80; i++) r.update(1);
    expect(r.told.some((t) => t.kind === 'late')).toBe(true);
    r.beginQuest(q);
    expect(r.found(q, 0)).toBe(false);
    QUESTS[q].spots.forEach((_, i) => r.find(q, i));
    expect(r.questStage(q)).toBe(2);
  });
  it('the stag can make the potter’s run in time, and feet cannot', () => {
    const q = QUESTS.find((x) => x.look === 'pot')!, from = FOLK[q.who], far = Math.hypot(q.spots[0].x - from.x, q.spots[0].z - from.z);
    expect(far / 14.5).toBeLessThan(q.limit! * 0.7);
    const b = new Bot(0);
    b.e.put(STEEDS[0].x + 1, ground(STEEDS[0].x + 1, STEEDS[0].z), STEEDS[0].z);
    b.tick({ ride: true });
    expect(b.e.mode).toBe('ride');
    b.until(() => false, () => ({ x: 1 }), 2);
    expect(b.e.speed).toBeGreaterThan(9);
    b.tick({ ride: true });
    expect(b.e.mode).toBe('walk');
  });
  it('houses can be climbed, and breath runs out on a wall', () => {
    const b = new Bot(0), h = HOUSES[1];
    b.e.put(h.x, ground(h.x, h.z + h.hz + 1), h.z + h.hz + 1);
    expect(b.until(() => b.e.grounded && b.e.y > h.h, () => ({ z: -1 }), 12)).toBe(true);
    b.e.put(h.x, ground(h.x, h.z + h.hz + 1), h.z + h.hz + 1);
    b.e.stamina = 2;
    b.until(() => b.did.includes('tired'), () => ({ z: -1 }), 6);
    expect(b.did).toContain('tired');
  });
});
