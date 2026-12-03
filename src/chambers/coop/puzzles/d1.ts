import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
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

/** Ping (SPACE) and hidden stones flash as the echo passes; dig them where they flashed. */
const sonar: PuzzleFactory = (kit) => {
  const n = 6;
  const pos: [number, number][] = [];
  for (let i = 0; i < n; i++) pos.push(polar(3 + kit.rand() * 8.5, kit.rand() * Math.PI * 2));
  const dug: boolean[] = new Array(n).fill(false);
  const flash = new Array(n).fill(0);
  kit.field('dug', 'max', () => dug.slice(), (v) => bools(v, dug, true));
  const stones = pos.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), glowMat(WHITE));
    m.position.set(x, 0.4, z);
    kit.group.add(m);
    return m;
  });
  const wave = ring(kit.group, 0, 0, 1, WHITE, 0.7, 0.06);
  let pingR = -1;
  const pingAt = new THREE.Vector2();
  return {
    controls: '<strong>SPACE</strong> Ping / dig',
    update(dt, _t, input, me) {
      if (tapped(input)) {
        const here = pos.findIndex(([x, z], i) => !dug[i] && flash[i] > 0 && kit.mine(i % 3) && near(me, x, z, 1.1));
        if (here >= 0) {
          dug[here] = true;
          kit.audio.playPulse(700, 0.14, 'sine');
        } else {
          pingR = 0;
          pingAt.set(me.x, me.z);
          kit.audio.playPulse(1200, 0.08, 'sine');
        }
      }
      if (pingR >= 0) {
        pingR += dt * 12;
        for (let i = 0; i < n; i++) {
          const d = Math.hypot(pos[i][0] - pingAt.x, pos[i][1] - pingAt.y);
          if (Math.abs(d - pingR) < 0.8) flash[i] = 2;
        }
        if (pingR > 26) pingR = -1;
      }
      wave.visible = pingR >= 0;
      if (pingR >= 0) {
        wave.position.set(pingAt.x, 0.05, pingAt.y);
        wave.scale.setScalar(Math.max(0.01, pingR));
      }
      for (let i = 0; i < n; i++) {
        flash[i] = Math.max(0, flash[i] - dt);
        stones[i].visible = dug[i] || flash[i] > 0;
        setColour(stones[i], dug[i] ? GREEN : kit.colour(i % 3), dug[i] ? 1 : Math.min(1, flash[i]));
        stones[i].position.y = dug[i] ? 1 : 0.4;
      }
      return dug.every(Boolean);
    },
    prompt: () => 'SPACE pings · stand where your colour flashed and press SPACE to dig',
    metric: () => `DUG ${dug.filter(Boolean).length}/${n}`,
    part: () => `find and dig ${kit.your()} stones`,
    bot(rank, me) {
      for (let i = 0; i < n; i++) {
        if (dug[i] || kit.owner(i % 3) !== rank) continue;
        if (!near(me, pos[i][0], pos[i][1], 0.6)) return { to: pos[i] };
        return { to: pos[i], tap: 'Space' }; // pings first (it flashes), then digs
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

const holdKnots: PuzzleFactory = (kit) => {
  const lit = [false, false, false];
  const until = [0, 0, 0];
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(7, (k / 3) * Math.PI * 2 - Math.PI / 2 + 1.6));
  const tops = pos.map(([x, z]) => pad(kit.group, x, z, 1.15, WHITE, 0.35));
  for (let k = 0; k < 3; k++) kit.field(`p${k}`, 'any', () => lit[k], (v) => (lit[k] = v === true));
  let elapsed = 0;
  return {
    update(dt, _t, _input, me) {
      elapsed += dt;
      const size = kit.team().size;
      const hold = size >= 3 ? 3.5 : size === 2 ? 6.5 : 8.5;
      for (let k = 0; k < 3; k++) {
        if (kit.mine(k)) {
          if (near(me, pos[k][0], pos[k][1], 1.2)) {
            if (!lit[k]) kit.audio.playPulse(392 + k * 98, 0.12, 'triangle');
            until[k] = elapsed + hold;
            lit[k] = true;
          } else if (lit[k] && elapsed > until[k]) lit[k] = false;
        }
        setColour(tops[k], kit.colour(k), lit[k] ? 1 : 0.3);
        tops[k].position.y = lit[k] ? 0.3 : 0.23;
      }
      return lit[0] && lit[1] && lit[2];
    },
    prompt: () => `Stand on your knot · ${lit.filter(Boolean).length} of 3 lit`,
    metric: () => `KNOTS ${lit.filter(Boolean).length}/3`,
    part: () => `light ${kit.your()} knot`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!lit[k]) return { to: pos[k] };
      const mine = partsOf(rank, 3, kit.team());
      return mine.length ? { to: pos[mine[mine.length - 1]] } : null;
    },
  };
};

const sonarHorns: PuzzleFactory = (kit) => {
  const steps = 8;
  const dial = [0, 0, 0];
  const target = [0, 0, 0];
  const pos: [number, number][] = [];
  const horns: THREE.Mesh[] = [];
  const beams: THREE.Mesh[] = [];
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.9, 0),
    new THREE.MeshStandardMaterial({ color: 0xaee9ff, emissive: 0x3aa0ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 })
  );
  crystal.position.y = 1.4;
  kit.group.add(crystal);
  for (let k = 0; k < 3; k++) {
    const p = polar(8, (k / 3) * Math.PI * 2 + 0.7);
    pos.push(p);
    const toCentre = Math.atan2(-p[1], -p[0]);
    target[k] = ((Math.round((toCentre / (Math.PI * 2)) * steps) % steps) + steps) % steps;
    dial[k] = (target[k] + 2 + Math.floor(kit.rand() * (steps - 3))) % steps;
    pillar(kit.group, p[0], p[1], 1.2);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9a55a, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    horn.position.set(p[0], 1.5, p[1]);
    kit.group.add(horn);
    horns.push(horn);
    beams.push(beam(kit.group, WHITE, 0.8, 0.07));
    kit.field(`d${k}`, 'any', () => dial[k], (v) => (dial[k] = ((Math.round(num(v)) % steps) + steps) % steps));
  }
  const aligned = (k: number) => dial[k] === target[k];
  return {
    update(_dt, t, input, me) {
      crystal.rotation.y = t * 0.8;
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (!kit.mine(k) || !near(me, pos[k][0], pos[k][1], 2.2)) continue;
          dial[k] = (dial[k] + 1) % steps;
          kit.audio.playPulse(aligned(k) ? 880 : 330, 0.1, 'triangle');
          break;
        }
      }
      let all = 0;
      for (let k = 0; k < 3; k++) {
        const a = (dial[k] / steps) * Math.PI * 2;
        const [x, z] = pos[k];
        horns[k].rotation.set(0, 0, 0);
        horns[k].rotation.z = Math.PI / 2;
        horns[k].rotation.y = -a;
        aimBeam(beams[k], x, 1.4, z, x + Math.cos(a) * 8, 1.4, z + Math.sin(a) * 8);
        if (aligned(k)) all += 1;
        setColour(beams[k], aligned(k) ? GREEN : kit.colour(k), 0.85);
      }
      (crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + all * 0.8;
      return all === 3;
    },
    prompt: () => `Turn your horn (SPACE beside it) until its sound hits the crystal · ${[0, 1, 2].filter(aligned).length}/3`,
    metric: () => `BEAMS ${[0, 1, 2].filter(aligned).length}/3`,
    part: () => `aim ${kit.your()} horn`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (aligned(k)) continue;
        return near(me, pos[k][0], pos[k][1], 1.5) ? { to: pos[k], tap: 'Space' } : { to: pos[k] };
      }
      return null;
    },
  };
};

export const D1: Record<string, PuzzleFactory> = { lineBeads, sonar, bumpBeads, relay, holdKnots, sonarHorns };
