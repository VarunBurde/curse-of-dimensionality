import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import { floatingLabel, floorRing, inRect, rect, TempleHost, TempleStep, TempleTrial } from './TempleTrial';

/**
 * "Surya's Mirrors" (south-east court): sunlight falls on a golden sun-stone, which shines a beam
 * across the court. Three mirrors stand in its way; turn them (Q / E beside a mirror, they click
 * into place when you let go) so the beam bounces mirror to mirror and on to the lotus lamp. A
 * carved stone screen blocks the shortcut, and the last mirror stands on an island in a pool:
 * only the W-Blink gets you there.
 *
 * Co-op parts: each mirror belongs to one player (its floor ring is in their colour).
 */

const BEAM_Y = 1.55;
const COURT = rect(9.0, 24.0, 6.0, 24.0);
export const SUN_STONE = new THREE.Vector3(22.6, 0, 8.6);
const MIRRORS = [new THREE.Vector3(12.2, 0, 8.6), new THREE.Vector3(12.2, 0, 21.0), new THREE.Vector3(19.6, 0, 21.0)];
const START_ANGLES = [Math.PI / 8, (5 * Math.PI) / 8, Math.PI / 8];
/** The plane direction each mirror needs (mod π) for the full chain. */
const GOAL_ANGLES = [(3 * Math.PI) / 4, Math.PI / 4, (3 * Math.PI) / 4];
const HALF = 0.72;
const LOTUS = new THREE.Vector3(19.6, 0, 13.0);
const LOTUS_R = 0.55;
const SCREEN = new THREE.Vector3(15.9, 0, 17.3);
const SCREEN_R = 0.9;
export const POOL = rect(16.9, 23.4, 18.3, 23.4);
export const ISLAND = rect(18.5, 20.7, 19.9, 22.1);
const ISLAND_LANDING = new THREE.Vector3(18.95, 0, 21.0);
const TURN_REACH = 1.9;
const STEP = Math.PI / 8; // 22.5°

const wrapPi = (a: number) => ((a % Math.PI) + Math.PI) % Math.PI;

interface MirrorView {
  pivot: THREE.Group;
  ring: THREE.Mesh;
  gemMat: THREE.MeshStandardMaterial;
}

export class SuryaMirrors implements TempleTrial {
  readonly group = new THREE.Group();
  private angles = [...START_ANGLES];
  private turning = [false, false, false];
  private solved = false;
  private litHold = 0;
  private teamKey = '';
  private views: MirrorView[] = [];
  private segments: THREE.Group[] = [];
  private flare: THREE.Sprite;
  private lotusMat: THREE.MeshStandardMaterial;
  private lotusLight: THREE.PointLight;
  private label = floatingLabel(3.0, 0.75);
  private noteTime = 0;
  /** The beam's path this frame (and which mirrors it touched, in order). */
  private path: THREE.Vector3[] = [];
  private hits: number[] = [];
  private hitsLotus = false;

  constructor(marbleMat: THREE.Material, brassMat: THREE.MeshStandardMaterial, stoneMat: THREE.Material) {
    // ---- The sun-stone, lit by a shaft of sunlight from the sky ----
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.4, 16), brassMat);
    stand.position.set(SUN_STONE.x, 0.7, SUN_STONE.z);
    const sunMat = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffa53a, emissiveIntensity: 1.6, metalness: 1, roughness: 0.3 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 40), sunMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(SUN_STONE.x, BEAM_Y, SUN_STONE.z);
    this.group.add(stand, disc);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 8), sunMat);
      ray.position.set(SUN_STONE.x, BEAM_Y + Math.sin(a) * 0.66, SUN_STONE.z + Math.cos(a) * 0.66);
      ray.rotation.x = a;
      this.group.add(ray);
    }
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe2a8,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const top = new THREE.Vector3(27, 17, 4.5);
    const bottom = new THREE.Vector3(SUN_STONE.x, BEAM_Y + 0.4, SUN_STONE.z);
    const len = top.distanceTo(bottom);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, len, 20, 1, true), shaftMat);
    shaft.position.copy(top).add(bottom).multiplyScalar(0.5);
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bottom).normalize());
    this.group.add(shaft);

    // ---- Three mirrors on brass stands ----
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xb9cde0, metalness: 1, roughness: 0.06, envMapIntensity: 1.5 });
    for (let i = 0; i < 3; i++) {
      const c = MIRRORS[i];
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.7, 20), brassMat);
      base.position.set(c.x, 0.35, c.z);
      base.castShadow = true;
      this.group.add(base);
      const pivot = new THREE.Group();
      pivot.position.set(c.x, 0, c.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), brassMat);
      post.position.y = 0.85;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 1.3, 0.06), glassMat);
      panel.position.y = BEAM_Y;
      panel.castShadow = true;
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(HALF * 2 + 0.06, 1.36, 0.1)),
        new THREE.LineBasicMaterial({ color: 0xd4a85a })
      );
      frame.position.y = BEAM_Y;
      const gemMat = new THREE.MeshStandardMaterial({ color: 0xf5c451, emissive: 0xf5c451, emissiveIntensity: 0.8 });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
      gem.position.y = BEAM_Y + 0.82;
      pivot.add(post, panel, frame, gem);
      this.group.add(pivot);
      const ring = floorRing(0.95, 1.15, 0xf5c451, 0.8);
      ring.position.set(c.x, 0.035, c.z);
      this.group.add(ring);
      this.views.push({ pivot, ring, gemMat });
    }

    // ---- The carved stone screen that blocks the shortcut ----
    const screen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.32), stoneMat);
    screen.position.set(SCREEN.x, 1.4, SCREEN.z);
    screen.rotation.y = -Math.PI / 4;
    screen.castShadow = true;
    screen.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.42), brassMat);
    cap.position.set(SCREEN.x, 2.86, SCREEN.z);
    cap.rotation.y = -Math.PI / 4;
    this.group.add(screen, cap);

    // ---- The pool, and the island in it ----
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(POOL.x1 - POOL.x0, POOL.z1 - POOL.z0),
      new THREE.MeshStandardMaterial({ color: 0x0b3d5c, metalness: 0.2, roughness: 0.05, envMapIntensity: 2.2, transparent: true, opacity: 0.92 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set((POOL.x0 + POOL.x1) / 2, 0.025, (POOL.z0 + POOL.z1) / 2);
    this.group.add(water);
    const kerb = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(POOL.x1 - POOL.x0, 0.16, POOL.z1 - POOL.z0)),
      new THREE.LineBasicMaterial({ color: 0xd4a85a })
    );
    kerb.position.set((POOL.x0 + POOL.x1) / 2, 0.08, (POOL.z0 + POOL.z1) / 2);
    this.group.add(kerb);
    const island = new THREE.Mesh(new THREE.BoxGeometry(ISLAND.x1 - ISLAND.x0, 0.2, ISLAND.z1 - ISLAND.z0), marbleMat);
    island.position.set((ISLAND.x0 + ISLAND.x1) / 2, 0.1, (ISLAND.z0 + ISLAND.z1) / 2);
    island.receiveShadow = true;
    this.group.add(island);

    // ---- The lotus lamp ----
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.05, 24), marbleMat);
    plinth.position.set(LOTUS.x, 0.52, LOTUS.z);
    plinth.castShadow = true;
    this.group.add(plinth);
    const petalMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45, emissive: 0xf472b6, emissiveIntensity: 0.1 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), petalMat);
      petal.scale.set(0.55, 0.3, 1);
      petal.position.set(LOTUS.x + Math.cos(a) * 0.3, 1.16, LOTUS.z + Math.sin(a) * 0.3);
      petal.rotation.y = -a + Math.PI / 2;
      petal.rotation.x = -0.5;
      this.group.add(petal);
    }
    this.lotusMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb347, emissiveIntensity: 0.15, roughness: 0.1, metalness: 0.2 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), this.lotusMat);
    crystal.position.set(LOTUS.x, BEAM_Y, LOTUS.z);
    crystal.scale.set(1, 1.4, 1);
    this.group.add(crystal);
    this.lotusLight = new THREE.PointLight(0xffc46b, 0, 14, 1.8);
    this.lotusLight.position.set(LOTUS.x, BEAM_Y + 0.4, LOTUS.z);
    this.group.add(this.lotusLight);

    // ---- The beam: a hot core and a soft glow, one piece per straight run ----
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc65c,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Group();
      seg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true), coreMat));
      seg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 12, 1, true), glowMat));
      seg.visible = false;
      this.segments.push(seg);
      this.group.add(seg);
    }
    this.flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ color: 0xffd36b, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.flare.scale.setScalar(0.7);
    this.group.add(this.flare);

    this.label.sprite.position.set(LOTUS.x, 3.1, LOTUS.z);
    this.group.add(this.label.sprite);
    const light = new THREE.PointLight(0xffd29a, 2.0, 22, 1.6);
    light.position.set(16.5, 5.5, 15);
    this.group.add(light);
  }

  isSolid(x: number, z: number): boolean {
    if (inRect(POOL, x, z) && !inRect(ISLAND, x, z)) return true;
    for (const c of MIRRORS) if (Math.hypot(x - c.x, z - c.z) < 0.48) return true;
    if (Math.hypot(x - LOTUS.x, z - LOTUS.z) < 0.65) return true;
    if (Math.hypot(x - SUN_STONE.x, z - SUN_STONE.z) < 0.55) return true;
    // The screen (a 2.4 m slab turned 45°): distance to its centre line
    const ux = Math.SQRT1_2;
    const uz = -Math.SQRT1_2;
    const dx = x - SCREEN.x;
    const dz = z - SCREEN.z;
    const along = dx * ux + dz * uz;
    const across = Math.abs(-dx * uz + dz * ux);
    return Math.abs(along) < 1.25 && across < 0.32;
  }

  /** Follow the sunbeam: straight runs, bouncing off mirrors, until something stops it. */
  private trace(): void {
    const pos = new THREE.Vector2(SUN_STONE.x - 0.1, SUN_STONE.z);
    let dir = new THREE.Vector2(-1, 0);
    this.path = [new THREE.Vector3(pos.x, BEAM_Y, pos.y)];
    this.hits = [];
    this.hitsLotus = false;
    let last = -1;
    for (let bounce = 0; bounce < 7; bounce++) {
      let best = Infinity;
      let kind: 'mirror' | 'lotus' | 'stop' = 'stop';
      let which = -1;
      // Mirrors (both faces shine)
      for (let i = 0; i < 3; i++) {
        if (i === last) continue;
        const c = MIRRORS[i];
        const u = new THREE.Vector2(Math.cos(this.angles[i]), Math.sin(this.angles[i]));
        const den = dir.x * u.y - dir.y * u.x;
        if (Math.abs(den) < 1e-6) continue;
        const ox = c.x - pos.x;
        const oz = c.z - pos.y;
        const t = (ox * u.y - oz * u.x) / den;
        const s = (ox * dir.y - oz * dir.x) / den;
        if (t > 1e-3 && Math.abs(s) <= HALF && t < best) {
          best = t;
          kind = 'mirror';
          which = i;
        }
      }
      // Round things that stop the beam: the lotus (the goal), the screen, the sun-stone
      const circle = (cx: number, cz: number, r: number): number => {
        const fx = pos.x - cx;
        const fz = pos.y - cz;
        const b = fx * dir.x + fz * dir.y;
        const cc = fx * fx + fz * fz - r * r;
        const disc = b * b - cc;
        if (disc < 0) return Infinity;
        const t = -b - Math.sqrt(disc);
        return t > 1e-3 ? t : Infinity;
      };
      const tl = circle(LOTUS.x, LOTUS.z, LOTUS_R);
      if (tl < best) {
        best = tl;
        kind = 'lotus';
      }
      const ts = circle(SCREEN.x, SCREEN.z, SCREEN_R);
      if (ts < best) {
        best = ts;
        kind = 'stop';
      }
      if (bounce > 0) {
        const te = circle(SUN_STONE.x, SUN_STONE.z, 0.5);
        if (te < best) {
          best = te;
          kind = 'stop';
        }
      }
      // The court's walls
      const tx = dir.x > 0 ? (COURT.x1 - pos.x) / dir.x : dir.x < 0 ? (COURT.x0 - pos.x) / dir.x : Infinity;
      const tz = dir.y > 0 ? (COURT.z1 - pos.y) / dir.y : dir.y < 0 ? (COURT.z0 - pos.y) / dir.y : Infinity;
      const tw = Math.min(tx, tz);
      if (tw < best) {
        best = tw;
        kind = 'stop';
      }
      pos.addScaledVector(dir, best);
      this.path.push(new THREE.Vector3(pos.x, BEAM_Y, pos.y));
      if (kind === 'mirror') {
        const u = new THREE.Vector2(Math.cos(this.angles[which]), Math.sin(this.angles[which]));
        const d = dir.dot(u);
        dir = u.clone().multiplyScalar(2 * d).sub(dir).normalize();
        this.hits.push(which);
        last = which;
        continue;
      }
      if (kind === 'lotus') this.hitsLotus = true;
      break;
    }
  }

  /** How far along the right chain (mirror 0 → 1 → 2 → lotus) the beam gets. */
  private chainLength(): number {
    let k = 0;
    while (k < this.hits.length && this.hits[k] === k) k++;
    return k;
  }

  update(dt: number, elapsed: number, input: InputState, host: TempleHost): TempleStep {
    const p = host.player;
    const inCourt = p.x > 9.3 && p.z > 6.3;
    const team = host.team;
    this.noteTime = Math.max(0, this.noteTime - dt);

    let near = -1;
    let nearDist = Infinity;
    MIRRORS.forEach((c, i) => {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < TURN_REACH && d < nearDist) {
        nearDist = d;
        near = i;
      }
    });
    const qe = (input.keys.has('KeyE') ? 1 : 0) - (input.keys.has('KeyQ') ? 1 : 0) + input.wheelDelta * 0.25;
    for (let i = 0; i < 3; i++) {
      const mine = near === i && isMyPart(i, team) && !this.solved;
      if (mine && Math.abs(qe) > 0.01) {
        this.angles[i] = wrapPi(this.angles[i] - qe * 1.05 * dt);
        this.turning[i] = true;
      } else if (this.turning[i]) {
        // Let go: the mirror clicks into the nearest notch
        this.turning[i] = false;
        this.angles[i] = wrapPi(Math.round(this.angles[i] / STEP) * STEP);
        host.ctx.audio.playPulse(660, 0.08, 'triangle');
      }
    }
    if (near >= 0 && !isMyPart(near, team) && Math.abs(qe) > 0.01 && this.noteTime <= 0) {
      this.noteTime = 2;
      host.ctx.notifyCenterToast(`THIS IS THE ${partName(near, team)} PLAYER’S MIRROR · TURN YOUR OWN COLOUR`, 2.0);
    }

    this.trace();
    if (this.hitsLotus && !this.solved) this.litHold += dt;
    else this.litHold = Math.max(0, this.litHold - dt * 2);
    let solvedNow = false;
    if (!this.solved && this.litHold >= 1.0) {
      this.solved = true;
      solvedNow = true;
    }

    const chain = this.chainLength();
    const onIsland = inRect(ISLAND, p.x, p.z);
    let centerPrompt: string;
    if (!inCourt) centerPrompt = 'SURYA’S COURT IS OPEN · THROUGH THE EAST GATE OF THE SOUTH COURT →';
    else if (this.hitsLotus) centerPrompt = 'THE LOTUS LAMP IS CATCHING THE SUN… HOLD IT THERE!';
    else if (near >= 0 && isMyPart(near, team))
      centerPrompt = `HOLD [Q / E] TO TURN THIS MIRROR · LET GO AND IT CLICKS INTO PLACE`;
    else if (near >= 0) centerPrompt = `THIS IS THE ${partName(near, team)} PLAYER’S MIRROR`;
    else if (chain >= 2 && !onIsland && isMyPart(2, team))
      centerPrompt = 'THE LAST MIRROR STANDS ON AN ISLAND · AIM THE GOLDEN RING ONTO IT AND W-BLINK [F]';
    else centerPrompt = 'FOLLOW THE SUNBEAM · TURN THE MIRRORS SO IT BOUNCES ON TO THE LOTUS LAMP';

    const metricText = `SURYA’S MIRRORS · THE BEAM REACHES ${chain} OF 3 MIRRORS IN ORDER\nLOTUS LAMP: ${
      this.hitsLotus ? `LIGHTING UP ${Math.round(Math.min(1, this.litHold) * 100)}%` : 'DARK'
    }${team.size > 1 ? ' · EACH MIRROR IS ONE PLAYER’S' : ''}`;
    return { metricText, centerPrompt, solved: solvedNow, reaching: near >= 0, strain: this.hitsLotus ? 0.35 : 0.1 };
  }

  animate(dt: number, elapsed: number, host: TempleHost): void {
    const key = `${host.team.size}:${host.team.rank}:${host.team.colours.join()}`;
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.views.forEach((v, i) => {
        const c = partColourHex(i, host.team);
        (v.ring.material as THREE.MeshBasicMaterial).color.setHex(c);
        v.gemMat.color.setHex(c);
        v.gemMat.emissive.setHex(c);
      });
    }
    this.views.forEach((v, i) => {
      v.pivot.rotation.y = -this.angles[i];
      (v.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(elapsed * 2.2 + i);
    });
    if (this.path.length === 0) this.trace();
    // Lay the beam pieces along the path
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (i >= this.path.length - 1) {
        seg.visible = false;
        continue;
      }
      const a = this.path[i];
      const b = this.path[i + 1];
      const len = a.distanceTo(b);
      seg.visible = len > 0.01;
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      seg.scale.set(1, len, 1);
      (seg.children[1] as THREE.Mesh).scale.set(1 + Math.sin(elapsed * 6 + i) * 0.08, 1, 1 + Math.sin(elapsed * 6 + i) * 0.08);
    }
    const end = this.path[this.path.length - 1];
    if (end) this.flare.position.copy(end);
    this.flare.scale.setScalar(0.55 + Math.sin(elapsed * 9) * 0.08);

    const glow = this.solved ? 1 : Math.min(1, this.litHold);
    this.lotusMat.emissiveIntensity = 0.15 + glow * 3.2 + (this.solved ? Math.sin(elapsed * 2) * 0.3 : 0);
    this.lotusLight.intensity = glow * 6;
    if (this.solved) this.label.draw('THE LOTUS LAMP IS LIT ✓', 'SURYA SMILES', '#6ee7b7');
    else this.label.draw('THE LOTUS LAMP', this.hitsLotus ? 'CATCHING THE SUN…' : 'BRING THE SUNBEAM HERE', '#f5c451');
  }

  objective(host: TempleHost): THREE.Vector3 | null {
    const p = host.player;
    if (!(p.x > 9.3 && p.z > 6.3)) return new THREE.Vector3(9.2, 0, 16.5);
    if (this.solved) return null;
    // The beam reaches mirrors 0…k−1 in order: the last of those is the one sending it astray
    const fix = Math.max(0, Math.min(2, this.chainLength() - 1));
    if (fix === 2 && !inRect(ISLAND, p.x, p.z)) return ISLAND_LANDING.clone();
    return MIRRORS[fix].clone();
  }

  blinkSnaps(host: TempleHost): THREE.Vector3[] {
    return inRect(ISLAND, host.player.x, host.player.z) ? [] : [ISLAND_LANDING.clone()];
  }

  hint(host: TempleHost): string {
    const parts = host.team.size > 1 ? ' Playing together: each mirror has one player’s colour on its floor ring, and only that player can turn it.' : '';
    return `INTUITION: Follow the golden sunbeam from the sun-stone. Stand next to a mirror and hold [Q / E] to turn it; let go and it clicks into place. Make the beam bounce from the first mirror to the second, then to the mirror on the island (W-Blink [F] onto the island), and from there onto the lotus lamp. The stone screen blocks the shortcut!${parts}`;
  }

  reset(): void {
    if (this.solved) return;
    this.angles = [...START_ANGLES];
    this.turning = [false, false, false];
    this.litHold = 0;
  }

  markSolved(): void {
    this.solved = true;
    this.angles = [...GOAL_ANGLES];
    this.litHold = 1;
    this.trace();
  }

  teamPart(team: TeamInfo): string {
    return `Turn ${myPartsLabel(3, team, 'mirror')} (Q / E beside it) so the sunbeam bounces on to the lotus lamp. One mirror is on an island: W-Blink there!`;
  }

  sharedFields(): SharedField[] {
    return [
      {
        key: 'suryaAngles',
        kind: 'any',
        get: () => [...this.angles],
        set: (v) => (v as number[]).forEach((a, i) => {
          if (!this.turning[i]) this.angles[i] = a;
        }),
      },
      { key: 'suryaSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}
