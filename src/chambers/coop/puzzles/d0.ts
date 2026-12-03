import * as THREE from 'three';
import { glowMat } from '../../human/WorldKit';
import {
  ARENA_R,
  PuzzleFactory,
  aimBeam,
  beam,
  bools,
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
  held,
  GREEN,
  WHITE,
  DIM,
  RED,
} from './kit';

/** 0D · sound and stillness. */

const notes: PuzzleFactory = (kit) => {
  const per = 3;
  const n = per * 3;
  const pos: [number, number][] = [];
  for (let i = 0; i < n; i++) pos.push(polar(3 + kit.rand() * (ARENA_R - 4.5), kit.rand() * Math.PI * 2));
  const got: boolean[] = new Array(n).fill(false);
  kit.field('got', 'max', () => got.slice(), (v) => bools(v, got, true));
  const meshes = pos.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat(WHITE));
    m.position.set(x, 0.9, z);
    kit.group.add(m);
    return m;
  });
  const left = () => got.filter((g) => !g).length;
  return {
    update(_dt, t, _input, me) {
      for (let i = 0; i < n; i++) {
        meshes[i].visible = !got[i];
        meshes[i].rotation.y = t * 1.5 + i;
        meshes[i].position.y = 0.9 + Math.sin(t * 2 + i) * 0.2;
        setColour(meshes[i], kit.colour(i % 3));
        if (!got[i] && kit.mine(i % 3) && near(me, pos[i][0], pos[i][1], 1)) {
          got[i] = true;
          kit.audio.playPulse(520 + (i % 3) * 130, 0.12, 'sine');
        }
      }
      return left() === 0;
    },
    prompt: () => `Gather the notes in your colour · ${left()} left for the team`,
    metric: () => `NOTES ${n - left()}/${n}`,
    part: () => `gather ${kit.your()} notes`,
    bot(rank, me) {
      let best = -1;
      let bd = 1e9;
      for (let i = 0; i < n; i++) {
        if (got[i] || kit.owner(i % 3) !== rank) continue;
        const d = Math.hypot(pos[i][0] - me.x, pos[i][1] - me.z);
        if (d < bd) [bd, best] = [d, i];
      }
      return best < 0 ? null : { to: pos[best] };
    },
  };
};

const callAnswer: PuzzleFactory = (kit) => {
  const length = 5;
  const seq: number[] = [];
  for (let k = 0; k < length; k++) {
    let b = Math.floor(kit.rand() * 3);
    if (k > 0 && b === seq[k - 1]) b = (b + 1) % 3;
    seq.push(b);
  }
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(6, (k / 3) * Math.PI * 2 + Math.PI / 6));
  const bells: THREE.Mesh[] = [];
  const halos: THREE.Mesh[] = [];
  const notesHz = [523.25, 659.25, 783.99];
  pos.forEach(([x, z]) => {
    pillar(kit.group, x, z, 2.6, 0x8a7a55, 0.1);
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.7, 0.9, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xd4a84a, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide })
    );
    bell.position.set(x, 2.2, z);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.06, 8, 40), glowMat(WHITE, 0.9));
    halo.rotation.x = Math.PI / 2;
    halo.position.set(x, 3.0, z);
    kit.group.add(bell, halo);
    bells.push(bell);
    halos.push(halo);
  });
  let progress = 0;
  let lastSeen = 0;
  const STEP = 0.75;
  const SHOW = length * STEP + 0.8;
  let showT = -1;
  let lastNote = -1;
  const swing = [0, 0, 0];
  kit.field('prog', 'any', () => progress, (v) => (progress = num(v)));
  const ring1 = (b: number) => {
    swing[b] = 1;
    kit.audio.playPulse(notesHz[b], 0.16, 'sine');
  };
  return {
    update(dt, _t, input, me) {
      if (showT === -1 || (progress === 0 && lastSeen > 0)) {
        showT = SHOW;
        lastNote = -1;
      }
      lastSeen = progress;
      if (showT > 0) {
        showT -= dt;
        const k = Math.floor((SHOW - showT - 0.8) / STEP);
        if (k >= 0 && k < length && k !== lastNote) {
          lastNote = k;
          ring1(seq[k]);
        }
      }
      for (let b = 0; b < 3; b++) {
        swing[b] = Math.max(0, swing[b] - dt * 2.5);
        bells[b].rotation.z = Math.sin(swing[b] * 14) * swing[b] * 0.35;
        const m = bells[b].material as THREE.MeshStandardMaterial;
        m.emissive.setHex(kit.colour(b));
        m.emissiveIntensity = 0.25 + swing[b];
        halos[b].visible = showT <= 0 && progress < length && seq[progress] === b;
        setColour(halos[b], kit.colour(b));
      }
      if (showT <= 0 && tapped(input)) {
        for (let b = 0; b < 3; b++) {
          if (!kit.mine(b) || !near(me, pos[b][0], pos[b][1], 2.2)) continue;
          ring1(b);
          if (seq[progress] === b) progress += 1;
          else {
            kit.audio.playErrorThud();
            progress = 0;
            lastSeen = 1;
          }
          break;
        }
      }
      return progress >= length;
    },
    prompt: () => (showT > 0 ? 'Listen… watch which bells ring' : `Ring the glowing bell (SPACE beside it) · ${progress}/${length}`),
    metric: () => `TUNE ${progress}/${length}`,
    part: () => `ring ${kit.your()} bell on its turn`,
    bot(rank, me) {
      if (showT > 0 || progress >= length) return null;
      const b = seq[progress];
      if (kit.owner(b) !== rank) return null;
      return near(me, pos[b][0], pos[b][1], 1.5) ? { to: pos[b], tap: 'Space' } : { to: pos[b] };
    },
  };
};

const countPulses: PuzzleFactory = (kit) => {
  const target = [0, 1, 2].map(() => 2 + Math.floor(kit.rand() * 4));
  const count = [0, 0, 0];
  const done = [false, false, false];
  const lampPos: [number, number][] = [];
  const padPos: [number, number][] = [];
  const bellPos: [number, number][] = [];
  const lamps: THREE.Mesh[] = [];
  const pips: THREE.Mesh[][] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 - Math.PI / 2;
    lampPos.push(polar(9.5, a));
    padPos.push(polar(5.5, a - 0.32));
    bellPos.push(polar(5.5, a + 0.32));
    pillar(kit.group, lampPos[k][0], lampPos[k][1], 1.6);
    const lamp = orb(kit.group, 0.55, WHITE);
    lamp.position.set(lampPos[k][0], 2.1, lampPos[k][1]);
    lamps.push(lamp);
    pad(kit.group, padPos[k][0], padPos[k][1], 0.9);
    const bell = pad(kit.group, bellPos[k][0], bellPos[k][1], 0.7, GREEN, 0.6);
    bell.scale.set(1, 4, 1);
    const row: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const p = orb(kit.group, 0.13, WHITE);
      p.position.set(padPos[k][0] - 1 + (i % 5) * 0.5, 1.0 + Math.floor(i / 5) * 0.4, padPos[k][1]);
      row.push(p);
    }
    pips.push(row);
    kit.field(`c${k}`, 'any', () => count[k], (v) => (count[k] = num(v)));
  }
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  // Lamp k pulses target[k] times, then rests (period: target pulses + a long pause)
  const pulseOn = (k: number, t: number) => {
    const period = target[k] * 0.6 + 2.2;
    const p = (t + k * 1.3) % period;
    return p < target[k] * 0.6 && p % 0.6 < 0.3;
  };
  return {
    update(_dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        setColour(lamps[k], done[k] ? GREEN : pulseOn(k, t) ? kit.colour(k) : DIM);
        for (let i = 0; i < 9; i++) {
          pips[k][i].visible = i < count[k] && !done[k];
          setColour(pips[k][i], kit.colour(k));
        }
        if (done[k] || !kit.mine(k) || !tapped(input)) continue;
        if (near(me, padPos[k][0], padPos[k][1], 1.2)) {
          count[k] = (count[k] + 1) % 10;
          kit.audio.playPulse(300 + count[k] * 40, 0.1, 'triangle');
        } else if (near(me, bellPos[k][0], bellPos[k][1], 1.1)) {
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
    prompt: () => 'Count your lamp’s pulses · tap that many on your pad · answer at the green bell',
    metric: () => `ANSWERED ${done.filter(Boolean).length}/3`,
    part: () => `count ${kit.your()} lamp`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        const spot = count[k] === target[k] ? bellPos[k] : padPos[k];
        return near(me, spot[0], spot[1], 0.8) ? { to: spot, tap: 'Space' } : { to: spot };
      }
      return null;
    },
  };
};

const stillness: PuzzleFactory = (kit) => {
  const fill = [0, 0, 0];
  const done = [false, false, false];
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(7, (k / 3) * Math.PI * 2 + 0.5));
  const rings = pos.map(([x, z]) => ring(kit.group, x, z, 1.6, WHITE, 0.7, 0.1));
  const discs = pos.map(([x, z]) => pad(kit.group, x, z, 1.4, WHITE, 0.2));
  for (let k = 0; k < 3; k++) kit.field(`f${k}`, 'any', () => fill[k], (v) => (fill[k] = num(v)));
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  return {
    update(dt, _t, input, me) {
      const [sx, sz] = stick(input);
      const moving = sx !== 0 || sz !== 0;
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k)) {
          if (near(me, pos[k][0], pos[k][1], 1.5)) {
            fill[k] = moving ? 0 : Math.min(1, fill[k] + dt / 4);
            if (fill[k] >= 1) {
              done[k] = true;
              kit.audio.playPulse(660, 0.14, 'sine');
            }
          } else fill[k] = 0;
        }
        setColour(rings[k], done[k] ? GREEN : kit.colour(k));
        setColour(discs[k], done[k] ? GREEN : kit.colour(k), 0.15 + 0.8 * (done[k] ? 1 : fill[k]));
      }
      return done.every(Boolean);
    },
    prompt: () => 'Stand in your circle and be perfectly still',
    metric: () => `STILL ${done.filter(Boolean).length}/3`,
    part: () => `be still in ${kit.your()} circle`,
    bot(rank) {
      for (const k of partsOf(rank, 3, kit.team())) if (!done[k]) return { to: pos[k] };
      return null;
    },
  };
};

const wobble: PuzzleFactory = (kit) => {
  const target = [0, 1, 2].map(() => 3 + Math.floor(kit.rand() * 15));
  const value = target.map((t, k) => (t + 5 + k * 3 + Math.floor(kit.rand() * 4)) % 20);
  const hold = [0, 0, 0];
  const done = [false, false, false];
  const pos: [number, number][] = [0, 1, 2].map((k) => polar(6.5, (k / 3) * Math.PI * 2 - Math.PI / 2));
  const lights: THREE.Mesh[] = [];
  const strings: THREE.Mesh[] = [];
  pos.forEach(([x, z]) => {
    pillar(kit.group, x - 1.2, z, 2.4, 0x6b5a3a, 0.12);
    pillar(kit.group, x + 1.2, z, 2.4, 0x6b5a3a, 0.12);
    const s = beam(kit.group, WHITE, 0.9, 0.035);
    aimBeam(s, x - 1.2, 2.2, z, x + 1.2, 2.2, z);
    strings.push(s);
    const l = orb(kit.group, 0.45, WHITE);
    l.position.set(x, 3.2, z);
    lights.push(l);
  });
  for (let k = 0; k < 3; k++) kit.field(`v${k}`, 'any', () => value[k], (v) => (value[k] = num(v)));
  kit.field('done', 'max', () => done.slice(), (v) => bools(v, done, true));
  return {
    controls: '<strong>Q / E</strong> Note down / up',
    update(dt, t, input, me) {
      for (let k = 0; k < 3; k++) {
        if (!done[k] && kit.mine(k) && near(me, pos[k][0], pos[k][1], 2.2)) {
          if (tapped(input, 'KeyQ')) value[k] = Math.max(0, value[k] - 1);
          if (tapped(input, 'KeyE')) value[k] = Math.min(19, value[k] + 1);
          if (tapped(input, 'KeyQ') || tapped(input, 'KeyE')) kit.audio.playTwoTones(330 + value[k] * 6, 330 + target[k] * 6, 0.6, 0.06);
        }
        const diff = Math.abs(value[k] - target[k]);
        if (!done[k] && kit.mine(k)) {
          hold[k] = diff === 0 ? hold[k] + dt : 0;
          if (hold[k] > 1.2) {
            done[k] = true;
            kit.audio.playPulse(660, 0.14, 'sine');
          }
        }
        // the beat: the light pulses at |difference| wobbles a second
        const wob = done[k] ? 1 : 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * diff * 0.6);
        setColour(lights[k], done[k] ? GREEN : kit.colour(k), 0.2 + 0.8 * wob);
        strings[k].position.y = 2.2 + (done[k] ? 0 : Math.sin(t * 40) * 0.02 * diff);
      }
      return done.every(Boolean);
    },
    prompt: () => 'Q / E at your string until its light stops wobbling',
    metric: () => `IN TUNE ${done.filter(Boolean).length}/3`,
    part: () => `tune ${kit.your()} string`,
    bot(rank, me) {
      for (const k of partsOf(rank, 3, kit.team())) {
        if (done[k]) continue;
        if (!near(me, pos[k][0], pos[k][1], 1.5)) return { to: pos[k] };
        if (value[k] === target[k]) return { to: pos[k] };
        return { to: pos[k], tap: value[k] < target[k] ? 'KeyE' : 'KeyQ' };
      }
      return null;
    },
  };
};

const hush: PuzzleFactory = (kit) => {
  const n = 6;
  const calm = new Array(n).fill(0);
  const home: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) home.push([3 + kit.rand() * 7, kit.rand() * Math.PI * 2, 0.25 + kit.rand() * 0.25, kit.rand() < 0.5 ? -1 : 1]);
  const drones = home.map(() => orb(kit.group, 0.45, WHITE));
  const halos = home.map(() => ring(kit.group, 0, 0, 1.4, WHITE, 0.5, 0.05));
  kit.field('calm', 'max', () => calm.slice(), (v) => {
    if (Array.isArray(v)) v.forEach((x, i) => i < n && typeof x === 'number' && (calm[i] = Math.max(calm[i], x)));
  });
  const at = (i: number, t: number): [number, number] => {
    const [r, a0, w, s] = home[i];
    if (calm[i] >= 1) return polar(r, a0);
    return polar(r + Math.sin(t * 0.7 + i) * 1.5, a0 + s * w * t);
  };
  let tNow = 0;
  return {
    controls: '<strong>HOLD SPACE</strong> Hush',
    update(dt, t, input, me) {
      tNow = t;
      for (let i = 0; i < n; i++) {
        const [x, z] = at(i, t);
        drones[i].position.set(x, 1 + (calm[i] >= 1 ? 0 : Math.sin(t * 9 + i) * 0.15), z);
        halos[i].position.set(x, 0.03, z);
        setColour(drones[i], calm[i] >= 1 ? GREEN : kit.colour(i % 3), calm[i] >= 1 ? 0.5 : 1);
        halos[i].scale.setScalar(0.4 + calm[i] * 0.6);
        if (calm[i] < 1 && kit.mine(i % 3) && held(input) && near(me, x, z, 1.8)) {
          calm[i] = Math.min(1, calm[i] + dt / 1.5);
          if (calm[i] >= 1) kit.audio.playPulse(440, 0.12, 'sine');
        }
      }
      return calm.every((c) => c >= 1);
    },
    prompt: () => 'Chase a drone of your colour and hold SPACE beside it',
    metric: () => `HUSHED ${calm.filter((c) => c >= 1).length}/${n}`,
    part: () => `hush ${kit.your()} drones`,
    bot(rank) {
      for (let i = 0; i < n; i++) {
        if (calm[i] >= 1 || kit.owner(i % 3) !== rank) continue;
        return { to: at(i, tNow), keys: ['Space'] };
      }
      return null;
    },
  };
};

export const D0: Record<string, PuzzleFactory> = { notes, callAnswer, countPulses, stillness, wobble, hush };
export { RED };
