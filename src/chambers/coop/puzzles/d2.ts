import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import { PuzzleFactory, aimBeam, beam, bools, box, doneFlags, goTap, near, num, nums, pad, partNumbers, partsOf, pillar, polar, qe, ring, setColour, stations, tapped, wrap, DIM, GREEN, WHITE, GOLD, RED } from './kit';

/** 2D · the page. */

/** A flat tile on the floor. */
function tile(g: THREE.Group, x: number, z: number, size: number, colour = WHITE, opacity = 0.4): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, 0.08, size), glowMat(colour, opacity));
  m.position.set(x, 0.06, z);
  g.add(m);
  return m;
}

/** The 8-puzzle: slide pieces into the gap until they read in order. */
const tornPage: PuzzleFactory = (kit) => {
  const S = 3.1;
  const solved = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const board = solved.slice();
  const nbrs = (g: number) => [g - 3, g + 3, g % 3 > 0 ? g - 1 : -1, g % 3 < 2 ? g + 1 : -1].filter((x) => x >= 0 && x < 9);
  let prev = -1;
  for (let m = 0; m < 14; m++) {
    const g = board.indexOf(0);
    const opts = nbrs(g).filter((x) => x !== prev);
    const pick = opts[Math.floor(kit.rand() * opts.length)];
    [board[g], board[pick]] = [board[pick], board[g]];
    prev = g;
  }
  if (board.every((v, i) => v === solved[i])) [board[7], board[8]] = [board[8], board[7]], [board[8], board[5]] = [board[5], board[8]];
  kit.field('board', 'any', () => board.slice(), (v) => nums(v, board));
  const cellPos = (i: number): [number, number] => [((i % 3) - 1) * S, (Math.floor(i / 3) - 1) * S];
  const owner = (piece: number) => (piece - 1) % 3;
  const pieces: THREE.Mesh[] = [];
  const dots: THREE.Mesh[][] = [];
  for (let p = 1; p <= 8; p++) {
    pieces.push(tile(kit.group, 0, 0, S - 0.3, WHITE, 0.85));
    const row: THREE.Mesh[] = [];
    for (let d = 0; d < p; d++) row.push(orb(kit.group, 0.16, 0x111122));
    dots.push(row);
  }
  for (let i = 0; i < 9; i++) ring(kit.group, ...cellPos(i), S * 0.48, DIM, 0.4, 0.04);
  const isSolved = () => board.every((v, i) => v === solved[i]);
  let cache = '';
  let plan: number[] = [];
  const nextMove = (): number => {
    const key = board.join('');
    if (key !== cache) {
      cache = key;
      plan = solve8(board, solved, nbrs);
    }
    return plan[0] ?? -1;
  };
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const g = board.indexOf(0);
        for (const i of nbrs(g)) {
          const [x, z] = cellPos(i);
          if (Math.abs(me.x - x) < S / 2 && Math.abs(me.z - z) < S / 2 && kit.mine(owner(board[i]))) {
            [board[g], board[i]] = [board[i], board[g]];
            kit.audio.playPulse(300, 0.06, 'triangle');
            break;
          }
        }
      }
      for (let i = 0; i < 9; i++) {
        const p = board[i];
        if (p === 0) continue;
        const [x, z] = cellPos(i);
        pieces[p - 1].position.set(x, 0.1, z);
        setColour(pieces[p - 1], kit.colour(owner(p)), 0.85);
        dots[p - 1].forEach((d, j) => d.position.set(x - 0.9 + (j % 4) * 0.6, 0.25, z - 0.4 + Math.floor(j / 4) * 0.8));
      }
      return isSolved();
    },
    prompt: () => 'SPACE on a piece of your colour beside the gap slides it in · order them 1 to 8 by their dots',
    metric: () => `IN PLACE ${board.filter((v, i) => v !== 0 && v === solved[i]).length}/8`,
    part: () => `slide ${kit.your()} pieces`,
    bot(rank, me) {
      const i = nextMove();
      if (i < 0 || kit.owner(owner(board[i])) !== rank) return null;
      const [x, z] = cellPos(i);
      return Math.abs(me.x - x) < 0.4 && Math.abs(me.z - z) < 0.4 ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
    },
  };
};

/** Breadth-first search for the 8-puzzle: the cells to tap, in order. */
function solve8(start: number[], goal: number[], nbrs: (g: number) => number[]): number[] {
  const key = (b: number[]) => b.join('');
  const goalKey = key(goal);
  const seen = new Map<string, [string, number] | null>();
  const s = key(start);
  seen.set(s, null);
  let frontier = [start.slice()];
  while (frontier.length) {
    const next: number[][] = [];
    for (const b of frontier) {
      const kb = key(b);
      if (kb === goalKey) {
        const moves: number[] = [];
        let cur = kb;
        while (seen.get(cur)) {
          const [p, m] = seen.get(cur)!;
          moves.push(m);
          cur = p;
        }
        return moves.reverse();
      }
      const g = b.indexOf(0);
      for (const i of nbrs(g)) {
        const nb = b.slice();
        [nb[g], nb[i]] = [nb[i], nb[g]];
        const k = key(nb);
        if (seen.has(k)) continue;
        seen.set(k, [kb, i]);
        next.push(nb);
      }
    }
    frontier = next;
  }
  return [];
}

function orb(g: THREE.Group, r: number, colour: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), glowMat(colour));
  g.add(m);
  return m;
}

/**
 * In a plane two lines cannot cross. Walk from one inkwell of your colour to the other, leaving
 * ink; ink never goes where another line already is. Some lines must go the long way round.
 */
const planarRoute: PuzzleFactory = (kit) => {
  const N = 6;
  const CELL = 2;
  const cx = (c: number) => -5 + CELL * c;
  const id = (c: number, r: number) => r * N + c;
  // one way to draw all three without crossing (the wells are its ends)
  const SOL: number[][] = [
    [id(0, 0), id(1, 0), id(2, 0), id(3, 0), id(4, 0), id(5, 0), id(5, 1), id(5, 2), id(5, 3)],
    [id(0, 1), id(1, 1), id(2, 1), id(3, 1), id(4, 1), id(4, 2), id(4, 3), id(4, 4), id(5, 4)],
    [id(0, 2), id(0, 3), id(0, 4), id(0, 5), id(1, 5), id(2, 5), id(3, 5), id(4, 5), id(5, 5)],
  ];
  const ends = SOL.map((p) => [p[0], p[p.length - 1]]);
  const trail: number[][] = [[], [], []];
  for (let k = 0; k < 3; k++) {
    kit.field(`trail${k}`, 'any', () => trail[k].slice(), (v) => {
      if (Array.isArray(v)) trail[k] = v.filter((x): x is number => typeof x === 'number');
    });
  }
  const done = doneFlags(kit);
  const cells: THREE.Mesh[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push(tile(kit.group, cx(c), cx(r), CELL * 0.92, WHITE, 0.12));
  const wells = ends.flatMap((pair) =>
    pair.map((cell) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.6, 16), mat(0x1a1f3a));
      m.position.set(cx(cell % N), 0.3, cx(Math.floor(cell / N)));
      kit.group.add(m);
      return m;
    })
  );
  const cellAt = (me: THREE.Vector3) => {
    const c = Math.round((me.x + 5) / CELL);
    const r = Math.round((me.z + 5) / CELL);
    return c >= 0 && c < N && r >= 0 && r < N ? id(c, r) : -1;
  };
  const adjacent = (a: number, b: number) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1;
  const free = (cell: number, k: number) => [0, 1, 2].every((j) => j === k || (!trail[j].includes(cell) && !ends[j].includes(cell)));
  let active = -1;
  return {
    update(_dt, _t, _input, me) {
      const cell = cellAt(me);
      if (cell >= 0) {
        for (let k = 0; k < 3; k++) {
          if (done[k] || !kit.mine(k)) continue;
          if (ends[k].includes(cell) && (trail[k].length === 0 || trail[k][0] === cell) && active !== k) {
            active = k;
            trail[k] = [cell];
          }
        }
        if (active >= 0 && !done[active]) {
          const tr = trail[active];
          const at = tr.indexOf(cell);
          if (at >= 0) tr.length = at + 1; // stepped back along your line: it shortens
          else if (tr.length > 0 && adjacent(tr[tr.length - 1], cell) && free(cell, active)) {
            tr.push(cell);
            kit.audio.playPulse(300 + tr.length * 20, 0.05, 'triangle');
            if (tr.includes(ends[active][0]) && tr.includes(ends[active][1])) {
              done[active] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
              active = -1;
            }
          }
        }
      }
      for (let i = 0; i < cells.length; i++) {
        const owner = [0, 1, 2].find((k) => trail[k].includes(i));
        setColour(cells[i], owner === undefined ? WHITE : done[owner] ? GREEN : kit.colour(owner), owner === undefined ? 0.12 : 0.7);
      }
      wells.forEach((w, i) => (w.material as THREE.MeshStandardMaterial).color.setHex(kit.colour(Math.floor(i / 2))));
      return done.every(Boolean);
    },
    prompt: () => 'Walk from one inkwell of your colour to the other · ink never crosses another line',
    metric: () => `JOINED ${done.filter(Boolean).length}/3`,
    part: () => `join ${kit.your()} inkwells`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const path = SOL[k];
        const step = active === k && trail[k][0] === path[0] ? path[Math.min(path.length - 1, trail[k].length)] : path[0];
        return { to: [cx(step % N), cx(Math.floor(step / N))] };
      }
      return null;
    },
  };
};

/** On a flat page the angles round a point make exactly 360°. Fill the corner, each colour its own shape. */
const tiling: PuzzleFactory = (kit) => {
  const SIDES = [3, 4, 5, 6, 8];
  const angle = (i: number) => 180 - 360 / SIDES[i];
  const S = stations(3, 8.5);
  const kind = partNumbers(kit, [-1, -1, -1], 'kind');
  const count = partNumbers(kit, [0, 0, 0], 'count');
  const sel = [0, 0, 0];
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  // the one way with three different shapes: a hexagon, two squares and a triangle (3.4.6.4)
  const PLAN: [number, number][] = [[3, 1], [1, 2], [0, 1]];
  const R = 1.5;
  const geo = SIDES.map((n) => new THREE.CircleGeometry(R, n));
  const pool: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(geo[0], glowMat(WHITE, 0.75));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    kit.group.add(m);
    pool.push(m);
  }
  const corner = pad(kit.group, 0, 0, 0.5, GOLD, 0.9);
  const previews = S.map(([x, z]) => {
    pad(kit.group, x, z, 1.1);
    const m = new THREE.Mesh(geo[0], glowMat(WHITE, 0.9));
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(0.45);
    m.position.set(x, 1.6, z);
    kit.group.add(m);
    return m;
  });
  const total = () => [0, 1, 2].reduce((a, k) => a + (kind[k] >= 0 ? angle(kind[k]) * count[k] : 0), 0);
  const ok = () =>
    Math.abs(total() - 360) < 1e-6 && count.every((c) => c >= 1) && new Set(kind).size === 3 && kind.every((x) => x >= 0);
  return {
    controls: '<strong>Q / E</strong> Choose a shape · <strong>SPACE</strong> Lay it (at the corner: clear yours)',
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (solved || !kit.mine(k)) continue;
        if (near(me, S[k][0], S[k][1], 1.6)) {
          const d = qe(input);
          if (d !== 0) sel[k] = (sel[k] + d + SIDES.length) % SIDES.length;
          if (tapped(input)) {
            if (kind[k] !== sel[k]) {
              kind[k] = sel[k];
              count[k] = 0;
            }
            count[k] += 1;
            kit.audio.playPulse(total() > 360 ? 160 : 400 + total(), 0.08, 'triangle');
          }
        } else if (near(me, 0, 0, 1.6) && tapped(input)) {
          kind[k] = -1;
          count[k] = 0;
        }
      }
      if (!solved && ok()) {
        solved = true;
        kit.audio.playPulse(880, 0.16, 'sine');
      }
      // draw the tiles round the corner, wedge after wedge
      let at = 0;
      let used = 0;
      const over = total() > 360 + 1e-6;
      for (let k = 0; k < 3; k++) {
        for (let c = 0; c < count[k] && kind[k] >= 0 && used < pool.length; c++) {
          const a = (angle(kind[k]) * Math.PI) / 180;
          const beta = at + a / 2;
          const m = pool[used++];
          m.geometry = geo[kind[k]];
          m.visible = true;
          m.position.set(Math.cos(beta) * R, 0.08 + used * 0.002, Math.sin(beta) * R);
          // a corner of the polygon points back at the centre
          m.rotation.z = -(beta + Math.PI);
          setColour(m, solved ? GREEN : over ? RED : kit.colour(k), 0.75);
          at += a;
        }
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
      setColour(corner, solved ? GREEN : over ? RED : GOLD, 0.9);
      previews.forEach((p, k) => {
        p.geometry = geo[sel[k]];
        p.rotation.z = t;
        setColour(p, kit.colour(k), 0.9);
      });
      return solved;
    },
    prompt: () => `The corner holds ${Math.round(total())}° of 360° · no gaps, no overlap, each colour its own shape`,
    metric: () => `${Math.round(total())}° / 360°`,
    part: () => `lay ${kit.your()} tiles`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        const [want, n] = PLAN[k];
        if (kind[k] === want && count[k] === n) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        if (sel[k] !== want) return { to: S[k], tap: 'KeyE' };
        if (kind[k] === want && count[k] > n) return { to: [0, 0], tap: 'Space' };
        return { to: S[k], tap: 'Space' };
      }
      return null;
    },
  };
};

/** In 2D light spreads round a circle, so it fades as 1/r: carry the lamp to the right distance. */
const falloff: PuzzleFactory = (kit) => {
  const S = stations(3, 8.5);
  const want = [2.5, 3.5, 5];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [want[i], want[j]] = [want[j], want[i]];
  }
  const inward = S.map(([x, z]) => {
    const l = Math.hypot(x, z);
    return [-x / l, -z / l] as [number, number];
  });
  const lamp = partNumbers(kit, S.flatMap(([x, z], k) => [x + inward[k][0] * 1.2, z + inward[k][1] * 1.2]), 'l');
  const done = doneFlags(kit);
  let carrying = -1;
  const lampMesh = S.map(() => orb(kit.group, 0.4, WHITE));
  const glow = S.map(() => ring(kit.group, 0, 0, 1, WHITE, 0.35, 0.05));
  const bars = S.map(([x, z]) => {
    const seed = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 8), mat(0x3f8f4a));
    seed.position.set(x, 0.45, z);
    kit.group.add(seed);
    const cur = box(kit.group, 0.3, 1, 0.3, WHITE, true);
    const goal = box(kit.group, 0.3, 1, 0.3, GOLD, true);
    cur.position.set(x - 0.6, 0, z);
    goal.position.set(x + 0.6, 0, z);
    return [cur, goal];
  });
  const B = (r: number) => 4 / Math.max(0.3, r);
  const distTo = (k: number) => Math.hypot(lamp[2 * k] - S[k][0], lamp[2 * k + 1] - S[k][1]);
  return {
    controls: '<strong>SPACE</strong> Pick up / set down the lamp',
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k)) {
          if (carrying === k) {
            lamp[2 * k] = me.x;
            lamp[2 * k + 1] = me.z;
            if (tapped(input)) {
              carrying = -1;
              if (Math.abs(distTo(k) - want[k]) / want[k] < 0.08) {
                done[k] = true;
                kit.audio.playPulse(880, 0.14, 'sine');
              } else kit.audio.playPulse(260, 0.06, 'triangle');
            }
          } else if (carrying < 0 && tapped(input) && near(me, lamp[2 * k], lamp[2 * k + 1], 1.3)) {
            carrying = k;
            input.justPressed.delete('Space');
          }
        }
        const lx = lamp[2 * k];
        const lz = lamp[2 * k + 1];
        lampMesh[k].position.set(lx, carrying === k ? 1.8 : 0.9 + Math.sin(t * 2 + k) * 0.05, lz);
        setColour(lampMesh[k], done[k] ? GREEN : kit.colour(k));
        glow[k].position.set(lx, 0.04, lz);
        glow[k].scale.setScalar(distTo(k));
        setColour(glow[k], kit.colour(k), 0.3);
        const [cur, goal] = bars[k];
        const hc = Math.min(4, B(distTo(k)));
        const hg = B(want[k]);
        cur.scale.y = hc;
        cur.position.y = hc / 2;
        goal.scale.y = hg;
        goal.position.y = hg / 2;
        setColour(cur, done[k] ? GREEN : kit.colour(k));
      }
      return done.every(Boolean);
    },
    prompt: () => (carrying >= 0 ? `Brightness ${B(distTo(carrying)).toFixed(2)} · the gold bar is the goal · SPACE sets it down` : 'Pick up your lamp (SPACE) and carry it until its bar matches the gold one'),
    metric: () => `JUST RIGHT ${done.filter(Boolean).length}/3`,
    part: () => `light ${kit.your()} seedling`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (carrying !== k) return goTap(me, [lamp[2 * k], lamp[2 * k + 1]], 'Space', 1.0);
        const spot: [number, number] = [S[k][0] + inward[k][0] * want[k], S[k][1] + inward[k][1] * want[k]];
        return goTap(me, spot, 'Space', 0.05);
      }
      return null;
    },
  };
};

/** Flat billiards: bank the ball off the cushions; it leaves each one at the angle it came in. */
const billiards: PuzzleFactory = (kit) => {
  const STEPS = 72;
  const HX = 3.4;
  const HZ = 2.3;
  const BALL = 0.25;
  const SPEED = 8;
  const DRAG = 2.0;
  const centres: [number, number][] = [[-6.5, -4.5], [6.5, -4.5], [0, 5.5]];
  interface Table { c: [number, number]; ball: [number, number]; pocket: [number, number]; post: [number, number]; ok: boolean[] }
  const simulate = (tb: Omit<Table, 'ok'>, aim: number, record?: [number, number][]) => {
    let [x, z] = tb.ball;
    const a = (aim / STEPS) * Math.PI * 2;
    let vx = Math.cos(a);
    let vz = Math.sin(a);
    let v = SPEED;
    const dt = 1 / 60;
    for (let i = 0; i < 600 && v > 0; i++) {
      x += vx * v * dt;
      z += vz * v * dt;
      v -= DRAG * dt;
      if (x > tb.c[0] + HX - BALL || x < tb.c[0] - HX + BALL) {
        vx = -vx;
        x = Math.max(tb.c[0] - HX + BALL, Math.min(tb.c[0] + HX - BALL, x));
      }
      if (z > tb.c[1] + HZ - BALL || z < tb.c[1] - HZ + BALL) {
        vz = -vz;
        z = Math.max(tb.c[1] - HZ + BALL, Math.min(tb.c[1] + HZ - BALL, z));
      }
      const px = x - tb.post[0];
      const pz = z - tb.post[1];
      const pd = Math.hypot(px, pz);
      if (pd < 0.55 + BALL) {
        const nx = px / pd;
        const nz = pz / pd;
        const dot = vx * nx + vz * nz;
        if (dot < 0) {
          vx -= 2 * dot * nx;
          vz -= 2 * dot * nz;
        }
      }
      if (record && i % 2 === 0) record.push([x, z]);
      if (Math.hypot(x - tb.pocket[0], z - tb.pocket[1]) < 0.45) return true;
    }
    return false;
  };
  const tables: Table[] = centres.map((c) => {
    for (let tries = 0; ; tries++) {
      const side = kit.rand() < 0.5 ? 1 : -1;
      const tb = {
        c,
        ball: [c[0] - 2.2, c[1] + side * (0.4 + kit.rand() * 1.2)] as [number, number],
        pocket: [c[0] + 2.6, c[1] - side * (0.6 + kit.rand() * 1.0)] as [number, number],
        post: [c[0] + (kit.rand() - 0.5) * 0.8, c[1] + (kit.rand() - 0.5) * 0.6] as [number, number],
      };
      // the post blocks the straight shot, so it takes a bank (unless no bank works at all)
      if (tries > 30) tb.post = [c[0], c[1] + 9];
      const ok = Array.from({ length: STEPS }, (_, i) => simulate(tb, i));
      if (ok.some(Boolean)) return { ...tb, ok };
    }
  });
  const aim = partNumbers(kit, [0, 0, 0], 'aim');
  const shotT = partNumbers(kit, [-99, -99, -99], 'shot');
  const done = doneFlags(kit);
  const paths: ([number, number][] | null)[] = [null, null, null];
  const pathAim = [-1, -1, -1];
  const pathShot = [-99, -99, -99];
  const balls: THREE.Mesh[] = [];
  const cues: THREE.Mesh[] = [];
  const cueSpot = (k: number): [number, number] => [tables[k].ball[0] - 1.2, tables[k].ball[1]];
  tables.forEach((tb) => {
    const felt = new THREE.Mesh(new THREE.BoxGeometry(HX * 2, 0.1, HZ * 2), mat(0x1f5a3a));
    felt.position.set(tb.c[0], 0.05, tb.c[1]);
    kit.group.add(felt);
    for (const [w, d, dx, dz] of [[HX * 2 + 0.4, 0.2, 0, HZ + 0.1], [HX * 2 + 0.4, 0.2, 0, -HZ - 0.1], [0.2, HZ * 2, HX + 0.1, 0], [0.2, HZ * 2, -HX - 0.1, 0]] as const) {
      const c = box(kit.group, w, 0.35, d, 0x6b4a2e);
      c.position.set(tb.c[0] + dx, 0.18, tb.c[1] + dz);
    }
    ring(kit.group, tb.pocket[0], tb.pocket[1], 0.45, GOLD, 0.9, 0.08).position.y = 0.12;
    pillar(kit.group, tb.post[0], tb.post[1], 0.8, 0x8a8f96, 0.55);
    balls.push(orb(kit.group, BALL, WHITE));
    cues.push(beam(kit.group, WHITE, 0.6, 0.03));
  });
  return {
    controls: '<strong>Q / E</strong> Aim · <strong>SPACE</strong> Strike',
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        const tb = tables[k];
        const moving = t - shotT[k] >= 0 && shotT[k] > -50;
        if (!done[k] && kit.mine(k) && !moving && near(me, cueSpot(k)[0], cueSpot(k)[1], 1.6)) {
          const d = qe(input);
          if (d !== 0) aim[k] = (aim[k] + d + STEPS) % STEPS;
          if (tapped(input)) {
            shotT[k] = t;
            kit.audio.playPulse(240, 0.1, 'triangle');
          }
        }
        let bx = tb.ball[0];
        let bz = tb.ball[1];
        if (moving) {
          if (pathAim[k] !== aim[k] || pathShot[k] !== shotT[k]) {
            paths[k] = [];
            simulate(tb, aim[k], paths[k]!);
            pathAim[k] = aim[k];
            pathShot[k] = shotT[k];
          }
          const p = paths[k]!;
          const i = Math.floor((t - shotT[k]) * 30);
          if (i < p.length) [bx, bz] = p[i];
          else {
            [bx, bz] = p[p.length - 1] ?? tb.ball;
            if (kit.mine(k) && !done[k]) {
              if (tb.ok[aim[k]]) {
                done[k] = true;
                kit.audio.playPulse(880, 0.14, 'sine');
              } else kit.audio.playErrorThud();
              shotT[k] = -99;
            }
          }
        }
        if (done[k]) [bx, bz] = tb.pocket;
        balls[k].position.set(bx, 0.35, bz);
        setColour(balls[k], done[k] ? GREEN : kit.colour(k));
        const a = (aim[k] / STEPS) * Math.PI * 2;
        cues[k].visible = !done[k] && !moving;
        aimBeam(cues[k], tb.ball[0], 0.35, tb.ball[1], tb.ball[0] + Math.cos(a) * 2.2, 0.35, tb.ball[1] + Math.sin(a) * 2.2);
        setColour(cues[k], kit.colour(k), 0.7);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E aims · SPACE strikes · the ball leaves each cushion at the angle it came in',
    metric: () => `POCKETED ${done.filter(Boolean).length}/3`,
    part: () => `pocket ${kit.your()} ball`,
    bot(rank, me, t) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot = cueSpot(k);
        if (t - shotT[k] >= 0 && shotT[k] > -50) return { to: spot };
        const ok = tables[k].ok;
        if (!ok[aim[k]]) {
          if (!near(me, spot[0], spot[1], 0.9)) return { to: spot };
          return { to: spot, tap: 'KeyE' };
        }
        return goTap(me, spot, 'Space');
      }
      return null;
    },
  };
};


/**
 * Is your page flat? A Flatlander can't see whether its world bulges, but it can measure: walk once
 * round a circle and compare with the way across. On a flat page around ÷ across is π (3.14); on a
 * dome it comes out smaller, on a saddle bigger (Gauss, 1827: curvature can be measured from inside).
 * Three pages look the same from here; walk round each and find the flat one.
 */
const curvature: PuzzleFactory = (kit) => {
  const S = stations(3, 7.5);
  const R = 2.2;
  const FACTOR = [1, 0.84, 1.21];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [FACTOR[i], FACTOR[j]] = [FACTOR[j], FACTOR[i]];
  }
  const flat = FACTOR.indexOf(1);
  const measured: boolean[] = [false, false, false];
  kit.field('measured', 'max', () => measured.slice(), (v) => bools(v, measured, true));
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  const turned = [0, 0, 0];
  let lastA: number | null = null;
  let lastK = -1;
  const discs = S.map(([x, z]) => pad(kit.group, x, z, R + 0.4, WHITE, 0.25));
  const rims = S.map(([x, z]) => ring(kit.group, x, z, R, WHITE, 0.7, 0.06));
  const centres = S.map(([x, z]) => ring(kit.group, x, z, 0.6, GOLD, 0.8, 0.06));
  const ratio = (k: number) => Math.PI * FACTOR[k];
  return {
    controls: '<strong>WALK</strong> once round a page’s rim · <strong>SPACE</strong> in a page’s centre: “this one is flat”',
    update(_dt, t, input, me) {
      let k = -1;
      for (let j = 0; j < 3; j++) {
        const d = Math.hypot(me.x - S[j][0], me.z - S[j][1]);
        if (d > R - 0.7 && d < R + 0.7 && kit.mine(j)) k = j;
      }
      if (k >= 0 && !measured[k]) {
        const a = Math.atan2(me.z - S[k][1], me.x - S[k][0]);
        if (lastA !== null && lastK === k) turned[k] += Math.abs(Math.atan2(Math.sin(a - lastA), Math.cos(a - lastA)));
        lastA = a;
        lastK = k;
        if (turned[k] >= Math.PI * 2) {
          measured[k] = true;
          kit.audio.playPulse(523, 0.12, 'sine');
          kit.toast(`Round ${(2 * R * ratio(k)).toFixed(1)} · across ${(2 * R).toFixed(1)} · round ÷ across = ${ratio(k).toFixed(2)}`);
        }
      } else if (k < 0) {
        lastA = null;
        lastK = -1;
      }
      if (!solved && tapped(input)) {
        for (let j = 0; j < 3; j++) {
          if (!near(me, S[j][0], S[j][1], 0.9)) continue;
          if (!measured[j]) kit.toast('Measure it first: walk once round its rim');
          else if (j === flat) {
            solved = true;
            kit.audio.playPulse(880, 0.16, 'sine');
          } else {
            kit.toast(`${ratio(j).toFixed(2)} is not π (3.14): that page is ${FACTOR[j] < 1 ? 'a dome' : 'a saddle'}`);
            kit.audio.playErrorThud();
          }
        }
      }
      for (let j = 0; j < 3; j++) {
        setColour(rims[j], measured[j] ? (solved && j === flat ? GREEN : kit.colour(j)) : WHITE, 0.4 + 0.3 * Math.sin(t * 2 + j));
        setColour(discs[j], solved && j === flat ? GREEN : WHITE, 0.2);
        setColour(centres[j], GOLD, measured[j] ? 0.9 : 0.25);
      }
      return solved;
    },
    prompt: () => {
      const read = [0, 1, 2].filter((j) => measured[j]).map((j) => `${'ABC'[j]}: ${ratio(j).toFixed(2)}`);
      return read.length ? `round ÷ across · ${read.join(' · ')} · a flat page gives π = 3.14 · SPACE in its centre` : 'They all look flat from here · walk once round each rim and see what round ÷ across comes to';
    },
    metric: () => `PAGES MEASURED ${measured.filter(Boolean).length}/3`,
    part: () => `measure ${kit.your()} page`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (measured[k]) continue;
        const a = Math.atan2(me.z - S[k][1], me.x - S[k][0]);
        const onRim = Math.abs(Math.hypot(me.x - S[k][0], me.z - S[k][1]) - R) < 0.3;
        const na = onRim ? a + 0.3 : 0;
        return { to: [S[k][0] + Math.cos(na) * R, S[k][1] + Math.sin(na) * R] };
      }
      if (rank === 0 && measured.every(Boolean)) return goTap(me, S[flat], 'Space');
      return null;
    },
  };
};

export const D2: Record<string, PuzzleFactory> = { tornPage, planarRoute, tiling, falloff, billiards, curvature };
