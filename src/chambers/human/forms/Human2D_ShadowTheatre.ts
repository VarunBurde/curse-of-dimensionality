import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { HumanCharacter, loadHumanAssets } from '../../../entities/HumanCharacter';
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
 *  I    The ball's shadow: a ball, a cube and a cone pass through the screen one at a time. On the
 *       screen you only see the slice where each one cuts it (ball: a circle that grows and shrinks;
 *       cube: a square that stays the same; cone, point first: a dot that grows and then vanishes
 *       all at once). Stand on the matching picture tile and press SPACE.
 *  II   Turn it to fit the door: a small cone on a turntable by the lamp casts a big shadow on the
 *       round door. Q / E turn it: side-on it's a triangle, pointing at the lamp it's a circle. A
 *       circle fits, the door opens, and your shadow walks through.
 *  III  Step over the wall (Trivikrama's hop, F): your shadow lifts OUT of the screen (the direction
 *       the screen doesn't have) and lands beyond a wall it could never walk round.
 *  BREAKOUT  At the bright edge of the screen, hold SPACE: your shadow peels off the screen and
 *       steps into you, in 3D.
 *
 * The shadow is a real flattened copy of your body (same pose, every frame) laid on the screen.
 * Its x is your x; it grows as you walk back toward the lamp. Painted walls block your shadow,
 * so they stop you (they are walls along x across the whole room, too low to stop the camera).
 */

/** The screen: the vertical plane z = S, facing the room (+z). */
const S = -6;
const SCREEN_W = 22;
const SCREEN_H = 6.4;
/** The painted ground line your shadow stands on. */
const GROUND_Y = 0.45;
const LAMP = new THREE.Vector3(0, 2.0, 8.5);
const MAX_K = 2.1;
const SHADOW_COL = new THREE.Color(0x1c120b);
const LIFT_COL = new THREE.Color(0x8b7bd8);
const GOLD_COL = new THREE.Color(0xf5c451);
const HALL: [number, number, number, number] = [-10.6, 10.6, S + 0.9, 9.0];

// ---- I: the visitors ----
type Kind = 'ball' | 'cube' | 'cone';
const ORDER: Kind[] = ['ball', 'cube', 'cone'];
const NAME: Record<Kind, string> = { ball: 'BALL', cube: 'CUBE', cone: 'CONE' };
const TILES: { kind: Kind; x: number }[] = [
  { kind: 'cube', x: -8.3 },
  { kind: 'ball', x: -5.5 },
  { kind: 'cone', x: -2.8 },
];
const TILE_Z = -2.2;
const VISIT_X = -5.5;
const VISIT_Y = 4.3;
/** One pass: fade in behind the screen, glide through it, fade out, a little pause. */
const PASS_T = 8;
const PASS_Z = 1.6;
const BALL_R = 1.0;
const CUBE_A = 1.7;
const CONE_R = 1.0;
const CONE_H = 2.0;
const WRONG: Record<Kind, string> = {
  ball: 'NOT THE BALL · A BALL’S SLICE IS A CIRCLE THAT GROWS, THEN SHRINKS AGAIN · WATCH ONCE MORE',
  cube: 'NOT THE CUBE · A CUBE’S SLICE IS A SQUARE THAT STAYS THE SAME SIZE · WATCH ONCE MORE',
  cone: 'NOT THE CONE · A CONE COMES POINT FIRST: A DOT THAT GROWS, THEN VANISHES ALL AT ONCE · WATCH AGAIN',
};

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

/** How much bigger your shadow is than you, standing at z (bigger nearer the lamp). */
function shadowK(z: number): number {
  return THREE.MathUtils.clamp((LAMP.z - S) / Math.max(0.5, LAMP.z - z), 1, MAX_K);
}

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
  private visitorsDone = 0;
  private passT = 0;
  private visitors = {} as Record<Kind, THREE.Group>;
  private visitorMats = {} as Record<Kind, THREE.Material[]>;
  private sliceCircle = new THREE.Group();
  private sliceSquare = new THREE.Group();
  private sliceNow: { shape: 'circle' | 'square'; size: number } | null = null;
  private tileRings: Record<Kind, THREE.MeshBasicMaterial> = {} as Record<Kind, THREE.MeshBasicMaterial>;
  private tileToys: THREE.Object3D[] = [];
  private tileLabels: THREE.Sprite[] = [];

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
    return { pos: new THREE.Vector3(-6.2, 0, 1.6), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'wood';
    // A flatter camera, so the whole screen is in view
    this.camPitch = 0.2;
    this.camDist = 9;
    this.visitorsDone = 0;
    this.passT = 0;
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
    this.buildVisitors();
    this.buildTiles();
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

    // The three picture tiles (lock I)
    for (const t of TILES) {
      this.spots.push({
        pos: new THREE.Vector3(t.x, 0, TILE_Z),
        radius: 0.95,
        prompt: () => (this.lockIndex === 0 && this.visitorsDone < 3 ? `IT WAS THE ${NAME[t.kind]}!` : null),
        use: () => this.answer(t.kind),
      });
    }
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

  private buildVisitors(): void {
    // Glass, so you can watch the screen through them
    const glass = (color: number) =>
      new THREE.MeshStandardMaterial({ color, emissive: 0x1e40af, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.42, depthWrite: false });
    const make = (kind: Kind, geo: THREE.BufferGeometry, color: number) => {
      const g = new THREE.Group();
      const m = glass(color);
      const body = new THREE.Mesh(geo, m);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
      const lines = new THREE.Group();
      if (kind === 'ball') {
        // A few hoops round the ball, so you can see it's round
        for (let i = 0; i < 3; i++) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(BALL_R, 0.02, 6, 48), lineMat);
          hoop.rotation.set(i === 0 ? Math.PI / 2 : 0, i * (Math.PI / 3), 0);
          lines.add(hoop);
        }
      } else {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.95 }));
        lines.add(edges);
        lineMat.dispose();
      }
      if (kind === 'cone') {
        body.rotation.x = Math.PI / 2;
        lines.rotation.x = Math.PI / 2;
      }
      g.add(body, lines);
      g.visible = false;
      this.root.add(g);
      this.visitors[kind] = g;
      const mats: THREE.Material[] = [m];
      lines.traverse((o) => {
        const mm = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (mm && !mats.includes(mm)) mats.push(mm);
      });
      this.visitorMats[kind] = mats;
    };
    make('ball', new THREE.SphereGeometry(BALL_R, 32, 20), 0x60a5fa);
    make('cube', new THREE.BoxGeometry(CUBE_A, CUBE_A, CUBE_A), 0x60a5fa);
    make('cone', new THREE.ConeGeometry(CONE_R, CONE_H, 32), 0x60a5fa);

    // The slice on the screen: deep red with a gold rim (a circle or a square)
    const rim = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, fog: false });
    const fill = new THREE.MeshBasicMaterial({ color: 0x881337, side: THREE.DoubleSide, fog: false });
    const cr = new THREE.Mesh(new THREE.CircleGeometry(1, 64), rim);
    const cf = new THREE.Mesh(new THREE.CircleGeometry(1, 64), fill);
    cf.position.z = 0.004;
    cr.name = 'rim';
    cf.name = 'fill';
    this.sliceCircle.add(cr, cf);
    const sr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rim);
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fill);
    sf.position.z = 0.004;
    sr.name = 'rim';
    sf.name = 'fill';
    this.sliceSquare.add(sr, sf);
    for (const s of [this.sliceCircle, this.sliceSquare]) {
      s.position.set(VISIT_X, VISIT_Y, S + 0.08);
      s.visible = false;
      this.root.add(s);
    }
  }

  private buildTiles(): void {
    const toyMat: Record<Kind, THREE.Material> = { ball: mat(0xef4444), cube: mat(0x3b82f6), cone: mat(0xf59e0b) };
    for (const t of TILES) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 1.7), mat(0x5b3a22));
      tile.position.set(t.x, 0.03, TILE_Z);
      tile.receiveShadow = true;
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshStandardMaterial({ map: tileTexture(t.kind), roughness: 0.8 }));
      pic.rotation.x = -Math.PI / 2;
      pic.position.set(t.x, 0.065, TILE_Z);
      const ringMat = glowMat(0xfde68a, 0.55);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.1, 4, 1), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 4;
      ring.position.set(t.x, 0.07, TILE_Z);
      this.tileRings[t.kind] = ringMat;
      const toyGeo = t.kind === 'ball' ? new THREE.SphereGeometry(0.28, 20, 14) : t.kind === 'cube' ? new THREE.BoxGeometry(0.46, 0.46, 0.46) : new THREE.ConeGeometry(0.28, 0.6, 20);
      const toy = new THREE.Mesh(toyGeo, toyMat[t.kind]);
      toy.position.set(t.x, 0.7, TILE_Z);
      toy.castShadow = true;
      this.tileToys.push(toy);
      const label = plate(NAME[t.kind], '#fde68a', 2.1);
      label.position.set(t.x, 1.35, TILE_Z + 0.2);
      this.tileLabels.push(label);
      this.root.add(tile, pic, ring, toy, label);
    }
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
      this.passT = 0;
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(-3.6, 0, 0.6), 0);
    } else if (lock === 2) {
      this.ctx.grantPower('hop');
      this.setCheckpoint(new THREE.Vector3(2.6, 0, -3), 0);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(GOAL_X, 0, -3), 0);
    }
  }

  private answer(kind: Kind): void {
    if (this.lockIndex !== 0 || this.visitorsDone >= 3) return;
    const want = ORDER[this.visitorsDone];
    if (kind === want) {
      this.visitorsDone += 1;
      this.passT = -1.2;
      if (this.visitorsDone >= 3) {
        this.solve(0);
      } else {
        this.ctx.audio.playPulse(784, 0.2, 'triangle');
        this.ctx.notifyCenterToast(`✦ YES! IT WAS THE ${NAME[kind]} ✦ · ${this.visitorsDone} / 3 · WATCH FOR THE NEXT ONE`, 2.4);
      }
    } else {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(WRONG[kind], 3.2);
      // Show it again from the start
      this.passT = 0;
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
    this.updateVisitors(dt, t);
    this.updateCone(dt, input);
    this.updateShadow();
    this.updateFriends();
    this.animate(dt, t);

    let prompt: string | undefined;
    let metric = '';
    let strain = 0;
    let warp = 0;
    const spot = this.spotInReach();

    if (this.lockIndex === 0) {
      const passing = !!this.sliceNow;
      metric = `THINGS NAMED · ${'●'.repeat(this.visitorsDone)}${'○'.repeat(3 - this.visitorsDone)} · watch the SCREEN, not the room`;
      if (!spot) prompt = passing ? 'WATCH THE SCREEN! SOMETHING IS PASSING THROUGH IT…' : `WHAT WAS IT? STAND ON ITS PICTURE AND PRESS SPACE (${this.visitorsDone + 1} / 3)`;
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

  /** Lock I: the visitors glide through the screen; the screen shows only their slice. */
  private updateVisitors(dt: number, t: number): void {
    const active = this.lockIndex === 0 && this.visitorsDone < 3;
    this.sliceNow = null;
    for (const k of ORDER) this.visitors[k].visible = false;
    if (active) {
      this.passT += dt;
      if (this.passT >= PASS_T) this.passT -= PASS_T;
      const kind = ORDER[this.visitorsDone];
      const p = Math.max(0, this.passT);
      let z = S - PASS_Z;
      let a = 0;
      if (this.passT < 0) a = 0;
      else if (p < 0.6) a = p / 0.6;
      else if (p < 5.6) {
        z = lerp(S - PASS_Z, S + PASS_Z, (p - 0.6) / 5);
        a = 1;
      } else if (p < 6.4) {
        z = S + PASS_Z;
        a = 1 - (p - 5.6) / 0.8;
      }
      const g = this.visitors[kind];
      g.visible = a > 0.01;
      g.position.set(VISIT_X, VISIT_Y, z);
      g.rotation.y = kind === 'cone' ? 0 : t * 0.25;
      this.visitorMats[kind].forEach((m, i) => (m.opacity = (i === 0 ? 0.42 : 0.95) * a));
      if (a > 0.01) this.sliceNow = sliceAt(kind, z);
    }
    const sl = this.sliceNow;
    this.sliceCircle.visible = !!sl && sl.shape === 'circle';
    this.sliceSquare.visible = !!sl && sl.shape === 'square';
    if (sl) {
      const grp = sl.shape === 'circle' ? this.sliceCircle : this.sliceSquare;
      const rim = grp.getObjectByName('rim')!;
      const fill = grp.getObjectByName('fill')!;
      if (sl.shape === 'circle') {
        const rr = Math.max(0.02, sl.size);
        fill.scale.set(rr, rr, 1);
        rim.scale.set(rr + 0.07, rr + 0.07, 1);
      } else {
        fill.scale.set(sl.size, sl.size, 1);
        rim.scale.set(sl.size + 0.14, sl.size + 0.14, 1);
      }
    }
    // The picture tiles: done ones glow green
    for (const tl of TILES) {
      const done = ORDER.indexOf(tl.kind) < this.visitorsDone;
      const m = this.tileRings[tl.kind];
      m.color.setHex(done ? 0x4ade80 : 0xfde68a);
      m.opacity = this.lockIndex === 0 ? (done ? 0.95 : 0.4 + Math.sin(t * 3) * 0.15) : 0.25;
    }
    this.tileToys.forEach((toy, i) => {
      toy.rotation.y = t * 0.8 + i;
      toy.position.y = 0.7 + Math.sin(t * 2 + i) * 0.05;
    });
    for (const l of this.tileLabels) l.visible = this.lockIndex === 0;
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
    const sx = this.pos.x;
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
      g.position.set(f.x, GROUND_Y + Math.max(0, f.y) * 0.25 * k, S + 0.045);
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
      'Watch the SCREEN, not the room. A circle that grows and then shrinks is the BALL. A square that stays the same size is the CUBE. A dot that grows into a big circle and then vanishes all at once is the CONE (it comes point first). Then stand on that picture and press SPACE.',
      'Walk to the stand by the lamp (the beacon) and hold Q or E. Watch the cone’s shadow on the screen: stop when it is a round circle inside the gold ring. Then walk right, through the open door.',
      'Walk right until your shadow bumps into the tall grey wall on the screen. Then press F: you step up out of the screen and land on the other side. Walk on to the gold flag.',
      'Walk right to the bright, glowing edge of the screen, and hold SPACE until your shadow peels right off the screen.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.passT = 0;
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
      {
        key: 'visitors',
        kind: 'max',
        get: () => this.visitorsDone,
        set: (v) => {
          const n = Math.min(3, Number(v));
          if (n > this.visitorsDone) {
            this.visitorsDone = n;
            this.passT = -1.2;
          }
        },
      },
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
      return lead
        ? 'Watch the screen and name each thing passing through: stand on its picture and press SPACE.'
        : 'Watch the screen too: tell your friend which picture to stand on (anyone can answer).';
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

    // Lock I: the visitor crossing the line, and the slice where it touches
    if (this.lockIndex === 0 && this.visitorsDone < 3) {
      const kind = ORDER[this.visitorsDone];
      const g = this.visitors[kind];
      if (g.visible) {
        const vz = g.position.z;
        c.strokeStyle = 'rgba(125,211,252,0.95)';
        c.fillStyle = 'rgba(125,211,252,0.2)';
        c.lineWidth = 1.5;
        c.beginPath();
        if (kind === 'ball') c.ellipse(X(vz), Y(VISIT_Y), BALL_R * sz, BALL_R * sy, 0, 0, Math.PI * 2);
        else if (kind === 'cube') c.rect(X(vz - CUBE_A / 2), Y(VISIT_Y + CUBE_A / 2), CUBE_A * sz, CUBE_A * sy);
        else {
          c.moveTo(X(vz + CONE_H / 2), Y(VISIT_Y));
          c.lineTo(X(vz - CONE_H / 2), Y(VISIT_Y + CONE_R));
          c.lineTo(X(vz - CONE_H / 2), Y(VISIT_Y - CONE_R));
          c.closePath();
        }
        c.fill();
        c.stroke();
        label('A 3D THING', X(vz) + BALL_R * sz + 4, Y(VISIT_Y) + 4, '#7dd3fc');
      }
      const sl = this.sliceNow;
      if (sl) {
        const half = sl.shape === 'circle' ? sl.size : sl.size / 2;
        segment(VISIT_Y - half, VISIT_Y + half, '#f43f5e');
        label('SLICE', sx + 6, Y(VISIT_Y + half) - 2, '#fda4af');
      }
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
      'From the side, the screen is just a line. A ball crossing it only ever touches the line in one slice at a time.',
      'Rays from the lamp pass the cone and land on the screen. Point the cone at the lamp, and its shadow comes out round.',
      'Your shadow is only a line on the screen. “Up” for it is out of the screen, into the room: that is how you hop.',
      'Step right off the line, into the room. Depth is the third direction.',
    ];
    return { title: 'THE VIEW FROM 3D', tag: 'THE SCREEN FROM THE SIDE', caption: captions[Math.min(captions.length - 1, this.lockIndex)] };
  }
}

/** Where a visitor centred at zc cuts the screen (null: it doesn't touch it). */
function sliceAt(kind: Kind, zc: number): { shape: 'circle' | 'square'; size: number } | null {
  const d = S - zc;
  if (kind === 'ball') {
    const q = BALL_R * BALL_R - d * d;
    return q > 0 ? { shape: 'circle', size: Math.sqrt(q) } : null;
  }
  if (kind === 'cube') return Math.abs(d) < CUBE_A / 2 ? { shape: 'square', size: CUBE_A } : null;
  // The cone comes point first: its tip is at zc + H/2, its base at zc − H/2
  const tip = zc + CONE_H / 2;
  const base = zc - CONE_H / 2;
  if (S < base || S > tip) return null;
  return { shape: 'circle', size: CONE_R * ((tip - S) / CONE_H) };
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

function tileTexture(kind: Kind): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#f5e6c8';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#7c2d12';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 240, 240);
    g.lineWidth = 5;
    if (kind === 'ball') {
      const rg = g.createRadialGradient(108, 92, 8, 128, 112, 70);
      rg.addColorStop(0, '#fca5a5');
      rg.addColorStop(1, '#b91c1c');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(128, 112, 66, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'cube') {
      g.fillStyle = '#60a5fa';
      g.beginPath();
      g.moveTo(128, 40);
      g.lineTo(196, 76);
      g.lineTo(128, 112);
      g.lineTo(60, 76);
      g.closePath();
      g.fill();
      g.fillStyle = '#2563eb';
      g.beginPath();
      g.moveTo(60, 76);
      g.lineTo(128, 112);
      g.lineTo(128, 184);
      g.lineTo(60, 148);
      g.closePath();
      g.fill();
      g.fillStyle = '#1d4ed8';
      g.beginPath();
      g.moveTo(196, 76);
      g.lineTo(128, 112);
      g.lineTo(128, 184);
      g.lineTo(196, 148);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.moveTo(128, 36);
      g.lineTo(186, 168);
      g.lineTo(70, 168);
      g.closePath();
      g.fill();
      g.fillStyle = '#b45309';
      g.beginPath();
      g.ellipse(128, 168, 58, 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#3b1d0e';
    g.font = 'bold 44px "Space Grotesk", sans-serif';
    g.textAlign = 'center';
    g.fillText(NAME[kind], 128, 236);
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
