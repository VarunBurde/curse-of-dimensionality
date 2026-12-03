import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import { PuzzleFactory, bools, box, near, num, nums, pad, partsOf, polar, ring, setColour, tapped, wrap, DIM, GREEN, WHITE, GOLD } from './kit';

/** 2D · the page. */

/** A flat tile on the floor. */
function tile(g: THREE.Group, x: number, z: number, size: number, colour = WHITE, opacity = 0.4): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, 0.08, size), glowMat(colour, opacity));
  m.position.set(x, 0.06, z);
  g.add(m);
  return m;
}

/** Ink every square of your columns by walking over them. */
const inkPage: PuzzleFactory = (kit) => {
  const N = 6;
  const S = 2;
  const cells: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push([(c - (N - 1) / 2) * S, (r - (N - 1) / 2) * S]);
  const owner = (i: number) => Math.floor((i % N) / 2);
  const inked: boolean[] = new Array(N * N).fill(false);
  kit.field('ink', 'max', () => inked.slice(), (v) => bools(v, inked, true));
  const tiles = cells.map(([x, z]) => tile(kit.group, x, z, S - 0.15));
  return {
    update(_dt, _t, _input, me) {
      for (let i = 0; i < cells.length; i++) {
        const [x, z] = cells[i];
        if (!inked[i] && kit.mine(owner(i)) && Math.abs(me.x - x) < S / 2 && Math.abs(me.z - z) < S / 2) {
          inked[i] = true;
          kit.audio.playPulse(400 + owner(i) * 90, 0.05, 'triangle');
        }
        setColour(tiles[i], kit.colour(owner(i)), inked[i] ? 0.95 : 0.18);
      }
      return inked.every(Boolean);
    },
    prompt: () => `Walk over your squares · ${inked.filter((x) => !x).length} still blank`,
    metric: () => `INKED ${inked.filter(Boolean).length}/${N * N}`,
    part: () => `ink ${kit.your()} columns`,
    bot(rank, me) {
      let best = -1;
      let bd = 1e9;
      cells.forEach(([x, z], i) => {
        if (inked[i] || kit.owner(owner(i)) !== rank) return;
        const d = Math.hypot(x - me.x, z - me.z);
        if (d < bd) [bd, best] = [d, i];
      });
      return best < 0 ? null : { to: cells[best] };
    },
  };
};

/** Lights out on a 3×3 grid: a square flips itself and its four neighbours. Columns belong to players. */
const flipSquares: PuzzleFactory = (kit) => {
  const S = 3.2;
  const cells: [number, number][] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push([(c - 1) * S, (r - 1) * S]);
  const flips = (i: number): number[] => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    const out = [i];
    if (r > 0) out.push(i - 3);
    if (r < 2) out.push(i + 3);
    if (c > 0) out.push(i - 1);
    if (c < 2) out.push(i + 1);
    return out;
  };
  // Scrambled from "all gold" by pressing some squares: pressing them again solves it
  const scramble: boolean[] = cells.map(() => kit.rand() < 0.45);
  if (!scramble.some(Boolean)) scramble[4] = true;
  // presses[c] = which squares of column c have been pressed an odd number of times (a bitmask)
  const presses = [0, 0, 0];
  for (let c = 0; c < 3; c++) kit.field(`col${c}`, 'any', () => presses[c], (v) => (presses[c] = num(v)));
  const pressed = (i: number) => ((presses[i % 3] >> Math.floor(i / 3)) & 1) === 1;
  const FLIPS = cells.map((_, i) => flips(i));
  const lit = (i: number) => {
    let on = true;
    for (let j = 0; j < 9; j++) if (scramble[j] !== pressed(j) && FLIPS[j].includes(i)) on = !on;
    return on;
  };
  const tiles = cells.map(([x, z]) => tile(kit.group, x, z, S - 0.25, WHITE, 0.5));
  const rims = cells.map(([x, z]) => ring(kit.group, x, z, S * 0.5, WHITE, 0.6, 0.05));
  const allLit = () => cells.every((_, i) => lit(i));
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const i = cells.findIndex(([x, z]) => Math.abs(me.x - x) < S / 2 && Math.abs(me.z - z) < S / 2);
        if (i >= 0 && kit.mine(i % 3)) {
          presses[i % 3] ^= 1 << Math.floor(i / 3);
          kit.audio.playPulse(440, 0.08, 'square');
        }
      }
      for (let i = 0; i < 9; i++) {
        setColour(tiles[i], lit(i) ? GOLD : DIM, lit(i) ? 0.95 : 0.6);
        setColour(rims[i], kit.colour(i % 3), 0.7);
      }
      return allLit();
    },
    prompt: () => `SPACE on a square of your column flips it and its neighbours · ${cells.filter((_, i) => lit(i)).length}/9 gold`,
    metric: () => `GOLD ${cells.filter((_, i) => lit(i)).length}/9`,
    part: () => `flip squares in ${kit.your()} column`,
    bot(rank, me) {
      for (let i = 0; i < 9; i++) {
        if (kit.owner(i % 3) !== rank || pressed(i) === scramble[i]) continue;
        const [x, z] = cells[i];
        return Math.abs(me.x - x) < 0.4 && Math.abs(me.z - z) < 0.4 ? { to: cells[i], tap: 'Space' } : { to: cells[i] };
      }
      return null;
    },
  };
};

/** Turn a long block (Q / E) until its shadow on the page is as long as the outline. */
const shadowPuppets: PuzzleFactory = (kit) => {
  const steps = 12;
  const L = 3.2;
  const W = 0.8;
  const shadowLen = (s: number) => {
    const a = (s / steps) * Math.PI;
    return Math.abs(Math.cos(a)) * L + Math.abs(Math.sin(a)) * W;
  };
  const rot = [0, 0, 0];
  const goal = [0, 0, 0];
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(6.5, (k / 3) * Math.PI * 2 + Math.PI / 2));
  const blocks: THREE.Mesh[] = [];
  const shadows: THREE.Mesh[] = [];
  const outlines: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    goal[k] = 1 + Math.floor(kit.rand() * 5); // 1..5: never already flat
    rot[k] = wrap(goal[k] + 3 + Math.floor(kit.rand() * 4), steps);
    if (Math.abs(shadowLen(rot[k]) - shadowLen(goal[k])) < 0.05) rot[k] = wrap(rot[k] + 3, steps);
    const [x, z] = pos[k];
    const b = new THREE.Mesh(new THREE.BoxGeometry(L, W, W), mat(0xd9c7a0));
    b.position.set(x, 3, z);
    kit.group.add(b);
    blocks.push(b);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, W), new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.85 }));
    sh.position.set(x, 0.05, z);
    kit.group.add(sh);
    shadows.push(sh);
    const o = new THREE.Mesh(new THREE.BoxGeometry(shadowLen(goal[k]) + 0.12, 0.03, W + 0.12), glowMat(WHITE, 0.4));
    o.position.set(x, 0.03, z);
    kit.group.add(o);
    outlines.push(o);
    kit.field(`r${k}`, 'any', () => rot[k], (v) => (rot[k] = wrap(Math.round(num(v)), steps)));
  }
  const fits = (k: number) => Math.abs(shadowLen(rot[k]) - shadowLen(goal[k])) < 0.05;
  return {
    controls: '<strong>Q / E</strong> Turn your shape',
    update(_dt, _t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (kit.mine(k) && near(me, pos[k][0], pos[k][1], 2.4)) {
          if (tapped(input, 'KeyQ')) rot[k] = wrap(rot[k] - 1, steps);
          if (tapped(input, 'KeyE')) rot[k] = wrap(rot[k] + 1, steps);
        }
        blocks[k].rotation.z = (rot[k] / steps) * Math.PI;
        shadows[k].scale.x = shadowLen(rot[k]);
        setColour(outlines[k], fits(k) ? GREEN : kit.colour(k), 0.6);
      }
      return [0, 1, 2].every(fits);
    },
    prompt: () => `Q / E turns your shape · ${[0, 1, 2].filter(fits).length}/3 shadows fit`,
    metric: () => `SHADOWS ${[0, 1, 2].filter(fits).length}/3`,
    part: () => `turn ${kit.your()} shape`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (fits(k)) continue;
        return near(me, pos[k][0], pos[k][1], 1.5) ? { to: pos[k], tap: 'KeyE' } : { to: pos[k] };
      }
      return null;
    },
  };
};

/** Pipe tiles on a 3×3 grid: turn them so ink flows from the well (left) to the pen (right). */
const inkLines: PuzzleFactory = (kit) => {
  const S = 3.2;
  const cell = (r: number, c: number): [number, number] => [(c - 1) * S, (r - 1) * S];
  // N=0 E=1 S=2 W=3; a tile is "straight" (opens 0 and 2) or "bend" (opens 0 and 1), turned r quarter turns
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  const path: [number, number][] = [[1, 0], [0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [1, 2]];
  const type: ('straight' | 'bend')[] = new Array(9).fill('straight');
  const need: number[][] = new Array(9).fill(null).map(() => []);
  const dirTo = (a: [number, number], b: [number, number]) => (b[0] < a[0] ? 0 : b[1] > a[1] ? 1 : b[0] > a[0] ? 2 : 3);
  path.forEach((p, i) => {
    const inDir = i === 0 ? 3 : dirTo(p, path[i - 1]);
    const outDir = i === path.length - 1 ? 1 : dirTo(p, path[i + 1]);
    const idx = p[0] * 3 + p[1];
    need[idx] = [inDir, outDir];
    type[idx] = (inDir + 2) % 4 === outDir ? 'straight' : 'bend';
  });
  for (let i = 0; i < 9; i++) if (need[i].length === 0) type[i] = kit.rand() < 0.5 ? 'straight' : 'bend';
  const opens = (i: number, r: number) => (type[i] === 'straight' ? [0, 2] : [0, 1]).map((d) => (d + r) % 4);
  const fitsAt = (i: number, r: number) => need[i].length === 0 || need[i].every((d) => opens(i, r).includes(d));
  const rot = new Array(9).fill(0).map(() => Math.floor(kit.rand() * 4));
  for (let i = 0; i < 9; i++) if (need[i].length && fitsAt(i, rot[i])) rot[i] = (rot[i] + 1) % 4;
  for (let i = 0; i < 9; i++) kit.field(`t${i}`, 'any', () => rot[i], (v) => (rot[i] = wrap(Math.round(num(v)), 4)));
  const owner = (i: number) => Math.floor(i / 3); // rows
  // draw: each tile is a base plus arms toward its openings
  const bases: THREE.Mesh[] = [];
  const arms: THREE.Mesh[][] = [];
  for (let i = 0; i < 9; i++) {
    const [x, z] = cell(Math.floor(i / 3), i % 3);
    bases.push(tile(kit.group, x, z, S - 0.3, WHITE, 0.25));
    const two = [0, 1].map(() => box(kit.group, 0.4, 0.12, S / 2, WHITE, true));
    arms.push(two);
  }
  const well = box(kit.group, 1, 1, 1, 0x3a6cff, true);
  well.position.set(-1.5 * S - 0.6, 0.5, 0);
  const pen = box(kit.group, 1, 1.4, 0.3, GREEN, true);
  pen.position.set(1.5 * S + 0.6, 0.7, 0);
  /** How far the ink gets (tiles reached, in order); reaches the pen when it exits east from (1,2). */
  const flow = (): { reached: number[]; done: boolean } => {
    const reached: number[] = [];
    let r = 1;
    let c = 0;
    let from = 3;
    for (let guard = 0; guard < 12; guard++) {
      const i = r * 3 + c;
      const o = opens(i, rot[i]);
      if (!o.includes(from) || reached.includes(i)) break;
      reached.push(i);
      const out = o.find((d) => d !== from)!;
      if (i === 5 && out === 1) return { reached, done: true };
      r += DR[out];
      c += DC[out];
      from = (out + 2) % 4;
      if (r < 0 || r > 2 || c < 0 || c > 2) break;
    }
    return { reached, done: false };
  };
  let state = flow();
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        for (let i = 0; i < 9; i++) {
          const [x, z] = cell(Math.floor(i / 3), i % 3);
          if (kit.mine(owner(i)) && Math.abs(me.x - x) < S / 2 && Math.abs(me.z - z) < S / 2) {
            rot[i] = (rot[i] + 1) % 4;
            kit.audio.playPulse(360, 0.06, 'square');
          }
        }
      }
      state = flow();
      for (let i = 0; i < 9; i++) {
        const [x, z] = cell(Math.floor(i / 3), i % 3);
        const o = opens(i, rot[i]);
        o.forEach((d, j) => {
          const a = arms[i][j];
          a.position.set(x + DC[d] * S * 0.25, 0.15, z + DR[d] * S * 0.25);
          a.rotation.y = d % 2 === 1 ? Math.PI / 2 : 0;
          setColour(a, state.reached.includes(i) ? 0x3a6cff : WHITE);
        });
        setColour(bases[i], kit.colour(owner(i)), 0.3);
      }
      setColour(pen, state.done ? GREEN : DIM);
      return state.done;
    },
    prompt: () => `SPACE on a tile of your row turns it · the ink reaches ${state.reached.length} tiles`,
    metric: () => `INK ${state.reached.length}/${path.length}`,
    part: () => `turn the tiles in ${kit.your()} row`,
    bot(rank, me) {
      for (const [r, c] of path) {
        const i = r * 3 + c;
        if (fitsAt(i, rot[i])) continue;
        if (kit.owner(owner(i)) !== rank) return null;
        const [x, z] = cell(r, c);
        return Math.abs(me.x - x) < 0.4 && Math.abs(me.z - z) < 0.4 ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      return null;
    },
  };
};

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

/** A 3D shape passes through the page: name it from its slice. One round per player. */
const whatPassed: PuzzleFactory = (kit) => {
  const SHAPES = ['ball', 'cube', 'cone'] as const;
  const order = [0, 1, 2].sort(() => kit.rand() - 0.5); // round k shows SHAPES[order[k]]
  const answered = [false, false, false];
  kit.field('ans', 'max', () => answered.slice(), (v) => bools(v, answered, true));
  const padPos: [number, number][] = [0, 1, 2].map((s) => [(s - 1) * 6, 7]);
  const pads = padPos.map(([x, z]) => pad(kit.group, x, z, 1.4, WHITE, 0.4));
  // little models above the answer pads
  const models = [
    new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), mat(0xd9c7a0)),
    new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat(0xd9c7a0)),
    new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 20), mat(0xd9c7a0)),
  ];
  models.forEach((m, s) => {
    m.position.set(padPos[s][0], 1.3, padPos[s][1]);
    kit.group.add(m);
  });
  const page = tile(kit.group, 0, -3, 9, WHITE, 0.12);
  void page;
  const circle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), glowMat(WHITE, 0.95));
  circle.rotation.x = -Math.PI / 2;
  const square = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat(WHITE, 0.95));
  square.rotation.x = -Math.PI / 2;
  circle.position.set(0, 0.12, -3);
  square.position.set(0, 0.12, -3);
  kit.group.add(circle, square);
  const round = () => answered.findIndex((a) => !a);
  return {
    update(_dt, t, input, me) {
      const k = round();
      const shape = k >= 0 ? SHAPES[order[k]] : 'ball';
      // h runs −1 → 1 through the page every 4 s
      const h = ((t % 4) / 4) * 2.4 - 1.2;
      const inside = Math.abs(h) < 1;
      circle.visible = inside && shape !== 'cube';
      square.visible = inside && shape === 'cube';
      const r = shape === 'ball' ? Math.sqrt(Math.max(0, 1 - h * h)) * 2.2 : (1 - (h + 1) / 2) * 2.4;
      if (circle.visible) circle.scale.setScalar(Math.max(0.02, r));
      square.scale.setScalar(1.6);
      if (k >= 0) {
        setColour(circle, kit.colour(k), 0.95);
        setColour(square, kit.colour(k), 0.95);
      }
      pads.forEach((p) => setColour(p, k >= 0 ? kit.colour(k) : GREEN, 0.4));
      if (k >= 0 && kit.mine(k) && tapped(input)) {
        const s = padPos.findIndex(([x, z]) => near(me, x, z, 1.4));
        if (s >= 0) {
          if (s === order[k]) {
            answered[k] = true;
            kit.audio.playPulse(800, 0.14, 'sine');
          } else kit.audio.playErrorThud();
        }
      }
      return answered.every(Boolean);
    },
    prompt: () => (round() >= 0 ? `Round ${round() + 1}: which shape makes this slice? Stand on it and press SPACE` : ''),
    metric: () => `NAMED ${answered.filter(Boolean).length}/3`,
    part: () => (round() >= 0 && kit.mine(round()) ? 'answer this round' : 'help your friend decide'),
    bot(rank, me) {
      const k = round();
      if (k < 0 || kit.owner(k) !== rank) return null;
      const spot = padPos[order[k]];
      return near(me, spot[0], spot[1], 1) ? { to: spot, tap: 'Space' } : { to: spot };
    },
  };
};

export const D2: Record<string, PuzzleFactory> = { inkPage, flipSquares, shadowPuppets, inkLines, tornPage, whatPassed };
