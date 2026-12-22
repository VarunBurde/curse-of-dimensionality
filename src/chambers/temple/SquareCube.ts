import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { strength as F, weight as W } from '../../core/ThreeDirections';
import { isMyPart, myPartsLabel, partColourHex, TeamInfo } from '../../core/TeamParts';
import { floatingLabel, floorRing, TempleHost, TempleStep, TempleTrial } from './TempleTrial';

/**
 * "The Square–Cube Law" (north-west court). Grow twice as tall and you are twice as wide and twice
 * as deep too: your weight (your volume) grows 2 × 2 × 2 = 8 times, but the strength of your bones
 * and muscles (their cross-section) only 2 × 2 = 4 times. Galileo worked this out in 1638 (Two New
 * Sciences): it is why an ant can carry many times its weight, why an elephant needs thick legs,
 * and why no giant could stand on spider-silk. It is a law of space with three dimensions.
 *
 * Three lamps, three tests, one for each size Hanumān lent you (Z tiny, X giant):
 *   a palm leaf over a pit holds almost nothing          → only tiny (weight ×0.03)
 *   a lamp in a lidded jar on thin stilts                → normal: tiny can't lift the lid (strength
 *                                                          ×0.09), a giant would crush the stilts (×12)
 *   a stone lever                                        → only a giant is heavy enough to move it
 * It opens with a mouse door: the flame that lights the lamps is in a little room, so you go tiny to get it.
 * Stand on the test and press SPACE. Co-op: whoever is first brings the flame out, then each lamp is one player's.
 */

export const SIZE_COURT = new THREE.Vector3(-16.5, 0, -15.2);

interface Test {
  name: string;
  pos: THREE.Vector3;
  /** Does a body of this size (×scale) pass? Otherwise, why not. */
  check: (s: number) => string | null;
  need: string;
}

const TESTS: Test[] = [
  {
    name: 'THE PALM LEAF',
    pos: new THREE.Vector3(-20.6, 0, -19.2),
    need: 'holds 1/10 of you',
    check: (s) => (W(s) <= 0.1 ? null : `TOO HEAVY: YOU WEIGH ×${W(s).toFixed(2)}, THE LEAF HOLDS ×0.1`),
  },
  {
    name: 'THE JAR ON STILTS',
    pos: new THREE.Vector3(-14.4, 0, -10.2),
    need: 'stilts hold ×1.5 · lid needs strength ×0.5',
    check: (s) =>
      W(s) > 1.5 ? `THE STILTS SNAP: YOU WEIGH ×${W(s).toFixed(1)}` : F(s) < 0.5 ? `TOO WEAK TO LIFT THE LID: STRENGTH ×${F(s).toFixed(2)}` : null,
  },
  {
    name: 'THE STONE LEVER',
    pos: new THREE.Vector3(-12.4, 0, -19.2),
    need: 'needs ×5 of you',
    check: (s) => (W(s) >= 5 ? null : `TOO LIGHT: YOU WEIGH ×${W(s).toFixed(2)}, THE STONE NEEDS ×5`),
  },
];
const REACH = 1.6;
/** On the red cushion in the little room, and the mouse door that leads to it. */
export const FLAME = new THREE.Vector3(-21.3, 0.3, -9.5);
export const MOUSE_DOOR = new THREE.Vector3(-17.1, 0, -9.5);

export class SquareCube implements TempleTrial {
  readonly group = new THREE.Group();
  private lit = [false, false, false];
  private solved = false;
  /** 0 in the little room, 1 out in the court. */
  private flame = 0;
  private flameMesh: THREE.Mesh;
  private lamps: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private leaf: THREE.Mesh;
  private lever: THREE.Group;
  private sag = 0;
  private press = 0;
  private teamKey = '';
  private scale = floatingLabel(4.2, 1.0);

  constructor() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 1 });
    // the palm leaf over a pit
    const pit = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.05, 32), dark);
    pit.position.copy(TESTS[0].pos).setY(0.02);
    this.leaf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 0.9), new THREE.MeshStandardMaterial({ color: 0x5fa83c, roughness: 0.7 }));
    this.leaf.position.copy(TESTS[0].pos).setY(0.12);
    // the jar on stilts
    const stilts = new THREE.Group();
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0x7a5232 }));
      leg.position.set(dx, 0.35, dz);
      stilts.add(leg);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.6), new THREE.MeshStandardMaterial({ color: 0x9c7a4e }));
    top.position.y = 0.74;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.55, 16), new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: 0.6 }));
    jar.position.y = 1.05;
    stilts.add(top, jar);
    stilts.position.copy(TESTS[1].pos);
    // the stone lever
    this.lever = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.9), stone);
    slab.position.y = 0.5;
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 12), stone);
    pivot.rotation.x = Math.PI / 2;
    pivot.position.y = 0.25;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6), stone);
    boulder.position.set(1.3, 1.1, 0);
    this.lever.add(slab, boulder);
    this.lever.position.copy(TESTS[2].pos);
    const leverBase = new THREE.Group();
    leverBase.add(pivot);
    leverBase.position.copy(TESTS[2].pos);
    this.group.add(pit, this.leaf, stilts, this.lever, leverBase);
    TESTS.forEach((t) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x000000 }));
      lamp.position.copy(t.pos).add(new THREE.Vector3(0, 2.1, 0));
      const ring = floorRing(1.35, 1.55, 0xffffff, 0.5);
      ring.position.set(t.pos.x, 0.03, t.pos.z);
      this.lamps.push(lamp);
      this.rings.push(ring);
      this.group.add(lamp, ring);
    });
    this.flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 14), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    this.group.add(this.flameMesh);
    this.scale.sprite.position.set(SIZE_COURT.x, 3.6, SIZE_COURT.z - 1);
    this.group.add(this.scale.sprite);
  }

  isSolid(_x: number, _z: number): boolean {
    return false;
  }

  update(dt: number, _elapsed: number, input: InputState, host: TempleHost): TempleStep {
    const s = host.sizeScale;
    const at = TESTS.findIndex((t) => Math.hypot(host.player.x - t.pos.x, host.player.z - t.pos.z) < REACH * Math.max(1, s));
    this.sag = Math.max(0, this.sag - dt * 2);
    this.press = Math.max(0, this.press - dt);
    if (!this.flame) {
      const close = Math.hypot(host.player.x - FLAME.x, host.player.z - FLAME.z) < 0.75;
      if (close && input.justPressed.has('Space')) {
        this.flame = 1;
        host.ctx.audio.playTwoTones(660, 990, 0.5, 0.2);
        host.ctx.notifyCenterToast('YOU HAVE THE FLAME · OUT THROUGH THE MOUSE DOOR, THEN Z TO GROW BACK', 2.4);
      }
      return {
        metricText: `SIZE ×${s.toFixed(2)} · WEIGHT ×${W(s).toFixed(2)} (size³) · STRENGTH ×${F(s).toFixed(2)} (size²)`,
        centerPrompt: host.player.x > -9.3 ? 'THROUGH THE HIDDEN PICTURE’S COURT, TO THE NORTH-WEST' : close ? 'PRESS [SPACE] TO TAKE THE FLAME' : s < 0.5 ? 'IN THROUGH THE GLOWING MOUSE DOOR' : 'THE FLAME IS IN THE LITTLE ROOM · PRESS [Z] TO GO TINY',
        reaching: close,
      };
    }
    if (at >= 0 && !this.lit[at] && input.justPressed.has('Space')) {
      if (!isMyPart(at, host.team)) {
        host.ctx.notifyCenterToast('THAT LAMP IS A FRIEND’S PART', 1.6);
      } else {
        const why = TESTS[at].check(s);
        if (why) {
          if (at === 0) this.sag = 1;
          host.ctx.audio.playErrorThud();
          host.ctx.notifyCenterToast(why, 2.2);
        } else {
          this.lit[at] = true;
          if (at === 2) this.press = 1;
          host.ctx.audio.playPulse(528 + at * 132, 0.2, 'sine');
        }
      }
    }
    if (!this.solved && this.lit.every(Boolean)) {
      this.solved = true;
      return { metricText: '', centerPrompt: '', solved: true };
    }
    const metricText = `SIZE ×${s.toFixed(2)} · WEIGHT ×${W(s).toFixed(2)} (size³) · STRENGTH ×${F(s).toFixed(2)} (size²) · LAMPS ${this.lit.filter(Boolean).length}/3`;
    const centerPrompt =
      at >= 0 && !this.lit[at]
        ? `${TESTS[at].name} · ${TESTS[at].need} · SPACE TO TRY · Z TINY / X GIANT`
        : 'GROW AND SHRINK: YOUR WEIGHT CHANGES FASTER THAN YOUR STRENGTH · LIGHT ALL THREE LAMPS';
    return { metricText, centerPrompt, reaching: at >= 0 };
  }

  animate(_dt: number, elapsed: number, host: TempleHost): void {
    const key = `${host.team.size}:${host.team.rank}:${host.team.colours.join()}`;
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.rings.forEach((r, i) => (r.material as THREE.MeshBasicMaterial).color.setHex(host.team.size > 1 ? partColourHex(i, host.team) : 0xffffff));
    }
    this.lamps.forEach((l, i) => {
      const m = l.material as THREE.MeshStandardMaterial;
      m.emissive.setHex(this.lit[i] || this.solved ? 0xffc44a : 0x000000);
      m.emissiveIntensity = 1.2 + 0.3 * Math.sin(elapsed * 3 + i);
    });
    // The flame waits on its cushion; once out, it hovers by whoever is here
    this.flameMesh.visible = !this.solved;
    const flick = 1 + 0.12 * Math.sin(elapsed * 17) * Math.sin(elapsed * 5);
    this.flameMesh.scale.set(1, flick, 1);
    if (this.flame) this.flameMesh.position.set(host.player.x + 0.45 * host.sizeScale, 1.5 * host.sizeScale, host.player.z);
    else this.flameMesh.position.copy(FLAME);
    this.leaf.position.y = 0.12 - this.sag * 0.25;
    this.leaf.rotation.z = Math.sin(elapsed * 30) * this.sag * 0.05;
    this.lever.rotation.z = this.lit[2] || this.solved ? -0.22 : Math.sin(elapsed * 2) * 0.01;
    const s = host.sizeScale;
    this.scale.draw(`YOU ×${s.toFixed(2)}`, `WEIGHT ×${W(s).toFixed(2)} · STRENGTH ×${F(s).toFixed(2)}`);
  }

  objective(host: TempleHost): THREE.Vector3 | null {
    if (host.player.x > -9.3) return new THREE.Vector3(-9.2, 0, -16.5);
    if (!this.flame) return host.sizeScale < 0.5 ? FLAME.clone().setY(0) : MOUSE_DOOR.clone();
    const next = TESTS.findIndex((_, i) => !this.lit[i] && isMyPart(i, host.team));
    return next >= 0 ? TESTS[next].pos.clone() : null;
  }

  hint(_host?: TempleHost): string {
    if (!this.flame) return 'INTUITION: The flame is in the little room, and its door is made for a mouse. Press [Z] to go tiny, walk in, press [SPACE] to take it, walk out, and press [Z] again.';
    return 'INTUITION: Double your size and your weight goes up 8 times, but your strength only 4 times. The leaf needs you TINY (Z). The stone lever needs you GIANT (X). The jar needs your own size: tiny is too weak for the lid, a giant crushes the stilts.';
  }

  reset(): void {
    this.lit = [false, false, false];
    this.solved = false;
    this.flame = 0;
  }

  markSolved(): void {
    this.solved = true;
    this.flame = 1;
    this.lit = [true, true, true];
  }

  teamPart(team: TeamInfo): string {
    if (!this.flame) return 'Any of you: go tiny (Z) and bring the flame out of the little room.';
    return `Light ${myPartsLabel(3, team, 'lamp')}, at the size its test needs (Z tiny, X giant).`;
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'sizeFlame', kind: 'max', get: () => this.flame, set: (v) => (this.flame = Math.max(this.flame, Number(v))) },
      { key: 'sizeLit', kind: 'max', get: () => [...this.lit], set: (v) => (v as boolean[]).forEach((g, i) => (this.lit[i] = this.lit[i] || g)) },
      { key: 'sizeSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}
