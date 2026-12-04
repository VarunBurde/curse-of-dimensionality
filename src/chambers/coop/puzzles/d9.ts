import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
import { PuzzleFactory, aimBeam, beam, bools, box, clamp, near, num, orb, pad, partsOf, pillar, polar, ring, setColour, stick, tapped, DIM, GOLD, GREEN, WHITE } from './kit';
import { BotStep, PuzzleKit, dialTo, doneFlags, partNumbers, pipRow, qe, showPips, stations } from './kit';
import type { InputState } from '../../../core/types';

/** 9D · the laws. */

/** Steer an iron ball along a rail with three magnets (off → pull → push). */
const magnets: PuzzleFactory = (kit) => {
  const MX = [-6, 0, 6];
  const GOAL = 6;
  const pol = [0, 0, 0]; // 0 off, 1 pull, 2 push
  for (let k = 0; k < 3; k++) kit.field(`m${k}`, 'any', () => pol[k], (v) => (pol[k] = num(v)));
  let bx = -9;
  let bv = 0;
  let done = false;
  kit.field('bx', 'host', () => bx, (v) => (bx = num(v, bx)));
  kit.field('bv', 'host', () => bv, (v) => (bv = num(v)));
  kit.field('done', 'max', () => done, (v) => (done = done || v === true));
  const rail = beam(kit.group, WHITE, 0.5, 0.08);
  aimBeam(rail, -11, 0.4, 0, 11, 0.4, 0);
  const goal = ring(kit.group, GOAL, 0, 0.9, GREEN, 0.8, 0.1);
  void goal;
  const mags = MX.map((x) => {
    pillar(kit.group, x, -1.8, 2.4, DIM, 0.12);
    const m = box(kit.group, 1, 0.6, 0.6, WHITE, true);
    m.position.set(x, 2.6, -1.8);
    return m;
  });
  const switches: [number, number][] = MX.map((x) => [x, 3.5]);
  const pads = switches.map(([x, z]) => pad(kit.group, x, z, 0.9, WHITE, 0.6));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 }));
  kit.group.add(ball);
  let settle = 0;
  return {
    update(dt, _t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, switches[k][0], switches[k][1], 1.2)) {
            pol[k] = (pol[k] + 1) % 3;
            kit.audio.playPulse([220, 520, 330][pol[k]], 0.08, 'square');
          }
        }
      }
      // (the host moves the ball; alone, you are the host)
      if (kit.team().host !== false) {
        let f = 0;
        for (let k = 0; k < 3; k++) {
          if (pol[k] === 0) continue;
          const d = MX[k] - bx;
          if (Math.abs(d) > 7) continue; // a magnet only reaches so far: pass the ball along
          // (smooth right under the magnet, so a pulled ball comes to rest there)
          const s = (d / (Math.abs(d) + 0.8)) * Math.min(1, 6 / (Math.abs(d) + 1.2)) * 9;
          f += pol[k] === 1 ? s : -s;
        }
        bv += (f - bv * 3) * dt;
        bx = clamp(bx + bv * dt, -10.5, 10.5);
        if (Math.abs(bx) >= 10.5) bv = 0;
      }
      ball.position.set(bx, 0.9, 0);
      if (Math.abs(bx - GOAL) < 0.6 && Math.abs(bv) < 0.6) settle += dt;
      else settle = 0;
      if (settle > 0.8) done = true;
      mags.forEach((m, k) => setColour(m, pol[k] === 0 ? DIM : pol[k] === 1 ? 0x4dd4ff : 0xff6b6b));
      pads.forEach((p, k) => setColour(p, kit.colour(k), 0.6));
      return done;
    },
    prompt: () => 'SPACE at your switch: off → pull (blue) → push (red) · bring the ball to rest in the green ring',
    metric: () => `MAGNETS ${pol.map((p) => ['off', 'pull', 'push'][p]).join(' · ')}`,
    part: () => `work ${kit.your()} magnet`,
    bot(rank, me) {
      // the ball hops from magnet to magnet: pull the next one, push the one it sits by
      // pull the next magnet along; the one behind lets go
      const want = bx < -6.4 ? [1, 0, 0] : bx < -0.4 ? [0, 1, 0] : [0, 0, 1];
      for (const k of partsOf(rank, 3, kit.team())) {
        if (pol[k] === want[k]) continue;
        return near(me, switches[k][0], switches[k][1], 0.6) ? { to: switches[k], tap: 'Space' } : { to: switches[k] };
      }
      return null;
    },
  };
};

// ─────────────── the 9D grammar: each of you holds one law as a dial (Q / E), live ───────────────

/** Q / E at your own station turn your law (the world keeps running while you turn it). */
function turnDial(kit: PuzzleKit, S: [number, number][], value: number[], lo: number, hi: number, done: boolean[], input: InputState, me: THREE.Vector3): void {
  for (let k = 0; k < S.length; k++) {
    if (done[k] || !kit.mine(k) || !near(me, S[k][0], S[k][1], 1.5)) continue;
    const d = qe(input);
    if (d === 0) continue;
    value[k] = clamp(value[k] + d, lo, hi);
    kit.audio.playPulse(300 + value[k] * 30, 0.05, 'triangle');
  }
}

function dialBot(kit: PuzzleKit, rank: number, me: THREE.Vector3, S: [number, number][], value: number[], want: number[], done: boolean[]): BotStep | null {
  for (const k of partsOf(rank, S.length, kit.team())) {
    if (done[k]) continue;
    return dialTo(me, S[k], value[k], want[k]);
  }
  return null;
}

/** Turn the speed of light so a flash comes back from the mirror just as the bell rings again. */
const lightSpeed: PuzzleFactory = (kit) => {
  const P = 2;
  const SPEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 10];
  const S = stations(3, 10.5);
  const pool = [3, 4, 5, 6, 8];
  const D: number[] = [];
  for (let k = 0; k < 3; k++) D.push(pool.splice(Math.floor(kit.rand() * pool.length), 1)[0]);
  const want = D.map((d) => SPEEDS.indexOf(d));
  const c = partNumbers(kit, want.map((w) => (w + 4) % SPEEDS.length), 'c');
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const inward = S.map(([x, z]) => [-x / 10.5, -z / 10.5] as [number, number]);
  const flashes = S.map(() => orb(kit.group, 0.25, 0xfff2b0));
  const bells = S.map(([x, z]) => {
    pad(kit.group, x, z, 1.0);
    const b = ring(kit.group, x, z, 1.4, GOLD, 0.6, 0.08);
    return b;
  });
  S.forEach(([x, z], k) => {
    const mx = x + inward[k][0] * D[k];
    const mz = z + inward[k][1] * D[k];
    const mirror = box(kit.group, 1.4, 1.6, 0.12, 0xcfe8ff, true);
    mirror.position.set(mx, 1, mz);
    mirror.rotation.y = Math.atan2(inward[k][0], inward[k][1]);
    const track = beam(kit.group, WHITE, 0.15, 0.02);
    aimBeam(track, x, 1, z, mx, 1, mz);
  });
  return {
    controls: '<strong>Q / E</strong> Slower / faster light',
    update(dt, t, input, me) {
      turnDial(kit, S, c, 0, SPEEDS.length - 1, done, input, me);
      const tau = t % P;
      for (let k = 0; k < 3; k++) {
        const v = SPEEDS[c[k]];
        // out to the mirror and back; it waits at the lamp for the next bell if it is early
        const s = v * tau <= D[k] ? v * tau : Math.max(0, 2 * D[k] - v * tau);
        const [x, z] = S[k];
        flashes[k].position.set(x + inward[k][0] * s, 1, z + inward[k][1] * s);
        setColour(flashes[k], done[k] ? GREEN : kit.colour(k));
        bells[k].scale.setScalar(tau < 0.2 ? 1.25 : 1);
        if (!done[k] && kit.mine(k)) {
          fill[k] = c[k] === want[k] ? fill[k] + dt / 3 : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        setColour(bells[k], done[k] ? GREEN : GOLD, 0.4 + 0.5 * (done[k] ? 1 : fill[k]));
      }
      if (tau < dt) kit.audio.playPulse(660, 0.05, 'sine');
      return done.every(Boolean);
    },
    prompt: () => 'Q / E turn the speed of light · the flash must come home just as the bell rings again',
    metric: () => `IN TIME ${done.filter(Boolean).length}/3`,
    part: () => `time ${kit.your()} light`,
    bot: (rank, me) => dialBot(kit, rank, me, S, c, want, done),
  };
};

/** Turn the strength of electricity: stronger pulls the electron in, weaker lets it drift out. */
const fineStructure: PuzzleFactory = (kit) => {
  const S = stations(3, 8);
  const radius = (a: number) => 12 / a;
  const want = [0, 1, 2].map(() => 3 + Math.floor(kit.rand() * 4));
  const alpha = partNumbers(kit, want.map((w) => (w <= 4 ? w + 4 : w - 3)), 'a');
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const electrons = S.map(() => orb(kit.group, 0.2, 0x7cc8ff));
  const orbits = S.map(([x, z]) => {
    const n = orb(kit.group, 0.4, 0xff7a5a);
    n.position.set(x, 1.4, z);
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 60), new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.35 }));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 1.4, z);
    kit.group.add(m);
    return m;
  });
  S.forEach(([x, z], k) => {
    const g = new THREE.Mesh(new THREE.TorusGeometry(radius(want[k]), 0.06, 6, 60), new THREE.MeshBasicMaterial({ color: GOLD }));
    g.rotation.x = Math.PI / 2;
    g.position.set(x, 1.4, z);
    kit.group.add(g);
  });
  const spots = S.map(([x, z]) => [x * 1.45, z * 1.45] as [number, number]);
  spots.forEach(([x, z]) => pad(kit.group, x, z, 0.9));
  return {
    controls: '<strong>Q / E</strong> Weaker / stronger pull',
    update(dt, t, input, me) {
      turnDial(kit, spots, alpha, 2, 10, done, input, me);
      for (let k = 0; k < 3; k++) {
        const r = radius(alpha[k]);
        orbits[k].scale.set(r, r, 1);
        const a = t * (6 / r) + k;
        electrons[k].position.set(S[k][0] + Math.cos(a) * r, 1.4, S[k][1] + Math.sin(a) * r);
        setColour(electrons[k], done[k] ? GREEN : kit.colour(k));
        if (!done[k] && kit.mine(k)) {
          fill[k] = alpha[k] === want[k] ? fill[k] + dt / 1.5 : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E turn how strongly charge pulls · settle the electron on the gold ring',
    metric: () => `SETTLED ${done.filter(Boolean).length}/3`,
    part: () => `tune ${kit.your()} atom`,
    bot: (rank, me) => dialBot(kit, rank, me, spots, alpha, want, done),
  };
};

/** Turn friction so the sled, pushed the same way every time, stops on the gold mark. */
const friction: PuzzleFactory = (kit) => {
  const V0 = 8;
  const G = 10;
  const MU = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const S = stations(3, 6);
  const tangent = S.map(([x, z]) => [-z / 6, x / 6] as [number, number]);
  const want = [0, 1, 2].map(() => [3, 4, 5, 7][Math.floor(kit.rand() * 4)]);
  const stopAt = (i: number) => (V0 * V0) / (2 * MU[i] * G);
  const mu = partNumbers(kit, want.map((w) => (w > 4 ? 1 : 8)), 'mu');
  const done = doneFlags(kit);
  const runStart = [0, 0, 0];
  const runMu = mu.slice();
  const END = 10;
  const sleds = S.map(() => box(kit.group, 0.8, 0.4, 0.5, WHITE));
  S.forEach(([x, z], k) => {
    const track = beam(kit.group, WHITE, 0.3, 0.04);
    aimBeam(track, x, 0.1, z, x + tangent[k][0] * END, 0.1, z + tangent[k][1] * END);
    const d = stopAt(want[k]);
    const mark = box(kit.group, 0.12, 0.05, 1.4, GOLD, true);
    mark.position.set(x + tangent[k][0] * d, 0.08, z + tangent[k][1] * d);
    mark.rotation.y = -Math.atan2(tangent[k][1], tangent[k][0]);
    const bump = box(kit.group, 0.3, 0.6, 1.2, 0x6b4a2e);
    bump.position.set(x + tangent[k][0] * (END + 0.3), 0.3, z + tangent[k][1] * (END + 0.3));
    bump.rotation.y = mark.rotation.y;
  });
  const spots = S.map(([x, z], k) => [x - tangent[k][0] * 1.5, z - tangent[k][1] * 1.5] as [number, number]);
  spots.forEach(([x, z]) => pad(kit.group, x, z, 0.9));
  return {
    controls: '<strong>Q / E</strong> Less / more friction',
    update(_dt, t, input, me) {
      turnDial(kit, spots, mu, 0, MU.length - 1, done, input, me);
      for (let k = 0; k < 3; k++) {
        const a = MU[runMu[k]] * G;
        const tStop = V0 / a;
        const tau = t - runStart[k];
        const stopped = Math.min(END, stopAt(runMu[k]));
        const s = done[k] ? stopAt(want[k]) : Math.min(stopped, V0 * Math.min(tau, tStop) - 0.5 * a * Math.min(tau, tStop) ** 2);
        if (!done[k] && tau > Math.min(tStop, 4) + 1) {
          // a run has ended: did it stop on the mark?
          if (kit.mine(k) && Math.abs(stopped - stopAt(want[k])) < 0.3) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
          runStart[k] = t;
          runMu[k] = mu[k];
        }
        sleds[k].position.set(S[k][0] + tangent[k][0] * s, 0.3, S[k][1] + tangent[k][1] * s);
        sleds[k].rotation.y = -Math.atan2(tangent[k][1], tangent[k][0]);
        setColour(sleds[k], done[k] ? GREEN : kit.colour(k));
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E turn friction · the sled is pushed again and again · stop it on the gold mark',
    metric: () => `ON THE MARK ${done.filter(Boolean).length}/3`,
    part: () => `tune ${kit.your()} slope`,
    bot: (rank, me) => dialBot(kit, rank, me, spots, mu, want, done),
  };
};

/** Gravity spreads into every dimension there is: above three, no orbit is stable (Ehrenfest 1917). */
const dimensionsDial: PuzzleFactory = (kit) => {
  const S = stations(3, 7.5);
  const R0 = 2.6;
  const V = 4;
  const kFor = (n: number) => V * V * Math.pow(R0, n - 2);
  const n = partNumbers(kit, [5, 5, 5], 'n');
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const state = S.map(() => ({ x: R0, z: 0, vx: 0, vz: V * 1.1, n: -1 }));
  const relaunch = (k: number) => {
    const p = state[k];
    p.x = R0;
    p.z = 0;
    p.vx = 0;
    p.vz = V * 1.1;
    p.n = n[k];
  };
  const planets = S.map(() => orb(kit.group, 0.25, WHITE));
  S.forEach(([x, z]) => {
    const sun = orb(kit.group, 0.55, 0xffc44a);
    sun.position.set(x, 1.3, z);
    const m = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.03, 6, 60), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.5 }));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 1.3, z);
    kit.group.add(m);
  });
  const dims = S.map(([x, z]) => pipRow(kit.group, 6, x, 3.2, z, WHITE, 0.32, 0.11));
  const spots = S.map(([x, z]) => [x * 1.5, z * 1.5] as [number, number]);
  spots.forEach(([x, z]) => pad(kit.group, x, z, 0.9));
  const ok = (k: number) => {
    const r = Math.hypot(state[k].x, state[k].z);
    return r > R0 * 0.5 && r < R0 * 2.2;
  };
  return {
    controls: '<strong>Q / E</strong> Fewer / more dimensions',
    update(dt, t, input, me) {
      turnDial(kit, spots, n, 2, 6, done, input, me);
      for (let k = 0; k < 3; k++) {
        const p = state[k];
        if (p.n !== n[k]) relaunch(k);
        const kk = kFor(p.n);
        for (let s = 0; s < 8; s++) {
          const h = dt / 8;
          const r = Math.max(0.2, Math.hypot(p.x, p.z));
          const f = kk / Math.pow(r, p.n - 1);
          p.vx -= (f * p.x) / r * h;
          p.vz -= (f * p.z) / r * h;
          p.x += p.vx * h;
          p.z += p.vz * h;
        }
        if (!ok(k)) {
          relaunch(k);
          fill[k] = 0;
        }
        if (!done[k] && kit.mine(k)) {
          fill[k] += dt / 4;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        planets[k].position.set(S[k][0] + p.x, 1.3, S[k][1] + p.z);
        setColour(planets[k], done[k] ? GREEN : kit.colour(k));
        showPips(dims[k], n[k], done[k] ? GREEN : kit.colour(k));
      }
      return done.every(Boolean) && t > 0;
    },
    prompt: () => 'Q / E change how many dimensions gravity spreads into · keep your planet in orbit',
    metric: () => `STEADY ${done.filter(Boolean).length}/3 · DIMENSIONS ${n.join(' · ')}`,
    part: () => `choose ${kit.your()} world’s dimensions`,
    bot: (rank, me) => dialBot(kit, rank, me, spots, n, [3, 3, 3], done),
  };
};

export const D9: Record<string, PuzzleFactory> = { magnets, lightSpeed, fineStructure, friction, dimensionsDial };
