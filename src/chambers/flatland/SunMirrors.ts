import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatDisk, FlatShape, FlatSolid, rgbFromHex } from '../../core/FlatlandOptics';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import {
  buildWallMeshes,
  FlatHost,
  FlatPage,
  FlatStep,
  hitsWall,
  PAPER,
  segDist,
  Wall,
  wallShapes,
} from './FlatTrial';

/**
 * Page 4 · "Mirrors of the Sun"
 * A sunbeam shines across the page. Ink walls are in its way. Turn the three mirrors (Q / E
 * when you stand next to one; they click into place when you let go) so the light bounces from
 * mirror to mirror and reaches the crystal. In co-op each mirror belongs to one player (its
 * colour), so the beam only gets there when everybody does their part.
 */

const LAMP = new THREE.Vector2(-9.0, -5.0);
const LAMP_DIR = new THREE.Vector2(1, 0);
const MIRRORS: [number, number][] = [
  [-3.5, -5.0],
  [-3.5, 2.6],
  [5.0, 2.6],
];
const START_ANGLES = [90, 0, 90].map((d) => (d * Math.PI) / 180);
const MIRROR_HALF = 0.8;
const CRYSTAL = new THREE.Vector2(5.0, -5.0);
const CRYSTAL_R = 0.6;
const REACH = 1.9;
const SNAP = Math.PI / 12; // 15°
const MAX_BOUNCES = 8;

interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

export class SunMirrors implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-7.6, 0.5];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>Q / E</strong> Turn the mirror next to you · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private walls: Wall[] = [
    // A wall the beam can't pass: it has to go round, mirror to mirror
    { ax: 0.5, az: -7.0, bx: 0.5, bz: 0.9 },
    { ax: -7.0, az: -2.2, bx: -4.6, bz: -2.2 },
  ];
  private angles = [...START_ANGLES];
  private turning = [false, false, false];
  private litFor = 0;
  private solved = false;
  private doneT = 0;
  private beam: Seg[] = [];
  private beamMeshes: THREE.Mesh[] = [];
  private mirrorGroups: THREE.Group[] = [];
  private mirrorRings: THREE.Mesh[] = [];
  private crystal: THREE.Mesh;
  private crystalMat: THREE.MeshStandardMaterial;
  private lastTeamKey = '';

  constructor() {
    this.group.add(buildWallMeshes(this.walls).group);

    // The sun lamp at the left edge
    const lamp = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.9, roughness: 0.3 })
    );
    base.position.y = 0.18;
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffc94a, emissiveIntensity: 2.2 })
    );
    sun.position.y = 0.62;
    lamp.add(base, sun);
    for (let i = 0; i < 10; i++) {
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.34, 6),
        new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffb020, emissiveIntensity: 1.6 })
      );
      const a = (i / 10) * Math.PI * 2;
      ray.position.set(Math.cos(a) * 0.62, 0.62, Math.sin(a) * 0.62);
      ray.rotation.z = -Math.PI / 2;
      ray.rotation.y = -a;
      lamp.add(ray);
    }
    lamp.position.set(LAMP.x - 0.3, 0, LAMP.y);
    this.group.add(lamp);

    // The mirrors: a silver pane on a stand, ringed in its owner's colour
    MIRRORS.forEach(([x, z]) => {
      const g = new THREE.Group();
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(MIRROR_HALF * 2, 0.7, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xe5edf5, metalness: 1, roughness: 0.08, envMapIntensity: 2 })
      );
      pane.position.y = 0.42;
      pane.castShadow = true;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(MIRROR_HALF * 2 + 0.14, 0.12, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.9, roughness: 0.3 })
      );
      frame.position.y = 0.06;
      g.add(pane, frame);
      g.position.set(x, 0, z);
      this.mirrorGroups.push(g);
      this.group.add(g);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.0, 1.16, 48),
        new THREE.MeshBasicMaterial({ color: 0xf5c451, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, z);
      this.mirrorRings.push(ring);
      this.group.add(ring);
    });

    // The crystal the light must reach
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x9be7ff,
      emissive: 0x1e88e5,
      emissiveIntensity: 0.3,
      metalness: 0.2,
      roughness: 0.05,
      transparent: true,
      opacity: 0.9,
    });
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.crystalMat);
    this.crystal.position.set(CRYSTAL.x, 0.7, CRYSTAL.y);
    this.crystal.castShadow = true;
    this.group.add(this.crystal);

    // The beam: a few glowing strips laid on the paper, one per straight run
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i <= MAX_BOUNCES; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.22).rotateX(-Math.PI / 2), beamMat);
      m.position.y = 0.07;
      m.renderOrder = 4;
      m.visible = false;
      this.beamMeshes.push(m);
      this.group.add(m);
    }
  }

  reset(): void {
    this.angles = [...START_ANGLES];
    this.litFor = 0;
    this.solved = false;
    this.doneT = 0;
  }

  blocked(x: number, z: number): boolean {
    if (hitsWall(x, z, this.walls)) return true;
    for (const [mx, mz] of MIRRORS) if (Math.hypot(x - mx, z - mz) < 0.75) return true;
    if (Math.hypot(x - CRYSTAL.x, z - CRYSTAL.y) < 0.8) return true;
    return Math.hypot(x - LAMP.x, z - LAMP.y) < 0.8;
  }

  private mirrorSeg(i: number): Seg {
    const [x, z] = MIRRORS[i];
    const c = Math.cos(this.angles[i]) * MIRROR_HALF;
    const s = Math.sin(this.angles[i]) * MIRROR_HALF;
    return { ax: x - c, az: z - s, bx: x + c, bz: z + s };
  }

  /** Follow the light from the lamp, bouncing off mirrors, until it stops. */
  private traceBeam(): boolean {
    this.beam = [];
    let px = LAMP.x;
    let pz = LAMP.y;
    let dx = LAMP_DIR.x;
    let dz = LAMP_DIR.y;
    let lastMirror = -1;
    for (let bounce = 0; bounce <= MAX_BOUNCES; bounce++) {
      let best = 40;
      let hit: { kind: 'mirror' | 'wall' | 'crystal' | 'edge'; i: number } = { kind: 'edge', i: -1 };
      // Paper edge
      const tx = dx > 0 ? (PAPER.maxX - px) / dx : dx < 0 ? (PAPER.minX - px) / dx : Infinity;
      const tz = dz > 0 ? (PAPER.maxZ - pz) / dz : dz < 0 ? (PAPER.minZ - pz) / dz : Infinity;
      best = Math.min(best, tx, tz);
      // Walls
      for (const w of this.walls) {
        const t = raySeg(px, pz, dx, dz, w);
        if (t !== null && t < best) {
          best = t;
          hit = { kind: 'wall', i: -1 };
        }
      }
      // Mirrors
      for (let i = 0; i < MIRRORS.length; i++) {
        if (i === lastMirror) continue;
        const t = raySeg(px, pz, dx, dz, this.mirrorSeg(i));
        if (t !== null && t < best) {
          best = t;
          hit = { kind: 'mirror', i };
        }
      }
      // Crystal
      const tc = rayCircle(px, pz, dx, dz, CRYSTAL.x, CRYSTAL.y, CRYSTAL_R);
      if (tc !== null && tc < best) {
        best = tc;
        hit = { kind: 'crystal', i: -1 };
      }
      const ex = px + dx * best;
      const ez = pz + dz * best;
      this.beam.push({ ax: px, az: pz, bx: ex, bz: ez });
      if (hit.kind === 'crystal') return true;
      if (hit.kind !== 'mirror') return false;
      // Bounce: reflect about the mirror's normal (both faces are silvered)
      const a = this.angles[hit.i];
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      const d = dx * nx + dz * nz;
      dx -= 2 * d * nx;
      dz -= 2 * d * nz;
      px = ex;
      pz = ez;
      lastMirror = hit.i;
    }
    return false;
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    const team = host.team;
    this.paintParts(team);

    // Q / E turns the nearest mirror that is yours; it clicks to the nearest 15° when let go
    const qe = (input.keys.has('KeyE') ? 1 : 0) - (input.keys.has('KeyQ') ? 1 : 0);
    let near = -1;
    let nearDist = REACH;
    MIRRORS.forEach(([x, z], i) => {
      const d = Math.hypot(host.player.x - x, host.player.y - z);
      if (d < nearDist) {
        nearDist = d;
        near = i;
      }
    });
    const mine = near >= 0 && isMyPart(near, team);
    for (let i = 0; i < MIRRORS.length; i++) {
      const turningNow = qe !== 0 && i === near && mine && !this.solved;
      if (turningNow) this.angles[i] += qe * 1.2 * dt;
      else if (this.turning[i]) this.angles[i] = Math.round(this.angles[i] / SNAP) * SNAP;
      if (this.turning[i] !== turningNow && !turningNow) host.ctx.audio.playPulse(660, 0.08, 'triangle');
      this.turning[i] = turningNow;
      this.mirrorGroups[i].rotation.y = -this.angles[i];
      (this.mirrorRings[i].material as THREE.MeshBasicMaterial).opacity = i === near ? 1 : 0.6;
    }

    const lit = this.traceBeam();
    this.beamMeshes.forEach((m, i) => {
      const s = this.beam[i];
      m.visible = Boolean(s);
      if (!s) return;
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      m.position.set((s.ax + s.bx) / 2, 0.07 + i * 0.002, (s.az + s.bz) / 2);
      m.scale.set(Math.max(0.01, len), 1, 1 + Math.sin(elapsed * 8 + i) * 0.1);
      m.rotation.y = -Math.atan2(s.bz - s.az, s.bx - s.ax);
    });

    if (!this.solved) {
      this.litFor = lit ? this.litFor + dt : Math.max(0, this.litFor - dt * 2);
      if (this.litFor > 1.1) {
        this.solved = true;
        host.ctx.audio.playPulse(1056, 0.25, 'triangle');
        host.ctx.notifyCenterToast('THE SUNLIGHT REACHED THE CRYSTAL!', 2.2);
      }
    }
    this.crystalMat.emissiveIntensity = 0.3 + Math.min(1, this.litFor) * 2.4 + (this.solved ? 1 : 0);
    this.crystal.rotation.y = elapsed * (lit ? 2.4 : 0.6);
    this.crystal.position.y = 0.7 + Math.sin(elapsed * 2) * 0.06;
    if (this.solved) {
      this.doneT += dt;
      if (this.doneT > 1.5) return { metric: '', prompt: '', solved: true };
    }

    let prompt: string;
    if (this.solved) prompt = 'THE CRYSTAL IS SHINING!';
    else if (near >= 0 && !mine) prompt = `THAT'S YOUR FRIEND'S MIRROR (${partName(near, team)}) · TELL THEM WHICH WAY TO TURN IT!`;
    else if (near >= 0) prompt = 'HOLD Q OR E TO TURN THIS MIRROR · IT CLICKS INTO PLACE WHEN YOU LET GO';
    else prompt = 'BOUNCE THE SUNBEAM FROM MIRROR TO MIRROR UNTIL IT REACHES THE BLUE CRYSTAL';
    const deg = (a: number) => `${(((Math.round((a * 180) / Math.PI) % 180) + 180) % 180)}°`;
    return {
      metric: `MIRRORS: ${this.angles.map(deg).join(' · ')}\nTHE LIGHT BOUNCES ${Math.max(0, this.beam.length - 1)} TIME${this.beam.length === 2 ? '' : 'S'}${lit ? ' · IT REACHES THE CRYSTAL!' : ''}`,
      prompt,
    };
  }

  /** Mirror rings take their owners' colours (they change when friends come and go). */
  private paintParts(team: TeamInfo): void {
    const key = `${team.rank}/${team.size}/${team.colours.join()}`;
    if (key === this.lastTeamKey) return;
    this.lastTeamKey = key;
    this.mirrorRings.forEach((r, i) => (r.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(i, team)));
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0x3b5aa8, 1), rgbFromHex(0xe74c3c, 1.2));
    MIRRORS.forEach((_, i) => {
      const seg = this.mirrorSeg(i);
      shapes.push({
        kind: 'solid',
        color: rgbFromHex(0xdfe8f2, 1.4),
        inside: (x: number, z: number) => segDist(x, z, seg) < 0.1,
      } as FlatSolid);
    });
    // The beam is light lying on the page: the worm sees a bright golden line wherever it crosses
    for (const s of this.beam) {
      shapes.push({ kind: 'haze', color: rgbFromHex(0xffd76a, 3), density: 6, inside: (x, z) => segDist(x, z, s) < 0.1 });
    }
    shapes.push(flatDisk(CRYSTAL.x, CRYSTAL.y, CRYSTAL_R, rgbFromHex(0x60c8ff, 1.6 + this.litFor), 5));
    return shapes;
  }

  hint(): string {
    return 'HINT: Light bounces off a mirror like a ball off a wall. Turn the first mirror so the beam goes DOWN to the second mirror, the second so it goes RIGHT to the third, and the third so it goes UP into the crystal. (Each mirror needs to be at a slant, like this: / or \\.)';
  }

  teamPart(team: TeamInfo): string {
    return `Turn ${myPartsLabel(3, team, 'mirror')} (Q / E when you stand next to it) so the sunbeam reaches the crystal.`;
  }

  sharedFields(): SharedField[] {
    return [
      ...MIRRORS.map(
        (_, i): SharedField => ({
          key: `sunMirror${i}`,
          kind: 'any',
          get: () => this.angles[i],
          set: (v) => (this.angles[i] = v as number),
        })
      ),
      { key: 'sunSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}

/** Distance along the ray to segment `s`, or null. */
function raySeg(px: number, pz: number, dx: number, dz: number, s: Seg): number | null {
  const sx = s.bx - s.ax;
  const sz = s.bz - s.az;
  const den = dx * sz - dz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((s.ax - px) * sz - (s.az - pz) * sx) / den;
  const u = ((s.ax - px) * dz - (s.az - pz) * dx) / den;
  return t > 1e-4 && u >= 0 && u <= 1 ? t : null;
}

function rayCircle(px: number, pz: number, dx: number, dz: number, cx: number, cz: number, r: number): number | null {
  const fx = px - cx;
  const fz = pz - cz;
  const b = fx * dx + fz * dz;
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 1e-4 ? t : null;
}
