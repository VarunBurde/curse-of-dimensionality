import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
import {
  ARENA_R,
  PuzzleFactory,
  aimBeam,
  beam,
  bools,
  clamp,
  held,
  near,
  num,
  nums,
  orb,
  pad,
  partsOf,
  pillar,
  polar,
  ring,
  setColour,
  stick,
  tapped,
  wrap,
  DIM,
  GOLD,
  GREEN,
  WHITE,
} from './kit';

// ─────────────────────────── 10D · the hidden and curled ───────────────────────────

/** Untangle: carry the knots until no threads cross. */
const untangle: PuzzleFactory = (kit) => {
  const n = 6;
  // a hexagon with a fan of chords from knot 0: planar when the knots sit round a circle in order
  const edges: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 2], [0, 3], [0, 4]];
  const solution: [number, number][] = Array.from({ length: n }, (_, i) => polar(6, (i / n) * Math.PI * 2));
  const kx = new Array(n).fill(0);
  const kz = new Array(n).fill(0);
  const cross = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => {
    const o = (p: [number, number], q: [number, number], r: [number, number]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  const P = (i: number): [number, number] => [kx[i], kz[i]];
  const crossings = () => {
    let c = 0;
    for (let i = 0; i < edges.length; i++)
      for (let j = i + 1; j < edges.length; j++) {
        const [a, b] = edges[i];
        const [p, q] = edges[j];
        if (a === p || a === q || b === p || b === q) continue;
        if (cross(P(a), P(b), P(p), P(q))) c += 1;
      }
    return c;
  };
  for (let tries = 0; tries < 40; tries++) {
    const order = Array.from({ length: n }, (_, i) => i).sort(() => kit.rand() - 0.5);
    order.forEach((slot, i) => ([kx[i], kz[i]] = polar(8, (slot / n) * Math.PI * 2 + 0.3)));
    if (crossings() >= 2) break;
  }
  let carried = -1; // knot carried by this player
  const carriedBy = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    kit.field(`x${i}`, 'any', () => kx[i], (v) => (kx[i] = num(v, kx[i])));
    kit.field(`z${i}`, 'any', () => kz[i], (v) => (kz[i] = num(v, kz[i])));
    kit.field(`c${i}`, 'any', () => carriedBy[i], (v) => (carriedBy[i] = num(v, -1)));
  }
  const knots = Array.from({ length: n }, () => orb(kit.group, 0.45, WHITE));
  const threads = edges.map(() => beam(kit.group, WHITE, 0.8, 0.05));
  const owner = (i: number) => i % 3;
  return {
    update(_dt, _t, input, me) {
      const rank = kit.team().rank;
      if (carried >= 0) {
        kx[carried] = me.x;
        kz[carried] = me.z;
      }
      if (tapped(input)) {
        if (carried >= 0) {
          carriedBy[carried] = -1;
          carried = -1;
          kit.audio.playPulse(400, 0.08, 'triangle');
        } else {
          const i = knots.findIndex((_, j) => carriedBy[j] < 0 && kit.mine(owner(j)) && near(me, kx[j], kz[j], 1.1));
          if (i >= 0) {
            carried = i;
            carriedBy[i] = rank;
            kit.audio.playPulse(600, 0.08, 'triangle');
          }
        }
      }
      const c = crossings();
      knots.forEach((k, i) => {
        k.position.set(kx[i], carriedBy[i] >= 0 ? 1.6 : 0.6, kz[i]);
        setColour(k, kit.colour(owner(i)));
      });
      edges.forEach(([a, b], j) => {
        aimBeam(threads[j], kx[a], 0.5, kz[a], kx[b], 0.5, kz[b]);
        setColour(threads[j], c === 0 ? GREEN : WHITE, 0.8);
      });
      return c === 0 && carriedBy.every((x) => x < 0);
    },
    prompt: () => `SPACE picks up / puts down a knot of your colour · ${crossings()} crossings left`,
    metric: () => `CROSSINGS ${crossings()}`,
    part: () => `move ${kit.your()} knots`,
    bot(rank, me) {
      if (carried >= 0) {
        const s = solution[carried];
        return near(me, s[0], s[1], 0.2) ? { to: s, tap: 'Space' } : { to: s };
      }
      for (let i = 0; i < n; i++) {
        if (kit.owner(owner(i)) !== rank || carriedBy[i] >= 0) continue;
        if (Math.hypot(kx[i] - solution[i][0], kz[i] - solution[i][1]) < 0.3) continue;
        // (never drop a knot on another's place: those are all on the circle, so carry straight)
        return near(me, kx[i], kz[i], 0.6) ? { to: [kx[i], kz[i]], tap: 'Space' } : { to: [kx[i], kz[i]] };
      }
      return null;
    },
  };
};

/** Touch each string at its harmonic node: ½, ⅓ or ¼ of the way along (shown by its standing wave). */
const harmonics: PuzzleFactory = (kit) => {
  const X0 = -9;
  const LEN = 18;
  const rows = [-5, 0, 5];
  const loops = [2, 3, 4].sort(() => kit.rand() - 0.5);
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  rows.forEach((z) => {
    pillar(kit.group, X0, z, 1.4, 0x6b5a3a, 0.15);
    pillar(kit.group, X0 + LEN, z, 1.4, 0x6b5a3a, 0.15);
    for (let f = 1; f < 12; f++) {
      const m = beam(kit.group, DIM, 0.6, 0.03);
      aimBeam(m, X0 + (LEN * f) / 12, 0.05, z - 0.6, X0 + (LEN * f) / 12, 0.05, z + 0.6);
    }
  });
  const SEG = 48;
  const waves = rows.map(() => Array.from({ length: SEG }, () => beam(kit.group, WHITE, 0.9, 0.04)));
  return {
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        const z = rows[k];
        for (let s = 0; s < SEG; s++) {
          const f0 = s / SEG;
          const f1 = (s + 1) / SEG;
          const amp = done[k] ? 0.05 : 0.5 * Math.sin(t * 8);
          const y0 = 1.2 + amp * Math.sin(Math.PI * loops[k] * f0);
          const y1 = 1.2 + amp * Math.sin(Math.PI * loops[k] * f1);
          aimBeam(waves[k][s], X0 + f0 * LEN, y0, z, X0 + f1 * LEN, y1, z);
          setColour(waves[k][s], done[k] ? GREEN : kit.colour(k), 0.9);
        }
        if (!done[k] && kit.mine(k) && tapped(input) && Math.abs(me.z - z) < 1.2) {
          const node = X0 + LEN / loops[k];
          if (Math.abs(me.x - node) < 0.6) {
            done[k] = true;
            kit.audio.playPulse(220 * loops[k], 0.16, 'sine');
          } else kit.audio.playErrorThud();
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Count the loops in your string’s wave: touch it (SPACE) where the first loop ends',
    metric: () => `HARMONICS ${done.filter(Boolean).length}/3`,
    part: () => `sound ${kit.your()} string`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot: [number, number] = [X0 + LEN / loops[k], rows[k] + 0.6];
        return near(me, spot[0], spot[1], 0.3) ? { to: spot, tap: 'Space' } : { to: spot };
      }
      return null;
    },
  };
};

/** Climb leaves that circle the stem, jumping (SPACE) from each to the next. */
const lotusStem: PuzzleFactory = (kit) => {
  const LEAVES = 7;
  const GAP = 1.4;
  const JUMP = 8;
  const G = 14;
  const reached = [false, false, false];
  kit.field('top', 'max', () => reached.slice(), (v) => bools(v, reached, true));
  pillar(kit.group, 0, 0, LEAVES * GAP + 2, 0x3f8f4a, 0.4);
  const leafAt = (i: number, t: number): [number, number, number] => {
    if (i === LEAVES - 1) return [0, (i + 1) * GAP, 0];
    const [x, z] = polar(3.2, t * (0.35 + (i % 3) * 0.1) * (i % 2 ? -1 : 1) + i * 1.3);
    return [x, (i + 1) * GAP, z];
  };
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(i === LEAVES - 1 ? 1.8 : 1.3, 1.3, 0.15, 24), glowMat(i === LEAVES - 1 ? 0xff9ecb : 0x5cd65c, 0.9));
    kit.group.add(m);
    return m;
  });
  let vy = 0;
  let on = -1; // leaf you stand on (−1: the floor)
  let lastOn = -1; // (the bot: the last leaf it stood on)
  let tNow = 0;
  const prev: [number, number, number][] = Array.from({ length: LEAVES }, () => [0, 0, 0]);
  return {
    controls: '<strong>SPACE</strong> Jump',
    start: [0, 6],
    move(dt, input, me) {
      const [sx, sz] = stick(input);
      const len = Math.hypot(sx, sz) || 1;
      me.x += (sx / len) * 6 * dt;
      me.z += (sz / len) * 6 * dt;
      // ride the leaf you stand on
      if (on >= 0) {
        const [x, , z] = leafAt(on, tNow);
        me.x += x - prev[on][0];
        me.z += z - prev[on][2];
      }
      if (tapped(input) && (on >= 0 || me.y <= 0)) {
        vy = JUMP;
        on = -1;
      }
      vy -= G * dt;
      const ny = me.y + vy * dt;
      if (vy <= 0) {
        for (let i = 0; i < LEAVES; i++) {
          const [x, y, z] = leafAt(i, tNow);
          const r = i === LEAVES - 1 ? 1.8 : 1.3;
          if (me.y >= y - 0.05 && ny <= y && Math.hypot(me.x - x, me.z - z) < r) {
            me.y = y;
            vy = 0;
            on = i;
            return true;
          }
        }
      }
      if (on >= 0) {
        const [x, y, z] = leafAt(on, tNow);
        if (Math.hypot(me.x - x, me.z - z) > (on === LEAVES - 1 ? 1.8 : 1.3)) on = -1;
        else {
          me.y = y;
          vy = 0;
          return true;
        }
      }
      me.y = Math.max(0, ny);
      if (me.y <= 0) vy = Math.max(0, vy);
      const r = Math.hypot(me.x, me.z);
      if (r > 12.4) {
        me.x *= 12.4 / r;
        me.z *= 12.4 / r;
      }
      return true;
    },
    update(_dt, t, _input) {
      tNow = t;
      for (let i = 0; i < LEAVES; i++) {
        const p = leafAt(i, t);
        leaves[i].position.set(p[0], p[1] - 0.08, p[2]);
        prev[i] = p;
      }
      if (on === LEAVES - 1) {
        const team = kit.team();
        for (const k of partsOf(team.rank, 3, team))
          if (!reached[k]) {
            reached[k] = true;
            kit.audio.playPulse(1046, 0.16, 'sine');
          }
      }
      return reached.every(Boolean);
    },
    prompt: () => (on === LEAVES - 1 ? 'You reached the flower!' : 'Jump (SPACE) from leaf to leaf up to the flower at the top'),
    metric: () => `UP THE STEM ${reached.filter(Boolean).length}/3`,
    part: () => 'climb to the flower',
    bot(rank, me) {
      const team = kit.team();
      if (partsOf(rank, 3, team).every((k) => reached[k])) return null;
      if (on >= 0) lastOn = on;
      else if (me.y <= 0) lastOn = -1;
      const next = lastOn + 1;
      if (next >= LEAVES) return null;
      const [x, y, z] = leafAt(next, tNow + 0.15);
      void y;
      if (on >= 0 || me.y <= 0) return { to: [x, z], tap: 'Space' };
      return { to: [x, z] };
    },
  };
};

/** A world that wraps round like a donut: chase your runaway spark. */
const donutWorld: PuzzleFactory = (kit) => {
  const HALF = 9;
  const wrapC = (v: number) => wrap(v + HALF, HALF * 2) - HALF;
  const tdist = (a: number, b: number) => {
    const d = Math.abs(a - b) % (HALF * 2);
    return Math.min(d, HALF * 2 - d);
  };
  const sx = [0, 0, 0];
  const sz = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    [sx[k], sz[k]] = polar(5, (k / 3) * Math.PI * 2);
    kit.field(`x${k}`, 'any', () => sx[k], (v) => (sx[k] = num(v, sx[k])));
    kit.field(`z${k}`, 'any', () => sz[k], (v) => (sz[k] = num(v, sz[k])));
  }
  const caught = [false, false, false];
  kit.field('caught', 'max', () => caught.slice(), (v) => bools(v, caught, true));
  // the square world and its edges (which join)
  for (const [a, b, c, d] of [[-HALF, -HALF, HALF, -HALF], [HALF, -HALF, HALF, HALF], [HALF, HALF, -HALF, HALF], [-HALF, HALF, -HALF, -HALF]]) {
    const m = beam(kit.group, 0xb08aff, 0.8, 0.08);
    aimBeam(m, a, 0.1, b, c, 0.1, d);
  }
  const sparks = [0, 1, 2].map(() => orb(kit.group, 0.4, WHITE));
  const ghosts = [0, 1, 2].map(() => orb(kit.group, 0.4, WHITE, 0.3));
  return {
    start: [0, 6],
    move(dt, input, me) {
      const [x, z] = stick(input);
      const len = Math.hypot(x, z) || 1;
      me.x = wrapC(me.x + (x / len) * 7 * dt);
      me.z = wrapC(me.z + (z / len) * 7 * dt);
      return true;
    },
    update(dt, t, _input, me) {
      for (let k = 0; k < 3; k++) {
        if (!caught[k] && kit.mine(k)) {
          // it runs straight away from you along the shortest way round, a little slower than you
          let dx = sx[k] - me.x;
          let dz = sz[k] - me.z;
          if (Math.abs(dx) > HALF) dx -= Math.sign(dx) * HALF * 2;
          if (Math.abs(dz) > HALF) dz -= Math.sign(dz) * HALF * 2;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 6) {
            sx[k] = wrapC(sx[k] + (dx / d) * 5.2 * dt + Math.sin(t * 2 + k) * 0.8 * dt);
            sz[k] = wrapC(sz[k] + (dz / d) * 5.2 * dt + Math.cos(t * 2 + k) * 0.8 * dt);
          }
          if (tdist(sx[k], me.x) < 0.9 && tdist(sz[k], me.z) < 0.9) {
            caught[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        sparks[k].visible = !caught[k];
        sparks[k].position.set(sx[k], 0.7, sz[k]);
        setColour(sparks[k], kit.colour(k));
        // its echo across the nearest edge, so you can see it come round
        ghosts[k].visible = !caught[k] && (Math.abs(sx[k]) > HALF - 2 || Math.abs(sz[k]) > HALF - 2);
        ghosts[k].position.set(Math.abs(sx[k]) > HALF - 2 ? sx[k] - Math.sign(sx[k]) * HALF * 2 : sx[k], 0.7, Math.abs(sz[k]) > HALF - 2 ? sz[k] - Math.sign(sz[k]) * HALF * 2 : sz[k]);
        setColour(ghosts[k], kit.colour(k), 0.3);
      }
      return caught.every(Boolean);
    },
    prompt: () => 'Off one edge, on at the other · catch your spark',
    metric: () => `CAUGHT ${caught.filter(Boolean).length}/3`,
    part: () => `catch ${kit.your()} spark`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!caught[k]) return { to: [sx[k], sz[k]] };
      return null;
    },
  };
};

/** Draw the figure in one stroke, never going over a line twice (an Euler path). */
const constellation: PuzzleFactory = (kit) => {
  // a little house: square, roof, and one diagonal; exactly two odd stars (start at one of them)
  const stars: [number, number][] = [[-4, 5], [4, 5], [4, -1], [-4, -1], [0, -6]];
  const edges: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 2], [0, 2]];
  const deg = stars.map((_, i) => edges.filter((e) => e.includes(i)).length);
  const odd = stars.map((_, i) => i).filter((i) => deg[i] % 2 === 1);
  const used: boolean[] = new Array(edges.length).fill(false);
  let cur = -1;
  kit.field('used', 'any', () => used.slice(), (v) => bools(v, used));
  kit.field('cur', 'any', () => cur, (v) => (cur = num(v, -1)));
  const owner = (e: number) => e % 3;
  const starM = stars.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat(WHITE));
    m.position.set(x, 0.8, z);
    kit.group.add(m);
    return m;
  });
  const lines = edges.map(([a, b]) => {
    const m = beam(kit.group, WHITE, 0.3, 0.06);
    aimBeam(m, stars[a][0], 0.6, stars[a][1], stars[b][0], 0.6, stars[b][1]);
    return m;
  });
  const clear = () => {
    used.fill(false);
    cur = -1;
  };
  const edgeBetween = (a: number, b: number) => edges.findIndex(([p, q], i) => !used[i] && ((p === a && q === b) || (p === b && q === a)));
  /** Next star to tap to finish the drawing from here, or −1 if it can't be finished. */
  const nextStar = (): number => {
    if (cur < 0) return odd[0] ?? 0;
    const u = used.slice();
    const dfs = (at: number): boolean => {
      if (u.every(Boolean)) return true;
      for (let i = 0; i < edges.length; i++) {
        if (u[i] || !edges[i].includes(at)) continue;
        u[i] = true;
        if (dfs(edges[i][0] === at ? edges[i][1] : edges[i][0])) return true;
        u[i] = false;
      }
      return false;
    };
    for (let i = 0; i < edges.length; i++) {
      if (u[i] || !edges[i].includes(cur)) continue;
      u[i] = true;
      const n = edges[i][0] === cur ? edges[i][1] : edges[i][0];
      if (dfs(n)) return n;
      u[i] = false;
    }
    return -1;
  };
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        const s = stars.findIndex(([x, z]) => near(me, x, z, 1.1));
        if (s >= 0) {
          if (cur < 0) {
            if (kit.mine(0)) cur = s;
          } else {
            const e = edgeBetween(cur, s);
            if (e >= 0 && kit.mine(owner(e))) {
              used[e] = true;
              cur = s;
              kit.audio.playPulse(500 + used.filter(Boolean).length * 60, 0.1, 'sine');
            } else if (e < 0 && s !== cur) {
              clear();
              kit.audio.playErrorThud();
            }
          }
        }
      }
      starM.forEach((m, i) => {
        setColour(m, i === cur ? GOLD : WHITE);
        m.rotation.y = t;
      });
      lines.forEach((m, i) => setColour(m, used[i] ? GREEN : kit.colour(owner(i)), used[i] ? 1 : 0.35));
      return used.every(Boolean);
    },
    prompt: () => (cur < 0 ? 'Start the drawing: SPACE on a star' : 'SPACE on a star joined to the gold one draws that line · a wrong star clears it'),
    metric: () => `LINES ${used.filter(Boolean).length}/${edges.length}`,
    part: () => `draw the lines in ${kit.your() === 'your' ? 'your colour' : kit.your()}`,
    bot(rank, me) {
      let s = nextStar();
      if (s < 0) {
        // stuck: tap a star not joined to the current one, to clear
        s = stars.findIndex((_, i) => i !== cur && edgeBetween(cur, i) < 0);
        if (kit.owner(0) !== rank) return null;
      } else if (cur < 0) {
        if (kit.owner(0) !== rank) return null;
      } else if (kit.owner(owner(edgeBetween(cur, s))) !== rank) return null;
      const [x, z] = stars[s];
      return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
    },
  };
};

/** Shrink onto the rope (SPACE): it is a tube, with a hidden direction round it. */
const ropeTube: PuzzleFactory = (kit) => {
  const R = 1.2;
  const Y = 2;
  const L = 11;
  const n = 6;
  const seeds: [number, number][] = []; // [x along, angle round]
  for (let i = 0; i < n; i++) seeds.push([-9 + kit.rand() * 18, kit.rand() * Math.PI * 2]);
  const got: boolean[] = new Array(n).fill(false);
  kit.field('got', 'max', () => got.slice(), (v) => bools(v, got, true));
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L * 2, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  rope.rotation.z = Math.PI / 2;
  rope.position.y = Y;
  kit.group.add(rope);
  pillar(kit.group, -L, 0, Y + 0.3, 0x6b4a2a, 0.3);
  pillar(kit.group, L, 0, Y + 0.3, 0x6b4a2a, 0.3);
  const onTube = (u: number, a: number): [number, number, number] => [u, Y + Math.sin(a) * (R + 0.08), Math.cos(a) * (R + 0.08)];
  const seedM = seeds.map(([u, a]) => {
    const m = orb(kit.group, 0.18, WHITE);
    m.position.set(...onTube(u, a));
    return m;
  });
  let tiny = false;
  let u = 0;
  let ang = 0;
  return {
    controls: '<strong>SPACE</strong> Shrink / grow · tiny: <strong>A / D</strong> along, <strong>W / S</strong> round',
    move(dt, input, me) {
      if (!tiny) return false;
      const [sx, sz] = stick(input);
      u = clamp(u + sx * 4 * dt, -L + 0.5, L - 0.5);
      ang = wrap(ang - sz * 2.2 * dt, Math.PI * 2);
      const [x, y, z] = onTube(u, ang);
      me.x = x;
      me.y = y - 0.75;
      me.z = z;
      return true;
    },
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        if (tiny) {
          tiny = false;
          me.y = 0;
          me.z = 2.5;
        } else if (Math.abs(me.z) < 2.5 && Math.abs(me.x) < L) {
          tiny = true;
          u = me.x;
          ang = 0;
          kit.audio.playPulse(1200, 0.1, 'sine');
        }
      }
      for (let i = 0; i < n; i++) {
        seedM[i].visible = !got[i];
        // only a tiny you can make them out
        setColour(seedM[i], kit.colour(i % 3), tiny ? 1 : 0.15);
        if (!got[i] && tiny && kit.mine(i % 3) && Math.abs(u - seeds[i][0]) < 0.5 && Math.abs(Math.atan2(Math.sin(ang - seeds[i][1]), Math.cos(ang - seeds[i][1]))) < 0.4) {
          got[i] = true;
          kit.audio.playPulse(900, 0.1, 'sine');
        }
      }
      return got.every(Boolean);
    },
    prompt: () => (tiny ? 'Tiny on the tube: A / D along it, W / S round it · SPACE to grow' : 'Stand by the rope and press SPACE to shrink onto it'),
    metric: () => `SEEDS ${got.filter(Boolean).length}/${n}`,
    part: () => `gather ${kit.your()} seeds`,
    bot(rank, me) {
      for (let i = 0; i < n; i++) {
        if (got[i] || kit.owner(i % 3) !== rank) continue;
        const [su, sa] = seeds[i];
        if (!tiny) return Math.abs(me.z) < 1 ? { to: [su, 0.5], tap: 'Space' } : { to: [su, 0.5] };
        const keys: string[] = [];
        if (u < su - 0.2) keys.push('KeyD');
        if (u > su + 0.2) keys.push('KeyA');
        const da = Math.atan2(Math.sin(sa - ang), Math.cos(sa - ang));
        if (da > 0.15) keys.push('KeyW');
        if (da < -0.15) keys.push('KeyS');
        return { keys };
      }
      return null;
    },
  };
};

// ─────────────────────────── 11D · universes ───────────────────────────

/** The world breathes; be on your star at the full in-breath. */
const breath: PuzzleFactory = (kit) => {
  const PERIOD = 8;
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const base = [0, 1, 2].map((k) => [5 + kit.rand() * 6, (k / 3) * Math.PI * 2 + kit.rand()]);
  const stars = base.map(() => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat(WHITE));
    kit.group.add(m);
    return m;
  });
  const rim = ring(kit.group, 0, 0, ARENA_R - 0.5, 0x9fd8ff, 0.5, 0.1);
  const inhale = (t: number) => 0.5 - 0.5 * Math.cos((t / PERIOD) * Math.PI * 2); // 0 out → 1 in
  const at = (k: number, t: number): [number, number] => polar(base[k][0] * (1 - 0.55 * inhale(t)), base[k][1] + t * 0.15);
  let tNow = 0;
  return {
    update(_dt, t, _input, me) {
      tNow = t;
      const s = inhale(t);
      rim.scale.setScalar(1 - 0.25 * s);
      for (let k = 0; k < 3; k++) {
        const [x, z] = at(k, t);
        stars[k].position.set(x, 0.8, z);
        setColour(stars[k], done[k] ? GREEN : kit.colour(k));
        if (!done[k] && kit.mine(k) && s > 0.96 && near(me, x, z, 1)) {
          done[k] = true;
          kit.audio.playPulse(660, 0.16, 'sine');
        }
      }
      return done.every(Boolean);
    },
    prompt: () => `Breath ${Math.round(inhale(tNow) * 100)}% · be on your star at the full breath`,
    metric: () => `ON THE BREATH ${done.filter(Boolean).length}/3`,
    part: () => `ride ${kit.your()} star`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!done[k]) return { to: at(k, tNow + 0.03) };
      return null;
    },
  };
};

/** Place prisms so a beam from the sky bends down, prism by prism, onto Earth. */
const lightDown: PuzzleFactory = (kit) => {
  const TURN = -Math.PI / 3;
  const S: [number, number] = [-10, -8];
  let dir = 0.15;
  const correct: [number, number][] = [];
  let p: [number, number] = S;
  const lens = [6, 6.5, 6];
  for (let k = 0; k < 3; k++) {
    p = [p[0] + Math.cos(dir) * lens[k], p[1] + Math.sin(dir) * lens[k]];
    correct.push(p);
    dir -= TURN;
  }
  const EARTH: [number, number] = [p[0] + Math.cos(dir) * 5, p[1] + Math.sin(dir) * 5];
  // each prism's spots: the right one plus three decoys nearby
  const spots: [number, number][][] = correct.map((c) => {
    const list: [number, number][] = [c];
    for (let tries = 0; list.length < 4 && tries < 200; tries++) {
      const [dx, dz] = polar(2 + kit.rand() * 1.5 + tries * 0.02, kit.rand() * Math.PI * 2);
      const q: [number, number] = [clamp(c[0] + dx, -11, 11), clamp(c[1] + dz, -11, 11)];
      if (list.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > 1.6)) list.push(q);
    }
    return list.sort(() => kit.rand() - 0.5);
  });
  const answer = spots.map((list, k) => list.indexOf(correct[k]));
  const choice = [-1, -1, -1];
  for (let k = 0; k < 3; k++) kit.field(`c${k}`, 'any', () => choice[k], (v) => (choice[k] = num(v, -1)));
  const marks = spots.map((list) => list.map(([x, z]) => ring(kit.group, x, z, 0.5, WHITE, 0.5, 0.05)));
  const prismsM = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 3), glowMat(WHITE, 0.9));
    kit.group.add(m);
    return m;
  });
  const sourceM = orb(kit.group, 0.6, 0xfff2b0);
  sourceM.position.set(S[0], 1, S[1]);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), glowMat(0x3a8cff));
  earth.position.set(EARTH[0], 1, EARTH[1]);
  kit.group.add(earth);
  const segs = [0, 1, 2, 3].map(() => beam(kit.group, 0xfff2b0, 0.9, 0.06));
  /** Follow the light: from the source, turning at each prism it meets. */
  const trace = (): { pts: [number, number][]; home: boolean } => {
    const placed = choice.map((c, k) => (c >= 0 ? spots[k][c] : null));
    const pts: [number, number][] = [S];
    let at: [number, number] = S;
    let d = 0.15;
    const left = new Set([0, 1, 2]);
    for (let step = 0; step < 4; step++) {
      const dx = Math.cos(d);
      const dz = Math.sin(d);
      let best = -1;
      let bt = 1e9;
      for (const k of left) {
        const q = placed[k];
        if (!q) continue;
        const t = (q[0] - at[0]) * dx + (q[1] - at[1]) * dz;
        const off = Math.abs((q[0] - at[0]) * dz - (q[1] - at[1]) * dx);
        if (t > 0.2 && off < 0.5 && t < bt) [bt, best] = [t, k];
      }
      const et = (EARTH[0] - at[0]) * dx + (EARTH[1] - at[1]) * dz;
      const eoff = Math.abs((EARTH[0] - at[0]) * dz - (EARTH[1] - at[1]) * dx);
      if (et > 0 && eoff < 0.8 && (best < 0 || et < bt)) {
        pts.push(EARTH);
        return { pts, home: true };
      }
      if (best < 0) {
        pts.push([at[0] + dx * 30, at[1] + dz * 30]);
        return { pts, home: false };
      }
      at = placed[best]!;
      pts.push(at);
      left.delete(best);
      d -= TURN;
    }
    return { pts, home: false };
  };
  let result = trace();
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (!kit.mine(k)) continue;
          const i = spots[k].findIndex(([x, z]) => near(me, x, z, 0.6));
          if (i >= 0) {
            choice[k] = i;
            kit.audio.playPulse(500, 0.08, 'triangle');
          }
        }
      }
      result = trace();
      segs.forEach((s, j) => {
        s.visible = j < result.pts.length - 1;
        if (s.visible) {
          const a = result.pts[j];
          const b = result.pts[j + 1];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const f = Math.min(1, 26 / len);
          aimBeam(s, a[0], 1, a[1], a[0] + (b[0] - a[0]) * f, 1, a[1] + (b[1] - a[1]) * f);
        }
        setColour(s, result.home ? GREEN : 0xfff2b0, 0.9);
      });
      prismsM.forEach((m, k) => {
        m.visible = choice[k] >= 0;
        if (choice[k] >= 0) m.position.set(spots[k][choice[k]][0], 1, spots[k][choice[k]][1]);
        m.rotation.y = t;
        setColour(m, kit.colour(k), 0.9);
      });
      marks.forEach((list, k) => list.forEach((m) => setColour(m, kit.colour(k), 0.5)));
      return result.home;
    },
    prompt: () => 'SPACE on a ring of your colour moves your prism there · each prism turns the light the same way',
    metric: () => (result.home ? 'THE LIGHT REACHES EARTH' : `PRISMS ${choice.filter((c) => c >= 0).length}/3`),
    part: () => `place ${kit.your()} prism`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (choice[k] === answer[k]) continue;
        const s = spots[k][answer[k]];
        return near(me, s[0], s[1], 0.3) ? { to: s, tap: 'Space' } : { to: s };
      }
      return null;
    },
  };
};

/** Universes with clocks at different speeds: put them in slots from slowest to fastest. */
const sortUniverses: PuzzleFactory = (kit) => {
  const n = 4;
  const speed = [0.6, 1.3, 2.1, 3.2].sort(() => kit.rand() - 0.5);
  const rankOf = speed.map((s) => speed.slice().sort((a, b) => a - b).indexOf(s));
  const home: [number, number][] = Array.from({ length: n }, (_, i) => polar(9.5, (i / n) * Math.PI * 2 + 0.4));
  const slots: [number, number][] = Array.from({ length: n }, (_, j) => [(j - 1.5) * 3.2, -3]);
  const loc = new Array(n).fill(-1); // −1 home, −2 carried, else slot
  for (let i = 0; i < n; i++) kit.field(`l${i}`, 'any', () => loc[i], (v) => (loc[i] = num(v, -1)));
  const owner = (i: number) => i % 3;
  slots.forEach(([x, z]) => ring(kit.group, x, z, 1.1, WHITE, 0.7, 0.08));
  const bubbles = home.map(() => new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), glowMat(WHITE, 0.35)));
  bubbles.forEach((b) => kit.group.add(b));
  const hands = home.map(() => beam(kit.group, 0xffffff, 1, 0.05));
  const posOf = (i: number, me: THREE.Vector3): [number, number, number] =>
    loc[i] === -2 ? (kit.mine(owner(i)) ? [me.x, 2.2, me.z] : [0, -20, 0]) : loc[i] >= 0 ? [slots[loc[i]][0], 1.2, slots[loc[i]][1]] : [home[i][0], 1.2, home[i][1]];
  const sorted = () => loc.every((l, i) => l === rankOf[i]);
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        const carrying = loc.findIndex((l, i) => l === -2 && kit.mine(owner(i)));
        if (carrying >= 0) {
          const j = slots.findIndex(([x, z]) => near(me, x, z, 1.3));
          loc[carrying] = j >= 0 && !loc.includes(j) ? j : -1;
          kit.audio.playPulse(500, 0.08, 'triangle');
        } else {
          const i = loc.findIndex((l, k) => l !== -2 && kit.mine(owner(k)) && near(me, posOf(k, me)[0], posOf(k, me)[2], 1.3));
          if (i >= 0) loc[i] = -2;
        }
      }
      for (let i = 0; i < n; i++) {
        const [x, y, z] = posOf(i, me);
        bubbles[i].position.set(x, y, z);
        setColour(bubbles[i], kit.colour(owner(i)), 0.35);
        const a = t * speed[i] * 2;
        aimBeam(hands[i], x, y, z, x + Math.sin(a) * 0.7, y + Math.cos(a) * 0.7, z);
      }
      return sorted();
    },
    prompt: () => 'Watch the clocks inside the universes · SPACE carries one · slots go slowest (left) to fastest (right)',
    metric: () => `IN ORDER ${loc.filter((l, i) => l === rankOf[i]).length}/${n}`,
    part: () => `carry ${kit.your()} universes`,
    bot(rank, me) {
      const carrying = loc.findIndex((l, i) => l === -2 && kit.owner(owner(i)) === rank);
      if (carrying >= 0) {
        const s = slots[rankOf[carrying]];
        return near(me, s[0], s[1], 0.5) ? { to: s, tap: 'Space' } : { to: s };
      }
      for (let i = 0; i < n; i++) {
        if (kit.owner(owner(i)) !== rank || loc[i] === rankOf[i] || loc[i] === -2) continue;
        const [x, , z] = posOf(i, me);
        return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      return null;
    },
  };
};

/** Twelve stones, each with as many rings as its dimension: step on them in order, 0 to 11. */
const remember: PuzzleFactory = (kit) => {
  const order = Array.from({ length: 12 }, (_, i) => i).sort(() => kit.rand() - 0.5);
  const pos: [number, number][] = order.map((_, slot) => polar(slot % 2 ? 9.5 : 6, (slot / 12) * Math.PI * 2));
  const where = new Array(12).fill(0); // dimension → position index
  order.forEach((dim, slot) => (where[dim] = slot));
  let progress = 0;
  kit.field('prog', 'any', () => progress, (v) => (progress = num(v)));
  const tops = pos.map(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.4));
  order.forEach((dim, slot) => {
    const [x, z] = pos[slot];
    if (dim === 0) {
      const d = orb(kit.group, 0.15, WHITE);
      d.position.set(x, 0.5, z);
    }
    for (let r = 0; r < dim; r++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 20), glowMat(WHITE));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, 0.4 + r * 0.16, z);
      kit.group.add(m);
    }
  });
  const owner = (dim: number) => dim % 3;
  return {
    update(_dt, _t, input, me) {
      if (tapped(input) && progress < 12) {
        const slot = pos.findIndex(([x, z]) => near(me, x, z, 1));
        if (slot >= 0) {
          const dim = order[slot];
          if (dim === progress && kit.mine(owner(dim))) {
            progress += 1;
            kit.audio.playPulse(260 * Math.pow(2, progress / 12), 0.12, 'sine');
          } else if (dim !== progress && dim > progress - 1) {
            progress = 0;
            kit.audio.playErrorThud();
          }
        }
      }
      tops.forEach((m, slot) => setColour(m, order[slot] < progress ? GREEN : kit.colour(owner(order[slot])), order[slot] < progress ? 0.9 : 0.4));
      return progress >= 12;
    },
    prompt: () => `Each stone has as many rings as its dimension · step on them in order: next is ${progress}D`,
    metric: () => `CLIMBED ${progress}/12`,
    part: () => `step on ${kit.your()} stones`,
    bot(rank, me) {
      if (progress >= 12 || kit.owner(owner(progress)) !== rank) return null;
      const p = pos[where[progress]];
      return near(me, p[0], p[1], 0.5) ? { to: p, tap: 'Space' } : { to: p };
    },
  };
};

/** Breathe with the ocean: hold SPACE to grow your circle, let go to shrink it; follow the guide. */
const lastBreath: PuzzleFactory = (kit) => {
  const PERIOD = 5;
  const prog = [0, 0, 0];
  const size = [1, 1, 1];
  for (let k = 0; k < 3; k++) kit.field(`p${k}`, 'any', () => prog[k], (v) => (prog[k] = num(v)));
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(7, (k / 3) * Math.PI * 2 + Math.PI / 2));
  const guides = pos.map(([x, z]) => ring(kit.group, x, z, 1, WHITE, 0.4, 0.05));
  const mine = pos.map(([x, z]) => ring(kit.group, x, z, 1, WHITE, 0.9, 0.1));
  const bars = pos.map(([x, z]) => {
    const p = pad(kit.group, x, z, 0.5, WHITE, 0.8);
    return p;
  });
  const guide = (t: number) => 2 + 1.4 * Math.sin((t / PERIOD) * Math.PI * 2);
  let tNow = 0;
  return {
    controls: '<strong>HOLD SPACE</strong> Breathe in',
    update(dt, t, input, me) {
      tNow = t;
      const g = guide(t);
      for (let k = 0; k < 3; k++) {
        const [x, z] = pos[k];
        if (prog[k] < 1 && kit.mine(k) && near(me, x, z, 4)) {
          size[k] = clamp(size[k] + (held(input) ? 1.9 : -1.9) * dt, 0.4, 3.6);
          prog[k] = Math.abs(size[k] - g) < 0.4 ? Math.min(1, prog[k] + dt / 8) : Math.max(0, prog[k] - dt / 20);
          if (prog[k] >= 1) kit.audio.playPulse(528, 0.16, 'sine');
        }
        guides[k].scale.setScalar(g);
        mine[k].scale.setScalar(prog[k] >= 1 ? g : size[k]);
        setColour(mine[k], prog[k] >= 1 ? GREEN : kit.colour(k), 0.9);
        bars[k].scale.set(0.2 + prog[k] * 1.6, 1, 0.2 + prog[k] * 1.6);
        setColour(bars[k], prog[k] >= 1 ? GREEN : kit.colour(k), 0.8);
      }
      return prog.every((p) => p >= 1);
    },
    prompt: () => 'Stand in your circle · hold SPACE as the guide grows, let go as it shrinks',
    metric: () => `CALM ${Math.round((prog.reduce((a, b) => a + b, 0) / 3) * 100)}%`,
    part: () => `breathe in ${kit.your()} circle`,
    bot(rank, me) {
      const k = partsOf(rank, 3, kit.team()).find((j) => prog[j] < 1);
      if (k === undefined) return null;
      if (!near(me, pos[k][0], pos[k][1], 0.5)) return { to: pos[k] };
      return size[k] < guide(tNow + 0.05) ? { to: pos[k], keys: ['Space'] } : { to: pos[k] };
    },
  };
};

/** Two shadows close in along your lane; be where they meet, and ring (SPACE) as they touch. */
const sheetsTouch: PuzzleFactory = (kit) => {
  const CYCLE = 7;
  const lanes = [-6, 0, 6];
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const meet = (k: number, n: number) => {
    const h = Math.sin(n * 91.7 + k * 13.3 + kit.stage) * 43758.5;
    return -7 + (h - Math.floor(h)) * 14;
  };
  const phase = (k: number, t: number) => {
    const s = t + k * 2.1;
    const n = Math.floor(s / CYCLE);
    return { n, f: (s - n * CYCLE) / CYCLE };
  };
  const TOUCH = 0.8; // fraction of the cycle when they touch
  const left = lanes.map(() => beam(kit.group, 0x9fd8ff, 0.7, 0.4));
  const right = lanes.map(() => beam(kit.group, 0xffb0e0, 0.7, 0.4));
  const flash = lanes.map(() => orb(kit.group, 0.8, WHITE));
  let tNow = 0;
  return {
    update(_dt, t, input, me) {
      tNow = t;
      for (let k = 0; k < 3; k++) {
        const { n, f } = phase(k, t);
        const m = meet(k, n);
        const close = Math.min(1, f / TOUCH);
        const xl = -12 + (m + 12) * close;
        const xr = 12 - (12 - m) * close;
        const z = lanes[k];
        aimBeam(left[k], xl - 1.5, 0.08, z, xl, 0.08, z);
        aimBeam(right[k], xr, 0.08, z, xr + 1.5, 0.08, z);
        flash[k].visible = done[k] || (f > TOUCH && f < TOUCH + 0.05);
        flash[k].position.set(m, 1, z);
        setColour(flash[k], done[k] ? GREEN : WHITE);
        if (!done[k] && kit.mine(k) && tapped(input) && Math.abs(me.z - z) < 1.5) {
          if (Math.abs(f - TOUCH) * CYCLE < 0.3 && Math.abs(me.x - m) < 1.2) {
            done[k] = true;
            kit.audio.playBreakoutRiser(11);
          } else kit.audio.playErrorThud();
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Watch the two shadows in your lane: stand where they will meet, and press SPACE as they touch',
    metric: () => `BANGS ${done.filter(Boolean).length}/3`,
    part: () => `catch the touch in ${kit.your()} lane`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const { n, f } = phase(k, tNow);
        const spot: [number, number] = [meet(k, n), lanes[k]];
        return Math.abs(f - TOUCH) * CYCLE < 0.06 ? { to: spot, tap: 'Space' } : { to: spot };
      }
      return null;
    },
  };
};

export const D10: Record<string, PuzzleFactory> = { untangle, harmonics, lotusStem, donutWorld, constellation, ropeTube };
export const D11: Record<string, PuzzleFactory> = { breath, lightDown, sortUniverses, remember, lastBreath, sheetsTouch };
export { nums, DIM };
