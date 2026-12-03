import * as THREE from 'three';
import type { ChamberContext, ChamberController, ChamberUpdateResult, InputState, SharedField, SharedValue } from '../../core/types';
import { TrialPlan, TrialSpec, lockCount, toCombined } from '../../core/CoopTrials';
import { PART_COLOURS, SOLO, TeamInfo, isMyPart, partColourHex, partName } from '../../core/TeamParts';
import { disposeTree, glowMat, mat, starField } from '../human/WorldKit';
import { buildTesseract } from './Tesseract';

/**
 * Co-op team trials: an arena between worlds where the team is lifted just before a world's
 * breakout, so every dimension has ten stages. Each trial gives every player a part (in their
 * colour), and only they can work it:
 *
 *  - motes     : gather the motes in your colour (all of them, as a team)
 *  - plates    : light all three plates at once (a plate stays lit a few seconds)
 *  - bells     : ring the bells back in the order shown (each bell is one player's)
 *  - dials     : turn your mirror until its beam strikes the crystal
 *  - tesseract : 4D's finale; charge the glowing cube together, then walk into its portal (→ 5D)
 *
 * Played alone in a co-op room, every part is yours (the timings are kinder).
 * The arena floats high above the world (y = ORIGIN_Y), and the world below is hidden while it runs.
 */

const ORIGIN_Y = 1000;
/** Friends reporting a height above this are in the arena too. */
export const ARENA_MIN_Y = ORIGIN_Y - 100;
const RADIUS = 13;
const WALK = 7;
const NO_INPUT: InputState = {
  keys: new Set(),
  justPressed: new Set(),
  mouseNDC: new THREE.Vector2(),
  mouseDown: false,
  mouseJustClicked: false,
  mouseDelta: new THREE.Vector2(),
  wheelDelta: 0,
};

/** Deterministic random numbers (every player builds the same arena). */
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

interface Trial {
  spec: TrialSpec;
  group: THREE.Group;
  fields: SharedField[];
  /** Runs while it is this trial's turn; returns true when solved. */
  update(dt: number, t: number, input: InputState, me: THREE.Vector3): boolean;
  prompt(me: THREE.Vector3): string;
  metric(): string;
  part(): string;
  /** 4D: the portal is open and you stepped in. */
  entered?(): boolean;
  /** Testing: where the next thing to use stands (local x, z). */
  debugTarget?(): [number, number] | null;
}

export interface ArenaHooks {
  /** The world is about to be hidden (the app hides its own panels). */
  onBegin(): void;
  /** The world is back. */
  onEnd(): void;
}

export class TrialArena {
  readonly group = new THREE.Group();
  private ctx!: ChamberContext;
  private trials: Trial[] = [];
  private index = 0;
  private phase: 'waiting' | 'running' | 'done' = 'waiting';
  private team: TeamInfo = SOLO;
  private me = new THREE.Vector3();
  private avatar = new THREE.Group();
  private avatarRing: THREE.Mesh;
  private avatarCore: THREE.Mesh;
  private friendOrbs: THREE.Mesh[] = [];
  private friends: { x: number; y: number; z: number; color?: string }[] = [];
  private hidden: [THREE.Object3D, boolean][] = [];
  private savedBg: THREE.Color | THREE.Texture | null = null;
  private savedFog: THREE.Fog | THREE.FogExp2 | null = null;
  private savedCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 50 };
  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private focus = new THREE.Vector3();
  private move = new THREE.Vector3();
  private fogColour: THREE.Color;
  private bgColour: THREE.Color;
  private sharedIndex = 0;
  private readonly innerLast: number;

  constructor(
    readonly plan: TrialPlan,
    accentHex: string,
    private hooks: ArenaHooks
  ) {
    this.innerLast = plan.innerCount - 1;
    const accent = new THREE.Color(accentHex);
    // The space between worlds: a deep night tinted with this world's colour
    this.bgColour = new THREE.Color(0x05070f).lerp(accent, 0.08);
    this.fogColour = this.bgColour.clone();
    this.group.position.y = ORIGIN_Y;
    this.group.visible = false;
    this.buildArena(accent);

    this.avatarCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), glowMat(0xf5c451));
    this.avatarCore.position.y = 0.75;
    this.avatarRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), glowMat(0xf5c451, 0.8));
    this.avatarRing.rotation.x = -Math.PI / 2;
    this.avatarRing.position.y = 0.04;
    const light = new THREE.PointLight(0xffffff, 6, 7, 1.6);
    light.position.y = 1.2;
    this.avatar.add(this.avatarCore, this.avatarRing, light);
    this.group.add(this.avatar);
    for (let i = 0; i < 2; i++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), glowMat(0x22d3ee));
      orb.visible = false;
      this.friendOrbs.push(orb);
      this.group.add(orb);
    }

    plan.trials.forEach((spec, i) => {
      const trial = this.makeTrial(spec, i, plan.stage);
      trial.group.visible = false;
      this.group.add(trial.group);
      this.trials.push(trial);
    });
  }

  // ───────────── the arena ─────────────

  private buildArena(accent: THREE.Color): void {
    const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x1a1530, 1.1);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 14, 8);
    this.group.add(hemi, sun);

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS + 1.2, RADIUS + 0.4, 0.8, 72), mat(0x161b2e, { roughness: 0.6, metalness: 0.2 }));
    floor.position.y = -0.4;
    this.group.add(floor);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 1.2, 0.08, 8, 96), glowMat(accent.getHex()));
    rim.rotation.x = Math.PI / 2;
    this.group.add(rim);
    // Faint rings and spokes: a mandala to stand on
    for (const r of [4, 8.5]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.04, r + 0.04, 72), glowMat(accent.getHex(), 0.35));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.01;
      this.group.add(ring);
    }
    const spokes: number[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spokes.push(Math.cos(a) * 4, 0.02, Math.sin(a) * 4, Math.cos(a) * RADIUS, 0.02, Math.sin(a) * RADIUS);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
    this.group.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.25 })));
    const stars = starField(700, 90, 0xffffff, 0.4);
    this.group.add(stars);
  }

  // ───────────── the trials ─────────────

  private makeTrial(spec: TrialSpec, i: number, stage: number): Trial {
    const seed = stage * 97 + i * 13 + 7;
    switch (spec.kind) {
      case 'motes':
        return this.motesTrial(spec, i, stage, seed);
      case 'plates':
        return this.platesTrial(spec, i, stage);
      case 'bells':
        return this.bellsTrial(spec, i, stage, seed);
      case 'dials':
        return this.dialsTrial(spec, i, stage, seed);
      case 'tesseract':
        return this.tesseractTrial(spec, i);
    }
  }

  private motesTrial(spec: TrialSpec, i: number, stage: number, seed: number): Trial {
    const group = new THREE.Group();
    const perPart = 2 + spec.tier + Math.floor(stage / 4);
    const count = perPart * 3;
    const r = rng(seed);
    const home: [number, number, number][] = [];
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2;
      const d = 3 + r() * (RADIUS - 4);
      home.push([Math.cos(a) * d, Math.sin(a) * d, r() * Math.PI * 2]);
    }
    const got: boolean[] = new Array(count).fill(false);
    const meshes = home.map(() => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat(0xffffff));
      group.add(m);
      return m;
    });
    const drift = spec.tier > 0 || stage >= 6 ? 1.4 : 0;
    const here = new THREE.Vector3();
    const field: SharedField = {
      key: `ct${i}.motes`,
      kind: 'max',
      get: () => got.slice(),
      set: (v: SharedValue) => {
        if (Array.isArray(v)) v.forEach((x, k) => k < count && x && (got[k] = true));
      },
    };
    const left = () => got.filter((g) => !g).length;
    return {
      spec,
      group,
      fields: [field],
      update: (_dt, t, _input, me) => {
        for (let k = 0; k < count; k++) {
          const m = meshes[k];
          const [hx, hz, ph] = home[k];
          here.set(hx + Math.cos(t * 0.5 + ph) * drift, 0.9 + Math.sin(t * 2 + ph) * 0.2, hz + Math.sin(t * 0.5 + ph) * drift);
          m.position.copy(here);
          m.rotation.y = t * 1.5 + ph;
          (m.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(k % 3, this.team));
          m.visible = !got[k];
          if (!got[k] && isMyPart(k % 3, this.team) && Math.hypot(here.x - me.x, here.z - me.z) < 1.0) {
            got[k] = true;
            this.ctx.audio.playPulse(520 + (k % 3) * 130, 0.12, 'sine');
          }
        }
        return left() === 0;
      },
      prompt: () => (left() > 0 ? `Gather the motes in your colour · ${left()} left for the team` : ''),
      metric: () => `MOTES ${count - left()}/${count}`,
      part: () => `gather the ${partName(this.team.rank % 3, this.team)} motes`,
    };
  }

  private platesTrial(spec: TrialSpec, i: number, stage: number): Trial {
    const group = new THREE.Group();
    const lit = [false, false, false];
    const until = [0, 0, 0];
    const pos: THREE.Vector3[] = [];
    const tops: THREE.Mesh[] = [];
    const radius = 7 + spec.tier * 2.5;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 - Math.PI / 2 + stage * 0.4;
      const p = new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      pos.push(p);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.25, 32), mat(0x2a3150));
      base.position.copy(p).setY(0.12);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.06, 32), glowMat(0xffffff, 0.35));
      top.position.copy(p).setY(0.27);
      group.add(base, top);
      tops.push(top);
    }
    const fields: SharedField[] = [0, 1, 2].map((k) => ({
      key: `ct${i}.plate${k}`,
      kind: 'any' as const,
      get: () => lit[k],
      set: (v: SharedValue) => {
        lit[k] = v === true;
      },
    }));
    let elapsed = 0;
    return {
      spec,
      group,
      fields,
      update: (dt, _t, _input, me) => {
        elapsed += dt;
        // Fewer friends, more time to run between plates
        const hold = (this.team.size >= 3 ? 3.5 : this.team.size === 2 ? 6.5 : 8.5) - spec.tier * 0.8;
        for (let k = 0; k < 3; k++) {
          if (isMyPart(k, this.team)) {
            const on = Math.hypot(pos[k].x - me.x, pos[k].z - me.z) < 1.2;
            if (on) {
              if (!lit[k]) this.ctx.audio.playPulse(392 + k * 98, 0.12, 'triangle');
              until[k] = elapsed + hold;
              lit[k] = true;
            } else if (lit[k] && elapsed > until[k]) lit[k] = false;
          }
          const m = tops[k].material as THREE.MeshBasicMaterial;
          m.color.setHex(partColourHex(k, this.team));
          m.opacity = lit[k] ? 1 : 0.3;
          tops[k].position.y = lit[k] ? 0.32 : 0.27;
        }
        return lit[0] && lit[1] && lit[2];
      },
      prompt: () => `Stand on your plate · ${lit.filter(Boolean).length} of 3 lit`,
      metric: () => `PLATES ${lit.filter(Boolean).length}/3`,
      part: () => `light the ${partName(this.team.rank % 3, this.team)} plate`,
    };
  }

  private bellsTrial(spec: TrialSpec, i: number, stage: number, seed: number): Trial {
    const group = new THREE.Group();
    const r = rng(seed);
    const length = Math.min(7, 3 + spec.tier + Math.floor(stage / 4));
    const seq: number[] = [];
    for (let k = 0; k < length; k++) {
      let b = Math.floor(r() * 3);
      if (k > 0 && b === seq[k - 1]) b = (b + 1) % 3;
      seq.push(b);
    }
    const pos: THREE.Vector3[] = [];
    const bells: THREE.Mesh[] = [];
    const halos: THREE.Mesh[] = [];
    const notes = [523.25, 659.25, 783.99];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 6 + stage * 0.3;
      const p = new THREE.Vector3(Math.cos(a) * 6, 0, Math.sin(a) * 6);
      pos.push(p);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 8), mat(0x8a7a55));
      post.position.copy(p).setY(1.3);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 0.9, 20, 1, true), mat(0xd4a84a, { metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
      bell.position.copy(p).setY(2.2);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.06, 8, 40), glowMat(0xffffff, 0.9));
      halo.rotation.x = Math.PI / 2;
      halo.position.copy(p).setY(3.0);
      halo.visible = false;
      group.add(post, bell, halo);
      bells.push(bell);
      halos.push(halo);
    }
    let progress = 0;
    let lastSeen = 0;
    let showT = 0; // > 0: the arena is playing the tune
    const swing = [0, 0, 0];
    const field: SharedField = {
      key: `ct${i}.prog`,
      kind: 'any',
      get: () => progress,
      set: (v: SharedValue) => {
        if (typeof v === 'number') progress = v;
      },
    };
    const STEP = 0.75;
    const ring = (b: number) => {
      swing[b] = 1;
      this.ctx.audio.playPulse(notes[b], 0.16, 'sine');
    };
    let started = false;
    let lastNote = -1;
    return {
      spec,
      group,
      fields: [field],
      update: (dt, _t, input, me) => {
        if (!started) {
          started = true;
          showT = length * STEP + 0.8;
        }
        // Someone rang the wrong bell (here or remotely): play the tune again
        if (progress < lastSeen && progress === 0) {
          showT = length * STEP + 0.8;
          lastNote = -1;
        }
        lastSeen = progress;
        if (showT > 0) {
          showT -= dt;
          const k = Math.floor((length * STEP + 0.8 - showT - 0.8) / STEP);
          if (k >= 0 && k < length && k !== lastNote) {
            lastNote = k;
            ring(seq[k]);
          }
        }
        for (let b = 0; b < 3; b++) {
          swing[b] = Math.max(0, swing[b] - dt * 2.5);
          bells[b].rotation.z = Math.sin(swing[b] * 14) * swing[b] * 0.35;
          (bells[b].material as THREE.MeshStandardMaterial).emissive.setHex(partColourHex(b, this.team));
          (bells[b].material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + swing[b];
          const halo = halos[b];
          halo.visible = showT <= 0 && progress < length && seq[progress] === b;
          (halo.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(b, this.team));
        }
        if (showT <= 0 && input.justPressed.has('Space')) {
          for (let b = 0; b < 3; b++) {
            if (!isMyPart(b, this.team) || Math.hypot(pos[b].x - me.x, pos[b].z - me.z) > 2.2) continue;
            ring(b);
            if (seq[progress] === b) progress += 1;
            else {
              this.ctx.audio.playErrorThud();
              progress = 0;
            }
            break;
          }
        }
        return progress >= length;
      },
      debugTarget: () => (showT > 0 || progress >= length ? null : [pos[seq[progress]].x, pos[seq[progress]].z]),
      prompt: () => (showT > 0 ? 'Listen… watch which bells ring' : `Ring the glowing bell (SPACE beside it) · ${progress}/${length}`),
      metric: () => `TUNE ${progress}/${length}`,
      part: () => `ring the ${partName(this.team.rank % 3, this.team)} bell on its turn`,
    };
  }

  private dialsTrial(spec: TrialSpec, i: number, stage: number, seed: number): Trial {
    const group = new THREE.Group();
    const r = rng(seed);
    const steps = spec.tier > 0 ? 12 : 8;
    const dial = [0, 0, 0];
    const target = [0, 0, 0];
    const pos: THREE.Vector3[] = [];
    const mirrors: THREE.Group[] = [];
    const beams: THREE.Mesh[] = [];
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0xaee9ff, emissive: 0x3aa0ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
    crystal.position.y = 1.4;
    group.add(crystal);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + stage * 0.5;
      const p = new THREE.Vector3(Math.cos(a) * 8, 0, Math.sin(a) * 8);
      pos.push(p);
      // The step whose direction points from this mirror to the centre
      const toCentre = Math.atan2(-p.z, -p.x);
      target[k] = ((Math.round((toCentre / (Math.PI * 2)) * steps) % steps) + steps) % steps;
      dial[k] = (target[k] + 2 + Math.floor(r() * (steps - 3))) % steps;
      const m = new THREE.Group();
      m.position.copy(p);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.2, 12), mat(0x3a4266));
      stand.position.y = 0.6;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 1.0), new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 0.9, roughness: 0.1 }));
      glass.position.y = 1.5;
      m.add(stand, glass);
      group.add(m);
      mirrors.push(m);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), glowMat(0xffffff, 0.85));
      beam.rotation.z = Math.PI / 2;
      const holder = new THREE.Group();
      holder.position.copy(p).setY(1.4);
      beam.position.x = 4;
      beam.scale.y = 8;
      holder.add(beam);
      group.add(holder);
      beams.push(beam);
    }
    const fields: SharedField[] = [0, 1, 2].map((k) => ({
      key: `ct${i}.dial${k}`,
      kind: 'any' as const,
      get: () => dial[k],
      set: (v: SharedValue) => {
        if (typeof v === 'number') dial[k] = ((Math.round(v) % steps) + steps) % steps;
      },
    }));
    const aligned = (k: number) => dial[k] === target[k];
    return {
      spec,
      group,
      fields,
      update: (_dt, t, input, me) => {
        crystal.rotation.y = t * 0.8;
        if (input.justPressed.has('Space')) {
          for (let k = 0; k < 3; k++) {
            if (!isMyPart(k, this.team) || Math.hypot(pos[k].x - me.x, pos[k].z - me.z) > 2.2) continue;
            dial[k] = (dial[k] + 1) % steps;
            this.ctx.audio.playPulse(aligned(k) ? 880 : 330, 0.1, 'triangle');
            break;
          }
        }
        let all = 0;
        for (let k = 0; k < 3; k++) {
          const ang = (dial[k] / steps) * Math.PI * 2;
          const holder = beams[k].parent!;
          holder.rotation.y = -ang;
          mirrors[k].rotation.y = -ang;
          const ok = aligned(k);
          if (ok) all += 1;
          (beams[k].material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x7cf5a0 : partColourHex(k, this.team));
        }
        (crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + all * 0.8;
        return all === 3;
      },
      debugTarget: () => {
        const k = [0, 1, 2].find((j) => !aligned(j));
        return k === undefined ? null : [pos[k].x, pos[k].z];
      },
      prompt: () => `Turn your mirror (SPACE beside it) until its beam hits the crystal · ${[0, 1, 2].filter(aligned).length}/3`,
      metric: () => `BEAMS ${[0, 1, 2].filter(aligned).length}/3`,
      part: () => `aim the ${partName(this.team.rank % 3, this.team)} mirror`,
    };
  }

  private tesseractTrial(spec: TrialSpec, i: number): Trial {
    const group = new THREE.Group();
    const cube = buildTesseract();
    cube.group.position.y = 3.2;
    group.add(cube.group);
    const charge = [0, 0, 0];
    const pos: THREE.Vector3[] = [];
    const fills: THREE.Mesh[] = [];
    const tethers: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 - Math.PI / 2;
      const p = new THREE.Vector3(Math.cos(a) * 7.5, 0, Math.sin(a) * 7.5);
      pos.push(p);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 6), mat(0x1d2440, { metalness: 0.5, roughness: 0.4 }));
      pylon.position.copy(p).setY(1.2);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), glowMat(0x4fc3ff, 0.9));
      fill.position.copy(p);
      group.add(pylon, fill);
      fills.push(fill);
      // A thread of blue fire from the pylon to the cube, brighter as it charges
      const dir = new THREE.Vector3(-p.x, 3.2 - 2.4, -p.z);
      const len = dir.length();
      const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), glowMat(0x7fd8ff, 0.0));
      tether.position.set(p.x / 2, (2.4 + 3.2) / 2, p.z / 2);
      tether.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      group.add(tether);
      tethers.push(tether);
    }
    const fields: SharedField[] = [0, 1, 2].map((k) => ({
      key: `ct${i}.charge${k}`,
      kind: 'max' as const,
      get: () => charge[k],
      set: (v: SharedValue) => {
        if (typeof v === 'number') charge[k] = Math.max(charge[k], Math.min(1, v));
      },
    }));
    let open = 0; // 0 → 1 as the cube opens
    let inside = false;
    let humming = 0;
    const full = () => charge[0] >= 1 && charge[1] >= 1 && charge[2] >= 1;
    return {
      spec,
      group,
      fields,
      update: (dt, t, input, me) => {
        const seconds = this.team.size >= 3 ? 5 : 3.5;
        let holding = false;
        for (let k = 0; k < 3; k++) {
          if (isMyPart(k, this.team) && input.keys.has('Space') && Math.hypot(pos[k].x - me.x, pos[k].z - me.z) < 2.2 && charge[k] < 1) {
            charge[k] = Math.min(1, charge[k] + dt / seconds);
            holding = true;
          }
          const c = charge[k];
          fills[k].scale.y = Math.max(0.02, c * 2.4);
          fills[k].position.y = (c * 2.4) / 2;
          (fills[k].material as THREE.MeshBasicMaterial).color.setHex(c >= 1 ? 0x9fe8ff : partColourHex(k, this.team));
          (tethers[k].material as THREE.MeshBasicMaterial).opacity = c * (0.55 + Math.sin(t * 9 + k) * 0.25);
        }
        if (holding) {
          humming -= dt;
          if (humming <= 0) {
            humming = 0.35;
            this.ctx.audio.playPulse(110 + (charge[0] + charge[1] + charge[2]) * 90, 0.08, 'sawtooth');
          }
        }
        const total = (charge[0] + charge[1] + charge[2]) / 3;
        if (full()) {
          if (open === 0) {
            this.ctx.audio.playBreakoutRiser(4);
            this.ctx.notifyCenterToast('THE TESSERACT OPENS', 2.4);
          }
          open = Math.min(1, open + dt * 0.5);
        }
        cube.update(dt, t, total, open);
        if (open >= 1 && !inside && Math.hypot(me.x, me.z) < 1.8) {
          inside = true;
          this.ctx.audio.playLockChime(9);
        }
        return false;
      },
      debugTarget: () => {
        if (open >= 1) return [0, 0];
        const k = [0, 1, 2].find((j) => charge[j] < 1);
        return k === undefined ? null : [pos[k].x, pos[k].z];
      },
      prompt: () =>
        inside
          ? 'Through the portal… waiting for your friends'
          : open >= 1
            ? 'The portal is open: walk into the light at the centre!'
            : `Hold SPACE at your pylon to charge the Tesseract · ${Math.round(((charge[0] + charge[1] + charge[2]) / 3) * 100)}%`,
      metric: () => `TESSERACT ${Math.round(((charge[0] + charge[1] + charge[2]) / 3) * 100)}%`,
      part: () => (open >= 1 ? 'walk into the portal' : `charge the ${partName(this.team.rank % 3, this.team)} pylon`),
      entered: () => inside,
    };
  }

  // ───────────── lifecycle ─────────────

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
  }

  /** Every trial's shared pieces, plus which trial the team is on. */
  sharedFields(): SharedField[] {
    const index: SharedField = {
      key: 'ct.index',
      kind: 'max',
      get: () => this.sharedIndex,
      set: (v: SharedValue) => {
        if (typeof v === 'number') this.sharedIndex = Math.max(this.sharedIndex, Math.min(this.trials.length, Math.round(v)));
      },
    };
    return [index, ...this.trials.flatMap((t) => t.fields)];
  }

  isRunning(): boolean {
    return this.phase === 'running';
  }

  private begin(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'running';
    const scene = this.ctx.scene;
    this.hidden = [];
    for (const child of scene.children) {
      if (child === this.group) continue;
      this.hidden.push([child, child.visible]);
      child.visible = false;
    }
    this.savedBg = scene.background as THREE.Color | THREE.Texture | null;
    this.savedFog = scene.fog;
    scene.background = this.bgColour;
    scene.fog = new THREE.Fog(this.fogColour, 40, 120);
    const cam = this.ctx.camera;
    this.savedCam.pos.copy(cam.position);
    this.savedCam.quat.copy(cam.quaternion);
    this.savedCam.fov = cam.fov;
    if (!this.group.parent) scene.add(this.group);
    this.group.visible = true;
    this.me.set(0, 0, RADIUS - 2.5);
    this.hooks.onBegin();
    this.showTrial(Math.min(this.sharedIndex, this.trials.length - 1), true);
  }

  private end(): void {
    if (this.phase !== 'running') return;
    this.phase = 'done';
    const scene = this.ctx.scene;
    for (const [obj, vis] of this.hidden) obj.visible = vis;
    this.hidden = [];
    scene.background = this.savedBg;
    scene.fog = this.savedFog;
    const cam = this.ctx.camera;
    cam.position.copy(this.savedCam.pos);
    cam.quaternion.copy(this.savedCam.quat);
    cam.fov = this.savedCam.fov;
    cam.updateProjectionMatrix();
    this.group.visible = false;
    this.hooks.onEnd();
  }

  private showTrial(k: number, first = false): void {
    this.index = k;
    this.trials.forEach((t, i) => (t.group.visible = i === k));
    const spec = this.trials[k]?.spec;
    if (!spec) return;
    if (!first || k > 0 || spec.kind === 'tesseract') this.ctx.notifyCenterToast(spec.kind === 'tesseract' ? 'THE TESSERACT' : `TEAM TRIAL · ${spec.name}`, 2.6);
    else this.ctx.notifyCenterToast(`LIFTED BETWEEN WORLDS · ${spec.name}`, 2.6);
  }

  /** The combined lock the team is on. */
  private combined(): number {
    return this.innerLast + Math.min(this.index, this.trials.length - 1);
  }

  /**
   * One frame of the stage: the world itself until its breakout comes up, then the trials,
   * then the world again for its breakout (4D: the Tesseract finishes the stage).
   * Lock indices in the result are the combined ones (ten per dimension).
   */
  step(inner: ChamberController, dt: number, t: number, input: InputState): ChamberUpdateResult {
    if (this.phase === 'waiting') {
      const r = inner.update(dt, t, input);
      if (r.lockIndex < this.innerLast && !r.completed) return r;
      this.begin();
      return this.run(0, t, NO_INPUT);
    }
    if (this.phase === 'running') return this.run(dt, t, input);
    const r = inner.update(dt, t, input);
    r.lockIndex = toCombined(this.plan, r.lockIndex);
    return r;
  }

  private run(dt: number, t: number, input: InputState): ChamberUpdateResult {
    // The team moved on (a friend finished this trial): follow
    while (this.sharedIndex > this.index && this.index < this.trials.length) {
      this.solved(false);
      if (this.phase !== 'running') return this.resultAfterEnd();
    }
    this.walk(dt, input);
    const trial = this.trials[this.index];
    const done = trial.update(dt, t, input, this.me);
    if (done && this.sharedIndex === this.index) {
      this.sharedIndex = this.index + 1;
      this.solved(true);
      if (this.phase !== 'running') return this.resultAfterEnd();
    }
    this.placeCamera(dt);
    this.animateFriends(t);
    const completed = trial.entered?.() ?? false;
    return {
      lockIndex: completed ? lockCount(this.plan) - 1 : this.combined(),
      completed,
      metricText: trial.metric(),
      centerPrompt: trial.prompt(this.me),
      controlsOverride: '<strong>WASD / ←↑→↓</strong> Walk · <strong>SPACE</strong> Use / hold at a pylon · <strong>H</strong> Hint',
      strainLevel: trial.spec.kind === 'tesseract' ? 0.15 : 0.05,
      warpPulse: 0,
    };
  }

  private resultAfterEnd(): ChamberUpdateResult {
    return { lockIndex: toCombined(this.plan, this.innerLast) };
  }

  /** The trial is finished (by you, `local`, or by a friend): chime, and on to the next. */
  private solved(local: boolean): void {
    const k = this.index;
    this.ctx.audio.playLockChime(Math.min(9, this.innerLast + k));
    this.ctx.notifyLockSolved(this.innerLast + k);
    if (!local) this.sharedIndex = Math.max(this.sharedIndex, k + 1);
    if (k + 1 >= this.trials.length) {
      this.index = this.trials.length;
      this.end();
      return;
    }
    this.showTrial(k + 1);
  }

  private walk(dt: number, input: InputState): void {
    const k = input.keys;
    let x = 0;
    let z = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    this.move.set(x, 0, z);
    if (this.move.lengthSq() > 0) this.move.normalize().multiplyScalar(WALK * dt);
    this.me.add(this.move);
    const d = Math.hypot(this.me.x, this.me.z);
    if (d > RADIUS - 0.6) this.me.multiplyScalar((RADIUS - 0.6) / d);
    this.avatar.position.copy(this.me);
    const colour = this.team.colours[this.team.rank] ?? PART_COLOURS[0];
    (this.avatarCore.material as THREE.MeshBasicMaterial).color.set(colour);
    (this.avatarRing.material as THREE.MeshBasicMaterial).color.set(colour);
    this.avatarCore.position.y = 0.75 + Math.sin(performance.now() * 0.004) * 0.08;
  }

  private placeCamera(dt: number): void {
    const cam = this.ctx.camera;
    this.camTarget.set(this.me.x * 0.55, ORIGIN_Y + 1.2, this.me.z * 0.55);
    this.camPos.set(this.camTarget.x, ORIGIN_Y + 13, this.camTarget.z + 15);
    const k = dt <= 0 ? 1 : Math.min(1, dt * 4);
    cam.position.lerp(this.camPos, k);
    if (cam.fov !== 55) {
      cam.fov = 55;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(this.camTarget);
  }

  private animateFriends(t: number): void {
    let n = 0;
    for (const f of this.friends) {
      if (f.y < ARENA_MIN_Y || n >= this.friendOrbs.length) continue;
      const orb = this.friendOrbs[n++];
      orb.visible = true;
      orb.position.set(f.x, 0.75 + Math.sin(t * 3 + n) * 0.08, f.z);
      if (f.color) (orb.material as THREE.MeshBasicMaterial).color.set(f.color);
    }
    for (; n < this.friendOrbs.length; n++) this.friendOrbs[n].visible = false;
  }

  // ───────────── what the app asks of a stage ─────────────

  setTeam(team: TeamInfo): void {
    this.team = team;
  }

  setCoopFriends(friends: { x: number; y: number; z: number; color?: string }[]): void {
    this.friends.length = 0;
    for (const f of friends) this.friends.push({ x: f.x, y: f.y, z: f.z, color: f.color });
  }

  freeTeamPlay(): boolean {
    return true;
  }

  teamPart(): string | null {
    return this.phase === 'running' ? this.trials[this.index]?.part() ?? null : null;
  }

  getFocusPoint(): THREE.Vector3 {
    return this.focus.set(this.me.x, ORIGIN_Y + 0.75, this.me.z);
  }

  triggerGhostHint(): string {
    return this.trials[this.index]?.spec.hint ?? '';
  }

  /** R: back to the middle of the arena. */
  resetCurrentLock(): void {
    this.me.set(0, 0, RADIUS - 2.5);
  }

  /** Nārada helps the team past this trial (not the Tesseract: it is the way out). */
  skipTrial(): boolean {
    if (this.phase !== 'running') return false;
    if (this.trials[this.index]?.spec.kind === 'tesseract') return false;
    this.sharedIndex = Math.max(this.sharedIndex, this.index + 1);
    return true;
  }

  /** Testing. */
  debugState(): { phase: string; index: number; shared: number; kind: string | null; target: [number, number] | null; me: [number, number]; lock: number } {
    return { phase: this.phase, index: this.index, shared: this.sharedIndex, kind: this.trials[this.index]?.spec.kind ?? null, target: this.trials[this.index]?.debugTarget?.() ?? null, me: [this.me.x, this.me.z], lock: this.combined() };
  }

  /** Testing. */
  debugMoveTo(x: number, z: number): void {
    this.me.set(x, 0, z);
  }

  dispose(): void {
    if (this.phase === 'running') this.end();
    this.group.removeFromParent();
    disposeTree(this.group);
  }
}
