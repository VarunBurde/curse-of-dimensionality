import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import { createDonut } from '../../entities/FlatlandToys';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import {
  beacon,
  buildWallMeshes,
  canvasTexture,
  FlatHost,
  FlatPage,
  FlatStep,
  hitsWall,
  paperDecal,
  Wall,
  wallShapes,
} from './FlatTrial';

/**
 * Page 3 · "Shadow Doors"
 * Three doors, each with the outline of a shape drawn on it. Above each door floats a 3D toy
 * and the lamp overhead throws its shadow onto the door. Turn the toy (Q / E) until its
 * shadow fits the outline and the door opens. The same toy makes very different shadows:
 * a tin can is a rectangle or a circle, a party hat a circle or a triangle, a donut a ring or a bar.
 */

type Target = 'circle' | 'triangle' | 'bar';
interface Door {
  x: number;
  target: Target;
  /** The toy's tilt that makes the right shadow (radians), and the tilt it starts at. */
  goal: (tilt: number) => boolean;
  startTilt: number;
  name: string;
}

const DOOR_HALF = 1.6;
const DOORS: Door[] = [
  { x: -4.2, target: 'circle', goal: (t) => Math.abs(Math.cos(t)) > 0.985, startTilt: Math.PI / 2, name: 'TIN CAN' },
  { x: 0.4, target: 'triangle', goal: (t) => Math.abs(Math.sin(t)) > 0.985, startTilt: 0, name: 'PARTY HAT' },
  { x: 5.0, target: 'bar', goal: (t) => Math.abs(Math.cos(t)) > 0.985, startTilt: Math.PI / 2, name: 'DONUT' },
];

function outlineTexture(target: Target, fitted: boolean) {
  return canvasTexture((c, S) => {
    c.setLineDash(fitted ? [] : [16, 12]);
    c.lineWidth = 10;
    c.strokeStyle = fitted ? '#10b981' : '#1d3f8f';
    c.fillStyle = fitted ? 'rgba(16,185,129,0.25)' : 'rgba(29,63,143,0.06)';
    c.beginPath();
    if (target === 'circle') c.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
    else if (target === 'triangle') {
      // a hat lying on its side, seen from above: point to the left, flat base on the right
      c.moveTo(S * 0.14, S / 2);
      c.lineTo(S * 0.82, S * 0.2);
      c.lineTo(S * 0.82, S * 0.8);
      c.closePath();
    } else c.rect(S * 0.41, S * 0.06, S * 0.18, S * 0.88); // a donut on its edge, seen from above
    c.fill();
    c.stroke();
  });
}

function buildCan(): THREE.Object3D {
  const tex = canvasTexture((c, S) => {
    c.fillStyle = '#dc2626';
    c.fillRect(0, 0, S, S);
    c.fillStyle = '#fef3c7';
    c.fillRect(0, S * 0.36, S, S * 0.28);
    c.fillStyle = '#7f1d1d';
    c.font = 'bold 54px sans-serif';
    c.textAlign = 'center';
    c.fillText('SOUP', S / 2, S / 2 + 18);
  });
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 2.4, 48),
    [
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.25 }),
    ]
  );
  body.castShadow = true;
  g.add(body);
  return g;
}

function buildHat(): THREE.Object3D {
  const tex = canvasTexture((c, S) => {
    c.fillStyle = '#a855f7';
    c.fillRect(0, 0, S, S);
    c.fillStyle = '#facc15';
    for (let i = 0; i < 40; i++) {
      c.beginPath();
      c.arc((i * 53) % S, (i * 97) % S, 9, 0, Math.PI * 2);
      c.fill();
    }
  });
  const g = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.6, 48),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })
  );
  cone.castShadow = true;
  g.add(cone);
  return g;
}

/** A donut whose wheel faces along X, so tipping it about Z lays it flat or stands it up. */
function buildDonut(): THREE.Object3D {
  const g = new THREE.Group();
  const d = createDonut(1.05, 0.42).group;
  d.rotation.y = Math.PI / 2;
  g.add(d);
  return g;
}

export class ShadowDoors implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-7.8, 0];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>Q / E</strong> Turn the toy above the door · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private walls: Wall[] = [];
  private gates: Wall[] = [];
  private gateMeshes: THREE.Mesh[] = [];
  private outlines: THREE.Mesh[] = [];
  private toys: THREE.Object3D[] = [];
  private shadows: THREE.Group[] = [];
  private tilt = DOORS.map((d) => d.startTilt);
  private opened = [false, false, false];
  private goal = beacon();
  private shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b1020,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private flatten = new THREE.Matrix4();
  private partRings: THREE.Mesh[] = [];
  private lastTeamKey = '';

  constructor() {
    for (const d of DOORS) {
      // A wall right across the page, with a door in the middle
      this.walls.push(
        { ax: d.x, az: -7.0, bx: d.x, bz: -DOOR_HALF },
        { ax: d.x, az: DOOR_HALF, bx: d.x, bz: 7.0 }
      );
      this.gates.push({ ax: d.x, az: -DOOR_HALF, bx: d.x, bz: DOOR_HALF });
    }
    this.group.add(buildWallMeshes(this.walls).group);
    const gateBuild = buildWallMeshes(this.gates);
    gateBuild.meshes.forEach((m) => {
      (m.material as THREE.MeshPhysicalMaterial) = new THREE.MeshPhysicalMaterial({
        color: 0xd4a017,
        roughness: 0.3,
        clearcoat: 0.6,
        emissive: 0x5c3d00,
        emissiveIntensity: 0.4,
      });
    });
    this.gateMeshes = gateBuild.meshes;
    this.group.add(gateBuild.group);

    DOORS.forEach((d, i) => {
      const outline = paperDecal(outlineTexture(d.target, false), 3.3, 3.3);
      outline.position.set(d.x, 0.022, 0);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.85, 2.0, 56),
        new THREE.MeshBasicMaterial({ color: 0xf5c451, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(d.x, 0.03, 0);
      this.partRings.push(ring);
      this.group.add(ring);
      this.outlines.push(outline);
      this.group.add(outline);

      const toy = i === 0 ? buildCan() : i === 1 ? buildHat() : buildDonut();
      toy.position.set(d.x, 3.4, 0);
      this.toys.push(toy);
      this.group.add(toy);

      // The toy's shadow: the same shapes squashed flat onto the paper
      const shadow = toy.clone(true);
      shadow.matrixAutoUpdate = false;
      shadow.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.material = this.shadowMat;
          m.castShadow = false;
          m.renderOrder = 3;
        }
      });
      this.shadows.push(shadow as THREE.Group);
      this.group.add(shadow);
    });

    this.goal.position.set(7.8, 0.06, 0);
    this.group.add(this.goal);
    // Straight-down lamp light, squashed onto the paper just above it
    this.flatten.makeScale(1, 0.0001, 1).premultiply(new THREE.Matrix4().makeTranslation(0, 0.035, 0));
  }

  reset(): void {
    this.tilt = DOORS.map((d) => d.startTilt);
    this.opened = [false, false, false];
    this.gates.forEach((g) => (g.open = false));
  }

  blocked(x: number, z: number): boolean {
    return hitsWall(x, z, this.walls) || hitsWall(x, z, this.gates);
  }

  /** The first door that is still shut (the one whose toy Q / E turns). */
  private get active(): number {
    const i = this.opened.indexOf(false);
    return i < 0 ? DOORS.length : i;
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    const qe = (input.keys.has('KeyE') ? 1 : 0) - (input.keys.has('KeyQ') ? 1 : 0) + input.wheelDelta * 0.25;
    const team = host.team;
    this.paintParts(team);
    // Q / E turns the toy over the nearest shut door that is yours (doors can open in any order)
    let mine = -1;
    let best = Infinity;
    DOORS.forEach((d, i) => {
      const dist = Math.abs(host.player.x - d.x) + Math.abs(host.player.y) * 0.3;
      if (!this.opened[i] && isMyPart(i, team) && dist < best) {
        best = dist;
        mine = i;
      }
    });
    if (mine >= 0) this.tilt[mine] += qe * 1.3 * dt;
    const a = this.active;

    DOORS.forEach((d, i) => {
      const toy = this.toys[i];
      toy.rotation.set(0, 0, 0);
      // Tilt about the axis along the wall (Z), so shadows change between "seen from the side"
      // and "seen from the top"
      toy.rotation.z = this.tilt[i];
      toy.position.y = 3.4 + Math.sin(elapsed * 1.3 + i) * 0.08;
      toy.updateMatrixWorld(true);
      this.shadows[i].matrix.copy(this.flatten).multiply(toy.matrix);
      this.shadows[i].matrixWorldNeedsUpdate = true;
      if (!this.opened[i] && d.goal(this.tilt[i])) {
        this.opened[i] = true;
        this.gates[i].open = true;
        this.gateMeshes[i].visible = false;
        this.outlines[i].material = new THREE.MeshStandardMaterial({
          map: outlineTexture(d.target, true),
          transparent: true,
          roughness: 0.85,
          depthWrite: false,
        });
        host.ctx.audio.playPulse(523.25 * (1 + i * 0.25), 0.22, 'triangle');
        host.ctx.notifyCenterToast(`THE SHADOW FITS! DOOR ${i + 1} OPENS`, 2.2);
      }
      this.gateMeshes[i].visible = !this.opened[i];
    });
    this.goal.rotation.y = elapsed * 1.4;

    if (this.active >= DOORS.length && host.player.distanceTo(new THREE.Vector2(7.8, 0)) < 0.95) {
      return { metric: '', prompt: '', solved: true };
    }

    const doorText = DOORS.map((d, i) => `${this.opened[i] ? '✓' : '○'} ${d.target.toUpperCase()}`).join('   ');
    let prompt = '';
    if (a < DOORS.length) {
      if (mine >= 0) {
        const d = DOORS[mine];
        prompt = `HOLD Q OR E TO TURN THE ${d.name} UNTIL ITS SHADOW FITS THE ${d.target.toUpperCase()} ON DOOR ${mine + 1}`;
      } else {
        prompt = `YOUR DOORS ARE OPEN! HELP YOUR FRIENDS: THE ${partName(a, team)} DOOR STILL NEEDS ITS SHADOW`;
      }
    } else {
      prompt = 'ALL DOORS OPEN · SLITHER TO THE GREEN BEACON';
    }
    return { metric: `SHADOW DOORS: ${doorText}`, prompt };
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0x3b5aa8, 1), rgbFromHex(0xc0392b, 1));
    this.gates.forEach((g, i) => {
      if (!g.open) shapes.push(...wallShapes([g], rgbFromHex(0xd4a017, 1.3), rgbFromHex(0xd4a017, 1.3)));
      // A shadow is darkness lying on the page: the flatworm sees a dark patch
      if (!this.opened[i]) shapes.push(flatDisk(DOORS[i].x - 0.9, 0, 1.0, [0.02, 0.03, 0.06], 1.4));
    });
    if (this.active >= DOORS.length) shapes.push(flatDisk(7.8, 0, 0.84, rgbFromHex(0x10b981, 1.6), 3.5));
    return shapes;
  }

  private paintParts(team: TeamInfo): void {
    const k = `${team.rank}/${team.size}/${team.colours.join()}`;
    if (k === this.lastTeamKey) return;
    this.lastTeamKey = k;
    this.partRings.forEach((r, i) => (r.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(i, team)));
  }

  teamPart(team: TeamInfo): string {
    return `Turn the toy above ${myPartsLabel(3, team, 'door')} (Q / E) until its shadow fits the shape on the door.`;
  }

  hint(): string {
    const a = this.active;
    if (a === 0) return 'HINT: A can lying down makes a rectangle shadow. Stand it up (Q/E) and look at its shadow from the lamp above: a circle!';
    if (a === 1) return 'HINT: A party hat standing up makes a circle shadow. Tip it over onto its side (Q/E) and the shadow becomes a triangle!';
    if (a === 2) return 'HINT: A donut lying flat makes a ring shadow. Roll it up onto its edge (Q/E) and its shadow is a thin bar!';
    return 'HINT: All three doors are open. Slither east to the green beacon!';
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'shadowTilt', kind: 'any', get: () => [...this.tilt], set: (v) => (v as number[]).forEach((t, i) => (this.tilt[i] = t)) },
      {
        key: 'shadowOpened',
        kind: 'max',
        get: () => [...this.opened],
        set: (v) =>
          (v as boolean[]).forEach((o, i) => {
            if (o && !this.opened[i]) {
              this.opened[i] = true;
              this.gates[i].open = true;
            }
          }),
      },
    ];
  }
}
