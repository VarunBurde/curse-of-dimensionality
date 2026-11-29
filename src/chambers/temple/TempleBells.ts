import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { isMyPart, myPartsLabel, partColourHex, partName, TeamInfo } from '../../core/TeamParts';
import { floatingLabel, floorRing, TempleHost, TempleStep, TempleTrial } from './TempleTrial';

/**
 * "Temple Bells" (north-west court): six brass bells in a ring, tuned to 528 Hz. The temple plays
 * a short tune (the bells glow as they ring); play it back by ringing the bells in the same
 * order. Three rounds: 3, 4 and 5 notes. Order matters, not speed.
 *
 * Co-op parts: bell i belongs to one player (its rope and floor ring are in their colour), so the
 * team has to play the tune together, each ringing their own bells at the right moment.
 */

export const BELLS_CENTRE = new THREE.Vector3(-16.5, 0, -15.2);
const RADIUS = 3.7;
const COUNT = 6;
/** 528 Hz major pentatonic: 1, 9/8, 5/4, 3/2, 5/3, 2. */
const NOTES = [528, 594, 660, 792, 880, 1056];
/** Every tune passes through every player's bells (for 2 or 3 players). */
const TUNES = [
  [0, 1, 2],
  [3, 5, 4, 0],
  [2, 4, 1, 5, 3],
];
const GAP = 0.85;
const RING_REACH = 1.85;
const GONG_REACH = 2.2;

function bellPosition(i: number): THREE.Vector3 {
  const a = -Math.PI / 2 + (i / COUNT) * Math.PI * 2;
  return new THREE.Vector3(BELLS_CENTRE.x + Math.cos(a) * RADIUS, 0, BELLS_CENTRE.z + Math.sin(a) * RADIUS);
}

function bellGeometry(): THREE.LatheGeometry {
  // A temple ghaṇṭā: a domed crown flaring to a wide lip (outer profile, then back up inside)
  const pts = [
    [0.0, 0.66],
    [0.1, 0.65],
    [0.18, 0.6],
    [0.23, 0.48],
    [0.25, 0.32],
    [0.28, 0.17],
    [0.34, 0.06],
    [0.43, 0.0],
    [0.42, -0.035],
    [0.33, 0.01],
    [0.26, 0.12],
    [0.22, 0.3],
    [0.2, 0.46],
    [0.14, 0.55],
    [0.0, 0.58],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 48);
}

interface Bell {
  pivot: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  swing: number; // seconds since struck (large = still)
  glow: number;
}

export class TempleBells implements TempleTrial {
  readonly group = new THREE.Group();
  private bells: Bell[] = [];
  private gongMat: THREE.MeshStandardMaterial;
  private gongSwing = 9;
  private label = floatingLabel(3.4, 0.85);
  private teamKey = '';

  // Shared state (co-op)
  private round = 0;
  private progress = 0;
  /** World time the tune starts playing (−1: not started yet). */
  private tuneAt = -1;
  private ringBell = -1;
  private ringSerial = 0;
  private solved = false;

  // Local only
  private playedK = -1;
  private playedFor = -2;
  private wrongFlash = 0;

  constructor(woodMat: THREE.Material, brassMat: THREE.MeshStandardMaterial) {
    const geo = bellGeometry();
    for (let i = 0; i < COUNT; i++) {
      const pos = bellPosition(i);
      const frame = new THREE.Group();
      frame.position.copy(pos);
      // Frame posts along the tangent of the ring, a beam across the top
      const tangent = Math.atan2(pos.z - BELLS_CENTRE.z, pos.x - BELLS_CENTRE.x) + Math.PI / 2;
      frame.rotation.y = -tangent;
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 0.16), woodMat);
        post.position.set(s * 0.72, 1.6, 0);
        post.castShadow = true;
        frame.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.2), woodMat);
      beam.position.set(0, 3.15, 0);
      beam.castShadow = true;
      frame.add(beam);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), brassMat);
      finial.position.set(0, 3.32, 0);
      frame.add(finial);

      const mat = brassMat.clone();
      mat.emissive = new THREE.Color(0xffb84a);
      mat.emissiveIntensity = 0;
      mat.side = THREE.DoubleSide;
      const pivot = new THREE.Group();
      pivot.position.set(0, 3.05, 0);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), brassMat);
      chain.position.y = -0.14;
      const bell = new THREE.Mesh(geo, mat);
      bell.scale.setScalar(1.45);
      bell.position.y = -0.28 - 0.66 * 1.45;
      bell.castShadow = true;
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), brassMat);
      clapper.position.y = bell.position.y + 0.12;
      // The rope you'd pull (in the owner's colour)
      const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf5c451, roughness: 0.8, emissive: 0xf5c451, emissiveIntensity: 0.25 });
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), ropeMat);
      rope.position.y = bell.position.y - 0.4;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 10), ropeMat);
      tassel.position.y = rope.position.y - 0.5;
      pivot.add(chain, bell, clapper, rope, tassel);
      frame.add(pivot);

      const ring = floorRing(0.75, 0.95, 0xf5c451, 0.75);
      ring.position.set(pos.x, 0.03, pos.z);
      this.group.add(frame, ring);
      this.bells.push({ pivot, mat, ropeMat, ring, pos, swing: 9, glow: 0 });
    }

    // The great gong in the middle: SPACE beside it plays the tune again
    const gongFrame = new THREE.Group();
    gongFrame.position.copy(BELLS_CENTRE);
    gongFrame.rotation.y = Math.PI / 2; // faces the gate in the east
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.2), woodMat);
      post.position.set(s * 1.05, 1.45, 0);
      post.castShadow = true;
      gongFrame.add(post);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 0.24), woodMat);
    top.position.set(0, 2.9, 0);
    gongFrame.add(top);
    this.gongMat = brassMat.clone();
    this.gongMat.emissive = new THREE.Color(0xffa63a);
    this.gongMat.emissiveIntensity = 0.1;
    const gong = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.07, 48), this.gongMat);
    gong.rotation.x = Math.PI / 2;
    gong.position.set(0, 1.6, 0);
    gong.castShadow = true;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), this.gongMat);
    boss.scale.set(1, 1, 0.45);
    boss.position.set(0, 1.6, 0.04);
    gongFrame.add(gong, boss);
    this.group.add(gongFrame);
    this.gongBody = gong;

    this.label.sprite.position.set(BELLS_CENTRE.x, 3.75, BELLS_CENTRE.z);
    this.group.add(this.label.sprite);
    const light = new THREE.PointLight(0xffd29a, 2.4, 22, 1.6);
    light.position.set(BELLS_CENTRE.x, 5.5, BELLS_CENTRE.z);
    this.group.add(light);
  }

  private gongBody: THREE.Mesh;

  private get tune(): number[] {
    return TUNES[Math.min(TUNES.length - 1, this.round)];
  }

  isSolid(x: number, z: number): boolean {
    if (Math.hypot(x - BELLS_CENTRE.x, z - BELLS_CENTRE.z) < 1.25) return true;
    for (const b of this.bells) if (Math.hypot(x - b.pos.x, z - b.pos.z) < 0.55) return true;
    return false;
  }

  /** Ring bell `i` here (sound + swing + glow). */
  private strike(i: number, host: TempleHost, loud = 0.26): void {
    const b = this.bells[i];
    b.swing = 0;
    b.glow = 1;
    host.ctx.audio.playPulse(NOTES[i], loud, 'sine');
    host.ctx.audio.playPulse(NOTES[i] * 2, loud * 0.28, 'triangle');
  }

  private phase(elapsed: number): 'idle' | 'wait' | 'playing' | 'listening' {
    if (this.solved) return 'idle';
    if (this.tuneAt < 0) return 'idle';
    if (elapsed < this.tuneAt) return 'wait';
    if (elapsed < this.tuneAt + this.tune.length * GAP + 0.25) return 'playing';
    return 'listening';
  }

  update(dt: number, elapsed: number, input: InputState, host: TempleHost): TempleStep {
    const p = host.player;
    const inCourt = p.x < -9.3;
    if (!this.solved && inCourt && this.tuneAt < 0) this.tuneAt = elapsed + 1.0;
    this.wrongFlash = Math.max(0, this.wrongFlash - dt);

    // The temple plays the tune (every player hears it from the same shared start time)
    let phase = this.phase(elapsed);
    if (phase === 'playing') {
      if (this.playedFor !== this.tuneAt) {
        this.playedFor = this.tuneAt;
        this.playedK = -1;
      }
      const k = Math.floor((elapsed - this.tuneAt) / GAP);
      if (k > this.playedK && k < this.tune.length) {
        this.playedK = k;
        this.strike(this.tune[k], host, 0.24);
      }
    }

    // What's within reach?
    let nearBell = -1;
    let nearDist = Infinity;
    this.bells.forEach((b, i) => {
      const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z);
      if (d < RING_REACH && d < nearDist) {
        nearDist = d;
        nearBell = i;
      }
    });
    const gongDist = Math.hypot(BELLS_CENTRE.x - p.x, BELLS_CENTRE.z - p.z);
    const nearGong = gongDist < GONG_REACH && gongDist < nearDist;
    const team = host.team;

    let solvedNow = false;
    if (input.justPressed.has('Space') && !this.solved) {
      if (nearGong) {
        this.gongSwing = 0;
        host.ctx.audio.playPulse(264, 0.3, 'sine');
        this.progress = 0;
        this.tuneAt = elapsed + 0.7;
        host.ctx.notifyCenterToast('BONG… LISTEN TO THE TUNE AGAIN', 1.6);
      } else if (nearBell >= 0) {
        if (!isMyPart(nearBell, team)) {
          host.ctx.audio.playErrorThud();
          host.ctx.notifyCenterToast(`THAT IS THE ${partName(nearBell, team)} PLAYER’S BELL · RING YOUR OWN COLOUR`, 2.0);
        } else {
          this.strike(nearBell, host);
          this.ringBell = nearBell;
          this.ringSerial += 1;
          if (phase === 'listening') {
            if (nearBell === this.tune[this.progress]) {
              this.progress += 1;
              if (this.progress >= this.tune.length) {
                this.round += 1;
                this.progress = 0;
                if (this.round >= TUNES.length) {
                  this.solved = true;
                  solvedNow = true;
                } else {
                  this.tuneAt = elapsed + 2.2;
                  host.ctx.audio.playLockChime(1);
                  host.ctx.notifyCenterToast(`THE TUNE IS RIGHT! ROUND ${this.round + 1} OF 3 · LISTEN…`, 2.2);
                }
              }
            } else {
              host.ctx.audio.playErrorThud();
              this.wrongFlash = 1.2;
              this.progress = 0;
              this.tuneAt = elapsed + 1.6;
              host.ctx.notifyCenterToast('OOPS, A DIFFERENT BELL! LISTEN AGAIN…', 1.8);
            }
          }
        }
      }
    }
    phase = this.phase(elapsed);

    // H: the next bell in the tune glows
    if (host.hintIntensity > 0.05 && phase === 'listening') {
      const next = this.bells[this.tune[this.progress]];
      next.glow = Math.max(next.glow, host.hintIntensity * 0.8);
    }

    const len = this.tune.length;
    let centerPrompt: string;
    if (!inCourt) centerPrompt = 'THE BELL COURT IS OPEN · THROUGH THE WEST GATE OF THE NORTH COURT ←';
    else if (phase === 'wait' || phase === 'playing') centerPrompt = `LISTEN AND WATCH… THE BELLS ARE PLAYING A TUNE (${len} NOTES)`;
    else if (nearBell >= 0 && !isMyPart(nearBell, team)) centerPrompt = `THIS IS THE ${partName(nearBell, team)} PLAYER’S BELL`;
    else if (nearBell >= 0) centerPrompt = 'PRESS [SPACE] TO RING THIS BELL';
    else if (nearGong) centerPrompt = 'PRESS [SPACE] AT THE GONG TO HEAR THE TUNE AGAIN';
    else centerPrompt = `PLAY THE TUNE BACK: RING THE BELLS IN THE SAME ORDER (${this.progress} / ${len})`;

    const metricText = `TEMPLE BELLS · ROUND ${Math.min(3, this.round + 1)} OF 3\nNOTES PLAYED BACK: ${this.progress} / ${len}${
      team.size > 1 ? ' · EVERYONE RINGS THEIR OWN COLOUR' : ''
    }`;
    return { metricText, centerPrompt, solved: solvedNow, reaching: nearBell >= 0 };
  }

  animate(dt: number, elapsed: number, host: TempleHost): void {
    this.hearFriends(host);
    // Part colours follow the team
    const key = `${host.team.size}:${host.team.rank}:${host.team.colours.join()}`;
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.bells.forEach((b, i) => {
        const c = partColourHex(i, host.team);
        b.ropeMat.color.setHex(c);
        b.ropeMat.emissive.setHex(c);
        (b.ring.material as THREE.MeshBasicMaterial).color.setHex(c);
      });
    }
    for (const b of this.bells) {
      b.swing += dt;
      const amp = 0.32 * Math.exp(-b.swing * 2.2);
      b.pivot.rotation.x = Math.sin(b.swing * 9) * amp;
      b.glow = Math.max(0, b.glow - dt * 1.1);
      const solvedGlow = this.solved ? 0.35 + Math.sin(elapsed * 2 + b.pos.x) * 0.12 : 0;
      b.mat.emissiveIntensity = Math.max(solvedGlow, b.glow * 1.6);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.5 + b.glow * 0.5;
    }
    this.gongSwing += dt;
    this.gongBody.rotation.z = Math.sin(this.gongSwing * 7) * 0.08 * Math.exp(-this.gongSwing * 2);
    this.gongMat.emissiveIntensity = 0.1 + Math.exp(-this.gongSwing * 2) * 0.9 + (this.solved ? 0.25 : 0);

    // The sign over the gong: round and notes so far
    if (this.solved) this.label.draw('THE BELLS ARE HAPPY ✓', 'ALL THREE TUNES PLAYED', '#6ee7b7');
    else {
      const ph = this.phase(elapsed);
      const dots = this.tune.map((_, i) => (i < this.progress ? '●' : '○')).join(' ');
      this.label.draw(`TUNE ${Math.min(3, this.round + 1)} OF 3`, ph === 'listening' ? dots : 'LISTEN…', this.wrongFlash > 0 ? '#f87171' : '#f5c451');
    }
  }

  objective(host: TempleHost): THREE.Vector3 | null {
    if (host.player.x > -9.3) return new THREE.Vector3(-9.2, 0, -16.5);
    return null;
  }

  hint(host: TempleHost): string {
    const parts =
      host.team.size > 1
        ? ` Playing together: each bell's rope is in one player's colour, and only that player can ring it, so ring YOUR bells when their turn in the tune comes.`
        : '';
    return `INTUITION: Watch which bells glow, in order, while the tune plays. Then walk to each bell in the same order and press [SPACE]. The next bell is glowing now. Forgot it? [SPACE] at the big gong in the middle plays it again.${parts}`;
  }

  reset(): void {
    if (this.solved) return;
    this.progress = 0;
    this.tuneAt = -1;
  }

  markSolved(): void {
    this.solved = true;
    this.round = TUNES.length;
    this.progress = 0;
  }

  teamPart(team: TeamInfo): string {
    return `Ring ${myPartsLabel(COUNT, team, 'bell')} when it's their turn in the tune (SPACE next to it). Listen together, then play it back together!`;
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'bellRound', kind: 'max', get: () => this.round, set: (v) => (this.round = v as number) },
      { key: 'bellProgress', kind: 'any', get: () => this.progress, set: (v) => (this.progress = v as number) },
      { key: 'bellTuneAt', kind: 'any', get: () => this.tuneAt, set: (v) => (this.tuneAt = v as number) },
      { key: 'bellSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
      {
        key: 'bellRing',
        kind: 'any',
        get: () => [this.ringBell, this.ringSerial],
        set: (v) => {
          const [bell, serial] = v as number[];
          if (serial !== this.ringSerial && bell >= 0) {
            this.ringSerial = serial;
            this.ringBell = bell;
            // A friend rang a bell: you see it swing (the sound plays from the next local frame's audio)
            this.bells[bell].swing = 0;
            this.bells[bell].glow = 1;
            this.pendingRemoteRing = bell;
          }
        },
      },
    ];
  }

  /** A bell a friend rang, waiting to be heard here (played on the next frame, which has audio). */
  pendingRemoteRing = -1;

  /** Friends' bells are heard here too. */
  private hearFriends(host: TempleHost): void {
    if (this.pendingRemoteRing >= 0) {
      const i = this.pendingRemoteRing;
      this.pendingRemoteRing = -1;
      host.ctx.audio.playPulse(NOTES[i], 0.26, 'sine');
    }
  }
}
