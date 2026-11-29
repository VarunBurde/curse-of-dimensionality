import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatBox, flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import { beacon, canvasTexture, FlatHost, FlatPage, FlatStep } from './FlatTrial';

/**
 * Page 7 · "Paper Boxes"
 * A river of ink runs down the middle of the page, too wide to hop. Push the three boxes into
 * it to build a bridge: a box pushed into the ink sinks and becomes a stepping stone, and the
 * next box can be pushed over it, one further. All three have to end up in the same row.
 * In co-op each box belongs to one player (its colour), so the team has to agree on the row
 * and take turns in the right order.
 */

const C = 1.2;
const GX = [-7, 7] as const;
const GZ = [-5, 3] as const;
const RIVER_COLS = [-1, 0, 1];
const RIVER_HALF = 1.8;
const BOX_STARTS: [number, number][] = [
  [-3, -1],
  [-5, 0],
  [-4, 2],
];
const WALL_CELLS: [number, number][] = [
  [-6, 2],
  [-6, 3],
  [-3, -3],
];
const GOAL = new THREE.Vector2(7.2, 0);
const PUSH_TIME = 0.18;

interface Box {
  cx: number;
  cz: number;
  sunk: boolean;
  /** Where it's drawn (slides toward its cell). */
  vis: THREE.Vector2;
  mesh: THREE.Mesh;
}

const key = (cx: number, cz: number) => `${cx},${cz}`;

export class PaperBoxes implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-8.4, -4.8];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither (walk into a box to push it) · <strong>R</strong> Start the page again · <strong>H</strong> Hint';

  private boxes: Box[] = [];
  private walls = new Set(WALL_CELLS.map(([x, z]) => key(x, z)));
  private pushCooldown = 0;
  private goal = beacon();
  private river: THREE.Mesh;
  private lastTeamKey = '';
  private bumpNote = 0;

  constructor() {
    // The ink river
    const inkTex = canvasTexture((c, S) => {
      const g = c.createLinearGradient(0, 0, S, 0);
      g.addColorStop(0, '#0b1d4d');
      g.addColorStop(0.5, '#132f7a');
      g.addColorStop(1, '#0b1d4d');
      c.fillStyle = g;
      c.fillRect(0, 0, S, S);
      c.strokeStyle = 'rgba(120,160,255,0.35)';
      c.lineWidth = 3;
      for (let y = 8; y < S; y += 22) {
        c.beginPath();
        for (let x = 0; x <= S; x += 8) c.lineTo(x, y + Math.sin(x * 0.08 + y) * 4);
        c.stroke();
      }
    });
    inkTex.wrapS = inkTex.wrapT = THREE.RepeatWrapping;
    inkTex.repeat.set(1, 4);
    this.river = new THREE.Mesh(
      new THREE.PlaneGeometry(RIVER_HALF * 2, 14).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: inkTex, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.95 })
    );
    this.river.position.set(0, 0.02, 0);
    this.river.receiveShadow = true;
    this.group.add(this.river);

    // Ink-block walls on the left bank
    const wallMat = new THREE.MeshPhysicalMaterial({ color: 0x1d3f8f, roughness: 0.35, clearcoat: 0.5 });
    for (const [cx, cz] of WALL_CELLS) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(C * 0.96, 0.25, C * 0.96), wallMat);
      w.position.set(cx * C, 0.13, cz * C);
      w.castShadow = true;
      this.group.add(w);
    }

    // Faint grid squares where a box can stand
    const grid = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x9db3e6, transparent: true, opacity: 0.12, depthWrite: false })
    );
    for (let cx = GX[0]; cx <= GX[1]; cx++) {
      for (let cz = GZ[0]; cz <= GZ[1]; cz++) {
        if (RIVER_COLS.includes(cx)) continue;
        const g = grid.clone();
        g.scale.set(C * 0.9, 1, C * 0.9);
        g.position.set(cx * C, 0.021, cz * C);
        this.group.add(g);
      }
    }

    // The boxes: paper boxes with a coloured lid
    BOX_STARTS.forEach(([cx, cz]) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(C * 0.9, 0.7, C * 0.9),
        [0, 1, 2, 3, 4, 5].map(
          (f) => new THREE.MeshStandardMaterial({ color: f === 2 ? 0xf5c451 : 0xc8a27a, roughness: 0.75 })
        )
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.boxes.push({ cx, cz, sunk: false, vis: new THREE.Vector2(cx * C, cz * C), mesh });
    });

    this.goal.position.set(GOAL.x, 0.06, GOAL.y);
    this.group.add(this.goal);
  }

  reset(): void {
    this.boxes.forEach((b, i) => {
      [b.cx, b.cz] = BOX_STARTS[i];
      b.sunk = false;
      b.vis.set(b.cx * C, b.cz * C);
    });
  }

  private filled(cx: number, cz: number): boolean {
    return this.boxes.some((b) => b.sunk && b.cx === cx && b.cz === cz);
  }

  private boxAtCell(cx: number, cz: number): number {
    return this.boxes.findIndex((b) => !b.sunk && b.cx === cx && b.cz === cz);
  }

  blocked(x: number, z: number): boolean {
    // The ink river: only the stepping stones are safe
    if (Math.abs(x) < RIVER_HALF) {
      const cx = Math.round(x / C);
      const cz = Math.round(z / C);
      if (!RIVER_COLS.includes(cx) || !this.filled(cx, cz)) return true;
      if (Math.abs(z - cz * C) > C * 0.5) return true;
    }
    const r = C / 2 + 0.26;
    for (const b of this.boxes) if (!b.sunk && Math.abs(x - b.cx * C) < r && Math.abs(z - b.cz * C) < r) return true;
    for (const [cx, cz] of WALL_CELLS) if (Math.abs(x - cx * C) < r && Math.abs(z - cz * C) < r) return true;
    return false;
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    const team = host.team;
    this.paintParts(team);
    this.pushCooldown = Math.max(0, this.pushCooldown - dt);
    this.bumpNote = Math.max(0, this.bumpNote - dt);
    (this.river.material as THREE.MeshStandardMaterial).map!.offset.y = elapsed * 0.05;
    this.goal.rotation.y = elapsed * 1.4;

    // Walking into a box pushes it one square (straight pushes only)
    const dx = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
    const dz = (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) - (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);
    let prompt = '';
    if (!host.hopping && this.pushCooldown <= 0 && (dx === 0) !== (dz === 0)) {
      const px = host.player.x + dx * 0.5;
      const pz = host.player.y + dz * 0.5;
      const reach = C / 2 + 0.3;
      const i = this.boxes.findIndex((b) => !b.sunk && Math.abs(px - b.cx * C) < reach && Math.abs(pz - b.cz * C) < reach);
      if (i >= 0) {
        const b = this.boxes[i];
        // You have to be roughly behind it to push it straight
        const lined = dx !== 0 ? Math.abs(host.player.y - b.cz * C) < 0.5 : Math.abs(host.player.x - b.cx * C) < 0.5;
        if (!isMyPart(i, team)) {
          prompt = `THAT'S YOUR FRIEND'S ${partName(i, team)} BOX · ASK THEM TO PUSH IT`;
        } else if (lined) {
          this.tryPush(i, dx, dz, host);
        } else if (this.bumpNote <= 0) {
          prompt = 'LINE UP RIGHT BEHIND THE BOX TO PUSH IT';
        }
      }
    }

    // Boxes slide to their squares; sunk ones settle into the ink as stepping stones
    for (const b of this.boxes) {
      b.vis.lerp(new THREE.Vector2(b.cx * C, b.cz * C), Math.min(1, dt / PUSH_TIME * 1.6));
      const targetY = b.sunk ? -0.27 : 0.36;
      b.mesh.position.set(b.vis.x, THREE.MathUtils.lerp(b.mesh.position.y || targetY, targetY, Math.min(1, dt * 6)), b.vis.y);
    }

    const sunk = this.boxes.filter((b) => b.sunk).length;
    const bridgeRow = this.bridgeRow();
    if (host.player.distanceTo(GOAL) < 0.95) return { metric: '', prompt: '', solved: true };

    if (!prompt) {
      if (bridgeRow !== null) prompt = 'THE BRIDGE IS READY! CROSS THE INK TO THE GREEN HEXAGON';
      else if (sunk === 0) prompt = 'PUSH A BOX INTO THE INK RIVER: IT SINKS AND BECOMES A STEPPING STONE';
      else prompt = 'PUSH THE NEXT BOX ALONG THE SAME ROW, OVER THE STEPPING STONE, ONE SQUARE FURTHER';
    }
    return {
      metric: `STEPPING STONES IN THE INK: ${sunk} / 3${bridgeRow !== null ? ' · BRIDGE COMPLETE!' : ''}\n(STUCK? PRESS R TO START THE PAGE AGAIN)`,
      prompt,
    };
  }

  private tryPush(i: number, dx: number, dz: number, host: FlatHost): void {
    const b = this.boxes[i];
    const nx = b.cx + dx;
    const nz = b.cz + dz;
    const bump = () => {
      this.pushCooldown = 0.35;
      if (this.bumpNote <= 0) host.ctx.audio.playErrorThud();
      this.bumpNote = 0.8;
    };
    if (nx < GX[0] || nx > GX[1] || nz < GZ[0] || nz > GZ[1]) return bump();
    if (this.walls.has(key(nx, nz)) || this.boxAtCell(nx, nz) >= 0) return bump();
    b.cx = nx;
    b.cz = nz;
    this.pushCooldown = 0.24;
    if (RIVER_COLS.includes(nx) && !this.filled(nx, nz)) {
      b.sunk = true;
      host.ctx.audio.playPulse(196, 0.22, 'sine');
      host.ctx.notifyCenterToast('SPLASH! A STEPPING STONE', 1.4);
    } else {
      host.ctx.audio.playPulse(330, 0.08, 'triangle');
    }
  }

  /** The row where all three river squares are stepping stones, if any. */
  private bridgeRow(): number | null {
    for (let cz = GZ[0]; cz <= GZ[1]; cz++) if (RIVER_COLS.every((cx) => this.filled(cx, cz))) return cz;
    return null;
  }

  private paintParts(team: TeamInfo): void {
    const k = `${team.rank}/${team.size}/${team.colours.join()}`;
    if (k === this.lastTeamKey) return;
    this.lastTeamKey = k;
    this.boxes.forEach((b, i) => {
      const mats = b.mesh.material as THREE.MeshStandardMaterial[];
      mats[2].color.setHex(partColourHex(i, team)); // the lid (top face)
    });
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = [];
    shapes.push({
      kind: 'haze',
      color: [0.04, 0.09, 0.3],
      density: 2.5,
      inside: (x, z) => Math.abs(x) < RIVER_HALF && !this.filled(Math.round(x / C), Math.round(z / C)),
    });
    for (const [cx, cz] of WALL_CELLS) shapes.push(flatBox(cx * C, cz * C, C * 0.48, C * 0.48, rgbFromHex(0x3b5aa8, 1)));
    this.boxes.forEach((b) => {
      if (!b.sunk) shapes.push(flatBox(b.vis.x, b.vis.y, C * 0.45, C * 0.45, rgbFromHex(0xc8a27a, 1.2)));
    });
    shapes.push(flatDisk(GOAL.x, GOAL.y, 0.84, rgbFromHex(0x10b981, 1.6), 3.5));
    return shapes;
  }

  hint(): string {
    return 'HINT: Get all three boxes into ONE row (push them up or down first by standing on the other side), then push them right into the ink, one after another. The first box sinks in the first square, the next rolls over it into the second, and the last fills the third. Stuck against a wall? Press R.';
  }

  teamPart(team: TeamInfo): string {
    return `Push ${myPartsLabel(3, team, 'box')} into the ink river so the team's stepping stones line up in one row.`;
  }

  sharedFields(): SharedField[] {
    return this.boxes.map(
      (b, i): SharedField => ({
        key: `paperBox${i}`,
        kind: 'any',
        get: () => [b.cx, b.cz, b.sunk ? 1 : 0],
        set: (v) => {
          const [cx, cz, s] = v as number[];
          b.cx = cx;
          b.cz = cz;
          b.sunk = s === 1;
        },
      })
    );
  }
}
