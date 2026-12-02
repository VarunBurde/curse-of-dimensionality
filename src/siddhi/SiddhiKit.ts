import * as THREE from 'three';
import type { InputState } from '../core/types';
import { AbilityId, hopSeconds } from '../overworld/OverworldRules';
import { BoonId, cooldown } from '../overworld/Villagers';
import { addOutline, glowSprite, toon } from '../overworld/IslandArt';
import type { AudioHooks, FoldStop, PowerKeys, SiddhiBody, SiddhiWorld } from './SiddhiWorld';

/** The second self's look. Injected: the hero's model lives with the world's art, not in the kit. */
export type TwinMaker = () => { root: THREE.Group; body: THREE.Group };

/**
 * The hero's body and the siddhis, usable in any world that implements SiddhiWorld.
 * The kit owns the body; the world owns the ground, the walls and the things powers act on.
 */
export class SiddhiKit {
  readonly body: SiddhiBody = {
    pos: new THREE.Vector2(),
    vel: new THREE.Vector2(),
    facing: new THREE.Vector2(0, -1),
    knock: new THREE.Vector2(),
    size: 'normal',
    hopT: -1,
    dashT: -1,
    diveT: -1,
    flyT: 0,
    sitting: false,
    bushForm: false,
    wardT: 0,
    videhaT: 0,
    dreamT: 0,
    farsight: false,
    dusk: false,
    echoT: -1,
    pulseT: -1,
    rainbowT: -1,
    twinPos: null,
    trail: [],
    walkPhase: 0,
    runT: 0,
    idle: true,
  };
  abilities = new Set<AbilityId>();
  boons = new Set<BoonId>();
  /** Page Fold: the tag of the last stop folded to (-1 = the first stop). Phowa leaves through it. */
  lastFoldTag = -1;
  /** This frame's walking speed (hop and dive launch at least this fast). */
  private speed = 0;
  private foldSpot = 0;
  private trailT = 0;
  private dashCooldown = 0;
  private diveCooldown = 0;
  private swapCooldown = 0;
  private flyCooldown = 0;
  private tayyCooldown = 0;
  private wardCooldown = 0;
  private maunaCooldown = 0;
  private videhaCooldown = 0;
  private dreamCooldown = 0;
  private pulseCooldown = 0;
  private fireCooldown = 0;
  private wishCooldown = 0;
  private allyCooldown = 0;
  private stillT = 0;
  private healT = 0;
  private rizqT = 0;
  private barakaT = 0;
  private move = new THREE.Vector2();
  /** A world may steer the hero (e.g. click-to-walk): a unit direction, used only while no walk key is held. */
  readonly steer = new THREE.Vector2();
  private next = new THREE.Vector2();
  private aim = new THREE.Vector2();
  private tmp = new THREE.Vector2();

  constructor(
    private root: THREE.Object3D,
    private audio: AudioHooks,
    private toast: (msg: string, s?: number) => void,
    private world: SiddhiWorld,
    private makeTwin: TwinMaker
  ) {
    const ring = (inner: number, segs: number, color: number) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(inner, 1, segs),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    this.pulseRing = ring(0.9, 48, 0xfff2b0);
    this.echoRing = ring(0.95, 64, 0x67f5d8);
    this.blinkFlash = glowSprite(0xc070ff, 3, 0);
    this.wardGlow = glowSprite(0xffe08a, 4.2, 0);
    this.rainbowGlow = glowSprite(0xffffff, 6, 0);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), toon(0x4caf45));
    leaves.scale.y = 0.8;
    leaves.position.y = 0.45;
    addOutline(leaves, 0.035);
    this.bush.add(leaves);
    this.bush.visible = false;
    root.add(this.pulseRing, this.echoRing, this.blinkFlash, this.wardGlow, this.rainbowGlow, this.bush);
  }

  // ───────────── Look: the rings, flashes and bodies the powers show ─────────────

  private pulseRing: THREE.Mesh;
  private echoRing: THREE.Mesh;
  private blinkFlash: THREE.Sprite;
  private blinkT = -1;
  private wardGlow: THREE.Sprite;
  private rainbowGlow: THREE.Sprite;
  private bush = new THREE.Group();
  /** The second self's model, or null when there is none. */
  twin: ReturnType<TwinMaker> | null = null;

  /** Draw the powers' effects. Call once a frame, after the hero's own look is set. */
  animate(dt: number, elapsed: number): void {
    const b = this.body;
    this.wardGlow.position.set(b.pos.x, 1, b.pos.y);
    this.wardGlow.material.opacity = Math.min(0.75, b.wardT) * (0.8 + Math.sin(elapsed * 9) * 0.2);
    this.bush.visible = b.bushForm;
    this.bush.position.set(b.pos.x, 0, b.pos.y);
    if (b.rainbowT >= 0) {
      // the rainbow body: the hero fades into a light that cycles through every colour
      b.rainbowT += dt;
      this.rainbowGlow.position.set(b.pos.x, 1.4, b.pos.y);
      this.rainbowGlow.material.color.setHSL((elapsed * 0.3) % 1, 0.9, 0.65);
      this.rainbowGlow.material.opacity = Math.min(1, b.rainbowT * 0.5);
      this.rainbowGlow.scale.setScalar(3 + b.rainbowT * 1.5);
    }
    if (this.twin) this.twin.body.position.y = Math.sin(elapsed * 2.4) * 0.03;
    this.pulseRing.visible = b.pulseT >= 0;
    if (b.pulseT >= 0) {
      b.pulseT += dt;
      const t = b.pulseT / 0.4;
      this.pulseRing.position.set(b.pos.x, 0.2, b.pos.y);
      this.pulseRing.scale.setScalar(0.3 + t * this.pulseReach());
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      if (t >= 1) b.pulseT = -1;
    }
    if (b.echoT >= 0) {
      b.echoT += dt;
      const t = b.echoT / 1.1;
      this.echoRing.position.set(b.pos.x, 0.15, b.pos.y);
      this.echoRing.scale.setScalar(0.5 + t * 10);
      (this.echoRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - t));
      if (t >= 1) b.echoT = -1;
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      this.blinkFlash.material.opacity = Math.max(0, 1 - this.blinkT * 3);
      if (this.blinkT > 0.4) this.blinkT = -1;
    }
  }

  /** A flash of light at `at` (a teleport leaving, a ray landing). `at` may be a scratch vector. */
  private flash(at: THREE.Vector2): void {
    this.blinkFlash.position.set(at.x, 1, at.y);
    this.blinkT = 0;
  }

  /** The second self now stands at `at`, or is gone (null). */
  private setTwin(at: THREE.Vector2 | null): void {
    if (!at) {
      if (!this.twin) return;
      this.root.remove(this.twin.root);
      this.disposeTree(this.twin.root);
      this.twin = null;
      return;
    }
    if (!this.twin) {
      this.twin = this.makeTwin();
      this.twin.root.rotation.y = Math.atan2(this.body.facing.x, this.body.facing.y);
      this.root.add(this.twin.root);
    }
    this.twin.root.position.set(at.x, 0, at.y);
  }

  private disposeTree(o: THREE.Object3D): void {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }

  update(dt: number, input: InputState): void {
    const b = this.body;
    const k = input.keys;
    const move = this.move.set(
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0)
    );
    if (move.lengthSq() === 0) move.copy(this.steer);
    const speed = (this.speed =
      (b.size === 'tiny' ? 3.6 : b.size === 'giant' ? 5.2 : 5.6) *
      (this.abilities.has('anurmi') ? 1.3 : 1) *
      (this.boons.has('lunggom') && b.runT > 3 ? 1.5 : 1) *
      this.world.groundSpeed(b.pos));
    if (move.lengthSq() > 0) {
      b.sitting = false; // walking stands you up
      b.runT += dt;
    } else b.runT = 0;
    if (b.bushForm || b.sitting) move.set(0, 0); // a bush stays planted; a sitter stays sitting
    b.idle = move.lengthSq() === 0;
    if (!b.idle) {
      move.normalize();
      b.facing.lerp(move, Math.min(1, dt * 14)).normalize();
    }
    const target = move.multiplyScalar(speed);
    if (b.dashT >= 0) {
      b.dashT += dt;
      b.vel.copy(b.facing).multiplyScalar(18);
      if (b.dashT > (this.boons.has('ksut') ? 0.33 : 0.22)) b.dashT = -1;
    } else b.vel.lerp(target, Math.min(1, dt * (b.hopT >= 0 ? 2 : 12)));
    if (b.hopT >= 0) {
      b.hopT += dt;
      if (b.hopT > this.hopLength()) {
        b.hopT = -1;
        this.audio.playPulse(180, 0.06, 'triangle');
      }
    }
    b.knock.multiplyScalar(Math.max(0, 1 - dt * 6));
    this.resolveMove(this.next.copy(b.pos).addScaledVector(b.vel, dt).addScaledVector(b.knock, dt));
    b.walkPhase += b.vel.length() * dt * 2.2;
  }

  /** The siddhis and the boon keys. Call once a frame, after `update`. */
  usePowers(dt: number, keys: PowerKeys): void {
    const b = this.body;
    if (keys.pressed('pulse') && this.pulseCooldown <= 0) {
      b.pulseT = 0;
      this.pulseCooldown = 0.7;
      this.audio.playPulse(432, 0.16, 'sine');
      this.world.pulse(b.pos, this.pulseReach());
    }
    this.pulseCooldown -= dt;
    if (keys.pressed('echo') && b.echoT < 0) {
      b.echoT = 0;
      this.audio.playPulse(1240, 0.1, 'sine');
      this.world.echo(b.pos, 10);
    }
    this.useMovementPowers(dt, keys);
    this.useStatePowers(dt, keys);
    this.useFoePowers(dt, keys);
  }

  /** How far the pulse (and the warm ring of tummo) reaches. */
  private pulseReach(): number {
    return this.boons.has('hastibala') ? 5.8 : 3.4;
  }

  /** Fire, wishes and doubts-turned-friends. */
  private useFoePowers(dt: number, keys: PowerKeys): void {
    const b = this.body;
    if (keys.pressed('tummo')) {
      b.pulseT = 0; // the fire shows as a warm ring
      this.audio.playPulse(150, 0.14, 'sawtooth');
      this.world.tummo(b.pos);
    }
    this.wishCooldown -= dt;
    this.allyCooldown -= dt;
    this.fireCooldown -= dt;
    if (keys.boonPressed('prakamya') && this.wishCooldown <= 0) {
      this.wishCooldown = cooldown(30, this.boons);
      for (let i = 0; i < 3; i++) this.world.dropPetal(b.pos.x + Math.cos(i * 2.1) * 1.2, b.pos.y + Math.sin(i * 2.1) * 1.2);
      this.audio.playLockChime(2);
      this.toast('You wish… and three petals drift down.', 2);
    }
    if (keys.boonPressed('vasita') && this.allyCooldown <= 0) {
      if (this.world.befriendNearest(b.pos, 8)) {
        this.allyCooldown = cooldown(20, this.boons);
        this.audio.playPulse(660, 0.1, 'sine');
        this.toast('The doubt turns gold. It’s on your side now!', 2);
      } else this.toast('No doubt close enough to ask.', 1.6);
    }
    // Tejoleśyā: a ray of fire melts the first doubt ahead, up to 14 steps away
    if (keys.boonPressed('tejolesya') && this.fireCooldown <= 0) {
      this.fireCooldown = cooldown(3, this.boons);
      const hit = this.world.fireRay(b.pos, b.facing, 14);
      this.audio.playPulse(220, 0.12, 'sawtooth');
      if (hit) this.flash(hit);
      else this.toast('The ray of fire finds nothing ahead.', 1.4);
    }
  }

  private useMovementPowers(dt: number, keys: PowerKeys): void {
    const b = this.body;
    if (keys.pressed('hop') && b.hopT < 0) {
      b.hopT = 0;
      b.vel.copy(b.facing).multiplyScalar(Math.max(this.speed, 6.5));
      this.audio.playPulse(520, 0.08, 'sine');
    }
    if (keys.hit('KeyZ') && keys.pressed('size')) this.setSize(b.size === 'tiny' ? 'normal' : 'tiny');
    if (keys.hit('KeyX') && keys.pressed('size')) this.setSize(b.size === 'giant' ? 'normal' : 'giant');
    if (keys.pressed('blink')) this.blink();
    if (keys.pressed('twin')) this.toggleTwin();
    this.dashCooldown -= dt;
    if (keys.pressed('dash') && this.dashCooldown <= 0 && b.hopT < 0) {
      b.dashT = 0;
      this.dashCooldown = cooldown(0.9, this.boons);
      this.audio.playPulse(990, 0.07, 'triangle');
    }
    if (keys.pressed('fold')) this.pageFold();
    this.trailT += dt;
    if (this.trailT > 0.25) {
      this.trailT = 0;
      const p = b.trail.length >= 16 ? b.trail.shift()! : new THREE.Vector2();
      b.trail.push(p.copy(b.pos));
    }
    if (keys.pressed('rewind')) this.rewind();
    this.diveCooldown -= dt;
    if (keys.pressed('bilocate')) this.bilocate();
    if (keys.pressed('dive') && this.diveCooldown <= 0 && b.hopT < 0) {
      b.diveT = 0;
      this.diveCooldown = cooldown(1.6, this.boons);
      b.vel.copy(b.facing).multiplyScalar(Math.max(this.speed, 6));
      this.audio.playPulse(98, 0.12, 'triangle');
    }
    if (b.diveT >= 0) {
      b.diveT += dt;
      if (b.diveT > 1.0) b.diveT = -1;
    }
    this.swapCooldown -= dt;
    this.flyCooldown -= dt;
    this.tayyCooldown -= dt;
    if (b.flyT > 0) {
      b.flyT -= dt;
      // never come down onto water you can't stand on
      if (b.flyT <= 0 && this.world.isWater(b.pos.x, b.pos.y) && !this.abilities.has('lightness')) b.flyT = 0.2;
    }
    if (keys.boonPressed('parakaya') && this.swapCooldown <= 0) {
      const here = this.tmp.copy(b.pos);
      const was = this.world.swapNearest(here, 15);
      if (was) {
        b.pos.copy(was);
        this.swapCooldown = cooldown(5, this.boons);
        this.flash(here);
        this.world.grace(1);
        this.world.snapCamera();
        this.audio.playPulse(392, 0.1, 'triangle');
      } else this.toast('No doubt near enough to slip into.', 1.6);
    }
    if (keys.boonPressed('phowa')) this.world.travel(this.lastFoldTag);
    if (keys.boonPressed('flight') && this.flyCooldown <= 0) {
      b.flyT = 3;
      this.flyCooldown = cooldown(6, this.boons);
      this.audio.playPulse(784, 0.1, 'sine');
    }
    if (keys.boonPressed('tayy') && this.tayyCooldown <= 0) {
      this.tayyCooldown = cooldown(10, this.boons);
      this.flash(b.pos);
      b.pos.copy(this.world.tayyTarget());
      b.vel.set(0, 0);
      b.trail.length = 0;
      this.world.snapCamera();
      this.audio.playPulse(440, 0.1, 'triangle');
      this.toast('The earth folded under your feet.', 1.8);
    }
  }

  /** Sight, time, stillness and the slow gifts. */
  private useStatePowers(dt: number, keys: PowerKeys): void {
    const b = this.body;
    const w = this.world;
    this.wardCooldown -= dt;
    b.wardT = Math.max(0, b.wardT - dt);
    if (keys.pressed('ward') && this.wardCooldown <= 0) {
      b.wardT = 4;
      this.wardCooldown = cooldown(9, this.boons);
      this.audio.playPulse(136.1, 0.2, 'sine'); // Om, the "earth year" tone
      this.toast('OMMMM… the doubts can’t touch you for a moment.', 2);
    }
    if (keys.pressed('farsight')) {
      b.farsight = !b.farsight;
      this.audio.playPulse(b.farsight ? 660 : 440, 0.08, 'sine');
    }
    this.maunaCooldown -= dt;
    if (keys.pressed('mauna') && this.maunaCooldown <= 0) {
      this.maunaCooldown = cooldown(10, this.boons);
      const n = w.mauna(b.pos, 12);
      this.audio.playPulse(66, 0.05, 'sine');
      this.toast(n ? '…………  (the doubts hang still)' : '…………', 2);
    }
    if (keys.pressed('kamarupa')) {
      b.bushForm = !b.bushForm;
      this.audio.playPulse(b.bushForm ? 280 : 420, 0.08, 'triangle');
      if (b.bushForm) this.toast('You are a bush. (L to be Ajita again)', 2);
    }
    if (keys.pressed('recall')) {
      const found = w.recallTarget(b.pos);
      if (!found) this.toast('You remember everything there is to find here.', 2.2);
      else {
        w.pointTo(found);
        this.audio.playPulse(523, 0.08, 'sine');
      }
    }
    // Samādhi: sit and breathe, and the hearts come back one breath at a time
    if (keys.pressed('samadhi')) {
      b.sitting = !b.sitting;
      this.stillT = 0;
      this.audio.playPulse(b.sitting ? 132 : 264, 0.1, 'sine');
      if (b.sitting) this.toast(w.hurt() ? 'You sit, and breathe…' : 'You sit, and breathe. Your heart is already full.', 2);
    }
    if (b.sitting) {
      this.stillT += dt;
      if (this.stillT > 1.5) {
        this.stillT = 0;
        if (w.hurt()) {
          w.heal();
          this.audio.playPulse(528, 0.08, 'sine');
          this.toast('+1 ♥  (breathe…)', 1.4);
        }
      }
    } else this.stillT = 0;
    this.videhaCooldown -= dt;
    this.dreamCooldown -= dt;
    b.videhaT = Math.max(0, b.videhaT - dt);
    b.dreamT = Math.max(0, b.dreamT - dt);
    if (keys.boonPressed('videha') && this.videhaCooldown <= 0) {
      b.videhaT = 8;
      this.videhaCooldown = cooldown(16, this.boons);
      this.toast('You let go of your body. The doubts can’t find you.', 2);
    }
    // slow healing gifts
    const hurt = w.hurt();
    this.healT = hurt && this.boons.has('ausadhi') ? this.healT + dt : 0;
    if (this.healT > 30) {
      this.healT = 0;
      w.heal();
      this.toast('+1 ♥ (sarvauṣadhi)', 1.4);
    }
    this.rizqT = hurt && this.boons.has('rizq') ? this.rizqT + dt : 0;
    if (this.rizqT > 12) {
      this.rizqT = 0;
      w.dropPetal(b.pos.x + 1.2, b.pos.y + 0.6);
      w.dropPetal(b.pos.x - 1.1, b.pos.y + 0.9);
    }
    this.barakaT = hurt && this.boons.has('baraka') && w.blessedAt(b.pos) ? this.barakaT + dt : 0;
    if (this.barakaT > 4) {
      this.barakaT = 0;
      w.heal();
      this.toast('+1 ♥ (baraka)', 1.4);
    }
    if (keys.boonPressed('dream') && this.dreamCooldown <= 0) {
      b.dreamT = 8;
      this.dreamCooldown = cooldown(16, this.boons);
      this.toast('Dreaming awake… everything slows.', 2);
    }
    if (keys.pressed('timefold')) {
      b.dusk = !b.dusk;
      this.audio.playPulse(b.dusk ? 196 : 392, 0.12, 'sine');
      this.toast(b.dusk ? 'DUSK · the bridge of light appears' : 'DAWN', 2);
    }
  }

  private setSize(s: 'normal' | 'tiny' | 'giant'): void {
    this.body.size = s;
    this.audio.playPulse(s === 'tiny' ? 880 : s === 'giant' ? 110 : 330, 0.1, 'sine');
    // Growing next to a wall? Make room (giant pushes you out of walls via the normal move).
    this.resolveMove(this.tmp.copy(this.body.pos));
  }

  /** Step ahead 3.6, then 3, then 2.4: the first spot you can stand on, through walls. */
  private blink(): void {
    const b = this.body;
    for (const dist of [3.6, 3, 2.4]) {
      const t = this.aim.copy(b.pos).addScaledVector(b.facing, dist);
      if (!this.world.walkable(t.x, t.y, b)) continue;
      this.flash(b.pos);
      b.pos.copy(t);
      this.resolveMove(this.tmp.copy(b.pos), true);
      this.audio.playPulse(740, 0.12, 'sawtooth');
      return;
    }
    this.audio.playErrorThud();
  }

  /** Back to the oldest place on your trail you can still stand. */
  private rewind(): void {
    const b = this.body;
    const back = b.trail.find((p) => this.world.walkable(p.x, p.y, b));
    if (!back) return;
    this.flash(b.pos);
    b.pos.copy(back);
    b.vel.set(0, 0);
    b.trail.length = 0;
    this.audio.playPulse(330, 0.1, 'sawtooth');
  }

  /** Page Fold: on to the next stop (with Bhuvana-jñāna, around every stop). */
  private pageFold(): void {
    const b = this.body;
    const everywhere = this.boons.has('bhuvana');
    const stops = this.world.foldStops(everywhere);
    let to: FoldStop;
    if (everywhere) {
      if (stops.length === 0) return;
      this.foldSpot = (this.foldSpot + 1) % stops.length;
      to = stops[this.foldSpot];
    } else {
      if (stops.length < 2) return;
      const found = stops.findIndex((s) => s.tag === this.lastFoldTag);
      // untagged stops can't be found by tag: count with foldSpot instead
      const untagged = found < 0 && stops[0].tag === undefined;
      const at = untagged ? this.foldSpot : found;
      to = stops[(at + 1) % stops.length];
      if (untagged) this.foldSpot = (at + 1) % stops.length;
      this.lastFoldTag = to.tag ?? this.lastFoldTag;
    }
    this.flash(b.pos);
    if (!everywhere && to.facing) {
      if (to.fresh) this.reset(to.pos, to.facing);
      else {
        b.pos.copy(to.pos);
        b.facing.copy(to.facing);
      }
    } else b.pos.copy(to.pos);
    b.vel.set(0, 0);
    b.trail.length = 0;
    this.world.snapCamera();
    this.audio.playPulse(587, 0.1, 'triangle');
    this.toast(everywhere ? `Folded to ${to.label} (${this.foldSpot + 1}/${stops.length})` : `Folded to ${to.label}`, 1.8);
  }

  private toggleTwin(): void {
    const b = this.body;
    if (b.twinPos) {
      b.twinPos = null;
      this.setTwin(null);
      this.audio.playPulse(300, 0.08, 'sine');
      return;
    }
    b.twinPos = b.pos.clone();
    if (this.boons.has('illusory')) {
      const ahead = this.aim.copy(b.pos).addScaledVector(b.facing, 6);
      if (this.world.walkable(ahead.x, ahead.y, b)) b.twinPos.copy(ahead);
    }
    this.setTwin(b.twinPos);
    this.audio.playPulse(600, 0.1, 'sine');
  }

  /** Bilocation: trade places with your second self. */
  private bilocate(): void {
    const b = this.body;
    if (!b.twinPos) {
      this.toast('Leave your second self somewhere first (C).', 2);
      return;
    }
    const here = this.tmp.copy(b.pos);
    b.pos.copy(b.twinPos);
    b.twinPos.copy(here);
    this.setTwin(b.twinPos);
    this.flash(here);
    b.trail.length = 0;
    this.world.snapCamera();
    this.audio.playPulse(784, 0.1, 'sine');
  }

  /** Move from pos towards next, respecting the world's walls, water and solid things. */
  resolveMove(next: THREE.Vector2, ignoreWalls = false): void {
    const b = this.body;
    const w = this.world;
    const underground = b.diveT >= 0 || b.flyT > 0; // under the ground or above it: nothing is in the way
    if (!underground) w.collide(b.pos, next, b, this.radius(), ignoreWalls);
    if (w.walkable(next.x, next.y, b)) {
      b.pos.copy(next);
      return;
    }
    // slide along water edges
    if (w.walkable(next.x, b.pos.y, b)) b.pos.x = next.x;
    else if (w.walkable(b.pos.x, next.y, b)) b.pos.y = next.y;
    if (w.isWater(next.x, next.y)) w.waterBlocked(next);
  }

  radius(): number {
    const s = this.body.size;
    return s === 'tiny' ? 0.18 : s === 'giant' ? 0.85 : 0.42;
  }

  hopLength(): number {
    return hopSeconds(this.abilities) * (this.boons.has('yufeng') ? 1.5 : 1);
  }

  /** Back on your feet at `at`: normal size, on the ground, nothing carrying you along. */
  reset(at: THREE.Vector2, facing: THREE.Vector2): void {
    const b = this.body;
    b.pos.copy(at);
    b.vel.set(0, 0);
    b.knock.set(0, 0);
    b.facing.copy(facing).normalize();
    b.size = 'normal';
    b.hopT = -1;
    b.bushForm = false;
    b.diveT = -1;
    b.sitting = false;
    b.flyT = 0;
  }

  dispose(): void {
    this.setTwin(null);
    for (const o of [this.pulseRing, this.echoRing, this.blinkFlash, this.wardGlow, this.rainbowGlow, this.bush]) {
      this.root.remove(o);
      this.disposeTree(o);
      // sprites share the art's glow texture, so only the material goes
      if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.dispose();
    }
  }
}
