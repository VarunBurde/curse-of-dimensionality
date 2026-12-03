import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import {
  ARENA_R,
  PuzzleFactory,
  bools,
  box,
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
  tapped,
  wrap,
  DIM,
  GOLD,
  GREEN,
  WHITE,
} from './kit';

// ─────────────────────────── 7D · possible worlds ───────────────────────────

/** Be under your falling drops when they land. */
const gangaDrops: PuzzleFactory = (kit) => {
  const NEED = 3;
  const caught = [0, 0, 0];
  kit.field('caught', 'max', () => caught.slice(), (v) => {
    if (Array.isArray(v)) v.forEach((x, k) => k < 3 && typeof x === 'number' && (caught[k] = Math.max(caught[k], x)));
  });
  const FALL = 2.6;
  const EVERY = 3.4;
  // drop n of part k falls during [n·EVERY + k·1.1, + FALL] at a seeded spot
  const spot = (k: number, n: number): [number, number] => {
    const h = Math.sin(n * 12.9898 + k * 78.233 + kit.stage) * 43758.5453;
    const f = h - Math.floor(h);
    const g = Math.sin(n * 39.3468 + k * 11.135) * 24634.6345;
    return polar(2 + (g - Math.floor(g)) * 9, f * Math.PI * 2);
  };
  const cycle = (k: number, t: number) => {
    const s = t - k * 1.1;
    const n = Math.floor(s / EVERY);
    return { n, p: (s - n * EVERY) / FALL };
  };
  const drops = [0, 1, 2].map(() => orb(kit.group, 0.4, WHITE));
  const shadows = [0, 1, 2].map(() => ring(kit.group, 0, 0, 1, 0x000000, 0.6, 0.5));
  const lastN = [-1, -1, -1];
  let tNow = 0;
  return {
    update(_dt, t, _input, me) {
      tNow = t;
      for (let k = 0; k < 3; k++) {
        const { n, p } = cycle(k, t);
        const [x, z] = spot(k, n);
        const falling = p >= 0 && p <= 1 && caught[k] < NEED;
        drops[k].visible = falling;
        shadows[k].visible = falling;
        drops[k].position.set(x, 12 * (1 - p) + 0.4, z);
        shadows[k].position.set(x, 0.05, z);
        shadows[k].scale.setScalar(0.3 + p * 0.9);
        setColour(drops[k], kit.colour(k));
        if (falling && p > 0.92 && lastN[k] !== n && kit.mine(k) && near(me, x, z, 1.2)) {
          lastN[k] = n;
          caught[k] += 1;
          kit.audio.playPulse(700 + caught[k] * 60, 0.12, 'sine');
        }
      }
      return caught.every((c) => c >= NEED);
    },
    prompt: () => 'Stand where your drop’s shadow is before it lands',
    metric: () => `DROPS ${caught.reduce((a, b) => a + Math.min(NEED, b), 0)}/${NEED * 3}`,
    part: () => `catch ${kit.your()} drops`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (caught[k] >= NEED) continue;
        const { n } = cycle(k, tNow);
        return { to: spot(k, n) };
      }
      return null;
    },
  };
};

/** Dig channels (hold SPACE on sand) so water runs from the spring to every pool. */
const channel: PuzzleFactory = (kit) => {
  const C = 7;
  const R = 5;
  const S = 2.6;
  const at = (r: number, c: number): [number, number] => [(c - (C - 1) / 2) * S, (r - (R - 1) / 2) * S];
  const dug: boolean[] = new Array(R * C).fill(false);
  kit.field('dug', 'max', () => dug.slice(), (v) => bools(v, dug, true));
  const progress = new Array(R * C).fill(0);
  const SPRING = 2; // row of the spring (left of column 0)
  const pools = [0, 2, 4]; // rows of the pools (right of the last column)
  const owner = (i: number) => Math.floor((i % C) / 3) % 3;
  const tiles = dug.map((_, i) => {
    const [x, z] = at(Math.floor(i / C), i % C);
    const m = box(kit.group, S - 0.15, 0.12, S - 0.15, 0xd9c08a);
    m.position.set(x, 0.06, z);
    return m;
  });
  const spring = box(kit.group, 1.2, 0.8, 1.2, 0x4dd4ff, true);
  spring.position.set(at(SPRING, -1)[0] + 0.6, 0.4, at(SPRING, -1)[1]);
  const poolMeshes = pools.map((r) => {
    const m = box(kit.group, 1.6, 0.3, 2, DIM, true);
    m.position.set(at(r, C)[0] - 0.4, 0.15, at(r, C)[1]);
    return m;
  });
  const wet = (): boolean[] => {
    const w: boolean[] = new Array(R * C).fill(false);
    const start = SPRING * C;
    if (!dug[start]) return w;
    const q = [start];
    w[start] = true;
    while (q.length) {
      const i = q.pop()!;
      const r = Math.floor(i / C);
      const c = i % C;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
        const j = nr * C + nc;
        if (dug[j] && !w[j]) {
          w[j] = true;
          q.push(j);
        }
      }
    }
    return w;
  };
  let water = wet();
  const filled = () => pools.map((r) => water[r * C + C - 1]);
  // the bot's channels: along the spring row, then up and down the last column
  const plan: number[] = [];
  for (let c = 0; c < C; c++) plan.push(SPRING * C + c);
  for (let r = 0; r < R; r++) if (r !== SPRING) plan.push(r * C + C - 1);
  const cellAt = (me: THREE.Vector3) => {
    const c = Math.round(me.x / S + (C - 1) / 2);
    const r = Math.round(me.z / S + (R - 1) / 2);
    return r >= 0 && r < R && c >= 0 && c < C ? r * C + c : -1;
  };
  return {
    controls: '<strong>HOLD SPACE</strong> Dig',
    start: [0, ARENA_R - 3],
    update(dt, _t, input, me) {
      const i = cellAt(me);
      if (i >= 0 && !dug[i] && kit.mine(owner(i)) && held(input)) {
        progress[i] += dt / 0.5;
        if (progress[i] >= 1) {
          dug[i] = true;
          kit.audio.playPulse(220, 0.08, 'triangle');
        }
      }
      water = wet();
      tiles.forEach((m, j) => {
        m.scale.y = dug[j] ? 0.3 : 1;
        setColour(m, water[j] ? 0x2a8cff : dug[j] ? 0x6b5a3a : 0xd9c08a);
        (m.material as THREE.MeshStandardMaterial).emissive?.setHex(dug[j] ? 0 : kit.colour(owner(j)));
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
      });
      poolMeshes.forEach((m, k) => setColour(m, filled()[k] ? 0x2a8cff : DIM));
      return filled().every(Boolean);
    },
    prompt: () => 'Hold SPACE on sand of your colour to dig · water runs straight through dug squares',
    metric: () => `POOLS ${filled().filter(Boolean).length}/3`,
    part: () => `dig ${kit.your()} squares`,
    bot(rank) {
      for (const i of plan) {
        if (dug[i] || kit.owner(owner(i)) !== rank) continue;
        return { to: at(Math.floor(i / C), i % C), keys: ['Space'] };
      }
      return null;
    },
  };
};

/** Three lamps (red, green, blue light); switch them so their mix is the sky's colour. */
const prisms: PuzzleFactory = (kit) => {
  const on = [false, false, false];
  for (let k = 0; k < 3; k++) kit.field(`o${k}`, 'any', () => on[k], (v) => (on[k] = v === true));
  const targets = [[true, true, false], [false, true, true], [true, false, true], [true, true, true]];
  const target = targets[Math.floor(kit.rand() * targets.length)];
  const RGB = [0xff3030, 0x30ff60, 0x3060ff];
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(7, (k / 3) * Math.PI * 2 - Math.PI / 2));
  const lamps = pos.map(([x, z], k) => {
    pillar(kit.group, x, z, 1.4, DIM, 0.2);
    const l = orb(kit.group, 0.5, RGB[k]);
    l.position.set(x, 1.8, z);
    return l;
  });
  const pads = pos.map(([x, z]) => pad(kit.group, x * 0.75, z * 0.75, 0.8, WHITE, 0.6));
  const mix = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), glowMat(0x000000));
  mix.rotation.x = -Math.PI / 2;
  mix.position.y = 0.1;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), glowMat(0x000000));
  sky.position.set(0, 6, -9);
  kit.group.add(mix, sky);
  const hex = (b: boolean[]) => (b[0] ? 0xff0000 : 0) | (b[1] ? 0x00ff00 : 0) | (b[2] ? 0x0000ff : 0);
  const match = () => on.every((x, k) => x === target[k]);
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, pos[k][0] * 0.75, pos[k][1] * 0.75, 1.2)) {
            on[k] = !on[k];
            kit.audio.playPulse(on[k] ? 600 : 300, 0.08, 'sine');
          }
        }
      }
      lamps.forEach((l, k) => setColour(l, on[k] ? RGB[k] : DIM));
      pads.forEach((p, k) => setColour(p, kit.colour(k), 0.6));
      setColour(mix, hex(on));
      setColour(sky, hex(target));
      return match();
    },
    prompt: () => 'SPACE at your lamp switches it · make the mixed light match the colour in the sky',
    metric: () => `LIGHTS ${on.map((x) => (x ? 'ON' : 'off')).join(' · ')}`,
    part: () => `switch ${kit.your()} lamp`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (on[k] === target[k]) continue;
        const p: [number, number] = [pos[k][0] * 0.75, pos[k][1] * 0.75];
        return near(me, p[0], p[1], 0.6) ? { to: p, tap: 'Space' } : { to: p };
      }
      return null;
    },
  };
};

/** Slide across the ice: every step slides until a rock stops you. Stop on your star. */
const frozenLake: PuzzleFactory = (kit) => {
  const N = 9;
  const S = 2.4;
  const at = (r: number, c: number): [number, number] => [(c - (N - 1) / 2) * S, (r - (N - 1) / 2) * S];
  const DIRS: [number, number][] = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up, right, down, left
  let rocks = new Set<number>();
  const slideFrom = (r: number, c: number, d: number): [number, number] => {
    let [cr, cc] = [r, c];
    for (;;) {
      const nr = cr + DIRS[d][0];
      const nc = cc + DIRS[d][1];
      if (nr < 0 || nr >= N || nc < 0 || nc >= N || rocks.has(nr * N + nc)) return [cr, cc];
      cr = nr;
      cc = nc;
    }
  };
  const reach = (from: number): Map<number, [number, number]> => {
    const prev = new Map<number, [number, number]>(); // cell → [previous cell, direction]
    prev.set(from, [-1, -1]);
    const q = [from];
    while (q.length) {
      const i = q.shift()!;
      for (let d = 0; d < 4; d++) {
        const [r, c] = slideFrom(Math.floor(i / N), i % N, d);
        const j = r * N + c;
        if (!prev.has(j)) {
          prev.set(j, [i, d]);
          q.push(j);
        }
      }
    }
    return prev;
  };
  const START = (N - 1) * N + Math.floor(N / 2);
  let stars: number[] = [];
  for (let attempt = 0; attempt < 200; attempt++) {
    rocks = new Set();
    while (rocks.size < 12) {
      const i = Math.floor(kit.rand() * N * N);
      if (i !== START) rocks.add(i);
    }
    const r = reach(START);
    const stops = [...r.keys()].filter((i) => i !== START);
    if (stops.length < 8) continue;
    // stars: reachable stops, each reachable from the others
    const pick: number[] = [];
    for (const s of stops.sort(() => kit.rand() - 0.5)) {
      if (pick.length === 3) break;
      if (Math.abs(Math.floor(s / N) - (N - 1)) < 2) continue;
      if ([...pick, START].every((p) => reach(p).has(s) && reach(s).has(p))) pick.push(s);
    }
    if (pick.length === 3) {
      stars = pick;
      break;
    }
  }
  rocks.forEach((i) => {
    const [x, z] = at(Math.floor(i / N), i % N);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), mat(0x8a8f96));
    m.position.set(x, 0.5, z);
    kit.group.add(m);
  });
  const ice = box(kit.group, N * S, 0.06, N * S, 0xbfe6ff);
  (ice.material as THREE.MeshStandardMaterial).transparent = true;
  (ice.material as THREE.MeshStandardMaterial).opacity = 0.35;
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const starMeshes = stars.map((i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), glowMat(WHITE));
    const [x, z] = at(Math.floor(i / N), i % N);
    m.position.set(x, 0.9, z);
    kit.group.add(m);
    return m;
  });
  let cell = START;
  let slideTo = -1;
  return {
    controls: '<strong>WASD / ←↑→↓</strong> Slide',
    start: at(Math.floor(START / N), START % N),
    move(dt, input, me) {
      const k = input.justPressed;
      if (slideTo < 0) {
        let d = -1;
        if (k.has('KeyW') || k.has('ArrowUp')) d = 0;
        else if (k.has('KeyD') || k.has('ArrowRight')) d = 1;
        else if (k.has('KeyS') || k.has('ArrowDown')) d = 2;
        else if (k.has('KeyA') || k.has('ArrowLeft')) d = 3;
        // (re-read where you are: R puts you back at the start)
        const c = Math.round(me.x / S + (N - 1) / 2);
        const r = Math.round(me.z / S + (N - 1) / 2);
        cell = clamp(r, 0, N - 1) * N + clamp(c, 0, N - 1);
        if (d >= 0) {
          const [nr, nc] = slideFrom(Math.floor(cell / N), cell % N, d);
          slideTo = nr * N + nc;
        }
      }
      if (slideTo >= 0) {
        const [tx, tz] = at(Math.floor(slideTo / N), slideTo % N);
        const dx = tx - me.x;
        const dz = tz - me.z;
        const dist = Math.hypot(dx, dz);
        const step = 14 * dt;
        if (dist <= step) {
          me.x = tx;
          me.z = tz;
          cell = slideTo;
          slideTo = -1;
        } else {
          me.x += (dx / dist) * step;
          me.z += (dz / dist) * step;
        }
      } else {
        const [x, z] = at(Math.floor(cell / N), cell % N);
        me.x = x;
        me.z = z;
      }
      return true;
    },
    update(_dt, t, _input) {
      stars.forEach((s, k) => {
        if (!done[k] && kit.mine(k) && slideTo < 0 && cell === s) {
          done[k] = true;
          kit.audio.playPulse(880, 0.14, 'sine');
        }
        setColour(starMeshes[k], done[k] ? GREEN : kit.colour(k));
        starMeshes[k].rotation.y = t;
      });
      return done.every(Boolean);
    },
    prompt: () => 'Every move slides until a rock stops you · stop on your star',
    metric: () => `STARS ${done.filter(Boolean).length}/3`,
    part: () => `slide onto ${kit.your()} star`,
    bot(rank) {
      if (slideTo >= 0) return null;
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const prev = reach(cell);
        if (!prev.has(stars[k])) return null;
        let cur = stars[k];
        let first = -1;
        while (prev.get(cur)![0] >= 0) {
          first = prev.get(cur)![1];
          cur = prev.get(cur)![0];
        }
        return first < 0 ? null : { tap: ['KeyW', 'KeyD', 'KeyS', 'KeyA'][first] };
      }
      return null;
    },
  };
};

/** Tiger, goat and grass across the river, one at a time; never leave the wrong two together. */
const ferry: PuzzleFactory = (kit) => {
  // side: 0 near bank (south, z > 0), 1 far bank
  const side = [0, 0, 0];
  let boat = 0;
  let cargo = -1;
  kit.field('side', 'any', () => side.slice(), (v) => nums(v, side));
  kit.field('boat', 'any', () => boat, (v) => (boat = num(v)));
  kit.field('cargo', 'any', () => cargo, (v) => (cargo = num(v, -1)));
  const river = box(kit.group, 26, 0.05, 5, 0x2a6cff, true);
  river.position.set(0, 0.03, 0);
  const BANK_Z = [5.5, -5.5];
  const loadAt: [number, number][] = [[-3, 5.5], [-3, -5.5]];
  const bellAt: [number, number][] = [[3, 5.5], [3, -5.5]];
  loadAt.forEach(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.5));
  bellAt.forEach(([x, z]) => pad(kit.group, x, z, 0.8, GOLD, 0.7));
  const boatM = box(kit.group, 3, 0.6, 1.6, 0x7a5232);
  const items = [
    new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 5), glowMat(0xff8c1a)),
    new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), glowMat(0xf2f2f2)),
    new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.9, 8), glowMat(0x5cd65c)),
  ];
  items.forEach((m) => kit.group.add(m));
  const tags = [0, 1, 2].map(() => ring(kit.group, 0, 0, 0.8, WHITE, 0.8, 0.07));
  const unsafe = (s: number[], boatSide: number, c: number) => {
    const alone = (i: number) => s[i] !== boatSide && c !== i;
    // left behind on the bank without the boat: tiger+goat, or goat+grass
    const bank = 1 - boatSide;
    const on = (i: number) => s[i] === bank && alone(i);
    return (on(0) && on(1)) || (on(1) && on(2));
  };
  const reset = () => {
    side.fill(0);
    boat = 0;
    cargo = -1;
  };
  // breadth-first over (sides, boat, cargo) for the bot
  type St = { s: number[]; b: number; c: number };
  const enc = (x: St) => `${x.s.join('')}${x.b}${x.c}`;
  const nextAction = (): { kind: 'load' | 'unload' | 'cross'; item: number } | null => {
    const start: St = { s: side.slice(), b: boat, c: cargo };
    const seen = new Map<string, [string, { kind: 'load' | 'unload' | 'cross'; item: number }] | null>();
    seen.set(enc(start), null);
    let q: St[] = [start];
    while (q.length) {
      const nq: St[] = [];
      for (const st of q) {
        if (st.s.every((x) => x === 1) && st.c === -1) {
          let key = enc(st);
          let act = null;
          while (seen.get(key)) {
            const [p, a] = seen.get(key)!;
            act = a;
            key = p;
          }
          return act;
        }
        const moves: [St, { kind: 'load' | 'unload' | 'cross'; item: number }][] = [];
        if (st.c === -1) for (let i = 0; i < 3; i++) if (st.s[i] === st.b) moves.push([{ s: st.s, b: st.b, c: i }, { kind: 'load', item: i }]);
        if (st.c >= 0) {
          const s2 = st.s.slice();
          s2[st.c] = st.b;
          moves.push([{ s: s2, b: st.b, c: -1 }, { kind: 'unload', item: st.c }]);
        }
        const s3 = st.s.slice();
        if (st.c >= 0) s3[st.c] = 1 - st.b;
        const crossed = { s: st.s.slice(), b: 1 - st.b, c: st.c };
        if (!unsafe(st.s, 1 - st.b, st.c)) moves.push([crossed, { kind: 'cross', item: st.c }]);
        for (const [ns, a] of moves) {
          const k = enc(ns);
          if (seen.has(k)) continue;
          seen.set(k, [enc(st), a]);
          nq.push(ns);
        }
      }
      q = nq;
    }
    return null;
  };
  const crosser = () => (cargo >= 0 ? cargo : 0);
  /** Where each passenger waits on each bank (stand there and press SPACE to load it). */
  const itemAt = (i: number, s: number): [number, number] => [-9 + i * 2.6, BANK_Z[s] + (s === 0 ? 2.5 : -2.5)];
  [0, 1].forEach((s) => [0, 1, 2].forEach((i) => ring(kit.group, ...itemAt(i, s), 0.9, DIM, 0.5, 0.05)));
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        const pick = [0, 1, 2].find((j) => j !== cargo && side[j] === boat && kit.mine(j) && near(me, ...itemAt(j, boat), 1.1));
        if (cargo === -1 && pick !== undefined) {
          cargo = pick;
          kit.audio.playPulse(500, 0.08, 'triangle');
        } else if (near(me, ...loadAt[boat], 1.2)) {
          if (cargo >= 0 && kit.mine(cargo)) {
            side[cargo] = boat;
            cargo = -1;
          }
          kit.audio.playPulse(500, 0.08, 'triangle');
        } else if (near(me, ...bellAt[boat], 1.2) && kit.mine(crosser())) {
          if (unsafe(side, 1 - boat, cargo)) {
            kit.audio.playErrorThud();
            kit.toast('Left alone, they quarrelled. Back to the start!');
            reset();
          } else {
            boat = 1 - boat;
            kit.audio.playPulse(392, 0.14, 'sine');
          }
        }
      }
      boatM.position.set(0, 0.3, boat === 0 ? 1.4 : -1.4);
      items.forEach((m, i) => {
        if (cargo === i) m.position.set(0, 1.1, boatM.position.z);
        else {
          const [x, z] = itemAt(i, side[i]);
          m.position.set(x, 0.8 + Math.sin(t * 2 + i) * 0.05, z);
        }
        tags[i].position.set(m.position.x, 0.06, m.position.z);
        setColour(tags[i], kit.colour(i), 0.8);
      });
      return side.every((s) => s === 1) && cargo === -1;
    },
    prompt: () => 'SPACE by a passenger loads it · SPACE on the white pad unloads · the gold bell crosses · never leave tiger with goat, or goat with grass',
    metric: () => `ACROSS ${side.filter((s) => s === 1).length}/3`,
    part: () => `ferry ${['the tiger', 'the goat', 'the grass'][partsOf(kit.team().rank, 3, kit.team())[0] ?? 0]}`,
    bot(rank, me) {
      const a = nextAction();
      if (!a) return null;
      const who = a.kind === 'cross' ? crosser() : a.item;
      if (kit.owner(who) !== rank) return null;
      const p = a.kind === 'cross' ? bellAt[boat] : a.kind === 'load' ? itemAt(a.item, boat) : loadAt[boat];
      return near(me, p[0], p[1], 0.5) ? { to: p, tap: 'Space' } : { to: p };
    },
  };
};

/** Dark ghat: lamps show only within your own small light. Find them and light them. */
const nightGhat: PuzzleFactory = (kit) => {
  const n = 6;
  const pos: [number, number][] = [];
  for (let i = 0; i < n; i++) pos.push(polar(3 + kit.rand() * 8.5, kit.rand() * Math.PI * 2));
  const lit: boolean[] = new Array(n).fill(false);
  kit.field('lit', 'max', () => lit.slice(), (v) => bools(v, lit, true));
  const dark = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 1, 64), new THREE.MeshBasicMaterial({ color: 0x010104, transparent: true, opacity: 0.85 }));
  dark.rotation.x = -Math.PI / 2;
  dark.position.y = 0.09;
  kit.group.add(dark);
  const glow = ring(kit.group, 0, 0, 3, 0xffe9a8, 0.25, 3);
  const lamps = pos.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 8), glowMat(WHITE));
    m.position.set(x, 0.5, z);
    kit.group.add(m);
    return m;
  });
  return {
    update(_dt, t, input, me) {
      glow.position.set(me.x, 0.1, me.z);
      for (let i = 0; i < n; i++) {
        const close = near(me, pos[i][0], pos[i][1], 3.2);
        lamps[i].visible = lit[i] || close;
        setColour(lamps[i], lit[i] ? GOLD : kit.colour(i % 3), lit[i] ? 1 : 0.6);
        lamps[i].position.y = 0.5 + (lit[i] ? Math.sin(t * 2 + i) * 0.1 : 0);
        if (!lit[i] && kit.mine(i % 3) && tapped(input) && near(me, pos[i][0], pos[i][1], 1.2)) {
          lit[i] = true;
          kit.audio.playPulse(660, 0.12, 'sine');
        }
      }
      return lit.every(Boolean);
    },
    prompt: () => 'Your light reaches only a little way · find lamps of your colour and press SPACE',
    metric: () => `LAMPS ${lit.filter(Boolean).length}/${n}`,
    part: () => `light ${kit.your()} lamps`,
    bot(rank, me) {
      for (let i = 0; i < n; i++) {
        if (lit[i] || kit.owner(i % 3) !== rank) continue;
        return near(me, pos[i][0], pos[i][1], 0.6) ? { to: pos[i], tap: 'Space' } : { to: pos[i] };
      }
      return null;
    },
  };
};

// ─────────────────────────── 8D · matter ───────────────────────────

/** Keep your forge's heat in the gold band: the heat has momentum. */
const forges: PuzzleFactory = (kit) => {
  const heat = [0, 0, 0];
  const vel = [0, 0, 0];
  const prog = [0, 0, 0];
  const done = [false, false, false];
  for (let k = 0; k < 3; k++) {
    kit.field(`h${k}`, 'any', () => heat[k], (v) => (heat[k] = num(v)));
    kit.field(`p${k}`, 'any', () => prog[k], (v) => (prog[k] = num(v)));
  }
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const BAND = [0.55, 0.72];
  const pos: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 6.5, -3]);
  const fires: THREE.Mesh[] = [];
  const gauges: THREE.Mesh[] = [];
  pos.forEach(([x, z]) => {
    const f = box(kit.group, 2, 1.2, 2, 0x3a3a44);
    f.position.set(x, 0.6, z);
    const fire = orb(kit.group, 0.6, 0xff6a00);
    fire.position.set(x, 1.5, z);
    fires.push(fire);
    const band = box(kit.group, 0.5, (BAND[1] - BAND[0]) * 5, 0.1, GOLD, true);
    band.position.set(x + 1.6, 0.5 + ((BAND[0] + BAND[1]) / 2) * 5, z + 1.05);
    const g = box(kit.group, 0.25, 1, 0.12, WHITE, true);
    gauges.push(g);
  });
  return {
    controls: '<strong>HOLD SPACE</strong> Pump the bellows',
    update(dt, _t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k)) {
          const pumping = held(input) && near(me, pos[k][0], pos[k][1] + 2.2, 1.6);
          vel[k] = clamp(vel[k] + (pumping ? 0.9 : -0.6) * dt, -0.35, 0.5);
          heat[k] = clamp(heat[k] + vel[k] * dt, 0, 1);
          if (heat[k] <= 0) vel[k] = Math.max(0, vel[k]);
          if (heat[k] >= BAND[0] && heat[k] <= BAND[1]) prog[k] = Math.min(1, prog[k] + dt / 3);
          if (heat[k] >= 0.95) prog[k] = 0;
          if (prog[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        const [x, z] = pos[k];
        fires[k].scale.setScalar(0.4 + heat[k] * 1.4);
        setColour(fires[k], done[k] ? GREEN : heat[k] > BAND[1] ? 0xffffff : 0xff6a00);
        gauges[k].scale.y = Math.max(0.02, heat[k] * 5);
        gauges[k].position.set(x + 1.6, 0.5 + heat[k] * 2.5, z + 1.15);
        setColour(gauges[k], kit.colour(k));
      }
      return done.every(Boolean);
    },
    prompt: () => 'Stand in front of your forge · hold SPACE to heat it, keep it in the gold band',
    metric: () => `FORGED ${done.filter(Boolean).length}/3`,
    part: () => `tend ${kit.your()} forge`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot: [number, number] = [pos[k][0], pos[k][1] + 2.2];
        if (!near(me, spot[0], spot[1], 0.6)) return { to: spot };
        // aim for the middle of the band, allowing for momentum
        const predicted = heat[k] + vel[k] * 0.6;
        return predicted < 0.62 ? { to: spot, keys: ['Space'] } : { to: spot };
      }
      return null;
    },
  };
};

/** Notes run down three lanes; strike yours (SPACE) as it crosses the line. */
const shivaDrum: PuzzleFactory = (kit) => {
  const NEED = 4;
  const hits = [0, 0, 0];
  kit.field('hits', 'max', () => hits.slice(), (v) => {
    if (Array.isArray(v)) v.forEach((x, k) => k < 3 && typeof x === 'number' && (hits[k] = Math.max(hits[k], x)));
  });
  const BEAT = 0.6;
  const pattern = Array.from({ length: 12 }, () => Math.floor(kit.rand() * 3));
  const LINE_Z = 6;
  const TOP_Z = -11;
  const TRAVEL = 3; // seconds from top to line
  const laneX = [-4, 0, 4];
  laneX.forEach((x, k) => {
    const lane = box(kit.group, 3, 0.05, LINE_Z - TOP_Z + 2, DIM, true);
    lane.position.set(x, 0.03, (LINE_Z + TOP_Z) / 2);
    (lane.material as THREE.MeshBasicMaterial).transparent = true;
    (lane.material as THREE.MeshBasicMaterial).opacity = 0.3;
    void k;
  });
  const line = box(kit.group, 13, 0.08, 0.2, WHITE, true);
  line.position.set(0, 0.06, LINE_Z);
  const notesM = Array.from({ length: 8 }, () => orb(kit.group, 0.45, WHITE));
  const used = new Set<number>();
  /** Beat n's note (lane pattern[n % 12]) crosses the line at n·BEAT. */
  const nextFor = (k: number, t: number) => {
    let n = Math.floor((t - 0.2) / BEAT);
    for (let i = 0; i < 24; i++, n++) if (pattern[((n % 12) + 12) % 12] === k && n * BEAT > t - 0.2 && !used.has(n)) return n;
    return -1;
  };
  let tNow = 0;
  return {
    update(_dt, t, input, me) {
      tNow = t;
      const base = Math.floor(t / BEAT);
      for (let j = 0; j < notesM.length; j++) {
        const n = base + j;
        const lane = pattern[((n % 12) + 12) % 12];
        const dtHit = n * BEAT - t;
        const z = LINE_Z - (dtHit / TRAVEL) * (LINE_Z - TOP_Z);
        notesM[j].visible = dtHit > -0.3 && dtHit < TRAVEL && !used.has(n) && hits[lane] < NEED;
        notesM[j].position.set(laneX[lane], 0.6, z);
        setColour(notesM[j], kit.colour(lane));
      }
      if (tapped(input)) {
        const lane = laneX.findIndex((x) => Math.abs(me.x - x) < 1.5 && Math.abs(me.z - LINE_Z) < 2.5);
        if (lane >= 0 && kit.mine(lane) && hits[lane] < NEED) {
          const n = Math.round(t / BEAT);
          if (pattern[((n % 12) + 12) % 12] === lane && Math.abs(n * BEAT - t) < 0.16 && !used.has(n)) {
            used.add(n);
            hits[lane] += 1;
            kit.audio.playPulse(110 + lane * 40, 0.2, 'triangle');
          } else kit.audio.playErrorThud();
        }
      }
      return hits.every((h) => h >= NEED);
    },
    prompt: () => 'Stand in your lane at the line · SPACE as your note crosses it',
    metric: () => `BEATS ${hits.reduce((a, b) => a + Math.min(NEED, b), 0)}/${NEED * 3}`,
    part: () => `drum ${kit.your()} lane`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (hits[k] >= NEED) continue;
        const spot: [number, number] = [laneX[k], LINE_Z + 1];
        if (!near(me, spot[0], spot[1], 0.5)) return { to: spot };
        const n = nextFor(k, tNow);
        return n >= 0 && Math.abs(n * BEAT - tNow) < 0.04 ? { to: spot, tap: 'Space' } : { to: spot };
      }
      return null;
    },
  };
};

/** Hold SPACE to build power, release to throw a fireball into the target ring. */
const starFire: PuzzleFactory = (kit) => {
  const hit = [false, false, false];
  kit.field('hit', 'max', () => hit.slice(), (v) => bools(v, hit, true));
  const launch: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 6, 10]);
  const dist = [0, 1, 2].map(() => 7 + kit.rand() * 10);
  const targets: [number, number][] = launch.map(([x, z], k) => [x, z - dist[k]]);
  launch.forEach(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.6));
  const rings = targets.map(([x, z]) => ring(kit.group, x, z, 1, WHITE, 0.9, 0.12));
  const power = [0, 1, 2].map(() => box(kit.group, 0.3, 1, 0.3, WHITE, true));
  let charge = 0;
  let charging = -1;
  let ball: { k: number; t: number; range: number } | null = null;
  const fire = orb(kit.group, 0.4, 0xff8a2a);
  fire.visible = false;
  const RANGE = 18;
  return {
    controls: '<strong>HOLD SPACE</strong> Power · let go to throw',
    update(dt, _t, input, me) {
      const at = launch.findIndex(([x, z], k) => kit.mine(k) && !hit[k] && near(me, x, z, 1.2));
      if (held(input) && at >= 0 && !ball) {
        charging = at;
        charge = Math.min(1, charge + dt / 1.6);
      } else if (charging >= 0) {
        ball = { k: charging, t: 0, range: charge * RANGE };
        charging = -1;
        charge = 0;
        kit.audio.playPulse(180, 0.1, 'sawtooth');
      }
      if (ball) {
        ball.t += dt;
        const f = Math.min(1, ball.t / 1);
        const [x, z] = launch[ball.k];
        fire.visible = true;
        fire.position.set(x, 0.5 + Math.sin(f * Math.PI) * 4, z - ball.range * f);
        if (f >= 1) {
          if (Math.abs(ball.range - dist[ball.k]) < 0.9) {
            hit[ball.k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          } else kit.audio.playErrorThud();
          ball = null;
          fire.visible = false;
        }
      }
      power.forEach((p, k) => {
        const c = charging === k ? charge : 0;
        p.scale.y = Math.max(0.02, c * 3);
        p.position.set(launch[k][0] + 1.5, c * 1.5, launch[k][1]);
        setColour(p, kit.colour(k));
      });
      rings.forEach((r, k) => setColour(r, hit[k] ? GREEN : kit.colour(k), 0.9));
      return hit.every(Boolean);
    },
    prompt: () => 'At your launcher, hold SPACE for power and let go to throw into your ring',
    metric: () => `HITS ${hit.filter(Boolean).length}/3`,
    part: () => `throw from ${kit.your()} launcher`,
    bot(rank, me) {
      if (ball) return null;
      for (const k of partsOf(rank, 3, kit.team())) {
        if (hit[k]) continue;
        if (!near(me, launch[k][0], launch[k][1], 0.5)) return { to: launch[k] };
        return charge * RANGE < dist[k] - 0.15 ? { to: launch[k], keys: ['Space'] } : { to: launch[k] };
      }
      return null;
    },
  };
};

/** Push each particle into its dark twin. */
const antimatter: PuzzleFactory = (kit) => {
  const px = [0, 0, 0];
  const pz = [0, 0, 0];
  const tw: [number, number][] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + kit.rand();
    [px[k], pz[k]] = polar(4, a);
    tw.push(polar(9.5, a + 0.6 + kit.rand() * 0.6));
    kit.field(`x${k}`, 'any', () => px[k], (v) => (px[k] = num(v, px[k])));
    kit.field(`z${k}`, 'any', () => pz[k], (v) => (pz[k] = num(v, pz[k])));
  }
  const gone = [false, false, false];
  kit.field('gone', 'max', () => gone.slice(), (v) => bools(v, gone, true));
  const parts = [0, 1, 2].map(() => orb(kit.group, 0.5, WHITE));
  const twins = tw.map(([x, z]) => {
    const m = orb(kit.group, 0.55, 0x0a0a14);
    m.position.set(x, 0.55, z);
    return m;
  });
  const halos = tw.map(([x, z]) => ring(kit.group, x, z, 0.9, WHITE, 0.6, 0.06));
  return {
    update(_dt, t, _input, me) {
      for (let k = 0; k < 3; k++) {
        if (gone[k]) {
          parts[k].visible = false;
          twins[k].visible = false;
          halos[k].visible = false;
          continue;
        }
        if (kit.mine(k)) {
          const dx = px[k] - me.x;
          const dz = pz[k] - me.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.95 && d > 1e-4) {
            px[k] = me.x + (dx / d) * 0.95;
            pz[k] = me.z + (dz / d) * 0.95;
            const r = Math.hypot(px[k], pz[k]);
            if (r > ARENA_R - 0.8) {
              px[k] *= (ARENA_R - 0.8) / r;
              pz[k] *= (ARENA_R - 0.8) / r;
            }
          }
          if (Math.hypot(px[k] - tw[k][0], pz[k] - tw[k][1]) < 0.8) {
            gone[k] = true;
            kit.audio.playBreakoutRiser(8);
          }
        }
        parts[k].position.set(px[k], 0.5 + Math.sin(t * 4 + k) * 0.08, pz[k]);
        setColour(parts[k], kit.colour(k));
        setColour(halos[k], kit.colour(k), 0.6);
      }
      return gone.every(Boolean);
    },
    prompt: () => 'Walk into your particle to push it into its dark twin',
    metric: () => `ANNIHILATED ${gone.filter(Boolean).length}/3`,
    part: () => `push ${kit.your()} particle`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (gone[k]) continue;
        const dx = tw[k][0] - px[k];
        const dz = tw[k][1] - pz[k];
        const d = Math.hypot(dx, dz) || 1;
        // stand just behind it, a touch closer each frame
        return { to: [px[k] - (dx / d) * 0.85, pz[k] - (dz / d) * 0.85] };
      }
      return null;
    },
  };
};

/** Touch scattered matter and it follows you; lead it into the centre. */
const bigCrunch: PuzzleFactory = (kit) => {
  const n = 9;
  const home: [number, number][] = [];
  for (let i = 0; i < n; i++) home.push(polar(5 + kit.rand() * 6.5, kit.rand() * Math.PI * 2));
  const homeIn: boolean[] = new Array(n).fill(false);
  kit.field('in', 'max', () => homeIn.slice(), (v) => bools(v, homeIn, true));
  const follow: number[] = [];
  const trail: [number, number][] = [];
  const bits = home.map(() => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), glowMat(WHITE));
    kit.group.add(m);
    return m;
  });
  const core = ring(kit.group, 0, 0, 2, WHITE, 0.7, 0.1);
  return {
    update(_dt, t, _input, me) {
      trail.unshift([me.x, me.z]);
      if (trail.length > 120) trail.pop();
      for (let i = 0; i < n; i++) {
        if (!homeIn[i] && !follow.includes(i) && kit.mine(i % 3) && near(me, home[i][0], home[i][1], 1)) {
          follow.push(i);
          kit.audio.playPulse(400 + follow.length * 40, 0.08, 'sine');
        }
      }
      if (follow.length && Math.hypot(me.x, me.z) < 2) {
        for (const i of follow) homeIn[i] = true;
        follow.length = 0;
        kit.audio.playPulse(880, 0.14, 'sine');
      }
      for (let i = 0; i < n; i++) {
        const fi = follow.indexOf(i);
        let x = home[i][0];
        let z = home[i][1];
        if (homeIn[i]) [x, z] = polar(0.9, (i / n) * Math.PI * 2 + t);
        else if (fi >= 0) [x, z] = trail[Math.min(trail.length - 1, (fi + 1) * 6)];
        bits[i].position.set(x, homeIn[i] ? 1 + Math.sin(t * 3 + i) * 0.2 : 0.6, z);
        setColour(bits[i], homeIn[i] ? GOLD : kit.colour(i % 3));
      }
      setColour(core, follow.length ? GREEN : WHITE, 0.7);
      return homeIn.every(Boolean);
    },
    prompt: () => `Touch your matter to gather it (${follow.length} following) · walk into the centre to drop it`,
    metric: () => `GATHERED ${homeIn.filter(Boolean).length}/${n}`,
    part: () => `gather ${kit.your()} matter`,
    bot(rank, me) {
      let best = -1;
      let bd = 1e9;
      for (let i = 0; i < n; i++) {
        if (homeIn[i] || follow.includes(i) || kit.owner(i % 3) !== rank) continue;
        const d = Math.hypot(home[i][0] - me.x, home[i][1] - me.z);
        if (d < bd) [bd, best] = [d, i];
      }
      if (best >= 0) return { to: home[best] };
      return follow.length ? { to: [0, 0.5] } : null;
    },
  };
};

/** Carry sparks into the core: two in the core within a few seconds of each other fuse. */
const fusion: PuzzleFactory = (kit) => {
  const NEED = 2;
  let fused = 0;
  kit.field('fused', 'max', () => fused, (v) => (fused = Math.max(fused, num(v))));
  const dropT = [-99, -99, -99];
  for (let k = 0; k < 3; k++) kit.field(`d${k}`, 'any', () => dropT[k], (v) => (dropT[k] = num(v, -99)));
  const FADE = 4;
  const spawn: [number, number][] = [0, 1, 2].map((k) => polar(9, (k / 3) * Math.PI * 2 + Math.PI / 2));
  spawn.forEach(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.6));
  const core = ring(kit.group, 0, 0, 1.6, 0xffe08a, 0.9, 0.15);
  const inCore = [0, 1, 2].map(() => orb(kit.group, 0.35, WHITE));
  const carried = orb(kit.group, 0.35, WHITE);
  let carrying = -1;
  let tNow = 0;
  const live = (k: number, t: number) => t - dropT[k] < FADE && t >= dropT[k];
  return {
    update(_dt, t, input, me) {
      tNow = t;
      if (tapped(input)) {
        if (carrying < 0) {
          const k = spawn.findIndex(([x, z], j) => kit.mine(j) && near(me, x, z, 1.3));
          if (k >= 0) {
            carrying = k;
            kit.audio.playPulse(500, 0.08, 'triangle');
          }
        } else if (Math.hypot(me.x, me.z) < 1.8) {
          dropT[carrying] = t;
          carrying = -1;
          kit.audio.playPulse(700, 0.08, 'triangle');
        }
      }
      const liveCount = [0, 1, 2].filter((k) => live(k, t)).length;
      if (liveCount >= 2) {
        fused += 1;
        dropT.fill(-99);
        kit.audio.playBreakoutRiser(8);
      }
      inCore.forEach((m, k) => {
        m.visible = live(k, t);
        m.position.set(Math.cos(t * 3 + k * 2) * 0.7, 1, Math.sin(t * 3 + k * 2) * 0.7);
        setColour(m, kit.colour(k), live(k, t) ? 1 - (t - dropT[k]) / FADE : 0);
      });
      carried.visible = carrying >= 0;
      if (carrying >= 0) {
        carried.position.set(me.x, 1.8, me.z);
        setColour(carried, kit.colour(carrying));
      }
      setColour(core, fused >= NEED ? GREEN : 0xffe08a, 0.9);
      return fused >= NEED;
    },
    prompt: () => `Carry a spark from your pad into the core (SPACE) · two in the core at once fuse · ${fused}/${NEED} fused`,
    metric: () => `FUSED ${fused}/${NEED}`,
    part: () => `bring sparks from ${kit.your()} pad`,
    bot(rank, me) {
      const mine = partsOf(rank, 3, kit.team());
      if (!mine.length) return null;
      if (carrying < 0) {
        // (alone: fetch the second spark right after the first)
        const k = mine.find((j) => !live(j, tNow)) ?? mine[0];
        return near(me, spawn[k][0], spawn[k][1], 0.6) ? { to: spawn[k], tap: 'Space' } : { to: spawn[k] };
      }
      return Math.hypot(me.x, me.z) < 0.6 ? { to: [0, 0.3], tap: 'Space' } : { to: [0, 0.3] };
    },
  };
};

export const D7: Record<string, PuzzleFactory> = { gangaDrops, channel, prisms, frozenLake, ferry, nightGhat };
export const D8: Record<string, PuzzleFactory> = { forges, shivaDrum, starFire, antimatter, bigCrunch, fusion };
export { wrap };
