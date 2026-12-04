import * as THREE from 'three';
import {
  PuzzleFactory,
  aimBeam,
  beam,
  box,
  dialTo,
  doneFlags,
  goTap,
  label,
  near,
  orb,
  pad,
  partNumbers,
  partsOf,
  pillar,
  pipRow,
  pointMove,
  qe,
  ring,
  setColour,
  showPips,
  stations,
  tapped,
  DIM,
  GOLD,
  GREEN,
  RED,
  WHITE,
} from './kit';

/**
 * 0D · a point cannot move, it can only vibrate. In every 0D trial you stay on your spot (A / D
 * hop between your own spots when you hold more than one part) and change only what is inside
 * you: how many times you beat, when you beat, your note, your energy, your spin.
 */

const HOP = '<strong>A / D</strong> Your other spot';

/** A swing that only grows when it is pushed at its own rhythm. */
const resonance: PuzzleFactory = (kit) => {
  const S = stations(3, 6.5);
  const period = [1.6, 2.0, 2.4].map((p) => p + kit.rand() * 0.2);
  const phase = [0, 1, 2].map(() => kit.rand() * Math.PI * 2);
  const amp = partNumbers(kit, [0.25, 0.25, 0.25], 'a');
  const done = doneFlags(kit);
  const lastPush = [-9, -9, -9];
  const L = 3;
  const bobs: THREE.Mesh[] = [];
  const rods: THREE.Mesh[] = [];
  const goals: THREE.Mesh[] = [];
  S.forEach(([x, z]) => {
    pad(kit.group, x, z, 1.1);
    pillar(kit.group, x, z - 1.6, 4.6, 0x6b5a3a, 0.12);
    rods.push(beam(kit.group, WHITE, 0.7, 0.03));
    bobs.push(orb(kit.group, 0.4, WHITE));
    // the gold ring marks the full swing (1 radian)
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.8 }));
    g.position.set(x + Math.sin(1) * L, 4.4 - Math.cos(1) * L, z - 1.6);
    kit.group.add(g);
    goals.push(g);
  });
  const angle = (k: number, t: number) => amp[k] * Math.sin((t * Math.PI * 2) / period[k] + phase[k]);
  const nearBottom = (k: number, t: number) => Math.abs(Math.sin((t * Math.PI * 2) / period[k] + phase[k])) < 0.22;
  return {
    controls: `<strong>SPACE</strong> Push · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k)) {
          amp[k] = Math.max(0.1, amp[k] - dt * 0.015);
          if (tapped(input) && near(me, S[k][0], S[k][1], 1.3)) {
            const good = nearBottom(k, t) && t - lastPush[k] > period[k] * 0.3;
            lastPush[k] = t;
            amp[k] = good ? Math.min(1.1, amp[k] + 0.16) : Math.max(0.1, amp[k] - 0.12);
            if (good) kit.audio.playPulse(330 + amp[k] * 300, 0.08, 'sine');
            else kit.audio.playErrorThud();
            if (amp[k] >= 1) {
              done[k] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
            }
          }
        }
        const a = done[k] ? Math.sin(t * 3) : angle(k, t);
        const [x, z] = S[k];
        const bx = x + Math.sin(a) * L;
        const by = 4.4 - Math.cos(a) * L;
        bobs[k].position.set(bx, by, z - 1.6);
        aimBeam(rods[k], x, 4.4, z - 1.6, bx, by, z - 1.6);
        setColour(bobs[k], done[k] ? GREEN : kit.colour(k));
        goals[k].visible = !done[k];
      }
      return done.every(Boolean);
    },
    prompt: () => 'Tap SPACE as your light passes the bottom · build the swing up to the gold ring',
    metric: () => `SWINGING ${done.filter(Boolean).length}/3`,
    part: () => `swing ${kit.your()} light`,
    bot(rank, me, t) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        const ok = nearBottom(k, t) && t - lastPush[k] > period[k] * 0.3;
        return ok ? { to: S[k], tap: 'Space' } : { to: S[k] };
      }
      return null;
    },
  };
};

/** Bohr’s atom: only the photon whose energy matches the next gap is taken in. */
const energyLadder: PuzzleFactory = (kit) => {
  const level = (n: number) => -1 / (n * n);
  // photons from red (weak) to violet (strong); four match a gap n → n+1, two match nothing
  const PHOTON = [level(5) - level(4), level(4) - level(3), 0.09, level(3) - level(2), 0.3, level(2) - level(1)];
  const HUE = [0xff4040, 0xff9a3c, 0xffe24a, 0x4ade80, 0x38bdf8, 0xa78bfa];
  const S = stations(3, 6.5);
  const goal = [3, 4, 5].map((g) => g);
  // shuffle which part wants which top step
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [goal[i], goal[j]] = [goal[j], goal[i]];
  }
  const n = partNumbers(kit, [1, 1, 1], 'n');
  const pick = partNumbers(kit, [0, 0, 0], 'pick');
  const done = doneFlags(kit);
  const flash = [0, 0, 0];
  const electrons: THREE.Mesh[] = [];
  const photons: THREE.Mesh[] = [];
  const stepY = (k: number) => 0.6 + (1 - 1 / (k * k)) * 4;
  S.forEach(([x, z], k) => {
    pad(kit.group, x, z, 1.1);
    const lx = x * 1.4;
    const lz = z * 1.4;
    for (let s = 1; s <= 5; s++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 6, 28), new THREE.MeshBasicMaterial({ color: s === goal[k] ? GOLD : 0x6b7399 }));
      r.rotation.x = Math.PI / 2;
      r.position.set(lx, stepY(s), lz);
      kit.group.add(r);
    }
    const e = orb(kit.group, 0.22, WHITE);
    electrons.push(e);
    const p = orb(kit.group, 0.3, HUE[0]);
    p.position.set(x, 1.6, z);
    photons.push(p);
  });
  const gap = (k: number) => level(n[k] + 1) - level(n[k]);
  return {
    controls: `<strong>Q / E</strong> Colour of light · <strong>SPACE</strong> Shine · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        flash[k] = Math.max(0, flash[k] - dt * 2);
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) pick[k] = (pick[k] + d + PHOTON.length) % PHOTON.length;
          if (tapped(input)) {
            flash[k] = 1;
            if (n[k] < 5 && Math.abs(PHOTON[pick[k]] - gap(k)) < 1e-6) {
              n[k] += 1;
              kit.audio.playPulse(300 + n[k] * 120, 0.12, 'sine');
              if (n[k] === goal[k]) {
                done[k] = true;
                kit.audio.playPulse(880, 0.14, 'sine');
              } else if (n[k] > goal[k]) {
                // too high: it falls all the way back, giving its light away
                n[k] = 1;
                kit.audio.playErrorThud();
              }
            } else kit.audio.playPulse(140, 0.05, 'triangle'); // the photon passes straight through
          }
        }
        const [x, z] = S[k];
        electrons[k].position.set(x * 1.4 + Math.cos(t * 4 + k) * 0.7, stepY(n[k]), z * 1.4 + Math.sin(t * 4 + k) * 0.7);
        setColour(electrons[k], done[k] ? GREEN : kit.colour(k));
        setColour(photons[k], HUE[pick[k]]);
        photons[k].scale.setScalar(1 + flash[k] * 1.5);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E choose a colour · SPACE shines it · only the exact colour lifts the electron a step',
    metric: () => `ON THEIR STEP ${done.filter(Boolean).length}/3`,
    part: () => `lift ${kit.your()} electron`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        const want = PHOTON.findIndex((p) => Math.abs(p - gap(k)) < 1e-6);
        if (pick[k] !== want) return { to: S[k], tap: 'KeyE' };
        return { to: S[k], tap: 'Space' };
      }
      return null;
    },
  };
};

/** Stern–Gerlach: a magnet sorts spins into up and down, never in between. */
const spin: PuzzleFactory = (kit) => {
  const S = stations(3, 6.5);
  const want: number[][] = [];
  const have: number[][] = [];
  for (let k = 0; k < 3; k++) {
    const w = [0, 1, 2].map(() => (kit.rand() < 0.5 ? 1 : 0));
    // start with at least two of the three the wrong way
    const h = w.map((b, i) => (i === k % 3 ? b : 1 - b));
    want.push(w);
    have.push(h);
  }
  const state = partNumbers(kit, have.map((h) => h[0] + h[1] * 2 + h[2] * 4), 's');
  const sel = [0, 0, 0];
  const done = doneFlags(kit);
  const bit = (k: number, i: number) => (state[k] >> i) & 1;
  const sparks: THREE.Mesh[][] = [];
  const marks: THREE.Mesh[][] = [];
  const cursor: THREE.Mesh[] = [];
  S.forEach(([x, z], k) => {
    pad(kit.group, x, z, 1.1);
    // the magnet, and the screen behind it
    const sx = x * 1.55;
    const sz = z * 1.55;
    const magnet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x9aa3c7, metalness: 0.6, roughness: 0.4 }));
    magnet.position.set(x * 1.25, 2.4, z * 1.25);
    kit.group.add(magnet);
    const row: THREE.Mesh[] = [];
    const mrow: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      row.push(orb(kit.group, 0.22, WHITE));
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: GOLD }));
      m.position.set(sx + (i - 1) * 0.7, want[k][i] ? 3.4 : 1.4, sz);
      kit.group.add(m);
      mrow.push(m);
    }
    sparks.push(row);
    marks.push(mrow);
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 20), new THREE.MeshBasicMaterial({ color: WHITE }));
    kit.group.add(c);
    cursor.push(c);
  });
  return {
    controls: `<strong>Q / E</strong> Choose a spark · <strong>SPACE</strong> Flip its spin · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) sel[k] = (sel[k] + d + 3) % 3;
          if (tapped(input)) {
            state[k] ^= 1 << sel[k];
            kit.audio.playPulse(bit(k, sel[k]) ? 660 : 440, 0.08, 'sine');
            if ([0, 1, 2].every((i) => bit(k, i) === want[k][i])) {
              done[k] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
            }
          }
        }
        const [x, z] = S[k];
        for (let i = 0; i < 3; i++) {
          // each spark flies through the magnet and lands high (up) or low (down)
          const up = bit(k, i) === 1;
          const f = (t * 0.6 + i * 0.33) % 1;
          const px = x * (1 + 0.55 * f) + (i - 1) * 0.7;
          const pz = z * (1 + 0.55 * f);
          const py = 2.4 + (f > 0.45 ? (up ? 1 : -1) * (f - 0.45) * 1.8 : 0);
          sparks[k][i].position.set(px, py, pz);
          setColour(sparks[k][i], done[k] ? GREEN : kit.colour(k));
          setColour(marks[k][i], bit(k, i) === want[k][i] ? GREEN : GOLD);
        }
        cursor[k].visible = !done[k];
        cursor[k].position.set(x + (sel[k] - 1) * 0.7, 1.4, z);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E choose a spark · SPACE flips its spin · match the gold marks: high is up, low is down',
    metric: () => `SORTED ${done.filter(Boolean).length}/3`,
    part: () => `set ${kit.your()} spins`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        if (bit(k, sel[k]) !== want[k][sel[k]]) return { to: S[k], tap: 'Space' };
        return { to: S[k], tap: 'KeyE' };
      }
      return null;
    },
  };
};

/**
 * Heisenberg (1927): the more exactly a point is pinned down, the more its speed spreads out
 * (Δx · Δp ≥ ħ/2). Each part has a gate (how sharply it must be pinned) and a speed limit (how far
 * its speed may spread): only a narrow band of pinning satisfies both.
 */
const uncertainty: PuzzleFactory = (kit) => {
  const S = stations(3, 6.5);
  const STEP = 0.05;
  const SPECS: [number, number][] = [[0.6, 1.0], [0.9, 0.7], [0.35, 1.6]]; // [gate Δx ≤, speed Δp ≤]
  const spec = SPECS.map((x) => x);
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [spec[i], spec[j]] = [spec[j], spec[i]];
  }
  const dp = (dx: number) => 1 / (2 * dx);
  const okAt = (k: number, i: number) => i * STEP <= spec[k][0] + 1e-9 && dp(i * STEP) <= spec[k][1] + 1e-9;
  const idx = partNumbers(kit, [30, 30, 30], 'dx');
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const blur = S.map(() => orb(kit.group, 1, WHITE, 0.35));
  const fans = S.map(() => [beam(kit.group, WHITE, 0.8, 0.05), beam(kit.group, WHITE, 0.8, 0.05)]);
  S.forEach(([x, z], k) => {
    pad(kit.group, x, z, 1.1);
    // the gate the blur must fit through, and the speed limit the spread must stay inside
    const gate = new THREE.Mesh(new THREE.TorusGeometry(spec[k][0], 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: GOLD }));
    gate.position.set(x * 1.4, 2.4, z * 1.4);
    gate.rotation.y = Math.atan2(x, z);
    kit.group.add(gate);
    const lim = new THREE.Mesh(new THREE.TorusGeometry(spec[k][1] * 1.6, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0x7cc8ff }));
    lim.rotation.x = Math.PI / 2;
    lim.position.set(x * 1.4, 0.06, z * 1.4);
    kit.group.add(lim);
    label(kit.group, `Δx ≤ ${spec[k][0]} · Δp ≤ ${spec[k][1]}`, x * 1.4, 4.0, z * 1.4, '#ffd23a', 2.8);
  });
  return {
    controls: `<strong>Q / E</strong> Pin it tighter / looser · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) {
            idx[k] = Math.max(1, Math.min(40, idx[k] + d));
            kit.audio.playPulse(200 + 600 / idx[k], 0.05, 'triangle');
          }
        }
        if (!done[k] && kit.mine(k)) {
          fill[k] = okAt(k, idx[k]) ? fill[k] + dt : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        const dx = idx[k] * STEP;
        const [x, z] = S[k];
        blur[k].position.set(x * 1.4, 2.4 + Math.sin(t * 9 + k) * 0.03, z * 1.4);
        blur[k].scale.setScalar(dx);
        setColour(blur[k], done[k] ? GREEN : kit.colour(k), 0.4);
        // the spread of speeds: a fan of arrows, wider when the point is pinned tighter
        const spread = Math.min(4, dp(dx) * 1.6);
        fans[k].forEach((f, i) => {
          const a = t * 2 + i * Math.PI;
          aimBeam(f, x * 1.4, 0.1, z * 1.4, x * 1.4 + Math.cos(a) * spread, 0.1, z * 1.4 + Math.sin(a) * spread);
          setColour(f, dp(dx) > spec[k][1] ? RED : done[k] ? GREEN : kit.colour(k), 0.8);
        });
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E pin your point tighter or looser · it must fit its gold gate, and its spread of speeds (the spinning arrow) must stay inside the blue ring',
    metric: () => `PINNED JUST RIGHT ${done.filter(Boolean).length}/3`,
    part: () => `pin ${kit.your()} point`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        let want = 1;
        while (want < 40 && !okAt(k, want)) want++;
        return dialTo(me, S[k], idx[k], want);
      }
      return null;
    },
  };
};

/**
 * Neutrino oscillation (Super-Kamiokande 1998): a neutrino is almost a point, yet as it travels it
 * changes which kind it is, round and round, at a rate set by its mass. Choose where your detector
 * stands (Q / E) so the neutrino arrives as your kind, then switch it on (SPACE).
 */
const neutrino: PuzzleFactory = (kit) => {
  const S = stations(3, 4.5);
  const KINDS = [0xff8a3d, 0x4ade80, 0x60a5fa];
  const KIND_NAMES = ['ELECTRON', 'MUON', 'TAU'];
  const STEP = 0.5;
  const lambda = [2.4, 3.1, 3.9].map((l) => l + kit.rand() * 0.3);
  const want = [0, 1, 2].map(() => Math.floor(kit.rand() * 3));
  const kindAt = (k: number, L: number) => Math.floor(3 * ((L / lambda[k]) % 1));
  const dist = partNumbers(kit, [4, 4, 4], 'L');
  const done = doneFlags(kit);
  const dirs = S.map(([x, z]) => [x / 4.5, z / 4.5] as [number, number]);
  const dots = S.map(() => Array.from({ length: 10 }, () => orb(kit.group, 0.14, WHITE)));
  const detectors = S.map(() => box(kit.group, 0.8, 0.8, 0.8, WHITE));
  S.forEach(([x, z], k) => {
    pad(kit.group, x, z, 1.0);
    label(kit.group, `CATCH A ${KIND_NAMES[want[k]]} NEUTRINO`, x, 3.0, z, `#${KINDS[want[k]].toString(16).padStart(6, '0')}`, 3.4);
  });
  const source = orb(kit.group, 0.6, 0xfff2b0);
  source.position.set(0, 1, 0);
  return {
    controls: `<strong>Q / E</strong> Detector nearer / further · <strong>SPACE</strong> Switch it on · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) dist[k] = Math.max(1, Math.min(16, dist[k] + d));
          if (tapped(input)) {
            const got = kindAt(k, dist[k] * STEP);
            if (got === want[k]) {
              done[k] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
            } else {
              kit.toast(`It arrived as a ${KIND_NAMES[got]} neutrino`);
              kit.audio.playErrorThud();
            }
          }
        }
        const L = dist[k] * STEP;
        const [dx, dz] = dirs[k];
        const R0 = 1.2;
        // neutrinos fly out from the source, changing colour as they go
        dots[k].forEach((o, i) => {
          const s = (((t * 1.6 + i * 0.7) % 8.5) + 8.5) % 8.5;
          o.visible = s < L;
          o.position.set(dx * (R0 + s), 1, dz * (R0 + s));
          setColour(o, KINDS[kindAt(k, s)]);
        });
        detectors[k].position.set(dx * (R0 + L), 0.6, dz * (R0 + L));
        setColour(detectors[k], done[k] ? GREEN : KINDS[kindAt(k, L)]);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Neutrinos change kind as they fly · Q / E move your detector · SPACE when it would catch your kind',
    metric: () => `CAUGHT ${done.filter(Boolean).length}/3`,
    part: () => `place ${kit.your()} detector`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        let w = 1;
        while (w < 16 && kindAt(k, w * STEP) !== want[k]) w++;
        if (dist[k] !== w) return dialTo(me, S[k], dist[k], w);
        return goTap(me, S[k], 'Space');
      }
      return null;
    },
  };
};

/**
 * Bosons and fermions (Bose 1924, Einstein 1925; Pauli 1925, Fermi 1926). Point particles come in
 * two kinds: bosons happily all share the lowest level; fermions never share a state, so at most
 * two (spin up and down) fit on a level. Settle your three particles as low as they can go.
 */
const statistics: PuzzleFactory = (kit) => {
  const S = stations(3, 6.5);
  const LEVELS = 4;
  const kind = [0, 1, 0].map((x) => x);
  if (kit.rand() < 0.5) [kind[0], kind[1]] = [kind[1], kind[0]];
  // three particles per part, each on a level (start at the top)
  const level = partNumbers(kit, [0, 1, 2].map(() => 0), 'lv'); // packed: 3 levels in base 4
  const unpack = (k: number) => [level[k] % 4, Math.floor(level[k] / 4) % 4, Math.floor(level[k] / 16) % 4];
  const pack = (l: number[]) => l[0] + l[1] * 4 + l[2] * 16;
  for (let k = 0; k < 3; k++) level[k] = pack([3, 3, 3]);
  const sel = [0, 0, 0];
  const done = doneFlags(kit);
  const ground = (k: number) => (kind[k] === 0 ? 0 : 1); // lowest total: bosons 0+0+0, fermions 0+0+1
  const total = (k: number) => unpack(k).reduce((a, b) => a + b, 0);
  const balls = S.map(() => [0, 1, 2].map(() => orb(kit.group, 0.26, WHITE)));
  const cursor = S.map(() => ring(kit.group, 0, 0, 0.4, WHITE, 0.9, 0.05));
  S.forEach(([x, z], k) => {
    pad(kit.group, x, z, 1.1);
    for (let l = 0; l < LEVELS; l++) {
      const shelf = box(kit.group, 2.4, 0.08, 0.5, 0x6b7399);
      shelf.position.set(x * 1.4, 0.6 + l * 0.9, z * 1.4);
      shelf.rotation.y = Math.atan2(x, z) + Math.PI / 2;
    }
    label(kit.group, kind[k] === 0 ? 'BOSONS: THEY SHARE' : 'FERMIONS: NEVER MORE THAN 2 A LEVEL', x * 1.4, 4.6, z * 1.4, '#ffd23a', 3.6);
  });
  return {
    controls: `<strong>Q / E</strong> Choose a particle · <strong>SPACE</strong> Drop it a level · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        const l = unpack(k);
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) sel[k] = (sel[k] + d + 3) % 3;
          if (tapped(input)) {
            const to = l[sel[k]] - 1;
            const crowd = l.filter((x, i) => i !== sel[k] && x === to).length;
            if (to < 0) kit.toast('Already on the lowest level');
            else if (kind[k] === 1 && crowd >= 2) {
              kit.toast('Two fermions are already there (one spin up, one down): no room for a third');
              kit.audio.playErrorThud();
            } else {
              l[sel[k]] = to;
              level[k] = pack(l);
              kit.audio.playPulse(300 + (3 - to) * 120, 0.08, 'sine');
              if (total(k) === ground(k)) {
                done[k] = true;
                kit.audio.playPulse(880, 0.14, 'sine');
              }
            }
          }
        }
        const [x, z] = S[k];
        const side = [Math.cos(Math.atan2(x, z)), -Math.sin(Math.atan2(x, z))];
        const L2 = unpack(k);
        balls[k].forEach((b, i) => {
          const same = L2.slice(0, i).filter((v) => v === L2[i]).length;
          const off = (same - 0.5) * 0.6;
          b.position.set(x * 1.4 + side[0] * off, 0.9 + L2[i] * 0.9 + Math.sin(t * 4 + i) * 0.03, z * 1.4 + side[1] * off);
          setColour(b, done[k] ? GREEN : kit.colour(k));
        });
        cursor[k].visible = !done[k];
        const c = balls[k][sel[k]].position;
        cursor[k].position.set(c.x, c.y + 0.35, c.z);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E choose a particle · SPACE drops it a level · settle all three as low as their kind allows',
    metric: () => `SETTLED ${done.filter(Boolean).length}/3`,
    part: () => `settle ${kit.your()} particles`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        const l = unpack(k);
        const canDrop = (i: number) => l[i] > 0 && !(kind[k] === 1 && l.filter((x, j) => j !== i && x === l[i] - 1).length >= 2);
        // the highest particle that can still drop
        let best = -1;
        for (let i = 0; i < 3; i++) if (canDrop(i) && (best < 0 || l[i] > l[best])) best = i;
        if (best < 0) return null;
        if (sel[k] !== best) return { to: S[k], tap: 'KeyE' };
        return { to: S[k], tap: 'Space' };
      }
      return null;
    },
  };
};

export const D0: Record<string, PuzzleFactory> = { resonance, energyLadder, spin, uncertainty, neutrino, statistics };
export { RED };
