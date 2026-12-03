import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
import { PuzzleFactory, aimBeam, beam, bools, box, clamp, near, num, orb, pad, partsOf, pillar, polar, ring, setColour, stick, tapped, DIM, GOLD, GREEN, WHITE } from './kit';

/** 9D · the laws. */

/** SPACE jumps; Q / E turn your own gravity down / up. Touch the high stars of your colour. */
const lowGravity: PuzzleFactory = (kit) => {
  const JUMP = 8;
  const n = 6;
  const stars: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = polar(3 + kit.rand() * 8, kit.rand() * Math.PI * 2);
    stars.push([x, 2.5 + kit.rand() * 7, z]);
  }
  const got: boolean[] = new Array(n).fill(false);
  kit.field('got', 'max', () => got.slice(), (v) => bools(v, got, true));
  const meshes = stars.map(([x, y, z]) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat(WHITE));
    m.position.set(x, y, z);
    kit.group.add(m);
    const post = beam(kit.group, WHITE, 0.15, 0.03);
    aimBeam(post, x, 0, z, x, y, z);
    return m;
  });
  let g = 16;
  let vy = 0;
  return {
    controls: '<strong>SPACE</strong> Jump · <strong>Q / E</strong> Gravity down / up',
    move(dt, input, me) {
      const [sx, sz] = stick(input);
      const len = Math.hypot(sx, sz) || 1;
      me.x += (sx / len) * 7 * dt;
      me.z += (sz / len) * 7 * dt;
      const r = Math.hypot(me.x, me.z);
      if (r > 12.4) {
        me.x *= 12.4 / r;
        me.z *= 12.4 / r;
      }
      if (tapped(input, 'KeyQ')) g = Math.max(3, g - 1);
      if (tapped(input, 'KeyE')) g = Math.min(20, g + 1);
      if (me.y <= 0 && tapped(input)) vy = JUMP;
      vy -= g * dt;
      me.y = Math.max(0, me.y + vy * dt);
      if (me.y <= 0) vy = Math.max(0, vy);
      return true;
    },
    update(_dt, t, _input, me) {
      for (let i = 0; i < n; i++) {
        meshes[i].visible = !got[i];
        meshes[i].rotation.y = t + i;
        setColour(meshes[i], kit.colour(i % 3));
        const [x, y, z] = stars[i];
        if (!got[i] && kit.mine(i % 3) && Math.hypot(me.x - x, me.y + 0.8 - y, me.z - z) < 1.2) {
          got[i] = true;
          kit.audio.playPulse(900, 0.12, 'sine');
        }
      }
      return got.every(Boolean);
    },
    prompt: () => `Gravity ${g} · jump height ${((JUMP * JUMP) / (2 * g)).toFixed(1)} · touch your stars`,
    metric: () => `STARS ${got.filter(Boolean).length}/${n}`,
    part: () => `reach ${kit.your()} stars`,
    bot(rank, me) {
      for (let i = 0; i < n; i++) {
        if (got[i] || kit.owner(i % 3) !== rank) continue;
        const [x, y, z] = stars[i];
        // the apex should be just at the star (feet + 0.8 = star)
        const want = clamp(Math.round((JUMP * JUMP) / (2 * (y - 0.8))), 3, 20);
        if (g !== want) return { to: [x, z], tap: g > want ? 'KeyQ' : 'KeyE' };
        return me.y <= 0 ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      return null;
    },
  };
};

/** Gravitational lensing: put the heavy star where it bends the light round the wall into the target. */
const bendLight: PuzzleFactory = (kit) => {
  const K = 2.2;
  const rows = [-7, 0, 7];
  const SX = -11;
  const WALL_X = -1;
  const TX = 10;
  const spotsX = [-7, -5, -3];
  const spotsDZ = [-2.2, -1.2, 1.2, 2.2];
  const choice = [-1, -1, -1];
  for (let k = 0; k < 3; k++) kit.field(`c${k}`, 'any', () => choice[k], (v) => (choice[k] = num(v, -1)));
  type Spot = [number, number];
  const spots: Spot[][] = [];
  const targetZ: number[] = [];
  const correct: number[] = [];
  /** Where the beam ends up at the target line, or null if the wall stops it. */
  const trace = (row: number, star: Spot | null): { path: [number, number][]; end: number | null } => {
    const z0 = rows[row];
    if (!star) return { path: [[SX, z0], [WALL_X, z0]], end: null };
    const [sx, sz] = star;
    const b = sz - z0;
    const alpha = (K / Math.max(0.3, Math.abs(b))) * Math.sign(b);
    const zAt = (x: number) => z0 + Math.tan(alpha) * (x - sx);
    const zw = zAt(WALL_X);
    const blocked = Math.abs(zw - z0) < 1.2;
    if (blocked) return { path: [[SX, z0], [sx, z0], [WALL_X, zw]], end: null };
    return { path: [[SX, z0], [sx, z0], [TX, zAt(TX)]], end: zAt(TX) };
  };
  for (let k = 0; k < 3; k++) {
    const list: Spot[] = [];
    for (const x of spotsX) for (const dz of spotsDZ) list.push([x, rows[k] + dz]);
    // pick the answer, then the target where its beam lands; make sure no other spot also lands there
    for (let tries = 0; tries < 50; tries++) {
      const pick = Math.floor(kit.rand() * list.length);
      const end = trace(k, list[pick]).end;
      if (end === null || Math.abs(end - rows[k]) < 1.5 || Math.abs(end - rows[k]) > 3.2) continue;
      const others = list.filter((s, i) => i !== pick && trace(k, s).end !== null && Math.abs(trace(k, s).end! - end) < 0.6);
      if (others.length) continue;
      correct[k] = pick;
      targetZ[k] = end;
      break;
    }
    if (correct[k] === undefined) {
      correct[k] = 0;
      targetZ[k] = trace(k, list[0]).end ?? rows[k];
    }
    spots.push(list);
  }
  rows.forEach((z) => {
    pillar(kit.group, SX, z, 1.2, 0xffe08a, 0.25);
    const w = box(kit.group, 0.4, 2, 2.2, 0x222230);
    w.position.set(WALL_X, 1, z);
  });
  const targets = targetZ.map((z) => {
    const m = pad(kit.group, TX, z, 0.6, WHITE, 0.8);
    m.scale.set(1, 6, 1);
    return m;
  });
  const marks = spots.map((list) => list.map(([x, z]) => ring(kit.group, x, z, 0.45, WHITE, 0.5, 0.05)));
  const stars = [0, 1, 2].map(() => orb(kit.group, 0.5, 0x1a1a2a));
  const segs = [0, 1, 2].map(() => [0, 1].map(() => beam(kit.group, 0xffe08a, 0.9, 0.05)));
  const hits = (k: number) => {
    const e = trace(k, choice[k] >= 0 ? spots[k][choice[k]] : null).end;
    return e !== null && Math.abs(e - targetZ[k]) < 0.6;
  };
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (!kit.mine(k)) continue;
          const i = spots[k].findIndex(([x, z]) => near(me, x, z, 0.6));
          if (i >= 0) {
            choice[k] = i;
            kit.audio.playPulse(200, 0.1, 'sine');
          }
        }
      }
      for (let k = 0; k < 3; k++) {
        const star = choice[k] >= 0 ? spots[k][choice[k]] : null;
        stars[k].visible = !!star;
        if (star) stars[k].position.set(star[0], 0.6, star[1]);
        const { path } = trace(k, star);
        segs[k].forEach((s, j) => {
          s.visible = j < path.length - 1;
          if (s.visible) aimBeam(s, path[j][0], 0.8, path[j][1], path[j + 1][0], 0.8, path[j + 1][1]);
          setColour(s, hits(k) ? GREEN : 0xffe08a, 0.9);
        });
        marks[k].forEach((m) => setColour(m, kit.colour(k), 0.5));
        setColour(targets[k], hits(k) ? GREEN : kit.colour(k), 0.8);
      }
      return [0, 1, 2].every(hits);
    },
    prompt: () => 'SPACE on a marked spot sets your heavy star there · bend the light round the wall into the target',
    metric: () => `BENT ${[0, 1, 2].filter(hits).length}/3`,
    part: () => `place ${kit.your()} heavy star`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (hits(k)) continue;
        const s = spots[k][correct[k]];
        return near(me, s[0], s[1], 0.3) ? { to: s, tap: 'Space' } : { to: s };
      }
      return null;
    },
  };
};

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

/** Near the heavy star your clock runs slow. Stamp each clock when it has fallen behind by its mark. */
const slowStar: PuzzleFactory = (kit) => {
  const targets = [2, 3.5, 5].sort(() => kit.rand() - 0.5);
  const stamped = [false, false, false];
  kit.field('stamp', 'max', () => stamped.slice(), (v) => bools(v, stamped, true));
  let lag = 0;
  const star = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  star.position.y = 1;
  kit.group.add(star);
  const halo = ring(kit.group, 0, 0, 2.6, 0xffb84d, 0.5, 0.6);
  void halo;
  const pads = [0, 1, 2].map((k) => polar(10, (k / 3) * Math.PI * 2 + 0.3));
  const clocks = pads.map(([x, z]) => {
    const p = pad(kit.group, x, z, 1, WHITE, 0.6);
    return p;
  });
  const bars = pads.map(([x, z], k) => {
    const mark = box(kit.group, 0.1, 0.1, 1.2, WHITE, true);
    mark.position.set(x + 1.4, 0.3 + targets[k] * 0.5, z);
    return box(kit.group, 0.3, 1, 0.3, WHITE, true);
  });
  const rate = (d: number) => 1 - 0.85 * Math.exp(-Math.max(0, d - 1) / 1.6);
  return {
    update(dt, _t, input, me) {
      const d = Math.hypot(me.x, me.z);
      lag += dt * (1 - rate(d));
      if (d < 1.2) {
        const s = 1.2 / (d || 1);
        me.x *= s;
        me.z *= s;
      }
      if (tapped(input)) {
        const k = pads.findIndex(([x, z], j) => kit.mine(j) && !stamped[j] && near(me, x, z, 1.3));
        if (k >= 0) {
          if (Math.abs(lag - targets[k]) < 0.45) {
            stamped[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          } else kit.audio.playErrorThud();
        }
      }
      pads.forEach(([x, z], k) => {
        const shown = Math.min(6, lag);
        bars[k].scale.y = Math.max(0.02, shown * 1);
        bars[k].position.set(x + 1.4, 0.3 + shown * 0.5, z);
        setColour(bars[k], stamped[k] ? GREEN : kit.colour(k));
        setColour(clocks[k], stamped[k] ? GREEN : kit.colour(k), 0.6);
      });
      return stamped.every(Boolean);
    },
    prompt: () => `Your clock is ${lag.toFixed(1)} s behind · stamp a clock (SPACE) when you are behind by its mark`,
    metric: () => `STAMPED ${stamped.filter(Boolean).length}/3`,
    part: () => `stamp ${kit.your()} clock`,
    bot(rank, me) {
      const mine = partsOf(rank, 3, kit.team()).filter((k) => !stamped[k]).sort((a, b) => targets[a] - targets[b]);
      if (!mine.length) return null;
      const k = mine[0];
      if (lag < targets[k] - 0.2) return { to: [1.3, 0] };
      if (lag > targets[k] + 0.4) return null; // (too late for this one)
      return near(me, pads[k][0], pads[k][1], 0.6) ? { to: pads[k], tap: 'Space' } : { to: pads[k] };
    },
  };
};

/** Land your falling seed softly: Q / E set your gravity (it can even push up). */
const softFall: PuzzleFactory = (kit) => {
  const H = 12;
  const LIMIT = 9;
  const SOFT = 3;
  const landed = [false, false, false];
  kit.field('landed', 'max', () => landed.slice(), (v) => bools(v, landed, true));
  const baskets: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 6, 0]);
  const meshes = baskets.map(([x, z]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.9, 0.8, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xb08a4a, side: THREE.DoubleSide }));
    b.position.set(x, 0.4, z);
    kit.group.add(b);
    return b;
  });
  void meshes;
  const seeds = baskets.map(() => orb(kit.group, 0.3, GOLD));
  const y = [H, H, H];
  const v = [0, 0, 0];
  const falling = [false, false, false];
  const time = [0, 0, 0];
  for (let k = 0; k < 3; k++) kit.field(`y${k}`, 'any', () => y[k], (val) => (y[k] = num(val, H)));
  let g = 6;
  return {
    controls: '<strong>SPACE</strong> Drop · <strong>Q / E</strong> Gravity down / up',
    update(dt, _t, input, me) {
      if (tapped(input, 'KeyQ')) g = Math.max(-6, g - 2);
      if (tapped(input, 'KeyE')) g = Math.min(12, g + 2);
      for (let k = 0; k < 3; k++) {
        const [x, z] = baskets[k];
        if (!landed[k] && kit.mine(k)) {
          if (!falling[k] && tapped(input) && near(me, x, z + 2.5, 1.5)) {
            falling[k] = true;
            time[k] = 0;
            v[k] = 0;
            y[k] = H;
          }
          if (falling[k] && near(me, x, z + 2.5, 3)) {
            time[k] += dt;
            v[k] += g * dt;
            y[k] -= v[k] * dt;
            if (y[k] > H) {
              y[k] = H;
              v[k] = 0;
            }
            if (y[k] <= 0.6) {
              if (v[k] <= SOFT && time[k] <= LIMIT) {
                landed[k] = true;
                kit.audio.playPulse(880, 0.14, 'sine');
              } else {
                kit.audio.playErrorThud();
                kit.toast(v[k] > SOFT ? 'Too hard: it bounced out!' : 'Too slow: the wind took it');
              }
              y[k] = landed[k] ? 0.6 : H;
              falling[k] = false;
            } else if (time[k] > LIMIT) {
              kit.audio.playErrorThud();
              y[k] = H;
              falling[k] = false;
            }
          }
        }
        seeds[k].position.set(x, y[k] + 0.3, z);
        setColour(seeds[k], landed[k] ? GREEN : kit.colour(k));
      }
      return landed.every(Boolean);
    },
    prompt: () => `Gravity ${g} · stand by your basket, SPACE drops the seed · land it gently within ${LIMIT} s`,
    metric: () => `LANDED ${landed.filter(Boolean).length}/3`,
    part: () => `land ${kit.your()} seed`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (landed[k]) continue;
        const spot: [number, number] = [baskets[k][0], baskets[k][1] + 2.5];
        if (!near(me, spot[0], spot[1], 0.6)) return { to: spot };
        if (!falling[k]) return g !== 6 ? { to: spot, tap: g > 6 ? 'KeyQ' : 'KeyE' } : { to: spot, tap: 'Space' };
        // fall fast high up, brake low down
        const want = v[k] > 1.5 + y[k] * 0.45 ? -6 : 6;
        return g !== want ? { to: spot, tap: g > want ? 'KeyQ' : 'KeyE' } : { to: spot };
      }
      return null;
    },
  };
};

export const D9: Record<string, PuzzleFactory> = { lowGravity, bendLight, magnets, slowStar, softFall };
