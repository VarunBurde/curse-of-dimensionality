import * as THREE from 'three';
import { ChamberContext, InputState, SharedField } from '../../core/types';
import { TeamInfo } from '../../core/TeamParts';

/**
 * One trial in a court of Hanumān's temple, kept in its own module. The chamber owns the human
 * (walking, size, the W-Blink, cameras) and asks the trial what is solid, what to show, and
 * when it is solved.
 */

export type Rect = { x0: number; x1: number; z0: number; z1: number };
export const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 });
export const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export interface TempleHost {
  ctx: ChamberContext;
  /** The human's feet. */
  player: THREE.Vector3;
  /** 0.3 tiny … 1 normal … 2.3 giant. */
  sizeScale: number;
  /** Who plays which part (SOLO when alone). */
  team: TeamInfo;
  /** H pulse, 0..1 (shared in co-op). */
  hintIntensity: number;
}

export interface TempleStep {
  metricText: string;
  centerPrompt: string;
  /** The trial is solved this frame (the chamber moves the temple on). */
  solved?: boolean;
  /** Hands reach out (something within reach). */
  reaching?: boolean;
  strain?: number;
}

export interface TempleTrial {
  readonly group: THREE.Group;
  /** Solid things in this trial's court (the human can't stand there). */
  isSolid(x: number, z: number): boolean;
  /** Runs while it is this trial's turn. */
  update(dt: number, elapsed: number, input: InputState, host: TempleHost): TempleStep;
  /** Runs every frame, whoever's turn it is (lights, idle motion, solved glow). */
  animate(dt: number, elapsed: number, host: TempleHost): void;
  /** Where the beacon of light should stand now (null: nowhere). */
  objective(host: TempleHost): THREE.Vector3 | null;
  /** W-Blink aims that snap here (e.g. an island you can only reach by blinking). */
  blinkSnaps?(host: TempleHost): THREE.Vector3[];
  hint(host: TempleHost): string;
  /** Back to the start of the trial ([R]). */
  reset(): void;
  /** A teammate solved it (or the temple moved past it): show it finished. */
  markSolved(): void;
  /** "YOUR PART: …" in co-op. */
  teamPart(team: TeamInfo): string;
  sharedFields(): SharedField[];
}

/** A short canvas label that floats in the world (always facing the camera). */
export function floatingLabel(w = 3.2, h = 0.8): { sprite: THREE.Sprite; draw: (title: string, sub: string, colour?: string) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(w, h, 1);
  let last = '';
  const draw = (title: string, sub: string, colour = '#f5c451') => {
    const key = title + '|' + sub + '|' + colour;
    if (key === last) return;
    last = key;
    const c = canvas.getContext('2d')!;
    c.clearRect(0, 0, 640, 160);
    c.fillStyle = 'rgba(8,10,18,0.78)';
    c.beginPath();
    c.roundRect(16, 14, 608, 132, 28);
    c.fill();
    c.strokeStyle = colour;
    c.lineWidth = 5;
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = 'bold 44px "Space Grotesk", sans-serif';
    c.fillText(title, 320, 74);
    c.fillStyle = colour;
    c.font = 'bold 30px "JetBrains Mono", monospace';
    c.fillText(sub, 320, 122);
    tex.needsUpdate = true;
  };
  return { sprite, draw };
}

/** A soft glowing ring lying on the floor (part colours, targets). */
export function floorRing(inner: number, outer: number, colour: number, opacity = 0.85): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 48),
    new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}
