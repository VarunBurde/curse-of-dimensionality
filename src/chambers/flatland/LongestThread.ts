import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { FlatShape, flatDisk, flatBox, rgbFromHex } from '../../core/FlatlandOptics';
import { TeamInfo } from '../../core/TeamParts';
import { FlatHost, FlatPage, FlatStep } from './FlatTrial';

/**
 * Page 7 · "The Longest Thread"
 * Queen Dido was promised as much land as an ox-hide could enclose. She cut it into one long
 * thread and laid it in a circle. On a flat page, a thread of fixed length can be laid in any
 * shape, and the shape decides how much of the page it holds: a triangle the least, then a square,
 * a hexagon… and a circle the most of all (the isoperimetric theorem; Zenodorus knew it in the
 * 2nd century BC, Steiner proved it in 1838).
 *
 * Eight seeds lie round the stake. At the stake, Q / E lay the same thread in a different shape;
 * SPACE pulls it tight. Every seed inside the thread sprouts.
 */

const STAKE: [number, number] = [0, 0];
const LENGTH = Math.PI * 2 * 3; // a thread that would make a circle of radius 3
const SHAPES = [3, 4, 6, 0] as const; // 0 = circle
const NAMES = ['TRIANGLE', 'SQUARE', 'HEXAGON', 'CIRCLE'];
const SEED_R = 2.85;
const SEED_ANGLES = [0, 30, 90, 150, 180, 210, 270, 330].map((d) => (d * Math.PI) / 180);
const SEEDS: [number, number][] = SEED_ANGLES.map((a) => [STAKE[0] + Math.cos(a) * SEED_R, STAKE[1] + Math.sin(a) * SEED_R]);

/** The loop's corners (a circle: many) for a thread of LENGTH laid as an n-gon round the stake. */
function loop(sides: number): [number, number][] {
  const n = sides || 96;
  const circum = LENGTH / (2 * n * Math.sin(Math.PI / n)); // circumradius of an n-gon of this perimeter
  const turn = sides === 4 ? Math.PI / 4 : sides === 6 ? 0 : sides === 3 ? Math.PI / 2 : 0;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    out.push([STAKE[0] + Math.cos(a) * circum, STAKE[1] + Math.sin(a) * circum]);
  }
  return out;
}

function inside(p: [number, number][], x: number, z: number): boolean {
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i];
    const [bx, bz] = p[(i + 1) % p.length];
    if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < 0) return false;
  }
  return true;
}

function area(sides: number): number {
  if (!sides) return (LENGTH * LENGTH) / (4 * Math.PI);
  return (LENGTH * LENGTH) / (4 * sides * Math.tan(Math.PI / sides));
}

export class LongestThread implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-6.5, 4.5];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither · at the stake: <strong>Q / E</strong> Lay the thread in another shape · <strong>SPACE</strong> Pull it tight · <strong>H</strong> Hint';

  private shape = 0;
  private sprouted: boolean[] = SEEDS.map(() => false);
  private solved = false;
  private doneT = 0;
  private line: THREE.LineLoop;
  private seeds: THREE.Mesh[] = [];
  private sprouts: THREE.Mesh[] = [];
  private shown = -1;

  constructor() {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x7a5232 }));
    stake.position.set(STAKE[0], 0.35, STAKE[1]);
    this.line = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc0392b }));
    this.line.position.y = 0.06;
    this.group.add(stake, this.line);
    SEEDS.forEach(([x, z]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
      s.position.set(x, 0.1, z);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 7), new THREE.MeshStandardMaterial({ color: 0x3f8f4a, emissive: 0x0f3d1a }));
      sp.position.set(x, 0.4, z);
      sp.visible = false;
      this.seeds.push(s);
      this.sprouts.push(sp);
      this.group.add(s, sp);
    });
    this.layThread();
  }

  private layThread(): void {
    if (this.shown === this.shape) return;
    this.shown = this.shape;
    const pts = loop(SHAPES[this.shape]).map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.line.geometry.dispose();
    this.line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  reset(): void {
    this.shape = 0;
    this.sprouted = SEEDS.map(() => false);
    this.solved = false;
    this.doneT = 0;
  }

  blocked(x: number, z: number): boolean {
    return Math.hypot(x - STAKE[0], z - STAKE[1]) < 0.45;
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    const atStake = Math.hypot(host.player.x - STAKE[0], host.player.y - STAKE[1]) < 1.6;
    if (!this.solved && atStake) {
      if (input.justPressed.has('KeyE')) this.shape = (this.shape + 1) % SHAPES.length;
      if (input.justPressed.has('KeyQ')) this.shape = (this.shape + SHAPES.length - 1) % SHAPES.length;
      if (input.justPressed.has('KeyQ') || input.justPressed.has('KeyE')) host.ctx.audio.playPulse(300 + this.shape * 80, 0.06, 'triangle');
      if (input.justPressed.has('Space')) {
        const p = loop(SHAPES[this.shape]);
        this.sprouted = SEEDS.map(([x, z]) => inside(p, x, z));
        const n = this.sprouted.filter(Boolean).length;
        if (n === SEEDS.length) {
          this.solved = true;
          host.ctx.audio.playPulse(660, 0.2, 'sine');
          host.ctx.notifyCenterToast('THE CIRCLE HOLDS THEM ALL: THE SAME THREAD, THE MOST LAND', 2.6);
        } else {
          host.ctx.audio.playPulse(220, 0.1, 'triangle');
          host.ctx.notifyCenterToast(`${NAMES[this.shape]}: ${n} OF ${SEEDS.length} SEEDS INSIDE · SAME THREAD, ANOTHER SHAPE?`, 2.4);
        }
      }
    }
    if (this.solved) this.shape = 3;
    this.layThread();
    (this.line.material as THREE.LineBasicMaterial).color.setHex(this.solved ? 0x10b981 : 0xc0392b);
    this.sprouts.forEach((s, i) => {
      s.visible = this.sprouted[i] || this.solved;
      s.scale.setScalar(1 + 0.08 * Math.sin(elapsed * 3 + i));
    });
    if (this.solved) {
      this.doneT += dt;
      if (this.doneT > 2.2) return { metric: '', prompt: '', solved: true };
      return { metric: 'EVERY SEED SPROUTS', prompt: 'OF ALL SHAPES WITH THE SAME EDGE, THE CIRCLE HOLDS THE MOST' };
    }
    const ratios = SHAPES.map((s, i) => `${NAMES[i][0]}${NAMES[i].slice(1).toLowerCase()} ${area(s).toFixed(1)}`).join(' · ');
    return {
      metric: `THREAD ${LENGTH.toFixed(1)} LONG · NOW A ${NAMES[this.shape]} HOLDING ${area(SHAPES[this.shape]).toFixed(1)} SQUARES OF PAGE · (${ratios})`,
      prompt: atStake ? 'Q / E LAY THE SAME THREAD IN ANOTHER SHAPE · SPACE PULLS IT TIGHT' : 'GO TO THE STAKE: ONE THREAD, EIGHT SEEDS, AND ONLY ONE SHAPE HOLDS THEM ALL',
    };
  }

  eyeShapes(): FlatShape[] {
    return [
      flatBox(STAKE[0], STAKE[1], 0.2, 0.2, rgbFromHex(0x7a5232, 1.2)),
      ...SEEDS.map(([x, z], i) => flatDisk(x, z, 0.2, rgbFromHex(this.sprouted[i] ? 0x3f8f4a : 0x8b5a2b, 1.6), 3)),
    ];
  }

  hint(): string {
    return 'HINT: The thread is always the same length. A pointy shape wastes it on corners; the rounder the shape, the more page it holds. Try them all, and read the numbers in the bar.';
  }

  teamPart(_team: TeamInfo): string {
    return 'One of you lays the thread at the stake; the others stand by the seeds and say which ones are left out.';
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'threadShape', kind: 'any', get: () => this.shape, set: (v) => (this.shape = typeof v === 'number' ? v : this.shape) },
      { key: 'threadSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}
