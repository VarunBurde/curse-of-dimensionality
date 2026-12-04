import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
import {
  ARENA_R,
  PuzzleFactory,
  aimBeam,
  beam,
  bools,
  clamp,
  held,
  near,
  num,
  nums,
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
  WHITE,
} from './kit';
import { box, dialTo, doneFlags, goTap, label, partNumbers, qe, shuffle, stations } from './kit';

// ─────────────────────────── 10D · the hidden and curled ───────────────────────────

/** Touch each string at its harmonic node: ½, ⅓ or ¼ of the way along (shown by its standing wave). */
const harmonics: PuzzleFactory = (kit) => {
  const X0 = -9;
  const LEN = 18;
  const rows = [-5, 0, 5];
  const loops = shuffle(kit, [2, 3, 4]);
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  rows.forEach((z) => {
    pillar(kit.group, X0, z, 1.4, 0x6b5a3a, 0.15);
    pillar(kit.group, X0 + LEN, z, 1.4, 0x6b5a3a, 0.15);
    for (let f = 1; f < 12; f++) {
      const m = beam(kit.group, DIM, 0.6, 0.03);
      aimBeam(m, X0 + (LEN * f) / 12, 0.05, z - 0.6, X0 + (LEN * f) / 12, 0.05, z + 0.6);
    }
  });
  const SEG = 48;
  const waves = rows.map(() => Array.from({ length: SEG }, () => beam(kit.group, WHITE, 0.9, 0.04)));
  return {
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        const z = rows[k];
        for (let s = 0; s < SEG; s++) {
          const f0 = s / SEG;
          const f1 = (s + 1) / SEG;
          const amp = done[k] ? 0.05 : 0.5 * Math.sin(t * 8);
          const y0 = 1.2 + amp * Math.sin(Math.PI * loops[k] * f0);
          const y1 = 1.2 + amp * Math.sin(Math.PI * loops[k] * f1);
          aimBeam(waves[k][s], X0 + f0 * LEN, y0, z, X0 + f1 * LEN, y1, z);
          setColour(waves[k][s], done[k] ? GREEN : kit.colour(k), 0.9);
        }
        if (!done[k] && kit.mine(k) && tapped(input) && Math.abs(me.z - z) < 1.2) {
          const node = X0 + LEN / loops[k];
          if (Math.abs(me.x - node) < 0.6) {
            done[k] = true;
            kit.audio.playPulse(220 * loops[k], 0.16, 'sine');
          } else kit.audio.playErrorThud();
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Count the loops in your string’s wave: touch it (SPACE) where the first loop ends',
    metric: () => `HARMONICS ${done.filter(Boolean).length}/3`,
    part: () => `sound ${kit.your()} string`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot: [number, number] = [X0 + LEN / loops[k], rows[k] + 0.6];
        return near(me, spot[0], spot[1], 0.3) ? { to: spot, tap: 'Space' } : { to: spot };
      }
      return null;
    },
  };
};

/** A world that wraps round like a donut: chase your runaway spark. */
const donutWorld: PuzzleFactory = (kit) => {
  const HALF = 9;
  const wrapC = (v: number) => wrap(v + HALF, HALF * 2) - HALF;
  const tdist = (a: number, b: number) => {
    const d = Math.abs(a - b) % (HALF * 2);
    return Math.min(d, HALF * 2 - d);
  };
  const sx = [0, 0, 0];
  const sz = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    [sx[k], sz[k]] = polar(5, (k / 3) * Math.PI * 2);
    kit.field(`x${k}`, 'any', () => sx[k], (v) => (sx[k] = num(v, sx[k])));
    kit.field(`z${k}`, 'any', () => sz[k], (v) => (sz[k] = num(v, sz[k])));
  }
  const caught = [false, false, false];
  kit.field('caught', 'max', () => caught.slice(), (v) => bools(v, caught, true));
  // the square world and its edges (which join)
  for (const [a, b, c, d] of [[-HALF, -HALF, HALF, -HALF], [HALF, -HALF, HALF, HALF], [HALF, HALF, -HALF, HALF], [-HALF, HALF, -HALF, -HALF]]) {
    const m = beam(kit.group, 0xb08aff, 0.8, 0.08);
    aimBeam(m, a, 0.1, b, c, 0.1, d);
  }
  const sparks = [0, 1, 2].map(() => orb(kit.group, 0.4, WHITE));
  const ghosts = [0, 1, 2].map(() => orb(kit.group, 0.4, WHITE, 0.3));
  return {
    start: [0, 6],
    move(dt, input, me) {
      const [x, z] = stick(input);
      const len = Math.hypot(x, z) || 1;
      me.x = wrapC(me.x + (x / len) * 7 * dt);
      me.z = wrapC(me.z + (z / len) * 7 * dt);
      return true;
    },
    update(dt, t, _input, me) {
      for (let k = 0; k < 3; k++) {
        if (!caught[k] && kit.mine(k)) {
          // it runs straight away from you along the shortest way round, a little slower than you
          let dx = sx[k] - me.x;
          let dz = sz[k] - me.z;
          if (Math.abs(dx) > HALF) dx -= Math.sign(dx) * HALF * 2;
          if (Math.abs(dz) > HALF) dz -= Math.sign(dz) * HALF * 2;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 6) {
            sx[k] = wrapC(sx[k] + (dx / d) * 5.2 * dt + Math.sin(t * 2 + k) * 0.8 * dt);
            sz[k] = wrapC(sz[k] + (dz / d) * 5.2 * dt + Math.cos(t * 2 + k) * 0.8 * dt);
          }
          if (tdist(sx[k], me.x) < 0.9 && tdist(sz[k], me.z) < 0.9) {
            caught[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
        sparks[k].visible = !caught[k];
        sparks[k].position.set(sx[k], 0.7, sz[k]);
        setColour(sparks[k], kit.colour(k));
        // its echo across the nearest edge, so you can see it come round
        ghosts[k].visible = !caught[k] && (Math.abs(sx[k]) > HALF - 2 || Math.abs(sz[k]) > HALF - 2);
        ghosts[k].position.set(Math.abs(sx[k]) > HALF - 2 ? sx[k] - Math.sign(sx[k]) * HALF * 2 : sx[k], 0.7, Math.abs(sz[k]) > HALF - 2 ? sz[k] - Math.sign(sz[k]) * HALF * 2 : sz[k]);
        setColour(ghosts[k], kit.colour(k), 0.3);
      }
      return caught.every(Boolean);
    },
    prompt: () => 'Off one edge, on at the other · catch your spark',
    metric: () => `CAUGHT ${caught.filter(Boolean).length}/3`,
    part: () => `catch ${kit.your()} spark`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!caught[k]) return { to: [sx[k], sz[k]] };
      return null;
    },
  };
};

/** Kaluza–Klein: a wave round a curled circle must fit a whole number of times; smaller circle, heavier particle. */
const kkTower: PuzzleFactory = (kit) => {
  const S = stations(3, 8);
  const R = [1, 2, 3];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [R[i], R[j]] = [R[j], R[i]];
  }
  const M = 2;
  const want = R.map((r) => M * r);
  const mode = partNumbers(kit, [1, 1, 1], 'n');
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const N = 40;
  const waves = S.map(() => Array.from({ length: N }, () => orb(kit.group, 0.09, WHITE)));
  const bars = S.map(([x, z]) => {
    const cur = box(kit.group, 0.35, 1, 0.35, WHITE, true);
    const goal = box(kit.group, 0.35, M * 1.2, 0.35, GOLD, true);
    cur.position.set(x * 1.35 - 0.3, 0, z * 1.35);
    goal.position.set(x * 1.35 + 0.3, M * 0.6, z * 1.35);
    return cur;
  });
  S.forEach(([x, z], k) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.8 * R[k], 0.03, 6, 60), new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.4 }));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 1.4, z);
    kit.group.add(m);
  });
  const spots = S.map(([x, z]) => [x * 1.35, z * 1.35 + 1.4] as [number, number]);
  spots.forEach(([x, z]) => pad(kit.group, x, z, 0.8));
  return {
    controls: '<strong>Q / E</strong> Fewer / more waves round the circle',
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, spots[k][0], spots[k][1], 1.4)) {
          const d = qe(input);
          if (d !== 0) {
            mode[k] = clamp(mode[k] + d, 1, 8);
            kit.audio.playPulse(200 + (mode[k] / R[k]) * 120, 0.06, 'sine');
          }
        }
        // only whole waves fit round the circle: n of them, each 2πR/n long
        const rr = 0.8 * R[k];
        waves[k].forEach((o, i) => {
          const a = (i / N) * Math.PI * 2;
          const r = rr + 0.22 * Math.sin(mode[k] * a + t * 3);
          o.position.set(S[k][0] + Math.cos(a) * r, 1.4, S[k][1] + Math.sin(a) * r);
          setColour(o, done[k] ? GREEN : kit.colour(k));
        });
        const mass = mode[k] / R[k];
        bars[k].scale.y = Math.max(0.05, mass * 1.2);
        bars[k].position.y = (mass * 1.2) / 2;
        setColour(bars[k], done[k] ? GREEN : kit.colour(k));
        if (!done[k] && kit.mine(k)) {
          fill[k] = mode[k] === want[k] ? fill[k] + dt : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E change how many waves fit round your circle · make its particle weigh the gold amount',
    metric: () => `WEIGHED ${done.filter(Boolean).length}/3`,
    part: () => `tune ${kit.your()} circle`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) if (!done[k]) return dialTo(me, spots[k], mode[k], want[k]);
      return null;
    },
  };
};

/** Winding: walk round your post and the string wraps round the curl; clockwise counts up. */
const winding: PuzzleFactory = (kit) => {
  const S = stations(3, 7);
  const goal = [2, -1, 1];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [goal[i], goal[j]] = [goal[j], goal[i]];
  }
  const TAU = Math.PI * 2;
  const wound = partNumbers(kit, [0, 0, 0], 'w');
  const done = doneFlags(kit);
  let lastA: number | null = null;
  let lastK = -1;
  const coils = S.map(([x, z]) =>
    Array.from({ length: 3 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: WHITE }));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, 0.6 + i * 0.35, z);
      kit.group.add(m);
      return m;
    })
  );
  const strings = S.map(() => beam(kit.group, WHITE, 0.8, 0.03));
  const goalPips = S.map(([x, z], k) =>
    Array.from({ length: Math.abs(goal[k]) }, (_, i) => {
      const m = orb(kit.group, 0.14, GOLD);
      m.position.set(x + (i - (Math.abs(goal[k]) - 1) / 2) * 0.4, 2.6, z);
      return m;
    })
  );
  S.forEach(([x, z], k) => {
    pillar(kit.group, x, z, 2, 0x6b5a3a, 0.35);
    ring(kit.group, x, z, 2.5, WHITE, 0.25, 0.04);
    label(kit.group, goal[k] > 0 ? `↻ ${goal[k]} clockwise` : `↺ ${-goal[k]} the other way`, x, 3.3, z, '#ffd23a', 2.6);
  });
  return {
    controls: '<strong>WALK</strong> round your post · <strong>SPACE</strong> Tie it off',
    update(_dt, _t, input, me) {
      let k = -1;
      for (let j = 0; j < 3; j++) if (!done[j] && kit.mine(j) && near(me, S[j][0], S[j][1], 4.5)) k = j;
      if (k >= 0) {
        const a = Math.atan2(me.z - S[k][1], me.x - S[k][0]);
        if (lastA !== null && lastK === k && Math.hypot(me.x - S[k][0], me.z - S[k][1]) > 0.8) {
          wound[k] += Math.atan2(Math.sin(a - lastA), Math.cos(a - lastA)) / TAU;
        }
        lastA = a;
        lastK = k;
        if (tapped(input)) {
          if (Math.abs(wound[k] - goal[k]) < 0.25) {
            done[k] = true;
            wound[k] = goal[k];
            kit.audio.playPulse(880, 0.14, 'sine');
          } else {
            kit.toast(`Wound ${wound[k] >= 0 ? '+' : ''}${wound[k].toFixed(1)} times: it slips off`);
            wound[k] = 0;
            kit.audio.playErrorThud();
          }
        }
      } else {
        // walked away: the string slips off its curl
        for (let j = 0; j < 3; j++) if (!done[j] && kit.mine(j) && lastK === j) wound[j] = 0;
        lastA = null;
        lastK = -1;
      }
      for (let j = 0; j < 3; j++) {
        const turns = Math.round(wound[j]);
        coils[j].forEach((c, i) => {
          c.visible = i < Math.abs(turns);
          setColour(c as THREE.Mesh, done[j] ? GREEN : turns > 0 ? kit.colour(j) : 0x9b7bff);
        });
        const on = lastK === j && !done[j];
        strings[j].visible = on;
        if (on) aimBeam(strings[j], S[j][0], 1, S[j][1], me.x, 1, me.z);
        setColour(strings[j], kit.colour(j));
        goalPips[j].forEach((p) => setColour(p, done[j] ? GREEN : GOLD));
      }
      return done.every(Boolean);
    },
    prompt: () => (lastK >= 0 ? `Wound ${wound[lastK] >= 0 ? '+' : ''}${wound[lastK].toFixed(1)} of ${goal[lastK] > 0 ? '+' : ''}${goal[lastK]} · SPACE ties it off` : 'Walk round your post to wind the string · clockwise counts up'),
    metric: () => `WOUND ${done.filter(Boolean).length}/3`,
    part: () => `wind ${kit.your()} string`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const a = Math.atan2(me.z - S[k][1], me.x - S[k][0]);
        if (!near(me, S[k][0], S[k][1], 3.2)) return { to: [S[k][0] + 2.5, S[k][1]] };
        if (Math.abs(wound[k] - goal[k]) < 0.05) return { to: [me.x, me.z], tap: 'Space' };
        const na = a + Math.sign(goal[k] - wound[k]) * Math.min(0.15, Math.abs(goal[k] - wound[k]) * TAU);
        return { to: [S[k][0] + Math.cos(na) * 2.5, S[k][1] + Math.sin(na) * 2.5] };
      }
      return null;
    },
  };
};

/** T-duality: a circle of size R acts like one of size 1/R (here 4/R). Stand where your twin is the gold ring. */
const tDuality: PuzzleFactory = (kit) => {
  const S = stations(3, 7.5);
  const A = 4; // the string length squared (α′), in floor units
  const gold = [1.25, 2, 3.2];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [gold[i], gold[j]] = [gold[j], gold[i]];
  }
  const done = doneFlags(kit);
  const fill = [0, 0, 0];
  const mineR = [0, 0, 0];
  const torus = (r: number, colour: number, opacity: number) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 64), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity }));
    m.rotation.x = Math.PI / 2;
    m.scale.set(r, r, 1);
    kit.group.add(m);
    return m;
  };
  const yours = S.map(() => torus(1, WHITE, 0.5));
  const twins = S.map(() => torus(1, WHITE, 0.9));
  S.forEach(([x, z], k) => {
    const g = torus(gold[k], GOLD, 0.9);
    g.position.set(x, 0.1, z);
    const c = orb(kit.group, 0.18, WHITE);
    c.position.set(x, 0.3, z);
  });
  return {
    update(dt, _t, _input, me) {
      for (let k = 0; k < 3; k++) {
        const r = Math.hypot(me.x - S[k][0], me.z - S[k][1]);
        const here = kit.mine(k) && r < 4.6 && r > 0.4;
        if (here) mineR[k] = r;
        const R = mineR[k] || 4;
        const twin = Math.min(7, A / R);
        yours[k].position.set(S[k][0], 0.08, S[k][1]);
        yours[k].scale.set(R, R, 1);
        twins[k].position.set(S[k][0], 0.6, S[k][1]);
        twins[k].scale.set(twin, twin, 1);
        setColour(yours[k], kit.colour(k), 0.4);
        setColour(twins[k], done[k] ? GREEN : kit.colour(k), 0.9);
        if (!done[k] && here) {
          fill[k] = Math.abs(twin - gold[k]) < 0.12 * gold[k] ? fill[k] + dt / 1.5 : 0;
          if (fill[k] >= 1) {
            done[k] = true;
            kit.audio.playPulse(880, 0.14, 'sine');
          }
        }
      }
      return done.every(Boolean);
    },
    prompt: () => 'Your distance from the centre is your circle · its twin is 4 ÷ that · make the twin the gold ring',
    metric: () => `TWINNED ${done.filter(Boolean).length}/3`,
    part: () => `find ${kit.your()} circle’s twin`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!done[k]) return { to: [S[k][0] + A / gold[k], S[k][1]] };
      return null;
    },
  };
};

/**
 * Mirror symmetry (Greene & Plesser 1990; Candelas, de la Ossa, Green & Parkes 1991): two curled-up
 * shapes that look nothing alike can give exactly the same physics, if one's two kinds of holes are
 * the other's swapped. Six shapes, each showing its two hole counts: bring each to the altar with
 * its mirror twin. Every pair belongs to two different players.
 */
const mirrorPairs: PuzzleFactory = (kit) => {
  const PAIRS: [number, number][] = [[1, 4], [2, 7], [3, 5]];
  const shapes: [number, number][] = PAIRS.flatMap(([a, b]) => [[a, b], [b, a]] as [number, number][]);
  const owner = (i: number) => i % 3;
  const ALTARS = stations(3, 4);
  const home: [number, number][] = shapes.map((_, i) => {
    const a = (i / shapes.length) * Math.PI * 2 + 0.4;
    return [Math.cos(a) * 9.5, Math.sin(a) * 9.5];
  });
  const at = partNumbers(kit, shapes.map(() => -1), 'at');
  let carrying = -1;
  const meshes = shapes.map(([a, b]) => {
    const g = new THREE.Group();
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.4, 0.13, 64, 8, a + 1, b + 1), glowMat(WHITE));
    g.add(knot);
    kit.group.add(g);
    return { g, knot, pipsA: Array.from({ length: a }, () => orb(kit.group, 0.08, GOLD)), pipsB: Array.from({ length: b }, () => orb(kit.group, 0.08, 0x7cc8ff)) };
  });
  shapes.forEach(([a, b], i) => label(kit.group, `${a} · ${b}`, home[i][0], 2.6, home[i][1], '#ffffff', 1.4));
  ALTARS.forEach(([x, z]) => pad(kit.group, x, z, 1.2, GOLD, 0.35));
  const where = (i: number): [number, number] => {
    if (at[i] >= 0) {
      const mates = shapes.map((_, j) => j).filter((j) => at[j] === at[i]);
      const slot = mates.indexOf(i);
      const [x, z] = ALTARS[at[i]];
      return [x + (slot - 0.5) * 1.2, z];
    }
    return home[i];
  };
  const pairedAt = (alt: number) => {
    const here = shapes.map((_, j) => j).filter((j) => at[j] === alt);
    return here.length === 2 && shapes[here[0]][0] === shapes[here[1]][1] && shapes[here[0]][1] === shapes[here[1]][0];
  };
  return {
    controls: '<strong>SPACE</strong> Pick up a shape of your colour / set it on an altar',
    update(_dt, t, input, me) {
      if (tapped(input)) {
        if (carrying >= 0) {
          const alt = ALTARS.findIndex(([x, z]) => near(me, x, z, 1.6));
          if (alt >= 0) {
            if (shapes.filter((_, j) => at[j] === alt && j !== carrying).length >= 2) kit.toast('That altar is full');
            else {
              at[carrying] = alt;
              kit.audio.playPulse(pairedAt(alt) ? 880 : 440, 0.12, 'sine');
              if (!pairedAt(alt) && shapes.filter((_, j) => at[j] === alt).length === 2) kit.toast('Those two are not mirror twins: their hole counts are not swapped');
              carrying = -1;
            }
          }
        } else {
          for (let i = 0; i < shapes.length; i++) {
            const [x, z] = where(i);
            if (kit.mine(owner(i)) && near(me, x, z, 1.4)) {
              carrying = i;
              at[i] = -1;
              kit.audio.playPulse(520, 0.08, 'triangle');
              break;
            }
          }
        }
      }
      shapes.forEach((_, i) => {
        const m = meshes[i];
        const [x, z] = carrying === i ? [me.x, me.z] : where(i);
        const y = carrying === i ? 2.2 : 1.4;
        m.g.position.set(x, y, z);
        m.knot.rotation.set(t * 0.5, t * 0.7 + i, 0);
        const paired = at[i] >= 0 && pairedAt(at[i]);
        setColour(m.knot, paired ? GREEN : kit.colour(owner(i)));
        m.pipsA.forEach((p, j) => p.position.set(x - 0.5 + j * 0.2, y + 0.75, z));
        m.pipsB.forEach((p, j) => p.position.set(x - 0.5 + j * 0.2, y + 0.55, z));
      });
      return [0, 1, 2].every(pairedAt);
    },
    prompt: () => (carrying >= 0 ? `Carrying ${shapes[carrying].join(' · ')} · its twin has these swapped · SPACE on an altar` : 'Each shape shows its two kinds of holes (gold · blue) · bring each to an altar with its mirror twin'),
    metric: () => `MIRROR PAIRS ${[0, 1, 2].filter(pairedAt).length}/3`,
    part: () => `bring ${kit.your()} shapes to their twins`,
    bot(rank, me) {
      if (carrying >= 0) return goTap(me, ALTARS[Math.floor(carrying / 2)], 'Space', 0.8);
      for (let i = 0; i < shapes.length; i++) {
        if (!partsOf(rank, 3, kit.team()).includes(owner(i)) || at[i] === Math.floor(i / 2)) continue;
        return goTap(me, where(i), 'Space', 1.0);
      }
      return null;
    },
  };
};

// ─────────────────────────── 11D · universes ───────────────────────────

/** Universes with clocks at different speeds: put them in slots from slowest to fastest. */
const sortUniverses: PuzzleFactory = (kit) => {
  const n = 4;
  const speed = shuffle(kit, [0.6, 1.3, 2.1, 3.2]);
  const rankOf = speed.map((s) => speed.slice().sort((a, b) => a - b).indexOf(s));
  const home: [number, number][] = Array.from({ length: n }, (_, i) => polar(9.5, (i / n) * Math.PI * 2 + 0.4));
  const slots: [number, number][] = Array.from({ length: n }, (_, j) => [(j - 1.5) * 3.2, -3]);
  const loc = new Array(n).fill(-1); // −1 home, −2 carried, else slot
  for (let i = 0; i < n; i++) kit.field(`l${i}`, 'any', () => loc[i], (v) => (loc[i] = num(v, -1)));
  const owner = (i: number) => i % 3;
  slots.forEach(([x, z]) => ring(kit.group, x, z, 1.1, WHITE, 0.7, 0.08));
  const bubbles = home.map(() => new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), glowMat(WHITE, 0.35)));
  bubbles.forEach((b) => kit.group.add(b));
  const hands = home.map(() => beam(kit.group, 0xffffff, 1, 0.05));
  const posOf = (i: number, me: THREE.Vector3): [number, number, number] =>
    loc[i] === -2 ? (kit.mine(owner(i)) ? [me.x, 2.2, me.z] : [0, -20, 0]) : loc[i] >= 0 ? [slots[loc[i]][0], 1.2, slots[loc[i]][1]] : [home[i][0], 1.2, home[i][1]];
  const sorted = () => loc.every((l, i) => l === rankOf[i]);
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        const carrying = loc.findIndex((l, i) => l === -2 && kit.mine(owner(i)));
        if (carrying >= 0) {
          const j = slots.findIndex(([x, z]) => near(me, x, z, 1.3));
          loc[carrying] = j >= 0 && !loc.includes(j) ? j : -1;
          kit.audio.playPulse(500, 0.08, 'triangle');
        } else {
          const i = loc.findIndex((l, k) => l !== -2 && kit.mine(owner(k)) && near(me, posOf(k, me)[0], posOf(k, me)[2], 1.3));
          if (i >= 0) loc[i] = -2;
        }
      }
      for (let i = 0; i < n; i++) {
        const [x, y, z] = posOf(i, me);
        bubbles[i].position.set(x, y, z);
        setColour(bubbles[i], kit.colour(owner(i)), 0.35);
        const a = t * speed[i] * 2;
        aimBeam(hands[i], x, y, z, x + Math.sin(a) * 0.7, y + Math.cos(a) * 0.7, z);
      }
      return sorted();
    },
    prompt: () => 'Watch the clocks inside the universes · SPACE carries one · slots go slowest (left) to fastest (right)',
    metric: () => `IN ORDER ${loc.filter((l, i) => l === rankOf[i]).length}/${n}`,
    part: () => `carry ${kit.your()} universes`,
    bot(rank, me) {
      const carrying = loc.findIndex((l, i) => l === -2 && kit.owner(owner(i)) === rank);
      if (carrying >= 0) {
        const s = slots[rankOf[carrying]];
        return near(me, s[0], s[1], 0.5) ? { to: s, tap: 'Space' } : { to: s };
      }
      for (let i = 0; i < n; i++) {
        if (kit.owner(owner(i)) !== rank || loc[i] === rankOf[i] || loc[i] === -2) continue;
        const [x, , z] = posOf(i, me);
        return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      return null;
    },
  };
};

/** Twelve stones, each with as many rings as its dimension: step on them in order, 0 to 11. */
const remember: PuzzleFactory = (kit) => {
  const order = shuffle(kit, Array.from({ length: 12 }, (_, i) => i));
  const pos: [number, number][] = order.map((_, slot) => polar(slot % 2 ? 9.5 : 6, (slot / 12) * Math.PI * 2));
  const where = new Array(12).fill(0); // dimension → position index
  order.forEach((dim, slot) => (where[dim] = slot));
  let progress = 0;
  kit.field('prog', 'any', () => progress, (v) => (progress = num(v)));
  const tops = pos.map(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.4));
  order.forEach((dim, slot) => {
    const [x, z] = pos[slot];
    if (dim === 0) {
      const d = orb(kit.group, 0.15, WHITE);
      d.position.set(x, 0.5, z);
    }
    for (let r = 0; r < dim; r++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 20), glowMat(WHITE));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, 0.4 + r * 0.16, z);
      kit.group.add(m);
    }
  });
  const owner = (dim: number) => dim % 3;
  return {
    update(_dt, _t, input, me) {
      if (tapped(input) && progress < 12) {
        const slot = pos.findIndex(([x, z]) => near(me, x, z, 1));
        if (slot >= 0) {
          const dim = order[slot];
          if (dim === progress && kit.mine(owner(dim))) {
            progress += 1;
            kit.audio.playPulse(260 * Math.pow(2, progress / 12), 0.12, 'sine');
          } else if (dim !== progress && dim > progress - 1) {
            progress = 0;
            kit.audio.playErrorThud();
          }
        }
      }
      tops.forEach((m, slot) => setColour(m, order[slot] < progress ? GREEN : kit.colour(owner(order[slot])), order[slot] < progress ? 0.9 : 0.4));
      return progress >= 12;
    },
    prompt: () => `Each stone has as many rings as its dimension · step on them in order: next is ${progress}D`,
    metric: () => `CLIMBED ${progress}/12`,
    part: () => `step on ${kit.your()} stones`,
    bot(rank, me) {
      if (progress >= 12 || kit.owner(owner(progress)) !== rank) return null;
      const p = pos[where[progress]];
      return near(me, p[0], p[1], 0.5) ? { to: p, tap: 'Space' } : { to: p };
    },
  };
};

/** D-branes: open strings end on our sheet; closed loops (gravity) drift free into the bulk. */
const openClosed: PuzzleFactory = (kit) => {
  const PER = 3;
  const strings = Array.from({ length: 3 * PER }, (_, i) => ({ r: 3.5 + kit.rand() * 3.5, a0: kit.rand() * Math.PI * 2, w: (0.15 + kit.rand() * 0.2) * (i % 2 ? 1 : -1), k: i % 3 }));
  const loops = Array.from({ length: 4 }, () => ({ r: 8 + kit.rand() * 1.2, a0: kit.rand() * Math.PI * 2, w: 0.25 + kit.rand() * 0.2 }));
  const pinned: boolean[][] = [0, 1, 2].map(() => new Array(PER).fill(false));
  for (let k = 0; k < 3; k++) kit.field(`pin${k}`, 'any', () => pinned[k].slice(), (v) => Array.isArray(v) && v.forEach((b, i) => i < PER && (pinned[k][i] = b === true)));
  const S = stations(3, 11.5);
  const sheets = S.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2, 0.08), glowMat(WHITE, 0.25));
    m.position.set(x, 1.2, z);
    m.rotation.y = Math.atan2(x, z);
    kit.group.add(m);
    return m;
  });
  const sp = (j: number, t: number): [number, number] => {
    const s = strings[j];
    return [Math.cos(s.a0 + s.w * t) * s.r, Math.sin(s.a0 + s.w * t) * s.r];
  };
  const lp = (j: number, t: number): [number, number] => {
    const l = loops[j];
    return [Math.cos(l.a0 + l.w * t) * l.r, Math.sin(l.a0 + l.w * t) * l.r];
  };
  const segs = strings.map(() => ({ line: beam(kit.group, WHITE, 0.9, 0.05), ends: [orb(kit.group, 0.13, WHITE), orb(kit.group, 0.13, WHITE)] }));
  const loopMeshes = loops.map(() => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 28), glowMat(WHITE, 0.9));
    kit.group.add(m);
    return m;
  });
  const idx = (k: number, i: number) => i * 3 + k;
  let tNow = 0;
  /** After a knock you have a moment to get clear (one touch costs one string, not one a frame). */
  let knockedAt = -9;
  return {
    controls: '<strong>SPACE</strong> Pin an open string to your sheet',
    update(_dt, t, input, me) {
      tNow = t;
      for (let j = 0; j < loops.length; j++) {
        const [x, z] = lp(j, t);
        loopMeshes[j].position.set(x, 1.2, z);
        loopMeshes[j].rotation.set(t, t * 0.7, 0);
        if (near(me, x, z, 1.0) && t - knockedAt > 1.5) {
          // a closed loop knocks one of your pinned strings loose
          for (let k = 0; k < 3; k++) {
            if (!kit.mine(k)) continue;
            const i = pinned[k].lastIndexOf(true);
            if (i >= 0 && !pinned.every((p) => p.every(Boolean))) {
              pinned[k][i] = false;
              knockedAt = t;
              kit.toast('A closed loop knocked a string loose');
              kit.audio.playErrorThud();
              break;
            }
          }
        }
      }
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < PER; i++) {
          const j = idx(k, i);
          const seg = segs[j];
          if (pinned[k][i]) {
            // stuck to its sheet by both ends
            const [x, z] = S[k];
            const tx = -z / 11.5;
            const tz = x / 11.5;
            const o = (i - 1) * 0.7;
            aimBeam(seg.line, x + tx * o, 0.5, z + tz * o, x + tx * o, 1.9, z + tz * o);
            seg.ends[0].position.set(x + tx * o, 0.5, z + tz * o);
            seg.ends[1].position.set(x + tx * o, 1.9, z + tz * o);
          } else {
            const [x, z] = sp(j, t);
            const a = t * 1.3 + j;
            const dx = Math.cos(a) * 0.6;
            const dz = Math.sin(a) * 0.6;
            aimBeam(seg.line, x - dx, 1.1, z - dz, x + dx, 1.3, z + dz);
            seg.ends[0].position.set(x - dx, 1.1, z - dz);
            seg.ends[1].position.set(x + dx, 1.3, z + dz);
            if (kit.mine(k) && tapped(input) && near(me, x, z, 1.3)) {
              pinned[k][i] = true;
              input.justPressed.delete('Space');
              kit.audio.playPulse(520 + i * 80, 0.1, 'sine');
            }
          }
          setColour(seg.line, kit.colour(k));
          seg.ends.forEach((e) => setColour(e, kit.colour(k)));
        }
        setColour(sheets[k], kit.colour(k), 0.2 + 0.15 * pinned[k].filter(Boolean).length);
      }
      return pinned.every((p) => p.every(Boolean));
    },
    prompt: () => 'SPACE beside an open string of your colour pins it to your sheet · stay clear of the closed loops',
    metric: () => `PINNED ${pinned.flat().filter(Boolean).length}/${3 * PER}`,
    part: () => `pin ${kit.your()} strings`,
    bot(rank, me) {
      let best: [number, number] | null = null;
      let bd = 1e9;
      for (const k of partsOf(rank, 3, kit.team())) {
        for (let i = 0; i < PER; i++) {
          if (pinned[k][i]) continue;
          const p = sp(idx(k, i), tNow);
          const d = Math.hypot(p[0] - me.x, p[1] - me.z);
          if (d < bd) [bd, best] = [d, p];
        }
      }
      return best ? goTap(me, best, 'Space', 0.6) : null;
    },
  };
};

/** Randall–Sundrum: across the warped gap gravity fades fast; each step away roughly halves it. */
const warp: PuzzleFactory = (kit) => {
  const S0 = 2;
  const LEN = 9;
  const dirs = [0, 1, 2].map((k) => -Math.PI / 2 + (k * Math.PI * 2) / 3);
  const want = [2, 3, 5];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(kit.rand() * (i + 1));
    [want[i], want[j]] = [want[j], want[i]];
  }
  const done = doneFlags(kit);
  const railPt = (k: number, s: number): [number, number] => [Math.cos(dirs[k]) * (S0 + s), Math.sin(dirs[k]) * (S0 + s)];
  const sOf = (k: number, me: THREE.Vector3) => {
    const along = me.x * Math.cos(dirs[k]) + me.z * Math.sin(dirs[k]);
    const across = -me.x * Math.sin(dirs[k]) + me.z * Math.cos(dirs[k]);
    return Math.abs(across) < 1.4 && along > S0 - 0.8 && along < S0 + LEN + 0.8 ? along - S0 : null;
  };
  orb(kit.group, 0.9, 0xffc44a).position.set(0, 1.4, 0);
  const markers = dirs.map(() => orb(kit.group, 0.3, WHITE));
  const halvings = dirs.map((_, k) => {
    const [x, z] = railPt(k, -0.9);
    return Array.from({ length: 8 }, (_, i) => {
      const m = orb(kit.group, 0.11, WHITE);
      m.position.set(x, 0.5 + i * 0.3, z);
      return m;
    });
  });
  dirs.forEach((_, k) => {
    const [x0, z0] = railPt(k, 0);
    const [x1, z1] = railPt(k, LEN);
    const rail = beam(kit.group, WHITE, 0.4, 0.05);
    aimBeam(rail, x0, 0.1, z0, x1, 0.1, z1);
    // the bulk thins out: each sheet along the rail is half as strongly held as the last
    for (let s = 0; s <= LEN; s++) {
      const [x, z] = railPt(k, s);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2 * Math.pow(0.5, s / 2) + 0.15, 1.6), glowMat(WHITE, 0.12));
      m.position.set(x, 1.1, z);
      m.rotation.y = -dirs[k];
      kit.group.add(m);
    }
    const [gx, gz] = railPt(k, want[k]);
    ring(kit.group, gx, gz, 0.6, GOLD, 0.9, 0.08);
  });
  let myS = -1;
  let myK = -1;
  return {
    controls: '<strong>WALK</strong> along your rail · <strong>SPACE</strong> Fix your sheet here',
    update(_dt, t, input, me) {
      myS = -1;
      myK = -1;
      for (let k = 0; k < 3; k++) {
        const s = sOf(k, me);
        if (s !== null && kit.mine(k) && !done[k]) {
          myS = Math.max(0, s);
          myK = k;
          if (tapped(input)) {
            if (Math.abs(myS - want[k]) < 0.35) {
              done[k] = true;
              kit.audio.playPulse(880, 0.14, 'sine');
            } else {
              kit.toast(`Gravity here is 1/${Math.round(Math.pow(2, myS))} of the source: not the gold strength`);
              kit.audio.playErrorThud();
            }
          }
        }
        const sNow = done[k] ? want[k] : myK === k ? myS : 0;
        const [x, z] = railPt(k, sNow);
        markers[k].position.set(x, 0.6 + Math.sin(t * 3 + k) * 0.05, z);
        setColour(markers[k], done[k] ? GREEN : kit.colour(k));
        halvings[k].forEach((h, i) => {
          h.visible = i < Math.max(want[k], Math.round(sNow));
          setColour(h, i < want[k] ? (i < Math.round(sNow) ? GREEN : GOLD) : RED_SOFT);
        });
      }
      return done.every(Boolean);
    },
    prompt: () => (myK >= 0 ? `Gravity here: 1/${Math.round(Math.pow(2, myS))} of the source · gold is 1/${Math.pow(2, want[myK])} · SPACE fixes your sheet` : 'Walk out along your rail into the bulk · find where gravity is the gold strength'),
    metric: () => `SHEETS ${done.filter(Boolean).length}/3`,
    part: () => `place ${kit.your()} sheet`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) if (!done[k]) return goTap(me, railPt(k, want[k]), 'Space', 0.1);
      return null;
    },
  };
};
const RED_SOFT = 0xff8a7a;

/** Five string theories, one M-theory: build the bridges (T, S or a new 11th dimension). */
const dualityWeb: PuzzleFactory = (kit) => {
  // node: name, which theory its bridge reaches (-1: M in the middle), the right bridge, its owner part
  const NODES = [
    { name: 'TYPE IIA', to: -1, bridge: 2 },
    { name: 'TYPE IIB', to: 0, bridge: 0 },
    { name: 'E8 × E8 HETEROTIC', to: -1, bridge: 2 },
    { name: 'SO(32) HETEROTIC', to: 2, bridge: 0 },
    { name: 'TYPE I', to: 3, bridge: 1 },
  ];
  const BRIDGE = ['T · shrink a circle', 'S · swap strong and weak', 'M · grow an 11th dimension'];
  const BRIDGE_COLOUR = [0x38d8ff, 0xff5ad8, GOLD];
  const owner = (j: number) => j % 3;
  const pos = NODES.map((_, j) => [Math.cos(-Math.PI / 2 + (j * Math.PI * 2) / 5) * 8, Math.sin(-Math.PI / 2 + (j * Math.PI * 2) / 5) * 8] as [number, number]);
  const spot = pos.map(([x, z]) => [x * 1.28, z * 1.28] as [number, number]);
  const built = doneFlags(kit, NODES.length, 'built');
  const sel = NODES.map(() => 0);
  const m = orb(kit.group, 1.0, 0xffffff);
  m.position.set(0, 1.6, 0);
  label(kit.group, 'M-THEORY · 11D', 0, 3.2, 0, '#ffd23a', 3.2);
  const nodes = pos.map(([x, z], j) => {
    const o = orb(kit.group, 0.55, WHITE);
    o.position.set(x, 1.4, z);
    label(kit.group, NODES[j].name, x, 2.6, z, '#ffffff', 3);
    pad(kit.group, spot[j][0], spot[j][1], 0.8);
    return o;
  });
  const previews = spot.map(([x, z]) => {
    const o = orb(kit.group, 0.25, WHITE);
    o.position.set(x, 1.5, z);
    return o;
  });
  const links = NODES.map(() => beam(kit.group, WHITE, 0.9, 0.08));
  return {
    controls: '<strong>Q / E</strong> Choose a bridge · <strong>SPACE</strong> Build it',
    update(_dt, t, input, me) {
      for (let j = 0; j < NODES.length; j++) {
        const k = owner(j);
        if (!built[j] && kit.mine(k) && near(me, spot[j][0], spot[j][1], 1.3)) {
          const d = qe(input);
          if (d !== 0) sel[j] = (sel[j] + d + 3) % 3;
          if (d !== 0) kit.toast(BRIDGE[sel[j]]);
          if (tapped(input)) {
            if (sel[j] === NODES[j].bridge) {
              built[j] = true;
              kit.audio.playPulse(660 + j * 60, 0.12, 'sine');
            } else {
              kit.toast(`${BRIDGE[sel[j]].split(' · ')[0]} does not lead from ${NODES[j].name} towards M`);
              kit.audio.playErrorThud();
            }
          }
        }
        setColour(nodes[j], built[j] ? GREEN : kit.colour(k));
        setColour(previews[j], BRIDGE_COLOUR[sel[j]]);
        previews[j].visible = !built[j];
        links[j].visible = built[j];
        if (built[j]) {
          const [x, z] = pos[j];
          const [tx, tz] = NODES[j].to < 0 ? [0, 0] : pos[NODES[j].to];
          aimBeam(links[j], x, 1.4, z, tx, 1.4 + (NODES[j].to < 0 ? 0.2 : 0), tz);
          setColour(links[j], BRIDGE_COLOUR[NODES[j].bridge], 0.6 + 0.3 * Math.sin(t * 3 + j));
        }
      }
      const all = built.every(Boolean);
      m.scale.setScalar(all ? 1.3 + 0.1 * Math.sin(t * 4) : 1);
      return all;
    },
    prompt: () => 'Q / E choose a bridge (T, S or M) · SPACE builds it · every theory must reach M in the middle',
    metric: () => `BRIDGES ${built.filter(Boolean).length}/5`,
    part: () => `build ${kit.your()} bridges`,
    bot(rank, me) {
      for (let j = 0; j < NODES.length; j++) {
        if (built[j] || owner(j) !== rank % 3 || !kit.mine(owner(j))) continue;
        if (!near(me, spot[j][0], spot[j][1], 0.9)) return { to: spot[j] };
        if (sel[j] !== NODES[j].bridge) return { to: spot[j], tap: 'KeyE' };
        return { to: spot[j], tap: 'Space' };
      }
      for (let j = 0; j < NODES.length; j++) {
        if (built[j] || !kit.mine(owner(j))) continue;
        if (!near(me, spot[j][0], spot[j][1], 0.9)) return { to: spot[j] };
        if (sel[j] !== NODES[j].bridge) return { to: spot[j], tap: 'KeyE' };
        return { to: spot[j], tap: 'Space' };
      }
      return null;
    },
  };
};

/** Bubble universes appear and grow: catch yours when it is just the size of its gold ring. */
const bubbles: PuzzleFactory = (kit) => {
  const EVERY = 1.3;
  const LIFE = 3.6;
  const RING = 2.6;
  const NEED = 2;
  const seed = kit.rand() * 100;
  const hash = (j: number, s: number) => {
    const x = Math.sin(j * 12.9898 + s * 78.233 + seed) * 43758.5453;
    return x - Math.floor(x);
  };
  const where = (j: number): [number, number] => {
    const r = 3 + hash(j, 1) * 7;
    const a = hash(j, 2) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const born = (j: number) => j * EVERY;
  const size = (j: number, t: number) => 0.4 + 1.1 * (t - born(j));
  const caught = partNumbers(kit, [0, 0, 0], 'got');
  const lastCaught = [-1, -1, -1];
  const POOL = 4;
  const spheres = Array.from({ length: POOL }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), glowMat(WHITE, 0.22));
    kit.group.add(m);
    return m;
  });
  const rings = Array.from({ length: POOL }, () => ring(kit.group, 0, 0, RING, GOLD, 0.8, 0.07));
  const tally = [0, 1, 2].map((k) => {
    const [x, z] = stations(3, 12)[k];
    return Array.from({ length: NEED }, (_, i) => {
      const m = orb(kit.group, 0.22, DIM);
      m.position.set(x + (i - 0.5) * 0.6, 0.6, z);
      return m;
    });
  });
  const alive = (t: number) => {
    const out: number[] = [];
    const last = Math.floor(t / EVERY);
    for (let j = Math.max(0, last - 3); j <= last; j++) if (t - born(j) >= 0 && t - born(j) < LIFE) out.push(j);
    return out;
  };
  let tNow = 0;
  return {
    controls: '<strong>SPACE</strong> Catch the bubble you are in',
    update(_dt, t, input, me) {
      tNow = t;
      const live = alive(t);
      for (let i = 0; i < POOL; i++) {
        const j = live[i];
        spheres[i].visible = j !== undefined;
        rings[i].visible = j !== undefined;
        if (j === undefined) continue;
        const [x, z] = where(j);
        const r = size(j, t);
        spheres[i].position.set(x, 0, z);
        spheres[i].scale.setScalar(r);
        setColour(spheres[i], kit.colour(j % 3), Math.abs(r - RING) < 0.35 ? 0.45 : 0.2);
        rings[i].position.set(x, 0.05, z);
      }
      if (tapped(input)) {
        for (const j of live) {
          const k = j % 3;
          const [x, z] = where(j);
          if (!kit.mine(k) || caught[k] >= NEED || lastCaught[k] === j || !near(me, x, z, size(j, t))) continue;
          if (Math.abs(size(j, t) - RING) < 0.35) {
            caught[k] += 1;
            lastCaught[k] = j;
            kit.audio.playPulse(600 + caught[k] * 120, 0.12, 'sine');
          } else kit.audio.playPulse(200, 0.05, 'triangle');
          break;
        }
      }
      tally.forEach((row, k) => row.forEach((m, i) => setColour(m, i < caught[k] ? kit.colour(k) : DIM)));
      return caught.every((c) => c >= NEED);
    },
    prompt: () => 'Stand inside a bubble of your colour · SPACE just as it reaches its gold ring',
    metric: () => `CAUGHT ${caught.map((c) => Math.min(c, NEED)).join(' · ')} (of ${NEED} each)`,
    part: () => `catch ${kit.your()} universes`,
    bot(rank, me) {
      const t = tNow;
      let best = -1;
      for (const j of alive(t).concat([Math.floor(t / EVERY) + 1])) {
        const k = j % 3;
        if (!partsOf(rank, 3, kit.team()).includes(k) || caught[k] >= NEED || lastCaught[k] === j) continue;
        if (t - born(j) > (RING - 0.4) / 1.1 + 0.25) continue;
        if (best < 0 || born(j) < born(best)) best = j;
      }
      if (best < 0) return null;
      const spot = where(best);
      const ready = t >= born(best) && Math.abs(size(best, t) - RING) < 0.2;
      return ready ? { to: spot, tap: 'Space' } : { to: spot };
    },
  };
};

export const D10: Record<string, PuzzleFactory> = { kkTower, winding, tDuality, mirrorPairs, harmonics, donutWorld };
export const D11: Record<string, PuzzleFactory> = { openClosed, warp, dualityWeb, bubbles, sortUniverses, remember };
export { nums, DIM };
