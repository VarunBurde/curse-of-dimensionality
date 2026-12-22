import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { HumanCharacter, loadHumanAssets } from '../../../entities/HumanCharacter';
import { across, BELLS, gapAt, GATE_X, GROUND, hitsGate, LAMP_Z, rings, ROUNDS, SCREEN_Z, shadowAt, shadowSize as shadowK, shadowTop, TOO_LOW } from '../../../core/TwoDirections';
import { HumanStage } from '../HumanStage';
import { clamp01, glowMat, hut, lerp, mat, slab, smooth, starField, tree } from '../WorldKit';

/**
 * 2D as a HUMAN · THE SHADOW THEATRE (like the tholu bommalata leather-puppet plays of Andhra).
 *
 * A village square at night. A big white screen, a brass lamp behind you, and on the screen your
 * SHADOW: a person in a flat world. The screen has painted scenery (ground, walls, a round door),
 * and to your shadow those painted walls are real walls. You are the one who can see "up" (out of
 * the screen, into the room) and help it.
 *
 *  I    The shadow that outruns you: nearer the lamp your shadow is taller, and slides faster than you
 *       walk by the same factor. Grow to touch a high bell, then shrink to slip under the gate it
 *       opened. Co-op: the gate stays up only while a friend's shadow holds the bell.
 *  II   Turn it to fit the door: a small cone on a turntable by the lamp casts a big shadow on the
 *       round door. Q / E turn it: side-on it's a triangle, pointing at the lamp it's a circle. A
 *       circle fits, the door opens, and your shadow walks through.
 *  III  Step over the wall (Trivikrama's hop, F): your shadow lifts OUT of the screen (the direction
 *       the screen doesn't have) and lands beyond a wall it could never walk round.
 *  BREAKOUT  At the bright edge of the screen, hold SPACE: your shadow peels off the screen and
 *       steps into you, in 3D.
 *
 * The shadow is a real flattened copy of your body (same pose, every frame) laid on the screen.
 * In I it falls exactly where the lamp throws it. After that its x is your x (shortcut: so painted walls can
 * stop you as straight lines across the room); it grows as you walk back toward the lamp. Painted walls block your shadow,
 * so they stop you (they are walls along x across the whole room, too low to stop the camera).
 */

/** The screen: the vertical plane z = S, facing the room (+z). */
const S = SCREEN_Z;
const SCREEN_W = 22;
const SCREEN_H = 6.4;
/** The painted ground line your shadow stands on. */
const GROUND_Y = GROUND;
const LAMP = new THREE.Vector3(0, 2.0, LAMP_Z);
const SHADOW_COL = new THREE.Color(0x1c120b);
const LIFT_COL = new THREE.Color(0x8b7bd8);
const GOLD_COL = new THREE.Color(0xf5c451);
const HALL: [number, number, number, number] = [-10.6, 10.6, S + 0.9, 9.0];

// ---- II: the cone and the round door ----
const DOOR_X = 0;
const DOOR_Y = 2.0;
const DOOR_R = 1.04;
const DOOR_HALF = 1.3;
const STAND = new THREE.Vector3(0, 0, 3.4);
const STAND_SPOT = new THREE.Vector3(-2.4, 0, 3.4);
const CONE_Y = LAMP.y;
const SMALL_R = 0.34;
const SMALL_H = 1.35;
const TURN_RATE = 0.9;
/** The cone's shadow is round while its point aims within ~10° of the lamp. */
const ROUND_COS = 0.17;

// ---- III: the wall and the flag ----
const HOP_X0 = 4.1;
const HOP_X1 = 4.9;
const GOAL_X = 7.6;
const HOP_DIST = 3.2;
const HOP_TIME = 0.9;
/** How far your shadow lifts out of the screen (toward you) at the top of a hop. */
const LIFT_Z = 2.2;

// ---- breakout ----
const EDGE_X = 9.0;
const PEEL_S = 2.5;

function bonesOf(o: THREE.Object3D): THREE.Bone[] {
  const out: THREE.Bone[] = [];
  o.traverse((c) => {
    if ((c as THREE.Bone).isBone) out.push(c as THREE.Bone);
  });
  return out;
}

export class Human2D_ShadowTheatre extends HumanStage {
  readonly meta = stageMeta(2, 'human');

  // ---- your shadow ----
  private shadowMat = new THREE.MeshBasicMaterial({ color: SHADOW_COL.clone(), side: THREE.DoubleSide, fog: false });
  private shadowOuter = new THREE.Group();
  private shadowInner = new THREE.Group();
  private shadowStand = new THREE.Group();
  private shadowHuman: HumanCharacter | null = null;
  private shadowBones: THREE.Bone[] = [];
  private avatarBones: THREE.Bone[] = [];
  private friendShadows: THREE.Group[] = [];
  private friendMat = new THREE.MeshBasicMaterial({ color: 0x2a1a12, side: THREE.DoubleSide, fog: false });

  // ---- I ----
  private round = 0;
  /** Seconds the gate still has. */
  private left = 0;
  private wasRinging = false;
  private safe = new THREE.Vector2();
  private bumped = 0;
  private bells: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>[] = [];
  private bellGlow = [0, 0];
  private gate!: THREE.Mesh;
  private shownGap = 1;
  /** 1 while the shadow falls where the lamp throws it. */
  private thrown = 1;

  // ---- II ----
  private coneAngle = 0;
  private turning = 0;
  private coneTurn = new THREE.Group();
  private coneShadowOuter = new THREE.Group();
  private coneShadowTurn = new THREE.Group();
  private fitHold = 0;
  private doorOpen = false;
  private doorT = 0;
  private doorHalves: THREE.Mesh[] = [];
  private doorRing!: THREE.Mesh;
  private doorRingMat = new THREE.MeshBasicMaterial({ color: 0xd97706, side: THREE.DoubleSide, fog: false });
  private standLabel!: THREE.Sprite;

  // ---- III ----
  private hop: { fromX: number; toX: number; t: number } | null = null;
  private hopLift = 0;
  private flagMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, fog: false });
  private flagLabel!: THREE.Sprite;

  // ---- breakout ----
  private peel = 0;
  private edgeMat!: THREE.MeshBasicMaterial;
  private edgeLabel!: THREE.Sprite;

  private flame!: THREE.Mesh;
  private lampGlow!: THREE.Sprite;
  private lampLight!: THREE.PointLight;
  private lastMoveX = 0;

  protected sky() {
    return { top: 0x060a1c, horizon: 0x221a3c, bottom: 0x0a0910, fog: 0x161228, fogNear: 28, fogFar: 90, sun: 0xa9bcff, sunI: 0.55, amb: 0x7d7fb8, ambI: 0.55 };
  }

  usablePowers(): PowerId[] {
    return this.lockIndex >= 2 ? ['hop'] : [];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(-6.5, 0, -2.5), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'wood';
    // A flatter camera, so the whole screen is in view
    this.camPitch = 0.2;
    this.camDist = 9;
    this.round = 0;
    this.left = 0;
    this.coneAngle = 0;
    this.doorOpen = false;
    this.doorT = 0;
    this.fitHold = 0;
    this.hop = null;
    this.peel = 0;

    this.buildVillage();
    this.buildBooth();
    this.buildFlatWorld();
    this.buildLamp();
    this.buildBells();
    this.buildStand();
    this.buildShadow();
    // A short beacon: a tall one would stand in front of the screen
    this.beacon.group.scale.set(1, 0.38, 1);

    this.floors.push({ rect: HALL, y: 0 });
    // The lamp's little fence and the cone's stand
    this.walls.push({ rect: [LAMP.x - 0.8, LAMP.x + 0.8, LAMP.z - 0.8, LAMP.z + 0.8] });
    this.walls.push({ rect: [STAND.x - 0.42, STAND.x + 0.42, STAND.z - 0.42, STAND.z + 0.42] });
    // Walls painted on the screen stop your shadow, so they stop you: a line along x across the
    // whole room (low, so they never push the camera about)
    this.walls.push({ rect: [DOOR_X - DOOR_HALF - 0.25, DOOR_X + DOOR_HALF + 0.25, S, 12], top: 1.0, on: () => !this.doorOpen });
    this.walls.push({ rect: [HOP_X0 - 0.25, HOP_X1 + 0.25, S, 12], top: 1.0 });

  }

  private buildVillage(): void {
    const r = this.root;
    r.add(slab(90, 70, 0x3a2d22, 0).translateZ(4));
    r.add(starField(600, 140, 0xfff7e0, 0.5));
    // Woven mats where the audience sits
    const matTex = weaveTexture();
    const mats = new THREE.Mesh(new THREE.PlaneGeometry(21, 13.5), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.95 }));
    mats.rotation.x = -Math.PI / 2;
    mats.position.set(0, 0.012, S + 0.9 + 6.75);
    mats.receiveShadow = true;
    r.add(mats);
    // Dark huts and trees round the square
    const huts: [number, number, number][] = [[-17, -2, 0.4], [-16, 8, -0.3], [17, -1, -0.4], [16.5, 9, 0.3], [-9, 15, 0.1], [8, 16, -0.2]];
    for (const [x, z, ry] of huts) {
      const h = hut(3.4, 3.4, 2.4, 0x6b5a44, 0x4a2a1e);
      h.position.set(x, 0, z);
      h.rotation.y = ry + (x < 0 ? Math.PI / 2 : -Math.PI / 2);
      r.add(h);
    }
    const trees: [number, number, number][] = [[-20, -8, 7], [20, -8, 7.5], [-22, 4, 6], [22, 5, 6.5], [0, 19, 6]];
    for (const [x, z, h] of trees) {
      const t = tree(h, 0x1f4d2b, 0x3b2a1a, x === 0 ? 'palm' : 'round');
      t.position.set(x, 0, z);
      r.add(t);
    }
    // A low rope round the hall (just a picture: the floor's edge is what stops you)
    const rope = mat(0xc9a15d);
    const posts: [number, number][] = [[HALL[0] - 0.3, HALL[3] + 0.3], [HALL[1] + 0.3, HALL[3] + 0.3]];
    for (const [x, z] of posts) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), mat(0x5b3a22));
      p.position.set(x, 0.45, z);
      r.add(p);
    }
    for (const x of [HALL[0] - 0.3, HALL[1] + 0.3]) {
      const side = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, HALL[3] - HALL[2] + 0.6, 5), rope);
      side.rotation.x = Math.PI / 2;
      side.position.set(x, 0.8, (HALL[2] + HALL[3]) / 2);
      r.add(side);
    }
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, HALL[1] - HALL[0] + 0.6, 5), rope);
    back.rotation.z = Math.PI / 2;
    back.position.set(0, 0.8, HALL[3] + 0.3);
    r.add(back);
  }

  private buildBooth(): void {
    const r = this.root;
    // The screen: warm white cloth, brightest where the lamp shines
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: screenTexture(), color: 0xc4b8a8, fog: false })); // (lamplit cloth, below the bloom)
    screen.position.set(0, SCREEN_H / 2, S);
    r.add(screen);
    // Dark wooden frame
    const wood = mat(0x3d2414);
    for (const x of [-SCREEN_W / 2 - 0.2, SCREEN_W / 2 + 0.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, SCREEN_H + 1.4, 0.4), wood);
      post.position.set(x, (SCREEN_H + 1.4) / 2, S + 0.05);
      post.castShadow = true;
      r.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 0.8, 0.3, 0.4), wood);
    beam.position.set(0, SCREEN_H + 0.1, S + 0.05);
    r.add(beam);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 0.8, 0.22, 0.5), wood);
    sill.position.set(0, 0.06, S + 0.1);
    r.add(sill);
    // A striped canopy with a scalloped edge
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 1.6, 0.9, 1.6), new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.9 }));
    canopy.position.set(0, SCREEN_H + 0.7, S - 0.2);
    r.add(canopy);
    const scallopMat = mat(0xb91c1c);
    const goldMat = mat(0xeab308);
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), i % 2 ? goldMat : scallopMat);
      c.rotation.x = Math.PI;
      c.position.set(-SCREEN_W / 2 - 0.3 + i * ((SCREEN_W + 0.6) / 23), SCREEN_H + 0.05, S + 0.62);
      r.add(c);
    }
    // Backstage: dark cloth round the back, so the visitors come from somewhere
    const cloth = mat(0x2a0f16);
    const backCloth = new THREE.Mesh(new THREE.BoxGeometry(SCREEN_W + 2, SCREEN_H + 2.2, 0.2), cloth);
    backCloth.position.set(0, (SCREEN_H + 2.2) / 2, S - 3.2);
    r.add(backCloth);
    for (const x of [-SCREEN_W / 2 - 0.9, SCREEN_W / 2 + 0.9]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.2, SCREEN_H + 2.2, 3.2), cloth);
      side.position.set(x, (SCREEN_H + 2.2) / 2, S - 1.6);
      r.add(side);
    }
    // Little oil lamps along the sill
    for (let i = 0; i < 12; i++) {
      const x = -SCREEN_W / 2 + 0.9 + i * ((SCREEN_W - 1.8) / 11);
      const diya = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.07, 8), mat(0xb45309));
      diya.position.set(x, 0.2, S + 0.32);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), glowMat(0xffc46b));
      fl.position.set(x, 0.29, S + 0.32);
      r.add(diya, fl);
    }
  }

  /** The scenery painted on the screen (the flat world your shadow lives in). */
  private buildFlatWorld(): void {
    const g = new THREE.Group();
    this.root.add(g);
    const paint = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z = 0.01): THREE.Mesh => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false }));
      m.position.set(x, y, S + z);
      g.add(m);
      return m;
    };
    // The ground
    paint(new THREE.PlaneGeometry(SCREEN_W, GROUND_Y), 0x6b4423, 0, GROUND_Y / 2);
    paint(new THREE.PlaneGeometry(SCREEN_W, 0.06), 0x3f2a16, 0, GROUND_Y);
    // The shadow's home on the left: a little hut and a tree (puppet colours: red, green, ochre)
    const house = new THREE.Shape();
    house.moveTo(-0.9, 0);
    house.lineTo(0.9, 0);
    house.lineTo(0.9, 1.2);
    house.lineTo(1.15, 1.2);
    house.lineTo(0, 2.1);
    house.lineTo(-1.15, 1.2);
    house.lineTo(-0.9, 1.2);
    house.lineTo(-0.9, 0);
    paint(new THREE.ShapeGeometry(house), 0x9a3412, -9.6, GROUND_Y);
    paint(new THREE.PlaneGeometry(0.5, 0.8), 0x3b1d0e, -9.6, GROUND_Y + 0.4, 0.012);
    paint(new THREE.PlaneGeometry(0.22, 1.6), 0x5b3a1a, -10.6 + 2.9, GROUND_Y + 0.8);
    paint(new THREE.CircleGeometry(0.75, 24), 0x166534, -10.6 + 2.9, GROUND_Y + 1.9);
    paint(new THREE.CircleGeometry(0.5, 24), 0x15803d, -10.6 + 3.4, GROUND_Y + 1.5, 0.012);

    // II: the wall with the round door: two halves that sink into the ground when it opens
    const wallH = SCREEN_H - GROUND_Y - 0.55;
    const dy = DOOR_Y - GROUND_Y;
    const half = new THREE.Shape();
    half.moveTo(-DOOR_HALF, 0);
    half.lineTo(0, 0);
    half.lineTo(0, dy - DOOR_R);
    half.absarc(0, dy, DOOR_R, -Math.PI / 2, Math.PI / 2, true);
    half.lineTo(0, wallH);
    half.lineTo(-DOOR_HALF, wallH);
    half.lineTo(-DOOR_HALF, 0);
    const halfGeo = new THREE.ShapeGeometry(half, 24);
    const wallTex = brickTexture('#9a3412', '#7c2d12', 4, 14);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(halfGeo, new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.DoubleSide, fog: false }));
      m.position.set(DOOR_X, GROUND_Y, S + 0.012);
      m.scale.x = side < 0 ? 1 : -1;
      g.add(m);
      this.doorHalves.push(m);
    }
    // Shape UVs come out in world units: map the bricks over the wall's own size
    remapUV(halfGeo, -DOOR_HALF, 0, DOOR_HALF, wallH);
    this.doorRing = new THREE.Mesh(new THREE.RingGeometry(DOOR_R, DOOR_R + 0.12, 64), this.doorRingMat);
    this.doorRing.position.set(DOOR_X, DOOR_Y, S + 0.035);
    g.add(this.doorRing);

    // III: the tall stone wall, right up to the top of the screen
    const tall = paint(new THREE.PlaneGeometry(HOP_X1 - HOP_X0, SCREEN_H - GROUND_Y - 0.5), 0xffffff, (HOP_X0 + HOP_X1) / 2, GROUND_Y + (SCREEN_H - GROUND_Y - 0.5) / 2, 0.012);
    (tall.material as THREE.MeshBasicMaterial).map = brickTexture('#57534e', '#3f3b37', 2, 18);
    // …and the gold flag beyond it
    paint(new THREE.PlaneGeometry(0.09, 2.5), 0x3f2a16, GOAL_X, GROUND_Y + 1.25, 0.014);
    const flag = new THREE.Shape();
    flag.moveTo(0, 0);
    flag.lineTo(1.1, -0.35);
    flag.lineTo(0, -0.75);
    flag.lineTo(0, 0);
    const fl = new THREE.Mesh(new THREE.ShapeGeometry(flag), this.flagMat);
    fl.position.set(GOAL_X + 0.04, GROUND_Y + 2.5, S + 0.016);
    g.add(fl);
    this.flagLabel = plate('REACH THE GOLD FLAG', '#fde68a', 3.2);
    this.flagLabel.position.set(GOAL_X - 1.2, GROUND_Y + 3.3, S + 0.6);
    this.root.add(this.flagLabel);

    // Breakout: the bright edge of the screen, where light spills round the cloth
    this.edgeMat = new THREE.MeshBasicMaterial({ map: edgeTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W / 2 - EDGE_X + 0.4, SCREEN_H), this.edgeMat);
    edge.position.set((EDGE_X - 0.4 + SCREEN_W / 2) / 2, SCREEN_H / 2, S + 0.02);
    g.add(edge);
    this.edgeLabel = plate('THE BRIGHT EDGE', '#fef3c7', 2.8, 'hold SPACE here');
    this.edgeLabel.position.set(EDGE_X + 0.6, 5.2, S + 0.6);
    this.root.add(this.edgeLabel);
  }

  private buildLamp(): void {
    const r = this.root;
    const brass = mat(0xc08a2e, { metalness: 0.6, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.14, 16), brass);
    base.position.set(LAMP.x, 0.07, LAMP.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, LAMP.y - 0.3, 10), brass);
    pole.position.set(LAMP.x, (LAMP.y - 0.3) / 2 + 0.1, LAMP.z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.1, 0.2, 16), brass);
    bowl.position.set(LAMP.x, LAMP.y - 0.15, LAMP.z);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 10), glowMat(0xffd27a));
    this.flame.position.set(LAMP.x, LAMP.y + 0.08, LAMP.z);
    this.lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb35c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lampGlow.scale.setScalar(2.6);
    this.lampGlow.position.copy(LAMP);
    this.lampLight = new THREE.PointLight(0xffb35c, 46, 32, 1.4);
    this.lampLight.position.copy(LAMP);
    r.add(base, pole, bowl, this.flame, this.lampGlow, this.lampLight);
    // Its fence
    const rope = mat(0xc9a15d);
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6), mat(0x5b3a22));
      p.position.set(LAMP.x + dx, 0.4, LAMP.z + dz);
      r.add(p);
    }
    for (const [x, z, rot] of [[0, -0.8, 0], [0, 0.8, 0], [-0.8, 0, 1], [0.8, 0, 1]] as [number, number, number][]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 5), rope);
      s.rotation.z = Math.PI / 2;
      if (rot) s.rotation.y = Math.PI / 2;
      s.position.set(LAMP.x + x, 0.72, LAMP.z + z);
      r.add(s);
    }
    const lampSign = plate('THE LAMP', '#fde68a', 2.2);
    lampSign.position.set(LAMP.x, LAMP.y + 1.3, LAMP.z);
    r.add(lampSign);
  }

  /** Lock I, painted on the screen: two high bells and a stone gate that hangs from the top. */
  private buildBells(): void {
    const flat = (color: number) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false });
    for (const b of BELLS) {
      const rope = new THREE.Mesh(new THREE.PlaneGeometry(0.05, SCREEN_H - b.y), flat(0x3f2a16));
      rope.position.set(b.x, (SCREEN_H + b.y) / 2 + 0.3, S + 0.02);
      const bell = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), flat(0xd97706));
      bell.position.set(b.x, b.y + 0.42, S + 0.03);
      const lip = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.12), flat(0x7c2d12));
      lip.position.set(b.x, b.y + 0.06, S + 0.034);
      this.bells.push(bell);
      this.root.add(rope, bell, lip);
    }
    this.gate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1), new THREE.MeshBasicMaterial({ map: brickTexture('#57534e', '#3f3b37', 2, 12), side: THREE.DoubleSide, fog: false }));
    this.root.add(this.gate);
  }

  private buildStand(): void {
    const r = this.root;
    const wood = mat(0x6b4423);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.6, 12), wood);
    pedestal.position.set(STAND.x, 0.8, STAND.z);
    pedestal.castShadow = true;
    r.add(pedestal);
    // The turntable and the cone on it (lying on its side: side-on to the lamp it's a triangle)
    this.coneTurn.position.set(STAND.x, 0, STAND.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 24), mat(0xc08a2e, { metalness: 0.5, roughness: 0.4 }));
    disc.position.y = 1.64;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 3), mat(0xfef3c7));
    arrow.rotation.z = -Math.PI / 2;
    arrow.position.set(0.5, 1.7, 0);
    const coneMat = mat(0xdc2626);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(SMALL_R, SMALL_H, 28), coneMat);
    cone.rotation.z = -Math.PI / 2;
    cone.position.y = CONE_Y;
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(SMALL_R * 0.98, 0.035, 6, 28), mat(0xfacc15));
    band.rotation.y = Math.PI / 2;
    band.position.set(-SMALL_H / 2 + 0.03, CONE_Y, 0);
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.18), wood);
    cradle.position.y = 1.7;
    this.coneTurn.add(disc, arrow, cradle, cone, band);
    r.add(this.coneTurn);

    // Its shadow on the screen: the same cone, squashed flat (seen from the lamp)
    const kc = (LAMP.z - S) / (LAMP.z - STAND.z);
    this.coneShadowOuter.position.set(DOOR_X, DOOR_Y, S + 0.03);
    this.coneShadowOuter.scale.set(kc, kc, 0.01);
    const sc = new THREE.Mesh(new THREE.ConeGeometry(SMALL_R, SMALL_H, 40), new THREE.MeshBasicMaterial({ color: 0x24160d, side: THREE.DoubleSide, fog: false }));
    sc.rotation.z = -Math.PI / 2;
    this.coneShadowTurn.add(sc);
    this.coneShadowOuter.add(this.coneShadowTurn);
    r.add(this.coneShadowOuter);

    this.standLabel = plate('TURN THE CONE', '#fde68a', 2.6, 'stand here · hold Q / E');
    this.standLabel.position.set(STAND_SPOT.x, 2.7, STAND_SPOT.z);
    r.add(this.standLabel);
  }

  private buildShadow(): void {
    // A stand-in until the real body arrives: the same flattened trick, simpler shapes
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.05, 4, 10), this.shadowMat);
    body.position.y = 0.88;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), this.shadowMat);
    head.position.y = 1.68;
    this.shadowStand.add(body, head);
    this.shadowInner.add(this.shadowStand);
    this.shadowOuter.add(this.shadowInner);
    this.root.add(this.shadowOuter);
    void loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return;
        const h = new HumanCharacter(assets, 1.85);
        h.group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.material = this.shadowMat;
            if (m.geometry.type === 'PlaneGeometry') m.visible = false; // the blob under the feet: a black box on the screen
            m.castShadow = false;
            m.receiveShadow = false;
            m.frustumCulled = false;
          }
        });
        this.shadowHuman = h;
        this.shadowBones = bonesOf(h.group);
        this.shadowStand.visible = false;
        this.shadowInner.add(h.group);
      })
      .catch(() => {
        // No model: the simple stand-in stays as your shadow
      });
    // Friends' shadows (co-op): simple flattened people
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.05, 4, 10), this.friendMat);
      b.position.y = 0.88;
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), this.friendMat);
      hd.position.y = 1.68;
      g.add(b, hd);
      g.visible = false;
      this.friendShadows.push(g);
      this.root.add(g);
    }
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    const intro = humanForm(2)?.lockIntros[lock];
    if (intro) this.ctx.narrate([intro]);
    if (lock === 0) {
      this.left = 0;
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(-3.6, 0, 0.6), 0);
    } else if (lock === 2) {
      this.ctx.grantPower('hop');
      this.setCheckpoint(new THREE.Vector3(2.6, 0, -3), 0);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(GOAL_X, 0, -3), 0);
    }
  }

  // ───────────── per frame ─────────────

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    // While you hop, your feet are off the ground: no walking
    if (this.hop) {
      const keys = new Set(input.keys);
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown']) keys.delete(k);
      input = { ...input, keys };
    }
    return super.update(dt, elapsed, input);
  }

  dispose(): void {
    this.shadowHuman?.dispose();
    this.shadowHuman = null;
    super.dispose();
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.lastMoveX = (input.keys.has('KeyD') ? 1 : 0) - (input.keys.has('KeyA') ? 1 : 0);
    if (this.pressed(input, 'KeyF')) this.tryHop();
    this.updateHop(dt);
    this.updateBells(dt, t);
    this.updateCone(dt, input);
    this.updateShadow();
    this.updateFriends();
    this.animate(dt, t);

    let prompt: string | undefined;
    let metric = '';
    let strain = 0;
    let warp = 0;

    if (this.lockIndex === 0) {
      const k = shadowK(this.pos.z), bell = BELLS[ROUNDS[this.round].bell], open = this.left > 0;
      const under = Math.abs(shadowAt(this.pos.x, this.pos.z) - bell.x) < 0.75;
      metric = `YOUR SHADOW: ×${k.toFixed(2)} AS TALL · ×${k.toFixed(2)} AS FAST\nBELLS ${'●'.repeat(this.round)}${'○'.repeat(3 - this.round)}${open ? ` · GATE ${'▮'.repeat(Math.ceil(this.left))}` : ''}`;
      prompt = open
        ? this.team.size > 1 && this.wasRinging && rings(ROUNDS[this.round].bell, this.pos.x, this.pos.z)
          ? 'STAY! YOUR SHADOW IS HOLDING THE GATE UP'
          : 'GO SMALL (TOWARD THE SCREEN) AND SLIP UNDER THE GATE'
        : under
          ? 'TALLER! WALK BACK TOWARD THE LAMP (S)'
          : 'BRING YOUR SHADOW UNDER THE GLOWING BELL';
      strain = open ? 0.25 : 0.05;
    } else if (this.lockIndex === 1) {
      const round = Math.abs(Math.cos(this.coneAngle)) < ROUND_COS;
      const shape = round ? 'A CIRCLE' : Math.abs(Math.cos(this.coneAngle)) > 0.85 ? 'A TRIANGLE' : 'IN BETWEEN';
      metric = `THE CONE’S SHADOW · ${shape} · turned ${Math.round((((this.coneAngle * 180) / Math.PI) % 360 + 360) % 360)}°`;
      if (this.doorOpen) {
        if (this.pos.x > DOOR_X + DOOR_HALF + 0.55) this.solve(1);
        prompt = 'THE ROUND DOOR IS OPEN! WALK YOUR SHADOW THROUGH IT (WALK RIGHT →)';
      } else if (this.near(STAND, 3.0)) {
        prompt = round
          ? this.fitHold > 0.05
            ? 'A ROUND SHADOW! IT FITS THE DOOR… HOLD STILL'
            : 'A ROUND SHADOW! LET GO TO STOP THERE'
          : `HOLD Q / E TO TURN THE CONE · ITS SHADOW IS ${shape}`;
      } else if (this.pos.x > DOOR_X - DOOR_HALF - 1.3 && this.lastMoveX > 0) {
        prompt = 'THE DOOR IS SHUT · ONLY A ROUND SHADOW FITS IT · GO AND TURN THE CONE BY THE LAMP';
      } else {
        prompt = 'GO TO THE CONE ON THE STAND BY THE LAMP';
      }
    } else if (this.lockIndex === 2) {
      metric = 'TRIVIKRAMA’S HOP · F · step UP out of the screen';
      if (this.pos.x >= GOAL_X - 0.4 && !this.hop) this.solve(2);
      else if (this.hop) prompt = 'UP, OUT OF THE SCREEN… AND OVER!';
      else if (this.pos.x > HOP_X1) prompt = 'OVER THE WALL! WALK ON TO THE GOLD FLAG →';
      else if (this.pos.x > HOP_X0 - 1.6) prompt = 'YOUR SHADOW CAN’T GET PAST THE WALL · PRESS F TO STEP UP OVER IT';
      else prompt = 'WALK RIGHT TO THE TALL WALL →';
    } else if (this.lockIndex === 3) {
      const at = this.pos.x >= EDGE_X && !this.hop;
      if (at && input.keys.has('Space')) this.holdT = Math.min(PEEL_S, this.holdT + dt);
      else this.holdT = Math.max(0, this.holdT - dt * 1.5);
      this.peel = this.holdT / PEEL_S;
      // Swing round to the side, so you can watch your shadow leave the screen and come to you
      if (this.peel > 0.02) this.camYaw += (-0.8 - this.camYaw) * Math.min(1, dt * 2.4);
      if (this.peel >= 1) this.solve(3);
      warp = this.peel * 0.7;
      strain = this.peel * 0.4;
      prompt = at
        ? this.peel > 0.02
          ? `YOUR SHADOW IS PEELING OFF THE SCREEN… ${Math.round(this.peel * 100)}%`
          : 'HOLD SPACE: STEP OUT OF THE SCREEN'
        : 'WALK YOUR SHADOW RIGHT, TO THE BRIGHT EDGE OF THE SCREEN →';
    }
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp, activePowers: this.hop ? ['hop'] : [] };
  }

  /** Trivikrama's hop: up out of the screen, over whatever is in the way, and down again. */
  private tryHop(): void {
    if (this.hop || this.peel > 0.05 || this.completed) return;
    if (this.lockIndex < 2 || !this.ctx.hasPower('hop')) return;
    if (!this.grounded) return;
    const fx = -Math.sin(this.heading);
    const dir = Math.abs(fx) < 0.35 ? 1 : Math.sign(fx);
    let to = this.pos.x + dir * HOP_DIST;
    for (let i = 0; i < 10 && this.blocked(to, this.pos.z, 0); i++) to += dir * 0.25;
    to = THREE.MathUtils.clamp(to, HALL[0] + 0.3, HALL[1] - 0.3);
    if (this.blocked(to, this.pos.z, 0) || Math.abs(to - this.pos.x) < 0.5) {
      this.ctx.notifyCenterToast('NO ROOM TO LAND THERE · TRY FROM ANOTHER SPOT', 1.6);
      return;
    }
    this.hop = { fromX: this.pos.x, toX: to, t: 0 };
    this.ctx.audio.playPulse(523, 0.12, 'triangle');
  }

  private updateHop(dt: number): void {
    if (!this.hop) {
      this.hopLift = Math.max(0, this.hopLift - dt * 4);
      return;
    }
    this.hop.t = Math.min(1, this.hop.t + dt / HOP_TIME);
    const u = this.hop.t;
    this.pos.x = lerp(this.hop.fromX, this.hop.toX, smooth(u));
    this.pos.y = Math.sin(Math.PI * u) * 1.3;
    this.vy = 0;
    this.grounded = false;
    this.hopLift = Math.sin(Math.PI * u);
    if (u >= 1) {
      this.pos.y = 0;
      this.grounded = true;
      this.hop = null;
      this.ctx.audio.playPulse(392, 0.1, 'sine');
    }
  }

  /** Lock I: a tall shadow rings the bell, a small one gets under the gate. */
  private updateBells(dt: number, t: number): void {
    const { audio } = this.ctx;
    this.thrown += (Number(this.lockIndex === 0) - this.thrown) * Math.min(1, dt * 3);
    this.bumped = Math.max(0, this.bumped - dt);
    if (this.lockIndex === 0) {
      const r = ROUNDS[this.round], team = this.team.size > 1;
      let ringing = rings(r.bell, this.pos.x, this.pos.z);
      for (const f of this.friends) ringing ||= rings(r.bell, f.x, f.z);
      if (ringing && !this.wasRinging) {
        audio.playTwoTones(r.bell ? 784 : 659, r.bell ? 1175 : 988, 0.9, 0.2);
        this.bellGlow[r.bell] = 1;
        if (this.round === 0) this.nextRound();
      }
      this.wasRinging = ringing;
      // Alone the bell gives you some seconds. With friends the gate is up for as long as a shadow holds the bell
      if (this.round > 0) {
        if (ringing) this.left = team ? Math.max(1, ROUNDS[this.round].seconds) : r.seconds;
        else if (team) this.left = Math.min(this.left, 0.8) - dt;
        else this.left -= dt;
      }
      let gap = gapAt(this.round, this.left);
      if (this.left > 0 && r.sinks && gap < TOO_LOW) {
        this.left = 0;
        gap = gapAt(this.round, 0);
        audio.playImpact(0.5);
        this.ctx.notifyCenterToast('THE GATE IS DOWN · RING AGAIN', 1.4);
      }
      this.left = Math.max(0, this.left);
      // Stone stops a shadow, so it stops you
      if (hitsGate(this.pos.x, this.pos.z, gap)) {
        const { x, y: z } = this.safe;
        if (!hitsGate(x, this.pos.z, gap)) this.pos.x = x; // slide along it
        else if (!hitsGate(this.pos.x, z, gap)) this.pos.z = z;
        else if (!hitsGate(x, z, gap)) this.pos.set(x, this.pos.y, z);
        else this.pos.x += Math.sign(this.pos.x * shadowK(this.pos.z) - GATE_X || 1) * dt * 3; // it came down on you: slide out
        if (this.bumped === 0 && this.lastMoveX !== 0) {
          this.bumped = 0.8;
          audio.playPulse(150, 0.12, 'triangle');
          if (this.left > 0) this.ctx.notifyCenterToast('TOO TALL! CLOSER TO THE SCREEN (W) MAKES YOU SMALL', 1.4);
        }
      }
      this.safe.set(this.pos.x, this.pos.z);
      if (this.round > 0 && this.left > 0 && across(this.round, this.pos.x, this.pos.z)) this.nextRound();
      this.shownGap += (gap - this.shownGap) * Math.min(1, dt * 10);
    } else this.shownGap += (3.3 - this.shownGap) * Math.min(1, dt * 2);
    const high = SCREEN_H - this.shownGap;
    this.gate.scale.y = high;
    this.gate.position.set(GATE_X, this.shownGap + high / 2, S + 0.02);
    this.bells.forEach((b, i) => {
      this.bellGlow[i] = Math.max(0, this.bellGlow[i] - dt * 0.8);
      const now = this.lockIndex === 0 && ROUNDS[this.round].bell === i;
      b.material.color.setHex(now ? 0xfbbf24 : 0x9a6a2a);
      b.scale.setScalar(1 + this.bellGlow[i] * 0.35 + (now ? 0.1 * Math.sin(t * 4) : 0));
    });
  }

  private nextRound(): void {
    if (this.lockIndex !== 0) return;
    this.left = 0;
    this.wasRinging = false;
    if (this.round >= ROUNDS.length - 1) {
      this.solve(0);
      return;
    }
    this.round += 1;
    this.ctx.audio.playPulse(880, 0.16, 'triangle');
    this.ctx.notifyCenterToast(this.round === 1 ? '✦ TALL ENOUGH! ✦ RING IT AGAIN: IT LIFTS THE GATE' : '✦ UNDER IT! ✦ NOW THE OTHER BELL, AND BACK, WHILE THE GATE SINKS', 2.6);
  }

  /** Lock II: Q / E turn the cone on its turntable; a round shadow opens the round door. */
  private updateCone(dt: number, input: InputState): void {
    this.turning = 0;
    if (this.lockIndex === 1 && !this.doorOpen && this.near(STAND, 3.0)) {
      this.turning = (this.held(input, 'KeyE') ? 1 : 0) - (this.held(input, 'KeyQ') ? 1 : 0);
      this.coneAngle += this.turning * TURN_RATE * dt;
    }
    this.coneTurn.rotation.y = this.coneAngle;
    this.coneShadowTurn.rotation.y = this.coneAngle;
    const round = Math.abs(Math.cos(this.coneAngle)) < ROUND_COS;
    if (this.lockIndex === 1 && !this.doorOpen) {
      if (round) this.fitHold += dt * (this.turning !== 0 ? 0.5 : 1);
      else this.fitHold = 0;
      if (this.fitHold > 0.45) this.openDoor();
    }
    if (this.doorOpen) this.doorT = Math.min(1, this.doorT + dt / 1.2);
    const k = smooth(this.doorT);
    for (const h of this.doorHalves) {
      h.scale.y = Math.max(0.001, 1 - k);
      h.visible = k < 0.999;
    }
    this.doorRingMat.color.setHex(this.doorOpen ? 0x86efac : round ? 0xfef08a : 0xd97706);
    this.doorRing.scale.setScalar(this.doorOpen ? 1 + k * 0.15 : 1);
    this.coneShadowOuter.visible = true;
    this.standLabel.visible = this.lockIndex === 1 && !this.doorOpen && !this.near(STAND_SPOT, 2.6);
  }

  private openDoor(byFriend = false): void {
    if (this.doorOpen) return;
    this.doorOpen = true;
    this.ctx.audio.playPulse(659, 0.22, 'triangle');
    this.ctx.notifyCenterToast(byFriend ? 'A FRIEND TURNED THE CONE · THE ROUND DOOR OPENS!' : '✦ A ROUND SHADOW FITS! THE ROUND DOOR OPENS ✦', 2.2);
  }

  /** Your shadow: your own body, in the same pose, squashed flat onto the screen. */
  private updateShadow(): void {
    if (!this.avatarBones.length) {
      const b = bonesOf(this.avatarGroup());
      if (b.length) this.avatarBones = b;
    }
    if (this.shadowHuman && this.avatarBones.length === this.shadowBones.length) {
      for (let i = 0; i < this.avatarBones.length; i++) {
        this.shadowBones[i].position.copy(this.avatarBones[i].position);
        this.shadowBones[i].quaternion.copy(this.avatarBones[i].quaternion);
      }
    }
    const k = shadowK(this.pos.z);
    const lift = this.hopLift;
    const peel = smooth(clamp01(this.peel));
    const sx = lerp(this.pos.x, shadowAt(this.pos.x, this.pos.z), this.thrown);
    const sy = GROUND_Y + this.pos.y * 0.25 * k;
    // (Hopping, it steps UP: out of the screen, into the room, the direction the screen hasn't got)
    const sz = S + 0.05 + lift * LIFT_Z;
    this.shadowOuter.position.set(lerp(sx, this.pos.x, peel), lerp(sy, this.pos.y, peel), lerp(sz, this.pos.z, peel));
    const sc = lerp(k, 1, peel);
    this.shadowOuter.scale.set(sc, sc, lerp(0.012, 1, peel));
    this.shadowInner.rotation.y = this.heading + Math.PI;
    this.shadowOuter.visible = !this.completed;
    const c = this.shadowMat.color.copy(SHADOW_COL).lerp(LIFT_COL, lift * 0.6);
    if (peel > 0) c.lerp(GOLD_COL, peel * 0.85);
    const fade = peel > 0.7 ? 1 - (peel - 0.7) / 0.3 : 1;
    const transparent = fade < 0.99;
    if (this.shadowMat.transparent !== transparent) {
      this.shadowMat.transparent = transparent;
      this.shadowMat.needsUpdate = true;
    }
    this.shadowMat.opacity = Math.max(0, fade);
    this.shadowMat.depthWrite = !transparent;
  }

  private updateFriends(): void {
    this.friendShadows.forEach((g, i) => {
      const f = this.friends[i];
      g.visible = !!f;
      if (!f) return;
      const k = shadowK(f.z);
      g.position.set(lerp(f.x, shadowAt(f.x, f.z), this.thrown), GROUND_Y + Math.max(0, f.y) * 0.25 * k, S + 0.045);
      g.scale.set(k, k, 0.012);
    });
  }

  private animate(dt: number, t: number): void {
    const flick = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.05;
    this.flame.scale.set(1, flick, 1);
    this.lampGlow.scale.setScalar(2.6 * flick);
    this.lampLight.intensity = 46 * flick;
    this.edgeMat.opacity = this.lockIndex === 3 ? 0.85 + Math.sin(t * 3) * 0.15 + this.peel * 0.3 : 0.45;
    this.edgeLabel.visible = this.lockIndex === 3;
    this.flagLabel.visible = this.lockIndex === 2;
    this.flagMat.color.setHex(this.lockIndex === 2 ? (Math.sin(t * 4) > 0 ? 0xfbbf24 : 0xf59e0b) : 0xd97706);
    void dt;
  }

  // ───────────── the HUD and the rest ─────────────

  protected objective(): THREE.Vector3 | null {
    let p: THREE.Vector3 | null;
    switch (this.lockIndex) {
      case 0:
        p = null;
        break;
      case 1:
        p = this.doorOpen ? new THREE.Vector3(DOOR_X + DOOR_HALF + 1.4, 0, -3) : STAND_SPOT;
        break;
      case 2:
        p = this.pos.x > HOP_X1 ? new THREE.Vector3(GOAL_X, 0, -3.2) : new THREE.Vector3(HOP_X0 - 0.95, 0, -3.2);
        break;
      default:
        p = new THREE.Vector3(EDGE_X + 0.6, 0, -3.2);
    }
    // (Standing there already: the beacon would only hide you and your shadow)
    if (p && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < (this.lockIndex === 2 && this.pos.x <= HOP_X1 ? 2.2 : 1.4)) return null;
    if (p && this.lockIndex === 3 && this.pos.x >= EDGE_X) return null;
    return p;
  }

  protected hints(): string[] {
    return [
      'Watch your shadow on the screen. Walk back toward the lamp (S) and it grows, and slides faster too. Bring it under the glowing bell and grow until its head touches. The gate lifts: now walk toward the screen (W) to shrink, and slip under it.',
      'Walk to the stand by the lamp (the beacon) and hold Q or E. Watch the cone’s shadow on the screen: stop when it is a round circle inside the gold ring. Then walk right, through the open door.',
      'Walk right until your shadow bumps into the tall grey wall on the screen. Then press F: you step up out of the screen and land on the other side. Walk on to the gold flag.',
      'Walk right to the bright, glowing edge of the screen, and hold SPACE until your shadow peels right off the screen.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.left = 0;
    if (this.lockIndex === 1 && !this.doorOpen) {
      this.coneAngle = 0;
      this.fitHold = 0;
    }
    if (this.lockIndex === 2) this.hop = null;
    if (this.lockIndex === 3) {
      this.holdT = 0;
      this.peel = 0;
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'shadowRound', kind: 'max', get: () => this.round, set: (v) => {
        const n = Math.min(ROUNDS.length - 1, Number(v));
        if (n > this.round) {
          this.round = n;
          this.left = 0;
          this.wasRinging = false;
        }
      } },
      { key: 'cone', kind: 'any', get: () => Math.round(this.coneAngle * 100) / 100, set: (v) => (this.coneAngle = Number(v)) },
      {
        key: 'door',
        kind: 'max',
        get: () => (this.doorOpen ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0) this.openDoor(true);
        },
      },
    ];
  }

  teamPart(): string | null {
    const lead = this.team.rank === 0;
    if (this.lockIndex === 0)
      return this.round === 0
        ? 'Any of you: make your shadow tall enough to ring the bell.'
        : (this.round === 1) === lead
          ? 'Hold the bell with your tall shadow: the gate stays up only while you do.'
          : 'Shrink toward the screen and slip under the gate while your friend holds the bell.';
    if (this.lockIndex === 1)
      return lead
        ? 'At the stand by the lamp, turn the cone (Q / E) until its shadow is a circle in the round door.'
        : 'Watch the round door on the screen and shout “STOP!” when the cone’s shadow is round. Then walk through.';
    if (this.lockIndex === 2) return 'Walk up to the tall wall and press F to hop your shadow over it, then reach the gold flag.';
    return null;
  }

  // ───────────── the view from 3D: the screen seen from the side ─────────────

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    // Side view: z runs left → right (screen at the left, lamp at the right), y up. A little
    // taller than true, so the shapes are easy to see.
    const z0 = S - 1.9;
    const z1 = LAMP.z + 0.9;
    const sz = (w - 20) / (z1 - z0);
    const sy = Math.min(sz * 1.7, (h - 44) / SCREEN_H);
    const X = (z: number) => 10 + (z - z0) * sz;
    const floorY = h - 12;
    const Y = (y: number) => floorY - y * sy;
    const label = (text: string, x: number, y: number, col: string) => {
      c.fillStyle = col;
      c.fillText(text, Math.max(2, Math.min(w - c.measureText(text).width - 2, x)), y);
    };
    c.font = 'bold 10px "JetBrains Mono", monospace';
    c.lineCap = 'round';
    // Floor
    c.strokeStyle = 'rgba(203,213,225,0.35)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(4, floorY);
    c.lineTo(w - 4, floorY);
    c.stroke();
    // The lamp
    const lx = X(LAMP.z);
    const ly = Y(LAMP.y);
    const glow = c.createRadialGradient(lx, ly, 1, lx, ly, 15);
    glow.addColorStop(0, 'rgba(255,214,140,0.95)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(lx, ly, 15, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c08a2e';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(lx, ly + 3);
    c.lineTo(lx, floorY);
    c.stroke();
    label('LAMP', lx - 12, ly - 13, '#fde68a');
    // The screen, edge-on: just a line
    const sx = X(S);
    c.strokeStyle = '#f5e6c8';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(sx, floorY);
    c.lineTo(sx, Y(SCREEN_H));
    c.stroke();
    label('SCREEN (EDGE-ON)', sx - 8, Y(SCREEN_H) - 6, '#f5e6c8');
    const rayTo = (z: number, y: number, col: string) => {
      const k = (LAMP.z - S) / Math.max(0.3, LAMP.z - z);
      c.strokeStyle = col;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(lx, ly);
      c.lineTo(sx, Y(LAMP.y + (y - LAMP.y) * k));
      c.stroke();
    };
    const segment = (y0: number, y1: number, col: string, x = sx) => {
      c.strokeStyle = col;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x, Y(y0));
      c.lineTo(x, Y(y1));
      c.stroke();
    };

    // Lock I: the bell's height, and how low the gate hangs
    if (this.lockIndex === 0) {
      const b = BELLS[ROUNDS[this.round].bell];
      segment(b.y, b.y + 0.5, '#fbbf24');
      label('BELL', sx + 7, Y(b.y + 0.3), '#fbbf24');
      segment(this.shownGap, SCREEN_H, 'rgba(87,83,78,0.9)', sx - 7);
      const top = shadowTop(this.pos.z);
      label(`×${shadowK(this.pos.z).toFixed(2)}`, sx + 7, Y(top), '#e2e8f0');
    }

    // Lock II: the cone on its stand, the rays past it, and its shadow on the door
    if (this.lockIndex <= 1) {
      const cz = STAND.z;
      const axZ = -Math.sin(this.coneAngle); // how much the cone's point aims along z
      const axX = Math.cos(this.coneAngle);
      const tipZ = cz + axZ * (SMALL_H / 2);
      const baseZ = cz - axZ * (SMALL_H / 2);
      c.strokeStyle = '#8b5a2b';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(X(cz), Y(1.62));
      c.lineTo(X(cz), floorY);
      c.stroke();
      if (this.lockIndex === 1) {
        rayTo(cz, CONE_Y + SMALL_R, 'rgba(253,230,138,0.5)');
        rayTo(cz, CONE_Y - SMALL_R, 'rgba(253,230,138,0.5)');
      }
      // Side-on its round base faces you (a circle); pointing at the lamp it shows its triangle
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.ellipse(X(baseZ), Y(CONE_Y), Math.max(1.5, Math.abs(axX) * SMALL_R * sz), SMALL_R * sy, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(X(tipZ), Y(CONE_Y));
      c.lineTo(X(baseZ), Y(CONE_Y + SMALL_R));
      c.lineTo(X(baseZ), Y(CONE_Y - SMALL_R));
      c.closePath();
      c.fill();
      if (this.lockIndex === 1) {
        label('CONE', X(cz) + 6, Y(1.0), '#fca5a5');
        const kc = (LAMP.z - S) / (LAMP.z - cz);
        segment(DOOR_Y - SMALL_R * kc, DOOR_Y + SMALL_R * kc, '#3b2414');
        label(this.doorOpen ? 'DOOR: OPEN!' : 'ROUND DOOR', sx + 7, Y(DOOR_Y + SMALL_R * kc) - 3, this.doorOpen ? '#86efac' : '#fde68a');
      }
    }

    // You, and your shadow on the screen (or lifting off it)
    const k = shadowK(this.pos.z);
    const peel = smooth(clamp01(this.peel));
    const youX = X(this.pos.z);
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(youX, Y(this.pos.y));
    c.lineTo(youX, Y(this.pos.y + 1.45));
    c.stroke();
    c.beginPath();
    c.arc(youX, Y(this.pos.y + 1.68), 3.4, 0, Math.PI * 2);
    c.fillStyle = '#e2e8f0';
    c.fill();
    label('YOU', youX - 9, Y(this.pos.y + 1.68) - 7, '#e2e8f0');
    rayTo(this.pos.z, this.pos.y + 1.85, 'rgba(253,230,138,0.3)');
    const off = this.hopLift > 0.02 || peel > 0;
    const shY0 = lerp(GROUND_Y + this.pos.y * 0.25 * k, this.pos.y, peel);
    const shY1 = lerp(GROUND_Y + this.pos.y * 0.25 * k + 1.85 * k, this.pos.y + 1.85, peel);
    const shX = X(lerp(S + 0.05 + this.hopLift * LIFT_Z, this.pos.z, peel));
    segment(shY0, shY1, off ? '#a78bfa' : '#120a05', shX);
    if (!off) {
      c.strokeStyle = 'rgba(251,191,36,0.9)';
      c.lineWidth = 1;
      c.strokeRect(sx - 4, Y(shY1) - 1, 8, Y(shY0) - Y(shY1) + 2);
    }
    label(off ? (peel > 0 ? 'STEPPING OUT!' : 'UP, OUT OF THE SCREEN!') : 'YOUR SHADOW', shX + 7, Y((shY0 + shY1) / 2) + 4, off ? '#c4b5fd' : '#fbbf24');
    void t;
    const captions = [
      'One straight ray from the lamp, past your head, to the screen. Step toward the lamp and the ray tips up: your shadow grows.',
      'Rays from the lamp pass the cone and land on the screen. Point the cone at the lamp, and its shadow comes out round.',
      'Your shadow is only a line on the screen. “Up” for it is out of the screen, into the room: that is how you hop.',
      'Step right off the line, into the room. Depth is the third direction.',
    ];
    return { title: 'THE VIEW FROM 3D', tag: 'THE SCREEN FROM THE SIDE', caption: captions[Math.min(captions.length - 1, this.lockIndex)] };
  }
}

/** Shape UVs are in shape units: stretch them to 0..1 over a box. */
function remapUV(geo: THREE.BufferGeometry, x0: number, y0: number, x1: number, y1: number): void {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - x0) / (x1 - x0), (pos.getY(i) - y0) / (y1 - y0));
  uv.needsUpdate = true;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function screenTexture(): THREE.CanvasTexture {
  return canvasTex(2048, 600, (g) => {
    const W = 2048;
    const H = 600;
    const lx = ((LAMP.x + SCREEN_W / 2) / SCREEN_W) * W;
    const ly = (1 - LAMP.y / SCREEN_H) * H;
    const rg = g.createRadialGradient(lx, ly, 30, lx, ly, W * 0.62);
    rg.addColorStop(0, '#fffdf6');
    rg.addColorStop(0.35, '#fdf1d8');
    rg.addColorStop(0.75, '#efd5a6');
    rg.addColorStop(1, '#d9b47e');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
    // The weave of the cloth
    g.fillStyle = 'rgba(120, 80, 40, 0.05)';
    for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1);
    // A painted border along the top: a red band and gold triangles
    g.fillStyle = '#9f1239';
    g.fillRect(0, 0, W, 22);
    g.fillStyle = '#f59e0b';
    for (let x = 0; x < W; x += 44) {
      g.beginPath();
      g.moveTo(x, 22);
      g.lineTo(x + 22, 46);
      g.lineTo(x + 44, 22);
      g.fill();
    }
  });
}

function stripeTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 64, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#b91c1c' : '#eab308';
      g.fillRect(i * 16, 0, 16, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  return t;
}

function weaveTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = '#8a6a3e';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 8) {
      g.fillStyle = (i / 8) % 2 ? 'rgba(60,40,20,0.35)' : 'rgba(230,200,140,0.18)';
      g.fillRect(0, i, 128, 4);
      g.fillStyle = 'rgba(60,40,20,0.18)';
      g.fillRect(i, 0, 3, 128);
    }
    g.fillStyle = '#9f1239';
    g.fillRect(0, 0, 128, 6);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 4);
  return t;
}

function brickTexture(base: string, line: string, cols: number, rows: number): THREE.CanvasTexture {
  return canvasTex(128, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 512);
    g.strokeStyle = line;
    g.lineWidth = 3;
    const bh = 512 / rows;
    const bw = 128 / cols;
    for (let r = 0; r < rows; r++) {
      g.beginPath();
      g.moveTo(0, r * bh);
      g.lineTo(128, r * bh);
      g.stroke();
      for (let k = 0; k <= cols; k++) {
        const x = k * bw + (r % 2 ? bw / 2 : 0);
        g.beginPath();
        g.moveTo(x, r * bh);
        g.lineTo(x, (r + 1) * bh);
        g.stroke();
      }
    }
  });
}

function edgeTexture(): THREE.CanvasTexture {
  return canvasTex(128, 16, (g) => {
    const lg = g.createLinearGradient(0, 0, 128, 0);
    lg.addColorStop(0, 'rgba(255,220,120,0)');
    lg.addColorStop(0.55, 'rgba(255,220,120,0.55)');
    lg.addColorStop(1, 'rgba(255,250,220,1)');
    g.fillStyle = lg;
    g.fillRect(0, 0, 128, 16);
  });
}

function glowTexture(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const rg = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,240,200,1)');
    rg.addColorStop(0.3, 'rgba(255,190,110,0.6)');
    rg.addColorStop(1, 'rgba(255,160,80,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
  });
}

/** A label that stays readable in front of the bright screen (solid, not see-through). */
function plate(text: string, color = '#fde68a', width = 2.4, sub?: string): THREE.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = sub ? 168 : 116;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#1c120b';
  g.beginPath();
  g.roundRect(6, 6, 500, cv.height - 12, 26);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 50px "Space Grotesk", sans-serif';
  g.fillText(text, 256, sub ? 58 : cv.height / 2, 476);
  if (sub) {
    g.fillStyle = '#f5e6c8';
    g.font = '32px "Space Grotesk", sans-serif';
    g.fillText(sub, 256, 120, 476);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const sp = new THREE.Sprite(m);
  sp.scale.set(width, (width * cv.height) / 512, 1);
  sp.renderOrder = 20;
  // Fade out when the camera comes close (so a sign never fills the screen)
  const cam = new THREE.Vector3();
  const here = new THREE.Vector3();
  sp.onBeforeRender = (_r, _s, camera) => {
    camera.getWorldPosition(cam);
    sp.getWorldPosition(here);
    m.opacity = Math.max(0, Math.min(1, (cam.distanceTo(here) - width * 1.2) / (width * 1.0)));
  };
  return sp;
}
