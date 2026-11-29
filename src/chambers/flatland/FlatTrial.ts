import * as THREE from 'three';
import { ChamberContext, InputState, SharedField } from '../../core/types';
import { FlatShape, FlatSolid, RGB } from '../../core/FlatlandOptics';
import { TeamInfo } from '../../core/TeamParts';

/**
 * One page of the Flatland storybook: a puzzle laid out on the sheet of graph paper.
 * The chamber owns the worm (movement, the Hop power, the eye); a page owns its own things
 * and says where the worm may go.
 */
export interface FlatHost {
  ctx: ChamberContext;
  /** The worm's head on the paper (x, z). Pages may move it (e.g. teleport back to start). */
  player: THREE.Vector2;
  /** Direction the worm faces (radians, atan2(z, x)). */
  heading: number;
  /** In the air mid-Hop (walls don't block, things on the paper can't be touched). */
  hopping: boolean;
  /** 0..1 progress through the current hop. */
  hopT: number;
  /** H pulse, 0..1. */
  hintIntensity: number;
  /** Co-op: your place in the team (solo: rank 0 of 1). */
  team: TeamInfo;
  /** Co-op: where your friends' worms are on the page. */
  friends: { x: number; z: number }[];
}

export interface FlatStep {
  metric: string;
  prompt: string;
  solved?: boolean;
  strain?: number;
}

export interface FlatPage {
  readonly group: THREE.Group;
  /** Where the worm starts on this page. */
  readonly start: [number, number];
  /** Shown in the controls bar while this page is open. */
  readonly controls: string;
  /** Co-op: every player has their own part on this page (nobody's keys are blocked). */
  readonly free?: boolean;
  /** Co-op: "YOUR PART: …" on this page. */
  teamPart?(team: TeamInfo): string;
  /** Put everything back to the beginning of the page. */
  reset(): void;
  /** True if the worm can't be at (x, z) (inside a wall). */
  blocked(x: number, z: number): boolean;
  /** A hop from (ax, az) wants to land at (bx, bz): the page may shorten it (tall walls). */
  limitHop?(ax: number, az: number, bx: number, bz: number): [number, number];
  /** Called when a hop starts / lands. */
  onHopStart?(host: FlatHost): void;
  onHopLand?(host: FlatHost): void;
  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep;
  /** What exists in the plane, for the worm's one eye. */
  eyeShapes(): FlatShape[];
  hint(): string;
  sharedFields(): SharedField[];
}

// ---------------------------------------------------------------- walls

export interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Too tall to hop over. */
  tall?: boolean;
  /** Hidden walls (open gates) are skipped. */
  open?: boolean;
}

const WORM_RADIUS = 0.3;
const WALL_HALF = 0.14;

export function segDist(px: number, pz: number, w: Wall): number {
  const vx = w.bx - w.ax;
  const vz = w.bz - w.az;
  const len2 = vx * vx + vz * vz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - w.ax) * vx + (pz - w.az) * vz) / len2));
  return Math.hypot(px - (w.ax + vx * t), pz - (w.az + vz * t));
}

export function hitsWall(x: number, z: number, walls: Wall[]): boolean {
  for (const w of walls) if (!w.open && segDist(x, z, w) < WALL_HALF + WORM_RADIUS) return true;
  return false;
}

/** Where along a→b (0..1) the path first crosses a tall wall, or 1 if it doesn't. */
export function firstTallCrossing(ax: number, az: number, bx: number, bz: number, walls: Wall[]): number {
  let best = 1;
  for (const w of walls) {
    if (!w.tall || w.open) continue;
    const t = segmentIntersection(ax, az, bx, bz, w.ax, w.az, w.bx, w.bz);
    if (t !== null && t < best) best = t;
  }
  return best;
}

function segmentIntersection(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number
): number | null {
  const rx = bx - ax;
  const rz = bz - az;
  const sx = dx - cx;
  const sz = dz - cz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / den;
  const u = ((cx - ax) * rz - (cz - az) * rx) / den;
  return t >= 0 && t <= 1 && u >= -0.02 && u <= 1.02 ? t : null;
}

/** Ink lines drawn on the paper; tall walls are red and stand up (you can see you can't hop them). */
export function buildWallMeshes(walls: Wall[]): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x1d3f8f, roughness: 0.35, clearcoat: 0.5 });
  const red = new THREE.MeshPhysicalMaterial({
    color: 0xc0392b,
    roughness: 0.4,
    clearcoat: 0.6,
    emissive: 0x5a0f08,
    emissiveIntensity: 0.4,
  });
  const meshes = walls.map((w) => {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az) + WALL_HALF * 2;
    const h = w.tall ? 0.9 : 0.08;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, WALL_HALF * 2), w.tall ? red : ink);
    m.position.set((w.ax + w.bx) / 2, h / 2, (w.az + w.bz) / 2);
    m.rotation.y = -Math.atan2(w.bz - w.az, w.bx - w.ax);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  });
  return { group, meshes };
}

/** Walls as the worm's eye meets them. */
export function wallShapes(walls: Wall[], ink: RGB, tall: RGB): FlatSolid[] {
  return walls
    .filter((w) => !w.open)
    .map((w) => ({
      kind: 'solid' as const,
      color: w.tall ? tall : ink,
      inside: (x: number, z: number) => segDist(x, z, w) <= WALL_HALF + 0.02,
    }));
}

/** Four walls of a square room. */
export function squareRoom(cx: number, cz: number, half: number, tall = false): Wall[] {
  return [
    { ax: cx - half, az: cz - half, bx: cx + half, bz: cz - half, tall },
    { ax: cx + half, az: cz - half, bx: cx + half, bz: cz + half, tall },
    { ax: cx + half, az: cz + half, bx: cx - half, bz: cz + half, tall },
    { ax: cx - half, az: cz + half, bx: cx - half, bz: cz - half, tall },
  ];
}

// ---------------------------------------------------------------- pictures on the paper

/** A square canvas texture drawn by `draw` (size 256). */
export function canvasTexture(draw: (c: CanvasRenderingContext2D, S: number) => void, S = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext('2d')!;
  draw(c, S);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A flat picture lying on the paper (y slightly above it), facing up. */
export function paperDecal(tex: THREE.Texture, w: number, d: number, opacity = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.85, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.025;
  m.renderOrder = 1;
  return m;
}

/** A glowing goal beacon (the green hexagon used on every page). */
export function beacon(): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.88, 6),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  outer.rotation.x = -Math.PI / 2;
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 6),
    new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide })
  );
  inner.rotation.x = -Math.PI / 2;
  g.add(outer, inner);
  g.position.y = 0.06;
  return g;
}

/** A ring on the paper that fills up while you stand on it (pads you choose by standing). */
export function progressRing(radius: number, color: number): { mesh: THREE.Mesh; set: (p: number) => void } {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.16, 48, 1, 0, 0.0001), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.05;
  let last = -1;
  return {
    mesh,
    set: (p: number) => {
      const q = Math.round(p * 60) / 60;
      if (q === last) return;
      last = q;
      mesh.geometry.dispose();
      mesh.geometry = new THREE.RingGeometry(radius, radius + 0.16, 48, 1, Math.PI / 2, Math.max(0.0001, q * Math.PI * 2));
      mesh.visible = q > 0;
    },
  };
}

export const PAPER = { minX: -9.5, maxX: 9.5, minZ: -7.0, maxZ: 7.0 };
