import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { FlatShape, FlatSolid, rgbFromHex } from '../../core/FlatlandOptics';
import { TeamInfo } from '../../core/TeamParts';
import { FlatHost, FlatPage, FlatStep, beacon } from './FlatTrial';

/**
 * Page 4 · "The Flatlander's Eye"
 * In Abbott's Flatland (1884) everyone is a polygon, and the more sides you have, the higher your
 * rank: the Priests are almost circles. But a Flatlander can never see a shape from above. Its eye
 * is a single line: every citizen looks like one straight stroke. All it has to go on is how the
 * light falls across the faces it can see: a corner shows as a change in shading, and walking
 * round someone you count their sides.
 *
 * From above, the Watcher only sees a cloud of Flatland fog over each citizen. Walk round them,
 * watch your eye strip, and greet (SPACE) the one with the most sides.
 */

interface Citizen {
  x: number;
  z: number;
  sides: number;
  turn: number;
}

const R = 1.25;
const CITIZENS: Citizen[] = [
  { x: -5.8, z: -2.4, sides: 3, turn: 0.3 },
  { x: -1.6, z: 2.9, sides: 5, turn: 0.1 },
  { x: 2.6, z: -2.6, sides: 6, turn: 0.2 },
  { x: 6.4, z: 2.3, sides: 4, turn: 0.6 },
];
const PRIEST = CITIZENS.reduce((b, c, i) => (c.sides > CITIZENS[b].sides ? i : b), 0);

function corners(c: Citizen, grow = 0): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < c.sides; i++) {
    const a = c.turn + (i / c.sides) * Math.PI * 2;
    out.push([c.x + Math.cos(a) * (R + grow), c.z + Math.sin(a) * (R + grow)]);
  }
  return out;
}

/** Inside a convex polygon whose corners go round anticlockwise (in x, z). */
function insidePoly(p: [number, number][], x: number, z: number): boolean {
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i];
    const [bx, bz] = p[(i + 1) % p.length];
    if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < 0) return false;
  }
  return true;
}

function polygonSolid(c: Citizen): FlatSolid {
  const p = corners(c);
  return {
    kind: 'solid',
    color: rgbFromHex(0xd9b98a, 1.1),
    inside: (x, z) => insidePoly(p, x, z),
    // each face has its own outward normal, so the eye shades every side differently
    normal: (x, z) => {
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < p.length; i++) {
        const [ax, az] = p[i];
        const [bx, bz] = p[(i + 1) % p.length];
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        const d = Math.hypot(x - mx, z - mz);
        if (d < bd) [bd, best] = [d, i];
      }
      const [ax, az] = p[best];
      const [bx, bz] = p[(best + 1) % p.length];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      return [(bz - az) / l, -(bx - ax) / l];
    },
  };
}

export class FlatlandEye implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-8.4, 4.6];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither round them · <strong>SPACE</strong> Greet the one beside you · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private solved = false;
  private doneT = 0;
  private solids = CITIZENS.map(polygonSolid);
  private walls = CITIZENS.map((c) => corners(c, 0.35));
  private fogs: THREE.Mesh[] = [];
  private bodies: THREE.Mesh[] = [];
  private greeted = CITIZENS.map(() => false);
  private goal = beacon();
  private lastSides = 0;

  constructor() {
    CITIZENS.forEach((c) => {
      // the citizen itself (only seen clearly once greeted)
      const shape = new THREE.Shape(corners(c).map(([x, z]) => new THREE.Vector2(x - c.x, -(z - c.z))));
      const body = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 0.6 })
      );
      body.rotation.x = -Math.PI / 2;
      body.position.set(c.x, 0.02, c.z);
      body.visible = false;
      this.bodies.push(body);
      // from above: only a cloud of Flatland fog
      const fog = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.55, R + 0.55, 0.5, 40),
        new THREE.MeshStandardMaterial({ color: 0xb9c0cc, transparent: true, opacity: 0.94, roughness: 1 })
      );
      fog.position.set(c.x, 0.26, c.z);
      this.fogs.push(fog);
      this.group.add(body, fog);
    });
    this.goal.position.set(8.2, 0.06, -5.2);
    this.goal.visible = false;
    this.group.add(this.goal);
  }

  reset(): void {
    this.solved = false;
    this.doneT = 0;
    this.greeted = CITIZENS.map(() => false);
  }

  blocked(x: number, z: number): boolean {
    return this.walls.some((p) => insidePoly(p, x, z));
  }

  update(dt: number, elapsed: number, input: InputState, host: FlatHost): FlatStep {
    const me = host.player;
    const nearest = CITIZENS.reduce((b, c, i) => (Math.hypot(me.x - c.x, me.y - c.z) < Math.hypot(me.x - CITIZENS[b].x, me.y - CITIZENS[b].z) ? i : b), 0);
    const close = Math.hypot(me.x - CITIZENS[nearest].x, me.y - CITIZENS[nearest].z) < R + 1.4;
    if (!this.solved && close && input.justPressed.has('Space')) {
      const c = CITIZENS[nearest];
      this.greeted[nearest] = true;
      this.lastSides = c.sides;
      if (nearest === PRIEST) {
        this.solved = true;
        host.ctx.audio.playPulse(660, 0.2, 'sine');
        host.ctx.notifyCenterToast('THE PRIEST! SIX SIDES: THE MOST OF ALL', 2.6);
      } else {
        host.ctx.audio.playErrorThud();
        host.ctx.notifyCenterToast(`ONLY ${c.sides} SIDES · THE PRIEST HAS MORE`, 2.2);
      }
    }
    CITIZENS.forEach((_, i) => {
      const shown = this.greeted[i] || this.solved;
      this.bodies[i].visible = shown;
      (this.fogs[i].material as THREE.MeshStandardMaterial).opacity = shown ? 0.15 : 0.9 + 0.04 * Math.sin(elapsed * 1.5 + i);
      (this.bodies[i].material as THREE.MeshStandardMaterial).color.setHex(i === PRIEST && this.solved ? 0xf5c451 : 0xd9b98a);
    });
    if (this.solved) {
      this.doneT += dt;
      if (this.doneT > 2.2) return { metric: '', prompt: '', solved: true };
      return { metric: 'THE PRIEST GREETS YOU', prompt: 'MORE SIDES, HIGHER RANK: IN FLATLAND, SHAPE IS EVERYTHING' };
    }
    return {
      metric: `CITIZENS GREETED: ${this.greeted.filter(Boolean).length} / ${CITIZENS.length}${this.lastSides ? ` · THE LAST HAD ${this.lastSides} SIDES` : ''}`,
      prompt: close
        ? 'WATCH YOUR EYE STRIP AS YOU GO ROUND: EVERY CHANGE IN SHADING IS A CORNER · SPACE GREETS'
        : 'FROM ABOVE IT IS ALL FOG · ONLY YOUR FLAT EYE CAN COUNT THEIR SIDES · FIND THE ONE WITH THE MOST',
    };
  }

  eyeShapes(): FlatShape[] {
    return this.solids;
  }

  hint(): string {
    return 'HINT: Look at your eye strip, not the fog. A citizen looks like one bar of colour, but each side catches the light differently. Slither all the way round one and count the bands: that is its number of sides. The Priest has the most.';
  }

  teamPart(_team: TeamInfo): string {
    return 'Split up: each of you walks round a different citizen and counts its sides, then tell the others. Anyone can greet the Priest.';
  }

  sharedFields(): SharedField[] {
    return [{ key: 'eyeSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) }];
  }
}
