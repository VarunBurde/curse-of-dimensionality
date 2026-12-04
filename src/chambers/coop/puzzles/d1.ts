import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import {
  PuzzleFactory,
  aimBeam,
  beam,
  bools,
  box,
  clamp,
  held,
  near,
  num,
  orb,
  pad,
  partsOf,
  pillar,
  polar,
  ring,
  setColour,
  stick,
  tapped,
  DIM,
  GREEN,
  WHITE,
  GOLD,
  doneFlags,
  lineMove,
  partNumbers,
} from './kit';

/** 1D · the line. */

const LINE_X = 11;

/** Three parallel threads; you can only move along a thread you own (W / S hop between yours). */
const lineBeads: PuzzleFactory = (kit) => {
  const rows = [-6, 0, 6];
  rows.forEach((z) => {
    const b = beam(kit.group, WHITE, 0.5, 0.05);
    aimBeam(b, -LINE_X, 0.6, z, LINE_X, 0.6, z);
  });
  const per = 3;
  const n = per * 3;
  // bead i: thread i % 3, slides x = A sin(w t + p)
  const motion = Array.from({ length: n }, () => [7 + kit.rand() * 3, 0.4 + kit.rand() * 0.4, kit.rand() * Math.PI * 2]);
  const dark = [0, 1, 2].map(() => [9, 0.9 + kit.rand() * 0.4, kit.rand() * Math.PI * 2]);
  const got: boolean[] = new Array(n).fill(false);
  kit.field('got', 'max', () => got.slice(), (v) => bools(v, got, true));
  const beads = motion.map(() => orb(kit.group, 0.35, WHITE));
  const darks = dark.map(() => orb(kit.group, 0.45, 0x111122));
  const bx = (i: number, t: number) => motion[i][0] * Math.sin(motion[i][1] * t + motion[i][2]);
  const dx = (k: number, t: number) => dark[k][0] * Math.sin(dark[k][1] * t + dark[k][2]);
  let tNow = 0;
  let stun = 0;
  const myRows = () => partsOf(kit.team().rank, 3, kit.team());
  return {
    controls: '<strong>A / D</strong> Along your thread · <strong>W / S</strong> Hop to your other thread',
    start: [0, 6],
    move(dt, input, me) {
      const rowsMine = myRows();
      const [sx] = stick(input);
      if (stun > 0) stun -= dt;
      else me.x = clamp(me.x + sx * 7 * dt, -LINE_X, LINE_X);
      // snap to the nearest thread you own (W / S hop between them)
      let cur = rowsMine.reduce((b, r) => (Math.abs(rows[r] - me.z) < Math.abs(rows[b] - me.z) ? r : b), rowsMine[0]);
      const i = rowsMine.indexOf(cur);
      if (tapped(input, 'KeyW') || tapped(input, 'ArrowUp')) cur = rowsMine[Math.max(0, i - 1)];
      if (tapped(input, 'KeyS') || tapped(input, 'ArrowDown')) cur = rowsMine[Math.min(rowsMine.length - 1, i + 1)];
      me.z = rows[cur];
      return true;
    },
    update(_dt, t, _input, me) {
      tNow = t;
      for (let i = 0; i < n; i++) {
        const r = i % 3;
        beads[i].position.set(bx(i, t), 0.6, rows[r]);
        beads[i].visible = !got[i];
        setColour(beads[i], kit.colour(r));
        if (!got[i] && kit.mine(r) && Math.abs(me.z - rows[r]) < 0.1 && Math.abs(me.x - bx(i, t)) < 0.7) {
          got[i] = true;
          kit.audio.playPulse(500 + r * 120, 0.12, 'sine');
        }
      }
      for (let k = 0; k < 3; k++) {
        const x = dx(k, t);
        darks[k].position.set(x, 0.6, rows[k]);
        if (stun <= 0 && Math.abs(me.z - rows[k]) < 0.1 && Math.abs(me.x - x) < 0.8) {
          // knocked along the line
          me.x = clamp(me.x + (me.x >= x ? 3 : -3), -LINE_X, LINE_X);
          stun = 0.6;
          kit.audio.playErrorThud();
        }
      }
      return got.every(Boolean);
    },
    prompt: () => `Catch your beads along your thread · ${got.filter((g) => !g).length} left`,
    metric: () => `BEADS ${got.filter(Boolean).length}/${n}`,
    part: () => `catch the beads on ${kit.your()} thread`,
    bot(rank) {
      for (let i = 0; i < n; i++) {
        if (got[i] || kit.owner(i % 3) !== rank) continue;
        return { to: [bx(i, tNow + 0.05), rows[i % 3]] };
      }
      return null;
    },
  };
};

/** Push beads along a line into their slots; beads can't pass each other (hold SPACE to slip past). */
const bumpBeads: PuzzleFactory = (kit) => {
  const LIM = 10.5;
  const bx = [-4, 0, 4];
  const slot = [-9, 3, 9];
  const locked = [false, false, false];
  const track = beam(kit.group, WHITE, 0.45, 0.06);
  aimBeam(track, -LIM - 0.5, 0.5, 0, LIM + 0.5, 0.5, 0);
  const beads = bx.map(() => orb(kit.group, 0.42, WHITE));
  const slots = slot.map((x) => ring(kit.group, x, 0, 0.7, WHITE, 0.8, 0.08));
  for (let k = 0; k < 3; k++) kit.field(`x${k}`, 'any', () => bx[k], (v) => (bx[k] = num(v, bx[k])));
  kit.field('locked', 'max', () => locked.slice(), (v) => bools(v, locked, true));
  const GAP = 0.9;
  const PUSH = 0.8;
  /** Move bead k by d (and any bead it runs into); returns how far it really went. */
  const shove = (k: number, d: number): number => {
    let target = clamp(bx[k] + d, -LIM, LIM);
    const dir = Math.sign(d);
    const nb = dir > 0 ? k + 1 : k - 1;
    if (nb >= 0 && nb < 3) {
      const room = (bx[nb] - target) * dir;
      if (room < GAP) {
        if (locked[nb]) target = bx[nb] - dir * GAP;
        else {
          const moved = shove(nb, (GAP - room) * dir);
          target = bx[nb] - dir * GAP;
          void moved;
        }
      }
    }
    const real = target - bx[k];
    bx[k] = target;
    return real;
  };
  let lastX = 0;
  return {
    controls: '<strong>A / D</strong> Along the line · <strong>HOLD SPACE</strong> Slip past a bead',
    start: [-1.6, 0],
    move(dt, input, me) {
      const [sx] = stick(input);
      lastX = me.x;
      me.x = clamp(me.x + sx * 6 * dt, -LIM, LIM);
      me.z = 0;
      return true;
    },
    update(_dt, _t, input, me) {
      const slip = held(input);
      const dir = Math.sign(me.x - lastX);
      if (!slip && dir !== 0) {
        for (let k = 0; k < 3; k++) {
          if (locked[k] || !kit.mine(k)) continue;
          const gap = (bx[k] - me.x) * dir;
          if (gap >= 0 && gap < PUSH) {
            const want = me.x + dir * PUSH - bx[k];
            const real = shove(k, want);
            if (Math.abs(real) < Math.abs(want) - 1e-3) me.x = bx[k] - dir * PUSH; // jammed: you stop too
          }
        }
      }
      for (let k = 0; k < 3; k++) {
        if (!locked[k] && Math.abs(bx[k] - slot[k]) < 0.35) {
          locked[k] = true;
          bx[k] = slot[k];
          kit.audio.playPulse(600 + k * 100, 0.12, 'sine');
        }
        beads[k].position.set(bx[k], 0.5, 0);
        setColour(beads[k], locked[k] ? GREEN : kit.colour(k));
        setColour(slots[k], locked[k] ? GREEN : kit.colour(k));
      }
      return locked.every(Boolean);
    },
    prompt: () => 'Walk into a bead to push it · hold SPACE to slip past',
    metric: () => `HOME ${locked.filter(Boolean).length}/3`,
    part: () => `push ${kit.your()} bead home`,
    bot(rank, me) {
      // the bead furthest from home that is free to move, pushed from the far side
      for (const k of [0, 1, 2]) {
        if (locked[k] || kit.owner(k) !== rank) continue;
        const dir = Math.sign(slot[k] - bx[k]);
        const stand = bx[k] - dir * (PUSH - 0.05);
        if (Math.abs(me.x - stand) > 0.15 && Math.sign(slot[k] - me.x) !== dir) return { to: [stand, 0], keys: ['Space'] };
        if (Math.abs(me.x - stand) > 0.15) return { to: [stand, 0], keys: ['Space'] };
        return { keys: [dir > 0 ? 'KeyD' : 'KeyA'] };
      }
      return null;
    },
  };
};

/** A baton carried along one line, each player on their own stretch. */
const relay: PuzzleFactory = (kit) => {
  const edges = [-11, -3.7, 3.7, 11];
  const GOAL = 10.2;
  let bx = -10;
  let holder = -1; // rank holding it, −1 lying
  kit.field('bx', 'any', () => bx, (v) => (bx = num(v, bx)));
  kit.field('holder', 'any', () => holder, (v) => (holder = num(v, -1)));
  const track = beam(kit.group, WHITE, 0.4, 0.06);
  aimBeam(track, -11, 0.5, 0, 11, 0.5, 0);
  const marks = [0, 1, 2].map((k) => {
    const b = beam(kit.group, WHITE, 0.9, 0.1);
    aimBeam(b, edges[k] + 0.1, 0.12, 0, edges[k + 1] - 0.1, 0.12, 0);
    return b;
  });
  for (const x of edges.slice(1, 3)) pillar(kit.group, x, 0, 1.2, DIM, 0.12);
  const goal = pad(kit.group, GOAL + 0.5, 0, 0.6, GREEN, 0.6);
  const baton = box(kit.group, 0.25, 0.25, 1.2, 0xffe08a, true);
  baton.rotation.x = Math.PI / 2;
  const stretchOf = (x: number) => (x < edges[1] ? 0 : x < edges[2] ? 1 : 2);
  let carryStretch = -1;
  return {
    controls: '<strong>A / D</strong> Along the line · <strong>SPACE</strong> Take / hand on the baton',
    start: [-9, 0],
    move(dt, input, me) {
      const team = kit.team();
      const mine = partsOf(team.rank, 3, team);
      const [sx] = stick(input);
      let x = me.x + sx * 6 * dt;
      // you may only stand on your own stretches; carrying, only on the one you took it in
      const allowed = holder === team.rank && carryStretch >= 0 ? [carryStretch] : mine;
      const lo = Math.min(...allowed.map((k) => edges[k]));
      const hi = Math.max(...allowed.map((k) => edges[k + 1]));
      x = clamp(x, lo + 0.2, hi - 0.2);
      if (!allowed.includes(stretchOf(x))) x = me.x;
      me.x = x;
      me.z = 0;
      return true;
    },
    update(_dt, _t, input, me) {
      const rank = kit.team().rank;
      if (holder === rank) bx = me.x;
      if (tapped(input)) {
        if (holder === rank) {
          holder = -1;
          carryStretch = -1;
          kit.audio.playPulse(500, 0.1, 'triangle');
        } else if (holder === -1 && Math.abs(me.x - bx) < 1.2 && kit.mine(stretchOf(me.x))) {
          holder = rank;
          carryStretch = stretchOf(me.x);
          kit.audio.playPulse(700, 0.1, 'triangle');
        }
      }
      if (holder !== rank) carryStretch = -1;
      baton.position.set(bx, holder >= 0 ? 1.5 : 0.7, 0);
      for (let k = 0; k < 3; k++) setColour(marks[k], kit.colour(k), 0.8);
      setColour(goal, bx >= GOAL ? GREEN : WHITE, 0.6);
      return bx >= GOAL && holder === -1;
    },
    prompt: () => (bx >= GOAL ? 'Set the baton down at the end (SPACE)' : 'Carry the baton to the end of your stretch, and hand it on'),
    metric: () => `BATON ${Math.round(((bx + 10) / (GOAL + 10)) * 100)}%`,
    part: () => `run ${kit.your()} stretch`,
    bot(rank, me) {
      const team = kit.team();
      if (holder === rank) {
        const s = stretchOf(me.x);
        const end = s === 2 ? GOAL + 0.3 : edges[s + 1] - 0.25;
        if (Math.abs(me.x - end) < 0.15) return { tap: 'Space' };
        return { keys: ['KeyD'] };
      }
      if (holder !== -1 || bx >= GOAL) return null;
      const s = stretchOf(bx + 0.5);
      if (!partsOf(rank, 3, team).includes(s)) return null;
      const spot = clamp(bx + 0.4, edges[s] + 0.25, edges[s + 1] - 0.25);
      if (Math.abs(me.x - spot) > 0.2) return { to: [spot, 0] };
      return { tap: 'Space' };
    },
  };
};

/**
 * Superposition. One drum at the left end of each thread: a pulse runs to the far end, bounces,
 * and comes back; a second pulse meets it at x = 8 − 2·Δt. Meet at the gold bead.
 */
const superpose: PuzzleFactory = (kit) => {
  const HALF = 8;
  const V = 4;
  const rows = [-5, 0, 5];
  const bead = [0, 1, 2].map(() => Math.round((-4.5 + kit.rand() * 9) * 2) / 2);
  const t1 = partNumbers(kit, [-99, -99, -99], 't1');
  const t2 = partNumbers(kit, [-99, -99, -99], 't2');
  const done = doneFlags(kit);
  const drumX = -HALF - 0.8;
  const pulses: THREE.Mesh[][] = [];
  const beads: THREE.Mesh[] = [];
  const meetFlash: THREE.Mesh[] = [];
  const judged = [-1, -1, -1];
  rows.forEach((z) => {
    const line = beam(kit.group, WHITE, 0.6, 0.04);
    aimBeam(line, -HALF, 0.6, z, HALF, 0.6, z);
    pillar(kit.group, HALF + 0.2, z, 1.4, 0x6b5a3a, 0.15);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 20), mat(0x9c4a2e));
    drum.position.set(drumX, 0.6, z);
    kit.group.add(drum);
    pulses.push([orb(kit.group, 0.28, WHITE), orb(kit.group, 0.28, WHITE)]);
    meetFlash.push(ring(kit.group, 0, z, 0.9, GREEN, 0.9, 0.1));
  });
  bead.forEach((x, k) => {
    const b = orb(kit.group, 0.3, GOLD);
    b.position.set(x, 0.6, rows[k]);
    beads.push(b);
  });
  // where the first pulse is at time t (it bounces off the far end), and the second
  const p1 = (k: number, t: number) => {
    const s = (t - t1[k]) * V;
    return s <= 2 * HALF ? -HALF + s : HALF - (s - 2 * HALF);
  };
  const p2 = (k: number, t: number) => -HALF + (t - t2[k]) * V;
  const meetX = (k: number) => HALF - 2 * (t2[k] - t1[k]) * (V / 4);
  const meetT = (k: number) => (4 * HALF) / V / 2 + (t1[k] + t2[k]) / 2;
  return {
    controls: '<strong>SPACE</strong> Beat the drum · <strong>A / D</strong> Along the thread · <strong>W / S</strong> Your other thread',
    start: [drumX + 0.5, rows[0]],
    walk: '',
    move: lineMove(kit, rows, HALF + 1),
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        const z = rows[k];
        if (!done[k] && kit.mine(k)) {
          if (tapped(input) && Math.abs(me.z - z) < 0.1 && me.x < drumX + 2) {
            if (t - t1[k] > (4 * HALF) / V + 0.4) {
              t1[k] = t;
              t2[k] = -99;
              judged[k] = -1;
              kit.audio.playPulse(180, 0.14, 'triangle');
            } else if (t2[k] < t1[k]) {
              t2[k] = t;
              kit.audio.playPulse(220, 0.14, 'triangle');
            }
          }
          // when they meet, the heights add: if that is at the bead, it lights
          if (t2[k] > t1[k] && judged[k] !== t1[k] && t >= meetT(k)) {
            judged[k] = t1[k];
            if (Math.abs(meetX(k) - bead[k]) < 0.75) {
              done[k] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
            } else kit.audio.playErrorThud();
          }
        }
        const live1 = t - t1[k] >= 0 && t - t1[k] <= (4 * HALF) / V;
        const live2 = t2[k] > t1[k] && t - t2[k] >= 0 && p2(k, t) <= HALF;
        pulses[k][0].visible = live1 && !done[k];
        pulses[k][1].visible = live2 && !done[k];
        if (live1) pulses[k][0].position.set(p1(k, t), 0.6 + 0.5, z);
        if (live2) pulses[k][1].position.set(p2(k, t), 0.6 + 0.5, z);
        const flashing = t2[k] > t1[k] && Math.abs(t - meetT(k)) < 0.35;
        meetFlash[k].visible = flashing || done[k];
        if (flashing || done[k]) meetFlash[k].position.x = done[k] ? bead[k] : meetX(k);
        setColour(pulses[k][0], kit.colour(k));
        setColour(pulses[k][1], kit.colour(k));
        setColour(beads[k], done[k] ? GREEN : GOLD);
      }
      return done.every(Boolean);
    },
    prompt: () => 'SPACE at your drum sends a pulse · send a second so they meet at the gold bead',
    metric: () => `MET ${done.filter(Boolean).length}/3`,
    part: () => `send waves down ${kit.your()} thread`,
    bot(rank, me, t) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot: [number, number] = [drumX + 0.5, rows[k]];
        if (!near(me, spot[0], spot[1], 0.6)) return { to: spot };
        const fresh = t - t1[k] > (4 * HALF) / V + 0.4;
        if (fresh) return { to: spot, tap: 'Space' };
        const wantDt = (HALF - bead[k]) / 2;
        if (t2[k] < t1[k] && t - t1[k] >= wantDt) return { to: spot, tap: 'Space' };
        return { to: spot };
      }
      return null;
    },
  };
};

/**
 * A line that closes into a ring. Worms can’t pass each other and the short way is walled
 * off: everyone goes the long way round, the leader first.
 */
const ringLine: PuzzleFactory = (kit) => {
  const R = 8;
  const TAU = Math.PI * 2;
  const GAP = 0.45;
  const WALL = 0.08;
  const startA = [0.6, 1.25, 1.9];
  const goalA = [TAU - 1.9, TAU - 1.25, TAU - 0.6];
  const a = partNumbers(kit, startA, 'a');
  const at = (ang: number): [number, number] => [Math.cos(ang) * R, Math.sin(ang) * R];
  const track = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 6, 96), new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.6 }));
  track.rotation.x = Math.PI / 2;
  track.position.y = 0.4;
  kit.group.add(track);
  const wall = box(kit.group, 0.4, 1.6, 1.4, 0x8a5a3a);
  wall.position.set(R, 0.8, 0);
  const worms = [0, 1, 2].map(() => orb(kit.group, 0.45, WHITE));
  const goals = goalA.map((g) => {
    const [x, z] = at(g);
    return ring(kit.group, x, z, 0.7, GOLD, 0.8, 0.08);
  });
  const home = (k: number) => Math.abs(a[k] - goalA[k]) < 0.1;
  // a worm may move only up to the next worm (either way round the ring, never through the wall)
  const limit = (k: number, want: number) => {
    let lo = WALL;
    let hi = TAU - WALL;
    for (let j = 0; j < 3; j++) {
      if (j === k) continue;
      if (a[j] > a[k]) hi = Math.min(hi, a[j] - GAP);
      else lo = Math.max(lo, a[j] + GAP);
    }
    return Math.max(lo, Math.min(hi, want));
  };
  return {
    controls: '<strong>A / D</strong> Back / forward round the ring · <strong>W / S</strong> Your other worm',
    start: at(startA[0]),
    walk: '',
    move(dt, input, me) {
      const mine = partsOf(kit.team().rank, 3, kit.team());
      if (mine.length === 0) return true;
      const myA = Math.atan2(me.z, me.x);
      const angDist = (x: number) => Math.abs(Math.atan2(Math.sin(x - myA), Math.cos(x - myA)));
      let cur = mine.reduce((b, k) => (angDist(a[k]) < angDist(a[b]) ? k : b), mine[0]);
      const i = mine.indexOf(cur);
      if (tapped(input, 'KeyW') || tapped(input, 'ArrowUp')) cur = mine[(i + 1) % mine.length];
      if (tapped(input, 'KeyS') || tapped(input, 'ArrowDown')) cur = mine[(i - 1 + mine.length) % mine.length];
      const [sx] = stick(input);
      if (sx !== 0) a[cur] = limit(cur, a[cur] + (sx * 6 * dt) / R);
      const [x, z] = at(a[cur]);
      me.x = x;
      me.z = z;
      return true;
    },
    update(_dt, t, _input, _me) {
      for (let k = 0; k < 3; k++) {
        const [x, z] = at(a[k]);
        worms[k].position.set(x, 0.6 + Math.sin(t * 6 + k) * 0.08, z);
        setColour(worms[k], home(k) ? GREEN : kit.colour(k));
        setColour(goals[k], home(k) ? GREEN : kit.colour(k));
      }
      return [0, 1, 2].every(home);
    },
    prompt: () => 'D moves forward round the ring · the wall blocks the short way · the worm in front leads',
    metric: () => `HOME ${[0, 1, 2].filter(home).length}/3`,
    part: () => `bring ${kit.your()} worm round`,
    bot(rank) {
      // the worm furthest round goes first; the others follow
      const mine = partsOf(rank, 3, kit.team()).filter((k) => !home(k)).sort((x, y) => a[y] - a[x]);
      for (const k of mine) {
        const before = a[k];
        if (limit(k, a[k] + 0.05) <= before + 1e-6 && a[k] < goalA[k]) continue; // blocked: wait for the one in front
        const key = a[k] < goalA[k] ? 'KeyD' : 'KeyA';
        return { to: at(a[k]), keys: [key] };
      }
      return null;
    },
  };
};

/** The Doppler effect: keep pace with the singing bead so its note stays true. */
const doppler: PuzzleFactory = (kit) => {
  const HALF = 9;
  const rows = [-5, 0, 5];
  const speed = [0.45, 0.6, 0.75].map((s) => s + kit.rand() * 0.1);
  const offset = [0, 1, 2].map(() => kit.rand() * Math.PI * 2);
  const fill = partNumbers(kit, [0, 0, 0], 'f');
  const done = doneFlags(kit);
  const singerX = (k: number, t: number) => 6.5 * Math.sin(t * speed[k] + offset[k]);
  const singerV = (k: number, t: number) => 6.5 * speed[k] * Math.cos(t * speed[k] + offset[k]);
  const singers = rows.map(() => orb(kit.group, 0.45, WHITE));
  const halos = rows.map((z) => ring(kit.group, 0, z, 1.0, WHITE, 0.7, 0.08));
  rows.forEach((z) => {
    const line = beam(kit.group, WHITE, 0.5, 0.04);
    aimBeam(line, -HALF, 0.5, z, HALF, 0.5, z);
  });
  let prevX = NaN;
  let tNow = 0;
  const BLUE = 0x5aa9ff;
  const REDDISH = 0xff6b5a;
  let shift = 0;
  return {
    controls: '<strong>A / D</strong> Along the thread · <strong>W / S</strong> Your other thread',
    walk: '',
    move: lineMove(kit, rows, HALF),
    update(dt, t, _input, me) {
      tNow = t;
      const vMe = Number.isNaN(prevX) ? 0 : (me.x - prevX) / dt;
      prevX = me.x;
      for (let k = 0; k < 3; k++) {
        const sx = singerX(k, t);
        singers[k].position.set(sx, 0.9, rows[k]);
        halos[k].position.x = sx;
        halos[k].scale.setScalar(0.4 + 0.6 * (done[k] ? 1 : fill[k]));
        let colour = kit.colour(k);
        if (kit.mine(k) && Math.abs(me.z - rows[k]) < 0.1 && !done[k]) {
          // closing in: the note rises (blue); falling behind: it drops (red)
          const gap = sx - me.x;
          const closing = -(singerV(k, t) - vMe) * Math.sign(gap || 1);
          shift = closing;
          const close = Math.abs(gap) < 2.6;
          const steady = Math.abs(singerV(k, t) - vMe) < 1.0;
          fill[k] = close && steady ? Math.min(1, fill[k] + dt / 3) : Math.max(0, fill[k] - dt / 2);
          colour = !close ? kit.colour(k) : steady ? WHITE : closing > 0 ? BLUE : REDDISH;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        setColour(singers[k], done[k] ? GREEN : colour);
        setColour(halos[k], done[k] ? GREEN : kit.colour(k));
      }
      return done.every(Boolean);
    },
    prompt: () => (Math.abs(shift) < 1 ? 'Walk beside the singer · keep its light white' : shift > 0 ? 'Its note is rising (blue): you are closing in' : 'Its note is falling (red): you are falling behind'),
    metric: () => `IN STEP ${done.filter(Boolean).length}/3`,
    part: () => `keep pace with ${kit.your()} singer`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        return { to: [singerX(k, tNow) - 1.2, rows[k]] };
      }
      return null;
    },
  };
};

export const D1: Record<string, PuzzleFactory> = { lineBeads, bumpBeads, relay, superpose, ringLine, doppler };
