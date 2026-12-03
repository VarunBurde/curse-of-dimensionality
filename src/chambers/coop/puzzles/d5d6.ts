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

/** Hold SPACE to fast-forward your mango tree; let go while the fruit is gold. */
const mangoTree: PuzzleFactory = (kit) => {
  const grow = [0, 0, 0];
  const done = [false, false, false];
  for (let k = 0; k < 3; k++) kit.field(`g${k}`, 'any', () => grow[k], (v) => (grow[k] = num(v)));
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(6.5, (k / 3) * Math.PI * 2 + 0.4));
  const trunks: THREE.Mesh[] = [];
  const crowns: THREE.Mesh[] = [];
  const fruit: THREE.Mesh[][] = [];
  pos.forEach(([x, z]) => {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 1, 8), mat(0x7a5232));
    const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), mat(0x3f8f4a));
    kit.group.add(tr, cr);
    trunks.push(tr);
    crowns.push(cr);
    fruit.push([0, 1, 2, 3].map(() => orb(kit.group, 0.2, GOLD)));
    void x;
    void z;
  });
  const RIPE = [1.0, 1.15];
  const wasHeld = [false, false, false];
  return {
    controls: '<strong>HOLD SPACE</strong> Fast-forward your tree',
    update(dt, _t, input, me) {
      for (let k = 0; k < 3; k++) {
        const [x, z] = pos[k];
        if (!done[k] && kit.mine(k)) {
          const holding = held(input) && near(me, x, z, 2.2);
          if (holding) {
            grow[k] += dt * 0.3;
            if (grow[k] > 1.35) {
              grow[k] = 0; // the fruit rotted and fell: from a seed again
              kit.audio.playErrorThud();
            }
          } else if (wasHeld[k] && grow[k] >= RIPE[0] && grow[k] <= RIPE[1]) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
          wasHeld[k] = holding;
        }
        const g = Math.min(1.35, grow[k]);
        const h = 0.3 + Math.min(1, g) * 3;
        trunks[k].scale.set(1, h, 1);
        trunks[k].position.set(x, h / 2, z);
        crowns[k].scale.setScalar(0.2 + Math.min(1, g) * 1.4);
        crowns[k].position.set(x, h + 0.5, z);
        const ripe = g >= RIPE[0] && g <= RIPE[1];
        fruit[k].forEach((f, i) => {
          f.visible = g > 0.7;
          const [fx, fz] = polar(1.1, (i / 4) * Math.PI * 2);
          f.position.set(x + fx, h + 0.2 - (g > RIPE[1] ? (g - RIPE[1]) * 10 : 0), z + fz);
          setColour(f, g < RIPE[0] ? 0x7cc24a : ripe ? GOLD : 0x6b4a2a);
        });
      }
      return done.every(Boolean);
    },
    prompt: () => 'Hold SPACE at your tree · let go while the mangoes are gold',
    metric: () => `RIPE ${done.filter(Boolean).length}/3`,
    part: () => `grow ${kit.your()} tree`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, pos[k][0], pos[k][1], 1.2)) return { to: pos[k] };
        return grow[k] < 1.05 ? { to: pos[k], keys: ['Space'] } : { to: pos[k] };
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

/** Three branches overlaid; Q / E step between them. Fetch each key from its branch to its door. */
const threeWorlds: PuzzleFactory = (kit) => {
  let myB = 0;
  const keyB = [0, 1, 2].map((k) => (k + 1) % 3);
  const doorB = [0, 1, 2].map((k) => (k + 2) % 3);
  const keyPos: [number, number][] = [0, 1, 2].map(() => polar(4 + kit.rand() * 7, kit.rand() * Math.PI * 2));
  const doorPos: [number, number][] = [0, 1, 2].map((k) => polar(10, (k / 3) * Math.PI * 2 + 1));
  const state = [0, 0, 0]; // 0 lying, 1 carried, 2 used
  for (let k = 0; k < 3; k++) kit.field(`s${k}`, 'any', () => state[k], (v) => (state[k] = num(v)));
  const BR = [0x9b7bff, 0x4dd4ff, 0xffc14d];
  const keys = keyPos.map(([x, z]) => {
    const m = box(kit.group, 0.3, 0.3, 1, WHITE, true);
    m.position.set(x, 0.8, z);
    return m;
  });
  const doors = doorPos.map(([x, z]) => {
    const m = box(kit.group, 1.6, 2.6, 0.3, WHITE, true);
    m.position.set(x, 1.3, z);
    m.lookAt(0, 1.3, 0);
    return m;
  });
  const tint = ring(kit.group, 0, 0, ARENA_R - 0.3, WHITE, 0.5, 0.2);
  return {
    controls: '<strong>Q / E</strong> Step between branches · <strong>SPACE</strong> Key / door',
    update(_dt, _t, input, me) {
      if (tapped(input, 'KeyQ')) myB = (myB + 2) % 3;
      if (tapped(input, 'KeyE')) myB = (myB + 1) % 3;
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (!kit.mine(k)) continue;
          if (state[k] === 0 && myB === keyB[k] && near(me, keyPos[k][0], keyPos[k][1], 1.3)) {
            state[k] = 1;
            kit.audio.playPulse(600, 0.1, 'sine');
            break;
          }
          if (state[k] === 1 && myB === doorB[k] && near(me, doorPos[k][0], doorPos[k][1], 1.8)) {
            state[k] = 2;
            kit.audio.playPulse(800, 0.14, 'sine');
            break;
          }
        }
      }
      setColour(tint, BR[myB], 0.5);
      for (let k = 0; k < 3; k++) {
        keys[k].visible = state[k] === 0;
        setColour(keys[k], kit.colour(k), myB === keyB[k] ? 1 : 0.15);
        if (state[k] === 1 && kit.mine(k)) {
          keys[k].visible = true;
          keys[k].position.set(me.x, 2, me.z);
        }
        setColour(doors[k], state[k] === 2 ? GREEN : kit.colour(k), myB === doorB[k] || state[k] === 2 ? 0.95 : 0.15);
      }
      return state.every((s) => s === 2);
    },
    prompt: () => `You are in branch ${'ABC'[myB]} · Q / E step between branches`,
    metric: () => `DOORS ${state.filter((s) => s === 2).length}/3`,
    part: () => `carry ${kit.your()} key to its door`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (state[k] === 2) continue;
        const [b, p] = state[k] === 0 ? [keyB[k], keyPos[k]] : [doorB[k], doorPos[k]];
        if (myB !== b) return { to: p, tap: 'KeyE' };
        return near(me, p[0], p[1], 0.8) ? { to: p, tap: 'Space' } : { to: p };
      }
      return null;
    },
  };
};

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

/** Balance the scale: carry weighted stones onto the right pan. */
const weighChoices: PuzzleFactory = (kit) => {
  const W = [1, 2, 3, 4, 5, 6];
  const IRON = 7 + Math.floor(kit.rand() * 5); // 7..11
  const home: [number, number][] = W.map((_, i) => polar(10, (i / 6) * Math.PI * 2 + 0.2));
  const loc = W.map(() => 0); // 0 home, 1 left pan, 2 right pan, 3 carried
  for (let i = 0; i < W.length; i++) kit.field(`l${i}`, 'any', () => loc[i], (v) => (loc[i] = num(v)));
  const LP: [number, number] = [-4, 0];
  const RP: [number, number] = [4, 0];
  const beamM = box(kit.group, 9, 0.2, 0.3, 0xb8902e);
  beamM.position.set(0, 3, 0);
  pillar(kit.group, 0, 0, 3, 0x7a5232, 0.2);
  const pans = [LP, RP].map(([x, z]) => pad(kit.group, x, z, 1.5, WHITE, 0.5));
  const iron = box(kit.group, 1, 1, 1, 0x444a55);
  const stones = W.map((w) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + w * 0.06, 0), glowMat(WHITE));
    kit.group.add(m);
    const pips = Array.from({ length: w }, () => orb(kit.group, 0.07, 0x111122));
    return { m, pips };
  });
  const owner = (i: number) => i % 3;
  const sum = (where: number) => W.reduce((s, w, i) => s + (loc[i] === where ? w : 0), 0);
  const tilt = () => clamp((sum(2) - sum(1) - IRON) * 0.05, -0.35, 0.35);
  const balanced = () => sum(2) - sum(1) === IRON && !loc.includes(3);
  // the bot's answer: a set of stones adding up to IRON
  const answer = (() => {
    for (let m = 1; m < 64; m++) {
      let s = 0;
      for (let i = 0; i < 6; i++) if (m & (1 << i)) s += W[i];
      if (s === IRON && [0, 1, 2].every((p) => [0, 1, 2, 3, 4, 5].some((i) => m & (1 << i) && owner(i) === p))) return m;
    }
    for (let m = 1; m < 64; m++) {
      let s = 0;
      for (let i = 0; i < 6; i++) if (m & (1 << i)) s += W[i];
      if (s === IRON) return m;
    }
    return 0;
  })();
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const carrying = loc.findIndex((l, i) => l === 3 && kit.mine(owner(i)));
        if (carrying >= 0) {
          loc[carrying] = near(me, ...LP, 1.8) ? 1 : near(me, ...RP, 1.8) ? 2 : 0;
          kit.audio.playPulse(400, 0.08, 'triangle');
        } else {
          for (let i = 0; i < W.length; i++) {
            if (!kit.mine(owner(i)) || loc[i] === 3) continue;
            const p = loc[i] === 0 ? home[i] : loc[i] === 1 ? LP : RP;
            if (near(me, p[0], p[1], 1.4)) {
              loc[i] = 3;
              kit.audio.playPulse(600, 0.08, 'triangle');
              break;
            }
          }
        }
      }
      const tl = tilt();
      beamM.rotation.z = -tl;
      pans[0].position.y = 0.23 + Math.sin(tl) * 4.5 * 0.2;
      pans[1].position.y = 0.23 - Math.sin(tl) * 4.5 * 0.2;
      iron.position.set(LP[0], pans[0].position.y + 0.6, LP[1]);
      const counts = [0, 0, 0];
      W.forEach((w, i) => {
        let x = home[i][0];
        let z = home[i][1];
        let y = 0.5;
        if (loc[i] === 1 || loc[i] === 2) {
          const c = loc[i];
          const p = c === 1 ? LP : RP;
          x = p[0] - 0.9 + counts[c] * 0.6;
          z = p[1] + 0.5;
          y = pans[c - 1].position.y + 0.5;
          counts[c] += 1;
        } else if (loc[i] === 3) {
          if (kit.mine(owner(i))) {
            x = me.x;
            z = me.z;
            y = 2;
          } else y = -10;
        }
        stones[i].m.position.set(x, y, z);
        setColour(stones[i].m, kit.colour(owner(i)));
        stones[i].pips.forEach((pp, j) => pp.position.set(x - 0.25 + j * 0.1, y + 0.45, z));
      });
      return balanced();
    },
    prompt: () => `Left pan: ${IRON + sum(1)} · right pan: ${sum(2)} · carry stones (SPACE) until they match`,
    metric: () => `${IRON + sum(1)} : ${sum(2)}`,
    part: () => `carry ${kit.your()} stones`,
    bot(rank, me) {
      const carrying = loc.findIndex((l, i) => l === 3 && kit.owner(owner(i)) === rank);
      const target = (i: number) => (answer & (1 << i) ? 2 : 0);
      if (carrying >= 0) {
        const p = target(carrying) === 2 ? RP : home[carrying];
        return near(me, p[0], p[1], 0.6) ? { to: p, tap: 'Space' } : { to: p };
      }
      for (let i = 0; i < W.length; i++) {
        if (kit.owner(owner(i)) !== rank || loc[i] === target(i) || loc[i] === 3) continue;
        const p = loc[i] === 0 ? home[i] : loc[i] === 1 ? LP : RP;
        // (stones on a pan are picked up from the pan)
        return near(me, p[0], p[1], 0.6) ? { to: p, tap: 'Space' } : { to: p };
      }
      return null;
    },
  };
};

/** Lamps and garlands to the stall of their colour; each thing is carried by the player after its colour. */
const rainFestival: PuzzleFactory = (kit) => {
  const n = 6;
  const pos: [number, number][] = [];
  for (let i = 0; i < n; i++) pos.push(polar(4 + kit.rand() * 7, kit.rand() * Math.PI * 2));
  const colourOf = (i: number) => i % 3;
  const carrier = (i: number) => (i + 1) % 3; // the part that may carry it
  const state = new Array(n).fill(0); // 0 lying, 1 carried, 2 delivered
  for (let i = 0; i < n; i++) kit.field(`s${i}`, 'any', () => state[i], (v) => (state[i] = num(v)));
  const stalls: [number, number][] = [0, 1, 2].map((k) => polar(11, (k / 3) * Math.PI * 2 + Math.PI / 2));
  const stallMeshes = stalls.map(([x, z]) => {
    const m = box(kit.group, 2.4, 1.6, 1.4, WHITE, true);
    m.position.set(x, 0.8, z);
    return m;
  });
  const things = pos.map((_, i) => {
    const m = i < 3 ? orb(kit.group, 0.35, WHITE) : new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.12, 8, 20), glowMat(WHITE));
    if (i >= 3) kit.group.add(m);
    return m;
  });
  const ring1 = pos.map(([x, z]) => ring(kit.group, x, z, 0.7, WHITE, 0.6, 0.05));
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        const carrying = state.findIndex((s, i) => s === 1 && kit.mine(carrier(i)));
        if (carrying >= 0) {
          const c = colourOf(carrying);
          if (near(me, stalls[c][0], stalls[c][1], 2.2)) {
            state[carrying] = 2;
            kit.audio.playPulse(760, 0.12, 'sine');
          } else {
            pos[carrying] = [me.x, me.z];
            state[carrying] = 0;
          }
        } else {
          const i = pos.findIndex(([x, z], j) => state[j] === 0 && kit.mine(carrier(j)) && near(me, x, z, 1.2));
          if (i >= 0) state[i] = 1;
        }
      }
      for (let i = 0; i < n; i++) {
        const m = things[i];
        setColour(m, kit.colour(colourOf(i)));
        setColour(ring1[i], kit.colour(carrier(i)), 0.7);
        ring1[i].visible = state[i] === 0;
        ring1[i].position.set(pos[i][0], 0.04, pos[i][1]);
        if (state[i] === 0) m.position.set(pos[i][0], 0.7 + Math.sin(t * 2 + i) * 0.1, pos[i][1]);
        else if (state[i] === 1) m.position.set(kit.mine(carrier(i)) ? me.x : 0, kit.mine(carrier(i)) ? 2 : -10, kit.mine(carrier(i)) ? me.z : 0);
        else {
          const [sx, sz] = stalls[colourOf(i)];
          m.position.set(sx - 0.6 + (i >= 3 ? 1.2 : 0), 1.9, sz);
        }
      }
      stallMeshes.forEach((m, k) => setColour(m, kit.colour(k), 0.8));
      return state.every((s) => s === 2);
    },
    prompt: () => 'Pick up a thing ringed in your colour (SPACE) and take it to the stall of ITS colour',
    metric: () => `DELIVERED ${state.filter((s) => s === 2).length}/${n}`,
    part: () => `carry the things ringed in ${kit.your() === 'your' ? 'your colour' : kit.your()}`,
    bot(rank, me) {
      const carrying = state.findIndex((s, i) => s === 1 && kit.owner(carrier(i)) === rank);
      if (carrying >= 0) {
        const p = stalls[colourOf(carrying)];
        return near(me, p[0], p[1], 1.5) ? { to: p, tap: 'Space' } : { to: p };
      }
      for (let i = 0; i < n; i++) {
        if (state[i] !== 0 || kit.owner(carrier(i)) !== rank) continue;
        return near(me, pos[i][0], pos[i][1], 0.6) ? { to: pos[i], tap: 'Space' } : { to: pos[i] };
      }
      return null;
    },
  };
};

export const D5: Record<string, PuzzleFactory> = { noonClocks, footprints, mangoTree, fallingBridge, upstream };
export const D6: Record<string, PuzzleFactory> = { threeWorlds, forkGates, dominoes, signposts, weighChoices, rainFestival };
