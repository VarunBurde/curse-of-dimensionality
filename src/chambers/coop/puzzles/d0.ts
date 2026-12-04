import * as THREE from 'three';
import {
  PuzzleFactory,
  aimBeam,
  beam,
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

/** Count the lamp’s pulses; SPACE counts on your spot, E answers. */
const countPulses: PuzzleFactory = (kit) => {
  const S = stations(3, 6);
  const target = [0, 1, 2].map(() => 2 + Math.floor(kit.rand() * 4));
  const count = partNumbers(kit, [0, 0, 0], 'c');
  const done = doneFlags(kit);
  const lamps: THREE.Mesh[] = [];
  const pips: THREE.Mesh[][] = [];
  S.forEach(([x, z]) => {
    pad(kit.group, x, z, 1.1);
    pillar(kit.group, x * 1.45, z * 1.45, 1.6);
    const lamp = orb(kit.group, 0.55, WHITE);
    lamp.position.set(x * 1.45, 2.1, z * 1.45);
    lamps.push(lamp);
    pips.push(pipRow(kit.group, 9, x, 1.7, z));
  });
  const pulseOn = (k: number, t: number) => {
    const period = target[k] * 0.6 + 2.2;
    const p = (t + k * 1.3) % period;
    return p < target[k] * 0.6 && p % 0.6 < 0.3;
  };
  return {
    controls: `<strong>SPACE</strong> Count · <strong>E</strong> Answer · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        setColour(lamps[k], done[k] ? GREEN : pulseOn(k, t) ? kit.colour(k) : DIM);
        showPips(pips[k], done[k] ? 0 : count[k], kit.colour(k));
        if (done[k] || !kit.mine(k) || !near(me, S[k][0], S[k][1], 1.2)) continue;
        if (tapped(input)) {
          count[k] = (count[k] + 1) % 10;
          kit.audio.playPulse(300 + count[k] * 40, 0.1, 'triangle');
        } else if (tapped(input, 'KeyE')) {
          if (count[k] === target[k]) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          } else {
            count[k] = 0;
            kit.audio.playErrorThud();
          }
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Count your lamp’s pulses · tap SPACE that many times · E to answer',
    metric: () => `ANSWERED ${done.filter(Boolean).length}/3`,
    part: () => `count ${kit.your()} lamp`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        return goTap(me, S[k], count[k] === target[k] ? 'KeyE' : 'Space');
      }
      return null;
    },
  };
};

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

/** Shift when your light blinks until it beats with the gold heart. */
const phaseLock: PuzzleFactory = (kit) => {
  const STEPS = 12;
  const P = 1.2;
  const S = stations(3, 6.5);
  const off = partNumbers(kit, [0, 1, 2].map(() => 3 + Math.floor(kit.rand() * 7)), 'p');
  const fill = [0, 0, 0];
  const done = doneFlags(kit);
  const heart = orb(kit.group, 0.8, GOLD);
  heart.position.set(0, 2.2, 0);
  pillar(kit.group, 0, 0, 1.4, 0x6b5a3a, 0.2);
  const lights = S.map(([x, z]) => {
    pad(kit.group, x, z, 1.1);
    const l = orb(kit.group, 0.5, WHITE);
    l.position.set(x * 0.7, 2.2, z * 0.7);
    return l;
  });
  const rings = S.map(([x, z]) => ring(kit.group, x, z, 1.5, WHITE, 0.6));
  const blink = (t: number, steps: number) => ((t / P - steps / STEPS) % 1 + 1) % 1 < 0.18;
  return {
    controls: `<strong>Q / E</strong> Later / earlier · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(dt, t, input, me) {
      heart.scale.setScalar(blink(t, 0) ? 1.25 : 0.9);
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) {
            off[k] = (off[k] - d + STEPS) % STEPS; // Q: later (+), E: earlier (−)
            kit.audio.playPulse(500, 0.05, 'triangle');
          }
        }
        if (!done[k] && kit.mine(k)) {
          fill[k] = off[k] === 0 ? fill[k] + dt / 2 : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        const on = done[k] ? blink(t, 0) : blink(t, off[k]);
        setColour(lights[k], done[k] ? GREEN : on ? kit.colour(k) : DIM);
        lights[k].scale.setScalar(on ? 1.2 : 0.85);
        rings[k].scale.setScalar(0.3 + 0.7 * (done[k] ? 1 : fill[k]));
        setColour(rings[k], done[k] ? GREEN : kit.colour(k));
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E until your light blinks with the gold heart · then hold still',
    metric: () => `IN STEP ${done.filter(Boolean).length}/3`,
    part: () => `bring ${kit.your()} light into step`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, S[k][0], S[k][1], 0.9)) return { to: S[k] };
        if (off[k] === 0) return { to: S[k] };
        return { to: S[k], tap: off[k] <= STEPS / 2 ? 'KeyE' : 'KeyQ' };
      }
      return null;
    },
  };
};

/** Three notes over a drone: a sweet chord needs simple ratios, all at once. */
const chord: PuzzleFactory = (kit) => {
  // Just intonation, unison to octave
  const RATIOS: [number, number][] = [[1, 1], [16, 15], [9, 8], [6, 5], [5, 4], [4, 3], [45, 32], [3, 2], [8, 5], [5, 3], [9, 5], [15, 8], [2, 1]];
  const WANT = [4, 7, 12]; // 5:4 (a third), 3:2 (a fifth), 2:1 (an octave)
  const S = stations(3, 6.5);
  const note = partNumbers(kit, WANT.map((w, k) => (w + 3 + k * 2 + Math.floor(kit.rand() * 3)) % RATIOS.length), 'n');
  let together = 0;
  let solved = false;
  kit.field('solved', 'max', () => solved, (v) => (solved = solved || v === true));
  const ROOT = 196;
  const lights = S.map(([x, z]) => {
    pad(kit.group, x, z, 1.1);
    pillar(kit.group, x * 1.4, z * 1.4, 2.4, 0x6b5a3a, 0.14);
    const l = orb(kit.group, 0.5, WHITE);
    l.position.set(x * 1.4, 2.9, z * 1.4);
    return l;
  });
  // each pillar shows the ratio it wants: the top row of pips over the bottom row
  S.forEach(([x, z], k) => {
    const [a, b] = RATIOS[WANT[k]];
    pipRow(kit.group, a, x * 1.4, 3.9, z * 1.4, GOLD, 0.3, 0.1);
    pipRow(kit.group, b, x * 1.4, 3.55, z * 1.4, WHITE, 0.3, 0.1);
    label(kit.group, `${a}:${b}`, x * 1.4, 4.9, z * 1.4, '#ffd23a', 2.6);
  });
  const drone = orb(kit.group, 0.7, GOLD);
  drone.position.set(0, 1.6, 0);
  return {
    controls: `<strong>Q / E</strong> Note down / up · ${HOP}`,
    walk: '',
    move: pointMove(kit, S),
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!solved && kit.mine(k) && near(me, S[k][0], S[k][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) {
            note[k] = Math.max(0, Math.min(RATIOS.length - 1, note[k] + d));
            const [a, b] = RATIOS[note[k]];
            kit.audio.playTwoTones((ROOT * a) / b, ROOT, 0.7, 0.06);
          }
        }
        const right = note[k] === WANT[k];
        const [a, b] = RATIOS[note[k]];
        // the light pulses at its note’s rate relative to the drone: in tune, it lines up with it
        const beat = 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * (a / b));
        setColour(lights[k], solved ? GREEN : right ? kit.colour(k) : DIM, 0.35 + 0.65 * beat);
      }
      drone.scale.setScalar(0.9 + 0.1 * Math.sin(t * Math.PI * 2));
      if (!solved) {
        together = note.every((n, k) => n === WANT[k]) ? together + dt : 0;
        if (together > 1.2) {
          solved = true;
          kit.audio.playTwoTones(ROOT * 1.5, ROOT * 1.25, 1.6, 0.09);
        }
      }
      return solved;
    },
    prompt: () => 'Q / E to the ratio on your pillar · the chord sounds when all three are right together',
    metric: () => `IN TUNE ${note.filter((n, k) => n === WANT[k]).length}/3`,
    part: () => `tune ${kit.your()} note`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (note[k] === WANT[k]) continue;
        return dialTo(me, S[k], note[k], WANT[k]);
      }
      const mine = partsOf(rank, 3, kit.team());
      return mine.length ? { to: S[mine[0]] } : null;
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

export const D0: Record<string, PuzzleFactory> = { countPulses, resonance, phaseLock, chord, energyLadder, spin };
export { RED };
