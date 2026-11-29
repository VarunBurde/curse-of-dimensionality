import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import {
  beacon,
  buildWallMeshes,
  canvasTexture,
  FlatHost,
  FlatPage,
  FlatStep,
  firstTallCrossing,
  hitsWall,
  Wall,
  wallShapes,
} from './FlatTrial';

/**
 * Page 6 · "The Backwards Key"
 * The door wants a backwards letter. In a flat world you can turn a key round and round
 * forever and it will never become its mirror image. But lift it up through the third
 * direction (Hop while carrying it) and it comes down flipped over, like a pancake.
 * (The 3D stage asks the same thing of a 3D crystal, through the 4th direction.)
 */

interface KeySpec {
  letter: string;
  start: [number, number];
  startAngle: number;
  startFlip: boolean;
  wallX: number;
  wantAngle: number;
  wantFlip: boolean;
}

const KEYS: KeySpec[] = [
  { letter: 'F', start: [-5.6, -3.2], startAngle: 0, startFlip: false, wallX: -1.0, wantAngle: 0, wantFlip: true },
  { letter: 'R', start: [1.7, -3.3], startAngle: Math.PI / 2, startFlip: true, wallX: 4.6, wantAngle: 0, wantFlip: false },
];
const GATE_HALF = 1.0;
const KEY_SIZE = 1.5;

function letterTexture(letter: string, ghost: boolean) {
  return canvasTexture((c, S) => {
    if (ghost) {
      c.setLineDash([16, 12]);
      c.lineWidth = 8;
      c.strokeStyle = 'rgba(16,185,129,0.95)';
      c.strokeRect(10, 10, S - 20, S - 20);
      c.setLineDash([]);
      c.font = 'bold 200px "Space Grotesk", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 7;
      c.strokeStyle = 'rgba(16,185,129,0.95)';
      c.strokeText(letter, S / 2, S / 2 + 12);
      c.fillStyle = 'rgba(16,185,129,0.18)';
      c.fillText(letter, S / 2, S / 2 + 12);
      return;
    }
    const g = c.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#fde68a');
    g.addColorStop(1, '#d97706');
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(8, 8, S - 16, S - 16, 30);
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = '#92400e';
    c.stroke();
    c.font = 'bold 200px "Space Grotesk", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#1e3a8a';
    c.fillText(letter, S / 2, S / 2 + 12);
  });
}

/** 2D placement of a flat key: rotate by `a`, mirrored first if `flip`. */
function keyMatrix(out: THREE.Matrix4, x: number, y: number, z: number, a: number, flip: boolean): THREE.Matrix4 {
  const s = flip ? -1 : 1;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return out.set(c, 0, -n * s, x, 0, 1, 0, y, n, 0, c * s, z, 0, 0, 0, 1);
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class MirrorKey implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-8.2, 0];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>SPACE</strong> Pick up / Put in door · <strong>Q / E</strong> Turn the key · <strong>F</strong> Hop (flips what you carry!) · <strong>H</strong> Hint';

  private walls: Wall[] = [];
  private gates: Wall[] = [];
  private gateMeshes: THREE.Mesh[] = [];
  private keyMeshes: THREE.Mesh[] = [];
  private round = 0;
  private held = false;
  /** Someone (you or a friend) is carrying the key (co-op: only one carrier at a time). */
  private carried = false;
  private angle = KEYS[0].startAngle;
  private flip = KEYS[0].startFlip;
  private pos = new THREE.Vector2(...KEYS[0].start);
  private flipAxis = 0; // heading at the start of a hop
  private carryingInHop = false;
  private insertT = 0;
  private goal = beacon();
  private tmp = new THREE.Matrix4();
  private keyRing: THREE.Mesh;
  private lastTeamKey = '';

  constructor() {
    for (const k of KEYS) {
      this.walls.push(
        { ax: k.wallX, az: -7.0, bx: k.wallX, bz: -GATE_HALF, tall: true },
        { ax: k.wallX, az: GATE_HALF, bx: k.wallX, bz: 7.0, tall: true }
      );
      this.gates.push({ ax: k.wallX, az: -GATE_HALF, bx: k.wallX, bz: GATE_HALF, tall: true });
    }
    this.group.add(buildWallMeshes(this.walls).group);
    const gb = buildWallMeshes(this.gates);
    gb.meshes.forEach(
      (m) =>
        (m.material = new THREE.MeshPhysicalMaterial({
          color: 0xd4a017,
          roughness: 0.3,
          clearcoat: 0.6,
          emissive: 0x5c3d00,
          emissiveIntensity: 0.5,
        }))
    );
    this.gateMeshes = gb.meshes;
    this.group.add(gb.group);

    const flat = new THREE.PlaneGeometry(KEY_SIZE, KEY_SIZE).rotateX(-Math.PI / 2);
    KEYS.forEach((k) => {
      // The door's picture of the key it wants
      const ghost = new THREE.Mesh(
        flat,
        new THREE.MeshBasicMaterial({ map: letterTexture(k.letter, true), transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      ghost.matrixAutoUpdate = false;
      keyMatrix(ghost.matrix, k.wallX - 1.05, 0.03, 0, k.wantAngle, k.wantFlip);
      this.group.add(ghost);

      const key = new THREE.Mesh(
        flat,
        new THREE.MeshStandardMaterial({ map: letterTexture(k.letter, false), roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })
      );
      key.matrixAutoUpdate = false;
      key.castShadow = true;
      this.keyMeshes.push(key);
      this.group.add(key);
    });

    this.goal.position.set(7.8, 0.06, 0);
    this.group.add(this.goal);
    // A ring in its owner's colour follows the key
    this.keyRing = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.18, 48),
      new THREE.MeshBasicMaterial({ color: 0xf5c451, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.keyRing.rotation.x = -Math.PI / 2;
    this.group.add(this.keyRing);
  }

  reset(): void {
    this.round = 0;
    this.loadKey();
    this.gates.forEach((g) => (g.open = false));
    this.gateMeshes.forEach((m) => (m.visible = true));
  }

  private loadKey(): void {
    const k = KEYS[Math.min(this.round, KEYS.length - 1)];
    this.held = false;
    this.carried = false;
    this.angle = k.startAngle;
    this.flip = k.startFlip;
    this.pos.set(...k.start);
    this.insertT = 0;
  }

  blocked(x: number, z: number): boolean {
    return hitsWall(x, z, this.walls) || hitsWall(x, z, this.gates);
  }

  limitHop(ax: number, az: number, bx: number, bz: number): [number, number] {
    const all = [...this.walls, ...this.gates];
    const t = firstTallCrossing(ax, az, bx, bz, all);
    if (t >= 1) return [bx, bz];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const back = Math.max(0, t - 0.45 / len);
    return [ax + (bx - ax) * back, az + (bz - az) * back];
  }

  onHopStart(host: FlatHost): void {
    this.carryingInHop = this.held && this.round < KEYS.length;
    this.flipAxis = host.heading;
  }

  onHopLand(host: FlatHost): void {
    if (!this.carryingInHop) return;
    this.carryingInHop = false;
    // Turned over through 3D about the hop direction = mirrored across that line
    this.angle = wrap(2 * this.flipAxis - this.angle);
    this.flip = !this.flip;
    host.ctx.audio.playPulse(698.46, 0.18, 'triangle');
    host.ctx.notifyCenterToast('FLIPPED OVER THROUGH 3D! THE KEY IS NOW BACKWARDS', 2.0);
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    this.goal.rotation.y = elapsed * 1.4;
    this.keyRing.visible = this.round < KEYS.length;
    this.keyMeshes.forEach((m, i) => (m.visible = i === this.round || (i < this.round && true)));

    if (this.round >= KEYS.length) {
      if (host.player.distanceTo(new THREE.Vector2(7.8, 0)) < 0.95) return { metric: '', prompt: '', solved: true };
      return { metric: 'BOTH BACKWARDS DOORS ARE OPEN', prompt: 'SLITHER TO THE GREEN BEACON' };
    }

    const k = KEYS[this.round];
    const key = this.keyMeshes[this.round];
    const doorSpot = new THREE.Vector2(k.wallX - 1.05, 0);
    const team = host.team;
    const myKey = isMyPart(this.round, team);
    if (this.lastTeamKey !== `${this.round}/${team.rank}/${team.size}/${team.colours.join()}`) {
      this.lastTeamKey = `${this.round}/${team.rank}/${team.size}/${team.colours.join()}`;
      (this.keyRing.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(this.round, team));
    }
    this.keyRing.position.set(this.pos.x, 0.03, this.pos.y);

    if (this.insertT > 0) {
      // The key slides into the door's picture, then the door opens
      this.insertT += dt;
      const p = Math.min(1, this.insertT / 0.8);
      this.pos.lerp(doorSpot, p);
      keyMatrix(key.matrix, this.pos.x, 0.05 + (1 - p) * 0.3, this.pos.y, this.angle, this.flip);
      if (this.insertT > 1.0) {
        this.gates[this.round].open = true;
        this.gateMeshes[this.round].visible = false;
        keyMatrix(key.matrix, doorSpot.x, 0.035, doorSpot.y, k.wantAngle, k.wantFlip);
        this.round += 1;
        host.ctx.audio.playPulse(880, 0.24, 'triangle');
        host.ctx.notifyCenterToast(this.round < KEYS.length ? 'IT FITS! THE DOOR OPENS' : 'BOTH DOORS OPEN!', 2.0);
        if (this.round < KEYS.length) this.loadKey();
      }
      return { metric: 'THE KEY FITS!', prompt: '' };
    }

    // Q / E turns the key (whoever holds it)
    const qe = (input.keys.has('KeyE') ? 1 : 0) - (input.keys.has('KeyQ') ? 1 : 0) + input.wheelDelta * 0.25;
    if (qe !== 0 && myKey) this.angle = wrap(this.angle + qe * 1.6 * dt);

    const nearKey = myKey && !this.held && !host.hopping && host.player.distanceTo(this.pos) < 1.3;
    const nearDoor = this.held && !host.hopping && host.player.distanceTo(doorSpot) < 1.7;
    const chiralOk = this.flip === k.wantFlip;
    const angleOk = Math.abs(wrap(this.angle - k.wantAngle)) < (14 * Math.PI) / 180;

    if (input.justPressed.has('Space')) {
      if (nearDoor) {
        if (chiralOk && angleOk) {
          this.held = false;
          this.carried = false;
          this.insertT = 0.001;
        } else {
          host.ctx.audio.playErrorThud();
          host.ctx.notifyHintText(
            chiralOk
              ? 'Almost! It is the right way round now. Turn it with Q / E until it matches the picture on the door.'
              : 'It won’t fit: the door’s letter is the MIRROR image of yours. Turning it round never fixes that… try hopping (F) while you carry it!',
            5
          );
        }
      } else if (nearKey && !this.carried) {
        this.held = true;
        this.carried = true;
        host.ctx.audio.playPulse(587.33, 0.18, 'triangle');
      } else if (this.held) {
        this.held = false; // put it down here
        this.carried = false;
      }
    }

    if (this.held) {
      const ahead = 0.95;
      this.pos.set(host.player.x + Math.cos(host.heading) * ahead, host.player.y + Math.sin(host.heading) * ahead);
    }
    const lift = this.held ? 0.18 + (host.hopping ? Math.sin(host.hopT * Math.PI) * 1.5 : 0) : 0.04;
    keyMatrix(this.tmp, 0, 0, 0, this.angle, this.flip);
    if (host.hopping && this.carryingInHop) {
      // Turning over about the hop direction, through the third dimension
      const axis = new THREE.Vector3(Math.cos(this.flipAxis), 0, Math.sin(this.flipAxis));
      this.tmp.premultiply(new THREE.Matrix4().makeRotationAxis(axis, Math.PI * host.hopT));
    }
    this.tmp.setPosition(this.pos.x, lift, this.pos.y);
    key.matrix.copy(this.tmp);

    let prompt: string;
    if (!myKey) prompt = `THE ${k.letter} KEY IS YOUR FRIEND'S (${partName(this.round, team)}) · SHOW THEM THE WAY!`;
    else if (!this.held && this.carried) prompt = 'YOUR FRIEND IS CARRYING THE KEY';
    else if (!this.held) prompt = nearKey ? `PRESS [SPACE] TO PICK UP THE ${k.letter} KEY` : `FIND THE GOLDEN ${k.letter} KEY AND PICK IT UP`;
    else if (!chiralOk) prompt = 'THE DOOR WANTS IT BACKWARDS! TURNING WON’T DO IT… HOP [F] WHILE CARRYING IT';
    else if (!angleOk) prompt = 'RIGHT WAY ROUND! NOW TURN IT (Q / E) TO MATCH THE DOOR’S PICTURE';
    else prompt = nearDoor ? 'PERFECT MATCH · PRESS [SPACE] TO PUT IT IN THE DOOR' : 'PERFECT MATCH · CARRY IT TO THE DOOR';

    return {
      metric: `DOOR ${this.round + 1} OF ${KEYS.length} WANTS: ${k.letter} ${k.wantFlip ? '(BACKWARDS)' : '(NORMAL)'}\nYOUR KEY: ${
        this.flip ? 'BACKWARDS' : 'NORMAL'
      } · TURNED ${Math.round(((this.angle * 180) / Math.PI + 360) % 360)}°`,
      prompt,
    };
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0xe74c3c, 1.2), rgbFromHex(0xe74c3c, 1.2));
    this.gates.forEach((g) => {
      if (!g.open) shapes.push(...wallShapes([g], rgbFromHex(0xd4a017, 1.3), rgbFromHex(0xd4a017, 1.3)));
    });
    if (this.round < KEYS.length) {
      shapes.push(flatDisk(this.pos.x, this.pos.y, 0.6, rgbFromHex(0xfbbf24, 1.8), 5));
      shapes.push(flatDisk(KEYS[this.round].wallX - 1.05, 0, 0.7, rgbFromHex(0x10b981, 1.3), 1.5));
    } else {
      shapes.push(flatDisk(7.8, 0, 0.84, rgbFromHex(0x10b981, 1.6), 3.5));
    }
    return shapes;
  }

  teamPart(team: TeamInfo): string {
    const mine = myPartsLabel(2, team, 'key');
    return mine
      ? `Fit ${mine} into its door: flip it by hopping (F) and turn it (Q / E).`
      : 'There are two keys and your friends carry them. Be their eyes: tell them when a key is backwards and which way to turn it.';
  }

  hint(): string {
    if (this.round >= KEYS.length) return 'HINT: Both doors are open. Slither to the green beacon!';
    if (!this.held) return 'HINT: Walk to the golden letter key and press SPACE to pick it up.';
    if (this.flip !== KEYS[this.round].wantFlip)
      return 'HINT: Compare your key with the green picture on the door: one is the mirror of the other. A flat creature can turn a key forever and never mirror it, but if you HOP (F) while carrying it, it flips over through 3D!';
    return 'HINT: The key is the right way round. Turn it with Q / E until it matches the door picture exactly, then stand by the door and press SPACE.';
  }

  sharedFields(): SharedField[] {
    return [
      {
        key: 'mirrorRound',
        kind: 'max',
        get: () => this.round,
        set: (v) => {
          while (this.round < (v as number)) {
            this.gates[this.round].open = true;
            this.gateMeshes[this.round].visible = false;
            const k = KEYS[this.round];
            keyMatrix(this.keyMeshes[this.round].matrix, k.wallX - 1.05, 0.035, 0, k.wantAngle, k.wantFlip);
            this.round += 1;
            if (this.round < KEYS.length) this.loadKey();
          }
        },
      },
      { key: 'mirrorCarried', kind: 'any', get: () => this.carried, set: (v) => (this.carried = v as boolean) },
      { key: 'mirrorAngle', kind: 'any', get: () => this.angle, set: (v) => (this.angle = v as number) },
      { key: 'mirrorFlip', kind: 'any', get: () => this.flip, set: (v) => (this.flip = v as boolean) },
      {
        key: 'mirrorPos',
        kind: 'any',
        get: () => [this.pos.x, this.pos.y],
        set: (v) => {
          if (!this.held) this.pos.set((v as number[])[0], (v as number[])[1]);
        },
      },
    ];
  }
}
