import type { AudioHooks } from '../core/types';
import { rumble } from '../core/PadInput';
import type { Archipelago } from './Archipelago';
import { HitPops } from './RoadHUD';

interface Events {
  seq: number;
  events: number[];
}

/** What a blow feels like: sound, rumble, floating words and hit-stop, from a simulation's event
 * stream. A co-op guest gets the same stream in its snapshots, so it feels the same there. */
export class SwordFeel {
  private pops: HitPops;
  private seq = -1;
  /** Seconds of hit-stop left: the host's simulation crawls until it runs out. */
  private stop = 0;

  constructor(
    id: string,
    private audio: AudioHooks,
    private say: (line: string, time: number) => void
  ) {
    this.pops = new HitPops(id);
  }

  reset(): void {
    this.seq = -1;
    this.stop = 0;
  }

  hold(seconds: number): void {
    this.stop = Math.max(this.stop, seconds);
  }

  pop(view: Archipelago, text: string, x: number, z: number, kind: string): void {
    this.pops.show(view, text, x, z, kind);
  }

  /** The simulation's step this frame. */
  step(dt: number): number {
    return this.stop > 0 ? dt * 0.08 : dt;
  }

  /** Plays everything new, and hands each event on for whatever only one mode cares about. */
  update(dt: number, sim: Events, view: Archipelago, slot: number, more?: (type: number, x: number, z: number, v: number) => void): void {
    this.stop -= dt;
    this.pops.tick(dt);
    if (this.seq < 0 || sim.seq < this.seq) this.seq = sim.seq;
    for (let i = 0; i < sim.events.length; i += 5) {
      const seq = sim.events[i];
      if (seq <= this.seq) continue;
      this.seq = seq;
      const type = sim.events[i + 1],
        x = sim.events[i + 2],
        z = sim.events[i + 3],
        v = sim.events[i + 4],
        mine = v === slot;
      const pop = (text: string, kind = '') => this.pops.show(view, text, x, z, kind);
      switch (type) {
        case 0:
          pop(String(v), v >= 3 ? 'big' : '');
          this.audio.playImpact(Math.min(1, v / 5));
          rumble(0.2 + v * 0.08, 70);
          this.hold(v >= 3 ? 0.08 : 0.045);
          break;
        case 1:
          pop(v === 3 ? 'VANQUISHED' : '✦', v === 3 ? 'boss' : 'kill');
          this.audio.playPulse(528, 0.08, 'triangle');
          rumble(v === 3 ? 1 : 0.5, v === 3 ? 600 : 140);
          this.hold(v === 3 ? 0.6 : 0.09);
          break;
        case 2:
          if (!mine) break;
          this.audio.playImpact(1);
          rumble(0.9, 220);
          break;
        case 8:
          pop('PERFECT', 'gain');
          if (!mine) break;
          this.audio.playPulse(1056, 0.12, 'triangle');
          this.say('Perfect dodge! Your next strike lands double.', 1.6);
          break;
        case 9:
          pop('DEFLECT', 'steel');
          this.audio.playClang(true);
          this.hold(0.07);
          if (mine) rumble(0.6, 90);
          break;
        case 10:
          this.audio.playClang(false);
          if (mine) rumble(0.3, 60);
          break;
        case 11:
          pop('GUARD BROKEN', 'danger');
          this.audio.playImpact(1);
          if (mine) rumble(1, 350);
          break;
        case 12:
          pop('DODGE!', 'danger');
          this.audio.playTwoTones(264, 281, 0.5, 0.2);
          break;
        case 13:
          pop('BROKEN', 'big');
          this.audio.playClang(true);
          this.audio.playImpact(0.7);
          this.hold(0.16);
          break;
        case 14:
          pop('DEATHBLOW', 'deathblow');
          this.audio.playWhoosh();
          this.hold(0.3);
          rumble(1, 260);
          break;
        case 15:
          if (mine) pop('RELEASE!', 'danger');
          this.audio.playClang(true);
          break;
        case 16:
          pop('♥', 'gain');
          if (mine) this.audio.playPulse(792, 0.1, 'sine');
          break;
        case 17:
          pop('EDGE', 'steel');
          this.audio.playClang(true);
          if (mine) rumble(0.4, 60);
          break;
        case 18:
          pop('SLAM', 'big');
          this.audio.playImpact(1);
          this.hold(0.12);
          if (mine) rumble(1, 200);
          break;
        case 19:
          this.audio.playWhoosh();
          if (mine) rumble(0.4, 80);
          break;
        case 20:
          pop('RISE', 'steel');
          this.audio.playWhoosh();
          this.hold(0.08);
          break;
        case 21:
          this.audio.playTwoTones(880, 220, 0.7, 0.2);
          this.say('Time turns back.', 1.6);
          rumble(0.7, 500);
          break;
        case 22:
          if (!mine) break;
          this.audio.playLockChime(5);
          break;
      }
      more?.(type, x, z, v);
    }
  }
}
