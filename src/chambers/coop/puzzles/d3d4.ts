import * as THREE from 'three';
import { glowMat, mat } from '../../human/WorldKit';
import { buildTesseract } from '../Tesseract';
import {
  ARENA_R,
  PuzzleFactory,
  aimBeam,
  beam,
  bools,
  box,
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

/** 3D · Hanumān's tower (Tower of Hanoi). Each disc belongs to one player. */
const hanoi: PuzzleFactory = (kit) => {
  const pegX = [-6, 0, 6];
  const peg = [0, 0, 0]; // disc d (0 smallest) sits on peg[d]
  let lifted = -1;
  kit.field('peg', 'any', () => peg.slice(), (v) => nums(v, peg));
  kit.field('lift', 'any', () => lifted, (v) => (lifted = num(v, -1)));
  pegX.forEach((x, p) => {
    pillar(kit.group, x, 0, 3.4, p === 2 ? 0xb8902e : DIM, 0.12);
    pad(kit.group, x, 0, 2, p === 2 ? GOLD : WHITE, 0.3);
  });
  const discs = [0, 1, 2].map((d) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.8 + d * 0.5, 0.8 + d * 0.5, 0.4, 28), mat(0xffffff));
    kit.group.add(m);
    return m;
  });
  const top = (p: number) => {
    for (let d = 0; d < 3; d++) if (peg[d] === p && d !== lifted) return d;
    return -1;
  };
  const atPeg = (me: THREE.Vector3) => pegX.findIndex((x) => near(me, x, 0, 2));
  // Best next move from any position: breadth-first over the 27 states
  const plan = (): [number, number] | null => {
    const enc = (s: number[]) => s[0] + s[1] * 3 + s[2] * 9;
    const start = enc(peg);
    const goal = enc([2, 2, 2]);
    const prev = new Map<number, [number, number, number]>();
    prev.set(start, [-1, -1, -1]);
    let q = [start];
    while (q.length) {
      const nq: number[] = [];
      for (const s of q) {
        if (s === goal) {
          let cur = s;
          let move: [number, number] | null = null;
          while (prev.get(cur)![0] >= 0) {
            const [p, d, to] = prev.get(cur)!;
            move = [d, to];
            cur = p;
          }
          return move;
        }
        const st = [s % 3, Math.floor(s / 3) % 3, Math.floor(s / 9)];
        for (let d = 0; d < 3; d++) {
          if (st.slice(0, d).includes(st[d])) continue; // a smaller disc on top
          for (let to = 0; to < 3; to++) {
            if (to === st[d] || st.slice(0, d).includes(to)) continue;
            const ns = st.slice();
            ns[d] = to;
            const e = enc(ns);
            if (prev.has(e)) continue;
            prev.set(e, [s, d, to]);
            nq.push(e);
          }
        }
      }
      q = nq;
    }
    return null;
  };
  return {
    start: [0, 6],
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const p = atPeg(me);
        if (p >= 0) {
          if (lifted < 0) {
            const d = top(p);
            if (d >= 0 && kit.mine(d)) lifted = d;
            else if (d >= 0) kit.toast(`That disc is ${kit.name(d)}’s to move`);
          } else if (kit.mine(lifted)) {
            const t = top(p);
            if (t === -1 || t > lifted) {
              peg[lifted] = p;
              lifted = -1;
              kit.audio.playPulse(500, 0.1, 'triangle');
            } else kit.audio.playErrorThud();
          }
        }
      }
      for (let d = 0; d < 3; d++) {
        let h = 0;
        for (let o = 2; o > d; o--) if (peg[o] === peg[d] && o !== lifted) h += 1;
        discs[d].position.set(pegX[peg[d]], d === lifted ? 4.2 : 0.3 + h * 0.45, 0);
        (discs[d].material as THREE.MeshStandardMaterial).color.setHex(kit.colour(d));
      }
      return peg.every((p) => p === 2) && lifted < 0;
    },
    prompt: () => (lifted >= 0 ? 'Set the lifted disc on another peg (SPACE)' : 'SPACE at a peg lifts its top disc · get the tower to the gold peg'),
    metric: () => `ON GOLD ${peg.filter((p) => p === 2).length}/3`,
    part: () => `move ${kit.your()} disc`,
    bot(rank, me) {
      const go = (p: number) => (atPeg(me) === p && near(me, pegX[p], 0, 0.6) ? { to: [pegX[p], 0] as [number, number], tap: 'Space' } : { to: [pegX[p], 0] as [number, number] });
      if (lifted >= 0) {
        if (kit.owner(lifted) !== rank) return null;
        // put it where the plan (from the state with it back down) says
        const saved = lifted;
        lifted = -1;
        const m = plan();
        lifted = saved;
        const to = m && m[0] === saved ? m[1] : (peg[saved] + 1) % 3;
        return go(to);
      }
      const m = plan();
      if (!m || kit.owner(m[0]) !== rank) return null;
      return go(peg[m[0]]);
    },
  };
};

// ─────────────────────────── 4D ───────────────────────────

/** Q / E slide you through W; a shard shows (and can be gathered) only at its own W. */
const wShards: PuzzleFactory = (kit) => {
  const n = 6;
  const pos: [number, number][] = [];
  const w: number[] = [];
  for (let i = 0; i < n; i++) {
    pos.push(polar(3 + kit.rand() * 8, kit.rand() * Math.PI * 2));
    w.push(-3 + Math.floor(kit.rand() * 7));
  }
  const got: boolean[] = new Array(n).fill(false);
  kit.field('got', 'max', () => got.slice(), (v) => bools(v, got, true));
  let myW = 0;
  const shards = pos.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.5, 0), glowMat(WHITE));
    m.position.set(x, 1, z);
    kit.group.add(m);
    return m;
  });
  const rings = pos.map(([x, z]) => ring(kit.group, x, z, 1, WHITE, 0.5, 0.05));
  const gauge = [-3, -2, -1, 0, 1, 2, 3].map((v) => {
    const m = orb(kit.group, 0.22, DIM);
    m.position.set(-3 + (v + 3), 0.25, ARENA_R - 1);
    return m;
  });
  return {
    controls: '<strong>Q / E</strong> Slide through W',
    update(_dt, t, input, me) {
      if (tapped(input, 'KeyQ')) myW = Math.max(-3, myW - 1);
      if (tapped(input, 'KeyE')) myW = Math.min(3, myW + 1);
      for (let i = 0; i < n; i++) {
        const dw = Math.abs(w[i] - myW);
        shards[i].visible = !got[i] && dw <= 1;
        setColour(shards[i], kit.colour(i % 3), dw === 0 ? 1 : 0.2);
        shards[i].rotation.y = t + i;
        rings[i].visible = !got[i];
        setColour(rings[i], kit.colour(i % 3), dw === 0 ? 0.9 : 0.15);
        rings[i].scale.setScalar(1 + dw * 0.5);
        if (!got[i] && dw === 0 && kit.mine(i % 3) && near(me, pos[i][0], pos[i][1], 1)) {
          got[i] = true;
          kit.audio.playPulse(620, 0.12, 'sine');
        }
      }
      gauge.forEach((g, j) => setColour(g, j - 3 === myW ? WHITE : DIM));
      return got.every(Boolean);
    },
    prompt: () => `Your W: ${myW > 0 ? '+' : ''}${myW} · Q / E slides through W · shards show at their own W`,
    metric: () => `SHARDS ${got.filter(Boolean).length}/${n}`,
    part: () => `gather ${kit.your()} shards`,
    bot(rank) {
      for (let i = 0; i < n; i++) {
        if (got[i] || kit.owner(i % 3) !== rank) continue;
        if (myW !== w[i]) return { to: pos[i], tap: myW < w[i] ? 'KeyE' : 'KeyQ' };
        return { to: pos[i] };
      }
      return null;
    },
  };
};

/** The middle island is cut off by the void; paired doors fold space. Light your lamp on the island. */
const foldedDoors: PuzzleFactory = (kit) => {
  const ISLE = 3;
  const VOID = 6.5;
  // six outer doors, three inner; pairs (twins share a colour)
  const outer: [number, number][] = [0, 1, 2, 3, 4, 5].map((i) => polar(9.5, (i / 6) * Math.PI * 2 + 0.3));
  const inner: [number, number][] = [0, 1, 2].map((i) => polar(1.9, (i / 3) * Math.PI * 2 + 0.9));
  const doors = [...outer, ...inner];
  // pick which outer door leads in: outer 1 ↔ inner 0; outer 0 ↔ outer 3, outer 2 ↔ outer 5, outer 4 ↔ inner 1; inner 2 ↔ outer… keep inner 2 a way back out to outer 4's twin
  const shift = Math.floor(kit.rand() * 6);
  const o = (i: number) => (i + shift) % 6;
  const twin = new Array(9).fill(-1);
  const link = (a: number, b: number) => {
    twin[a] = b;
    twin[b] = a;
  };
  link(o(0), o(3));
  link(o(2), o(5));
  link(o(1), 6);
  link(o(4), 7);
  // inner door 8 leads back out to outer 1's twin side: treat as one-way back to outer 1
  twin[8] = o(1);
  const pairColours = [0x9b7bff, 0xff9f43, 0x4dd4ff, 0xff6fa8, 0xa0ff7a];
  const pairOf = new Array(9).fill(0);
  pairOf[o(0)] = pairOf[o(3)] = 0;
  pairOf[o(2)] = pairOf[o(5)] = 1;
  pairOf[o(1)] = pairOf[6] = 2;
  pairOf[o(4)] = pairOf[7] = 3;
  pairOf[8] = 4;
  doors.forEach(([x, z], i) => {
    const p = pad(kit.group, x, z, 0.75, pairColours[pairOf[i]], 0.9);
    p.scale.set(1, 3, 1);
  });
  const voidRing = new THREE.Mesh(new THREE.RingGeometry(ISLE, VOID, 64), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
  voidRing.rotation.x = -Math.PI / 2;
  voidRing.position.y = 0.08;
  kit.group.add(voidRing);
  const lampPos: [number, number][] = [0, 1, 2].map((k) => polar(1.4, (k / 3) * Math.PI * 2 + Math.PI / 3 + 0.9));
  const lamps = lampPos.map(([x, z]) => {
    pillar(kit.group, x, z, 1, DIM, 0.15);
    const l = orb(kit.group, 0.3, WHITE);
    l.position.set(x, 1.2, z);
    return l;
  });
  const lit = [false, false, false];
  kit.field('lit', 'max', () => lit.slice(), (v) => bools(v, lit, true));
  let lastR = 10;
  return {
    move(dt, input, me) {
      const [sx, sz] = stick(input);
      const len = Math.hypot(sx, sz) || 1;
      me.x += (sx / len) * 7 * dt;
      me.z += (sz / len) * 7 * dt;
      let r = Math.hypot(me.x, me.z);
      // the void can't be walked: stay on the side you were on
      if (r > ISLE - 0.3 && r < VOID + 0.3) {
        const keep = lastR <= ISLE ? ISLE - 0.35 : VOID + 0.35;
        const k = keep / (r || 1);
        me.x *= k;
        me.z *= k;
        r = keep;
      }
      if (r > ARENA_R - 0.6) {
        me.x *= (ARENA_R - 0.6) / r;
        me.z *= (ARENA_R - 0.6) / r;
        r = ARENA_R - 0.6;
      }
      lastR = r;
      return true;
    },
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const d = doors.findIndex(([x, z]) => near(me, x, z, 0.9));
        const l = lampPos.findIndex(([x, z]) => near(me, x, z, 0.8));
        if (l >= 0 && kit.mine(l) && !lit[l]) {
          lit[l] = true;
          kit.audio.playPulse(760, 0.14, 'sine');
        } else if (d >= 0 && twin[d] >= 0) {
          const [x, z] = doors[twin[d]];
          me.x = x;
          me.z = z;
          lastR = Math.hypot(x, z);
          kit.audio.playPulse(240, 0.12, 'sawtooth');
        }
      }
      lamps.forEach((m, k) => setColour(m, lit[k] ? kit.colour(k) : DIM));
      return lit.every(Boolean);
    },
    prompt: () => 'SPACE on a door steps out of its twin · light your lamp on the island',
    metric: () => `LAMPS ${lit.filter(Boolean).length}/3`,
    part: () => `reach the island and light ${kit.your()} lamp`,
    bot(rank, me) {
      const mine = partsOf(rank, 3, kit.team()).filter((k) => !lit[k]);
      if (!mine.length) return null;
      const onIsle = Math.hypot(me.x, me.z) < ISLE;
      if (onIsle) {
        const [x, z] = lampPos[mine[0]];
        return near(me, x, z, 0.5) ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
      }
      const door = doors[o(1)];
      return near(me, door[0], door[1], 0.5) ? { to: door, tap: 'Space' } : { to: door };
    },
  };
};

/** Rings around a post: lift one into W (SPACE) and carry it out before it falls back; hang it on its hook. */
const wKnot: PuzzleFactory = (kit) => {
  const LIFT = 3;
  const mode = [0, 0, 0]; // 0 on the post, 1 carried, 2 hung
  const rx = [0, 0, 0];
  const rz = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    kit.field(`m${k}`, 'any', () => mode[k], (v) => (mode[k] = num(v)));
    kit.field(`x${k}`, 'any', () => rx[k], (v) => (rx[k] = num(v)));
    kit.field(`z${k}`, 'any', () => rz[k], (v) => (rz[k] = num(v)));
  }
  pillar(kit.group, 0, 0, 4, 0x5b4a8a, 0.4);
  const hooks: [number, number][] = [0, 1, 2].map((k) => polar(9, (k / 3) * Math.PI * 2 - Math.PI / 2));
  hooks.forEach(([x, z]) => pillar(kit.group, x, z, 2.6, DIM, 0.12));
  const rings = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 10, 36), glowMat(WHITE));
    m.rotation.x = Math.PI / 2;
    kit.group.add(m);
    return m;
  });
  let liftT = 0;
  return {
    update(dt, t, input, me) {
      const rank = kit.team().rank;
      for (let k = 0; k < 3; k++) {
        if (mode[k] === 1 && kit.mine(k)) {
          rx[k] = me.x;
          rz[k] = me.z;
          // still around the post and the W-lift ran out: it drops back on
          if (liftT <= 0 && Math.hypot(me.x, me.z) < 1.6) {
            mode[k] = 0;
            kit.audio.playErrorThud();
          }
        }
      }
      liftT = Math.max(0, liftT - dt);
      if (tapped(input)) {
        const carrying = [0, 1, 2].find((k) => mode[k] === 1 && kit.mine(k));
        if (carrying !== undefined) {
          const [hx, hz] = hooks[carrying];
          if (near(me, hx, hz, 1.6)) {
            mode[carrying] = 2;
            kit.audio.playPulse(700, 0.14, 'sine');
          }
        } else if (Math.hypot(me.x, me.z) < 2.4) {
          const k = [0, 1, 2].find((j) => mode[j] === 0 && kit.mine(j));
          if (k !== undefined) {
            mode[k] = 1;
            liftT = LIFT;
            kit.audio.playPulse(260, 0.12, 'sawtooth');
          }
        }
      }
      void rank;
      for (let k = 0; k < 3; k++) {
        const r = rings[k];
        if (mode[k] === 0) r.position.set(0, 1 + k * 0.6, 0);
        else if (mode[k] === 1) r.position.set(rx[k], 1.6, rz[k]);
        else r.position.set(hooks[k][0], 2.3, hooks[k][1]);
        const glowing = mode[k] === 1 && kit.mine(k) && liftT > 0;
        setColour(r, mode[k] === 2 ? GREEN : kit.colour(k), glowing ? 0.5 + 0.5 * Math.sin(t * 20) : 1);
      }
      return mode.every((m) => m === 2);
    },
    prompt: () => (liftT > 0 ? `In W for ${liftT.toFixed(1)} s: walk out past the post!` : 'SPACE at the post lifts your ring into W · hang it on its hook'),
    metric: () => `FREED ${mode.filter((m) => m === 2).length}/3`,
    part: () => `free ${kit.your()} ring`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (mode[k] === 2) continue;
        if (mode[k] === 0) return Math.hypot(me.x, me.z) < 1.5 ? { to: [0.6, 0.6], tap: 'Space' } : { to: [0.6, 0.6] };
        const [hx, hz] = hooks[k];
        return near(me, hx, hz, 1) ? { to: hooks[k], tap: 'Space' } : { to: hooks[k] };
      }
      return null;
    },
  };
};

/** Turn the hypercube in the XW, YW and ZW planes (one plane each) until the gold cell faces you. */
const turnHypercube: PuzzleFactory = (kit) => {
  const turns = [0, 0, 0];
  for (let k = 0; k < 3; k++) kit.field(`r${k}`, 'any', () => turns[k], (v) => (turns[k] = wrap(Math.round(num(v)), 4)));
  // quarter turn in the plane (axis a, W): a → W, W → −a
  const rot = (v: number[], a: number, n: number) => {
    const out = v.slice();
    for (let i = 0; i < n; i++) {
      const x = out[a];
      out[a] = -out[3];
      out[3] = x;
    }
    return out;
  };
  const apply = (v: number[], t: number[]) => rot(rot(rot(v, 0, t[0]), 1, t[1]), 2, t[2]);
  const FRONT = [0, 0, 1, 0];
  const same = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
  // the gold cell: chosen so some turns bring it to the front and the start does not
  const axes = [
    [1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1],
  ];
  const gold = axes[Math.floor(kit.rand() * axes.length)];
  const solutions: number[][] = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) if (same(apply(gold, [a, b, c]), FRONT)) solutions.push([a, b, c]);
  const facing = () => same(apply(gold, turns), FRONT);
  // the eight cells (±x, ±y, ±z, ±w) drawn where their centres project
  const cellAxes = [
    [1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1],
  ];
  const goldIndex = cellAxes.findIndex((a) => same(a, gold));
  const cubes = cellAxes.map((_, i) => box(kit.group, 1, 1, 1, i === goldIndex ? GOLD : 0x5a7bd6, true));
  const front = ring(kit.group, 0, 3.6, 1.1, GREEN, 0.8, 0.08);
  void front;
  const pedestals: [number, number][] = [0, 1, 2].map((k) => [(k - 1) * 5, 8]);
  const peds = pedestals.map(([x, z]) => pad(kit.group, x, z, 1, WHITE, 0.6));
  const centre = new THREE.Vector3(0, 3, -1);
  return {
    update(_dt, t, input, me) {
      if (tapped(input)) {
        for (let k = 0; k < 3; k++) {
          if (kit.mine(k) && near(me, pedestals[k][0], pedestals[k][1], 1.4)) {
            turns[k] = (turns[k] + 1) % 4;
            kit.audio.playPulse(330 + k * 110, 0.1, 'triangle');
          }
        }
      }
      cellAxes.forEach((a, i) => {
        const v = apply(a, turns);
        // W shows as size: +W near (big), −W far (small, in the middle)
        const s = 1.6 / (2.6 - v[3] * 0.9);
        cubes[i].position.set(centre.x + v[0] * 2.4 * s, centre.y + v[1] * 2.4 * s, centre.z + v[2] * 2.4 * s + v[3] * 0.01);
        cubes[i].scale.setScalar(s * 0.9);
        cubes[i].rotation.y = t * 0.3;
      });
      peds.forEach((p, k) => setColour(p, kit.colour(k), 0.7));
      return facing();
    },
    prompt: () => 'SPACE at your pedestal turns the hypercube a quarter turn in your plane · bring the gold cell to the green ring',
    metric: () => `TURNS ${turns.join(' · ')}`,
    part: () => `turn ${kit.your() === 'your' ? 'the' : kit.your()} plane`,
    bot(rank, me) {
      // nearest solution counting forward quarter turns
      let best = solutions[0];
      let bc = 99;
      for (const s of solutions) {
        const c = s.reduce((n, x, i) => n + wrap(x - turns[i], 4), 0);
        if (c < bc) [bc, best] = [c, s];
      }
      if (!best) return null;
      for (const k of partsOf(rank, 3, kit.team())) {
        if (turns[k] === best[k]) continue;
        const [x, z] = pedestals[k];
        return near(me, x, z, 0.8) ? { to: pedestals[k], tap: 'Space' } : { to: pedestals[k] };
      }
      return null;
    },
  };
};

/** Record your walk (hold SPACE); your past self replays it on one button while you stand on the other. */
const manyMoments: PuzzleFactory = (kit) => {
  const done = [false, false, false];
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  const near1: [number, number][] = [];
  const far1: [number, number][] = [];
  const nearPads: THREE.Mesh[] = [];
  const farPads: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    near1.push(polar(3.5, a));
    far1.push(polar(10, a + 0.35));
    nearPads.push(pad(kit.group, ...near1[k], 1, WHITE, 0.5));
    farPads.push(pad(kit.group, ...far1[k], 1, WHITE, 0.5));
  }
  const rec: [number, number][] = [];
  let recording = false;
  let recT = 0;
  let replayT = 0;
  const ghost = orb(kit.group, 0.4, WHITE, 0.45);
  ghost.visible = false;
  const ghostPos = (): [number, number] | null => {
    if (recording || rec.length === 0) return null;
    return rec[Math.floor(replayT * 10) % rec.length];
  };
  let botStage = 0;
  return {
    controls: '<strong>HOLD SPACE</strong> Record your walk',
    update(dt, _t, input, me) {
      if (held(input)) {
        if (!recording) {
          recording = true;
          rec.length = 0;
          recT = 0;
        }
        recT += dt;
        if (rec.length < Math.floor(recT * 10) + 1 && rec.length < 80) rec.push([me.x, me.z]);
      } else if (recording) {
        recording = false;
        replayT = 0;
      }
      replayT += dt;
      const g = ghostPos();
      ghost.visible = !!g;
      if (g) ghost.position.set(g[0], 0.75, g[1]);
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && g) {
          const meNear = near(me, ...near1[k], 1.1);
          const meFar = near(me, ...far1[k], 1.1);
          const gNear = Math.hypot(g[0] - near1[k][0], g[1] - near1[k][1]) < 1.1;
          const gFar = Math.hypot(g[0] - far1[k][0], g[1] - far1[k][1]) < 1.1;
          if ((meNear && gFar) || (meFar && gNear)) {
            done[k] = true;
            kit.audio.playPulse(800, 0.14, 'sine');
          }
        }
        setColour(nearPads[k], done[k] ? GREEN : kit.colour(k), 0.6);
        setColour(farPads[k], done[k] ? GREEN : kit.colour(k), 0.6);
      }
      return done.every(Boolean);
    },
    prompt: () => (recording ? 'Recording… let go to replay' : 'Hold SPACE to record a walk · stand on one button while your past self stands on the other'),
    metric: () => `PAIRS ${done.filter(Boolean).length}/3`,
    part: () => `press ${kit.your()} two buttons at once`,
    bot(rank, me) {
      const k = partsOf(rank, 3, kit.team()).find((j) => !done[j]);
      if (k === undefined) return null;
      // record standing on the far button, then stand on the near one
      const g = ghostPos();
      const ghostOnFar = g && Math.hypot(g[0] - far1[k][0], g[1] - far1[k][1]) < 1.1;
      if (!ghostOnFar) {
        if (!near(me, ...far1[k], 0.5)) {
          botStage = 0;
          return { to: far1[k] };
        }
        botStage += 1;
        return botStage < 8 ? { to: far1[k], keys: ['Space'] } : { to: far1[k] };
      }
      botStage = 0;
      return { to: near1[k] };
    },
  };
};

/** The tesseract's net, unfolded into eight cells: draw one path through them all. */
const eightCells: PuzzleFactory = (kit) => {
  const S = 3;
  // a 2 × 4 net; start on gold (0,0), end on cyan (0,1): you must go all the way round
  const cells: [number, number][] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) cells.push([(c - 0.5) * S, (r - 1.5) * S]);
  const START = 0;
  const END = 2; // (col 0,row 1)
  const adj = (a: number, b: number) => {
    const [ar, ac] = [Math.floor(a / 2), a % 2];
    const [br, bc] = [Math.floor(b / 2), b % 2];
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  };
  const path: number[] = [];
  kit.field('path', 'any', () => path.slice(), (v) => {
    if (Array.isArray(v)) {
      path.length = 0;
      for (const x of v) if (typeof x === 'number') path.push(x);
    }
  });
  const owner = (i: number) => i % 3;
  const tiles = cells.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(S - 0.3, 0.1, S - 0.3), glowMat(WHITE, 0.4));
    m.position.set(x, 0.06, z);
    kit.group.add(m);
    return m;
  });
  const bead = orb(kit.group, 0.5, WHITE);
  const startMark = ring(kit.group, ...cells[START], 0.9, GOLD, 0.9, 0.1);
  const endMark = ring(kit.group, ...cells[END], 0.9, 0x22d3ee, 0.9, 0.1);
  void startMark;
  void endMark;
  const links: THREE.Mesh[] = [];
  const cellAt = (me: THREE.Vector3) => cells.findIndex(([x, z]) => Math.abs(me.x - x) < S / 2 && Math.abs(me.z - z) < S / 2);
  const complete = () => path.length === 8 && path[7] === END;
  /** Depth-first: can the path be finished from here? Returns the next cell, or −1. */
  const nextStep = (): number => {
    const used = new Set(path);
    const dfs = (cur: number, seen: Set<number>): boolean => {
      if (seen.size === 8) return cur === END;
      for (let n = 0; n < 8; n++) {
        if (seen.has(n) || !adj(cur, n)) continue;
        seen.add(n);
        if (dfs(n, seen)) return true;
        seen.delete(n);
      }
      return false;
    };
    if (!path.length) return START;
    const cur = path[path.length - 1];
    for (let n = 0; n < 8; n++) {
      if (used.has(n) || !adj(cur, n)) continue;
      const seen = new Set(used);
      seen.add(n);
      if (dfs(n, seen)) return n;
    }
    return -1;
  };
  return {
    update(_dt, _t, input, me) {
      if (tapped(input)) {
        const i = cellAt(me);
        if (i === START && path.length > 0 && !complete()) {
          path.length = 0;
          kit.audio.playPulse(200, 0.1, 'triangle');
        } else if (i >= 0 && kit.mine(owner(i)) && !path.includes(i) && (path.length === 0 ? i === START : adj(path[path.length - 1], i))) {
          path.push(i);
          kit.audio.playPulse(400 + path.length * 50, 0.1, 'sine');
        } else if (i >= 0) kit.audio.playErrorThud();
      }
      cells.forEach((_, i) => setColour(tiles[i], path.includes(i) ? GREEN : kit.colour(owner(i)), path.includes(i) ? 0.85 : 0.35));
      const cur = path.length ? path[path.length - 1] : START;
      bead.position.set(cells[cur][0], 0.8, cells[cur][1]);
      while (links.length < path.length - 1) links.push(beam(kit.group, GREEN, 0.9, 0.12));
      links.forEach((l, j) => {
        l.visible = j < path.length - 1;
        if (l.visible) aimBeam(l, cells[path[j]][0], 0.4, cells[path[j]][1], cells[path[j + 1]][0], 0.4, cells[path[j + 1]][1]);
      });
      return complete();
    },
    prompt: () => 'SPACE on a cell of your colour next to the bead draws the path on · start on gold, end on cyan · SPACE on gold starts again',
    metric: () => `CELLS ${path.length}/8`,
    part: () => `step ${kit.your()} cells`,
    bot(rank, me) {
      let n = nextStep();
      if (n < 0) n = START; // stuck: start again on gold
      if (kit.owner(owner(n)) !== rank) return null;
      const [x, z] = cells[n];
      return Math.abs(me.x - x) < 0.5 && Math.abs(me.z - z) < 0.5 ? { to: [x, z], tap: 'Space' } : { to: [x, z] };
    },
  };
};

/** 4D's finale: charge the Tesseract together; it opens a portal to 5D. */
const tesseract: PuzzleFactory = (kit) => {
  const group = kit.group;
  const cube = buildTesseract();
  cube.group.position.y = 3.2;
  group.add(cube.group);
  const charge = [0, 0, 0];
  const pos: [number, number][] = [];
  const fills: THREE.Mesh[] = [];
  const tethers: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const p = polar(7.5, (k / 3) * Math.PI * 2 - Math.PI / 2);
    pos.push(p);
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 6), mat(0x1d2440, { metalness: 0.5, roughness: 0.4 }));
    pylon.position.set(p[0], 1.2, p[1]);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), glowMat(0x4fc3ff, 0.9));
    fill.position.set(p[0], 0, p[1]);
    group.add(pylon, fill);
    fills.push(fill);
    const tether = beam(group, 0x7fd8ff, 0, 0.05);
    aimBeam(tether, p[0], 2.4, p[1], 0, 3.2, 0);
    tethers.push(tether);
    kit.field(`c${k}`, 'max', () => charge[k], (v) => (charge[k] = Math.max(charge[k], Math.min(1, num(v)))));
  }
  let open = 0;
  let inside = false;
  let humming = 0;
  const full = () => charge[0] >= 1 && charge[1] >= 1 && charge[2] >= 1;
  const pct = () => Math.round(((charge[0] + charge[1] + charge[2]) / 3) * 100);
  return {
    controls: '<strong>HOLD SPACE</strong> Charge your pylon',
    update(dt, t, input, me) {
      const seconds = kit.team().size >= 3 ? 5 : 3.5;
      let holding = false;
      for (let k = 0; k < 3; k++) {
        if (kit.mine(k) && held(input) && near(me, pos[k][0], pos[k][1], 2.2) && charge[k] < 1) {
          charge[k] = Math.min(1, charge[k] + dt / seconds);
          holding = true;
        }
        const c = charge[k];
        fills[k].scale.y = Math.max(0.02, c * 2.4);
        fills[k].position.y = (c * 2.4) / 2;
        setColour(fills[k], c >= 1 ? 0x9fe8ff : kit.colour(k), 0.9);
        setColour(tethers[k], 0x7fd8ff, c * (0.55 + Math.sin(t * 9 + k) * 0.25));
      }
      if (holding) {
        humming -= dt;
        if (humming <= 0) {
          humming = 0.35;
          kit.audio.playPulse(110 + (charge[0] + charge[1] + charge[2]) * 90, 0.08, 'sawtooth');
        }
      }
      if (full()) {
        if (open === 0) {
          kit.audio.playBreakoutRiser(4);
          kit.toast('THE TESSERACT OPENS');
        }
        open = Math.min(1, open + dt * 0.5);
      }
      cube.update(dt, t, (charge[0] + charge[1] + charge[2]) / 3, open);
      if (open >= 1 && !inside && Math.hypot(me.x, me.z) < 1.8) {
        inside = true;
        kit.audio.playLockChime(9);
      }
      return false;
    },
    prompt: () =>
      inside ? 'Through the portal… waiting for your friends' : open >= 1 ? 'The portal is open: walk into the light at the centre!' : `Hold SPACE at your pylon to charge the Tesseract · ${pct()}%`,
    metric: () => `TESSERACT ${pct()}%`,
    part: () => (open >= 1 ? 'walk into the portal' : `charge ${kit.your()} pylon`),
    entered: () => inside,
    bot(rank, me) {
      if (inside) return null;
      if (open >= 1) return { to: [0, 0.5] };
      for (const k of partsOf(rank, 3, kit.team())) {
        if (charge[k] >= 1) continue;
        return near(me, pos[k][0], pos[k][1], 1) ? { to: pos[k], keys: ['Space'] } : { to: pos[k] };
      }
      return full() ? { to: [0, 0.5] } : null;
    },
  };
};

export const D3: Record<string, PuzzleFactory> = { hanoi };
export const D4: Record<string, PuzzleFactory> = { wShards, foldedDoors, wKnot, turnHypercube, manyMoments, eightCells, tesseract };
