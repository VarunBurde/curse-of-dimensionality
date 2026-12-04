import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import {
  ARENA_R,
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
  wrap,
  DIM,
  GOLD,
  GREEN,
  RED,
  WHITE,
} from './kit';
import { goTap, partNumbers, qe } from './kit';

// ─────────────────────────── 5D · time ───────────────────────────

/** Each clock runs at its own speed: stop yours with its hand straight up. */
const noonClocks: PuzzleFactory = (kit) => {
  const speed = [0, 1, 2].map(() => 1.4 + kit.rand() * 1.2);
  const phase = [0, 1, 2].map(() => kit.rand() * Math.PI * 2);
  const stopped = [false, false, false];
  kit.field('stop', 'max', () => stopped.slice(), (v) => bools(v, stopped, true));
  const pos: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 6.5, -2]);
  const hands = pos.map(([x, z]) => {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.15, 36), mat(0xf2e6c9));
    face.rotation.x = Math.PI / 2;
    face.position.set(x, 3, z);
    kit.group.add(face);
    const noon = orb(kit.group, 0.14, RED);
    noon.position.set(x, 4.45, z + 0.12);
    const h = box(kit.group, 0.14, 1.4, 0.05, 0x222222);
    return h;
  });
  const standAt: [number, number][] = pos.map(([x, z]) => [x, z + 2.5]);
  const pads = standAt.map(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.5));
  const angle = (k: number, t: number) => wrap(phase[k] + speed[k] * t, Math.PI * 2); // 0 = straight up
  const upness = (a: number) => Math.min(a, Math.PI * 2 - a);
  let tNow = 0;
  return {
    update(_dt, t, input, me) {
      tNow = t;
      for (let k = 0; k < 3; k++) {
        const a = stopped[k] ? 0 : angle(k, t);
        const [x, z] = pos[k];
        hands[k].position.set(x + Math.sin(a) * 0.65, 3 + Math.cos(a) * 0.65, z + 0.12);
        hands[k].rotation.z = -a;
        setColour(pads[k], stopped[k] ? GREEN : kit.colour(k), 0.6);
        if (!stopped[k] && kit.mine(k) && tapped(input) && near(me, standAt[k][0], standAt[k][1], 1.3)) {
          if (upness(angle(k, t)) < 0.22) {
            stopped[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          } else kit.audio.playErrorThud();
        }
      }
      return stopped.every(Boolean);
    },
    prompt: () => 'Stand at your clock and press SPACE when its hand points straight up',
    metric: () => `STOPPED ${stopped.filter(Boolean).length}/3`,
    part: () => `stop ${kit.your()} clock at noon`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (stopped[k]) continue;
        if (!near(me, standAt[k][0], standAt[k][1], 0.6)) return { to: standAt[k] };
        return upness(angle(k, tNow)) < 0.1 ? { to: standAt[k], tap: 'Space' } : { to: standAt[k] };
      }
      return null;
    },
  };
};

/** Walk along yesterday's trail without stepping off it. */
const footprints: PuzzleFactory = (kit) => {
  const trails: [number, number][][] = [];
  for (let k = 0; k < 3; k++) {
    const pts: [number, number][] = [];
    const base = (k / 3) * Math.PI * 2;
    for (let i = 0; i <= 14; i++) {
      const s = i / 14;
      const r = 2 + s * 9;
      const a = base + s * 2.2 + Math.sin(s * 9 + k) * 0.35;
      pts.push(polar(r, a));
    }
    trails.push(pts);
  }
  const progress = [0, 0, 0];
  const done = [false, false, false];
  for (let k = 0; k < 3; k++) kit.field(`p${k}`, 'any', () => progress[k], (v) => (progress[k] = num(v)));
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const prints = trails.map((pts) =>
    pts.map(([x, z]) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), glowMat(WHITE, 0.4));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.05, z);
      kit.group.add(m);
      return m;
    })
  );
  return {
    update(_dt, t, _input, me) {
      for (let k = 0; k < 3; k++) {
        const pts = trails[k];
        if (!done[k] && kit.mine(k)) {
          const p = progress[k];
          if (p === 0) {
            if (near(me, pts[0][0], pts[0][1], 0.8)) progress[k] = 1;
          } else {
            // on the next print: advance; on the last one, or an earlier one: fine; anywhere else: off the trail
            const nextI = Math.min(p, pts.length - 1);
            const onNext = near(me, pts[nextI][0], pts[nextI][1], 0.8);
            const onTrail = pts.slice(Math.max(0, p - 2), p + 1).some(([x, z]) => near(me, x, z, 1.25));
            if (onNext) {
              progress[k] = p + 1;
              kit.audio.playPulse(300 + p * 30, 0.05, 'sine');
              if (progress[k] >= pts.length) done[k] = true;
            } else if (!onTrail) {
              progress[k] = 0;
              kit.audio.playErrorThud();
            }
          }
        }
        prints[k].forEach((m, i) => setColour(m, done[k] || i < progress[k] ? GREEN : kit.colour(k), done[k] || i < progress[k] ? 0.9 : 0.25 + 0.2 * Math.sin(t * 3 - i * 0.5)));
      }
      return done.every(Boolean);
    },
    prompt: () => 'Start at the inner end of your trail and follow the prints out, without stepping off',
    metric: () => `TRAILS ${done.filter(Boolean).length}/3`,
    part: () => `follow ${kit.your()} trail`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        return { to: trails[k][Math.min(progress[k], trails[k].length - 1)] };
      }
      return null;
    },
  };
};

/** Cross the crumbling bridge to your lamp; hold SPACE to slow time and pass between the stones. */
const fallingBridge: PuzzleFactory = (kit) => {
  const Z0 = 11;
  const Z1 = -10;
  const lanes = [-4, 0, 4];
  const lit = [false, false, false];
  kit.field('lit', 'max', () => lit.slice(), (v) => bools(v, lit, true));
  const deck = box(kit.group, 12, 0.2, Z0 - Z1 + 2, 0x6b5a3a);
  deck.position.set(0, 0.05, (Z0 + Z1) / 2);
  const lamps = lanes.map((x) => {
    pillar(kit.group, x, Z1, 1.4, DIM, 0.15);
    const l = orb(kit.group, 0.35, WHITE);
    l.position.set(x, 1.7, Z1);
    return l;
  });
  // stones fall in rows across the bridge, on a cycle; slowing time slows them for you
  const ROWS = [-5, 0, 5];
  const stones = ROWS.map(() => orb(kit.group, 0.7, 0x8a8f96));
  const shadows = ROWS.map(() => ring(kit.group, 0, 0, 1.2, 0x000000, 0.6, 0.6));
  let localT = 0;
  let stun = 0;
  const stoneY = (r: number) => {
    const p = wrap(localT * 0.8 + r * 0.37, 1);
    return 10 * (1 - p);
  };
  const stoneX = (r: number) => Math.sin(localT * 0.5 + r * 2) * 5;
  return {
    controls: '<strong>HOLD SPACE</strong> Slow time',
    start: [0, Z0],
    move(dt, input, me) {
      if (stun > 0) {
        stun -= dt;
        return true;
      }
      const [sx, sz] = stick(input);
      const len = Math.hypot(sx, sz) || 1;
      me.x = clamp(me.x + (sx / len) * 6 * dt, -6, 6);
      me.z = clamp(me.z + (sz / len) * 6 * dt, Z1 - 0.5, Z0 + 0.5);
      return true;
    },
    update(dt, _t, input, me) {
      localT += dt * (held(input) ? 0.25 : 1);
      for (let r = 0; r < ROWS.length; r++) {
        const y = stoneY(r);
        const x = stoneX(r);
        stones[r].position.set(x, y + 0.7, ROWS[r]);
        shadows[r].position.set(x, 0.12, ROWS[r]);
        shadows[r].scale.setScalar(0.4 + (10 - y) / 12);
        if (y < 1 && stun <= 0 && near(me, x, ROWS[r], 1.3)) {
          me.z = Z0;
          stun = 0.8;
          kit.audio.playErrorThud();
        }
      }
      for (let k = 0; k < 3; k++) {
        if (!lit[k] && kit.mine(k) && near(me, lanes[k], Z1, 1.3)) {
          lit[k] = true;
          me.z = Z0; // back to the start for the next one
          kit.audio.playPulse(760, 0.14, 'sine');
        }
        setColour(lamps[k], lit[k] ? kit.colour(k) : DIM);
      }
      return lit.every(Boolean);
    },
    prompt: () => 'Cross to your lamp at the far end · hold SPACE to slow the falling stones',
    metric: () => `LAMPS ${lit.filter(Boolean).length}/3`,
    part: () => `cross to ${kit.your()} lamp`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!lit[k]) return { to: [lanes[k], Z1], keys: ['Space'] };
      return null;
    },
  };
};

/** Walk up the river of time against its current; logs push you back. */
const upstream: PuzzleFactory = (kit) => {
  const X = 4;
  const lit = [false, false, false];
  kit.field('lit', 'max', () => lit.slice(), (v) => bools(v, lit, true));
  const water = box(kit.group, X * 2, 0.06, 24, 0x2a6cff);
  (water.material as THREE.MeshStandardMaterial).transparent = true;
  (water.material as THREE.MeshStandardMaterial).opacity = 0.6;
  water.position.set(0, 0.04, 0);
  const lampX = [-2.5, 0, 2.5];
  const lamps = lampX.map((x) => {
    const l = orb(kit.group, 0.35, WHITE);
    l.position.set(x, 1, -11.5);
    return l;
  });
  const LOGS = [-6, -1, 4];
  const logs = LOGS.map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3, 10), mat(0x7a5232));
    m.rotation.z = Math.PI / 2;
    kit.group.add(m);
    return m;
  });
  let tNow = 0;
  const logX = (i: number, t: number) => Math.sin(t * (0.9 + i * 0.25) + i * 2) * (X - 1);
  return {
    start: [0, 11],
    move(dt, input, me) {
      const [sx, sz] = stick(input);
      const len = Math.hypot(sx, sz) || 1;
      me.x = clamp(me.x + (sx / len) * 7 * dt, -X + 0.4, X - 0.4);
      me.z = clamp(me.z + (sz / len) * 7 * dt + 4.2 * dt, -11.8, 11.5); // the current pulls you back
      return true;
    },
    update(_dt, t, _input, me) {
      tNow = t;
      LOGS.forEach((z, i) => {
        const x = logX(i, t);
        logs[i].position.set(x, 0.3, z);
        if (Math.abs(me.z - z) < 0.6 && Math.abs(me.x - x) < 1.8) {
          me.z = Math.min(11.5, me.z + 4);
          kit.audio.playErrorThud();
        }
      });
      for (let k = 0; k < 3; k++) {
        if (!lit[k] && kit.mine(k) && near(me, lampX[k], -11.5, 1)) {
          lit[k] = true;
          me.z = 11;
          kit.audio.playPulse(760, 0.14, 'sine');
        }
        setColour(lamps[k], lit[k] ? kit.colour(k) : DIM);
      }
      return lit.every(Boolean);
    },
    prompt: () => 'Walk up the river (W) to your lamp at the spring · dodge the logs',
    metric: () => `LAMPS ${lit.filter(Boolean).length}/3`,
    part: () => `reach ${kit.your()} lamp`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (lit[k]) continue;
        // walk up, waiting below a log until it swings away
        const keys = ['KeyW'];
        const ahead = LOGS.findIndex((z) => me.z - z > 0 && me.z - z < 1.6);
        if (ahead >= 0 && Math.abs(logX(ahead, tNow + 0.25) - me.x) < 2.3) return { keys: [] };
        if (me.x < lampX[k] - 0.3) keys.push('KeyD');
        if (me.x > lampX[k] + 0.3) keys.push('KeyA');
        return { keys };
      }
      return null;
    },
  };
};

// ─────────────────────────── 6D · branches ───────────────────────────

/** Logic gates: set the switches so the lamp lights. Square = AND, round = OR, triangle = NOT. */
const forkGates: PuzzleFactory = (kit) => {
  const sw = [false, false, false];
  for (let k = 0; k < 3; k++) kit.field(`s${k}`, 'any', () => sw[k], (v) => (sw[k] = v === true));
  // lamp = AND( OR(a, b), NOT(c), NOT(AND(a, b)) ): exactly one of a, b, and not c
  const variant = Math.floor(kit.rand() * 2);
  const a = () => (variant ? sw[1] : sw[0]);
  const b = () => (variant ? sw[0] : sw[1]);
  const g1 = () => a() || b();
  const g2 = () => !sw[2];
  const g3 = () => !(a() && b());
  const lamp = () => g1() && g2() && g3();
  // start: everything off is wrong (OR is false); make it look tempting by turning c on
  sw[2] = true;
  const swPos: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 5, 9]);
  const swMeshes = swPos.map(([x, z]) => {
    const p = pad(kit.group, x, z, 1, WHITE, 0.6);
    return p;
  });
  const orGate = new THREE.Mesh(new THREE.SphereGeometry(0.8, 18, 12), glowMat(WHITE));
  orGate.position.set(-2.5, 1, 3);
  const notGate = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 3), glowMat(WHITE));
  notGate.position.set(5, 1, 3);
  const nandA = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), glowMat(WHITE));
  nandA.position.set(-2.5, 1, -1);
  const nandNot = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1, 3), glowMat(WHITE));
  nandNot.position.set(-2.5, 1, -3.2);
  const andAll = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), glowMat(WHITE));
  andAll.position.set(0, 1, -6.5);
  const lampM = orb(kit.group, 0.8, DIM);
  lampM.position.set(0, 2.8, -10);
  kit.group.add(orGate, notGate, nandA, nandNot, andAll);
  const wires: [THREE.Mesh, () => boolean, number[]][] = [];
  const wire = (from: [number, number], to: [number, number], val: () => boolean) => {
    const m = beam(kit.group, WHITE, 0.9, 0.06);
    aimBeam(m, from[0], 0.6, from[1], to[0], 0.6, to[1]);
    wires.push([m, val, []]);
  };
  const aPos = variant ? swPos[1] : swPos[0];
  const bPos = variant ? swPos[0] : swPos[1];
  wire(aPos, [-2.5, 3], a);
  wire(bPos, [-2.5, 3], b);
  wire(aPos, [-2.5, -1], a);
  wire(bPos, [-2.5, -1], b);
  wire(swPos[2], [5, 3], () => sw[2]);
  wire([-2.5, 3], [0, -6.5], g1);
  wire([-2.5, -3.2], [0, -6.5], g3);
  wire([5, 3], [0, -6.5], g2);
  wire([0, -6.5], [0, -10], lamp);
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, swPos[k][0], swPos[k][1], 1.3)) {
            sw[k] = !sw[k];
            kit.audio.playPulse(sw[k] ? 660 : 330, 0.08, 'square');
          }
        }
      }
      swMeshes.forEach((m, k) => {
        setColour(m, kit.colour(k), sw[k] ? 1 : 0.25);
        m.position.y = sw[k] ? 0.35 : 0.23;
      });
      for (const [m, val] of wires) setColour(m, val() ? GOLD : DIM, 0.9);
      setColour(orGate, g1() ? GOLD : DIM);
      setColour(notGate, g2() ? GOLD : DIM);
      setColour(nandA, a() && b() ? GOLD : DIM);
      setColour(nandNot, g3() ? GOLD : DIM);
      setColour(andAll, lamp() ? GOLD : DIM);
      setColour(lampM, lamp() ? GREEN : DIM);
      return lamp();
    },
    prompt: () => 'SPACE at your switch · square needs both, round needs one, triangle turns it round · light the lamp',
    metric: () => `SWITCHES ${sw.map((s) => (s ? 'ON' : 'off')).join(' · ')}`,
    part: () => `work ${kit.your()} switch`,
    bot(rank, me) {
      const want = [variant ? false : true, variant ? true : false, false];
      for (const k of partsOf(rank, 3, kit.team())) {
        if (sw[k] === want[k]) continue;
        return near(me, swPos[k][0], swPos[k][1], 0.8) ? { to: swPos[k], tap: 'Space' } : { to: swPos[k] };
      }
      return null;
    },
  };
};

/** Fill the dashed gaps in the line of dominoes, then flick the first. */
const dominoes: PuzzleFactory = (kit) => {
  const N = 16;
  const spots: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    const a = -Math.PI * 0.85 + s * Math.PI * 1.7;
    const [x, z] = polar(5 + s * 4, a);
    const [nx, nz] = polar(5 + (s + 0.01) * 4, a + 0.02);
    spots.push([x, z, Math.atan2(nx - x, nz - z)]);
  }
  // six gaps, never side by side: one in each pair of slots from 2 on (seeded which of the pair)
  const gaps: number[] = [];
  for (let j = 0; j < 6; j++) gaps.push(2 + j * 2 + (j < 5 && kit.rand() < 0.5 ? 0 : 0));
  for (let j = 0; j < 6; j++) if (kit.rand() < 0.5 && gaps[j] + 1 < N && !gaps.includes(gaps[j] + 2)) gaps[j] += 1;
  const placed = new Array(gaps.length).fill(false);
  kit.field('placed', 'max', () => placed.slice(), (v) => bools(v, placed, true));
  let flicked = false;
  kit.field('flick', 'max', () => flicked, (v) => (flicked = flicked || v === true));
  const meshes = spots.map(([x, z, a]) => {
    const m = box(kit.group, 0.9, 1.6, 0.25, 0xf2e6c9);
    m.position.set(x, 0.8, z);
    m.rotation.y = a;
    return m;
  });
  const dashes = gaps.map((g) => ring(kit.group, spots[g][0], spots[g][1], 0.7, WHITE, 0.8, 0.06));
  let fall = 0;
  const owner = (gi: number) => gi % 3;
  return {
    update(dt, _t, input, me) {
      if (tapped(input)) {
        const gi = gaps.findIndex((g, j) => !placed[j] && kit.mine(owner(j)) && near(me, spots[g][0], spots[g][1], 1));
        if (gi >= 0) {
          placed[gi] = true;
          kit.audio.playPulse(500, 0.08, 'triangle');
        } else if (placed.every(Boolean) && kit.mine(0) && near(me, spots[0][0], spots[0][1], 1.2)) {
          flicked = true;
        }
      }
      if (flicked) fall += dt * 6;
      for (let i = 0; i < N; i++) {
        const gi = gaps.indexOf(i);
        meshes[i].visible = gi < 0 || placed[gi];
        if (gi >= 0) setColour(meshes[i], kit.colour(owner(gi)));
        const tilt = Math.min(1, Math.max(0, fall - i));
        meshes[i].rotation.x = -tilt * 1.3;
        if (gi >= 0) dashes[gi].visible = !placed[gi];
      }
      return flicked && fall > N + 1;
    },
    prompt: () => (placed.every(Boolean) ? (flicked ? 'There they go…' : 'Flick the first domino (SPACE beside it)') : 'SPACE at a dashed gap of your colour sets a domino'),
    metric: () => `GAPS ${placed.filter(Boolean).length}/${gaps.length}`,
    part: () => (placed.every(Boolean) && kit.mine(0) ? 'flick the first domino' : `fill ${kit.your()} gaps`),
    bot(rank, me) {
      if (flicked) return null;
      for (let j = 0; j < gaps.length; j++) {
        if (placed[j] || kit.owner(owner(j)) !== rank) continue;
        const [x, z] = spots[gaps[j]];
        return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      if (placed.every(Boolean) && kit.owner(0) === rank) {
        const [x, z] = spots[0];
        return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      return null;
    },
  };
};

/** Point the signposts so the traveller's road ends at the temple. */
const signposts: PuzzleFactory = (kit) => {
  // a binary road: start → fork A → forks B (left) / C (right) → four ends
  const START: [number, number] = [0, 11];
  const A: [number, number] = [0, 4];
  const B: [number, number] = [-6, -2];
  const C: [number, number] = [6, -2];
  const ends: [number, number][] = [[-9, -9], [-3, -9], [3, -9], [9, -9]];
  const temple = Math.floor(kit.rand() * 4);
  const sign = [false, false, false]; // false = left
  for (let k = 0; k < 3; k++) kit.field(`s${k}`, 'any', () => sign[k], (v) => (sign[k] = v === true));
  let sends = 0;
  kit.field('go', 'any', () => sends, (v) => (sends = num(v)));
  const roads: [number, number][][] = [[START, A], [A, B], [A, C], [B, ends[0]], [B, ends[1]], [C, ends[2]], [C, ends[3]]];
  roads.forEach(([p, q]) => {
    const m = beam(kit.group, 0xc9b38a, 0.6, 0.25);
    aimBeam(m, p[0], 0.05, p[1], q[0], 0.05, q[1]);
  });
  ends.forEach(([x, z], i) => {
    const m = box(kit.group, 1.6, i === temple ? 3 : 1, 1.6, i === temple ? GOLD : DIM, i === temple);
    m.position.set(x, i === temple ? 1.5 : 0.5, z);
  });
  const forks = [A, B, C];
  const signAt: [number, number][] = forks.map(([x, z]) => [x + 1.6, z + 1]);
  const arrows = signAt.map(([x, z]) => {
    pillar(kit.group, x, z, 1.8, 0x7a5232, 0.1);
    const ar = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 3), glowMat(WHITE));
    ar.position.set(x, 1.9, z);
    ar.rotation.z = Math.PI / 2;
    kit.group.add(ar);
    return ar;
  });
  const bell = pad(kit.group, START[0] + 2.5, START[1], 0.9, GOLD, 0.7);
  const traveller = orb(kit.group, 0.45, 0xffffff);
  const route = (): [number, number][] => {
    const second = sign[0] ? C : B;
    const end = sign[0] ? (sign[2] ? ends[3] : ends[2]) : sign[1] ? ends[1] : ends[0];
    return [START, A, second, end];
  };
  const routeEnd = () => (sign[0] ? (sign[2] ? 3 : 2) : sign[1] ? 1 : 0);
  let seenSends = 0;
  let walkT = -1;
  let arrived = false;
  return {
    update(dt, _t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, signAt[k][0], signAt[k][1], 1.4)) {
            sign[k] = !sign[k];
            kit.audio.playPulse(420, 0.08, 'triangle');
          }
        }
        if (kit.mine(0) && near(me, START[0] + 2.5, START[1], 1.2) && walkT < 0) sends += 1;
      }
      if (sends !== seenSends) {
        seenSends = sends;
        walkT = 0;
        kit.audio.playPulse(523, 0.12, 'sine');
      }
      const r = route();
      if (walkT >= 0) {
        walkT += dt;
        const leg = Math.min(2.999, walkT / 1.2);
        const i = Math.floor(leg);
        const f = leg - i;
        traveller.position.set(r[i][0] + (r[i + 1][0] - r[i][0]) * f, 0.6, r[i][1] + (r[i + 1][1] - r[i][1]) * f);
        if (walkT > 3.6) {
          if (routeEnd() === temple) arrived = true;
          else kit.audio.playErrorThud();
          walkT = -1;
        }
      } else traveller.position.set(START[0], 0.6, START[1]);
      arrows.forEach((ar, k) => {
        ar.rotation.y = sign[k] ? Math.PI : 0;
        setColour(ar, kit.colour(k));
      });
      setColour(bell, GOLD, walkT >= 0 ? 0.3 : 0.8);
      return arrived;
    },
    prompt: () => (walkT >= 0 ? 'The traveller is walking…' : 'SPACE at your signpost turns it · ring the bell by the start to send the traveller'),
    metric: () => `ROAD ENDS AT ${'ABCD'[routeEnd()]}`,
    part: () => (kit.mine(0) ? 'turn your signs and ring the bell' : `turn ${kit.your()} signpost`),
    bot(rank, me) {
      if (walkT >= 0 || arrived) return null;
      const want = [temple >= 2, temple === 1, temple === 3];
      for (const k of partsOf(rank, 3, kit.team())) {
        // only the signs on the road matter
        const matters = k === 0 || (k === 1 && temple < 2) || (k === 2 && temple >= 2);
        if (!matters || sign[k] === want[k]) continue;
        return near(me, signAt[k][0], signAt[k][1], 0.6) ? { to: signAt[k], tap: 'Space' } : { to: signAt[k] };
      }
      if (routeEnd() === temple && kit.owner(0) === rank) {
        const b: [number, number] = [START[0] + 2.5, START[1]];
        return near(me, b[0], b[1], 0.5) ? { to: b, tap: 'Space' } : { to: b };
      }
      return null;
    },
  };
};

/**
 * 5D · the light cone. The floor is a map of space (across) and time (up the floor). Time
 * carries you forward on its own; you can move sideways, but never faster than light, so only
 * the stars inside your cone can be reached.
 */
const lightCone: PuzzleFactory = (kit) => {
  const C = 2.5;
  const TOP = -10;
  const BOTTOM = 10;
  const lanes = [-5, 0, 5];
  type Star = { x: number; z: number; reach: boolean };
  const stars: Star[][] = lanes.map((x0) => {
    const list: Star[] = [];
    const zs = [-6 + kit.rand() * 3, -2 + kit.rand() * 3, 1 + kit.rand() * 2];
    const good = Math.floor(kit.rand() * 3);
    zs.forEach((z, i) => {
      const room = BOTTOM - z; // how far sideways you can get by then
      const side = kit.rand() < 0.5 ? -1 : 1;
      let x = i === good ? x0 + side * room * (0.25 + kit.rand() * 0.4) : x0 + side * room * (1.3 + kit.rand() * 0.4);
      if (i !== good && Math.abs(x) > 10) x = x0 - side * room * 1.3; // other side, still outside
      list.push({ x: clamp(x, -10, 10), z, reach: i === good });
    });
    // anything clamped back inside the cone is reachable too
    for (const s of list) s.reach = Math.abs(s.x - x0) <= BOTTOM - s.z - 0.4;
    return list;
  });
  const done: boolean[] = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  let cur = -1;
  const starMeshes = stars.map((list) =>
    list.map((s) => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat(WHITE));
      m.position.set(s.x, 0.8, s.z);
      kit.group.add(m);
      return m;
    })
  );
  const coneL = beam(kit.group, 0xfff2b0, 0.8, 0.05);
  const coneR = beam(kit.group, 0xfff2b0, 0.8, 0.05);
  const nowLine = beam(kit.group, WHITE, 0.25, 0.03);
  for (let i = -2; i <= 2; i++) {
    const g = beam(kit.group, WHITE, 0.08, 0.02);
    aimBeam(g, i * 5, 0.05, BOTTOM, i * 5, 0.05, TOP);
  }
  const nextPart = (): number => {
    const mine = partsOf(kit.team().rank, 3, kit.team()).filter((k) => !done[k]);
    if (mine.length === 0) return partsOf(kit.team().rank, 3, kit.team())[0] ?? 0;
    return mine[(mine.indexOf(cur) + 1) % mine.length] ?? mine[0];
  };
  return {
    controls: '<strong>A / D</strong> Sideways (never faster than light)',
    start: [0, BOTTOM],
    move(dt, input, me) {
      if (cur < 0) {
        cur = nextPart();
        me.x = lanes[cur];
        me.z = BOTTOM;
      }
      const [sx] = stick(input);
      me.x = clamp(me.x + Math.sign(sx) * C * dt, -10, 10);
      me.z -= C * dt;
      if (me.z < TOP) {
        cur = nextPart();
        me.x = lanes[cur];
        me.z = BOTTOM;
      }
      return true;
    },
    update(_dt, t, _input, me) {
      for (let k = 0; k < 3; k++) {
        stars[k].forEach((s, i) => {
          const m = starMeshes[k][i];
          m.rotation.y = t * 1.5 + i;
          setColour(m, done[k] && s.reach ? GREEN : kit.colour(k));
          if (!done[k] && k === cur && kit.mine(k) && Math.abs(me.x - s.x) < 0.6 && Math.abs(me.z - s.z) < 0.6) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        });
      }
      const up = me.z - TOP;
      aimBeam(coneL, me.x, 0.1, me.z, me.x - up, 0.1, TOP);
      aimBeam(coneR, me.x, 0.1, me.z, me.x + up, 0.1, TOP);
      aimBeam(nowLine, -10, 0.06, me.z, 10, 0.06, me.z);
      return done.every(Boolean);
    },
    prompt: () => 'Time carries you up the floor · reach a star of your colour inside the two light lines',
    metric: () => `REACHED ${done.filter(Boolean).length}/3`,
    part: () => `reach ${kit.your()} star`,
    bot(rank, me) {
      if (cur < 0 || done[cur] || !partsOf(rank, 3, kit.team()).includes(cur)) return null;
      const s = stars[cur].find((x) => x.reach)!;
      if (Math.abs(me.x - s.x) < 0.1) return null;
      return { keys: [me.x < s.x ? 'KeyD' : 'KeyA'] };
    },
  };
};

/** 6D · eight worlds, and each yes-or-no question splits them in half. */
const twentyQ: PuzzleFactory = (kit) => {
  const seed = Math.floor(kit.rand() * 8);
  // (each part remembers the round it asked in: merging by "larger wins" never loses an answer)
  let round = 0;
  const askedIn = [-1, -1, -1];
  let solved = false;
  kit.field('round', 'max', () => round, (v) => (round = Math.max(round, num(v, round))));
  kit.field('asked', 'max', () => askedIn.slice(), (v) => {
    if (Array.isArray(v)) v.forEach((x, k) => k < 3 && typeof x === 'number' && (askedIn[k] = Math.max(askedIn[k], x)));
  });
  const isAsked = (k: number) => askedIn[k] === round;
  const askedMask = () => (isAsked(0) ? 1 : 0) | (isAsked(1) ? 2 : 0) | (isAsked(2) ? 4 : 0);
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  const hidden = () => (seed + round * 5) % 8;
  const WX = (i: number) => -7 + 2 * i;
  const WZ = -3;
  const Q: [number, number][] = [[-6, 6], [0, 6], [6, 6]];
  const worlds = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => pad(kit.group, WX(i), WZ, 0.8, WHITE, 0.35));
  const answers = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    [0, 1, 2].map((k) => {
      const m = orb(kit.group, 0.17, WHITE);
      m.position.set(WX(i) + (k - 1) * 0.45, 1.2, WZ);
      return m;
    })
  );
  const qpads = Q.map(([x, z]) => pad(kit.group, x, z, 1.0, WHITE, 0.5));
  return {
    controls: '<strong>SPACE</strong> Ask your question / choose a world',
    update(_dt, t, input, me) {
      if (!solved && tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, Q[k][0], Q[k][1], 1.3) && !isAsked(k)) {
            askedIn[k] = round;
            kit.audio.playPulse((hidden() >> k) & 1 ? 660 : 440, 0.1, 'sine');
          }
        }
        for (let i = 0; i < 8; i++) {
          if (!near(me, WX(i), WZ, 0.9)) continue;
          if (i === hidden()) {
            solved = true;
            kit.audio.playPulse(880, 0.16, 'sine');
          } else {
            round += 1;
            kit.toast('Not that world. The hidden world has moved: ask again.');
            kit.audio.playErrorThud();
          }
        }
      }
      // each answer lights, in its colour, every world that agrees with it
      const asked = askedMask();
      for (let i = 0; i < 8; i++) {
        let agree = 0;
        for (let k = 0; k < 3; k++) {
          const on = !!(asked & (1 << k)) && ((i >> k) & 1) === ((hidden() >> k) & 1);
          answers[i][k].visible = on;
          setColour(answers[i][k], kit.colour(k));
          if (on) agree++;
        }
        setColour(worlds[i], solved && i === hidden() ? GREEN : agree === 3 ? GOLD : WHITE, 0.2 + agree * 0.15);
      }
      qpads.forEach((q, k) => setColour(q, asked & (1 << k) ? DIM : kit.colour(k), 0.5 + 0.2 * Math.sin(t * 3)));
      return solved;
    },
    prompt: () => 'SPACE on your pad asks your question · then choose the world every answer agrees with',
    metric: () => `ASKED ${[0, 1, 2].filter(isAsked).length}/3`,
    part: () => `ask ${kit.your()} question`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) if (!isAsked(k)) return goTap(me, Q[k], 'Space');
      if (askedMask() === 7 && rank === 0) return goTap(me, [WX(hidden()), WZ], 'Space');
      return null;
    },
  };
};

/** 6D · the Galton board: every peg is a fork; many seeds draw the shape of all the choices. */
const galton: PuzzleFactory = (kit) => {
  const rowsZ = [-5, -2, 1];
  const S: [number, number][] = rowsZ.map((z) => [-8.5, z]);
  let want = [0, 0, 0];
  while (want.every((x) => x === 0)) want = [0, 1, 2].map(() => Math.floor(kit.rand() * 3) - 1);
  const tilt = partNumbers(kit, [0, 0, 0], 'tilt');
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  const dist = (ts: number[]) => {
    let d = [1];
    for (const tv of ts) {
      const p = 0.5 + 0.3 * tv;
      const nd = new Array(d.length + 1).fill(0);
      d.forEach((x, i) => {
        nd[i] += x * (1 - p);
        nd[i + 1] += x * p;
      });
      d = nd;
    }
    return d;
  };
  const goal = dist(want);
  const BIN = (i: number) => -3 + 2 * i;
  const bars = [0, 1, 2, 3].map(() => box(kit.group, 1.2, 1, 1.2, WHITE, true));
  const marks = goal.map((g, i) => {
    const m = box(kit.group, 1.6, 0.12, 1.6, GOLD, true);
    m.position.set(BIN(i), 0.2 + g * 7, 7);
    return m;
  });
  const pegs = rowsZ.map((z, k) =>
    [-1, 0, 1].map((dx) => {
      const p = box(kit.group, 0.9, 0.25, 0.25, WHITE, true);
      p.position.set(dx * 2.5 + k * 0.6 - 0.6, 0.6, z);
      return p;
    })
  );
  S.forEach(([x, z]) => pad(kit.group, x, z, 1.0));
  const seeds = Array.from({ length: 14 }, () => ({ m: orb(kit.group, 0.15, WHITE), t: Math.random() * 3, path: [0, 0, 0] }));
  return {
    controls: '<strong>Q / E</strong> Tilt your row’s pegs left / right',
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!solved && kit.mine(k) && near(me, S[k][0], S[k][1], 1.4)) {
          const d = qe(input);
          if (d !== 0) {
            tilt[k] = clamp(tilt[k] + d, -1, 1);
            kit.audio.playPulse(400 + tilt[k] * 80, 0.06, 'triangle');
          }
        }
        pegs[k].forEach((p) => {
          p.rotation.y = -tilt[k] * 0.5;
          setColour(p, kit.colour(k));
        });
      }
      const now = dist(tilt);
      now.forEach((p, i) => {
        const h = Math.max(0.05, p * 7);
        bars[i].scale.y = h;
        bars[i].position.set(BIN(i), h / 2, 7);
        setColour(bars[i], solved ? GREEN : WHITE, 0.6);
      });
      if (!solved && now.every((p, i) => Math.abs(p - goal[i]) < 1e-9)) {
        solved = true;
        kit.audio.playPulse(880, 0.16, 'sine');
      }
      marks.forEach((m) => setColour(m, solved ? GREEN : GOLD));
      // seeds fall row by row, each taking a branch at every row
      for (const s of seeds) {
        s.t += dt;
        if (s.t > 3) {
          s.t = 0;
          s.path = tilt.map((tv) => (Math.random() < 0.5 + 0.3 * tv ? 1 : 0));
        }
        const row = Math.min(3, Math.floor(s.t));
        let x = 0;
        for (let r = 0; r < row; r++) x += s.path[r] ? 1 : -1;
        const z = -7 + s.t * 4.5;
        s.m.position.set(x, 0.7, Math.min(6, z));
      }
      return solved;
    },
    prompt: () => 'Q / E tilts your row of pegs · make the pile match the gold marks',
    metric: () => `PILE ${dist(tilt).map((p) => Math.round(p * 100)).join(' · ')}`,
    part: () => `tilt ${kit.your()} row`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (tilt[k] === want[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        return { to: S[k], tap: tilt[k] < want[k] ? 'KeyE' : 'KeyQ' };
      }
      return null;
    },
  };
};

/** 6D · both ways at once: the light through every open slit adds up on the wall. */
const doubleSlit: PuzzleFactory = (kit) => {
  const SLIT = [-2.4, -0.6, 2.0];
  const PAIRS = [[0, 1], [1, 2], [0, 2]];
  const pair = PAIRS[Math.floor(kit.rand() * 3)];
  const want = [0, 1, 2].map((k) => pair.includes(k));
  const open: boolean[] = [true, true, true];
  for (let k = 0; k < 3; k++) kit.field(`o${k}`, 'any', () => open[k], (v) => (open[k] = v === true));
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  const WALL_Z = -1;
  const SCREEN_Z = -9;
  const S: [number, number][] = SLIT.map((s) => [s * 1.6, 2.5]);
  const N = 48;
  const ys = Array.from({ length: N }, (_, i) => -9 + (18 * i) / (N - 1));
  const K = 1.5;
  const intensity = (set: boolean[], y: number) => {
    let re = 0;
    let im = 0;
    set.forEach((o, j) => {
      if (!o) return;
      re += Math.cos(K * SLIT[j] * y * 0.35);
      im += Math.sin(K * SLIT[j] * y * 0.35);
    });
    return (re * re + im * im) / 9;
  };
  const bars = ys.map((y) => {
    const m = box(kit.group, 0.3, 1, 0.3, WHITE, true);
    m.position.set(y, 0.5, SCREEN_Z);
    return m;
  });
  const goalDots = ys.map((y) => {
    const m = orb(kit.group, 0.1, GOLD);
    m.position.set(y, 0.3 + intensity(want, y) * 5, SCREEN_Z + 0.4);
    return m;
  });
  const shutters = SLIT.map((s) => {
    const m = box(kit.group, 0.9, 2, 0.3, 0x3a4266);
    m.position.set(s * 1.6, 1, WALL_Z);
    return m;
  });
  // the wall, with gaps where the slits are
  for (let x = -10; x <= 10; x += 1) if (SLIT.every((s) => Math.abs(x - s * 1.6) > 0.7)) box(kit.group, 1, 2, 0.25, 0x262c48).position.set(x, 1, WALL_Z);
  const source = orb(kit.group, 0.5, 0xfff2b0);
  source.position.set(0, 1.2, 9);
  S.forEach(([x, z]) => pad(kit.group, x, z, 0.9));
  return {
    controls: '<strong>SPACE</strong> Open / close your slit',
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!solved && kit.mine(k) && tapped(input) && near(me, S[k][0], S[k][1], 1.2)) {
          open[k] = !open[k];
          kit.audio.playPulse(open[k] ? 520 : 300, 0.08, 'triangle');
        }
        shutters[k].visible = !open[k];
        setColour(shutters[k] as THREE.Mesh, kit.colour(k));
      }
      bars.forEach((b, i) => {
        const h = Math.max(0.04, intensity(open, ys[i]) * 5);
        b.scale.y = h;
        b.position.y = h / 2;
        setColour(b, solved ? GREEN : 0xfff2b0, 0.75);
      });
      if (!solved && open.every((o, k) => o === want[k])) {
        solved = true;
        kit.audio.playPulse(880, 0.16, 'sine');
      }
      source.scale.setScalar(1 + 0.1 * Math.sin(t * 6));
      goalDots.forEach((d) => setColour(d, solved ? GREEN : GOLD));
      return solved;
    },
    prompt: () => 'SPACE opens or closes your slit · match the gold pattern on the wall',
    metric: () => `OPEN ${open.map((o) => (o ? '▮' : '▯')).join(' ')}`,
    part: () => `work ${kit.your()} slit`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) if (open[k] !== want[k]) return goTap(me, S[k], 'Space');
      return null;
    },
  };
};

export const D5: Record<string, PuzzleFactory> = { noonClocks, footprints, lightCone, fallingBridge, upstream };
export const D6: Record<string, PuzzleFactory> = { twentyQ, forkGates, dominoes, signposts, galton, doubleSlit };
