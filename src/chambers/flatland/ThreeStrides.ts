import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import { myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import {
  buildWallMeshes,
  canvasTexture,
  FlatHost,
  FlatPage,
  FlatStep,
  hitsWall,
  paperDecal,
  squareRoom,
  Wall,
  wallShapes,
} from './FlatTrial';

/**
 * Page 9 · "Three Strides at Once"
 * Trivikrama covered the three worlds in three strides. Three footprints lie inside three
 * sealed squares; all three must be pressed AT THE SAME TIME. A footprint stays lit for a
 * little while after you step off it, so one fast hopper can do it alone; with friends,
 * everyone takes a footprint and stands still together.
 */

const PADS: [number, number][] = [
  [-5.6, -2.6],
  [0, 2.2],
  [5.6, -2.6],
];
const PAD_R = 0.8;
const HOLD_SECONDS = 12;

function footprintTexture(colour: string) {
  return canvasTexture((c, S) => {
    c.fillStyle = colour;
    c.globalAlpha = 0.9;
    // sole
    c.beginPath();
    c.ellipse(S * 0.5, S * 0.62, S * 0.2, S * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    // toes
    const toes: [number, number, number][] = [
      [0.36, 0.26, 0.07],
      [0.46, 0.2, 0.075],
      [0.56, 0.21, 0.07],
      [0.64, 0.26, 0.06],
      [0.7, 0.33, 0.05],
    ];
    for (const [x, y, r] of toes) {
      c.beginPath();
      c.arc(S * x, S * y, S * r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    c.lineWidth = 6;
    c.strokeStyle = 'rgba(29,63,143,0.6)';
    c.beginPath();
    c.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2);
    c.stroke();
  });
}

export class ThreeStrides implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-8.2, 3.2];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>F</strong> Hop over a line · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private walls: Wall[] = PADS.flatMap(([x, z]) => squareRoom(x, z, 1.3));
  /** Seconds each footprint stays lit. */
  private lit = [0, 0, 0];
  private solved = false;
  private doneT = 0;
  private pads: THREE.Mesh[] = [];
  private glows: THREE.Mesh[] = [];
  private bigFoot: THREE.Mesh;
  private lastTeamKey = '';

  constructor() {
    this.group.add(buildWallMeshes(this.walls).group);
    PADS.forEach(([x, z]) => {
      const pad = paperDecal(footprintTexture('#f5c451'), 1.9, 1.9);
      pad.position.set(x, 0.026, z);
      this.pads.push(pad);
      this.group.add(pad);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.98, 1.08, 48),
        new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide, transparent: true, opacity: 0 })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(x, 0.05, z);
      this.glows.push(glow);
      this.group.add(glow);
    });
    // Trivikrama's own great footprint appears when all three are pressed together
    this.bigFoot = paperDecal(footprintTexture('#f59e0b'), 7, 7, 0);
    this.bigFoot.position.set(0, 0.03, -3.2);
    this.group.add(this.bigFoot);
  }

  reset(): void {
    this.lit = [0, 0, 0];
    this.solved = false;
    this.doneT = 0;
    (this.bigFoot.material as THREE.MeshStandardMaterial).opacity = 0;
  }

  blocked(x: number, z: number): boolean {
    return hitsWall(x, z, this.walls);
  }

  update(dt: number, elapsed: number, _input: InputState, host: FlatHost): FlatStep {
    const team = host.team;
    this.paintParts(team);
    const standers = [
      ...(host.hopping ? [] : [{ x: host.player.x, z: host.player.y }]),
      ...host.friends,
    ];
    PADS.forEach(([x, z], i) => {
      const on = standers.some((p) => Math.hypot(p.x - x, p.z - z) < PAD_R);
      if (on && this.lit[i] < HOLD_SECONDS - 0.5) host.ctx.audio.playPulse(392 * (1 + i * 0.25), 0.06, 'sine');
      this.lit[i] = on ? HOLD_SECONDS : Math.max(0, this.lit[i] - dt);
      const g = this.glows[i];
      const left = this.lit[i] / HOLD_SECONDS;
      (g.material as THREE.MeshBasicMaterial).opacity = left > 0 ? 0.5 + 0.5 * Math.sin(elapsed * (on ? 4 : 10)) * 0.5 + 0.25 : 0;
      g.scale.setScalar(0.85 + left * 0.25);
      (this.pads[i].material as THREE.MeshStandardMaterial).emissive.setHex(left > 0 ? 0x6b4a00 : 0x000000);
    });

    if (!this.solved && this.lit.every((t) => t > 0)) {
      this.solved = true;
      host.ctx.audio.playPulse(528, 0.3, 'triangle');
      host.ctx.notifyCenterToast('THREE STRIDES AT ONCE! TRIVIKRAMA’S FOOTPRINT APPEARS', 2.6);
    }
    if (this.solved) {
      this.doneT += dt;
      (this.bigFoot.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, this.doneT);
      if (this.doneT > 2.2) return { metric: '', prompt: '', solved: true };
      return { metric: 'ALL THREE FOOTPRINTS AT ONCE!', prompt: 'THE THREE WORLDS IN THREE STRIDES!' };
    }

    const count = this.lit.filter((t) => t > 0).length;
    const timer = this.lit.map((t, i) => `${partName(i, team)} ${t > 0 ? `${Math.ceil(t)}s` : '—'}`).join(' · ');
    return {
      metric: `FOOTPRINTS LIT: ${count} / 3 · ${timer}`,
      prompt:
        count === 0
          ? 'HOP INTO A SQUARE AND STAND ON ITS FOOTPRINT · ALL THREE MUST GLOW AT THE SAME TIME'
          : `${count} GLOWING! A FOOTPRINT STAYS LIT FOR ${HOLD_SECONDS} SECONDS AFTER YOU LEAVE IT · HURRY TO THE NEXT!`,
    };
  }

  private paintParts(team: TeamInfo): void {
    const k = `${team.rank}/${team.size}/${team.colours.join()}`;
    if (k === this.lastTeamKey) return;
    this.lastTeamKey = k;
    this.pads.forEach((p, i) => {
      const m = p.material as THREE.MeshStandardMaterial;
      m.map = footprintTexture(`#${partColourHex(i, team).toString(16).padStart(6, '0')}`);
      m.needsUpdate = true;
    });
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0x3b5aa8, 1), rgbFromHex(0xe74c3c, 1.2));
    PADS.forEach(([x, z], i) => shapes.push(flatDisk(x, z, PAD_R, rgbFromHex(0xf5c451, this.lit[i] > 0 ? 2.2 : 0.8), 2)));
    return shapes;
  }

  hint(): string {
    return `HINT: Each footprint glows for ${HOLD_SECONDS} seconds after you step off it. Plan a route: hop into the first square, out, run to the next… Playing together? Each of you takes one footprint and you all stand still at the same time!`;
  }

  teamPart(team: TeamInfo): string {
    return `Stand on ${myPartsLabel(3, team, 'footprint')} (hop into its square) while your friends stand on theirs. The rest stay lit for 12 s, so whoever is free can run to them.`;
  }

  sharedFields(): SharedField[] {
    return [{ key: 'stridesSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) }];
  }
}
