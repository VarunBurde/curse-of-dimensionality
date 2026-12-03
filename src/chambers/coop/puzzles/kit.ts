import * as THREE from 'three';
import type { AudioHooks, InputState, SharedField, SharedValue } from '../../../core/types';
import { PART_COLOURS, TeamInfo, isMyPart, partColourHex, partName, partOwner } from '../../../core/TeamParts';
import { glowMat, mat } from '../../human/WorldKit';

/**
 * What every team-trial puzzle is built from. A puzzle lives on the arena's floor (a disc of
 * radius ARENA_R around the origin, y = 0 is the floor), gets three parts (one per colour; in a
 * team each part belongs to one player, alone they are all yours), and keeps everything the team
 * shares in fields registered with `kit.field` (so every player sees the same puzzle).
 *
 * Every puzzle also carries a little autoplayer (`bot`): what the player with a given rank would do
 * next to solve it. The tests use it to prove every puzzle can be finished, alone and as a team.
 */

export const ARENA_R = 13;

export interface BotStep {
  /** Stand here (local x, z). */
  to?: [number, number];
  /** Keys held this frame. */
  keys?: string[];
  /** A key tapped this frame. */
  tap?: string;
}

export interface Puzzle {
  /** One frame while it's this puzzle's turn; true once it is solved. */
  update(dt: number, t: number, input: InputState, me: THREE.Vector3): boolean;
  prompt(): string;
  metric(): string;
  /** "YOUR PART · …" */
  part(): string;
  /** Extra keys for the controls strip (touch buttons are made from it). */
  controls?: string;
  /** Moves the player itself (ice, lines, jumps…); true when it did. */
  move?(dt: number, input: InputState, me: THREE.Vector3): boolean;
  /** Where a new player stands when the puzzle begins. */
  start?: [number, number];
  /** The Tesseract: you went through its portal. */
  entered?(): boolean;
  /** Testing: what the player of this rank does next (null: wait). */
  bot(rank: number, me: THREE.Vector3, t: number): BotStep | null;
}

export interface PuzzleKit {
  readonly group: THREE.Group;
  readonly audio: AudioHooks;
  readonly stage: number;
  /** Seeded random numbers: every player builds the same puzzle. */
  rand(): number;
  team(): TeamInfo;
  mine(part: number): boolean;
  /** The rank of the player who owns this part. */
  owner(part: number): number;
  colour(part: number): number;
  name(part: number): string;
  /** "the CYAN" (or "your" when alone). */
  your(part?: number): string;
  /** A piece of the puzzle every player shares (see SharedField for the kinds). */
  field(name: string, kind: SharedField['kind'], get: () => SharedValue, set: (v: SharedValue) => void): void;
  toast(msg: string): void;
}

export type PuzzleFactory = (kit: PuzzleKit) => Puzzle;

export function makeKit(
  group: THREE.Group,
  audio: AudioHooks,
  stage: number,
  seed: number,
  team: () => TeamInfo,
  fields: SharedField[],
  prefix: string,
  toast: (msg: string) => void
): PuzzleKit {
  let a = seed >>> 0 || 1;
  return {
    group,
    audio,
    stage,
    rand: () => {
      a = (a * 1664525 + 1013904223) >>> 0;
      return a / 4294967296;
    },
    team,
    mine: (p) => isMyPart(p, team()),
    owner: (p) => partOwner(p, team()),
    colour: (p) => partColourHex(p, team()),
    name: (p) => partName(p, team()),
    your: (p) => (team().size <= 1 ? 'your' : `the ${partName(p ?? team().rank, team())}`),
    field: (name, kind, get, set) => fields.push({ key: `${prefix}.${name}`, kind, get, set }),
    toast,
  };
}

// ───────────── small helpers the puzzles share ─────────────

export const dist = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
export const near = (me: THREE.Vector3, x: number, z: number, r = 1.6) => Math.hypot(me.x - x, me.z - z) < r;
export const tapped = (input: InputState, code = 'Space') => input.justPressed.has(code);
export const held = (input: InputState, code = 'Space') => input.keys.has(code);
export const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const wrap = (x: number, n: number) => ((x % n) + n) % n;
export const bool = (v: SharedValue) => v === true;
export const num = (v: SharedValue, fallback = 0) => (typeof v === 'number' ? v : fallback);
export const nums = (v: SharedValue, into: number[]) => {
  if (Array.isArray(v)) for (let i = 0; i < into.length && i < v.length; i++) if (typeof v[i] === 'number') into[i] = v[i] as number;
};
export const bools = (v: SharedValue, into: boolean[], forwardOnly = false) => {
  if (!Array.isArray(v)) return;
  for (let i = 0; i < into.length && i < v.length; i++) {
    const b = v[i] === true;
    into[i] = forwardOnly ? into[i] || b : b;
  }
};

/** A flat round pad on the floor (returns the glowing top, whose colour/opacity you can change). */
export function pad(g: THREE.Group, x: number, z: number, r = 1.1, colour = 0xffffff, opacity = 0.45): THREE.Mesh {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.2, r + 0.3, 0.2, 28), mat(0x262c48));
  base.position.set(x, 0.1, z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 28), glowMat(colour, opacity));
  top.position.set(x, 0.23, z);
  g.add(base, top);
  return top;
}

export function orb(g: THREE.Group, r = 0.35, colour = 0xffffff, opacity = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), glowMat(colour, opacity));
  g.add(m);
  return m;
}

export function box(g: THREE.Group, w: number, h: number, d: number, colour: number, glow = false): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow ? glowMat(colour) : mat(colour));
  g.add(m);
  return m;
}

export function pillar(g: THREE.Group, x: number, z: number, h = 2, colour = 0x3a4266, r = 0.35): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.3, h, 10), mat(colour));
  m.position.set(x, h / 2, z);
  g.add(m);
  return m;
}

export function ring(g: THREE.Group, x: number, z: number, r: number, colour = 0xffffff, opacity = 0.6, width = 0.08): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - width, r + width, 48), glowMat(colour, opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.03, z);
  g.add(m);
  return m;
}

/** A thin glowing segment between two points (re-aimable with `aimBeam`). */
export function beam(g: THREE.Group, colour = 0xffffff, opacity = 0.85, width = 0.06): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(width, width, 1, 6), glowMat(colour, opacity));
  g.add(m);
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
const DIR = new THREE.Vector3();
export function aimBeam(m: THREE.Mesh, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
  DIR.set(x1 - x0, y1 - y0, z1 - z0);
  const len = DIR.length();
  m.visible = len > 0.001;
  if (!m.visible) return;
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(UP, DIR.multiplyScalar(1 / len));
}

export function setColour(m: THREE.Mesh, hex: number, opacity?: number): void {
  const material = m.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
  material.color.setHex(hex);
  if (opacity !== undefined) {
    material.transparent = opacity < 1;
    material.opacity = opacity;
  }
}

export const WHITE = 0xffffff;
export const GREEN = 0x7cf5a0;
export const RED = 0xff6b6b;
export const DIM = 0x3a4266;
export const GOLD = parseInt(PART_COLOURS[0].slice(1), 16);

/** Read WASD / arrows as a direction (x right, z down the screen). */
export function stick(input: InputState): [number, number] {
  const k = input.keys;
  let x = 0;
  let z = 0;
  if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  return [x, z];
}

/** Part numbers 0..n−1 that belong to this rank. */
export function partsOf(rank: number, n: number, team: TeamInfo): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (partOwner(i, team) === rank) out.push(i);
  return out;
}
