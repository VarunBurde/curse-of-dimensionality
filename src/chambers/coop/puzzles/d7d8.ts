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
import { Puzzle, PuzzleKit, aimBeam, beam, dialTo, doneFlags, goTap, label, partNumbers, qe, stations } from './kit';

// ─────────────────────────── 7D · same laws, different beginnings ───────────────────────────

/**
 * The 7D grammar, shared by its trials: at your station Q / E choose how your world begins, SPACE
 * lets it run. The laws never change; only the beginning does. A run that ends well finishes your part.
 */
interface Beginnings {
  spots: [number, number][];
  options: number;
  init: number[];
  good: (k: number, i: number) => boolean;
  duration: (k: number, i: number) => number;
  /** Draw part k with option i; `run` is seconds since it was let go (null: not running). */
  draw: (t: number, k: number, i: number, run: number | null, done: boolean) => void;
  controls: string;
  prompt: string;
  part: string;
  metric: string;
}

function beginnings(kit: PuzzleKit, c: Beginnings): Puzzle {
  const choice = partNumbers(kit, c.init, 'c');
  const runT = partNumbers(kit, [-99, -99, -99], 'run');
  const done = doneFlags(kit);
  c.spots.forEach(([x, z]) => pad(kit.group, x, z, 1.0));
  const running = (k: number, t: number) => runT[k] > -50 && t - runT[k] < c.duration(k, choice[k]);
  return {
    controls: c.controls,
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && !running(k, t) && near(me, c.spots[k][0], c.spots[k][1], 1.4)) {
          const d = qe(input);
          if (d !== 0) {
            choice[k] = clamp(choice[k] + d, 0, c.options - 1);
            kit.audio.playPulse(320 + choice[k] * 25, 0.05, 'triangle');
          }
          if (tapped(input)) {
            runT[k] = t;
            kit.audio.playPulse(220, 0.1, 'sine');
          }
        }
        // the world has run its course: did this beginning lead where it had to?
        if (kit.mine(k) && !done[k] && runT[k] > -50 && !running(k, t)) {
          if (c.good(k, choice[k])) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          } else kit.audio.playErrorThud();
          runT[k] = -99;
        }
        c.draw(t, k, choice[k], running(k, t) ? t - runT[k] : null, done[k]);
      }
      return done.every(Boolean);
    },
    prompt: () => c.prompt,
    metric: () => `${c.metric} ${done.filter(Boolean).length}/3`,
    part: () => c.part.replace('{your}', kit.your()),
    bot(rank, me, t) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (running(k, t) || runT[k] > -50) return { to: c.spots[k] };
        let want = -1;
        for (let i = 0; i < c.options; i++) if (c.good(k, i) && (want < 0 || Math.abs(i - choice[k]) < Math.abs(want - choice[k]))) want = i;
        if (choice[k] !== want) return dialTo(me, c.spots[k], choice[k], want);
        return goTap(me, c.spots[k], 'Space');
      }
      return null;
    },
  };
}

/** Choose how steeply the stone starts; the same start always gives the same flight. */
const launch: PuzzleFactory = (kit) => {
  const V = 10;
  const G = 10;
  const S = stations(3, 11);
  const theta = (i: number) => ((5 + 5 * i) * Math.PI) / 180;
  const range = (i: number) => (V * V * Math.sin(2 * theta(i))) / G;
  const pickAngle = [0, 1, 2].map(() => [2, 3, 4, 5][Math.floor(kit.rand() * 4)]);
  const dist = pickAngle.map((i) => range(i));
  const inward = S.map(([x, z]) => [-x / 11, -z / 11] as [number, number]);
  const stones = S.map(() => orb(kit.group, 0.3, WHITE));
  const aims = S.map(() => beam(kit.group, WHITE, 0.7, 0.04));
  S.forEach(([x, z], k) => ring(kit.group, x + inward[k][0] * dist[k], z + inward[k][1] * dist[k], 0.75, GOLD, 0.9, 0.1));
  return beginnings(kit, {
    spots: S,
    options: 17,
    init: [8, 8, 8],
    good: (k, i) => Math.abs(range(i) - dist[k]) < 0.4,
    duration: (_k, i) => (2 * V * Math.sin(theta(i))) / G + 0.3,
    draw(_t, k, i, run, done) {
      const [x, z] = S[k];
      const [ix, iz] = inward[k];
      const th = theta(i);
      const tt = run ?? 0;
      const flight = Math.min(tt, (2 * V * Math.sin(th)) / G);
      const along = V * Math.cos(th) * flight;
      const up = Math.max(0, V * Math.sin(th) * flight - 0.5 * G * flight * flight);
      stones[k].position.set(x + ix * along, 0.5 + up, z + iz * along);
      if (done) stones[k].position.set(x + ix * dist[k], 0.5, z + iz * dist[k]);
      setColour(stones[k], done ? GREEN : kit.colour(k));
      aims[k].visible = run === null && !done;
      aimBeam(aims[k], x, 0.5, z, x + ix * Math.cos(th) * 2, 0.5 + Math.sin(th) * 2, z + iz * Math.cos(th) * 2);
      setColour(aims[k], kit.colour(k), 0.7);
    },
    controls: '<strong>Q / E</strong> Lower / steeper start · <strong>SPACE</strong> Let it go',
    prompt: 'Q / E choose the starting angle · SPACE throws · land the stone in the gold basket',
    part: 'throw {your} stone',
    metric: 'LANDED',
  });
};

/** A double pendulum: change the start by a hair and it does something completely different. */
const chaos: PuzzleFactory = (kit) => {
  const OPTIONS = 31;
  const L = 1.4;
  const g = 9.8;
  const DUR = 5;
  const S = stations(3, 8);
  const tangent = S.map(([x, z]) => [-z / 8, x / 8] as [number, number]);
  const start = (i: number) => ((110 + 2 * i) * Math.PI) / 180;
  // where the lower bob is, every 1/30 s, for each starting angle (simulated once, the same for everyone)
  const trace = (i: number): [number, number, number, number][] => {
    let a1 = start(i);
    let a2 = start(i);
    let w1 = 0;
    let w2 = 0;
    const out: [number, number, number, number][] = [];
    const h = 1 / 240;
    const acc = (b1: number, b2: number, v1: number, v2: number): [number, number] => {
      const d = b1 - b2;
      const den = 3 - Math.cos(2 * d);
      const x1 = (-3 * g * Math.sin(b1) - g * Math.sin(b1 - 2 * b2) - 2 * Math.sin(d) * (v2 * v2 * L + v1 * v1 * L * Math.cos(d))) / (L * den);
      const x2 = (2 * Math.sin(d) * (2 * v1 * v1 * L + 2 * g * Math.cos(b1) + v2 * v2 * L * Math.cos(d))) / (L * den);
      return [x1, x2];
    };
    for (let s = 0; s <= DUR * 240; s++) {
      // the lower bob (x, y), then the upper one
      if (s % 8 === 0) out.push([L * Math.sin(a1) + L * Math.sin(a2), -L * Math.cos(a1) - L * Math.cos(a2), L * Math.sin(a1), -L * Math.cos(a1)]);
      // midpoint step (plenty for a picture this size, and the same on every machine)
      const [k1, k2] = acc(a1, a2, w1, w2);
      const m1 = a1 + 0.5 * h * w1;
      const m2 = a2 + 0.5 * h * w2;
      const mw1 = w1 + 0.5 * h * k1;
      const mw2 = w2 + 0.5 * h * k2;
      const [n1, n2] = acc(m1, m2, mw1, mw2);
      a1 += h * mw1;
      a2 += h * mw2;
      w1 += h * n1;
      w2 += h * n2;
    }
    return out;
  };
  const traces = Array.from({ length: OPTIONS }, (_, i) => trace(i));
  const bells: [number, number, number, number][] = [];
  const hits: number[][] = [];
  for (let k = 0; k < 3; k++) {
    const pick = Math.floor(kit.rand() * OPTIONS);
    const at = 60 + Math.floor(kit.rand() * 60);
    bells.push(traces[pick][at]);
    hits.push(traces.map((tr) => tr.findIndex(([x, y], j) => j > 15 && Math.hypot(x - bells[k][0], y - bells[k][1]) < 0.3)));
  }
  const PIV = 4.6;
  const rods = S.map(() => [beam(kit.group, WHITE, 0.8, 0.04), beam(kit.group, WHITE, 0.8, 0.04)]);
  const bobs = S.map(() => [orb(kit.group, 0.2, WHITE), orb(kit.group, 0.26, WHITE)]);
  const bellMesh = S.map(([x, z], k) => {
    const m = orb(kit.group, 0.28, GOLD);
    m.position.set(x + tangent[k][0] * bells[k][0], PIV + bells[k][1], z + tangent[k][1] * bells[k][0]);
    pillar(kit.group, x, z, PIV, 0x6b5a3a, 0.1);
    return m;
  });
  const lastFrame = (k: number, i: number) => (hits[k][i] >= 0 ? hits[k][i] : traces[i].length - 1);
  return beginnings(kit, {
    spots: S.map(([x, z]) => [x * 1.25, z * 1.25] as [number, number]),
    options: OPTIONS,
    init: [15, 15, 15],
    good: (k, i) => hits[k][i] >= 0,
    duration: (k, i) => lastFrame(k, i) / 30 + 0.4,
    draw(_t, k, i, run, done) {
      const [x, z] = S[k];
      const [tx, tz] = tangent[k];
      const tr = traces[i];
      const f = run === null ? 0 : Math.min(lastFrame(k, i), Math.floor(run * 30));
      const tip = done ? bells[k] : tr[f];
      const ux = tip[2];
      const uy = tip[3];
      const P = (px: number, py: number): [number, number, number] => [x + tx * px, PIV + py, z + tz * px];
      const p0 = P(0, 0);
      const p1 = P(ux, uy);
      const p2 = P(tip[0], tip[1]);
      aimBeam(rods[k][0], ...p0, ...p1);
      aimBeam(rods[k][1], ...p1, ...p2);
      bobs[k][0].position.set(...p1);
      bobs[k][1].position.set(...p2);
      setColour(bobs[k][1], done ? GREEN : kit.colour(k));
      setColour(bellMesh[k], done ? GREEN : GOLD);
    },
    controls: '<strong>Q / E</strong> Nudge the starting angle · <strong>SPACE</strong> Let go',
    prompt: 'Q / E nudge the start by a hair · SPACE lets go · strike the gold bell',
    part: 'start {your} pendulum',
    metric: 'BELLS RUNG',
  });
};

/** Newton’s cannon: only one starting speed makes the moon circle the world. */
const orbitSpeed: PuzzleFactory = (kit) => {
  const GM = 36;
  const R0 = [4, 5.76, 9];
  const r0 = R0.slice();
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [r0[i], r0[j]] = [r0[j], r0[i]];
  }
  const SPEEDS = Array.from({ length: 13 }, (_, i) => 1.5 + 0.25 * i);
  const DUR = 6;
  const SPEEDUP = 3;
  const angle0 = [0, 1, 2].map((k) => -Math.PI / 2 + (k * Math.PI * 2) / 3);
  const fly = (k: number, i: number, upto: number): { x: number; z: number; out: 'ok' | 'crash' | 'away'; rmin: number; rmax: number } => {
    let x = Math.cos(angle0[k]) * r0[k];
    let z = Math.sin(angle0[k]) * r0[k];
    let vx = -Math.sin(angle0[k]) * SPEEDS[i];
    let vz = Math.cos(angle0[k]) * SPEEDS[i];
    let rmin = r0[k];
    let rmax = r0[k];
    const h = 1 / 120;
    for (let s = 0; s < upto * 120; s++) {
      const r = Math.hypot(x, z);
      vx -= (GM * x) / (r * r * r) * h;
      vz -= (GM * z) / (r * r * r) * h;
      x += vx * h;
      z += vz * h;
      rmin = Math.min(rmin, r);
      rmax = Math.max(rmax, r);
      if (r < 1.3) return { x, z, out: 'crash', rmin, rmax };
      if (r > 12.5) return { x, z, out: 'away', rmin, rmax };
    }
    return { x, z, out: 'ok', rmin, rmax };
  };
  const good = [0, 1, 2].map((k) => SPEEDS.map((_, i) => {
    const f = fly(k, i, DUR * SPEEDUP);
    return f.out === 'ok' && f.rmin > r0[k] * 0.88 && f.rmax < r0[k] * 1.12;
  }));
  // each flight, sampled 30 times a second (worked out once, not every frame)
  const paths = [0, 1, 2].map((k) =>
    SPEEDS.map((_, i) => Array.from({ length: DUR * 30 + 1 }, (_, f) => {
      const p = fly(k, i, (f / 30) * SPEEDUP);
      return [p.x, p.z] as [number, number];
    }))
  );
  const world = orb(kit.group, 1.2, 0x3f8fd8);
  world.position.set(0, 1.2, 0);
  const moons = r0.map(() => orb(kit.group, 0.3, WHITE));
  r0.forEach((r) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 6, 80), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6 }));
    m.rotation.x = Math.PI / 2;
    m.position.y = 1.2;
    kit.group.add(m);
  });
  const S = angle0.map((a, k) => [Math.cos(a) * (r0[k] + 1.6), Math.sin(a) * (r0[k] + 1.6)] as [number, number]);
  return beginnings(kit, {
    spots: S,
    options: SPEEDS.length,
    init: [2, 2, 2],
    good: (k, i) => good[k][i],
    duration: () => DUR,
    draw(t, k, i, run, done) {
      if (done) {
        const a = angle0[k] + (t * SPEEDS.find((_, j) => good[k][j])!) / r0[k];
        moons[k].position.set(Math.cos(a) * r0[k], 1.2, Math.sin(a) * r0[k]);
      } else if (run === null) moons[k].position.set(Math.cos(angle0[k]) * r0[k], 1.2, Math.sin(angle0[k]) * r0[k]);
      else {
        const path = paths[k][i];
        const [px, pz] = path[Math.min(path.length - 1, Math.floor(run * 30))];
        moons[k].position.set(px, 1.2, pz);
      }
      setColour(moons[k], done ? GREEN : kit.colour(k));
    },
    controls: '<strong>Q / E</strong> Slower / faster start · <strong>SPACE</strong> Fire',
    prompt: 'Q / E set the starting speed · SPACE fires · too slow it falls, too fast it flies off',
    part: 'set {your} moon going',
    metric: 'IN ORBIT',
  });
};

/** The early ripples decide where galaxies grow: match the ripple’s spacing to the seeds. */
const ripples: PuzzleFactory = (kit) => {
  const LAMBDA = [1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  const rows = [-6, 0, 6];
  const X0 = -8;
  const want = [0, 1, 2].map(() => 2 + Math.floor(kit.rand() * 5));
  const dots = rows.map(() => Array.from({ length: 34 }, () => orb(kit.group, 0.12, WHITE)));
  rows.forEach((z, k) => {
    for (let n = 0; n < 4; n++) {
      const x = X0 + n * LAMBDA[want[k]];
      if (x <= 9) ring(kit.group, x, z, 0.5, GOLD, 0.9, 0.08);
    }
  });
  return beginnings(kit, {
    spots: rows.map((z) => [-10.5, z] as [number, number]),
    options: LAMBDA.length,
    init: [0, 0, 0].map((_, k) => (want[k] + 3) % LAMBDA.length),
    good: (k, i) => i === want[k],
    duration: () => 1.8,
    draw(t, k, i, run, done) {
      const lam = LAMBDA[i];
      dots[k].forEach((d, j) => {
        const x = X0 + j * 0.5;
        const crest = Math.cos(((x - X0) / lam) * Math.PI * 2);
        const grow = run === null ? 0 : Math.min(1, run / 1.2);
        const y = 0.5 + 0.35 * crest * (1 - grow);
        d.position.set(x, y + Math.sin(t * 2 + j) * 0.02, rows[k]);
        // at the crests, matter gathers into galaxies
        d.scale.setScalar(crest > 0.9 ? 1 + grow * 2.5 : 1 - grow * 0.6);
        setColour(d, done ? GREEN : kit.colour(k));
      });
    },
    controls: '<strong>Q / E</strong> Shorter / longer ripple · <strong>SPACE</strong> Let the universe grow',
    prompt: 'Q / E change the ripple’s spacing · SPACE lets galaxies grow at its crests · hit every gold seed',
    part: 'shape {your} ripple',
    metric: 'GALAXIES',
  });
};

/** The arrow of time: only a bunched-up beginning can push anything. */
const entropy: PuzzleFactory = (kit) => {
  const S = stations(3, 7.5);
  const W = 2.4;
  const side = [0, 1, 2].map(() => (kit.rand() < 0.5 ? -1 : 1));
  const tangent = S.map(([x, z]) => [-z / 7.5, x / 7.5] as [number, number]);
  // starting spots along the box: left, middle, right, or spread out evenly
  const START = [-1, 0, 1, 2];
  const N = 10;
  const vel = Array.from({ length: N }, () => 0.8 + kit.rand() * 1.4);
  const parts = S.map(() => Array.from({ length: N }, () => orb(kit.group, 0.14, WHITE)));
  const mills = S.map(([x, z], k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), mat(0xd9b98a));
    m.position.set(x + tangent[k][0] * side[k] * (W + 0.3), 1.0, z + tangent[k][1] * side[k] * (W + 0.3));
    kit.group.add(m);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 1.4), glowMat(WHITE, 0.15));
    glass.position.set(x, 0.8, z);
    kit.group.add(glass);
    return m;
  });
  const boxes = S.map(([x, z]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W * 2, 1.2, 1.2), glowMat(WHITE, 0.08));
    b.position.set(x, 0.8, z);
    kit.group.add(b);
    return b;
  });
  const good = (k: number, i: number) => START[i] === -side[k];
  return beginnings(kit, {
    spots: S.map(([x, z]) => [x * 1.3, z * 1.3] as [number, number]),
    options: START.length,
    init: [3, 3, 3],
    good,
    duration: () => 2.6,
    draw(t, k, i, run, done) {
      const [x, z] = S[k];
      const [tx, tz] = tangent[k];
      boxes[k].rotation.y = -Math.atan2(tz, tx);
      mills[k].rotation.y = -Math.atan2(tz, tx);
      parts[k].forEach((p, j) => {
        const s0 = START[i] === 2 ? -W + (2 * W * (j + 0.5)) / N : START[i] * (W - 0.4) + ((j % 3) - 1) * 0.15;
        // the gas spreads out from where it starts, bouncing off the walls
        const dir = START[i] === 2 ? (j % 2 ? 1 : -1) : -Math.sign(START[i] || (j % 2 ? 1 : -1));
        let s = s0 + dir * vel[j] * (run ?? 0) * 2;
        const span = 2 * (W - 0.15);
        s = ((((s + W - 0.15) % (2 * span)) + 2 * span) % (2 * span));
        s = (s > span ? 2 * span - s : s) - (W - 0.15);
        p.position.set(x + tx * s, 0.8 + ((j % 4) - 1.5) * 0.18, z + tz * s);
        setColour(p, done ? GREEN : kit.colour(k));
      });
      const spin = done || (run !== null && good(k, i)) ? t * 6 : 0;
      mills[k].rotation.x = spin;
    },
    controls: '<strong>Q / E</strong> Where the gas starts · <strong>SPACE</strong> Open the box',
    prompt: 'Q / E choose where the gas starts · SPACE opens the box · it must spread towards your windmill',
    part: 'start {your} gas',
    metric: 'WINDMILLS TURNING',
  });
};

/** Conway’s Life: the same rule everywhere; only your seeds are yours. Grow a still block of four. */
const lifeSeed: PuzzleFactory = (kit) => {
  const COLS = 14;
  const ROWS = 4;
  const CELL = 1.6;
  const X = (c: number) => (c - (COLS - 1) / 2) * CELL;
  const Z = (r: number) => (r - (ROWS - 1) / 2) * CELL - 1;
  const patchCol = [0, 5, 10];
  const PATCH = 4;
  const GENS = 4;
  const seeds: boolean[][] = [0, 1, 2].map(() => new Array(PATCH * PATCH).fill(false));
  for (let k = 0; k < 3; k++) kit.field(`s${k}`, 'any', () => seeds[k].slice(), (v) => Array.isArray(v) && v.forEach((b, i) => (seeds[k][i] = b === true)));
  let runT = -99;
  let solved = false;
  kit.field('run', 'any', () => runT, (v) => (runT = num(v, runT)));
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  // the gold block in each patch (2×2), and the L of three seeds that grows into it
  const gold = [0, 1, 2].map(() => [Math.floor(kit.rand() * 2) + 1, Math.floor(kit.rand() * 2)] as [number, number]);
  const blockCells = (k: number) => {
    const [c0, r0] = gold[k];
    return [[c0, r0], [c0 + 1, r0], [c0, r0 + 1], [c0 + 1, r0 + 1]].map(([c, r]) => r * PATCH + c);
  };
  const world = (gen: number): boolean[] => {
    let g = new Array(COLS * ROWS).fill(false);
    for (let k = 0; k < 3; k++) seeds[k].forEach((b, i) => b && (g[(i / PATCH | 0) * COLS + patchCol[k] + (i % PATCH)] = true));
    for (let s = 0; s < gen; s++) {
      const n = new Array(COLS * ROWS).fill(false);
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          let live = 0;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && g[(r + dr) * COLS + c + dc] && r + dr >= 0 && r + dr < ROWS && c + dc >= 0 && c + dc < COLS) live++;
          const alive = g[r * COLS + c];
          n[r * COLS + c] = alive ? live === 2 || live === 3 : live === 3;
        }
      g = n;
    }
    return g;
  };
  const patchOk = (g: boolean[], k: number) => {
    const want = new Set(blockCells(k));
    for (let i = 0; i < PATCH * PATCH; i++) if (g[(i / PATCH | 0) * COLS + patchCol[k] + (i % PATCH)] !== want.has(i)) return false;
    return true;
  };
  const cells: THREE.Mesh[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const inPatch = patchCol.some((p) => c >= p && c < p + PATCH);
    const m = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.9, 0.1, CELL * 0.9), glowMat(WHITE, inPatch ? 0.12 : 0.03));
    m.position.set(X(c), 0.06, Z(r));
    kit.group.add(m);
    cells.push(m);
  }
  const lives = cells.map((m) => {
    const o = orb(kit.group, 0.38, WHITE);
    o.position.set(m.position.x, 0.5, m.position.z);
    return o;
  });
  for (let k = 0; k < 3; k++) for (const i of blockCells(k)) ring(kit.group, X(patchCol[k] + (i % PATCH)), Z(i / PATCH | 0), 0.62, GOLD, 0.8, 0.06);
  const BELL: [number, number] = [0, 6];
  pad(kit.group, BELL[0], BELL[1], 1.0, GOLD, 0.6);
  const cellAt = (me: THREE.Vector3): [number, number] | null => {
    const c = Math.round(me.x / CELL + (COLS - 1) / 2);
    const r = Math.round((me.z + 1) / CELL + (ROWS - 1) / 2);
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? [c, r] : null;
  };
  const running = (t: number) => runT > -50 && t - runT < GENS * 0.6 + 0.6;
  let shownKey = '';
  let shownWorld: boolean[] = [];
  return {
    controls: '<strong>SPACE</strong> Plant / pull a seed · on the bell: run the world',
    update(_dt, t, input, me) {
      if (!solved && !running(t) && tapped(input)) {
        if (near(me, BELL[0], BELL[1], 1.3)) {
          runT = t;
          kit.audio.playPulse(330, 0.12, 'sine');
        } else {
          const at = cellAt(me);
          for (let k = 0; at && k < 3; k++) {
            const i = at[1] * PATCH + (at[0] - patchCol[k]);
            if (!kit.mine(k) || at[0] < patchCol[k] || at[0] >= patchCol[k] + PATCH) continue;
            if (seeds[k][i]) seeds[k][i] = false;
            else if (seeds[k].filter(Boolean).length < 3) seeds[k][i] = true;
            else kit.toast('Only three seeds each');
            kit.audio.playPulse(500, 0.05, 'triangle');
          }
        }
      }
      const gen = running(t) ? Math.min(GENS, Math.floor((t - runT) / 0.6)) : 0;
      const key = `${seeds.map((x) => x.map(Number).join('')).join('|')}:${solved ? GENS : gen}`;
      if (key !== shownKey) {
        shownKey = key;
        shownWorld = world(solved ? GENS : gen);
      }
      if (runT > -50 && !running(t)) {
        const end = world(GENS);
        if ([0, 1, 2].every((k) => patchOk(end, k))) {
          solved = true;
          kit.audio.playPulse(880, 0.16, 'sine');
        } else kit.audio.playErrorThud();
        runT = -99;
      }
      const shown = shownWorld;
      for (let i = 0; i < lives.length; i++) {
        lives[i].visible = shown[i];
        const c = i % COLS;
        const k = patchCol.findIndex((p) => c >= p && c < p + PATCH);
        setColour(lives[i], solved ? GREEN : k >= 0 ? kit.colour(k) : WHITE);
      }
      return solved;
    },
    prompt: () => 'Plant up to three seeds in your patch (SPACE) · ring the bell to run the world · grow the gold block',
    metric: () => `SEEDS ${seeds.map((s) => s.filter(Boolean).length).join(' · ')}`,
    part: () => `seed ${kit.your()} patch`,
    bot(rank, me, t) {
      if (running(t)) return null;
      for (const k of partsOf(rank, 3, kit.team())) {
        const want = blockCells(k).slice(0, 3);
        for (let i = 0; i < PATCH * PATCH; i++) {
          if (seeds[k][i] !== want.includes(i)) return goTap(me, [X(patchCol[k] + (i % PATCH)), Z(i / PATCH | 0)], 'Space', 0.3);
        }
      }
      const ready = [0, 1, 2].every((k) => {
        const want = blockCells(k).slice(0, 3);
        return seeds[k].every((b, i) => b === want.includes(i));
      });
      return ready && rank === 0 && runT < -50 ? goTap(me, BELL, 'Space') : null;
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

/** Three quarks, one of each colour, make a proton (uud) or a neutron (udd). */
const quarks: PuzzleFactory = (kit) => {
  const proton = kit.rand() < 0.5;
  const WANT = proton ? [0, 0, 1] : [0, 1, 1]; // 0 = up (+2/3), 1 = down (−1/3)
  const S = stations(3, 8);
  const tangent = S.map(([x, z]) => [-z / 8, x / 8] as [number, number]);
  const token = (k: number, type: number): [number, number] => [S[k][0] + tangent[k][0] * (type ? -1.6 : 1.6), S[k][1] + tangent[k][1] * (type ? -1.6 : 1.6)];
  const placed = partNumbers(kit, [-1, -1, -1], 'q');
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  let carry: [number, number] | null = null;
  let wrongFor = 0;
  const tokens = [0, 1, 2].map((k) => [0, 1].map((type) => {
    const m = orb(kit.group, type ? 0.32 : 0.42, WHITE);
    const [x, z] = token(k, type);
    m.position.set(x, 1, z);
    pad(kit.group, x, z, 0.7, WHITE, 0.25);
    label(kit.group, type ? 'd  −⅓' : 'u  +⅔', x, 2.1, z, '#ffffff', 1.6);
    return m;
  }));
  const held = orb(kit.group, 0.35, WHITE);
  const inCore = [0, 1, 2].map(() => orb(kit.group, 0.36, WHITE));
  const core = pad(kit.group, 0, 0, 1.4, GOLD, 0.4);
  label(kit.group, proton ? 'MAKE A PROTON  (uud, +1)' : 'MAKE A NEUTRON  (udd, 0)', 0, 3.2, 0, '#ffd23a', 4.6);
  const charge = () => placed.reduce((a, p) => a + (p === 0 ? 2 : p === 1 ? -1 : 0), 0);
  return {
    controls: '<strong>SPACE</strong> Pick up a quark / put it in the centre',
    update(dt, t, input, me) {
      if (!solved && tapped(input)) {
        if (carry && near(me, 0, 0, 1.6)) {
          placed[carry[0]] = carry[1];
          carry = null;
          kit.audio.playPulse(500, 0.1, 'sine');
        } else {
          for (let k = 0; k < 3 && !carry; k++) {
            for (const type of [0, 1]) {
              const [x, z] = token(k, type);
              if (kit.mine(k) && near(me, x, z, 1.1)) {
                carry = [k, type];
                kit.audio.playPulse(type ? 360 : 440, 0.08, 'triangle');
              }
            }
          }
        }
      }
      const full = placed.every((p) => p >= 0);
      if (!solved && full) {
        if (placed.every((p, k) => p === WANT[k]) || (charge() === (proton ? 3 : 0) && [...placed].sort().join() === [...WANT].sort().join())) {
          solved = true;
          kit.audio.playPulse(880, 0.16, 'sine');
        } else {
          wrongFor += dt;
          if (wrongFor > 1.2) {
            wrongFor = 0;
            for (let k = 0; k < 3; k++) if (kit.mine(k)) placed[k] = -1;
            kit.toast(`Charge ${charge() === 3 ? '+1' : charge() === 0 ? '0' : `${charge()}/3`}: not a ${proton ? 'proton' : 'neutron'}. Try again.`);
            kit.audio.playErrorThud();
          }
        }
      } else wrongFor = 0;
      tokens.forEach((pair, k) => pair.forEach((m) => {
        setColour(m, kit.colour(k));
        m.position.y = 1 + Math.sin(t * 2 + k) * 0.1;
      }));
      held.visible = !!carry;
      if (carry) {
        held.position.set(me.x, 2, me.z);
        held.scale.setScalar(carry[1] ? 0.8 : 1);
        setColour(held, kit.colour(carry[0]));
      }
      inCore.forEach((m, k) => {
        m.visible = placed[k] >= 0;
        const a = t * (solved ? 3 : 1.2) + (k * Math.PI * 2) / 3;
        m.position.set(Math.cos(a) * 0.6, 1.2, Math.sin(a) * 0.6);
        m.scale.setScalar(placed[k] === 1 ? 0.8 : 1);
        setColour(m, kit.colour(k));
      });
      setColour(core, solved ? WHITE : GOLD, solved ? 0.9 : 0.4);
      return solved;
    },
    prompt: () => (carry ? 'Carry it to the centre (SPACE)' : `${proton ? 'A proton is up-up-down: +⅔ +⅔ −⅓ = +1' : 'A neutron is up-down-down: +⅔ −⅓ −⅓ = 0'} · one quark of each colour`),
    metric: () => `IN THE CORE ${placed.filter((p) => p >= 0).length}/3`,
    part: () => `bring ${kit.your()} quark`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (placed[k] === WANT[k]) continue;
        if (carry && carry[0] === k && carry[1] === WANT[k]) return goTap(me, [0, 0], 'Space');
        return goTap(me, token(k, WANT[k]), 'Space');
      }
      return null;
    },
  };
};

/** Build an atom: protons decide which; electrons fill the shells from the inside, 2 then 8. */
const atomShells: PuzzleFactory = (kit) => {
  const Z = 3 + Math.floor(kit.rand() * 8);
  const NAMES = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne'];
  const S = stations(3, 8.5);
  const start = [Z > 6 ? Z - 3 : Z + 3, 0, 0];
  const v = partNumbers(kit, start, 'v');
  const MAX = [12, 2, 8];
  const WANT = [Z, 2, Z - 2];
  let solved = false;
  kit.field('solved', 'max', () => solved, (x) => (solved = solved || x === true));
  const protons = Array.from({ length: 12 }, (_, i) => {
    const m = orb(kit.group, 0.28, 0xff7a5a);
    const a = i * 2.4;
    const r = 0.25 * Math.sqrt(i);
    m.position.set(Math.cos(a) * r, 1.6 + ((i % 3) - 1) * 0.18, Math.sin(a) * r);
    return m;
  });
  const shell = (r: number) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 60), new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.5 }));
    m.rotation.x = Math.PI / 2;
    m.position.y = 1.6;
    kit.group.add(m);
  };
  shell(1.8);
  shell(3.2);
  const inner = [0, 1].map(() => orb(kit.group, 0.16, 0x7cc8ff));
  const outer = Array.from({ length: 8 }, () => orb(kit.group, 0.16, 0x7cc8ff));
  const goal = pipRowGold(kit, Z);
  label(kit.group, `BUILD ${NAMES[Z]}  (${Z} protons)`, 0, 4.4, 0, '#ffd23a', 3.6);
  const what = ['PROTONS', 'INNER SHELL', 'OUTER SHELL'];
  S.forEach(([x, z], k) => label(kit.group, what[k], x, 2.4, z, '#ffffff', 2.4));
  return {
    controls: '<strong>Q / E</strong> One fewer / one more',
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (solved || !kit.mine(k) || !near(me, S[k][0], S[k][1], 1.5)) continue;
        const d = qe(input);
        if (d === 0) continue;
        if (k === 2 && d > 0 && v[1] < 2) {
          kit.toast('The inner shell fills first: it holds two');
          kit.audio.playErrorThud();
          continue;
        }
        v[k] = clamp(v[k] + d, 0, MAX[k]);
        kit.audio.playPulse(300 + v[k] * 30, 0.06, 'triangle');
      }
      if (!solved && v.every((x, k) => x === WANT[k])) {
        solved = true;
        kit.audio.playPulse(880, 0.16, 'sine');
      }
      protons.forEach((p, i) => (p.visible = i < v[0]));
      inner.forEach((e, i) => {
        e.visible = i < v[1];
        const a = t * 2 + i * Math.PI;
        e.position.set(Math.cos(a) * 1.8, 1.6, Math.sin(a) * 1.8);
        setColour(e, solved ? GREEN : kit.colour(1));
      });
      outer.forEach((e, i) => {
        e.visible = i < v[2];
        const a = t * 1.2 + (i * Math.PI * 2) / 8;
        e.position.set(Math.cos(a) * 3.2, 1.6, Math.sin(a) * 3.2);
        setColour(e, solved ? GREEN : kit.colour(2));
      });
      goal.forEach((g, i) => setColour(g, i < v[0] ? GREEN : GOLD));
      return solved;
    },
    prompt: () => `Protons ${v[0]} of ${Z} · inner shell ${v[1]} of 2 · outer ${v[2]} of ${Z - 2}`,
    metric: () => `${NAMES[Z]} · ${v.join(' · ')}`,
    part: () => `build ${kit.your()} part of the atom`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (v[k] === WANT[k]) continue;
        if (k === 2 && v[1] < 2) return { to: S[k] };
        return dialTo(me, S[k], v[k], WANT[k]);
      }
      return null;
    },
  };
};

/** Z gold pips over the atom: how many protons it needs. */
function pipRowGold(kit: PuzzleKit, n: number): THREE.Mesh[] {
  return Array.from({ length: n }, (_, i) => {
    const m = orb(kit.group, 0.12, GOLD);
    m.position.set((i - (n - 1) / 2) * 0.34, 3.6, 0);
    return m;
  });
}

export const D7: Record<string, PuzzleFactory> = { launch, chaos, orbitSpeed, lifeSeed, ripples, entropy };
export const D8: Record<string, PuzzleFactory> = { forges, quarks, antimatter, bigCrunch, fusion, atomShells };
export { wrap };
